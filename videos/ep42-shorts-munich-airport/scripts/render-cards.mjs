// EP42 시트용 컷 4장 + 썸네일 2장 + 200px 확인 + (참고자료 폴더) 교본·EP41·새 컷 3단 비교와 쇼츠 가림 자리 선 긋기를 HTML로 그려 격리 크롬으로 찍는다.
// 실행: node videos/ep42-shorts-munich-airport/scripts/render-cards.mjs
// 교본·EP41 그림이 든 비교 그림은 public/reference/(커밋하지 않음, 드라이브 동기화)에만 저장한다 — 경쟁 화면을 저장소에 올리지 않기 위해.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { RAW, HOOK, ID } from './cuts.mjs';
import { BOARD_V2, THUMB_B_TILE, SAFE } from './layout.mjs';

const repo = decodeURIComponent(new URL('../../../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, '');
const require = createRequire(path.join(repo, 'package.json'));
const { chromium } = require('playwright');

const OUT = path.join(repo, 'data/youtube/transform-sheets/images', ID);
const REF = path.join(repo, 'public/reference/benchmark', ID);
const IMG = path.join(repo, 'videos', ID, 'assets/images');
const fileUrl = (p) => 'file:///' + p.replace(/\\/g, '/');
const FONT = (f) => fileUrl(path.join(repo, 'public/fonts/google', f));
const pic = (name) => fileUrl(path.join(IMG, name));
for (const d of [path.join(OUT, 'cuts'), path.join(OUT, 'raw'), REF]) fs.mkdirSync(d, { recursive: true });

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

const CUTS = {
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

// 썸네일(1080×1920): 검은고딕 · 1줄 흰 글자(#F4F1EA) + 2줄 노랑(#F5C518) 상자 · 오른쪽 아래 15% 비움(썸네일 규칙 그대로, 패키징 동결)
const thumb = (bg, l1, l2, { l1Size, l1Top, l2Size, l2Top, extra = '' }) => page(`
  ${bg}
  <div style="position:absolute;left:72px;top:${l1Top}px;font-family:BlackHan;font-size:${l1Size}px;line-height:1.1;letter-spacing:-0.03em;color:${CREAM};white-space:nowrap">${l1}</div>
  <div style="position:absolute;left:72px;top:${l2Top}px;display:inline-block;background:${YELLOW};color:${INK};font-family:BlackHan;font-size:${l2Size}px;line-height:1.0;letter-spacing:-0.03em;padding:18px 28px 14px;border-radius:6px;white-space:nowrap">${l2}</div>${extra}`);

const tileW = THUMB_B_TILE.x1 - THUMB_B_TILE.x0;
const tileH = THUMB_B_TILE.y1 - THUMB_B_TILE.y0;
const tileFs = THUMB_B_TILE.fontSize || Math.round(tileH * 0.55);

const THUMBS = {
  'thumb-A': () => thumb(
    `<div class="bg" style="background-image:url('${pic('thumbA-person-v2.jpg')}')"></div>
     <div style="position:absolute;left:0;top:0;width:1080px;height:620px;background:linear-gradient(180deg,rgba(17,17,17,.82) 0%,rgba(17,17,17,.50) 50%,rgba(17,17,17,0) 100%);pointer-events:none"></div>`,
    "방송에서 '뮤닉'",
    '어디 가는 거죠?',
    { l1Size: 84, l1Top: 240, l2Size: 116, l2Top: 342 },
  ),
  // B는 정답(뮌헨)을 미리 말하지 않는다.
  'thumb-B': () => thumb(
    `<div class="bg" style="background-image:url('${pic('thumbB-board-v2.jpg')}')"></div>
     <div style="position:absolute;left:0;top:0;width:1080px;height:720px;background:linear-gradient(180deg,rgba(17,17,17,.82) 0%,rgba(17,17,17,.56) 46%,rgba(17,17,17,0) 100%);pointer-events:none"></div>`,
    '우리 지도엔 없는',
    "'뮤닉'행 비행기",
    {
      l1Size: 82, l1Top: 386, l2Size: 114, l2Top: 488,
      extra: `
      <div style="position:absolute;left:${THUMB_B_TILE.x0}px;top:${THUMB_B_TILE.y0}px;width:${tileW}px;height:${tileH}px;background:#1E1C16;border-radius:4px;overflow:hidden;display:flex;align-items:center;justify-content:center">
        <div style="position:absolute;left:0;top:0;bottom:0;width:6px;background:${YELLOW}"></div>
        <span style="position:relative;font-family:BlackHan;font-size:${tileFs}px;line-height:1;letter-spacing:-0.03em;color:${YELLOW};white-space:nowrap">= ?</span>
        <div style="position:absolute;left:0;right:0;top:50%;height:1.5px;margin-top:-0.75px;background:rgba(0,0,0,.65);pointer-events:none"></div>
      </div>`,
    },
  ),
};

async function shoot(browser, html, out, { w = 1080, h = 1920 } = {}) {
  const pg = await browser.newPage({ viewport: { width: w, height: h } });
  // setContent(about:blank)에서는 file:// 그림·글꼴이 막힌다 — EP41처럼 임시 파일로 열어야 한다
  const tmpHtml = path.join(OUT, 'raw', '_render-tmp.html');
  fs.writeFileSync(tmpHtml, html, 'utf8');
  await pg.goto(fileUrl(tmpHtml), { waitUntil: 'load' });
  await pg.evaluate(() => document.fonts.ready);
  await pg.waitForTimeout(150);
  await pg.screenshot({ path: out, type: 'jpeg', quality: 90, clip: { x: 0, y: 0, width: w, height: h } });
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
  for (const c of RAW) await shoot(browser, CUTS[c.id](), path.join(OUT, 'cuts', `${c.id}.jpg`));
  for (const [k, fn] of Object.entries(THUMBS)) await shoot(browser, fn(), path.join(OUT, `${k}.jpg`));
  // 200px 확인(컬러·흑백)
  const t = Object.keys(THUMBS).map((k) => fileUrl(path.join(OUT, `${k}.jpg`)));
  const strip = (gray) => t.map((u) => `<img src="${u}" style="width:200px;height:356px;margin:6px;${gray ? 'filter:grayscale(1)' : ''}">`).join('');
  await shoot(browser, `<!doctype html><body style="margin:0;background:#fff">${strip(false)}<br>${strip(true)}</body>`, path.join(OUT, 'raw', 'thumb-check-200px.jpg'), { w: 12 + t.length * 216, h: 740 });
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
  // 교본 · EP41(보관본) · 새 컷 3단 비교(역할별 한 줄)
  const K = (f) => fileUrl(path.join(repo, 'public/reference/design-drawer/dd-20261215-1/manual', f));
  const E = (f) => fileUrl(path.join(repo, 'data/youtube/transform-sheets/images/ep41-shorts-jingle-bells-l/cuts', f));
  const rows = [
    ['첫 훅', K('m01-t0.jpg'), E('cut-00-carol.jpg'), 'cut-00-gate'],
    ['반전/정답', K('m05-t12.jpg'), E('cut-12-answer.jpg'), 'cut-01-board'],
    ['설명 도해', K('m02-t3.jpg'), E('cut-03-tongue.jpg'), 'cut-02-names'],
    ['마무리', K('m06-t15.jpg'), E('cut-13-loop.jpg'), 'cut-03-florence'],
  ];
  const cell = (u, label) => `<div style="text-align:center;font:600 26px sans-serif;color:#222"><div style="margin-bottom:8px">${label}</div><img src="${u}" style="width:300px;height:533px;object-fit:cover;border:1px solid #ccc"></div>`;
  const html = `<!doctype html><body style="margin:0;padding:20px;background:#fafafa;font-family:sans-serif">${rows.map(([role, k, e, ours]) => `<div style="display:flex;gap:26px;align-items:flex-start;margin-bottom:26px"><div style="width:150px;font:800 30px sans-serif;padding-top:280px">${role}</div>${cell(k, '교본 49VA7-b8oyc')}${cell(e, 'EP41 (보관본)')}${cell(fileUrl(path.join(OUT, 'cuts', ours + '.jpg')), '새 컷 EP42')}</div>`).join('')}</body>`;
  await shoot(browser, html, path.join(REF, 'compare-3col.jpg'), { w: 1180, h: 4 * 610 + 40 });
} finally {
  await browser.close();
}
console.log('렌더 끝:', OUT, '·', REF);
