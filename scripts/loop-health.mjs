// 자동 성장 루프의 "화재경보기" (2026-11-11 사용자 요청).
// 프로그램 전체를 매번 사람이(또는 Claude가) 읽어 점검하면 비용이 너무 크다. 대신 코드가 매일 새벽 루프에서
// 테스트·화면 검사를 돌려 기록하고(scripts/daily-loop.mjs), 브리핑 때 이 파일이 그 기록과 데이터 신선도를
// 짧게 판정한다. 정상이면 브리핑 한 줄, 문제가 있으면 Claude가 브리핑 직후 그 부분만 열어 고치고 알린다.

import {existsSync, readdirSync, readFileSync, statSync} from 'node:fs';
import {join} from 'node:path';
import {loadEpisodeOutcomes, parsePlanningSources, views7dPath} from './planning-outcome.mjs';
import {findColdArchiveTargets} from './archive-cold-media.mjs';
import {DEFAULT_CHANNEL_SEEDS, isCacheFresh, loadPillar1Store} from './pillar1-keywords.mjs';
import {loadPending} from './hub-pending.mjs';
import {STUDIO_IMPORT_LOG_REL} from './import-studio-research.mjs';
import {loadHubAudienceNeeds, loadHubItems} from './pillar2-competitor-hub.mjs';
import {readLatestLoopReport} from './loop-report.mjs';
import {lastAutoTechRun, readTechRunLog, techRunCrashProblem} from './blog/tech-run-log.mjs';

const H = 3600 * 1000;
const D = 24 * H;
export const LIMITS = Object.freeze({loopHours: 36, syncHours: 36, views7dDays: 12, audienceDays: 21, competitorDays: 10, trendHours: 48});
export const RESEARCH_LIMIT_DAYS = 3; // allow-literal: 설계 2절 제안 값(research-stale·research-thin)
export const COMMUNITY_CHECK_DAYS = 7; // allow-literal: 커뮤니티 주간 반응 확인 주기(일)
export const PILLAR2_FRESH_DAYS = 14; // allow-literal: 기둥 2 신선도 기준(동결 옛 파일 오경보 방지)
export const SOURCES_REQUIRED_FROM_EP = 30; // 기획 근거 칸 규칙(2026-11-11)이 처음 적용되는 편
export const TREND_REVIEW_REQUIRED_AFTER = '2026-11-23T15:00:00Z'; // 트렌드 검토 기록(trendRef) 누락 알림 적용 기준 시각 (2026-11-23 확정)

// 매일 수집(Y1)의 갈래별 "오늘 돌았나" 점검(2026-12-05 대표님 결정). 새벽 루프 한 줄만 보던 점검이 조사탭 손작업·네이버 자동완성이 안 돈 것을 놓쳤다(12/05).
export const DAWN_LOOP_START_HOUR_KST = 1; // allow-literal: 작업 스케줄러 새벽 1시(register-daily-loop.ps1)
export const DAWN_GRACE_HOURS = 2; // allow-literal: 새벽 루프가 끝날 여유 시간
export const NAVER_AUTO_GRACE_MIN = 15; // allow-literal: 첫 대화를 연 뒤 네이버 자동 수집이 끝날 여유(분)
export const PENDING_MAX_DAYS = 2; // allow-literal: 분석 대기 영상이 이 날수를 넘기면 알린다
const KST_OFFSET_MS = 9 * H; // allow-literal: 한국 표준시 UTC+9

const kstDayOf = (d) => (Number.isFinite(new Date(d).getTime()) ? new Date(new Date(d).getTime() + KST_OFFSET_MS).toISOString().slice(0, 10) : null);
const kstHourOf = (d) => new Date(new Date(d).getTime() + KST_OFFSET_MS).getUTCHours();
const isSameKstDay = (iso, now) => Boolean(iso) && kstDayOf(iso) !== null && kstDayOf(iso) === kstDayOf(now);
const MAIN_SEEDS = () => Object.values(DEFAULT_CHANNEL_SEEDS).flat();

/** 1) 새벽 경쟁 분석: 새벽 루프의 pillar2Hub 단계가 오늘(한국 날짜) 돌았나. 새벽 1시 + 여유 전에는 아직 이르다. 단계가 실패했으면 loop-step이 알리므로 여기서는 안 돈 경우만. */
export function checkDawnCompetitor({now = new Date(), dailyLoop = null} = {}) {
  if (kstHourOf(now) < DAWN_LOOP_START_HOUR_KST + DAWN_GRACE_HOURS) return null;
  const last = dailyLoop?.startedAt;
  if (!dailyLoop?.steps) return {id: 'y1-dawn-competitor', text: '새벽 경쟁 분석: 매일 루프 실행 기록이 없어 오늘 돌았는지 알 수 없다(data/youtube/daily-loop.json)'};
  if (!isSameKstDay(last, now) || !dailyLoop.steps.pillar2Hub) {
    return {id: 'y1-dawn-competitor', text: `새벽 경쟁 분석이 오늘(${kstDayOf(now)}) 안 돌았다 — 마지막 실행 ${kstDayOf(last) || '기록 없음'}`};
  }
  return null;
}

/** 2) 키워드(네이버 연관어·구글·유튜브 자동완성): 오늘 새벽 루프가 돌았는데도 큰 시드의 캐시가 14일 넘게 묵었으면 "받을 때가 됐는데 안 받음". 판정 기준은 오늘 루프가 시작한 시각이다. */
export function checkKeywordFreshness({now = new Date(), dailyLoop = null, store = null, seeds = MAIN_SEEDS()} = {}) {
  if (!dailyLoop?.steps?.pillar1 || dailyLoop.steps.pillar1.ok === false || !isSameKstDay(dailyLoop.startedAt, now)) return null; // 오늘 안 돌았거나 실패면 loop-ran·loop-step이 알린다
  const at = Date.parse(dailyLoop.startedAt);
  const late = [];
  for (const seed of seeds) {
    for (const [key, label] of [['naver-related', '네이버 연관어'], ['google-ac', '구글 자동완성'], ['youtube-ac', '유튜브 자동완성']]) {
      const entry = store?.cache?.[`${key}:${seed}`];
      if (!isCacheFresh(entry, at)) late.push(`${seed} ${label}(${entry?.fetchedAt ? `${Math.floor((at - Date.parse(entry.fetchedAt)) / D)}일` : '없음'})`);
    }
  }
  if (!late.length) return null;
  return {id: 'y1-keywords-stale', text: `키워드 ${late.length}건이 받을 때가 지났는데 오늘 새벽에 안 받았다: ${late.slice(0, 3).join(', ')}${late.length > 3 ? ' 외' : ''}`};
}

/**
 * 3) 네이버 자동완성: 큰 시드의 naver-ac가 없거나 14일이 지났고, 오늘 첫 대화가 이미 있었는데(firstConversationAt) 오늘 자동 수집 기록이 없거나 막힘·실패면 알린다.
 * 첫 대화를 연 직후 15분은 뒤에서 도는 중일 수 있어 기다린다. 첫 대화가 아직 없으면(null) 시킬 때가 아니라 통과.
 */
export function checkNaverAuto({now = new Date(), store = null, firstConversationAt = null, seeds = MAIN_SEEDS()} = {}) {
  const missing = seeds.filter((s) => !isCacheFresh(store?.cache?.[`naver-ac:${s}`], now.getTime()));
  if (!missing.length) return null;
  if (!isSameKstDay(firstConversationAt, now)) return null;
  const todays = (store?.naverAutoRuns || []).filter((r) => isSameKstDay(r?.at, now));
  const lastRun = todays[todays.length - 1];
  const list = `${missing.slice(0, 3).join(', ')}${missing.length > 3 ? ` 외 ${missing.length - 3}개` : ''}`;
  if (!lastRun) {
    if (now.getTime() - Date.parse(firstConversationAt) < NAVER_AUTO_GRACE_MIN * 60000) return null;
    return {id: 'y1-naver-auto', text: `네이버 자동완성 ${missing.length}개(${list})를 받을 때가 됐는데 오늘 첫 대화의 자동 수집 기록이 없다`};
  }
  return {id: 'y1-naver-auto', text: `네이버 자동완성 ${missing.length}개(${list})를 아직 못 받았다 — 오늘 자동 수집 ${lastRun.blocked ? '막힘' : '결과 부족'}: ${lastRun.reason || '이유 기록 없음'}`};
}

/**
 * 조사탭을 오늘(KST) 어느 PC에서든 쌓았나 — 지도·브리핑 요청문 줄·데이터 알림판이 모두 이 판정 하나를 쓴다(2026-12-06:
 * 다른 PC가 낮에 쌓았는데 브리핑 줄만 지도 판정을 안 보고 또 달라고 했다). 가져오기 기록은 저장소로 두 PC가 같이 본다.
 * 반환: {done, runs:[{at, pc, files, broken}], last:{at, pc, time:'HH:MM', broken}|null}
 */
export function studioImportToday({now = new Date(), log = null} = {}) {
  const runs = (Array.isArray(log?.runs) ? log.runs : []).filter((r) => isSameKstDay(r?.at, now)).sort((a, b) => String(a.at).localeCompare(String(b.at)));
  const lastRun = runs.at(-1);
  const kstTime = (iso) => new Date(new Date(iso).getTime() + KST_OFFSET_MS).toISOString().slice(11, 16);
  return {
    done: runs.length > 0,
    runs,
    last: lastRun ? {at: lastRun.at, pc: lastRun.pc || 'PC 기록 없음', time: kstTime(lastRun.at), broken: Array.isArray(lastRun.broken) ? lastRun.broken.length : 0} : null,
  };
}

/** 4) 조사탭(대표님 손작업): 오늘 가져오기 실행 기록이 없으면 고장이 아니라 대표님을 기다리는 일이다. 기록 파일이 없어도 같다(한 번도 안 한 것). */
export function checkStudioImport({now = new Date(), log = null} = {}) {
  const runs = Array.isArray(log?.runs) ? log.runs : [];
  if (studioImportToday({now, log}).done) return null;
  const lastAt = runs.map((r) => r?.at).filter((a) => kstDayOf(a)).sort().pop();
  return {id: 'y1-studio-import', who: '대표님', text: `조사탭 가져오기가 오늘(${kstDayOf(now)}) 아직 없다 — 마지막 ${lastAt ? kstDayOf(lastAt) : '기록 없음'}`};
}

/** 5) 분석 대기: 가장 오래된 영상이 PENDING_MAX_DAYS일을 넘기면 알린다. 목록을 못 읽으면(error) 그것도 알린다. 파일이 없으면 대기 0편이라 통과. */
export function checkPendingAge({now = new Date(), pending = null} = {}) {
  if (pending?.error) return {id: 'y1-pending-old', text: `분석 대기 목록을 읽지 못했다: ${pending.error}`};
  const items = Array.isArray(pending?.items) ? pending.items : [];
  if (!items.length) return null;
  const times = items.map((it) => Date.parse(it?.addedAt || ''));
  if (times.some((t) => !Number.isFinite(t))) return {id: 'y1-pending-old', text: `분석 대기 ${items.length}편 중 대기 시작 날짜를 읽을 수 없는 영상이 있다(pending.json)`};
  const oldest = Math.min(...times);
  const days = Math.floor((now.getTime() - oldest) / D);
  if (days < PENDING_MAX_DAYS) return null;
  return {id: 'y1-pending-old', text: `분석 대기 ${items.length}편 중 가장 오래된 영상이 ${days}일째 분석을 못 받고 있다(${kstDayOf(oldest)}부터)`};
}

/** Y1 다섯 갈래 점검을 한꺼번에. problems는 AI가 고칠 것, waiting은 대표님을 기다리는 일(고장 아님). */
export function checkY1Branches({now = new Date(), dailyLoop = null, store = null, importLog = null, pending = null, firstConversationAt = null} = {}) {
  const problems = [
    checkDawnCompetitor({now, dailyLoop}),
    checkKeywordFreshness({now, dailyLoop, store}),
    checkNaverAuto({now, store, firstConversationAt}),
    checkPendingAge({now, pending}),
  ].filter(Boolean);
  const waiting = [checkStudioImport({now, log: importLog})].filter(Boolean);
  return {problems, waiting};
}

const ageMs = (iso, now) => (iso && Number.isFinite(new Date(iso).getTime()) ? now - new Date(iso) : Infinity);

/** 순수 판정. problems: [{id, text}] — text는 브리핑에 그대로 쓰는 쉬운 말. */
export function checkLoopHealth({
  now = new Date(), dailyLoop = null, analyticsSyncedAt = null, catalogVideos = [], views7d = {},
  audienceDnaUpdatedAt = null, competitorsAnalyzedAt = null, episodeOutcomes = [], successPatternIds = [],
  episodesMissingSources = [], nextInputGeneratedAt = undefined, episodesMissingInputRef = [], oldReportFiles = 0, studioResearch = null,
  scheduledLoopEnabled = false, pillar2UpdatedAt = null,
  techRunLast = null, // 이 PC 가전 블로그 마지막 무인 실행 기록(tech-run-log.mjs). 오류면 고장 줄.
  y1 = undefined, // 있으면 매일 수집 갈래별 점검(checkY1Branches 재료)을 함께 한다. 없으면 건너뛴다.
}) {
  const problems = [];
  const add = (id, text) => problems.push({id, text});

  const loopAge = ageMs(dailyLoop?.finishedAt, now);
  if (scheduledLoopEnabled) {
    if (loopAge > LIMITS.loopHours * H) {
      add('loop-ran', dailyLoop ? `매일 루프가 ${Math.round(loopAge / H)}시간째 안 돌았다(작업 스케줄러 IHM-Daily-Growth-Loop 확인)` : '매일 루프 실행 기록이 없다(data/youtube/daily-loop.json)');
    }
  }

  if (dailyLoop?.steps) {
    const failed = Object.entries(dailyLoop.steps).filter(([, s]) => s && s.ok === false);
    if (failed.length) add('loop-step', `매일 루프 실패 단계: ${failed.map(([name, s]) => `${name}(${String(s.error || '').slice(0, 80)})`).join(', ')}`);
  }

  if (ageMs(analyticsSyncedAt, now) > LIMITS.syncHours * H) add('sync-stale', `유튜브 동기화가 ${Number.isFinite(ageMs(analyticsSyncedAt, now)) ? Math.round(ageMs(analyticsSyncedAt, now) / H) + '시간' : '한 번도'} 안 됐다`);

  const gap = catalogVideos.filter((v) => v?.videoId && (v.privacyStatus == null || v.privacyStatus === 'public')
    && ageMs(v.publishedAt, now) >= LIMITS.views7dDays * D && views7d[v.videoId]?.views7d == null);
  if (gap.length) add('views7d-gap', `공개 ${LIMITS.views7dDays}일이 지났는데 첫 7일 조회를 못 받은 영상 ${gap.length}편`);

  const pillar2Fresh = Boolean(pillar2UpdatedAt && ageMs(pillar2UpdatedAt, now) <= PILLAR2_FRESH_DAYS * D);
  if (!pillar2Fresh && ageMs(audienceDnaUpdatedAt, now) > LIMITS.audienceDays * D) add('audience-stale', `시청자 고민(audience-dna) 갱신이 ${LIMITS.audienceDays}일보다 오래됐다`);
  if (!pillar2Fresh && ageMs(competitorsAnalyzedAt, now) > LIMITS.competitorDays * D) add('competitors-stale', `경쟁 채널 데이터가 ${LIMITS.competitorDays}일보다 오래됐다`);

  const known = new Set(successPatternIds);
  const unrecorded = episodeOutcomes.filter((o) => o.verdict === 'worked' && o.videoId && !known.has(o.videoId));
  if (unrecorded.length) add('pattern-gap', `"통함" 판정이 났는데 통한 요소 기록에 기록이 없다: ${unrecorded.map((o) => `${o.label} ${o.ratio}배`).join(', ')}`);

  if (episodesMissingSources.length) add('brief-sources', `BRIEF.md "기획 근거" 칸이 없는 새 편: ${episodesMissingSources.join(', ')}`);

  // 모은 데이터가 기획으로 이어지는 통로(2026-11-12): 매일 루프가 입력 파일을 만들고, 새 편 기획 근거가 그 파일을 인용한다.
  if (nextInputGeneratedAt !== undefined && ageMs(nextInputGeneratedAt, now) > LIMITS.loopHours * H) {
    add('next-input-stale', nextInputGeneratedAt
      ? `다음 기획 입력 파일이 ${Math.round(ageMs(nextInputGeneratedAt, now) / H)}시간째 새로 안 만들어졌다(npm run next-input)`
      : '다음 기획 입력 파일(data/youtube/next-episode-input.md)이 없다(npm run next-input)');
  }
  // 2026-11-12 사용자 결정: 합친 아웃라이어 리포트가 예전 댓글·대본 리포트 영상을 다 따라잡으면 예전 코드와 파일을 지운다.
  // 사람이 기억할 일로 남기지 않고, 따라잡은 날 브리핑에 뜨게 한다(브리핑 직후 Claude가 지운다).
  if (dailyLoop?.outlierReportCatchUp === 0 && oldReportFiles > 0) {
    add('old-reports-done', `합친 리포트가 예전 리포트 영상을 다 따라잡았다 — 예전 댓글·대본 리포트 코드와 파일 ${oldReportFiles}개를 지울 차례(knowledge/now.md 계획)`);
  }
  if (episodesMissingInputRef.length) add('brief-input', `BRIEF.md 기획 근거에 "다음 기획 입력" 인용이 없는 새 편: ${episodesMissingInputRef.join(', ')}`);

  const techCrash = techRunCrashProblem(techRunLast);
  if (techCrash) add(techCrash.id, techCrash.text);

  let waiting = [];
  if (y1) {
    const branches = checkY1Branches({now, dailyLoop, ...y1});
    for (const p of branches.problems) add(p.id, p.text);
    waiting = branches.waiting;
  }

  return {ok: problems.length === 0, problems, waiting, lastLoopAt: dailyLoop?.finishedAt || null};
}

const readJson = (path, fallback) => {
  try { return JSON.parse(readFileSync(path, 'utf8').replace(/^﻿/, '')); } catch { return fallback; }
};

/** 파일에서 재료를 모아 판정한다(브리핑 growth-check가 부른다). */
export function loadLoopHealth(projectDir, now = new Date(), {scheduledLoopEnabled = false} = {}) {
  const dataDir = join(projectDir, 'data', 'youtube');
  const catalog = readJson(join(dataDir, 'catalog.json'), {videos: []});
  const patterns = readJson(join(dataDir, 'success-patterns.json'), {entries: []});
  const pillar2Ledger = readJson(join(dataDir, 'competitor-hub-v2', 'ledger.json'), {});
  const videosDir = join(projectDir, 'videos');
  const newBriefs = existsSync(videosDir)
    ? readdirSync(videosDir, {withFileTypes: true}).filter((d) => d.isDirectory()).map((d) => d.name)
      .filter((slug) => Number((slug.match(/^ep(\d+)/i) || [])[1]) >= SOURCES_REQUIRED_FROM_EP && existsSync(join(videosDir, slug, 'BRIEF.md')))
      .map((slug) => ({slug, sources: parsePlanningSources(readFileSync(join(videosDir, slug, 'BRIEF.md'), 'utf8'))}))
    : [];
  const episodesMissingSources = newBriefs.filter((b) => b.sources == null).map((b) => b.slug);
  const episodesMissingInputRef = newBriefs.filter((b) => b.sources != null && !b.sources.inputRef).map((b) => b.slug);
  let nextInputGeneratedAt = null;
  try {
    nextInputGeneratedAt = (readFileSync(join(dataDir, 'next-episode-input.md'), 'utf8').match(/^만든 때: (\S+)/m) || [])[1] || null;
  } catch { /* 파일이 없으면 null로 두고 문제로 알린다 */ }
  // 매일 수집 갈래별 재료(2026-12-05). 대기 목록이 깨졌으면 그 사실을 알린다. 첫 대화 시각은 이 PC의 브리핑 기록에서 읽는다(오늘 날짜일 때만).
  let pending;
  try { pending = loadPending(projectDir); } catch (err) { pending = {error: err.message}; }
  const briefing = readJson(join(dataDir, 'briefing-state.json'), null);
  const firstConversationAt = briefing?.lastBriefingAt || null; // 오늘 날짜인지는 checkNaverAuto가 본다
  return checkLoopHealth({
    now,
    dailyLoop: readLatestLoopReport(projectDir).report, // 이 PC 기록과 담당 PC 공유본 중 더 최근 실행(2026-12-05)
    y1: {store: loadPillar1Store(projectDir), importLog: readJson(join(projectDir, ...STUDIO_IMPORT_LOG_REL.split('/')), null), pending, firstConversationAt},
    analyticsSyncedAt: readJson(join(dataDir, 'analytics-latest.json'), {}).syncedAt || null,
    catalogVideos: catalog.videos || [],
    views7d: readJson(views7dPath(projectDir), {videos: {}}).videos || {},
    audienceDnaUpdatedAt: pillar2Ledger.updatedAt || null,
    competitorsAnalyzedAt: pillar2Ledger.updatedAt || null,
    episodeOutcomes: loadEpisodeOutcomes(projectDir, now),
    successPatternIds: (patterns.entries || []).map((e) => e.videoId || e.id).filter(Boolean),
    episodesMissingSources,
    nextInputGeneratedAt,
    episodesMissingInputRef,
    studioResearch: null,
    oldReportFiles: 0,
    scheduledLoopEnabled,
    pillar2UpdatedAt: pillar2Ledger.updatedAt || null,
    techRunLast: lastAutoTechRun(readTechRunLog()),
  });
}

/**
 * 워크플로우 루프 이상 신호 풀을 순수 수집한다.
 * 문제(고장)가 있으면 urgent 신호, 데이터상 업그레이드 기회가 있으면 upgrade 신호 목록을 돌려준다. 없으면 [].
 */
export function collectWorkflowSignals({
  now = new Date(),
  loopHealth = null,
  dailyLoop = null,
  studioResearch = null,
  koreanTrends = null,
  outlierReports = [],
  transformSheets = [],
  communityPosts = null,
} = {}) {
  if (loopHealth && loopHealth.ok === false && Array.isArray(loopHealth.problems) && loopHealth.problems.length) {
    return loopHealth.problems.map((p) => ({
      area: `자동 루프(${p.id})`,
      severity: 'urgent',
      finding: p.text,
      proposal: '브리핑 직후 해당 단계 로그와 원인을 열어 수정하고 단위 테스트·다음 주기 재소비까지 검증',
    }));
  }

  const candidates = [];

  if (outlierReports.length) {
    const legacy = outlierReports.filter((r) => r?.ratioMethod == null).length;
    const unjudged = outlierReports.filter((r) => r?.analysis?.teachesAdultEnglishSounds == null).length;
    if (legacy > 0) {
      candidates.push({
        area: '배율 일관성(아웃라이어 리포트)',
        severity: 'upgrade',
        finding: `저장된 리포트 ${outlierReports.length}편 중 ${legacy}편이 옛 방식 배수(ratioMethod 없음), ${unjudged}편이 성인 영어 소리 판정 미기입(null) 상태`,
        proposal: '옛 방식 리포트는 참고용으로 격리 유지하고, 실제 기획에 채택하는 영상부터 v2 배수(peer-ratio)와 적합성 판정을 우선 재확인',
      });
    }
  }

  const approvedSheets = transformSheets.filter((s) => s?.status === 'approved');
  const measuredSheets = transformSheets.filter((s) => Array.isArray(s?.results) && s.results.length > 0);
  if (approvedSheets.length > 0 && measuredSheets.length === 0) {
    candidates.push({
      area: '비교 시트 → 성과 학습 환류',
      severity: 'upgrade',
      finding: `승인된 비교 시트 ${approvedSheets.length}장이 있으나 7일 성과가 정산된 시트가 아직 0장이라 시험 변수별 근거 묶음이 비어 있음`,
      proposal: '공개된 시트 영상의 첫 7일 지표가 들어오는 시점에 sheet-outcomes 정산 → next-episode-input 8·9절 환류가 실제 닫히는지 확인',
    });
  }

  // 국내 트렌드는 매일 루프에서 분리(2026-12-03): 파일이 있을 때만 14일 초과 노후 여부만 부드럽게 알린다.
  if (koreanTrends) {
    const trendAge = koreanTrends.collectedAt ? ageMs(koreanTrends.collectedAt, now) : null;
    if (trendAge !== null && trendAge > 14 * D) {
      candidates.push({
        area: '국내·해외 트렌드 레이더',
        severity: 'upgrade',
        finding: `트렌드 데이터(korean-trends.json)가 ${Math.round(trendAge / D)}일째 갱신되지 않음`,
        proposal: '필요 시 npm run korean-trends 실행으로 최신화 확인',
      });
    }
  }

  // 시트 트렌드 검토 누락 알림 (2026-11-23 확정: 화제 사용 강제가 아니라 검토 여부·이유 기록 누락만 확인)
  const cutoffMs = Date.parse(TREND_REVIEW_REQUIRED_AFTER);
  const missingTrendReview = transformSheets.filter((s) => {
    const createdMs = Date.parse(s?.createdAt || '');
    return Number.isFinite(createdMs) && createdMs >= cutoffMs && !s?.trendRef;
  });
  if (missingTrendReview.length) {
    const names = missingTrendReview.map((s) => s.episodeId || s.sourceVideoId || s.topic || '미상').join(', ');
    candidates.push({
      area: '트렌드 검토 기록 누락',
      severity: 'upgrade',
      finding: `2026-11-23 결정 이후 작성된 비교 시트 ${missingTrendReview.length}편(${names})에 트렌드 검토 기록(trendRef)이 빠짐`,
      proposal: '화제 사용을 강제하는 알림이 아니라 검토 누락 점검 — 13·14절을 살핀 결과(활용/미활용 이유)를 시트 trendRef에 기록',
    });
  }

  // 서면 허락 요청(이메일/SNS DM) 회신 대기 알림 (2026-11-23 확정: 이메일은 1단계 공식 Gmail 플러그인 확인 유도)
  const pendingPermissionEmails = [];
  for (const s of transformSheets) {
    for (const c of s?.clipRights?.clips || []) {
      const pm = c?.permissionContact || c?.permissionEmail;
      if (c?.pathway === 'written_permission' && pm?.status === 'sent') {
        const ch = pm.channel === 'dm' ? 'DM' : '메일';
        pendingPermissionEmails.push(`${s.episodeId || s.sourceVideoId || s.topic}(${ch}:${pm.threadId || c.sourceUrl || '미상'})`);
      }
    }
  }
  if (pendingPermissionEmails.length) {
    candidates.push({
      area: '원본 클립 허락 메일 회신 대기',
      severity: 'upgrade',
      finding: `서면 허락 요청 회신 대기 ${pendingPermissionEmails.length}건: ${pendingPermissionEmails.join(', ')}`,
      proposal: '이메일 건은 공식 Gmail 플러그인으로, DM 건은 해당 SNS에서 답장 도착 여부를 확인하고 승인 시 status를 approved로 갱신',
    });
  }

  // 커뮤니티 주간 반응 확인 알림 (공개된 게시물이 있는데 7일 이상 반응 점검이 없을 때만)
  const publishedComm = (Array.isArray(communityPosts?.posts) ? communityPosts.posts : [])
    .filter((p) => p && (p.status === 'posted' || p.status === 'published'));
  if (publishedComm.length > 0) {
    const checkedMs = Date.parse(communityPosts?.reactionsCheckedAt || '');
    if (!Number.isFinite(checkedMs) || now.getTime() - checkedMs > COMMUNITY_CHECK_DAYS * D) {
      candidates.push({
        area: '커뮤니티 주간 반응 확인',
        severity: 'upgrade',
        finding: `공개된 커뮤니티 게시물 ${publishedComm.length}건의 최근 반응 점검이 ${COMMUNITY_CHECK_DAYS}일 이상 지나거나 비어 있음`,
        proposal: '주 1회 유튜브 게시물 탭에서 실제 투표·답변 수를 확인해 반영(0건이면 기획서에는 띄우지 않음)',
      });
    }
  }

  return candidates;
}

/**
 * 현재 워크플로우 루프의 실제 데이터·상태를 점검해 가장 먼저 살필 1가지 문제점과 수정·업그레이드 방안을 돌려준다(2026-11-19 사용자 요청).
 * 순수 함수(테스트 가능). 실제 수치가 없으면 꾸며내지 않고 있는 그대로 보고한다.
 * @returns {{area: string, severity: 'urgent'|'upgrade'|'healthy', finding: string, proposal: string, candidateCount: number}}
 */
export function diagnoseWorkflowLoop(params = {}) {
  const {now = new Date(), loopHealth = null} = params;
  const signals = collectWorkflowSignals(params);

  if (loopHealth && loopHealth.ok === false && Array.isArray(loopHealth.problems) && loopHealth.problems.length) {
    const first = signals[0] || {
      area: `자동 루프(${loopHealth.problems[0].id})`,
      severity: 'urgent',
      finding: loopHealth.problems[0].text,
      proposal: '브리핑 직후 해당 단계 로그와 원인을 열어 수정하고 단위 테스트·다음 주기 재소비까지 검증',
    };
    return {...first, candidateCount: loopHealth.problems.length};
  }

  if (!signals.length) {
    return {
      area: '워크플로우 루프 전반',
      severity: 'healthy',
      finding: '자동 루프·배율·트렌드·시트 연결에서 즉시 조치할 구조적 단절이 관측되지 않음',
      proposal: '다음 공개 영상의 7일 성과 정산과 비교 시트 적용 추적(appliedTo)이 실제 렌더 결과물과 일치하는지 점검',
      candidateCount: 0,
    };
  }

  const daySeed = Math.floor(new Date(now).getTime() / D);
  const picked = signals[Math.abs(daySeed) % signals.length];
  return {...picked, candidateCount: signals.length};
}

/** 디스크 파일에서 재료를 모아 워크플로우 루프 신호 목록을 돌려준다. */
export function loadWorkflowSignals(projectDir, now = new Date(), loopHealth = null) {
  const dataDir = join(projectDir, 'data', 'youtube');
  const readDirJsons = (dir) => (existsSync(dir)
    ? readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => readJson(join(dir, f), null)).filter(Boolean)
    : []);
  return collectWorkflowSignals({
    now,
    loopHealth: loopHealth ?? loadLoopHealth(projectDir, now),
    dailyLoop: readLatestLoopReport(projectDir).report, // 이 PC 기록과 담당 PC 공유본 중 더 최근 실행(2026-12-05)
    studioResearch: readJson(join(dataDir, 'studio-research.json'), null),
    koreanTrends: readJson(join(dataDir, 'korean-trends.json'), null),
    outlierReports: readDirJsons(join(dataDir, 'outlier-reports')),
    transformSheets: readDirJsons(join(dataDir, 'transform-sheets')),
    communityPosts: readJson(join(dataDir, 'community-posts.json'), null),
  });
}

/** 실제 디스크 파일을 읽어 브리핑용 워크플로우 루프 1건 진단을 만든다. */
export function loadWorkflowLoopDiagnosis(projectDir, now = new Date(), loopHealth = null) {
  const dataDir = join(projectDir, 'data', 'youtube');
  const readDirJsons = (dir) => (existsSync(dir)
    ? readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => readJson(join(dir, f), null)).filter(Boolean)
    : []);
  return diagnoseWorkflowLoop({
    now,
    loopHealth: loopHealth ?? loadLoopHealth(projectDir, now),
    dailyLoop: readLatestLoopReport(projectDir).report, // 이 PC 기록과 담당 PC 공유본 중 더 최근 실행(2026-12-05)
    studioResearch: readJson(join(dataDir, 'studio-research.json'), null),
    koreanTrends: readJson(join(dataDir, 'korean-trends.json'), null),
    outlierReports: readDirJsons(join(dataDir, 'outlier-reports')),
    transformSheets: readDirJsons(join(dataDir, 'transform-sheets')),
    communityPosts: readJson(join(dataDir, 'community-posts.json'), null),
  });
}

/**
 * 코드베이스 위생 신호 풀을 순수 수집한다.
 * 후보가 없으면 totalCount: 0을 돌려준다.
 */
export function collectCodebaseHygieneSignals({
  dormantFiles = [],
  staleCopy = [],
  untestedActiveScripts = [],
} = {}) {
  const totalCount = dormantFiles.length + staleCopy.length + untestedActiveScripts.length;
  return {
    dormantFiles: dormantFiles.slice(0, 3), // allow-literal: 상위 3건 요약
    dormantTotal: dormantFiles.length,
    staleCopy: staleCopy.slice(0, 3), // allow-literal: 상위 3건 요약
    staleTotal: staleCopy.length,
    untestedActiveScripts: untestedActiveScripts.slice(0, 3), // allow-literal: 상위 3건 요약
    untestedTotal: untestedActiveScripts.length,
    totalCount,
  };
}

/**
 * 프로젝트 비대화 방지 브리핑 항목(2026-11-19 사용자 요청):
 * 슬로건·워크플로우 루프에 안 맞는 ① 장기 잠적(미참조) 파일 삭제안 1건,
 * ② 불필요·충돌 문구 삭제안 1건, ③ 활성 스크립트 버그 테스트 1안을 실제 파일 기준으로 1안씩 뽑는다.
 */
export function diagnoseCodebaseHygiene({
  now = new Date(),
  dormantFiles = [],
  staleCopy = [],
  untestedActiveScripts = [],
} = {}) {
  const daySeed = Math.floor(new Date(now).getTime() / D);
  const pick = (list) => (list.length ? list[Math.abs(daySeed) % list.length] : null);

  const dormant = pick(dormantFiles);
  const copy = pick(staleCopy);
  const testTarget = pick(untestedActiveScripts);

  return {
    dormantFile: dormant
      ? {
          target: dormant.file,
          finding: dormant.reason || `어디서도 참조되지 않는 미사용 스크립트(${dormant.ageDays != null ? `${dormant.ageDays}일 전 수정` : '미참조'})`,
          proposal: `사용처 최종 확인 후 ${dormant.file} 삭제(또는 legacy/ 이관)`,
          candidateCount: dormantFiles.length,
        }
      : {
          target: '없음',
          finding: '미참조 장기 잠적 스크립트가 관측되지 않음',
          proposal: '유지',
          candidateCount: 0,
        },
    staleCopy: copy
      ? {
          target: `${copy.file}:${copy.line}`,
          finding: `${copy.label} ("${copy.snippet}")`,
          proposal: `${copy.file} ${copy.line}줄의 구 규칙·완료 문구 삭제/정리`,
          candidateCount: staleCopy.length,
        }
      : {
          target: '없음',
          finding: '슬로건·규칙과 충돌하는 구 문구가 관측되지 않음',
          proposal: '유지',
          candidateCount: 0,
        },
    bugTest: testTarget
      ? {
          target: testTarget.file,
          finding: `package.json·다른 스크립트에서 실제 호출되나 scripts/tests/에 단위 테스트 0건(${testTarget.lines ?? '?'}줄)`,
          proposal: `${testTarget.file} 핵심 분기·오류 경계 단위 테스트 1안 추가`,
          candidateCount: untestedActiveScripts.length,
        }
      : {
          target: '없음',
          finding: '활성 스크립트 모두 테스트에서 참조 중',
          proposal: '기존 회귀 테스트 유지',
          candidateCount: 0,
        },
  };
}

const STALE_COPY_TARGETS = [
  '.agents/skills/episode-planning/SKILL.md',
  '.claude/skills/episode-planning/SKILL.md',
  'knowledge/now.md',
  'knowledge/playbooks/comparison-sheet-playbook.md',
  'knowledge/thumbnail-strategy.md',
];

const STALE_COPY_RULES = [
  {label: '폐지된 5단어 이하 고정 공식 잔존', re: /5단어 이하[^\n]*제한/, skipRe: /폐지|금지|없앤|삭제|경계|사례|함정/},
  {label: '폐지된 모바일 100px 테스트 잔존', re: /모바일\s*100px/, skipRe: /폐지|금지|없앤|삭제/},
  {label: '폐지된 예상 CTR 예측기 잔존', re: /예상\s*CTR\s*예측기/, skipRe: /폐지|금지|없앤|삭제|틀려/},
  {label: '끝난 할 일([x]) 미삭제 잔존', re: /^- \[x\] /i, onlyFile: 'knowledge/now.md'},
];

/** 실제 디스크를 스캔해 후보 배열들을 모은다. */
export function scanCodebaseHygiene(projectDir, now = new Date()) {
  const scriptsDir = join(projectDir, 'scripts');
  const testsDir = join(scriptsDir, 'tests');
  const readText = (p) => {
    try { return existsSync(p) ? readFileSync(p, 'utf8') : ''; } catch { return ''; }
  };

  const scriptFiles = existsSync(scriptsDir)
    ? readdirSync(scriptsDir).filter((f) => f.endsWith('.mjs')).sort()
    : [];
  const testFiles = existsSync(testsDir)
    ? readdirSync(testsDir).filter((f) => f.endsWith('.test.mjs')).sort()
    : [];

  const pkgText = readText(join(projectDir, 'package.json'));
  const hooksDir = join(projectDir, '.githooks');
  const hooksText = existsSync(hooksDir)
    ? readdirSync(hooksDir).map((f) => readText(join(hooksDir, f))).join('\n')
    : '';
  const claudeDir = join(projectDir, '.claude');
  const claudeSettings = readText(join(claudeDir, 'settings.json')) + '\n' + readText(join(claudeDir, 'settings.local.json'));
  const testCorpus = testFiles.map((f) => readText(join(testsDir, f))).join('\n');
  const scriptBodies = scriptFiles.map((f) => ({name: f, body: readText(join(scriptsDir, f))}));

  const dormantFiles = [];
  const untestedActiveScripts = [];
  const nowMs = new Date(now).getTime();

  for (const {name, body} of scriptBodies) {
    const inTests = testCorpus.includes(name);
    const inPkgOrHooks = pkgText.includes(name) || hooksText.includes(name) || claudeSettings.includes(name);
    const inOtherScripts = scriptBodies.some((other) => other.name !== name && other.body.includes(name));
    const isReferenced = inPkgOrHooks || inOtherScripts;

    if (!isReferenced && !inTests) {
      let ageDays = null;
      try {
        ageDays = Math.max(0, Math.floor((nowMs - statSync(join(scriptsDir, name)).mtimeMs) / D));
      } catch {}
      const isOneOffEp = /^build-ep\d+|^render-ep\d+|^gen-ep\d+/i.test(name);
      dormantFiles.push({
        file: `scripts/${name}`,
        ageDays,
        reason: isOneOffEp
          ? `일회성 과거 에피소드 스크립트(참조 0곳${ageDays != null ? `, ${ageDays}일 전 수정` : ''})`
          : `package.json·스크립트·테스트 어디서도 미참조(${ageDays != null ? `${ageDays}일 전 수정` : '참조 0곳'})`,
      });
    } else if (isReferenced && !inTests) {
      untestedActiveScripts.push({
        file: `scripts/${name}`,
        lines: body.split(/\r?\n/).length,
      });
    }
  }

  const staleCopy = [];
  for (const rel of STALE_COPY_TARGETS) {
    const text = readText(join(projectDir, rel));
    if (!text) continue;
    const lines = text.split(/\r?\n/);
    lines.forEach((line, idx) => {
      for (const rule of STALE_COPY_RULES) {
        if (rule.onlyFile && rule.onlyFile !== rel) continue;
        if (rule.skipRe && rule.skipRe.test(line)) continue;
        if (rule.re.test(line)) {
          staleCopy.push({
            file: rel,
            line: idx + 1,
            label: rule.label,
            snippet: line.trim().slice(0, 60),
          });
        }
      }
    });
  }

  return {dormantFiles, staleCopy, untestedActiveScripts};
}

/** 실제 디스크를 스캔해 장기 잠적 파일·불필요 문구·버그 테스트 1안씩을 만든다. */
export function loadCodebaseHygieneDiagnosis(projectDir, now = new Date()) {
  const {dormantFiles, staleCopy, untestedActiveScripts} = scanCodebaseHygiene(projectDir, now);
  return diagnoseCodebaseHygiene({now, dormantFiles, staleCopy, untestedActiveScripts});
}

/**
 * 실제 디스크를 스캔해 코드베이스 위생 신호 풀 전체를 모은다.
 */
export function loadCodebaseHygieneSignals(projectDir, now = new Date()) {
  const {dormantFiles, staleCopy, untestedActiveScripts} = scanCodebaseHygiene(projectDir, now);
  return collectCodebaseHygieneSignals({dormantFiles, staleCopy, untestedActiveScripts});
}

/**
 * 아침 브리핑용 데이터 워크플로우 알림판(2026-12-03 3차 정비):
 * - 할 일이 있을 때만 2~3줄(기둥 1·2 상태·조사탭 차례, 냉장 보관 대기 용량, 영어블로그·커뮤니티 후보)로 띄운다.
 * - 모두 정상이면 1줄로 접는다.
 */
export function buildDataWorkflowBoard(projectDir, now = new Date()) {
  const p1 = loadPillar1Store(projectDir);
  const hubItems = loadHubItems(projectDir);
  const audienceNeeds = loadHubAudienceNeeds(projectDir);
  const coldTargets = findColdArchiveTargets(projectDir, {now});
  const coldBytes = coldTargets.reduce((sum, t) => sum + (Number(t.size) || 0), 0);
  const coldMb = Math.round((coldBytes / (1024 * 1024)) * 10) / 10;

  const ledger = readJson(join(projectDir, 'data', 'youtube', 'competitor-hub-v2', 'ledger.json'), {});
  const engPosts = readJson(join(projectDir, 'data', 'blog', 'english-posts.json'), []);
  const engCandidates = Array.isArray(engPosts) ? engPosts.filter((p) => p?.status === 'candidate').length : 0;
  const commStore = readJson(join(projectDir, 'data', 'youtube', 'community-posts.json'), {posts: []});
  const commCandidates = (commStore?.posts || []).filter((p) => p?.status === 'candidate').length;

  const shortsCount = hubItems.filter((i) => i?.format === '쇼츠').length;
  const lowCount = hubItems.filter((i) => i?.ratio?.outlierRatio != null && Number(i.ratio.outlierRatio) < 1.5).length;
  const p1Tags = new Set((p1.seeds || []).map((s) => s?.tag || '유튜브'));
  const missingTags = ['유튜브', '가전블로그', '영어블로그'].filter((t) => !p1Tags.has(t));

  const actionItems = [];
  const p2AgeDays = ledger?.updatedAt ? Math.floor(ageMs(ledger.updatedAt, now) / D) : Infinity;
  if (missingTags.length > 0 || p2AgeDays > PILLAR2_FRESH_DAYS || shortsCount === 0 || lowCount === 0) {
    // 조사탭 상태는 지도와 같은 판정(studioImportToday)을 쓴다(2026-12-06: 날짜 홀짝으로 "오늘 ○○ 차례"를 띄워 다른 PC가 이미 쌓은 날에도 또 하라고 했다).
    const today = studioImportToday({now, log: readJson(join(projectDir, ...STUDIO_IMPORT_LOG_REL.split('/')), null)});
    const studioState = today.done ? `오늘 조사탭은 ${today.last.pc}가 ${today.last.time}에 쌓음` : '오늘 조사탭 아직(대표님 차례)';
    actionItems.push(
      `기둥 1·2 보충: 키워드 ${p1.seeds.length}건${missingTags.length ? `(누락: ${missingTags.join('·')})` : ''} · 경쟁 허브 ${hubItems.length}편(쇼츠 ${shortsCount}·저배수 ${lowCount}) — ${studioState}`,
    );
  }
  if (coldTargets.length > 0) {
    actionItems.push(`냉장 보관 대기: ${coldTargets.length}개 파일(${coldMb}MB) 드라이브 이관 대기 중`);
  }
  if (engCandidates > 0 || commCandidates > 0) {
    actionItems.push(`4채널 후보 대기: 영어 블로그 후보 ${engCandidates}건 · 커뮤니티 3초 퀴즈 후보 ${commCandidates}건 (커뮤니티는 AI가 써서 바로 예약 · 대표님 승인 없음)`);
  }

  const healthy = actionItems.length === 0;
  const lines = healthy
    ? [`데이터 워크플로우 정상 (키워드 ${(p1.seeds || []).length}건 · 경쟁 허브 ${hubItems.length}편 · 시청자 고민 ${audienceNeeds.length}건 · 냉장 보관 대기 0MB)`]
    : actionItems.slice(0, 3);

  return {
    healthy,
    lines,
    summary: {
      pillar1Seeds: (p1.seeds || []).length,
      pillar2Items: hubItems.length,
      shortsCount,
      lowCount,
      audienceNeedsCount: audienceNeeds.length,
      coldTargetsCount: coldTargets.length,
      coldMb,
      engCandidates,
      commCandidates,
    },
  };
}
