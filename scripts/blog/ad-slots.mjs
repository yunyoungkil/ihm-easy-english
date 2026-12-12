// 블로그 글 속 애드센스 "콘텐츠 내(인아티클) 광고" 자리 장치 (가전 tech · 영어 english 공통).
// 설계: knowledge/handoff/route-slips/2026-12-12-rev-1-reading-ad-slots.md (묶음 1)
// - 블로그마다 광고 단위 3개(a·b·c)를 두고, 글마다 2자리(1,500자 이상) 또는 1자리(700자 이상)에만 넣는다. 자리는 "깊이"(글 전체 보이는 글자 중 그 앞 글자 비율)로 정한다.
// - 넣을 수 있는 곳은 맨 위 단계 <h2> 바로 앞과 </table> 바로 뒤뿐이다. 영상·과외방·접이식·쿠팡 상자·대가 문구·출처·이어 읽기·대표 그림 안에는 넣지 않는다.
// - 두 블로그 공통 안전 검사(checkAdSlotSafety)가 숨김·실수 클릭 위험·개수·번호를 막는다. 어기는 광고는 넣지 않는다.
// - 이 파일은 next-read.mjs·check-post.mjs가 불러온다. 서로 불러오는 고리를 만들지 않으려고 두 파일을 정적으로 불러오지 않는다(명령 줄 쪽만 실행할 때 동적으로 부른다).
// CLI: node scripts/blog/ad-slots.mjs plan|render|apply --blog=tech|english --topic=<id> [--confirm]
//      node scripts/blog/ad-slots.mjs plan-all|apply-all --blog=tech|english [--confirm] [--json]
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {mkdir, readFile, stat, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.resolve(MODULE_DIR, '..', '..');
const BLOGGER_API_BASE = 'https://www.googleapis.com/blogger/v3';
const SCHEDULED_LIST_MAX = 50; // allow-literal: 예약 글 목록 한 번에 읽는 개수(예약은 3편 버퍼라 충분)

export const AD_SLOT_LETTERS = ['a', 'b', 'c'];
// 깊이 목표·허용 범위: 글 전체 보이는 글자 중 그 자리 앞 글자 비율
export const AD_DEPTH_RULES = Object.freeze({
  a: Object.freeze({target: 0.30, min: 0.15, max: 0.45}), // allow-literal: 길 안내 ①
  b: Object.freeze({target: 0.55, min: 0.40, max: 0.70}), // allow-literal: 길 안내 ①
  c: Object.freeze({target: 0.80, min: 0.65, max: 0.95}), // allow-literal: 길 안내 ①
});
export const AD_MIN_DEPTH = 0.15; // allow-literal: 길 안내 ① 안전 검사 ⑤ 깊이 0.15 전에는 금지
export const AD_MIN_CHARS_FROM_CLICKABLE = 100; // allow-literal: 길 안내 ① 안전 검사 ③ 누르는 것과 위아래 각각 100자
export const AD_MIN_CHARS_BETWEEN_ADS = 600; // allow-literal: 길 안내 ① 안전 검사 ④ 광고끼리 600자
export const AD_TWO_SLOT_MIN_CHARS = 1500; // allow-literal: 길 안내 ① 개수 상한: 1,500자 이상 최대 2개
export const AD_ONE_SLOT_MIN_CHARS = 700; // allow-literal: 길 안내 ① 개수 상한: 700자 이상 1개
export const AD_BOX_CLASS = 'blog-ad-slot';
export const AD_CLIENT_PATTERN = /^ca-pub-\d+$/;
export const AD_SLOT_PATTERN = /^\d+$/;
const PUSH_RE = /^\s*<script>\s*\(adsbygoogle\s*=\s*window\.adsbygoogle\s*\|\|\s*\[\]\)\.push\(\{\}\);?\s*<\/script>/i;
const TABLE_NOTE_RE = /^\s*<p\b[^>]*>\s*※[\s\S]*?<\/p>/i; // 표 밑 출처 줄(표에 딸림)
const AD_PAIRS = [['a', 'b'], ['a', 'c'], ['b', 'c']];

// ---------------------------------------------------------------- 작은 도우미

function readAttr(attrs, name) {
  const m = String(attrs || '').match(new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'));
  return m ? (m[1] ?? m[2] ?? '') : '';
}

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

/** class 속성에 이름 토큰이 하나라도 들어 있는 `<tag ...>` 여는 태그를 찾는 정규식. */
function openTagWithClass(tag, names) {
  const n = names.join('|');
  const cls = `class\\s*=\\s*(?:"(?:[^"]*\\s)?(?:${n})(?:\\s[^"]*)?"|'(?:[^']*\\s)?(?:${n})(?:\\s[^']*)?')`;
  return new RegExp(`<${tag}\\b[^>]*?${cls}[^>]*>`, 'gi');
}

// ---------------------------------------------------------------- 보이는 글자 수

/**
 * 보이는 글자(공백·태그·script·style·주석 제외, &nbsp; 제외, 글자 엔티티는 1글자)의 html 위치 목록을 만든다.
 * before(offset) = 그 위치 앞의 보이는 글자 수.
 */
export function buildVisibleMap(html) {
  const src = String(html ?? '');
  const idx = [];
  const addText = (from, to) => {
    for (let i = from; i < to; i += 1) {
      const ch = src[i];
      if (/\s/.test(ch)) continue;
      if (ch === '&') {
        const m = /^&(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]*);/i.exec(src.slice(i, i + 12)); // allow-literal: 엔티티 최대 길이 여유
        if (m) {
          if (m[0].toLowerCase() !== '&nbsp;') idx.push(i);
          i += m[0].length - 1;
          continue;
        }
      }
      idx.push(i);
    }
  };
  let last = 0;
  for (const m of src.matchAll(/<script\b[\s\S]*?<\/script\s*>|<style\b[\s\S]*?<\/style\s*>|<!--[\s\S]*?-->|<[^>]*>/gi)) {
    addText(last, m.index);
    last = m.index + m[0].length;
  }
  addText(last, src.length);
  return {
    total: idx.length,
    before(offset) {
      let lo = 0;
      let hi = idx.length;
      while (lo < hi) {
        const mid = (lo + hi) >> 1;
        if (idx[mid] < offset) lo = mid + 1; else hi = mid;
      }
      return lo;
    },
  };
}

export function visibleCharCount(html) {
  return buildVisibleMap(html).total;
}

/** 보이는 글자 수로 정한 개수 상한: 1,500자 이상 2개, 700자 이상 1개, 그 밖 0개. */
export function adCapForVisibleChars(chars) {
  if (chars >= AD_TWO_SLOT_MIN_CHARS) return 2; // allow-literal: 길 안내 ① 최대 2개
  if (chars >= AD_ONE_SLOT_MIN_CHARS) return 1; // allow-literal: 길 안내 ① 1개
  return 0;
}

// ---------------------------------------------------------------- 보호 구간 · 누르는 것

const PROTECTED_SECTION_CLASSES = ['en-video-wrap', 'en-study-room', 'blog-product', 'blog-sources', 'next-read'];

/** 광고를 넣으면 안 되는 자리(영상·과외방·쿠팡·출처·이어 읽기·접이식·대가 문구·대표 그림). 누르는 것과의 거리 계산에도 쓴다. */
function protectedRanges(src, {includeHero = true} = {}) {
  const ranges = [
    ...findBlockRanges(src, openTagWithClass('section', PROTECTED_SECTION_CLASSES), 'section'),
    ...findBlockRanges(src, /<details\b[^>]*>/gi, 'details'),
    ...findBlockRanges(src, openTagWithClass('p', ['blog-disclosure', 'next-read-inline']), 'p'),
  ];
  if (includeHero) {
    ranges.push(...findBlockRanges(src, /<figure\b[^>]*>/gi, 'figure'));
    for (const m of src.matchAll(/<p\b[^>]*>\s*<img\b[^>]*>\s*<\/p>/gi)) ranges.push({start: m.index, end: m.index + m[0].length});
  }
  return ranges;
}

/** 누르는 것(링크·버튼·iframe·접이식·요약)과 보호 상자의 html 범위. */
function clickableRanges(src) {
  const ranges = [
    ...protectedRanges(src, {includeHero: false}),
    ...findBlockRanges(src, /<summary\b[^>]*>/gi, 'summary'),
    ...findBlockRanges(src, /<a\b[^>]*>/gi, 'a'),
    ...findBlockRanges(src, /<button\b[^>]*>/gi, 'button'),
    ...findBlockRanges(src, /<iframe\b[^>]*>/gi, 'iframe'),
  ];
  return ranges;
}

const insideAny = (ranges, offset) => ranges.some((r) => offset > r.start && offset < r.end);

/** offset 위·아래로 가장 가까운 누르는 것까지 보이는 글자 수. 없으면 Infinity, 안에 들어 있으면 0. */
function clickableGaps(map, ranges, offset) {
  const here = map.before(offset);
  let above = Infinity;
  let below = Infinity;
  for (const r of ranges) {
    if (r.start < offset && offset < r.end) return {above: 0, below: 0};
    if (r.end <= offset) above = Math.min(above, here - map.before(r.end));
    else if (r.start >= offset) below = Math.min(below, map.before(r.start) - here);
  }
  return {above, below};
}

// ---------------------------------------------------------------- 설정 읽기 · 글자 고르기

/** data/blog/blogs.json에서 그 블로그의 광고 단위(client·a·b·c)를 읽는다. 못 읽으면 던진다(짐작한 번호를 쓰지 않는다). */
export function loadAdUnits(blog, projectDir = PROJECT_DIR) {
  let cfg;
  try {
    cfg = JSON.parse(readFileSync(path.join(projectDir, 'data', 'blog', 'blogs.json'), 'utf8'));
  } catch (err) {
    throw new Error(`data/blog/blogs.json을 읽지 못했습니다: ${err.message}`);
  }
  const adsense = cfg?.[blog]?.adsense;
  const client = adsense?.client;
  const raw = adsense?.inArticleUnits;
  if (!client || !raw) throw new Error(`data/blog/blogs.json의 ${blog} 블로그에 adsense.client·inArticleUnits가 없습니다.`);
  if (!AD_CLIENT_PATTERN.test(String(client))) throw new Error(`${blog} 블로그 adsense.client 모양이 틀립니다: ${client}`);
  const units = {};
  for (const letter of AD_SLOT_LETTERS) {
    const u = raw[letter];
    if (!u?.name || !AD_SLOT_PATTERN.test(String(u.slot ?? ''))) throw new Error(`${blog} 블로그 광고 단위 ${letter}의 name·slot(숫자)이 없습니다.`);
    units[letter] = {name: String(u.name), slot: String(u.slot)};
  }
  // live: 실제 블로그에 광고를 넣어도 되는지 스위치(blogs.json adsense.inArticleLive === true일 때만). 미리보기·plan은 스위치와 무관하다.
  return {client: String(client), units, live: adsense.inArticleLive === true};
}

/** 같은 topicId는 늘 같은 글자, 많은 글에서는 고르게(해시). count 2면 ab·ac·bc 중 하나, 1이면 a·b·c 중 하나, 0이면 빈 목록. */
export function pickAdLetters(topicId, count) {
  const n = Math.max(0, Math.min(Math.floor(Number(count) || 0), 2)); // allow-literal: 한 글 최대 2자리
  if (!n) return [];
  const h = createHash('sha1').update(String(topicId ?? '')).digest().readUInt32BE(0);
  if (n === 1) return [AD_SLOT_LETTERS[h % AD_SLOT_LETTERS.length]];
  return [...AD_PAIRS[h % AD_PAIRS.length]];
}

// ---------------------------------------------------------------- 넣을 수 있는 곳

/**
 * 읽기 구간(설계 고침 ㉡, 12/12 밤): 글 처음부터 처음 나오는 영상(en-video-wrap 상자·<iframe)·미니 과외방(en-study-room 상자)·접이식(<details)의
 * 시작 위치까지. 그중 아무것도 없으면 글 끝까지. 깊이·개수 상한·경계는 이 구간 기준이다.
 * 돌려주는 값: {end: html 위치, chars: 구간 보이는 글자 수}
 */
export function readingZone(html, map = buildVisibleMap(html)) {
  const src = String(html ?? '');
  const starts = [openTagWithClass('section', ['en-video-wrap']), openTagWithClass('section', ['en-study-room']), /<iframe\b/gi, /<details\b/gi]
    .map((re) => re.exec(src)?.index)
    .filter((i) => i !== undefined);
  const end = starts.length ? Math.min(...starts) : src.length;
  return {end, chars: map.before(end)};
}

/**
 * 넣을 수 있는 곳: 맨 위 단계 <h2> 바로 앞과 </table> 바로 뒤. 보호 구간 안·첫 <h2>보다 앞·읽기 구간 밖은 뺀다.
 * depth는 읽기 구간 보이는 글자 기준(0~1 오름차순), depthWhole은 글 전체 기준이다.
 */
export function findAdBoundaries(html) {
  const src = String(html ?? '');
  const map = buildVisibleMap(src);
  const zone = readingZone(src, map);
  const guarded = protectedRanges(src);
  const h2s = [...src.matchAll(/<h2\b/gi)].map((m) => m.index).filter((o) => !insideAny(guarded, o));
  if (!h2s.length) return [];
  const firstH2 = Math.min(...h2s);
  const found = h2s.map((offset) => ({offset, kind: 'h2'}));
  for (const m of src.matchAll(/<\/table\s*>/gi)) {
    let offset = m.index + m[0].length;
    // 표 바로 밑 출처 줄(※ …)은 표에 딸린 글이라 광고가 사이에 끼지 않게 그 뒤로 민다(12/13 실제 글 확인: 표 18개 중 16개에 붙어 있음).
    for (let note = TABLE_NOTE_RE.exec(src.slice(offset)); note; note = TABLE_NOTE_RE.exec(src.slice(offset))) offset += note[0].length;
    if (!insideAny(guarded, m.index) && offset >= firstH2) found.push({offset, kind: 'table'});
  }
  const seen = new Set();
  return found
    .filter((b) => b.offset >= firstH2 && b.offset < zone.end && !insideAny(guarded, b.offset))
    .sort((a, b) => a.offset - b.offset)
    .filter((b) => (seen.has(b.offset) ? false : (seen.add(b.offset), true)))
    .map((b) => ({
      offset: b.offset,
      depth: zone.chars ? map.before(b.offset) / zone.chars : 0,
      depthWhole: map.total ? map.before(b.offset) / map.total : 0,
      kind: b.kind,
    }));
}

// ---------------------------------------------------------------- 그리기 · 지우기

/** 광고 상자 HTML(대표님이 준 광고 코드 모양 그대로). 불러오기 스크립트는 글의 첫 상자에만(withLoader). */
export function renderAdSlot({letter, unit, client, withLoader = false} = {}) {
  if (!AD_SLOT_LETTERS.includes(letter)) throw new Error(`광고 자리 글자가 틀립니다: ${letter}`);
  if (!unit?.slot || !AD_SLOT_PATTERN.test(String(unit.slot))) throw new Error(`광고 단위 번호가 틀립니다: ${unit?.slot}`);
  if (!AD_CLIENT_PATTERN.test(String(client))) throw new Error(`게시자 번호가 틀립니다: ${client}`);
  const loader = withLoader
    ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${client}" crossorigin="anonymous"></script>`
    : '';
  return `<div class="${AD_BOX_CLASS}" data-ad-pos="${letter}" style="margin:40px 0;clear:both;">${loader}<ins class="adsbygoogle" style="display:block; text-align:center;" data-ad-layout="in-article" data-ad-format="fluid" data-ad-client="${client}" data-ad-slot="${unit.slot}"></ins><script>(adsbygoogle = window.adsbygoogle || []).push({});</script></div>`;
}

const BOX_REMOVE_RE = /\n?<div\b[^>]*?class\s*=\s*(?:"(?:[^"]*\s)?blog-ad-slot(?:\s[^"]*)?"|'(?:[^']*\s)?blog-ad-slot(?:\s[^']*)?')[^>]*>[\s\S]*?<\/div>\n?/gi;
const MARKER_REMOVE_RE = /<!--\s*manual-adsense-slot[^>]*-->\n?/gi;

/** 광고 상자와 옛 `manual-adsense-slot` 표시를 지운다(넣을 때 붙인 줄바꿈까지). 넣기·지우기가 글자 하나까지 되돌려진다. */
export function removeAdSlots(html) {
  return String(html ?? '').replace(BOX_REMOVE_RE, '').replace(MARKER_REMOVE_RE, '');
}

/** 본문 안 광고 상자 글자(a·b·c)를 글 속 순서대로. */
export function listAdSlotLetters(html) {
  const src = String(html ?? '');
  return findBlockRanges(src, openTagWithClass('div', [AD_BOX_CLASS]), 'div')
    .map((r) => readAttr(src.slice(r.start, r.end).match(/^<div\b[^>]*>/i)?.[0] || '', 'data-ad-pos'))
    .filter((l) => AD_SLOT_LETTERS.includes(l));
}

// ---------------------------------------------------------------- 안전 검사 (두 블로그 공통)

// 옛 표시(영어 수동 자리·직접 쓴 광고 자리)를 보던 검사(안전선 21)를 그대로 이어받는다.
const LEGACY_AD_RE = /<!--\s*manual-adsense-slot[^>]*-->|<div\b[^>]*class=["'][^"']*\b(?:en-adsense-slot|blog-adsense-slot)\b[^"']*["'][^>]*>[\s\S]*?<\/div>|<ins\b[^>]*class=["'][^"']*\badsbygoogle\b[^"']*["'][^>]*>[\s\S]*?<\/ins>/gi;
const LEGACY_AD_TEST_RE = new RegExp(LEGACY_AD_RE.source, 'i');
const LEGACY_INTERACTIVE_RE = /<section\b[^>]*class=["'][^"']*\b(?:en-video-wrap|en-study-room)\b[^"']*["'][^>]*>[\s\S]*?<\/section>|<details\b[\s\S]*?<\/details>/gi;
const LEGACY_HIDDEN_RE = /<(?:ins|div)\b[^>]*class=["'][^"']*\b(?:adsbygoogle|en-adsense-slot|blog-adsense-slot)\b[^"']*["'][^>]*style=["'][^"']*(?:display\s*:\s*none|visibility\s*:\s*hidden)[^"']*["'][^>]*>/i;
const HIDDEN_STYLE_RE = /display\s*:\s*none|visibility\s*:\s*hidden|(?:^|[;\s"'])height\s*:\s*0(?:px|%|em|rem)?\s*(?:;|!|$|["'])|(?:^|[;\s"'])opacity\s*:\s*0(?:\.0+)?\s*(?:;|!|$|["'])/i;

function adBoxes(src) {
  return findBlockRanges(src, openTagWithClass('div', [AD_BOX_CLASS]), 'div').map((r) => {
    const text = src.slice(r.start, r.end);
    const open = text.match(/^<div\b[^>]*>/i)?.[0] || '';
    const ins = [...text.matchAll(/<ins\b([^>]*)>\s*<\/ins\s*>/gi)].map((m) => ({attrs: m[1], index: r.start + m.index, end: r.start + m.index + m[0].length}));
    return {start: r.start, end: r.end, open, letter: readAttr(open, 'data-ad-pos'), ins};
  });
}

/**
 * 광고 안전 검사. 문제 [{id, text}]를 돌려준다(같은 id는 1건만). 없으면 [].
 * 옛 표시(manual-adsense-slot·en-adsense-slot)는 예전 영어 검사(숨김·영상 안·영상과 바로 붙음)만 받고,
 * 새 광고 상자(blog-ad-slot)는 추가로 개수·깊이·거리·번호·push 검사를 받는다.
 * units({client, units})가 없으면 번호 검사는 건너뛴다.
 */
export function checkAdSlotSafety(html = '', {blog, units} = {}) {
  void blog;
  const src = String(html ?? '');
  const problems = [];
  const seen = new Set();
  const add = (id, text) => {
    if (seen.has(id)) return;
    seen.add(id);
    problems.push({id, text});
  };
  const boxes = adBoxes(src);

  // ① 숨김 금지(계정 보호)
  if (LEGACY_HIDDEN_RE.test(src)) {
    add('ad-hidden-violation', '애드센스 광고 슬롯에 display:none 또는 visibility:hidden 숨김 처리가 들어 있습니다(정책 위반).');
  }
  for (const b of boxes) {
    const styles = [readAttr(b.open, 'style'), ...b.ins.map((i) => readAttr(i.attrs, 'style'))];
    if (styles.some((s) => HIDDEN_STYLE_RE.test(s))) {
      add('ad-hidden-violation', '광고 상자나 광고(ins)에 display:none·visibility:hidden·height:0·opacity:0 숨김 처리가 들어 있습니다(정책 위반).');
    }
  }

  // ② 영상·과외방·접이식·쿠팡·대가 문구·출처·이어 읽기·대표 그림 안 금지
  for (const block of src.matchAll(LEGACY_INTERACTIVE_RE)) {
    if (LEGACY_AD_TEST_RE.test(block[0])) {
      add('ad-inside-interactive', '애드센스 광고 슬롯이 영상·미니 과외방·퀴즈(<details>) 영역 안에 들어 있습니다.');
      break;
    }
  }
  const guarded = protectedRanges(src);
  for (const b of boxes) {
    if (insideAny(guarded, b.start)) {
      add('ad-inside-interactive', '광고 상자가 영상·과외방·접이식·쿠팡 상자·대가 문구·출처·이어 읽기·대표 그림 안에 들어 있습니다.');
    }
  }

  // ③ 옛 표시는 영상·버튼과 문단 없이 바로 붙었는지(예전 검사 그대로)
  for (const m of src.matchAll(LEGACY_AD_RE)) {
    const before = src.slice(Math.max(0, m.index - 220), m.index).trim(); // allow-literal: 예전 검사 창 크기
    const after = src.slice(m.index + m[0].length, m.index + m[0].length + 220).trim(); // allow-literal: 예전 검사 창 크기
    const nearBefore = /(?:<\/section>|<\/iframe>|<\/details>|<\/button>)\s*$/i.test(before)
      && /(?:en-video-wrap|en-study-room|iframe|details|button)/i.test(before);
    const nearAfter = /^(?:<section\b[^>]*class=["'][^"']*\b(?:en-video-wrap|en-study-room)\b|<iframe\b|<details\b|<button\b)/i.test(after);
    if (nearBefore || nearAfter) {
      add('ad-near-video-or-button', '애드센스 광고 슬롯이 유튜브 영상·퀴즈·버튼과 본문 문단 분리 없이 바로 붙어 있습니다(실수 클릭 정책 위험).');
      break;
    }
  }

  if (boxes.length) {
    const map = buildVisibleMap(src);
    const clickables = clickableRanges(src);
    const sorted = [...boxes].sort((a, b) => a.start - b.start);

    // ③ 누르는 것과 위아래 각각 100자 이상
    for (const b of sorted) {
      const g = clickableGaps(map, clickables, b.start);
      if (Math.min(g.above, g.below) < AD_MIN_CHARS_FROM_CLICKABLE) {
        add('ad-near-video-or-button', `광고와 가장 가까운 누르는 것(링크·버튼·영상·접이식·상자) 사이 보이는 글자가 위 ${Number.isFinite(g.above) ? g.above : '없음'}자·아래 ${Number.isFinite(g.below) ? g.below : '없음'}자로 ${AD_MIN_CHARS_FROM_CLICKABLE}자 미만입니다(실수 클릭 정책 위험).`);
      }
    }
    // ④ 광고끼리 600자 이상
    for (let i = 1; i < sorted.length; i += 1) {
      const gap = map.before(sorted[i].start) - map.before(sorted[i - 1].start);
      if (gap < AD_MIN_CHARS_BETWEEN_ADS) add('ad-gap-between-ads', `광고끼리 사이 보이는 글자가 ${gap}자로 ${AD_MIN_CHARS_BETWEEN_ADS}자 미만입니다.`);
    }
    // ⑤ 깊이 0.15 전 금지: 글 전체 기준과 읽기 구간 기준 둘 다
    const zone = readingZone(src, map);
    for (const b of sorted) {
      const whole = map.total ? map.before(b.start) / map.total : 0;
      const inZone = zone.chars ? map.before(b.start) / zone.chars : 0;
      if (whole < AD_MIN_DEPTH || inZone < AD_MIN_DEPTH) {
        add('ad-too-early', `광고가 글 앞쪽(전체 깊이 ${whole.toFixed(2)}·읽기 구간 깊이 ${inZone.toFixed(2)})에 있습니다(둘 다 ${AD_MIN_DEPTH} 전에는 금지).`);
      }
    }
    // ⑥ 개수 상한: 글 전체 보이는 글자 기준(화면 대비 광고 면적을 막는 기준이라 전체로 본다, 12/12 메인 고침 — 자리는 읽기 구간 안에서만 고른다)
    const cap = adCapForVisibleChars(map.total);
    if (boxes.length > cap) add('ad-count', `광고 ${boxes.length}개: 보이는 글자 ${map.total}자(읽기 구간 ${zone.chars}자) 글은 최대 ${cap}개입니다.`);
    // ⑥ 번호(블로그마다 자기 단위 3개만)
    if (units?.client && units?.units) {
      const slots = new Set(AD_SLOT_LETTERS.map((l) => String(units.units[l]?.slot)));
      for (const b of sorted) {
        if (!b.ins.length) add('ad-unknown-unit', '광고 상자 안에 광고(ins)가 없습니다.');
        for (const i of b.ins) {
          const client = readAttr(i.attrs, 'data-ad-client');
          const slot = readAttr(i.attrs, 'data-ad-slot');
          const expected = units.units[b.letter]?.slot;
          if (client !== units.client || !slots.has(slot) || (expected && slot !== String(expected))) {
            add('ad-unknown-unit', `이 블로그의 광고 단위가 아닌 번호입니다(게시자 ${client || '없음'}, 단위 ${slot || '없음'}, 자리 ${b.letter || '없음'}).`);
          }
        }
      }
    }
    // ⑦ ins마다 바로 뒤 push 스크립트 1개
    for (const b of sorted) {
      for (const i of b.ins) {
        if (!PUSH_RE.test(src.slice(i.end, b.end))) add('ad-missing-push', '광고(ins) 바로 뒤에 (adsbygoogle = window.adsbygoogle || []).push({}); 스크립트가 없습니다.');
      }
    }
  }
  return problems;
}

// ---------------------------------------------------------------- 넣기 · 다시 놓기

function buildWithPlacements(base, placements, units) {
  const sorted = [...placements].sort((a, b) => a.offset - b.offset);
  let out = base;
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    const p = sorted[i];
    const box = renderAdSlot({letter: p.letter, unit: units.units[p.letter], client: units.client, withLoader: i === 0});
    out = `${out.slice(0, p.offset)}\n${box}\n${out.slice(p.offset)}`;
  }
  return out;
}

/** 넣은 광고 상자마다 깊이·가장 가까운 누르는 것까지 글자 수를 잰다(보고용). */
export function measureAdSlots(html, units) {
  const src = String(html ?? '');
  const map = buildVisibleMap(src);
  const zone = readingZone(src, map);
  const clickables = clickableRanges(src);
  return adBoxes(src)
    .sort((a, b) => a.start - b.start)
    .map((b) => {
      const g = clickableGaps(map, clickables, b.start);
      return {
        letter: b.letter,
        name: units?.units?.[b.letter]?.name ?? null,
        slot: readAttr(b.ins[0]?.attrs || '', 'data-ad-slot') || null,
        depth: zone.chars ? Number((map.before(b.start) / zone.chars).toFixed(3)) : 0, // allow-literal: 보고용 소수 3자리(읽기 구간 깊이)
        depthWhole: map.total ? Number((map.before(b.start) / map.total).toFixed(3)) : 0, // allow-literal: 보고용 소수 3자리(글 전체 깊이)
        charsAbove: Number.isFinite(g.above) ? g.above : null,
        charsBelow: Number.isFinite(g.below) ? g.below : null,
      };
    });
}

/**
 * 광고를 넣는다. 먼저 있던 광고 상자·옛 표시를 지운 뒤 같은 글자로 다시 놓으므로 두 번 넣어도 상자 수가 같다.
 * letters를 주면 그 글자로(다시 놓기), 안 주면 pickAdLetters(topicId)로 고른다. 고른 글자가 못 들어가면 남은 글자로 대신한다.
 * 두 자리는 경계 쌍 전체에서 고른다(설계 고침 ㉠): 둘 다 자기 범위 안·누르는 것과 100자·서로 600자를 지키는 쌍 중 목표와의 차이 합이 가장 작은 쌍(같으면 앞쪽 쌍).
 * 쌍이 없을 때만 예전 방식(되는 글자 하나 + 남은 글자로 대신)으로 놓는다. 깊이·개수 상한은 읽기 구간 기준이다(설계 고침 ㉡).
 * 돌려주는 값: {html, placed: [{letter, name, slot, depth, depthWhole}], skipped: [이유], visibleChars, zoneChars, cap}
 */
export function injectAdSlots(html, {blog, topicId, units, letters} = {}) {
  void blog;
  const original = String(html ?? '');
  if (!units?.client || !units?.units) {
    return {html: original, placed: [], skipped: ['광고 단위 설정이 없어 광고를 넣지 않았습니다.'], visibleChars: visibleCharCount(original), zoneChars: 0, cap: 0};
  }
  const base = removeAdSlots(original);
  const map = buildVisibleMap(base);
  const zone = readingZone(base, map);
  const cap = adCapForVisibleChars(map.total); // 개수는 글 전체 글자로(⑥과 같은 기준), 자리는 읽기 구간 안에서
  const skipped = [];
  let wanted = Array.isArray(letters) && letters.length
    ? [...new Set(letters.filter((l) => AD_SLOT_LETTERS.includes(l)))]
    : pickAdLetters(topicId, cap);
  if (wanted.length > cap) {
    skipped.push(`보이는 글자 ${map.total}자라 광고는 최대 ${cap}개(요청 ${wanted.length}개).`);
    wanted = wanted.slice(0, cap);
  } else if (!cap) {
    skipped.push(`보이는 글자 ${map.total}자라 광고 한도가 0개입니다(${AD_ONE_SLOT_MIN_CHARS}자 미만).`);
  }
  if (!wanted.length) return {html: base, placed: [], skipped, visibleChars: map.total, zoneChars: zone.chars, cap};

  const clickables = clickableRanges(base);
  const candidates = findAdBoundaries(base).map((b) => ({...b, here: map.before(b.offset), ...clickableGaps(map, clickables, b.offset)}));
  const chosen = [];
  // 그 글자 자리에 혼자 놓을 수 있는 경계(자기 범위·글 전체 0.15·누르는 것과 100자)
  const fits = (letter, c) => {
    const rule = AD_DEPTH_RULES[letter];
    return c.depth >= Math.max(rule.min, AD_MIN_DEPTH) && c.depth <= rule.max && c.depthWhole >= AD_MIN_DEPTH
      && c.above >= AD_MIN_CHARS_FROM_CLICKABLE && c.below >= AD_MIN_CHARS_FROM_CLICKABLE;
  };
  const pick = (letter) => candidates
    .filter((c) => fits(letter, c) && chosen.every((p) => Math.abs(p.here - c.here) >= AD_MIN_CHARS_BETWEEN_ADS))
    .sort((a, b) => Math.abs(a.depth - AD_DEPTH_RULES[letter].target) - Math.abs(b.depth - AD_DEPTH_RULES[letter].target) || a.offset - b.offset)[0] || null;
  // ㉠ 두 글자는 경계 쌍 전체에서 목표와의 차이 합이 가장 작은 쌍을 고른다(같으면 앞쪽 쌍)
  const failed = [];
  const pairLetters = wanted.length === 2 ? [...wanted].sort((x, y) => AD_SLOT_LETTERS.indexOf(x) - AD_SLOT_LETTERS.indexOf(y)) : null; // allow-literal: 두 자리 쌍
  let bestPair = null;
  if (pairLetters) {
    const [l1, l2] = pairLetters;
    for (const c1 of candidates.filter((c) => fits(l1, c))) {
      for (const c2 of candidates.filter((c) => fits(l2, c))) {
        if (Math.abs(c1.here - c2.here) < AD_MIN_CHARS_BETWEEN_ADS) continue;
        const cost = Math.abs(c1.depth - AD_DEPTH_RULES[l1].target) + Math.abs(c2.depth - AD_DEPTH_RULES[l2].target);
        const key = [Math.min(c1.offset, c2.offset), Math.max(c1.offset, c2.offset)];
        const better = !bestPair || cost < bestPair.cost - 1e-9 || (Math.abs(cost - bestPair.cost) <= 1e-9 && (key[0] < bestPair.key[0] || (key[0] === bestPair.key[0] && key[1] < bestPair.key[1]))); // allow-literal: 부동소수 비교 오차
        if (better) bestPair = {cost, key, picks: [{...c1, letter: l1}, {...c2, letter: l2}]};
      }
    }
  }
  if (bestPair) {
    chosen.push(...bestPair.picks);
  } else {
    for (const letter of wanted) {
      const c = pick(letter);
      if (c) chosen.push({...c, letter}); else failed.push(letter);
    }
  }
  for (const letter of failed) {
    skipped.push(`자리 ${letter}: 깊이 ${AD_DEPTH_RULES[letter].min}~${AD_DEPTH_RULES[letter].max} 안에 안전한 경계(누르는 것과 ${AD_MIN_CHARS_FROM_CLICKABLE}자·다른 광고와 ${AD_MIN_CHARS_BETWEEN_ADS}자)가 없어 넣지 못함`);
    for (const spare of AD_SLOT_LETTERS) {
      if (wanted.includes(spare) || chosen.some((p) => p.letter === spare)) continue;
      const c = pick(spare);
      if (!c) continue;
      chosen.push({...c, letter: spare});
      skipped.push(`자리 ${letter} 대신 남은 자리 ${spare}로 놓음`);
      break;
    }
  }

  // 넣은 뒤 검사에 걸리면 그 광고만 빼고(뒤쪽부터) 이유를 남긴다. 처음부터 있던 문제(광고와 무관)는 광고 탓으로 보지 않는다.
  const baseIds = new Set(checkAdSlotSafety(base, {units}).map((p) => p.id));
  let current = [...chosen].sort((a, b) => a.offset - b.offset);
  let out = buildWithPlacements(base, current, units);
  for (;;) {
    const bad = checkAdSlotSafety(out, {units}).filter((p) => !baseIds.has(p.id));
    if (!bad.length || !current.length) break;
    const dropped = current.pop();
    skipped.push(`자리 ${dropped.letter} 뺌(안전 검사): ${bad.map((p) => p.text).join(' / ')}`);
    out = buildWithPlacements(base, current, units);
  }
  const placed = current.map((c) => ({
    letter: c.letter,
    name: units.units[c.letter].name,
    slot: units.units[c.letter].slot,
    depth: Number(c.depth.toFixed(3)), // allow-literal: 보고용 소수 3자리(읽기 구간 깊이)
    depthWhole: Number(c.depthWhole.toFixed(3)), // allow-literal: 보고용 소수 3자리(글 전체 깊이)
  }));
  return {html: out, placed, skipped, visibleChars: map.total, zoneChars: zone.chars, cap};
}

/** 이미 광고 상자가 있으면 그 글자들로 지우고 다시 놓는다(이어 읽기를 넣은 뒤 등). 없으면 그대로. */
export function reflowAdSlots(html, {blog, topicId, units} = {}) {
  const src = String(html ?? '');
  const letters = listAdSlotLetters(src);
  if (!letters.length) return {html: src, placed: [], skipped: [], reflowed: false};
  const res = injectAdSlots(src, {blog, topicId, units, letters});
  return {...res, reflowed: true};
}

// ---------------------------------------------------------------- 글 읽기 · 기록 (명령 줄)

async function readJsonFile(file, fallback) {
  try {
    return JSON.parse(await readFile(file, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT' && fallback !== undefined) return fallback;
    throw err;
  }
}

const postsFile = (projectDir, blog) => path.join(projectDir, 'data', 'blog', `${blog}-posts.json`);

async function loadBlogConfig(projectDir, blog) {
  const cfg = await readJsonFile(path.join(projectDir, 'data', 'blog', 'blogs.json'));
  const entry = cfg?.[blog];
  if (!entry?.blogId || !entry?.url) throw new Error(`data/blog/blogs.json에 ${blog} 블로그의 blogId·url이 없습니다.`);
  return {blogId: String(entry.blogId), blogHost: new URL(entry.url).host.toLowerCase()};
}

async function bloggerFetch(fetchImpl, url, init, what) {
  const res = await fetchImpl(url, init);
  if (!res?.ok) {
    let detail = '';
    try { detail = await res.text(); } catch { /* ignore */ }
    throw new Error(`${what} 실패(HTTP ${res?.status ?? 'no-status'})${detail ? `: ${detail.slice(0, 200)}` : ''}`); // allow-literal: 오류 글 길이
  }
  return res.json();
}

async function saveAdsRecord(projectDir, blog, topicId, record) {
  const file = postsFile(projectDir, blog);
  const raw = await readFile(file, 'utf8');
  const eol = raw.includes('\r\n') ? '\r\n' : '\n';
  const posts = JSON.parse(raw);
  const idx = posts.findIndex((p) => p?.topicId === topicId);
  if (idx < 0) throw new Error(`${blog} 글 기록에서 ${topicId}를 찾지 못했습니다.`);
  posts[idx] = {...posts[idx], ads: record};
  const text = JSON.stringify(posts, null, 2).replace(/\n/g, eol) + (raw.endsWith('\n') ? eol : '');
  await writeFile(file, text, 'utf8');
}

/** 초안 본문(+ 이어 읽기 미리보기가 초안보다 새로우면 그 파일)을 읽는다. 쓰기 없음. */
async function loadRenderBody({blog, topicId, projectDir}) {
  const {loadBodyForPreview} = await import('./next-read.mjs');
  const posts = await readJsonFile(postsFile(projectDir, blog), []);
  const body = await loadBodyForPreview({blog, topicId, projectDir, posts});
  const draftFile = path.join(projectDir, body.source);
  const nextReadFile = path.join(projectDir, 'output', 'blog', 'preview', `${topicId}.next-read.html`);
  try {
    const [d, n] = await Promise.all([stat(draftFile), stat(nextReadFile)]);
    if (n.mtimeMs > d.mtimeMs) return {html: await readFile(nextReadFile, 'utf8'), own: body.own, source: `output/blog/preview/${topicId}.next-read.html`};
  } catch { /* 이어 읽기 미리보기가 없으면 초안 그대로 */ }
  return {html: body.html, own: body.own, source: body.source};
}

function summarizePlan(res, html, units, extra = {}) {
  return {
    ...extra,
    visibleChars: res.visibleChars,
    zoneChars: res.zoneChars,
    cap: res.cap,
    placed: measureAdSlots(res.html, units),
    skipped: res.skipped,
    problems: checkAdSlotSafety(res.html, {units}),
    charDelta: res.html.length - html.length,
  };
}

/** 쓰기 없음: 초안 본문으로 고른 글자·깊이·가장 가까운 누르는 것까지 글자 수. */
export async function planAdSlotsForTopic({blog, topicId, projectDir = PROJECT_DIR} = {}) {
  const units = loadAdUnits(blog, projectDir);
  const {html, source} = await loadRenderBody({blog, topicId, projectDir});
  const res = injectAdSlots(html, {blog, topicId, units});
  return summarizePlan(res, html, units, {blog, topicId, source});
}

/** 미리보기만 만든다. 결과 파일: output/blog/preview/<id>.ads.html */
export async function renderAdSlotsPreview({blog, topicId, projectDir = PROJECT_DIR, previewDir} = {}) {
  const units = loadAdUnits(blog, projectDir);
  const {html, source} = await loadRenderBody({blog, topicId, projectDir});
  const res = injectAdSlots(html, {blog, topicId, units});
  const dir = previewDir || path.join(projectDir, 'output', 'blog', 'preview');
  await mkdir(dir, {recursive: true});
  const previewPath = path.join(dir, `${topicId}.ads.html`);
  await writeFile(previewPath, res.html, 'utf8');
  return {previewPath, ...summarizePlan(res, html, units, {blog, topicId, source})};
}

async function readBloggerPost({blog, post, projectDir, fetchImpl, token}) {
  const {blogId} = await loadBlogConfig(projectDir, blog);
  const postUrl = `${BLOGGER_API_BASE}/blogs/${encodeURIComponent(blogId)}/posts/${encodeURIComponent(post.postId)}`;
  const headers = {Authorization: `Bearer ${token}`};
  try {
    const current = await bloggerFetch(fetchImpl, `${postUrl}?fetchBodies=true`, {headers}, 'Blogger 글 읽기');
    return {postUrl, original: String(current?.content ?? '')};
  } catch (err) {
    // 예약 글은 글 번호로 바로 읽으면 404가 난다(12/12 실측: 영어 ep38·ep36). 예약 목록(status=scheduled)에서 찾아 읽는다.
    if (!String(err.message).includes('HTTP 404')) throw err;
    const listUrl = `${BLOGGER_API_BASE}/blogs/${encodeURIComponent(blogId)}/posts?status=scheduled&fetchBodies=true&maxResults=${SCHEDULED_LIST_MAX}`;
    const list = await bloggerFetch(fetchImpl, listUrl, {headers}, 'Blogger 예약 글 목록 읽기');
    const found = (list?.items || []).find((item) => String(item?.id) === String(post.postId));
    if (!found) throw err;
    return {postUrl, original: String(found.content ?? ''), fromScheduledList: true};
  }
}

const postsWithId = (posts) => (Array.isArray(posts) ? posts : []).filter((p) => p?.topicId && typeof p.postId === 'string' && p.postId);

/** 쓰기 없음: 기록에 postId가 있는 모든 글(공개·예약)을 블로거에서 읽어 같은 표를 만든다. */
export async function planAllAdSlots({blog, projectDir = PROJECT_DIR, fetchImpl = fetch, token} = {}) {
  if (!token) throw new Error('Blogger 인증 토큰이 필요합니다.');
  const units = loadAdUnits(blog, projectDir);
  const posts = postsWithId(await readJsonFile(postsFile(projectDir, blog), []));
  const rows = [];
  for (const post of posts) {
    try {
      const {original} = await readBloggerPost({blog, post, projectDir, fetchImpl, token});
      const res = injectAdSlots(original, {blog, topicId: post.topicId, units});
      rows.push(summarizePlan(res, original, units, {topicId: post.topicId, status: post.status || 'live', hadAds: listAdSlotLetters(original)}));
    } catch (err) { // 글 하나를 못 읽어도 나머지 표는 만든다
      rows.push({topicId: post.topicId, status: post.status || 'live', error: err.message.split('\n')[0]});
    }
  }
  return rows;
}

/**
 * 이미 올린 글(공개·예약 모두)에 광고를 넣는다. 기본은 미리보기만이고, confirm이 있을 때만 블로거 글 `content` 한 칸을 PATCH로 바꾼다.
 * 검사에 걸리면 어떤 경우에도 PATCH하지 않는다. 성공하면 글 기록에 ads: {letters, at}을 남긴다.
 */
export async function applyAdSlots({
  blog, topicId, confirm = false, projectDir = PROJECT_DIR, now = new Date(), fetchImpl = fetch, token, previewDir,
} = {}) {
  if (!token) throw new Error('Blogger 인증 토큰이 필요합니다.');
  const units = loadAdUnits(blog, projectDir);
  const posts = await readJsonFile(postsFile(projectDir, blog), []);
  const own = posts.find((p) => p?.topicId === topicId);
  if (!own?.postId) throw new Error(`${blog} 글 기록에 ${topicId}의 postId가 없습니다.`);
  const {postUrl, original} = await readBloggerPost({blog, post: own, projectDir, fetchImpl, token});
  const existing = listAdSlotLetters(original);
  const res = injectAdSlots(original, {blog, topicId, units, ...(existing.length ? {letters: existing} : {})});

  const dir = previewDir || path.join(projectDir, 'output', 'blog', 'preview');
  await mkdir(dir, {recursive: true});
  const previewPath = path.join(dir, `${topicId}.ads.html`);
  await writeFile(previewPath, res.html, 'utf8');

  // 손으로 하는 반영은 엄격하다: 처음부터 있던 문제(예: 옛 숨김 광고)도 포함해 하나라도 걸리면 블로거에 아무것도 보내지 않는다.
  const summary = {topicId, patched: false, previewPath, ...summarizePlan(res, original, units)};
  const {problems} = summary;
  if (problems.length) return {...summary, ok: false};
  if (!res.placed.length) return {...summary, ok: true, nothingToAdd: true};
  if (!confirm) return {...summary, ok: true};
  if (!units.live) {
    // 실제 반영 스위치(12/12 메인 결정: 다른 AI 검사 1회 통과 뒤 메인이 켬)가 꺼져 있으면 블로거에 보내지 않는다.
    return {...summary, ok: false, liveOff: true, problems: [...problems, {id: 'ad-live-off', text: `data/blog/blogs.json의 ${blog}.adsense.inArticleLive가 true가 아니라 실제 블로그에 보내지 않았습니다(검사 통과 뒤 켬).`}]};
  }

  await bloggerFetch(fetchImpl, postUrl, {
    method: 'PATCH',
    headers: {Authorization: `Bearer ${token}`, 'Content-Type': 'application/json'},
    body: JSON.stringify({content: res.html}),
  }, 'Blogger 글 content 바꾸기');
  await saveAdsRecord(projectDir, blog, topicId, {letters: res.placed.map((p) => p.letter), at: (now instanceof Date ? now : new Date(now)).toISOString()});
  return {...summary, ok: true, patched: true};
}

/** 기록에 postId가 있는 모든 글에 같은 일을 한다(공개·예약 모두). confirm이 없으면 미리보기 파일과 바뀔 글자 수만. */
export async function applyAllAdSlots({blog, confirm = false, projectDir = PROJECT_DIR, now = new Date(), fetchImpl = fetch, token, previewDir} = {}) {
  const posts = postsWithId(await readJsonFile(postsFile(projectDir, blog), []));
  const results = [];
  for (const post of posts) {
    try {
      results.push(await applyAdSlots({blog, topicId: post.topicId, confirm, projectDir, now, fetchImpl, token, previewDir}));
    } catch (err) {
      results.push({topicId: post.topicId, ok: false, patched: false, error: err.message});
    }
  }
  return results;
}

// ---------------------------------------------------------------- 명령 줄

function parseArgs(argv) {
  const opts = {};
  for (const arg of argv) {
    const m = /^--([^=]+)(?:=(.*))?$/.exec(arg);
    if (m) opts[m[1]] = m[2] ?? true;
  }
  return opts;
}

const cell = (v) => (v === null || v === undefined ? '-' : String(v));

function formatTable(rows) {
  const head = ['글', '상태', '보이는 글자(전체/읽기 구간)', '한도', '고른 글자', '구간 깊이', '전체 깊이', '위로 누르는 것까지', '아래로 누르는 것까지', '못 넣음/문제'];
  const lines = rows.map((r) => {
    const placed = r.placed || [];
    return [
      r.topicId,
      r.status || '',
      `${cell(r.visibleChars)}/${cell(r.zoneChars)}`,
      cell(r.cap),
      placed.map((p) => p.letter).join('') || '(없음)',
      placed.map((p) => p.depth).join('/') || '-',
      placed.map((p) => p.depthWhole).join('/') || '-',
      placed.map((p) => cell(p.charsAbove)).join('/') || '-',
      placed.map((p) => cell(p.charsBelow)).join('/') || '-',
      [...(r.error ? [`읽기 오류: ${r.error}`] : []), ...(r.skipped || []), ...(r.problems || []).map((p) => `문제 ${p.id}`)].join(' | ') || '-',
    ];
  });
  return [head, ...lines].map((cols) => `| ${cols.join(' | ')} |`).join('\n');
}

export async function main(argv = process.argv.slice(2), {projectDir = PROJECT_DIR, log = console.log, fetchImpl = fetch} = {}) {
  const [command, ...rest] = argv;
  const opts = parseArgs(rest);
  const blog = opts.blog;
  const single = ['plan', 'render', 'apply'].includes(command);
  const all = ['plan-all', 'apply-all'].includes(command);
  const topicId = opts.topic;
  if ((!single && !all) || !['tech', 'english'].includes(blog) || (single && (!topicId || topicId === true))) {
    log('사용법: node scripts/blog/ad-slots.mjs plan|render|apply --blog=tech|english --topic=<id> [--confirm]\n        node scripts/blog/ad-slots.mjs plan-all|apply-all --blog=tech|english [--confirm] [--json]');
    return 1;
  }
  const now = typeof opts.now === 'string' ? new Date(opts.now) : new Date();
  if (command === 'plan') {
    log(JSON.stringify(await planAdSlotsForTopic({blog, topicId, projectDir}), null, 2));
    return 0;
  }
  if (command === 'render') {
    const res = await renderAdSlotsPreview({blog, topicId, projectDir});
    log(JSON.stringify(res, null, 2));
    return res.problems.length ? 1 : 0;
  }
  const {getBlogAccessToken} = await import('./google-auth.mjs');
  const token = await getBlogAccessToken({projectDir});
  if (!token) {
    log('Blogger 인증 토큰이 없거나 갱신에 실패했습니다.');
    return 1;
  }
  if (command === 'plan-all') {
    const rows = await planAllAdSlots({blog, projectDir, fetchImpl, token});
    log(opts.json ? JSON.stringify(rows, null, 2) : formatTable(rows));
    return 0;
  }
  if (command === 'apply') {
    const res = await applyAdSlots({blog, topicId, confirm: opts.confirm === true, projectDir, now, fetchImpl, token});
    log(JSON.stringify(res, null, 2));
    return res.ok ? 0 : 1;
  }
  const results = await applyAllAdSlots({blog, confirm: opts.confirm === true, projectDir, now, fetchImpl, token});
  log(opts.json ? JSON.stringify(results, null, 2) : formatTable(results.map((r) => ({...r, status: r.error ? `오류: ${r.error}` : (r.patched ? '올림' : (r.ok ? '미리보기' : '검사 실패'))}))));
  return results.every((r) => r.ok) ? 0 : 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then((code) => { process.exitCode = code; }).catch((err) => {
    console.error(err.message);
    process.exitCode = 1;
  });
}
