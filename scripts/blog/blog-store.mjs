// 쿠팡 블로그 데이터 저장소. 모든 함수는 비동기(async)이고 dir(=<프로젝트>/data/blog)을 첫 인자로 받는다.
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';

const FILES = {
  queue: 'tech-queue.json',
  posts: 'tech-posts.json',
  runs: 'tech-runs.json',
  pause: 'tech-paused.json',
  pauseLog: 'tech-pause-log.json',
};
export const PAUSE_LOG_MAX = 50; // allow-literal: 멈춤 기록은 최근 50번만

const WEEKDAYS = {Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6};

/** 한국 시각 기준 'YYYY-MM-DD'. */
export function kstDate(now) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}

/** 한국 시각 기준 요일. 0=일요일 .. 6=토요일. */
export function kstWeekday(now) {
  const name = new Intl.DateTimeFormat('en-US', {timeZone: 'Asia/Seoul', weekday: 'short'}).format(now);
  return WEEKDAYS[name];
}

async function readJson(dir, file, fallback) {
  try {
    return JSON.parse(await readFile(path.join(dir, file), 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return fallback;
    throw err;
  }
}

async function writeJson(dir, file, value) {
  await mkdir(dir, {recursive: true});
  await writeFile(path.join(dir, file), JSON.stringify(value, null, 2) + '\n');
}

export async function readQueue(dir) {
  return readJson(dir, FILES.queue, []);
}

/** topicId가 같은 주제를 큐에서 뺀다. 없는 id면 파일을 건드리지 않는다. */
export async function shiftQueue(dir, topicId) {
  const queue = await readQueue(dir);
  const next = queue.filter((t) => t.topicId !== topicId);
  if (next.length === queue.length) return;
  await writeJson(dir, FILES.queue, next);
}

/** topicId가 같은 주제를 큐 맨 뒤로 옮긴다(빼지 않는다). 없는 id거나 이미 맨 뒤면 파일을 건드리지 않는다. */
export async function rotateQueue(dir, topicId) {
  const queue = await readQueue(dir);
  const idx = queue.findIndex((t) => t.topicId === topicId);
  if (idx < 0 || idx === queue.length - 1) return;
  const next = [...queue.slice(0, idx), ...queue.slice(idx + 1), queue[idx]];
  await writeJson(dir, FILES.queue, next);
}

export async function readPosts(dir) {
  return readJson(dir, FILES.posts, []);
}

export async function appendPost(dir, record) {
  const posts = await readPosts(dir);
  posts.push(record);
  await writeJson(dir, FILES.posts, posts);
}

export async function readRuns(dir) {
  return readJson(dir, FILES.runs, []);
}

export async function appendRun(dir, record) {
  const runs = await readRuns(dir);
  runs.push(record);
  await writeJson(dir, FILES.runs, runs);
}

/**
 * 멈춤 해제 보호(안전선 L02, 2026-12-06). 블로그는 유튜브와 같은 애드센스 계정이라 멈춤은 대표님이 말로 승인할 때만 푼다.
 * 멈출 때마다 멈춤 기록(tech-pause-log.json)에 한 줄을 남기고, 다시 켤 때는 그 마지막 멈춤을 가리키는 대표님 승인 도장
 * (approval.said · approval.pauseSince = 마지막 멈춤 시각)을 멈춤 파일에 적는다. 멈춤 파일을 손으로 paused:false로 바꿔
 * 도장이 없으면 여기서 "멈춤"으로 되돌려 읽는다 → 글 올리기·상태판·지도가 모두 멈춘 것으로 본다.
 * 반환: 문제 없으면 null, 승인 없이 풀렸으면 {since, reason}
 */
export function unapprovedResume(pause, log) {
  if (pause?.paused) return null;
  const last = Array.isArray(log) ? log.at(-1) : null;
  if (!last?.at) return null; // 멈춘 적이 없다(멈춤 기록을 남기기 전 옛 멈춤은 그때 승인으로 본다)
  const ap = pause?.approval;
  if (ap && String(ap.said || '').trim() && ap.pauseSince === last.at) return null;
  return {
    since: last.at,
    reason: `멈춤(${String(last.at).slice(0, 10)} · ${last.reason || '이유 미기록'})을 대표님 승인 없이 풀어서 멈춘 것으로 봅니다 — 대표님이 말로 승인하면 npm run blog-resume -- --said="대표님이 한 말"로만 다시 켭니다`,
  };
}

/** 멈춤 파일 + 멈춤 기록 → 실제로 따를 멈춤 상태(승인 없이 풀렸으면 멈춤) */
export function effectivePause(pause, log) {
  const bad = unapprovedResume(pause, log);
  return bad ? {...(pause || {}), paused: true, since: bad.since, reason: bad.reason, unapprovedResume: true} : (pause || {paused: false});
}

export async function readPause(dir) {
  const pause = await readJson(dir, FILES.pause, {paused: false});
  return effectivePause(pause, await readJson(dir, FILES.pauseLog, []));
}

export async function writePause(dir, reason, now) {
  const at = now.toISOString();
  await writeJson(dir, FILES.pause, {paused: true, since: at, reason});
  const log = await readJson(dir, FILES.pauseLog, []);
  await writeJson(dir, FILES.pauseLog, [...(Array.isArray(log) ? log : []), {at, reason}].slice(-PAUSE_LOG_MAX));
}

/** 대표님이 말로 승인했을 때만 다시 켠다. said = 대표님이 한 말 그대로. 마지막 멈춤을 가리키는 도장을 남긴다. */
export async function resumePause(dir, said, now) {
  const text = String(said || '').trim();
  if (!text) throw new Error('대표님이 한 말(--said)이 없으면 다시 켜지 않습니다.');
  const log = await readJson(dir, FILES.pauseLog, []);
  const last = Array.isArray(log) ? log.at(-1) : null;
  const cur = await readJson(dir, FILES.pause, {paused: false});
  const at = now.toISOString();
  const next = {
    paused: false,
    resumedAt: at,
    resumedReason: text,
    approval: {by: '대표님', said: text, at, pauseSince: last?.at || cur.since || null, pausedReason: last?.reason || cur.reason || null},
  };
  await writeJson(dir, FILES.pause, next);
  return next;
}

/** 블로그 주 검색어를 공백·대소문자 무시 형태로 정규화한다. */
export function normalizeBlogKeyword(kw = '') {
  return String(kw || '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * 같은 블로그 안에서 핵심 주 검색어(targetKeyword) 중복·자기 잠식을 검사한다.
 * 정규화 문자열이 완전히 같거나, 2개 이상 핵심 어절의 겹침 비율이 0.8 이상이면 conflict: true.
 */
export function findKeywordCannibalization({targetKeyword = '', topicId = '', existingPosts = [], queueItems = []} = {}) {
  const norm = normalizeBlogKeyword(targetKeyword);
  if (!norm) return {conflict: false};
  const tokens = new Set(norm.split(' ').filter((w) => w.length >= 2));
  const pool = [
    ...(Array.isArray(existingPosts) ? existingPosts : []).map((p) => ({source: 'post', topicId: p?.topicId || p?.slug || '', kw: p?.targetKeyword || ''})),
    ...(Array.isArray(queueItems) ? queueItems : []).map((q) => ({source: 'queue', topicId: q?.topicId || '', kw: q?.targetKeyword || ''})),
  ];

  for (const item of pool) {
    if (!item.kw) continue;
    if (topicId && item.topicId && item.topicId === topicId) continue;
    const otherNorm = normalizeBlogKeyword(item.kw);
    if (!otherNorm) continue;
    if (otherNorm === norm) {
      return {
        conflict: true,
        reason: `핵심 주 검색어 중복(자기 잠식): "${targetKeyword}" ↔ "${item.kw}" (${item.topicId || item.source})`,
        matchedTopicId: item.topicId || null,
        matchedKeyword: item.kw,
      };
    }
    const otherTokens = new Set(otherNorm.split(' ').filter((w) => w.length >= 2));
    if (tokens.size >= 2 && otherTokens.size >= 2) {
      let inter = 0;
      for (const t of tokens) if (otherTokens.has(t)) inter += 1;
      const jaccard = inter / (tokens.size + otherTokens.size - inter);
      if (jaccard >= 0.8) {
        return {
          conflict: true,
          reason: `핵심 주 검색어 유사 중복(자기 잠식): "${targetKeyword}" ↔ "${item.kw}" (${item.topicId || item.source})`,
          matchedTopicId: item.topicId || null,
          matchedKeyword: item.kw,
        };
      }
    }
  }
  return {conflict: false};
}
