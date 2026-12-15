// 4채널(유튜브 롱폼·쇼츠, 가전 블로그, 영어 블로그, 커뮤니티) 통합 발행 달력 집계 모듈.
// 원칙: 실제 파일·모듈 규칙에서만 읽으며, 없는 파일·깨진 JSON은 그 채널만 빼고 missingSources에 적는다.
import {existsSync, readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {
  DEFAULT_PUBLISH_HOUR_KST,
  WRITING_WEEKDAYS,
  computeNextPublishSlot,
} from './blog/tech-run.mjs';

const DEFAULT_PAST_DAYS = 14; // allow-literal: 달력 기본 과거 조회 창(일)
const DEFAULT_FUTURE_DAYS = 45; // allow-literal: 달력 기본 미래 조회 창(일)
const KST_OFFSET_MS = 9 * 60 * 60 * 1000; // allow-literal: 한국 표준시 UTC+9 오프셋
const COMMUNITY_TITLE_MAX_CHARS = 80; // allow-literal: 커뮤니티 글 첫 줄 요약 길이 상한

const CATALOG_REL = 'data/youtube/catalog.json';
const YT_RULES_REL = 'data/youtube/publish-rules.json';
const TECH_POSTS_REL = 'data/blog/tech-posts.json';
const ENG_POSTS_REL = 'data/blog/english-posts.json';
const COMMUNITY_POSTS_REL = 'data/youtube/community-posts.json';

function readJsonSource(projectDir, relPath, missingSources) {
  const fullPath = join(projectDir, relPath);
  if (!existsSync(fullPath)) {
    missingSources.push(relPath);
    return null;
  }
  try {
    const raw = readFileSync(fullPath, 'utf8').replace(/^\uFEFF/, '');
    return JSON.parse(raw);
  } catch {
    missingSources.push(relPath);
    return null;
  }
}

function readJsonSilent(filePath) {
  if (!filePath || !existsSync(filePath)) return null;
  try {
    return JSON.parse(readFileSync(filePath, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    return null;
  }
}

function parseKstTimestampMs(raw) {
  if (!raw) return null;
  const s = String(raw).trim();
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    const ms = Date.parse(`${s}T00:00:00+09:00`);
    return Number.isFinite(ms) ? ms : null;
  }
  const ms = Date.parse(s);
  return Number.isFinite(ms) ? ms : null;
}

function toKstIso(ms) {
  const d = new Date(ms + KST_OFFSET_MS);
  return `${d.toISOString().slice(0, 19)}+09:00`;
}

function toKstDateString(date) {
  const ms = date instanceof Date ? date.getTime() : Number(date);
  return new Date(ms + KST_OFFSET_MS).toISOString().slice(0, 10);
}

function addDaysIso(dateIso, days) {
  const dt = new Date(`${dateIso}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

function loadFallbackPlanKeysByVideoId(projectDir) {
  const map = new Map();
  const sheetsDir = join(projectDir, 'data', 'youtube', 'transform-sheets');
  const pkgRoot = join(projectDir, 'output', 'upload-packages');
  const pkgVideoToSlug = new Map();
  if (existsSync(pkgRoot)) {
    for (const ent of readdirSync(pkgRoot, {withFileTypes: true})) {
      if (!ent.isDirectory()) continue;
      const st = readJsonSilent(join(pkgRoot, ent.name, 'status.json'))
        || readJsonSilent(join(pkgRoot, ent.name, 'shorts-status.json'));
      if (st?.videoId) pkgVideoToSlug.set(st.videoId, ent.name);
    }
  }
  const ledger = readJsonSilent(join(projectDir, 'data', 'youtube', 'episode-ledger.json'));
  const ledgerRows = Array.isArray(ledger?.rows) ? ledger.rows : [];
  const ledgerByFolder = new Map();
  const ledgerByVideoId = new Map();
  for (const r of ledgerRows) {
    if (r?.folder && r.folder !== '기록 없음') ledgerByFolder.set(r.folder, r);
    if (r?.videoId) ledgerByVideoId.set(r.videoId, r);
  }
  if (existsSync(sheetsDir)) {
    for (const f of readdirSync(sheetsDir).filter((x) => x.endsWith('.json'))) {
      const sheet = readJsonSilent(join(sheetsDir, f));
      if (!sheet) continue;
      const sheetRouteId = String(sheet.episodeId || sheet.sourceVideoId || '').trim();
      if (!sheetRouteId) continue;
      const sheetPubVid = sheet.publishedVideoId || sheet.videoId || null;
      const ledgerRow = ledgerByFolder.get(sheetRouteId)
        || (sheetPubVid ? ledgerByVideoId.get(sheetPubVid) : null)
        || null;
      const slug = (ledgerRow?.folder && ledgerRow.folder !== '기록 없음') ? ledgerRow.folder : sheetRouteId;
      const vid = ledgerRow?.videoId || sheetPubVid || null;
      if (vid && !map.has(vid)) map.set(vid, `yt:${slug}`);
    }
  }
  for (const r of ledgerRows) {
    if (!r?.videoId || map.has(r.videoId)) continue;
    const slug = (r.folder && r.folder !== '기록 없음') ? r.folder : r.videoId;
    map.set(r.videoId, `yt:${slug}`);
  }
  for (const [vid, slug] of pkgVideoToSlug.entries()) {
    if (!map.has(vid)) map.set(vid, `yt:${slug}`);
  }
  return map;
}

function buildCommunityTitle(post) {
  if (post?.title && String(post.title).trim()) return String(post.title).trim();
  const firstLine = String(post?.content || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find(Boolean);
  if (!firstLine) return post?.id || '커뮤니티 글';
  return firstLine.length > COMMUNITY_TITLE_MAX_CHARS
    ? `${firstLine.slice(0, COMMUNITY_TITLE_MAX_CHARS - 1)}…`
    : firstLine;
}

function collectYoutubeEntries(catalogRaw, nowMs, planKeyByVideoId) {
  const videos = Array.isArray(catalogRaw) ? catalogRaw : catalogRaw?.videos;
  const out = [];
  for (const v of videos) {
    if (!v) continue;
    const privacy = String(v.privacyStatus || '').toLowerCase();
    let rawAt = null;
    let status = null;
    if (v.scheduledPublishAt && privacy !== 'public') {
      rawAt = v.scheduledPublishAt;
      status = 'scheduled';
    } else if ((!privacy || privacy === 'public') && v.publishedAt) {
      rawAt = v.publishedAt;
      const pubMs = parseKstTimestampMs(rawAt);
      status = pubMs != null && pubMs > nowMs ? 'scheduled' : 'published';
    } else {
      continue;
    }
    const ms = parseKstTimestampMs(rawAt);
    if (ms == null) continue;
    const at = toKstIso(ms);
    const isShorts = String(v.format || '').toUpperCase() === 'SHORTS';
    const videoId = v.videoId || null;
    out.push({
      at,
      dateKst: at.slice(0, 10),
      channel: isShorts ? 'youtube-shorts' : 'youtube-longform',
      channelLabel: isShorts ? '📱 쇼츠' : '🎬 롱폼',
      status,
      title: v.title || videoId || '(제목 없음)',
      planKey: videoId ? (planKeyByVideoId.get(videoId) || null) : null,
      url: v.url || (videoId ? `https://youtu.be/${encodeURIComponent(videoId)}` : null),
      source: CATALOG_REL,
    });
  }
  return out;
}

function collectBlogEntries(posts, {channel, channelLabel, planPrefix, source, nowMs}) {
  const out = [];
  for (const p of posts) {
    if (!p) continue;
    const stRaw = String(p.status || '').toLowerCase();
    if (stRaw === 'candidate' || stRaw === 'draft') continue;
    const rawAt = p.scheduledAt || p.date || null;
    const ms = parseKstTimestampMs(rawAt);
    if (ms == null) continue;
    let status = 'published';
    if (p.scheduledAt) {
      status = ms > nowMs ? 'scheduled' : 'published';
    } else if (stRaw === 'scheduled' && ms > nowMs) {
      status = 'scheduled';
    }
    const at = toKstIso(ms);
    out.push({
      at,
      dateKst: at.slice(0, 10),
      channel,
      channelLabel,
      status,
      title: p.title || p.topicId || '(제목 없음)',
      planKey: p.topicId ? `${planPrefix}:${p.topicId}` : null,
      url: p.url || null,
      source,
    });
  }
  return out;
}

function collectCommunityEntries(posts, nowMs, planKeyByVideoId) {
  const out = [];
  for (const c of posts) {
    if (!c) continue;
    const stRaw = String(c.status || '').toLowerCase();
    if (stRaw === 'candidate' || stRaw === 'draft') continue;
    // targetPublishDate가 실제 공개 목표 시각이며, scheduledAt은 예약을 기록한 시각이므로 쓰지 않는다.
    // 공개는 실제로 올라간 글(posted·published, 시각은 postedAt 먼저)과 유튜브에 예약을 건 글(scheduled)의 시각이 지난 것만이다.
    // queued는 새벽 자동 게시를 기다리는 글이라 시각이 지나도 공개로 치지 않는다(막히면 끝내 안 올라감, 12/15 검사 지적 1-1).
    const isPosted = stRaw === 'posted' || stRaw === 'published';
    if (!isPosted && stRaw !== 'scheduled' && stRaw !== 'queued') continue;
    const rawAt = (isPosted ? c.postedAt || c.publishedAt : null) || c.targetPublishDate || c.publishedAt || null;
    const ms = parseKstTimestampMs(rawAt);
    if (ms == null) continue;
    if (stRaw === 'queued' && ms <= nowMs) continue;
    const status = (isPosted || ms <= nowMs) ? 'published' : 'scheduled';
    const at = toKstIso(ms);
    const linkedVid = c.videoId || c.companionVideoId || c.sourceVideoId || c.relatedVideoId || null;
    const planKey = (linkedVid && planKeyByVideoId.get(linkedVid))
      || (c.episodeId ? `yt:${c.episodeId}` : null);
    out.push({
      at,
      dateKst: at.slice(0, 10),
      channel: 'community',
      channelLabel: '💬 커뮤니티',
      status,
      title: buildCommunityTitle(c),
      planKey,
      url: c.url || null,
      source: COMMUNITY_POSTS_REL,
    });
  }
  return out;
}

/** 4채널(유튜브·가전 블로그·영어 블로그·커뮤니티)의 최근·예정 발행 일정을 모아 날짜·시각 순으로 돌려준다. */
export function buildPublishCalendar(
  projectDir,
  {now = new Date(), pastDays = DEFAULT_PAST_DAYS, futureDays = DEFAULT_FUTURE_DAYS, planKeyByVideoId = null} = {},
) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const nowMs = nowDate.getTime();
  const todayKst = toKstDateString(nowDate);
  const windowStart = addDaysIso(todayKst, -pastDays);
  const windowEnd = addDaysIso(todayKst, futureDays);
  const missingSources = [];

  const resolvedPlanKeys = planKeyByVideoId instanceof Map
    ? planKeyByVideoId
    : loadFallbackPlanKeysByVideoId(projectDir);

  const rawEntries = [];

  // 1) YouTube
  const catalogRaw = readJsonSource(projectDir, CATALOG_REL, missingSources);
  if (catalogRaw != null) {
    if (Array.isArray(catalogRaw) || Array.isArray(catalogRaw?.videos)) {
      rawEntries.push(...collectYoutubeEntries(catalogRaw, nowMs, resolvedPlanKeys));
    } else {
      missingSources.push(CATALOG_REL);
    }
  }

  // 2) Tech Blog
  const techRaw = readJsonSource(projectDir, TECH_POSTS_REL, missingSources);
  const validTechPosts = Array.isArray(techRaw) ? techRaw : null;
  if (techRaw != null && !validTechPosts) {
    missingSources.push(TECH_POSTS_REL);
  }
  if (validTechPosts) {
    rawEntries.push(...collectBlogEntries(validTechPosts, {
      channel: 'tech-blog',
      channelLabel: '🔌 가전 블로그',
      planPrefix: 'tech',
      source: TECH_POSTS_REL,
      nowMs,
    }));
  }

  // 3) English Blog
  const engRaw = readJsonSource(projectDir, ENG_POSTS_REL, missingSources);
  if (engRaw != null) {
    if (Array.isArray(engRaw)) {
      rawEntries.push(...collectBlogEntries(engRaw, {
        channel: 'english-blog',
        channelLabel: '📘 영어 블로그',
        planPrefix: 'eng',
        source: ENG_POSTS_REL,
        nowMs,
      }));
    } else {
      missingSources.push(ENG_POSTS_REL);
    }
  }

  // 4) Community
  const commRaw = readJsonSource(projectDir, COMMUNITY_POSTS_REL, missingSources);
  if (commRaw != null) {
    const commPosts = Array.isArray(commRaw) ? commRaw : commRaw?.posts;
    if (Array.isArray(commPosts)) {
      rawEntries.push(...collectCommunityEntries(commPosts, nowMs, resolvedPlanKeys));
    } else {
      missingSources.push(COMMUNITY_POSTS_REL);
    }
  }

  // Rules
  const ytRulesRaw = readJsonSource(projectDir, YT_RULES_REL, missingSources);
  let youtubeRules = null;
  if (ytRulesRaw && typeof ytRulesRaw === 'object' && !Array.isArray(ytRulesRaw)) {
    youtubeRules = {
      autoUploadEnabled: Boolean(ytRulesRaw.autoUploadEnabled),
      publishTimeKst: ytRulesRaw.publishTimeKst || null,
      allowedDaysOfWeek: Array.isArray(ytRulesRaw.allowedDaysOfWeek) ? ytRulesRaw.allowedDaysOfWeek : null,
    };
  } else if (ytRulesRaw != null) {
    missingSources.push(YT_RULES_REL);
  }

  let nextPublishSlot = null;
  if (validTechPosts) {
    try {
      nextPublishSlot = computeNextPublishSlot({now: nowDate, posts: validTechPosts});
    } catch {
      nextPublishSlot = null;
    }
  }
  const techRules = {
    writingWeekdays: [...WRITING_WEEKDAYS],
    publishHourKst: DEFAULT_PUBLISH_HOUR_KST,
    nextPublishSlot,
  };

  const entries = rawEntries
    .filter((e) => e.dateKst >= windowStart && e.dateKst <= windowEnd)
    .sort((a, b) => a.at.localeCompare(b.at) || a.channel.localeCompare(b.channel) || a.title.localeCompare(b.title));

  return {
    generatedAt: nowDate.toISOString(),
    windowStart,
    windowEnd,
    entries,
    rules: {
      youtube: youtubeRules,
      tech: techRules,
    },
    missingSources,
  };
}
