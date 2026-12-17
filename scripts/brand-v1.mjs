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
    steppedFps: 12,
    hookMinPx: 34,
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
    tl.to('#' + prefix + '-ring-' + r3, { fill: '${BRAND_V1.colors.ink}', opacity: 0.30 + (ringCount - r3) * 0.08, scale: 1, duration: 0.22, ease: 'power2.out' }, settleAt);
  }
  tl.to('#' + prefix + '-led', { opacity: 0.35, scale: 1, duration: 0.2 }, settleAt);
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

  return { ok: problems.length === 0, problems };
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

  return { ok: problems.length === 0, problems };
}
