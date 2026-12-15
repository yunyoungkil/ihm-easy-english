// 새 기둥 1: 키워드·롱테일 입구 (2026-12-03 확정 결정문 기둥 1)
// - 기존 키워드·트렌드 파일을 건드리지 않고 data/keywords/pillar1-keywords.json 에만 저장한다.
// - 채널 대표 큰 키워드(네이버 연관어·월 검색량) + 구글·유튜브·네이버(로그아웃 실제 크롬) 자동완성 통합.
// - 안전 규칙: 14일 캐시, 하루 20개 시드 상한, 요청 간 1.2~1.8초 지연, 차단/보안문자 시 우회 없이 즉시 중단.

import {spawn} from 'node:child_process';
import {existsSync, readFileSync, statSync, unlinkSync, writeFileSync as writeFileSyncRaw} from 'node:fs';
import {mkdir, readFile, rename, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {lookupVolumes, normalizeKeyword, relatedKeywords} from './blog/keyword-volume.mjs';
import {launchMinimized, MINIMIZED_LAUNCH_FLAGS, openBackgroundPage} from './setup-automation-chrome.mjs';
import {closeStudioChrome} from './setup-studio-chrome.mjs';

export const CACHE_TTL_DAYS = 14; // allow-literal: 결정문 1번 14일 캐시
export const DAILY_SEED_CAP = 20; // allow-literal: 결정문 1번 하루 10~20개 상한
export const ALLOWED_TAGS = Object.freeze(['유튜브', '가전블로그', '영어블로그']);
export const DEFAULT_STORE_REL = path.posix.join('data', 'keywords', 'pillar1-keywords.json');
export const DEFAULT_CHANNEL_SEEDS = Object.freeze({
  '유튜브': ['영어 발음', '영어 듣기'],
  '가전블로그': ['교통카드 안됨', '세탁기 설치'],
  '영어블로그': ['영어 발음 규칙', '영어 묵음'],
});
export const IDEA_SEED_COUNT = 3; // allow-literal: 2026-12-05 대표님 결정, 하루 아이디어 키워드 2~3개(최대 3)
export const IDEA_SEED_REST_DAYS = 14; // allow-literal: 같은 아이디어 키워드는 14일 쉬었다가 다시 쓴다
export const NAVER_AUTO_KEEP = 14; // allow-literal: 네이버 자동 수집 시도 기록은 최근 14번만
export const NAVER_AUTO_MAX_MS = 10 * 60 * 1000; // allow-literal: 네이버 자동 수집이 10분을 넘으면 스스로 끝낸다
export const NAVER_AUTO_LOCK_STALE_MS = 30 * 60 * 1000; // allow-literal: 잠금 파일이 30분 넘으면 죽은 것으로 본다
export const ACADEMY_NOISE_RE = /학원|인강|해커스|시원스쿨|야나두|학습지|과외|영어이름|영어유치원|토익|토플|아이엘츠|오픽/i;

// 아이디어 씨앗 거르기(2026-12-06): 12/06 새벽 '영어 발음' 연관어에서 어린이 만화 '로보카폴리'가 씨앗으로 뽑혀 자동완성 잡음이 창고에 들어갔다.
// 씨앗은 영어 소리 공부와 이어지는 말이어야 하고(IDEA_SEED_TOPIC_RE), 어린이·만화 쪽 말은 뺀다(IDEA_SEED_KIDS_RE, 타깃은 3060 성인).
export const IDEA_SEED_TOPIC_RE = /영어|발음|회화|단어|문장|듣기|리스닝|스피킹|원어민|철자|알파벳|억양|파닉스|[a-z]{2,}/i;
export const IDEA_SEED_KIDS_RE = /어린이|유아|아기|초등|키즈|동요|만화|애니|장난감|색칠/;
export const isIdeaSeedOnTopic = (keyword) => IDEA_SEED_TOPIC_RE.test(String(keyword || '')) && !IDEA_SEED_KIDS_RE.test(String(keyword || ''));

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

/** ISO 시각이 한국 날짜 today와 같은 날인가(읽을 수 없는 시각은 아니다). */
export const isKstDay = (iso, today) => {
  const t = Date.parse(iso || '');
  return Number.isFinite(t) && kstToday(new Date(t)) === today;
};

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

// 네이버 자동완성 답 맞춰 보기(2026-12-06, 논의 2026-12-05-plan-naver-autocomplete-guard ①②).
// 글자를 한 자씩 치면 네이버가 글자마다 답을 보내는데, 예전 코드는 마지막에 도착한 답을 그대로 썼다.
// 12/03 '영어 발음' 결과가 '영화·영화순위·개봉영화'로 저장된 원인 추정: '영' 한 글자에 대한 늦은 답이 마지막에 도착.
const squash = (s) => String(s ?? '').replace(/\s+/g, '').toLowerCase();

/** 자동완성 답 주소의 검색 글자(q)가 지금 검색어 전체와 같은가(띄어쓰기 무시). 주소에서 못 읽으면 false. */
export function naverAcAnswerMatches(url, seed) {
  try {
    const q = new URL(url).searchParams.get('q');
    return q != null && squash(q) === squash(seed);
  } catch {
    return false;
  }
}

/** 결과가 검색어와 상관있는가: 검색어(띄어쓰기 빼고)를 품은 결과가 절반 이상. 반환 {ok, share, related, total}. */
export function naverAcRelevance(items, seed) {
  const list = Array.isArray(items) ? items : [];
  if (!list.length) return {ok: true, share: 0, related: 0, total: 0}; // 빈 결과는 거를 것이 없다
  const key = squash(seed);
  const related = list.filter((it) => squash(it).includes(key)).length;
  const share = related / list.length;
  return {ok: share >= 0.5, share: Math.round(share * 100) / 100, related, total: list.length}; // allow-literal: 절반 이상이 검색어를 품어야 상관있는 결과로 본다(논의 ③)
}

export const NAVER_CHROME_PORT = 9226; // allow-literal: 네이버 자동완성 전용 크롬 연결 통로(9222·9223과 겹치지 않는 빈 번호, 2026-12-15 길 안내 no-focus-steal-2)

/**
 * 네이버 자동완성용 크롬을 '새 임시 프로필 + 창 없이 켜고 내려간 창만 쓰는' 방식으로 띄운다(보던 창의 포커스를 뺏지 않음, 12/15).
 * 크롬이 없거나 Windows가 아니거나 연결이 안 되면 null을 돌려주고, 부른 쪽이 예전 방식(chromium.launch)으로 돌아간다. 던지지 않는다.
 * 돌려주는 값: {browser, page, close()}. close()는 page·연결·이번에 띄운 크롬·임시 프로필을 닫는다(실패는 무시).
 */
export async function launchNaverBackgroundChrome(chromium, {
  platform = process.platform, env = process.env, chromeCandidates = null, launchImpl = launchMinimized,
  fetchFn = fetch, closeFn = closeStudioChrome, waitMs = 10000, // allow-literal: 크롬이 응답할 때까지 최대 10초
} = {}) {
  if (platform !== 'win32') return null;
  const localAppData = env.LOCALAPPDATA || path.join(env.USERPROFILE || 'C:\\Users\\Default', 'AppData', 'Local');
  const chromePath = (chromeCandidates ?? [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(localAppData, 'Google', 'Chrome', 'Application', 'chrome.exe'),
  ]).find((p) => existsSync(p));
  if (!chromePath) return null;
  const profileDir = path.join(os.tmpdir(), `ihm-naver-${process.pid}-${Date.now()}`);
  let browser = null;
  let page = null;
  let launched = false;
  const close = async () => {
    if (page) await page.close().catch(() => {});
    if (browser) await browser.close().catch(() => {});
    if (launched) await closeFn({port: NAVER_CHROME_PORT}).catch(() => {});
    await rm(profileDir, {recursive: true, force: true}).catch(() => {});
  };
  try {
    launchImpl({chromePath, args: [
      `--remote-debugging-port=${NAVER_CHROME_PORT}`, '--remote-allow-origins=*', `--user-data-dir=${profileDir}`,
      '--no-first-run', '--no-default-browser-check', '--lang=ko-KR', ...MINIMIZED_LAUNCH_FLAGS,
    ]});
    launched = true;
    let up = false;
    for (let waited = 0; waited < waitMs && !up; waited += 250) { // allow-literal: 응답 확인 간격 250ms
      await sleep(250); // allow-literal: 응답 확인 간격 250ms
      try { up = (await fetchFn(`http://127.0.0.1:${NAVER_CHROME_PORT}/json/version`, {signal: AbortSignal.timeout(1000)})).ok; } catch { /* 아직 안 뜸 */ } // allow-literal: 응답 확인 1초
    }
    if (!up) throw new Error('네이버용 크롬이 응답하지 않음');
    browser = await chromium.connectOverCDP(`http://127.0.0.1:${NAVER_CHROME_PORT}`);
    page = await openBackgroundPage(browser);
    return {browser, page, close};
  } catch {
    await close();
    return null;
  }
}

/** 로그아웃 상태의 실제 크롬 창으로 네이버 검색 자동완성 수집(보안문자 시 즉시 중단). */
export async function fetchNaverBrowserAutocomplete(seeds = [], {delayMs = 120, waitMs = 1600, gapMs = REQUEST_GAP_MS} = {}) {
  const out = new Map();
  if (!seeds.length) return {blocked: false, results: out};
  const {chromium} = await import('playwright');
  let browser;
  let background = null;
  try {
    // 먼저 창 없이 켠 크롬의 내려간 창을 쓴다(보던 창 앞을 가리지 않음). 안 되면 예전 방식으로 돌아간다.
    background = await launchNaverBackgroundChrome(chromium);
    let page;
    if (background) {
      page = background.page;
    } else {
      try {
        browser = await chromium.launch({headless: false, channel: 'chrome'});
      } catch {
        browser = await chromium.launch({headless: false});
      }
      const context = await browser.newContext({locale: 'ko-KR'});
      page = await context.newPage();
    }

    let latestAcItems = [];
    let currentSeed = '';
    let receivedResponse = false;
    const emptyConfirmedSeeds = [];
    page.on('response', async (resp) => {
      try {
        if (!resp.url().includes('ac.search.naver.com')) return;
        if (!naverAcAnswerMatches(resp.url(), currentSeed)) return; // 검색어 중간 글자('영')에 대한 늦은 답은 버린다
        const txt = await resp.text();
        const jsonStr = txt.replace(/^[^(]*\(/, '').replace(/\);?\s*$/, '');
        const parsed = JSON.parse(jsonStr);
        receivedResponse = true;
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
      return {blocked: true, reason: '네이버 접속 시 보안문자/차단 화면 감지', results: out, emptyConfirmedSeeds};
    }

    for (let i = 0; i < seeds.length; i += 1) {
      const seed = seeds[i];
      latestAcItems = [];
      currentSeed = seed;
      receivedResponse = false;
      const input = page.locator('input#query').first();
      await input.click({timeout: 10_000});
      await input.fill('');
      await input.type(seed, {delay: delayMs});
      await sleep(waitMs);

      const bodyText = await page.locator('body').innerText().catch(() => '');
      if (CAPTCHA_RE.test(bodyText)) {
        return {blocked: true, reason: `네이버 자동완성 중 보안문자 감지(${seed})`, results: out, emptyConfirmedSeeds};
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
      if (!latestAcItems.length && receivedResponse) emptyConfirmedSeeds.push(seed);
      if (i < seeds.length - 1) await sleep(gapMs);
    }
    return {blocked: false, results: out, emptyConfirmedSeeds};
  } finally {
    if (background) await background.close();
    else if (browser) await browser.close().catch(() => {});
  }
}

const emptyStore = () => ({version: 1, updatedAt: null, dailyUsage: {}, cache: {}, seeds: [], outcomeFeedback: null, naverAutoRuns: [], ideaSeedHistory: []});

// 저장소 한 벌을 안전한 모양으로 맞춘다. 모르는 칸을 버리면 다음 저장 때 기록이 사라지므로 새 칸(네이버 자동 수집 기록·아이디어 키워드 기록)도 여기서 지킨다.
function normalizeStore(data) {
  return {
    version: 1,
    updatedAt: data?.updatedAt || null,
    dailyUsage: data?.dailyUsage && typeof data.dailyUsage === 'object' ? data.dailyUsage : {},
    cache: data?.cache && typeof data.cache === 'object' ? data.cache : {},
    seeds: Array.isArray(data?.seeds) ? data.seeds : [],
    outcomeFeedback: data?.outcomeFeedback && typeof data.outcomeFeedback === 'object' ? data.outcomeFeedback : null,
    naverAutoRuns: Array.isArray(data?.naverAutoRuns) ? data.naverAutoRuns : [],
    ideaSeedHistory: Array.isArray(data?.ideaSeedHistory) ? data.ideaSeedHistory : [],
  };
}

// 파일이 있는데 못 읽으면 빈 창고로 덮어쓰지 않고 멈춘다(2026-12-15 사고: 다른 프로세스가 쓰는 도중 읽어 23개 시드·기록이 6개로 지워짐).
export async function readStore(storePath) {
  if (!existsSync(storePath)) return emptyStore();
  const raw = (await readFile(storePath, 'utf8')).replace(/^﻿/, '');
  try {
    return normalizeStore(JSON.parse(raw));
  } catch (err) {
    throw new Error(`키워드 창고 파일을 읽지 못해 이번 실행을 멈춥니다(덮어쓰지 않음): ${storePath} — ${err.message}`);
  }
}

// 임시 파일에 다 쓴 뒤 이름을 바꿔, 읽는 쪽이 반쯤 쓴 파일을 보지 않게 한다.
export async function writeStore(storePath, store) {
  await mkdir(path.dirname(storePath), {recursive: true});
  const tmp = `${storePath}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(store, null, 2) + '\n', 'utf8');
  for (let i = 0; ; i += 1) {
    try { await rename(tmp, storePath); return; } catch (err) {
      if (i >= 4 || !['EPERM', 'EBUSY', 'EACCES'].includes(err.code)) { await rm(tmp, {force: true}); throw err; }
      await new Promise((r) => setTimeout(r, 100));
    }
  }
}

const totalSeedCount = (channelSeeds = {}) => Object.values(channelSeeds || {}).reduce((n, seeds) => n + (Array.isArray(seeds) ? seeds.length : 0), 0);

/**
 * 아이디어 키워드 고르기(순수, 2026-12-05 대표님 결정). 유튜브 큰 시드의 네이버 연관어 캐시에서 학원·시험 잡음을 거르고
 * 월 검색량(total)이 큰 순으로 count개를 돌려준다. 큰 시드 자신과 최근 restDays일 안에 쓴 것은 뺀다.
 * 검색량 칸이 숫자가 아니거나 0 이하인 것은 값이 없는 것이라 고르지 않는다(빈 값을 숫자로 대신하지 않음).
 * @returns {{keyword: string, total: number, from: string}[]}
 */
export function pickIdeaSeeds(store, {
  count = IDEA_SEED_COUNT,
  now = new Date(),
  mainSeeds = DEFAULT_CHANNEL_SEEDS['유튜브'],
  restDays = IDEA_SEED_REST_DAYS,
  excludeSeeds = Object.values(DEFAULT_CHANNEL_SEEDS).flat(),
} = {}) {
  if (!(count > 0)) return [];
  const todayStartMs = Date.parse(`${kstToday(now)}T00:00:00+09:00`);
  const rested = new Set();
  for (const h of store?.ideaSeedHistory || []) {
    const usedMs = Date.parse(`${h?.date}T00:00:00+09:00`);
    if (!h?.keyword || !Number.isFinite(usedMs)) continue;
    if (Math.floor((todayStartMs - usedMs) / DAY_MS) < restDays) rested.add(normalizeKeyword(h.keyword));
  }
  const banned = new Set([...excludeSeeds, ...mainSeeds].map(normalizeKeyword));
  const best = new Map();
  for (const seed of mainSeeds) {
    for (const it of filterAcademyNoise(store?.cache?.[`naver-related:${seed}`]?.items, '유튜브')) {
      const keyword = String(typeof it === 'string' ? it : (it?.keyword || '')).trim();
      const total = typeof it === 'object' && it ? Number(it.total) : NaN;
      const key = normalizeKeyword(keyword);
      if (!keyword || !Number.isFinite(total) || total <= 0 || banned.has(key) || rested.has(key) || !isIdeaSeedOnTopic(keyword)) continue;
      if (!best.has(key) || best.get(key).total < total) best.set(key, {keyword, total, from: seed});
    }
  }
  return [...best.values()].sort((a, b) => b.total - a.total || a.keyword.localeCompare(b.keyword, 'ko')).slice(0, count);
}

/**
 * 오늘 쓸 아이디어 키워드를 정한다. 오늘 이미 정했으면(새벽 루프) 같은 것을 돌려줘 네이버 자동완성이 같은 키워드로 돈다.
 * 새로 고르면 ideaSeedHistory에 오늘 날짜로 적어 저장한다. 하루 시드 상한(20)을 넘지 않게 큰 시드 수와 오늘 쓴 수를 뺀 만큼만 쓴다.
 */
export async function resolveTodayIdeaSeeds({projectDir = process.cwd(), now = new Date(), mainSeeds = DEFAULT_CHANNEL_SEEDS['유튜브'], count = IDEA_SEED_COUNT, totalMainSeeds = totalSeedCount(DEFAULT_CHANNEL_SEEDS)} = {}) {
  const storePath = path.join(projectDir, DEFAULT_STORE_REL);
  const store = await readStore(storePath);
  const today = kstToday(now);
  const already = store.ideaSeedHistory.filter((h) => h?.date === today && h?.keyword).map((h) => h.keyword);
  if (already.length) return already.slice(0, count);
  const room = Math.max(0, DAILY_SEED_CAP - Number(store.dailyUsage[today] || 0) - totalMainSeeds);
  const picked = pickIdeaSeeds(store, {count: Math.min(count, room), now, mainSeeds});
  if (!picked.length) return [];
  const keepFromMs = Date.parse(`${today}T00:00:00+09:00`) - IDEA_SEED_REST_DAYS * 2 * DAY_MS;
  store.ideaSeedHistory = [
    ...store.ideaSeedHistory.filter((h) => Date.parse(`${h?.date}T00:00:00+09:00`) >= keepFromMs),
    ...picked.map((p) => ({keyword: p.keyword, date: today, from: p.from, total: p.total})),
  ];
  await writeStore(storePath, store);
  return picked.map((p) => p.keyword);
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
  ideaSeeds = [], // 아이디어 키워드(큰 시드 연관어에서 고른 것): 시드 기록에 idea: true를 단다
  deps = {},
} = {}) {
  if (!ALLOWED_TAGS.includes(tag)) {
    throw new Error(`허용되지 않은 채널 태그입니다: ${tag} (허용: ${ALLOWED_TAGS.join(', ')})`);
  }
  const cleanSeeds = [...new Set((seeds || []).map((s) => String(s || '').trim()).filter(Boolean))];
  const ideaSet = new Set((ideaSeeds || []).map((s) => String(s || '').trim()).filter(Boolean));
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
  const naverAcRejected = []; // 상관없는 결과라 저장하지 않은 네이버 자동완성(2026-12-06)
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
      // 검색어와 상관없는 결과(12/03 '영어 발음' → 영화·영화순위)는 저장하지 않고 이유를 남긴다. 지난 값은 그대로 둔다.
      const rel = naverAcRelevance(items, seed);
      if (!rel.ok) {
        naverAcRejected.push({seed, share: rel.share, sample: items.slice(0, 3)});
        continue;
      }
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
      ...(ideaSet.has(seed) ? {idea: true} : {}),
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
    naverAcRejected,
  };
}

/** 매일 자동 루프용 3채널(유튜브·가전블로그·영어블로그) 14일 캐시 만료분 자동 갱신. */
export async function runPillar1DailyRefresh({
  projectDir = process.cwd(),
  now = new Date(),
  skipNaverBrowser = true,
  channelSeeds = DEFAULT_CHANNEL_SEEDS,
  ideaCount = IDEA_SEED_COUNT,
  deps = {},
} = {}) {
  const results = [];
  for (const [tag, seeds] of Object.entries(channelSeeds || {})) {
    if (!ALLOWED_TAGS.includes(tag) || !Array.isArray(seeds) || !seeds.length) continue;
    // 유튜브는 큰 시드 외에 아이디어 키워드 2~3개를 더한다(2026-12-05). 큰 시드 연관어 캐시가 아직 없으면 0개라 다음 날부터 붙는다.
    let ideaSeeds = [];
    if (tag === '유튜브' && ideaCount > 0) {
      try {
        ideaSeeds = await resolveTodayIdeaSeeds({projectDir, now, mainSeeds: seeds, count: ideaCount, totalMainSeeds: totalSeedCount(channelSeeds)});
      } catch { ideaSeeds = []; /* 아이디어 고르기 실패가 평소 수집을 막으면 안 됨 */ }
    }
    const res = await runPillar1({seeds: [...seeds, ...ideaSeeds], tag, projectDir, now, skipNaverBrowser, ideaSeeds, deps});
    results.push({tag, seedCount: res.seedRecords.length, usedToday: res.usedToday, ok: res.ok, blockedSignals: res.blockedSignals});
    if (!res.ok) break;
  }
  return {
    ok: results.every((r) => r.ok),
    results,
  };
}

/**
 * 네이버 자동완성 자동 수집(2026-12-05 대표님 결정): 그날 첫 대화를 열 때 시작 훅이 뒤에서 이 일을 띄운다(정각 예약은 봇처럼 보여 쓰지 않음).
 * 로그아웃 실제 크롬 창으로 네이버 자동완성이 없거나 14일이 지난 시드를 받는다(큰 시드 6개 + 오늘 아이디어 키워드, 하루 상한 20개 안, 보안문자 감지 시 즉시 중단).
 * 시도마다 결과를 naverAutoRuns에 적는다(최근 14번) — 연결 지도·브리핑 점검이 "받을 때가 됐는데 안 받았나"를 이 기록으로 본다.
 * 크롬·playwright가 없거나 어떤 이유로 실패해도 던지지 않고 실패 이유를 기록한다. 항목이 0개인 시드는 14일 캐시로 굳히지 않는다.
 */
export async function runNaverAuto({
  projectDir = process.cwd(),
  now = new Date(),
  pc = os.hostname(),
  channelSeeds = DEFAULT_CHANNEL_SEEDS,
  ideaCount = IDEA_SEED_COUNT,
  force = false,
  deps = {},
} = {}) {
  const d = {fetchNaverBrowserAutocomplete, ...deps};
  const storePath = path.join(projectDir, DEFAULT_STORE_REL);
  const today = kstToday(now);
  const nowMs = now.getTime();

  let store = await readStore(storePath);
  const blockedToday = store.naverAutoRuns.some((r) => r?.blocked && isKstDay(r?.at, today));
  if (blockedToday && !force) return {ok: true, skipped: true, reason: '오늘 이미 네이버가 막아서 다시 시도하지 않음'};

  const youtubeMain = channelSeeds['유튜브'] || [];
  let ideaSeeds = [];
  if (ideaCount > 0 && youtubeMain.length) {
    try {
      ideaSeeds = await resolveTodayIdeaSeeds({projectDir, now, mainSeeds: youtubeMain, count: ideaCount, totalMainSeeds: totalSeedCount(channelSeeds)});
    } catch { ideaSeeds = []; }
  }
  const others = Object.entries(channelSeeds).filter(([tag]) => tag !== '유튜브').flatMap(([, seeds]) => seeds || []);
  const ordered = [...new Set([...youtubeMain, ...ideaSeeds, ...others].map((s) => String(s || '').trim()).filter(Boolean))];

  store = await readStore(storePath); // 아이디어 키워드를 적은 뒤의 최신
  const need = ordered.filter((seed) => !isCacheFresh(store.cache[`naver-ac:${seed}`], nowMs));
  if (!need.length) return {ok: true, skipped: true, reason: '받을 것 없음(네이버 자동완성이 모두 14일 안)'};

  const room = Math.max(0, DAILY_SEED_CAP - Number(store.dailyUsage[today] || 0));
  const seeds = need.slice(0, room);
  let results = new Map();
  let emptyConfirmedSeeds = [];
  let blocked = false;
  let failure = '';
  let reason = '';
  if (!seeds.length) {
    reason = `하루 시드 상한(${DAILY_SEED_CAP}개)에 도달해 받지 않음`;
  } else {
    try {
      const res = await d.fetchNaverBrowserAutocomplete(seeds, {gapMs: REQUEST_GAP_MS});
      results = res?.results instanceof Map ? res.results : new Map();
      emptyConfirmedSeeds = Array.isArray(res?.emptyConfirmedSeeds) ? res.emptyConfirmedSeeds : [];
      blocked = Boolean(res?.blocked);
      if (blocked) reason = String(res?.reason || '네이버 자동완성 보안문자 감지');
    } catch (err) {
      failure = `네이버 자동완성 실패: ${String(err?.message || err).split('\n')[0].slice(0, 160)}`;
      reason = failure;
    }
  }
  // 검색어와 상관없는 결과(12/03 '영어 발음' → 영화·영화순위)는 저장하지 않는다(2026-12-06). 지난 값은 그대로 두고 다음에 다시 받는다.
  const unrelated = seeds.filter((s) => (results.get(s) || []).length > 0 && !naverAcRelevance(results.get(s), s).ok);
  const got = seeds.filter((s) => (results.get(s) || []).length > 0 && !unrelated.includes(s));
  const emptyConfirmedSet = new Set(emptyConfirmedSeeds);
  // 정상 응답으로 0개가 확인된 시드는 14일 쿨다운(emptyConfirmed: true)을 남겨 매일 무한 재시도를 막는다(2026-12-10).
  const emptyConfirmed = !blocked && !failure ? seeds.filter((s) => results.has(s) && !(results.get(s) || []).length && emptyConfirmedSet.has(s)) : [];
  const emptyUnconfirmed = seeds.filter((s) => results.has(s) && !(results.get(s) || []).length && !emptyConfirmed.includes(s));
  if (!reason && unrelated.length) reason = `검색어와 상관없는 결과라 저장하지 않은 시드: ${unrelated.map((s) => `${s}(${(results.get(s) || []).slice(0, 2).join('·')})`).join(', ')}`;
  if (!reason && emptyUnconfirmed.length) reason = `자동완성 항목이 0개라 저장하지 않은 시드: ${emptyUnconfirmed.join(', ')}`;
  if (!reason && seeds.length < need.length) reason = `하루 상한으로 ${need.length - seeds.length}개는 다음에 받음`;

  store = await readStore(storePath); // 브라우저가 도는 동안 다른 곳이 쓴 것을 지우지 않게 저장 직전에 다시 읽는다
  for (const seed of got) {
    const items = results.get(seed);
    store.cache[`naver-ac:${seed}`] = {fetchedAt: now.toISOString(), items};
    for (const rec of store.seeds) {
      if (rec?.seed === seed) rec.autocompleteCounts = {...(rec.autocompleteCounts || {}), naver: items.length};
    }
  }
  for (const seed of emptyConfirmed) {
    store.cache[`naver-ac:${seed}`] = {fetchedAt: now.toISOString(), items: [], emptyConfirmed: true};
    for (const rec of store.seeds) {
      if (rec?.seed === seed) rec.autocompleteCounts = {...(rec.autocompleteCounts || {}), naver: 0};
    }
  }
  store.dailyUsage[today] = Number(store.dailyUsage[today] || 0) + results.size;
  const record = {at: now.toISOString(), pc, seeds, collected: got.length, blocked, reason, ...(emptyConfirmed.length ? {emptyConfirmed} : {})};
  store.naverAutoRuns = [...store.naverAutoRuns, record].slice(-NAVER_AUTO_KEEP);
  store.updatedAt = now.toISOString();
  await writeStore(storePath, store);
  return {ok: !blocked && !failure, skipped: false, ...record};
}

/** 같은 PC에서 네이버 자동 수집이 두 번 동시에 돌지 않게 잠금 파일을 만든다. 만들었으면 true. */
export function acquireNaverAutoLock(lockPath, {nowMs = Date.now(), staleMs = NAVER_AUTO_LOCK_STALE_MS} = {}) {
  try {
    if (nowMs - statSync(lockPath).mtimeMs < staleMs) return false;
    unlinkSync(lockPath);
  } catch { /* 잠금 파일이 없으면 그대로 만든다 */ }
  try {
    writeFileSyncRaw(lockPath, String(process.pid), {flag: 'wx'});
    return true;
  } catch {
    return false;
  }
}

/**
 * 시작 훅이 그날 첫 대화에서 부른다: 네이버 자동 수집(--naver-auto)을 뒤에서 따로 띄우고 바로 돌아온다(훅 60초 한도, 기다리지 않음).
 * 띄우다 실패해도 던지지 않는다. IHM_NO_NAVER_AUTO=1이면 띄우지 않는다(시험·수동 확인용). 띄웠으면 true.
 */
export function startNaverAutoInBackground({projectDir = process.cwd(), env = process.env, spawnImpl = spawn} = {}) {
  if (env.IHM_NO_NAVER_AUTO === '1') return false;
  try {
    const child = spawnImpl(process.execPath, [path.join(projectDir, 'scripts', 'pillar1-keywords.mjs'), '--naver-auto'], {
      cwd: projectDir, detached: true, stdio: 'ignore', windowsHide: true,
    });
    child.on?.('error', () => {}); // 실행 파일을 못 찾는 등의 오류가 훅을 죽이지 않게
    child.unref?.();
    return true;
  } catch {
    return false;
  }
}

/** 기둥 1 저장소를 동기식으로 안전하게 읽는다. */
export function loadPillar1Store(projectDir = process.cwd()) {
  const storePath = path.join(projectDir, DEFAULT_STORE_REL);
  if (!existsSync(storePath)) return emptyStore();
  try {
    const raw = readFileSync(storePath, 'utf8').replace(/^\uFEFF/, '');
    return normalizeStore(JSON.parse(raw));
  } catch {
    return emptyStore();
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
  if (args.includes('--naver-auto')) {
    // 시작 훅이 그날 첫 대화에서 뒤에 띄우는 모드. 어떤 경우에도 정상 종료한다(기록은 저장소 naverAutoRuns에 남는다).
    const lockPath = path.join(os.tmpdir(), 'ihm-naver-auto.lock');
    if (!acquireNaverAutoLock(lockPath)) {
      console.log('네이버 자동 수집이 이미 돌고 있어 건너뜀');
      process.exit(0);
    }
    const release = () => { try { unlinkSync(lockPath); } catch { /* 이미 없음 */ } };
    const watchdog = setTimeout(() => { release(); process.exit(0); }, NAVER_AUTO_MAX_MS);
    watchdog.unref();
    try {
      const res = await runNaverAuto({projectDir: path.dirname(path.dirname(fileURLToPath(import.meta.url)))});
      console.log(JSON.stringify(res));
    } catch (err) {
      console.log(`네이버 자동 수집 오류: ${err.message}`);
    } finally {
      release();
    }
    process.exit(0);
  }
  const seeds = args.filter((a) => a.startsWith('--seed=')).map((a) => a.slice('--seed='.length)).filter(Boolean);
  const tagArg = args.find((a) => a.startsWith('--tag='));
  const tag = tagArg ? tagArg.slice('--tag='.length) : '유튜브';
  const skipNaverBrowser = args.includes('--skip-naver-browser');
  const res = await runPillar1({seeds, tag, skipNaverBrowser});
  console.log(JSON.stringify(res, null, 2));
}
