구현 끝

- 바꾼 파일(모두 새로 만듦):
  - `videos/ep43-shorts-banana-stress/scripts/cuts.mjs`
  - `videos/ep43-shorts-banana-stress/scripts/layout.mjs`
  - `videos/ep43-shorts-banana-stress/scripts/render-cards.mjs`
  - `videos/ep43-shorts-banana-stress/scripts/build-sheet.mjs`
- 길 안내와 다르게 한 것:
  - 없음(길 안내의 자리값·색·SVG 판정선·단어 줄/큰 판정/원리 카드/아래 대사 띠/썸네일/비교 그림 2종/시트 구조를 그대로 따랐다. `content.json`·EP42 파일은 수정하지 않았다).
- 확인 못 한 것:
  - 이 대화는 터미널 명령이 막혀 있어 `node --check`·`npm test`·`cuts.mjs`·`render-cards.mjs`·`build-sheet.mjs`·`check-gate` 실행 및 실제 렌더 이미지(겹침·잘림·안전 영역·글자 줄바꿈) 확인은 하지 못했다.
  - 참고: `scripts/transform-sheet.mjs`의 `packageProblems`는 태그 최소 8개(`MIN_TAGS = 8`)와 `tagCheck` 배열(`{ tag, verdict }`)을 검사하므로, `content.json`의 `rows.tags`(5개)·`rows.tagCheck`(문자열)를 그대로 옮긴 시트에서 `check-gate` 실행 시 해당 항목이 걸릴 수 있다(규칙상 `content.json`은 건드리지 않았다).
