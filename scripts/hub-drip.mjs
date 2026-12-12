// 경쟁 영상 분석 대기를 "조금씩" 분석하는 PC별 쉬기 상태 (2026-12-06 대표님 결정)
// 배경: 한 번에 많이 요청하면 유튜브가 이 PC의 자막 요청을 막는다(12/05~06 조사탭 가져오기 35편 중 33편 막힘).
// 그래서 서버가 켜져 있는 동안 45~90분 랜덤 1편, 새벽 루프는 최대 2편(하루 최대 6편)만 분석하고, 막히면 이 PC만 쉰다.
// 상태 파일은 저장소 밖 PC 로컬(%LOCALAPPDATA%\ihm-easy-english\hub-drip-state.json) = {blockedUntil, lastRunAt, lastResult}.
// PC마다 막힘이 다르므로 git·구글 드라이브로 공유하지 않는다.
import {mkdirSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {loadPending, processPending} from './hub-pending.mjs';

export const DRIP_INTERVAL_MIN = 45; // allow-literal: 최소 호출 간격 45분(2026-12-07 대표님 확정)
export const DRIP_INTERVAL_MAX = 90; // allow-literal: 최대 호출 간격 90분(2026-12-07 대표님 확정)
export const DRIP_BATCH = 1; // allow-literal: 서버 drip은 1회 1편(2026-12-07 대표님 확정)
export const DAWN_BATCH = 2; // allow-literal: 새벽 루프 소량 2편(하루 상한 내, 2026-12-07)
export const DAILY_DRIP_LIMIT = 6; // allow-literal: PC당 하루 최대 6편(5~8편 중간값, 2026-12-07 대표님 확정)
export const BLOCK_REST_HOURS = 3; // allow-literal: 막히면 이 PC는 3시간 쉰다
export const LONG_BLOCK_REST_HOURS = 24; // allow-literal: 쉬고 나서도 또 막히면(연속 2번째부터) 하루 쉰다

/** 45~90분 랜덤 대기 시간(ms). 기계적 정각 패턴을 피한다(2026-12-07 대표님 확정). */
export function nextRandomDripMs(rand = Math.random) {
  const minMs = DRIP_INTERVAL_MIN * 60 * 1000; // allow-literal: 분 → 밀리초
  const spanMs = (DRIP_INTERVAL_MAX - DRIP_INTERVAL_MIN) * 60 * 1000; // allow-literal: 분 → 밀리초
  return Math.round(minMs + rand() * spanMs);
}

const kstDayKey = (date) => new Date(date.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10); // allow-literal: KST 오프셋(+9시간)
/**
 * 연속 막힘 횟수 → 쉬는 시간(2026-12-06 feature-20261206-1). 유튜브가 이 집 주소 자체를 막은 상태(IpBlocked)에서는
 * 3시간마다 1편씩 두드려도 계속 막혔다(12/06 실측: 13:11·17:25 모두 첫 편에서 막힘). 2번째 연속부터는 하루 동안 아예 요청하지 않는다.
 */
export const restHoursFor = (streak) => (Number(streak) >= 2 ? LONG_BLOCK_REST_HOURS : BLOCK_REST_HOURS);
export const DRIP_LOCK_STALE_MS = 60 * 60 * 1000; // allow-literal: 잠금 파일이 1시간 넘으면 죽은 것으로 본다

/** PC 로컬 폴더(저장소 밖). 시험은 IHM_HUB_DRIP_DIR로 바꾼다. */
export function dripDir(env = process.env) {
  if (env.IHM_HUB_DRIP_DIR) return env.IHM_HUB_DRIP_DIR;
  const base = env.LOCALAPPDATA || path.join(os.homedir(), '.local', 'share');
  return path.join(base, 'ihm-easy-english');
}
export const dripStatePath = (env = process.env) => path.join(dripDir(env), 'hub-drip-state.json');
export const dripLockPath = (env = process.env) => path.join(dripDir(env), 'hub-drip.lock');

/** 상태를 읽는다. 없거나 깨졌으면 빈 상태(쉬는 중 아님). */
export function readDripState(statePath = dripStatePath()) {
  try {
    const j = JSON.parse(readFileSync(statePath, 'utf8').replace(/^﻿/, ''));
    return j && typeof j === 'object' ? j : {};
  } catch {
    return {};
  }
}

/** 상태를 쓴다. 실패해도 던지지 않고 false(분석 자체를 막지 않으려고). */
export function writeDripState(statePath, state) {
  try {
    mkdirSync(path.dirname(statePath), {recursive: true});
    const tmp = `${statePath}.tmp`;
    writeFileSync(tmp, JSON.stringify(state, null, 2) + '\n', 'utf8');
    renameSync(tmp, statePath);
    return true;
  } catch {
    return false;
  }
}

/** 같은 PC에서 서버 drip과 새벽 루프가 동시에 pending.json을 쓰지 않게 하는 잠금(pillar1-keywords의 acquireNaverAutoLock과 같은 방식). */
export function acquireDripLock(lockPath, {nowMs = Date.now(), staleMs = DRIP_LOCK_STALE_MS} = {}) {
  try {
    if (nowMs - statSync(lockPath).mtimeMs < staleMs) return false;
    unlinkSync(lockPath);
  } catch { /* 잠금 파일이 없으면 그대로 만든다 */ }
  try {
    mkdirSync(path.dirname(lockPath), {recursive: true});
    writeFileSync(lockPath, String(process.pid), {flag: 'wx'});
    return true;
  } catch {
    return false;
  }
}

const pad2 = (n) => String(n).padStart(2, '0');
/** 이 PC 시계의 HH:MM. */
export const clockText = (date) => `${pad2(date.getHours())}:${pad2(date.getMinutes())}`;

const restUntil = (state, now) => {
  const t = state?.blockedUntil ? new Date(state.blockedUntil) : null;
  return t && Number.isFinite(t.getTime()) && t.getTime() > now.getTime() ? t : null;
};

/** 쉬는 중이면 " · 유튜브 막힘으로 HH:MM까지 쉬는 중", 아니면 빈 글자(시작 브리핑 줄 뒤에 붙인다). */
export function dripRestSuffix(state, now = new Date()) {
  const t = restUntil(state, now);
  return t ? ` · 유튜브 막힘으로 ${clockText(t)}까지 쉬는 중` : '';
}

/**
 * 화면용 한 줄. 예: "분석 대기 38편 · 다음 분석 12:40" / "분석 대기 38편 · 유튜브 막힘으로 15:20까지 쉬는 중".
 * 서버가 다음 실행 시각을 알면 state.nextRunAt으로 넘기고, 없으면 마지막 실행 + 20분으로 본다.
 */
export function dripStatusLine(state, pendingCount, now = new Date()) {
  if (!pendingCount) return '분석 대기 없음';
  const head = `분석 대기 ${pendingCount}편`;
  const rest = restUntil(state, now);
  if (rest) return `${head} · 유튜브 막힘으로 ${clockText(rest)}까지 쉬는 중`;
  if (state?.dailyDate === kstDayKey(now) && Number(state?.dailyCount || 0) >= DAILY_DRIP_LIMIT) {
    return `${head} · 오늘 상한(${DAILY_DRIP_LIMIT}편) 도달`;
  }
  const nextRaw = state?.nextRunAt || (state?.lastRunAt ? new Date(new Date(state.lastRunAt).getTime() + DRIP_INTERVAL_MIN * 60 * 1000).toISOString() : null); // allow-literal: 분 → 밀리초
  const next = nextRaw ? new Date(nextRaw) : null;
  if (next && Number.isFinite(next.getTime()) && next.getTime() > now.getTime()) return `${head} · 다음 분석 ${clockText(next)}`;
  return `${head} · 곧 분석`;
}

/** 자막이 막혔다고 알게 됐을 때(허브 수집 등) 이 PC를 쉬게 한다. 쓰기 실패는 false. */
export function recordDripBlock({statePath = dripStatePath(), now = new Date()} = {}) {
  const prev = readDripState(statePath);
  const blockStreak = (Number(prev?.blockStreak) || 0) + 1;
  const blockedUntil = new Date(now.getTime() + restHoursFor(blockStreak) * 3600 * 1000).toISOString(); // allow-literal: 시간 → 초
  return writeDripState(statePath, {...prev, blockedUntil, blockStreak});
}

/**
 * 분석 대기를 최대 maxItems편만 분석한다(중요한 순). 쉬는 중이거나 대기가 없거나 다른 실행이 돌고 있으면 건너뛴다.
 * 자막 받기가 막히면 이 PC를 BLOCK_REST_HOURS시간 쉬게 한다. 어떤 오류도 던지지 않는다.
 * 돌려주는 값: {ran, skippedReason('쉬는 중'|'대기 없음'|'다른 실행 중'), done, left, blocked, blockedUntil, result(processPending 결과), error, pushed?, pushError?}
 * pushAfterRun(2026-12-12 묶음 1): 분석을 실제로 돌렸으면 끝에 바뀐 경쟁 영상 데이터(대기 목록·장부·영상 파일)를 바로 올린다. null이면 pullBeforeRun과 같은 기본
 * (runHub를 안 넘긴 실제 실행만 켬), true면 실제 pushOwnerWrites, 함수면 그 함수, false면 끔. 올리기 실패는 던지지 않고 pushed:false·pushError로만 남긴다.
 */
export async function runHubDrip({projectDir = process.cwd(), maxItems = DRIP_BATCH, dailyLimit = DAILY_DRIP_LIMIT, now = new Date(), runHub = null, pullBeforeRun = null, pushAfterRun = null, statePath = dripStatePath(), lockPath = dripLockPath()} = {}) {
  const base = {ran: false, skippedReason: null, done: 0, left: null, blocked: false, blockedUntil: null, result: null, error: null};
  const state = readDripState(statePath);
  const rest = restUntil(state, now);
  const countLeft = () => { try { return loadPending(projectDir).items.length; } catch { return null; } };
  if (rest) return {...base, skippedReason: '쉬는 중', left: countLeft(), blockedUntil: rest.toISOString()};
  const today = kstDayKey(now);
  const todayCount = state?.dailyDate === today ? Number(state?.dailyCount || 0) : 0;
  if (dailyLimit > 0 && todayCount >= dailyLimit) return {...base, skippedReason: '오늘 상한 도달', left: countLeft()};
  if (!acquireDripLock(lockPath, {nowMs: now.getTime()})) return {...base, skippedReason: '다른 실행 중', left: countLeft()};
  let ranResult = null;
  try {
    // 2026-12-09 묶음 D: 실제 실행 시 분석 전에 최신 받기를 1회 시도해 다른 PC가 이미 끝낸 분석 결과를 먼저 반영한다.
    const shouldPull = pullBeforeRun === null ? !runHub : Boolean(pullBeforeRun);
    if (shouldPull) {
      try {
        const pullFn = typeof pullBeforeRun === 'function'
          ? pullBeforeRun
          : (await import('./safe-pull.mjs')).safePull;
        await pullFn({projectDir, redrawMap: false, lockOptions: {waitMs: 3000}});
      } catch { /* 받기 실패가 로컬 분석을 예외로 깨뜨리지 않게 한다 */ }
    }
    const left0 = countLeft();
    if (left0 === 0) return {...base, skippedReason: '대기 없음', left: 0};
    let run = runHub;
    if (!run) ({runPillar2Hub: run} = await import('./pillar2-competitor-hub.mjs'));
    const result = await processPending({projectDir, runHub: run, now, maxItems});
    const blocked = Boolean(result.transcriptBlocked);
    // 막힘이 이어지면 횟수를 올리고(2번째부터 하루 쉼), 한 번이라도 막히지 않으면 0으로 돌린다.
    // 횟수 칸이 생기기 전 기록은 지난 결과가 막힘이었으면 1로 본다.
    const blockStreak = blocked ? (Number(state?.blockStreak) || (state?.lastResult?.blocked ? 1 : 0)) + 1 : 0;
    const blockedUntil = blocked ? new Date(now.getTime() + restHoursFor(blockStreak) * 3600 * 1000).toISOString() : null; // allow-literal: 시간 → 초
    const summary = {done: result.pendingDone, dropped: result.pendingDropped.length, gaveUp: result.pendingGaveUp.length, left: result.pendingLeft, blocked};
    const nextDailyCount = todayCount + Math.max(1, Number(result.pendingDone || 0));
    writeDripState(statePath, {blockedUntil, blockStreak, dailyDate: today, dailyCount: nextDailyCount, lastRunAt: now.toISOString(), lastResult: summary});
    ranResult = {...base, ran: true, done: result.pendingDone, left: result.pendingLeft, blocked, blockedUntil, result, error: result.error || null};
  } catch (err) {
    return {...base, error: `분석 대기 처리 실패: ${err.message}`, left: countLeft()};
  } finally {
    try { unlinkSync(lockPath); } catch { /* 이미 없음 */ }
  }
  // 잠금을 푼 뒤에 올린다(올리는 동안 다음 분석이 막히지 않게). 분석 결과는 이미 파일에 있어 올리기가 실패해도 잃지 않는다.
  const shouldPush = pushAfterRun === null ? !runHub : pushAfterRun !== false;
  if (!shouldPush) return ranResult;
  return {...ranResult, ...(await pushHubResults({projectDir, pushAfterRun}))};
}

const HUB_PUSH_PATHS = ['data/youtube/competitor-hub-v2/pending.json', 'data/youtube/competitor-hub-v2/ledger.json', 'data/youtube/competitor-hub-v2/items'];
export const HUB_PUSH_KIND = '경쟁 분석 결과';

/** 분석으로 바뀐 경쟁 영상 데이터만 골라 올린다. 바뀐 게 없으면 올리지 않는다({}). 던지지 않는다. */
async function pushHubResults({projectDir, pushAfterRun}) {
  try {
    const {execFile} = await import('node:child_process');
    const {promisify} = await import('node:util');
    const {isSharedRecordPath, pushOwnerWrites} = await import('./owner-write-push.mjs');
    const push = typeof pushAfterRun === 'function' ? pushAfterRun : pushOwnerWrites;
    const status = await promisify(execFile)('git', ['-c', 'core.quotepath=false', 'status', '--porcelain', '--untracked-files=all', '--', ...HUB_PUSH_PATHS], {cwd: projectDir, windowsHide: true, maxBuffer: 16 * 1024 * 1024}); // allow-literal: git 출력 상한 16MB
    const files = String(status.stdout).split(/\r?\n/).map((l) => l.slice(3).trim()).filter((f) => f && isSharedRecordPath(f));
    if (!files.length) return {};
    const r = await push({projectDir, entry: {kind: HUB_PUSH_KIND, file: files[0], files}});
    if (r?.ok === false) return {pushed: false, pushError: String(r.error || r.stage || '올리기 실패').slice(0, 300)};
    return {pushed: Boolean(r?.pushed)};
  } catch (err) {
    return {pushed: false, pushError: String(err?.message || err).slice(0, 300)};
  }
}

export const DRIP_ACTIVITY_KIND = '경쟁 분석(45~90분 랜덤)'; // 서버가 PC 한 일 기록에 남기는 이름(PC 맥락 잇기 ④)
const DRIP_ACTIVITY_KINDS = new Set([DRIP_ACTIVITY_KIND, '경쟁 분석(20분마다)']); // 예전 기록 하위 호환
const HEALTH_WINDOW_HOURS = 24; // allow-literal: 하루 동안의 실행을 본다
const HEALTH_MIN_RUNS = 3; // allow-literal: 세 번 넘게 돌고도 0편이면 우연이 아니라 고장
/**
 * 경쟁 분석(45~90분 랜덤)이 실제로 분석을 하고 있나(2026-12-06: 두 PC에서 3번 연속 0편인데 지도는 '가동'으로만 보였다).
 * 두 PC가 공유하는 한 일 기록(activities)과 이 PC 상태(state)를 함께 본다.
 * 반환: null(문제 없음) | {level: 'broken'|'stale', text}
 */
export function dripHealth({activities = [], state = {}, now = new Date(), windowHours = HEALTH_WINDOW_HOURS, minRuns = HEALTH_MIN_RUNS} = {}) {
  const since = now.getTime() - windowHours * 3600 * 1000; // allow-literal: 시간 → 밀리초
  const runs = activities.filter((a) => DRIP_ACTIVITY_KINDS.has(a?.kind) && Date.parse(a.at) >= since).map((a) => ({
    at: a.at, pc: a.pc || '', done: Number(/(\d+)편 분석/.exec(a.text || '')?.[1] ?? 0), blocked: /막힘/.test(a.text || ''),
  }));
  const last = state?.lastResult && state?.lastRunAt && Date.parse(state.lastRunAt) >= since
    ? {at: state.lastRunAt, pc: '이 PC', done: Number(state.lastResult.done || 0), blocked: Boolean(state.lastResult.blocked)} : null;
  // 이 PC 상태가 한 일 기록에 이미 있으면(같은 1분 안) 두 번 세지 않는다
  if (last && !runs.some((r) => Math.abs(Date.parse(r.at) - Date.parse(last.at)) < 60 * 1000)) runs.push(last); // allow-literal: 1분
  if (!runs.length) return null;
  runs.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const done = runs.reduce((n, r) => n + r.done, 0);
  const blockedN = runs.filter((r) => r.blocked).length;
  const tail = runs.at(-1);
  const left = state?.lastResult?.left;
  if (runs.length >= minRuns && done === 0) {
    return {level: 'broken', text: `경쟁 분석(45~90분 랜덤)이 최근 ${windowHours}시간 ${runs.length}번 돌았는데 0편(자막 막힘 ${blockedN}번)${left != null ? ` — 분석 대기 ${left}편이 안 줄어듦` : ''}. 자막 못 받을 때의 다음 처리가 필요(feature-20261206-1)`};
  }
  if (tail.done === 0 && tail.blocked) {
    const rest = restUntil(state, now);
    return {level: 'stale', text: `경쟁 분석(45~90분 랜덤) 마지막 실행(${clockText(new Date(tail.at))} ${tail.pc})이 자막 막힘으로 0편${rest ? ` — ${clockText(rest)}까지 쉼` : ''} · 최근 ${windowHours}시간 ${runs.length}번 중 분석 ${done}편`};
  }
  return null;
}
