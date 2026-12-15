// 클로드·제미나이 두 통(주간·5시간 한도) 남은 양 읽기 · 다시 채워지기 전에 버려질 몫이 큰 쪽에 맡기는 규칙 · 맡긴 일 기록 · 브리핑 한 줄
// (2026-12-14 대표님 결정 · 논의 2026-12-14-plan-claude-runs-gemini-review 묶음 1 · 길 안내 2026-12-14-split-1-quota-rule · 2026-12-14-split-pick-expiring).
// 왜: 메인 대화 하나에서 설계하고, 구현·검사·조사는 다시 채워지기 전에 버려질 몫(시간당 남는 몫)이 큰 쪽 AI에 맡긴다. 이 파일은 그 바닥만 만든다
//     (남은 양 읽기 → 누구에게 줄지 고르는 순수 함수 → 맡긴 일 기록 + 브리핑 한 줄). 제미나이를 실제로 띄우는 길은 만들지 않는다.
//   node scripts/ai-split.mjs status [--fresh] | pick --role=… | start … | end <id> | list [--days=7]
// 모든 값은 "쓴 비율(0~1)"로 맞춘다. 못 읽은 값은 0으로 채우지 않고 "모름"으로 둔다.
import {spawn} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import os from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadTiers} from './model-stamp.mjs';

const REPO_DIR = dirname(dirname(fileURLToPath(import.meta.url)));

export const TANKS_REL = 'output/ai-split/tanks.json';
export const LEDGER_DIR_REL = 'data/ai-split';

// 가설 · 논의 2026-12-14 계획 값 · 1주 실측으로 조정
export const SPLIT_RULES = Object.freeze({
  fiveHourMax: 0.8, // 5시간 창을 이만큼 "넘게" 쓴 쪽은 뺀다(> 0.8)
  weeklyReserve: 0.25, // 주간 남은 양이 이 아래인 쪽은 뺀다. 한쪽이 떨어지면 다른 쪽이 이어받을 예비 몫
  fiveHourGap: 0.15, // allow-literal: 두 쪽 다 맡길 수 있을 때 5시간 쓴 비율 차이가 이 이상이면 덜 쓴 쪽을 고른다(12/15 논의)
  cacheMaxAgeMs: 10 * 60 * 1000, // 10분 안에 읽은 값은 다시 읽지 않는다
  staleAfterMs: 6 * 60 * 60 * 1000, // 브리핑 줄에서 6시간 넘은 값은 "오래된 값"
  recentDays: 7, // 브리핑 줄 "최근 N일 맡긴 일"
});

export const ROLES = Object.freeze(['implement', 'review', 'research']);
const ROLE_LABEL = {implement: '구현', review: '검사', research: '조사'};
const ENGINE_LABEL = {claude: '클로드', gemini: '제미나이'};
// 후보가 여럿이고 남은 양이 같거나 모를 때의 기본 순서(구현은 지금까지 방식, 조사는 경쟁 분석 지금 방식)
const DEFAULT_ORDER = {implement: ['claude', 'gemini'], research: ['gemini', 'claude']};

const round4 = (n) => Math.round(n * 10000) / 10000;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const pct = (v) => `${Math.round(v * 100)}%`;
const iso = (d) => (d instanceof Date ? d : new Date(d)).toISOString();

function kstIso(date) {
  return new Date(date.getTime() + 9 * 3600 * 1000).toISOString();
}
export function kstShort(value) {
  const t = kstIso(new Date(value));
  return `${t.slice(5, 7)}/${t.slice(8, 10)} ${t.slice(11, 16)}`;
}
function makeId(now) {
  const t = kstIso(now);
  return `split-${t.slice(0, 10).replace(/-/g, '')}-${t.slice(11, 19).replace(/:/g, '')}-${randomBytes(2).toString('hex')}`;
}

// ───────────────────────── 읽기(글 → 값) ─────────────────────────

function toIso(value) {
  if (value == null || value === '') return null;
  const t = new Date(value).getTime();
  return Number.isFinite(t) ? new Date(t).toISOString() : null;
}

/** `agy usage` 출력(탭으로 나뉜 줄) → 제미나이 몫·안티그래비티 안 클로드·GPT 몫. "Remaining" = 남은 비율이라 쓴 비율로 뒤집는다. */
export function parseAgyUsage(text = '') {
  const groups = {gemini: {}, agyOther: {}};
  for (const raw of String(text ?? '').split(/\r?\n/)) {
    const line = raw.replace(/\s+$/, '');
    if (!line.trim()) continue;
    const cells = (line.includes('\t') ? line.split('\t') : line.split(/\s{2,}/)).map((c) => c.trim());
    if (cells.length < 3) continue;
    const model = cells[0].toLowerCase();
    const group = model.includes('gemini') ? 'gemini' : /claude|gpt/.test(model) ? 'agyOther' : null;
    if (!group) continue;
    const win = cells[1].toLowerCase();
    const kind = /weekly/.test(win) ? 'week' : /five\s*hour/.test(win) ? 'five' : null;
    if (!kind) continue;
    const m = /(\d+(?:\.\d+)?)\s*%/.exec(cells[2]);
    if (!m) continue;
    const used = round4((100 - Number(m[1])) / 100);
    const resetsAt = toIso(cells[3]);
    if (kind === 'week') Object.assign(groups[group], {weekUsed: used, weekResetsAt: resetsAt});
    else Object.assign(groups[group], {fiveHourUsed: used, fiveHourResetsAt: resetsAt});
  }
  const finish = (g, name) => (g.weekUsed == null && g.fiveHourUsed == null
    ? {known: false, error: `${name} 사용량 줄 없음`}
    : {known: true, fiveHourUsed: g.fiveHourUsed ?? null, weekUsed: g.weekUsed ?? null, fiveHourResetsAt: g.fiveHourResetsAt ?? null, weekResetsAt: g.weekResetsAt ?? null});
  return {gemini: finish(groups.gemini, '제미나이'), agyOther: finish(groups.agyOther, '안티그래비티 안 클로드·GPT')};
}

/** 클로드 stream-json 출력의 마지막 rate_limit_event 줄 → 5시간·주간 쓴 비율. utilization = 쓴 비율, resetsAt = 초 단위 유닉스 시각. */
export function parseClaudeTank(text = '') {
  let last = null;
  for (const line of String(text ?? '').split(/\r?\n/)) {
    if (!line.includes('rate_limit_event')) continue;
    try {
      const j = JSON.parse(line);
      if (j?.type === 'rate_limit_event' && j.rate_limit_info) last = j.rate_limit_info;
    } catch { /* 깨진 줄은 건너뜀 */ }
  }
  if (!last) return {known: false, error: '사용량 줄 없음'};
  const secIso = (s) => (isNum(s) ? new Date(s * 1000).toISOString() : null);
  const windows = last.unifiedWindows ?? {};
  const pick = (key) => {
    const w = windows[key];
    if (w && (isNum(w.utilization) || isNum(w.resetsAt))) return {used: isNum(w.utilization) ? round4(w.utilization) : null, resetsAt: secIso(w.resetsAt), status: w.status ?? null};
    if (last.rateLimitType === key) return {used: isNum(last.utilization) ? round4(last.utilization) : null, resetsAt: secIso(last.resetsAt), status: null};
    return {used: null, resetsAt: null, status: null};
  };
  const five = pick('five_hour');
  const week = pick('seven_day');
  const rejected = [five.status, week.status].includes('rejected');
  return {
    known: true,
    fiveHourUsed: five.used,
    weekUsed: week.used,
    fiveHourResetsAt: five.resetsAt,
    weekResetsAt: week.resetsAt,
    fiveHourStatus: five.status, // 창마다 따로 둔다: 5시간만 걸렸을 때 주간 풀림까지 기다리지 않게(12/14 제미나이 검사 지적 1)
    weekStatus: week.status,
    status: rejected ? 'rejected' : (last.status ?? null),
  };
}

// 프로그램을 띄워 출력을 모은다. 던지지 않고 {stdout, code, error}로 돌려준다(시간 초과·못 띄움 포함).
function runProgram({exe, args, input = '', cwd, timeoutMs, spawnImpl}) {
  return new Promise((resolvePromise) => {
    let done = false;
    let stdout = '';
    let stderr = '';
    let child;
    let timer = null;
    const finish = (v) => { if (done) return; done = true; if (timer) clearTimeout(timer); resolvePromise({stdout, stderr, ...v}); };
    timer = setTimeout(() => { try { child?.kill?.('SIGTERM'); } catch { /* ignore */ } finish({code: null, error: `시간 초과(${Math.round(timeoutMs / 1000)}초)`}); }, timeoutMs);
    try {
      child = spawnImpl(exe, args, {cwd, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true});
      child.stdout?.on?.('data', (c) => { stdout += String(c); });
      child.stderr?.on?.('data', (c) => { stderr += String(c); });
      child.on('error', (e) => finish({code: null, error: `프로그램을 못 띄웠습니다: ${e?.message ?? e}`}));
      child.on('close', (code) => finish({code: code ?? null, error: null}));
      child.stdin?.end?.(input);
    } catch (e) {
      finish({code: null, error: `프로그램을 못 띄웠습니다: ${e?.message ?? e}`});
    }
  });
}

/**
 * 클로드 남은 양을 하이쿠 5.5 아주 작은 호출 1번(도구 없음·저장 안 함)으로 읽는다. 던지지 않는다.
 * 작업 폴더는 임시 폴더(프로젝트 폴더에서 띄우면 시작 훅이 돈다). exe를 안 주면(undefined) 찾는다, null이면 "프로그램 없음".
 */
export async function probeClaudeTank({exe, spawnImpl = spawn, timeoutMs = 60_000, cwd = os.tmpdir()} = {}) { // allow-literal: 사용량 읽기 한도 1분
  try {
    let program = exe;
    if (program === undefined) program = (await import('./review-run.mjs')).findClaudeExe();
    if (!program) return {known: false, error: '클로드 프로그램을 못 찾았습니다'};
    const r = await runProgram({exe: program, args: ['-p', '--model', 'claude-haiku-5-5', '--output-format', 'stream-json', '--verbose', '--tools', '', '--no-session-persistence'], input: 'reply with just ok', cwd, timeoutMs, spawnImpl});
    const parsed = parseClaudeTank(r.stdout);
    if (parsed.known) return parsed; // 한도 걸림(rejected)으로 끝났어도 줄이 있으면 그 값이 더 정확하다
    if (r.error) return {known: false, error: r.error};
    if (r.code !== 0) return {known: false, error: `종료 코드 ${r.code}`};
    return parsed;
  } catch (e) {
    return {known: false, error: String(e?.message ?? e)};
  }
}

/** `agy usage`(모델 호출 아님)로 제미나이·안티그래비티 안 클로드·GPT 몫을 읽는다. 던지지 않는다. */
export async function readAgyTank({exe, spawnImpl = spawn, timeoutMs = 30_000, cwd = os.tmpdir()} = {}) { // allow-literal: agy usage 한도 30초
  const fail = (error) => ({gemini: {known: false, error}, agyOther: {known: false, error}});
  try {
    let program = exe;
    if (program === undefined) program = (await import('./blog/write-tech-post.mjs')).resolveAgyExe();
    if (!program) return fail('agy 프로그램을 못 찾았습니다');
    const r = await runProgram({exe: program, args: ['usage'], cwd, timeoutMs, spawnImpl});
    if (r.error) return fail(r.error);
    if (r.code !== 0) return fail(`종료 코드 ${r.code}`);
    return parseAgyUsage(r.stdout);
  } catch (e) {
    return fail(String(e?.message ?? e));
  }
}

// ───────────────────────── 읽은 값 저장소(PC마다 10분) ─────────────────────────

const cachePath = (projectDir) => join(projectDir, ...TANKS_REL.split('/'));

export function readTanksCache(projectDir) {
  try {
    const doc = JSON.parse(readFileSync(cachePath(projectDir), 'utf8'));
    return doc && typeof doc === 'object' && !Array.isArray(doc) ? doc : null;
  } catch { return null; }
}

function writeTanksCache(projectDir, doc) {
  const p = cachePath(projectDir);
  mkdirSync(dirname(p), {recursive: true});
  writeFileSync(p, `${JSON.stringify(doc, null, 2)}\n`, 'utf8');
}

export function updateTankCache(projectDir, engine, tank, now = new Date()) {
  const doc = readTanksCache(projectDir) ?? {};
  doc[engine] = {...tank, readAt: iso(now)};
  writeTanksCache(projectDir, doc);
  return doc;
}

const asTank = (v, fallbackError) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {known: false, error: fallbackError});

export async function readTanks({projectDir, now = new Date(), force = false, readClaude = probeClaudeTank, readGemini = readAgyTank, rules = SPLIT_RULES} = {}) {
  const cache = readTanksCache(projectDir) ?? {};
  const fresh = (t) => {
    if (force || t?.known !== true || !t.readAt) return false;
    const age = now.getTime() - Date.parse(t.readAt);
    return Number.isFinite(age) && age >= 0 && age < rules.cacheMaxAgeMs;
  };
  const stamp = (t) => ({...t, readAt: iso(now)});
  const [claude, geminiPair] = await Promise.all([
    fresh(cache.claude) ? cache.claude : (async () => {
      try { return stamp(asTank(await readClaude(), '읽기 결과가 비었습니다')); } catch (e) { return stamp({known: false, error: String(e?.message ?? e)}); }
    })(),
    fresh(cache.gemini) ? {gemini: cache.gemini, agyOther: cache.agyOther ?? {known: false, error: '읽은 값 없음'}} : (async () => {
      try {
        const r = await readGemini();
        return {gemini: stamp(asTank(r?.gemini, '읽기 결과가 비었습니다')), agyOther: stamp(asTank(r?.agyOther, '읽기 결과가 비었습니다'))};
      } catch (e) {
        const bad = stamp({known: false, error: String(e?.message ?? e)});
        return {gemini: bad, agyOther: bad};
      }
    })(),
  ]);
  const tanks = {claude, gemini: geminiPair.gemini, agyOther: geminiPair.agyOther};
  writeTanksCache(projectDir, tanks);
  return tanks;
}

// ───────────────────────── 나누는 규칙(순수 함수) ─────────────────────────

/** 한 통의 상태: ok(쓸 수 있음) · blocked(뺀다) · unknown(못 읽음). marks는 브리핑 줄에 붙일 짧은 막힘 표시. */
export function tankState(tank, rules = SPLIT_RULES) {
  if (!tank || tank.known !== true) return {state: 'unknown', why: '모름', resumeAt: null, marks: []};
  const five = isNum(tank.fiveHourUsed) ? tank.fiveHourUsed : null;
  const week = isNum(tank.weekUsed) ? tank.weekUsed : null;
  const resets = (...keys) => {
    const times = keys.map((k) => tank[k]).filter(Boolean).map((v) => Date.parse(v)).filter(Number.isFinite);
    return times.length ? new Date(Math.max(...times)).toISOString() : null;
  };
  const why = [];
  const marks = [];
  const resumeKeys = [];
  if (five != null && five > rules.fiveHourMax) {
    why.push(`5시간 ${pct(five)} 씀(${pct(rules.fiveHourMax)} 넘음)`);
    marks.push(`5시간 ${pct(rules.fiveHourMax)} 넘음`);
    resumeKeys.push('fiveHourResetsAt');
  }
  if (week != null && round4(1 - week) < rules.weeklyReserve) {
    why.push(`주간 ${pct(week)} 씀(예비 ${pct(rules.weeklyReserve)} 아래)`);
    marks.push('예비선 아래');
    resumeKeys.push('weekResetsAt');
  }
  if (tank.status === 'rejected') {
    // 막은 창(rejected)과 기준을 넘은 창의 풀림 시각만 센다. 창마다 상태가 없는 값(바깥 칸만 있는 줄·옛 저장 값)만 두 시각 중 늦은 쪽(12/14 제미나이 검사 지적 1)
    const rejectedKeys = [['fiveHourStatus', 'fiveHourResetsAt'], ['weekStatus', 'weekResetsAt']].filter(([st]) => tank[st] === 'rejected').map(([, k]) => k);
    const keys = rejectedKeys.length ? [...new Set([...rejectedKeys, ...resumeKeys])] : ['fiveHourResetsAt', 'weekResetsAt'];
    return {state: 'blocked', why: '한도 걸림', resumeAt: resets(...keys), marks: ['한도 걸림']};
  }
  if (five == null && week == null) return {state: 'unknown', why: '모름', resumeAt: null, marks: []};
  if (why.length) return {state: 'blocked', why: why.join(' · '), resumeAt: resets(...resumeKeys), marks};
  const parts = [];
  if (week != null) parts.push(`주간 ${pct(week)}`);
  if (five != null) parts.push(`5시간 ${pct(five)}`);
  return {state: 'ok', why: parts.join('·'), resumeAt: null, marks: []};
}

const tierOf = (tiers, role, engine) => tiers?.roles?.[role]?.[engine] ?? null;
function labelOf(tiers, role, engine) {
  if (role === 'research') return '모델은 부르는 쪽이 정함';
  if (role === 'implement') return tiers?.implementer?.[engine]?.label ?? null;
  return tiers?.reviewer?.[engine === 'gemini' ? 'claude-out' : 'gemini-out']?.label ?? null;
}

const MS_PER_HOUR = 3600000; // allow-literal: 1시간 밀리초
const MIN_RESET_HOURS = 1; // allow-literal: 채워지기까지 1시간 아래는 1시간으로 묶어 0으로 나눔·폭주를 막는다
const RATE_TIE_EPS = 1e-9; // allow-literal: 시간당 남는 몫 부동소수 오차 범위 안은 동점으로 본다

export function pickEngine({role, tanks, implementer = null, tiers, rules = SPLIT_RULES, now = new Date()} = {}) {
  if (!ROLES.includes(role)) throw new Error(`일 종류는 ${ROLES.join('·')} 중 하나여야 합니다(받은 값: ${role})`);
  if (role === 'review' && !['claude', 'gemini'].includes(implementer)) throw new Error('검사는 구현한 회사(implementer: claude|gemini)를 알아야 반대쪽을 고를 수 있습니다');
  const order = role === 'review' ? [implementer === 'claude' ? 'gemini' : 'claude'] : DEFAULT_ORDER[role];
  const states = order.map((engine) => ({engine, ...tankState(tanks?.[engine], rules)}));
  const candidates = states.map(({engine, state, why}) => ({engine, state, why}));
  const describe = (s) => `${ENGINE_LABEL[s.engine]} ${s.why}`;
  const summary = states.map(describe).join(' · ');
  const roleLabel = ROLE_LABEL[role];
  const finish = (engine, extra = {}) => {
    const tier = engine && role !== 'research' ? tierOf(tiers, role, engine) : null;
    return {
      role, engine,
      family: tier?.families?.[0] ?? null,
      effort: tier?.minEffort ?? null,
      label: engine ? labelOf(tiers, role, engine) : null,
      wait: false, resumeAt: null, candidates,
      fiveHourGapPct: null,
      ...extra,
    };
  };
  const ok = states.filter((s) => s.state === 'ok');
  if (ok.length) {
    if (ok.length > 1) {
      const fA = tanks?.[ok[0].engine]?.fiveHourUsed;
      const fB = tanks?.[ok[1].engine]?.fiveHourUsed;
      if (isNum(fA) && isNum(fB)) {
        const gapLimit = isNum(rules?.fiveHourGap) ? rules.fiveHourGap : SPLIT_RULES.fiveHourGap;
        const gap = round4(Math.abs(fA - fB));
        if (gap >= gapLimit) {
          const best = fA <= fB ? ok[0] : ok[1];
          const gapPct = Math.round(gap * 100);
          return finish(best.engine, {
            fiveHourGapPct: gapPct,
            reason: `${roleLabel} → ${ENGINE_LABEL[best.engine]}: ${summary} · 5시간 차이 ${gapPct}%p라 덜 쓴 쪽`,
          });
        }
      }
    }
    const nowMs = (now instanceof Date ? now : new Date(now)).getTime();
    const rateOf = (s) => {
      const t = tanks?.[s.engine];
      if (!isNum(t?.weekUsed) || typeof t?.weekResetsAt !== 'string') return null;
      const resetMs = Date.parse(t.weekResetsAt);
      if (!Number.isFinite(resetMs) || !Number.isFinite(nowMs)) return null;
      const hoursLeft = Math.max((resetMs - nowMs) / MS_PER_HOUR, MIN_RESET_HOURS);
      return (1 - t.weekUsed) / hoursLeft;
    };
    const rates = ok.length > 1 ? ok.map((s) => ({engine: s.engine, rate: rateOf(s)})) : null;
    const useRate = Boolean(rates && rates.every((r) => r.rate !== null));
    const rateMap = useRate ? new Map(rates.map((r) => [r.engine, r.rate])) : null;
    const weekOf = (s) => (isNum(tanks?.[s.engine]?.weekUsed) ? tanks[s.engine].weekUsed : Infinity);
    const fiveOf = (s) => (isNum(tanks?.[s.engine]?.fiveHourUsed) ? tanks[s.engine].fiveHourUsed : Infinity);
    const best = [...ok].sort((a, b) => {
      if (useRate) {
        const diffRate = rateMap.get(b.engine) - rateMap.get(a.engine);
        if (Math.abs(diffRate) > RATE_TIE_EPS) return diffRate;
      } else {
        const wDiff = weekOf(a) === weekOf(b) ? 0 : weekOf(a) - weekOf(b);
        if (wDiff) return wDiff;
      }
      const fDiff = fiveOf(a) === fiveOf(b) ? 0 : fiveOf(a) - fiveOf(b);
      if (fDiff) return fDiff;
      return order.indexOf(a.engine) - order.indexOf(b.engine);
    })[0];
    const rateText = useRate
      ? ` · 다시 채워지기 전 시간당 남는 몫 ${rates.map((r) => `${ENGINE_LABEL[r.engine]} ${(r.rate * 100).toFixed(1)}%`).join(' · ')}`
      : '';
    return finish(best.engine, {reason: `${roleLabel} → ${ENGINE_LABEL[best.engine]}: ${summary}${rateText}`});
  }
  const unknown = states.filter((s) => s.state === 'unknown');
  if (unknown.length) {
    return finish(unknown[0].engine, {reason: `${roleLabel} → ${ENGINE_LABEL[unknown[0].engine]}: ${summary} (남은 양을 몰라 기본 순서)`});
  }
  const times = states.map((s) => (s.resumeAt ? Date.parse(s.resumeAt) : NaN)).filter(Number.isFinite);
  const resumeAt = times.length ? new Date(Math.min(...times)).toISOString() : null;
  return finish(null, {
    wait: true,
    resumeAt,
    reason: `${roleLabel} → 기다림: ${summary}${resumeAt ? ` · ${kstShort(resumeAt)} 이후 가능` : ''}`,
  });
}

// ───────────────────────── 맡긴 일 기록(PC마다 파일, 한 줄씩 덧붙이기만) ─────────────────────────

export const ledgerFileName = (pc = os.hostname()) => `${String(pc).replace(/[^\w.-]/g, '_')}.jsonl`;
const ledgerDir = (projectDir) => join(projectDir, ...LEDGER_DIR_REL.split('/'));

function appendLedger(projectDir, pc, entries) {
  const dir = ledgerDir(projectDir);
  mkdirSync(dir, {recursive: true});
  appendFileSync(join(dir, ledgerFileName(pc)), entries.map((e) => `${JSON.stringify(e)}\n`).join(''), 'utf8');
}

/** 모든 PC 파일의 시작·끝 줄을 id로 묶는다(깨진 줄 건너뜀, 시작 시각 순). */
export function loadLedger(projectDir) {
  const dir = ledgerDir(projectDir);
  if (!existsSync(dir)) return [];
  const byId = new Map();
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.jsonl')).sort()) {
    let text = '';
    try { text = readFileSync(join(dir, name), 'utf8'); } catch { continue; }
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) continue;
      let o;
      try { o = JSON.parse(line); } catch { continue; }
      if (!o || typeof o.id !== 'string') continue;
      const slot = byId.get(o.id) ?? {id: o.id, start: null, end: null};
      if (o.type === 'start') slot.start = o;
      else if (o.type === 'end') slot.end = o;
      byId.set(o.id, slot);
    }
  }
  return [...byId.values()].filter((e) => e.start).sort((a, b) => String(a.start.at).localeCompare(String(b.start.at)));
}

const usedOf = (tank) => ({fiveHourUsed: isNum(tank?.fiveHourUsed) ? tank.fiveHourUsed : null, weekUsed: isNum(tank?.weekUsed) ? tank.weekUsed : null});
const beforeOf = (tanks) => ({claude: usedOf(tanks?.claude), gemini: usedOf(tanks?.gemini)});
const diff = (after, before) => (isNum(after) && isNum(before) ? round4(after - before) : null);
const deltaOf = (after, before) => ({fiveHourUsed: diff(after?.fiveHourUsed, before?.fiveHourUsed), weekUsed: diff(after?.weekUsed, before?.weekUsed)});

export function startDelegation({projectDir, role, task, implementer = null, engine = null, why = null, slip = null, tanks, tiers, now = new Date(), pc = os.hostname()}) {
  const pick = pickEngine({role, tanks, implementer, tiers, now});
  if (engine && !['claude', 'gemini'].includes(engine)) throw new Error('engine은 claude 또는 gemini여야 합니다');
  if (pick.wait && !engine) return {recorded: false, pick};
  const chosen = engine ?? pick.engine;
  const tier = role === 'research' ? null : tierOf(tiers, role, chosen);
  const entry = {
    type: 'start', id: makeId(now), at: iso(now), pc, role, task: task ?? null, slip, implementer,
    picked: pick.engine, engine: chosen,
    family: tier?.families?.[0] ?? null, effort: tier?.minEffort ?? null,
    override: chosen !== pick.engine, why: why ?? null,
    before: beforeOf(tanks),
  };
  appendLedger(projectDir, pc, [entry]);
  return {recorded: true, id: entry.id, pick, entry};
}

export function endDelegation({projectDir, id, tanks, result = 'ok', turns = null, now = new Date(), pc = os.hostname()}) {
  const found = loadLedger(projectDir).find((e) => e.id === id);
  if (!found) throw new Error(`맡긴 일 기록에 시작 줄이 없습니다: ${id}`);
  if (found.end) throw new Error(`이미 끝난 맡긴 일입니다: ${id}`);
  const engine = found.start.engine;
  const afterUsed = usedOf(tanks?.[engine]);
  const entry = {
    type: 'end', id, at: iso(now), pc,
    minutes: Number(((now.getTime() - Date.parse(found.start.at)) / 60000).toFixed(1)),
    result, turns,
    after: {[engine]: afterUsed},
    delta: deltaOf(afterUsed, found.start.before?.[engine]),
  };
  appendLedger(projectDir, pc, [entry]);
  return entry;
}

/** 시작·끝 두 줄을 한 번에 적는다(검사 띄우기처럼 끝난 뒤 함께 적을 때). */
export function recordDelegationRun({projectDir, role, task, implementer = null, engine, family = null, effort = null, picked, why = null, slip = null, before = null, after = null, minutes = null, turns = null, result = 'ok', session = null, now = new Date(), pc = os.hostname()}) {
  const id = makeId(now);
  const startAt = new Date(now.getTime() - (isNum(minutes) ? minutes * 60000 : 0));
  const beforeAll = beforeOf(before);
  const afterUsed = usedOf(after?.[engine]);
  const start = {
    type: 'start', id, at: startAt.toISOString(), pc, role, task: task ?? null, slip, implementer,
    picked: picked ?? null, engine, family, effort,
    override: picked !== undefined && picked !== engine, why, session,
    before: beforeAll,
  };
  const end = {
    type: 'end', id, at: iso(now), pc,
    minutes: isNum(minutes) ? Number(minutes.toFixed(1)) : 0,
    result, turns,
    after: {[engine]: afterUsed},
    delta: deltaOf(afterUsed, beforeAll[engine]),
  };
  appendLedger(projectDir, pc, [start, end]);
  return {id, start, end};
}

// ───────────────────────── 브리핑 한 줄(아무것도 띄우지 않고 저장소·기록만 읽는다) ─────────────────────────

function tankText(name, tank, rules) {
  if (!tank || tank.known !== true) return `${name} 모름`;
  const st = tankState(tank, rules);
  const parts = [];
  if (isNum(tank.weekUsed)) parts.push(`주간 ${pct(tank.weekUsed)}`);
  if (isNum(tank.fiveHourUsed)) parts.push(`5시간 ${pct(tank.fiveHourUsed)}`);
  if (!parts.length) return st.marks.length ? `${name} ${st.marks.join('·')}` : `${name} 모름`; // 비율 없이 한도만 걸린 값도 '모름'이 아니라 막힘으로(12/14 제미나이 검사 지적 2)
  return `${name} ${parts.join('·')} 씀${st.marks.length ? `(${st.marks.join('·')})` : ''}`;
}

export function splitBriefingLine({projectDir, now = new Date(), tiers, rules = SPLIT_RULES} = {}) {
  const cache = readTanksCache(projectDir);
  let ledger = [];
  try { ledger = loadLedger(projectDir); } catch { ledger = []; }
  if (!cache && !ledger.length) return '';
  const since = now.getTime() - rules.recentDays * 86400000;
  const recent = ledger.filter((e) => Date.parse(e.start.at) >= since);
  const count = (eng) => recent.filter((e) => e.start.engine === eng).length;
  const overrides = recent.filter((e) => e.start.override).length;
  const ledgerText = `최근 ${rules.recentDays}일 맡긴 일 ${recent.length}건${recent.length ? `(클로드 ${count('claude')}·제미나이 ${count('gemini')}${overrides ? `, 덮어쓰기 ${overrides}` : ''})` : ''}`;
  if (!cache) return `⚖️ 두 통 모름 · ${ledgerText}`;
  const readTimes = ['claude', 'gemini'].map((k) => cache[k]).filter((t) => t?.known === true && t.readAt).map((t) => Date.parse(t.readAt)).filter(Number.isFinite);
  const oldest = readTimes.length ? Math.min(...readTimes) : null;
  const head = oldest != null ? `⚖️ 두 통(${kstShort(oldest)} 읽음): ` : '⚖️ 두 통: ';
  let text = `${head}${tankText('클로드', cache.claude, rules)} · ${tankText('제미나이', cache.gemini, rules)}`;
  const anyKnown = cache.claude?.known === true || cache.gemini?.known === true;
  if (anyKnown) {
    let usable = tiers;
    if (!usable) {
      try { usable = loadTiers(projectDir); } catch {
        try { usable = loadTiers(REPO_DIR); } catch { usable = null; } // 시험용 임시 폴더엔 기준표가 없다
      }
    }
    try {
      const pick = pickEngine({role: 'implement', tanks: cache, tiers: usable, rules, now});
      const gapNote = pick.fiveHourGapPct != null ? `(5시간 차이 ${pick.fiveHourGapPct}%p라 덜 쓴 쪽)` : '';
      text += pick.wait
        ? ` → 둘 다 막힘${pick.resumeAt ? `, ${kstShort(pick.resumeAt)}까지 기다림` : ''}`
        : (usable ? ` → 새 구현은 ${ENGINE_LABEL[pick.engine]}${gapNote}` : '');
    } catch { /* 규칙 부분만 뺀다 */ }
  }
  text += ` · ${ledgerText}`;
  if (oldest != null && now.getTime() - oldest > rules.staleAfterMs) text += ' · 오래된 값 — npm run split -- status로 다시 읽기';
  return text;
}

// ───────────────────────── 명령 줄 ─────────────────────────

function parseFlags(argv) {
  const positional = [];
  const flags = {};
  for (const a of argv) {
    const m = /^--([^=]+)(?:=(.*))?$/.exec(a);
    if (m) flags[m[1]] = m[2] ?? true;
    else positional.push(a);
  }
  return {positional, flags};
}

function describePick(pick) {
  const model = pick.engine ? ` · 모델 ${pick.family ?? '부르는 쪽이 정함'} · 강도 ${pick.effort ?? '부르는 쪽이 정함'}${pick.label ? ` (${pick.label})` : ''}` : '';
  return `${pick.reason}${model}`;
}

function tankDetail(name, tank, rules) {
  if (!tank || tank.known !== true) return `${name}: 모름${tank?.error ? ` (${tank.error})` : ''}`;
  const st = tankState(tank, rules);
  const bits = [];
  bits.push(`주간 ${isNum(tank.weekUsed) ? pct(tank.weekUsed) : '모름'}${tank.weekResetsAt ? `(풀림 ${kstShort(tank.weekResetsAt)})` : ''}`);
  bits.push(`5시간 ${isNum(tank.fiveHourUsed) ? pct(tank.fiveHourUsed) : '모름'}${tank.fiveHourResetsAt ? `(풀림 ${kstShort(tank.fiveHourResetsAt)})` : ''}`);
  return `${name}: ${bits.join(' · ')} 씀${st.state === 'blocked' ? ` — 뺌: ${st.why}` : ''}`;
}

function deltaLine(engine, before, after, minutes) {
  const w = (v) => (isNum(v) ? pct(v) : '모름');
  const d = diff(after?.weekUsed, before?.weekUsed);
  const dText = d == null ? '변화 모름' : `${d >= 0 ? '+' : ''}${Math.round(d * 100)}%p${engine === 'claude' ? ', 메인 포함' : ''}`;
  return `${minutes}분 · ${ENGINE_LABEL[engine]} 주간 ${w(before?.weekUsed)}→${w(after?.weekUsed)}(${dText})`;
}

export async function runCli(argv, {projectDir = REPO_DIR, log = console.log, tanksImpl = readTanks} = {}) {
  const [cmd, ...rest] = argv;
  const {positional, flags} = parseFlags(rest);
  const tiers = (() => { try { return loadTiers(projectDir); } catch { return loadTiers(REPO_DIR); } })();
  const usage = () => {
    log('쓰는 법: node scripts/ai-split.mjs <명령>');
    log('  status [--fresh]                     두 통 남은 양과 지금 고르면 누구인지');
    log('  pick --role=implement|review|research [--implementer=claude|gemini]');
    log('  start --role=… --task="…" [--implementer=…] [--engine=claude|gemini --why="…"] [--slip=<길 안내>]');
    log('  end <id> [--result=ok|fail]          끝 줄을 쓰고 전후 남은 양 차이를 보여 줌');
    log('  list [--days=7]                      최근 맡긴 일');
    return 1;
  };
  try {
    if (cmd === 'status') {
      const tanks = await tanksImpl({projectDir, force: Boolean(flags.fresh)});
      log(`⚖️ 두 통 (${tanks.claude?.readAt ? `${kstShort(tanks.claude.readAt)} 읽음` : '읽은 때 모름'})`);
      log(tankDetail('클로드', tanks.claude, SPLIT_RULES));
      log(tankDetail('제미나이', tanks.gemini, SPLIT_RULES));
      log(tankDetail('안티그래비티 안 클로드·GPT(기록·표시만, 규칙엔 안 씀)', tanks.agyOther, SPLIT_RULES));
      log('지금 고르면:');
      log(`  ${describePick(pickEngine({role: 'implement', tanks, tiers}))}`);
      log(`  ${describePick(pickEngine({role: 'research', tanks, tiers}))}`);
      log(`  ${describePick(pickEngine({role: 'review', tanks, implementer: 'claude', tiers}))} (구현자 클로드일 때)`);
      log(`  ${describePick(pickEngine({role: 'review', tanks, implementer: 'gemini', tiers}))} (구현자 제미나이일 때)`);
      return 0;
    }
    if (cmd === 'pick') {
      const tanks = await tanksImpl({projectDir});
      const pick = pickEngine({role: flags.role, tanks, implementer: flags.implementer ?? null, tiers});
      log(describePick(pick));
      return pick.wait ? 1 : 0;
    }
    if (cmd === 'start') {
      if (flags.engine && !flags.why) { log('--engine으로 규칙을 덮어쓸 때는 --why="이유"가 있어야 합니다'); return 1; }
      const tanks = await tanksImpl({projectDir});
      const r = startDelegation({
        projectDir, role: flags.role, task: typeof flags.task === 'string' ? flags.task : null,
        implementer: flags.implementer ?? null, engine: flags.engine ?? null, why: typeof flags.why === 'string' ? flags.why : null,
        slip: typeof flags.slip === 'string' ? flags.slip : null, tanks, tiers,
      });
      if (!r.recorded) { log(`기록하지 않았습니다 — ${r.pick.reason}`); return 1; }
      log(`기록 id: ${r.id}`);
      log(`고른 엔진: ${ENGINE_LABEL[r.entry.engine]}${r.entry.override ? ` (규칙은 ${r.pick.engine ? ENGINE_LABEL[r.pick.engine] : '기다림'} — 메인이 덮어씀: ${r.entry.why})` : ''}`);
      log(`이유: ${r.pick.reason}`);
      return 0;
    }
    if (cmd === 'end') {
      const id = positional[0];
      if (!id) return usage();
      const tanks = await tanksImpl({projectDir, force: true});
      const entry = endDelegation({projectDir, id, tanks, result: flags.result === 'fail' ? 'fail' : 'ok'});
      const start = loadLedger(projectDir).find((e) => e.id === id)?.start;
      const engine = start?.engine;
      log(deltaLine(engine, start?.before?.[engine], entry.after?.[engine], entry.minutes));
      return 0;
    }
    if (cmd === 'list') {
      const days = Number(flags.days ?? SPLIT_RULES.recentDays);
      const since = Date.now() - days * 86400000;
      const rows = loadLedger(projectDir).filter((e) => Date.parse(e.start.at) >= since);
      if (!rows.length) log(`최근 ${days}일 맡긴 일 0건`);
      for (const e of rows) {
        const s = e.start;
        const who = `${ENGINE_LABEL[s.engine] ?? s.engine}${s.override ? `(규칙은 ${ENGINE_LABEL[s.picked] ?? '기다림'}, 덮어씀)` : ''}`;
        const end = e.end ? `${e.end.minutes}분 · ${e.end.result}` : '진행 중';
        log(`${kstShort(s.at)} · ${e.id} · ${ROLE_LABEL[s.role] ?? s.role} · ${who} · ${end} · ${s.task ?? ''}`);
      }
      return 0;
    }
    return usage();
  } catch (e) {
    log(`오류: ${e?.message ?? e}`);
    return 1;
  }
}

if (process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])) {
  runCli(process.argv.slice(2)).then((c) => { process.exitCode = c; }, (e) => { console.error(e?.message ?? e); process.exitCode = 1; });
}
