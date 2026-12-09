// 새 대화가 시작될 때 Claude Code(.claude/settings.json)와 Antigravity(.agents/hooks.json, --agy)가 실행하는 SessionStart 훅.
// 첫 답변을 시작 브리핑으로 열라는 안내와 막힌 곳 점검 결과, knowledge/now.md의 다음 할 일을 넘겨준다.
// 점검이 실패해도 대화 시작을 막으면 안 되므로 항상 정상 종료한다.

import {execFile, spawn} from 'node:child_process';
import {mkdirSync, writeFileSync} from 'node:fs';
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
import {auditGovernance, wikiHealthLine} from './lint-knowledge.mjs';
import {
  decorateBriefingText,
  ensureDashboard,
  formatAntigravityInject,
  runSharedStartupPrep,
  startNaverAutoInBackground,
} from './session-briefing-core.mjs';
import {setupAutomationChrome} from './setup-automation-chrome.mjs';

const projectDir = dirname(dirname(fileURLToPath(import.meta.url)));
const isAgy = process.argv.includes('--agy');
const hookStartedAt = Date.now();

const recordHookHealth = () => {
  if (process.env.BRIEFING_NO_SYNC === '1') return;
  try {
    const outPath = join(projectDir, 'data', 'youtube', 'hook-health.json');
    mkdirSync(dirname(outPath), {recursive: true});
    const elapsedSec = Number(((Date.now() - hookStartedAt) / 1000).toFixed(2));
    writeFileSync(
      outPath,
      `${JSON.stringify({lastRunAt: new Date().toISOString(), elapsedSec, ok: true, mode: isAgy ? 'agy' : 'claude'}, null, 2)}\n`,
      'utf8',
    );
  } catch { /* 건강 기록 실패는 세션 시작을 막지 않는다 */ }
};

const emitOutput = (finalText) => {
  recordHookHealth();
  const rendered = isAgy ? formatAntigravityInject(finalText) : renderSessionStartOutput(finalText);
  process.stdout.write(`${rendered}\n`);
};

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

const startBackgroundBriefingSync = () => {
  try {
    const child = spawn(process.execPath, [join(projectDir, 'scripts', 'briefing.mjs'), '--force'], {
      cwd: projectDir,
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
    emitOutput(decorateBriefingText(continuation, {projectDir, pullNote, otherPcNote, geminiReviewNote}));
    process.exit(0);
  }
  // 여기까지 왔으면 오늘 첫 대화다(브리핑 기록은 끝에서 남긴다). 점검·동기화와 나란히 네이버 자동 수집을 뒤에서 띄운다(기다리지 않음, 2026-12-05).
  if (!skipSync) startNaverAutoInBackground({projectDir});
}

// 2026-12-09 묶음 C: 60초 제한 안에서 97초가 걸려 알림이 버려지던 사고 해소.
// 기본은 대시보드만 짧게 확인하고 무거운 API·스튜디오 수집은 백그라운드로 분리한다(BRIEFING_WAIT_SYNC=1이면 동기 대기).
const waitSync = process.env.BRIEFING_WAIT_SYNC === '1';
const [syncNote, studioSyncNote] = skipSync
  ? ['동기화 생략(테스트)', '스튜디오 수집 생략(테스트)']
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
const [check, nextActions, chromeStatus] = await Promise.all([
  runGrowthCheck(),
  readNextActions(),
  setupAutomationChrome().catch(() => null),
]);

if (chromeStatus && !chromeStatus.isLoggedIn) {
  nextActions.unshift('Gemini 자동화: 바탕화면 Gemini-Automation 아이콘에서 1회 로그인 필요 (차차)');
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
const fullContext = buildBriefingContext(check, nextActions, handoffLine(latestHandoff(projectDir)));
emitOutput(decorateBriefingText(fullContext, {projectDir, pullNote, otherPcNote, geminiReviewNote}));
