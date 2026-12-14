#!/usr/bin/env node
// 하던 일 쪽지 (2026-12-11 논의 2026-12-11-plan-ai-parity-takeover 묶음 5, 길 안내 2026-12-11-par-5-takeover).
// 한쪽 AI가 사용 한도·오류로 멈추면 다른 AI가 대표님 설명 없이 이어받도록, 하던 일을 쪽지 한 장(knowledge/handoff/work-notes/)에 남긴다.
//  - 5-1 멈춘 순간: 클로드 StopFailure 훅(--stop-failure) · 제미나이 Stop 훅(--stop --agy)이 쪽지를 쓴다.
//  - 5-2 시작할 때: 새 대화 시작 훅이 상대 AI의 이 프로젝트 최신 대화 기록 끝을 읽고, 오류로 끝났거나 답 없이 오래 멈췄으면 쪽지를 쓴다(scanStart).
//  - 안내판(model-gate.mjs)이 열린 쪽지를 보여 주고, `npm run note -- done <이름> --evidence="..."`로 닫는다.
// 훅으로 불릴 때는 오류가 나도 조용히 끝나고(클로드 출력 없음 · 제미나이 {}), 5초 안에 돌아온다(올리기는 떨어진 자식 프로세스가 한다).
import {execFileSync, spawn} from 'node:child_process';
import {closeSync, existsSync, fstatSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, statSync, writeFileSync} from 'node:fs';
import {homedir, hostname} from 'node:os';
import {basename, dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {kstDayTime, safePcName} from './handoff-auto.mjs';
import {geminiTranscriptPath, readTail} from './model-stamp.mjs';
import {REPORT_IGNORE_PREFIXES, readStdinText} from './report-check.mjs';
import {listSlips} from './route-slip.mjs';
import {loadWorkMemos} from './work-memo.mjs';
import {WORKFLOW_MAP_OUTPUT_PATHS} from './workflow-map-outputs.mjs';

const SELF_PATH = fileURLToPath(import.meta.url);
const REPO_DIR = dirname(dirname(SELF_PATH));

export const NOTE_DIR = 'knowledge/handoff/work-notes';
export const IDLE_MIN = 15; // allow-literal: 답 없이 이만큼(분) 멈춰 있으면 하다 멈춘 것으로 본다
export const RECENT_HOURS = 24; // allow-literal: 상대 AI 대화가 이 시간(시간) 안일 때만 쪽지를 쓴다
export const WINDOW_GRACE_SEC = 60; // allow-literal: 상대 AI 기록이 멈춘 뒤 이만큼(초) 안에 바뀐 파일까지만 그 대화 몫으로 본다
// 대표님 답을 기다리는 도구(질문 창·계획 승인)로 끝난 대화는 하다 멈춘 것이 아니다
// (2026-12-14 넘겨받기 훈련: 질문 창을 띄우고 기다리던 제미나이 대화가 23분 뒤 '하다 멈춘 일' 쪽지로 잡힘).
export const WAITING_FOR_USER_TOOLS = Object.freeze(['AskUserQuestion', 'ExitPlanMode', 'ask_question', 'exit_plan_mode']);
const waitsForUser = (names) => names.length > 0 && names.every((n) => WAITING_FOR_USER_TOOLS.includes(n));
export const NOTE_QUOTE_MAX = 400; // allow-literal: 쪽지에 옮기는 대화 글 길이 상한(자)

const LIST_MAX = 12; // allow-literal: 쪽지 목록 한 칸 최대 줄 수
const SLIP_LIST_MAX = 6; // allow-literal: 기다리는 길 안내 최대 줄 수
// 대화 기록은 끝 512KB만 읽는다. 마지막 대표님 요청이 그 안에 없을 때만(긴 도구 출력이 길게 이어진 대화) 4MB, 32MB 순으로 넓힌다.
const CONV_TAIL_WINDOWS = [512 * 1024, 4 * 1024 * 1024, 32 * 1024 * 1024]; // allow-literal: 끝에서부터 읽을 크기 단계(바이트)
const CONV_HEAD_BYTES = 64 * 1024; // allow-literal: 첫 시각을 찾을 앞부분 크기
const GEMINI_SCAN_COUNT = 15; // allow-literal: 상대 제미나이 대화를 찾을 때 최신 몇 개까지 볼지
const GEMINI_HEAD_BYTES = 1024 * 1024; // allow-literal: 프로젝트 경로를 찾을 앞부분 크기
const GEMINI_TAIL_BYTES = 256 * 1024; // allow-literal: 프로젝트 경로를 찾을 끝부분 크기
const HOOK_GIT_TIMEOUT_MS = 1500; // allow-literal: 훅 안 git 한 번의 상한
const HOOK_BUDGET_MS = 3500; // allow-literal: 훅 안 git을 더 부르지 않는 경계(5초 안에 돌아오기 위해)
const GIT_MAX_BUFFER = 8 * 1024 * 1024; // allow-literal: git 출력 상한

const GEMINI_STOP_REASONS = new Set(['MAX_TOKEN_BUDGET_EXCEEDED', 'ERROR', 'MAX_INVOCATIONS', 'MAX_FORCED_INVOCATIONS']);
const GEMINI_TYPES = new Set(['PLANNER_RESPONSE', 'GENERIC', 'USER_INPUT', 'ERROR_MESSAGE', 'SYSTEM_MESSAGE', 'EPHEMERAL_MESSAGE', 'CHECKPOINT']);
const GEMINI_SKIP_TYPES = new Set(['SYSTEM_MESSAGE', 'EPHEMERAL_MESSAGE', 'CHECKPOINT']);
const AI_KO = {claude: '클로드', gemini: '제미나이'};
const SLIP_STATUS_KO = {design: '설계 중', ready: '구현 기다림', implemented: '검사 기다림', reviewed: '마감 기다림'};

const isBlank = (v) => typeof v !== 'string' || v.trim() === '';
const toDate = (at) => {
  const d = at instanceof Date ? at : new Date(at ?? Date.now());
  return Number.isNaN(d.getTime()) ? new Date() : d;
};
const kstStamp = (at) => {
  const {day, time} = kstDayTime(toDate(at));
  return `${day} ${time}`;
};

// ───────── 대화 글을 쪽지에 옮기기 ─────────

const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.]+/g;
const KEY_RE = /AIza[0-9A-Za-z_-]{20,}|sk-[A-Za-z0-9_-]{20,}/g;

/**
 * 대화 글 한 덩어리를 쪽지에 안전하게 옮긴다: 줄바꿈 → ` / `, 백틱 → `'`, `](` → `] (`, 이메일·키 → `[가림]`,
 * max자에서 자르고(잘렸으면 `…`) 백틱으로 감싼다. 빈 글이면 `(없음)`.
 */
export function quoteForNote(text, max = NOTE_QUOTE_MAX) {
  if (String(text ?? '').trim() === '') return '(없음)';
  let t = String(text ?? '')
    .replace(EMAIL_RE, '[가림]')
    .replace(KEY_RE, '[가림]')
    .replace(/\s*[\r\n]+\s*/g, ' / ')
    .replace(/[ \t]+/g, ' ')
    .replace(/`/g, "'")
    .replace(/\]\(/g, '] (')
    .trim();
  if (!t) return '(없음)';
  const chars = Array.from(t);
  if (chars.length > max) t = `${chars.slice(0, max).join('')}…`;
  return `\`${t}\``;
}

const stripFence = (s) => String(s ?? '').replace(/`/g, "'").replace(/\]\(/g, '] (');
const oneLine = (s) => String(s ?? '').replace(/\s*[\r\n]+\s*/g, ' ').trim();

// ───────── 목록 줄이기 ─────────

function capList(list, n = LIST_MAX) {
  const arr = Array.isArray(list) ? list : [];
  return arr.length <= n ? arr : [...arr.slice(0, n), `외 ${arr.length - n}개`];
}

const OVERFLOW_RE = /^외 (\d+)개$/;
function countOf(list) {
  let n = 0;
  for (const item of Array.isArray(list) ? list : []) {
    const m = OVERFLOW_RE.exec(String(item));
    n += m ? Number(m[1]) : 1;
  }
  return n;
}
function backtickList(list) {
  return (Array.isArray(list) ? list : []).map((p) => (OVERFLOW_RE.test(String(p)) ? String(p) : `\`${stripFence(p)}\``)).join(', ');
}

// ───────── 쪽지 만들기·읽기 ─────────

export function buildNote({
  ai, model, pc, at, reason, reasonDetail, session, transcriptPath, lastRequest, lastAnswer,
  changedFiles = [], unsaved = [], unpushed = [], timers = [], slips = [], source = 'stop-hook',
} = {}) {
  const aiKo = AI_KO[ai] ?? '모름';
  const pcName = safePcName(pc);
  const modelText = isBlank(model) ? '모름' : oneLine(model).replace(/\s*·\s*/g, ' ');
  // 올리지 않은 커밋은 쪽지를 올릴 때(pushOwnerWrites가 앞선 커밋까지 푸시) 함께 올라가므로, "이 PC에서"는 저장 안 한 파일로만 정한다(검사 지적 1).
  const stayOnPc = countOf(unsaved) > 0;
  const lines = [];
  lines.push(`# 하던 일 쪽지 · ${aiKo} ${modelText} · ${pcName} · ${kstStamp(at)}`);
  lines.push('- 상태: 열림');
  lines.push(`- 멈춘 까닭: ${oneLine(reason) || '모름'} — ${quoteForNote(reasonDetail)}`);
  lines.push(`- 대화: ${oneLine(session) || '(번호 모름)'} · 기록 \`${stripFence(oneLine(transcriptPath)) || '(경로 모름)'}\` (다른 PC에서는 구글 드라이브 ihm-easy-english-sync/chats/INDEX-${pcName}.md에서 이 대화 번호)`);
  lines.push(`- 이어 갈 곳: ${stayOnPc ? `이 PC(${pcName})에서 — 저장·올리지 않은 변경이 이 PC에만 있다` : '어느 PC에서나'}`);
  lines.push(`- 만든 길: ${source === 'start-scan' ? 'start-scan' : 'stop-hook'}`);
  lines.push('');
  lines.push('## 대표님 마지막 요청');
  lines.push(quoteForNote(lastRequest));
  lines.push('');
  lines.push('## 마지막 답(앞부분)');
  lines.push(quoteForNote(lastAnswer));
  lines.push('');
  lines.push('## 이번 대화에서 바꾼 파일');
  if (Array.isArray(changedFiles) && changedFiles.length) {
    for (const f of changedFiles) lines.push(OVERFLOW_RE.test(String(f)) ? `- ${f}` : `- \`${stripFence(f)}\``);
  } else {
    lines.push('- (없음)');
  }
  lines.push('');
  lines.push('## 아직 안 올린 것');
  lines.push(`- 저장 안 한 파일(이 대화 동안 바뀜) ${countOf(unsaved)}개${countOf(unsaved) ? `: ${backtickList(unsaved)}` : ''}`);
  const unpushedItems = (Array.isArray(unpushed) ? unpushed : []).map((u) => (OVERFLOW_RE.test(String(u)) ? String(u) : quoteForNote(u, 120)));
  lines.push(`- 올리지 않은 커밋 ${countOf(unpushed)}개${unpushedItems.length ? `: ${unpushedItems.join(', ')} (쪽지를 올릴 때 함께 올라감)` : ''}`);
  lines.push('');
  lines.push('## 켜 둔 시간 기록 · 기다리는 길 안내');
  const waits = [...(Array.isArray(timers) ? timers : []), ...(Array.isArray(slips) ? slips : [])];
  if (waits.length) for (const w of waits) lines.push(`- ${w}`);
  else lines.push('- (없음)');
  lines.push('');
  lines.push('## 넘겨받는 AI가 할 일');
  lines.push('1. 이 쪽지와 원래 대화 끝부분을 읽는다(길 안내가 있으면 그 길 안내도).');
  lines.push('2. 바꾼 파일을 시험으로 확인한 뒤 이어서 한다. "이 PC에서"라고 적혀 있으면 다른 PC에서 잇지 않는다.');
  lines.push('3. 끝나면 `npm run note -- done <쪽지 이름> --evidence="무엇을 확인·이어서 했는지"`로 닫는다.');
  return `${lines.join('\n')}\n`;
}

/** 쪽지 파일 이름. exists(이름)가 참이면 `-2`, `-3`… 을 붙인다. */
export function noteFileName({at, pc, ai, exists = () => false} = {}) {
  const {day, time} = kstDayTime(toDate(at));
  const base = `${day}-${time.replace(':', '')}-${safePcName(pc)}-${ai === 'gemini' ? 'gemini' : 'claude'}`;
  let name = `${base}.md`;
  for (let n = 2; exists(name); n += 1) name = `${base}-${n}.md`;
  return name;
}

export function parseNote(text) {
  const lines = String(text ?? '').split(/\r?\n/);
  const title = lines[0] ?? '';
  const parts = title.split(' · ');
  const aiLabel = (parts[1] ?? '').trim();
  const ai = aiLabel.startsWith('클로드') ? 'claude' : aiLabel.startsWith('제미나이') ? 'gemini' : null;
  const field = (label) => {
    const prefix = `- ${label}: `;
    const line = lines.find((l) => l.startsWith(prefix));
    return line ? line.slice(prefix.length) : null;
  };
  const statusLine = field('상태');
  const reasonRaw = field('멈춘 까닭');
  const sessionRaw = field('대화');
  const where = field('이어 갈 곳');
  return {
    status: statusLine && statusLine.trim().startsWith('닫힘') ? '닫힘' : '열림',
    statusLine: statusLine ?? '',
    ai,
    pc: parts.length >= 4 ? parts[parts.length - 2].trim() : null,
    at: parts.length >= 4 ? parts[parts.length - 1].trim() : null,
    reason: reasonRaw === null ? null : reasonRaw.split(' — ')[0].trim(),
    session: sessionRaw === null ? null : sessionRaw.split(' · ')[0].trim(),
    mustStayOnPc: Boolean(where && where.startsWith('이 PC(')),
    title,
  };
}

const noteDirOf = (projectDir) => join(projectDir, NOTE_DIR);

export function listNotes(projectDir) {
  const dir = noteDirOf(projectDir);
  if (!existsSync(dir)) return [];
  const out = [];
  for (const name of readdirSync(dir).sort()) {
    if (!name.endsWith('.md')) continue;
    try {
      out.push({name, rel: `${NOTE_DIR}/${name}`, ...parseNote(readFileSync(join(dir, name), 'utf8'))});
    } catch { /* 못 읽는 파일은 건너뛴다 */ }
  }
  return out;
}

export const openNotes = (projectDir) => listNotes(projectDir).filter((n) => n.status === '열림');

function findNoteBySession(projectDir, session) {
  if (isBlank(session)) return null;
  return listNotes(projectDir).find((n) => n.session === session) ?? null;
}

/** 쪽지를 쓴다. 같은 대화 번호의 쪽지(열림이든 닫힘이든)가 이미 있으면 새로 쓰지 않는다. */
export function writeNote(projectDir, fields = {}) {
  const dup = findNoteBySession(projectDir, fields.session);
  if (dup) return {rel: dup.rel, skipped: 'same-session'};
  const full = {
    ...fields,
    timers: fields.timers ?? collectTimers(projectDir),
    slips: fields.slips ?? collectSlips(projectDir),
  };
  const dir = noteDirOf(projectDir);
  mkdirSync(dir, {recursive: true});
  const text = buildNote(full);
  for (let attempt = 0; attempt < 20; attempt += 1) { // allow-literal: 같은 이름이 겹칠 때 다시 시도하는 횟수
    const name = noteFileName({at: full.at, pc: full.pc, ai: full.ai, exists: (n) => existsSync(join(dir, n))});
    try {
      writeFileSync(join(dir, name), text, {encoding: 'utf8', flag: 'wx'});
      return {rel: `${NOTE_DIR}/${name}`};
    } catch (err) {
      if (err?.code !== 'EEXIST') throw err;
    }
  }
  throw new Error('쪽지 이름을 정하지 못했습니다');
}

function resolveNotePath(projectDir, idOrRel) {
  const base = basename(String(idOrRel ?? '').replace(/\\/g, '/'));
  if (!base) throw new Error('쪽지 이름을 적어 주세요');
  const name = base.endsWith('.md') ? base : `${base}.md`;
  const path = join(noteDirOf(projectDir), name);
  if (!existsSync(path)) throw new Error(`쪽지를 찾지 못했습니다: ${name}`);
  return {name, path, rel: `${NOTE_DIR}/${name}`};
}

/** 머리 `- 상태: 열림`을 `- 상태: 닫힘 · <한국 시각> · <근거>`로. 근거가 8자 미만이면 던진다(메모장 done과 같은 뜻). */
export function closeNote(projectDir, idOrRel, evidence, {now = new Date()} = {}) {
  const ev = String(evidence ?? '').trim();
  if (ev.length < 8) throw new Error('근거를 8자 이상 적어 주세요(--evidence="무엇을 확인·이어서 했는지")');
  const {path, rel} = resolveNotePath(projectDir, idOrRel);
  const text = readFileSync(path, 'utf8');
  if (!/^- 상태: 열림[ \t]*$/m.test(text)) throw new Error(`이미 닫힌 쪽지입니다: ${rel}`);
  writeFileSync(path, text.replace(/^- 상태: 열림[ \t]*$/m, `- 상태: 닫힘 · ${kstStamp(now)} · ${quoteForNote(ev)}`), 'utf8');
  return {rel};
}

/** 그 대화 번호의 열린 쪽지를 `같은 대화가 다시 이어짐`으로 닫고, 닫은 rel 목록을 돌려준다. */
export function closeResumed(projectDir, session, {now = new Date()} = {}) {
  if (isBlank(session)) return [];
  const closed = [];
  for (const n of openNotes(projectDir)) {
    if (n.session !== session) continue;
    try {
      closed.push(closeNote(projectDir, n.name, '같은 대화가 다시 이어짐', {now}).rel);
    } catch { /* 닫지 못한 쪽지는 열린 채로 둔다 */ }
  }
  return closed;
}

function collectTimers(projectDir) {
  try {
    const log = loadWorkMemos(projectDir).timeLog;
    return (Array.isArray(log) ? log : []).filter((t) => t && !t.endedAt).map((t) => `${t.id}: ${quoteForNote(t.task, 120)}`);
  } catch {
    return [];
  }
}

function collectSlips(projectDir) {
  try {
    const waiting = listSlips(projectDir).filter((s) => s.status !== 'closed');
    return capList(waiting.map((s) => `${s.name}: ${SLIP_STATUS_KO[s.status] ?? s.status}`), SLIP_LIST_MAX);
  } catch {
    return [];
  }
}

// ───────── git: 이번 대화에서 바뀐 것 ─────────

export function quickGit(cwd, {deadline = null} = {}) {
  return (args) => {
    if (deadline !== null && Date.now() > deadline) throw new Error('훅 시간 예산을 넘어 git을 더 부르지 않음');
    return execFileSync('git', args, {cwd, encoding: 'utf8', timeout: HOOK_GIT_TIMEOUT_MS, maxBuffer: GIT_MAX_BUFFER, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true});
  };
}

// 쪽지에서 빼는 것: 보고 틀 검사가 빼는 자동 산출물 + 쪽지 폴더 + 훅이 늘 고쳐 쓰는 PC 활동 기록 + 어느 PC에서나 다시 만드는 지도 산출물
// (2026-12-11 묶음 5 검사 지적 1: 이 PC에 늘 남는 활동 기록·지도 산출물이 '이 PC에만 있는 변경'으로 잡혀 쪽지가 늘 "이 PC에서"가 됐다).
const NOTE_EXTRA_IGNORE_PREFIXES = ['knowledge/activity/'];
const isIgnoredForNote = (path) => REPORT_IGNORE_PREFIXES.some((p) => path.startsWith(p))
  || NOTE_EXTRA_IGNORE_PREFIXES.some((p) => path.startsWith(p))
  || WORKFLOW_MAP_OUTPUT_PATHS.includes(path)
  || path.startsWith(`${NOTE_DIR}/`);

/** since(~until) 사이 '서명(Co-Authored-By)이 붙은 내 커밋'의 짧은 번호들(받기·서명 없는 자동 커밋은 뺀다). */
function aiCommitHashesSince(git, sinceIso, untilIso = null) {
  const out = String(git(['log', '-g', `--since=${sinceIso}`, ...(untilIso ? [`--until=${untilIso}`] : []), '--format=%H%x00%gs%x00%B%x01', 'HEAD']));
  const hashes = [];
  for (const item of out.split('\x01')) {
    const trimmed = item.replace(/^\s+/, '');
    if (!trimmed) continue;
    const [hash, subject, ...rest] = trimmed.split('\0');
    if (hash && subject?.startsWith('commit') && /^Co-Authored-By:/mi.test(rest.join('\0')) && !hashes.includes(hash)) hashes.push(hash);
  }
  return hashes;
}

/**
 * 이번 대화 구간의 바뀐 파일·저장 안 한 파일·올리지 않은 커밋.
 * unsaved = 저장소 상태에서 안 올린 파일 중 구간 안에 고친 것, changedFiles = 그것 + 그 사이 내 커밋의 파일.
 * 구간은 sinceMs(대화 첫 줄)부터 untilMs(대화가 멈춘 때, 없으면 지금)까지다. 시작 훅이 나중에 읽을 때 끝을 안 두면
 * 멈춘 뒤 다른 AI·훅이 고친 파일까지 그 대화 몫으로 적혀 쪽지가 "이 PC에서"가 됐다(2026-12-14 넘겨받기 훈련).
 */
export function changedInWindow({projectDir, git = quickGit(projectDir), sinceMs, untilMs}) {
  const since = Number.isFinite(sinceMs) ? sinceMs : Date.now() - RECENT_HOURS * 3600 * 1000;
  const until = Number.isFinite(untilMs) ? untilMs : Infinity;
  const unsaved = [];
  const changed = [];
  try {
    const parts = String(git(['-c', 'core.quotepath=false', 'status', '--porcelain=v1', '-z', '--untracked-files=all'])).split('\0');
    for (let i = 0; i < parts.length; i += 1) {
      const entry = parts[i];
      if (!entry || entry.length < 4) continue;
      const xy = entry.slice(0, 2);
      const path = entry.slice(3);
      if (xy.includes('R') || xy.includes('C')) i += 1; // 이름 바뀜·복사는 다음 항목이 옛 경로
      if (isIgnoredForNote(path)) continue;
      // 저장 안 한 파일은 그 대화 구간(since 뒤)에 바뀐 것만 센다(검사 지적 1: 대화 전부터 남아 있던 영상 작업 찌꺼기·.env.example 같은
      // 무관한 변경 109개가 늘 잡혀 쪽지가 늘 "이 PC에서"가 됐다). 지운 파일은 언제 지웠는지 몰라 세지 않는다.
      try {
        const mtimeMs = statSync(join(projectDir, path)).mtimeMs;
        if (mtimeMs >= since && mtimeMs <= until) {
          unsaved.push(path);
          changed.push(path);
        }
      } catch { /* 지운 파일 */ }
    }
  } catch { /* git이 안 되면 빈 목록 */ }
  try {
    for (const hash of aiCommitHashesSince(git, new Date(since).toISOString(), Number.isFinite(until) ? new Date(until).toISOString() : null).slice(0, 10)) { // allow-literal: 파일을 읽을 커밋 최대 개수
      const files = String(git(['show', '--name-only', '--no-renames', '--format=', hash])).split(/\r?\n/).map((f) => f.trim()).filter(Boolean);
      for (const f of files) if (!isIgnoredForNote(f) && !changed.includes(f)) changed.push(f);
    }
  } catch { /* 커밋 기록을 못 읽으면 고친 파일만 */ }
  let unpushed = [];
  try {
    unpushed = String(git(['log', '@{u}..HEAD', '--format=%h %s'])).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  } catch { /* 원격이 없으면 빈 목록 */ }
  return {changedFiles: capList(changed), unsaved: capList(unsaved), unpushed: capList(unpushed)};
}

// ───────── 대화 기록 읽기 ─────────

function parseLines(text) {
  const out = [];
  for (const line of String(text).split(/\r?\n/)) {
    const t = line.trim();
    if (!t) continue;
    try {
      const v = JSON.parse(t);
      if (v && typeof v === 'object') out.push(v);
    } catch { /* 깨진 줄·잘린 줄은 건너뛴다 */ }
  }
  return out;
}

function readHeadText(path, bytes) {
  const fd = openSync(path, 'r');
  try {
    const size = fstatSync(fd).size;
    const len = Math.min(size, bytes);
    const buf = Buffer.alloc(len);
    readSync(fd, buf, 0, len, 0);
    return buf.toString('utf8');
  } finally {
    closeSync(fd);
  }
}

const REMINDER_RE = /<system-reminder>[\s\S]*?<\/system-reminder>/g;
const INTERRUPT_RE = /^\[Request interrupted by user/;

// 클로드: 진짜 대표님 요청 글. tool_result·isMeta·압축 요약·시스템 알림뿐인 글은 null.
function claudeRequestText(entry) {
  if (entry?.type !== 'user' || entry.isMeta || entry.isCompactSummary) return null;
  const c = entry.message?.content;
  let text;
  if (typeof c === 'string') text = c;
  else if (Array.isArray(c)) {
    if (c.some((b) => b?.type === 'tool_result')) return null;
    text = c.filter((b) => b?.type === 'text' && typeof b.text === 'string').map((b) => b.text).join('\n');
  } else return null;
  text = text.replace(REMINDER_RE, '').trim();
  if (!text || /^<(?:command-|local-command|task-notification)/.test(text)) return null;
  return text;
}

const claudeBlocks = (entry) => (Array.isArray(entry?.message?.content) ? entry.message.content : []);
const claudeAnswerText = (entry) => {
  const c = entry?.message?.content;
  if (typeof c === 'string') return c.trim();
  return claudeBlocks(entry).filter((b) => b?.type === 'text' && typeof b.text === 'string').map((b) => b.text).join('\n').trim();
};

function analyzeClaude(entries) {
  const seq = entries.filter((e) => e?.type === 'user' || e?.type === 'assistant');
  if (!seq.length) return null;
  let endState = 'unknown';
  let errorText = null;
  let errorCode = null;
  for (let i = seq.length - 1; i >= 0; i -= 1) {
    const e = seq[i];
    if (e.type === 'assistant') {
      if (e.isApiErrorMessage === true) {
        endState = 'error';
        errorText = claudeAnswerText(e) || null;
        errorCode = typeof e.error === 'string' ? e.error : null;
      } else if (claudeBlocks(e).some((b) => b?.type === 'tool_use')) {
        const names = claudeBlocks(e).filter((b) => b?.type === 'tool_use').map((b) => b?.name);
        endState = waitsForUser(names) ? 'final' : 'interrupted'; // 질문 창만 띄우고 답을 기다리는 중이면 멈춘 것이 아니다
      } else endState = claudeAnswerText(e) ? 'final' : 'interrupted';
      break;
    }
    const c = e.message?.content;
    if (Array.isArray(c) && c.some((b) => b?.type === 'tool_result')) { endState = 'interrupted'; break; }
    const req = claudeRequestText(e);
    if (req === null) continue; // 시스템 알림뿐인 줄은 건너뛴다
    endState = INTERRUPT_RE.test(req) ? 'final' : 'interrupted'; // 대표님이 직접 멈춘 것은 쪽지 대상이 아니다
    break;
  }
  let reqIdx = -1;
  let lastRequest = null;
  for (let i = seq.length - 1; i >= 0; i -= 1) {
    const req = claudeRequestText(seq[i]);
    if (req !== null && !INTERRUPT_RE.test(req)) { reqIdx = i; lastRequest = req; break; }
  }
  let lastAnswer = null;
  for (let i = seq.length - 1; i > reqIdx; i -= 1) {
    const e = seq[i];
    if (e.type !== 'assistant' || e.isApiErrorMessage === true) continue;
    const t = claudeAnswerText(e);
    if (t) { lastAnswer = t; break; }
  }
  let model = null;
  for (let i = seq.length - 1; i >= 0; i -= 1) {
    const m = seq[i]?.message?.model;
    if (seq[i].type === 'assistant' && typeof m === 'string' && m.trim() && m !== '<synthetic>') { model = m; break; }
  }
  return {endState, errorText, errorCode, lastRequest, lastAnswer, model};
}

export function stripGeminiRequest(content) {
  const s = String(content ?? '');
  const m = /<USER_REQUEST>\s*([\s\S]*?)\s*<\/USER_REQUEST>/.exec(s);
  if (m) return m[1];
  return s.replace(/<ADDITIONAL_METADATA>[\s\S]*$/, '').trim();
}

function analyzeGemini(entries) {
  const known = entries.filter((e) => GEMINI_TYPES.has(e?.type));
  if (!known.length) return null;
  const core = known.filter((e) => !GEMINI_SKIP_TYPES.has(e.type));
  const last = core.at(-1);
  let endState = 'unknown';
  let errorText = null;
  if (last) {
    if (last.type === 'ERROR_MESSAGE') {
      endState = 'error';
      errorText = (typeof last.content === 'string' && last.content.trim()) || (typeof last.error === 'string' ? last.error : null) || null;
    } else if (last.type === 'PLANNER_RESPONSE' && !(Array.isArray(last.tool_calls) ? last.tool_calls.length : last.tool_calls)) endState = 'final';
    else if (last.type === 'PLANNER_RESPONSE' && Array.isArray(last.tool_calls) && waitsForUser(last.tool_calls.map((t) => t?.name))) endState = 'final';
    else endState = 'interrupted';
  }
  let reqIdx = -1;
  let lastRequest = null;
  for (let i = known.length - 1; i >= 0; i -= 1) {
    const e = known[i];
    if (e.type !== 'USER_INPUT' || typeof e.content !== 'string') continue;
    if (e.content.includes('<USER_REQUEST>') || !/^\s*<USER_SETTINGS_CHANGE>/.test(e.content)) {
      reqIdx = i;
      lastRequest = stripGeminiRequest(e.content);
      break;
    }
  }
  let lastAnswer = null;
  for (let i = known.length - 1; i > reqIdx; i -= 1) {
    const e = known[i];
    if (e.type === 'PLANNER_RESPONSE' && typeof e.content === 'string' && e.content.trim()) { lastAnswer = e.content; break; }
  }
  let model = null;
  for (let i = known.length - 1; i >= 0; i -= 1) {
    if (known[i].type === 'PLANNER_RESPONSE' && typeof known[i].model === 'string' && known[i].model.trim()) { model = known[i].model; break; }
  }
  return {endState, errorText, errorCode: null, lastRequest, lastAnswer, model};
}

/**
 * 대화 기록 한 개를 읽는다(첫 줄들 + 끝 512KB만). 아는 줄 모양이 하나도 없으면 {ok:false}(빈 파일은 empty:true).
 * endState: final(글 답으로 끝) · error(오류 줄로 끝) · interrupted(도구 부르기·요청만 있고 답 없음) · unknown.
 */
export function readConversation(transcriptPath, {ai} = {}) {
  const fail = {ok: false, firstAt: null, lastAt: null, lastRequest: null, lastAnswer: null, endState: 'unknown', errorText: null, errorCode: null, model: null};
  try {
    if (isBlank(transcriptPath) || !existsSync(transcriptPath)) return fail;
    let best = null;
    for (const bytes of CONV_TAIL_WINDOWS) {
      const tail = readTail(transcriptPath, bytes);
      const entries = parseLines(tail.text);
      if (!entries.length) {
        if (tail.whole) return {...fail, empty: tail.text.trim() === ''};
        continue;
      }
      const kind = ai === 'claude' || ai === 'gemini' ? ai : (entries.some((e) => GEMINI_TYPES.has(e?.type)) ? 'gemini' : 'claude');
      const analyzed = kind === 'gemini' ? analyzeGemini(entries) : analyzeClaude(entries);
      if (!analyzed) {
        if (tail.whole) return fail;
        continue;
      }
      best = {tail, entries, kind, analyzed};
      if (analyzed.lastRequest !== null || tail.whole) break;
    }
    if (!best) return fail;
    const {tail, entries, kind, analyzed} = best;
    const stampOf = (e) => (kind === 'gemini' ? e?.created_at : e?.timestamp);
    const headEntries = tail.whole ? entries : parseLines(readHeadText(transcriptPath, CONV_HEAD_BYTES));
    const firstAt = headEntries.map(stampOf).find((v) => typeof v === 'string' && v) ?? null;
    const lastAt = [...entries].reverse().map(stampOf).find((v) => typeof v === 'string' && v) ?? null;
    return {ok: true, firstAt, lastAt, ...analyzed};
  } catch {
    return fail;
  }
}

// ───────── 상대 AI 대화 찾기 ─────────

function claudeProjectDir(projectDir, home) {
  try {
    const want = String(projectDir).replace(/[^A-Za-z0-9]/g, '-').toLowerCase();
    const base = join(home, '.claude', 'projects');
    const hit = readdirSync(base).find((n) => n.toLowerCase() === want);
    return hit ? join(base, hit) : null;
  } catch {
    return null;
  }
}

function latestClaude(projectDir, home) {
  const dir = claudeProjectDir(projectDir, home);
  if (!dir) return null;
  let best = null;
  for (const name of readdirSync(dir)) {
    if (!name.endsWith('.jsonl')) continue; // 하위 폴더(보조 에이전트)는 보지 않는다
    try {
      const path = join(dir, name);
      const st = statSync(path);
      if (st.isFile() && (!best || st.mtimeMs > best.mtimeMs)) best = {ai: 'claude', transcriptPath: path, session: name.slice(0, -'.jsonl'.length), mtimeMs: st.mtimeMs};
    } catch { /* 건너뜀 */ }
  }
  return best;
}

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function mentionsProject(path, projectRe) {
  const fd = openSync(path, 'r');
  try {
    const size = fstatSync(fd).size;
    const read = (start, len) => {
      const buf = Buffer.alloc(len);
      readSync(fd, buf, 0, len, start);
      return buf.toString('utf8').replace(/\\+/g, '/').toLowerCase();
    };
    if (projectRe.test(read(0, Math.min(size, GEMINI_HEAD_BYTES)))) return true;
    if (size > GEMINI_HEAD_BYTES) {
      const len = Math.min(size - GEMINI_HEAD_BYTES, GEMINI_TAIL_BYTES);
      return projectRe.test(read(size - len, len));
    }
    return false;
  } finally {
    closeSync(fd);
  }
}

function latestGemini(projectDir, home) {
  const base = join(home, '.gemini', 'antigravity', 'brain');
  if (!existsSync(base)) return null;
  const cands = [];
  for (const id of readdirSync(base)) {
    try {
      const path = join(base, id, '.system_generated', 'logs', 'transcript.jsonl');
      cands.push({path, id, mtimeMs: statSync(path).mtimeMs});
    } catch { /* 기록이 없는 폴더는 건너뜀 */ }
  }
  cands.sort((a, b) => b.mtimeMs - a.mtimeMs);
  const norm = String(projectDir).replace(/\\+/g, '/').replace(/\/+$/, '').toLowerCase();
  const projectRe = new RegExp(`${escapeRe(norm)}(?![\\w-])`);
  for (const c of cands.slice(0, GEMINI_SCAN_COUNT)) {
    try {
      if (mentionsProject(c.path, projectRe)) return {ai: 'gemini', transcriptPath: c.path, session: c.id, mtimeMs: c.mtimeMs};
    } catch { /* 못 읽는 기록은 건너뜀 */ }
  }
  return null;
}

/** me의 상대 AI가 이 프로젝트에서 가장 최근에 한 대화. 없으면 null. */
export function findOtherConversation({me, projectDir, home = homedir()} = {}) {
  try {
    return me === 'gemini' ? latestClaude(projectDir, home) : latestGemini(projectDir, home);
  } catch {
    return null;
  }
}

// ───────── 5-2 시작할 때 상대 AI 기록 읽기 ─────────

/**
 * 새 대화가 시작될 때 상대 AI의 최신 대화 끝을 읽는다. 오류로 끝났거나 답 없이 IDLE_MIN분 넘게 멈췄고
 * 아직 쪽지가 없으면 쪽지를 쓰고 알림 줄을 돌려준다. 아무 오류도 던지지 않는다.
 */
export function scanStart({me, projectDir, home = homedir(), now = new Date(), git = quickGit(projectDir, {deadline: Date.now() + HOOK_BUDGET_MS}), pc = hostname()} = {}) {
  const none = {line: '', rel: null};
  try {
    const nowMs = toDate(now).getTime();
    const other = findOtherConversation({me, projectDir, home});
    if (!other) return none;
    if (nowMs - other.mtimeMs > RECENT_HOURS * 3600 * 1000) return none;
    const conv = readConversation(other.transcriptPath, {ai: other.ai});
    const name = AI_KO[other.ai];
    if (!conv.ok) {
      if (conv.empty) return none;
      return {line: `⚠️ 다른 AI(${name}) 대화 기록을 못 읽음: ${other.transcriptPath} — 기록 모양이 바뀌었을 수 있음(scripts/work-note.mjs readConversation 고치기)`, rel: null};
    }
    const idleMin = Math.floor((nowMs - other.mtimeMs) / 60000);
    const stopped = conv.endState === 'error' || (conv.endState === 'interrupted' && idleMin > IDLE_MIN);
    if (!stopped) return none;
    if (findNoteBySession(projectDir, other.session)) return none;
    const isError = conv.endState === 'error';
    const reason = isError ? (conv.errorCode || 'error') : 'interrupted';
    const reasonDetail = isError ? (conv.errorText || '오류 글 없음') : `답이 끝나기 전에 ${idleMin}분째 기록이 멈춤`;
    const sinceMs = conv.firstAt ? Date.parse(conv.firstAt) : null;
    const wrote = writeNote(projectDir, {
      ai: other.ai,
      model: conv.model,
      pc,
      at: new Date(other.mtimeMs),
      reason,
      reasonDetail,
      session: other.session,
      transcriptPath: other.transcriptPath,
      lastRequest: conv.lastRequest,
      lastAnswer: conv.lastAnswer,
      ...changedInWindow({projectDir, git, sinceMs, untilMs: other.mtimeMs + WINDOW_GRACE_SEC * 1000}),
      source: 'start-scan',
    });
    if (wrote.skipped) return none;
    const why = isError ? `오류(${reason}) ${quoteForNote(reasonDetail, 60)}` : `답이 끝나기 전에 ${idleMin}분째 멈춤`;
    return {line: `🤝 다른 AI(${name})가 하다 멈춘 일: ${why} — 쪽지 ${wrote.rel}. 대표님께 먼저 알리고, 이어 가려면 쪽지와 원래 대화 끝부분을 읽는다.`, rel: wrote.rel};
  } catch {
    return none;
  }
}

// ───────── 5-1 멈춘 순간 훅 ─────────

/** 떨어진 자식 프로세스로 쪽지를 올린다(기다리지 않는다). 실패해도 던지지 않는다. */
export function spawnPush(projectDir, rel, {spawnFn = spawn} = {}) {
  try {
    const child = spawnFn(process.execPath, [SELF_PATH, '--push', rel], {
      cwd: projectDir,
      env: {...process.env, WORK_NOTE_PROJECT_DIR: projectDir},
      detached: true,
      stdio: 'ignore',
      windowsHide: true,
    });
    child?.unref?.();
    return true;
  } catch {
    return false;
  }
}

function recordStop({projectDir, home, now, git, pc, spawnFn, ai, session, transcriptPath, model, reason, reasonDetail, lastRequest, lastAnswer, conv}) {
  const sinceMs = conv?.firstAt ? Date.parse(conv.firstAt) : null;
  const wrote = writeNote(projectDir, {
    ai,
    model: model ?? conv?.model,
    pc,
    at: now,
    reason,
    reasonDetail,
    session,
    transcriptPath,
    lastRequest: lastRequest ?? conv?.lastRequest,
    lastAnswer: lastAnswer ?? conv?.lastAnswer,
    ...changedInWindow({projectDir, git, sinceMs}),
    source: 'stop-hook',
  });
  if (!wrote.skipped) spawnPush(projectDir, wrote.rel, {spawnFn});
  return {wrote: !wrote.skipped, rel: wrote.rel, skipped: wrote.skipped ?? null};
}

const parseJson = (raw) => {
  try {
    const v = JSON.parse(String(raw ?? ''));
    return v && typeof v === 'object' ? v : null;
  } catch {
    return null;
  }
};

/** 클로드 StopFailure 훅. 보조 에이전트 안(agent_id)이면 쓰지 않는다. */
export function handleStopFailure(raw, {projectDir = REPO_DIR, home = homedir(), now = new Date(), git = quickGit(projectDir, {deadline: Date.now() + HOOK_BUDGET_MS}), pc = hostname(), spawnFn = spawn} = {}) {
  const input = parseJson(raw);
  if (!input || input.agent_id) return {wrote: false, skipped: input ? 'subagent' : 'no-input'};
  const conv = !isBlank(input.transcript_path) ? readConversation(input.transcript_path, {ai: 'claude'}) : null;
  const detail = [input.error_details, input.last_assistant_message, conv?.errorText].find((v) => typeof v === 'string' && v.trim()) ?? '';
  return recordStop({
    projectDir, home, now, git, pc, spawnFn, ai: 'claude',
    session: input.session_id ?? null,
    transcriptPath: input.transcript_path ?? null,
    model: conv?.ok ? conv.model : null,
    reason: typeof input.error === 'string' && input.error ? input.error : 'unknown',
    reasonDetail: detail,
    lastRequest: conv?.ok ? conv.lastRequest : null,
    lastAnswer: conv?.ok ? conv.lastAnswer : null,
    conv: conv?.ok ? conv : null,
  });
}

/** 제미나이 Stop 훅. 한도·오류·횟수 초과로 멈췄을 때만 쓴다(NO_TOOL_CALL·USER_CANCELED·그 밖은 안 씀). */
export function handleGeminiStop(raw, {projectDir = REPO_DIR, home = homedir(), now = new Date(), git = quickGit(projectDir, {deadline: Date.now() + HOOK_BUDGET_MS}), pc = hostname(), spawnFn = spawn} = {}) {
  const input = parseJson(raw);
  if (!input) return {wrote: false, skipped: 'no-input'};
  if (!GEMINI_STOP_REASONS.has(input.terminationReason)) return {wrote: false, skipped: 'reason'};
  const transcriptPath = !isBlank(input.transcriptPath)
    ? input.transcriptPath
    : (!isBlank(input.conversationId) ? geminiTranscriptPath(input.conversationId, home) : null);
  const conv = transcriptPath ? readConversation(transcriptPath, {ai: 'gemini'}) : null;
  const errText = typeof input.error === 'string' ? input.error : (input.error ? JSON.stringify(input.error) : '');
  return recordStop({
    projectDir, home, now, git, pc, spawnFn, ai: 'gemini',
    session: input.conversationId ?? null,
    transcriptPath,
    model: !isBlank(input.modelName) ? input.modelName : (conv?.ok ? conv.model : null),
    reason: input.terminationReason,
    reasonDetail: errText || conv?.errorText || '',
    lastRequest: !isBlank(input.lastUserInput) ? stripGeminiRequest(input.lastUserInput) : (conv?.ok ? conv.lastRequest : null),
    lastAnswer: conv?.ok ? conv.lastAnswer : null,
    conv: conv?.ok ? conv : null,
  });
}

// ───────── 명령 줄 ─────────

function flagValue(argv, name) {
  const eq = argv.find((a) => a.startsWith(`${name}=`));
  if (eq) return eq.slice(name.length + 1);
  const i = argv.indexOf(name);
  return i >= 0 ? (argv[i + 1] ?? null) : null;
}

export async function runCli(argv, {projectDir = REPO_DIR, log = console.log, spawnFn = spawn} = {}) {
  const sub = argv.find((a) => !a.startsWith('--'));
  if (argv.includes('--push')) {
    const rel = flagValue(argv, '--push');
    if (!rel || !rel.replace(/\\/g, '/').startsWith(`${NOTE_DIR}/`)) return 1;
    const {pushOwnerWrites} = await import('./owner-write-push.mjs');
    await pushOwnerWrites({projectDir, entry: {kind: '하던 일 쪽지', file: rel.replace(/\\/g, '/')}});
    return 0;
  }
  if (sub === 'done') {
    const id = argv.filter((a) => !a.startsWith('--'))[1];
    try {
      const {rel} = closeNote(projectDir, id, flagValue(argv, '--evidence'));
      spawnPush(projectDir, rel, {spawnFn});
      log(`닫음: ${rel}`);
      return 0;
    } catch (err) {
      log(`닫지 못함: ${err.message}`);
      return 1;
    }
  }
  if (sub === 'list') {
    const open = openNotes(projectDir);
    if (!open.length) log('열린 하던 일 쪽지가 없습니다.');
    else {
      log(`열린 하던 일 쪽지 ${open.length}개`);
      for (const n of open) log(`- ${n.name} · ${n.pc} ${AI_KO[n.ai] ?? '모름'} ${n.at} 멈춤(${n.reason})${n.mustStayOnPc ? ' · 이 PC에서 이어야 함' : ''}`);
    }
    return 0;
  }
  log('사용법: npm run note -- list | done <쪽지 이름> --evidence="무엇을 확인·이어서 했는지"');
  return 1;
}

async function main() {
  const argv = process.argv.slice(2);
  const projectDir = process.env.WORK_NOTE_PROJECT_DIR || REPO_DIR;
  const home = process.env.WORK_NOTE_HOME || homedir();
  const pc = process.env.WORK_NOTE_PC || hostname();
  const agy = argv.includes('--agy');
  const isHook = argv.includes('--stop-failure') || (argv.includes('--stop') && agy);
  if (isHook) {
    let out = agy ? '{}' : '';
    try {
      const raw = await readStdinText();
      if (agy) handleGeminiStop(raw, {projectDir, home, pc});
      else handleStopFailure(raw, {projectDir, home, pc});
    } catch { /* 이 훅이 고장 나도 대화를 멈추지 않는다 */ }
    if (out) process.stdout.write(`${out}\n`);
    process.exitCode = 0;
    return;
  }
  try {
    process.exitCode = await runCli(argv, {projectDir});
  } catch (err) {
    console.log(`실패: ${err.message}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && resolve(SELF_PATH) === resolve(process.argv[1])) {
  main().catch(() => { process.exitCode = 0; });
}
