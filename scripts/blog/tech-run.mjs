// 쿠팡 블로그(tech.d40m.com) 1회 실행 오케스트레이터.
// CLI: node scripts/blog/tech-run.mjs [--preview|--publish-draft <파일>|--force-day]
import {existsSync} from 'node:fs';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import {hostname as osHostname} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {
  appendPost,
  appendRun,
  findKeywordCannibalization,
  kstDate,
  kstWeekday,
  readPause,
  readPosts,
  readQueue,
  readRuns,
  rotateQueue,
  shiftQueue,
  writePause,
} from './blog-store.mjs';
import {checkReaderLine, checkRenderedHtml, checkTechPost, runBlogPreWriteFirewall} from './check-post.mjs';
import {produceHero} from './hero-stage.mjs';
import {deeplink, searchProducts} from './coupang-partners.mjs';
import {getBlogAccessToken} from './google-auth.mjs';
import {listScheduledPosts, listTodayLivePosts, publishDraft, publishToBlogger, renderPostHtml, verifyLive} from './publish-post.mjs';
import {applyPostSettings, toPermalinkSlug} from './blogger-post-settings.mjs';
import {buildWriterPrompt, resolveClaudeExe, runWriter} from './write-tech-post.mjs';
import {buildReaderRevisionPrompt, reviewBlogDraft} from './reader-review.mjs';
import {collectSearchConsole} from './search-console.mjs';
import {collectCoupangReports} from './coupang-reports.mjs';
import {SEASONAL_RISING_THRESHOLD, TRENDS_CACHE_REL_PATH} from './naver-api-hub.mjs';
import {collectTopPostGapsForTopic} from './top-posts-gaps.mjs';
import {collectCrossBlogHeroHashes} from './hero-image.mjs';
import {buildCheckedNextReadBlocks, injectNextRead, pickNextReadCandidates, pickVariant, placeNextReadWithAds, readBlogHost} from './next-read.mjs';
import {loadAdUnits} from './ad-slots.mjs';
import {syncPaths} from '../loop-data-sync.mjs';
import {safePull} from '../safe-pull.mjs';
import {getPillar1ChannelKeywords} from '../pillar1-keywords.mjs';
import {appendTechRunLog, buildTechRunLogEntry} from './tech-run-log.mjs';

export const WRITING_WEEKDAYS = [1, 3, 5]; // allow-literal: 설계 6-2 처음 4주 주 3편 가설
export const MAX_CONSECUTIVE_REJECTS = 3; // allow-literal: 설계 6-7
export const DEFAULT_PUBLISH_HOUR_KST = 20; // allow-literal: 새벽 02:00 작성 → 당일 저녁 20:00 예약 공개(약 18시간 선택 검토 여유, 2026-11-28 사용자 확정)
export const SCHEDULE_BUFFER_TARGET = 3; // allow-literal: 미리 채워 둘 예약 글 권장 버퍼(3~5편, 2026-11-28 사용자 제안)
export const MAX_TREND_CACHE_AGE_DAYS = 31; // allow-literal: 계절 추세 캐시 최대 유효 기간(1개월)

const DAY_MS = 24 * 60 * 60 * 1000; // allow-literal: 하루 밀리초
const MIN_SCHEDULE_LEAD_MS = 60 * 1000; // allow-literal: 예약 시각은 현재보다 최소 1분 미래
const MAX_SLOT_SEARCH_DAYS = 60; // allow-literal: 빈 예약 자리 탐색 상한(일)

/**
 * now 이후 가장 가까운 빈 월·수·금 저녁 8시(KST) 예약 자리를 돌려준다.
 * 이미 posts에 차지된 날짜(date 또는 scheduledAt 날짜)는 건너뛰어 3~5편 예약 버퍼를 겹치지 않게 쌓는다.
 */
export function computeNextPublishSlot({
  now = new Date(),
  posts = [],
  writingWeekdays = WRITING_WEEKDAYS,
  publishHourKst = DEFAULT_PUBLISH_HOUR_KST,
} = {}) {
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const occupied = new Set();
  for (const p of posts || []) {
    if (p?.date) occupied.add(String(p.date));
    if (p?.scheduledAt) {
      const ms = Date.parse(p.scheduledAt);
      if (!Number.isNaN(ms)) occupied.add(kstDate(new Date(ms)));
    }
  }
  const hh = String(publishHourKst).padStart(2, '0');
  const todayKst = kstDate(new Date(nowMs));
  const baseNoonUtc = Date.parse(`${todayKst}T12:00:00+09:00`);

  for (let offset = 0; offset < MAX_SLOT_SEARCH_DAYS; offset += 1) {
    const probe = new Date(baseNoonUtc + offset * DAY_MS);
    if (!writingWeekdays.includes(kstWeekday(probe))) continue;
    const ymd = kstDate(probe);
    if (occupied.has(ymd)) continue;
    const publishDate = `${ymd}T${hh}:00:00+09:00`;
    if (Date.parse(publishDate) <= nowMs + MIN_SCHEDULE_LEAD_MS) continue;
    return {date: ymd, publishDate};
  }
  throw new Error('60일 안에 비어 있는 예약 공개 자리를 찾지 못했습니다.');
}

/** 현재 시각 기준으로 아직 공개되지 않은 미래 예약 글 수를 센다. */
export function countUpcomingScheduledPosts(posts = [], now = new Date()) {
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  return (posts || []).filter((p) => {
    if (!p?.scheduledAt) return false;
    const ms = Date.parse(p.scheduledAt);
    return !Number.isNaN(ms) && ms > nowMs;
  }).length;
}

const PULL_ERROR_MAX_CHARS = 300; // allow-literal: 오류 문구 길이 제한
const MODULE_DIR =path.dirname(fileURLToPath(import.meta.url));
const COUPANG_SHORT_PREFIX = 'https://link.coupang.com/';

const squash = (text) => String(text || '').toLowerCase().replace(/\s+/g, '');
const termList = (list) => (Array.isArray(list) ? list : []).map((t) => String(t || '').trim()).filter(Boolean);

/**
 * 상품명(대소문자·띄어쓰기 무시)이 조건에 맞는 첫 후보를 고른다. 없으면 null.
 * spec은 query 문자열 또는 draft.product 모양 {query, mustHave, mustNotHave}.
 * - query의 핵심 낱말이 모두 들어가야 한다.
 * - mustHave의 항목마다 하나 이상 들어가야 한다("케이블|젠더|어댑터"처럼 |로 나눈 것은 그중 하나).
 * - mustNotHave의 낱말이 하나라도 들어가면 뺀다.
 * 2026-11-27: 검색어 "HDMI 미러링"만으로 고르다 본문은 "유선"인데 무선 송신기가 붙은 사고로 추가.
 */
export function pickMatchingProduct(candidates, spec) {
  const product = typeof spec === 'string' || spec == null ? {query: spec} : spec;
  const keywords = String(product.query || '')
    .trim()
    .split(/\s+/)
    .map((w) => w.replace(/^[,.'"`()[\]{}]+|[,.'"`()[\]{}]+$/g, ''))
    .filter(Boolean)
    .map(squash);
  if (keywords.length === 0) return null;
  const mustHave = termList(product.mustHave).map((t) => t.split('|').map(squash).filter(Boolean)).filter((alts) => alts.length > 0);
  const mustNotHave = termList(product.mustNotHave).map(squash);

  for (const candidate of candidates || []) {
    const name = squash(candidate?.productName);
    if (!name) continue;
    if (!keywords.every((kw) => name.includes(kw))) continue;
    if (!mustHave.every((alts) => alts.some((t) => name.includes(t)))) continue;
    if (mustNotHave.some((t) => name.includes(t))) continue;
    return candidate;
  }
  return null;
}

function countTrailingRejects(runs, target = 'rejected') {
  let count = 0;
  for (let i = runs.length - 1; i >= 0; i -= 1) {
    const outcome = runs[i]?.outcome;
    if (outcome === target) {
      count += 1;
    } else if (outcome === 'published' || outcome === 'paused') {
      break;
    }
  }
  return count;
}

async function resolveTechBlogId(projectDir, depsBlogId) {
  if (depsBlogId) return depsBlogId;
  const candidates = [
    path.join(projectDir, 'data', 'blog', 'blogs.json'),
    path.resolve(MODULE_DIR, '../../data/blog/blogs.json'),
  ];
  for (const file of candidates) {
    if (!existsSync(file)) continue;
    try {
      const cfg = JSON.parse(await readFile(file, 'utf8'));
      if (cfg?.tech?.blogId) return String(cfg.tech.blogId);
    } catch {
      // 다음 경로 시도
    }
  }
  throw new Error('data/blog/blogs.json에서 tech.blogId를 찾을 수 없습니다.');
}

/**
 * 이어 읽기 후보·종류를 정한다(2026-12-12 묶음 2). 블로그 주소를 못 읽는 등 어떤 문제가 나도 글 발행은 막지 않고 후보 없음으로 돌려준다.
 */
function planNextRead(projectDir, posts, topicId, cluster, now) {
  try {
    const blogHost = readBlogHost('tech', projectDir);
    return {
      candidates: pickNextReadCandidates({blog: 'tech', topicId, posts, now, cluster, blogHost}),
      variant: pickVariant(topicId),
      blogHost,
    };
  } catch {
    return {candidates: [], variant: pickVariant(topicId), blogHost: ''};
  }
}

async function persistDraft(absDraftPath, draft) {
  if (!absDraftPath) return;
  await mkdir(path.dirname(absDraftPath), {recursive: true});
  await writeFile(absDraftPath, JSON.stringify(draft, null, 2) + '\n', 'utf8');
}

async function resolveProductLink(draft, absDraftPath, d) {
  const product = draft?.product;
  if (!product || !String(product.query || '').trim()) {
    return {ok: true, productLink: null};
  }

  // publish-draft에서 이미 선택된 단축 링크가 있으면 재활용
  if (product.chosenProductId && Array.isArray(product.candidates)) {
    const existing = product.candidates.find((c) => c?.productId === product.chosenProductId);
    if (existing?.productUrl?.startsWith(COUPANG_SHORT_PREFIX)) {
      return {
        ok: true,
        productLink: {shortenUrl: existing.productUrl, productName: existing.productName},
      };
    }
  }

  let candidates;
  try {
    const raw = await d.searchProducts(product.query, {limit: 10}); // allow-literal: 후보 10개 검색(조건 거르기 여유)
    candidates = (Array.isArray(raw) ? raw : []).map((c) => ({
      productId: c.productId,
      productName: c.productName,
      productUrl: c.productUrl,
    }));
  } catch (err) {
    if (product.required) {
      return {ok: false, reason: `쿠팡 상품 검색 실패: ${err.message}`};
    }
    return {ok: true, productLink: null};
  }

  product.candidates = candidates;
  const chosen = pickMatchingProduct(candidates, product);
  if (!chosen) {
    await persistDraft(absDraftPath, draft);
    if (product.required) {
      return {ok: false, reason: `규격에 맞는 쿠팡 상품을 찾지 못했습니다: ${product.query}`};
    }
    return {ok: true, productLink: null};
  }

  product.chosenProductId = chosen.productId;
  await persistDraft(absDraftPath, draft);

  if (String(chosen.productUrl || '').startsWith(COUPANG_SHORT_PREFIX)) {
    return {
      ok: true,
      productLink: {shortenUrl: chosen.productUrl, productName: chosen.productName},
    };
  }

  try {
    const links = await d.deeplink([chosen.productUrl]);
    const shortenUrl = links?.[0]?.shortenUrl;
    if (!shortenUrl) {
      throw new Error('쿠팡 딥링크 응답에 shortenUrl이 없습니다.');
    }
    return {
      ok: true,
      productLink: {shortenUrl, productName: chosen.productName},
    };
  } catch (err) {
    if (product.required) {
      return {ok: false, reason: `쿠팡 딥링크 생성 실패: ${err.message}`};
    }
    return {ok: true, productLink: null};
  }
}

/** 시작할 때 최신 기록을 받는다. 실패해도 던지지 않고 {ok:false, error}로 알린다(2026-11-27: PC 2대가 켜져 있는 쪽이 실행). */
async function defaultGitPull({projectDir}) {
  // 부딪히는 자동 데이터 파일은 백업 후 원격 것으로 맞추고 받는다(scripts/safe-pull.mjs). 던지지 않는다.
  const r = await safePull({projectDir});
  if (r.skipped) return {ok: true};
  // 코드·문서가 부딪히면 safePull이 받지 않고 ok:false(stage 'conflict')로 돌려준다.
  if (!r.ok) return {ok: false, error: String(r.error || '').slice(0, PULL_ERROR_MAX_CHARS)};
  return {ok: true};
}

// 글쓰기·게시 단계 전에 쉰 기록(다른 PC 실행·받기 실패·쉬는 요일·예약 꽉 참·인증 실패)은 직전 이어받기·연속 미룸 판단에서 건너뛴다(2026-12-15 bug-20261215-6).
const NON_PROGRESS_OUTCOMES = new Set([
  'other-pc-ran',
  'pull-failed',
  'not-writing-day',
  'buffer-full',
  'already-posted-today',
  'already-scheduled',
  'auth-failed',
]);

/** 직전 연속 미룸(deferred)으로 맨 뒤로 밀린 주제를 모아 무한 재시도를 막는다. */
function collectTrailingDeferredTopics(runs = []) {
  const out = new Set();
  for (let i = runs.length - 1; i >= 0; i -= 1) {
    const r = runs[i];
    if (NON_PROGRESS_OUTCOMES.has(r?.outcome)) continue;
    if (r?.outcome !== 'deferred') break;
    if (r?.topicId) out.add(r.topicId);
  }
  return out;
}

/**
 * 대기열에서 다음 작성 주제를 고른다(2026-12-10 네이버 계절 추세 선점 연결).
 * - topicPick이 명시되면 그 주제를 그대로 따른다.
 * - 그렇지 않으면 data/blog/naver-trends-cache.json에서 기준(1.15배) 이상 상승한 주제 중 가장 높은 배수를 우선 고른다(동률은 대기열 앞쪽 우선).
 * - 직전 연속 미룸(deferred)된 주제는 승격에서 제외해 맨 뒤로 보낸 글감을 다시 집는 무한 반복을 막는다.
 */
export function pickNextQueueTopic(
  queue = [],
  {
    topicPick = null,
    trendsCache = null,
    now = null,
    threshold = SEASONAL_RISING_THRESHOLD,
    maxAgeDays = MAX_TREND_CACHE_AGE_DAYS,
    skipPromoteTopicIds = new Set(),
  } = {},
) {
  if (!Array.isArray(queue) || queue.length === 0) {
    return {topic: null, seasonalLift: null, fromTrend: false};
  }
  if (topicPick) {
    return {topic: queue.find((t) => t?.topicId === topicPick) || null, seasonalLift: null, fromTrend: false};
  }
  const skipSet = skipPromoteTopicIds instanceof Set ? skipPromoteTopicIds : new Set(skipPromoteTopicIds || []);
  let fresh = true;
  if (trendsCache?.updatedAt && now != null) {
    const updatedMs = Date.parse(trendsCache.updatedAt);
    const nowMs = now instanceof Date ? now.getTime() : Number(now);
    if (Number.isFinite(updatedMs) && Number.isFinite(nowMs) && nowMs - updatedMs > maxAgeDays * DAY_MS) {
      fresh = false;
    }
  }
  if (fresh && trendsCache && typeof trendsCache === 'object') {
    const liftByTopic = new Map();
    for (const it of [...(trendsCache.topRising || []), ...(trendsCache.items || [])]) {
      const tid = it?.topicId;
      const lift = Number(it?.seasonalLift);
      if (!tid || !Number.isFinite(lift) || lift < threshold) continue;
      if (!liftByTopic.has(tid) || lift > liftByTopic.get(tid)) liftByTopic.set(tid, lift);
    }
    let bestTopic = null;
    let bestLift = -Infinity;
    for (const item of queue) {
      const tid = item?.topicId;
      if (!tid || skipSet.has(tid)) continue;
      const lift = liftByTopic.get(tid);
      if (lift != null && lift > bestLift) {
        bestLift = lift;
        bestTopic = item;
      }
    }
    if (bestTopic) {
      return {topic: bestTopic, seasonalLift: bestLift, fromTrend: true};
    }
  }
  return {topic: queue[0], seasonalLift: null, fromTrend: false};
}

/** 네이버 검색어트렌드 계절 선점 캐시(data/blog/naver-trends-cache.json)를 읽는다. 없거나 손상되면 null. */
async function defaultReadTrendsCache(projectDir) {
  const file = path.join(projectDir, TRENDS_CACHE_REL_PATH || 'data/blog/naver-trends-cache.json');
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch {
    return null;
  }
}

/** 이번 실행 결과가 담긴 data/blog만 깃에 올린다(담당 PC 검사 없음). */
function defaultSyncBlogData({projectDir, now, outcome, host}) {
  return syncPaths({
    projectDir,
    now,
    thisHost: host,
    paths: ['data/blog'],
    label: `chore(blog): 무인 실행 기록 ${kstDate(now)} ${outcome} (${host})`,
  });
}

function buildDeps(deps = {}) {
  return {
    readQueue,
    shiftQueue,
    rotateQueue,
    readPosts,
    appendPost,
    readRuns,
    appendRun,
    readPause,
    writePause,
    getBlogAccessToken,
    resolveClaudeExe,
    buildWriterPrompt,
    runWriter,
    reviewBlogDraft,
    searchProducts,
    deeplink,
    checkTechPost,
    checkRenderedHtml,
    checkReaderLine,
    runBlogPreWriteFirewall,
    renderPostHtml,
    publishToBlogger,
    publishDraft,
    applyPostSettings,
    verifyLive,
    listTodayLivePosts,
    listScheduledPosts,
    gitPull: defaultGitPull,
    syncBlogData: defaultSyncBlogData,
    collectSearchConsole,
    collectCoupangReports,
    ensureTopicGaps: collectTopPostGapsForTopic,
    readTrendsCache: defaultReadTrendsCache,
    hostname: () => osHostname(),
    produceHero,
    ...deps,
  };
}

/** 쿠팡 블로그 무인/수동 1회 실행을 수행하고 실행 기록을 저장·반환한다. */
// 글쓰기 과정 기록(output/blog/logs, 깃 제외·드라이브 공유). 시간 초과 원인을 다른 PC에서도 보게 한다(2026-11-27).
async function writerLogPath(projectDir, date, name) {
  const dir = path.join(projectDir, 'output', 'blog', 'logs');
  await mkdir(dir, {recursive: true});
  return path.join(dir, `${date}-${name}-${Date.now()}.jsonl`);
}

export async function runTechOnce({
  projectDir = process.cwd(),
  now = new Date(),
  mode = 'auto',
  draftPath,
  forceDay = false,
  // 사람이 손으로 돌릴 때만 쓰는 선택지(2026-11-27 사용자: 새 게시 순서를 실제 글로 시험). 무인 실행은 쓰지 않는다.
  allowSecondToday = false,
  topicPick = null,
  // 2026-11-28 사용자 확정: 기본값은 가장 가까운 빈 월·수·금 저녁 8시 예약 발행(선택 검토 여유). 즉시 공개는 publishNow=true.
  publishNow = false,
  publishDate = null,
  deps = {},
} = {}) {
  const d = buildDeps(deps);
  const date = kstDate(now);
  const startedAt = now.toISOString();
  const blogDir = path.join(projectDir, 'data', 'blog');

  const host = d.hostname();
  let pullFailed = false;
  let liveCheckFailed = false;
  let scheduledCheckFailed = false;

  // 모든 기록에 이 PC 이름과 실행 중 생긴 경고 표시를 붙인다.
  const annotate = (record) => ({
    ...record,
    host,
    ...(pullFailed ? {pullFailed: true} : {}),
    ...(liveCheckFailed ? {liveCheckFailed: true} : {}),
    ...(scheduledCheckFailed ? {scheduledCheckFailed: true} : {}),
  });

  // 결과를 깃에 올린다: 무인(auto) 실행은 other-pc-ran을 뺀 모든 결과, publish-draft는 게시 성공만, preview는 올리지 않는다.
  // 올리기가 실패해도 결과는 바꾸지 않고 반환값에만 syncError를 붙인다.
  const syncAfter = async (rec) => {
    const shouldSync =
      rec.outcome !== 'other-pc-ran' &&
      (mode === 'auto' || (mode === 'publish-draft' && rec.outcome === 'published'));
    if (!shouldSync) return rec;
    // 무인 실행마다 구글 서치 콘솔 실적·색인을 새로 모아 같이 올린다(2026-11-27 사용자 결정). 실패해도 실행 결과는 그대로.
    if (mode === 'auto') {
      try {
        await d.collectSearchConsole({projectDir, now: now.getTime?.() ?? now});
      } catch (err) {
        rec.searchConsoleError = err?.message || String(err);
      }
      // 쿠팡 파트너스 실적도 같이 모은다(2026-11-27). 결과는 드라이브 공유 폴더(output/blog/private)라 git에는 안 올라간다.
      try {
        await d.collectCoupangReports({projectDir, now: now.getTime?.() ?? now});
      } catch (err) {
        rec.coupangReportsError = err?.message || String(err);
      }
    }
    try {
      await d.syncBlogData({projectDir, now, outcome: rec.outcome, host});
    } catch (err) {
      rec.syncError = err?.message || String(err);
    }
    return rec;
  };

  const recordAndReturn = async (record) => {
    const rec = annotate(record);
    await d.appendRun(blogDir, rec);
    return syncAfter(rec);
  };

  // 시작할 때 최신 기록을 받는다. 실패하면 중복 발행 사고(12/09 20:00 같은 글 2편 예약)를 막기 위해 즉시 중단한다.
  if (mode === 'auto') {
    let pullRes;
    try {
      pullRes = await d.gitPull({projectDir});
    } catch (err) {
      pullRes = {ok: false, error: err?.message};
    }
    if (!pullRes?.ok) {
      pullFailed = true;
      return recordAndReturn({
        date,
        startedAt,
        outcome: 'pull-failed',
        reasons: [pullRes?.error || '최신 받기에 실패해 중복 발행을 막으려고 중단했습니다.'],
      });
    }

    // 다른 PC가 오늘 이미 돌았으면 쉰다. 이 기록은 커밋하지 않는다(host 없는 옛 기록은 무시).
    const todayRuns = (await d.readRuns(blogDir)).filter((r) => r?.date === date && r?.host);
    const otherRun = todayRuns.find((r) => String(r.host).toLowerCase() !== String(host).toLowerCase());
    if (otherRun) {
      return recordAndReturn({date, startedAt, outcome: 'other-pc-ran', otherHost: otherRun.host});
    }
  }

  const pauseState = await d.readPause(blogDir);
  if (pauseState?.paused) {
    return recordAndReturn({
      date,
      startedAt,
      outcome: 'paused',
      ...(pauseState.reason ? {reasons: [pauseState.reason]} : {}),
    });
  }

  if (mode === 'auto' && !forceDay && !WRITING_WEEKDAYS.includes(kstWeekday(now))) {
    return recordAndReturn({date, startedAt, outcome: 'not-writing-day'});
  }

  const posts = await d.readPosts(blogDir);
  if (mode !== 'preview' && !allowSecondToday) {
    // 방식 2(2026-11-29 사용자 확정): 미래 예약 글이 3편(SCHEDULE_BUFFER_TARGET) 이상 이미 차 있으면 쉬고,
    // 3편 미만이면 오늘 날짜 예약 글이 있더라도 다음 빈 월·수·금 저녁 8시에 1편을 미리 보충한다(PC 꺼짐 대비).
    // 단, 오늘 이미 공개된 글(scheduledAt 없음)이 있거나 오늘 이미 1편을 발행/예약한 실행 기록이 있으면 같은 날 두 번 쓰지 않는다.
    const upcomingCount = countUpcomingScheduledPosts(posts, now);
    if (mode === 'auto' && !publishNow && upcomingCount >= SCHEDULE_BUFFER_TARGET) {
      return recordAndReturn({
        date,
        startedAt,
        outcome: 'buffer-full',
        upcomingCount,
      });
    }
    const hasLiveToday = posts.some((p) => p?.date === date && !p?.scheduledAt);
    const hasPublishedRunToday = (await d.readRuns(blogDir)).some(
      (r) => r?.date === date && r?.outcome === 'published',
    );
    if (hasLiveToday || hasPublishedRunToday) {
      return recordAndReturn({date, startedAt, outcome: 'already-posted-today'});
    }
  }

  let draft;
  let topicId;
  let absDraftPath;
  let token = null;
  // 이번 실행에서 글쓰기 AI로 새로 쓴 초안일 때만 탈락 시 1번 고쳐 쓴다(2026-11-27 시험: 오탐·실수 한 번에 탈락 방지).
  let rewriteCtx = null;

  if (mode === 'publish-draft') {
    if (!draftPath) {
      return recordAndReturn({date, startedAt, outcome: 'rejected', reasons: ['draftPath가 필요합니다.']});
    }
    absDraftPath = path.resolve(projectDir, draftPath);
    try {
      draft = JSON.parse(await readFile(absDraftPath, 'utf8'));
    } catch (err) {
      return recordAndReturn({
        date,
        startedAt,
        outcome: 'rejected',
        reasons: [`초안 파일을 읽지 못했습니다: ${err.message}`],
      });
    }
    topicId = draft?.topicId || path.basename(absDraftPath, '.json');
    token = await d.getBlogAccessToken({projectDir});
    if (!token) {
      return recordAndReturn({
        date,
        startedAt,
        outcome: 'auth-failed',
        topicId,
        reasons: ['구글 블로그 인증 토큰이 없거나 갱신에 실패했습니다.'],
      });
    }
  } else {
    const queue = await d.readQueue(blogDir);
    if (!queue.length) {
      return recordAndReturn({date, startedAt, outcome: 'queue-empty'});
    }
    const priorRuns = await d.readRuns(blogDir);
    const trendsCache = topicPick ? null : await d.readTrendsCache(projectDir);
    const picked = pickNextQueueTopic(queue, {
      topicPick,
      trendsCache,
      now,
      skipPromoteTopicIds: collectTrailingDeferredTopics(priorRuns),
    });
    const topic = picked.topic;
    if (!topic) {
      return recordAndReturn({date, startedAt, outcome: 'topic-not-in-queue', reasons: [`대기열에 없는 주제입니다: ${topicPick}`]});
    }
    topicId = topic.topicId;

    if (mode === 'auto') {
      token = await d.getBlogAccessToken({projectDir});
      if (!token) {
        return recordAndReturn({
          date,
          startedAt,
          outcome: 'auth-failed',
          topicId,
          reasons: ['구글 블로그 인증 토큰이 없거나 갱신에 실패했습니다.'],
        });
      }
    }

    const relDraftPath = draftPath || path.posix.join('data/blog/drafts', `${topicId}.json`);
    absDraftPath = path.resolve(projectDir, relDraftPath);
    // 앞선 실행이 그림 단계에서 멈췄다면 글을 다시 쓰지 않고 남은 초안으로 그림부터 다시 한다(설계 C절).
    // 다른 PC의 other-pc-ran·pull-failed 등 글쓰기 전에 쉰 기록은 이어받기 판단에서 건너뛴다(2026-12-15 bug-20261215-6).
    const lastRun = priorRuns.filter((r) => !NON_PROGRESS_OUTCOMES.has(r?.outcome)).pop();
    let resumed = null;
    if (lastRun?.outcome === 'image-deferred' && lastRun.topicId === topicId && existsSync(absDraftPath)) {
      try {
        resumed = JSON.parse(await readFile(absDraftPath, 'utf8'));
      } catch {
        resumed = null;
      }
    }
    if (resumed) {
      draft = resumed;
    } else {
      const fw = d.runBlogPreWriteFirewall({
        html: topic?.referenceHtml || topic?.referenceText || '',
        topic: topicId,
        keyword: topic?.targetKeyword || topic?.searchQuery || topic?.title || '',
        sourceHints: topic?.sourceHints || [],
        existingSlugsOrTopics: posts.flatMap((p) => [p?.topicId, p?.title, p?.targetKeyword]).filter(Boolean),
      });
      const cann = findKeywordCannibalization({targetKeyword: topic?.targetKeyword || '', topicId, existingPosts: posts});
      if (!fw.ok || cann.conflict) {
        return recordAndReturn({
          date,
          startedAt,
          outcome: 'firewall-blocked',
          topicId,
          reasons: [...(fw.errors || []), ...(cann.conflict ? [cann.reason] : [])],
        });
      }
      const exe = d.resolveClaudeExe();
      // 90일 캐시가 비어 있으면 상위 글 빈틈 3개를 비치명적으로 보충한다(키 없음·월 상한 시 안전 건너뜀).
      try {
        const gapQuery = topic?.targetKeyword || topic?.searchQuery || topic?.title || '';
        if (gapQuery && typeof d.ensureTopicGaps === 'function') {
          await d.ensureTopicGaps({projectDir, topicId, query: gapQuery, domain: 'tech', now});
        }
      } catch {
        // 빈틈 수집 실패가 글쓰기를 막지 않는다.
      }
      const recentBriefs = posts.slice(-5).map((p) => p?.hero?.brief).filter(Boolean); // allow-literal: 설계 C절 최근 설계도 5개
      const pillar1Context = (d.getPillar1ChannelKeywords || getPillar1ChannelKeywords)(projectDir, '가전블로그');
      const nextReadPlan = planNextRead(projectDir, posts, topicId, topic?.cluster, now);
      const prompt = await d.buildWriterPrompt(topic, {
        posts, draftPath: relDraftPath, recentBriefs, pillar1Context, now, projectDir,
        ...(nextReadPlan.candidates.length ? {nextRead: nextReadPlan} : {}),
      });
      const writerRes = await d.runWriter({exe, prompt, draftPath: absDraftPath, cwd: projectDir, logPath: await writerLogPath(projectDir, date, topicId)});
      if (!writerRes?.ok) {
        return recordAndReturn({
          date,
          startedAt,
          outcome: 'writer-failed',
          topicId,
          reasons: [writerRes?.error || '글쓰기 실행에 실패했습니다.'],
        });
      }
      draft = writerRes.draft;
      rewriteCtx = {
        exe,
        prompt,
        topic,
        ...(writerRes.provider === 'gemini' ? {writerProvider: 'gemini', writerModel: writerRes.model} : {}),
      };
    }
    if (draft?.topicId) topicId = draft.topicId;
  }

  // 쿠팡 링크 단계와 글 점검을 한 번 거친다. 결과: deferred | rejected | ok
  const evaluateDraft = async () => {
    const productRes = await resolveProductLink(draft, absDraftPath, d);
    if (!productRes.ok) {
      return {kind: 'deferred', reasons: [productRes.reason]};
    }
    const productLink = productRes.productLink;
    // 2026-11-25 사용자 결정: 해결·구매 전 확인 글은 쿠팡 링크 1개 이상, 정보 설명형(info) 글은 링크 없이 게시 가능
    const queueTopic = (await d.readQueue(blogDir)).find((t) => t?.topicId === topicId) || null;
    const topicKind = queueTopic?.kind;
    if (!productLink && topicKind !== 'info') {
      return {
        kind: 'deferred',
        reasons: ['해결·구매 전 확인 글에는 도움이 되는 쿠팡 링크가 1개 이상 필요합니다(상품을 찾지 못했거나 product가 비어 있습니다).'],
      };
    }

    const check = await d.checkTechPost(draft, {posts, topic: queueTopic});
    const textHtml = d.renderPostHtml(draft, {productLink});
    const textHtmlProblems = d.checkRenderedHtml(textHtml);
    const allProblems = [...(check?.problems || []), ...(textHtmlProblems || [])];

    if (check?.ok === false || allProblems.length > 0) {
      const reasons = allProblems.map((p) => (typeof p === 'string' ? p : p?.text || p?.id)).filter(Boolean);
      if (reasons.length === 0) reasons.push('초안 점검에 실패했습니다.');
      return {kind: 'rejected', reasons};
    }
    return {kind: 'ok', productLink};
  };

  let extra = rewriteCtx?.writerProvider
    ? {writerProvider: rewriteCtx.writerProvider, writerModel: rewriteCtx.writerModel}
    : {};
  let evalRes = await evaluateDraft();
  if (evalRes.kind === 'rejected' && rewriteCtx) {
    const firstReasons = evalRes.reasons;
    // 다시 쓰기는 조사부터 새로 하면 10분 한도를 넘는다(2026-11-27 실제 시험: writer-failed 시간 초과).
    // runWriter가 초안 파일을 지우고 시작하므로 앞 초안 전체를 프롬프트에 넣고, 걸린 부분만 고치게 한다.
    const rewritePrompt = [
      rewriteCtx.prompt,
      '',
      '앞 초안이 아래 이유로 점검에서 탈락했다. 이유를 모두 고쳐 같은 파일에 다시 써라.',
      ...firstReasons.map((r) => `- ${r}`),
      '',
      '웹 검색·새 조사는 하지 마라. 아래 앞 초안에서 위 이유에 해당하는 부분만 고치고, 나머지 내용·출처·인용문은 그대로 둔 채 같은 JSON 형식으로 같은 파일에 Write 하라.',
      '앞 초안:',
      JSON.stringify(draft, null, 2),
    ].join('\n');
    const rewriteRes = await d.runWriter({exe: rewriteCtx.exe, prompt: rewritePrompt, draftPath: absDraftPath, cwd: projectDir, logPath: await writerLogPath(projectDir, date, `${topicId}-rewrite`)});
    if (!rewriteRes?.ok) {
      return recordAndReturn({
        date,
        startedAt,
        outcome: 'writer-failed',
        topicId,
        reasons: [rewriteRes?.error || '글쓰기 실행에 실패했습니다.'],
        rewrites: 1,
        firstReasons,
      });
    }
    draft = rewriteRes.draft;
    if (draft?.topicId) topicId = draft.topicId;
    extra = {rewrites: 1, firstReasons};
    evalRes = await evaluateDraft();
  }

  // 링크 때문에 미룬 글감은 대기열에서 빼지 않고 맨 뒤로 보낸다(무인 실행에서만).
  // 맨 앞에 두면 다음 실행이 같은 글감을 다시 쓰고 또 미루기를 끝없이 되풀이한다(2026-11-26 스케줄러 시험에서 발견).
  if (evalRes.kind === 'deferred') {
    if (mode === 'auto') await d.rotateQueue(blogDir, topicId);
    return recordAndReturn({date, startedAt, outcome: 'deferred', topicId, reasons: evalRes.reasons, ...extra});
  }
  if (evalRes.kind === 'rejected') {
    const reasons = evalRes.reasons;
    const priorRuns = await d.readRuns(blogDir);
    const rec = annotate({date, startedAt, outcome: 'rejected', topicId, reasons, ...extra});
    await d.appendRun(blogDir, rec);
    if (countTrailingRejects([...priorRuns, rec]) >= MAX_CONSECUTIVE_REJECTS) {
      await d.writePause(blogDir, `점검 실패 ${MAX_CONSECUTIVE_REJECTS}회 연속: ${reasons.join('; ')}`, now);
    }
    return syncAfter(rec);
  }

  // 기계 검사(사실·출처·AI 티·안전선)를 통과한 새 초안만 독자 눈으로 딱 1회 검수한다(2026-11-28 사용자 확정).
  // 검수 실행이 실패하거나 수정본이 기계 검사를 깨뜨리면, 이미 검증된 앞 초안으로 안전하게 진행한다.
  if (rewriteCtx) {
    const recentTitles = posts.slice(-15).map((p) => p?.title).filter(Boolean); // allow-literal: 제목 반복 확인용 최근 제목 15개
    let reviewRes;
    try {
      reviewRes = await d.reviewBlogDraft({
        draft,
        topic: rewriteCtx.topic,
        recentTitles,
        blog: 'tech',
        exe: rewriteCtx.exe,
      });
    } catch (err) {
      reviewRes = {ok: false, error: err?.message || String(err)};
    }

    const reviewProviderMeta = reviewRes?.provider === 'gemini'
      ? {provider: 'gemini', model: reviewRes.model}
      : {};
    if (!reviewRes?.ok) {
      extra = {
        ...extra,
        readerReview: {
          verdict: 'error',
          revised: false,
          error: String(reviewRes?.error || '독자 눈 검수에 실패했습니다.').slice(0, PULL_ERROR_MAX_CHARS),
        },
      };
    } else if (reviewRes.verdict === 'revise' && Array.isArray(reviewRes.issues) && reviewRes.issues.length > 0) {
      const verifiedDraft = draft;
      const verifiedEval = evalRes;
      const revisionPrompt = buildReaderRevisionPrompt({basePrompt: rewriteCtx.prompt, draft, review: reviewRes});
      const revRes = await d.runWriter({
        exe: rewriteCtx.exe,
        prompt: revisionPrompt,
        draftPath: absDraftPath,
        cwd: projectDir,
        logPath: await writerLogPath(projectDir, date, `${topicId}-reader-revise`),
      });
      if (!revRes?.ok) {
        await persistDraft(absDraftPath, verifiedDraft);
        extra = {
          ...extra,
          readerReview: {
            verdict: 'revise',
            summary: reviewRes.summary || '',
            issueCount: reviewRes.issues.length,
            revised: false,
            fallbackReason: String(revRes?.error || '독자 눈 수정 실행 실패').slice(0, PULL_ERROR_MAX_CHARS),
            ...reviewProviderMeta,
          },
        };
      } else {
        draft = revRes.draft;
        if (draft?.topicId) topicId = draft.topicId;
        const revisedEval = await evaluateDraft();
        if (revisedEval.kind === 'ok') {
          evalRes = revisedEval;
          extra = {
            ...extra,
            readerReview: {
              verdict: 'revise',
              summary: reviewRes.summary || '',
              issueCount: reviewRes.issues.length,
              revised: true,
              ...reviewProviderMeta,
            },
          };
        } else {
          draft = verifiedDraft;
          if (draft?.topicId) topicId = draft.topicId;
          await persistDraft(absDraftPath, verifiedDraft);
          evalRes = verifiedEval;
          extra = {
            ...extra,
            readerReview: {
              verdict: 'revise',
              summary: reviewRes.summary || '',
              issueCount: reviewRes.issues.length,
              revised: false,
              fallbackReason: (revisedEval.reasons || ['수정본이 기계 검사에서 탈락했습니다.']).join('; ').slice(0, PULL_ERROR_MAX_CHARS),
              ...reviewProviderMeta,
            },
          };
        }
      }
    } else {
      extra = {
        ...extra,
        readerReview: {
          verdict: 'pass',
          summary: reviewRes.summary || '',
          issueCount: 0,
          revised: false,
          ...reviewProviderMeta,
        },
      };
    }
  }
  const productLink = evalRes.productLink;

  // 글이 점검을 통과했을 때만 그림 한도를 쓴다(설계 C절). 그림이 실패한 날은 게시를 미룬다.
  const blogId = await resolveTechBlogId(projectDir, d.blogId);
  let englishPosts = [];
  try {
    const enPath = path.join(blogDir, 'english-posts.json');
    if (existsSync(enPath)) englishPosts = JSON.parse(await readFile(enPath, 'utf8'));
  } catch {
    englishPosts = [];
  }
  const recentHashes = collectCrossBlogHeroHashes({techPosts: posts, englishPosts});
  const heroRes = await d.produceHero({draft, topicId, mode, projectDir, blogId, token, recentHashes});
  if (!heroRes?.ok) {
    const priorRuns = await d.readRuns(blogDir);
    const rec = annotate({
      date,
      startedAt,
      outcome: 'image-deferred',
      topicId,
      reasons: heroRes?.reasons || ['대표 그림을 만들지 못했습니다.'],
      ...extra,
    });
    await d.appendRun(blogDir, rec);
    if (mode !== 'preview' && countTrailingRejects([...priorRuns, rec], 'image-deferred') >= MAX_CONSECUTIVE_REJECTS) {
      await d.writePause(blogDir, `대표 그림 실패 ${MAX_CONSECUTIVE_REJECTS}회 연속: ${rec.reasons.join('; ')}`, now);
    }
    return syncAfter(rec);
  }
  const hero = heroRes.hero;
  // 이어 읽기 연결 블록(2026-12-12 묶음 2): 문장이 없거나 검사에 걸리면 본문 속 문장은 빼고 글 끝 목록만, 그것도 안 되면 전부 빼고 계속한다.
  const queueTopicForCluster = (await d.readQueue(blogDir)).find((t) => t?.topicId === topicId) || null;
  const nextReadPlan = planNextRead(projectDir, posts, topicId, queueTopicForCluster?.cluster ?? draft?.cluster, now);
  // 연결 문장도 본문과 같은 글 검사(써 본 척·금지어·AI 티 71규칙)를 한 줄씩 거친다(12/12 검수 지적 1).
  const nextReadBlocks = await buildCheckedNextReadBlocks({
    draftLines: draft?.nextRead,
    checkLine: d.checkReaderLine,
    candidates: nextReadPlan.candidates,
    variant: nextReadPlan.variant,
    blogHost: nextReadPlan.blogHost,
  });
  const baseHtml = d.renderPostHtml(draft, {productLink, hero});
  const nextReadHtml = injectNextRead(baseHtml, nextReadBlocks);
  const nextReadSkipped = nextReadBlocks.skipped;
  if (nextReadSkipped.length) extra = {...extra, nextReadSkipped};
  // 글 속 광고 자리(2026-12-12 묶음 1): 광고가 먼저다(12/13 고침, 논의 우선순위 묶음 1 > 묶음 2). 광고 자리를 먼저 정하고 이어 읽기 문장은
  // 광고를 잃지 않는 제목 앞으로 밀거나 뺀다(placeNextReadWithAds, 뺀 이유는 nextReadDropped). 설정을 못 읽거나 검사에 걸린 광고는 그 광고만 빼고 발행은 계속한다(이유는 adsSkipped).
  let adsPlaced = [];
  let html = nextReadHtml;
  let recordedNextRead = nextReadBlocks;
  try {
    const adUnits = loadAdUnits('tech', projectDir);
    if (!adUnits.live) {
      // 실제 반영 스위치가 꺼져 있으면 광고 없이 발행(12/12: 다른 AI 검사 1회 통과 뒤 blogs.json tech.adsense.inArticleLive를 켠다).
      extra = {...extra, adsSkipped: ['글 속 광고 스위치(data/blog/blogs.json tech.adsense.inArticleLive)가 꺼져 있어 광고를 넣지 않았습니다.']};
    } else {
      const adRes = placeNextReadWithAds(baseHtml, nextReadBlocks, {blog: 'tech', topicId, units: adUnits});
      html = adRes.html;
      adsPlaced = adRes.placed;
      if (adRes.adsSkipped.length) extra = {...extra, adsSkipped: adRes.adsSkipped};
      if (adRes.dropped.length) extra = {...extra, nextReadDropped: adRes.dropped};
      recordedNextRead = {...nextReadBlocks, inline: adRes.kept.inline ? nextReadBlocks.inline : [], end: adRes.kept.end ? nextReadBlocks.end : []};
    }
  } catch (err) {
    extra = {...extra, adsSkipped: [`광고 단위 설정을 읽지 못해 광고를 넣지 않았습니다: ${String(err?.message || err).slice(0, PULL_ERROR_MAX_CHARS)}`]};
  }
  const finalProblems = d.checkRenderedHtml(html, heroRes.local ? {} : {hero});
  if (finalProblems.length > 0) {
    const reasons = finalProblems.map((p) => (typeof p === 'string' ? p : p?.text || p?.id)).filter(Boolean);
    return recordAndReturn({date, startedAt, outcome: 'rejected', topicId, reasons, ...extra});
  }

  if (mode === 'preview') {
    const previewDir = path.join(projectDir, 'output', 'blog', 'preview');
    const previewPath = path.join(previewDir, `${topicId}.html`);
    await mkdir(previewDir, {recursive: true});
    await writeFile(previewPath, html, 'utf8');
    return recordAndReturn({date, startedAt, outcome: 'preview', topicId, previewPath, ...extra});
  }

  const slot = publishNow
    ? null
    : (publishDate
      ? {date: kstDate(new Date(publishDate)), publishDate}
      : computeNextPublishSlot({now, posts}));
  const scheduledAt = slot?.publishDate || null;
  const postDate = slot?.date || date;

  // 올리기 직전 블로거에 오늘 올라간 공개 글과 이미 예약된 글(같은 날짜·제목·슬러그)이 있는지 직접 확인한다(무인 실행).
  if (mode === 'auto' && !allowSecondToday) {
    let liveToday = [];
    try {
      liveToday = (await d.listTodayLivePosts({token, blogId, date})) || [];
    } catch {
      liveCheckFailed = true;
    }
    if (liveToday.length > 0) {
      return recordAndReturn({
        date,
        startedAt,
        outcome: 'already-posted-today',
        topicId,
        reasons: [`블로거에 오늘 올라간 글이 이미 있습니다: ${liveToday[0]?.title || liveToday[0]?.url || ''}`],
        ...extra,
      });
    }

    let scheduledList = [];
    try {
      scheduledList = (await d.listScheduledPosts({token, blogId})) || [];
    } catch {
      scheduledCheckFailed = true;
    }
    const targetTitleKey = squash(draft?.title);
    const targetSlug = toPermalinkSlug(topicId);
    const dupScheduled = scheduledList.find((p) => {
      const pDate = p?.published && !Number.isNaN(Date.parse(p.published)) ? kstDate(new Date(p.published)) : null;
      const sameSlot = Boolean(scheduledAt && pDate && pDate === postDate);
      const sameTitle = Boolean(targetTitleKey && squash(p?.title) === targetTitleKey);
      const sameSlug = Boolean(targetSlug && String(p?.url || '').includes(`/${targetSlug}`));
      return sameSlot || sameTitle || sameSlug;
    });
    if (dupScheduled) {
      return recordAndReturn({
        date,
        startedAt,
        outcome: 'already-scheduled',
        topicId,
        reasons: [`블로거에 같은 날짜·주제 예약 글이 이미 있습니다: ${dupScheduled.title || dupScheduled.url || dupScheduled.id}`],
        ...extra,
      });
    }
  }

  // 임시 글로 만든 뒤 글 주소(topicId)·검색 설명을 넣고 예약(또는 즉시) 게시한다(2026-11-27 주소·설명 / 2026-11-28 저녁 8시 예약 기본).
  // 넣기가 실패해도 게시는 하고 경고만 남긴다(자동 주소·본문 첫 줄 설명으로 나간다).
  const created = await d.publishToBlogger({
    blogId,
    title: draft.title,
    html,
    labels: draft.labels || [],
    token,
    isDraft: true,
  });
  const settingsWarnings = [];
  const slug = toPermalinkSlug(topicId);
  try {
    await d.applyPostSettings({blogId, postId: created.postId, permalink: slug, description: draft.description});
  } catch (err) {
    settingsWarnings.push(`글 주소·검색 설명을 넣지 못했습니다: ${String(err?.message || err).slice(0, PULL_ERROR_MAX_CHARS)}`);
  }
  const published = await d.publishDraft({
    blogId,
    postId: created.postId,
    token,
    ...(scheduledAt ? {publishDate: scheduledAt} : {}),
  });
  if (slug && !String(published.url || '').includes(`/${slug}`)) {
    settingsWarnings.push(`글 주소가 정한 이름(${slug})과 다릅니다: ${published.url}`);
  }
  // 미래 예약 글은 공개 시각 전에는 외부 주소가 404이므로 바깥 열기 확인을 건너뛰고, 예약 직전 checkRenderedHtml 통과로 갈음한다.
  const live = scheduledAt ? {ok: true, skipped: 'scheduled'} : await d.verifyLive(published.url);
  const liveWarnings = [
    ...settingsWarnings,
    ...(!live?.ok ? (live?.problems || []).map((p) => (typeof p === 'string' ? p : p?.text || p?.id)).filter(Boolean) : []),
  ];

  // 갈래는 다음 글이 같은 갈래 옛 글로 링크할 후보를 고르는 데 쓴다(2026-11-27 사용자: 새 글에서만 옛 글로 잇기).
  const cluster = (await d.readQueue(blogDir)).find((t) => t?.topicId === topicId)?.cluster || null;
  const knowledgeCardIds = [
    ...(Array.isArray(draft.knowledgeCardRefs) ? draft.knowledgeCardRefs : []),
    ...(Array.isArray(draft.drawerRefs) ? draft.drawerRefs : []),
  ].map((r) => (typeof r === 'string' ? r : r?.id)).filter(Boolean);
  await d.appendPost(blogDir, {
    date: postDate,
    ...(scheduledAt ? {scheduledAt, status: 'scheduled'} : {}),
    topicId,
    cluster,
    title: draft.title,
    url: published.url,
    postId: published.postId,
    sources: (draft.sources || []).map((s) => s?.url).filter(Boolean),
    productUrl: productLink?.shortenUrl || null,
    description: draft.description || null,
    hero: {url: hero.url, hash: hero.hash, brief: hero.brief},
    ...(knowledgeCardIds.length ? {knowledgeCardIds} : {}),
    ...(recordedNextRead.inline.length || recordedNextRead.end.length
      ? {nextRead: {variant: recordedNextRead.variant, inline: recordedNextRead.inline, end: recordedNextRead.end}}
      : {}),
    ...(adsPlaced.length ? {ads: {letters: adsPlaced.map((p) => p.letter), at: new Date(now).toISOString()}} : {}),
  });
  await d.shiftQueue(blogDir, topicId);

  const rec = annotate({
    date,
    startedAt,
    outcome: 'published',
    topicId,
    postId: published.postId,
    url: published.url,
    ...(scheduledAt ? {scheduledAt, publishDate: postDate} : {}),
    liveVerified: scheduledAt ? false : Boolean(live?.ok),
    ...(liveWarnings.length ? {reasons: liveWarnings} : {}),
    ...extra,
  });
  await d.appendRun(blogDir, rec);
  return syncAfter(rec);
}

/** 미래 예약 글이 targetCount(기본 3편)가 될 때까지 다음 빈 월·수·금 저녁 8시로 순차 예약한다. */
export async function fillScheduleBuffer({
  projectDir = process.cwd(),
  now = new Date(),
  targetCount = SCHEDULE_BUFFER_TARGET,
  deps = {},
} = {}) {
  const d = buildDeps(deps);
  const blogDir = path.join(projectDir, 'data', 'blog');
  const results = [];
  const cap = Math.max(0, Math.min(10, Number(targetCount) || 0)); // allow-literal: 한 번에 최대 10편 안전 상한
  for (let i = 0; i < cap; i += 1) {
    const posts = await d.readPosts(blogDir);
    if (countUpcomingScheduledPosts(posts, now) >= cap) break;
    const res = await runTechOnce({
      projectDir,
      now,
      mode: 'auto',
      forceDay: true,
      allowSecondToday: true,
      publishNow: false,
      deps,
    });
    results.push(res);
    if (res.outcome !== 'published') break;
  }
  return results;
}

function parseCliArgs(argv) {
  let mode = 'auto';
  let draftPath;
  let forceDay = false;
  let allowSecondToday = false;
  let topicPick = null;
  let publishNow = false;
  let publishDate = null;
  let fillBuffer = 0;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--preview') {
      mode = 'preview';
    } else if (arg === '--force-day') {
      forceDay = true;
    } else if (arg === '--allow-second-today') {
      allowSecondToday = true;
    } else if (arg === '--publish-now') {
      publishNow = true;
    } else if (arg === '--publish-date') {
      publishDate = argv[i + 1];
      i += 1;
      if (!publishDate) throw new Error('--publish-date 뒤에 ISO 시각이 필요합니다.');
    } else if (arg === '--fill-buffer') {
      fillBuffer = Number(argv[i + 1] || SCHEDULE_BUFFER_TARGET);
      if (argv[i + 1] && !argv[i + 1].startsWith('--')) i += 1;
    } else if (arg === '--topic') {
      topicPick = argv[i + 1];
      i += 1;
      if (!topicPick) throw new Error('--topic 뒤에 topicId가 필요합니다.');
    } else if (arg === '--publish-draft') {
      mode = 'publish-draft';
      draftPath = argv[i + 1];
      i += 1;
      if (!draftPath) throw new Error('--publish-draft 뒤에 초안 파일 경로가 필요합니다.');
    } else if (arg.startsWith('--publish-draft=')) {
      mode = 'publish-draft';
      draftPath = arg.slice('--publish-draft='.length);
      if (!draftPath) throw new Error('--publish-draft= 뒤에 초안 파일 경로가 필요합니다.');
    } else {
      throw new Error(`알 수 없는 인자입니다: ${arg}`);
    }
  }
  return {mode, draftPath, forceDay, allowSecondToday, topicPick, publishNow, publishDate, fillBuffer};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // 작업 스케줄러는 화면 출력을 남기지 않으므로 끝날 때마다 PC 로컬 기록에 한 줄 남긴다(2026-12-14, bug-20261214-3, tech-run-log.mjs).
  let logMode = process.argv.slice(2).length ? 'manual' : 'auto';
  try {
    const opts = parseCliArgs(process.argv.slice(2));
    logMode = opts.fillBuffer > 0 ? 'fill-buffer' : opts.mode;
    const result = opts.fillBuffer > 0
      ? await fillScheduleBuffer({targetCount: opts.fillBuffer})
      : await runTechOnce(opts);
    appendTechRunLog(buildTechRunLogEntry({mode: logMode, result}));
    console.log(JSON.stringify(result, null, 2));
  } catch (err) {
    appendTechRunLog(buildTechRunLogEntry({mode: logMode, error: err}));
    console.error(err?.stack || err?.message || String(err));
    process.exitCode = 1;
  }
}
