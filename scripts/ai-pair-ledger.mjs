// 클로드·제미나이 짝 장부(knowledge/ai-pair-ledger.json) 검사·생성 도구 (2026-12-11 논의 2026-12-11-plan-ai-parity-takeover 묶음 1).
// 장부의 훅 줄에서 .claude/settings.json의 hooks와 .agents/hooks.json을 만들고, 실제 두 파일이 장부와 의미가 같은지 본다.
//   node scripts/ai-pair-ledger.mjs [--check]   장부 검사 + 두 설정 일치 확인
//   node scripts/ai-pair-ledger.mjs --write     장부와 의미가 다를 때만 두 설정을 다시 만든다
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';

export const LEDGER_PATH = 'knowledge/ai-pair-ledger.json';
const CLAUDE_SETTINGS_PATH = '.claude/settings.json';
const AGENT_HOOKS_PATH = '.agents/hooks.json';
const MODES = ['same', 'different', 'na', 'planned'];
const SIDES = ['claude', 'gemini'];

const isBlank = (v) => typeof v !== 'string' || v.trim() === '';

export function validateLedger(ledger, {exists = () => true} = {}) {
  const problems = [];
  const add = (id, side, msg) => problems.push(`[AI 짝 장부] ${id} · ${side}: ${msg}`);
  if (!ledger || !Array.isArray(ledger.rows)) {
    problems.push('[AI 짝 장부] 장부 · -: rows 배열이 없습니다');
    return problems;
  }
  const seen = new Set();
  ledger.rows.forEach((row, i) => {
    const id = isBlank(row?.id) ? `(${i + 1}번째 줄)` : row.id;
    if (isBlank(row?.id)) add(id, '-', 'id가 비어 있습니다');
    else if (seen.has(row.id)) add(id, '-', 'id가 다른 줄과 겹칩니다');
    else seen.add(row.id);
    if (isBlank(row?.purpose)) add(id, '-', 'purpose(목적 한 줄)가 비어 있습니다');
    if (row?.kind !== 'hook' && row?.kind !== 'other') add(id, '-', 'kind는 hook 또는 other여야 합니다');
    const isHook = row?.kind === 'hook';
    if (row?.lastVerified !== null && !(typeof row?.lastVerified === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(row.lastVerified))) {
      add(id, '-', 'lastVerified는 null 또는 YYYY-MM-DD여야 합니다');
    }
    for (const side of SIDES) {
      const cell = row?.[side];
      if (!cell || typeof cell !== 'object') { add(id, side, '칸이 없습니다'); continue; }
      if (!MODES.includes(cell.mode)) { add(id, side, `mode가 ${MODES.join('·')} 중 하나여야 합니다`); continue; }
      if (cell.mode === 'na') {
        if (isBlank(cell.reason) || cell.reason.trim().length < 8) add(id, side, 'na는 reason(8자 이상)이 필요합니다');
      } else if (cell.mode === 'planned') {
        if (isBlank(cell.plannedIn) || !/^\d+-\d+$/.test(cell.plannedIn)) add(id, side, 'planned는 plannedIn("2-3" 모양)이 필요합니다');
        if (isBlank(cell.reason) || cell.reason.trim().length < 8) add(id, side, 'planned는 reason(8자 이상)이 필요합니다');
      } else {
        if (cell.mode === 'different' && isBlank(cell.how)) add(id, side, 'different는 how가 필요합니다');
        if (isHook) {
          if (isBlank(cell.event)) add(id, side, 'event가 비어 있습니다');
          if (isBlank(cell.script)) add(id, side, 'script가 비어 있습니다');
          else if (!exists(cell.script)) add(id, side, `script 파일이 없습니다: ${cell.script}`);
          if (!(typeof cell.timeout === 'number' && cell.timeout > 0)) add(id, side, 'timeout은 양수여야 합니다');
          if (side === 'gemini' && isBlank(cell.name)) add(id, side, 'name이 비어 있습니다');
        } else if (cell.mode === 'same') {
          if (isBlank(cell.file)) add(id, side, 'file이 비어 있습니다');
          else if (!exists(cell.file)) add(id, side, `file이 실제로 없습니다: ${cell.file}`);
        }
      }
    }
  });
  return problems;
}

const isActive = (cell) => cell && (cell.mode === 'same' || cell.mode === 'different');
const hookRows = (ledger) => (ledger?.rows || []).filter((r) => r.kind === 'hook');
const argSuffix = (cell) => (cell.args ? ` ${cell.args}` : '');

export function buildClaudeHooks(ledger) {
  const hooks = {};
  for (const row of hookRows(ledger)) {
    const cell = row.claude;
    if (!isActive(cell)) continue;
    const entry = {type: 'command', command: `node "$CLAUDE_PROJECT_DIR/${cell.script}"${argSuffix(cell)}`, timeout: cell.timeout};
    (hooks[cell.event] ||= []).push(cell.matcher ? {matcher: cell.matcher, hooks: [entry]} : {hooks: [entry]});
  }
  return hooks;
}

export function buildAgentHooks(ledger) {
  const out = {};
  for (const row of hookRows(ledger)) {
    const cell = row.gemini;
    if (!isActive(cell)) continue;
    const entry = {type: 'command', command: `node ../${cell.script}${argSuffix(cell)}`, timeout: cell.timeout};
    const byName = (out[cell.name] ||= {});
    (byName[cell.event] ||= []).push(cell.matcher ? {matcher: cell.matcher, hooks: [entry]} : entry);
  }
  return out;
}

function diffKeys(expected, actual) {
  const a = expected && typeof expected === 'object' ? expected : {};
  const b = actual && typeof actual === 'object' ? actual : {};
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => !isDeepStrictEqual(a[k], b[k]));
}

export function checkAiPair({ledger, claudeSettings, agentHooks, exists = () => true}) {
  const problems = validateLedger(ledger, {exists});
  if (!ledger || !Array.isArray(ledger.rows)) return problems;
  const claudeDiff = !isDeepStrictEqual(buildClaudeHooks(ledger), claudeSettings?.hooks);
  if (claudeDiff) {
    const keys = diffKeys(buildClaudeHooks(ledger), claudeSettings?.hooks);
    problems.push(`[AI 짝 어긋남] .claude/settings.json 훅이 장부(${LEDGER_PATH})와 다릅니다 — 장부를 고친 뒤 npm run ai-pair -- --write로 다시 만드세요 (다른 이벤트: ${keys.join(', ') || '-'})`);
  }
  const agentDiff = !isDeepStrictEqual(buildAgentHooks(ledger), agentHooks);
  if (agentDiff) {
    const keys = diffKeys(buildAgentHooks(ledger), agentHooks);
    problems.push(`[AI 짝 어긋남] .agents/hooks.json 훅이 장부(${LEDGER_PATH})와 다릅니다 — 장부를 고친 뒤 npm run ai-pair -- --write로 다시 만드세요 (다른 이름: ${keys.join(', ') || '-'})`);
  }
  return problems;
}

const projectDir = dirname(dirname(fileURLToPath(import.meta.url)));
const readJson = (rel) => JSON.parse(readFileSync(join(projectDir, rel), 'utf8'));

function runCheck() {
  let ledger;
  let claudeSettings;
  let agentHooks;
  try {
    ledger = readJson(LEDGER_PATH);
    claudeSettings = readJson(CLAUDE_SETTINGS_PATH);
    agentHooks = readJson(AGENT_HOOKS_PATH);
  } catch (e) {
    console.log(`[AI 짝 어긋남] 장부 또는 두 설정 파일을 읽지 못함: ${e.message}`);
    return 1;
  }
  const problems = checkAiPair({ledger, claudeSettings, agentHooks, exists: (p) => existsSync(join(projectDir, p))});
  if (problems.length) {
    problems.forEach((p) => console.log(p));
    return 1;
  }
  const hookCount = hookRows(ledger).length;
  console.log(`AI 짝 장부: 훅 ${hookCount}줄 · 문서 ${ledger.rows.length - hookCount}줄 · 두 설정 일치`);
  return 0;
}

// 원래 줄바꿈(CRLF/LF)을 지키며 2칸 들여쓰기 + 끝 줄바꿈으로 쓴다.
function writeJsonKeepingEol(rel, obj) {
  const abs = join(projectDir, rel);
  const eol = readFileSync(abs, 'utf8').includes('\r\n') ? '\r\n' : '\n';
  writeFileSync(abs, `${JSON.stringify(obj, null, 2).replace(/\n/g, eol)}${eol}`);
}

function runWrite() {
  let ledger;
  try { ledger = readJson(LEDGER_PATH); } catch (e) {
    console.log(`[AI 짝 어긋남] 장부를 읽지 못함: ${e.message}`);
    return 1;
  }
  const ledgerProblems = validateLedger(ledger, {exists: (p) => existsSync(join(projectDir, p))});
  if (ledgerProblems.length) {
    ledgerProblems.forEach((p) => console.log(p));
    console.log('장부에 문제가 있어 두 설정을 만들지 않았습니다.');
    return 1;
  }
  const claudeSettings = readJson(CLAUDE_SETTINGS_PATH);
  const agentHooks = readJson(AGENT_HOOKS_PATH);
  const wantClaude = buildClaudeHooks(ledger);
  const wantAgent = buildAgentHooks(ledger);
  if (!isDeepStrictEqual(wantClaude, claudeSettings.hooks)) {
    writeJsonKeepingEol(CLAUDE_SETTINGS_PATH, {...claudeSettings, hooks: wantClaude});
    console.log(`${CLAUDE_SETTINGS_PATH} 훅을 장부에서 다시 만들었습니다.`);
  }
  if (!isDeepStrictEqual(wantAgent, agentHooks)) {
    writeJsonKeepingEol(AGENT_HOOKS_PATH, wantAgent);
    console.log(`${AGENT_HOOKS_PATH}를 장부에서 다시 만들었습니다.`);
  }
  return runCheck();
}

if (process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  process.exitCode = args.includes('--write') ? runWrite() : runCheck();
}
