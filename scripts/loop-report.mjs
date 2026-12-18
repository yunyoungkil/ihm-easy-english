// 매일 루프 실행 기록을 PC끼리 나눈다 (2026-12-05 사용자 "새벽 결과 공유" 수리).
// 배경: 실행 기록(data/youtube/daily-loop.json)은 PC마다 따로라(.gitignore) 루프를 안 돌리는 노트북은
//       11/19 기록을 보고 연결 지도·브리핑 점검이 "16일째 안 돎"이라 잘못 알렸다. 실제로는 집 PC가 매일 돌고 있었다.
//       노트북에서 고친 것이 다음 새벽에 잘 돌았는지도 노트북에서는 볼 수 없었다.
// 규칙:
//   - 루프 담당 PC(data/loop-host.json)만 같은 기록을 data/youtube/daily-loop-shared.json에 남긴다.
//     데이터 올리기(dataSync) 바로 전에 쓰고, 그날 데이터와 함께 깃에 올라간다(담당 PC 한 곳만 써서 부딪히지 않는다).
//   - 읽는 쪽(연결 지도·브리핑 점검)은 이 PC 기록과 공유본 중 시작 시각이 더 늦은 것을 쓴다.
//   - 다른 PC가 올린 공유본이 이 PC에 도착했다는 것 자체가 그날 올리기가 됐다는 뜻이라, 공유본에 없는 dataSync 칸은 성공으로 채운다.

import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {hostname} from 'node:os';
import {join} from 'node:path';
import {decideHost} from './loop-data-sync.mjs';
import {isPidAlive} from './git-lock.mjs';
import {kstDateOf} from './growth-rules.mjs';

export const LOCAL_LOOP_REPORT = 'data/youtube/daily-loop.json';
export const SHARED_LOOP_REPORT = 'data/youtube/daily-loop-shared.json';
export const LOOP_RUN_RECORD = 'data/youtube/daily-loop-run.json'; // 겹쳐 돌기 막는 실행 기록(깃에 안 올림, 2026-12-18)
export const CATCHUP_AFTER_KST_HOUR = 2; // allow-literal: 새벽 1시 예약이 돌 시간을 비워 두고 2시부터 따라 돌기
export const LOOP_RUN_STALE_MS = 3 * 60 * 60 * 1000; // allow-literal: 실행 기록이 3시간 넘으면 멈춘 것으로 보고 무시
const KST_OFFSET_MS = 9 * 60 * 60 * 1000; // allow-literal: 한국 시각(UTC+9)
const SHARED_MAX_CHARS = 200 * 1024; // allow-literal: 공유본이 너무 크면 단계별 성공·실패와 오류만 남긴다(매일 깃에 올라가므로)
const ERROR_KEEP_CHARS = 500; // allow-literal: 줄인 공유본에 남길 오류 문구 길이

const readJson = (filePath) => {
  if (!existsSync(filePath)) return null;
  try {
    return JSON.parse(readFileSync(filePath, 'utf8').replace(/^﻿/, ''));
  } catch {
    return null;
  }
};

const isReport = (r) => Boolean(r && typeof r === 'object' && r.steps && typeof r.steps === 'object');
const startedMs = (r) => {
  const t = Date.parse(r?.startedAt || '');
  return Number.isFinite(t) ? t : -Infinity;
};
const sameHost = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();

/**
 * 이 PC 기록과 공유본 중 더 최근 실행을 고른다.
 * @returns {{report: object|null, source: 'local'|'shared'|'none', host: string|null}}
 */
export function pickLatestLoopReport({local = null, shared = null, thisHost = hostname()} = {}) {
  const hasLocal = isReport(local);
  const hasShared = isReport(shared);
  if (!hasLocal && !hasShared) return {report: null, source: 'none', host: null};
  if (hasLocal && (!hasShared || startedMs(local) >= startedMs(shared))) {
    return {report: local, source: 'local', host: local.host || thisHost};
  }
  const steps = {...shared.steps};
  if (!sameHost(shared.host, thisHost) && !steps.dataSync) {
    steps.dataSync = {ok: true, result: {arrived: true, note: '담당 PC가 올린 실행 기록이 이 PC에 도착함(올리기 성공)'}};
  }
  const report = {...shared, steps, ok: Object.values(steps).every((s) => s?.ok)};
  return {report, source: 'shared', host: shared.host || null};
}

/** 디스크에서 두 기록을 읽어 더 최근 것을 돌려준다. */
export function readLatestLoopReport(projectDir, {thisHost = hostname()} = {}) {
  return pickLatestLoopReport({
    local: readJson(join(projectDir, LOCAL_LOOP_REPORT)),
    shared: readJson(join(projectDir, SHARED_LOOP_REPORT)),
    thisHost,
  });
}

/**
 * 담당 PC만 공유본을 쓴다. 데이터 올리기(dataSync) 전에 부르므로 그 칸은 아직 없다.
 * @returns {{written: boolean, reason?: string, path?: string, trimmed?: boolean}}
 */
export function writeSharedLoopReport(projectDir, report, {thisHost = hostname(), now = new Date()} = {}) {
  if (!isReport(report)) return {written: false, reason: '실행 기록이 비어 있음'};
  const {allowed, host} = decideHost(projectDir, thisHost);
  if (!allowed) return {written: false, reason: `루프 담당 PC(${host})가 아님`};
  const steps = {...report.steps};
  const shared = {
    ...report,
    steps,
    host: thisHost,
    finishedAt: report.finishedAt || now.toISOString(),
    ok: Object.values(steps).every((s) => s?.ok),
    sharedNote: '루프 담당 PC가 데이터 올리기(dataSync) 직전에 남긴 공유본. 다른 PC는 이 파일로 지난 새벽 실행 결과를 본다(scripts/loop-report.mjs).',
  };
  let text = JSON.stringify(shared, null, 2);
  if (text.length > SHARED_MAX_CHARS) {
    shared.steps = Object.fromEntries(Object.entries(steps).map(([key, s]) => [
      key,
      s?.ok ? {ok: true} : {ok: false, error: String(s?.error || '').slice(0, ERROR_KEEP_CHARS)},
    ]));
    shared.trimmed = true;
    text = JSON.stringify(shared, null, 2);
  }
  writeFileSync(join(projectDir, SHARED_LOOP_REPORT), `${text}\n`, 'utf8');
  return {written: true, path: SHARED_LOOP_REPORT, trimmed: Boolean(shared.trimmed)};
}

// ── 새벽 루프 놓친 날 담당 PC 첫 대화에서 한 번 따라 돌기 + 겹쳐 돌기 막기 (2026-12-18 대표님 결정) ──

/** 앞 실행이 아직 도는 중인지: 끝 표시 없음 + 3시간 안 + 그 프로세스가 살아 있음. */
export function isLoopRunActive(record, {now = new Date(), isAlive = isPidAlive} = {}) {
  const startedAt = Date.parse(record?.startedAt || '');
  if (!Number.isFinite(startedAt) || record?.finishedAt) return false;
  if (now.getTime() - startedAt >= LOOP_RUN_STALE_MS) return false;
  return Boolean(isAlive(record.pid));
}

const latestOf = (a, b) => {
  const ta = Date.parse(a || '');
  const tb = Date.parse(b || '');
  const okA = Number.isFinite(ta);
  const okB = Number.isFinite(tb);
  if (okA && okB) return ta >= tb ? a : b;
  if (okA) return a;
  if (okB) return b;
  return null;
};

/**
 * 오늘 새벽 루프를 놓쳤는지 판단한다. 담당 PC는 run, 다른 PC는 notify, 아니면 none.
 * @returns {{action: 'run'|'notify'|'none', reason: string, lastAt: string|null}}
 */
export function decideLoopCatchUp({now = new Date(), isHost, latestStartedAt = null, runRecord = null, isAlive = isPidAlive} = {}) {
  const lastAt = latestOf(latestStartedAt, runRecord?.startedAt);
  const kstHour = new Date(now.getTime() + KST_OFFSET_MS).getUTCHours();
  if (kstHour < CATCHUP_AFTER_KST_HOUR) return {action: 'none', reason: '새벽 2시 전', lastAt};
  if (lastAt && kstDateOf(lastAt) === kstDateOf(now)) return {action: 'none', reason: '오늘 이미 시작함', lastAt};
  if (isLoopRunActive(runRecord, {now, isAlive})) return {action: 'none', reason: '실행 중', lastAt};
  return {action: isHost ? 'run' : 'notify', reason: '오늘 새벽 루프 기록 없음', lastAt};
}

/** 판단에 쓸 입력 3가지(담당 여부·최근 보고서 시작·실행 기록)를 읽는다. 파일이 없거나 깨져도 던지지 않는다. */
export function readLoopCatchUpInputs(projectDir, {thisHost = hostname()} = {}) {
  let isHost = false;
  let host = null;
  try {
    const decided = decideHost(projectDir, thisHost);
    isHost = Boolean(decided.allowed);
    host = decided.host ?? null;
  } catch { /* 담당 PC 파일을 못 읽으면 담당 아님으로 본다 */ }
  let latestStartedAt = null;
  try {
    latestStartedAt = readLatestLoopReport(projectDir, {thisHost})?.report?.startedAt ?? null;
  } catch { /* 보고서를 못 읽으면 기록 없음 */ }
  return {isHost, host, latestStartedAt, runRecord: readJson(join(projectDir, LOOP_RUN_RECORD))};
}

const kstStamp = (iso) => {
  const t = Date.parse(iso || '');
  if (!Number.isFinite(t)) return '기록 없음';
  const d = new Date(t + KST_OFFSET_MS);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
};

/** 시작 안내판에 띄울 한 줄(none이면 빈 글). */
export function formatLoopCatchUpNote(decision, {host} = {}) {
  if (decision?.action === 'run') {
    return `🔁 오늘 새벽 루프가 안 돌아(마지막 시작 ${kstStamp(decision.lastAt)}) 뒤에서 한 번 돌립니다 — 15~20분, 끝나면 데이터를 올립니다.`;
  }
  if (decision?.action === 'notify') {
    return `⏰ 받아 둔 기록으로는 오늘 새벽 루프가 안 돌았습니다(마지막 시작 ${kstStamp(decision.lastAt)} · 담당 PC ${host ?? '기록 없음'}). 담당 PC에서 대화를 열면 뒤에서 한 번 따라 돕니다.`;
  }
  return '';
}

/** 실행 기록을 읽는다(없거나 깨지면 null). */
export function readLoopRunRecord(projectDir) {
  return readJson(join(projectDir, LOOP_RUN_RECORD));
}

/** 실행 기록을 쓴다(실패해도 던지지 않고 false). */
export function writeLoopRunRecord(projectDir, record) {
  try {
    writeFileSync(join(projectDir, LOOP_RUN_RECORD), `${JSON.stringify(record, null, 2)}\n`, 'utf8');
    return true;
  } catch {
    return false;
  }
}
