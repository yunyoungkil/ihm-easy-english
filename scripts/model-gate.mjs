// 모델·강도 문지기 훅: 길 안내 도장 찍기 · 기준 미달이면 막기 · 도장 파일 손으로 쓰기 막기 · 안내판 (2026-12-11 논의 2026-12-11-plan-ai-parity-takeover 묶음 8-4·8-5).
//   node scripts/model-gate.mjs [--agy]           도구 쓰기 전 훅(클로드 PreToolUse · 제미나이 PreToolUse)
//   node scripts/model-gate.mjs --board [--agy]   요청 받을 때 안내판(클로드 UserPromptSubmit · 제미나이 PreInvocation)
// 규칙: 통과할 때는 아무것도 출력하지 않는다(제미나이 {"decision":"allow"}는 확인 단계를 건너뛰므로 쓰지 않는다).
//       훅 자신이 고장 나면 막지 않고 통과시킨다(고장 난 훅이 모든 작업을 멈추면 안 된다).
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, renameSync, writeFileSync} from 'node:fs';
import {hostname, tmpdir} from 'node:os';
import {basename, dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {removeFileSync} from './fs-safe.mjs';
import {readGeminiContextTokens} from './gemini-context.mjs';
import {describeCurrent, effortRank, geminiTranscriptPath, loadTiers, meetsTier, normalizeModel, readClaudeCurrent, readFirstUserText, readGeminiCurrent, readTail} from './model-stamp.mjs';
import {SLIP_DIR, buildHandoffText, checkSlipFilled, implRelOf, listSlips, pickChangeableFiles, readStamps, resolveSlip, reviewTierRoleOf, slipStatus, writeStamp} from './route-slip.mjs';

const REPO_DIR = dirname(dirname(fileURLToPath(import.meta.url)));
const isBlank = (v) => typeof v !== 'string' || v.trim() === '';

// ───────── 입력 읽기 ─────────

function unquote(v) {
  if (typeof v !== 'string') return null;
  const t = v.trim();
  if (t.length >= 2 && t.startsWith('"') && t.endsWith('"')) {
    try {
      const parsed = JSON.parse(t);
      if (typeof parsed === 'string') return parsed;
    } catch { /* 따옴표 벗기기에 실패하면 그대로 쓴다 */ }
  }
  return t;
}

export function parseHookInput(raw) {
  let input;
  try {
    input = typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    return null;
  }
  if (!input || typeof input !== 'object') return null;
  const agy = Boolean(input.hookEventName || input.toolCall);
  const out = {
    agy, event: null, tool: null, command: null, filePath: null, agent: null, session: null,
    transcriptPath: null, conversationId: null, artifactDir: null, invocationNum: null, lastUserInput: null, subagent: null,
  };
  if (agy) {
    const args = input.toolCall?.args ?? {};
    out.event = input.hookEventName ?? null;
    out.tool = input.toolCall?.name ?? null;
    if (out.tool === 'run_command') out.command = typeof args.CommandLine === 'string' ? args.CommandLine : null;
    if (out.tool === 'write_file' || out.tool === 'edit_file') out.filePath = unquote(args.Path ?? args.TargetFile);
    out.session = input.conversationId ?? null;
    out.conversationId = input.conversationId ?? null;
    out.transcriptPath = input.transcriptPath ?? null;
    out.artifactDir = input.artifactDirectoryPath ?? null;
    out.invocationNum = input.invocationNum ?? null;
    out.lastUserInput = typeof input.lastUserInput === 'string' ? input.lastUserInput : null;
    return out;
  }
  const ti = input.tool_input ?? {};
  out.event = input.hook_event_name ?? null;
  out.tool = input.tool_name ?? null;
  if (out.tool === 'Bash' || out.tool === 'PowerShell') out.command = typeof ti.command === 'string' ? ti.command : null;
  if (out.tool === 'Write' || out.tool === 'Edit') out.filePath = typeof ti.file_path === 'string' ? ti.file_path : null;
  if (out.tool === 'Agent') out.agent = {type: ti.subagent_type ?? null, model: ti.model ?? null, effort: ti.effort ?? null, prompt: typeof ti.prompt === 'string' ? ti.prompt : ''};
  out.session = input.session_id ?? null;
  out.transcriptPath = input.transcript_path ?? null;
  out.lastUserInput = typeof input.prompt === 'string' ? input.prompt : null;
  // 보조 에이전트 안에서 불린 훅 입력에만 agent_id가 들어 있다(agent_type은 --agent 메인에도 올 수 있어 agent_id로만 가린다)
  out.subagent = input.agent_id ? {id: input.agent_id, type: input.agent_type ?? null} : null;
  return out;
}

// 명령 줄을 낱말로 자른다(따옴표 안은 한 낱말, 따옴표 밖 && || ; | 줄바꿈에서 끝낸다).
function tokenizeUntilBreak(text) {
  const tokens = [];
  let cur = '';
  let quote = null;
  let has = false;
  const push = () => { if (has) tokens.push(cur); cur = ''; has = false; };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === quote) quote = null;
      else cur += ch;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; has = true; continue; }
    if (ch === '&' || ch === '|' || ch === ';' || ch === '\n' || ch === '\r') { push(); return tokens; }
    if (/\s/.test(ch)) { push(); continue; }
    cur += ch;
    has = true;
  }
  push();
  return tokens;
}

const ROUTE_SUBS = 'new|ready|stamp|handoff|review-done|done|list|report';
const ROUTE_RE = new RegExp(`(?:\\bnode\\s+["']?[^\\s"']*route-slip\\.mjs["']?|\\bnpm\\s+run\\s+route(?:\\s+--)?)\\s+(${ROUTE_SUBS})(?![\\w-])([^\\n]*)`);

export function findRouteCommand(command) {
  if (isBlank(command)) return null;
  const m = ROUTE_RE.exec(command);
  if (!m) return null;
  const args = tokenizeUntilBreak(m[2]);
  const slip = args.find((a) => !a.startsWith('--')) ?? null;
  const roleArg = args.find((a) => a.startsWith('--role='));
  return {sub: m[1], slip, role: roleArg ? roleArg.slice('--role='.length) : null, args};
}

export function findSlipInText(text) {
  if (typeof text !== 'string') return null;
  for (const m of text.matchAll(/knowledge[\\/]handoff[\\/]route-slips[\\/][^\s"'`)\]>]+?\.md/g)) {
    const rel = m[0].replace(/\\/g, '/');
    if (!rel.endsWith('.review.md')) return rel;
  }
  return null;
}

// ───────── 막을 때 보여 줄 글 ─────────

const hasBatchim = (word) => {
  const code = word.charCodeAt(word.length - 1);
  return code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 !== 0;
};
const iyeyo = (word) => `${word}${hasBatchim(word) ? '이에요' : '예요'}`;
const capital = (s) => (isBlank(s) ? '' : s[0].toUpperCase() + s.slice(1));

export function buildGuide({role, current, tiers, check, app, pasteText, transcriptPath, unread}) {
  const label = tiers?.roles?.[role]?.label ?? role;
  const nowText = current ? describeCurrent(current) : '모델·강도를 읽지 못함';
  const lines = [`이건 ${iyeyo(label)}. 지금은 ${iyeyo(nowText)}.`];
  if (!current || isBlank(current.family) || isBlank(current.effort)) {
    // 못 읽은 까닭(unread, diagnoseUnread가 가림): 새 대화 첫 명령에서는 기록이 조금 늦게 써져 생긴다(2026-12-11 bug-20261211-9).
    if (unread === 'no-answer') {
      lines.push('이 대화의 첫 답이 아직 대화 기록에 안 들어가 모델·강도를 못 읽었습니다(새 대화 첫 명령에서 생김). 같은 명령을 한 번 더 부르면 됩니다 — 도장을 찍지 않고 멈춥니다.');
    } else if (unread === 'no-file') {
      lines.push(`대화 기록 파일이 아직 없어 모델·강도를 읽지 못했습니다(${transcriptPath}). 새 대화 첫 명령이면 같은 명령을 한 번 더 부르면 되고, 계속되면 기록 위치가 바뀌었을 수 있습니다 — 도장을 찍지 않고 멈춥니다.`);
    } else {
      lines.push(`대화 기록에서 모델·강도를 읽지 못했습니다(${isBlank(transcriptPath) ? '기록 경로를 모름' : transcriptPath}). 기록 위치나 형식이 바뀌었을 수 있습니다 — 도장을 찍지 않고 멈춥니다.`);
    }
    return lines.join('\n');
  }
  const howApp = current.app ?? app;
  const how = tiers?.howToChange?.[howApp] ?? tiers?.howToChange?.[app] ?? {};
  const why = check?.why ?? '';
  if (/모델이 필요합니다/.test(why) && Array.isArray(check?.need?.families) && check.need.families.length) {
    lines.push(`모델을 ${capital(check.need.families[0])}(으)로 바꾸고 새 대화를 열어 주세요 — ${how.model ?? ''}`.trimEnd());
    if (!isBlank(pasteText)) {
      lines.push('새 대화에 그대로 붙여 넣을 글:');
      lines.push(pasteText);
    }
  } else if (/강도 .* 이상이 필요합니다/.test(why)) {
    lines.push(`강도를 올려 주세요 — ${how.effort ?? ''}. 바꾼 뒤 같은 일을 다시 시키면 됩니다.`);
  } else if (why) {
    lines.push(why);
  }
  return lines.join('\n');
}

// 클로드 대화 기록 끝에서 대표님이 마지막으로 보낸 글(없으면 null, 600자까지)
export function readLastClaudeUserText(transcriptPath) {
  if (isBlank(transcriptPath)) return null;
  let tail;
  try {
    tail = readTail(transcriptPath);
  } catch {
    return null;
  }
  const lines = tail.text.split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i--) {
    if (!lines[i].trim()) continue;
    let entry;
    try { entry = JSON.parse(lines[i]); } catch { continue; }
    if (entry?.type !== 'user' || entry?.message?.role !== 'user') continue;
    const c = entry.message.content;
    const text = typeof c === 'string' ? c : Array.isArray(c) ? c.filter((b) => b?.type === 'text').map((b) => b.text).join('\n') : '';
    const t = text.trim();
    if (!t || t.startsWith('<system-reminder>')) continue;
    return t.slice(0, 600);
  }
  return null;
}

// ───────── 도구 쓰기 전 판정 ─────────

// 쓰기 낱말은 같은 명령 마디(| ; & 줄바꿈 전) 안에서 도장 파일 이름보다 앞에 있을 때만 건다
// (12/11: 'rm -rf <임시 폴더>; git add <도장 파일>'처럼 다른 마디의 rm까지 걸려 메인 커밋 명령이 막힘).
const STAMP_WRITE_RE = />{1,2}\s*["']?[^\s"'|;&<>]*\.stamps\.json|(?:\bOut-File\b|\bSet-Content\b|\bAdd-Content\b|writeFile|\bsed\s+-i\b|\bcp\s|\bmv\s|\brm\s|\bRemove-Item\b|\bCopy-Item\b|\bMove-Item\b|\btee\s)[^|;&\n]*\.stamps\.json/i;
const STAMP_FILE_DENY = '도장 파일은 문지기 장치만 씁니다. 손으로 쓴 도장은 믿을 수 없어 막았습니다.';
// buildHandoffText의 검사 글 첫 줄에 있는 글자(시험으로 못 박음). 검사 도장은 이 글로 시작한 새 대화에서만 찍는다.
export const NEW_CHAT_MARKER = '새 대화에 붙여 넣습니다';
// 메인이 화면 없이 띄우는 제미나이 구현 일꾼 대화의 첫 줄 표시(impl-run이 첫 글 맨 앞에 넣는다, 2026-12-14 묶음 2-3)
export const IMPL_CHAT_MARKER = '화면 없이 띄운 구현 일꾼 대화입니다';
const IMPL_CLOSED_DENY = '검사가 끝난 길 안내는 구현 일꾼이 고치지 않습니다.';
const WRITE_TOOLS = ['Write', 'Edit', 'write_file', 'edit_file'];
const NEED_DESIGN_STAMP = '설계 완료 도장이 없는 길 안내입니다 — 설계한 대화에서 ready부터.';

// ───────── 새 대화 첫 명령: 기록이 조금 늦게 써져 모델을 못 읽을 때 다시 읽기 (2026-12-11 bug-20261211-9) ─────────
// 실측: 첫 도구 호출의 답 줄 시각 13:09:58.892, 막힌 시각 13:09:59.106(0.2초 뒤)인데 그때 기록 파일에는 답 줄이 아직 없었다.
export const READ_RETRY_TIMES = 12; // allow-literal: 다시 읽는 횟수(150ms씩 12번 = 약 1.8초)
export const READ_RETRY_MS = 150; // allow-literal: 다시 읽는 간격
export function defaultSleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/** 읽기 함수가 null을 주면 간격을 두고 다시 읽는다(최대 times번). 읽히면 바로 돌려주고, 끝까지 null이면 null. */
export function readWithRetry(read, {sleep = defaultSleep, times = READ_RETRY_TIMES, intervalMs = READ_RETRY_MS} = {}) {
  let cur = read();
  for (let i = 0; i < times && !cur; i++) {
    sleep(intervalMs);
    cur = read();
  }
  return cur ?? null;
}

// wait: false면 기다리지 않는다(요청 받을 때 안내판은 첫 답 전에도 바로 떠야 하므로).
export function defaultReadCurrent(input, {sleep, wait = true} = {}) {
  if (!input.agy) {
    if (!input.transcriptPath) return null;
    const read = () => readClaudeCurrent(input.transcriptPath);
    return wait ? readWithRetry(read, {sleep}) : read();
  }
  let cur = input.transcriptPath ? readGeminiCurrent(input.transcriptPath) : null;
  if (!cur && input.conversationId) cur = readGeminiCurrent(geminiTranscriptPath(input.conversationId));
  return cur;
}

// 모델·강도를 못 읽은 까닭: 'no-path'(기록 경로 모름) · 'no-file'(파일 없음) · 'no-answer'(파일은 있는데 답 줄이 아직 없음) · 'no-model'(답 줄은 있는데 모델 칸을 못 읽음)
export function diagnoseUnread(input) {
  try {
    let path = isBlank(input.transcriptPath) ? null : input.transcriptPath;
    if (input.agy && !isBlank(input.conversationId) && (!path || !existsSync(path))) path = geminiTranscriptPath(input.conversationId);
    if (!path) return 'no-path';
    if (!existsSync(path)) return 'no-file';
    const marker = input.agy ? '"type":"PLANNER_RESPONSE"' : '"type":"assistant"';
    const tail = readTail(path);
    if (tail.text.includes(marker)) return 'no-model';
    if (!tail.whole && readFileSync(path, 'utf8').includes(marker)) return 'no-model';
    return 'no-answer';
  } catch {
    return 'no-model';
  }
}

// ───────── 커밋 모델 쪽지 (2026-12-11 묶음 2-5): 커밋 명령을 부른 모델을 git 폴더에 적어 두고 commit-msg 검사가 서명과 맞춰 본다 ─────────
export const COMMIT_NOTE_NAME = 'ai-commit-model.json';
export const COMMIT_NOTE_MAX_AGE_MS = 30 * 60 * 1000; // allow-literal: 쪽지가 믿을 만한 시간(30분)
const COMMIT_NOTE_RECENT_MAX = 10; // allow-literal: 최근 커밋 모델 쪽지 보관 최대 건수
const COMMIT_NOTE_COMMAND_MAX_CHARS = 4000; // allow-literal: 커밋 명령 저장 최대 길이
const COMMIT_SUBJECT_MATCH_MIN_LEN = 8; // allow-literal: 커밋 제목 매칭 최소 길이(짧은 제목 오탐 방지)
// 이어 붙은 명령 한 토막의 맨 앞이 git commit인가. 앞에 올 수 있는 것: 환경 변수 지정(A=b), PowerShell `if ($?) {`, 여는 괄호.
const COMMIT_SEGMENT_RE = /^\s*(?:if\s*\(\s*\$\?\s*\)\s*\{\s*|[{(]\s*)*(?:[A-Za-z_][A-Za-z0-9_]*=\S*\s+)*git(?:\s+(?:-c|-C)\s+\S+)*\s+commit(?![-\w])/;

/** 붙여 넣는 글 본문(<<EOF … EOF)을 지운다. 본문 안의 `git commit` 글자는 명령이 아니다. */
function stripHeredocBodies(command) {
  const lines = String(command).split(/\r?\n/);
  const out = [];
  let end = null; // 지금 건너뛰는 본문의 끝 표시
  let dash = false;
  for (const line of lines) {
    if (end !== null) {
      if ((dash ? line.replace(/^\t+/, '') : line).trim() === end) end = null;
      continue;
    }
    out.push(line);
    const m = /<<(-?)\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\2/.exec(line);
    if (m) { end = m[3]; dash = m[1] === '-'; }
  }
  return out.join('\n');
}

/**
 * 명령 줄이 실제로 git commit을 부르는가. 이어 붙은 명령(&&·||·;·|·줄바꿈)을 토막으로 나눠 토막의 맨 앞만 본다 —
 * `git commit -m`·`cd a && git commit`·`git -c a=b commit`은 걸리고, 붙여 넣는 글 본문·`echo "git commit"`·
 * `grep "git commit"`·`git commit-tree`·`git log --grep=commit`은 안 걸린다(12/11 구현 중 heredoc 글자로 쪽지가 써진 일).
 */
export function isGitCommitCommand(command) {
  if (isBlank(command)) return false;
  return stripHeredocBodies(command).split(/&&|\|\||;|\||\r?\n/).some((part) => COMMIT_SEGMENT_RE.test(part));
}

/** 커밋 모델 쪽지 경로. 환경 변수 AI_COMMIT_MODEL_PATH가 있으면 그 경로(시험용), 아니면 <git 폴더>/ai-commit-model.json. */
export function commitModelNotePath(projectDir = REPO_DIR) {
  if (process.env.AI_COMMIT_MODEL_PATH) return process.env.AI_COMMIT_MODEL_PATH;
  let gitDir = '';
  try {
    gitDir = execFileSync('git', ['rev-parse', '--absolute-git-dir'], {cwd: projectDir, encoding: 'utf8', timeout: 5000, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore']}).trim(); // allow-literal: git 호출 상한 5초
  } catch { /* git 폴더를 못 구하면 저장소/.git */ }
  return join(gitDir || join(projectDir, '.git'), COMMIT_NOTE_NAME);
}

/** 쪽지를 읽는다. 없거나 깨졌으면 null. 오래됐는지는 isFreshCommitNote로 따로 본다. */
export function readCommitModelNote(path) {
  try {
    const note = JSON.parse(readFileSync(path, 'utf8'));
    return note && typeof note === 'object' ? note : null;
  } catch {
    return null;
  }
}

/** 쪽지가 30분 안인가. 시각을 못 읽으면 믿지 않는다(거짓). */
export function isFreshCommitNote(note, now = new Date()) {
  const at = Date.parse(note?.at);
  if (!Number.isFinite(at)) return false;
  return now.getTime() - at <= COMMIT_NOTE_MAX_AGE_MS;
}

// 클로드 보조 에이전트 기록 옆의 .meta.json에서 모델을 읽는다. 이 PC 실측(설명 파일 116개, 12/11): model이 보조의 실제 모델
// (전체 이름 또는 'sonnet' 같은 줄임말)이고, pickedEffortModel은 **부른 쪽 대화의 모델**이다(Sonnet 보조인데 claude-opus-5-5로 적힌 것 27개).
// model이 비어 있으면 보조가 부른 쪽 모델을 그대로 쓰므로 그때만 pickedEffortModel을 쓴다. 순서를 바꾸면 Sonnet 보조를 Opus로 읽는다.
function readSubagentMeta(metaPath) {
  let meta;
  try {
    meta = JSON.parse(readFileSync(metaPath, 'utf8'));
  } catch {
    return null;
  }
  const effort = isBlank(meta?.effort) ? null : meta.effort;
  for (const raw of isBlank(meta?.model) ? [meta?.pickedEffortModel] : [meta.model]) {
    if (isBlank(raw)) continue;
    const norm = normalizeModel(raw, effort);
    if (norm && norm.app === 'claude') return {...norm, session: null, at: null};
    if (/^(opus|sonnet|haiku|fable)$/i.test(raw.trim())) return {app: 'claude', family: raw.trim().toLowerCase(), effort, raw: raw.trim(), session: null, at: null};
  }
  return null;
}

/**
 * 이 도구 호출을 실제로 한 모델. ① 클로드 보조 에이전트 안이면 그 보조의 기록(<기록 폴더>/<대화 번호>/subagents/agent-<id>.jsonl, 없으면 meta.json)
 * ② 클로드 메인이면 대화 기록(늦게 써질 수 있어 다시 읽기) ③ 제미나이면 제미나이 기록. 못 읽으면 null.
 */
export function readActorModel(input, {sleep} = {}) {
  if (!input.agy && input.subagent && !isBlank(input.transcriptPath)) {
    const conv = !isBlank(input.session) ? input.session : basename(input.transcriptPath, '.jsonl');
    const dir = join(dirname(input.transcriptPath), conv, 'subagents');
    const cur = readClaudeCurrent(join(dir, `agent-${input.subagent.id}.jsonl`));
    return cur ?? readSubagentMeta(join(dir, `agent-${input.subagent.id}.meta.json`));
  }
  return defaultReadCurrent(input, {sleep});
}

/** 커밋 모델 쪽지를 쓴다. 못 읽으면 family를 'unknown'으로 적어(커밋 검사가 건너뜀) 앞 쪽지가 남아 거짓 판정을 하지 않게 하고, 30분 안 최근 명령 목록(recent)을 최대 10건 유지한다. 던지지 않는다. */
export function writeCommitModelNote(input, {projectDir = REPO_DIR, now, readActor = readActorModel, pc = hostname()} = {}) {
  try {
    let cur = null;
    let failure = null;
    try {
      cur = readActor(input) ?? null;
    } catch (err) {
      failure = err.message;
    }
    const at = nowIso(now);
    const atMs = Date.parse(at);
    const nowDate = Number.isFinite(atMs) ? new Date(atMs) : new Date();
    const baseFields = {
      app: cur?.app ?? (input.agy ? 'gemini' : 'claude'),
      family: cur?.family ?? 'unknown',
      effort: cur?.effort ?? null,
      raw: cur?.raw ?? null,
      via: input.agy ? 'gemini-hook' : input.subagent ? 'claude-subagent' : 'claude-hook',
      session: input.session ?? null,
      subagent: input.subagent?.id ?? null,
      at,
      pc,
      readFailure: cur ? null : (failure ?? '모델·강도를 읽지 못함'),
    };
    const entry = {
      ...baseFields,
      command: input?.command == null ? '' : String(input.command).slice(0, COMMIT_NOTE_COMMAND_MAX_CHARS),
    };
    const path = commitModelNotePath(projectDir);
    const prev = readCommitModelNote(path);
    let prevList = [];
    if (prev) {
      if (Array.isArray(prev.recent)) {
        prevList = prev.recent.filter((item) => item && typeof item === 'object');
      } else if (prev.at || prev.family || prev.app) {
        const {recent: _ignored, ...top} = prev;
        prevList = [top];
      }
    }
    const recent = [...prevList, entry]
      .filter((item) => isFreshCommitNote(item, nowDate))
      .slice(-COMMIT_NOTE_RECENT_MAX);
    const note = {...baseFields, recent};
    mkdirSync(dirname(path), {recursive: true});
    const json = `${JSON.stringify(note, null, 2)}\n`;
    const tmpPath = `${path}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2, 8)}.tmp`;
    try {
      writeFileSync(tmpPath, json, 'utf8');
      renameSync(tmpPath, path);
    } catch {
      try { removeFileSync(tmpPath); } catch { /* 임시 파일 정리 실패는 무시 */ }
      writeFileSync(path, json, 'utf8');
    }
    return note;
  } catch {
    return null;
  }
}

/**
 * 커밋 메시지의 제목 줄(# 아닌 첫 비어 있지 않은 줄, 8자 이상일 때만)을 command에 담은
 * 30분 안 항목 중 가장 최근 것을 돌려준다. 없으면 원래 note 그대로(지금 동작).
 */
export function pickCommitNoteForMessage(note, message, now = new Date()) {
  if (!note || typeof note !== 'object') return note;
  if (!Array.isArray(note.recent) || note.recent.length === 0) return note;
  const lines = String(message ?? '').split(/\r?\n/).filter((l) => !l.startsWith('#'));
  const subject = (lines.find((l) => l.trim()) ?? '').trim();
  if (subject.length < COMMIT_SUBJECT_MATCH_MIN_LEN) return note;
  const nowDate = now instanceof Date ? now : new Date(now);
  if (!Number.isFinite(nowDate.getTime())) return note;
  let best = null;
  let bestAt = -Infinity;
  for (const item of note.recent) {
    if (!item || typeof item !== 'object') continue;
    if (!isFreshCommitNote(item, nowDate)) continue;
    if (typeof item.command !== 'string' || !item.command.includes(subject)) continue;
    const t = Date.parse(item.at);
    if (t >= bestAt) {
      best = item;
      bestAt = t;
    }
  }
  return best ?? note;
}

const nowIso = (now) => (typeof now === 'function' ? now() : now instanceof Date ? now.toISOString() : now ?? new Date().toISOString());

function safeRead(readCurrent, input, opts) {
  try {
    return readCurrent(input, opts) ?? null;
  } catch {
    return null;
  }
}

function slipPathOf(arg, projectDir) {
  try {
    return resolveSlip(arg, projectDir);
  } catch {
    return null;
  }
}

// 검사 결과 파일(<길 안내>.review.md) 경로면 짝 길 안내(<이름>.md)의 절대 경로를, 아니면 null (2026-12-14 묶음 2-1).
// 경로는 역슬래시·절대 경로 모두 받는다. 파일 옆에 짝이 있으면 그것을, 없으면 저장소의 길 안내 폴더에서 찾는다.
export function reviewSlipOfFile(filePath, projectDir = REPO_DIR) {
  if (isBlank(filePath)) return null;
  const norm = filePath.replace(/\\/g, '/');
  const m = /(?:^|\/)knowledge\/handoff\/route-slips\/([^/]+)\.review\.md$/.exec(norm);
  if (!m) return null;
  const candidates = [];
  if (/^([A-Za-z]:)?\//.test(norm)) candidates.push(norm.replace(/\.review\.md$/, '.md'));
  candidates.push(join(projectDir, SLIP_DIR, `${m[1]}.md`));
  const hit = candidates.find((c) => existsSync(c));
  return hit ? resolve(hit) : null;
}

function reviewRoleForSlip(slipPath, tierTable) {
  if (!tierTable?.roles?.reviewLight) return 'review';
  try {
    const role = reviewTierRoleOf(readFileSync(slipPath, 'utf8'));
    return tierTable.roles[role] ? role : 'review';
  } catch {
    return 'review';
  }
}

// 검사 도장을 찍기 전 대화 조건: 설계·구현한 대화가 아니고, 검사 글로 시작한 새 대화여야 한다. 막을 글(없으면 null).
function reviewSessionProblem({doc, session, input, readFirst, slipRel, current, tierTable}) {
  const used = doc.stamps.filter((s) => (s.role === 'design' || s.role === 'implement') && !isBlank(s.session)).map((s) => s.session);
  if (!isBlank(session) && used.includes(session)) {
    const text = buildHandoffText({slipRel, to: 'review', tokens: 'both', app: current.app, tiers: tierTable});
    return `이 창은 이 길 안내를 설계(또는 구현)한 창입니다. 새 대화를 열고 아래 글만 붙여 넣으세요.\n${text}`;
  }
  // 검사는 '검사 글로 시작한 새 대화'에서만: 앞 흐름이 섞이지 않게 하는 것이 새 대화의 목적이다
  const first = safeRead(readFirst, input);
  if (!first || first.compacted || typeof first.text !== 'string' || !first.text.includes(NEW_CHAT_MARKER)) {
    const text = buildHandoffText({slipRel, to: 'review', tokens: 'both', app: current.app, tiers: tierTable});
    return `이 대화는 검사 글로 시작한 새 대화가 아닙니다 — 앞 대화의 흐름이 검사에 섞입니다. 새 대화를 열고 아래 글만 붙여 넣으세요.\n${text}`;
  }
  return null;
}

// 쓰려는 파일이 목록의 파일인지(저장소 기준 상대·절대·역슬래시 모두, 윈도우는 대소문자 무시). 5-3의 두 번째 울타리.
function samePath(projectDir, filePath, rel) {
  const norm = (p) => {
    const abs = resolve(projectDir, String(p).replace(/\\/g, '/')).replace(/\\/g, '/');
    return process.platform === 'win32' ? abs.toLowerCase() : abs;
  };
  return norm(filePath) === norm(rel);
}

// 이 대화의 첫 사용자 글. 제미나이는 transcriptPath로 못 읽으면 대화 번호로 만든 기본 경로를 쓴다.
function defaultReadFirst(input) {
  const app = input.agy ? 'gemini' : 'claude';
  let first = isBlank(input.transcriptPath) ? null : readFirstUserText(input.transcriptPath, app);
  if (!first && input.agy && input.conversationId) first = readFirstUserText(geminiTranscriptPath(input.conversationId), app);
  return first;
}

export function decideTool(input, {projectDir = REPO_DIR, tiers, now, readCurrent = defaultReadCurrent, readFirst = defaultReadFirst} = {}) {
  const pass = {action: 'pass'};
  if (!input) return pass;
  const tierTable = tiers ?? loadTiers(projectDir);
  const at = nowIso(now);
  const via = input.agy ? 'gemini-hook' : 'claude-hook';

  // 1·2. 도장 파일은 손으로 쓰지 못한다 (값싼 글자 검사만)
  if (typeof input.filePath === 'string' && input.filePath.endsWith('.stamps.json')) return {action: 'deny', message: STAMP_FILE_DENY};
  if (typeof input.command === 'string' && input.command.includes('.stamps.json') && STAMP_WRITE_RE.test(input.command)) {
    return {action: 'deny', message: STAMP_FILE_DENY};
  }

  const route = findRouteCommand(input.command);

  // 2-1. 보조 에이전트 안에서는 길 안내 만들기·도장 찍기를 못 한다(훅에는 부른 대화의 모델이 보여 도장이 거짓이 된다)
  if (route && input.subagent && (route.sub === 'new' || route.sub === 'ready' || route.sub === 'stamp')) {
    return {action: 'deny', message: `길 안내 만들기·도장 찍기는 보조 에이전트(${input.subagent.type || '이름 모름'}) 안에서 할 수 없습니다. 보조 에이전트의 도구도 훅에는 부른 대화의 모델로 보여서, 여기서 찍으면 도장이 거짓이 됩니다. 메인 대화에서 하세요.`};
  }

  const guide = (role, current, check, extra = {}) => ({
    action: 'deny',
    message: buildGuide({role, current, tiers: tierTable, check, app: current?.app ?? (input.agy ? 'gemini' : 'claude'), transcriptPath: input.transcriptPath, unread: current ? undefined : diagnoseUnread(input), ...extra}),
  });

  // 5-2. 검사 결과 파일(<길 안내>.review.md)을 처음 쓰는 순간이 검사 시작 도장이다 (2026-12-14 묶음 2-1).
  //       제미나이 검사 대화는 명령(터미널)을 못 쓰므로 `stamp --role=review` 대신 이 쓰기를 본다. 조건은 5번과 같다.
  if (WRITE_TOOLS.includes(input.tool) && typeof input.filePath === 'string' && input.filePath.endsWith('.review.md')) {
    const slipPath = reviewSlipOfFile(input.filePath, projectDir);
    if (slipPath) {
      const doc = readStamps(slipPath);
      if (slipStatus(doc) === 'implemented') {
        // 보조 에이전트 안의 쓰기는 도장이 거짓이 된다(2-1과 같은 이유, 12/14 제미나이 검사 지적 3)
        if (input.subagent) {
          return {action: 'deny', message: `검사 결과 파일은 보조 에이전트(${input.subagent.type || '이름 모름'}) 안에서 쓸 수 없습니다. 이 쓰기가 검사 도장이 되는데, 보조 에이전트의 도구도 훅에는 부른 대화의 모델로 보여 도장이 거짓이 됩니다. 검사 대화(메인)에서 직접 쓰세요.`};
        }
        const reviewRole = reviewRoleForSlip(slipPath, tierTable);
        const current = safeRead(readCurrent, input);
        const check = meetsTier(tierTable, reviewRole, current);
        if (!check.ok) return guide(reviewRole, current, check);
        const session = current.session ?? input.session;
        if (!isBlank(session) && doc.stamps.some((s) => s.role === 'review' && s.session === session)) return pass; // 이 대화는 이미 검사 도장이 있다
        const problem = reviewSessionProblem({doc, session, input, readFirst, slipRel: `${SLIP_DIR}/${basename(slipPath)}`, current, tierTable});
        if (problem) return {action: 'deny', message: problem};
        return {
          action: 'stamp',
          slipPath,
          stamp: {role: 'review', step: 'start', app: current.app, family: current.family, effort: current.effort, model: current.raw ?? null, session, at, via},
        };
      }
    }
  }

  // 5-3. 화면 없이 띄운 제미나이 구현 일꾼(첫 글 첫 줄이 IMPL_CHAT_MARKER)의 쓰기 — 구현 도장·바꿀 파일 울타리 (2026-12-14 묶음 2-3).
  //       제미나이 구현 대화는 명령(터미널)을 못 쓰므로 `stamp --role=implement` 대신 이 쓰기를 본다. 첫 줄 표시가 없는 쓰기는 이 갈래를 타지 않는다.
  if (input.agy && WRITE_TOOLS.includes(input.tool) && typeof input.filePath === 'string') {
    const first = safeRead(readFirst, input);
    // 제미나이 명령줄 대화 기록은 첫 글을 `<USER_REQUEST>` 꼬리표로 감싼다(12/14 2-3 첫 실전에서 이 때문에 도장이 안 찍힘) — 꼬리표를 떼고 첫 줄을 본다
    const firstLine = typeof first?.text === 'string' ? first.text.replace(/^\s*<USER_REQUEST>\s*/, '').split(/\r?\n/, 1)[0] : '';
    const slipRel = first && !first.compacted && firstLine.startsWith(IMPL_CHAT_MARKER) ? findSlipInText(first.text) : null;
    const slipPath = slipRel ? join(projectDir, slipRel) : null;
    let slipText = null;
    if (slipPath && existsSync(slipPath)) {
      try { slipText = readFileSync(slipPath, 'utf8'); } catch { slipText = null; }
    }
    if (slipText !== null) {
      const doc = readStamps(slipPath);
      const status = slipStatus(doc);
      if (status === 'design') return {action: 'deny', message: NEED_DESIGN_STAMP};
      if (status === 'reviewed' || status === 'closed') return {action: 'deny', message: IMPL_CLOSED_DENY};
      const allowed = [...pickChangeableFiles(slipText), implRelOf(slipRel)];
      if (!allowed.some((rel) => samePath(projectDir, input.filePath, rel))) {
        return {action: 'deny', message: `길 안내 ②의 바꿀 파일이 아닙니다: ${input.filePath}. 바꿀 수 있는 파일: ${allowed.join(', ')}`};
      }
      const current = safeRead(readCurrent, input);
      const check = meetsTier(tierTable, 'implement', current);
      if (!check.ok) return guide('implement', current, check);
      // 보고 파일(.impl.md) 쓰기는 허용만 하고 도장은 안 찍는다 — `멈춤:` 보고만 쓰고 끝난 길 안내가 구현 끝(검사 기다림)으로 굳지 않게 (12/14 2-3 검사 지적 2)
      if (samePath(projectDir, input.filePath, implRelOf(slipRel))) return pass;
      const session = current.session ?? input.session;
      if (!isBlank(session) && doc.stamps.some((s) => s.role === 'implement' && s.session === session)) return pass; // 이 대화는 이미 구현 도장이 있다
      return {
        action: 'stamp',
        slipPath,
        stamp: {role: 'implement', step: 'start', app: current.app, family: current.family, effort: current.effort, model: current.raw ?? null, session, at, via},
      };
    }
  }

  if (route) {
    // 3. 길 안내 새로 만들기는 설계 기준 모델에서만
    if (route.sub === 'new') {
      const current = safeRead(readCurrent, input);
      const check = meetsTier(tierTable, 'design', current);
      if (check.ok) return pass;
      const asked = input.lastUserInput ?? (input.agy ? null : readLastClaudeUserText(input.transcriptPath));
      const pasteText = `앞 대화에서 하던 설계를 이어 합니다.\n대표님 요청: ${isBlank(asked) ? '(기록에서 읽지 못함)' : asked.slice(0, 600)}\n할 일: 길 안내 한 장을 만든다 — ${input.command}`;
      return guide('design', current, check, {pasteText});
    }

    // 4. 설계 끝 도장
    if (route.sub === 'ready' && route.slip) {
      const current = safeRead(readCurrent, input);
      const check = meetsTier(tierTable, 'design', current);
      if (!check.ok) return guide('design', current, check);
      const slipPath = slipPathOf(route.slip, projectDir);
      if (!slipPath || checkSlipFilled(readFileSync(slipPath, 'utf8')).length > 0) return pass;
      return {
        action: 'stamp',
        slipPath,
        stamp: {role: 'design', step: 'ready', app: current.app, family: current.family, effort: current.effort, model: current.raw ?? null, session: current.session ?? input.session, at, via},
      };
    }

    // 5. 구현·검사 시작 도장
    if (route.sub === 'stamp' && route.slip && (route.role === 'implement' || route.role === 'review')) {
      const slipPath = slipPathOf(route.slip, projectDir);
      if (!slipPath) return pass; // 길 안내가 없으면 명령이 알아서 실패한다
      const doc = readStamps(slipPath);
      if (slipStatus(doc) === 'design') return {action: 'deny', message: NEED_DESIGN_STAMP};
      const tierRole = route.role === 'review' ? reviewRoleForSlip(slipPath, tierTable) : route.role;
      const current = safeRead(readCurrent, input);
      const check = meetsTier(tierTable, tierRole, current);
      if (!check.ok) return guide(tierRole, current, check);
      const session = current.session ?? input.session;
      if (route.role === 'review') {
        const problem = reviewSessionProblem({doc, session, input, readFirst, slipRel: `${SLIP_DIR}/${basename(slipPath)}`, current, tierTable});
        if (problem) return {action: 'deny', message: problem};
      }
      return {
        action: 'stamp',
        slipPath,
        stamp: {role: route.role, step: 'start', app: current.app, family: current.family, effort: current.effort, model: current.raw ?? null, session, at, via},
      };
    }
    return pass;
  }

  // 6. 클로드 구현 보조(sonnet-worker 또는 sonnet/haiku) + 길 안내
  const agent = input.agent;
  if (agent && (agent.type === 'sonnet-worker' || /sonnet|haiku/i.test(String(agent.model ?? '')))) {
    const slipRel = findSlipInText(agent.prompt);
    if (!slipRel) return pass; // 길 안내가 없는 보조 부르기(조사·정리)는 통과: 큰 일은 커밋 검사가 잡는다
    const slipPath = join(projectDir, slipRel);
    if (slipStatus(readStamps(slipPath)) === 'design') return {action: 'deny', message: NEED_DESIGN_STAMP};
    if (/haiku/i.test(String(agent.model ?? ''))) return {action: 'deny', message: '구현은 Sonnet 이상이어야 합니다(Haiku는 조회·형식 바꾸기만).'};
    if (effortRank(agent.effort, tierTable) < effortRank('high', tierTable)) {
      return {action: 'deny', message: `구현 보조는 effort: "high" 이상을 적어서 부르세요(지금: ${isBlank(agent.effort) ? '안 적음' : agent.effort}).`};
    }
    return {
      action: 'stamp',
      slipPath,
      stamp: {role: 'implement', step: 'start', app: 'claude', family: agent.model === 'opus' ? 'opus' : 'sonnet', effort: agent.effort, model: agent.type || agent.model, session: input.session, at, via: 'claude-agent'},
    };
  }

  // 7. 그 밖은 통과
  return pass;
}

// ───────── 안내판 ─────────

const WAIT_TEXT = {ready: '구현 기다림', implemented: '검사 기다림', reviewed: '마감 기다림'};

export const BOARD_RELAY_AGY = '[안내판 — 대표님 화면에는 접힌 시스템 글로만 보이거나 안 보일 수 있습니다. 이번 답 맨 위에 아래 안내판을 그대로 옮겨 보여 준 뒤 본론을 시작하세요. 붙여 넣을 글이 있으면 복사용 한 덩어리로.]';

export const BOARD_RELAY = '[안내판 — 대표님 화면(편집기 안 클로드 창)에는 이 글이 안 보입니다. 이번 답 맨 위에 아래 안내판을 그대로 옮겨 보여 준 뒤 본론을 시작하세요. 붙여 넣을 글이 있으면 복사용 한 덩어리로.]';

const NOTE_AI_KO = {claude: '클로드', gemini: '제미나이'};

// 하던 일 쪽지 한 줄(묶음 5). note는 work-note.mjs listNotes가 돌려주는 모양({name, rel, pc, ai, at, reason, mustStayOnPc}).
export function buildNoteLine(note) {
  return `넘겨받을 일 · ${note.pc} ${NOTE_AI_KO[note.ai] ?? '모름'} ${note.at} 멈춤(${note.reason}) · 쪽지 ${note.rel}${note.mustStayOnPc ? ' · 이 PC에서 이어야 함' : ''} (닫기: npm run note -- done ${note.name} --evidence="...")`;
}

// 토큰 절약 묶음 1(12/17 실측: 다시 읽기의 62%가 대화 20만 토큰을 넘은 뒤). 넘으면 안내판이 새 대화를 권한다.
export const CONTEXT_NEW_CHAT_TOKENS = 200000; // allow-literal: 새 대화를 권하는 대화 크기(토큰)

// 마지막 메인 답의 대화 크기(새 입력+캐시 쓰기+캐시 읽기). 못 읽으면 null(안내판은 그대로).
export function readClaudeContextTokens(transcriptPath) {
  if (isBlank(transcriptPath)) return null;
  let lines;
  try { lines = readTail(transcriptPath).text.split(/\r?\n/); } catch { return null; }
  for (let i = lines.length - 1; i >= 0; i--) {
    let e;
    try { e = JSON.parse(lines[i]); } catch { continue; }
    const u = e?.type === 'assistant' && !e.isSidechain ? e.message?.usage : null;
    const total = u ? (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0) : 0;
    if (total > 0) return total; // 오류·한도 때 붙는 <synthetic> 답 줄은 토큰이 전부 0이라 건너뛴다(12/17 제미나이 검사 지적)
  }
  return null;
}

export function contextLine(tokens) {
  if (!Number.isFinite(tokens) || tokens < CONTEXT_NEW_CHAT_TOKENS) return null;
  return `대화 크기 약 ${Math.round(tokens / 10000)}만 토큰 · ${CONTEXT_NEW_CHAT_TOKENS / 10000}만을 넘었습니다. 지금 일을 마무리하면 새 대화를 열어 주세요(길수록 부를 때마다 앞 대화를 다 다시 읽어 토큰이 많이 듭니다). AI는 이번 답 끝에 이어 갈 일을 그날 인수인계 파일에 한 줄 남긴다.`;
}

export function buildBoard({current, slips, tiers, notes, contextTokens = null}) {
  const lines = [`지금 모델·강도: ${current ? describeCurrent(current) : '아직 모름(첫 답 뒤에 보입니다)'}`];
  for (const n of Array.isArray(notes) ? notes : []) lines.push(buildNoteLine(n));
  const ctx = contextLine(contextTokens);
  if (ctx) lines.push(ctx);
  const waiting = (Array.isArray(slips) ? slips : []).filter((s) => WAIT_TEXT[s.status]);
  if (waiting.length === 0) return lines.join('\n');
  for (const s of waiting) {
    lines.push(`${WAIT_TEXT[s.status]} · ${s.title}${s.status === 'reviewed' ? ` (node scripts/route-slip.mjs done ${s.name})` : ''}`);
  }
  const toReview = waiting.find((s) => s.status === 'implemented'); // listSlips가 이름순(날짜순)이라 첫 번째가 가장 오래된 것
  if (toReview) {
    // 검사는 메인이 review-run으로 뒤에서 띄운다(12/14 묶음 2-1: 두 통 규칙으로 구현과 다른 회사, 클로드·제미나이 모두 화면 없이). 붙여 넣기 글은 띄우기가 안 될 때만.
    const rel = `${SLIP_DIR}/${toReview.name}`;
    lines.push(`검사는 메인 AI가 뒤에서 띄웁니다(대표님 붙여 넣기 없음): npm run review-run -- ${rel}`);
    lines.push(`띄우기가 안 될 때만 새 대화에 붙여 넣을 글: npm run route -- handoff ${rel} --to=review`);
  }
  return lines.join('\n');
}

export function boardSignature({current, slips, notes, contextTokens = null}) {
  const head = current ? `${current.app}·${current.family}·${current.effort}` : 'none';
  return [
    head,
    ...(Array.isArray(slips) ? slips : []).map((s) => `${s.name}:${s.status}`),
    ...(Array.isArray(notes) ? notes : []).map((n) => `note:${n.name}:${n.status ?? '열림'}`),
    ...(contextLine(contextTokens) ? [`ctx:${Math.floor(contextTokens / 100000)}`] : []),
  ].join('|');
}

function boardStatePath(input) {
  if (input.agy && !isBlank(input.artifactDir)) return join(input.artifactDir, 'scratch', '.model-board.json');
  const key = String(input.session ?? 'nosession').replace(/[^A-Za-z0-9._-]/g, '_');
  return join(tmpdir(), `ihm-model-board-${key}.json`);
}

function readBoardSignature(path) {
  try {
    return JSON.parse(readFileSync(path, 'utf8')).signature ?? null;
  } catch {
    return null;
  }
}

function saveBoardSignature(path, signature) {
  try {
    mkdirSync(dirname(path), {recursive: true});
    writeFileSync(path, JSON.stringify({signature}), 'utf8');
  } catch { /* 저장 실패는 무시 */ }
}

// ───────── 훅 실행 ─────────

// 하던 일 쪽지(묶음 5): 같은 대화 번호로 새 요청이 오면 그 대화의 열린 쪽지를 닫고(닫은 쪽지는 뒤에서 올림), 열린 쪽지를 읽는다.
// 읽기·닫기가 실패해도 안내판은 막지 않는다. work-note.mjs는 안내판 갈래에서만 불러와 도구 쓰기 전 훅은 가볍게 둔다.
async function readNotesForBoard(input, projectDir, notePush) {
  try {
    const wn = await import('./work-note.mjs');
    if (!isBlank(input.session)) {
      for (const rel of wn.closeResumed(projectDir, input.session)) (notePush ?? wn.spawnPush)(projectDir, rel);
    }
    return wn.openNotes(projectDir);
  } catch {
    return [];
  }
}

export async function runHook(raw, {projectDir = REPO_DIR, now, readCurrent = defaultReadCurrent, readFirst = defaultReadFirst, readActor = readActorModel, readGeminiContext = readGeminiContextTokens, board = false, agy = false, notePush = null, recordSeen = null} = {}) {
  let input = null;
  try {
    input = parseHookInput(raw);
    if (!input) return {stdout: board && agy ? '{}' : '', stderr: '', code: 0};
    const tiers = loadTiers(projectDir);

    if (board) {
      if (input.agy && input.invocationNum !== 0) return {stdout: '{}', stderr: '', code: 0};
      // 훅이 이 PC에서 실제로 돌았다는 흔적(묶음 6): 안내판은 두 AI 모두 요청마다 돈다. 흔적 쓰기가 실패해도 안내판은 그대로.
      try {
        const record = recordSeen ?? (await import('./pc-setup.mjs')).recordHookSeen;
        record(projectDir, input.agy ? 'gemini' : 'claude', input.session, typeof now === 'function' ? new Date(now()) : now instanceof Date ? now : now ? new Date(now) : new Date());
      } catch { /* 흔적 실패는 무시 */ }
      const current = safeRead(readCurrent, input, {wait: false});
      const slips = listSlips(projectDir);
      const notes = await readNotesForBoard(input, projectDir, notePush);
      let contextTokens = null;
      try {
        contextTokens = input.agy ? readGeminiContext(input.conversationId) : readClaudeContextTokens(input.transcriptPath);
      } catch { contextTokens = null; }
      const signature = boardSignature({current, slips, notes, contextTokens});
      const statePath = boardStatePath(input);
      if (readBoardSignature(statePath) === signature) return {stdout: input.agy ? '{}' : '', stderr: '', code: 0};
      const text = buildBoard({current, slips, tiers, notes, contextTokens});
      saveBoardSignature(statePath, signature);
      if (input.agy) {
        // 제미나이 출력은 엄격 검사: metadata 칸이 있으면 주입이 통째로 무시된다(12/11 실측). injectSteps·systemMessage 하나씩만.
        return {stdout: JSON.stringify({injectSteps: [{systemMessage: {systemMessage: `${BOARD_RELAY_AGY}\n${text}`}}]}), stderr: '', code: 0};
      }
      // 편집기 안 클로드 창은 이 훅의 systemMessage를 대표님 화면에 띄우지 않는다(12/11 대표님 확인, 같은 신고 여럿: claudeissues.com 78266·47692).
      // 그래서 AI에게 붙는 글에 "답 맨 위에 그대로 옮겨 보여 주라"를 함께 넣는다. 터미널 클로드에서는 systemMessage가 그대로 보인다.
      return {stdout: JSON.stringify({systemMessage: text, hookSpecificOutput: {hookEventName: 'UserPromptSubmit', additionalContext: `${BOARD_RELAY}\n${text}`}}), stderr: '', code: 0};
    }

    // 커밋 명령이면 실제 모델을 쪽지에 적는다(막지 않는다: 쪽지를 못 써도 원래 판단을 이어 간다)
    if (isGitCommitCommand(input.command)) writeCommitModelNote(input, {projectDir, now, readActor});
    const decision = decideTool(input, {projectDir, tiers, now: nowIso(now), readCurrent, readFirst});
    if (decision.action === 'stamp') {
      try {
        writeStamp(decision.slipPath, decision.stamp);
      } catch { /* 도장을 못 써도 막지 않는다: 이어지는 명령이 "도장이 안 찍혔습니다"로 알려 준다 */ }
      return {stdout: '', stderr: '', code: 0};
    }
    if (decision.action === 'deny') {
      if (input.agy) return {stdout: JSON.stringify({decision: 'deny', reason: decision.message}), stderr: '', code: 0};
      return {stdout: '', stderr: decision.message, code: 2};
    }
    return {stdout: '', stderr: '', code: 0};
  } catch {
    return {stdout: board && (agy || input?.agy) ? '{}' : '', stderr: '', code: 0};
  }
}

async function main() {
  const argv = process.argv.slice(2);
  let raw = '';
  for await (const chunk of process.stdin) raw += chunk;
  const result = await runHook(raw, {board: argv.includes('--board'), agy: argv.includes('--agy')});
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(`${result.stderr}\n`);
  process.exitCode = result.code;
}

if (process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])) {
  main();
}
