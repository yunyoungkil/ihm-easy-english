import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';

import {
  AD_WATCH_HISTORY_MAX,
  AD_WATCH_REL,
  AD_WATCH_RULES,
  judgeClickAlarms,
  readAdsenseWatch,
  runAdsenseDaily,
  snapshotFromReport,
} from '../blog/ad-watch.mjs';
import {LEARNING_THRESHOLDS, summarizeLearningProgress} from '../blog/blog-status.mjs';

const TECH = 'tech.d40m.com';
const EN = 'english.d40m.com';
const BLOGS = {
  tech: {url: 'https://tech.d40m.com/', adsense: {inArticleUnits: {a: {name: 'native-tech-a'}, b: {name: 'native-tech-b'}, c: {name: 'native-tech-c'}}}},
  english: {url: 'https://english.d40m.com/', adsense: {inArticleUnits: {a: {name: 'native-en-a'}, b: {name: 'native-en-b'}, c: {name: 'native-en-c'}}}},
};

// adsense-reports.json 실제 칸 이름: report.byDomain.<도메인>.{clicks,impressions,pageViews}, byAdUnit.rows[].{domain,name,impressions,clicks,activeViewViewability}
function report({at = '2026-12-14T04:00:00Z', tech = {clicks: 0, impressions: 10, pageViews: 50}, english = null, rows = []} = {}) {
  const byDomain = {[TECH]: {domain: TECH, ...tech}};
  if (english) byDomain[EN] = {domain: EN, ...english};
  byDomain['other.example.com'] = {domain: 'other.example.com', clicks: 99, impressions: 100, pageViews: 100};
  return {collectedAt: at, range: {startDate: '2026-11-16', endDate: '2026-12-13'}, report: {byDomain}, byAdUnit: {rows}};
}
const unitRow = (domain, name, clicks, impressions) => ({domain, name, clicks, impressions, activeViewViewability: 0.6});
const iso = (daysAgo) => new Date(Date.parse('2026-12-14T04:00:00Z') - daysAgo * 86_400_000).toISOString();

test('규칙 숫자는 길 안내 값 그대로 한 곳에 모여 있다', () => {
  assert.deepEqual(AD_WATCH_RULES.rate, {minClicks: 3, minCtr: 0.05});
  assert.deepEqual(AD_WATCH_RULES.jump, {minIncrease: 3, maxGapDays: 3});
  assert.deepEqual(AD_WATCH_RULES.unit, {minClicks: 2, minCtr: 0.10});
  assert.equal(AD_WATCH_HISTORY_MAX, 60);
  assert.equal(AD_WATCH_REL, 'output/blog/private/adsense-watch.json');
});

test('snapshotFromReport: 우리 두 도메인·우리 단위만 담고 다른 사이트 줄은 버린다', () => {
  const snap = snapshotFromReport(report({
    english: {clicks: 1, impressions: 20, pageViews: 30},
    rows: [unitRow(TECH, 'native-tech-b', 2, 10), unitRow('other.example.com', 'native-tech-b', 50, 60), unitRow(TECH, '다른 단위', 1, 1)],
  }), {blogsConfig: BLOGS});
  assert.deepEqual(Object.keys(snap.domains).sort(), [EN, TECH]);
  assert.equal(snap.domains[TECH].pageViews, 50);
  assert.deepEqual(Object.keys(snap.units), ['native-tech-b']);
  assert.equal(snap.units['native-tech-b'].domain, TECH);
  assert.equal(snap.units['native-tech-b'].clicks, 2);
  assert.equal(snap.units['native-tech-b'].viewability, 0.6);
  assert.equal(snap.at, '2026-12-14T04:00:00Z');
});

test('judgeClickAlarms: 비율 경보(rate) 경계값', () => {
  const run = (clicks, impressions) => judgeClickAlarms({current: snapshotFromReport(report({tech: {clicks, impressions, pageViews: 9}}), {blogsConfig: BLOGS}), blogsConfig: BLOGS});
  const hit = run(3, 40);
  assert.equal(hit.length, 1);
  assert.equal(hit[0].kind, 'rate');
  assert.equal(hit[0].blog, 'tech');
  assert.equal(run(2, 10).length, 0);
  assert.equal(run(3, 100).length, 0);
});

test('judgeClickAlarms: 경보 글에 블로그 이름·클릭·노출·비율이 들어간다', () => {
  const [a] = judgeClickAlarms({current: snapshotFromReport(report({tech: {clicks: 4, impressions: 30, pageViews: 9}}), {blogsConfig: BLOGS}), blogsConfig: BLOGS});
  assert.match(a.text, /가전/);
  assert.match(a.text, /클릭 4/);
  assert.match(a.text, /노출 30/);
  assert.match(a.text, /13\.3%/);
  assert.match(a.text, /실수 클릭 의심/);
});

test('judgeClickAlarms: 직전 기록이 3일 이내일 때만 급증(jump)', () => {
  const cur = snapshotFromReport(report({tech: {clicks: 4, impressions: 400, pageViews: 9}}), {blogsConfig: BLOGS});
  const prev = (days, clicks) => ({at: iso(days), domains: {[TECH]: {clicks, impressions: 400, pageViews: 9}}, units: {}});
  const near = judgeClickAlarms({current: cur, previous: prev(2, 1), blogsConfig: BLOGS});
  assert.deepEqual(near.map((a) => a.kind), ['jump']);
  assert.equal(judgeClickAlarms({current: cur, previous: prev(5, 1), blogsConfig: BLOGS}).length, 0);
  assert.equal(judgeClickAlarms({current: cur, previous: prev(2, 2), blogsConfig: BLOGS}).length, 0); // +2는 부족
  assert.equal(judgeClickAlarms({current: cur, previous: null, blogsConfig: BLOGS}).length, 0);
});

test('judgeClickAlarms: 광고 자리(unit)는 도메인까지 맞는 줄만, 글자 b와 함께', () => {
  const alarms = judgeClickAlarms({
    current: snapshotFromReport(report({rows: [unitRow(TECH, 'native-tech-b', 2, 10)]}), {blogsConfig: BLOGS}),
    blogsConfig: BLOGS,
  });
  assert.equal(alarms.length, 1);
  assert.equal(alarms[0].kind, 'unit');
  assert.equal(alarms[0].letter, 'b');
  assert.equal(alarms[0].unit, 'native-tech-b');
  assert.match(alarms[0].text, /자리 b/);
  // 같은 이름이라도 다른 도메인 줄은 스냅숏에도, 판정에도 들어오지 않는다
  const other = judgeClickAlarms({
    current: snapshotFromReport(report({rows: [unitRow('other.example.com', 'native-tech-b', 5, 10)]}), {blogsConfig: BLOGS}),
    blogsConfig: BLOGS,
  });
  assert.equal(other.length, 0);
  // 스냅숏을 거치지 않은 손으로 만든 줄에서도 도메인이 다르면 무시
  const forged = judgeClickAlarms({
    current: {at: iso(0), domains: {}, units: {'native-tech-b': {domain: 'other.example.com', clicks: 5, impressions: 10, viewability: null}}},
    blogsConfig: BLOGS,
  });
  assert.equal(forged.length, 0);
});

test('judgeClickAlarms: 노출이 null·0이면 비율은 판단하지 않는다', () => {
  for (const impressions of [null, 0]) {
    const alarms = judgeClickAlarms({
      current: {at: iso(0), domains: {[TECH]: {clicks: 9, impressions, pageViews: 1}}, units: {'native-tech-a': {domain: TECH, clicks: 9, impressions, viewability: null}}},
      blogsConfig: BLOGS,
    });
    assert.equal(alarms.length, 0, `impressions=${impressions}`);
  }
});

function makeProject() {
  const dir = mkdtempSync(path.join(tmpdir(), 'ad-watch-'));
  mkdirSync(path.join(dir, 'data', 'blog'), {recursive: true});
  writeFileSync(path.join(dir, 'data', 'blog', 'blogs.json'), JSON.stringify(BLOGS));
  return dir;
}

test('runAdsenseDaily: 첫 실행은 기록 1개·경보 0, 둘째 실행은 직전과 비교해 jump', async () => {
  const dir = makeProject();
  try {
    const first = await runAdsenseDaily({projectDir: dir, now: new Date(iso(2)), collect: async () => report({at: iso(2), tech: {clicks: 1, impressions: 400, pageViews: 9}})});
    assert.equal(first.alarms, 0);
    assert.deepEqual(first.kinds, []);
    assert.equal(readAdsenseWatch(dir).history.length, 1);
    const second = await runAdsenseDaily({projectDir: dir, now: new Date(iso(0)), collect: async () => report({at: iso(0), tech: {clicks: 4, impressions: 400, pageViews: 9}})});
    assert.equal(second.alarms, 1);
    assert.deepEqual(second.kinds, ['jump']);
    const saved = readAdsenseWatch(dir);
    assert.equal(saved.history.length, 2);
    assert.equal(saved.alarms.length, 1);
    assert.equal(saved.checkedAt, iso(0));
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('runAdsenseDaily: 기록은 최근 60개만 남기고, 돌려준 값에 수익·클릭·노출 글자가 없다', async () => {
  const dir = makeProject();
  try {
    mkdirSync(path.join(dir, 'output', 'blog', 'private'), {recursive: true});
    const old = Array.from({length: 61}, (_, i) => ({at: iso(100 - i), range: null, domains: {}, units: {}}));
    writeFileSync(path.join(dir, ...AD_WATCH_REL.split('/')), JSON.stringify({checkedAt: iso(1), alarms: [], history: old}));
    const out = await runAdsenseDaily({projectDir: dir, now: new Date(iso(0)), collect: async () => report({tech: {clicks: 4, impressions: 30, pageViews: 9}})});
    assert.equal(readAdsenseWatch(dir).history.length, AD_WATCH_HISTORY_MAX);
    assert.equal(out.alarms, 1);
    const text = JSON.stringify(out);
    for (const word of ['estimatedEarnings', 'Rpm', 'clicks', 'impressions']) assert.ok(!text.includes(word), word);
    assert.deepEqual(out.range, {startDate: '2026-11-16', endDate: '2026-12-13'});
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('runAdsenseDaily: 토큰 오류는 그대로 위로 가고 로그인 안내가 있다', async () => {
  const dir = makeProject();
  try {
    const msg = '애드센스 로그인 토큰(.adsense-oauth-token.json)이 없거나 만료됐습니다. `node scripts/blog/adsense-reports.mjs login`을 실행하세요.';
    await assert.rejects(
      runAdsenseDaily({projectDir: dir, now: new Date(), collect: async () => { throw new Error(msg); }}),
      (err) => err.message === msg && err.message.includes('adsense-reports.mjs login'),
    );
    // 안내가 없는 토큰 오류에는 로그인 안내가 붙는다
    await assert.rejects(
      runAdsenseDaily({projectDir: dir, now: new Date(), collect: async () => { throw new Error('invalid_grant'); }}),
      /adsense-reports\.mjs login/,
    );
    assert.ok(!existsSync(path.join(dir, ...AD_WATCH_REL.split('/'))), '실패하면 기록을 쓰지 않는다');
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

// ---- summarizeLearningProgress ----
const adReports = (rows) => ({range: {startDate: '2026-11-16', endDate: '2026-12-13'}, byAdUnit: {rows}});
const clarity = (techPosts, techNr = {}, enPosts = [], enNr = {}) => ({blogs: {tech: {posts: techPosts, nrVariants: techNr}, english: {posts: enPosts, nrVariants: enNr}}});

test('summarizeLearningProgress: 광고 자리 노출은 도메인+이름으로 맞고 값 없는 항목은 미확인', () => {
  const {parts, ready} = summarizeLearningProgress({
    adsenseReports: adReports([unitRow(TECH, 'native-tech-a', 0, 12), unitRow(TECH, 'native-tech-b', 0, 7), unitRow('other.example.com', 'native-tech-c', 0, 999)]),
    claritySummary: clarity([{sessions: 1}, {sessions: 4}], {x: 2, y: 3}),
    searchConsole: {totals: {clicks: 5}},
    coupangReports: {blog: {totals: {clicks: 2}}},
    blogsConfig: BLOGS,
  });
  assert.equal(parts.length, 2);
  const tech = parts[0];
  assert.match(tech, /가전/);
  assert.match(tech, /노출 12·7·미확인/);
  assert.match(tech, /학습 시작 50 · 판정 171/);
  assert.match(tech, /Clarity 글 방문 최다 4\(구간 판정 100\)/);
  assert.match(tech, /이어 읽기 도착 5\(문장 비교 50\)/);
  assert.match(tech, /구글 검색 클릭 5\(하락 경보 시작 40\)/);
  assert.match(tech, /쿠팡 링크 클릭 2\(하락 경보 시작 20\)/);
  const en = parts[1];
  assert.match(en, /영어/);
  assert.match(en, /노출 미확인·미확인·미확인/);
  assert.match(en, /Clarity 글 방문 최다 미확인/);
  assert.match(en, /구글 검색 클릭 미확인/);
  assert.ok(!/쿠팡/.test(en), '영어 블로그에는 쿠팡 줄이 없다');
  assert.deepEqual(ready, []);
});

test('summarizeLearningProgress: 조건을 넘으면 ✅ 조건 참 글과 ready 목록', () => {
  const {parts, ready} = summarizeLearningProgress({
    adsenseReports: adReports([unitRow(TECH, 'native-tech-a', 0, 50), unitRow(TECH, 'native-tech-b', 0, 60), unitRow(TECH, 'native-tech-c', 0, 70)]),
    claritySummary: clarity([{sessions: 100}], {a: 30, b: 20}),
    searchConsole: {totals: {clicks: 40}},
    englishSearchConsole: {totals: {clicks: 41}},
    coupangReports: {blog: {totals: {clicks: 20}}},
    blogsConfig: BLOGS,
  });
  assert.match(parts[0], /✅ 조건 참 — 학습 뽑기/);
  assert.match(parts[0], /✅ 조건 참 — 구간 판정\(광고 높이 보정 먼저\)/);
  assert.match(parts[0], /✅ 조건 참 — 문장 비교/);
  assert.match(parts[0], /✅ 조건 참 — 검색 하락 경보/);
  assert.match(parts[0], /✅ 조건 참 — 쿠팡 하락 경보/);
  assert.deepEqual(ready.filter((r) => r.blog === 'tech').map((r) => r.key).sort(), ['clarity', 'coupang', 'learning', 'nr', 'search']);
  assert.deepEqual(ready.filter((r) => r.blog === 'english').map((r) => r.key), ['search']);
  assert.ok(ready.every((r) => r.label));
  assert.equal(LEARNING_THRESHOLDS.adJudge, 171);
});

test('summarizeLearningProgress: 입력이 하나도 없으면 빈 목록', () => {
  assert.deepEqual(summarizeLearningProgress({blogsConfig: BLOGS}), {parts: [], ready: []});
});

test('새벽 루프: blogClarity 바로 다음이 blogAdsense이고 담당 PC가 아니면 건너뛴다', () => {
  const src = readFileSync(new URL('../daily-loop.mjs', import.meta.url), 'utf8');
  const steps = [...src.matchAll(/await step\('([^']+)'/g)].map((m) => m[1]);
  assert.equal(steps.indexOf('blogAdsense'), steps.indexOf('blogClarity') + 1);
  const body = src.slice(src.indexOf("step('blogAdsense'"));
  assert.ok(body.slice(0, body.indexOf('});')).includes("skipped: 'not-loop-host'"));
  assert.ok(existsSync(new URL('../blog/ad-watch.mjs', import.meta.url)));
});
