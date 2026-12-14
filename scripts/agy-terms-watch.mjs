// 제미나이 명령줄(agy -p) 화면 없이 띄우기 허용 문장이 공식 FAQ에 남아 있는지 확인·기록한다(2026-12-14 묶음 2-4).
// 이 문장이 사라지면 계정 정지 위험이 있으므로 검사·구현 띄우기를 멈추고 붙여 넣기로 돌아간다.
import {existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const REPO_DIR = dirname(dirname(fileURLToPath(import.meta.url)));

export const TERMS_URL = 'https://antigravity.google/docs/faq.md';
export const TERMS_PHRASES = Object.freeze([
  'running the unmodified Antigravity CLI in headless mode',
  'calling it as a tool or subagent from another harness',
  'is permitted under our Terms of Service',
]);
export const TERMS_STATE_REL = 'output/ai-split/terms-watch.json';
export const TERMS_FRESH_HOURS = 26;
export const TERMS_GRACE_DAYS = 7;

const FAQ_MIN_CHARS = 2000;
const ERROR_MSG_MAX = 80;
const HOUR_MS = 3600 * 1000;
const DAY_MS = 24 * HOUR_MS;

export function normalizeTermsText(text) {
  return String(text ?? '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/`/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function checkTermsText(text) {
  const raw = String(text ?? '');
  if (raw.length < FAQ_MIN_CHARS || !/antigravity/i.test(raw)) {
    return {ok: null, missing: [], reason: 'FAQ 글이 아님(못 읽음)'};
  }
  const paragraphs = raw.split(/\r?\n\s*\r?\n/);
  const targets = TERMS_PHRASES.map((phrase) => ({raw: phrase, norm: normalizeTermsText(phrase)}));
  let bestMissing = null;
  for (const para of paragraphs) {
    const normPara = normalizeTermsText(para);
    const missing = targets.filter((t) => !normPara.includes(t.norm)).map((t) => t.raw);
    if (missing.length === 0) return {ok: true, missing: []};
    if (bestMissing === null || missing.length < bestMissing.length) bestMissing = missing;
  }
  return {ok: false, missing: bestMissing ?? [...TERMS_PHRASES]};
}

export function readTermsState(projectDir = REPO_DIR) {
  try {
    const statePath = join(projectDir, TERMS_STATE_REL);
    if (!existsSync(statePath)) return null;
    const parsed = JSON.parse(readFileSync(statePath, 'utf8'));
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function checkTerms({
  projectDir = REPO_DIR,
  fetchImpl = globalThis.fetch,
  now = new Date(),
  timeoutMs = 20000,
} = {}) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const checkedAt = nowDate.toISOString();
  const prev = projectDir ? readTermsState(projectDir) : null;
  const prevLastOkAt = typeof prev?.lastOkAt === 'string' && prev.lastOkAt ? prev.lastOkAt : null;

  let ok = null;
  let missing = [];
  let reason = null;
  try {
    const res = await fetchImpl(TERMS_URL, {
      headers: {'User-Agent': 'Mozilla/5.0'},
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res?.ok) {
      ok = null;
      reason = `HTTP ${res?.status ?? '오류'}`;
    } else {
      const body = await res.text();
      const checked = checkTermsText(body);
      ok = checked.ok;
      missing = checked.missing ?? [];
      reason = checked.reason ?? null;
    }
  } catch (e) {
    ok = null;
    reason = `못 읽음: ${String(e?.message ?? e ?? '').replace(/\s+/g, ' ').trim().slice(0, ERROR_MSG_MAX)}`;
  }

  const lastOkAt = ok === true ? checkedAt : prevLastOkAt;
  const state = {
    url: TERMS_URL,
    checkedAt,
    ok,
    missing,
    reason,
    lastOkAt,
  };

  if (projectDir) {
    try {
      const statePath = join(projectDir, TERMS_STATE_REL);
      mkdirSync(dirname(statePath), {recursive: true});
      writeFileSync(statePath, `${JSON.stringify(state, null, 2)}\n`, 'utf8');
    } catch { /* 저장 실패는 무시 */ }
  }
  return state;
}

export async function ensureTermsOk({
  projectDir = REPO_DIR,
  fetchImpl = globalThis.fetch,
  now = new Date(),
} = {}) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const nowMs = nowDate.getTime();
  let state = readTermsState(projectDir);
  const checkedMs = state?.checkedAt ? Date.parse(state.checkedAt) : NaN;
  const isFresh = Boolean(state && Number.isFinite(checkedMs) && (nowMs - checkedMs) <= TERMS_FRESH_HOURS * HOUR_MS);

  if (!isFresh) {
    state = await checkTerms({projectDir, fetchImpl, now: nowDate});
  }

  if (state.ok === true) {
    return {ok: true, reason: null, state};
  }
  if (state.ok === false) {
    const missingText = (Array.isArray(state.missing) ? state.missing : []).join(' / ');
    return {
      ok: false,
      reason: `공식 안내에서 허용 문장이 사라졌습니다: ${missingText} — 대표님 확인 전까지 제미나이를 띄우지 않습니다(붙여 넣기로 대신)`,
      state,
    };
  }
  const lastOkMs = state?.lastOkAt ? Date.parse(state.lastOkAt) : NaN;
  if (Number.isFinite(lastOkMs) && (nowMs - lastOkMs) <= TERMS_GRACE_DAYS * DAY_MS) {
    return {ok: true, reason: state?.reason ?? null, state};
  }
  return {
    ok: false,
    reason: `공식 안내를 7일 넘게 못 읽었습니다(마지막 확인 ${state?.lastOkAt || '없음'})`,
    state,
  };
}

function formatStateLine(state) {
  const status = state?.ok === true
    ? '있음'
    : state?.ok === false
      ? `사라짐(${(state.missing || []).join(' / ')})`
      : `못 읽음(${state?.reason || '저장 상태 없음'})`;
  return `제미나이 띄우기 약관 문장: ${status} · 확인 시각 ${state?.checkedAt || '없음'} · 마지막 확인 ${state?.lastOkAt || '없음'}`;
}

if (process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])) {
  const run = async () => {
    const state = process.argv.includes('--check')
      ? await checkTerms({projectDir: REPO_DIR})
      : readTermsState(REPO_DIR);
    console.log(formatStateLine(state));
    process.exitCode = state?.ok === false ? 1 : 0;
  };
  run().catch((e) => { console.error(e?.message ?? e); process.exitCode = 0; });
}
