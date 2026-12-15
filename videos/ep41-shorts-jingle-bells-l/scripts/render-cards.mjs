// EP41 시트용 썸네일 3장 + 200px 비교 시트 + 컷 카드 15장(1080×1920)을 HTML로 그려 격리 크롬(창 없는 새 브라우저)으로 찍는다.
// 세계: 겨울밤 잉크(#12161F) × 캐럴 악보 크림 종이(#F2EADB) × 황동 방울(#C9973F, L 자리에만). 빨강·초록 공식·눈송이 입자 없음.
// 글꼴(공용 서랍 public/fonts/google): Hahmlet(활판 세리프, 제목·훅·영어 활자) · IBM Plex Sans KR(아래 자막) · Outfit(숫자).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { RAW, HOOK, ID } from './cuts.mjs';

const repo = decodeURIComponent(new URL('../../../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, '');
const require = createRequire(path.join(repo, 'package.json'));
const { chromium } = require('playwright');

const OUT = path.join(repo, 'data/youtube/transform-sheets/images', ID);
const IMG = path.join(repo, 'videos', ID, 'assets/images');
const FONT = (f) => 'file:///' + path.join(repo, 'public/fonts/google', f).replace(/\\/g, '/');
const pic = (name) => {
  for (const ext of ['.jpg', '.png']) {
    const p = path.join(IMG, name + ext);
    if (fs.existsSync(p)) return 'file:///' + p.replace(/\\/g, '/');
  }
  return '';
};
fs.mkdirSync(path.join(OUT, 'cuts'), { recursive: true });
fs.mkdirSync(path.join(OUT, 'raw'), { recursive: true });

const INK = '#12161F', PAPER = '#F2EADB', BRASS = '#C9973F', BRASS_HI = '#E3B25A', TEXT = '#111111';

// 영어 낱말에서 L만 황동색으로(어간은 잉크/크림 그대로)
const hl = (word, base = PAPER) => String(word).replace(/[Ll]/g, (m) => `<span style="color:${BRASS_HI}">${m}</span>`).replace(/^/, `<span style="color:${base}">`) + '</span>';

const css = `
@font-face{font-family:'Hahmlet';src:url('${FONT('Hahmlet-VF.ttf')}');font-weight:100 900}
@font-face{font-family:'Plex';src:url('${FONT('IBMPlexSansKR-Bold.ttf')}');font-weight:700}
@font-face{font-family:'Outfit';src:url('${FONT('Outfit-VF.ttf')}');font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0}
body{background:#000}
.f{position:relative;overflow:hidden;background:${INK};color:${PAPER}}
.paper{background:${PAPER};color:${TEXT}}
.paper::after{content:'';position:absolute;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(17,17,17,.035) 0 2px,transparent 2px 7px)}
.photo{position:absolute;inset:0;background-size:cover;background-position:center}
.serif{font-family:'Hahmlet';font-weight:800;letter-spacing:-0.02em;white-space:nowrap}
.serif9{font-family:'Hahmlet';font-weight:900;letter-spacing:-0.025em;white-space:nowrap}
.en{font-family:'Hahmlet';font-weight:700;letter-spacing:0.02em;white-space:nowrap}
.num{font-family:'Outfit';font-weight:800;white-space:nowrap}
/* 위 훅 띠: 잉크 그라데이션 위 세리프 두 줄, 둘째 줄 황동 밑줄 */
.hook{position:absolute;left:0;right:0;top:0;height:300px;padding:54px 64px 0;display:flex;flex-direction:column;gap:6px;z-index:6;background:linear-gradient(180deg,rgba(18,22,31,.95) 0%,rgba(18,22,31,.8) 70%,rgba(18,22,31,0) 100%)}
.hook .l1{font-family:'Hahmlet';font-weight:800;font-size:70px;line-height:1.08;color:${PAPER};white-space:nowrap}
.hook .l1 .L{color:${BRASS_HI}}
.hook .l2{font-family:'Hahmlet';font-weight:900;font-size:84px;line-height:1.08;color:${PAPER};white-space:nowrap}
.hook .l2 b{font-weight:900;background:linear-gradient(transparent 66%, ${BRASS} 66%, ${BRASS} 92%, transparent 92%)}
/* 아래 정보 띠: 크림 종이 칩 위 잉크 자막 50px + 세기 칸 */
.bottom{position:absolute;left:56px;right:56px;top:1470px;min-height:170px;display:flex;align-items:center;justify-content:center;text-align:center;z-index:6}
.bottom span.sub{display:inline-block;font-family:'Plex';font-weight:700;font-size:50px;line-height:1.35;word-break:keep-all;color:${TEXT};background:rgba(242,234,219,.96);padding:16px 34px;border-radius:14px;box-shadow:0 12px 30px rgba(0,0,0,.35)}
.bottom .dots{display:flex;justify-content:center;gap:20px;margin-top:18px}
.bottom .dot{width:34px;height:34px;border-radius:50%;border:5px solid ${BRASS};background:rgba(18,22,31,.55)}
.bottom .dot.on{background:${BRASS_HI};border-color:${BRASS_HI}}
`;

const W = 1080, H = 1920;
const frames = [];
const add = (file, inner, cls = '') => frames.push({ file, html: `<div class="f ${cls}" style="width:${W}px;height:${H}px">${inner}</div>` });
const hook = () => `<div class="hook"><div class="l1">${HOOK[0].replace('L', '<span class="L">L</span>')}</div><div class="l2"><b>${HOOK[1].replace(/\*\*/g, '')}</b></div></div>`;
const raw = Object.fromEntries(RAW.map((c) => [c.id, c]));
const bottom = (id, { dots = 0, on = 0 } = {}) => {
  const d = dots ? '<div class="dots">' + Array.from({ length: dots }, (_, i) => `<div class="dot ${i < on ? 'on' : ''}"></div>`).join('') + '</div>' : '';
  return `<div class="bottom"><div><span class="sub">${raw[id].bottom}</span>${d}</div></div>`;
};
const bellsPhoto = (pos = 'center 62%', scale = 1) => `<div class="photo" style="background-image:url('${pic('sleigh-bells')}');background-position:${pos};transform:scale(${scale})"></div>`;
const shade = `<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(18,22,31,.2) 0%,rgba(18,22,31,0) 40%,rgba(18,22,31,.35) 78%,rgba(18,22,31,.7) 100%)"></div>`;

// 혀 단면 선화(옆에서 본 입): 윗니·입천장·혀. end=true면 혀 뒤쪽이 솟는 황동 선 + 울림 물결
const tongueSvg = (end) => `
<svg width="880" height="620" viewBox="0 0 880 620" xmlns="http://www.w3.org/2000/svg" style="display:block">
  <path d="M90 250 Q110 200 170 190 L200 190" fill="none" stroke="${TEXT}" stroke-width="9" stroke-linecap="round"/>
  <path d="M200 190 Q330 110 520 120 Q690 130 790 230" fill="none" stroke="${TEXT}" stroke-width="9" stroke-linecap="round"/>
  <path d="M176 192 L168 262 Q184 272 200 262 L204 196" fill="${PAPER}" stroke="${TEXT}" stroke-width="7" stroke-linejoin="round"/>
  <path d="M120 470 Q150 330 196 268 Q230 300 300 330 Q420 360 520 ${end ? '250' : '330'} Q640 ${end ? '200' : '320'} 760 380 Q800 430 790 520" fill="none" stroke="${end ? TEXT : TEXT}" stroke-width="12" stroke-linecap="round"/>
  ${end ? `<path d="M430 318 Q520 236 610 226" fill="none" stroke="${BRASS}" stroke-width="16" stroke-linecap="round"/>
  <circle cx="560" cy="200" r="40" fill="none" stroke="${BRASS}" stroke-width="5" opacity=".9"/>
  <circle cx="560" cy="200" r="72" fill="none" stroke="${BRASS}" stroke-width="4" opacity=".55"/>` : ''}
  <circle cx="198" cy="266" r="13" fill="${BRASS}"/>
  <text x="150" y="560" font-family="Plex" font-weight="700" font-size="40" fill="${TEXT}">혀끝 · 윗니 뒤</text>
  ${end ? `<text x="500" y="560" font-family="Plex" font-weight="700" font-size="40" fill="#7A5A1E">혀 뒤쪽도 위로</text>` : ''}
</svg>`;

// ---------------- 썸네일 3장 (서로 다른 3개 구도, 우측 하단 15% 비움) ----------------
// A: 황동 썰매 방울 + "징글벨, / '벨스' 아니에요" + BELLS(L 황동)
add('thumb-A.jpg', `
  ${bellsPhoto('center 70%')}
  <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(18,22,31,.96) 0%,rgba(18,22,31,.78) 38%,rgba(18,22,31,0) 62%)"></div>
  <div style="position:absolute;left:64px;top:150px">
    <div class="serif9" style="font-size:150px;line-height:1.06;color:${PAPER}">징글벨,</div>
    <div class="serif9" style="font-size:124px;line-height:1.14;color:${PAPER};margin-top:18px"><span style="color:${BRASS_HI}">'벨스'</span> 아니에요</div>
  </div>
  <div class="en" style="position:absolute;left:64px;top:1440px;font-size:150px;text-shadow:0 6px 24px rgba(0,0,0,.85)">${hl('BELLS')}</div>
`);

// B: 무지 우유팩 + "밀크가 / '미역'?" + MILK(L 황동) — 시청자 댓글 날것 어휘("미여~억")를 질문으로
add('thumb-B.jpg', `
  <div class="photo" style="background-image:url('${pic('milk-carton')}');background-position:center 55%"></div>
  <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(242,234,219,.97) 0%,rgba(242,234,219,.86) 34%,rgba(242,234,219,0) 56%)"></div>
  <div style="position:absolute;left:64px;top:150px">
    <div class="serif9" style="font-size:148px;line-height:1.06;color:${TEXT}">밀크가</div>
    <div class="serif9" style="font-size:168px;line-height:1.1;color:${TEXT};margin-top:40px"><span style="display:inline-block;line-height:1;background:${BRASS};color:${PAPER};padding:14px 26px 22px;border-radius:14px">'미역'</span>?</div>
  </div>
  <div class="en" style="position:absolute;left:64px;top:1470px;font-size:150px;color:${TEXT}">MI<span style="color:${BRASS}">L</span>K</div>
`);

// C: 잉크 바탕 활판 캐럴 한 줄 + L 여섯 자리 빈 동그라미 + "L, 몇 번 들려요?"
add('thumb-C.jpg', `
  <div style="position:absolute;inset:0;background:${INK}"></div>
  <div class="paper" style="position:absolute;left:0;right:0;top:0;height:330px;padding:60px 64px;display:flex;align-items:center">
    <div class="serif9" style="font-size:118px;color:${TEXT}"><span style="color:#8A6420">L</span>, 몇 번 들려요?</div>
  </div>
  <div style="position:absolute;left:64px;right:64px;top:450px">
    <div class="en" style="font-size:128px;line-height:1.32">Jingle bells,</div>
    <div class="en" style="font-size:128px;line-height:1.32">jingle bells,</div>
    <div class="en" style="font-size:128px;line-height:1.32">jingle all</div>
    <div class="en" style="font-size:128px;line-height:1.32;color:rgba(242,234,219,.6)">the way ♪</div>
  </div>
`);

// ---------------- 컷 카드 15장 ----------------
add('cuts/cut-00-carol.jpg', `
  ${bellsPhoto()}${shade}
  ${hook()}
  <div class="en" style="position:absolute;left:0;right:0;top:1180px;text-align:center;font-size:104px;text-shadow:0 6px 24px #000">${hl('Jingle bells ♪')}</div>
  ${bottom('cut-00-carol')}
`);
add('cuts/cut-01-question.jpg', `
  ${hook()}
  <div style="position:absolute;left:0;right:0;top:640px;text-align:center">
    <div class="serif9" style="display:inline-block;font-size:250px;color:${TEXT};border:10px solid ${TEXT};padding:10px 64px;border-radius:20px;transform:rotate(-2deg)">벨스</div>
  </div>
  <div class="num" style="position:absolute;right:120px;top:560px;font-size:120px;color:${BRASS}">?</div>
  ${bottom('cut-01-question')}
`, 'paper');
add('cuts/cut-02-bells.jpg', `
  ${hook()}
  <div class="en" style="position:absolute;left:0;right:0;top:560px;text-align:center;font-size:270px;color:${TEXT}">BE<span style="color:${BRASS}">LL</span>S</div>
  <div style="position:absolute;left:0;right:0;top:960px;text-align:center">
    <span class="serif" style="font-size:96px;color:#6E6A62;text-decoration:line-through;text-decoration-thickness:8px">벨스</span>
    <span class="serif" style="font-size:96px;color:${TEXT};margin:0 26px">→</span>
    <span class="serif9" style="font-size:112px;color:${TEXT}">베<span style="color:${BRASS};font-size:84px">(우)</span>즈</span>
  </div>
  ${bottom('cut-02-bells')}
`, 'paper');
add('cuts/cut-03-tongue.jpg', `
  ${hook()}
  <div style="position:absolute;left:100px;top:470px">${tongueSvg(true)}</div>
  ${bottom('cut-03-tongue')}
`, 'paper');
add('cuts/cut-04-light.jpg', `
  ${hook()}
  <div style="position:absolute;left:64px;right:64px;top:420px;height:460px;border-bottom:4px solid rgba(17,17,17,.25);display:flex;flex-direction:column;justify-content:center;align-items:center">
    <div class="serif" style="font-size:52px;color:#5E5A52">앞 L</div>
    <div class="en" style="font-size:210px;color:${TEXT}">LIGHT</div>
    <div style="width:150px;height:10px;background:${TEXT};margin-left:-330px;margin-top:6px"></div>
  </div>
  <div style="position:absolute;left:64px;right:64px;top:900px;height:460px;display:flex;flex-direction:column;justify-content:center;align-items:center;opacity:.28">
    <div class="serif" style="font-size:52px;color:#5E5A52">끝 L</div>
    <div class="en" style="font-size:210px;color:${TEXT}">BELL</div>
  </div>
  ${bottom('cut-04-light')}
`, 'paper');
add('cuts/cut-05-bell.jpg', `
  ${hook()}
  <div style="position:absolute;left:64px;right:64px;top:420px;height:460px;border-bottom:4px solid rgba(17,17,17,.25);display:flex;flex-direction:column;justify-content:center;align-items:center;opacity:.45">
    <div class="serif" style="font-size:52px;color:#5E5A52">앞 L</div>
    <div class="en" style="font-size:210px;color:${TEXT}">LIGHT</div>
    <div style="width:150px;height:10px;background:${TEXT};margin-left:-330px;margin-top:6px"></div>
  </div>
  <div style="position:absolute;left:64px;right:64px;top:900px;height:460px;display:flex;flex-direction:column;justify-content:center;align-items:center">
    <div class="serif" style="font-size:52px;color:#5E5A52">끝 L</div>
    <div class="en" style="font-size:210px;color:${TEXT}">BEL<span style="color:${BRASS}">L</span></div>
    <svg width="220" height="40" viewBox="0 0 220 40" style="margin-left:300px"><path d="M6 20 Q40 -6 74 20 T142 20 T214 20" fill="none" stroke="${BRASS}" stroke-width="10" stroke-linecap="round"/></svg>
  </div>
  ${bottom('cut-05-bell')}
`, 'paper');
const objCard = (name) => `<div style="flex:1;border-radius:22px;overflow:hidden;position:relative;box-shadow:0 10px 26px rgba(0,0,0,.18)"><div class="photo" style="background-image:url('${pic(name)}')"></div></div>`;
add('cuts/cut-06-pivot.jpg', `
  ${hook()}
  <div style="position:absolute;left:64px;right:64px;top:360px;height:1060px;display:flex;flex-direction:column;gap:26px">
    ${objCard('milk-carton')}${objCard('film-canister')}${objCard('first-aid-tin')}
  </div>
  ${bottom('cut-06-pivot')}
`, 'paper');
const wordCut = (id, img, word) => add(`cuts/${id}.jpg`, `
  <div class="photo" style="background-image:url('${pic(img)}');background-position:center 55%"></div>
  ${hook()}
  <div class="en" style="position:absolute;left:0;right:0;top:1150px;text-align:center;font-size:230px;color:${TEXT};text-shadow:0 4px 18px rgba(242,234,219,.9)">${word.replace(/L/g, `<span style="color:${BRASS}">L</span>`)}</div>
  ${bottom(id)}
`, 'paper');
wordCut('cut-07-milk', 'milk-carton', 'MILK');
wordCut('cut-08-film', 'film-canister', 'FILM');
wordCut('cut-09-help', 'first-aid-tin', 'HELP');
add('cuts/cut-10-rule.jpg', `
  ${hook()}
  <div style="position:absolute;left:64px;right:64px;top:520px;display:flex;gap:24px">
    ${['milk-carton', 'film-canister', 'first-aid-tin'].map((n, i) => `<div style="flex:1;height:560px;border-radius:20px;overflow:hidden;position:relative"><div class="photo" style="background-image:url('${pic(n)}')"></div><div class="en" style="position:absolute;left:14px;right:14px;bottom:20px;text-align:center;font-size:80px;line-height:1.25;color:${PAPER};background:rgba(18,22,31,.88);border-radius:14px">${['MILK', 'FILM', 'HELP'][i].replace(/L/g, `<span style="color:${BRASS_HI}">L</span>`)}</div></div>`).join('')}
  </div>
  ${bottom('cut-10-rule')}
`, 'paper');
add('cuts/cut-11-challenge.jpg', `
  ${bellsPhoto('center 62%', 1.1)}${shade}
  ${hook()}
  <div class="serif9" style="position:absolute;left:0;right:0;top:1180px;text-align:center;font-size:110px;text-shadow:0 6px 24px #000"><span style="color:${BRASS_HI}">L</span>이 몇 번?</div>
  ${bottom('cut-11-challenge')}
`);
add('cuts/cut-12-count.jpg', `
  ${bellsPhoto('center 62%', 1.1)}${shade}
  ${hook()}
  <div class="en" style="position:absolute;left:64px;right:64px;top:980px;text-align:center;font-size:100px;line-height:1.3;color:${PAPER};text-shadow:0 6px 24px #000">Jingle bells,<br>jingle bells,<br>jingle all the way ♪</div>
  ${bottom('cut-12-count')}
`);
add('cuts/cut-13-answer.jpg', `
  ${bellsPhoto('center 62%', 1.1)}${shade}
  ${hook()}
  <div class="en" style="position:absolute;left:64px;right:64px;top:900px;text-align:center;font-size:100px;line-height:1.3;text-shadow:0 6px 24px #000">${hl('Jingle bells,')}<br>${hl('jingle bells,')}<br>${hl('jingle all')} <span style="color:${PAPER}">the way</span></div>
  <div class="num" style="position:absolute;left:0;right:0;top:640px;text-align:center;font-size:200px;color:${BRASS_HI};text-shadow:0 6px 24px #000">6</div>
  ${bottom('cut-13-answer', { dots: 6, on: 6 })}
`);
add('cuts/cut-14-loop.jpg', `
  ${bellsPhoto()}${shade}
  ${hook()}
  <div class="en" style="position:absolute;left:0;right:0;top:1180px;text-align:center;font-size:96px;text-shadow:0 6px 24px #000">${hl('Jingle all the way ♪')}</div>
  ${bottom('cut-14-loop')}
`);

// 실행 & 자동 검사(넘침 · 최소 글자 34px · 빠진 그림) + 200px 2줄 미리보기 생성
const missing = ['sleigh-bells', 'milk-carton', 'film-canister', 'first-aid-tin'].filter((n) => !pic(n));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
const issues = missing.map((n) => `그림 없음: assets/images/${n}.jpg|png`);
const tmpHtml = path.join(OUT, '_render.html');

for (const item of frames) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${item.html}</body></html>`;
  fs.writeFileSync(tmpHtml, html, 'utf8');
  await page.goto('file:///' + tmpHtml.replace(/\\/g, '/'), { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const check = await page.evaluate(() => {
    const out = { overflow: 0, smallText: [], outside: [] };
    document.querySelectorAll('body *').forEach((el) => {
      const style = getComputedStyle(el);
      if (el.children.length === 0 && el.textContent.trim()) {
        const fs = parseFloat(style.fontSize);
        if (fs > 0 && fs < 34) out.smallText.push(`${el.textContent.trim().slice(0, 15)}(${fs}px)`);
        if (el.scrollWidth > el.clientWidth + 4 && style.whiteSpace === 'nowrap') out.overflow += 1;
      }
    });
    // 글자 줄 위치(텍스트 노드마다 Range 사각형): 화면 밖 + 뒤에 그려지는 칠한 상자에 덮임
    const lines = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent.trim()) continue;
      const rg = document.createRange(); rg.selectNodeContents(n);
      for (const r of rg.getClientRects()) {
        if (r.width < 1) continue;
        lines.push({ node: n, r });
        if (r.right > 1080 + 2 || r.left < -2 || r.bottom > 1920 + 2 || r.top < -2) out.outside.push(n.textContent.trim().slice(0, 15));
      }
    }
    const solid = (el) => { const m = getComputedStyle(el).backgroundColor.match(/rgba?\(([^)]+)\)/); if (!m) return false; const p = m[1].split(',').map(Number); return (p[3] ?? 1) > 0.5; };
    const hit = (a, b) => a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2;
    document.querySelectorAll('body *').forEach((box) => {
      if (!solid(box) || box.classList.contains('f')) return;
      const br = box.getBoundingClientRect();
      for (const { node, r } of lines) {
        if (box.contains(node)) continue;
        if (!(box.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_PRECEDING)) continue; // 상자보다 먼저 그려진 글자만
        if (hit(br, r)) { out.outside.push('덮임:' + node.textContent.trim().slice(0, 12)); break; }
      }
    });
    return out;
  });
  if (check.overflow > 0 || check.smallText.length > 0 || check.outside.length > 0) issues.push(`${item.file}: overflow=${check.overflow}, small=${check.smallText.join(',')}, outside=${check.outside.join(',')}`);
  await page.screenshot({ path: path.join(OUT, item.file), type: 'jpeg', quality: 92 });
}

// raw/thumb-check-200px.jpg: 윗줄 컬러 200px × 3, 아랫줄 흑백 200px × 3
const toUrl = (f) => 'file:///' + path.join(OUT, f).replace(/\\/g, '/');
await page.setViewportSize({ width: 720, height: 780 });
fs.writeFileSync(tmpHtml, `<!doctype html><html><body style="margin:0;background:#111;padding:24px;font-family:sans-serif;color:#eee">
  <div style="font-size:14px;margin-bottom:10px">200px Mobile Feed Preview — Color &amp; Grayscale (A / B / C)</div>
  <div style="display:flex;gap:18px;margin-bottom:18px">
    ${['A', 'B', 'C'].map((k) => `<img src="${toUrl(`thumb-${k}.jpg`)}" style="width:200px;height:355px;object-fit:cover;border-radius:10px">`).join('\n    ')}
  </div>
  <div style="display:flex;gap:18px;filter:grayscale(1)">
    ${['A', 'B', 'C'].map((k) => `<img src="${toUrl(`thumb-${k}.jpg`)}" style="width:200px;height:355px;object-fit:cover;border-radius:10px">`).join('\n    ')}
  </div>
</body></html>`, 'utf8');
await page.goto('file:///' + tmpHtml.replace(/\\/g, '/'), { waitUntil: 'load' });
await page.screenshot({ path: path.join(OUT, 'raw/thumb-check-200px.jpg'), type: 'jpeg', quality: 90 });
if (fs.existsSync(tmpHtml)) fs.unlinkSync(tmpHtml);

await browser.close();
console.log(`rendered ${frames.length} frames + raw/thumb-check-200px.jpg, issues: ${issues.length}`);
if (issues.length) {
  console.error(issues.join('\n'));
  process.exit(1);
}
