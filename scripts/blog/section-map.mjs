// 블로그 글 구간 지도(2026-12-14 묶음 3 · 3-2): 글의 어느 구간이 문서 전체 높이의 몇 %에서 시작하는지 잰다.
// 글에 이름표를 새로 넣지 않는다. 이미 있는 모양(<h2>·표·영상·과외방·접이식·제품 상자·광고 자리·이어 읽기·출처·댓글)으로 구분한다.
// 실제 공개 글을 휴대폰(폭 400 + 휴대폰 UA → 블로거가 ?m=1로 보냄)·PC(폭 1400)로 열어 잰다. 잴 때 광고·클래리티·구글 분석 요청은 막는다
// (우리 점검 방문이 Clarity 숫자에 섞이지 않게, bug-20261212-9).
// 결과는 data/blog/section-maps.json: {blogs: {tech|english: {<topicId>: {url, measuredAt, mobile: {...}, pc: {...}}}}}.
// "스크롤 깊이 %가 문서 높이 대비"라는 건 가설이다(Clarity 문서에 정의가 없음). 그래서 읽는 쪽도 가설 표시를 붙인다.

import {existsSync} from 'node:fs';
import {mkdir, readFile, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {isPublicPost} from './next-read.mjs';

export const SECTION_MAPS_REL = 'data/blog/section-maps.json';
export const SECTION_STALE_DAYS = 7; // allow-literal: 지도를 다시 재는 주기(7일)
export const SECTION_SETTLE_MS = 1200; // allow-literal: 페이지가 자리를 잡을 때까지 기다리는 시간
const DAY_MS = 24 * 60 * 60 * 1000; // allow-literal: 하루 밀리초
const H2_LABEL_MAX = 24; // allow-literal: 소제목 이름 최대 글자 수
const PCT_SCALE = 10; // allow-literal: 소수 첫째 자리까지 반올림

export const SECTION_KINDS = Object.freeze(['body-start', 'hero', 'h2', 'table', 'video', 'study', 'quiz', 'product', 'ad', 'next-inline', 'next-end', 'sources', 'body-end', 'comments']);

const KIND_NAMES = Object.freeze({
  'body-start': '본문 시작',
  hero: '대표 그림',
  h2: '소제목',
  table: '비교표',
  video: '영상',
  study: '과외방',
  quiz: '접이식 퀴즈',
  product: '제품 상자',
  ad: '광고 자리',
  'next-inline': '글 속 이어 읽기',
  'next-end': '글 끝 이어 읽기',
  sources: '참고 자료',
  'body-end': '본문 끝',
  comments: '댓글',
});

export const VIEWPORTS = Object.freeze({
  mobile: {width: 400, height: 860, userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-S921N) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36', isMobile: true},
  pc: {width: 1400, height: 900, isMobile: false},
});

const BLOCK_RE = /(?:^|\s)(en-video-wrap|en-study-room|blog-product|blog-sources|blog-ad-slot|next-read-inline|next-read|post-body|__body-end)(?:\s|$)/;

const roundPct = (px, docHeight) => Math.round((px / docHeight) * 100 * PCT_SCALE) / PCT_SCALE;

/** 브라우저에서 뽑은 요소 목록 [{tag, className, id, adPos, text, topPx}] + 문서 높이 → [{kind, label, topPct}] (위에서 아래 순서). */
export function classifySectionElements(list, docHeight) {
  if (!Number.isFinite(docHeight) || docHeight <= 0) throw new Error('classifySectionElements: 문서 높이가 필요합니다.');
  const out = [];
  let heroSeen = false;
  (Array.isArray(list) ? list : []).forEach((el, order) => {
    if (!el || !Number.isFinite(el.topPx)) return;
    const tag = String(el.tag || '').toUpperCase();
    const cls = String(el.className || '');
    const m = cls.match(BLOCK_RE);
    const block = m ? m[1] : null;
    let kind = null;
    let label = null;
    if (block === 'post-body') kind = 'body-start';
    else if (block === '__body-end') kind = 'body-end';
    else if (block === 'en-video-wrap') kind = 'video';
    else if (block === 'en-study-room') kind = 'study';
    else if (block === 'blog-product') kind = 'product';
    else if (block === 'blog-sources') kind = 'sources';
    else if (block === 'next-read-inline') kind = 'next-inline';
    else if (block === 'next-read') kind = 'next-end';
    else if (block === 'blog-ad-slot') { kind = 'ad'; label = el.adPos ? String(el.adPos) : null; }
    else if (el.id === 'comments' || /(?:^|\s)comments(?:\s|$)/.test(cls)) kind = 'comments';
    else if (tag === 'IMG') { if (!heroSeen) { heroSeen = true; kind = 'hero'; } }
    else if (tag === 'H2') {
      kind = 'h2';
      const text = String(el.text || '').replace(/\s+/g, ' ').trim();
      label = text.length > H2_LABEL_MAX ? `${text.slice(0, H2_LABEL_MAX)}…` : text;
    } else if (tag === 'TABLE') kind = 'table';
    else if (tag === 'IFRAME') kind = 'video';
    else if (tag === 'DETAILS') kind = 'quiz';
    if (!kind) return;
    out.push({kind, label, topPct: roundPct(el.topPx, docHeight), order});
  });
  out.sort((a, b) => a.topPct - b.topPct || a.order - b.order);
  return out.map(({kind, label, topPct}) => ({kind, label, topPct}));
}

/** 구간 이름(사람이 읽는 글): 소제목은 글자, 광고는 자리 글자, 나머지는 종류 이름. */
export function sectionName(section) {
  if (!section) return null;
  if (section.kind === 'h2' && section.label) return section.label;
  const base = KIND_NAMES[section.kind] || section.kind;
  return section.kind === 'ad' && section.label ? `${base} ${section.label}` : base;
}

/** 스크롤 깊이 %를 구간 이름으로: 시작 위치가 깊이 이하인 마지막 구간까지 읽었고, 그다음 구간이 다음 것. */
export function describeReach(scrollPct, sections) {
  const list = Array.isArray(sections) ? sections : [];
  if (!Number.isFinite(scrollPct) || !list.length) return {scrollPct: Number.isFinite(scrollPct) ? scrollPct : null, reached: null, next: null, text: null};
  let reached = null;
  let next = null;
  for (const s of list) {
    if (s.topPct <= scrollPct) reached = s;
    else { next = s; break; }
  }
  const reachedText = reached ? `'${sectionName(reached)}' 구간까지` : '본문 시작 전';
  const nextText = next ? `, 다음 ${sectionName(next)} ${next.topPct}%` : ', 다음 구간 없음';
  return {scrollPct, reached, next, text: `${scrollPct}%: ${reachedText}${nextText}`};
}

/** 소제목 묶음 중 '첫 답 구간'이 끝나는 위치(두 번째 소제목의 시작). 소제목이 둘 미만이면 null. */
export function firstAnswerEndPct(sections) {
  const h2 = (sections || []).filter((s) => s.kind === 'h2');
  return h2.length >= 2 ? h2[1].topPct : null;
}

// ---- 실제 화면 재기 -------------------------------------------------------------------------

async function loadChromium() {
  try { return (await import('playwright')).chromium; } catch { /* 아래 playwright-core로 */ }
  return (await import('playwright-core')).chromium;
}

const BLOCK_SELECTOR = 'h2, table, .en-video-wrap, iframe, .en-study-room, details, .blog-product, .blog-ad-slot, .next-read-inline, section.next-read, .blog-sources';
const NESTED_PARENT_SELECTOR = '.en-video-wrap, .en-study-room, .blog-product, .blog-sources, section.next-read, .blog-ad-slot';

/** 페이지 안에서 돌아가는 요소 뽑기(문서 높이와 요소 위치 px). 안쪽 요소(영상 상자 속 iframe 등)는 바깥 상자로 센다. */
function extractInPage({blockSelector, nestedParentSelector}) {
  const docHeight = document.documentElement.scrollHeight;
  const top = (el) => el.getBoundingClientRect().top + window.scrollY;
  const body = document.querySelector('.post-body');
  if (!body) return {docHeight, finalUrl: location.href, missing: '.post-body'};
  const list = [{tag: body.tagName, className: 'post-body', topPx: top(body)}];
  const img = body.querySelector('img');
  if (img) list.push({tag: 'IMG', className: '', topPx: top(img)});
  for (const el of body.querySelectorAll(blockSelector)) {
    const parent = el.parentElement && el.parentElement.closest(nestedParentSelector);
    if (parent && parent !== el) continue;
    if (el.tagName === 'DETAILS' && el.parentElement && el.parentElement.closest('details')) continue;
    list.push({tag: el.tagName, className: typeof el.className === 'string' ? el.className : '', adPos: el.dataset ? el.dataset.adPos || null : null, text: el.tagName === 'H2' ? el.textContent : '', topPx: top(el)});
  }
  list.push({tag: 'DIV', className: '__body-end', topPx: body.getBoundingClientRect().bottom + window.scrollY});
  const cm = document.querySelector('#comments, .comments');
  if (cm) list.push({tag: cm.tagName, className: typeof cm.className === 'string' ? cm.className : '', id: cm.id || '', topPx: top(cm)});
  return {docHeight, finalUrl: location.href, list};
}

/** 실제 공개 글 한 편을 한 기기 크기로 열어 구간 지도를 잰다. viewport: 'mobile' | 'pc' | {width, height, userAgent?, isMobile?} */
export async function measureSectionMap({url, viewport = 'mobile', chromium = null, settleMs = SECTION_SETTLE_MS} = {}) {
  const vp = typeof viewport === 'string' ? VIEWPORTS[viewport] : viewport;
  if (!vp) throw new Error(`알 수 없는 화면 크기: ${viewport}`);
  const engine = chromium || await loadChromium();
  const browser = await engine.launch({headless: true});
  try {
    const ctx = await browser.newContext({
      viewport: {width: vp.width, height: vp.height},
      ...(vp.userAgent ? {userAgent: vp.userAgent} : {}),
      ...(vp.isMobile ? {isMobile: true, hasTouch: true} : {}),
    });
    const page = await ctx.newPage();
    await page.route(/googlesyndication|doubleclick|googleads|adservice|clarity\.ms|google-analytics|googletagmanager/, (route) => route.abort());
    await page.goto(url, {waitUntil: 'load'});
    await page.waitForTimeout(settleMs);
    const r = await page.evaluate(extractInPage, {blockSelector: BLOCK_SELECTOR, nestedParentSelector: NESTED_PARENT_SELECTOR});
    if (r.missing) throw new Error(`${r.missing}을(를) 찾지 못했습니다(열린 주소 ${r.finalUrl})`);
    const sections = classifySectionElements(r.list, r.docHeight);
    return {measuredAt: new Date().toISOString(), requestedUrl: url, finalUrl: r.finalUrl, mobileUrl: /[?&]m=1\b/.test(r.finalUrl), docHeight: r.docHeight, sections};
  } finally {
    await browser.close();
  }
}

// ---- 지도 파일 --------------------------------------------------------------------------------

const BLOG_POST_FILES = Object.freeze({tech: 'tech-posts.json', english: 'english-posts.json'});

export async function readSectionMaps(projectDir) {
  const file = path.join(projectDir, SECTION_MAPS_REL);
  if (!existsSync(file)) return {blogs: {}};
  try {
    const j = JSON.parse((await readFile(file, 'utf8')).replace(/^﻿/, ''));
    return j && typeof j === 'object' && j.blogs ? j : {blogs: {}};
  } catch { return {blogs: {}}; }
}

async function readPosts(projectDir, blog) {
  try { return JSON.parse((await readFile(path.join(projectDir, 'data', 'blog', BLOG_POST_FILES[blog]), 'utf8')).replace(/^﻿/, '')); } catch { return []; }
}

const toMs = (now) => (now instanceof Date ? now.getTime() : typeof now === 'number' ? now : Date.parse(now));

/**
 * 공개 글 중 지도가 없거나 staleDays(기본 7일)가 지난 것만 다시 잰다. topic을 주면 그 글만, 낡음과 상관없이 잰다.
 * measure는 시험용으로 바꿔 끼울 수 있다(기본: 실제 화면). 한 글이 실패해도 다음 글을 계속하고 failed에 이유를 남긴다.
 */
export async function measureStaleMaps({projectDir = process.cwd(), now = Date.now(), staleDays = SECTION_STALE_DAYS, blogs = ['tech', 'english'], topic = null, measure = measureSectionMap} = {}) {
  const nowMs = toMs(now);
  const maps = await readSectionMaps(projectDir);
  const result = {measured: 0, fresh: 0, failed: [], measuredTopics: []};
  for (const blog of blogs) {
    const posts = await readPosts(projectDir, blog);
    for (const post of posts) {
      if (!post?.topicId || !isPublicPost(post, new Date(nowMs))) continue;
      if (topic && post.topicId !== topic) continue;
      const have = maps.blogs?.[blog]?.[post.topicId];
      const age = have?.measuredAt ? nowMs - Date.parse(have.measuredAt) : Infinity;
      if (!topic && have && age < staleDays * DAY_MS) { result.fresh += 1; continue; }
      const entry = {url: post.url, measuredAt: new Date(nowMs).toISOString()};
      try {
        for (const device of ['mobile', 'pc']) entry[device] = await measure({url: post.url, viewport: device});
        maps.blogs[blog] = {...(maps.blogs[blog] || {}), [post.topicId]: entry};
        result.measured += 1;
        result.measuredTopics.push(`${blog}:${post.topicId}`);
      } catch (err) {
        result.failed.push({blog, topicId: post.topicId, reason: String(err?.message || err).slice(0, 200)}); // allow-literal: 이유 글자 수 제한
      }
    }
  }
  if (result.measured) {
    await mkdir(path.join(projectDir, 'data', 'blog'), {recursive: true});
    await writeFile(path.join(projectDir, SECTION_MAPS_REL), `${JSON.stringify(maps, null, 1)}\n`);
  }
  result.maps = maps;
  return result;
}
