// 매일 새벽 추천 후보 2~3개 + 권장 공개 시기를 뽑아 저장한다(2026-12-15, 논의 2026-12-14-plan-unified-planning-hub-and-auto-picks 묶음 3).
// - 제안 전용 모듈: 비교 시트·가전 대기열(tech-queue.json)·업로드를 자동으로 생성·수정하지 않는다.
// - 숫자 진실성: 없는 값은 null 또는 빈칸으로 두고 임의 기본값을 채우지 않는다.
//
// 실행: node scripts/planning-auto-picks.mjs

import {existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  AUDIENCE_NEEDS_REL,
  ITEMS_DIR_REL,
  isNonEducationalClip,
  loadHubAudienceNeeds,
  loadHubItems,
} from './pillar2-competitor-hub.mjs';
import {findTopicOverlaps} from './planning-firewall.mjs';
import {buildFromProject} from './next-episode-input.mjs';
import {SEASONAL_RISING_THRESHOLD, TRENDS_CACHE_REL_PATH} from './blog/naver-api-hub.mjs';
import {findKeywordCannibalization} from './blog/blog-store.mjs';
import {computeNextPublishSlot} from './blog/tech-run.mjs';

export const AUTO_PICKS_REL = 'data/planning/auto-picks.json';
export const ALLOWED_TECH_CLUSTERS = Object.freeze([
  '휴대폰 결제·교통카드·액세서리',
  '큰 가전 설치 전 확인',
]);
export const YOUTUBE_RECENT_DAYS = 30; // allow-literal: 최근 30일 경쟁 영상 선별 기준
export const YOUTUBE_MIN_OUTLIER_RATIO = 3; // allow-literal: 경쟁 허브 고배수 기준(3배 이상)
export const MIN_YOUTUBE_SAMPLE = 3; // allow-literal: 최근 30일 3배↑ 유효 경쟁 영상 최소 표본
export const MAX_YOUTUBE_PICKS = 2; // allow-literal: 유튜브 추천 후보 최대 수
export const MAX_TECH_PICKS = 1; // allow-literal: 가전 블로그 추천 후보 최대 수
export const MAX_ENGLISH_PICKS = 1; // allow-literal: 영어 블로그 추천 후보 최대 수
export const MAX_TOTAL_PICKS = 3; // allow-literal: 전체 추천 후보 최대 수

const DAY_MS = 24 * 60 * 60 * 1000; // allow-literal: 하루(ms)
const KST_OFFSET_MS = 9 * 60 * 60 * 1000; // allow-literal: 한국 표준시 오프셋(UTC+9)
const RECENT_SPIKE_DAYS = 14; // allow-literal: 최근 14일 급상승·복습 글 권장 기준
const SPIKE_MIN_RATIO = 5; // allow-literal: 최근 14일 급상승 5배 기준
const MIN_TOKEN_LEN = 2; // allow-literal: 핵심 어절 최소 길이
const NEED_SNIPPET_CHARS = 32; // allow-literal: 이유 한 줄에 넣을 시청자 고민 최대 길이

const HUB_OFFTOPIC_NOISE_RE = /육아휴직|부성\s*휴직|스웨덴\s*연구|파닉스송|영어동요|어린이\s*동요/i;
const BLOCKED_AD_TIERS = new Set(['blocked', 'spam', 'excluded-ad']);
const COVERED_ENG_STATUSES = new Set(['live', 'published', 'scheduled']);

const GENERIC_EN_WORDS = new Set([
  'english', 'pronunciation', 'listening', 'speaking', 'video', 'videos',
  'shorts', 'longform', 'word', 'words', 'native', 'korean', 'study',
  'learn', 'lesson', 'vs', 'the', 'and', 'for', 'with', 'how', 'why',
]);

const GENERIC_KO_WORDS = new Set([
  '영어', '영어를', '영어는', '영어의', '영어로', '영어회화', '원어민영어', '영어공부', '영어단어', '영어발음', '영어듣기', '영어구조',
  '발음', '단어', '원어민', '듣기', '스피킹', '리스닝', '표현',
  '문장', '공부', '연습', '영상', '이유', '차이', '방법', '규칙', '쇼츠',
  '롱폼', '한국인', '미국식', '영국식', '진짜', '어떻게', '쉽게', '모음',
  '정리', '가장', '자주', '틀리는', '초보', '왕초보', '기초', '3060',
]);

function toKstDate(date) {
  const ms = date instanceof Date ? date.getTime() : Number(date);
  return new Date(ms + KST_OFFSET_MS).toISOString().slice(0, 10);
}

function cutText(text, maxChars) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  const chars = [...clean];
  return chars.length > maxChars ? `${chars.slice(0, maxChars).join('')}…` : clean;
}

function readJsonTracked(projectDir, relPath, missingSources) {
  const fullPath = path.join(projectDir, relPath);
  if (!existsSync(fullPath)) {
    missingSources.push(relPath);
    return null;
  }
  try {
    return JSON.parse(readFileSync(fullPath, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    missingSources.push(`${relPath} (JSON 파싱 실패)`);
    return null;
  }
}

function readJsonOptional(filePath) {
  if (!existsSync(filePath)) return null;
  try {
    return JSON.parse(readFileSync(filePath, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    return null;
  }
}

function extractEnglishCoreWords(text = '') {
  const matches = String(text || '').toLowerCase().match(/[a-z][a-z'-]*/g) || [];
  const words = new Set();
  for (const w of matches) {
    const clean = w.replace(/^'+|'+$/g, '');
    if (clean.length >= MIN_TOKEN_LEN && !GENERIC_EN_WORDS.has(clean)) {
      words.add(clean);
    }
  }
  return words;
}

function extractMatchTokens(text = '') {
  const tokens = new Set(extractEnglishCoreWords(text));
  const koMatches = String(text || '').match(/[가-힣]{2,}/g) || [];
  for (const w of koMatches) {
    if (!GENERIC_KO_WORDS.has(w)) tokens.add(w);
  }
  return tokens;
}

function hasSetOverlap(a, b) {
  for (const x of a) {
    if (b.has(x)) return true;
  }
  return false;
}

function matchAudienceNeed(item, candidateTokens, needs) {
  let best = null;
  for (const n of needs) {
    const viaVideoId = Array.isArray(n.sources) && n.sources.some((s) => s?.videoId === item.videoId);
    let viaToken = false;
    if (!viaVideoId && candidateTokens.size > 0) {
      const lowerNeed = String(n.text || '').toLowerCase();
      for (const tok of candidateTokens) {
        if (lowerNeed.includes(tok)) {
          viaToken = true;
          break;
        }
      }
    }
    if (!viaVideoId && !viaToken) continue;
    const occ = typeof n.occurrences === 'number' && Number.isFinite(n.occurrences) ? n.occurrences : null;
    const score = (viaVideoId ? 1000 : 0) + (occ ?? 0); // allow-literal: 동일 videoId 직접 매칭 우선 가중치
    if (!best || score > best.score) {
      best = {
        text: n.text,
        type: n.type,
        occurrences: occ,
        viaVideoId,
        score,
      };
    }
  }
  return best;
}

function loadPublishedYoutubeSet(projectDir, catalogDoc, ledgerDoc) {
  const publishedIds = new Set();
  const publishedSlugs = new Set();

  const videos = Array.isArray(catalogDoc) ? catalogDoc : (Array.isArray(catalogDoc?.videos) ? catalogDoc.videos : []);
  for (const v of videos) {
    if (v?.videoId && v.privacyStatus === 'public') publishedIds.add(v.videoId);
  }

  const rows = Array.isArray(ledgerDoc?.rows) ? ledgerDoc.rows : [];
  for (const r of rows) {
    if (r?.videoId) publishedIds.add(r.videoId);
    if (r?.folder && r.folder !== '기록 없음') publishedSlugs.add(r.folder);
  }

  const pkgRoot = path.join(projectDir, 'output', 'upload-packages');
  if (existsSync(pkgRoot)) {
    try {
      for (const ent of readdirSync(pkgRoot, {withFileTypes: true})) {
        if (!ent.isDirectory()) continue;
        for (const sf of ['status.json', 'shorts-status.json']) {
          const st = readJsonOptional(path.join(pkgRoot, ent.name, sf));
          if (!st) continue;
          if (st.status === 'published') {
            publishedSlugs.add(ent.name);
            if (st.episodeId) publishedSlugs.add(st.episodeId);
            if (st.videoId) publishedIds.add(st.videoId);
          }
        }
      }
    } catch { /* ignore unreadable directory */ }
  }

  return {publishedIds, publishedSlugs};
}

function loadUrgentYoutubeMemos(projectDir, notes, publishedSet) {
  const urgentEntries = [];
  const pitchDoc = readJsonOptional(path.join(projectDir, 'data', 'youtube', 'pitch-log.json'));
  const pitchesById = new Map((Array.isArray(pitchDoc?.pitches) ? pitchDoc.pitches : []).filter((p) => p?.id).map((p) => [p.id, p]));

  const sheetsBySlug = new Map();
  const sheetsDir = path.join(projectDir, 'data', 'youtube', 'transform-sheets');
  if (existsSync(sheetsDir)) {
    try {
      for (const f of readdirSync(sheetsDir)) {
        if (!f.endsWith('.json')) continue;
        const s = readJsonOptional(path.join(sheetsDir, f));
        const slug = s?.episodeId || s?.sourceVideoId || f.replace(/\.json$/, '');
        if (s && slug) sheetsBySlug.set(slug, s);
      }
    } catch { /* ignore */ }
  }

  for (const [key, note] of Object.entries(notes || {})) {
    if (!note || note.priority !== 'urgent') continue;
    if (!key.startsWith('yt:') && !key.startsWith('pitch:')) continue;
    const slug = key.replace(/^(?:yt|pitch):/, '').trim();
    if (!slug) continue;

    if (key.startsWith('pitch:')) {
      const pitch = pitchesById.get(slug) || null;
      if (pitch && String(pitch.decision || '').toLowerCase() === 'killed') continue;
      if (publishedSet.publishedSlugs.has(slug)) continue;
      const isShorts = String(pitch?.format || '').toUpperCase() === 'SHORTS' || /shorts/i.test(slug);
      const topic = pitch?.topic || slug;
      urgentEntries.push({
        sourceKey: key,
        slug,
        channel: isShorts ? 'youtube_shorts' : 'youtube_longform',
        channelLabel: isShorts ? '📱 유튜브 쇼츠' : '🎬 유튜브 롱폼',
        title: topic,
        topic,
        memo: note.memo || '',
        pitchReason: pitch?.reason || '',
        tokens: extractMatchTokens(`${topic} ${note.memo || ''}`),
      });
      continue;
    }

    // yt:*
    if (publishedSet.publishedSlugs.has(slug) || publishedSet.publishedIds.has(slug)) continue;
    const sheet = sheetsBySlug.get(slug) || null;
    const sheetPubVid = sheet?.publishedVideoId || sheet?.videoId || null;
    if (sheetPubVid && publishedSet.publishedIds.has(sheetPubVid)) continue;
    if (String(sheet?.status || '').toLowerCase() === 'published') continue;

    const isShorts = String(sheet?.format || '').toUpperCase() === 'SHORTS' || /shorts/i.test(slug);
    const topic = sheet?.aiRecommendation?.title || sheet?.topic || slug;
    urgentEntries.push({
      sourceKey: key,
      slug,
      channel: isShorts ? 'youtube_shorts' : 'youtube_longform',
      channelLabel: isShorts ? '📱 유튜브 쇼츠' : '🎬 유튜브 롱폼',
      title: topic,
      topic: sheet?.topic || topic,
      memo: note.memo || '',
      pitchReason: sheet?.audienceBridge || '',
      tokens: extractMatchTokens(`${topic} ${sheet?.topic || ''} ${note.memo || ''}`),
    });
  }
  return urgentEntries;
}

function pickYoutubeCandidates(projectDir, {nowDate, recentTopics, notes, catalogDoc, ledgerDoc, missingSources}) {
  const nowMs = nowDate.getTime();
  const recentCutoffMs = nowMs - YOUTUBE_RECENT_DAYS * DAY_MS;

  const itemsDirPath = path.join(projectDir, ITEMS_DIR_REL);
  if (!existsSync(itemsDirPath)) {
    missingSources.push(ITEMS_DIR_REL);
  }
  const hubItems = loadHubItems(projectDir);

  const needsPath = path.join(projectDir, AUDIENCE_NEEDS_REL);
  if (!existsSync(needsPath)) {
    missingSources.push(AUDIENCE_NEEDS_REL);
  } else {
    try {
      JSON.parse(readFileSync(needsPath, 'utf8').replace(/^\uFEFF/, ''));
    } catch {
      missingSources.push(`${AUDIENCE_NEEDS_REL} (JSON 파싱 실패)`);
    }
  }
  const audienceNeeds = loadHubAudienceNeeds(projectDir).filter(
    (n) => n && (n.type === 'question' || n.type === 'painPoint') && n.text,
  );

  // 1) 최근 30일 · 3배↑ · 비광고 · 교육용 유효 경쟁 영상 선별 (실시간 일반 트렌드 제외)
  const validRecent = [];
  for (const it of hubItems) {
    if (!it?.videoId) continue;
    if (BLOCKED_AD_TIERS.has(String(it.adTier || '').toLowerCase())) continue;
    if (isNonEducationalClip({
      title: it.title || '',
      description: it.description || '',
      channelTitle: it.channelTitle || '',
    }).excluded) {
      continue;
    }
    const noiseTarget = `${it.title || ''} ${it.matchedKeyword || ''} ${it.channelTitle || ''}`;
    if (HUB_OFFTOPIC_NOISE_RE.test(noiseTarget)) continue;

    const pubMs = Date.parse(it.publishedAt || '');
    if (!Number.isFinite(pubMs) || pubMs > nowMs || pubMs < recentCutoffMs) continue;

    const ratio = Number(it.ratio?.outlierRatio);
    if (!Number.isFinite(ratio) || ratio < YOUTUBE_MIN_OUTLIER_RATIO) continue;

    validRecent.push({item: it, ratio, pubMs});
  }

  const validSampleCount = validRecent.length;
  const ytSampleStatus = validSampleCount < MIN_YOUTUBE_SAMPLE ? '보류' : '충분';

  // 대표님 urgent 미공개 유튜브 메모 로드
  const publishedSet = loadPublishedYoutubeSet(projectDir, catalogDoc, ledgerDoc);
  const urgentMemos = loadUrgentYoutubeMemos(projectDir, notes, publishedSet);

  let youtubeOverlap = 0;
  const matchedUrgentKeys = new Set();
  const scoredHub = [];

  for (const {item, ratio, pubMs} of validRecent) {
    const topicText = `${item.title || ''} ${item.matchedKeyword || ''}`.trim();
    const overlaps = findTopicOverlaps({topic: topicText}, recentTopics);
    if (overlaps.blocking.length > 0) {
      youtubeOverlap += 1;
      continue;
    }

    const candTokens = extractMatchTokens(topicText);
    const matchedNeed = matchAudienceNeed(item, candTokens, audienceNeeds);

    const pickNote = notes[`pick:yt:${item.videoId}`];
    let urgentMatched = pickNote?.priority === 'urgent';
    let urgentMemoNote = pickNote?.memo || '';
    for (const um of urgentMemos) {
      if (hasSetOverlap(candTokens, um.tokens)) {
        urgentMatched = true;
        matchedUrgentKeys.add(um.sourceKey);
        if (!urgentMemoNote && um.memo) urgentMemoNote = um.memo;
      }
    }

    const isShorts = item.format === '쇼츠';
    const pubDate = toKstDate(new Date(pubMs));
    const isRecentSpike = (nowMs - pubMs) <= RECENT_SPIKE_DAYS * DAY_MS && ratio >= SPIKE_MIN_RATIO;
    const recommendedTiming = urgentMatched
      ? '다음 빈 자리 최우선 검토 (대표님 🔥최우선 지정)'
      : isRecentSpike
        ? '다음 빈 자리 우선 검토 (최근 14일 영어 경쟁 급상승)'
        : '다음 빈 자리(상시형)';

    const reasonParts = [
      `경쟁 허브(ratio.outlierRatio) ${ratio}배`,
      `${item.format || (isShorts ? '쇼츠' : '롱폼')}(publishedAt ${pubDate})`,
      `최근 ${YOUTUBE_RECENT_DAYS}일 ${YOUTUBE_MIN_OUTLIER_RATIO}배↑ 유효 ${validSampleCount}편`,
    ];
    if (matchedNeed) {
      const occTag = matchedNeed.occurrences != null ? ` ${matchedNeed.occurrences}회` : '';
      reasonParts.push(`시청자 고민(audience-needs${occTag}): "${cutText(matchedNeed.text, NEED_SNIPPET_CHARS)}"`);
    }
    if (urgentMatched) {
      reasonParts.push(`대표님 🔥최우선${urgentMemoNote ? `(${cutText(urgentMemoNote, 24)})` : ''}`);
    }

    scoredHub.push({
      isUrgent: urgentMatched ? 1 : 0,
      hasNeed: matchedNeed ? 1 : 0,
      ratio,
      pubMs,
      enWords: extractEnglishCoreWords(topicText),
      pick: {
        key: `pick:yt:${item.videoId}`,
        channel: isShorts ? 'youtube_shorts' : 'youtube_longform',
        channelLabel: isShorts ? '📱 유튜브 쇼츠' : '🎬 유튜브 롱폼',
        title: item.title || item.videoId,
        topic: item.matchedKeyword || item.title || '',
        recommendedTiming,
        reason: reasonParts.join(' · '),
        source: `competitor-hub-v2 (${item.channelTitle || '채널 미상'})`,
        sources: ['data/youtube/competitor-hub-v2/items', ...(matchedNeed ? ['data/youtube/competitor-hub-v2/audience-needs.json'] : [])],
        sampleStatus: ytSampleStatus,
        actionNote: '제안 전용 — 시트·제작은 대표님 선택 후 진행',
        metrics: {
          videoId: item.videoId,
          outlierRatio: ratio,
          publishedAt: pubDate,
          format: item.format || (isShorts ? '쇼츠' : '롱폼'),
          viewCount: Number.isFinite(Number(item.stats?.viewCount)) && Number(item.stats?.viewCount) > 0
            ? Number(item.stats.viewCount)
            : null,
          audienceNeedOccurrences: matchedNeed ? matchedNeed.occurrences : null,
          validSampleCount,
        },
      },
    });
  }

  // 허브 후보와 매칭되지 않은 대표님 🔥최우선 미공개 피치도 중복 제외 통과 시 후보로 올린다
  for (const um of urgentMemos) {
    if (matchedUrgentKeys.has(um.sourceKey)) continue;
    const overlaps = findTopicOverlaps({topic: um.topic}, recentTopics);
    if (overlaps.blocking.length > 0) {
      youtubeOverlap += 1;
      continue;
    }
    const reasonParts = [`대표님 🔥최우선(${um.sourceKey})`];
    if (um.memo) reasonParts.push(cutText(um.memo, 40));
    if (um.pitchReason) reasonParts.push(cutText(um.pitchReason, 40));

    scoredHub.push({
      isUrgent: 1,
      hasNeed: 0,
      ratio: null,
      pubMs: nowMs,
      enWords: extractEnglishCoreWords(um.topic),
      pick: {
        key: `pick:yt:${um.slug}`,
        channel: um.channel,
        channelLabel: um.channelLabel,
        title: um.title,
        topic: um.topic,
        recommendedTiming: '다음 빈 자리 최우선 검토 (대표님 🔥최우선 지정)',
        reason: reasonParts.join(' · '),
        source: `planning-notes (${um.sourceKey})`,
        sources: ['data/planning-notes.json'],
        sampleStatus: ytSampleStatus,
        actionNote: '제안 전용 — 시트·제작은 대표님 선택 후 진행',
        metrics: {
          videoId: null,
          outlierRatio: null,
          publishedAt: null,
          format: um.channel === 'youtube_shorts' ? '쇼츠' : '롱폼',
          viewCount: null,
          audienceNeedOccurrences: null,
          validSampleCount,
        },
      },
    });
  }

  scoredHub.sort((a, b) => (
    (b.isUrgent - a.isUrgent)
    || (b.hasNeed - a.hasNeed)
    || ((b.ratio ?? -1) - (a.ratio ?? -1))
    || (b.pubMs - a.pubMs)
  ));

  // 최대 2건 선택: 선택된 후보끼리도 같은 videoId나 영어 핵심 낱말이 겹치지 않게 한다
  const selected = [];
  const selectedIds = new Set();
  const selectedEnWords = new Set();

  for (const cand of scoredHub) {
    if (selected.length >= MAX_YOUTUBE_PICKS) break;
    const vid = cand.pick.metrics.videoId;
    if (vid && selectedIds.has(vid)) continue;
    if (cand.enWords.size > 0 && hasSetOverlap(cand.enWords, selectedEnWords)) continue;
    selected.push(cand.pick);
    if (vid) selectedIds.add(vid);
    for (const w of cand.enWords) selectedEnWords.add(w);
  }

  return {picks: selected, youtubeOverlap};
}

function pickTechCandidate(projectDir, {nowDate, notes, missingSources}) {
  const trendsDoc = readJsonTracked(projectDir, TRENDS_CACHE_REL_PATH, missingSources);
  const techPostsDoc = readJsonTracked(projectDir, 'data/blog/tech-posts.json', missingSources);
  const techQueueDoc = readJsonTracked(projectDir, 'data/blog/tech-queue.json', missingSources);

  const techPosts = Array.isArray(techPostsDoc) ? techPostsDoc : [];
  const techQueue = Array.isArray(techQueueDoc) ? techQueueDoc : [];

  const postedTopicIds = new Set(techPosts.map((p) => p?.topicId).filter(Boolean));
  const queueByTopic = new Map();
  for (const q of techQueue) {
    if (q?.topicId) queueByTopic.set(q.topicId, q);
  }

  const trendByTopic = new Map();
  for (const item of [...(Array.isArray(trendsDoc?.items) ? trendsDoc.items : []), ...(Array.isArray(trendsDoc?.topRising) ? trendsDoc.topRising : [])]) {
    if (item?.topicId && !trendByTopic.has(item.topicId)) {
      trendByTopic.set(item.topicId, item);
    }
  }

  let techCannibalized = 0;
  const candidates = [];

  for (const [topicId, t] of trendByTopic.entries()) {
    const q = queueByTopic.get(topicId) || null;
    const cluster = String(t?.cluster || q?.cluster || '').trim();
    if (!ALLOWED_TECH_CLUSTERS.includes(cluster)) continue;

    const lift = Number(t?.seasonalLift);
    if (!Number.isFinite(lift) || lift < SEASONAL_RISING_THRESHOLD) continue;

    const targetKeyword = String(t?.targetKeyword || q?.targetKeyword || '').trim();
    if (postedTopicIds.has(topicId)) {
      techCannibalized += 1;
      continue;
    }
    const overlap = findKeywordCannibalization({targetKeyword, topicId, existingPosts: techPosts});
    if (overlap.conflict) {
      techCannibalized += 1;
      continue;
    }

    const rawVol = q?.searchVolume?.total;
    const searchVolumeTotal = typeof rawVol === 'number' && Number.isFinite(rawVol) ? rawVol : null;
    const pickNote = notes[`pick:tech:${topicId}`];
    const techNote = notes[`tech:${topicId}`];
    const isUrgent = pickNote?.priority === 'urgent' || techNote?.priority === 'urgent' ? 1 : 0;
    const upcomingMonth = t?.upcomingMonth ?? trendsDoc?.upcomingMonth ?? null;

    let recommendedTiming;
    try {
      const slot = computeNextPublishSlot({now: nowDate, posts: techPosts});
      const monthLabel = upcomingMonth != null ? `${upcomingMonth}월 ` : '';
      recommendedTiming = `${slot.date} 20:00 예약 검토 (${monthLabel}계절 ${lift}배)`;
    } catch {
      recommendedTiming = `${upcomingMonth != null ? `${upcomingMonth}월 ` : ''}계절 상승 전 우선 검토`;
    }

    const reasonParts = [
      `네이버 계절 배수(seasonalLift) ${lift}배`,
      `갈래: ${cluster}`,
    ];
    if (targetKeyword) reasonParts.push(`주 검색어: ${targetKeyword}`);
    if (searchVolumeTotal != null) {
      reasonParts.push(`searchVolume.total ${searchVolumeTotal.toLocaleString('ko-KR')}회`);
    }
    if (isUrgent) reasonParts.push('대표님 🔥최우선');

    candidates.push({
      isUrgent,
      lift,
      searchVolumeTotal: searchVolumeTotal ?? -1,
      pick: {
        key: `pick:tech:${topicId}`,
        channel: 'blog_tech',
        channelLabel: '🔌 가전 블로그',
        title: t?.title || q?.title || topicId,
        topic: targetKeyword || t?.title || topicId,
        recommendedTiming,
        reason: reasonParts.join(' · '),
        source: 'naver-trends-cache.json',
        sources: ['data/blog/naver-trends-cache.json', 'data/blog/tech-posts.json', 'data/blog/tech-queue.json'],
        sampleStatus: '충분',
        actionNote: '추천만 표시 — 대기열 자동 편입 없음',
        metrics: {
          topicId,
          cluster,
          targetKeyword: targetKeyword || null,
          seasonalLift: lift,
          upcomingMonth,
          searchVolumeTotal,
        },
      },
    });
  }

  candidates.sort((a, b) => (
    (b.isUrgent - a.isUrgent)
    || (b.lift - a.lift)
    || (b.searchVolumeTotal - a.searchVolumeTotal)
  ));

  return {
    picks: candidates.slice(0, MAX_TECH_PICKS).map((c) => c.pick),
    techCannibalized,
  };
}

function pickEnglishCandidate(projectDir, {nowDate, notes, catalogDoc, ledgerDoc, engPostsDoc, missingSources}) {
  const nowMs = nowDate.getTime();
  const videos = Array.isArray(catalogDoc) ? catalogDoc : (Array.isArray(catalogDoc?.videos) ? catalogDoc.videos : []);
  const engPosts = Array.isArray(engPostsDoc) ? engPostsDoc : [];
  const ledgerRows = Array.isArray(ledgerDoc?.rows) ? ledgerDoc.rows : [];

  const coveredVideoIds = new Set();
  const candidatePostByVideoId = new Map();
  for (const ep of engPosts) {
    if (!ep?.videoId) continue;
    const st = String(ep.status || '').toLowerCase();
    if (COVERED_ENG_STATUSES.has(st)) {
      coveredVideoIds.add(ep.videoId);
    } else if (!candidatePostByVideoId.has(ep.videoId)) {
      candidatePostByVideoId.set(ep.videoId, ep);
    }
  }

  const ledgerByVideoId = new Map();
  for (const r of ledgerRows) {
    if (r?.videoId) ledgerByVideoId.set(r.videoId, r);
  }

  let englishAlreadyCovered = 0;
  const candidates = [];

  for (const v of videos) {
    if (!v?.videoId) continue;
    // 길이 기준 금지: format === 'LONGFORM'과 공개 상태만 확인
    if (v.privacyStatus !== 'public' || v.format !== 'LONGFORM') continue;

    if (coveredVideoIds.has(v.videoId)) {
      englishAlreadyCovered += 1;
      continue;
    }

    const ledgerRow = ledgerByVideoId.get(v.videoId) || null;
    const rawV7 = ledgerRow?.results?.views7d;
    const views7d = typeof rawV7 === 'number' && Number.isFinite(rawV7) ? rawV7 : null;

    const rawVc = v?.statistics?.viewCount;
    const vcNum = rawVc != null && rawVc !== '' ? Number(rawVc) : NaN;
    const viewCount = Number.isFinite(vcNum) && vcNum > 0 ? vcNum : null;

    const pubMs = Date.parse(v.publishedAt || '');
    const pubDate = Number.isFinite(pubMs) ? toKstDate(new Date(pubMs)) : (String(v.publishedAt || '').slice(0, 10) || '');
    const ageDays = Number.isFinite(pubMs) ? (nowMs - pubMs) / DAY_MS : Infinity;

    const candPost = candidatePostByVideoId.get(v.videoId) || null;
    const isUrgent = notes[`pick:eng:${v.videoId}`]?.priority === 'urgent'
      || (candPost?.topicId && notes[`eng:${candPost.topicId}`]?.priority === 'urgent')
      ? 1
      : 0;

    const recommendedTiming = pubDate
      ? (ageDays <= RECENT_SPIKE_DAYS
          ? `롱폼 공개(${pubDate}) 직후 복습 글 발행 권장`
          : `공개 롱폼(${pubDate}) 복습 글 보강 권장`)
      : '공개 롱폼 복습 글 검토 권장';

    const reasonParts = [
      `catalog.json 공개 롱폼(${pubDate || '날짜 미상'})`,
      candPost ? 'english-posts candidate 등록됨' : 'english-posts 미등록',
    ];
    if (views7d != null) reasonParts.push(`results.views7d ${views7d.toLocaleString('ko-KR')}회`);
    if (viewCount != null) reasonParts.push(`statistics.viewCount ${viewCount.toLocaleString('ko-KR')}회`);
    if (isUrgent) reasonParts.push('대표님 🔥최우선');

    candidates.push({
      isUrgent,
      views7d: views7d ?? -1,
      viewCount: viewCount ?? -1,
      pubMs: Number.isFinite(pubMs) ? pubMs : 0,
      pick: {
        key: `pick:eng:${v.videoId}`,
        channel: 'blog_english',
        channelLabel: '📘 영어 블로그',
        title: v.title || candPost?.title || v.videoId,
        topic: v.title || v.videoId,
        recommendedTiming,
        reason: reasonParts.join(' · '),
        source: 'catalog.json + english-posts.json',
        sources: ['data/youtube/catalog.json', 'data/blog/english-posts.json', 'data/youtube/episode-ledger.json'],
        sampleStatus: '충분',
        actionNote: '제안 전용 — 복습 초안 작성은 대표님 확인 후 진행',
        metrics: {
          videoId: v.videoId,
          publishedAt: pubDate || null,
          views7d,
          viewCount,
        },
      },
    });
  }

  candidates.sort((a, b) => (
    (b.isUrgent - a.isUrgent)
    || (b.views7d - a.views7d)
    || (b.viewCount - a.viewCount)
    || (b.pubMs - a.pubMs)
  ));

  return {
    picks: candidates.slice(0, MAX_ENGLISH_PICKS).map((c) => c.pick),
    englishAlreadyCovered,
  };
}

/**
 * 유튜브·가전 블로그·영어 블로그에서 매일 추천 후보 2~3개와 권장 공개 시기를 계산한다.
 * 파일이 없거나 깨져도 예외를 던지지 않고 missingSources에 기록한다.
 */
export function buildAutoPicks(projectDir, {now = new Date(), recentTopics = null} = {}) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const missingSources = [];

  const notesDoc = readJsonOptional(path.join(projectDir, 'data', 'planning-notes.json'));
  const notes = notesDoc && typeof notesDoc.notes === 'object' && !Array.isArray(notesDoc.notes) ? notesDoc.notes : {};

  const catalogDoc = readJsonTracked(projectDir, 'data/youtube/catalog.json', missingSources);
  const ledgerDoc = readJsonTracked(projectDir, 'data/youtube/episode-ledger.json', missingSources);
  const engPostsDoc = readJsonTracked(projectDir, 'data/blog/english-posts.json', missingSources);

  let resolvedRecentTopics = recentTopics;
  if (!resolvedRecentTopics) {
    try {
      resolvedRecentTopics = buildFromProject(projectDir, nowDate)?.recentTopics || {items: []};
    } catch {
      resolvedRecentTopics = {items: []};
    }
  }

  const yt = pickYoutubeCandidates(projectDir, {
    nowDate,
    recentTopics: resolvedRecentTopics,
    notes,
    catalogDoc,
    ledgerDoc,
    missingSources,
  });
  const tech = pickTechCandidate(projectDir, {nowDate, notes, missingSources});
  const eng = pickEnglishCandidate(projectDir, {
    nowDate,
    notes,
    catalogDoc,
    ledgerDoc,
    engPostsDoc,
    missingSources,
  });

  // 전체 합계 조립(최대 3건): 유튜브 1순위 → 가전 1순위 → 영어 1순위 → 3건 미만이면 유튜브 2순위
  const picks = [];
  if (yt.picks[0] && picks.length < MAX_TOTAL_PICKS) picks.push(yt.picks[0]);
  if (tech.picks[0] && picks.length < MAX_TOTAL_PICKS) picks.push(tech.picks[0]);
  if (eng.picks[0] && picks.length < MAX_TOTAL_PICKS) picks.push(eng.picks[0]);
  if (yt.picks[1] && picks.length < MAX_TOTAL_PICKS) picks.push(yt.picks[1]);

  const counts = {
    total: picks.length,
    youtube: picks.filter((p) => p.channel === 'youtube_longform' || p.channel === 'youtube_shorts').length,
    blogTech: picks.filter((p) => p.channel === 'blog_tech').length,
    blogEnglish: picks.filter((p) => p.channel === 'blog_english').length,
  };

  return {
    schemaVersion: 1,
    generatedAt: nowDate.toISOString(),
    dateKst: toKstDate(nowDate),
    picks,
    counts,
    excluded: {
      youtubeOverlap: yt.youtubeOverlap,
      techCannibalized: tech.techCannibalized,
      englishAlreadyCovered: eng.englishAlreadyCovered,
    },
    missingSources: [...new Set(missingSources)],
  };
}

/** 저장된 추천 후보 JSON을 안전하게 읽는다. 없거나 깨지면 null. */
export function loadAutoPicks(projectDir) {
  return readJsonOptional(path.join(projectDir, AUTO_PICKS_REL));
}

/** 추천 후보를 계산해 data/planning/auto-picks.json에 저장하고 요약을 돌려준다. */
export function writeAutoPicks(projectDir, {now = new Date(), recentTopics = null} = {}) {
  const doc = buildAutoPicks(projectDir, {now, recentTopics});
  const outPath = path.join(projectDir, AUTO_PICKS_REL);
  mkdirSync(path.dirname(outPath), {recursive: true});
  writeFileSync(outPath, `${JSON.stringify(doc, null, 2)}\n`, 'utf8');
  return {
    written: true,
    path: AUTO_PICKS_REL,
    dateKst: doc.dateKst,
    total: doc.counts.total,
    counts: doc.counts,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const projectDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
  const summary = writeAutoPicks(projectDir, {now: new Date()});
  console.log(JSON.stringify(summary, null, 2));
}
