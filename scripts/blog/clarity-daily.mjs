// 블로그 Microsoft Clarity 매일 받기 · 글 구간 지도 연결 · 해석 기준(2026-12-14 묶음 3, 논의 2026-12-12-plan-blog-revenue-ads-learning).
// 하는 일: 블로그 글별 스크롤 깊이·머문 시간·들어온 곳을 새벽 루프가 매일 받아 data/blog/clarity-daily.json에 쌓고(3-3),
//         공개 글의 구간 위치 지도(section-map.mjs)로 스크롤 %를 "어느 구간까지 읽음"으로 바꿔 data/blog/clarity-summary.json에 적는다(3-2·3-3).
//         해석 기준 ①~⑤(3-4)는 이 파일의 상수. 지금 방문은 한 달 40회 안팎이라 글 한 편 방문 100회 전에는 판정하지 않고 '보류'로 기록만 쌓는다.
// Clarity 데이터 내보내기 API(공식 문서 2026-12-13 확인): GET https://www.clarity.ms/export-data/api/v1/project-live-insights
//   머리 Authorization: Bearer <프로젝트 토큰>, 프로젝트당 하루 10번, 최근 1~3일만, 응답 최대 1,000줄, 시간은 UTC.
//   응답 칸 이름은 길 안내 ⑦(2026-12-14 실제 호출 확인)을 따른다. 열쇠 값은 어디에도 출력·저장하지 않는다.
// 명령: collect [--blog=tech|english] [--force] / summary / measure [--blog] [--topic] [--stale-days=7] / report --blog=tech|english

import {existsSync} from 'node:fs';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {describeReach, firstAnswerEndPct, measureStaleMaps, readSectionMaps} from './section-map.mjs';

export const CLARITY_API_URL = 'https://www.clarity.ms/export-data/api/v1/project-live-insights';
export const CLARITY_ENV_KEYS = Object.freeze({tech: 'CLARITY_TECH_API_TOKEN', english: 'CLARITY_ENGLISH_API_TOKEN'});
export const CLARITY_DAILY_CALL_CAP = 4; // allow-literal: 블로그당 하루 자동 호출 상한(Clarity 하루 10번 한도의 나머지 6번은 손 점검 몫)
export const CLARITY_DAILY_REL = 'data/blog/clarity-daily.json';
export const CLARITY_SUMMARY_REL = 'data/blog/clarity-summary.json';
export const CLARITY_KEEP_DAYS = 400; // allow-literal: 이보다 오래된 기록은 지운다
export const CLARITY_ROW_LIMIT = 1000; // allow-literal: API 응답 최대 줄 수(이만큼 오면 잘렸을 수 있음)
const MAX_NUM_OF_DAYS = 3; // allow-literal: API가 받는 최대 기간(3일)
const DAY_MS = 24 * 60 * 60 * 1000; // allow-literal: 하루 밀리초
const HTTP_TIMEOUT_MS = 30_000; // allow-literal: 호출 제한 시간
const BLOG_NAMES = Object.freeze(['tech', 'english']);
const DEFAULT_HOSTS = Object.freeze({tech: 'tech.d40m.com', english: 'english.d40m.com'});
const POST_FILES = Object.freeze({tech: 'tech-posts.json', english: 'english-posts.json'});

// 해석 기준(길 안내 ① 3-4). 아래 숫자·가르기는 모두 가설 기준이다 — 묶음 4에서 실측으로 조정한다.
export const CLARITY_RULES = Object.freeze({
  minSessionsForVerdict: 100, // 가설·묶음 4에서 실측으로 조정: ① 글 방문(봇·관리 화면 뺀 세션)이 이보다 적으면 판정 보류
  slowLoadActiveSec: 10, // 가설·묶음 4에서 실측으로 조정: ② 평균 머문 시간이 이보다 짧으면 "로딩 속도부터"
  satisfiedLeaveActiveSec: 30, // 가설·묶음 4에서 실측으로 조정: ③ 첫 답 구간 뒤에서 떠났고 머문 시간이 이 이상이면 "만족한 이탈 가능"
  earlyLeaveGapPct: 15, // 가설·묶음 4에서 실측으로 조정: ④ 같은 블로그 평균 스크롤보다 이만큼(%p) 넘게 낮을 때만 "유난히 일찍 떠남"
  scrollDefinition: '가설: 문서 높이 대비 %(Clarity 문서에 정확한 정의 없음)',
  entryRules: '가설: Source 가르기 — 자기 블로그 호스트 → 블로그 안 이동, www.blogger.com → 관리 화면(셈에서 뺌), youtube → 유튜브, google·naver·daum·bing → 검색, 그 밖/빈 값 → 기타',
});
export const ENTRY_NAMES = Object.freeze({inner: '블로그 안 이동', admin: '관리 화면', youtube: '유튜브', search: '검색', other: '기타'});

const toMs = (now) => (now instanceof Date ? now.getTime() : typeof now === 'number' ? now : Date.parse(now));
const utcDay = (ms) => new Date(ms).toISOString().slice(0, 10);
const round1 = (n) => (n === null ? null : Math.round(n * 10) / 10); // allow-literal: 소수 첫째 자리 반올림

/** 숫자·글자 숫자 둘 다 받는다. 숫자가 아니거나 비었으면 null(빈 값을 0으로 바꾸지 않는다). */
function num(v) {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v !== 'number' && typeof v !== 'string') return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

// ---- 주소 정리 -------------------------------------------------------------------------------

/** 쿼리(?m=1 등)·모든 조각(#…)·끝 /를 지우고 조각의 뜻만 남긴다. 첫 화면 주소는 끝 /를 남긴다(https://host/). */
export function normalizeUrl(raw) {
  const s = String(raw ?? '').trim();
  let hash = '';
  let base = s;
  try {
    const u = new URL(s);
    hash = u.hash;
    const p = u.pathname.length > 1 ? u.pathname.replace(/\/+$/, '') : u.pathname;
    base = `${u.protocol}//${u.host}${p || '/'}`;
  } catch {
    const i = s.indexOf('#');
    hash = i >= 0 ? s.slice(i) : '';
    base = s.replace(/[?#].*$/, '');
    if (base.length > 1) base = base.replace(/\/+$/, '');
  }
  const nr = hash.match(/^#nr-(.+)-(in|end)$/);
  return {url: base, nrVariant: nr ? nr[1] : null, vignette: /^#google_vignette/.test(hash)};
}

const urlKey = (u) => normalizeUrl(u).url.replace(/^https?:\/\//i, '').toLowerCase();

/** 들어온 곳(Source)을 가른다(가설, CLARITY_RULES.entryRules). */
export function classifyEntry(source, blogHost) {
  const s = String(source ?? '').trim().toLowerCase();
  if (!s) return ENTRY_NAMES.other;
  const own = String(blogHost || '').toLowerCase();
  if (own && (s === own || s === `www.${own}`)) return ENTRY_NAMES.inner;
  if (s === 'www.blogger.com' || s === 'blogger.com') return ENTRY_NAMES.admin;
  if (s.includes('youtube')) return ENTRY_NAMES.youtube;
  if (/google|naver|daum|bing/.test(s)) return ENTRY_NAMES.search;
  return ENTRY_NAMES.other;
}

// ---- 받을 기간 -------------------------------------------------------------------------------

/**
 * 마지막으로 받은 때부터 지난 날 수(반올림)로 numOfDays를 고른다(처음 1, 최대 3). 3일 넘게 비면 gapDays에 빈 날 수.
 * numOfDays는 "부른 때부터 거꾸로 24·48·72시간"이라(공식 문서) 올림을 쓰면 매일 같은 시각 루프가 24시간을 몇 분만 넘겨도
 * 2가 되어 앞서 받은 하루와 통째로 겹친다(같은 방문 두 번 셈) — 12/14 검사 지적. 반올림은 몇 분 빠지거나 겹치는 데 그친다.
 */
export function pickNumOfDays(lastFetchAt, now) {
  const last = lastFetchAt ? toMs(lastFetchAt) : NaN;
  if (!Number.isFinite(last)) return {numOfDays: 1, gapDays: 0};
  const elapsed = Math.max(0, toMs(now) - last);
  const days = Math.max(1, Math.round(elapsed / DAY_MS));
  return {numOfDays: Math.min(MAX_NUM_OF_DAYS, days), gapDays: Math.max(0, days - MAX_NUM_OF_DAYS)};
}

// ---- 응답 → 줄 ---------------------------------------------------------------------------------

const infoOf = (json, name) => (Array.isArray(json) ? json.find((m) => m?.metricName === name)?.information : null) || [];

/** 응답 한 번에서 가장 긴 지표의 줄 수(1,000이면 잘렸을 수 있음). */
export function maxInfoRows(json) {
  return Array.isArray(json) ? json.reduce((m, x) => Math.max(m, Array.isArray(x?.information) ? x.information.length : 0), 0) : 0;
}

/**
 * 응답(지표 9개 × 줄 목록)을 Url+Device+Source 열쇠로 한 줄에 합친다. 줄 순서가 지표마다 달라 열쇠 값으로 맞춘다.
 * 조각(#google_vignette 등)이 붙은 주소는 따로 줄이 오므로 vignette/nrVariant 표시를 달고 주소는 정리한다.
 */
export function parseInsights(json, {posts = [], blogHost = ''} = {}) {
  if (!Array.isArray(json)) throw new Error('Clarity 응답이 목록이 아닙니다.');
  const byUrl = new Map();
  for (const p of posts) if (p?.url && p.topicId) byUrl.set(urlKey(p.url), p.topicId);
  const rows = new Map();
  const touch = (r) => {
    const key = [r.Url ?? '', r.Device ?? '', r.Source ?? ''].join('\u0000');
    if (!rows.has(key)) rows.set(key, {rawUrl: r.Url ?? null, device: r.Device ?? null, source: r.Source ?? null});
    return rows.get(key);
  };
  const fill = (metric, fn) => { for (const r of infoOf(json, metric)) if (r && typeof r === 'object') Object.assign(touch(r), fn(r)); };
  fill('Traffic', (r) => ({sessions: num(r.totalSessionCount), botSessions: num(r.totalBotSessionCount), distinctUsers: num(r.distinctUserCount)}));
  fill('ScrollDepth', (r) => ({scrollDepth: num(r.averageScrollDepth)}));
  fill('EngagementTime', (r) => ({activeTime: num(r.activeTime), totalTime: num(r.totalTime)}));
  fill('QuickbackClick', (r) => ({quickbackPct: num(r.sessionsWithMetricPercentage)}));
  fill('DeadClickCount', (r) => ({deadClickPct: num(r.sessionsWithMetricPercentage)}));
  fill('RageClickCount', (r) => ({rageClickPct: num(r.sessionsWithMetricPercentage)}));
  return [...rows.values()].map((r) => {
    const n = normalizeUrl(r.rawUrl);
    return {
      url: n.url,
      topicId: byUrl.get(urlKey(r.rawUrl)) ?? null,
      device: r.device,
      source: r.source,
      entry: classifyEntry(r.source, blogHost),
      sessions: r.sessions ?? null,
      botSessions: r.botSessions ?? null,
      distinctUsers: r.distinctUsers ?? null,
      scrollDepth: r.scrollDepth ?? null,
      activeTime: r.activeTime ?? null,
      totalTime: r.totalTime ?? null,
      quickbackPct: r.quickbackPct ?? null,
      deadClickPct: r.deadClickPct ?? null,
      rageClickPct: r.rageClickPct ?? null,
      nrVariant: n.nrVariant,
      vignette: n.vignette,
    };
  });
}

// ---- 파일 읽기·쓰기 ---------------------------------------------------------------------------------

async function readJson(file, fallback) {
  try { return JSON.parse((await readFile(file, 'utf8')).replace(/^﻿/, '')); } catch { return fallback; }
}

async function readEnvFile(projectDir) {
  const file = path.join(projectDir, '.env');
  const out = {};
  if (!existsSync(file)) return out;
  for (const line of (await readFile(file, 'utf8')).split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    out[m[1]] = v;
  }
  return out;
}

/** env를 직접 주면 그것만 본다(시험용). 안 주면 환경변수 → .env 순서. 값은 돌려주기만 하고 출력하지 않는다. */
async function resolveToken(blog, {env, projectDir}) {
  const key = CLARITY_ENV_KEYS[blog];
  const fileEnv = env ? {} : await readEnvFile(projectDir);
  const val = env ? env[key] : (process.env[key] ?? fileEnv[key]);
  return typeof val === 'string' && val.trim() ? val.trim() : null;
}

async function readBlogsInfo(projectDir) {
  return readJson(path.join(projectDir, 'data', 'blog', 'blogs.json'), {});
}

const hostOf = (info, blog) => {
  try { return new URL(info?.[blog]?.url).host; } catch { return DEFAULT_HOSTS[blog]; }
};

const emptyDaily = () => ({blogs: {}});

/** 받은 기록 파일. 한 줄에 한 호출·한 줄에 한 행으로 써서 날마다 덧붙는 차이가 읽기 쉽다. */
function stringifyDaily(daily) {
  const blogs = Object.entries(daily.blogs || {}).map(([name, b]) => {
    const calls = (b.calls || []).map((c) => `      ${JSON.stringify(c)}`).join(',\n');
    const fetches = (b.fetches || []).map((f) => {
      const {rows, ...head} = f;
      const rowLines = (rows || []).map((r) => `        ${JSON.stringify(r)}`).join(',\n');
      return `      {"head": ${JSON.stringify(head)}, "rows": [${rowLines ? `\n${rowLines}\n      ` : ''}]}`;
    }).join(',\n');
    return `    ${JSON.stringify(name)}: {\n      "projectId": ${JSON.stringify(b.projectId ?? null)},\n      "calls": [${calls ? `\n${calls}\n      ` : ''}],\n      "fetches": [${fetches ? `\n${fetches}\n      ` : ''}]\n    }`;
  });
  return `{\n  "blogs": {\n${blogs.join(',\n')}\n  }\n}\n`;
}

/** 파일에 쓴 모양 {head, rows} → 코드가 쓰는 모양 {…head, rows}. */
function normalizeDailyShape(raw) {
  const out = emptyDaily();
  for (const [name, b] of Object.entries(raw?.blogs || {})) {
    out.blogs[name] = {
      projectId: b.projectId ?? null,
      calls: Array.isArray(b.calls) ? b.calls : [],
      fetches: (Array.isArray(b.fetches) ? b.fetches : []).map((f) => (f?.head ? {...f.head, rows: f.rows || []} : f)),
    };
  }
  return out;
}

export async function readClarityDaily(projectDir) {
  return normalizeDailyShape(await readJson(path.join(projectDir, CLARITY_DAILY_REL), emptyDaily()));
}

async function writeClarityDaily(projectDir, daily, nowMs) {
  const cutoff = nowMs - CLARITY_KEEP_DAYS * DAY_MS;
  for (const b of Object.values(daily.blogs)) {
    b.calls = (b.calls || []).filter((c) => !(Date.parse(c.at) < cutoff));
    b.fetches = (b.fetches || []).filter((f) => !(Date.parse(f.at) < cutoff));
  }
  await mkdir(path.join(projectDir, 'data', 'blog'), {recursive: true});
  await writeFile(path.join(projectDir, CLARITY_DAILY_REL), stringifyDaily(daily));
}

// ---- 받기 -----------------------------------------------------------------------------------------

const FAIL_REASONS = Object.freeze({
  401: '토큰 오류(401): 열쇠가 틀렸거나 만료됐습니다(Clarity Settings → Data Export에서 새로 만들어 .env에 넣기)',
  403: '권한 없음(403)',
  400: '요청 인자 오류(400)',
  429: '하루 한도(429): 그 블로그는 오늘 더 받지 않습니다',
});

/**
 * 블로그마다 열쇠·한도·같은 날 여부를 보고 받거나 건너뛴다. 받으면 numOfDays=N&dimension1=URL&dimension2=Device&dimension3=Source로 1번만 부른다.
 * 돌려주는 값에는 열쇠가 들어가지 않는다. 건너뜀은 실패가 아니다(ok는 실패 없음을 뜻한다).
 */
export async function collectClarity({projectDir = process.cwd(), now = Date.now(), fetchImpl = globalThis.fetch, env, blogs = BLOG_NAMES, force = false} = {}) {
  const nowMs = toMs(now);
  const today = utcDay(nowMs);
  const daily = await readClarityDaily(projectDir);
  const info = await readBlogsInfo(projectDir);
  const result = {ok: true, blogs: {}};
  let changed = false;

  for (const blog of blogs) {
    const token = await resolveToken(blog, {env, projectDir});
    if (!token) { result.blogs[blog] = {skipped: true, reason: `열쇠 없음(.env ${CLARITY_ENV_KEYS[blog]})`, rows: 0}; continue; }
    const rec = daily.blogs[blog] || {projectId: null, calls: [], fetches: []};
    rec.projectId = info?.[blog]?.clarity?.projectId ?? rec.projectId ?? null;
    daily.blogs[blog] = rec;
    const todayCalls = rec.calls.filter((c) => c.utcDay === today);
    if (todayCalls.some((c) => c.status === 429)) { result.blogs[blog] = {skipped: true, reason: '오늘 429(하루 한도)가 와서 멈춤', rows: 0}; continue; }
    if (todayCalls.length >= CLARITY_DAILY_CALL_CAP) { result.blogs[blog] = {skipped: true, reason: `오늘 호출 ${todayCalls.length}번(상한 ${CLARITY_DAILY_CALL_CAP})`, rows: 0}; continue; }
    const last = rec.fetches.length ? rec.fetches[rec.fetches.length - 1] : null;
    if (!force && last && utcDay(toMs(last.at)) === today) { result.blogs[blog] = {skipped: true, reason: '같은 UTC 날 이미 받음(겹쳐 받으면 같은 방문이 두 번 섞임)', rows: 0}; continue; }

    const {numOfDays, gapDays} = pickNumOfDays(last?.at, nowMs);
    const url = `${CLARITY_API_URL}?numOfDays=${numOfDays}&dimension1=URL&dimension2=Device&dimension3=Source`;
    const at = new Date(nowMs).toISOString();
    let res = null;
    let failure = null;
    try {
      res = await fetchImpl(url, {method: 'GET', headers: {Authorization: `Bearer ${token}`, Accept: 'application/json'}, signal: AbortSignal.timeout(HTTP_TIMEOUT_MS)});
    } catch (err) {
      failure = `호출 실패: ${String(err?.message || err).split(token).join('***').slice(0, 200)}`; // allow-literal: 이유 글자 수 제한
    }
    rec.calls.push({at, utcDay: today, status: res ? res.status : 0});
    changed = true;
    if (!failure && res.status !== 200) failure = FAIL_REASONS[res.status] || `HTTP ${res.status}`;
    let json = null;
    if (!failure) {
      json = await res.json().catch(() => null);
      if (!Array.isArray(json)) failure = '응답 모양이 다름(목록이 아님)';
    }
    if (failure) { result.ok = false; result.blogs[blog] = {fetched: false, failed: true, reason: failure, status: res ? res.status : null, rows: 0}; continue; }

    const posts = await readJson(path.join(projectDir, 'data', 'blog', POST_FILES[blog]), []);
    const rows = parseInsights(json, {posts, blogHost: hostOf(info, blog)});
    rec.fetches.push({at, numOfDays, gapDays, truncated: maxInfoRows(json) >= CLARITY_ROW_LIMIT, rows});
    result.blogs[blog] = {fetched: true, numOfDays, gapDays, truncated: maxInfoRows(json) >= CLARITY_ROW_LIMIT, rows: rows.length};
  }
  if (changed) await writeClarityDaily(projectDir, daily, nowMs);
  return result;
}

// ---- 요약 -----------------------------------------------------------------------------------------

const DEVICE_KEYS = Object.freeze({mobile: 'mobile', tablet: 'mobile', pc: 'pc', desktop: 'pc'});
export const DEVICE_LABELS = Object.freeze({mobile: '휴대폰', pc: 'PC'});
const deviceKeyOf = (device) => DEVICE_KEYS[String(device ?? '').toLowerCase()] ?? null; // 이름은 가설(실제 응답에서 Mobile만 봄)

/** 가중 평균 누적기. 값이 null이면 건너뛴다. */
const acc = () => ({sum: 0, w: 0});
const accAdd = (a, value, weight) => { if (value !== null && value !== undefined && weight > 0) { a.sum += value * weight; a.w += weight; } };
const accAvg = (a) => (a.w > 0 ? round1(a.sum / a.w) : null);

const humanOf = (row) => (row.sessions !== null && row.botSessions !== null ? Math.max(0, row.sessions - row.botSessions) : null);

function newBucket() {
  return {sessions: 0, adminSessions: 0, vignetteSessions: 0, entries: {}, scroll: acc(), active: acc(), total: acc(), quickback: acc(), dead: acc(), rage: acc(), devices: {}, nr: {}};
}

function addRow(bucket, row, isPost) {
  const human = humanOf(row);
  if (human === null) return;
  if (row.vignette) { bucket.vignetteSessions += human; return; } // 전면 광고 줄은 같은 방문이 한 번 더 잡힌 것이라 방문 셈에서 뺀다
  bucket.entries[row.entry] = (bucket.entries[row.entry] || 0) + human;
  if (row.entry === ENTRY_NAMES.admin) { bucket.adminSessions += human; return; } // 우리 확인 방문일 가능성이 커서 ①~④ 셈에서 뺀다
  bucket.sessions += human;
  if (row.nrVariant) bucket.nr[row.nrVariant] = (bucket.nr[row.nrVariant] || 0) + human;
  if (!isPost) return;
  accAdd(bucket.scroll, row.scrollDepth, human);
  accAdd(bucket.active, row.activeTime, human);
  accAdd(bucket.total, row.totalTime, human);
  accAdd(bucket.quickback, row.quickbackPct, human);
  accAdd(bucket.dead, row.deadClickPct, human);
  accAdd(bucket.rage, row.rageClickPct, human);
  const dk = deviceKeyOf(row.device);
  if (dk) {
    const d = bucket.devices[dk] || (bucket.devices[dk] = {sessions: 0, scroll: acc(), active: acc()});
    d.sessions += human;
    accAdd(d.scroll, row.scrollDepth, human);
    accAdd(d.active, row.activeTime, human);
  }
}

/**
 * 해석 기준 ①~④를 한 글에 적용한다(⑤ 들어온 곳은 따로 집계). blogScroll: {mobile, pc} 같은 블로그 평균 스크롤.
 * 방문(봇·관리 화면 뺀 세션)이 minSessionsForVerdict 미만이면 '보류'.
 */
export function judgePost({sessions, activeTime, devices, blogScroll}, rules = CLARITY_RULES) {
  if (sessions < rules.minSessionsForVerdict) {
    return {state: '보류', reasons: [`글 방문 ${sessions}회 — ${rules.minSessionsForVerdict}회 전이라 판정 보류(기록만 쌓음)`]};
  }
  const reasons = [];
  if (activeTime !== null && activeTime < rules.slowLoadActiveSec) reasons.push(`평균 머문 시간 ${activeTime}초(${rules.slowLoadActiveSec}초 미만): 로딩 속도부터 확인`);
  for (const [dk, d] of Object.entries(devices || {})) {
    const label = DEVICE_LABELS[dk];
    const sections = d.sections;
    const scroll = d.scrollDepth;
    if (scroll === null || scroll === undefined) continue;
    const answerEnd = firstAnswerEndPct(sections);
    const bodyEnd = (sections || []).find((s) => s.kind === 'body-end')?.topPct ?? null;
    if (answerEnd !== null && bodyEnd !== null && scroll >= answerEnd && scroll < bodyEnd && d.activeTime !== null && d.activeTime >= rules.satisfiedLeaveActiveSec) {
      reasons.push(`${label}: 첫 답 구간(${answerEnd}%) 뒤에서 떠났고 머문 시간 ${d.activeTime}초(${rules.satisfiedLeaveActiveSec}초 이상): 만족한 이탈 가능`);
    }
    const avg = blogScroll?.[dk] ?? null;
    if (avg !== null && avg - scroll > rules.earlyLeaveGapPct) {
      const where = d.reach?.text || `${scroll}%(구간 지도 없음)`;
      reasons.push(`${label}: 같은 블로그 평균 스크롤 ${avg}%보다 ${round1(avg - scroll)}%p 낮음 — 유난히 일찍 떠남: ${where}`);
    }
  }
  return {state: '보기', reasons: reasons.length ? reasons : ['기준 ②~④에 걸리는 것 없음']};
}

/**
 * 받은 기록(daily)·구간 지도(maps)·글 목록(posts: {tech: [...], english: [...]})으로 글별 누적을 만든다. 쓰기는 하지 않는다.
 * 스크롤·머문 시간은 페이지 조회 수가 응답에 없어 세션 수 가중으로 근사한다(weighting: 'sessions-approx').
 */
export function summarizeClarity({daily, maps, posts = {}, now = Date.now(), rules = CLARITY_RULES} = {}) {
  const out = {generatedAt: new Date(toMs(now)).toISOString(), weighting: 'sessions-approx', rules, blogs: {}};
  for (const [blog, rec] of Object.entries(daily?.blogs || {})) {
    const fetches = rec.fetches || [];
    const topicInfo = new Map((posts[blog] || []).filter((p) => p?.topicId).map((p) => [p.topicId, p]));
    const all = newBucket();
    const perPost = new Map();
    const blogDevice = {mobile: acc(), pc: acc()};
    for (const f of fetches) {
      for (const row of f.rows || []) {
        addRow(all, row, false);
        if (!row.topicId) continue;
        if (!perPost.has(row.topicId)) perPost.set(row.topicId, newBucket());
        addRow(perPost.get(row.topicId), row, true);
        const dk = deviceKeyOf(row.device);
        const human = humanOf(row);
        if (dk && human !== null && !row.vignette && row.entry !== ENTRY_NAMES.admin) accAdd(blogDevice[dk], row.scrollDepth, human);
      }
    }
    const blogScroll = {mobile: accAvg(blogDevice.mobile), pc: accAvg(blogDevice.pc)};
    const postList = [...perPost.entries()].map(([topicId, b]) => {
      const map = maps?.blogs?.[blog]?.[topicId] || maps?.[blog]?.[topicId] || null;
      const devices = {};
      for (const [dk, d] of Object.entries(b.devices)) {
        const scrollDepth = accAvg(d.scroll);
        const sections = map?.[dk]?.sections || null;
        const reach = sections && scrollDepth !== null ? describeReach(scrollDepth, sections) : null;
        devices[dk] = {
          sessions: d.sessions,
          scrollDepth,
          activeTime: accAvg(d.active),
          reach: reach ? {...reach, text: `${DEVICE_LABELS[dk]} ${reach.text}`, hypothesis: rules.scrollDefinition} : null,
          sections,
        };
      }
      const activeTime = accAvg(b.active);
      const verdict = judgePost({sessions: b.sessions, activeTime, devices, blogScroll}, rules);
      for (const d of Object.values(devices)) delete d.sections;
      return {
        topicId,
        url: topicInfo.get(topicId)?.url ?? null,
        sessions: b.sessions,
        adminSessions: b.adminSessions,
        vignetteSessions: b.vignetteSessions,
        entries: b.entries,
        scrollDepth: accAvg(b.scroll),
        activeTime,
        totalTime: accAvg(b.total),
        quickbackPct: accAvg(b.quickback),
        deadClickPct: accAvg(b.dead),
        rageClickPct: accAvg(b.rage),
        devices,
        verdict,
      };
    }).sort((a, b) => b.sessions - a.sessions || a.topicId.localeCompare(b.topicId));
    out.blogs[blog] = {
      projectId: rec.projectId ?? null,
      fetches: fetches.length,
      firstFetchAt: fetches[0]?.at ?? null,
      lastFetchAt: fetches.length ? fetches[fetches.length - 1].at : null,
      gaps: fetches.filter((f) => f.gapDays > 0).map((f) => ({at: f.at, gapDays: f.gapDays})),
      truncatedFetches: fetches.filter((f) => f.truncated).length,
      sessions: all.sessions,
      adminSessions: all.adminSessions,
      vignetteSessions: all.vignetteSessions,
      entries: all.entries,
      nrVariants: all.nr,
      blogScroll,
      posts: postList,
    };
  }
  return out;
}

/** 파일에서 모아 요약을 만들고 data/blog/clarity-summary.json에 쓴다(write:false면 쓰지 않는다). */
export async function buildClaritySummary({projectDir = process.cwd(), now = Date.now(), write = true} = {}) {
  const [daily, maps, tech, english] = await Promise.all([
    readClarityDaily(projectDir),
    readSectionMaps(projectDir),
    readJson(path.join(projectDir, 'data', 'blog', POST_FILES.tech), []),
    readJson(path.join(projectDir, 'data', 'blog', POST_FILES.english), []),
  ]);
  const summary = summarizeClarity({daily, maps, posts: {tech, english}, now});
  if (write) {
    await mkdir(path.join(projectDir, 'data', 'blog'), {recursive: true});
    await writeFile(path.join(projectDir, CLARITY_SUMMARY_REL), `${JSON.stringify(summary, null, 2)}\n`);
  }
  return summary;
}

/** 새벽 루프 한 단계: 받기 → 낡은 지도 다시 재기 → 요약. 어느 하나가 실패해도 다음으로 가고 돌려주는 값에는 줄 수·이유만 담는다. */
export async function runClarityDaily({projectDir = process.cwd(), now = new Date(), fetchImpl = globalThis.fetch, env, measure} = {}) {
  const out = {collect: null, maps: null, summary: null, errors: []};
  try {
    const c = await collectClarity({projectDir, now, fetchImpl, env});
    out.collect = Object.fromEntries(Object.entries(c.blogs).map(([b, r]) => [b, r.fetched ? {rows: r.rows} : {skipped: r.reason}]));
    if (!c.ok) out.errors.push(...Object.entries(c.blogs).filter(([, r]) => r.failed).map(([b, r]) => `${b}: ${r.reason}`));
  } catch (err) { out.errors.push(`받기: ${err.message}`); }
  try {
    const m = await measureStaleMaps({projectDir, now, ...(measure ? {measure} : {})});
    out.maps = {measured: m.measured, fresh: m.fresh, failed: m.failed.length};
    if (m.failed.length) out.errors.push(...m.failed.map((f) => `지도 ${f.blog}/${f.topicId}: ${f.reason}`));
  } catch (err) { out.errors.push(`지도: ${err.message}`); }
  try {
    const s = await buildClaritySummary({projectDir, now});
    out.summary = Object.fromEntries(Object.entries(s.blogs).map(([b, r]) => [b, {posts: r.posts.length, sessions: r.sessions}]));
  } catch (err) { out.errors.push(`요약: ${err.message}`); }
  return out;
}

// ---- 사람이 읽는 표 --------------------------------------------------------------------------------

export function formatReport(summary, blog) {
  const b = summary.blogs?.[blog];
  if (!b) return `[${blog}] 받은 기록이 아직 없습니다.`;
  const lines = [];
  lines.push(`[${blog}] 받은 ${b.fetches}번 · 마지막 ${b.lastFetchAt ?? '없음'} · 방문 ${b.sessions}회(관리 화면 ${b.adminSessions}회 따로, 전면 광고 줄 ${b.vignetteSessions}회 따로)`);
  lines.push(`  들어온 곳: ${Object.entries(b.entries).map(([k, v]) => `${k} ${v}`).join(' · ') || '없음'}`);
  lines.push(`  블로그 평균 스크롤: 휴대폰 ${b.blogScroll.mobile ?? '-'}% · PC ${b.blogScroll.pc ?? '-'}% (${summary.rules.scrollDefinition})`);
  for (const p of b.posts) {
    lines.push(`- ${p.topicId} | 방문 ${p.sessions} | 머문 ${p.activeTime ?? '-'}초 | 스크롤 ${p.scrollDepth ?? '-'}% | ${p.verdict.state}`);
    for (const d of Object.values(p.devices)) if (d.reach?.text) lines.push(`    ${d.reach.text}`);
    for (const r of p.verdict.reasons) lines.push(`    · ${r}`);
  }
  return lines.join('\n');
}

// ---- 명령 줄 ---------------------------------------------------------------------------------------

function parseArgs(argv) {
  const flags = {};
  for (const a of argv) {
    const m = a.match(/^--([^=]+)(?:=(.*))?$/);
    if (m) flags[m[1]] = m[2] ?? true;
  }
  return flags;
}

async function main(argv) {
  const [cmd, ...rest] = argv;
  const flags = parseArgs(rest);
  const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const blogs = flags.blog ? [String(flags.blog)] : [...BLOG_NAMES];
  if (blogs.some((b) => !BLOG_NAMES.includes(b))) throw new Error('--blog는 tech 또는 english');
  if (cmd === 'collect') {
    const r = await collectClarity({projectDir, blogs, force: Boolean(flags.force)});
    for (const [b, x] of Object.entries(r.blogs)) console.log(`[${b}] ${x.fetched ? `받음 ${x.rows}줄(${x.numOfDays}일${x.truncated ? ', 잘렸을 수 있음' : ''})` : `${x.failed ? '실패' : '건너뜀'}: ${x.reason}`}`);
    if (!r.ok) process.exitCode = 1;
  } else if (cmd === 'summary') {
    const s = await buildClaritySummary({projectDir});
    for (const b of Object.keys(s.blogs)) console.log(`[${b}] 글 ${s.blogs[b].posts.length}편 · 방문 ${s.blogs[b].sessions}회 → ${CLARITY_SUMMARY_REL}`);
  } else if (cmd === 'measure') {
    const staleDays = flags['stale-days'] ? Number(flags['stale-days']) : undefined;
    const r = await measureStaleMaps({projectDir, blogs, topic: flags.topic ? String(flags.topic) : null, ...(staleDays ? {staleDays} : {})});
    console.log(`잰 글 ${r.measured}편 · 최근에 잰 글 ${r.fresh}편 · 실패 ${r.failed.length}편`);
    for (const f of r.failed) console.log(`  실패 ${f.blog}/${f.topicId}: ${f.reason}`);
    for (const key of r.measuredTopics) {
      const [b, t] = key.split(':');
      const entry = r.maps.blogs[b][t];
      for (const dev of ['mobile', 'pc']) {
        const m = entry[dev];
        console.log(`${key} ${dev}: 높이 ${m.docHeight}px · 열린 주소 ${m.finalUrl}${dev === 'mobile' ? (m.mobileUrl ? ' (?m=1 열림)' : ' (?m=1 아님)') : ''}`);
        console.log(`  ${m.sections.map((s) => `${s.kind}${s.label ? `[${s.label}]` : ''}@${s.topPct}`).join(' | ')}`);
      }
    }
  } else if (cmd === 'report') {
    if (!flags.blog) throw new Error('report는 --blog=tech|english가 필요합니다.');
    console.log(formatReport(await buildClaritySummary({projectDir, write: false}), blogs[0]));
  } else {
    console.log('사용법: node scripts/blog/clarity-daily.mjs collect [--blog=tech|english] [--force] | summary | measure [--blog] [--topic] [--stale-days=7] | report --blog=tech|english');
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { await main(process.argv.slice(2)); } catch (err) { console.error(`Clarity 실패: ${err.message}`); process.exitCode = 1; }
}
