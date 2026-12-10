// 쿠팡 블로그 게시용 HTML 조립, Blogger API v3 업로드, 라이브 URL 사후 검증.
import {DISCLOSURE, checkRenderedHtml, hasCoupangUrl} from './check-post.mjs';

const BLOGGER_API_BASE = 'https://www.googleapis.com/blogger/v3';
const HTTP_OK = 200; // allow-literal: HTTP 성공 응답 코드
const LIVE_CHECK_MAX_RESULTS = 5; // allow-literal: 오늘 글 있음 확인용이라 5개면 충분
const HERO_DISPLAY_WIDTH = 1200; // allow-literal: 대표 그림 표시 가로(설계 B절)
const HERO_DISPLAY_HEIGHT = 670; // allow-literal: 16:9 그림을 가로 1200으로 보일 때 세로(설계 B절)
const BROWSER_USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripLeadingDisclosure(html) {
  return String(html || '')
    .trim()
    .replace(new RegExp(`^<p\\b[^>]*>\\s*${DISCLOSURE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*</p>\\s*`, 'i'), '');
}

/**
 * 쿠팡 상품명 뒤에 붙는 옵션 표기(", 블랙, 단일상품, 1개")를 떼고 상품 이름만 남긴다.
 * 쿠팡은 "이름, 옵션, 수량" 순서로 쉼표를 붙인다. 쉼표가 없으면 그대로 둔다.
 */
export function displayProductName(name) {
  const full = String(name || '').trim();
  const head = full.split(',')[0].trim();
  return head || full;
}

function buildProductSection(draft, links) {
  if (!links.length) return '';
  const whyHtml = draft?.product?.why
    ? `<p>${escapeHtml(draft.product.why)}</p>`
    : '';
  if (links.length === 1) {
    const linkText = escapeHtml(displayProductName(links[0].productName) || '관련 상품 확인하기');
    const href = escapeHtml(links[0].shortenUrl);
    return `<section class="blog-product"><h2>필요한 제품 확인</h2>${whyHtml}<p><a href="${href}" rel="sponsored nofollow" target="_blank">${linkText}</a></p></section>`;
  }
  const items = links
    .map((lk, idx) => {
      const label = lk.optionLabel ? `<strong>${escapeHtml(lk.optionLabel)}</strong> — ` : `${idx + 1}. `;
      const linkText = escapeHtml(displayProductName(lk.productName) || '관련 상품 확인하기');
      const href = escapeHtml(lk.shortenUrl);
      return `<li>${label}<a href="${href}" rel="sponsored nofollow" target="_blank">${linkText}</a></li>`;
    })
    .join('');
  return `<section class="blog-product"><h2>규격별 제품 선택지 확인</h2>${whyHtml}<ul>${items}</ul></section>`;
}

/**
 * 제품 상자를 도입부(앞 2문단)에는 절대 두지 않고,
 * ① <!-- product-box --> 자리 표시자 ② 첫 비교표(</table> + 직후 ※ 참고 줄) 직후 ③ 본문 끝 순서로 배치한다.
 */
function injectProductSectionContextually(body, productHtml) {
  if (!productHtml) return {body, placedInline: false};
  const pEnds = [...body.matchAll(/<\/p>/gi)].map((m) => m.index + m[0].length);
  const minAfterIntro = pEnds.length >= 2 ? pEnds[1] : (pEnds[0] ?? 0);

  const markerMatch = body.match(/<!--\s*product-box\s*-->/i);
  if (markerMatch && markerMatch.index >= minAfterIntro) {
    const nextBody = `${body.slice(0, markerMatch.index)}\n${productHtml}\n${body.slice(markerMatch.index + markerMatch[0].length)}`;
    return {body: nextBody, placedInline: true};
  }

  const tableEndMatch = body.match(/<\/table>/i);
  if (tableEndMatch && tableEndMatch.index >= (pEnds[0] ?? 0)) {
    let insertPos = tableEndMatch.index + tableEndMatch[0].length;
    const tail = body.slice(insertPos);
    const noteMatch = tail.match(/^\s*<p\b[^>]*>\s*※[\s\S]*?<\/p>/i);
    if (noteMatch) insertPos += noteMatch[0].length;
    const nextBody = `${body.slice(0, insertPos)}\n${productHtml}\n${body.slice(insertPos)}`;
    return {body: nextBody, placedInline: true};
  }

  return {body, placedInline: false};
}

/** 초안과 선택된 쿠팡 링크(1~2개)·출처 목록으로 최종 Blogger 게시 HTML을 만든다. */
export function renderPostHtml(draft, {productLink = null, productLinks = null, hero = null} = {}) {
  const links = (
    Array.isArray(productLinks)
      ? productLinks
      : (productLink ? [productLink] : [])
  )
    .filter((l) => l && typeof l.shortenUrl === 'string' && l.shortenUrl.trim())
    .slice(0, 2);

  const rawBody = stripLeadingDisclosure(draft?.bodyHtml);
  const needsDisclosure = links.length > 0 || hasCoupangUrl(rawBody);
  const parts = [];
  if (needsDisclosure) {
    parts.push(`<p class="blog-disclosure">${DISCLOSURE}</p>`);
  }
  // 대표 그림은 대가 문구 문단 바로 다음(대가 문구가 있으면 첫 문단은 계속 대가 문구). hero.url은 /s1600/ 같은 크기까지 붙은 주소다.
  if (hero?.url) {
    const width = escapeHtml(hero.width ?? HERO_DISPLAY_WIDTH);
    const height = escapeHtml(hero.height ?? HERO_DISPLAY_HEIGHT);
    parts.push(
      `<p><img src="${escapeHtml(hero.url)}" alt="${escapeHtml(hero.alt)}" width="${width}" height="${height}" style="max-width:100%;height:auto" fetchpriority="high" decoding="async"></p>`,
    );
  }

  const productHtml = buildProductSection(draft, links);
  const {body, placedInline} = injectProductSectionContextually(rawBody, productHtml);
  if (body) parts.push(body);
  if (productHtml && !placedInline) {
    parts.push(productHtml);
  }

  const sources = Array.isArray(draft?.sources) ? draft.sources : [];
  if (sources.length > 0) {
    const items = sources
      .filter((s) => s?.url)
      .map((s) => {
        const href = escapeHtml(s.url);
        const title = escapeHtml(s.title || s.url);
        return `<li><a href="${href}" target="_blank" rel="noopener noreferrer">${title}</a></li>`;
      })
      .join('');
    if (items) {
      parts.push(`<section class="blog-sources"><h2>참고 자료</h2><ul>${items}</ul></section>`);
    }
  }

  return parts.join('\n');
}

/**
 * Blogger API v3로 글을 올리고 {postId, url}을 돌려준다.
 * isDraft=true면 임시 글로만 만든다(주소·검색 설명을 넣은 뒤 publishDraft로 게시, 2026-11-27).
 */
export async function publishToBlogger({
  blogId,
  title,
  html,
  labels = [],
  token,
  isDraft = false,
  fetchImpl = fetch,
} = {}) {
  if (!blogId) throw new Error('blogId가 필요합니다.');
  if (!token) throw new Error('Blogger 인증 토큰이 필요합니다.');

  const endpoint = `${BLOGGER_API_BASE}/blogs/${encodeURIComponent(blogId)}/posts/${isDraft ? '?isDraft=true' : ''}`;
  const res = await fetchImpl(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      title,
      content: html,
      labels,
    }),
  });

  if (!res?.ok) {
    let detail = '';
    try { detail = await res.text(); } catch { /* ignore */ }
    throw new Error(`Blogger 게시 실패(HTTP ${res?.status ?? 'no-status'})${detail ? `: ${detail}` : ''}`);
  }

  const data = await res.json();
  return {
    postId: String(data.id),
    url: String(data.url),
  };
}

/**
 * 임시 글을 게시(또는 미래 publishDate 지정 시 예약 게시)하고 결과를 돌려준다(posts.publish).
 * publishDate가 있으면 Google Blogger API v3 공식 파라미터 ?publishDate=<RFC3339>로 예약한다(2026-11-28 사용자 확정).
 */
export async function publishDraft({blogId, postId, token, publishDate = null, fetchImpl = fetch} = {}) {
  if (!blogId || !postId) throw new Error('blogId·postId가 필요합니다.');
  if (!token) throw new Error('Blogger 인증 토큰이 필요합니다.');
  const qs = publishDate ? `?publishDate=${encodeURIComponent(publishDate)}` : '';
  const endpoint = `${BLOGGER_API_BASE}/blogs/${encodeURIComponent(blogId)}/posts/${encodeURIComponent(postId)}/publish${qs}`;
  const res = await fetchImpl(endpoint, {method: 'POST', headers: {Authorization: `Bearer ${token}`}});
  if (!res?.ok) {
    let detail = '';
    try { detail = await res.text(); } catch { /* ignore */ }
    throw new Error(`Blogger 임시 글 게시 실패(HTTP ${res?.status ?? 'no-status'})${detail ? `: ${detail}` : ''}`);
  }
  const data = await res.json();
  if (publishDate) {
    return {
      postId: String(data.id),
      url: String(data.url),
      scheduledAt: String(data.published || publishDate),
      status: String(data.status || 'SCHEDULED'),
    };
  }
  return {postId: String(data.id), url: String(data.url)};
}

/** 블로거에 예약돼 있는 글 목록을 조회한다(status=scheduled). */
export async function listScheduledPosts({blogId, token, fetchImpl = fetch} = {}) {
  if (!blogId) throw new Error('blogId가 필요합니다.');
  if (!token) throw new Error('Blogger 인증 토큰이 필요합니다.');
  const query = new URLSearchParams({
    status: 'scheduled',
    fetchBodies: 'false',
    maxResults: '20',
  });
  const endpoint = `${BLOGGER_API_BASE}/blogs/${encodeURIComponent(blogId)}/posts?${query}`;
  const res = await fetchImpl(endpoint, {headers: {Authorization: `Bearer ${token}`}});
  if (!res?.ok) {
    let detail = '';
    try { detail = await res.text(); } catch { /* ignore */ }
    throw new Error(`Blogger 예약 글 목록 조회 실패(HTTP ${res?.status ?? 'no-status'})${detail ? `: ${detail}` : ''}`);
  }
  const data = await res.json();
  return (Array.isArray(data?.items) ? data.items : []).map((p) => ({
    id: String(p.id),
    title: String(p.title || ''),
    url: String(p.url || ''),
    published: p.published ? String(p.published) : null,
  }));
}

/**
 * 블로거에 한국 시간 기준 그날(date: YYYY-MM-DD) 올라간 공개 글을 조회한다.
 * 돌려주는 값: [{id, title, url}] (없으면 빈 배열). HTTP 오류·응답 이상은 던진다.
 */
export async function listTodayLivePosts({blogId, token, date, fetchImpl = fetch} = {}) {
  if (!blogId) throw new Error('blogId가 필요합니다.');
  if (!token) throw new Error('Blogger 인증 토큰이 필요합니다.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || ''))) throw new Error('date는 YYYY-MM-DD 형식이어야 합니다.');

  const query = new URLSearchParams({
    status: 'live',
    startDate: `${date}T00:00:00+09:00`,
    fetchBodies: 'false',
    maxResults: String(LIVE_CHECK_MAX_RESULTS),
  });
  const endpoint = `${BLOGGER_API_BASE}/blogs/${encodeURIComponent(blogId)}/posts?${query}`;
  const res = await fetchImpl(endpoint, {headers: {Authorization: `Bearer ${token}`}});
  if (!res?.ok) {
    let detail = '';
    try { detail = await res.text(); } catch { /* ignore */ }
    throw new Error(`Blogger 글 목록 조회 실패(HTTP ${res?.status ?? 'no-status'})${detail ? `: ${detail}` : ''}`);
  }
  const data = await res.json();
  return (Array.isArray(data?.items) ? data.items : []).map((p) => ({
    id: String(p.id),
    title: String(p.title || ''),
    url: String(p.url || ''),
  }));
}

function extractPostBodyHtml(html) {
  const src = String(html || '');
  const openMatch = src.match(/<div\b[^>]*\bclass\s*=\s*(?:"[^"]*\bpost-body\b[^"]*"|'[^']*\bpost-body\b[^']*')[^>]*>/i);
  if (!openMatch) return src;

  const contentStart = openMatch.index + openMatch[0].length;
  const tagRe = /<\/?div\b[^>]*>/gi;
  tagRe.lastIndex = contentStart;
  let depth = 1;
  for (const m of src.matchAll(tagRe)) {
    if (m.index < contentStart) continue;
    if (m[0].startsWith('</')) {
      depth -= 1;
      if (depth === 0) return src.slice(contentStart, m.index);
    } else if (!m[0].endsWith('/>')) {
      depth += 1;
    }
  }
  return src.slice(contentStart);
}

/** 게시된 URL이 200으로 열리고 대가 문구·제휴 링크 속성이 살아 있는지 확인한다. */
export async function verifyLive(url, {fetchImpl = fetch} = {}) {
  let res;
  try {
    res = await fetchImpl(url, {
      method: 'GET',
      headers: {'User-Agent': BROWSER_USER_AGENT},
    });
  } catch (err) {
    return {ok: false, problems: [{id: 'http-error', text: err.message}]};
  }

  if (res?.status !== HTTP_OK) {
    return {ok: false, problems: [{id: 'http-error', text: `HTTP ${res?.status ?? 'no-status'}`}]};
  }

  const html = await res.text();
  const problems = checkRenderedHtml(extractPostBodyHtml(html));
  return {ok: problems.length === 0, problems};
}
