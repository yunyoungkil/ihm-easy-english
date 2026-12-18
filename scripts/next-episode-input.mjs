// 다음 기획 입력 파일을 만든다(2026-11-12).
// 모은 데이터가 대시보드 화면에만 머물지 않고 다음 기획의 출발점이 되게 하는 한 장짜리 요약이다.
// 원칙: knowledge/data-consumption-map.md. 숫자는 실제 파일에서만 가져오고, 없으면 "측정 전"으로 쓴다.
// 표본이 작으면 결론이 아니라 "가설 재료"로 표시한다(AGENTS.md 자동화 원칙).
//
// 쓰는 데이터: catalog.json, views-7d.json, video-reach-manual.json, analytics-latest.json,
//   comments.json, audience-dna.json, audience-countries.json, success-patterns.json, videos/*/REVIEW.md, 판정(planning-outcome.mjs)
// 만드는 파일: data/youtube/next-episode-input.md (기획 스킬 1단계가 먼저 읽는다)
//
// 실행: node scripts/next-episode-input.mjs   (매일 루프가 동기화 뒤에 자동으로 실행한다)
import {readFileSync, writeFileSync, existsSync, readdirSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadEpisodeOutcomes, SMALL_SAMPLE_VIEWS_7D} from './planning-outcome.mjs';
import {loadHubAudienceNeeds, loadHubItems, loadTrendClipMaterial} from './pillar2-competitor-hub.mjs';
import {episodeGroupKey, extractTopicKeywords, loadSheets, sheetIdOf, sheetStage} from './transform-sheet.mjs';
import {loadCases, recentlyUsedCaseIds} from './packaging-cases.mjs';
import {formatRatioLabel, ratioTier} from './peer-ratio.mjs';
import {METRICS, MIN_POINTS_POOL, quantile, RECENT_COUNT, usualBands, usualFor} from './baseline.mjs';
import {compareTrendVsNonTrend, groupResultsByVariable} from './sheet-outcomes.mjs';
import {isKoreanTrendNoise, summarizeRollingTrends} from './korean-trends.mjs';
import {classifyAudienceDnaEntry} from './audience-dna.mjs';
import {pickLatestPeriodWithImpressions} from './studio-reach.mjs';
import {summarizePeriod} from './audience-countries.mjs';
import {summarizePitchLog} from './pitch-log.mjs';
import {summarizeCreatorStudy} from './creator-study.mjs';
import {filterAcademyNoise} from './pillar1-keywords.mjs';
import {buildPairMaps, readPackageVideoIds} from './shorts-pairing.mjs';
import {
  DRAWER_CATALOG_REL,
  buildDrawerOutcomeStats,
  collectRecentUsedDrawerIds,
  formatSelectedCardFullInsights,
  loadDrawer,
  selectKnowledgeCards,
} from './design-drawer.mjs';
import {buildIngredientComparison, REMIX_GUIDANCE_RULES} from './episode-ledger.mjs';
import {isNonEducationalClip} from './pillar2-competitor-hub.mjs';
import {summarizePlanningNotesForNextInput} from './planning-board.mjs';

const HUB_OFFTOPIC_NOISE_RE = /육아휴직|부성\s*휴직|스웨덴\s*연구|파닉스송|영어동요|어린이\s*동요|야생화|고음\s*구간|고음\s*발성|보컬\s*트레이닝|노래\s*발성/i;

const SEARCH_NOISE_RE = /(?:리프팅|메이크업|논란|라이브|사모예드|주가|나스닥|월드컵|건강보험|먹방|브이로그|팬캠|코스프레|아이돌|예고편|티저|언박싱|다이어트|레시피|듀로|모몽가|벽\s*통과|슈뻘맨|아이언하트|skidrow|bts|reaction|kpop|k-pop|game|minecraft|roblox)/i;
const LEARNING_SEARCH_RE = /(?:영어|영단어|영문법|회화|발음|어순|전치사|시제|관사|동사|문장|미드|독해|청해|리스닝|스피킹|원어민|콩글리시|구동사|뉘앙스|표현|파닉스|스펠링|알파벳|억양|연음|강세|묵음|철자|단어|흘려듣기|입근육|버터발음|섀도잉|쉐도잉)/i;

/** 우리 채널 검색 유입 중 비학습 잡음을 걸러낸다. */
export function filterLearningSearchTerms(searchTerms = []) {
  const kept = [];
  let droppedCount = 0;
  for (const s of Array.isArray(searchTerms) ? searchTerms : []) {
    const q = String(s?.insightTrafficSourceDetail || '').trim();
    if (!q) continue;
    if (SEARCH_NOISE_RE.test(q)) {
      droppedCount += 1;
      continue;
    }
    if (LEARNING_SEARCH_RE.test(q) || /^[a-zA-Z][a-zA-Z\s'\-]{1,40}$/.test(q)) {
      kept.push(s);
    } else {
      droppedCount += 1;
    }
  }
  return {kept, droppedCount};
}

export const MIN_COMPARE_VIDEOS = 6; // 상위 3편과 하위 3편이 겹치지 않는 최소 수
export const RECENT_POOL = 20; // 같은 형식 최근 20편 안에서 비교한다(오래된 영상이 지금 채널을 대표하지 않게)
export const VIEWER_COMMENT_DAYS = 60;
const DAY_MS = 86400000;

const median = (values) => {
  const sorted = values.filter((v) => v != null && Number.isFinite(Number(v))).map(Number).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
const isPublic = (v) => v?.privacyStatus === 'public';

export function titleTraits(title = '') {
  const text = String(title);
  return {
    question: /[?？]/.test(text),
    startsWithEnglish: /^[A-Za-z]/.test(text.trim()),
    hasNumber: /\d/.test(text),
    hashtags: (text.match(/#\S+/g) || []).length,
    length: [...text].length,
  };
}

function latestReach(reachEntry) {
  const latest = pickLatestPeriodWithImpressions(reachEntry?.periods, {needCtr: true});
  if (!latest) return {ctr: null, impressions: null, period: null};
  return {ctr: Number(latest.ctr), impressions: Number(latest.impressions), period: `${latest.startDate}~${latest.endDate}`};
}

/** 같은 형식 최근 영상 중 7일 조회수 상·하위 3편. 표본이 모자라면 status: 'hold'. */
export function compareOurVideos({catalogVideos = [], views7d = {}, reach = {}, performance = [], format, now = new Date()}) {
  const v7 = (id) => (views7d[id]?.views7d == null ? null : Number(views7d[id].views7d));
  const pool = catalogVideos
    .filter((v) => v?.videoId && isPublic(v) && v.format === format && v.publishedAt && new Date(v.publishedAt) <= now && v7(v.videoId) != null)
    .sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)))
    .slice(0, RECENT_POOL);
  const medianViews7d = median(pool.map((v) => v7(v.videoId)));
  const base = {format, count: pool.length, medianViews7d, smallSample: medianViews7d == null || medianViews7d < SMALL_SAMPLE_VIEWS_7D};
  if (pool.length < MIN_COMPARE_VIDEOS) {
    return {...base, status: 'hold', reason: `7일 조회수가 있는 ${format === 'SHORTS' ? '쇼츠' : '롱폼'}가 ${pool.length}편 — ${MIN_COMPARE_VIDEOS}편 미만이라 비교하지 않음`, top: [], bottom: []};
  }
  const perfById = new Map(performance.map((p) => [p.video, p]));
  const row = (v) => {
    const r = latestReach(reach[v.videoId]);
    const avp = perfById.get(v.videoId)?.averageViewPercentage;
    return {
      videoId: v.videoId,
      title: v.title,
      publishedAt: v.publishedAt,
      views7d: v7(v.videoId),
      ratio: medianViews7d > 0 ? Math.round((v7(v.videoId) / medianViews7d) * 10) / 10 : null,
      ctr: r.ctr,
      impressions: r.impressions,
      reachPeriod: r.period,
      averageViewPercentage: avp == null ? null : Math.round(Number(avp) * 10) / 10,
      traits: titleTraits(v.title),
    };
  };
  const byViews = [...pool].sort((a, b) => v7(b.videoId) - v7(a.videoId));
  return {
    ...base,
    status: 'ok',
    top: byViews.slice(0, 3).map(row),
    bottom: byViews.slice(-3).reverse().map(row),
  };
}

/** 경쟁 영상 시청자 고민·질문 순위. 대본 분석 AI 추측과 잡담·채널 밖 불평(exclude)은 빼고, 구체 영어 소재+원문(💬)을 우선 정렬한다. */
const VIEWER_COMMENT_SOURCE_TYPES = new Set(['outlierComment', 'hubPainPoint']);
export function rankAudienceNeeds(entries = [], n = 5) {
  let excludedAiGuesses = 0;
  let excludedNoise = 0;
  const empathyMap = new Map();
  const rank = (type) => entries
    .filter((e) => e?.type === type)
    .map((e) => {
      const viewerSources = (e.sources || []).filter((s) => VIEWER_COMMENT_SOURCE_TYPES.has(s?.sourceType));
      const videoIds = new Set(viewerSources.map((s) => s.videoId).filter(Boolean));
      if (!videoIds.size) { excludedAiGuesses += 1; return null; }
      const cls = classifyAudienceDnaEntry(e);
      if (cls.bucket === 'exclude') { excludedNoise += 1; return null; }
      const channels = [...new Set(viewerSources.map((s) => s.channelTitle).filter(Boolean))];
      const item = {
        text: e.text,
        videoCount: videoIds.size,
        occurrences: Number(e.occurrences) || 0,
        channels,
        bucket: cls.bucket,
        hasQuote: cls.hasQuote || Boolean(e.quote),
      };
      if (cls.bucket === 'empathy') {
        if (!empathyMap.has(e.text)) empathyMap.set(e.text, item);
        return null;
      }
      return item;
    })
    .filter(Boolean)
    .sort((a, b) =>
      ((b.bucket === 'specific' ? 1 : 0) - (a.bucket === 'specific' ? 1 : 0))
      || ((b.hasQuote ? 1 : 0) - (a.hasQuote ? 1 : 0))
      || (b.videoCount - a.videoCount)
      || (b.occurrences - a.occurrences)
    )
    .slice(0, n);
  const painPoint = rank('painPoint');
  const question = rank('question');
  const empathyHooks = [...empathyMap.values()]
    .sort((a, b) => ((b.hasQuote ? 1 : 0) - (a.hasQuote ? 1 : 0)) || (b.videoCount - a.videoCount) || (b.occurrences - a.occurrences))
    .slice(0, 5);
  return {painPoint, question, empathyHooks, excludedAiGuesses, excludedNoise};
}

/** 우리 채널 시청자 댓글(채널 주인 제외), 최근 것부터. */
export function recentViewerComments(commentsByVideo = {}, titles = {}, now = new Date(), days = VIEWER_COMMENT_DAYS, limit = 10) {
  const since = now.getTime() - days * DAY_MS;
  return Object.entries(commentsByVideo)
    .flatMap(([videoId, list]) => (list || []).map((c) => ({...c, videoId})))
    .filter((c) => !c.isChannelOwner && c.publishedAt && new Date(c.publishedAt).getTime() >= since)
    .sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)))
    .slice(0, limit)
    .map((c) => ({
      videoId: c.videoId,
      title: titles[c.videoId] || c.videoId,
      text: String(c.text || ''),
      publishedAt: c.publishedAt,
      question: /[?？]/.test(String(c.text || '')),
      replied: Number(c.replyCount) > 0,
    }));
}

/** REVIEW.md의 "다음 영상에 적용할 것" 항목. */
export function extractReviewLessons(markdown = '') {
  const lines = String(markdown).replace(/^﻿/, '').split(/\r?\n/);
  const publishedOn = (lines[0] || '').match(/공개\s*(\d{4}-\d{2}-\d{2})/)?.[1] || null;
  const start = lines.findIndex((l) => /^##\s+다음 영상에 적용할 것/.test(l.trim()));
  if (start === -1) return {publishedOn, lessons: []};
  const lessons = [];
  for (const line of lines.slice(start + 1)) {
    if (/^#{1,2}\s/.test(line)) break;
    const m = line.match(/^\s*-\s+(.+)$/);
    if (m) lessons.push(m[1].trim());
  }
  return {publishedOn, lessons};
}

/** 공개일이 적힌(실제로 공개·리뷰한) 편의 교훈만, 최근 공개 순으로. 공개 전 자리표시("대기 중")는 빠진다. */
export function pickReviewLessons(reviews = [], n = 3) {
  return reviews
    .filter((r) => r.publishedOn && r.lessons?.length)
    .sort((a, b) => String(b.publishedOn).localeCompare(String(a.publishedOn)))
    .slice(0, n);
}

function outlierReportFormat(r) {
  if (r?.meta?.format === 'SHORTS' || r?.meta?.isShort === true) return 'SHORTS';
  if (r?.meta?.format === 'LONGFORM') return 'LONGFORM';
  const dur = Number(r?.meta?.durationSeconds ?? r?.meta?.duration);
  if (Number.isFinite(dur) && dur > 0) return dur <= 180 ? 'SHORTS' : 'LONGFORM'; // allow-literal: 유튜브 쇼츠 3분 기준
  return 'LONGFORM';
}

function mapOutlierReportItem(r, usageMap = null, caseByVideoId = null) {
  const usage = usageMap?.get(r.videoId) || null;
  return {
    videoId: r.videoId,
    format: outlierReportFormat(r),
    analyzedAt: r.analyzedAt ?? null,
    title: r.meta?.title ?? null,
    channelId: r.meta?.channelId ?? null,
    channelTitle: r.meta?.channelTitle ?? null,
    outlierRatio: r.outlierRatio ?? null,
    ratioMethod: r.ratioMethod ?? null,
    ratioStatus: r.ratioStatus ?? null,
    source: r.source ?? null,
    studioFolds: r.studioFolds ?? null,
    titleDevice: r.analysis?.click?.titleDevice ?? null,
    thumbnailText: r.analysis?.click?.thumbnailText ?? null,
    thumbnailWordCount: r.analysis?.click?.thumbnailWordCount ?? null,
    thumbnailVisual: r.analysis?.click?.thumbnailVisual ?? null,
    thumbnailVsTitle: r.analysis?.click?.thumbnailVsTitle ?? null,
    caseId: caseByVideoId?.get(r.videoId) ?? null,
    first15s: r.analysis?.opening?.first15s ?? null,
    cutsPerMinute: r.pacing?.perMinute ?? null,
    pacingSource: r.pacing?.source ?? null,
    visualChanges: (r.analysis?.visualMoments || []).length,
    adopt: r.analysis?.forUs?.adopt ?? null,
    differentiate: r.analysis?.forUs?.differentiate ?? null,
    soundFocus: r?.analysis?.teachesAdultEnglishSounds !== false,
    usedSheets: usage ? usage.sheetIds : [],
    usedCount: usage ? usage.count : 0,
    measuredCount: usage ? usage.measuredCount : 0,
  };
}

/** 비교 시트들에서 각 경쟁 영상 ID가 몇 편에 쓰였고 7일 실측이 몇 편인지 사실만 집계한다(재사용 차단 없음). */
export function summarizeReferenceUsage(sheets = []) {
  const map = new Map();
  for (const s of sheets || []) {
    const sid = sheetIdOf(s);
    if (!sid) continue;
    const measured = (s.results || []).length > 0;
    const ids = new Set([
      s.sourceVideoId,
      ...(s.references || []).map((r) => r?.videoId),
      ...(s.borrowed || []).map((b) => b?.fromVideoId),
    ].filter((id) => typeof id === 'string' && id.trim().length > 0));
    for (const id of ids) {
      const entry = map.get(id) || {videoId: id, sheetIds: [], count: 0, measuredCount: 0};
      if (!entry.sheetIds.includes(sid)) {
        entry.sheetIds.push(sid);
        entry.count += 1;
        if (measured) entry.measuredCount += 1;
      }
      map.set(id, entry);
    }
  }
  return map;
}

/** 합친 아웃라이어 리포트(data/youtube/outlier-reports) 요약: 성인 영어 소리가 아니라고 판정된 영상(false)은 빼고, 새 방식 배수가 큰 영상부터, 옛 방식 값은 그 뒤(서로 숫자를 비교하지 않는다). */
export function summarizeOutlierReports(reports = [], n = 5) {
  return [...reports]
    .filter((r) => r?.analysis?.teachesAdultEnglishSounds !== false)
    .sort((a, b) => ratioTier(a) - ratioTier(b) || (b.outlierRatio ?? 0) - (a.outlierRatio ?? 0))
    .slice(0, n)
    .map((r) => mapOutlierReportItem(r));
}

/**
 * 아웃라이어 리포트 전체 풀 요약(2026-11-25): 배수 상위 5편만 고정 노출돼 같은 영상만 반복 채택되던 편향을 풀기 위해,
 * 미사용 풀 현황과 형식별 미사용 상위+최신 리포트를 먼저 보여 주고, 이미 쓴 영상은 숨기거나 막지 않고 사용·실측 이력만 투명하게 적는다.
 */
export function summarizeOutlierPool(reports = [], sheets = [], {unusedPerFormat = 5, usedSummaryLimit = 8, caseByVideoId = null} = {}) {
  // 2026-11-25: 발음 전용 필터(teachesAdultEnglishSounds)로 회화·여행·화제 인물 영어 리포트가 통째로 숨겨지던 편향을 풀고,
  // 전체 리포트를 열어 두되 발음·소리 중심 / 확장 영어(회화·화제·공부법 등)만 태그로 투명하게 구분한다.
  // 2026-12-01: 미사용 풀을 고를 때 최근 3편 시트가 이미 쓴 채널을 뒤로 밀고, 서로 다른 채널을 1편씩 먼저 뽑아 채널 다양성을 확보한다.
  const eligible = [...(reports || [])].filter((r) => r && r.videoId);
  const reportById = new Map(eligible.map((r) => [r.videoId, r]));
  const usageMap = summarizeReferenceUsage(sheets);
  const byRatio = (a, b) => ratioTier(a) - ratioTier(b) || (b.outlierRatio ?? 0) - (a.outlierRatio ?? 0);
  const byRecent = (a, b) => String(b.analyzedAt || '').localeCompare(String(a.analyzedAt || '')) || byRatio(a, b);
  const unused = eligible.filter((r) => !usageMap.has(r.videoId));
  const used = eligible.filter((r) => usageMap.has(r.videoId));

  const chKey = (r) => r?.meta?.channelId || r?.meta?.channelTitle || null;
  const recentSheets = [...(sheets || [])]
    .filter((s) => s && sheetIdOf(s))
    .sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')) || sheetIdOf(a).localeCompare(sheetIdOf(b)))
    .slice(-3);
  const recentChannels = new Set();
  for (const s of recentSheets) {
    const ids = [s.sourceVideoId, ...(s.references || []).map((r) => r?.videoId), ...(s.borrowed || []).map((b) => b?.fromVideoId)];
    for (const id of ids) {
      const ch = chKey(reportById.get(id));
      if (ch) recentChannels.add(ch);
    }
  }

  const pickUnused = (fmt) => {
    const list = unused.filter((r) => outlierReportFormat(r) === fmt);
    if (!list.length) return [];
    const picked = [];
    const seen = new Set();
    const pickedChannels = new Set();
    const take = (item, {requireFreshChannel = false} = {}) => {
      if (!item || seen.has(item.videoId) || picked.length >= unusedPerFormat) return false;
      const ch = chKey(item);
      if (requireFreshChannel && ch && (recentChannels.has(ch) || pickedChannels.has(ch))) return false;
      seen.add(item.videoId);
      if (ch) pickedChannels.add(ch);
      picked.push(item);
      return true;
    };
    const pickPass = (requireFreshChannel) => {
      const ratioSorted = [...list].sort(byRatio);
      const recentSorted = [...list].sort(byRecent);
      const extSorted = [...list].filter((r) => r?.analysis?.teachesAdultEnglishSounds === false).sort(byRatio);
      let topQuota = Math.max(1, unusedPerFormat - 2);
      for (const r of ratioSorted) {
        if (topQuota <= 0) break;
        if (take(r, {requireFreshChannel})) topQuota -= 1;
      }
      for (const r of recentSorted) {
        if (take(r, {requireFreshChannel})) break;
      }
      for (const r of extSorted) {
        if (take(r, {requireFreshChannel})) break;
      }
      for (const r of ratioSorted) take(r, {requireFreshChannel});
    };
    // 1차 패스: 최근 3편 시트 채널·이미 뽑힌 채널 피하기 → 2차 패스: 남은 미사용에서 보충
    pickPass(true);
    if (picked.length < unusedPerFormat) {
      for (const r of [...list].sort(byRatio)) {
        const ch = chKey(r);
        if (ch && pickedChannels.has(ch)) continue;
        take(r, {requireFreshChannel: false});
      }
      for (const r of [...list].sort(byRatio)) take(r, {requireFreshChannel: false});
    }
    return picked.map((r) => mapOutlierReportItem(r, usageMap, caseByVideoId));
  };

  const usedSummary = [...used]
    .map((r) => mapOutlierReportItem(r, usageMap, caseByVideoId))
    .sort((a, b) => b.usedCount - a.usedCount || (b.outlierRatio ?? 0) - (a.outlierRatio ?? 0))
    .slice(0, usedSummaryLimit);

  return {
    total: eligible.length,
    shortsTotal: eligible.filter((r) => outlierReportFormat(r) === 'SHORTS').length,
    longformTotal: eligible.filter((r) => outlierReportFormat(r) === 'LONGFORM').length,
    unusedTotal: unused.length,
    usedTotal: used.length,
    unusedShorts: pickUnused('SHORTS'),
    unusedLongform: pickUnused('LONGFORM'),
    usedSummary,
  };
}

const KO = {LONGFORM: '롱폼', SHORTS: '쇼츠'};
const VERDICT = {worked: '통함', neutral: '보통', failed: '안 통함', hold: '보류', pending: '집계 전'};
const show = (v, unit = '') => (v == null ? '측정 전' : `${v}${unit}`);
const day = (iso) => (iso ? String(iso).slice(0, 10) : '측정 전');
const cut = (text, n) => {
  const chars = [...String(text).replace(/\s+/g, ' ').trim()];
  return chars.length > n ? `${chars.slice(0, n).join('')}…` : chars.join('');
};
const cell = (text) => String(text).replace(/\|/g, '/');

function renderComparison(c) {
  const name = KO[c.format] || c.format;
  const out = [`### ${name}`, ''];
  if (c.status !== 'ok') {
    out.push(`보류: ${c.reason}.`, '');
    return out;
  }
  out.push(`최근 ${name} ${c.count}편의 공개 첫 7일 조회수 중앙값: **${c.medianViews7d}회**.`);
  if (c.smallSample) out.push(`**작은 표본**: 중앙값이 판정 기준(${SMALL_SAMPLE_VIEWS_7D}회)보다 작다. 아래 차이는 운일 수 있으니 결론이 아니라 가설 재료로만 쓴다.`);
  out.push('', '| 구분 | 영상 | 공개일 | 7일 조회 | 중앙값 대비 | 노출 클릭률(노출수, 기간) | 평균 시청 비율 |', '|---|---|---|---|---|---|---|');
  const line = (label, v) => `| ${label} | ${cell(cut(v.title, 40))} (\`${v.videoId}\`) | ${day(v.publishedAt)} | ${v.views7d}회 | ${show(v.ratio, '배')} | ${v.ctr == null ? '측정 전' : `${v.ctr}% (${v.impressions}회, ${v.reachPeriod})`} | ${show(v.averageViewPercentage, '%')} |`;
  c.top.forEach((v) => out.push(line('상위', v)));
  c.bottom.forEach((v) => out.push(line('하위', v)));
  const count = (list, key) => list.filter((v) => v.traits[key]).length;
  out.push('', `제목 특징(사실만 셈, 상위 3편 / 하위 3편): 물음표 ${count(c.top, 'question')}/${count(c.bottom, 'question')}, 영어로 시작 ${count(c.top, 'startsWithEnglish')}/${count(c.bottom, 'startsWithEnglish')}, 숫자 포함 ${count(c.top, 'hasNumber')}/${count(c.bottom, 'hasNumber')}, 평균 길이 ${Math.round(median(c.top.map((v) => v.traits.length)))}자/${Math.round(median(c.bottom.map((v) => v.traits.length)))}자(중앙값).`, '');
  return out;
}

const TRAFFIC_LABELS = {
  SHORTS: '쇼츠 피드',
  YT_SEARCH: '유튜브 검색',
  RELATED_VIDEO: '관련 동영상(추천)',
  BROWSE: '홈·탐색',
  YT_BROWSE: '홈·탐색',
  SUBSCRIBER: '구독 피드',
  YT_CHANNEL: '채널 페이지',
  YT_OTHER_PAGE: '기타 유튜브 페이지',
  EXT_URL: '외부 유입',
  NOTIFICATION: '알림',
  PLAYLIST: '재생목록',
  NO_LINK_OTHER: '직접·기타',
};

/** 채널 유입 경로(analytics-latest.json trafficSources) 요약. */
export function summarizeTrafficSources(raw = []) {
  const rows = (Array.isArray(raw) ? raw : [])
    .filter((r) => r && Number(r.views) > 0)
    .map((r) => ({
      type: String(r.insightTrafficSourceType || 'UNKNOWN'),
      label: TRAFFIC_LABELS[r.insightTrafficSourceType] || String(r.insightTrafficSourceType || '기타'),
      views: Number(r.views) || 0,
      minutes: Number(r.estimatedMinutesWatched) || 0,
    }))
    .sort((a, b) => b.views - a.views);
  const totalViews = rows.reduce((s, r) => s + r.views, 0);
  const totalMinutes = rows.reduce((s, r) => s + r.minutes, 0);
  return {
    totalViews,
    totalMinutes,
    items: rows.map((r) => ({
      ...r,
      sharePct: totalViews > 0 ? Math.round((r.views / totalViews) * 1000) / 10 : 0,
      avgMinPerView: r.views > 0 ? Math.round((r.minutes / r.views) * 100) / 100 : 0,
    })),
  };
}

export function renderNextEpisodeInput(input) {
  const {generatedAt, freshness = {}, comparisons = {}, searchTerms = [], trafficSources = null, viewerComments = [], allViewerComments = null, audience = {}, reviews = [], outcomes = [], successPatternCount = 0, outlierReports = [], outlierPool = null, transformSheets = [], packagingCases = null, recentTopics = null} = input;
  const out = [
    '# 다음 기획 입력',
    '',
    `만든 때: ${generatedAt} · 만든 코드: \`scripts/next-episode-input.mjs\`(매일 루프가 자동 실행) · 손으로 고치지 않는다.`,
    `데이터 기준: 카탈로그 동기화 ${day(freshness.catalogSyncedAt)}, 분석 기간 ${freshness.analyticsRange || '측정 전'}, 시청자 고민 갱신 ${day(freshness.audienceDnaUpdatedAt)}.`,
    '',
    '기획(소재·제목·썸네일·대본)은 이 파일에서 출발한다. `BRIEF.md`의 "기획 근거" 칸에는 여기서 쓴 항목을 그대로 옮긴다. 표본이 작다고 적힌 칸은 결론이 아니라 가설이다.',
    '',
    ...renderSlimPlanningSummary(input),
    '## 1. 실험 결과 — 지금까지의 판정',
    '',
  ];
  const judged = outcomes.filter((o) => o.verdict !== 'pending');
  const counts = Object.entries(outcomes.reduce((acc, o) => ({...acc, [o.verdict]: (acc[o.verdict] || 0) + 1}), {}))
    .map(([k, n]) => `${VERDICT[k] || k} ${n}편`).join(', ');
  out.push(`판정 대상 ${outcomes.length}편: ${counts || '없음'}. 통한 요소 기록 ${successPatternCount}개.`);
  if (judged.length && judged.every((o) => o.verdict === 'hold')) out.push('확정 판정(통함·안 통함)이 아직 없다. 지금은 같은 조건으로 꾸준히 올려 표본을 쌓는 단계다.');
  if (judged.length) {
    out.push('', '| 편 | 공개일 | 7일 조회 | 판정 | 이유 |', '|---|---|---|---|---|');
    judged.sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt))).slice(0, 8)
      .forEach((o) => out.push(`| ${o.label} | ${day(o.publishedAt)} | ${show(o.views7d, '회')} | ${VERDICT[o.verdict] || o.verdict} | ${cell(o.reason || '')} |`));
  }
  out.push(...renderDualVerdictComparison(input.episodeLedger));
  out.push(...renderLedgerStageAndIngredientSummary(input.episodeLedger));
  out.push('', '## 2. 우리 영상 비교 — 잘된 편과 안된 편', '', '같은 형식끼리만 비교한다. 노출 클릭률은 스튜디오 내보내기의 가장 최근 기간, 평균 시청 비율은 분석 기간 값이다. 쇼츠는 반복 재생 때문에 평균 시청 비율이 100%를 넘을 수 있다.', '');
  for (const key of ['LONGFORM', 'SHORTS']) if (comparisons[key]) out.push(...renderComparison(comparisons[key]));

  out.push('## 3. 시청자가 우리 채널을 찾은 검색어', '');
  if (searchTerms.length) {
    const total = searchTerms.reduce((n, s) => n + (Number(s.views) || 0), 0);
    out.push(`분석 기간 ${freshness.analyticsRange || '측정 전'}의 유튜브 검색 유입 원본, 상위 ${Math.min(10, searchTerms.length)}개(받은 검색어 ${searchTerms.length}개, 합계 ${total}회). 우리 영상과 관계없는 검색어도 섞여 있다. 영어·발음과 관계있는 검색어만 제목 앞부분 후보로 쓴다.`, '', '| 검색어 | 조회 |', '|---|---|');
    searchTerms.slice(0, 10).forEach((s) => out.push(`| ${cell(s.insightTrafficSourceDetail)} | ${s.views}회 |`));
  } else out.push('측정 전.');

  if (trafficSources?.items?.length) {
    out.push('', '### 채널 유입 경로', '', `분석 기간 ${freshness.analyticsRange || '측정 전'} 전체 유입 합계 **${trafficSources.totalViews.toLocaleString('ko-KR')}회** · 총 시청 ${trafficSources.totalMinutes.toLocaleString('ko-KR')}분.`, '', '| 유입 경로 | 조회수 | 비중 | 시청 시간 |', '|---|---|---|---|');
    trafficSources.items.slice(0, 8).forEach((t) => out.push(`| ${cell(t.label)} | ${t.views.toLocaleString('ko-KR')}회 | ${t.sharePct}% | ${t.minutes.toLocaleString('ko-KR')}분 |`));
  }

  out.push('', `## 4. 우리 시청자 댓글 (최근 ${VIEWER_COMMENT_DAYS}일, 채널 주인 제외)`, '');
  if (viewerComments.length) {
    const qs = viewerComments.filter((c) => c.question).length;
    out.push(`${viewerComments.length}개, 그중 물음표가 있는 질문 ${qs}개. 실제 댓글 원문이다.`, '');
    viewerComments.forEach((c) => out.push(`- ${day(c.publishedAt)} · ${cut(c.title, 30)}: "${cut(c.text, 120)}"${c.question ? ' (질문)' : ''}${c.replied ? '' : ' (답글 없음)'}`));
  } else out.push(`최근 시청자 댓글 없음${allViewerComments == null ? '' : ` (전체 기간 시청자 댓글 ${allViewerComments}개)`}.`);

  out.push('', '## 5. 경쟁 영상 시청자의 고민과 질문', '', `경쟁 아웃라이어 영상 댓글 요약이다(구체 단어·원문(💬) 우선). 대본 분석 AI 추측 ${audience.excludedAiGuesses ?? 0}개·잡담/채널 밖 불평 ${audience.excludedNoise ?? 0}개는 뺐다.`, '');
  const needs = (label, list = []) => {
    out.push(`**${label}**`, '');
    if (!list.length) { out.push('없음.', ''); return; }
    list.forEach((e, i) => out.push(`${i + 1}. "${cut(e.text, 140)}" — 경쟁 영상 ${e.videoCount}개${e.channels.length ? ` (${e.channels.slice(0, 3).join(', ')})` : ''}`));
    out.push('');
  };
  needs('고민', audience.painPoint);
  needs('질문', audience.question);
  if (audience.empathyHooks?.length) {
    out.push('**3060 도입 공감 참고 (소재 X · 도입 훅용)**', '');
    audience.empathyHooks.forEach((e, i) => out.push(`${i + 1}. "${cut(e.text, 140)}" — 경쟁 영상 ${e.videoCount}개`));
    out.push('');
  }

  out.push('## 6. 최근 리뷰의 교훈', '');
  if (reviews.length) {
    reviews.forEach((r) => {
      out.push(`**${r.slug}** (공개 ${r.publishedOn || '날짜 없음'})`);
      r.lessons.forEach((l) => out.push(`- ${l}`));
      out.push('');
    });
  } else out.push('"다음 영상에 적용할 것"이 적힌 리뷰 없음.', '');

  out.push('## 7. 경쟁 영상 관찰 (합친 아웃라이어 리포트)', '');
  const renderReportCard = (r) => {
    const ratio = formatRatioLabel(r);
    const studioTag = r.studioFolds != null ? ` · 유튜브 조사 ${r.studioFolds}배` : '';
    const freshTag = r.usedCount === 0 && r.analyzedAt ? ` · 미사용(분석 ${day(r.analyzedAt)})` : '';
    const scopeTag = r.soundFocus === false ? ' · 확장 영어(회화·화제·공부법)' : '';
    const caseTag = r.caseId ? ` · [사례집 case:${r.caseId}]` : '';
    out.push(`**${cut(r.title ?? r.videoId, 50)}** — ${r.channelTitle ?? '측정 전'}, 평소 대비 ${ratio}${studioTag}${scopeTag}${freshTag}${caseTag} · http://localhost:3001/outlier-report/${r.videoId}`);
    out.push(`- 제목: ${r.titleDevice ?? '측정 전'}`);
    out.push(`- 썸네일 글자: ${r.thumbnailText ? `"${cut(r.thumbnailText, 40)}" (${r.thumbnailWordCount ?? '?'}단어)` : '측정 전'}`);
    if (r.thumbnailVisual) out.push(`- 썸네일 화면: ${cut(r.thumbnailVisual, 140)}`);
    if (r.thumbnailVsTitle) out.push(`- 제목·썸네일 시너지: ${cut(r.thumbnailVsTitle, 140)}`);
    out.push(`- 첫 15초: ${r.first15s ? cut(r.first15s, 160) : '측정 전'}`);
    out.push(`- 장면 전환 1분에 ${r.cutsPerMinute ?? '측정 전'}번(${r.pacingSource ?? '출처 없음'}), AI가 적은 화면 변화 ${r.visualChanges}개`);
    out.push(`- 가져올 점: ${r.adopt ?? '측정 전'} / 다르게 할 점: ${r.differentiate ?? '측정 전'}`, '');
  };
  if (outlierPool && outlierPool.total > 0) {
    out.push(`전체 분석 리포트 **${outlierPool.total}편**(쇼츠 ${outlierPool.shortsTotal} · 롱폼 ${outlierPool.longformTotal}) 중 비교 시트 **미사용 ${outlierPool.unusedTotal}편** · 사용 이력 있음 ${outlierPool.usedTotal}편. 관찰은 사실이고 "가져올 점·다르게 할 점"은 AI 제안이다. 이미 쓴 영상도 소재에 진짜 맞거나 7일 실측 근거가 좋으면 다시 쓸 수 있되(재사용 금지 하드코딩 없음), 습관적 돌려막기를 피하기 위해 미사용 풀·타 분야 클릭 사례(\`knowledge/click-references.md\`)·최신 트렌드 영상도 함께 살핀다. 화면 구성 후보는 \`npm run visual-library -- <검색어>\`로 꺼낸다.`, '');
    if (outlierPool.unusedShorts?.length) {
      out.push('**아직 비교 시트에 안 쓴 쇼츠 리포트 (배수 상위 + 최신 분석)**', '');
      for (const r of outlierPool.unusedShorts) renderReportCard(r);
    }
    if (outlierPool.unusedLongform?.length) {
      out.push('**아직 비교 시트에 안 쓴 롱폼 리포트 (배수 상위 + 최신 분석)**', '');
      for (const r of outlierPool.unusedLongform) renderReportCard(r);
    }
    if (outlierPool.usedSummary?.length) {
      out.push('**이미 비교 시트에 쓰인 리포트 이력 (참고용 · 재사용 시 타당성·실측 여부 스스로 확인)**', '');
      for (const r of outlierPool.usedSummary) {
        const ratio = formatRatioLabel(r);
        const resNote = r.measuredCount > 0 ? `7일 실측 ${r.measuredCount}편` : '7일 결과 측정 전';
        out.push(`- [${r.format === 'SHORTS' ? '쇼츠' : '롱폼'}] **${cut(r.title ?? r.videoId, 42)}** (${r.channelTitle ?? '측정 전'} · 평소 대비 ${ratio}) — 시트 ${r.usedCount}편 사용(${r.usedSheets.join(', ')}) · ${resNote} · http://localhost:3001/outlier-report/${r.videoId}`);
      }
      out.push('');
    }
  } else if (outlierReports.length) {
    out.push(`경쟁 영상 ${outlierReports.length}편을 화면·자막·댓글로 관찰한 기록(채널 평소 대비 배수 큰 순). 관찰은 사실이고 "가져올 점·다르게 할 점"은 AI 제안이다. 캡처와 원문 인용은 리포트 화면에서 본다. 화면 구성 후보는 \`npm run visual-library -- <검색어>\`로 꺼낸다.`, '');
    for (const r of outlierReports) renderReportCard(r);
  } else out.push('합친 아웃라이어 리포트 없음.', '');

  // 8절: 비교 시트(경쟁 영상을 우리 콘텐츠로 바꾼 한 장, 2026-11-12). 경쟁 소재를 쓰는 편은 여기서 출발한다.
  out.push('## 8. 비교 시트 (경쟁 영상 → 우리 콘텐츠)', '');
  if (transformSheets.length) {
    out.push('경쟁 영상을 같은 행에서 우리 콘텐츠와 비교한 시트. 경쟁 소재를 쓰는 편은 새로 만들기 전에 이 시트를 만들고 `BRIEF.md` 기획 근거에 `비교 시트:` 줄로 연결한다.', '');
    for (const t of transformSheets) {
      const stageLabel = t.stage === 'measured' ? `성적 측정(${t.resultsCount || 1}편)` : (t.status === 'draft' ? '초안' : t.status === 'approved' ? '승인' : '공개');
      const extras = [
        t.audienceBridge ? `연결 고리: ${cut(t.audienceBridge, 45)}` : null,
        t.seriesPremise ? `시리즈 축: ${cut(t.seriesPremise, 35)}` : null,
      ].filter(Boolean);
      const extraText = extras.length ? ` · ${extras.join(' · ')}` : '';
      out.push(`- **${cut(t.topic, 60)}** — ${stageLabel} · ${t.format} · 다른 영상에서 가져온 것 ${t.borrowedCount}개, 뺀 것 ${t.rejectedCount}개${extraText} · http://localhost:3001/transform-sheet/${t.sheetId || t.sourceVideoId}`);
    }
    out.push('');
  } else out.push('비교 시트 없음.', '');
  out.push(...renderBaselines(input.baselines, input.variableGroups || []));
  out.push(...renderRetention(input.retention));
  out.push(...renderStudioMetrics(input.studio, input.titles));
  out.push(...renderAudienceCountries(input.audienceCountries));
  out.push(...renderKoreanTrends(input.koreanTrends, input.trendComparison));
  out.push(...renderTrendClips(input.trendClips));
  out.push(...renderPillar1Keywords(input.pillar1Keywords));
  out.push(...renderPillar2Hub(input.pillar2Hub));
  out.push(...renderMarketDemand(input.marketDemand));
  out.push(...renderInsightsVocab(input.insightsVocab));
  out.push(...renderPitchLog(input.pitchLog));
  out.push(...renderSpeechPatterns(input.speechPatterns));
  out.push(...renderCreatorStudy(input.creatorStudy, input.narrationFixPairs));
  out.push(...renderPackagingCases(packagingCases));
  out.push(...renderRecentTopics(recentTopics));
  out.push(...renderKeywordTriage(input.keywordTriage, generatedAt ? new Date(generatedAt) : new Date()));
  out.push(...renderCommunitySignals(input.communityPosts));
  return `${out.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

const SOURCE_LABELS = {
  'market-demand': '시장 수요',
  'market-demand-discovered': '경쟁 발견',
  'youtube-analytics': '유튜브 검색',
  'audience-dna': '댓글 고민',
  'english-search-console': '블로그 검색',
  'naver-trends': '네이버 트렌드',
};

function formatDrawerItemLine(item, crossMap) {
  const cross = crossMap.get(item.keyword);
  const match = cross?.match || 'none';
  const matchLabel = match === 'both' ? '🔥검색+폭발' : match === 'feed_only' ? '⚡폭발전용' : match === 'search_only' ? '💎검색전용' : '후보';
  const tier = item.tier || cross?.tier || 'explore';
  const tierLabel = tier === 'harvest' ? '수확' : tier === 'rest' ? '휴식' : '탐색';
  const srcText = (item.sources || []).map((s) => SOURCE_LABELS[s] || s).join('+') || '미상';
  const parts = [`출처: ${srcText}`];
  if ((item.metrics?.views || 0) > 0) parts.push(`조회 ${Number(item.metrics.views).toLocaleString('ko-KR')}`);
  const nv = item.metrics?.naverVolume;
  if (nv) {
    if (typeof nv.total === 'number' && nv.total > 0) {
      parts.push(`네이버 월 ${nv.total.toLocaleString('ko-KR')}회${nv.lowerBound ? '+' : ''}`);
    } else if (nv.lowerBound) {
      parts.push('네이버 월 <10');
    }
  }
  return `- **${item.keyword}** [${tierLabel} · ${matchLabel}] — ${parts.join(' · ')}`;
}

/** 22절: 다중 소스 키워드 3단계 분류·2서랍(큰 주제/구체 소재)·3칸(수확/탐색/휴식)·네이버 실측 검색량(data/youtube/keyword-triage.json). */
export function renderKeywordTriage(triage, now = new Date()) {
  const out = ['## 22. 키워드 3단계 분류 · 2서랍 · 네이버 검색량 (keyword-triage.json)', ''];
  if (!triage || !triage.updatedAt) {
    return [...out, '키워드 분류 전. 옛 분류기는 12/03 정비로 없어졌다 — 키워드는 14-A절 기둥 1(`npm run pillar1`)을 본다.', ''];
  }
  // 예전엔 점검 없이 {ok: true}로 박아 늘 '통과'라고 썼다(거짓 통과, 2026-12-06 걷어 냄 · 논의 2026-12-05-plan-revive-stopped-three ①-1).
  // 기출 중복·재료 신선도 점검 코드(①-2·3)가 생기기 전까지는 점검하지 않는다는 사실을 그대로 쓴다.
  const recentCount = Array.isArray(triage.recentTopics) ? triage.recentTopics.length : (triage.counts?.recentTopics ?? 0);
  const fwText = `방화벽: 후보가 정해지면 npm run plan-check로 점검(기출 중복·재료 신선도, 최근 소재 ${recentCount}건)`;

  const c = triage.counts || {};
  const nv = triage.naverVolumeStatus || {};
  const nvText = nv.enabled
    ? (nv.error ? `네이버 검색량 조회 실패(${nv.error})` : `네이버 실측 ${nv.matched ?? 0}/${nv.queried ?? 0}건`)
    : '네이버 검색량 미조회';

  out.push(
    `갱신: ${day(triage.updatedAt)} · ${fwText} · ${nvText}`,
    `전체 ${c.total ?? 0}개 (유지 ${c.keep ?? 0} · 보류 ${c.hold ?? 0} · 제외 ${c.exclude ?? 0} / 수확 ${c.harvest ?? 0} · 탐색 ${c.explore ?? 0} · 휴식 ${c.rest ?? 0} / 서랍 A ${c.broadTopic ?? triage.drawers?.broadTopic?.length ?? 0} · 서랍 B ${c.specificMaterial ?? triage.drawers?.specificMaterial?.length ?? 0}).`,
    ''
  );

  const crossMap = new Map((Array.isArray(triage.crossCheck) ? triage.crossCheck : []).map((r) => [r.keyword, r]));
  const broad = Array.isArray(triage.drawers?.broadTopic) ? triage.drawers.broadTopic.slice(0, 10) : [];
  const allSpecific = Array.isArray(triage.drawers?.specificMaterial) ? triage.drawers.specificMaterial : [];
  const isPhraseOrTopic = (item) => {
    const kw = String(item?.keyword || '');
    return (kw.includes(' ') && /^[A-Za-z'\s\-]+$/.test(kw)) ||
      !item?.metrics?.naverVolume ||
      /(연음|축약|안\s*들리|어디서부터|흘려듣기|입근육|버터발음)/.test(kw);
  };
  const specificPhrases = allSpecific.filter(isPhraseOrTopic).slice(0, 10);
  const specificSingle = allSpecific.filter((item) => !isPhraseOrTopic(item)).slice(0, 10);

  if (broad.length || allSpecific.length) {
    if (broad.length) {
      out.push('**서랍 A · 큰 주제 (유입 그릇)**', '');
      for (const item of broad) out.push(formatDrawerItemLine(item, crossMap));
      out.push('');
    }
    if (specificSingle.length) {
      out.push('**서랍 B-1 · 구체 단어·발음 (검색량 확인)**', '');
      for (const item of specificSingle) out.push(formatDrawerItemLine(item, crossMap));
      out.push('');
    }
    if (specificPhrases.length) {
      out.push('**서랍 B-2 · 시청자 구문·고민 표현 (원문 직결)**', '');
      for (const item of specificPhrases) out.push(formatDrawerItemLine(item, crossMap));
      out.push('');
    }
    return out;
  }

  const topCross = Array.isArray(triage.crossCheck) ? triage.crossCheck.slice(0, 8) : [];
  if (topCross.length) {
    out.push('**스튜디오 교차 검증 상위 후보**', '');
    for (const row of topCross) {
      const matchLabel = row.match === 'both' ? '🔥검색+폭발' : row.match === 'feed_only' ? '⚡폭발전용' : row.match === 'search_only' ? '💎검색전용' : '후보';
      const tierLabel = row.tier === 'harvest' ? '수확' : row.tier === 'explore' ? '탐색' : '휴식';
      out.push(`- **${row.keyword}** [${tierLabel} · ${matchLabel}] (점수 ${row.priorityScore})`);
    }
    out.push('');
  }
  return out;
}

/** 기준선(현재 최고 기록): 형식·지표별로 우리가 지금까지 낸 최고와, 이를 넘으려면 필요한 값. 숫자는 baselines.json(scripts/baseline.mjs)이 계산한 것이다. */
export function renderBaselines(baselines, variableGroups = []) {
  const out = ['## 9. 기준선 (현재 최고 기록)', ''];
  if (!baselines?.formats) return [...out, '기준선 계산 전(`node scripts/baseline.mjs`).', ''];
  out.push('우리 채널에는 "성공"이라는 말을 쓰지 않는다. 판정은 두 단계다. **1단계 "좋은 점 후보"**: 같은 형식에서 비슷한 길이 최근 10편의 중앙값(평소)의 1.5배 이상이면 그 영상의 좋은 점을 가져와 다음 영상에 더한다(자주 일어남). **2단계 "기준선 갱신"**: 지표별 현재 최고가 기준선이고, 새 영상이 갱신 기준(우리 편차만큼 위)을 넘으면 기준선이 올라간다(가끔 일어남). 근거 표본이 작으면 가설이고, 표본이 작아도 기준선을 비우지 않고 "표본 작음"을 붙인다. 조회수는 제목·썸네일·소재(포장), 평균 시청 시간은 훅·화면·대본(내용, 영상이 길수록 유리), 구독 수는 채널의 가치를 본다. 모두 공개 첫 7일 값이다. 롱폼에는 공개 첫 7일 썸네일 노출수·클릭률(스튜디오 값, 클릭률 = 클릭 수 합 ÷ 노출 합)도 포장 지표로 더했다. 클릭률은 노출이 적으면 클릭 한 번에 크게 흔들려서, 평소를 최근 10편의 합산 클릭률로 잡고 클릭 한 번을 운으로 빼고도 1.5배여야 좋은 점 후보로 본다(판정마다 "클릭 1번 = N%p"를 함께 적는다). 쇼츠는 조회의 대부분이 피드에서 넘기다 본 것이라 썸네일 클릭률이 포장을 설명하지 못해 기준선이 아니라 참고로만 보여 준다.', '');
  const names = {SHORTS: '쇼츠', LONGFORM: '롱폼'};
  const num = (n) => Number(Number(n).toFixed(2)).toLocaleString('ko-KR');
  for (const [format, name] of Object.entries(names)) {
    const entry = baselines.formats[format] || {};
    for (const [key, m] of Object.entries(entry.metrics || {})) {
      if (!m.champion) { out.push(`- ${name} ${m.label}: 표본 없음`); continue; }
      const unit = m.unit || '';
      const bar = m.promoteAbove == null ? '갱신 기준 없음(편차를 못 구함)' : `갱신 기준 ${num(m.promoteAbove)}${unit}`;
      const len = m.champion.durationSeconds ? ` · 영상 ${num(m.champion.durationSeconds)}초` : '';
      // 평소는 판정에 쓰는 것과 같은 계산(usualFor)으로 보여 준다: 길이 중앙값이 있으면 짧은 쪽·긴 쪽을 따로(길이 보정이 안 되는 쪽은 그렇게 적는다)
      const bands = usualBands(format, key, baselines);
      const bandText = (u) => (u ? `${num(u.value)}${unit}${u.lengthAdjusted ? '' : '(길이 보정 없음)'}` : '측정 전');
      const recent = (entry.recent?.[key] || []).slice(0, RECENT_COUNT).map((r) => r.value);
      let usual = '';
      if (bands && (bands.low || bands.high)) usual = ` · 평소(최근 ${RECENT_COUNT}편 ${key === 'ctr7d' ? '합산 클릭률' : '중앙값'}) 짧은 영상(${num(bands.mid)}초 미만) ${bandText(bands.low)} · 긴 영상 ${bandText(bands.high)}`;
      else if (key === 'ctr7d') { const u = usualFor({format, metric: key}, baselines); if (u) usual = ` · 평소(최근 ${u.n}편 합산 클릭률) ${num(u.value)}${unit}`; }
      // 계속 시청함(쇼츠 스타일 시험 1차 지표): 판정과 같은 계산(usualFor). 앞선 쇼츠가 MIN_POINTS_POOL편 미만이면 판정하지 않는다.
      else if (METRICS[key]?.rule === 'points') { const u = usualFor({format, metric: key}, baselines); usual = u ? ` · 평소(최근 ${u.n}편 중앙값) ${num(u.value)}${unit} · 판정 폭 ±${num(u.spread)}%p 이상(우리 편차, 표본이 작으면 우연 폭이 더 크다, 가설)` : ` · 평소 측정 전(값 있는 쇼츠 ${(entry.recent?.[key] || []).length}편, ${MIN_POINTS_POOL}편부터 판정)`; }
      else if (recent.length) usual = ` · 평소(최근 ${recent.length}편 중앙값) ${num(quantile(recent, 0.5))}${unit}`; // allow-literal: 분위수의 정의(중앙값)
      const notes = [m.sampleNote, m.approxNote, m.catchingUpNote, m.mixedNote, m.abTestedCount ? `A/B 테스트가 걸린 영상 ${m.abTestedCount}/${m.n}편(클릭률·노출수는 시안이 섞인 값)` : null, ...(m.excluded || []).map((x) => `기준선 후보에서 뺌: 「${cut(x.title, 24)}」 ${num(x.value)}${unit}(${x.reason})`)].filter(Boolean);
      const recent90d = m.recent90dChampion && m.recent90dChampion.videoId !== m.champion.videoId
        ? ` · 최근 90일 최고 ${num(m.recent90dChampion.value)}${unit}(「${cut(m.recent90dChampion.title, 24)}」)`
        : '';
      out.push(`- ${name} ${m.label}(${m.meaning}): 기준선 ${num(m.champion.value)}${unit}${len}${recent90d} · ${bar} · 중앙값 ${num(m.median)}${unit}${usual} · 표본 ${m.n}편(${m.confidence}) · 「${cut(m.champion.title, 40)}」${notes.length ? ` ※ ${notes.join(' / ')}` : ''}`);
    }
    const ref = entry.reference;
    if (ref?.firstWeekReach) out.push(`- ${name} 첫 7일 노출·클릭률 참고(기준선 아님, 스튜디오 값): ${ref.firstWeekReach.n}편, 노출 중앙값 ${num(ref.firstWeekReach.medianImpressions)}회, 합산 클릭률 ${ref.firstWeekReach.pooledCtrPercent == null ? '측정 전' : `${num(ref.firstWeekReach.pooledCtrPercent)}%`}`);
    if (ref?.subsPer1000Views?.value != null) {
      const ratio = ref.watchRatio?.median == null ? '측정 전' : `${Math.round(ref.watchRatio.median * 100)}%`; // allow-literal: 비율을 %로
      const mins = ref.totalWatchMinutes?.median == null ? '측정 전' : `${num(ref.totalWatchMinutes.median)}분`;
      out.push(`- ${name} 참고(기준선 아님): 조회 1,000회당 구독 ${num(ref.subsPer1000Views.value)}명(${ref.subsPer1000Views.totalSubs}명/${num(ref.subsPer1000Views.totalViews)}회) · 시청률 중앙값 ${ratio} · 총 시청 시간 중앙값 ${mins}`);
    }
  }
  if (variableGroups.length) {
    out.push('', '같은 시험 변수를 쓴 영상 묶음(건수만 센다, 확정은 단계를 거친다):');
    for (const g of variableGroups) {
      const byMetric = Object.entries(g.goodByMetric || {}).map(([k, n]) => `${METRICS[k]?.label || k} ${n}편`).join(', ');
      out.push(`- ${names[g.format] || g.format} · ${g.variable}: ${g.videoCount}편 중 좋은 점 후보 ${g.goodCount}편${byMetric ? `(지표별: ${byMetric})` : ''}, 평소의 절반 미만 ${g.lowCount}편`);
    }
  }
  out.push('');
  return out;
}

/** 스튜디오 고급 모드 영상별 표(지난 28일)에서 신규·재방문 시청자와 쇼츠 계속 시청함을 보여 준다. 값은 표 그대로이고 계산은 비율뿐이다. */
export function renderStudioMetrics(studio, titles = {}) {
  const out = ['## 11. 스튜디오 실측 (신규·재방문 시청자, 쇼츠 계속 시청함)', ''];
  const p = studio?.periods?.['4_weeks'];
  if (!p?.total) return [...out, '스튜디오 표 수집 전(`npm run studio-export`, 매일 루프 studioExport 단계). 값이 없으면 판단하지 않는다.', ''];
  const t = p.total;
  // 스튜디오 zip 이름의 종료일은 마지막 날의 다음 날이다. 화면과 API(마지막 날 포함)에 맞춰 마지막 날로 보여 준다.
  const endMs = Date.parse(`${p.endDate}T00:00:00Z`);
  const lastDay = p.lastDay || (Number.isFinite(endMs) ? new Date(endMs - 86400000).toISOString().slice(0, 10) : '측정 전'); // allow-literal: 하루(ms)
  out.push(`스튜디오 고급 모드 영상별 표(${p.startDate}~${lastDay}, 받은 때 ${day(p.fetchedAt)})의 값 그대로다. 계산한 것은 비율뿐이다. 항목 이름은 스튜디오 화면 그대로 쓴다.`);
  const sum = (t.newViewers ?? 0) + (t.returningViewers ?? 0);
  if (t.newViewers != null && t.returningViewers != null && sum > 0) {
    out.push(`- 시청자: 신규 ${t.newViewers}명, 재방문 ${t.returningViewers}명 (신규 비율 ${((t.newViewers / sum) * 100).toFixed(1)}%)`);
  }
  const rows = Object.entries(p.videos || {})
    .filter(([, v]) => v.stayedToWatchPercent != null)
    .sort((a, b) => (b[1].views ?? 0) - (a[1].views ?? 0)); // 조회가 많은 순: 조회 1~6회짜리가 100%로 맨 위에 오는 노이즈를 막는다
  if (!rows.length) return [...out, '- 계속 시청함 값이 있는 영상이 없다(쇼츠가 이 기간에 없거나 노출이 적다).', ''];
  out.push(`- 계속 시청함(쇼츠에만 값이 있다) 전체 ${t.stayedToWatchPercent ?? '측정 전'}%. 조회가 많은 순으로 보여 준다(조회가 적은 영상은 비율이 크게 흔들린다).`);
  for (const [id, v] of rows.slice(0, 10)) { // allow-literal: 화면에 보여 줄 최대 편수
    out.push(`  - 「${cut(titles[id] || id, 30)}」 계속 시청함 ${v.stayedToWatchPercent}% (조회 ${show(v.views)}, 길이 ${show(v.durationSec, '초')})`);
  }
  out.push('');
  return out;
}

/** 이탈 지점(영상별 시청 유지 곡선): 가장 큰 이탈 구간을 초로 보여 준다. 숫자는 data/youtube/retention/*.json(scripts/retention-curves.mjs)이 계산한 것이다. */
export function renderRetention(curves = []) {
  const out = ['## 10. 이탈 지점 (영상별 시청 유지 곡선)', ''];
  const usable = (curves || []).filter((x) => x?.drops?.length);
  if (!usable.length) return [...out, '이탈 곡선 수집 전(`node scripts/retention-curves.mjs`). 조회가 적은 영상은 API가 점을 주지 않는다.', ''];
  const num = (n) => Number(Number(n).toFixed(1));
  out.push(`시청 유지 곡선을 받은 ${usable.length}편에서 가장 크게 떠난 구간이다. 값은 그 구간에서 시청 유지 비율이 줄어든 폭(%p, 다시 보기 포함)이고, 근거 표본이 작으면 가설이다. 이 숫자와 비교 시트의 컷 시각을 맞춰 어느 화면·대본에서 떠났는지 본다.`, '');
  const bySec = usable.map((x) => x.drops[0].fromSec).sort((a, b) => a - b);
  const medianSec = bySec[Math.floor(bySec.length / 2)];
  out.push(`- 편마다 가장 큰 이탈이 시작된 시각의 중앙값: ${num(medianSec)}초 (${usable.length}편)`);
  for (const x of usable.slice(0, 10)) { // allow-literal: 화면에 보여 줄 최대 편수
    const d = x.drops[0];
    out.push(`- ${x.format === 'SHORTS' ? '쇼츠' : '롱폼'} ${num(x.durationSeconds)}초 「${cut(x.title, 30)}」: 가장 큰 이탈 ${num(d.fromSec)}~${num(d.toSec)}초(${(d.drop * 100).toFixed(1)}%p), 끝까지 ${x.watchAt?.end == null ? '측정 전' : `${(x.watchAt.end * 100).toFixed(0)}%`}`);
  }
  out.push('');
  return out;
}

/** 시청 국가(최근 28일, 조회수 기준). 숫자는 data/youtube/audience-countries.json(scripts/audience-countries.mjs)이 계산한 것이다. 번역(제목·설명·자막)을 할지 정하는 근거. */
export function renderAudienceCountries(store) {
  const out = ['## 12. 시청 국가 (번역 여부의 근거)', ''];
  const s = summarizePeriod(store?.periods?.['28d']);
  if (!s) return [...out, '시청 국가(최근 28일, 조회수 기준): 측정 전(`node scripts/audience-countries.mjs`).', ''];
  const pct = (r) => `${(r * 100).toFixed(1)}%`;
  const top = s.top.map((t) => `${t.country} ${pct(t.viewsShare)}`).join(', ');
  out.push(`시청 국가(최근 28일 ${s.startDate}~${s.endDate}, 조회수 기준 ${s.totalViews}회): 한국 ${pct(s.homeShare)}, 그 외 ${pct(s.otherShare)} (상위 ${s.top.length}개국 ${top}). 유튜브가 나라를 알려 준 조회만 센 값이다.`, '');
  const s90 = summarizePeriod(store?.periods?.['90d']);
  if (s90) out.push(`참고 최근 90일(${s90.totalViews}회): 한국 ${pct(s90.homeShare)}, 그 외 ${pct(s90.otherShare)}.`, '');
  return out;
}

/**
 * 트렌드 섞기 재료: 경쟁 허브에서 뺀 예능·화제 인물 클립(2026-12-06 대표님: 채널 성격과 맞으면 쓸 수 있지 않나).
 * 배수는 출연자 힘이 섞여 비교에 쓰지 않으므로 조회수만 보이고, 주제가 우리 원리와 맞는지는 기획 때 AI가 고른다.
 */
export function renderTrendClips(list = [], {max = 8} = {}) { // allow-literal: 한 번에 보일 재료 수
  if (!Array.isArray(list) || list.length === 0) return [];
  const out = ['### 트렌드 섞기 재료: 경쟁 허브에서 뺀 예능·화제 인물 클립', ''];
  out.push('조회가 출연자 힘에서 나와 배수 비교(허브)에서는 뺐다. 주제가 우리 원리와 맞으면 13절 "트렌드 섞기"의 입구·예문 양념으로 쓸 수 있다(원본 클립을 화면에 쓰면 `clipRights` 증빙 필수, 제목·썸네일 말은 우리 말로).', '');
  for (const c of list.slice(0, max)) {
    const views = Number.isFinite(c.viewCount) && c.viewCount > 0 ? ` · 조회 ${c.viewCount.toLocaleString('ko-KR')}회` : '';
    out.push(`- ${c.format ? c.format + ' · ' : ''}${c.title} (${c.channelTitle || '채널 모름'}${views}) · https://youtu.be/${c.videoId}${c.analyzed ? ' · 분석본 있음' : ''}`);
  }
  if (list.length > max) out.push(`- … 그 밖에 ${list.length - max}편`);
  out.push('');
  return out;
}

/** 국내·해외 한국 콘텐츠 실시간 트렌드(14일 누적) + 트렌드 편 vs 일반 편 7일 3축 비교(2026-11-23 확정). */
export function renderKoreanTrends(store, trendComparison = null) {
  const out = ['## 13. 국내 실시간 트렌드 & 해외 한국 콘텐츠 (최근 14일 누적 · 기회 포착 레이더)', ''];
  if (!store || (!store.googleTrends?.length && !store.youtubePopular?.length && !store.overseasKorean?.length)) {
    return [...out, '국내 실시간 트렌드 수집 전(`npm run korean-trends`, 12/03부터 매일 수집 아님 · 기획 진입 때 수동 1회).', ''];
  }
  const gtSrc = store.sources?.googleTrendsKr;
  const ytSrc = store.sources?.youtubePopularKr;
  const ovSrc = store.sources?.overseasKoreanYt;
  const statusOf = (s) => (!s ? '없음' : s.disabled ? '수집 중지(메모 보관)' : s.ok ? `정상(${s.count}건)` : (s.stale ? `이전 유지(${s.count}건, 실패: ${s.error || '오류'})` : `실패(${s.error || '오류'})`));
  const rolling = summarizeRollingTrends(store);
  const histNote = rolling.historyDays ? ` · 14일 누적 ${rolling.historyDays}일치(${rolling.firstDate}~${rolling.lastDate})` : '';
  let trendNoiseExcluded = 0;
  const keepTrend = (arr = []) => arr.filter((item) => {
    if (isKoreanTrendNoise(item).noise) { trendNoiseExcluded += 1; return false; }
    return true;
  });
  const recGt = keepTrend(rolling.recurringGoogle).slice(0, 6);
  const recYt = keepTrend(rolling.recurringYoutube).slice(0, 6);
  const gt = keepTrend(store.googleTrends || []).slice(0, 10);
  const yt = keepTrend(store.youtubePopular || []).slice(0, 10);
  out.push(`확인 시각: ${day(store.collectedAt)} (${store.collectedAt || '측정 전'}) · 지역: ${store.region || 'KR'}${histNote} · Google Trends KR: ${statusOf(gtSrc)} · YouTube KR 인기 급상승: ${statusOf(ytSrc)} · 해외 한국 콘텐츠(YouTube US): ${statusOf(ovSrc)}.`);
  if (trendNoiseExcluded > 0) {
    out.push(`> 잡음 ${trendNoiseExcluded}건 제외 (게임·음악·스포츠·아이돌·시사 등 비영어 오락).`);
  }
  out.push('트렌드는 "타거나 안 타거나" 이분법이 아니다. 매 기획 출발선에서 14절(소형 폭발 중기 화제)·계절 흐름과 함께 보며, 순수 본질부터 도입·예문 양념, 트렌드 입구+우리 원리, 트렌드 전면까지 **고정 비율 없이 AI가 유연하게 섞어 시험**한다. 채택·미채택 모두 비교 시트 `trendRef`(선택 자유 서술 `blend` 포함)에 남겨 7일 실측으로 배운다(외부 원본 클립 사용 시 `clipRights` 증빙 필수).', '');

  if (recGt.length || recYt.length) {
    out.push('**최근 14일 지속·반복 화제 (2일 이상 등장)**', '');
    for (const item of recGt) {
      const news = item.newsTitle ? ` — 보도: "${cut(item.newsTitle, 55)}" (${item.newsSource || '출처 없음'})` : '';
      out.push(`- [구글 ${item.daysCount}일 · ${item.firstSeen}~${item.lastSeen}] **${cut(item.keyword, 40)}** (${item.approxTraffic || '규모 미상'})${news}`);
    }
    for (const v of recYt) {
      const views = v.viewCount == null ? '조회 미상' : `${Number(v.viewCount).toLocaleString('ko-KR')}회`;
      out.push(`- [유튜브 ${v.daysCount}일 · ${v.firstSeen}~${v.lastSeen}] 「${cut(v.title, 52)}」 (\`${v.videoId}\`) — ${v.channelTitle || '채널 미상'}, ${views}`);
    }
    out.push('');
  }

  if (gt.length) {
    out.push('**Google Trends 한국 급상승 검색어 (최신)**', '');
    for (const item of gt) {
      const news = item.newsItems?.[0];
      const newsText = news ? ` — 보도: "${cut(news.title, 60)}" (${news.source || '출처 없음'})` : '';
      out.push(`- **${cut(item.keyword, 40)}** (${item.approxTraffic || '규모 미상'}, ${day(item.publishedAt)})${newsText}`);
    }
    out.push('');
  }

  if (yt.length) {
    out.push('**YouTube 한국 인기 급상승 동영상 (최신)**', '');
    for (const v of yt) {
      const views = v.viewCount == null ? '조회 미상' : `${Number(v.viewCount).toLocaleString('ko-KR')}회`;
      out.push(`- 「${cut(v.title, 55)}」 (\`${v.videoId}\`) — ${v.channelTitle || '채널 미상'}, ${views}, ${day(v.publishedAt)}`);
    }
    out.push('');
  }

  const ov = ovSrc?.disabled ? [] : (rolling.recentOverseas.length ? rolling.recentOverseas : (store.overseasKorean || [])).slice(0, 10); // allow-literal: 화면 표시 상한
  if (ov.length) {
    out.push('**해외에서 뜨는 한국 콘텐츠 (YouTube US 최근 14일)**', '');
    for (const v of ov) {
      const views = v.viewCount == null ? '조회 미상' : `${Number(v.viewCount).toLocaleString('ko-KR')}회`;
      const daysTag = v.daysCount >= 2 ? ` · ${v.daysCount}일 포착` : '';
      out.push(`- 「${cut(v.title, 58)}」 (\`${v.videoId}\`) — ${v.channelTitle || '채널 미상'}, ${views}, ${day(v.publishedAt)}${daysTag}`);
    }
    out.push('');
  }

  if (trendComparison) {
    const fmtMetric = (v, unit = '') => (v == null ? '측정 전' : `${Number(Number(v).toFixed(2)).toLocaleString('ko-KR')}${unit}`);
    const rowLine = (label, b, isShorts) => `| ${label} | ${b.n}편 | ${fmtMetric(b.medianViews7d, '회')} | ${fmtMetric(b.subsPer1000Views, '명')} | ${isShorts ? `${fmtMetric(b.medianStayedToWatch, '%')} / ${fmtMetric(b.medianWatchSeconds7d, '초')}` : fmtMetric(b.medianWatchSeconds7d, '초')} |`;
    out.push('**트렌드 편 vs 일반 편 7일 3축 비교 (정산 완료 시트 기준)**', '');
    out.push('조회수만 보지 않고 구독 전환(조회 1,000회당)과 시청 지속을 함께 비교해 관객 불일치 여부를 검증한다.', '');
    out.push('| 구분 | 표본 | 7일 조회 중앙값 | 조회 1,000회당 구독 | 시청 지속(계속 시청함 / 평균 시청) |', '|---|---|---|---|---|');
    out.push(rowLine('쇼츠 · 트렌드 편', trendComparison.SHORTS.trend, true));
    out.push(rowLine('쇼츠 · 일반 편', trendComparison.SHORTS.nonTrend, true));
    out.push(rowLine('롱폼 · 트렌드 편', trendComparison.LONGFORM.trend, false));
    out.push(rowLine('롱폼 · 일반 편', trendComparison.LONGFORM.nonTrend, false));
    out.push('');
    const blendRows = [
      ...(trendComparison.SHORTS.byBlend || []).map((b) => ({fmt: '쇼츠', isShorts: true, ...b})),
      ...(trendComparison.LONGFORM.byBlend || []).map((b) => ({fmt: '롱폼', isShorts: false, ...b})),
    ];
    if (blendRows.length) {
      out.push('**트렌드 녹임 방식별 7일 실측 (시트 `trendRef.blend` 자유 기록 기준)**', '');
      out.push('| 형식 · 녹임 방식 | 표본 | 7일 조회 중앙값 | 조회 1,000회당 구독 | 시청 지속 |', '|---|---|---|---|---|');
      for (const b of blendRows) out.push(rowLine(`${b.fmt} · ${cell(b.blend)}`, b, b.isShorts));
      out.push('');
    }
  }
  return out;
}

export const OFFTOPIC_RELATED_RE = /어린이박물관|국어사전|양지사다이어리|나미야잡화점|산업안전지도사|수정테이프|중국어|일본어번역|통합사회|수능등급|로보카폴리|메타인지|세탁기|건조기|에어컨|주방후드|삼성케어플러스|교통카드|^파일$|^시사$/i;

/** 기둥 1(키워드 레이더 data/keywords/pillar1-keywords.json) 요약. */
export function summarizePillar1Keywords(store, limitPerSeed = 6) {
  if (!store || !Array.isArray(store.seeds) || !store.seeds.length) return null;
  const seeds = store.seeds.map((s) => ({
    seed: s.seed,
    tag: s.tag || '',
    updatedAt: s.updatedAt || store.updatedAt || null,
    topRelated: filterAcademyNoise(Array.isArray(s.naverRelatedTop) ? s.naverRelatedTop : [], s.tag || '유튜브')
      .filter((k) => k?.keyword && Number(k.total) > 0)
      .filter((k) => s.tag === '가전블로그' || !OFFTOPIC_RELATED_RE.test(String(k.keyword).trim()))
      .sort((a, b) => Number(b.total) - Number(a.total))
      .slice(0, limitPerSeed),
  }));
  return {updatedAt: store.updatedAt || null, seeds};
}

export function renderPillar1Keywords(summary) {
  const out = ['## 14-A. 기둥 1 키워드 레이더 (네이버 검색량 + 연관 키워드)', ''];
  if (!summary || !summary.seeds?.length) {
    return [...out, '기둥 1 키워드 수집 전(`data/keywords/pillar1-keywords.json`).', ''];
  }
  const nonAppliance = summary.seeds.filter((s) => s.tag !== '가전블로그');
  const seeds = nonAppliance.length ? nonAppliance : summary.seeds;
  out.push(`수집 시각: ${day(summary.updatedAt)} · 시드 ${seeds.length}개.`, '');
  for (const s of seeds) {
    const kws = s.topRelated.map((k) => `${k.keyword}(월 ${Number(k.total).toLocaleString('ko-KR')})`).join(', ');
    out.push(`- **${s.seed}**${s.tag ? ` [${s.tag}]` : ''}: ${kws || '연관 키워드 없음'}`);
  }
  out.push('');
  return out;
}

const effectiveHubRatio = (it) => {
  if (!it?.ratio || it.ratio.ratioStatus === 'hold') return null;
  const raw = it.ratio.computedRatio ?? it.ratio.outlierRatio;
  const num = Number(raw);
  return Number.isFinite(num) && num > 0 ? num : null;
};

const META_TRUNCATION_NOISE_RE = /제공된\s*자막|자막\s*원문이.*중단|최종\s*마무리는\s*담겨\s*있지|자막이\s*끊겨|중도\s*절단|확인할\s*수\s*없(?:음|습|다)|분석\s*불가|Thank\s*you\s*for\s*watching|한\s*문장뿐|3초\s*훅\s*요소가\s*없음|자막\s*원문에\s*없음|회수\s*없이/i;

const cleanSnippet = (v, max = 64) => {
  const s = String(v || '').replace(/\s+/g, ' ').trim();
  if (!s || HUB_OFFTOPIC_NOISE_RE.test(s) || META_TRUNCATION_NOISE_RE.test(s)) return '';
  return cut(s, max);
};

const pickUniqueSnippets = (items, extractFn, limit = 3, maxChars = 64) => {
  const out = [];
  const seen = new Set();
  for (const it of items) {
    if (out.length >= limit) break;
    const rawList = extractFn(it);
    const arr = Array.isArray(rawList) ? rawList : [rawList];
    for (const raw of arr) {
      if (out.length >= limit) break;
      const text = cleanSnippet(raw, maxChars);
      if (!text || seen.has(text)) continue;
      seen.add(text);
      out.push({text, ratio: effectiveHubRatio(it), title: cut(it?.title || it?.videoId || '', 24)});
      break; // 한 영상에서 1개만 뽑아 다양성 확보
    }
  }
  return out;
};

/**
 * 경쟁 허브(154편)를 롱폼·쇼츠별로 나누어 고배수 상위군 vs 일반·중저배수(1~2배) 대조군의
 * 4단계(발견 → 클릭 → 시청시간 → 적용 주의) 차이 원리를 압축 요약한다(2026-12-10).
 * 고정 공식·단어 수 강제 금지, 단순 평균 금지.
 */
export function summarizePillar2FourStage(analyzedItems = []) {
  const formats = ['롱폼', '쇼츠'];
  const byFormat = {};
  for (const fmt of formats) {
    const pool = (analyzedItems || []).filter((it) => (it?.format || '') === fmt);
    const valid = pool
      .map((it) => ({it, r: effectiveHubRatio(it)}))
      .filter((x) => x.r != null);
    const high = valid.filter((x) => x.r >= 3).sort((a, b) => b.r - a.r).map((x) => x.it);
    const highTierLabel = '3배↑';
    const under1Count = valid.filter((x) => x.r < 1).length;
    const baseline = valid
      .filter((x) => x.r < 3)
      .sort((a, b) => a.r - b.r)
      .map((x) => x.it);

    byFormat[fmt] = {
      totalCount: pool.length,
      validCount: valid.length,
      highCount: high.length,
      highTierLabel,
      baselineCount: baseline.length,
      under1Count,
      discover: pickUniqueSnippets(
        high,
        (it) => [
          ...(it.analysis?.comments?.painPoints || []).map((p) => p?.pain),
          ...(it.analysis?.comments?.unanswered || []).map((q) => q?.question),
        ],
        3,
        58,
      ),
      clickHigh: pickUniqueSnippets(high, (it) => it.analysis?.packaging?.titleHook?.pattern, 3, 58),
      clickBaseline: pickUniqueSnippets(baseline, (it) => it.analysis?.packaging?.titleHook?.pattern, 2, 54),
      watchTime: {
        openingHooks: pickUniqueSnippets(high, (it) => it.analysis?.narration?.first3sHook?.what, 3, 62),
        baselineHooks: pickUniqueSnippets(baseline, (it) => it.analysis?.narration?.first3sHook?.what, 2, 54),
        curiosityAndLoops: pickUniqueSnippets(
          high,
          (it) => [
            it.analysis?.narration?.curiosityOpenClose?.what,
            ...(it.analysis?.narration?.openLoops || []).map((l) => l?.what),
          ],
          2,
          64,
        ),
        sectionTransitions: pickUniqueSnippets(
          high,
          (it) => (it.analysis?.narration?.patternBreaks || []).map((b) => b?.what),
          2,
          64,
        ),
        baselineTransitions: pickUniqueSnippets(
          baseline,
          (it) => [
            ...(it.analysis?.narration?.patternBreaks || []).map((b) => b?.what),
            it.analysis?.narration?.curiosityOpenClose?.what,
          ],
          2,
          54,
        ),
        endingPayoffs: pickUniqueSnippets(high, (it) => it.analysis?.narration?.endingPayoff?.what, 2, 60),
        baselinePayoffs: pickUniqueSnippets(baseline, (it) => it.analysis?.narration?.endingPayoff?.what, 1, 54),
      },
    };
  }
  return byFormat;
}

/** 기둥 2(경쟁 허브 v2 data/youtube/competitor-hub-v2/) 요약 + 7영역 알짜 추출. */
export function summarizePillar2Hub(ledger, items = [], limit = 8) {
  const entries = ledger?.entries && typeof ledger.entries === 'object' ? ledger.entries : {};
  const analyzedIds = Object.entries(entries).filter(([, e]) => e?.status === 'analyzed').map(([id]) => id);
  const excludedCount = Object.values(entries).filter((e) => String(e?.status || '').startsWith('excluded')).length;
  if (!analyzedIds.length && !items.length) return null;
  const analyzedItems = [...items]
    .filter((it) => it?.videoId && entries[it.videoId]?.status === 'analyzed')
    .filter((it) => !isNonEducationalClip({title: it.title || '', channelTitle: it.channelTitle || ''}).excluded)
    .sort((a, b) => (Number(b?.ratio?.outlierRatio) || 0) - (Number(a?.ratio?.outlierRatio) || 0) || (Number(b?.stats?.viewCount) || 0) - (Number(a?.stats?.viewCount) || 0));
  const sorted = analyzedItems.slice(0, limit).map((it) => ({
    videoId: it.videoId,
    format: it.format || '',
    title: it.title || it.videoId,
    channelTitle: it.channelTitle || '채널 미상',
    outlierRatio: it.ratio?.outlierRatio ?? null,
    viewCount: it.stats?.viewCount ?? null,
    titleHook: it.analysis?.packaging?.titleHook?.pattern || '',
  }));

  const hashtags = [];
  const painAndQuestions = [];
  const seenPain = new Set();
  const rebuttalsAndExceptions = [];
  const rawVocabulary = [];
  const seenVocab = new Set();
  const narrationGems = [];
  const REBUTTAL_RE = /반론|반박|반증|예외|과장|동의하기 힘|비판|아니다|않는다|exaggerated|No /i;

  for (const it of analyzedItems) {
    const pkg = it.analysis?.packaging;
    for (const t of pkg?.descriptionPattern?.tags || []) {
      const cleanTag = String(t || '').trim();
      if (cleanTag && !hashtags.includes(cleanTag) && hashtags.length < 10) hashtags.push(cleanTag);
    }
    const c = it.analysis?.comments;
    for (const p of c?.painPoints || []) {
      const label = String(p?.pain || '').trim();
      if (label && !seenPain.has(label) && painAndQuestions.length < 6) {
        seenPain.add(label);
        painAndQuestions.push({kind: '막힘', text: label, quote: p?.quote || ''});
      }
    }
    for (const q of c?.unanswered || []) {
      const label = String(q?.question || '').trim();
      if (label && !seenPain.has(label) && painAndQuestions.length < 6) {
        seenPain.add(label);
        painAndQuestions.push({kind: '질문', text: label, quote: q?.quote || ''});
      }
    }
    for (const lk of c?.sceneToCommentLinks || []) {
      if (rebuttalsAndExceptions.length >= 5) break;
      const hay = `${lk?.reaction || ''} ${lk?.quote || ''}`;
      if (HUB_OFFTOPIC_NOISE_RE.test(hay)) continue;
      if (REBUTTAL_RE.test(hay)) {
        rebuttalsAndExceptions.push({cause: lk?.cause || '', reaction: lk?.reaction || '', quote: lk?.quote || ''});
      }
    }
    for (const v of c?.rawVocabulary || []) {
      const w = String(v?.word || '').trim();
      if (w && !seenVocab.has(w) && rawVocabulary.length < 10) {
        seenVocab.add(w);
        rawVocabulary.push(w);
      }
    }
    const nar = it.analysis?.narration;
    if (nar && narrationGems.length < 4) {
      const parts = [nar.evidenceOrAnalogy?.what, nar.patternBreaks?.[0]?.what, nar.openLoops?.[0]?.what]
        .filter((p) => p && !HUB_OFFTOPIC_NOISE_RE.test(String(p)) && !META_TRUNCATION_NOISE_RE.test(String(p)));
      if (parts.length) narrationGems.push({title: it.title || it.videoId, summary: parts.slice(0, 2).join(' / ')});
    }
  }

  const toContrastItem = (it) => ({
    videoId: it.videoId,
    format: it.format || '',
    title: it.title || it.videoId,
    channelTitle: it.channelTitle || '채널 미상',
    outlierRatio: it.ratio?.outlierRatio ?? null,
    titleHook: it.analysis?.packaging?.titleHook?.pattern || '',
    narrationHint: it.analysis?.narration?.evidenceOrAnalogy?.what || '',
    commentHint: it.analysis?.comments?.painPoints?.[0]?.pain || '',
  });
  const HIGH_CONTRAST_PER_FORMAT = 3; // allow-literal: 형식별 고배수 대조 상위 상한
  const highCandidates = analyzedItems
    .filter((it) => it?.ratio?.outlierRatio != null && Number(it.ratio.outlierRatio) >= 3)
    .sort((a, b) => Number(b.ratio.outlierRatio) - Number(a.ratio.outlierRatio));
  const highPicked = [
    ...highCandidates.filter((it) => it?.format === '롱폼').slice(0, HIGH_CONTRAST_PER_FORMAT),
    ...highCandidates.filter((it) => it?.format === '쇼츠').slice(0, HIGH_CONTRAST_PER_FORMAT),
    ...highCandidates.filter((it) => it?.format !== '롱폼' && it?.format !== '쇼츠').slice(0, HIGH_CONTRAST_PER_FORMAT),
  ].sort((a, b) => Number(b.ratio.outlierRatio) - Number(a.ratio.outlierRatio));
  const ratioContrast = {
    high: highPicked.map(toContrastItem),
    low: analyzedItems.filter((it) => it?.ratio?.outlierRatio != null && Number(it.ratio.outlierRatio) < 3).sort((a, b) => Number(a.ratio.outlierRatio) - Number(b.ratio.outlierRatio)).slice(0, 3).map(toContrastItem),
  };

  const fourStage = summarizePillar2FourStage(analyzedItems);

  return {
    updatedAt: ledger?.updatedAt || null,
    analyzedCount: analyzedIds.length,
    excludedCount,
    topItems: sorted,
    ratioContrast,
    fourStage,
    hashtags,
    painAndQuestions,
    rebuttalsAndExceptions,
    rawVocabulary,
    narrationGems,
  };
}

export function renderPillar2FourStage(fourStage) {
  if (!fourStage || typeof fourStage !== 'object') return [];
  const out = [
    '### 4단계 원리 대조 (발견 → 클릭 → 시청시간 · 롱폼/쇼츠 분리 · 복사 금지)',
    '',
    '고정 공식·단어 수 강제 금지. 고배수 상위군과 일반·중저배수(1~2배) 대조군의 차이 원리만 꺼내 우리 소재로 변형한다.',
    '',
  ];
  let rendered = 0;
  for (const fmt of ['롱폼', '쇼츠']) {
    const f = fourStage[fmt];
    if (!f || !f.validCount) continue;
    rendered += 1;
    const baseNote = f.baselineCount
      ? `일반·중저배수 대조 ${f.baselineCount}편${f.under1Count === 0 ? ' (1배 미만 0편)' : ` (1배 미만 ${f.under1Count}편)`}`
      : '일반·저배수 대조군 없음';
    out.push(`**${fmt} (유효 ${f.validCount}편 · 고배수 ${f.highTierLabel} ${f.highCount}편 vs ${baseNote})**`);
    if (f.discover?.length) {
      out.push(`- 1단계 발견(반응 고민): ${f.discover.map((d) => d.text).join(' / ')}`);
    }
    if (f.clickHigh?.length) {
      const basePart = f.clickBaseline?.length ? ` | 대조(1~2배): ${f.clickBaseline.map((b) => b.text).join(' / ')}` : '';
      out.push(`- 2단계 클릭(제목 약속): ${f.clickHigh.map((h) => `${h.text}(${h.ratio}배)`).join(' / ')}${basePart}`);
    }
    const wt = f.watchTime || {};
    if (wt.openingHooks?.length) {
      const baseHookPart = wt.baselineHooks?.length ? ` | 대조(1~2배): ${wt.baselineHooks.map((b) => b.text).join(' / ')}` : '';
      out.push(`- 3단계 시청시간·초반 훅: ${wt.openingHooks.map((h) => h.text).join(' / ')}${baseHookPart}`);
    }
    const midParts = [
      ...(wt.curiosityAndLoops || []).map((x) => `[루프] ${x.text}`),
      ...(wt.sectionTransitions || []).map((x) => `[전환] ${x.text}`),
    ];
    if (midParts.length) {
      const baseMidPart = wt.baselineTransitions?.length ? ` | 대조(1~2배): ${wt.baselineTransitions.map((b) => b.text).join(' / ')}` : '';
      out.push(`- 3단계 시청시간·전개/전환: ${midParts.slice(0, 3).join(' / ')}${baseMidPart}`);
    }
    if (wt.endingPayoffs?.length) {
      const baseEndPart = wt.baselinePayoffs?.length ? ` | 대조(1~2배): ${wt.baselinePayoffs.map((b) => b.text).join(' / ')}` : '';
      out.push(`- 3단계 시청시간·결말 회수: ${wt.endingPayoffs.map((x) => x.text).join(' / ')}${baseEndPart}`);
    }
    out.push('');
  }
  return rendered ? out : [];
}

export function renderPillar2Hub(summary) {
  const out = ['## 14-B. 기둥 2 경쟁 허브 v2 (제목·훅·대본·댓글 통합 분석)', ''];
  if (!summary || !summary.analyzedCount) {
    return [...out, '기둥 2 경쟁 허브 수집 전(`data/youtube/competitor-hub-v2/`).', ''];
  }
  out.push(`수집 시각: ${day(summary.updatedAt)} · 유효 분석 ${summary.analyzedCount}편 (비교육 제외 ${summary.excludedCount}편).`, '');
  if (summary.topItems?.length) {
    out.push('| 배수 | 형식 | 조회수 | 채널 | 제목 |', '|---|---|---|---|---|');
    for (const r of summary.topItems) {
      const ratioStr = r.outlierRatio == null ? '측정 전' : `${r.outlierRatio}배`;
      const viewStr = r.viewCount == null ? '측정 전' : `${Number(r.viewCount).toLocaleString('ko-KR')}회`;
      out.push(`| ${ratioStr} | ${cell(r.format)} | ${viewStr} | ${cell(cut(r.channelTitle, 16))} | ${cell(cut(r.title, 42))} (\`${r.videoId}\`) |`);
    }
    out.push('');
  }
  out.push('### 고배수(3배↑) vs 저배수 대조', '');
  const rc = summary.ratioContrast || {high: [], low: []};
  if (rc.high?.length || rc.low?.length) {
    for (const h of rc.high || []) {
      out.push(`- **고배수 ${h.outlierRatio}배** 「${cut(h.title, 34)}」 — 훅: ${cut(h.titleHook || '측정 전', 45)} / 비유: ${cut(h.narrationHint || '측정 전', 45)}`);
    }
    if (rc.low?.length) {
      for (const l of rc.low) {
        out.push(`- **저배수 ${l.outlierRatio}배** 「${cut(l.title, 34)}」 — 훅: ${cut(l.titleHook || '측정 전', 45)} / 비유: ${cut(l.narrationHint || '측정 전', 45)}`);
      }
    } else {
      out.push('- **저배수 대조군**: 수집 대기 (새벽 1시 자동·조사탭 보충 시 3배 미만 대조 영상 자동 채움)');
    }
    out.push('');
  } else {
    out.push('배수 대조군 수집 대기.', '');
  }
  if (summary.hashtags?.length) out.push(`- **설명란 #태그**: ${summary.hashtags.join(' ')}`);
  if (summary.painAndQuestions?.length) {
    out.push(`- **실제 막힘·미해결 질문**: ${summary.painAndQuestions.map((p) => `[${p.kind}] ${cut(p.text, 55)}`).join(' / ')}`);
  }
  if (summary.rebuttalsAndExceptions?.length) {
    out.push(`- **장면↔댓글 반론·예외**: ${summary.rebuttalsAndExceptions.map((r) => `${cut(r.reaction, 65)}`).join(' / ')}`);
  }
  if (summary.rawVocabulary?.length) out.push(`- **시청자 날것 어휘**: ${summary.rawVocabulary.join(', ')}`);
  if (summary.narrationGems?.length) {
    out.push(`- **나레이션 전환·비유**: ${summary.narrationGems.map((g) => `${cut(g.title, 18)}(${cut(g.summary, 65)})`).join(' / ')}`);
  }
  if (summary.hashtags?.length || summary.painAndQuestions?.length || summary.rebuttalsAndExceptions?.length || summary.rawVocabulary?.length || summary.narrationGems?.length) {
    out.push('');
  }
  out.push(...renderPillar2FourStage(summary.fourStage));
  return out;
}

/** 12/03 결정문 10번: 기획 시작 시 맨 먼저 읽는 핵심 6덩어리 슬림 요약. */
export function renderSlimPlanningSummary(input) {
  const {pillar1Keywords, pillar2Hub, baselines, communityPosts, koreanTrends, recentTopics, narrationFixPairs = [], ownerPlanningNotes = [], autoPicks = null, generatedAt} = input;
  const out = ['## 0. 기획 출발 요약 — 핵심 6덩어리 (12/03 슬림 본)', ''];

  // 0) 대표님 기획 리스트 우선순위·메모 (있을 때만 맨 위에 바로 노출)
  if (Array.isArray(ownerPlanningNotes) && ownerPlanningNotes.length) {
    const noteLine = ownerPlanningNotes.slice(0, 5).map((n) => {
      const badge = n.priorityLabel ? `[${n.priorityLabel}] ` : '';
      const memoPart = n.memo ? ` — ${cut(n.memo, 60)}` : '';
      return `${badge}${n.channelLabel} 「${cut(n.title, 28)}」${memoPart}`;
    }).join(' / ');
    out.push(`0. **대표님 기획 리스트 우선순위·메모**: ${noteLine}`);
  }

  // 0-2) 오늘의 AI 추천 후보 (auto-picks.json 중 유튜브 후보)
  const ytPicks = (Array.isArray(autoPicks?.picks) ? autoPicks.picks : [])
    .filter((p) => String(p?.channel || '').startsWith('youtube'));
  if (ytPicks.length) {
    const pickLine = ytPicks.slice(0, 3).map((p) => { // allow-literal: 요약 상단 추천 후보 상한
      const label = p.channelLabel ? `${p.channelLabel} ` : '';
      const timing = p.recommendedTiming ? ` (${p.recommendedTiming})` : '';
      const why = p.reason ? ` — ${cut(p.reason, 80)}` : '';
      return `${label}「${cut(p.title || p.topic || '', 32)}」${timing}${why}`;
    }).join(' / ');
    // 12/15 교차 검사 지적 3: 새벽 루프가 이 문서를 추천 후보보다 먼저 써서 늘 전날 후보다 → "오늘의" 대신 후보 날짜를 적는다.
    out.push(`0-2. **AI 추천 후보(${input.autoPicks?.dateKst || '날짜 기록 없음'} 기준 · auto-picks.json)**: ${pickLine}`);
  }

  // 1) 기둥 1 키워드·롱테일
  if (pillar1Keywords?.seeds?.length) {
    const ytSeeds = pillar1Keywords.seeds.filter((s) => !s.tag || s.tag === '유튜브');
    const chosenSeeds = (ytSeeds.length ? ytSeeds : pillar1Keywords.seeds).slice(0, 6); // allow-literal: 요약 상단 키워드 시드 상한
    const seedLine = chosenSeeds.map((s) => `${s.seed}(${s.topRelated.slice(0, 3).map((k) => `${k.keyword} ${Number(k.total).toLocaleString('ko-KR')}`).join(', ')})`).join(' · ');
    out.push(`1. **뽑힌 키워드 · 롱테일(기둥 1)**: ${seedLine}`);
  } else {
    out.push('1. **뽑힌 키워드 · 롱테일(기둥 1)**: 수집 전');
  }

  // 2) 기둥 2 경쟁 허브 핵심 대조 + 7영역 알짜
  if (pillar2Hub?.analyzedCount) {
    const rc = pillar2Hub.ratioContrast || {high: [], low: []};
    const topStr = (pillar2Hub.topItems || []).slice(0, 3).map((it) => `「${cut(it.title, 26)}」(${it.outlierRatio != null ? `${it.outlierRatio}배` : '배수 전'})`).join(' · ');
    const contrastNote = `고배수 ${rc.high?.length || 0}편 vs 저배수 ${rc.low?.length || 0}편`;
    out.push(`2. **경쟁 허브 핵심 대조(기둥 2 · ${pillar2Hub.analyzedCount}편 · ${contrastNote})**: ${topStr || '집계 중'}`);
    if (pillar2Hub.hashtags?.length) out.push(`   - **#태그**: ${pillar2Hub.hashtags.slice(0, 6).join(' ')}`);
    if (pillar2Hub.painAndQuestions?.length) out.push(`   - **구체 막힘·질문**: ${pillar2Hub.painAndQuestions.slice(0, 4).map((p) => cut(p.text, 50)).join(' / ')}`);
    if (pillar2Hub.rebuttalsAndExceptions?.length) out.push(`   - **반론·예외 메모**: ${pillar2Hub.rebuttalsAndExceptions.slice(0, 3).map((r) => cut(r.reaction, 55)).join(' / ')}`);
    if (pillar2Hub.rawVocabulary?.length) out.push(`   - **날것 어휘**: ${pillar2Hub.rawVocabulary.slice(0, 8).join(', ')}`);
    if (pillar2Hub.narrationGems?.length) out.push(`   - **나레이션 비유·전환**: ${pillar2Hub.narrationGems.slice(0, 2).map((g) => cut(g.summary, 65)).join(' / ')}`);
  } else {
    out.push('2. **경쟁 허브 핵심 대조(기둥 2)**: 수집 전');
  }

  // 3) 우리 채널 7일 성적 · 90일 기준선 + 커뮤니티 반응(있을 때만)
  const shV = baselines?.formats?.SHORTS?.metrics?.views7d;
  const lgV = baselines?.formats?.LONGFORM?.metrics?.views7d;
  const shText = shV?.champion ? `쇼츠 최고 ${Number(shV.champion.value).toLocaleString('ko-KR')}회${shV.recent90dChampion && shV.recent90dChampion.videoId !== shV.champion.videoId ? `(90일 최고 ${Number(shV.recent90dChampion.value).toLocaleString('ko-KR')}회)` : ''}` : '쇼츠 측정 전';
  const lgText = lgV?.champion ? `롱폼 최고 ${Number(lgV.champion.value).toLocaleString('ko-KR')}회${lgV.recent90dChampion && lgV.recent90dChampion.videoId !== lgV.champion.videoId ? `(90일 최고 ${Number(lgV.recent90dChampion.value).toLocaleString('ko-KR')}회)` : ''}` : '롱폼 측정 전';
  const commLines = renderCommunitySignals(communityPosts);
  const commNote = commLines.length ? ` · 커뮤니티 반응 ${commLines.filter((l) => l.startsWith('- ')).length}건` : '';
  out.push(`3. **우리 7일 성적 · 90일 기준선**: ${shText} · ${lgText}${commNote}`);

  // 4) 1~2주 트렌드 양념 (유효할 때만)
  const nowMs = generatedAt ? Date.parse(generatedAt) : Date.now();
  const trendMs = Date.parse(koreanTrends?.collectedAt || '');
  if (koreanTrends && Number.isFinite(trendMs) && nowMs - trendMs <= 14 * DAY_MS) {
    out.push(`4. **1~2주 트렌드 양념**: ${day(koreanTrends.collectedAt)} 기준 유효 (13절 참고)`);
  }

  // 5) 최근 15편 기출 중복 경고
  const repWords = (recentTopics?.repeatedWords || []).slice(0, 8).map((w) => `\`${w.word}\`(${w.hits.length}편)`).join(', ');
  out.push(`5. **최근 15편 기출 중복 경고**: ${repWords || '겹침 단어 없음'}`);

  // 6) 대표님 직접 고친 말 짝 (3~5줄)
  if (narrationFixPairs?.length) {
    out.push('6. **대표님 직접 고친 말 짝 (최근 5줄)**:');
    for (const p of narrationFixPairs.slice(0, 5)) {
      out.push(`   - "${cut(p.beforeSentence || p.before, 35)}" → **"${cut(p.afterSentence || p.after, 35)}"**`);
    }
  } else {
    out.push('6. **대표님 직접 고친 말 짝**: 기록 전');
  }
  out.push('');
  return out;
}

/** 커뮤니티 반응 신호(반응 기록이 0건이면 섹션 자체를 숨긴다). */
export function renderCommunitySignals(communityPosts) {
  const posts = Array.isArray(communityPosts?.posts) ? communityPosts.posts : [];
  const withReactions = posts.filter((p) => {
    const r = p?.reactions || p?.metrics || p?.votes;
    if (!r) return false;
    if (typeof r === 'number') return r > 0;
    if (typeof r === 'object') return Object.values(r).some((v) => Number(v) > 0);
    return false;
  });
  if (!withReactions.length) return [];
  const out = ['## 23. 커뮤니티 반응 신호', ''];
  for (const p of withReactions.slice(0, 6)) {
    out.push(`- **${cut(p.content || p.id, 60)}** (${p.format || 'post'})`);
  }
  out.push('');
  return out;
}

/** 키워드 수요·포화도 및 미분석 추적 채널(data/youtube/market-demand.json) 요약. */
export function summarizeMarketDemand(store, limit = 10) {
  if (!store || typeof store !== 'object') return null;
  const byKeyword = (Array.isArray(store.byKeyword) ? store.byKeyword : [])
    .filter((k) => k && k.keyword && k.opportunityScore != null && Number.isFinite(Number(k.opportunityScore)))
    .sort((a, b) => (Number(b.opportunityScore) - Number(a.opportunityScore)) || ((Number(b.marketDemandScore) || 0) - (Number(a.marketDemandScore) || 0)))
    .slice(0, limit)
    .map((k) => ({
      keyword: k.keyword,
      opportunityScore: Number(k.opportunityScore),
      marketDemandScore: k.marketDemandScore == null ? null : Number(k.marketDemandScore),
      totalResults: k.totalResults == null ? null : Number(k.totalResults),
      videoCount: k.videoCount == null ? null : Number(k.videoCount),
      analyzedAt: k.analyzedAt || null,
    }));
  const unanalyzedTracked = (Array.isArray(store.trackedChannels) ? store.trackedChannels : [])
    .filter((c) => c && !c.analyzedAt && c.status !== 'blocked' && c.status !== 'graduated')
    .map((c) => ({
      channelId: c.channelId,
      channelTitle: c.channelTitle || c.channelId,
      subscriberCount: c.subscriberCount == null ? null : Number(c.subscriberCount),
    }));
  return {
    generatedAt: store.generatedAt || null,
    keywordCount: Array.isArray(store.byKeyword) ? store.byKeyword.length : 0,
    byKeyword,
    unanalyzedTracked,
  };
}

export function renderMarketDemand(summary) {
  const out = ['## 15. 키워드 수요와 포화도 (market-demand.json)', ''];
  if (!summary || (!summary.byKeyword?.length && !summary.unanalyzedTracked?.length)) {
    return [...out, '키워드 시장 수요 수집 전. 옛 수집기는 12/03 정비로 없어졌다 — 경쟁 영상은 14-B절 기둥 2 허브(`npm run pillar2`)를 본다.', ''];
  }
  const fmtNum = (n) => (n == null ? '측정 전' : Number(n).toLocaleString('ko-KR'));
  out.push(`분석 키워드 ${summary.keywordCount}개 중 기회점수(\`opportunityScore = 수요 ÷ log10(포화도+10)\`) 상위 ${summary.byKeyword.length}개. 포화도(\`totalResults\`)가 낮으면서 수요가 높은 키워드가 빈틈 후보다.`, '');
  if (summary.byKeyword.length) {
    out.push('| 키워드 | 기회점수 | 수요점수 | 검색 결과 수(포화도) | 분석 영상 | 분석일 |', '|---|---|---|---|---|---|');
    for (const k of summary.byKeyword) {
      out.push(`| ${cell(cut(k.keyword, 30))} | ${k.opportunityScore} | ${show(k.marketDemandScore)} | ${fmtNum(k.totalResults)} | ${show(k.videoCount, '편')} | ${day(k.analyzedAt)} |`);
    }
    out.push('');
  }
  if (summary.unanalyzedTracked?.length) {
    const names = summary.unanalyzedTracked.map((c) => `${c.channelTitle}(구독 ${fmtNum(c.subscriberCount)}명)`).join(', ');
    out.push(`- 미분석 추적 채널 ${summary.unanalyzedTracked.length}곳(옛 수집기는 없어짐 — \`npm run pillar2 -- --keyword=<검색어>\`로 허브에 채운다): ${names}`, '');
  }
  return out;
}

/** output/insights/*.md에서 시청자 날것 어휘 & 호평 설명 논리를 뽑는다(우리 채널 파일 제외). */
export function parseInsightVocabMarkdown(markdown = '', filename = '') {
  const text = String(markdown || '');
  if (!text || text.includes('★ 우리 채널')) return null;
  const channel = text.match(/\*\*채널명\*\*:\s*([^\r\n]+)/)?.[1]?.trim() || null;
  const viewsRaw = text.match(/\*\*조회수\*\*:\s*([\d,]+)회/)?.[1]?.replace(/,/g, '');
  const views = viewsRaw ? Number(viewsRaw) : null;
  const title = text.match(/^#\s+[^\r\n]*?:\s*([^\r\n]+)/m)?.[1]?.trim() || filename;
  const vocabBlock = text.split(/##\s+[^\r\n]*시청자의 생생한 어휘[^\r\n]*\r?\n/)[1]?.split(/\r?\n##\s+/)[0] || '';
  const vocab = [...vocabBlock.matchAll(/`([^`]+)`/g)].map((m) => m[1].trim()).filter(Boolean);
  const workedBlock = text.split(/##\s+[^\r\n]*호평받은 설명 논리[^\r\n]*\r?\n/)[1]?.split(/\r?\n##\s+/)[0] || '';
  const workedFirst = workedBlock.split(/\r?\n/).map((l) => l.match(/^\s*-\s+(.+)$/)?.[1]?.trim()).find(Boolean) || null;
  if (!vocab.length && !workedFirst) return null;
  return {title, channel, views, vocab: vocab.slice(0, 6), worked: workedFirst};
}

export function extractInsightsVocab(insightsDir, limit = 10) {
  if (!insightsDir || !existsSync(insightsDir)) return [];
  return readdirSync(insightsDir)
    .filter((f) => f.endsWith('.md'))
    .map((f) => parseInsightVocabMarkdown(readFileSync(join(insightsDir, f), 'utf8'), f))
    .filter(Boolean)
    .sort((a, b) => (b.views ?? -1) - (a.views ?? -1))
    .slice(0, limit);
}

export function renderInsightsVocab(entries = []) {
  const out = ['## 16. 시청자 날것 어휘 & 통한 설명 (output/insights/*.md)', ''];
  if (!entries?.length) return [...out, '시청자 댓글 어휘 리포트 없음(`output/insights/`).', ''];
  out.push('경쟁 폭발 영상의 실제 시청자 댓글에서 뽑은 날것 표현과 호평받은 설명 논리(조회수 큰 순). 피치·제목·훅에서 교과서 말 대신 시청자 언어를 보존할 때 쓴다.', '');
  for (const e of entries) {
    const viewText = e.views == null ? '조회 미상' : `${Number(e.views).toLocaleString('ko-KR')}회`;
    out.push(`- **${cut(e.title, 42)}** (${e.channel || '채널 미상'} · ${viewText})`);
    if (e.vocab?.length) out.push(`  - 날것 어휘: ${e.vocab.map((v) => `\`${v}\``).join(', ')}`);
    if (e.worked) out.push(`  - 통한 설명: ${cut(e.worked, 140)}`);
  }
  out.push('');
  return out;
}

/** Kill-First 피치 채택·폐기 이력(data/youtube/pitch-log.json) 표시. */
export function renderPitchLog(summary) {
  const out = ['## 17. Kill-First 피치 기록 (채택 · 폐기 이력, pitch-log.json)', ''];
  if (!summary || !summary.total) {
    return [...out, '기록 전 — 비교 시트 착수 전 AI 자체 피치(후보 채택·폐기와 이유)를 `data/youtube/pitch-log.json`에 남긴다.', ''];
  }
  out.push(`누적 ${summary.total}건 (채택 ${summary.adoptedCount}건 · 폐기 ${summary.killedCount}건). 폐기 이유는 같은 평균값 기획을 되풀이하지 않기 위한 학습 기록이다.`, '');
  if (summary.recentKilled?.length) {
    out.push('**최근 폐기한 기획**', '');
    for (const p of summary.recentKilled) {
      out.push(`- [${day(p.date)} · ${p.format}] **${cut(p.topic, 45)}** — 폐기 이유: ${cut(p.reason, 100)}`);
    }
    out.push('');
  }
  if (summary.recentAdopted?.length) {
    out.push('**최근 채택한 피치**', '');
    for (const p of summary.recentAdopted) {
      const bridge = p.audienceBridge ? ` · 연결 고리: ${cut(p.audienceBridge, 45)}` : '';
      const premise = p.seriesPremise ? ` · 시리즈 축: ${cut(p.seriesPremise, 35)}` : '';
      out.push(`- [${day(p.date)} · ${p.format}] **${cut(p.topic, 45)}**${bridge}${premise}`);
    }
    out.push('');
  }
  return out;
}

/** 경쟁 말투 참고 수치(data/youtube/speech-patterns.json): 롱폼·쇼츠를 철저히 분리해 비차단 참고(가설)로만 제공한다. */
export function renderSpeechPatterns(patterns) {
  const out = ['## 18. 경쟁 말투 참고 수치 (롱폼 · 쇼츠 분리, 가설, speech-patterns.json)', ''];
  if (!patterns) return [...out, '경쟁 말투 통계 없음(`data/youtube/speech-patterns.json`).', ''];
  out.push('쇼츠(짧은 박자)와 롱폼(긴 호흡)은 말의 리듬이 달라 **서로 섞지 않고 같은 형식끼리만 참고**한다. 강제 규칙이 아니라 제안(가설)이며, 표본 3편 미만 형식은 기준을 억지로 낮추지 않고 비교를 보류한다.', '');
  const MIN_COMPARE = 3; // allow-literal: check-narration-naturalness.mjs COMPARE.MIN_VIDEOS와 동일
  const fmtGroup = (label, g) => {
    const n = g?.videoCount ?? 0;
    if (n < MIN_COMPARE || !g?.rates) {
      return `- **${label}**: 품질 통과 ${n}편 (최소 ${MIN_COMPARE}편 미만 — 표본 부족으로 비교 보류, 합격 기준은 낮추지 않음)`;
    }
    const r = g.rates;
    const topEndings = Object.entries(r.endingsPct || {})
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([k, v]) => `${k} ${v}%`)
      .join(' · ');
    const paceText = g.hangulPerSecMedian != null ? ` · 초당 한글 ${g.hangulPerSecMedian}자(중앙값)` : '';
    const lines = [
      `- **${label}** (${n}편 · 문장 ${r.sentences}개${g.lowSample ? ' · 표본 작음' : ''}, 가설): 평균 문장 길이 ${r.meanLength}자${paceText} · 질문 ${r.questionPct}% · 말버릇/접속어 ${r.fillersTotalPer100}/100문장 · 사전풀이 ${r.dictFramePct}% · 상위 끝맺음(${topEndings})`,
    ];
    const exemplars = Array.isArray(g.exemplars) ? g.exemplars.slice(0, 4) : [];
    if (exemplars.length) {
      lines.push(`  - *실제 인기 ${label} 말 덩어리 참고 (${exemplars.length}개 채널 — 호흡만 흡수, 말버릇 복사 금지)*:`);
      for (const ex of exemplars) {
        const sample = (ex.excerpts || [])[0];
        if (sample) lines.push(`    - [${ex.channelTitle || ex.videoId} · \`${ex.videoId}\`] "${sample}"`);
      }
    }
    return lines.join('\n');
  };
  out.push(fmtGroup('롱폼', patterns.long));
  out.push(fmtGroup('쇼츠', patterns.short));
  out.push('');
  return out;
}

/** 대표님 1:1 발음 과외방 학습 기록(data/youtube/creator-study/*.json) 및 직접 고친 말 짝(narration-fix-pairs.json): 순수 개인 학습·수정에서 나온 알짜만 참고(강제 아님). */
export function renderCreatorStudy(summary, fixPairs = []) {
  const pairs = Array.isArray(fixPairs) ? fixPairs : [];
  const out = ['## 19. 대표님 1:1 과외방 학습 기록 (슬로건 참고용 · 강제 아님)', ''];
  if ((!summary || (!summary.fuzzyWords?.length && !summary.curiousQuestions?.length && !summary.openQuestions?.length && !summary.recentEdits?.length)) && !pairs.length) {
    return [...out, '아직 대표님이 과외방에 남긴 질문·헷갈림·수정 기록이 없습니다(참고: `knowledge/creator-voice-card.md`).', ''];
  }
  out.push('기존 제작·승인 흐름과 분리된 개인 학습 기록이다. 매 편 기계적으로 다 넣지 않고, 3060 시청자 이해와 재미를 높이는 알짜만 골라 대본·고정 댓글·다음 편 소재에 녹인다(함께 참고: `knowledge/creator-voice-card.md`).', '');
  if (pairs.length) {
    out.push('**대표님이 직접 고친 말 짝 (고치기 전 → 고친 뒤 · 어색한 낱말 교체 참고, 전체 호흡·전개는 말하기 결 카드 5절 진행자 스타일 우선)**', '');
    for (const p of pairs) {
      const loc = `${p.sheetId || '시트'}${p.cutIndex != null ? ` · ${Number(p.cutIndex) + 1}번 장면` : ''}`;
      out.push(`- [${loc}] “${cut(p.beforeSentence || p.before || '', 70)}” → **“${cut(p.afterSentence || p.after || '', 70)}”**`);
    }
    out.push('');
  }
  if (summary?.fuzzyWords?.length) {
    out.push('**대표님이 “아직 헷갈려요”로 남긴 핵심 단어**', '');
    for (const w of summary.fuzzyWords) {
      out.push(`- [${w.sheetId}] **${w.word}**${w.note ? ` — 체감: ${cut(w.note, 80)}` : ''}`);
    }
    out.push('');
  }
  if (summary?.curiousQuestions?.length) {
    out.push('**대표님이 “나도 궁금해”로 고른 시청자 질문 (다음 편·고정 댓글 후보)**', '');
    for (const q of summary.curiousQuestions) {
      out.push(`- [${q.sheetId}] ${cut(q.q, 100)}${q.guess ? ` (대표님 생각: ${cut(q.guess, 60)})` : ''}`);
    }
    out.push('');
  }
  if (summary?.openQuestions?.length) {
    out.push('**대표님이 직접 남긴 미해결 질문**', '');
    for (const q of summary.openQuestions) {
      out.push(`- [${q.sheetId}] ${cut(q.question, 110)}${q.hasAnswer ? ' (설명 있음)' : ' (선생님 답변 대기)'}`);
    }
    out.push('');
  }
  if (summary?.recentEdits?.length) {
    out.push('**대표님이 직접 고친 문장 표현 (말투 참고)**', '');
    for (const e of summary.recentEdits) {
      out.push(`- [${e.sheetId} · ${e.cutIndex + 1}번 장면] “${cut(e.text, 90)}”`);
    }
    out.push('');
  }
  return out;
}

/**
 * 썸네일·제목 사례집(38건)을 형식별(롱폼/쇼츠) 핵심 원리·같은 채널 대조군으로 압축해
 * 슬림 기획 출발 문서 본문에 바로 연결한다(2026-12-10 · 문구 규칙 동결 준수, 데이터 연결만).
 */
export function summarizePackagingCasesSlim(lib = {cases: []}, sheets = [], {perFormat = 3} = {}) {
  const active = (lib?.cases || []).filter((c) => c && c.status === 'active');
  if (!active.length) return null;
  const recentIds = recentlyUsedCaseIds(sheets, 3);
  const rank = (a, b) => {
    const ua = (!(a.usedIn?.length > 0) && !recentIds.has(a.id)) ? 0 : 1;
    const ub = (!(b.usedIn?.length > 0) && !recentIds.has(b.id)) ? 0 : 1;
    if (ua !== ub) return ua - ub;
    const ca = a.contrast ? 0 : 1;
    const cb = b.contrast ? 0 : 1;
    if (ca !== cb) return ca - cb;
    return (Number(b.numbers?.xMedian) || 0) - (Number(a.numbers?.xMedian) || 0);
  };
  const pickByFmt = (isShorts) => active
    .filter((c) => (c.format === 'SHORTS') === isShorts)
    .sort(rank)
    .slice(0, perFormat)
    .map((c) => ({
      id: c.id,
      format: isShorts ? '쇼츠' : '롱폼',
      genre: String(c.genre || '기타').trim(),
      xMedian: c.numbers?.xMedian != null ? Number(c.numbers.xMedian) : null,
      unused: !(c.usedIn?.length > 0) && !recentIds.has(c.id),
      hasContrast: Boolean(c.contrast),
      synergy: String(c.analysis?.synergy || c.transfer || c.title || '').replace(/\s+/g, ' ').trim(),
      contrastNote: String(c.creditWhy || c.contrast?.why || '').replace(/\s+/g, ' ').trim(),
    }));
  const longform = pickByFmt(false);
  const shorts = pickByFmt(true);
  return {
    total: active.length,
    longformCount: active.filter((c) => c.format !== 'SHORTS').length,
    shortsCount: active.filter((c) => c.format === 'SHORTS').length,
    withContrastCount: active.filter((c) => Boolean(c.contrast)).length,
    unusedCount: active.filter((c) => !(c.usedIn?.length > 0) && !recentIds.has(c.id)).length,
    longform,
    shorts,
  };
}

export function renderPackagingCasesSlim(summary) {
  if (!summary || !summary.total) return [];
  const out = [
    '### 2단계 클릭 보강 · 이웃 썸네일 사례집 핵심 대조 (형식별 상위 3건)',
    '',
    `활성 **${summary.total}건**(롱폼 ${summary.longformCount} · 쇼츠 ${summary.shortsCount} · 같은 채널 대조군 ${summary.withContrastCount}건 · 미사용 ${summary.unusedCount}건). 겉모양 복사 금지 — 시각 대비·제목/썸네일 역할 분담 원리만 변형 적용(\`npm run packaging-cases -- --show <id>\`).`,
    '',
  ];
  for (const [label, list] of [['롱폼', summary.longform || []], ['쇼츠', summary.shorts || []]]) {
    if (!list.length) continue;
    for (const c of list) {
      const mult = c.xMedian != null ? ` · ${Number(c.xMedian.toFixed(1))}배` : '';
      const tag = c.unused ? '미사용' : '기사용';
      const contrastPart = c.contrastNote ? ` / 대조: ${cut(c.contrastNote, 58)}` : '';
      out.push(`- [${label} · ${c.genre}${mult} · ${tag}] \`case:${c.id}\` — ${cut(c.synergy, 72)}${contrastPart}`);
    }
  }
  out.push('');
  return out;
}

/** 20절: 썸네일·제목 사례집 현황 요약(미사용 우선, 최근 시트 사용 이력 투명 표시). */
export function summarizePackagingCases(lib = {cases: []}, sheets = []) {
  const active = (lib?.cases || []).filter((c) => c && c.status === 'active');
  const recentIds = recentlyUsedCaseIds(sheets, 3);
  const genreCounts = {};
  for (const c of active) {
    const g = String(c.genre || '기타').trim() || '기타';
    genreCounts[g] = (genreCounts[g] || 0) + 1;
  }
  const unused = active
    .filter((c) => !(c.usedIn?.length > 0) && !recentIds.has(c.id))
    .sort((a, b) => {
      const sa = a.format === 'SHORTS' ? 0 : 1;
      const sb = b.format === 'SHORTS' ? 0 : 1;
      if (sa !== sb) return sa - sb;
      const ea = /영어/.test(String(a.genre || '')) ? 1 : 0;
      const eb = /영어/.test(String(b.genre || '')) ? 1 : 0;
      if (ea !== eb) return ea - eb;
      return (Number(b.numbers?.xMedian) || 0) - (Number(a.numbers?.xMedian) || 0);
    })
    .slice(0, 8);
  const recentUsed = active.filter((c) => recentIds.has(c.id) || (c.usedIn?.length > 0));
  return {
    total: active.length,
    shortsCount: active.filter((c) => c.format === 'SHORTS').length,
    longformCount: active.filter((c) => c.format !== 'SHORTS').length,
    genreCounts,
    unused,
    recentUsed,
    recentIds: [...recentIds],
  };
}

export function renderPackagingCases(summary) {
  const out = ['## 20. 썸네일·제목 사례집 현황 (미사용 우선 · 최근 사용 투명 표시)', ''];
  if (!summary || !summary.total) {
    return [...out, '등록된 활성 사례 없음 (`npm run packaging-cases:collect` 또는 `npm run packaging-cases:from-reports`로 수집).', ''];
  }
  const genres = Object.entries(summary.genreCounts || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([g, n]) => `${g} ${n}`)
    .join(' · ');
  out.push(`활성 사례 **${summary.total}건**(쇼츠 ${summary.shortsCount} · 롱폼 ${summary.longformCount}${genres ? ` / ${genres}` : ''}). 전체 목록은 \`npm run packaging-cases\`, 원본·그림은 \`npm run packaging-cases -- --show <id>\`로 연다.`, '');
  if (summary.unused?.length) {
    out.push('**아직 한 번도 안 쓴 사례 (쇼츠·타 분야 우선)**', '');
    for (const c of summary.unused) {
      const mult = c.numbers?.xMedian != null ? ` · x${Number(c.numbers.xMedian.toFixed(1))}` : '';
      out.push(`- \`case:${c.id}\` [${c.format === 'SHORTS' ? '쇼츠' : '롱폼'} · ${c.genre}${mult}] ${cut(c.transfer || c.title, 90)}`);
    }
    out.push('');
  } else {
    out.push('미사용 사례가 없습니다 — `npm run packaging-cases:collect` 또는 `npm run packaging-cases:from-reports`로 보충하세요.', '');
  }
  if (summary.recentUsed?.length) {
    out.push('**이미 시트에 쓰인 사례 (참고용 · 최근 3편 내 중복은 경고)**', '');
    for (const c of summary.recentUsed.slice(0, 8)) {
      const eps = (c.usedIn || []).map((u) => u.episodeId).filter(Boolean);
      const recentMark = summary.recentIds?.includes(c.id) ? ' ★최근 3편' : '';
      out.push(`- \`case:${c.id}\` [${c.genre}]${recentMark} — ${eps.length ? `${eps.length}편(${eps.join(', ')})` : '시트 인용 있음'}`);
    }
    out.push('');
  }
  return out;
}

const GENERIC_TOPIC_STOPWORDS = new Set([
  '가지', '보면', '글자', '글자인데', '다섯', '세개', '네개', '일곱', '순간', '아예',
  '한글로', '한글', '영어발음', '영어', '단어', '소리', '이유', '진짜', '방법', '규칙',
  '구분', '뒤집히', '들리', '뜻이', '빠진다', '세기', '읽는데', '눈으로', '막히', '넘어',
  '아는', '같이', '심층', '해부', '머리', '하얘지', '물으면', '하는', '되는', '없는', '있는',
]);

/** 21절: 최근 다룬 소재와 핵심 영어·한국어 단어(중복 방지용). */
export function summarizeRecentTopics({historyEntries = [], catalogVideos = [], sheets = [], videoIdToSlug = {}, window = 15} = {}) {
  const byKey = new Map();
  const push = (rawKey, label, title, sortAt) => {
    if (!rawKey) return;
    const groupKey = episodeGroupKey(rawKey) || episodeGroupKey(label) || rawKey;
    const prev = byKey.get(groupKey);
    const cleanTitle = String(title || '').trim();
    const mergedText = prev ? `${prev.rawText} ${cleanTitle}` : cleanTitle;
    const bestSort = prev && prev.sortAt > String(sortAt || '') ? prev.sortAt : String(sortAt || '');
    const bestTitle = prev?.title?.length >= cleanTitle.length ? prev.title : cleanTitle;
    const bestLabel = prev?.label || label || rawKey;
    byKey.set(groupKey, {key: groupKey, label: bestLabel, title: bestTitle, rawText: mergedText, sortAt: bestSort});
  };
  for (const s of sheets || []) {
    const id = sheetIdOf(s);
    const tRow = (s?.rows || []).find((r) => r.key === 'title');
    const title = s?.topic || tRow?.ours?.titles?.[0] || '';
    push(id, id, title, s?.createdAt);
  }
  for (const h of historyEntries || []) {
    const slug = String(h?.episodeSlug || '').trim();
    push(slug, h?.episodeLabel || slug, h?.topic || h?.angleOrHook || '', h?.producedAt || h?.selectedAt);
  }
  for (const v of catalogVideos || []) {
    if (v?.privacyStatus === 'private' && !v?.scheduledPublishAt) continue;
    const mappedSlug = videoIdToSlug[v?.videoId] || v?.videoFolder;
    const rawKey = episodeGroupKey(mappedSlug) || v?.videoId;
    push(rawKey, v?.title ? cut(v.title, 20) : v?.videoId, v?.title || '', v?.scheduledPublishAt || v?.publishedAt);
  }
  const items = [...byKey.values()]
    .map((it) => ({...it, words: extractTopicKeywords(it.rawText).filter((w) => !GENERIC_TOPIC_STOPWORDS.has(w))}))
    .sort((a, b) => b.sortAt.localeCompare(a.sortAt))
    .slice(0, window);
  const wordMap = new Map();
  for (const it of items) {
    for (const w of it.words) {
      const arr = wordMap.get(w) || [];
      if (!arr.includes(it.label)) arr.push(it.label);
      wordMap.set(w, arr);
    }
  }
  const repeatedWords = [...wordMap.entries()]
    .filter(([, hits]) => hits.length >= 2)
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .map(([word, hits]) => ({word, hits}));
  return {items, repeatedWords};
}

export function renderRecentTopics(summary) {
  const out = ['## 21. 최근 다룬 소재·핵심 영어 단어 (한글·영어 중복 확인용)', ''];
  if (!summary || !summary.items?.length) {
    return [...out, '최근 소재 이력이 없습니다.', ''];
  }
  if (summary.repeatedWords?.length) {
    out.push(`**최근 ${summary.items.length}편 중 2회 이상 등장한 핵심 키워드**: ${summary.repeatedWords.map((r) => `\`${r.word}\`(${r.hits.length}편: ${r.hits.slice(0, 4).join(', ')})`).join(', ')}`, '');
  } else {
    out.push(`최근 ${summary.items.length}편 안에서 2회 이상 겹친 핵심 키워드는 없습니다.`, '');
  }
  for (const it of summary.items.slice(0, 10)) {
    const wText = it.words.length ? ` [키워드: ${it.words.slice(0, 6).join(', ')}]` : '';
    out.push(`- **${it.label}**: ${cut(it.title, 70)}${wText}`);
  }
  out.push('', '기획 방화벽: 후보 소재·영어 낱말이 정해지면 `npm run plan-check -- --topic="소재 한 줄" --words=낱말1,낱말2`로 최근 영상과의 겹침(영어 낱말이면 막힘)과 재료 신선도를 본다(일부러 다시 다루면 `--allow-repeat="이유"`).');
  out.push('');
  return out;
}

const readJson = (path, fallback) => {
  try { return JSON.parse(readFileSync(path, 'utf8').replace(/^﻿/, '')); } catch { return fallback; }
};
function readRetention(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => readJson(join(dir, f), null)).filter((j) => j && !j.empty);
}


export const nextEpisodeInputPath = (projectDir) => join(projectDir, 'data', 'youtube', 'next-episode-input.md');

export function buildFromProject(projectDir, now = new Date()) {
  const dataDir = join(projectDir, 'data', 'youtube');
  const catalog = readJson(join(dataDir, 'catalog.json'), {videos: []});
  const views7d = readJson(join(dataDir, 'views-7d.json'), {videos: {}}).videos || {};
  const reach = readJson(join(dataDir, 'video-reach-manual.json'), {videos: {}}).videos || {};
  const analytics = readJson(join(dataDir, 'analytics-latest.json'), {});
  const comments = readJson(join(dataDir, 'comments.json'), {commentsByVideo: {}});
  const audienceEntries = loadHubAudienceNeeds(projectDir);
  const patterns = readJson(join(dataDir, 'success-patterns.json'), {entries: []});
  const videos = catalog.videos || [];
  const performance = analytics.videoPerformance || [];
  const titles = Object.fromEntries(videos.map((v) => [v.videoId, v.title]));

  const videosDir = join(projectDir, 'videos');
  const reviews = pickReviewLessons((existsSync(videosDir) ? readdirSync(videosDir) : [])
    .filter((slug) => existsSync(join(videosDir, slug, 'REVIEW.md')))
    .map((slug) => ({slug, ...extractReviewLessons(readFileSync(join(videosDir, slug, 'REVIEW.md'), 'utf8'))})));
  const allViewerComments = Object.values(comments.commentsByVideo || {}).flat().filter((c) => c && !c.isChannelOwner).length;

  const allOutlierReports = loadHubItems(projectDir).map((item) => ({
    videoId: item.videoId,
    title: item.title,
    channelId: item.channelId,
    channelTitle: item.channelTitle,
    isShort: item.format === '쇼츠',
    outlierRatio: item.ratio?.outlierRatio ?? null,
    ratioMethod: item.ratio?.ratioMethod || 'peer-median-views-v2',
    ratioStatus: item.ratio?.ratioStatus || 'ok',
    source: item.sourceTag,
    analyzedAt: item.analyzedAt,
    meta: {
      title: item.title,
      channelTitle: item.channelTitle,
      durationSeconds: item.durationSec ?? null,
    },
    analysis: item.analysis || {},
  }));
  const loadedSheets = loadSheets();
  const casesLib = loadCases(join(dataDir, 'packaging-cases.json'));
  const historyEntries = readJson(join(dataDir, 'idea-board-history.json'), {entries: []}).entries || [];
  const fixPairs = readJson(join(dataDir, 'narration-fix-pairs.json'), {pairs: []}).pairs || [];
  const videoIdToSlug = {};
  const pkgRoot = join(projectDir, 'output', 'upload-packages');
  if (existsSync(pkgRoot)) {
    for (const d of readdirSync(pkgRoot, {withFileTypes: true})) {
      if (!d.isDirectory()) continue;
      for (const sf of ['status.json', 'shorts-status.json']) {
        const st = readJson(join(pkgRoot, d.name, sf), null);
        if (st?.videoId) videoIdToSlug[st.videoId] = d.name;
      }
    }
  }
  const caseByVideoId = new Map((casesLib.cases || []).filter((c) => c?.videoId && c?.id).map((c) => [c.videoId, c.id]));
  const range = analytics.range ? `${analytics.range.startDate}~${analytics.range.endDate}` : null;
  const afterPublishDone = readJson(join(dataDir, 'after-publish-done.json'), {});
  const shortsLinkTraffic = readJson(join(dataDir, 'shorts-link-traffic.json'), {videos: {}});
  const packages = readPackageVideoIds(projectDir);
  const pairMaps = buildPairMaps({dir: projectDir, packages, catalog: videos});
  return {
    generatedAt: now.toISOString(),
    ownerPlanningNotes: summarizePlanningNotesForNextInput(projectDir, {now}),
    freshness: {
      catalogSyncedAt: catalog.syncedAt || null,
      analyticsRange: range,
      audienceDnaUpdatedAt: null,
      audienceNeedsUpdatedAt: readJson(join(dataDir, 'competitor-hub-v2', 'audience-needs.json'), null)?.updatedAt || null,
    },
    comparisons: Object.fromEntries(['LONGFORM', 'SHORTS'].map((format) => [format, compareOurVideos({catalogVideos: videos, views7d, reach, performance, format, now})])),
    searchTerms: analytics.searchTerms || [],
    trafficSources: summarizeTrafficSources(analytics.trafficSources || []),
    viewerComments: recentViewerComments(comments.commentsByVideo || {}, titles, now),
    allViewerComments,
    audience: rankAudienceNeeds(audienceEntries),
    reviews,
    outcomes: loadEpisodeOutcomes(projectDir, now),
    successPatternCount: (patterns.entries || []).length,
    successPatterns: patterns.entries || [],
    autoPicks: readJson(join(projectDir, 'data', 'planning', 'auto-picks.json'), null),
    outlierReports: summarizeOutlierReports(allOutlierReports),
    outlierPool: summarizeOutlierPool(allOutlierReports, loadedSheets, {caseByVideoId}),
    baselines: readJson(join(dataDir, 'baselines.json'), null),
    variableGroups: groupResultsByVariable(loadedSheets),
    trendComparison: compareTrendVsNonTrend(loadedSheets),
    retention: readRetention(join(dataDir, 'retention')),
    studio: readJson(join(dataDir, 'studio-metrics.json'), null),
    audienceCountries: readJson(join(dataDir, 'audience-countries.json'), null),
    koreanTrends: readJson(join(dataDir, 'korean-trends.json'), null),
    trendClips: loadTrendClipMaterial(projectDir),
    pillar1Keywords: summarizePillar1Keywords(readJson(join(projectDir, 'data', 'keywords', 'pillar1-keywords.json'), null)),
    pillar2Hub: (() => {
      const ledger = readJson(join(dataDir, 'competitor-hub-v2', 'ledger.json'), null);
      const itemsDir = join(dataDir, 'competitor-hub-v2', 'items');
      const items = existsSync(itemsDir)
        ? readdirSync(itemsDir).filter((f) => f.endsWith('.json')).map((f) => readJson(join(itemsDir, f), null)).filter(Boolean)
        : [];
      return summarizePillar2Hub(ledger, items);
    })(),
    communityPosts: readJson(join(dataDir, 'community-posts.json'), null),
    marketDemand: null,
    insightsVocab: [],
    pitchLog: summarizePitchLog(readJson(join(dataDir, 'pitch-log.json'), null)),
    speechPatterns: null,
    creatorStudy: summarizeCreatorStudy(join(dataDir, 'creator-study')),
    narrationFixPairs: fixPairs.slice(-8).reverse(),
    packagingCases: summarizePackagingCases(casesLib, loadedSheets),
    packagingCasesSlim: summarizePackagingCasesSlim(casesLib, loadedSheets),
    recentTopics: summarizeRecentTopics({historyEntries, catalogVideos: videos, sheets: loadedSheets, videoIdToSlug}),
    episodeLedger: readJson(join(dataDir, 'episode-ledger.json'), null),
    designDrawer: loadDrawer(projectDir),
    keywordTriage: null,
    titles,
    pairMaps,
    relatedDone: afterPublishDone,
    packages,
    shortsLinkTraffic,
    transformSheets: loadedSheets.map((t) => ({sheetId: sheetIdOf(t), sourceVideoId: t.sourceVideoId, topic: t.topic, status: t.status, stage: sheetStage(t), resultsCount: (t.results || []).length, format: t.format, borrowedCount: (t.borrowed || []).length + (t.references || []).length, rejectedCount: (t.rejected || []).length, audienceBridge: t.audienceBridge || null, seriesPremise: t.seriesPremise || null})),
  };
}

/** 2차 정비 슬림 출력: 기획 출발 문서(data/youtube/next-episode-input.md)는 옛 22개 절 대신 핵심 5절만 쓴다. */
export function renderSlimNextEpisodeInput(input) {
  const {generatedAt, freshness = {}, searchTerms = [], trafficSources = null, reviews = [], outcomes = [], successPatternCount = 0, recentTopics = null} = input;
  const out = [
    '# 다음 기획 입력',
    '',
    `만든 때: ${generatedAt} · 만든 코드: \`scripts/next-episode-input.mjs\`(매일 루프가 자동 실행) · 손으로 고치지 않는다.`,
    `데이터 기준: 카탈로그 동기화 ${day(freshness.catalogSyncedAt)}, 분석 기간 ${freshness.analyticsRange || '측정 전'}.`,
    '',
    '기획(소재·제목·썸네일·대본)은 이 파일에서 출발한다. `BRIEF.md`의 "기획 근거" 칸에는 여기서 쓴 항목을 그대로 옮긴다. 표본이 작다고 적힌 칸은 결론이 아니라 가설이다.',
    '',
    ...renderSlimPlanningSummary(input),
    '## 1. 우리 채널 성적 · 기준선 · 검색 유입',
    '',
  ];
  const judged = outcomes.filter((o) => o.verdict !== 'pending');
  const counts = Object.entries(outcomes.reduce((acc, o) => ({...acc, [o.verdict]: (acc[o.verdict] || 0) + 1}), {}))
    .map(([k, n]) => `${VERDICT[k] || k} ${n}편`).join(', ');
  const patternCount = successPatternCount || (input.successPatterns?.length || 0);
  out.push(`판정 대상 ${outcomes.length}편: ${counts || '없음'}. 통한 요소 기록 ${patternCount}개.`);
  if (Array.isArray(input.successPatterns) && input.successPatterns.length) {
    for (const p of input.successPatterns.slice(0, 5)) { // allow-literal: 최근 성공 요소 요약 상한
      out.push(`- [${p.status || '가설'} · ${p.format || '-'} · ${p.episode || p.videoId || '-'}] ${cut(p.coreSuccessFactor || p.title || '', 70)} (7일 조회 ${show(p.views7d, '회')})`);
    }
  }
  const hasLedgerRows = Boolean(input.episodeLedger?.rows?.length);
  const dualLines = hasLedgerRows ? renderDualVerdictComparison(input.episodeLedger) : [];
  if (hasLedgerRows && dualLines.length) {
    out.push(...dualLines);
  } else if (judged.length) {
    out.push('', '| 편 | 공개일 | 7일 조회 | 판정 | 이유 |', '|---|---|---|---|---|');
    judged.sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt))).slice(0, 6)
      .forEach((o) => out.push(`| ${o.label} | ${day(o.publishedAt)} | ${show(o.views7d, '회')} | ${VERDICT[o.verdict] || o.verdict} | ${cell(o.reason || '')} |`));
  }
  if (hasLedgerRows) {
    out.push(...renderLedgerStageAndIngredientSummary(input.episodeLedger));
  }
  out.push('');
  out.push(...renderBaselines(input.baselines, input.variableGroups || []).slice(1));
  if (input.comparisons?.SHORTS?.top?.length || input.comparisons?.LONGFORM?.top?.length) {
    out.push('### 우리 영상 상·하위 3편 비교 (7일 조회 · 클릭률 · 시청 비율)', '');
    for (const [key, label] of [['LONGFORM', '롱폼'], ['SHORTS', '쇼츠']]) {
      const cmp = input.comparisons?.[key];
      if (!cmp?.top?.length) continue;
      out.push(`**${label}** (최근 ${cmp.count ?? '-'}편 중앙값 ${show(cmp.medianViews7d, '회')}${cmp.smallSample ? ' · 작은 표본 가설' : ''})`);
      const fmtRow = (tag, v) => {
        const ctrText = v.ctr == null ? '클릭률 측정 전' : `클릭률 ${v.ctr}%(노출 ${v.impressions ?? '?'})`;
        const avpText = v.averageViewPercentage == null ? '시청비율 측정 전' : `시청 ${v.averageViewPercentage}%`;
        return `- [${label} ${tag}] 「${cut(v.title, 28)}」(\`${v.videoId}\`): 7일 ${show(v.views7d, '회')} · ${ctrText} · ${avpText}`;
      };
      for (const v of cmp.top.slice(0, 3)) out.push(fmtRow('상위', v));
      for (const v of (cmp.bottom || []).slice(0, 3)) out.push(fmtRow('하위', v));
      out.push('');
    }
  }
  if (trafficSources?.items?.length) {
    out.push('### 채널 유입 경로', '', `분석 기간 ${freshness.analyticsRange || '측정 전'} 전체 유입 합계 **${trafficSources.totalViews.toLocaleString('ko-KR')}회** · 총 시청 ${trafficSources.totalMinutes.toLocaleString('ko-KR')}분.`, '', '| 유입 경로 | 조회수 | 비중 | 시청 시간 |', '|---|---|---|---|');
    trafficSources.items.slice(0, 6).forEach((t) => out.push(`| ${cell(t.label)} | ${t.views.toLocaleString('ko-KR')}회 | ${t.sharePct}% | ${t.minutes.toLocaleString('ko-KR')}분 |`));
    out.push('');
  }
  const {kept: learningTerms, droppedCount} = filterLearningSearchTerms(searchTerms);
  out.push('### 우리 채널 영어 학습 검색어', '');
  if (learningTerms.length) {
    out.push(`비학습 잡음 ${droppedCount}건 제외 후 영어·발음 학습 관련 검색어만 표시합니다.`, '', '| 검색어 | 조회 |', '|---|---|');
    learningTerms.slice(0, 8).forEach((s) => out.push(`| ${cell(s.insightTrafficSourceDetail)} | ${s.views}회 |`));
  } else {
    out.push(`영어 학습 관련 검색 유입 없음 (비학습 잡음 ${droppedCount}건 제외).`);
  }
  out.push('');
  if (input.retention?.some((x) => x?.drops?.length)) {
    out.push(...renderRetention(input.retention));
  }
  if (input.studio?.periods?.['4_weeks']?.total) {
    out.push(...renderStudioMetrics(input.studio, input.titles));
  }
  if (input.audienceCountries?.periods?.['28d']) {
    out.push(...renderAudienceCountries(input.audienceCountries));
  }
  if (input.viewerComments?.length) {
    const qs = input.viewerComments.filter((c) => c.question).length;
    out.push(`### 우리 채널 시청자 댓글 (최근 ${VIEWER_COMMENT_DAYS}일)`, '');
    out.push(`${input.viewerComments.length}개 중 질문 ${qs}개. 실제 댓글 원문이다.`, '');
    for (const c of input.viewerComments.slice(0, 8)) { // allow-literal: 슬림 본 댓글 표시 상한
      out.push(`- ${day(c.publishedAt)} · ${cut(c.title, 28)}: "${cut(c.text, 100)}"${c.question ? ' (질문)' : ''}${c.replied ? '' : ' (답글 없음)'}`);
    }
    out.push('');
  }
  if (reviews.length) {
    out.push('### 최근 리뷰의 교훈', '');
    reviews.forEach((r) => {
      out.push(`**${r.slug}** (공개 ${r.publishedOn || '날짜 없음'})`);
      r.lessons.forEach((l) => out.push(`- ${l}`));
      out.push('');
    });
  }
  out.push(...renderCommunitySignals(input.communityPosts));
  // 요약 0절이 '13절 참고'라고 가리키는데 12/03 줄인 본에서 13절이 빠져 있었다(2026-12-06). 14일 안의 트렌드가 있을 때만 싣는다.
  if (!koreanTrendsNeedRefresh(input.koreanTrends)) out.push(...renderKoreanTrends(input.koreanTrends, input.trendComparison));
  if (input.trendClips?.length) out.push(...renderTrendClips(input.trendClips));
  out.push(...renderPillar1Keywords(input.pillar1Keywords));
  out.push(...renderPillar2Hub(input.pillar2Hub));
  if (input.audience?.painPoint?.length || input.audience?.question?.length) {
    out.push(`### 검증된 시청자 고민·질문 (audience-needs.json · 갱신 ${day(freshness.audienceNeedsUpdatedAt)})`, '');
    if (input.audience.painPoint?.length) {
      out.push('**고민 상위**');
      for (const [i, e] of input.audience.painPoint.slice(0, 5).entries()) {
        const ch = e.channels?.length ? ` (${e.channels.slice(0, 3).join(', ')})` : '';
        out.push(`${i + 1}. "${cut(e.text, 120)}" — 경쟁 영상 ${e.videoCount ?? 0}개${ch}`);
      }
      out.push('');
    }
    if (input.audience.question?.length) {
      out.push('**질문 상위**');
      for (const [i, e] of input.audience.question.slice(0, 5).entries()) {
        const ch = e.channels?.length ? ` (${e.channels.slice(0, 3).join(', ')})` : '';
        out.push(`${i + 1}. "${cut(e.text, 120)}" — 경쟁 영상 ${e.videoCount ?? 0}개${ch}`);
      }
      out.push('');
    }
  }
  out.push(...renderPackagingCasesSlim(input.packagingCasesSlim));
  out.push(...renderRecentTopics(recentTopics));
  out.push(...renderPitchLog(input.pitchLog));
  out.push(...renderCreatorStudy(input.creatorStudy, input.narrationFixPairs));
  out.push(...renderDesignDrawerSection(input.designDrawer, input.episodeLedger, {sheets: input.sheets}));
  out.push('## 5. 읽기 전용 참고 보관함 안내', '');
  out.push('- 새 경쟁 허브(`data/youtube/competitor-hub-v2/`), 검증된 시청자 고민(`audience-needs.json`), 이웃 썸네일 사례집 전체 원본·그림(`npm run packaging-cases`), 14일 유효 트렌드 양념(`npm run korean-trends`)은 필요할 때만 대시보드나 명령으로 꺼내 봅니다.');
  return `${out.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

/**
 * 정산 기간(12/07~12/14) 동안 두 판정(옛 1.5배 vs 새벽 2축)을 나란히 표로 보여 준다(판정 공식은 바꾸지 않는다, feature-20261206-4).
 */
export function renderDualVerdictComparison(episodeLedger, {limit = 12} = {}) {
  const rows = Array.isArray(episodeLedger?.rows) ? episodeLedger.rows : [];
  const hasVal = (v) => Boolean(v && typeof v === 'object' && v.label);
  const pubDate = (r) => r?.published?.date || r?.publishedAt || '';
  const PLANNING_JUDGED = new Set(['worked', 'neutral', 'failed']);
  const TWO_AXIS_UNJUDGED = new Set(['record_only', 'pending', 'insufficient']);
  const judgedRows = rows.filter((r) => hasVal(r?.verdicts?.planning) || hasVal(r?.verdicts?.twoAxis));
  if (!judgedRows.length) return [];
  const bothCount = judgedRows.filter((r) => hasVal(r?.verdicts?.planning) && hasVal(r?.verdicts?.twoAxis)).length;
  const disagreeCount = judgedRows.filter((r) => r?.verdicts?.disagree === true).length;
  const sorted = [...judgedRows].sort((a, b) => {
    const da = a?.verdicts?.disagree ? 1 : 0;
    const db = b?.verdicts?.disagree ? 1 : 0;
    if (da !== db) return db - da;
    return String(pubDate(b)).localeCompare(String(pubDate(a)));
  }).slice(0, limit);
  const out = [
    '',
    '### 두 판정 나란히 보기 (12/07~12/14 정산 비교용 · 판정 기준 유지)',
    '',
    `두 판정 모두 있음 ${bothCount}편 · 엇갈림 ${disagreeCount}편 (12/14 정산 뒤 하나로 통합 예정).`,
    '',
    '| 편 | 형식 | 공개일 | 7일 조회 | 옛 1.5배 | 새벽 2축 | 비교 |',
    '|---|---|---|---|---|---|---|',
  ];
  for (const r of sorted) {
    const ep = cell(r.episode || cut(r.title, 20) || r.videoId || '-');
    const fmt = r.format === 'SHORTS' ? '쇼츠' : r.format === 'LONGFORM' ? '롱폼' : cell(r.format || '-');
    const hasPlan = hasVal(r?.verdicts?.planning);
    const hasAxis = hasVal(r?.verdicts?.twoAxis);
    const planText = hasPlan ? cell(r.verdicts.planning.label) : '기록 없음';
    const axisText = hasAxis ? cell(r.verdicts.twoAxis.label) : '기록 없음';
    const bothReal = hasPlan && hasAxis
      && PLANNING_JUDGED.has(r.verdicts.planning.verdict)
      && !TWO_AXIS_UNJUDGED.has(r.verdicts.twoAxis.category);
    const cmp = r?.verdicts?.disagree ? '⚠️ 엇갈림' : (!hasPlan || !hasAxis ? '한쪽만' : (bothReal ? '일치' : '보류·기록만'));
    out.push(`| ${ep} | ${fmt} | ${day(pubDate(r))} | ${show(r.results?.views7d, '회')} | ${planText} | ${axisText} | ${cmp} |`);
  }
  return out;
}

/**
 * 5·7묶음 성적 장부 4축 진단·재료 비교·AI 변형 4원칙 요약(2026-12-09).
 * 재료 기록이 없는 옛 기획(구 기획)은 자동 제외하고, 새 워크플로우 비교 가능 표본만 묶어 보여 준다.
 */
export function renderLedgerStageAndIngredientSummary(episodeLedger) {
  const rows = Array.isArray(episodeLedger?.rows) ? episodeLedger.rows : [];
  if (!rows.length) return [];
  const cmp = episodeLedger?.ingredientComparison || buildIngredientComparison(rows);
  const out = [
    '',
    '### 성적 장부 4축 진단 · 재료 비교 (새 워크플로우 기준)',
    '',
    `7일 결과 보유 **${cmp.totalReady}편** 중 새 워크플로우(재료 기록 포함·비교 가능) **${cmp.newWorkflowComparable}편** (구 기획 참고용 제외 ${cmp.legacyExcluded}편 · 소표본 제외 ${cmp.lowSampleExcluded}편).`,
  ];
  if (cmp.entries?.length) {
    out.push('', '| 형식 | 재료 | 표본 | 전반 양호 | 일부 막힘 | 재검토 | 신뢰도 | 활용 안내 |', '|---|---|---:|---:|---:|---:|---|---|');
    for (const e of cmp.entries.slice(0, 8)) {
      const fmtKo = e.format === 'SHORTS' ? '쇼츠' : '롱폼';
      out.push(`| ${fmtKo} | ${cell(e.label)} | ${e.total} | ${e.good} | ${e.partial} | ${e.review} | ${e.confidence} | ${cell(e.action)} |`);
    }
  } else {
    out.push('새 워크플로우 비교 가능 표본이 아직 쌓이는 중입니다. 구 기획 숫자를 섞지 않고 이번 편부터 재료 기록과 7일 결과를 쌓아 비교합니다.');
  }
  out.push('', '**이번 편 활용 4원칙 (복사 금지 · 원리 변형)**');
  for (const rule of REMIX_GUIDANCE_RULES) out.push(`- ${rule}`);
  return out;
}

/**
 * ④ 기획이 디자인 재료 서랍을 꺼내 보게 하는 요약 절(2026-12-06).
 * 꼬리표(옮길 원리)·7일 시청 지속 실측을 한눈에 보여 주고, 시트 화면·첫 장면·흐름 줄에 서랍 번호(또는 drawerNoneReason) 기입을 안내한다.
 */
export function renderDesignDrawerSection(drawer, episodeLedger, {sheets = [], stage = 'Y3'} = {}) {
  const items = Array.isArray(drawer?.items) ? drawer.items : [];
  const out = ['### 디자인 재료 서랍 (화면·모션·자막·글자·색)', ''];
  if (!items.length) {
    out.push(`서랍이 비어 있습니다. 참고 영상을 넣으려면 \`npm run drawer -- add <주소|파일> --intent="..."\` (전체 목록 \`${DRAWER_CATALOG_REL}\`).`, '');
    return out;
  }
  const stats = buildDrawerOutcomeStats(episodeLedger?.rows || []);
  const {ids: recentUsedIds} = collectRecentUsedDrawerIds([...(sheets || []), ...(episodeLedger?.rows || [])]);
  const selection = selectKnowledgeCards(drawer, {stage, recentUsedIds, statsById: stats, limit: 3});
  out.push(`#### 이번 편 AI 자동 선별 추천 (4기준 · ${stage} · 최대 3장)`);
  if (selection.selected.length) {
    for (const {item: selItem, tier} of selection.selected) {
      const tierLabel = tier === 'good' ? '잘 맞음' : '새 카드';
      const draftTag = selItem.externalDraft === true ? ' · [외부 AI 초안 · 팩트체크 필수]' : '';
      const principle = selItem.analysis?.translation3060 || (selItem.analysis?.principles || [])[0] || selItem.tags?.take || selItem.intent || '-';
      out.push(`- **${selItem.id}** (${tierLabel} · ${(selItem.categories || []).join(', ')}${draftTag}) ${selItem.title || selItem.source} — ${principle}`);
      const techs = Array.isArray(selItem.analysis?.techniques) ? selItem.analysis.techniques.filter(Boolean) : [];
      if (techs.length) {
        out.push(`  - 가져올 기법: ${techs.join(' / ')}`);
      }
      const manualPts = Array.isArray(selItem.manualCaptures) ? selItem.manualCaptures : [];
      const autoPts = Array.isArray(selItem.analysis?.capturePoints) ? selItem.analysis.capturePoints : [];
      if (manualPts.length) {
        const capLines = manualPts.slice(0, 6).map((mp) => {
          const mTag = mp.mode === 'motion' ? '모션' : '정지';
          const frPaths = (mp.frames || []).map((f) => f?.path).filter(Boolean);
          return `    - [${mTag}] ${mp.text || mp.label || '참고 장면'}${frPaths.length ? ` → ${frPaths.join(', ')}` : ''}`;
        });
        out.push(`  - 시점·모션 캡처(${manualPts.length}곳)`, ...capLines);
      } else if (autoPts.length) {
        const capLines = autoPts.slice(0, 3).map((pt) => {
          const frPaths = (pt.frames || []).map((f) => f?.path).filter(Boolean);
          return `    - [${pt.atSec}초] ${pt.reason || '참고 장면'}${frPaths.length ? ` → ${frPaths.join(', ')}` : ''}`;
        });
        out.push(`  - 지정 시점 캡처(${autoPts.length}곳)`, ...capLines);
      }
      const fullLines = formatSelectedCardFullInsights(selItem);
      if (fullLines.length) {
        out.push(`  - [2층 전체 인사이트 ${fullLines.length}개]`, ...fullLines);
      }
    }
  } else {
    out.push(`- 해당 없음 (${selection.noneReason}) — 억지 적용 금지.`);
  }
  if (recentUsedIds.size) {
    out.push(`- 직전 3편 중복 제외됨: ${[...recentUsedIds].join(', ')}`);
  }
  out.push('');
  const tagged = items.filter((it) => it.tags?.take);
  out.push(`등록 ${items.length}건(꼬리표 완료 ${tagged.length}건 · 카탈로그 \`${DRAWER_CATALOG_REL}\`). 시트 작성 시 화면·첫 장면·흐름 줄에 \`drawerRef\`(또는 맞는 것 없음 \`drawerNoneReason\`)를 적는다.`, '');
  out.push('| ID | 제목 | 카테고리 | 옮길 원리 | 7일 시청 지속 |', '|---|---|---|---|---|');
  for (const it of items.slice(0, 10)) {
    const st = stats[it.id] || it.outcomes || null;
    const cats = (it.categories || []).join(', ') || '-';
    const take = it.tags?.take || it.intent || '-';
    const perf = st?.usedCount ? `${st.usedCount}편 (평균 시청 ${st.avgViewPct ?? '-'}% · 계속 시청 ${st.stayedPct ?? '-'}%)` : '사용 전';
    out.push(`| ${cell(it.id)} | ${cell(it.title || it.source)} | ${cell(cats)} | ${cell(take)} | ${cell(perf)} |`);
  }
  out.push('');
  return out;
}

export const PLANNING_INPUT_LIMITS = Object.freeze({maxLines: 120, maxChars: 10000}); // allow-literal: 12/17 대표님 합의 묶음 2(459줄·40,299자 → 120줄·1만 자)
const SHORTS_PROMOTE_STAYED_PCT = 45; // allow-literal: 12/17 논의 묶음 3-1 기준
const DIET_MAX = Object.freeze({
  notes: 5, // allow-literal: 12/17 입력지 다이어트 상한
  picks: 3, // allow-literal: 12/17 입력지 다이어트 상한
  judged: 6, // allow-literal: 12/17 입력지 다이어트 상한
  cmpSide: 2, // allow-literal: 12/17 입력지 다이어트 상한
  comments: 4, // allow-literal: 12/17 입력지 다이어트 상한
  hubTop: 3, // allow-literal: 12/17 입력지 다이어트 상한
  hooks: 3, // allow-literal: 12/17 입력지 다이어트 상한
  baseHooks: 2, // allow-literal: 12/17 입력지 다이어트 상한
  loops: 2, // allow-literal: 12/17 입력지 다이어트 상한
  payoffs: 2, // allow-literal: 12/17 입력지 다이어트 상한
  basePayoffs: 1, // allow-literal: 12/17 입력지 다이어트 상한
  keywords: 5, // allow-literal: 12/17 입력지 다이어트 상한
  questions: 3, // allow-literal: 12/17 입력지 다이어트 상한
  studio: 5, // allow-literal: 12/17 입력지 다이어트 상한
  recent: 10, // allow-literal: 12/17 입력지 다이어트 상한
  killed: 3, // allow-literal: 12/17 입력지 다이어트 상한
  reviews: 3, // allow-literal: 12/17 입력지 다이어트 상한
  lessonsPerReview: 2, // allow-literal: 12/17 입력지 다이어트 상한
  fixPairs: 3, // allow-literal: 12/17 입력지 다이어트 상한
  shortText: 24, // allow-literal: 12/17 입력지 다이어트 말줄임 상한
  midText: 38, // allow-literal: 12/17 입력지 다이어트 말줄임 상한
  longText: 64, // allow-literal: 12/17 입력지 다이어트 말줄임 상한
  pairLongTitle: 14, // allow-literal: 12/17 묶음 3 짝 롱폼 제목 말줄임 상한
  linkTrafficTop: 3, // allow-literal: 12/17 묶음 3 쇼츠 링크 유입 상위 롱폼 상한
});

export function checkPlanningInputSize(markdown = '') {
  const text = String(markdown || '');
  const lines = text ? text.split('\n').length : 0;
  const chars = text.length;
  const problems = [];
  if (lines > PLANNING_INPUT_LIMITS.maxLines) {
    problems.push(`줄 수 초과(${lines}줄 > ${PLANNING_INPUT_LIMITS.maxLines}줄)`);
  }
  if (chars > PLANNING_INPUT_LIMITS.maxChars) {
    problems.push(`글자 수 초과(${chars.toLocaleString('ko-KR')}자 > ${PLANNING_INPUT_LIMITS.maxChars.toLocaleString('ko-KR')}자)`);
  }
  return {ok: problems.length === 0, lines, chars, problems};
}

/** 12/17 브랜드 1안 다이어트 출력: 머리말 + 정확히 다섯 개의 `## ` 절만 내고 상한(120줄·1만 자) 안에 맞춘다. */
export function renderDietNextEpisodeInput(input = {}) {
  const {
    generatedAt,
    freshness = {},
    ownerPlanningNotes = [],
    autoPicks = null,
    outcomes = [],
    episodeLedger = null,
    comparisons = {},
    studio = null,
    titles = {},
    viewerComments = [],
    pillar2Hub = null,
    pillar1Keywords = null,
    audience = null,
    recentTopics = null,
    pitchLog = null,
    reviews = [],
    narrationFixPairs = [],
    pairMaps = null,
    relatedDone = {},
    packages = [],
    shortsLinkTraffic = null,
  } = input;

  const out = [
    '# 다음 기획 입력',
    `만든 때: ${generatedAt || '측정 전'} · 만든 코드: \`scripts/next-episode-input.mjs\``,
    `데이터 기준: 카탈로그 ${day(freshness.catalogSyncedAt)}, 분석 기간 ${freshness.analyticsRange || '측정 전'}.`,
  ];
  if (Array.isArray(ownerPlanningNotes) && ownerPlanningNotes.length) {
    const noteLine = ownerPlanningNotes.slice(0, DIET_MAX.notes).map((n) => {
      const badge = n.priorityLabel ? `[${cut(n.priorityLabel, 10)}] ` : ''; // allow-literal: 우선순위 라벨 말줄임 상한
      const memoPart = n.memo ? ` — ${cut(n.memo, DIET_MAX.midText)}` : '';
      return `${badge}${cut(n.channelLabel || '', 12)} 「${cut(n.title || '', DIET_MAX.shortText)}」${memoPart}`; // allow-literal: 채널 라벨 말줄임 상한
    }).join(' / ');
    out.push(`0. **대표님 기획 리스트 우선순위·메모**: ${noteLine}`);
  }
  const ytPicks = (Array.isArray(autoPicks?.picks) ? autoPicks.picks : [])
    .filter((p) => String(p?.channel || '').startsWith('youtube'));
  if (ytPicks.length) {
    const pickLine = ytPicks.slice(0, DIET_MAX.picks).map((p) => {
      const label = p.channelLabel ? `${cut(p.channelLabel, 12)} ` : ''; // allow-literal: 채널 라벨 말줄임 상한
      const timing = p.recommendedTiming ? ` (${cut(p.recommendedTiming, 14)})` : ''; // allow-literal: 시점 말줄임 상한
      const why = p.reason ? ` — ${cut(p.reason, DIET_MAX.midText)}` : '';
      return `${label}「${cut(p.title || p.topic || '', DIET_MAX.shortText)}」${timing}${why}`;
    }).join(' / ');
    out.push(`0-2. **AI 추천 후보(${autoPicks?.dateKst || '날짜 기록 없음'} 기준 · auto-picks.json)**: ${pickLine}`);
  }
  out.push('');

  // 1. 최근 성적
  out.push('## 1. 최근 성적');
  const judged = (Array.isArray(outcomes) ? outcomes : []).filter((o) => o && o.verdict !== 'pending');
  const counts = Object.entries((Array.isArray(outcomes) ? outcomes : []).reduce((acc, o) => (o ? {...acc, [o.verdict]: (acc[o.verdict] || 0) + 1} : acc), {}))
    .map(([k, n]) => `${VERDICT[k] || k} ${n}편`).join(', ');
  out.push(`판정 대상 ${(outcomes || []).length}편: ${counts || '측정 전'}.`);

  const hasLedgerRows = Boolean(episodeLedger?.rows?.length);
  const dualLines = hasLedgerRows ? renderDualVerdictComparison(episodeLedger, {limit: DIET_MAX.judged}) : [];
  if (hasLedgerRows && dualLines.length) {
    out.push(...dualLines.filter((line, idx) => !(idx === 0 && line === '')));
  } else if (judged.length) {
    out.push('| 편 | 공개일 | 7일 조회 | 판정 | 이유 |', '|---|---|---|---|---|');
    [...judged].sort((a, b) => String(b.publishedAt || '').localeCompare(String(a.publishedAt || ''))).slice(0, DIET_MAX.judged)
      .forEach((o) => out.push(`| ${cell(cut(o.label || '-', DIET_MAX.shortText))} | ${day(o.publishedAt)} | ${show(o.views7d, '회')} | ${VERDICT[o.verdict] || o.verdict} | ${cell(cut(o.reason || '', DIET_MAX.midText))} |`));
  }

  let hasCmp = false;
  for (const [key, label] of [['LONGFORM', '롱폼'], ['SHORTS', '쇼츠']]) {
    const cmp = comparisons?.[key];
    if (!cmp?.top?.length) continue;
    hasCmp = true;
    out.push(`**${label}** (최근 ${cmp.count ?? '-'}편 중앙값 ${show(cmp.medianViews7d, '회')}${cmp.smallSample ? ' · 작은 표본 가설' : ''})`);
    const fmtRow = (tag, v) => {
      const ctrText = v.ctr == null ? '클릭률 측정 전' : `클릭률 ${v.ctr}%(노출 ${v.impressions ?? '?'})`;
      const avpText = v.averageViewPercentage == null ? '시청비율 측정 전' : `시청 ${v.averageViewPercentage}%`;
      return `- [${label} ${tag}] 「${cut(v.title || v.videoId || '', DIET_MAX.shortText)}」(\`${v.videoId || '-'}\`): 7일 ${show(v.views7d, '회')} · ${ctrText} · ${avpText}`;
    };
    for (const v of cmp.top.slice(0, DIET_MAX.cmpSide)) out.push(fmtRow('상위', v));
    for (const v of (cmp.bottom || []).slice(0, DIET_MAX.cmpSide)) out.push(fmtRow('하위', v));
  }
  if (!hasCmp) out.push('- 형식별 상·하위 비교: 측정 전');

  const studioTotal = studio?.periods?.['4_weeks']?.total || null;
  const viewerSum = (studioTotal?.newViewers ?? 0) + (studioTotal?.returningViewers ?? 0);
  if (studioTotal?.newViewers != null && studioTotal?.returningViewers != null && viewerSum > 0) {
    const newShare = ((studioTotal.newViewers / viewerSum) * 100).toFixed(1); // allow-literal: 백분율 환산
    out.push(`- 시청자(4주): 신규 ${studioTotal.newViewers}명, 재방문 ${studioTotal.returningViewers}명 (신규 비율 ${newShare}%)`);
  } else {
    out.push('- 시청자(4주): 측정 전');
  }
  out.push(`- 쇼츠 계속 시청함 전체(4주): ${studioTotal?.stayedToWatchPercent == null ? '측정 전' : `${studioTotal.stayedToWatchPercent}%`}`);

  const topComments = (Array.isArray(viewerComments) ? [...viewerComments] : [])
    .sort((a, b) => Number(Boolean(b?.question)) - Number(Boolean(a?.question)))
    .slice(0, DIET_MAX.comments);
  if (topComments.length) {
    for (const c of topComments) {
      out.push(`- 댓글 ${day(c.publishedAt)} · ${cut(c.title || '', 18)}: "${cut(c.text || '', DIET_MAX.longText)}"${c.question ? ' (질문)' : ''}`); // allow-literal: 댓글 제목 말줄임 상한
    }
  } else {
    out.push('- 우리 채널 댓글: 수집 전');
  }
  out.push('');

  // 2. 터진 이유 3요소
  out.push('## 2. 터진 이유 3요소 (경쟁 허브 고배수 3배↑ vs 보통)');
  out.push('화면·썸네일 모양은 벤치마킹하지 않는다 — 고유 브랜드 1안(`knowledge/brand-persona.md` 4절).');
  if (!pillar2Hub?.analyzedCount) {
    out.push('경쟁 허브 분석 전');
  } else {
    const fourStage = pillar2Hub.fourStage || {};
    const highPool = Array.isArray(pillar2Hub.ratioContrast?.high) ? pillar2Hub.ratioContrast.high : [];
    let hubRendered = 0;
    for (const fmt of ['롱폼', '쇼츠']) {
      const f = fourStage[fmt];
      const fmtHighTitles = highPool.filter((h) => h?.format === fmt).slice(0, DIET_MAX.hubTop);
      if (!f?.validCount && !fmtHighTitles.length) continue;
      hubRendered += 1;
      out.push(`### ${fmt} (유효 ${f?.validCount ?? 0}편 · 고배수 3배↑ ${f?.highCount ?? 0}편)`);
      const titleStr = fmtHighTitles.map((h) => `「${cut(h.title || '', DIET_MAX.shortText)}」(${show(h.outlierRatio, '배')})`).join(' / ');
      const discStr = (f?.discover || []).slice(0, DIET_MAX.hubTop).map((d) => cut(d?.text || d, DIET_MAX.midText)).filter(Boolean).join(' / ');
      out.push(`- ① 수요 소재: ${[titleStr, discStr].filter(Boolean).join(' | ') || '분석 전'}`);
      const wt = f?.watchTime || {};
      const hooks = (wt.openingHooks || []).slice(0, DIET_MAX.hooks).map((x) => cut(x?.text || x, DIET_MAX.midText)).filter(Boolean).join(' / ');
      const baseHooks = (wt.baselineHooks || []).slice(0, DIET_MAX.baseHooks).map((x) => cut(x?.text || x, DIET_MAX.midText)).filter(Boolean).join(' / ');
      out.push(`- ② 첫 3초 훅: ${hooks || '분석 전'}${baseHooks ? ` vs 보통 ${baseHooks}` : ''}`);
      const loops = (wt.curiosityAndLoops || []).slice(0, DIET_MAX.loops).map((x) => cut(x?.text || x, DIET_MAX.midText)).filter(Boolean).join(' / ');
      const payoffs = (wt.endingPayoffs || f?.endingPayoffs || []).slice(0, DIET_MAX.payoffs).map((x) => cut(x?.text || x, DIET_MAX.midText)).filter(Boolean).join(' / ');
      const basePay = (wt.baselinePayoffs || f?.baselinePayoffs || []).slice(0, DIET_MAX.basePayoffs).map((x) => cut(x?.text || x, DIET_MAX.midText)).filter(Boolean).join(' / ');
      const rhythm = [loops, payoffs].filter(Boolean).join(' · ');
      out.push(`- ③ 궁금증 호흡: ${rhythm || '분석 전'}${basePay ? ` vs 보통 ${basePay}` : ''}`);
    }
    if (!hubRendered) out.push('경쟁 허브 분석 전');
  }

  const kwSeeds = Array.isArray(pillar1Keywords?.seeds) ? pillar1Keywords.seeds : [];
  const ytSeeds = kwSeeds.filter((s) => !s.tag || s.tag === '유튜브');
  const chosenSeeds = ytSeeds.length ? ytSeeds : kwSeeds;
  const kwSeen = new Set();
  const topKeywords = chosenSeeds
    .flatMap((s) => (Array.isArray(s.topRelated) ? s.topRelated : []))
    .filter((k) => k?.keyword)
    .sort((a, b) => (Number(b.total) || 0) - (Number(a.total) || 0))
    .filter((k) => {
      if (kwSeen.has(k.keyword)) return false;
      kwSeen.add(k.keyword);
      return true;
    })
    .slice(0, DIET_MAX.keywords);
  const kwText = topKeywords.length
    ? topKeywords.map((k) => `${cut(k.keyword, DIET_MAX.shortText)}(${Number(k.total).toLocaleString('ko-KR')})`).join(', ')
    : '기둥 1 키워드 수집 전';
  const topPains = (Array.isArray(audience?.painPoint) ? audience.painPoint : []).slice(0, DIET_MAX.questions);
  const painText = topPains.length
    ? topPains.map((p) => `"${cut(p.text || '', DIET_MAX.midText)}"(${p.videoCount ?? 0}편)`).join(' / ')
    : '시청자 고민 수집 전';
  const topQuestions = (Array.isArray(audience?.question) ? audience.question : []).slice(0, DIET_MAX.questions);
  const qText = topQuestions.length
    ? topQuestions.map((q) => `"${cut(q.text || '', DIET_MAX.midText)}"(${q.videoCount ?? 0}편)`).join(' / ')
    : '시청자 질문 수집 전';
  out.push(`- 수요 근거(키워드 상위 ${DIET_MAX.keywords}): ${kwText}`);
  out.push(`- 수요 근거(검증된 시청자 고민 상위 ${DIET_MAX.questions} · 갱신 ${day(freshness.audienceNeedsUpdatedAt)}): ${painText}`);
  out.push(`- 수요 근거(시청자 질문 상위 ${DIET_MAX.questions}): ${qText}`);
  out.push('');

  // 3. 롱폼·쇼츠 연결 후보
  out.push('## 3. 롱폼·쇼츠 연결 후보');
  const pkgByVideoId = new Map((packages || []).filter((p) => p?.videoId).map((p) => [p.videoId, p]));
  const studioRows = Object.entries(studio?.periods?.['4_weeks']?.videos || {})
    .filter(([, v]) => v?.stayedToWatchPercent != null)
    .sort((a, b) => (b[1].views ?? 0) - (a[1].views ?? 0))
    .slice(0, DIET_MAX.studio);
  if (studioRows.length) {
    for (const [id, v] of studioRows) {
      const promote = Number(v.stayedToWatchPercent) >= SHORTS_PROMOTE_STAYED_PCT ? ' → 롱폼 역승격 후보' : '';
      const longId = pairMaps?.longByShort?.get?.(id) || null;
      let pairText = ' · 짝 롱폼 없음';
      if (longId) {
        const ep = pkgByVideoId.get(id)?.ep;
        const status = ep && relatedDone?.[`EP${ep}-shorts:related`] ? '연결됨' : '안 됨';
        pairText = ` · 짝 롱폼 「${cut(titles?.[longId] || longId, DIET_MAX.pairLongTitle)}」(${status})`;
      }
      out.push(`- 「${cut(titles?.[id] || id, DIET_MAX.shortText)}」 계속 시청함 ${v.stayedToWatchPercent}% (조회 ${show(v.views)}, 길이 ${show(v.durationSec, '초')})${promote}${pairText}`);
    }
  } else {
    out.push('- 스튜디오 표 수집 전');
  }
  const trafficVideos = shortsLinkTraffic?.videos || shortsLinkTraffic || {};
  const trafficEntries = Object.entries(trafficVideos).filter(([, entry]) => typeof entry?.total === 'number');
  if (trafficEntries.length) {
    const totalViews = trafficEntries.reduce((acc, [, entry]) => acc + entry.total, 0);
    const topParts = trafficEntries
      .filter(([, entry]) => entry.total > 0)
      .sort((a, b) => b[1].total - a[1].total)
      .slice(0, DIET_MAX.linkTrafficTop)
      .map(([longId, entry]) => `「${cut(titles?.[longId] || longId, DIET_MAX.pairLongTitle)}」 ${entry.total}회`);
    const detail = topParts.length ? ` · ${topParts.join(', ')}` : '';
    out.push(`- 쇼츠 링크로 롱폼에 온 조회(롱폼 단위, 쇼츠별 구분 불가): 합계 ${totalViews}회${detail}`);
  } else {
    out.push('- 쇼츠 링크로 롱폼에 온 조회(롱폼 단위, 쇼츠별 구분 불가): 수집 전');
  }
  out.push('');

  // 4. 겹침 막기
  out.push('## 4. 겹침 막기');
  const recentItems = (Array.isArray(recentTopics?.items) ? recentTopics.items : []).slice(0, DIET_MAX.recent);
  if (recentItems.length) {
    for (const it of recentItems) {
      const words = (Array.isArray(it.words) ? it.words : []).slice(0, 4).join(', '); // allow-literal: 최근 소재 낱말 표시 상한
      out.push(`- **${cut(it.label || '-', 14)}**: ${cut(it.title || '', DIET_MAX.midText)}${words ? ` [${cut(words, DIET_MAX.midText)}]` : ''}`); // allow-literal: 편 라벨 말줄임 상한
    }
  } else {
    out.push('- 최근 소재 이력: 수집 전');
  }
  const killed = (Array.isArray(pitchLog?.recentKilled) ? pitchLog.recentKilled : []).slice(0, DIET_MAX.killed);
  if (killed.length) {
    for (const p of killed) {
      out.push(`- [폐기 ${day(p.date)} · ${cut(p.format || '-', 8)}] ${cut(p.topic || '', DIET_MAX.shortText)} (${cut(p.reason || '이유 없음', DIET_MAX.midText)})`); // allow-literal: 형식 말줄임 상한
    }
  } else {
    out.push('- 폐기 피치: 없음');
  }
  out.push('');

  // 5. 지난 교훈
  out.push('## 5. 지난 교훈');
  const topReviews = (Array.isArray(reviews) ? reviews : []).slice(0, DIET_MAX.reviews);
  if (topReviews.length) {
    for (const r of topReviews) {
      out.push(`**${cut(r.slug || '-', DIET_MAX.shortText)}** (${r.publishedOn || '날짜 없음'})`);
      for (const l of (Array.isArray(r.lessons) ? r.lessons : []).slice(0, DIET_MAX.lessonsPerReview)) {
        out.push(`- ${cut(l, DIET_MAX.longText)}`);
      }
    }
  } else {
    out.push('- 리뷰 교훈: 기록 전');
  }
  const pairs = (Array.isArray(narrationFixPairs) ? narrationFixPairs : []).slice(0, DIET_MAX.fixPairs);
  if (pairs.length) {
    for (const p of pairs) {
      out.push(`- 고친 말 짝: "${cut(p.beforeSentence || p.before || '', DIET_MAX.midText)}" → **"${cut(p.afterSentence || p.after || '', DIET_MAX.midText)}"**`);
    }
  } else {
    out.push('- 대표님 직접 고친 말 짝: 기록 전');
  }
  out.push('');
  out.push('옛 전체 판(사례집·디자인 서랍·시청 국가·트렌드·과외방 등 21개 구역)은 node scripts/next-episode-input.mjs --full 로 필요할 때만 화면에 띄운다.');

  return `${out.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

export function writeNextEpisodeInput(projectDir, now = new Date()) {
  const markdown = renderDietNextEpisodeInput(buildFromProject(projectDir, now));
  const check = checkPlanningInputSize(markdown);
  if (!check.ok) {
    console.warn(`[next-episode-input] 기획 입력지 상한 경고: ${check.problems.join(', ')}`);
  }
  writeFileSync(nextEpisodeInputPath(projectDir), markdown, 'utf8');
  return markdown;
}

/**
 * 기획 시작 때 국내 트렌드가 비었거나 14일 지났으면 1번 받을지(2026-12-06, 논의 2026-12-05-plan-revive-stopped-three ②).
 * 안내서 글로만 있어 AI가 잊을 수 있었다. 매일 새벽 루프는 이 명령이 아니라 함수를 직접 불러서 매일 수집은 되살아나지 않는다.
 */
export function koreanTrendsNeedRefresh(store, {now = new Date(), maxAgeDays = 14} = {}) { // allow-literal: 기획 시작 때 트렌드 유효 기간 14일(2026-12-03 결정)
  const at = Date.parse(store?.collectedAt || '');
  const hasItems = (store?.googleTrends?.length || 0) + (store?.youtubePopular?.length || 0) > 0;
  if (!hasItems || !Number.isFinite(at)) return true;
  return now.getTime() - at > maxAgeDays * DAY_MS;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const projectDir = dirname(dirname(fileURLToPath(import.meta.url)));
  if (process.argv.includes('--full')) {
    process.stdout.write(renderSlimNextEpisodeInput(buildFromProject(projectDir)));
  } else {
    if (koreanTrendsNeedRefresh(readJson(join(projectDir, 'data', 'youtube', 'korean-trends.json'), null))) {
      const {collectKoreanTrends} = await import('./korean-trends.mjs');
      // 해외 한국 콘텐츠는 12/02 결정(한국 시청자만)으로 끈다
      const r = await collectKoreanTrends({includeOverseas: false}).catch((err) => ({ok: false, error: err.message}));
      console.log(r.ok ? `국내 트렌드가 비었거나 14일 지나 1번 받았습니다(구글 ${r.googleTrendsCount}·유튜브 ${r.youtubePopularCount})` : `국내 트렌드 받기 실패: ${r.error || '모든 출처 실패'} — 지난 값으로 진행`);
    }
    const md = writeNextEpisodeInput(projectDir);
    console.log(`다음 기획 입력 파일을 만들었습니다: data/youtube/next-episode-input.md (${md.split('\n').length}줄 · ${md.length}자)`);
  }
}
