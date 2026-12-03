import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { classifyAudienceDnaEntry } from './audience-dna.mjs';
import { lookupVolumes, normalizeKeyword as normalizeNaverKeyword } from './blog/keyword-volume.mjs';

const DEFAULT_MAX_AGE_HOURS = 48;

const NOISE_ENGLISH_RE = /\b(bts|reaction|kpop|k-pop|mukbang|vlog|asmr|cover|fancam|game|minecraft|roblox|idol|mv|teaser|trailer|tiktok|dance|challenge|prank|meme|cosplay|anime|soccer|football|baseball|nba|fifa|stock|bitcoin|crypto|makeup|skincare|diet|recipe|unboxing|live|concert|stage)\b/i;
const NOISE_KO_RE = /(리프팅|메이크업|논란|라이브|사모예드|주가|나스닥|월드컵|건강보험|먹방|브이로그|팬캠|코스프레|아이돌|예고편|티저|언박싱|다이어트|레시피|듀로|모몽가|벽\s*통과|슈뻘맨|아이언하트)/;
const ENGLISH_LEARNING_KO_RE = /(영어|영단어|영문법|회화|발음|어순|전치사|시제|관사|동사|문장|미드|독해|청해|리스닝|스피킹|원어민|콩글리시|구동사|뉘앙스|표현|파닉스|스펠링|알파벳|억양|연음|강세|묵음|철자|단어|흘려듣기|입근육|버터발음|섀도잉|쉐도잉)/;
const ENGLISH_WORD_OR_PHRASE_RE = /^[a-z][a-z\s'\-]{1,48}$/i;
const AMBIGUOUS_RE = /(트렌드|추천|꿀팁|뉴스|이슈|요약|후기|리뷰|정리|비교)/;
const AUDIENCE_LEARNING_VOCAB_RE = /^(흘려듣기|버터발음|입근육|섀도잉|쉐도잉|미드쉐도잉|연음|파닉스|발성|강세|억양|묵음|발음기호|알파벳 음가)$/;
const AUDIENCE_SKIP_CONTEXT_RE = /(견종|독일\s*현지|애니메이션\s*원본|필터\s*앱)/;
const AUDIENCE_LEARNING_CONTEXT_RE = /(발음|단어|스펠링|표현|연음|모음|자음|소리|뜻|읽|직역|관용구)/;
const AUDIENCE_VOCAB_NOISE_RE = /(개빡|짜맞춤|헬스임|까막눈|10선|공부함$|뱉음$)/;
const AUDIENCE_STOPWORDS = new Set([
  'ai', 'pdf', 'ar', 'ng', 'la', 'abcd', 'input', 'output', 'cartoon', 'name', 'slang',
  'youtube', 'shorts', 'labrador', 'poodle', 'chihuahua', 'pomeranian', 'palm', 'rain',
  'munchen', 'english', 'korean', 'native', 'spring', 'onion', 'the', 'and', 'for',
  'with', 'from', 'that', 'this', 'you', 'not', 'are', 'can', 'how', 'what', 'why',
  'its', 'most', 'literal', 'conclusion', 'taken', 'don', 'didn', 'pen', 'gon', 'gle',
]);

function readJsonSafe(filePath, fallback = null) {
  try {
    if (!existsSync(filePath)) return fallback;
    return JSON.parse(readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function normalizeKeyword(raw) {
  return String(raw || '')
    .replace(/\s+/g, ' ')
    .trim();
}

function addCandidate(map, rawKeyword, source, meta = {}) {
  const keyword = normalizeKeyword(rawKeyword);
  if (!keyword || keyword.length < 2) return;
  const key = keyword.toLowerCase();
  const existing = map.get(key) || {
    keyword,
    sources: [],
    metrics: {},
  };
  if (!existing.sources.includes(source)) existing.sources.push(source);
  if (meta.views != null && Number.isFinite(Number(meta.views))) {
    existing.metrics.views = Math.max(existing.metrics.views || 0, Number(meta.views));
  }
  if (meta.impressions != null && Number.isFinite(Number(meta.impressions))) {
    existing.metrics.impressions = Math.max(existing.metrics.impressions || 0, Number(meta.impressions));
  }
  if (meta.ctr != null && Number.isFinite(Number(meta.ctr))) {
    existing.metrics.ctr = Math.max(existing.metrics.ctr || 0, Number(meta.ctr));
  }
  if (meta.searchVolume != null && Number.isFinite(Number(meta.searchVolume))) {
    existing.metrics.searchVolume = Math.max(existing.metrics.searchVolume || 0, Number(meta.searchVolume));
  }
  if (meta.channelCount != null && Number.isFinite(Number(meta.channelCount))) {
    existing.metrics.channelCount = Math.max(existing.metrics.channelCount || 0, Number(meta.channelCount));
  }
  if (meta.occurrences != null && Number.isFinite(Number(meta.occurrences))) {
    existing.metrics.occurrences = Math.max(existing.metrics.occurrences || 0, Number(meta.occurrences));
  }
  if (meta.clicks != null && Number.isFinite(Number(meta.clicks))) {
    existing.metrics.clicks = Math.max(existing.metrics.clicks || 0, Number(meta.clicks));
  }
  if (meta.note) existing.metrics.note = meta.note;
  map.set(key, existing);
}

/**
 * audience-dna.json 한 항목에서 키워드 후보를 꺼낸다.
 * 테스트/레거시 필드(keyword/topic/keywords)를 우선 유지하고,
 * 실데이터(text/type)는 잡음을 빼고 학습 어휘·구체 영단어/표현만 추출한다.
 */
export function extractAudienceDnaKeywords(entry) {
  if (!entry || typeof entry !== 'object') return [];
  const legacy = [entry?.keyword, entry?.topic, ...(Array.isArray(entry?.keywords) ? entry.keywords : [])]
    .map(normalizeKeyword)
    .filter(Boolean);
  if (legacy.length) return Array.from(new Set(legacy));

  if (typeof entry.text !== 'string') return [];
  const rawText = normalizeKeyword(entry.text);
  if (!rawText) return [];

  const { bucket } = classifyAudienceDnaEntry(entry);
  if (bucket === 'exclude') return [];

  if (entry.type === 'vocabulary') {
    if (rawText.length < 2 || rawText.length > 20) return [];
    if (NOISE_ENGLISH_RE.test(rawText.toLowerCase()) || NOISE_KO_RE.test(rawText) || AUDIENCE_VOCAB_NOISE_RE.test(rawText)) return [];
    if (
      AUDIENCE_LEARNING_VOCAB_RE.test(rawText) ||
      ((entry.occurrences ?? 1) >= 2 && (ENGLISH_LEARNING_KO_RE.test(rawText) || ENGLISH_WORD_OR_PHRASE_RE.test(rawText)))
    ) {
      return [rawText];
    }
    return [];
  }

  if ((entry.type === 'painPoint' || entry.type === 'question') && bucket === 'specific') {
    if (AUDIENCE_SKIP_CONTEXT_RE.test(rawText)) return [];
    const results = [];
    const seenLower = new Set();
    const quotedWordsLower = new Set();

    // 1) 따옴표('...' / "...") 안 영어 단어·구(1~5단어)
    const quoteRe = /(?:^|[\s(])['"]([A-Za-z][A-Za-z'\s\-]{1,36})['"](?=[\s).,!?:;가-힣]|$)/g;
    let match;
    while ((match = quoteRe.exec(rawText)) !== null) {
      const phrase = normalizeKeyword(match[1]).replace(/['\-]+$/, '');
      const words = phrase.split(/\s+/).filter(Boolean);
      if (words.length < 1 || words.length > 5) continue;
      const lower = phrase.toLowerCase();
      if (words.every((w) => AUDIENCE_STOPWORDS.has(w.toLowerCase()))) continue;
      if (AUDIENCE_STOPWORDS.has(lower)) continue;
      if (NOISE_ENGLISH_RE.test(lower)) continue;
      if (!seenLower.has(lower)) {
        seenLower.add(lower);
        results.push(phrase);
      }
      for (const w of words) quotedWordsLower.add(w.toLowerCase());
    }

    // 2) 학습 맥락이 확인된 경우에만 본문 속 단독 영단어(3~18자) 추출
    if (AUDIENCE_LEARNING_CONTEXT_RE.test(rawText)) {
      const wordRe = /\b[A-Za-z]{3,18}\b/g;
      let wm;
      while ((wm = wordRe.exec(rawText)) !== null) {
        const word = wm[0];
        const lower = word.toLowerCase();
        if (AUDIENCE_STOPWORDS.has(lower) || quotedWordsLower.has(lower) || NOISE_ENGLISH_RE.test(lower)) continue;
        if (!seenLower.has(lower)) {
          seenLower.add(lower);
          results.push(word);
        }
      }
    }
    return results;
  }

  return [];
}

/**
 * 5개 소스(market-demand, analytics-latest, audience-dna, english-search-console, naver-trends)에서
 * 키워드 후보를 중복 없이 모은다.
 */
export function collectMultiSourceKeywords(projectDir) {
  const map = new Map();

  // 1. market-demand.json (byKeyword + discoveredKeywords)
  const marketDemand = readJsonSafe(join(projectDir, 'data/youtube/market-demand.json'), {});
  if (marketDemand && typeof marketDemand.byKeyword === 'object' && !Array.isArray(marketDemand.byKeyword)) {
    for (const [kw, info] of Object.entries(marketDemand.byKeyword)) {
      addCandidate(map, kw, 'market-demand', {
        searchVolume: info?.searchVolume ?? info?.volume ?? info?.demandScore,
        channelCount: info?.channelCount ?? info?.channels,
      });
    }
  } else if (Array.isArray(marketDemand?.byKeyword)) {
    for (const info of marketDemand.byKeyword) {
      addCandidate(map, info?.keyword || info?.term, 'market-demand', {
        searchVolume: info?.searchVolume ?? info?.volume,
        channelCount: info?.channelCount,
      });
    }
  }
  const discovered = marketDemand?.d7AutonomousCycle?.discoveredKeywords;
  if (Array.isArray(discovered)) {
    for (const item of discovered) {
      const kw = typeof item === 'string' ? item : item?.keyword || item?.term;
      addCandidate(map, kw, 'market-demand-discovered', {
        searchVolume: typeof item === 'object' ? item?.searchVolume : undefined,
      });
    }
  }

  // 2. analytics-latest.json (searchTerms)
  const analytics = readJsonSafe(join(projectDir, 'data/youtube/analytics-latest.json'), {});
  const searchTerms = analytics?.searchTerms || analytics?.topSearchTerms || [];
  if (Array.isArray(searchTerms)) {
    for (const item of searchTerms) {
      const kw = typeof item === 'string' ? item : item?.insightTrafficSourceDetail || item?.term || item?.keyword || item?.query;
      addCandidate(map, kw, 'youtube-analytics', {
        views: typeof item === 'object' ? item?.views : undefined,
        impressions: typeof item === 'object' ? item?.impressions : undefined,
        ctr: typeof item === 'object' ? item?.ctr : undefined,
      });
    }
  }

  // 3. audience-dna.json (entries)
  const audienceDna = readJsonSafe(join(projectDir, 'data/youtube/audience-dna.json'), {});
  const dnaEntries = audienceDna?.entries || [];
  if (Array.isArray(dnaEntries)) {
    for (const entry of dnaEntries) {
      const candidates = extractAudienceDnaKeywords(entry);
      for (const kw of candidates) {
        addCandidate(map, kw, 'audience-dna', {
          note: entry?.segment || entry?.label || entry?.type,
          occurrences: entry?.occurrences,
        });
      }
    }
  }

  // 4. english-search-console.json (queries / rows)
  const gsc = readJsonSafe(join(projectDir, 'data/blog/english-search-console.json'), {});
  const gscRows = Array.isArray(gsc?.queries) ? gsc.queries : Array.isArray(gsc?.rows) ? gsc.rows : [];
  for (const row of gscRows) {
    const kw = typeof row === 'string'
      ? row
      : row?.query || row?.keyword || (Array.isArray(row?.keys) ? row.keys[0] : '');
    if (!kw) continue;
    addCandidate(map, kw, 'english-search-console', {
      impressions: row?.impressions,
      clicks: row?.clicks,
      views: row?.clicks,
    });
  }

  // 5. naver-trends.json (optional external/manual trends file)
  const naverTrends = readJsonSafe(join(projectDir, 'data/youtube/naver-trends.json'), null);
  const trendList = Array.isArray(naverTrends) ? naverTrends : naverTrends?.keywords || naverTrends?.items || [];
  if (Array.isArray(trendList)) {
    for (const item of trendList) {
      const kw = typeof item === 'string' ? item : item?.keyword || item?.term || item?.query;
      addCandidate(map, kw, 'naver-trends', {
        searchVolume: typeof item === 'object' ? item?.ratio ?? item?.searchVolume : undefined,
      });
    }
  }

  return Array.from(map.values());
}

/**
 * 규칙 기반 3단계 의미 분류 (유지 / 보류 / 제외).
 * AI 호출이 꺼져 있거나 실패할 때 기본 안전망으로 동작한다.
 */
export function heuristicTriageKeyword(keyword, meta = {}) {
  const kw = normalizeKeyword(keyword);
  if (!kw || kw.length < 2) {
    return { status: 'exclude', reason: '빈 키워드 또는 1글자 이하', confidence: 0.99, method: 'heuristic' };
  }
  const lower = kw.toLowerCase();

  if (lower.includes('skidrow') || kw.includes('쉬운영어')) {
    return { status: 'exclude', reason: '채널 자체 이름 또는 비관련 고유명사', confidence: 0.98, method: 'heuristic' };
  }
  if (/\s[-–—|]\s/.test(kw) || /(?:^|\s)@|https?:\/\/|youtu\.be/i.test(kw)) {
    return { status: 'exclude', reason: 'URL·핸들·영상 제목 형태 검색어', confidence: 0.97, method: 'heuristic' };
  }
  if (NOISE_ENGLISH_RE.test(lower) || NOISE_KO_RE.test(kw)) {
    return { status: 'exclude', reason: '영어 학습과 무관한 비학습 잡음', confidence: 0.96, method: 'heuristic' };
  }
  if (ENGLISH_LEARNING_KO_RE.test(kw)) {
    return { status: 'keep', reason: '영어 학습 핵심 한국어 키워드 포함', confidence: 0.92, method: 'heuristic' };
  }
  if (ENGLISH_WORD_OR_PHRASE_RE.test(kw)) {
    if (AMBIGUOUS_RE.test(kw)) {
      return { status: 'hold', reason: '학습 의도 확인 필요', confidence: 0.65, method: 'heuristic' };
    }
    return { status: 'keep', reason: '영어 표현/어휘 학습 후보', confidence: 0.85, method: 'heuristic' };
  }
  if (AMBIGUOUS_RE.test(kw) || (meta?.sources || []).includes('naver-trends')) {
    return { status: 'hold', reason: '영어 학습 연결성 추가 검토 필요', confidence: 0.6, method: 'heuristic' };
  }
  return { status: 'hold', reason: '학습 주제 연관성 미확정(보류)', confidence: 0.55, method: 'heuristic' };
}

async function classifyWithGemini(items, { apiKey, model = 'gemini-2.5-flash', fetchImpl = fetch } = {}) {
  if (!apiKey || !items.length) return null;
  const prompt = [
    '다음 키워드 목록을 한국인 3060 영어 학습 채널("이해하면 쉬운영어") 기획 관점에서 3단계로 분류하라.',
    '분류 기준:',
    '- keep: 영어 문법·어순·어휘·발음·회화·원어민 뉘앙스 등 영어 학습과 직접 관련',
    '- hold: 영어 학습으로 풀 수 있는지 애매해 추가 확인이 필요한 주제',
    '- exclude: K-pop/BTS reaction·게임·브이로그·URL·잡음 등 영어 학습과 무관',
    '반드시 JSON 배열만 반환하라: [{"keyword":"...","status":"keep|hold|exclude","reason":"짧은 한국어 사유"}]',
    `키워드: ${JSON.stringify(items.map((x) => x.keyword))}`,
  ].join('\n');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.1 },
    }),
  });
  if (!res.ok) throw new Error(`Gemini API ${res.status}`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) return null;
  const parsed = JSON.parse(text);
  if (!Array.isArray(parsed)) return null;
  const byKey = new Map();
  for (const row of parsed) {
    if (!row?.keyword) continue;
    const status = ['keep', 'hold', 'exclude'].includes(row.status) ? row.status : 'hold';
    byKey.set(normalizeKeyword(row.keyword).toLowerCase(), {
      status,
      reason: String(row.reason || 'AI 분류'),
      confidence: 0.9,
      method: 'gemini',
    });
  }
  return byKey;
}

/**
 * overrides(수동 확정) 최우선 적용 -> 선택적 AI 분류 -> 규칙 폴백.
 */
export async function classifyKeywords(items, opts = {}) {
  const { overrides = {}, useAi = false, apiKey = process.env.GEMINI_API_KEY, model, fetchImpl } = opts;
  const normalizedOverrides = new Map();
  for (const [k, v] of Object.entries(overrides || {})) {
    if (v && ['keep', 'hold', 'exclude'].includes(v.status)) {
      normalizedOverrides.set(normalizeKeyword(k).toLowerCase(), v);
    }
  }

  let aiMap = null;
  const needClassification = items.filter((item) => !normalizedOverrides.has(item.keyword.toLowerCase()));
  if (useAi && apiKey && needClassification.length > 0) {
    try {
      aiMap = await classifyWithGemini(needClassification, { apiKey, model, fetchImpl });
    } catch {
      aiMap = null;
    }
  }

  return items.map((item) => {
    const key = item.keyword.toLowerCase();
    const override = normalizedOverrides.get(key);
    if (override) {
      return {
        ...item,
        status: override.status,
        reason: override.reason || '수동 확정(override)',
        confidence: 1.0,
        method: 'override',
      };
    }
    const aiHit = aiMap?.get(key);
    if (aiHit) {
      return { ...item, ...aiHit };
    }
    const fallback = heuristicTriageKeyword(item.keyword, item);
    return { ...item, ...fallback };
  });
}

function extractStudioCandidates(studioResearch) {
  const raw = studioResearch?.candidates;
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object') return Object.values(raw);
  return [];
}

const DRAWER_SPECIFIC_RE = /(연음|축약|묵음|강세|억양|테스트|안\s*들리|이유|어디서부터|미드|흘려듣기|버터발음|입근육|쉐도잉|섀도잉|구동사|뉘앙스|전치사|시제|관사|스펠링|철자|알파벳)/;
const DRAWER_BROAD_RE = /(영어\s*공부법|영어\s*공부|기초\s*영어|영어\s*기초|영단어|파닉스|왕초보|생활\s*영어|영어\s*회화|영어\s*발음(\s*(규칙|원리))?|미국식\s*발음\s*규칙|영어\s*읽는\s*법|영어\s*듣기|영문법)/;

/**
 * 유지(keep) 키워드를 2서랍으로 나눈다.
 * - broad_topic: 서랍 A · 큰 주제(유입 그릇)
 * - specific_material: 서랍 B · 구체 소재(영상 알맹이)
 */
export function classifyKeywordDrawer(keyword, item = {}) {
  const kw = normalizeKeyword(keyword);
  if (!kw) return 'broad_topic';
  if (ENGLISH_WORD_OR_PHRASE_RE.test(kw)) return 'specific_material';
  if (DRAWER_SPECIFIC_RE.test(kw)) return 'specific_material';
  if (DRAWER_BROAD_RE.test(kw)) return 'broad_topic';
  return item?.sources?.includes('audience-dna') ? 'specific_material' : 'broad_topic';
}

function drawerSortScore(item) {
  const naverTotal = typeof item?.metrics?.naverVolume?.total === 'number' ? item.metrics.naverVolume.total : 0;
  const views = item?.metrics?.views || 0;
  const occ = item?.metrics?.occurrences || 0;
  const srcCount = Array.isArray(item?.sources) ? item.sources.length : 0;
  const tierWeight = item?.tier === 'harvest' ? 3 : item?.tier === 'explore' ? 2 : 1;
  return tierWeight * 1_000_000 + views * 1_000 + Math.min(naverTotal, 999_999) + occ * 100 + srcCount * 10;
}

/**
 * 유지(keep) 키워드를 3칸(수확/탐색/휴식)으로 나누고,
 * 스튜디오 조사 데이터(studio-research.json)의 두 갈래(피드 vs 검색)와 3원 교차 검증한다.
 */
export function computeKeywordTiersAndCrossCheck(classifiedItems, studioResearch = {}, marketDemand = {}) {
  const studioCandidates = extractStudioCandidates(studioResearch);
  const feedTitles = [];
  const searchTitles = [];

  for (const cand of studioCandidates) {
    const title = `${cand?.title || ''} ${cand?.keyword || ''} ${cand?.topic || ''}`.toLowerCase();
    const sourcePath = String(cand?.source || cand?.path || cand?.origin || '').toLowerCase();
    const isSearch = sourcePath.includes('search') || sourcePath.includes('query') || cand?.fromSearch === true;
    if (isSearch) searchTitles.push(title);
    else feedTitles.push(title);
  }

  const byKeywordDemand = marketDemand?.byKeyword && !Array.isArray(marketDemand.byKeyword)
    ? marketDemand.byKeyword
    : {};

  const tiers = { harvest: [], explore: [], rest: [] };
  const crossCheck = [];

  for (const item of classifiedItems) {
    if (item.status !== 'keep') continue;
    const kwLower = item.keyword.toLowerCase();
    const demandEntry = byKeywordDemand[item.keyword] || byKeywordDemand[kwLower] || {};
    const views = item.metrics?.views || 0;
    const impressions = item.metrics?.impressions || 0;
    const searchVolume = item.metrics?.searchVolume || demandEntry?.searchVolume || 0;
    const recentCount = demandEntry?.recentUploadCount || demandEntry?.usedCount || 0;
    const drawer = item.drawer || classifyKeywordDrawer(item.keyword, item);

    let tier = 'explore';
    if (recentCount >= 3 || item.rest === true) {
      tier = 'rest';
    } else if (views >= 100 || impressions >= 500 || (item.sources.includes('youtube-analytics') && searchVolume >= 50)) {
      tier = 'harvest';
    }
    item.drawer = drawer;
    item.tier = tier;
    tiers[tier].push({ ...item, tier, drawer });

    const inFeed = feedTitles.some((t) => t.includes(kwLower));
    const inSearch = searchTitles.some((t) => t.includes(kwLower));
    let match = 'none';
    if (inFeed && inSearch) match = 'both';
    else if (inFeed) match = 'feed_only';
    else if (inSearch) match = 'search_only';

    crossCheck.push({
      keyword: item.keyword,
      tier,
      drawer,
      match,
      inFeed,
      inSearch,
      priorityScore: (match === 'both' ? 3 : match !== 'none' ? 2 : 1) * (tier === 'harvest' ? 3 : tier === 'explore' ? 2 : 1),
    });
  }

  crossCheck.sort((a, b) => b.priorityScore - a.priorityScore);
  return { tiers, crossCheck };
}

/**
 * 유튜브 기획 직전 0.1초 기계식 자동 방화벽:
 * - triageData 누락/48시간 초과 차단
 * - 빈 주제/키워드 차단
 * - 이미 다룬 주제/제외(exclude) 키워드 차단
 */
export function runYoutubePrePlanFirewall({ triageData, topic = '', keyword = '', now = Date.now(), maxAgeHours = DEFAULT_MAX_AGE_HOURS } = {}) {
  const errors = [];
  const warnings = [];

  if (!triageData || !triageData.updatedAt) {
    errors.push('키워드 분류 결과(keyword-triage.json)가 없거나 갱신 시각이 누락됐습니다.');
    return { ok: false, errors, warnings };
  }

  const updatedMs = new Date(triageData.updatedAt).getTime();
  if (!Number.isFinite(updatedMs)) {
    errors.push('키워드 분류 결과의 updatedAt 형식이 올바르지 않습니다.');
  } else {
    const ageHours = (now - updatedMs) / (1000 * 60 * 60);
    if (ageHours > maxAgeHours) {
      errors.push(`키워드 분류 결과가 ${Math.round(ageHours)}시간 전 데이터입니다(허용 한도 ${maxAgeHours}시간 초과). 먼저 갱신하세요.`);
    }
  }

  const cleanTopic = normalizeKeyword(topic);
  const cleanKw = normalizeKeyword(keyword);
  if (!cleanTopic && !cleanKw) {
    errors.push('기획할 주제(topic)와 키워드(keyword)가 모두 비어 있습니다.');
  }

  const items = Array.isArray(triageData.items) ? triageData.items : [];
  if (cleanKw) {
    const excluded = items.find((x) => x.status === 'exclude' && x.keyword.toLowerCase() === cleanKw.toLowerCase());
    if (excluded) {
      errors.push(`제외(exclude) 분류된 잡음 키워드입니다: "${cleanKw}" (${excluded.reason})`);
    }
    const held = items.find((x) => x.status === 'hold' && x.keyword.toLowerCase() === cleanKw.toLowerCase());
    if (held) {
      warnings.push(`보류(hold) 상태 키워드입니다: "${cleanKw}" — 학습 연결성을 재확인하세요.`);
    }
  }

  const recentTopics = Array.isArray(triageData.recentTopics) ? triageData.recentTopics : [];
  if (cleanTopic && recentTopics.some((t) => normalizeKeyword(t).toLowerCase() === cleanTopic.toLowerCase())) {
    errors.push(`최근 이미 다룬 주제와 중복됩니다: "${cleanTopic}"`);
  }

  return { ok: errors.length === 0, errors, warnings };
}

/**
 * 블로그 글쓰기 직전 0.1초 기계식 자동 방화벽:
 * - 본문 복붙/HTML 덩어리/300자 초과 초안 차단
 * - 공식 출처(sourceHints) 누락 차단
 * - 기존 발행 슬러그/주제 중복 차단
 */
export function runBlogPreWriteFirewall({ html = '', topic = '', keyword = '', sourceHints = [], existingSlugsOrTopics = [] } = {}) {
  const errors = [];
  const warnings = [];
  const body = String(html || '').trim();

  if (body.length > 300 || /<(article|section|div|p|h[1-6]|script|style)\b/i.test(body)) {
    errors.push('외부 본문 복붙·HTML 덩어리·300자 초과 텍스트는 반입할 수 없습니다(수치·스펙·공식 출처만 허용).');
  }

  const hints = Array.isArray(sourceHints) ? sourceHints.filter((h) => normalizeKeyword(h).length > 0) : [];
  if (hints.length === 0) {
    errors.push('공식 출처(sourceHints)가 1개 이상 필요합니다.');
  }

  const cleanTopic = normalizeKeyword(topic).toLowerCase();
  const cleanKw = normalizeKeyword(keyword).toLowerCase();
  if (!cleanTopic && !cleanKw) {
    errors.push('블로그 주제(topic) 또는 키워드(keyword)가 비어 있습니다.');
  }

  const existing = (Array.isArray(existingSlugsOrTopics) ? existingSlugsOrTopics : [])
    .map((s) => normalizeKeyword(s).toLowerCase())
    .filter(Boolean);

  if (cleanTopic && existing.includes(cleanTopic)) {
    errors.push(`이미 발행/등록된 주제와 중복됩니다: "${topic}"`);
  }
  if (cleanKw && existing.includes(cleanKw)) {
    warnings.push(`기존 목록과 겹치는 키워드입니다: "${keyword}"`);
  }

  return { ok: errors.length === 0, errors, warnings };
}

export const NAVER_VOLUME_CACHE_DAYS = 14;
const NAVER_CACHE_DAYS = NAVER_VOLUME_CACHE_DAYS;
const sleepMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function enrichWithNaverVolumes(items, {
  projectDir,
  enabled,
  lookupVolumesImpl = lookupVolumes,
  nowIso,
  existingItems = [],
  delayMs = 350,
} = {}) {
  const status = {
    enabled: Boolean(enabled),
    queried: 0,
    matched: 0,
    cached: 0,
    skipped: 0,
    error: null,
  };
  if (!enabled) return status;

  const existingByKey = new Map();
  const nowMs = new Date(nowIso).getTime();
  // 기둥 1(14일 캐시)에 이미 조회된 월 검색량도 먼저 재사용해 중복 API 호출을 막는다.
  const pillar1 = readJsonSafe(join(projectDir, 'data/keywords/pillar1-keywords.json'), {});
  for (const seed of Array.isArray(pillar1?.seeds) ? pillar1.seeds : []) {
    const checkedAt = seed?.updatedAt || pillar1?.updatedAt;
    if (!checkedAt) continue;
    const ageDays = (nowMs - new Date(checkedAt).getTime()) / (1000 * 60 * 60 * 24);
    if (!Number.isFinite(ageDays) || ageDays < 0 || ageDays > NAVER_CACHE_DAYS) continue;
    for (const rel of [...(seed?.naverRelatedTop || []), ...(seed?.longtails || [])]) {
      const kw = rel?.keyword || rel?.text;
      const vol = rel?.volume || rel;
      if (!kw || typeof vol?.total !== 'number') continue;
      existingByKey.set(normalizeNaverKeyword(kw), {
        pc: vol.pc ?? 0,
        mobile: vol.mobile ?? 0,
        total: vol.total,
        lowerBound: Boolean(vol.lowerBound),
        compIdx: vol.compIdx ?? null,
        checkedAt,
      });
    }
  }
  for (const ex of existingItems) {
    const nv = ex?.metrics?.naverVolume;
    if (!ex?.keyword || !nv?.checkedAt) continue;
    const ageDays = (nowMs - new Date(nv.checkedAt).getTime()) / (1000 * 60 * 60 * 24);
    if (Number.isFinite(ageDays) && ageDays >= 0 && ageDays <= NAVER_CACHE_DAYS) {
      existingByKey.set(normalizeNaverKeyword(ex.keyword), nv);
    }
  }

  const queryable = [];
  for (const item of items) {
    if (item.status !== 'keep') continue;
    const norm = normalizeNaverKeyword(item.keyword);
    if (/^[가-힣A-Za-z0-9\s]{2,20}$/.test(item.keyword) && norm.length >= 2 && norm.length <= 20) {
      const cachedNv = existingByKey.get(norm);
      if (cachedNv) {
        item.metrics.naverVolume = cachedNv;
        if (typeof cachedNv.total === 'number' && cachedNv.total > 0) {
          item.metrics.searchVolume = Math.max(item.metrics.searchVolume || 0, cachedNv.total);
        }
        status.cached += 1;
        status.matched += 1;
      } else {
        queryable.push(item);
      }
    } else {
      status.skipped += 1;
    }
  }
  status.queried = queryable.length;
  if (!queryable.length) return status;

  try {
    const volMap = new Map();
    for (let i = 0; i < queryable.length; i += 5) {
      if (i > 0 && delayMs > 0) await sleepMs(delayMs);
      const chunkKeys = queryable.slice(i, i + 5).map((x) => x.keyword);
      let chunkMap;
      try {
        chunkMap = await lookupVolumesImpl(chunkKeys, { projectDir });
      } catch (err) {
        if (err?.status === 429 || String(err?.message || '').includes('429')) {
          await sleepMs(Math.max(1200, delayMs * 3));
          chunkMap = await lookupVolumesImpl(chunkKeys, { projectDir });
        } else {
          throw err;
        }
      }
      if (chunkMap && typeof chunkMap.entries === 'function') {
        for (const [k, v] of chunkMap.entries()) volMap.set(k, v);
      }
    }
    for (const item of queryable) {
      const row = volMap?.get?.(normalizeNaverKeyword(item.keyword));
      if (!row || row.found !== true) continue;
      status.matched += 1;
      item.metrics.naverVolume = {
        pc: row.pc,
        mobile: row.mobile,
        total: row.total,
        lowerBound: Boolean(row.lowerBound),
        compIdx: row.compIdx ?? null,
        checkedAt: nowIso,
      };
      if (typeof row.total === 'number' && row.total > 0) {
        item.metrics.searchVolume = Math.max(item.metrics.searchVolume || 0, row.total);
      }
    }
  } catch (err) {
    status.error = err?.message || String(err);
  }
  return status;
}

export async function runKeywordTriage(projectDir, opts = {}) {
  const outPath = join(projectDir, 'data/youtube/keyword-triage.json');
  const existing = readJsonSafe(outPath, {});
  const overrides = opts.overrides || existing?.overrides || {};
  const nowIso = opts.nowIso || new Date().toISOString();

  const collected = collectMultiSourceKeywords(projectDir);
  const items = await classifyKeywords(collected, {
    overrides,
    useAi: opts.useAi === true,
    apiKey: opts.apiKey,
    model: opts.model,
    fetchImpl: opts.fetchImpl,
  });

  const naverVolumeStatus = await enrichWithNaverVolumes(items, {
    projectDir,
    enabled: opts.fetchNaverVolume === true,
    lookupVolumesImpl: opts.lookupVolumesImpl || lookupVolumes,
    nowIso,
    existingItems: Array.isArray(existing?.items) ? existing.items : [],
    delayMs: opts.naverDelayMs ?? 350,
  });

  const studioResearch = readJsonSafe(join(projectDir, 'data/youtube/studio-research.json'), {});
  const marketDemand = readJsonSafe(join(projectDir, 'data/youtube/market-demand.json'), {});
  const historyData = readJsonSafe(join(projectDir, 'data/youtube/idea-board-history.json'), {});
  const recentTopics = Array.from(
    new Set(
      (Array.isArray(historyData?.entries) ? historyData.entries : [])
        .flatMap((e) => [e?.topic, e?.episodeSlug])
        .map(normalizeKeyword)
        .filter(Boolean)
    )
  );
  const { tiers, crossCheck } = computeKeywordTiersAndCrossCheck(items, studioResearch, marketDemand);

  const keepItems = items.filter((x) => x.status === 'keep');
  const drawers = {
    broadTopic: keepItems
      .filter((x) => x.drawer === 'broad_topic')
      .sort((a, b) => drawerSortScore(b) - drawerSortScore(a)),
    specificMaterial: keepItems
      .filter((x) => x.drawer === 'specific_material')
      .sort((a, b) => drawerSortScore(b) - drawerSortScore(a)),
  };

  const counts = {
    total: items.length,
    keep: keepItems.length,
    hold: items.filter((x) => x.status === 'hold').length,
    exclude: items.filter((x) => x.status === 'exclude').length,
    harvest: tiers.harvest.length,
    explore: tiers.explore.length,
    rest: tiers.rest.length,
    broadTopic: drawers.broadTopic.length,
    specificMaterial: drawers.specificMaterial.length,
    recentTopics: recentTopics.length,
  };

  const result = {
    schemaVersion: 1,
    updatedAt: nowIso,
    sources: ['market-demand', 'youtube-analytics', 'audience-dna', 'english-search-console', 'naver-searchad', 'naver-trends'],
    counts,
    naverVolumeStatus,
    recentTopics,
    overrides,
    tiers,
    drawers,
    crossCheck,
    items,
  };

  if (opts.write !== false) {
    mkdirSync(dirname(outPath), { recursive: true });
    writeFileSync(outPath, `${JSON.stringify(result, null, 2)}\n`, 'utf8');
  }
  return result;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const noAi = process.argv.includes('--no-ai');
  const noNaver = process.argv.includes('--no-naver');
  const projectDir = process.cwd();
  runKeywordTriage(projectDir, { useAi: !noAi, fetchNaverVolume: !noNaver })
    .then((res) => {
      const nv = res.naverVolumeStatus || {};
      const nvText = nv.error ? `error(${nv.error})` : `${nv.matched || 0}/${nv.queried || 0}`;
      console.log(
        `keyword-triage: total=${res.counts.total} keep=${res.counts.keep} hold=${res.counts.hold} exclude=${res.counts.exclude} (harvest=${res.counts.harvest}, explore=${res.counts.explore}, rest=${res.counts.rest}) drawers(A=${res.counts.broadTopic}, B=${res.counts.specificMaterial}) naver=${nvText}`
      );
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
