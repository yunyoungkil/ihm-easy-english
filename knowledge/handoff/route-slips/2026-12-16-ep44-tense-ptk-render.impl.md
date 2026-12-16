구현 끝

## 바꾼 파일
- `videos/ep44-longform-tense-ptk/scripts/cuts.mjs` (신규 생성)
- `videos/ep44-longform-tense-ptk/scripts/render-cards.mjs` (신규 생성)
- `videos/ep44-longform-tense-ptk/scripts/build-sheet.mjs` (신규 생성)

## 길 안내와 다르게 한 것
- `videos/ep44-longform-tense-ptk/scripts/content.json`의 `sheet.rows.package`에 `why` 칸이 비어 있고 `originReason`만 채워져 있어(`scripts/transform-sheet.mjs`의 `validateSheet`는 `package` 행에서도 `why`가 비어 있으면 차단), `build-sheet.mjs`에서 `package` 행의 `why`가 비어 있을 때 같은 `content.json` 안의 `originReason`을 그대로 연결해 시트 검사가 막히지 않게 처리했다(`content.json`과 `scripts/` 공용 파일은 건드리지 않음).
- `compare-cuts.jpg` 가로 폭을 `2180px` 대신 여백 포함 실제 열 너비 합(`88 + 6*320 + 6*20 + 64 = 2192px`)에 맞춰 `2200px`로 잡았다.

## 확인 못 한 것
- 구현 일꾼 환경에서는 터미널 명령 실행이 허용되지 않아 `node --check`, `npm test`, `cuts.mjs`, `render-cards.mjs`, `build-sheet.mjs` 실제 실행과 생성 이미지 육안 확인은 수행하지 못했다(메인 AI가 이어서 실행·검증 예정).
