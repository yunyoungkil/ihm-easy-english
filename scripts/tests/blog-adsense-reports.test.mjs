import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {
  ADSENSE_SCOPE,
  ADSENSE_TOKEN_FILE,
  OUT_REL,
  collectAdSenseReports,
  parseAdSenseReport,
  rangeFor,
} from '../blog/adsense-reports.mjs';
import {findForbiddenStaged} from '../commit-guard.mjs';

test('rangeFor: 최근 28일(어제까지, 한국 날짜)을 정확히 계산한다', () => {
  // 2026-12-10 19:00 KST = 2026-12-10T10:00:00Z
  const r = rangeFor('2026-12-10T10:00:00Z');
  assert.equal(r.endDate, '2026-12-09');
  assert.equal(r.startDate, '2026-11-12');
  assert.deepEqual(r.start, {iso: '2026-11-12', year: 2026, month: 11, day: 12});
  assert.deepEqual(r.end, {iso: '2026-12-09', year: 2026, month: 12, day: 9});
});

test('parseAdSenseReport: 도메인별·합계 숫자를 그대로 파싱하고 빈 셀은 null로 둔다(가짜 0 금지)', () => {
  const sample = {
    headers: [
      {name: 'DOMAIN_NAME', type: 'DIMENSION'},
      {name: 'ESTIMATED_EARNINGS', type: 'METRIC_CURRENCY', currencyCode: 'USD'},
      {name: 'PAGE_VIEWS', type: 'METRIC_TALLY'},
      {name: 'PAGE_VIEWS_RPM', type: 'METRIC_CURRENCY', currencyCode: 'USD'},
      {name: 'IMPRESSIONS', type: 'METRIC_TALLY'},
      {name: 'CLICKS', type: 'METRIC_TALLY'},
      {name: 'ACTIVE_VIEW_VIEWABILITY', type: 'METRIC_RATIO'},
    ],
    rows: [
      {
        cells: [
          {value: 'tech.d40m.com'},
          {value: '1.25'},
          {value: '120'},
          {value: '10.42'},
          {value: '240'},
          {value: '3'},
          {value: '0.68'},
        ],
      },
      {
        cells: [
          {value: 'english.d40m.com'},
          {value: ''},
          {value: '10'},
          {value: null},
          {value: '12'},
          {value: '0'},
          {value: ''},
        ],
      },
    ],
    totals: {
      cells: [
        {value: ''},
        {value: '1.25'},
        {value: '130'},
        {value: '9.62'},
        {value: '252'},
        {value: '3'},
        {value: '0.65'},
      ],
    },
    totalMatchedRows: '2',
  };
  const parsed = parseAdSenseReport(sample);
  assert.equal(parsed.currency, 'USD');
  assert.equal(parsed.byDomain['tech.d40m.com'].estimatedEarnings, 1.25);
  assert.equal(parsed.byDomain['tech.d40m.com'].activeViewViewability, 0.68);
  assert.equal(parsed.byDomain['english.d40m.com'].estimatedEarnings, null);
  assert.equal(parsed.byDomain['english.d40m.com'].pageViewsRpm, null);
  assert.equal(parsed.totals.pageViews, 130);
  assert.equal(parsed.totalMatchedRows, 2);
});

test('collectAdSenseReports: 계정·경고·28일 리포트를 모아 output/blog/private/adsense-reports.json에 저장한다', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'adsense-test-'));
  try {
    const calls = [];
    const fetchImpl = async (url) => {
      calls.push(String(url));
      if (String(url).endsWith('/accounts')) {
        return {
          status: 200,
          json: async () => ({accounts: [{name: 'accounts/pub-123456', displayName: '내 애드센스', state: 'READY'}]}),
        };
      }
      if (String(url).includes('/alerts')) {
        return {
          status: 200,
          json: async () => ({alerts: [{name: 'a1', severity: 'WARNING', type: 'POLICY', message: '테스트 알림'}]}),
        };
      }
      if (String(url).includes('/reports:generate')) {
        return {
          status: 200,
          json: async () => ({
            headers: [
              {name: 'DOMAIN_NAME'},
              {name: 'ESTIMATED_EARNINGS', currencyCode: 'USD'},
              {name: 'PAGE_VIEWS'},
            ],
            rows: [{cells: [{value: 'tech.d40m.com'}, {value: '0.50'}, {value: '50'}]}],
            totals: {cells: [{value: ''}, {value: '0.50'}, {value: '50'}]},
            totalMatchedRows: '1',
          }),
        };
      }
      throw new Error(`예상치 못한 요청: ${url}`);
    };

    const res = await collectAdSenseReports({
      projectDir: dir,
      now: '2026-12-10T10:00:00Z',
      fetchImpl,
      getToken: async () => 'fake-token',
    });

    assert.equal(calls.length, 3);
    assert.equal(res.account.name, 'accounts/pub-123456');
    assert.equal(res.alerts.count, 1);
    assert.equal(res.alerts.hasSevere, false);
    assert.equal(res.report.byDomain['tech.d40m.com'].pageViews, 50);
    assert.equal(res.report.byDomain['english.d40m.com'], null);

    const saved = JSON.parse(readFileSync(path.join(dir, ...OUT_REL.split('/')), 'utf8'));
    assert.equal(saved.source, 'google-adsense-api-v2');
    assert.equal(saved.range.startDate, '2026-11-12');
    assert.equal(saved.range.endDate, '2026-12-09');
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('collectAdSenseReports: 토큰 없음·애드센스 계정 없음 시 한글 오류로 멈춘다', async () => {
  await assert.rejects(
    () => collectAdSenseReports({projectDir: tmpdir(), getToken: async () => null}),
    /애드센스 로그인 토큰/,
  );
  await assert.rejects(
    () => collectAdSenseReports({
      projectDir: tmpdir(),
      getToken: async () => 'fake-token',
      fetchImpl: async () => ({status: 200, json: async () => ({accounts: []})}),
    }),
    /연결된 애드센스 계정을 찾지 못했습니다/,
  );
});

test('보안 잠금: 애드센스 전용 토큰과 비공개 수익 파일은 commit-guard가 차단한다', () => {
  assert.equal(ADSENSE_SCOPE, 'https://www.googleapis.com/auth/adsense.readonly');
  const blocked = findForbiddenStaged({added: [ADSENSE_TOKEN_FILE, OUT_REL], changed: [ADSENSE_TOKEN_FILE, OUT_REL]});
  assert.equal(blocked.length, 2);
});
