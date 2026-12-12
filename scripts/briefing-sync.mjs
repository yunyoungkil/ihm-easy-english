#!/usr/bin/env node
// 시작 브리핑 전에, 오늘(KST) 아직 동기화하지 않았으면 하루 1회만 대시보드·스튜디오 지표를 최신화한다(2026-11-20 사용자 확정: 하루 1회 자동 브리핑·수집).
// 세션 시작 훅(session-briefing-hook.mjs)과 npm run briefing이 함께 쓰며,
// 사용자가 명시적으로 요청할 때만 --force로 같은 날 재수집한다.
// 대시보드 서버(request-guard)는 Origin이 없는 터미널 요청을 허용한다.

import {execFile} from 'node:child_process';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {kstDateOf, needsDailyRun} from './growth-rules.mjs';

const projectDir = dirname(dirname(fileURLToPath(import.meta.url)));
export const DEFAULT_BRIEFING_STATE_PATH = join(projectDir, 'data', 'youtube', 'briefing-state.json');

export async function readBriefingState(statePath = DEFAULT_BRIEFING_STATE_PATH) {
  try {
    const raw = await readFile(statePath, 'utf8');
    const parsed = JSON.parse(raw.replace(/^\uFEFF/, ''));
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
}

export async function hasBriefedToday({
  now = new Date(),
  statePath = DEFAULT_BRIEFING_STATE_PATH,
  state = undefined,
} = {}) {
  const current = state !== undefined ? state : await readBriefingState(statePath);
  const today = kstDateOf(now);
  if (!current || !today) return false;
  const lastDay = current.lastBriefingDate || kstDateOf(current.lastBriefingAt);
  return Boolean(lastDay && lastDay === today);
}

export async function recordBriefingDone({
  now = new Date(),
  statePath = DEFAULT_BRIEFING_STATE_PATH,
} = {}) {
  const payload = {
    lastBriefingDate: kstDateOf(now),
    lastBriefingAt: now.toISOString(),
  };
  try {
    await mkdir(dirname(statePath), {recursive: true});
    await writeFile(statePath, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  } catch {
    // 상태 파일 저장 실패가 브리핑을 막지 않게 둔다.
  }
  return payload;
}

const readLatestSyncedAt = () =>
  readFile(join(projectDir, 'data', 'youtube', 'analytics-latest.json'), 'utf8')
    .then((text) => JSON.parse(text.replace(/^﻿/, '')).syncedAt || null)
    .catch(() => null);

const readLatestStudioFetchedAt = () =>
  readFile(join(projectDir, 'data', 'youtube', 'studio-metrics.json'), 'utf8')
    .then((text) => JSON.parse(text.replace(/^﻿/, '')).fetchedAt || null)
    .catch(() => null);

const runStudioExportChild = (timeoutMs) =>
  new Promise((resolve, reject) => {
    execFile(
      process.execPath,
      [join(projectDir, 'scripts', 'studio-export.mjs')],
      {cwd: projectDir, timeout: timeoutMs, maxBuffer: 5 * 1024 * 1024, encoding: 'utf8', windowsHide: true},
      (error, _stdout, stderr) => {
        if (!error) return resolve();
        if (error.killed) {
          const timeoutErr = new Error('timed out');
          timeoutErr.name = 'TimeoutError';
          return reject(timeoutErr);
        }
        const msg = String(stderr || error.message || '실패').trim().split(/\r?\n/)[0].slice(0, 120);
        reject(new Error(msg));
      },
    );
  });

/**
 * 대시보드(3001)가 꺼져 있으면 뒤에서 켠다(옛 AGENTS.md 1절 2번 "대시보드가 안 떠 있으면 띄워 둔다", 2026-12-04 코드로 옮김 · 12/12 정원에서 뺌, knowledge/legacy/agents-retired-mistakes.md).
 * 대화 시작을 막지 않게 대화와 떨어진 프로세스로 띄우고, 뜰 때까지 최대 waitMs만 기다린다.
 */
export async function ensureDashboard({
  port = 3001,
  waitMs = 20000, // allow-literal: 서버가 뜨기를 기다리는 상한(20초)
  fetch = globalThis.fetch,
  start = null,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
} = {}) {
  const up = async () => {
    try {
      return (await fetch(`http://localhost:${port}/`, {signal: AbortSignal.timeout(2000)})).ok;
    } catch {
      return false;
    }
  };
  if (await up()) return '대시보드 켜져 있음';
  const launch = start || (async () => {
    const {spawn} = await import('node:child_process');
    const {closeSync, mkdirSync, openSync} = await import('node:fs');
    const {homedir} = await import('node:os');
    let logFd = null;
    try {
      const logDir = join(process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'), 'ihm-easy-english');
      mkdirSync(logDir, {recursive: true});
      logFd = openSync(join(logDir, 'server.log'), 'a');
    } catch {
      logFd = null;
    }
    try {
      const child = spawn(process.execPath, [join(projectDir, 'scripts', 'youtube-analytics-server.mjs')], {
        cwd: projectDir,
        detached: true,
        stdio: logFd != null ? ['ignore', logFd, logFd] : 'ignore',
        windowsHide: true,
      });
      child.unref();
    } finally {
      if (logFd != null) {
        try { closeSync(logFd); } catch { /* 이미 닫힘 */ }
      }
    }
  });
  try {
    await launch();
  } catch (err) {
    return `대시보드를 켜지 못함(${err?.message || '알 수 없음'}) — npm run analytics`;
  }
  for (let waited = 0; waited < waitMs; waited += 1000) {
    await sleep(1000);
    if (await up()) return '대시보드가 꺼져 있어 새로 켬';
  }
  return '대시보드를 켰지만 아직 응답 없음 — 잠시 뒤 다시 확인';
}

export async function syncIfStale({
  now = new Date(),
  port = 3001,
  timeoutMs = 25000,
  force = false,
  readSyncedAt = readLatestSyncedAt,
  fetch = globalThis.fetch,
} = {}) {
  if (!force && !needsDailyRun(await readSyncedAt(), now)) return '오늘 이미 동기화돼 있어 생략';
  const base = `http://localhost:${port}`;
  try {
    const ping = await fetch(`${base}/`, {signal: AbortSignal.timeout(2000)});
    if (!ping.ok) return `대시보드가 응답하지 않아(${ping.status}) 동기화 못 함 — 마지막 동기화 값`;
  } catch {
    return '대시보드가 꺼져 있어 동기화 못 함 — 대시보드를 켠 뒤 npm run briefing:sync';
  }
  try {
    const res = await fetch(`${base}/api/sync`, {method: 'POST', signal: AbortSignal.timeout(timeoutMs)});
    return res.ok ? '방금 동기화함' : `동기화 실패(${res.status}) — 마지막 동기화 값`;
  } catch (err) {
    return err?.name === 'TimeoutError' || err?.name === 'AbortError'
      ? '동기화가 오래 걸려 기다리지 않음 — 대시보드에서 계속 진행 중, 브리핑은 마지막 동기화 값'
      : `동기화 실패(${err?.message || '알 수 없음'}) — 마지막 동기화 값`;
  }
}

/**
 * 스튜디오 지표(계속 시청함·노출·CTR)가 오늘(KST) 아직 수집되지 않았으면 studio-export.mjs로 하루 1회 자동 최신화한다(2026-11-20).
 * 실패·타임아웃 시 브리핑을 막지 않고 마지막 수집본으로 폴백한다.
 */
export async function syncStudioMetricsIfStale({
  now = new Date(),
  force = false,
  timeoutMs = 120000, // allow-literal: 스튜디오 CSV 2기간 내려받기 상한(120초)
  readFetchedAt = readLatestStudioFetchedAt,
  collect = null,
} = {}) {
  if (!force && !needsDailyRun(await readFetchedAt(), now)) return '오늘 이미 스튜디오 지표 수집됨 — 생략';
  try {
    if (collect) {
      let timer;
      try {
        await Promise.race([
          collect(),
          new Promise((_, reject) => {
            timer = setTimeout(() => {
              const err = new Error('timed out');
              err.name = 'TimeoutError';
              reject(err);
            }, timeoutMs);
            // unref 하지 않는다: 수집이 아무 핸들 없이 멈추면 unref된 타이머는 울리기 전에 프로세스가 끝나
            // 시간 초과 안내가 안 나온다(2026-11-21 briefing-sync 테스트 2개 취소로 확인). 끝나면 finally가 지운다.
          }),
        ]);
      } finally {
        clearTimeout(timer);
      }
    } else {
      await runStudioExportChild(timeoutMs);
    }
    return '방금 스튜디오 지표 수집함';
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      return '스튜디오 지표 수집 시간 초과 — 마지막 수집본 사용';
    }
    const shortMsg = String(err?.message || '알 수 없음').split(/\r?\n/)[0].slice(0, 100);
    return `스튜디오 지표 수집 건너뜀(${shortMsg}) — 마지막 수집본 사용`;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const force = process.argv.slice(2).includes('--force');
  // 훅이 없는 에이전트(Gemini 등)는 이 명령으로 브리핑을 시작하므로, 여기서 커밋 전 자동 검사도 켜 둔다(2026-11-12).
  const {ensureGitHooks} = await import('./ensure-git-hooks.mjs');
  if (ensureGitHooks() === 'set') console.log('커밋 전 자동 검사를 켰습니다(.githooks)');
  const [apiSync, studioSync] = await Promise.all([
    syncIfStale({timeoutMs: 120000, force}),
    syncStudioMetricsIfStale({timeoutMs: 120000, force}),
  ]);
  console.log(apiSync);
  console.log(studioSync);
  // 공개 후 자동 사후 관리(2026-11-20): 새로 동기화했거나 강제 실행일 때만 수행
  if (apiSync === '방금 동기화함' || force) {
    const {runPostPublishPipeline} = await import('./post-publish-pipeline.mjs');
    await runPostPublishPipeline().catch((err) => console.warn('[BriefingSync] 사후 관리 파이프라인 경고:', err.message));
  }
}
