// Flow / Gemini 앱 생성 미디어의 워터마크 사전 여백 프롬프트·자동 크롭·4방 모서리 검수 공용 모듈(2026-11-23).
// 실측 근거(2026-11-23, 20px 격자 실측):
//   - Flow(Omni 1.2 Flash 720x1280)와 Gemini 앱(Omni 720x1280) 모두 우하단 4각 별 로고 위치가 픽셀 단위로 동일.
//   - 중심: 우측에서 120px, 하단에서 120px / 크기: 48x48px → 경계: 끝에서 144px(세로 1280px 기준 11.25%).
//   - (옛 방식, 12/04까지) 세로(9:16)는 하단 12.5%(160px)만 자르고 가로를 정중앙 정렬(630x1120, x=45, y=0)하면
//     16px 안전 여유를 두고 별 로고가 화면 밖으로 완전히 빠지면서 중앙 구도(87.5%)를 보존한다.
//   - 가로(16:9)는 우측 12.5%만 자르고 세로를 정중앙 정렬(1120x630, x=0, y=45)한다.
//   - 정사각(1:1)은 우하단을 비우기 위해 좌상단 기준 12.5% 축소 크롭(x=0, y=0)한다.
// 2026-12-04 사용자 결정: 워터마크가 찍히는 출처(WATERMARK_SOURCES)만, 모든 비율을 가운데 기준으로 키워 네 변을 같은 비율(trimRatio)만큼 화면 밖으로 뺀다.
//   워터마크가 어느 모서리에 있든 빠지게 하려는 것. 대가: 9:16 720x1280은 540x960(넓이 56%)만 남아 2배로 늘린다
//   (예전 한쪽 자르기는 630x1120·77%). 자른 뒤에는 네 모서리 확대 그림으로 사람 눈 검수를 한다.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, extname, resolve } from 'node:path';

// 눈에 보이는 워터마크가 찍히는 출처(실측, 2026-11-23). 여기 없는 출처는 자르지 않는다(2026-12-04 사용자:
// "워터마크가 있을 때만 자른다. 없는 것도 자르면 안 됨"). AI 스튜디오 그림·영상은 워터마크가 없어 넣지 않는다.
export const WATERMARK_SOURCES = Object.freeze({
  'google-flow-video': 'Flow 영상(우하단 별 로고)',
  'gemini-web-video': 'Gemini 앱 영상(우하단 별 로고)',
  'gemini-web-image': 'Gemini 앱 그림(우하단 별 로고)',
});

/** 이 출처를 잘라야 하는가. 모르는 출처·워터마크 없는 출처는 false. */
export function shouldCropWatermark(source) {
  return Object.prototype.hasOwnProperty.call(WATERMARK_SOURCES, String(source || ''));
}

export const DEFAULT_TRIM_RATIO = 0.125; // 실측 11.25% + 안전 여유 1.25%
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);

function runBin(bin, args, opts = {}) {
  const res = spawnSync(bin, args, { maxBuffer: 64 * 1024 * 1024, windowsHide: true, ...opts });
  if (res.error) throw new Error(`${bin} 실행 실패: ${res.error.message}`);
  if (res.status !== 0) {
    const err = Buffer.isBuffer(res.stderr) ? res.stderr.toString('utf8') : String(res.stderr || '');
    throw new Error(`${bin} 실패(종료 ${res.status}): ${err.trim().slice(0, 400)}`);
  }
  return res;
}

function evenFloor(n) {
  const v = Math.floor(n);
  return Math.max(2, v - (v % 2));
}

function ensureDir(filePath) {
  const d = dirname(resolve(filePath));
  if (!existsSync(d)) mkdirSync(d, { recursive: true });
}

/** 워터마크 크롭을 미리 계산한 안전 여백 구도 지시를 프롬프트 끝에 덧붙인다(순수 함수). */
export function appendSafeMarginPrompt(prompt, { aspect = '9:16', enabled = true } = {}) {
  const base = String(prompt || '').trim();
  if (!enabled || !base) return base;
  const a = String(aspect || '9:16').trim();
  // 가운데 기준으로 네 변을 자르므로 주인공은 가운데 70% 안에, 네 변 15%는 비워 둔다(2026-12-04).
  const guide = (a === '16:9' || a === '4:3' || a === '3:2' || a === '21:9')
    ? 'Framing safety margin: keep the main subject and any important detail inside the central 70% of the frame, leaving plain, unimportant 15% margins on all four edges (top, bottom, left and right), because every edge will be cropped equally.'
    : 'Framing safety margin: keep the main subject and any important detail inside the central 70% of the frame, leaving plain, unimportant 15% margins on all four edges (top, bottom, left and right) and empty corners, because every edge will be cropped equally.';
  if (base.includes('Framing safety margin:')) return base;
  return `${base}\n\n${guide}`;
}

/** 입력 해상도와 비율에 맞춰 워터마크를 화면 밖으로 빼는 무왜곡 크롭 좌표를 계산한다(순수 함수). */
export function computeWatermarkCrop({
  width,
  height,
  trimRatio = DEFAULT_TRIM_RATIO,
  targetWidth = null,
  targetHeight = null,
} = {}) {
  const w = Number(width);
  const h = Number(height);
  const trim = Number(trimRatio);
  if (!Number.isFinite(w) || w < 64 || !Number.isFinite(h) || h < 64) {
    throw new Error(`유효하지 않은 해상도입니다: ${width}x${height}`);
  }
  if (!Number.isFinite(trim) || trim <= 0 || trim >= 0.25) {
    throw new Error(`trimRatio는 0 초과 0.25 미만이어야 합니다(네 변을 다 자름): ${trimRatio}`);
  }

  // 가운데 기준 확대: 네 변을 각 변 길이의 trimRatio만큼 똑같이 잘라 낸다(비율 유지, 왜곡 없음).
  const strategy = 'center-zoom';
  const cropW = evenFloor(w * (1 - 2 * trim));
  const cropH = evenFloor(h * (1 - 2 * trim));
  const x = evenFloor((w - cropW) / 2);
  const y = evenFloor((h - cropH) / 2);

  let outW = targetWidth ? evenFloor(Number(targetWidth)) : null;
  let outH = targetHeight ? evenFloor(Number(targetHeight)) : null;
  if (!outW && !outH) {
    // 기본 출력 해상도: 9:16 720p→1080x1920, 16:9 720p→1920x1080, 그 외 원본 크기 복원
    if (w === 720 && h === 1280) {
      outW = 1080;
      outH = 1920;
    } else if (w === 1280 && h === 720) {
      outW = 1920;
      outH = 1080;
    } else {
      outW = evenFloor(w);
      outH = evenFloor(h);
    }
  } else if (outW && !outH) {
    outH = evenFloor(outW * (cropH / cropW));
  } else if (!outW && outH) {
    outW = evenFloor(outH * (cropW / cropH));
  }

  return {
    strategy,
    inputWidth: w,
    inputHeight: h,
    trimRatio: trim,
    cropW,
    cropH,
    x,
    y,
    outW,
    outH,
    retainedPercent: Math.round(((cropW * cropH) / (w * h)) * 1000) / 10, // 남는 넓이 비율
    upscaleFactor: Math.round((outW / cropW) * 100) / 100,
    vf: `crop=${cropW}:${cropH}:${x}:${y},scale=${outW}:${outH}:flags=lanczos`,
  };
}

/** ffprobe로 실제 해상도·오디오 유무를 읽는다. */
export function probeDimensions(input, runner = runBin) {
  const abs = resolve(input);
  if (!existsSync(abs)) throw new Error(`입력 파일을 찾지 못했습니다: ${input}`);
  const res = runner(
    'ffprobe',
    ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', abs],
    { encoding: 'utf8' },
  );
  const data = JSON.parse(res.stdout || '{}');
  const streams = Array.isArray(data.streams) ? data.streams : [];
  const v = streams.find((s) => s.codec_type === 'video');
  const a = streams.find((s) => s.codec_type === 'audio');
  if (!v || !v.width || !v.height) throw new Error(`영상/이미지 크기를 읽지 못했습니다: ${input}`);
  const dur = Number(data?.format?.duration ?? v?.duration);
  return {
    width: Number(v.width),
    height: Number(v.height),
    hasAudio: Boolean(a),
    durationSeconds: Number.isFinite(dur) ? Math.round(dur * 1000) / 1000 : null,
  };
}

/** 영상 또는 이미지를 가운데 기준으로 키워 네 변(워터마크 포함)을 화면 밖으로 빼고 고화질 스케일한다. */
export function cropWatermarkMedia(
  { input, output, source, trimRatio = DEFAULT_TRIM_RATIO, targetWidth = null, targetHeight = null, mute = false },
  runner = runBin,
) {
  if (!shouldCropWatermark(source)) {
    throw new Error(`워터마크가 찍히는 출처가 아니라 자르지 않습니다(source=${source || '없음'}). 자르는 출처: ${Object.keys(WATERMARK_SOURCES).join(', ')}`);
  }
  const absIn = resolve(input);
  if (!output) throw new Error('--output이 필요합니다');
  const absOut = resolve(output);
  ensureDir(absOut);

  const meta = probeDimensions(absIn, runner);
  const plan = computeWatermarkCrop({
    width: meta.width,
    height: meta.height,
    trimRatio,
    targetWidth,
    targetHeight,
  });
  const isImage = IMAGE_EXTS.has(extname(absIn).toLowerCase());

  const args = ['-y', '-v', 'error', '-i', absIn, '-vf', plan.vf];
  if (isImage) {
    args.push('-frames:v', '1', absOut);
  } else {
    args.push('-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart');
    if (mute || !meta.hasAudio) args.push('-an');
    else args.push('-c:a', 'copy');
    args.push(absOut);
  }
  runner('ffmpeg', args, { encoding: 'utf8' });

  return {
    input: absIn,
    output: absOut,
    isImage,
    muted: Boolean(mute || !meta.hasAudio),
    durationSeconds: meta.durationSeconds,
    ...plan,
  };
}

/** 4방 모서리(좌상·우상·좌하·우하) 확대 검수 타일(2x2)을 만들어 워터마크 잔상 0px를 눈으로 확인한다. */
export function makeCornerCheckSheet(
  { input, output, time = 1.5, cornerSize = 240 },
  runner = runBin,
) {
  const absIn = resolve(input);
  if (!output) throw new Error('--output이 필요합니다');
  const absOut = resolve(output);
  ensureDir(absOut);

  const meta = probeDimensions(absIn, runner);
  const size = Math.min(Number(cornerSize) || 240, Math.floor(meta.width / 2), Math.floor(meta.height / 2));
  const isImage = IMAGE_EXTS.has(extname(absIn).toLowerCase());
  const seekSec = meta.durationSeconds ? Math.min(Number(time) || 0, Math.max(0, meta.durationSeconds - 0.2)) : 0;

  const fc = `[0:v]crop=${size}:${size}:0:0[tl];`
    + `[0:v]crop=${size}:${size}:iw-${size}:0[tr];`
    + `[0:v]crop=${size}:${size}:0:ih-${size}[bl];`
    + `[0:v]crop=${size}:${size}:iw-${size}:ih-${size}[br];`
    + `[tl][tr]hstack[top];[bl][br]hstack[bot];[top][bot]vstack[out]`;

  const args = ['-y', '-v', 'error'];
  if (!isImage && seekSec > 0) args.push('-ss', String(seekSec));
  args.push('-i', absIn, '-filter_complex', fc, '-map', '[out]', '-frames:v', '1', absOut);
  runner('ffmpeg', args, { encoding: 'utf8' });

  return {
    input: absIn,
    output: absOut,
    cornerSize: size,
    sampledAtSeconds: isImage ? null : Math.round(seekSec * 100) / 100,
  };
}
