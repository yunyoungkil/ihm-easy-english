import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {
  CLARITY_API_URL,
  CLARITY_DAILY_CALL_CAP,
  CLARITY_DAILY_REL,
  CLARITY_ENV_KEYS,
  CLARITY_RULES,
  classifyEntry,
  collectClarity,
  formatReport,
  normalizeUrl,
  parseInsights,
  pickNumOfDays,
  readClarityDaily,
  runClarityDaily,
  summarizeClarity,
} from '../blog/clarity-daily.mjs';
import {classifySectionElements, describeReach, measureStaleMaps} from '../blog/section-map.mjs';

const TOKEN_TECH = 'tok-tech-SECRET-9f3a';
const TOKEN_EN = 'tok-en-SECRET-71bc';
const POWER = 'https://tech.d40m.com/2026/12/power-bank-in-flight-rules-wh-check.html';
const EP27 = 'https://english.d40m.com/2026/12/ep27-s-ending.html';

function makeProject() {
  const dir = mkdtempSync(path.join(tmpdir(), 'blog-clarity-'));
  mkdirSync(path.join(dir, 'data', 'blog'), {recursive: true});
  writeFileSync(path.join(dir, 'data', 'blog', 'blogs.json'), JSON.stringify({
    tech: {url: 'https://tech.d40m.com/', clarity: {projectId: 'zrtgeg5uul'}},
    english: {url: 'https://english.d40m.com/', clarity: {projectId: 'zrth8dbonc'}},
  }));
  writeFileSync(path.join(dir, 'data', 'blog', 'tech-posts.json'), JSON.stringify([{topicId: 'power-bank-in-flight-rules-wh-check', url: POWER, status: 'live', scheduledAt: '2026-12-09T20:00:00+09:00'}]));
  writeFileSync(path.join(dir, 'data', 'blog', 'english-posts.json'), JSON.stringify([{topicId: 'ep27-s-ending', url: EP27, status: 'live', scheduledAt: '2026-12-11T20:00:00+09:00'}]));
  return dir;
}

// 길 안내 ⑦ 모양: 지표 9개, 줄 순서가 지표마다 다르고 차원 칸은 Url·Device·Source. 숫자·글자 숫자가 섞여 온다.
function fixtureResponse(host, postUrl) {
  const mine = {Url: `${postUrl}?m=1`, Device: 'Mobile', Source: host};
  const vig = {Url: `https://${host}/?m=1#google_vignette`, Device: 'Mobile', Source: 'www.blogger.com'};
  const home = {Url: `https://${host}/?m=1`, Device: 'Mobile', Source: 'www.blogger.com'};
  const click = (key, pct) => ({sessionsCount: 1, sessionsWithMetricPercentage: pct, sessionsWithoutMetricPercentage: 100 - pct, pagesViews: 1, subTotal: 1, ...key});
  return [
    {metricName: 'DeadClickCount', information: [click(mine, 0), click(vig, 0), click(home, 0)]},
    {metricName: 'ExcessiveScroll', information: [click(mine, 0)]},
    {metricName: 'RageClickCount', information: [click(home, 0), click(mine, 100)]},
    {metricName: 'QuickbackClick', information: [click(vig, 0), click(home, 100), click(mine, 0)]},
    {metricName: 'ScriptErrorCount', information: [click(mine, 0)]},
    {metricName: 'ErrorClickCount', information: [click(mine, 0)]},
    {metricName: 'ScrollDepth', information: [{averageScrollDepth: 96, ...vig}, {averageScrollDepth: '98', ...home}, {averageScrollDepth: 100, ...mine}]},
    {metricName: 'Traffic', information: [
      {totalSessionCount: 1, totalBotSessionCount: 0, distinctUserCount: 1, pagesPerSessionPercentage: 3, ...mine},
      {totalSessionCount: '2', totalBotSessionCount: '1', distinctUserCount: '1', pagesPerSessionPercentage: 3, ...vig},
      {totalSessionCount: 1, totalBotSessionCount: 0, distinctUserCount: 1, pagesPerSessionPercentage: 3, ...home},
    ]},
    {metricName: 'EngagementTime', information: [{totalTime: 2, activeTime: 2, ...vig}, {totalTime: '10', activeTime: 'abc', ...home}, {totalTime: 309, activeTime: 154, ...mine}]},
  ];
}

const okRes = (json) => ({status: 200, ok: true, json: async () => json});

function fakeFetch(handler) {
  const calls = [];
  const fn = async (url, init) => {
    const token = String(init?.headers?.Authorization || '').replace('Bearer ', '');
    calls.push({url, token, headers: init?.headers, method: init?.method});
    return handler({url, token, n: calls.length});
  };
  fn.calls = calls;
  return fn;
}

const ENV_BOTH = {[CLARITY_ENV_KEYS.tech]: TOKEN_TECH, [CLARITY_ENV_KEYS.english]: TOKEN_EN};
const NOW = Date.parse('2026-12-14T16:00:00Z');

function allText(dir) {
  const out = [];
  const walk = (d) => { for (const n of readdirSync(d, {withFileTypes: true})) { const p = path.join(d, n.name); if (n.isDirectory()) walk(p); else out.push(readFileSync(p, 'utf8')); } };
  walk(dir);
  return out.join('\n');
}

test('normalizeUrl: 쿼리·조각·끝 /를 지우고 이어 읽기·전면 광고 조각의 뜻을 남긴다', () => {
  assert.deepEqual(normalizeUrl(`${EP27}?m=1#nr-curious-end`), {url: EP27, nrVariant: 'curious', vignette: false});
  assert.deepEqual(normalizeUrl(`${EP27}/?m=1#nr-next-in`), {url: EP27, nrVariant: 'next', vignette: false});
  assert.deepEqual(normalizeUrl('https://english.d40m.com/?m=1#google_vignette'), {url: 'https://english.d40m.com/', nrVariant: null, vignette: true});
  assert.deepEqual(normalizeUrl(`${EP27}?m=1`), {url: EP27, nrVariant: null, vignette: false});
  assert.equal(normalizeUrl('https://english.d40m.com/search/label/sound?m=1').url, 'https://english.d40m.com/search/label/sound');
});

test('classifyEntry: 들어온 곳을 가르고 관리 화면은 따로 둔다', () => {
  assert.equal(classifyEntry('tech.d40m.com', 'tech.d40m.com'), '블로그 안 이동');
  assert.equal(classifyEntry('www.blogger.com', 'tech.d40m.com'), '관리 화면');
  assert.equal(classifyEntry('m.youtube.com', 'tech.d40m.com'), '유튜브');
  for (const s of ['google', 'www.google.com', 'search.naver.com', 'm.search.daum.net', 'www.bing.com']) assert.equal(classifyEntry(s, 'tech.d40m.com'), '검색', s);
  assert.equal(classifyEntry('', 'tech.d40m.com'), '기타');
  assert.equal(classifyEntry(null, 'tech.d40m.com'), '기타');
  assert.equal(classifyEntry('t.co', 'tech.d40m.com'), '기타');
});

test('pickNumOfDays: 처음 1, 20시간 1, 40시간 2, 5일 뒤 3(빈 날 2)', () => {
  const now = Date.parse('2026-12-14T00:00:00Z');
  const ago = (h) => new Date(now - h * 3_600_000).toISOString();
  assert.deepEqual(pickNumOfDays(null, now), {numOfDays: 1, gapDays: 0});
  assert.deepEqual(pickNumOfDays(ago(20), now), {numOfDays: 1, gapDays: 0});
  assert.deepEqual(pickNumOfDays(ago(40), now), {numOfDays: 2, gapDays: 0});
  assert.deepEqual(pickNumOfDays(ago(120), now), {numOfDays: 3, gapDays: 2});
  assert.deepEqual(pickNumOfDays('깨진 값', now), {numOfDays: 1, gapDays: 0});
});

test('parseInsights: 길 안내 ⑦ 응답을 Url+Device+Source 열쇠로 한 줄에 합치고 숫자·글자 숫자를 바꾼다', () => {
  const posts = [{topicId: 'power-bank-in-flight-rules-wh-check', url: POWER}];
  const rows = parseInsights(fixtureResponse('tech.d40m.com', POWER), {posts, blogHost: 'tech.d40m.com'});
  assert.equal(rows.length, 3);
  const mine = rows.find((r) => r.url === POWER);
  assert.equal(mine.topicId, 'power-bank-in-flight-rules-wh-check');
  assert.equal(mine.entry, '블로그 안 이동');
  assert.deepEqual([mine.sessions, mine.botSessions, mine.distinctUsers, mine.scrollDepth, mine.activeTime, mine.totalTime], [1, 0, 1, 100, 154, 309]);
  assert.deepEqual([mine.quickbackPct, mine.deadClickPct, mine.rageClickPct], [0, 0, 100]);
  const vig = rows.find((r) => r.vignette);
  assert.equal(vig.url, 'https://tech.d40m.com/');
  assert.equal(vig.topicId, null);
  assert.equal(vig.entry, '관리 화면');
  assert.deepEqual([vig.sessions, vig.botSessions, vig.scrollDepth], [2, 1, 96]); // 글자 '2'·'1'도 숫자로
  const home = rows.find((r) => !r.vignette && r.url === 'https://tech.d40m.com/');
  assert.equal(home.scrollDepth, 98); // 글자 '98'
  assert.equal(home.totalTime, 10);
  assert.equal(home.activeTime, null, '숫자가 아니면 null(0으로 바꾸지 않는다)');
  assert.equal(home.nrVariant, null);
  assert.throws(() => parseInsights({}), /목록/);
});

test('collectClarity ①: 열쇠 없는 블로그는 호출 0·건너뜀(실패 아님)', async () => {
  const dir = makeProject();
  try {
    const f = fakeFetch(() => okRes(fixtureResponse('tech.d40m.com', POWER)));
    const r = await collectClarity({projectDir: dir, now: NOW, fetchImpl: f, env: {[CLARITY_ENV_KEYS.tech]: TOKEN_TECH}});
    assert.equal(r.ok, true);
    assert.equal(r.blogs.english.skipped, true);
    assert.match(r.blogs.english.reason, /열쇠 없음/);
    assert.equal(f.calls.length, 1);
    assert.equal(f.calls[0].token, TOKEN_TECH);
    const none = fakeFetch(() => okRes([]));
    const dir2 = makeProject();
    try {
      const r2 = await collectClarity({projectDir: dir2, now: NOW, fetchImpl: none, env: {}});
      assert.equal(none.calls.length, 0);
      assert.equal(r2.blogs.tech.skipped && r2.blogs.english.skipped, true);
    } finally { rmSync(dir2, {recursive: true, force: true}); }
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('collectClarity ②·⑥·⑦: 같은 UTC 날 두 번째는 호출 0(force면 1), 보낸 머리·주소와 토큰 비노출, 받은 줄이 맞다', async () => {
  const dir = makeProject();
  const logged = [];
  const orig = {log: console.log, error: console.error, warn: console.warn};
  console.log = (...a) => logged.push(a.join(' ')); console.error = console.log; console.warn = console.log;
  try {
    const f = fakeFetch(({token}) => okRes(token === TOKEN_TECH ? fixtureResponse('tech.d40m.com', POWER) : fixtureResponse('english.d40m.com', EP27)));
    const r = await collectClarity({projectDir: dir, now: NOW, fetchImpl: f, env: ENV_BOTH});
    assert.equal(f.calls.length, 2, '블로그당 1번만');
    assert.equal(r.blogs.tech.fetched, true);
    assert.equal(r.blogs.tech.rows, 3);
    assert.equal(r.blogs.tech.numOfDays, 1);
    for (const c of f.calls) {
      assert.ok(c.url.startsWith(`${CLARITY_API_URL}?numOfDays=1&dimension1=URL&dimension2=Device&dimension3=Source`), c.url);
      assert.match(c.headers.Authorization, /^Bearer tok-/);
      assert.equal(c.method, 'GET');
    }
    const daily = await readClarityDaily(dir);
    assert.equal(daily.blogs.tech.projectId, 'zrtgeg5uul');
    assert.equal(daily.blogs.english.fetches[0].rows.find((x) => x.topicId === 'ep27-s-ending').scrollDepth, 100);
    assert.deepEqual(daily.blogs.tech.calls[0], {at: new Date(NOW).toISOString(), utcDay: '2026-12-14', status: 200});

    const f2 = fakeFetch(() => okRes(fixtureResponse('tech.d40m.com', POWER)));
    const r2 = await collectClarity({projectDir: dir, now: NOW + 3_600_000, fetchImpl: f2, env: ENV_BOTH});
    assert.equal(f2.calls.length, 0);
    assert.match(r2.blogs.tech.reason, /같은 UTC 날/);
    const r3 = await collectClarity({projectDir: dir, now: NOW + 3_600_000, fetchImpl: f2, env: ENV_BOTH, force: true});
    assert.equal(f2.calls.length, 2);
    assert.equal(r3.blogs.tech.fetched, true);

    const everything = `${allText(dir)}\n${JSON.stringify([r, r2, r3])}\n${logged.join('\n')}`;
    assert.ok(!everything.includes(TOKEN_TECH) && !everything.includes(TOKEN_EN), '토큰 글자가 기록·돌려준 값·로그에 있다');
  } finally { Object.assign(console, orig); rmSync(dir, {recursive: true, force: true}); }
});

test('collectClarity: 다음 날은 겹치지 않게 기간을 고르고, 3일 넘게 비면 3과 빈 날을 적는다', async () => {
  const dir = makeProject();
  try {
    const f = fakeFetch(() => okRes(fixtureResponse('tech.d40m.com', POWER)));
    await collectClarity({projectDir: dir, now: NOW, fetchImpl: f, env: ENV_BOTH, blogs: ['tech']});
    await collectClarity({projectDir: dir, now: NOW + 24 * 3_600_000 - 60_000, fetchImpl: f, env: ENV_BOTH, blogs: ['tech']});
    assert.match(f.calls[1].url, /numOfDays=1&/);
    // 12/14 검사 지적: 매일 같은 시각 루프는 24시간을 몇 분 넘기는 게 보통이다 — 그래도 1이어야 앞날과 통째로 겹치지 않는다
    for (const hours of [24 + 5 / 60, 24.07, 23.9]) assert.equal(pickNumOfDays(new Date(NOW).toISOString(), NOW + hours * 3_600_000).numOfDays, 1, `${hours}시간 뒤`);
    assert.equal(pickNumOfDays(new Date(NOW).toISOString(), NOW + (48 + 5 / 60) * 3_600_000).numOfDays, 2, '하루 건너뛰면 2');
    await collectClarity({projectDir: dir, now: NOW + 7 * 24 * 3_600_000, fetchImpl: f, env: ENV_BOTH, blogs: ['tech']});
    assert.match(f.calls[2].url, /numOfDays=3&/);
    const last = (await readClarityDaily(dir)).blogs.tech.fetches.at(-1);
    assert.equal(last.numOfDays, 3);
    assert.ok(last.gapDays >= 1);
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('collectClarity ③: 그날 4번 찬 블로그는 호출 0', async () => {
  const dir = makeProject();
  try {
    const calls = Array.from({length: CLARITY_DAILY_CALL_CAP}, (_, i) => ({at: new Date(NOW - i * 60_000).toISOString(), utcDay: '2026-12-14', status: 200}));
    writeFileSync(path.join(dir, CLARITY_DAILY_REL), JSON.stringify({blogs: {tech: {projectId: 'zrtgeg5uul', calls, fetches: [{head: {at: '2026-12-13T16:00:00.000Z', numOfDays: 1, gapDays: 0, truncated: false}, rows: []}]}}}));
    const f = fakeFetch(() => okRes([]));
    const r = await collectClarity({projectDir: dir, now: NOW, fetchImpl: f, env: ENV_BOTH, blogs: ['tech'], force: true});
    assert.equal(f.calls.length, 0);
    assert.match(r.blogs.tech.reason, /상한/);
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('collectClarity ④·⑤: 429면 그 블로그만 그날 멈추고 다음 블로그는 계속, 401은 이유에 토큰', async () => {
  const dir = makeProject();
  try {
    const f = fakeFetch(({token}) => (token === TOKEN_TECH ? {status: 429, ok: false, json: async () => ({})} : okRes(fixtureResponse('english.d40m.com', EP27))));
    const r = await collectClarity({projectDir: dir, now: NOW, fetchImpl: f, env: ENV_BOTH});
    assert.equal(r.ok, false);
    assert.equal(r.blogs.tech.failed, true);
    assert.match(r.blogs.tech.reason, /429/);
    assert.equal(r.blogs.english.fetched, true);
    const again = fakeFetch(() => okRes([]));
    const r2 = await collectClarity({projectDir: dir, now: NOW + 600_000, fetchImpl: again, env: ENV_BOTH, blogs: ['tech'], force: true});
    assert.equal(again.calls.length, 0, '429 뒤에는 그날 더 부르지 않는다');
    assert.match(r2.blogs.tech.reason, /429/);

    const dir2 = makeProject();
    try {
      const f401 = fakeFetch(() => ({status: 401, ok: false, json: async () => ({})}));
      const r401 = await collectClarity({projectDir: dir2, now: NOW, fetchImpl: f401, env: ENV_BOTH, blogs: ['tech']});
      assert.equal(r401.ok, false);
      assert.match(r401.blogs.tech.reason, /토큰/);
      assert.ok(!JSON.stringify(r401).includes(TOKEN_TECH));
      assert.equal((await readClarityDaily(dir2)).blogs.tech.calls[0].status, 401, '실패한 호출도 한도 셈에 넣는다');
    } finally { rmSync(dir2, {recursive: true, force: true}); }
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('collectClarity ⑧: 지표 줄이 1,000이면 truncated: true', async () => {
  const dir = makeProject();
  try {
    const info = Array.from({length: 1000}, (_, i) => ({totalSessionCount: 1, totalBotSessionCount: 0, distinctUserCount: 1, pagesPerSessionPercentage: 1, Url: `https://tech.d40m.com/p${i}.html?m=1`, Device: 'Mobile', Source: 'google'}));
    const f = fakeFetch(() => okRes([{metricName: 'Traffic', information: info}]));
    const r = await collectClarity({projectDir: dir, now: NOW, fetchImpl: f, env: ENV_BOTH, blogs: ['tech']});
    assert.equal(r.blogs.tech.truncated, true);
    assert.equal((await readClarityDaily(dir)).blogs.tech.fetches[0].truncated, true);
    assert.equal(r.blogs.tech.rows, 1000);
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

// ---- 요약 ----------------------------------------------------------------------------------------

function row(over) {
  return {url: POWER, topicId: 'p', device: 'Mobile', source: 'google', entry: '검색', sessions: 10, botSessions: 0, distinctUsers: 1, scrollDepth: 50, activeTime: 20, totalTime: 25, quickbackPct: 0, deadClickPct: 0, rageClickPct: 0, nrVariant: null, vignette: false, ...over};
}
const dailyOf = (rows) => ({blogs: {tech: {projectId: 'zrtgeg5uul', calls: [], fetches: [{at: '2026-12-14T00:00:00.000Z', numOfDays: 1, gapDays: 0, truncated: false, rows}]}}});
const postOf = (b, id) => b.posts.find((p) => p.topicId === id);

test('summarizeClarity ④: 세션 수 가중 평균, 99회는 보류, 관리 화면은 셈에서 빠지고 따로 보인다', () => {
  const s = summarizeClarity({daily: dailyOf([
    row({topicId: 'w', sessions: 30, scrollDepth: 40, activeTime: 20}),
    row({topicId: 'w', source: 'm.search.naver.com', sessions: 70, scrollDepth: 80, activeTime: 60}),
    row({topicId: 'n99', sessions: 99}),
    row({topicId: 'adm', source: 'www.blogger.com', entry: '관리 화면', sessions: 50}),
    row({topicId: 'adm', sessions: 60}),
  ]), maps: {}, posts: {tech: [{topicId: 'w', url: POWER}]}});
  const b = s.blogs.tech;
  assert.equal(s.weighting, 'sessions-approx');
  const w = postOf(b, 'w');
  assert.equal(w.sessions, 100);
  assert.equal(w.scrollDepth, 68);
  assert.equal(w.activeTime, 48);
  assert.equal(w.url, POWER);
  assert.equal(w.verdict.state, '보기');
  assert.equal(postOf(b, 'n99').verdict.state, '보류');
  assert.ok(postOf(b, 'n99').verdict.reasons[0].includes('99'));
  const adm = postOf(b, 'adm');
  assert.equal(adm.sessions, 60);
  assert.equal(adm.adminSessions, 50);
  assert.equal(adm.verdict.state, '보류');
  assert.ok(adm.verdict.reasons[0].includes('60') && !adm.verdict.reasons[0].includes('110'));
  assert.deepEqual(adm.entries, {'관리 화면': 50, 검색: 60});
});

test('summarizeClarity: 봇 세션은 방문에서 빠지고, 값이 빈 줄은 평균에서 빠진다(0으로 치지 않는다)', () => {
  const s = summarizeClarity({daily: dailyOf([
    row({topicId: 'b', sessions: 120, botSessions: 20, scrollDepth: 50, activeTime: null}),
    row({topicId: 'b', source: 'bing', sessions: 100, botSessions: 0, scrollDepth: null, activeTime: 40}),
    row({topicId: 'b', source: 'x', sessions: 5, botSessions: null, scrollDepth: 10}),
  ]), maps: {}, posts: {}});
  const p = postOf(s.blogs.tech, 'b');
  assert.equal(p.sessions, 200);
  assert.equal(p.scrollDepth, 50);
  assert.equal(p.activeTime, 40);
});

const MAP = {
  mobile: {sections: [
    {kind: 'body-start', label: null, topPct: 5}, {kind: 'h2', label: 'Q1', topPct: 10}, {kind: 'h2', label: 'Q2', topPct: 40},
    {kind: 'video', label: null, topPct: 60}, {kind: 'body-end', label: null, topPct: 90}, {kind: 'comments', label: null, topPct: 92},
  ]},
};

test('summarizeClarity ②~④: 100회 이상이면 로딩·만족한 이탈·유난히 일찍 떠남이 각각 한 번씩 걸린다', () => {
  const maps = {blogs: {tech: {A: MAP, B: MAP, C: MAP}}};
  const s = summarizeClarity({daily: dailyOf([
    row({topicId: 'A', sessions: 100, scrollDepth: 90, activeTime: 6}),
    row({topicId: 'A', sessions: 10, vignette: true, scrollDepth: 99}),
    row({topicId: 'B', sessions: 100, scrollDepth: 70, activeTime: 40}),
    row({topicId: 'C', sessions: 100, scrollDepth: 20, activeTime: 20}),
  ]), maps, posts: {}});
  const b = s.blogs.tech;
  assert.equal(b.blogScroll.mobile, 60);
  const a = postOf(b, 'A');
  assert.equal(a.vignetteSessions, 10);
  assert.equal(a.sessions, 100, '전면 광고 줄은 방문 셈에 넣지 않는다');
  assert.equal(a.verdict.state, '보기');
  assert.equal(a.verdict.reasons.length, 1);
  assert.match(a.verdict.reasons[0], /로딩 속도부터/);
  const bb = postOf(b, 'B');
  assert.equal(bb.verdict.reasons.length, 1);
  assert.match(bb.verdict.reasons[0], /만족한 이탈 가능/);
  const c = postOf(b, 'C');
  assert.equal(c.verdict.reasons.length, 1);
  assert.match(c.verdict.reasons[0], /유난히 일찍 떠남: 휴대폰 20%: 'Q1' 구간까지, 다음 Q2 40%/);
  assert.equal(c.devices.mobile.reach.text, "휴대폰 20%: 'Q1' 구간까지, 다음 Q2 40%");
  assert.ok(c.devices.mobile.reach.hypothesis.includes('가설'));
  assert.equal(CLARITY_RULES.minSessionsForVerdict, 100);
});

test('summarizeClarity: 들어온 곳·전면 광고·이어 읽기 표시를 따로 집계하고 지도가 없으면 reach는 null', () => {
  const s = summarizeClarity({daily: dailyOf([
    row({topicId: 'p', source: 'google', entry: '검색', sessions: 7}),
    row({topicId: 'p', source: 'm.youtube.com', entry: '유튜브', sessions: 3}),
    row({topicId: 'p', source: 'tech.d40m.com', entry: '블로그 안 이동', sessions: 2, nrVariant: 'curious'}),
    row({topicId: 'p', vignette: true, sessions: 4}),
    row({topicId: null, url: 'https://tech.d40m.com/', source: 'www.blogger.com', entry: '관리 화면', sessions: 9}),
  ]), maps: {}, posts: {}});
  const b = s.blogs.tech;
  assert.deepEqual(b.entries, {검색: 7, 유튜브: 3, '블로그 안 이동': 2, '관리 화면': 9});
  assert.equal(b.vignetteSessions, 4);
  assert.deepEqual(b.nrVariants, {curious: 2});
  assert.equal(b.adminSessions, 9);
  assert.equal(b.posts.length, 1);
  assert.equal(b.posts[0].devices.mobile.reach, null);
  assert.ok(formatReport(s, 'tech').includes('보류'));
});

// ---- 구간 지도 ---------------------------------------------------------------------------------

test('classifySectionElements: 종류·이름·위치(%)와 순서가 맞다(첫 그림만 대표 그림, 광고는 자리 글자)', () => {
  const list = [
    {tag: 'DIV', className: '__body-end', topPx: 900},
    {tag: 'DIV', className: 'post-body', topPx: 50},
    {tag: 'IMG', className: '', topPx: 55},
    {tag: 'IMG', className: '', topPx: 300},
    {tag: 'H2', className: '', text: '  자주 놓치는 house 복수형과 짧은 필수 표현 정리  ', topPx: 395},
    {tag: 'TABLE', className: '', topPx: 195},
    {tag: 'DIV', className: 'blog-ad-slot blog-ad-b', adPos: 'b', topPx: 271},
    {tag: 'SECTION', className: 'en-video-wrap', topPx: 473},
    {tag: 'DETAILS', className: '', topPx: 500},
    {tag: 'SECTION', className: 'en-study-room', topPx: 532},
    {tag: 'SECTION', className: 'blog-product', topPx: 600},
    {tag: 'P', className: 'next-read-inline', topPx: 650},
    {tag: 'SECTION', className: 'next-read', topPx: 789},
    {tag: 'SECTION', className: 'blog-sources', topPx: 827},
    {tag: 'DIV', className: 'comments', id: 'comments', topPx: 955},
    {tag: 'P', className: 'plain', topPx: 100},
  ];
  const got = classifySectionElements(list, 1000);
  assert.deepEqual(got.map((s) => [s.kind, s.topPct]), [
    ['body-start', 5], ['hero', 5.5], ['table', 19.5], ['ad', 27.1], ['h2', 39.5], ['video', 47.3], ['quiz', 50],
    ['study', 53.2], ['product', 60], ['next-inline', 65], ['next-end', 78.9], ['sources', 82.7], ['body-end', 90], ['comments', 95.5],
  ]);
  assert.equal(got.find((s) => s.kind === 'ad').label, 'b');
  assert.equal(got.find((s) => s.kind === 'h2').label, '자주 놓치는 house 복수형과 짧은 필수 …');
  assert.throws(() => classifySectionElements(list, 0), /문서 높이/);
});

const EP27_MOBILE = [
  {kind: 'body-start', label: null, topPct: 5}, {kind: 'hero', label: null, topPct: 5}, {kind: 'h2', label: '영어 S 끝소리 발음, 목에 손을 대면 3초…', topPct: 13.4},
  {kind: 'table', label: null, topPct: 19.5}, {kind: 'h2', label: '자주 놓치는 house…', topPct: 39.5}, {kind: 'video', label: null, topPct: 47.3},
  {kind: 'study', label: null, topPct: 53.2}, {kind: 'body-end', label: null, topPct: 84.8},
];

test('describeReach: 깊이 47%는 house 소제목 구간까지, 다음은 영상 47.3%', () => {
  const r = describeReach(47, EP27_MOBILE);
  assert.equal(r.reached.label, '자주 놓치는 house…');
  assert.equal(r.next.kind, 'video');
  assert.equal(r.text, "47%: '자주 놓치는 house…' 구간까지, 다음 영상 47.3%");
  assert.equal(describeReach(2, EP27_MOBILE).reached, null);
  assert.equal(describeReach(100, EP27_MOBILE).next, null);
  assert.equal(describeReach(NaN, EP27_MOBILE).text, null);
  assert.equal(describeReach(47, []).text, null);
});

test('measureStaleMaps: 공개 글 중 지도가 없거나 7일 지난 것만 다시 재고, 한 글이 실패해도 다음 글을 계속한다', async () => {
  const dir = makeProject();
  try {
    writeFileSync(path.join(dir, 'data', 'blog', 'english-posts.json'), JSON.stringify([
      {topicId: 'live-a', url: 'https://english.d40m.com/a.html', status: 'live'},
      {topicId: 'future-b', url: 'https://english.d40m.com/b.html', status: 'scheduled', scheduledAt: '2099-01-01T00:00:00+09:00'},
      {topicId: 'live-c', url: 'https://english.d40m.com/c.html', status: 'live', scheduledAt: '2026-12-11T20:00:00+09:00'},
    ]));
    const seen = [];
    const measure = async ({url, viewport}) => { seen.push(`${url}|${viewport}`); if (url.endsWith('/c.html') && process.env.__FAIL_C) throw new Error('휴대폰 화면 구조가 다름'); return {measuredAt: 'x', finalUrl: url, docHeight: 1000, sections: [{kind: 'body-start', label: null, topPct: 5}]}; };
    const first = await measureStaleMaps({projectDir: dir, now: NOW, blogs: ['english'], measure});
    assert.equal(first.measured, 2);
    assert.equal(seen.length, 4, '글 2편 × 휴대폰·PC');
    assert.ok(!seen.some((s) => s.includes('/b.html')), '아직 공개되지 않은 글은 재지 않는다');
    const file = JSON.parse(readFileSync(path.join(dir, 'data', 'blog', 'section-maps.json'), 'utf8'));
    assert.deepEqual(Object.keys(file.blogs.english).sort(), ['live-a', 'live-c']);
    assert.ok(file.blogs.english['live-a'].mobile.sections.length && file.blogs.english['live-a'].pc.sections.length);

    seen.length = 0;
    const soon = await measureStaleMaps({projectDir: dir, now: NOW + 3 * 86_400_000, blogs: ['english'], measure});
    assert.deepEqual([soon.measured, soon.fresh, seen.length], [0, 2, 0]);
    const forced = await measureStaleMaps({projectDir: dir, now: NOW + 3 * 86_400_000, blogs: ['english'], topic: 'live-a', measure});
    assert.equal(forced.measured, 1);
    seen.length = 0;
    process.env.__FAIL_C = '1';
    try {
      const later = await measureStaleMaps({projectDir: dir, now: NOW + 11 * 86_400_000, blogs: ['english'], measure});
      assert.equal(later.measured, 1);
      assert.equal(later.failed.length, 1);
      assert.equal(later.failed[0].topicId, 'live-c');
      assert.match(later.failed[0].reason, /구조/);
    } finally { delete process.env.__FAIL_C; }
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('runClarityDaily: 받기·지도·요약을 차례로 하고 요약 파일을 쓴다(가짜 호출, 열쇠 값 비노출)', async () => {
  const dir = makeProject();
  try {
    const f = fakeFetch(() => okRes(fixtureResponse('tech.d40m.com', POWER)));
    const measure = async ({url}) => ({measuredAt: 'x', finalUrl: url, docHeight: 1000, sections: [{kind: 'body-start', label: null, topPct: 5}, {kind: 'body-end', label: null, topPct: 90}]});
    const r = await runClarityDaily({projectDir: dir, now: new Date(NOW), fetchImpl: f, env: {[CLARITY_ENV_KEYS.tech]: TOKEN_TECH}, measure});
    assert.deepEqual(r.errors, []);
    assert.equal(r.collect.tech.rows, 3);
    assert.match(r.collect.english.skipped, /열쇠 없음/);
    assert.equal(r.maps.measured, 2);
    const summary = JSON.parse(readFileSync(path.join(dir, 'data', 'blog', 'clarity-summary.json'), 'utf8'));
    assert.equal(summary.weighting, 'sessions-approx');
    assert.equal(summary.blogs.tech.posts[0].topicId, 'power-bank-in-flight-rules-wh-check');
    assert.equal(summary.blogs.tech.posts[0].verdict.state, '보류');
    assert.ok(!allText(dir).includes(TOKEN_TECH));
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('새벽 루프: englishSearchConsole 바로 다음에 blogClarity 단계가 있고, 담당 PC가 아니면 건너뛴다', () => {
  const src = readFileSync(new URL('../daily-loop.mjs', import.meta.url), 'utf8');
  const steps = [...src.matchAll(/await step\('([^']+)'/g)].map((m) => m[1]);
  assert.equal(steps.indexOf('blogClarity'), steps.indexOf('englishSearchConsole') + 1);
  assert.ok(src.includes("skipped: 'not-loop-host'"));
  assert.ok(existsSync(new URL('../blog/clarity-daily.mjs', import.meta.url)));
});
