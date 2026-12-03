import test from 'node:test';
import assert from 'node:assert/strict';
import {applyHubThreeLayerDefense, evaluateTwoAxisOutcome} from '../outcome-feedback.mjs';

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
    lifetimeVideo: {first7d: {avgViewDuration: 150}},
  });
  assert.equal(winner.recorded, true);
  assert.equal(winner.category, 'true_winner');

  // 2) 롱폼 65회 (>= 50*1.2=60, 6.5배 >= 3배) + 시청시간 160초 => 효자 집중 수확
  const superstar = evaluateTwoAxisOutcome({
    outcome: {videoId: 'L2', format: 'LONGFORM', views7d: 65, baselineViews7d: 10},
    formatBaselines: BASELINES.LONGFORM,
    lifetimeVideo: {first7d: {avgViewDuration: 160}},
  });
  assert.equal(superstar.category, 'superstar_harvest');
  assert.equal(superstar.harvestMode, true);

  // 3) 롱폼 45회(조회 높음) + 시청시간 70초(평균 미만) => 주제는 먹힘(내용 보완)
  const fixContent = evaluateTwoAxisOutcome({
    outcome: {videoId: 'L3', format: 'LONGFORM', views7d: 45, baselineViews7d: 10},
    formatBaselines: BASELINES.LONGFORM,
    lifetimeVideo: {first7d: {avgViewDuration: 70}},
  });
  assert.equal(fixContent.category, 'topic_worked_fix_content');

  // 4) 롱폼 15회(조회 낮음, >=10회 신뢰선) + 시청시간 230초(상위25% 200↑) => 숨은 보석(포장 재시험)
  const gem = evaluateTwoAxisOutcome({
    outcome: {videoId: 'L4', format: 'LONGFORM', views7d: 15, baselineViews7d: 10},
    formatBaselines: BASELINES.LONGFORM,
    lifetimeVideo: {first7d: {avgViewDuration: 230}},
  });
  assert.equal(gem.category, 'hidden_gem_repackage');

  // 5) 롱폼 6회(10회 미만 극소수) => 기록만 남기고 판정 보류
  const tiny = evaluateTwoAxisOutcome({
    outcome: {videoId: 'L5', format: 'LONGFORM', views7d: 6, baselineViews7d: 10},
    formatBaselines: BASELINES.LONGFORM,
    lifetimeVideo: {first7d: {avgViewDuration: 250}},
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
