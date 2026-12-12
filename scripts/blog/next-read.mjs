// 블로그 글 안 "이어서 읽을 글" 연결 블록(본문 속 연결 문장 + 글 끝 목록) 장치.
// 설계: knowledge/handoff/route-slips/2026-12-12-rev-2-next-read-cta.md (묶음 2)
// 문장은 코드가 틀로 찍지 않는다. 글 쓰는 AI가 초안 JSON 칸 `nextRead: [{topicId, line}]`에 쓰고,
// 이 파일은 후보 고르기·종류 고르기·검사·그리기·넣기·기록만 한다. 문장이 없거나 검사에 걸리면 글 끝 목록만 넣는다.
// CLI: node scripts/blog/next-read.mjs plan|render|apply --blog=tech|english --topic=<id> [--lines=<json 파일>] [--confirm]
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

import {checkReaderLine} from './check-post.mjs';
import {renderPostHtml} from './publish-post.mjs';
import {checkAdSlotSafety, injectAdSlots, listAdSlotLetters, loadAdUnits, readingZone, removeAdSlots} from './ad-slots.mjs';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(MODULE_DIR, '..', '..');
const BLOGGER_API_BASE = 'https://www.googleapis.com/blogger/v3';

export const NEXT_READ_VARIANTS = ['curious', 'next-problem', 'summary'];
export const NEXT_READ_MAX_CANDIDATES = 3; // allow-literal: 길 안내 ① 글 끝 목록 최대 3개
export const NEXT_READ_INLINE_MAX = 2; // allow-literal: 길 안내 ① 본문 속 문장 최대 2개
export const NEXT_READ_END_MIN = 2; // allow-literal: 길 안내 ① 글 끝 목록 최소 2개
export const NEXT_READ_END_HEADING = '이어서 읽을 글';
export const NEXT_READ_INLINE_CLASS = 'next-read-inline'; // 묶음 1(광고 자리)이 이 이름으로 광고를 떼므로 바꾸지 않는다
export const NEXT_READ_END_CLASS = 'next-read'; // 위와 같다

const VARIANT_HELP = {
  curious: '궁금증형: 다음 글이 풀어 주는 질문을 던지는 한 문장',
  'next-problem': '이어지는 문제형: 이 글 다음에 흔히 막히는 일을 짚는 한 문장',
  summary: '한 줄 요약형: 다음 글의 핵심을 한 줄로 알려 주는 한 문장',
};

// 정책 안전선(애드센스 = 유튜브와 같은 계정): 연결 블록 안에 광고 언급·쪼개기 표현 금지
const AD_WORD_RE = /광고|애드센스|adsense|\bads?\b/i;
const PAGE_SPLIT_RE = /다음\s*페이지|\d+\s*페이지|\(\s*계속\s*\)|계속됩니다|\bnext\s+page\b|\bpage\s*\d+\b/i;
const MARKER_RE = /^nr-(curious|next-problem|summary)-(in|end)$/;

const INLINE_STYLE = 'font-size:16px;line-height:1.7;margin:24px 0;padding:12px 14px;background:#f5f5f5;border-radius:6px;';
const END_STYLE = 'margin:36px 0 16px;padding-top:16px;border-top:1px solid #dddddd;';
// 머리글은 <h2>가 아니라 제목 역할 div다: 가전 테마가 본문 <h2>마다 번호 배지(01·02…)를 붙여 "07 이어서 읽을 글"처럼 본문 단계로 보였다(12/12 400px 사진)
// <p>는 두 테마가 글자 크기를 !important로 덮어 머리글 크기를 못 준다. 테마 파일은 블로거 화면에서 손으로 올려야 해서 바꾸지 않는다.
const END_TITLE_STYLE = 'font-size:19px;font-weight:700;line-height:1.4;margin:0 0 4px;';
const END_LIST_STYLE = 'margin:12px 0 0;padding-left:20px;';
const END_ITEM_STYLE = 'font-size:16px;line-height:1.6;margin:0 0 14px;padding:6px 0;'; // 테마가 li 아래 간격을 !important로 줄여도 padding은 안 건드려 링크 사이가 12px 이상 벌어진다

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function decodeEntities(text) {
  return String(text ?? '')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function stripTags(html) {
  return decodeEntities(String(html ?? '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function readAttr(attrs, name) {
  const m = String(attrs || '').match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'));
  return m ? (m[1] ?? m[2] ?? '') : '';
}

function hasClass(attrs, name) {
  return readAttr(attrs, 'class').split(/\s+/).includes(name);
}

/** 주소를 비교용으로 맞춘다: 주소 칸(호스트)+경로, 조각·물음표·끝 슬래시·http/https 차이는 무시. 풀 수 없으면 null. */
function normUrl(raw) {
  try {
    const u = new URL(decodeEntities(raw));
    return `${u.host.toLowerCase()}${u.pathname.replace(/\/+$/, '')}`;
  } catch {
    return null;
  }
}

function stripHash(raw) {
  return String(raw || '').replace(/#.*$/, '');
}

// ---------------------------------------------------------------- 블로그 주소 · 공개 판정

/** data/blog/blogs.json에서 그 블로그의 주소 칸(호스트)을 읽는다. 못 읽으면 던진다(짐작한 주소를 쓰지 않는다). */
export function readBlogHost(blog, projectDir = PROJECT_DIR) {
  const cfg = JSON.parse(readFileSync(path.join(projectDir, 'data', 'blog', 'blogs.json'), 'utf8'));
  const url = cfg?.[blog]?.url;
  if (!url) throw new Error(`data/blog/blogs.json에서 ${blog} 블로그 주소를 찾지 못했습니다.`);
  return new URL(url).host.toLowerCase();
}

/**
 * 독자가 지금 열 수 있는 글인지(주소가 있고, 예약이면 공개 시각이 지났다).
 * 가전은 write-tech-post.mjs의 isPostLive와 같은 판정이다(그 파일이 이 파일을 불러와서 서로 불러오는 고리를 피하려고 따로 적었고,
 * 시험이 두 판정이 같은지 맞춰 본다). 영어는 status가 live이거나, scheduled인데 scheduledAt이 지난 글.
 */
export function isPublicPost(post, now = new Date()) {
  if (!post?.url || typeof post.url !== 'string') return false;
  const status = post.status;
  if (status !== undefined && status !== 'live' && status !== 'scheduled') return false;
  if (!post.scheduledAt) return status !== 'scheduled';
  const ms = Date.parse(post.scheduledAt);
  if (Number.isNaN(ms)) return status !== 'scheduled';
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  return ms <= nowMs;
}

function postTimeMs(post) {
  const ms = Date.parse(post?.scheduledAt || post?.date || '');
  return Number.isNaN(ms) ? 0 : ms;
}

/**
 * 이어 읽기 후보: 같은 블로그에 이미 공개된 다른 글 최대 3개. 같은 cluster 먼저, 나머지는 공개일 최근순.
 * cluster를 따로 안 주면 posts 안 그 글 기록의 cluster를 쓴다(없으면 모두 최근순).
 */
export function pickNextReadCandidates({blog, topicId, posts = [], now = new Date(), max = NEXT_READ_MAX_CANDIDATES, cluster, blogHost} = {}) {
  const host = (blogHost || readBlogHost(blog)).toLowerCase();
  const list = Array.isArray(posts) ? posts : [];
  const own = list.find((p) => p?.topicId === topicId) || null;
  const ownCluster = cluster ?? own?.cluster ?? null;
  const ownUrlKey = own?.url ? normUrl(own.url) : null; // 주소가 같은 다른 기록도 자기 자신으로 본다
  const seen = new Set();
  const pool = [];
  list.forEach((p, index) => {
    if (!p || p.topicId === topicId || seen.has(p.topicId)) return;
    if (!isPublicPost(p, now)) return;
    let urlHost = '';
    try { urlHost = new URL(p.url).host.toLowerCase(); } catch { return; }
    if (urlHost !== host) return;
    if (ownUrlKey && normUrl(p.url) === ownUrlKey) return;
    seen.add(p.topicId);
    pool.push({post: p, index});
  });
  pool.sort((a, b) => {
    const sa = ownCluster && a.post.cluster === ownCluster ? 1 : 0;
    const sb = ownCluster && b.post.cluster === ownCluster ? 1 : 0;
    if (sa !== sb) return sb - sa;
    const dt = postTimeMs(b.post) - postTimeMs(a.post);
    return dt !== 0 ? dt : b.index - a.index;
  });
  return pool.slice(0, max).map(({post}) => ({
    topicId: post.topicId,
    title: String(post.title || ''),
    url: stripHash(post.url),
    description: String(post.description || ''),
    cluster: post.cluster ?? null,
  }));
}

/** 같은 topicId는 늘 같은 종류, 많은 글에서는 3종류가 고르게 나오게 해시로 고른다. */
export function pickVariant(topicId) {
  const digest = createHash('sha1').update(String(topicId ?? '')).digest();
  return NEXT_READ_VARIANTS[digest.readUInt32BE(0) % NEXT_READ_VARIANTS.length];
}

// ---------------------------------------------------------------- 글 쓰는 AI에게 줄 지시

export function buildNextReadPromptSection({candidates = [], variant} = {}) {
  const lines = [
    '## 이어 읽기 문장 (선택 칸 `nextRead`)',
    `- 이번 글에 달 연결 문장 종류: \`${variant}\` — ${VARIANT_HELP[variant] || ''}`,
    '- 이어 읽기 후보 (같은 블로그에 이미 공개된 글만):',
    ...candidates.map((c) => `  - [${c.topicId}] ${c.title} | ${c.url}${c.description ? ` | ${c.description}` : ''}`),
    '- 출력 규칙:',
    '  - 초안 JSON에 `nextRead` 칸을 더해 `[{"topicId": "후보의 topicId", "line": "연결 문장 한 문장"}]`을 1~2개 쓴다. 후보 밖 글은 쓰지 않는다.',
    '  - `line`은 위 종류에 맞춰 이 글을 읽은 사람이 그 후보 글로 넘어가고 싶어지게 직접 쓴다. 문장 뒤에 그 글 제목 링크가 바로 붙으니, 링크·주소·글 제목은 쓰지 말고 문장만 쓴다.',
    '  - "광고"라는 말, 광고를 보거나 누르라는 말, 한 글을 여러 페이지로 쪼개는 표현(다음 페이지·2페이지·(계속)·계속됩니다 등)은 쓰지 않는다.',
    '  - 억지스러우면 `nextRead`를 비워 둔다(그러면 글 끝 목록만 들어간다).',
  ];
  return lines.join('\n');
}

// ---------------------------------------------------------------- 그리기

export function renderNextRead({inline = [], end = [], variant} = {}) {
  const inlineHtml = inline
    .map((it) => `<p class="${NEXT_READ_INLINE_CLASS}" style="${INLINE_STYLE}">${escapeHtml(it.line)} <a href="${escapeHtml(`${stripHash(it.url)}#nr-${variant}-in`)}">${escapeHtml(it.title)}</a></p>`)
    .join('\n');
  const items = end
    .map((it) => `<li style="${END_ITEM_STYLE}"><a href="${escapeHtml(`${stripHash(it.url)}#nr-${variant}-end`)}">${escapeHtml(it.title)}</a></li>`)
    .join('');
  const endHtml = end.length
    ? `<section class="${NEXT_READ_END_CLASS}" style="${END_STYLE}"><div class="next-read-title" role="heading" aria-level="2" style="${END_TITLE_STYLE}">${NEXT_READ_END_HEADING}</div><ul style="${END_LIST_STYLE}">${items}</ul></section>`
    : '';
  return {inlineHtml, endHtml};
}

// ---------------------------------------------------------------- 넣기

/** 짝이 맞는 닫는 태그까지 한 덩어리 범위를 찾는다(같은 이름 태그 중첩 계산). */
function findBlockRanges(html, openRe, tag) {
  const ranges = [];
  const tagRe = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
  for (const open of html.matchAll(openRe)) {
    const start = open.index;
    tagRe.lastIndex = start + open[0].length;
    let depth = 1;
    let end = html.length;
    for (let m = tagRe.exec(html); m; m = tagRe.exec(html)) {
      depth += m[1] ? -1 : 1;
      if (depth === 0) { end = m.index + m[0].length; break; }
    }
    ranges.push({start, end});
  }
  return ranges;
}

const PROTECTED_SECTION_OPEN_RE = /<section\b[^>]*class\s*=\s*(?:"[^"]*\b(?:en-video-wrap|en-study-room|blog-product)\b[^"]*"|'[^']*\b(?:en-video-wrap|en-study-room|blog-product)\b[^']*')[^>]*>/gi;
const DETAILS_OPEN_RE = /<details\b[^>]*>/gi;
const SOURCES_OPEN_RE = /<section\b[^>]*class\s*=\s*(?:"[^"]*\bblog-sources\b[^"]*"|'[^']*\bblog-sources\b[^']*')[^>]*>/gi;

/** 영상·미니 과외방·쿠팡 상품 상자·접이식 안은 연결 블록을 넣지 않는 자리다. */
function protectedRanges(html) {
  return [
    ...findBlockRanges(html, PROTECTED_SECTION_OPEN_RE, 'section'),
    ...findBlockRanges(html, DETAILS_OPEN_RE, 'details'),
  ];
}

/** 기존 연결 블록(본문 속 문장·글 끝 목록)을 지운다. 넣을 때 붙인 줄바꿈까지 같이 지워 넣기·지우기가 되돌려진다. */
export function removeNextRead(html) {
  return String(html ?? '')
    .replace(/<p\b[^>]*class\s*=\s*(?:"[^"]*\bnext-read-inline\b[^"]*"|'[^']*\bnext-read-inline\b[^']*')[^>]*>[\s\S]*?<\/p>\n?/gi, '')
    .replace(/\n?<section\b[^>]*class\s*=\s*(?:"(?:[^"]*\s)?next-read(?:\s[^"]*)?"|'(?:[^']*\s)?next-read(?:\s[^']*)?')[^>]*>[\s\S]*?<\/section>/gi, '');
}

/** 보호 자리(영상·과외방·상품 상자·접이식) 밖의 <h2> 시작 위치들. */
function openH2s(html) {
  const guarded = protectedRanges(html);
  return [...html.matchAll(/<h2\b[^>]*>/gi)].filter((m) => !guarded.some((r) => m.index >= r.start && m.index < r.end));
}

/**
 * 연결 블록을 넣는다. 본문 속 문장은 첫 <h2> 묶음이 끝난 뒤 두 번째 <h2> 바로 앞(보호 자리 밖의 <h2>만 센다, 두 번째가 없으면 안 넣음),
 * 글 끝 목록은 `참고 자료`(blog-sources) 바로 앞, 없으면 맨 끝. 먼저 기존 블록을 지워서 두 번 넣어도 하나씩만 남는다.
 * inlineAt: 본문 속 문장을 넣을 <h2> 번호(0부터, 기본 1 = 두 번째). 광고 자리와 겹칠 때 placeNextReadWithAds가 뒤로 민다(12/13).
 */
export function injectNextRead(bodyHtml, {inlineHtml = '', endHtml = '', inlineAt = 1} = {}) {
  let html = removeNextRead(bodyHtml);
  if (inlineHtml) {
    const h2s = openH2s(html);
    const k = Number.isInteger(inlineAt) && inlineAt >= 1 ? inlineAt : 1;
    if (h2s.length > k) {
      const at = h2s[k].index;
      html = `${html.slice(0, at)}${inlineHtml}\n${html.slice(at)}`;
    }
  }
  if (endHtml) {
    const guarded = protectedRanges(html);
    const sources = [...html.matchAll(/<section\b[^>]*class\s*=\s*(?:"[^"]*\bblog-sources\b[^"]*"|'[^']*\bblog-sources\b[^']*')[^>]*>/gi)]
      .find((m) => !guarded.some((r) => m.index >= r.start && m.index < r.end));
    html = sources
      ? `${html.slice(0, sources.index)}${endHtml}\n${html.slice(sources.index)}`
      : `${html}\n${endHtml}`;
  }
  return html;
}

// ---------------------------------------------------------------- 검사

/** 연결 문장 한 줄 자체의 문제(광고 언급·쪼개기 표현·링크·태그). 없으면 null. */
export function findLineProblem(line) {
  const text = String(line ?? '').trim();
  if (!text) return '문장이 비어 있습니다.';
  if (/[<>]|https?:|www\./i.test(text)) return '문장에 링크·주소·태그를 쓰면 안 됩니다.';
  if (AD_WORD_RE.test(text)) return "문장에 '광고' 관련 말이 있습니다.";
  if (PAGE_SPLIT_RE.test(text)) return '글을 여러 페이지로 쪼개는 표현이 있습니다.';
  return null;
}

function collectBlocks(html) {
  const src = String(html ?? '');
  const inline = [...src.matchAll(/<p\b([^>]*)>([\s\S]*?)<\/p>/gi)]
    .filter((m) => hasClass(m[1], NEXT_READ_INLINE_CLASS))
    .map((m) => ({kind: 'inline', inner: m[2]}));
  const end = [...src.matchAll(/<section\b([^>]*)>([\s\S]*?)<\/section>/gi)]
    .filter((m) => hasClass(m[1], NEXT_READ_END_CLASS))
    .map((m) => ({kind: 'end', inner: m[2]}));
  return {inline, end};
}

/**
 * 연결 블록의 정책·모양 문제를 모아 돌려준다 [{id, text}]. 없으면 [].
 * blogHost: 이 블로그 주소 칸(호스트), liveUrls: 지금 공개된 글 주소(비면 공개 여부 검사는 건너뜀), selfUrl: 이 글 주소.
 */
export function checkNextReadSafety(html, {blogHost, liveUrls = [], selfUrl = ''} = {}) {
  const problems = [];
  const {inline, end} = collectBlocks(html);
  const liveSet = new Set((liveUrls || []).map(normUrl).filter(Boolean));
  const selfKey = selfUrl ? normUrl(selfUrl) : null;
  const host = String(blogHost || '').toLowerCase();
  const variants = new Set();

  if (inline.length > NEXT_READ_INLINE_MAX) {
    problems.push({id: 'next-read-inline-count', text: `본문 속 연결 문장이 ${inline.length}개입니다(최대 ${NEXT_READ_INLINE_MAX}개).`});
  }
  if (end.length > 1) {
    problems.push({id: 'next-read-end-duplicate', text: `글 끝 목록이 ${end.length}개입니다(1개만).`});
  }

  for (const block of [...inline, ...end]) {
    const text = stripTags(block.inner);
    if (AD_WORD_RE.test(text)) {
      problems.push({id: 'next-read-ad-word', text: `연결 블록에 '광고' 관련 말이 있습니다: ${text.slice(0, 40)}`});
    }
    if (PAGE_SPLIT_RE.test(text)) {
      problems.push({id: 'next-read-page-split', text: `연결 블록에 글을 여러 페이지로 쪼개는 표현이 있습니다: ${text.slice(0, 40)}`});
    }
    const links = [...block.inner.matchAll(/<a\b([^>]*)>/gi)];
    if (block.kind === 'end' && (links.length < NEXT_READ_END_MIN || links.length > NEXT_READ_MAX_CANDIDATES)) {
      problems.push({id: 'next-read-end-count', text: `글 끝 목록 링크가 ${links.length}개입니다(${NEXT_READ_END_MIN}~${NEXT_READ_MAX_CANDIDATES}개).`});
    }
    for (const a of links) {
      const raw = decodeEntities(readAttr(a[1], 'href'));
      let parsed = null;
      try { parsed = new URL(raw); } catch { parsed = null; }
      if (!parsed || !/^https?:$/.test(parsed.protocol)) {
        problems.push({id: 'next-read-outside-link', text: `바깥·잘못된 주소입니다: ${raw.slice(0, 60)}`});
        continue;
      }
      if (parsed.host.toLowerCase() !== host) {
        const otherBlog = /(^|\.)d40m\.com$/i.test(parsed.host);
        problems.push({
          id: otherBlog ? 'next-read-other-blog-link' : 'next-read-outside-link',
          text: `${otherBlog ? '다른 블로그' : '바깥'} 주소입니다: ${raw.slice(0, 60)}`,
        });
        continue;
      }
      const key = normUrl(raw);
      if (selfKey && key === selfKey) {
        problems.push({id: 'next-read-self-link', text: `자기 자신으로 가는 링크입니다: ${raw.slice(0, 60)}`});
      }
      if (liveSet.size > 0 && !liveSet.has(key)) {
        problems.push({id: 'next-read-not-live', text: `공개된 글이 아닌 주소입니다: ${raw.slice(0, 60)}`});
      }
      const marker = MARKER_RE.exec(parsed.hash.replace(/^#/, ''));
      if (!marker || marker[2] !== (block.kind === 'inline' ? 'in' : 'end')) {
        problems.push({id: 'next-read-marker', text: `넘어간 기록 표시가 틀립니다(#nr-<종류>-${block.kind === 'inline' ? 'in' : 'end'} 모양이어야 함): ${raw.slice(0, 80)}`});
      } else {
        variants.add(marker[1]);
      }
    }
  }
  if (variants.size > 1) {
    problems.push({id: 'next-read-variant-mixed', text: `연결 문장 종류가 한 글 안에서 섞였습니다: ${[...variants].join(', ')}`});
  }
  return problems;
}

/**
 * 본문 속 연결 문장을 본문과 같은 글 검사(써 본 척·금지어·AI 티 71규칙, check-post `checkReaderLine`)에 한 줄씩 돌려
 * 걸린 문장만 뺀다. 발행은 막지 않는다(길 안내 ① 11줄). 2026-12-12 묶음 2 검수 지적 1.
 * 기본 검사(findLineProblem)에 걸리는 문장은 그대로 넘겨 buildNextReadBlocks가 이유를 남기게 한다.
 * 돌려주는 값: {lines: 통과한 문장, skipped: [이유]}
 */
export async function screenNextReadLines(draftLines, {checkLine = checkReaderLine} = {}) {
  if (!Array.isArray(draftLines) || !draftLines.length) return {lines: draftLines, skipped: []};
  const lines = [];
  const skipped = [];
  for (const item of draftLines) {
    if (findLineProblem(item?.line)) { lines.push(item); continue; }
    let problems;
    try {
      problems = await checkLine(String(item.line));
    } catch (err) {
      problems = [{id: 'line-check-error', text: `글 검사 실패: ${err.message}`}];
    }
    if (problems?.length) skipped.push(`본문 속 문장 버림(${item?.topicId ?? '없음'}): ${problems.map((p) => p.text).join(' / ')}`);
    else lines.push(item);
  }
  return {lines, skipped};
}

/** 글 검사를 거친 뒤 블록을 만든다: screenNextReadLines → buildNextReadBlocks, 버린 이유는 합친다. */
export async function buildCheckedNextReadBlocks({draftLines, checkLine, ...rest} = {}) {
  if (!rest.candidates?.length) return buildNextReadBlocks({draftLines, ...rest}); // 넣을 곳이 없으면 검사할 필요도 없다
  const screened = await screenNextReadLines(draftLines, checkLine ? {checkLine} : {});
  const built = buildNextReadBlocks({draftLines: screened.lines, ...rest});
  return {...built, skipped: [...screened.skipped, ...built.skipped]};
}

/**
 * 후보와 초안의 `nextRead` 문장으로 넣을 블록을 만든다.
 * 문장이 없거나 검사에 걸리면 본문 속 문장은 빼고 글 끝 목록(후보 2개 이상일 때)만 넣는다. 발행은 막지 않는다.
 * 돌려주는 값: {variant, inlineHtml, endHtml, inline: [topicId], end: [topicId], skipped: [이유]}
 */
export function buildNextReadBlocks({draftLines, candidates = [], variant, blogHost, selfUrl = ''} = {}) {
  const empty = {variant, inlineHtml: '', endHtml: '', inline: [], end: [], skipped: []};
  if (!candidates.length) return empty;
  const skipped = [];
  const byId = new Map(candidates.map((c) => [c.topicId, c]));
  const picked = [];
  if (Array.isArray(draftLines)) {
    for (const item of draftLines) {
      const cand = byId.get(item?.topicId);
      if (!cand) { skipped.push(`본문 속 문장 버림: 후보에 없는 글(${item?.topicId ?? '없음'})`); continue; }
      if (picked.some((p) => p.topicId === cand.topicId)) continue;
      const problem = findLineProblem(item?.line);
      if (problem) { skipped.push(`본문 속 문장 버림(${cand.topicId}): ${problem}`); continue; }
      if (picked.length >= NEXT_READ_INLINE_MAX) { skipped.push(`본문 속 문장 버림(${cand.topicId}): 최대 ${NEXT_READ_INLINE_MAX}개 초과`); continue; }
      picked.push({topicId: cand.topicId, url: cand.url, title: cand.title, line: String(item.line).trim()});
    }
  }
  const endItems = candidates.length >= NEXT_READ_END_MIN ? candidates.slice(0, NEXT_READ_MAX_CANDIDATES) : [];
  const liveUrls = candidates.map((c) => c.url);
  const attempt = (inlineItems, endList) => {
    const {inlineHtml, endHtml} = renderNextRead({inline: inlineItems, end: endList, variant});
    return {inlineHtml, endHtml, problems: checkNextReadSafety(`${inlineHtml}\n${endHtml}`, {blogHost, liveUrls, selfUrl})};
  };
  let result = attempt(picked, endItems);
  let inlineItems = picked;
  let endList = endItems;
  if (result.problems.length && inlineItems.length) {
    skipped.push(`본문 속 문장 빼고 진행: ${result.problems.map((p) => p.text).join(' / ')}`);
    inlineItems = [];
    result = attempt(inlineItems, endList);
  }
  if (result.problems.length) {
    skipped.push(`연결 블록 전체 빼고 진행: ${result.problems.map((p) => p.text).join(' / ')}`);
    inlineItems = [];
    endList = [];
    result = attempt(inlineItems, endList);
  }
  return {
    variant,
    inlineHtml: result.inlineHtml,
    endHtml: result.endHtml,
    inline: inlineItems.map((i) => i.topicId),
    end: endList.map((i) => i.topicId),
    skipped,
  };
}

// ---------------------------------------------------------------- 명령 줄 (plan · render · apply)

async function readJsonFile(file, fallback) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT' && fallback !== undefined) return fallback;
    throw err;
  }
}

const postsFile = (projectDir, blog) => path.join(projectDir, 'data', 'blog', `${blog}-posts.json`);

async function loadPosts(projectDir, blog) {
  return readJsonFile(postsFile(projectDir, blog), []);
}

async function loadBlogConfig(projectDir, blog) {
  const cfg = await readJsonFile(path.join(projectDir, 'data', 'blog', 'blogs.json'));
  const entry = cfg?.[blog];
  if (!entry?.blogId || !entry?.url) throw new Error(`data/blog/blogs.json에 ${blog} 블로그의 blogId·url이 없습니다.`);
  return {blogId: String(entry.blogId), blogHost: new URL(entry.url).host.toLowerCase()};
}

/** 쓰기 없음: 이 글의 이어 읽기 후보·종류·글 쓰는 AI용 지시 조각. */
export async function planNextRead({blog, topicId, projectDir = PROJECT_DIR, now = new Date()} = {}) {
  const posts = await loadPosts(projectDir, blog);
  const {blogHost} = await loadBlogConfig(projectDir, blog);
  const own = posts.find((p) => p?.topicId === topicId) || null;
  const candidates = pickNextReadCandidates({blog, topicId, posts, now, blogHost});
  const variant = pickVariant(topicId);
  return {
    blog,
    topicId,
    blogHost,
    cluster: own?.cluster ?? null,
    ownPostFound: Boolean(own),
    variant,
    candidates,
    promptSection: candidates.length ? buildNextReadPromptSection({candidates, variant}) : '',
  };
}

export async function loadBodyForPreview({blog, topicId, projectDir, posts}) {
  const own = posts.find((p) => p?.topicId === topicId) || null;
  if (blog === 'english') {
    const draft = await readJsonFile(path.join(projectDir, 'data', 'blog', 'english-drafts', `${topicId}.json`));
    return {html: String(draft.bodyHtml || ''), own, source: `data/blog/english-drafts/${topicId}.json`};
  }
  const draftFile = path.join(projectDir, 'data', 'blog', 'drafts', `${topicId}.json`);
  const draft = await readJsonFile(draftFile);
  const chosen = (draft.product?.candidates || []).find((c) => c?.productId === draft.product?.chosenProductId);
  const productLink = chosen ? {shortenUrl: chosen.productUrl, productName: chosen.productName} : null;
  return {html: renderPostHtml(draft, {productLink}), own, source: `data/blog/drafts/${topicId}.json`};
}

const sameLetters = (a, b) => [...a].sort().join('') === [...b].sort().join('');

/**
 * 광고가 먼저다(논의 2026-12-12-plan-blog-revenue-ads-learning 우선순위: 묶음 1 광고 > 묶음 2 이어 읽기, 12/13 실제 반영에서
 * 본문 속 문장이 광고 a·b 자리(두 번째 <h2> 앞)를 차지해 광고 21개 중 3개가 빠진 사고 뒤 고침).
 * 1) 연결 블록 없이 광고를 먼저 놓아 지킬 글자를 정한다(letters를 주면 그 글자로, 안 주면 pickAdLetters).
 * 2) 본문 속 문장은 그 광고 글자를 하나도 잃지 않는 <h2> 앞 중 가장 앞(두 번째 <h2>부터, 읽기 구간 안)에 넣는다.
 * 3) 어느 자리도 안 되면 본문 속 문장을 빼고, 글 끝 목록까지 광고를 줄이면 글 끝 목록도 뺀다.
 * 돌려주는 값: {html, placed: [광고], adsSkipped: [이유], inlineAt: <h2 번호|null>, kept: {inline, end}, dropped: [이유]}
 */
export function placeNextReadWithAds(bodyHtml, blocks, {blog, topicId, units, letters} = {}) {
  const inlineHtml = blocks?.inlineHtml || '';
  const endHtml = blocks?.endHtml || '';
  const clean = removeAdSlots(removeNextRead(bodyHtml));
  const target = injectAdSlots(clean, {blog, topicId, units, ...(Array.isArray(letters) && letters.length ? {letters} : {})});
  const goal = target.placed.map((p) => p.letter);
  const result = (res, inlineAt, kept, dropped = []) => ({html: res.html, placed: res.placed, adsSkipped: res.skipped, inlineAt, kept, dropped});
  if (!goal.length) {
    // 광고가 하나도 안 들어가는 글: 연결 블록은 예전 자리 그대로
    return result({html: injectNextRead(clean, {inlineHtml, endHtml}), placed: [], skipped: target.skipped}, inlineHtml && openH2s(clean).length > 1 ? 1 : null, {inline: Boolean(inlineHtml), end: Boolean(endHtml)});
  }
  const tryWith = (opts) => {
    const res = injectAdSlots(injectNextRead(clean, opts), {blog, topicId, units, letters: goal});
    return sameLetters(res.placed.map((p) => p.letter), goal) ? res : null;
  };
  if (inlineHtml) {
    const zoneEnd = readingZone(clean).end;
    const h2s = openH2s(clean);
    const sources = findBlockRanges(clean, SOURCES_OPEN_RE, 'section'); // `참고 자료` 묶음 안 제목 앞은 본문 흐름이 아니다
    for (let k = 1; k < h2s.length && h2s[k].index <= zoneEnd; k += 1) {
      if (sources.some((r) => h2s[k].index >= r.start && h2s[k].index < r.end)) continue;
      const res = tryWith({inlineHtml, endHtml, inlineAt: k});
      if (res) return result(res, k, {inline: true, end: Boolean(endHtml)});
    }
  }
  const dropped = inlineHtml ? ['본문 속 이어 읽기 문장이 들어갈 제목 앞마다 광고 자리와 겹쳐 뺐습니다(광고 우선, 글 끝 목록만).'] : [];
  if (endHtml) {
    const res = tryWith({endHtml});
    if (res) return result(res, null, {inline: false, end: true}, dropped);
    dropped.push('글 끝 목록도 광고 자리를 줄여 뺐습니다(광고 우선).');
  }
  return result(target, null, {inline: false, end: false}, dropped);
}

/**
 * 이어 읽기와 광고(묶음 1)를 함께 놓는다. 지킬 광고 글자: 실제 반영 스위치가 켜져 있고 글 기록에 광고 글자(ads.letters)가 있으면 그것,
 * 아니면 지금 본문에 든 광고 상자 글자. 지킬 광고가 없으면 연결 블록만 예전 자리에 넣는다.
 * 지금 본문보다 광고가 줄어드는 결과는 ad-lost 문제로 돌려 반영을 막는다.
 * 돌려주는 값: {html, problems: [{id, text}], adsSkipped, adLetters, inlineAt, kept, dropped}
 */
function composeNextReadWithAds(html, blocks, {blog, topicId, projectDir, recordedLetters = []}) {
  const liveLetters = listAdSlotLetters(html);
  let units = null;
  try {
    units = loadAdUnits(blog, projectDir);
  } catch (err) {
    if (liveLetters.length) {
      return {html: injectNextRead(html, blocks), problems: [{id: 'ad-config-missing', text: `광고 단위 설정을 읽지 못했습니다: ${err.message}`}], adsSkipped: [], adLetters: liveLetters, inlineAt: null, kept: {inline: Boolean(blocks.inlineHtml), end: Boolean(blocks.endHtml)}, dropped: []};
    }
  }
  const letters = units?.live && recordedLetters.length ? recordedLetters : liveLetters;
  if (!units || !letters.length) {
    return {html: injectNextRead(html, blocks), problems: [], adsSkipped: [], adLetters: liveLetters, inlineAt: null, kept: {inline: Boolean(blocks.inlineHtml), end: Boolean(blocks.endHtml)}, dropped: []};
  }
  const placed = placeNextReadWithAds(html, blocks, {blog, topicId, units, letters});
  const adLetters = placed.placed.map((p) => p.letter);
  const problems = checkAdSlotSafety(placed.html, {blog, units});
  if (adLetters.length < liveLetters.length) {
    problems.push({id: 'ad-lost', text: `이어 읽기를 넣으면 광고가 ${liveLetters.length}개 → ${adLetters.length}개로 줄어 보내지 않습니다(${liveLetters.join('')} → ${adLetters.join('') || '없음'}).`});
  }
  return {html: placed.html, problems, adsSkipped: placed.adsSkipped, adLetters, inlineAt: placed.inlineAt, kept: placed.kept, dropped: placed.dropped};
}

/** 광고 자리 때문에 뺀 블록을 기록·보고에서도 뺀다. */
function keptBlocks(blocks, kept) {
  return {
    ...blocks,
    inline: kept.inline ? blocks.inline : [],
    end: kept.end ? blocks.end : [],
  };
}

function summarize(blocks, problems, ads) {
  return {
    variant: blocks.variant, inline: blocks.inline, end: blocks.end, skipped: blocks.skipped, problems,
    ...(ads ? {ads: {letters: ads.adLetters, skipped: ads.adsSkipped, inlineAt: ads.inlineAt, dropped: ads.dropped}} : {}),
  };
}

/** 미리보기만 만든다(블로거에는 아무것도 쓰지 않는다). 결과 파일: output/blog/preview/<id>.next-read.html */
export async function renderNextReadPreview({blog, topicId, lines = [], projectDir = PROJECT_DIR, now = new Date(), previewDir, checkLine} = {}) {
  const posts = await loadPosts(projectDir, blog);
  const {blogHost} = await loadBlogConfig(projectDir, blog);
  const {html, own, source} = await loadBodyForPreview({blog, topicId, projectDir, posts});
  const candidates = pickNextReadCandidates({blog, topicId, posts, now, blogHost});
  const variant = pickVariant(topicId);
  const blocks = await buildCheckedNextReadBlocks({draftLines: lines, checkLine, candidates, variant, blogHost, selfUrl: own?.url || ''});
  const ads = composeNextReadWithAds(html, blocks, {blog, topicId, projectDir}); // 미리보기는 본문에 든 광고 상자 글자만 지킨다
  const out = ads.html;
  const problems = [
    ...checkNextReadSafety(out, {blogHost, liveUrls: candidates.map((c) => c.url), selfUrl: own?.url || ''}),
    ...ads.problems,
  ];
  const dir = previewDir || path.join(projectDir, 'output', 'blog', 'preview');
  await mkdir(dir, {recursive: true});
  const previewPath = path.join(dir, `${topicId}.next-read.html`);
  await writeFile(previewPath, out, 'utf8');
  return {previewPath, bodySource: source, ...summarize(keptBlocks(blocks, ads.kept), problems, ads)};
}

async function bloggerFetch(fetchImpl, url, init, what) {
  const res = await fetchImpl(url, init);
  if (!res?.ok) {
    let detail = '';
    try { detail = await res.text(); } catch { /* ignore */ }
    throw new Error(`${what} 실패(HTTP ${res?.status ?? 'no-status'})${detail ? `: ${detail.slice(0, 200)}` : ''}`);
  }
  return res.json();
}

async function saveNextReadRecord(projectDir, blog, topicId, record, adsRecord = null) {
  const file = postsFile(projectDir, blog);
  const raw = await readFile(file, 'utf8');
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const posts = JSON.parse(raw);
  const idx = posts.findIndex((p) => p?.topicId === topicId);
  if (idx < 0) throw new Error(`${blog} 글 기록에서 ${topicId}를 찾지 못했습니다.`);
  posts[idx] = {...posts[idx], nextRead: record, ...(adsRecord ? {ads: adsRecord} : {})};
  const text = JSON.stringify(posts, null, 2).replace(/\n/g, eol) + (raw.endsWith('\n') ? eol : '');
  await writeFile(file, text, 'utf8');
}

/**
 * 이미 공개된 글에 연결 블록을 넣는다. 기본은 미리보기만이고, confirm이 있을 때만 블로거 글 `content` 한 칸을 PATCH로 바꾼다.
 * 검사에 걸리면 어떤 경우에도 PATCH하지 않는다. 광고(묶음 1)가 먼저다: 글 기록의 광고 글자(ads.letters)를 지키고(스위치가 켜져 있을 때),
 * 지금 본문보다 광고가 줄면 ad-lost로 막는다. 본문 속 문장이 광고 자리와 겹치면 뒤 제목 앞으로 밀거나 뺀다(placeNextReadWithAds).
 */
export async function applyNextRead({
  blog, topicId, lines = [], confirm = false, projectDir = PROJECT_DIR, now = new Date(), fetchImpl = fetch, token, previewDir, checkLine,
} = {}) {
  const posts = await loadPosts(projectDir, blog);
  const {blogId, blogHost} = await loadBlogConfig(projectDir, blog);
  const own = posts.find((p) => p?.topicId === topicId);
  if (!own?.postId) throw new Error(`${blog} 글 기록에 ${topicId}의 postId가 없습니다.`);
  if (!isPublicPost(own, now)) throw new Error(`${topicId}는 아직 공개된 글이 아닙니다.`);
  if (!token) throw new Error('Blogger 인증 토큰이 필요합니다.');

  const postUrl = `${BLOGGER_API_BASE}/blogs/${encodeURIComponent(blogId)}/posts/${encodeURIComponent(own.postId)}`;
  const current = await bloggerFetch(fetchImpl, `${postUrl}?fetchBodies=true`, {headers: {Authorization: `Bearer ${token}`}}, 'Blogger 글 읽기');
  const original = String(current?.content ?? '');
  const candidates = pickNextReadCandidates({blog, topicId, posts, now, blogHost});
  const variant = pickVariant(topicId);
  const blocks = await buildCheckedNextReadBlocks({draftLines: lines, checkLine, candidates, variant, blogHost, selfUrl: own.url});
  const recordedLetters = Array.isArray(own.ads?.letters) ? own.ads.letters : [];
  const ads = composeNextReadWithAds(original, blocks, {blog, topicId, projectDir, recordedLetters});
  const kept = keptBlocks(blocks, ads.kept);
  const next = ads.html;
  const problems = [
    ...checkNextReadSafety(next, {blogHost, liveUrls: candidates.map((c) => c.url), selfUrl: own.url}),
    ...ads.problems,
  ];

  const dir = previewDir || path.join(projectDir, 'output', 'blog', 'preview');
  await mkdir(dir, {recursive: true});
  const previewPath = path.join(dir, `${topicId}.next-read.html`);
  await writeFile(previewPath, next, 'utf8');
  const base = {patched: false, previewPath, charDelta: next.length - original.length, ...summarize(kept, problems, ads)};
  // 손으로 하는 반영은 엄격하다: 검사에 걸리거나 문장이 하나라도 버려졌으면 고치라고 알리고 블로거에는 아무것도 보내지 않는다.
  // (광고 자리 때문에 뺀 블록은 버린 문장이 아니라 자리 판단이라 막지 않고 결과 ads.dropped에 보인다.)
  if (problems.length || blocks.skipped.length) return {...base, ok: false};
  if ((!blocks.inlineHtml && !blocks.endHtml) || next === original) return {...base, ok: true, nothingToAdd: true};
  if (!confirm) return {...base, ok: true};

  await bloggerFetch(fetchImpl, postUrl, {
    method: 'PATCH',
    headers: {Authorization: `Bearer ${token}`, 'Content-Type': 'application/json'},
    body: JSON.stringify({content: next}),
  }, 'Blogger 글 content 바꾸기');
  const adsChanged = ads.adLetters.length && !sameLetters(ads.adLetters, recordedLetters);
  await saveNextReadRecord(projectDir, blog, topicId, {variant, inline: kept.inline, end: kept.end},
    adsChanged ? {letters: ads.adLetters, at: (now instanceof Date ? now : new Date(now)).toISOString()} : null);
  return {...base, ok: true, patched: true};
}

function parseArgs(argv) {
  const opts = {};
  for (const arg of argv) {
    const m = /^--([^=]+)(?:=(.*))?$/.exec(arg);
    if (m) opts[m[1]] = m[2] ?? true;
  }
  return opts;
}

async function readLinesFile(file) {
  if (!file) return [];
  const data = JSON.parse(await readFile(path.resolve(file), 'utf8'));
  if (!Array.isArray(data)) throw new Error('--lines 파일은 [{topicId, line}] 목록이어야 합니다.');
  return data;
}

export async function main(argv = process.argv.slice(2), {projectDir = PROJECT_DIR, log = console.log} = {}) {
  const [command, ...rest] = argv;
  const opts = parseArgs(rest);
  const blog = opts.blog;
  const topicId = opts.topic;
  if (!['plan', 'render', 'apply'].includes(command) || !['tech', 'english'].includes(blog) || !topicId || topicId === true) {
    log('사용법: node scripts/blog/next-read.mjs plan|render|apply --blog=tech|english --topic=<id> [--lines=<json 파일>] [--confirm]');
    return 1;
  }
  const now = typeof opts.now === 'string' ? new Date(opts.now) : new Date();
  if (command === 'plan') {
    log(JSON.stringify(await planNextRead({blog, topicId, projectDir, now}), null, 2));
    return 0;
  }
  const lines = await readLinesFile(opts.lines);
  if (command === 'render') {
    const res = await renderNextReadPreview({blog, topicId, lines, projectDir, now});
    log(JSON.stringify(res, null, 2));
    return res.problems.length ? 1 : 0;
  }
  const {getBlogAccessToken} = await import('./google-auth.mjs');
  const token = await getBlogAccessToken({projectDir});
  const res = await applyNextRead({blog, topicId, lines, confirm: opts.confirm === true, projectDir, now, token});
  log(JSON.stringify(res, null, 2));
  return res.ok ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then((code) => { process.exitCode = code; }).catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
}
