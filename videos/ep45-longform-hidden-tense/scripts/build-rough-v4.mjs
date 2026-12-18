#!/usr/bin/env node
/**
 * EP45 롱폼 첫 1분 4차 초벌 — 3차에서 앞 26.6초(컷 1~3)만 새 대본·새 음성으로 바꾸고 손 대 보기부터(컷 4~8)는 3차와 같다.
 * 컷 1 고르기(주황) → 컷 2 뜯기 → 컷 3 듣기(주황) → 컷 4 손 대 보기 …
 *
 * 시간·문구·소리·컷 사건은 rough/timeline-v4.json 하나가 원본이다(여기에 다시 적지 않는다).
 * 길 안내에만 있고 시간표에 없는 짧은 문구는 아래 TEXT 상수에 모아 둔다.
 *
 *   node videos/ep45-longform-hidden-tense/scripts/build-rough-v4.mjs            index.html·소리·줄인 그림만 만든다
 *   node videos/ep45-longform-hidden-tense/scripts/build-rough-v4.mjs --render   위 + 렌더(draft) + contact-v4.jpg
 *   node videos/ep45-longform-hidden-tense/scripts/build-rough-v4.mjs --contact  렌더된 mp4에서 contact-v4.jpg만 다시
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  BRAND_V1,
  buildBraunSpeakerSvg,
  buildBrandFontFaceCss,
  buildBrandTokenCss,
  buildDialSvg,
  buildFrequencyRulerSvg,
  buildMonocleBackdropSvg,
  buildMotionTokenScript,
  buildSpeakerPulseScript,
  checkBrandV1Spec,
  computeWavRmsEnvelope,
  encodePcm16MonoWav,
  generateBrandSfx,
  syncBrandFonts,
} from '../../../scripts/brand-v1.mjs';

const EP = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ROUGH = join(EP, 'rough');
const ASSETS = join(EP, 'assets');
const IMG = join(ASSETS, 'images');
const TL = JSON.parse(readFileSync(join(ROUGH, 'timeline-v4.json'), 'utf8'));
const ARGS = process.argv.slice(2);
const DUR = TL.durationSec;
const FPS_STEP = BRAND_V1.motion.steppedFps; // 12fps 이산 리듬
const F = 1 / FPS_STEP;
const C = BRAND_V1.colors;
const WIN_W = TL.size[0];
const WIN_H = TL.size[1];

/* 길 안내에는 있고 시간표에는 없는 문구 */
const TEXT = {
  firstKicker: '이 소리,',
  firstSub: '어떻게 들리나요?',
  heroSub: '가려도 들릴까요?',
  askCountLab: '들린 단어',
  askCountBig: '? / 6',
  cardA: '스파이',
  cardB: '스빠이',
  same: '같은 소리',
  lbPa: '파',
  lbPpa: '빠',
  windYes: '바람 나옴',
  windNo: '거의 안 나옴',
  ruler: '입 앞 바람',
  barPie: '파이',
  chipFly: '날릴까?',
  chipStay: '안 날릴까?',
  chipStayA: '안 날림',
  line1: 'S 뒤의 P',
  line2: 'ㅃ처럼 들립니다',
  sTag: 'S 뒤',
  oddTag: 'S도 없는데 왜?',
  peelLabel: (n) => `뜯은 테이프 ${n}/6`,
  oldWord: '업스테어즈',
  newWord: '업스떼어즈',
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const rich = (s, cls) => esc(s).replace(/\*([^*]+)\*/g, `<span class="${cls}">$1</span>`);
const plain = (s) => String(s).replace(/\*/g, '');
const T3 = (t) => +Number(t).toFixed(3);

const ev = Object.fromEntries(TL.audio.map((a) => [a.id, a]));
const cut = (n) => TL.cuts[n - 1];
const E = (n, key) => cut(n).events[key];
const wind = TL.wind;
const S = TL.sentence;

/* =========================================================================
 * 1. 생성물 준비: 글꼴, 기계음·배경음, 줄인 그림
 * ========================================================================= */
function runFF(args, opts = {}) {
  const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { maxBuffer: 1 << 29, cwd: EP, ...opts });
  if (r.status !== 0) throw new Error(`ffmpeg 실패: ${args.join(' ')}\n${r.stderr?.toString()}`);
  return r;
}

function prepareImages() {
  const jobs = [
    ['ink-tissue-still-v1.png', 'ink-tissue-still-cut.png', 2200, ''],
    // 날리는 그림 안의 작은 얼룩(바람 자리, 알파 낮은 점)은 지운다. 원본은 그대로 둔다.
    ['ink-tissue-flutter-v1.png', 'ink-tissue-flutter-cut.png', 2200, ',drawbox=x=1090:y=640:w=230:h=90:color=black@0:t=fill:replace=1'],
    ['ink-palm-mouth-v1.png', 'ink-palm-mouth-cut.png', 2200, ''],
  ];
  const made = [];
  for (const [src, dst, width, extra] of jobs) {
    const s = join(IMG, src);
    const d = join(IMG, dst);
    if (!existsSync(s)) throw new Error(`그림 원본이 없다: ${src}`);
    if (existsSync(d) && statSync(d).mtimeMs > statSync(s).mtimeMs && !ARGS.includes('--redo-images')) {
      made.push(dst);
      continue;
    }
    runFF(['-i', s, '-vf', `format=rgba,scale=${width}:-1:flags=lanczos${extra}`, d]);
    made.push(dst);
  }
  return made;
}

/* =========================================================================
 * 2. 소리: timeline-v4.json의 at·in·out 그대로 한 줄로 섞는다
 * ========================================================================= */
const SR = 48000;

function decodeF32(file, inSec = null, durSec = null) {
  const a = [];
  if (inSec != null) a.push('-ss', String(inSec));
  if (durSec != null) a.push('-t', String(durSec));
  a.push('-i', file, '-ac', '1', '-ar', String(SR), '-f', 'f32le', 'pipe:1');
  const r = spawnSync('ffmpeg', ['-v', 'error', ...a], { maxBuffer: 1 << 29, cwd: EP });
  if (r.status !== 0) throw new Error(`decode 실패 ${file}: ${r.stderr}`);
  const b = r.stdout;
  return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength - (b.byteLength % 4)));
}

function decodeWav16(file, inSec, durSec) {
  const a = ['-v', 'error', '-ss', String(inSec), '-t', String(durSec), '-i', file, '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_s16le', '-f', 'wav', 'pipe:1'];
  const r = spawnSync('ffmpeg', a, { maxBuffer: 1 << 29, cwd: EP });
  if (r.status !== 0) throw new Error(`decode 실패 ${file}: ${r.stderr}`);
  return r.stdout;
}

function measureLufs(samples) {
  const dir = mkdtempSync(join(tmpdir(), 'ep45-lufs-'));
  try {
    const p = join(dir, 'm.wav');
    writeFileSync(p, encodePcm16MonoWav(samples, SR));
    const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', p, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { encoding: 'utf8', maxBuffer: 1 << 26 });
    const all = [...(r.stderr || '').matchAll(/I:\s+(-?\d+(?:\.\d+)?)\s+LUFS/g)];
    if (!all.length) throw new Error('LUFS 측정 실패');
    return Number(all[all.length - 1][1]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const audioDir = join(EP, TL.audioDir);
const clipDur = (a) => a.out - a.in;
const clipPath = (a) => join(audioDir, a.file);

// 브랜드 기준은 -17 LUFS(BRAND_V1.audio.targetLufs)지만, 그 크기에서는 영어 낱말을 한국어와 같게 키우려면 리미터가 낱말 머리를 12dB 넘게 눌러
// 소리가 깨진다(시험: -17에서 영어 낱말 이득 +11dB·최대치 3.9). 그래서 이 초벌은 -20 LUFS로 놓고 영어를 한국어에 맞춘다. 결정은 부른 쪽 몫.
const MIX_TARGET_LUFS = -20;

function buildMix(sfxRoot) {
  // 기계음·배경음은 임시 폴더에 새로 만든 것을 쓴다(2차가 쓰는 assets/sfx·bgm은 건드리지 않는다)
  const sfxDir = join(sfxRoot, 'sfx');
  const bgmFile = join(sfxRoot, 'bgm', 'braun-bed.wav');
  const N = Math.round(DUR * SR);

  // 한국어·영어 크기를 따로 재서 같은 목표(-17 LUFS 근처)로 맞춘다.
  const clips = TL.audio.map((a) => ({ a, pcm: decodeF32(clipPath(a), a.in, clipDur(a)) }));
  const gainByLang = {};
  const lufsByLang = {};
  for (const lang of ['ko', 'en']) {
    const parts = clips.filter((c) => c.a.lang === lang).map((c) => c.pcm);
    const total = parts.reduce((s, p) => s + p.length, 0);
    const cat = new Float32Array(total);
    let o = 0;
    for (const p of parts) { cat.set(p, o); o += p.length; }
    const lufs = measureLufs(cat);
    lufsByLang[lang] = lufs;
    gainByLang[lang] = 10 ** ((MIX_TARGET_LUFS - lufs) / 20);
  }

  // 영어 낱말·소리는 클립마다 말하는 칸 평균 세기를 한국어보다 0.5dB 크게 맞춘다(짧은 낱말은 LUFS가 안 재져서 세기로 맞춤).
  // 세기 재기: 20ms 칸 제곱 평균 중, 가장 센 칸보다 20dB 이내인 '말하는 칸'만 평균한다(한국어·영어 같은 방식).
  // 조용한 끝소리·숨 칸까지 평균에 넣으면 짧은 낱말이 늘 작게 나온다.
  const frames20 = (pcm) => {
    const w = Math.round(0.02 * SR);
    const frames = [];
    for (let i = 0; i + w <= pcm.length; i += w) {
      let q = 0;
      for (let j = 0; j < w; j += 1) q += pcm[i + j] * pcm[i + j];
      frames.push(q / w);
    }
    return frames;
  };
  const activePower = (pcm) => {
    const frames = frames20(pcm);
    const mx = Math.max(...frames, 1e-12);
    const act = frames.filter((f) => f > mx * 1e-2);
    return act.length ? act.reduce((x, y) => x + y, 0) / act.length : mx;
  };
  // 참고용: 가장 센 0.1초(5칸) 평균 세기
  const nucleusPower = (pcm) => {
    const fr = frames20(pcm);
    const win = Math.min(5, fr.length);
    let best = 0;
    for (let i = 0; i + win <= fr.length; i += 1) best = Math.max(best, fr.slice(i, i + win).reduce((x, y) => x + y, 0) / win);
    return Math.max(best, 1e-12);
  };
  const koPow = clips.filter((c) => c.a.lang === 'ko').map((c) => activePower(c.pcm) * gainByLang.ko ** 2);
  const koRefPow = koPow.reduce((x, y) => x + y, 0) / koPow.length;
  const EN_OVER_KO_DB = 0.5;
  const clipGain = new Map();
  for (const c of clips) {
    if (c.a.lang === 'ko') clipGain.set(c.a.id, gainByLang.ko);
    else clipGain.set(c.a.id, Math.sqrt((koRefPow * 10 ** (EN_OVER_KO_DB / 10)) / activePower(c.pcm)));
  }
  const synth = (clipGain) => {
  const mix = new Float32Array(N);
  const fadeSamples = (sec) => Math.max(1, Math.round(sec * SR));
  for (const { a, pcm } of clips) {
    const g = clipGain.get(a.id);
    const fi = fadeSamples(a.fadeIn ?? 0.005);
    const fo = fadeSamples(0.005);
    const start = Math.round(a.at * SR);
    for (let i = 0; i < pcm.length; i += 1) {
      const idx = start + i;
      if (idx >= N) break;
      let w = g;
      if (i < fi) w *= i / fi;
      if (i > pcm.length - fo) w *= Math.max(0, (pcm.length - i) / fo);
      mix[idx] += pcm[i] * w;
    }
  }

  // 기계음 3종: 적힌 크기 그대로
  for (const s of TL.sfx) {
    const pcm = decodeF32(join(sfxDir, s.file));
    const start = Math.round(s.at * SR);
    for (let i = 0; i < pcm.length; i += 1) {
      if (start + i >= N) break;
      mix[start + i] += pcm[i] * s.volume;
    }
  }

  // 배경음: 0.10, 한국어 때 절반, 영어 앞뒤 0.3초는 0
  const bgm = decodeF32(bgmFile);
  const msN = Math.ceil(DUR * 1000) + 1;
  const env = new Float32Array(msN).fill(1);
  for (const a of TL.audio) {
    const d = clipDur(a);
    if (a.lang === 'en') {
      const s0 = Math.max(0, Math.round((a.at - 0.3) * 1000));
      const s1 = Math.min(msN, Math.round((a.at + d + 0.3) * 1000));
      for (let m = s0; m < s1; m += 1) env[m] = 0;
    }
  }
  for (const a of TL.audio) {
    if (a.lang !== 'ko') continue;
    const s0 = Math.round(a.at * 1000);
    const s1 = Math.min(msN, Math.round((a.at + clipDur(a)) * 1000));
    for (let m = s0; m < s1; m += 1) if (env[m] > 0.5) env[m] = 0.5;
  }
  const sm = new Float32Array(msN);
  const R = 25;
  for (let m = 0; m < msN; m += 1) {
    let sum = 0;
    let c = 0;
    for (let k = Math.max(0, m - R); k <= Math.min(msN - 1, m + R); k += 1) { sum += env[k]; c += 1; }
    sm[m] = sum / c;
  }
  const BG = 0.1;
  for (let i = 0; i < N && i < bgm.length; i += 1) {
    const tms = (i / SR) * 1000;
    const m0 = Math.floor(tms);
    const fr = tms - m0;
    const e = sm[m0] * (1 - fr) + sm[Math.min(msN - 1, m0 + 1)] * fr;
    const tail = Math.min(1, Math.max(0, (DUR - i / SR) / 1.0));
    const head = Math.min(1, (i / SR) / 0.5);
    mix[i] += bgm[i] * BG * e * tail * head;
  }

  return mix;
  };
  // 영어 문장 소리의 순간 최대가 커서, 평균 크기를 깎는 대신 부드러운 리미터로 -1dB(0.891) 안에 눕힌다.
  const limitMix = (mix) => {
    let peak = 0;
    for (let i = 0; i < N; i += 1) peak = Math.max(peak, Math.abs(mix[i]));
    let limited = mix;
    if (peak > 0.89) {
      const r = spawnSync('ffmpeg', ['-v', 'error', '-f', 'f32le', '-ar', String(SR), '-ac', '1', '-i', 'pipe:0', '-af', 'alimiter=limit=0.89:attack=5:release=80:level=disabled', '-f', 'f32le', 'pipe:1'], { input: Buffer.from(mix.buffer), maxBuffer: 1 << 29 });
      if (r.status !== 0) throw new Error(`리미터 실패: ${r.stderr}`);
      const b2 = r.stdout;
      limited = new Float32Array(b2.buffer.slice(b2.byteOffset, b2.byteOffset + b2.byteLength - (b2.byteLength % 4)));
      if (limited.length !== N) { const fixed = new Float32Array(N); fixed.set(limited.subarray(0, N)); limited = fixed; }
    }
    let peakAfter = 0;
    for (let i = 0; i < N; i += 1) peakAfter = Math.max(peakAfter, Math.abs(limited[i]));
    return { peak, limited, peakAfter };
  };
  // 최종 믹스(리미터 뒤)에서 클립마다 말하는 구간 세기(dB)를 다시 잰다
  const dbOf = (pw) => +(10 * Math.log10(pw)).toFixed(2);
  const measureFinal = (limited) => {
    const finalDb = {};
    for (const a of TL.audio) {
      const seg = limited.subarray(Math.round(a.at * SR), Math.round((a.at + clipDur(a)) * SR));
      (finalDb[a.lang] ||= []).push({ id: a.id, db: dbOf(activePower(seg)), nuc: dbOf(nucleusPower(seg)) });
    }
    return finalDb;
  };
  const meanDb = (arr) => +(arr.reduce((x, y) => x + y.db, 0) / arr.length).toFixed(2);
  // 리미터가 영어 짧은 낱말의 평균을 깎으므로, 리미터 뒤 세기를 재서 영어 클립 이득을 한국어 평균 +0.5dB로 다시 맞춘다(최대 6번).
  let result;
  let finalDb;
  for (let it = 0; it < 6; it += 1) {
    const mix = synth(clipGain);
    result = limitMix(mix);
    finalDb = measureFinal(result.limited);
    const target = meanDb(finalDb.ko) + EN_OVER_KO_DB;
    const bad = finalDb.en.filter((e) => Math.abs(e.db - target) > 0.25);
    if (!bad.length || it === 5) break;
    for (const e of finalDb.en) clipGain.set(e.id, clipGain.get(e.id) * 10 ** ((target - e.db) / 20));
  }
  const { peak, limited, peakAfter } = result;
  const scale = 1;
  const finalStats = {
    koMeanDb: meanDb(finalDb.ko),
    enMeanDb: meanDb(finalDb.en),
    koNucleusMeanDb: +(finalDb.ko.reduce((x, y) => x + y.nuc, 0) / finalDb.ko.length).toFixed(2),
    enNucleusDb: Object.fromEntries(finalDb.en.map((e) => [e.id, e.nuc])),
    enWordsDb: Object.fromEntries(finalDb.en.map((e) => [e.id, e.db])),
    koRangeDb: [Math.min(...finalDb.ko.map((e) => e.db)), Math.max(...finalDb.ko.map((e) => e.db))],
    enGainOverKoGainDb: Object.fromEntries(clips.filter((c) => c.a.lang === 'en').map((c) => [c.a.id, +(20 * Math.log10(clipGain.get(c.a.id) / gainByLang.ko)).toFixed(2)])),
    enClipPeak: Object.fromEntries(clips.filter((c) => c.a.lang === 'en').map((c) => [c.a.id, +(c.pcm.reduce((m, v) => Math.max(m, Math.abs(v)), 0) * clipGain.get(c.a.id)).toFixed(2)])),
  };
  const out = join(ROUGH, 'mix-v4.wav');
  writeFileSync(out, encodePcm16MonoWav(limited, SR));
  return { out, peakBefore: peak, peakAfter, scale, lufsByLang, gainByLang, finalStats };
}

/* 영어 낱말·소리마다 스피커 크기(영어 구간만의 RMS) */
function enEnvelopes() {
  const out = [];
  for (const a of TL.audio) {
    if (a.lang !== 'en') continue;
    const rms = computeWavRmsEnvelope(decodeWav16(clipPath(a), a.in, clipDur(a)), 30);
    out.push({ id: a.id, at: a.at, dur: clipDur(a), start: T3(a.at), rms });
  }
  return out;
}

/* =========================================================================
 * 3. 도형 계산: 테이프 뜯기(대각선 접힘)
 * ========================================================================= */
function tapePoly(w, h, tooth = 9) {
  const pts = [[0, 0], [w, 0]];
  const n = Math.max(2, Math.round(h / tooth));
  for (let i = 1; i <= n; i += 1) pts.push([i % 2 ? w - 8 : w, (h * i) / n]);
  pts.push([0, h]);
  for (let i = n - 1; i >= 1; i -= 1) pts.push([i % 2 ? 8 : 0, (h * i) / n]);
  return pts;
}
function rectPoly(w, h) { return [[0, 0], [w, 0], [w, h], [0, h]]; }

function clipHalf(poly, f) {
  const out = [];
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const fa = f(a);
    const fb = f(b);
    if (fa >= 0) out.push(a);
    if ((fa >= 0) !== (fb >= 0)) {
      const t = fa / (fa - fb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}
const polyCss = (pts) => `polygon(${pts.map((p) => `${p[0].toFixed(1)}px ${p[1].toFixed(1)}px`).join(',')})`;
const EMPTY = 'polygon(0px 0px,0px 0px,0px 0px)';

const L = []; // 타임라인 줄
const set = (sel, props, t) => L.push(`tl.set(${JSON.stringify(sel)}, ${JSON.stringify(props)}, ${T3(t)});`);
const to = (sel, props, t, dur, ease) => L.push(`tl.to(${JSON.stringify(sel)}, ${JSON.stringify({ ...props, duration: dur, ease })}, ${T3(t)});`);
const show = (sel, t) => set(sel, { autoAlpha: 1 }, t);
const hide = (sel, t) => set(sel, { autoAlpha: 0 }, t);
const D = BRAND_V1.motion.durations; // 0.12 / 0.22 / 0.28
const steps = (sec) => `steps(${Math.max(2, Math.ceil(sec * FPS_STEP))})`;
const EASE = { calm: BRAND_V1.motion.tones.calm.ease, emph: BRAND_V1.motion.tones.emphasis.ease };

/** 테이프(또는 글자 조각)를 대각선으로 뜯는다. 12fps 한 칸마다 몸통 자르기와 접힌 뒷면을 새로 쓴다. */
function peel({ id, w, h, poly, start, k, t0, prog, fly = [], revealUnder = true }) {
  let n = start === 'bl' ? [1, -k] : [-1, k]; // bl: 왼쪽 아래 귀퉁이부터, tr: 오른쪽 위 귀퉁이부터
  const len = Math.hypot(n[0], n[1]);
  n = [n[0] / len, n[1] / len];
  const dots = rectPoly(w, h).map((p) => n[0] * p[0] + n[1] * p[1]);
  const cmin = Math.min(...dots);
  const cmax = Math.max(...dots);
  let tt = t0;
  if (revealUnder) show(`#${id}-u`, t0);
  const flapStyle = (removed, c, dx, dy) => {
    const a = 1 - 2 * n[0] * n[0];
    const b = -2 * n[0] * n[1];
    const d = 1 - 2 * n[1] * n[1];
    const e = 2 * c * n[0];
    const g = 2 * c * n[1];
    return `visibility:visible;clip-path:${polyCss(removed)};transform:translate(${dx}px,${dy}px) matrix(${a.toFixed(4)},${b.toFixed(4)},${b.toFixed(4)},${d.toFixed(4)},${e.toFixed(2)},${g.toFixed(2)})`;
  };
  prog.forEach((p) => {
    const c = cmin + (cmax - cmin) * p;
    const f = (q) => n[0] * q[0] + n[1] * q[1] - c;
    const remain = clipHalf(poly, f);
    const removed = clipHalf(poly, (q) => -f(q));
    const area = (pts) => Math.abs(pts.reduce((s, q, i) => { const r = pts[(i + 1) % pts.length]; return s + q[0] * r[1] - r[0] * q[1]; }, 0) / 2);
    set(`#${id}-b`, { attr: { style: `clip-path:${remain.length >= 3 && area(remain) > 4 ? polyCss(remain) : EMPTY}` } }, tt);
    if (removed.length >= 3 && area(removed) > 4) {
      set(`#${id}-f`, { attr: { style: flapStyle(removed, c, 0, 0) } }, tt);
    }
    tt += F;
  });
  // 끝까지 뜯긴 뒤 접힌 뒷면이 날아가 사라진다
  const cEnd = cmax;
  const removedAll = poly;
  fly.forEach(([dx, dy]) => {
    set(`#${id}-f`, { attr: { style: flapStyle(removedAll, cEnd, dx, dy) } }, tt);
    tt += F;
  });
  if (fly.length) set(`#${id}-f`, { attr: { style: `visibility:hidden;clip-path:${EMPTY}` } }, tt);
  return tt;
}

/** 들썩: 12fps 세 칸으로 위로 튀었다 내려앉는다 */
function bump(sel, t, amp = 14) {
  set(sel, { y: -amp }, t);
  set(sel, { y: -Math.round(amp * 0.45) }, t + F);
  set(sel, { y: 0 }, t + 2 * F);
}

/* =========================================================================
 * 4. 화면 배치(1920x1080)
 * ========================================================================= */
const STAGE = { x: 96, y: 216, w: 1364, h: 644 };
const MACH = { x: 1500, w: 324 };
const BAR = { x0: 666, y: 1030, dot: 22, pitch: 48 };
// 뜯긴 조각이 제목 줄·기계 열 위로 못 나가게 무대(96~1460 x 216~860) 밖을 자른다
const LIFT_PX = 100; // 마지막 테이프 왼쪽 아래 귀퉁이가 들리는 너비(px). 밑글자는 아예 없다
const STAGE_CLIP = '210px 440px 214px 70px';

const splitTitle = TL.title.split(', ');
const heroKicker = `${splitTitle[0]},`;

function metaRow(pillHtml) {
  return `<div class="meta-row"><span class="meta-tag">${esc(TL.metaTag)}</span><span class="pills">${pillHtml}</span></div>`;
}

const DARK_CUTS = [1, 3, 6]; // 주황 바탕 컷
const pills = TL.cuts.map((c, i) => `<span id="pill${c.n}" class="meta-pill pillx${i === 0 ? '' : ' hid'}"><span class="led-dot${DARK_CUTS.includes(c.n) ? ' dark' : ''}" ${c.n === 1 ? 'id="hs-led"' : c.n === 3 ? 'id="hs3-led"' : ''}></span>${esc(c.pill)}</span>`).join('');

/* 문장 테이프 배치 */
function rowLayout(y0, h, gapX, gapY, totalW, x0, extra = 2.5) {
  const rows = S.rows.map((r) => r.map((i) => ({ i, word: S.words[i], wt: S.words[i].length + extra })));
  const out = [];
  rows.forEach((r, ri) => {
    const sum = r.reduce((s, t) => s + t.wt, 0);
    const avail = totalW - gapX * (r.length - 1);
    let x = x0;
    r.forEach((t) => {
      const w = Math.round((avail * t.wt) / sum);
      out[t.i] = { i: t.i, word: t.word, x, y: y0 + ri * (h + gapY), w, h };
      x += w + gapX;
    });
  });
  return out;
}

const TILT = [-1.4, 0.9, -0.6, 1.2, -1.0, 0.7];

function tapeHtml(id, box, { under = '', tilt = 0, extraStyle = '', flap = false, count = 0, qs = '' } = {}) {
  const poly = tapePoly(box.w, box.h);
  // 밑글자는 테이프 기울기와 상관없이 똑바로 선다(.tilt 밖). 물음표(qs)는 테이프 몸통 안에 있어 뜯길 때 같이 잘린다.
  return `<div id="${id}" class="tp" style="left:${box.x}px;top:${box.y}px;width:${box.w}px;height:${box.h}px;${extraStyle}">
  ${under ? `<div id="${id}-u" class="under" data-layout-allow-occlusion data-layout-allow-overlap>${under}</div>` : ''}
  <div class="tilt" style="transform:rotate(${tilt}deg)">
    <div id="${id}-b" class="tb" data-layout-allow-occlusion style="clip-path:${polyCss(poly)}">${qs}</div>
    ${flap ? `<div id="${id}-f" class="tf" data-layout-allow-overflow data-layout-allow-occlusion style="clip-path:${EMPTY}"></div>` : ''}
    ${count ? `<div id="${id}-n" class="cnt hid" data-layout-allow-occlusion>${count}</div><div id="${id}-q" class="cnt hid" data-layout-allow-occlusion>?</div>` : ''}
  </div>
</div>`;
}

function buildHtml() {
  const parts = [];

  /* ---- 컷 1: 주황 전면 ---- */
  const t1 = rowLayout(500, 150, 18, 24, 1364, 96);
  const g1 = `
<div id="g1" class="grp hid" data-hold>
  <div id="k1" class="kicker" style="left:96px;top:134px">${esc(heroKicker)}</div>
  <div id="k2" class="sub" style="left:96px;top:308px"><span id="k2a">${esc(TEXT.heroSub)}</span></div>
  ${t1.map((b) => tapeHtml(`a${b.i}`, b, { tilt: TILT[b.i], count: b.i + 1 })).join('\n')}
  <div id="askbox" class="askbox hid" style="left:1230px;top:130px;width:594px;height:310px"><span class="ask-lab">${esc(TEXT.askCountLab)}</span><span class="ask-big">${esc(TEXT.askCountBig)}</span></div>
  <div id="r2" class="rule" style="left:96px;top:848px;width:1728px"></div>
</div>`;
  parts.push(g1);

  /* ---- 컷 1 큰 글자(g0)와 스피커(hs): 컷 1·3이 같이 쓰는 스피커는 g1 밖에 둔다. 컷 1은 y 376, 컷 3은 y 524 ---- */
  const g0 = `
<div id="g0" class="grp">
  <div id="k0" class="row0" style="left:96px;top:118px"><span class="kicker0">${esc(TEXT.firstKicker)}</span><span class="sub0">${esc(TEXT.firstSub)}</span></div>
</div>
<div id="hs-wrap" class="abs" style="left:1524px;top:376px;z-index:10">${buildBraunSpeakerSvg('hs', { size: 300 })}</div>`;
  parts.push(g0);

  /* ---- 컷 2·3: 큰 테이프 한 장과 보기 두 장 ---- */
  const bigW = 900;
  const bigH = 260;
  const bigBox = { x: STAGE.x + Math.round((STAGE.w - bigW) / 2), y: 288, w: bigW, h: bigH }; // 처음부터 이 자리(카드 위)
  const cardW = 560;
  const cardY = 584;
  const cardH = 262;
  const cardX = [STAGE.x, STAGE.x + STAGE.w - cardW];
  const g23 = `
<div id="g23" class="grp" style="clip-path:inset(${STAGE_CLIP})">
  <div id="bigwrap" class="abs" style="left:0;top:0;width:0;height:0">
    ${tapeHtml('big', bigBox, { under: '<span class="big-spy">SPY</span>', tilt: -1.2, flap: true, qs: '<span id="big-q" class="tq big">?</span>' })}
  </div>
  <div id="cardA" class="card" style="left:${cardX[0]}px;top:${cardY}px;width:${cardW}px;height:${cardH}px"><span class="card-ko">${esc(TEXT.cardA)}</span><span id="qA" class="card-q">?</span><div id="ringA" class="cring"></div></div>
  <div id="cardB" class="card" style="left:${cardX[1]}px;top:${cardY}px;width:${cardW}px;height:${cardH}px"><span class="card-ko">${esc(TEXT.cardB)}</span><span id="qB" class="card-q">?</span><div id="ringB" class="cring"></div></div>
  <div id="same" class="same hid" style="left:${STAGE.x + STAGE.w / 2 - 94}px;top:${cardY + cardH / 2 - 34}px">${esc(TEXT.same)}</div>
</div>`;
  parts.push(g23);

  /* ---- 컷 4·5: 먹선 선화 액자 + 바람 재기 ---- */
  const FR = { x: STAGE.x, y: STAGE.y, w: 900, h: 644 };
  const innerW = FR.w - 6;
  const innerH = FR.h - 6;
  const SC = 0.84; // 1360 기준 그림을 화면에 놓는 배율(손바닥 그림·휴지 그림 모두 같은 자리)
  const IMW = 1360 * SC;
  const IMH = 765 * SC;
  const IMX = Math.round(innerW / 2 - 677.5 * SC);
  const IMY = Math.round(innerH / 2 - 392.5 * SC);
  const lipX = Math.round(606 * SC + IMX);
  const lipY = Math.round(385 * SC + IMY);
  const restX = Math.round(757 * SC + IMX);
  const handX = Math.round(735 * SC + IMX);
  const pivX = Math.round(838 * SC);
  const pivY = Math.round(262 * SC);
  const hole = { x1: Math.round(745 * SC), x2: Math.round(965 * SC), y1: Math.round(285 * SC) };
  const holePoly = `polygon(0px 0px,${IMW}px 0px,${IMW}px ${IMH}px,${hole.x2}px ${IMH}px,${hole.x2}px ${hole.y1}px,${hole.x1}px ${hole.y1}px,${hole.x1}px ${IMH}px,0px ${IMH}px)`;
  const rectPolyCss = `polygon(${hole.x1}px ${hole.y1}px,${hole.x2}px ${hole.y1}px,${hole.x2}px ${IMH}px,${hole.x1}px ${IMH}px)`;
  // 날리는 그림의 휴지 조각: 오른쪽 팔끝(1130~1215, 285~335)은 빼고 휴지만 따로 돌린다(1360 기준 좌표)
  const fh = [[745, 285], [1130, 285], [1130, 335], [1215, 335], [1215, 765], [745, 765]].map(([x, y]) => [Math.round(x * SC), Math.round(y * SC)]);
  const fPts = (pts) => pts.map((q) => `${q[0]}px ${q[1]}px`).join(',');
  const fholePoly = `polygon(0px 0px,${IMW}px 0px,${IMW}px ${IMH}px,${fh[4][0]}px ${IMH}px,${fh[3][0]}px ${fh[3][1]}px,${fh[2][0]}px ${fh[2][1]}px,${fh[1][0]}px ${fh[1][1]}px,${fh[0][0]}px ${fh[0][1]}px,${fh[5][0]}px ${IMH}px,0px ${IMH}px)`;
  const frectPoly = `polygon(${fPts(fh)})`;
  const windX1 = lipX + 14;
  const windLenFull = restX - 6 - windX1;
  const windLenPalm = handX - 8 - windX1;
  const windY = [lipY - 30, lipY, lipY + 30];
  const cellX = 1030;
  const cellW = 430;
  const cellH = 310;
  const cellY = [216, 550];
  const cell = (key, ink, ko, valCol) => `
  <div id="cell-${key}" class="cell hid" style="left:${cellX}px;top:${cellY[key === 'pie' ? 0 : 1]}px;width:${cellW}px;height:${cellH}px">
    <div class="cell-head"><span class="cell-en">${key === 'pie' ? 'PIE' : 'SPY'}</span><span class="${ink}" id="bar-${key}">${key === 'pie' ? `<span class="b-txt">${esc(ko)}</span>` : `<span id="spy-old" class="b-txt">${esc(ko)}</span><span id="spy-strike" class="strike"></span><span id="spy-new" class="b-txt b-new hid">${esc(TEXT.cardB)}</span>`}</span></div>
    <div class="cell-mid"><span class="cell-lab">${esc(TEXT.ruler)}</span><span class="valslot"><span id="qv-${key}" class="cell-val orange hid${key === 'spy' ? ' big' : ''}">?</span><span id="val-${key}" class="cell-val ${valCol} hid">${wind[key].toFixed(2)}초</span></span></div>
    <div class="cell-ruler">${buildFrequencyRulerSvg(`needle-${key}`, { width: cellW, activePct: 0 })}<div class="ends"><span>0</span><span>${wind.scaleMaxSec}초</span></div></div>
  </div>`;
  const lbox = (n, ch, lab, labCls) => `
  <div id="lb${n}" class="lbox" style="left:${cellX}px;top:${cellY[n - 1]}px;width:${cellW}px;height:${cellH}px"><span class="lb-ch">${esc(ch)}</span><span id="lb${n}-t" class="lb-t ${labCls} hid">${esc(lab)}</span></div>`;
  const g4 = `
<div id="g4" class="grp hid" data-hold>
  <div id="frame" class="monocle-frame" style="left:${FR.x}px;top:${FR.y}px;width:${FR.w}px;height:${FR.h}px">
    ${buildMonocleBackdropSvg('c4', { width: innerW, height: innerH })}
    <img id="fr-palm" class="pic" data-layout-allow-overflow src="assets/images/ink-palm-mouth-cut.png" alt="" style="left:${IMX}px;top:${IMY}px;width:${IMW}px;height:${IMH}px">
    <img id="fr-rest" class="pic hid" data-layout-allow-overflow src="assets/images/ink-tissue-still-cut.png" alt="" style="left:${IMX}px;top:${IMY}px;width:${IMW}px;height:${IMH}px">
    <div id="fr-fbase" class="pic hid" data-layout-allow-overflow style="left:${IMX}px;top:${IMY}px;width:${IMW}px;height:${IMH}px;clip-path:${fholePoly};background:url('assets/images/ink-tissue-flutter-cut.png') 0 0/100% 100% no-repeat"></div>
    <div id="fr-fover" class="pic hid" data-layout-allow-overflow style="left:${IMX}px;top:${IMY}px;width:${IMW}px;height:${IMH}px;transform-origin:${pivX}px ${pivY}px"><div style="width:${IMW}px;height:${IMH}px;clip-path:${frectPoly};background:url('assets/images/ink-tissue-flutter-cut.png') 0 0/100% 100% no-repeat"></div></div>
    <div id="fr-base" class="pic hid" data-layout-allow-overflow style="left:${IMX}px;top:${IMY}px;width:${IMW}px;height:${IMH}px;clip-path:${holePoly};background:url('assets/images/ink-tissue-still-cut.png') 0 0/100% 100% no-repeat"></div>
    <div id="fr-over" class="pic hid" data-layout-allow-overflow style="left:${IMX}px;top:${IMY}px;width:${IMW}px;height:${IMH}px;transform-origin:${pivX}px ${pivY}px"><div style="width:${IMW}px;height:${IMH}px;clip-path:${rectPolyCss};background:url('assets/images/ink-tissue-still-cut.png') 0 0/100% 100% no-repeat"></div></div>
    <svg id="wind" class="windsvg" width="${innerW}" height="${innerH}" viewBox="0 0 ${innerW} ${innerH}" aria-hidden="true">
      ${windY.map((y, i) => `<line id="w${i}" x1="${windX1}" y1="${y}" x2="${windX1}" y2="${y}" stroke="${C.orange}" stroke-width="10" stroke-linecap="round" opacity="0"/>`).join('')}
    </svg>
    <div id="chips" class="chips hid"><span id="chipA" class="chip">${esc(TEXT.chipFly)}</span><span id="chipB" class="chip"><span id="chipB-q">${esc(TEXT.chipStay)}</span><span id="chipB-a" class="hid">${esc(TEXT.chipStayA)}</span></span></div>
  </div>
  ${lbox(1, TEXT.lbPa, TEXT.windYes, 'orange')}
  ${lbox(2, TEXT.lbPpa, TEXT.windNo, 'ink')}
  ${cell('pie', 'bar-orange', TEXT.barPie, 'orange')}
  ${cell('spy', 'bar-cream', TEXT.cardA, 'ink')}
</div>`;
  parts.push(g4);

  /* ---- 컷 7·8: 문장으로 돌아와 하나 뜯고 하나 남긴다 ---- */
  const t6 = rowLayout(296, 150, 18, 84, 1364, 96, 1.2);
  const wordHtml = (word) => esc(word).replace(/t/, '<span class="o">t</span>');
  const q80 = (i) => `<span id="b${i}-q" class="tq hid">?</span>`;
  const tapes6 = t6.map((b) => {
    if (b.i === S.odd) return tapeHtml(`b${b.i}`, b, { tilt: TILT[b.i], flap: true, qs: `${q80(b.i)}<span id="b${b.i}-Q" class="tq huge hid">?</span>` });
    return tapeHtml(`b${b.i}`, b, { tilt: TILT[b.i], flap: b.i === S.peeled, under: b.i === S.peeled ? `<span class="word">${wordHtml(b.word)}</span>` : '', qs: q80(b.i) });
  });
  const dimIdx = t6.filter((b) => b.i !== S.odd).map((b) => b.i);
  const pe = t6[S.peeled];
  const g6 = `
<div id="g6" class="grp hid" data-hold style="clip-path:inset(${STAGE_CLIP})">
  <div id="dimset" class="abs" style="left:0;top:0;width:${WIN_W}px;height:${WIN_H}px">
    ${dimIdx.map((i) => tapes6[i]).join('\n')}
    ${S.sSpots.map((i) => `<div id="hl${i}" class="hl hid" style="left:${t6[i].x - 10}px;top:${t6[i].y - 10}px;width:${t6[i].w + 20}px;height:${t6[i].h + 20}px"></div><div id="stag${i}" class="ntag orange hid" style="left:${t6[i].x - 4}px;top:${t6[i].y - 76}px">${esc(TEXT.sTag)}</div>`).join('\n')}
    <div id="wrow" class="abs" style="left:${pe.x}px;top:${pe.y + pe.h + 30}px;white-space:nowrap;display:flex;align-items:flex-start;gap:56px"><span id="oldw" class="word-low sm gray hid">${esc(TEXT.oldWord)}<span id="old-line" class="strike big" data-layout-ignore></span></span><span id="newbar" class="sound-bar sm hid">${esc(TEXT.newWord)}</span></div>
  </div>
  ${tapes6[S.odd]}
  <div id="hl${S.odd}" class="hl hid" style="left:${t6[S.odd].x - 10}px;top:${t6[S.odd].y - 10}px;width:${t6[S.odd].w + 20}px;height:${t6[S.odd].h + 20}px"></div><div id="stag${S.odd}" class="ntag orange hid" style="left:${t6[S.odd].x - 4}px;top:${t6[S.odd].y - 76}px">${esc(TEXT.oddTag)}</div>
</div>`;
  parts.push(g6);

  /* ---- 늘 보이는 것: 위 제목 줄·기계 열·자막 띠·진행 점·빈칸 표 ---- */
  const titleHtml = rich(TL.title, 'hook-accent');
  const onOrange = (c) => [1, 3, 6].some((n) => c.from >= cut(n).from - 1e-6 && c.to <= cut(n).to + 1e-6);
  const blankHtml = TL.blank.map((b, i) => `<div id="bt${i}" class="btab hid"><span class="bt-l">${esc(b.label)}</span><span class="bt-eq">=</span><span id="bt${i}-b" class="bt-box ${b.box === '?' ? 'q' : 'ans'}">${esc(b.box)}</span></div>`).join('\n');
  const chrome = `
<div id="orange" class="orange-bg hid"><div class="swiss-grid-bg on-orange" data-layout-ignore></div></div>
<div id="top" class="top">
  ${metaRow(pills)}
  <div id="title" class="hook-title hid">${titleHtml}</div>
</div>
<div id="mach" class="hid">
  <div class="mline" style="left:${MACH.x}px;top:216px;height:644px"></div>
  <div class="mhead" style="left:${MACH.x + 24}px;top:216px"><span class="on-air" data-layout-allow-occlusion><span id="ms-led" class="led-dot"></span>EN</span></div>
  <div class="dialwrap" data-layout-allow-overflow style="left:${MACH.x + MACH.w - 80}px;top:216px">${buildDialSvg('dial', { size: 80 })}</div>
  <div class="abs" style="left:${MACH.x + 24}px;top:376px">${buildBraunSpeakerSvg('ms', { size: 300 })}</div>
  <div class="abs" style="left:${MACH.x + 24}px;top:800px">${buildFrequencyRulerSvg('mneedle', { width: 300, activePct: 0 })}</div>
</div>
<div id="flash6" class="chapter-flash f6 hid"><div class="swiss-grid-bg on-orange" data-layout-ignore></div><div id="f6a" class="f6-line1 hid">${esc(TEXT.line1)}</div><div id="f6b" class="f6-line2 hid">${esc(TEXT.line2)}</div></div>
${TL.captions.map((c, i) => `<div id="cap${i}" class="caption-pill${onOrange(c) ? ' on-orange' : ''} hid">${rich(c.text, 'caption-hl')}</div>`).join('\n')}
<div id="bar-o" class="stepbar hid">${[0, 1, 2, 3, 4, 5].map((i) => `<span class="sdot on" style="left:${BAR.x0 + i * BAR.pitch}px"></span>`).join('')}<span class="slab on" style="left:${BAR.x0 + 6 * BAR.pitch + 12}px">${esc(TEXT.peelLabel(0))}</span></div>
<div id="bar" class="stepbar hid">${[0, 1, 2, 3, 4, 5].map((i) => `<span id="sd${i}" class="sdot" style="left:${BAR.x0 + i * BAR.pitch}px"></span>`).join('')}<span id="slab" class="slab" style="left:${BAR.x0 + 6 * BAR.pitch + 12}px">${esc(TEXT.peelLabel(0))}</span><span id="slab1" class="slab hid" style="left:${BAR.x0 + 6 * BAR.pitch + 12}px;color:var(--ink)">${esc(TEXT.peelLabel(1))}</span></div>
${blankHtml}`;
  return { groups: parts.join('\n'), chrome, t1, t6, bigBox, geo: { windX1, windLenFull, windLenPalm, windY, lipY, pivX, pivY } };
}

const CSS = `
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: ${WIN_W}px; height: ${WIN_H}px; overflow: hidden; background: var(--stone); color: var(--ink); font-family: 'IBM Plex Sans KR', sans-serif; -webkit-font-smoothing: antialiased; }
#root { position: relative; width: 100%; height: 100%; overflow: hidden; background: var(--stone); }
.scene { position: absolute; inset: 0; overflow: hidden; }
.abs { position: absolute; }
.hid { visibility: hidden; opacity: 0; }
.grp { position: absolute; inset: 0; z-index: 10; }
.orange-bg { position: absolute; inset: 0; z-index: 2; background: var(--orange); }
.orange-bg .swiss-grid-bg { position: absolute; inset: 0; }
.top { position: absolute; left: 96px; right: 96px; top: 40px; z-index: 30; display: flex; flex-direction: column; align-items: center; gap: 12px; }
.meta-row { width: 100%; display: flex; align-items: center; justify-content: space-between; padding-bottom: 10px; border-bottom: 3px solid var(--ink); }
.meta-tag, .meta-pill { font-family: 'Outfit', 'IBM Plex Sans KR', sans-serif; font-size: 40px; font-weight: 700; letter-spacing: 0.04em; color: var(--ink); white-space: nowrap; line-height: 1.2; }
.pills { position: relative; display: inline-block; width: 420px; height: 48px; }
.meta-pill { position: absolute; right: 0; top: 0; display: inline-flex; align-items: center; gap: 12px; letter-spacing: 0; }
.led-dot { display: inline-block; width: 22px; height: 22px; border-radius: 50%; background: var(--orange); }
.led-dot.dark { background: var(--ink); }
.hook-title { font-family: 'Gothic A1', 'IBM Plex Sans KR', sans-serif; font-size: 64px; font-weight: 900; letter-spacing: -0.03em; line-height: 1.14; color: var(--ink); white-space: nowrap; }
.hook-accent { color: var(--orange); }
.rule { position: absolute; height: 3px; background: var(--ink); }
.kicker { position: absolute; font-family: 'Gothic A1', 'IBM Plex Sans KR', sans-serif; font-size: 150px; font-weight: 900; letter-spacing: -0.04em; line-height: 1.08; color: var(--ink); white-space: nowrap; }
.sub { position: absolute; display: grid; font-family: 'Gothic A1', 'IBM Plex Sans KR', sans-serif; font-size: 120px; font-weight: 900; letter-spacing: -0.03em; line-height: 1.12; color: var(--cream); background: var(--ink); padding: 19px 36px 5px; white-space: nowrap; }
.tp { position: absolute; }
.tilt { position: absolute; inset: 0; }
.tb, .tf { position: absolute; inset: 0; }
.tb { background: var(--ink); display: flex; align-items: center; justify-content: center; }
.sub > span { grid-area: 1 / 1; justify-self: center; }
.row0 { position: absolute; display: flex; align-items: center; gap: 28px; white-space: nowrap; }
.kicker0 { font-family: 'Gothic A1', 'IBM Plex Sans KR', sans-serif; font-size: 124px; font-weight: 900; letter-spacing: -0.04em; line-height: 1.04; color: var(--ink); padding-top: 12px; }
.sub0 { font-family: 'Gothic A1', 'IBM Plex Sans KR', sans-serif; font-size: 120px; font-weight: 900; letter-spacing: -0.03em; line-height: 1.04; color: var(--cream); background: var(--ink); padding: 12px 32px 2px; }
.tq { font-family: 'Archivo Black', 'Outfit', sans-serif; font-size: 80px; line-height: 1; color: var(--cream); }
.tq.big { font-size: 130px; }
.tq.huge { font-size: 110px; }
.tb::after { content: ''; position: absolute; left: 0; right: 0; top: 34%; height: 3px; background: rgba(244,243,238,0.09); }
.tf { background: var(--graphite); transform-origin: 0 0; visibility: hidden; }
.under { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; visibility: hidden; }
.cnt { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; font-family: 'Archivo Black', 'Outfit', sans-serif; font-size: 88px; line-height: 1; color: var(--cream); }
.big-spy { font-family: 'Archivo Black', 'Outfit', sans-serif; font-size: 260px; line-height: 1; letter-spacing: -0.02em; color: var(--ink); }
.word { font-family: 'Outfit', 'IBM Plex Sans KR', sans-serif; font-size: 110px; font-weight: 800; letter-spacing: -0.02em; color: var(--ink); white-space: nowrap; }
.word .o, .o { color: var(--orange); }
.card { position: absolute; background: var(--cream); border: 3px solid var(--ink); display: flex; align-items: center; justify-content: space-between; padding: 0 32px; opacity: 0; }
.card-ko { font-family: 'Gothic A1', 'IBM Plex Sans KR', sans-serif; font-size: 132px; font-weight: 900; letter-spacing: -0.03em; white-space: nowrap; }
.card-q { width: 84px; height: 84px; border-radius: 50%; background: var(--ink); color: var(--cream); font-family: 'Outfit', sans-serif; font-size: 54px; font-weight: 800; display: flex; align-items: center; justify-content: center; }
.cring { position: absolute; inset: -3px; border: 8px solid var(--orange); visibility: hidden; }
.ntag { position: absolute; font-family: 'IBM Plex Sans KR', sans-serif; font-size: 44px; font-weight: 700; padding: 6px 22px; color: var(--cream); white-space: nowrap; z-index: 5; }
.ntag { line-height: 1.2; }
.ntag.orange { background: var(--orange); }
.ntag.ink { background: var(--ink); }
.same { position: absolute; width: 188px; text-align: center; background: var(--ink); color: var(--cream); font-family: 'IBM Plex Sans KR', sans-serif; font-size: 40px; font-weight: 700; padding: 14px 0; z-index: 6; }
.monocle-frame { position: absolute; z-index: 10; background: var(--cream); border: 3px solid var(--ink); overflow: hidden; }
.monocle-bg-layer { position: absolute; left: 0; top: 0; z-index: 4; pointer-events: none; }
.pic { position: absolute; z-index: 8; }
.windsvg { position: absolute; left: 0; top: 0; z-index: 9; }
.cell { position: absolute; border-top: 3px solid var(--ink); padding-top: 14px; z-index: 10; }
.cell-head { display: flex; align-items: center; justify-content: space-between; height: 84px; }
.cell-en { font-family: 'Archivo Black', 'Outfit', sans-serif; font-size: 76px; line-height: 1; letter-spacing: -0.02em; }
.bar-orange, .bar-cream { position: relative; display: inline-block; padding: 12px 26px 4px; font-family: 'Gothic A1', 'IBM Plex Sans KR', sans-serif; font-size: 56px; font-weight: 900; line-height: 1.1; white-space: nowrap; }
.bar-orange { background: var(--orange); color: var(--cream); }
.bar-cream { background: var(--cream); color: var(--ink); border: 3px solid var(--ink); }
.b-new { position: absolute; left: 26px; top: 12px; }
.strike { position: absolute; left: 0; top: 52%; height: 8px; width: 100%; background: var(--orange); transform-origin: left center; transform: scaleX(0); }
.strike.big { height: 12px; top: 47%; }
.cell-mid { display: flex; align-items: center; justify-content: space-between; height: 70px; margin-top: 18px; }
.cell-lab { font-family: 'IBM Plex Sans KR', sans-serif; font-size: 44px; font-weight: 700; color: var(--ink); }
.cell-val { font-family: 'Gothic A1', 'IBM Plex Sans KR', sans-serif; font-size: 60px; font-weight: 900; }
.cell-val.big { font-size: 88px; line-height: 1; }
.valslot { display: grid; }
.valslot > span { grid-area: 1 / 1; justify-self: end; align-self: center; }
.cell-val.orange { color: var(--orange); }
.cell-val.ink { color: var(--ink); }
.cell-ruler { position: relative; margin-top: 10px; }
.ends { display: flex; justify-content: space-between; font-family: 'Outfit', sans-serif; font-size: 40px; font-weight: 700; color: var(--graphite); margin-top: 6px; }
.word-low { position: relative; display: inline-block; font-family: 'Gothic A1', 'IBM Plex Sans KR', sans-serif; font-size: 120px; font-weight: 900; line-height: 1.1; color: var(--ink); white-space: nowrap; }
.word-low .gray, .gray { color: var(--graphite); }
.word-low.sm { font-size: 88px; }
.sound-bar.sm { font-size: 88px; padding: 18px 30px 0; }
.sound-bar { display: inline-block; background: var(--orange); color: var(--cream); font-family: 'Gothic A1', 'IBM Plex Sans KR', sans-serif; font-size: 120px; font-weight: 900; letter-spacing: -0.02em; line-height: 1.08; padding: 26px 40px 0; white-space: nowrap; }
.askbox { position: absolute; background: var(--cream); border: 3px solid var(--ink); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; z-index: 5; }
.ask-lab { font-family: 'IBM Plex Sans KR', sans-serif; font-size: 48px; font-weight: 700; line-height: 1.2; color: var(--ink); }
.ask-big { font-family: 'Archivo Black', 'Outfit', sans-serif; font-size: 150px; line-height: 1.05; color: var(--orange); white-space: nowrap; }
.lbox { position: absolute; background: var(--cream); border: 3px solid var(--ink); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; z-index: 10; }
.lb-ch { font-family: 'Gothic A1', 'IBM Plex Sans KR', sans-serif; font-size: 170px; font-weight: 900; line-height: 1; color: var(--ink); }
.lb-t { font-family: 'IBM Plex Sans KR', sans-serif; font-size: 48px; font-weight: 700; line-height: 1.2; white-space: nowrap; }
.lb-t.orange { color: var(--orange); }
.lb-t.ink { color: var(--ink); }
.chips { position: absolute; left: 424px; top: 536px; display: flex; gap: 18px; z-index: 11; }
.chip { display: inline-grid; background: var(--ink); color: var(--cream); font-family: 'IBM Plex Sans KR', sans-serif; font-size: 44px; font-weight: 700; line-height: 1.2; padding: 10px 24px; white-space: nowrap; }
.chip > span { grid-area: 1 / 1; justify-self: center; }
.btab { position: absolute; left: 96px; top: 900px; width: 400px; height: 124px; background: var(--cream); border: 3px solid var(--ink); display: flex; align-items: center; gap: 14px; padding: 0 16px; z-index: 26; }
.bt-l { flex: 1; font-family: 'IBM Plex Sans KR', sans-serif; font-size: 40px; font-weight: 700; line-height: 1.2; white-space: nowrap; color: var(--ink); }
.bt-eq { font-family: 'Outfit', sans-serif; font-size: 44px; font-weight: 800; color: var(--ink); }
.bt-box { width: 96px; height: 84px; display: flex; align-items: center; justify-content: center; font-family: 'Gothic A1', 'IBM Plex Sans KR', sans-serif; font-size: 46px; font-weight: 900; line-height: 1; color: var(--cream); }
.bt-box.q { background: var(--ink); }
.bt-box.ans { background: var(--orange); }
.chapter-flash.f6 { z-index: 22; flex-direction: column; gap: 56px; }
.f6-line1 { position: relative; font-family: 'Gothic A1', 'IBM Plex Sans KR', sans-serif; font-size: 170px; font-weight: 900; letter-spacing: -0.03em; line-height: 1.05; color: var(--ink); white-space: nowrap; }
.f6-line2 { position: relative; font-family: 'Gothic A1', 'IBM Plex Sans KR', sans-serif; font-size: 130px; font-weight: 900; letter-spacing: -0.03em; line-height: 1.08; color: var(--cream); background: var(--ink); padding: 24px 56px 0; white-space: nowrap; }
.hl { position: absolute; border: 6px solid var(--orange); z-index: 6; }
.mline { position: absolute; width: 2px; background: var(--hairline); }
.mhead { position: absolute; }
.on-air { display: inline-flex; align-items: center; gap: 12px; font-family: 'Outfit', sans-serif; font-size: 40px; font-weight: 700; line-height: 1.2; height: 80px; }
.dialwrap { position: absolute; }
.braun-speaker-svg { display: block; }
.spk-ring { transform-origin: center; transform-box: fill-box; }
#mach { position: absolute; inset: 0; z-index: 20; }
.caption-pill { position: absolute; left: 0; right: 0; margin: 0 auto; top: 884px; width: max-content; z-index: 25; background: var(--ink); color: var(--cream); font-family: 'IBM Plex Sans KR', sans-serif; font-size: 56px; font-weight: 700; letter-spacing: -0.02em; line-height: 1.2; padding: 18px 40px; text-align: center; white-space: nowrap; }
.caption-pill.on-orange { background: var(--cream); color: var(--ink); }
.caption-hl { color: var(--orange); }
.stepbar { position: absolute; left: 0; top: 0; width: ${WIN_W}px; height: 100%; z-index: 25; pointer-events: none; }
.sdot { position: absolute; top: ${BAR.y - BAR.dot / 2}px; width: ${BAR.dot}px; height: ${BAR.dot}px; border-radius: 50%; background: rgba(27,28,30,0.24); }
.sdot.on { background: var(--ink); }
.sdot.lit { background: var(--orange); }
.slab { position: absolute; top: ${BAR.y - 26}px; font-family: 'IBM Plex Sans KR', sans-serif; font-size: 40px; font-weight: 700; line-height: 52px; color: var(--graphite); white-space: nowrap; }
.slab.on { color: var(--ink); }
.chapter-flash { position: absolute; inset: 0; z-index: 40; background: var(--orange); display: flex; align-items: center; justify-content: center; }
.chapter-flash .swiss-grid-bg { position: absolute; inset: 0; }
.flash-label { position: relative; font-family: 'Gothic A1', 'IBM Plex Sans KR', sans-serif; font-size: 150px; font-weight: 900; color: var(--cream); background: var(--ink); padding: 20px 64px; white-space: nowrap; }
`;

/* =========================================================================
 * 5. 타임라인 줄 만들기
 * ========================================================================= */
function buildTimeline(layout, envs) {
  const { t1, t6, bigBox, geo } = layout;
  const [, c2, c3, c4, c5, c6, c7, c8] = TL.cuts;

  // 시작 상태
  set('#dial', { rotation: TL.cuts[0].dialDeg, svgOrigin: '34 34' }, 0);
  const needleX = (n) => +((300 * (3 + 3 * (n - 1))) / 28).toFixed(1);
  set('#mneedle', { x: needleX(2) }, 0);
  for (const pre of ['hs', 'ms']) {
    for (let r = 0; r < 7; r += 1) set(`#${pre}-ring-${r}`, { opacity: +(0.3 + (7 - r) * 0.08).toFixed(3) }, 0);
  }
  set('#hs-led', { opacity: 0.25, scale: 0.85 }, 0);
  set('#ms-led', { opacity: 0.25, scale: 0.85 }, 0);

  // 빈칸 표: 시간표의 때마다 새 줄로 바뀐다. 답이 찍힌 줄은 칸이 12fps로 한 번 강조된다.
  TL.blank.forEach((b, i) => {
    if (i > 0) hide(`#bt${i - 1}`, b.at);
    show(`#bt${i}`, b.at);
    if (b.box !== '?') {
      set(`#bt${i}-b`, { scale: 1.35 }, b.at);
      set(`#bt${i}-b`, { scale: 1.15 }, b.at + F);
      set(`#bt${i}-b`, { scale: 1 }, b.at + 2 * F);
    }
  });

  /* ---- 컷 1 ---- 고르기: 주황 전면, 큰 글자 한 줄·테이프·?·카드. 첫 프레임부터 전부 보인다(첫 0.28초만 큰 글자가 아래서 올라앉는다). */
  show('#orange', 0);
  set('#k0', { y: 10 }, 0);
  to('#k0', { y: 0 }, 0, D.long, EASE.emph);
  bump('#big', ev.spy1.at, 14);
  bump('#big', ev.spy2.at, 14);
  to('#cardA', { opacity: 1 }, E(1, 'card1'), D.medium, steps(D.medium));
  to('#cardB', { opacity: 1 }, E(1, 'card2'), D.medium, steps(D.medium));

  // 컷 1 → 2: 주황이 걷히고 큰 글자·스피커가 사라지며 제목 줄·기계 열이 나온다. 테이프와 카드는 그대로 이어진다.
  to('#orange', { autoAlpha: 0 }, c2.from, D.short, 'steps(2)');
  hide('#g0', c2.from);
  hide('#hs-wrap', c2.from);
  show('#title', c2.from);
  show('#mach', c2.from);

  // 위 메타 줄의 이름표와 기계 다이얼·눈금자 (컷마다 한 칸)
  TL.cuts.forEach((c) => {
    if (c.n > 1) {
      hide(`#pill${c.n - 1}`, c.from);
      show(`#pill${c.n}`, c.from);
      to('#dial', { rotation: c.dialDeg }, c.from, D.medium, steps(D.medium));
      if (c.n > 2) to('#mneedle', { x: needleX(c.n) }, c.from, D.medium, steps(D.medium));
    }
  });

  // 자막 띠
  TL.captions.forEach((c, i) => {
    show(`#cap${i}`, c.from);
    if (i < TL.captions.length - 1) hide(`#cap${i}`, c.to);
  });

  /* ---- 컷 2 ---- 뜯기: SPY가 드러나고 카드 둘은 답이 안 나온 채 남는다 */
  peel({ id: 'big', w: bigBox.w, h: bigBox.h, poly: tapePoly(bigBox.w, bigBox.h), start: 'bl', k: 0.3, t0: E(2, 'peel'), prog: [0.1, 0.26, 0.44, 0.62, 0.8, 1.0], fly: [[0, -900]] });
  bump('#big-u', ev.spy3.at, 14);
  // know: 왼쪽 카드 한 번 강조
  show('#ringA', E(2, 'know'));
  hide('#ringA', E(2, 'know') + D.long);
  bump('#cardA', E(2, 'know'), 10);
  show('#same', E(2, 'tagSame'));
  bump('#big-u', E(2, 'seeLetters'), 14);
  // differ: 두 카드 테두리가 왼·오·왼·오 번갈아 주황(0.4초씩), 끝에는 둘 다 물음표가 주황으로 남는다
  for (let i = 0; i < 4; i += 1) {
    const tm = E(2, 'differ') + i * 0.4;
    const on = i % 2 === 0 ? 'A' : 'B';
    const off = i % 2 === 0 ? 'B' : 'A';
    show(`#ring${on}`, tm);
    hide(`#ring${off}`, tm);
  }
  hide('#ringA', E(2, 'differ') + 1.6);
  hide('#ringB', E(2, 'differ') + 1.6);
  set('#qA', { backgroundColor: C.orange }, E(2, 'differ') + 1.6);
  set('#qB', { backgroundColor: C.orange }, E(2, 'differ') + 1.6);

  /* ---- 컷 3 ---- 듣기: 주황 전면, 여섯 테이프(g1). g23·제목 줄·기계 열은 숨긴다. */
  set('#orange', { autoAlpha: 1 }, c3.from);
  hide('#g23', c3.from);
  hide('#title', c3.from);
  hide('#mach', c3.from);
  show('#g1', c3.from);
  show('#bar-o', c3.from);
  set('#hs-wrap', { autoAlpha: 1, top: 524 }, c3.from);
  set('#k1', { y: 10 }, c3.from);
  to('#k1', { y: 0 }, c3.from, D.long, EASE.emph);
  set('#k2', { x: -18 }, c3.from);
  to('#k2', { x: 0 }, c3.from + 0.05, D.long, EASE.emph);
  S.bump.forEach((b, i) => bump(`#a${i}`, ev.sent1.at + b));
  c3.events.count.forEach((tc, i) => {
    set(`#a${i}-n`, { autoAlpha: 1, scale: 1.3 }, tc);
    to(`#a${i}-n`, { scale: 1 }, tc, D.short, 'steps(2)');
    bump(`#a${i}`, tc, 8);
  });
  // "이렇게 덮으면"에 테이프가 차례로 눌리고, 소리를 들려주는 때에 검은 상자가 한 번 눌린다
  c3.events.cover.forEach((tc, i) => bump(`#a${i}`, tc, 10));
  set('#k2', { transformOrigin: '0% 50%' }, 0);
  [0.94, 0.97, 1].forEach((v, i) => set('#k2', { scale: v }, c3.events.listen + i * F));
  // 들린 단어 ? / 6
  set('#askbox', { autoAlpha: 1, scale: 1.08, transformOrigin: '50% 50%' }, c3.events.askCount);
  to('#askbox', { scale: 1 }, c3.events.askCount, D.medium, steps(D.medium));
  // 놓친 단어: 테이프 숫자가 1→6 차례로 ?로 바뀐다
  for (let i = 0; i < 6; i += 1) {
    const tm = c3.events.missed + i * 0.15;
    hide(`#a${i}-n`, tm);
    set(`#a${i}-q`, { autoAlpha: 1, scale: 1.3 }, tm);
    to(`#a${i}-q`, { scale: 1 }, tm, D.short, 'steps(2)');
  }
  // 컷 3 이름표 점: 소리가 날 때 깜빡(컷 1 점은 파동 함수가 한다)
  set('#hs3-led', { opacity: 0.25, scale: 0.85 }, 0);
  envs.filter((e) => e.at >= c3.from && e.at < c4.from).forEach((e) => {
    e.rms.forEach((v, i) => {
      if (i % 2) return;
      set('#hs3-led', { opacity: v > 0.12 ? 1 : 0.35, scale: v > 0.12 ? 1.18 : 0.9 }, e.start + i / 30);
    });
    set('#hs3-led', { opacity: 0.35, scale: 1 }, e.start + e.rms.length / 30 + 0.08);
  });

  // 컷 3 → 4: 주황이 걷히고 테이프 여섯 장이 아래 진행 점으로 줄어들며 떨어진다
  const t = c4.from;
  to('#orange', { autoAlpha: 0 }, t, D.short, 'steps(2)');
  hide('#g1', t + D.long + 0.1);
  hide('#bar-o', t + D.long + 0.02);
  show('#bar', t + D.long + 0.02);
  show('#title', t);
  show('#mach', t);
  t1.forEach((b, i) => {
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const dx = BAR.x0 + i * BAR.pitch + BAR.dot / 2 - cx;
    const dy = BAR.y - cy;
    to(`#a${i}`, { x: dx, y: dy, scaleX: +(BAR.dot / b.w).toFixed(3), scaleY: +(BAR.dot / b.h).toFixed(3) }, t + i * 0.02, D.long, steps(D.long));
  });
  hide('#askbox', t); // 제목 줄을 가리지 않게 주황이 걷히기 시작할 때 함께 사라진다
  hide('#hs-wrap', t + 0.12);
  hide('#r2', t);
  hide('#k1', t);
  hide('#k2', t);

  /* ---- 컷 4 ---- 손 대 보기 */
  show('#g4', c4.from + D.long + 0.1); // 테이프가 다 떨어진 뒤
  set('#lb1', { opacity: 0.28 }, 0);
  set('#lb2', { opacity: 0.28 }, 0);
  const MODES = { rest: ['#fr-rest'], rswing: ['#fr-base', '#fr-over'], fswing: ['#fr-fbase', '#fr-fover'] };
  const setMode = (tt, mode) => {
    Object.entries(MODES).forEach(([k, ids]) => ids.forEach((id) => (k === mode ? show(id, tt) : hide(id, tt))));
  };
  const swing = (tt, mode, deg) => {
    setMode(tt, mode);
    if (mode === 'rswing') set('#fr-over', { rotation: deg }, tt);
    if (mode === 'fswing') set('#fr-fover', { rotation: deg }, tt);
  };
  const restFrame = (tt) => setMode(tt, 'rest');
  set('#fr-over', { transformOrigin: `${geo.pivX}px ${geo.pivY}px` }, 0);
  set('#fr-fover', { transformOrigin: `${geo.pivX}px ${geo.pivY}px` }, 0);
  const windFrames = (t0, fracs, len) => {
    fracs.forEach((fr, i) => {
      [0, 1, 2].forEach((li) => {
        const k = li === 1 ? 1 : 0.8;
        set(`#w${li}`, { attr: { x2: +(geo.windX1 + len * fr * k).toFixed(1), opacity: fr > 0 ? 1 : 0 } }, t0 + i * F);
      });
    });
  };
  // 손 바람: 입술에서 손바닥 앞까지 주황 3줄(12fps)
  const palmFull = [0.35, 0.8, 1, 1, 1, 0.85, 0.5, 0];
  const palmShort = [0.2, 0.2, 0.2, 0.2, 0.1, 0];
  windFrames(c4.events.saPa, palmFull, geo.windLenPalm);
  windFrames(c4.events.saPpa, palmShort, geo.windLenPalm);
  windFrames(c4.events.windOnly, palmFull, geo.windLenPalm);
  to('#lb1', { opacity: 1 }, c4.events.saPa, D.medium, steps(D.medium));
  to('#lb2', { opacity: 1 }, c4.events.saPpa, D.medium, steps(D.medium));
  show('#lb1-t', c4.events.windOnly);
  show('#lb2-t', c4.events.windOnly);

  /* ---- 컷 5 ---- 휴지 대 보기 */
  hide('#fr-palm', c5.events.tissueIn);
  restFrame(c5.events.tissueIn);
  const pulse = (t0, seq, windSeq, len) => {
    seq.forEach(([mode, deg], i) => {
      const tt = t0 + i * F;
      if (mode === 'rest') restFrame(tt);
      else swing(tt, mode, deg);
    });
    windFrames(t0, windSeq, len);
  };
  const lenPie = geo.windLenFull * (wind.pie / wind.pie);
  const lenSpy = geo.windLenFull * (wind.spy / wind.pie);
  // 한 번 불 때 9칸(12fps): 가만 휴지가 바람 쪽으로 -6° → 날린 그림이 붙은 채 0·-5·+3·-4·+2° → 가만 휴지 -6·+3·0° (CSS 음수 = 오른쪽으로 날림)
  const pieSeq = [['rswing', -6], ['fswing', 0], ['fswing', -5], ['fswing', 3], ['fswing', -4], ['fswing', 2], ['rswing', -6], ['rswing', 3], ['rswing', 0]];
  const pieWind = [0.45, 1, 1, 0.9, 0.9, 0.75, 0.55, 0.3, 0];
  const spySeq = [['rswing', -1.2], ['rswing', 0.6], ['rswing', -0.8], ['rest', 0]];
  const spyWind = [1, 1, 0.5, 0];
  [ev.pie1.at, ev.pie2.at].forEach((tp) => restFrame(tp + pieSeq.length * F));
  pulse(ev.pie1.at, pieSeq, pieWind, lenPie);
  pulse(ev.pie2.at, pieSeq, pieWind, lenPie);
  pulse(ev.spy4.at, spySeq, spyWind, lenSpy);
  pulse(ev.spy5.at, spySeq, spyWind, lenSpy);
  // 오른쪽: 손 대 보기의 답 칸 → PIE 칸(pieCell) → SPY 칸(askFly)
  hide('#lb1', c5.events.pieCell);
  hide('#lb2', c5.events.pieCell);
  show('#cell-pie', c5.events.pieCell);
  show('#qv-pie', c5.events.pieCell);
  to('#needle-pie', { x: +(430 * (wind.pie / wind.scaleMaxSec)).toFixed(1) }, ev.pie1.at, D.medium, steps(D.medium));
  hide('#qv-pie', ev.pie1.at + D.medium);
  show('#val-pie', ev.pie1.at + D.medium);
  show('#cell-spy', c5.events.askFly);
  set('#qv-spy', { autoAlpha: 1, scale: 1.3, transformOrigin: '100% 50%' }, c5.events.askFly);
  to('#qv-spy', { scale: 1 }, c5.events.askFly, D.short, 'steps(2)');
  // 액자 안 아래 두 칸 "날릴까?" "안 날릴까?"가 spy4 직전까지 천천히 번갈아 강조된다
  show('#chips', c5.events.askFly);
  for (let i = 0; ; i += 1) {
    const tm = c5.events.askFly + i * 0.6;
    if (tm >= ev.spy4.at - 0.05) break;
    set('#chipA', { backgroundColor: i % 2 === 0 ? C.orange : C.ink }, tm);
    set('#chipB', { backgroundColor: i % 2 === 0 ? C.ink : C.orange }, tm);
  }
  // spy4: 휴지는 거의 안 움직이고 "안 날릴까?"가 주황 "안 날림"으로, 다른 칸은 사라지고, 숫자가 찍힌다
  hide('#chipA', ev.spy4.at);
  set('#chipB', { backgroundColor: C.orange }, ev.spy4.at);
  hide('#chipB-q', ev.spy4.at);
  show('#chipB-a', ev.spy4.at);
  to('#needle-spy', { x: +(430 * (wind.spy / wind.scaleMaxSec)).toFixed(1) }, ev.spy4.at, D.medium, steps(D.medium));
  hide('#qv-spy', ev.spy4.at + D.medium);
  show('#val-spy', ev.spy4.at + D.medium);
  // noWind: 그 숫자가 한 번 강조
  set('#val-spy', { transformOrigin: '100% 50%' }, 0);
  set('#val-spy', { scale: 1.3 }, c5.events.noWind);
  set('#val-spy', { scale: 1.15 }, c5.events.noWind + F);
  set('#val-spy', { scale: 1 }, c5.events.noWind + 2 * F);
  // toPpa: SPY 칸의 "스파이"에 줄이 그어지고 "스빠이"로
  to('#spy-strike', { scaleX: 1 }, c5.events.toPpa, D.long, steps(D.long));
  show('#spy-new', c5.events.toPpa + D.long);
  hide('#spy-old', c5.events.toPpa + D.long);
  set('#spy-strike', { scaleX: 0 }, c5.events.toPpa + D.long);
  hide('#g4', c5.to);

  /* ---- 컷 6 ---- 주황 전면 한 줄 답(자막 띠·빈칸 표·진행 점은 남는다) */
  set('#flash6', { autoAlpha: 1 }, c6.from);
  set('#slab', { color: C.ink }, c6.from); // 주황 바탕에서 진행 글자가 또렷하게
  set('#slab', { color: C.graphite }, c7.from);
  hide('#title', c6.from);
  set('#f6a', { autoAlpha: 1, y: 14 }, c6.events.line1);
  to('#f6a', { y: 0 }, c6.events.line1, D.long, EASE.emph);
  set('#f6b', { autoAlpha: 1, y: 14 }, c6.events.line2);
  to('#f6b', { y: 0 }, c6.events.line2, D.long, EASE.emph);

  /* ---- 컷 7 ---- 문장으로 돌아와 모두 물음표, S 뒤 두 곳, 하나 뜯기 */
  to('#flash6', { autoAlpha: 0 }, c7.from, D.short, 'steps(2)');
  show('#title', c7.from);
  show('#g6', c7.from);
  for (let i = 0; i < 6; i += 1) {
    set(`#b${i}-q`, { autoAlpha: 1, scale: 1.3 }, c7.events.askWhere);
    to(`#b${i}-q`, { scale: 1 }, c7.events.askWhere, D.short, 'steps(2)');
  }
  S.sSpots.forEach((i, k) => {
    show(`#hl${i}`, c7.events.markS[k]);
    show(`#stag${i}`, c7.events.markS[k]);
  });
  for (let i = 0; i < 6; i += 1) {
    if (!S.sSpots.includes(i)) hide(`#b${i}-q`, c7.events.markS[0]);
  }
  const pe = t6[S.peeled];
  peel({ id: `b${S.peeled}`, w: pe.w, h: pe.h, poly: tapePoly(pe.w, pe.h), start: 'bl', k: 0.3, t0: c7.events.peel, prog: [0.1, 0.26, 0.44, 0.62, 0.8, 1.0], fly: [[80, -40], [190, -100]] });
  set('#sd0', { backgroundColor: C.orange }, c7.events.peel);
  hide('#slab', c7.events.peel);
  show('#slab1', c7.events.peel);
  show('#oldw', c7.events.oldWord);
  to('#old-line', { scaleX: 1 }, c7.events.strikeOld, D.long, steps(D.long));
  show('#newbar', c7.events.newWord);

  /* ---- 컷 8 ---- 나머지는 옅어지고 둘째 테이프만 남아 "S도 없는데 왜?" */
  to('#dimset', { opacity: 0.28 }, c8.events.dim, D.medium, steps(D.medium));
  show(`#hl${S.odd}`, c8.events.mark2);
  show(`#stag${S.odd}`, c8.events.mark2);
  set(`#b${S.odd}-Q`, { autoAlpha: 1, scale: 1.4, transformOrigin: '50% 50%' }, c8.events.mark2);
  set(`#b${S.odd}-Q`, { scale: 1.15 }, c8.events.mark2 + F);
  set(`#b${S.odd}-Q`, { scale: 1 }, c8.events.mark2 + 2 * F);
  const nx = t6[S.odd];
  const kN = 0.06;
  const pEnd = LIFT_PX / (nx.w + kN * nx.h); // 맨 아래 끝에서 왼쪽 LIFT_PX만큼만 들린다(밑글자는 아예 없다)
  peel({ id: `b${S.odd}`, w: nx.w, h: nx.h, poly: tapePoly(nx.w, nx.h), start: 'bl', k: kN, t0: c8.events.lift2, prog: [0.25, 0.5, 0.8, 1].map((q) => +(pEnd * q).toFixed(4)), fly: [], revealUnder: false });

  // 스피커 파동: 영어 소리만 (컷 1 히어로 스피커 / 이후 기계 열 스피커)
  const pulse2 = [];
  envs.forEach((e) => {
    const pre = e.at < c2.from || (e.at >= c3.from && e.at < c4.from) ? 'hs' : 'ms';
    pulse2.push(`wireBraunSpeaker(${JSON.stringify(pre)}, ${T3(e.at)}, ${JSON.stringify({ start: e.start, rms: e.rms })});`);
  });
  return { pulse2 };
}

/* =========================================================================
 * 6. index.html 쓰기
 * ========================================================================= */
function writeIndex(layout, envs, tlLines) {
  const html = `<!doctype html>
<html lang="ko" data-resolution="landscape">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=${WIN_W}, height=${WIN_H}">
<title>EP45 롱폼 첫 1분 4차 초벌 — 다 아는 단어 6개, 왜 안 들릴까?</title>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
<style>
${buildBrandFontFaceCss('assets/fonts')}
${buildBrandTokenCss()}
${CSS}
</style>
</head>
<body>
<div id="root" data-composition-id="main" data-width="${WIN_W}" data-height="${WIN_H}" data-fps="${TL.fps}" data-duration="${DUR}">

  <section id="scene-main" class="scene clip" data-start="0" data-duration="${DUR}" data-track-index="1">
    <div class="swiss-grid-bg" data-layout-ignore></div>
${layout.chrome}
${layout.groups}
  </section>

  <audio id="mix" src="rough/mix-v4.wav" data-start="0.000" data-duration="${DUR.toFixed(3)}" data-volume="1.0" data-track-index="2"></audio>
</div>
<script>
window.__timelines = window.__timelines || {};
const tl = gsap.timeline({ paused: true });
const totalDur = ${DUR};

${buildMotionTokenScript()}
${buildSpeakerPulseScript()}

${tlLines.join('\n')}

${tlLines.pulse2.join('\n')}

tl.set('#root', { attr: { 'data-ready': '1' } }, totalDur);
window.__timelines['main'] = tl;
</script>
</body>
</html>
`;
  writeFileSync(join(EP, 'index.html'), html, 'utf8');
  return html;
}

/* =========================================================================
 * 7. 렌더 · 확인
 * ========================================================================= */
const CONTACT_TIMES = [0.0, 1.9, 3.7, 5.0, 6.4, 8.3, 10.5, 12.5, 14.7, 16.0, 18.0, 20.8, 23.0, 25.5, 27.0, 29.8, 33.5, 36.0, 38.0, 41.0, 44.0, 47.8, 50.5, 52.5, 56.0, 60.0, 62.5, 66.0, 70.5, 74.0];

function makeContact(mp4) {
  const dir = mkdtempSync(join(tmpdir(), 'ep45-contact-'));
  try {
    CONTACT_TIMES.forEach((t, i) => {
      const label = `${t.toFixed(1)}s`;
      runFF(['-ss', String(t), '-i', mp4, '-frames:v', '1', '-vf', `scale=384:216,drawtext=fontfile=assets/fonts/IBMPlexSansKR-Bold.ttf:text='${label}':x=w-tw-6:y=h-th-8:fontsize=22:fontcolor=white:box=1:boxcolor=black@0.7:boxborderw=4`, join(dir, `f${String(i).padStart(2, '0')}.png`)]);
    });
    runFF(['-framerate', '1', '-i', join(dir, 'f%02d.png'), '-vf', 'tile=5x6:padding=4:color=0x1B1C1E', '-frames:v', '1', '-q:v', '3', join(ROUGH, 'contact-v4.jpg')]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function main() {
  const t0 = Date.now();
  if (ARGS.includes('--contact')) {
    makeContact(join(ROUGH, 'ep45-rough-v4.mp4'));
    console.log('contact-v4.jpg 다시 만듦');
    return;
  }
  const fonts = syncBrandFonts(EP);
  const imgs = prepareImages();
  // 기계음·배경음은 임시 폴더에 새로 만든다(2차가 쓰는 assets/sfx·bgm을 건드리지 않는다). 배경음은 영상보다 길게.
  const sfxRoot = mkdtempSync(join(tmpdir(), 'ep45-sfx-'));
  let mix;
  try {
    generateBrandSfx(sfxRoot, { bgmDuration: Math.ceil(DUR) + 2 });
    mix = ARGS.includes('--skip-mix') ? null : buildMix(sfxRoot);
  } finally {
    rmSync(sfxRoot, { recursive: true, force: true });
  }
  const envs = enEnvelopes();
  const proto = buildHtml();
  const built = buildTimeline(proto, envs);
  const lines = L.slice();
  lines.pulse2 = built.pulse2;
  const html = writeIndex(proto, envs, lines);
  const spec = checkBrandV1Spec({ html });
  console.log(JSON.stringify({
    fonts: fonts.files.length,
    images: imgs,
    mix: mix ? { file: 'rough/mix-v4.wav', peakBefore: +mix.peakBefore.toFixed(3), peakAfter: +mix.peakAfter.toFixed(3), finalStats: mix.finalStats, lufs: mix.lufsByLang, gain: mix.gainByLang } : 'skipped(--skip-mix)',
    indexBytes: html.length,
    spec,
    sec: +((Date.now() - t0) / 1000).toFixed(1),
  }, null, 1));
  if (!spec.ok) process.exitCode = 1;
  if (ARGS.includes('--render')) {
    const out = join(ROUGH, 'ep45-rough-v4.mp4');
    const r = spawnSync('npx', ['hyperframes', 'render', '.', '--output', out, '--quality', 'draft', '--fps', String(TL.fps)], { cwd: EP, stdio: 'inherit', shell: true });
    if (r.status !== 0) { process.exitCode = 1; return; }
    makeContact(out);
  }
}

main();
