import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_TRIM_RATIO,
  appendSafeMarginPrompt,
  computeWatermarkCrop,
} from '../watermark-crop.mjs';
import { parseArgs as parseFlowArgs } from '../generate-flow-video.mjs';
import { parseArgs as parseGeminiVideoArgs } from '../generate-web-gemini-video.mjs';
import { parseArgs as parseGeminiImageArgs } from '../generate-web-gemini-image.mjs';

test('appendSafeMarginPrompt: 네 변을 다 자르므로 주인공은 가운데 70%, 네 변 15%는 비우라고 덧붙인다(2026-12-04 가운데 기준)', () => {
  const out = appendSafeMarginPrompt('A ceramic coffee cup on a wooden desk', { aspect: '9:16' });
  assert.match(out, /Framing safety margin:/);
  assert.match(out, /central 70%/);
  assert.match(out, /all four edges/);
  assert.equal(appendSafeMarginPrompt(out, { aspect: '9:16' }), out);
  assert.match(appendSafeMarginPrompt('Wide classroom scene', { aspect: '16:9' }), /all four edges/);
  assert.equal(appendSafeMarginPrompt('Keep exact framing', { aspect: '9:16', enabled: false }), 'Keep exact framing');
});

test('computeWatermarkCrop: 모든 비율을 가운데 기준으로 키워 네 변을 같은 비율만큼 뺀다 — 실측 144px 우하단 별 로고도 16px 여유로 빠진다(2026-12-04 사용자)', () => {
  const v = computeWatermarkCrop({ width: 720, height: 1280 });
  assert.equal(v.strategy, 'center-zoom');
  assert.equal(v.trimRatio, DEFAULT_TRIM_RATIO);
  assert.deepEqual([v.cropW, v.cropH, v.x, v.y, v.outW, v.outH], [540, 960, 90, 160, 1080, 1920]);
  assert.ok(v.y + v.cropH <= 1280 - 144 - 16, '세로: 아래 별 로고(위 끝 y=1136)가 16px 여유로 빠진다');
  assert.ok(v.y >= 144 + 16, '위쪽 모서리 워터마크도 같은 폭으로 빠진다');
  assert.equal(v.retainedPercent, 56.3);
  assert.equal(v.vf, 'crop=540:960:90:160,scale=1080:1920:flags=lanczos');
  const h = computeWatermarkCrop({ width: 1280, height: 720 });
  assert.deepEqual([h.cropW, h.cropH, h.x, h.y, h.outW, h.outH], [960, 540, 160, 90, 1920, 1080]);
  assert.ok(h.x + h.cropW <= 1280 - 144 - 16 && h.x >= 144 + 16, '가로: 왼쪽·오른쪽 모서리 모두 빠진다');
  const sq = computeWatermarkCrop({ width: 1024, height: 1024 });
  assert.deepEqual([sq.cropW, sq.cropH, sq.x, sq.y], [768, 768, 128, 128]);
});

test('computeWatermarkCrop rejects invalid dimensions or trim ratios', () => {
  assert.throws(() => computeWatermarkCrop({ width: 32, height: 32 }), /해상도/);
  assert.throws(() => computeWatermarkCrop({ width: 720, height: 1280, trimRatio: 0.25 }), /trimRatio/);
});

test('generate-flow-video parseArgs defaults and flags', () => {
  const d = parseFlowArgs(['--prompt', 'Coffee cup', '--output', 'tmp/out.mp4']);
  assert.equal(d.aspect, '9:16');
  assert.equal(d.model, 'Omni 1.2 Flash');
  assert.equal(d.resolution, '720p');
  assert.equal(d.safeMargin, true);
  assert.equal(d.crop, true);
  assert.equal(d.trimRatio, DEFAULT_TRIM_RATIO);

  const custom = parseFlowArgs([
    '--prompt', 'Studio desk',
    '--output', 'tmp/wide.mp4',
    '--aspect', '16:9',
    '--model', 'Veo 3.1 - Lite',
    '--resolution', '360p',
    '--no-safe-margin',
    '--no-crop',
    '--mute',
  ]);
  assert.equal(custom.aspect, '16:9');
  assert.equal(custom.model, 'Veo 3.1 - Lite');
  assert.equal(custom.resolution, '360p');
  assert.equal(custom.safeMargin, false);
  assert.equal(custom.crop, false);
  assert.equal(custom.mute, true);

  assert.throws(() => parseFlowArgs(['--prompt', 'x', '--output', 'y.mp4', '--aspect', '1:1']), /--aspect/);
  assert.throws(() => parseFlowArgs(['--prompt', 'x', '--output', 'y.mp4', '--model', 'Veo 3.1 - Fast']), /--model/);
});

test('generate-web-gemini-video parseArgs defaults and validation', () => {
  const d = parseGeminiVideoArgs(['--prompt', 'Cup', '--output', 'tmp/g.mp4']);
  assert.equal(d.aspect, '9:16');
  assert.equal(d.safeMargin, true);
  assert.equal(d.crop, true);
  assert.equal(d.trimRatio, DEFAULT_TRIM_RATIO);
  assert.throws(() => parseGeminiVideoArgs(['--output', 'tmp/g.mp4']), /--prompt/);
  assert.throws(() => parseGeminiVideoArgs(['--prompt', 'Cup', '--output', 'tmp/g.mp4', '--aspect', '4:3']), /--aspect/);
});

test('generate-web-gemini-image parseArgs defaults and options', () => {
  const d = parseGeminiImageArgs(['--prompt', 'Desk', '--output', 'tmp/i.png', '--aspect', '9:16']);
  assert.equal(d.aspect, '9:16');
  assert.equal(d.safeMargin, true);
  assert.equal(d.crop, true);
  assert.throws(() => parseGeminiImageArgs(['--prompt', 'Desk', '--aspect', '21:9']), /--aspect/);
});

test('워터마크가 있을 때만 자른다: 실측으로 워터마크가 찍히는 출처(Flow·Gemini 앱)만 자르고, AI 스튜디오·모르는 출처는 거부한다(2026-12-04 사용자)', async () => {
  const {WATERMARK_SOURCES, shouldCropWatermark, cropWatermarkMedia} = await import('../watermark-crop.mjs');
  assert.deepEqual(Object.keys(WATERMARK_SOURCES).sort(), ['gemini-web-image', 'gemini-web-video', 'google-flow-video']);
  assert.equal(shouldCropWatermark('google-flow-video'), true);
  assert.equal(shouldCropWatermark('aistudio-image'), false);
  assert.equal(shouldCropWatermark(undefined), false);
  let ran = false;
  assert.throws(() => cropWatermarkMedia({input: 'a.png', output: 'b.png', source: 'aistudio-image'}, () => { ran = true; }), /자르지 않습니다/);
  assert.throws(() => cropWatermarkMedia({input: 'a.png', output: 'b.png'}, () => { ran = true; }), /자르지 않습니다/);
  assert.equal(ran, false, '거부하면 ffmpeg를 아예 부르지 않는다');
  const {readFileSync, readdirSync} = await import('node:fs');
  const dir = new URL('../', import.meta.url);
  for (const f of readdirSync(dir).filter((n) => /^generate-aistudio-.*\.mjs$/.test(n))) {
    assert.equal(/watermark-crop\.mjs|cropWatermarkMedia/.test(readFileSync(new URL(f, dir), 'utf8')), false, `${f}: 워터마크 없는 AI 스튜디오 결과는 자르지 않는다`);
  }
  for (const [f, src] of [['generate-flow-video.mjs', 'google-flow-video'], ['generate-web-gemini-video.mjs', 'gemini-web-video'], ['generate-web-gemini-image.mjs', 'gemini-web-image']]) {
    assert.ok(readFileSync(new URL(f, dir), 'utf8').includes(`source: '${src}'`), `${f}는 출처를 적고 자른다`);
  }
});
