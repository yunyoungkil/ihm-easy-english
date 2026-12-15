// EP41 시트용 썸네일 3장 + 200px 비교 시트 + 컷 카드 14장(1080×1920)을 HTML로 그려 격리 크롬으로 찍는다.
// 백지 눈 검수 지적 반영:
// - 0초 상단 훅 선스포일러 제거 ("징글벨, / '벨스' 아니에요"), 하단 띠 '베우즈' 제거
// - 썸네일 B·C를 영상 첫 컷(징글벨) 약속과 일치시키고 C안 작은 42px 배지 제거·방울 구도 차별화
// - 컷 1 손글씨 "이렇게?"로 중복 해소, 컷 3 ① 핀을 윗니 뒤 혀끝 접촉점(424,978)으로 옮겨 아랫니 관통 제거
// - 컷 4~9 '받침 L' 용어 통일 및 컷 9 황동 물결선 추가, 컷 12 'LL도 소리 한 번!'(Outfit LL)으로 '11도' 오독 제거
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

const activeCutFiles = new Set(RAW.map((c) => `${c.id}.jpg`));
for (const f of fs.readdirSync(path.join(OUT, 'cuts'))) {
  if (f.endsWith('.jpg') && !activeCutFiles.has(f)) fs.unlinkSync(path.join(OUT, 'cuts', f));
}

const NAVY = '#0F172A';
const PAPER = '#F6ECE2';
const INK = '#181A1F';
const GOLD = '#F5C518';
const BRASS = '#C6922B';
const BRASS_DEEP = '#9A6708';
const BURGUNDY = '#8B1E32';
const IVORY = '#FAF6EE';

const lBox = (t = 'L', { bg = GOLD, fg = NAVY, pad = '0.02em 0.1em 0.05em' } = {}) =>
  `<span style="display:inline-block;line-height:1;background:${bg};color:${fg};padding:${pad};margin:0 0.04em;border-radius:0.12em;font-weight:900">${t}</span>`;

const lPill = (t) =>
  `<span style="display:inline-block;line-height:1.02;color:${GOLD};border:5px solid ${GOLD};background:rgba(245,197,24,.16);border-radius:18px;padding:0.01em 0.08em 0.06em;margin:0 0.02em">${t}</span>`;

const hl = (word, base = '#FFFFFF') =>
  `<span style="color:${base}">${String(word).replace(/[Ll]+/g, (m) => `<span style="color:${GOLD}">${m}</span>`)}</span>`;

const css = `
@font-face{font-family:'BlackHan';src:url('${FONT('BlackHanSans-Regular.ttf')}');font-weight:400}
@font-face{font-family:'Plex';src:url('${FONT('IBMPlexSansKR-Bold.ttf')}');font-weight:700}
@font-face{font-family:'PlexMed';src:url('${FONT('IBMPlexSansKR-Medium.ttf')}');font-weight:500}
@font-face{font-family:'Outfit';src:url('${FONT('Outfit-VF.ttf')}');font-weight:100 900}
@font-face{font-family:'Gaegu';src:url('${FONT('Gaegu-Bold.ttf')}');font-weight:700}
*{box-sizing:border-box;margin:0;padding:0}
body{background:#000}
.f{position:relative;overflow:hidden;background:${NAVY};color:${IVORY}}
.paper{background:${PAPER};color:${INK}}
.photo{position:absolute;inset:0;background-size:cover;background-position:center}
.ko-disp{font-family:'BlackHan';font-weight:400;letter-spacing:-0.015em;white-space:nowrap}
.ko-body{font-family:'Plex';font-weight:700;letter-spacing:-0.02em}
.en{font-family:'Outfit';font-weight:800;letter-spacing:0.01em;white-space:nowrap}
.en9{font-family:'Outfit';font-weight:900;letter-spacing:0.015em;white-space:nowrap}
.hand{font-family:'Gaegu';font-weight:700;letter-spacing:-0.01em;white-space:nowrap}

/* 상단 훅 띠: 유튜브 쇼츠 상단 UI(180px) 아래 정중앙 고정 · 0초 선스포일러 없음 */
.hook-wrap{position:absolute;left:120px;right:120px;top:186px;display:flex;justify-content:center;z-index:10}
.hook-pill{display:inline-flex;flex-direction:column;align-items:center;gap:14px;padding:18px 44px 20px;border-radius:26px;text-align:center}
.hook-pill.dark{background:rgba(12,18,32,.74);border:2px solid rgba(245,197,24,.4);box-shadow:0 12px 32px rgba(0,0,0,.45)}
.hook-pill.light{background:rgba(15,23,42,.95);border:2px solid rgba(245,197,24,.45);box-shadow:0 14px 30px rgba(15,23,42,.18)}
.hook-pill .l1{font-family:'Plex';font-weight:700;font-size:48px;line-height:1.1;color:${GOLD};white-space:nowrap}
.hook-pill .l2{font-family:'BlackHan';font-weight:400;font-size:64px;line-height:1.05;color:#FFFFFF;white-space:nowrap;display:flex;align-items:center;gap:10px}
.hook-pill .l2 .chip{display:inline-block;background:${GOLD};color:${NAVY};padding:4px 16px 2px;border-radius:12px;line-height:1}

/* 하단 정보 띠: 정중앙 정렬(최대 우측 960px, 최대 바닥 1525px) */
.bottom-wrap{position:absolute;left:120px;right:120px;top:1342px;display:flex;flex-direction:column;align-items:center;z-index:10}
.bottom-chip{display:inline-block;font-family:'Plex';font-weight:700;font-size:44px;line-height:1.32;word-break:keep-all;text-align:center;padding:15px 30px;border-radius:18px;max-width:100%}
.bottom-chip.dark{background:rgba(250,246,238,.96);color:${INK};border:2px solid rgba(245,197,24,.75);box-shadow:0 12px 28px rgba(0,0,0,.45)}
.bottom-chip.light{background:rgba(15,23,42,.95);color:#FFFFFF;border-bottom:5px solid ${GOLD};box-shadow:0 12px 26px rgba(15,23,42,.18)}
.bottom-dots{display:flex;justify-content:center;gap:18px;margin-top:14px}
.bottom-dot{width:32px;height:32px;border-radius:50%;border:4px solid ${GOLD};background:rgba(15,23,42,.6)}
.bottom-dot.on{background:${GOLD};box-shadow:0 0 12px rgba(245,197,24,.65)}
`;

const W = 1080, H = 1920;
const frames = [];
const add = (file, inner, { cls = '', isCut = true } = {}) =>
  frames.push({ file, isCut, html: `<div class="f ${cls}" style="width:${W}px;height:${H}px">${inner}</div>` });

const raw = Object.fromEntries(RAW.map((c) => [c.id, c]));

const hook = (theme = 'dark') => {
  const l1 = HOOK[0];
  const l2Text = HOOK[1].replace(/\*\*/g, '');
  const l2 = l2Text.replace("'벨스'", `<span class="chip">'벨스'</span>`);
  return `<div class="hook-wrap"><div class="hook-pill ${theme}"><div class="l1">${l1}</div><div class="l2">${l2}</div></div></div>`;
};

const bottom = (id, { theme = 'dark', dots = 0, on = 0 } = {}) => {
  const d = dots
    ? `<div class="bottom-dots">${Array.from({ length: dots }, (_, i) => `<div class="bottom-dot ${i < on ? 'on' : ''}"></div>`).join('')}</div>`
    : '';
  return `<div class="bottom-wrap"><span class="bottom-chip ${theme}">${raw[id].bottom}</span>${d}</div>`;
};

const bellsPhoto = (pos = 'center 52%', scale = 1) =>
  `<div class="photo" style="background-image:url('${pic('sleigh-bells-v2')}');background-position:${pos};transform:scale(${scale})"></div>`;

const nightVignette = `<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(10,16,28,.22) 0%,rgba(10,16,28,0) 32%,rgba(10,16,28,.12) 66%,rgba(10,16,28,.76) 100%)"></div>`;

// ---------------- 썸네일 3장 (미사용 활성 사례 3건 · 3개 구도 · 전 안 영상 첫 컷 징글벨 약속 일치) ----------------
// A (case:auto-sh-vbwdswbfllc): 크리스마스이브 방울 실사 + 상단 금지 문구 + 좌하단 BELLS 플로팅 카드
add('thumb-A.jpg', `
  ${bellsPhoto('center 56%')}
  <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(10,16,28,.72) 0%,rgba(10,16,28,.45) 30%,rgba(10,16,28,0) 56%,rgba(10,16,28,.65) 100%)"></div>
  <div style="position:absolute;left:64px;right:64px;top:155px;text-align:center">
    <div class="ko-disp" style="font-size:154px;line-height:1.06;color:#FFFFFF;text-shadow:0 8px 26px rgba(0,0,0,.65)">징글벨,</div>
    <div class="ko-disp" style="font-size:122px;line-height:1.12;color:#FFFFFF;margin-top:20px;text-shadow:0 8px 26px rgba(0,0,0,.65)">
      <span style="display:inline-block;background:${GOLD};color:${NAVY};padding:6px 22px 4px;border-radius:18px;text-shadow:none;margin-right:10px">'벨스'</span>아니에요
    </div>
  </div>
  <div style="position:absolute;left:68px;top:1295px;background:rgba(15,23,42,.88);border:4px solid rgba(245,197,24,.75);border-radius:28px;padding:18px 44px;box-shadow:0 18px 42px rgba(0,0,0,.55)">
    <div class="en9" style="font-size:146px;line-height:1.04;color:#FFFFFF">BE${lBox('LL', { bg: GOLD, fg: NAVY, pad: '0.01em 0.08em 0.03em' })}S</div>
  </div>
`, { isCut: false });

// B (case:auto-sh-4kwkmhw0o9m 뚝딱이형 사물 한 컷): 상단 "징글벨이랑 같은 소리" 브릿지 + 거대 MILK + 우유 잔 + 좌하단 "밀크가 '미역'?"
add('thumb-B.jpg', `
  <div class="photo" style="background-image:url('${pic('milk-glass')}');background-position:center 60%"></div>
  <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(246,236,226,.96) 0%,rgba(246,236,226,.82) 28%,rgba(246,236,226,0) 46%)"></div>
  <div style="position:absolute;left:64px;right:64px;top:122px;text-align:center">
    <span class="ko-body" style="display:inline-block;font-size:52px;color:#FFFFFF;background:${BURGUNDY};padding:10px 34px;border-radius:999px;box-shadow:0 10px 24px rgba(139,30,50,.28)">징글벨이랑 같은 소리</span>
  </div>
  <div class="en9" style="position:absolute;left:0;right:0;top:248px;text-align:center;font-size:262px;line-height:1;color:${INK};letter-spacing:0.02em">MI${lBox('L', { bg: BRASS, fg: '#FFFFFF', pad: '0.02em 0.09em 0.04em' })}K</div>
  <div style="position:absolute;left:68px;top:1280px">
    <div class="ko-disp" style="display:inline-block;font-size:112px;line-height:1.18;color:#FFFFFF;background:rgba(15,23,42,.95);padding:20px 42px 18px;border-radius:24px;border-bottom:8px solid ${GOLD};box-shadow:0 18px 40px rgba(15,23,42,.38)">밀크가 <span style="color:${GOLD}">'미역'</span>?</div>
  </div>
`, { isCut: false });

// C (case:auto-sh-pfsrjgyevke 닥터프렌즈 색 대비 질문+손글씨): 다크 네이비 상단 + 손글씨 포인트 + 큼직한 오디오 파형(작은 배지 제거) + 하단 방울 확대 컷
add('thumb-C.jpg', `
  <div style="position:absolute;inset:0;background:${NAVY}"></div>
  <div style="position:absolute;left:0;right:0;top:1080px;bottom:0;overflow:hidden">
    <div class="photo" style="background-image:url('${pic('sleigh-bells-v2')}');background-position:35% 60%;transform:scale(1.24)"></div>
    <div style="position:absolute;inset:0;background:linear-gradient(180deg,${NAVY} 0%,rgba(15,23,42,.4) 36%,rgba(15,23,42,.15) 75%,rgba(15,23,42,.5) 100%)"></div>
  </div>
  <div style="position:absolute;left:64px;right:64px;top:132px;text-align:center">
    <div class="ko-disp" style="font-size:84px;line-height:1.08;color:${GOLD}">크리스마스 귀 테스트</div>
    <div class="ko-disp" style="font-size:118px;line-height:1.14;color:#FFFFFF;margin-top:16px">${lBox('L', { bg: BURGUNDY, fg: '#FFFFFF', pad: '0.03em 0.12em 0.05em' })}, 몇 번 들려요?</div>
    <div class="hand" style="font-size:68px;line-height:1.2;color:#FFD97D;margin-top:18px">들으면 다 헷갈려요!</div>
  </div>
  <div style="position:absolute;left:88px;right:88px;top:595px;height:405px;border-radius:30px;background:rgba(250,246,238,.98);border:5px solid ${GOLD};padding:34px 44px;display:flex;flex-direction:column;justify-content:space-between;box-shadow:0 22px 50px rgba(0,0,0,.5)">
    <div style="display:flex;align-items:center;justify-content:space-between">
      <div class="en9" style="font-size:62px;color:${NAVY}">Jingle bells ♪</div>
      <div class="ko-disp" style="font-size:52px;color:#FFFFFF;background:${BURGUNDY};padding:8px 24px 6px;border-radius:14px">? 번</div>
    </div>
    <div style="display:flex;align-items:center;justify-content:center;gap:16px;height:152px">
      ${[46, 94, 138, 76, 150, 108, 60, 142, 98, 150, 84, 126, 68, 102, 52].map((h, i) => `<div style="width:24px;height:${h}px;border-radius:12px;background:${i % 4 === 1 ? BURGUNDY : i % 3 === 0 ? BRASS : NAVY}"></div>`).join('')}
    </div>
    <div style="height:14px;border-radius:7px;background:rgba(15,23,42,.15);overflow:hidden"><div style="width:45%;height:100%;background:${GOLD};border-radius:7px"></div></div>
  </div>
`, { isCut: false });

// ---------------- 컷 카드 14장 ----------------

// 0. 크리스마스이브 방울 실사 + 캐럴 가사 (선스포일러 0)
add('cuts/cut-00-carol.jpg', `
  ${bellsPhoto('center 52%')}${nightVignette}
  ${hook('dark')}
  <div class="en" style="position:absolute;left:120px;right:120px;top:1075px;text-align:center;font-size:86px;line-height:1.22;text-shadow:0 6px 24px rgba(0,0,0,.92)">
    ${hl('Jingle bells,')}<br>${hl('jingle bells ♪')}
  </div>
  ${bottom('cut-00-carol', { theme: 'dark' })}
`);

// 1. 귀 질문 (도장 카드 + 음파 호 + 짧은 손글씨 "이렇게?"로 하단 띠와 중복 해소)
add('cuts/cut-01-question.jpg', `
  <div style="position:absolute;inset:390px 92px 600px 92px;border:2px solid rgba(198,146,43,.28);border-radius:36px;pointer-events:none"></div>
  ${hook('light')}
  <svg width="860" height="440" viewBox="0 0 860 440" style="position:absolute;left:110px;top:545px;opacity:.45">
    <path d="M100 120 Q40 220 100 320" fill="none" stroke="${BRASS}" stroke-width="8" stroke-linecap="round"/>
    <path d="M52 80 Q-18 220 52 360" fill="none" stroke="${BRASS}" stroke-width="6" stroke-linecap="round" opacity=".55"/>
    <path d="M760 120 Q820 220 760 320" fill="none" stroke="${BRASS}" stroke-width="8" stroke-linecap="round"/>
    <path d="M808 80 Q878 220 808 360" fill="none" stroke="${BRASS}" stroke-width="6" stroke-linecap="round" opacity=".55"/>
  </svg>
  <div style="position:absolute;left:120px;right:120px;top:585px;display:flex;flex-direction:column;align-items:center">
    <div class="ko-disp" style="font-size:210px;line-height:1.05;color:${INK};background:#FFFFFF;border:10px solid ${INK};padding:26px 76px 18px;border-radius:28px;transform:rotate(-2.5deg);box-shadow:16px 16px 0 ${NAVY}">벨스</div>
    <div class="hand" style="font-size:74px;color:${BURGUNDY};margin-top:46px;transform:rotate(-1deg)">이렇게?</div>
  </div>
  <div class="hand" style="position:absolute;left:818px;top:485px;font-size:146px;color:${BURGUNDY};transform:rotate(12deg)">?</div>
  ${bottom('cut-01-question', { theme: 'light' })}
`, { cls: 'paper' });

// 2. 원어민 bells 반전
add('cuts/cut-02-bells.jpg', `
  ${hook('light')}
  <div style="position:absolute;left:120px;right:120px;top:455px;background:#FFFFFF;border-radius:32px;border:3px solid rgba(24,26,31,.12);padding:44px 32px 38px;text-align:center;box-shadow:0 18px 42px rgba(15,23,42,.08)">
    <div class="en9" style="font-size:196px;line-height:1.04;color:${INK}">BE${lBox('LL', { bg: GOLD, fg: NAVY, pad: '0.02em 0.08em 0.04em' })}S</div>
  </div>
  <div style="position:absolute;left:120px;right:120px;top:855px;display:flex;align-items:center;justify-content:center;gap:26px">
    <span class="ko-disp" style="font-size:94px;color:#7D7870;text-decoration:line-through;text-decoration-color:${BURGUNDY};text-decoration-thickness:10px">벨스</span>
    <span class="en9" style="font-size:80px;color:${INK}">→</span>
    <span class="ko-disp" style="font-size:110px;color:${INK}">베<span style="color:${BRASS_DEEP};font-size:90px">(우)</span>즈</span>
  </div>
  <div style="position:absolute;left:120px;right:120px;top:1050px;text-align:center">
    <span class="hand" style="display:inline-block;font-size:64px;color:${BURGUNDY};background:rgba(139,30,50,.09);padding:10px 30px;border-radius:18px;transform:rotate(-1.5deg)">받침 L에서 '우' 울림!</span>
  </div>
  ${bottom('cut-02-bells', { theme: 'light' })}
`, { cls: 'paper' });

// 3. 혀 단면 도해 (① 핀을 윗니 뒤 혀끝 접촉점 426,982로 이동 + 아랫니를 관통하지 않는 곡선 지시선)
add('cuts/cut-03-tongue.jpg', `
  <img src="${pic('tongue-diagram-v2')}" style="position:absolute;left:70px;top:245px;width:940px;height:1420px;object-fit:contain;pointer-events:none">
  ${hook('light')}
  <svg width="1080" height="1920" viewBox="0 0 1080 1920" style="position:absolute;inset:0;pointer-events:none;z-index:5">
    <!-- 혀 뒤쪽 아치 윤곽 위 금빛 곡선 + 공명 파동 원 -->
    <path d="M492 982 Q606 934 714 988" fill="none" stroke="${GOLD}" stroke-width="14" stroke-linecap="round"/>
    <circle cx="622" cy="895" r="24" fill="none" stroke="${BRASS}" stroke-width="6" opacity=".95"/>
    <circle cx="622" cy="895" r="44" fill="none" stroke="${BRASS}" stroke-width="4" opacity=".55"/>
    <!-- ① 윗니 뒤 혀끝 접촉점 핀 (428, 976) + 아랫니 뒤쪽으로 우회하는 곡선 지시선 -->
    <circle cx="428" cy="976" r="14" fill="${NAVY}" stroke="#FFFFFF" stroke-width="5"/>
    <path d="M438 986 Q486 1068 418 1152 L345 1152" fill="none" stroke="${NAVY}" stroke-width="5" stroke-dasharray="10 8" stroke-linecap="round"/>
    <!-- ② 혀 뒤쪽 아치 핀 (622, 954) + 수직 점선 지시선 -->
    <circle cx="622" cy="954" r="14" fill="${BURGUNDY}" stroke="#FFFFFF" stroke-width="5"/>
    <path d="M622 939 L622 572" fill="none" stroke="${BURGUNDY}" stroke-width="5" stroke-dasharray="10 8" stroke-linecap="round"/>
  </svg>
  <div style="position:absolute;left:510px;top:425px;background:#FFFFFF;border:4px solid ${BURGUNDY};border-radius:22px;padding:14px 26px;box-shadow:0 10px 24px rgba(139,30,50,.14);z-index:6">
    <div class="ko-body" style="font-size:40px;color:${BURGUNDY};white-space:nowrap">② 혀 뒤쪽도 위로 ↑</div>
    <div class="hand" style="font-size:46px;color:${BRASS_DEEP};margin-top:2px">'우' 울림 생김!</div>
  </div>
  <div style="position:absolute;left:72px;top:1106px;background:#FFFFFF;border:4px solid ${NAVY};border-radius:22px;padding:14px 24px;box-shadow:0 10px 24px rgba(15,23,42,.12);z-index:6">
    <div class="ko-body" style="font-size:40px;color:${NAVY};white-space:nowrap">① 혀끝 · 윗니 뒤</div>
  </div>
  ${bottom('cut-03-tongue', { theme: 'light' })}
`, { cls: 'paper' });

// 4. 앞 L (LIGHT) — 상하 2단 대조 (받침 L 용어 통일)
add('cuts/cut-04-light.jpg', `
  ${hook('light')}
  <div style="position:absolute;left:120px;right:120px;top:425px;height:395px;background:#FFFFFF;border-radius:30px;border:5px solid ${NAVY};padding:24px 36px;display:flex;flex-direction:column;justify-content:center;align-items:center;box-shadow:0 16px 36px rgba(15,23,42,.12)">
    <div style="display:flex;align-items:center;gap:18px;margin-bottom:10px">
      <span class="ko-body" style="font-size:40px;color:#FFFFFF;background:${NAVY};padding:6px 22px;border-radius:999px">앞 L</span>
      <span class="hand" style="font-size:48px;color:${NAVY}">가볍게 톡!</span>
    </div>
    <div class="en9" style="font-size:174px;line-height:1.05;color:${INK}">
      <span style="position:relative;display:inline-block;color:${NAVY}">L<svg viewBox="0 0 100 18" preserveAspectRatio="none" style="position:absolute;left:0;right:0;width:100%;bottom:-22px;height:16px"><line x1="6" y1="9" x2="94" y2="9" stroke="${NAVY}" stroke-width="12" stroke-linecap="round"/></svg></span>IGHT
    </div>
  </div>
  <div style="position:absolute;left:120px;right:120px;top:860px;height:395px;background:rgba(255,255,255,.55);border-radius:30px;border:3px dashed rgba(24,26,31,.22);padding:24px 36px;display:flex;flex-direction:column;justify-content:center;align-items:center;opacity:.32">
    <span class="ko-body" style="font-size:40px;color:${INK};background:rgba(24,26,31,.12);padding:6px 22px;border-radius:999px;margin-bottom:10px">받침 L</span>
    <div class="en9" style="font-size:174px;line-height:1.05;color:${INK}">BELL</div>
  </div>
  ${bottom('cut-04-light', { theme: 'light' })}
`, { cls: 'paper' });

// 5. 받침 L (BELL) — 상하 2단 대조 전환
add('cuts/cut-05-bell.jpg', `
  ${hook('light')}
  <div style="position:absolute;left:120px;right:120px;top:425px;height:395px;background:rgba(255,255,255,.68);border-radius:30px;border:3px solid rgba(15,23,42,.2);padding:24px 36px;display:flex;flex-direction:column;justify-content:center;align-items:center;opacity:.45">
    <span class="ko-body" style="font-size:40px;color:#FFFFFF;background:${NAVY};padding:6px 22px;border-radius:999px;margin-bottom:10px">앞 L</span>
    <div class="en9" style="font-size:174px;line-height:1.05;color:${INK}">
      <span style="position:relative;display:inline-block">L<svg viewBox="0 0 100 18" preserveAspectRatio="none" style="position:absolute;left:0;right:0;width:100%;bottom:-22px;height:16px"><line x1="6" y1="9" x2="94" y2="9" stroke="${NAVY}" stroke-width="11" stroke-linecap="round"/></svg></span>IGHT
    </div>
  </div>
  <div style="position:absolute;left:120px;right:120px;top:860px;height:395px;background:#FFFFFF;border-radius:30px;border:6px solid ${BRASS};padding:24px 36px;display:flex;flex-direction:column;justify-content:center;align-items:center;box-shadow:0 20px 44px rgba(198,146,43,.22)">
    <div style="display:flex;align-items:center;gap:18px;margin-bottom:10px">
      <span class="ko-body" style="font-size:40px;color:${NAVY};background:${GOLD};padding:6px 22px;border-radius:999px">받침 L</span>
      <span class="hand" style="font-size:48px;color:${BURGUNDY}">'우' 울림 훅!</span>
    </div>
    <div class="en9" style="font-size:174px;line-height:1.05;color:${INK}">
      BE<span style="position:relative;display:inline-block;color:${BRASS_DEEP}">LL<svg viewBox="0 0 220 40" preserveAspectRatio="none" style="position:absolute;left:0;right:0;width:100%;bottom:-30px;height:34px"><path d="M6 20 Q40 -4 74 20 T142 20 T214 20" fill="none" stroke="${BRASS}" stroke-width="11" stroke-linecap="round"/></svg></span>
    </div>
  </div>
  ${bottom('cut-05-bell', { theme: 'light' })}
`, { cls: 'paper' });

// 6~8. 일상 실물 3장 하드 컷 (MILK · FILM · HELP — 받침 L 연결 명시)
const wordCut = (id, img, word, handNote, pos = 'center 52%') => add(`cuts/${id}.jpg`, `
  <div class="photo" style="background-image:url('${pic(img)}');background-position:${pos}"></div>
  ${hook('light')}
  <div style="position:absolute;left:120px;right:120px;top:980px;display:flex;flex-direction:column;align-items:center;gap:14px">
    <div style="align-self:flex-end;margin-right:76px">
      <span class="hand" style="display:inline-block;font-size:48px;color:#FFFFFF;background:${BURGUNDY};padding:8px 24px;border-radius:16px;transform:rotate(2.5deg);box-shadow:0 8px 18px rgba(139,30,50,.35)">${handNote}</span>
    </div>
    <div style="display:inline-block;background:rgba(15,23,42,.93);border:4px solid rgba(245,197,24,.78);border-radius:28px;padding:18px 54px 20px;box-shadow:0 18px 40px rgba(15,23,42,.34)">
      <div class="en9" style="font-size:148px;line-height:1.04;color:#FFFFFF">${word.replace(/L/g, lBox('L', { bg: GOLD, fg: NAVY, pad: '0.01em 0.08em 0.04em' }))}</div>
    </div>
  </div>
  ${bottom(id, { theme: 'light' })}
`, { cls: 'paper' });

wordCut('cut-06-milk', 'milk-glass', 'MILK', "받침 L → '미역'!", 'center 52%');
wordCut('cut-07-film', 'cinema-clapper', 'FILM', '피(우)엄', 'center 50%');
wordCut('cut-08-help', 'first-aid-tin', 'HELP', '헤(우)프', 'center 50%');

// 9. 3실물 통합 규칙 카드 ("전부 받침 L" 통일 + 황동 물결선 포함)
add('cuts/cut-09-rule.jpg', `
  ${hook('light')}
  <div style="position:absolute;left:110px;right:110px;top:435px;display:flex;gap:18px">
    ${[
      { img: 'milk-glass', word: 'MILK', sub: '미(우)크→미역' },
      { img: 'cinema-clapper', word: 'FILM', sub: '피(우)엄' },
      { img: 'first-aid-tin', word: 'HELP', sub: '헤(우)프' },
    ].map((x) => `
      <div style="flex:1;height:650px;border-radius:24px;overflow:hidden;position:relative;border:4px solid ${NAVY};box-shadow:0 14px 30px rgba(15,23,42,.15)">
        <div class="photo" style="background-image:url('${pic(x.img)}');background-position:center 52%"></div>
        <div style="position:absolute;left:10px;right:10px;bottom:14px;background:rgba(15,23,42,.93);border-radius:16px;padding:14px 6px 12px;text-align:center">
          <div class="en9" style="font-size:56px;line-height:1.05;color:#FFFFFF">${x.word.replace(/L/g, lBox('L', { bg: GOLD, fg: NAVY, pad: '0.01em 0.06em 0.03em' }))}</div>
          <div class="hand" style="font-size:36px;color:${GOLD};margin-top:8px">${x.sub}</div>
        </div>
      </div>
    `).join('')}
  </div>
  <div style="position:absolute;left:110px;right:110px;top:1120px;display:flex;flex-direction:column;align-items:center;gap:10px">
    <span class="hand" style="display:inline-block;font-size:58px;color:${BURGUNDY};background:#FFFFFF;border:3px solid ${BRASS};padding:10px 32px;border-radius:20px">전부 받침 L → '우' 울림!</span>
    <svg width="460" height="32" viewBox="0 0 460 32"><path d="M10 16 Q46 2 82 16 T154 16 T226 16 T298 16 T370 16 T450 16" fill="none" stroke="${BRASS}" stroke-width="8" stroke-linecap="round"/></svg>
  </div>
  ${bottom('cut-09-rule', { theme: 'light' })}
`, { cls: 'paper' });

// 10. 귀 시험 예고
add('cuts/cut-10-challenge.jpg', `
  ${bellsPhoto('center 52%', 1.08)}${nightVignette}
  ${hook('dark')}
  <div style="position:absolute;left:120px;right:120px;top:975px;display:flex;justify-content:center">
    <div style="background:rgba(12,18,32,.86);border:4px solid rgba(245,197,24,.72);border-radius:28px;padding:28px 46px;text-align:center;box-shadow:0 18px 44px rgba(0,0,0,.55)">
      <div class="ko-body" style="font-size:42px;color:${GOLD};margin-bottom:14px">화면 말고 귀로만</div>
      <div class="ko-disp" style="font-size:94px;line-height:1.08;color:#FFFFFF">${lBox('L', { bg: GOLD, fg: NAVY, pad: '0.02em 0.1em 0.04em' })} 소리, 몇 번?</div>
    </div>
  </div>
  ${bottom('cut-10-challenge', { theme: 'dark' })}
`);

// 11. 귀로 세기 실행 (원형 카운트다운 링 + 7막대 오디오 이퀄라이저)
add('cuts/cut-11-count.jpg', `
  ${bellsPhoto('center 52%', 1.08)}${nightVignette}
  ${hook('dark')}
  <div style="position:absolute;left:120px;right:120px;top:760px;display:flex;justify-content:center">
    <div style="position:relative;width:400px;height:400px;border-radius:50%;background:rgba(12,18,32,.86);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;box-shadow:0 22px 54px rgba(0,0,0,.6)">
      <svg width="400" height="400" viewBox="0 0 400 400" style="position:absolute;inset:0">
        <circle cx="200" cy="200" r="184" fill="none" stroke="rgba(245,197,24,.22)" stroke-width="12"/>
        <circle cx="200" cy="200" r="184" fill="none" stroke="${GOLD}" stroke-width="12" stroke-linecap="round" stroke-dasharray="840 1160" transform="rotate(-90 200 200)"/>
      </svg>
      <div class="en9" style="font-size:132px;line-height:1;color:${GOLD};text-shadow:0 4px 18px rgba(245,197,24,.45)">♪</div>
      <div style="display:flex;align-items:flex-end;gap:12px;height:78px">
        ${[30, 58, 76, 46, 72, 52, 34].map((h, i) => `<div style="width:16px;height:${h}px;border-radius:8px;background:${i === 2 || i === 4 ? GOLD : IVORY}"></div>`).join('')}
      </div>
    </div>
  </div>
  ${bottom('cut-11-count', { theme: 'dark' })}
`);

// 12. 정답 회수 (6 + Outfit 'LL' + Gaegu '도 소리 한 번!' 으로 '11도' 오독 제거)
add('cuts/cut-12-answer.jpg', `
  ${bellsPhoto('center 52%', 1.08)}${nightVignette}
  ${hook('dark')}
  <div style="position:absolute;left:120px;right:120px;top:430px;display:flex;justify-content:center">
    <div style="display:inline-flex;align-items:center;gap:28px;background:rgba(12,18,32,.86);border:3px solid rgba(245,197,24,.45);border-radius:28px;padding:16px 40px 18px;box-shadow:0 16px 40px rgba(0,0,0,.55)">
      <div class="en9" style="font-size:176px;line-height:.95;color:${GOLD}">6</div>
      <div style="display:flex;flex-direction:column;align-items:flex-start;gap:12px">
        <div class="ko-disp" style="font-size:66px;color:#FFFFFF">여섯 번!</div>
        <div style="display:inline-flex;align-items:center;gap:6px;background:${BURGUNDY};padding:6px 20px;border-radius:14px">
          <span class="en9" style="font-size:44px;color:${GOLD}">LL</span><span class="hand" style="font-size:46px;color:#FFFFFF">도 소리 한 번!</span>
        </div>
      </div>
    </div>
  </div>
  <div class="en" style="position:absolute;left:110px;right:110px;top:715px;text-align:center;font-size:70px;line-height:1.5;color:#FFFFFF;background:rgba(12,18,32,.9);border:3px solid rgba(245,197,24,.48);border-radius:28px;padding:28px 18px 30px;box-shadow:0 18px 44px rgba(0,0,0,.55)">
    Jing${lPill('l')}e be${lPill('ll')}s,<br>jing${lPill('l')}e be${lPill('ll')}s,<br>jing${lPill('l')}e a${lPill('ll')} the way
  </div>
  ${bottom('cut-12-answer', { theme: 'dark', dots: 6, on: 6 })}
`);

// 13. 노래 루프 마무리
add('cuts/cut-13-loop.jpg', `
  ${bellsPhoto('center 52%')}${nightVignette}
  ${hook('dark')}
  <div class="en" style="position:absolute;left:120px;right:120px;top:1105px;text-align:center;font-size:80px;line-height:1.2;text-shadow:0 6px 24px rgba(0,0,0,.92)">
    ${hl('Jingle all the way ♪')}
  </div>
  ${bottom('cut-13-loop', { theme: 'dark' })}
`);

// ---------------- 실행 & 자동 검사 ----------------
const requiredImgs = ['sleigh-bells-v2', 'tongue-diagram-v2', 'milk-glass', 'cinema-clapper', 'first-aid-tin'];
const missing = requiredImgs.filter((n) => !pic(n));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
const issues = missing.map((n) => `그림 없음: assets/images/${n}.jpg|png`);
const tmpHtml = path.join(OUT, '_render.html');

for (const item of frames) {
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${item.html}</body></html>`;
  fs.writeFileSync(tmpHtml, html, 'utf8');
  await page.goto('file:///' + tmpHtml.replace(/\\/g, '/'), { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  const check = await page.evaluate((isCut) => {
    const out = { overflow: 0, smallText: [], outside: [], safeZone: [] };
    document.querySelectorAll('body *').forEach((el) => {
      const style = getComputedStyle(el);
      if (el.children.length === 0 && el.textContent.trim()) {
        const fs = parseFloat(style.fontSize);
        if (fs > 0 && fs < 34) out.smallText.push(`${el.textContent.trim().slice(0, 15)}(${fs}px)`);
        if (el.scrollWidth > el.clientWidth + 4 && style.whiteSpace === 'nowrap') out.overflow += 1;
      }
    });
    const lines = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.textContent.trim()) continue;
      const rg = document.createRange(); rg.selectNodeContents(n);
      for (const r of rg.getClientRects()) {
        if (r.width < 1) continue;
        lines.push({ node: n, r });
        if (r.right > 1080 + 2 || r.left < -2 || r.bottom > 1920 + 2 || r.top < -2) {
          out.outside.push(n.textContent.trim().slice(0, 15));
        }
        if (isCut) {
          if (r.top < 175) out.safeZone.push(`상단UI침범(${Math.round(r.top)}px):${n.textContent.trim().slice(0, 10)}`);
          if (r.bottom > 1530) out.safeZone.push(`하단UI침범(${Math.round(r.bottom)}px):${n.textContent.trim().slice(0, 10)}`);
          if (r.bottom > 880 && r.right > 965) out.safeZone.push(`우측UI침범(${Math.round(r.right)}px):${n.textContent.trim().slice(0, 10)}`);
        }
      }
    }
    const solid = (el) => {
      const m = getComputedStyle(el).backgroundColor.match(/rgba?\(([^)]+)\)/);
      if (!m) return false;
      const p = m[1].split(',').map(Number);
      return (p[3] ?? 1) > 0.5;
    };
    const hit = (a, b) => a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2;
    document.querySelectorAll('body *').forEach((box) => {
      if (!solid(box) || box.classList.contains('f')) return;
      const br = box.getBoundingClientRect();
      for (const { node, r } of lines) {
        if (box.contains(node)) continue;
        if (!(box.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_PRECEDING)) continue;
        if (hit(br, r)) { out.outside.push('덮임:' + node.textContent.trim().slice(0, 12)); break; }
      }
    });
    return out;
  }, item.isCut);
  if (check.overflow > 0 || check.smallText.length > 0 || check.outside.length > 0 || check.safeZone.length > 0) {
    issues.push(`${item.file}: overflow=${check.overflow}, small=${check.smallText.join(',')}, outside=${check.outside.join(',')}, safeZone=${check.safeZone.join(',')}`);
  }
  await page.screenshot({ path: path.join(OUT, item.file), type: 'jpeg', quality: 92 });
}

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
