// 모델·강도 문지기 훅 시험 (2026-12-11 논의 2026-12-11-plan-ai-parity-takeover 묶음 8-4·8-5).
// 대화 기록은 읽지 않는다: readCurrent를 가짜 함수로 바꿔 끼우고, 길 안내·도장은 임시 폴더에 둔다.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {BOARD_RELAY_AGY, COMMIT_NOTE_MAX_AGE_MS, COMMIT_NOTE_NAME, CONTEXT_NEW_CHAT_TOKENS, IMPL_CHAT_MARKER, NEW_CHAT_MARKER, boardSignature, buildBoard, buildGuide, contextLine, readClaudeContextTokens, commitModelNotePath, decideTool, defaultReadCurrent, diagnoseUnread, findRouteCommand, findSlipInText, isFreshCommitNote, isGitCommitCommand, parseHookInput, pickCommitNoteForMessage, readActorModel, readCommitModelNote, readWithRetry, reviewSlipOfFile, runHook, writeCommitModelNote} from '../model-gate.mjs';
import {loadTiers, meetsTier} from '../model-stamp.mjs';
import {SECTION_TITLES, SLIP_DIR, buildHandoffText, closeSlip, listSlips, readStamps, recordReview, slipStatus, stampsPathOf, writeStamp} from '../route-slip.mjs';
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

test('runHook 안내판: 요청마다 훅이 돌았다는 흔적(tmp/ai-hook-seen.json)을 남기고, 흔적 쓰기가 던져도 안내판 출력은 그대로다(묶음 6)', async () => {
  const dir = makeProject();
  const art = mkdtempSync(join(tmpdir(), 'mg-art-'));
  const uid = `${process.pid}-${Date.now()}`;
  const states = [join(tmpdir(), `ihm-model-board-seen-c-${uid}.json`), join(tmpdir(), `ihm-model-board-seen-g-${uid}.json`), join(tmpdir(), `ihm-model-board-seen-x-${uid}.json`)];
  const seenPath = join(dir, 'tmp', 'ai-hook-seen.json');
  const prevNoSync = process.env.BRIEFING_NO_SYNC;
  delete process.env.BRIEFING_NO_SYNC; // 다른 시험이 켜 둔 값이 이 시험의 흔적 쓰기를 막지 않게(임시 폴더에만 쓴다)
  try {
    const claudeRaw = JSON.stringify({session_id: `seen-c-${uid}`, transcript_path: 'x.jsonl', hook_event_name: 'UserPromptSubmit', prompt: '안녕'});
    const c = await runHook(claudeRaw, {projectDir: dir, board: true, readCurrent: fake('claude', 'opus', 'xhigh', `seen-c-${uid}`), now: NOW});
    assert.equal(c.code, 0);
    assert.ok(JSON.parse(c.stdout).systemMessage, '안내판은 그대로 뜬다');
    const gemRaw = (n) => JSON.stringify({hookEventName: 'PreInvocation', conversationId: `seen-g-${uid}`, transcriptPath: 'g.jsonl', artifactDirectoryPath: art, invocationNum: n});
    await runHook(gemRaw(2), {projectDir: dir, board: true, readCurrent: fake('gemini', 'neon', 'xhigh', `seen-g-${uid}`), now: NOW});
    let seen = JSON.parse(readFileSync(seenPath, 'utf8'));
    assert.equal(seen.gemini, undefined, '제미나이 두 번째 이후 호출(invocationNum≠0)은 흔적도 안 남긴다');
    await runHook(gemRaw(0), {projectDir: dir, board: true, readCurrent: fake('gemini', 'neon', 'xhigh', `seen-g-${uid}`), now: NOW});
    seen = JSON.parse(readFileSync(seenPath, 'utf8'));
    assert.deepEqual(seen.claude.sessions, [`seen-c-${uid}`]);
    assert.deepEqual(seen.gemini.sessions, [`seen-g-${uid}`]);
    assert.equal(seen.claude.at, NOW instanceof Date ? NOW.toISOString() : new Date(NOW).toISOString());

    // 서명이 같아 일찍 돌아가는 경우에도 흔적은 남는다(같은 대화 두 번째 요청)
    rmSync(seenPath);
    await runHook(claudeRaw, {projectDir: dir, board: true, readCurrent: fake('claude', 'opus', 'xhigh', `seen-c-${uid}`), now: NOW});
    assert.deepEqual(JSON.parse(readFileSync(seenPath, 'utf8')).claude.sessions, [`seen-c-${uid}`]);

    // 흔적 쓰기가 던져도 안내판은 그대로
    const raw3 = JSON.stringify({session_id: `seen-x-${uid}`, transcript_path: 'x.jsonl', hook_event_name: 'UserPromptSubmit', prompt: '안녕'});
    const boom = await runHook(raw3, {projectDir: dir, board: true, readCurrent: fake('claude', 'opus', 'xhigh', `seen-x-${uid}`), now: NOW, recordSeen: () => { throw new Error('디스크 가득'); }});
    assert.equal(boom.code, 0);
    assert.match(JSON.parse(boom.stdout).systemMessage, /지금 모델·강도: 클로드 opus/);
  } finally {
    if (prevNoSync === undefined) delete process.env.BRIEFING_NO_SYNC; else process.env.BRIEFING_NO_SYNC = prevNoSync;
    rmSync(dir, {recursive: true, force: true});
    rmSync(art, {recursive: true, force: true});
    for (const p of states) rmSync(p, {force: true});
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
  // 12/14 묶음 2-1: 검사는 메인이 뒤에서 띄우므로 안내판에 붙여 넣을 긴 글을 싣지 않는다
  assert.match(text, /검사는 메인 AI가 뒤에서 띄웁니다\(대표님 붙여 넣기 없음\): npm run review-run -- knowledge\/handoff\/route-slips\/2026-12-10-a\.md/);
  assert.match(text, /띄우기가 안 될 때만 새 대화에 붙여 넣을 글: npm run route -- handoff knowledge\/handoff\/route-slips\/2026-12-10-a\.md --to=review/);
  assert.ok(!text.includes('새 대화에 그대로 붙여 넣을 글'), '긴 붙여 넣기 글은 안내판에 없다');
  assert.ok(!text.includes('route-slips/2026-12-11-b.md'), '가장 오래된 하나만 띄우기 줄을 만든다');
  assert.equal(buildBoard({current, slips: [], tiers}), '지금 모델·강도: 제미나이 neon · 엑스트라 높음');
  assert.equal(buildBoard({current: null, slips: [{name: 'x.md', title: 't', status: 'closed'}], tiers}), '지금 모델·강도: 아직 모름(첫 답 뒤에 보입니다)');
  assert.equal(boardSignature({current, slips: slips.slice(0, 2)}), 'gemini·neon·xhigh|2026-12-10-a.md:implemented|2026-12-11-b.md:implemented');
  assert.notEqual(boardSignature({current, slips}), boardSignature({current: {...current, effort: 'high'}, slips}));
});

// 토큰 절약 묶음 1(12/17): 대화가 20만 토큰을 넘으면 안내판이 새 대화를 권한다. 20만 미만이면 지금과 글자 하나까지 같다.
test('안내판 대화 크기 줄·서명 띠', () => {
  const current = {app: 'claude', family: 'opus', effort: 'xhigh'};
  const base = buildBoard({current, slips: [], tiers});
  assert.equal(CONTEXT_NEW_CHAT_TOKENS, 200000);
  for (const t of [null, undefined, NaN, 0, 199999]) {
    assert.equal(contextLine(t), null);
    assert.equal(buildBoard({current, slips: [], tiers, contextTokens: t}), base);
    assert.equal(boardSignature({current, slips: [], contextTokens: t}), boardSignature({current, slips: []}));
  }
  const over = buildBoard({current, slips: [], tiers, contextTokens: 210000});
  assert.match(over, /^지금 모델·강도: [^\n]+\n대화 크기 약 21만 토큰 · 20만을 넘었습니다\. 지금 일을 마무리하면 새 대화를 열어 주세요/);
  assert.equal(boardSignature({current, slips: [], contextTokens: 210000}), 'claude·opus·xhigh|ctx:2');
  assert.equal(boardSignature({current, slips: [], contextTokens: 310000}), 'claude·opus·xhigh|ctx:3');
});

test('readClaudeContextTokens: 마지막 메인 답의 크기만 읽고 곁가지·깨진 줄은 건너뛴다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ctx-tokens-'));
  try {
    const file = join(dir, 't.jsonl');
    const usage = (a, b, c) => ({input_tokens: a, cache_creation_input_tokens: b, cache_read_input_tokens: c, output_tokens: 9});
    writeFileSync(file, [
      JSON.stringify({type: 'assistant', message: {usage: usage(1, 2, 3)}}),
      JSON.stringify({type: 'assistant', message: {usage: usage(10, 1000, 200000)}}),
      JSON.stringify({type: 'assistant', isSidechain: true, message: {usage: usage(5, 5, 5)}}),
      '{깨진 줄',
      JSON.stringify({type: 'user', message: {content: '다음 요청'}}),
      '',
    ].join('\n'), 'utf8');
    assert.equal(readClaudeContextTokens(file), 201010);
    // 오류·한도 때 붙는 <synthetic> 답 줄(토큰 전부 0)은 건너뛰고 직전 실제 답 크기를 읽는다
    writeFileSync(file, [
      JSON.stringify({type: 'assistant', message: {model: 'claude-opus-5-5', usage: usage(1, 2000, 240000)}}),
      JSON.stringify({type: 'assistant', isApiErrorMessage: true, message: {model: '<synthetic>', usage: usage(0, 0, 0)}}),
      '',
    ].join('\n'), 'utf8');
    assert.equal(readClaudeContextTokens(file), 242001);
    writeFileSync(file, JSON.stringify({type: 'user', message: {content: 'x'}}) + '\n', 'utf8');
    assert.equal(readClaudeContextTokens(file), null);
    assert.equal(readClaudeContextTokens(join(dir, '없음.jsonl')), null);
    assert.equal(readClaudeContextTokens(null), null);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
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

// ---- 2026-12-11 묶음 2-5: 커밋 직전 실제 모델 쪽지, 새 대화 첫 도장 막힘(bug-20261211-9) ----------------------------

const claudeAssistantLine = (model, effort = 'high', extra = {}) => JSON.stringify({type: 'assistant', sessionId: 'S-x', timestamp: '2026-12-11T10:00:00.000Z', effort, message: {model, role: 'assistant', content: []}, ...extra});
const geminiPlannerLine = (model) => JSON.stringify({step_index: 3, source: 'MODEL', type: 'PLANNER_RESPONSE', status: 'DONE', model, content: '답'});
const userLine = JSON.stringify({type: 'user', message: {role: 'user', content: '안녕'}});
function tmp(prefix = 'mg-note-') { return mkdtempSync(join(tmpdir(), prefix)); }
async function withEnvVarAsync(name, value, fn) {
  const old = process.env[name];
  process.env[name] = value;
  try { return await fn(); } finally { if (old === undefined) delete process.env[name]; else process.env[name] = old; }
}

test('isGitCommitCommand: git commit은 걸리고 commit-tree·log --grep=commit·status는 안 걸린다', () => {
  for (const yes of [
    'git commit -m "x"', 'git -c a=b commit -m x', 'git add x && git commit -F -', 'cd a; git commit --amend', 'git -C sub commit -m x',
    "cd /c/p && git add a b && git commit -q -F - <<'EOF'\n기능 git commit 설명\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\nEOF\ngit push",
    'git add a; if ($?) { git commit -m "x" }', 'GIT_EDITOR=true git commit --amend',
  ]) assert.equal(isGitCommitCommand(yes), true, yes);
  for (const no of [
    'git commit-tree abc', 'git log --grep=commit', 'git status', 'echo commit', 'git add commit.txt', '', null,
    // 12/11 구현 중 실제로 쪽지를 잘못 쓴 모양: 붙여 넣는 글 본문·따옴표 안의 글자
    "cat > note.md <<'EOF'\n그다음 git commit -m 으로 담는다\nEOF", 'echo "git commit -m x"', 'grep -n "git commit" scripts/a.mjs',
    "node -e \"console.log('git commit')\"",
  ]) assert.equal(isGitCommitCommand(no), false, String(no));
});

test('runHook: 커밋 명령이면 실제 모델을 쪽지에 적고, 아니면 안 쓰며, 원래 판단(통과·막기)은 그대로다', async () => {
  const dir = makeProject();
  const note = join(dir, 'note.json');
  const stampName = ['a', 'stamps', 'json'].join('.'); // 도장 파일 이름을 글자 그대로 적지 않으려고 이어 붙인다
  try {
    await withEnvVarAsync('AI_COMMIT_MODEL_PATH', note, async () => {
      const claudeRaw = (command) => JSON.stringify({session_id: 'S-now', transcript_path: 'x.jsonl', hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: {command}});
      const geminiRaw = (command) => JSON.stringify({hookEventName: 'PreToolUse', conversationId: 'G-now', transcriptPath: 'g.jsonl', toolCall: {name: 'run_command', args: {CommandLine: command}}});
      const opts = {projectDir: dir, now: NOW, readCurrent: fake('claude', 'opus', 'xhigh'), readActor: fake('claude', 'sonnet', 'high', 'S-now')};
      for (const command of ['git commit -m "시험"', 'git -c a=b commit -m x', 'git add x && git commit -F -']) {
        rmSync(note, {force: true});
        const r = await runHook(claudeRaw(command), opts);
        assert.deepEqual(r, {stdout: '', stderr: '', code: 0}, command);
        const n = JSON.parse(readFileSync(note, 'utf8'));
        assert.deepEqual([n.app, n.family, n.effort, n.via, n.session, n.at, n.subagent], ['claude', 'sonnet', 'high', 'claude-hook', 'S-now', NOW, null], command);
        assert.equal(typeof n.pc, 'string');
      }
      for (const command of ['git commit-tree abc', 'git log --grep=commit', 'git status']) {
        rmSync(note, {force: true});
        await runHook(claudeRaw(command), opts);
        assert.equal(existsSync(note), false, command);
      }
      // 제미나이 입력: 제미나이 모델이 적힌다
      rmSync(note, {force: true});
      const g = await runHook(geminiRaw('git commit -m "시험"'), {...opts, readActor: fake('gemini', 'hydrogen', 'high', 'G-now')});
      assert.deepEqual(g, {stdout: '', stderr: '', code: 0});
      const gn = JSON.parse(readFileSync(note, 'utf8'));
      assert.deepEqual([gn.app, gn.family, gn.effort, gn.via], ['gemini', 'hydrogen', 'high', 'gemini-hook']);
      // 쪽지를 써도 막을 것은 그대로 막는다
      rmSync(note, {force: true});
      const denied = await runHook(claudeRaw(`echo x > ${stampName}; git commit -m x`), opts);
      assert.equal(denied.code, 2);
      assert.match(denied.stderr, /문지기 장치만 씁니다/);
      assert.equal(existsSync(note), true, '막혀도 쪽지는 적힌다');
      // 모델을 못 읽으면 unknown으로 적어 앞 쪽지가 거짓 판정을 못 하게 한다
      await runHook(claudeRaw('git commit -m x'), {...opts, readActor: () => null});
      const unknown = JSON.parse(readFileSync(note, 'utf8'));
      assert.deepEqual([unknown.family, unknown.effort, unknown.raw], ['unknown', null, null]);
      assert.ok(unknown.readFailure);
      // 읽기 함수가 던져도 훅은 통과한다
      const boom = await runHook(claudeRaw('git commit -m x'), {...opts, readActor: () => { throw new Error('고장'); }});
      assert.deepEqual(boom, {stdout: '', stderr: '', code: 0});
      assert.match(JSON.parse(readFileSync(note, 'utf8')).readFailure, /고장/);
    });
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('readActorModel: 클로드 보조 에이전트 안이면 보조 기록의 모델, 보조 기록이 없으면 meta 파일, 메인·제미나이는 각자 기록', () => {
  const base = tmp();
  try {
    const main = join(base, 'S-main.jsonl');
    writeFileSync(main, `${userLine}\n${claudeAssistantLine('claude-opus-5-5', 'xhigh')}\n`);
    const subDir = join(base, 'S-main', 'subagents');
    mkdirSync(subDir, {recursive: true});
    const claudeInput = (extra = {}) => parseHookInput(JSON.stringify({session_id: 'S-main', transcript_path: main, hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: {command: 'git commit -m x'}, ...extra}));
    const noSleep = () => { throw new Error('기록이 있으면 기다리지 않는다'); };

    // 메인: 메인 기록의 opus
    const m = readActorModel(claudeInput(), {sleep: noSleep});
    assert.deepEqual([m.app, m.family, m.effort], ['claude', 'opus', 'xhigh']);

    // 보조 에이전트(agent_id): 보조 기록의 sonnet·high (메인 기록의 opus가 아니다)
    writeFileSync(join(subDir, 'agent-A1.jsonl'), `${userLine}\n${claudeAssistantLine('claude-sonnet-5-5', 'high')}\n`);
    const s = readActorModel(claudeInput({agent_id: 'A1', agent_type: 'sonnet-worker'}), {sleep: noSleep});
    assert.deepEqual([s.app, s.family, s.effort], ['claude', 'sonnet', 'high']);

    // 보조 기록이 아직 없으면 meta 파일. 실제 모양(12/11 이 PC 실측): model = 보조의 모델, pickedEffortModel = 부른 쪽(메인) 모델
    writeFileSync(join(subDir, 'agent-A2.meta.json'), JSON.stringify({agentType: 'sonnet-worker', model: 'claude-sonnet-5-5', effort: 'high', pickedEffortModel: 'claude-opus-5-5'}));
    const meta = readActorModel(claudeInput({agent_id: 'A2'}), {sleep: noSleep});
    assert.deepEqual([meta.app, meta.family, meta.effort, meta.raw], ['claude', 'sonnet', 'high', 'claude-sonnet-5-5'], 'Opus 메인이 부른 Sonnet 보조는 Sonnet으로 읽는다');
    writeFileSync(join(subDir, 'agent-A4.meta.json'), JSON.stringify({agentType: 'sonnet-worker', model: 'sonnet', effort: 'high', pickedEffortModel: 'claude-opus-5-5'}));
    const short = readActorModel(claudeInput({agent_id: 'A4'}), {sleep: noSleep});
    assert.deepEqual([short.family, short.effort], ['sonnet', 'high'], '줄임말 model도 부른 쪽 모델보다 먼저');
    writeFileSync(join(subDir, 'agent-A5.meta.json'), JSON.stringify({agentType: 'Explore', pickedEffortModel: 'claude-sonnet-5-5'}));
    const inherit = readActorModel(claudeInput({agent_id: 'A5'}), {sleep: noSleep});
    assert.deepEqual([inherit.family], ['sonnet'], 'model이 비면 부른 쪽 모델을 그대로 쓴다');
    writeFileSync(join(subDir, 'agent-A3.meta.json'), JSON.stringify({model: 'opus', effort: 'xhigh'}));
    const alias = readActorModel(claudeInput({agent_id: 'A3'}), {sleep: noSleep});
    assert.deepEqual([alias.family, alias.effort], ['opus', 'xhigh']);
    assert.equal(readActorModel(claudeInput({agent_id: 'A9'}), {sleep: () => {}}), null, '기록도 meta도 없으면 null');

    // 제미나이: 제미나이 기록의 모델
    const g = join(base, 'g-transcript.jsonl');
    writeFileSync(g, `${geminiPlannerLine('gemini-4-neon-xhigh')}\n`);
    const gi = parseHookInput(JSON.stringify({hookEventName: 'PreToolUse', conversationId: 'G-1', transcriptPath: g, toolCall: {name: 'run_command', args: {CommandLine: 'git commit -m x'}}}));
    const gem = readActorModel(gi);
    assert.deepEqual([gem.app, gem.family, gem.effort], ['gemini', 'neon', 'xhigh']);
  } finally { rmSync(base, {recursive: true, force: true}); }
});

test('readWithRetry·defaultReadCurrent: 두 번 못 읽다 읽히면 기다려서 값을 쓰고, 12번 다 못 읽으면 null', () => {
  let reads = 0;
  const sleeps = [];
  const v = readWithRetry(() => (++reads >= 3 ? {family: 'opus'} : null), {sleep: (ms) => sleeps.push(ms)});
  assert.deepEqual(v, {family: 'opus'});
  assert.equal(sleeps.length, 2, '가짜 sleep이 2번 불림');
  assert.ok(sleeps.every((ms) => ms === 150));
  let allNull = 0;
  const none = readWithRetry(() => { allNull++; return null; }, {sleep: () => {}});
  assert.equal(none, null);
  assert.equal(allNull, 13, '처음 1번 + 다시 12번');
  let sleepCount = 0;
  readWithRetry(() => null, {sleep: () => { sleepCount++; }});
  assert.equal(sleepCount, 12);

  // 진짜 기록 파일: 답 줄이 늦게 써지는 상황(둘째 sleep에서 답 줄이 생김)
  const base = tmp();
  try {
    const path = join(base, 't.jsonl');
    writeFileSync(path, `${userLine}\n`);
    let n = 0;
    const cur = defaultReadCurrent({agy: false, transcriptPath: path}, {sleep: () => { if (++n === 2) writeFileSync(path, `${userLine}\n${claudeAssistantLine('claude-opus-5-5', 'xhigh')}\n`); }});
    assert.deepEqual([cur.family, cur.effort], ['opus', 'xhigh']);
    assert.equal(n, 2);
    // 기다리지 않는 갈래(안내판)
    let waited = 0;
    writeFileSync(path, `${userLine}\n`);
    assert.equal(defaultReadCurrent({agy: false, transcriptPath: path}, {sleep: () => { waited++; }, wait: false}), null);
    assert.equal(waited, 0);
  } finally { rmSync(base, {recursive: true, force: true}); }
});

test('새 대화 첫 명령: 답 줄이 아직 없는 기록은 "같은 명령을 한 번 더"로 안내하고, 답 줄은 있는데 모델 칸이 깨진 기록은 형식 안내를 유지한다', () => {
  const base = tmp();
  try {
    const noAnswer = join(base, 'no-answer.jsonl');
    writeFileSync(noAnswer, `${userLine}\n`);
    const brokenModel = join(base, 'broken.jsonl');
    writeFileSync(brokenModel, `${userLine}\n${JSON.stringify({type: 'assistant', message: {role: 'assistant', content: []}})}\n`);
    const inputFor = (path) => parseHookInput(JSON.stringify({session_id: 'S-new', transcript_path: path, hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: {command: 'node scripts/route-slip.mjs new --title=시험 --slug=zz'}}));
    const opts = {projectDir: repoDir, tiers, now: NOW, readCurrent: (i) => defaultReadCurrent(i, {sleep: () => {}})};
    assert.equal(diagnoseUnread(inputFor(noAnswer)), 'no-answer');
    assert.equal(diagnoseUnread(inputFor(brokenModel)), 'no-model');
    assert.equal(diagnoseUnread(inputFor(join(base, '없는파일.jsonl'))), 'no-file');
    assert.equal(diagnoseUnread(parseHookInput(JSON.stringify({session_id: 's', tool_name: 'Bash', tool_input: {command: 'ls'}}))), 'no-path');

    const first = decideTool(inputFor(noAnswer), opts);
    assert.equal(first.action, 'deny');
    assert.match(first.message, /첫 답이 아직 대화 기록에 안 들어가/);
    assert.match(first.message, /같은 명령을 한 번 더/);
    assert.match(first.message, /도장을 찍지 않고 멈춥니다/);
    assert.doesNotMatch(first.message, /형식이 바뀌었을 수/);

    const second = decideTool(inputFor(brokenModel), opts);
    assert.equal(second.action, 'deny');
    assert.match(second.message, /기록 위치나 형식이 바뀌었을 수/);
    assert.doesNotMatch(second.message, /같은 명령을 한 번 더/);

    const missing = decideTool(inputFor(join(base, '없는파일.jsonl')), opts);
    assert.match(missing.message, /읽지 못했습니다/);

    // 기록에 모델이 적혀 있으면 첫 명령도 그대로 통과한다
    const ok = join(base, 'ok.jsonl');
    writeFileSync(ok, `${userLine}\n${claudeAssistantLine('claude-opus-5-5', 'xhigh')}\n`);
    assert.equal(decideTool(inputFor(ok), opts).action, 'pass');
  } finally { rmSync(base, {recursive: true, force: true}); }
});

test('isFreshCommitNote·readCommitModelNote: 30분 안만 믿고, 시각이 이상하거나 파일이 깨졌으면 믿지 않는다', () => {
  const now = new Date('2026-12-11T10:00:00.000Z');
  const at = (ms) => new Date(now.getTime() - ms).toISOString();
  assert.equal(isFreshCommitNote({at: at(5 * 60 * 1000)}, now), true);
  assert.equal(isFreshCommitNote({at: at(COMMIT_NOTE_MAX_AGE_MS)}, now), true);
  assert.equal(isFreshCommitNote({at: at(COMMIT_NOTE_MAX_AGE_MS + 1000)}, now), false);
  assert.equal(isFreshCommitNote({at: '이상한 값'}, now), false);
  assert.equal(isFreshCommitNote(null, now), false);
  const base = tmp();
  try {
    assert.equal(readCommitModelNote(join(base, '없음.json')), null);
    writeFileSync(join(base, 'bad.json'), '{깨진');
    assert.equal(readCommitModelNote(join(base, 'bad.json')), null);
    writeFileSync(join(base, 'ok.json'), JSON.stringify({family: 'opus'}));
    assert.equal(readCommitModelNote(join(base, 'ok.json')).family, 'opus');
  } finally { rmSync(base, {recursive: true, force: true}); }
});

test('끝단 E1: 커밋 명령을 문지기 훅에 표준 입력으로 주면 쪽지가 적히고, commit-msg 검사가 Opus만 있는 서명을 막고 Sonnet 서명을 더하면 이 검사는 통과한다', () => {
  const base = tmp('mg-e1-');
  try {
    const transcript = join(base, 'S-e1.jsonl');
    writeFileSync(transcript, `${userLine}\n${claudeAssistantLine('claude-sonnet-5-5', 'high', {sessionId: 'S-e1'})}\n`);
    const note = join(base, 'ai-commit-model.json');
    const env = {...process.env, AI_COMMIT_MODEL_PATH: note};
    const gate = spawnSync('node', ['scripts/model-gate.mjs'], {cwd: repoDir, env, encoding: 'utf8', input: JSON.stringify({session_id: 'S-e1', transcript_path: transcript, hook_event_name: 'PreToolUse', tool_name: 'Bash', tool_input: {command: 'git commit -F -'}})});
    assert.equal(gate.status, 0, gate.stderr);
    assert.equal(gate.stdout, '');
    const n = JSON.parse(readFileSync(note, 'utf8'));
    assert.deepEqual([n.app, n.family, n.effort, n.raw], ['claude', 'sonnet', 'high', 'claude-sonnet-5-5']);

    const msgOpus = join(base, 'msg-opus.txt');
    writeFileSync(msgOpus, '기능 구현\n\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\n');
    const bad = spawnSync('node', ['scripts/commit-guard.mjs', '--commit-msg', msgOpus], {cwd: repoDir, env, encoding: 'utf8'});
    assert.notEqual(bad.status, 0, '서명에 실제 모델(Sonnet)이 없으면 막는다');
    assert.match(`${bad.stdout}\n${bad.stderr}`, /Co-Authored-By: Claude Sonnet 5\.5 <noreply@anthropic\.com>/);

    const msgBoth = join(base, 'msg-both.txt');
    writeFileSync(msgBoth, '기능 구현\n\nCo-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>\nCo-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>\n');
    const good = spawnSync('node', ['scripts/commit-guard.mjs', '--commit-msg', msgBoth], {cwd: repoDir, env, encoding: 'utf8'});
    // 다른 검사(코드 변경에 길 안내가 있는지 등)는 이 시험이 보지 않는다: 이번 검사의 문제 글만 없는지 본다
    assert.doesNotMatch(`${good.stdout}\n${good.stderr}`, /실제로 부른 모델|서명이 없습니다/);
  } finally { rmSync(base, {recursive: true, force: true}); }
});

// ───────── 5-2: 검사 결과 파일을 처음 쓰는 순간이 검사 시작 도장 (2026-12-14 묶음 2-1) ─────────
const geminiWrite = (filePath, conversationId = 'G-now', tool = 'write_file') => parseHookInput(JSON.stringify({hookEventName: 'PreToolUse', conversationId, transcriptPath: 'g.jsonl', toolCall: {name: tool, args: {Path: filePath}}}));
const claudeWrite = (filePath, session = 'S-now', tool = 'Write') => parseHookInput(JSON.stringify({session_id: session, transcript_path: 'x.jsonl', hook_event_name: 'PreToolUse', tool_name: tool, tool_input: {file_path: filePath, content: 'x'}}));

test('reviewSlipOfFile: .review.md 경로(역슬래시·절대·상대)에서 짝 길 안내를 찾고, 아니면 null', () => {
  const dir = makeProject();
  try {
    const slip = makeSlip(dir, 'zz-rf');
    assert.equal(reviewSlipOfFile(join(dir, SLIP_DIR, 'zz-rf.review.md'), dir), slip.abs, '윈도우 절대 경로(역슬래시)');
    assert.equal(reviewSlipOfFile(`${SLIP_DIR}/zz-rf.review.md`, dir), slip.abs, '저장소 기준 상대 경로');
    assert.equal(reviewSlipOfFile(`${SLIP_DIR.replace(/\//g, '\\')}\\zz-rf.review.md`, dir), slip.abs, '역슬래시 상대 경로');
    assert.equal(reviewSlipOfFile(`${SLIP_DIR}/없는-이름.review.md`, dir), null, '짝 길 안내가 없음');
    assert.equal(reviewSlipOfFile(`${SLIP_DIR}/zz-rf.md`, dir), null, '.review.md가 아님');
    assert.equal(reviewSlipOfFile('knowledge/other/zz-rf.review.md', dir), null, '길 안내 폴더가 아님');
    assert.equal(reviewSlipOfFile(null, dir), null);
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('decideTool 5-2: 길 안내 상태 implemented에서 결과 파일을 처음 쓰면 검사 도장 — 제미나이·클로드 같은 규칙', () => {
  const dir = makeProject();
  try {
    const slip = makeSlip(dir, 'zz-w');
    const reviewAbs = join(dir, SLIP_DIR, 'zz-w.review.md'); // 윈도우 절대 경로(역슬래시)
    const fresh = () => ({text: `${NEW_CHAT_MARKER} — 검사 글`, compacted: false});
    const base = {projectDir: dir, tiers, now: NOW, readFirst: fresh};
    const gemOk = fake('gemini', 'neon', 'xhigh', 'G-rev');
    // 상태가 아직 design이면 손대지 않고 통과
    assert.equal(decideTool(geminiWrite(reviewAbs, 'G-rev'), {...base, readCurrent: gemOk}).action, 'pass');
    writeStamp(slip.abs, stampOf('design', 'ready', 'D-1'));
    assert.equal(slipStatus(readStamps(slip.abs)), 'ready');
    assert.equal(decideTool(geminiWrite(reviewAbs, 'G-rev'), {...base, readCurrent: gemOk}).action, 'pass', '구현 전(ready)에는 통과');
    writeStamp(slip.abs, stampOf('implement', 'start', 'I-1', {family: 'sonnet', effort: 'high'}));
    assert.equal(slipStatus(readStamps(slip.abs)), 'implemented');

    // ① 제미나이 neon·xhigh + 새 대화 + 첫 글 표시 → 검사 도장
    const ok = decideTool(geminiWrite(reviewAbs, 'G-rev'), {...base, readCurrent: gemOk});
    assert.equal(ok.action, 'stamp');
    assert.equal(ok.slipPath, slip.abs);
    assert.deepEqual([ok.stamp.role, ok.stamp.step, ok.stamp.app, ok.stamp.family, ok.stamp.effort, ok.stamp.session, ok.stamp.via], ['review', 'start', 'gemini', 'neon', 'xhigh', 'G-rev', 'gemini-hook']);
    assert.equal(decideTool(geminiWrite(reviewAbs, 'G-rev', 'edit_file'), {...base, readCurrent: gemOk}).action, 'stamp', 'edit_file도 같음');
    assert.equal(decideTool(geminiWrite(`${SLIP_DIR}/zz-w.review.md`, 'G-rev'), {...base, readCurrent: gemOk}).action, 'stamp', '상대 경로도 같음');

    // ③ 설계·구현 대화가 쓰면 막음
    const sameDesign = decideTool(geminiWrite(reviewAbs, 'D-1'), {...base, readCurrent: fake('gemini', 'neon', 'xhigh', 'D-1')});
    assert.equal(sameDesign.action, 'deny');
    assert.match(sameDesign.message, /설계\(또는 구현\)한 창/);
    assert.equal(decideTool(geminiWrite(reviewAbs, 'I-1'), {...base, readCurrent: fake('gemini', 'neon', 'xhigh', 'I-1')}).action, 'deny');
    // ④ 첫 글에 표시가 없으면 막음(못 읽음·압축 포함)
    const noMark = decideTool(geminiWrite(reviewAbs, 'G-rev'), {...base, readCurrent: gemOk, readFirst: () => ({text: '앞 대화에서 이어서', compacted: false})});
    assert.equal(noMark.action, 'deny');
    assert.match(noMark.message, /새 대화가 아닙니다/);
    assert.equal(decideTool(geminiWrite(reviewAbs, 'G-rev'), {...base, readCurrent: gemOk, readFirst: () => null}).action, 'deny');
    assert.equal(decideTool(geminiWrite(reviewAbs, 'G-rev'), {...base, readCurrent: gemOk, readFirst: () => ({text: NEW_CHAT_MARKER, compacted: true})}).action, 'deny');
    // ⑤ 기준 미달(제미나이 hydrogen·high, 강도 모자람, 못 읽음)
    const lowModel = decideTool(geminiWrite(reviewAbs, 'G-rev'), {...base, readCurrent: fake('gemini', 'hydrogen', 'high', 'G-rev')});
    assert.equal(lowModel.action, 'deny');
    assert.match(lowModel.message, /Neon/);
    const lowEffort = decideTool(geminiWrite(reviewAbs, 'G-rev'), {...base, readCurrent: fake('gemini', 'neon', 'high', 'G-rev')});
    assert.equal(lowEffort.action, 'deny');
    assert.match(lowEffort.message, /강도를 올려 주세요/);
    assert.equal(decideTool(geminiWrite(reviewAbs, 'G-rev'), {...base, readCurrent: () => null}).action, 'deny', '모델을 못 읽으면 도장을 안 찍는다');

    // ② 이 대화에 이미 검사 도장이 있으면 통과(도장이 두 번 안 찍힘)
    writeStamp(slip.abs, {...stampOf('review', 'start', 'G-rev'), app: 'gemini', family: 'neon'});
    assert.equal(decideTool(geminiWrite(reviewAbs, 'G-rev'), {...base, readCurrent: gemOk}).action, 'pass');
    assert.equal(decideTool(geminiWrite(reviewAbs, 'G-rev'), {...base, readCurrent: gemOk, readFirst: () => null}).action, 'pass', '이미 도장이 있으면 첫 글을 다시 보지 않는다');
    // ⑥ 검사 마감·닫힘 뒤에는 손대지 않고 통과
    recordReview(slip.abs, {findings: 0, design: 0, impl: 0});
    assert.equal(slipStatus(readStamps(slip.abs)), 'reviewed');
    assert.equal(decideTool(geminiWrite(reviewAbs, 'G-other'), {...base, readCurrent: fake('gemini', 'neon', 'xhigh', 'G-other')}).action, 'pass');
    closeSlip(slip.abs, {});
    assert.equal(decideTool(geminiWrite(reviewAbs, 'G-other'), {...base, readCurrent: fake('gemini', 'neon', 'xhigh', 'G-other')}).action, 'pass');

    // ⑦ 길 안내 아닌 파일·.review.md가 아닌 파일·짝 없는 .review.md는 통과(읽기도 하지 않음)
    const boom = () => { throw new Error('불리면 안 됨'); };
    const strict = {...base, readCurrent: boom, readFirst: boom};
    assert.equal(decideTool(geminiWrite(join(dir, SLIP_DIR, 'zz-w.md')), strict).action, 'pass');
    assert.equal(decideTool(geminiWrite(join(dir, SLIP_DIR, 'zz-w.review-input.md')), strict).action, 'pass');
    assert.equal(decideTool(geminiWrite(join(dir, SLIP_DIR, '없는-짝.review.md')), strict).action, 'pass');
    assert.equal(decideTool(geminiWrite(join(dir, 'a', 'b.review.md')), strict).action, 'pass');
    assert.equal(decideTool(geminiRun('node x.mjs'), strict).action, 'pass', '명령 도구는 이 갈래에 안 걸린다');
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('decideTool 5-2: 클로드 Write·Edit도 같은 규칙, runHook이 도장 파일에 검사 도장을 쓴다', async () => {
  const dir = makeProject();
  try {
    const slip = makeSlip(dir, 'zz-wc');
    writeStamp(slip.abs, stampOf('design', 'ready', 'D-1'));
    writeStamp(slip.abs, stampOf('implement', 'start', 'I-1', {family: 'sonnet', effort: 'high'}));
    const reviewAbs = join(dir, SLIP_DIR, 'zz-wc.review.md');
    const fresh = () => ({text: `${NEW_CHAT_MARKER} — 검사 글`, compacted: false});
    const base = {projectDir: dir, tiers, now: NOW, readFirst: fresh};
    const opus = fake('claude', 'opus', 'xhigh', 'S-rev');
    const w = decideTool(claudeWrite(reviewAbs, 'S-rev'), {...base, readCurrent: opus});
    assert.equal(w.action, 'stamp');
    assert.deepEqual([w.stamp.role, w.stamp.app, w.stamp.family, w.stamp.session, w.stamp.via], ['review', 'claude', 'opus', 'S-rev', 'claude-hook']);
    assert.equal(decideTool(claudeWrite(reviewAbs, 'S-rev', 'Edit'), {...base, readCurrent: opus}).action, 'stamp');
    assert.equal(decideTool(claudeWrite(reviewAbs, 'I-1'), {...base, readCurrent: fake('claude', 'opus', 'xhigh', 'I-1')}).action, 'deny', '구현한 대화');
    assert.equal(decideTool(claudeWrite(reviewAbs, 'S-rev'), {...base, readCurrent: fake('claude', 'sonnet', 'high', 'S-rev')}).action, 'deny', '기준 미달');
    // 보조 에이전트 안의 쓰기는 부른 대화가 Opus여도 막는다(12/14 제미나이 검사 지적 3)
    const sub = parseHookInput(JSON.stringify({session_id: 'S-rev', transcript_path: 'x.jsonl', hook_event_name: 'PreToolUse', tool_name: 'Write', agent_id: 'agent-1', agent_type: 'sonnet-worker', tool_input: {file_path: reviewAbs, content: 'x'}}));
    const subRes = decideTool(sub, {...base, readCurrent: opus});
    assert.equal(subRes.action, 'deny');
    assert.match(subRes.message, /보조 에이전트\(sonnet-worker\) 안에서 쓸 수 없습니다/);

    const raw = JSON.stringify({session_id: 'S-rev', transcript_path: 'x.jsonl', hook_event_name: 'PreToolUse', tool_name: 'Write', tool_input: {file_path: reviewAbs, content: '지적: 0건 (설계 탓 0 · 구현 탓 0)'}});
    const res = await runHook(raw, {projectDir: dir, now: NOW, readCurrent: opus, readFirst: fresh});
    assert.deepEqual([res.stdout, res.stderr, res.code], ['', '', 0]);
    const reviewStamps = readStamps(slip.abs).stamps.filter((s) => s.role === 'review');
    assert.equal(reviewStamps.length, 1);
    assert.equal(reviewStamps[0].session, 'S-rev');
    // 같은 대화가 다시 쓰면(결과 파일 고치기) 도장은 늘지 않는다
    await runHook(raw, {projectDir: dir, now: NOW, readCurrent: opus, readFirst: fresh});
    assert.equal(readStamps(slip.abs).stamps.filter((s) => s.role === 'review').length, 1);
    // 막힐 때는 제미나이면 deny JSON, 클로드면 종료 코드 2
    const slip2 = makeSlip(dir, 'zz-wd');
    writeStamp(slip2.abs, stampOf('design', 'ready', 'D-1'));
    writeStamp(slip2.abs, stampOf('implement', 'start', 'I-1', {family: 'sonnet', effort: 'high'}));
    const denied = await runHook(JSON.stringify({session_id: 'S-x', transcript_path: 'x.jsonl', hook_event_name: 'PreToolUse', tool_name: 'Write', tool_input: {file_path: join(dir, SLIP_DIR, 'zz-wd.review.md'), content: 'x'}}), {projectDir: dir, now: NOW, readCurrent: fake('claude', 'sonnet', 'high', 'S-x'), readFirst: fresh});
    assert.equal(denied.code, 2);
    assert.equal(readStamps(slip2.abs).stamps.filter((s) => s.role === 'review').length, 0);
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

// ───────── 5-3: 화면 없이 띄운 제미나이 구현 일꾼 — 바꿀 파일 쓰기 때 구현 도장 (2026-12-14 묶음 2-3) ─────────
function makeImplSlip(dir, name) {
  const rel = `${SLIP_DIR}/${name}.md`;
  const text = [
    '# 길 안내 한 장 · 구현 일꾼 시험', '',
    ...SECTION_TITLES.map((t) => (t.startsWith('②')
      ? `## ${t}\n**읽을 파일**: \`scripts/read-only.mjs\`\n\n**바꿀 파일**\n1. \`scripts/a.mjs\` — 새\n2. \`scripts/tests/a.test.mjs\`\n\n**건드리면 안 되는 파일**: \`scripts/never.mjs\`\n`
      : `## ${t}\n내용\n`)),
  ].join('\n');
  writeFileSync(join(dir, rel), text);
  return {rel, abs: join(dir, rel)};
}

test('decideTool 5-3: 구현 일꾼 대화(첫 줄 표시+길 안내)가 바꿀 파일을 처음 쓰면 구현 도장, 같은 대화는 통과, 보고 파일은 허용, 목록 밖은 막는다', () => {
  const dir = makeProject();
  try {
    const slip = makeImplSlip(dir, 'zz-impl');
    const implFirst = () => ({text: `${IMPL_CHAT_MARKER} — 제미나이 Hydrogen (High) 구현 일꾼\n길 안내 한 장: ${slip.rel}\n이 길 안내를 읽고 구현한다.`, compacted: false});
    const base = {projectDir: dir, tiers, now: NOW, readFirst: implFirst};
    const hydrogen = fake('gemini', 'hydrogen', 'high', 'G-impl');
    const target = join(dir, 'scripts', 'a.mjs'); // 윈도우 절대 경로(역슬래시)
    // 상태 design → 막음(설계 도장 먼저)
    const design = decideTool(geminiWrite(target, 'G-impl'), {...base, readCurrent: hydrogen});
    assert.equal(design.action, 'deny');
    assert.match(design.message, /설계 완료 도장이 없는 길 안내/);
    writeStamp(slip.abs, stampOf('design', 'ready', 'D-1'));
    assert.equal(slipStatus(readStamps(slip.abs)), 'ready');

    // ① 바꿀 파일을 처음 쓰면 구현 도장 (절대·상대·슬래시 모두, 쓰기·고치기 모두)
    const ok = decideTool(geminiWrite(target, 'G-impl'), {...base, readCurrent: hydrogen});
    assert.equal(ok.action, 'stamp');
    assert.equal(ok.slipPath, slip.abs);
    assert.deepEqual([ok.stamp.role, ok.stamp.step, ok.stamp.app, ok.stamp.family, ok.stamp.effort, ok.stamp.session, ok.stamp.via], ['implement', 'start', 'gemini', 'hydrogen', 'high', 'G-impl', 'gemini-hook']);
    assert.equal(decideTool(geminiWrite('scripts/a.mjs', 'G-impl'), {...base, readCurrent: hydrogen}).action, 'stamp', '상대 경로');
    assert.equal(decideTool(geminiWrite(target.replace(/\\/g, '/'), 'G-impl', 'edit_file'), {...base, readCurrent: hydrogen}).action, 'stamp', '슬래시 경로·edit_file');
    // 제미나이 명령줄 대화 기록은 첫 글을 <USER_REQUEST> 꼬리표로 감싼다(12/14 2-3 첫 실전 실측) — 그래도 도장
    const wrapped = () => ({text: `<USER_REQUEST>\n${implFirst().text}\n</USER_REQUEST>`, compacted: false});
    assert.equal(decideTool(geminiWrite(target, 'G-impl'), {...base, readFirst: wrapped, readCurrent: hydrogen}).action, 'stamp', '<USER_REQUEST> 꼬리표');
    // 보고 파일(.impl.md)은 허용만 하고 도장은 안 찍는다 — `멈춤:`만 쓴 길 안내가 구현 끝으로 굳지 않게(2-3 검사 지적 2)
    const report = decideTool(geminiWrite(join(dir, SLIP_DIR, 'zz-impl.impl.md'), 'G-impl'), {...base, readCurrent: hydrogen});
    assert.equal(report.action, 'pass', '보고 파일 쓰기는 통과(도장 없음)');
    assert.equal(decideTool(geminiWrite(`${SLIP_DIR}/zz-impl.impl.md`, 'G-impl', 'edit_file'), {...base, readCurrent: hydrogen}).action, 'pass', '상대 경로·edit_file도 통과');
    assert.equal(decideTool(geminiWrite(join(dir, SLIP_DIR, 'zz-impl.impl.md'), 'G-impl'), {...base, readCurrent: fake('gemini', 'flash', 'medium', 'G-impl')}).action, 'deny', '기준 미달 모델은 보고 파일도 못 씀');
    assert.equal(slipStatus(readStamps(slip.abs)), 'ready', '보고 파일만으로는 상태가 안 바뀜');

    // ② 목록 밖 파일은 막음
    const outside = decideTool(geminiWrite(join(dir, 'scripts', 'other.mjs'), 'G-impl'), {...base, readCurrent: hydrogen});
    assert.equal(outside.action, 'deny');
    assert.match(outside.message, /바꿀 파일이 아닙니다/);
    assert.equal(decideTool(geminiWrite(join(dir, 'scripts', 'never.mjs'), 'G-impl'), {...base, readCurrent: hydrogen}).action, 'deny', '건드리면 안 되는 파일');
    assert.equal(decideTool(geminiWrite(join(dir, SLIP_DIR, 'zz-impl.stamps.json'), 'G-impl'), {...base, readCurrent: hydrogen}).action, 'deny', '도장 파일은 1·2번이 먼저 막음');

    // ③ 기준 미달: flash·medium, 강도 모자람, 못 읽음
    const flash = decideTool(geminiWrite(target, 'G-impl'), {...base, readCurrent: fake('gemini', 'flash', 'medium', 'G-impl')});
    assert.equal(flash.action, 'deny');
    assert.match(flash.message, /구현/);
    assert.equal(decideTool(geminiWrite(target, 'G-impl'), {...base, readCurrent: fake('gemini', 'hydrogen', 'medium', 'G-impl')}).action, 'deny', '강도 모자람');
    assert.equal(decideTool(geminiWrite(target, 'G-impl'), {...base, readCurrent: () => null}).action, 'deny', '못 읽으면 도장을 안 찍는다');

    // ④ 이 대화에 이미 구현 도장이 있으면 통과(도장이 두 번 안 찍힘), 다른 대화(고쳐 쓰기)는 다시 도장
    writeStamp(slip.abs, {...stampOf('implement', 'start', 'G-impl'), app: 'gemini', family: 'hydrogen', effort: 'high'});
    assert.equal(slipStatus(readStamps(slip.abs)), 'implemented');
    assert.equal(decideTool(geminiWrite(target, 'G-impl'), {...base, readCurrent: hydrogen}).action, 'pass');
    assert.equal(decideTool(geminiWrite(join(dir, SLIP_DIR, 'zz-impl.impl.md'), 'G-impl'), {...base, readCurrent: hydrogen}).action, 'pass');
    assert.equal(decideTool(geminiWrite(target, 'G-fix'), {...base, readCurrent: fake('gemini', 'hydrogen', 'high', 'G-fix')}).action, 'stamp', '고쳐 쓰기 대화는 새 도장');
    assert.equal(decideTool(geminiWrite(join(dir, 'scripts', 'other.mjs'), 'G-impl'), {...base, readCurrent: hydrogen}).action, 'deny', '도장이 있어도 목록 밖은 막음');

    // ⑤ 검사가 끝난 뒤에는 구현 일꾼이 못 고친다
    writeStamp(slip.abs, {...stampOf('review', 'start', 'G-rev'), app: 'gemini', family: 'neon'});
    recordReview(slip.abs, {findings: 0, design: 0, impl: 0});
    const reviewed = decideTool(geminiWrite(target, 'G-impl'), {...base, readCurrent: hydrogen});
    assert.equal(reviewed.action, 'deny');
    assert.match(reviewed.message, /검사가 끝난 길 안내는 구현 일꾼이 고치지 않습니다/);
    closeSlip(slip.abs, {});
    assert.equal(decideTool(geminiWrite(target, 'G-impl'), {...base, readCurrent: hydrogen}).action, 'deny', '닫힌 길 안내도 같음');
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('decideTool 5-3: 첫 글에 구현 일꾼 표시가 없거나 압축·못 읽음이면, 클로드 쓰기면, 길 안내가 없으면 이 갈래를 타지 않는다(지금 동작 그대로)', () => {
  const dir = makeProject();
  try {
    const slip = makeImplSlip(dir, 'zz-impl2');
    writeStamp(slip.abs, stampOf('design', 'ready', 'D-1'));
    const hydrogen = fake('gemini', 'hydrogen', 'high', 'G-impl');
    const implText = `${IMPL_CHAT_MARKER} — 제미나이 Hydrogen (High) 구현 일꾼\n길 안내 한 장: ${slip.rel}`;
    const target = join(dir, 'scripts', 'other.mjs'); // 목록 밖 — 5-3이면 deny, 안 타면 pass
    const run = (readFirst, input = geminiWrite(target, 'G-impl'), readCurrent = hydrogen) => decideTool(input, {projectDir: dir, tiers, now: NOW, readFirst, readCurrent});
    assert.equal(run(() => ({text: implText, compacted: false})).action, 'deny', '표시가 있으면 5-3');
    assert.equal(run(() => ({text: `앞 대화에서 이어서\n${implText}`, compacted: false})).action, 'pass', '첫 줄이 표시가 아님');
    assert.equal(run(() => ({text: `${NEW_CHAT_MARKER} — 검사 글\n길 안내 한 장: ${slip.rel}`, compacted: false})).action, 'pass', '검사 글은 아님');
    assert.equal(run(() => ({text: implText, compacted: true})).action, 'pass', '압축된 대화');
    assert.equal(run(() => null).action, 'pass', '첫 글을 못 읽음');
    assert.equal(run(() => { throw new Error('기록이 깨짐'); }).action, 'pass', '읽다가 던져도 통과(고장 난 훅은 막지 않는다)');
    assert.equal(run(() => ({text: `${IMPL_CHAT_MARKER} — 길 안내 없는 글`, compacted: false})).action, 'pass', '길 안내를 못 찾음');
    assert.equal(run(() => ({text: `${IMPL_CHAT_MARKER}\n길 안내 한 장: ${SLIP_DIR}/없는-길-안내.md`, compacted: false})).action, 'pass', '길 안내 파일이 없음');
    // 클로드 쓰기(agy 아님)는 이 갈래를 안 탄다
    assert.equal(run(() => ({text: implText, compacted: false}), claudeWrite(target, 'S-now'), fake('claude', 'sonnet', 'high', 'S-now')).action, 'pass', '클로드 Write');
    // 제미나이 명령 도구는 이 갈래를 안 탄다
    assert.equal(run(() => ({text: implText, compacted: false}), geminiRun('node x.mjs')).action, 'pass', '명령 도구');
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('decideTool 5-3: runHook이 구현 도장을 도장 파일에 쓰고(한 번만), 목록 밖 쓰기는 제미나이 deny JSON으로 막는다', async () => {
  const dir = makeProject();
  try {
    const slip = makeImplSlip(dir, 'zz-impl3');
    writeStamp(slip.abs, stampOf('design', 'ready', 'D-1'));
    const implFirst = () => ({text: `${IMPL_CHAT_MARKER} — 제미나이 Hydrogen (High) 구현 일꾼\n길 안내 한 장: ${slip.rel}`, compacted: false});
    const hydrogen = fake('gemini', 'hydrogen', 'high', 'G-impl');
    const raw = (path) => JSON.stringify({hookEventName: 'PreToolUse', conversationId: 'G-impl', transcriptPath: 'g.jsonl', toolCall: {name: 'write_file', args: {Path: path}}});
    // 보고 파일만 쓰면(④ `멈춤:`) 도장 파일에 아무것도 안 남아 다시 띄울 수 있다(2-3 검사 지적 2)
    const onlyReport = await runHook(raw(join(dir, SLIP_DIR, 'zz-impl3.impl.md')), {projectDir: dir, now: NOW, readCurrent: hydrogen, readFirst: implFirst});
    assert.deepEqual([onlyReport.stdout, onlyReport.code], ['', 0]);
    assert.equal(slipStatus(readStamps(slip.abs)), 'ready', '보고 파일만 쓰면 여전히 ready');
    const res = await runHook(raw(join(dir, 'scripts', 'a.mjs')), {projectDir: dir, now: NOW, readCurrent: hydrogen, readFirst: implFirst});
    assert.deepEqual([res.stdout, res.stderr, res.code], ['', '', 0]);
    await runHook(raw(join(dir, 'scripts', 'tests', 'a.test.mjs')), {projectDir: dir, now: NOW, readCurrent: hydrogen, readFirst: implFirst});
    const stamps = readStamps(slip.abs).stamps.filter((s) => s.role === 'implement');
    assert.equal(stamps.length, 1, '같은 대화는 도장이 한 번만');
    assert.deepEqual([stamps[0].app, stamps[0].family, stamps[0].effort, stamps[0].session, stamps[0].via], ['gemini', 'hydrogen', 'high', 'G-impl', 'gemini-hook']);
    const denied = await runHook(raw(join(dir, 'scripts', 'other.mjs')), {projectDir: dir, now: NOW, readCurrent: hydrogen, readFirst: implFirst});
    assert.equal(denied.code, 0);
    const out = JSON.parse(denied.stdout);
    assert.equal(out.decision, 'deny');
    assert.match(out.reason, /바꿀 파일이 아닙니다/);
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('writeCommitModelNote·pickCommitNoteForMessage: recent에 최근 30분 안 명령을 최대 10건 남기고 제목 줄로 자기 모델 쪽지를 찾는다', () => {
  const dir = tmp('mg-recent-');
  const prevNoteEnv = process.env.AI_COMMIT_MODEL_PATH;
  delete process.env.AI_COMMIT_MODEL_PATH;
  try {
    mkdirSync(join(dir, '.git'), {recursive: true});
    const now = new Date('2026-12-15T16:35:00.000Z');
    const at = (minAgo) => new Date(now.getTime() - minAgo * 60 * 1000);

    // 마지막 쪽지(2분 전) 시점에 31분 지난 항목(33분 전)은 새 쪽지를 쓸 때 recent에서 빠진다
    writeCommitModelNote(claudeBash('git commit -m "chore(old): 31분 지난 오래된 커밋"'), {
      projectDir: dir, now: at(33), readActor: fake('claude', 'sonnet', 'high', 'S-old'),
    });
    // 클로드 명령(제목 A) 뒤 제미나이 명령(제목 B)
    writeCommitModelNote(claudeBash('git commit -m "feat(a): 클로드가 올리는 긴 제목 A"'), {
      projectDir: dir, now: at(10), readActor: fake('claude', 'opus', 'xhigh', 'S-a'),
    });
    writeCommitModelNote(geminiRun('git commit -m "docs(b): 제미나이가 올리는 긴 제목 B"'), {
      projectDir: dir, now: at(2), readActor: fake('gemini', 'neon', 'xhigh', 'G-b'),
    });

    const note = readCommitModelNote(commitModelNotePath(dir));
    assert.deepEqual([note.app, note.family, note.effort], ['gemini', 'neon', 'xhigh'], '맨 위 칸은 가장 마지막 명령(제미나이)');
    assert.equal(note.recent.length, 2, '31분 지난 것은 빠지고 2건만 남는다');
    assert.equal(pickCommitNoteForMessage(note, 'feat(a): 클로드가 올리는 긴 제목 A\n\n본문', now).app, 'claude');
    assert.equal(pickCommitNoteForMessage(note, '# 주석\ndocs(b): 제미나이가 올리는 긴 제목 B\n', now).app, 'gemini');
    assert.equal(pickCommitNoteForMessage(note, 'chore(c): 어느 명령에도 없는 다른 제목\n', now), note, '일치 없으면 맨 위 칸(지금 동작)');

    // 8자 미만 짧은 제목은 우연 일치를 막기 위해 맨 위 칸을 돌려준다
    writeCommitModelNote(claudeBash('git commit -m "fix: a"'), {
      projectDir: dir, now: at(1), readActor: fake('claude', 'sonnet', 'high', 'S-short'),
    });
    writeCommitModelNote(geminiRun('git commit -m "docs(d): 제미나이가 마지막에 쓴 긴 제목"'), {
      projectDir: dir, now, readActor: fake('gemini', 'neon', 'xhigh', 'G-d'),
    });
    const noteWithShort = readCommitModelNote(commitModelNotePath(dir));
    assert.equal(pickCommitNoteForMessage(noteWithShort, 'fix: a\n', now), noteWithShort);

    // pickCommitNoteForMessage 자체도 31분 지난 항목은 건너뛴다
    const expiredOnly = {
      app: 'gemini', family: 'neon', at: now.toISOString(),
      recent: [{app: 'claude', family: 'opus', at: at(31).toISOString(), command: 'git commit -m "feat(old): 31분 지난 일치 제목"'}],
    };
    assert.equal(pickCommitNoteForMessage(expiredOnly, 'feat(old): 31분 지난 일치 제목\n', now), expiredOnly);

    // recent가 없는 옛 쪽지도 그대로 읽고, 이어 쓰면 맨 위 칸을 1건으로 합친다
    const legacyDir = join(dir, 'legacy');
    mkdirSync(join(legacyDir, '.git'), {recursive: true});
    const legacyPath = join(legacyDir, '.git', COMMIT_NOTE_NAME);
    const legacyNote = {app: 'claude', family: 'sonnet', effort: 'high', raw: 'claude-sonnet-5-5', at: at(5).toISOString()};
    writeFileSync(legacyPath, JSON.stringify(legacyNote));
    assert.equal(pickCommitNoteForMessage(readCommitModelNote(legacyPath), 'feat(any): 아무 긴 제목이나 넣어도 그대로\n', now).family, 'sonnet');
    writeCommitModelNote(geminiRun('git commit -m "feat(new): 옛 쪽지 뒤에 이어 쓴 새 제목"'), {
      projectDir: legacyDir, now, readActor: fake('gemini', 'neon', 'xhigh', 'G-leg'),
    });
    assert.equal(readCommitModelNote(legacyPath).recent.length, 2);

    // 최대 10건 상한 및 command 4000자 제한
    const capDir = join(dir, 'cap');
    mkdirSync(join(capDir, '.git'), {recursive: true});
    const longBody = 'x'.repeat(4500);
    for (let i = 0; i < 12; i += 1) {
      // 쪽지의 session 칸은 훅 입력(session_id)에서 오므로 입력 쪽에 세션 이름을 넣는다
      writeCommitModelNote(claudeBash(`git commit -m "feat(cap-${i}): 최대 열 건 보관 시험 ${i}" ${longBody}`, `S-${i}`), {
        projectDir: capDir, now: new Date(now.getTime() + i * 1000), readActor: fake('claude', 'opus', 'xhigh', `S-${i}`),
      });
    }
    const capNote = readCommitModelNote(join(capDir, '.git', COMMIT_NOTE_NAME));
    assert.equal(capNote.recent.length, 10);
    assert.equal(capNote.recent[0].session, 'S-2');
    assert.equal(capNote.recent[9].session, 'S-11');
    assert.equal(capNote.recent[9].command.length, 4000);
  } finally {
    if (prevNoteEnv !== undefined) process.env.AI_COMMIT_MODEL_PATH = prevNoteEnv;
    rmSync(dir, {recursive: true, force: true});
  }
});

// ───────── 토큰 절약 묶음 2: 위험 코드 아님(reviewLight) 문지기 + 제미나이 안내판 대화 크기 (2026-12-17) ─────────

test('문지기: 위험 아닌 길 안내(② 안전 파일만)는 sonnet·high 검사 도장 허용, sonnet·medium 막음, 위험 파일 길 안내는 sonnet·high 막음', () => {
  const dir = makeProject();
  try {
    const makeSectionSlip = (name, files) => {
      const rel = `${SLIP_DIR}/${name}.md`;
      const body = SECTION_TITLES.map((t) => (t.startsWith('②')
        ? `## ${t}\n**바꿀 파일**: ${files}\n**건드리면 안 되는 파일**: 없음`
        : `## ${t}\n내용`)).join('\n\n');
      writeFileSync(join(dir, rel), `# 길 안내 한 장 · 시험\n\n${body}\n`);
      const abs = join(dir, rel);
      writeStamp(abs, stampOf('design', 'ready', 'D-1'));
      writeStamp(abs, stampOf('implement', 'start', 'I-1', {family: 'sonnet', effort: 'high'}));
      return {rel, abs};
    };

    const light = makeSectionSlip('zz-light', '`scripts/ai-usage.mjs`');
    const risky = makeSectionSlip('zz-risky', '`scripts/model-gate.mjs`');
    const fresh = () => ({text: `${NEW_CHAT_MARKER} — 검사 글`, compacted: false});
    const base = {projectDir: dir, tiers, now: NOW, readFirst: fresh};

    // 위험 아닌 길 안내: sonnet·high 도장(stamp + 5-2 쓰기) / sonnet·medium 막음 / opus·xhigh 도장 / 제미나이 neon·xhigh 도장
    const lightCmd = `node scripts/route-slip.mjs stamp ${light.rel} --role=review`;
    const okSonnet = decideTool(claudeBash(lightCmd, 'S-rev'), {...base, readCurrent: fake('claude', 'sonnet', 'high', 'S-rev')});
    assert.equal(okSonnet.action, 'stamp');
    assert.deepEqual([okSonnet.stamp.role, okSonnet.stamp.family, okSonnet.stamp.effort], ['review', 'sonnet', 'high']);
    const okWrite = decideTool(claudeWrite(join(dir, SLIP_DIR, 'zz-light.review.md'), 'S-rev'), {...base, readCurrent: fake('claude', 'sonnet', 'high', 'S-rev')});
    assert.equal(okWrite.action, 'stamp');

    const medSonnet = decideTool(claudeBash(lightCmd, 'S-rev'), {...base, readCurrent: fake('claude', 'sonnet', 'medium', 'S-rev')});
    assert.equal(medSonnet.action, 'deny');
    assert.match(medSonnet.message, /강도를 올려 주세요/);

    assert.equal(decideTool(claudeBash(lightCmd, 'S-rev'), {...base, readCurrent: fake('claude', 'opus', 'xhigh', 'S-rev')}).action, 'stamp');
    assert.equal(decideTool(geminiRun(lightCmd, 'G-rev'), {...base, readCurrent: fake('gemini', 'neon', 'xhigh', 'G-rev')}).action, 'stamp');

    // 위험 길 안내: sonnet·high 막음(Opus 안내) / opus·xhigh 도장 / 제미나이 neon·xhigh 도장
    const riskyCmd = `node scripts/route-slip.mjs stamp ${risky.rel} --role=review`;
    const blockedSonnet = decideTool(claudeBash(riskyCmd, 'S-rev'), {...base, readCurrent: fake('claude', 'sonnet', 'high', 'S-rev')});
    assert.equal(blockedSonnet.action, 'deny');
    assert.match(blockedSonnet.message, /Opus/);
    assert.equal(decideTool(claudeBash(riskyCmd, 'S-rev'), {...base, readCurrent: fake('claude', 'opus', 'xhigh', 'S-rev')}).action, 'stamp');
    assert.equal(decideTool(geminiRun(riskyCmd, 'G-rev'), {...base, readCurrent: fake('gemini', 'neon', 'xhigh', 'G-rev')}).action, 'stamp');
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('runHook 안내판(--agy, invocationNum: 0): 21만 토큰이면 "대화 크기 약 21만 토큰"과 서명 ctx:2, null이면 기존과 같음', async () => {
  const dir = makeProject();
  const artNull = mkdtempSync(join(tmpdir(), 'mg-ctx-null-'));
  const artOver = mkdtempSync(join(tmpdir(), 'mg-ctx-over-'));
  try {
    const gemRaw = (art, id) => JSON.stringify({
      hookEventName: 'PreInvocation', conversationId: id, transcriptPath: 'g.jsonl',
      artifactDirectoryPath: art, invocationNum: 0,
    });
    const baseOpts = {projectDir: dir, board: true, readCurrent: fake('gemini', 'neon', 'xhigh', 'G-ctx')};

    const resNull = await runHook(gemRaw(artNull, 'G-ctx-null'), {...baseOpts, readGeminiContext: () => null});
    assert.equal(resNull.code, 0);
    const msgNull = JSON.parse(resNull.stdout).injectSteps[0].systemMessage.systemMessage;
    assert.ok(!msgNull.includes('대화 크기 약'));
    const sigNull = JSON.parse(readFileSync(join(artNull, 'scratch', '.model-board.json'), 'utf8')).signature;
    assert.ok(!sigNull.includes('ctx:'));

    const resOver = await runHook(gemRaw(artOver, 'G-ctx-over'), {...baseOpts, readGeminiContext: () => 210000});
    assert.equal(resOver.code, 0);
    const msgOver = JSON.parse(resOver.stdout).injectSteps[0].systemMessage.systemMessage;
    assert.match(msgOver, /대화 크기 약 21만 토큰/);
    const sigOver = JSON.parse(readFileSync(join(artOver, 'scratch', '.model-board.json'), 'utf8')).signature;
    assert.ok(sigOver.includes('|ctx:2'));
  } finally {
    rmSync(dir, {recursive: true, force: true});
    rmSync(artNull, {recursive: true, force: true});
    rmSync(artOver, {recursive: true, force: true});
  }
});
