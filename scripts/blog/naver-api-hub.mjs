// 네이버 클라우드 플랫폼(NAVER API HUB) 공통 호출기 + 월 500건 안전 상한 + 검색어트렌드 계절 선점(2026-12-08).
// - 엔드포인트: https://naverapihub.apigw.ntruss.com
//   - 검색어트렌드: POST /search-trend/v1/search
//   - 블로그 검색: GET /search/v1/blog?format=json
//   - 웹문서 검색: GET /search/v1/webkr?format=json
// - 인증 헤더: X-NCP-APIGW-API-KEY-ID, X-NCP-APIGW-API-KEY (.env의 NAVER_API_HUB_CLIENT_ID / SECRET)
// - 요금 안전선(L07): 코드 월 500건 하드 브레이크(data/blog/naver-hub-usage.json) + 추세 14일 캐시.

import {existsSync} from 'node:fs';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const NAVER_HUB_BASE = 'https://naverapihub.apigw.ntruss.com';
export const MONTHLY_CALL_LIMIT = 500; // allow-literal: 월 무료 한도 1% 미만 안전 상한
export const TREND_CACHE_DAYS = 14; // allow-literal: 2주 주기 계절 추세 캐시(월 2회 호출)
export const GROUPS_PER_TREND_CALL = 5; // allow-literal: 데이터랩 1회 최대 주제어 묶음 수
export const SEASONAL_RISING_THRESHOLD = 1.15; // allow-literal: 전년 동월 대비 15% 이상 계절 상승 기준
export const USAGE_REL_PATH = 'data/blog/naver-hub-usage.json';
export const TRENDS_CACHE_REL_PATH = 'data/blog/naver-trends-cache.json';

const ENV_KEYS = ['NAVER_API_HUB_CLIENT_ID', 'NAVER_API_HUB_CLIENT_SECRET'];
const DAY_MS = 24 * 60 * 60 * 1000; // allow-literal: 하루 밀리초
const KST_OFFSET_MS = 9 * 60 * 60 * 1000; // allow-literal: 한국 표준시 오프셋(UTC+9)
const HTTP_TIMEOUT_MS = 15_000; // allow-literal: API 호출 기본 제한 시간(15초)

function kstParts(now = new Date()) {
  const d = new Date((now instanceof Date ? now.getTime() : Number(now)) + KST_OFFSET_MS);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const ym = `${year}-${String(month).padStart(2, '0')}`;
  const ymd = `${ym}-${String(day).padStart(2, '0')}`;
  return {year, month, day, ym, ymd};
}

function kstIso(now = new Date()) {
  const ms = now instanceof Date ? now.getTime() : Number(now);
  return new Date(ms + KST_OFFSET_MS).toISOString().replace(/\.\d+Z$/, '+09:00');
}

async function readEnvFile(projectDir) {
  const file = path.join(projectDir, '.env');
  const out = {};
  if (!existsSync(file)) return out;
  const text = await readFile(file, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let value = m[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1); // allow-literal: 양끝 따옴표 제거
    }
    out[m[1]] = value;
  }
  return out;
}

/**
 * `.env` 또는 환경변수에서 NAVER API HUB 키 2개를 읽는다.
 * 하나라도 없으면 null을 돌려주어 호출자가 안전하게 건너뛰게 한다(키 값 출력 금지).
 */
export async function resolveNaverHubKeys({env, projectDir = process.cwd()} = {}) {
  const fileEnv = await readEnvFile(projectDir);
  const pick = (k) => {
    const val = env?.[k] ?? process.env[k] ?? fileEnv[k];
    return typeof val === 'string' && val.trim().length > 0 ? val.trim() : null;
  };
  const clientId = pick(ENV_KEYS[0]);
  const clientSecret = pick(ENV_KEYS[1]);
  if (!clientId || !clientSecret) return null;
  return {clientId, clientSecret};
}

function emptyUsage(month, now = new Date()) {
  return {
    month,
    totalCalls: 0,
    byEndpoint: {searchTrend: 0, blogSearch: 0, webkrSearch: 0},
    updatedAt: kstIso(now),
  };
}

/** 월별 호출 사용량을 읽는다. 달이 바뀌면 자동으로 0부터 새로 센다. */
export async function readUsage({projectDir = process.cwd(), now = new Date()} = {}) {
  const {ym} = kstParts(now);
  const file = path.join(projectDir, USAGE_REL_PATH);
  if (!existsSync(file)) return emptyUsage(ym, now);
  try {
    const parsed = JSON.parse(await readFile(file, 'utf8'));
    if (parsed?.month !== ym) return emptyUsage(ym, now);
    return {
      month: ym,
      totalCalls: Number.isFinite(Number(parsed.totalCalls)) ? Number(parsed.totalCalls) : 0,
      byEndpoint: {
        searchTrend: Number(parsed?.byEndpoint?.searchTrend) || 0,
        blogSearch: Number(parsed?.byEndpoint?.blogSearch) || 0,
        webkrSearch: Number(parsed?.byEndpoint?.webkrSearch) || 0,
      },
      updatedAt: parsed.updatedAt || kstIso(now),
    };
  } catch {
    return emptyUsage(ym, now);
  }
}

/** 월 500건 하드 브레이크를 검사한다. */
export async function checkMonthlyQuota({projectDir = process.cwd(), now = new Date(), limit = MONTHLY_CALL_LIMIT} = {}) {
  const usage = await readUsage({projectDir, now});
  if (usage.totalCalls >= limit) {
    return {
      allowed: false,
      blocked: true,
      reason: 'monthly-limit-reached',
      limit,
      used: usage.totalCalls,
      month: usage.month,
    };
  }
  return {allowed: true, blocked: false, limit, used: usage.totalCalls, month: usage.month, usage};
}

/** 실제 HTTP 호출 1건이 끝난 뒤 사용량을 기록한다. */
export async function recordUsage(endpointKey, {projectDir = process.cwd(), now = new Date()} = {}) {
  const usage = await readUsage({projectDir, now});
  usage.totalCalls += 1;
  if (endpointKey in usage.byEndpoint) {
    usage.byEndpoint[endpointKey] += 1;
  } else {
    usage.byEndpoint[endpointKey] = 1;
  }
  usage.updatedAt = kstIso(now);
  const file = path.join(projectDir, USAGE_REL_PATH);
  await mkdir(path.dirname(file), {recursive: true});
  await writeFile(file, JSON.stringify(usage, null, 2) + '\n', 'utf8');
  return usage;
}

/**
 * 네이버 API HUB 검색어트렌드(DataLab) 호출.
 * POST https://naverapihub.apigw.ntruss.com/search-trend/v1/search
 */
export async function fetchSearchTrend({
  startDate,
  endDate,
  timeUnit = 'month',
  keywordGroups = [],
  device,
  gender,
  ages,
  projectDir = process.cwd(),
  env,
  fetchImpl = globalThis.fetch,
  now = new Date(),
  limit = MONTHLY_CALL_LIMIT,
} = {}) {
  const keys = await resolveNaverHubKeys({env, projectDir});
  if (!keys) return {ok: false, skipped: true, reason: 'missing-keys'};

  if (!Array.isArray(keywordGroups) || keywordGroups.length === 0) {
    return {ok: false, error: 'keywordGroups가 비어 있습니다.'};
  }
  if (keywordGroups.length > GROUPS_PER_TREND_CALL) {
    return {ok: false, error: `keywordGroups는 최대 ${GROUPS_PER_TREND_CALL}개까지 가능합니다.`};
  }

  const quota = await checkMonthlyQuota({projectDir, now, limit});
  if (!quota.allowed) {
    return {ok: false, blocked: true, reason: quota.reason, limit: quota.limit, used: quota.used};
  }

  const body = {startDate, endDate, timeUnit, keywordGroups};
  if (device) body.device = device;
  if (gender) body.gender = gender;
  if (Array.isArray(ages) && ages.length) body.ages = ages;

  const url = `${NAVER_HUB_BASE}/search-trend/v1/search`;
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: {
      'X-NCP-APIGW-API-KEY-ID': keys.clientId,
      'X-NCP-APIGW-API-KEY': keys.clientSecret,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
  });
  const usage = await recordUsage('searchTrend', {projectDir, now});
  const text = await res.text();
  let parsed = null;
  try { parsed = JSON.parse(text); } catch { /* 아래에서 오류 처리 */ }

  if (!res.ok || !Array.isArray(parsed?.results)) {
    return {
      ok: false,
      status: res.status,
      error: `검색어트렌드 응답 오류(${res.status}): ${parsed?.errorMessage || parsed?.message || text.slice(0, 200)}`, // allow-literal: 오류 요약 길이 제한
      usage,
    };
  }
  return {ok: true, status: res.status, data: parsed, usage};
}

/**
 * 네이버 API HUB 블로그·웹문서 공식 검색 호출.
 * GET https://naverapihub.apigw.ntruss.com/search/v1/{blog|webkr}?format=json
 */
export async function fetchNaverSearch({
  kind = 'blog',
  query,
  display = 10,
  start = 1,
  sort = 'sim',
  projectDir = process.cwd(),
  env,
  fetchImpl = globalThis.fetch,
  now = new Date(),
  limit = MONTHLY_CALL_LIMIT,
} = {}) {
  if (kind !== 'blog' && kind !== 'webkr') {
    return {ok: false, error: `지원하지 않는 검색 종류입니다: ${kind}`};
  }
  const q = String(query || '').trim();
  if (!q) return {ok: false, error: 'query가 비어 있습니다.'};

  const keys = await resolveNaverHubKeys({env, projectDir});
  if (!keys) return {ok: false, skipped: true, reason: 'missing-keys'};

  const quota = await checkMonthlyQuota({projectDir, now, limit});
  if (!quota.allowed) {
    return {ok: false, blocked: true, reason: quota.reason, limit: quota.limit, used: quota.used};
  }

  const params = new URLSearchParams({
    query: q,
    display: String(display),
    start: String(start),
    format: 'json',
  });
  if (kind === 'blog' && sort) params.set('sort', sort);

  const url = `${NAVER_HUB_BASE}/search/v1/${kind}?${params.toString()}`;
  const res = await fetchImpl(url, {
    method: 'GET',
    headers: {
      'X-NCP-APIGW-API-KEY-ID': keys.clientId,
      'X-NCP-APIGW-API-KEY': keys.clientSecret,
    },
    signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
  });
  const endpointKey = kind === 'blog' ? 'blogSearch' : 'webkrSearch';
  const usage = await recordUsage(endpointKey, {projectDir, now});
  const text = await res.text();
  let parsed = null;
  try { parsed = JSON.parse(text); } catch { /* 아래에서 오류 처리 */ }

  if (!res.ok || !Array.isArray(parsed?.items)) {
    return {
      ok: false,
      status: res.status,
      error: `네이버 ${kind} 검색 응답 오류(${res.status}): ${parsed?.errorMessage || parsed?.message || text.slice(0, 200)}`, // allow-literal: 오류 요약 길이 제한
      usage,
    };
  }
  return {
    ok: true,
    status: res.status,
    kind,
    query: q,
    total: Number(parsed.total) || 0,
    items: parsed.items,
    usage,
  };
}

/** 최근 13개월(전년 동월~어제) 조회 구간과 다음 달(3~4주 뒤) 월 번호를 계산한다. */
export function buildSeasonalWindow(now = new Date()) {
  const ms = now instanceof Date ? now.getTime() : Number(now);
  const yesterday = new Date(ms - DAY_MS);
  const {year, month} = kstParts(now);
  const endDate = kstParts(yesterday).ymd;

  // 13개월 전 1일(작년 다음 달 포함)
  let startYear = year - 1;
  let startMonth = month - 1;
  if (startMonth <= 0) {
    startYear -= 1;
    startMonth += 12;
  }
  const startDate = `${startYear}-${String(startMonth).padStart(2, '0')}-01`;
  const upcomingMonth = (month % 12) + 1;
  const upcomingYearLast = upcomingMonth === 1 ? year : year - 1;
  const upcomingPeriodPrefix = `${upcomingYearLast}-${String(upcomingMonth).padStart(2, '0')}`;
  return {startDate, endDate, currentMonth: month, upcomingMonth, upcomingPeriodPrefix};
}

/**
 * 데이터랩 월별 시계열에서 실제 계절 상승 지표(seasonalLift)와 최근 추세(recentMomentum)를 계산한다.
 * 빈 값은 절대 임의 숫자로 채우지 않고 null로 둔다.
 */
export function computeSeasonalMetrics(series = [], {upcomingMonth, upcomingPeriodPrefix} = {}) {
  const valid = (Array.isArray(series) ? series : [])
    .map((p) => ({period: String(p?.period || ''), value: Number(p?.ratio)}))
    .filter((p) => p.period.length >= 7 && Number.isFinite(p.value));

  if (valid.length === 0) {
    return {
      pointsCount: 0,
      upcomingMonth: upcomingMonth ?? null,
      upcomingPoint: null,
      yearAvg: null,
      seasonalLift: null,
      recentMomentum: null,
      latestPeriod: null,
      latestValue: null,
    };
  }

  const last12 = valid.slice(-12); // allow-literal: 최근 12개월 기준 평균
  const yearAvgRaw = last12.reduce((sum, p) => sum + p.value, 0) / last12.length;
  const yearAvg = Number(yearAvgRaw.toFixed(2));

  const targetMonthStr = upcomingMonth ? `-${String(upcomingMonth).padStart(2, '0')}` : null;
  let match = upcomingPeriodPrefix
    ? valid.find((p) => p.period.startsWith(upcomingPeriodPrefix))
    : null;
  if (!match && targetMonthStr) {
    match = valid.find((p) => p.period.slice(4, 7) === targetMonthStr);
  }
  const upcomingPoint = match ? Number(match.value.toFixed(2)) : null;
  const seasonalLift = (upcomingPoint !== null && yearAvgRaw > 0)
    ? Number((upcomingPoint / yearAvgRaw).toFixed(2))
    : null;

  let recentMomentum = null;
  if (valid.length >= 4) {
    const recent2 = (valid[valid.length - 1].value + valid[valid.length - 2].value) / 2;
    const prev2 = (valid[valid.length - 3].value + valid[valid.length - 4].value) / 2;
    if (prev2 > 0) recentMomentum = Number((recent2 / prev2).toFixed(2));
  }

  const latest = valid[valid.length - 1];
  return {
    pointsCount: valid.length,
    upcomingMonth: upcomingMonth ?? null,
    upcomingPoint,
    yearAvg,
    seasonalLift,
    recentMomentum,
    latestPeriod: latest.period,
    latestValue: Number(latest.value.toFixed(2)),
  };
}

async function loadQueueTopics(projectDir) {
  const candidates = [
    {rel: 'data/blog/tech-queue.json', source: 'tech'},
    {rel: 'data/blog/english-queue.json', source: 'english'},
  ];
  const seen = new Set();
  const topics = [];
  for (const c of candidates) {
    const full = path.join(projectDir, c.rel);
    if (!existsSync(full)) continue;
    try {
      const list = JSON.parse(await readFile(full, 'utf8'));
      if (!Array.isArray(list)) continue;
      for (const q of list) {
        const kw = String(q?.targetKeyword || q?.searchQuery || '').trim();
        if (!kw) continue;
        const key = `${c.source}:${q.topicId || kw}`;
        if (seen.has(key)) continue;
        seen.add(key);
        topics.push({
          topicId: q.topicId || kw,
          title: q.title || kw,
          targetKeyword: kw,
          cluster: q.cluster || null,
          queueSource: c.source,
        });
      }
    } catch {
      // 손상된 대기열 파일은 건너뛴다
    }
  }
  return topics;
}

/**
 * 블로그 대기열 키워드의 최근 1년 검색어트렌드를 조회해 3~4주 뒤 상승 키워드를 상단 추천한다.
 * 14일 캐시가 살아 있으면 API를 0건 호출하고 즉시 건너뛴다.
 */
export async function collectQueueSeasonalTrends({
  projectDir = process.cwd(),
  now = new Date(),
  force = false,
  env,
  fetchImpl = globalThis.fetch,
  limit = MONTHLY_CALL_LIMIT,
} = {}) {
  const cachePath = path.join(projectDir, TRENDS_CACHE_REL_PATH);
  const nowMs = now instanceof Date ? now.getTime() : Number(now);

  if (!force && existsSync(cachePath)) {
    try {
      const cached = JSON.parse(await readFile(cachePath, 'utf8'));
      const cachedMs = Date.parse(cached?.updatedAt || '');
      if (Number.isFinite(cachedMs) && (nowMs - cachedMs) < TREND_CACHE_DAYS * DAY_MS) {
        return {
          ok: true,
          skipped: true,
          reason: 'cache-fresh',
          apiCalls: 0,
          cachedAt: cached.updatedAt,
          upcomingMonth: cached.upcomingMonth ?? null,
          items: cached.items || [],
          topRising: cached.topRising || [],
        };
      }
    } catch {
      // 깨진 캐시는 새로 받는다
    }
  }

  const keys = await resolveNaverHubKeys({env, projectDir});
  if (!keys) {
    return {ok: false, skipped: true, reason: 'missing-keys', apiCalls: 0, items: [], topRising: []};
  }

  const topics = await loadQueueTopics(projectDir);
  if (topics.length === 0) {
    return {ok: true, skipped: true, reason: 'empty-queue', apiCalls: 0, items: [], topRising: []};
  }

  const win = buildSeasonalWindow(now);
  const items = [];
  let apiCalls = 0;
  let lastUsage = null;

  for (let i = 0; i < topics.length; i += GROUPS_PER_TREND_CALL) {
    const batch = topics.slice(i, i + GROUPS_PER_TREND_CALL);
    const keywordGroups = batch.map((t) => ({
      groupName: t.topicId,
      keywords: [t.targetKeyword],
    }));
    const res = await fetchSearchTrend({
      startDate: win.startDate,
      endDate: win.endDate,
      timeUnit: 'month',
      keywordGroups,
      projectDir,
      env,
      fetchImpl,
      now,
      limit,
    });
    if (res.blocked) {
      return {ok: false, blocked: true, reason: res.reason, apiCalls, limit: res.limit, used: res.used, items};
    }
    if (!res.ok) {
      return {ok: false, error: res.error, status: res.status, apiCalls, items};
    }
    apiCalls += 1;
    lastUsage = res.usage;

    const byTitle = new Map((res.data?.results || []).map((r) => [r.title, r.data || []]));
    for (const t of batch) {
      const series = byTitle.get(t.topicId) || [];
      const metrics = computeSeasonalMetrics(series, win);
      items.push({
        topicId: t.topicId,
        title: t.title,
        targetKeyword: t.targetKeyword,
        cluster: t.cluster,
        queueSource: t.queueSource,
        ...metrics,
      });
    }
  }

  items.sort((a, b) => {
    if (a.seasonalLift === null && b.seasonalLift === null) return 0;
    if (a.seasonalLift === null) return 1;
    if (b.seasonalLift === null) return -1;
    return b.seasonalLift - a.seasonalLift;
  });

  const topRising = items.filter((x) => x.seasonalLift !== null && x.seasonalLift >= SEASONAL_RISING_THRESHOLD);
  const payload = {
    updatedAt: kstIso(now),
    cacheDays: TREND_CACHE_DAYS,
    window: {startDate: win.startDate, endDate: win.endDate, currentMonth: win.currentMonth, upcomingMonth: win.upcomingMonth},
    upcomingMonth: win.upcomingMonth,
    apiCalls,
    usage: lastUsage,
    items,
    topRising,
  };

  await mkdir(path.dirname(cachePath), {recursive: true});
  await writeFile(cachePath, JSON.stringify(payload, null, 2) + '\n', 'utf8');

  return {
    ok: true,
    skipped: false,
    apiCalls,
    updatedAt: payload.updatedAt,
    upcomingMonth: win.upcomingMonth,
    usage: lastUsage,
    items,
    topRising,
  };
}

/** 대기열 목록에 계절 추세 점수를 붙여 추천 순서를 돌려준다(원본 배열 미변경). */
export function recommendQueueOrder(queue = [], trendCache = null) {
  const byId = new Map((trendCache?.items || []).map((x) => [x.topicId, x]));
  return [...(Array.isArray(queue) ? queue : [])]
    .map((item, idx) => {
      const trend = byId.get(item?.topicId) || null;
      return {
        ...item,
        originalIndex: idx,
        seasonalLift: trend?.seasonalLift ?? null,
        recentMomentum: trend?.recentMomentum ?? null,
        upcomingMonth: trend?.upcomingMonth ?? trendCache?.upcomingMonth ?? null,
      };
    })
    .sort((a, b) => {
      if (a.seasonalLift === null && b.seasonalLift === null) return a.originalIndex - b.originalIndex;
      if (a.seasonalLift === null) return 1;
      if (b.seasonalLift === null) return -1;
      if (b.seasonalLift !== a.seasonalLift) return b.seasonalLift - a.seasonalLift;
      return a.originalIndex - b.originalIndex;
    });
}

// ---- CLI -------------------------------------------------------------------
const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const [, , cmd, ...args] = process.argv;
  const flag = (name) => args.includes(`--${name}`);
  const opt = (name, fallback = null) => {
    const found = args.find((a) => a.startsWith(`--${name}=`));
    return found ? found.slice(name.length + 3) : fallback;
  };

  if (cmd === 'trend') {
    const res = await collectQueueSeasonalTrends({force: flag('force')});
    console.log(JSON.stringify(res, null, 2));
    process.exitCode = res.ok ? 0 : 1;
  } else if (cmd === 'search') {
    const kind = args[0] || 'blog';
    const query = args.slice(1).filter((a) => !a.startsWith('--')).join(' ');
    const display = Number(opt('display', '10')) || 10;
    const res = await fetchNaverSearch({kind, query, display});
    console.log(JSON.stringify(res, null, 2));
    process.exitCode = res.ok ? 0 : 1;
  } else if (cmd === 'status') {
    const usage = await readUsage();
    const keys = await resolveNaverHubKeys();
    console.log(JSON.stringify({keysConfigured: Boolean(keys), monthlyLimit: MONTHLY_CALL_LIMIT, usage}, null, 2));
    process.exitCode = 0;
  } else {
    console.log('사용법: node scripts/blog/naver-api-hub.mjs <trend [--force] | search <blog|webkr> <검색어> [--display=10] | status>');
    process.exitCode = 0;
  }
}
