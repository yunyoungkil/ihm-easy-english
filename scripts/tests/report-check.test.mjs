// 보고 틀 검사 도구(scripts/report-check.mjs) 시험 — 2026-12-11 묶음 4-2.
// 임시 폴더·임시 git 저장소만 쓰고, 상태 파일은 REPORT_STATE_DIR(임시 폴더)로 보낸다. 실제 os.tmpdir()에는 아무것도 흩뿌리지 않는다.

import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, utimesSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import test, {after} from 'node:test';
import {fileURLToPath} from 'node:url';
import {
  ANY_BRIEFING_PATH_NAME,
  aiCommitsSince,
  buildBounce,
  checkBriefing,
  checkWorkReport,
  decideStop,
  endsWithQuestion,
  filesChanged,
  isBriefingSkipRequest,
  makeGit,
  parseHookInput,
  readClaudeLastAnswer,
  readGeminiLastAnswer,
  snapshotTree,
  statePaths,
  writeBriefingPending,
} from '../report-check.mjs';

const projectDir = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const script = join(projectDir, 'scripts', 'report-check.mjs');
const sandbox = mkdtempSync(join(tmpdir(), 'report-check-test-'));
process.env.REPORT_STATE_DIR = sandbox; // 이 시험 프로세스와 자식 프로세스 모두 임시 폴더로
after(() => rmSync(sandbox, {recursive: true, force: true}));

const GOOD_BRIEFING = [
  '업데이트를 요약해서 먼저 보고드립니다. 동기화 12/11 09:10 · 통계 ~12/10',
  '- 열린 메모: 버그 1개',
  '- 최근 7일 조회 1,234회, 구독 +5',
  '- 조사탭 데이터 보충: ===롱폼=== 주제 검색(수동 키워드) 조사해 주세요((( 영어 발음 ))) 필터(기간 최근 1년)',
].join('\n');
const EXPECT = {openMemos: true, researchDue: true, researchKeyword: '영어 발음'};

const GOOD_WORK = ['고쳤습니다.', '바꾼 파일: scripts/a.mjs', '실행한 확인 명령: npm test (# fail 0)', '확인하지 못한 것: 없음'].join('\n');

function tmpDir(name) {
  const dir = join(sandbox, `${name}-${Math.random().toString(36).slice(2, 8)}`);
  mkdirSync(dir, {recursive: true});
  return dir;
}

function run(args, input, extraEnv = {}) {
  return spawnSync(process.execPath, [script, ...args], {
    cwd: projectDir,
    encoding: 'utf8',
    input,
    env: {...process.env, REPORT_STATE_DIR: sandbox, ...extraEnv},
    timeout: 20000, // allow-literal: 자식 프로세스 시험 상한
  });
}

test('checkBriefing: 네 항목이 다 있는 브리핑은 빠진 것이 없다', () => {
  const r = checkBriefing(GOOD_BRIEFING, EXPECT);
  assert.deepEqual(r, {missing: [], unknown: []});
});

test('checkBriefing: 조사탭 요청문만 빠지면 그 항목만 걸린다', () => {
  const text = GOOD_BRIEFING.split('\n').slice(0, 3).join('\n');
  const r = checkBriefing(text, EXPECT);
  assert.equal(r.missing.length, 1);
  assert.match(r.missing[0], /조사탭 1단계 요청문/);
});

test('checkBriefing: 오늘 키워드와 다르면 걸린다', () => {
  const r = checkBriefing(GOOD_BRIEFING, {...EXPECT, researchKeyword: '영어 듣기'});
  assert.equal(r.missing.length, 1);
  assert.match(r.missing[0], /영어 듣기/);
});

test('checkBriefing: 시작 문구나 기준 시각이 빠지면 걸린다', () => {
  const noStart = GOOD_BRIEFING.replace('업데이트를 요약해서 먼저 보고드립니다.', '안녕하세요.');
  assert.match(checkBriefing(noStart, EXPECT).missing[0], /시작 문구/);
  const noTime = GOOD_BRIEFING.replace(/동기화 12\/11 09:10 · 통계 ~12\/10/, '');
  assert.match(checkBriefing(noTime.replace(/12\/1\d/g, ''), EXPECT).missing[0], /시작 문구/);
});

test('checkBriefing: 열린 메모가 없다고 했으면 메모를 보지 않고, 조사탭이 false·null이면 조사탭을 보지 않는다', () => {
  const noMemo = GOOD_BRIEFING.replace('열린 메모', '새 소식');
  assert.equal(checkBriefing(noMemo, {...EXPECT, openMemos: false}).missing.length, 0);
  assert.equal(checkBriefing(noMemo, EXPECT).missing.length, 1);
  const noResearch = GOOD_BRIEFING.split('\n').slice(0, 3).join('\n');
  assert.equal(checkBriefing(noResearch, {...EXPECT, researchDue: false}).missing.length, 0);
  assert.equal(checkBriefing(noResearch, {...EXPECT, researchDue: null}).missing.length, 0);
});

test('checkWorkReport: 세 칸이 다 있으면 0, 하나씩 빠지면 그 칸만', () => {
  assert.deepEqual(checkWorkReport(GOOD_WORK), []);
  assert.deepEqual(checkWorkReport(GOOD_WORK.replace('바꾼 파일', '고친 곳')), ['바꾼 파일']);
  assert.deepEqual(checkWorkReport(GOOD_WORK.replace('실행한 확인 명령', '돌린 것')), ['실행한 확인 명령과 출력 줄']);
  assert.deepEqual(checkWorkReport(GOOD_WORK.replace('확인하지 못한 것', '남은 것')), ['확인하지 못한 것']);
});

test('endsWithQuestion·isBriefingSkipRequest·buildBounce', () => {
  assert.equal(endsWithQuestion('작업했습니다.\n이대로 진행할까요?\n'), true);
  assert.equal(endsWithQuestion('작업했습니다.'), false);
  assert.equal(isBriefingSkipRequest('브리핑 생략하고 묶음 4 해'), true);
  assert.equal(isBriefingSkipRequest('묶음 4 해'), false);
  // bug-20261217-1: "하지마"를 못 알아들어 끝맺음 검사가 브리핑 항목을 요구했다
  assert.equal(isBriefingSkipRequest('지금 토큰 소모량이 정말 많은데 이유와 해결 방법 제시해줘. 오늘 브리핑은 하지마'), true);
  assert.equal(isBriefingSkipRequest('브리핑 하지 마'), true);
  assert.equal(isBriefingSkipRequest('오늘은 브리핑 안 해도 돼'), true);
  assert.equal(isBriefingSkipRequest('브리핑 스킵'), true);
  assert.equal(isBriefingSkipRequest('브리핑 해 줘'), false);
  const msg = buildBounce(['바꾼 파일'], ['briefing', 'work']);
  assert.match(msg, /^\[보고 틀 검사 · 한 번만\]/);
  assert.match(msg, /바꾼 파일/);
  assert.match(msg, /00-autonomous-briefing\.md 1·3절/);
  assert.match(msg, /AGENTS\.md 0번 1항/);
});

function writeGeminiTranscript(dir, rows, rawLines = []) {
  const path = join(dir, 'transcript.jsonl');
  const lines = rows.map((r) => JSON.stringify(r));
  writeFileSync(path, [...lines, ...rawLines].join('\n'), 'utf8');
  return path;
}

test('readGeminiLastAnswer: 마지막 요청 뒤 글 있는 마지막 답만 읽는다', () => {
  const dir = tmpDir('gem');
  const path = writeGeminiTranscript(dir, [
    {type: 'USER_INPUT', content: '첫 요청'},
    {type: 'PLANNER_RESPONSE', content: '이전 턴 답'},
    {type: 'USER_INPUT', content: '둘째 요청'},
    {type: 'PLANNER_RESPONSE', tool_calls: [{name: 'x'}]},
    {type: 'GENERIC', content: '도구 결과'},
    {type: 'PLANNER_RESPONSE', content: '이번 턴 마지막 답'},
  ]);
  assert.deepEqual(readGeminiLastAnswer(path), {text: '이번 턴 마지막 답', truncated: false});
});

test('readGeminiLastAnswer: 마지막 요청 뒤 답이 없으면 null, 깨진 줄·없는 파일은 견딘다', () => {
  const dir = tmpDir('gem');
  const path = writeGeminiTranscript(
    dir,
    [{type: 'USER_INPUT', content: 'a'}, {type: 'PLANNER_RESPONSE', content: '답'}, {type: 'USER_INPUT', content: 'b'}],
    ['{깨진 줄'],
  );
  assert.equal(readGeminiLastAnswer(path), null);
  const path2 = writeGeminiTranscript(
    dir,
    [{type: 'USER_INPUT', content: 'a'}],
    ['{깨진 줄', JSON.stringify({type: 'PLANNER_RESPONSE', content: '깨진 줄 뒤 답'})],
  );
  assert.equal(readGeminiLastAnswer(path2).text, '깨진 줄 뒤 답');
  assert.equal(readGeminiLastAnswer(join(dir, '없는파일.jsonl')), null);
});

test('readGeminiLastAnswer: 가운데가 잘린 답은 truncated, 가운데 항목은 확인 못 함·앞뒤 항목은 그대로 본다', () => {
  const dir = tmpDir('gem');
  const cut = `업데이트를 요약해서 먼저 보고드립니다. 동기화 12/11 09:10\n<truncated 4023 bytes>\n조사해 주세요((( 영어 발음 ))) 최근 1년`;
  const path = writeGeminiTranscript(dir, [{type: 'USER_INPUT', content: 'a'}, {type: 'PLANNER_RESPONSE', content: cut}]);
  const ans = readGeminiLastAnswer(path);
  assert.equal(ans.truncated, true);
  const r = checkBriefing(ans.text, EXPECT, {truncated: ans.truncated});
  assert.deepEqual(r.missing, []);
  assert.equal(r.unknown.length, 2); // 열린 메모·7일 추이는 확인 못 함
  // 잘린 기록 앞부분에 시작 문구가 없으면, 안내판에 밀려 잘린 자리로 들어갔을 수 있어 '확인 못 함'(12/11 메인 대조)
  const headMissing = checkBriefing(cut.replace('업데이트를 요약해서 먼저 보고드립니다.', ''), EXPECT, {truncated: true});
  assert.ok(!headMissing.missing.some((m) => /시작 문구/.test(m)));
  assert.ok(headMissing.unknown.some((m) => /시작 문구/.test(m)));
  const tailMissing = checkBriefing(cut.replace('조사해 주세요', ''), EXPECT, {truncated: true});
  assert.ok(tailMissing.missing.some((m) => /조사탭/.test(m)));
});

test('readClaudeLastAnswer: 마지막 진짜 요청 뒤 assistant 글 조각을 이어 붙인다', () => {
  const dir = tmpDir('cl');
  const path = join(dir, 't.jsonl');
  const rows = [
    {type: 'user', message: {role: 'user', content: '첫 요청'}},
    {type: 'assistant', message: {role: 'assistant', content: [{type: 'text', text: '이전 답'}]}},
    {type: 'user', message: {role: 'user', content: '둘째 요청'}},
    {type: 'assistant', message: {role: 'assistant', content: [{type: 'text', text: '찾아보겠습니다.'}, {type: 'tool_use', name: 'Bash'}]}},
    {type: 'user', message: {role: 'user', content: [{type: 'tool_result', content: '결과'}]}},
    {type: 'assistant', message: {role: 'assistant', content: [{type: 'text', text: '끝났습니다.'}]}},
  ];
  writeFileSync(path, rows.map((r) => JSON.stringify(r)).join('\n'), 'utf8');
  assert.deepEqual(readClaudeLastAnswer(path), {text: '찾아보겠습니다.\n끝났습니다.', truncated: false});
  assert.equal(readClaudeLastAnswer(join(dir, '없음.jsonl')), null);
});

test('decideStop: 브리핑 표시가 있는데 빠진 답이면 막고 빠진 항목 이름을 적는다', () => {
  const input = parseHookInput(JSON.stringify({session_id: 's', stop_hook_active: false}));
  const marker = {expect: EXPECT};
  const d = decideStop({input, briefingMarker: marker, answer: {text: '안녕하세요', truncated: false}});
  assert.equal(d.action, 'block');
  assert.deepEqual(d.kinds, ['briefing']);
  assert.match(d.message, /시작 문구/);
  assert.match(d.message, /최근 7일/);
  assert.equal(decideStop({input, briefingMarker: marker, answer: {text: GOOD_BRIEFING, truncated: false}}).action, 'pass');
});

test('decideStop: 이어서 도는 멈춤·보조 에이전트·제미나이 비정상 끝·이미 되돌린 턴·답 없음은 통과', () => {
  const bad = {text: '안녕하세요', truncated: false};
  const marker = {expect: EXPECT};
  const base = parseHookInput(JSON.stringify({session_id: 's'}));
  assert.equal(decideStop({input: {...base, stopActive: true}, briefingMarker: marker, answer: bad}).action, 'pass');
  assert.equal(decideStop({input: {...base, agentId: 'agent-1'}, briefingMarker: marker, answer: bad}).action, 'pass');
  const gem = parseHookInput(JSON.stringify({conversationId: 'g', terminationReason: 'MAX_TOKEN_BUDGET_EXCEEDED'}), {agy: true});
  assert.equal(decideStop({input: gem, briefingMarker: marker, answer: bad}).action, 'pass');
  const gemOk = parseHookInput(JSON.stringify({conversationId: 'g', terminationReason: 'NO_TOOL_CALL'}), {agy: true});
  assert.equal(decideStop({input: gemOk, briefingMarker: marker, answer: bad}).action, 'block');
  assert.equal(decideStop({input: base, briefingMarker: marker, turn: {bouncedAt: '2026-12-11T00:00:00Z'}, answer: bad}).action, 'pass');
  assert.equal(decideStop({input: base, briefingMarker: marker, answer: null}).action, 'pass');
});

test('decideStop: 파일을 바꿨는데 보고 칸이 없으면 막고, 마지막 줄이 질문이면 통과, 안 바꿨으면 안 본다', () => {
  const input = parseHookInput(JSON.stringify({session_id: 's'}));
  const turn = {at: '2026-12-11T00:00:00Z', head: 'a', dirty: []};
  const changed = {at: '2026-12-11T00:01:00Z', head: 'a', dirty: ['?? scripts/a.mjs']};
  const lazy = {text: '고쳤습니다.', truncated: false};
  const d = decideStop({input, turn, nowSnap: changed, aiCommits: 0, answer: lazy});
  assert.equal(d.action, 'block');
  assert.deepEqual(d.kinds, ['work']);
  assert.match(d.message, /바꾼 파일/);
  assert.equal(decideStop({input, turn, nowSnap: changed, answer: {text: '고쳤습니다.\n이대로 둘까요?', truncated: false}}).action, 'pass');
  assert.equal(decideStop({input, turn, nowSnap: {...turn}, aiCommits: 0, answer: lazy}).action, 'pass');
  assert.equal(decideStop({input, turn, nowSnap: changed, answer: {text: GOOD_WORK, truncated: false}}).action, 'pass');
});

test('decideStop: 대표님이 "브리핑 생략"을 말한 요청이면 브리핑 검사를 하지 않는다', () => {
  const input = parseHookInput(JSON.stringify({session_id: 's', prompt: '브리핑 생략하고 묶음 4 해'}));
  const d = decideStop({input, briefingMarker: {expect: EXPECT}, answer: {text: '알겠습니다', truncated: false}});
  assert.equal(d.action, 'pass');
});

function initRepo() {
  const dir = tmpDir('repo');
  const git = makeGit(dir);
  git(['init', '-q']);
  git(['config', 'user.email', 'test@example.com']);
  git(['config', 'user.name', 'test']);
  git(['config', 'commit.gpgsign', 'false']);
  for (const rel of ['data/x.json', 'knowledge/handoff/auto/P.md', 'README.md', 'scripts/old.mjs']) {
    mkdirSync(dirname(join(dir, rel)), {recursive: true});
    writeFileSync(join(dir, rel), 'first\n', 'utf8');
  }
  git(['add', '-A']);
  git(['commit', '-q', '-m', 'init']);
  return {dir, git};
}

test('snapshotTree·filesChanged: 자동 작업이 쓰는 곳만 바뀌면 안 바뀐 것, 코드가 바뀌면 바뀐 것', () => {
  const {dir, git} = initRepo();
  const start = snapshotTree(git);
  assert.equal(start.head.length, 40);
  assert.deepEqual(start.dirty, []);
  writeFileSync(join(dir, 'data', 'x.json'), 'second\n', 'utf8');
  writeFileSync(join(dir, 'knowledge', 'handoff', 'auto', 'P.md'), 'second\n', 'utf8');
  const afterAuto = snapshotTree(git);
  assert.deepEqual(afterAuto.dirty, []);
  assert.equal(filesChanged(start, afterAuto, 0), false);
  writeFileSync(join(dir, 'scripts', 'a.mjs'), 'export {};\n', 'utf8');
  const afterCode = snapshotTree(git);
  assert.deepEqual(afterCode.dirty, ['?? scripts/a.mjs']);
  assert.equal(filesChanged(start, afterCode, 0), true);
  assert.equal(filesChanged(start, afterAuto, 1), true);
});

test('checkBriefing: 안내판을 맨 위에 옮겨 써서 시작 문구가 뒤로 밀려도 통과, 잘린 제미나이 기록 앞부분에 없으면 확인 못 함(12/11 메인 대조)', () => {
  const board = `> **[안내판]**\n> ${'지금 모델·강도와 기다리는 길 안내 '.repeat(40)}\n\n`;
  const body = '**업데이트를 요약해서 먼저 보고드립니다.** (동기화 12/11 09:30 · 통계 ~12/09)\n열린 메모 2건\n최근 7일 조회 120회\n';
  assert.ok(board.length > 400);
  assert.deepEqual(checkBriefing(board + body, {openMemos: true, researchDue: false}).missing, []);
  const cutText = `${board}<truncated 3000 bytes>끝부분`;
  const r = checkBriefing(cutText, {openMemos: true, researchDue: false}, {truncated: true});
  assert.equal(r.missing.length, 0);
  assert.ok(r.unknown.some((x) => x.startsWith('시작 문구')));
  assert.ok(checkBriefing('안녕하세요 (12/11)', {}).missing.some((x) => x.startsWith('시작 문구')), '잘리지 않은 답에 없으면 빠진 것');
});

test('checkBriefing: 7일 추이는 한 줄에 기간과 조회·구독이 같이 있어야 한다 — 열린 메모 글의 "7일"로 저절로 통과하지 않음(12/11 새 대화 검사 지적 1)', () => {
  const start = '**업데이트를 요약해서 먼저 보고드립니다.** (동기화 12/11 09:30 · 통계 ~12/09)\n';
  const memoOnly = `${start}열린 메모: 🧪 새벽 루프에서 성적 장부가 돌고 EP37부터 7일 결과가 장부 줄에 붙는지 (test-20261206-4)\n`;
  assert.ok(checkBriefing(memoOnly, {openMemos: true, researchDue: false}).missing.includes('최근 7일 조회·구독 추이'));
  for (const trend of ['- 최근 7일 조회 1,234회(지난주 대비 +12%)', '- 지난주보다 구독 +3명', '- 일주일 조회수 980회']) {
    assert.deepEqual(checkBriefing(`${memoOnly}${trend}\n`, {openMemos: true, researchDue: false}).missing, [], trend);
  }
});

test('snapshotTree·filesChanged: 이미 바뀐 상태(M)인 파일을 같은 턴에 또 고쳐도 바뀐 것으로 본다(12/11 메인 대조)', () => {
  const {dir, git} = initRepo();
  const file = join(dir, 'README.md');
  writeFileSync(file, 'local edit\n', 'utf8');
  utimesSync(file, new Date('2026-12-11T00:00:00Z'), new Date('2026-12-11T00:00:00Z'));
  const start = snapshotTree(git, {root: dir});
  assert.deepEqual(start.dirty, [' M README.md']);
  const same = snapshotTree(git, {root: dir});
  assert.equal(filesChanged(start, same, 0), false, '안 고쳤으면 그대로');
  writeFileSync(file, 'local edit again\n', 'utf8');
  utimesSync(file, new Date('2026-12-11T00:05:00Z'), new Date('2026-12-11T00:05:00Z'));
  const again = snapshotTree(git, {root: dir});
  assert.deepEqual(again.dirty, start.dirty, 'git 상태 글자는 같다');
  assert.equal(filesChanged(start, again, 0), true, '수정 시각이 바뀌면 바뀐 것');
  assert.equal(filesChanged({dirty: start.dirty}, again, 0), false, '옛 사진(시각 없음)이면 글자만 비교');
});

test('aiCommitsSince: Co-Authored-By 서명이 붙은 커밋만 센다', () => {
  const {dir, git} = initRepo();
  const since = new Date(Date.now() - 60 * 1000).toISOString();
  assert.equal(aiCommitsSince(git, since), 0);
  writeFileSync(join(dir, 'README.md'), 'unsigned\n', 'utf8');
  git(['commit', '-q', '-am', '대표님 글 자동 올림']);
  assert.equal(aiCommitsSince(git, since), 0);
  writeFileSync(join(dir, 'README.md'), 'signed\n', 'utf8');
  git(['commit', '-q', '-am', 'fix: 한 가지\n\nCo-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>']);
  assert.equal(aiCommitsSince(git, since), 1);
});

test('statePaths: 클로드는 임시 폴더, 제미나이는 artifactDir/scratch(시험용 환경 변수가 없을 때)', () => {
  const claude = statePaths({app: 'claude', session: 'a/b c'});
  assert.equal(claude.turn, join(sandbox, 'ihm-report-turn-a_b_c.json'));
  assert.equal(claude.briefing, join(sandbox, 'ihm-briefing-pending-a_b_c.json'));
  assert.deepEqual(statePaths({app: 'claude', session: ''}), {turn: null, briefing: null});
  const artifactDir = tmpDir('artifact');
  const saved = process.env.REPORT_STATE_DIR;
  delete process.env.REPORT_STATE_DIR;
  try {
    const gem = statePaths({app: 'gemini', session: 'g', artifactDir});
    assert.equal(gem.turn, join(artifactDir, 'scratch', '.report-turn.json'));
    assert.equal(gem.briefing, join(artifactDir, 'scratch', '.briefing-pending.json'));
    assert.ok(existsSync(join(artifactDir, 'scratch')));
  } finally {
    process.env.REPORT_STATE_DIR = saved;
  }
});

test('명령 줄(클로드): turn-start가 상태를 적고, 빠진 브리핑은 한 번만 되돌리고, 표시 파일은 지워진다', () => {
  const session = 'cli-t1';
  const t = run(['--turn-start'], JSON.stringify({session_id: session, prompt: 'x'}));
  assert.equal(t.status, 0);
  assert.equal(t.stdout, '');
  const paths = statePaths({app: 'claude', session});
  assert.ok(existsSync(paths.turn), 'turn 파일이 생긴다');
  assert.equal(JSON.parse(readFileSync(paths.turn, 'utf8')).prompt, 'x');

  writeBriefingPending(paths.briefing, {app: 'claude', session, expect: EXPECT});
  const input = JSON.stringify({session_id: session, stop_hook_active: false, last_assistant_message: '안녕하세요'});
  const first = run(['--stop'], input);
  assert.equal(first.status, 0);
  const out = JSON.parse(first.stdout);
  assert.equal(out.decision, 'block');
  assert.match(out.reason, /보고 틀 검사/);
  assert.equal(existsSync(paths.briefing), false, '브리핑 표시 파일이 지워진다');

  const second = run(['--stop'], input);
  assert.equal(second.status, 0);
  assert.equal(second.stdout, '', '같은 턴 두 번째 멈춤은 통과');
});

test('명령 줄(클로드): 잘 쓴 브리핑과 표시 없는 평범한 답은 통과', () => {
  const session = 'cli-t2';
  const paths = statePaths({app: 'claude', session});
  run(['--turn-start'], JSON.stringify({session_id: session, prompt: 'x'}));
  writeBriefingPending(paths.briefing, {app: 'claude', session, expect: EXPECT});
  const ok = run(['--stop'], JSON.stringify({session_id: session, last_assistant_message: GOOD_BRIEFING}));
  assert.equal(ok.status, 0);
  assert.equal(ok.stdout, '');
  const plain = run(['--stop'], JSON.stringify({session_id: 'cli-t3', last_assistant_message: '네, 알겠습니다.'}));
  assert.equal(plain.stdout, '');
});

test('명령 줄(클로드): 세션을 모르는 --force 브리핑 표시(ANY)는 30분 안에만 쓰고 지운다', () => {
  const anyPath = join(sandbox, ANY_BRIEFING_PATH_NAME);
  writeBriefingPending(anyPath, {app: null, session: null, expect: EXPECT});
  const r = run(['--stop'], JSON.stringify({session_id: 'cli-any', last_assistant_message: '안녕하세요'}));
  assert.equal(JSON.parse(r.stdout).decision, 'block');
  assert.equal(existsSync(anyPath), false);
  writeBriefingPending(anyPath, {app: null, session: null, expect: EXPECT, now: new Date(Date.now() - 31 * 60 * 1000)});
  const old = run(['--stop'], JSON.stringify({session_id: 'cli-any2', last_assistant_message: '안녕하세요'}));
  assert.equal(old.stdout, '', '30분이 지난 표시는 쓰지 않는다');
  rmSync(anyPath, {force: true});
});

test('명령 줄(제미나이): turn-start는 늘 {}이고 첫 호출(invocationNum 0)에서만 상태를 적는다', () => {
  const session = 'gem-t1';
  const paths = statePaths({app: 'gemini', session});
  const later = run(['--turn-start', '--agy'], JSON.stringify({conversationId: session, invocationNum: 1, lastUserInput: 'x'}));
  assert.equal(later.status, 0);
  assert.equal(later.stdout.trim(), '{}');
  assert.equal(existsSync(paths.turn), false, 'invocationNum 1은 상태를 적지 않는다');
  const first = run(['--turn-start', '--agy'], JSON.stringify({conversationId: session, invocationNum: 0, lastUserInput: 'x'}));
  assert.equal(first.stdout.trim(), '{}');
  assert.equal(existsSync(paths.turn), true);
});

test('명령 줄(제미나이): 기록에서 마지막 답을 읽어 빠졌으면 continue, 잘 쓴 답이면 {}', () => {
  const dir = tmpDir('gem-cli');
  const session = 'gem-t2';
  const paths = statePaths({app: 'gemini', session});
  const transcript = writeGeminiTranscript(dir, [
    {type: 'USER_INPUT', content: '브리핑'},
    {type: 'PLANNER_RESPONSE', content: '안녕하세요'},
  ]);
  writeBriefingPending(paths.briefing, {app: 'gemini', session, expect: EXPECT});
  const input = JSON.stringify({conversationId: session, transcriptPath: transcript, terminationReason: 'NO_TOOL_CALL', continuationActive: false});
  const bad = run(['--stop', '--agy'], input);
  assert.equal(bad.status, 0);
  const out = JSON.parse(bad.stdout);
  assert.equal(out.decision, 'continue');
  assert.match(out.reason, /보고 틀 검사/);

  const goodTranscript = writeGeminiTranscript(dir, [
    {type: 'USER_INPUT', content: '브리핑'},
    {type: 'PLANNER_RESPONSE', content: GOOD_BRIEFING},
  ]);
  writeBriefingPending(paths.briefing, {app: 'gemini', session: 'gem-t3', expect: EXPECT});
  const good = run(['--stop', '--agy'], JSON.stringify({conversationId: 'gem-t3', transcriptPath: goodTranscript, terminationReason: 'NO_TOOL_CALL'}));
  assert.equal(good.stdout.trim(), '{}');
});

test('명령 줄: 깨진 입력·빈 입력·모르는 옵션이어도 종료 코드 0, 클로드는 출력 없음·제미나이는 {}', () => {
  for (const args of [['--stop'], ['--turn-start'], []]) {
    for (const bad of ['not json', '', '{"session_id":', '[]', 'null']) {
      const r = run(args, bad);
      assert.equal(r.status, 0, `${args.join(' ')} / ${JSON.stringify(bad)}`);
      assert.equal(r.stdout, '');
    }
  }
  const gem = run(['--stop', '--agy'], 'not json');
  assert.equal(gem.status, 0);
  assert.equal(gem.stdout.trim(), '{}');
  const missingTranscript = run(['--stop', '--agy'], JSON.stringify({conversationId: 'x', transcriptPath: join(sandbox, '없음.jsonl')}));
  assert.equal(missingTranscript.status, 0);
  assert.equal(missingTranscript.stdout.trim(), '{}');
});

test('명령 줄: 손으로 한 번 — 평범한 답은 출력 없음·종료 0', () => {
  const r = run(['--stop'], '{"session_id":"manual","stop_hook_active":false,"last_assistant_message":"hi"}');
  assert.equal(r.status, 0);
  assert.equal(r.stdout, '');
});

test('parseHookInput: 두 AI의 칸 이름을 같은 모양으로 읽는다', () => {
  const c = parseHookInput(JSON.stringify({session_id: 's', transcript_path: '/t', last_assistant_message: '답', prompt: '요청', stop_hook_active: true, agent_id: 'a'}));
  assert.deepEqual(c, {app: 'claude', session: 's', transcriptPath: '/t', artifactDir: null, lastMessage: '답', prompt: '요청', stopActive: true, invocationNum: null, terminationReason: null, agentId: 'a'});
  const g = parseHookInput(JSON.stringify({conversationId: 'c', transcriptPath: '/g', artifactDirectoryPath: '/art', lastUserInput: '요청', continuationActive: true, invocationNum: 2, terminationReason: 'NO_TOOL_CALL'}), {agy: true});
  assert.deepEqual(g, {app: 'gemini', session: 'c', transcriptPath: '/g', artifactDir: '/art', lastMessage: null, prompt: '요청', stopActive: true, invocationNum: 2, terminationReason: 'NO_TOOL_CALL', agentId: null});
  assert.equal(parseHookInput('깨짐').session, null);
});

test('시작 훅이 오늘 첫 브리핑에서 보고 틀 검사 표시를 남긴다(REPORT_STATE_DIR가 있을 때만)', () => {
  const stateFile = join(tmpDir('hook-state'), 'briefing-state.json');
  const env = {...process.env, BRIEFING_NO_SYNC: '1', BRIEFING_STATE_FILE: stateFile, REPORT_STATE_DIR: sandbox};
  const out = execFileSync(process.execPath, [join(projectDir, 'scripts', 'session-briefing-hook.mjs')], {
    cwd: projectDir,
    encoding: 'utf8',
    input: '{"source":"startup","session_id":"t9"}',
    env,
    timeout: 60000, // allow-literal: 시작 훅 자식 프로세스 시험 상한
  });
  assert.match(JSON.parse(out).hookSpecificOutput.additionalContext, /자율 브리핑/);
  const marker = JSON.parse(readFileSync(join(sandbox, 'ihm-briefing-pending-t9.json'), 'utf8'));
  assert.equal(marker.session, 't9');
  assert.ok('openMemos' in marker.expect && 'researchDue' in marker.expect && 'researchKeyword' in marker.expect);
  assert.equal(typeof marker.expect.openMemos, 'boolean');
});

test('시작 훅: REPORT_STATE_DIR 없이 시험 모드(BRIEFING_NO_SYNC)로 돌면 표시 파일을 쓰지 않는다', () => {
  const stateFile = join(tmpDir('hook-state'), 'briefing-state.json');
  const env = {...process.env, BRIEFING_NO_SYNC: '1', BRIEFING_STATE_FILE: stateFile};
  delete env.REPORT_STATE_DIR;
  execFileSync(process.execPath, [join(projectDir, 'scripts', 'session-briefing-hook.mjs')], {
    cwd: projectDir,
    encoding: 'utf8',
    input: '{"source":"startup","session_id":"t10-no-marker"}',
    env,
    timeout: 60000, // allow-literal: 시작 훅 자식 프로세스 시험 상한
  });
  assert.equal(existsSync(join(tmpdir(), 'ihm-briefing-pending-t10-no-marker.json')), false);
});
