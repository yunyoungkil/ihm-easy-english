// EP38 실측 오디오(KO 36덩어리 + EN 15단어 + SFX 9종)로
// 0.001초 정밀 타임라인(assets/timeline.json), 음성 마스터(voice-master.wav),
// 효과음 마스터(sfx-master.wav), 한국어 자막(subtitles-ko.srt)을 한 번에 생성한다.
// 사용: node videos/ep38-long-words-beats/scripts/build-timeline-and-audio.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const EP_DIR = resolve(HERE, '..');
const ASSETS = join(EP_DIR, 'assets');
const AUDIO_OUT = join(ASSETS, 'audio');
mkdirSync(AUDIO_OUT, { recursive: true });

const SR = 24000;

function readWavPcm(filePath) {
  const buf = readFileSync(filePath);
  let off = 12, sr = SR, dataStart = 44, dataSize = buf.length - 44;
  while (off + 8 <= buf.length) {
    const id = buf.toString('ascii', off, off + 4);
    const sz = buf.readUInt32LE(off + 4);
    if (id === 'fmt ') sr = buf.readUInt32LE(off + 12);
    if (id === 'data') { dataStart = off + 8; dataSize = sz; break; }
    off += 8 + sz + (sz % 2);
  }
  if (sr !== SR) throw new Error(`샘플레이트 불일치(${sr}Hz): ${filePath}`);
  const count = Math.floor(dataSize / 2);
  const out = new Float32Array(count);
  for (let i = 0; i < count; i += 1) out[i] = buf.readInt16LE(dataStart + i * 2) / 32768;
  return out;
}

function writeWavFromFloat(filePath, samples) {
  const pcm = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i += 1) {
    // Soft clip limiter at 0.96
    let v = samples[i];
    if (v > 0.96) v = 0.96 + 0.04 * Math.tanh((v - 0.96) * 10);
    if (v < -0.96) v = -0.96 + 0.04 * Math.tanh((v + 0.96) * 10);
    pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(SR, 24);
  header.writeUInt32LE(SR * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(pcm.length, 40);
  writeFileSync(filePath, Buffer.concat([header, pcm]));
}

function ensureMono24k(srcPath, cachePath) {
  if (!existsSync(cachePath)) {
    mkdirSync(dirname(cachePath), { recursive: true });
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', srcPath, '-ar', String(SR), '-ac', '1', '-c:a', 'pcm_s16le', cachePath]);
  }
  return readWavPcm(cachePath);
}

const koAudit = JSON.parse(readFileSync(join(ASSETS, 'ko-audit-data.json'), 'utf8'));
const enAudit = JSON.parse(readFileSync(join(ASSETS, 'en-audit-data.json'), 'utf8'));
const koById = Object.fromEntries(koAudit.items.map((x) => [x.id, x]));
const enById = Object.fromEntries(enAudit.items.map((x) => [x.id, x]));

const pcmCache = new Map();
const getKo = (id) => {
  if (!pcmCache.has(`ko:${id}`)) pcmCache.set(`ko:${id}`, readWavPcm(join(ASSETS, 'voice-ko-clean', `${id}.wav`)));
  return pcmCache.get(`ko:${id}`);
};
const getEn = (id) => {
  if (!pcmCache.has(`en:${id}`)) pcmCache.set(`en:${id}`, readWavPcm(join(ASSETS, 'voice-en-clean', `${id}.wav`)));
  return pcmCache.get(`en:${id}`);
};
const SFX_NAMES = ['pen-tap', 'marker-circle', 'clap-beat', 'thud-single', 'countdown-tick', 'stress-pop', 'split-crack', 'reveal-chime', 'paper-whoosh'];
const sfxPcm = Object.fromEntries(
  SFX_NAMES.map((name) => [name, ensureMono24k(join(ASSETS, 'sfx', `${name}.wav`), join(AUDIO_OUT, `_sfx_${name}_24k.wav`))]),
);

// 긴 한국어 문장을 1줄(28자 이내) 자막 조각으로 쪼개고 짧은 조각(10자 미만)은 인접 조각과 합친다.
function splitCaptionLines(text) {
  const rawSents = text.split(/(?<=[.?!])\s+/).map((s) => s.trim()).filter(Boolean);
  const raw = [];
  for (const s of rawSents) {
    if (s.length <= 30) { raw.push(s); continue; }
    const commaParts = s.split(/(?<=,)\s+/).map((p) => p.trim()).filter(Boolean);
    for (const cp of commaParts) {
      if (cp.length <= 30) { raw.push(cp); continue; }
      const words = cp.split(/\s+/);
      let cur = '';
      for (const w of words) {
        if (cur && (cur.length + 1 + w.length) > 28) {
          raw.push(cur);
          cur = w;
        } else {
          cur = cur ? `${cur} ${w}` : w;
        }
      }
      if (cur) raw.push(cur);
    }
  }
  // 너무 짧은 조각(10자 미만)은 인접 줄과 합쳐 1초 미만 깜빡임 방지 (단, 원래 1줄짜리 "두 개." 등은 유지)
  const merged = [];
  for (let i = 0; i < raw.length; i += 1) {
    const piece = raw[i];
    if (piece.length < 10 && i + 1 < raw.length && (piece.length + 1 + raw[i + 1].length) <= 34) {
      raw[i + 1] = `${piece} ${raw[i + 1]}`;
    } else if (piece.length < 10 && merged.length && (merged[merged.length - 1].length + 1 + piece.length) <= 34) {
      merged[merged.length - 1] = `${merged[merged.length - 1]} ${piece}`;
    } else {
      merged.push(piece);
    }
  }
  return merged;
}

// Whisper 단어 타임스탬프 기반 구간 매핑 (누적 글자 수 위치 → Whisper 세그먼트 보간)
function alignLinesToWhisper(lines, startGlobal, dur, segments) {
  const weights = lines.map((l) => Math.max(2, (l.match(/[가-힣0-9a-zA-Z]/g) || []).length));
  const totalW = weights.reduce((a, x) => a + x, 0);

  // Whisper 세그먼트 누적 문자 테이블 생성
  const segs = (segments || []).filter((s) => s.end > s.start);
  const wChars = segs.map((s) => Math.max(1, (s.text.match(/[가-힣0-9a-zA-Z]/g) || []).length));
  const wTotal = wChars.reduce((a, x) => a + x, 0);

  const timeAtRatio = (r) => {
    if (r <= 0) return 0;
    if (r >= 1) return dur;
    if (!segs.length || wTotal < 4) return r * dur;
    const target = r * wTotal;
    let acc = 0;
    for (let i = 0; i < segs.length; i += 1) {
      const next = acc + wChars[i];
      if (target <= next) {
        const frac = (target - acc) / wChars[i];
        return Math.min(dur, segs[i].start + frac * (segs[i].end - segs[i].start));
      }
      acc = next;
    }
    return dur;
  };

  const out = [];
  let accW = 0;
  for (let i = 0; i < lines.length; i += 1) {
    const sLocal = timeAtRatio(accW / totalW);
    accW += weights[i];
    const eLocal = i === lines.length - 1 ? dur : timeAtRatio(accW / totalW);
    out.push({
      start: +(startGlobal + sLocal).toFixed(3),
      end: +(startGlobal + Math.max(sLocal + 0.35, eLocal)).toFixed(3),
      text: lines[i],
    });
  }
  return out;
}

// 특정 어절/구절이 KO 덩어리 안에서 시작하는 로컬 시각(초) 탐색
function findPhraseTime(koId, phrase) {
  const item = koById[koId];
  if (!item) return 0;
  const idx = item.text.indexOf(phrase);
  if (idx < 0) return item.duration * 0.5;
  const before = (item.text.slice(0, idx).match(/[가-힣0-9]/g) || []).length;
  const total = Math.max(1, (item.text.match(/[가-힣0-9]/g) || []).length);
  const ratio = before / total;
  const segs = (item.segments || []).filter((s) => s.end > s.start);
  const wChars = segs.map((s) => Math.max(1, (s.text.match(/[가-힣0-9]/g) || []).length));
  const wTotal = wChars.reduce((a, x) => a + x, 0);
  if (!segs.length || wTotal < 4) return +(ratio * item.duration).toFixed(3);
  const target = ratio * wTotal;
  let acc = 0;
  for (let i = 0; i < segs.length; i += 1) {
    const next = acc + wChars[i];
    if (target <= next) {
      const frac = (target - acc) / wChars[i];
      return +Math.min(item.duration, segs[i].start + frac * (segs[i].end - segs[i].start)).toFixed(3);
    }
    acc = next;
  }
  return +(ratio * item.duration).toFixed(3);
}

const voiceEvents = []; // {t, end, kind:'ko'|'en', id, text, pcm, gain}
const sfxEvents = [];   // {t, end, id, pcm, gain}
const captions = [];    // {start, end, text, cutId}
const cuts = [];        // {id, index, chapter, start, end, duration, cues:{}}

let t = 0;
let curCut = null;

const beginCut = (id, index, chapter, chapterTitle = null) => {
  curCut = { id, index, chapter, chapterTitle, start: +t.toFixed(3), end: 0, duration: 0, cues: {} };
};
const endCut = (pad = 0.25) => {
  t += pad;
  curCut.end = +t.toFixed(3);
  curCut.duration = +(curCut.end - curCut.start).toFixed(3);
  cuts.push(curCut);
  curCut = null;
};
const addSfxAt = (atSec, name, gain = 0.55) => {
  const pcm = sfxPcm[name];
  sfxEvents.push({ t: +atSec.toFixed(3), end: +(atSec + pcm.length / SR).toFixed(3), id: name, pcm, gain });
};
const addKo = (id, { afterGap = 0.28, label = id, noCap = false } = {}) => {
  const pcm = getKo(id);
  const dur = pcm.length / SR;
  const start = t;
  const end = t + dur;
  const item = koById[id];
  voiceEvents.push({ t: +start.toFixed(3), end: +end.toFixed(3), kind: 'ko', id, text: item.text, pcm, gain: 1.0 });
  if (!noCap) {
    const lines = splitCaptionLines(item.text);
    const aligned = alignLinesToWhisper(lines, start, dur, item.segments);
    for (const c of aligned) captions.push({ ...c, cutId: curCut.id });
  }
  curCut.cues[label] = { start: +start.toFixed(3), end: +end.toFixed(3), dur: +dur.toFixed(3), localStart: +(start - curCut.start).toFixed(3) };
  t = end + afterGap;
  return curCut.cues[label];
};
const addEn = (id, { afterGap = 0.35, label = id, clapCount = 0 } = {}) => {
  const pcm = getEn(id);
  const dur = pcm.length / SR;
  const start = t;
  const end = t + dur;
  const item = enById[id];
  voiceEvents.push({ t: +start.toFixed(3), end: +end.toFixed(3), kind: 'en', id, text: item.word, pcm, gain: 1.0 });
  curCut.cues[label] = { start: +start.toFixed(3), end: +end.toFixed(3), dur: +dur.toFixed(3), localStart: +(start - curCut.start).toFixed(3), word: item.word };
  if (clapCount > 0) {
    for (let i = 0; i < clapCount; i += 1) {
      addSfxAt(start + (dur * (i + 0.15)) / clapCount, 'clap-beat', 0.38);
    }
  }
  t = end + afterGap;
  return curCut.cues[label];
};
const addCountdown = (sec, label = 'countdown', tickCount = null) => {
  const start = t;
  const end = t + sec;
  const ticks = tickCount ?? Math.round(sec);
  for (let i = 0; i < ticks; i += 1) {
    addSfxAt(start + i * (sec / ticks) + 0.08, 'countdown-tick', 0.44);
  }
  curCut.cues[label] = { start: +start.toFixed(3), end: +end.toFixed(3), dur: +sec.toFixed(3), localStart: +(start - curCut.start).toFixed(3) };
  t = end;
  return curCut.cues[label];
};

// ======================== 24컷 정밀 타임라인 조립 ========================

// --- 0장: 여는 장면 ---
// 컷 0: cut-00-hook (펜 5회 짚고 0.6초 멈춤 → 나레이션)
beginCut('cut-00-hook', 0, 0, '상자 뒷면에서 막힌 영어');
{
  const penTimes = [0.22, 0.56, 0.90, 1.24, 1.58];
  penTimes.forEach((pt) => addSfxAt(curCut.start + pt, 'pen-tap', 0.52));
  curCut.cues.penStall = { start: +(curCut.start + 1.58).toFixed(3), end: +(curCut.start + 2.18).toFixed(3), localStart: 1.58 };
  t += 0.45; // 첫 2글자 짚은 직후 바로 나레이션 진입 (0.45초 침묵 없이 훅 직진!)
  const c0 = addKo('k00', { afterGap: 0.32 });
  curCut.cues.stuckAt = +(c0.start + findPhraseTime('k00', '막혀 버리죠')).toFixed(3);
  curCut.cues.twelveAt = +(c0.start + findPhraseTime('k00', '열두 개')).toFixed(3);
}
endCut(0.2);

// 컷 1: cut-01-three-claps
beginCut('cut-01-three-claps', 1, 0);
{
  addSfxAt(curCut.start + 0.04, 'paper-whoosh', 0.35);
  addKo('k01a', { afterGap: 0.28 });
  addEn('en_instructions', { afterGap: 0.42, label: 'en1', clapCount: 3 });
  const c1b = addKo('k01b', { afterGap: 0.32 });
  curCut.cues.beatWordAt = +(c1b.start + findPhraseTime('k01b', '박자라고')).toFixed(3);
}
endCut(0.25);

// --- 1장: 글자 수 착시 퀴즈 ---
// 컷 2: cut-02-quiz
beginCut('cut-02-quiz', 2, 1, '글자 수 착시 퀴즈');
{
  addSfxAt(curCut.start + 0.04, 'paper-whoosh', 0.40);
  addKo('k02', { afterGap: 0.25 });
  addCountdown(3.0, 'quizWait', 3);
}
endCut(0.1);

// 컷 3: cut-03-quiz-answer
beginCut('cut-03-quiz-answer', 3, 1);
{
  addKo('k03a', { afterGap: 0.22 });
  addEn('en_banana', { afterGap: 0.38, label: 'enBanana', clapCount: 3 });
  addKo('k03b', { afterGap: 0.20 });
  const enStr = addEn('en_strengths', { afterGap: 0.35, label: 'enStrengths' });
  addSfxAt(enStr.start + 0.08, 'thud-single', 0.62);
  addKo('k03c', { afterGap: 0.35 });
}
endCut(0.2);

// 컷 4: cut-04-idea
beginCut('cut-04-idea', 4, 1);
{
  addSfxAt(curCut.start + 0.04, 'paper-whoosh', 0.35);
  addKo('k04a', { afterGap: 0.22 });
  addEn('en_idea', { afterGap: 0.35, label: 'enIdea', clapCount: 3 });
  const c4b = addKo('k04b', { afterGap: 0.35 });
  curCut.cues.swapToBeats = +(c4b.start + findPhraseTime('k04b', '글자 수랑')).toFixed(3);
  curCut.cues.laterHook = +(c4b.start + findPhraseTime('k04b', '이따가')).toFixed(3);
}
endCut(0.25);

// --- 2장: 첫째 걸음 · 모음 덩어리 세기 ---
// 컷 5: cut-05-vowels
beginCut('cut-05-vowels', 5, 2, '첫째 걸음: 모음 덩어리 세기');
{
  addSfxAt(curCut.start + 0.05, 'paper-whoosh', 0.40);
  const c5 = addKo('k05', { afterGap: 0.30 });
  curCut.cues.aeiouAt = +(c5.start + findPhraseTime('k05', '다섯 글자')).toFixed(3);
  curCut.cues.plusYAt = +(c5.start + findPhraseTime('k05', '와이도')).toFixed(3);
  addSfxAt(curCut.cues.plusYAt, 'marker-circle', 0.42);
}
endCut(0.2);

// 컷 6: cut-06-strawberry
beginCut('cut-06-strawberry', 6, 2);
{
  const c6a = addKo('k06a', { afterGap: 0.25 });
  const t1 = +(c6a.start + findPhraseTime('k06a', '하나')).toFixed(3);
  const t2 = +(c6a.start + findPhraseTime('k06a', '둘')).toFixed(3);
  const t3 = +(c6a.start + findPhraseTime('k06a', '셋')).toFixed(3);
  curCut.cues.circle1 = t1;
  curCut.cues.circle2 = t2;
  curCut.cues.circle3 = t3;
  addSfxAt(t1, 'marker-circle', 0.48);
  addSfxAt(t2, 'marker-circle', 0.48);
  addSfxAt(t3, 'marker-circle', 0.48);
  addEn('en_strawberry', { afterGap: 0.30, label: 'enStraw', clapCount: 3 });
  addKo('k06b', { afterGap: 0.32 });
}
endCut(0.2);

// 컷 7: cut-07-toothpaste
beginCut('cut-07-toothpaste', 7, 2);
{
  addSfxAt(curCut.start + 0.04, 'paper-whoosh', 0.35);
  const c7a = addKo('k07a', { afterGap: 0.22 });
  curCut.cues.ooAt = +(c7a.start + findPhraseTime('k07a', '묶어 줄게요')).toFixed(3);
  curCut.cues.aAt = +(c7a.start + findPhraseTime('k07a', '모음 덩어리')).toFixed(3);
  curCut.cues.muteEAt = +(c7a.start + findPhraseTime('k07a', '알파벳 이는')).toFixed(3);
  addSfxAt(curCut.cues.ooAt, 'marker-circle', 0.48);
  addSfxAt(curCut.cues.aAt, 'marker-circle', 0.42);
  addSfxAt(curCut.cues.muteEAt + 0.4, 'pen-tap', 0.45);
  addCountdown(2.0, 'toothWait', 2);
  const c7b = addKo('k07b', { afterGap: 0.22 });
  addSfxAt(c7b.start, 'reveal-chime', 0.45);
  addEn('en_toothpaste', { afterGap: 0.38, label: 'enTooth', clapCount: 2 });
}
endCut(0.25);

// --- 3장: 둘째 걸음 · 힘주는 박자 하나 ---
// 컷 8: cut-08-stress
beginCut('cut-08-stress', 8, 3, '둘째 걸음: 힘주는 박자 하나');
{
  addSfxAt(curCut.start + 0.05, 'paper-whoosh', 0.42);
  addKo('k08a', { afterGap: 0.28 });
  const slow = addEn('en_strawberry_slow', { afterGap: 0.42, label: 'enStrawSlow' });
  addSfxAt(slow.start, 'stress-pop', 0.46);
  const norm = addEn('en_strawberry', { afterGap: 0.35, label: 'enStrawNorm' });
  addSfxAt(norm.start, 'stress-pop', 0.42);
  addKo('k08b', { afterGap: 0.32 });
}
endCut(0.2);

// 컷 9: cut-09-instructions-count
beginCut('cut-09-instructions-count', 9, 3);
{
  addSfxAt(curCut.start + 0.04, 'paper-whoosh', 0.35);
  const c9 = addKo('k09', { afterGap: 0.32 });
  curCut.cues.endSAt = +(c9.start + findPhraseTime('k09', '맨 끝 에스')).toFixed(3);
  curCut.cues.tionAt = +(c9.start + findPhraseTime('k09', '네 글자 보이시죠')).toFixed(3);
  curCut.cues.boxAt = +(c9.start + findPhraseTime('k09', '네모 하나로')).toFixed(3);
  curCut.cues.dotsAt = +(c9.start + findPhraseTime('k09', '박자는 셋')).toFixed(3);
  addSfxAt(curCut.cues.boxAt, 'marker-circle', 0.44);
  addSfxAt(curCut.cues.dotsAt, 'reveal-chime', 0.42);
}
endCut(0.2);

// 컷 10: cut-10-instructions-stress
beginCut('cut-10-instructions-stress', 10, 3);
{
  addSfxAt(curCut.start + 0.04, 'paper-whoosh', 0.36);
  addKo('k10a', { afterGap: 0.22 });
  addCountdown(3.0, 'stressWait', 3);
  const enI = addEn('en_instructions', { afterGap: 0.26, label: 'enInst' });
  addSfxAt(enI.start + enI.dur * 0.26, 'stress-pop', 0.55);
  const c10b = addKo('k10b', { afterGap: 0.32 });
  curCut.cues.tipCardAt = +(c10b.start + findPhraseTime('k10b', '끝에 션이')).toFixed(3);
}
endCut(0.2);

// 컷 11: cut-11-conditioner
beginCut('cut-11-conditioner', 11, 3);
{
  addSfxAt(curCut.start + 0.04, 'paper-whoosh', 0.35);
  addKo('k11a', { afterGap: 0.22 });
  const enCond = addEn('en_conditioner', { afterGap: 0.30, label: 'enCond' });
  addSfxAt(enCond.start + enCond.dur * 0.24, 'stress-pop', 0.50);
  const c11b = addKo('k11b', { afterGap: 0.22 });
  curCut.cues.vacShowAt = +(c11b.start + findPhraseTime('k11b', '이 단어는요')).toFixed(3);
  addCountdown(3.0, 'vacWait', 3);
  const enVac = addEn('en_vacation', { afterGap: 0.25, label: 'enVac' });
  addSfxAt(enVac.start + enVac.dur * 0.30, 'reveal-chime', 0.48);
  addKo('k11c', { afterGap: 0.35 });
}
endCut(0.25);

// --- 4장: 셋째 걸음 · 어색하면 붙은 모음 따로 읽어 보기 ---
// 컷 12: cut-12-ingredients
beginCut('cut-12-ingredients', 12, 4, '셋째 걸음: 어색하면 붙은 모음 따로 읽어 보기');
{
  addSfxAt(curCut.start + 0.05, 'paper-whoosh', 0.42);
  const c12a = addKo('k12a', { afterGap: 0.25 });
  curCut.cues.threeCirclesAt = +(c12a.start + findPhraseTime('k12a', '셋이 나옵니다')).toFixed(3);
  curCut.cues.awkwardAt = +(c12a.start + findPhraseTime('k12a', '어색해요')).toFixed(3);
  curCut.cues.splitAt = +(c12a.start + findPhraseTime('k12a', '따로따로')).toFixed(3);
  addSfxAt(curCut.cues.threeCirclesAt, 'marker-circle', 0.44);
  addSfxAt(curCut.cues.splitAt, 'split-crack', 0.58);
  addEn('en_ingredients', { afterGap: 0.30, label: 'enIngr', clapCount: 4 });
  addKo('k12b', { afterGap: 0.32 });
}
endCut(0.2);

// 컷 13: cut-13-idea-again
beginCut('cut-13-idea-again', 13, 4);
{
  addSfxAt(curCut.start + 0.04, 'paper-whoosh', 0.36);
  addKo('k13a', { afterGap: 0.22 });
  const enId = addEn('en_idea', { afterGap: 0.28, label: 'enIdea2', clapCount: 3 });
  addSfxAt(enId.start, 'split-crack', 0.45);
  const c13b = addKo('k13b', { afterGap: 0.32 });
  addSfxAt(c13b.start + 0.5, 'reveal-chime', 0.42);
}
endCut(0.2);

// 컷 14: cut-13b-research
beginCut('cut-13b-research', 14, 4);
{
  addSfxAt(curCut.start + 0.04, 'paper-whoosh', 0.35);
  const c14 = addKo('k14', { afterGap: 0.35 });
  curCut.cues.barFillAt = +(c14.start + findPhraseTime('k14', '연구를 보면')).toFixed(3);
  curCut.cues.halfAt = +(c14.start + findPhraseTime('k14', '절반 정도')).toFixed(3);
  curCut.cues.recheckAt = +(c14.start + findPhraseTime('k14', '붙은 모음을')).toFixed(3);
}
endCut(0.25);

// --- 5장: 장바구니 직접 읽기 ---
// 컷 15: cut-14-basket
beginCut('cut-14-basket', 15, 5, '장바구니 직접 읽기');
{
  addSfxAt(curCut.start + 0.05, 'paper-whoosh', 0.42);
  addKo('k15', { afterGap: 0.30 });
}
endCut(0.15);

// 컷 16~18: 장바구니 1~3 (3초 비움 → 정답+음성 → 해설 → 음성+2.2초 따라 읽기)
const basketThree = [
  { id: 'cut-15-detergent', idx: 16, ko: 'k16', en: 'en_detergent' },
  { id: 'cut-15b-supplement', idx: 17, ko: 'k17', en: 'en_supplement' },
  { id: 'cut-15c-moisturizer', idx: 18, ko: 'k18', en: 'en_moisturizer' },
];
for (const b of basketThree) {
  beginCut(b.id, b.idx, 5);
  addSfxAt(curCut.start + 0.04, 'paper-whoosh', 0.35);
  t += 0.25;
  addCountdown(3.0, 'thinkWait', 3);
  addSfxAt(t, 'reveal-chime', 0.50);
  curCut.cues.revealAt = +t.toFixed(3);
  t += 0.18;
  addEn(b.en, { afterGap: 0.30, label: 'enReveal' });
  addKo(b.ko, { afterGap: 0.25 });
  addEn(b.en, { afterGap: 0.22, label: 'enRepeat' });
  const rStart = t;
  t += 2.2;
  curCut.cues.repeatWindow = { start: +rStart.toFixed(3), end: +t.toFixed(3), dur: 2.2, localStart: +(rStart - curCut.start).toFixed(3) };
  endCut(0.2);
}

// 컷 19: cut-16-pharmacy (3초 비움 → 정답+음성 → 해설 → 마무리 에코)
beginCut('cut-16-pharmacy', 19, 5);
{
  addSfxAt(curCut.start + 0.04, 'paper-whoosh', 0.35);
  t += 0.25;
  addCountdown(3.0, 'thinkWait', 3);
  addSfxAt(t, 'reveal-chime', 0.50);
  curCut.cues.revealAt = +t.toFixed(3);
  t += 0.18;
  addEn('en_pharmacy', { afterGap: 0.30, label: 'enReveal' });
  addKo('k19', { afterGap: 0.25 });
  addEn('en_pharmacy', { afterGap: 0.45, label: 'enEcho' });
}
endCut(0.25);

// --- 6장: 처음 단어로 돌아가기 + 한 장 정리 + 엔드 화면 ---
// 컷 20: cut-17-return
beginCut('cut-17-return', 20, 6, '처음 그 단어로');
{
  addSfxAt(curCut.start + 0.05, 'paper-whoosh', 0.42);
  addKo('k20', { afterGap: 0.28 });
  addEn('en_instructions', { afterGap: 0.55, label: 'enReturn', clapCount: 3 });
  addSfxAt(t - 0.15, 'reveal-chime', 0.45);
}
endCut(0.45);

// 컷 21: cut-18-refrigerator
beginCut('cut-18-refrigerator', 21, 6);
{
  addSfxAt(curCut.start + 0.04, 'paper-whoosh', 0.35);
  addKo('k21a', { afterGap: 0.25 });
  addEn('en_refrigerator', { afterGap: 0.35, label: 'enRefrig', clapCount: 5 });
  addKo('k21b', { afterGap: 0.38 });
}
endCut(0.25);

// 컷 22: cut-19-one-page (4초 무음 캡처 타임 → 댓글 질문 나레이션)
beginCut('cut-19-one-page', 22, 6);
{
  addSfxAt(curCut.start + 0.05, 'reveal-chime', 0.45);
  curCut.cues.captureWindow = { start: +t.toFixed(3), end: +(t + 4.0).toFixed(3), dur: 4.0, localStart: 0 };
  t += 4.0;
  addKo('k22', { afterGap: 0.45 });
}
endCut(0.35);

// 컷 23: cut-20-end (10초 끝 화면)
beginCut('cut-20-end', 23, 6);
{
  t += 10.0;
}
endCut(0);

const totalSeconds = +t.toFixed(3);
const totalSamples = Math.ceil(totalSeconds * SR);

// 1. Voice master (KO + EN only — for clean BGM carve!)
const voiceBuf = new Float32Array(totalSamples);
for (const ev of voiceEvents) {
  const s0 = Math.round(ev.t * SR);
  for (let i = 0; i < ev.pcm.length && s0 + i < totalSamples; i += 1) {
    voiceBuf[s0 + i] += ev.pcm[i] * ev.gain;
  }
}
writeWavFromFloat(join(AUDIO_OUT, 'voice-master.wav'), voiceBuf);

// 2. SFX master
const sfxBuf = new Float32Array(totalSamples);
for (const ev of sfxEvents) {
  const s0 = Math.round(ev.t * SR);
  for (let i = 0; i < ev.pcm.length && s0 + i < totalSamples; i += 1) {
    sfxBuf[s0 + i] += ev.pcm[i] * ev.gain;
  }
}
writeWavFromFloat(join(AUDIO_OUT, 'sfx-master.wav'), sfxBuf);

// 3. Chapters (for YouTube description)
const fmtMmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const chapters = cuts.filter((c) => c.chapterTitle).map((c) => ({ time: fmtMmss(c.start), start: c.start, title: c.chapterTitle }));

// 4. SRT 자막 파일 생성
const fmtSrt = (sec) => {
  const ms = Math.round(sec * 1000);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const r = ms % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(r).padStart(3, '0')}`;
};
const srtText = captions
  .map((c, i) => `${i + 1}\n${fmtSrt(c.start)} --> ${fmtSrt(c.end)}\n${c.text}\n`)
  .join('\n');
writeFileSync(join(EP_DIR, 'subtitles-ko.srt'), srtText, 'utf8');

// 5. timeline.json 저장
const timeline = {
  generatedAt: new Date().toISOString(),
  totalSeconds,
  totalMmss: fmtMmss(totalSeconds),
  chapters,
  cuts,
  captions,
  voiceEventCount: voiceEvents.length,
  sfxEventCount: sfxEvents.length,
};
writeFileSync(join(ASSETS, 'timeline.json'), JSON.stringify(timeline, null, 2) + '\n', 'utf8');

console.log(`TIMELINE + AUDIO MASTER 완료: 총 ${totalSeconds.toFixed(2)}s (${fmtMmss(totalSeconds)}), 컷 ${cuts.length}개, 음성 ${voiceEvents.length}개, SFX ${sfxEvents.length}개, 자막 ${captions.length}줄`);
console.log('장 시간표:');
for (const ch of chapters) console.log(`  ${ch.time} ${ch.title}`);
