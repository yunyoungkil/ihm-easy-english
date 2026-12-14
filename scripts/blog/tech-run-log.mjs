// 가전 블로그 무인 실행(tech-run.mjs) 끝 기록 — PC 로컬 한 줄 기록 (2026-12-14, bug-20261214-3).
// 작업 스케줄러(IHM-Blog-Tech-Writer)가 node를 바로 돌려 화면 출력이 어디에도 남지 않는다. 그래서 12/14 새벽 2시 실행이
// 결과 코드 1(오류)로 끝났는데 data/blog/tech-runs.json에도 기록이 없어 원인을 볼 수 없었다.
// 이제 실행이 끝날 때마다(성공·오류 모두) 저장소 밖 PC 로컬 파일에 한 줄을 남기고, 마지막 무인 실행이 오류면
// 브리핑의 시스템 고장 줄(loop-health.mjs)에 뜬다. 저장소 안에 쓰지 않는 이유: 고장 난 순간 작업 폴더에 안 올린 변경을
// 남기면 다음 실행의 최신 받기(pull)를 막을 수 있다.
// 파일: %LOCALAPPDATA%\ihm-easy-english\tech-run-log.jsonl = 한 줄에 {at, host, mode, ok, outcome?, error?, stack?}
import {appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const TECH_RUN_LOG_KEEP = 200; // allow-literal: 최근 200줄만 남김(주 3회 실행이면 1년 넘게)
const STACK_LINES = 6; // allow-literal: 오류 위치를 알 만큼만 남김
const KST_OFFSET_MS = 9 * 60 * 60 * 1000; // allow-literal: 한국 표준시 UTC+9

/** PC 로컬 기록 파일 경로. 시험은 IHM_TECH_RUN_LOG_DIR로 바꾼다. */
export function techRunLogPath(env = process.env) {
  const dir = env.IHM_TECH_RUN_LOG_DIR || path.join(env.LOCALAPPDATA || path.join(os.homedir(), '.local', 'share'), 'ihm-easy-english');
  return path.join(dir, 'tech-run-log.jsonl');
}

/** 실행 결과(또는 오류)로 기록 한 줄을 만든다. */
export function buildTechRunLogEntry({now = new Date(), host = os.hostname(), mode = 'auto', result = null, error = null} = {}) {
  const at = (now instanceof Date ? now : new Date(now)).toISOString();
  if (error) {
    const message = error?.message || String(error);
    const stack = String(error?.stack || '').split('\n').slice(1, 1 + STACK_LINES).map((s) => s.trim()).filter(Boolean);
    return {at, host, mode, ok: false, error: message, ...(stack.length ? {stack} : {})};
  }
  return {at, host, mode, ok: true, ...(result?.outcome ? {outcome: result.outcome} : {})};
}

/** 한 줄 더한다. 넘치면 최근 TECH_RUN_LOG_KEEP줄만 남긴다. 기록 실패가 실행 결과를 바꾸면 안 되므로 던지지 않고 false를 돌려준다. */
export function appendTechRunLog(entry, {file = techRunLogPath(), keep = TECH_RUN_LOG_KEEP} = {}) {
  try {
    mkdirSync(path.dirname(file), {recursive: true});
    appendFileSync(file, JSON.stringify(entry) + '\n', 'utf8');
    const lines = readFileSync(file, 'utf8').split('\n').filter(Boolean);
    if (lines.length > keep) writeFileSync(file, lines.slice(-keep).join('\n') + '\n', 'utf8');
    return true;
  } catch {
    return false;
  }
}

/** 기록을 모두 읽는다(깨진 줄은 건너뜀). 파일이 없으면 []. */
export function readTechRunLog(file = techRunLogPath()) {
  if (!existsSync(file)) return [];
  try {
    return readFileSync(file, 'utf8').split('\n').filter(Boolean).flatMap((line) => {
      try { return [JSON.parse(line)]; } catch { return []; }
    });
  } catch {
    return [];
  }
}

/** 마지막 무인(auto) 실행 기록. 사람이 손으로 돌린 미리보기·초안 게시는 보지 않는다. 없으면 null. */
export function lastAutoTechRun(entries = []) {
  return [].concat(entries || []).filter((e) => e && e.mode === 'auto').at(-1) || null;
}

const kstText = (iso) => {
  const t = Date.parse(iso || '');
  if (!Number.isFinite(t)) return '시각 모름';
  const k = new Date(t + KST_OFFSET_MS);
  const p = (n) => String(n).padStart(2, '0');
  return `${p(k.getUTCMonth() + 1)}/${p(k.getUTCDate())} ${p(k.getUTCHours())}:${p(k.getUTCMinutes())}`;
};

/** 마지막 무인 실행이 오류였으면 브리핑 고장 줄 하나. 다음 무인 실행이 정상으로 끝나면 저절로 사라진다. */
export function techRunCrashProblem(last) {
  if (!last || last.ok !== false) return null;
  const where = Array.isArray(last.stack) && last.stack[0] ? ` · 위치 ${String(last.stack[0]).slice(0, 120)}` : '';
  return {
    id: 'blog-tech-crash',
    text: `가전 블로그 무인 실행이 오류로 끝났다(${kstText(last.at)} ${last.host || ''}): ${String(last.error || '').slice(0, 160)}${where} — 기록 %LOCALAPPDATA%\\ihm-easy-english\\tech-run-log.jsonl`,
  };
}
