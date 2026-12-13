// 검사 대화를 메인이 뒤에서 띄우는 명령 시험 (2026-12-14 대표님 결정 · 논의 2026-12-14-chat-review-run-background).
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {PassThrough} from 'node:stream';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {ledgerFileName, readTanksCache} from '../ai-split.mjs';
import {NEW_CHAT_MARKER} from '../model-gate.mjs';
import {effortRank, loadTiers} from '../model-stamp.mjs';
import {SLIP_DIR, writeStamp} from '../route-slip.mjs';
import {
  REVIEW_EFFORT, REVIEW_FAMILY, REVIEW_MODEL, allowedTools, buildReviewArgs, buildReviewPrompt, classifyChanges,
  createStreamTracker, findClaudeExe, readyForReview, reviewRelOf, runReview,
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
  for (const need of ['Bash(node scripts/route-slip.mjs *)', 'Bash(npm test)', 'Bash(npm run memo *)', 'Read']) assert.ok(allowed.includes(need), need);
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
    const code = await runReview([SLIP_REL], {projectDir: dir, log: (s) => logs.push(s), spawnImpl: fakeSpawn(SAMPLE, calls), findExe: () => 'C:/fake/claude.exe', readTanksImpl: noTanks, logDir: join(dir, 'logs')});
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
    assert.equal(await runReview([SLIP_REL], {projectDir: dir, log: () => {}, spawnImpl: fakeSpawn(noDone, calls), findExe: () => 'x', readTanksImpl: noTanks, logDir: join(dir, 'logs')}), 1, '마감 안 하면 실패');
    const logs = [];
    assert.equal(await runReview([SLIP_REL, '--dry-run'], {projectDir: dir, log: (s) => logs.push(s), spawnImpl: fakeSpawn(SAMPLE, calls), findExe: () => 'x', readTanksImpl: noTanks}), 0);
    assert.equal(calls.length, 1, '미리 보기는 띄우지 않음');
    assert.ok(logs.join('\n').includes(NEW_CHAT_MARKER));
    assert.equal(await runReview([SLIP_REL], {projectDir: dir, log: () => {}, spawnImpl: fakeSpawn(SAMPLE, calls), findExe: () => null, readTanksImpl: noTanks}), 2, '프로그램 못 찾으면 2');
  });
});

const RATE_LINE = '{"type":"rate_limit_event","rate_limit_info":{"status":"allowed_warning","resetsAt":1797523200,"rateLimitType":"seven_day","utilization":0.8,"overageStatus":"rejected","isUsingOverage":false,"surpassedThreshold":0.75,"unifiedWindows":{"five_hour":{"utilization":0.1,"resetsAt":1797202800,"status":"allowed"},"seven_day":{"utilization":0.8,"resetsAt":1797523200,"status":"allowed_warning","surpassedThreshold":0.75}},"overageEnabled":false},"uuid":"x","session_id":"y"}';
const tankOf = (week, five) => ({known: true, weekUsed: week, fiveHourUsed: five, weekResetsAt: null, fiveHourResetsAt: null});
const geminiImplTanks = async () => ({claude: tankOf(0.3, 0.1), gemini: tankOf(0.5, 0.1), agyOther: {known: false, error: 'x'}});
const realTanks = async () => ({claude: tankOf(0.8, 0.1), gemini: tankOf(0.01, 0.03), agyOther: {known: false, error: 'x'}});
const NOW = () => new Date('2026-12-14T03:00:00Z');
const ledgerFileOf = (dir) => join(dir, 'data', 'ai-split', ledgerFileName());
const readLedgerLines = (dir) => readFileSync(ledgerFileOf(dir), 'utf8').trim().split('\n').map((l) => JSON.parse(l));

test('runReview(묶음 1): 구현자 클로드·클로드 주간 0.8이면 규칙은 제미나이 차례라 알리고, 그래도 띄우고, 맡긴 일 두 줄과 남은 양 저장소를 갱신한다', async () => {
  await withTmp(async (dir) => {
    makeSlip(dir, [['design', 'ready'], ['implement', 'start']]);
    const calls = [];
    const logs = [];
    const lines = [SAMPLE[0], RATE_LINE, ...SAMPLE.slice(1)];
    const code = await runReview([SLIP_REL], {projectDir: dir, log: (s) => logs.push(s), spawnImpl: fakeSpawn(lines, calls), findExe: () => 'x', logDir: join(dir, 'logs'), readTanksImpl: realTanks, now: NOW});
    const text = logs.join('\n');
    assert.equal(code, 0, text);
    assert.equal(calls.length, 1, '규칙이 제미나이를 가리켜도 막지 않고 띄운다');
    assert.match(text, /나누는 규칙: 검사 → 제미나이/);
    assert.match(text, /⚠ 규칙상 이 검사는 제미나이 차례/);
    assert.match(text, /맡긴 일 기록: split-/);
    const rows = readLedgerLines(dir);
    assert.equal(rows.length, 2);
    assert.equal(rows[0].type, 'start');
    assert.equal(rows[0].role, 'review');
    assert.equal(rows[0].engine, 'claude');
    assert.equal(rows[0].picked, 'gemini');
    assert.equal(rows[0].override, true);
    assert.equal(rows[0].implementer, 'claude');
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
    assert.ok(!logs.join('\n').includes('⚠ 규칙상'));
    const rows = readLedgerLines(dir);
    assert.equal(rows[0].picked, 'claude');
    assert.equal(rows[0].override, false);
    assert.equal(rows[0].implementer, 'gemini');
  });
  await withTmp(async (dir) => {
    makeSlip(dir, [['design', 'ready'], ['implement', 'start']]);
    const calls = [];
    const logs = [];
    assert.equal(await runReview([SLIP_REL, '--dry-run'], {projectDir: dir, log: (s) => logs.push(s), spawnImpl: fakeSpawn(SAMPLE, calls), findExe: () => 'x', readTanksImpl: realTanks, now: NOW}), 0);
    assert.equal(calls.length, 0);
    assert.match(logs.join('\n'), /나누는 규칙:/);
    assert.ok(!existsSync(ledgerFileOf(dir)), '미리 보기는 기록하지 않음');
    assert.equal(readTanksCache(dir), null);
  });
  await withTmp(async (dir) => {
    makeSlip(dir, [['design', 'ready'], ['implement', 'start']]);
    const logs = [];
    const code = await runReview([SLIP_REL], {projectDir: dir, log: (s) => logs.push(s), spawnImpl: fakeSpawn(SAMPLE, []), findExe: () => 'x', logDir: join(dir, 'logs'), readTanksImpl: async () => { throw new Error('읽기 고장'); }, now: NOW});
    assert.equal(code, 0, '남은 양 읽기가 던져도 검사 결과 그대로');
    assert.ok(!logs.join('\n').includes('나누는 규칙:'));
    const rows = readLedgerLines(dir);
    assert.equal(rows[0].picked, null);
    assert.equal(rows[0].override, false);
  });
});
