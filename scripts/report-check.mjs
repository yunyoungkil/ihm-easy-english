#!/usr/bin/env node
// 보고 틀 검사 도구 (2026-12-11 묶음 4-2, 길 안내 2026-12-11-par-4-report-check).
// 클로드(.claude/settings.json)·제미나이(.agents/hooks.json, --agy) 두 AI의 '요청 받을 때(--turn-start)'와
// '답이 끝날 때(--stop)' 훅이 같은 이 도구를 쓴다.
//  - 브리핑 답이면 규칙이 이미 반드시 넣으라고 한 것만 본다(시작 문구·기준 시각, 열린 메모, 7일 추이, 조사탭 1단계 요청문).
//  - 파일을 바꾼 답이면 공통 규칙 0번 1항 칸(바꾼 파일·실행한 확인 명령·확인하지 못한 것)을 본다.
//  - 빠지면 빠진 것만 적어 한 번만 되돌린다. 이 도구가 고장 나도 대화를 막지 않는다(어떤 예외에서도 종료 코드 0·통과).
// 순환을 막기 위해 다른 프로젝트 모듈은 workflow-map-outputs.mjs 하나만 불러온다(시작 훅이 이 파일을 불러 쓴다).

import {execFileSync} from 'node:child_process';
import {mkdirSync, readFileSync, statSync, unlinkSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {WORKFLOW_MAP_OUTPUT_PATHS} from './workflow-map-outputs.mjs';

const projectDir = dirname(dirname(fileURLToPath(import.meta.url)));

/** 뒤에서 자동 작업이 쓰는 곳은 '파일을 바꿨다'로 치지 않는다. */
export const REPORT_IGNORE_PREFIXES = ['data/', 'output/', 'knowledge/handoff/auto/', '.playwright-mcp/'];

/** 세션을 모르는 `npm run briefing -- --force`가 쓰는 브리핑 표시 파일 이름(30분 안에만 유효). */
export const ANY_BRIEFING_PATH_NAME = 'ihm-briefing-pending-any.json';
const ANY_BRIEFING_MAX_AGE_MS = 30 * 60 * 1000; // allow-literal: 세션을 모르는 브리핑 표시 유효 시간(30분)

const STDIN_TIMEOUT_MS = 2000; // allow-literal: 훅 입력이 끝나지 않아도 도구가 멈추지 않게 하는 상한

export function stateBaseDir() {
  return process.env.REPORT_STATE_DIR || tmpdir();
}

const safeId = (value) => String(value || '').replace(/[^A-Za-z0-9_-]/g, '_');

/** 상태 파일 경로. 세션도 폴더도 모르면 null 칸을 돌려준다. */
export function statePaths({app, session, artifactDir} = {}) {
  if (app === 'gemini' && artifactDir && !process.env.REPORT_STATE_DIR) {
    const dir = join(artifactDir, 'scratch');
    try { mkdirSync(dir, {recursive: true}); } catch { /* 폴더를 못 만들어도 막지 않는다 */ }
    return {turn: join(dir, '.report-turn.json'), briefing: join(dir, '.briefing-pending.json')};
  }
  const s = safeId(session);
  if (!s) return {turn: null, briefing: null};
  const base = stateBaseDir();
  return {turn: join(base, `ihm-report-turn-${s}.json`), briefing: join(base, `ihm-briefing-pending-${s}.json`)};
}

function writeJson(path, value) {
  if (!path) return false;
  try {
    mkdirSync(dirname(path), {recursive: true});
    writeFileSync(path, `${JSON.stringify(value)}\n`, 'utf8');
    return true;
  } catch {
    return false;
  }
}

function readJson(path) {
  if (!path) return null;
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return null;
  }
}

function removeFile(path) {
  if (!path) return;
  try { unlinkSync(path); } catch { /* 이미 없으면 그대로 */ }
}

/** 시작 훅이 오늘 첫 브리핑을 내보낼 때 남기는 표시(답이 끝날 때 무엇을 볼지 적어 둠). 실패는 무시. */
export function writeBriefingPending(path, {app = null, session = null, expect = {}, now = new Date()} = {}) {
  return writeJson(path, {at: now.toISOString(), app, session, expect});
}

/** 훅 입력 글을 두 AI 공통 모양으로 읽는다. JSON이 깨졌으면 빈 값들. */
export function parseHookInput(raw, {agy = false} = {}) {
  let obj = {};
  try {
    const parsed = JSON.parse(String(raw || ''));
    if (parsed && typeof parsed === 'object') obj = parsed;
  } catch { /* 깨진 입력은 빈 값 */ }
  if (agy) {
    return {
      app: 'gemini',
      session: obj.conversationId || null,
      transcriptPath: obj.transcriptPath || null,
      artifactDir: obj.artifactDirectoryPath || null,
      lastMessage: null,
      prompt: typeof obj.lastUserInput === 'string' ? obj.lastUserInput : '',
      stopActive: obj.continuationActive === true,
      invocationNum: typeof obj.invocationNum === 'number' ? obj.invocationNum : null,
      terminationReason: obj.terminationReason || null,
      agentId: null,
    };
  }
  return {
    app: 'claude',
    session: obj.session_id || null,
    transcriptPath: obj.transcript_path || null,
    artifactDir: null,
    lastMessage: typeof obj.last_assistant_message === 'string' && obj.last_assistant_message ? obj.last_assistant_message : null,
    prompt: typeof obj.prompt === 'string' ? obj.prompt : '',
    stopActive: obj.stop_hook_active === true,
    invocationNum: null,
    terminationReason: null,
    agentId: obj.agent_id || null,
  };
}

/** "브리핑 생략하고 …"처럼 대표님이 브리핑을 빼라고 한 요청인지. */
export function isBriefingSkipRequest(text) {
  return /브리핑[^\n]{0,10}(생략|건너뛰|빼고|말고|없이|하지 ?마|안 ?해|스킵|패스)|(생략|건너뛰|스킵)[^\n]{0,6}브리핑/.test(String(text || ''));
}

const isIgnoredPath = (path) =>
  REPORT_IGNORE_PREFIXES.some((prefix) => path.startsWith(prefix)) || WORKFLOW_MAP_OUTPUT_PATHS.includes(path);

/**
 * 작업 폴더 상태 사진. git(args)는 표준 출력 글을 돌려주는 함수(실패하면 throw).
 * stamps: 바뀐 파일마다 마지막 수정 시각 — 이미 바뀐 상태(M)인 파일을 같은 턴에 또 고쳐도 알아채게(12/11 메인 대조).
 */
export function snapshotTree(git, {root = projectDir} = {}) {
  const head = String(git(['rev-parse', 'HEAD'])).trim();
  const parts = String(git(['status', '--porcelain=v1', '-z'])).split('\0');
  const dirty = [];
  for (let i = 0; i < parts.length; i += 1) {
    const entry = parts[i];
    if (!entry || entry.length < 4) continue;
    const xy = entry.slice(0, 2);
    const path = entry.slice(3);
    if (xy.includes('R') || xy.includes('C')) i += 1; // 이름 바뀜·복사는 다음 항목이 옛 경로
    if (isIgnoredPath(path)) continue;
    dirty.push(`${xy} ${path}`);
  }
  dirty.sort();
  const stamps = {};
  for (const item of dirty) {
    const path = item.slice(3);
    try { stamps[path] = statSync(join(root, path)).mtimeMs; } catch { stamps[path] = null; } // 지운 파일은 null
  }
  return {at: new Date().toISOString(), head, dirty, stamps};
}

/** since 이후 '서명(Co-Authored-By)이 붙은 내 커밋' 개수. 받기(pull·rebase)와 서명 없는 자동 커밋은 세지 않는다. */
export function aiCommitsSince(git, sinceIso) {
  const out = String(git(['log', '-g', `--since=${sinceIso}`, '--format=%gs%x00%B%x01', 'HEAD']));
  let count = 0;
  for (const item of out.split('\x01')) {
    const trimmed = item.replace(/^\s+/, '');
    if (!trimmed) continue;
    const sep = trimmed.indexOf('\0');
    if (sep < 0) continue;
    const subject = trimmed.slice(0, sep);
    const body = trimmed.slice(sep + 1);
    if (subject.startsWith('commit') && /^Co-Authored-By:/mi.test(body)) count += 1;
  }
  return count;
}

export function filesChanged(start, nowSnap, aiCommits) {
  if (aiCommits > 0) return true;
  const a = Array.isArray(start?.dirty) ? start.dirty : [];
  const b = Array.isArray(nowSnap?.dirty) ? nowSnap.dirty : [];
  if (a.length !== b.length || a.some((v, i) => v !== b[i])) return true;
  const sa = start?.stamps && typeof start.stamps === 'object' ? start.stamps : null;
  const sb = nowSnap?.stamps && typeof nowSnap.stamps === 'object' ? nowSnap.stamps : null;
  if (!sa || !sb) return false;
  return Object.keys(sb).some((path) => Object.prototype.hasOwnProperty.call(sa, path) && sa[path] !== sb[path]);
}

function readLines(path) {
  try {
    return readFileSync(path, 'utf8').split(/\r?\n/);
  } catch {
    return null;
  }
}

function parseLine(line) {
  if (!line || !line.trim()) return null;
  try {
    const obj = JSON.parse(line);
    return obj && typeof obj === 'object' ? obj : null;
  } catch {
    return null;
  }
}

const TRUNCATED_RE = /<truncated \d+ bytes>/;

/** 제미나이 기록에서 마지막 답(마지막 대표님 요청 뒤 마지막 PLANNER_RESPONSE 중 글이 있는 것). 긴 답은 가운데가 잘려 있다. */
export function readGeminiLastAnswer(transcriptPath) {
  const lines = readLines(transcriptPath);
  if (!lines) return null;
  const objs = lines.map(parseLine).filter(Boolean);
  let lastUser = -1;
  objs.forEach((o, i) => { if (o.type === 'USER_INPUT') lastUser = i; });
  for (let i = objs.length - 1; i > lastUser; i -= 1) {
    const o = objs[i];
    if (o.type === 'PLANNER_RESPONSE' && typeof o.content === 'string' && o.content.trim()) {
      return {text: o.content, truncated: TRUNCATED_RE.test(o.content)};
    }
  }
  return null;
}

/** 클로드 기록에서 마지막 답(last_assistant_message가 없을 때만 쓰는 대비책). */
export function readClaudeLastAnswer(transcriptPath) {
  const lines = readLines(transcriptPath);
  if (!lines) return null;
  const objs = lines.map(parseLine).filter(Boolean);
  const isRealUser = (o) => {
    if (o.type !== 'user') return false;
    const content = o.message?.content;
    if (typeof content === 'string') return content.trim().length > 0;
    if (!Array.isArray(content)) return false;
    if (content.some((c) => c?.type === 'tool_result')) return false;
    return content.some((c) => c?.type === 'text' && String(c.text || '').trim());
  };
  let lastUser = -1;
  objs.forEach((o, i) => { if (isRealUser(o)) lastUser = i; });
  const texts = [];
  for (let i = lastUser + 1; i < objs.length; i += 1) {
    const o = objs[i];
    if (o.type !== 'assistant') continue;
    const content = o.message?.content;
    if (typeof content === 'string') { if (content.trim()) texts.push(content); continue; }
    if (!Array.isArray(content)) continue;
    for (const c of content) if (c?.type === 'text' && String(c.text || '').trim()) texts.push(c.text);
  }
  return texts.length ? {text: texts.join('\n'), truncated: false} : null;
}

/** 브리핑 답에 규칙이 반드시 넣으라고 한 것이 있는지. 잘린 답(truncated)은 가운데 항목을 '확인 못 함'으로 둔다. */
export function checkBriefing(text, expect = {}, {truncated = false} = {}) {
  const t = String(text || '');
  const missing = [];
  const unknown = [];
  // 시작 문구는 앞쪽에 있어야 한다. 다만 안내판(묶음 8)을 답 맨 위에 옮겨 쓰므로 400자가 아니라 1500자까지 본다(12/11 메인 대조).
  // 제미나이 잘린 기록은 잘린 자리 앞까지만 남아 있으니, 거기 없으면 '확인 못 함'.
  const cut = truncated ? t.search(TRUNCATED_RE) : -1;
  const headZone = cut >= 0 ? t.slice(0, cut) : t.slice(0, 1500); // allow-literal: 안내판 + 시작 문구가 들어갈 앞부분
  const startAt = headZone.indexOf('업데이트를 요약해서 먼저 보고드립니다');
  const startOk = startAt >= 0 && /\d{1,2}\/\d{1,2}/.test(t.slice(startAt, startAt + 200)); // allow-literal: 시작 문구 바로 뒤 기준 시각
  if (!startOk) {
    (cut >= 0 && startAt < 0 ? unknown : missing).push('시작 문구와 기준 시각("업데이트를 요약해서 먼저 보고드립니다." + 동기화 MM/DD HH:MM · 통계 ~MM/DD)');
  }
  if (expect?.openMemos && !/메모/.test(t)) (truncated ? unknown : missing).push('열린 메모(버그·기능·테스트)');
  // 한 줄 안에 기간('7일'·'지난주'·'일주일'·'주간')과 '조회'·'구독'이 같이 있어야 추이 줄로 본다.
  // ('7일' 한 낱말만 보면 열린 메모 글 "EP37부터 7일 결과…"로 저절로 통과했다 — 12/11 새 대화 검사 지적 1)
  const hasTrendLine = t.split(/\r?\n/).some((line) => /7일|지난주|일주일|주간/.test(line) && /조회|구독/.test(line));
  if (!hasTrendLine) (truncated ? unknown : missing).push('최근 7일 조회·구독 추이');
  if (expect?.researchDue === true) {
    const kw = expect.researchKeyword;
    if (!t.includes('조사해 주세요') || (kw && !t.includes(kw)) || !/최근\s*1년/.test(t)) {
      missing.push(`조사탭 1단계 요청문(오늘 키워드 "${kw || ''}")과 필터`);
    }
  }
  return {missing, unknown};
}

/** 공통 규칙 0번 1항 작업 보고 칸. 맨 끝 칸이라 잘렸어도 그대로 본다. */
export function checkWorkReport(text) {
  const t = String(text || '');
  const missing = [];
  if (!t.includes('바꾼 파일')) missing.push('바꾼 파일');
  if (!/확인 명령|실행한 확인/.test(t)) missing.push('실행한 확인 명령과 출력 줄');
  if (!/확인하지 못한|확인 못 한/.test(t)) missing.push('확인하지 못한 것');
  return missing;
}

/** 비지 않은 마지막 줄이 ?로 끝나면 대표님께 묻고 멈춘 답이다. */
export function endsWithQuestion(text) {
  const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return false;
  return /[?？]$/.test(lines[lines.length - 1]);
}

export function buildBounce(missing, kinds = []) {
  const basis = [];
  if (kinds.includes('briefing')) basis.push('knowledge/playbooks/briefing/00-autonomous-briefing.md 1·3절');
  if (kinds.includes('work')) basis.push('AGENTS.md 0번 1항');
  return `[보고 틀 검사 · 한 번만] 방금 답에서 빠진 것: ${missing.join(' / ')}. 빠진 것만 짧게 이어서 답하세요(이미 쓴 내용은 되풀이하지 않습니다). 기준: ${basis.join(', ')}`;
}

/** 답이 끝날 때 막을지 정한다(순수 함수). */
export function decideStop({input = {}, briefingMarker = null, turn = null, nowSnap = null, aiCommits = 0, answer = null} = {}) {
  const pass = {action: 'pass', kinds: [], missing: [], unknown: [], message: ''};
  if (input.agentId) return pass;
  if (input.stopActive) return pass;
  if (input.app === 'gemini' && input.terminationReason && input.terminationReason !== 'NO_TOOL_CALL') return pass;
  if (turn?.bouncedAt) return pass;
  if (!answer || !answer.text) return pass;

  const kinds = [];
  const missing = [];
  const unknown = [];
  if (briefingMarker && !isBriefingSkipRequest(input.prompt || turn?.prompt || '')) {
    const r = checkBriefing(answer.text, briefingMarker.expect || {}, {truncated: Boolean(answer.truncated)});
    if (r.missing.length) { kinds.push('briefing'); missing.push(...r.missing); }
    unknown.push(...r.unknown);
  }
  if (turn && nowSnap && filesChanged(turn, nowSnap, aiCommits) && !endsWithQuestion(answer.text)) {
    const m = checkWorkReport(answer.text);
    if (m.length) { kinds.push('work'); missing.push(...m); }
  }
  if (!missing.length) return {...pass, unknown};
  return {action: 'block', kinds, missing, unknown, message: buildBounce(missing, kinds)};
}

export function makeGit(cwd = projectDir) {
  return (args) => execFileSync('git', args, {cwd, encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true}); // allow-literal: git 호출 상한 5초
}

/** 표준 입력을 읽는다(끝나지 않아도 timeoutMs 뒤에는 있는 만큼만). 터미널이면 빈 글. */
export function readStdinText({timeoutMs = STDIN_TIMEOUT_MS} = {}) {
  return new Promise((resolveText) => {
    if (process.stdin.isTTY) { resolveText(''); return; }
    let raw = '';
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { process.stdin.destroy(); } catch { /* 이미 닫힘 */ }
      resolveText(raw);
    };
    const timer = setTimeout(finish, timeoutMs);
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk) => { raw += chunk; });
    process.stdin.on('end', finish);
    process.stdin.on('error', finish);
  });
}

function readBriefingMarker(paths) {
  const own = readJson(paths.briefing);
  if (own) return {marker: own, path: paths.briefing};
  const anyPath = join(stateBaseDir(), ANY_BRIEFING_PATH_NAME);
  const any = readJson(anyPath);
  if (any?.at) {
    const age = Date.now() - new Date(any.at).getTime();
    if (Number.isFinite(age) && age >= 0 && age <= ANY_BRIEFING_MAX_AGE_MS) return {marker: any, path: anyPath};
  }
  return {marker: null, path: null};
}

export async function runTurnStart({agy, raw}) {
  const input = parseHookInput(raw, {agy});
  if (agy && typeof input.invocationNum === 'number' && input.invocationNum !== 0) return '{}';
  if (input.session || input.artifactDir) {
    const paths = statePaths({app: input.app, session: input.session, artifactDir: input.artifactDir});
    if (paths.turn) {
      try {
        writeJson(paths.turn, {...snapshotTree(makeGit()), prompt: input.prompt});
      } catch { /* git이 안 되면 사진을 못 남길 뿐, 막지 않는다 */ }
    }
  }
  return agy ? '{}' : '';
}

export async function runStop({agy, raw}) {
  const input = parseHookInput(raw, {agy});
  const paths = statePaths({app: input.app, session: input.session, artifactDir: input.artifactDir});
  const turn = readJson(paths.turn);
  const {marker, path: markerPath} = readBriefingMarker(paths);

  let answer = null;
  if (agy) {
    answer = input.transcriptPath ? readGeminiLastAnswer(input.transcriptPath) : null;
  } else if (input.lastMessage) {
    answer = {text: input.lastMessage, truncated: false};
  } else if (input.transcriptPath) {
    answer = readClaudeLastAnswer(input.transcriptPath);
  }

  let nowSnap = null;
  let aiCommits = 0;
  if (turn && answer && !input.agentId && !input.stopActive && !turn.bouncedAt) {
    try {
      const git = makeGit();
      nowSnap = snapshotTree(git);
      aiCommits = turn.at ? aiCommitsSince(git, turn.at) : 0;
    } catch { nowSnap = null; }
  }

  const decision = decideStop({input, briefingMarker: marker, turn, nowSnap, aiCommits, answer});
  if (markerPath && !input.agentId) {
    removeFile(markerPath);
    if (markerPath === paths.briefing) removeFile(join(stateBaseDir(), ANY_BRIEFING_PATH_NAME)); // 같은 브리핑을 두 번 검사하지 않게
  }

  if (decision.action === 'block') {
    if (paths.turn) writeJson(paths.turn, {...(turn || {}), bouncedAt: new Date().toISOString()});
    return JSON.stringify({decision: agy ? 'continue' : 'block', reason: decision.message});
  }
  return agy ? '{}' : '';
}

async function main() {
  const argv = process.argv.slice(2);
  const agy = argv.includes('--agy');
  const isStop = argv.includes('--stop');
  const isTurnStart = argv.includes('--turn-start');
  let out = agy ? '{}' : '';
  try {
    const raw = await readStdinText();
    if (isStop) out = await runStop({agy, raw});
    else if (isTurnStart) out = await runTurnStart({agy, raw});
  } catch {
    out = agy ? '{}' : ''; // 이 도구가 고장 나도 대화를 멈추지 않는다
  }
  if (out) process.stdout.write(`${out}\n`);
  process.exitCode = 0;
}

if (process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])) {
  main().catch(() => { process.exitCode = 0; }); // 출력이 잘리지 않게 process.exit는 부르지 않는다
}

