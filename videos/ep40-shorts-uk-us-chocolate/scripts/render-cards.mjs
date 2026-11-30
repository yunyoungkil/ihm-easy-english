// EP40 시트용 썸네일 3장 + 200px 비교 시트 + 컷 카드 14장(1080×1920)을 HTML로 그려 격리 크롬으로 찍는다.
// 세계: 딥 네이비(#0E1A2B) × 웜 버터크림(#FBF6EC) · 미국 코발트 블루(#2563EB) vs 영국 크림슨 버건디(#C81E3A).
// 글꼴(공용 서랍 public/fonts/google): Gothic A1 Black(제목/훅) · Do Hyeon(강조) · IBM Plex Sans KR(자막 54px) · Barlow Condensed+Outfit(영어) · Jua(나라 배지).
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

const NAVY = '#0E1A2B', CREAM = '#FBF6EC', US = '#2563EB', UK = '#C81E3A', GOLD = '#F5B731';

const css = `
@font-face{font-family:'GothicA1';src:url('${FONT('GothicA1-Black.ttf')}')}
@font-face{font-family:'DoHyeon';src:url('${FONT('DoHyeon-Regular.ttf')}')}
@font-face{font-family:'Plex';src:url('${FONT('IBMPlexSansKR-Bold.ttf')}');font-weight:700}
@font-face{font-family:'Plex';src:url('${FONT('IBMPlexSansKR-Medium.ttf')}');font-weight:500}
@font-face{font-family:'Barlow';src:url('${FONT('BarlowCondensed-ExtraBold.ttf')}')}
@font-face{font-family:'Outfit';src:url('${FONT('Outfit-VF.ttf')}')}
@font-face{font-family:'Jua';src:url('${FONT('Jua-Regular.ttf')}')}
*{box-sizing:border-box;margin:0;padding:0}
body{background:#000}
.f{position:relative;overflow:hidden;background:${NAVY};color:${CREAM}}
.photo{position:absolute;inset:0;background-size:cover;background-position:center}
.ko-title{font-family:'GothicA1';letter-spacing:-0.02em;white-space:nowrap}
.ko-do{font-family:'DoHyeon';letter-spacing:-0.01em;white-space:nowrap}
.en-barlow{font-family:'Barlow';letter-spacing:0.01em;text-transform:uppercase;line-height:.88;white-space:nowrap}
.en-out{font-family:'Outfit';font-weight:800;letter-spacing:-0.01em;white-space:nowrap}
.badge{font-family:'Jua';display:inline-flex;align-items:center;gap:10px;padding:12px 28px;border-radius:999px;font-size:40px;white-space:nowrap}
.badge.us{background:${US};color:#fff}
.badge.uk{background:${UK};color:#fff}
.badge.gold{background:${GOLD};color:${NAVY}}
/* 위 훅 띠: 검은 박스 없이 네이비 위 큰 글씨 + 둘째 줄 크림슨 밑줄 */
.hook{position:absolute;left:0;right:0;top:0;height:290px;padding:52px 64px 0;display:flex;flex-direction:column;gap:8px;z-index:6;background:linear-gradient(180deg,rgba(14,26,43,.94) 0%,rgba(14,26,43,.78) 72%,rgba(14,26,43,0) 100%)}
.hook .l1{font-family:'GothicA1';font-size:66px;line-height:1.05;color:${CREAM};white-space:nowrap}
.hook .l2{font-family:'GothicA1';font-size:78px;line-height:1.05;color:${CREAM};white-space:nowrap}
.hook .l2 b{font-weight:400;background:linear-gradient(transparent 64%, ${UK} 64%, ${UK} 94%, transparent 94%)}
/* 아래 정보 띠: 54px 자막 + 퀴즈 진행 점 */
.bottom{position:absolute;left:56px;right:56px;top:1475px;min-height:170px;display:flex;align-items:center;justify-content:center;text-align:center;z-index:6}
.bottom span.sub{display:inline-block;font-family:'Plex';font-weight:700;font-size:50px;line-height:1.35;word-break:keep-all;color:${NAVY};background:rgba(251,246,236,.95);padding:16px 34px;border-radius:18px;box-shadow:0 12px 32px rgba(0,0,0,.35)}
.bottom .dots{display:flex;justify-content:center;gap:22px;margin-top:16px}
.bottom .dot{width:26px;height:26px;border-radius:50%;border:4px solid ${CREAM};background:transparent}
.bottom .dot.on{background:${GOLD};border-color:${GOLD}}
`;

const W = 1080, H = 1920;
const frames = [];
const add = (file, inner) => frames.push({ file, html: `<div class="f" style="width:${W}px;height:${H}px">${inner}</div>` });
const hook = () => `<div class="hook"><div class="l1">${HOOK[0]}</div><div class="l2"><b>${HOOK[1].replace(/\*\*/g, '')}</b></div></div>`;
const raw = Object.fromEntries(RAW.map((c) => [c.id, c]));
const sub = (id) => raw[id].bottom;
const bottom = (id, { done = 0, total = 0 } = {}) => {
  let dots = '';
  if (total > 0) {
    dots = '<div class="dots">' + Array.from({ length: total }, (_, i) => `<div class="dot ${i < done ? 'on' : ''}"></div>`).join('') + '</div>';
  }
  return `<div class="bottom"><div><span class="sub">${sub(id)}</span>${dots}</div></div>`;
};

// ---------------- 썸네일 3장 (서로 다른 3개 구도, 우측 하단 15% 비움) ----------------
// A: 부러진 다크 초콜릿 바 + 상단 2국 배지 + "초콜릿, / 영국은 다 읽을까?"
add('thumb-A.jpg', `
  <div class="photo" style="background-image:url('${pic('chocolate-bar')}');background-position:center 55%"></div>
  <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(14,26,43,.95) 0%,rgba(14,26,43,.74) 40%,rgba(14,26,43,0) 64%)"></div>
  <div style="position:absolute;left:64px;top:96px;display:flex;align-items:center;gap:20px">
    <span class="badge us" style="font-size:68px;padding:14px 36px">미국</span>
    <span class="ko-do" style="font-size:56px;color:${GOLD}">VS</span>
    <span class="badge uk" style="font-size:68px;padding:14px 36px">영국</span>
  </div>
  <div style="position:absolute;left:64px;top:255px">
    <div class="ko-title" style="font-size:142px;line-height:1.08;color:${CREAM};text-shadow:0 8px 28px rgba(0,0,0,.6)">초콜릿,</div>
    <div class="ko-title" style="font-size:120px;line-height:1.12;color:${CREAM};margin-top:16px;text-shadow:0 8px 28px rgba(0,0,0,.6)"><span style="background:${UK};padding:4px 20px;border-radius:16px">영국은</span></div>
    <div class="ko-title" style="font-size:120px;line-height:1.12;color:${CREAM};margin-top:14px;text-shadow:0 8px 28px rgba(0,0,0,.6)">다 읽을까?</div>
  </div>
  <div class="en-barlow" style="position:absolute;left:64px;top:1480px;font-size:112px;color:rgba(251,246,236,.92);text-shadow:0 6px 24px rgba(0,0,0,.8)">CHOCOLATE</div>
`);

// B: 세로 좌우 2분할(미국 코발트 vs 영국 크림슨) + 중앙 버터 사진 + BU [TT] ER
add('thumb-B.jpg', `
  <div style="position:absolute;left:0;top:0;width:540px;height:1920px;background:linear-gradient(180deg,#122952 0%,${US} 55%,#122952 100%)"></div>
  <div style="position:absolute;right:0;top:0;width:540px;height:1920px;background:linear-gradient(180deg,#490D1A 0%,${UK} 55%,#490D1A 100%)"></div>
  <div class="photo" style="top:380px;height:1020px;background-image:url('${pic('butter-knife')}');opacity:.88;mask-image:linear-gradient(180deg,transparent 0%,#000 18%,#000 82%,transparent 100%);-webkit-mask-image:linear-gradient(180deg,transparent 0%,#000 18%,#000 82%,transparent 100%)"></div>
  <div style="position:absolute;left:536px;top:0;width:8px;height:1920px;background:${CREAM}"></div>
  <div class="badge us" style="position:absolute;left:80px;top:115px;font-size:74px;padding:14px 44px;border:5px solid ${CREAM}">미국</div>
  <div class="badge uk" style="position:absolute;right:80px;top:115px;font-size:74px;padding:14px 44px;border:5px solid ${CREAM}">영국</div>
  <div style="position:absolute;left:0;right:0;top:300px;display:flex;justify-content:center;align-items:center;gap:14px">
    <span class="en-barlow" style="font-size:190px;color:${CREAM};text-shadow:0 8px 30px rgba(0,0,0,.7)">BU</span>
    <span class="en-barlow" style="font-size:190px;color:#FFE066;border:10px dashed #FFE066;padding:6px 24px;border-radius:18px;background:rgba(14,26,43,.82)">TT</span>
    <span class="en-barlow" style="font-size:190px;color:${CREAM};text-shadow:0 8px 30px rgba(0,0,0,.7)">ER</span>
  </div>
  <div style="position:absolute;left:50px;top:1430px;width:440px;text-align:center">
    <div class="ko-title" style="font-size:112px;color:${CREAM};text-shadow:0 6px 20px rgba(0,0,0,.7)">버러</div>
  </div>
  <div style="position:absolute;right:50px;top:1380px;width:440px;text-align:center">
    <div class="ko-title" style="font-size:96px;color:${CREAM};text-shadow:0 6px 20px rgba(0,0,0,.7)">버터</div>
    <div class="ko-title" style="font-size:96px;color:#FFE066;margin-top:8px;text-shadow:0 6px 20px rgba(0,0,0,.85)">버-어!</div>
  </div>
`);

// C: 3단 필름 스트립 (중립 테두리, 배지 제거 후 단어 136px 확대) + 하단 좌측 "몇 번이 영국일까?"
add('thumb-C.jpg', `
  <div style="position:absolute;inset:0;background:${NAVY}"></div>
  <div style="position:absolute;left:0;right:0;top:0;height:280px;background:${CREAM};padding:48px 60px;display:flex;flex-direction:column;justify-content:center">
    <div class="ko-title" style="font-size:88px;color:${NAVY}">미국일까, 영국일까?</div>
  </div>
  <div style="position:absolute;left:56px;right:56px;top:320px;height:360px;border-radius:28px;overflow:hidden;border:5px solid rgba(251,246,236,.55)">
    <div class="photo" style="background-image:url('${pic('water-glass')}');background-position:center 60%"></div>
    <div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(14,26,43,.92) 0%,rgba(14,26,43,.35) 65%,transparent 100%)"></div>
    <div style="position:absolute;left:42px;top:50%;transform:translateY(-50%)"><div class="en-barlow" style="font-size:146px;color:${CREAM}">① WATER</div></div>
  </div>
  <div style="position:absolute;left:56px;right:56px;top:720px;height:360px;border-radius:28px;overflow:hidden;border:5px solid ${GOLD}">
    <div class="photo" style="background-image:url('${pic('butter-knife')}');background-position:center 58%"></div>
    <div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(14,26,43,.92) 0%,rgba(14,26,43,.35) 65%,transparent 100%)"></div>
    <div style="position:absolute;left:42px;top:50%;transform:translateY(-50%)"><div class="en-barlow" style="font-size:146px;color:${CREAM}">② BUTTER</div></div>
  </div>
  <div style="position:absolute;left:56px;right:56px;top:1120px;height:360px;border-radius:28px;overflow:hidden;border:5px solid rgba(251,246,236,.55)">
    <div class="photo" style="background-image:url('${pic('chocolate-bar')}');background-position:center 55%"></div>
    <div style="position:absolute;inset:0;background:linear-gradient(90deg,rgba(14,26,43,.92) 0%,rgba(14,26,43,.35) 65%,transparent 100%)"></div>
    <div style="position:absolute;left:42px;top:50%;transform:translateY(-50%)"><div class="en-barlow" style="font-size:130px;color:${CREAM}">③ CHOCOLATE</div></div>
  </div>
  <div class="ko-title" style="position:absolute;left:56px;top:1550px;font-size:88px;color:#FFE066">몇 번이 영국일까?</div>
`);

// ---------------- 컷 카드 14장 ----------------
// 0: 훅 — 깨진 초콜릿 바 + 미국 vs 영국
add('cuts/cut-00-hook.jpg', `
  <div class="photo" style="background-image:url('${pic('chocolate-bar')}')"></div>
  ${hook()}
  <div style="position:absolute;left:64px;right:64px;top:410px;display:flex;justify-content:space-between;align-items:center">
    <span class="badge us" style="font-size:44px">🇺🇸 미국</span>
    <span class="ko-do" style="font-size:44px;color:${GOLD}">VS</span>
    <span class="badge uk" style="font-size:44px">🇬🇧 영국</span>
  </div>
  <div class="en-barlow" style="position:absolute;left:0;right:0;top:540px;text-align:center;font-size:150px;color:${CREAM};text-shadow:0 8px 28px rgba(0,0,0,.7)">CHOCOLATE</div>
  ${bottom('cut-00-hook')}
`);

// 1: 둘 다 가운데 O를 뺌
add('cuts/cut-01-both-drop.jpg', `
  <div class="photo" style="background-image:url('${pic('chocolate-bar')}');opacity:.38"></div>
  ${hook()}
  <div style="position:absolute;left:56px;right:56px;top:400px;background:rgba(251,246,236,.08);border:3px solid rgba(251,246,236,.25);border-radius:28px;padding:44px 30px;text-align:center">
    <div class="en-barlow" style="font-size:132px;color:${CREAM}">CHOC<span style="color:rgba(251,246,236,.22);text-decoration:line-through;margin:0 8px">O</span>LATE</div>
    <div style="display:flex;justify-content:center;gap:28px;margin-top:44px">
      <div style="flex:1;background:${US};border-radius:22px;padding:28px 18px"><div class="ko-do" style="font-size:38px">🇺🇸 미국</div><div class="ko-title" style="font-size:66px;margin-top:10px">촤클릿</div></div>
      <div style="flex:1;background:${UK};border-radius:22px;padding:28px 18px"><div class="ko-do" style="font-size:38px">🇬🇧 영국</div><div class="ko-title" style="font-size:66px;margin-top:10px">초클릿</div></div>
    </div>
    <div class="ko-do" style="font-size:46px;color:${GOLD};margin-top:32px">가운데 'O' 둘 다 생략!</div>
  </div>
  ${bottom('cut-01-both-drop')}
`);

// 2: 카메라도 가운데를 줄이는 건 같아요 (세로 레일 변주)
add('cuts/cut-02-camera.jpg', `
  <div style="position:absolute;inset:0;background:radial-gradient(circle at 50% 45%,#1C2D47 0%,${NAVY} 75%)"></div>
  ${hook()}
  <div style="position:absolute;left:56px;right:56px;top:390px;text-align:center">
    <div class="en-barlow" style="font-size:168px;color:${CREAM}">CAM<span style="color:${GOLD};background:rgba(245,183,49,.22);padding:0 14px;border-radius:14px;margin:0 10px">E</span>RA</div>
    <div class="ko-do" style="font-size:44px;color:${GOLD};margin-top:34px">가운데 'E' 줄여서 2박자</div>
    <div style="display:flex;flex-direction:column;gap:22px;margin-top:46px">
      <div style="background:${US};border-radius:22px;padding:28px 36px;display:flex;justify-content:space-between;align-items:center"><span class="ko-do" style="font-size:46px">미국</span><span class="ko-title" style="font-size:66px">캠러 ✓</span></div>
      <div style="background:${UK};border-radius:22px;padding:28px 36px;display:flex;justify-content:space-between;align-items:center"><span class="ko-do" style="font-size:46px">영국</span><span class="ko-title" style="font-size:66px">캠러 ✓</span></div>
    </div>
  </div>
  ${bottom('cut-02-camera')}
`);

// 3: 진짜 다른 건 워터랑 버터
add('cuts/cut-03-pivot.jpg', `
  <div class="photo" style="right:540px;background-image:url('${pic('water-glass')}')"></div>
  <div class="photo" style="left:540px;background-image:url('${pic('butter-knife')}')"></div>
  <div style="position:absolute;inset:0;background:rgba(14,26,43,.42)"></div>
  <div style="position:absolute;left:537px;top:290px;width:6px;height:1185px;background:${GOLD}"></div>
  ${hook()}
  <div style="position:absolute;left:36px;top:640px;width:468px;text-align:center">
    <div class="en-barlow" style="font-size:122px;color:${CREAM};text-shadow:0 6px 24px #000">WA<span style="color:${GOLD}">T</span>ER</div>
  </div>
  <div style="position:absolute;right:36px;top:640px;width:468px;text-align:center">
    <div class="en-barlow" style="font-size:122px;color:${CREAM};text-shadow:0 6px 24px #000">BU<span style="color:${GOLD}">TT</span>ER</div>
  </div>
  ${bottom('cut-03-pivot')}
`);

// 4: 미국 — T를 리을처럼 넘기고 + 끝 R 살림
add('cuts/cut-04-us-flap.jpg', `
  <div class="photo" style="background-image:url('${pic('water-glass')}');opacity:.45"></div>
  <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(37,99,235,.35) 0%,rgba(14,26,43,.75) 100%)"></div>
  ${hook()}
  <div style="position:absolute;left:56px;right:56px;top:370px;text-align:center">
    <span class="badge us" style="font-size:48px;padding:14px 36px">🇺🇸 미국식</span>
    <div style="margin-top:36px;background:rgba(14,26,43,.84);border:4px solid ${US};border-radius:28px;padding:38px 26px">
      <div class="en-barlow" style="font-size:128px;color:${CREAM}">WA<span style="color:${GOLD}">T</span>E<span style="display:inline-block;margin-left:10px;border:6px solid ${GOLD};border-radius:50%;padding:0 16px">R</span></div>
      <div class="ko-title" style="font-size:74px;color:${GOLD};margin-top:16px">워 · 러</div>
    </div>
    <div style="margin-top:26px;background:rgba(14,26,43,.84);border:4px solid ${US};border-radius:28px;padding:38px 26px">
      <div class="en-barlow" style="font-size:128px;color:${CREAM}">BU<span style="color:${GOLD}">TT</span>E<span style="display:inline-block;margin-left:10px;border:6px solid ${GOLD};border-radius:50%;padding:0 16px">R</span></div>
      <div class="ko-title" style="font-size:74px;color:${GOLD};margin-top:16px">버 · 러</div>
    </div>
  </div>
  ${bottom('cut-04-us-flap')}
`);

// 5: 영국 표준 — T를 또박또박 + 끝 R 안 굴림
add('cuts/cut-05-uk-rp.jpg', `
  <div class="photo" style="background-image:url('${pic('water-glass')}');opacity:.45"></div>
  <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(200,30,58,.35) 0%,rgba(14,26,43,.75) 100%)"></div>
  ${hook()}
  <div style="position:absolute;left:56px;right:56px;top:370px;text-align:center">
    <span class="badge uk" style="font-size:48px;padding:14px 36px">🇬🇧 영국 표준</span>
    <div style="margin-top:36px;background:rgba(14,26,43,.84);border:4px solid ${UK};border-radius:28px;padding:38px 26px">
      <div class="en-barlow" style="font-size:128px;color:${CREAM}">WA<span style="color:${GOLD}">T</span>E<span style="color:rgba(251,246,236,.25)">R</span></div>
      <div class="ko-title" style="font-size:74px;color:${GOLD};margin-top:16px">워 · 터</div>
    </div>
    <div style="margin-top:26px;background:rgba(14,26,43,.84);border:4px solid ${UK};border-radius:28px;padding:38px 26px">
      <div class="en-barlow" style="font-size:128px;color:${CREAM}">BU<span style="color:${GOLD}">TT</span>E<span style="color:rgba(251,246,236,.25)">R</span></div>
      <div class="ko-title" style="font-size:74px;color:${GOLD};margin-top:16px">버 · 터</div>
    </div>
  </div>
  ${bottom('cut-05-uk-rp')}
`);

// 6: 런던 일상 말투 — T 대신 목을 툭 끊음
add('cuts/cut-06-uk-casual.jpg', `
  <div class="photo" style="background-image:url('${pic('butter-knife')}');opacity:.55"></div>
  ${hook()}
  <div style="position:absolute;left:56px;right:56px;top:380px;text-align:center">
    <span class="badge uk" style="font-size:46px;padding:14px 34px">런던 일상 말투</span>
    <div style="margin-top:46px;background:rgba(14,26,43,.88);border:4px solid ${GOLD};border-radius:28px;padding:52px 26px">
      <div class="en-barlow" style="font-size:150px;color:${CREAM}">BU<span style="border:6px dashed ${GOLD};padding:0 16px;color:rgba(251,246,236,.25)">TT</span>ER</div>
      <div class="ko-title" style="font-size:96px;color:${GOLD};margin-top:24px">버 · 어!</div>
      <div class="ko-do" style="font-size:44px;color:${CREAM};margin-top:18px">T 발음을 쏙 빼고 끊는 소리</div>
    </div>
  </div>
  ${bottom('cut-06-uk-casual')}
`);

// 7: 서로 신기해하는 좌우 대비
add('cuts/cut-07-laugh-beat.jpg', `
  <div style="position:absolute;left:0;top:290px;width:540px;height:1185px;background:rgba(37,99,235,.28)"></div>
  <div style="position:absolute;right:0;top:290px;width:540px;height:1185px;background:rgba(200,30,58,.28)"></div>
  ${hook()}
  <div style="position:absolute;left:44px;top:520px;width:452px;text-align:center">
    <span class="badge us" style="font-size:42px">🇺🇸 미국</span>
    <div class="ko-title" style="font-size:92px;color:${CREAM};margin-top:40px">버 · 러</div>
    <div class="ko-do" style="font-size:40px;color:${GOLD};margin-top:24px">"T 어디 갔어?"</div>
  </div>
  <div style="position:absolute;right:44px;top:520px;width:452px;text-align:center">
    <span class="badge uk" style="font-size:42px">🇬🇧 영국</span>
    <div class="ko-title" style="font-size:84px;color:${CREAM};margin-top:40px">버-어</div>
    <div class="ko-do" style="font-size:40px;color:${GOLD};margin-top:24px">"너도 없잖아!"</div>
  </div>
  <div class="ko-title" style="position:absolute;left:0;right:0;top:980px;text-align:center;font-size:52px;color:${CREAM}">둘 다 또박한 '티'는 없지만, 방식이 딴판!</div>
  ${bottom('cut-07-laugh-beat')}
`);

// 8: 퀴즈 시작
add('cuts/cut-08-quiz-setup.jpg', `
  ${hook()}
  <div style="position:absolute;left:56px;right:56px;top:430px;text-align:center">
    <div class="ko-title" style="font-size:96px;color:${GOLD}">듣고 맞히기</div>
    <div class="ko-do" style="font-size:52px;color:${CREAM};margin-top:18px">세 문제! 미국일까, 영국일까?</div>
    <div style="display:flex;justify-content:center;gap:32px;margin-top:70px">
      <div style="flex:1;background:${US};border-radius:28px;padding:48px 20px;border:4px solid ${CREAM}"><div class="ko-title" style="font-size:74px">🇺🇸 미국</div></div>
      <div style="flex:1;background:${UK};border-radius:28px;padding:48px 20px;border:4px solid ${CREAM}"><div class="ko-title" style="font-size:74px">🇬🇧 영국</div></div>
    </div>
  </div>
  ${bottom('cut-08-quiz-setup', { done: 0, total: 3 })}
`);

// 9~11: 문제 1, 2, 3
const qData = [
  { id: 'cut-09-q1', n: '1', word: 'WATER', img: 'water-glass', p: 1 },
  { id: 'cut-10-q2', n: '2', word: 'BUTTER', img: 'butter-knife', p: 2 },
  { id: 'cut-11-q3', n: '3', word: 'CHOCOLATE', img: 'chocolate-bar', p: 3 },
];
for (const q of qData) {
  add(`cuts/${q.id}.jpg`, `
    <div class="photo" style="background-image:url('${pic(q.img)}');opacity:.5"></div>
    ${hook()}
    <div style="position:absolute;left:56px;right:56px;top:410px;text-align:center">
      <span class="badge gold" style="font-size:48px;padding:14px 36px">문제 ${q.n}</span>
      <div class="en-barlow" style="font-size:146px;color:${CREAM};margin-top:44px;text-shadow:0 8px 28px #000">${q.word}</div>
      <div style="display:flex;justify-content:center;gap:30px;margin-top:70px">
        <div style="flex:1;background:rgba(37,99,235,.88);border-radius:24px;padding:34px 16px;border:3px solid ${CREAM}"><div class="ko-title" style="font-size:64px">🇺🇸 미국?</div></div>
        <div style="flex:1;background:rgba(200,30,58,.88);border-radius:24px;padding:34px 16px;border:3px solid ${CREAM}"><div class="ko-title" style="font-size:64px">🇬🇧 영국?</div></div>
      </div>
    </div>
    ${bottom(q.id, { done: q.p, total: 3 })}
  `);
}

// 12: 정답 공개
add('cuts/cut-12-answer.jpg', `
  ${hook()}
  <div style="position:absolute;left:56px;right:56px;top:370px;display:flex;flex-direction:column;gap:26px">
    <div style="background:${UK};border-radius:24px;padding:30px 36px;display:flex;justify-content:space-between;align-items:center">
      <span class="en-barlow" style="font-size:84px">① WATER</span>
      <span class="ko-title" style="font-size:64px">🇬🇧 영국</span>
    </div>
    <div style="background:${US};border-radius:24px;padding:30px 36px;display:flex;justify-content:space-between;align-items:center">
      <span class="en-barlow" style="font-size:84px">② BUTTER</span>
      <span class="ko-title" style="font-size:64px">🇺🇸 미국</span>
    </div>
    <div style="background:${UK};border:5px solid ${GOLD};border-radius:24px;padding:30px 36px;display:flex;justify-content:space-between;align-items:center">
      <span class="en-barlow" style="font-size:76px">③ CHOCOLATE</span>
      <span class="ko-title" style="font-size:56px;color:${GOLD}">영국! (오 소리)</span>
    </div>
    <div class="ko-title" style="text-align:center;font-size:56px;color:${GOLD};margin-top:22px">몇 개 맞히셨어요?</div>
  </div>
  ${bottom('cut-12-answer')}
`);

// 13: 루프 엔딩
add('cuts/cut-13-loop.jpg', `
  <div class="photo" style="background-image:url('${pic('chocolate-bar')}')"></div>
  ${hook()}
  <div style="position:absolute;left:56px;right:56px;top:430px;text-align:center">
    <div class="en-barlow" style="font-size:128px;color:${CREAM};text-shadow:0 6px 24px #000">CHOCOLATE</div>
    <div class="en-barlow" style="font-size:108px;color:${GOLD};margin-top:18px;text-shadow:0 6px 24px #000">WATER · BUTTER</div>
  </div>
  ${bottom('cut-13-loop')}
`);

// 실행 & 자동 검사(넘침 · 최소 글자 34px) + 200px 2줄 미리보기 생성
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
const issues = [];
const tmpHtml = path.join(OUT, '_render.html');

for (const item of frames) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${item.html.replace(/🇺🇸\s*/g, '').replace(/🇬🇧\s*/g, '')}</body></html>`;
  fs.writeFileSync(tmpHtml, html, 'utf8');
  await page.goto('file:///' + tmpHtml.replace(/\\/g, '/'), { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const check = await page.evaluate(() => {
    const out = { overflow: 0, smallText: [] };
    document.querySelectorAll('body *').forEach((el) => {
      const style = getComputedStyle(el);
      if (el.children.length === 0 && el.textContent.trim()) {
        const fs = parseFloat(style.fontSize);
        if (fs > 0 && fs < 34) out.smallText.push(`${el.textContent.trim().slice(0, 15)}(${fs}px)`);
        if (el.scrollWidth > el.clientWidth + 4 && style.whiteSpace === 'nowrap') out.overflow += 1;
      }
    });
    return out;
  });
  if (check.overflow > 0 || check.smallText.length > 0) issues.push(`${item.file}: overflow=${check.overflow}, small=${check.smallText.join(',')}`);
  await page.screenshot({ path: path.join(OUT, item.file), type: 'jpeg', quality: 92 });
}

// raw/thumb-check-200px.jpg: 윗줄 컬러 200px × 3, 아랫줄 흑백 200px × 3
const toUrl = (f) => 'file:///' + path.join(OUT, f).replace(/\\/g, '/');
await page.setViewportSize({ width: 720, height: 780 });
fs.writeFileSync(tmpHtml, `<!doctype html><html><body style="margin:0;background:#111;padding:24px;font-family:sans-serif;color:#eee">
  <div style="font-size:14px;margin-bottom:10px">200px Mobile Feed Preview — Color &amp; Grayscale (A / B / C)</div>
  <div style="display:flex;gap:18px;margin-bottom:18px">
    <img src="${toUrl('thumb-A.jpg')}" style="width:200px;height:355px;object-fit:cover;border-radius:10px">
    <img src="${toUrl('thumb-B.jpg')}" style="width:200px;height:355px;object-fit:cover;border-radius:10px">
    <img src="${toUrl('thumb-C.jpg')}" style="width:200px;height:355px;object-fit:cover;border-radius:10px">
  </div>
  <div style="display:flex;gap:18px;filter:grayscale(1)">
    <img src="${toUrl('thumb-A.jpg')}" style="width:200px;height:355px;object-fit:cover;border-radius:10px">
    <img src="${toUrl('thumb-B.jpg')}" style="width:200px;height:355px;object-fit:cover;border-radius:10px">
    <img src="${toUrl('thumb-C.jpg')}" style="width:200px;height:355px;object-fit:cover;border-radius:10px">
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
