#!/usr/bin/env node
// 썸네일·제목 사례집(data/youtube/packaging-cases.json) 새벽 자동 수집기 (2026-12-01).
// 주 원천: 3060 이웃 분야 개인·팀 유튜버 채널(data/youtube/packaging-case-sources.json).
// 핵심 원칙: 잘된 영상 1편만 추측하지 않고, 같은 채널·같은 형식의 평소(중앙값 근처) 대조 영상과
// 나란히 비교해 "썸네일·제목·문구 시너지 덕인가, 인기 주제·시의성 아이디어 덕인가"를 판정한다.
// 사용: node scripts/collect-packaging-cases.mjs [--limit 2] [--channels 4] [--dry-run]

import {existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {removeFileSync} from './fs-safe.mjs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  CREDITS,
  enforceActiveCaseCap,
  loadCases,
  validateCases,
  indexLine,
  MAKE_WITH_PREFIXES,
  MAX_ACTIVE_CASES,
  MAX_ANALYSIS_CHARS,
  MAX_INDEX_LINE_CHARS,
  MAX_TITLE_CHARS,
  MAX_TRANSFER_CHARS,
} from './packaging-cases.mjs';
import {computePeerRatio, RATIO_METHOD} from './peer-ratio.mjs';
import {GEMINI_TEXT_MODELS} from './gemini-models.mjs';

const defaultProjectDir = dirname(dirname(fileURLToPath(import.meta.url)));

export const SOURCES_FILENAME = 'packaging-case-sources.json';
export const DAILY_CASE_LIMIT = 2; // allow-literal: 하루 최대 수집 편수(쇼츠 1 + 롱폼 1 우선)
export const CHANNELS_PER_RUN = 4; // allow-literal: 1회 실행당 순환 스캔할 이웃 채널 수(~4 units/채널)
export const MIN_OUTLIER_RATIO = 2.5; // allow-literal: 같은 채널·형식 중앙값 대비 최소 배수
export const FAILURE_COOLDOWN_DAYS = 7; // allow-literal: 영구 실패 영상 재시도 금지 일수
export const FAILURE_RETENTION_DAYS = 30; // allow-literal: 실패 기록 보관 일수
export const MAX_AGE_DAYS_PREFERRED = 180; // allow-literal: 최근 6개월 이내 영상 우선
export const MAX_AGE_DAYS_ALLOWED = 365; // allow-literal: 최대 허용 공개 경과 일수
const PEER_SAMPLE_SIZE = 50; // allow-literal: 채널 최근 영상 표본 크기
const DAY_MS = 86_400_000;

export const ALLOWED_MAKE_WITH = Object.freeze([
  'knowledge/video-effects-toolbox-2026-11-23.md',
  'knowledge/ai-craft-research-2026-11-21.md',
  'knowledge/thumbnail-strategy.md',
]);

const EXCLUDED_CHANNEL_RE = /YTN|KBS|MBC|SBS|JTBC|tvN|Netflix|Marvel|Warner|Paramount|1theK|Mnet|SMTOWN|HYBE|JYP|YG\b|Official|Trailer|예고편/i;
const TRANSIENT_ERR_RE = /429|500|502|503|504|overloaded|quota|rate.?limit|timeout|ETIMEDOUT|ECONNRESET|fetch failed|RESOURCE_EXHAUSTED/i;

function loadEnv(projectDir) {
  const envPath = join(projectDir, '.env');
  if (!existsSync(envPath)) return;
  for (const line of readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m || process.env[m[1]]) continue;
    process.env[m[1]] = m[2].trim().replace(/^(['"])(.*)\1$/, '$2');
  }
}

function readJson(path, fallback) {
  if (!existsSync(path)) return fallback;
  try {
    return JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    return fallback;
  }
}

function toKstDate(dateInput = new Date()) {
  const ms = new Date(dateInput).getTime();
  if (!Number.isFinite(ms)) return new Date().toISOString().slice(0, 10);
  return new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

const isoDurationSeconds = (iso) => {
  const m = String(iso || '').match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!m) return null;
  return (Number(m[1] || 0) * 86400) + (Number(m[2] || 0) * 3600) + (Number(m[3] || 0) * 60) + Number(m[4] || 0);
};

const pickThumbUrls = (videoId, thumbnails = {}) => {
  const urls = [];
  for (const key of ['maxres', 'standard', 'high', 'medium', 'default']) {
    const u = thumbnails?.[key]?.url;
    if (u && !urls.includes(u)) urls.push(u);
  }
  if (videoId) {
    for (const f of [`https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`, `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`]) {
      if (!urls.includes(f)) urls.push(f);
    }
  }
  return urls;
};

const hasThumbnail = (v) => Boolean(v?.thumbnailUrl || (Array.isArray(v?.thumbnailUrls) && v.thumbnailUrls.length > 0));

/** 한국 인기 급상승에서 음악·게임·Topic 자동채널·방송사·영화 예고편 채널을 거른다. */
export function isExcludedPopularChannel(item = {}) {
  const cat = String(item?.categoryId ?? '');
  if (cat === '10' || cat === '20') return true;
  const ch = String(item?.channelTitle || '');
  const title = String(item?.title || '');
  if (/- Topic$/i.test(ch)) return true;
  if (EXCLUDED_CHANNEL_RE.test(ch) || EXCLUDED_CHANNEL_RE.test(title)) return true;
  return false;
}

/** lastScannedAt이 없는 채널 우선, 그다음 가장 오래된 순으로 최대 limit개를 고른다. */
export function selectChannelsToScan(channels = [], limit = CHANNELS_PER_RUN) {
  const list = Array.isArray(channels) ? channels.filter((c) => c && c.channelId) : [];
  return [...list]
    .sort((a, b) => {
      const ta = a.lastScannedAt ? Date.parse(a.lastScannedAt) : -Infinity;
      const tb = b.lastScannedAt ? Date.parse(b.lastScannedAt) : -Infinity;
      const na = Number.isFinite(ta) ? ta : -Infinity;
      const nb = Number.isFinite(tb) ? tb : -Infinity;
      return na - nb;
    })
    .slice(0, Math.max(0, limit));
}

/**
 * 같은 채널·같은 형식의 평소 수준 대조 영상 1편을 고른다.
 * channelMedian이 있으면 중앙값*1.2 이하 중 중앙값에 가장 가까운 영상을 우선하고, 없으면 target 미만 중 가장 중앙값에 가까운 영상을 고른다.
 */
export function selectContrastCandidate(channelVideos = [], target = {}, channelMedian = null, now = new Date()) {
  const nowMs = new Date(now).getTime();
  const targetViews = Number(target?.viewCount);
  const pool = (channelVideos || []).filter((v) => {
    if (!v || !v.videoId || v.videoId === target?.videoId) return false;
    if (v.isShort !== target?.isShort) return false;
    if (!Number.isFinite(Number(v.viewCount))) return false;
    if (Number.isFinite(targetViews) && Number(v.viewCount) >= targetViews) return false;
    const pubMs = v.publishedAt ? Date.parse(v.publishedAt) : NaN;
    if (!Number.isFinite(pubMs) || (nowMs - pubMs) / DAY_MS < 7) return false;
    return hasThumbnail(v);
  });
  if (!pool.length) return null;

  const med = Number.isFinite(Number(channelMedian)) && Number(channelMedian) > 0
    ? Number(channelMedian)
    : (() => {
        const s = pool.map((v) => Number(v.viewCount)).sort((a, b) => a - b);
        return s[Math.floor(s.length / 2)];
      })();

  const nearMedian = pool.filter((v) => Number(v.viewCount) <= med * 1.2);
  const candidates = nearMedian.length ? nearMedian : pool;
  return [...candidates].sort((a, b) => Math.abs(Number(a.viewCount) - med) - Math.abs(Number(b.viewCount) - med))[0];
}

/**
 * 채널 최근 영상들 중에서 평소 대비 minRatio배 이상이면서 같은 채널 대조군이 확보된 최고 1쌍을 뽑는다.
 */
export function pickChannelOutlierPair({
  channel = {},
  channelVideos = [],
  existingVideoIds = new Set(),
  failures = {},
  now = new Date(),
  minRatio = MIN_OUTLIER_RATIO,
  preferFormat = null,
} = {}) {
  const nowMs = new Date(now).getTime();
  const cooldownMs = FAILURE_COOLDOWN_DAYS * DAY_MS;
  const scored = [];

  for (const video of channelVideos || []) {
    if (!video?.videoId || existingVideoIds.has(video.videoId)) continue;
    if (!hasThumbnail(video)) continue;
    const failedAt = Date.parse(failures?.[video.videoId]?.failedAt || failures?.[video.videoId] || '');
    if (Number.isFinite(failedAt) && nowMs - failedAt < cooldownMs) continue;

    const pubMs = video.publishedAt ? Date.parse(video.publishedAt) : NaN;
    const ageDays = Number.isFinite(pubMs) ? (nowMs - pubMs) / DAY_MS : Infinity;
    if (ageDays > MAX_AGE_DAYS_ALLOWED) continue;

    const ratio = computePeerRatio({video, channelVideos, now});
    if (ratio.ratioStatus !== 'ok' || ratio.outlierRatio == null || ratio.outlierRatio < minRatio) continue;

    const contrast = selectContrastCandidate(channelVideos, video, ratio.ratioDenominator, now);
    if (!contrast) continue;

    const format = video.isShort ? 'SHORTS' : 'LONGFORM';
    scored.push({
      channel,
      target: video,
      contrast,
      ratio,
      format,
      preferredAge: ageDays <= MAX_AGE_DAYS_PREFERRED ? 0 : 1,
      matchesPrefer: preferFormat && format === preferFormat ? 0 : 1,
    });
  }

  if (!scored.length) return null;
  scored.sort((a, b) =>
    a.matchesPrefer - b.matchesPrefer
    || a.preferredAge - b.preferredAge
    || b.ratio.outlierRatio - a.ratio.outlierRatio,
  );
  const top = scored[0];
  return {
    channel: top.channel,
    target: top.target,
    contrast: top.contrast,
    ratio: top.ratio,
    format: top.format,
  };
}

export function isTransientError(message) {
  return TRANSIENT_ERR_RE.test(String(message || ''));
}

export function makeUniqueCaseId({format = 'LONGFORM', videoId = '', existingIds = new Set()} = {}) {
  const prefix = format === 'SHORTS' ? 'auto-sh-' : 'auto-lf-';
  const clean = String(videoId || 'vid').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 11) || 'vid';
  const base = `${prefix}${clean}`.slice(0, 40);
  if (!existingIds.has(base)) return base;
  for (let n = 2; n < 100; n += 1) {
    const cand = `${base.slice(0, 40 - String(n).length - 1)}-${n}`;
    if (!existingIds.has(cand)) return cand;
  }
  return `${prefix}${Date.now().toString(36)}`.slice(0, 40);
}

/**
 * 두 썸네일 이미지(첫 번째=잘된 영상, 두 번째=같은 채널 평소 대조 영상)를 함께 보여 주며
 * "썸네일·제목·시너지 덕인지, 인기 주제·아이디어 덕인지"를 분석하게 하는 프롬프트.
 */
export function buildPackagingCasePrompt({target, contrast, channel, numbers, trendsKeywords = []}) {
  const xLabel = numbers?.xMedian != null ? `평소 중앙값(${Number(numbers.channelMedian).toLocaleString('en-US')}회) 대비 ${numbers.xMedian}배` : '배수 미산출';
  const isGlobal = channel?.region === 'global' || /^해외/.test(String(channel?.genre || ''));
  const trendText = Array.isArray(trendsKeywords) && trendsKeywords.length
    ? trendsKeywords.slice(0, 15).join(', ')
    : '(수집된 검색어 없음)';
  const contextSection = isGlobal
    ? `[해외 채널 추가 지침]
이 채널은 해외(영어권) 채널이다. 영어권 썸네일은 글자가 적고 시각 은유 중심인 경우가 많으므로,
한국 3060 피드에 그대로 옮기면 정보 부족으로 보일 요소(짧은 영어 글자, 문화 맥락 등)는 반드시 notTransferable에 적고,
화면 구도·시각 대비·제목과 썸네일이 일을 나누는 원리 중 한국어 문구를 얹어 살릴 점만 transfer에 적는다.`
    : `[최근 한국 급상승 검색어 참고]
${trendText}`;

  return `너는 유튜브 썸네일·제목 클릭 심리를 날카롭게 분석하는 편집자다.
첨부된 이미지 2장을 직접 보고, 이 영상이 왜 평소보다 크게 터졌는지 사실 그대로 분석해 JSON으로만 답한다.

[첨부 이미지 순서]
- 첫 번째 이미지: 잘된 영상의 썸네일
- 두 번째 이미지: 같은 채널(${channel?.title || target?.channelTitle || '미상'}) 같은 형식(${target?.isShort ? '쇼츠' : '일반 영상'})의 평소 수준 대조 영상 썸네일

[잘된 영상 정보]
- 채널: ${channel?.title || target?.channelTitle || '미상'} (분야: ${channel?.genre || '일반'}, 구독자: ${numbers?.subs != null ? numbers.subs.toLocaleString('en-US') + '명' : '비공개'})
- 형식: ${target?.isShort ? 'SHORTS' : 'LONGFORM'}
- 제목: ${target?.title || ''}
- 조회수: ${Number(target?.viewCount || 0).toLocaleString('en-US')}회 (${xLabel})
- 공개일: ${String(target?.publishedAt || '').slice(0, 10)}

[같은 채널 평소 대조 영상 정보]
- 제목: ${contrast?.title || ''}
- 조회수: ${Number(contrast?.viewCount || 0).toLocaleString('en-US')}회
- 공개일: ${String(contrast?.publishedAt || '').slice(0, 10)}

${contextSection}

[핵심 판정 질문]
두 썸네일과 제목을 나란히 놓고 봤을 때, 이 영상이 ${numbers?.xMedian ?? ''}배 잘된 진짜 이유가 무엇인가?
1) 썸네일 이미지·썸네일 문구·제목 사이의 시너지(호기심 틈새, 클릭 욕구) 때문인가? -> credit: "thumbnail"
2) 당시 유행·시의성 있는 인기 주제/아이디어 또는 유명 출연자 힘 때문인가? (썸네일·제목 틀은 평소와 비슷함) -> credit: "cast-topic"
3) 둘 다 섞여 있는가? -> credit: "mixed"
4) 이미지·정보만으로 가리기 어렵다면 -> credit: "unknown"

[작성 규칙]
- 쉬운 일상 한국어로 적고, 과장·AI 상투어("마법 같은", "완벽한" 등)를 쓰지 않는다.
- 각 분석 칸은 350자 이하, transfer(우리 채널에 옮길 원리)는 110자 이하로 짧고 또렷하게 쓴다.
- thumbText는 첫 번째 썸네일에 실제로 적힌 글자를 줄바꿈 대신 " / "로 이어 그대로 적는다. 글자가 전혀 없으면 "글자 없음(사진·표정 중심)"이라고 적는다.
- makeWith는 반드시 아래 경로 중 1~2개만 고른다:
  ${ALLOWED_MAKE_WITH.join(', ')}
- tags는 각 항목마다 짧은 한국어 낱말 1~2개만 넣는다(과다 나열 금지).

[돌려줄 JSON 모양]
{
  "thumbText": "첫 번째 썸네일에 적힌 글자 그대로",
  "credit": "thumbnail | mixed | cast-topic | unknown",
  "creditWhy": "대조 영상과 비교해 썸네일·제목·시너지 덕인지 인기 주제·아이디어 덕인지 한두 문장 근거",
  "contrastDiff": "대조 영상의 썸네일·제목과 실제로 무엇이 달랐는지 구체 비교",
  "analysis": {
    "synergy": "제목과 썸네일이 서로 어떤 역할을 나눠 맡아 시너지를 내는지",
    "curiosity": "시청자가 클릭 전 채우고 싶어지는 궁금증 틈새",
    "clickDesire": "누르고 싶어지는 구체적 이득·심리",
    "camera": "인물·사물 거리, 구도, 시선 처리",
    "graphics": "글자 크기·색·배치·배경 대비 등 시각 장치",
    "emotion": "썸네일이 건드리는 감정",
    "promise": "확인 전",
    "aiLook": "작은 모바일 화면 가독성 및 인위적 느낌 여부",
    "eyeOrder": {
      "first": "눈이 가장 먼저 꽂히는 요소",
      "second": "두 번째로 읽히는 요소",
      "shrink": "일부러 작게 누르거나 뺀 요소"
    }
  },
  "transfer": "우리 채널(3060 영어 발음·듣기)이 구조만 빌려 쓸 한 문장 원리(110자 이하)",
  "notTransferable": "이 채널만의 조건이라 옮기지 못하는 것(유명세·시기성 주제 등)",
  "makeWith": ["${ALLOWED_MAKE_WITH[2]}#사례집과 제작 자료에서 출발한다"],
  "tags": {
    "emotion": ["호기심"],
    "device": ["역할 분담"],
    "situation": ["대조 비교"]
  }
}`;
}

const clampStr = (val, maxLen, fallback = '') => {
  const s = String(val ?? '').replace(/\s+/g, ' ').trim();
  const text = s || fallback;
  if (!maxLen || text.length <= maxLen) return text;
  return `${text.slice(0, Math.max(1, maxLen - 1)).trimEnd()}…`;
};

const normalizeTagArray = (arr, maxItems = 2) => {
  if (!Array.isArray(arr)) return [];
  return arr.map((x) => clampStr(x, 24)).filter(Boolean).slice(0, maxItems);
};

/** AI 응답과 실측 숫자를 합쳐 packaging-cases.json 규격 레코드 1건을 만든다. */
export function buildCaseRecord({
  id,
  target,
  contrast,
  channel,
  numbers,
  ai = {},
  model = 'gemini',
  addedAt,
  source = 'trend',
  imageRel,
  contrastImageRel,
} = {}) {
  const format = target?.isShort ? 'SHORTS' : 'LONGFORM';
  const a = ai?.analysis && typeof ai.analysis === 'object' ? ai.analysis : {};
  const eye = a?.eyeOrder && typeof a.eyeOrder === 'object' ? a.eyeOrder : {};
  const credit = CREDITS.includes(ai?.credit) ? ai.credit : 'unknown';

  const rawMakeWith = Array.isArray(ai?.makeWith) ? ai.makeWith.filter((m) => typeof m === 'string' && MAKE_WITH_PREFIXES.some((p) => m.startsWith(p))) : [];
  const makeWith = rawMakeWith.length ? rawMakeWith.slice(0, 3) : [`${ALLOWED_MAKE_WITH[2]}#사례집과 제작 자료에서 출발한다`];

  const tags = {
    emotion: normalizeTagArray(ai?.tags?.emotion, 2),
    device: normalizeTagArray(ai?.tags?.device, 2),
    situation: normalizeTagArray(ai?.tags?.situation, 2),
  };

  const contrastX = numbers?.channelMedian && Number.isFinite(Number(contrast?.viewCount))
    ? Math.round((Number(contrast.viewCount) / numbers.channelMedian) * 100) / 100
    : null;

  const record = {
    id,
    status: 'active',
    addedAt,
    addedBy: `자동 수집 (${model})`,
    source,
    videoId: String(target?.videoId || ''),
    channel: String(channel?.title || target?.channelTitle || ''),
    genre: String(channel?.genre || '기타'),
    format,
    images: [imageRel],
    title: clampStr(target?.title, MAX_TITLE_CHARS),
    thumbText: clampStr(ai?.thumbText, MAX_TITLE_CHARS),
    variants: '',
    numbers: {
      views: Number(target?.viewCount ?? 0),
      subs: Number.isFinite(Number(numbers?.subs)) ? Number(numbers.subs) : null,
      channelMedian: Number.isFinite(Number(numbers?.channelMedian)) ? Number(numbers.channelMedian) : null,
      xMedian: Number.isFinite(Number(numbers?.xMedian)) ? Number(numbers.xMedian) : null,
      checkedAt: addedAt,
      note: `같은 채널·형식 최근 ${numbers?.peerCount ?? '?'}편 중앙값 대비(공개 ${numbers?.ageDays ?? '?'}일째).`,
    },
    credit,
    creditWhy: clampStr(ai?.creditWhy, MAX_ANALYSIS_CHARS),
    analysis: {
      synergy: clampStr(a.synergy, MAX_ANALYSIS_CHARS),
      curiosity: clampStr(a.curiosity, MAX_ANALYSIS_CHARS),
      clickDesire: clampStr(a.clickDesire, MAX_ANALYSIS_CHARS),
      camera: clampStr(a.camera, MAX_ANALYSIS_CHARS),
      graphics: clampStr(a.graphics, MAX_ANALYSIS_CHARS),
      emotion: clampStr(a.emotion, MAX_ANALYSIS_CHARS),
      promise: clampStr(a.promise, MAX_ANALYSIS_CHARS, '확인 전'),
      aiLook: clampStr(a.aiLook, MAX_ANALYSIS_CHARS),
      eyeOrder: {
        first: clampStr(eye.first, MAX_ANALYSIS_CHARS),
        second: clampStr(eye.second, MAX_ANALYSIS_CHARS),
        shrink: clampStr(eye.shrink, MAX_ANALYSIS_CHARS),
      },
    },
    transfer: clampStr(ai?.transfer, MAX_TRANSFER_CHARS),
    notTransferable: clampStr(ai?.notTransferable, MAX_ANALYSIS_CHARS),
    makeWith,
    tags,
    usedIn: [],
    contrast: {
      videoId: String(contrast?.videoId || ''),
      title: clampStr(contrast?.title, MAX_TITLE_CHARS),
      views: Number(contrast?.viewCount ?? 0),
      xMedian: contrastX,
      image: contrastImageRel,
      diff: clampStr(ai?.contrastDiff, MAX_ANALYSIS_CHARS),
    },
  };

  // indexLine 길이 제한(MAX_INDEX_LINE_CHARS = 320) 보장
  if (record.tags.emotion.length && record.tags.device.length && record.tags.situation.length && record.transfer) {
    if (indexLine(record).length > MAX_INDEX_LINE_CHARS) {
      record.tags = {
        emotion: record.tags.emotion.slice(0, 1),
        device: record.tags.device.slice(0, 1),
        situation: record.tags.situation.slice(0, 1),
      };
    }
    const over = indexLine(record).length - MAX_INDEX_LINE_CHARS;
    if (over > 0) {
      const keep = Math.max(10, record.transfer.length - over - 2);
      record.transfer = clampStr(record.transfer, keep);
    }
  }

  return record;
}

// ---------------- 바깥 API 호출 (YouTube · 이미지 · Gemini) ----------------

async function youtubeJson(path, params, ytKey) {
  const url = new URL(`https://www.googleapis.com/youtube/v3/${path}`);
  url.search = new URLSearchParams({...params, key: ytKey});
  const res = await fetch(url, {signal: AbortSignal.timeout(20000)});
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`YouTube ${path} ${res.status}: ${data?.error?.errors?.[0]?.reason || data?.error?.message || ''}`);
  return data;
}

async function defaultFetchChannelBundle(channelId, ytKey) {
  if (!channelId || !channelId.startsWith('UC')) return {subs: null, videos: []};
  const uploadsId = `UU${channelId.slice(2)}`;
  const shortsId = `UUSH${channelId.slice(2)}`;
  const [upData, shData, chData] = await Promise.all([
    youtubeJson('playlistItems', {part: 'contentDetails', playlistId: uploadsId, maxResults: String(PEER_SAMPLE_SIZE)}, ytKey),
    youtubeJson('playlistItems', {part: 'contentDetails', playlistId: shortsId, maxResults: String(PEER_SAMPLE_SIZE)}, ytKey).catch(() => ({items: []})),
    youtubeJson('channels', {part: 'statistics', id: channelId}, ytKey).catch(() => ({items: []})),
  ]);
  const chStat = chData.items?.[0]?.statistics;
  const subs = chStat && !chStat.hiddenSubscriberCount ? Number(chStat.subscriberCount) : null;
  const shortsIds = new Set((shData.items || []).map((it) => it.contentDetails?.videoId).filter(Boolean));
  const recentIds = [...new Set((upData.items || []).map((it) => it.contentDetails?.videoId).filter(Boolean))].slice(0, PEER_SAMPLE_SIZE);
  if (!recentIds.length) return {subs, videos: []};

  const vidData = await youtubeJson('videos', {part: 'snippet,statistics,contentDetails', id: recentIds.join(',')}, ytKey);
  const videos = (vidData.items || []).map((it) => {
    const dur = isoDurationSeconds(it.contentDetails?.duration);
    const urls = pickThumbUrls(it.id, it.snippet?.thumbnails);
    return {
      videoId: it.id,
      title: it.snippet?.title || '',
      channelId: it.snippet?.channelId || channelId,
      channelTitle: it.snippet?.channelTitle || '',
      viewCount: Number(it.statistics?.viewCount ?? NaN),
      publishedAt: it.snippet?.publishedAt || null,
      durationSeconds: dur,
      isShort: dur != null ? dur <= 60 || shortsIds.has(it.id) : (shortsIds.has(it.id) ? true : null),
      thumbnailUrl: urls[0] || null,
      thumbnailUrls: urls,
    };
  });
  return {subs, videos};
}

async function defaultDownloadThumbnail(video) {
  const urls = Array.isArray(video?.thumbnailUrls) && video.thumbnailUrls.length
    ? video.thumbnailUrls
    : pickThumbUrls(video?.videoId, {});
  for (const url of urls) {
    try {
      const res = await fetch(url, {signal: AbortSignal.timeout(20000)});
      if (!res.ok) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 500) continue;
      const mimeType = (res.headers.get('content-type') || '').includes('png') ? 'image/png' : 'image/jpeg';
      return {buffer: buf, mimeType, ext: mimeType === 'image/png' ? 'png' : 'jpg'};
    } catch { /* 다음 화질 URL 시도 */ }
  }
  throw new Error(`썸네일을 받지 못함(${video?.videoId || 'unknown'})`);
}

async function defaultAnalyzePairWithGemini({prompt, targetImage, contrastImage, geminiKey}) {
  const parts = [
    {inline_data: {mime_type: targetImage.mimeType || 'image/jpeg', data: targetImage.buffer.toString('base64')}},
    {inline_data: {mime_type: contrastImage.mimeType || 'image/jpeg', data: contrastImage.buffer.toString('base64')}},
    {text: prompt},
  ];
  let lastError = null;
  for (const model of GEMINI_TEXT_MODELS) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${geminiKey}`, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        signal: AbortSignal.timeout(120000),
        body: JSON.stringify({
          contents: [{parts}],
          generationConfig: {temperature: 0.2, responseMimeType: 'application/json'},
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error?.message || `Gemini ${res.status}`);
      const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
      if (!text) throw new Error('Gemini 빈 응답');
      const cleaned = (text.match(/```json\s*([\s\S]+?)\s*```/) || [null, text])[1].trim();
      const parsed = JSON.parse(cleaned);
      return {model, ai: Array.isArray(parsed) ? parsed[0] : parsed};
    } catch (err) {
      lastError = err;
    }
  }
  throw new Error(`Gemini 분석 실패: ${lastError?.message || '알 수 없음'}`);
}

function collectTrendKeywords(koreanTrends) {
  const keywords = [];
  for (const g of koreanTrends?.googleTrends || []) {
    if (g?.keyword) keywords.push(String(g.keyword).trim());
  }
  return [...new Set(keywords)].slice(0, 20);
}

function pickFallbackCompetitorChannels(projectDir, {existingVideoIds, scannedChannelIds, now}) {
  const itemsDir = join(projectDir, 'data', 'youtube', 'competitor-hub-v2', 'items');
  if (!existsSync(itemsDir)) return [];
  const items = [];
  for (const f of readdirSync(itemsDir).filter((x) => x.endsWith('.json'))) {
    const r = readJson(join(itemsDir, f), null);
    if (!r || !r.videoId || existingVideoIds.has(r.videoId)) continue;
    const ratioNum = Number(r.ratio?.outlierRatio ?? 0);
    if (r.ratio?.ratioMethod !== RATIO_METHOD || r.ratio?.ratioStatus !== 'ok' || ratioNum < 3) continue;
    const chId = r.channelId;
    if (!chId || scannedChannelIds.has(chId)) continue;
    const isShort = r.format === '쇼츠'; // 허브 항목은 형식 칸이 늘 있다. 길이(180초) 판정은 3분 이하 롱폼을 쇼츠로 잘못 셈(12/04 실측 1편)
    items.push({
      channelId: chId,
      title: r.channelTitle || '영어 채널',
      genre: '영어 학습',
      isShort: Boolean(isShort),
      outlierRatio: ratioNum,
      analyzedAt: r.analyzedAt || now.toISOString(),
    });
  }
  items.sort((a, b) => (a.isShort === b.isShort ? b.outlierRatio - a.outlierRatio : (a.isShort ? -1 : 1)));
  const seenCh = new Set();
  const channels = [];
  for (const it of items) {
    if (seenCh.has(it.channelId)) continue;
    seenCh.add(it.channelId);
    channels.push({channelId: it.channelId, title: it.title, genre: it.genre});
    if (channels.length >= 2) break;
  }
  return channels;
}

/**
 * 새 경쟁 허브(data/youtube/competitor-hub-v2/items/*.json) 중 고배수(v2 3배+)이면서
 * 아직 사례집에 없는 영상을 쇼츠 우선 + 채널 다양성(같은 채널 1편 먼저) 기준으로 고른다.
 */
export function pickCompetitorReportTargets(projectDir, {
  existingVideoIds = new Set(),
  failures = {},
  now = new Date(),
  limit = 4,
} = {}) {
  const itemsDir = join(projectDir, 'data', 'youtube', 'competitor-hub-v2', 'items');
  if (!existsSync(itemsDir) || limit <= 0) return [];
  const nowMs = new Date(now).getTime();
  const cooldownMs = FAILURE_COOLDOWN_DAYS * DAY_MS;

  const pool = [];
  for (const f of readdirSync(itemsDir).filter((x) => x.endsWith('.json'))) {
    const r = readJson(join(itemsDir, f), null);
    if (!r || !r.videoId || existingVideoIds.has(r.videoId)) continue;
    const failedAt = Date.parse(failures?.[r.videoId]?.failedAt || failures?.[r.videoId] || '');
    if (Number.isFinite(failedAt) && nowMs - failedAt < cooldownMs) continue;
    const ratioNum = Number(r.ratio?.outlierRatio ?? 0);
    if (r.ratio?.ratioMethod !== RATIO_METHOD || r.ratio?.ratioStatus !== 'ok' || ratioNum < 3) continue;
    const chId = r.channelId;
    if (!chId) continue;
    const dur = Number(r.durationSec);
    const isShort = r.format === '쇼츠' || (Number.isFinite(dur) && dur <= 180);
    const wrapped = {
      ...r,
      outlierRatio: ratioNum,
      ratioMethod: r.ratio?.ratioMethod,
      ratioStatus: r.ratio?.ratioStatus,
      meta: {
        videoId: r.videoId,
        title: r.title,
        channelId: chId,
        channelTitle: r.channelTitle,
        publishedAt: r.publishedAt,
        viewCount: r.stats?.viewCount ?? 0,
        durationSeconds: Number.isFinite(dur) ? dur : null,
      },
    };
    pool.push({
      videoId: r.videoId,
      channelId: chId,
      title: r.meta?.title || '',
      channelTitle: r.meta?.channelTitle || '영어 채널',
      genre: '영어 학습',
      isShort: Boolean(isShort),
      outlierRatio: Number(r.outlierRatio),
      ratioDenominator: Number.isFinite(Number(r.ratioDenominator)) ? Number(r.ratioDenominator) : null,
      ratioPeerCount: Number.isFinite(Number(r.ratioPeerCount)) ? Number(r.ratioPeerCount) : null,
      meta: r.meta || {},
    });
  }

  // 쇼츠 우선, 배수 높은 순으로 정렬
  pool.sort((a, b) => (a.isShort === b.isShort ? b.outlierRatio - a.outlierRatio : (a.isShort ? -1 : 1)));

  // 1차: 같은 채널은 1편씩만 먼저 골라 채널 다양화
  const picked = [];
  const seenVid = new Set();
  const seenCh = new Set();
  for (const item of pool) {
    if (picked.length >= limit) break;
    if (seenCh.has(item.channelId)) continue;
    seenCh.add(item.channelId);
    seenVid.add(item.videoId);
    picked.push(item);
  }
  // 2차: limit보다 모자라면 남은 후보로 보충
  for (const item of pool) {
    if (picked.length >= limit) break;
    if (seenVid.has(item.videoId)) continue;
    seenVid.add(item.videoId);
    picked.push(item);
  }
  return picked;
}

function createCaseSaver({
  projectDir,
  now,
  dryRun,
  downloadThumbnail,
  analyzePairWithGemini,
  trendsKeywords,
  lib,
  failures,
  existingVideoIds,
  existingIds,
  added,
  rejected,
  systemErrors,
}) {
  const imageBase = join(projectDir, 'data', 'youtube', 'transform-sheets');
  const caseImgDir = join(imageBase, 'images', 'packaging-cases');

  return async function saveCandidatePair(picked) {
    const {target, contrast, channel, ratio, format, subs, sourceType} = picked;
    const today = toKstDate(now);
    const id = makeUniqueCaseId({format, videoId: target.videoId, existingIds});
    const ageDays = target.publishedAt ? Math.max(0, Math.round((now.getTime() - Date.parse(target.publishedAt)) / DAY_MS)) : null;
    const numbers = {
      views: Number(target.viewCount ?? 0),
      subs,
      channelMedian: ratio.ratioDenominator,
      xMedian: ratio.outlierRatio,
      peerCount: ratio.ratioPeerCount,
      ageDays,
    };

    if (dryRun) {
      existingVideoIds.add(target.videoId);
      existingIds.add(id);
      added.push({id, videoId: target.videoId, format, genre: channel.genre, xMedian: ratio.outlierRatio, dryRun: true});
      return true;
    }

    let targetImg;
    let contrastImg;
    try {
      [targetImg, contrastImg] = await Promise.all([downloadThumbnail(target), downloadThumbnail(contrast)]);
    } catch (err) {
      failures[target.videoId] = {failedAt: now.toISOString(), reason: String(err.message).slice(0, 200)};
      rejected.push({videoId: target.videoId, reason: err.message});
      return false;
    }

    let aiResult;
    try {
      const prompt = buildPackagingCasePrompt({target, contrast, channel, numbers, trendsKeywords});
      aiResult = await analyzePairWithGemini({prompt, targetImage: targetImg, contrastImage: contrastImg});
    } catch (err) {
      if (isTransientError(err.message)) {
        systemErrors.push(`AI 분석(${target.videoId}): ${err.message}`);
      } else {
        failures[target.videoId] = {failedAt: now.toISOString(), reason: String(err.message).slice(0, 200)};
        rejected.push({videoId: target.videoId, reason: err.message});
      }
      return false;
    }

    const imageRel = `images/packaging-cases/${id}-default.${targetImg.ext || 'jpg'}`;
    const contrastImageRel = `images/packaging-cases/${id}-contrast.${contrastImg.ext || 'jpg'}`;
    const absImg = join(imageBase, imageRel);
    const absContrastImg = join(imageBase, contrastImageRel);

    const record = buildCaseRecord({
      id,
      target,
      contrast,
      channel,
      numbers,
      ai: aiResult.ai,
      model: aiResult.model,
      addedAt: today,
      source: sourceType,
      imageRel,
      contrastImageRel,
    });

    mkdirSync(caseImgDir, {recursive: true});
    writeFileSync(absImg, targetImg.buffer);
    writeFileSync(absContrastImg, contrastImg.buffer);

    const nextLib = {...lib, updatedAt: today, cases: [...(lib.cases || []), record]};
    const problems = validateCases(nextLib, {imageExists: (rel) => existsSync(join(imageBase, rel))});
    if (problems.length) {
      removeFileSync(absImg); // 한글 경로에서 rmSync가 프로세스를 죽임(bug-20261214-2)
      removeFileSync(absContrastImg);
      const reason = `사례집 검사 실패: ${problems.slice(0, 3).join(' / ')}`;
      failures[target.videoId] = {failedAt: now.toISOString(), reason: reason.slice(0, 200)};
      rejected.push({videoId: target.videoId, reason});
      return false;
    }

    lib.updatedAt = today;
    lib.cases = nextLib.cases;
    existingVideoIds.add(target.videoId);
    existingIds.add(id);
    added.push({
      id: record.id,
      videoId: record.videoId,
      format: record.format,
      genre: record.genre,
      credit: record.credit,
      xMedian: record.numbers.xMedian,
    });
    return true;
  };
}

/**
 * 썸네일·제목 사례집 새벽 자동 수집을 실행한다.
 */
export async function collectPackagingCases({
  projectDir = defaultProjectDir,
  now = new Date(),
  limit = DAILY_CASE_LIMIT,
  channelsPerRun = CHANNELS_PER_RUN,
  dryRun = false,
  deps = {},
} = {}) {
  loadEnv(projectDir);
  const ytKey = deps.ytKey ?? process.env.YOUTUBE_API_KEY;
  const geminiKey = deps.geminiKey ?? (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY);
  if (!ytKey || !geminiKey) throw new Error('.env에 YOUTUBE_API_KEY와 GEMINI_API_KEY가 필요합니다');

  const fetchChannelBundle = deps.fetchChannelBundle || ((chId) => defaultFetchChannelBundle(chId, ytKey));
  const downloadThumbnail = deps.downloadThumbnail || defaultDownloadThumbnail;
  const analyzePairWithGemini = deps.analyzePairWithGemini || ((args) => defaultAnalyzePairWithGemini({...args, geminiKey}));

  const dataDir = join(projectDir, 'data', 'youtube');
  const casesFile = join(dataDir, 'packaging-cases.json');
  const sourcesFile = join(dataDir, SOURCES_FILENAME);

  const lib = loadCases(casesFile);
  if (!lib.updatedAt) lib.updatedAt = toKstDate(now);
  const sources = readJson(sourcesFile, {schemaVersion: 1, updatedAt: toKstDate(now), channels: [], failures: {}});
  const channels = Array.isArray(sources.channels) ? sources.channels : [];

  const keepSince = now.getTime() - FAILURE_RETENTION_DAYS * DAY_MS;
  const failures = Object.fromEntries(
    Object.entries(sources.failures || {}).filter(([, v]) => {
      const t = Date.parse(v?.failedAt || v || '');
      return Number.isFinite(t) && t >= keepSince;
    }),
  );

  const existingVideoIds = new Set((lib.cases || []).map((c) => c.videoId).filter(Boolean));
  const existingIds = new Set((lib.cases || []).map((c) => c.id).filter(Boolean));
  const activeCases = (lib.cases || []).filter((c) => c.status === 'active');
  const shortsRatio = activeCases.length ? activeCases.filter((c) => c.format === 'SHORTS').length / activeCases.length : 0;
  const firstPrefer = shortsRatio < 0.4 ? 'SHORTS' : 'LONGFORM';
  const slotPrefers = Array.from({length: Math.max(0, limit)}, (_, i) => (i % 2 === 0 ? firstPrefer : (firstPrefer === 'SHORTS' ? 'LONGFORM' : 'SHORTS')));

  const koreanTrends = readJson(join(dataDir, 'korean-trends.json'), null);
  const trendsKeywords = collectTrendKeywords(koreanTrends);

  const toScan = selectChannelsToScan(channels, channelsPerRun);
  const scannedChannelIds = new Set();
  const added = [];
  const rejected = [];
  const systemErrors = [];
  let candidatesFound = 0;

  const tryPickFromChannel = async (ch, sourceType, preferFormat) => {
    let bundle;
    try {
      bundle = await fetchChannelBundle(ch.channelId);
    } catch (err) {
      systemErrors.push(`채널 조회(${ch.title || ch.channelId}): ${err.message}`);
      return null;
    }
    if (ch.lastScannedAt !== undefined) ch.lastScannedAt = now.toISOString();
    scannedChannelIds.add(ch.channelId);

    const pair = pickChannelOutlierPair({
      channel: ch,
      channelVideos: bundle?.videos || [],
      existingVideoIds,
      failures,
      now,
      preferFormat,
    });
    if (!pair) return null;
    return {...pair, subs: bundle?.subs ?? null, sourceType};
  };

  const saveCandidatePair = createCaseSaver({
    projectDir, now, dryRun, downloadThumbnail, analyzePairWithGemini, trendsKeywords,
    lib, failures, existingVideoIds, existingIds, added, rejected, systemErrors,
  });

  const processCandidate = async (picked) => {
    candidatesFound += 1;
    return saveCandidatePair(picked);
  };

  // 1) 주 원천: 이웃 분야 개인·팀 유튜버 채널 순환 스캔
  for (const ch of toScan) {
    if (added.length >= limit) break;
    const prefer = slotPrefers[added.length] ?? firstPrefer;
    const picked = await tryPickFromChannel(ch, 'trend', prefer);
    if (picked) await processCandidate(picked);
  }

  // 2) 보조 원천 A: 한국 인기 급상승 중 음악·게임·방송·예고편 제외한 일반인 채널(아직 부족할 때만)
  if (added.length < limit && koreanTrends?.youtubePopular?.length) {
    const popChannels = [];
    const seen = new Set(scannedChannelIds);
    for (const v of koreanTrends.youtubePopular) {
      if (isExcludedPopularChannel(v)) continue;
      if (!v.channelId || seen.has(v.channelId)) continue;
      seen.add(v.channelId);
      popChannels.push({channelId: v.channelId, title: v.channelTitle || '한국 일반 채널', genre: '한국 급상승 일반'});
      if (popChannels.length >= 2) break;
    }
    for (const ch of popChannels) {
      if (added.length >= limit) break;
      const prefer = slotPrefers[added.length] ?? firstPrefer;
      const picked = await tryPickFromChannel(ch, 'trend', prefer);
      if (picked) await processCandidate(picked);
    }
  }

  // 3) 보조 원천 B: 영어 분야 비중이 30% 미만일 때만 outlier-reports의 v2 3배+ 영상 1편 이내 보충
  const englishCount = activeCases.filter((c) => /영어/.test(String(c.genre || ''))).length
    + added.filter((c) => /영어/.test(String(c.genre || ''))).length;
  const totalCount = activeCases.length + added.length;
  if (added.length < limit && totalCount > 0 && (englishCount / totalCount) < 0.3) {
    const compChannels = pickFallbackCompetitorChannels(projectDir, {existingVideoIds, scannedChannelIds, now});
    for (const ch of compChannels) {
      if (added.length >= limit) break;
      const prefer = slotPrefers[added.length] ?? firstPrefer;
      const picked = await tryPickFromChannel(ch, 'competitor', prefer);
      if (picked) await processCandidate(picked);
    }
  }

  if (!dryRun) {
    if (added.length > 0) {
      const capped = enforceActiveCaseCap(lib, {maxActive: MAX_ACTIVE_CASES});
      lib.cases = capped.lib.cases;
      mkdirSync(dirname(casesFile), {recursive: true});
      writeFileSync(casesFile, `${JSON.stringify(lib, null, 2)}\n`, 'utf8');
    }
    sources.updatedAt = toKstDate(now);
    sources.channels = channels;
    sources.failures = failures;
    mkdirSync(dirname(sourcesFile), {recursive: true});
    writeFileSync(sourcesFile, `${JSON.stringify(sources, null, 2)}\n`, 'utf8');
  }

  if (added.length === 0 && systemErrors.length > 0) {
    throw new Error(`썸네일 사례집 자동 수집 실패 (${systemErrors.join(' | ').slice(0, 220)})`);
  }

  return {
    added,
    scannedChannels: scannedChannelIds.size,
    candidatesFound,
    rejected,
    ...(added.length === 0 ? {note: `기준(${MIN_OUTLIER_RATIO}배+·대조군)을 넘은 새 사례 없음`} : {}),
  };
}

/**
 * 이미 보유한 경쟁 리포트(data/youtube/outlier-reports/*.json) 중 고배수 썸네일을
 * 같은 채널 평소 대조 영상과 짝지어 사례집(packaging-cases.json)으로 승격한다.
 */
export async function collectFromOutlierReports({
  projectDir = defaultProjectDir,
  now = new Date(),
  limit = 4,
  dryRun = false,
  deps = {},
} = {}) {
  loadEnv(projectDir);
  const ytKey = deps.ytKey ?? process.env.YOUTUBE_API_KEY;
  const geminiKey = deps.geminiKey ?? (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY);
  if (!ytKey || !geminiKey) throw new Error('.env에 YOUTUBE_API_KEY와 GEMINI_API_KEY가 필요합니다');

  const fetchChannelBundle = deps.fetchChannelBundle || ((chId) => defaultFetchChannelBundle(chId, ytKey));
  const downloadThumbnail = deps.downloadThumbnail || defaultDownloadThumbnail;
  const analyzePairWithGemini = deps.analyzePairWithGemini || ((args) => defaultAnalyzePairWithGemini({...args, geminiKey}));

  const dataDir = join(projectDir, 'data', 'youtube');
  const casesFile = join(dataDir, 'packaging-cases.json');
  const sourcesFile = join(dataDir, SOURCES_FILENAME);

  const lib = loadCases(casesFile);
  if (!lib.updatedAt) lib.updatedAt = toKstDate(now);
  const sources = readJson(sourcesFile, {schemaVersion: 1, updatedAt: toKstDate(now), channels: [], failures: {}});

  const keepSince = now.getTime() - FAILURE_RETENTION_DAYS * DAY_MS;
  const failures = Object.fromEntries(
    Object.entries(sources.failures || {}).filter(([, v]) => {
      const t = Date.parse(v?.failedAt || v || '');
      return Number.isFinite(t) && t >= keepSince;
    }),
  );

  const existingVideoIds = new Set((lib.cases || []).map((c) => c.videoId).filter(Boolean));
  const existingIds = new Set((lib.cases || []).map((c) => c.id).filter(Boolean));
  const koreanTrends = readJson(join(dataDir, 'korean-trends.json'), null);
  const trendsKeywords = collectTrendKeywords(koreanTrends);

  const candidates = pickCompetitorReportTargets(projectDir, {
    existingVideoIds,
    failures,
    now,
    limit: Math.max(limit * 3, limit),
  });

  const added = [];
  const rejected = [];
  const systemErrors = [];
  const bundleCache = new Map();

  const saveCandidatePair = createCaseSaver({
    projectDir, now, dryRun, downloadThumbnail, analyzePairWithGemini, trendsKeywords,
    lib, failures, existingVideoIds, existingIds, added, rejected, systemErrors,
  });

  for (const cand of candidates) {
    if (added.length >= limit) break;
    let bundle = bundleCache.get(cand.channelId);
    if (!bundle) {
      try {
        bundle = await fetchChannelBundle(cand.channelId);
        bundleCache.set(cand.channelId, bundle);
      } catch (err) {
        systemErrors.push(`채널 조회(${cand.channelTitle}): ${err.message}`);
        continue;
      }
    }
    const channelVideos = bundle?.videos || [];
    const found = channelVideos.find((v) => v.videoId === cand.videoId);
    const target = found || {
      videoId: cand.videoId,
      title: cand.meta?.title || cand.title || '',
      channelId: cand.channelId,
      channelTitle: cand.channelTitle,
      viewCount: Number(cand.meta?.viewCount ?? NaN),
      publishedAt: cand.meta?.publishedAt || null,
      durationSeconds: cand.meta?.durationSeconds ?? null,
      isShort: cand.isShort,
      thumbnailUrl: cand.meta?.thumbnail || `https://i.ytimg.com/vi/${cand.videoId}/maxresdefault.jpg`,
      thumbnailUrls: pickThumbUrls(cand.videoId, cand.meta?.thumbnail ? {maxres: {url: cand.meta.thumbnail}} : {}),
    };
    const peerRatio = computePeerRatio({video: target, channelVideos, now});
    const ratio = peerRatio.ratioStatus === 'ok' && peerRatio.outlierRatio != null
      ? peerRatio
      : {outlierRatio: cand.outlierRatio, ratioDenominator: cand.ratioDenominator, ratioPeerCount: cand.ratioPeerCount};
    const contrast = selectContrastCandidate(channelVideos, target, ratio.ratioDenominator, now);
    if (!contrast) {
      rejected.push({videoId: cand.videoId, reason: '같은 채널 대조 영상 부족'});
      continue;
    }
    await saveCandidatePair({
      target,
      contrast,
      channel: {channelId: cand.channelId, title: cand.channelTitle, genre: cand.genre},
      ratio,
      format: target.isShort ? 'SHORTS' : 'LONGFORM',
      subs: bundle?.subs ?? null,
      sourceType: 'competitor',
    });
  }

  if (!dryRun) {
    if (added.length > 0) {
      const capped = enforceActiveCaseCap(lib, {maxActive: MAX_ACTIVE_CASES});
      lib.cases = capped.lib.cases;
      mkdirSync(dirname(casesFile), {recursive: true});
      writeFileSync(casesFile, `${JSON.stringify(lib, null, 2)}\n`, 'utf8');
    }
    sources.updatedAt = toKstDate(now);
    sources.failures = failures;
    mkdirSync(dirname(sourcesFile), {recursive: true});
    writeFileSync(sourcesFile, `${JSON.stringify(sources, null, 2)}\n`, 'utf8');
  }

  if (added.length === 0 && systemErrors.length > 0) {
    throw new Error(`보유 리포트 사례 승격 실패 (${systemErrors.join(' | ').slice(0, 220)})`);
  }

  return {added, candidatesFound: candidates.length, rejected};
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const fromReports = args.includes('--from-reports');
  const numArg = (flag, def) => {
    const i = args.indexOf(flag);
    if (i === -1 || args[i + 1] == null) return def;
    const n = Number(args[i + 1]);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : def;
  };
  const limit = numArg('--limit', fromReports ? 4 : DAILY_CASE_LIMIT);
  const channelsPerRun = numArg('--channels', CHANNELS_PER_RUN);
  const dryRun = args.includes('--dry-run');
  try {
    const res = fromReports
      ? await collectFromOutlierReports({limit, dryRun})
      : await collectPackagingCases({limit, channelsPerRun, dryRun});
    console.log(JSON.stringify(res, null, 2));
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
}
