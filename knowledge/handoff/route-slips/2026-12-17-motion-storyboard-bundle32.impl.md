구현 끝

## 바꾼 파일
- `scripts/transform-sheet.mjs` (Hydrogen 구현: `STORYBOARD_SINCE`·`STORYBOARD_METHOD`·`STORYBOARD_LONGFORM_MAX_PANELS_PER_SHEET`·`STORYBOARD_SHORTS_MAX_SHEETS`, `buildStoryboardPanel`·`buildStoryboardFromCutPlan`, `storyboardProblems`·`storyboardWarnings`, `validateSheet`·`classifySheetProblems` 연결)
- `scripts/outlier-report-view.mjs` (Hydrogen 구현: `.sb-*` CSS, `renderStoryboardSection`, `#sec-approve` 안 썸네일 아래·승인 버튼 위 펼침, 콘티 있는 시트 기존 정지 카드 `<details id="sec-still-cards">` 접기)
- `scripts/youtube-analytics-server.mjs` (Hydrogen 구현: `/transform-images/.../storyboard/` 서빙 허용 및 `..` 차단)
- `knowledge/playbooks/comparison-sheet-playbook.md` (Hydrogen 구현: 3절 F항·5절·6절 가 방식 그림 콘티 규격 반영)
- `.agents/skills/episode-planning/references/04-visual-and-assets.md` (Hydrogen 구현: 3절 1번 가 방식 확정 규격 반영)
- `.claude/skills/episode-planning/references/04-visual-and-assets.md` (Hydrogen 구현: `.agents/` 사본과 바이트 일치)
- `scripts/workflow-map.mjs` (Hydrogen 구현: `Y3.checks`·`Y3_REVIEW.checks` 그림 콘티 항목 추가)
- `scripts/tests/transform-sheet.test.mjs` (서버 재시작으로 Hydrogen 대화가 7개 파일 작성 직후 종료되어 메인 Neon XHigh가 시험 파일만 이어 완성)

## 길 안내와 다르게 한 것
- 없음. (서버 재시작으로 끊긴 마지막 시험 파일 `scripts/tests/transform-sheet.test.mjs`만 메인이 설계 5번 ①~⑨ 그대로 작성)

## 확인 못 한 것
- 전체 시험(`npm test`), 대시보드 서버 재시작 후 `test-client-syntax.mjs`, 브라우저 실화면 확인은 메인 검증 단계에서 실행.
