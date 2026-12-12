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
  parseBreakdownReport,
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

    assert.equal(calls.length, 5); // 계정·경고·도메인 보고서 + 광고 단위별·형식별 보고서 2개(2026-12-12 묶음 1: 기존 3회에서 늘어남)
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

const BREAKDOWN_HEADERS = (dimension) => [
  {name: 'DOMAIN_NAME'},
  {name: dimension},
  {name: 'AD_REQUESTS'},
  {name: 'IMPRESSIONS'},
  {name: 'ACTIVE_VIEW_VIEWABILITY'},
  {name: 'ACTIVE_VIEW_MEASURABILITY'},
  {name: 'CLICKS'},
  {name: 'ESTIMATED_EARNINGS', currencyCode: 'USD'},
  {name: 'IMPRESSIONS_RPM', currencyCode: 'USD'},
];

function makeAdsenseFetch({adUnit = 'ok', adFormat = 'ok', calls = []} = {}) {
  return async (url) => {
    const u = String(url);
    calls.push(u);
    if (u.endsWith('/accounts')) return {status: 200, json: async () => ({accounts: [{name: 'accounts/pub-1', displayName: '내 애드센스', state: 'READY'}]})};
    if (u.includes('/alerts')) return {status: 200, json: async () => ({alerts: []})};
    if (u.includes('/reports:generate')) {
      const dims = new URL(u).searchParams.getAll('dimensions');
      const metrics = new URL(u).searchParams.getAll('metrics');
      if (dims.length === 1) { // 도메인 보고서
        return {status: 200, json: async () => ({headers: [{name: 'DOMAIN_NAME'}, {name: 'PAGE_VIEWS'}], rows: [{cells: [{value: 'tech.d40m.com'}, {value: '50'}]}], totals: {cells: [{value: ''}, {value: '50'}]}})};
      }
      const dimension = dims[1];
      const mode = dimension === 'AD_UNIT_NAME' ? adUnit : adFormat;
      if (mode === 'error') return {status: 403, json: async () => ({error: {message: '권한 없음'}})};
      if (mode === 'reject-full' && metrics.length > 3) return {status: 400, json: async () => ({error: {message: `Metric ACTIVE_VIEW_MEASURABILITY is not compatible with dimension ${dimension}`}})};
      if (mode === 'reject-all') return {status: 400, json: async () => ({error: {message: `Dimension ${dimension} is not supported`}})};
      const wanted = metrics.length > 3 ? BREAKDOWN_HEADERS(dimension) : [{name: 'DOMAIN_NAME'}, {name: dimension}, {name: 'IMPRESSIONS'}, {name: 'CLICKS'}, {name: 'ESTIMATED_EARNINGS', currencyCode: 'USD'}];
      const values = {AD_REQUESTS: '40', IMPRESSIONS: '30', ACTIVE_VIEW_VIEWABILITY: '0.62', ACTIVE_VIEW_MEASURABILITY: '0.9', CLICKS: '1', ESTIMATED_EARNINGS: '0.05', IMPRESSIONS_RPM: '1.67'};
      const label = dimension === 'AD_UNIT_NAME' ? 'native-tech-a' : 'In-article';
      return {
        status: 200,
        json: async () => ({
          headers: wanted,
          rows: [{cells: wanted.map((h) => ({value: h.name === 'DOMAIN_NAME' ? 'tech.d40m.com' : (h.name === dimension ? label : (values[h.name] ?? null))}))}],
          totals: {cells: wanted.map((h) => ({value: h.name === 'DOMAIN_NAME' || h.name === dimension ? '' : (values[h.name] ?? null)}))},
          totalMatchedRows: '1',
        }),
      };
    }
    throw new Error(`예상치 못한 요청: ${url}`);
  };
}

test('광고 단위별·형식별 보고서: 가짜 fetch로 byAdUnit·byAdFormat 칸이 채워지고 값은 받은 그대로이며 없는 값은 null이다', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'adsense-test-'));
  try {
    const calls = [];
    const res = await collectAdSenseReports({projectDir: dir, now: '2026-12-10T10:00:00Z', fetchImpl: makeAdsenseFetch({calls}), getToken: async () => 'fake-token'});
    const unitCall = new URL(calls.find((c) => c.includes('AD_UNIT_NAME')));
    assert.deepEqual(unitCall.searchParams.getAll('dimensions'), ['DOMAIN_NAME', 'AD_UNIT_NAME']);
    assert.deepEqual(unitCall.searchParams.getAll('metrics'), ['AD_REQUESTS', 'IMPRESSIONS', 'ACTIVE_VIEW_VIEWABILITY', 'ACTIVE_VIEW_MEASURABILITY', 'CLICKS', 'ESTIMATED_EARNINGS', 'IMPRESSIONS_RPM']);
    assert.ok(calls.some((c) => c.includes('AD_FORMAT_NAME')));
    assert.equal(res.byAdUnit.rows.length, 1);
    assert.deepEqual(res.byAdUnit.rows[0], {
      domain: 'tech.d40m.com', name: 'native-tech-a', adRequests: 40, impressions: 30, activeViewViewability: 0.62,
      activeViewMeasurability: 0.9, clicks: 1, estimatedEarnings: 0.05, impressionsRpm: 1.67,
    });
    assert.equal(res.byAdFormat.rows[0].name, 'In-article');
    assert.equal(res.byAdUnit.currency, 'USD');
    assert.equal(res.byAdUnit.error, undefined);
    const saved = JSON.parse(readFileSync(path.join(dir, ...OUT_REL.split('/')), 'utf8'));
    assert.equal(saved.byAdUnit.rows[0].name, 'native-tech-a');
    assert.equal(saved.byAdFormat.rows.length, 1);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('광고 단위별 보고서가 오류면 그 칸에 error만 남고 기존 수집은 성공으로 끝난다(다른 보고서는 그대로)', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'adsense-test-'));
  try {
    const res = await collectAdSenseReports({projectDir: dir, now: '2026-12-10T10:00:00Z', fetchImpl: makeAdsenseFetch({adUnit: 'error'}), getToken: async () => 'fake-token'});
    assert.deepEqual(Object.keys(res.byAdUnit), ['error']);
    assert.ok(res.byAdUnit.error.includes('AD_UNIT_NAME') && res.byAdUnit.error.includes('권한 없음'));
    assert.equal(res.byAdFormat.rows.length, 1);
    assert.equal(res.report.byDomain['tech.d40m.com'].pageViews, 50);
    assert.equal(res.account.name, 'accounts/pub-1');
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('지표·차원 조합이 거절(HTTP 400)되면 줄인 지표로 한 번만 다시 시도하고, 둘 다 거절되면 거절된 이름을 오류 글에 남긴다', async () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'adsense-test-'));
  try {
    const calls = [];
    const res = await collectAdSenseReports({projectDir: dir, now: '2026-12-10T10:00:00Z', fetchImpl: makeAdsenseFetch({adUnit: 'reject-full', adFormat: 'reject-all', calls}), getToken: async () => 'fake-token'});
    assert.equal(calls.filter((c) => c.includes('AD_UNIT_NAME')).length, 2); // 전체 지표 1번 + 줄인 지표 1번만
    assert.deepEqual(res.byAdUnit.metrics, ['IMPRESSIONS', 'CLICKS', 'ESTIMATED_EARNINGS']);
    assert.ok(res.byAdUnit.reducedBecause.includes('ACTIVE_VIEW_MEASURABILITY'));
    assert.equal(res.byAdUnit.rows[0].adRequests, null); // 받지 못한 지표는 0이 아니라 null
    assert.equal(calls.filter((c) => c.includes('AD_FORMAT_NAME')).length, 2);
    assert.deepEqual(Object.keys(res.byAdFormat), ['error']);
    assert.ok(res.byAdFormat.error.includes('AD_FORMAT_NAME') && res.byAdFormat.error.includes('is not supported'));
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('parseBreakdownReport: 빈 보고서는 빈 목록이고 합계 칸의 빈 값은 null이다', () => {
  const parsed = parseBreakdownReport({headers: [{name: 'DOMAIN_NAME'}, {name: 'AD_UNIT_NAME'}, {name: 'IMPRESSIONS'}], totals: {cells: [{value: ''}, {value: ''}, {value: ''}]}}, 'AD_UNIT_NAME');
  assert.deepEqual(parsed.rows, []);
  assert.equal(parsed.totals.impressions, null);
  assert.deepEqual(parsed.metrics, ['IMPRESSIONS']);
});
