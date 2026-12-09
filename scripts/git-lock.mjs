// 공용 깃 실행 잠금(2026-12-09 논의 2026-12-09-plan-system-sync-and-hooks-bugs 묶음 B).
// 시작 알림·수동 브리핑·대표님 글 자동 올리기가 동시에 git을 건드려 index.lock 충돌로 실패하는 일을 막는다.
// 잠금 파일은 .git/ihm-git-op.lock(절대 커밋되지 않음)에 두고, 죽은 PID의 잠금은 즉시 회수한다.
import {existsSync, readFileSync, statSync, unlinkSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';

export const GIT_LOCK_FILE = 'ihm-git-op.lock';
export const DEFAULT_LOCK_WAIT_MS = 15_000; // allow-literal: 동시 깃 작업 최대 대기 15초
export const DEFAULT_LOCK_POLL_MS = 150; // allow-literal: 잠금 재시도 간격 150ms
export const DEFAULT_LOCK_STALE_MS = 3 * 60 * 1000; // allow-literal: 살아 있는 잠금도 3분 넘으면 회수
export const CORRUPT_LOCK_STALE_MS = 10_000; // allow-literal: 깨진·빈 잠금 파일 10초 뒤 회수

/** 해당 PID 프로세스가 살아 있는지 확인한다. */
export function isPidAlive(pid) {
  const n = Number(pid);
  if (!Number.isInteger(n) || n <= 0) return false;
  try {
    process.kill(n, 0);
    return true;
  } catch (err) {
    return err?.code === 'EPERM';
  }
}

export const gitLockPath = (projectDir) => join(projectDir, '.git', GIT_LOCK_FILE);

function tryReclaimStaleLock(lockFile, {nowMs = Date.now(), staleMs = DEFAULT_LOCK_STALE_MS, isAlive = isPidAlive} = {}) {
  if (!existsSync(lockFile)) return false;
  let ageMs = 0;
  try {
    ageMs = Math.max(0, nowMs - statSync(lockFile).mtimeMs);
  } catch {
    return false;
  }
  let pid = null;
  try {
    const raw = readFileSync(lockFile, 'utf8').trim();
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Number.isInteger(Number(parsed?.pid))) pid = Number(parsed.pid);
    }
  } catch {
    pid = null;
  }
  const deadPid = pid !== null && !isAlive(pid);
  const corruptStale = pid === null && ageMs >= CORRUPT_LOCK_STALE_MS;
  const tooOld = ageMs >= staleMs;
  if (deadPid || corruptStale || tooOld) {
    try { unlinkSync(lockFile); } catch { /* 이미 지워짐 */ }
    return true;
  }
  return false;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * .git/ihm-git-op.lock을 잡고 fn()을 실행한다.
 * .git 폴더가 없는 디렉터리(시험용 임시 폴더 등)면 잠금 없이 바로 실행한다.
 * 잠금을 못 잡으면 {lockedOut: true, error}를 반환한다(던지지 않는다).
 */
export async function withGitLock(
  projectDir,
  label,
  fn,
  {
    waitMs = DEFAULT_LOCK_WAIT_MS,
    pollMs = DEFAULT_LOCK_POLL_MS,
    staleMs = DEFAULT_LOCK_STALE_MS,
    isAlive = isPidAlive,
    now = () => Date.now(),
  } = {},
) {
  const gitDir = join(projectDir, '.git');
  if (!existsSync(gitDir)) return fn();

  const lockFile = gitLockPath(projectDir);
  const deadline = now() + Math.max(0, waitMs);
  let acquired = false;
  const payload = JSON.stringify({pid: process.pid, at: new Date(now()).toISOString(), label: String(label || 'git')});

  while (true) {
    tryReclaimStaleLock(lockFile, {nowMs: now(), staleMs, isAlive});
    try {
      writeFileSync(lockFile, payload, {flag: 'wx', encoding: 'utf8'});
      acquired = true;
      break;
    } catch (err) {
      if (err?.code !== 'EEXIST') break;
      if (now() >= deadline) break;
      await sleep(pollMs);
    }
  }

  if (!acquired) {
    return {
      lockedOut: true,
      error: `다른 깃 작업이 실행 중이라 ${Math.round(waitMs / 1000)}초 안에 잠금을 잡지 못했습니다(${label}).`,
    };
  }

  try {
    return await fn();
  } finally {
    try {
      const cur = JSON.parse(readFileSync(lockFile, 'utf8'));
      if (Number(cur?.pid) === process.pid) unlinkSync(lockFile);
    } catch {
      try { unlinkSync(lockFile); } catch { /* ignore */ }
    }
  }
}
