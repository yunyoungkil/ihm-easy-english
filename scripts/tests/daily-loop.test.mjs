import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decideDailySteps,
  packagingCasesEnabled,
  COMPETITOR_REFRESH_DAYS,
  AUDIENCE_REFRESH_DAYS,
  COLD_ARCHIVE_INTERVAL_DAYS,
  dashboardApiProblems,
  DASHBOARD_CHECKS,
} from '../daily-loop.mjs';

const now = new Date('2026-11-20T20:00:00Z');
const ago = (d) => new Date(now.getTime() - d * 86400000).toISOString();

test('동기화는 매일 한다', () => {
  assert.equal(decideDailySteps({now, competitorsAnalyzedAt: ago(1), audienceDnaUpdatedAt: ago(1)}).sync, true);
});

test(`경쟁 채널은 ${COMPETITOR_REFRESH_DAYS}일이 지났거나 기록이 없을 때만 새로 받는다`, () => {
  assert.equal(decideDailySteps({now, competitorsAnalyzedAt: ago(COMPETITOR_REFRESH_DAYS - 1)}).competitors, false);
  assert.equal(decideDailySteps({now, competitorsAnalyzedAt: ago(COMPETITOR_REFRESH_DAYS + 0.1)}).competitors, true);
  assert.equal(decideDailySteps({now, competitorsAnalyzedAt: null}).competitors, true);
});

test(`시청자 고민은 ${AUDIENCE_REFRESH_DAYS}일이 지났거나 기록이 없을 때만 분석한다`, () => {
  assert.equal(decideDailySteps({now, audienceDnaUpdatedAt: ago(AUDIENCE_REFRESH_DAYS - 1)}).audience, false);
  assert.equal(decideDailySteps({now, audienceDnaUpdatedAt: ago(59)}).audience, true);
  assert.equal(decideDailySteps({now, audienceDnaUpdatedAt: null}).audience, true);
});

test('주간 냉장 보관 주기는 7일이다', () => {
  assert.equal(COLD_ARCHIVE_INTERVAL_DAYS, 7);
});

// ---- 대시보드 실제 데이터 점검: 주요 통로가 오류 없이 내용을 내보내는가 ----
const okBodies = {
  '/api/dashboard': {channel: {title: 'x'}, recentVideos: [1]},
  '/api/episodes/summary': [{episode: 'EP1'}],
  '/api/hub-v2': {pillar1: {seeds: [1]}, pillar2: {items: [1]}},
  '/api/thumb-feed/packages': {packages: [1]},
  '/api/next-input': {outcomes: [], comparisons: {}},
  '/next-input': '<h1>다음 기획 입력</h1>',
  '/transform-sheets': '<h1>비교 시트 1장</h1>',
};
const resp = (over = {}) => DASHBOARD_CHECKS.map((c) => ({path: c.path, status: 200, body: okBodies[c.path], ...(over[c.path] || {})}));

test('주요 통로가 모두 200이고 내용이 있으면 문제 없음', () => {
  assert.deepEqual(dashboardApiProblems(resp()), []);
});

test('오류 응답이나 빈 내용이면 그 통로를 알린다', () => {
  const got = dashboardApiProblems(resp({
    '/api/hub-v2': {status: 500, body: {error: 'boom'}},
    '/api/episodes/summary': {body: []},
  }));
  assert.equal(got.length, 2);
  assert.ok(got.some((p) => p.includes('/api/hub-v2') && p.includes('500')));
  assert.ok(got.some((p) => p.includes('/api/episodes/summary') && p.includes('비어')));
});

test('2026-12-04 통합 통로 점검: /api/hub-v2, /next-input, /transform-sheets를 매일 점검한다', () => {
  const paths = DASHBOARD_CHECKS.map((c) => c.path);
  for (const path of ['/api/hub-v2', '/api/next-input', '/next-input', '/transform-sheets']) assert.ok(paths.includes(path), path + ' 점검이 없다');
  assert.equal(DASHBOARD_CHECKS.find((c) => c.path === '/transform-sheets').html, true);
  const got = dashboardApiProblems(resp({'/transform-sheets': {body: '<h1>오류</h1>'}}));
  assert.ok(got.some((p) => p.includes('/transform-sheets') && p.includes('비어')));
});

test('새벽 루프에 PC별 AI 설정·훅 점검(pcSetup) 단계가 저장 전 검사 연결(gitHooks) 바로 뒤에 있다(묶음 6)', () => {
  const src = readFileSync(new URL('../daily-loop.mjs', import.meta.url), 'utf8');
  const steps = [...src.matchAll(/await step\('([^']+)'/g)].map((m) => m[1]);
  assert.equal(steps.indexOf('pcSetup'), steps.indexOf('gitHooks') + 1);
  assert.ok(steps.indexOf('gitHooks') > 0);
});

test('새벽 루프에 제미나이 띄우기 약관 문장 확인(agyTerms) 단계가 pcSetup 바로 뒤에 있다(묶음 2-4)', () => {
  const src = readFileSync(new URL('../daily-loop.mjs', import.meta.url), 'utf8');
  const steps = [...src.matchAll(/await step\('([^']+)'/g)].map((m) => m[1]);
  assert.equal(steps.indexOf('agyTerms'), steps.indexOf('pcSetup') + 1);
  assert.ok(steps.indexOf('pcSetup') > 0);
});

test('12/17 브랜드 1안 다이어트: 사례집 자동 수집은 IHM_PACKAGING_CASES=1일 때만 켜진다', () => {
  assert.equal(packagingCasesEnabled({}), false);
  assert.equal(packagingCasesEnabled({IHM_PACKAGING_CASES: '0'}), false);
  assert.equal(packagingCasesEnabled({IHM_PACKAGING_CASES: '1'}), true);
});
