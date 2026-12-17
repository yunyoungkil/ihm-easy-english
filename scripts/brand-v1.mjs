/**
 * 고유 브랜드 1안(브라운 아날로그 오디오 × 모노클 5K 투명 선화 × 스위스 주황 훅) 공용 부품 및 기준 검사기.
 *
 * 30% 고정 브랜드 문법(팔레트·서체·브라운 하드웨어 SVG·음향·12fps 리듬)을 재사용 가능한 순수 함수로 제공하고,
 * 70% 편별 변주(반복 콘텐츠 방어선)와 문서 정합성을 코드로 검증한다.
 */
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DEFAULT_FONT_DRAWER = join(ROOT_DIR, 'public', 'fonts', 'google');
const SAMPLE_RATE = 48000;

export const BRAND_V1 = Object.freeze({
  id: 'brand-v1',
  name: 'Braun Analog Audio × Monocle 5K Ink × Swiss Orange Hook',
  colors: Object.freeze({
    stone: '#ECECE8',
    cream: '#F4F3EE',
    ink: '#1B1C1E',
    graphite: '#545659',
    orange: '#E65322',
    mustard: '#D6A031',
  }),
  fonts: Object.freeze({
    families: Object.freeze(['Gothic A1', 'IBM Plex Sans KR', 'Outfit', 'Archivo Black']),
    files: Object.freeze([
      'IBMPlexSansKR-Medium.ttf',
      'IBMPlexSansKR-Bold.ttf',
      'GothicA1-Black.ttf',
      'Outfit-VF.ttf',
      'ArchivoBlack-Regular.ttf',
    ]),
  }),
  motion: Object.freeze({
    steppedFps: 12, // allow-literal: 12fps 이산 선화·모션 리듬(고유 브랜드 1안)
    hookMinPx: 34, // allow-literal: 모바일 최소 글자 크기(px) 고정 안전선
    tones: Object.freeze({
      calm: Object.freeze({
        label: '평소',
        ease: 'power3.out',
        defaultDuration: 'medium',
        when: '일반 글자·도해·설명 등장(부드럽게 감속하며 멈춤)',
      }),
      emphasis: Object.freeze({
        label: '강조',
        ease: 'expo.out',
        defaultDuration: 'long',
        when: '첫 훅·정답 공개·장 넘김 같은 드문 순간에만(조금 길고 힘 있게)',
      }),
    }),
    durations: Object.freeze({
      short: 0.12, // allow-literal: 16.1초 맛보기 실측(brand-v1-eu-cities-test 층 전환·플래시·스위치)
      medium: 0.22, // allow-literal: 16.1초 맛보기 실측(brand-v1-eu-cities-test 평소 글자·다이얼·눈금·행 등장)
      long: 0.28, // allow-literal: 16.1초 맛보기 실측(brand-v1-eu-cities-test 선화·첫 훅·정답 공개·장 넘김 강조)
    }),
    sfxPairing: Object.freeze({
      'hook-snap.wav': Object.freeze({
        role: '첫 훅 시작 · 강한 반전/핵심 강조 장 진입',
        tone: 'emphasis',
        duration: 'long',
      }),
      'switch-click.wav': Object.freeze({
        role: '평소 장면·층 전환 · 브라운 다이얼/주파수 절환',
        tone: 'calm',
        stepped: true,
        duration: 'short',
      }),
      'on-air-ping.wav': Object.freeze({
        role: '원어민 음성·정답 공개 0.12초 앞 ON-AIR 신호',
        tone: 'calm',
        leadSec: 0.12, // allow-literal: 16.1초 맛보기 실측 aEnStart - 0.12
      }),
    }),
  }),
  audio: Object.freeze({
    koVoice: 'Gero',
    enVoice: 'Olin',
    targetLufs: -16,
    sfx: Object.freeze(['hook-snap.wav', 'switch-click.wav', 'on-air-ping.wav']),
    bgm: 'braun-bed.wav',
  }),
  variation: Object.freeze({
    fixedRatio: 0.3, // allow-literal: 고유 브랜드 1안 30% 고정 문법 비율(2026-12-17 대표님 확정)
    freeRatio: 0.7, // allow-literal: 편별 자유 창작 70% 비율(2026-12-17 대표님 확정)
    minUniqueVisualsPerEpisode: 1,
  }),
});

/** 브랜드 지정 서체 5개 파일에 대한 @font-face CSS를 만든다. */
export function buildBrandFontFaceCss(fontBaseUrl = 'assets/fonts') {
  const base = String(fontBaseUrl || 'assets/fonts').replace(/\/+$/, '');
  return [
    `@font-face { font-family: 'IBM Plex Sans KR'; src: url('${base}/IBMPlexSansKR-Medium.ttf') format('truetype'); font-weight: 500; font-display: block; }`,
    `@font-face { font-family: 'IBM Plex Sans KR'; src: url('${base}/IBMPlexSansKR-Bold.ttf') format('truetype'); font-weight: 700; font-display: block; }`,
    `@font-face { font-family: 'Gothic A1'; src: url('${base}/GothicA1-Black.ttf') format('truetype'); font-weight: 900; font-display: block; }`,
    `@font-face { font-family: 'Outfit'; src: url('${base}/Outfit-VF.ttf') format('truetype'); font-weight: 100 900; font-display: block; }`,
    `@font-face { font-family: 'Archivo Black'; src: url('${base}/ArchivoBlack-Regular.ttf') format('truetype'); font-weight: 400; font-display: block; }`,
  ].join('\n');
}

/** 브랜드 팔레트 CSS 변수(:root)와 90px 미세 스위스 격자(.swiss-grid-bg) CSS를 만든다. */
export function buildBrandTokenCss() {
  const { stone, cream, ink, graphite, orange, mustard } = BRAND_V1.colors;
  return `:root {
  --stone: ${stone};
  --cream: ${cream};
  --ink: ${ink};
  --graphite: ${graphite};
  --orange: ${orange};
  --mustard: ${mustard};
  --hairline: rgba(27, 28, 30, 0.16);
  --rule: rgba(27, 28, 30, 0.85);
}
.swiss-grid-bg {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
  background-image:
    linear-gradient(to right, rgba(27, 28, 30, 0.065) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(27, 28, 30, 0.065) 1px, transparent 1px);
  background-size: 90px 90px;
}
.swiss-grid-bg.on-orange {
  background-image:
    linear-gradient(to right, rgba(27, 28, 30, 0.15) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(27, 28, 30, 0.15) 1px, transparent 1px);
}`;
}

/** 디터 람스 원형 7링 도트 매트릭스 스피커 SVG를 만든다. */
export function buildBraunSpeakerSvg(prefix, { size = 276, darkMode = false } = {}) {
  const baseSize = 276;
  const cx = baseSize / 2;
  const cy = baseSize / 2;
  const rings = [
    { r: 0, count: 1, dotR: 5.5 },
    { r: 22, count: 6, dotR: 5.2 },
    { r: 44, count: 12, dotR: 5.0 },
    { r: 66, count: 18, dotR: 4.8 },
    { r: 88, count: 24, dotR: 4.6 },
    { r: 110, count: 30, dotR: 4.4 },
    { r: 130, count: 36, dotR: 4.0 },
  ];
  const baseFill = darkMode ? BRAND_V1.colors.ink : BRAND_V1.colors.ink;
  const groups = rings
    .map((ring, idx) => {
      const circles = [];
      for (let i = 0; i < ring.count; i += 1) {
        const angle = (Math.PI * 2 * i) / ring.count - Math.PI / 2;
        const x = (cx + ring.r * Math.cos(angle)).toFixed(1);
        const y = (cy + ring.r * Math.sin(angle)).toFixed(1);
        circles.push(`<circle cx="${x}" cy="${y}" r="${ring.dotR}"/>`);
      }
      return `<g id="${prefix}-ring-${idx}" class="spk-ring spk-ring-${idx}" fill="${baseFill}">${circles.join('')}</g>`;
    })
    .join('\n  ');

  return `<svg class="braun-speaker-svg" width="${size}" height="${size}" viewBox="0 0 ${baseSize} ${baseSize}" aria-hidden="true">
  ${groups}
</svg>`;
}

/** 브라운 수평 아날로그 주파수 눈금자 SVG를 만든다. */
export function buildFrequencyRulerSvg(id, { width = 540, activePct = 0.25 } = {}) {
  const pct = Math.max(0, Math.min(1, Number(activePct) || 0));
  const ticks = [];
  const count = 28;
  for (let i = 0; i <= count; i += 1) {
    const x = ((width / count) * i).toFixed(1);
    const major = i % 7 === 0;
    const h = major ? 20 : 10;
    const y = 24 - h;
    ticks.push(`<line x1="${x}" y1="${y}" x2="${x}" y2="24" stroke="${BRAND_V1.colors.ink}" stroke-width="${major ? 2.4 : 1.3}" stroke-opacity="${major ? 0.72 : 0.34}"/>`);
  }
  const needleX = (width * pct).toFixed(1);
  return `<svg width="${width}" height="28" viewBox="0 0 ${width} 28" aria-hidden="true">
  <line x1="0" y1="24" x2="${width}" y2="24" stroke="${BRAND_V1.colors.ink}" stroke-width="1.5" stroke-opacity="0.35"/>
  ${ticks.join('')}
  <g id="${id}"><rect x="${(Number(needleX) - 3).toFixed(1)}" y="0" width="6" height="26" rx="2" fill="${BRAND_V1.colors.orange}"/></g>
</svg>`;
}

/** 브라운 기계식 로터리 다이얼 SVG를 만든다. */
export function buildDialSvg(id, { size = 68 } = {}) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 68 68" aria-hidden="true">
  <circle cx="34" cy="34" r="30" fill="${BRAND_V1.colors.stone}" stroke="${BRAND_V1.colors.ink}" stroke-width="2.5"/>
  <circle cx="34" cy="34" r="22" fill="${BRAND_V1.colors.cream}" stroke="${BRAND_V1.colors.ink}" stroke-width="1.5" stroke-opacity="0.35"/>
  <g id="${id}" style="transform-origin: 34px 34px;">
    <line x1="34" y1="34" x2="34" y2="10" stroke="${BRAND_V1.colors.orange}" stroke-width="4.5" stroke-linecap="round"/>
    <circle cx="34" cy="34" r="4.5" fill="${BRAND_V1.colors.ink}"/>
  </g>
</svg>`;
}

/** 투명 5K 선화 뒤에 깔리는 모노클 에디토리얼 잉크 배경 레이어 SVG를 만든다. */
export function buildMonocleBackdropSvg(prefix, { width = 952, height = 506 } = {}) {
  const sx = width / 952;
  const sy = height / 506;
  const groundY = Math.round(452 * sy);
  const bx1 = Math.round(620 * sx);
  const bx2 = Math.round(676 * sx);
  const by1 = Math.round(112 * sy);
  const by2 = Math.round(138 * sy);
  const cx = Math.round(150 * sx);
  const cy = Math.round(132 * sy);
  return `<svg class="monocle-bg-layer" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true">
  <line x1="36" y1="${groundY}" x2="${width - 36}" y2="${groundY}" stroke="${BRAND_V1.colors.ink}" stroke-width="1.5" stroke-opacity="0.16" stroke-dasharray="6 8"/>
  <g id="${prefix}-birds" opacity="0.55">
    <path d="M ${bx1} ${by1} Q ${bx1 + 10} ${by1 - 10} ${bx1 + 20} ${by1} Q ${bx1 + 30} ${by1 - 10} ${bx1 + 40} ${by1}" fill="none" stroke="${BRAND_V1.colors.ink}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M ${bx2} ${by2} Q ${bx2 + 8} ${by2 - 8} ${bx2 + 16} ${by2} Q ${bx2 + 24} ${by2 - 8} ${bx2 + 32} ${by2}" fill="none" stroke="${BRAND_V1.colors.ink}" stroke-width="2.0" stroke-linecap="round"/>
  </g>
  <g id="${prefix}-cloud" opacity="0.32">
    <path d="M ${cx} ${cy} H ${cx + 115} M ${cx + 25} ${cy - 14} H ${cx + 92}" fill="none" stroke="${BRAND_V1.colors.ink}" stroke-width="2.0" stroke-linecap="round"/>
  </g>
</svg>`;
}

/** 실제 30fps RMS 음성 진폭과 브라운 7링 스피커·ON-AIR LED를 연동하는 브라우저 인라인 JS를 반환한다. */
export function buildSpeakerPulseScript() {
  return `function wireBraunSpeaker(prefix, sceneStart, envObj) {
  var ringCount = 7;
  for (var r = 0; r < ringCount; r += 1) {
    tl.set('#' + prefix + '-ring-' + r, { fill: '${BRAND_V1.colors.ink}', opacity: 0.30 + (ringCount - r) * 0.08, scale: 1 }, sceneStart);
  }
  tl.set('#' + prefix + '-led', { opacity: 0.25, scale: 0.85 }, sceneStart);

  var rms = envObj && envObj.rms ? envObj.rms : [];
  var step = 1 / 30;
  for (var i = 0; i < rms.length; i += 2) {
    var t = +(envObj.start + i * step).toFixed(3);
    var v = rms[i];
    var activeRings = Math.ceil(v * ringCount);
    tl.set('#' + prefix + '-led', { opacity: v > 0.12 ? 1 : 0.35, scale: v > 0.12 ? 1.18 : 0.9 }, t);
    for (var r2 = 0; r2 < ringCount; r2 += 1) {
      var lit = r2 < activeRings && v > 0.10;
      tl.to(
        '#' + prefix + '-ring-' + r2,
        {
          fill: lit ? '${BRAND_V1.colors.orange}' : '${BRAND_V1.colors.ink}',
          opacity: lit ? 0.96 : 0.26 + (ringCount - r2) * 0.07,
          scale: lit ? +(1 + v * 0.14 * (1 - r2 * 0.09)).toFixed(3) : 1,
          duration: 0.06,
          ease: 'none',
        },
        +(t + r2 * 0.012).toFixed(3)
      );
    }
  }
  var settleAt = +(envObj.start + rms.length * step + 0.08).toFixed(3);
  for (var r3 = 0; r3 < ringCount; r3 += 1) {
    tl.to('#' + prefix + '-ring-' + r3, { fill: '${BRAND_V1.colors.ink}', opacity: 0.30 + (ringCount - r3) * 0.08, scale: 1, duration: ${BRAND_V1.motion.durations.medium}, ease: '${BRAND_V1.motion.tones.calm.ease}' }, settleAt);
  }
  tl.to('#' + prefix + '-led', { opacity: 0.35, scale: 1, duration: ${BRAND_V1.motion.durations.medium} }, settleAt);
}`;
}

/** Nano Banana 3 투명 배경 모노클 5K 선화 지시문(글자·워터마크 금지)을 조립한다. */
export function buildMonoclePrompt({ subject, accentOrange = '', accentMustard = '', extraStyle = '' } = {}) {
  const cleanSubject = String(subject ?? '').trim();
  if (!cleanSubject) throw new Error('subject가 필요합니다');
  const { ink, cream, orange, mustard } = BRAND_V1.colors;
  const accentParts = [];
  if (String(accentOrange).trim()) accentParts.push(`signature Braun terracotta orange (${orange}) on ${String(accentOrange).trim()}`);
  else accentParts.push(`signature Braun terracotta orange (${orange}) on the primary focal accent`);
  if (String(accentMustard).trim()) accentParts.push(`muted warm mustard yellow (${mustard}) on ${String(accentMustard).trim()}`);
  else accentParts.push(`muted warm mustard yellow (${mustard}) on subtle secondary details`);

  const lines = [
    'Editorial spot illustration in the minimalist style of Monocle Magazine travel guides (clean mid-century European pen-and-ink illustration).',
    `Subject: ${cleanSubject}.`,
    'Composition: Centered isolated vignette floating cleanly on a completely transparent background with generous empty margin on all four sides (at least 16% empty transparent border all around).',
    `Style: Crisp, uniform dark charcoal ink pen lines (${ink}) with clean geometry and gentle hand-inked editorial charm; white/warm-cream (${cream}) opaque fills inside the subject shapes so the silhouette reads solid; flat unshaded spot color fills using ONLY two muted accents — ${accentParts.join(' and ')}.${String(extraStyle).trim() ? ` ${String(extraStyle).trim()}` : ''}`,
    'Background: Completely transparent alpha background (isolated die-cut editorial spot illustration), zero drop shadows, zero vignette, zero borders or frames.',
    'Strict prohibitions: NO text, NO letters, NO words, NO numbers, NO signs with writing, NO watermarks, NO photorealism, NO 3D rendering, NO background sky.',
  ];
  return lines.join('\n');
}

/** 공용 서랍(public/fonts/google/)에서 브랜드 폰트 5종을 <projectDir>/assets/fonts/로 복사한다. */
export function syncBrandFonts(projectDir, { drawerDir = DEFAULT_FONT_DRAWER } = {}) {
  if (!projectDir || !String(projectDir).trim()) throw new Error('projectDir가 필요합니다');
  const srcDir = resolve(drawerDir);
  const destDir = join(resolve(projectDir), 'assets', 'fonts');
  const missing = [];
  for (const file of BRAND_V1.fonts.files) {
    const abs = join(srcDir, file);
    if (!existsSync(abs) || statSync(abs).size <= 1024) missing.push(file);
  }
  if (missing.length) {
    throw new Error(`브랜드 폰트 파일이 없습니다(${missing.join(', ')}). 먼저 npm run fonts:setup 을 실행하세요.`);
  }
  mkdirSync(destDir, { recursive: true });
  const files = [];
  for (const file of BRAND_V1.fonts.files) {
    const dest = join(destDir, file);
    copyFileSync(join(srcDir, file), dest);
    files.push(dest);
  }
  return { destDir, files };
}

/** -1..1 정규화 샘플 배열을 16-bit PCM 모노 WAV 버퍼(44바이트 RIFF 헤더 포함)로 인코딩한다. */
export function encodePcm16MonoWav(samples, sampleRate = SAMPLE_RATE) {
  const len = samples?.length || 0;
  let peak = 0;
  for (let i = 0; i < len; i += 1) {
    const a = Math.abs(samples[i]);
    if (a > peak) peak = a;
  }
  const scale = peak > 0.85 ? 0.85 / Math.max(peak, 1e-6) : 1.0;
  const dataSize = len * 2;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0, 4, 'ascii');
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8, 4, 'ascii');
  buf.write('fmt ', 12, 4, 'ascii');
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36, 4, 'ascii');
  buf.writeUInt32LE(dataSize, 40);
  for (let i = 0; i < len; i += 1) {
    const v = Math.max(-32767, Math.min(32767, Math.trunc(samples[i] * scale * 32767)));
    buf.writeInt16LE(v, 44 + i * 2);
  }
  return buf;
}

function createRng(seed) {
  let state = seed >>> 0;
  const next = () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    uniform: (min, max) => min + (max - min) * next(),
  };
}

/** 브라운 촉각 효과음 3종과 라운지 배경음을 결정적 시드로 순수 Node.js에서 생성한다. */
export function generateBrandSfx(assetsDir, { bgmDuration = 18 } = {}) {
  if (!assetsDir || !String(assetsDir).trim()) throw new Error('assetsDir가 필요합니다');
  const root = resolve(assetsDir);
  const sfxDir = join(root, 'sfx');
  const bgmDir = join(root, 'bgm');
  mkdirSync(sfxDir, { recursive: true });
  mkdirSync(bgmDir, { recursive: true });

  // 1. switch-click.wav
  const swRng = createRng(42);
  const swN = Math.floor(SAMPLE_RATE * 0.11);
  const swSamples = new Float64Array(swN);
  for (const [t0, amp, fRes] of [[0.004, 0.72, 1850.0], [0.028, 0.45, 2900.0]]) {
    const i0 = Math.floor(t0 * SAMPLE_RATE);
    const iEnd = Math.min(swN, i0 + Math.floor(0.035 * SAMPLE_RATE));
    for (let i = i0; i < iEnd; i += 1) {
      const dt = (i - i0) / SAMPLE_RATE;
      const env = Math.exp(-dt * 240.0);
      const body = Math.sin(2 * Math.PI * fRes * dt) * 0.55 + Math.sin(2 * Math.PI * 420.0 * dt) * 0.45;
      const noise = swRng.uniform(-1, 1) * Math.exp(-dt * 420.0) * 0.4;
      swSamples[i] += (body + noise) * env * amp;
    }
  }
  const switchClick = join(sfxDir, 'switch-click.wav');
  writeFileSync(switchClick, encodePcm16MonoWav(swSamples, SAMPLE_RATE));

  // 2. hook-snap.wav
  const hookRng = createRng(101);
  const hookN = Math.floor(SAMPLE_RATE * 0.16);
  const hookSamples = new Float64Array(hookN);
  for (let i = 0; i < hookN; i += 1) {
    const dt = i / SAMPLE_RATE;
    const thud = Math.sin(2 * Math.PI * (155.0 - 70.0 * Math.min(dt / 0.08, 1.0)) * dt) * Math.exp(-dt * 42.0) * 0.65;
    const click = (hookRng.uniform(-1, 1) * 0.45 + Math.sin(2 * Math.PI * 2400.0 * dt) * 0.55) * Math.exp(-dt * 280.0) * 0.5;
    hookSamples[i] = thud + click;
  }
  const hookSnap = join(sfxDir, 'hook-snap.wav');
  writeFileSync(hookSnap, encodePcm16MonoWav(hookSamples, SAMPLE_RATE));

  // 3. on-air-ping.wav
  const pingN = Math.floor(SAMPLE_RATE * 0.15);
  const pingSamples = new Float64Array(pingN);
  for (let i = 0; i < pingN; i += 1) {
    const dt = i / SAMPLE_RATE;
    const attack = Math.min(1.0, dt / 0.006);
    const decay = Math.exp(-dt * 28.0);
    const tone = 0.65 * Math.sin(2 * Math.PI * 880.0 * dt) + 0.25 * Math.sin(2 * Math.PI * 1320.0 * dt);
    pingSamples[i] = tone * attack * decay * 0.38;
  }
  const onAirPing = join(sfxDir, 'on-air-ping.wav');
  writeFileSync(onAirPing, encodePcm16MonoWav(pingSamples, SAMPLE_RATE));

  // 4. braun-bed.wav
  const dur = Math.max(0.5, Number(bgmDuration) || 18);
  const bgmN = Math.floor(SAMPLE_RATE * dur);
  const bgmSamples = new Float64Array(bgmN);
  const beat = 60.0 / 108.0;
  const bar = beat * 4;
  const chords = [
    [174.61, 220.0, 261.63, 329.63],
    [146.83, 220.0, 261.63, 329.63],
    [196.0, 246.94, 293.66, 349.23],
    [130.81, 196.0, 246.94, 329.63],
  ];
  const bgmRng = createRng(77);
  for (let i = 0; i < bgmN; i += 1) {
    const t = i / SAMPLE_RATE;
    const cIdx = Math.floor(t / bar) % chords.length;
    const tBar = t % bar;
    const padEnv = Math.min(1.0, tBar / 0.08) * Math.exp(-tBar * 0.72);
    let padSum = 0;
    for (const f of chords[cIdx]) padSum += Math.sin(2 * Math.PI * f * t);
    const pad = padSum * 0.08 * padEnv;
    const tHalf = t % (beat * 2);
    const bass = Math.sin(2 * Math.PI * (chords[cIdx][0] * 0.5) * t) * Math.exp(-tHalf * 5.5) * 0.14;
    const tSub = t % (beat * 0.5);
    const tick = (bgmRng.uniform(-1, 1) * 0.35 + Math.sin(2 * Math.PI * 3200.0 * tSub) * 0.2) * Math.exp(-tSub * 160.0) * 0.06;
    const fadeIn = Math.min(1.0, t / 0.3);
    const fadeOut = Math.min(1.0, Math.max(0.0, (dur - t) / 0.8));
    bgmSamples[i] = (pad + bass + tick) * fadeIn * fadeOut;
  }
  const bgm = join(bgmDir, 'braun-bed.wav');
  writeFileSync(bgm, encodePcm16MonoWav(bgmSamples, SAMPLE_RATE));

  return { switchClick, hookSnap, onAirPing, bgm };
}

/** 16-bit PCM WAV 버퍼에서 fmt·data 청크를 정확히 파싱해 30fps 지각 곡선 RMS 진폭 배열을 계산한다. */
export function computeWavRmsEnvelope(wavBuffer, fps = 30) {
  const buf = Buffer.isBuffer(wavBuffer) ? wavBuffer : Buffer.from(wavBuffer);
  if (buf.length < 12 || buf.toString('ascii', 0, 4) !== 'RIFF' || buf.toString('ascii', 8, 12) !== 'WAVE') {
    throw new Error('유효한 RIFF/WAVE WAV 버퍼가 아닙니다');
  }

  let audioFormat = null;
  let numChannels = null;
  let sampleRate = null;
  let bitsPerSample = null;
  let dataStart = -1;
  let dataSize = 0;

  let offset = 12;
  while (offset + 8 <= buf.length) {
    const id = buf.toString('ascii', offset, offset + 4);
    const size = buf.readUInt32LE(offset + 4);
    const bodyStart = offset + 8;
    if (id === 'fmt ' && bodyStart + 16 <= buf.length) {
      audioFormat = buf.readUInt16LE(bodyStart);
      numChannels = buf.readUInt16LE(bodyStart + 2);
      sampleRate = buf.readUInt32LE(bodyStart + 4);
      bitsPerSample = buf.readUInt16LE(bodyStart + 14);
    } else if (id === 'data') {
      dataStart = bodyStart;
      dataSize = Math.min(size, Math.max(0, buf.length - bodyStart));
      break;
    }
    offset = bodyStart + size + (size % 2);
  }

  if (audioFormat !== 1 || bitsPerSample !== 16 || !numChannels || !sampleRate) {
    throw new Error('16-bit PCM WAV 형식이 아닙니다');
  }
  if (dataStart < 0) {
    throw new Error('WAV 버퍼에서 data 청크를 찾지 못했습니다');
  }

  const frameBytes = numChannels * 2;
  const totalFrames = Math.floor(dataSize / frameBytes);
  const samples = new Float64Array(totalFrames);
  for (let i = 0; i < totalFrames; i += 1) {
    const base = dataStart + i * frameBytes;
    if (numChannels === 1) {
      samples[i] = buf.readInt16LE(base);
    } else {
      let sum = 0;
      for (let c = 0; c < numChannels; c += 1) sum += buf.readInt16LE(base + c * 2);
      samples[i] = sum / numChannels;
    }
  }

  const step = Math.max(1, Math.floor(sampleRate / fps));
  const vals = [];
  for (let i = 0; i < totalFrames; i += step) {
    const end = Math.min(totalFrames, i + step);
    const count = end - i;
    if (count <= 0) continue;
    let sq = 0;
    for (let j = i; j < end; j += 1) sq += samples[j] * samples[j];
    vals.push(Math.sqrt(sq / count) / 32768.0);
  }

  let peak = 0;
  for (const v of vals) if (v > peak) peak = v;
  if (peak < 1e-6) return vals.map(() => 0);
  return vals.map((v) => Number(Math.min(1, (v / peak) ** 0.72).toFixed(3)));
}

/** 길이 단계('short'|'medium'|'long') 또는 초 값을 12fps 끊김(steps(N)) 이징 문자열로 바꾼다. */
export function steppedEase(durationOrTier = 'medium') {
  const sec = typeof durationOrTier === 'string' && Object.hasOwn(BRAND_V1.motion.durations, durationOrTier)
    ? BRAND_V1.motion.durations[durationOrTier]
    : Number(durationOrTier);
  if (!Number.isFinite(sec) || sec <= 0) {
    throw new Error(`유효한 duration 또는 단계(short/medium/long)가 필요합니다: ${durationOrTier}`);
  }
  const minSteps = 2; // allow-literal: 12fps 끊김 최소 2단계
  return `steps(${Math.max(minSteps, Math.ceil(sec * BRAND_V1.motion.steppedFps))})`;
}

/** 움직임 말투('calm'|'emphasis')와 길이 3단계로 GSAP 트윈 옵션({ duration, ease })을 만든다. */
export function motionPreset(tone = 'calm', { duration = null, stepped = false } = {}) {
  const toneSpec = typeof tone === 'string' && Object.hasOwn(BRAND_V1.motion.tones, tone)
    ? BRAND_V1.motion.tones[tone]
    : null;
  if (!toneSpec) {
    throw new Error(`알 수 없는 움직임 말투입니다: ${tone} (calm 또는 emphasis만 허용)`);
  }
  const allowedDurations = Object.values(BRAND_V1.motion.durations);
  const durTolerance = 0.001; // allow-literal: 부동소수점 길이 비교 허용 오차
  let sec;
  if (duration === null || duration === undefined) {
    sec = BRAND_V1.motion.durations[toneSpec.defaultDuration];
  } else if (typeof duration === 'string') {
    if (!Object.hasOwn(BRAND_V1.motion.durations, duration)) {
      throw new Error(`알 수 없는 움직임 길이 단계입니다: ${duration} (short/medium/long만 허용)`);
    }
    sec = BRAND_V1.motion.durations[duration];
  } else if (typeof duration === 'number' && Number.isFinite(duration)) {
    const matched = allowedDurations.find((v) => Math.abs(v - duration) <= durTolerance);
    if (matched === undefined) {
      throw new Error(`허용된 길이 3단계(${allowedDurations.join(', ')}초)가 아닙니다: ${duration}`);
    }
    sec = matched;
  } else {
    throw new Error(`유효하지 않은 움직임 길이입니다: ${duration}`);
  }
  return {
    duration: sec,
    ease: stepped ? steppedEase(sec) : toneSpec.ease,
  };
}

/** HTML <script> 안에서 쓸 공용 움직임 토큰(const BRAND_MOTION = ...) 인라인 JS를 반환한다. */
export function buildMotionTokenScript() {
  const tones = Object.fromEntries(
    Object.entries(BRAND_V1.motion.tones).map(([k, v]) => [k, { ease: v.ease, defaultDuration: v.defaultDuration }]),
  );
  const durations = { ...BRAND_V1.motion.durations };
  return `const BRAND_MOTION = Object.freeze({
  steppedFps: ${BRAND_V1.motion.steppedFps},
  tones: Object.freeze(${JSON.stringify(tones)}),
  durations: Object.freeze(${JSON.stringify(durations)}),
  stepped: function (durationOrTier) {
    var sec = typeof durationOrTier === 'string' && Object.prototype.hasOwnProperty.call(this.durations, durationOrTier)
      ? this.durations[durationOrTier]
      : Number(durationOrTier);
    if (!Number.isFinite(sec) || sec <= 0) throw new Error('유효한 duration이 필요합니다');
    return 'steps(' + Math.max(2, Math.ceil(sec * this.steppedFps)) + ')';
  }
});`;
}

const RMS_PULSE_MAX_SEC = 0.07; // allow-literal: 30fps RMS 스피커 파동(0.06초) 허용 상한
const AMBIENT_FLOAT_MIN_SEC = 1.0; // allow-literal: 컷 전체 배경 미세 부유(1.0초 이상) 예외 하한
const DURATION_TOLERANCE = 0.001; // allow-literal: 이산 duration 3단계 비교 허용 오차
const STEPPED_EASE_RE = /^steps\(\s*([2-9]|[1-9]\d+)\s*\)$/;

function stripScriptComments(code) {
  return String(code || '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[\s;])\/\/[^\n]*/g, '$1');
}

function tweenContextForMatch(code, matchIndex, matchLen) {
  let depth = 0;
  let openIdx = -1;
  for (let i = matchIndex - 1; i >= 0; i -= 1) {
    const ch = code[i];
    if (ch === '}') depth += 1;
    else if (ch === '{') {
      if (depth === 0) { openIdx = i; break; }
      depth -= 1;
    }
  }
  depth = 0;
  let closeIdx = -1;
  for (let i = matchIndex + matchLen; i < code.length; i += 1) {
    const ch = code[i];
    if (ch === '{') depth += 1;
    else if (ch === '}') {
      if (depth === 0) { closeIdx = i; break; }
      depth -= 1;
    }
  }
  if (openIdx >= 0 && closeIdx > openIdx) {
    const inner = code.slice(openIdx, closeIdx + 1);
    const maxTweenChars = 600; // allow-literal: 단일 GSAP 트윈 옵션 블록 판별 상한
    if (!inner.includes(';') && inner.length <= maxTweenChars) return inner;
  }
  const lineStart = code.lastIndexOf('\n', matchIndex) + 1;
  const lineEndIdx = code.indexOf('\n', matchIndex + matchLen);
  return code.slice(lineStart, lineEndIdx < 0 ? code.length : lineEndIdx);
}

/** HTML 안 <script> 블록의 움직임 말투(ease)·이산 길이(duration)가 고유 브랜드 1안 기준에 맞는지 비차단 검사한다. */
export function checkBrandV1Motion(html) {
  const text = String(html ?? '');
  const scripts = [...text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1] || '');
  if (!scripts.length) return { ok: true, warnings: [] };

  const allowedEases = new Set([BRAND_V1.motion.tones.calm.ease, BRAND_V1.motion.tones.emphasis.ease]);
  const allowedDurations = Object.values(BRAND_V1.motion.durations);
  const warnings = [];
  const seen = new Set();
  const pushWarn = (msg) => {
    if (!seen.has(msg)) {
      seen.add(msg);
      warnings.push(msg);
    }
  };

  for (const rawBlock of scripts) {
    const code = stripScriptComments(rawBlock);
    for (const m of code.matchAll(/\bease\s*:\s*(['"])([^'"\n]+)\1/g)) {
      const easeVal = m[2].trim();
      if (allowedEases.has(easeVal) || STEPPED_EASE_RE.test(easeVal)) continue;
      if (easeVal === 'none') {
        const ctx = tweenContextForMatch(code, m.index, m[0].length);
        const durMatch = ctx.match(/\bduration\s*:\s*(\d+(?:\.\d+)?|\.\d+)\b/);
        if (durMatch && Number(durMatch[1]) <= RMS_PULSE_MAX_SEC) continue;
        pushWarn(`비차단 경고(움직임 말투): 이산 트윈에 ease 'none'을 사용했습니다 — 30fps RMS 스피커 파동(duration <= ${RMS_PULSE_MAX_SEC}초)에만 허용됩니다`);
        continue;
      }
      pushWarn(`비차단 경고(움직임 말투): 정해진 말투 밖 ease '${easeVal}' 사용 — 평소 'power3.out' · 강조 'expo.out' · 12fps 'steps(N)'만 사용`);
    }

    for (const m of code.matchAll(/\bduration\s*:\s*(\d+(?:\.\d+)?|\.\d+)\b/g)) {
      const d = Number(m[1]);
      if (!Number.isFinite(d) || d <= RMS_PULSE_MAX_SEC || d >= AMBIENT_FLOAT_MIN_SEC) continue;
      if (allowedDurations.some((v) => Math.abs(v - d) <= DURATION_TOLERANCE)) continue;
      pushWarn(`비차단 경고(움직임 길이): 정해진 3단계 밖 duration ${m[1]}초 사용 — 0.12초(short)·0.22초(medium)·0.28초(long)만 사용`);
    }
  }

  return { ok: warnings.length === 0, warnings };
}

/** 생성된 HTML 영상 합성 파일이 고유 브랜드 1안 기준을 만족하는지 결정적으로 검사한다. */
export function checkBrandV1Spec({ html, requireVariation = true } = {}) {
  const text = String(html ?? '');
  const lower = text.toLowerCase();
  const problems = [];

  for (const hex of [BRAND_V1.colors.stone, BRAND_V1.colors.ink, BRAND_V1.colors.orange]) {
    if (!lower.includes(hex.toLowerCase())) {
      problems.push(`핵심 팔레트 ${hex}가 HTML에 없습니다`);
    }
  }

  const hasIbmPlex = lower.includes('ibm plex sans kr');
  const hasSecondaryFont = lower.includes('outfit') || lower.includes('gothic a1');
  if (!hasIbmPlex || !hasSecondaryFont) {
    problems.push('브랜드 서체(IBM Plex Sans KR 및 Outfit 또는 Gothic A1)가 HTML에 없습니다');
  }

  if (!lower.includes('braun-speaker-svg') && !lower.includes('swiss-grid-bg')) {
    problems.push('브라운 하드웨어 모티프(braun-speaker-svg 또는 swiss-grid-bg)가 HTML에 없습니다');
  }

  if (requireVariation) {
    const hasLocalAsset = /<(?:img|video)\b[^>]*\bsrc\s*=\s*["'](?:\.\/)?assets\/[^"']+["']/i.test(text);
    if (!hasLocalAsset) {
      problems.push('편별 고유 시각 자산(로컬 assets/ 경로의 <img> 또는 <video>)이 최소 1개 이상 필요합니다');
    }
  }

  const motion = checkBrandV1Motion(text);
  return { ok: problems.length === 0, problems, warnings: motion.warnings };
}

/** knowledge/brand-persona.md에 고유 브랜드 1안 필수 항목이 모두 들어 있는지 검사한다. */
export function checkBrandV1Doc(markdownText) {
  const text = String(markdownText ?? '');
  const lower = text.toLowerCase();
  const problems = [];

  const requiredHexes = [
    BRAND_V1.colors.stone,
    BRAND_V1.colors.cream,
    BRAND_V1.colors.ink,
    BRAND_V1.colors.orange,
    BRAND_V1.colors.mustard,
  ];
  for (const hex of requiredHexes) {
    if (!lower.includes(hex.toLowerCase())) {
      problems.push(`문서에 5색 팔레트 ${hex}가 없습니다`);
    }
  }

  for (const family of BRAND_V1.fonts.families) {
    if (!lower.includes(family.toLowerCase())) {
      problems.push(`문서에 지정 서체 패밀리 "${family}"가 없습니다`);
    }
  }

  if (!text.includes('30%') || !text.includes('70%')) {
    problems.push('문서에 30% 고정 브랜드 문법과 70% 자유 창작 영역 경계가 없습니다');
  }

  if (!/반복\s*콘텐츠/.test(text) || !/(새로\s*제작|새\s*고유|재사용.*금지)/.test(text)) {
    problems.push('문서에 비진정성·반복 콘텐츠 방어선(매 편 새 고유 시각 자산 제작)이 없습니다');
  }

  if (!lower.includes(BRAND_V1.motion.tones.calm.ease) || !lower.includes(BRAND_V1.motion.tones.emphasis.ease)) {
    problems.push('문서에 움직임 말투 2가지(power3.out · expo.out)가 없습니다');
  }

  for (const d of Object.values(BRAND_V1.motion.durations)) {
    if (!text.includes(String(d))) {
      problems.push(`문서에 움직임 길이 3단계(${d}초)가 없습니다`);
    }
  }

  if (!lower.includes('12fps') || !lower.includes('steps(')) {
    problems.push('문서에 12fps 끊김(steps()) 기준이 없습니다');
  }

  for (const sfx of ['hook-snap', 'switch-click', 'on-air-ping']) {
    if (!lower.includes(sfx)) {
      problems.push(`문서에 브라운 기계음 3종(${sfx}) 짝이 없습니다`);
    }
  }

  return { ok: problems.length === 0, problems };
}
