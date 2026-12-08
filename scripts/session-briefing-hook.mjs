// 새 대화가 시작될 때 Claude Code(.claude/settings.json)와 Antigravity(.agents/hooks.json, --agy)가 실행하는 SessionStart 훅.
// 첫 답변을 시작 브리핑으로 열라는 안내와 막힌 곳 점검 결과, knowledge/now.md의 다음 할 일을 넘겨준다.
// 점검이 실패해도 대화 시작을 막으면 안 되므로 항상 정상 종료한다.

import {execFile} from 'node:child_process';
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

const emitOutput = (finalText) => {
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
const {pullNote, otherPcNote, geminiReviewNote} = await runSharedStartupPrep({
  projectDir,
  skipSync,
  isClaude: !isAgy,
});

// 하루 1회 자동 브리핑·수집(2026-11-20 사용자 확정): 오늘 이미 브리핑을 마쳤으면 수집·점검 없이 작업 이어가기 안내만 넘긴다.
if (checkDaily) {
  const state = await readBriefingState(statePath);
  if (await hasBriefedToday({state})) {
    // 같은 날 두 번째 대화도 대시보드가 꺼져 있으면 켠다(2026-12-06: 오후 대화에 꺼져 있었고 20분마다 경쟁 분석도 멈춰 있었음).
    if (!skipSync) await ensureDashboard({waitMs: 12000}).catch(() => null); // allow-literal: SessionStart 훅 60초 한도 안에서 서버 켜기 대기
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

// 오늘(KST) 아직 동기화하지 않았으면 하루 1회 먼저 동기화한다(2026-11-20 개정). 실패해도 대화 시작은 막지 않는다.
const [syncNote, studioSyncNote] = skipSync
  ? ['동기화 생략(테스트)', '스튜디오 수집 생략(테스트)']
  : await Promise.all([
      // 대시보드가 꺼져 있으면 먼저 켠다(AGENTS.md 1절 2번, 2026-12-04 코드로 옮김). 12초 안에 안 뜨면 동기화는 마지막 값으로.
      ensureDashboard({waitMs: 12000}) // allow-literal: SessionStart 훅 60초 한도 안에서 서버 켜기 대기
        .then(() => syncIfStale({force}))
        .catch((err) => `동기화 확인 실패(${err.message})`),
      syncStudioMetricsIfStale({timeoutMs: 42000, force}).catch((err) => `스튜디오 지표 확인 실패(${err.message})`), // allow-literal: SessionStart 훅 60초 한도 내 안전 타임아웃
    ]);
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
