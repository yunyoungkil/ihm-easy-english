// 쿠팡 블로그 초안·게시 HTML 자동 점검(Global Constraints 강제).
import {execFile} from 'node:child_process';
import {existsSync} from 'node:fs';
import {rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {promisify} from 'node:util';
import {findBannedTerms} from '../banned-terms.mjs';
import {collectRecentUsedDrawerIds, validateKnowledgeSelection} from '../design-drawer.mjs';
import {EXTERNAL_SLOP_SCRIPT} from '../production-gate.mjs';
import {validateHeroBrief} from './hero-image.mjs';
import {SEARCH_DESCRIPTION_MAX_BYTES, utf8Bytes} from './blogger-post-settings.mjs';
import {findKeywordCannibalization} from './blog-store.mjs';

const execFileAsync = promisify(execFile);

export const DISCLOSURE = '이 포스팅은 쿠팡 파트너스 활동의 일환으로, 이에 따른 일정액의 수수료를 제공받습니다.';

// 두 블로그 고정 대분류 라벨(2026-12-10: 1회용 라벨 난립·얇은 아카이브 방지, 글당 1~2개)
export const TECH_FIXED_LABELS = ['휴대폰·결제', '큰 가전 설치', '생활가전·주방', '생활 디지털'];
export const ENGLISH_FIXED_LABELS = ['영어 발음 원리', '영어 듣기 훈련', '기초 회화·표현'];
export const BLOG_LABEL_MIN = 1; // allow-literal: 글당 최소 라벨 수
export const BLOG_LABEL_MAX = 2; // allow-literal: 글당 최대 라벨 수
export const TITLE_HARD_MAX_CHARS = 45; // allow-literal: 구글 제목 잘림·강제 바꿔치기 상한(권장 25~34자, 47~56자 과다 차단)
export const DESCRIPTION_BOILERPLATE_RE = /(?:정리했습니다\.?$|이\s*글에서는)/;
export const HIGH_TICKET_APPLIANCE_RE = /(?:비스포크|세탁기|건조기|냉장고|식기세척기|에어컨|김치냉장고)/;
export const TRIVIAL_ACCESSORY_PRODUCT_RE = /(?:줄자|포스트잇|볼펜|노트|투명\s*케이스|휴대폰\s*케이스)/;

const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

export const EXPERIENCE_PATTERNS = [
  /써\s*보(?:니|면|고|았|었|겠|니까)|써\s*봤|써보니|써봤/,
  /사용해\s*보(?:니|면|고|았|었|겠|니까)|사용해\s*봤|사용해보니|사용해봤/,
  /직접\s*써(?!\s*보지\s*않)(?!\s*보진\s*않)/,
  /내돈내산/,
  /실사용/,
  /후기(?!형|버전|모델)/,
  /(?:제가|내가)\s*(?:직접\s*)?(?:써|사용해|구매해|사\s*보|만져|해\s*보)(?:니|봤|았|었)/,
];

export const RISKY_STEP_PATTERNS = [
  /(?:기기|제품|본체|뒷판|커버|케이스)\s*(?:을|를)?\s*분해|분해해|분해하/,
  /배터리\s*(?:을|를)?\s*교체/,
  /충전\s*(?:회로|단자|방식)?\s*개조/,
  /(?:전원|전기)\s*배선/,
  /배선\s*(?:을|를)?\s*(?:교체|연결|개조|수정)/,
  /펌웨어\s*강제/,
  /초기화\s*우회/,
  /보증(?:이)?\s*무효/,
];

export const RESET_PATTERNS = [
  /공장\s*초기화/,
  /(?:데이터|설정|전체|기기)\s*초기화/,
  /초기화를\s*(?:진행|실행|합|해)/,
];

const SERVICE_CENTER_RE = /서비스\s*센터/;
const BACKUP_RE = /백업/;
const COUPANG_URL_RE = /(?:^|\/\/|\.)coupang\.com(?:\/|$|\?)|(?:^|\/\/|\.)coupa\.ng(?:\/|$|\?)/i;
const COUPANG_ANY_RE = /(?:https?:\/\/)?(?:[\w-]+\.)?(?:coupang\.com|coupa\.ng)(?:\/|\?|\b)/i;

/** HTML 전체(a href 및 본문 텍스트 포함)에 쿠팡 제휴 주소가 1개라도 있는지 판정한다. */
export function hasCoupangUrl(html = '') {
  const src = String(html || '');
  for (const m of src.matchAll(/<a\b([^>]*)>/gi)) {
    const href = decodeEntities(readAttr(m[1], 'href'));
    if (COUPANG_URL_RE.test(href)) return true;
  }
  return COUPANG_ANY_RE.test(src);
}

/** 블로그 라벨이 고정 대분류(가전 4종·영어 3종)와 글당 1~2개 규칙을 지키는지 점검한다. */
export function checkBlogLabels(labels, {blog = 'tech'} = {}) {
  const problems = [];
  const allowed = blog === 'english' ? ENGLISH_FIXED_LABELS : TECH_FIXED_LABELS;
  const list = Array.isArray(labels) ? labels.map((l) => normalizeWs(l)).filter(Boolean) : [];
  if (list.length < BLOG_LABEL_MIN || list.length > BLOG_LABEL_MAX) {
    problems.push({
      id: 'label-count',
      text: `라벨은 고정 대분류 중 ${BLOG_LABEL_MIN}~${BLOG_LABEL_MAX}개만 선택해야 합니다(현재 ${list.length}개).`,
    });
  }
  const invalid = list.filter((l) => !allowed.includes(l));
  if (invalid.length > 0) {
    problems.push({
      id: 'label-invalid',
      text: `허용된 고정 대분류 밖의 1회용 라벨입니다: ${invalid.join(', ')} (허용: ${allowed.join(' / ')})`,
    });
  }
  return problems;
}

/** 검색 설명(메타)의 블로거 150바이트 한도·대가 문구 제외·판박이 어미 금지를 점검한다. */
export function checkMetaDescriptionQuality(rawDescription) {
  const problems = [];
  const description = normalizeWs(rawDescription);
  if (!description) {
    problems.push({id: 'no-description', text: '검색 설명(description)이 비어 있습니다.'});
  } else if (utf8Bytes(description) > SEARCH_DESCRIPTION_MAX_BYTES) {
    problems.push({
      id: 'description-too-long',
      text: `검색 설명이 ${utf8Bytes(description)}바이트입니다. 블로거 한도 ${SEARCH_DESCRIPTION_MAX_BYTES}바이트(한글 약 45자) 안으로 줄여야 합니다.`,
    });
  } else if (description.includes('파트너스 활동')) {
    problems.push({id: 'description-disclosure', text: '검색 설명에 대가 문구를 넣지 않습니다. 이 글이 푸는 문제와 첫 확인 순서를 씁니다.'});
  } else if (DESCRIPTION_BOILERPLATE_RE.test(description)) {
    problems.push({
      id: 'description-boilerplate',
      text: '검색 설명에 "~정리했습니다"·"이 글에서는" 판박이 표현을 쓰지 않고, 핵심 검색어와 구체 답·예외를 바로 씁니다.',
    });
  }
  return problems;
}

/** 제목 길이가 구글 잘림·바꿔치기 위험 상한(45자)을 넘는지 점검한다. */
export function checkTitleSeo(rawTitle) {
  const title = normalizeWs(rawTitle);
  const len = [...title].length;
  if (len > TITLE_HARD_MAX_CHARS) {
    return [{
      id: 'title-too-long',
      text: `제목이 ${len}자입니다. 구글 잘림·임의 바꿔치기를 막으려면 25~34자 선(최대 ${TITLE_HARD_MAX_CHARS}자)으로 압축해야 합니다.`,
    }];
  }
  return [];
}

/** 고가 대형 가전 글에 줄자·케이스 같은 엉뚱한 저가 소품이 붙는 미스매치를 차단한다. */
export function checkProductIntentFit({draft = {}, topic = null} = {}) {
  const query = normalizeWs(draft?.product?.query || '');
  if (!query) return [];
  const topicContext = `${draft?.title || ''} ${topic?.title || ''} ${topic?.targetKeyword || draft?.targetKeyword || ''}`;
  if (HIGH_TICKET_APPLIANCE_RE.test(topicContext) && TRIVIAL_ACCESSORY_PRODUCT_RE.test(query)) {
    return [{
      id: 'product-intent-mismatch',
      text: `대형 가전 주제("${normalizeWs(draft?.title || topic?.title)}")에 관련 없는 저가 소품("${query}")이 연결됐습니다. 설치 키트·전용 부품 등 핵심 해결 상품으로 바꾸거나 정보형(product: null)으로 전환하세요.`,
    }];
  }
  return [];
}

const normalizeWs = (s) => String(s || '').replace(/\s+/g, ' ').trim();

const normalizeQuotes = (s) =>
  String(s || '')
    .replace(/[\u201C\u201D\u201E\u201F\u2033\u2036]/g, '"')
    .replace(/[\u2018\u2019\u201A\u201B\u2032\u2035]/g, "'");

function decodeEntities(s) {
  return String(s || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&ldquo;|&rdquo;/gi, '"')
    .replace(/&lsquo;|&rsquo;/gi, "'")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)));
}

function htmlToText(html) {
  return normalizeWs(
    decodeEntities(
      String(html || '')
        .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' '),
    ),
  );
}

function htmlToMarkdownText(html) {
  return decodeEntities(
    String(html || '')
      .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
      .replace(/<\/(?:p|div|li|h[1-6]|blockquote|tr)>|<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/[ \t]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

async function defaultRunSlop({title = '', bodyHtml = ''} = {}) {
  if (!existsSync(EXTERNAL_SLOP_SCRIPT)) {
    return {missing: true};
  }
  const text = `${String(title || '').trim()}\n\n${htmlToMarkdownText(bodyHtml)}`.trim();
  const tmpFile = path.join(
    tmpdir(),
    `blog-slop-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.md`,
  );
  await writeFile(tmpFile, text, 'utf8');
  try {
    const {stdout} = await execFileAsync(
      'python',
      ['-X', 'utf8', EXTERNAL_SLOP_SCRIPT, tmpFile, '--genre', '줄글', '--json', '--strict'],
      {cwd: path.dirname(EXTERNAL_SLOP_SCRIPT), encoding: 'utf8', timeout: 20000}, // allow-literal: 외부 AI 티 검사기 제한 시간(ms)
    );
    let report = null;
    try { report = JSON.parse(stdout); } catch { /* ignore */ }
    return {ok: true, report};
  } catch (err) {
    let report = null;
    try { report = JSON.parse(err.stdout || ''); } catch { /* ignore */ }
    return {ok: false, report, reason: err.message};
  } finally {
    await rm(tmpFile, {force: true});
  }
}

function findEarliestResetIndex(text) {
  let best = -1;
  for (const re of RESET_PATTERNS) {
    const m = text.match(re);
    if (m && (best === -1 || m.index < best)) best = m.index;
  }
  return best;
}

function hasRiskyStepWithoutGuidance(draft, bodyHtml) {
  const steps = Array.isArray(draft?.steps) ? draft.steps : [];
  for (const step of steps) {
    const t = normalizeWs(step?.text);
    if (t && RISKY_STEP_PATTERNS.some((re) => re.test(t)) && !SERVICE_CENTER_RE.test(t)) {
      return `위험 단계에 서비스센터 안내가 빠졌습니다: ${t}`;
    }
  }
  const chunks = htmlToMarkdownText(bodyHtml).split(/[\n.!?]+/);
  for (const raw of chunks) {
    const chunk = normalizeWs(raw);
    if (chunk && RISKY_STEP_PATTERNS.some((re) => re.test(chunk)) && !SERVICE_CENTER_RE.test(chunk)) {
      return `본문의 위험 단계에 서비스센터 안내가 빠졌습니다: ${chunk}`;
    }
  }
  return null;
}

function hasResetWithoutBackup(draft, bodyText) {
  const idx = findEarliestResetIndex(bodyText);
  if (idx !== -1) {
    if (!BACKUP_RE.test(bodyText.slice(0, idx))) {
      return '초기화 단계 앞에 백업 안내가 없습니다.';
    }
    return null;
  }
  const steps = Array.isArray(draft?.steps) ? draft.steps : [];
  let seenBackup = false;
  for (const step of steps) {
    const t = normalizeWs(step?.text);
    const sIdx = findEarliestResetIndex(t);
    if (sIdx !== -1 && !seenBackup && !BACKUP_RE.test(t.slice(0, sIdx))) {
      return '초기화 단계 앞에 백업 안내가 없습니다.';
    }
    if (BACKUP_RE.test(t)) seenBackup = true;
  }
  return null;
}

/** 쿠팡 블로그 초안을 게시 전 규칙으로 점검한다. */
export async function checkTechPost(
  draft,
  {posts = [], topic = null, fetchImpl = globalThis.fetch, runSlop = defaultRunSlop} = {},
) {
  const problems = [];
  const title = normalizeWs(draft?.title);
  const bodyHtml = String(draft?.bodyHtml || '');
  const bodyText = htmlToText(bodyHtml);
  const note = normalizeWs(draft?.notUsedNote);
  const steps = Array.isArray(draft?.steps) ? draft.steps : [];
  const sources = Array.isArray(draft?.sources) ? draft.sources : [];

  if (draft?.topicId && (posts || []).some((p) => p?.topicId === draft.topicId)) {
    problems.push({id: 'duplicate-topic', text: `이미 쓴 주제입니다: ${draft.topicId}`});
  }

  const targetKw = normalizeWs(topic?.targetKeyword || draft?.targetKeyword || '');
  if (targetKw) {
    const cann = findKeywordCannibalization({targetKeyword: targetKw, topicId: draft?.topicId || topic?.topicId || '', existingPosts: posts});
    if (cann.conflict) {
      problems.push({id: 'keyword-cannibalization', text: cann.reason});
    }
  }

  if (!note || !bodyText.includes(note)) {
    problems.push({id: 'no-not-used-note', text: '직접 써 보지 않았다는 안내 문구가 없거나 본문에 빠졌습니다.'});
  }

  if (!sources.length) {
    problems.push({id: 'no-sources', text: '출처 목록(sources)이 비어 있습니다.'});
  }

  if (steps.some((s) => !normalizeWs(s?.source?.url) || !normalizeWs(s?.source?.quote))) {
    problems.push({id: 'step-without-source', text: '출처 주소나 원문 인용이 빠진 해결 단계가 있습니다.'});
  }

  if (steps.some((s) => !normalizeWs(s?.text) || !bodyText.includes(normalizeWs(s?.text)))) {
    problems.push({id: 'step-not-in-body', text: '본문에 들어 있지 않은 해결 단계가 있습니다.'});
  }

  // 쿠팡 상품은 본문이 말하는 종류와 맞아야 한다(2026-11-27: 본문 "유선", 붙은 상품 "무선 송신기" 사고).
  // 검색어만으로는 종류를 못 가르므로 상품명에 꼭 들어갈 낱말(mustHave)을 쓰게 한다.
  const product = draft?.product;
  if (product && normalizeWs(product.query)) {
    const mustHave = Array.isArray(product.mustHave) ? product.mustHave.filter((t) => normalizeWs(t)) : [];
    if (mustHave.length === 0) {
      problems.push({
        id: 'product-no-must-have',
        text: '쿠팡 상품 조건(product.mustHave)이 비어 있습니다. 본문이 말하는 물건 종류를 가르는 낱말을 적어야 엉뚱한 상품이 붙지 않습니다.',
      });
    }
  }

  const fullText = `${title}\n${bodyText}\n${note}`;
  // 필수 안내 문구(notUsedNote)는 "직접 써 보지 않았다"는 부정문이라 써 본 척 패턴에 걸린다. 안내 문구는 no-not-used-note가 따로 보므로 경험 검사에서는 뺀다.
  const bodyForExperience = note ? bodyText.split(note).join(' ') : bodyText;
  const experienceText = `${title}\n${bodyForExperience}`;
  const expMatch = EXPERIENCE_PATTERNS.map((re) => experienceText.match(re)).find(Boolean);
  if (expMatch) {
    problems.push({id: 'experience-claim', text: `써 본 척 표현이 포함됐습니다: ${expMatch[0]}`});
  }

  const banned = findBannedTerms(fullText);
  if (banned.length) {
    problems.push({
      id: 'banned-term',
      text: `금지어 포함: ${[...new Set(banned.map((h) => h.term))].join(', ')}`,
    });
  }

  const riskyMsg = hasRiskyStepWithoutGuidance(draft, bodyHtml);
  if (riskyMsg) {
    problems.push({id: 'risky-step', text: riskyMsg});
  }

  const resetMsg = hasResetWithoutBackup(draft, bodyText);
  if (resetMsg) {
    problems.push({id: 'reset-without-backup', text: resetMsg});
  }

  const urls = [
    ...new Set(
      [...sources.map((s) => s?.url), ...steps.map((s) => s?.source?.url)]
        .map((u) => String(u || '').trim())
        .filter(Boolean),
    ),
  ];
  const badUrls = [];
  const urlPageTexts = new Map();
  for (const url of urls) {
    try {
      const res = await fetchImpl(url, {method: 'GET', headers: {'User-Agent': BROWSER_USER_AGENT}});
      if (res?.status !== 200) { // allow-literal: HTTP 성공 코드
        badUrls.push(`${url} (${res?.status ?? 'no-status'})`);
      } else if (typeof res?.text === 'function') {
        try {
          const rawText = await res.text();
          urlPageTexts.set(url, normalizeQuotes(htmlToText(rawText)));
        } catch { /* ignore text extraction error */ }
      }
    } catch (err) {
      badUrls.push(`${url} (${err.message})`);
    }
  }
  if (badUrls.length) {
    problems.push({id: 'source-unreachable', text: `출처를 열지 못했습니다: ${badUrls.join(', ')}`});
  }

  // 출처 인용문 1:1 대조 검사 (2026-11-26 사용자 확정: 사람 확인 대신 프로그램 대조)
  const badQuotes = [];
  for (const step of steps) {
    const q = normalizeQuotes(normalizeWs(step?.source?.quote));
    const url = String(step?.source?.url || '').trim();
    if (q && url && urlPageTexts.has(url)) {
      const pageText = urlPageTexts.get(url);
      // 태그가 빈칸으로 바뀌어 "기기 가"처럼 벌어지므로 비교할 때만 모든 공백을 지운다.
      if (pageText && !pageText.replace(/\s+/g, '').includes(q.replace(/\s+/g, ''))) {
        badQuotes.push(`"${q}" in ${url}`);
      }
    }
  }
  if (badQuotes.length) {
    problems.push({id: 'source-quote-mismatch', text: `출처 페이지에서 인용문을 찾지 못했습니다: ${badQuotes.join('; ')}`});
  }

  // 모든 글은 대표 그림 설계도(heroImage)가 있어야 한다(설계 2026-11-25 D절). 가전 블로그 매체 경계(실물 현장 사진)도 확인한다.
  const heroCheck = validateHeroBrief(draft?.heroImage, {
    topic: {title: draft?.title, productHint: draft?.product?.query},
    blog: 'tech',
  });
  for (const p of heroCheck.problems) problems.push({id: `hero-${p.id}`, text: p.text});

  problems.push(...checkTitleSeo(title));
  problems.push(...checkBlogLabels(draft?.labels, {blog: 'tech'}));
  problems.push(...checkProductIntentFit({draft, topic}));

  // 검색 설명: 검색 결과·공유 미리보기에 대가 문구 대신 나갈 요약(2026-11-27). 블로거 한도는 UTF-8 150바이트.
  const description = normalizeWs(draft?.description);
  problems.push(...checkMetaDescriptionQuality(description));

  problems.push(...checkInternalLinks(bodyHtml, posts));

  // 검색 설명도 독자가 읽는 한국어라 AI 티 검사에 함께 넣는다.
  const slopBody = description ? `${bodyHtml}<p>${description}</p>` : bodyHtml;
  const slop = await runSlop({title: draft?.title || '', bodyHtml: slopBody});
  if (slop?.missing) {
    problems.push({id: 'slop-checker-missing', text: '외부 AI 티 검사기(slop-rewrite)를 찾지 못했습니다.'});
  } else if (!slop?.ok) {
    problems.push({id: 'slop', text: slop?.reason || '한국어 AI 티 검사(slop-rewrite)를 통과하지 못했습니다.'});
  }

  return {ok: problems.length === 0, problems};
}

// 같은 갈래 옛 글로 가는 본문 링크(2026-11-27 사용자 결정: 새 글에서만 옛 글로 잇는다).
// 구글 "Link best practices": 링크 글자는 그 글을 설명하고, "여기"·"클릭" 같은 말은 피한다. 개수 기준은 구글에 없어 읽기 흐름을 위해 2개로 둔다.
const OWN_BLOG_HOST = 'tech.d40m.com';
const INTERNAL_LINK_MAX = 2; // allow-literal: 본문 흐름을 끊지 않게 한 글에 같은 갈래 링크 최대 2개
const INTERNAL_ANCHOR_MIN_CHARS = 6; // allow-literal: 이보다 짧으면 글 내용을 말하지 못한다
const VAGUE_ANCHOR_RE = /^(여기|이곳|클릭|바로\s*가기|이\s*글|관련\s*글|이전\s*글|자세히(\s*보기)?|더\s*보기|링크)/;

function normalizeOwnUrl(href) {
  try {
    const u = new URL(href);
    if (u.hostname !== OWN_BLOG_HOST) return null;
    return `${OWN_BLOG_HOST}${u.pathname}`;
  } catch {
    return null;
  }
}

function checkInternalLinks(bodyHtml, posts) {
  const problems = [];
  const known = new Set((posts || []).map((p) => normalizeOwnUrl(p?.url)).filter(Boolean));
  const links = [];
  for (const m of String(bodyHtml).matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)) {
    const key = normalizeOwnUrl(decodeEntities(readAttr(m[1], 'href')));
    if (key) links.push({key, text: normalizeWs(htmlToText(m[2]))});
  }
  const unknown = links.filter((l) => !known.has(l.key));
  if (unknown.length) {
    problems.push({id: 'internal-link-unknown', text: `이미 올린 글 목록에 없는 블로그 주소로 링크했습니다: ${unknown.map((l) => l.key).join(', ')}`});
  }
  if (links.length > INTERNAL_LINK_MAX) {
    problems.push({id: 'internal-link-too-many', text: `다른 글 링크가 ${links.length}개입니다. 정말 이어지는 글 ${INTERNAL_LINK_MAX}개까지만 넣습니다.`});
  }
  const vague = links.filter((l) => l.text.length < INTERNAL_ANCHOR_MIN_CHARS || VAGUE_ANCHOR_RE.test(l.text));
  if (vague.length) {
    problems.push({id: 'internal-link-vague', text: `링크 글자가 그 글 내용을 말하지 않습니다: ${vague.map((l) => `"${l.text}"`).join(', ')}`});
  }
  return problems;
}

function readAttr(attrs, name) {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i');
  const m = String(attrs || '').match(re);
  return m ? (m[1] ?? m[2] ?? m[3] ?? '') : '';
}

const HERO_SRC_PREFIX = 'https://blogger.googleusercontent.com/';

/** 대표 그림 HTML 규칙(설계 D절). hero가 주어졌을 때만 부른다. */
function checkHeroImageHtml(src) {
  const problems = [];
  const img = src.match(/<img\b([^>]*)>/i);
  if (!img) {
    return [{id: 'hero-img-missing', text: '본문에 대표 그림(<img>)이 없습니다.'}];
  }
  const attrs = img[1];
  const imgSrc = decodeEntities(readAttr(attrs, 'src'));
  if (!imgSrc.startsWith(HERO_SRC_PREFIX)) {
    problems.push({id: 'hero-img-src', text: `대표 그림 주소가 ${HERO_SRC_PREFIX}로 시작하지 않습니다.`});
  }
  const missingAttrs = ['alt', 'width', 'height'].filter((name) => !normalizeWs(readAttr(attrs, name)));
  if (missingAttrs.length) {
    problems.push({id: 'hero-img-attrs', text: `대표 그림에 ${missingAttrs.join(', ')} 속성이 빠져 있습니다.`});
  }
  if (readAttr(attrs, 'loading').toLowerCase() === 'lazy') {
    problems.push({id: 'hero-img-lazy', text: '대표 그림에 loading="lazy"가 있습니다. 가장 큰 그림은 지연 로딩하지 않습니다.'});
  }
  if (readAttr(attrs, 'fetchpriority').toLowerCase() !== 'high') {
    problems.push({id: 'hero-img-priority', text: '대표 그림에 fetchpriority="high"가 없습니다.'});
  }
  if (/coupangcdn\.com/i.test(src)) {
    problems.push({id: 'hero-coupangcdn', text: '본문에 쿠팡 그림 주소(coupangcdn.com)가 있습니다.'});
  }
  return problems;
}

/**
 * 게시할 HTML 또는 라이브 HTML의 대가 문구·제휴 링크 속성·쿠팡 이미지 금지를 점검한다.
 * - 안전선 18 조건부 잠금(2026-12-10): HTML 전체에 쿠팡 주소(coupang.com·coupa.ng·link.coupang.com)가
 *   1개라도 있으면 첫 <p>에 대가 문구 원문과 모든 쿠팡 링크의 rel="sponsored"를 강제한다.
 *   쿠팡 주소가 진짜 0개인 순수 정보글·영어 글만 대가 문구 생략을 허용한다.
 * - `hero`가 주어지면 대표 그림 규칙도 본다(없으면 예전과 같다).
 */
export function checkRenderedHtml(html, {hero} = {}) {
  const problems = [];
  const src = String(html || '');
  const hasCoupang = hasCoupangUrl(src);

  if (hasCoupang) {
    const firstP = src.match(/<p\b[^>]*>([\s\S]*?)<\/p>/i);
    if (!firstP || htmlToText(firstP[1]) !== DISCLOSURE) {
      problems.push({id: 'disclosure-missing', text: '쿠팡 링크가 포함된 글의 첫 문단이 쿠팡 파트너스 대가 문구 원문과 다릅니다.'});
    }
  }

  let hasUnmarkedLink = false;
  for (const m of src.matchAll(/<a\b([^>]*)>/gi)) {
    const href = decodeEntities(readAttr(m[1], 'href'));
    if (!COUPANG_URL_RE.test(href)) continue;
    const relTokens = readAttr(m[1], 'rel').toLowerCase().split(/\s+/).filter(Boolean);
    if (!relTokens.includes('sponsored')) {
      hasUnmarkedLink = true;
      break;
    }
  }
  if (hasUnmarkedLink) {
    problems.push({id: 'link-not-sponsored', text: '쿠팡 링크에 rel="sponsored" 속성이 빠져 있습니다.'});
  }

  if (hero) {
    problems.push(...checkHeroImageHtml(src));
  } else if (/coupangcdn\.com/i.test(src)) {
    problems.push({id: 'hero-coupangcdn', text: '본문에 쿠팡 그림 주소(coupangcdn.com)가 있습니다.'});
  }

  return problems;
}

const AD_SLOT_RE = /<!--\s*manual-adsense-slot[^>]*-->|<div\b[^>]*class=["'][^"']*\b(?:en-adsense-slot|blog-adsense-slot)\b[^"']*["'][^>]*>[\s\S]*?<\/div>|<ins\b[^>]*class=["'][^"']*\badsbygoogle\b[^"']*["'][^>]*>[\s\S]*?<\/ins>/gi;
const INTERACTIVE_BLOCK_RE = /<section\b[^>]*class=["'][^"']*\b(?:en-video-wrap|en-study-room)\b[^"']*["'][^>]*>[\s\S]*?<\/section>|<details\b[\s\S]*?<\/details>/gi;

/**
 * 영어 블로그 수동 애드센스 자리의 안전 이격(안전선 21)을 점검한다.
 * - 영상(.en-video-wrap)·미니 과외방(.en-study-room)·접이식 퀴즈(<details>) 내부 배치 금지
 * - 영상·iframe·버튼·details와 본문 문단 없이 바로 인접 배치 금지
 * - 광고 요소에 display:none / visibility:hidden 숨김 처리 금지
 */
export function checkEnglishAdSlotSafety(html = '') {
  const problems = [];
  const src = String(html || '');

  // 1) 광고 숨김 위반(계정 보호)
  const hiddenAdRe = /<(?:ins|div)\b[^>]*class=["'][^"']*\b(?:adsbygoogle|en-adsense-slot|blog-adsense-slot)\b[^"']*["'][^>]*style=["'][^"']*(?:display\s*:\s*none|visibility\s*:\s*hidden)[^"']*["'][^>]*>/i;
  if (hiddenAdRe.test(src)) {
    problems.push({id: 'ad-hidden-violation', text: '애드센스 광고 슬롯에 display:none 또는 visibility:hidden 숨김 처리가 들어 있습니다(정책 위반).'});
  }

  // 2) 영상·과외방·퀴즈 블록 내부 삽입 금지
  for (const block of src.matchAll(INTERACTIVE_BLOCK_RE)) {
    if (AD_SLOT_RE.test(block[0])) {
      problems.push({id: 'ad-inside-interactive', text: '애드센스 광고 슬롯이 영상·미니 과외방·퀴즈(<details>) 영역 안에 들어 있습니다.'});
      break;
    }
    AD_SLOT_RE.lastIndex = 0;
  }
  AD_SLOT_RE.lastIndex = 0;

  // 3) 영상·iframe·버튼·details와 문단 분리 없이 바로 붙어 있는지 점검
  for (const m of src.matchAll(AD_SLOT_RE)) {
    const before = src.slice(Math.max(0, m.index - 220), m.index).trim();
    const after = src.slice(m.index + m[0].length, m.index + m[0].length + 220).trim();
    const nearBefore = /(?:<\/section>|<\/iframe>|<\/details>|<\/button>)\s*$/i.test(before)
      && /(?:en-video-wrap|en-study-room|iframe|details|button)/i.test(before);
    const nearAfter = /^(?:<section\b[^>]*class=["'][^"']*\b(?:en-video-wrap|en-study-room)\b|<iframe\b|<details\b|<button\b)/i.test(after);
    if (nearBefore || nearAfter) {
      problems.push({
        id: 'ad-near-video-or-button',
        text: '애드센스 광고 슬롯이 유튜브 영상·퀴즈·버튼과 본문 문단 분리 없이 바로 붙어 있습니다(실수 클릭 정책 위험).',
      });
      break;
    }
  }
  AD_SLOT_RE.lastIndex = 0;
  return problems;
}

/** 영어 블로그 초안을 고정 라벨·메타·금지어·그림 세계관·광고 이격·AI 티로 점검한다. */
export async function checkEnglishPost(
  draft,
  {runSlop = defaultRunSlop} = {},
) {
  const problems = [];
  const title = normalizeWs(draft?.title);
  const bodyHtml = String(draft?.bodyHtml || '');
  const bodyText = htmlToText(bodyHtml);
  const description = normalizeWs(draft?.description);

  problems.push(...checkTitleSeo(title));
  problems.push(...checkBlogLabels(draft?.labels, {blog: 'english'}));
  problems.push(...checkMetaDescriptionQuality(description));

  const banned = findBannedTerms(`${title}\n${bodyText}\n${description}`);
  if (banned.length) {
    problems.push({
      id: 'banned-term',
      text: `금지어 포함: ${[...new Set(banned.map((h) => h.term))].join(', ')}`,
    });
  }

  if (draft?.heroImage) {
    const heroCheck = validateHeroBrief(draft.heroImage, {topic: {title}, blog: 'english'});
    for (const p of heroCheck.problems) problems.push({id: `hero-${p.id}`, text: p.text});
  }

  problems.push(...checkEnglishAdSlotSafety(bodyHtml));
  problems.push(...checkRenderedHtml(bodyHtml));

  const slopBody = description ? `${bodyHtml}<p>${description}</p>` : bodyHtml;
  const slop = await runSlop({title, bodyHtml: slopBody});
  if (slop?.missing) {
    problems.push({id: 'slop-checker-missing', text: '외부 AI 티 검사기(slop-rewrite)를 찾지 못했습니다.'});
  } else if (!slop?.ok) {
    problems.push({id: 'slop', text: slop?.reason || '한국어 AI 티 검사(slop-rewrite)를 통과하지 못했습니다.'});
  }

  return {ok: problems.length === 0, problems};
}

/**
 * 본문 검사가 끝난 뒤 글에 붙는 짧은 독자용 문장 한 줄(이어 읽기 연결 문장)을 본문과 같은 기준으로 본다:
 * 써 본 척 표현·금지어·AI 티 71규칙. 기준은 checkTechPost·checkEnglishPost와 같고 입력만 한 줄이다
 * (2026-12-12 묶음 2 검수 지적 1: 연결 문장이 발행 전 글 검사를 하나도 거치지 않았다). 돌려주는 값: 문제 목록 [{id, text}].
 */
export async function checkReaderLine(line, {runSlop = defaultRunSlop} = {}) {
  const text = normalizeWs(line);
  const problems = [];
  const expMatch = EXPERIENCE_PATTERNS.map((re) => text.match(re)).find(Boolean);
  if (expMatch) problems.push({id: 'experience-claim', text: `써 본 척 표현이 포함됐습니다: ${expMatch[0]}`});
  const banned = findBannedTerms(text);
  if (banned.length) {
    problems.push({id: 'banned-term', text: `금지어 포함: ${[...new Set(banned.map((h) => h.term))].join(', ')}`});
  }
  const safe = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const slop = await runSlop({title: '', bodyHtml: `<p>${safe}</p>`});
  if (slop?.missing) {
    problems.push({id: 'slop-checker-missing', text: '외부 AI 티 검사기(slop-rewrite)를 찾지 못했습니다.'});
  } else if (!slop?.ok) {
    // 한 줄 검사라 걸린 규칙을 바로 적는다(명령 실패 글만 남으면 왜 빠졌는지 모른다)
    const hits = (slop?.report?.findings || []).map((f) => `${f.rule} ${f.detail || ''}`.trim());
    problems.push({id: 'slop', text: hits.length ? `AI 티: ${hits.join(' / ')}` : (slop?.reason || '한국어 AI 티 검사(slop-rewrite)를 통과하지 못했습니다.')});
  }
  return problems;
}

/**
 * 블로그 글쓰기 직전 0.1초 기계식 자동 방화벽:
 * - 본문 복붙/HTML 덩어리/300자 초과 초안 차단
 * - 공식 출처(sourceHints) 누락 차단
 * - 기존 발행 슬러그/주제 중복 차단
 */
export function runBlogPreWriteFirewall({ html = '', topic = '', keyword = '', sourceHints = [], existingSlugsOrTopics = [] } = {}) {
  const norm = (s) => String(s || '').trim().replace(/\s+/g, ' ');
  const errors = [];
  const warnings = [];
  const body = String(html || '').trim();

  if (body.length > 300 || /<(article|section|div|p|h[1-6]|script|style)\b/i.test(body)) {
    errors.push('외부 본문 복붙·HTML 덩어리·300자 초과 텍스트는 반입할 수 없습니다(수치·스펙·공식 출처만 허용).');
  }

  const hints = Array.isArray(sourceHints) ? sourceHints.filter((h) => norm(h).length > 0) : [];
  if (hints.length === 0) {
    errors.push('공식 출처(sourceHints)가 1개 이상 필요합니다.');
  }

  const cleanTopic = norm(topic).toLowerCase();
  const cleanKw = norm(keyword).toLowerCase();
  if (!cleanTopic && !cleanKw) {
    errors.push('블로그 주제(topic) 또는 키워드(keyword)가 비어 있습니다.');
  }

  const existing = (Array.isArray(existingSlugsOrTopics) ? existingSlugsOrTopics : [])
    .map((s) => norm(s).toLowerCase())
    .filter(Boolean);

  if (cleanTopic && existing.includes(cleanTopic)) {
    errors.push(`이미 발행/등록된 주제와 중복됩니다: "${topic}"`);
  }
  if (cleanKw && existing.includes(cleanKw)) {
    warnings.push(`기존 목록과 겹치는 키워드입니다: "${keyword}"`);
  }

  return { ok: errors.length === 0, errors, warnings };
}

/**
 * 블로그(B2·E2) 초안의 지식서랍 참조 사전 차단(4-2):
 * 단계 불일치 · 보류(hold) · 직전 3편 중복 · 적용 이유 누락을 막고 knowledgeNoneReason(해당 없음+이유)을 허용한다.
 */
export function checkBlogKnowledgeRefs(
  draft = {},
  {drawer = null, stage = 'B2', posts = [], recentUsedIds = null, requireIfDrawerHasCards = false} = {},
) {
  if (!drawer || !Array.isArray(drawer.items)) return {ok: true, problems: []};
  const refs = [
    ...(Array.isArray(draft?.knowledgeCardRefs) ? draft.knowledgeCardRefs : []),
    ...(Array.isArray(draft?.drawerRefs) ? draft.drawerRefs : []),
  ];
  const noneReason = String(draft?.knowledgeNoneReason || draft?.drawerNoneReason || '').trim();
  if (!refs.length && !noneReason && !requireIfDrawerHasCards) return {ok: true, problems: []};
  const usedIds = recentUsedIds instanceof Set ? recentUsedIds : collectRecentUsedDrawerIds(posts).ids;
  return validateKnowledgeSelection(drawer, {
    stage,
    refs,
    noneReason,
    recentUsedIds: usedIds,
    requireReason: true,
  });
}
