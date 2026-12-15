import test from 'node:test';
import assert from 'node:assert/strict';
import {applyHubThreeLayerDefense, computeWatchPercentBaseline, evaluateTwoAxisOutcome} from '../outcome-feedback.mjs';

const BASELINES = {
  LONGFORM: {
    metrics: {
      views7d: {median: 10, recent90dChampion: {value: 50}},
      watchSeconds7d: {median: 120, upper: 200},
    },
  },
  SHORTS: {
    metrics: {
      views7d: {median: 1000, recent90dChampion: {value: 1300}},
      stayedToWatch: {median: 36, upper: 42},
      watchSeconds7d: {median: 30, upper: 36},
    },
  },
};

test('evaluateTwoAxisOutcome: 100회 미만이라도 공개 7일 완료 영상은 100% 기록되고 4분류·효자 수확을 정확히 판정한다', () => {
  // 1) 롱폼 42회 (90일 최고 50의 84% >= 80%) + 시청시간 150초 (>= 중앙 120) => 진짜 효자
  const winner = evaluateTwoAxisOutcome({
    outcome: {videoId: 'L1', format: 'LONGFORM', views7d: 42, baselineViews7d: 10, verdict: 'hold'},
    formatBaselines: BASELINES.LONGFORM,
    lifetimeVideo: {first7d: {averageViewDuration: 150}},
  });
  assert.equal(winner.recorded, true);
  assert.equal(winner.category, 'true_winner');

  // 2) 롱폼 65회 (>= 50*1.2=60, 6.5배 >= 3배) + 시청시간 160초 => 효자 집중 수확
  const superstar = evaluateTwoAxisOutcome({
    outcome: {videoId: 'L2', format: 'LONGFORM', views7d: 65, baselineViews7d: 10},
    formatBaselines: BASELINES.LONGFORM,
    lifetimeVideo: {first7d: {averageViewDuration: 160}},
  });
  assert.equal(superstar.category, 'superstar_harvest');
  assert.equal(superstar.harvestMode, true);

  // 3) 롱폼 45회(조회 높음) + 시청시간 70초(평균 미만) => 주제는 먹힘(내용 보완)
  const fixContent = evaluateTwoAxisOutcome({
    outcome: {videoId: 'L3', format: 'LONGFORM', views7d: 45, baselineViews7d: 10},
    formatBaselines: BASELINES.LONGFORM,
    lifetimeVideo: {first7d: {averageViewDuration: 70}},
  });
  assert.equal(fixContent.category, 'topic_worked_fix_content');

  // 4) 롱폼 15회(조회 낮음, >=10회 신뢰선) + 시청시간 230초(상위25% 200↑) => 숨은 보석(포장 재시험)
  const gem = evaluateTwoAxisOutcome({
    outcome: {videoId: 'L4', format: 'LONGFORM', views7d: 15, baselineViews7d: 10},
    formatBaselines: BASELINES.LONGFORM,
    lifetimeVideo: {first7d: {averageViewDuration: 230}},
  });
  assert.equal(gem.category, 'hidden_gem_repackage');

  // 5) 롱폼 6회(10회 미만 극소수) => 기록만 남기고 판정 보류
  const tiny = evaluateTwoAxisOutcome({
    outcome: {videoId: 'L5', format: 'LONGFORM', views7d: 6, baselineViews7d: 10},
    formatBaselines: BASELINES.LONGFORM,
    lifetimeVideo: {first7d: {averageViewDuration: 250}},
  });
  assert.equal(tiny.recorded, true);
  assert.equal(tiny.category, 'record_only');

  // 6) 쇼츠 400회(낮음) + 계속 시청함 30%(평균 미만) => 부진 휴식
  const shortsRest = evaluateTwoAxisOutcome({
    outcome: {videoId: 'S1', format: 'SHORTS', views7d: 400, baselineViews7d: 1000},
    formatBaselines: BASELINES.SHORTS,
    studioVideo: {stayedToWatchPercent: 30},
  });
  assert.equal(shortsRest.category, 'underperformed_rest');
});

test('applyHubThreeLayerDefense: 2연속 부진 순위 하락, 동반 침체 면제, 60일/5배 초대박 자동 복구를 수행한다', () => {
  const now = new Date('2026-12-04T00:00:00Z');

  // 1) 정상 시기 2회 연속 부진 -> rankPenalty = 1
  const d1 = applyHubThreeLayerDefense({
    ledger: {},
    items: [],
    evaluatedOutcomes: [
      {videoId: 'V1', recorded: true, category: 'underperformed_rest', dipExempt: false, publishedAt: '2026-11-20T00:00:00Z', competitors: [{channelId: 'CH1', channelTitle: 'Ch1'}]},
      {videoId: 'V2', recorded: true, category: 'underperformed_rest', dipExempt: false, publishedAt: '2026-11-28T00:00:00Z', competitors: [{channelId: 'CH1', channelTitle: 'Ch1'}]},
    ],
    now,
  });
  assert.equal(d1.CH1.rankPenalty, 1);
  assert.equal(d1.CH1.consecutiveUnderperformed, 2);

  // 2) 채널 동반 침체기(dipExempt=true) -> 감점 면제(rankPenalty = 0)
  const d2 = applyHubThreeLayerDefense({
    ledger: {},
    items: [],
    evaluatedOutcomes: [
      {videoId: 'V1', recorded: true, category: 'underperformed_rest', dipExempt: true, publishedAt: '2026-11-20T00:00:00Z', competitors: [{channelId: 'CH2', channelTitle: 'Ch2'}]},
      {videoId: 'V2', recorded: true, category: 'underperformed_rest', dipExempt: true, publishedAt: '2026-11-28T00:00:00Z', competitors: [{channelId: 'CH2', channelTitle: 'Ch2'}]},
    ],
    now,
  });
  assert.equal(d2.CH2.rankPenalty, 0);
  assert.equal(d2.CH2.dipExemptCount, 2);

  // 3) 60일 경과 자동 복구 & 5배↑ 초대박 즉시 복구
  const d3 = applyHubThreeLayerDefense({
    ledger: {},
    items: [
      {videoId: 'MEGA1', channelId: 'CH4', ratio: {outlierRatio: 6.2}, analyzedAt: '2026-12-01T00:00:00Z'},
    ],
    evaluatedOutcomes: [
      {videoId: 'V1', recorded: true, category: 'underperformed_rest', dipExempt: false, publishedAt: '2026-09-01T00:00:00Z', competitors: [{channelId: 'CH3', channelTitle: 'Ch3'}]},
      {videoId: 'V2', recorded: true, category: 'underperformed_rest', dipExempt: false, publishedAt: '2026-09-10T00:00:00Z', competitors: [{channelId: 'CH3', channelTitle: 'Ch3'}]},
      {videoId: 'V3', recorded: true, category: 'underperformed_rest', dipExempt: false, publishedAt: '2026-11-15T00:00:00Z', competitors: [{channelId: 'CH4', channelTitle: 'Ch4'}]},
      {videoId: 'V4', recorded: true, category: 'underperformed_rest', dipExempt: false, publishedAt: '2026-11-20T00:00:00Z', competitors: [{channelId: 'CH4', channelTitle: 'Ch4'}]},
    ],
    now,
  });
  assert.equal(d3.CH3.rankPenalty, 0);
  assert.match(d3.CH3.restoredReason || '', /60일/);
  assert.equal(d3.CH4.rankPenalty, 0);
  assert.match(d3.CH4.restoredReason || '', /5배↑/);
});

// 2026-12-04: 시청 지속 값을 실제 파일 칸 이름으로 읽는지, 비교할 값이 없으면 수확하지 않는지(EP19 빈 조회 사고) 확인한다.
// 칸 이름 출처: video-lifetime.json videos[id].first7d.{views, averageViewDuration}, catalog.json videos[].durationSeconds.
test('computeWatchPercentBaseline: 첫 7일 조회 중앙값 이상 영상의 (평균 시청 시간 ÷ 길이) 중앙값·상위 25%, 표본 5편 미만이면 null', () => {
  const catalog = [];
  const lifetime = {};
  const rows = [[100, 30, 100], [120, 40, 100], [80, 20, 100], [200, 50, 100], [150, 45, 100], [90, 10, 100], [300, 60, 100], [110, 35, 100], [130, 25, 100], [5, 99, 100]];
  rows.forEach(([views, sec, dur], i) => {
    catalog.push({videoId: `V${i}`, format: 'LONGFORM', durationSeconds: dur});
    lifetime[`V${i}`] = {first7d: {views, averageViewDuration: sec}};
  });
  catalog.push({videoId: 'S0', format: 'SHORTS', durationSeconds: 40});
  lifetime.S0 = {first7d: {views: 999, averageViewDuration: 40}};
  const b = computeWatchPercentBaseline('LONGFORM', {catalog, lifetime});
  // 조회 중앙값(120) 이상 5편: 40,50,45,60,25(%) → 중앙값 45, 상위 25% 50. 조회 5회짜리 99%는 빠진다.
  assert.deepEqual(b, {n: 5, median: 45, upper: 50});
  assert.equal(computeWatchPercentBaseline('SHORTS', {catalog, lifetime}), null);
});

test('evaluateTwoAxisOutcome: 롱폼은 길이 대비 시청 비율로 보고, 평균 시청 0초 빈 조회는 수확하지 않으며, 시청 지속을 모르면 효자로 부르지 않는다', () => {
  const percentBaseline = {n: 17, median: 27.9, upper: 38.8};
  // 조회는 돌파(203회, 27배)지만 첫 7일 평균 시청 0초 → 주제는 먹힘(내용 보완), 수확 아님
  const emptyView = evaluateTwoAxisOutcome({
    outcome: {videoId: 'E19', format: 'LONGFORM', views7d: 203, baselineViews7d: 7.5, ratio: 27.1},
    formatBaselines: BASELINES.LONGFORM,
    lifetimeVideo: {first7d: {views: 203, averageViewDuration: 0}},
    durationSeconds: 456,
    percentBaseline,
  });
  assert.equal(emptyView.retention.metric, 'watchPercent7d');
  assert.equal(emptyView.retention.value, 0);
  assert.equal(emptyView.category, 'topic_worked_fix_content');
  assert.equal(emptyView.harvestMode, false);

  // 30분 영상 600초(33.3%)는 시간으로는 길어도 비율로 판정한다 → 평균 이상, 조회 높음 → 진짜 효자
  const long = evaluateTwoAxisOutcome({
    outcome: {videoId: 'L30', format: 'LONGFORM', views7d: 42, baselineViews7d: 10},
    formatBaselines: BASELINES.LONGFORM,
    lifetimeVideo: {first7d: {views: 42, averageViewDuration: 600}},
    durationSeconds: 1800,
    percentBaseline,
  });
  assert.equal(long.retention.metric, 'watchPercent7d');
  assert.equal(long.category, 'true_winner');

  // 시청 지속 자료가 아예 없으면 → 조회만 높음(미확인), 수확 아님
  const unknown = evaluateTwoAxisOutcome({
    outcome: {videoId: 'L99', format: 'LONGFORM', views7d: 65, baselineViews7d: 10},
    formatBaselines: BASELINES.LONGFORM,
  });
  assert.equal(unknown.retention.aboveAvg, null);
  assert.equal(unknown.category, 'views_only_unverified');
  assert.equal(unknown.harvestMode, false);

  // 쇼츠: 스튜디오 계속 시청함 관찰값(조회 100회 이상 창)을 쓴다
  const shorts = evaluateTwoAxisOutcome({
    outcome: {videoId: 'S25', format: 'SHORTS', views7d: 1286, baselineViews7d: 1000},
    formatBaselines: BASELINES.SHORTS,
    stayedObs: {value: 48.55, views: 1300, period: '4_weeks'},
  });
  assert.equal(shorts.retention.metric, 'stayedToWatch');
  assert.equal(shorts.category, 'true_winner');
});

test('applyOutcomeFeedbackToPillar1: 공개 7일 성적을 키워드 창고 주제에 붙이고, 효자 수확 영상만 수확 목록에 올린다', async () => {
  const {mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync} = await import('node:fs');
  const {tmpdir} = await import('node:os');
  const {join} = await import('node:path');
  const {applyOutcomeFeedbackToPillar1} = await import('../pillar1-keywords.mjs');
  const dir = mkdtempSync(join(tmpdir(), 'p1-'));
  try {
    mkdirSync(join(dir, 'data', 'keywords'), {recursive: true});
    writeFileSync(join(dir, 'data', 'keywords', 'pillar1-keywords.json'), JSON.stringify({seeds: [{seed: '영어 듣기'}, {seed: '발음'}]}));
    const result = await applyOutcomeFeedbackToPillar1(dir, {evaluated: [
      {recorded: true, videoId: 'v1', label: 'EP1', topic: '영어 듣기 연습', views7d: 300, ratio: 4, category: 'superstar_harvest', harvestMode: true},
      {recorded: true, videoId: 'v2', label: 'EP2', topic: '빈 조회', views7d: 200, ratio: 3, category: 'topic_ok', harvestMode: false},
      {recorded: false, videoId: 'v3', topic: '발음'},
    ]}, new Date('2026-12-04T00:00:00Z'));
    assert.equal(result.recordedCount, 2, '기록 안 된(7일 미완) 영상은 빠진다');
    assert.deepEqual(result.harvestKeywords.map((h) => h.videoId), ['v1'], '수확은 harvestMode인 영상만');
    const store = JSON.parse(readFileSync(join(dir, 'data', 'keywords', 'pillar1-keywords.json'), 'utf8'));
    assert.equal(store.seeds.find((s) => s.seed === '영어 듣기').ourOutcome.videoId, 'v1', '주제가 겹치는 키워드에 우리 성적이 붙는다');
    assert.equal(store.seeds.find((s) => s.seed === '발음').ourOutcome, undefined);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('6묶음 버그 회귀: 경쟁 허브가 ledger.json을 다시 써도 outcomeFeedbackSummary·channelDefense가 지워지지 않는다', async () => {
  const {mkdtemp, mkdir, readFile, rm, writeFile} = await import('node:fs/promises');
  const os = await import('node:os');
  const path = await import('node:path');
  const {LEDGER_REL, syncFrozenReportsToLedger} = await import('../pillar2-competitor-hub.mjs');

  const dir = await mkdtemp(path.join(os.tmpdir(), 'hub-ledger-preserve-'));
  try {
    const ledgerPath = path.join(dir, LEDGER_REL);
    await mkdir(path.dirname(ledgerPath), {recursive: true});
    const initial = {
      version: 1,
      updatedAt: '2026-12-08T01:00:00Z',
      entries: {EXISTING_VID: {status: 'analyzed'}},
      outcomeFeedbackSummary: {updatedAt: '2026-12-08T01:00:00Z', recordedCount: 24, counts: {true_winner: 2, underperformed_rest: 10}},
      channelDefense: {UC_TEST: {channelId: 'UC_TEST', rankPenalty: 1}},
    };
    await writeFile(ledgerPath, JSON.stringify(initial, null, 2), 'utf8');

    const reportsDir = path.join(dir, 'data', 'youtube', 'outlier-reports');
    await mkdir(reportsDir, {recursive: true});
    await writeFile(path.join(reportsDir, 'FROZEN_VID1.json'), '{}', 'utf8');

    await syncFrozenReportsToLedger(dir, new Date('2026-12-08T02:00:00Z'));
    const after = JSON.parse(await readFile(ledgerPath, 'utf8'));
    assert.deepEqual(after.outcomeFeedbackSummary, initial.outcomeFeedbackSummary);
    assert.deepEqual(after.channelDefense, initial.channelDefense);
    assert.equal(after.entries.FROZEN_VID1.status, 'frozen-legacy-report');
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('12/15 교차 검사 지적 1 회귀: 경쟁 허브 장부가 깨져 읽히면 빈 장부로 덮어쓰지 않고 멈춘다', async () => {
  const {mkdtemp, mkdir, readFile, rm, writeFile} = await import('node:fs/promises');
  const os = await import('node:os');
  const path = await import('node:path');
  const {LEDGER_REL} = await import('../pillar2-competitor-hub.mjs');
  const {runOutcomeFeedbackSync} = await import('../outcome-feedback.mjs');

  const dir = await mkdtemp(path.join(os.tmpdir(), 'outcome-ledger-corrupt-'));
  try {
    const ledgerPath = path.join(dir, LEDGER_REL);
    await mkdir(path.dirname(ledgerPath), {recursive: true});
    const broken = '{"version":1,"entries":{"VID_A":{"status":"analyzed"},"VID_B":'; // 쓰는 도중 잘린 장부
    await writeFile(ledgerPath, broken, 'utf8');
    await assert.rejects(() => runOutcomeFeedbackSync(dir, new Date('2026-12-15T00:00:00Z')), /장부 읽기 실패/);
    assert.equal(await readFile(ledgerPath, 'utf8'), broken, '깨진 장부를 빈 장부로 덮어쓰면 안 된다');
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});
