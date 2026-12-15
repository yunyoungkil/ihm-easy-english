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
