// 제미나이 구현 일꾼을 메인이 뒤에서 띄운다 (2026-12-14 논의 2026-12-14-plan-claude-runs-gemini-review 2-3 · 대표님 "클로드로 계속").
// 왜: 두 통 규칙(scripts/ai-split.mjs)이 구현을 제미나이에게 줄 때(클로드 주간 몫이 많이 찼을 때) 메인이 길 안내 한 장을 구현시킬 일꾼이 필요하다.
//   node scripts/impl-run.mjs <길 안내> [--engine=auto|claude|gemini] [--why="규칙과 다른 쪽을 고른 이유"] [--dry-run]
// 길 안내 상태가 ready(설계 끝 도장 있음, 구현 도장 없음)일 때만 띄운다. 규칙이 클로드 쪽이면 띄우지 않고 sonnet-worker 안내만 찍는다(종료 3).
// 제미나이는 **명령 없이 구현**한다(12/14 실측: 화면 없는 agy는 명령 허락이 안 먹고 자동 거절되면 대화가 끝남 — review-run과 같다).
//   설정에서 명령·MCP·웹 도구를 막고(deny), 쓰기는 길 안내 ②의 "바꿀 파일"과 보고 파일(<길 안내>.impl.md)만 허락한다.
//   시험(③의 허용 명령, npm test 포함)은 대화가 끝난 뒤 이 프로그램이 돌린다. 하나라도 실패하면 고쳐 쓰기 대화를 딱 1번만 더 띄운다.
//   구현 도장은 바꿀 파일을 처음 쓰는 순간 문지기(model-gate.mjs 5-3번)가 찍는다(첫 글 첫 줄이 IMPL_CHAT_MARKER일 때만).
//   끝난 뒤 바뀐 파일을 대조해 바꿀 파일·보고 파일·도장 파일 말고 바뀐 것은, 띄우기 전에 깨끗했던 것만 되돌린다(이미 바뀌어 있던 파일은 알리기만).
// 종료 코드: 0 = 시험 모두 통과 + 구현 도장 1개 이상 + 되돌린·알림 파일 없음 / 1 = 그 밖의 실패 / 2 = 띄우지 않음 / 3 = 클로드 차례·멈춤 보고.
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {IMPL_CHAT_MARKER} from './model-gate.mjs';
import {SLIP_DIR, implRelOf, pickChangeableFiles, readStamps, resolveSlip, slipStatus, stampsPathOf} from './route-slip.mjs';
import {loadTiers} from './model-stamp.mjs';
import {pickEngine, readAgyTank, readTanks, recordDelegationRun, updateTankCache} from './ai-split.mjs';
import {
  classifyChanges, createGeminiTracker, defaultFindAgy, defaultRevert, defaultRunCommand, geminiWriteAllow, pickSectionThreeCommands, revertUnexpected,
  runAgyConversation, runSectionThree, snapshotChanges,
} from './review-run.mjs';

const REPO_DIR = dirname(dirname(fileURLToPath(import.meta.url)));

export const GEMINI_IMPL_MODEL = 'gemini-4-hydrogen-high'; // 기준표 구현 = 제미나이 hydrogen · high
export const GEMINI_IMPL_FAMILY = 'hydrogen';
export const GEMINI_IMPL_EFFORT = 'high';
export const GEMINI_IMPL_PRINT_TIMEOUT = '2400s'; // allow-literal: agy 쪽 제한 40분
export const IMPL_TIMEOUT_MS = 45 * 60 * 1000; // allow-literal: 노드 쪽 제한 45분(agy 제한보다 길게)
const ENGINE_LABEL = {claude: '클로드', gemini: '제미나이'};
const short = (s, n) => String(s ?? '').replace(/\s+/g, ' ').slice(0, n);
const optionOf = (argv, name) => argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? null;

// 명령(터미널)·MCP·웹은 막고, 길 안내 ②의 바꿀 파일과 보고 파일만 쓰기 허락한다. absPaths: 절대 경로 목록.
export function buildGeminiImplSettings({absPaths = []} = {}) {
  return {
    agentMode: '',
    toolPermission: 'request-review',
    permissions: {
      allow: geminiWriteAllow(absPaths),
      deny: ['command(*)', 'mcp(*)', 'read_url(*)', 'execute_url(*)'],
    },
  };
}

export function buildGeminiImplArgs({settingsPath, prompt}) {
  return [
    '--model', GEMINI_IMPL_MODEL,
    '--disable-slash-commands',
    '--settings', settingsPath,
    '--output-format', 'stream-json',
    '--print-timeout', GEMINI_IMPL_PRINT_TIMEOUT,
    '-p', prompt,
  ];
}

// 첫 글. 줄 순서 고정: ① 표시 ② 길 안내 ③ 할 일 ④ 바꿀 파일 ⑤ 명령 없음·시험 ⑥ 보고 파일 ⑦ 커밋 안 함 (⑧ 고쳐 쓰기 + 실패 출력).
// 문지기가 첫 글에서 길 안내를 찾을 때 첫 `route-slips/…md` 경로가 길 안내여야 하므로 길 안내 줄(②)이 다른 경로보다 앞에 온다.
export function buildGeminiImplPrompt({slipRel, implRel, files, fix = null}) {
  const lines = [
    `${IMPL_CHAT_MARKER} — 제미나이 Hydrogen (High) 구현 일꾼`,
    `길 안내 한 장: ${slipRel}`,
    '이 길 안내를 처음부터 끝까지 읽고 그대로 구현한다. ④에 해당하면 고치지 말고 멈춘다.',
    `바꿀 수 있는 파일(다른 파일 쓰기는 막혀 있다): ${files.join(', ')}`,
    '명령(터미널)은 쓸 수 없다. 시험은 끝난 뒤 띄우는 프로그램이 ③의 명령으로 돌린다 — 시험이 통과하도록 꼼꼼히 쓴다.',
    `보고 파일: ${implRel} — 마지막에 쓴다. 첫 줄은 \`구현 끝\` 또는 \`멈춤: <이유>\`, 아래에 바꾼 파일·길 안내와 다르게 한 것·확인 못 한 것을 적는다.`,
    '커밋하지 않는다.',
  ];
  if (fix) {
    lines.push('고쳐 쓰기(2번째 대화): 띄우는 프로그램이 돌린 시험이 실패했다. 실패를 고치고, 보고 파일 아래에 `## 고쳐 쓰기` 절을 덧붙인다(보고 파일은 지우지 말고 읽은 뒤 맨 아래에 덧붙여 다시 쓴다).');
    lines.push(String(fix));
  }
  return lines.join('\n');
}

// 시험 실패 출력 글(고쳐 쓰기 대화에 넣는다): 종료 코드가 0이 아닌 명령만 — npm test는 요약·실패 줄, 나머지는 끝 40줄(runSectionThree의 줄 그대로)
export function buildFailureText(blocks) {
  return blocks.filter((b) => b.code !== 0).flatMap((b) => [`### \`${b.cmd}\` (종료 코드 ${b.code ?? '없음'})`, ...b.lines]).join('\n');
}

const NEXT_ROAD = (slipRel) => `다음 길: 메인이 보고 파일·바뀐 파일·시험 출력을 보고 직접 고치거나, sonnet-worker를 부릅니다(프롬프트 첫 줄 \`${slipRel}\`, effort: "high")`;

// 대화가 제대로 끝났는지: 종료 코드 0·끝 SUCCESS·마지막 답이 비지 않음 (검사 띄우기 review-run과 같은 기준, 2-3 검사 지적 1)
const convEndedWell = (c) => c.run.code === 0 && !c.run.timedOut && c.t.result?.status === 'SUCCESS' && !c.t.result.responseEmpty;

// 보고 파일 첫 줄(비어 있지 않은 첫 줄). 이번 실행에서 쓴 것만(띄우기 전에 있던 것이 안 바뀌었으면 null).
function readReportFirstLine(abs, sigBefore) {
  if (!existsSync(abs)) return null;
  try {
    if (sigBefore !== null && String(statSync(abs).mtimeMs) === sigBefore) return null;
    return (readFileSync(abs, 'utf8').split(/\r?\n/).find((l) => l.trim() !== '') ?? '').trim();
  } catch { return null; }
}

const sumOrNull = (list) => {
  const nums = list.filter((n) => typeof n === 'number' && Number.isFinite(n));
  return nums.length ? Number(nums.reduce((a, b) => a + b, 0).toFixed(1)) : null;
};

export async function runImpl(argv, {
  projectDir = REPO_DIR, log = console.log, spawnImpl = spawn, findAgy = defaultFindAgy,
  logDir = join(tmpdir(), 'ihm-impl-runs'), readTanksImpl = readTanks, readGeminiTank = readAgyTank,
  runCommandImpl = defaultRunCommand, revertImpl = defaultRevert, now = () => new Date(), timeoutMs = null,
} = {}) {
  const dryRun = argv.includes('--dry-run');
  const slipArg = argv.find((a) => !a.startsWith('--'));
  if (!slipArg) { log('쓰는 법: node scripts/impl-run.mjs <길 안내> [--engine=auto|claude|gemini] [--why="이유"] [--dry-run]'); return 2; }
  const engineOpt = optionOf(argv, 'engine') ?? 'auto';
  if (!['auto', 'claude', 'gemini'].includes(engineOpt)) { log(`--engine은 auto·claude·gemini 중 하나여야 합니다(받은 값: ${engineOpt})`); return 2; }
  const why = (optionOf(argv, 'why') ?? '').trim() || null;
  let slip;
  try { slip = resolveSlip(slipArg, projectDir); } catch (e) { log(e.message); return 2; }
  const slipRel = `${SLIP_DIR}/${slip.split(/[\\/]/).pop()}`;
  const stampsDoc = readStamps(slip);
  const status = slipStatus(stampsDoc);
  if (status !== 'ready') {
    const reason = {
      design: '설계 끝 도장이 없습니다 — 설계한 대화에서 ready부터.',
      implemented: '이미 구현 도장이 있습니다 — 구현이 끝났으니 검사(review-run)로 갑니다.',
      reviewed: '이미 검사 결과가 있습니다 — 메인이 done으로 닫으면 됩니다.',
      closed: '이미 닫힌 길 안내입니다.',
    }[status] ?? `구현을 띄울 수 없는 상태입니다(${status}).`;
    log(`구현을 띄우지 않았습니다: ${reason}`);
    return 2;
  }
  let tiers;
  try { tiers = loadTiers(projectDir); } catch { tiers = loadTiers(REPO_DIR); } // 시험용 임시 폴더엔 기준표가 없다
  // 나누는 규칙(묶음 1): 구현은 덜 쓴 쪽. 남은 양을 못 읽으면 기본 순서(구현은 클로드 먼저)
  let tanksBefore = null;
  try { tanksBefore = await readTanksImpl({projectDir}); } catch { tanksBefore = null; }
  let pick;
  let ruleEngine = 'claude';
  if (tanksBefore) {
    try {
      pick = pickEngine({role: 'implement', tanks: tanksBefore, tiers});
      ruleEngine = pick.engine;
      log(`나누는 규칙: ${pick.reason}`);
    } catch (e) { pick = undefined; log(`나누는 규칙을 못 읽었습니다: ${short(e?.message, 120)} — 기본 순서(클로드 먼저)로 정합니다`); }
  } else {
    log('남은 양을 못 읽었습니다 — 기본 순서(클로드 먼저)로 정합니다');
  }
  if (engineOpt === 'auto' && ruleEngine === null) { log(`구현을 띄우지 않았습니다: ${pick?.reason ?? '규칙이 기다림입니다'}`); return 2; }
  const engine = engineOpt === 'auto' ? ruleEngine : engineOpt;
  const override = engine !== ruleEngine;
  if (override && !why) {
    log(`규칙은 ${ruleEngine ? `${ENGINE_LABEL[ruleEngine]} 차례` : '기다림'}인데 --engine=${engine}을 골랐습니다 — 이유를 --why="…"로 적어 주세요(맡긴 일 기록에 남습니다).`);
    return 2;
  }
  if (override) log(`⚠ 규칙은 ${ruleEngine ? `${ENGINE_LABEL[ruleEngine]} 차례` : '기다림'} — 덮어쓰기: ${why}`);
  if (engine === 'claude') {
    // 클로드 차례는 메인이 sonnet-worker를 직접 부른다(맡긴 일 기록은 메인이 npm run split -- start로 남긴다)
    log(`클로드 차례 — 메인이 sonnet-worker를 부릅니다(프롬프트 첫 줄 \`${slipRel}\`, effort: "high")`);
    return 3;
  }

  let slipText = '';
  try { slipText = readFileSync(slip, 'utf8'); } catch { /* 아래에서 바꿀 파일 0개로 걸린다 */ }
  const files = pickChangeableFiles(slipText);
  if (files.length === 0) { log('구현을 띄우지 않았습니다: ② 바꿀 파일에 경로가 없습니다'); return 2; }
  const implRel = implRelOf(slipRel);
  const implAbs = join(projectDir, implRel);
  const absPaths = [...files, implRel].map((rel) => resolve(projectDir, rel));
  let exe;
  try {
    exe = await findAgy({projectDir});
  } catch (e) {
    if (e?.code === 'AGY_TERMS_BLOCKED') {
      log(`⛔ 제미나이 띄우기 멈춤: ${e.message} — ${NEXT_ROAD(slipRel)}`);
      return 2;
    }
    log(`제미나이 명령줄(agy)을 못 찾았습니다(${short(e?.message, 160)}). ${NEXT_ROAD(slipRel)}`);
    return 2;
  }
  if (!exe) { log(`제미나이 명령줄(agy)을 못 찾았습니다. ${NEXT_ROAD(slipRel)}`); return 2; }
  const limitMs = timeoutMs ?? IMPL_TIMEOUT_MS;
  const firstPrompt = buildGeminiImplPrompt({slipRel, implRel, files});
  log(`구현 대화를 띄웁니다: ${slipRel} · 제미나이 Hydrogen · High(명령 없이) · 모델 ${GEMINI_IMPL_MODEL}`);
  if (dryRun) {
    log(`프로그램: ${exe}`);
    log(`인자(글 제외): ${buildGeminiImplArgs({settingsPath: '<설정 파일>', prompt: '<첫 글>'}).join(' ')}`);
    log(`설정: ${JSON.stringify(buildGeminiImplSettings({absPaths}))}`);
    log(`바꿀 파일: ${files.join(', ')}`);
    log(`보고 파일: ${implRel}`);
    log(`끝난 뒤 이 프로그램이 돌릴 시험 명령: ${pickSectionThreeCommands(slipText).join(' ; ')}`);
    log('첫 글:');
    log(firstPrompt);
    return 0;
  }

  mkdirSync(logDir, {recursive: true});
  const slipName = slipRel.split('/').pop().replace(/\.md$/, '');
  const sessionTag = randomUUID().slice(0, 8);
  const stampsRel = `${SLIP_DIR}/${stampsPathOf(slip).split(/[\\/]/).pop()}`;
  const settingsDir = mkdtempSync(join(tmpdir(), 'ihm-gemini-impl-'));
  const settingsPath = join(settingsDir, 'settings.json');
  writeFileSync(settingsPath, `${JSON.stringify(buildGeminiImplSettings({absPaths}), null, 2)}\n`, 'utf8');
  const convs = [];
  const revertedAll = [];
  const alertAll = [];
  const changedAll = [];
  const streamPaths = [];
  const reportSig = existsSync(implAbs) ? String(statSync(implAbs).mtimeMs) : null;
  const runTests = () => runSectionThree({slipText, runCommand: (argv2) => runCommandImpl(argv2, {cwd: projectDir})});
  const testLine = (sect) => sect.blocks.map((b) => `${b.cmd} → ${b.code ?? '없음'}`).join(' · ');

  async function converse(n, fix) {
    const prompt = n === 1 ? firstPrompt : buildGeminiImplPrompt({slipRel, implRel, files, fix});
    const args = buildGeminiImplArgs({settingsPath, prompt});
    const streamPath = join(logDir, `${slipName}-impl${n}-${sessionTag}.stream.jsonl`);
    writeFileSync(streamPath, '');
    streamPaths.push(streamPath);
    if (n > 1) log(`고쳐 쓰기 대화(${n}번째)를 띄웁니다(시험이 실패했습니다)`);
    const before = snapshotChanges(projectDir); // 띄우기 바로 직전에 찍는다(앞 대화·시험이 바꾼 것은 이 대화 탓이 아니다)
    const tracker = createGeminiTracker({watchWrites: true});
    const run = await runAgyConversation({exe, args, projectDir, streamPath, tracker, log, limitMs, spawnImpl});
    const after = snapshotChanges(projectDir);
    const changes = classifyChanges(before, after, {reviewRel: implRel, stampsRel, extraExpected: files});
    const undone = revertUnexpected({before, after, unexpected: changes.unexpected, projectDir, revertImpl});
    const t = tracker.state;
    const stamps = t.conversationId ? readStamps(slip).stamps.filter((s) => s.role === 'implement' && s.session === t.conversationId) : [];
    revertedAll.push(...undone.reverted);
    alertAll.push(...undone.alertOnly);
    for (const p of changes.expected) if (!changedAll.includes(p)) changedAll.push(p);
    const conv = {n, run, t, stamps, changes, undone};
    convs.push(conv);
    return conv;
  }

  let stopped = null; // 보고 파일 첫 줄이 `멈춤:`이면 그 줄
  let broken = null; // 오류·거절·빈 답으로 제대로 안 끝난 대화 (12/14 2-3 검사 지적 1 — 반쯤 고친 채 끊긴 구현이 성공으로 잡히지 않게)
  let timedOut = false;
  let sect = null;
  // 대화 하나를 본 뒤: 시간 초과·`멈춤:` 보고·제대로 안 끝남을 가린다. 셋 다 아니면 true(시험으로 간다)
  const settle = (c) => {
    timedOut = Boolean(c.run.timedOut);
    if (timedOut) return false;
    const first = readReportFirstLine(implAbs, reportSig);
    if (first && /^멈춤\s*[:：]/.test(first)) { stopped = first; return false; }
    if (!convEndedWell(c)) {
      broken = c;
      log(`⛔ ${c.n}번째 대화가 제대로 끝나지 않았습니다(끝 ${c.t.result?.status ?? '모름'} · 종료 코드 ${c.run.code ?? '없음'}${c.t.result?.responseEmpty ? ' · 마지막 답 비었음' : ''}) — 시험·고쳐 쓰기를 하지 않습니다`);
      return false;
    }
    return true;
  };
  try {
    const c1 = await converse(1, null);
    if (settle(c1)) {
      sect = runTests();
      log(`시험(이 프로그램이 돌림): ${testLine(sect)}`);
      if (!sect.allOk) {
        const c2 = await converse(2, buildFailureText(sect.blocks));
        if (settle(c2)) {
          sect = runTests();
          log(`시험(고쳐 쓰기 뒤 최종): ${testLine(sect)}`);
        }
      }
    }
  } finally {
    try { rmSync(settingsDir, {recursive: true, force: true}); } catch { /* 임시 폴더 정리 실패는 무시 */ }
  }

  const stampList = convs.flatMap((c) => c.stamps);
  const reportFirst = readReportFirstLine(implAbs, reportSig);
  const errors = convs.flatMap((c) => c.t.errors);
  log('— 구현 일꾼 정리 —');
  for (const c of convs) {
    const r = c.t.result;
    log(`대화 ${c.n}번째: ${String(c.t.conversationId ?? '모름').slice(0, 8)} · 끝 ${r?.status ?? (c.run.timedOut ? '시간 초과' : '모름')} · ${r?.minutes ?? '?'}분 · 거절 ${r?.denied?.length ?? 0}건 · 구현 도장 ${c.stamps.length}개 · 파일 쓰기 ${c.t.writes.length}번`);
  }
  log(`구현 도장: ${stampList.length ? stampList.map((s) => `${ENGINE_LABEL[s.app] ?? s.app} ${s.family} · ${s.effort}(대화 ${String(s.session).slice(0, 8)})`).join(' / ') : '안 찍힘'}`);
  log(`바뀐 파일: ${changedAll.join(', ') || '없음'}`);
  log(`막힌 호출: ${errors.length}건${errors.length ? ` (${errors.slice(0, 5).join(' / ')})` : ''}`);
  if (revertedAll.length) log(`예상 밖으로 바뀌어 되돌린 파일(띄우기 전에 깨끗했던 것): ${revertedAll.join(', ')}`);
  if (alertAll.length) log(`⚠ 되돌리지 않고 알림(띄우기 전부터 바뀌어 있던 파일 등) — 메인이 내용을 보고 판단: ${alertAll.join(', ')}`);
  log(`시험 결과: ${sect ? testLine(sect) : '돌리지 않음'}`);
  log(`보고 파일: ${implRel} · 첫 줄: ${reportFirst ?? '없음(이번 대화가 쓰지 않음)'}`);
  for (const p of streamPaths) log(`흐름 기록: ${p}`);

  const reportDone = Boolean(reportFirst && /^구현\s*끝/.test(reportFirst));
  if (!stopped && !broken && !timedOut && !reportDone) log('⚠ 보고 파일 첫 줄이 `구현 끝`이 아닙니다(이번 실행이 쓰지 않았거나 다른 글) — 성공으로 치지 않습니다');
  const ok = Boolean(!timedOut && !stopped && !broken && reportDone && sect?.allOk && stampList.length >= 1 && revertedAll.length === 0 && alertAll.length === 0);
  const code = stopped ? 3 : ok ? 0 : 1;
  if (stopped) log(`멈춤 보고: ${short(stopped, 200)} — ${NEXT_ROAD(slipRel)}`);
  else if (!ok) log(NEXT_ROAD(slipRel));

  try {
    let afterTank = null;
    try {
      const read = await readGeminiTank();
      if (read?.gemini?.known) { afterTank = read.gemini; updateTankCache(projectDir, 'gemini', afterTank, now()); }
    } catch { /* 남은 양을 못 읽어도 기록은 남긴다 */ }
    const rec = recordDelegationRun({
      projectDir, role: 'implement', engine: 'gemini', family: GEMINI_IMPL_FAMILY, effort: GEMINI_IMPL_EFFORT,
      task: `구현 ${slipRel.split('/').pop()}`, slip: slipRel, picked: ruleEngine, // 규칙 쪽 — 덮어쓰기가 기록에 남게(검사 띄우기와 같은 방식)
      why, before: tanksBefore, after: {gemini: afterTank},
      minutes: sumOrNull(convs.map((c) => c.t.result?.minutes)), turns: sumOrNull(convs.map((c) => c.t.result?.turns)),
      result: ok ? 'ok' : 'fail', session: convs.at(-1)?.t.conversationId ?? null, now: now(),
    });
    log(`맡긴 일 기록: ${rec.id}`);
  } catch (e) { log(`맡긴 일 기록을 못 남겼습니다: ${short(e?.message, 120)}`); }
  return code;
}

if (process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])) {
  runImpl(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e) => { console.error(e?.message ?? e); process.exitCode = 1; });
}
