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

export const LOCAL_LOOP_REPORT = 'data/youtube/daily-loop.json';
export const SHARED_LOOP_REPORT = 'data/youtube/daily-loop-shared.json';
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
