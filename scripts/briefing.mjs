#!/usr/bin/env node
// 자율 브리핑 원샷 커맨드 (2026-11-20, 하루 1회 자동 브리핑·수집 개정 / 2026-12-08 공통 7기능 통합).
// 터미널에서 `npm run briefing` 한 번으로 session-briefing-hook.mjs와 같은 7가지 시작 준비를 수행한다.
// 오늘 첫 새 채팅이면 동기화 확인 + 필요시 사후 관리 + 성장 점검 + 인수인계를 일괄 출력하고,
// 같은 날 이미 브리핑을 마쳤으면 수집·점검 없이 `[작업 이어가기]` 안내만 즉시 돌려준다.
// 수동 최신화가 필요할 때는 `--force`를 넘긴다.
// 단일 원본: knowledge/playbooks/briefing/00-autonomous-briefing.md

import {execFile} from 'node:child_process';
import {existsSync, readFileSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  DEFAULT_BRIEFING_STATE_PATH,
  hasBriefedToday,
  readBriefingState,
  recordBriefingDone,
  syncIfStale,
  syncStudioMetricsIfStale,
} from './briefing-sync.mjs';
import {buildBriefingContext, buildContinuationContext, extractNextActions} from './growth-rules.mjs';
import {handoffLine, latestHandoff} from './handoff.mjs';
import {auditGovernance, wikiHealthLine} from './lint-knowledge.mjs';
import {ANY_BRIEFING_PATH_NAME, stateBaseDir, writeBriefingPending} from './report-check.mjs';
import {loadWorkMemos} from './work-memo.mjs';
import {
  decorateBriefingText,
  ensureDashboard,
  runSharedStartupPrep,
  startNaverAutoInBackground,
} from './session-briefing-core.mjs';

const projectDir = dirname(dirname(fileURLToPath(import.meta.url)));
const args = process.argv.slice(2);
const noSync = args.includes('--no-sync');
const skipSync = noSync || process.env.BRIEFING_NO_SYNC === '1';
const force = args.includes('--force');
const asJson = args.includes('--json');
const statePath = process.env.BRIEFING_STATE_FILE || DEFAULT_BRIEFING_STATE_PATH;

// 1. 공통 시작 준비 (git 훅·PC 설정·안전 받기+지도·대표님 글 올리기·다른 PC 활동·드라이브 동기화)
const {pullResult, pullNote, otherPcNote} = await runSharedStartupPrep({
  projectDir,
  skipSync,
  isClaude: false,
});

// 1.5. 하루 1회 브리핑 가드: 같은 날 이미 브리핑을 마쳤으면 수집·성장 점검을 건너뛰고 바로 작업 이어가기 안내만 출력한다.
// (--no-sync는 테스트/드라이런 용도로 상태 기록을 읽거나 덮어쓰지 않고 전체 컨텍스트를 확인한다.)
const checkDaily = !force && (!skipSync || Boolean(process.env.BRIEFING_STATE_FILE));
if (checkDaily) {
  const state = await readBriefingState(statePath);
  if (await hasBriefedToday({state})) {
    if (!skipSync) await ensureDashboard({waitMs: 12000}).catch(() => null); // allow-literal: 대시보드 켜기 대기
    const handoffNote = handoffLine(latestHandoff(projectDir));
    const context = decorateBriefingText(
      buildContinuationContext({lastBriefingAt: state?.lastBriefingAt, handoffNote}),
      {projectDir, pullNote, otherPcNote},
    );
    if (asJson) {
      console.log(JSON.stringify({skipped: true, reason: 'already_briefed_today', state, context}, null, 2));
    } else {
      console.log(context);
    }
    process.exit(0);
  }
  if (!skipSync) startNaverAutoInBackground({projectDir});
}

// 2. 필요시 대시보드 켜기 + 동기화 + 스튜디오 지표(계속 시청함·노출·CTR) 최신화 + 사후 관리
let syncNote = '동기화 생략(--no-sync)';
let studioSyncNote = '스튜디오 수집 생략(--no-sync)';
if (!skipSync) {
  [syncNote, studioSyncNote] = await Promise.all([
    ensureDashboard({waitMs: 12000}) // allow-literal: 대시보드 켜기 대기
      .then(() => syncIfStale({timeoutMs: 60000, force}))
      .catch((err) => `동기화 실패(${err.message})`),
    syncStudioMetricsIfStale({timeoutMs: 120000, force}).catch((err) => `스튜디오 지표 수집 실패(${err.message})`),
  ]);
  if (syncNote === '방금 동기화함') {
    try {
      const {runPostPublishPipeline} = await import('./post-publish-pipeline.mjs');
      await runPostPublishPipeline({pullResult}).catch((err) =>
        console.warn('[Briefing] 사후 관리 파이프라인 경고:', err.message),
      );
    } catch (err) {
      console.warn('[Briefing] 사후 관리 불러오기 경고:', err.message);
    }
  }
}

// 3. 성장 점검 실행
const runGrowthCheck = () =>
  new Promise((resolve) => {
    execFile(
      process.execPath,
      [join(projectDir, 'scripts', 'growth-check.mjs'), '--json'],
      {cwd: projectDir, timeout: 20000, maxBuffer: 10 * 1024 * 1024, encoding: 'utf8'},
      (error, stdout) => {
        if (error) return resolve(null);
        try {
          resolve(JSON.parse(stdout));
        } catch {
          resolve(null);
        }
      },
    );
  });

const [check, nextActions] = await Promise.all([
  runGrowthCheck(),
  readFile(join(projectDir, 'knowledge', 'now.md'), 'utf8').then(extractNextActions).catch(() => []),
]);

if (check?.briefing?.data) {
  check.briefing.data.sync = syncNote;
  check.briefing.data.studioSync = studioSyncNote;
}
if (check?.briefing) {
  const wh = wikiHealthLine(await auditGovernance(projectDir).catch(() => null));
  if (wh) check.briefing.wikiHealth = wh;
}

const handoff = latestHandoff(projectDir);
const handoffNote = handoffLine(handoff);
const context = decorateBriefingText(buildBriefingContext(check, nextActions, handoffNote), {
  projectDir,
  pullNote,
  otherPcNote,
});

if (!skipSync || Boolean(process.env.BRIEFING_STATE_FILE)) {
  await recordBriefingDone({statePath});
}

// `--force`로 다시 모은 브리핑도 답이 끝날 때 보고 틀 검사가 알아보게 표시를 남긴다(세션을 모르니 30분만 유효, 묶음 4-1·4-2).
if (force && !skipSync && process.env.BRIEFING_NO_MARKER !== '1') {
  try {
    let openMemos = false;
    try { openMemos = loadWorkMemos(projectDir).items.some((m) => m?.status === 'open'); } catch { /* 실패하면 거짓 */ }
    const studioToday = check ? (check.briefing?.studioImportToday ?? check.studioImportToday) : null;
    const researchDue = check ? !studioToday?.done : null;
    const keywords = check ? (check.briefing?.studioResearchKeywords ?? check.studioResearchKeywords) : null;
    const researchKeyword = researchDue === true ? ((Array.isArray(keywords) && keywords[0]) || '영어 발음') : null;
    writeBriefingPending(join(stateBaseDir(), ANY_BRIEFING_PATH_NAME), {
      app: null,
      session: null,
      expect: {openMemos, researchDue, researchKeyword},
    });
  } catch { /* 표시를 못 남겨도 브리핑은 나간다 */ }
}

let latestSummary = null;
const latestSummaryPath = join(projectDir, 'knowledge', 'handoff', 'LATEST.md');
if (existsSync(latestSummaryPath)) {
  try {
    const lines = readFileSync(latestSummaryPath, 'utf8').split(/\r?\n/);
    latestSummary = lines.slice(0, 35).join('\n'); // allow-literal: 상위 35줄 요약
  } catch {}
}

if (asJson) {
  console.log(JSON.stringify({syncNote, studioSyncNote, context, check, nextActions, latestSummary}, null, 2));
} else {
  console.log(context);
}
