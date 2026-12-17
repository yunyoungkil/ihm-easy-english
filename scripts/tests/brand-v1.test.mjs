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
  syncBrandFonts,
  encodePcm16MonoWav,
  generateBrandSfx,
  computeWavRmsEnvelope,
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
  assert.deepEqual(BRAND_V1.motion, { steppedFps: 12, hookMinPx: 34 });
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

test('syncBrandFonts: 공용 서랍에서 브랜드 폰트 5종을 복사하고, 빠졌으면 fonts:setup 안내로 막는다', () => {
  withTmp((dir) => {
    const res = syncBrandFonts(dir);
    assert.equal(res.files.length, 5);
    for (const f of BRAND_V1.fonts.files) {
      assert.ok(existsSync(join(dir, 'assets', 'fonts', f)), `${f} 복사 누락`);
    }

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
  assert.deepEqual(checkBrandV1Spec({ html: validHtml }), { ok: true, problems: [] });

  const noAssetHtml = validHtml.replace('<img src="assets/images/unique.png">', '');
  assert.equal(checkBrandV1Spec({ html: noAssetHtml, requireVariation: true }).ok, false);
  assert.equal(checkBrandV1Spec({ html: noAssetHtml, requireVariation: false }).ok, true);

  assert.equal(checkBrandV1Spec({ html: validHtml.replace(/#E65322/gi, '#000000') }).ok, false);
  assert.equal(checkBrandV1Spec({ html: validHtml.replace(/IBM Plex Sans KR/gi, 'Arial') }).ok, false);
  assert.equal(checkBrandV1Spec({ html: validHtml.replace(/braun-speaker-svg|swiss-grid-bg/gi, 'plain-box') }).ok, false);
});

test('checkBrandV1Doc: knowledge/brand-persona.md가 고유 브랜드 1안 기준을 충족한다', () => {
  const doc = readFileSync(join(ROOT, 'knowledge', 'brand-persona.md'), 'utf8');
  assert.deepEqual(checkBrandV1Doc(doc), { ok: true, problems: [] });

  assert.equal(checkBrandV1Doc(doc.replace(/#D6A031/gi, '')).ok, false);
  assert.equal(checkBrandV1Doc(doc.replace(/Archivo Black/gi, '')).ok, false);
  assert.equal(checkBrandV1Doc(doc.replace(/70%/g, '')).ok, false);
  assert.equal(checkBrandV1Doc(doc.replace(/반복\s*콘텐츠/g, '')).ok, false);
});
