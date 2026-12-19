#!/usr/bin/env node
// 매일 한 번 도는 채널 성장 루프 (2026-11-11, knowledge/youtube-operations.md 2절 4항 "자동화 우선 원칙").
// 사람이 대화를 열지 않아도 데이터 수집 → 7일 판정 → 경쟁 채널 상태 반영 → 시청자 고민 누적이 돌게 한다.
// 윈도우 작업 스케줄러가 매일 새벽에 부른다(등록: scripts/register-daily-loop.ps1). 손으로 돌려도 된다:
//   node scripts/daily-loop.mjs
//
// 하는 일 (모두 대시보드 서버의 기존 통로를 쓴다 — 같은 파일을 두 곳에서 동시에 쓰지 않기 위해):
//   0. 다른 PC에서 고친 코드를 먼저 받는다(codePull, scripts/safe-pull.mjs, 2026-12-05). 막히면 지금 코드로 계속 돈다.
//   1. 대시보드가 꺼져 있으면 켠다.
//   2. 매일: POST /api/sync (유튜브 동기화 + 7일 조회 받기 + 7일 판정 → 경쟁 채널 상태)
//   3. 매일: 기둥 1 키워드 갱신(scripts/pillar1-keywords.mjs, 14일 캐시)
//   4. 매일: 기둥 2 경쟁 허브 수집·댓글 분석(scripts/pillar2-competitor-hub.mjs → data/youtube/competitor-hub-v2/)
//      (12/03 정비로 옛 경쟁 채널 수집·시청자 고민 댓글 분석 단계는 없어졌다. decideDailySteps의 두 칸은 기록용으로만 남는다.)
//   5. 대시보드 실제 데이터 통로 5개 점검 + 단위 테스트 + 대시보드 화면 검사(프로그램 전체 점검을 코드가 대신, 토큰 0)
//   6. 모은 데이터를 깃에 올린다(dataSync, 루프 담당 PC만, scripts/loop-data-sync.mjs).
//      올리기 직전에 실행 결과 공유본(data/youtube/daily-loop-shared.json, scripts/loop-report.mjs)을 남겨 같이 올린다(2026-12-05).
//   7. 결과를 data/youtube/daily-loop.json 에 남긴다 → 시작 브리핑의 scripts/loop-health.mjs가 판정한다
//      (다른 PC는 공유본과 견줘 더 최근 실행을 본다).

import {execFile, spawn} from 'node:child_process';
import {existsSync, readFileSync, writeFileSync, openSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {LOOP_RUN_RECORD, isLoopRunActive, readLoopRunRecord, writeLoopRunRecord} from './loop-report.mjs';
import {createSandboxDir, removeTempDirSafe, SANDBOX_TIMEOUT_MARGIN_MS} from './test-temp-sandbox.mjs';

export const COMPETITOR_REFRESH_DAYS = 7;
export const AUDIENCE_REFRESH_DAYS = 14;
export const COLD_ARCHIVE_INTERVAL_DAYS = 7; // allow-literal: 주 1회 자동 냉장 보관(3차 정비)
export const DAILY_LOOP_UNIT_TEST_TIMEOUT_MS = 10 * 60 * 1000; // allow-literal: 단위 테스트 전체 실행 제한 10분(2026-12-19 실측 341초로 기존 5분 초과, commit-guard와 통일)
const DAY_MS = 24 * 60 * 60 * 1000;

const olderThan = (iso, days, now) => !iso || !Number.isFinite(new Date(iso).getTime()) || now - new Date(iso) > days * DAY_MS;

export function decideDailySteps({now = new Date(), competitorsAnalyzedAt = null, audienceDnaUpdatedAt = null}) {
  return {
    sync: true,
    competitors: olderThan(competitorsAnalyzedAt, COMPETITOR_REFRESH_DAYS, now),
    audience: olderThan(audienceDnaUpdatedAt, AUDIENCE_REFRESH_DAYS, now),
  };
}

/** 12/17 브랜드 1안 다이어트: 기본은 썸네일 사례 수집·사용 기록 동기화를 건너뛰고 IHM_PACKAGING_CASES=1일 때만 켠다. */
export function packagingCasesEnabled(env = process.env) {
  return env?.IHM_PACKAGING_CASES === '1';
}

// 대시보드가 실제 데이터를 제대로 내보내는지 — 화면 검사(test-client-syntax)는 연습용 데이터로 그리므로
// 실제 통로가 오류를 내도 모른다(2026-11-11 사용자 지적: "자동 루프 검사는 대시보드 내용도 포함").
// 검색(search.list)은 부르지 않아 유튜브 사용량이 들지 않는다.
export const DASHBOARD_CHECKS = Object.freeze([
  {path: '/api/dashboard', has: (b) => !!b?.channel && Array.isArray(b?.recentVideos) && b.recentVideos.length > 0},
  {path: '/api/episodes/summary', has: (b) => Array.isArray(b) && b.length > 0},
  {path: '/api/hub-v2', has: (b) => Array.isArray(b?.pillar1?.seeds) && Array.isArray(b?.pillar2?.items)},
  {path: '/api/thumb-feed/packages', has: (b) => Array.isArray(b?.packages) && b.packages.length > 0},
  // 2026-11-12: 다음 기획 입력 카드와 따로 열리는 화면들. HTML 화면은 글자로 받아 제목이 있는지 본다.
  {path: '/api/next-input', has: (b) => Array.isArray(b?.outcomes) && !!b?.comparisons},
  {path: '/next-input', html: true, has: (t) => typeof t === 'string' && t.includes('다음 기획 입력')},
  {path: '/transform-sheets', html: true, has: (t) => typeof t === 'string' && t.includes('비교 시트')},
]);

/** @param {{path:string,status:number,body:any}[]} responses */
export function dashboardApiProblems(responses = []) {
  const problems = [];
  for (const check of DASHBOARD_CHECKS) {
    const r = responses.find((x) => x.path === check.path);
    if (!r) problems.push(`${check.path} 응답 없음`);
    else if (r.status !== 200) problems.push(`${check.path} 오류 ${r.status}${r.body?.error ? ' (' + String(r.body.error).slice(0, 60) + ')' : ''}`);
    else if (!check.has(r.body)) problems.push(`${check.path} 내용이 비어 있음`);
  }
  return problems;
}

// ---- 실행부 ----------------------------------------------------------------

const projectDir = dirname(dirname(fileURLToPath(import.meta.url)));
const dataDir = join(projectDir, 'data', 'youtube');
const base = 'http://localhost:3001';
const readJson = (path, fallback) => {
  try { return JSON.parse(readFileSync(path, 'utf8').replace(/^﻿/, '')); } catch { return fallback; }
};

async function serverUp() {
  try { return (await fetch(`${base}/`, {signal: AbortSignal.timeout(3000)})).ok; } catch { return false; }
}

async function ensureServer() {
  if (await serverUp()) return '이미 켜져 있음';
  const log = openSync(join(dataDir, 'daily-loop-server.log'), 'a');
  const child = spawn(process.execPath, ['scripts/youtube-analytics-server.mjs'], {
    cwd: projectDir, detached: true, stdio: ['ignore', log, log], windowsHide: true,
  });
  child.unref();
  for (let i = 0; i < 60; i += 1) {
    await new Promise((r) => setTimeout(r, 1000));
    if (await serverUp()) return '켰음';
  }
  throw new Error('대시보드를 켜지 못했습니다');
}

async function post(path, body, timeoutMs) {
  const res = await fetch(`${base}${path}`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(body || {}),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
  return data;
}

async function run() {
  const now = new Date();
  const report = {startedAt: now.toISOString(), steps: {}};
  const step = async (name, fn) => {
    try { report.steps[name] = {ok: true, result: await fn()}; } catch (err) { report.steps[name] = {ok: false, error: err.message}; }
  };

  // 겹쳐 돌기 막기(2026-12-18): 앞 실행이 아직 돌고 있으면(끝 표시 없음·3시간 안·프로세스 살아 있음) 아무 단계도 안 돌리고 기록도 안 덮어쓴다.
  const prevRun = readLoopRunRecord(projectDir);
  if (isLoopRunActive(prevRun)) {
    console.log(JSON.stringify({skipped: 'already-running', record: LOOP_RUN_RECORD, prev: prevRun}));
    return {startedAt: report.startedAt, ok: true, skipped: 'already-running', steps: {}};
  }
  const runRecord = {pid: process.pid, startedAt: report.startedAt, trigger: process.env.IHM_LOOP_TRIGGER || 'schedule'};
  writeLoopRunRecord(projectDir, runRecord);

  // 다른 PC에서 고쳐 올린 코드를 먼저 받아, 오늘 새벽 수집과 자동 검사가 최신 코드로 돌게 한다(2026-12-05).
  // 전에는 집 PC에서 대화를 열어야만 받아서, 노트북에서 고친 것이 하루 늦게 검사됐다. 받기가 막혀도 루프는 지금 코드로 계속 돈다.
  await step('codePull', async () => {
    const {safePull, describeResult} = await import('./safe-pull.mjs');
    const r = await safePull({projectDir});
    if (r.ok === false) throw new Error(describeResult(r));
    return {upToDate: Boolean(r.upToDate), restored: r.restored?.length || 0, skipped: r.skipped || null};
  });
  await step('server', ensureServer);
  await step('gitHooks', async () => {
    const {ensureGitHooks} = await import('./ensure-git-hooks.mjs');
    const result = ensureGitHooks(projectDir);
    if (result.startsWith('실패')) throw new Error(`커밋 전 자동 검사 켜기 ${result}`);
    return result;
  });
  // PC마다 다른 AI 개인 설정·훅이 실제로 도는지(묶음 6): 어긋나면 지도 '지금 고칠 곳'에 뜬다. 실패해도 루프는 계속.
  await step('pcSetup', async () => {
    const {runPcSetup, saveSetupStatus} = await import('./pc-setup.mjs');
    const status = await runPcSetup({projectDir});
    saveSetupStatus(projectDir, status);
    return {pc: status.pc, bad: Object.entries(status.items).filter(([, v]) => !v.ok).map(([id]) => id)};
  });
  // 제미나이 명령줄(agy -p) 화면 없이 띄우기 허용 문장이 공식 FAQ에 남아 있는지 매일 확인한다(2026-12-14 묶음 2-4).
  await step('agyTerms', async () => {
    const {checkTerms} = await import('./agy-terms-watch.mjs');
    const r = await checkTerms({projectDir});
    if (r.ok === false) {
      throw new Error(`제미나이 띄우기 약관 문장이 공식 안내에서 사라짐(${(r.missing || []).join(' / ')}) — 검사·구현 띄우기를 멈췄습니다. 대표님 확인 필요`);
    }
    if (r.ok === null) return {ok: null, reason: r.reason, lastOkAt: r.lastOkAt};
    return {ok: true, checkedAt: r.checkedAt};
  });

  const prevLoop = readJson(join(dataDir, 'daily-loop.json'), {});
  const hubLedger = readJson(join(dataDir, 'competitor-hub-v2', 'ledger.json'), {});
  const plan = decideDailySteps({
    now,
    competitorsAnalyzedAt: hubLedger.updatedAt || null,
    audienceDnaUpdatedAt: hubLedger.updatedAt || null,
  });
  report.plan = plan;

  await step('sync', async () => {
    const r = await post('/api/sync', {}, 10 * 60 * 1000);
    return {d7: r.d7 || null};
  });

  // 공개 후 자동 사후 관리(2026-11-20): 재생목록 오분류/누락 교정 + 신규 영상 고정 댓글 자동 게시 + 쇼츠 관련 동영상 자동 연결 + 4채널 후보 등록
  await step('postPublish', async () => {
    const {runPostPublishPipeline} = await import('./post-publish-pipeline.mjs');
    return runPostPublishPipeline({projectDir, now: new Date(), pinComments: true}); // 고정 댓글 고정 누르기는 새벽 루프에서만(1편씩)
  });

  // 기둥 1(키워드·롱테일 14일 캐시) 3채널 자동 갱신(정각 안전선 준수: 크롬 자동완성 제외).
  await step('pillar1', async () => {
    const {runPillar1DailyRefresh} = await import('./pillar1-keywords.mjs');
    return runPillar1DailyRefresh({projectDir, now: new Date(), skipNaverBrowser: true});
  });

  // 기둥 2(경쟁 허브 v2) 1시 자동 수집(2026-12-03/04): 기둥 1 유튜브 키워드 순환 + 쇼츠·롱폼 일별 교차 + 고배수 3배↑·저배수 대조군 선별.
  await step('pillar2Hub', async () => {
    const {runPillar2Hub, pickDailyFormatPreference, pickDailyPillar1Keywords} = await import('./pillar2-competitor-hub.mjs');
    // 분석 대기 목록(대표님이 낮에 넣은 조사탭 영상)을 평소 수집보다 먼저 중요한 순으로 10편만 분석한다(2026-12-05, 12/06 조금씩).
    // 이 PC가 유튜브에 막혀 쉬는 중이면 건너뛰고, 자막 받기가 막히면 이 PC를 3시간 쉬게 한다. 오류가 나도 평소 수집은 계속한다.
    let pending = {pendingDone: 0, pendingDropped: [], pendingLeft: 0, router: null, blocked: false, error: null};
    let restingBlocked = false;
    try {
      const {runHubDrip, DAWN_BATCH} = await import('./hub-drip.mjs');
      const drip = await runHubDrip({projectDir, maxItems: DAWN_BATCH, now: new Date(), runHub: runPillar2Hub});
      restingBlocked = drip.skippedReason === '쉬는 중' || drip.blocked;
      pending = {
        pendingDone: drip.done,
        pendingDropped: drip.result?.pendingDropped || [],
        pendingLeft: drip.left,
        router: drip.result?.router || null,
        blocked: drip.blocked,
        error: drip.error,
      };
      if (drip.skippedReason) pending.skippedReason = drip.skippedReason;
    } catch (err) {
      pending.error = `분석 대기 처리 실패: ${err.message}`;
    }
    const keywords = pickDailyPillar1Keywords(projectDir, now, 2);
    const formatPreference = pickDailyFormatPreference(now);
    const {analysisRouter, ...res} = await runPillar2Hub({keywords, limit: 2, minOutlierRatio: 3, formatPreference, now: new Date(), analysisRouter: pending.router, stopOnTranscriptBlock: true}); // allow-literal: 1시 자동 고배수 선별 최소 배수 기준(3배)
    // 평소 수집에서 자막이 막혔다면 이 PC를 쉬게 해 낮 동안 서버 drip이 곧바로 또 요청하지 않게 한다.
    if (res.transcriptBlocked && !restingBlocked) {
      try { (await import('./hub-drip.mjs')).recordDripBlock({now: new Date()}); } catch { /* 쉬기 기록 실패는 수집 결과에 영향 없음 */ }
    }
    return {...res, pendingDone: pending.pendingDone, pendingDropped: pending.pendingDropped.length, pendingLeft: pending.pendingLeft, blocked: Boolean(pending.blocked || res.transcriptBlocked), ...(pending.skippedReason ? {pendingSkipped: pending.skippedReason} : {}), ...(pending.error ? {pendingError: pending.error} : {})};
  });

  // 영상별 전체 기간 시청률·구독 수치를 받는다(2026-11-13). 기준선이 기간 밖 영상을 못 쓰던 문제를 없앤다. 한 번에 일부씩, 14일마다 새로 받는다.
  await step('lifetime', async () => {
    const {collectLifetime} = await import('./video-lifetime.mjs');
    const r = await collectLifetime({now: new Date()});
    if (r.failed.length && !r.saved) throw new Error(`전체 기간 수치 수집 실패: ${r.failed[0]}`);
    return r;
  });
  // 쇼츠 관련 동영상 링크로 롱폼에 유입된 일별 조회수를 모은다(2026-12-17 묶음 3).
  await step('shortsLinkTraffic', async () => {
    const {collectShortsLinkTraffic} = await import('./shorts-link-traffic.mjs');
    const r = await collectShortsLinkTraffic({now: new Date()});
    if (r.failed.length && !r.saved) throw new Error(`쇼츠 링크 유입 수집 실패: ${r.failed[0]}`);
    return r;
  });

  // 나라별 시청 비율(최근 28일·90일)을 7일마다 받는다(2026-11-16). 외국 시청자가 있는지 보고 번역(제목·설명·자막) 가치를 정한다.
  await step('audienceCountries', async () => {
    const {collectAudienceCountries} = await import('./audience-countries.mjs');
    return collectAudienceCountries({now: new Date()});
  });

  // 유튜브 스튜디오 고급 모드의 영상별 표(노출수·클릭률·신규/재방문 시청자·계속 시청함)를 7일·28일·전체로 받는다(2026-11-13). API에 없는 값이다.
  // Studio-Automation 크롬(채널 소유 계정 로그인)이 필요하다. 로그인이 풀리면 이 단계가 실패해 자동 루프 점검이 알려 준다.
  await step('studioExport', async () => {
    const {collectStudioMetrics} = await import('./studio-export.mjs');
    return collectStudioMetrics({now: new Date()});
  });

  // 영상별 공개 첫 7일 썸네일 노출수·클릭률(스튜디오 날짜 표, 2026-11-13). 새 영상부터 하루 일부씩 받고, 기준선(롱폼)과 비교 시트 정산이 쓴다.
  await step('studioFirst7d', async () => {
    const {collectStudioFirst7d} = await import('./studio-first7d.mjs');
    return collectStudioFirst7d({now: new Date()});
  });

  // 스튜디오 콘텐츠 목록의 "A/B 테스트 실행 중/완료됨" 표시(2026-11-13). 테스트를 건 영상의 첫 7일 클릭률은 시안이 섞인 값이라 기준선·시트 근거에 표시한다.
  await step('studioAbTests', async () => {
    const {collectAbTests} = await import('./studio-ab-tests.mjs');
    return collectAbTests({now: new Date()});
  });

  // 첫 7일 수치가 생긴 영상의 결과를 비교 시트에 더한다(2026-11-13, 근거 누적). 이 영상이 들어가기 전의 기준선으로 판정해야 해서 baselines 단계보다 먼저 돈다.
  await step('sheetOutcomes', async () => {
    const {runSettle} = await import('./sheet-outcomes.mjs');
    return runSettle({now: new Date()});
  });

  // 기준선(형식·지표별 현재 최고 기록)을 새로 계산한다(2026-11-13, knowledge/decisions/2026-11-13-experiment-loop.md).
  // 챔피언이 바뀌면 이전 챔피언은 history에 더해진다. 우리 채널에는 "성공"이라는 말을 쓰지 않는다.
  await step('baselines', async () => {
    const {buildFromDisk} = await import('./baseline.mjs');
    const r = buildFromDisk({now: new Date()});
    const views = r.formats.SHORTS.metrics.views7d;
    return {shortsViews7dBaseline: views.champion?.value ?? null, shortsViews7dN: views.n, history: r.history.length};
  });

  // 2축 성과 되먹임(최근 90일 최고 ±20% 유동선 × 시청 지속) 및 경쟁 허브 3중 방어 갱신(2026-12-04).
  await step('outcomeFeedback', async () => {
    const {runOutcomeFeedbackSync} = await import('./outcome-feedback.mjs');
    const res = await runOutcomeFeedbackSync(projectDir, new Date());
    return {recordedCount: res.recordedCount, counts: res.counts, channelDefenseCount: res.channelDefenseCount};
  });

  // 성적 장부(2026-12-06): 공개한 영상 한 편 = 한 줄로 넣은 재료·7일 결과·판정 두 가지를 나란히 적는다. 2축 판정(위 단계)이 새로 써진 뒤에 돌려야 어제 판정이 안 남는다.
  await step('episodeLedger', async () => {
    const {loadAndWriteEpisodeLedger} = await import('./episode-ledger.mjs');
    const {videos, withIngredients, withResults, disagree, wrote} = loadAndWriteEpisodeLedger(projectDir, new Date());
    return {videos, withIngredients, withResults, disagree, wrote};
  });

  // 주 1회 자동 냉장 보관(드라이브 연결·용량 검증 유지, 미연결 시 안전하게 건너뜀).
  await step('coldArchive', async () => {
    const lastRanAt = prevLoop?.steps?.coldArchive?.result?.ranAt || null;
    if (!olderThan(lastRanAt, COLD_ARCHIVE_INTERVAL_DAYS, now)) {
      return {skipped: true, reason: 'within-7d-interval', lastRanAt};
    }
    const {archiveColdMedia} = await import('./archive-cold-media.mjs');
    const res = archiveColdMedia({projectDir, now: new Date()});
    if (!res.ok && res.reason === 'drive-not-found') {
      return {skipped: true, reason: 'drive-not-found', targetsCount: res.targetsCount, totalBytes: res.totalBytes};
    }
    return {ranAt: now.toISOString(), movedCount: res.movedCount, movedBytes: res.movedBytes, targetsCount: res.targetsCount};
  });

  // 영상별 시청 유지 곡선(이탈 지점)을 받는다(2026-11-13). 조회가 충분한 영상만, 한 번에 일부씩, 14일마다 새로 받는다.
  await step('retention', async () => {
    const {collect} = await import('./retention-curves.mjs');
    const r = await collect({now: new Date()});
    if (r.failed.length && !r.saved) throw new Error(`이탈 곡선 수집 실패: ${r.failed[0]}`);
    return r;
  });

  // 썸네일·제목 사례집 자동 수집(2026-12-01): 이웃 분야 개인·팀 유튜버 채널에서 평소 대비 크게 터진 영상과
  // 같은 채널 덜 된 대조 영상 짝을 뽑아, 썸네일·시너지 덕인지 인기 주제 덕인지 분석해 사례집에 쌓는다.
  await step('packagingCases', async () => {
    if (!packagingCasesEnabled()) {
      return {skipped: true, reason: '기본 꺼짐(12/17 브랜드 1안 다이어트) · 켜려면 IHM_PACKAGING_CASES=1'};
    }
    const {collectPackagingCases} = await import('./collect-packaging-cases.mjs');
    const collected = await collectPackagingCases({projectDir, now: new Date()});
    const {syncCaseUsageFromDisk} = await import('./packaging-cases.mjs');
    const usage = syncCaseUsageFromDisk({
      casesFile: join(dataDir, 'packaging-cases.json'),
      sheetsDir: join(dataDir, 'transform-sheets'),
    });
    return {...collected, usage};
  });

  // 영어 블로그 구글 서치 콘솔 실측을 먼저 갱신한다(2026-12-02).
  await step('englishSearchConsole', async () => {
    const {collectEnglishSearchConsole} = await import('./blog/search-console.mjs');
    const r = await collectEnglishSearchConsole({projectDir, now: new Date()});
    return {pages: r.pages?.length || 0, queries: r.queries?.length || 0, clicks: r.totals?.clicks || 0};
  });

  // 블로그 Clarity 글별 스크롤 깊이·머문 시간·들어온 곳을 매일 받아 쌓고 글 구간 지도를 7일마다 다시 잰다(2026-12-14 묶음 3).
  // 루프 담당 PC만 받는다(다른 PC가 같은 파일을 따로 쌓아 부딪히지 않게). 방문이 글 한 편 100회 전이면 판정은 '보류'. 하루 호출 한도(10번) 보호로 블로그당 4번 상한.
  await step('blogClarity', async () => {
    const {decideHost} = await import('./loop-data-sync.mjs');
    const {hostname} = await import('node:os');
    if (!decideHost(projectDir, hostname()).allowed) return {skipped: 'not-loop-host'};
    const {runClarityDaily} = await import('./blog/clarity-daily.mjs');
    const r = await runClarityDaily({projectDir, now: new Date()});
    if (r.errors.length) throw new Error(r.errors.join(' / ').slice(0, 300));
    return {collect: r.collect, maps: r.maps};
  });

  // 블로그 애드센스 28일 보고를 매일 받아 클릭 급증(실수 클릭 의심)을 알린다(2026-12-14 묶음 4 가벼운 판). 알리기만 한다.
  // 루프 담당 PC만(blogClarity와 같은 모양). 로그인 토큰이 없거나 만료면 단계 실패로 남아 루프 점검에 뜬다.
  // 돌려주는 값에는 수집 기간·경보 개수·종류만 — 수익·클릭·노출 숫자는 넣지 않는다(루프 기록은 git에 올라감).
  await step('blogAdsense', async () => {
    const {decideHost} = await import('./loop-data-sync.mjs');
    const {hostname} = await import('node:os');
    if (!decideHost(projectDir, hostname()).allowed) return {skipped: 'not-loop-host'};
    const {runAdsenseDaily} = await import('./blog/ad-watch.mjs');
    return runAdsenseDaily({projectDir, now: new Date()});
  });

  // 네이버 API 허브 검색어트렌드 계절 선점(2026-12-08, 14일 캐시로 월 2회만 실제 호출, 키 없으면 안전 건너뜀).
  await step('naverTrends', async () => {
    const {collectQueueSeasonalTrends} = await import('./blog/naver-api-hub.mjs');
    const r = await collectQueueSeasonalTrends({projectDir, now: new Date()});
    return {
      ok: r.ok,
      skipped: Boolean(r.skipped),
      reason: r.reason || null,
      apiCalls: r.apiCalls || 0,
      topRising: (r.topRising || []).slice(0, 3).map((x) => x.targetKeyword),
    };
  });

  // 가전 블로그 대기열 상위 글 빈틈 3개 자동 보충(2026-12-10, 미수집 항목만 90일 캐시, 키 없으면 안전 건너뜀).
  await step('blogTopPostGaps', async () => {
    const {collectMissingQueueTopPostGaps} = await import('./blog/top-posts-gaps.mjs');
    const r = await collectMissingQueueTopPostGaps({projectDir, now: new Date()});
    return {
      ok: r.ok,
      collected: r.collected.length,
      cached: r.cached.length,
      skipped: r.skipped.length,
      blocked: Boolean(r.blocked),
    };
  });

  // 모은 데이터를 다음 기획의 출발점 한 장으로 만든다(2026-11-12, knowledge/data-consumption-map.md).
  // 동기화·시청자 고민 분석이 끝난 뒤에 만들어야 오늘 데이터가 들어간다.
  await step('nextInput', async () => {
    const {writeNextEpisodeInput} = await import('./next-episode-input.mjs');
    const markdown = writeNextEpisodeInput(projectDir, new Date());
    return {lines: markdown.split('\n').length};
  });

  // 매일 새벽 추천 후보 2~3개 + 권장 공개 시기를 뽑아 둔다(제안 전용, 대기열·시트 자동 수정 없음, 2026-12-15).
  await step('planningAutoPicks', async () => {
    const {writeAutoPicks} = await import('./planning-auto-picks.mjs');
    return writeAutoPicks(projectDir, {now: new Date()});
  });

  // 전체 워크플로우·데이터·참고자료·검수 연결 지도를 최신 상태로 자동 갱신한다(2026-12-01).
  await step('workflowMap', async () => {
    const {generateWorkflowMaps} = await import('./workflow-map.mjs');
    const r = await generateWorkflowMaps(projectDir, {now: new Date()});
    // 단계 불 색깔 이력 한 줄(D-2, 2026-12-06) + 점검·정리 항목 3일 방치 시계(2-1, 2026-12-09)
    const {appendStageHistory} = await import('./stage-history.mjs');
    r.stageHistory = appendStageHistory(projectDir, r.stageStatuses, {
      now: new Date(),
      activeTodoKeys: r.activeTodoKeys || null,
    });
    return r;
  });

  await step('dashboard', async () => {
    const responses = [];
    for (const {path, html} of DASHBOARD_CHECKS) {
      try {
        const res = await fetch(`${base}${path}`, {signal: AbortSignal.timeout(60000)});
        responses.push({path, status: res.status, body: html ? await res.text().catch(() => null) : await res.json().catch(() => null)});
      } catch (err) {
        responses.push({path, status: 0, body: {error: err.message}});
      }
    }
    const problems = dashboardApiProblems(responses);
    if (problems.length) throw new Error('대시보드 데이터 통로: ' + problems.join(', '));
    return {checked: DASHBOARD_CHECKS.length};
  });

  // 프로그램 전체 점검을 코드가 대신한다: 단위 테스트 + 대시보드 화면 검사(서버가 켜져 있어야 함).
  // 결과는 이 보고서에 남고, 브리핑의 loop-health가 실패를 알린다(2026-11-11 사용자 요청).
  await step('tests', async () => {
    const run = (args, timeoutMs, extraEnv = {}) => new Promise((resolve) => {
      execFile(process.execPath, args, {cwd: projectDir, env: {...process.env, ...extraEnv}, timeout: timeoutMs, maxBuffer: 20 * 1024 * 1024, windowsHide: true}, (err, stdout, stderr) => {
        resolve({code: err ? (err.code ?? 1) : 0, out: String(stdout || '') + String(stderr || '')});
      });
    });
    const testScript = readJson(join(projectDir, 'package.json'), {}).scripts?.test || '';
    const files = testScript.split(/\s+/).filter((t) => t.endsWith('.test.mjs'));
    const sandboxDir = createSandboxDir();
    const sandboxTimeoutMs = Math.max(1000, DAILY_LOOP_UNIT_TEST_TIMEOUT_MS - SANDBOX_TIMEOUT_MARGIN_MS); // allow-literal: 최소 제한 1초 하한
    let unit;
    try {
      unit = await run(['scripts/test-temp-sandbox.mjs', `--timeout-ms=${sandboxTimeoutMs}`, ...files], DAILY_LOOP_UNIT_TEST_TIMEOUT_MS, {IHM_TEST_SANDBOX_DIR: sandboxDir});
    } finally {
      removeTempDirSafe(sandboxDir);
    }
    // 화면(TTY)에서는 "ℹ pass 254", 작업 스케줄러처럼 화면이 없으면 "# pass 254"로 나온다.
    // 2026-11-12까지는 앞의 것만 찾아서 늘 0/0으로 읽고도 통과로 처리했다. 하나도 못 셌으면 실패로 본다.
    const pass = Number((unit.out.match(/^[ℹ#] pass (\d+)/m) || [])[1] || 0);
    const fail = Number((unit.out.match(/^[ℹ#] fail (\d+)/m) || [])[1] || 0);
    const client = await run(['scripts/test-client-syntax.mjs'], 3 * 60 * 1000);
    const clientOk = client.code === 0 && client.out.includes('ALL CLIENT TABS AND FUNCTIONS VERIFIED');
    const result = {unit: `${pass}/${pass + fail}`, client: clientOk ? 'pass' : 'fail'};
    if (unit.code !== 0 || fail > 0 || pass === 0 || !clientOk) {
      const failedNames = (unit.out.match(/^(?:✖|not ok) .+$/gm) || []).slice(0, 5).join(' | ');
      const what = pass === 0 && fail === 0 ? '단위 테스트 결과를 읽지 못함(0개)' : `단위 테스트 ${fail}개 실패`;
      throw new Error(`${what}${failedNames ? ' (' + failedNames + ')' : ''}${clientOk ? '' : ', 대시보드 화면 검사 실패'}`);
    }
    return result;
  });

  // 1-3 실전 확인 통과 테스트 메모 자동 마감(2026-12-09 유기적 순환 엔진):
  // 명시적 autoClose 규칙(daily-loop-step | hook-run)이 붙은 테스트 메모만 자동 마감하고,
  // 사람 확인 메모는 건드리지 않는다. 닫힌 메모가 있으면 논의 연동 후 owner-write-push로 안전 푸시한다.
  await step('autoCloseTests', async () => {
    const {
      autoCloseVerifiedTests,
      loadDiscussions,
      loadWorkMemos,
      saveDiscussions,
      saveWorkMemos,
      syncDiscussionsOnMemoClose,
    } = await import('./work-memo.mjs');
    const nowClose = new Date();
    const hookHealth = readJson(join(dataDir, 'hook-health.json'), null);
    const snapshotLoop = {...report, finishedAt: nowClose.toISOString()};
    const store = loadWorkMemos(projectDir);
    const res = autoCloseVerifiedTests(store, {dailyLoop: snapshotLoop, hookHealth, now: nowClose});
    if (!res.closedIds.length) return {closed: 0, closedIds: []};
    saveWorkMemos(projectDir, res.store);

    let discUpdated = [];
    let discChanged = false;
    try {
      let discs = loadDiscussions(projectDir);
      if (discs.length) {
        const {checkDecisionWiring} = await import('./workflow-map.mjs');
        const readText = (rel) => { try { return readFileSync(join(projectDir, rel), 'utf8'); } catch { return ''; } };
        let changedAny = false;
        for (const closedMemo of res.closedMemos) {
          const synced = syncDiscussionsOnMemoClose(discs, closedMemo, {
            now: nowClose,
            checkWiring: checkDecisionWiring,
            readText,
            workMemos: res.store,
          });
          if (synced.changed) {
            discs = synced.discussions;
            discUpdated.push(...synced.updatedIds);
            changedAny = true;
          }
        }
        if (changedAny) {
          saveDiscussions(projectDir, discs);
          discChanged = true;
        }
      }
    } catch { /* 논의 연동 실패가 메모 마감을 막지 않는다 */ }

    let pushResult = null;
    try {
      const {pushOwnerWrites} = await import('./owner-write-push.mjs');
      const entry = discChanged
        ? {
            kind: '테스트 자동 마감',
            file: 'knowledge/work-memos.json',
            files: ['knowledge/work-memos.json', 'knowledge/workflow-map/discussions.json'],
          }
        : {kind: '테스트 자동 마감', file: 'knowledge/work-memos.json'};
      pushResult = await pushOwnerWrites({
        projectDir,
        entry,
        now: nowClose,
      });
    } catch (err) {
      pushResult = {ok: false, error: err.message};
    }
    return {closed: res.closedIds.length, closedIds: res.closedIds, discUpdated: [...new Set(discUpdated)], pushed: Boolean(pushResult?.pushed)};
  });

  // 오늘 모은 데이터를 깃에 올려 다른 PC가 같은 일(Gemini 리포트·곡선)을 또 하지 않게 한다(2026-11-16). 루프 담당 PC 한 곳만 올린다(data/loop-host.json).
  // 테스트가 실패한 날에도 데이터는 올린다(데이터와 코드는 따로다). 푸시가 부딪히면 취소하고 실패로 알린다.
  // 올리기 직전에 지금까지의 실행 결과 공유본을 남겨 같이 올린다(담당 PC만 씀, 2026-12-05). 다른 PC의 지도·브리핑이 이것으로 지난 새벽 결과를 본다.
  try {
    const {writeSharedLoopReport} = await import('./loop-report.mjs');
    report.shared = writeSharedLoopReport(projectDir, report);
  } catch (err) {
    report.shared = {written: false, error: err.message};
  }
  await step('dataSync', async () => {
    const {syncData} = await import('./loop-data-sync.mjs');
    return syncData({projectDir, now: new Date()});
  });

  report.finishedAt = new Date().toISOString();
  report.ok = Object.values(report.steps).every((s) => s.ok);
  writeFileSync(join(dataDir, 'daily-loop.json'), JSON.stringify(report, null, 2), 'utf8');
  writeLoopRunRecord(projectDir, {...runRecord, finishedAt: report.finishedAt, ok: report.ok});
  console.log(JSON.stringify(report, null, 2));
  return report;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const report = await run();
  process.exit(report.ok ? 0 : 1);
}
