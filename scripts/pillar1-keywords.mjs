// 새 기둥 1: 키워드·롱테일 입구 (2026-12-03 확정 결정문 기둥 1)
// - 기존 키워드·트렌드 파일을 건드리지 않고 data/keywords/pillar1-keywords.json 에만 저장한다.
// - 채널 대표 큰 키워드(네이버 연관어·월 검색량) + 구글·유튜브·네이버(로그아웃 실제 크롬) 자동완성 통합.
// - 안전 규칙: 14일 캐시, 하루 20개 시드 상한, 요청 간 1.2~1.8초 지연, 차단/보안문자 시 우회 없이 즉시 중단.

import {existsSync, readFileSync} from 'node:fs';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {lookupVolumes, normalizeKeyword, relatedKeywords} from './blog/keyword-volume.mjs';

export const CACHE_TTL_DAYS = 14; // allow-literal: 결정문 1번 14일 캐시
export const DAILY_SEED_CAP = 20; // allow-literal: 결정문 1번 하루 10~20개 상한
export const ALLOWED_TAGS = Object.freeze(['유튜브', '가전블로그', '영어블로그']);
export const DEFAULT_STORE_REL = path.posix.join('data', 'keywords', 'pillar1-keywords.json');
export const DEFAULT_CHANNEL_SEEDS = Object.freeze({
  '유튜브': ['영어 발음', '영어 듣기'],
  '가전블로그': ['교통카드 안됨', '가전 설치 공간'],
  '영어블로그': ['영어 발음 규칙', '영어 묵음'],
});
export const ACADEMY_NOISE_RE = /학원|인강|해커스|시원스쿨|야나두|학습지|과외|영어이름|영어유치원|토익|토플|아이엘츠|오픽/i;

/** 유튜브·영어블로그 시드 연관어에서 학원·인강·시험 상업 잡음을 걸러낸다(가전블로그는 그대로 둔다). */
export function filterAcademyNoise(items = [], tag = '유튜브') {
  const list = Array.isArray(items) ? items : [];
  if (tag === '가전블로그') return list;
  return list.filter((it) => {
    const kw = typeof it === 'string' ? it : (it?.keyword || it?.text || '');
    return kw && !ACADEMY_NOISE_RE.test(String(kw));
  });
}

const DAY_MS = 86_400_000;
const REQUEST_GAP_MS = 1400; // allow-literal: 요청 간 1.2~1.8초 지연
const AUTOCOMPLETE_VOLUME_CAP = 10; // allow-literal: 상위 롱테일 검색량 조회 상한(5개씩 2회)
const CAPTCHA_RE = /captcha|자동입력\s*방지|비정상적인\s*접근|보안문자/i;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const kstToday = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', {timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit'}).format(now);

/** 공백 기준 어절 수를 센다. */
export function countWords(text = '') {
  return String(text || '').trim().split(/\s+/).filter(Boolean).length;
}

/** 2~5어절 롱테일 후보인지 판정한다(3~5어절 여부도 함께 표시). */
export function classifyLongtail(text = '') {
  const words = countWords(text);
  return {
    text: String(text || '').trim(),
    wordCount: words,
    isLongtail: words >= 2 && words <= 5,
    isCoreLongtail: words >= 3 && words <= 5,
  };
}

/** 캐시 항목이 ttlDays(기본 14일) 이내인지 확인한다. */
export function isCacheFresh(entry, nowMs = Date.now(), ttlDays = CACHE_TTL_DAYS) {
  if (!entry?.fetchedAt) return false;
  const t = Date.parse(entry.fetchedAt);
  return Number.isFinite(t) && (nowMs - t) < ttlDays * DAY_MS;
}

/** 구글 / 유튜브 검색 자동완성 조회(429·403 시 즉시 중단). */
export async function fetchGoogleSuggest(seed, {ds = '', fetchImpl = globalThis.fetch} = {}) {
  const params = new URLSearchParams({client: 'firefox', hl: 'ko', gl: 'kr', q: seed});
  if (ds) params.set('ds', ds);
  const url = `https://suggestqueries.google.com/complete/search?${params.toString()}`;
  const res = await fetchImpl(url, {
    headers: {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'},
    signal: AbortSignal.timeout(15_000),
  });
  if (res.status === 429 || res.status === 403) {
    return {ok: false, blocked: true, status: res.status, items: []};
  }
  if (!res.ok) {
    return {ok: false, blocked: false, status: res.status, items: []};
  }
  const data = await res.json();
  const items = Array.isArray(data?.[1]) ? data[1].map((s) => String(s || '').trim()).filter(Boolean) : [];
  return {ok: true, blocked: false, status: res.status, items};
}

/** 로그아웃 상태의 실제 크롬 창으로 네이버 검색 자동완성 수집(보안문자 시 즉시 중단). */
export async function fetchNaverBrowserAutocomplete(seeds = [], {delayMs = 120, waitMs = 1600, gapMs = REQUEST_GAP_MS} = {}) {
  const out = new Map();
  if (!seeds.length) return {blocked: false, results: out};
  const {chromium} = await import('playwright');
  let browser;
  try {
    try {
      browser = await chromium.launch({headless: false, channel: 'chrome'});
    } catch {
      browser = await chromium.launch({headless: false});
    }
    const context = await browser.newContext({locale: 'ko-KR'});
    const page = await context.newPage();

    let latestAcItems = [];
    page.on('response', async (resp) => {
      try {
        if (!resp.url().includes('ac.search.naver.com')) return;
        const txt = await resp.text();
        const jsonStr = txt.replace(/^[^(]*\(/, '').replace(/\);?\s*$/, '');
        const parsed = JSON.parse(jsonStr);
        const groups = Array.isArray(parsed?.items) ? parsed.items : [];
        const flat = [];
        for (const g of groups) {
          if (!Array.isArray(g)) continue;
          for (const row of g) {
            const kw = Array.isArray(row) ? row[0] : (typeof row === 'string' ? row : row?.keyword);
            if (kw && typeof kw === 'string') flat.push(kw.trim());
          }
        }
        if (flat.length) latestAcItems = [...new Set(flat)];
      } catch { /* JSONP 파싱 실패 시 DOM 폴백 사용 */ }
    });

    await page.goto('https://www.naver.com', {waitUntil: 'domcontentloaded', timeout: 20_000});
    const initialBody = await page.locator('body').innerText().catch(() => '');
    if (CAPTCHA_RE.test(initialBody)) {
      return {blocked: true, reason: '네이버 접속 시 보안문자/차단 화면 감지', results: out};
    }

    for (let i = 0; i < seeds.length; i += 1) {
      const seed = seeds[i];
      latestAcItems = [];
      const input = page.locator('input#query').first();
      await input.click({timeout: 10_000});
      await input.fill('');
      await input.type(seed, {delay: delayMs});
      await sleep(waitMs);

      const bodyText = await page.locator('body').innerText().catch(() => '');
      if (CAPTCHA_RE.test(bodyText)) {
        return {blocked: true, reason: `네이버 자동완성 중 보안문자 감지(${seed})`, results: out};
      }

      if (!latestAcItems.length) {
        const domItems = await page.evaluate(() => {
          const selectors = [
            'ul.kwd_lst li .kwd_txt',
            'ul.kwd_lst li a',
            '._atcmp_list li',
            '[class*="atcmp"] ul li',
            '[role="listbox"] [role="option"]',
          ];
          const found = [];
          for (const sel of selectors) {
            for (const el of document.querySelectorAll(sel)) {
              const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
              if (t && t.length >= 2 && t.length <= 60) found.push(t);
            }
            if (found.length) break;
          }
          return [...new Set(found)];
        }).catch(() => []);
        latestAcItems = domItems;
      }

      out.set(seed, latestAcItems);
      if (i < seeds.length - 1) await sleep(gapMs);
    }
    return {blocked: false, results: out};
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
}

async function readStore(storePath) {
  if (!existsSync(storePath)) {
    return {version: 1, updatedAt: null, dailyUsage: {}, cache: {}, seeds: [], outcomeFeedback: null};
  }
  try {
    const data = JSON.parse(await readFile(storePath, 'utf8'));
    return {
      version: 1,
      updatedAt: data?.updatedAt || null,
      dailyUsage: data?.dailyUsage && typeof data.dailyUsage === 'object' ? data.dailyUsage : {},
      cache: data?.cache && typeof data.cache === 'object' ? data.cache : {},
      seeds: Array.isArray(data?.seeds) ? data.seeds : [],
      outcomeFeedback: data?.outcomeFeedback && typeof data.outcomeFeedback === 'object' ? data.outcomeFeedback : null,
    };
  } catch {
    return {version: 1, updatedAt: null, dailyUsage: {}, cache: {}, seeds: [], outcomeFeedback: null};
  }
}

/**
 * 새 기둥 1 실행: 시드 키워드별 네이버 연관어·월 검색량 + 구글/유튜브/네이버 자동완성을 수집·저장한다.
 */
export async function runPillar1({
  seeds = [],
  tag = '유튜브',
  projectDir = process.cwd(),
  now = new Date(),
  skipNaverBrowser = false,
  deps = {},
} = {}) {
  if (!ALLOWED_TAGS.includes(tag)) {
    throw new Error(`허용되지 않은 채널 태그입니다: ${tag} (허용: ${ALLOWED_TAGS.join(', ')})`);
  }
  const cleanSeeds = [...new Set((seeds || []).map((s) => String(s || '').trim()).filter(Boolean))];
  if (!cleanSeeds.length) throw new Error('최소 1개 이상의 시드 키워드가 필요합니다.');

  const d = {
    relatedKeywords,
    lookupVolumes,
    fetchGoogleSuggest,
    fetchNaverBrowserAutocomplete,
    sleep,
    ...deps,
  };

  const storePath = path.join(projectDir, DEFAULT_STORE_REL);
  const store = await readStore(storePath);
  const nowMs = now.getTime();
  const today = kstToday(now);
  const usedToday = Number(store.dailyUsage[today] || 0);
  let remainingQuota = Math.max(0, DAILY_SEED_CAP - usedToday);

  const blockedSignals = [];
  const needNaverBrowser = [];
  let newSeedsProcessed = 0;

  // 1) 네이버 연관어 + 구글/유튜브 자동완성 수집 (캐시 확인)
  for (let i = 0; i < cleanSeeds.length; i += 1) {
    const seed = cleanSeeds[i];
    const kNaverRel = `naver-related:${seed}`;
    const kGoogle = `google-ac:${seed}`;
    const kYoutube = `youtube-ac:${seed}`;
    const kNaverAc = `naver-ac:${seed}`;

    const needsNetwork =
      !isCacheFresh(store.cache[kNaverRel], nowMs) ||
      !isCacheFresh(store.cache[kGoogle], nowMs) ||
      !isCacheFresh(store.cache[kYoutube], nowMs) ||
      (!skipNaverBrowser && !isCacheFresh(store.cache[kNaverAc], nowMs));

    if (needsNetwork) {
      if (remainingQuota <= 0) {
        blockedSignals.push(`일일 시드 상한(${DAILY_SEED_CAP}개) 도달로 "${seed}" 이후 수집 중단`);
        break;
      }
      remainingQuota -= 1;
      newSeedsProcessed += 1;
    }

    if (!isCacheFresh(store.cache[kNaverRel], nowMs)) {
      const rel = await d.relatedKeywords(seed, {limit: 25, projectDir});
      store.cache[kNaverRel] = {fetchedAt: now.toISOString(), items: rel};
      await d.sleep(REQUEST_GAP_MS);
    }

    if (!isCacheFresh(store.cache[kGoogle], nowMs)) {
      const g = await d.fetchGoogleSuggest(seed, {ds: ''});
      if (g.blocked) {
        blockedSignals.push(`구글 자동완성 차단(HTTP ${g.status})`);
        break;
      }
      store.cache[kGoogle] = {fetchedAt: now.toISOString(), items: g.items};
      await d.sleep(REQUEST_GAP_MS);
    }

    if (!isCacheFresh(store.cache[kYoutube], nowMs)) {
      const yt = await d.fetchGoogleSuggest(seed, {ds: 'yt'});
      if (yt.blocked) {
        blockedSignals.push(`유튜브 자동완성 차단(HTTP ${yt.status})`);
        break;
      }
      store.cache[kYoutube] = {fetchedAt: now.toISOString(), items: yt.items};
      await d.sleep(REQUEST_GAP_MS);
    }

    if (!skipNaverBrowser && !isCacheFresh(store.cache[kNaverAc], nowMs)) {
      needNaverBrowser.push(seed);
    }
  }

  // 2) 네이버 로그아웃 크롬 자동완성 수집
  if (!skipNaverBrowser && needNaverBrowser.length > 0 && blockedSignals.length === 0) {
    const navRes = await d.fetchNaverBrowserAutocomplete(needNaverBrowser, {gapMs: REQUEST_GAP_MS});
    if (navRes.blocked) {
      blockedSignals.push(navRes.reason || '네이버 자동완성 보안문자 감지');
    }
    for (const [seed, items] of navRes.results.entries()) {
      store.cache[`naver-ac:${seed}`] = {fetchedAt: now.toISOString(), items};
    }
  }

  // 3) 롱테일 후보 통합 및 네이버 월 검색량 보강
  const seedRecords = [];
  for (const seed of cleanSeeds) {
    const naverRel = store.cache[`naver-related:${seed}`]?.items || [];
    const googleItems = store.cache[`google-ac:${seed}`]?.items || [];
    const youtubeItems = store.cache[`youtube-ac:${seed}`]?.items || [];
    const naverAcItems = store.cache[`naver-ac:${seed}`]?.items || [];

    const mergedMap = new Map();
    const addCandidate = (raw, source) => {
      const cls = classifyLongtail(raw);
      if (!cls.text || cls.text === seed) return;
      const key = normalizeKeyword(cls.text);
      const prev = mergedMap.get(key);
      if (prev) {
        if (!prev.sources.includes(source)) prev.sources.push(source);
      } else {
        mergedMap.set(key, {...cls, sources: [source], volume: null});
      }
    };
    for (const it of googleItems) addCandidate(it, '구글');
    for (const it of youtubeItems) addCandidate(it, '유튜브');
    for (const it of naverAcItems) addCandidate(it, '네이버');

    const candidates = [...mergedMap.values()]
      .sort((a, b) => b.sources.length - a.sources.length || Number(b.isCoreLongtail) - Number(a.isCoreLongtail))
      .slice(0, AUTOCOMPLETE_VOLUME_CAP);

    if (candidates.length > 0) {
      for (let idx = 0; idx < candidates.length; idx += 5) {
        const chunk = candidates.slice(idx, idx + 5);
        try {
          const volMap = await d.lookupVolumes(chunk.map((c) => c.text), {projectDir});
          for (const c of chunk) {
            const v = volMap.get(normalizeKeyword(c.text));
            c.volume = v?.found ? {pc: v.pc, mobile: v.mobile, total: v.total, lowerBound: v.lowerBound, compIdx: v.compIdx} : {found: false, total: null};
          }
        } catch (err) {
          if (err?.status === 429 || err?.status === 403) {
            blockedSignals.push(`네이버 검색량 조회 제한(HTTP ${err.status})`);
            break;
          }
          throw err;
        }
        if (idx + 5 < candidates.length) await d.sleep(REQUEST_GAP_MS);
      }
    }

    const cleanRelated = filterAcademyNoise(naverRel, tag);
    const record = {
      seed,
      tag,
      updatedAt: now.toISOString(),
      naverRelatedTop: cleanRelated.slice(0, 15),
      autocompleteCounts: {
        google: googleItems.length,
        youtube: youtubeItems.length,
        naver: naverAcItems.length,
      },
      longtails: candidates,
    };
    seedRecords.push(record);

    const existingIdx = store.seeds.findIndex((s) => s.seed === seed && s.tag === tag);
    if (existingIdx >= 0) store.seeds[existingIdx] = record;
    else store.seeds.push(record);
  }

  store.dailyUsage[today] = usedToday + newSeedsProcessed;
  store.updatedAt = now.toISOString();
  await mkdir(path.dirname(storePath), {recursive: true});
  await writeFile(storePath, JSON.stringify(store, null, 2) + '\n', 'utf8');

  return {
    ok: blockedSignals.length === 0,
    storePath,
    tag,
    today,
    usedToday: store.dailyUsage[today],
    dailyCap: DAILY_SEED_CAP,
    blockedSignals,
    seedRecords,
  };
}

/** 매일 자동 루프용 3채널(유튜브·가전블로그·영어블로그) 14일 캐시 만료분 자동 갱신. */
export async function runPillar1DailyRefresh({
  projectDir = process.cwd(),
  now = new Date(),
  skipNaverBrowser = true,
  channelSeeds = DEFAULT_CHANNEL_SEEDS,
  deps = {},
} = {}) {
  const results = [];
  for (const [tag, seeds] of Object.entries(channelSeeds || {})) {
    if (!ALLOWED_TAGS.includes(tag) || !Array.isArray(seeds) || !seeds.length) continue;
    const res = await runPillar1({seeds, tag, projectDir, now, skipNaverBrowser, deps});
    results.push({tag, seedCount: res.seedRecords.length, usedToday: res.usedToday, ok: res.ok, blockedSignals: res.blockedSignals});
    if (!res.ok) break;
  }
  return {
    ok: results.every((r) => r.ok),
    results,
  };
}

/** 기둥 1 저장소를 동기식으로 안전하게 읽는다. */
export function loadPillar1Store(projectDir = process.cwd()) {
  const storePath = path.join(projectDir, DEFAULT_STORE_REL);
  if (!existsSync(storePath)) {
    return {version: 1, updatedAt: null, dailyUsage: {}, cache: {}, seeds: [], outcomeFeedback: null};
  }
  try {
    const raw = readFileSync(storePath, 'utf8').replace(/^\uFEFF/, '');
    const data = JSON.parse(raw);
    return {
      version: 1,
      updatedAt: data?.updatedAt || null,
      dailyUsage: data?.dailyUsage && typeof data.dailyUsage === 'object' ? data.dailyUsage : {},
      cache: data?.cache && typeof data.cache === 'object' ? data.cache : {},
      seeds: Array.isArray(data?.seeds) ? data.seeds : [],
      outcomeFeedback: data?.outcomeFeedback && typeof data.outcomeFeedback === 'object' ? data.outcomeFeedback : null,
    };
  } catch {
    return {version: 1, updatedAt: null, dailyUsage: {}, cache: {}, seeds: [], outcomeFeedback: null};
  }
}

/** 특정 채널 태그(유튜브·가전블로그·영어블로그)의 시드·롱테일·성과 피드백을 꺼낸다. */
export function getPillar1ChannelKeywords(projectDir = process.cwd(), tag = '유튜브') {
  const store = loadPillar1Store(projectDir);
  const seeds = store.seeds
    .filter((s) => (s?.tag || '유튜브') === tag)
    .sort((a, b) => Number(Boolean(b?.ourOutcome?.harvestMode)) - Number(Boolean(a?.ourOutcome?.harvestMode)));
  const longtails = [];
  for (const s of seeds) {
    for (const lt of s.longtails || []) {
      if (lt?.text) longtails.push({...lt, seed: s.seed, tag});
    }
  }
  return {
    tag,
    seeds,
    longtails,
    outcomeFeedback: store.outcomeFeedback || null,
    updatedAt: store.updatedAt,
  };
}

/** 2축 성과 판정 결과를 기둥 1 키워드 창고에 자동 기록하고 효자 집중 수확 주제를 최상단으로 올린다. */
export async function applyOutcomeFeedbackToPillar1(projectDir = process.cwd(), outcomeReport = {}, now = new Date()) {
  const storePath = path.join(projectDir, DEFAULT_STORE_REL);
  const store = await readStore(storePath);
  const evaluated = Array.isArray(outcomeReport?.evaluated) ? outcomeReport.evaluated : [];
  const harvestKeywords = [];
  const byEpisode = [];

  for (const item of evaluated) {
    if (!item?.recorded) continue;
    const topicText = String(item.topic || item.title || '').trim();
    byEpisode.push({
      videoId: item.videoId,
      label: item.label,
      format: item.format,
      topic: topicText,
      views7d: item.views7d,
      ratio: item.ratio,
      category: item.category,
      categoryLabel: item.categoryLabel,
      harvestMode: Boolean(item.harvestMode),
    });
    if (item.harvestMode && topicText) {
      harvestKeywords.push({
        keyword: topicText,
        videoId: item.videoId,
        label: item.label,
        views7d: item.views7d,
        ratio: item.ratio,
      });
    }
    const normTopic = normalizeKeyword(topicText);
    for (const s of store.seeds) {
      const normSeed = normalizeKeyword(s?.seed || '');
      if (!normSeed || !normTopic) continue;
      if (normTopic.includes(normSeed) || normSeed.includes(normTopic)) {
        s.ourOutcome = {
          videoId: item.videoId,
          label: item.label,
          category: item.category,
          categoryLabel: item.categoryLabel,
          views7d: item.views7d,
          ratio: item.ratio,
          harvestMode: Boolean(item.harvestMode),
          updatedAt: now.toISOString(),
        };
      }
    }
  }

  store.outcomeFeedback = {
    updatedAt: now.toISOString(),
    recordedCount: byEpisode.length,
    harvestKeywords,
    byEpisode,
  };
  store.updatedAt = now.toISOString();
  await mkdir(path.dirname(storePath), {recursive: true});
  await writeFile(storePath, JSON.stringify(store, null, 2) + '\n', 'utf8');
  return store.outcomeFeedback;
}

/** 3채널 기본 시드가 누락되지 않도록 보강한다(이미 있으면 유지). */
export async function ensureDefaultPillar1Seeds(projectDir = process.cwd(), now = new Date()) {
  const storePath = path.join(projectDir, DEFAULT_STORE_REL);
  const store = await readStore(storePath);
  let added = 0;
  for (const [tag, seeds] of Object.entries(DEFAULT_CHANNEL_SEEDS)) {
    for (const seed of seeds) {
      if (store.seeds.some((s) => s.seed === seed && (s.tag || '유튜브') === tag)) continue;
      store.seeds.push({
        seed,
        tag,
        updatedAt: now.toISOString(),
        naverRelatedTop: [],
        autocompleteCounts: {google: 0, youtube: 0, naver: 0},
        longtails: [],
      });
      added += 1;
    }
  }
  if (added > 0 || !existsSync(storePath)) {
    store.updatedAt = now.toISOString();
    await mkdir(path.dirname(storePath), {recursive: true});
    await writeFile(storePath, JSON.stringify(store, null, 2) + '\n', 'utf8');
  }
  return {added, totalSeeds: store.seeds.length};
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const seeds = args.filter((a) => a.startsWith('--seed=')).map((a) => a.slice('--seed='.length)).filter(Boolean);
  const tagArg = args.find((a) => a.startsWith('--tag='));
  const tag = tagArg ? tagArg.slice('--tag='.length) : '유튜브';
  const skipNaverBrowser = args.includes('--skip-naver-browser');
  const res = await runPillar1({seeds, tag, skipNaverBrowser});
  console.log(JSON.stringify(res, null, 2));
}
