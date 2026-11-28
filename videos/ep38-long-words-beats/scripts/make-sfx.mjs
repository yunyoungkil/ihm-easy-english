// EP38 전용 촉각·박자 효과음 9종 생성 (48kHz 16-bit mono WAV, 결정론적 PRNG)
// 사용: node videos/ep38-long-words-beats/scripts/make-sfx.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SFX_DIR = join(HERE, '..', 'assets', 'sfx');
const SR = 48000;

function writeWav(name, samples) {
  const filePath = join(SFX_DIR, name);
  mkdirSync(dirname(filePath), { recursive: true });
  const n = samples.length;
  const buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 2, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i += 1) {
    buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), 44 + i * 2);
  }
  writeFileSync(filePath, buf);
}

function rng(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s / 2147483647) * 2 - 1; };
}

// 1. pen-tap.wav (0.09s): 종이 위 펜 끝 톡 짚는 소리
{
  const dur = 0.09, n = Math.round(SR * dur), out = new Float32Array(n), r = rng(3801);
  let lp = 0;
  for (let i = 0; i < n; i += 1) {
    const t = i / SR, raw = r();
    lp += 0.35 * (raw - lp);
    const click = Math.exp(-t * 140) * (raw - lp) * 0.55;
    const wood = Math.exp(-t * 68) * Math.sin(2 * Math.PI * (680 * Math.exp(-t * 25) + 210) * t) * 0.42;
    out[i] = (click + wood) * Math.min(1, t / 0.001) * 0.72;
  }
  writeWav('pen-tap.wav', out);
}

// 2. marker-circle.wav (0.36s): 펠트 마커로 종이에 동그라미 슥 그리는 소리
{
  const dur = 0.36, n = Math.round(SR * dur), out = new Float32Array(n), r = rng(3802);
  let lp1 = 0, lp2 = 0;
  for (let i = 0; i < n; i += 1) {
    const t = i / SR, raw = r();
    lp1 += 0.38 * (raw - lp1);
    lp2 += 0.11 * (raw - lp2);
    const band = lp1 - lp2;
    const env = Math.sin(Math.PI * (t / dur)) ** 0.7 * (0.7 + 0.3 * Math.sin(2 * Math.PI * 6 * t));
    out[i] = band * env * 0.78;
  }
  writeWav('marker-circle.wav', out);
}

// 3. clap-beat.wav (0.16s): 따뜻하고 명료한 손뼉 한 번
{
  const dur = 0.16, n = Math.round(SR * dur), out = new Float32Array(n), r = rng(3803);
  let lp1 = 0, lp2 = 0;
  for (let i = 0; i < n; i += 1) {
    const t = i / SR, raw = r();
    lp1 += 0.52 * (raw - lp1);
    lp2 += 0.16 * (raw - lp2);
    const band = lp1 - lp2;
    const micro = Math.exp(-t * 45) + 0.6 * (t > 0.011 ? Math.exp(-(t - 0.011) * 52) : 0) + 0.4 * (t > 0.022 ? Math.exp(-(t - 0.022) * 32) : 0);
    const body = Math.exp(-t * 50) * Math.sin(2 * Math.PI * 290 * t) * 0.24;
    out[i] = (band * micro * 0.65 + body) * Math.min(1, t / 0.0015) * 0.75;
  }
  writeWav('clap-beat.wav', out);
}

// 4. thud-single.wav (0.24s): 묵직한 단일 박자 '툭' (strengths 반전)
{
  const dur = 0.24, n = Math.round(SR * dur), out = new Float32Array(n), r = rng(3804);
  for (let i = 0; i < n; i += 1) {
    const t = i / SR;
    const sub = Math.exp(-t * 26) * Math.sin(2 * Math.PI * (165 * Math.exp(-t * 18) + 55) * t) * 0.78;
    const hit = Math.exp(-t * 120) * r() * 0.28;
    out[i] = (sub + hit) * Math.min(1, t / 0.002) * 0.80;
  }
  writeWav('thud-single.wav', out);
}

// 5. countdown-tick.wav (0.09s): 차분한 우드블록 틱 (생각 시간)
{
  const dur = 0.09, n = Math.round(SR * dur), out = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const t = i / SR;
    const env = Math.exp(-t * 58) * Math.min(1, t / 0.0012);
    out[i] = env * (0.55 * Math.sin(2 * Math.PI * 520 * t) + 0.20 * Math.sin(2 * Math.PI * 1052 * t)) * 0.56;
  }
  writeWav('countdown-tick.wav', out);
}

// 6. stress-pop.wav (0.22s): 노란 힘주는 박자 솟음 팝
{
  const dur = 0.22, n = Math.round(SR * dur), out = new Float32Array(n);
  for (let i = 0; i < n; i += 1) {
    const t = i / SR;
    const f = 380 + 260 * (1 - Math.exp(-t * 28));
    const env = Math.exp(-t * 22) * Math.min(1, t / 0.002);
    out[i] = env * (0.52 * Math.sin(2 * Math.PI * f * t) + 0.16 * Math.sin(2 * Math.PI * f * 2 * t)) * 0.65;
  }
  writeWav('stress-pop.wav', out);
}

// 7. split-crack.wav (0.24s): 모음 동그라미가 가운데서 '쩍' 갈라지는 소리
{
  const dur = 0.24, n = Math.round(SR * dur), out = new Float32Array(n), r = rng(3807);
  let lp = 0;
  for (let i = 0; i < n; i += 1) {
    const t = i / SR, raw = r();
    lp += 0.28 * (raw - lp);
    const snap1 = Math.exp(-t * 85) * (raw - lp) * 0.68;
    const snap2 = t > 0.055 ? Math.exp(-(t - 0.055) * 65) * Math.sin(2 * Math.PI * 640 * (t - 0.055)) * 0.35 : 0;
    out[i] = (snap1 + snap2) * Math.min(1, t / 0.001) * 0.72;
  }
  writeWav('split-crack.wav', out);
}

// 8. reveal-chime.wav (0.52s): 장바구니 정답 공개 따뜻한 마림바 2음
{
  const dur = 0.52, n = Math.round(SR * dur), out = new Float32Array(n);
  const notes = [{ t: 0, f: 523.25 }, { t: 0.09, f: 659.25 }, { t: 0.18, f: 783.99 }];
  for (const nt of notes) {
    const s0 = Math.round(nt.t * SR);
    for (let j = 0; s0 + j < n; j += 1) {
      const u = j / SR;
      const env = Math.exp(-u * 12.5) * Math.min(1, u / 0.002);
      out[s0 + j] += env * (0.34 * Math.sin(2 * Math.PI * nt.f * u) + 0.09 * Math.sin(2 * Math.PI * nt.f * 2 * u));
    }
  }
  writeWav('reveal-chime.wav', out);
}

// 9. paper-whoosh.wav (0.18s): 카드·장 전환 종이 스윽 소리
{
  const dur = 0.18, n = Math.round(SR * dur), out = new Float32Array(n), r = rng(3809);
  let lp1 = 0, lp2 = 0;
  for (let i = 0; i < n; i += 1) {
    const t = i / SR, raw = r();
    lp1 += 0.32 * (raw - lp1);
    lp2 += 0.08 * (raw - lp2);
    out[i] = (lp1 - lp2) * Math.sin((Math.PI * t) / dur) * 0.48;
  }
  writeWav('paper-whoosh.wav', out);
}

console.log('EP38 SFX 9종 생성 완료:', SFX_DIR);
