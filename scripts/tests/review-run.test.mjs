// 검사 대화를 메인이 뒤에서 띄우는 명령 시험 (2026-12-14 대표님 결정 · 논의 2026-12-14-chat-review-run-background).
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {PassThrough} from 'node:stream';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {ledgerFileName, readTanksCache} from '../ai-split.mjs';
import {NEW_CHAT_MARKER} from '../model-gate.mjs';
import {effortRank, loadTiers} from '../model-stamp.mjs';
import {SLIP_DIR, readStamps, writeStamp} from '../route-slip.mjs';
import {
  GEMINI_REVIEW_MODEL, LIGHT_REVIEW_EFFORT, LIGHT_REVIEW_FAMILY, LIGHT_REVIEW_MODEL, REVIEW_EFFORT, REVIEW_FAMILY, REVIEW_MODEL, REVIEW_TOOLS, allowedTools, buildGeminiReviewArgs, buildGeminiReviewPrompt, buildGeminiReviewSettings,
  buildLightSettings, buildReviewArgs, buildReviewInput, buildReviewPrompt, classifyChanges, createGeminiTracker, createStreamTracker, defaultRunCommand, findClaudeExe,
  geminiWriteAllow, parseReviewHeadline, pickClaudeReviewer, pickSectionThreeCommands, readyForReview, reviewRelOf, runAgyConversation, runReview, runSectionThree,
} from '../review-run.mjs';

const repoDir = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const tiers = loadTiers(repoDir);
const SLIP_REL = `${SLIP_DIR}/2026-12-14-zz-trial.md`;
const stamp = (role, step) => ({role, step, app: 'claude', family: role === 'implement' ? 'sonnet' : 'opus', effort: 'xhigh', model: 'm', session: 's', at: '2026-12-14T00:00:00Z', via: 'test'});
const withTmp = async (fn) => {
  const dir = mkdtempSync(join(tmpdir(), 'review-run-'));
  try { return await fn(dir); } finally { rmSync(dir, {recursive: true, force: true}); }
};
const makeSlip = (dir, roles) => {
  mkdirSync(join(dir, SLIP_DIR), {recursive: true});
  const path = join(dir, SLIP_REL);
  writeFileSync(path, '# 길 안내 한 장 · 시험\n', 'utf8');
  for (const [role, step] of roles) writeStamp(path, stamp(role, step));
  return path;
};
const noTanks = async () => null; // 시험은 진짜 두 통 읽기(claude·agy 띄우기)를 하지 않는다
const line = (o) => JSON.stringify(o);
const toolUse = (id, name, command) => line({type: 'assistant', message: {content: [{type: 'tool_use', id, name, input: {command}}]}});
const toolResult = (id, text, isError = false) => line({type: 'user', message: {content: [{type: 'tool_result', tool_use_id: id, content: text, is_error: isError}]}});
const SAMPLE = [
  line({type: 'system', subtype: 'init'}),
  toolUse('t1', 'Bash', `node scripts/route-slip.mjs stamp ${SLIP_REL} --role=review`),
  toolResult('t1', '도장 확인: 검사 · 클로드 opus · 엑스트라 높음'),
  toolUse('t2', 'PowerShell', 'Get-Content x'),
  toolResult('t2', 'Permission to use PowerShell has been denied', true),
  toolUse('t3', 'Bash', `node scripts/route-slip.mjs review-done ${SLIP_REL} --findings=0 --design=0 --impl=0`),
  toolResult('t3', '검사 결과를 적었습니다: 지적 0건 (설계 탓 0 · 구현 탓 0)'),
  line({type: 'result', subtype: 'success', is_error: false, duration_ms: 396000, num_turns: 49, permission_denials: []}),
];
function fakeSpawn(lines, calls, exitCode = 0) {
  return (exe, args, opts) => {
    const child = new EventEmitter();
    child.stdout = new PassThrough();
    child.stderr = new PassThrough();
    child.stdout.on('end', () => setImmediate(() => child.emit('close', exitCode)));
    child.stdin = {end: (input) => {
      calls.push({exe, args, opts, input});
      setImmediate(() => { for (const l of lines) child.stdout.write(`${l}\n`); child.stdout.end(); child.stderr.end(); });
    }};
    return child;
  };
}

test('검사 대화는 Opus 엑스트라 높음 새 대화로, 검사 기준표를 넘는 모델·강도로 띄운다', () => {
  const args = buildReviewArgs({sessionId: 'sid-1', reviewRel: reviewRelOf(SLIP_REL)});
  const at = (flag) => args[args.indexOf(flag) + 1];
  assert.ok(args.includes('-p'));
  assert.equal(at('--model'), REVIEW_MODEL);
  assert.equal(at('--effort'), REVIEW_EFFORT);
  assert.equal(at('--session-id'), 'sid-1');
  assert.equal(at('--permission-mode'), 'dontAsk');
  assert.equal(at('--output-format'), 'stream-json');
  const need = tiers.roles.review.claude;
  assert.ok(need.families.includes(REVIEW_FAMILY), '검사 기준표의 클로드 모델');
  assert.ok(effortRank(REVIEW_EFFORT, tiers) >= effortRank(need.minEffort, tiers), '검사 기준표의 강도 이상');
});

test('허락 목록은 결과 파일 한 개 쓰기와 읽기·시험·도장·메모·git 읽기만 연다', () => {
  const reviewRel = reviewRelOf(SLIP_REL);
  assert.equal(reviewRel, `${SLIP_DIR}/2026-12-14-zz-trial.review.md`);
  const allowed = allowedTools(reviewRel);
  for (const bare of ['Bash', 'Write', 'Edit', 'PowerShell', 'Bash(*)', 'Write(*)', 'Edit(*)']) assert.ok(!allowed.includes(bare), `${bare} 통째로 열면 안 됨`);
  assert.deepEqual(allowed.filter((t) => /^(Write|Edit)\(/.test(t)), [`Write(${reviewRel})`, `Edit(${reviewRel})`]);
  assert.ok(!allowed.some((t) => /git (add|commit|push|checkout|reset|restore|stash|rm)\b/.test(t)), 'git 쓰기 명령 없음');
  assert.ok(!allowed.some((t) => /PowerShell|rm |Remove-Item/.test(t)));
  for (const need of ['Bash(node scripts/route-slip.mjs *)', 'Bash(npm test)', 'Bash(npm run memo *)', 'Read', 'Bash(node --check *)']) assert.ok(allowed.includes(need), need);
});

test('첫 글은 길 안내 검사 글 그대로: 새 대화 표시·검사 도장·마감 명령·결과 파일이 들어 있다', () => {
  const prompt = buildReviewPrompt({slipRel: SLIP_REL, tiers});
  assert.ok(prompt.includes(NEW_CHAT_MARKER), '문지기가 새 대화로 알아보는 글자');
  assert.ok(prompt.startsWith(`이 글은 ${tiers.reviewer['gemini-out'].label}`), '클로드 검사자 이름');
  assert.ok(prompt.includes(`node scripts/route-slip.mjs stamp ${SLIP_REL} --role=review`));
  assert.ok(prompt.includes(`node scripts/route-slip.mjs review-done ${SLIP_REL}`));
  assert.ok(prompt.includes(reviewRelOf(SLIP_REL)));
});

test('readyForReview: 구현 도장이 있고 검사 결과가 없을 때만 띄운다', () => {
  assert.equal(readyForReview({stamps: []}).ok, false);
  assert.match(readyForReview({stamps: [stamp('design', 'ready')]}).why, /구현 도장이 없습니다/);
  assert.equal(readyForReview({stamps: [stamp('design', 'ready'), stamp('implement', 'start')]}).ok, true);
  assert.match(readyForReview({stamps: [stamp('implement', 'start')], review: {findings: 0}}).why, /이미 검사 결과/);
  assert.match(readyForReview({stamps: [], review: {}, closed: {at: 'x'}}).why, /닫힌/);
});

test('findClaudeExe: 직접 지정 → 명령 경로 → 편집기 확장 안 가장 새 판 순서로 찾는다', () => {
  const home = 'H';
  const ext = join(home, '.vscode', 'extensions');
  const files = new Set([ext, join(ext, 'anthropic.claude-code-2.1.99-win32-x64', 'resources', 'native-binary', 'claude.exe'), join(ext, 'anthropic.claude-code-2.1.312-win32-x64', 'resources', 'native-binary', 'claude.exe')]);
  const base = {home, platform: 'win32', exists: (p) => files.has(p), list: () => ['anthropic.claude-code-2.1.99-win32-x64', 'other.ext', 'anthropic.claude-code-2.1.312-win32-x64'], onPath: () => null, env: {}};
  assert.equal(findClaudeExe(base), join(ext, 'anthropic.claude-code-2.1.312-win32-x64', 'resources', 'native-binary', 'claude.exe'));
  assert.equal(findClaudeExe({...base, onPath: () => 'C:/bin/claude.exe'}), 'C:/bin/claude.exe');
  files.add('X/claude.exe');
  assert.equal(findClaudeExe({...base, env: {CLAUDE_CLI: 'X/claude.exe'}}), 'X/claude.exe');
  assert.equal(findClaudeExe({...base, exists: () => false}), null);
});

test('classifyChanges: 그대로인 파일은 빼고, 결과·도장·메모 / 훅 파일 / 예상 밖으로 나눈다', () => {
  const reviewRel = reviewRelOf(SLIP_REL);
  const stampsRel = SLIP_REL.replace(/\.md$/, '.stamps.json');
  const before = new Map([['a.txt', ' M|1'], ['knowledge/workflow-map/viewer.html', ' M|1'], [stampsRel, ' M|1']]);
  const after = new Map([['a.txt', ' M|1'], ['knowledge/workflow-map/viewer.html', ' M|2'], [stampsRel, ' M|2'], [reviewRel, '??|3'], ['knowledge/handoff/auto/PC.md', ' M|3'], ['scripts/x.mjs', ' M|3']]);
  const out = classifyChanges(before, after, {reviewRel, stampsRel});
  assert.deepEqual(out.expected.sort(), [reviewRel, stampsRel].sort());
  assert.deepEqual(out.hook.sort(), ['knowledge/handoff/auto/PC.md', 'knowledge/workflow-map/viewer.html']);
  assert.deepEqual(out.unexpected, ['scripts/x.mjs']);
});

test('createStreamTracker: 도장·마감·막힘·끝만 뽑는다', () => {
  const tr = createStreamTracker();
  const events = SAMPLE.flatMap((l) => tr.feed(l));
  assert.equal(tr.state.stamp, '도장 확인: 검사 · 클로드 opus · 엑스트라 높음');
  assert.match(tr.state.reviewDone, /지적 0건/);
  assert.equal(tr.state.denied.length, 1);
  assert.deepEqual(tr.state.result, {subtype: 'success', isError: false, minutes: 6.6, turns: 49, denials: 0});
  assert.equal(events.length, 4);
  assert.deepEqual(tr.feed('반쯤 쓴 줄 {'), []);
});

test('runReview: 검사 차례면 첫 글을 표준 입력으로 넣어 띄우고, 마감까지 하면 0', async () => {
  await withTmp(async (dir) => {
    makeSlip(dir, [['design', 'ready'], ['implement', 'start']]);
    const calls = [];
    const logs = [];
    const code = await runReview([SLIP_REL, '--engine=claude', '--why=시험: 클로드 길 시험'], {projectDir: dir, log: (s) => logs.push(s), spawnImpl: fakeSpawn(SAMPLE, calls), findExe: () => 'C:/fake/claude.exe', readTanksImpl: noTanks, logDir: join(dir, 'logs')});
    assert.equal(code, 0, logs.join('\n'));
    assert.equal(calls.length, 1);
    assert.equal(calls[0].exe, 'C:/fake/claude.exe');
    assert.equal(calls[0].opts.cwd, dir);
    assert.ok(calls[0].input.includes(NEW_CHAT_MARKER));
    assert.ok(calls[0].args.includes('dontAsk'));
    const text = logs.join('\n');
    assert.match(text, /검사 도장: 도장 확인/);
    assert.match(text, /검사 마감: 검사 결과를 적었습니다/);
    assert.match(text, /막힌 호출: 1건/);
  });
});

test('runReview: 검사 차례가 아니거나 마감을 안 했거나 미리 보기면 다르게 끝난다', async () => {
  await withTmp(async (dir) => {
    makeSlip(dir, [['design', 'ready']]);
    const calls = [];
    const logs = [];
    assert.equal(await runReview([SLIP_REL], {projectDir: dir, log: (s) => logs.push(s), spawnImpl: fakeSpawn(SAMPLE, calls), findExe: () => 'x', readTanksImpl: noTanks}), 2);
    assert.equal(calls.length, 0);
    assert.match(logs.join('\n'), /검사를 띄우지 않았습니다: 구현 도장이 없습니다/);
  });
  await withTmp(async (dir) => {
    makeSlip(dir, [['design', 'ready'], ['implement', 'start']]);
    const calls = [];
    const noDone = SAMPLE.filter((l) => !l.includes('review-done') && !l.includes('검사 결과를 적었습니다'));
    assert.equal(await runReview([SLIP_REL, '--engine=claude', '--why=시험: 클로드 길 시험'], {projectDir: dir, log: () => {}, spawnImpl: fakeSpawn(noDone, calls), findExe: () => 'x', readTanksImpl: noTanks, logDir: join(dir, 'logs')}), 1, '마감 안 하면 실패');
    const logs = [];
    assert.equal(await runReview([SLIP_REL, '--dry-run', '--engine=claude', '--why=시험: 클로드 길 시험'], {projectDir: dir, log: (s) => logs.push(s), spawnImpl: fakeSpawn(SAMPLE, calls), findExe: () => 'x', readTanksImpl: noTanks}), 0);
    assert.equal(calls.length, 1, '미리 보기는 띄우지 않음');
    assert.ok(logs.join('\n').includes(NEW_CHAT_MARKER));
    assert.equal(await runReview([SLIP_REL, '--engine=claude', '--why=시험: 클로드 길 시험'], {projectDir: dir, log: () => {}, spawnImpl: fakeSpawn(SAMPLE, calls), findExe: () => null, readTanksImpl: noTanks}), 2, '프로그램 못 찾으면 2');
  });
});

const RATE_LINE = '{"type":"rate_limit_event","rate_limit_info":{"status":"allowed_warning","resetsAt":1797523200,"rateLimitType":"seven_day","utilization":0.8,"overageStatus":"rejected","isUsingOverage":false,"surpassedThreshold":0.75,"unifiedWindows":{"five_hour":{"utilization":0.1,"resetsAt":1797202800,"status":"allowed"},"seven_day":{"utilization":0.8,"resetsAt":1797523200,"status":"allowed_warning","surpassedThreshold":0.75}},"overageEnabled":false},"uuid":"x","session_id":"y"}';
const tankOf = (week, five) => ({known: true, weekUsed: week, fiveHourUsed: five, weekResetsAt: null, fiveHourResetsAt: null});
const geminiImplTanks = async () => ({claude: tankOf(0.3, 0.1), gemini: tankOf(0.5, 0.1), agyOther: {known: false, error: 'x'}});
const realTanks = async () => ({claude: tankOf(0.8, 0.1), gemini: tankOf(0.01, 0.03), agyOther: {known: false, error: 'x'}});
const NOW = () => new Date('2026-12-14T03:00:00Z');
const ledgerFileOf = (dir) => join(dir, 'data', 'ai-split', ledgerFileName());
const readLedgerLines = (dir) => readFileSync(ledgerFileOf(dir), 'utf8').trim().split('\n').map((l) => JSON.parse(l));

test('runReview(묶음 1): 구현자 클로드·클로드 주간 0.8이면 규칙은 제미나이 차례라, --engine=claude --why로 덮어쓰면 경고하고 띄우고, 맡긴 일 두 줄과 남은 양 저장소를 갱신한다', async () => {
  await withTmp(async (dir) => {
    makeSlip(dir, [['design', 'ready'], ['implement', 'start']]);
    const calls = [];
    const logs = [];
    const lines = [SAMPLE[0], RATE_LINE, ...SAMPLE.slice(1)];
    const code = await runReview([SLIP_REL, '--engine=claude', '--why=시험: 클로드 길 덮어쓰기'], {projectDir: dir, log: (s) => logs.push(s), spawnImpl: fakeSpawn(lines, calls), findExe: () => 'x', logDir: join(dir, 'logs'), readTanksImpl: realTanks, now: NOW});
    const text = logs.join('\n');
    assert.equal(code, 0, text);
    assert.equal(calls.length, 1, '규칙이 제미나이를 가리켜도 이유를 적고 덮어쓰면 클로드를 띄운다');
    assert.match(text, /나누는 규칙: 검사 → 제미나이/);
    assert.match(text, /⚠ 규칙은 제미나이 차례 — 덮어쓰기: 시험: 클로드 길 덮어쓰기/);
    assert.match(text, /맡긴 일 기록: split-/);
    const rows = readLedgerLines(dir);
    assert.equal(rows.length, 2);
    assert.equal(rows[0].type, 'start');
    assert.equal(rows[0].role, 'review');
    assert.equal(rows[0].engine, 'claude');
    assert.equal(rows[0].picked, 'gemini');
    assert.equal(rows[0].override, true);
    assert.equal(rows[0].implementer, 'claude');
    assert.equal(rows[0].why, '시험: 클로드 길 덮어쓰기');
    assert.equal(rows[0].before.claude.weekUsed, 0.8);
    assert.equal(rows[1].type, 'end');
    assert.equal(rows[1].result, 'ok');
    assert.equal(rows[1].turns, 49);
    assert.equal(rows[1].after.claude.weekUsed, 0.8);
    const cache = readTanksCache(dir);
    assert.equal(cache.claude.weekUsed, 0.8);
    assert.equal(cache.claude.readAt, '2026-12-14T03:00:00.000Z');
  });
});

test('runReview(묶음 1): 구현자 제미나이면 규칙은 클로드 차례라 경고 없이 기록하고, 미리 보기는 규칙 줄은 내되 기록하지 않으며, 남은 양 읽기가 던져도 검사는 그대로', async () => {
  await withTmp(async (dir) => {
    makeSlip(dir, []);
    const slipPath = join(dir, SLIP_REL);
    writeStamp(slipPath, {...stamp('design', 'ready')});
    writeStamp(slipPath, {...stamp('implement', 'start'), app: 'gemini', family: 'hydrogen', effort: 'high'});
    const logs = [];
    const code = await runReview([SLIP_REL], {projectDir: dir, log: (s) => logs.push(s), spawnImpl: fakeSpawn(SAMPLE, []), findExe: () => 'x', logDir: join(dir, 'logs'), readTanksImpl: geminiImplTanks, now: NOW});
    assert.equal(code, 0, logs.join('\n'));
    assert.match(logs.join('\n'), /나누는 규칙: 검사 → 클로드/);
    assert.ok(!logs.join('\n').includes('⚠ 규칙은'), '규칙대로면 경고 없음');
    const rows = readLedgerLines(dir);
    assert.equal(rows[0].picked, 'claude');
    assert.equal(rows[0].override, false);
    assert.equal(rows[0].implementer, 'gemini');
  });
  await withTmp(async (dir) => {
    makeSlip(dir, [['design', 'ready'], ['implement', 'start']]);
    const calls = [];
    const logs = [];
    assert.equal(await runReview([SLIP_REL, '--dry-run'], {projectDir: dir, log: (s) => logs.push(s), spawnImpl: fakeSpawn(SAMPLE, calls), findExe: () => 'x', findAgy: () => 'C:/fake/agy.exe', readTanksImpl: realTanks, now: NOW}), 0);
    assert.equal(calls.length, 0);
    assert.match(logs.join('\n'), /나누는 규칙:/);
    assert.ok(!existsSync(ledgerFileOf(dir)), '미리 보기는 기록하지 않음');
    assert.equal(readTanksCache(dir), null);
  });
  await withTmp(async (dir) => {
    makeSlip(dir, [['design', 'ready'], ['implement', 'start']]);
    const logs = [];
    const code = await runReview([SLIP_REL, '--engine=claude', '--why=시험: 남은 양 읽기 고장'], {projectDir: dir, log: (s) => logs.push(s), spawnImpl: fakeSpawn(SAMPLE, []), findExe: () => 'x', logDir: join(dir, 'logs'), readTanksImpl: async () => { throw new Error('읽기 고장'); }, now: NOW});
    assert.equal(code, 0, '남은 양 읽기가 던져도 검사 결과 그대로');
    assert.ok(!logs.join('\n').includes('나누는 규칙:'));
    const rows = readLedgerLines(dir);
    // 남은 양을 못 읽어도 규칙 쪽(구현 반대 회사 = 제미나이)을 기록해, 덮어쓰기가 집계에 남는다(12/14 제미나이 검사 지적 4)
    assert.equal(rows[0].picked, 'gemini');
    assert.equal(rows[0].override, true);
  });
});

// ───────── 제미나이 길: 명령 없이 검사 (2026-12-14 묶음 2-1) ─────────
const SLIP_TEXT = [
  '# 길 안내 한 장 · 시험', '', '## ② 읽을 파일', '- `npm run split -- status --fresh` 는 ② 절이라 안 뽑는다', '- `node --check scripts/b.mjs` ② 절의 명령도 안 뽑는다', '',
  '## ③ 끝단 시험과 통과 기준',
  '1. `npm test` · `node --test scripts/tests/a.test.mjs scripts/tests/b.test.mjs` · `node --check scripts/x.mjs`',
  '2. 안 뽑는 것: `npm run split -- status --fresh` · `node -e "console.log(1)"` · `npm test; rm -rf x` · `node --test a | tee b` · `node --test a > out.txt` · `npm test && echo hi` · `node --check $(whoami)`',
  '3. 같은 명령 또 `npm test`', '', '## ④ 멈출 조건', '- `node --check scripts/never.mjs`', '',
].join('\n');

test('pickSectionThreeCommands: ③ 절의 허용 명령만 뽑고, npm test는 없으면 더하고 있어도 한 번만', () => {
  assert.deepEqual(pickSectionThreeCommands(SLIP_TEXT), ['npm test', 'node --test scripts/tests/a.test.mjs scripts/tests/b.test.mjs', 'node --check scripts/x.mjs']);
  assert.deepEqual(pickSectionThreeCommands('## ③ 시험\n- `node --check scripts/x.mjs`\n'), ['node --check scripts/x.mjs', 'npm test'], 'npm test가 없으면 끝에 더한다');
  assert.deepEqual(pickSectionThreeCommands('③ 절이 아예 없음'), ['npm test']);
});

test('defaultRunCommand: npm·node·git만 돌리고, 셸에 닿을 글자가 있으면 돌리지 않는다', () => {
  assert.equal(defaultRunCommand(['rm', '-rf', 'x'], {cwd: '.'}).code, null);
  const calls = [];
  const spawnSyncImpl = (...a) => { calls.push(a); return {status: 0, stdout: 'ok', stderr: ''}; };
  assert.equal(defaultRunCommand(['npm', 'test; rm -rf x'], {cwd: '.', platform: 'win32', spawnSyncImpl}).code, null);
  assert.equal(calls.length, 0);
  assert.equal(defaultRunCommand(['npm', 'test'], {cwd: '.', platform: 'win32', spawnSyncImpl}).code, 0);
  assert.equal(calls[0][0], 'npm test');
  assert.equal(calls[0][1].shell, true, '윈도우 npm만 셸');
  defaultRunCommand(['node', '--check', 'a.mjs'], {cwd: '.', platform: 'win32', spawnSyncImpl});
  assert.equal(calls[1][0], process.execPath);
  assert.deepEqual(calls[1][1], ['--check', 'a.mjs']);
  assert.ok(!calls[1][2].shell, 'node는 셸 없이');
});

test('buildReviewInput: 커밋 줄·--stat·명령별 종료 코드·끝 40줄, npm test는 요약 줄과 not ok 줄만, 커밋이 없으면 안내 글', async () => {
  await withTmp(async (dir) => {
    const slipPath = makeSlip(dir, [['design', 'ready'], ['implement', 'start']]);
    writeFileSync(slipPath, SLIP_TEXT, 'utf8');
    const ran = [];
    const many = Array.from({length: 60}, (_, i) => `출력 ${i + 1}번째 줄`).join('\n');
    const runCommand = (argv) => {
      ran.push(argv.join(' '));
      if (argv[1] === 'log') return {code: 0, output: 'abc1234 2026-12-14 03:00:00 +0900 feat: 첫 커밋\n\ndef5678 2026-12-14 04:00:00 +0900 fix: 둘째\n'};
      if (argv[1] === 'show') return {code: 0, output: ` scripts/a.mjs | 3 +++\n ${argv[4]} 표시\n 1 file changed\n`};
      if (argv.join(' ') === 'npm test') return {code: 1, output: 'ok 1 - 통과\nℹ tests 10\nnot ok 2 - 깨짐\n  잡음 줄\nℹ pass 9\nℹ fail 1\nℹ cancelled 0\nℹ skipped 0\nℹ todo 0\n'};
      if (argv[1] === '--check') return {code: 0, output: many};
      return {code: 0, output: '그냥 통과'};
    };
    const text = buildReviewInput({slipPath, slipRel: SLIP_REL, projectDir: dir, runCommand, now: NOW});
    assert.match(text.split('\n')[0], /^# 검사 재료 · 2026-12-14-zz-trial \(띄우는 프로그램이 12\/14 12:00에 만듦 · 이 파일은 고치지 않는다\)$/);
    assert.match(text, /## 이 길 안내로 남긴 커밋/);
    assert.match(text, /### abc1234 2026-12-14 03:00:00 \+0900 feat: 첫 커밋/);
    assert.match(text, /### def5678 /);
    assert.match(text, /scripts\/a\.mjs \| 3 \+\+\+/);
    assert.ok(ran[0].startsWith(`git log --format=%h %ad %s --date=iso --grep=길 안내: ${SLIP_REL}`), ran[0]);
    assert.ok(ran.includes('git show --stat --format= abc1234'));
    assert.match(text, /### `npm test` \(종료 코드 1\)/);
    const npmPart = text.slice(text.indexOf('### `npm test`'), text.indexOf('### `node --test'));
    assert.match(npmPart, /ℹ tests 10/);
    assert.match(npmPart, /not ok 2 - 깨짐/);
    assert.match(npmPart, /ℹ fail 1/);
    assert.ok(!npmPart.includes('잡음 줄') && !npmPart.includes('ok 1 - 통과'), 'npm test는 요약·not ok 줄만');
    assert.match(text, /### `node --test scripts\/tests\/a\.test\.mjs scripts\/tests\/b\.test\.mjs` \(종료 코드 0\)/);
    const checkPart = text.slice(text.indexOf('### `node --check'));
    assert.ok(checkPart.includes('출력 60번째 줄') && checkPart.includes('출력 21번째 줄'), '끝 40줄');
    assert.ok(!checkPart.includes('출력 20번째 줄'), '그 앞은 자른다');
    assert.ok(!ran.some((c) => /never|split|rm -rf/.test(c)), '허용 목록 밖은 돌리지 않는다');

    // 실제 spec 기록기 모양: 실패는 ✖, 요약은 ℹ(12/14 제미나이 검사 지적 2)
    const spec = buildReviewInput({slipPath, slipRel: SLIP_REL, projectDir: dir, now: NOW, runCommand: (argv) => {
      if (argv[0] === 'git') return {code: 0, output: ''};
      if (argv.join(' ') === 'npm test') return {code: 1, output: '▶ 묶음\n  ✔ 통과한 시험 (1ms)\n  ✖ 깨진 시험 (2ms)\n    AssertionError: 값이 다름\nℹ tests 2\nℹ pass 1\nℹ fail 1\nℹ cancelled 0\nℹ skipped 0\n\n✖ failing tests:\n\ntest at a.test.mjs:1:1\n✖ 깨진 시험 (2ms)\n'};
      return {code: 0, output: 'x'};
    }});
    const specPart = spec.slice(spec.indexOf('### `npm test`'), spec.indexOf('### `node --test'));
    assert.match(specPart, /✖ 깨진 시험/);
    assert.match(specPart, /ℹ fail 1/);
    assert.ok(!specPart.includes('✔ 통과한 시험') && !specPart.includes('AssertionError'), specPart);
    assert.ok(specPart.indexOf('✖ 깨진 시험') < specPart.indexOf('ℹ tests 2'), '실패 줄 뒤에 요약 줄');
    // TAP 모양(# 요약)도 읽는다
    const tap = buildReviewInput({slipPath, slipRel: SLIP_REL, projectDir: dir, now: NOW, runCommand: (argv) => (argv[0] === 'git' ? {code: 0, output: ''} : argv.join(' ') === 'npm test' ? {code: 1, output: 'ok 1 - a\nnot ok 2 - b\n# tests 2\n# pass 1\n# fail 1\n'} : {code: 0, output: 'x'})});
    assert.match(tap, /not ok 2 - b/);
    assert.match(tap, /# fail 1/);

    const none = buildReviewInput({slipPath, slipRel: SLIP_REL, projectDir: dir, runCommand: (argv) => (argv[0] === 'git' ? {code: 0, output: ''} : {code: 0, output: 'x'}), now: NOW});
    assert.match(none, /커밋 없음 — 바뀐 파일은 작업 폴더에 있다/);
    const gitFail = buildReviewInput({slipPath, slipRel: SLIP_REL, projectDir: dir, runCommand: (argv) => (argv[0] === 'git' ? {code: 128, output: 'fatal'} : {code: 0, output: 'x'}), now: NOW});
    assert.match(gitFail, /커밋 없음/);
  });
});

test('제미나이 첫 글·인자·설정: 줄 순서 고정, 새 대화 표시, 명령 줄 없음, 위험 옵션 없음, 명령·MCP·웹 막기', () => {
  const inputRel = SLIP_REL.replace(/\.md$/, '.review-input.md');
  const prompt = buildGeminiReviewPrompt({slipRel: SLIP_REL, tiers, inputRel});
  const lines = prompt.split('\n');
  assert.equal(lines.length, 8);
  assert.ok(lines[0].includes(NEW_CHAT_MARKER), '문지기가 새 대화로 알아보는 글자');
  assert.ok(lines[0].startsWith(`이 글은 ${tiers.reviewer['claude-out'].label} 새 대화에`));
  assert.match(lines[1], /화면 없이 돈다.*명령 없이 검사.*명령\(터미널\) 도구는 막혀 있어 쓰지 않는다.*묻지 않고 끝까지/);
  assert.equal(lines[2], `길 안내 한 장: ${SLIP_REL}`);
  assert.ok(lines[3].includes(inputRel) && lines[3].includes('그대로 옮겨 적는다'));
  assert.match(lines[4], /안전선 위반·실제 오류·데이터 끊김의 증거.*설계 탓.*구현 탓/);
  assert.ok(lines[5].includes(reviewRelOf(SLIP_REL)) && lines[5].includes('2026-12-14-zz-trial.review.md') && lines[5].includes('지적: N건 (설계 탓 a · 구현 탓 b)'));
  assert.match(lines[6], /결과 파일 말고 다른 파일은 만들거나 고치지 않는다.*코드는 고치지 않는다/);
  assert.match(lines[7], /stamp·review-done 명령은 이 대화에서 하지 않는다/);
  assert.ok(!prompt.includes('node scripts/route-slip.mjs') && !prompt.includes('첫 명령:') && !prompt.includes('마지막 명령:'), '도장·마감 명령 줄이 없다');

  const args = buildGeminiReviewArgs({settingsPath: 'S.json', prompt: 'P'});
  const at = (flag) => args[args.indexOf(flag) + 1];
  assert.equal(at('--model'), GEMINI_REVIEW_MODEL);
  assert.equal(GEMINI_REVIEW_MODEL, 'gemini-4-neon-xhigh');
  assert.equal(at('--print-timeout'), '1800s');
  assert.equal(at('--settings'), 'S.json');
  assert.equal(at('--output-format'), 'stream-json');
  assert.equal(at('-p'), 'P');
  assert.ok(args.includes('--disable-slash-commands'));
  assert.ok(!args.some((a) => /dangerously-skip-permissions|--sandbox/.test(a)), '권한 건너뛰기 옵션 없음');
  const need = tiers.roles.review.gemini;
  assert.ok(need.families.includes('neon') && effortRank('xhigh', tiers) >= effortRank(need.minEffort, tiers), '검사 기준표의 제미나이 모델·강도');

  const s = buildGeminiReviewSettings();
  for (const rule of ['command(*)', 'mcp(*)', 'read_url(*)', 'execute_url(*)']) assert.ok(s.permissions.deny.includes(rule), rule);
  assert.deepEqual(s.permissions.allow, [], '결과 파일을 안 주면 허락 없음');
  const w = buildGeminiReviewSettings({reviewAbs: 'C:\\repo\\knowledge\\handoff\\route-slips\\x.review.md'});
  assert.deepEqual(w.permissions.allow, ['write_file(C:\\repo\\knowledge\\handoff\\route-slips\\x.review.md)', 'write_file(C:/repo/knowledge/handoff/route-slips/x.review.md)'], '결과 파일 한 개만 두 모양으로 허락(12/14 첫 실전)');
  assert.deepEqual(w.permissions.deny, s.permissions.deny, '막기 목록은 그대로');
  const lower = buildGeminiReviewSettings({reviewAbs: 'c:\\repo\\x.review.md'});
  assert.deepEqual(lower.permissions.allow.slice(0, 2), ['write_file(C:\\repo\\x.review.md)', 'write_file(C:/repo/x.review.md)'], '소문자 드라이브도 대문자 모양을 먼저 넣음');
  assert.equal(lower.permissions.allow.length, 4, '대문자·소문자 × 역슬래시·슬래시');
  assert.equal(s.toolPermission, 'request-review');
  assert.equal(s.agentMode, '');
});

test('parseReviewHeadline: 첫 줄(없으면 첫 5줄 안)의 지적 줄을 읽고, 없으면 null', () => {
  assert.deepEqual(parseReviewHeadline('지적: 0건 (설계 탓 0 · 구현 탓 0)\n본문'), {findings: 0, design: 0, impl: 0});
  assert.deepEqual(parseReviewHeadline('지적: 2건 (설계 탓 1 · 구현 탓 1)'), {findings: 2, design: 1, impl: 1});
  assert.deepEqual(parseReviewHeadline('지적：3건 (설계 탓 2 · 구현 탓 1)'), {findings: 3, design: 2, impl: 1}, '전각 콜론');
  assert.deepEqual(parseReviewHeadline('# 검사 결과\n\n지적: 1건 (설계 탓 0 · 구현 탓 1)\n'), {findings: 1, design: 0, impl: 1}, '둘째·셋째 줄에 있어도');
  assert.equal(parseReviewHeadline('지적 있음 (설계 탓 · 구현 탓)'), null);
  assert.equal(parseReviewHeadline('1\n2\n3\n4\n5\n지적: 1건 (설계 탓 0 · 구현 탓 1)'), null, '여섯째 줄부터는 안 본다');
  assert.equal(parseReviewHeadline(''), null);
  assert.equal(parseReviewHeadline(null), null);
});

test('createGeminiTracker: 대화 번호·결과 파일 쓰기 성공/실패·막힌 단계·끝만 뽑는다', () => {
  const tr = createGeminiTracker();
  const step = (index, state, tool, path, error) => line({event: 'step_update', step_update: {conversation_id: 'conv-1234-abcd', step_index: index, state, step_type: 'tool', tool_name: tool, tool_info: {name: tool, parameters: {Path: path}, ...(error ? {error: {type: 'TOOL_ERROR', message: error}} : {})}}});
  const reviewPath = 'C:\\repo\\knowledge\\handoff\\route-slips\\z.review.md';
  const events = [
    line({event: 'init', conversation_id: 'conv-1234-abcd', init: {model: 'gemini-4-neon-xhigh', cwd: 'x', tools: []}}),
    step(1, 'ACTIVE', 'view_file', 'a.mjs'),
    step(2, 'ERROR', 'run_command', 'x', 'permission check failed for run_command'),
    step(2, 'ERROR', 'run_command', 'x', 'permission check failed for run_command'),
    step(3, 'ERROR', 'write_file', reviewPath, '문지기가 막음'),
    step(4, 'DONE', 'write_file', reviewPath),
    step(5, 'DONE', 'write_file', 'other.txt'),
    line({event: 'result', result: {conversation_id: 'conv-1234-abcd', status: 'SUCCESS', response: '끝냈습니다', duration_seconds: 396, num_turns: 12, denied_actions: [{action: 'command', display_name: 'Bash'}]}}),
  ].flatMap((l) => tr.feed(l));
  assert.equal(tr.state.conversationId, 'conv-1234-abcd');
  assert.deepEqual(tr.state.reviewWrite, {ok: true, error: null}, '마지막 결과 파일 쓰기는 성공');
  assert.equal(tr.state.errors.length, 2, '같은 단계 오류는 한 번만');
  assert.match(tr.state.errors[0], /^run_command: permission check failed/);
  assert.deepEqual([tr.state.result.status, tr.state.result.minutes, tr.state.result.turns, tr.state.result.denied.length, tr.state.result.responseEmpty], ['SUCCESS', 6.6, 12, 1, false]);
  assert.ok(events.some((e) => e.startsWith('✖ 막힘 run_command')));
  assert.ok(events.some((e) => e.startsWith('✔ 결과 파일 쓰기 성공')));
  assert.ok(events.some((e) => e.startsWith('■ 끝: SUCCESS · 6.6분 · 주고받기 12번')));
  assert.deepEqual(tr.feed('반쯤 쓴 줄 {'), []);
  const empty = createGeminiTracker();
  empty.feed(line({event: 'result', result: {status: 'SUCCESS', response: '', duration_seconds: 6, num_turns: 1}}));
  assert.equal(empty.state.result.responseEmpty, true);
  const failed = createGeminiTracker();
  failed.feed(step(1, 'ERROR', 'write_file', 'z.review.md', 'denied'));
  assert.deepEqual(failed.state.reviewWrite, {ok: false, error: 'denied'});
});

test('createGeminiTracker({watchWrites: true}): 바꿀 파일 쓰기 DONE만 state.writes(중복 제거·슬래시)와 알림 줄로 뽑고, 옵션이 없으면 뽑지 않는다', () => {
  const stepRaw = (index, state, tool, parameters, error) => line({
    event: 'step_update',
    step_update: {conversation_id: 'conv-w', step_index: index, state, step_type: 'tool', tool_name: tool, tool_info: {name: tool, parameters, ...(error ? {error: {type: 'TOOL_ERROR', message: error}} : {})}},
  });
  const sampleLines = [
    stepRaw(1, 'DONE', 'view_file', {Path: 'scripts/read.mjs'}),
    stepRaw(2, 'DONE', 'write_file', {Path: 'C:\\repo\\scripts\\a.mjs'}),
    stepRaw(3, 'DONE', 'edit_file', {path: 'C:/repo/scripts/a.mjs'}),
    stepRaw(4, 'DONE', 'write_to_file', {TargetFile: 'scripts\\b.mjs'}),
    stepRaw(5, 'DONE', 'edit_file', {file_path: 'scripts/c.mjs'}),
    stepRaw(6, 'DONE', 'write_file', {}),
    stepRaw(7, 'DONE', 'write_file', {Path: 'knowledge\\handoff\\route-slips\\z.review.md'}),
    stepRaw(8, 'ERROR', 'write_file', {Path: 'scripts/fail.mjs'}, 'denied'),
  ];
  const tr = createGeminiTracker({watchWrites: true});
  const events = sampleLines.flatMap((l) => tr.feed(l));
  assert.deepEqual(tr.state.writes, ['C:/repo/scripts/a.mjs', 'scripts/b.mjs', 'scripts/c.mjs', '?']);
  assert.deepEqual(tr.state.reviewWrite, {ok: true, error: null});
  assert.ok(events.includes('✔ 파일 쓰기: C:/repo/scripts/a.mjs (write_file)'));
  assert.ok(events.includes('✔ 파일 쓰기: C:/repo/scripts/a.mjs (edit_file)'));
  assert.ok(events.includes('✔ 파일 쓰기: scripts/b.mjs (write_to_file)'));
  assert.ok(events.includes('✔ 파일 쓰기: scripts/c.mjs (edit_file)'));
  assert.ok(events.includes('✔ 파일 쓰기: ? (write_file)'));
  assert.ok(events.includes('✔ 결과 파일 쓰기 성공 (write_file)'));
  assert.ok(!events.some((e) => e.includes('view_file') || e.includes('fail.mjs') || (e.startsWith('✔ 파일 쓰기') && e.includes('z.review.md'))));

  const plain = createGeminiTracker();
  const plainEvents = sampleLines.flatMap((l) => plain.feed(l));
  assert.deepEqual(plain.state.writes, []);
  assert.deepEqual(plain.state.reviewWrite, {ok: true, error: null});
  assert.ok(!plainEvents.some((e) => e.startsWith('✔ 파일 쓰기:')));
});

// 제미나이 길 흐름 시험(가짜 agy·가짜 명령 실행기·임시 git 저장소). 진짜 agy·npm test는 돌리지 않는다.
const CONV = 'conv-7777-aaaa-bbbb';
const GEM_REVIEW_REL = reviewRelOf(SLIP_REL);
const gemLines = ({status = 'SUCCESS', response = '검사를 마쳤습니다', conv = CONV, writeState = 'DONE'} = {}) => [
  line({event: 'init', conversation_id: conv, init: {model: GEMINI_REVIEW_MODEL, cwd: 'x', tools: []}}),
  line({event: 'step_update', step_update: {conversation_id: conv, step_index: 2, state: writeState, step_type: 'tool', tool_name: 'write_file', tool_info: {name: 'write_file', parameters: {Path: GEM_REVIEW_REL}}}}),
  line({event: 'result', result: {conversation_id: conv, status, response, duration_seconds: 372, num_turns: 9, usage: {}, denied_actions: []}}),
];
function fakeGeminiSpawn(lines, calls, {onStart, exitCode = 0} = {}) {
  return (exe, args, opts) => {
    const child = new EventEmitter();
    child.stdout = new PassThrough();
    child.stderr = new PassThrough();
    child.stdout.on('end', () => setImmediate(() => child.emit('close', exitCode)));
    calls.push({exe, args, opts});
    setImmediate(() => {
      try { onStart?.({exe, args, opts}); } catch (e) { child.stderr.write(String(e?.stack ?? e)); }
      for (const l of lines) child.stdout.write(`${l}\n`);
      child.stdout.end();
      child.stderr.end();
    });
    return child;
  };
}
const gemTanks = (claudeWeek = 0.84) => async () => ({claude: tankOf(claudeWeek, 0.1), gemini: tankOf(0.01, 0.03), agyOther: {known: false, error: 'x'}});
const gemRead = async () => ({gemini: tankOf(0.02, 0.04), agyOther: {known: false, error: 'x'}});
const fakeRunCommand = (ran) => (argv) => {
  ran.push(argv.join(' '));
  if (argv[0] === 'git' && argv[1] === 'log') return {code: 0, output: 'abc1234 2026-12-14 03:00:00 +0900 feat: 시험 커밋'};
  if (argv[0] === 'git' && argv[1] === 'show') return {code: 0, output: ' scripts/a.mjs | 2 +-\n 1 file changed'};
  if (argv.join(' ') === 'npm test') return {code: 0, output: 'ℹ tests 3\nℹ pass 3\nℹ fail 0\nℹ cancelled 0\nℹ skipped 0'};
  return {code: 0, output: '통과'};
};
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
// 가짜 agy가 하는 일: 결과 파일 쓰기(문지기가 찍을 검사 도장은 시험이 대신 넣는다)
const writeReview = (dir, first, {stampSession = CONV} = {}) => {
  writeFileSync(join(dir, GEM_REVIEW_REL), `${first}\n\n본문\n`, 'utf8');
  if (stampSession) writeStamp(join(dir, SLIP_REL), {...stamp('review', 'start'), app: 'gemini', family: 'neon', effort: 'xhigh', session: stampSession});
};
const withGemTmp = async (fn) => withTmp(async (dir) => {
  const logs = mkdtempSync(join(tmpdir(), 'review-run-logs-'));
  try { return await fn(dir, logs); } finally { rmSync(logs, {recursive: true, force: true}); }
});

test('runReview 제미나이 길: 구현자 클로드·클로드 주간 0.84면 auto가 제미나이, 재료 파일·인자·글이 맞고, 도장·마감·맡긴 일 두 줄·남은 양 저장소가 끝까지 맞는다', async () => {
  await withGemTmp(async (dir, logDir) => {
    makeSlip(dir, [['design', 'ready'], ['implement', 'start']]);
    writeFileSync(join(dir, SLIP_REL), SLIP_TEXT, 'utf8');
    const calls = [];
    const ran = [];
    const logs = [];
    const code = await runReview([SLIP_REL], {
      projectDir: dir, log: (s) => logs.push(s), logDir, now: NOW, readTanksImpl: gemTanks(0.84), readGeminiTank: gemRead,
      findAgy: () => 'C:/fake/agy.exe', findExe: () => { throw new Error('클로드 길이 불리면 안 됨'); },
      runCommandImpl: fakeRunCommand(ran),
      spawnImpl: fakeGeminiSpawn(gemLines(), calls, {onStart: () => writeReview(dir, '지적: 1건 (설계 탓 0 · 구현 탓 1)')}),
    });
    const text = logs.join('\n');
    assert.equal(code, 0, text);
    assert.match(text, /나누는 규칙: 검사 → 제미나이/);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].exe, 'C:/fake/agy.exe');
    assert.equal(calls[0].opts.cwd, dir);
    const args = calls[0].args;
    const at = (flag) => args[args.indexOf(flag) + 1];
    assert.equal(at('--model'), 'gemini-4-neon-xhigh');
    assert.equal(at('--print-timeout'), '1800s');
    assert.equal(at('-p'), buildGeminiReviewPrompt({slipRel: SLIP_REL, tiers, inputRel: SLIP_REL.replace(/\.md$/, '.review-input.md')}));
    assert.ok(at('-p').includes(NEW_CHAT_MARKER));
    assert.ok(!args.includes('--dangerously-skip-permissions'));
    // 재료 파일: 미리 돌린 시험 출력이 들어 있다(허용 목록 명령만)
    const material = readFileSync(join(dir, SLIP_REL.replace(/\.md$/, '.review-input.md')), 'utf8');
    assert.match(material, /feat: 시험 커밋/);
    assert.match(material, /ℹ pass 3/);
    assert.deepEqual(ran.filter((c) => !c.startsWith('git ')), ['npm test', 'node --test scripts/tests/a.test.mjs scripts/tests/b.test.mjs', 'node --check scripts/x.mjs']);
    // 도장·마감
    const doc = readStamps(join(dir, SLIP_REL));
    assert.deepEqual([doc.review.findings, doc.review.design, doc.review.impl], [1, 0, 1]);
    assert.match(text, /검사 도장: 제미나이 neon · xhigh\(대화 conv-777\)/);
    assert.match(text, /검사 마감: 검사 결과를 적었습니다: 지적 1건 \(설계 탓 0 · 구현 탓 1\)/);
    assert.match(text, /맡긴 일 기록: split-/);
    assert.ok(!text.includes('다음 길:'));
    // 맡긴 일 두 줄 + 남은 양 저장소
    const rows = readLedgerLines(dir);
    assert.equal(rows.length, 2);
    assert.equal(rows[0].type, 'start');
    assert.deepEqual([rows[0].role, rows[0].engine, rows[0].family, rows[0].effort, rows[0].picked, rows[0].override, rows[0].session, rows[0].implementer], ['review', 'gemini', 'neon', 'xhigh', 'gemini', false, CONV, 'claude']);
    assert.equal(rows[0].before.claude.weekUsed, 0.84);
    assert.deepEqual([rows[1].type, rows[1].result, rows[1].turns, rows[1].minutes], ['end', 'ok', 9, 6.2]);
    assert.equal(rows[1].after.gemini.weekUsed, 0.02);
    assert.equal(readTanksCache(dir).gemini.weekUsed, 0.02);
  });
});

test('runReview 제미나이 길: 결과 파일 첫 줄이 깨지면 마감하지 않고 1, 상태가 SUCCESS가 아니거나 응답이 비어도 1과 다음 길 안내', async () => {
  const run = async (dir, logDir, {lines = gemLines(), first = '지적: 0건 (설계 탓 0 · 구현 탓 0)', stampSession = CONV} = {}) => {
    const logs = [];
    const code = await runReview([SLIP_REL], {
      projectDir: dir, log: (s) => logs.push(s), logDir, now: NOW, readTanksImpl: gemTanks(), readGeminiTank: gemRead, findAgy: () => 'agy', runCommandImpl: fakeRunCommand([]),
      spawnImpl: fakeGeminiSpawn(lines, [], {onStart: () => writeReview(dir, first, {stampSession})}),
    });
    return {code, text: logs.join('\n')};
  };
  await withGemTmp(async (dir, logDir) => {
    makeSlip(dir, [['design', 'ready'], ['implement', 'start']]);
    const r = await run(dir, logDir, {first: '지적이 몇 건인지 모르겠다'});
    assert.equal(r.code, 1, r.text);
    assert.equal(readStamps(join(dir, SLIP_REL)).review, null, '마감이 적히지 않았다');
    assert.match(r.text, /검사 마감: 안 함 — 결과 파일 첫 줄에서/);
    assert.match(r.text, /다음 길: 결과 파일을 메인이 읽고 판단하거나, npm run route -- handoff knowledge\/handoff\/route-slips\/2026-12-14-zz-trial\.md --to=review/);
    assert.equal(readLedgerLines(dir)[1].result, 'fail');
  });
  await withGemTmp(async (dir, logDir) => {
    makeSlip(dir, [['design', 'ready'], ['implement', 'start']]);
    const r = await run(dir, logDir, {lines: gemLines({status: 'ERROR'})});
    assert.equal(r.code, 1, r.text);
    assert.equal(readStamps(join(dir, SLIP_REL)).review, null, 'SUCCESS가 아니면 마감하지 않는다');
    assert.match(r.text, /다음 길:/);
  });
  await withGemTmp(async (dir, logDir) => {
    makeSlip(dir, [['design', 'ready'], ['implement', 'start']]);
    const r = await run(dir, logDir, {lines: gemLines({response: ''})});
    assert.equal(r.code, 1, '응답이 비면 실패');
    assert.match(r.text, /다음 길:/);
    assert.match(r.text, /검사 마감: 안 함 — 검사 대화의 마지막 답이 비었습니다/);
    assert.equal(readStamps(join(dir, SLIP_REL)).review, null, '빈 답이면 마감하지 않는다(12/14 제미나이 검사 지적 1)');
  });
  await withGemTmp(async (dir, logDir) => {
    // 옛 실패 대화의 검사 도장만 있고 이번 대화 도장이 없으면 마감하지 않는다(12/14 제미나이 검사 지적 1)
    makeSlip(dir, [['design', 'ready'], ['implement', 'start']]);
    const r = await run(dir, logDir, {stampSession: 'old-failed-conv'});
    assert.equal(r.code, 1, r.text);
    assert.match(r.text, /검사 마감: 안 함 — 검사 도장이 없습니다\(이 대화 conv-777/);
    assert.equal(readStamps(join(dir, SLIP_REL)).review, null, '옛 도장으로 마감하지 않는다');
  });
  await withGemTmp(async (dir, logDir) => {
    // 이번 대화가 결과 파일 쓰기에 실패했으면(옛 결과 파일·도장이 있어도) 마감하지 않는다
    makeSlip(dir, [['design', 'ready'], ['implement', 'start']]);
    const r = await run(dir, logDir, {lines: gemLines({writeState: 'ERROR'})});
    assert.equal(r.code, 1, r.text);
    assert.equal(readStamps(join(dir, SLIP_REL)).review, null);
  });
  await withGemTmp(async (dir, logDir) => {
    makeSlip(dir, [['design', 'ready'], ['implement', 'start']]);
    const r = await run(dir, logDir, {stampSession: null});
    assert.equal(r.code, 1, '검사 도장이 안 찍히면 실패');
    assert.match(r.text, /검사 도장: 안 찍힘/);
    assert.match(r.text, /검사 마감: 안 함 — 검사 도장이 없습니다/, 'recordReview가 거절한 이유를 그대로 알린다');
    assert.equal(readStamps(join(dir, SLIP_REL)).review, null);
  });
});

test('runReview 제미나이 길: 일꾼 밖에서 파일이 바뀌어도 되돌리거나 지우지 않고 알림만 찍고, 검사 성공이면 종료 0', async () => {
  await withGemTmp(async (dir, logDir) => {
    makeGitRepo(dir);
    makeSlip(dir, [['design', 'ready'], ['implement', 'start']]);
    writeFileSync(join(dir, 'b.txt'), 'b-사람이 먼저 바꿈', 'utf8'); // 띄우기 전부터 바뀌어 있던 파일
    const logs = [];
    const code = await runReview([SLIP_REL], {
      projectDir: dir, log: (s) => logs.push(s), logDir, now: NOW, readTanksImpl: gemTanks(), readGeminiTank: gemRead, findAgy: () => 'agy', runCommandImpl: fakeRunCommand([]),
      spawnImpl: fakeGeminiSpawn(gemLines(), [], {onStart: () => {
        writeReview(dir, '지적: 0건 (설계 탓 0 · 구현 탓 0)');
        writeFileSync(join(dir, 'a.txt'), 'a-검사가 몰래 고침', 'utf8'); // 깨끗했던 추적 파일
        writeFileSync(join(dir, 'new.txt'), '새로 생김', 'utf8'); // 새 파일
        writeFileSync(join(dir, '한글이름.txt'), '새로 생김', 'utf8'); // 한글 이름 새 파일(12/14 제미나이 검사 지적 5)
        writeFileSync(join(dir, 'b.txt'), 'b-검사가 또 고침', 'utf8'); // 이미 바뀌어 있던 파일
      }}),
    });
    const text = logs.join('\n');
    assert.equal(code, 0, text);
    assert.equal(readFileSync(join(dir, 'a.txt'), 'utf8'), 'a-검사가 몰래 고침', '추적 파일도 되돌리지 않는다');
    assert.ok(existsSync(join(dir, 'new.txt')), '새 파일도 그대로 남는다');
    assert.ok(existsSync(join(dir, '한글이름.txt')), '한글 이름 새 파일도 그대로 남는다');
    assert.equal(readFileSync(join(dir, 'b.txt'), 'utf8'), 'b-검사가 또 고침', '이미 바뀌어 있던 파일도 건드리지 않는다');
    assert.match(text, /⚠ 일꾼 밖에서 바뀐 파일\(되돌리지 않음 — 메인·자동 일이 바꾼 것으로 봄\) — 메인이 내용을 보고 판단: .*a\.txt/);
    assert.match(text, /⚠ 일꾼 밖에서 바뀐 파일\(되돌리지 않음 — 메인·자동 일이 바꾼 것으로 봄\) — 메인이 내용을 보고 판단: .*new\.txt/);
    assert.match(text, /⚠ 일꾼 밖에서 바뀐 파일\(되돌리지 않음 — 메인·자동 일이 바꾼 것으로 봄\) — 메인이 내용을 보고 판단: .*한글이름\.txt/);
    assert.match(text, /⚠ 일꾼 밖에서 바뀐 파일\(되돌리지 않음 — 메인·자동 일이 바꾼 것으로 봄\) — 메인이 내용을 보고 판단: .*b\.txt/);
    assert.ok(existsSync(join(dir, SLIP_REL.replace(/\.md$/, '.review-input.md'))), '재료 파일은 예상한 파일이라 남는다');
    assert.ok(existsSync(join(dir, GEM_REVIEW_REL)), '결과 파일도 남는다');
    assert.equal(readStamps(join(dir, SLIP_REL)).review.findings, 0, '마감은 적혔다');
    assert.ok(!text.includes('다음 길:'), '성공이므로 다음 길 안내가 없다');
  });
});

test('runReview 제미나이 길: 규칙이 기다림이면 띄우지 않고 2, --engine이 규칙과 다르면 --why 없이는 거절 2·있으면 덮어쓰기로 기록', async () => {
  const waitTanks = async () => ({claude: tankOf(0.3, 0.1), gemini: tankOf(0.4, 0.95), agyOther: {known: false, error: 'x'}}); // 제미나이 5시간 0.95 > 0.8
  await withGemTmp(async (dir, logDir) => {
    makeSlip(dir, [['design', 'ready'], ['implement', 'start']]);
    const calls = [];
    const logs = [];
    const base = {projectDir: dir, log: (s) => logs.push(s), logDir, now: NOW, readGeminiTank: gemRead, findAgy: () => 'agy', findExe: () => 'x', runCommandImpl: fakeRunCommand([]), spawnImpl: fakeGeminiSpawn(gemLines(), calls)};
    assert.equal(await runReview([SLIP_REL], {...base, readTanksImpl: waitTanks}), 2);
    assert.equal(calls.length, 0);
    assert.match(logs.join('\n'), /검사를 띄우지 않았습니다: 검사 → 기다림/);
    // 규칙은 기다림인데 클로드를 고르면 이유가 있어야 한다
    assert.equal(await runReview([SLIP_REL, '--engine=claude'], {...base, readTanksImpl: waitTanks}), 2);
    assert.match(logs.join('\n'), /--why=/);
    assert.equal(calls.length, 0);
    // 규칙은 제미나이인데 클로드를 이유 없이 고르면 거절
    assert.equal(await runReview([SLIP_REL, '--engine=claude'], {...base, readTanksImpl: gemTanks()}), 2);
    assert.equal(calls.length, 0);
    assert.equal(await runReview([SLIP_REL, '--engine=gpt'], {...base, readTanksImpl: gemTanks()}), 2);
  });
  // 구현자 제미나이(규칙은 클로드)인데 --engine=gemini --why → 제미나이를 띄우고 기록에 override·why
  await withGemTmp(async (dir, logDir) => {
    makeSlip(dir, []);
    writeStamp(join(dir, SLIP_REL), stamp('design', 'ready'));
    writeStamp(join(dir, SLIP_REL), {...stamp('implement', 'start'), app: 'gemini', family: 'hydrogen', effort: 'high'});
    const calls = [];
    const logs = [];
    const code = await runReview([SLIP_REL, '--engine=gemini', '--why=클로드 몫을 아끼려고'], {
      projectDir: dir, log: (s) => logs.push(s), logDir, now: NOW, readTanksImpl: geminiImplTanks, readGeminiTank: gemRead, findAgy: () => 'agy', runCommandImpl: fakeRunCommand([]),
      spawnImpl: fakeGeminiSpawn(gemLines(), calls, {onStart: () => writeReview(dir, '지적: 0건 (설계 탓 0 · 구현 탓 0)')}),
    });
    assert.equal(code, 0, logs.join('\n'));
    assert.equal(calls.length, 1);
    assert.match(logs.join('\n'), /⚠ 규칙은 클로드 차례 — 덮어쓰기: 클로드 몫을 아끼려고/);
    const rows = readLedgerLines(dir);
    assert.deepEqual([rows[0].engine, rows[0].picked, rows[0].override, rows[0].why], ['gemini', 'claude', true, '클로드 몫을 아끼려고']);
  });
});

test('runReview 제미나이 길: 미리 보기는 아무것도 띄우지 않고 재료 파일도 만들지 않으며, agy를 못 찾으면 2', async () => {
  await withGemTmp(async (dir, logDir) => {
    makeSlip(dir, [['design', 'ready'], ['implement', 'start']]);
    writeFileSync(join(dir, SLIP_REL), SLIP_TEXT, 'utf8');
    const calls = [];
    const ran = [];
    const logs = [];
    const base = {projectDir: dir, log: (s) => logs.push(s), logDir, now: NOW, readTanksImpl: gemTanks(), readGeminiTank: gemRead, runCommandImpl: fakeRunCommand(ran), spawnImpl: fakeGeminiSpawn(gemLines(), calls)};
    assert.equal(await runReview([SLIP_REL, '--dry-run'], {...base, findAgy: () => 'C:/fake/agy.exe'}), 0);
    assert.equal(calls.length, 0);
    assert.equal(ran.length, 0, '시험 명령도 돌리지 않는다');
    assert.ok(!existsSync(join(dir, SLIP_REL.replace(/\.md$/, '.review-input.md'))), '재료 파일을 만들지 않는다');
    assert.ok(!existsSync(ledgerFileOf(dir)), '기록하지 않는다');
    const text = logs.join('\n');
    assert.match(text, /프로그램: C:\/fake\/agy\.exe/);
    assert.match(text, /--model gemini-4-neon-xhigh/);
    assert.match(text, /"deny":\["command\(\*\)","mcp\(\*\)","read_url\(\*\)","execute_url\(\*\)"\]/);
    assert.match(text, /검사 재료로 미리 돌릴 명령: npm test ; node --test scripts\/tests\/a\.test\.mjs scripts\/tests\/b\.test\.mjs ; node --check scripts\/x\.mjs/);
    assert.ok(text.includes(NEW_CHAT_MARKER));
    logs.length = 0;
    assert.equal(await runReview([SLIP_REL], {...base, findAgy: () => null}), 2);
    assert.match(logs.join('\n'), /제미나이 명령줄\(agy\)을 못 찾았습니다.*다음 길:/);
    assert.equal(calls.length, 0);
  });
});

// ───────── 시간 제한 (2026-12-14 묶음 4-1) ─────────

test('시간 제한(4-1): 검사 대화가 끝나지 않으면 제한 시간에 멈추고 1, 마감 안 함·맡긴 일은 실패 — 클로드·제미나이 모두', async () => {
  const hang = (killed) => (exe) => {
    const child = new EventEmitter();
    child.stdout = new PassThrough();
    child.stderr = new PassThrough();
    child.kill = () => { killed.push(exe); };
    child.stdin = {end: () => {}}; // 아무것도 내보내지 않고 끝나지도 않는다
    return child;
  };
  await withTmp(async (dir) => {
    makeSlip(dir, [['design', 'ready'], ['implement', 'start']]);
    const killed = [];
    const logs = [];
    const code = await runReview([SLIP_REL, '--engine=claude', '--why=시험: 시간 제한'], {projectDir: dir, log: (s) => logs.push(s), spawnImpl: hang(killed), findExe: () => 'claude-x', logDir: join(dir, 'logs'), readTanksImpl: noTanks, now: NOW, timeoutMs: 30});
    assert.equal(code, 1, logs.join('\n'));
    assert.deepEqual(killed, ['claude-x'], '멈춘 대화를 끈다');
    assert.match(logs.join('\n'), /제한 시간\(\d+분\)을 넘어 멈춥니다/);
    assert.equal(readStamps(join(dir, SLIP_REL)).review, null);
    assert.equal(readLedgerLines(dir)[1].result, 'fail');
  });
  await withGemTmp(async (dir, logDir) => {
    makeSlip(dir, [['design', 'ready'], ['implement', 'start']]);
    const killed = [];
    const logs = [];
    const code = await runReview([SLIP_REL], {projectDir: dir, log: (s) => logs.push(s), logDir, now: NOW, readTanksImpl: gemTanks(), readGeminiTank: gemRead, findAgy: () => 'agy-x', runCommandImpl: fakeRunCommand([]), spawnImpl: hang(killed), timeoutMs: 30});
    assert.equal(code, 1, logs.join('\n'));
    assert.deepEqual(killed, ['agy-x']);
    assert.match(logs.join('\n'), /제한 시간\(\d+분\)을 넘어 멈춥니다/);
    assert.equal(readStamps(join(dir, SLIP_REL)).review, null);
    assert.equal(readLedgerLines(dir)[1].result, 'fail');
  });
});

// ───────── 구현 일꾼(impl-run)과 함께 쓰려고 빼낸 것 (2026-12-14 묶음 2-3) ─────────

test('geminiWriteAllow: 파일마다 write_file 허락을 모양별로(대문자 드라이브 먼저·같은 글은 한 번) — 검사 설정의 허락과 같은 글', () => {
  assert.deepEqual(geminiWriteAllow(), []);
  assert.deepEqual(geminiWriteAllow(['c:\\r\\a.md', 'D:\\r\\b.md']), [
    'write_file(C:\\r\\a.md)', 'write_file(C:/r/a.md)', 'write_file(c:\\r\\a.md)', 'write_file(c:/r/a.md)',
    'write_file(D:\\r\\b.md)', 'write_file(D:/r/b.md)',
  ]);
  const abs = 'c:\\repo\\x.review.md';
  assert.deepEqual(buildGeminiReviewSettings({reviewAbs: abs}).permissions.allow, geminiWriteAllow([abs]));
});

test('runSectionThree: ③ 허용 명령을 돌려 명령별 종료 코드·줄을 주고(npm test는 요약·실패 줄만), 모두 0일 때만 allOk', () => {
  const out = {
    'npm test': {code: 1, output: '✖ 깨진 시험\nℹ tests 3\nℹ pass 2\nℹ fail 1\n지나가는 줄'},
    'node --test scripts/tests/a.test.mjs scripts/tests/b.test.mjs': {code: 0, output: '통과'},
    'node --check scripts/x.mjs': {code: null, output: ''},
  };
  const ran = [];
  const r = runSectionThree({slipText: SLIP_TEXT, runCommand: (argv) => { ran.push(argv.join(' ')); return out[argv.join(' ')]; }});
  assert.deepEqual(ran, Object.keys(out));
  assert.deepEqual(r.blocks.map((b) => [b.cmd, b.code]), [['npm test', 1], ['node --test scripts/tests/a.test.mjs scripts/tests/b.test.mjs', 0], ['node --check scripts/x.mjs', null]]);
  assert.deepEqual(r.blocks[0].lines, ['✖ 깨진 시험', 'ℹ tests 3', 'ℹ pass 2', 'ℹ fail 1']);
  assert.equal(r.allOk, false);
  const ok = runSectionThree({slipText: SLIP_TEXT, runCommand: () => ({code: 0, output: 'ℹ tests 1\nℹ pass 1\nℹ fail 0'})});
  assert.equal(ok.allOk, true);
});

test('runAgyConversation: 흐름을 한 줄씩 tracker에 넣고 끝나면 {code}, 제한 시간이 넘으면 끄고 {code: 1, timedOut: true}', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'agy-conv-'));
  try {
    const streamPath = join(dir, 's.jsonl');
    writeFileSync(streamPath, '');
    const logs = [];
    const tracker = createGeminiTracker();
    const lines = gemLines();
    const calls = [];
    const done = await runAgyConversation({exe: 'agy', args: ['x'], projectDir: dir, streamPath, tracker, log: (s) => logs.push(s), limitMs: 60000, spawnImpl: fakeGeminiSpawn(lines, calls)});
    assert.deepEqual(done, {code: 0});
    assert.equal(tracker.state.conversationId, CONV);
    assert.equal(tracker.state.result.status, 'SUCCESS');
    assert.equal(readFileSync(streamPath, 'utf8').trim().split('\n').length, lines.length, '흐름 기록 파일에 그대로 쌓인다');
    assert.equal(calls[0].opts.cwd, dir);
    const killed = [];
    const hang = (exe) => { const c = new EventEmitter(); c.stdout = new PassThrough(); c.stderr = new PassThrough(); c.kill = () => killed.push(exe); return c; };
    const late = await runAgyConversation({exe: 'agy-x', args: [], projectDir: dir, streamPath, tracker: createGeminiTracker(), log: (s) => logs.push(s), limitMs: 20, spawnImpl: hang});
    assert.deepEqual(late, {code: 1, timedOut: true});
    assert.deepEqual(killed, ['agy-x']);
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('runReview 약관 지킴이(2-4): findAgy가 AGY_TERMS_BLOCKED를 던지면 종료 2·⛔ 로그·spawn 0번, 보통 오류면 종료 2·못 찾았습니다', async () => {
  await withGemTmp(async (dir, logDir) => {
    makeSlip(dir, [['design', 'ready'], ['implement', 'start']]);
    const calls = [];
    const logs = [];
    const base = {
      projectDir: dir, log: (s) => logs.push(s), logDir, now: NOW,
      readTanksImpl: gemTanks(), readGeminiTank: gemRead, runCommandImpl: fakeRunCommand([]),
      spawnImpl: fakeGeminiSpawn(gemLines(), calls),
    };
    const blockedCode = await runReview([SLIP_REL], {
      ...base,
      findAgy: async () => {
        const err = new Error('공식 안내에서 허용 문장이 사라졌습니다');
        err.code = 'AGY_TERMS_BLOCKED';
        throw err;
      },
    });
    assert.equal(blockedCode, 2);
    assert.equal(calls.length, 0);
    assert.match(logs.join('\n'), /⛔ 제미나이 띄우기 멈춤: 공식 안내에서 허용 문장이 사라졌습니다 — 다음 길:/);

    logs.length = 0;
    const errCode = await runReview([SLIP_REL], {
      ...base,
      findAgy: async () => { throw new Error('찾기 오류'); },
    });
    assert.equal(errCode, 2);
    assert.equal(calls.length, 0);
    assert.match(logs.join('\n'), /제미나이 명령줄\(agy\)을 못 찾았습니다\(찾기 오류\)\. 다음 길:/);

    // defaultFindAgy 자체도 저장 상태가 ok: false(신선)면 AGY_TERMS_BLOCKED를 던진다
    const {TERMS_STATE_REL} = await import('../agy-terms-watch.mjs');
    const {defaultFindAgy} = await import('../review-run.mjs');
    const statePath = join(dir, TERMS_STATE_REL);
    mkdirSync(dirname(statePath), {recursive: true});
    writeFileSync(statePath, JSON.stringify({checkedAt: new Date().toISOString(), ok: false, missing: ['calling it as a tool or subagent from another harness'], lastOkAt: null}), 'utf8');
    await assert.rejects(() => defaultFindAgy({projectDir: dir}), (e) => e.code === 'AGY_TERMS_BLOCKED' && e.message.includes('사라졌습니다'));
  });
});

// ───────── 토큰 절약 묶음 2: 클로드 가벼운 검사 창 + 위험 판정 (2026-12-17) ─────────

test('pickClaudeReviewer: 위험 파일·빈 목록·커밋 codeFiles 위험은 Opus xhigh, 안전 파일만은 Sonnet high이며 둘 다 기준표를 만족한다', () => {
  const riskyByFile = pickClaudeReviewer({files: ['scripts/model-gate.mjs'], codeFiles: []});
  assert.equal(riskyByFile.model, REVIEW_MODEL);
  assert.equal(riskyByFile.family, REVIEW_FAMILY);
  assert.equal(riskyByFile.effort, REVIEW_EFFORT);
  assert.equal(riskyByFile.risky, true);
  assert.deepEqual(riskyByFile.riskFiles, ['scripts/model-gate.mjs']);

  const light = pickClaudeReviewer({files: ['scripts/ai-usage.mjs'], codeFiles: []});
  assert.equal(light.model, LIGHT_REVIEW_MODEL);
  assert.equal(light.family, LIGHT_REVIEW_FAMILY);
  assert.equal(light.effort, LIGHT_REVIEW_EFFORT);
  assert.equal(light.risky, false);
  assert.deepEqual(light.riskFiles, []);

  const riskyByCode = pickClaudeReviewer({files: ['scripts/ai-usage.mjs'], codeFiles: ['scripts/blog/x.mjs']});
  assert.equal(riskyByCode.model, REVIEW_MODEL);
  assert.equal(riskyByCode.effort, REVIEW_EFFORT);
  assert.equal(riskyByCode.risky, true);
  assert.deepEqual(riskyByCode.riskFiles, ['scripts/blog/x.mjs']);

  const empty = pickClaudeReviewer({files: [], codeFiles: []});
  assert.equal(empty.model, REVIEW_MODEL);
  assert.equal(empty.effort, REVIEW_EFFORT);
  assert.equal(empty.risky, true);

  // 고른 두 쪽이 각각 기준표 roles.review.claude · roles.reviewLight.claude를 만족한다
  assert.ok(tiers.roles.review.claude.families.includes(riskyByFile.family));
  assert.ok(effortRank(riskyByFile.effort, tiers) >= effortRank(tiers.roles.review.claude.minEffort, tiers));
  assert.ok(tiers.roles.reviewLight.claude.families.includes(light.family));
  assert.ok(effortRank(light.effort, tiers) >= effortRank(tiers.roles.reviewLight.claude.minEffort, tiers));
});

test('buildReviewArgs · buildLightSettings: 가벼운 창 인자(규칙·연결 도구·스킬 끄기·도구 6개·문지기 훅만)와 기본 Opus 복원', () => {
  const light = pickClaudeReviewer({files: ['scripts/ai-usage.mjs'], codeFiles: []});
  const args = buildReviewArgs({sessionId: 'sid-light', reviewRel: reviewRelOf(SLIP_REL), reviewer: light});
  const at = (flag) => args[args.indexOf(flag) + 1];
  assert.equal(at('--model'), LIGHT_REVIEW_MODEL);
  assert.equal(at('--effort'), LIGHT_REVIEW_EFFORT);
  assert.equal(at('--setting-sources'), 'user');
  assert.ok(args.includes('--strict-mcp-config'));
  assert.ok(args.includes('--disable-slash-commands'));
  assert.equal(at('--tools'), REVIEW_TOOLS);
  assert.equal(REVIEW_TOOLS, 'Read,Grep,Glob,Write,Edit,Bash');
  assert.ok(!args.includes('--no-session-persistence'), '문지기가 대화 기록에서 모델을 읽어야 하므로 저장을 끄지 않는다');

  const settings = JSON.parse(at('--settings'));
  assert.equal(settings.autoMemoryEnabled, false);
  const hookCmd = settings.hooks?.PreToolUse?.[0]?.hooks?.[0]?.command ?? '';
  assert.ok(hookCmd.includes('scripts/model-gate.mjs'), hookCmd);
  assert.equal(at('--settings'), buildLightSettings());

  const fallback = buildReviewArgs({sessionId: 'sid-def', reviewRel: reviewRelOf(SLIP_REL)});
  assert.equal(fallback[fallback.indexOf('--model') + 1], REVIEW_MODEL);
  assert.equal(fallback[fallback.indexOf('--effort') + 1], REVIEW_EFFORT);
});

test('runReview 클로드 가벼운 창: ② 안전 파일만이면 Sonnet high로 띄우고 --dry-run·장부에도 반영, 커밋 codeFiles가 위험이면 Opus xhigh', async () => {
  const slipWith = (files) => [
    '# 길 안내 한 장 · 시험', '',
    '## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일',
    `**바꿀 파일**: ${files}`,
    '**건드리면 안 되는 파일**: 없음', '',
  ].join('\n');

  await withTmp(async (dir) => {
    const slipPath = makeSlip(dir, [['design', 'ready'], ['implement', 'start']]);
    writeFileSync(slipPath, slipWith('`scripts/ai-usage.mjs`'), 'utf8');
    const calls = [];
    const logs = [];
    const code = await runReview([SLIP_REL, '--engine=claude', '--why=시험: 가벼운 창'], {
      projectDir: dir, log: (s) => logs.push(s), spawnImpl: fakeSpawn(SAMPLE, calls),
      findExe: () => 'C:/fake/claude.exe', readTanksImpl: noTanks, logDir: join(dir, 'logs'),
      runGit: () => '',
    });
    assert.equal(code, 0, logs.join('\n'));
    const args = calls[0].args;
    assert.equal(args[args.indexOf('--model') + 1], LIGHT_REVIEW_MODEL);
    assert.equal(args[args.indexOf('--effort') + 1], LIGHT_REVIEW_EFFORT);
    assert.match(logs.join('\n'), /클로드 Sonnet 5\.5 · 높음/);
    const rows = readLedgerLines(dir);
    assert.equal(rows[0].family, 'sonnet');
    assert.equal(rows[0].effort, 'high');

    const dryLogs = [];
    assert.equal(await runReview([SLIP_REL, '--dry-run', '--engine=claude', '--why=시험: 미리 보기'], {
      projectDir: dir, log: (s) => dryLogs.push(s), spawnImpl: fakeSpawn(SAMPLE, []),
      findExe: () => 'C:/fake/claude.exe', readTanksImpl: noTanks, runGit: () => '',
    }), 0);
    assert.match(dryLogs.join('\n'), /Sonnet 5\.5 · 높음/);
    assert.match(dryLogs.join('\n'), /claude-sonnet-5-5/);
  });

  // ②는 안전하지만 커밋 codeFiles에 위험 파일이 실리면 Opus xhigh
  await withTmp(async (dir) => {
    const slipPath = makeSlip(dir, [['design', 'ready'], ['implement', 'start']]);
    writeFileSync(slipPath, slipWith('`scripts/ai-usage.mjs`'), 'utf8');
    const calls = [];
    const logs = [];
    const code = await runReview([SLIP_REL, '--engine=claude', '--why=시험: 커밋 위험'], {
      projectDir: dir, log: (s) => logs.push(s), spawnImpl: fakeSpawn(SAMPLE, calls),
      findExe: () => 'C:/fake/claude.exe', readTanksImpl: noTanks, logDir: join(dir, 'logs'),
      runGit: (gitArgs) => {
        if (gitArgs[0] === 'log') return 'abc123\n';
        if (gitArgs[0] === 'show') return '10\t0\tscripts/blog/x.mjs\n';
        return '';
      },
    });
    assert.equal(code, 0, logs.join('\n'));
    const args = calls[0].args;
    assert.equal(args[args.indexOf('--model') + 1], REVIEW_MODEL);
    assert.equal(args[args.indexOf('--effort') + 1], REVIEW_EFFORT);
    assert.match(logs.join('\n'), /클로드 Opus 5\.5 · 엑스트라 높음 \(위험 코드: scripts\/blog\/x\.mjs\)/);
  });
});
