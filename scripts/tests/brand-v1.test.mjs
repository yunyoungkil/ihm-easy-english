// scripts/brand-v1.mjs 단위 시험 (2026-12-17 고유 브랜드 1안 고정).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BRAND_V1,
  buildBrandFontFaceCss,
  buildBrandTokenCss,
  buildBraunSpeakerSvg,
  buildFrequencyRulerSvg,
  buildDialSvg,
  buildMonocleBackdropSvg,
  buildSpeakerPulseScript,
  buildMonoclePrompt,
  steppedEase,
  motionPreset,
  buildMotionTokenScript,
  syncBrandFonts,
  encodePcm16MonoWav,
  generateBrandSfx,
  computeWavRmsEnvelope,
  checkBrandV1Motion,
  checkBrandV1Spec,
  checkBrandV1Doc,
} from '../brand-v1.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

function withTmp(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'brand-v1-test-'));
  try {
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('BRAND_V1 상수: 6색 팔레트·5종 폰트·12fps·음성·30/70 변주 비율을 고정한다', () => {
  assert.deepEqual(BRAND_V1.colors, {
    stone: '#ECECE8',
    cream: '#F4F3EE',
    ink: '#1B1C1E',
    graphite: '#545659',
    orange: '#E65322',
    mustard: '#D6A031',
  });
  assert.equal(BRAND_V1.fonts.files.length, 5);
  assert.deepEqual(BRAND_V1.fonts.families, ['Gothic A1', 'IBM Plex Sans KR', 'Outfit', 'Archivo Black']);
  assert.equal(BRAND_V1.motion.steppedFps, 12);
  assert.equal(BRAND_V1.motion.hookMinPx, 34);
  // (12/17 움직임 묶음 1로 기대 변경)
  assert.equal(BRAND_V1.motion.tones.calm.ease, 'power3.out');
  assert.equal(BRAND_V1.motion.tones.calm.defaultDuration, 'medium');
  assert.equal(BRAND_V1.motion.tones.emphasis.ease, 'expo.out');
  assert.equal(BRAND_V1.motion.tones.emphasis.defaultDuration, 'long');
  assert.deepEqual(BRAND_V1.motion.durations, { short: 0.12, medium: 0.22, long: 0.28 });
  assert.equal(BRAND_V1.motion.sfxPairing['hook-snap.wav'].tone, 'emphasis');
  assert.equal(BRAND_V1.motion.sfxPairing['switch-click.wav'].stepped, true);
  assert.equal(BRAND_V1.motion.sfxPairing['on-air-ping.wav'].leadSec, 0.12);
  assert.equal(BRAND_V1.audio.koVoice, 'Gero');
  assert.equal(BRAND_V1.audio.enVoice, 'Olin');
  assert.equal(BRAND_V1.audio.targetLufs, -16);
  assert.deepEqual(BRAND_V1.variation, { fixedRatio: 0.3, freeRatio: 0.7, minUniqueVisualsPerEpisode: 1 });
});

test('CSS·SVG·JS·프롬프트 순수 빌더가 브랜드 문법을 빠짐없이 만든다', () => {
  const fontCss = buildBrandFontFaceCss('custom/fonts/');
  for (const f of BRAND_V1.fonts.files) {
    assert.ok(fontCss.includes(`url('custom/fonts/${f}')`), `폰트 경로 누락: ${f}`);
  }

  const tokenCss = buildBrandTokenCss();
  assert.ok(tokenCss.includes('--stone: #ECECE8') && tokenCss.includes('--orange: #E65322'));
  assert.ok(tokenCss.includes('.swiss-grid-bg'));

  const spk = buildBraunSpeakerSvg('s1', { size: 300, darkMode: true });
  assert.ok(spk.includes('class="braun-speaker-svg"'));
  assert.ok(spk.includes('width="300"'));
  for (let r = 0; r < 7; r += 1) assert.ok(spk.includes(`id="s1-ring-${r}"`));

  const ruler = buildFrequencyRulerSvg('s1-needle', { width: 540, activePct: 0.5 });
  assert.ok(ruler.includes('id="s1-needle"') && ruler.includes('width="540"'));

  const dial = buildDialSvg('s1-dial', { size: 80 });
  assert.ok(dial.includes('id="s1-dial"') && dial.includes('width="80"'));

  const backdrop = buildMonocleBackdropSvg('s1');
  assert.ok(backdrop.includes('id="s1-birds"') && backdrop.includes('id="s1-cloud"'));

  const pulse = buildSpeakerPulseScript();
  assert.ok(pulse.includes('function wireBraunSpeaker('));
  assert.ok(pulse.includes('#E65322') && pulse.includes('#1B1C1E'));
  assert.ok(pulse.includes("ease: 'power3.out'") && !pulse.includes('power2.out'));
  assert.ok(pulse.includes('duration: 0.22') && !pulse.includes('duration: 0.2,'));

  const prompt = buildMonoclePrompt({
    subject: 'London Big Ben clock tower',
    accentOrange: 'clock face border',
    accentMustard: 'classic black-and-gold street lamp',
  });
  assert.ok(prompt.includes('London Big Ben clock tower'));
  assert.ok(prompt.includes('#1B1C1E') && prompt.includes('#F4F3EE') && prompt.includes('#E65322') && prompt.includes('#D6A031'));
  assert.ok(prompt.includes('16%') && prompt.includes('NO text') && prompt.includes('NO watermarks'));
  assert.throws(() => buildMonoclePrompt({ subject: '  ' }), /subject/);
});

test('steppedEase · motionPreset · buildMotionTokenScript: 12fps 끊김·말투 2가지·길이 3단계를 만든다', () => {
  assert.equal(steppedEase('short'), 'steps(2)');
  assert.equal(steppedEase('medium'), 'steps(3)');
  assert.equal(steppedEase('long'), 'steps(4)');
  assert.equal(steppedEase(), 'steps(3)');
  assert.equal(steppedEase(0.28), 'steps(4)');
  assert.throws(() => steppedEase(0));
  assert.throws(() => steppedEase(-0.5));
  assert.throws(() => steppedEase('invalid'));

  assert.deepEqual(motionPreset(), { duration: 0.22, ease: 'power3.out' });
  assert.deepEqual(motionPreset('emphasis'), { duration: 0.28, ease: 'expo.out' });
  assert.deepEqual(motionPreset('calm', { duration: 'short', stepped: true }), { duration: 0.12, ease: 'steps(2)' });
  assert.deepEqual(motionPreset('emphasis', { duration: 0.22 }), { duration: 0.22, ease: 'expo.out' });
  assert.throws(() => motionPreset('bounce'));
  assert.throws(() => motionPreset('calm', { duration: 0.35 }));
  assert.throws(() => motionPreset('calm', { duration: 'huge' }));

  const tokenJs = buildMotionTokenScript();
  const brandMotion = new Function(`${tokenJs}; return BRAND_MOTION;`)();
  assert.equal(brandMotion.steppedFps, 12);
  assert.equal(brandMotion.tones.calm.ease, 'power3.out');
  assert.equal(brandMotion.tones.emphasis.ease, 'expo.out');
  assert.deepEqual(brandMotion.durations, { short: 0.12, medium: 0.22, long: 0.28 });
  assert.equal(brandMotion.stepped('short'), 'steps(2)');
  assert.equal(brandMotion.stepped('medium'), 'steps(3)');
  assert.equal(brandMotion.stepped('long'), 'steps(4)');
});

test('syncBrandFonts: 공용 서랍에서 브랜드 폰트 5종을 복사하고, 빠지거나 1KB 이하면 fonts:setup 안내로 막는다', () => {
  withTmp((dir) => {
    const fakeDrawer = join(dir, 'fake-drawer');
    mkdirSync(fakeDrawer, { recursive: true });
    for (const f of BRAND_V1.fonts.files) {
      writeFileSync(join(fakeDrawer, f), Buffer.alloc(2048, 0x41));
    }

    const res = syncBrandFonts(dir, { drawerDir: fakeDrawer });
    assert.equal(res.files.length, 5);
    for (const f of BRAND_V1.fonts.files) {
      assert.ok(existsSync(join(dir, 'assets', 'fonts', f)), `${f} 복사 누락`);
    }

    const tinyDrawer = join(dir, 'tiny-drawer');
    mkdirSync(tinyDrawer, { recursive: true });
    for (const f of BRAND_V1.fonts.files) {
      writeFileSync(join(tinyDrawer, f), Buffer.alloc(512, 0x42));
    }
    assert.throws(() => syncBrandFonts(dir, { drawerDir: tinyDrawer }), /fonts:setup/);

    const emptyDrawer = join(dir, 'empty-drawer');
    mkdirSync(emptyDrawer, { recursive: true });
    assert.throws(() => syncBrandFonts(dir, { drawerDir: emptyDrawer }), /fonts:setup/);
  });
});

test('encodePcm16MonoWav & generateBrandSfx: 결정적 시드로 표준 WAV 4종을 만든다', () => {
  const wav = encodePcm16MonoWav([0, 0.5, -0.5, 0.25], 48000);
  assert.equal(wav.toString('ascii', 0, 4), 'RIFF');
  assert.equal(wav.toString('ascii', 8, 12), 'WAVE');
  assert.equal(wav.toString('ascii', 12, 16), 'fmt ');
  assert.equal(wav.readUInt32LE(24), 48000);
  assert.equal(wav.readUInt16LE(34), 16);
  assert.equal(wav.toString('ascii', 36, 40), 'data');
  assert.equal(wav.readUInt32LE(40), 8);
  assert.equal(wav.length, 52);

  withTmp((dir) => {
    const aDir = join(dir, 'a');
    const bDir = join(dir, 'b');
    const outA = generateBrandSfx(aDir, { bgmDuration: 2 });
    const outB = generateBrandSfx(bDir, { bgmDuration: 2 });
    for (const key of ['switchClick', 'hookSnap', 'onAirPing', 'bgm']) {
      assert.ok(existsSync(outA[key]), `${key} 생성 누락`);
      assert.deepEqual(readFileSync(outA[key]), readFileSync(outB[key]), `${key} 결정적 시드 불일치`);
    }
  });
});

test('computeWavRmsEnvelope: 표준 WAV와 중간 LIST 청크가 낀 WAV 모두에서 30fps 지각 곡선 진폭을 구한다', () => {
  const sr = 24000;
  const total = sr; // 1초 = 30fps 기준 30개 창
  const samples = new Float64Array(total);
  for (let i = 0; i < total; i += 1) {
    const amp = i < total / 2 ? 0.15 : 0.75;
    samples[i] = amp * Math.sin((2 * Math.PI * 440 * i) / sr);
  }
  const stdWav = encodePcm16MonoWav(samples, sr);
  const envStd = computeWavRmsEnvelope(stdWav, 30);
  assert.equal(envStd.length, 30);
  assert.equal(Math.max(...envStd), 1);
  assert.ok(envStd.every((v) => v >= 0 && v <= 1 && Number(v.toFixed(3)) === v));
  const firstHalfAvg = envStd.slice(0, 14).reduce((a, b) => a + b, 0) / 14;
  const secondHalfAvg = envStd.slice(16).reduce((a, b) => a + b, 0) / 14;
  assert.ok(secondHalfAvg > firstHalfAvg * 2, `후반 진폭이 더 커야 함: ${firstHalfAvg} vs ${secondHalfAvg}`);

  // fmt와 data 사이에 홀수 크기(패딩 포함) LIST 청크를 끼운 WAV 생성
  const listPayload = Buffer.from('INFO123', 'ascii'); // 7 bytes -> 1 byte pad
  const listChunk = Buffer.alloc(8 + listPayload.length + 1);
  listChunk.write('LIST', 0, 4, 'ascii');
  listChunk.writeUInt32LE(listPayload.length, 4);
  listPayload.copy(listChunk, 8);
  const withList = Buffer.concat([stdWav.subarray(0, 36), listChunk, stdWav.subarray(36)]);
  withList.writeUInt32LE(withList.length - 8, 4);
  assert.deepEqual(computeWavRmsEnvelope(withList, 30), envStd);

  const silent = encodePcm16MonoWav(new Float64Array(sr / 2), sr);
  assert.ok(computeWavRmsEnvelope(silent, 30).every((v) => v === 0));
  assert.throws(() => computeWavRmsEnvelope(Buffer.from('NOT-WAV')), /WAV/);
});

test('checkBrandV1Spec: 팔레트·서체·모티프·편별 고유 시각 자산을 검사한다', () => {
  const validHtml = `<!doctype html><html><head><style>${buildBrandFontFaceCss()}${buildBrandTokenCss()}</style></head><body><div class="swiss-grid-bg"></div>${buildBraunSpeakerSvg('s1')}<img src="assets/images/unique.png"></body></html>`;
  // (12/17 움직임 묶음 1로 기대 변경: 비차단 warnings 배열 포함)
  assert.deepEqual(checkBrandV1Spec({ html: validHtml }), { ok: true, problems: [], warnings: [] });

  const noAssetHtml = validHtml.replace('<img src="assets/images/unique.png">', '');
  assert.equal(checkBrandV1Spec({ html: noAssetHtml, requireVariation: true }).ok, false);
  assert.equal(checkBrandV1Spec({ html: noAssetHtml, requireVariation: false }).ok, true);

  assert.equal(checkBrandV1Spec({ html: validHtml.replace(/#E65322/gi, '#000000') }).ok, false);
  assert.equal(checkBrandV1Spec({ html: validHtml.replace(/IBM Plex Sans KR/gi, 'Arial') }).ok, false);
  assert.equal(checkBrandV1Spec({ html: validHtml.replace(/braun-speaker-svg|swiss-grid-bg/gi, 'plain-box') }).ok, false);
});

test('checkBrandV1Motion · checkBrandV1Spec: 허용 움직임은 0건, 정한 밖 곡선·이산 길이는 비차단 경고만 낸다', () => {
  const baseBody = `<style>${buildBrandFontFaceCss()}${buildBrandTokenCss()}</style><div class="swiss-grid-bg"></div>${buildBraunSpeakerSvg('s1')}<img src="assets/images/unique.png">`;
  const okScript = `${buildMotionTokenScript()}
${buildSpeakerPulseScript()}
gsap.to('#a', { y: 0, duration: 0.22, ease: 'power3.out' });
gsap.to('#b', { y: 0, duration: 0.28, ease: 'expo.out' });
gsap.to('#c', { opacity: 1, duration: 0.12, ease: 'steps(2)' });
gsap.to('#d', { x: 8, duration: 1.5, ease: 'steps(18)' });`;
  const okHtml = `<!doctype html><html><body>${baseBody}<script>${okScript}</script></body></html>`;
  assert.deepEqual(checkBrandV1Motion(okHtml), { ok: true, warnings: [] });
  assert.deepEqual(checkBrandV1Spec({ html: okHtml }), { ok: true, problems: [], warnings: [] });

  const badScript = `
gsap.to('#a', { y: 0, duration: 0.35, ease: 'bounce.out' });
gsap.to('#b', { y: 0, duration: 0.55, ease: 'elastic.out' });
gsap.to('#c', { opacity: 1, duration: 0.22, ease: 'power1.inOut' });
gsap.to('#d', { x: 0, duration: 0.22, ease: 'none' });`;
  const badHtml = `<!doctype html><html><body>${baseBody}<script>${badScript}</script></body></html>`;
  const mot = checkBrandV1Motion(badHtml);
  assert.equal(mot.ok, false);
  assert.ok(mot.warnings.some((w) => w.includes('bounce.out')));
  assert.ok(mot.warnings.some((w) => w.includes('elastic.out')));
  assert.ok(mot.warnings.some((w) => w.includes('power1.inOut')));
  assert.ok(mot.warnings.some((w) => w.includes("'none'")));
  assert.ok(mot.warnings.some((w) => w.includes('0.35')));
  assert.ok(mot.warnings.some((w) => w.includes('0.55')));

  const specWithBadMotion = checkBrandV1Spec({ html: badHtml });
  assert.equal(specWithBadMotion.ok, true, '움직임 경고는 비차단이라 ok는 true여야 함');
  assert.equal(specWithBadMotion.warnings.length, mot.warnings.length);
});

test('checkBrandV1Doc: knowledge/brand-persona.md가 고유 브랜드 1안 기준을 충족한다', () => {
  const doc = readFileSync(join(ROOT, 'knowledge', 'brand-persona.md'), 'utf8');
  assert.deepEqual(checkBrandV1Doc(doc), { ok: true, problems: [] });

  assert.equal(checkBrandV1Doc(doc.replace(/#D6A031/gi, '')).ok, false);
  assert.equal(checkBrandV1Doc(doc.replace(/Archivo Black/gi, '')).ok, false);
  assert.equal(checkBrandV1Doc(doc.replace(/70%/g, '')).ok, false);
  assert.equal(checkBrandV1Doc(doc.replace(/반복\s*콘텐츠/g, '')).ok, false);
  assert.equal(checkBrandV1Doc(doc.replace(/expo\.out/gi, '')).ok, false);
  assert.equal(checkBrandV1Doc(doc.replace(/0\.28/g, '')).ok, false);
  assert.equal(checkBrandV1Doc(doc.replace(/switch-click/gi, '')).ok, false);
});
