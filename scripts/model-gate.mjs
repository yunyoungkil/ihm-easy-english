// 모델·강도 문지기 훅: 길 안내 도장 찍기 · 기준 미달이면 막기 · 도장 파일 손으로 쓰기 막기 · 안내판 (2026-12-11 논의 2026-12-11-plan-ai-parity-takeover 묶음 8-4·8-5).
//   node scripts/model-gate.mjs [--agy]           도구 쓰기 전 훅(클로드 PreToolUse · 제미나이 PreToolUse)
//   node scripts/model-gate.mjs --board [--agy]   요청 받을 때 안내판(클로드 UserPromptSubmit · 제미나이 PreInvocation)
// 규칙: 통과할 때는 아무것도 출력하지 않는다(제미나이 {"decision":"allow"}는 확인 단계를 건너뛰므로 쓰지 않는다).
//       훅 자신이 고장 나면 막지 않고 통과시킨다(고장 난 훅이 모든 작업을 멈추면 안 된다).
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {basename, dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {describeCurrent, effortRank, geminiTranscriptPath, loadTiers, meetsTier, readClaudeCurrent, readFirstUserText, readGeminiCurrent, readTail} from './model-stamp.mjs';
import {SLIP_DIR, buildHandoffText, checkSlipFilled, listSlips, readStamps, resolveSlip, slipStatus, writeStamp} from './route-slip.mjs';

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

export function buildGuide({role, current, tiers, check, app, pasteText, transcriptPath}) {
  const label = tiers?.roles?.[role]?.label ?? role;
  const nowText = current ? describeCurrent(current) : '모델·강도를 읽지 못함';
  const lines = [`이건 ${iyeyo(label)}. 지금은 ${iyeyo(nowText)}.`];
  if (!current || isBlank(current.family) || isBlank(current.effort)) {
    lines.push(`대화 기록에서 모델·강도를 읽지 못했습니다(${isBlank(transcriptPath) ? '기록 경로를 모름' : transcriptPath}). 기록 위치나 형식이 바뀌었을 수 있습니다 — 도장을 찍지 않고 멈춥니다.`);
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
const NEED_DESIGN_STAMP = '설계 완료 도장이 없는 길 안내입니다 — 설계한 대화에서 ready부터.';

export function defaultReadCurrent(input) {
  if (!input.agy) return input.transcriptPath ? readClaudeCurrent(input.transcriptPath) : null;
  let cur = input.transcriptPath ? readGeminiCurrent(input.transcriptPath) : null;
  if (!cur && input.conversationId) cur = readGeminiCurrent(geminiTranscriptPath(input.conversationId));
  return cur;
}

const nowIso = (now) => (typeof now === 'function' ? now() : now instanceof Date ? now.toISOString() : now ?? new Date().toISOString());

function safeRead(readCurrent, input) {
  try {
    return readCurrent(input) ?? null;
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

  const guide =(role, current, check, extra = {}) => ({
    action: 'deny',
    message: buildGuide({role, current, tiers: tierTable, check, app: current?.app ?? (input.agy ? 'gemini' : 'claude'), transcriptPath: input.transcriptPath, ...extra}),
  });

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
      const current = safeRead(readCurrent, input);
      const check = meetsTier(tierTable, route.role, current);
      if (!check.ok) return guide(route.role, current, check);
      const session = current.session ?? input.session;
      if (route.role === 'review') {
        const slipRel = `${SLIP_DIR}/${basename(slipPath)}`;
        const used = doc.stamps.filter((s) => (s.role === 'design' || s.role === 'implement') && !isBlank(s.session)).map((s) => s.session);
        if (!isBlank(session) && used.includes(session)) {
          const text = buildHandoffText({slipRel, to: 'review', tokens: 'both', app: current.app, tiers: tierTable});
          return {action: 'deny', message: `이 창은 이 길 안내를 설계(또는 구현)한 창입니다. 새 대화를 열고 아래 글만 붙여 넣으세요.\n${text}`};
        }
        // 검사는 '검사 글로 시작한 새 대화'에서만: 앞 흐름이 섞이지 않게 하는 것이 새 대화의 목적이다
        const first = safeRead(readFirst, input);
        if (!first || first.compacted || typeof first.text !== 'string' || !first.text.includes(NEW_CHAT_MARKER)) {
          const text = buildHandoffText({slipRel, to: 'review', tokens: 'both', app: current.app, tiers: tierTable});
          return {action: 'deny', message: `이 대화는 검사 글로 시작한 새 대화가 아닙니다 — 앞 대화의 흐름이 검사에 섞입니다. 새 대화를 열고 아래 글만 붙여 넣으세요.\n${text}`};
        }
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

export function buildBoard({current, slips, tiers, notes}) {
  const lines = [`지금 모델·강도: ${current ? describeCurrent(current) : '아직 모름(첫 답 뒤에 보입니다)'}`];
  for (const n of Array.isArray(notes) ? notes : []) lines.push(buildNoteLine(n));
  const waiting = (Array.isArray(slips) ? slips : []).filter((s) => WAIT_TEXT[s.status]);
  if (waiting.length === 0) return lines.join('\n');
  for (const s of waiting) {
    lines.push(`${WAIT_TEXT[s.status]} · ${s.title}${s.status === 'reviewed' ? ` (node scripts/route-slip.mjs done ${s.name})` : ''}`);
  }
  const toReview = waiting.find((s) => s.status === 'implemented'); // listSlips가 이름순(날짜순)이라 첫 번째가 가장 오래된 것
  if (toReview) {
    lines.push(`검사는 새 대화에서 합니다. 고를 모델: ${tiers.reviewer.both.label} (제미나이 토큰이 없으면 ${tiers.reviewer['gemini-out'].label})`);
    lines.push('새 대화에 그대로 붙여 넣을 글:');
    lines.push(buildHandoffText({slipRel: `${SLIP_DIR}/${toReview.name}`, to: 'review', tokens: 'both', app: current?.app ?? 'claude', tiers}));
  }
  return lines.join('\n');
}

export function boardSignature({current, slips, notes}) {
  const head = current ? `${current.app}·${current.family}·${current.effort}` : 'none';
  return [
    head,
    ...(Array.isArray(slips) ? slips : []).map((s) => `${s.name}:${s.status}`),
    ...(Array.isArray(notes) ? notes : []).map((n) => `note:${n.name}:${n.status ?? '열림'}`),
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

export async function runHook(raw, {projectDir = REPO_DIR, now, readCurrent = defaultReadCurrent, readFirst = defaultReadFirst, board = false, agy = false, notePush = null} = {}) {
  let input = null;
  try {
    input = parseHookInput(raw);
    if (!input) return {stdout: board && agy ? '{}' : '', stderr: '', code: 0};
    const tiers = loadTiers(projectDir);

    if (board) {
      if (input.agy && input.invocationNum !== 0) return {stdout: '{}', stderr: '', code: 0};
      const current = safeRead(readCurrent, input);
      const slips = listSlips(projectDir);
      const notes = await readNotesForBoard(input, projectDir, notePush);
      const signature = boardSignature({current, slips, notes});
      const statePath = boardStatePath(input);
      if (readBoardSignature(statePath) === signature) return {stdout: input.agy ? '{}' : '', stderr: '', code: 0};
      const text = buildBoard({current, slips, tiers, notes});
      saveBoardSignature(statePath, signature);
      if (input.agy) {
        // 제미나이 출력은 엄격 검사: metadata 칸이 있으면 주입이 통째로 무시된다(12/11 실측). injectSteps·systemMessage 하나씩만.
        return {stdout: JSON.stringify({injectSteps: [{systemMessage: {systemMessage: `${BOARD_RELAY_AGY}\n${text}`}}]}), stderr: '', code: 0};
      }
      // 편집기 안 클로드 창은 이 훅의 systemMessage를 대표님 화면에 띄우지 않는다(12/11 대표님 확인, 같은 신고 여럿: claudeissues.com 78266·47692).
      // 그래서 AI에게 붙는 글에 "답 맨 위에 그대로 옮겨 보여 주라"를 함께 넣는다. 터미널 클로드에서는 systemMessage가 그대로 보인다.
      return {stdout: JSON.stringify({systemMessage: text, hookSpecificOutput: {hookEventName: 'UserPromptSubmit', additionalContext: `${BOARD_RELAY}\n${text}`}}), stderr: '', code: 0};
    }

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
