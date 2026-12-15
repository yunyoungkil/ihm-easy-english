// EP42 시트용 컷 4장 + 썸네일 2장 + 200px 확인 + (참고자료 폴더) 교본·EP41·새 컷 3단 비교와 쇼츠 가림 자리 선 긋기를 HTML로 그려 격리 크롬으로 찍는다.
// 실행: node videos/ep42-shorts-munich-airport/scripts/render-cards.mjs
// 교본·EP41 그림이 든 비교 그림은 public/reference/(커밋하지 않음, 드라이브 동기화)에만 저장한다 — 경쟁 화면을 저장소에 올리지 않기 위해.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { RAW, HOOK, ID } from './cuts.mjs';
import { BOARD_ROWS, BOARD_SHIFT, SAFE } from './layout.mjs';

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
const YELLOW = '#F5C518';
const HEARD = '#8FD0FF'; // 들린 소리(교본의 🇺🇸 파란 자막 장치를 우리 귀 쪽으로 뒤집어 씀)
const GREY = '#BDBDBD';

const css = `
@font-face{font-family:'BlackHan';src:url('${FONT('BlackHanSans-Regular.ttf')}')}
@font-face{font-family:'Plex';src:url('${FONT('IBMPlexSansKR-Bold.ttf')}');font-weight:700}
@font-face{font-family:'PlexMed';src:url('${FONT('IBMPlexSansKR-Medium.ttf')}');font-weight:500}
@font-face{font-family:'Outfit';src:url('${FONT('Outfit-VF.ttf')}');font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0}
body{background:#000}
.f{position:relative;width:1080px;height:1920px;overflow:hidden;background:${INK};color:#fff}
.bg{position:absolute;inset:0;background-size:cover;background-position:center}
.shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(0,0,0,.55) 0%,rgba(0,0,0,0) 26%,rgba(0,0,0,0) 62%,rgba(0,0,0,.78) 100%)}
.hook{position:absolute;top:${SAFE.hookTop}px;left:${(SAFE.overlay.left + SAFE.rightEdge) / 2}px;transform:translateX(-50%);background:${INK};padding:16px 40px 20px;border-radius:6px;text-align:center;font-family:BlackHan;font-size:64px;line-height:1.18;white-space:nowrap;box-shadow:0 6px 24px rgba(0,0,0,.35)}
.hook b{color:${YELLOW};font-weight:400}
.sub{position:absolute;left:${SAFE.overlay.left + 12}px;right:${1080 - SAFE.rightEdge}px;bottom:${1920 - SAFE.subBottom}px;text-align:center}
.sub .box{display:inline-block;background:rgba(17,17,17,.88);border-radius:8px;padding:18px 34px 22px;font-family:Plex;font-weight:700;font-size:48px;line-height:1.3}
.en{font-family:Outfit;font-weight:600}
.y{color:${YELLOW}}
.heard{color:${HEARD}}
`;

const hookHtml = () => `<div class="hook">${HOOK[0]}<br><b>${HOOK[1].replace(/\*\*/g, '')}</b></div>`;
const page = (inner) => `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body><div class="f">${inner}</div></body></html>`;

// 안내판 한 줄만 색을 살리고 나머지는 흑백(단계 목차 [2-4] · 서랍 m06-t150). 줄이 사다리꼴이라 다각형으로 자른다.
const boardFocus = (row, tag, { dim = 0.6, tagSize = 60 } = {}) => {
  const q = BOARD_ROWS[row];
  const dy = BOARD_SHIFT[row] || 0;
  const poly = q.map(([x, y]) => `${x}px ${y}px`).join(',');
  const pts = q.map(([x, y]) => `${x},${y}`).join(' ');
  // 꼬리표는 강조한 줄 안(오른쪽 시각·게이트 칸 위)에 얹는다 — 줄 아래에 두면 다음 줄 도시와 짝으로 읽혔다(12/15 백지 눈 검수 지적).
  const TAG_H = tagSize + 30; // 꼬리표는 시각·게이트 칸 폭 안에만(88px일 때 FLORENCE 끝 CE를 덮음 — 12/16 재확인 지적)
  const tx = (SAFE.rightEdge - 130 - q[0][0]) / (q[1][0] - q[0][0]);
  const mid = (q[0][1] + (q[1][1] - q[0][1]) * tx + q[3][1] + (q[2][1] - q[3][1]) * tx) / 2;
  const tagTop = Math.round(mid - TAG_H / 2);
  // 사진을 위아래로 민 자리에 생기는 단색 경계선을 부드럽게 덮는다(검수 지적: 위·아래 검은 띠 끊김).
  const seam = dy > 0
    ? `<div style="position:absolute;inset:0;background:linear-gradient(180deg,${INK} 0,${INK} ${dy}px,rgba(17,17,17,0) ${dy + 200}px)"></div>`
    : dy < 0 ? `<div style="position:absolute;inset:0;background:linear-gradient(0deg,${INK} 0,${INK} ${-dy}px,rgba(17,17,17,0) ${-dy + 200}px)"></div>` : '';
  return `
  <div style="position:absolute;inset:0;transform:translateY(${dy}px)">
    <div class="bg" style="background-image:url('${pic('flap-board-v1.jpg')}');filter:grayscale(1) brightness(${dim})"></div>
    <div class="bg" style="background-image:url('${pic('flap-board-v1.jpg')}');clip-path:polygon(${poly})"></div>
    <svg width="1080" height="1920" style="position:absolute;inset:0"><polygon points="${pts}" fill="none" stroke="${YELLOW}" stroke-width="8" stroke-linejoin="round"/></svg>
    <div style="position:absolute;right:${1080 - SAFE.rightEdge}px;top:${tagTop}px;background:${YELLOW};color:${INK};font-family:BlackHan;font-size:${tagSize}px;line-height:1;padding:12px 22px 18px;border-radius:6px;box-shadow:0 0 0 6px ${INK}">${tag}</div>
  </div>${seam}`;
};

// 아래 띠 글은 cuts.mjs(단일 원본)에서 읽는다 — 그림과 시트 글이 어긋나지 않게(검수 지적). 따옴표 소리는 들린 소리 색, 영어는 Outfit.
const fmtBottom = (s) => String(s)
  .replace(/\b([A-Z][A-Za-z]+)\b/g, '<span class="en">$1</span>')
  .replace(/'([^']+)'/g, `<span class="heard">'$1'</span>`);
const sub = (id) => `<div class="sub"><div class="box">${fmtBottom(RAW.find((c) => c.id === id).bottom)}</div></div>`;

const CUTS = {
  'cut-00-gate': () => page(`
    <div class="bg" style="background-image:url('${pic('gate-traveler-v1.jpg')}')"></div>
    <div class="shade"></div>
    ${hookHtml()}
    ${sub('cut-00-gate')}`),
  'cut-01-board': () => page(`
    ${boardFocus('munich', '= 뮌헨')}
    ${hookHtml()}
    ${sub('cut-01-board')}`),
  'cut-02-names': () => page(`
    <div class="bg" style="background-image:url('${pic('flap-board-v1.jpg')}');filter:grayscale(1) brightness(.22) blur(7px);transform:scale(1.05)"></div>
    ${hookHtml()}
    <div style="position:absolute;left:110px;top:515px;width:770px">
      <div style="font-family:PlexMed;font-weight:500;font-size:40px;color:${GREY}">독일 사람이 부르는 이름 → 우리 지도</div>
      <div style="display:flex;align-items:baseline;gap:34px;margin-top:10px"><span class="en" style="font-weight:500;font-size:84px;color:#E6E6E6">München</span><span style="font-family:BlackHan;font-size:130px;line-height:1.15">뮌헨</span></div>
    </div>
    <div style="position:absolute;left:140px;top:745px;width:6px;height:140px;background:#5A5A5A"></div>
    <div style="position:absolute;left:121px;top:793px;width:44px;height:44px;border-radius:50%;background:${YELLOW}"></div>
    <div style="position:absolute;left:190px;top:788px;font-family:PlexMed;font-weight:500;font-size:40px;color:${GREY}">같은 도시 하나</div>
    <div style="position:absolute;left:110px;top:895px;width:770px">
      <div style="font-family:PlexMed;font-weight:500;font-size:40px;color:${GREY}">영어 이름 → 공항 방송</div>
      <div style="display:flex;align-items:baseline;gap:34px;margin-top:10px"><span class="en" style="font-weight:500;font-size:84px;color:#E6E6E6">Munich</span><span class="y" style="font-family:BlackHan;font-size:130px;line-height:1.15">뮤닉</span></div>
    </div>
    ${sub('cut-02-names')}`),
  'cut-03-florence': () => page(`
    ${boardFocus('florence', '= 피렌체')}
    ${hookHtml()}
    ${sub('cut-03-florence')}`),
};

// 썸네일(1080×1920): 검은고딕 · 1줄 흰 글자 + 2줄 노랑 상자 · 오른쪽 아래 15% 비움(썸네일 규칙 그대로, 패키징 동결)
const thumb = (bg, l1, l2, { top = 300, extra = '' } = {}) => page(`
  ${bg}
  <div style="position:absolute;left:70px;top:${top}px;width:940px">
    <div style="font-family:BlackHan;font-size:132px;line-height:1.12;color:#fff;text-shadow:0 6px 26px rgba(0,0,0,.6)">${l1}</div>
    <div style="display:inline-block;margin-top:18px;background:${YELLOW};color:${INK};font-family:BlackHan;font-size:132px;line-height:1.08;padding:10px 30px 18px;border-radius:8px">${l2}</div>
  </div>${extra}`);
const THUMBS = {
  'thumb-A': () => thumb(`<div class="bg" style="background-image:url('${pic('gate-traveler-v1.jpg')}')"></div><div class="shade"></div>`, "방송에서 '뮤닉'", '어디 가는 거죠?', { top: 250 }),
  // B는 정답(뮌헨)을 미리 말하지 않는다. C(같은 안내판 사진 + 피렌체 노출)는 12/15 검수 뒤 뺐다 — 옛 그림은 thumb-C-v1.jpg로 보관.
  'thumb-B': () => thumb(boardFocus('munich', '?'), '우리 지도엔 없는', "'뮤닉'행 비행기", { top: 210 }),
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
  <div style="position:absolute;left:0;top:${SAFE.overlay.top}px;width:${SAFE.overlay.left}px;bottom:${SAFE.overlay.bottom}px;background:rgba(255,0,0,.28)"></div>`);

const browser = await chromium.launch();
try {
  for (const c of RAW) await shoot(browser, CUTS[c.id](), path.join(OUT, 'cuts', `${c.id}.jpg`));
  for (const [k, fn] of Object.entries(THUMBS)) await shoot(browser, fn(), path.join(OUT, `${k}.jpg`));
  // 200px 확인(컬러·흑백)
  const t = Object.keys(THUMBS).map((k) => fileUrl(path.join(OUT, `${k}.jpg`)));
  const strip = (gray) => t.map((u) => `<img src="${u}" style="width:200px;height:356px;margin:6px;${gray ? 'filter:grayscale(1)' : ''}">`).join('');
  await shoot(browser, `<!doctype html><body style="margin:0;background:#fff">${strip(false)}<br>${strip(true)}</body>`, path.join(OUT, 'raw', 'thumb-check-200px.jpg'), { w: 12 + t.length * 216, h: 740 });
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
