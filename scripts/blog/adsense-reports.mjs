// 블로그 애드센스 공식 API v2 읽기 전용 수집기(2026-12-10).
// - 블로그·서치 콘솔 토큰(.blogger-oauth-token.json) 및 유튜브 토큰과 완전히 분리된 전용 토큰(.adsense-oauth-token.json)을 쓴다.
// - 권한은 읽기 전용(adsense.readonly)만 요청한다(계정·광고 설정 변경 불가).
// - 수집 내용: 최근 28일(어제까지, 한국 날짜) 도메인별(tech.d40m.com · english.d40m.com 등) 예상 수익·조회·페이지 RPM·노출·클릭·가시성(Active View) + 계정 정책 경고 알림(alerts).
// - 저장: output/blog/private/adsense-reports.json (공개 Git 제외 · 로컬/구글 드라이브 비공개 보관).
// - import해도 서버·네트워크는 시작하지 않는다. 로그인은 `node scripts/blog/adsense-reports.mjs login`, 수집은 `collect`.

import {existsSync} from 'node:fs';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

export const ADSENSE_SCOPE = 'https://www.googleapis.com/auth/adsense.readonly';
export const ADSENSE_TOKEN_FILE = '.adsense-oauth-token.json';
export const OUT_REL = 'output/blog/private/adsense-reports.json';
export const TRACKED_DOMAINS = Object.freeze(['tech.d40m.com', 'english.d40m.com']);

const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const ADSENSE_API_BASE = 'https://adsense.googleapis.com/v2';
const EXPIRY_MARGIN_MS = 60_000; // allow-literal: 만료 60초 전부터 갱신
const LOGIN_PORT = 3007; // allow-literal: 구글 클라우드에 등록된 기존 로컬 콜백 포트 재사용
const REDIRECT_URI = `http://localhost:${LOGIN_PORT}/oauth2callback`;
const DEFAULT_EXPIRES_IN_SEC = 3600; // allow-literal: 구글 기본 토큰 수명(1시간)
const RANGE_DAYS = 28; // allow-literal: 서치 콘솔·쿠팡 보고서와 같은 28일 기준
const DAY_MS = 86_400_000; // allow-literal: 하루 밀리초
const KST_MS = 9 * 3_600_000; // allow-literal: 한국 시간 +9시간

const REPORT_METRICS = Object.freeze([
  'ESTIMATED_EARNINGS',
  'PAGE_VIEWS',
  'PAGE_VIEWS_RPM',
  'IMPRESSIONS',
  'CLICKS',
  'ACTIVE_VIEW_VIEWABILITY',
]);

// 광고 단위별·형식별 보고서(2026-12-12 묶음 1): 글 속 광고 자리(a·b·c)별 성적을 광고 단위 이름으로 따로 본다.
// 거절되면 줄인 지표로 한 번만 다시 시도한다.
export const AD_BREAKDOWN_METRICS = Object.freeze([
  'AD_REQUESTS',
  'IMPRESSIONS',
  'ACTIVE_VIEW_VIEWABILITY',
  'ACTIVE_VIEW_MEASURABILITY',
  'CLICKS',
  'ESTIMATED_EARNINGS',
  'IMPRESSIONS_RPM',
]);
export const AD_BREAKDOWN_REDUCED_METRICS = Object.freeze(['IMPRESSIONS', 'CLICKS', 'ESTIMATED_EARNINGS']);
export const AD_BREAKDOWNS = Object.freeze([
  {key: 'byAdUnit', dimension: 'AD_UNIT_NAME'},
  {key: 'byAdFormat', dimension: 'AD_FORMAT_NAME'},
]);
const HTTP_BAD_REQUEST = 400; // allow-literal: 지표·차원 조합이 거절될 때의 HTTP 코드

const kstParts = (ms) => {
  const iso = new Date(ms + KST_MS).toISOString().slice(0, 10);
  const [year, month, day] = iso.split('-').map(Number);
  return {iso, year, month, day};
};

/** 최근 28일, 어제까지(한국 날짜). */
export function rangeFor(now = Date.now()) {
  const t = typeof now === 'number' ? now : new Date(now).getTime();
  const end = kstParts(t - DAY_MS);
  const start = kstParts(t - RANGE_DAYS * DAY_MS);
  return {
    startDate: start.iso,
    endDate: end.iso,
    start,
    end,
  };
}

const readEnvFile = async (projectDir) => {
  const file = path.join(projectDir, '.env');
  const out = {};
  if (!existsSync(file)) return out;
  const text = await readFile(file, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let value = m[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    out[m[1]] = value;
  }
  return out;
};

const getClient = async (projectDir) => {
  let id = process.env.YOUTUBE_CLIENT_ID;
  let secret = process.env.YOUTUBE_CLIENT_SECRET;
  if (!id || !secret) {
    const env = await readEnvFile(projectDir);
    id = id || env.YOUTUBE_CLIENT_ID;
    secret = secret || env.YOUTUBE_CLIENT_SECRET;
  }
  return {id, secret};
};

const loadToken = async (tokenPath) => {
  if (!existsSync(tokenPath)) return null;
  try {
    return JSON.parse(await readFile(tokenPath, 'utf8'));
  } catch {
    return null;
  }
};

const saveToken = async (tokenPath, token, previous, nowMs) => {
  const saved = {
    ...previous,
    ...token,
    refresh_token: token.refresh_token || previous.refresh_token,
    expires_at: nowMs + Number(token.expires_in || DEFAULT_EXPIRES_IN_SEC) * 1000,
  };
  await writeFile(tokenPath, `${JSON.stringify(saved, null, 2)}\n`, 'utf8');
  return saved;
};

const tokenRequest = async (fetchImpl, params) => {
  const response = await fetchImpl(TOKEN_URL, {
    method: 'POST',
    headers: {'Content-Type': 'application/x-www-form-urlencoded'},
    body: new URLSearchParams(params),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error_description || data.error || 'Google token request failed');
  return data;
};

/** 애드센스 전용 액세스 토큰을 돌려준다. 없거나 갱신 실패 시 null(던지지 않는다). */
export const getAdSenseAccessToken = async ({projectDir = process.cwd(), fetchImpl = globalThis.fetch, now = Date.now} = {}) => {
  const tokenPath = path.join(projectDir, ADSENSE_TOKEN_FILE);
  const token = await loadToken(tokenPath);
  if (!token) return null;
  const nowMs = typeof now === 'function' ? now() : Number(now);
  if (token.access_token && token.expires_at > nowMs + EXPIRY_MARGIN_MS) return token.access_token;
  if (!token.refresh_token) return null;
  try {
    const client = await getClient(projectDir);
    if (!client.id || !client.secret) return null;
    const refreshed = await tokenRequest(fetchImpl, {
      client_id: client.id,
      client_secret: client.secret,
      refresh_token: token.refresh_token,
      grant_type: 'refresh_token',
    });
    return (await saveToken(tokenPath, refreshed, token, nowMs)).access_token;
  } catch {
    return null;
  }
};

async function apiGetJson(url, {token, fetchImpl}) {
  const res = await fetchImpl(url, {
    method: 'GET',
    headers: {Authorization: `Bearer ${token}`},
  });
  const json = await res.json().catch(() => ({}));
  if (res.status !== 200) { // allow-literal: HTTP 성공 코드
    const err = new Error(`애드센스 API 오류(${res.status}): ${json?.error?.message || ''}`.trim());
    err.status = res.status;
    throw err;
  }
  return json;
}

const toNumberOrNull = (raw) => {
  if (raw === null || raw === undefined || raw === '') return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
};

/** AdSense v2 reports:generate JSON 응답을 도메인별·합계 구조로 변환한다(API가 준 숫자만 사용). */
export function parseAdSenseReport(reportJson, {trackedDomains = TRACKED_DOMAINS} = {}) {
  const headers = (reportJson?.headers || []).map((h) => h?.name || '');
  const currency = (reportJson?.headers || []).find((h) => h?.currencyCode)?.currencyCode || null;

  const parseRow = (row) => {
    const cells = row?.cells || [];
    const map = {};
    for (let i = 0; i < headers.length; i += 1) {
      map[headers[i]] = cells[i]?.value ?? null;
    }
    return {
      domain: map.DOMAIN_NAME || null,
      estimatedEarnings: toNumberOrNull(map.ESTIMATED_EARNINGS),
      pageViews: toNumberOrNull(map.PAGE_VIEWS),
      pageViewsRpm: toNumberOrNull(map.PAGE_VIEWS_RPM),
      impressions: toNumberOrNull(map.IMPRESSIONS),
      clicks: toNumberOrNull(map.CLICKS),
      activeViewViewability: toNumberOrNull(map.ACTIVE_VIEW_VIEWABILITY),
    };
  };

  const domains = (reportJson?.rows || []).map(parseRow);
  const byDomain = {};
  for (const d of trackedDomains) {
    byDomain[d] = domains.find((row) => String(row.domain || '').toLowerCase() === d.toLowerCase()) || null;
  }
  const totals = reportJson?.totals ? parseRow(reportJson.totals) : null;
  if (totals) delete totals.domain;

  return {
    currency,
    totals,
    byDomain,
    domains,
    totalMatchedRows: toNumberOrNull(reportJson?.totalMatchedRows),
    warnings: Array.isArray(reportJson?.warnings) ? reportJson.warnings : [],
  };
}

/** 광고 단위별·형식별 보고서(DOMAIN_NAME + 차원)를 풀어 줄 목록으로 만든다. 값은 받은 그대로, 없는 값은 null. */
export function parseBreakdownReport(reportJson, dimension) {
  const headers = (reportJson?.headers || []).map((h) => h?.name || '');
  const currency = (reportJson?.headers || []).find((h) => h?.currencyCode)?.currencyCode || null;
  const parseRow = (row) => {
    const cells = row?.cells || [];
    const map = {};
    for (let i = 0; i < headers.length; i += 1) map[headers[i]] = cells[i]?.value ?? null;
    return {
      domain: map.DOMAIN_NAME || null,
      name: map[dimension] || null,
      adRequests: toNumberOrNull(map.AD_REQUESTS),
      impressions: toNumberOrNull(map.IMPRESSIONS),
      activeViewViewability: toNumberOrNull(map.ACTIVE_VIEW_VIEWABILITY),
      activeViewMeasurability: toNumberOrNull(map.ACTIVE_VIEW_MEASURABILITY),
      clicks: toNumberOrNull(map.CLICKS),
      estimatedEarnings: toNumberOrNull(map.ESTIMATED_EARNINGS),
      impressionsRpm: toNumberOrNull(map.IMPRESSIONS_RPM),
    };
  };
  const totals = reportJson?.totals ? parseRow(reportJson.totals) : null;
  if (totals) { delete totals.domain; delete totals.name; }
  return {
    dimension,
    currency,
    metrics: headers.filter((h) => h && h !== 'DOMAIN_NAME' && h !== dimension),
    rows: (reportJson?.rows || []).map(parseRow),
    totals,
    totalMatchedRows: toNumberOrNull(reportJson?.totalMatchedRows),
  };
}

const reportQuery = (range, dimensions, metrics) => {
  const qs = new URLSearchParams();
  qs.set('dateRange', 'CUSTOM');
  qs.set('startDate.year', String(range.start.year));
  qs.set('startDate.month', String(range.start.month));
  qs.set('startDate.day', String(range.start.day));
  qs.set('endDate.year', String(range.end.year));
  qs.set('endDate.month', String(range.end.month));
  qs.set('endDate.day', String(range.end.day));
  for (const d of dimensions) qs.append('dimensions', d);
  for (const m of metrics) qs.append('metrics', m);
  return qs;
};

/**
 * 추가 보고서 1개를 받는다. 오류가 나도 던지지 않고 {error}만 돌려준다(기존 수집은 성공으로 끝낸다).
 * 지표·차원 조합이 거절되면(HTTP 400) 줄인 지표로 한 번만 다시 시도하고, 거절된 이름은 오류 글에 남긴다.
 */
async function fetchBreakdown({accountName, range, dimension, token, fetchImpl}) {
  const url = (metrics) => `${ADSENSE_API_BASE}/${accountName}/reports:generate?${reportQuery(range, ['DOMAIN_NAME', dimension], metrics).toString()}`;
  let firstError = null;
  try {
    return parseBreakdownReport(await apiGetJson(url(AD_BREAKDOWN_METRICS), {token, fetchImpl}), dimension);
  } catch (err) {
    if (err?.status !== HTTP_BAD_REQUEST) return {error: `${dimension}: ${err?.message || String(err)}`};
    firstError = err.message;
  }
  try {
    const parsed = parseBreakdownReport(await apiGetJson(url(AD_BREAKDOWN_REDUCED_METRICS), {token, fetchImpl}), dimension);
    return {...parsed, reducedBecause: firstError};
  } catch (err) {
    return {error: `${dimension}: 거절됨(전체 지표 ${AD_BREAKDOWN_METRICS.join(',')}: ${firstError} / 줄인 지표 ${AD_BREAKDOWN_REDUCED_METRICS.join(',')}: ${err?.message || String(err)})`};
  }
}

/** 최근 28일 애드센스 리포트와 계정 경고를 수집해 output/blog/private/adsense-reports.json에 저장한다. */
export async function collectAdSenseReports({
  projectDir = process.cwd(),
  now = Date.now(),
  fetchImpl = globalThis.fetch,
  getToken = getAdSenseAccessToken,
  trackedDomains = TRACKED_DOMAINS,
} = {}) {
  const token = await getToken({projectDir, fetchImpl, now: () => (typeof now === 'number' ? now : new Date(now).getTime())});
  if (!token) {
    throw new Error('애드센스 로그인 토큰(.adsense-oauth-token.json)이 없거나 만료됐습니다. `node scripts/blog/adsense-reports.mjs login`을 실행하세요.');
  }

  const accountsRes = await apiGetJson(`${ADSENSE_API_BASE}/accounts`, {token, fetchImpl});
  const accounts = Array.isArray(accountsRes?.accounts) ? accountsRes.accounts : [];
  if (!accounts.length || !accounts[0]?.name) {
    throw new Error('이 구글 계정에서 연결된 애드센스 계정을 찾지 못했습니다. 애드센스가 묶인 계정으로 다시 로그인하세요.');
  }
  const account = accounts[0];
  const accountName = account.name;

  // 1) 계정 정책 경고 알림(Alerts) 조회 — 안전선 ②·㉑ 자동 감시
  let alerts = [];
  let alertsError = null;
  try {
    const alertsRes = await apiGetJson(`${ADSENSE_API_BASE}/${accountName}/alerts?languageCode=ko`, {token, fetchImpl});
    alerts = (alertsRes?.alerts || []).map((a) => ({
      name: a?.name || null,
      severity: a?.severity || null,
      type: a?.type || null,
      message: a?.message || '',
    }));
  } catch (err) {
    alertsError = err?.message || String(err);
  }

  // 2) 최근 28일 도메인별 리포트 조회
  const range = rangeFor(now);
  const qs = new URLSearchParams();
  qs.set('dateRange', 'CUSTOM');
  qs.set('startDate.year', String(range.start.year));
  qs.set('startDate.month', String(range.start.month));
  qs.set('startDate.day', String(range.start.day));
  qs.set('endDate.year', String(range.end.year));
  qs.set('endDate.month', String(range.end.month));
  qs.set('endDate.day', String(range.end.day));
  qs.append('dimensions', 'DOMAIN_NAME');
  for (const m of REPORT_METRICS) qs.append('metrics', m);

  const reportJson = await apiGetJson(`${ADSENSE_API_BASE}/${accountName}/reports:generate?${qs.toString()}`, {token, fetchImpl});
  const parsed = parseAdSenseReport(reportJson, {trackedDomains});

  // 3) 광고 단위별·형식별 보고서(추가): 오류가 나도 위 수집은 성공으로 끝낸다
  const breakdowns = {};
  for (const {key, dimension} of AD_BREAKDOWNS) {
    breakdowns[key] = await fetchBreakdown({accountName, range, dimension, token, fetchImpl});
  }

  const result = {
    collectedAt: new Date(now).toISOString(),
    source: 'google-adsense-api-v2',
    account: {
      name: accountName,
      displayName: account.displayName || null,
      state: account.state || null,
    },
    range: {startDate: range.startDate, endDate: range.endDate},
    alerts: {
      count: alerts.length,
      hasSevere: alerts.some((a) => String(a.severity || '').toUpperCase() === 'SEVERE'),
      error: alertsError,
      items: alerts,
    },
    report: parsed,
    ...breakdowns,
  };

  const outPath = path.join(projectDir, ...OUT_REL.split('/'));
  await mkdir(path.dirname(outPath), {recursive: true});
  await writeFile(outPath, `${JSON.stringify(result, null, 2)}\n`, 'utf8');
  return result;
}

// ---- login CLI (애드센스 계정 전용 1회 로그인) ----
const login = async (projectDir) => {
  const client = await getClient(projectDir);
  if (!client.id || !client.secret) {
    console.error('YOUTUBE_CLIENT_ID / YOUTUBE_CLIENT_SECRET이 없습니다(.env 확인).');
    process.exitCode = 1;
    return;
  }
  const state = crypto.randomBytes(16).toString('hex');
  const authUrl = `${AUTH_URL}?${new URLSearchParams({
    client_id: client.id,
    redirect_uri: REDIRECT_URI,
    response_type: 'code',
    scope: ADSENSE_SCOPE,
    access_type: 'offline',
    prompt: 'select_account consent',
    state,
  })}`;

  await new Promise((resolve) => {
    const server = http.createServer(async (req, res) => {
      const url = new URL(req.url, REDIRECT_URI);
      if (url.pathname !== '/oauth2callback') {
        res.writeHead(404);
        res.end();
        return;
      }
      const reply = (status, text) => {
        res.writeHead(status, {'Content-Type': 'text/plain; charset=utf-8'});
        res.end(text, () => server.close(resolve));
      };
      if (url.searchParams.get('state') !== state || !url.searchParams.get('code')) {
        console.error('허락 응답이 올바르지 않습니다(state 불일치 또는 code 없음). 저장하지 않았습니다.');
        process.exitCode = 1;
        reply(400, '허락 응답이 올바르지 않습니다. 터미널을 확인하세요.');
        return;
      }
      try {
        const token = await tokenRequest(fetch, {
          code: url.searchParams.get('code'),
          client_id: client.id,
          client_secret: client.secret,
          redirect_uri: REDIRECT_URI,
          grant_type: 'authorization_code',
        });
        const check = await fetch(`${ADSENSE_API_BASE}/accounts`, {
          headers: {Authorization: `Bearer ${token.access_token}`},
        });
        const checkBody = await check.json().catch(() => ({}));
        const accounts = Array.isArray(checkBody?.accounts) ? checkBody.accounts : [];
        if (check.status !== 200 || !accounts.length) { // allow-literal: HTTP 성공 코드
          console.error(`애드센스 계정 확인 실패(HTTP ${check.status}, 계정 ${accounts.length}개). 애드센스가 묶인 구글 계정이 아닐 수 있습니다. 저장하지 않았습니다.`);
          process.exitCode = 1;
          reply(200, '애드센스 계정을 찾지 못했습니다. 애드센스가 묶인 구글 계정으로 다시 시도하세요. 저장하지 않았습니다.');
          return;
        }
        await saveToken(path.join(projectDir, ADSENSE_TOKEN_FILE), token, {}, Date.now());
        console.log(`애드센스 전용 토큰을 저장했습니다(${accounts[0].displayName || accounts[0].name}).`);
        reply(200, '애드센스 읽기 전용 연결이 완료되었습니다. 이 창을 닫아도 됩니다.');
      } catch (err) {
        console.error(`토큰 받기 실패: ${err.message}`);
        process.exitCode = 1;
        reply(500, '실패했습니다. 터미널을 확인하세요.');
      }
    });
    server.listen(LOGIN_PORT, () => {
      console.log('아래 주소를 브라우저에서 열어 애드센스가 묶인 구글 계정으로 읽기 전용을 허락하세요.');
      console.log(authUrl);
    });
  });
};

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cmd = process.argv[2];
  try {
    if (cmd === 'login') {
      await login(process.cwd());
    } else if (cmd === 'collect') {
      const r = await collectAdSenseReports();
      const t = r.report.totals;
      console.log(`애드센스 수집 완료(${r.range.startDate}~${r.range.endDate}) · 계정 ${r.account.displayName || r.account.name} · 경고 ${r.alerts.count}건 · 전체 조회 ${t?.pageViews ?? '없음'} · 예상 수익 ${t?.estimatedEarnings ?? '없음'} ${r.report.currency || ''}`);
      for (const {key, dimension} of AD_BREAKDOWNS) {
        const b = r[key];
        console.log(b?.error ? `${key}(${dimension}) 오류: ${b.error}` : `${key}(${dimension}) 줄 ${b.rows.length}개 · 지표 ${b.metrics.join(',')}${b.reducedBecause ? ` · 줄인 지표로 받음(처음 거절: ${b.reducedBecause})` : ''}`);
      }
    } else {
      console.log('사용법: node scripts/blog/adsense-reports.mjs login | collect');
    }
  } catch (err) {
    console.error(`애드센스 실패: ${err.message}`);
    process.exitCode = 1;
  }
}
