// 블로그 상위 글 2층 광고 거름망 + 구글 일시 본문 분석(원문 즉시 폐기) + 빈틈 3개 추출(2026-12-08).
// - 1층(네이버 공식 검색): 명백한 껍데기 광고·홍보만 규칙 컷하고, 정보 신호가 있는 제휴 글은 [제휴 포함]으로 보존(오탐 방지).
// - 2층(구글 대표님 선택 3~5편): 메모리에서 잠깐 본문·링크 구조를 분석해 순수 정보/정보+제휴/껍데기 광고 3등급으로 분류하고,
//   빈틈 3개와 구성 특징 요약만 남긴 뒤 원문(html·bodyText)은 즉시 폐기(저장 0).
// - 캐시: data/blog/top-posts-gaps.json (90일, 원문 미저장).

import {existsSync} from 'node:fs';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {fetchNaverSearch} from './naver-api-hub.mjs';

export const SEARCH_CACHE_DAYS = 90; // allow-literal: 분기 1회(90일) 상위 글 빈틈 캐시
export const GAPS_CACHE_REL_PATH = 'data/blog/top-posts-gaps.json';
export const MIN_BODY_CHARS = 500; // allow-literal: 500자 미만 껍데기 글 제외 기준
export const MAX_GOOGLE_URLS = 5; // allow-literal: 구글 대표님 선택 URL 최대 개수
export const MAX_HEADINGS_PER_ARTICLE = 12; // allow-literal: 글당 보관할 소제목 최대 개수

const DAY_MS = 24 * 60 * 60 * 1000; // allow-literal: 하루 밀리초
const KST_OFFSET_MS = 9 * 60 * 60 * 1000; // allow-literal: 한국 표준시 오프셋(UTC+9)
const FETCH_TIMEOUT_MS = 10_000; // allow-literal: 공개 글 일시 조회 제한 시간(10초)

const HARD_AD_TAG_RE = /\[(광고|협찬|체험단|제휴|AD|홍보|기자단)\]/i;
const HARD_PAID_PROMO_RE = /(소정의\s*(원고료|고료|수수료)|원고료를?\s*(지원|지급|받고|받아)|협찬을?\s*받|체험단|기자단|무상\s*제공|제품을?\s*제공받|제공받아\s*작성|서포터즈\s*활동)/;
const HARD_ACADEMY_SALES_RE = /(무료\s*레벨테스트|수강료\s*할인|수강\s*문의|상담\s*문의|비밀댓글로?\s*문의|공동구매|최저가\s*공구|할인\s*코드|추천인\s*코드|오픈채팅|카톡\s*상담|화상영어\s*추천\s*후기|전화영어\s*추천\s*후기|수강\s*후기\s*할인|개강\s*안내|\d+월\s*개강|전문\s*수업\s*안내|과정\s*안내|참여\s*문의|문의\s*바로가기|상담을?\s*통해|수업을?\s*알아보|1:1\s*맞춤\s*영어|화상\s*영어\s*수업|어학원|전문학원|청강\s*신청)/;
const SHOPPING_DOMAIN_RE = /(smartstore\.naver\.com|shopping\.naver\.com|brand\.naver\.com|coupang\.com\/vp\/|gmarket\.co\.kr|11st\.co\.kr|auction\.co\.kr|danawa\.com\/product|prod\.danawa\.com|^https?:\/\/shop\.|\/product\/|\/products\/|ProductView|goodsView|\/category\/[^/]+\/\d+\/?$)/i;
const SHOPPING_SNIPPET_RE = /(무료배송|당일\s*발송|선불\s*\(?[\d,]+원|공식\s*온라인몰|택배\s*:\s*|상품을?\s*만나보세요)/;

const AFFILIATE_CUE_RE = /(쿠팡\s*파트너스|일정액의\s*수수료|수수료를\s*제공받|내돈내산|구매\s*링크|파트너스\s*활동|제휴\s*링크)/;
const INFO_CUE_RE = /(규격|기준|설치|공간|cm|mm|Wh|mAh|오류|안됨|해결|차이|비교|주의|단점|방법|조건|원리|발음|규칙|예외|정리|간섭|반입|여유|호환|설정|체크|확인|팁|이유|규정|금지|제한|허용|테스트)/i;
const PURE_SALES_PUSH_RE = /(특가|초특가|바로가기|구매하기|최저가|추천템|핫딜|할인가|쿠폰|사은품|선착순)/;

const PROMO_LINK_RE = /(link\.coupang\.com|coupa\.ng|bit\.ly|open\.kakao\.com|pf\.kakao\.com|smartstore\.naver\.com|tel:|talk\.naver\.com)/i;
const CONS_EXCEPTION_RE = /(단점|주의|한계|안\s*맞|예외|불가능|피해야|오류|간섭|유의|불편|아쉬운|금지|안됨|실패|제한)/;
const SPECS_NUMBERS_RE = /\d+\s*(cm|mm|Wh|mAh|kg|L|원|%|개월|년|초|분|가지|단계|개|회)/i;
const CHALLENGE_RE = /(잠시만\s*기다리십시오|cf-browser-verification|Checking your browser|Attention Required! \| Cloudflare|captcha|로봇이\s*아닙니다)/i;

function kstIso(now = new Date()) {
  const ms = now instanceof Date ? now.getTime() : Number(now);
  return new Date(ms + KST_OFFSET_MS).toISOString().replace(/\.\d+Z$/, '+09:00');
}

/** HTML 태그와 기본 엔티티를 제거해 깨끗한 일반 텍스트로 정리한다. */
export function stripTagsAndEntities(str = '') {
  return String(str || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * 1층 거름망: 네이버 공식 검색(블로그·웹문서) 결과 1건을 규칙으로 분류한다.
 * - `excluded-ad`: 명백한 껍데기 광고·체험단·원고료·쇼핑몰 상품 페이지·정보 없는 판매 글
 * - `info-affiliate`: 제휴 문구가 있으나 구체 규격·증상·해결 신호가 있어 참고 가치가 있는 글(오탐 방지)
 * - `pure-info`: 순수 정보·해설 후보
 */
export function filterNaverSearchItem(item = {}, {source = 'blog'} = {}) {
  const title = stripTagsAndEntities(item?.title || '');
  const snippet = stripTagsAndEntities(item?.description || item?.snippet || '');
  const link = String(item?.link || '').trim();
  const bloggername = stripTagsAndEntities(item?.bloggername || '');
  const postdate = String(item?.postdate || '').trim();
  const combined = `${title} ${snippet}`.trim();

  let grade = 'pure-info';
  const tags = [];
  let reason = '순수 정보·해설 후보';

  if (SHOPPING_DOMAIN_RE.test(link) || SHOPPING_SNIPPET_RE.test(snippet)) {
    grade = 'excluded-ad';
    reason = '쇼핑몰 상품·배송 안내 페이지 제외';
  } else if (HARD_AD_TAG_RE.test(combined)) {
    grade = 'excluded-ad';
    reason = `광고·협찬 말머리 탐지(${combined.match(HARD_AD_TAG_RE)[0]})`;
  } else if (HARD_PAID_PROMO_RE.test(combined)) {
    grade = 'excluded-ad';
    reason = `원고료·협찬·체험단 문구 탐지(${combined.match(HARD_PAID_PROMO_RE)[0]})`;
  } else if (HARD_ACADEMY_SALES_RE.test(combined)) {
    grade = 'excluded-ad';
    reason = `학원·상담·할인 유도 문구 탐지(${combined.match(HARD_ACADEMY_SALES_RE)[0]})`;
  } else if (AFFILIATE_CUE_RE.test(combined)) {
    const hasInfo = INFO_CUE_RE.test(combined);
    const hasSalesPush = PURE_SALES_PUSH_RE.test(combined);
    if (hasInfo) {
      grade = 'info-affiliate';
      tags.push('제휴 포함');
      reason = '제휴 문구가 있으나 정보·문제해결 신호 확인(오탐 방지 보존)';
    } else if (hasSalesPush || !hasInfo) {
      grade = 'excluded-ad';
      reason = '정보 신호 없는 제휴·판매 유도 글';
    }
  } else if (PURE_SALES_PUSH_RE.test(title) && !INFO_CUE_RE.test(combined)) {
    grade = 'excluded-ad';
    reason = `정보 신호 없는 특가·구매 유도 제목(${title.match(PURE_SALES_PUSH_RE)[0]})`;
  }

  return {
    title,
    snippet,
    link,
    source: item?.source || source,
    bloggername: bloggername || null,
    postdate: postdate || null,
    grade,
    tags,
    reason,
  };
}

/** 2층 거름망 분류기: 일시 분석된 신호를 바탕으로 3등급 판정을 내린다. */
export function classifyEphemeralArticle(signals = {}) {
  const {
    bodyChars = 0,
    headingCount = 0,
    tableCount = 0,
    promoLinkCount = 0,
    hasPaidPromo = false,
    hasAffiliateDisclosure = false,
    hasConsOrExceptions = false,
    hasSpecsOrNumbers = false,
  } = signals;

  if (bodyChars < MIN_BODY_CHARS) {
    return {grade: 'excluded-ad', tags: [], reason: `본문 ${bodyChars}자 — ${MIN_BODY_CHARS}자 미만 껍데기 글 제외`};
  }
  if (hasPaidPromo && (!hasConsOrExceptions || headingCount < 2)) {
    return {grade: 'excluded-ad', tags: [], reason: '원고료·협찬·홍보 문구 + 단점/소제목 구조 부족(껍데기 광고 제외)'};
  }
  const linksPer500 = promoLinkCount / Math.max(1, bodyChars / 500); // allow-literal: 본문 500자당 제휴·상담 링크 밀도
  if (promoLinkCount >= 3 && linksPer500 >= 1.5 && !hasConsOrExceptions) {
    return {grade: 'excluded-ad', tags: [], reason: `본문 길이 대비 제휴·상담 링크 과다(${promoLinkCount}개) 및 단점 언급 없음`};
  }

  if (hasAffiliateDisclosure || promoLinkCount >= 1 || hasPaidPromo) {
    if (headingCount >= 2 || tableCount >= 1 || hasSpecsOrNumbers) {
      return {
        grade: 'info-affiliate',
        tags: ['제휴 포함'],
        reason: '제휴·링크가 있으나 소제목·수치·단점 등 정보 구조가 충분함(참고 보존)',
      };
    }
    return {grade: 'excluded-ad', tags: [], reason: '제휴·홍보 링크 대비 정보 구조 부족'};
  }

  return {grade: 'pure-info', tags: [], reason: '순수 정보·해설 구조 확인'};
}

/**
 * 2층 거름망: HTML을 메모리에서만 일시 분석하고 원문(html·bodyText)은 반환하지 않는다(즉시 폐기).
 */
export function analyzeArticleHtmlEphemeral(html = '', url = '') {
  const raw = String(html || '');
  if (CHALLENGE_RE.test(raw) && raw.length < 30_000) {
    return {ok: false, skipped: true, url, reason: '봇 확인 또는 접근 차단 화면(우회하지 않고 건너뜀)'};
  }

  const titleMatch = raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripTagsAndEntities(titleMatch[1]) : '';

  // 본문 영역 근사 추출(스크립트·스타일·내비·푸터·사이드바 제거)
  const cleanedHtml = raw
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<nav[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<header[\s\S]*?<\/header>/gi, ' ')
    .replace(/<footer[\s\S]*?<\/footer>/gi, ' ')
    .replace(/<aside[\s\S]*?<\/aside>/gi, ' ');

  const headings = [];
  const seenH = new Set();
  for (const m of cleanedHtml.matchAll(/<h[23][^>]*>([\s\S]*?)<\/h[23]>/gi)) {
    const h = stripTagsAndEntities(m[1]);
    if (!h || h.length < 2 || seenH.has(h)) continue;
    seenH.add(h);
    headings.push(h);
    if (headings.length >= MAX_HEADINGS_PER_ARTICLE) break;
  }

  const tableCount = (cleanedHtml.match(/<table\b/gi) || []).length;
  const listCount = (cleanedHtml.match(/<(ul|ol)\b/gi) || []).length;

  let promoLinkCount = 0;
  for (const m of cleanedHtml.matchAll(/<a\b[^>]*href=["']([^"']+)["']/gi)) {
    if (PROMO_LINK_RE.test(m[1])) promoLinkCount += 1;
  }

  // 메모리에서만 텍스트 길이·신호 계산(반환 객체에 절대 포함하지 않음)
  const bodyText = stripTagsAndEntities(cleanedHtml);
  const bodyChars = bodyText.length;

  const paidMatch = bodyText.match(HARD_PAID_PROMO_RE) || bodyText.match(HARD_ACADEMY_SALES_RE);
  const affMatch = bodyText.match(AFFILIATE_CUE_RE);
  const hasPaidPromo = Boolean(paidMatch);
  const hasAffiliateDisclosure = Boolean(affMatch);

  let disclosurePosition = 'none';
  const firstDisclosureIdx = paidMatch?.index ?? affMatch?.index ?? -1;
  if (firstDisclosureIdx >= 0 && bodyChars > 0) {
    const relPos = firstDisclosureIdx / bodyChars;
    if (relPos <= 0.25) disclosurePosition = 'top';
    else if (relPos >= 0.65) disclosurePosition = 'bottom';
    else disclosurePosition = 'middle';
  }

  const hasConsOrExceptions = CONS_EXCEPTION_RE.test(bodyText);
  const hasSpecsOrNumbers = SPECS_NUMBERS_RE.test(bodyText);

  const metrics = {
    bodyChars,
    headingCount: headings.length,
    tableCount,
    listCount,
    promoLinkCount,
    disclosurePosition,
    hasPaidPromo,
    hasAffiliateDisclosure,
    hasConsOrExceptions,
    hasSpecsOrNumbers,
  };
  const verdict = classifyEphemeralArticle(metrics);
  const structureSummary = `소제목 ${headings.length}개 · 표 ${tableCount}개 · 목록 ${listCount}개 · 단점/예외 ${hasConsOrExceptions ? '있음' : '없음'} · 약 ${bodyChars}자`;

  return {
    ok: true,
    url,
    title,
    grade: verdict.grade,
    tags: verdict.tags,
    reason: verdict.reason,
    headings,
    metrics,
    structureSummary,
  };
}

/** 대표님이 고른 공개 글 URL 1건을 안전하게 일시 조회·분석하고 원문은 즉시 폐기한다. */
export async function fetchAndAnalyzeGoogleUrl(url, {fetchImpl = globalThis.fetch} = {}) {
  const target = String(url || '').trim();
  if (!/^https?:\/\//i.test(target)) {
    return {ok: false, skipped: true, url: target, reason: '올바른 http(s) 주소가 아님'};
  }
  try {
    const res = await fetchImpl(target, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; EasyEnglishResearchBot/1.0)',
        'Accept-Language': 'ko-KR,ko;q=0.9',
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) {
      return {ok: false, skipped: true, url: target, status: res.status, reason: `HTTP ${res.status} 접근 불가(건너뜀)`};
    }
    const html = await res.text();
    return analyzeArticleHtmlEphemeral(html, target);
  } catch (err) {
    return {ok: false, skipped: true, url: target, reason: `조회 실패(${err.message})`};
  }
}

const GAP_ANGLES = {
  tech: [
    {id: 'specs', label: '공식 규격·수치 기준(cm·Wh·용량·조건)', re: /(cm|mm|Wh|mAh|규격|수치|기준|용량|여유)/i},
    {id: 'cons', label: '안 맞는 경우·단점·간섭·예외 주의', re: /(단점|안\s*맞|간섭|예외|주의|한계|불가|오류|안됨)/},
    {id: 'compare', label: '한눈에 보는 비교표·선택 기준 1줄', re: /(비교|차이|vs|장단점|추천\s*기준|선택)/i},
    {id: 'steps', label: '단계별 자가 점검·문제 해결 순서', re: /(순서|단계|점검|확인\s*방법|해결|설정)/},
    {id: 'freshness', label: '최신 규정·제조사 공식 출처 날짜 명시', re: /(2025|2026|최신|개정|공식|항공사|제조사|규정)/},
  ],
  english: [
    {id: 'mouth', label: '입모양·혀 위치 일상 비유', re: /(입모양|혀|목|소리|비유|울림|공기)/},
    {id: 'contrast', label: '한국인이 자주 헷갈리는 짝·오해 비교', re: /(헷갈|오해|차이|비교|한국인|콩글리시|실수)/},
    {id: 'exceptions', label: '예외 단어·실전 문장 적용', re: /(예외|실전|문장|대화|원어민|예문)/},
    {id: 'rhythm', label: '직접 듣고 따라 하는 소리·박자 확인', re: /(듣기|리듬|박자|강세|음성|따라)/},
    {id: 'core3', label: '3060 눈높이 핵심 단어 압축 정리', re: /(초보|왕초보|쉽게|핵심|3가지|기초|원리)/},
  ],
};

/**
 * 2층 거름망을 통과한 글에서만 남들이 빠뜨린 빈틈 3개와 구성 특징을 뽑는다.
 * 제외된 껍데기 광고는 통계·제외 사유 샘플로만 남긴다.
 */
export function extractTopPostGaps({domain = 'tech', naverItems = [], googleItems = []} = {}) {
  const all = [
    ...(Array.isArray(naverItems) ? naverItems : []),
    ...(Array.isArray(googleItems) ? googleItems.filter((g) => g?.ok) : []),
  ];
  const passed = all.filter((x) => x.grade !== 'excluded-ad');
  const excluded = all.filter((x) => x.grade === 'excluded-ad');

  const angles = GAP_ANGLES[domain === 'english' ? 'english' : 'tech'];
  const coverage = angles.map((angle) => {
    let hit = 0;
    for (const item of passed) {
      const text = `${item.title || ''} ${item.snippet || ''} ${(item.headings || []).join(' ')}`;
      if (angle.re.test(text)) hit += 1;
    }
    return {id: angle.id, label: angle.label, covered: hit, total: passed.length};
  });

  coverage.sort((a, b) => a.covered - b.covered);
  const gaps = coverage.slice(0, 3).map((c) => (
    passed.length > 0
      ? `통과 글 ${c.total}편 중 ${c.covered}편만 다룸 — ${c.label} 보강`
      : `통과 글 0편 — ${c.label} 중심으로 처음부터 정리`
  ));

  const passedGoogle = (Array.isArray(googleItems) ? googleItems : []).filter((g) => g?.ok && g.grade !== 'excluded-ad');
  const structureTakeaways = [];
  if (passedGoogle.length > 0) {
    const avgHeadings = Math.round(passedGoogle.reduce((s, g) => s + (g.metrics?.headingCount || 0), 0) / passedGoogle.length);
    const withTables = passedGoogle.filter((g) => (g.metrics?.tableCount || 0) > 0).length;
    const withCons = passedGoogle.filter((g) => g.metrics?.hasConsOrExceptions).length;
    structureTakeaways.push(
      `구글 통과 ${passedGoogle.length}편 구성: 평균 소제목 ${avgHeadings}개 · 표 포함 ${withTables}편 · 단점/예외 언급 ${withCons}편`,
    );
  }
  const affKept = passed.filter((x) => x.grade === 'info-affiliate').length;
  if (affKept > 0) {
    structureTakeaways.push(`제휴 링크·문구가 있으나 정보 구조가 뚜렷한 글 ${affKept}편을 오탐 없이 참고군에 보존`);
  }

  return {
    gaps,
    coverage,
    structureTakeaways,
    filterStats: {
      total: all.length,
      passed: passed.length,
      pureInfo: passed.filter((x) => x.grade === 'pure-info').length,
      infoAffiliate: affKept,
      excludedAd: excluded.length,
      excludedSamples: excluded.slice(0, 5).map((x) => ({title: x.title, reason: x.reason, link: x.link || x.url})),
    },
  };
}

async function readGapsStore(projectDir) {
  const file = path.join(projectDir, GAPS_CACHE_REL_PATH);
  if (!existsSync(file)) return {updatedAt: null, topics: {}};
  try {
    const parsed = JSON.parse(await readFile(file, 'utf8'));
    return {updatedAt: parsed?.updatedAt || null, topics: parsed?.topics && typeof parsed.topics === 'object' ? parsed.topics : {}};
  } catch {
    return {updatedAt: null, topics: {}};
  }
}

/**
 * 특정 주제의 상위 글을 네이버 공식 검색(1층) + 구글 선택 URL 일시 분석(2층)으로 거르고
 * 빈틈 3개와 요약만 90일 캐시에 저장한다(원문 저장 0).
 */
export async function collectTopPostGapsForTopic({
  projectDir = process.cwd(),
  topicId,
  query,
  domain = 'tech',
  googleUrls = [],
  force = false,
  now = new Date(),
  env,
  fetchImpl = globalThis.fetch,
} = {}) {
  const id = String(topicId || query || '').trim();
  const q = String(query || '').trim();
  if (!id || !q) return {ok: false, error: 'topicId와 query가 필요합니다.'};

  const store = await readGapsStore(projectDir);
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  const existing = store.topics[id];
  if (!force && existing?.collectedAt) {
    const ageMs = nowMs - Date.parse(existing.collectedAt);
    if (Number.isFinite(ageMs) && ageMs < SEARCH_CACHE_DAYS * DAY_MS) {
      return {ok: true, cached: true, entry: existing};
    }
  }

  const blogRes = await fetchNaverSearch({kind: 'blog', query: q, display: 10, projectDir, env, fetchImpl, now});
  if (blogRes.skipped || blogRes.blocked) return {...blogRes, topicId: id};
  if (!blogRes.ok) return {ok: false, error: blogRes.error, topicId: id};

  const webRes = await fetchNaverSearch({kind: 'webkr', query: q, display: 5, projectDir, env, fetchImpl, now});
  if (webRes.blocked) return {...webRes, topicId: id};

  const naverItems = [
    ...(blogRes.items || []).map((it) => filterNaverSearchItem(it, {source: 'blog'})),
    ...((webRes.ok ? webRes.items : []) || []).map((it) => filterNaverSearchItem(it, {source: 'webkr'})),
  ];

  const googleItems = [];
  for (const url of (Array.isArray(googleUrls) ? googleUrls : []).slice(0, MAX_GOOGLE_URLS)) {
    const analyzed = await fetchAndAnalyzeGoogleUrl(url, {fetchImpl});
    googleItems.push(analyzed);
  }

  const extracted = extractTopPostGaps({domain, naverItems, googleItems});
  const entry = {
    topicId: id,
    query: q,
    domain,
    collectedAt: kstIso(now),
    cacheDays: SEARCH_CACHE_DAYS,
    rawBodyStored: false,
    filterStats: extracted.filterStats,
    gaps: extracted.gaps,
    structureTakeaways: extracted.structureTakeaways,
    naverItems,
    googleItems,
  };

  store.updatedAt = entry.collectedAt;
  store.topics[id] = entry;
  const file = path.join(projectDir, GAPS_CACHE_REL_PATH);
  await mkdir(path.dirname(file), {recursive: true});
  await writeFile(file, JSON.stringify(store, null, 2) + '\n', 'utf8');

  return {ok: true, cached: false, entry, usage: webRes.usage || blogRes.usage};
}

const normKey = (s) => String(s || '').replace(/\s+/g, '').toLowerCase();

/**
 * 대기열(data/blog/tech-queue.json) 중 90일 캐시가 비었거나 오래된 주제만
 * 상위 글 빈틈 3개를 자동 수집한다(키 없음·월 상한 도달 시 안전 건너뜀).
 */
export async function collectMissingQueueTopPostGaps({
  projectDir = process.cwd(),
  domain = 'tech',
  limit = 7, // allow-literal: 기본 대기열 1회 최대 7건
  force = false,
  now = new Date(),
  env,
  fetchImpl = globalThis.fetch,
} = {}) {
  const queueFile = path.join(projectDir, 'data', 'blog', 'tech-queue.json');
  if (!existsSync(queueFile)) {
    return {ok: true, collected: [], cached: [], skipped: ['queue-missing'], blocked: false, errors: []};
  }
  let queue;
  try {
    queue = JSON.parse(await readFile(queueFile, 'utf8'));
  } catch (err) {
    return {ok: false, collected: [], cached: [], skipped: [], blocked: false, errors: [`tech-queue.json 읽기 실패: ${err.message}`]};
  }
  if (!Array.isArray(queue) || queue.length === 0) {
    return {ok: true, collected: [], cached: [], skipped: ['queue-empty'], blocked: false, errors: []};
  }

  const collected = [];
  const cached = [];
  const skipped = [];
  const errors = [];
  let blocked = false;

  for (const item of queue.slice(0, Math.max(0, Number(limit) || 0))) {
    const topicId = String(item?.topicId || '').trim();
    const query = String(item?.targetKeyword || item?.searchQuery || item?.title || '').trim();
    if (!topicId || !query) continue;
    const res = await collectTopPostGapsForTopic({
      projectDir,
      topicId,
      query,
      domain,
      force,
      now,
      env,
      fetchImpl,
    });
    if (res?.blocked) {
      blocked = true;
      skipped.push(`${topicId}: ${res.reason || 'blocked'}`);
      break;
    }
    if (res?.skipped) {
      skipped.push(`${topicId}: ${res.reason || 'skipped'}`);
      break;
    }
    if (!res?.ok) {
      errors.push(`${topicId}: ${res?.error || 'collect-failed'}`);
      continue;
    }
    if (res.cached) cached.push(topicId);
    else collected.push(topicId);
  }

  return {ok: errors.length === 0, collected, cached, skipped, blocked, errors};
}

/**
 * 글쓰기 프롬프트(write-tech-post.mjs)에 넣을 상위 글 빈틈 3개 참고 블록을 만든다.
 * 해당 주제의 캐시가 없으면 빈 문자열('')을 돌려준다.
 */
export async function formatTopPostGapsPromptSection({
  projectDir = process.cwd(),
  topicId,
  targetKeyword,
} = {}) {
  const store = await readGapsStore(projectDir);
  const topics = store.topics || {};
  let entry = topicId ? topics[topicId] : null;
  if (!entry && targetKeyword) {
    const want = normKey(targetKeyword);
    entry = Object.values(topics).find((t) => normKey(t?.query) === want) || null;
  }
  if (!entry || !Array.isArray(entry.gaps) || entry.gaps.length === 0) return '';

  const st = entry.filterStats || {};
  const lines = [
    `## 상위 글 2층 광고 거름망 & 빈틈 3개 참고 (${entry.query}, ${String(entry.collectedAt || '').slice(0, 10)} 조회)`,
    `- 거름망 결과: 총 ${st.total ?? 0}편 중 통과 ${st.passed ?? 0}편(순수 정보 ${st.pureInfo ?? 0} · 정보+제휴 ${st.infoAffiliate ?? 0}) / 껍데기 광고 제외 ${st.excludedAd ?? 0}편 (원문 저장 0)`,
    ...entry.gaps.map((g, i) => `- 빈틈 ${i + 1}: ${g}`),
    ...(entry.structureTakeaways || []).map((t) => `- 구성 참고: ${t}`),
    '- 주의: 상위 글의 문장·목차를 그대로 베끼지 않고, 위 빈틈 3개를 제조사·공식 기관 1:1 대조 출처로 보강한다.',
  ];
  return lines.join('\n');
}

// ---- CLI -------------------------------------------------------------------
const isMain = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const [, , cmd, ...args] = process.argv;
  const flag = (name) => args.includes(`--${name}`);
  const opt = (name, fallback = '') => {
    const found = args.find((a) => a.startsWith(`--${name}=`));
    return found ? found.slice(name.length + 3) : fallback;
  };

  if (cmd === 'collect') {
    const topicId = opt('topic');
    const query = opt('query');
    const domain = opt('domain', 'tech');
    const urlsRaw = opt('urls', '');
    const googleUrls = urlsRaw ? urlsRaw.split(',').map((s) => s.trim()).filter(Boolean) : [];
    const res = await collectTopPostGapsForTopic({
      topicId,
      query,
      domain,
      googleUrls,
      force: flag('force'),
    });
    console.log(JSON.stringify(res, null, 2));
    process.exitCode = res.ok ? 0 : 1;
  } else {
    console.log('사용법: node scripts/blog/top-posts-gaps.mjs collect --topic=<id> --query="<검색어>" [--domain=tech|english] [--urls="u1,u2"] [--force]');
    process.exitCode = 0;
  }
}
