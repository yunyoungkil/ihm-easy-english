// EP42 화면 자리값(1080×1920 기준).
// 가림 자리 출처(2026-12-15 확인): 구글 공식 문서 "Universal Vertical & Horizontal Safe Zones for Video on YouTube"
//   https://services.google.com/fh/files/helpcenter/ytadsafezones.pdf — 세로 1080×1920 그림 "YouTube | Vertical Video Ads · Safe Zone":
//   위 288 · 아래 672 · 오른쪽 192 · 왼쪽 48px(안전 영역 x 48~888, y 288~1248). 광고용이라 일반 쇼츠보다 넓게 가리는 가장 보수적인 값이다.
//   일반 쇼츠 가림값은 공식 숫자가 없고 외부 도구끼리 다르다(위 144~180 · 아래 390~470) — 합격 기준 5번 "공식 안내"에 맞춰 공식 값을 쓴다.
export const SAFE = {
  overlay: { top: 288, bottom: 672, right: 192, left: 48 },
  hookTop: 300, // 위 띠 시작(288 아래)
  subBottom: 1240, // 아래 띠 끝(1248 위)
  rightEdge: 888, // 핵심 글자·얼굴 오른쪽 끝
};

// flap-board-v1.jpg를 1080폭 cover로 깔았을 때 줄마다 네 꼭짓점(왼위, 오위, 오아래, 왼아래). 안내판이 오른쪽으로 살짝 내려가 사다리꼴이다.
export const BOARD_ROWS = {
  munich: [[36, 422], [1080, 680], [1080, 858], [36, 656]],
  florence: [[36, 688], [1080, 860], [1080, 1002], [36, 924]],
};
// 컷마다 안내판을 위아래로 옮겨 강조 줄이 안전 영역 가운데 오게 한다(px, +는 아래로).
export const BOARD_SHIFT = { munich: 110, florence: -110 };

// flap-board-v3.jpg(3072×5504, 9:16 정면 수평)를 1080×1920 cover로 깔았을 때 실측 좌표(2026-12-16 격자 확인).
// 보드 외곽 y=540~1172(위 훅 y=300~455 아래 · 아래 띠 y=1174~1232 위). 모든 blank는 x≤869(< SAFE.rightEdge 888).
export const BOARD_V2 = {
  image: 'flap-board-v3.jpg',
  rows: {
    munich: { band: { y0: 610, y1: 728 }, blank: { x0: 545, y0: 620, x1: 802, y1: 718 }, fontSize: 56 },
    florence: { band: { y0: 736, y1: 854 }, blank: { x0: 679, y0: 746, x1: 869, y1: 844 }, fontSize: 44 },
  },
};

// thumbB-board-v2.jpg(3072×5504, 9:16)를 1080×1920 cover로 깔았을 때 MUNICH 오른쪽 빈 플랩 2칸 실측 좌표.
export const THUMB_B_TILE = { x0: 800, y0: 850, x1: 1036, y1: 1082, fontSize: 118 };

// traveler-pass-v1.jpg(3072×5504, 9:16)를 1080×1920 cover로 깔았을 때 탑승권 위쪽 절반 글자 자리(2026-12-16 메인 실측, 50px 격자).
// 탑승권 네 꼭짓점 ≈ 왼위(145,728)·오위(345,685)·오아래(450,1195)·왼아래(250,1238, 손에 가림), 왼쪽으로 약 12도 기울어짐.
// cx·cy = 글 상자 가운데, w·h = 기울이기 전 글 상자 크기, rotate = CSS 회전(도, 음수 = 시계 반대). 손(y≥1120)·아래 띠(y≥1130)와 안 겹친다.
export const PASS_V2 = { cx: 275, cy: 854, w: 180, h: 120, rotate: -12, fontSize: 36, fontSize2: 34 };

// 탑승권을 '진짜 탑승권'처럼 보이게 하는 무늬(12/16 백지 눈: 빈 하얀 판은 목업처럼 보임). 글자 없이 줄·막대만(34px 규칙과 무관한 무늬).
// 층 하나를 탑승권 왼위 꼭짓점(left·top)에 놓고 transform-origin 0 0 · rotate(rotate도)로 돌린다. 아래 값은 그 층 안의 좌표(px).
// 무늬는 탑승권 안쪽에만 둔다(가장자리 띠 없음 — 꼭짓점 실측 오차로 바깥 배경에 번질 수 있어서). 색은 multiply로 종이 명암을 살린다.
export const PASS_SKIN = {
  left: 145, top: 728, w: 205, h: 479, rotate: -12,
  fields: [{ x: 18, y: 224, w: 72, h: 9 }, { x: 102, y: 224, w: 46, h: 9 }, { x: 18, y: 246, w: 54, h: 9 }, { x: 84, y: 246, w: 70, h: 9 }],
  fieldColor: '#A39F97',
  tear: { y: 296, x0: 10, x1: 195, color: '#9A968E' },
  barcode: { x: 22, y: 318, w: 160, h: 62, color: '#2B2B2B' },
};
