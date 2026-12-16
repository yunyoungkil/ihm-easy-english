// EP43 시트용 컷 6장 + 썸네일 2장 + 200px 확인 + 가림 자리 선 긋기 6장 + 비교 그림 2장을 HTML로 그려 격리 크롬으로 찍는다.
// 실행: node videos/ep43-shorts-banana-stress/scripts/render-cards.mjs
// 교본·옛 쇼츠 화면이 든 비교 그림·가림 자리 점검 그림은 public/reference/benchmark/ep43-shorts-banana-stress/에만 저장한다(커밋하지 않음).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { RAW, HOOK, ID } from './cuts.mjs';
import { SAFE, STAGE, BIG, CARD, TOP_SHADE_H } from './layout.mjs';

const repo = decodeURIComponent(new URL('../../../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, '');
const require = createRequire(path.join(repo, 'package.json'));
const { chromium } = require('playwright');

const content = JSON.parse(fs.readFileSync(new URL('./content.json', import.meta.url), 'utf8').replace(/^\uFEFF/, ''));

const OUT = path.join(repo, 'data/youtube/transform-sheets/images', ID);
const REF = path.join(repo, 'public/reference/benchmark', ID);
const IMG = path.join(repo, 'videos', ID, 'assets/images');
const fileUrl = (p) => 'file:///' + p.replace(/\\/g, '/');
const FONT = (f) => fileUrl(path.join(repo, 'public/fonts/google', f));
const pic = (name) => fileUrl(path.join(IMG, name));

for (const d of [path.join(OUT, 'cuts'), path.join(OUT, 'raw'), REF]) {
  fs.mkdirSync(d, { recursive: true });
}

const INK = '#111111';
const CREAM = '#F4F1EA';
const MUTED = '#B8B3A8';
const YELLOW = '#F5C518';
const HEARD = '#8FD0FF';
const OK = '#5BD67A';
const NG = '#FF5A5A';

const css = `
@font-face{font-family:'BlackHan';src:url('${FONT('BlackHanSans-Regular.ttf')}')}
@font-face{font-family:'Plex';src:url('${FONT('IBMPlexSansKR-Bold.ttf')}');font-weight:700}
@font-face{font-family:'PlexMed';src:url('${FONT('IBMPlexSansKR-Medium.ttf')}');font-weight:500}
@font-face{font-family:'Outfit';src:url('${FONT('Outfit-VF.ttf')}');font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0}
body{background:#000}
.f{position:relative;width:1080px;height:1920px;overflow:hidden;background:${INK};color:${CREAM}}
.bg{position:absolute;inset:0;background-size:cover;background-position:center}
.top-shade{position:absolute;left:0;top:0;width:1080px;height:${TOP_SHADE_H}px;background:linear-gradient(180deg,rgba(17,17,17,.82) 0%,rgba(17,17,17,0) 100%);pointer-events:none}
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
`;

const grainSvg = `
<svg width="1080" height="1920" style="position:absolute;inset:0;opacity:.05;pointer-events:none;z-index:99">
  <filter id="film-grain">
    <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch"/>
    <feColorMatrix type="saturate" values="0"/>
  </filter>
  <rect width="1080" height="1920" filter="url(#film-grain)"/>
</svg>`;

const escapeHtml = (s) => String(s)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const hookHtml = (isCut0 = false) => `
<div class="hook">
  <div class="hook-bar" style="background:${isCut0 ? YELLOW : MUTED}"></div>
  <div class="hook-text">
    <div class="hook-l1">${escapeHtml(HOOK[0])}</div>
    <div class="hook-l2" style="color:${isCut0 ? YELLOW : CREAM}">${escapeHtml(String(HOOK[1] || '').replace(/\*\*/g, ''))}</div>
  </div>
</div>`;

const page = (inner, { grain = true } = {}) =>
  `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body><div class="f">${inner}${grain ? grainSvg : ''}</div></body></html>`;

// ✔·✖는 글꼴·이모지가 아니라 SVG 선으로 그린다(선 굵기 약 14%, 밑에 #111 60% 선을 4px 더 굵게 깔음)
const markSvg = (type, size, opacity = 1) => {
  const sw = +(size * 0.14).toFixed(1);
  const underSw = +(sw + 4).toFixed(1);
  const color = type === 'ok' ? OK : NG;
  const d = type === 'ok'
    ? `M ${(size * 0.16).toFixed(1)} ${(size * 0.54).toFixed(1)} L ${(size * 0.40).toFixed(1)} ${(size * 0.78).toFixed(1)} L ${(size * 0.84).toFixed(1)} ${(size * 0.24).toFixed(1)}`
    : `M ${(size * 0.20).toFixed(1)} ${(size * 0.20).toFixed(1)} L ${(size * 0.80).toFixed(1)} ${(size * 0.80).toFixed(1)} M ${(size * 0.80).toFixed(1)} ${(size * 0.20).toFixed(1)} L ${(size * 0.20).toFixed(1)} ${(size * 0.80).toFixed(1)}`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" fill="none" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0;display:block${opacity < 1 ? `;opacity:${opacity}` : ''}"><path d="${d}" stroke="rgba(17,17,17,.6)" stroke-width="${underSw}"/><path d="${d}" stroke="${color}" stroke-width="${sw}"/></svg>`;
};

const stageHtml = (stage) => {
  if (!Array.isArray(stage) || !stage.length) return '';
  const itemsHtml = stage.map((item) => {
    const marks = item.marks || [];
    const marksHtml = marks.map((m, mi) => {
      const dim = m === 'ng' && marks.slice(mi + 1).includes('ok');
      return markSvg(m, STAGE.markSize, dim ? 0.45 : 1);
    }).join('');
    return `<span style="display:inline-flex;align-items:center;gap:${STAGE.gap}px"><span class="stage-word" style="font-family:Outfit;font-weight:700;font-size:${STAGE.fontSize}px;line-height:1.1;color:${item.current ? CREAM : MUTED}">${escapeHtml(item.word)}</span>${marksHtml}</span>`;
  }).join(`<span class="stage-sep" style="font-family:Outfit;font-weight:700;font-size:${STAGE.fontSize}px;line-height:1.1;color:${MUTED}">·</span>`);
  return `<div class="stage" style="position:absolute;left:${STAGE.left}px;top:${STAGE.top}px;display:flex;align-items:center;gap:${STAGE.sepGap}px;white-space:nowrap">${itemsHtml}</div>`;
};

const bigMarksHtml = (bigMarks) => {
  if (!bigMarks || !Array.isArray(bigMarks.marks) || !bigMarks.marks.length) return '';
  const spec = BIG[bigMarks.zone];
  if (!spec) throw new Error(`알 수 없는 bigMarks zone: ${bigMarks.zone}`);
  const dir = spec.dir === 'column' ? 'column' : 'row';
  const gap = spec.gap || 0;
  return `<div style="position:absolute;left:${spec.x}px;top:${spec.y}px;display:flex;flex-direction:${dir};gap:${gap}px;pointer-events:none">${bigMarks.marks.map((m) => markSvg(m, spec.size)).join('')}</div>`;
};

const fmtSubBody = (line) => {
  const raw = String(line.shown || line.text || '');
  const isHeardAll = Boolean(line.heard);
  const fontStyle = isHeardAll ? 'font-family:Plex;font-weight:700' : 'font-family:PlexMed;font-weight:500';
  const baseColor = isHeardAll ? HEARD : CREAM;
  let inner;
  if (!isHeardAll && line.heardPart && raw.includes(line.heardPart)) {
    const idx = raw.indexOf(line.heardPart);
    const before = escapeHtml(raw.slice(0, idx));
    const part = escapeHtml(line.heardPart);
    const after = escapeHtml(raw.slice(idx + line.heardPart.length));
    inner = `${before}<span style="font-family:Plex;font-weight:700;color:${HEARD}">${part}</span>${after}`;
  } else {
    inner = escapeHtml(raw);
  }
  return `<span class="sub-body" style="flex:1;min-width:0;${fontStyle};font-size:46px;line-height:1.25;letter-spacing:-0.02em;color:${baseColor};word-break:keep-all">${inner}</span>`;
};

const skitSub = (c) => {
  const items = Array.isArray(c.bottomLines) && c.bottomLines.length ? c.bottomLines : (c.lines || []);
  const rows = items.map((line) => `
    <div style="display:flex;align-items:baseline;gap:14px">
      <span style="font-family:PlexMed;font-weight:500;font-size:34px;line-height:1.25;letter-spacing:-0.02em;color:${MUTED};flex-shrink:0;white-space:nowrap">${escapeHtml(line.who)}</span>
      ${fmtSubBody(line)}
    </div>`).join('');
  return `
  <div class="sub-feather${items.length > 1 ? ' sub-feather-2' : ''}"></div>
  <div class="sub">
    <div class="sub-bar" style="background:${MUTED}"></div>
    <div class="sub-text">${rows}</div>
  </div>`;
};

const cardHtml = (card) => {
  const syllables = card?.syllables || [];
  const cells = syllables.map((item, idx) => {
    const strong = Boolean(item.strong);
    const fs = strong ? CARD.strongSize : CARD.weakSize;
    const sColor = strong ? YELLOW : MUTED;
    const nColor = strong ? CREAM : MUTED;
    return `
      <div style="grid-column:${idx + 1};grid-row:1;align-self:baseline;font-family:BlackHan;font-size:${fs}px;line-height:1;letter-spacing:-0.03em;color:${sColor};white-space:nowrap">${escapeHtml(item.s)}</div>
      <div style="grid-column:${idx + 1};grid-row:2;align-self:start;font-family:PlexMed;font-weight:500;font-size:${CARD.noteSize}px;line-height:1.2;letter-spacing:-0.02em;color:${nColor};white-space:nowrap">${escapeHtml(item.note)}</div>`;
  }).join('');
  return `<div class="card-wrap" style="position:absolute;left:${CARD.centerX}px;top:${CARD.top}px;transform:translateX(-50%);display:inline-grid;grid-template-columns:repeat(${syllables.length},auto);column-gap:${CARD.colGap}px;row-gap:${CARD.noteGap}px;justify-items:center">${cells}</div>`;
};

const renderCut = (c, idx) => {
  if (c.template === 'card') {
    const blurPx = c.background?.blurPx ?? 12;
    const brightness = c.background?.brightness ?? 0.4;
    return page(`
      <div class="bg" style="background-image:url('${pic(c.image)}');filter:blur(${blurPx}px) brightness(${brightness});transform:scale(1.06)"></div>
      <div class="top-shade"></div>
      ${hookHtml(false)}
      ${cardHtml(c.card)}
      ${skitSub(c)}`);
  }
  const zoomStyle = c.photoZoom != null ? `;transform:scale(${c.photoZoom});transform-origin:50% 40%` : '';
  return page(`
    <div class="bg" style="background-image:url('${pic(c.image)}')${zoomStyle}"></div>
    <div class="top-shade"></div>
    ${hookHtml(idx === 0)}
    ${stageHtml(c.stage)}
    ${bigMarksHtml(c.bigMarks)}
    ${skitSub(c)}`);
};

// 썸네일(1080×1920): 검은고딕 · 1줄 흰 글자(#F4F1EA) + 2줄 노랑(#F5C518) 상자 · 오른쪽 아래 15% 비움(패키징 동결)
const thumb = (bg, l1, l2, { l1Size, l1Top, l2Size, l2Top, extra = '' }) => page(`
  ${bg}
  <div style="position:absolute;left:72px;top:${l1Top}px;font-family:BlackHan;font-size:${l1Size}px;line-height:1.1;letter-spacing:-0.03em;color:${CREAM};white-space:nowrap">${escapeHtml(l1)}</div>
  <div class="thumb-l2" style="position:absolute;left:72px;top:${l2Top}px;display:inline-block;background:${YELLOW};color:${INK};font-family:BlackHan;font-size:${l2Size}px;line-height:1.0;letter-spacing:-0.03em;padding:18px 28px 14px;border-radius:6px;white-space:nowrap">${escapeHtml(l2)}</div>${extra}`);

const THUMBS = Object.fromEntries((content.thumbs || []).map((t) => {
  const shift = Number(t.photoShiftY) || 0;
  const baseBg = shift
    ? `<div class="bg" style="background-image:url('${pic(t.image)}');filter:blur(28px);transform:scale(1.15)"></div>
       <div class="bg" style="background-image:url('${pic(t.image)}');transform:translateY(${shift}px);-webkit-mask-image:linear-gradient(180deg,transparent 0,#000 170px);mask-image:linear-gradient(180deg,transparent 0,#000 170px)"></div>`
    : `<div class="bg" style="background-image:url('${pic(t.image)}')"></div>`;
  const bgLayers = t.photoZoom
    ? `<div style="position:absolute;inset:0;transform:scale(${t.photoZoom});transform-origin:50% 0">${baseBg}</div>`
    : baseBg;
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
  const tmpHtml = path.join(OUT, 'raw', '_render-tmp.html');
  fs.writeFileSync(tmpHtml, html, 'utf8');
  await pg.goto(fileUrl(tmpHtml), { waitUntil: 'load' });
  await pg.evaluate(() => document.fonts.ready);

  const stageErr = await pg.evaluate(({ maxRight, minFontSize }) => {
    const stage = document.querySelector('.stage');
    if (!stage) return null;
    const texts = [...stage.querySelectorAll('.stage-word, .stage-sep')];
    if (!texts.length) return null;
    let fs = parseFloat(getComputedStyle(texts[0]).fontSize);
    while (fs > minFontSize && stage.getBoundingClientRect().right > maxRight) {
      fs -= 2;
      for (const el of texts) el.style.fontSize = fs + 'px';
    }
    const right = stage.getBoundingClientRect().right;
    if (right > maxRight) return `단어 줄 오른쪽 끝(${Math.round(right)}px)이 ${maxRight}px를 넘음`;
    return null;
  }, { maxRight: STAGE.maxRight, minFontSize: STAGE.minFontSize });
  if (stageErr) throw new Error(`${out}: ${stageErr}`);

  const cardErr = await pg.evaluate(({ minLeft, maxRight }) => {
    const el = document.querySelector('.card-wrap');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (r.left < minLeft || r.right > maxRight) {
      return `원리 카드 가로 범위(${Math.round(r.left)}~${Math.round(r.right)}px)가 ${minLeft}~${maxRight}px 밖임`;
    }
    return null;
  }, { minLeft: SAFE.overlay.left, maxRight: SAFE.rightEdge });
  if (cardErr) throw new Error(`${out}: ${cardErr}`);

  const subErr = await pg.evaluate(() => {
    const bodies = [...document.querySelectorAll('.sub-body')];
    if (!bodies.length) return null;
    let totalLines = 0;
    for (const el of bodies) {
      const cs = getComputedStyle(el);
      const lh = parseFloat(cs.lineHeight) || (parseFloat(cs.fontSize) * 1.25);
      totalLines += Math.max(1, Math.round(el.getBoundingClientRect().height / lh));
    }
    if (totalLines >= 3) return `아래 대사 띠가 ${totalLines}줄(3줄 이상)입니다`;
    if (totalLines >= 2) document.querySelector('.sub-feather')?.classList.add('sub-feather-2');
    return null;
  });
  if (subErr) throw new Error(`${out}: ${subErr}`);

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

// 쇼츠 화면 가림 자리 선 긋기(판정용)
const overlayHtml = (img) => page(`
  <div class="bg" style="background-image:url('${fileUrl(img)}')"></div>
  <div style="position:absolute;left:0;top:0;width:1080px;height:${SAFE.overlay.top}px;background:rgba(255,0,0,.28);border-bottom:4px dashed #f33"></div>
  <div style="position:absolute;left:0;bottom:0;width:1080px;height:${SAFE.overlay.bottom}px;background:rgba(255,0,0,.28);border-top:4px dashed #f33"></div>
  <div style="position:absolute;right:0;top:${SAFE.overlay.top}px;width:${SAFE.overlay.right}px;bottom:${SAFE.overlay.bottom}px;background:rgba(255,0,0,.28);border-left:4px dashed #f33"></div>
  <div style="position:absolute;left:0;top:${SAFE.overlay.top}px;width:${SAFE.overlay.left}px;bottom:${SAFE.overlay.bottom}px;background:rgba(255,0,0,.28)"></div>`, { grain: false });

const browser = await chromium.launch();
try {
  for (let i = 0; i < RAW.length; i += 1) {
    await shoot(browser, renderCut(RAW[i], i), path.join(OUT, 'cuts', `${RAW[i].id}.jpg`));
  }
  for (const [k, fn] of Object.entries(THUMBS)) {
    await shoot(browser, fn(), path.join(OUT, `${k}.jpg`));
  }
  // 200px 확인(컬러·흑백)
  const thumbUrls = Object.keys(THUMBS).map((k) => fileUrl(path.join(OUT, `${k}.jpg`)));
  const strip = (gray) => thumbUrls.map((u) => `<img src="${u}" style="width:200px;height:356px;margin:6px;${gray ? 'filter:grayscale(1)' : ''}">`).join('');
  await shoot(browser, `<!doctype html><body style="margin:0;background:#fff">${strip(false)}<br>${strip(true)}</body>`, path.join(OUT, 'raw', 'thumb-check-200px.jpg'), { w: 12 + thumbUrls.length * 216, h: 740 });

  // 가림 자리 선 긋기(참고자료 폴더)
  for (const c of RAW) {
    await shoot(browser, overlayHtml(path.join(OUT, 'cuts', `${c.id}.jpg`)), path.join(REF, `safe-${c.id}.jpg`));
  }

  // 비교 그림 ① compare-curve.jpg (교본 7구간 / EP43 6컷 / 옛 쇼츠 6장)
  const kScenesDir = path.join(repo, 'public/reference/design-drawer/dd-20261216-1/scenes');
  const kSceneNames = ['001.jpg', '003.jpg', '005.jpg', '008.jpg', '013.jpg', '016.jpg', '017.jpg'];
  const kSceneFiles = kSceneNames.map((f) => path.join(kScenesDir, f));
  const ourCutFiles = RAW.map((c) => path.join(OUT, 'cuts', `${c.id}.jpg`));
  const ep31Dir = path.join(REF, 'ep31-frames');
  const ep31Files = fs.existsSync(ep31Dir)
    ? fs.readdirSync(ep31Dir).filter((f) => /\.jpe?g$/i.test(f)).sort().map((f) => path.join(ep31Dir, f))
    : [];

  const missingCurve = [...kSceneFiles, ...ourCutFiles].filter((f) => !fs.existsSync(f));
  if (missingCurve.length) throw new Error(`compare-curve.jpg 입력 파일 없음: ${missingCurve.join(', ')}`);
  if (ep31Files.length !== 6) throw new Error(`ep31-frames 그림이 6장이 아님 (${ep31Files.length}장)`);

  const curveCard = (file, caption = '') => `
    <div style="width:216px;flex-shrink:0;display:flex;flex-direction:column;gap:10px">
      <img src="${fileUrl(file)}" style="width:216px;height:384px;object-fit:cover;border:1px solid rgba(244,241,234,.2);display:block">
      ${caption ? `<div style="width:216px;font-family:PlexMed;font-weight:500;font-size:34px;line-height:1.3;letter-spacing:-0.02em;color:${CREAM};word-break:keep-all">${escapeHtml(caption)}</div>` : ''}
    </div>`;
  const curveRow = (label, items) => `
    <div style="display:flex;align-items:flex-start;gap:24px">
      <div style="width:140px;flex-shrink:0;padding-top:16px;font-family:Plex;font-weight:700;font-size:36px;color:${YELLOW};white-space:nowrap">${label}</div>
      <div style="display:flex;gap:20px">${items.map(([f, cap]) => curveCard(f, cap)).join('')}</div>
    </div>`;

  const kyobonItems = kSceneFiles.map((f, i) => [f, String(content.kyobonCurve?.[i]?.feel || '').split(' — ')[0]]);
  const ep43Items = ourCutFiles.map((f, i) => [f, String(RAW[i]?.emotion || '').split(' — ')[0]]);
  const ep31Items = ep31Files.map((f) => [f, '']);

  const curveHtml = `<!doctype html><html><head><meta charset="utf-8"><style>@font-face{font-family:'Plex';src:url('${FONT('IBMPlexSansKR-Bold.ttf')}');font-weight:700}@font-face{font-family:'PlexMed';src:url('${FONT('IBMPlexSansKR-Medium.ttf')}');font-weight:500}*{box-sizing:border-box;margin:0;padding:0}</style></head><body style="margin:0;padding:32px;background:#141414;display:flex;flex-direction:column;gap:36px">${curveRow('교본', kyobonItems)}${curveRow('EP43', ep43Items)}${curveRow('옛 쇼츠', ep31Items)}</body></html>`;
  await shoot(browser, curveHtml, path.join(REF, 'compare-curve.jpg'), { w: 1860, h: 'auto' });

  // 비교 그림 ② compare-cuts.jpg (교본 캡처 vs 우리 컷 6열)
  const benchCuts = content.sheet?.benchmark?.cuts || [];
  const cutPairs = benchCuts.map((bc) => {
    const idx = Number(String(bc.ourCut || '').replace(/^cut:/, ''));
    const ourFile = path.join(OUT, 'cuts', `${RAW[idx].id}.jpg`);
    const kFile = path.join(repo, bc.kyobonCapture);
    if (!fs.existsSync(kFile)) throw new Error(`compare-cuts.jpg 교본 그림 없음: ${kFile}`);
    if (!fs.existsSync(ourFile)) throw new Error(`compare-cuts.jpg 우리 그림 없음: ${ourFile}`);
    return { role: bc.role, kFile, ourFile };
  });

  const gridCells = [
    '<div></div>',
    ...cutPairs.map((p, i) => `<div style="grid-column:${i + 2};grid-row:1;align-self:end;width:216px;font-family:Plex;font-weight:700;font-size:34px;line-height:1.25;letter-spacing:-0.02em;color:${CREAM};word-break:keep-all">${escapeHtml(p.role)}</div>`),
    `<div style="grid-column:1;grid-row:2;align-self:center;font-family:Plex;font-weight:700;font-size:36px;color:${YELLOW};white-space:nowrap">교본</div>`,
    ...cutPairs.map((p, i) => `<img src="${fileUrl(p.kFile)}" style="grid-column:${i + 2};grid-row:2;width:216px;height:384px;object-fit:cover;border:1px solid rgba(244,241,234,.2);display:block">`),
    `<div style="grid-column:1;grid-row:3;align-self:center;font-family:Plex;font-weight:700;font-size:36px;color:${YELLOW};white-space:nowrap">우리</div>`,
    ...cutPairs.map((p, i) => `<img src="${fileUrl(p.ourFile)}" style="grid-column:${i + 2};grid-row:3;width:216px;height:384px;object-fit:cover;border:1px solid rgba(244,241,234,.2);display:block">`),
  ].join('');

  const cutsHtml = `<!doctype html><html><head><meta charset="utf-8"><style>@font-face{font-family:'Plex';src:url('${FONT('IBMPlexSansKR-Bold.ttf')}');font-weight:700}*{box-sizing:border-box;margin:0;padding:0}</style></head><body style="margin:0;padding:32px;background:#141414"><div style="display:grid;grid-template-columns:110px repeat(${cutPairs.length},216px);column-gap:20px;row-gap:18px;align-items:start">${gridCells}</div></body></html>`;
  await shoot(browser, cutsHtml, path.join(REF, 'compare-cuts.jpg'), { w: 1600, h: 'auto' });
} finally {
  await browser.close();
}

console.log('렌더 끝:', OUT, '·', REF);
