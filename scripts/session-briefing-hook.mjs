// 새 대화가 시작될 때 Claude Code가 실행하는 훅(.claude/settings.json의 SessionStart).
// 첫 답변을 시작 브리핑으로 열라는 안내와 막힌 곳 점검 결과, knowledge/now.md의 다음 할 일을 넘겨준다.
// 점검이 실패해도 대화 시작을 막으면 안 되므로 항상 정상 종료한다.

import {execFile} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  DEFAULT_BRIEFING_STATE_PATH,
  ensureDashboard,
  hasBriefedToday,
  readBriefingState,
  recordBriefingDone,
  syncIfStale,
  syncStudioMetricsIfStale,
} from './briefing-sync.mjs';
import {ensureGitHooks} from './ensure-git-hooks.mjs';
import {
  buildBriefingContext,
  buildContinuationContext,
  extractNextActions,
  renderSessionStartOutput,
} from './growth-rules.mjs';
import {handoffLine, latestHandoff} from './handoff.mjs';
import {latestAutoHandoff} from './handoff-auto.mjs';
import {dripRestSuffix, readDripState} from './hub-drip.mjs';
import {loadPending, pendingBriefingLine} from './hub-pending.mjs';
import {auditGovernance, wikiHealthLine} from './lint-knowledge.mjs';
import {startBackgroundSync} from './pc-sync.mjs';
import {startNaverAutoInBackground} from './pillar1-keywords.mjs';
import {ownerWritesPendingLine, pcOwnFilesDirty, pushOwnerWrites, readOwnerWritesPending} from './owner-write-push.mjs';
import {collectActivities, markSeen, readLastSeen, renderOtherPcLines} from './pc-activity.mjs';
import {renderSetupBriefing, runPcSetup, saveSetupStatus} from './pc-setup.mjs';
import {describeResult, redrawWorkflowMap, safePull} from './safe-pull.mjs';
import {setupAutomationChrome} from './setup-automation-chrome.mjs';
import {loadDiscussions, loadWorkMemos, parseIdeaMemo, renderWorkMemoSection} from './work-memo.mjs';
import {WORKFLOW_STAGES} from './workflow-map.mjs';

const projectDir = dirname(dirname(fileURLToPath(import.meta.url)));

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

// 커밋 전 자동 검사(.githooks)는 PC마다 켜야 해서 대화를 시작할 때마다 맞춘다(2026-11-12).
ensureGitHooks();

// 대화 시작 때 원격 최신을 안전하게 받는다(2026-11-27): 담당 PC가 올린 자동 데이터 파일이 이 PC의 미커밋 변경과 부딪히면 백업 후 원격 것으로 맞춘다.
// 실패해도 대화 시작은 막지 않는다. 알릴 만한 일(실패·부딪힘)이 있을 때만 브리핑 맨 앞에 한 줄 붙인다.
// PC마다 할 일(2026-12-06 PC 맥락 잇기 ⑤): 받기 전에 이 PC 상태를 확인하고 되돌리기 쉬운 것은 바로 한다. 상태 파일은 이 PC만 쓰므로 받기와 부딪히지 않고, 아래에서 함께 올라간다.
let setupNote = '';
if (process.env.BRIEFING_NO_SYNC !== '1') {
  try {
    const setup = await runPcSetup({projectDir});
    saveSetupStatus(projectDir, setup);
    setupNote = renderSetupBriefing(setup);
  } catch {
    setupNote = '';
  }
}
let pullNote = '';
if (process.env.BRIEFING_NO_SYNC !== '1') {
  try {
    // 받을 게 없어도 지도를 다시 그린다(2026-12-06): 이 PC에만 있는 변경·다른 PC가 올린 것이 AI가 읽는 지도 요약에 바로 보이게.
    const pulled = await safePull({projectDir, redrawMap: 'always'});
    if (pulled.map === undefined) await redrawWorkflowMap(projectDir); // 받기가 막혀도 지금 상태로는 그린다
    if (pulled.ok === false || pulled.skipped === undefined && (pulled.restored.length > 0 || pulled.conflictsNonData.length > 0)) pullNote = `[git 받기] ${describeResult(pulled)}`;
    // 지난번에 못 올린 대표님 글(지도·메모함)은 받은 뒤 바로 올린다(2026-12-06 대표님: 두 PC 지도가 같아야 한다).
    if (pulled.ok !== false && (readOwnerWritesPending(projectDir).count > 0 || await pcOwnFilesDirty(projectDir))) {
      const sent = await pushOwnerWrites({projectDir});
      await redrawWorkflowMap(projectDir);
      const left = ownerWritesPendingLine(readOwnerWritesPending(projectDir));
      if (!sent.ok && left) pullNote = [pullNote, `[대표님 글 올리기] ${left}`].filter(Boolean).join(' / ');
    }
  } catch (err) {
    pullNote = `[git 받기] 받기 실패: ${err.message}`;
  }
  if (pullNote) process.stderr.write(`${pullNote}
`);
}
// 놓치기 쉬운 일 메모장(버그·기능·테스트, 2026-12-05): 열린 것이 있으면 안내 첫 줄 바로 아래에 붙여 일찍 보이게 한다. 읽기에 실패해도 대화 시작은 막지 않는다.
const withWorkMemos = (text) => {
  let section = '';
  try {
    // 대표님 논의 코멘트·새 아이디어도 같이 넘긴다(2026-12-06 bug-20261206-8: 코멘트 없는 새 아이디어·논의 코멘트가 안내에 안 떴다)
    const ideaMemos = parseIdeaMemo(readFileSync(join(projectDir, 'knowledge', 'idea-memo.md'), 'utf8'));
    section = renderWorkMemoSection(loadWorkMemos(projectDir), {discussions: loadDiscussions(projectDir), ideaMemos});
  } catch {
    section = '';
  }
  if (!section) return text;
  const firstBreak = text.indexOf('\n');
  return firstBreak < 0 ? `${text}\n${section}` : `${text.slice(0, firstBreak)}\n${section}${text.slice(firstBreak)}`;
};
// 경쟁 영상 분석 대기(2026-12-05): 두 모델 한도로 못 한 영상이 있으면 안내 첫 줄 아래에 한 줄만 붙인다. 읽기에 실패해도 대화 시작은 막지 않는다.
const withPendingLine = (text) => {
  let line = '';
  try {
    line = pendingBriefingLine(loadPending(projectDir));
    if (line) line += dripRestSuffix(readDripState(), new Date()); // 이 PC가 유튜브에 막혀 쉬는 중이면 끝에 붙인다(2026-12-06)
  } catch {
    line = '';
  }
  if (!line) return text;
  const firstBreak = text.indexOf('\n');
  return firstBreak < 0 ? `${text}\n${line}` : `${text.slice(0, firstBreak)}\n${line}${text.slice(firstBreak)}`;
};
const withPullNote = (text) => (pullNote ? `${pullNote}
${text}` : text);
const withAutoHandoff = (text) => {
  try {
    const h = latestAutoHandoff(projectDir);
    return h ? `${text}\n🔁 직전 자동 인수인계(${h.when}): ${h.done} → 다음: ${h.next}` : text;
  } catch {
    return text;
  }
};

// 다른 PC가 한 일(2026-12-06 PC 맥락 잇기 ④): 이 PC의 마지막 대화 이후 다른 PC의 커밋·조사탭 쌓기·업로드 등을 몇 줄로.
// 같은 날 두 번째 대화에도 보인다. 처음 쓰는 PC는 최근 24시간을 본다. 읽기에 실패해도 대화 시작은 막지 않는다.
let otherPcNote = '';
try {
  const lastSeen = readLastSeen(projectDir);
  const sinceIso = lastSeen || new Date(Date.now() - 24 * 3600 * 1000).toISOString(); // allow-literal: 첫 대화는 최근 하루
  const codeOf = (id) => WORKFLOW_STAGES.find((s) => s.id === id)?.code || id;
  otherPcNote = [renderOtherPcLines(collectActivities(projectDir, {sinceIso, stages: WORKFLOW_STAGES}), {sinceIso: lastSeen, codeOf}), setupNote].filter(Boolean).join('\n');
  if (process.env.BRIEFING_NO_SYNC !== '1') markSeen(projectDir);
} catch {
  otherPcNote = '';
}
const withOtherPc = (text) => {
  if (!otherPcNote) return text;
  const firstBreak = text.indexOf('\n');
  return firstBreak < 0 ? `${text}\n${otherPcNote}` : `${text.slice(0, firstBreak)}\n${otherPcNote}${text.slice(firstBreak)}`;
};

// 다른 PC가 만든 그림·영상·음성과 대화 사본을 구글 드라이브에서 받고 이 PC 것을 올린다(2026-11-24 사용자).
// 같은 날 이어 가는 대화에도 매번 돈다. 뒤에서 돌아 대화 시작을 막지 않는다. 테스트(BRIEFING_NO_SYNC)에서는 끈다.
if (process.env.BRIEFING_NO_SYNC !== '1') startBackgroundSync(projectDir);

const skipSync = process.env.BRIEFING_NO_SYNC === '1';
const force = process.env.BRIEFING_FORCE === '1';
const statePath = process.env.BRIEFING_STATE_FILE || DEFAULT_BRIEFING_STATE_PATH;
const checkDaily = !force && (!skipSync || Boolean(process.env.BRIEFING_STATE_FILE));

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
    process.stdout.write(`${renderSessionStartOutput(withAutoHandoff(withPullNote(withOtherPc(withPendingLine(withWorkMemos(continuation))))))}\n`);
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
  setupAutomationChrome().catch(() => null)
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
process.stdout.write(`${renderSessionStartOutput(withAutoHandoff(withPullNote(withOtherPc(withPendingLine(withWorkMemos(buildBriefingContext(check, nextActions, handoffLine(latestHandoff(projectDir)))))))))}\n`);
