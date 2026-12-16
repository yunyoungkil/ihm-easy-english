// EP43 화면 자리값(1080×1920 기준, 메인이 사진 격자로 잰 값).
// 가림 자리 출처: 구글 공식 문서 "Universal Vertical & Horizontal Safe Zones for Video on YouTube"
//   https://services.google.com/fh/files/helpcenter/ytadsafezones.pdf — 세로 1080×1920 그림 "YouTube | Vertical Video Ads · Safe Zone":
//   위 288 · 아래 672 · 오른쪽 192 · 왼쪽 48px(안전 영역 x 48~888, y 288~1248).
export const SAFE = {
  overlay: { top: 288, bottom: 672, right: 192, left: 48 },
  hookTop: 300, // 위 띠 시작(288 아래)
  subBottom: 1240, // 아래 띠 끝(1248 위)
  rightEdge: 888, // 핵심 글자·얼굴 오른쪽 끝
};

// 위 훅 바로 아래 단어 줄(coffee · pizza · tomato · banana)
export const STAGE = {
  top: 478,
  left: 72,
  fontSize: 38,
  minFontSize: 34,
  markSize: 34,
  gap: 10,
  sepGap: 22,
  maxRight: 888,
};

// 큰 판정 표시(컷 3 왼쪽 빈 벽, 컷 4 딸 머리 위 책장)
export const BIG = {
  'left-stack': { x: 96, y: 540, size: 104, gap: 24, dir: 'column' },
  'over-daughter': { x: 744, y: 452, size: 100 },
};

// 컷 5 원리 카드(버·내·너)
export const CARD = {
  top: 640,
  centerX: 468,
  strongSize: 240,
  weakSize: 96,
  noteSize: 34,
  noteGap: 20,
  colGap: 28,
};

// 위 띠와 단어 줄 뒤 어둠 높이
export const TOP_SHADE_H = 700;
