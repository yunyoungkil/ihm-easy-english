구현 끝

## 바꾼 파일
- `scripts/ai-split.mjs`: `pickEngine`에 `now = new Date()` 인자를 추가하고, 후보가 2개 이상 `ok`이면서 모두 `weekUsed`와 올바른 `weekResetsAt`이 있을 때 `rate = (1 - weekUsed) / Math.max((Date.parse(weekResetsAt) - now) / 3600000, 1)`이 큰 쪽을 먼저 고르도록 변경(동점 1e-9 이하는 5시간 쓴 비율·기본 순서, 누락 시 기존 규칙 유지). rate를 쓴 경우 `reason`에 ` · 다시 채워지기 전 시간당 남는 몫 ...`(소수 첫째 자리, 후보 순서)을 덧붙임. `startDelegation`·`splitBriefingLine`의 `pickEngine` 호출에 `now`를 넘기고 머리 주석을 갱신함.
- `scripts/review-run.mjs`: `defaultRevert`·`revertUnexpected` 및 `runReview`의 `revertImpl` 인자를 제거. 제미나이·클로드 검사 정리에서 `changes.unexpected`를 되돌리지 않고 `⚠ 일꾼 밖에서 바뀐 파일(되돌리지 않음 — 메인·자동 일이 바꾼 것으로 봄) — 메인이 내용을 보고 판단: <목록>` 한 줄만 출력하며, 성공 판정(`ok`)에서 밖 파일·되돌림 조건을 제거함. 14줄 머리 설명과 343줄 검사 글을 새 동작대로 고침.
- `scripts/impl-run.mjs`: `defaultRevert`·`revertUnexpected` 가져오기와 `revertImpl` 인자를 제거. 대화마다 `changes.unexpected`를 모았다가 끝 정리에서 위와 같은 알림 한 줄만 출력하고, 성공 판정(`ok`)에서 되돌린·알림 파일 조건을 제거함. 9~10줄 머리 설명을 새 동작대로 고침.
- `scripts/tests/ai-split.test.mjs`: `pickEngine(시간당 남는 몫)` 시험 추가((가) 12/14 실측 꼴, (나) `weekResetsAt` 누락 시 옛 규칙, (다) rate가 커도 5시간 0.85면 제외, (라) 같은 채워짐 시각이면 옛 규칙과 동일, 1시간 미만 묶기). 기존 `pickEngine 표` 기대값은 바꾸지 않음.
- `scripts/tests/review-run.test.mjs`: `revertUnexpected` 가져오기와 단독 시험 제거, 제미나이 길 밖 파일 변경 시험을 알림만 출력·파일 유지·종료 0 기대로 수정.
- `scripts/tests/impl-run.test.mjs`: `runImpl ⑤` 시험을 알림만 출력·파일 유지·종료 0 기대로 수정.

## 길 안내와 다르게 한 것
- 없음.

## 확인 못 한 것
- 터미널 명령이 막혀 있어 `node --test scripts/tests/ai-split.test.mjs`, `node --test scripts/tests/review-run.test.mjs`, `node --test scripts/tests/impl-run.test.mjs`, `npm test`, `npm run split -- status`를 직접 실행하지 못함(띄우는 프로그램이 실행 예정).
