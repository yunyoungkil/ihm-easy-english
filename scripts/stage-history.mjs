// 단계 불 색깔 이력(논의 2026-12-05-stage-body-follows-decisions D-2, 2026-12-06).
// 루프 담당 PC(data/loop-host.json)가 새벽마다 지도를 그린 뒤 단계별 불 색깔(정상·점검·대기·고장)을 한 줄씩 쌓는다.
// 최근 30회만 남긴다. 담당 PC 한 곳만 써서 두 PC가 부딪히지 않고, data/youtube 아래라 그날 데이터 올리기로 같이 올라간다.
// 쓰는 곳(다음 묶음): D-7 '상태 확인 시각'(불 색깔이 실제로 바뀐 때) · D-8 '근거 없음'(고장→정상인데 수리 기록 없음).
import {existsSync, readFileSync, writeFileSync} from 'node:fs';
import {hostname} from 'node:os';
import {join} from 'node:path';
import {decideHost} from './loop-data-sync.mjs';

export const STAGE_HISTORY_REL = 'data/youtube/stage-status-history.json';
export const STAGE_HISTORY_MAX = 30; // allow-literal: 새벽 30번(약 한 달)
const STATUSES = new Set(['ok', 'stale', 'waiting', 'broken']);

/** 지도 판정(stageStates Map 또는 {id: {status}}) → {Y1: 'ok', ...} */
export function stageStatusSnapshot(stageStates) {
  const entries = stageStates instanceof Map ? [...stageStates.entries()] : Object.entries(stageStates || {});
  return Object.fromEntries(entries.map(([id, v]) => [id, typeof v === 'string' ? v : v?.status]).filter(([, s]) => STATUSES.has(s)));
}

export function readStageHistory(projectDir) {
  const p = join(projectDir, ...STAGE_HISTORY_REL.split('/'));
  if (!existsSync(p)) return {runs: []};
  try {
    const j = JSON.parse(readFileSync(p, 'utf8').replace(/^﻿/, ''));
    return {runs: Array.isArray(j?.runs) ? j.runs : []};
  } catch {
    return {runs: []};
  }
}

/** 지난 줄과 비교해 불 색깔이 바뀐 단계 [{id, from, to}] */
export function stageChanges(prev, next) {
  const ids = new Set([...Object.keys(prev || {}), ...Object.keys(next || {})]);
  return [...ids].filter((id) => (prev || {})[id] !== (next || {})[id]).map((id) => ({id, from: (prev || {})[id] ?? null, to: (next || {})[id] ?? null}));
}

/**
 * 한 줄 쌓기. 루프 담당 PC가 아니면 쓰지 않는다. 던지지 않는다.
 * 반환: {written, reason?, changed?: 지난 줄과 달라진 단계 수}
 */
export function appendStageHistory(projectDir, snapshot, {now = new Date(), thisHost = hostname(), max = STAGE_HISTORY_MAX, source = 'daily-loop'} = {}) {
  try {
    const stages = stageStatusSnapshot(snapshot);
    if (!Object.keys(stages).length) return {written: false, reason: '단계 판정이 비어 있음'};
    const {allowed, host} = decideHost(projectDir, thisHost);
    if (!allowed) return {written: false, reason: `루프 담당 PC(${host})가 아님`};
    const {runs} = readStageHistory(projectDir);
    const changes = stageChanges(runs.at(-1)?.stages, stages);
    const counts = {};
    for (const s of Object.values(stages)) counts[s] = (counts[s] || 0) + 1;
    const next = [...runs, {at: now.toISOString(), host: thisHost, source, counts, stages, changed: changes.map((c) => `${c.id}:${c.from ?? '-'}→${c.to ?? '-'}`)}].slice(-max);
    const doc = {
      note: '루프 담당 PC가 새벽마다 지도를 그린 뒤 단계별 불 색깔을 쌓는다(최근 30회). ok 정상 · stale 점검 · waiting 대표님 확인 대기 · broken 고장. scripts/stage-history.mjs',
      runs: next,
    };
    writeFileSync(join(projectDir, ...STAGE_HISTORY_REL.split('/')), `${JSON.stringify(doc, null, 2)}\n`, 'utf8');
    return {written: true, changed: changes.length};
  } catch (err) {
    return {written: false, reason: `쓰기 실패: ${err.message}`};
  }
}
