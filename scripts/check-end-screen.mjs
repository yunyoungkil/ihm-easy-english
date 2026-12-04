// 롱폼 끝 화면 자리 검사 (2026-12-04 사용자 결정: "끝 화면 자리 + 바탕 허용").
// 유튜브 끝 화면(다음 영상·구독)은 마지막 5~20초에 화면 위에 덮인다. 그 자리에 우리 글자·그림이 있으면 가려지거나 겹친다.
// 규칙:
//   - 롱폼(가로 화면)은 마지막 10초에 끝 화면 자리를 class="end-slot" 요소로 표시한다(위치·크기는 편마다 자유, EP38 방식).
//   - 마지막 10초 동안 그 자리와 겹치는 글자·그림·색 상자가 있으면 렌더 전에 막는다.
//   - 앞 장면에서 이어지는 화면 전체 바탕(화면의 85% 이상을 덮는 요소)은 바탕으로 보고 통과시킨다.
//   - 자리 표시가 하나도 없으면 막는다(어디를 비울지 정하지 않은 것).
// 쇼츠(세로 화면)는 끝 화면이 없어 보지 않는다.
// 사용법: node scripts/check-end-screen.mjs <프로젝트 폴더> [--json]
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import {pathToFileURL, fileURLToPath} from 'node:url';
import {findChrome, findHyperframesDist, readScreenSize} from './check-text-layout.mjs';

export const END_WINDOW_SECONDS = 10; // allow-literal: 유튜브 끝 화면은 마지막 5~20초, 우리 규칙은 마지막 10초
export const END_SAMPLE_OFFSETS = [10, 7, 4, 1.5, 0.3]; // allow-literal: 끝에서 몇 초 앞을 볼지
export const BACKGROUND_COVER_RATIO = 0.85; // allow-literal: 화면의 85% 이상을 덮으면 바탕으로 본다
export const OVERLAP_TOLERANCE_PX = 4; // allow-literal: 테두리 맞닿음 정도의 겹침은 무시
export const MIN_ITEM_OPACITY = 0.15; // allow-literal: 거의 안 보이는 요소는 건너뜀

const intersect = (a, b) => {
  const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return w > OVERLAP_TOLERANCE_PX && h > OVERLAP_TOLERANCE_PX ? {w, h} : null;
};

/** 한 시각의 자리·요소로 문제를 고른다(순수 함수, 시험용). */
export function judgeEndScreen({slots = [], items = [], screen, time}) {
  if (!slots.length) return [{time, kind: 'no-end-slot', detail: '끝 화면 자리 표시(class="end-slot")가 없습니다 — 마지막 10초에 다음 영상·구독이 놓일 자리를 정해 표시하고 비워 두세요'}];
  const screenArea = screen.width * screen.height;
  const issues = [];
  for (const it of items) {
    const r = it.rect;
    const area = Math.max(0, r.right - r.left) * Math.max(0, r.bottom - r.top);
    if (area >= screenArea * BACKGROUND_COVER_RATIO) continue; // 화면 전체 바탕
    for (const s of slots) {
      if (intersect(r, s)) {
        issues.push({time, kind: 'end-slot-overlap', detail: `${it.kind === 'text' ? `글자 "${String(it.text || '').slice(0, 30)}"` : `그림·상자(${it.selector})`}가 끝 화면 자리와 겹칩니다`});
        break;
      }
    }
  }
  return issues;
}

// 페이지 안에서 실행: 끝 화면 자리와, 보이는 글자·그림·색 상자를 모은다.
function collectInPage({minOpacity}) {
  const rectOf = (el) => { const b = el.getBoundingClientRect(); return {left: b.left, top: b.top, right: b.right, bottom: b.bottom}; };
  const visible = (el) => {
    let o = 1;
    for (let c = el; c && c.nodeType === 1; c = c.parentElement) {
      const cs = getComputedStyle(c);
      if (cs.display === 'none' || cs.visibility === 'hidden') return false;
      o *= Number(cs.opacity);
    }
    return o >= minOpacity;
  };
  const sel = (el) => el.id ? `#${el.id}` : `${el.tagName.toLowerCase()}${[...el.classList].slice(0, 2).map((c) => `.${c}`).join('')}`;
  const slotEls = [...document.querySelectorAll('.end-slot')].filter(visible);
  const inSlot = (el) => slotEls.some((s) => s === el || s.contains(el) || el.contains(s));
  const slots = slotEls.map(rectOf).filter((r) => r.right > r.left && r.bottom > r.top);
  const items = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!n.nodeValue.trim() || !el || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(el.tagName) || inSlot(el) || !visible(el)) continue;
    const range = document.createRange();
    range.selectNodeContents(n);
    const b = range.getBoundingClientRect();
    if (b.width && b.height) items.push({kind: 'text', text: n.nodeValue.trim(), selector: sel(el), rect: {left: b.left, top: b.top, right: b.right, bottom: b.bottom}});
  }
  for (const el of document.body.querySelectorAll('*')) {
    if (inSlot(el) || !visible(el)) continue;
    const cs = getComputedStyle(el);
    const media = ['IMG', 'VIDEO', 'CANVAS', 'svg'].includes(el.tagName);
    const painted = cs.backgroundImage !== 'none' || (cs.backgroundColor && !/rgba\(\d+, \d+, \d+, 0\)|transparent/.test(cs.backgroundColor));
    if (!media && !painted) continue;
    const r = rectOf(el);
    if (r.right - r.left < 2 || r.bottom - r.top < 2) continue;
    items.push({kind: 'graphic', selector: sel(el), rect: r});
  }
  return {slots, items};
}

/** 프로젝트의 마지막 10초를 브라우저로 열어 끝 화면 자리를 검사한다. 쇼츠는 {skipped: true}. */
export async function checkEndScreen(projectDir) {
  const dir = path.resolve(projectDir);
  if (!fs.existsSync(path.join(dir, 'index.html'))) throw new Error(`index.html이 없다: ${dir}`);
  const dist = findHyperframesDist();
  const bundleFile = fs.readdirSync(dist).find((f) => f.startsWith('bundleWithLocalizedFonts-'));
  const {bundleWithLocalizedFonts} = await import(pathToFileURL(path.join(dist, bundleFile)).href);
  const html = await bundleWithLocalizedFonts(dir);
  const screen = readScreenSize(html);
  if (screen.height >= screen.width) return {skipped: true, reason: '세로 화면(쇼츠)은 끝 화면이 없어 보지 않음', issues: [], times: []};
  const {chromium} = await import('playwright-core');
  const server = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0]);
    if (u === '/' || u === '/index.html') { r.setHeader('content-type', 'text/html; charset=utf-8'); return r.end(html); }
    const f = path.join(dir, u);
    if (!f.startsWith(dir)) { r.statusCode = 403; return r.end(); }
    fs.readFile(f, (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.end(d); });
  });
  await new Promise((res) => server.listen(0, '127.0.0.1', res));
  const browser = await chromium.launch({executablePath: findChrome()});
  try {
    const page = await browser.newPage({viewport: screen});
    await page.goto(`http://127.0.0.1:${server.address().port}/`);
    await page.waitForFunction(() => window.__player && typeof window.__player.renderSeek === 'function', null, {timeout: 60000}); // allow-literal: 준비 대기 한도(ms)
    await page.evaluate(() => document.fonts.ready);
    const total = await page.evaluate(() => Number((document.querySelector('[data-composition-id="main"]') || document.querySelector('[data-composition-id]'))?.getAttribute('data-duration')) || 0);
    if (!total) throw new Error('전체 길이(data-duration)를 못 읽었다');
    const times = END_SAMPLE_OFFSETS.filter((o) => o <= Math.min(END_WINDOW_SECONDS, total)).map((o) => Math.round((total - o) * 100) / 100);
    const issues = [];
    for (const t of times) {
      await page.evaluate((x) => window.__player.renderSeek(x), t);
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const {slots, items} = await page.evaluate(collectInPage, {minOpacity: MIN_ITEM_OPACITY});
      issues.push(...judgeEndScreen({slots, items, screen, time: t}));
    }
    const seen = new Set();
    return {skipped: false, times, issues: issues.filter((i) => (seen.has(i.kind + i.detail) ? false : seen.add(i.kind + i.detail)))};
  } finally {
    await browser.close();
    server.close();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const args = process.argv.slice(2);
  const dirArg = args.find((a) => !a.startsWith('--'));
  if (!dirArg) { console.error('사용법: node scripts/check-end-screen.mjs <프로젝트 폴더> [--json]'); process.exit(2); }
  const res = await checkEndScreen(dirArg);
  if (args.includes('--json')) console.log(JSON.stringify(res, null, 2));
  else if (res.skipped) console.log(`건너뜀: ${res.reason}`);
  else console.log(res.issues.length ? res.issues.map((i) => `❌ ${i.time}초 ${i.detail}`).join('\n') : `✅ 끝 화면 자리 비어 있음 (${res.times.join(', ')}초 확인)`);
  process.exit(res.issues.length ? 1 : 0);
}
