// 연결 지도 파일 미리보기에서 파일 종류를 가른다(2026-12-05 사용자: GIF를 열면 깨진 글자로 보였다).
// 그림·영상·소리는 화면에 그대로 보여 주고, 그 밖의 이진 파일은 글자로 읽지 않는다.
const EXT_MIME = Object.freeze({
  png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', avif: 'image/avif', bmp: 'image/bmp', ico: 'image/x-icon',
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', m4v: 'video/mp4',
  mp3: 'audio/mpeg', wav: 'audio/wav', m4a: 'audio/mp4', ogg: 'audio/ogg', aac: 'audio/aac', flac: 'audio/flac',
  pdf: 'application/pdf',
});

export function mimeOf(path) {
  const ext = String(path || '').toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] || '';
  return EXT_MIME[ext] || null;
}

/** 'image' | 'video' | 'audio' | 'pdf' | null(글자 파일로 읽어도 되는 것) */
export function mediaKindOf(path) {
  const m = mimeOf(path);
  if (!m) return null;
  if (m === 'application/pdf') return 'pdf';
  return m.split('/')[0];
}

/** 앞부분에 0 바이트가 있으면 이진 파일로 본다. */
export function looksBinary(buf) {
  const n = Math.min(buf?.length || 0, 8192); // allow-literal: 앞 8KB만 본다
  for (let i = 0; i < n; i += 1) if (buf[i] === 0) return true;
  return false;
}

/** 코드 파일 맨 위 설명 주석을 줄 그대로 꺼낸다(#! 줄은 건너뜀, 최대 maxLines줄). */
export function headerCommentLines(text, maxLines = 14) {
  const out = [];
  for (const raw of String(text || '').split(/\r?\n/)) {
    const l = raw.trim();
    if (!out.length && (l.startsWith('#!') || l === '')) continue;
    if (!l.startsWith('//')) break;
    out.push(l.replace(/^\/\/\s?/, ''));
    if (out.length >= maxLines) break;
  }
  return out;
}
