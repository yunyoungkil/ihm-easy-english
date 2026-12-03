// 쿠팡 블로그 데이터 저장소. 모든 함수는 비동기(async)이고 dir(=<프로젝트>/data/blog)을 첫 인자로 받는다.
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';

const FILES = {
  queue: 'tech-queue.json',
  posts: 'tech-posts.json',
  runs: 'tech-runs.json',
  pause: 'tech-paused.json',
};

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

export async function readPause(dir) {
  return readJson(dir, FILES.pause, {paused: false});
}

export async function writePause(dir, reason, now) {
  await writeJson(dir, FILES.pause, {paused: true, since: now.toISOString(), reason});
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
