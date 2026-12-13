// 모델·강도 읽기와 기준 판정 (2026-12-11 논의 2026-12-11-plan-ai-parity-takeover 묶음 8-1·8-3).
// 대화 기록에서 지금 쓰는 모델과 강도를 읽고, knowledge/model-tiers.json 기준에 맞는지 가린다.
// 모르는 값은 null/unknown으로 돌려주고 기본값으로 채우지 않는다.
import {closeSync, existsSync, fstatSync, openSync, readFileSync, readSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';

export const TIERS_PATH = 'knowledge/model-tiers.json';

const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];
const EFFORT_KO = {low: '낮음', medium: '보통', high: '높음', xhigh: '엑스트라 높음', max: '맥스'};
const isBlank = (v) => typeof v !== 'string' || v.trim() === '';

// 대화 기록은 수십 MB까지 커진다: 끝부분만 읽고, 거기서 못 찾을 때만 통째로 읽는다(안내판 훅은 요청마다 돈다).
export const TAIL_BYTES = 2 * 1024 * 1024;
export function readTail(path, bytes = TAIL_BYTES) {
  const fd = openSync(path, 'r');
  try {
    const size = fstatSync(fd).size;
    if (size <= bytes) return {text: readFileSync(fd, 'utf8'), whole: true};
    const buf = Buffer.alloc(bytes);
    readSync(fd, buf, 0, bytes, size - bytes);
    const text = buf.toString('utf8');
    return {text: text.slice(text.indexOf('\n') + 1), whole: false}; // 잘린 첫 줄은 버린다
  } finally {
    closeSync(fd);
  }
}

export function loadTiers(projectDir) {
  return JSON.parse(readFileSync(join(projectDir, TIERS_PATH), 'utf8'));
}

export function effortRank(effort, tiers) {
  const order = Array.isArray(tiers?.effortOrder) ? tiers.effortOrder : [];
  return order.indexOf(effort);
}

export function normalizeModel(raw, effort = null) {
  if (isBlank(raw)) return null;
  const text = raw.trim();
  const claude = /^claude-(opus|sonnet|haiku|fable)/.exec(text);
  if (claude) {
    let eff = isBlank(effort) ? null : effort.trim();
    if (!eff) {
      const tail = /-(low|medium|high|xhigh|max)$/.exec(text);
      eff = tail ? tail[1] : null;
    }
    return {app: 'claude', family: claude[1], effort: eff, raw: text};
  }
  const gem = /^gemini-[\d.]+-([a-z]+)(?:-tiered)?-(low|medium|high|xhigh|max)$/.exec(text);
  if (gem) return {app: 'gemini', family: gem[1], effort: gem[2], raw: text};
  const app = text.startsWith('gemini') ? 'gemini' : text.startsWith('claude') ? 'claude' : 'unknown';
  return {app, family: 'unknown', effort: null, raw: text};
}

export function readClaudeCurrent(transcriptPath) {
  let tail;
  try {
    tail = readTail(transcriptPath);
  } catch {
    return null;
  }
  const found = findClaudeCurrent(tail.text);
  if (found || tail.whole) return found;
  try {
    return findClaudeCurrent(readFileSync(transcriptPath, 'utf8'));
  } catch {
    return null;
  }
}

function findClaudeCurrent(text) {
  const lines = text.split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i].trim();
    if (!line) continue;
    let entry;
    try {
      entry = JSON.parse(line);
    } catch {
      continue;
    }
    if (entry?.type !== 'assistant') continue;
    const model = entry?.message?.model;
    if (isBlank(model) || model === '<synthetic>') continue;
    const norm = normalizeModel(model, entry.effort ?? entry.perTurnEffort ?? null);
    if (!norm) continue;
    return {...norm, session: entry.sessionId ?? null, at: entry.timestamp ?? null};
  }
  return null;
}

// 편집기 대화는 ~/.gemini/antigravity/brain, 명령줄(agy -p로 뒤에서 띄운) 대화는 ~/.gemini/antigravity-cli/brain에
// 같은 모양으로 남는다(2026-12-14 실측, 한 창 지휘 2-2). 편집기 쪽에 없고 명령줄 쪽에 있으면 명령줄 쪽을 돌려준다.
// 둘 다 없으면 편집기 쪽(지금까지의 기본 자리).
export const GEMINI_BRAIN_ROOTS = Object.freeze(['antigravity', 'antigravity-cli']);
export function geminiTranscriptPath(conversationId, homeDir = homedir(), exists = existsSync) {
  const paths = GEMINI_BRAIN_ROOTS.map((root) => join(homeDir, '.gemini', root, 'brain', conversationId, '.system_generated', 'logs', 'transcript.jsonl'));
  return paths.find((p) => exists(p)) ?? paths[0];
}

// 화면에 보이는 모델 이름("Gemini 4 Neon (XHigh)", "Claude Sonnet 5.5 (High)")을 모델 계열·강도로 나눈다. 못 알아보면 null.
export function normalizeDisplayName(name) {
  if (isBlank(name)) return null;
  const m = /^\s*(Gemini|Claude)\s+(?:[\d.]+\s+)?([A-Za-z]+)(?:\s+[\d.]+)?\s*\(\s*(low|medium|high|xhigh|max)\s*\)\s*$/i.exec(name);
  if (!m) return null;
  return {app: m[1].toLowerCase(), family: m[2].toLowerCase(), effort: m[3].toLowerCase(), raw: name.trim()};
}

// 제미나이 기록은 한 줄이 JSON 하나다. 모델 이름은 PLANNER_RESPONSE 줄의 model 칸에만, 모델 바꾸기는 USER_INPUT 줄의
// <USER_SETTINGS_CHANGE> 블록 안에만 정식으로 있다. 도구 출력(GENERIC)이나 AI 답 글에 같은 글자가 나와도 보지 않는다.
const SETTINGS_BLOCK_RE = /<USER_SETTINGS_CHANGE>([\s\S]*?)<\/USER_SETTINGS_CHANGE>/g;
const MODEL_CHANGE_RE = /changed setting \\?`Model Selection\\?` from .+? to ([A-Za-z][^()\n"\\]*\([A-Za-z]+\))/g;

function parseJsonLine(line) {
  const t = line.trim();
  if (!t) return null;
  try {
    const v = JSON.parse(t);
    return v && typeof v === 'object' ? v : null;
  } catch {
    return null; // 깨진 줄·잘린 줄은 건너뛴다
  }
}

// 파일에서 더 뒤에 있는 줄의 후보를 쓴다(뒤에서부터 훑어 처음 나오는 것).
function findGeminiCurrent(text) {
  const lines = text.split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i--) {
    const entry = parseJsonLine(lines[i]);
    if (!entry) continue;
    if (entry.type === 'PLANNER_RESPONSE' && typeof entry.model === 'string' && /^(?:gemini|claude)-[a-z0-9.\-]+$/.test(entry.model)) {
      return normalizeModel(entry.model);
    }
    if (entry.type === 'USER_INPUT' && typeof entry.content === 'string' && entry.content.includes('<USER_SETTINGS_CHANGE>')) {
      let change = null;
      for (const block of entry.content.matchAll(SETTINGS_BLOCK_RE)) {
        for (const m of block[1].matchAll(MODEL_CHANGE_RE)) change = m[1];
      }
      const norm = change ? normalizeDisplayName(change) : null;
      if (norm) return norm;
    }
  }
  return null;
}

export function readGeminiCurrent(transcriptPath) {
  let norm;
  try {
    if (!existsSync(transcriptPath)) return null;
    const tail = readTail(transcriptPath);
    norm = findGeminiCurrent(tail.text);
    if (!norm && !tail.whole) norm = findGeminiCurrent(readFileSync(transcriptPath, 'utf8'));
  } catch {
    return null;
  }
  if (!norm) return null;
  const sess = /brain[\\/]([^\\/]+)[\\/]/.exec(transcriptPath);
  return {...norm, session: sess ? sess[1] : null, at: null};
}

// 대화 기록 앞부분 1MB(모자라면 전체)에서 첫 사용자 글을 읽는다. 못 읽으면 null, 압축 뒤 이어진 대화면 {text:'', compacted:true}.
export const HEAD_BYTES = 1024 * 1024;
function readHead(path, bytes = HEAD_BYTES) {
  const fd = openSync(path, 'r');
  try {
    const size = fstatSync(fd).size;
    if (size <= bytes) return {text: readFileSync(fd, 'utf8'), whole: true};
    const buf = Buffer.alloc(bytes);
    readSync(fd, buf, 0, bytes, 0);
    return {text: buf.toString('utf8'), whole: false}; // 잘린 마지막 줄은 JSON으로 안 읽혀 건너뛴다
  } finally {
    closeSync(fd);
  }
}

function findFirstUser(text, app) {
  for (const line of text.split(/\r?\n/)) {
    const entry = parseJsonLine(line);
    if (!entry) continue;
    if (app === 'gemini') {
      if (entry.type === 'USER_INPUT' && typeof entry.content === 'string') return {text: entry.content, compacted: false};
      continue;
    }
    if (entry.type !== 'user' || entry.isMeta) continue;
    if (entry.isCompactSummary) return {text: '', compacted: true};
    const c = entry.message?.content;
    if (typeof c === 'string') return {text: c, compacted: false};
    if (Array.isArray(c)) {
      const parts = c.filter((b) => b?.type === 'text' && typeof b.text === 'string').map((b) => b.text);
      if (parts.length) return {text: parts.join('\n'), compacted: false};
    }
  }
  return null;
}

export function readFirstUserText(transcriptPath, app) {
  if (isBlank(transcriptPath)) return null;
  try {
    if (!existsSync(transcriptPath)) return null;
    const head = readHead(transcriptPath);
    const found = findFirstUser(head.text, app);
    if (found || head.whole) return found;
    return findFirstUser(readFileSync(transcriptPath, 'utf8'), app);
  } catch {
    return null;
  }
}

// 한국어 조사 은/는 (받침 있으면 은)
function eunNeun(word) {
  const code = word.charCodeAt(word.length - 1);
  if (code < 0xac00 || code > 0xd7a3) return '은';
  return (code - 0xac00) % 28 === 0 ? '는' : '은';
}

export function meetsTier(tiers, role, current) {
  const roleDef = tiers?.roles?.[role];
  const label = roleDef?.label ?? role;
  const cell = current && roleDef ? roleDef[current.app] : null;
  const need = {families: cell?.families ?? null, minEffort: cell?.minEffort ?? null, label};
  if (!current || isBlank(current.family) || isBlank(current.effort)) {
    return {ok: false, need, why: '지금 모델·강도를 읽지 못했습니다'};
  }
  if (!cell) {
    return {ok: false, need, why: `${label}${eunNeun(label)} ${current.app} 앱 기준이 없습니다`};
  }
  const subject = `${label}${eunNeun(label)}`;
  if (!cell.families.includes(current.family)) {
    return {ok: false, need, why: `${subject} ${cell.families.join('·')} 모델이 필요합니다(지금 ${current.family})`};
  }
  if (effortRank(current.effort, tiers) < effortRank(cell.minEffort, tiers)) {
    return {ok: false, need, why: `${subject} 강도 ${cell.minEffort} 이상이 필요합니다(지금 ${current.effort})`};
  }
  return {ok: true, need, why: ''};
}

export function describeCurrent(current) {
  if (!current) return '모델·강도를 읽지 못함';
  const family = isBlank(current.family) ? '모름' : current.family;
  if (current.app === 'claude') {
    const eff = EFFORTS.includes(current.effort) ? EFFORT_KO[current.effort] : '강도 모름';
    return `클로드 ${family} · ${eff}`;
  }
  if (current.app === 'gemini') {
    const eff = EFFORTS.includes(current.effort) ? EFFORT_KO[current.effort] : '강도 모름';
    return `제미나이 ${family} · ${eff}`;
  }
  return `${current.app ?? 'unknown'} ${family} · ${isBlank(current.effort) ? '강도 모름' : current.effort}`;
}
