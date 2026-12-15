import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {endDelegation, startDelegation} from '../ai-split.mjs';
import {
  SPLIT_RECORD_WINDOW_MS,
  checkAgentLimit,
  checkSonnetSplitRecord,
  decideGeminiSubagent,
  geminiSubagentState,
  isSubagentFinished,
  pendingAgentCalls,
} from '../agent-concurrency-guard.mjs';

const use = (...ids) => JSON.stringify({message: {content: ids.map((id) => ({type: 'tool_use', name: 'Agent', id}))}});
const res = (id) => JSON.stringify({message: {content: [{type: 'tool_result', tool_use_id: id}]}});

test('결과가 안 온 Agent 호출만 센다', () => {
  assert.deepEqual(pendingAgentCalls([use('a', 'b'), res('a')]), ['b']);
});

test('다른 에이전트가 2명 돌고 있으면 막는다', () => {
  assert.ok(checkAgentLimit([use('a', 'b', 'c')], 'c'));
});

test('다른 에이전트가 1명이면 통과한다', () => {
  assert.equal(checkAgentLimit([use('a', 'b')], 'b'), null);
});

test('끝난 에이전트는 세지 않는다', () => {
  assert.equal(checkAgentLimit([use('a', 'b'), res('a'), res('b'), use('c')], 'c'), null);
});

test('훅으로 실행하면 막을 때 종료 코드 2를 낸다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'agent-guard-'));
  const file = join(dir, 't.jsonl');
  writeFileSync(file, [use('a', 'b', 'c')].join('\n'));
  const run = (id) => spawnSync('node', ['scripts/agent-concurrency-guard.mjs'], {
    input: JSON.stringify({tool_name: 'Agent', tool_use_id: id, transcript_path: file}), encoding: 'utf8',
  });
  assert.equal(run('c').status, 2);
  const other = spawnSync('node', ['scripts/agent-concurrency-guard.mjs'], {
    input: JSON.stringify({tool_name: 'Read', transcript_path: file}), encoding: 'utf8',
  });
  assert.equal(other.status, 0);
});

// ---- 2026-12-11 묶음 2-4: 제미나이 보조 에이전트 3명째 막기(--agy) ----------------------------------------------

const gPlanner = (calls, extra = {}) => JSON.stringify({type: 'PLANNER_RESPONSE', status: 'DONE', model: 'gemini-4-neon-high', ...(calls ? {tool_calls: Array.from({length: calls}, () => ({name: 'invoke_subagent', args: {Prompt: '일'}}))} : {content: '끝'}), ...extra});
const gCreated = (id) => JSON.stringify({type: 'GENERIC', content: `Created At: x\nCreated the following subagent:\n{\n  "conversationId":  "${id}",\n  "logAbsoluteUri":  "file:///x"\n}\nThe subagent will send you a message when it has completed its task`});
const gOther = JSON.stringify({type: 'GENERIC', content: 'Command exited with code 0.'});
const gEphemeral = JSON.stringify({type: 'EPHEMERAL_MESSAGE', content: '스냅샷'});
const WORKING = [gOther, gPlanner(1)].join('\n'); // 마지막이 도구 호출이 있는 PLANNER_RESPONSE = 일하는 중
const FINISHED = [gOther, gPlanner(1), gOther, gEphemeral, gPlanner(0)].join('\n'); // 마지막(EPHEMERAL 뺌)이 도구 호출 없는 PLANNER_RESPONSE = 끝남
const readSubFrom = (map) => (id) => (id in map ? map[id] : null);

test('isSubagentFinished: 마지막 줄(EPHEMERAL_MESSAGE는 뺌)이 도구 호출 없는 PLANNER_RESPONSE일 때만 끝남', () => {
  assert.equal(isSubagentFinished(FINISHED), true);
  assert.equal(isSubagentFinished(`${FINISHED}\n${gEphemeral}\n`), true, '끝에 EPHEMERAL이 더 붙어도 끝남');
  assert.equal(isSubagentFinished(WORKING), false);
  assert.equal(isSubagentFinished([gPlanner(0), gOther].join('\n')), false, '끝난 답 뒤에 다른 줄이 오면 다시 일하는 중');
  assert.equal(isSubagentFinished(''), false, '읽을 줄이 없으면 일하는 것으로');
});

test('geminiSubagentState: 멈추거나 끝난 뒤 메시지만 받은 보조는 기록이 30분 넘게 안 바뀌면 끝난 것으로 센다(12/12 검사 지적)', () => {
  // 이 PC 실제 모양 3가지(보조 121개 중 3개): 마지막 줄이 SYSTEM_MESSAGE(status DONE)인 채 며칠 멈춤
  const gSystem = JSON.stringify({type: 'SYSTEM_MESSAGE', status: 'DONE', content: '[Message] sender=parent'});
  const stoppedAfterTool = [gOther, gPlanner(1), gOther, gSystem].join('\n'); // e05c04be·2fcfea52 모양: 도구 결과 뒤 SYSTEM_MESSAGE로 끝남
  const doneThenMessaged = [gPlanner(1), gOther, gPlanner(0), gSystem, gSystem].join('\n'); // 5909d4d3 모양: 끝난 답 뒤 부모 메시지만 받음
  const now = Date.parse('2026-12-12T01:00:00Z');
  const old = now - 2 * 24 * 3600 * 1000; // 이틀 전
  const fresh = now - 5 * 60 * 1000; // 5분 전
  const parent = [gCreated('s1'), gCreated('s2'), gPlanner(2)];
  assert.deepEqual(geminiSubagentState(parent, {now, readSub: readSubFrom({s1: {text: stoppedAfterTool, mtimeMs: old}, s2: {text: doneThenMessaged, mtimeMs: old}})}), {working: 0, requested: 2, total: 2}, '오래 멈춘 보조 둘은 안 센다');
  assert.deepEqual(geminiSubagentState(parent, {now, max: 99, readSub: readSubFrom({s1: {text: stoppedAfterTool, mtimeMs: fresh}, s2: {text: WORKING, mtimeMs: fresh}})}), {working: 2, requested: 2, total: 4}, '방금까지 바뀐 기록은 여전히 일하는 중');
  // 시간을 모르면(글만 받음) 지금처럼 마지막 줄로만 가린다
  assert.equal(geminiSubagentState([gCreated('s1'), gPlanner(1)], {now, readSub: readSubFrom({s1: stoppedAfterTool})}).working, 1);
  // 30분 경계: 29분은 일하는 중, 31분은 끝남
  assert.equal(geminiSubagentState([gCreated('s1'), gPlanner(1)], {now, readSub: readSubFrom({s1: {text: WORKING, mtimeMs: now - 29 * 60 * 1000}})}).working, 1);
  assert.equal(geminiSubagentState([gCreated('s1'), gPlanner(1)], {now, readSub: readSubFrom({s1: {text: WORKING, mtimeMs: now - 31 * 60 * 1000}})}).working, 0);
});

test('geminiSubagentState: 일하는 수 R·새로 띄우려는 수 N을 센다', () => {
  // 일하는 보조 2 + 새 호출 1
  const two = [gCreated('s1'), gCreated('s2'), gPlanner(1)];
  assert.deepEqual(geminiSubagentState(two, {readSub: readSubFrom({s1: WORKING, s2: WORKING})}), {working: 2, requested: 1, total: 3});
  // 끝난 1 + 일하는 1 + 새 1
  assert.deepEqual(geminiSubagentState(two, {readSub: readSubFrom({s1: FINISHED, s2: WORKING})}), {working: 1, requested: 1, total: 2});
  // 일하는 0 + 같은 답에서 3개
  assert.deepEqual(geminiSubagentState([gOther, gPlanner(3)], {readSub: readSubFrom({})}), {working: 0, requested: 3, total: 3});
  // 보조 기록 파일이 없으면 일하는 것으로
  assert.equal(geminiSubagentState([gCreated('s1'), gPlanner(1)], {readSub: readSubFrom({})}).working, 1);
  // 마지막 PLANNER_RESPONSE 뒤에 만든 보조(지금 묶음)는 R에 안 센다
  const sameBatch = [gCreated('old'), gPlanner(2), gCreated('new1'), gCreated('new2')];
  assert.deepEqual(geminiSubagentState(sameBatch, {readSub: readSubFrom({old: FINISHED, new1: WORKING, new2: WORKING})}), {working: 0, requested: 2, total: 2});
  // 같은 보조가 두 번 나와도 한 명
  assert.equal(geminiSubagentState([gCreated('s1'), gCreated('s1'), gPlanner(1)], {readSub: readSubFrom({s1: WORKING})}).working, 1);
  // 호출 수를 못 세면(도구 호출 칸이 없음) 1로
  assert.equal(geminiSubagentState([gPlanner(0)], {readSub: readSubFrom({})}).requested, 1);
});

function makeBrain({parentLines, subs = {}}) {
  const brain = mkdtempSync(join(tmpdir(), 'agent-guard-brain-'));
  const writeLog = (id, text) => {
    const dir = join(brain, id, '.system_generated', 'logs');
    mkdirSync(dir, {recursive: true});
    writeFileSync(join(dir, 'transcript.jsonl'), `${text}\n`);
    return join(dir, 'transcript.jsonl');
  };
  const parent = writeLog('parent-conv', parentLines.join('\n'));
  for (const [id, text] of Object.entries(subs)) writeLog(id, text);
  return {brain, parent};
}
const geminiInput = (parent, name = 'invoke_subagent') => ({hookEventName: 'PreToolUse', conversationId: 'parent-conv', transcriptPath: parent, toolCall: {name, args: {}}});

test('decideGeminiSubagent: 일하는 보조 2 + 새 1이면 deny, 끝난 1 + 일하는 1 + 새 1이면 통과, invoke_subagent가 아니면 통과', () => {
  const {brain, parent} = makeBrain({parentLines: [gCreated('s1'), gCreated('s2'), gPlanner(1)], subs: {s1: WORKING, s2: WORKING}});
  try {
    const out = decideGeminiSubagent(geminiInput(parent));
    const parsed = JSON.parse(out);
    assert.equal(parsed.decision, 'deny');
    assert.match(parsed.reason, /보조 에이전트가 이미 2명 일하는 중인데 1명을 더 띄우려 합니다\(동시 2명 이하 규칙\)/);
    assert.equal(decideGeminiSubagent(geminiInput(parent, 'run_command')), null);
    writeFileSync(join(brain, 's1', '.system_generated', 'logs', 'transcript.jsonl'), `${FINISHED}\n`);
    assert.equal(decideGeminiSubagent(geminiInput(parent)), null, '하나가 끝나면 통과');
    assert.equal(decideGeminiSubagent(geminiInput(parent)), null, '끝난 1 + 일하는 1 + 새 1 = 2명이라 통과');
    writeFileSync(join(brain, 's1', '.system_generated', 'logs', 'transcript.jsonl'), `${WORKING}\n`);
    rmSync(join(brain, 's2'), {recursive: true, force: true});
    assert.ok(decideGeminiSubagent(geminiInput(parent)), '기록 파일이 없는 보조도 일하는 것으로 세어(2명) 막는다');
    assert.equal(decideGeminiSubagent({toolCall: {name: 'invoke_subagent'}, transcriptPath: join(brain, '없는', 'x.jsonl')}), null, '읽기 실패는 통과');
    assert.equal(decideGeminiSubagent(null), null);
  } finally { rmSync(brain, {recursive: true, force: true}); }
});

test('끝단 E3: node scripts/agent-concurrency-guard.mjs --agy 에 invoke_subagent 입력을 표준 입력으로 주면 deny JSON·종료 0, 통과할 때는 출력 없음', () => {
  const {brain, parent} = makeBrain({parentLines: [gCreated('s1'), gCreated('s2'), gPlanner(1)], subs: {s1: WORKING, s2: WORKING}});
  try {
    const run = (input) => spawnSync('node', ['scripts/agent-concurrency-guard.mjs', '--agy'], {input: JSON.stringify(input), encoding: 'utf8'});
    const blocked = run(geminiInput(parent));
    assert.equal(blocked.status, 0, blocked.stderr);
    const parsed = JSON.parse(blocked.stdout);
    assert.equal(parsed.decision, 'deny');
    assert.equal(blocked.stderr, '');
    const notAgent = run(geminiInput(parent, 'run_command'));
    assert.equal(notAgent.status, 0);
    assert.equal(notAgent.stdout, '');
    const broken = spawnSync('node', ['scripts/agent-concurrency-guard.mjs', '--agy'], {input: '{깨진', encoding: 'utf8'});
    assert.equal(broken.status, 0);
    assert.equal(broken.stdout, '');
    // 한도 안(일하는 1 + 새 1)이면 통과
    writeFileSync(join(brain, 's1', '.system_generated', 'logs', 'transcript.jsonl'), `${FINISHED}\n`);
    const ok = run(geminiInput(parent));
    assert.equal(ok.status, 0);
    assert.equal(ok.stdout, '');
  } finally { rmSync(brain, {recursive: true, force: true}); }
});

test('장부·설정: 제미나이 도구 전 훅에 invoke_subagent matcher로 agent-concurrency가 붙어 있다', () => {
  const hooks = JSON.parse(readFileSync('.agents/hooks.json', 'utf8'));
  const entry = hooks['agent-concurrency']?.PreToolUse?.[0];
  assert.equal(entry?.matcher, 'invoke_subagent');
  assert.match(entry?.hooks?.[0]?.command ?? '', /agent-concurrency-guard\.mjs --agy$/);
});

// ---- 2026-12-15 두 AI 나누기 묶음 2: 규칙 확인 없이 sonnet-worker 부르기 막기 ---------------------------------

const splitTank = (week, five) => ({known: true, weekUsed: week, fiveHourUsed: five, weekResetsAt: null, fiveHourResetsAt: null});
const CLAUDE_TURN_TANKS = {claude: splitTank(0.1, 0.1), gemini: splitTank(0.85, 0.1)};
const GEMINI_TURN_TANKS = {claude: splitTank(0.85, 0.1), gemini: splitTank(0.1, 0.1)};

const withSplitTmp = (fn) => {
  const dir = mkdtempSync(join(tmpdir(), 'sonnet-split-guard-'));
  try { return fn(dir); } finally { rmSync(dir, {recursive: true, force: true}); }
};

test('checkSonnetSplitRecord: sonnet-worker 전 최근 30분 안 진행 중 구현·클로드 시작 기록이 있을 때만 통과한다', () => {
  assert.equal(SPLIT_RECORD_WINDOW_MS, 30 * 60 * 1000);
  const nowMs = Date.parse('2026-12-15T05:00:00.000Z');
  const fiveMinAgo = new Date(nowMs - 5 * 60 * 1000);
  const expiredAt = new Date(nowMs - 31 * 60 * 1000);

  // sonnet-worker가 아닌 호출은 기록이 없어도 통과
  withSplitTmp((dir) => {
    for (const toolInput of [{subagent_type: 'haiku'}, {subagent_type: 'Explore'}, {}, undefined]) {
      assert.equal(checkSonnetSplitRecord({toolInput, projectDir: dir, now: nowMs}), null);
    }
    // 기록 없음 → 막힘
    const noRecord = checkSonnetSplitRecord({toolInput: {subagent_type: 'sonnet-worker'}, projectDir: dir, now: nowMs});
    assert.ok(noRecord);
    assert.match(noRecord, /npm run split -- start/);
    assert.match(noRecord, /--why/);
  });

  // loadLedgerImpl이 예외를 던지면 안전하게 막힘 처리
  const broken = checkSonnetSplitRecord({
    toolInput: {subagent_type: 'sonnet-worker'},
    projectDir: 'unused',
    now: nowMs,
    loadLedgerImpl: () => { throw new Error('읽기 오류'); },
  });
  assert.ok(broken);

  // 최근 30분 안 진행 중 implement·claude → 통과, 끝나면 막힘
  withSplitTmp((dir) => {
    const rec = startDelegation({projectDir: dir, role: 'implement', task: '구현', tanks: CLAUDE_TURN_TANKS, now: fiveMinAgo, pc: 'PC-1'});
    assert.equal(checkSonnetSplitRecord({toolInput: {subagent_type: 'sonnet-worker'}, projectDir: dir, now: nowMs}), null);
    endDelegation({projectDir: dir, id: rec.id, tanks: CLAUDE_TURN_TANKS, now: new Date(nowMs - 1000), pc: 'PC-1'});
    assert.ok(checkSonnetSplitRecord({toolInput: {subagent_type: 'sonnet-worker'}, projectDir: dir, now: nowMs}));
  });

  // 31분 전 기록 → 막힘
  withSplitTmp((dir) => {
    startDelegation({projectDir: dir, role: 'implement', task: '오래된 일', tanks: CLAUDE_TURN_TANKS, now: expiredAt, pc: 'PC-1'});
    assert.ok(checkSonnetSplitRecord({toolInput: {subagent_type: 'sonnet-worker'}, projectDir: dir, now: nowMs}));
  });

  // 조사(research)·클로드 진행 중 기록 → 통과(research-run이 클로드 차례면 sonnet-worker로 넘기라고 안내, 12/15 검사 지적 1)
  withSplitTmp((dir) => {
    startDelegation({projectDir: dir, role: 'research', task: '조사', engine: 'claude', why: '시험', tanks: CLAUDE_TURN_TANKS, now: fiveMinAgo, pc: 'PC-1'});
    assert.equal(checkSonnetSplitRecord({toolInput: {subagent_type: 'sonnet-worker'}, projectDir: dir, now: nowMs}), null);
  });

  // 다른 역할(review) 또는 다른 엔진(gemini)만 있으면 막힘
  withSplitTmp((dir) => {
    startDelegation({projectDir: dir, role: 'review', implementer: 'gemini', task: '검사', tanks: CLAUDE_TURN_TANKS, now: fiveMinAgo, pc: 'PC-1'});
    startDelegation({projectDir: dir, role: 'implement', task: '제미나이 일', tanks: GEMINI_TURN_TANKS, now: fiveMinAgo, pc: 'PC-1'});
    assert.ok(checkSonnetSplitRecord({toolInput: {subagent_type: 'sonnet-worker'}, projectDir: dir, now: nowMs}));
  });

  // 규칙은 제미나이였지만 --engine=claude --why="이유"로 덮어쓰기 시작 기록 있음 → 통과
  withSplitTmp((dir) => {
    startDelegation({projectDir: dir, role: 'implement', task: '덮어쓰기', engine: 'claude', why: '긴급 수정', tanks: GEMINI_TURN_TANKS, now: fiveMinAgo, pc: 'PC-1'});
    assert.equal(checkSonnetSplitRecord({toolInput: {subagent_type: 'sonnet-worker'}, projectDir: dir, now: nowMs}), null);
  });

  // override: true인데 why가 비어 있으면 막힘
  withSplitTmp((dir) => {
    startDelegation({projectDir: dir, role: 'implement', task: '이유 누락', engine: 'claude', why: '   ', tanks: GEMINI_TURN_TANKS, now: fiveMinAgo, pc: 'PC-1'});
    assert.ok(checkSonnetSplitRecord({toolInput: {subagent_type: 'sonnet-worker'}, projectDir: dir, now: nowMs}));
  });
});

test('끝단: node scripts/agent-concurrency-guard.mjs 는 sonnet-worker 호출 시 맡긴 일 기록을 확인한다', () => {
  const runHook = (dir, payload) => spawnSync('node', ['scripts/agent-concurrency-guard.mjs'], {
    input: JSON.stringify(payload),
    env: {...process.env, CLAUDE_PROJECT_DIR: dir},
    encoding: 'utf8',
  });
  const sonnetPayload = {tool_name: 'Agent', tool_input: {subagent_type: 'sonnet-worker'}};

  // 기록 없음 → 종료 코드 2, 안내 문구 포함
  withSplitTmp((dir) => {
    const blocked = runHook(dir, sonnetPayload);
    assert.equal(blocked.status, 2);
    assert.match(blocked.stderr, /npm run split -- start/);
    assert.match(blocked.stderr, /--why/);

    // sonnet-worker가 아닌 에이전트는 통과(종료 코드 0)
    for (const tool_input of [{subagent_type: 'haiku'}, {subagent_type: 'Explore'}, undefined]) {
      const ok = runHook(dir, {tool_name: 'Agent', tool_input});
      assert.equal(ok.status, 0);
    }
  });

  // 최근 30분 안 진행 중 implement·claude 기록 → 통과, 끝내면 다시 막힘
  withSplitTmp((dir) => {
    const recent = new Date(Date.now() - 5 * 60 * 1000);
    const rec = startDelegation({projectDir: dir, role: 'implement', task: '구현', tanks: CLAUDE_TURN_TANKS, now: recent, pc: 'PC-1'});
    assert.equal(runHook(dir, sonnetPayload).status, 0);
    endDelegation({projectDir: dir, id: rec.id, tanks: CLAUDE_TURN_TANKS, now: new Date(), pc: 'PC-1'});
    assert.equal(runHook(dir, sonnetPayload).status, 2);
  });

  // 31분 전 기록 → 막힘
  withSplitTmp((dir) => {
    const old = new Date(Date.now() - 31 * 60 * 1000);
    startDelegation({projectDir: dir, role: 'implement', task: '지난 일', tanks: CLAUDE_TURN_TANKS, now: old, pc: 'PC-1'});
    assert.equal(runHook(dir, sonnetPayload).status, 2);
  });

  // 다른 역할(review) 또는 다른 엔진(gemini) → 막힘
  withSplitTmp((dir) => {
    const recent = new Date(Date.now() - 5 * 60 * 1000);
    startDelegation({projectDir: dir, role: 'review', implementer: 'gemini', task: '검사', tanks: CLAUDE_TURN_TANKS, now: recent, pc: 'PC-1'});
    startDelegation({projectDir: dir, role: 'implement', task: '제미나이 일', tanks: GEMINI_TURN_TANKS, now: recent, pc: 'PC-1'});
    assert.equal(runHook(dir, sonnetPayload).status, 2);
  });

  // 덮어쓰기(이유 있음 → 통과, 이유 없음 → 막힘)
  withSplitTmp((dir) => {
    const recent = new Date(Date.now() - 5 * 60 * 1000);
    startDelegation({projectDir: dir, role: 'implement', task: '이유 없음', engine: 'claude', why: '', tanks: GEMINI_TURN_TANKS, now: recent, pc: 'PC-1'});
    assert.equal(runHook(dir, sonnetPayload).status, 2);
  });
  withSplitTmp((dir) => {
    const recent = new Date(Date.now() - 5 * 60 * 1000);
    startDelegation({projectDir: dir, role: 'implement', task: '덮어쓰기', engine: 'claude', why: '클로드가 안전함', tanks: GEMINI_TURN_TANKS, now: recent, pc: 'PC-1'});
    assert.equal(runHook(dir, sonnetPayload).status, 0);
  });
});
