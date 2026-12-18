#!/usr/bin/env node
// 테스트 임시 폴더 격리·자동 정리 공용 실행기 (2026-12-18).
// 각 테스트 실행마다 영문 전용 임시 폴더(ihm-test-run-<pid>-<timestamp>-*)를 만들어
// TEMP·TMP·TMPDIR을 격리하고, 종료(정상·실패·SIGINT·SIGTERM) 시 읽기 전용(.git) 파일까지 정리한다.

import {spawn} from 'node:child_process';
import {chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export const SANDBOX_PREFIX = 'ihm-test-run-';
export const STALE_MAX_AGE_MS = 12 * 60 * 60 * 1000; // allow-literal: 비정상 종료로 남은 12시간 지난 테스트 임시 폴더 자동 정리 기준

const TEMP_ENV_KEYS = new Set(['TEMP', 'TMP', 'TMPDIR']);
const RM_MAX_RETRIES = 5; // allow-literal: Windows 파일 잠금 해소 대기 재시도 횟수
const RM_RETRY_DELAY_MS = 100; // allow-literal: Windows 삭제 재시도 간격(ms)
const FILE_WRITE_MODE = 0o666;
const DIR_WRITE_MODE = 0o777;
const SIGNAL_KILL_WAIT_MS = 1000; // allow-literal: 종료 신호 전달 후 자식 종료 대기 시간(ms)
const SIGINT_EXIT_CODE = 130; // allow-literal: SIGINT 종료 코드(128+2)
const SIGTERM_EXIT_CODE = 143; // allow-literal: SIGTERM 종료 코드(128+15)

/** Windows 환경변수의 대소문자 변형(Temp·Tmp 등)을 모두 지우고 격리 폴더로 통일한다. */
export function makeSandboxEnv(baseEnv = process.env, sandboxDir) {
  const filtered = {};
  for (const [key, value] of Object.entries(baseEnv || {})) {
    if (!TEMP_ENV_KEYS.has(key.toUpperCase())) filtered[key] = value;
  }
  return {...filtered, TEMP: sandboxDir, TMP: sandboxDir, TMPDIR: sandboxDir};
}

function chmodRecursive(target) {
  let st;
  try {
    st = lstatSync(target);
  } catch {
    return;
  }
  if (st.isSymbolicLink()) return;
  if (st.isDirectory()) {
    try { chmodSync(target, DIR_WRITE_MODE); } catch {}
    let entries = [];
    try { entries = readdirSync(target, {withFileTypes: true}); } catch { entries = []; }
    for (const entry of entries) {
      chmodRecursive(join(target, entry.name));
    }
    try { chmodSync(target, DIR_WRITE_MODE); } catch {}
  } else {
    try { chmodSync(target, FILE_WRITE_MODE); } catch {}
  }
}

/**
 * 영문 임시 폴더를 안전하게 지운다.
 * Windows .git 읽기 전용 파일로 실패하면 재귀 chmodSync 후 한 번 더 지우고, 그래도 안 되면 false를 돌려준다.
 */
export function removeTempDirSafe(dir) {
  if (!dir || !existsSync(dir)) return true;
  try {
    rmSync(dir, {recursive: true, force: true, maxRetries: RM_MAX_RETRIES, retryDelay: RM_RETRY_DELAY_MS});
    return !existsSync(dir);
  } catch {
    chmodRecursive(dir);
    try {
      rmSync(dir, {recursive: true, force: true, maxRetries: RM_MAX_RETRIES, retryDelay: RM_RETRY_DELAY_MS});
      return !existsSync(dir);
    } catch {
      return false;
    }
  }
}

/** baseTmp 직속의 12시간 이상 지난 옛 ihm-test-run-* 폴더를 정리하고 삭제 개수를 돌려준다. */
export function cleanStaleSandboxDirs(baseTmp = tmpdir(), maxAgeMs = STALE_MAX_AGE_MS, nowMs = Date.now()) {
  if (!baseTmp || !existsSync(baseTmp)) return 0;
  let entries = [];
  try {
    entries = readdirSync(baseTmp, {withFileTypes: true});
  } catch {
    return 0;
  }
  let removed = 0;
  for (const entry of entries) {
    if (!entry.isDirectory() || !entry.name.startsWith(SANDBOX_PREFIX)) continue;
    const full = join(baseTmp, entry.name);
    let st;
    try {
      st = statSync(full);
    } catch {
      continue;
    }
    if (nowMs - st.mtimeMs >= maxAgeMs) {
      if (removeTempDirSafe(full)) removed += 1;
    }
  }
  return removed;
}

function buildSandboxChildEnv(baseEnv, sandboxDir) {
  const childEnv = makeSandboxEnv(baseEnv, sandboxDir);
  // 부모 `node --test` 실행기에서 물려받은 NODE_TEST_CONTEXT가 남으면 자식 `node --test`가
  // 하위 워커로 오인해 실패 종료 코드를 잃을 수 있으므로 새 최상위 실행기에는 넘기지 않는다.
  for (const key of Object.keys(childEnv)) {
    if (key.toUpperCase() === 'NODE_TEST_CONTEXT') delete childEnv[key];
  }
  return childEnv;
}

function normalizeSandboxArgs(args) {
  return (Array.isArray(args) ? args : []).map((arg) => {
    const s = String(arg);
    if (process.platform === 'win32' && s && !s.startsWith('-')) return s.replace(/\\/g, '/');
    return s;
  });
}

/** 격리된 임시 폴더에서 `node --test ...args`를 실행하고 종료 후 폴더를 정리한다. */
export async function runTestsInSandbox(args = [], {cwd = process.cwd(), env = process.env, baseTmp = tmpdir(), stdio = 'inherit'} = {}) {
  try { cleanStaleSandboxDirs(baseTmp); } catch {}
  mkdirSync(baseTmp, {recursive: true});
  const sandboxDir = mkdtempSync(join(baseTmp, `${SANDBOX_PREFIX}${process.pid}-${Date.now()}-`));
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    if (!removeTempDirSafe(sandboxDir)) {
      try {
        process.stderr.write(`[test-temp-sandbox] 임시 폴더 정리 실패(다음 실행 때 자동 청소): ${sandboxDir}\n`);
      } catch {}
    }
  };

  try {
    return await new Promise((resolvePromise) => {
      let settled = false;
      let signalTimer = null;
      let child = null;

      const done = (code) => {
        if (settled) return;
        settled = true;
        if (signalTimer) clearTimeout(signalTimer);
        process.removeListener('SIGINT', onSigint);
        process.removeListener('SIGTERM', onSigterm);
        resolvePromise(code);
      };

      const handleSignal = (sig, fallbackCode) => {
        if (child && !child.killed) {
          try { child.kill(sig); } catch {}
        }
        if (!signalTimer) {
          signalTimer = setTimeout(() => {
            try { child?.kill(); } catch {}
            done(fallbackCode);
          }, SIGNAL_KILL_WAIT_MS);
          signalTimer.unref?.();
        }
      };
      const onSigint = () => handleSignal('SIGINT', SIGINT_EXIT_CODE);
      const onSigterm = () => handleSignal('SIGTERM', SIGTERM_EXIT_CODE);

      process.on('SIGINT', onSigint);
      process.on('SIGTERM', onSigterm);

      try {
        child = spawn(process.execPath, ['--test', ...normalizeSandboxArgs(args)], {
          cwd,
          env: buildSandboxChildEnv(env, sandboxDir),
          stdio,
          windowsHide: true,
        });
      } catch {
        done(1);
        return;
      }

      child.on('error', () => done(1));
      child.on('close', (code, signal) => {
        if (typeof code === 'number') done(code);
        else if (signal === 'SIGINT') done(SIGINT_EXIT_CODE);
        else if (signal === 'SIGTERM') done(SIGTERM_EXIT_CODE);
        else done(1);
      });
    });
  } finally {
    cleanup();
  }
}

if (resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  const code = await runTestsInSandbox(process.argv.slice(2));
  process.exitCode = code;
}
