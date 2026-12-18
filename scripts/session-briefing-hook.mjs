// 새 대화가 시작될 때 Claude Code(.claude/settings.json)와 Antigravity(.agents/hooks.json, --agy)가 실행하는 SessionStart 훅.
// 첫 답변을 시작 브리핑으로 열라는 안내와 막힌 곳 점검 결과, knowledge/now.md의 다음 할 일을 넘겨준다.
// 점검이 실패해도 대화 시작을 막으면 안 되므로 항상 정상 종료한다.

import {execFile, spawn} from 'node:child_process';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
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
import {
  buildBriefingContext,
  buildContinuationContext,
  extractNextActions,
  renderSessionStartOutput,
} from './growth-rules.mjs';
import {handoffLine, latestHandoff} from './handoff.mjs';
import {decideLoopCatchUp, formatLoopCatchUpNote, readLoopCatchUpInputs} from './loop-report.mjs';
import {auditGovernance, wikiHealthLine} from './lint-knowledge.mjs';
import {loadWorkMemos} from './work-memo.mjs';
import {
  decorateBriefingText,
  ensureDashboard,
  formatAntigravityInject,
  pickCheckWithCache,
  runGrowthCheckWithRetry,
  runSharedStartupPrep,
  startNaverAutoInBackground,
} from './session-briefing-core.mjs';
import {readStdinText, parseHookInput, statePaths, writeBriefingPending} from './report-check.mjs';
import {setupAutomationChrome} from './setup-automation-chrome.mjs';
import {scanStart, spawnPush} from './work-note.mjs';

const projectDir = dirname(dirname(fileURLToPath(import.meta.url)));
const isAgy = process.argv.includes('--agy');
const hookStartedAt = Date.now();

// 훅 입력(세션 id·폴더)을 맨 앞에서 읽는다. 끝나지 않는 입력이어도 2초 뒤에는 있는 만큼만 쓴다.
const hookInput = parseHookInput(await readStdinText(), {agy: isAgy});

// 막힌 곳 점검 마지막 재료(2026-12-11 묶음 4-1): 점검이 실패해도 마지막 성공 재료로 브리핑을 채운다.
// 시험(BRIEFING_NO_SYNC=1)은 BRIEFING_CHECK_CACHE를 따로 주지 않으면 저장도 읽기도 하지 않는다.
const CHECK_CACHE_PATH = process.env.BRIEFING_CHECK_CACHE || join(projectDir, 'data', 'youtube', 'growth-check-last.json');
const useCheckCache = process.env.BRIEFING_NO_SYNC !== '1' || Boolean(process.env.BRIEFING_CHECK_CACHE);

const recordHookHealth = (growthCheck = null) => {
  if (process.env.BRIEFING_NO_SYNC === '1') return;
  try {
    const outPath = join(projectDir, 'data', 'youtube', 'hook-health.json');
    mkdirSync(dirname(outPath), {recursive: true});
    const elapsedSec = Number(((Date.now() - hookStartedAt) / 1000).toFixed(2));
    writeFileSync(
      outPath,
      `${JSON.stringify({lastRunAt: new Date().toISOString(), elapsedSec, ok: true, mode: isAgy ? 'agy' : 'claude', ...(growthCheck ? {growthCheck} : {})}, null, 2)}\n`,
      'utf8',
    );
  } catch { /* 건강 기록 실패는 세션 시작을 막지 않는다 */ }
};

const emitOutput = (finalText, growthCheck = null) => {
  recordHookHealth(growthCheck);
  const rendered = isAgy ? formatAntigravityInject(finalText) : renderSessionStartOutput(finalText);
  process.stdout.write(`${rendered}\n`);
};

const runGrowthCheck = () =>
  new Promise((resolve) => {
    execFile(
      process.execPath,
      [join(projectDir, 'scripts', 'growth-check.mjs'), '--json'],
      {cwd: projectDir, timeout: 20000, maxBuffer: 10 * 1024 * 1024, encoding: 'utf8', windowsHide: true}, // allow-literal: 막힌 곳 점검 상한 20초
      (error, stdout, stderr) => {
        if (error) {
          const reason = error.killed || error.signal
            ? '시간 초과(20초)'
            : `종료 코드 ${error.code}: ${String(stderr || error.message || '').slice(0, 200)}`;
          return resolve({check: null, error: reason});
        }
        try {
          resolve({check: JSON.parse(stdout), error: null});
        } catch {
          resolve({check: null, error: `JSON 아님: ${String(stdout || '').slice(0, 100)}`});
        }
      },
    );
  });

const readNextActions = () =>
  readFile(join(projectDir, 'knowledge', 'now.md'), 'utf8')
    .then(extractNextActions)
    .catch(() => []);

const skipSync = process.env.BRIEFING_NO_SYNC === '1';
const force = process.env.BRIEFING_FORCE === '1';
const statePath = process.env.BRIEFING_STATE_FILE || DEFAULT_BRIEFING_STATE_PATH;
const checkDaily = !force && (!skipSync || Boolean(process.env.BRIEFING_STATE_FILE));

// 공통 시작 준비: git 훅·PC 설정·안전 받기+지도·대표님 글 올리기·다른 PC 활동·드라이브 동기화·(클로드 전용) 제미나이 커밋 알림
// 2026-12-09 묶음 C: SessionStart 훅(60초 제한) 안에서는 fast 모드로 10초 이내에 응답하고, 무거운 동기화는 뒤에서 돌린다.
const {pullNote, otherPcNote, geminiReviewNote} = await runSharedStartupPrep({
  projectDir,
  skipSync,
  isClaude: !isAgy,
  fast: true,
});

// 다른 AI가 하다 멈춘 일(묶음 5-2): 상대 AI의 이 프로젝트 최신 대화 끝을 읽고, 멈춘 흔적이 있으면 쪽지를 쓰고 알림 줄을 만든다.
// 시험(BRIEFING_NO_SYNC=1)은 실제 집 폴더를 읽고 이 저장소에 쪽지를 쓰지 않도록 WORK_NOTE_HOME을 따로 줄 때만 돈다. 실패해도 시작 훅은 그대로.
let takeoverNote = '';
try {
  if (!skipSync || process.env.WORK_NOTE_HOME) {
    const scanned = scanStart({me: isAgy ? 'gemini' : 'claude', projectDir, home: process.env.WORK_NOTE_HOME || undefined});
    takeoverNote = scanned.line || '';
    if (scanned.rel) spawnPush(projectDir, scanned.rel);
  }
} catch { /* 쪽지 읽기가 실패해도 브리핑은 나간다 */ }

// 새벽 루프를 놓친 날(2026-12-18 대표님 결정): 담당 PC는 첫 대화에서 뒤에서 한 번 따라 돌리고, 다른 PC는 알림 한 줄만 띄운다.
// 띄운 루프가 시작하자마자 실행 기록을 남기므로 그날 두 번째 대화부터는 다시 띄우지 않는다. 시험(BRIEFING_NO_SYNC=1)에서는 절대 띄우지 않는다.
let loopCatchUpNote = '';
let loopCatchUpLaunched = false; // 띄웠으면 아래 브리핑 뒤쪽 수집·네이버 자동 수집을 같이 띄우지 않는다(공개 후 자동 정리 두 번 돌기·키워드 파일 덮어쓰기 방지, 12/18 검사 지적 2)
try {
  if (!skipSync) {
    const inputs = readLoopCatchUpInputs(projectDir);
    const decision = decideLoopCatchUp(inputs);
    if (decision.action === 'run') {
      const child = spawn(process.execPath, [join(projectDir, 'scripts', 'daily-loop.mjs')], {
        cwd: projectDir,
        env: {...process.env, IHM_LOOP_TRIGGER: 'catch-up'},
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
      });
      child.unref();
      loopCatchUpLaunched = true;
    }
    loopCatchUpNote = formatLoopCatchUpNote(decision, {host: inputs.host});
  }
} catch { /* 따라 돌기 판단이 실패해도 대화 시작은 그대로 */ }
takeoverNote = [takeoverNote, loopCatchUpNote].filter(Boolean).join('\n'); // 따라 돌기 알림도 하던 일 쪽지 알림 자리(첫 줄 바로 아래)에 함께 붙인다

const startBackgroundBriefingSync = () => {
  try {
    // --background: 하루 1회 가드는 건너뛰되, 다른 PC가 오늘 모아 올렸으면 다시 모으지 않는다(2026-12-14 두 PC 묶음 2, 예전 --force는 늘 다시 모았다)
    const child = spawn(process.execPath, [join(projectDir, 'scripts', 'briefing.mjs'), '--background'], {
      cwd: projectDir,
      env: {...process.env, BRIEFING_NO_MARKER: '1'}, // 뒤에서 도는 수집이 보고 틀 검사용 표시를 덮어쓰지 않게
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child.unref();
    return true;
  } catch {
    return false;
  }
};

// 하루 1회 자동 브리핑·수집(2026-11-20 사용자 확정): 오늘 이미 브리핑을 마쳤으면 수집·점검 없이 작업 이어가기 안내만 넘긴다.
if (checkDaily) {
  const state = await readBriefingState(statePath);
  if (await hasBriefedToday({state})) {
    // 같은 날 두 번째 대화도 대시보드가 꺼져 있으면 켠다(2026-12-06: 오후 대화에 꺼져 있었고 경쟁 분석도 멈춰 있었음).
    if (!skipSync) await ensureDashboard({waitMs: 2500}).catch(() => null); // allow-literal: SessionStart 훅 10초 내 응답 목표
    const continuation = buildContinuationContext({
      lastBriefingAt: state?.lastBriefingAt,
      handoffNote: handoffLine(latestHandoff(projectDir)),
    });
    emitOutput(decorateBriefingText(continuation, {projectDir, pullNote, otherPcNote, geminiReviewNote, takeoverNote}));
    process.exit(0);
  }
  // 여기까지 왔으면 오늘 첫 대화다(브리핑 기록은 끝에서 남긴다). 점검·동기화와 나란히 네이버 자동 수집을 뒤에서 띄운다(기다리지 않음, 2026-12-05).
  if (!skipSync && !loopCatchUpLaunched) startNaverAutoInBackground({projectDir});
}

// 2026-12-09 묶음 C: 60초 제한 안에서 97초가 걸려 알림이 버려지던 사고 해소.
// 기본은 대시보드만 짧게 확인하고 무거운 API·스튜디오 수집은 백그라운드로 분리한다(BRIEFING_WAIT_SYNC=1이면 동기 대기).
const waitSync = process.env.BRIEFING_WAIT_SYNC === '1';
const [syncNote, studioSyncNote] = skipSync
  ? ['동기화 생략(테스트)', '스튜디오 수집 생략(테스트)']
  : loopCatchUpLaunched
    ? ['새벽 루프 따라 돌기가 동기화를 맡음(브리핑 뒤쪽 수집 생략)', '새벽 루프 따라 돌기가 스튜디오 수집을 맡음']
  : waitSync
    ? await Promise.all([
        ensureDashboard({waitMs: 12000}) // allow-literal: 동기 대기 모드 서버 켜기 대기
          .then(() => syncIfStale({force}))
          .catch((err) => `동기화 확인 실패(${err.message})`),
        syncStudioMetricsIfStale({timeoutMs: 42000, force}).catch((err) => `스튜디오 지표 확인 실패(${err.message})`), // allow-literal: 동기 대기 상한
      ])
    : await (async () => {
        await ensureDashboard({waitMs: 1500}).catch(() => null); // allow-literal: 훅 빠른 기동 확인(1.5초)
        const launched = startBackgroundBriefingSync();
        return [
          launched ? '백그라운드 동기화 시작(기존 최신값으로 먼저 표시)' : '동기화 백그라운드 시작 실패',
          launched ? '백그라운드 스튜디오 수집 시작' : '스튜디오 수집 생략',
        ];
      })();
const [checkResult, nextActions, chromeStatus] = await Promise.all([
  // 다시 돌리기는 훅 시작 30초 안에만(점검 상한 20초 → 최악 50초, 시작 훅 60초 상한 안. 12/09 97초 초과로 알림이 버려진 자리, 12/11 새 대화 검사 '확인 못 한 것')
  runGrowthCheckWithRetry(runGrowthCheck, {canRetry: () => Date.now() - hookStartedAt < 30000}), // allow-literal: 다시 돌리기 허용 시간(30초)
  readNextActions(),
  setupAutomationChrome({launchIfDown: false}).catch(() => null), // 로그인 확인만(창은 그림·음성 작업 때 그 도구가 띄운다, 12/14 no-focus-steal)
]);

if (chromeStatus && !chromeStatus.isLoggedIn) {
  nextActions.unshift('Gemini 자동화: 바탕화면 Gemini-Automation 아이콘에서 1회 로그인 필요 (차차)');
}

let cacheNote = null;
let usedCacheFrom = null;
let check = checkResult.check;
if (check) {
  if (useCheckCache) {
    try {
      mkdirSync(dirname(CHECK_CACHE_PATH), {recursive: true});
      writeFileSync(CHECK_CACHE_PATH, `${JSON.stringify({savedAt: new Date().toISOString(), check})}\n`, 'utf8');
    } catch { /* 마지막 재료를 못 남겨도 브리핑은 계속한다 */ }
  }
} else {
  let cache = null;
  if (useCheckCache) {
    try { cache = JSON.parse(readFileSync(CHECK_CACHE_PATH, 'utf8')); } catch { /* 마지막 재료 없음 */ }
  }
  const picked = pickCheckWithCache({result: checkResult, cache});
  check = picked.check;
  usedCacheFrom = picked.usedCacheFrom;
  cacheNote = picked.warning;
}

if (check?.briefing?.data) {
  check.briefing.data.sync = syncNote;
  check.briefing.data.studioSync = studioSyncNote;
}
if (check?.briefing) {
  const wh = wikiHealthLine(await auditGovernance(projectDir).catch(() => null));
  if (wh) check.briefing.wikiHealth = wh;
}
if (!skipSync || Boolean(process.env.BRIEFING_STATE_FILE)) {
  await recordBriefingDone({statePath});
}
const fullContext = buildBriefingContext(check, nextActions, handoffLine(latestHandoff(projectDir)), {checkError: checkResult.error});
const decorated = decorateBriefingText(fullContext, {projectDir, pullNote, otherPcNote, geminiReviewNote, takeoverNote});

// 답이 끝날 때 보고 틀 검사(묶음 4-2)가 무엇을 볼지 표시를 남긴다. 시험은 REPORT_STATE_DIR를 줄 때만 쓴다.
try {
  if (hookInput.session && (process.env.BRIEFING_NO_SYNC !== '1' || process.env.REPORT_STATE_DIR)) {
    let openMemos = false;
    try { openMemos = loadWorkMemos(projectDir).items.some((m) => m?.status === 'open'); } catch { /* 실패하면 거짓 */ }
    const studioToday = check ? (check.briefing?.studioImportToday ?? check.studioImportToday) : null;
    const researchDue = check ? !studioToday?.done : null;
    const keywords = check ? (check.briefing?.studioResearchKeywords ?? check.studioResearchKeywords) : null;
    const researchKeyword = researchDue === true ? ((Array.isArray(keywords) && keywords[0]) || '영어 발음') : null;
    writeBriefingPending(statePaths({app: hookInput.app, session: hookInput.session, artifactDir: hookInput.artifactDir}).briefing, {
      app: hookInput.app,
      session: hookInput.session,
      expect: {openMemos, researchDue, researchKeyword},
    });
  }
} catch { /* 표시를 못 남겨도 브리핑은 나간다 */ }

emitOutput(cacheNote ? `${cacheNote}\n${decorated}` : decorated, {
  ok: Boolean(checkResult.check),
  attempts: checkResult.attempts,
  error: checkResult.error,
  usedCacheFrom,
});
