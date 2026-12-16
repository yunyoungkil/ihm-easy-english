// EP42 2차 시트용 컷 5장 + 썸네일 3장 + 200px 확인 + 비교 그림 2장 + 가림 자리 선 긋기를 HTML로 그려 격리 크롬으로 찍는다.
// 실행: node videos/ep42-shorts-munich-airport/scripts/render-cards.mjs
// 교본·EP41 그림이 든 비교 그림은 public/reference/(커밋하지 않음, 드라이브 동기화)에만 저장한다 — 경쟁 화면을 저장소에 올리지 않기 위해.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { RAW, HOOK, ID } from './cuts.mjs';
import { BOARD_V2, THUMB_B_TILE, PASS_V2, PASS_SKIN, SAFE } from './layout.mjs';

const repo = decodeURIComponent(new URL('../../../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, '');
const require = createRequire(path.join(repo, 'package.json'));
const { chromium } = require('playwright');

const v2 = JSON.parse(fs.readFileSync(new URL('./v2-content.json', import.meta.url), 'utf8').replace(/^\uFEFF/, ''));

const OUT = path.join(repo, 'data/youtube/transform-sheets/images', ID);
const REF = path.join(repo, 'public/reference/benchmark', ID);
const IMG = path.join(repo, 'videos', ID, 'assets/images');
const fileUrl = (p) => 'file:///' + p.replace(/\\/g, '/');
const FONT = (f) => fileUrl(path.join(repo, 'public/fonts/google', f));
const pic = (name) => fileUrl(path.join(IMG, name));
const round1Dir = path.join(OUT, 'raw', 'round1');
for (const d of [path.join(OUT, 'cuts'), path.join(OUT, 'raw'), round1Dir, REF]) fs.mkdirSync(d, { recursive: true });

// 1차 결과 보존(실패한 시도 보존): round1 폴더가 비어 있을 때만 지금 cuts/*.jpg·thumb-A·thumb-B를 복사(이미 있으면 덮지 않는다).
const ROUND1_CUTS = ['cut-00-gate.jpg', 'cut-01-board.jpg', 'cut-02-names.jpg', 'cut-03-florence.jpg'];
if (!fs.readdirSync(round1Dir).some((f) => f.endsWith('.jpg'))) {
  const copyIfMissing = (src, dst) => {
    if (fs.existsSync(src) && !fs.existsSync(dst)) fs.copyFileSync(src, dst);
  };
  const cutsDir = path.join(OUT, 'cuts');
  if (fs.existsSync(cutsDir)) {
    for (const name of fs.readdirSync(cutsDir)) {
      if (name.endsWith('.jpg')) copyIfMissing(path.join(cutsDir, name), path.join(round1Dir, name));
    }
  }
  for (const tf of ['thumb-A.jpg', 'thumb-B.jpg']) {
    copyIfMissing(path.join(OUT, tf), path.join(round1Dir, tf));
  }
}

const INK = '#111111';
const CREAM = '#F4F1EA';
const MUTED = '#B8B3A8';
const YELLOW = '#F5C518';
const HEARD = '#8FD0FF'; // 들린 소리(교본의 🇺🇸 파란 자막 장치를 우리 귀 쪽으로 뒤집어 씀)

const css = `
@font-face{font-family:'BlackHan';src:url('${FONT('BlackHanSans-Regular.ttf')}')}
@font-face{font-family:'Plex';src:url('${FONT('IBMPlexSansKR-Bold.ttf')}');font-weight:700}
@font-face{font-family:'PlexMed';src:url('${FONT('IBMPlexSansKR-Medium.ttf')}');font-weight:500}
@font-face{font-family:'Outfit';src:url('${FONT('Outfit-VF.ttf')}');font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0}
body{background:#000}
.f{position:relative;width:1080px;height:1920px;overflow:hidden;background:${INK};color:${CREAM}}
.bg{position:absolute;inset:0;background-size:cover;background-position:center}
.top-shade{position:absolute;left:0;top:0;width:1080px;height:560px;background:linear-gradient(180deg,rgba(17,17,17,.82) 0%,rgba(17,17,17,0) 100%);pointer-events:none}
.hook{position:absolute;top:${SAFE.hookTop}px;left:56px;width:804px;display:flex;align-items:stretch;gap:12px}
.hook-bar{width:4px;flex-shrink:0;margin:4px 0}
.hook-text{width:788px;letter-spacing:-0.02em}
.hook-l1{font-family:PlexMed;font-weight:500;font-size:60px;line-height:1.12;color:${MUTED}}
.hook-l2{font-family:BlackHan;font-size:84px;line-height:1.08;margin-top:4px}
.sub-feather{position:absolute;left:0;top:1120px;width:1080px;height:170px;background:linear-gradient(180deg,rgba(17,17,17,0) 0%,rgba(17,17,17,.88) 32%,rgba(17,17,17,.88) 72%,rgba(17,17,17,0) 100%);pointer-events:none}
.sub-feather-2{top:1075px;height:215px;background:linear-gradient(180deg,rgba(17,17,17,0) 0%,rgba(17,17,17,.88) 28%,rgba(17,17,17,.88) 74%,rgba(17,17,17,0) 100%)}
.sub{position:absolute;left:56px;bottom:688px;width:804px;display:flex;align-items:stretch;gap:12px}
.sub-bar{width:4px;flex-shrink:0;margin:4px 0}
.sub-text{width:788px;font-family:PlexMed;font-weight:500;font-size:46px;line-height:1.25;letter-spacing:-0.02em}
.en{font-family:Outfit;font-weight:800;color:${CREAM}}
`;

const grainSvg = `
<svg width="1080" height="1920" style="position:absolute;inset:0;opacity:.05;pointer-events:none;z-index:99">
  <filter id="film-grain">
    <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch"/>
    <feColorMatrix type="saturate" values="0"/>
  </filter>
  <rect width="1080" height="1920" filter="url(#film-grain)"/>
</svg>`;

const speakerSvg = (size, strokeWidth = 2.5) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 36 36" fill="none" stroke="${HEARD}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><path d="M16 7.5L9 13.5H4.5V22.5H9L16 28.5Z"/><path d="M21.5 13A6.5 6.5 0 0 1 21.5 23"/><path d="M25.5 9A12 12 0 0 1 25.5 27"/></svg>`;

const pinSvg = `
<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="${CREAM}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0">
  <path d="M12 21s-6-5.33-6-10a6 6 0 1 1 12 0c0 4.67-6 10-6 10z"/>
  <circle cx="12" cy="11" r="2.2"/>
</svg>`;

const hookHtml = (isCut0 = false) => `
<div class="hook">
  <div class="hook-bar" style="background:${isCut0 ? YELLOW : MUTED}"></div>
  <div class="hook-text">
    <div class="hook-l1">${HOOK[0]}</div>
    <div class="hook-l2" style="color:${isCut0 ? YELLOW : CREAM}">${HOOK[1].replace(/\*\*/g, '')}</div>
  </div>
</div>`;

const page = (inner, { grain = true } = {}) =>
  `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body><div class="f">${inner}${grain ? grainSvg : ''}</div></body></html>`;

// 안내판 한 줄만 색을 살리고 나머지는 흑백(셀렉티브 컬러 · 공간 잠금). 정답 칸은 빈 플랩 자리에 얹는다.
const boardReveal = (row, tag) => {
  const { band, blank, fontSize } = BOARD_V2.rows[row];
  const w = blank.x1 - blank.x0;
  const h = blank.y1 - blank.y0;
  const fs = Math.max(34, fontSize || Math.round(h * 0.56));
  return `
  <div class="bg" style="background-image:url('${pic(BOARD_V2.image)}');filter:grayscale(1) brightness(.42)"></div>
  <div class="bg" style="background-image:url('${pic(BOARD_V2.image)}');filter:brightness(1.08);clip-path:inset(${band.y0}px 134px ${1920 - band.y1}px 138px)"></div>
  <div style="position:absolute;left:${blank.x0}px;top:${blank.y0}px;width:${w}px;height:${h}px;background:${YELLOW};border-radius:4px;display:flex;align-items:center;justify-content:center;font-family:BlackHan;font-size:${fs}px;line-height:1;letter-spacing:-0.03em;color:${INK};white-space:nowrap;overflow:hidden">
    <span style="position:relative">${tag}</span>
    <div style="position:absolute;left:0;right:0;top:50%;height:1.5px;margin-top:-0.75px;background:rgba(17,17,17,.35);pointer-events:none"></div>
  </div>`;
};

// 아래 띠 글은 cuts.mjs(단일 원본)에서 읽는다 — 그림과 시트 글이 어긋나지 않게. 🔊 이모지는 단색 SVG 스피커로 바꾼다.
const fmtBottom = (s, isCut0) => {
  const raw = String(s);
  const hasSpeaker = /^🔊\s*/.test(raw);
  const body = raw
    .replace(/^🔊\s*/, '')
    .replace(/\b([A-Z][A-Za-z]+)\b/g, '<span class="en">$1</span>')
    .replace(/'([^']+)'/g, `<span style="font-family:Plex;font-weight:700;color:${isCut0 ? HEARD : CREAM}">'$1'</span>`);
  return hasSpeaker
    ? `<span style="display:flex;align-items:center;gap:12px">${speakerSvg(36, 2.5)}<span>${body}</span></span>`
    : body;
};

const sub = (id, isCut0 = false) => `
<div class="sub-feather"></div>
<div class="sub">
  <div class="sub-bar" style="background:${isCut0 ? HEARD : MUTED}"></div>
  <div class="sub-text" style="color:${isCut0 ? MUTED : CREAM}">${fmtBottom(RAW.find((c) => c.id === id).bottom, isCut0)}</div>
</div>`;

const LEGACY_CUTS = {
  'cut-00-gate': () => page(`
    <div class="bg" style="background-image:url('${pic('gate-traveler-v3.jpg')}')"></div>
    <div class="top-shade"></div>
    ${hookHtml(true)}
    ${sub('cut-00-gate', true)}`),
  'cut-01-board': () => page(`
    ${boardReveal('munich', '= 뮌헨')}
    <div class="top-shade"></div>
    ${hookHtml(false)}
    ${sub('cut-01-board', false)}`),
  'cut-02-names': () => page(`
    <div class="bg" style="background-image:url('${pic(BOARD_V2.image)}');filter:blur(18px) brightness(.14);transform:scale(1.06)"></div>
    <div style="position:absolute;inset:0;background:rgba(17,17,17,.92)"></div>
    <div class="top-shade"></div>
    ${hookHtml(false)}
    <div style="position:absolute;left:72px;top:512px;display:flex;align-items:center;gap:10px;max-width:780px">
      ${pinSvg}
      <span style="font-family:PlexMed;font-weight:500;font-size:36px;line-height:1.1;letter-spacing:-0.02em;color:${MUTED}">독일 남부의 한 도시</span>
    </div>
    <svg width="1080" height="1920" style="position:absolute;inset:0;pointer-events:none">
      <path d="M86 552 V698 H112" fill="none" stroke="rgba(244,241,234,.28)" stroke-width="2"/>
      <path d="M86 698 V972 H112" fill="none" stroke="${YELLOW}" stroke-width="2"/>
    </svg>
    <div style="position:absolute;left:112px;top:588px;width:740px;height:220px;padding:32px 36px;background:#1D1D1B;border:1px solid rgba(244,241,234,.18);border-radius:6px;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden;filter:brightness(.76)">
      <div style="position:absolute;left:0;right:0;top:50%;height:1px;background:rgba(244,241,234,.08);pointer-events:none"></div>
      <div style="position:relative;font-family:PlexMed;font-weight:500;font-size:36px;line-height:1.15;letter-spacing:-0.02em;color:#C8C3B8">독일 이름 · 우리 지도</div>
      <div style="position:relative;display:flex;align-items:baseline;gap:28px">
        <span style="font-family:Outfit;font-weight:400;font-size:46px;letter-spacing:0.01em;color:#D2CEC4">München</span>
        <span style="width:1px;height:54px;background:rgba(244,241,234,.22);align-self:center"></span>
        <span style="font-family:BlackHan;font-size:84px;line-height:1;letter-spacing:-0.03em;color:${CREAM}">뮌헨</span>
      </div>
    </div>
    <div style="position:absolute;left:112px;top:852px;width:740px;height:240px;padding:34px 36px 34px 44px;background:#232119;border-radius:6px;display:flex;flex-direction:column;justify-content:space-between;overflow:hidden">
      <div style="position:absolute;left:0;top:0;bottom:0;width:8px;background:${YELLOW}"></div>
      <div style="position:absolute;left:0;right:0;top:50%;height:1px;background:rgba(244,241,234,.08);pointer-events:none"></div>
      <div style="position:relative;display:flex;align-items:center;gap:10px">
        ${speakerSvg(28, 2.2)}
        <span style="font-family:Plex;font-weight:700;font-size:36px;line-height:1.15;letter-spacing:-0.02em;color:${HEARD}">영어 이름 · 공항 방송</span>
      </div>
      <div style="position:relative;display:flex;align-items:baseline;gap:28px">
        <span style="font-family:Outfit;font-weight:800;font-size:52px;letter-spacing:0.01em;color:${CREAM}">Munich</span>
        <span style="width:1px;height:64px;background:rgba(244,241,234,.22);align-self:center"></span>
        <span style="font-family:BlackHan;font-size:96px;line-height:1;letter-spacing:-0.03em;color:${YELLOW}">뮤닉</span>
      </div>
    </div>
    ${sub('cut-02-names', false)}`),
  'cut-03-florence': () => page(`
    ${boardReveal('florence', '= 피렌체')}
    <div class="top-shade"></div>
    ${hookHtml(false)}
    ${sub('cut-03-florence', false)}`),
};

const escapeHtml = (s) => String(s)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const fmtLineBody = (line) => {
  const raw = String(line.shown || line.text || '');
  const isEnglishOnly = line.lang === 'en' && !/[가-힣]/.test(raw);
  const baseColor = line.heard ? HEARD : CREAM;
  const fontStyle = isEnglishOnly
    ? 'font-family:Outfit;font-weight:700'
    : 'font-family:PlexMed;font-weight:500';
  let inner;
  if (line.accent && raw.includes(line.accent)) {
    const idx = raw.indexOf(line.accent);
    const before = escapeHtml(raw.slice(0, idx));
    const word = escapeHtml(line.accent);
    const after = escapeHtml(raw.slice(idx + line.accent.length));
    inner = `${before}<span style="color:${HEARD}">${word}</span>${after}`;
  } else {
    inner = escapeHtml(raw);
  }
  return `<span style="${fontStyle};font-size:46px;line-height:1.25;letter-spacing:-0.02em;color:${baseColor};white-space:nowrap">${inner}</span>`;
};

const V2_CUT_META = new Map((v2.cuts || []).map((c) => [c.id, c]));
const DEFAULT_PASS_TEXT = (v2.cuts || []).find((c) => Array.isArray(c.passText) && c.passText.length)?.passText || [];

const skitSub = (cut) => {
  const withBottom = Boolean(cut.bottomWithLines && cut.bottom);
  const lines = (cut.lines || []).slice(0, withBottom ? 1 : 2);
  const rows = lines.map((line) => `
    <div style="display:flex;align-items:baseline;gap:8px">
      <span style="font-family:PlexMed;font-weight:500;font-size:34px;line-height:1.25;letter-spacing:-0.02em;color:${MUTED};flex-shrink:0;white-space:nowrap">${escapeHtml(line.who)}</span>
      ${fmtLineBody(line)}
    </div>`).join('');
  const bottomRow = withBottom
    ? `<div style="font-family:PlexMed;font-weight:500;font-size:46px;line-height:1.25;letter-spacing:-0.02em;color:${CREAM};white-space:nowrap">${fmtBottom(cut.bottom, false)}</div>`
    : '';
  const totalRows = lines.length + (withBottom ? 1 : 0);
  return `
  <div class="sub-feather ${totalRows > 1 ? 'sub-feather-2' : ''}"></div>
  <div class="sub">
    <div class="sub-bar" style="background:${MUTED}"></div>
    <div class="sub-text">${rows}${bottomRow}</div>
  </div>`;
};

const BARCODE_WIDTHS = [3, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 1, 3, 2, 1, 2, 1, 1, 3, 2];

const passSkinHtml = () => {
  const fieldsHtml = (PASS_SKIN.fields || []).map((f) =>
    `<div style="position:absolute;left:${f.x}px;top:${f.y}px;width:${f.w}px;height:${f.h}px;background:${PASS_SKIN.fieldColor};border-radius:2px"></div>`
  ).join('');
  const tear = PASS_SKIN.tear;
  const tearHtml = tear
    ? `<div style="position:absolute;left:${tear.x0}px;top:${tear.y}px;width:${tear.x1 - tear.x0}px;height:0;border-top:2px dashed ${tear.color}"></div>`
    : '';
  const bc = PASS_SKIN.barcode;
  let barcodeHtml = '';
  if (bc) {
    const bars = [];
    let x = 0;
    let idx = 0;
    while (x < bc.w) {
      const bw = BARCODE_WIDTHS[idx % BARCODE_WIDTHS.length];
      if (x + bw > bc.w) break;
      bars.push(`<div style="position:absolute;left:${x}px;top:0;width:${bw}px;height:${bc.h}px;background:${bc.color}"></div>`);
      const gap = BARCODE_WIDTHS[(idx + 1) % BARCODE_WIDTHS.length];
      x += bw + gap;
      idx += 1;
    }
    barcodeHtml = `<div style="position:absolute;left:${bc.x}px;top:${bc.y}px;width:${bc.w}px;height:${bc.h}px;overflow:hidden">${bars.join('')}</div>`;
  }
  return `<div style="position:absolute;left:${PASS_SKIN.left}px;top:${PASS_SKIN.top}px;width:${PASS_SKIN.w}px;height:${PASS_SKIN.h}px;transform-origin:0 0;transform:rotate(${PASS_SKIN.rotate}deg);mix-blend-mode:multiply;pointer-events:none">${fieldsHtml}${tearHtml}${barcodeHtml}</div>`;
};

const passOverlay = (passText, blur = false) => {
  if (!Array.isArray(passText) || !passText.length) return '';
  const left = PASS_V2.cx - PASS_V2.w / 2;
  const top = PASS_V2.cy - PASS_V2.h / 2;
  const linesHtml = `
    <div style="font-family:Outfit;font-weight:800;font-size:${PASS_V2.fontSize}px;line-height:1.05;letter-spacing:-0.02em;color:#1A1A1A;white-space:nowrap">${escapeHtml(passText[0] || '')}</div>
    <div style="font-family:Outfit;font-weight:700;font-size:${PASS_V2.fontSize2}px;line-height:1.05;letter-spacing:0.04em;color:#55524B;white-space:nowrap">${escapeHtml(passText[1] || '')}</div>`;
  return `
  <div style="position:absolute;left:${left}px;top:${top}px;width:${PASS_V2.w}px;height:${PASS_V2.h}px;transform:rotate(${PASS_V2.rotate}deg);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;mix-blend-mode:multiply;pointer-events:none">
    ${blur ? `<div style="display:flex;flex-direction:column;align-items:center;gap:4px;filter:blur(12px)">${linesHtml}</div>` : linesHtml}
  </div>`;
};

const renderCut = (c) => {
  const meta = V2_CUT_META.get(c.id) || {};
  const passSkin = Boolean(c.passSkin ?? meta.passSkin);
  const bottomWithLines = Boolean(c.bottomWithLines ?? meta.bottomWithLines);
  if (c.template === 'board-reveal') {
    return page(`
      ${boardReveal(c.boardRow, c.tile)}
      <div class="top-shade"></div>
      ${hookHtml(false)}
      ${bottomWithLines ? skitSub({ ...c, bottomWithLines }) : sub(c.id, false)}`);
  }
  return page(`
    <div class="bg" style="background-image:url('${pic(c.image)}')"></div>
    <div class="top-shade"></div>
    ${hookHtml(true)}
    ${passSkin ? passSkinHtml() : ''}
    ${passOverlay(c.passText)}
    ${skitSub(c)}`);
};

// 썸네일(1080×1920): 검은고딕 · 1줄 흰 글자(#F4F1EA) + 2줄 노랑(#F5C518) 상자 · 오른쪽 아래 15% 비움(썸네일 규칙 그대로, 패키징 동결)
const thumb = (bg, l1, l2, { l1Size, l1Top, l2Size, l2Top, extra = '' }) => page(`
  ${bg}
  <div style="position:absolute;left:72px;top:${l1Top}px;font-family:BlackHan;font-size:${l1Size}px;line-height:1.1;letter-spacing:-0.03em;color:${CREAM};white-space:nowrap">${escapeHtml(l1)}</div>
  <div class="thumb-l2" style="position:absolute;left:72px;top:${l2Top}px;display:inline-block;background:${YELLOW};color:${INK};font-family:BlackHan;font-size:${l2Size}px;line-height:1.0;letter-spacing:-0.03em;padding:18px 28px 14px;border-radius:6px;white-space:nowrap">${escapeHtml(l2)}</div>${extra}`);

const tileW = THUMB_B_TILE.x1 - THUMB_B_TILE.x0;
const tileH = THUMB_B_TILE.y1 - THUMB_B_TILE.y0;
const tileFs = THUMB_B_TILE.fontSize || Math.round(tileH * 0.55);
void LEGACY_CUTS;
void tileW;
void tileH;
void tileFs;

const THUMBS = Object.fromEntries(v2.thumbs.map((t) => {
  const passLayers = `
    <div class="bg" style="background-image:url('${pic(t.image)}')"></div>
    ${t.passSkin ? passSkinHtml() : ''}
    ${t.passBlur ? passOverlay(t.passText || DEFAULT_PASS_TEXT, true) : passOverlay(t.passText, false)}
  `;
  const bgLayers = t.photoZoom
    ? `<div style="position:absolute;inset:0;transform:scale(${t.photoZoom});transform-origin:50% 0">${passLayers}</div>`
    : passLayers;
  const shade = `<div style="position:absolute;left:0;top:0;width:1080px;height:620px;background:linear-gradient(180deg,rgba(17,17,17,.82) 0%,rgba(17,17,17,.50) 50%,rgba(17,17,17,0) 100%);pointer-events:none"></div>`;
  return [
    t.file.replace(/\.jpg$/i, ''),
    () => thumb(
      `${bgLayers}${shade}`,
      t.l1,
      t.l2,
      { l1Size: 84, l1Top: 240 + (t.textShift || 0), l2Size: 116, l2Top: 342 + (t.textShift || 0) },
    ),
  ];
}));

async function shoot(browser, html, out, { w = 1080, h = 1920 } = {}) {
  const pg = await browser.newPage({ viewport: { width: w, height: typeof h === 'number' ? h : 1920 } });
  // setContent(about:blank)에서는 file:// 그림·글꼴이 막힌다 — EP41처럼 임시 파일로 열어야 한다
  const tmpHtml = path.join(OUT, 'raw', '_render-tmp.html');
  fs.writeFileSync(tmpHtml, html, 'utf8');
  await pg.goto(fileUrl(tmpHtml), { waitUntil: 'load' });
  await pg.evaluate(() => document.fonts.ready);
  await pg.evaluate((maxRight) => {
    const el = document.querySelector('.thumb-l2');
    if (!el) return;
    let fs = parseFloat(getComputedStyle(el).fontSize);
    while (fs > 88 && el.getBoundingClientRect().right > maxRight) {
      fs -= 2;
      el.style.fontSize = fs + 'px';
    }
  }, SAFE.rightEdge);
  await pg.waitForTimeout(150);
  const finalH = typeof h === 'number' ? h : await pg.evaluate(() => document.documentElement.scrollHeight);
  if (typeof h !== 'number') await pg.setViewportSize({ width: w, height: finalH });
  await pg.screenshot({ path: out, type: 'jpeg', quality: 90, clip: { x: 0, y: 0, width: w, height: finalH } });
  await pg.close();
}

// 쇼츠 화면 가림 자리 선 긋기(판정용) — SAFE.overlay는 layout.mjs에 출처와 함께 적는다
const overlayHtml = (img) => page(`
  <div class="bg" style="background-image:url('${fileUrl(img)}')"></div>
  <div style="position:absolute;left:0;top:0;width:1080px;height:${SAFE.overlay.top}px;background:rgba(255,0,0,.28);border-bottom:4px dashed #f33"></div>
  <div style="position:absolute;left:0;bottom:0;width:1080px;height:${SAFE.overlay.bottom}px;background:rgba(255,0,0,.28);border-top:4px dashed #f33"></div>
  <div style="position:absolute;right:0;top:${SAFE.overlay.top}px;width:${SAFE.overlay.right}px;bottom:${SAFE.overlay.bottom}px;background:rgba(255,0,0,.28);border-left:4px dashed #f33"></div>
  <div style="position:absolute;left:0;top:${SAFE.overlay.top}px;width:${SAFE.overlay.left}px;bottom:${SAFE.overlay.bottom}px;background:rgba(255,0,0,.28)"></div>`, { grain: false });

const browser = await chromium.launch();
try {
  for (const c of RAW) await shoot(browser, renderCut(c), path.join(OUT, 'cuts', `${c.id}.jpg`));
  for (const [k, fn] of Object.entries(THUMBS)) await shoot(browser, fn(), path.join(OUT, `${k}.jpg`));
  // 200px 확인(컬러·흑백)
  const t = Object.keys(THUMBS).map((k) => fileUrl(path.join(OUT, `${k}.jpg`)));
  const strip = (gray) => t.map((u) => `<img src="${u}" style="width:200px;height:356px;margin:6px;${gray ? 'filter:grayscale(1)' : ''}">`).join('');
  await shoot(browser, `<!doctype html><body style="margin:0;background:#fff">${strip(false)}<br>${strip(true)}</body>`, path.join(OUT, 'raw', 'thumb-check-200px.jpg'), { w: 12 + t.length * 216, h: 740 });
  // 비교 그림 ① raw/compare-round1-round2.jpg (1차 4장 vs 2차 5장)
  const round1Files = ROUND1_CUTS.map((f) => path.join(round1Dir, f));
  const round2Files = RAW.map((c) => path.join(OUT, 'cuts', `${c.id}.jpg`));
  if (round1Files.every((f) => fs.existsSync(f))) {
    const cmpRow = (label, files) => `
      <div style="display:flex;align-items:center;gap:20px">
        <div style="width:76px;flex-shrink:0;font-family:Plex;font-weight:700;font-size:36px;color:${CREAM}">${label}</div>
        <div style="display:flex;gap:14px">${files.map((f) => `<img src="${fileUrl(f)}" style="width:216px;height:384px;object-fit:cover;border:1px solid rgba(244,241,234,.2);display:block">`).join('')}</div>
      </div>`;
    const r1r2Html = `<!doctype html><html><head><meta charset="utf-8"><style>@font-face{font-family:'Plex';src:url('${FONT('IBMPlexSansKR-Bold.ttf')}');font-weight:700}*{box-sizing:border-box;margin:0;padding:0}</style></head><body style="margin:0;padding:24px;background:#141414;display:flex;flex-direction:column;gap:24px">${cmpRow('1차', round1Files)}${cmpRow('2차', round2Files)}</body></html>`;
    await shoot(browser, r1r2Html, path.join(OUT, 'raw', 'compare-round1-round2.jpg'), { w: 1296, h: 840 });
  }
  // 비교 그림 ② compare-curve.jpg (교본 6장 / 1차 4장 / 2차 5장 감정 곡선 대조)
  const kDir = path.join(repo, 'public/reference/design-drawer/dd-20261215-1/manual');
  const kyobonFiles = ['m01-t0.jpg', 'm02-t3.jpg', 'm03-t6.jpg', 'm04-t9.jpg', 'm05-t12.jpg', 'm06-t15.jpg'].map((f) => path.join(kDir, f));
  if (kyobonFiles.every((f) => fs.existsSync(f)) && round1Files.every((f) => fs.existsSync(f))) {
    const curveCard = (file, caption = '') => `
      <div style="width:340px;flex-shrink:0;display:flex;flex-direction:column;gap:12px">
        <img src="${fileUrl(file)}" style="width:340px;height:604px;object-fit:cover;border:1px solid rgba(244,241,234,.2);display:block">
        ${caption ? `<div style="font-family:PlexMed;font-weight:500;font-size:34px;line-height:1.35;letter-spacing:-0.02em;color:${CREAM}">${escapeHtml(caption)}</div>` : ''}
      </div>`;
    const curveRow = (label, items) => `
      <div style="display:flex;align-items:flex-start;gap:24px">
        <div style="width:96px;flex-shrink:0;padding-top:24px;font-family:Plex;font-weight:700;font-size:36px;color:${YELLOW}">${label}</div>
        <div style="display:flex;gap:20px">${items.map(([f, cap]) => curveCard(f, cap)).join('')}</div>
      </div>`;
    const kyobonItems = kyobonFiles.map((f, i) => [f, v2.kyobonCurve?.[i]?.feel || '']);
    const r1Items = round1Files.map((f) => [f, '']);
    const r2Items = round2Files.map((f, i) => [f, RAW[i]?.emotion || '']);
    const curveHtml = `<!doctype html><html><head><meta charset="utf-8"><style>@font-face{font-family:'Plex';src:url('${FONT('IBMPlexSansKR-Bold.ttf')}');font-weight:700}@font-face{font-family:'PlexMed';src:url('${FONT('IBMPlexSansKR-Medium.ttf')}');font-weight:500}*{box-sizing:border-box;margin:0;padding:0}</style></head><body style="margin:0;padding:32px;background:#141414;display:flex;flex-direction:column;gap:36px">${curveRow('교본', kyobonItems)}${curveRow('1차', r1Items)}${curveRow('2차', r2Items)}</body></html>`;
    await shoot(browser, curveHtml, path.join(REF, 'compare-curve.jpg'), { w: 2360, h: 'auto' });
  }
  // 1차(raw/v1/) vs 2차 컷 비교 그림
  const v1Dir = path.join(OUT, 'raw', 'v1');
  const v1Files = RAW.map((c) => path.join(v1Dir, `${c.id}.jpg`));
  if (fs.existsSync(v1Dir) && v1Files.every((f) => fs.existsSync(f))) {
    const cmpRow = (label, urls, mb = 24) => `
      <div style="margin-bottom:${mb}px">
        <div style="font:700 36px/1.2 sans-serif;color:#111;margin-bottom:10px">${label}</div>
        <div style="display:flex;gap:16px">${urls.map((u) => `<img src="${u}" style="width:270px;height:480px;object-fit:cover;border:1px solid #ccc;display:block">`).join('')}</div>
      </div>`;
    const v1v2Html = `<!doctype html><body style="margin:0;padding:24px;background:#fafafa;font-family:sans-serif">${cmpRow('1차', v1Files.map(fileUrl), 24)}${cmpRow('2차', RAW.map((c) => fileUrl(path.join(OUT, 'cuts', `${c.id}.jpg`))), 0)}</body>`;
    await shoot(browser, v1v2Html, path.join(OUT, 'raw', 'compare-v1-v2.jpg'), { w: 1176, h: 1140 });
  }
  // 가림 자리 선 긋기(참고자료 폴더)
  for (const c of RAW) await shoot(browser, overlayHtml(path.join(OUT, 'cuts', `${c.id}.jpg`)), path.join(REF, `safe-${c.id}.jpg`));
  // 교본 · EP41(보관본) · 새 컷 3단 비교(역할별 한 줄, 옛 컷이 없으면 건너뜀)
  const K = (f) => path.join(kDir, f);
  const E = (f) => path.join(repo, 'data/youtube/transform-sheets/images/ep41-shorts-jingle-bells-l/cuts', f);
  const rows3col = [
    ['첫 훅', K('m01-t0.jpg'), E('cut-00-carol.jpg'), path.join(OUT, 'cuts', 'cut-00-gate.jpg')],
    ['반전/정답', K('m05-t12.jpg'), E('cut-12-answer.jpg'), path.join(OUT, 'cuts', 'cut-01-board.jpg')],
    ['설명 도해', K('m02-t3.jpg'), E('cut-03-tongue.jpg'), path.join(OUT, 'cuts', 'cut-02-names.jpg')],
    ['마무리', K('m06-t15.jpg'), E('cut-13-loop.jpg'), path.join(OUT, 'cuts', 'cut-03-florence.jpg')],
  ];
  if (rows3col.every(([, k, e, o]) => fs.existsSync(k) && fs.existsSync(e) && fs.existsSync(o))) {
    const cell = (u, label) => `<div style="text-align:center;font:600 26px sans-serif;color:#222"><div style="margin-bottom:8px">${label}</div><img src="${fileUrl(u)}" style="width:300px;height:533px;object-fit:cover;border:1px solid #ccc"></div>`;
    const html = `<!doctype html><body style="margin:0;padding:20px;background:#fafafa;font-family:sans-serif">${rows3col.map(([role, k, e, ours]) => `<div style="display:flex;gap:26px;align-items:flex-start;margin-bottom:26px"><div style="width:150px;font:800 30px sans-serif;padding-top:280px">${role}</div>${cell(k, '교본 49VA7-b8oyc')}${cell(e, 'EP41 (보관본)')}${cell(ours, '새 컷 EP42')}</div>`).join('')}</body>`;
    await shoot(browser, html, path.join(REF, 'compare-3col.jpg'), { w: 1180, h: 4 * 610 + 40 });
  }
} finally {
  await browser.close();
}
console.log('렌더 끝:', OUT, '·', REF);
