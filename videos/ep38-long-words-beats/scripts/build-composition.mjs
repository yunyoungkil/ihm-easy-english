// EP38 실측 타임라인(assets/timeline.json)으로 HyperFrames 1920×1080 30fps 컴포지션(index.html)을 생성한다.
// 밝은 종이색(#F4EFE6) 생활 라벨 에디토리얼 · SVG 마커 동그라미 드로잉 · 박자 세로 쌓기 · 카운트다운 링 · Whisper 실측 자막 싱크
// 사용: node videos/ep38-long-words-beats/scripts/build-composition.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const EP_DIR = resolve(HERE, '..');
const ASSETS = join(EP_DIR, 'assets');

const tl = JSON.parse(readFileSync(join(ASSETS, 'timeline.json'), 'utf8'));
const totalDur = tl.totalSeconds;
const cutsById = Object.fromEntries(tl.cuts.map((c) => [c.id, c]));

const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const imgUrl = (name) => {
  for (const ext of ['.jpg', '.png']) {
    if (existsSync(join(ASSETS, 'images', name + ext))) return `assets/images/${name}${ext}`;
  }
  return `assets/images/${name}.jpg`;
};

// SVG 손그림 마커 동그라미 (stroke-dashoffset으로 실시간 선 그리기)
const markerCircleSvg = (id, color = '#E8452C') => `
<svg class="mk-ring" id="${id}" viewBox="0 0 120 120" preserveAspectRatio="none" aria-hidden="true">
  <path class="mk-path" d="M 64,10 C 98,8 114,32 110,64 C 106,96 82,113 54,111 C 22,109 7,86 11,54 C 15,24 38,9 68,14" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>
</svg>`;

// SVG 파란 마커 네모 (-TION)
const markerBoxSvg = (id, color = '#2F6FDB') => `
<svg class="mk-box" id="${id}" viewBox="0 0 360 140" preserveAspectRatio="none" aria-hidden="true">
  <path class="mk-path" d="M 10,16 L 348,12 L 352,126 L 12,130 Z" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>
</svg>`;

// SVG 사선 취소선 (묵음 E)
const slashSvg = (id) => `
<svg class="mk-slash" id="${id}" viewBox="0 0 100 120" preserveAspectRatio="none" aria-hidden="true">
  <path class="mk-path" d="M 12,104 L 88,16" fill="none" stroke="#151515" stroke-width="10" stroke-linecap="round" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>
</svg>`;

// 카운트다운 원형 링 위젯 (3초 또는 2초)
const countdownWidget = (prefix, sec = 3, theme = 'dark') => {
  const nums = sec === 2 ? [2, 1] : [3, 2, 1];
  const strokeBg = theme === 'dark' ? 'rgba(255,255,255,0.20)' : 'rgba(21,21,21,0.14)';
  const strokeFg = theme === 'dark' ? '#FFD43B' : '#E8452C';
  const txtColor = theme === 'dark' ? '#FFD43B' : '#151515';
  return `
<div class="cd-wrap" id="${prefix}-wrap">
  <svg class="cd-svg" viewBox="0 0 120 120" aria-hidden="true">
    <circle cx="60" cy="60" r="50" fill="none" stroke="${strokeBg}" stroke-width="10"/>
    <circle id="${prefix}-ring" cx="60" cy="60" r="50" fill="none" stroke="${strokeFg}" stroke-width="10" stroke-linecap="round" transform="rotate(-90 60 60)" pathLength="100" stroke-dasharray="100" stroke-dashoffset="0"/>
  </svg>
  ${nums.map((n) => `<div class="cd-num" id="${prefix}-n${n}" style="color:${txtColor}">${n}</div>`).join('')}
</div>`;
};

// 따라 읽기 2초 위젯
const repeatWidget = (prefix) => `
<div class="rep-wrap" id="${prefix}-rep">
  <div class="rep-label">소리 내어 따라 읽어 보세요</div>
  <div class="rep-dots">
    <span class="rep-dot" id="${prefix}-rd1"></span>
    <span class="rep-dot" id="${prefix}-rd2"></span>
  </div>
  <div class="rep-track"><div class="rep-bar" id="${prefix}-rbar"></div></div>
</div>`;

// 박자 점 행 생성
const beatDotsHtml = (prefix, count, variant = 'ink') =>
  `<div class="beat-dots">${Array.from({ length: count }, (_, i) => `<span class="b-dot b-dot-${variant}" id="${prefix}-d${i + 1}"></span>`).join('')}</div>`;

// 컷 HTML 빌더 (24개 각기 다른 리듬과 구도)
const cutHtml = [];
const clipWrap = (id, inner, extraClass = '') => {
  const c = cutsById[id];
  return `
  <section class="clip scene ${extraClass}" id="scene-${id}" data-start="${c.start}" data-duration="${c.duration}" data-track-index="1">
    <div class="scene-inner">
      ${inner}
    </div>
  </section>`;
};

// ---------------- 컷 0: cut-00-hook (전면 상자 실사 + 펜 5글자 짚기 → 멈춤) ----------------
cutHtml.push(clipWrap('cut-00-hook', `
  <div class="bg-photo-wrap"><img class="bg-photo" id="c0-photo" src="${imgUrl('hook-box')}" alt=""></div>
  <div class="scrim-soft-vignette"></div>
  <div class="hook-label-stage" id="c0-label-stage">
    <div class="hook-word-bar" id="c0-word">
      ${'INSTRUCTIONS'.split('').map((ch, idx) => `<span class="hw-ch ${idx < 5 ? 'hw-pre' : 'hw-rest'}" id="c0-ch-${idx}">${ch}</span>`).join('')}
    </div>
    <div class="pen-pointer" id="c0-pen" aria-hidden="true">
      <svg width="56" height="56" viewBox="0 0 56 56"><polygon points="28,4 42,26 14,26" fill="#E8452C"/><rect x="23" y="24" width="10" height="28" rx="4" fill="#151515"/></svg>
    </div>
  </div>
  <div class="pill-float-top" id="c0-badge">12글자 영어 단어</div>
`));

// ---------------- 컷 1: cut-01-three-claps (라벨 카드 전면 + 손뼉 점 3개) ----------------
cutHtml.push(clipWrap('cut-01-three-claps', `
  <div class="bg-photo-wrap"><img class="bg-photo photo-dim" id="c1-photo" src="${imgUrl('hook-box')}" alt=""></div>
  <div class="scrim-dark-center"></div>
  <div class="center-stage">
    <div class="editorial-card card-wide" id="c1-card">
      <div class="en-hero" style="font-size:168px">INSTRUCTIONS</div>
      <div class="card-divider"></div>
      <div class="dots-row-big">
        ${beatDotsHtml('c1', 3, 'red')}
        <div class="clap-tag" id="c1-tag">손뼉 세 번 = 세 박자</div>
      </div>
    </div>
  </div>
`));

// ---------------- 컷 2: cut-02-quiz (좌 흑 / 우 종이 50:50 착시 퀴즈 + 3초 카운트다운) ----------------
cutHtml.push(clipWrap('cut-02-quiz', `
  <div class="split-half split-left-dark" id="c2-left">
    <div class="en-hero" style="font-size:154px;color:#F4EFE6">STRENGTHS</div>
    <div class="chip-light" style="margin-top:34px">9글자</div>
    <div class="quiz-q-row" id="c2-ql">박자 <span class="mk-q">?</span></div>
  </div>
  <div class="split-half split-right-paper" id="c2-right">
    <div class="en-hero" style="font-size:154px;color:#151515">BANANA</div>
    <div class="chip-dark" style="margin-top:34px">6글자</div>
    <div class="quiz-q-row dark-ink" id="c2-qr">박자 <span class="mk-q">?</span></div>
  </div>
  <div class="split-center-badge" id="c2-center">
    <div class="vs-label" id="c2-vs">VS</div>
    ${countdownWidget('c2-cd', 3, 'dark')}
  </div>
`));

// ---------------- 컷 3: cut-03-quiz-answer (바나나 3점 → 스트렝스 빨간 1점 툭!) ----------------
cutHtml.push(clipWrap('cut-03-quiz-answer', `
  <div class="split-half split-left-dark">
    <div class="en-hero" style="font-size:154px;color:#F4EFE6">STRENGTHS</div>
    <div class="chip-light" style="margin-top:26px">9글자</div>
    <div class="ans-dots-box" id="c3-str-box">
      <span class="b-dot b-dot-red-huge" id="c3-s1"></span>
      <div class="ans-num-tag" id="c3-s-tag" style="color:#FFD43B">손뼉 딱 1번!</div>
    </div>
  </div>
  <div class="split-half split-right-paper">
    <div class="en-hero" style="font-size:154px;color:#151515">BANANA</div>
    <div class="chip-dark" style="margin-top:26px">6글자</div>
    <div class="ans-dots-box" id="c3-ban-box">
      ${beatDotsHtml('c3-b', 3, 'ink')}
      <div class="ans-num-tag" id="c3-b-tag" style="color:#151515">손뼉 3번</div>
    </div>
  </div>
`));

// ---------------- 컷 4: cut-04-idea (순수 종이 포스터 · 거대 IDEA + 3칩 순서 교체) ----------------
cutHtml.push(clipWrap('cut-04-idea', `
  <div class="paper-bg"><div class="paper-grain"></div></div>
  <div class="poster-stage">
    <div class="en-hero" id="c4-word" style="font-size:240px;color:#151515;line-height:0.95">IDEA</div>
    <div class="idea-meta-row">
      <div class="chip-dark">글자 4개</div>
      ${beatDotsHtml('c4', 3, 'red')}
      <span class="mk-q-huge" id="c4-q">?</span>
    </div>
    <div class="reorder-wrap" id="c4-reorder">
      <div class="reorder-title" id="c4-r-title-1">글자 수 순서로 세우면</div>
      <div class="reorder-title" id="c4-r-title-2">박자 순서로 세우면 정반대!</div>
      <div class="reorder-slots">
        <div class="r-chip r-chip-dark" id="c4-chip-str">STRENGTHS · 9글자 · 1박자</div>
        <div class="r-chip r-chip-mid" id="c4-chip-ban">BANANA · 6글자 · 3박자</div>
        <div class="r-chip r-chip-red" id="c4-chip-ide">IDEA · 4글자 · 3박자</div>
      </div>
    </div>
  </div>
`));

// ---------------- 컷 5: cut-05-vowels (흐린 마트 사진 + 상단 모음 띠 A·E·I·O·U + y) ----------------
cutHtml.push(clipWrap('cut-05-vowels', `
  <div class="bg-photo-wrap"><img class="bg-photo photo-blur" src="${imgUrl('mart-strawberry')}" alt=""></div>
  <div class="scrim-warm-wash"></div>
  <div class="step-pill step-1" id="c5-step">첫째 걸음 · 모음 덩어리 세기</div>
  <div class="center-stage">
    <div class="vowel-banner" id="c5-banner">
      <div class="vb-eyebrow">영어 모음 다섯 글자</div>
      <div class="vb-letters">
        ${['A', 'E', 'I', 'O', 'U'].map((v, i) => `<span class="vb-ch" id="c5-v${i}">${v}</span>`).join('')}
        <span class="vb-plus-y" id="c5-y">+ 끝의 y</span>
      </div>
    </div>
  </div>
`));

// ---------------- 컷 6: cut-06-strawberry (좌 마트 사진 36% + 우 종이 보드 64%, SVG 빨간 원 3개 드로잉) ----------------
cutHtml.push(clipWrap('cut-06-strawberry', `
  <div class="aside-photo-left"><img class="bg-photo photo-blur-lite" src="${imgUrl('mart-strawberry')}" alt=""></div>
  <div class="aside-board-right"><div class="paper-grain"></div>
    <div class="step-pill-inline step-1">첫째 걸음 · 모음 덩어리 세기</div>
    <div class="board-sub-label">마트 딸기 과자 봉지 · 10글자</div>
    <div class="marked-word" style="font-size:158px">
      <span>S</span><span>T</span><span>R</span><span class="mv-slot">A${markerCircleSvg('c6-m1')}</span><span>W</span><span>B</span><span class="mv-slot">E${markerCircleSvg('c6-m2')}</span><span>R</span><span>R</span><span class="mv-slot">Y${markerCircleSvg('c6-m3')}</span>
    </div>
    <div class="hand-count-row">
      <span class="mk-num" id="c6-n1">1</span>
      <span class="mk-num" id="c6-n2">2</span>
      <span class="mk-num" id="c6-n3">3</span>
    </div>
    <div class="board-dots-foot">${beatDotsHtml('c6', 3, 'red')}</div>
  </div>
`));

// ---------------- 컷 7: cut-07-toothpaste (상단 욕실 치약 사진 + 하단 종이 보드, OO 한 묶음 + 끝 E 사선 + 2초 퀴즈) ----------------
cutHtml.push(clipWrap('cut-07-toothpaste', `
  <div class="top-photo-strip"><img class="bg-photo" src="${imgUrl('bath-toothpaste')}" alt=""><div class="top-photo-fade"></div></div>
  <div class="bottom-board-full"><div class="paper-grain"></div>
    <div class="step-pill step-1" style="top:42px">첫째 걸음 · 모음 덩어리 세기</div>
    <div class="tooth-stage">
      <div class="marked-word" style="font-size:164px">
        <span>T</span><span class="mv-slot mv-wide">OO${markerCircleSvg('c7-m1')}</span><span>T</span><span>H</span><span>P</span><span class="mv-slot">A${markerCircleSvg('c7-m2')}</span><span>S</span><span>T</span><span class="mv-slot" id="c7-e-slot">E${slashSvg('c7-slash')}</span>
      </div>
      <div class="tooth-rules-row">
        <div class="rule-pill" id="c7-r1">붙은 모음 OO → 동그라미 하나</div>
        <div class="rule-pill" id="c7-r2">끝의 E → 소리 없음(제외)</div>
      </div>
      <div class="tooth-answer-row">
        ${countdownWidget('c7-cd', 2, 'light')}
        <div class="tooth-done" id="c7-done">${beatDotsHtml('c7', 2, 'red')}<span class="ans-num-tag" style="color:#151515;margin-left:22px">동그라미 2개 = 2박자</span></div>
      </div>
    </div>
  </div>
`));

// ---------------- 컷 8: cut-08-stress (순수 종이 포스터 · STRAW / BER / RY 세로 쌓기 + 2회 솟음) ----------------
cutHtml.push(clipWrap('cut-08-stress', `
  <div class="paper-bg"><div class="paper-grain"></div></div>
  <div class="step-pill step-2">둘째 걸음 · 힘주는 박자 하나</div>
  <div class="stress-poster-stage">
    <div class="stack-col" id="c8-stack">
      <div class="stack-row" id="c8-r0"><span class="stack-txt">STRAW</span><span class="stack-tag" id="c8-tag0">세게!</span></div>
      <div class="stack-row stack-row-soft" id="c8-r1"><span class="stack-txt">BER</span></div>
      <div class="stack-row stack-row-soft" id="c8-r2"><span class="stack-txt">RY</span></div>
    </div>
    <div class="stress-side-note" id="c8-note">
      <div class="sn-big">하나만 <span class="hl-yel">세게</span></div>
      <div class="sn-sub">나머지는 힘 빼고 작게</div>
    </div>
  </div>
`));

// ---------------- 컷 9: cut-09-instructions-count (상자 실사 + 전면 큰 카드 · TION 파란 네모 + I·U 빨간 원) ----------------
cutHtml.push(clipWrap('cut-09-instructions-count', `
  <div class="bg-photo-wrap"><img class="bg-photo photo-dim" src="${imgUrl('hook-box')}" alt=""></div>
  <div class="scrim-dark-center"></div>
  <div class="step-pill step-2">둘째 걸음 · 처음 그 단어로</div>
  <div class="center-stage">
    <div class="editorial-card card-xl" id="c9-card">
      <div class="marked-word" style="font-size:150px">
        <span class="mv-slot">I${markerCircleSvg('c9-m1')}</span><span>N</span><span>S</span><span>T</span><span>R</span><span class="mv-slot">U${markerCircleSvg('c9-m2')}</span><span>C</span><span class="mv-slot mv-box-slot">TION${markerBoxSvg('c9-box')}</span><span id="c9-end-s">S</span>
      </div>
      <div class="tooth-rules-row" style="margin-top:34px">
        <div class="rule-pill rule-blue" id="c9-tion-tag">TION → 대부분 '션' (한 묶음)</div>
        <div class="rule-pill" id="c9-sum-tag">동그라미 2 + 네모 1 = 3박자</div>
      </div>
      <div style="margin-top:26px">${beatDotsHtml('c9', 3, 'red')}</div>
    </div>
  </div>
`));

// ---------------- 컷 10: cut-10-instructions-stress (순수 종이 좌우 분할 · IN/STRUC/TIONS 접기 + 3초 대기 + STRUC 솟음) ----------------
cutHtml.push(clipWrap('cut-10-instructions-stress', `
  <div class="paper-bg"><div class="paper-grain"></div></div>
  <div class="step-pill step-2">둘째 걸음 · 힘주는 박자 하나</div>
  <div class="stress-split-stage">
    <div class="stack-col" id="c10-stack">
      <div class="stack-row" id="c10-r0"><span class="stack-txt">IN</span></div>
      <div class="stack-row" id="c10-r1"><span class="stack-txt">STRUC</span><span class="stack-tag" id="c10-tag1">가운데!</span></div>
      <div class="stack-row" id="c10-r2"><span class="stack-txt">TIONS</span></div>
    </div>
    <div class="stress-right-col">
      ${countdownWidget('c10-cd', 3, 'light')}
      <div class="tip-editorial-card" id="c10-tip">
        <div class="tip-eyebrow">잘 맞는 요령 하나</div>
        <div class="tip-body">끝에 <span class="hl-blue">'션'</span>이 붙으면<br><span class="hl-yel">바로 앞 박자</span>에 힘!</div>
      </div>
    </div>
  </div>
`));

// ---------------- 컷 11: cut-11-conditioner (린스 실사 + 좌 CON/DI/TION/ER + 우 VACATION 3초 맞히기) ----------------
cutHtml.push(clipWrap('cut-11-conditioner', `
  <div class="bg-photo-wrap"><img class="bg-photo photo-dim" src="${imgUrl('bath-conditioner')}" alt=""></div>
  <div class="scrim-dark-center"></div>
  <div class="step-pill step-2">둘째 걸음 · 션 바로 앞 확인</div>
  <div class="two-card-stage">
    <div class="editorial-card card-half" id="c11-left">
      <div class="card-kicker">린스 통 · 4박자</div>
      <div class="stack-col stack-compact">
        <div class="stack-row" id="c11-r0"><span class="stack-txt">CON</span></div>
        <div class="stack-row" id="c11-r1"><span class="stack-txt">DI</span><span class="stack-tag" id="c11-tag">션 앞!</span></div>
        <div class="stack-row" id="c11-r2"><span class="stack-txt">TION</span></div>
        <div class="stack-row" id="c11-r3"><span class="stack-txt">ER</span></div>
      </div>
    </div>
    <div class="editorial-card card-half" id="c11-right">
      <div class="card-kicker">직접 맞혀 보세요 · 3박자</div>
      <div class="vac-swap-slot">
        <div class="en-hero vac-layer" style="font-size:112px" id="c11-vac-raw">VACATION</div>
        <div class="vac-reveal vac-layer" id="c11-vac-ans">
          <span class="vr-part">va</span><span class="vr-dot">·</span><span class="vr-part vr-hi">CA</span><span class="vr-dot">·</span><span class="vr-part">tion</span>
        </div>
      </div>
      <div style="margin-top:32px;position:relative;height:140px;width:100%;display:flex;align-items:center;justify-content:center">
        ${countdownWidget('c11-cd', 3, 'light')}
        <div class="vac-done-badge" id="c11-done">션 바로 앞 CA!</div>
      </div>
    </div>
  </div>
`));

// ---------------- 컷 12: cut-12-ingredients (과자 봉지 뒷면 + 와이드 카드 · IE 동그라미 쩍 갈라짐!) ----------------
cutHtml.push(clipWrap('cut-12-ingredients', `
  <div class="bg-photo-wrap"><img class="bg-photo photo-dim" src="${imgUrl('snack-back')}" alt=""></div>
  <div class="scrim-dark-center"></div>
  <div class="step-pill step-3">셋째 걸음 · 어색하면 붙은 모음 따로 읽어 보기</div>
  <div class="center-stage">
    <div class="editorial-card card-xl" id="c12-card">
      <div class="card-kicker">과자 봉지 뒷면 · 원재료</div>
      <div class="marked-word" style="font-size:148px;margin-top:10px">
        <span class="mv-slot">I${markerCircleSvg('c12-m1')}</span><span>N</span><span>G</span><span>R</span><span class="mv-slot">E${markerCircleSvg('c12-m2')}</span><span>D</span><span class="mv-slot mv-split-pair" id="c12-ie-wrap"><span class="mv-slot">I${markerCircleSvg('c12-mi')}</span><span class="mv-slot">E${markerCircleSvg('c12-me')}</span>${markerCircleSvg('c12-mie')}</span><span>N</span><span>T</span><span>S</span>
      </div>
      <div class="split-status-row">
        <div class="split-pill split-old" id="c12-old">하나로 묶으면 3박자 (어색…)</div>
        <div class="split-pill split-new" id="c12-new">따로 읽으면 in · <span class="hl-yel">GRE</span> · di · ents (4박자!)</div>
      </div>
      <div style="margin-top:22px">${beatDotsHtml('c12', 4, 'red')}</div>
    </div>
  </div>
`));

// ---------------- 컷 13: cut-13-idea-again (순수 종이 포스터 · I·DEA ✗ → I·DE·A ✓ 고리 닫힘) ----------------
cutHtml.push(clipWrap('cut-13-idea-again', `
  <div class="paper-bg"><div class="paper-grain"></div></div>
  <div class="step-pill step-3">셋째 걸음 · 아까 그 단어 고리 닫기</div>
  <div class="poster-stage">
    <div class="idea-cmp-row idea-wrong" id="c13-wrong">
      <span class="en-hero" style="font-size:164px;color:#544F46">I · DEA</span>
      <span class="mk-x">✗</span>
    </div>
    <div class="idea-cmp-row idea-right" id="c13-right">
      <span class="en-hero" style="font-size:204px;color:#151515">I · <span class="hl-yel-pad">DE</span> · A</span>
      <span class="mk-ok">✓</span>
    </div>
    <div style="margin-top:22px">${beatDotsHtml('c13', 3, 'red')}</div>
  </div>
`));

// ---------------- 컷 14: cut-13b-research (순수 종이 인포그래픽 · 15,000단어 + 47% 막대) ----------------
cutHtml.push(clipWrap('cut-13b-research', `
  <div class="paper-bg"><div class="paper-grain"></div></div>
  <div class="center-stage">
    <div class="editorial-card card-research" id="c14-card">
      <div class="res-head">미국 학교 영어 단어 <span class="en-stat">15,000</span>개 조사</div>
      <div class="res-sub">흔히 가르치는 끊기 규칙 → 두 박자 단어에서</div>
      <div class="res-bar-outer">
        <div class="res-bar-fill" id="c14-fill"></div>
        <div class="res-bar-midline"></div>
      </div>
      <div class="res-foot-row">
        <div class="res-foot-strong" id="c14-half">절반 정도(약 47%)만 맞음</div>
        <div class="res-mini-tip" id="c14-tip">어색하면 → 붙은 모음 따로 한 번 더!</div>
      </div>
    </div>
  </div>
  <div class="src-note">출처: Kearns, Reading Research Quarterly (2020) · dyslexiahelp.umich.edu</div>
`));

// ---------------- 컷 15: cut-14-basket (2×2 생활 실사 그리드 + 중앙 노란 배지, 태그는 4외곽 모서리) ----------------
cutHtml.push(clipWrap('cut-14-basket', `
  <div class="grid-2x2">
    <div class="g2-cell"><img class="bg-photo" id="c15-g1" src="${imgUrl('laundry-detergent')}" alt=""><div class="g2-tag g2-tl">세제 통</div></div>
    <div class="g2-cell"><img class="bg-photo" id="c15-g2" src="${imgUrl('table-supplement-printed')}" alt=""><div class="g2-tag g2-tr">영양제 통</div></div>
    <div class="g2-cell"><img class="bg-photo" id="c15-g3" src="${imgUrl('vanity-lotion')}" alt=""><div class="g2-tag g2-bl">로션 병</div></div>
    <div class="g2-cell"><img class="bg-photo" id="c15-g4" src="${imgUrl('street-pharmacy')}" alt=""><div class="g2-tag g2-br">약국 간판</div></div>
  </div>
  <div class="basket-center-pill" id="c15-pill">장바구니 직접 읽기 · 단어마다 3초</div>
`));

// ---------------- 컷 16~18: 장바구니 1~3 (좌/우 사진 교대 + 3초 카운트다운 + 동그라미 드로잉 + 따라 읽기 2초) ----------------
// 컷 16: DETERGENT (좌 사진)
cutHtml.push(clipWrap('cut-15-detergent', `
  <div class="aside-photo-left"><img class="bg-photo" src="${imgUrl('laundry-detergent')}" alt=""></div>
  <div class="aside-board-right"><div class="paper-grain"></div>
    <div class="step-pill-inline step-basket">장바구니 1 / 4 · 세제 통</div>
    <div class="marked-word" style="font-size:158px;margin-top:26px">
      <span>D</span><span class="mv-slot">E${markerCircleSvg('c16-m1')}</span><span>T</span><span class="mv-slot">E${markerCircleSvg('c16-m2')}</span><span>R</span><span>G</span><span class="mv-slot">E${markerCircleSvg('c16-m3')}</span><span>N</span><span>T</span>
    </div>
    <div class="basket-mid-area">
      ${countdownWidget('c16-cd', 3, 'light')}
      <div class="basket-ans" id="c16-ans">
        <div class="ba-syll">de · <span class="hl-yel-pad">TER</span> · gent</div>
        <div class="ba-sub">박자 셋 · 가운데 세게</div>
      </div>
    </div>
    ${repeatWidget('c16')}
  </div>
`));

// 컷 17: SUPPLEMENT (우 사진으로 방향 반전!)
cutHtml.push(clipWrap('cut-15b-supplement', `
  <div class="aside-board-left"><div class="paper-grain"></div>
    <div class="step-pill-inline step-basket">장바구니 2 / 4 · 영양제 통</div>
    <div class="marked-word" style="font-size:150px;margin-top:24px">
      <span>S</span><span class="mv-slot">U${markerCircleSvg('c17-m1')}</span><span>P</span><span>P</span><span>L</span><span class="mv-slot">E${markerCircleSvg('c17-m2')}</span><span>M</span><span class="mv-slot">E${markerCircleSvg('c17-m3')}</span><span>N</span><span>T</span>
    </div>
    <div class="basket-mid-area">
      ${countdownWidget('c17-cd', 3, 'light')}
      <div class="basket-ans" id="c17-ans">
        <div class="ba-syll"><span class="hl-yel-pad">SUP</span> · ple · ment</div>
        <div class="ba-compare">방금 세제(de · <b>TER</b> · gent)와 힘 위치가 반대!</div>
      </div>
    </div>
    ${repeatWidget('c17')}
  </div>
  <div class="aside-photo-right"><img class="bg-photo" src="${imgUrl('table-supplement-printed')}" alt=""></div>
`));

// 컷 18: MOISTURIZER (좌 사진)
cutHtml.push(clipWrap('cut-15c-moisturizer', `
  <div class="aside-photo-left"><img class="bg-photo" src="${imgUrl('vanity-lotion')}" alt=""></div>
  <div class="aside-board-right"><div class="paper-grain"></div>
    <div class="step-pill-inline step-basket">장바구니 3 / 4 · 로션 병</div>
    <div class="marked-word" style="font-size:142px;margin-top:24px">
      <span>M</span><span class="mv-slot mv-wide">OI${markerCircleSvg('c18-m1')}</span><span>S</span><span>T</span><span class="mv-slot">U${markerCircleSvg('c18-m2')}</span><span>R</span><span class="mv-slot">I${markerCircleSvg('c18-m3')}</span><span>Z</span><span class="mv-slot">E${markerCircleSvg('c18-m4')}</span><span>R</span>
    </div>
    <div class="basket-mid-area">
      ${countdownWidget('c18-cd', 3, 'light')}
      <div class="basket-ans" id="c18-ans">
        <div class="ba-syll"><span class="hl-yel-pad">MOIS</span> · tur · iz · er</div>
        <div class="ba-sub">OI 한 묶음 → 동그라미 4개 · 맨 앞 세게</div>
      </div>
    </div>
    ${repeatWidget('c18')}
  </div>
`));

// ---------------- 컷 19: cut-16-pharmacy (저녁 약국 전면 실사 + 중앙 카드) ----------------
cutHtml.push(clipWrap('cut-16-pharmacy', `
  <div class="bg-photo-wrap"><img class="bg-photo photo-dim" src="${imgUrl('street-pharmacy')}" alt=""></div>
  <div class="scrim-dark-center"></div>
  <div class="step-pill step-basket">장바구니 4 / 4 · 약국 간판</div>
  <div class="center-stage">
    <div class="editorial-card card-wide" id="c19-card">
      <div class="marked-word" style="font-size:164px">
        <span>P</span><span>H</span><span class="mv-slot">A${markerCircleSvg('c19-m1')}</span><span>R</span><span>M</span><span class="mv-slot">A${markerCircleSvg('c19-m2')}</span><span>C</span><span class="mv-slot">Y${markerCircleSvg('c19-m3')}</span>
      </div>
      <div class="basket-mid-area" style="margin-top:26px">
        ${countdownWidget('c19-cd', 3, 'light')}
        <div class="basket-ans" id="c19-ans">
          <div class="ba-syll"><span class="hl-yel-pad">PHAR</span> · ma · cy</div>
          <div class="ba-sub">끝의 Y도 한 박자 → 박자 셋</div>
        </div>
      </div>
    </div>
  </div>
`));

// ---------------- 컷 20: cut-17-return (처음 상자로 복귀 · 전/후 대비 + 빨간 점 3개) ----------------
cutHtml.push(clipWrap('cut-17-return', `
  <div class="bg-photo-wrap"><img class="bg-photo photo-dim" src="${imgUrl('hook-box')}" alt=""></div>
  <div class="scrim-dark-center"></div>
  <div class="center-stage" style="flex-direction:column;gap:28px">
    <div class="return-before-pill" id="c20-before">0:00 멈췄던 순간 · <span style="letter-spacing:0.08em">I-N-S-T-R…</span></div>
    <div class="editorial-card card-wide" id="c20-card">
      <div class="en-hero" style="font-size:164px">in · <span class="hl-yel-pad">STRUC</span> · tions</div>
      <div class="dots-row-big" style="margin-top:34px">
        ${beatDotsHtml('c20', 3, 'red')}
        <div class="clap-tag" style="opacity:1;color:#E8452C">이제 박자로만 세 번!</div>
      </div>
    </div>
  </div>
`));

// ---------------- 컷 21: cut-18-refrigerator (순수 종이 담백한 정직한 예외 · 12글자 5박자) ----------------
cutHtml.push(clipWrap('cut-18-refrigerator', `
  <div class="paper-bg"><div class="paper-grain"></div></div>
  <div class="poster-stage">
    <div class="card-kicker" style="font-size:40px;color:#544F46;margin-bottom:14px">긴 단어라고 다 박자가 적은 건 아니에요</div>
    <div class="en-hero" style="font-size:168px;color:#151515">REFRIGERATOR</div>
    <div class="refrig-syll" id="c21-syll">re · <span class="hl-yel-pad">FRIG</span> · er · a · tor</div>
    <div class="idea-meta-row" style="margin-top:30px">
      <div class="chip-dark">글자 12개</div>
      ${beatDotsHtml('c21', 5, 'red')}
      <div class="chip-red">박자 5개</div>
    </div>
  </div>
`));

// ---------------- 컷 22: cut-19-one-page (한 장 정리 · 4초 무음 캡처 타임 + 댓글 질문) ----------------
cutHtml.push(clipWrap('cut-19-one-page', `
  <div class="paper-bg-deep"><div class="paper-grain"></div></div>
  <div class="capture-pill" id="c22-cap">멈춰서 캡처해 두세요</div>
  <div class="center-stage">
    <div class="editorial-card card-summary" id="c22-card" data-hold="true">
      <div class="sum-title">긴 영어 단어, 박자로 읽는 세 걸음</div>
      <div class="sum-list">
        <div class="sum-row" id="c22-r1"><span class="sum-num">①</span><span><span class="hl-red-text">모음 덩어리</span>에 동그라미 (붙은 모음 하나 · 끝 e 제외)</span></div>
        <div class="sum-row" id="c22-r2"><span class="sum-num">②</span><span><span class="hl-yel">힘주는 박자</span> 하나만 세게 (끝 -션은 바로 앞)</span></div>
        <div class="sum-row" id="c22-r3"><span class="sum-num">③</span><span>어색하면 <span class="hl-blue-text">붙은 모음 따로</span> 한 번 더</span></div>
      </div>
    </div>
  </div>
`));

// ---------------- 컷 23: cut-20-end (엔드 화면 10초 · 중앙 비움 + 좌우 끝화면 자리) ----------------
cutHtml.push(clipWrap('cut-20-end', `
  <div class="paper-bg"><div class="paper-grain"></div></div>
  <div class="end-slot end-slot-left" data-hold="true"></div>
  <div class="end-slot end-slot-right" data-hold="true"></div>
  <div class="end-footer" id="c23-foot" data-hold="true">집에 있는 영어 라벨 하나, 동그라미부터 쳐 보세요</div>
`));

// 자막 DOM: 각 자막을 HyperFrames 네이티브 .clip(track 2)으로 배치해 겹침·가림 0건 + Studio 타임라인 가시성 확보
const captionsHtml = tl.captions
  .map((c, i) => {
    const next = tl.captions[i + 1];
    let end = c.end;
    if (i === tl.captions.length - 1) end = Math.max(end, c.start + 2.45);
    if (next && end > next.start - 0.04) end = Math.max(c.start + 0.35, next.start - 0.04);
    const dur = +(end - c.start).toFixed(3);
    return `<div class="clip cap-clip" id="cap-${i}" data-start="${c.start}" data-duration="${dur}" data-track-index="2"><div class="cap-item">${esc(c.text)}</div></div>`;
  })
  .join('\n  ');

// ---------------- 최종 HTML 문서 조립 ----------------
const html = `<!doctype html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=1920, height=1080">
<title>EP38 — 긴 영어 단어, 여태 한 글자씩 읽으셨나요?</title>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
<style>
@font-face { font-family: 'Barlow Condensed'; src: url('assets/fonts/BarlowCondensed-ExtraBold.ttf') format('truetype'); font-weight: 800; font-display: block; }
@font-face { font-family: 'Barlow Condensed'; src: url('assets/fonts/BarlowCondensed-Bold.ttf') format('truetype'); font-weight: 700; font-display: block; }
@font-face { font-family: 'Gothic A1'; src: url('assets/fonts/GothicA1-Black.ttf') format('truetype'); font-weight: 900; font-display: block; }
@font-face { font-family: 'IBM Plex Sans KR'; src: url('assets/fonts/IBMPlexSansKR-Bold.ttf') format('truetype'); font-weight: 700; font-display: block; }
@font-face { font-family: 'IBM Plex Sans KR'; src: url('assets/fonts/IBMPlexSansKR-Medium.ttf') format('truetype'); font-weight: 500; font-display: block; }
@font-face { font-family: 'Caveat'; src: url('assets/fonts/Caveat-VF.ttf') format('truetype'); font-weight: 700; font-display: block; }

:root {
  --paper: #F4EFE6;
  --paper-deep: #EAE2D4;
  --card: #FFFDF9;
  --ink: #151515;
  --ink-soft: #544F46;
  --red: #E8452C;
  --yellow: #FFD43B;
  --blue: #2F6FDB;
  --green: #237A4B;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body {
  width: 100%; height: 100%; overflow: hidden;
  background: var(--paper); color: var(--ink);
  font-family: 'IBM Plex Sans KR', sans-serif;
  font-variant-ligatures: none; word-break: keep-all;
  -webkit-font-smoothing: antialiased;
}
#root { position: relative; width: 100%; height: 100%; overflow: hidden; background: var(--paper); }
.scene, .scene-inner { position: absolute; inset: 0; overflow: hidden; }
.bg-photo-wrap { position: absolute; inset: 0; overflow: hidden; z-index: 1; }
.bg-photo { width: 100%; height: 100%; object-fit: cover; display: block; }
.photo-dim { filter: brightness(0.68) saturate(0.95); }
.photo-blur { filter: blur(11px) brightness(0.90); }
.photo-blur-lite { filter: blur(6px) brightness(0.92); }

.paper-bg { position: absolute; inset: 0; background: var(--paper); z-index: 1; }
.paper-bg-deep { position: absolute; inset: 0; background: var(--paper-deep); z-index: 1; }
.paper-grain {
  position: absolute; inset: 0; pointer-events: none; opacity: 0.16;
  background-image: radial-gradient(rgba(21,21,21,0.22) 1px, transparent 1px), radial-gradient(rgba(232,69,44,0.08) 1px, transparent 1px);
  background-size: 26px 26px, 42px 42px; background-position: 0 0, 12px 14px;
}
.scrim-soft-vignette { position: absolute; inset: 0; z-index: 2; background: radial-gradient(ellipse at center, rgba(0,0,0,0.06) 35%, rgba(0,0,0,0.48) 100%); }
.scrim-dark-center { position: absolute; inset: 0; z-index: 2; background: radial-gradient(ellipse at center, rgba(16,15,13,0.48) 0%, rgba(16,15,13,0.74) 100%); }
.scrim-warm-wash { position: absolute; inset: 0; z-index: 2; background: rgba(244,239,230,0.52); }

.en-hero { font-family: 'Barlow Condensed', sans-serif; font-weight: 800; letter-spacing: 0.02em; text-transform: uppercase; white-space: nowrap; line-height: 1.24; padding: 6px 10px; }
.hl-yel { background: var(--yellow); padding: 2px 14px; border-radius: 8px; }
.hl-yel-pad { background: var(--yellow); padding: 0 18px; border-radius: 10px; }
.hl-blue { color: var(--blue); }
.hl-red-text { color: var(--red); }
.hl-blue-text { color: var(--blue); }

.center-stage {
  position: relative; z-index: 5; width: 100%; height: 100%;
  display: flex; align-items: center; justify-content: center;
  padding: 96px 80px 180px 80px;
}
.poster-stage {
  position: relative; z-index: 5; width: 100%; height: 100%;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: 90px 80px 175px 80px;
}

/* 걸음 배지 */
.step-pill {
  position: absolute; left: 64px; top: 50px; z-index: 12;
  font-size: 40px; font-weight: 700; padding: 10px 30px; border-radius: 999px;
  border: 4px solid var(--ink); background: var(--paper); color: var(--ink); white-space: nowrap;
}
.step-pill-inline {
  display: inline-block; font-size: 38px; font-weight: 700; padding: 9px 28px;
  border-radius: 999px; border: 4px solid var(--ink); background: var(--paper); color: var(--ink); white-space: nowrap;
}
.step-2 { background: var(--yellow); }
.step-3 { background: var(--red); color: #fff; border-color: var(--red); }
.step-basket { background: var(--ink); color: var(--yellow); border-color: var(--ink); }

.editorial-card {
  background: var(--card); border: 4px solid var(--ink); border-radius: 26px;
  box-shadow: 0 24px 60px rgba(0,0,0,0.34);
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  text-align: center;
}
.card-wide { width: 1320px; padding: 54px 64px; }
.card-xl { width: 1560px; padding: 52px 58px; }
.card-half { width: 760px; height: 660px; padding: 34px 44px; justify-content: flex-start; gap: 10px; }
.card-research { width: 1420px; padding: 58px 72px; align-items: stretch; text-align: left; }
.card-summary { width: 1520px; padding: 58px 72px; align-items: stretch; text-align: left; }
.card-kicker { font-size: 38px; font-weight: 700; color: var(--ink-soft); }
.card-divider { width: 100%; height: 3px; background: rgba(21,21,21,0.12); margin: 28px 0; }

/* 컷 0: 펜 짚기 */
.hook-label-stage {
  position: absolute; left: 260px; top: 340px; z-index: 6;
  width: 1400px; height: 260px; display: flex; flex-direction: column; align-items: center; justify-content: center;
}
.hook-word-bar {
  background: rgba(244,239,230,0.95); border: 5px solid var(--ink); border-radius: 22px;
  padding: 28px 56px; box-shadow: 0 22px 55px rgba(0,0,0,0.32);
  display: inline-flex; gap: 8px;
}
.hw-ch {
  font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 146px; line-height: 1.24;
  padding: 6px 10px; border-radius: 10px; display: inline-block; color: var(--ink);
}
.hw-rest { opacity: 0.24; }
.pen-pointer { position: absolute; left: 204px; top: 242px; width: 56px; height: 56px; z-index: 8; }
.pill-float-top {
  position: absolute; left: 64px; top: 52px; z-index: 8;
  font-size: 40px; font-weight: 700; background: var(--ink); color: var(--yellow);
  padding: 12px 30px; border-radius: 999px;
}

/* 박자 점 */
.beat-dots { display: inline-flex; align-items: center; gap: 28px; }
.b-dot { width: 64px; height: 64px; border-radius: 50%; display: inline-block; }
.b-dot-red { background: var(--red); box-shadow: 0 6px 18px rgba(232,69,44,0.35); }
.b-dot-ink { background: var(--ink); }
.b-dot-red-huge { width: 92px; height: 92px; background: var(--red); box-shadow: 0 10px 28px rgba(232,69,44,0.45); }
.dots-row-big { display: flex; align-items: center; gap: 38px; }
.clap-tag { font-size: 46px; font-weight: 700; color: var(--ink); }

/* 컷 2·3: 좌우 50:50 분할 */
.split-half {
  position: absolute; top: 0; bottom: 0; width: 960px; z-index: 4;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding-bottom: 140px;
}
.split-left-dark { left: 0; background: var(--ink); color: var(--paper); }
.split-right-paper { right: 0; background: var(--paper); color: var(--ink); }
.chip-dark { font-size: 42px; font-weight: 700; background: var(--ink); color: var(--paper); padding: 10px 30px; border-radius: 999px; white-space: nowrap; }
.chip-light { font-size: 42px; font-weight: 700; background: var(--paper); color: var(--ink); padding: 10px 30px; border-radius: 999px; white-space: nowrap; }
.chip-red { font-size: 42px; font-weight: 700; background: var(--red); color: #fff; padding: 10px 30px; border-radius: 999px; white-space: nowrap; }
.quiz-q-row { margin-top: 28px; font-size: 48px; font-weight: 700; color: #F4EFE6; display: flex; align-items: center; gap: 18px; padding: 14px 20px; }
.quiz-q-row.dark-ink { color: var(--ink); }
.mk-q { font-family: 'Caveat', sans-serif; font-size: 96px; color: var(--red); line-height: 1.32; padding: 6px 12px; display: inline-block; }
.mk-q-huge { font-family: 'Caveat', sans-serif; font-size: 118px; color: var(--red); line-height: 1.32; padding: 8px 16px; display: inline-block; }
.split-center-badge {
  position: absolute; left: 890px; top: 410px; width: 140px; height: 140px; z-index: 10;
  display: flex; align-items: center; justify-content: center;
}
.vs-label {
  position: absolute; font-family: 'Caveat', sans-serif; font-size: 86px; font-weight: 700;
  color: var(--yellow); background: var(--ink); border: 4px solid var(--paper);
  width: 126px; height: 126px; border-radius: 50%; display: flex; align-items: center; justify-content: center;
}
.ans-dots-box { margin-top: 40px; display: flex; flex-direction: column; align-items: center; gap: 22px; }
.ans-num-tag { font-size: 46px; font-weight: 700; }

/* 카운트다운 링 */
.cd-wrap { position: relative; width: 132px; height: 132px; display: flex; align-items: center; justify-content: center; }
#c2-cd-wrap { background: #151515; border-radius: 50%; border: 4px solid #F4EFE6; box-shadow: 0 10px 28px rgba(0,0,0,0.35); }
.cd-svg { position: absolute; inset: 0; width: 132px; height: 132px; }
.cd-num { position: absolute; font-family: 'Gothic A1', sans-serif; font-size: 58px; font-weight: 900; line-height: 1.24; padding: 4px 8px; }

/* 컷 4: IDEA & 3칩 자리 교체 */
.idea-meta-row { margin-top: 26px; display: flex; align-items: center; gap: 36px; }
.reorder-wrap { margin-top: 46px; width: 1580px; display: flex; flex-direction: column; align-items: center; gap: 18px; position: relative; }
.reorder-title { position: absolute; top: 0; font-size: 40px; font-weight: 700; color: var(--ink-soft); }
.reorder-slots { margin-top: 64px; position: relative; width: 1560px; height: 92px; }
.r-chip {
  position: absolute; top: 0; width: 496px; height: 84px; border-radius: 18px;
  display: flex; align-items: center; justify-content: center;
  font-size: 38px; font-weight: 700; white-space: nowrap;
}
#c4-chip-str { left: 0; }
#c4-chip-ban { left: 532px; }
#c4-chip-ide { left: 1064px; }
.r-chip-dark { background: var(--ink); color: var(--paper); }
.r-chip-mid { background: #DDD4C4; color: var(--ink); border: 3px solid var(--ink); }
.r-chip-red { background: var(--red); color: #fff; }

/* 컷 5: 모음 배너 */
.vowel-banner {
  background: var(--card); border: 5px solid var(--ink); border-radius: 28px;
  padding: 58px 88px; box-shadow: 0 24px 60px rgba(0,0,0,0.22); text-align: center;
}
.vb-eyebrow { font-size: 42px; font-weight: 700; color: var(--ink-soft); margin-bottom: 24px; }
.vb-letters { display: flex; align-items: baseline; justify-content: center; gap: 38px; padding: 28px 34px; }
.vb-ch { font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 184px; color: var(--ink); line-height: 1.26; padding: 8px 14px; display: inline-block; }
.vb-plus-y { font-family: 'Caveat', sans-serif; font-weight: 700; font-size: 108px; color: var(--red); margin-left: 14px; line-height: 1.32; padding: 8px 14px; display: inline-block; }

/* 좌/우 사진 분할 보드 (컷 6, 16, 17, 18) */
.aside-photo-left { position: absolute; left: 0; top: 0; bottom: 0; width: 690px; overflow: hidden; z-index: 2; }
.aside-board-right {
  position: absolute; left: 690px; right: 0; top: 0; bottom: 0; background: var(--paper); z-index: 4;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: 50px 54px 175px 54px; border-left: 5px solid var(--ink);
}
.aside-photo-right { position: absolute; right: 0; top: 0; bottom: 0; width: 690px; overflow: hidden; z-index: 2; }
.aside-board-left {
  position: absolute; left: 0; right: 690px; top: 0; bottom: 0; background: var(--paper); z-index: 4;
  display: flex; flex-direction: column; align-items: center; justify-content: center;
  padding: 50px 54px 175px 54px; border-right: 5px solid var(--ink);
}
.board-sub-label { font-size: 40px; font-weight: 700; color: var(--ink-soft); margin-top: 24px; margin-bottom: 18px; }
.hand-count-row { display: flex; gap: 70px; margin-top: 12px; padding: 12px 24px; }
.mk-num { font-family: 'Caveat', sans-serif; font-weight: 700; font-size: 92px; color: var(--red); line-height: 1.32; padding: 6px 14px; display: inline-block; }
.board-dots-foot { margin-top: 14px; }

/* 마커 동그라미 / 네모 / 사선 슬롯 */
.marked-word {
  font-family: 'Barlow Condensed', sans-serif; font-weight: 800; line-height: 1.28;
  display: inline-flex; align-items: baseline; color: var(--ink); white-space: nowrap;
  padding: 16px 22px;
}
.marked-word > span { line-height: 1.28; padding: 4px 2px; display: inline-block; }
.mv-slot { position: relative; display: inline-flex; align-items: baseline; justify-content: center; min-width: 0.44em; padding: 4px 8px; line-height: 1.28; }
.mk-ring { position: absolute; left: -16%; right: -16%; top: 2%; bottom: 2%; width: 132%; height: 96%; pointer-events: none; overflow: visible; opacity: 0; }
.mv-wide .mk-ring { left: -10%; right: -10%; width: 120%; }
.mk-box { position: absolute; left: -6%; right: -6%; top: 2%; bottom: 2%; width: 112%; height: 96%; pointer-events: none; overflow: visible; opacity: 0; }
.mk-slash { position: absolute; left: -8%; right: -8%; top: 6%; bottom: 6%; width: 116%; height: 88%; pointer-events: none; opacity: 0; }
.mv-split-pair { position: relative; display: inline-flex; padding: 4px 6px; }

/* 컷 7: 상단 사진 + 하단 보드 */
.top-photo-strip { position: absolute; left: 0; right: 0; top: 0; height: 320px; overflow: hidden; z-index: 2; }
.top-photo-fade { position: absolute; inset: 0; background: linear-gradient(180deg, rgba(244,239,230,0.05) 30%, rgba(244,239,230,1) 100%); }
.bottom-board-full {
  position: absolute; left: 0; right: 0; top: 270px; bottom: 0; background: var(--paper); z-index: 4;
  display: flex; flex-direction: column; align-items: center; justify-content: center; padding-bottom: 160px;
}
.tooth-stage { display: flex; flex-direction: column; align-items: center; gap: 26px; }
.tooth-rules-row { display: flex; gap: 26px; align-items: center; justify-content: center; flex-wrap: wrap; }
.rule-pill {
  font-size: 38px; font-weight: 700; background: #EAE2D4; color: var(--ink);
  border: 3px solid var(--ink); border-radius: 14px; padding: 10px 26px; white-space: nowrap;
}
.rule-blue { background: #E3EEFF; border-color: var(--blue); color: #163E8A; }
.tooth-answer-row { position: relative; height: 140px; width: 860px; display: flex; align-items: center; justify-content: center; }
.tooth-done { position: absolute; display: flex; align-items: center; }

/* 컷 8, 10, 11: 세로 박자 쌓기 */
.stress-poster-stage {
  position: relative; z-index: 5; width: 100%; height: 100%;
  display: flex; align-items: center; justify-content: center; gap: 120px;
  padding: 110px 100px 175px 100px;
}
.stress-split-stage {
  position: relative; z-index: 5; width: 100%; height: 100%;
  display: flex; align-items: center; justify-content: center; gap: 110px;
  padding: 110px 100px 175px 100px;
}
.stack-col { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; }
.stack-row {
  display: inline-flex; align-items: center; gap: 26px; padding: 2px 28px;
  border-radius: 16px; transform-origin: left center;
}
.stack-txt { font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 168px; line-height: 1.22; color: var(--ink); padding: 4px 6px; display: inline-block; }
.stack-compact .stack-txt { font-size: 94px; line-height: 1.24; }
.stack-tag { font-size: 40px; font-weight: 700; background: var(--ink); color: var(--yellow); padding: 8px 22px; border-radius: 999px; white-space: nowrap; }
.stress-side-note { display: flex; flex-direction: column; gap: 18px; }
.sn-big { font-family: 'Gothic A1', sans-serif; font-size: 74px; font-weight: 900; color: var(--ink); }
.sn-sub { font-size: 44px; font-weight: 700; color: var(--ink-soft); }
.stress-right-col { width: 620px; display: flex; flex-direction: column; align-items: center; justify-content: center; position: relative; min-height: 360px; }
.tip-editorial-card {
  position: absolute; width: 620px; background: var(--card); border: 4px solid var(--ink);
  border-radius: 24px; padding: 42px 46px; box-shadow: 0 20px 50px rgba(0,0,0,0.14);
}
.tip-eyebrow { font-size: 36px; font-weight: 700; color: var(--ink-soft); margin-bottom: 18px; }
.tip-body { font-size: 52px; font-weight: 700; line-height: 1.42; color: var(--ink); }

.two-card-stage {
  position: relative; z-index: 5; width: 100%; height: 100%;
  display: flex; align-items: center; justify-content: center; gap: 52px;
  padding: 120px 80px 175px 80px;
}
.vac-swap-slot { position: relative; width: 100%; height: 170px; margin-top: 24px; display: flex; align-items: center; justify-content: center; }
.vac-layer { position: absolute; }
.vac-reveal { font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 118px; line-height: 1.24; display: flex; align-items: center; gap: 12px; }
.vr-hi { background: var(--yellow); padding: 0 18px; border-radius: 10px; }
.vac-done-badge { position: absolute; font-size: 40px; font-weight: 700; line-height: 1.3; background: var(--yellow); color: var(--ink); border: 3px solid var(--ink); padding: 14px 32px; border-radius: 999px; white-space: nowrap; }

/* 컷 12, 13, 14 */
.split-status-row { position: relative; width: 100%; height: 84px; margin-top: 32px; display: flex; align-items: center; justify-content: center; }
.split-pill { position: absolute; font-size: 44px; font-weight: 700; padding: 14px 34px; border-radius: 16px; white-space: nowrap; }
.split-old { background: #EAE2D4; color: var(--ink-soft); border: 3px solid #BFB6A6; }
.split-new { background: var(--card); color: var(--ink); border: 4px solid var(--ink); }

.idea-cmp-row { display: flex; align-items: center; gap: 38px; margin: 12px 0; }
.idea-wrong { opacity: 0.48; }
.mk-x { font-family: 'Caveat', sans-serif; font-size: 136px; font-weight: 700; color: var(--red); line-height: 1.32; padding: 8px 14px; display: inline-block; }
.mk-ok { font-family: 'Caveat', sans-serif; font-size: 142px; font-weight: 700; color: var(--green); line-height: 1.32; padding: 8px 14px; display: inline-block; }

.res-head { font-size: 56px; font-weight: 700; color: var(--ink); }
.en-stat { font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 118px; color: var(--red); margin: 0 8px; }
.res-sub { font-size: 42px; font-weight: 700; color: var(--ink-soft); margin-top: 24px; }
.res-bar-outer {
  position: relative; width: 100%; height: 76px; margin-top: 24px;
  border: 5px solid var(--ink); border-radius: 16px; background: #EDE6D8; overflow: hidden;
}
.res-bar-fill { width: 47%; height: 100%; background: var(--yellow); transform-origin: left center; }
.res-bar-midline { position: absolute; left: 50%; top: 0; bottom: 0; width: 4px; background: rgba(21,21,21,0.35); }
.res-foot-row { margin-top: 28px; display: flex; align-items: center; justify-content: space-between; gap: 24px; }
.res-foot-strong { font-size: 48px; font-weight: 700; color: var(--ink); }
.res-mini-tip { font-size: 38px; font-weight: 700; background: var(--red); color: #fff; padding: 12px 26px; border-radius: 14px; }
.src-note { position: absolute; right: 64px; bottom: 164px; z-index: 6; font-size: 34px; font-weight: 500; color: var(--ink-soft); }

/* 컷 15~19: 장바구니 */
.grid-2x2 { position: absolute; inset: 0; display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: 1fr 1fr; z-index: 2; }
.g2-cell { position: relative; overflow: hidden; border: 3px solid var(--ink); }
.g2-tag {
  position: absolute; z-index: 4;
  font-size: 38px; font-weight: 700; background: rgba(21,21,21,0.92); color: #FFFFFF;
  padding: 10px 26px; border-radius: 14px; border: 2px solid rgba(255,255,255,0.22);
}
.g2-tl { left: 32px; top: 30px; }
.g2-tr { right: 32px; top: 30px; }
.g2-bl { left: 32px; bottom: 184px; }
.g2-br { right: 32px; bottom: 184px; }
.basket-center-pill {
  position: absolute; left: 320px; top: 430px; width: 1280px; z-index: 8; text-align: center;
  font-family: 'Gothic A1', sans-serif; font-size: 54px; font-weight: 900; line-height: 1.3; white-space: nowrap;
  background: var(--yellow); color: var(--ink); border: 5px solid var(--ink);
  border-radius: 999px; padding: 24px 44px; box-shadow: 0 22px 55px rgba(0,0,0,0.42);
}
.basket-mid-area { position: relative; width: 100%; height: 210px; margin-top: 26px; display: flex; align-items: center; justify-content: center; }
.basket-ans { position: absolute; display: flex; flex-direction: column; align-items: center; gap: 14px; }
.ba-syll { font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 112px; color: var(--ink); letter-spacing: 0.02em; }
.ba-sub { font-size: 40px; font-weight: 700; color: var(--ink-soft); }
.ba-compare { font-size: 36px; font-weight: 700; background: #EAE2D4; color: var(--ink); padding: 10px 24px; border-radius: 12px; }

/* 따라 읽기 바 */
.rep-wrap {
  margin-top: 14px; width: 780px; background: #E4F4EA; border: 3px solid var(--green);
  border-radius: 18px; padding: 18px 28px; display: flex; flex-direction: column; align-items: center; gap: 12px;
}
.rep-label { font-size: 36px; font-weight: 700; color: var(--green); }
.rep-dots { display: flex; gap: 22px; }
.rep-dot { width: 28px; height: 28px; border-radius: 50%; background: var(--green); }
.rep-track { width: 100%; height: 14px; background: rgba(35,122,75,0.18); border-radius: 999px; overflow: hidden; }
.rep-bar { width: 100%; height: 100%; background: var(--green); transform-origin: left center; }

/* 컷 20, 21, 22, 23 */
.return-before-pill {
  font-size: 40px; font-weight: 700; background: rgba(21,21,21,0.82); color: rgba(244,239,230,0.78);
  padding: 14px 36px; border-radius: 999px; border: 2px solid rgba(244,239,230,0.28);
}
.refrig-syll { font-family: 'Barlow Condensed', sans-serif; font-weight: 800; font-size: 98px; color: var(--ink); margin-top: 16px; }
.capture-pill {
  position: absolute; right: 64px; top: 52px; z-index: 8;
  font-size: 38px; font-weight: 700; background: var(--ink); color: var(--yellow);
  padding: 12px 28px; border-radius: 999px;
}
.sum-title { font-family: 'Gothic A1', sans-serif; font-size: 56px; font-weight: 900; color: var(--ink); margin-bottom: 34px; }
.sum-list { display: flex; flex-direction: column; gap: 22px; }
.sum-row { display: flex; align-items: center; gap: 24px; font-size: 46px; font-weight: 700; color: var(--ink); line-height: 1.45; padding: 6px 4px; }
.sum-num { font-size: 48px; line-height: 1.4; color: var(--red); padding: 2px 6px; flex-shrink: 0; }

.end-slot { position: absolute; top: 150px; width: 640px; height: 360px; border: 4px dashed #BDB3A2; border-radius: 22px; z-index: 4; }
.end-slot-left { left: 96px; }
.end-slot-right { right: 96px; }
.end-footer {
  position: absolute; left: 100px; right: 100px; bottom: 130px; z-index: 5; text-align: center;
  font-size: 52px; font-weight: 700; color: var(--ink);
}

/* 하단 자막 레이어 (HyperFrames 네이티브 .clip, 겹침 0, 56px 3060 고대비) */
.cap-clip {
  position: absolute; left: 0; right: 0; bottom: 40px; z-index: 40;
  display: flex; align-items: center; justify-content: center; pointer-events: none;
  height: 108px;
}
.cap-item {
  max-width: 1720px; padding: 18px 46px;
  background: rgba(21,21,21,0.92); color: #FFFFFF; border-radius: 22px;
  font-family: 'IBM Plex Sans KR', sans-serif; font-weight: 700; font-size: 54px;
  line-height: 1.3; text-align: center; box-shadow: 0 12px 30px rgba(0,0,0,0.35);
}
</style>
</head>
<body>
<div id="root" data-composition-id="ep38-long-words-beats" data-width="1920" data-height="1080" data-fps="30" data-duration="${totalDur}">
  <audio id="voice-master" data-audio-group="voiceover" src="assets/audio/voice-master.wav" data-start="0" data-duration="${totalDur}"></audio>
  <audio id="sfx-master" data-audio-group="sfx" src="assets/audio/sfx-master.wav" data-start="0" data-duration="${totalDur}"></audio>
  <audio id="bgm" data-audio-group="music" src="assets/bgm/ep38-bgm-loop.mp3" data-start="0" data-duration="${totalDur}" data-volume="0.06"></audio>
  ${cutHtml.join('\n')}
  ${captionsHtml}
</div>
<script>
const C = ${JSON.stringify(cutsById)};
const tl = gsap.timeline({ paused: true });

// 헬퍼: SVG 경로 그리기 (opacity:0 -> 1 + strokeDashoffset 100 -> 0)
function drawSvg(sel, at, dur = 0.38) {
  tl.fromTo(sel, { opacity: 0 }, { opacity: 1, duration: 0.04 }, at);
  tl.fromTo(sel + ' .mk-path', { strokeDashoffset: 100 }, { strokeDashoffset: 0, duration: dur, ease: 'power2.out' }, at);
}

// 헬퍼: 긴 설명 컷 미세 활력 (3초 이상 완전 정지 방지)
['cut-01-three-claps', 'cut-03-quiz-answer', 'cut-04-idea', 'cut-05-vowels', 'cut-07-toothpaste', 'cut-09-instructions-count', 'cut-10-instructions-stress', 'cut-11-conditioner', 'cut-12-ingredients', 'cut-13-idea-again', 'cut-15b-supplement', 'cut-17-return', 'cut-18-refrigerator'].forEach((cid) => {
  const c = C[cid];
  if (!c) return;
  tl.fromTo('#scene-' + cid + ' .scene-inner', { scale: 1.0 }, { scale: 1.012, duration: c.duration, ease: 'none' }, c.start);
});

// 헬퍼: 카운트다운 링 (sec초)
function animateCountdown(prefix, start, dur, sec = 3) {
  const nums = sec === 2 ? [2, 1] : [3, 2, 1];
  tl.set('#' + prefix + '-wrap', { opacity: 0 }, 0);
  tl.set('#' + prefix + '-ring', { strokeDashoffset: 0 }, 0);
  nums.forEach((n) => tl.set('#' + prefix + '-n' + n, { opacity: 0 }, 0));

  tl.fromTo('#' + prefix + '-wrap', { opacity: 0, scale: 0.88 }, { opacity: 1, scale: 1, duration: 0.18, ease: 'power2.out' }, start);
  tl.fromTo('#' + prefix + '-ring', { strokeDashoffset: 0 }, { strokeDashoffset: 100, duration: dur, ease: 'none' }, start);
  const step = dur / nums.length;
  nums.forEach((n, i) => {
    const t0 = start + i * step;
    const t1 = start + (i + 1) * step - 0.08;
    tl.fromTo('#' + prefix + '-n' + n, { opacity: 0, scale: 1.25 }, { opacity: 1, scale: 1, duration: 0.14, ease: 'power2.out' }, t0);
    tl.fromTo('#' + prefix + '-n' + n, { opacity: 1, scale: 1 }, { opacity: 0, scale: 0.85, duration: 0.10 }, t1);
  });
  tl.fromTo('#' + prefix + '-wrap', { opacity: 1, scale: 1 }, { opacity: 0, scale: 0.85, duration: 0.15 }, start + dur - 0.05);
}

// 헬퍼: 박자 점 순차 점등
function pulseDots(prefix, count, start, dur) {
  for (let i = 1; i <= count; i++) tl.set('#' + prefix + '-d' + i, { opacity: 0.16, scale: 0.72 }, 0);
  for (let i = 1; i <= count; i++) {
    const at = start + (dur * (i - 1 + 0.15)) / count;
    tl.fromTo('#' + prefix + '-d' + i, { opacity: 0.16, scale: 0.72 }, { opacity: 1, scale: 1.18, duration: 0.14, ease: 'back.out(2)' }, at);
    tl.fromTo('#' + prefix + '-d' + i, { scale: 1.18 }, { scale: 1, duration: 0.18, ease: 'power2.out' }, at + 0.14);
  }
}

// 헬퍼: 따라 읽기 2초 위젯
function animateRepeat(prefix, start, dur) {
  tl.set('#' + prefix + '-rep', { opacity: 0, y: 16 }, 0);
  tl.set('#' + prefix + '-rbar', { scaleX: 0 }, 0);
  tl.set(['#' + prefix + '-rd1', '#' + prefix + '-rd2'], { opacity: 0.25, scale: 0.8 }, 0);
  tl.fromTo('#' + prefix + '-rep', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.22, ease: 'power2.out' }, start);
  tl.fromTo('#' + prefix + '-rbar', { scaleX: 0 }, { scaleX: 1, duration: dur, ease: 'none' }, start);
  tl.fromTo('#' + prefix + '-rd1', { opacity: 0.25, scale: 0.8 }, { opacity: 1, scale: 1.2, duration: 0.18 }, start + 0.15);
  tl.fromTo('#' + prefix + '-rd2', { opacity: 0.25, scale: 0.8 }, { opacity: 1, scale: 1.2, duration: 0.18 }, start + dur * 0.52);
}

// ---------- 컷 0: cut-00-hook ----------
{
  const c = C['cut-00-hook'];
  tl.fromTo('#c0-photo', { scale: 1.0 }, { scale: 1.05, duration: c.duration, ease: 'none' }, c.start);
  const taps = [0.22, 0.56, 0.90, 1.24, 1.58];
  const xs = [0, 74, 152, 228, 304];
  tl.set('#c0-pen', { x: 0, y: 0 }, c.start);
  taps.forEach((pt, idx) => {
    tl.fromTo('#c0-pen', { x: idx === 0 ? 0 : xs[idx - 1], y: 0 }, { x: xs[idx], y: -12, duration: 0.16, ease: 'power2.out' }, c.start + pt - 0.12);
    tl.fromTo('#c0-pen', { y: -12 }, { y: 0, duration: 0.12, ease: 'power2.in' }, c.start + pt + 0.04);
    tl.fromTo('#c0-ch-' + idx, { backgroundColor: 'rgba(255,212,59,0)' }, { backgroundColor: '#FFD43B', duration: 0.14 }, c.start + pt);
  });
  // 5번째 글자에서 멈춘 뒤 미세 떨림으로 막힘 표현
  tl.fromTo('#c0-badge', { opacity: 0, y: -16 }, { opacity: 1, y: 0, duration: 0.30, ease: 'power2.out' }, c.cues.twelveAt || c.start + 6);
}

// ---------- 컷 1: cut-01-three-claps ----------
{
  const c = C['cut-01-three-claps'];
  tl.fromTo('#c1-card', { opacity: 0, y: 36, scale: 0.96 }, { opacity: 1, y: 0, scale: 1, duration: 0.42, ease: 'power3.out' }, c.start + 0.05);
  pulseDots('c1', 3, c.cues.en1.start, c.cues.en1.dur);
  tl.fromTo('#c1-tag', { opacity: 0, x: -16 }, { opacity: 1, x: 0, duration: 0.35, ease: 'power2.out' }, c.cues.en1.end + 0.05);
}

// ---------- 컷 2: cut-02-quiz ----------
{
  const c = C['cut-02-quiz'];
  tl.fromTo('#c2-left', { x: -80, opacity: 0 }, { x: 0, opacity: 1, duration: 0.36, ease: 'power3.out' }, c.start);
  tl.fromTo('#c2-right', { x: 80, opacity: 0 }, { x: 0, opacity: 1, duration: 0.36, ease: 'power3.out' }, c.start);
  tl.fromTo('#c2-vs', { opacity: 1, scale: 1 }, { opacity: 0, scale: 0.7, duration: 0.18 }, c.cues.quizWait.start - 0.05);
  animateCountdown('c2-cd', c.cues.quizWait.start, c.cues.quizWait.dur, 3);
}

// ---------- 컷 3: cut-03-quiz-answer ----------
{
  const c = C['cut-03-quiz-answer'];
  tl.set(['#c3-b-tag', '#c3-s-tag', '#c3-s1'], { opacity: 0 }, c.start);
  pulseDots('c3-b', 3, c.cues.enBanana.start, c.cues.enBanana.dur);
  tl.fromTo('#c3-b-tag', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.25 }, c.cues.enBanana.end);
  tl.fromTo('#c3-s1', { opacity: 0, y: -40, scale: 1.5 }, { opacity: 1, y: 0, scale: 1, duration: 0.24, ease: 'bounce.out' }, c.cues.enStrengths.start + 0.06);
  tl.fromTo('#c3-s-tag', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.28 }, c.cues.enStrengths.end);
}

// ---------- 컷 4: cut-04-idea ----------
{
  const c = C['cut-04-idea'];
  tl.fromTo('#c4-word', { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.34, ease: 'power3.out' }, c.start + 0.05);
  pulseDots('c4', 3, c.cues.enIdea.start, c.cues.enIdea.dur);
  tl.fromTo('#c4-q', { opacity: 0, scale: 0.4, rotation: -18 }, { opacity: 1, scale: 1, rotation: 0, duration: 0.34, ease: 'back.out(2)' }, c.cues.enIdea.end);
  tl.set('#c4-r-title-2', { opacity: 0 }, c.start);
  tl.fromTo('#c4-reorder', { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.38 }, c.cues.k04b.start + 1.2);
  const sw = c.cues.swapToBeats || (c.cues.k04b.start + 5.0);
  tl.fromTo('#c4-r-title-1', { opacity: 1 }, { opacity: 0, duration: 0.2 }, sw);
  tl.fromTo('#c4-r-title-2', { opacity: 0 }, { opacity: 1, duration: 0.25 }, sw + 0.12);
  // STRENGTHS(0) <-> IDEA(1064) 자리 교체
  tl.fromTo('#c4-chip-str', { x: 0 }, { x: 1064, duration: 0.65, ease: 'power3.inOut' }, sw);
  tl.fromTo('#c4-chip-ide', { x: 0 }, { x: -1064, duration: 0.65, ease: 'power3.inOut' }, sw);
}

// ---------- 컷 5: cut-05-vowels ----------
{
  const c = C['cut-05-vowels'];
  tl.fromTo('#c5-step', { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.35, ease: 'power2.out' }, c.start + 0.05);
  tl.fromTo('#c5-banner', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.40, ease: 'power3.out' }, c.start + 0.20);
  const base = c.cues.aeiouAt || (c.start + 4.0);
  for (let i = 0; i < 5; i++) {
    tl.fromTo('#c5-v' + i, { color: '#151515', scale: 1 }, { color: '#E8452C', scale: 1.15, duration: 0.22, ease: 'power2.out' }, base + i * 0.24);
    tl.fromTo('#c5-v' + i, { scale: 1.15 }, { scale: 1, duration: 0.22 }, base + i * 0.24 + 0.24);
  }
  tl.fromTo('#c5-y', { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.36, ease: 'back.out(1.8)' }, c.cues.plusYAt || base + 2.5);
}

// ---------- 컷 6: cut-06-strawberry ----------
{
  const c = C['cut-06-strawberry'];
  drawSvg('#c6-m1', c.cues.circle1, 0.36);
  drawSvg('#c6-m2', c.cues.circle2, 0.36);
  drawSvg('#c6-m3', c.cues.circle3, 0.36);
  tl.fromTo('#c6-n1', { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.24 }, c.cues.circle1 + 0.08);
  tl.fromTo('#c6-n2', { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.24 }, c.cues.circle2 + 0.08);
  tl.fromTo('#c6-n3', { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.24 }, c.cues.circle3 + 0.08);
  pulseDots('c6', 3, c.cues.enStraw.start, c.cues.enStraw.dur);
}

// ---------- 컷 7: cut-07-toothpaste ----------
{
  const c = C['cut-07-toothpaste'];
  drawSvg('#c7-m1', c.cues.ooAt, 0.42);
  tl.fromTo('#c7-r1', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.28 }, c.cues.ooAt);
  drawSvg('#c7-m2', c.cues.aAt, 0.38);
  drawSvg('#c7-slash', c.cues.muteEAt + 0.35, 0.32);
  tl.fromTo('#c7-e-slot', { opacity: 1 }, { opacity: 0.32, duration: 0.32 }, c.cues.muteEAt + 0.35);
  tl.fromTo('#c7-r2', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.28 }, c.cues.muteEAt + 0.2);
  tl.set('#c7-done', { opacity: 0 }, c.start);
  animateCountdown('c7-cd', c.cues.toothWait.start, c.cues.toothWait.dur, 2);
  tl.fromTo('#c7-done', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.28 }, c.cues.k07b.start);
  pulseDots('c7', 2, c.cues.enTooth.start, c.cues.enTooth.dur);
}

// ---------- 컷 8: cut-08-stress ----------
{
  const c = C['cut-08-stress'];
  tl.fromTo(['#c8-r0', '#c8-r1', '#c8-r2'], { opacity: 0, x: -40 }, { opacity: 1, x: 0, stagger: 0.14, duration: 0.36, ease: 'power3.out' }, c.start + 0.12);
  tl.set('#c8-tag0', { opacity: 0 }, c.start);
  const hits = [c.cues.enStrawSlow.start, c.cues.enStrawNorm.start];
  hits.forEach((at, i) => {
    tl.fromTo('#c8-r0', { scale: 1, backgroundColor: 'rgba(255,212,59,0)' }, { scale: 1.18, backgroundColor: '#FFD43B', duration: 0.22, ease: 'back.out(1.7)' }, at);
    tl.fromTo(['#c8-r1', '#c8-r2'], { opacity: 1 }, { opacity: 0.45, duration: 0.22 }, at);
    if (i === 0) {
      tl.fromTo('#c8-tag0', { opacity: 0, x: -12 }, { opacity: 1, x: 0, duration: 0.22 }, at + 0.05);
      tl.fromTo('#c8-r0', { scale: 1.18 }, { scale: 1.06, duration: 0.28 }, at + 0.72);
    }
  });
}

// ---------- 컷 9: cut-09-instructions-count ----------
{
  const c = C['cut-09-instructions-count'];
  tl.fromTo('#c9-card', { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: 0.38, ease: 'power3.out' }, c.start + 0.05);
  tl.fromTo('#c9-end-s', { opacity: 1 }, { opacity: 0.28, duration: 0.3 }, c.cues.endSAt);
  drawSvg('#c9-box', c.cues.boxAt, 0.42);
  tl.fromTo('#c9-tion-tag', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.3 }, c.cues.tionAt);
  drawSvg('#c9-m1', c.cues.boxAt + 0.65, 0.34);
  drawSvg('#c9-m2', c.cues.boxAt + 1.05, 0.34);
  tl.fromTo('#c9-sum-tag', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.3 }, c.cues.dotsAt);
  pulseDots('c9', 3, c.cues.dotsAt, 0.85);
}

// ---------- 컷 10: cut-10-instructions-stress ----------
{
  const c = C['cut-10-instructions-stress'];
  tl.fromTo(['#c10-r0', '#c10-r1', '#c10-r2'], { opacity: 0, y: 24 }, { opacity: 1, y: 0, stagger: 0.12, duration: 0.35, ease: 'power3.out' }, c.start + 0.08);
  tl.set(['#c10-tag1', '#c10-tip'], { opacity: 0 }, c.start);
  animateCountdown('c10-cd', c.cues.stressWait.start, c.cues.stressWait.dur, 3);
  const hit = c.cues.enInst.start + c.cues.enInst.dur * 0.24;
  tl.fromTo('#c10-r1', { scale: 1, backgroundColor: 'rgba(255,212,59,0)' }, { scale: 1.18, backgroundColor: '#FFD43B', duration: 0.24, ease: 'back.out(1.8)' }, hit);
  tl.fromTo(['#c10-r0', '#c10-r2'], { opacity: 1 }, { opacity: 0.46, duration: 0.22 }, hit);
  tl.fromTo('#c10-tag1', { opacity: 0, x: -12 }, { opacity: 1, x: 0, duration: 0.24 }, hit + 0.05);
  tl.fromTo('#c10-tip', { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: 0.40, ease: 'power3.out' }, c.cues.tipCardAt || c.cues.k10b.start + 2.5);
}

// ---------- 컷 11: cut-11-conditioner ----------
{
  const c = C['cut-11-conditioner'];
  tl.set(['#c11-tag', '#c11-right', '#c11-vac-ans', '#c11-done'], { opacity: 0 }, c.start);
  tl.fromTo('#c11-left', { opacity: 0, x: -34 }, { opacity: 1, x: 0, duration: 0.36, ease: 'power3.out' }, c.start + 0.05);
  const hit1 = c.cues.enCond.start + c.cues.enCond.dur * 0.22;
  tl.fromTo('#c11-r1', { scale: 1, backgroundColor: 'rgba(255,212,59,0)' }, { scale: 1.15, backgroundColor: '#FFD43B', duration: 0.22, ease: 'back.out(1.7)' }, hit1);
  tl.fromTo('#c11-tag', { opacity: 0, x: -10 }, { opacity: 1, x: 0, duration: 0.22 }, hit1 + 0.05);

  tl.fromTo('#c11-right', { opacity: 0, x: 34 }, { opacity: 1, x: 0, duration: 0.36, ease: 'power3.out' }, c.cues.vacShowAt - 0.15);
  animateCountdown('c11-cd', c.cues.vacWait.start, c.cues.vacWait.dur, 3);
  tl.fromTo('#c11-vac-raw', { opacity: 1 }, { opacity: 0, duration: 0.20 }, c.cues.enVac.start);
  tl.fromTo('#c11-vac-ans', { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.28, ease: 'back.out(1.6)' }, c.cues.enVac.start + 0.04);
  tl.fromTo('#c11-done', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.26 }, c.cues.enVac.start + 0.15);
}

// ---------- 컷 12: cut-12-ingredients (IE 1원 → 쩍 갈라져 2원!) ----------
{
  const c = C['cut-12-ingredients'];
  tl.set(['#c12-old', '#c12-new'], { opacity: 0 }, c.start);
  tl.set(['#c12-mi .mk-path', '#c12-me .mk-path'], { strokeDashoffset: 100 }, c.start);
  drawSvg('#c12-m1', c.cues.threeCirclesAt - 0.5, 0.34);
  drawSvg('#c12-m2', c.cues.threeCirclesAt - 0.15, 0.34);
  drawSvg('#c12-mie', c.cues.threeCirclesAt + 0.20, 0.38);
  tl.fromTo('#c12-old', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.28 }, c.cues.threeCirclesAt + 0.3);
  // 어색할 때 미세 좌우 흔들림
  tl.fromTo('#c12-mie', { x: 0 }, { x: 8, duration: 0.08, yoyo: true, repeat: 3 }, c.cues.awkwardAt);
  // 쩍 갈라짐: 큰 IE 원 사라지고 I, E 두 원 각각 드로잉!
  tl.fromTo('#c12-mie', { opacity: 1, scale: 1 }, { opacity: 0, scale: 1.25, duration: 0.20 }, c.cues.splitAt);
  drawSvg('#c12-mi', c.cues.splitAt + 0.06, 0.32);
  drawSvg('#c12-me', c.cues.splitAt + 0.20, 0.32);
  tl.fromTo('#c12-old', { opacity: 1 }, { opacity: 0, duration: 0.18 }, c.cues.splitAt);
  tl.fromTo('#c12-new', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.32, ease: 'back.out(1.6)' }, c.cues.splitAt + 0.15);
  pulseDots('c12', 4, c.cues.enIngr.start, c.cues.enIngr.dur);
}

// ---------- 컷 13: cut-13-idea-again ----------
{
  const c = C['cut-13-idea-again'];
  tl.fromTo('#c13-wrong', { opacity: 0, y: -20 }, { opacity: 0.48, y: 0, duration: 0.35 }, c.start + 0.08);
  tl.fromTo('#c13-right', { opacity: 0, scale: 0.88 }, { opacity: 1, scale: 1, duration: 0.36, ease: 'back.out(1.6)' }, c.cues.enIdea2.start);
  pulseDots('c13', 3, c.cues.enIdea2.start, c.cues.enIdea2.dur);
}

// ---------- 컷 14: cut-13b-research ----------
{
  const c = C['cut-13b-research'];
  tl.fromTo('#c14-card', { opacity: 0, y: 28 }, { opacity: 1, y: 0, duration: 0.40, ease: 'power3.out' }, c.start + 0.05);
  tl.set('#c14-fill', { scaleX: 0 }, c.start);
  tl.fromTo('#c14-fill', { scaleX: 0 }, { scaleX: 1, duration: 0.95, ease: 'power3.out' }, c.cues.barFillAt);
  tl.fromTo('#c14-half', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.32 }, c.cues.halfAt);
  tl.fromTo('#c14-tip', { opacity: 0, scale: 0.9 }, { opacity: 1, scale: 1, duration: 0.35, ease: 'back.out(1.5)' }, c.cues.recheckAt);
}

// ---------- 컷 15: cut-14-basket ----------
{
  const c = C['cut-14-basket'];
  ['#c15-g1', '#c15-g2', '#c15-g3', '#c15-g4'].forEach((sel, i) => {
    tl.fromTo(sel, { scale: 1.0 }, { scale: 1.08, duration: c.duration, ease: 'none' }, c.start + i * 0.1);
  });
  tl.fromTo('#c15-pill', { opacity: 0, scale: 0.86 }, { opacity: 1, scale: 1, duration: 0.38, ease: 'back.out(1.7)' }, c.start + 0.15);
}

// ---------- 컷 16~18: 장바구니 1~3 공통 빌더 ----------
function wireBasketCut(cutId, prefix, circleCount) {
  const c = C[cutId];
  tl.set('#' + prefix + '-ans', { opacity: 0 }, c.start);
  animateCountdown(prefix + '-cd', c.cues.thinkWait.start, c.cues.thinkWait.dur, 3);
  const rev = c.cues.revealAt;
  for (let i = 1; i <= circleCount; i++) {
    drawSvg('#' + prefix + '-m' + i, rev + (i - 1) * 0.14, 0.30);
  }
  tl.fromTo('#' + prefix + '-ans', { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.32, ease: 'power2.out' }, rev + 0.12);
  if (c.cues.repeatWindow) {
    animateRepeat(prefix, c.cues.repeatWindow.start, c.cues.repeatWindow.dur);
  }
}
wireBasketCut('cut-15-detergent', 'c16', 3);
wireBasketCut('cut-15b-supplement', 'c17', 3);
wireBasketCut('cut-15c-moisturizer', 'c18', 4);
wireBasketCut('cut-16-pharmacy', 'c19', 3);

// ---------- 컷 20: cut-17-return ----------
{
  const c = C['cut-17-return'];
  tl.fromTo('#c20-before', { opacity: 0, y: -14 }, { opacity: 1, y: 0, duration: 0.32 }, c.start + 0.1);
  tl.fromTo('#c20-card', { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.40, ease: 'power3.out' }, c.start + 0.25);
  pulseDots('c20', 3, c.cues.enReturn.start, c.cues.enReturn.dur);
}

// ---------- 컷 21: cut-18-refrigerator ----------
{
  const c = C['cut-18-refrigerator'];
  tl.fromTo('#c21-syll', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.32 }, c.cues.enRefrig.start);
  pulseDots('c21', 5, c.cues.enRefrig.start, c.cues.enRefrig.dur);
}

// ---------- 컷 22: cut-19-one-page ----------
{
  const c = C['cut-19-one-page'];
  tl.fromTo('#c22-cap', { opacity: 0, y: -12 }, { opacity: 1, y: 0, duration: 0.3 }, c.start + 0.15);
  tl.fromTo(['#c22-r1', '#c22-r2', '#c22-r3'], { opacity: 0, x: -24 }, { opacity: 1, x: 0, stagger: 0.18, duration: 0.38, ease: 'power3.out' }, c.start + 0.12);
}

// ---------- 컷 23: cut-20-end ----------
{
  const c = C['cut-20-end'];
  tl.fromTo('#c23-foot', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.65, ease: 'power2.out' }, c.start + 0.3);
}

window.__timelines['ep38-long-words-beats'] = tl;
</script>
</body>
</html>
`;

writeFileSync(join(EP_DIR, 'index.html'), html, 'utf8');
console.log(`EP38 index.html 생성 완료: ${totalDur}s (${tl.totalMmss}), 컷 ${tl.cuts.length}개, 자막 ${tl.captions.length}줄`);
