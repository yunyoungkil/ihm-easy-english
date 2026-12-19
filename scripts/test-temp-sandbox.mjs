#!/usr/bin/env node
// 테스트 임시 폴더 격리·자동 정리 공용 실행기 (2026-12-18).
// 각 테스트 실행마다 영문 전용 임시 폴더(ihm-test-run-<pid>-<timestamp>-*)를 만들어
// TEMP·TMP·TMPDIR을 격리하고, 종료(정상·실패·SIGINT·SIGTERM) 시 읽기 전용(.git) 파일까지 정리한다.

import {spawn, spawnSync} from 'node:child_process';
import {chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, rmSync, statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {basename, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

export const SANDBOX_PREFIX = 'ihm-test-run-';
export const STALE_MAX_AGE_MS = 12 * 60 * 60 * 1000; // allow-literal: 비정상 종료로 남은 12시간 지난 테스트 임시 폴더 자동 정리 기준
export const TIMEOUT_EXIT_CODE = 124; // allow-literal: 제한 시간 초과 표준 종료 코드
export const SANDBOX_TIMEOUT_MARGIN_MS = 15 * 1000; // allow-literal: 호출측 execFile 강제 종료보다 15초 앞서 자체 종료·정리할 여유 시간

const TEMP_ENV_KEYS = new Set(['TEMP', 'TMP', 'TMPDIR']);
const STRIPPED_CHILD_ENV_KEYS = new Set([
  'NODE_TEST_CONTEXT',
  'IHM_TEST_SANDBOX_DIR',
  'IHM_TEST_SANDBOX_TIMEOUT_MS',
]);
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

/** 격리 임시 폴더(ihm-test-run-*)를 새로 만들고 경로를 반환한다. */
export function createSandboxDir(baseTmp = tmpdir()) {
  mkdirSync(baseTmp, {recursive: true});
  return mkdtempSync(join(baseTmp, `${SANDBOX_PREFIX}${process.pid}-${Date.now()}-`));
}

/** `--` 앞쪽의 `--timeout-ms=<양의정수>`를 뽑아내고 `node --test`에 넘길 인자만 남긴다. */
export function parseSandboxCliArgs(argv = []) {
  let timeoutMs = null;
  const testArgs = [];
  let afterDoubleDash = false;
  for (const raw of Array.isArray(argv) ? argv : []) {
    const s = String(raw);
    if (!afterDoubleDash && s === '--') {
      afterDoubleDash = true;
      testArgs.push(s);
      continue;
    }
    if (!afterDoubleDash && s.startsWith('--timeout-ms=')) {
      const m = /^--timeout-ms=(\d+)$/.exec(s);
      const n = m ? Number(m[1]) : 0;
      if (Number.isInteger(n) && n > 0) timeoutMs = n;
      continue;
    }
    testArgs.push(s);
  }
  return {timeoutMs, testArgs};
}

function resolvePresetSandboxDir(rawPath) {
  const trimmed = String(rawPath ?? '').trim();
  if (!trimmed) return null;
  const resolved = resolve(trimmed);
  return basename(resolved).startsWith(SANDBOX_PREFIX) ? resolved : null;
}

function buildSandboxChildEnv(baseEnv, sandboxDir) {
  const childEnv = makeSandboxEnv(baseEnv, sandboxDir);
  // 부모 `node --test` 실행기에서 물려받은 NODE_TEST_CONTEXT가 남으면 자식 `node --test`가
  // 하위 워커로 오인해 실패 종료 코드를 잃을 수 있으므로 새 최상위 실행기에는 넘기지 않는다.
  // 부모 IHM_TEST_SANDBOX_DIR·IHM_TEST_SANDBOX_TIMEOUT_MS도 중첩 실행에 섞이지 않게 제거한다.
  for (const key of Object.keys(childEnv)) {
    if (STRIPPED_CHILD_ENV_KEYS.has(key.toUpperCase())) delete childEnv[key];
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

function killProcessTree(child, sig = 'SIGTERM') {
  if (!child || !child.pid) return;
  if (process.platform === 'win32') {
    try {
      spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {stdio: 'ignore', windowsHide: true});
    } catch {}
    try { child.kill(); } catch {}
    return;
  }
  try { child.kill(sig); } catch {}
}

/** 격리된 임시 폴더에서 `node --test ...args`를 실행하고 종료·시간 초과 후 폴더를 정리한다. */
export async function runTestsInSandbox(
  args = [],
  {cwd = process.cwd(), env = process.env, baseTmp = tmpdir(), stdio = 'inherit', timeoutMs = null, sandboxDir: presetSandboxDir = null} = {},
) {
  const parsed = parseSandboxCliArgs(args);
  const envTimeout = Number(env?.IHM_TEST_SANDBOX_TIMEOUT_MS);
  const effectiveTimeoutMs = Number.isFinite(Number(timeoutMs)) && Number(timeoutMs) > 0
    ? Number(timeoutMs)
    : (parsed.timeoutMs ?? (Number.isFinite(envTimeout) && envTimeout > 0 ? envTimeout : null));

  try { cleanStaleSandboxDirs(baseTmp); } catch {}
  const presetDir = resolvePresetSandboxDir(presetSandboxDir ?? env?.IHM_TEST_SANDBOX_DIR);
  if (presetDir) mkdirSync(presetDir, {recursive: true});
  const sandboxDir = presetDir || createSandboxDir(baseTmp);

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
      let runTimer = null;
      let timedOut = false;
      let child = null;

      const done = (code) => {
        if (settled) return;
        settled = true;
        if (runTimer) clearTimeout(runTimer);
        if (signalTimer) clearTimeout(signalTimer);
        process.removeListener('SIGINT', onSigint);
        process.removeListener('SIGTERM', onSigterm);
        resolvePromise(code);
      };

      const handleSignal = (sig, fallbackCode) => {
        killProcessTree(child, sig);
        if (!signalTimer) {
          signalTimer = setTimeout(() => {
            killProcessTree(child, 'SIGKILL');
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
        child = spawn(process.execPath, ['--test', ...normalizeSandboxArgs(parsed.testArgs)], {
          cwd,
          env: buildSandboxChildEnv(env, sandboxDir),
          stdio,
          windowsHide: true,
        });
      } catch {
        done(1);
        return;
      }

      if (effectiveTimeoutMs) {
        runTimer = setTimeout(() => {
          timedOut = true;
          try {
            process.stderr.write(`[test-temp-sandbox] 제한 시간(${effectiveTimeoutMs}ms) 초과로 테스트를 종료하고 격리 폴더를 정리합니다.\n`);
          } catch {}
          handleSignal('SIGTERM', TIMEOUT_EXIT_CODE);
        }, effectiveTimeoutMs);
        runTimer.unref?.();
      }

      child.on('error', () => done(1));
      child.on('close', (code, signal) => {
        if (timedOut) done(TIMEOUT_EXIT_CODE);
        else if (typeof code === 'number') done(code);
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
