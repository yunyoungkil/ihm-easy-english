// 성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 엔진 (2026-12-04 4차 정비).
// - 조회수 1축(최근 90일 최고 ±20% 유동선) × 시청 지속 2축(롱폼 유지율·시청 시간 / 쇼츠 계속 시청함·시청 시간) 4분류.
// - 100회 미만이라도 공개 7일이 지난 영상은 100% 창고에 기록하고, 극소수 표본(롱폼 10회 미만·쇼츠 100회 미만)만 판정 보류한다.
// - 경쟁 허브 3중 방어: 2회 연속 부진 시 삭제 대신 추천 순위 1칸 하락 · 채널 동반 침체기 감점 면제 · 60일 경과/5배 초대박 시 복구.

import {existsSync, readFileSync} from 'node:fs';
import {mkdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {MIN_POINTS_POOL, QUANTILE_MEDIAN, QUANTILE_UPPER, quantile, stayedObservation} from './baseline.mjs';
import {applyOutcomeFeedbackToPillar1} from './pillar1-keywords.mjs';
import {LEDGER_REL, loadHubItems, readLedger, writeLedgerSafe} from './pillar2-competitor-hub.mjs';
import {MIN_VIEWS_7D, loadEpisodeOutcomes} from './planning-outcome.mjs';

export const FLOATING_WIN_MULTIPLIER = 0.8; // allow-literal: 최근 90일 최고 -20% 유동선
export const FLOATING_BREAKOUT_MULTIPLIER = 1.2; // allow-literal: 최근 90일 최고 +20% 돌파선
export const HARVEST_MEDIAN_RATIO = 3.0; // allow-literal: 평소 중앙값 대비 3배 이상 효자 수확 기준
export const MIN_RELIABLE_VIEWS = Object.freeze({LONGFORM: 10, SHORTS: 100});
export const DEFENSE_RECOVERY_DAYS = 60; // allow-literal: 경쟁 허브 감점 자동 복구 일수
export const DEFENSE_MEGA_OUTLIER_RATIO = 5.0; // allow-literal: 5배 이상 초대박 시 즉시 순위 복구
export const DIP_EXEMPT_RATIO = 0.5; // allow-literal: 채널 동반 침체 판정 기준(중앙값 0.5배 미만)

const DAY_MS = 86_400_000;
const DIP_WINDOW_DAYS = 14;

function readJsonSafe(filePath, fallback) {
  try {
    if (!existsSync(filePath)) return fallback;
    return JSON.parse(readFileSync(filePath, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    return fallback;
  }
}

const num = (x) => (x === null || x === undefined || x === '' || !Number.isFinite(Number(x)) ? null : Number(x));
const PERCENT = 100; // allow-literal: 퍼센트 환산
const round1 = (x) => Math.round(x * 10) / 10; // allow-literal: 소수 첫째 자리

/**
 * 공개 첫 7일 평균 시청 시간 ÷ 영상 길이(%)의 같은 형식 기준선. baselines.json의 평균 시청 시간 기준선과 같은 표본 규칙을 쓴다:
 * 첫 7일 조회가 같은 형식 중앙값 이상인 영상만(적은 조회의 평균은 한 명 차이로 크게 흔들린다), 표본이 MIN_POINTS_POOL 미만이면 판정하지 않는다(null).
 * 칸 이름은 실제 파일 기준: video-lifetime.json videos[id].first7d.{views, averageViewDuration}, catalog.json videos[].durationSeconds.
 */
export function computeWatchPercentBaseline(format, {catalog = [], lifetime = {}} = {}) {
  const rows = [];
  for (const v of catalog) {
    if (v?.format !== format) continue;
    const f = lifetime?.[v.videoId]?.first7d;
    const views = num(f?.views);
    const sec = num(f?.averageViewDuration);
    const dur = num(v.durationSeconds);
    if (views === null || sec === null || !dur) continue;
    rows.push({views, pct: (sec / dur) * PERCENT});
  }
  const floor = quantile(rows.map((r) => r.views), QUANTILE_MEDIAN);
  const used = rows.filter((r) => r.views >= floor).map((r) => r.pct);
  if (used.length < MIN_POINTS_POOL) return null;
  return {n: used.length, median: round1(quantile(used, QUANTILE_MEDIAN)), upper: round1(quantile(used, QUANTILE_UPPER))};
}

const judge = (metric, value, median, upper, extra = {}) => ({
  metric,
  value,
  median,
  upper,
  aboveAvg: value >= median,
  top25: upper != null ? value >= upper : value >= median,
  ...extra,
});

/**
 * 시청 지속 축. 기준선과 같은 정의의 값끼리만 비교한다(기간이 다른 값은 섞지 않는다).
 * - 쇼츠: 계속 시청함(baseline.mjs stayedObservation, 조회 100회 이상 창) → 없으면 첫 7일 평균 시청 시간.
 * - 롱폼: 첫 7일 평균 시청 시간 ÷ 영상 길이(%) vs 같은 형식 기준선(길이가 다른 영상을 공정하게) → 없으면 첫 7일 평균 시청 시간.
 * 비교할 값이나 기준선이 없으면 aboveAvg·top25를 null로 둔다(판정하지 않음).
 */
function getFormatRetentionSignal({format, stayedObs = null, studioVideo = null, lifetimeVideo = null, durationSeconds = null, formatBaselines = {}, percentBaseline = null}) {
  const metrics = formatBaselines?.metrics || {};
  const watchSec = num(lifetimeVideo?.first7d?.averageViewDuration);

  if (format === 'SHORTS') {
    const stayedMedian = num(metrics.stayedToWatch?.median);
    const stayedUpper = num(metrics.stayedToWatch?.upper);
    const stayed = stayedObs && num(stayedObs.views) !== null && stayedObs.views >= MIN_VIEWS_7D
      ? num(stayedObs.value)
      : num(studioVideo?.stayedToWatchPercent);
    if (stayed !== null && stayedMedian !== null) return judge('stayedToWatch', stayed, stayedMedian, stayedUpper);
  } else {
    const dur = num(durationSeconds);
    if (watchSec !== null && dur && percentBaseline?.median != null) {
      return judge('watchPercent7d', round1((watchSec / dur) * PERCENT), percentBaseline.median, percentBaseline.upper ?? null, {watchSeconds: watchSec, baselineN: percentBaseline.n});
    }
  }

  const watchMedian = num(metrics.watchSeconds7d?.median);
  if (watchSec !== null && watchMedian !== null) return judge('watchSeconds7d', watchSec, watchMedian, num(metrics.watchSeconds7d?.upper));

  return {metric: null, value: null, median: null, upper: null, aboveAvg: null, top25: null};
}

/**
 * 2축 4분류 자동 판정:
 * - 공개 7일 완료 영상은 조회수 규모와 무관하게 100% 창고에 기록한다(recorded: true).
 * - 극소수 조회(롱폼 10회 미만·쇼츠 100회 미만)는 시청 지속 왜곡을 막기 위해 record_only로 둔다.
 */
export function evaluateTwoAxisOutcome({
  outcome = {},
  formatBaselines = {},
  studioVideo = null,
  stayedObs = null,
  lifetimeVideo = null,
  durationSeconds = null,
  percentBaseline = null,
  peerOutcomesInWindow = [],
} = {}) {
  const format = outcome.format === 'SHORTS' ? 'SHORTS' : 'LONGFORM';
  const base = {
    videoId: outcome.videoId || null,
    slug: outcome.slug || null,
    label: outcome.label || outcome.slug || outcome.videoId || '',
    title: outcome.title || '',
    topic: outcome.sources?.topic || outcome.title || '',
    format,
    publishedAt: outcome.publishedAt || null,
    views7d: outcome.views7d ?? null,
    baselineViews7d: outcome.baselineViews7d ?? null,
    ratio: outcome.ratio ?? null,
    competitors: Array.isArray(outcome.sources?.competitors) ? outcome.sources.competitors : [],
  };

  if (outcome.verdict === 'pending' || outcome.views7d == null || !Number.isFinite(Number(outcome.views7d))) {
    return {...base, recorded: false, category: 'pending', categoryLabel: '집계 대기', harvestMode: false, dipExempt: false};
  }

  const views7d = Number(outcome.views7d);
  const viewsMetric = formatBaselines?.metrics?.views7d || {};
  const recent90dChamp = Number(viewsMetric.recent90dChampion?.value ?? viewsMetric.champion?.value ?? outcome.baselineViews7d ?? 0);
  const formatMedian = Number(viewsMetric.median ?? outcome.baselineViews7d ?? 0);

  const winLine = recent90dChamp > 0 ? recent90dChamp * FLOATING_WIN_MULTIPLIER : null;
  const breakoutLine = recent90dChamp > 0 ? recent90dChamp * FLOATING_BREAKOUT_MULTIPLIER : null;
  const computedRatio = outcome.ratio != null ? Number(outcome.ratio) : (formatMedian > 0 ? Math.round((views7d / formatMedian) * 10) / 10 : null);

  const viewsHigh = winLine != null ? views7d >= winLine : (computedRatio != null ? computedRatio >= 1.5 : false);
  const viewsBreakout = Boolean(
    breakoutLine != null && views7d >= breakoutLine && computedRatio != null && computedRatio >= HARVEST_MEDIAN_RATIO,
  );

  const minReliable = MIN_RELIABLE_VIEWS[format] ?? 10;
  const retentionReliable = views7d >= minReliable;
  const retention = getFormatRetentionSignal({format, stayedObs, studioVideo, lifetimeVideo, durationSeconds, formatBaselines, percentBaseline});

  // 같은 시기(±14일) 우리 채널 동반 침체 여부 확인
  const validPeers = (peerOutcomesInWindow || []).filter((p) => p?.views7d != null && p?.baselineViews7d > 0);
  const dippedPeers = validPeers.filter((p) => (Number(p.views7d) / Number(p.baselineViews7d)) < DIP_EXEMPT_RATIO);
  const dipExempt = validPeers.length >= 2 && (dippedPeers.length / validPeers.length) >= 0.5;

  let category = 'underperformed_rest';
  let categoryLabel = '💤 부진 (휴식)';
  let harvestMode = false;

  if (!retentionReliable) {
    category = 'record_only';
    categoryLabel = `기록만 (표본 ${minReliable}회 미만)`;
  } else if (viewsBreakout && retention.aboveAvg === true) {
    // 결정문(12/04 4차): 효자 집중 수확은 시청 지속 축이 채널 평균 이상일 때만. 시청 지속을 모르면 수확하지 않는다.
    category = 'superstar_harvest';
    categoryLabel = '🔥 효자 집중 수확';
    harvestMode = true;
  } else if (viewsHigh && retention.aboveAvg === true) {
    category = 'true_winner';
    categoryLabel = '⭐ 진짜 효자';
  } else if (viewsHigh && retention.aboveAvg === null) {
    category = 'views_only_unverified';
    categoryLabel = '👀 조회만 높음 (시청 지속 미확인)';
  } else if (viewsHigh && retention.aboveAvg === false) {
    category = 'topic_worked_fix_content';
    categoryLabel = '🎣 주제는 먹힘 (내용 보완)';
  } else if (!viewsHigh && retention.top25 === true) {
    category = 'hidden_gem_repackage';
    categoryLabel = '💎 숨은 보석 (포장 재시험)';
  }

  return {
    ...base,
    recorded: true,
    ratio: computedRatio,
    winLine: winLine != null ? Math.round(winLine) : null,
    breakoutLine: breakoutLine != null ? Math.round(breakoutLine) : null,
    retentionReliable,
    retention,
    category,
    categoryLabel,
    harvestMode,
    dipExempt,
  };
}

/**
 * 경쟁 허브 3중 방어:
 * 1) 2회 연속 부진 시 삭제/차단 금지, 추천 순위만 1칸 뒤로(rankPenalty = 1)
 * 2) 채널 동반 침체기(dipExempt)엔 감점 면제(시기 보류)
 * 3) 60일 경과 또는 해당 채널에서 5배 이상 초대박 등장 시 즉시 순위 복구
 */
export function applyHubThreeLayerDefense({ledger = {}, items = [], evaluatedOutcomes = [], now = new Date()} = {}) {
  const prevDefense = ledger?.channelDefense && typeof ledger.channelDefense === 'object' ? ledger.channelDefense : {};
  const nextDefense = {};

  // 채널별로 우리가 참고한 영상 결과 모으기
  const byChannel = new Map();
  for (const out of evaluatedOutcomes || []) {
    if (!out?.recorded || out.category === 'record_only') continue;
    for (const comp of out.competitors || []) {
      const cid = comp?.channelId;
      if (!cid) continue;
      if (!byChannel.has(cid)) {
        byChannel.set(cid, {channelTitle: comp.channelTitle || prevDefense[cid]?.channelTitle || '', events: []});
      }
      byChannel.get(cid).events.push(out);
    }
  }

  // 기존 defense 채널도 유지(시간/초대박 복구 체크용)
  for (const [cid, state] of Object.entries(prevDefense)) {
    if (!byChannel.has(cid)) {
      byChannel.set(cid, {channelTitle: state?.channelTitle || '', events: []});
    }
  }

  const nowMs = now.getTime();
  for (const [cid, {channelTitle, events}] of byChannel.entries()) {
    const sorted = [...events].sort((a, b) => String(a.publishedAt || '').localeCompare(String(b.publishedAt || '')));
    let consecutiveUnderperformed = 0;
    let rankPenalty = 0;
    let lastUnderperformedAt = null;
    let dipExemptCount = 0;
    const history = [];

    for (const ev of sorted) {
      if (ev.category === 'underperformed_rest') {
        if (ev.dipExempt) {
          dipExemptCount += 1;
          history.push({videoId: ev.videoId, category: ev.category, action: '시기 보류(동반 침체 면제)', at: ev.publishedAt});
        } else {
          consecutiveUnderperformed += 1;
          lastUnderperformedAt = ev.publishedAt || now.toISOString();
          if (consecutiveUnderperformed >= 2) rankPenalty = 1;
          history.push({videoId: ev.videoId, category: ev.category, action: rankPenalty ? '순위 1칸 하락' : '1회 부진 관찰', at: ev.publishedAt});
        }
      } else if (ev.category === 'true_winner' || ev.category === 'superstar_harvest') {
        consecutiveUnderperformed = 0;
        rankPenalty = 0;
        history.push({videoId: ev.videoId, category: ev.category, action: '정상/우대 복구', at: ev.publishedAt});
      } else {
        history.push({videoId: ev.videoId, category: ev.category, action: '유지', at: ev.publishedAt});
      }
    }

    // 이전 기록만 있고 새 events가 없을 때는 기존 상태 승계
    if (sorted.length === 0 && prevDefense[cid]) {
      consecutiveUnderperformed = Number(prevDefense[cid].consecutiveUnderperformed || 0);
      rankPenalty = Number(prevDefense[cid].rankPenalty || 0);
      lastUnderperformedAt = prevDefense[cid].lastUnderperformedAt || null;
      dipExemptCount = Number(prevDefense[cid].dipExemptCount || 0);
    }

    let restoredReason = null;
    if (rankPenalty > 0 && lastUnderperformedAt) {
      const lastMs = Date.parse(lastUnderperformedAt);
      if (Number.isFinite(lastMs) && (nowMs - lastMs) >= DEFENSE_RECOVERY_DAYS * DAY_MS) {
        rankPenalty = 0;
        consecutiveUnderperformed = 0;
        restoredReason = `${DEFENSE_RECOVERY_DAYS}일 경과 자동 복구`;
      } else {
        const megaItem = (items || []).find((it) =>
          it?.channelId === cid
          && Number(it?.ratio?.outlierRatio || 0) >= DEFENSE_MEGA_OUTLIER_RATIO
          && Date.parse(it?.analyzedAt || it?.publishedAt || 0) > (Number.isFinite(lastMs) ? lastMs : 0),
        );
        if (megaItem) {
          rankPenalty = 0;
          consecutiveUnderperformed = 0;
          restoredReason = `5배↑ 초대박(${megaItem.ratio.outlierRatio}배) 즉시 복구`;
        }
      }
    }

    nextDefense[cid] = {
      channelId: cid,
      channelTitle,
      consecutiveUnderperformed,
      rankPenalty,
      lastUnderperformedAt,
      dipExemptCount,
      restoredReason,
      history: history.slice(-10),
      updatedAt: now.toISOString(),
    };
  }

  return nextDefense;
}

/**
 * 전체 공개 7일 완료 영상을 2축으로 평가하고 기둥 1(키워드 창고) + 기둥 2(경쟁 허브)에 자동 환류한다.
 */
export async function runOutcomeFeedbackSync(projectDir = process.cwd(), now = new Date()) {
  const dataDir = path.join(projectDir, 'data', 'youtube');
  const outcomes = loadEpisodeOutcomes(projectDir, now);
  const baselines = readJsonSafe(path.join(dataDir, 'baselines.json'), {formats: {}});
  const studioMetrics = readJsonSafe(path.join(dataDir, 'studio-metrics.json'), {periods: {}});
  const lifetime = readJsonSafe(path.join(dataDir, 'video-lifetime.json'), {videos: {}}).videos || {};
  const catalog = readJsonSafe(path.join(dataDir, 'catalog.json'), {videos: []}).videos || [];
  const catalogById = new Map(catalog.map((v) => [v.videoId, v]));
  const percentBaselines = {
    LONGFORM: computeWatchPercentBaseline('LONGFORM', {catalog, lifetime}),
    SHORTS: computeWatchPercentBaseline('SHORTS', {catalog, lifetime}),
  };

  const evaluated = outcomes.map((out) => {
    const outMs = out.publishedAt ? Date.parse(out.publishedAt) : NaN;
    const peers = Number.isFinite(outMs)
      ? outcomes.filter((p) => {
          if (p.videoId === out.videoId || p.format !== out.format || !p.publishedAt) return false;
          const pMs = Date.parse(p.publishedAt);
          return Number.isFinite(pMs) && Math.abs(pMs - outMs) <= DIP_WINDOW_DAYS * DAY_MS;
        })
      : [];
    const catalogVideo = out.videoId ? catalogById.get(out.videoId) || null : null;
    return evaluateTwoAxisOutcome({
      outcome: out,
      formatBaselines: baselines?.formats?.[out.format] || {},
      // 고정해 둔 계속 시청함 값(baselines가 이미 쓴 값)이 있으면 그것, 없으면 지금 스튜디오 표에서 같은 규칙으로 꺼낸다.
      stayedObs: out.videoId
        ? baselines?.formats?.SHORTS?.stayedToWatchObserved?.[out.videoId] || stayedObservation({videoId: out.videoId, publishedAt: out.publishedAt}, studioMetrics)
        : null,
      lifetimeVideo: out.videoId ? lifetime[out.videoId] || null : null,
      durationSeconds: catalogVideo?.durationSeconds ?? null,
      percentBaseline: percentBaselines[out.format] || null,
      peerOutcomesInWindow: peers,
    });
  });

  const pillar1Feedback = await applyOutcomeFeedbackToPillar1(projectDir, {evaluated}, now);

  const ledgerPath = path.join(projectDir, LEDGER_REL);
  // 12/15 교차 검사 지적 1: 못 읽으면 빈 장부로 통째 다시 쓰던 길이 장부 증발(34793097)의 유력 경로 → 깨졌으면 멈추고, 쓰기는 축소 방지 병합으로.
  const ledger = await readLedger(ledgerPath);
  const hubItems = loadHubItems(projectDir);
  const channelDefense = applyHubThreeLayerDefense({ledger, items: hubItems, evaluatedOutcomes: evaluated, now});
  ledger.channelDefense = channelDefense;
  const counts = evaluated.reduce((acc, e) => {
    acc[e.category] = (acc[e.category] || 0) + 1;
    return acc;
  }, {});
  ledger.outcomeFeedbackSummary = {
    updatedAt: now.toISOString(),
    recordedCount: evaluated.filter((e) => e.recorded).length,
    counts,
  };
  ledger.updatedAt = now.toISOString();
  await mkdir(path.dirname(ledgerPath), {recursive: true});
  await writeLedgerSafe(ledgerPath, ledger);

  return {
    ok: true,
    recordedCount: ledger.outcomeFeedbackSummary.recordedCount,
    counts,
    harvestKeywords: pillar1Feedback.harvestKeywords,
    channelDefenseCount: Object.keys(channelDefense).length,
    evaluated,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const res = await runOutcomeFeedbackSync(process.cwd(), new Date());
  console.log(JSON.stringify({
    ok: res.ok,
    recordedCount: res.recordedCount,
    counts: res.counts,
    harvestKeywords: res.harvestKeywords,
    channelDefenseCount: res.channelDefenseCount,
  }, null, 2));
}
