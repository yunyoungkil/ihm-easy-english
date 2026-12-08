// PC 맥락 잇기 5묶음: PC마다 할 일 넘겨주기(2026-12-06 대표님: 다른 PC가 아이콘을 만들었으면 이 PC 브리핑이 알아서 설치했어야 한다).
// 목록은 knowledge/pc-setup.json 하나. 대화를 시작할 때 이 PC에서 항목마다 확인하고,
//   auto=true(되돌리기 쉬운 것: 검사 켜기·바탕화면 아이콘)는 없으면 바로 하고 한 줄로 알린다.
//   auto=false(설치·로그인 같은 것)는 하지 않고 브리핑 할 일로 띄운다.
// PC별 결과는 knowledge/activity/<PC>.setup.json에 남겨(바뀔 때만 씀) 다른 PC 지도에서도 'PC별 준비 상태'로 본다.
import {execFile} from 'node:child_process';
import {existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {homedir, hostname} from 'node:os';
import {join} from 'node:path';
import {ACTIVITY_DIR_REL, activityFileRel, kstShort} from './pc-activity.mjs';

export const PC_SETUP_REL = 'knowledge/pc-setup.json';
export const setupStatusRel = (pc = hostname()) => activityFileRel(pc).replace(/[.]jsonl$/, '.setup.json');
const CHECK_TIMEOUT_MS = 10000; // allow-literal: 도구 확인 한 번 상한(대화 시작 훅 60초 안)
const FIX_TIMEOUT_MS = 20000; // allow-literal: 바로 하기 한 번 상한
const CHECK_TYPES = ['git-config', 'desktop-file', 'command'];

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

/** 한 항목 확인 → {ok, note} */
export async function checkSetupItem(item, {projectDir, exec = defaultExec, desktops = desktopDirs()} = {}) {
  const c = item?.check || {};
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
 * 모든 항목을 확인하고, auto 항목은 없으면 바로 한 뒤 다시 확인한다. 던지지 않는다.
 * 반환: {pc, checkedAt, items: {id: {ok, note, fixed?, optional?}}, fixed: [이름], todo: [{name, how, optional}]}
 */
export async function runPcSetup({projectDir, items = loadPcSetup(projectDir), exec = defaultExec, desktops = desktopDirs(), autoFix = true, now = new Date(), pc = hostname()} = {}) {
  const results = {};
  const fixed = [];
  const todo = [];
  await Promise.all(items.map(async (it) => {
    let r = await checkSetupItem(it, {projectDir, exec, desktops}).catch(() => ({ok: false, note: '확인 실패'}));
    if (!r.ok && it.auto && autoFix && it.fix?.cmd) {
      const f = await exec(it.fix.cmd, it.fix.args || [], {cwd: projectDir, timeout: FIX_TIMEOUT_MS});
      const again = await checkSetupItem(it, {projectDir, exec, desktops}).catch(() => ({ok: false, note: '확인 실패'}));
      if (again.ok) { r = {...again, fixed: now.toISOString()}; fixed.push(it.name); }
      else r = {...again, note: `바로 하기 실패: ${(f.out || again.note).slice(0, 120)}`}; // allow-literal: 이유 길이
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

