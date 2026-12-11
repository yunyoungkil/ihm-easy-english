// 클로드·제미나이 짝 장부(knowledge/ai-pair-ledger.json) 검사·생성 도구 (2026-12-11 논의 2026-12-11-plan-ai-parity-takeover 묶음 1).
// 장부의 훅 줄에서 .claude/settings.json의 hooks와 .agents/hooks.json을 만들고, 실제 두 파일이 장부와 의미가 같은지 본다.
//   node scripts/ai-pair-ledger.mjs [--check]   장부 검사 + 두 설정 일치 확인
//   node scripts/ai-pair-ledger.mjs --write     장부와 의미가 다를 때만 두 설정을 다시 만든다
// 묶음 3(2026-12-11): 규칙 문서(전용 문서 제목·공용 파일 머리말·공용 기억 크기)와 아직 안 옮긴 클로드 기억도 본다.
import {existsSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';

export const LEDGER_PATH = 'knowledge/ai-pair-ledger.json';
const CLAUDE_SETTINGS_PATH = '.claude/settings.json';
const AGENT_HOOKS_PATH = '.agents/hooks.json';
const MODES = ['same', 'different', 'na', 'planned'];
const SIDES = ['claude', 'gemini'];

const isBlank = (v) => typeof v !== 'string' || v.trim() === '';

export const SHARED_MEMORY_FILE = '.agents/rules/shared-memory.md';
export const SHARED_MEMORY_MAX_BYTES = 16000; // 제미나이는 파일 하나 24,000바이트·항상 켜진 규칙 20,000토큰까지(공식 안내, 12/11 확인)
const ALWAYS_ON_RULE_FILES = ['.agents/rules/common-context.md', SHARED_MEMORY_FILE, '.agents/rules/gemini-only.md'];
const CLAUDE_IMPORT_LINES = ['@.agents/rules/common-context.md', '@.agents/rules/shared-memory.md'];
const CLAUDE_FORBIDDEN_IMPORT = '@.agents/rules/gemini-only.md';

/** 마크다운에서 `## ` 제목만 뽑는다(코드 블록 안은 뺀다, 앞뒤 공백 제거). */
export function markdownH2Headings(text) {
  const out = [];
  let fence = null;
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const f = line.match(/^\s*(```|~~~)/);
    if (f) { fence = fence === f[1] ? null : (fence || f[1]); continue; }
    if (fence) continue;
    const m = line.match(/^## (.+)$/);
    if (m) out.push(m[1].trim());
  }
  return out;
}

function hasAlwaysOnHeader(text) {
  const lines = String(text ?? '').split(/\r?\n/);
  if ((lines[0] || '').trim() !== '---') return false;
  const end = lines.indexOf('---', 1);
  if (end < 0) return false;
  return lines.slice(1, end).some((l) => /^trigger:\s*always_on\s*$/.test(l.trim()));
}

/**
 * 규칙 문서 검사(묶음 3). readText(경로)는 파일 글(없으면 null).
 * ① 전용 문서(rules-ai-only 장부의 headings 칸이 있는 쪽)의 `## ` 제목은 장부에 적힌 것만 허용 — 새 규칙이 한쪽에만 들어오면 막는다.
 * ② 공용 파일은 머리말에 trigger: always_on, 공용 기억은 16,000바이트 이하, CLAUDE.md는 공용 둘을 @로 불러오고 제미나이 전용은 안 불러온다.
 */
export function checkRuleDocs(ledger, readText) {
  const problems = [];
  const add = (msg) => problems.push(`[AI 짝 어긋남] ${msg}`);
  const row = (ledger?.rows || []).find((r) => r?.id === 'rules-ai-only');
  if (row) {
    for (const side of SIDES) {
      const cell = row[side];
      if (!cell || cell.mode !== 'same' || !Array.isArray(cell.headings) || isBlank(cell.file)) continue;
      const text = readText(cell.file);
      if (text == null || text === '') { add(`${cell.file}을 읽지 못함 (장부 rules-ai-only ${side} 전용 문서)`); continue; }
      const found = markdownH2Headings(text);
      const allowed = cell.headings.map((h) => String(h).trim());
      for (const h of found) {
        if (!allowed.includes(h)) add(`${cell.file}에 장부에 없는 제목 "${h}" — 두 AI 공통이면 AGENTS.md나 .agents/rules/common-context.md로, 그 AI 전용이면 장부 rules-ai-only headings에 더하세요`);
      }
      for (const h of allowed) {
        if (!found.includes(h)) add(`${cell.file}에 장부 headings에 적힌 제목 "${h}"이 없습니다 — 제목을 되돌리거나 장부 headings를 고치세요`);
      }
    }
  }
  for (const rel of ALWAYS_ON_RULE_FILES) {
    const text = readText(rel);
    if (text == null || text === '') { add(`${rel}을 읽지 못함 (두 AI가 자동으로 읽는 공용 규칙 파일)`); continue; }
    if (!hasAlwaysOnHeader(text)) add(`${rel} 맨 위 머리말(---)에 trigger: always_on이 없어 제미나이가 항상 읽지 못합니다`);
    if (rel === SHARED_MEMORY_FILE) {
      const bytes = Buffer.byteLength(text, 'utf8');
      if (bytes > SHARED_MEMORY_MAX_BYTES) add(`${rel}이 ${bytes}바이트로 ${SHARED_MEMORY_MAX_BYTES}바이트를 넘습니다 — 제미나이 항상 켜진 규칙 예산이 넘치니 '왜'부터 줄이세요`);
    }
  }
  const claudeMd = readText('CLAUDE.md');
  if (claudeMd == null || claudeMd === '') add('CLAUDE.md를 읽지 못함');
  else {
    const lineSet = new Set(claudeMd.split(/\r?\n/).map((l) => l.trim()));
    for (const imp of CLAUDE_IMPORT_LINES) {
      if (!lineSet.has(imp)) add(`CLAUDE.md에 ${imp} 줄이 없어 클로드가 공용 규칙을 못 읽습니다`);
    }
    if (lineSet.has(CLAUDE_FORBIDDEN_IMPORT)) add(`CLAUDE.md가 ${CLAUDE_FORBIDDEN_IMPORT}를 불러옵니다 — 제미나이 전용 방법은 클로드가 읽지 않습니다`);
  }
  return problems;
}

/** 클로드 기억 폴더(저장소 밖). CLAUDE_MEMORY_DIR가 있으면 그것, 아니면 ~/.claude/projects/<프로젝트 경로를 -로 바꾼 이름>/memory(대소문자 무시). 없으면 null. */
export function claudeMemoryDir(projectDir, home = homedir()) {
  const forced = process.env.CLAUDE_MEMORY_DIR;
  if (forced) return forced;
  try {
    const want = String(projectDir).replace(/[^A-Za-z0-9]/g, '-').toLowerCase();
    const base = join(home, '.claude', 'projects');
    const hit = readdirSync(base).find((n) => n.toLowerCase() === want);
    if (!hit) return null;
    const dir = join(base, hit, 'memory');
    return existsSync(dir) ? dir : null;
  } catch {
    return null;
  }
}

/** 공용으로 안 옮긴 클로드 기억 파일 이름들. MEMORY.md·가리킴·전용(onlyFiles)은 뺀다. 폴더가 없으면 빈 목록. */
export function unmovedClaudeMemories(ledger, memoryDir) {
  if (!memoryDir) return [];
  const cell = (ledger?.rows || []).find((r) => r?.id === 'memory')?.claude || {};
  const skip = new Set(['MEMORY.md', cell.pointer, ...(cell.onlyFiles || []).map((f) => f?.name)].filter(Boolean));
  try {
    return readdirSync(memoryDir).filter((n) => n.endsWith('.md') && !skip.has(n)).sort();
  } catch {
    return [];
  }
}

export function unmovedMemoryLine(names) {
  const list = Array.isArray(names) ? names : [];
  if (!list.length) return '';
  const shown = list.slice(0, 5).map((n) => n.replace(/\.md$/, '')).join(', ');
  return `🧠 아직 공용으로 안 옮긴 클로드 기억 ${list.length}개(${shown}${list.length > 5 ? ' 외' : ''}) → 두 AI에 해당하면 .agents/rules/shared-memory.md에 한 항목으로 옮기고 원문은 knowledge/legacy/claude-memory-archive/로, 클로드만이면 장부 memory 행 onlyFiles에 적는다.`;
}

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

export function checkAiPair({ledger, claudeSettings, agentHooks, exists = () => true, readText = null}) {
  const problems = validateLedger(ledger, {exists});
  if (!ledger || !Array.isArray(ledger.rows)) return problems;
  if (typeof readText === 'function') problems.push(...checkRuleDocs(ledger, readText));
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
  const readText = (rel) => { try { return readFileSync(join(projectDir, rel), 'utf8'); } catch { return null; } };
  const problems = checkAiPair({ledger, claudeSettings, agentHooks, exists: (p) => existsSync(join(projectDir, p)), readText});
  const unmoved = unmovedClaudeMemories(ledger, claudeMemoryDir(projectDir));
  if (!problems.length && unmoved.length) console.log(unmovedMemoryLine(unmoved));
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
