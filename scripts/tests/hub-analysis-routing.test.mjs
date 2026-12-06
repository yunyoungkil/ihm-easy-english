// 경쟁 영상 분석 모델 길잡이(2026-12-05): 제미나이·클로드를 영상마다 번갈아 쓰되 클로드 5시간 사용량이 50% 미만일 때만.
// 가짜 실행기만 쓴다(진짜 CLI·네트워크 호출 없음). 사용량 줄 모양은 실제 클로드 출력에서 확인한 것.
import test from 'node:test';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  ANALYSIS_WAIT_REASON,
  analyzeThreeChunks,
  createAnalysisRouter,
  describeAnalysisPlan,
  parseClaudeRateLimit,
  probeClaudeUsage,
  runClaudeAnalysisChunk,
} from '../pillar2-competitor-hub.mjs';
import {isRetryableReason} from '../hub-pending.mjs';

const rateLine = (used, status = 'allowed') => JSON.stringify({
  type: 'rate_limit_event',
  rate_limit_info: {
    status,
    resetsAt: 1796479800,
    rateLimitType: 'five_hour',
    unifiedWindows: {five_hour: {utilization: used, resetsAt: 1796479800, status}, seven_day: {utilization: 0.4, resetsAt: 1796900000, status: 'allowed'}},
  },
});

test('parseClaudeRateLimit: 마지막 rate_limit_event의 5시간 사용량을 읽고, 줄이 없으면 null', () => {
  const text = ['{"type":"system","subtype":"init"}', rateLine(0.09), '{"type":"assistant"}', rateLine(0.31)].join('\n');
  assert.deepEqual(parseClaudeRateLimit(text), {fiveHourUsed: 0.31, resetsAt: 1796479800, status: 'allowed'});
  assert.equal(parseClaudeRateLimit('{"type":"result"}\n깨진 줄'), null);
  assert.equal(parseClaudeRateLimit(''), null);
  assert.equal(parseClaudeRateLimit('rate_limit_event 깨진 줄\n' + rateLine(0.5, 'rejected')).status, 'rejected');
  // 5시간 칸이 없으면 사용량은 null(모름)
  const noWindow = JSON.stringify({type: 'rate_limit_event', rate_limit_info: {status: 'allowed', resetsAt: 1, rateLimitType: 'seven_day'}});
  assert.equal(parseClaudeRateLimit(noWindow).fiveHourUsed, null);
});

test('길잡이: 사용량을 알고 50% 미만이면 영상마다 번갈아(짝수 제미나이 먼저, 홀수 클로드 먼저), 다른 하나는 대체', () => {
  const r = createAnalysisRouter({claudeAvailable: true, claudeUsage: {fiveHourUsed: 0.09}});
  assert.deepEqual(r.orderFor(0), ['gemini', 'claude']);
  assert.deepEqual(r.orderFor(1), ['claude', 'gemini']);
  assert.deepEqual(r.orderFor(2), ['gemini', 'claude']);
  assert.equal(r.allBlocked(), false);
  assert.match(describeAnalysisPlan(r), /클로드 5시간 사용 9% → 제미나이·클로드 번갈아/);
});

test('길잡이: 사용량을 모르면 제미나이 먼저·한도 때만 클로드(12/04 결정 유지)', () => {
  const r = createAnalysisRouter({claudeAvailable: true, claudeUsage: null});
  assert.deepEqual(r.orderFor(0), ['gemini', 'claude']);
  assert.deepEqual(r.orderFor(1), ['gemini', 'claude']);
  assert.match(describeAnalysisPlan(r), /클로드 사용량 모름 → 제미나이 먼저, 한도 때 클로드/);
});

test('길잡이: 클로드 사용 50% 이상이거나 실행 파일이 없으면 제미나이만', () => {
  const over = createAnalysisRouter({claudeAvailable: true, claudeUsage: {fiveHourUsed: 0.5}});
  assert.equal(over.claudeAllowed(), false);
  assert.deepEqual(over.orderFor(1), ['gemini']);
  assert.match(describeAnalysisPlan(createAnalysisRouter({claudeAvailable: true, claudeUsage: {fiveHourUsed: 0.62}})), /클로드 사용 62% → 제미나이만/);
  const none = createAnalysisRouter({claudeAvailable: false, claudeUsage: {fiveHourUsed: 0.1}});
  assert.deepEqual(none.orderFor(1), ['gemini']);
});

test('길잡이: 호출마다 사용량이 갱신되고 50%를 넘으면 클로드를 더 쓰지 않는다. rejected면 한도로 본다', () => {
  const r = createAnalysisRouter({claudeAvailable: true, claudeUsage: {fiveHourUsed: 0.4}});
  r.updateClaudeUsage({fiveHourUsed: 0.51, resetsAt: 1, status: 'allowed'});
  assert.equal(r.claudeAllowed(), false);
  assert.deepEqual(r.orderFor(1), ['gemini']);
  r.updateClaudeUsage(null); // 줄이 없으면 그대로
  assert.equal(r.claudeAllowed(), false);
  const r2 = createAnalysisRouter({claudeAvailable: true, claudeUsage: null});
  r2.updateClaudeUsage({fiveHourUsed: null, resetsAt: 1, status: 'rejected'});
  assert.equal(r2.claudeAllowed(), false);
});

test('길잡이: 한도에 걸린 모델은 이번 실행에서 빠지고, 둘 다 막히면 allBlocked(낮춰 돌리지 않음)', () => {
  const r = createAnalysisRouter({claudeAvailable: true, claudeUsage: {fiveHourUsed: 0.1}});
  r.markExhausted('gemini');
  assert.deepEqual(r.orderFor(0), ['claude']);
  assert.equal(r.allBlocked(), false);
  r.markExhausted('claude');
  assert.deepEqual(r.orderFor(0), []);
  assert.equal(r.allBlocked(), true);
  // 제미나이 막힘 + 클로드 50% 이상도 막힘
  const r2 = createAnalysisRouter({claudeAvailable: true, claudeUsage: {fiveHourUsed: 0.6}});
  assert.equal(r2.allBlocked(), false);
  r2.markExhausted('gemini');
  assert.equal(r2.allBlocked(), true);
  // 사용량을 모르는 클로드는 제미나이가 막힌 뒤의 대체로 쓸 수 있다
  const r3 = createAnalysisRouter({claudeAvailable: true, claudeUsage: null});
  r3.markExhausted('gemini');
  assert.deepEqual(r3.orderFor(0), ['claude']);
});

test('분석 대기 사유는 다시 돌릴 일로 분류된다(다음 새벽 매일 루프가 먼저 분석)', () => {
  assert.match(ANALYSIS_WAIT_REASON, /^분석 대기\(두 모델 한도\)/);
  assert.equal(isRetryableReason(ANALYSIS_WAIT_REASON), true);
  assert.equal(isRetryableReason('AI 분석 실패: x'), true);
  assert.equal(isRetryableReason('자막 받기 막힘(유튜브가 이 PC 요청을 잠시 막음, 나중에 다시 시도)'), true);
  assert.equal(isRetryableReason('교육 영상 아님(예능 클립)'), false);
  assert.equal(isRetryableReason('자막 없음/추출 실패'), false);
});

const fakeChild = ({stdout = '', code = 0, onStdin} = {}) => () => {
  const child = new EventEmitter();
  child.stdout = new EventEmitter();
  child.stderr = new EventEmitter();
  child.kill = () => {};
  child.stdin = {end: (text) => {
    onStdin?.(text);
    setImmediate(() => { if (stdout) child.stdout.emit('data', Buffer.from(stdout)); child.emit('close', code); });
  }};
  return child;
};

test('probeClaudeUsage: 하이쿠로 아주 작은 호출을 해 사용량 줄을 읽고, 실패하면 던지지 않고 null', async () => {
  let args;
  let stdin;
  const spawnImpl = (exe, a) => { args = a; return fakeChild({stdout: `{"type":"system"}\n${rateLine(0.09)}\n`, onStdin: (t) => { stdin = t; }})(); };
  const got = await probeClaudeUsage({exe: 'claude.exe', spawnImpl});
  assert.deepEqual(got, {fiveHourUsed: 0.09, resetsAt: 1796479800, status: 'allowed'});
  assert.equal(args[args.indexOf('--model') + 1], 'claude-haiku-5-5');
  assert.equal(args[args.indexOf('--output-format') + 1], 'stream-json');
  assert.ok(args.includes('--verbose'));
  assert.equal(args[args.indexOf('--tools') + 1], '');
  assert.equal(stdin, 'reply with just ok');
  assert.equal(await probeClaudeUsage({exe: 'claude.exe', spawnImpl: fakeChild({stdout: 'rate limit 줄 없음'})}), null);
  assert.equal(await probeClaudeUsage({exe: '', spawnImpl}), null);
  assert.equal(await probeClaudeUsage({exe: 'claude.exe', spawnImpl: () => { throw new Error('실행 불가'); }}), null);
  const errChild = () => { const c = new EventEmitter(); c.stdout = new EventEmitter(); c.stderr = new EventEmitter(); c.kill = () => {}; c.stdin = {end: () => setImmediate(() => c.emit('error', new Error('ENOENT')))}; return c; };
  assert.equal(await probeClaudeUsage({exe: 'claude.exe', spawnImpl: errChild}), null);
  // 시간 초과도 null
  const hang = () => { const c = new EventEmitter(); c.stdout = new EventEmitter(); c.stderr = new EventEmitter(); c.kill = () => {}; c.stdin = {end: () => {}}; return c; };
  assert.equal(await probeClaudeUsage({exe: 'claude.exe', spawnImpl: hang, timeoutMs: 20}), null);
});

test('소네트 분석 실행: 출력 속 사용량 줄을 돌려주고, 한도 오류는 quotaExhausted로 알린다', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'hub-route-claude-'));
  const out = path.join(dir, 'packaging.json');
  try {
    // 줄이 조각나 들어와도 읽는다
    const chunked = () => {
      const c = new EventEmitter();
      c.stdout = new EventEmitter(); c.stderr = new EventEmitter(); c.kill = () => {};
      c.stdin = {end: () => setImmediate(() => {
        const line = rateLine(0.27);
        c.stdout.emit('data', Buffer.from(line.slice(0, 40)));
        c.stdout.emit('data', Buffer.from(`${line.slice(40)}\n{"type":"result"}\n`));
        writeFileSync(out, '{"ok":1}');
        c.emit('close', 0);
      })};
      return c;
    };
    const ok = await runClaudeAnalysisChunk({exe: 'claude.exe', prompt: 'x', cwd: dir, expectedFilePath: out, spawnImpl: chunked});
    assert.equal(ok.ok, true);
    assert.deepEqual(ok.rateLimit, {fiveHourUsed: 0.27, resetsAt: 1796479800, status: 'allowed'});
    rmSync(out, {force: true});
    // 이용 한도 도달: 종료 코드 1 + 한도 문구
    const limited = fakeChild({stdout: `${rateLine(0.97, 'rejected')}\n{"type":"result","is_error":true,"result":"Claude usage limit reached"}\n`, code: 1});
    const lim = await runClaudeAnalysisChunk({exe: 'claude.exe', prompt: 'x', cwd: dir, expectedFilePath: out, spawnImpl: limited});
    assert.equal(lim.ok, false);
    assert.equal(lim.quotaExhausted, true);
    assert.equal(lim.rateLimit.status, 'rejected');
    // 한도와 상관없는 실패는 quotaExhausted가 아니다(사용량 줄이 있어도 매번 나오는 줄이라 한도로 보지 않음)
    const plain = await runClaudeAnalysisChunk({exe: 'claude.exe', prompt: 'x', cwd: dir, expectedFilePath: out, spawnImpl: fakeChild({stdout: `${rateLine(0.2)}\n`, code: 1})});
    assert.equal(plain.ok, false);
    assert.equal(plain.quotaExhausted, false);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

// analyzeThreeChunks를 가짜 실행기로: 첫 모델이 한도면 표시하고 다음 모델로, 못 쓰는 모델은 부르지 않는다.
const JSON_OK = '{"ok":1}';
const makeRunners = ({geminiQuota = false, claudeQuota = false, claudeRate = null} = {}) => {
  const calls = {gemini: 0, claude: 0};
  return {
    calls,
    runGemini: async ({expectedFilePath}) => {
      calls.gemini += 1;
      if (geminiQuota) return {ok: false, error: 'agy(gemini-4-neon-high) 종료 코드 3: RESOURCE_EXHAUSTED (code 429)'};
      writeFileSync(expectedFilePath, JSON_OK);
      return {ok: true, model: 'gemini-4-hydrogen-high'};
    },
    runClaude: async ({expectedFilePath}) => {
      calls.claude += 1;
      if (claudeQuota) return {ok: false, error: '소네트 종료 코드 1: usage limit reached', quotaExhausted: true, rateLimit: null};
      writeFileSync(expectedFilePath, JSON_OK);
      return {ok: true, model: 'claude-sonnet-5-5-low', rateLimit: claudeRate};
    },
  };
};
const chunkArgs = (tmpDir, router, order, runners) => ({video: {title: 't'}, transcriptText: 'x', keptComments: [], agyExe: 'agy', claudeExe: 'claude.exe', tmpDir, router, order, runGemini: runners.runGemini, runClaude: runners.runClaude});

test('분석 3덩어리: 제미나이가 한도면 표시하고 클로드로 넘기며, 영상 한 편은 같은 순서를 쓴다', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'hub-route-chunks-'));
  try {
    const router = createAnalysisRouter({claudeAvailable: true, claudeUsage: {fiveHourUsed: 0.1}});
    const runners = makeRunners({geminiQuota: true, claudeRate: {fiveHourUsed: 0.2, resetsAt: 1, status: 'allowed'}});
    const res = await analyzeThreeChunks(chunkArgs(dir, router, ['gemini', 'claude'], runners));
    assert.deepEqual(res.analysisModels, ['claude-sonnet-5-5-low']);
    assert.equal(runners.calls.claude, 3);
    assert.equal(router.isAllowed('gemini'), false);
    assert.equal(router.claudeUsed(), 0.2); // 호출 결과로 사용량이 갱신됨
    // 클로드 먼저인 영상: 제미나이는 부르지 않는다
    const router2 = createAnalysisRouter({claudeAvailable: true, claudeUsage: {fiveHourUsed: 0.1}});
    const r2 = makeRunners();
    const res2 = await analyzeThreeChunks(chunkArgs(dir, router2, ['claude', 'gemini'], r2));
    assert.deepEqual(res2.analysisModels, ['claude-sonnet-5-5-low']);
    assert.equal(r2.calls.gemini, 0);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('분석 3덩어리: 제미나이가 한도인데 클로드 사용이 50% 이상이면 낮춰 돌리지 않고 실패로 던진다(분석 대기로 감)', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'hub-route-block-'));
  try {
    const router = createAnalysisRouter({claudeAvailable: true, claudeUsage: {fiveHourUsed: 0.6}});
    const runners = makeRunners({geminiQuota: true});
    await assert.rejects(analyzeThreeChunks(chunkArgs(dir, router, ['gemini'], runners)), /제미나이 한도/);
    assert.equal(runners.calls.claude, 0);
    assert.equal(router.allBlocked(), true);
    // 클로드도 한도(오류)면 표시하고 던진다
    const router2 = createAnalysisRouter({claudeAvailable: true, claudeUsage: null});
    const r2 = makeRunners({geminiQuota: true, claudeQuota: true});
    await assert.rejects(analyzeThreeChunks(chunkArgs(dir, router2, ['gemini', 'claude'], r2)), /클로드 한도/);
    assert.equal(router2.allBlocked(), true);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('분석 3덩어리: 한도가 아닌 실패는 다른 모델로 넘기지 않고 그대로 던진다', async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'hub-route-nonquota-'));
  try {
    const router = createAnalysisRouter({claudeAvailable: true, claudeUsage: {fiveHourUsed: 0.1}});
    const calls = {claude: 0};
    await assert.rejects(analyzeThreeChunks({
      ...chunkArgs(dir, router, ['gemini', 'claude'], makeRunners()),
      runGemini: async () => ({ok: false, error: 'agy(x) 제한 시간(240000ms) 초과'}),
      runClaude: async () => { calls.claude += 1; return {ok: false, error: 'x'}; },
    }), /제한 시간/);
    assert.equal(calls.claude, 0);
    assert.equal(router.isAllowed('gemini'), true);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('자막 막힘 문: 켜 두면 막힌 뒤 후보는 요청하지 않는 표시(notRequested)로 건너뛰고, 꺼 두면 막혀도 계속 요청한다', async () => {
  const {createTranscriptGate, describeTranscriptSkip, TRANSCRIPT_BLOCK_REASON} = await import('../pillar2-competitor-hub.mjs');
  assert.equal(describeTranscriptSkip('IpBlocked: YouTube is blocking requests from your IP'), TRANSCRIPT_BLOCK_REASON);
  const on = createTranscriptGate(true);
  assert.equal(on.isBlocked(), false);
  on.observe(describeTranscriptSkip('자막 없음')); // 막힘이 아니면 그대로
  assert.equal(on.isBlocked(), false);
  on.observe(TRANSCRIPT_BLOCK_REASON);
  assert.equal(on.isBlocked(), true);
  assert.deepEqual(on.skipEntry('vvvvvvvvvvv'), {videoId: 'vvvvvvvvvvv', reason: TRANSCRIPT_BLOCK_REASON, notRequested: true});
  const off = createTranscriptGate(false);
  off.observe(TRANSCRIPT_BLOCK_REASON);
  assert.equal(off.isBlocked(), false);
});
