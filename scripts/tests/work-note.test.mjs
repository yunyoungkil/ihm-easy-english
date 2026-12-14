// 하던 일 쪽지(scripts/work-note.mjs) 시험 — 2026-12-11 묶음 5 (길 안내 2026-12-11-par-5-takeover ③).
// 임시 폴더·임시 git 저장소·가짜 집 폴더만 쓴다. 실제 ~/.claude · ~/.gemini · 이 저장소의 knowledge/handoff/work-notes/는 건드리지 않는다.
// 기록 줄 모양(type·isApiErrorMessage·error·message.model·tool_calls·created_at 등)은 이 PC의 실제 기록에서 확인한 칸 이름 그대로다.
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, utimesSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import test, {after} from 'node:test';
import {fileURLToPath} from 'node:url';
import {findClaimWords} from '../commit-guard.mjs';
import {
  IDLE_MIN, NOTE_DIR, RECENT_HOURS, WAITING_FOR_USER_TOOLS, WINDOW_GRACE_SEC, buildNote, changedInWindow, closeNote, closeResumed, findOtherConversation, handleGeminiStop, handleStopFailure,
  listNotes, noteFileName, openNotes, parseNote, quickGit, quoteForNote, readConversation, scanStart, writeNote,
} from '../work-note.mjs';

const repoDir = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const script = join(repoDir, 'scripts', 'work-note.mjs');
const sandbox = mkdtempSync(join(tmpdir(), 'work-note-test-'));
after(() => {
  try { rmSync(sandbox, {recursive: true, force: true, maxRetries: 5, retryDelay: 200}); } catch { /* 뒤에서 도는 자식이 폴더를 잡고 있으면 임시 폴더로 남는다 */ }
});

const git = (cwd, ...args) => execFileSync('git', args, {cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']});
let seq = 0;
const uniq = (name) => `${name}-${process.pid}-${(seq += 1)}`;

function makeRepo(name = 'proj') {
  const dir = join(sandbox, uniq(name));
  mkdirSync(dir, {recursive: true});
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'config', 'user.name', 'test');
  git(dir, 'config', 'user.email', 'test@example.com');
  git(dir, 'config', 'core.hooksPath', join(sandbox, 'no-hooks'));
  writeFileSync(join(dir, 'old.txt'), 'old\n');
  git(dir, 'add', 'old.txt');
  git(dir, 'commit', '-q', '-m', 'first');
  return dir;
}

const makeHome = (name = 'home') => {
  const dir = join(sandbox, uniq(name));
  mkdirSync(dir, {recursive: true});
  return dir;
};

const jsonl = (rows) => `${rows.map((r) => JSON.stringify(r)).join('\n')}\n`;
const iso = (ms) => new Date(ms).toISOString();

// ───────── 클로드 기록 줄 만들기 ─────────
const LIMIT_TEXT = "You've hit your 5-hour limit · resets 11:30pm (Asia/Seoul)";
const cu = (text, ts = '2026-12-11T10:00:00.000Z') => ({type: 'user', timestamp: ts, message: {role: 'user', content: [{type: 'text', text}]}});
const ca = (text, ts = '2026-12-11T10:00:05.000Z', model = 'claude-opus-5-5') => ({type: 'assistant', timestamp: ts, message: {model, role: 'assistant', content: [{type: 'text', text}]}});
const cTool = (ts = '2026-12-11T10:00:06.000Z') => ({type: 'assistant', timestamp: ts, message: {model: 'claude-opus-5-5', role: 'assistant', content: [{type: 'tool_use', id: 'toolu_1', name: 'Bash', input: {command: 'ls'}}]}});
const cResult = (ts = '2026-12-11T10:00:07.000Z') => ({type: 'user', timestamp: ts, message: {role: 'user', content: [{type: 'tool_result', tool_use_id: 'toolu_1', content: 'ok'}]}});
const cErr = (ts = '2026-12-11T10:00:08.000Z') => ({
  type: 'assistant', timestamp: ts, isApiErrorMessage: true, error: 'rate_limit',
  message: {model: '<synthetic>', role: 'assistant', content: [{type: 'text', text: LIMIT_TEXT}]},
});
const noise = [{type: 'last-prompt', sessionId: 's'}, {type: 'ai-title', aiTitle: '제목'}, {type: 'system', subtype: 'stop_hook_summary', timestamp: '2026-12-11T10:00:09.000Z'}];

// ───────── 제미나이 기록 줄 만들기 ─────────
const gUser = (text, projectDir = 'C:\\x\\y', ts = '2026-12-11T10:00:00Z') => ({
  type: 'USER_INPUT', status: 'DONE', created_at: ts,
  content: `<USER_REQUEST>\n${text}\n</USER_REQUEST>\n<ADDITIONAL_METADATA>\nThe current local time is: 2026-12-11T19:00:00+09:00.\nActive Document: ${projectDir}\\data\\a.md (LANGUAGE_UNSPECIFIED)\n</ADDITIONAL_METADATA>`,
});
const gPlan = (content, ts = '2026-12-11T10:00:05Z', tool_calls = null) => ({type: 'PLANNER_RESPONSE', status: 'DONE', created_at: ts, model: 'gemini-4-hydrogen-medium', content, ...(tool_calls ? {tool_calls} : {})});
const gGeneric = (ts = '2026-12-11T10:00:06Z') => ({type: 'GENERIC', status: 'DONE', created_at: ts, content: '도구 결과'});
const gErr = (ts = '2026-12-11T10:00:07Z') => ({type: 'ERROR_MESSAGE', status: 'DONE', created_at: ts, content: '503 자리 없음(MODEL_CAPACITY_EXHAUSTED)'});

function writeClaudeConv(home, projectDir, session, rows, mtimeMs = Date.now()) {
  const dir = join(home, '.claude', 'projects', String(projectDir).replace(/[^A-Za-z0-9]/g, '-'));
  mkdirSync(dir, {recursive: true});
  const path = join(dir, `${session}.jsonl`);
  writeFileSync(path, jsonl(rows));
  utimesSync(path, new Date(mtimeMs), new Date(mtimeMs));
  return path;
}

function writeGeminiConv(home, id, rows, mtimeMs = Date.now(), rawText = null) {
  const dir = join(home, '.gemini', 'antigravity', 'brain', id, '.system_generated', 'logs');
  mkdirSync(dir, {recursive: true});
  const path = join(dir, 'transcript.jsonl');
  writeFileSync(path, rawText ?? jsonl(rows));
  utimesSync(path, new Date(mtimeMs), new Date(mtimeMs));
  return path;
}

const tmpFile = (name, rows) => {
  const path = join(sandbox, uniq(name));
  writeFileSync(path, jsonl(rows));
  return path;
};

const SECTION_TITLES = ['## 대표님 마지막 요청', '## 마지막 답(앞부분)', '## 이번 대화에서 바꾼 파일', '## 아직 안 올린 것', '## 켜 둔 시간 기록 · 기다리는 길 안내', '## 넘겨받는 AI가 할 일'];
const noSpawn = () => ({unref() {}});

// ───────── 1. quoteForNote ─────────

test('quoteForNote: 여러 줄을 한 줄 백틱으로, 위험한 글자를 바꾸고, 400자에서 자른다', () => {
  assert.equal(quoteForNote('첫 줄\n둘째 줄\r\n\r\n셋째 줄'), '`첫 줄 / 둘째 줄 / 셋째 줄`');
  const q = quoteForNote('백틱 `x` 링크 [글](http://a.b) 메일 test.user+1@example.com 키 AIzaSyA1234567890abcdefghijKLMN sk-abcdefghijklmnopqrstu1234');
  assert.equal(q.startsWith('`') && q.endsWith('`'), true);
  assert.equal(q.slice(1, -1).includes('`'), false, '안쪽 백틱은 작은따옴표로');
  assert.ok(q.includes('[글] (http://a.b)'), '](는 ] (로');
  assert.ok(!q.includes('@example.com') && !q.includes('AIza') && !q.includes('sk-abc'), q);
  assert.equal((q.match(/\[가림\]/g) || []).length, 3, '이메일 1 + 키 2');
  const long = quoteForNote('가'.repeat(401));
  assert.equal(long, `\`${'가'.repeat(400)}…\``);
  assert.equal(quoteForNote('가'.repeat(400)), `\`${'가'.repeat(400)}\``, '400자는 그대로');
  assert.equal(quoteForNote(''), '(없음)');
  assert.equal(quoteForNote('  \n  '), '(없음)');
  assert.equal(quoteForNote(null), '(없음)');
  // 커밋 검사의 완료 표현 검사는 백틱 안을 뺀다
  const line = `- 멈춘 까닭: x — ${quoteForNote('완벽하게 100% 완료했다고 말함')}`;
  assert.deepEqual(findClaimWords(line), []);
  const note = buildNote({ai: 'claude', model: 'm', pc: 'PC', at: new Date(), reason: 'r', reasonDetail: '완벽', session: 's', transcriptPath: '/t', lastRequest: '완벽하게 해 줘', lastAnswer: '무결점입니다', changedFiles: ['a.txt'], unsaved: [], unpushed: ['abc1234 완벽한 커밋']});
  for (const l of note.split('\n')) assert.deepEqual(findClaimWords(l), [], l);
});

// ───────── 2·3. 기록 읽기 ─────────

test('readConversation(클로드): 오류로 끝남·도구 부르기로 끝남·글 답으로 끝남', () => {
  const errPath = tmpFile('c-err.jsonl', [cu('쪽지 만들어 줘'), ca('네, 시작합니다'), cu('<system-reminder>알림뿐</system-reminder>'), cResult(), ca('중간 답 하나', '2026-12-11T10:00:07.500Z'), cErr(), ...noise]);
  const err = readConversation(errPath, {ai: 'claude'});
  assert.equal(err.ok, true);
  assert.equal(err.endState, 'error');
  assert.equal(err.errorText, LIMIT_TEXT);
  assert.equal(err.errorCode, 'rate_limit');
  assert.equal(err.model, 'claude-opus-5-5', '모델은 <synthetic>이 아닌 마지막 assistant');
  assert.equal(err.lastRequest, '쪽지 만들어 줘', '시스템 알림뿐인 user 줄·tool_result 줄은 요청이 아니다');
  assert.equal(err.lastAnswer, '중간 답 하나', '오류 줄은 답이 아니다');
  assert.equal(err.firstAt, '2026-12-11T10:00:00.000Z');
  assert.equal(err.lastAt, '2026-12-11T10:00:09.000Z');

  const tool = readConversation(tmpFile('c-tool.jsonl', [cu('파일 읽어 줘'), ca('읽겠습니다'), cTool(), ...noise]), {ai: 'claude'});
  assert.equal(tool.endState, 'interrupted');
  const afterResult = readConversation(tmpFile('c-result.jsonl', [cu('파일 읽어 줘'), cTool(), cResult()]), {ai: 'claude'});
  assert.equal(afterResult.endState, 'interrupted', 'tool_result 뒤에 답이 없으면 멈춘 것');
  const onlyAsk = readConversation(tmpFile('c-ask.jsonl', [cu('안녕')]), {ai: 'claude'});
  assert.equal(onlyAsk.endState, 'interrupted', '요청만 있고 답이 없음');

  const fin = readConversation(tmpFile('c-final.jsonl', [cu('안녕'), cTool(), cResult(), ca('끝났습니다', '2026-12-11T10:00:10.000Z'), ...noise]), {ai: 'claude'});
  assert.equal(fin.endState, 'final');
  assert.equal(fin.lastAnswer, '끝났습니다');
  assert.equal(fin.lastRequest, '안녕');

  const stopped = readConversation(tmpFile('c-esc.jsonl', [cu('하던 일'), ca('하는 중'), cu('[Request interrupted by user]')]), {ai: 'claude'});
  assert.equal(stopped.endState, 'final', '대표님이 직접 멈춘 것은 쪽지 대상이 아니다');
  assert.equal(stopped.lastRequest, '하던 일');

  const bad = readConversation(tmpFile('c-bad.jsonl', [{type: 'last-prompt'}, {type: 'ai-title'}]), {ai: 'claude'});
  assert.equal(bad.ok, false);
  assert.equal(readConversation(join(sandbox, 'nope.jsonl'), {ai: 'claude'}).ok, false);
});

test('readConversation(클로드): 큰 기록은 끝부분만 읽고도 같은 판정을 한다', () => {
  const filler = ca('채움 글 '.repeat(200));
  const rows = [cu('아주 처음 요청', '2026-12-11T09:00:00.000Z')];
  for (let i = 0; i < 1500; i += 1) rows.push(filler);
  rows.push(cu('마지막 요청', '2026-12-11T10:00:00.000Z'), cErr());
  const path = tmpFile('c-big.jsonl', rows);
  assert.ok(readFileSync(path).length > 600 * 1024, '512KB보다 커야 시험이 된다');
  const big = readConversation(path, {ai: 'claude'});
  assert.equal(big.endState, 'error');
  assert.equal(big.lastRequest, '마지막 요청');
  assert.equal(big.firstAt, '2026-12-11T09:00:00.000Z', '첫 시각은 앞부분에서 읽는다');
});

test('readConversation(제미나이): 오류·도구 부르기·글 답, 아는 줄이 없으면 ok:false', () => {
  const err = readConversation(tmpFile('g-err.jsonl', [gUser('하던 요청'), gPlan('답 앞부분'), gErr(), {type: 'SYSTEM_MESSAGE', content: 's'}]), {ai: 'gemini'});
  assert.equal(err.ok, true);
  assert.equal(err.endState, 'error');
  assert.match(err.errorText, /503 자리 없음/);
  assert.equal(err.lastRequest, '하던 요청', '<USER_REQUEST> 안쪽 글만');
  assert.equal(err.lastAnswer, '답 앞부분');
  assert.equal(err.model, 'gemini-4-hydrogen-medium');
  assert.equal(err.firstAt, '2026-12-11T10:00:00Z');

  assert.equal(readConversation(tmpFile('g-gen.jsonl', [gUser('요청'), gPlan('', undefined, [{name: 'run_command'}]), gGeneric()]), {ai: 'gemini'}).endState, 'interrupted');
  assert.equal(readConversation(tmpFile('g-tool.jsonl', [gUser('요청'), gPlan('', undefined, [{name: 'run_command'}])]), {ai: 'gemini'}).endState, 'interrupted', '도구를 부른 PLANNER_RESPONSE');
  assert.equal(readConversation(tmpFile('g-user.jsonl', [gUser('요청')]), {ai: 'gemini'}).endState, 'interrupted', 'USER_INPUT으로 끝남');
  const fin = readConversation(tmpFile('g-fin.jsonl', [gUser('요청'), gGeneric(), gPlan('마지막 답입니다'), {type: 'EPHEMERAL_MESSAGE', content: 'e'}, {type: 'CHECKPOINT', content: 'c'}]), {ai: 'gemini'});
  assert.equal(fin.endState, 'final');
  assert.equal(fin.lastAnswer, '마지막 답입니다');

  const unknown = readConversation(tmpFile('g-unknown.jsonl', [{kind: 'other'}, {foo: 1}]), {ai: 'gemini'});
  assert.equal(unknown.ok, false);
  const empty = join(sandbox, uniq('g-empty.jsonl'));
  writeFileSync(empty, '');
  const emptyConv = readConversation(empty, {ai: 'gemini'});
  assert.equal(emptyConv.ok, false);
  assert.equal(emptyConv.empty, true, '빈 파일은 기록 모양이 바뀐 것과 구별한다');
});

// ───────── 2026-12-14 넘겨받기 훈련에서 나온 두 오작동 ─────────
const cAskTool = (names, ts = '2026-12-11T10:00:06.000Z') => ({type: 'assistant', timestamp: ts, message: {model: 'claude-opus-5-5', role: 'assistant', content: names.map((name, i) => ({type: 'tool_use', id: `toolu_q${i}`, name, input: {}}))}});

test('질문 창·계획 승인을 띄우고 대표님 답을 기다리는 대화는 하다 멈춘 것이 아니다(2026-12-14 훈련: 질문 띄운 제미나이 대화가 쪽지로 잡힘)', () => {
  assert.deepEqual([...WAITING_FOR_USER_TOOLS], ['AskUserQuestion', 'ExitPlanMode', 'ask_question', 'exit_plan_mode']);
  // 클로드: 질문 창만 띄우고 끝 → 기다리는 중
  assert.equal(readConversation(tmpFile('c-q.jsonl', [cu('시작해'), ca('브리핑입니다'), cAskTool(['AskUserQuestion']), ...noise]), {ai: 'claude'}).endState, 'final');
  assert.equal(readConversation(tmpFile('c-plan.jsonl', [cu('계획 세워 줘'), cAskTool(['ExitPlanMode'])]), {ai: 'claude'}).endState, 'final');
  // 질문과 다른 도구를 같이 불렀으면 일하던 중이다
  assert.equal(readConversation(tmpFile('c-qmix.jsonl', [cu('시작해'), cAskTool(['AskUserQuestion', 'Bash'])]), {ai: 'claude'}).endState, 'interrupted');
  // 대표님이 답한 뒤(tool_result) 답 없이 멈췄으면 멈춘 것
  assert.equal(readConversation(tmpFile('c-qans.jsonl', [cu('시작해'), cAskTool(['AskUserQuestion']), cResult()]), {ai: 'claude'}).endState, 'interrupted');
  // 제미나이: ask_question·exit_plan_mode만 부르고 끝 → 기다리는 중
  assert.equal(readConversation(tmpFile('g-q.jsonl', [gUser('시작해'), gPlan('브리핑입니다', undefined, [{name: 'ask_question', args: {}}])]), {ai: 'gemini'}).endState, 'final');
  assert.equal(readConversation(tmpFile('g-plan.jsonl', [gUser('계획'), gPlan('', undefined, [{name: 'exit_plan_mode'}])]), {ai: 'gemini'}).endState, 'final');
  assert.equal(readConversation(tmpFile('g-qmix.jsonl', [gUser('시작해'), gPlan('', undefined, [{name: 'ask_question'}, {name: 'run_command'}])]), {ai: 'gemini'}).endState, 'interrupted');
  assert.equal(readConversation(tmpFile('g-qans.jsonl', [gUser('시작해'), gPlan('', undefined, [{name: 'ask_question'}]), gGeneric()]), {ai: 'gemini'}).endState, 'interrupted', '답(GENERIC) 뒤에 멈춤');

  // 시작 훅: 질문을 띄우고 20분째 기다리는 상대 대화에는 쪽지를 쓰지 않는다
  const repo = makeRepo();
  const home = makeHome();
  const nowMs = Date.now();
  writeGeminiConv(home, 'gem-wait', [gUser('시작해', repo), gPlan('브리핑', undefined, [{name: 'ask_question'}])], nowMs - 20 * 60 * 1000);
  assert.deepEqual(scanStart({me: 'claude', projectDir: repo, home, now: new Date(nowMs), git: quickGit(repo), pc: 'TESTPC'}), {line: '', rel: null});
  const home2 = makeHome();
  writeClaudeConv(home2, repo, 'claude-wait', [cu('시작해'), cAskTool(['AskUserQuestion'])], nowMs - 20 * 60 * 1000);
  assert.deepEqual(scanStart({me: 'gemini', projectDir: repo, home: home2, now: new Date(nowMs), git: quickGit(repo), pc: 'TESTPC'}), {line: '', rel: null});
  assert.equal(listNotes(repo).length, 0);
});

test('changedInWindow·scanStart: 대화가 멈춘 뒤 다른 AI·훅이 고친 파일·커밋은 그 대화 몫이 아니다(2026-12-14 훈련: 쪽지가 남의 변경으로 "이 PC에서"가 됨)', () => {
  assert.equal(WINDOW_GRACE_SEC, 60);
  const repo = makeRepo();
  const nowMs = Date.now();
  const sinceMs = nowMs - 3600 * 1000;
  const untilMs = nowMs - 10 * 60 * 1000;
  writeFileSync(join(repo, 'during.txt'), 'd\n');
  utimesSync(join(repo, 'during.txt'), new Date(nowMs - 30 * 60 * 1000), new Date(nowMs - 30 * 60 * 1000));
  writeFileSync(join(repo, 'after.txt'), 'a\n'); // 멈춘 뒤(지금) 다른 쪽이 고침
  writeFileSync(join(repo, 'signed-after.txt'), 's\n');
  git(repo, 'add', 'signed-after.txt');
  git(repo, 'commit', '-q', '-m', '멈춘 뒤 다른 대화의 커밋', '-m', 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>');
  const w = changedInWindow({projectDir: repo, git: quickGit(repo), sinceMs, untilMs});
  assert.deepEqual(w.changedFiles, ['during.txt'], JSON.stringify(w));
  assert.deepEqual(w.unsaved, ['during.txt']);
  const open = changedInWindow({projectDir: repo, git: quickGit(repo), sinceMs});
  for (const f of ['during.txt', 'after.txt', 'signed-after.txt']) assert.ok(open.changedFiles.includes(f), `끝을 안 주면(멈춘 순간 훅) 지금까지: ${JSON.stringify(open)}`);

  // 시작 훅 끝단: 20분 전에 멈춘 제미나이 대화 + 지금 고친 파일 → 쪽지에 안 적히고 "어느 PC에서나"
  const repo2 = makeRepo();
  const home = makeHome();
  writeGeminiConv(home, 'gem-stop', [gUser('일해 줘', repo2), gPlan('', undefined, [{name: 'run_command'}]), gGeneric()], nowMs - 20 * 60 * 1000);
  writeFileSync(join(repo2, 'hook-later.txt'), 'h\n');
  const r = scanStart({me: 'claude', projectDir: repo2, home, now: new Date(nowMs), git: quickGit(repo2), pc: 'TESTPC'});
  assert.match(r.line, /^🤝 다른 AI\(제미나이\)가 하다 멈춘 일: 답이 끝나기 전에 20분째 멈춤/);
  const note = readFileSync(join(repo2, r.rel), 'utf8');
  assert.ok(!note.includes('hook-later.txt'), note);
  assert.match(note, /- 이어 갈 곳: 어느 PC에서나/);
});

// ───────── 4. 5-1 클로드 멈춘 순간 훅 ─────────

test('handleStopFailure: 쪽지 1개·틀 그대로, 보조 에이전트 안은 안 씀, 같은 대화는 다시 안 씀', () => {
  const repo = makeRepo();
  const transcript = tmpFile('stopfail.jsonl', [cu('쪽지 시험 요청', '2026-12-11T10:00:00.000Z'), ca('하는 중입니다'), cErr()]);
  const pushes = [];
  const spawnFn = (...args) => { pushes.push(args); return {unref() {}}; };
  const input = JSON.stringify({session_id: 'sess-1', transcript_path: transcript, hook_event_name: 'StopFailure', error: 'rate_limit', error_details: LIMIT_TEXT, last_assistant_message: LIMIT_TEXT, cwd: repo});
  writeFileSync(join(repo, 'dirty.txt'), 'x\n'); // 안 올린 파일이 있으면 "이 PC에서"
  const opts = {projectDir: repo, home: makeHome(), pc: 'TESTPC', now: new Date('2026-12-11T10:05:00.000Z'), git: quickGit(repo), spawnFn};
  const r = handleStopFailure(input, opts);
  assert.equal(r.wrote, true);
  assert.equal(openNotes(repo).length, 1);
  const text = readFileSync(join(repo, r.rel), 'utf8');
  assert.match(text, /^# 하던 일 쪽지 · 클로드 claude-opus-5-5 · TESTPC · 2026-12-11 19:05\n/);
  assert.ok(text.includes('- 상태: 열림'));
  for (const title of SECTION_TITLES) assert.ok(text.includes(title), `절 제목 ${title}`);
  assert.match(text, /- 멈춘 까닭: rate_limit — `You've hit your 5-hour limit/);
  assert.match(text, /- 대화: sess-1 · 기록 `.*stopfail\.jsonl-[^`]*`/);
  assert.match(text, /- 이어 갈 곳: 이 PC\(TESTPC\)에서 — 저장·올리지 않은 변경이 이 PC에만 있다/);
  assert.match(text, /- 만든 길: stop-hook/);
  assert.match(text, /## 대표님 마지막 요청\n`쪽지 시험 요청`/);
  assert.match(text, /## 마지막 답\(앞부분\)\n`하는 중입니다`/);
  assert.match(text, /- `dirty\.txt`/, '대화 시작 뒤 새로 만든 파일은 바꾼 파일');
  assert.match(r.rel, /^knowledge\/handoff\/work-notes\/2026-12-11-1905-TESTPC-claude\.md$/);
  assert.equal(pushes.length, 1, '뒤에서 도는 올리기 자식 프로세스를 띄움');
  assert.ok(pushes[0][1].includes('--push') && pushes[0][1].includes(r.rel));
  assert.equal(pushes[0][2].detached, true);
  assert.equal(pushes[0][2].stdio, 'ignore');

  const again = handleStopFailure(input, opts);
  assert.equal(again.wrote, false);
  assert.equal(again.skipped, 'same-session');
  assert.equal(listNotes(repo).length, 1);
  assert.equal(pushes.length, 1, '새로 안 썼으면 올리기도 안 띄운다');

  const sub = handleStopFailure(JSON.stringify({session_id: 'sess-2', transcript_path: transcript, error: 'rate_limit', agent_id: 'agent-9'}), opts);
  assert.equal(sub.wrote, false);
  assert.equal(listNotes(repo).length, 1, '보조 에이전트 안의 멈춤은 안 쓴다');

  const garbage = handleStopFailure('이건 JSON이 아님', opts);
  assert.equal(garbage.wrote, false, '깨진 입력도 던지지 않는다');

  const noTranscript = handleStopFailure(JSON.stringify({session_id: 'sess-3', error: 'server_error'}), {...opts, now: new Date('2026-12-11T10:06:00.000Z')});
  assert.equal(noTranscript.wrote, true, '기록을 못 읽어도 쪽지는 쓴다');
  assert.match(readFileSync(join(repo, noTranscript.rel), 'utf8'), /## 대표님 마지막 요청\n\(없음\)/);
});

// ───────── 5. 5-1 제미나이 Stop 훅 ─────────

test('handleGeminiStop: 한도·오류 4가지만 쓰고 정상·직접 멈춤은 안 쓴다', () => {
  const repo = makeRepo();
  const home = makeHome();
  const transcript = tmpFile('gstop.jsonl', [gUser('제미나이 요청'), gPlan('제미나이 답')]);
  const base = {conversationId: 'conv-g', transcriptPath: transcript, lastUserInput: '제미나이 요청', modelName: 'Gemini 4 Neon (XHigh)', hookEventName: 'Stop'};
  const opts = {projectDir: repo, home, pc: 'TESTPC', now: new Date('2026-12-11T10:05:00.000Z'), git: quickGit(repo), spawnFn: noSpawn};
  for (const reason of ['NO_TOOL_CALL', 'USER_CANCELED', 'TERMINAL_STEP_TYPE', 'INJECTED_RESPONSE']) {
    assert.equal(handleGeminiStop(JSON.stringify({...base, conversationId: `c-${reason}`, terminationReason: reason}), opts).wrote, false, reason);
  }
  assert.equal(listNotes(repo).length, 0);
  for (const reason of ['MAX_TOKEN_BUDGET_EXCEEDED', 'ERROR', 'MAX_INVOCATIONS', 'MAX_FORCED_INVOCATIONS']) {
    const r = handleGeminiStop(JSON.stringify({...base, conversationId: `c-${reason}`, terminationReason: reason, error: reason === 'ERROR' ? '스트림 끊김' : undefined}), {...opts, now: new Date(Date.parse('2026-12-11T10:05:00.000Z') + listNotes(repo).length * 60000)});
    assert.equal(r.wrote, true, reason);
  }
  assert.equal(listNotes(repo).length, 4);
  const one = listNotes(repo).find((n) => n.session === 'c-ERROR');
  assert.equal(one.ai, 'gemini');
  assert.equal(one.reason, 'ERROR');
  const text = readFileSync(join(repo, one.rel), 'utf8');
  assert.match(text, /^# 하던 일 쪽지 · 제미나이 Gemini 4 Neon \(XHigh\) · TESTPC · /);
  assert.match(text, /- 멈춘 까닭: ERROR — `스트림 끊김`/);
  assert.match(text, /## 대표님 마지막 요청\n`제미나이 요청`/);
  assert.match(text, /## 마지막 답\(앞부분\)\n`제미나이 답`/);
});

// ───────── 6. 바뀐 파일 ─────────

test('changedInWindow: 대화 시작 뒤 고친 것·AI 커밋은 changedFiles, 시작 전부터 바뀐 것·자동 기록·지도 산출물은 어디에도 없음(검사 지적 1)', () => {
  const repo = makeRepo();
  const nowMs = Date.now();
  const sinceMs = nowMs - 3600 * 1000;
  // 시작 전부터 바뀐 파일(수정 시각을 2시간 전으로)
  writeFileSync(join(repo, 'old.txt'), 'changed before\n');
  utimesSync(join(repo, 'old.txt'), new Date(nowMs - 7200 * 1000), new Date(nowMs - 7200 * 1000));
  // 대화 중 새로 만든 파일
  writeFileSync(join(repo, 'new.txt'), 'new\n');
  // 자동 기록·쪽지 폴더
  mkdirSync(join(repo, 'data', 'youtube'), {recursive: true});
  writeFileSync(join(repo, 'data', 'youtube', 'x.json'), '{}');
  mkdirSync(join(repo, NOTE_DIR), {recursive: true});
  writeFileSync(join(repo, NOTE_DIR, 'other.md'), '# 쪽지\n');
  // 서명 있는 커밋과 없는 커밋
  writeFileSync(join(repo, 'signed.txt'), 's\n');
  git(repo, 'add', 'signed.txt');
  git(repo, 'commit', '-q', '-m', '서명 있는 커밋', '-m', 'Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>');
  writeFileSync(join(repo, 'plain.txt'), 'p\n');
  git(repo, 'add', 'plain.txt');
  git(repo, 'commit', '-q', '-m', '서명 없는 커밋');
  const r = changedInWindow({projectDir: repo, git: quickGit(repo), sinceMs});
  assert.ok(r.changedFiles.includes('new.txt'), JSON.stringify(r));
  assert.ok(r.changedFiles.includes('signed.txt'), '서명 있는 커밋의 파일');
  assert.ok(!r.changedFiles.includes('plain.txt'), '서명 없는 커밋은 내 일이 아니다');
  assert.ok(!r.changedFiles.includes('old.txt'), '시작 전부터 바뀐 파일');
  assert.ok(r.unsaved.includes('new.txt'), '대화 중 바뀐 저장 안 한 파일');
  assert.ok(!r.unsaved.includes('old.txt'), '대화 전부터 남아 있던 변경은 저장 안 한 파일로 안 센다(검사 지적 1)');
  for (const list of [r.changedFiles, r.unsaved, r.unpushed]) {
    assert.ok(!list.some((p) => String(p).startsWith('data/') || String(p).startsWith(NOTE_DIR)), `자동 기록·쪽지 폴더가 보임: ${JSON.stringify(list)}`);
  }
  assert.deepEqual(r.unpushed, [], '원격이 없으면 빈 목록');

  // 올리지 않은 커밋: 원격을 만들고 푸시한 뒤 커밋 하나 더
  const remote = join(sandbox, uniq('remote.git'));
  git(sandbox, 'init', '-q', '--bare', '-b', 'main', remote);
  git(repo, 'remote', 'add', 'origin', remote);
  git(repo, 'push', '-q', '-u', 'origin', 'main');
  writeFileSync(join(repo, 'later.txt'), 'l\n');
  git(repo, 'add', 'later.txt');
  git(repo, 'commit', '-q', '-m', '아직 안 올린 커밋');
  const r2 = changedInWindow({projectDir: repo, git: quickGit(repo), sinceMs});
  assert.equal(r2.unpushed.length, 1);
  assert.match(r2.unpushed[0], /^[0-9a-f]{7,} 아직 안 올린 커밋$/);

  // 12줄을 넘으면 "외 N개"
  for (let i = 0; i < 14; i += 1) writeFileSync(join(repo, `many-${i}.txt`), 'm\n');
  const r3 = changedInWindow({projectDir: repo, git: quickGit(repo), sinceMs});
  assert.equal(r3.unsaved.length, 13);
  assert.match(r3.unsaved.at(-1), /^외 \d+개$/);
  const note = buildNote({ai: 'claude', model: 'm', pc: 'PC', at: new Date(), reason: 'r', reasonDetail: 'd', session: 's', transcriptPath: '/t', lastRequest: 'q', lastAnswer: 'a', ...r3});
  assert.match(note, new RegExp(`- 저장 안 한 파일\\(이 대화 동안 바뀜\\) ${14 + 1}개`), '외 N개까지 합쳐 센다(new.txt + many 14)');

  const clean = makeRepo('clean');
  const cleanNote = buildNote({ai: 'claude', model: 'm', pc: 'PC', at: new Date(), reason: 'r', reasonDetail: 'd', session: 's', transcriptPath: '/t', lastRequest: 'q', lastAnswer: 'a', ...changedInWindow({projectDir: clean, git: quickGit(clean), sinceMs})});
  assert.match(cleanNote, /- 이어 갈 곳: 어느 PC에서나/);
  assert.match(cleanNote, /## 이번 대화에서 바꾼 파일\n- \(없음\)/);

  // 실제 이 PC 모양 흉내(검사 지적 1): 대화 전부터 있던 추적 안 하는 영상 찌꺼기 + 대화 중 훅이 고친 활동 기록·지도 산출물 → 어느 PC에서나
  mkdirSync(join(clean, 'videos', 'ep1', 'assets', 'fonts'), {recursive: true});
  writeFileSync(join(clean, 'videos', 'ep1', 'assets', 'fonts', 'NotoSansKR-VF.ttf'), 'font');
  utimesSync(join(clean, 'videos', 'ep1', 'assets', 'fonts', 'NotoSansKR-VF.ttf'), new Date(nowMs - 86400 * 1000), new Date(nowMs - 86400 * 1000));
  mkdirSync(join(clean, 'knowledge', 'activity'), {recursive: true});
  writeFileSync(join(clean, 'knowledge', 'activity', 'PC.jsonl'), '{}\n');
  mkdirSync(join(clean, 'knowledge', 'workflow-map'), {recursive: true});
  writeFileSync(join(clean, 'knowledge', 'workflow-map', 'ai-summary.md'), '# 지도\n');
  const busy = changedInWindow({projectDir: clean, git: quickGit(clean), sinceMs});
  assert.deepEqual([busy.unsaved, busy.changedFiles], [[], []], JSON.stringify(busy));
  assert.match(buildNote({ai: 'claude', pc: 'PC', at: new Date(), reason: 'r', session: 's', ...busy}), /- 이어 갈 곳: 어느 PC에서나/);
  // 올리지 않은 커밋만 있으면 쪽지를 올릴 때 함께 올라가므로 어느 PC에서나
  const pushedWithNote = buildNote({ai: 'claude', pc: 'PC', at: new Date(), reason: 'r', session: 's', unsaved: [], unpushed: ['abc1234 하던 커밋']});
  assert.match(pushedWithNote, /- 이어 갈 곳: 어느 PC에서나/);
  assert.match(pushedWithNote, /올리지 않은 커밋 1개: .*\(쪽지를 올릴 때 함께 올라감\)/);
  // 대화 중 고친 하던 파일이 저장 안 된 채 남으면 이 PC에서
  writeFileSync(join(clean, 'half.mjs'), 'half\n');
  assert.match(buildNote({ai: 'claude', pc: 'PC', at: new Date(), reason: 'r', session: 's', ...changedInWindow({projectDir: clean, git: quickGit(clean), sinceMs})}), /- 이어 갈 곳: 이 PC\(PC\)에서/);
});

// ───────── 7. 닫기 ─────────

test('closeNote·closeResumed·parseNote: 근거 8자 미만은 던지고, 닫으면 열린 목록에서 빠진다', () => {
  const repo = makeRepo();
  const fields = (session, at) => ({ai: 'claude', model: 'claude-opus-5-5', pc: 'TESTPC', at, reason: 'rate_limit', reasonDetail: LIMIT_TEXT, session, transcriptPath: '/t.jsonl', lastRequest: '요청', lastAnswer: '답', changedFiles: [], unsaved: [], unpushed: [], timers: ['time-20261211-1: `쪽지 만들기`'], slips: ['x.md: 구현 기다림']});
  const a = writeNote(repo, fields('sess-a', new Date('2026-12-11T10:00:00.000Z')));
  const b = writeNote(repo, fields('sess-b', new Date('2026-12-11T10:01:00.000Z')));
  assert.deepEqual(openNotes(repo).map((n) => n.session), ['sess-a', 'sess-b']);
  const p = parseNote(readFileSync(join(repo, a.rel), 'utf8'));
  assert.deepEqual({status: p.status, ai: p.ai, pc: p.pc, at: p.at, reason: p.reason, session: p.session, mustStayOnPc: p.mustStayOnPc}, {status: '열림', ai: 'claude', pc: 'TESTPC', at: '2026-12-11 19:00', reason: 'rate_limit', session: 'sess-a', mustStayOnPc: false});
  assert.match(readFileSync(join(repo, a.rel), 'utf8'), /- time-20261211-1: `쪽지 만들기`/);
  assert.match(readFileSync(join(repo, a.rel), 'utf8'), /- x\.md: 구현 기다림/);

  assert.throws(() => closeNote(repo, a.rel, '짧아요'), /8자/);
  assert.throws(() => closeNote(repo, a.rel, '   '), /8자/);
  assert.equal(openNotes(repo).length, 2, '던졌으면 안 닫힘');
  closeNote(repo, a.rel.split('/').pop(), '이어서 시험을 돌려 확인함', {now: new Date('2026-12-11T11:00:00.000Z')});
  assert.match(readFileSync(join(repo, a.rel), 'utf8'), /- 상태: 닫힘 · 2026-12-11 20:00 · `이어서 시험을 돌려 확인함`/);
  assert.deepEqual(openNotes(repo).map((n) => n.session), ['sess-b']);
  assert.throws(() => closeNote(repo, a.rel, '한 번 더 닫아 봄 시험'), /이미 닫힌/);
  assert.throws(() => closeNote(repo, 'nothing-here.md', '없는 쪽지를 닫아 봄'), /찾지 못/);

  // 닫힌 쪽지의 대화 번호로도 새로 쓰지 않는다
  assert.equal(writeNote(repo, fields('sess-a', new Date('2026-12-11T12:00:00.000Z'))).skipped, 'same-session');

  assert.deepEqual(closeResumed(repo, 'other-session'), [], '다른 대화 쪽지는 그대로');
  assert.deepEqual(closeResumed(repo, ''), []);
  assert.deepEqual(closeResumed(repo, 'sess-b'), [b.rel]);
  assert.match(readFileSync(join(repo, b.rel), 'utf8'), /- 상태: 닫힘 · .* · `같은 대화가 다시 이어짐`/);
  assert.equal(openNotes(repo).length, 0);
  assert.deepEqual(closeResumed(repo, 'sess-b'), [], '이미 닫혔으면 다시 닫지 않는다');

  // 같은 이름이 있으면 -2
  const used = new Set(['2026-12-11-1905-PC-claude.md']);
  assert.equal(noteFileName({at: new Date('2026-12-11T10:05:00.000Z'), pc: 'PC', ai: 'claude', exists: (n) => used.has(n)}), '2026-12-11-1905-PC-claude-2.md');
  assert.equal(noteFileName({at: new Date('2026-12-11T10:05:00.000Z'), pc: 'PC 이름!', ai: 'gemini'}), '2026-12-11-1905-PC-gemini.md');

  // 윈도우처럼 CRLF로 바뀐 쪽지도 읽고 닫는다
  const c = writeNote(repo, fields('sess-crlf', new Date('2026-12-11T13:00:00.000Z')));
  const crlf = readFileSync(join(repo, c.rel), 'utf8').replace(/\n/g, '\r\n');
  writeFileSync(join(repo, c.rel), crlf);
  assert.equal(parseNote(crlf).status, '열림');
  closeNote(repo, c.rel, 'CRLF 쪽지를 닫아 봄');
  assert.equal(openNotes(repo).some((n) => n.session === 'sess-crlf'), false);
});

// ───────── 8. 시작할 때 상대 AI 기록 읽기 ─────────

test('findOtherConversation: 제미나이 기록은 프로젝트 경로가 든 첫 것만, 클로드 하위 폴더는 무시', () => {
  const repo = makeRepo();
  const home = makeHome();
  const now = Date.now();
  writeGeminiConv(home, 'gem-other-project', [gUser('다른 프로젝트 일', 'C:\\Users\\someone\\else')], now - 60 * 1000); // 가장 최신인데 이 프로젝트 것이 아님
  writeGeminiConv(home, 'gem-this-old', [gUser('이 프로젝트 옛 일', repo)], now - 5 * 3600 * 1000);
  writeGeminiConv(home, 'gem-this-new', [gUser('이 프로젝트 새 일', repo)], now - 2 * 3600 * 1000);
  const hit = findOtherConversation({me: 'claude', projectDir: repo, home});
  assert.equal(hit.ai, 'gemini');
  assert.equal(hit.session, 'gem-this-new');
  assert.match(hit.transcriptPath, /gem-this-new/);
  // 프로젝트 이름만 닮은 경로는 같은 프로젝트가 아니다
  const home2 = makeHome();
  writeGeminiConv(home2, 'gem-lookalike', [gUser('닮은 경로', `${repo}-copy`)], now - 60 * 1000);
  assert.equal(findOtherConversation({me: 'claude', projectDir: repo, home: home2}), null);
  // 슬래시 모양이 달라도 찾는다(소문자·/ 로 맞춰 비교)
  const home3 = makeHome();
  writeGeminiConv(home3, 'gem-slash', null, now - 60 * 1000, `{"type":"USER_INPUT","content":"file:///${repo.replace(/\\/g, '/').toLowerCase()}/a.md"}\n`);
  assert.equal(findOtherConversation({me: 'claude', projectDir: repo, home: home3})?.session, 'gem-slash');

  const homeC = makeHome();
  writeClaudeConv(homeC, repo, 'claude-top', [cu('위 폴더 대화')], now - 3600 * 1000);
  const sub = join(homeC, '.claude', 'projects', repo.replace(/[^A-Za-z0-9]/g, '-'), 'sub');
  mkdirSync(sub, {recursive: true});
  const subPath = join(sub, 'x.jsonl');
  writeFileSync(subPath, jsonl([cu('보조 에이전트 대화')]));
  utimesSync(subPath, new Date(now - 60 * 1000), new Date(now - 60 * 1000));
  const c = findOtherConversation({me: 'gemini', projectDir: repo, home: homeC});
  assert.equal(c.ai, 'claude');
  assert.equal(c.session, 'claude-top', '하위 폴더 파일은 보조 에이전트라 제외');
  assert.equal(findOtherConversation({me: 'gemini', projectDir: repo, home: makeHome()}), null);
});

test('scanStart: 오류로 끝나면 쪽지+🤝 줄, 5분 멈춤은 무시·20분 멈춤은 쪽지, 이미 쪽지가 있거나 24시간이 지났거나 읽을 수 없으면', () => {
  assert.equal(IDLE_MIN, 15);
  assert.equal(RECENT_HOURS, 24);
  const nowMs = Date.now();
  const now = new Date(nowMs);
  const mk = () => ({repo: makeRepo(), home: makeHome()});
  const scan = ({repo, home}, me = 'claude') => scanStart({me, projectDir: repo, home, now, git: quickGit(repo), pc: 'TESTPC'});

  // 오류로 끝난 제미나이 대화
  const e = mk();
  writeGeminiConv(e.home, 'gem-err', [gUser('에러 난 요청', e.repo), gPlan('하던 답'), gErr()], nowMs - 3 * 60 * 1000);
  const r1 = scan(e);
  assert.match(r1.line, /^🤝 다른 AI\(제미나이\)가 하다 멈춘 일: 오류\(error\) `503 자리 없음/);
  assert.match(r1.line, /쪽지 knowledge\/handoff\/work-notes\/.+-TESTPC-gemini\.md\. 대표님께 먼저 알리고, 이어 가려면 쪽지와 원래 대화 끝부분을 읽는다\.$/);
  assert.equal(openNotes(e.repo).length, 1);
  const note = readFileSync(join(e.repo, r1.rel), 'utf8');
  assert.match(note, /- 만든 길: start-scan/);
  assert.match(note, /- 대화: gem-err · /);
  assert.match(note, /## 대표님 마지막 요청\n`에러 난 요청`/);
  assert.match(note, /^# 하던 일 쪽지 · 제미나이 gemini-4-hydrogen-medium · TESTPC · /);
  const again = scan(e);
  assert.deepEqual(again, {line: '', rel: null}, '이미 쪽지가 있는 대화면 안 쓴다');
  assert.equal(listNotes(e.repo).length, 1);

  // 5분 전에 멈춘(도구 부르고 답 없음) 대화: 아직 일하는 중일 수 있다
  const i5 = mk();
  writeGeminiConv(i5.home, 'gem-i5', [gUser('요청', i5.repo), gPlan('', undefined, [{name: 'run_command'}])], nowMs - 5 * 60 * 1000);
  assert.deepEqual(scan(i5), {line: '', rel: null});
  assert.equal(listNotes(i5.repo).length, 0);
  // 20분 전이면 쪽지
  const i20 = mk();
  writeGeminiConv(i20.home, 'gem-i20', [gUser('요청', i20.repo), gPlan('', undefined, [{name: 'run_command'}])], nowMs - 20 * 60 * 1000);
  const r20 = scan(i20);
  assert.match(r20.line, /^🤝 다른 AI\(제미나이\)가 하다 멈춘 일: 답이 끝나기 전에 20분째 멈춤 — 쪽지 /);
  assert.equal(openNotes(i20.repo)[0].reason, 'interrupted');
  // 정상으로 끝난 대화는 쪽지 대상이 아니다
  const fin = mk();
  writeGeminiConv(fin.home, 'gem-fin', [gUser('요청', fin.repo), gPlan('끝')], nowMs - 3 * 3600 * 1000);
  assert.deepEqual(scan(fin), {line: '', rel: null});
  // 25시간 전이면 안 한다
  const old = mk();
  writeGeminiConv(old.home, 'gem-old', [gUser('요청', old.repo), gErr()], nowMs - 25 * 3600 * 1000);
  assert.deepEqual(scan(old), {line: '', rel: null});
  // 읽을 수 없는 기록: 프로젝트 경로는 있지만 줄 모양을 모름
  const bad = mk();
  writeGeminiConv(bad.home, 'gem-bad', null, nowMs - 60 * 1000, `이건 JSON이 아니다 ${bad.repo}\n또 한 줄\n`);
  const rb = scan(bad);
  assert.match(rb.line, /^⚠️ 다른 AI\(제미나이\) 대화 기록을 못 읽음: .*gem-bad.*transcript\.jsonl — 기록 모양이 바뀌었을 수 있음\(scripts\/work-note\.mjs readConversation 고치기\)$/);
  assert.equal(listNotes(bad.repo).length, 0);
  // 상대 AI 기록이 아예 없으면 빈 값
  assert.deepEqual(scan(mk()), {line: '', rel: null});

  // 제미나이 쪽에서 시작하면 클로드 기록을 본다(한도에 걸린 줄)
  const cl = mk();
  writeClaudeConv(cl.home, cl.repo, 'claude-limit', [cu('클로드 요청'), ca('하던 답'), cErr()], nowMs - 2 * 60 * 1000);
  const rc = scan(cl, 'gemini');
  assert.match(rc.line, /^🤝 다른 AI\(클로드\)가 하다 멈춘 일: 오류\(rate_limit\) `You've hit your 5-hour limit/);
  const cn = openNotes(cl.repo)[0];
  assert.equal(cn.ai, 'claude');
  assert.equal(cn.session, 'claude-limit');
  assert.match(readFileSync(join(cl.repo, cn.rel), 'utf8'), /^# 하던 일 쪽지 · 클로드 claude-opus-5-5 · TESTPC · /);
});

// ───────── 9. 명령 줄 끝단 ─────────

test('명령 줄: --stop-failure는 5초 안에 끝나고 쪽지가 생기며, done으로 닫고, 제미나이 훅 출력은 늘 {}', () => {
  const repo = makeRepo();
  const home = makeHome();
  const transcript = tmpFile('cli.jsonl', [cu('명령 줄 시험'), ca('답'), cErr()]);
  const env = {...process.env, WORK_NOTE_PROJECT_DIR: repo, WORK_NOTE_HOME: home, WORK_NOTE_PC: 'CLIPC'};
  const run = (args, input) => spawnSync(process.execPath, [script, ...args], {cwd: repo, encoding: 'utf8', input, env, timeout: 20000}); // allow-literal: 자식 프로세스 시험 상한
  const started = Date.now();
  const r = run(['--stop-failure'], JSON.stringify({session_id: 'cli-1', transcript_path: transcript, error: 'rate_limit', error_details: LIMIT_TEXT}));
  const took = Date.now() - started;
  assert.equal(r.status, 0, r.stderr);
  assert.equal(r.stdout, '', '클로드 훅은 출력이 없다');
  assert.ok(took < 5000, `5초 안에 끝나야 함(걸린 시간 ${took}ms)`);
  const notes = openNotes(repo);
  assert.equal(notes.length, 1);
  assert.equal(notes[0].pc, 'CLIPC');
  assert.match(notes[0].name, /^\d{4}-\d{2}-\d{2}-\d{4}-CLIPC-claude\.md$/);
  assert.equal(existsSync(join(repoDir, NOTE_DIR, notes[0].name)), false, '이 저장소의 실제 쪽지 폴더에는 아무것도 안 쓴다');

  const list = run(['list']);
  assert.equal(list.status, 0);
  assert.match(list.stdout, /열린 하던 일 쪽지 1개/);

  const short = run(['done', notes[0].name, '--evidence=짧음']);
  assert.equal(short.status, 1);
  assert.match(short.stdout, /8자/);
  const done = run(['done', notes[0].name, '--evidence=이어서 시험을 돌려 확인함']);
  assert.equal(done.status, 0, done.stdout + done.stderr);
  assert.match(done.stdout, /닫음: knowledge\/handoff\/work-notes\//);
  assert.equal(openNotes(repo).length, 0);

  // 깨진 입력·보조 에이전트 안: 조용히 끝나고 아무것도 안 쓴다
  const broken = run(['--stop-failure'], '깨진 입력');
  assert.equal(broken.status, 0);
  assert.equal(broken.stdout, '');
  assert.equal(run(['--stop-failure'], JSON.stringify({session_id: 'cli-2', error: 'rate_limit', agent_id: 'a1'})).stdout, '');
  assert.equal(listNotes(repo).length, 1);

  // 제미나이: 출력은 늘 {}, 오류 이유만 쓴다
  const g1 = run(['--stop', '--agy'], JSON.stringify({terminationReason: 'NO_TOOL_CALL', conversationId: 'cli-g1', transcriptPath: transcript}));
  assert.equal(g1.stdout.trim(), '{}');
  const g2 = run(['--stop', '--agy'], JSON.stringify({terminationReason: 'USER_CANCELED', conversationId: 'cli-g2', transcriptPath: transcript}));
  assert.equal(g2.stdout.trim(), '{}');
  assert.equal(listNotes(repo).length, 1);
  const g3 = run(['--stop', '--agy'], JSON.stringify({terminationReason: 'MAX_TOKEN_BUDGET_EXCEEDED', conversationId: 'cli-g3', transcriptPath: join(sandbox, 'nothing.jsonl'), modelName: 'Gemini 4 Neon (XHigh)'}));
  assert.equal(g3.status, 0);
  assert.equal(g3.stdout.trim(), '{}');
  assert.equal(listNotes(repo).length, 2);
  const g4 = run(['--stop', '--agy'], '깨진 입력');
  assert.equal(g4.stdout.trim(), '{}');
  assert.equal(g4.status, 0);

  // 쪽지 폴더 밖 경로는 올리지 않는다
  const bad = run(['--push', 'package.json']);
  assert.equal(bad.status, 1);
});

test('실제 이 PC 쪽지 폴더는 시험이 건드리지 않는다', () => {
  const dir = join(repoDir, NOTE_DIR);
  const names = existsSync(dir) ? readdirSync(dir) : [];
  assert.ok(!names.some((n) => /TESTPC|CLIPC/.test(n)), `시험이 만든 쪽지가 실제 폴더에 보임: ${names.join(', ')}`);
});
