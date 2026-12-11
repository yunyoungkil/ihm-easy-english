// 모델·강도 문지기 훅 시험 (2026-12-11 논의 2026-12-11-plan-ai-parity-takeover 묶음 8-4·8-5).
// 대화 기록은 읽지 않는다: readCurrent를 가짜 함수로 바꿔 끼우고, 길 안내·도장은 임시 폴더에 둔다.
import assert from 'node:assert/strict';
import {copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {BOARD_RELAY_AGY, NEW_CHAT_MARKER, boardSignature, buildBoard, buildGuide, decideTool, defaultReadCurrent, findRouteCommand, findSlipInText, parseHookInput, runHook} from '../model-gate.mjs';
import {loadTiers, meetsTier} from '../model-stamp.mjs';
import {SECTION_TITLES, SLIP_DIR, buildHandoffText, listSlips, readStamps, slipStatus, stampsPathOf, writeStamp} from '../route-slip.mjs';
import {NOTE_DIR, listNotes, openNotes, writeNote} from '../work-note.mjs';

const repoDir = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const tiers = loadTiers(repoDir);
const NOW = '2026-12-11T10:00:00.000Z';

function makeProject() {
  const dir = mkdtempSync(join(tmpdir(), 'mg-'));
  mkdirSync(join(dir, 'knowledge', 'handoff', 'route-slips'), {recursive: true});
  copyFileSync(join(repoDir, 'knowledge', 'model-tiers.json'), join(dir, 'knowledge', 'model-tiers.json'));
  return dir;
}

function makeSlip(dir, name, {filled = true, title = '시험 길 안내'} = {}) {
  const rel = `${SLIP_DIR}/${name}.md`;
  const body = SECTION_TITLES.map((t) => `## ${t}\n${filled ? '내용' : '(채우기)'}`).join('\n\n');
  writeFileSync(join(dir, rel), `# 길 안내 한 장 · ${title}\n\n${body}\n`);
  return {rel, abs: join(dir, rel)};
}

const stampOf = (role, step, session, extra = {}) => ({role, step, app: 'claude', family: 'opus', effort: 'xhigh', model: 'claude-opus-5-5', session, at: NOW, via: 'test', ...extra});
const fake = (app, family, effort, session = 'S-now') => () => ({app, family, effort, session, raw: `${family}-${effort}`, at: null});
const claudeBash = (command, session = 'S-now') => parseHookInput(JSON.stringify({session_id: session, transcript_path: 'x.jsonl', hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: {command}}));
const geminiRun = (command, conversationId = 'G-now') => parseHookInput(JSON.stringify({hookEventName: 'PreToolUse', conversationId, transcriptPath: 'g.jsonl', toolCall: {name: 'run_command', args: {CommandLine: command}}}));

test('parseHookInput: 클로드·제미나이 입력을 같은 모양으로 푼다', () => {
  const bash = parseHookInput(JSON.stringify({session_id: 's1', transcript_path: 't.jsonl', hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: {command: 'ls'}}));
  assert.deepEqual([bash.agy, bash.event, bash.tool, bash.command, bash.session, bash.transcriptPath], [false, 'PreToolUse', 'Bash', 'ls', 's1', 't.jsonl']);
  const write = parseHookInput(JSON.stringify({session_id: 's1', tool_name: 'Write', tool_input: {file_path: 'a/b.stamps.json', content: 'x'}}));
  assert.equal(write.filePath, 'a/b.stamps.json');
  assert.equal(write.command, null);
  const agent = parseHookInput(JSON.stringify({session_id: 's1', tool_name: 'Agent', tool_input: {subagent_type: 'sonnet-worker', model: 'sonnet', effort: 'high', prompt: '길 안내'}}));
  assert.deepEqual(agent.agent, {type: 'sonnet-worker', model: 'sonnet', effort: 'high', prompt: '길 안내'});

  const run = parseHookInput(JSON.stringify({hookEventName: 'PreToolUse', conversationId: 'c1', transcriptPath: 'g.jsonl', artifactDirectoryPath: 'art', invocationNum: 3, lastUserInput: '안녕', toolCall: {name: 'run_command', args: {CommandLine: 'node x.mjs'}}}));
  assert.deepEqual([run.agy, run.tool, run.command, run.session, run.conversationId, run.transcriptPath, run.artifactDir, run.invocationNum, run.lastUserInput], [true, 'run_command', 'node x.mjs', 'c1', 'c1', 'g.jsonl', 'art', 3, '안녕']);
  const edit = parseHookInput(JSON.stringify({hookEventName: 'PreToolUse', conversationId: 'c1', toolCall: {name: 'edit_file', args: {Path: '"C:\\\\a\\\\b.stamps.json"'}}}));
  assert.equal(edit.filePath, 'C:\\a\\b.stamps.json', '따옴표로 한 번 더 싸인 값은 벗긴다');
  const target = parseHookInput(JSON.stringify({hookEventName: 'PreToolUse', toolCall: {name: 'write_file', args: {TargetFile: 'x.md'}}}));
  assert.equal(target.filePath, 'x.md');
  assert.equal(parseHookInput('{깨진'), null);
});

test('findRouteCommand·findSlipInText', () => {
  const a = findRouteCommand('node scripts/route-slip.mjs ready knowledge/handoff/route-slips/a.md');
  assert.deepEqual([a.sub, a.slip, a.role], ['ready', 'knowledge/handoff/route-slips/a.md', null]);
  const b = findRouteCommand('npm run route -- stamp a.md --role=review');
  assert.deepEqual([b.sub, b.slip, b.role], ['stamp', 'a.md', 'review']);
  const c = findRouteCommand('node scripts/route-slip.mjs new --title="문지기 시험" --slug=zz');
  assert.deepEqual([c.sub, c.slip], ['new', null]);
  const d = findRouteCommand('cd x && node scripts/route-slip.mjs stamp "my slip.md" --role=implement && echo ok');
  assert.deepEqual([d.sub, d.slip, d.role], ['stamp', 'my slip.md', 'implement']);
  assert.equal(findRouteCommand('ls -la'), null);
  assert.equal(findRouteCommand('grep -n "route-slip.mjs new" scripts/a.mjs'), null, 'node/npm 없이 글자만 들어 있으면 길 안내 명령이 아니다');
  assert.equal(findRouteCommand('node scripts/other.mjs ready a.md'), null);

  assert.equal(findSlipInText('읽을 것: knowledge/handoff/route-slips/2026-12-11-x.md 와 knowledge/handoff/route-slips/2026-12-11-x.review.md'), 'knowledge/handoff/route-slips/2026-12-11-x.md');
  assert.equal(findSlipInText('knowledge/handoff/route-slips/y.review.md 만'), null);
  assert.equal(findSlipInText('길 안내 없음'), null);
});

test('decideTool: 도장 파일은 손으로 쓰지 못한다', () => {
  const opts = {projectDir: repoDir, tiers, now: NOW, readCurrent: () => { throw new Error('불리면 안 됨'); }};
  const write = parseHookInput(JSON.stringify({session_id: 's', tool_name: 'Write', tool_input: {file_path: 'knowledge/handoff/route-slips/a.stamps.json', content: '{}'}}));
  assert.equal(decideTool(write, opts).action, 'deny');
  const edit = parseHookInput(JSON.stringify({hookEventName: 'PreToolUse', conversationId: 'g', toolCall: {name: 'edit_file', args: {Path: '"knowledge/handoff/route-slips/a.stamps.json"'}}}));
  const d = decideTool(edit, opts);
  assert.equal(d.action, 'deny');
  assert.match(d.message, /문지기 장치만 씁니다/);
  assert.equal(decideTool(claudeBash('echo x > knowledge/handoff/route-slips/a.stamps.json'), opts).action, 'deny');
  assert.equal(decideTool(claudeBash('Set-Content a.stamps.json "{}"'), opts).action, 'deny');
  assert.equal(decideTool(claudeBash('cat knowledge/handoff/route-slips/a.stamps.json'), opts).action, 'pass');
  const other = parseHookInput(JSON.stringify({session_id: 's', tool_name: 'Write', tool_input: {file_path: 'knowledge/handoff/route-slips/a.md', content: 'x'}}));
  assert.equal(decideTool(other, opts).action, 'pass');
});

test('decideTool: 도장 파일 쓰기 검사는 > 바로 뒤 경로가 도장 파일일 때만 건다', () => {
  const opts = {projectDir: repoDir, tiers, now: NOW, readCurrent: () => { throw new Error('불리면 안 됨'); }};
  assert.equal(decideTool(claudeBash('cat a.stamps.json 2>&1'), opts).action, 'pass');
  assert.equal(decideTool(claudeBash('node -e "console.log(1)" 2>&1 | grep .stamps.json'), opts).action, 'pass');
  assert.equal(decideTool(claudeBash('echo x > a.stamps.json'), opts).action, 'deny');
  assert.equal(decideTool(claudeBash('echo x >> "knowledge/handoff/route-slips/a.stamps.json"'), opts).action, 'deny');
  assert.equal(decideTool(claudeBash('Set-Content a.stamps.json x'), opts).action, 'deny');
  // 쓰기 낱말이 다른 명령 마디에 있으면 걸지 않는다(12/11 메인 커밋 명령 오차단)
  assert.equal(decideTool(claudeBash('rm -rf C:/tmp/x; git add knowledge/handoff/route-slips/a.stamps.json'), opts).action, 'pass');
  assert.equal(decideTool(claudeBash('cp a.txt b.txt && git add a.stamps.json'), opts).action, 'pass');
  assert.equal(decideTool(claudeBash('rm knowledge/handoff/route-slips/a.stamps.json'), opts).action, 'deny');
  assert.equal(decideTool(claudeBash('Remove-Item a.stamps.json'), opts).action, 'deny');
  assert.equal(decideTool(claudeBash(`node -e "require('fs').writeFileSync('a.stamps.json', '{}')"`), opts).action, 'deny');
});

test('decideTool: 보조 에이전트 안에서는 new·ready·stamp를 막는다', () => {
  let called = 0;
  const opts = {projectDir: repoDir, tiers, now: NOW, readCurrent: () => { called++; return null; }};
  const sub = (command, extra = {agent_id: 'a1', agent_type: 'sonnet-worker'}) => parseHookInput(JSON.stringify({session_id: 'S-now', transcript_path: 'x.jsonl', hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: {command}, ...extra}));
  const stamp = decideTool(sub('node scripts/route-slip.mjs stamp x.md --role=review'), opts);
  assert.equal(stamp.action, 'deny');
  assert.match(stamp.message, /보조 에이전트\(sonnet-worker\)/);
  assert.equal(decideTool(sub('node scripts/route-slip.mjs ready x.md'), opts).action, 'deny');
  assert.equal(decideTool(sub('node scripts/route-slip.mjs new --title=시험 --slug=zz'), opts).action, 'deny');
  assert.equal(called, 0, '막을 때는 대화 기록을 읽지 않는다');
  assert.equal(decideTool(sub('node scripts/route-slip.mjs list'), opts).action, 'pass');
  assert.match(decideTool(sub('node scripts/route-slip.mjs stamp x.md --role=review', {agent_id: 'a2'}), opts).message, /보조 에이전트\(이름 모름\)/);

  // agent_id가 없으면(메인 대화) 기존대로 대화 기록을 읽고 판정한다
  const main = decideTool(sub('node scripts/route-slip.mjs new --title=시험 --slug=zz', {agent_type: 'sonnet-worker'}), {...opts, readCurrent: fake('claude', 'opus', 'xhigh')});
  assert.equal(main.action, 'pass');
  assert.equal(parseHookInput(JSON.stringify({session_id: 's', tool_name: 'Bash', tool_input: {command: 'ls'}})).subagent, null);
  assert.deepEqual(sub('ls').subagent, {id: 'a1', type: 'sonnet-worker'});
  assert.equal(geminiRun('ls').subagent, null);
});

test('decideTool: 관계없는 명령은 값싼 검사로 통과하고 대화 기록을 읽지 않는다', () => {
  let called = 0;
  const opts = {projectDir: repoDir, tiers, now: NOW, readCurrent: () => { called++; return null; }};
  assert.equal(decideTool(claudeBash('git status --short'), opts).action, 'pass');
  assert.equal(decideTool(geminiRun('npm test'), opts).action, 'pass');
  assert.equal(decideTool(claudeBash('node scripts/route-slip.mjs list'), opts).action, 'pass');
  assert.equal(called, 0);
});

test('decideTool: new는 설계 기준 모델에서만', () => {
  const dir = makeProject();
  try {
    const cmd = 'node scripts/route-slip.mjs new --title=시험 --slug=zz-a';
    const base = {projectDir: dir, tiers, now: NOW};
    const lowEffort = decideTool(claudeBash(cmd), {...base, readCurrent: fake('claude', 'opus', 'high')});
    assert.equal(lowEffort.action, 'deny');
    assert.match(lowEffort.message, /Effort/);
    assert.match(lowEffort.message, /4번째/);
    assert.match(lowEffort.message, /이건 설계예요\./);
    const wrongModel = decideTool(claudeBash(cmd), {...base, readCurrent: fake('claude', 'sonnet', 'xhigh')});
    assert.equal(wrongModel.action, 'deny');
    assert.match(wrongModel.message, /새 대화/);
    assert.match(wrongModel.message, /붙여 넣을 글/);
    assert.match(wrongModel.message, /Opus/);
    assert.match(wrongModel.message, /node scripts\/route-slip\.mjs new/);
    assert.equal(decideTool(claudeBash(cmd), {...base, readCurrent: fake('claude', 'opus', 'xhigh')}).action, 'pass');
    const unread = decideTool(claudeBash(cmd), {...base, readCurrent: () => null});
    assert.equal(unread.action, 'deny');
    assert.match(unread.message, /읽지 못했습니다/);
    const geminiAsk = geminiRun(cmd);
    geminiAsk.lastUserInput = '길 안내 만들어 줘';
    const g = decideTool(geminiAsk, {...base, readCurrent: fake('gemini', 'hydrogen', 'xhigh')});
    assert.equal(g.action, 'deny');
    assert.match(g.message, /길 안내 만들어 줘/);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('decideTool: ready는 6칸이 다 찬 길 안내에만 설계 도장을 찍는다', () => {
  const dir = makeProject();
  try {
    const full = makeSlip(dir, 'zz-full');
    const empty = makeSlip(dir, 'zz-empty', {filled: false});
    const base = {projectDir: dir, tiers, now: NOW};
    const ok = decideTool(claudeBash(`node scripts/route-slip.mjs ready ${full.rel}`), {...base, readCurrent: fake('claude', 'opus', 'xhigh')});
    assert.equal(ok.action, 'stamp');
    assert.equal(ok.slipPath, full.abs);
    assert.deepEqual([ok.stamp.role, ok.stamp.step, ok.stamp.app, ok.stamp.family, ok.stamp.effort, ok.stamp.session, ok.stamp.at], ['design', 'ready', 'claude', 'opus', 'xhigh', 'S-now', NOW]);
    assert.equal(decideTool(claudeBash(`node scripts/route-slip.mjs ready ${empty.rel}`), {...base, readCurrent: fake('claude', 'opus', 'xhigh')}).action, 'pass');
    const low = decideTool(claudeBash(`node scripts/route-slip.mjs ready ${full.rel}`), {...base, readCurrent: fake('claude', 'opus', 'high')});
    assert.equal(low.action, 'deny');
    assert.match(low.message, /강도를 올려 주세요/);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('decideTool: stamp --role=review는 설계 도장 뒤, 다른 대화창, 기준 모델에서만', () => {
  const dir = makeProject();
  try {
    const slip = makeSlip(dir, 'zz-review');
    const fresh = () => ({text: `${NEW_CHAT_MARKER} — 검사 글`, compacted: false});
    const base = {projectDir: dir, tiers, now: NOW, readFirst: fresh};
    const cmd = `node scripts/route-slip.mjs stamp ${slip.rel} --role=review`;
    const none = decideTool(geminiRun(cmd), {...base, readCurrent: fake('gemini', 'neon', 'xhigh', 'G-other')});
    assert.equal(none.action, 'deny');
    assert.match(none.message, /설계 완료 도장이 없는/);

    writeStamp(slip.abs, stampOf('design', 'ready', 'D-1'));
    writeStamp(slip.abs, stampOf('implement', 'start', 'I-1', {family: 'sonnet', effort: 'high'}));
    const same = decideTool(geminiRun(cmd), {...base, readCurrent: fake('gemini', 'neon', 'xhigh', 'D-1')});
    assert.equal(same.action, 'deny');
    assert.match(same.message, /Gemini 4 Neon \(XHigh\)/);
    assert.match(same.message, /\.review\.md/);
    assert.match(same.message, /새 대화/);
    const sameImpl = decideTool(geminiRun(cmd), {...base, readCurrent: fake('gemini', 'neon', 'xhigh', 'I-1')});
    assert.equal(sameImpl.action, 'deny');

    const low = decideTool(geminiRun(cmd), {...base, readCurrent: fake('gemini', 'neon', 'high', 'G-other')});
    assert.equal(low.action, 'deny');
    assert.match(low.message, /강도를 올려 주세요/);

    const ok = decideTool(geminiRun(cmd), {...base, readCurrent: fake('gemini', 'neon', 'xhigh', 'G-other')});
    assert.equal(ok.action, 'stamp');
    assert.deepEqual([ok.stamp.role, ok.stamp.step, ok.stamp.app, ok.stamp.family, ok.stamp.effort, ok.stamp.session, ok.stamp.via], ['review', 'start', 'gemini', 'neon', 'xhigh', 'G-other', 'gemini-hook']);

    // 검사 글로 시작한 새 대화인지: 표시 없음 · 압축 뒤 이어진 대화 · 못 읽음은 막는다
    const okCur = fake('gemini', 'neon', 'xhigh', 'G-other');
    const noMark = decideTool(geminiRun(cmd), {...base, readCurrent: okCur, readFirst: () => ({text: '앞 대화에서 이어서 검사해 줘', compacted: false})});
    assert.equal(noMark.action, 'deny');
    assert.match(noMark.message, /새 대화가 아닙니다/);
    assert.match(noMark.message, /Gemini 4 Neon \(XHigh\)/);
    assert.match(noMark.message, new RegExp(NEW_CHAT_MARKER));
    const compact = decideTool(geminiRun(cmd), {...base, readCurrent: okCur, readFirst: () => ({text: NEW_CHAT_MARKER, compacted: true})});
    assert.equal(compact.action, 'deny');
    assert.match(compact.message, /새 대화가 아닙니다/);
    const unread = decideTool(geminiRun(cmd), {...base, readCurrent: okCur, readFirst: () => null});
    assert.equal(unread.action, 'deny');
    assert.match(unread.message, /새 대화가 아닙니다/);
    const thrown = decideTool(geminiRun(cmd), {...base, readCurrent: okCur, readFirst: () => { throw new Error('읽기 고장'); }});
    assert.equal(thrown.action, 'deny', '첫 글을 읽다 고장 나도 도장은 안 찍는다');
    assert.equal(decideTool(geminiRun(cmd), {...base, readCurrent: okCur}).action, 'stamp');

    const missingSlip = decideTool(claudeBash('node scripts/route-slip.mjs stamp 없는-길-안내 --role=review'), {...base, readCurrent: fake('claude', 'opus', 'xhigh')});
    assert.equal(missingSlip.action, 'pass', '길 안내 파일이 없으면 명령이 알아서 실패한다');
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('decideTool: stamp --role=implement는 구현 기준 모델에서만', () => {
  const dir = makeProject();
  try {
    const slip = makeSlip(dir, 'zz-impl');
    writeStamp(slip.abs, stampOf('design', 'ready', 'D-1'));
    const base = {projectDir: dir, tiers, now: NOW};
    const cmd = `node scripts/route-slip.mjs stamp ${slip.rel} --role=implement`;
    const low = decideTool(geminiRun(cmd), {...base, readCurrent: fake('gemini', 'hydrogen', 'medium', 'H-1')});
    assert.equal(low.action, 'deny');
    assert.match(low.message, /이건 구현이에요\./);
    const ok = decideTool(geminiRun(cmd), {...base, readCurrent: fake('gemini', 'hydrogen', 'high', 'H-1')});
    assert.equal(ok.action, 'stamp');
    assert.equal(ok.stamp.role, 'implement');
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('decideTool: 구현 보조(Agent)는 길 안내가 있을 때만 막거나 도장을 찍는다', () => {
  const dir = makeProject();
  try {
    const slip = makeSlip(dir, 'zz-agent');
    const base = {projectDir: dir, tiers, now: NOW, readCurrent: () => { throw new Error('Agent는 대화 기록을 읽지 않는다'); }};
    const agent = (a) => parseHookInput(JSON.stringify({session_id: 'S-main', tool_name: 'Agent', tool_input: a}));
    const withSlip = `길 안내 한 장: ${slip.rel}\n구현해 줘`;

    const noDesign = decideTool(agent({subagent_type: 'sonnet-worker', effort: 'high', prompt: withSlip}), base);
    assert.equal(noDesign.action, 'deny');
    assert.match(noDesign.message, /설계 완료 도장이 없는/);

    writeStamp(slip.abs, stampOf('design', 'ready', 'D-1'));
    const noEffort = decideTool(agent({subagent_type: 'sonnet-worker', prompt: withSlip}), base);
    assert.equal(noEffort.action, 'deny');
    assert.match(noEffort.message, /안 적음/);
    const lowEffort = decideTool(agent({subagent_type: 'sonnet-worker', effort: 'medium', prompt: withSlip}), base);
    assert.equal(lowEffort.action, 'deny');
    assert.match(lowEffort.message, /medium/);

    const ok = decideTool(agent({subagent_type: 'sonnet-worker', effort: 'high', prompt: withSlip}), base);
    assert.equal(ok.action, 'stamp');
    assert.deepEqual([ok.stamp.role, ok.stamp.app, ok.stamp.family, ok.stamp.effort, ok.stamp.model, ok.stamp.session, ok.stamp.via], ['implement', 'claude', 'sonnet', 'high', 'sonnet-worker', 'S-main', 'claude-agent']);

    const haiku = decideTool(agent({model: 'haiku', effort: 'high', prompt: withSlip}), base);
    assert.equal(haiku.action, 'deny');
    assert.match(haiku.message, /Haiku/);

    assert.equal(decideTool(agent({subagent_type: 'sonnet-worker', effort: 'high', prompt: '조사만 해 줘'}), base).action, 'pass');
    assert.equal(decideTool(agent({subagent_type: 'opus-expert', prompt: withSlip}), base).action, 'pass');
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('buildGuide: 읽지 못했을 때·모델이 틀릴 때·강도만 모자랄 때', () => {
  const unread = buildGuide({role: 'review', current: null, tiers, check: meetsTier(tiers, 'review', null), app: 'gemini', transcriptPath: 'C:/x/transcript.jsonl'});
  assert.match(unread, /이건 검사예요\. 지금은 모델·강도를 읽지 못함이에요\./);
  assert.match(unread, /C:\/x\/transcript\.jsonl/);
  assert.match(unread, /도장을 찍지 않고 멈춥니다/);
  const cur = {app: 'gemini', family: 'hydrogen', effort: 'high'};
  const wrong = buildGuide({role: 'review', current: cur, tiers, check: meetsTier(tiers, 'review', cur), app: 'gemini', pasteText: '붙일 글 본문'});
  assert.match(wrong, /모델을 Neon\(으\)로 바꾸고 새 대화를 열어 주세요/);
  assert.match(wrong, /새 대화에 그대로 붙여 넣을 글:\n붙일 글 본문/);
  const lowCur = {app: 'claude', family: 'opus', effort: 'high'};
  const low = buildGuide({role: 'design', current: lowCur, tiers, check: meetsTier(tiers, 'design', lowCur), app: 'claude'});
  assert.match(low, /강도를 올려 주세요 — .*Effort/);
  assert.match(low, /같은 일을 다시 시키면 됩니다/);
});

test('runHook: 막기·통과·도장 쓰기', async () => {
  const dir = makeProject();
  try {
    const slip = makeSlip(dir, 'zz-run');
    const claudeRaw = (command) => JSON.stringify({session_id: 'S-now', transcript_path: 'x.jsonl', hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: {command}});
    const geminiRaw = (command) => JSON.stringify({hookEventName: 'PreToolUse', conversationId: 'G-now', transcriptPath: 'g.jsonl', toolCall: {name: 'run_command', args: {CommandLine: command}}});
    const ready = `node scripts/route-slip.mjs ready ${slip.rel}`;

    const c = await runHook(claudeRaw(ready), {projectDir: dir, now: NOW, readCurrent: fake('claude', 'opus', 'high')});
    assert.equal(c.code, 2);
    assert.ok(c.stderr.length > 0);
    assert.equal(c.stdout, '');
    const g = await runHook(geminiRaw(ready), {projectDir: dir, now: NOW, readCurrent: fake('gemini', 'neon', 'high')});
    assert.equal(g.code, 0);
    assert.equal(g.stderr, '');
    const gj = JSON.parse(g.stdout);
    assert.equal(gj.decision, 'deny');
    assert.ok(gj.reason.length > 0);

    for (const r of [await runHook(claudeRaw('git status'), {projectDir: dir, readCurrent: fake('claude', 'opus', 'xhigh')}), await runHook(geminiRaw('git status'), {projectDir: dir, readCurrent: fake('gemini', 'neon', 'xhigh')})]) {
      assert.deepEqual(r, {stdout: '', stderr: '', code: 0}, '통과할 때는 아무것도 출력하지 않는다(allow도 내지 않는다)');
    }

    assert.equal(existsSync(stampsPathOf(slip.abs)), false);
    const st = await runHook(claudeRaw(ready), {projectDir: dir, now: NOW, readCurrent: fake('claude', 'opus', 'xhigh')});
    assert.deepEqual(st, {stdout: '', stderr: '', code: 0});
    assert.ok(existsSync(stampsPathOf(slip.abs)), '도장 파일이 생겼다');
    const doc = readStamps(slip.abs);
    assert.equal(slipStatus(doc), 'ready');
    assert.equal(doc.stamps[0].at, NOW);

    for (const board of [false, true]) {
      const bad = await runHook('{깨진 JSON', {projectDir: dir, board, agy: board});
      assert.equal(bad.code, 0);
      assert.equal(bad.stderr, '');
    }
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('runHook: 안내판은 바뀌었을 때만 띄운다', async () => {
  const dir = makeProject();
  const art = mkdtempSync(join(tmpdir(), 'mg-art-'));
  const sid = `mg-test-${process.pid}-${Date.now()}`;
  const tmpState = join(tmpdir(), `ihm-model-board-${sid}.json`);
  try {
    const slip = makeSlip(dir, 'zz-board', {title: '안내판 시험'});
    writeStamp(slip.abs, stampOf('design', 'ready', 'D-1'));
    const claudeRaw = JSON.stringify({session_id: sid, transcript_path: 'x.jsonl', hook_event_name: 'UserPromptSubmit', prompt: '안녕'});
    const opts = {projectDir: dir, board: true, readCurrent: fake('claude', 'opus', 'xhigh')};
    const first = await runHook(claudeRaw, opts);
    assert.equal(first.code, 0);
    const out = JSON.parse(first.stdout);
    assert.match(out.systemMessage, /지금 모델·강도: 클로드 opus · 엑스트라 높음/);
    assert.match(out.systemMessage, /구현 기다림 · 안내판 시험/);
    assert.equal(out.hookSpecificOutput.hookEventName, 'UserPromptSubmit');
    assert.ok(out.hookSpecificOutput.additionalContext.startsWith('[안내판 — 대표님 화면'), 'AI에게 옮겨 보여 주라는 글이 맨 앞');
    assert.ok(out.hookSpecificOutput.additionalContext.endsWith(out.systemMessage), '안내판 본문은 그대로');
    const second = await runHook(claudeRaw, opts);
    assert.deepEqual(second, {stdout: '', stderr: '', code: 0}, '같은 상태면 두 번째는 안 띄운다');
    const changed = await runHook(claudeRaw, {...opts, readCurrent: fake('claude', 'opus', 'high')});
    assert.match(JSON.parse(changed.stdout).systemMessage, /엑스트라 높음|높음/);

    const gemRaw = (n) => JSON.stringify({hookEventName: 'PreInvocation', conversationId: 'G-now', transcriptPath: 'g.jsonl', artifactDirectoryPath: art, invocationNum: n});
    const gopts = {projectDir: dir, board: true, readCurrent: fake('gemini', 'neon', 'xhigh', 'G-now')};
    const later = await runHook(gemRaw(2), gopts);
    assert.equal(later.stdout, '{}');
    assert.equal(existsSync(join(art, 'scratch', '.model-board.json')), false, '두 번째 이후 호출은 서명을 건드리지 않는다');
    const g1 = await runHook(gemRaw(0), gopts);
    const gj = JSON.parse(g1.stdout);
    assert.deepEqual(Object.keys(gj), ['injectSteps'], '제미나이 출력은 엄격 검사라 injectSteps 하나뿐이어야 한다');
    const sm = gj.injectSteps[0].systemMessage;
    assert.deepEqual(Object.keys(sm), ['systemMessage'], 'metadata가 있으면 주입이 통째로 무시된다');
    assert.ok(sm.systemMessage.startsWith('[안내판 — 대표님 화면'));
    assert.ok(sm.systemMessage.startsWith(BOARD_RELAY_AGY));
    assert.match(sm.systemMessage, /제미나이 neon/);
    assert.ok(existsSync(join(art, 'scratch', '.model-board.json')));
    const g2 = await runHook(gemRaw(0), gopts);
    assert.equal(g2.stdout, '{}', '같은 상태면 제미나이도 빈 객체');
  } finally {
    rmSync(dir, {recursive: true, force: true});
    rmSync(art, {recursive: true, force: true});
    rmSync(tmpState, {force: true});
  }
});

test('NEW_CHAT_MARKER는 검사 글(buildHandoffText review)에 들어 있다', () => {
  const text = buildHandoffText({slipRel: `${SLIP_DIR}/zz.md`, to: 'review', tokens: 'both', app: 'gemini', tiers});
  assert.ok(text.includes(NEW_CHAT_MARKER));
  assert.ok(text.split('\n')[0].includes(NEW_CHAT_MARKER), '첫 줄에 있다');
});

test('buildBoard·boardSignature', () => {
  const current = {app: 'gemini', family: 'neon', effort: 'xhigh'};
  const slips = [
    {name: '2026-12-10-a.md', title: '먼저 구현한 일', status: 'implemented'},
    {name: '2026-12-11-b.md', title: '나중 구현한 일', status: 'implemented'},
    {name: '2026-12-11-c.md', title: '막 설계한 일', status: 'ready'},
    {name: '2026-12-09-d.md', title: '검사 끝난 일', status: 'reviewed'},
    {name: '2026-12-08-e.md', title: '닫힌 일', status: 'closed'},
  ];
  const text = buildBoard({current, slips, tiers});
  assert.match(text, /^지금 모델·강도: 제미나이 neon · 엑스트라 높음/);
  assert.match(text, /검사 기다림 · 먼저 구현한 일/);
  assert.match(text, /구현 기다림 · 막 설계한 일/);
  assert.match(text, /마감 기다림 · 검사 끝난 일 \(node scripts\/route-slip\.mjs done 2026-12-09-d\.md\)/);
  assert.ok(!text.includes('닫힌 일'));
  assert.match(text, /검사는 새 대화에서 합니다\. 고를 모델: 제미나이 Gemini 4 Neon \(XHigh\)/);
  assert.match(text, /새 대화에 그대로 붙여 넣을 글:/);
  assert.match(text, /stamp knowledge\/handoff\/route-slips\/2026-12-10-a\.md --role=review/);
  assert.ok(!text.includes('route-slips/2026-12-11-b.md --role=review'), '가장 오래된 하나만 붙여 넣을 글을 만든다');
  assert.equal(buildBoard({current, slips: [], tiers}), '지금 모델·강도: 제미나이 neon · 엑스트라 높음');
  assert.equal(buildBoard({current: null, slips: [{name: 'x.md', title: 't', status: 'closed'}], tiers}), '지금 모델·강도: 아직 모름(첫 답 뒤에 보입니다)');
  assert.equal(boardSignature({current, slips: slips.slice(0, 2)}), 'gemini·neon·xhigh|2026-12-10-a.md:implemented|2026-12-11-b.md:implemented');
  assert.notEqual(boardSignature({current, slips}), boardSignature({current: {...current, effort: 'high'}, slips}));
});

test('실제 길 안내 폴더를 listSlips로 읽어도 안내판이 깨지지 않는다', () => {
  const text = buildBoard({current: null, slips: listSlips(repoDir), tiers});
  assert.match(text, /^지금 모델·강도: /);
});

// ───────── 하던 일 쪽지(묶음 5) ─────────

const noteFields = (session, extra = {}) => ({ai: 'gemini', model: 'gemini-4-hydrogen-medium', pc: 'OTHERPC', at: new Date('2026-12-11T13:10:00.000Z'), reason: 'ERROR', reasonDetail: '스트림 끊김', session, transcriptPath: '/g.jsonl', lastRequest: '요청', lastAnswer: '답', changedFiles: [], unsaved: [], unpushed: [], timers: [], slips: [], ...extra});

test('buildBoard·boardSignature: 열린 쪽지는 `넘겨받을 일 ·` 줄로 뜨고 서명이 쪽지 상태로 바뀐다', () => {
  const current = {app: 'claude', family: 'opus', effort: 'xhigh'};
  const notes = [
    {name: '2026-12-11-2210-OTHERPC-gemini.md', rel: 'knowledge/handoff/work-notes/2026-12-11-2210-OTHERPC-gemini.md', pc: 'OTHERPC', ai: 'gemini', at: '2026-12-11 22:10', reason: 'ERROR', mustStayOnPc: true, status: '열림'},
    {name: '2026-12-11-2300-OTHERPC-claude.md', rel: 'knowledge/handoff/work-notes/2026-12-11-2300-OTHERPC-claude.md', pc: 'OTHERPC', ai: 'claude', at: '2026-12-11 23:00', reason: 'rate_limit', mustStayOnPc: false, status: '열림'},
  ];
  const text = buildBoard({current, slips: [], tiers, notes});
  const lines = text.split('\n');
  assert.match(lines[0], /^지금 모델·강도: /);
  assert.equal(lines[1], '넘겨받을 일 · OTHERPC 제미나이 2026-12-11 22:10 멈춤(ERROR) · 쪽지 knowledge/handoff/work-notes/2026-12-11-2210-OTHERPC-gemini.md · 이 PC에서 이어야 함 (닫기: npm run note -- done 2026-12-11-2210-OTHERPC-gemini.md --evidence="...")');
  assert.equal(lines[2], '넘겨받을 일 · OTHERPC 클로드 2026-12-11 23:00 멈춤(rate_limit) · 쪽지 knowledge/handoff/work-notes/2026-12-11-2300-OTHERPC-claude.md (닫기: npm run note -- done 2026-12-11-2300-OTHERPC-claude.md --evidence="...")');
  assert.ok(!lines[2].includes('이 PC에서 이어야 함'));
  assert.equal(buildBoard({current, slips: [], tiers, notes: []}), '지금 모델·강도: 클로드 opus · 엑스트라 높음', '쪽지가 없으면 지금처럼 한 줄');
  // 쪽지와 길 안내가 같이 있어도 둘 다 보인다
  const both = buildBoard({current, slips: [{name: 'a.md', title: '일', status: 'implemented'}], tiers, notes: notes.slice(0, 1)});
  assert.match(both, /넘겨받을 일 · OTHERPC/);
  assert.match(both, /검사 기다림 · 일/);
  const sig = boardSignature({current, slips: [], notes});
  assert.equal(sig, 'claude·opus·xhigh|note:2026-12-11-2210-OTHERPC-gemini.md:열림|note:2026-12-11-2300-OTHERPC-claude.md:열림');
  assert.notEqual(sig, boardSignature({current, slips: [], notes: notes.slice(0, 1)}));
  assert.equal(boardSignature({current, slips: []}), 'claude·opus·xhigh');
});

test('runHook 안내판: 열린 쪽지가 뜨고, 같은 대화 번호로 새 요청이 오면 그 쪽지가 닫혀 줄이 사라진다(클로드·제미나이)', async () => {
  const dir = makeProject();
  const art = mkdtempSync(join(tmpdir(), 'mg-art-'));
  const uid = `${process.pid}-${Date.now()}`;
  const states = [];
  const stateOf = (sid) => { const p = join(tmpdir(), `ihm-model-board-${sid}.json`); states.push(p); return p; };
  try {
    const stopped = writeNote(dir, noteFields(`stopped-${uid}`, {unsaved: ['a.txt']}));
    assert.equal(openNotes(dir).length, 1);
    const pushes = [];
    const notePush = (projectDir, rel) => pushes.push([projectDir, rel]);
    const opts = {projectDir: dir, board: true, readCurrent: fake('claude', 'opus', 'xhigh'), notePush};

    // 다른 대화가 요청을 받으면 쪽지 줄이 뜬다
    const otherSid = `other-${uid}`;
    stateOf(otherSid);
    const raw = (sid) => JSON.stringify({session_id: sid, transcript_path: 'x.jsonl', hook_event_name: 'UserPromptSubmit', prompt: '안녕'});
    const first = await runHook(raw(otherSid), opts);
    const msg = JSON.parse(first.stdout).systemMessage;
    assert.match(msg, /^지금 모델·강도: 클로드 opus · 엑스트라 높음\n넘겨받을 일 · OTHERPC 제미나이 2026-12-11 22:10 멈춤\(ERROR\) · 쪽지 knowledge\/handoff\/work-notes\/.+-OTHERPC-gemini\.md · 이 PC에서 이어야 함 \(닫기: npm run note -- done /);
    assert.deepEqual(pushes, [], '다른 대화라서 닫지 않는다');
    assert.equal(openNotes(dir).length, 1);
    assert.deepEqual(await runHook(raw(otherSid), opts), {stdout: '', stderr: '', code: 0}, '같은 상태면 다시 안 띄운다');

    // 쪽지를 만든 그 대화가 다시 요청을 받으면 저절로 닫히고 줄이 없다
    const sameSid = `stopped-${uid}`;
    stateOf(sameSid);
    const resumed = await runHook(raw(sameSid), opts);
    assert.equal(openNotes(dir).length, 0);
    assert.match(readFileSync(join(dir, stopped.rel), 'utf8'), /- 상태: 닫힘 · .* · \`같은 대화가 다시 이어짐\`/);
    assert.ok(!JSON.parse(resumed.stdout).systemMessage.includes('넘겨받을 일'));
    assert.deepEqual(pushes, [[dir, stopped.rel]], '닫힌 쪽지를 뒤에서 올리는 자식 프로세스를 띄운다');
    // 닫힌 뒤 다른 대화의 안내판 서명이 바뀌어 다시 뜬다(줄이 사라진 판)
    const afterClose = await runHook(raw(otherSid), opts);
    assert.ok(!JSON.parse(afterClose.stdout).systemMessage.includes('넘겨받을 일'));

    // 제미나이: 첫 호출(invocationNum 0)에서만 닫는다
    const gStopped = writeNote(dir, noteFields(`g-conv-${uid}`, {ai: 'claude', pc: 'OTHERPC', at: new Date('2026-12-11T14:00:00.000Z')}));
    const gem = (n, id) => JSON.stringify({hookEventName: 'PreInvocation', conversationId: id, transcriptPath: 'g.jsonl', artifactDirectoryPath: art, invocationNum: n});
    const gopts = {...opts, readCurrent: fake('gemini', 'neon', 'xhigh', `g-conv-${uid}`)};
    await runHook(gem(3, `g-conv-${uid}`), gopts);
    assert.equal(openNotes(dir).length, 1, 'invocationNum이 0이 아니면 안내판 갈래를 타지 않는다');
    const g = await runHook(gem(0, `g-conv-${uid}`), gopts);
    assert.equal(openNotes(dir).length, 0);
    assert.deepEqual(Object.keys(JSON.parse(g.stdout)), ['injectSteps'], '출력 모양은 그대로');
    assert.deepEqual(pushes.at(-1), [dir, gStopped.rel]);
    assert.equal(listNotes(dir).length, 2);

    // 쪽지 읽기가 깨져도 안내판은 막히지 않는다
    writeFileSync(join(dir, NOTE_DIR, '깨진.md'), Buffer.from([0xff, 0xfe, 0x00]));
    const broken = await runHook(raw(`broken-${uid}`), opts);
    stateOf(`broken-${uid}`);
    assert.equal(broken.code, 0);
    assert.match(JSON.parse(broken.stdout).systemMessage, /^지금 모델·강도: /);
  } finally {
    rmSync(dir, {recursive: true, force: true});
    rmSync(art, {recursive: true, force: true});
    for (const p of states) rmSync(p, {force: true});
  }
});

test('defaultReadCurrent는 내보내져 시험에서 쓸 수 있고, 기록이 없으면 null', () => {
  assert.equal(typeof defaultReadCurrent, 'function');
  assert.equal(defaultReadCurrent({agy: false, transcriptPath: null}), null);
  assert.equal(defaultReadCurrent({agy: true, transcriptPath: null, conversationId: null}), null);
});
