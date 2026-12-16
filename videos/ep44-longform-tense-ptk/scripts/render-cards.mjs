// EP44 롱폼(영어 된소리 2가지 자리) 시트용 썸네일 3종 + 200px 미리보기 + 대표 컷 6장 + 비교판 2장을 HTML/SVG로 그려 Playwright Chromium으로 찍는다.
// 실행: node videos/ep44-longform-tense-ptk/scripts/render-cards.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { ID } from './cuts.mjs';

const repo = decodeURIComponent(new URL('../../../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, '');
const require = createRequire(path.join(repo, 'package.json'));
const { chromium } = require('playwright');

const content = JSON.parse(fs.readFileSync(new URL('./content.json', import.meta.url), 'utf8').replace(/^\uFEFF/, ''));

const OUT = path.join(repo, 'data/youtube/transform-sheets/images', ID);
const REF = path.join(repo, 'public/reference/benchmark', ID);
const TMP_HTML = path.join(OUT, 'raw', '_render-tmp.html');
const fileUrl = (p) => 'file:///' + p.replace(/\\/g, '/');
const FONT = (f) => fileUrl(path.join(repo, 'public/fonts/google', f));

for (const d of [path.join(OUT, 'cuts'), path.join(OUT, 'raw'), REF]) {
  fs.mkdirSync(d, { recursive: true });
}

const PAPER = '#F6F2E9';
const INK = '#14181F';
const MUTED = '#565E6B';
const BLUE = '#1B5FD9';
const BLUE_BG = '#E6F0FF';
const RED = '#D93829';
const RED_BG = '#FDECEB';
const YELLOW = '#F4C430';
const YELLOW_BG = '#FFF6D1';
const AMBER = '#D97706';
const AMBER_BG = '#FEF3C7';
const GREEN = '#16A34A';

const escapeHtml = (s) => String(s ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const baseCss = `
@font-face{font-family:'GothicA1';src:url('${FONT('GothicA1-Black.ttf')}');font-weight:900}
@font-face{font-family:'Plex';src:url('${FONT('IBMPlexSansKR-Bold.ttf')}');font-weight:700}
@font-face{font-family:'PlexMed';src:url('${FONT('IBMPlexSansKR-Medium.ttf')}');font-weight:500}
@font-face{font-family:'Gaegu';src:url('${FONT('Gaegu-Bold.ttf')}');font-weight:700}
@font-face{font-family:'Outfit';src:url('${FONT('Outfit-VF.ttf')}');font-weight:100 900}
@font-face{font-family:'Archivo';src:url('${FONT('ArchivoBlack-Regular.ttf')}');font-weight:400}
*{box-sizing:border-box;margin:0;padding:0}
body{background:#000;overflow:hidden}
.canvas{position:relative;width:1280px;height:720px;overflow:hidden;background:${PAPER};color:${INK}}
.dot-grid{position:absolute;inset:0;background-image:radial-gradient(#D5CFC2 1.4px,transparent 1.4px);background-size:18px 18px;opacity:0.55;pointer-events:none}
.card{background:#FFFFFF;border:2px solid ${INK};box-shadow:6px 6px 0 ${INK};border-radius:16px}
.chip{display:inline-flex;align-items:center;gap:10px;background:#FFFFFF;border:2px solid ${INK};box-shadow:4px 4px 0 ${INK};border-radius:999px;padding:8px 22px;font-family:'Plex';font-weight:700;font-size:30px;line-height:1.1;white-space:nowrap}
.chapter-chip{position:absolute;left:48px;top:24px;z-index:5}
.sub-bar{position:absolute;left:0;bottom:0;width:1280px;height:82px;background:${INK};display:flex;align-items:center;justify-content:center;padding:0 36px;z-index:5}
.sub-text{font-family:'Plex';font-weight:700;font-size:42px;line-height:1.1;letter-spacing:-0.02em;color:#FFFFFF;white-space:nowrap}
`;

const pageWrap = (inner, extraCss = '') =>
  `<!doctype html><html><head><meta charset="utf-8"><style>${baseCss}${extraCss}</style></head><body><div class="canvas">${inner}</div></body></html>`;

// 선형 SVG 아이콘들 (OS 이모지 금지)
const markSvg = (type, size, color) => {
  const sw = +(size * 0.16).toFixed(1);
  if (type === 'ok') {
    const c = color || GREEN;
    const d = `M ${(size * 0.16).toFixed(1)} ${(size * 0.54).toFixed(1)} L ${(size * 0.42).toFixed(1)} ${(size * 0.78).toFixed(1)} L ${(size * 0.85).toFixed(1)} ${(size * 0.24).toFixed(1)}`;
    return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="none" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;display:block"><path d="${d}" stroke="${INK}" stroke-width="${+(sw + 4).toFixed(1)}"/><path d="${d}" stroke="${c}" stroke-width="${sw}"/></svg>`;
  }
  const c = color || RED;
  const d = `M ${(size * 0.22).toFixed(1)} ${(size * 0.22).toFixed(1)} L ${(size * 0.78).toFixed(1)} ${(size * 0.78).toFixed(1)} M ${(size * 0.78).toFixed(1)} ${(size * 0.22).toFixed(1)} L ${(size * 0.22).toFixed(1)} ${(size * 0.78).toFixed(1)}`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="none" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;display:block"><path d="${d}" stroke="${c}" stroke-width="${sw}"/></svg>`;
};

const windSvg = (width = 112, height = 64, color = BLUE) => `
<svg width="${width}" height="${height}" viewBox="0 0 112 64" fill="none" style="flex-shrink:0;display:block">
  <path d="M8 18 H78 C90 18 96 10 88 4 C80 -1 73 7 78 13" stroke="${color}" stroke-width="5" stroke-linecap="round"/>
  <path d="M4 34 H96 C106 34 108 24 100 20" stroke="${color}" stroke-width="5" stroke-linecap="round"/>
  <path d="M12 50 H72 C84 50 88 58 80 62 C72 65 67 58 72 53" stroke="${color}" stroke-width="5" stroke-linecap="round"/>
</svg>`;

const lockBracketSvg = (width = 80, height = 64, color = RED) => `
<svg width="${width}" height="${height}" viewBox="0 0 80 64" fill="none" style="flex-shrink:0;display:block">
  <path d="M26 12 H12 V52 H26" stroke="${color}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M54 12 H68 V52 H54" stroke="${color}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="30" y="28" width="20" height="20" rx="4" fill="${color}" stroke="${INK}" stroke-width="3"/>
  <path d="M34 28 V21 C34 17.5 36.7 15 40 15 C43.3 15 46 17.5 46 21 V28" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>
</svg>`;

const lipsProfileSvg = (size = 128, color = INK) => `
<svg width="${size}" height="${size}" viewBox="0 0 120 120" fill="none" style="flex-shrink:0;display:block">
  <path d="M26 14 Q48 16 62 24 L84 42 Q88 47 78 51 L73 55 Q88 57 90 63 Q89 67 80 68 L75 69 L80 71 Q90 73 89 79 Q87 84 74 85 Q70 88 76 94 Q80 100 68 104 L42 110 Q16 96 14 62 Q14 28 26 14 Z" fill="#FBEAD8" stroke="${color}" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M66 45 Q71 42 75 46" stroke="${color}" stroke-width="3" stroke-linecap="round"/>
  <path d="M73 55 Q88 57 90 63 Q89 67 75 68 Q68 62 73 55 Z" fill="#F299A0" stroke="${color}" stroke-width="3.5" stroke-linejoin="round"/>
  <path d="M75 70 Q90 73 89 79 Q87 84 74 85 Q68 78 75 70 Z" fill="#F299A0" stroke="${color}" stroke-width="3.5" stroke-linejoin="round"/>
  <ellipse cx="78" cy="69" rx="5" ry="2.5" fill="${color}"/>
</svg>`;

const tissueDiagramSvg = (mode /* 'flutter' | 'still' */) => {
  const fingersClip = `
    <path d="M264 4 C272 16 278 24 286 28 C292 31 297 27 295 19 C293 11 287 6 283 4" fill="#FBEAD8" stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M316 4 C309 16 303 24 296 28 C292 30 289 27 291 20 C293 13 298 7 302 4" fill="#FBEAD8" stroke="${INK}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="282" y="23" width="16" height="9" rx="4" fill="${INK}"/>`;
  if (mode === 'flutter') {
    return `
    <svg width="460" height="205" viewBox="0 0 460 205" fill="none" style="display:block">
      <g transform="translate(10, 30)">${lipsProfileSvg(128)}</g>
      <path d="M126 76 C168 66 202 86 244 74" stroke="${BLUE}" stroke-width="6.5" stroke-linecap="round"/>
      <path d="M122 104 C170 96 210 112 258 98" stroke="${BLUE}" stroke-width="6.5" stroke-linecap="round"/>
      <path d="M130 132 C170 124 202 138 242 126" stroke="${BLUE}" stroke-width="6.5" stroke-linecap="round"/>
      <path d="M235 64 L249 73 L238 85" stroke="${BLUE}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M249 88 L263 97 L252 109" stroke="${BLUE}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M233 116 L247 125 L236 137" stroke="${BLUE}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M290 28 C304 82 332 132 366 174 Q392 168 402 150 Q412 134 428 134 C386 108 338 74 290 28 Z" fill="#FFFFFF" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M304 54 C334 94 360 124 394 148" stroke="#C5BEB0" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M318 46 C350 82 378 106 410 128" stroke="#C5BEB0" stroke-width="2.5" stroke-linecap="round"/>
      <path d="M288 158 A72 72 0 0 0 348 176" stroke="${BLUE}" stroke-width="4" stroke-dasharray="7 6" stroke-linecap="round"/>
      ${fingersClip}
    </svg>`;
  }
  return `
  <svg width="460" height="205" viewBox="0 0 460 205" fill="none" style="display:block">
    <g transform="translate(10, 30)">${lipsProfileSvg(128)}</g>
    <path d="M128 104 H208" stroke="${RED}" stroke-width="5" stroke-dasharray="7 7" stroke-linecap="round"/>
    <path d="M218 84 V124" stroke="${RED}" stroke-width="6" stroke-linecap="round"/>
    <path d="M284 28 C276 58 266 96 266 172 Q280 182 294 174 Q308 166 322 175 C322 96 310 58 296 28 Z" fill="#FFFFFF" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M286 46 C282 88 280 128 282 164" stroke="#C5BEB0" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M298 46 C304 88 306 128 304 162" stroke="#C5BEB0" stroke-width="2.5" stroke-linecap="round"/>
    ${fingersClip}
    <g transform="translate(350, 72)">${lockBracketSvg(82, 66, RED)}</g>
  </svg>`;
};

// 썸네일 3종 (1280×720, 오른쪽 아래 x>=1040, y>=620 비움)
function renderThumbA() {
  const t = content.thumbs[0];
  const rw = String(t.rightWord || 'spy');
  const hl = String(t.rightHighlight || 'p');
  const hiIdx = rw.indexOf(hl);
  const rBefore = hiIdx >= 0 ? rw.slice(0, hiIdx) : rw;
  const rAfter = hiIdx >= 0 ? rw.slice(hiIdx + hl.length) : '';
  return pageWrap(`
    <div class="bg-layer" style="position:absolute;left:0;top:0;width:640px;height:720px;background:#E8F1FF"></div>
    <div class="bg-layer" style="position:absolute;left:640px;top:0;width:640px;height:720px;background:#FFF2F0"></div>
    <div class="dot-grid bg-layer"></div>
    <div data-bound="true" style="position:absolute;left:639px;top:0;width:3px;height:540px;background:${INK}"></div>

    <svg data-connector="true" width="210" height="84" viewBox="0 0 240 88" fill="none" style="position:absolute;left:486px;top:34px;z-index:4">
      <path d="M22 64 C70 16 152 14 206 50" stroke="${INK}" stroke-width="14" stroke-linecap="round"/>
      <path d="M22 64 C70 16 152 14 206 50" stroke="${RED}" stroke-width="9" stroke-linecap="round"/>
      <path d="M180 28 L216 56 L172 68 Z" fill="${RED}" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
    </svg>

    <div data-bound="true" data-no-overlap="true" style="position:absolute;left:52px;top:48px;width:520px;display:flex;flex-direction:column;align-items:flex-start;gap:20px">
      <div class="chip" data-text="true" style="background:${BLUE};color:#FFFFFF;border:2.5px solid ${INK};padding:12px 26px;font-size:44px;line-height:1">${escapeHtml(t.leftTag)}</div>
      <div style="display:flex;align-items:center;gap:24px">
        <span data-text="true" style="font-family:'Archivo';font-size:110px;line-height:0.95;letter-spacing:-0.02em;color:${INK}">${escapeHtml(t.leftWord)}</span>
        ${markSvg('ng', 68, RED)}
      </div>
      <div style="display:flex;align-items:center;gap:22px">
        <span data-text="true" style="font-family:'GothicA1';font-weight:900;font-size:82px;line-height:1;letter-spacing:-0.03em;color:${BLUE}">${escapeHtml(t.leftKo)}</span>
        ${windSvg(114, 66, BLUE)}
      </div>
    </div>

    <div data-bound="true" data-no-overlap="true" style="position:absolute;left:722px;top:48px;width:512px;display:flex;flex-direction:column;align-items:flex-start;gap:20px">
      <div class="chip" data-text="true" style="background:${RED};color:#FFFFFF;border:2.5px solid ${INK};padding:12px 26px;font-size:44px;line-height:1">${escapeHtml(t.rightTag)}</div>
      <div style="display:flex;align-items:center;gap:22px">
        <span data-text="true" style="display:inline-flex;align-items:baseline;font-family:'Archivo';font-size:110px;line-height:0.95;letter-spacing:-0.02em;color:${INK}">
          ${escapeHtml(rBefore)}<span style="display:inline-block;background:${YELLOW};border:3px solid ${INK};border-radius:10px;padding:8px 14px 24px 14px;margin:0 4px;line-height:0.85">${escapeHtml(hl)}</span>${escapeHtml(rAfter)}
        </span>
        ${markSvg('ok', 68, GREEN)}
      </div>
      <div style="display:flex;align-items:center;gap:20px">
        <span data-text="true" style="font-family:'GothicA1';font-weight:900;font-size:92px;line-height:1;letter-spacing:-0.03em;color:${RED}">${escapeHtml(t.rightKo)}</span>
        ${lockBracketSvg(82, 66, RED)}
      </div>
    </div>

    <div data-bound="true" data-no-overlap="true" style="position:absolute;left:40px;bottom:34px;width:920px;height:122px;background:${INK};border:3px solid ${INK};border-radius:14px;display:flex;align-items:center;justify-content:center;box-shadow:6px 6px 0 rgba(20,24,31,0.22)">
      <span data-text="true" style="font-family:'GothicA1';font-weight:900;font-size:84px;line-height:1;letter-spacing:-0.03em;color:${YELLOW}">${escapeHtml(t.headline)}</span>
    </div>
  `);
}

function renderThumbB() {
  const t = content.thumbs[1];
  const wordRows = (t.words || []).map((w) => `
    <div style="display:flex;align-items:center;justify-content:space-between;width:450px;height:106px">
      <span data-text="true" style="display:inline-flex;align-items:baseline;font-family:'Archivo';font-size:84px;line-height:1;letter-spacing:-0.02em;color:${INK}">
        ${escapeHtml(w.before)}<span style="display:inline-block;background:${YELLOW};border:2.5px solid ${INK};border-radius:8px;padding:6px 12px 22px 12px;margin:0 3px;line-height:0.85">${escapeHtml(w.hl)}</span>${escapeHtml(w.after)}
      </span>
      ${markSvg('ng', 56, RED)}
    </div>`).join('');

  return pageWrap(`
    <div class="bg-layer" style="position:absolute;inset:0;background:#F9F6EE"></div>
    <div class="bg-layer" style="position:absolute;inset:0;background-image:repeating-linear-gradient(180deg,transparent 0,transparent 43px,#E3DDD0 43px,#E3DDD0 45px)"></div>
    <div class="bg-layer" style="position:absolute;left:44px;top:0;width:3px;height:720px;background:rgba(217,56,41,0.48)"></div>

    <div data-bound="true" data-no-overlap="true" style="position:absolute;left:64px;top:98px;width:460px;display:flex;flex-direction:column;gap:40px">
      ${wordRows}
    </div>

    <svg data-connector="true" width="136" height="330" viewBox="0 0 136 330" fill="none" style="position:absolute;left:526px;top:128px">
      <circle cx="8" cy="24" r="6" fill="${INK}"/>
      <circle cx="8" cy="170" r="6" fill="${INK}"/>
      <circle cx="8" cy="314" r="6" fill="${INK}"/>
      <path d="M8 24 H50 L92 150 H128" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M8 170 H128" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M8 314 H50 L92 190 H128" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
      <path d="M116 138 L130 150 L116 162" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M116 158 L130 170 L116 182" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M116 178 L130 190 L116 202" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>

    <div data-bound="true" data-no-overlap="true" style="position:absolute;left:696px;top:116px;width:520px;display:flex;flex-direction:column;align-items:flex-start;gap:34px">
      <div data-text="true" style="display:inline-block;background:${RED};color:#FFFFFF;font-family:'Plex';font-weight:700;font-size:42px;line-height:1.1;padding:14px 28px;border:2.5px solid ${INK};border-radius:999px;box-shadow:5px 5px 0 ${INK}">${escapeHtml(t.pill)}</div>
      <div style="display:flex;flex-direction:column;align-items:flex-start;gap:14px">
        <div data-text="true" style="position:relative;display:inline-block;font-family:'GothicA1';font-weight:900;font-size:86px;line-height:1.1;letter-spacing:-0.03em;color:${INK}">
          <span style="position:relative;z-index:2">${escapeHtml(t.line1)}</span>
          <span style="position:absolute;left:0;right:0;bottom:4px;height:20px;background:${YELLOW};z-index:1"></span>
        </div>
        <div data-text="true" style="font-family:'GothicA1';font-weight:900;font-size:86px;line-height:1.1;letter-spacing:-0.03em;color:${INK}">${escapeHtml(t.line2)}</div>
      </div>
    </div>
  `);
}

function renderThumbC() {
  const t = content.thumbs[2];
  const rw = String(t.rightWord || 'spy');
  const hl = String(t.rightHl || 'p');
  const hiIdx = rw.indexOf(hl);
  const rBefore = hiIdx >= 0 ? rw.slice(0, hiIdx) : rw;
  const rAfter = hiIdx >= 0 ? rw.slice(hiIdx + hl.length) : '';
  return pageWrap(`
    <div class="dot-grid bg-layer"></div>

    <div class="card" data-bound="true" data-no-overlap="true" style="position:absolute;left:56px;top:40px;width:560px;height:390px;padding:22px 32px;display:flex;flex-direction:column;justify-content:space-between;align-items:center">
      ${tissueDiagramSvg('flutter')}
      <div style="width:100%;display:flex;align-items:center;justify-content:space-between">
        <span data-text="true" style="font-family:'Outfit';font-weight:900;font-size:68px;line-height:1;color:${BLUE}">${escapeHtml(t.leftWord)}</span>
        <span data-text="true" style="background:${BLUE};color:#FFFFFF;border:2.5px solid ${INK};box-shadow:4px 4px 0 ${INK};border-radius:999px;padding:12px 24px;font-family:'Plex';font-weight:700;font-size:44px;line-height:1;white-space:nowrap">${escapeHtml(t.leftSub)}</span>
      </div>
    </div>

    <div class="card" data-bound="true" data-no-overlap="true" style="position:absolute;left:664px;top:40px;width:560px;height:390px;padding:22px 32px;display:flex;flex-direction:column;justify-content:space-between;align-items:center">
      ${tissueDiagramSvg('still')}
      <div style="width:100%;display:flex;align-items:center;justify-content:space-between">
        <span data-text="true" style="font-family:'Outfit';font-weight:900;font-size:68px;line-height:1;color:${INK}">${escapeHtml(rBefore)}<span style="color:${RED}">${escapeHtml(hl)}</span>${escapeHtml(rAfter)}</span>
        <span data-text="true" style="background:${RED};color:#FFFFFF;border:2.5px solid ${INK};box-shadow:4px 4px 0 ${INK};border-radius:999px;padding:12px 22px;font-family:'Plex';font-weight:700;font-size:44px;line-height:1;white-space:nowrap">${escapeHtml(t.rightSub)}</span>
      </div>
    </div>

    <div data-bound="true" data-no-overlap="true" style="position:absolute;left:56px;bottom:36px;width:960px;display:flex;flex-direction:column;align-items:flex-start;gap:14px">
      <div data-text="true" style="font-family:'GothicA1';font-weight:900;font-size:72px;line-height:1.1;letter-spacing:-0.03em;color:${INK}">${escapeHtml(t.line1)}</div>
      <div data-text="true" style="display:inline-block;background:${YELLOW};border:2.5px solid ${INK};box-shadow:5px 5px 0 ${INK};border-radius:10px;padding:10px 24px;font-family:'GothicA1';font-weight:900;font-size:76px;line-height:1.05;letter-spacing:-0.03em;color:${INK}">${escapeHtml(t.line2)}</div>
    </div>
  `);
}

// 대표 컷 6장 (1280×720)
const cutShell = (c, body, topRight = '') => pageWrap(`
  <div class="dot-grid bg-layer"></div>
  <div class="chip chapter-chip" data-bound="true" data-no-overlap="true" data-text="true">${escapeHtml(c.chapter)}</div>
  ${topRight}
  ${body}
  <div class="sub-bar" data-bound="true" data-no-overlap="true">
    <div class="sub-text" data-text="true">${escapeHtml(c.subtitle)}</div>
  </div>
`);

function renderCut0(c) {
  const topRight = `
    <div class="chip" data-bound="true" data-no-overlap="true" style="position:absolute;right:48px;top:24px;border-radius:14px;padding:10px 22px;z-index:5">
      <span data-text="true" style="font-family:'Plex';font-weight:700;font-size:30px;color:${INK}">자막 없이 3문장 먼저 듣기</span>
      <svg width="78" height="20" viewBox="0 0 78 20" fill="none" style="flex-shrink:0">
        <circle cx="10" cy="10" r="8" fill="${RED}" stroke="${INK}" stroke-width="2"/>
        <circle cx="39" cy="10" r="8" fill="${INK}"/>
        <circle cx="68" cy="10" r="8" fill="${MUTED}"/>
      </svg>
    </div>`;

  const body = `
    <div class="card" data-bound="true" data-no-overlap="true" style="position:absolute;left:56px;top:124px;width:556px;height:472px;padding:26px 32px;display:flex;flex-direction:column;justify-content:space-between;align-items:center">
      <div data-text="true" style="align-self:flex-start;background:${BLUE_BG};color:${BLUE};border:2px solid ${BLUE};border-radius:999px;padding:8px 22px;font-family:'Plex';font-weight:700;font-size:30px">센 바람 · 휴지 펄럭</div>
      ${tissueDiagramSvg('flutter')}
      <div style="width:100%;display:flex;align-items:baseline;justify-content:space-between">
        <span data-text="true" data-en-core="true" style="font-family:'Outfit';font-weight:900;font-size:74px;line-height:1;color:${BLUE}">pie</span>
        <span data-text="true" style="font-family:'Gaegu';font-weight:700;font-size:36px;color:${BLUE}">바람 훅 (ㅍ)</span>
      </div>
    </div>

    <div class="card" data-bound="true" data-no-overlap="true" style="position:absolute;left:668px;top:124px;width:556px;height:472px;padding:26px 32px;display:flex;flex-direction:column;justify-content:space-between;align-items:center">
      <div data-text="true" style="align-self:flex-start;background:${RED_BG};color:${RED};border:2px solid ${RED};border-radius:999px;padding:8px 22px;font-family:'Plex';font-weight:700;font-size:30px">바람 빠짐 · 꼼짝 안 함</div>
      ${tissueDiagramSvg('still')}
      <div style="width:100%;display:flex;align-items:baseline;justify-content:space-between">
        <span data-text="true" data-en-core="true" style="font-family:'Outfit';font-weight:900;font-size:74px;line-height:1;color:${INK}">s<span style="color:${RED}">p</span>y</span>
        <span data-text="true" style="font-family:'Gaegu';font-weight:700;font-size:36px;color:${RED}">스빠이 (ㅃ)</span>
      </div>
    </div>`;
  return cutShell(c, body, topRight);
}

function renderCut1(c) {
  const blueRow = (w) => `
    <div style="display:flex;align-items:center;justify-content:space-between;width:100%;padding:12px 0;border-bottom:2px dashed #C7D7F5">
      <span data-text="true" data-en-core="true" style="font-family:'Outfit';font-weight:900;font-size:60px;line-height:1;color:${BLUE}">${w}</span>
      ${windSvg(104, 52, BLUE)}
    </div>`;

  const redRow = (before, hl, after, ko) => `
    <div style="display:flex;align-items:center;justify-content:space-between;width:100%;padding:12px 0;border-bottom:2px dashed #F4C7C3">
      <span data-text="true" data-en-core="true" style="font-family:'Outfit';font-weight:900;font-size:60px;line-height:1;color:${INK}">${before}<span style="color:${RED};text-decoration:underline;text-decoration-thickness:5px;text-underline-offset:6px">${hl}</span>${after}</span>
      <div style="display:flex;align-items:center;gap:12px">
        <span data-text="true" style="background:${RED_BG};color:${RED};border:2px solid ${RED};border-radius:10px;padding:6px 14px;font-family:'Plex';font-weight:700;font-size:32px;line-height:1">${ko}</span>
        ${lockBracketSvg(58, 48, RED)}
      </div>
    </div>`;

  const body = `
    <div class="card" data-bound="true" data-no-overlap="true" style="position:absolute;left:48px;top:128px;width:414px;height:466px;padding:24px 28px;display:flex;flex-direction:column;justify-content:space-between">
      <div data-text="true" style="background:${BLUE_BG};color:${BLUE};border:2px solid ${BLUE};border-radius:10px;padding:8px 18px;font-family:'Plex';font-weight:700;font-size:30px;text-align:center">첫머리 · 바람 훅</div>
      <div style="display:flex;flex-direction:column;gap:8px">
        ${blueRow('pie')}
        ${blueRow('top')}
        ${blueRow('key')}
      </div>
    </div>

    <svg data-connector="true" width="368" height="360" viewBox="0 0 368 360" fill="none" style="position:absolute;left:456px;top:164px;z-index:2">
      <path d="M8 46 H92" stroke="${BLUE}" stroke-width="6" stroke-linecap="round"/>
      <path d="M8 166 H92" stroke="${BLUE}" stroke-width="6" stroke-linecap="round"/>
      <path d="M8 286 H92" stroke="${BLUE}" stroke-width="6" stroke-linecap="round"/>
      <path d="M84 32 L98 46 L84 60" stroke="${BLUE}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M84 152 L98 166 L84 180" stroke="${BLUE}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M84 272 L98 286 L84 300" stroke="${BLUE}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M276 46 H356" stroke="${RED}" stroke-width="6" stroke-linecap="round"/>
      <path d="M276 166 H356" stroke="${RED}" stroke-width="6" stroke-linecap="round"/>
      <path d="M276 286 H356" stroke="${RED}" stroke-width="6" stroke-linecap="round"/>
      <path d="M342 32 L358 46 L342 60" stroke="${RED}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M342 152 L358 166 L342 180" stroke="${RED}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M342 272 L358 286 L342 300" stroke="${RED}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>

    <div data-bound="true" data-no-overlap="true" style="position:absolute;left:564px;top:128px;width:152px;height:386px;background:${INK};border:3px solid ${INK};border-radius:18px;box-shadow:6px 6px 0 ${RED};display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;z-index:3">
      <span data-text="true" style="font-family:'Archivo';font-size:112px;line-height:1;color:${YELLOW}">S</span>
    </div>
    <div data-bound="true" data-no-overlap="true" style="position:absolute;left:498px;top:532px;width:284px;background:${YELLOW_BG};border:2px solid ${INK};box-shadow:4px 4px 0 ${INK};border-radius:12px;padding:10px 14px;text-align:center;z-index:4">
      <span data-text="true" style="font-family:'Plex';font-weight:700;font-size:30px;line-height:1.1;color:${INK}">앞에서 숨 먼저 소진</span>
    </div>

    <div class="card" data-bound="true" data-no-overlap="true" style="position:absolute;left:818px;top:128px;width:414px;height:466px;padding:24px 28px;display:flex;flex-direction:column;justify-content:space-between">
      <div data-text="true" style="background:${RED_BG};color:${RED};border:2px solid ${RED};border-radius:10px;padding:8px 18px;font-family:'Plex';font-weight:700;font-size:30px;text-align:center">s 바로 뒤 · 바람 0</div>
      <div style="display:flex;flex-direction:column;gap:8px">
        ${redRow('s', 'p', 'y', 'ㅃ')}
        ${redRow('s', 't', 'ar', 'ㄸ')}
        ${redRow('s', 'k', 'y', 'ㄲ')}
      </div>
    </div>`;
  return cutShell(c, body);
}

function renderCut2(c) {
  const downArrowSvg = `
    <svg width="108" height="64" viewBox="0 0 108 64" fill="none" style="flex-shrink:0;display:block">
      <path d="M12 16 L88 46" stroke="${INK}" stroke-width="11" stroke-linecap="round"/>
      <path d="M12 16 L88 46" stroke="${RED}" stroke-width="6.5" stroke-linecap="round"/>
      <path d="M74 28 L96 49 L66 54 Z" fill="${RED}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
    </svg>`;

  const stairRow = (high, low, ko) => `
    <div style="display:flex;align-items:flex-start;width:1100px;height:98px">
      <div style="width:440px;height:84px;background:${YELLOW_BG};border:2.5px solid ${INK};box-shadow:5px 5px 0 ${INK};border-radius:14px;display:flex;align-items:center;justify-content:center">
        <span data-text="true" data-en-core="true" style="font-family:'Outfit';font-weight:900;font-size:58px;line-height:1;color:${INK}">${high}</span>
      </div>
      <div style="width:140px;height:98px;display:flex;align-items:center;justify-content:center;flex-shrink:0">
        ${downArrowSvg}
      </div>
      <div style="width:520px;height:84px;margin-top:10px;background:#FFFFFF;border:2px solid ${RED};box-shadow:4px 4px 0 ${RED};border-radius:14px;display:flex;align-items:center;justify-content:center;gap:18px">
        <span data-text="true" data-en-core="true" style="font-family:'Outfit';font-weight:900;font-size:58px;line-height:1;color:${INK}">${low}</span>
        <span data-text="true" style="background:${RED};color:#FFFFFF;border-radius:10px;padding:6px 14px;font-family:'Plex';font-weight:700;font-size:32px;line-height:1;white-space:nowrap">${ko}</span>
      </div>
    </div>`;

  const body = `
    <div data-bound="true" data-no-overlap="true" style="position:absolute;left:90px;top:100px;width:1100px;display:flex;align-items:center">
      <div style="width:440px;display:flex;justify-content:center">
        <span data-text="true" style="background:${YELLOW};border:2.5px solid ${INK};box-shadow:4px 4px 0 ${INK};border-radius:999px;padding:8px 24px;font-family:'Plex';font-weight:700;font-size:30px;line-height:1.1;color:${INK};white-space:nowrap">세게 읽는 칸 (힘 줌)</span>
      </div>
      <div style="width:140px;flex-shrink:0"></div>
      <div style="width:520px;display:flex;justify-content:center">
        <span data-text="true" style="background:${RED_BG};border:2.5px solid ${RED};box-shadow:4px 4px 0 ${INK};border-radius:999px;padding:8px 24px;font-family:'Plex';font-weight:700;font-size:30px;line-height:1.1;color:${RED};white-space:nowrap">바로 뒤 · 약한 칸 (바람 빠짐)</span>
      </div>
    </div>

    <div data-bound="true" data-no-overlap="true" style="position:absolute;left:90px;top:176px;width:1100px;display:flex;flex-direction:column;gap:14px">
      ${stairRow('PEO', 'ple', 'ㅃ')}
      ${stairRow('AP', 'ple', 'ㅃ')}
      ${stairRow('LOC', 'ker', 'ㄲ')}
      ${stairRow('MAR', 'ket', 'ㄲ')}
    </div>`;
  return cutShell(c, body);
}

function renderCut3(c) {
  const tape = (left) => `
    <svg width="118" height="34" viewBox="0 0 118 34" fill="none" style="position:absolute;left:${left}px;top:-16px;transform:rotate(-2deg);z-index:4">
      <rect x="2" y="2" width="114" height="30" rx="2" fill="#E8DFC8" fill-opacity="0.9" stroke="${INK}" stroke-width="2"/>
    </svg>`;

  const wordLine = (before, hl, after, accent) => `
    <div style="display:flex;align-items:center;justify-content:center;padding:8px 0;border-bottom:2px dashed #DFD9CE">
      <span data-text="true" data-en-core="true" style="font-family:'Outfit';font-weight:900;font-size:58px;line-height:1.05;color:${INK}">${before}<span style="color:${accent};text-decoration:underline;text-decoration-thickness:5px;text-underline-offset:6px">${hl}</span>${after}</span>
    </div>`;

  const body = `
    <div class="card" data-bound="true" data-no-overlap="true" style="position:absolute;left:56px;top:132px;width:556px;height:368px;padding:26px 28px;display:flex;flex-direction:column;justify-content:space-between">
      ${tape(218)}
      <div data-text="true" style="background:${RED_BG};color:${RED};border:2px solid ${RED};border-radius:10px;padding:10px 18px;font-family:'Plex';font-weight:700;font-size:32px;text-align:center">자음 + t → 바람 빠짐 (ㄸ)</div>
      <div style="display:flex;flex-direction:column;gap:8px">
        ${wordLine('doc·', 't', 'or', RED)}
        ${wordLine('ac·', 't', 'or', RED)}
        ${wordLine('af·', 't', 'er', RED)}
      </div>
    </div>

    <div class="card" data-bound="true" data-no-overlap="true" style="position:absolute;left:668px;top:132px;width:556px;height:368px;padding:26px 28px;display:flex;flex-direction:column;justify-content:space-between">
      ${tape(218)}
      <div data-text="true" style="background:${AMBER_BG};color:${AMBER};border:2px solid ${AMBER};border-radius:10px;padding:10px 18px;font-family:'Plex';font-weight:700;font-size:32px;text-align:center">모음 사이 t → 리을 스침 (미국식)</div>
      <div style="display:flex;flex-direction:column;gap:8px">
        ${wordLine('wa·', 't', 'er', AMBER)}
        ${wordLine('ci·', 't', 'y', AMBER)}
        ${wordLine('la·', 't', 'er', AMBER)}
      </div>
    </div>

    <div data-bound="true" data-no-overlap="true" style="position:absolute;left:56px;top:526px;width:1168px;display:flex;align-items:center;justify-content:center;gap:28px">
      <div class="chip" data-text="true" style="padding:12px 26px;font-size:32px">
        <svg width="20" height="20" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="${RED}" stroke="${INK}" stroke-width="2"/></svg>
        목 울림 아님 · 바람만 빼기
      </div>
      <div class="chip" data-text="true" style="padding:12px 26px;font-size:32px">
        <svg width="20" height="20" viewBox="0 0 20 20"><circle cx="10" cy="10" r="8" fill="${BLUE}" stroke="${INK}" stroke-width="2"/></svg>
        영국식도 두 자리 공통
      </div>
    </div>`;
  return cutShell(c, body);
}

function renderCut4(c) {
  const topRight = `
    <div class="chip" data-bound="true" data-no-overlap="true" data-text="true" style="position:absolute;right:48px;top:24px;background:${RED};color:#FFFFFF;font-size:30px;z-index:5">처음 그 3문장 · 자막 없이 다시 듣기</div>`;

  const waveBarsSvg = () => {
    const heights = [18, 34, 52, 68, 46, 28, 56, 74, 40, 26, 48, 32];
    const bars = heights.map((h, i) => {
      const col = i < 6 ? BLUE : RED;
      const y = Math.round((80 - h) / 2);
      return `<rect x="${i * 18}" y="${y}" width="11" height="${h}" rx="5" fill="${col}"/>`;
    }).join('');
    return `<svg width="212" height="80" viewBox="0 0 212 80" fill="none" style="flex-shrink:0">${bars}</svg>`;
  };

  const targetChar = (ch, sound) => `<span style="position:relative;display:inline-block;color:${RED}"><span style="text-decoration:underline;text-decoration-thickness:5px;text-underline-offset:6px">${ch}</span><span data-text="true" style="position:absolute;left:50%;transform:translateX(-50%);top:62px;background:${RED_BG};border:2px solid ${RED};border-radius:8px;padding:1px 8px;font-family:'Plex';font-weight:700;font-size:30px;line-height:1;color:${RED};white-space:nowrap">${sound}</span></span>`;

  const rowCard = (top, contentHtml) => `
    <div class="card" data-bound="true" data-no-overlap="true" style="position:absolute;left:56px;top:${top}px;width:1168px;height:142px;padding:0 36px;display:flex;align-items:center;justify-content:space-between">
      <div data-text="true" data-en-core="true" style="margin-top:-28px;font-family:'Outfit';font-weight:900;font-size:56px;line-height:1.05;color:${INK}">${contentHtml}</div>
      ${waveBarsSvg()}
    </div>`;

  const body = `
    ${rowCard(124, `<span>1. He is a s</span>${targetChar('p', 'ㅃ')}<span>y.</span>`)}
    ${rowCard(290, `<span>2. Peo</span>${targetChar('p', 'ㅃ')}<span>le love ma</span>${targetChar('p', 'ㅃ')}<span>le.</span>`)}
    ${rowCard(456, `<span>3. Ask the doc</span>${targetChar('t', 'ㄸ')}<span>or.</span>`)}`;
  return cutShell(c, body, topRight);
}

function renderCut5(c) {
  const body = `
    <div class="card" data-bound="true" data-no-overlap="true" style="position:absolute;left:56px;top:124px;width:756px;height:224px;padding:24px 32px;display:flex;flex-direction:column;justify-content:space-between">
      <div style="display:flex;align-items:center;justify-content:space-between">
        <span data-text="true" style="font-family:'Plex';font-weight:700;font-size:34px;color:${RED}">1. s 바로 뒤</span>
        <span data-text="true" style="background:${RED_BG};color:${RED};border:2px solid ${RED};border-radius:999px;padding:6px 18px;font-family:'Plex';font-weight:700;font-size:30px">바람 0</span>
      </div>
      <div data-text="true" data-en-core="true" style="font-family:'Outfit';font-weight:900;font-size:64px;line-height:1;color:${INK}">
        s<span style="color:${RED}">p</span>y · s<span style="color:${RED}">t</span>ar · s<span style="color:${RED}">k</span>y
      </div>
    </div>

    <div class="card" data-bound="true" data-no-overlap="true" style="position:absolute;left:56px;top:374px;width:756px;height:224px;padding:24px 32px;display:flex;flex-direction:column;justify-content:space-between">
      <div style="display:flex;align-items:center;justify-content:space-between">
        <span data-text="true" style="background:${YELLOW};border:2px solid ${INK};border-radius:8px;padding:4px 16px;font-family:'Plex';font-weight:700;font-size:32px;color:${INK}">2. 힘주는 자리 뒤</span>
        <span data-text="true" style="background:${RED_BG};color:${RED};border:2px solid ${RED};border-radius:999px;padding:6px 18px;font-family:'Plex';font-weight:700;font-size:30px">약한 칸</span>
      </div>
      <div data-text="true" data-en-core="true" style="font-family:'Outfit';font-weight:900;font-size:56px;line-height:1;color:${INK}">
        peo<span style="color:${RED}">p</span>le · loc<span style="color:${RED}">k</span>er · doc<span style="color:${RED}">t</span>or
      </div>
    </div>

    <svg data-connector="true" width="44" height="270" viewBox="0 0 44 270" fill="none" style="position:absolute;left:812px;top:212px">
      <circle cx="4" cy="24" r="5" fill="${INK}"/>
      <circle cx="4" cy="246" r="5" fill="${INK}"/>
      <path d="M4 24 H24 V80 H40" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
      <path d="M4 246 H24 V140 H40" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>
    </svg>

    <div class="card" data-bound="true" data-no-overlap="true" style="position:absolute;left:852px;top:124px;width:376px;height:278px;padding:22px 24px;display:flex;flex-direction:column;justify-content:space-between">
      <div style="display:flex;flex-direction:column;gap:8px">
        <span data-text="true" style="align-self:flex-start;background:${AMBER_BG};color:${AMBER};border:2px solid ${AMBER};border-radius:8px;padding:4px 14px;font-family:'Plex';font-weight:700;font-size:30px">예외</span>
        <span data-text="true" style="font-family:'Plex';font-weight:700;font-size:30px;line-height:1.25;color:${INK}">water 모음 사이 t → 리을</span>
      </div>
      <div style="border-top:2px dashed #D5CFC2;padding-top:14px;display:flex;flex-direction:column;gap:8px">
        <span data-text="true" style="align-self:flex-start;background:${BLUE_BG};color:${BLUE};border:2px solid ${BLUE};border-radius:8px;padding:4px 14px;font-family:'Plex';font-weight:700;font-size:30px">주의</span>
        <span data-text="true" style="font-family:'Plex';font-weight:700;font-size:30px;line-height:1.25;color:${INK}">목에 힘 빼고 바람만</span>
      </div>
    </div>

    <div data-bound="true" data-no-overlap="true" style="position:absolute;left:880px;top:444px;width:348px;height:154px;display:flex;gap:16px">
      <div style="flex:1;height:100%;border:2.5px dashed rgba(20,24,31,0.35);border-radius:12px"></div>
      <div style="flex:1;height:100%;border:2.5px dashed rgba(20,24,31,0.35);border-radius:12px"></div>
    </div>`;
  return cutShell(c, body);
}

const CUT_RENDERERS = {
  'tissue-hook': renderCut0,
  's-wall': renderCut1,
  'stress-step': renderCut2,
  'exception-split': renderCut3,
  'before-after': renderCut4,
  'one-page': renderCut5,
};

async function shoot(browser, html, out, { w = 1280, h = 720, isThumb = false, isCut = false } = {}) {
  const pg = await browser.newPage({ viewport: { width: w, height: typeof h === 'number' ? h : 720 }, deviceScaleFactor: 1 });
  try {
    fs.writeFileSync(TMP_HTML, html, 'utf8');
    await pg.goto(fileUrl(TMP_HTML), { waitUntil: 'load' });
    await pg.evaluate(() => document.fonts.ready);

    if (isThumb || isCut) {
      const domErr = await pg.evaluate(({ checkThumbCorner, checkCutFonts }) => {
        const errs = [];
        const boundEls = [...document.querySelectorAll('[data-bound="true"]')];
        for (const el of boundEls) {
          const r = el.getBoundingClientRect();
          if (r.left < -0.5 || r.top < -0.5 || r.right > 1280.5 || r.bottom > 720.5) {
            errs.push(`화면 밖 넘침(${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}): ${el.innerText.slice(0, 24)}`);
          }
          if (checkThumbCorner && r.right > 1040 && r.bottom > 620) {
            errs.push(`썸네일 오른쪽 아래 재생 시간 구역 침범(${Math.round(r.right)}×${Math.round(r.bottom)}): ${el.innerText.slice(0, 24)}`);
          }
        }
        const boxes = [...document.querySelectorAll('[data-no-overlap="true"]')].map((el) => ({
          el,
          r: el.getBoundingClientRect(),
        }));
        for (let i = 0; i < boxes.length; i += 1) {
          for (let j = i + 1; j < boxes.length; j += 1) {
            const a = boxes[i].r;
            const b = boxes[j].r;
            if (boxes[i].el.contains(boxes[j].el) || boxes[j].el.contains(boxes[i].el)) continue;
            const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
            const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
            if (overlapX > 2 && overlapY > 2) {
              errs.push(`요소 겹침(${Math.round(overlapX)}×${Math.round(overlapY)}): "${boxes[i].el.innerText.slice(0, 14)}" vs "${boxes[j].el.innerText.slice(0, 14)}"`);
            }
          }
        }
        const textEls = [...document.querySelectorAll('[data-text="true"]')];
        for (const el of textEls) {
          const r = el.getBoundingClientRect();
          if (r.left < -0.5 || r.top < -0.5 || r.right > 1280.5 || r.bottom > 720.5) {
            errs.push(`글자 화면 밖 넘침(${Math.round(r.right)},${Math.round(r.bottom)}): ${el.innerText.slice(0, 24)}`);
          }
          if (checkThumbCorner && r.right > 1040 && r.bottom > 620) {
            errs.push(`글자 재생 시간 구역 침범: ${el.innerText.slice(0, 24)}`);
          }
          if (checkCutFonts) {
            const fsPx = parseFloat(getComputedStyle(el).fontSize);
            if (fsPx < 29.9) errs.push(`컷 글자 30px 미만(${fsPx}px): ${el.innerText.slice(0, 24)}`);
            if (el.classList.contains('sub-text') && fsPx < 41.9) errs.push(`자막 42px 미만(${fsPx}px)`);
            if (el.dataset.enCore === 'true' && fsPx < 55.9) errs.push(`영어 핵심 56px 미만(${fsPx}px): ${el.innerText.slice(0, 24)}`);
          }
        }
        return errs;
      }, { checkThumbCorner: isThumb, checkCutFonts: isCut });
      if (domErr.length) throw new Error(`${path.basename(out)} DOM 검사 실패:\n- ${domErr.join('\n- ')}`);
    }

    await pg.waitForTimeout(120);
    const finalH = typeof h === 'number' ? h : await pg.evaluate(() => Math.ceil(document.body.getBoundingClientRect().height));
    if (typeof h !== 'number') await pg.setViewportSize({ width: w, height: finalH });
    await pg.screenshot({ path: out, type: 'jpeg', quality: 92, clip: { x: 0, y: 0, width: w, height: finalH } });
  } finally {
    await pg.close();
  }
}

const browser = await chromium.launch();
try {
  // 1. 썸네일 3종
  await shoot(browser, renderThumbA(), path.join(OUT, 'thumb-A.jpg'), { isThumb: true });
  await shoot(browser, renderThumbB(), path.join(OUT, 'thumb-B.jpg'), { isThumb: true });
  await shoot(browser, renderThumbC(), path.join(OUT, 'thumb-C.jpg'), { isThumb: true });

  // 2. 200px 컬러·흑백 미리보기 (3장 × 2줄, 각 장 위 A·B·C 라벨)
  const thumbItems = ['A', 'B', 'C'].map((k) => ({
    label: k,
    url: fileUrl(path.join(OUT, `thumb-${k}.jpg`)),
  }));
  const previewRow = (gray) => thumbItems.map((it) => `
    <div style="width:200px;display:flex;flex-direction:column;align-items:center;gap:6px">
      ${gray ? '' : `<div style="font-family:'Plex';font-weight:700;font-size:20px;color:${INK}">${it.label}</div>`}
      <img src="${it.url}" style="width:200px;height:113px;display:block;border:1px solid #C8C1B4;${gray ? 'filter:grayscale(1)' : ''}">
    </div>`).join('');
  const previewHtml = `<!doctype html><html><head><meta charset="utf-8"><style>@font-face{font-family:'Plex';src:url('${FONT('IBMPlexSansKR-Bold.ttf')}');font-weight:700}*{box-sizing:border-box;margin:0;padding:0}</style></head><body style="margin:0;padding:16px;background:#FFFFFF;display:flex;flex-direction:column;gap:12px"><div style="display:flex;gap:14px">${previewRow(false)}</div><div style="display:flex;gap:14px">${previewRow(true)}</div></body></html>`;
  await shoot(browser, previewHtml, path.join(OUT, 'raw', 'thumb-check-200px.jpg'), { w: 660, h: 'auto' });

  // 3. 대표 컷 6장
  for (const c of content.cuts || []) {
    const fn = CUT_RENDERERS[c.template];
    if (!fn) throw new Error(`알 수 없는 컷 템플릿: ${c.template}`);
    await shoot(browser, fn(c), path.join(OUT, 'cuts', `${c.id}.jpg`), { isCut: true });
  }

  // 4. 비교판 ① compare-cuts.jpg (6열 × 2줄: 윗줄 교본 f02, f04, f05, f06, f07, f08 / 아랫줄 우리 cut-00~05)
  const benchCuts = content.sheet?.benchmark?.cuts || [];
  const cutPairs = benchCuts.map((bc) => {
    const idx = Number(String(bc.ourCut || '').replace(/^cut:/, ''));
    const c = content.cuts?.[idx];
    if (!c) throw new Error(`compare-cuts.jpg 컷 인덱스 오류: ${bc.ourCut}`);
    const kFile = path.join(repo, bc.kyobonCapture);
    const ourFile = path.join(OUT, 'cuts', `${c.id}.jpg`);
    if (!fs.existsSync(kFile)) throw new Error(`compare-cuts.jpg 교본 그림 없음: ${kFile}`);
    if (!fs.existsSync(ourFile)) throw new Error(`compare-cuts.jpg 우리 그림 없음: ${ourFile}`);
    return { role: bc.role, kFile, ourFile };
  });

  const cutCells = [
    '<div></div>',
    ...cutPairs.map((p, i) => `<div style="grid-column:${i + 2};grid-row:1;align-self:end;width:320px;font-family:'Plex';font-weight:700;font-size:24px;line-height:1.25;color:${INK}">${escapeHtml(p.role)}</div>`),
    `<div style="grid-column:1;grid-row:2;align-self:center;font-family:'Plex';font-weight:700;font-size:28px;color:${MUTED}">교본</div>`,
    ...cutPairs.map((p, i) => `<img src="${fileUrl(p.kFile)}" style="grid-column:${i + 2};grid-row:2;width:320px;height:180px;object-fit:cover;border:2px solid ${INK};display:block">`),
    `<div style="grid-column:1;grid-row:3;align-self:center;font-family:'Plex';font-weight:700;font-size:28px;color:${BLUE}">우리</div>`,
    ...cutPairs.map((p, i) => `<img src="${fileUrl(p.ourFile)}" style="grid-column:${i + 2};grid-row:3;width:320px;height:180px;object-fit:cover;border:2px solid ${INK};display:block">`),
  ].join('');
  const compareCutsHtml = `<!doctype html><html><head><meta charset="utf-8"><style>@font-face{font-family:'Plex';src:url('${FONT('IBMPlexSansKR-Bold.ttf')}');font-weight:700}*{box-sizing:border-box;margin:0;padding:0}</style></head><body style="margin:0;padding:32px;background:${PAPER}"><div style="display:grid;grid-template-columns:88px repeat(${cutPairs.length},320px);column-gap:20px;row-gap:16px;align-items:start">${cutCells}</div></body></html>`;
  await shoot(browser, compareCutsHtml, path.join(REF, 'compare-cuts.jpg'), { w: 2200, h: 'auto' });

  // 5. 비교판 ② compare-6layer.jpg (3줄 비교판)
  const mentorDir = path.join(REF, 'mentor-p_7llCpMpC0');
  const rowDefs = [
    {
      label: '교본',
      color: MUTED,
      files: [
        path.join(mentorDir, 'thumbnail.jpg'),
        path.join(mentorDir, 'frames/f02-maple-0m30.jpg'),
        path.join(mentorDir, 'frames/f04-rule-1m24.jpg'),
        path.join(mentorDir, 'frames/f08-ending-7m25.jpg'),
      ],
    },
    {
      label: '기존 편 대비',
      color: RED,
      files: [
        path.join(repo, 'data/youtube/transform-sheets/images/ep38-long-words-beats/thumb-A.jpg'),
        path.join(repo, 'data/youtube/transform-sheets/images/ep37-listen-frozen-questions/thumb-A.jpg'),
        path.join(repo, 'data/youtube/transform-sheets/images/ep42-shorts-munich-airport/thumb-A.jpg'),
        path.join(repo, 'data/youtube/transform-sheets/images/ep43-shorts-banana-stress/thumb-D.jpg'),
      ],
    },
    {
      label: 'EP44 밝은 2D',
      color: BLUE,
      files: [
        path.join(OUT, 'thumb-A.jpg'),
        path.join(OUT, 'thumb-B.jpg'),
        path.join(OUT, 'thumb-C.jpg'),
        path.join(OUT, 'cuts/cut-00-hook-tissue.jpg'),
      ],
    },
  ];
  for (const r of rowDefs) {
    for (const f of r.files) {
      if (!fs.existsSync(f)) throw new Error(`compare-6layer.jpg 입력 파일 없음: ${f}`);
    }
  }
  const layerRowsHtml = rowDefs.map((r) => `
    <div style="display:flex;align-items:center;gap:22px">
      <div style="width:230px;flex-shrink:0;font-family:'Plex';font-weight:700;font-size:28px;line-height:1.25;color:${r.color}">${escapeHtml(r.label)}</div>
      <div style="display:flex;gap:18px">
        ${r.files.map((f) => `<img src="${fileUrl(f)}" style="width:320px;height:180px;object-fit:contain;background:#14181F;border:2px solid ${INK};display:block">`).join('')}
      </div>
    </div>`).join('');
  const compare6LayerHtml = `<!doctype html><html><head><meta charset="utf-8"><style>@font-face{font-family:'Plex';src:url('${FONT('IBMPlexSansKR-Bold.ttf')}');font-weight:700}*{box-sizing:border-box;margin:0;padding:0}</style></head><body style="margin:0;padding:32px;background:${PAPER};display:flex;flex-direction:column;gap:24px">${layerRowsHtml}</body></html>`;
  await shoot(browser, compare6LayerHtml, path.join(REF, 'compare-6layer.jpg'), { w: 1660, h: 'auto' });
} finally {
  if (fs.existsSync(TMP_HTML)) fs.unlinkSync(TMP_HTML);
  await browser.close();
}

console.log('렌더 끝:', OUT, '·', REF);
