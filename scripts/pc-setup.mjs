// PC 맥락 잇기 5묶음: PC마다 할 일 넘겨주기(2026-12-06 대표님: 다른 PC가 아이콘을 만들었으면 이 PC 브리핑이 알아서 설치했어야 한다).
// 목록은 knowledge/pc-setup.json 하나. 대화를 시작할 때 이 PC에서 항목마다 확인하고,
//   auto=true(되돌리기 쉬운 것: 검사 켜기·바탕화면 아이콘·무료 파이썬 도구)는 없으면 바로 하고 한 줄로 알린다.
//     무료 파이썬 도구(pip --user)는 scripts/ensure-pip-tool.mjs가 PATH까지 맞춘다(2026-12-12 대표님: 다른 PC와 도구는 명령 없이도 맞춘다).
//   auto=false(큰 설치·로그인 같은 것)는 하지 않고 브리핑 할 일로 띄운다.
// PC별 결과는 knowledge/activity/<PC>.setup.json에 남겨(바뀔 때만 씀) 다른 PC 지도에서도 'PC별 준비 상태'로 본다.
import {execFile} from 'node:child_process';
import {existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {homedir, hostname} from 'node:os';
import {dirname, join} from 'node:path';
import {ACTIVITY_DIR_REL, activityFileRel, kstShort} from './pc-activity.mjs';

export const PC_SETUP_REL = 'knowledge/pc-setup.json';
export const setupStatusRel = (pc = hostname()) => activityFileRel(pc).replace(/[.]jsonl$/, '.setup.json');
const CHECK_TIMEOUT_MS = 10000; // allow-literal: 도구 확인 한 번 상한(대화 시작 훅 60초 안)
const FIX_TIMEOUT_MS = 20000; // allow-literal: 바로 하기 한 번 상한
const CHECK_TYPES = ['git-config', 'desktop-file', 'command', 'ai-personal-hooks', 'ai-hooks-firing'];

// 묶음 6(2026-12-12): 훅이 이 PC에서 실제로 돌았다는 흔적. 이 PC 전용 파일이라 git에 안 올라간다(.gitignore의 tmp).
export const HOOK_SEEN_REL = 'tmp/ai-hook-seen.json';
const HOOK_SEEN_MAX_SESSIONS = 30; // allow-literal: AI마다 기억하는 최근 대화 수
const FIRING_RECENT_MS = 7 * 24 * 3600 * 1000; // allow-literal: 이보다 오래된 대화는 판정 안 함
const FIRING_FRESH_MS = 10 * 60 * 1000; // allow-literal: 막 열린 대화는 판정 안 함
const AI_NAME_KO = {claude: '클로드', gemini: '제미나이'};
const SCRIPT_RE = /scripts\/([\w.-]+\.mjs)/;

export function loadPcSetup(projectDir) {
  try {
    const j = JSON.parse(readFileSync(join(projectDir, ...PC_SETUP_REL.split('/')), 'utf8'));
    return Array.isArray(j?.items) ? j.items : [];
  } catch {
    return [];
  }
}

/** 목록 자체가 맞는지(시험·지도용). 문제 글 목록. */
export function validatePcSetup(items, {exists = () => true} = {}) {
  const problems = [];
  const ids = new Set();
  for (const it of items || []) {
    const name = it?.id || '(id 없음)';
    if (!it?.id) problems.push('id 없는 항목');
    else if (ids.has(it.id)) problems.push(`${name}: id가 겹침`);
    ids.add(it?.id);
    if (!it?.name) problems.push(`${name}: 이름(name) 없음`);
    if (!CHECK_TYPES.includes(it?.check?.type)) problems.push(`${name}: 확인 방법(check.type)은 ${CHECK_TYPES.join('/')} 중 하나`);
    if (typeof it?.auto !== 'boolean') problems.push(`${name}: 저절로 해도 되는지(auto) true/false가 없음`);
    if (it?.auto && !it?.fix?.cmd) problems.push(`${name}: auto인데 바로 하는 명령(fix)이 없음`);
    if (!it?.how) problems.push(`${name}: 사람이 하는 법(how) 없음`);
    for (const s of it?.sources || []) if (!exists(s)) problems.push(`${name}: sources의 ${s} 파일이 없음`);
  }
  return problems;
}

/** PC 준비 목록(pc-setup.json)의 항목 중 현재 PC 상태(.setup.json)에 감지·기록되지 않은 ID 목록을 돌려준다(2026-12-08). */
export function findPcSetupMismatches(items = [], status = null) {
  const recorded = status && typeof status.items === 'object' && status.items ? status.items : {};
  const missing = [];
  for (const it of items || []) {
    if (it?.id && !(it.id in recorded)) missing.push(it.id);
  }
  return missing;
}

function defaultExec(cmd, args, {cwd, timeout = CHECK_TIMEOUT_MS} = {}) {
  return new Promise((resolve) => {
    execFile(cmd, args, {cwd, timeout, windowsHide: true, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024}, (err, stdout, stderr) => { // allow-literal: 출력 상한 4MB
      resolve({code: err ? (typeof err.code === 'number' ? err.code : 1) : 0, out: `${stdout || ''}${stderr || ''}`.trim()});
    });
  });
}

/** 바탕화면 폴더(원드라이브로 옮겨진 경우 포함). 시험은 desktopDirs로 바꾼다. */
export function desktopDirs(env = process.env) {
  const home = env.USERPROFILE || homedir();
  return [join(home, 'Desktop'), join(home, 'OneDrive', 'Desktop'), join(home, 'OneDrive', '바탕 화면'), join(home, '바탕 화면')];
}

/**
 * 훅이 돌았다는 흔적 쓰기: {since, claude:{at, sessions:[최근 30개]}, gemini:{…}}. 그 AI 칸의 at을 지금으로, 대화 번호를 맨 앞에 넣는다.
 * since = 이 PC에서 흔적을 처음 쓴 때(한 번 정하면 안 바뀜). 그 전에 끝난 대화는 판정하지 않는다(기록 시작 전이라 흔적이 없는 게 정상).
 * 시험 모드(BRIEFING_NO_SYNC=1)나 쓰기 실패는 조용히 false. 던지지 않는다.
 */
export function recordHookSeen(projectDir, ai, session, now = new Date(), {env = process.env} = {}) {
  try {
    if (env.BRIEFING_NO_SYNC === '1') return false;
    if (ai !== 'claude' && ai !== 'gemini') return false;
    const abs = join(projectDir, ...HOOK_SEEN_REL.split('/'));
    let data = {};
    try { data = JSON.parse(readFileSync(abs, 'utf8')) || {}; } catch { data = {}; }
    const cell = data[ai] && typeof data[ai] === 'object' ? data[ai] : {};
    let sessions = Array.isArray(cell.sessions) ? cell.sessions.filter((x) => typeof x === 'string' && x) : [];
    if (typeof session === 'string' && session.trim()) sessions = [session, ...sessions.filter((x) => x !== session)].slice(0, HOOK_SEEN_MAX_SESSIONS);
    const nowIso = (now instanceof Date ? now : new Date(now)).toISOString();
    if (typeof data.since !== 'string' || !Number.isFinite(Date.parse(data.since))) data.since = nowIso;
    data[ai] = {at: nowIso, sessions};
    mkdirSync(dirname(abs), {recursive: true});
    writeFileSync(abs, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
    return true;
  } catch {
    return false;
  }
}

const defaultReadText = (p) => readFileSync(p, 'utf8');

/** 설정 글 안의 모든 "command" 글을 모은다(클로드·제미나이 훅 모양이 달라도 같이 읽는다). */
function collectCommands(node, out = []) {
  if (Array.isArray(node)) { for (const x of node) collectCommands(x, out); }
  else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      if (k === 'command' && typeof v === 'string') out.push(v);
      else collectCommands(v, out);
    }
  }
  return out;
}

/** 장부(ai-pair-ledger.json) 훅 행이 쓰는 스크립트 이름 집합. 장부를 못 읽으면 빈 집합. */
function ledgerScriptNames(projectDir, readText) {
  const names = new Set();
  try {
    const ledger = JSON.parse(readText(join(projectDir, 'knowledge', 'ai-pair-ledger.json')));
    for (const row of ledger?.rows || []) {
      if (row?.kind !== 'hook') continue;
      for (const side of ['claude', 'gemini']) {
        const m = typeof row[side]?.script === 'string' ? row[side].script.match(SCRIPT_RE) : null;
        if (m) names.add(m[1]);
      }
    }
  } catch { /* 장부를 못 읽으면 모든 개인 훅이 장부 밖으로 보인다 */ }
  return names;
}

/** 장부 pc-settings 행의 AI별 플러그인 훅 허용 목록(allowedPluginHooks: [{plugin, reason}]) → {claude:Set, gemini:Set} */
function ledgerAllowedPlugins(projectDir, readText) {
  const out = {claude: new Set(), gemini: new Set()};
  try {
    const ledger = JSON.parse(readText(join(projectDir, 'knowledge', 'ai-pair-ledger.json')));
    const row = (ledger?.rows || []).find((r) => r?.id === 'pc-settings');
    for (const ai of ['claude', 'gemini']) for (const x of row?.[ai]?.allowedPluginHooks || []) if (x?.plugin) out[ai].add(String(x.plugin));
  } catch { /* 장부를 못 읽으면 모든 플러그인 훅이 허용 목록 밖으로 보인다 */ }
  return out;
}

const PLUGIN_SKIP_DIRS = new Set(['.trash', 'marketplaces', 'data', 'store', 'node_modules', '.git']);
const PLUGIN_WALK_DEPTH = 4; // allow-literal: ~/.claude/plugins/synced/<계정>/<플러그인>/hooks 까지

function dirsOf(abs) {
  try { return readdirSync(abs, {withFileTypes: true}).filter((d) => d.isDirectory()).map((d) => d.name); } catch { return []; }
}

function pluginNameOf(root, readText) {
  for (const f of [join(root, '.claude-plugin', 'plugin.json'), join(root, 'plugin.json')]) {
    if (!existsSync(f)) continue;
    try { const n = JSON.parse(readText(f))?.name; if (typeof n === 'string' && n.trim()) return n.trim(); } catch { /* 이름 못 읽음 */ }
  }
  return root.replace(/\\/g, '/').split('/').pop().replace(/~g\d+$/, '');
}

function hasHookCommands(file, readText) {
  try { return collectCommands(JSON.parse(readText(file))).length > 0; } catch { return false; }
}

/**
 * 계정·설치로 붙은 플러그인 훅 찾기(묶음 6 검사 지적 12/12): 설정 파일에는 안 보이지만 대화 시작 때 실제로 돈다.
 * 클로드 = ~/.claude/plugins 아래(휴지통·목록 사본 제외) <플러그인>/hooks/hooks.json, 제미나이 = ~/.gemini/config/plugins/<플러그인>/(hooks.json|hooks/hooks.json).
 * 반환 [{ai, plugin, file}] — 같은 AI·같은 이름(판 사본 ~g2 등)은 하나로.
 */
export function findPluginHooks(home, {readText = defaultReadText} = {}) {
  const found = new Map();
  const add = (ai, plugin, file) => { const k = `${ai}:${plugin}`; if (!found.has(k)) found.set(k, {ai, plugin, file}); };
  const walk = (abs, depth) => {
    if (depth > PLUGIN_WALK_DEPTH) return;
    const hooksFile = join(abs, 'hooks', 'hooks.json');
    if (depth > 0 && existsSync(hooksFile) && hasHookCommands(hooksFile, readText)) { add('claude', pluginNameOf(abs, readText), hooksFile); return; }
    for (const name of dirsOf(abs)) if (!PLUGIN_SKIP_DIRS.has(name) && name !== 'hooks') walk(join(abs, name), depth + 1);
  };
  walk(join(home, '.claude', 'plugins'), 0);
  const gRoot = join(home, '.gemini', 'config', 'plugins');
  for (const name of dirsOf(gRoot)) {
    const root = join(gRoot, name);
    const file = [join(root, 'hooks.json'), join(root, 'hooks', 'hooks.json')].find((f) => existsSync(f) && hasHookCommands(f, readText));
    if (file) add('gemini', name, file);
  }
  return [...found.values()].sort((a, b) => `${a.ai}:${a.plugin}`.localeCompare(`${b.ai}:${b.plugin}`));
}

function checkPersonalHooks({projectDir, home, readText}) {
  const allowed = ledgerScriptNames(projectDir, readText);
  const targets = [
    {label: '~/.claude/settings.json', abs: join(home, '.claude', 'settings.json'), pick: (j) => j?.hooks},
    {label: '.claude/settings.local.json', abs: join(projectDir, '.claude', 'settings.local.json'), pick: (j) => j?.hooks},
    {label: '~/.gemini/config/hooks.json', abs: join(home, '.gemini', 'config', 'hooks.json'), pick: (j) => j},
  ];
  const outside = [];
  let total = 0;
  const failed = [];
  for (const t of targets) {
    if (!existsSync(t.abs)) continue;
    let json;
    try { json = JSON.parse(readText(t.abs)); } catch { failed.push(t.label); continue; }
    for (const cmd of collectCommands(t.pick(json))) {
      total += 1;
      const m = String(cmd).replace(/\\/g, '/').match(SCRIPT_RE);
      if (!m || !allowed.has(m[1])) outside.push(`${t.label}: ${String(cmd).slice(0, 60)}`); // allow-literal: 명령 앞부분 길이
    }
  }
  const allowedPlugins = ledgerAllowedPlugins(projectDir, readText);
  const okPlugins = [];
  for (const h of findPluginHooks(home, {readText})) {
    if (allowedPlugins[h.ai].has(h.plugin)) okPlugins.push(`${AI_NAME_KO[h.ai]} ${h.plugin}`);
    else outside.push(`${AI_NAME_KO[h.ai]} 플러그인 ${h.plugin} 훅(장부 허용 목록 밖)`);
  }
  const tail = `${okPlugins.length ? ` · 허용 플러그인 훅: ${okPlugins.join(', ')}` : ''}${failed.length ? ` (읽기 실패: ${failed.join(', ')})` : ''}`;
  if (!outside.length) return {ok: true, note: `${total ? '장부 안 훅만' : '개인 훅 없음'}${tail}`};
  const shown = outside.slice(0, 3).join(' / '); // allow-literal: 보여 주는 개수
  return {ok: false, note: `${shown}${outside.length > 3 ? ` 외 ${outside.length - 3}개` : ''}${tail}`};
}

async function checkHooksFiring({projectDir, home, now, readText}) {
  let seen = {};
  try { seen = JSON.parse(readText(join(projectDir, ...HOOK_SEEN_REL.split('/')))) || {}; } catch { seen = {}; }
  const nowMs = now.getTime();
  // 흔적 파일이 없거나 시작 시각이 없으면 판정하지 않는다(새로 받은 PC·기록 시작 전, 거짓 경보 방지 12/12)
  const sinceMs = typeof seen?.since === 'string' ? Date.parse(seen.since) : NaN;
  if (!Number.isFinite(sinceMs)) return {ok: true, note: '훅 흔적 기록 시작 전(판정 안 함)'};
  let wn = null;
  try { wn = await import('./work-note.mjs'); } catch { wn = null; }
  const parts = [];
  let ok = true;
  for (const ai of ['claude', 'gemini']) {
    const name = AI_NAME_KO[ai];
    // 이름과 반대: me가 상대 AI인 대화를 돌려준다(me:'gemini' → 클로드 대화)
    const conv = wn ? wn.findOtherConversation({me: ai === 'claude' ? 'gemini' : 'claude', projectDir, home}) : null;
    if (!conv) { parts.push(`${name} 최근 대화 없음`); continue; }
    const sessions = Array.isArray(seen?.[ai]?.sessions) ? seen[ai].sessions : [];
    if (sessions.includes(conv.session)) { parts.push(`${name} ✓`); continue; }
    if (nowMs - conv.mtimeMs > FIRING_RECENT_MS) { parts.push(`${name} 최근 7일 대화 없음`); continue; }
    if (conv.mtimeMs < sinceMs) { parts.push(`${name} 흔적 기록 시작 전 대화(판정 안 함)`); continue; }
    const read = wn.readConversation(conv.transcriptPath, {ai: conv.ai});
    const firstMs = read?.firstAt && Number.isFinite(Date.parse(read.firstAt)) ? Date.parse(read.firstAt) : conv.mtimeMs;
    if (nowMs - firstMs < FIRING_FRESH_MS) { parts.push(`${name} 막 연 대화(판정 안 함)`); continue; }
    ok = false;
    parts.push(`${name} ✗ ${kstShort(new Date(firstMs).toISOString())} 대화에 훅 흔적 없음`);
  }
  return {ok, note: parts.join(' · ')};
}

/** 한 항목 확인 → {ok, note}. home·now·readText는 시험이 임시 값으로 바꾼다. */
export async function checkSetupItem(item, {projectDir, exec = defaultExec, desktops = desktopDirs(), home = homedir(), now = new Date(), readText = defaultReadText} = {}) {
  const c = item?.check || {};
  if (c.type === 'ai-personal-hooks') return checkPersonalHooks({projectDir, home, readText});
  if (c.type === 'ai-hooks-firing') return checkHooksFiring({projectDir, home, now, readText});
  if (c.type === 'git-config') {
    const r = await exec('git', ['config', '--get', c.key], {cwd: projectDir});
    const val = r.out.split(/\r?\n/)[0].trim();
    return {ok: r.code === 0 && val === c.value, note: val ? `지금 ${val}` : '설정 없음'};
  }
  if (c.type === 'desktop-file') {
    const hit = desktops.find((d) => existsSync(join(d, c.name)));
    return {ok: Boolean(hit), note: hit ? '' : '바탕화면에 없음'};
  }
  if (c.type === 'command') {
    const r = await exec(c.cmd, c.args || [], {cwd: projectDir});
    return {ok: r.code === 0, note: r.code === 0 ? r.out.split(/\r?\n/)[0].slice(0, 60) : '설치 안 됨(명령이 안 돎)'}; // allow-literal: 판 표시 길이
  }
  return {ok: false, note: '확인 방법을 모름'};
}

/**
 * 바로 하기 명령이 'PATH_ADD=<폴더>' 줄을 내면 이 실행의 PATH 앞에 붙인다(같은 실행 안에서 다시 확인할 때 새 명령이 보이게).
 * 사용자 PATH에 영구로 넣는 일은 그 명령(scripts/ensure-pip-tool.mjs)이 한다. 반환: 붙인 폴더 목록.
 */
export function applyPathHints(out, env = process.env, {win = process.platform === 'win32'} = {}) {
  const sep = win ? ';' : ':';
  const added = [];
  for (const line of String(out || '').split(/\r?\n/)) {
    const m = /^PATH_ADD=(.+)$/.exec(line.trim());
    if (!m) continue;
    const dir = m[1].trim();
    const norm = (s) => (win ? s.toLowerCase() : s).replace(/[\\/]+$/, '');
    const cur = String(env.PATH || env.Path || '');
    if (cur.split(sep).some((p) => norm(p.trim()) === norm(dir))) continue;
    const key = 'PATH' in env || !('Path' in env) ? 'PATH' : 'Path';
    env[key] = cur ? `${dir}${sep}${cur}` : dir;
    added.push(dir);
  }
  return added;
}

/**
 * 모든 항목을 확인하고, auto 항목은 없으면 바로 한 뒤 다시 확인한다. 던지지 않는다.
 * 반환: {pc, checkedAt, items: {id: {ok, note, fixed?, optional?}}, fixed: [이름], todo: [{name, how, optional}]}
 */
export async function runPcSetup({projectDir, items = loadPcSetup(projectDir), exec = defaultExec, desktops = desktopDirs(), autoFix = true, now = new Date(), pc = hostname(), home = homedir(), readText = defaultReadText} = {}) {
  const results = {};
  const fixed = [];
  const todo = [];
  await Promise.all(items.map(async (it) => {
    let r = await checkSetupItem(it, {projectDir, exec, desktops, home, now, readText}).catch(() => ({ok: false, note: '확인 실패'}));
    if (!r.ok && it.auto && autoFix && it.fix?.cmd) {
      const f = await exec(it.fix.cmd, it.fix.args || [], {cwd: projectDir, timeout: FIX_TIMEOUT_MS});
      applyPathHints(f.out);
      const again = await checkSetupItem(it, {projectDir, exec, desktops, home, now, readText}).catch(() => ({ok: false, note: '확인 실패'}));
      if (again.ok) { r = {...again, fixed: now.toISOString()}; fixed.push(it.name); }
      else {
        const said = String(f.out || '').split(/\r?\n/).filter((l) => l.trim() && !l.startsWith('PATH_ADD=')).join(' ') || again.note;
        r = {...again, note: `${f.code === 0 ? '바로 하기 시작함' : '바로 하기 실패'}: ${said.slice(0, 120)}`}; // allow-literal: 이유 길이
      }
    }
    if (!r.ok) todo.push({name: it.name, how: it.how, optional: Boolean(it.optional)});
    results[it.id] = {ok: r.ok, note: r.note || '', ...(r.fixed ? {fixed: r.fixed} : {}), ...(it.optional ? {optional: true} : {})};
  }));
  return {pc, checkedAt: now.toISOString(), items: results, fixed, todo};
}

/** PC 상태 파일을 쓴다. 항목 결과가 지난번과 같으면 쓰지 않는다(시각만 바뀐 커밋이 쌓이지 않게). 반환: 썼나 */
export function saveSetupStatus(projectDir, status) {
  try {
    const abs = join(projectDir, ...setupStatusRel(status.pc).split('/'));
    let prev = null;
    try { prev = JSON.parse(readFileSync(abs, 'utf8')); } catch { prev = null; }
    const strip = (items) => JSON.stringify(Object.fromEntries(Object.entries(items || {}).sort().map(([k, v]) => [k, {ok: v.ok, optional: v.optional || false}])));
    if (prev && strip(prev.items) === strip(status.items)) return false;
    mkdirSync(join(projectDir, ...ACTIVITY_DIR_REL.split('/')), {recursive: true});
    writeFileSync(abs, `${JSON.stringify({pc: status.pc, checkedAt: status.checkedAt, items: status.items}, null, 2)}\n`, 'utf8');
    return true;
  } catch {
    return false;
  }
}

/** 모든 PC 상태 파일 → [{pc, checkedAt, items}] */
export function readSetupStatuses(projectDir) {
  const dir = join(projectDir, ...ACTIVITY_DIR_REL.split('/'));
  if (!existsSync(dir)) return [];
  const out = [];
  for (const f of readdirSync(dir).filter((n) => n.endsWith('.setup.json')).sort()) {
    try {
      const j = JSON.parse(readFileSync(join(dir, f), 'utf8'));
      out.push({pc: j.pc || f.replace(/\.setup\.json$/, ''), checkedAt: j.checkedAt || '', items: j.items || {}});
    } catch { /* 깨진 파일 */ }
  }
  return out;
}

/** 대화 시작 안내 줄. 할 것이 없고 바로 한 것도 없으면 빈 글자. */
export function renderSetupBriefing(status) {
  if (!status) return '';
  const parts = [];
  if (status.fixed?.length) parts.push(`방금 저절로 함: ${status.fixed.join(' · ')}`);
  const must = (status.todo || []).filter((t) => !t.optional);
  const opt = (status.todo || []).filter((t) => t.optional);
  if (must.length) parts.push(`사람이 할 것: ${must.map((t) => `${t.name}(${t.how})`).join(' · ')}`);
  if (opt.length) parts.push(`있으면 좋음: ${opt.map((t) => `${t.name}(${t.how})`).join(' · ')}`);
  return parts.length ? `[PC 준비 — 이 PC ${status.pc}] ${parts.join(' / ')}` : '';
}

/** 지도 요약 'PC별 준비 상태' 절 */
export function renderSetupSummary(statuses, items) {
  const byId = new Map((items || []).map((it) => [it.id, it]));
  const lines = ['## PC별 준비 상태', '', `> 목록 ${'`'}${PC_SETUP_REL}${'`'} · 대화 시작 때 확인(저절로 해도 되는 것은 바로 함). ❌는 그 PC에서 사람이 할 일.`];
  if (!statuses?.length) lines.push('- 아직 확인한 PC 없음');
  for (const s of statuses || []) {
    const entries = Object.entries(s.items);
    const bad = entries.filter(([, v]) => !v.ok);
    const okN = entries.length - bad.length;
    const badText = bad.map(([id, v]) => `${v.optional ? '⚪' : '❌'} ${byId.get(id)?.name || id}(${byId.get(id)?.how || v.note})`).join(' · ');
    lines.push(`- ${s.pc} (${kstShort(s.checkedAt)} 확인): ✅ ${okN}${bad.length ? ` · ${badText}` : ''}`);
  }
  const known = new Set((statuses || []).flatMap((s) => Object.keys(s.items)));
  const unchecked = (items || []).filter((it) => !known.has(it.id));
  if (statuses?.length && unchecked.length) lines.push(`- 아직 어느 PC에서도 확인 안 한 새 항목: ${unchecked.map((it) => it.name).join(', ')}`);
  lines.push('');
  return lines;
}

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** 지도 화면용 표 */
export function renderSetupHtml(statuses, items) {
  if (!statuses?.length) return '';
  const head = `<tr><th>할 일</th>${statuses.map((s) => `<th>${esc(s.pc)}<br><small>${esc(kstShort(s.checkedAt))}</small></th>`).join('')}</tr>`;
  const rows = (items || []).map((it) => `<tr><td title="${esc(it.how)}">${esc(it.name)}</td>${statuses.map((s) => {
    const v = s.items[it.id];
    return `<td>${!v ? '—' : v.ok ? '✅' : it.optional ? '⚪' : '❌'}</td>`;
  }).join('')}</tr>`).join('');
  return `<details class="activity-board" id="pc-setup-board"><summary>🧰 PC별 준비 상태 (${statuses.length}대)</summary><table class="pc-setup-table">${head}${rows}</table></details>`;
}

