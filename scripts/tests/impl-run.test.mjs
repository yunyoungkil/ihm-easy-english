// 제미나이 구현 일꾼을 메인이 뒤에서 띄우는 명령 시험 (2026-12-14 논의 2026-12-14-plan-claude-runs-gemini-review 2-3).
// 가짜 agy 실행기·가짜 명령 실행기·임시 폴더만 쓴다. 진짜 agy·claude·npm test는 돌리지 않는다.
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {PassThrough} from 'node:stream';
import test from 'node:test';
import {ledgerFileName, readTanksCache} from '../ai-split.mjs';
import {IMPL_CHAT_MARKER, findSlipInText} from '../model-gate.mjs';
import {SLIP_DIR, implRelOf, readStamps, writeStamp} from '../route-slip.mjs';
import {
  GEMINI_IMPL_MODEL, IMPL_TIMEOUT_MS, buildFailureText, buildGeminiImplArgs, buildGeminiImplPrompt, buildGeminiImplSettings, runImpl,
} from '../impl-run.mjs';

const SLIP_REL = `${SLIP_DIR}/2026-12-14-zz-impl-trial.md`;
const IMPL_REL = implRelOf(SLIP_REL);
const SLIP_TEXT = [
  '# 길 안내 한 장 · 구현 일꾼 시험', '',
  '## ① 지킬 규칙 줄', '내용', '',
  '## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일',
  '**읽을 파일**: `scripts/read-only.mjs`', '',
  '**바꿀 파일**', '1. `scripts/a.mjs` — 새', '2. `scripts/tests/a.test.mjs`', '',
  '**건드리면 안 되는 파일**: `scripts/never.mjs`', '',
  '## ③ 끝단 시험과 통과 기준', '1. `npm test` · `node --check scripts/a.mjs`', '',
  '## ④ 멈출 조건', '- `node --check scripts/never.mjs`', '',
].join('\n');
const FILES = ['scripts/a.mjs', 'scripts/tests/a.test.mjs'];
const CONV1 = 'conv-1111-aaaa-bbbb';
const CONV2 = 'conv-2222-cccc-dddd';
const NOW = () => new Date('2026-12-14T03:00:00Z');
const line = (o) => JSON.stringify(o);
const stampOf = (role, step, extra = {}) => ({role, step, app: 'claude', family: 'opus', effort: 'xhigh', model: 'm', session: 's', at: '2026-12-14T00:00:00Z', via: 'test', ...extra});
const tankOf = (week, five) => ({known: true, weekUsed: week, fiveHourUsed: five, weekResetsAt: null, fiveHourResetsAt: null});
const geminiTurnTanks = async () => ({claude: tankOf(0.84, 0.1), gemini: tankOf(0.01, 0.03), agyOther: {known: false, error: 'x'}}); // 클로드 예비선 아래 → 규칙은 제미나이
const claudeTurnTanks = async () => ({claude: tankOf(0.3, 0.1), gemini: tankOf(0.9, 0.1), agyOther: {known: false, error: 'x'}}); // 제미나이 예비선 아래 → 규칙은 클로드
const waitTanks = async () => ({claude: tankOf(0.9, 0.1), gemini: tankOf(0.9, 0.1), agyOther: {known: false, error: 'x'}}); // 둘 다 예비선 아래 → 기다림
const gemRead = async () => ({gemini: tankOf(0.02, 0.04), agyOther: {known: false, error: 'x'}});
const ledgerOf = (dir) => join(dir, 'data', 'ai-split', ledgerFileName());
const readLedger = (dir) => readFileSync(ledgerOf(dir), 'utf8').trim().split('\n').map((l) => JSON.parse(l));

const git = (dir, ...a) => { const r = spawnSync('git', a, {cwd: dir, encoding: 'utf8'}); assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`); return r.stdout; };
function makeGitRepo(dir) {
  git(dir, 'init', '-q');
  git(dir, 'config', 'user.email', 't@t.t');
  git(dir, 'config', 'user.name', 't');
  git(dir, 'config', 'commit.gpgsign', 'false');
  writeFileSync(join(dir, 'a.txt'), 'a0', 'utf8');
  writeFileSync(join(dir, 'b.txt'), 'b0', 'utf8');
  git(dir, 'add', 'a.txt', 'b.txt');
  git(dir, 'commit', '-q', '-m', 'init');
}
// 임시 폴더 + 흐름 기록 폴더. 길 안내는 설계 끝(ready) 도장까지 찍어 둔다(roles로 바꿀 수 있음).
const withImplTmp = async (fn, {roles = [['design', 'ready']], text = SLIP_TEXT} = {}) => {
  const dir = mkdtempSync(join(tmpdir(), 'impl-run-'));
  const logs = mkdtempSync(join(tmpdir(), 'impl-run-logs-'));
  try {
    mkdirSync(join(dir, SLIP_DIR), {recursive: true});
    writeFileSync(join(dir, SLIP_REL), text, 'utf8');
    for (const [role, step] of roles) writeStamp(join(dir, SLIP_REL), stampOf(role, step));
    return await fn(dir, logs);
  } finally {
    rmSync(dir, {recursive: true, force: true});
    rmSync(logs, {recursive: true, force: true});
  }
};

const implLines = ({conv = CONV1, status = 'SUCCESS', response = '구현을 마쳤습니다'} = {}) => [
  line({event: 'init', conversation_id: conv, init: {model: GEMINI_IMPL_MODEL, cwd: 'x', tools: []}}),
  line({event: 'step_update', step_update: {conversation_id: conv, step_index: 2, state: 'DONE', step_type: 'tool', tool_name: 'write_file', tool_info: {name: 'write_file', parameters: {Path: 'scripts/a.mjs'}}}}),
  line({event: 'result', result: {conversation_id: conv, status, response, duration_seconds: 372, num_turns: 9, usage: {}, denied_actions: []}}),
];
// 가짜 agy: 부를 때마다 plan의 다음 항목({lines, onStart})을 쓴다. onStart가 가짜 대화가 하는 일(파일 쓰기·도장)을 한다.
function fakeAgy(plan, calls) {
  return (exe, args, opts) => {
    const idx = calls.length;
    const step = plan[Math.min(idx, plan.length - 1)];
    const child = new EventEmitter();
    child.stdout = new PassThrough();
    child.stderr = new PassThrough();
    child.stdout.on('end', () => setImmediate(() => child.emit('close', 0)));
    calls.push({exe, args, opts});
    setImmediate(() => {
      try { step.onStart?.({exe, args, opts, idx}); } catch (e) { child.stderr.write(String(e?.stack ?? e)); }
      for (const l of step.lines ?? implLines()) child.stdout.write(`${l}\n`);
      child.stdout.end();
      child.stderr.end();
    });
    return child;
  };
}
// 구현 대화가 하는 일: 바꿀 파일·보고 파일 쓰기 + (문지기가 찍어 줄) 구현 도장
const doWork = (dir, {conv = CONV1, report = '구현 끝\n\n바꾼 파일: scripts/a.mjs\n', stamp = true, extra = null} = {}) => () => {
  mkdirSync(join(dir, 'scripts', 'tests'), {recursive: true});
  writeFileSync(join(dir, 'scripts', 'a.mjs'), 'export const a = 1;\n', 'utf8');
  writeFileSync(join(dir, IMPL_REL), report, 'utf8');
  if (stamp) writeStamp(join(dir, SLIP_REL), stampOf('implement', 'start', {app: 'gemini', family: 'hydrogen', effort: 'high', session: conv}));
  extra?.();
};
// 가짜 시험 실행기: npm test의 종료 코드를 호출 순서대로 정한다(codes 끝나면 마지막 값 유지)
function fakeRunCommand(ran, npmCodes = [0]) {
  let npmCalls = 0;
  return (argv) => {
    ran.push(argv.join(' '));
    if (argv.join(' ') === 'npm test') {
      const code = npmCodes[Math.min(npmCalls, npmCodes.length - 1)];
      npmCalls += 1;
      return code === 0
        ? {code: 0, output: 'ℹ tests 3\nℹ pass 3\nℹ fail 0\nℹ cancelled 0\nℹ skipped 0'}
        : {code, output: '✖ 시험 하나가 깨짐 (a.test.mjs)\nℹ tests 3\nℹ pass 2\nℹ fail 1\nℹ cancelled 0\nℹ skipped 0'};
    }
    return {code: 0, output: '통과'};
  };
}
const baseOpts = (dir, logDir, logs, extra = {}) => ({
  projectDir: dir, log: (s) => logs.push(s), logDir, now: NOW, readTanksImpl: geminiTurnTanks, readGeminiTank: gemRead,
  findAgy: () => 'C:/fake/agy.exe', runCommandImpl: fakeRunCommand([]), ...extra,
});
const run = (args, opts) => runImpl(args, opts);

test('buildGeminiImplArgs·Settings·Prompt: 모델·시간 제한·위험 옵션 없음 / 명령·MCP·웹 막기·파일마다 허락 / 글 줄 순서 ①~⑦와 고쳐 쓰기', () => {
  const args = buildGeminiImplArgs({settingsPath: 'S.json', prompt: 'P'});
  const at = (flag) => args[args.indexOf(flag) + 1];
  assert.equal(GEMINI_IMPL_MODEL, 'gemini-4-hydrogen-high');
  assert.equal(at('--model'), 'gemini-4-hydrogen-high');
  assert.equal(at('--print-timeout'), '2400s');
  assert.equal(at('--output-format'), 'stream-json');
  assert.equal(at('--settings'), 'S.json');
  assert.equal(at('-p'), 'P');
  assert.ok(args.includes('--disable-slash-commands'));
  assert.ok(!args.some((a) => /dangerously-skip-permissions|--sandbox/.test(a)), '권한 건너뛰기 옵션 없음');
  assert.equal(IMPL_TIMEOUT_MS, 45 * 60 * 1000);

  const s = buildGeminiImplSettings();
  assert.deepEqual(s.permissions.allow, [], '파일을 안 주면 허락 없음');
  assert.deepEqual(s.permissions.deny, ['command(*)', 'mcp(*)', 'read_url(*)', 'execute_url(*)']);
  assert.equal(s.toolPermission, 'request-review');
  assert.equal(s.agentMode, '');
  const w = buildGeminiImplSettings({absPaths: ['c:\\repo\\scripts\\a.mjs', 'C:\\repo\\x.impl.md']});
  assert.deepEqual(w.permissions.allow, [
    'write_file(C:\\repo\\scripts\\a.mjs)', 'write_file(C:/repo/scripts/a.mjs)', 'write_file(c:\\repo\\scripts\\a.mjs)', 'write_file(c:/repo/scripts/a.mjs)',
    'write_file(C:\\repo\\x.impl.md)', 'write_file(C:/repo/x.impl.md)',
  ], '소문자 드라이브는 파일마다 4모양(대문자 모양 먼저), 대문자 드라이브는 2모양');
  assert.deepEqual(w.permissions.deny, s.permissions.deny);

  const prompt = buildGeminiImplPrompt({slipRel: SLIP_REL, implRel: IMPL_REL, files: FILES});
  const lines = prompt.split('\n');
  assert.equal(lines.length, 7);
  assert.ok(lines[0].startsWith(IMPL_CHAT_MARKER) && lines[0].includes('제미나이 Hydrogen (High) 구현 일꾼'), '첫 줄 표시');
  assert.equal(lines[1], `길 안내 한 장: ${SLIP_REL}`);
  assert.match(lines[2], /처음부터 끝까지 읽고 그대로 구현한다.*④에 해당하면 고치지 말고 멈춘다/);
  assert.ok(lines[3].startsWith('바꿀 수 있는 파일(다른 파일 쓰기는 막혀 있다): ') && lines[3].includes('scripts/a.mjs') && lines[3].includes('scripts/tests/a.test.mjs'));
  assert.match(lines[4], /명령\(터미널\)은 쓸 수 없다.*시험은 끝난 뒤 띄우는 프로그램이 ③의 명령으로 돌린다/);
  assert.ok(lines[5].includes(IMPL_REL) && lines[5].includes('`구현 끝`') && lines[5].includes('`멈춤: <이유>`'));
  assert.equal(lines[6], '커밋하지 않는다.');
  assert.equal(findSlipInText(prompt), SLIP_REL, '문지기가 첫 글에서 길 안내를 이 경로로 찾는다(보고 파일·다른 경로보다 먼저)');

  const fix = buildGeminiImplPrompt({slipRel: SLIP_REL, implRel: IMPL_REL, files: FILES, fix: '### `npm test` (종료 코드 1)\n✖ 시험 하나가 깨짐'});
  const fl = fix.split('\n');
  assert.equal(fl[0], lines[0], '같은 첫 줄 표시');
  assert.equal(findSlipInText(fix), SLIP_REL);
  assert.match(fl[7], /^고쳐 쓰기\(2번째 대화\): 띄우는 프로그램이 돌린 시험이 실패했다\..*`## 고쳐 쓰기` 절을 덧붙인다/);
  assert.ok(fix.includes('✖ 시험 하나가 깨짐') && fix.includes('### `npm test` (종료 코드 1)'));

  assert.equal(buildFailureText([{cmd: 'npm test', code: 1, lines: ['✖ x', 'ℹ fail 1']}, {cmd: 'node --check a', code: 0, lines: ['통과']}]), '### `npm test` (종료 코드 1)\n✖ x\nℹ fail 1', '실패한 명령만');
  assert.equal(buildFailureText([{cmd: 'npm test', code: null, lines: []}]), '### `npm test` (종료 코드 없음)');
});

test('runImpl ①: 클로드 주간 0.84면 auto가 제미나이 — 설정·글·인자가 맞고, 대화가 바꿀 파일·보고 파일을 쓰고 시험 통과 → 종료 0, 맡긴 일 두 줄·남은 양 저장소가 맞는다', async () => {
  await withImplTmp(async (dir, logDir) => {
    makeGitRepo(dir); // 바뀐 파일 대조는 git 상태를 본다
    const logs = [];
    const calls = [];
    const ran = [];
    let settings = null;
    const code = await run([SLIP_REL], baseOpts(dir, logDir, logs, {
      runCommandImpl: fakeRunCommand(ran),
      spawnImpl: fakeAgy([{lines: implLines(), onStart: ({args}) => { settings = JSON.parse(readFileSync(args[args.indexOf('--settings') + 1], 'utf8')); doWork(dir)(); }}], calls),
    }));
    const text = logs.join('\n');
    assert.equal(code, 0, text);
    assert.match(text, /나누는 규칙: 구현 → 제미나이/);
    assert.equal(calls.length, 1, '띄우기 1번');
    assert.equal(calls[0].exe, 'C:/fake/agy.exe');
    assert.equal(calls[0].opts.cwd, dir);
    const args = calls[0].args;
    const at = (flag) => args[args.indexOf(flag) + 1];
    assert.equal(at('--model'), 'gemini-4-hydrogen-high');
    assert.equal(at('--print-timeout'), '2400s');
    assert.equal(at('-p'), buildGeminiImplPrompt({slipRel: SLIP_REL, implRel: IMPL_REL, files: FILES}));
    assert.ok(at('-p').startsWith(IMPL_CHAT_MARKER));
    assert.ok(!args.includes('--dangerously-skip-permissions'));
    // 설정: 명령 등 막기 + 바꿀 파일 2개와 보고 파일만 쓰기 허락
    assert.deepEqual(settings.permissions.deny, ['command(*)', 'mcp(*)', 'read_url(*)', 'execute_url(*)']);
    const allow = settings.permissions.allow.join('\n').replace(/\\/g, '/').toLowerCase();
    for (const rel of [...FILES, IMPL_REL]) assert.ok(allow.includes(`write_file(${join(dir, rel).replace(/\\/g, '/').toLowerCase()})`), `허락: ${rel}`);
    assert.ok(!allow.includes('never.mjs') && !allow.includes('read-only.mjs'), '목록 밖 파일은 허락하지 않는다');
    assert.ok(!existsSync(args[args.indexOf('--settings') + 1]), '임시 설정 폴더는 정리된다');
    // 시험은 띄우는 프로그램이 돌렸다(명령마다 한 번)
    assert.deepEqual(ran, ['npm test', 'node --check scripts/a.mjs']);
    // 도장·보고
    const stamps = readStamps(join(dir, SLIP_REL)).stamps.filter((s) => s.role === 'implement');
    assert.equal(stamps.length, 1);
    assert.match(text, /구현 도장: 제미나이 hydrogen · high\(대화 conv-111\)/);
    assert.match(text, /대화 1번째: conv-111 · 끝 SUCCESS · 6\.2분 · 거절 0건 · 구현 도장 1개/);
    assert.match(text, /대화 1번째:.*파일 쓰기 1번/);
    assert.match(text, /✔ 파일 쓰기: scripts\/a\.mjs \(write_file\)/);
    assert.match(text, /바뀐 파일: .*scripts\/a\.mjs/);
    assert.match(text, /시험 결과: npm test → 0 · node --check scripts\/a\.mjs → 0/);
    assert.match(text, /보고 파일: knowledge\/handoff\/route-slips\/2026-12-14-zz-impl-trial\.impl\.md · 첫 줄: 구현 끝/);
    assert.match(text, /맡긴 일 기록: split-/);
    assert.ok(!text.includes('다음 길:'));
    // 맡긴 일 두 줄 + 남은 양 저장소
    const rows = readLedger(dir);
    assert.equal(rows.length, 2);
    assert.deepEqual([rows[0].type, rows[0].role, rows[0].engine, rows[0].family, rows[0].effort, rows[0].picked, rows[0].override, rows[0].session], ['start', 'implement', 'gemini', 'hydrogen', 'high', 'gemini', false, CONV1]);
    assert.equal(rows[0].slip, SLIP_REL);
    assert.equal(rows[0].before.claude.weekUsed, 0.84);
    assert.deepEqual([rows[1].type, rows[1].result, rows[1].turns, rows[1].minutes], ['end', 'ok', 9, 6.2]);
    assert.equal(rows[1].after.gemini.weekUsed, 0.02);
    assert.equal(readTanksCache(dir).gemini.weekUsed, 0.02);
  });
});

test('runImpl ②: 첫 대화 뒤 시험이 실패하면 실패 출력과 함께 고쳐 쓰기 대화를 1번 더 띄우고, 통과하면 종료 0·맡긴 일 1건(분·주고받기는 두 대화의 합)', async () => {
  await withImplTmp(async (dir, logDir) => {
    const logs = [];
    const calls = [];
    const ran = [];
    const code = await run([SLIP_REL], baseOpts(dir, logDir, logs, {
      runCommandImpl: fakeRunCommand(ran, [1, 0]), // 첫 시험은 실패, 고친 뒤 시험은 통과
      spawnImpl: fakeAgy([
        {lines: implLines({conv: CONV1}), onStart: doWork(dir, {conv: CONV1})},
        {lines: implLines({conv: CONV2}), onStart: () => {
          writeFileSync(join(dir, 'scripts', 'a.mjs'), 'export const a = 2;\n', 'utf8');
          writeFileSync(join(dir, IMPL_REL), `${readFileSync(join(dir, IMPL_REL), 'utf8')}\n## 고쳐 쓰기\n시험을 고침\n`, 'utf8');
          writeStamp(join(dir, SLIP_REL), stampOf('implement', 'start', {app: 'gemini', family: 'hydrogen', effort: 'high', session: CONV2}));
        }},
      ], calls),
    }));
    const text = logs.join('\n');
    assert.equal(code, 0, text);
    assert.equal(calls.length, 2, '띄우기 2번(3번째는 없다)');
    const second = calls[1].args[calls[1].args.indexOf('-p') + 1];
    assert.ok(second.startsWith(IMPL_CHAT_MARKER), '같은 첫 줄 표시');
    assert.ok(second.includes('고쳐 쓰기(2번째') && second.includes('## 고쳐 쓰기'));
    assert.ok(second.includes('### `npm test` (종료 코드 1)') && second.includes('✖ 시험 하나가 깨짐') && second.includes('ℹ fail 1'), '실패 출력');
    assert.ok(!second.includes('node --check scripts/a.mjs'), '통과한 명령은 안 넣는다');
    assert.deepEqual(ran, ['npm test', 'node --check scripts/a.mjs', 'npm test', 'node --check scripts/a.mjs'], '시험은 두 번(대화마다) 돌렸다');
    assert.match(text, /고쳐 쓰기 대화\(2번째\)를 띄웁니다/);
    assert.match(text, /대화 2번째: conv-222/);
    assert.match(text, /시험\(고쳐 쓰기 뒤 최종\): npm test → 0/);
    assert.equal(readStamps(join(dir, SLIP_REL)).stamps.filter((s) => s.role === 'implement').length, 2, '대화마다 구현 도장');
    assert.match(text, /구현 도장: .*conv-111.* \/ .*conv-222/);
    assert.match(readFileSync(join(dir, IMPL_REL), 'utf8'), /^구현 끝[\s\S]*## 고쳐 쓰기/, '보고 파일은 덮어쓰지 않고 덧붙임');
    const rows = readLedger(dir);
    assert.equal(rows.length, 2, '맡긴 일은 1건(시작·끝 두 줄)');
    assert.deepEqual([rows[0].session, rows[1].result, rows[1].minutes, rows[1].turns], [CONV2, 'ok', 12.4, 18]);
  });
});

test('runImpl ③: 고쳐 쓴 뒤에도 시험이 실패하면 종료 1·다음 길 안내·3번째 대화는 없다', async () => {
  await withImplTmp(async (dir, logDir) => {
    const logs = [];
    const calls = [];
    const ran = [];
    const code = await run([SLIP_REL], baseOpts(dir, logDir, logs, {
      runCommandImpl: fakeRunCommand(ran, [1]),
      spawnImpl: fakeAgy([{lines: implLines({conv: CONV1}), onStart: doWork(dir, {conv: CONV1})}, {lines: implLines({conv: CONV2}), onStart: doWork(dir, {conv: CONV2})}], calls),
    }));
    const text = logs.join('\n');
    assert.equal(code, 1, text);
    assert.equal(calls.length, 2);
    assert.match(text, /시험\(고쳐 쓰기 뒤 최종\): npm test → 1/);
    assert.match(text, /다음 길: 메인이 보고 파일·바뀐 파일·시험 출력을 보고 직접 고치거나, sonnet-worker를 부릅니다/);
    assert.equal(readLedger(dir)[1].result, 'fail');
  });
});

test('runImpl(2-3 검사 지적 1): 첫 대화가 오류·빈 답으로 끝나면 바꿀 파일을 하나 썼어도 시험·고쳐 쓰기 없이 종료 1, 보고 파일이 `구현 끝`이 아니면 시험이 통과해도 실패', async () => {
  for (const [label, lines] of [
    ['끝 ERROR', implLines({status: 'ERROR'})],
    ['마지막 답 비었음', implLines({response: '  '})],
  ]) {
    await withImplTmp(async (dir, logDir) => {
      const logs = [];
      const calls = [];
      const ran = [];
      const code = await run([SLIP_REL], baseOpts(dir, logDir, logs, {
        runCommandImpl: fakeRunCommand(ran),
        spawnImpl: fakeAgy([{lines, onStart: doWork(dir, {report: '구현 끝\n(반쯤 하다 끊김)\n'})}], calls),
      }));
      const text = logs.join('\n');
      assert.equal(code, 1, `${label}\n${text}`);
      assert.equal(calls.length, 1, `${label}: 고쳐 쓰기 대화를 띄우지 않는다`);
      assert.deepEqual(ran, [], `${label}: 시험을 돌리지 않는다`);
      assert.match(text, /⛔ 1번째 대화가 제대로 끝나지 않았습니다/);
      assert.match(text, /다음 길:/);
      assert.equal(readLedger(dir)[1].result, 'fail');
    });
  }
  // 대화·시험은 다 좋은데 보고 파일을 안 썼다 → 실패
  await withImplTmp(async (dir, logDir) => {
    const logs = [];
    const ran = [];
    const noReport = () => {
      mkdirSync(join(dir, 'scripts', 'tests'), {recursive: true});
      writeFileSync(join(dir, 'scripts', 'a.mjs'), 'export const a = 1;\n', 'utf8');
      writeStamp(join(dir, SLIP_REL), stampOf('implement', 'start', {app: 'gemini', family: 'hydrogen', effort: 'high', session: CONV1}));
    };
    const code = await run([SLIP_REL], baseOpts(dir, logDir, logs, {runCommandImpl: fakeRunCommand(ran), spawnImpl: fakeAgy([{lines: implLines(), onStart: noReport}], [])}));
    const text = logs.join('\n');
    assert.equal(code, 1, text);
    assert.deepEqual(ran, ['npm test', 'node --check scripts/a.mjs'], '시험은 돌렸다');
    assert.match(text, /⚠ 보고 파일 첫 줄이 `구현 끝`이 아닙니다/);
    assert.equal(readLedger(dir)[1].result, 'fail');
  });
});

test('runImpl(2-3 검사 지적 1): 고쳐 쓰기 대화가 보고 파일을 `멈춤:`으로 바꾸면 최종 시험 없이 종료 3, 오류로 끝나면 종료 1', async () => {
  await withImplTmp(async (dir, logDir) => {
    const logs = [];
    const ran = [];
    const code = await run([SLIP_REL], baseOpts(dir, logDir, logs, {
      runCommandImpl: fakeRunCommand(ran, [1]),
      spawnImpl: fakeAgy([
        {lines: implLines({conv: CONV1}), onStart: doWork(dir, {conv: CONV1})},
        {lines: implLines({conv: CONV2}), onStart: () => writeFileSync(join(dir, IMPL_REL), '멈춤: 기존 시험 기대값을 바꿔야 함\n', 'utf8')},
      ], []),
    }));
    const text = logs.join('\n');
    assert.equal(code, 3, text);
    assert.deepEqual(ran, ['npm test', 'node --check scripts/a.mjs'], '최종 시험은 안 돌린다');
    assert.match(text, /멈춤 보고: 멈춤: 기존 시험 기대값을 바꿔야 함/);
  });
  await withImplTmp(async (dir, logDir) => {
    const logs = [];
    const ran = [];
    const code = await run([SLIP_REL], baseOpts(dir, logDir, logs, {
      runCommandImpl: fakeRunCommand(ran, [1, 0]),
      spawnImpl: fakeAgy([
        {lines: implLines({conv: CONV1}), onStart: doWork(dir, {conv: CONV1})},
        {lines: implLines({conv: CONV2, status: 'ERROR'}), onStart: doWork(dir, {conv: CONV2})},
      ], []),
    }));
    const text = logs.join('\n');
    assert.equal(code, 1, text);
    assert.match(text, /⛔ 2번째 대화가 제대로 끝나지 않았습니다/);
    assert.deepEqual(ran, ['npm test', 'node --check scripts/a.mjs'], '끊긴 고쳐 쓰기 뒤에는 시험을 다시 안 돌린다');
  });
});

test('runImpl ④: 보고 파일 첫 줄이 `멈춤:`이면 시험도 고쳐 쓰기도 없이 종료 3(메인이 판단)·기록은 실패로 남는다', async () => {
  await withImplTmp(async (dir, logDir) => {
    const logs = [];
    const calls = [];
    const ran = [];
    const code = await run([SLIP_REL], baseOpts(dir, logDir, logs, {
      runCommandImpl: fakeRunCommand(ran),
      spawnImpl: fakeAgy([{lines: implLines(), onStart: doWork(dir, {report: '멈춤: ④ 조건에 걸림 — 기존 시험 기대값을 바꿔야 함\n\n무엇이 막혔는지 …\n'})}], calls),
    }));
    const text = logs.join('\n');
    assert.equal(code, 3, text);
    assert.equal(calls.length, 1);
    assert.deepEqual(ran, [], '시험을 돌리지 않는다');
    assert.match(text, /멈춤 보고: 멈춤: ④ 조건에 걸림/);
    assert.match(text, /시험 결과: 돌리지 않음/);
    assert.equal(readLedger(dir)[1].result, 'fail');
  });
});

test('runImpl ⑤: 일꾼 밖에서 파일이 바뀌어도 되돌리거나 지우지 않고 알림만 찍고, 시험 통과·도장 있음이면 종료 0', async () => {
  await withImplTmp(async (dir, logDir) => {
    makeGitRepo(dir);
    writeFileSync(join(dir, 'b.txt'), 'b-사람이 먼저 바꿈', 'utf8'); // 띄우기 전부터 바뀌어 있던 파일
    const logs = [];
    const code = await run([SLIP_REL], baseOpts(dir, logDir, logs, {
      runCommandImpl: fakeRunCommand([]),
      spawnImpl: fakeAgy([{lines: implLines(), onStart: doWork(dir, {extra: () => {
        writeFileSync(join(dir, 'a.txt'), 'a-일꾼이 몰래 고침', 'utf8'); // 깨끗했던 추적 파일
        writeFileSync(join(dir, 'new.txt'), '새로 생김', 'utf8'); // 새 파일
        writeFileSync(join(dir, 'b.txt'), 'b-일꾼이 또 고침', 'utf8'); // 이미 바뀌어 있던 파일
      }})}], []),
    }));
    const text = logs.join('\n');
    assert.equal(code, 0, text);
    assert.equal(readFileSync(join(dir, 'a.txt'), 'utf8'), 'a-일꾼이 몰래 고침', '추적 파일도 되돌리지 않는다');
    assert.ok(existsSync(join(dir, 'new.txt')), '새 파일도 그대로 남는다');
    assert.equal(readFileSync(join(dir, 'b.txt'), 'utf8'), 'b-일꾼이 또 고침', '이미 바뀌어 있던 파일도 건드리지 않았다');
    assert.match(text, /⚠ 일꾼 밖에서 바뀐 파일\(되돌리지 않음 — 메인·자동 일이 바꾼 것으로 봄\) — 메인이 내용을 보고 판단: .*a\.txt/);
    assert.match(text, /⚠ 일꾼 밖에서 바뀐 파일\(되돌리지 않음 — 메인·자동 일이 바꾼 것으로 봄\) — 메인이 내용을 보고 판단: .*new\.txt/);
    assert.match(text, /⚠ 일꾼 밖에서 바뀐 파일\(되돌리지 않음 — 메인·자동 일이 바꾼 것으로 봄\) — 메인이 내용을 보고 판단: .*b\.txt/);
    assert.ok(existsSync(join(dir, 'scripts', 'a.mjs')), '바꿀 파일은 남는다');
    assert.ok(existsSync(join(dir, IMPL_REL)), '보고 파일도 남는다');
    assert.ok(!text.includes('다음 길:'), '성공이므로 다음 길 안내가 없다');
  });
});

test('runImpl ⑥: 규칙이 클로드 차례면 띄우지 않고 sonnet-worker 안내만 찍고 종료 3·기록 없음 / --engine=claude도 이유가 있어야 한다', async () => {
  await withImplTmp(async (dir, logDir) => {
    const logs = [];
    const calls = [];
    const opts = baseOpts(dir, logDir, logs, {readTanksImpl: claudeTurnTanks, spawnImpl: fakeAgy([{}], calls), findAgy: () => { throw new Error('agy를 찾으면 안 된다'); }});
    assert.equal(await run([SLIP_REL], opts), 3);
    assert.equal(calls.length, 0);
    const text = logs.join('\n');
    assert.match(text, /나누는 규칙: 구현 → 클로드/);
    assert.match(text, new RegExp(`클로드 차례 — 메인이 sonnet-worker를 부릅니다\\(프롬프트 첫 줄 \`${SLIP_REL.replace(/[.]/g, '\\.')}\`, effort: "high"\\)`));
    assert.ok(!existsSync(ledgerOf(dir)), '기록은 메인이 npm run split -- start로 남긴다');
    // 규칙은 제미나이인데 클로드를 이유 없이 고르면 거절(2), 이유가 있으면 안내하고 3
    logs.length = 0;
    const gemRule = baseOpts(dir, logDir, logs, {spawnImpl: fakeAgy([{}], calls), findAgy: () => { throw new Error('agy를 찾으면 안 된다'); }});
    assert.equal(await run([SLIP_REL, '--engine=claude'], gemRule), 2);
    assert.match(logs.join('\n'), /--why=/);
    assert.equal(await run([SLIP_REL, '--engine=claude', '--why=클로드가 더 안전한 작업이라'], gemRule), 3);
    assert.match(logs.join('\n'), /⚠ 규칙은 제미나이 차례 — 덮어쓰기: 클로드가 더 안전한 작업이라/);
    assert.equal(calls.length, 0);
    assert.ok(!existsSync(ledgerOf(dir)));
  });
});

test('runImpl ⑦⑧: 규칙이 기다림이면 띄우지 않고 2 / --engine이 규칙과 다르면 --why 없이는 거절 2·있으면 덮어쓰기로 기록하고 띄운다 / 남은 양을 못 읽으면 기본 순서(클로드)', async () => {
  await withImplTmp(async (dir, logDir) => {
    const logs = [];
    const calls = [];
    const base = baseOpts(dir, logDir, logs, {spawnImpl: fakeAgy([{lines: implLines(), onStart: doWork(dir)}], calls)});
    assert.equal(await run([SLIP_REL], {...base, readTanksImpl: waitTanks}), 2);
    assert.equal(calls.length, 0);
    assert.match(logs.join('\n'), /구현을 띄우지 않았습니다: 구현 → 기다림/);
    // 규칙은 기다림인데 제미나이를 고르면 이유가 있어야 한다
    assert.equal(await run([SLIP_REL, '--engine=gemini'], {...base, readTanksImpl: waitTanks}), 2);
    assert.match(logs.join('\n'), /--why=/);
    assert.equal(calls.length, 0);
    assert.equal(await run([SLIP_REL, '--engine=gpt'], base), 2, '모르는 엔진 이름');
    // 남은 양을 못 읽으면 기본 순서(클로드) → auto는 클로드 안내 3
    logs.length = 0;
    assert.equal(await run([SLIP_REL], {...base, readTanksImpl: async () => { throw new Error('읽기 실패'); }}), 3);
    assert.match(logs.join('\n'), /남은 양을 못 읽었습니다 — 기본 순서\(클로드 먼저\)/);
    assert.equal(calls.length, 0);
    // 규칙은 클로드인데 --engine=gemini --why → 제미나이를 띄우고 기록에 override·why·picked
    logs.length = 0;
    const code = await run([SLIP_REL, '--engine=gemini', '--why=클로드 몫을 아끼려고'], {...base, readTanksImpl: claudeTurnTanks, runCommandImpl: fakeRunCommand([])});
    assert.equal(code, 0, logs.join('\n'));
    assert.equal(calls.length, 1);
    assert.match(logs.join('\n'), /⚠ 규칙은 클로드 차례 — 덮어쓰기: 클로드 몫을 아끼려고/);
    const rows = readLedger(dir);
    assert.deepEqual([rows[0].engine, rows[0].picked, rows[0].override, rows[0].why], ['gemini', 'claude', true, '클로드 몫을 아끼려고']);
  });
});

test('runImpl ⑨⑩⑬: 길 안내가 ready가 아니거나 바꿀 파일이 하나도 없거나 agy를 못 찾으면 띄우지 않고 2', async () => {
  const dead = (calls) => fakeAgy([{}], calls);
  for (const [roles, expect] of [[[], /설계 끝 도장이 없습니다/], [[['design', 'ready'], ['implement', 'start']], /이미 구현 도장이 있습니다/], [[['design', 'ready'], ['implement', 'start'], ['review', 'start']], /이미 구현 도장이 있습니다/]]) {
    await withImplTmp(async (dir, logDir) => {
      const logs = [];
      const calls = [];
      assert.equal(await run([SLIP_REL], baseOpts(dir, logDir, logs, {spawnImpl: dead(calls)})), 2);
      assert.match(logs.join('\n'), expect);
      assert.equal(calls.length, 0);
      assert.ok(!existsSync(ledgerOf(dir)));
    }, {roles});
  }
  // ⑩ 바꿀 파일 0개
  await withImplTmp(async (dir, logDir) => {
    const logs = [];
    const calls = [];
    assert.equal(await run([SLIP_REL], baseOpts(dir, logDir, logs, {spawnImpl: dead(calls)})), 2);
    assert.match(logs.join('\n'), /② 바꿀 파일에 경로가 없습니다/);
    assert.equal(calls.length, 0);
  }, {text: SLIP_TEXT.replace('**바꿀 파일**', '고칠 것')});
  // ⑬ agy 못 찾음
  await withImplTmp(async (dir, logDir) => {
    const logs = [];
    const calls = [];
    assert.equal(await run([SLIP_REL], baseOpts(dir, logDir, logs, {spawnImpl: dead(calls), findAgy: () => null})), 2);
    assert.match(logs.join('\n'), /제미나이 명령줄\(agy\)을 못 찾았습니다.*다음 길:/);
    assert.equal(calls.length, 0);
    // 쓰는 법·없는 길 안내
    logs.length = 0;
    assert.equal(await run([], baseOpts(dir, logDir, logs)), 2);
    assert.match(logs.join('\n'), /쓰는 법/);
    assert.equal(await run(['없는-길-안내'], baseOpts(dir, logDir, logs)), 2);
  });
});

test('runImpl ⑪: 구현 대화가 끝나지 않으면 제한 시간에 끄고 시험 없이 종료 1·기록은 실패', async () => {
  const hang = (killed) => (exe) => {
    const child = new EventEmitter();
    child.stdout = new PassThrough();
    child.stderr = new PassThrough();
    child.kill = () => { killed.push(exe); };
    return child; // 아무것도 내보내지 않고 끝나지도 않는다
  };
  await withImplTmp(async (dir, logDir) => {
    const killed = [];
    const logs = [];
    const ran = [];
    const code = await run([SLIP_REL], baseOpts(dir, logDir, logs, {spawnImpl: hang(killed), findAgy: () => 'agy-x', runCommandImpl: fakeRunCommand(ran), timeoutMs: 30}));
    assert.equal(code, 1, logs.join('\n'));
    assert.deepEqual(killed, ['agy-x'], '멈춘 대화를 끈다');
    assert.match(logs.join('\n'), /제한 시간\(\d+분\)을 넘어 멈춥니다/);
    assert.deepEqual(ran, [], '시험도 고쳐 쓰기도 없다');
    assert.equal(readStamps(join(dir, SLIP_REL)).stamps.filter((s) => s.role === 'implement').length, 0);
    assert.equal(readLedger(dir)[1].result, 'fail');
    assert.match(logs.join('\n'), /다음 길:/);
  });
});

test('runImpl ⑫: 미리 보기는 아무것도 띄우지 않고 시험도 안 돌리고 파일도 만들지 않는다', async () => {
  await withImplTmp(async (dir, logDir) => {
    const logs = [];
    const calls = [];
    const ran = [];
    const code = await run([SLIP_REL, '--dry-run'], baseOpts(dir, logDir, logs, {spawnImpl: fakeAgy([{}], calls), runCommandImpl: fakeRunCommand(ran), findAgy: () => 'C:/fake/agy.exe'}));
    assert.equal(code, 0);
    assert.equal(calls.length, 0);
    assert.equal(ran.length, 0, '시험 명령도 돌리지 않는다');
    assert.ok(!existsSync(ledgerOf(dir)), '기록하지 않는다');
    assert.ok(!existsSync(join(dir, IMPL_REL)), '보고 파일을 만들지 않는다');
    assert.ok(!existsSync(join(dir, 'scripts')), '다른 파일도 안 만든다');
    assert.deepEqual(readdirSync(logDir), [], '흐름 기록도 안 만든다');
    const text = logs.join('\n');
    assert.match(text, /프로그램: C:\/fake\/agy\.exe/);
    assert.match(text, /--model gemini-4-hydrogen-high/);
    assert.match(text, /"deny":\["command\(\*\)","mcp\(\*\)","read_url\(\*\)","execute_url\(\*\)"\]/);
    assert.match(text, /바꿀 파일: scripts\/a\.mjs, scripts\/tests\/a\.test\.mjs/);
    assert.match(text, /끝난 뒤 이 프로그램이 돌릴 시험 명령: npm test ; node --check scripts\/a\.mjs/);
    assert.ok(text.includes(IMPL_CHAT_MARKER));
    // 미리 보기에서도 클로드 차례면 안내만 하고 3
    logs.length = 0;
    assert.equal(await run([SLIP_REL, '--dry-run'], baseOpts(dir, logDir, logs, {readTanksImpl: claudeTurnTanks})), 3);
  });
});

test('runImpl 약관 지킴이(2-4): findAgy가 AGY_TERMS_BLOCKED를 던지면 종료 2·⛔ 로그·spawn 0번, 보통 오류면 종료 2·못 찾았습니다', async () => {
  await withImplTmp(async (dir, logDir) => {
    const logs = [];
    const calls = [];
    const blockedCode = await run([SLIP_REL], baseOpts(dir, logDir, logs, {
      spawnImpl: fakeAgy([{}], calls),
      findAgy: async () => {
        const err = new Error('공식 안내에서 허용 문장이 사라졌습니다');
        err.code = 'AGY_TERMS_BLOCKED';
        throw err;
      },
    }));
    assert.equal(blockedCode, 2);
    assert.equal(calls.length, 0);
    assert.match(logs.join('\n'), /⛔ 제미나이 띄우기 멈춤: 공식 안내에서 허용 문장이 사라졌습니다 — 다음 길:/);

    logs.length = 0;
    const errCode = await run([SLIP_REL], baseOpts(dir, logDir, logs, {
      spawnImpl: fakeAgy([{}], calls),
      findAgy: async () => { throw new Error('찾기 오류'); },
    }));
    assert.equal(errCode, 2);
    assert.equal(calls.length, 0);
    assert.match(logs.join('\n'), /제미나이 명령줄\(agy\)을 못 찾았습니다\(찾기 오류\)\. 다음 길:/);
  });
});
