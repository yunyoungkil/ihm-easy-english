// PreToolUse 훅(matcher: Agent): 서브에이전트를 동시에 3명 이상 돌리지 못하게 막는다.
// 근거: 2026-11-15 Opus 점검 4명이 약 100만 토큰, Opus 구현 3명 동시 실행이 5시간 한도에 걸려 멈췄다.
// 문서 규칙("동시 2명 이하", CLAUDE.md)만으로는 지켜지지 않아 코드로 막는다.
// 센 방법: 대화 기록(transcript)에서 아직 결과(tool_result)가 안 온 Agent 호출 수.
// 한계: 백그라운드로 띄운 에이전트는 시작 직후 결과가 와서 세지 못한다.
// 2026-12-11 묶음 2-4: 제미나이(--agy)는 invoke_subagent 도구 전 훅에서 같은 막기를 한다. 제미나이 보조는 띄우면 바로 돌아오고
// 자기 기록(~/.gemini/antigravity/brain/<번호>/.system_generated/logs/transcript.jsonl)에서 따로 일하므로, 그 기록 끝을 보고 일하는 중인지 가린다.
import { closeSync, fstatSync, openSync, readFileSync, readSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLedger } from './ai-split.mjs';

const REPO_DIR = dirname(dirname(fileURLToPath(import.meta.url)));

export const MAX_CONCURRENT_AGENTS = 2;
export const SPLIT_RECORD_WINDOW_MS = 30 * 60 * 1000; // allow-literal: sonnet-worker 호출 전 최근 30분 맡긴 일 시작 기록 유효 창
const FUTURE_SKEW_MS = 60 * 1000; // allow-literal: PC 시계 미세 오차 1분 허용

/**
 * sonnet-worker를 부르기 전 최근 30분 안의 진행 중 맡긴 일 시작 기록(구현·클로드)이 있는지 확인한다.
 * 규칙을 확인하지 않고 바로 sonnet-worker를 부르는 사고를 막기 위한 가드(2026-12-15 두 AI 나누기 묶음 2).
 * 통과하면 null, 막아야 하면 안내 문장을 돌려준다.
 */
export function checkSonnetSplitRecord({
  toolInput,
  projectDir = REPO_DIR,
  now = Date.now(),
  windowMs = SPLIT_RECORD_WINDOW_MS,
  loadLedgerImpl = loadLedger,
} = {}) {
  if (toolInput?.subagent_type !== 'sonnet-worker') return null;
  let ledger;
  try {
    ledger = loadLedgerImpl(projectDir);
  } catch {
    ledger = [];
  }
  const rows = Array.isArray(ledger) ? ledger : [];
  const hasValid = rows.some((e) => {
    if (!e || e.end) return false;
    const s = e.start;
    if (!s || !['implement', 'research'].includes(s.role) || s.engine !== 'claude') return false; // 조사도 클로드 차례면 sonnet-worker로 넘긴다(research-run 안내, 12/15 검사 지적 1)
    if (s.override && !String(s.why ?? '').trim()) return false;
    const startMs = Date.parse(s.at);
    if (!Number.isFinite(startMs)) return false;
    return now - startMs <= windowMs && startMs - now <= FUTURE_SKEW_MS;
  });
  if (hasValid) return null;
  return [
    'sonnet-worker를 부르기 전에 최근 30분 안의 맡긴 일 시작 기록(구현 또는 조사·클로드)이 없습니다(2026-12-15 두 AI 나누기 규칙).',
    '먼저 규칙을 확인하고 시작 기록을 남기세요: npm run split -- start --role=implement --task="할 일" (조사면 --role=research)',
    '규칙이 제미나이를 골랐을 때는 이유를 함께 적어야 클로드로 덮어쓸 수 있습니다: --engine=claude --why="이유"',
  ].join('\n');
}

/** transcript 줄들에서 결과가 아직 없는 Agent 호출 id 목록을 돌려준다. */
export function pendingAgentCalls(lines) {
  const started = new Set();
  const done = new Set();
  for (const line of lines) {
    let o;
    try { o = JSON.parse(line); } catch { continue; }
    const c = o?.message?.content;
    if (!Array.isArray(c)) continue;
    for (const b of c) {
      if (b.type === 'tool_use' && b.name === 'Agent') started.add(b.id);
      if (b.type === 'tool_result' && b.tool_use_id) done.add(b.tool_use_id);
    }
  }
  return [...started].filter((id) => !done.has(id));
}

/** 이 호출을 막아야 하면 이유 문장을, 아니면 null을 돌려준다. */
export function checkAgentLimit(lines, selfId, max = MAX_CONCURRENT_AGENTS) {
  const others = pendingAgentCalls(lines).filter((id) => id !== selfId);
  if (others.length >= max) {
    return `서브에이전트가 이미 ${others.length}명 실행 중이다(동시 ${max}명 이하 규칙, CLAUDE.md). 앞 에이전트가 끝난 결과를 보고 다음을 정하거나, 사용자에게 예상 토큰을 알리고 허락을 받은 뒤 진행한다.`;
  }
  return null;
}

const SUBAGENT_TAIL_BYTES = 256 * 1024; // allow-literal: 보조 기록은 끝부분만 읽는다
// 보조 기록이 이만큼 안 바뀌었으면 끝난 것으로 본다(12/12 묶음 2 검사 지적: 실제 보조 121개 중 3개가 도중에 멈추거나 끝난 뒤 메시지만 받아
// 마지막 줄이 SYSTEM_MESSAGE인 채 며칠 남음 → 그 대화가 끝날 때까지 '일하는 중'으로 세어 정상 호출을 막았다). 30분: 보조가 긴 명령을 돌리는
// 동안은 기록이 멈출 수 있어 넉넉히 잡았다(작업 쪽지 IDLE 15분의 두 배).
export const SUBAGENT_IDLE_MS = 30 * 60 * 1000; // allow-literal: 보조가 끝난 것으로 볼 무변화 시간
const parseLine = (line) => { try { const v = JSON.parse(line); return v && typeof v === 'object' ? v : null; } catch { return null; } };

/**
 * 제미나이 보조 기록 끝부분 글이 '끝남'인가(순수 함수): 마지막 줄(EPHEMERAL_MESSAGE는 뺌)이 tool_calls 없는 PLANNER_RESPONSE.
 * 읽을 수 있는 줄이 하나도 없으면 아직 일하는 것으로 본다.
 */
export function isSubagentFinished(text) {
  const lines = String(text ?? '').split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!lines[i].trim()) continue;
    const e = parseLine(lines[i]);
    if (!e || e.type === 'EPHEMERAL_MESSAGE') continue;
    return e.type === 'PLANNER_RESPONSE' && !(Array.isArray(e.tool_calls) && e.tool_calls.length > 0);
  }
  return false;
}

const SUBAGENT_CREATED_RE = /Created the following subagent:[\s\S]*?"conversationId"\s*:\s*"([^"]+)"/;

/**
 * 제미나이 부모 대화 기록 줄들에서 보조 에이전트 상태를 센다(순수 함수).
 *  N = 마지막 PLANNER_RESPONSE의 invoke_subagent 호출 수(0이면 1로 침, 지금 막 띄우려는 묶음)
 *  R = 그 PLANNER_RESPONSE 앞 결과 줄에서 만든 보조 중 아직 일하는 수. readSub(번호)가 null/undefined면 기록 파일이 없는 것(일하는 것으로 셈),
 *      아니면 기록 끝부분 글 또는 {text, mtimeMs}. 끝난 답으로 끝났거나 기록이 SUBAGENT_IDLE_MS 넘게 안 바뀌었으면 끝남.
 *      R + N이 한도를 넘는 순간 더 안 센다.
 */
export function geminiSubagentState(lines, {readSub = () => null, max = MAX_CONCURRENT_AGENTS, now = Date.now(), idleMs = SUBAGENT_IDLE_MS} = {}) {
  let lastIdx = -1;
  let calls = 0;
  const entries = [];
  for (const line of lines) {
    if (!line || (!line.includes('PLANNER_RESPONSE') && !line.includes('Created the following subagent'))) { entries.push(null); continue; }
    entries.push(parseLine(line));
  }
  entries.forEach((e, i) => {
    if (e?.type === 'PLANNER_RESPONSE') {
      lastIdx = i;
      calls = (Array.isArray(e.tool_calls) ? e.tool_calls : []).filter((c) => c?.name === 'invoke_subagent').length;
    }
  });
  const n = calls || 1;
  const ids = [];
  entries.forEach((e, i) => {
    if (i >= lastIdx && lastIdx >= 0) return;
    if (e?.type !== 'GENERIC' || typeof e.content !== 'string') return;
    const id = SUBAGENT_CREATED_RE.exec(e.content)?.[1];
    if (id && !ids.includes(id)) ids.push(id);
  });
  let working = 0;
  for (const id of ids) {
    const got = readSub(id);
    const text = got != null && typeof got === 'object' ? got.text : got;
    const mtimeMs = got != null && typeof got === 'object' ? got.mtimeMs : null;
    const idle = Number.isFinite(mtimeMs) && now - mtimeMs > idleMs;
    if (text == null || (!isSubagentFinished(text) && !idle)) working += 1;
    if (working + n > max) break;
  }
  return {working, requested: n, total: working + n};
}

function readFileTail(path, bytes = SUBAGENT_TAIL_BYTES) {
  const fd = openSync(path, 'r');
  try {
    const size = fstatSync(fd).size;
    const start = Math.max(0, size - bytes);
    const buf = Buffer.alloc(size - start);
    readSync(fd, buf, 0, buf.length, start);
    const text = buf.toString('utf8');
    return start > 0 ? text.slice(text.indexOf('\n') + 1) : text; // 잘린 첫 줄은 버린다
  } finally {
    closeSync(fd);
  }
}

const geminiDenyText = (working, requested) => `보조 에이전트가 이미 ${working}명 일하는 중인데 ${requested}명을 더 띄우려 합니다(동시 ${MAX_CONCURRENT_AGENTS}명 이하 규칙). 앞 보조 에이전트가 끝난 결과를 보고 다음을 정하거나 한 번에 ${MAX_CONCURRENT_AGENTS}명 이하로 나눠 띄우세요.`;

/** 제미나이 도구 전 훅 입력 하나를 판정한다. 막을 때만 JSON 글을, 아니면 null. 읽기 실패·오류는 통과(null). */
export function decideGeminiSubagent(input, {brainDir} = {}) {
  try {
    if (input?.toolCall?.name !== 'invoke_subagent') return null;
    let path = input.transcriptPath;
    if (!path && input.conversationId) path = join(brainDir ?? join(homedir(), '.gemini', 'antigravity', 'brain'), input.conversationId, '.system_generated', 'logs', 'transcript.jsonl');
    if (!path) return null;
    const brain = brainDir ?? (input.transcriptPath ? dirname(dirname(dirname(dirname(input.transcriptPath)))) : join(homedir(), '.gemini', 'antigravity', 'brain'));
    const lines = readFileSync(path, 'utf8').split('\n');
    const readSub = (id) => {
      const file = join(brain, id, '.system_generated', 'logs', 'transcript.jsonl');
      try { return {text: readFileTail(file), mtimeMs: statSync(file).mtimeMs}; } catch { return null; }
    };
    const state = geminiSubagentState(lines, {readSub});
    if (state.total > MAX_CONCURRENT_AGENTS) return JSON.stringify({decision: 'deny', reason: geminiDenyText(state.working, state.requested)});
    return null;
  } catch {
    return null;
  }
}

async function main() {
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  let input;
  try { input = JSON.parse(raw); } catch { return; }
  if (process.argv.includes('--agy')) {
    const out = decideGeminiSubagent(input);
    if (out) process.stdout.write(`${out}\n`);
    return;
  }
  if (input.tool_name !== 'Agent') return;
  if (input.transcript_path) {
    let lines = null;
    try { lines = readFileSync(input.transcript_path, 'utf8').split('\n').filter(Boolean); } catch { lines = null; }
    if (lines) {
      const reason = checkAgentLimit(lines, input.tool_use_id);
      if (reason) {
        process.stderr.write(reason + '\n');
        process.exit(2);
      }
    }
  }
  const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || REPO_DIR;
  const splitReason = checkSonnetSplitRecord({toolInput: input.tool_input, projectDir});
  if (splitReason) {
    process.stderr.write(splitReason + '\n');
    process.exit(2);
  }
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  main();
}
