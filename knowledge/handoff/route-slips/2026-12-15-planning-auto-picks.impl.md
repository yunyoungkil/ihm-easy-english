구현 끝

## 바꾼 파일
- `scripts/planning-auto-picks.mjs` (신규): 유튜브(최대 2건)·가전 블로그(최대 1건)·영어 블로그(최대 1건)에서 전체 최대 3건의 추천 후보와 권장 공개 시기를 계산·저장·읽기(`buildAutoPicks`, `loadAutoPicks`, `writeAutoPicks`, CLI 진입점).
- `scripts/tests/planning-auto-picks.test.mjs` (신규): 상한·균형 배정, 30일/3배↑/비교육·트렌드 제외/`findTopicOverlaps`·시청자 고민·`urgent` 메모·상시형·표본 보류, 가전 2갈래·1.15↑·자기 잠식 제외·대기열 미수정, 영어 `LONGFORM`·기작성 제외·`null` 유지, 깨진 JSON/누락 파일 처리, 저장·읽기 왕복 시험.
- `scripts/daily-loop.mjs`: `nextInput` 뒤, `workflowMap` 앞에 `planningAutoPicks` 단계 추가.
- `scripts/loop-data-sync.mjs`: `SYNC_INCLUDE`에 `'data/planning'` 추가.
- `scripts/planning-board.mjs`: `loadAutoPicks` 연동해 `buildPlanningBoard` 반환에 `autoPicks`(각 후보 `ownerNote` 포함) 탑재 및 `summarizePlanningNotesForNextInput`에 `autoPicks.picks` 키 조회 보강.
- `scripts/tests/planning-board.test.mjs`: `autoPicks` 미존재 시 `null`, 존재 시 `ownerNote` 연결 및 `summarizePlanningNotesForNextInput` 반영 시험 추가.
- `scripts/youtube-analytics-server.mjs`: `gPlanAutoPicksOpen` 상태, `renderPlanningAutoPicksHtml(board)` 접이식 추천 후보 UI(`⭐ 관심`·`⏸️ 보류`·`✕ 해제`·한 줄 메모 저장), `renderPlanningTab()` 삽입, `bindPlanningEvents()` 이벤트 바인딩 추가(기존 `POST /api/planning-board/note` 재사용, 인라인 `onclick` 없음).
- `scripts/test-client-syntax.mjs`: `fixtures.gPlanningBoard.autoPicks` 샘플 및 `expectedMarkers.renderPlanningTab` 마커 추가.
- `scripts/workflow-map.mjs`: `Y1`·`Y2`·`B1`·`E1` `scripts`에 `scripts/planning-auto-picks.mjs`, `Y2`·`B1`·`E1` `dataInputs`에 `data/planning/auto-picks.json`(`optional: true`), `DAILY_LOOP_STEPS`에 `planningAutoPicks` 등록.
- `package.json`: `scripts.test`에 `scripts/tests/planning-auto-picks.test.mjs` 추가.

## 길 안내와 다르게 한 것
- 없음.

## 확인 못 한 것
- 명령(터미널) 실행이 막힌 환경이므로 길 안내 ③의 단위 시험(`node --test ...`, `npm test`), `node --check scripts/youtube-analytics-server.mjs`, `node scripts/planning-auto-picks.mjs` 실실행, 대시보드 서버 재시작 후 `node scripts/test-client-syntax.mjs` 및 브라우저(1400px·400px) 실화면 확인은 실행하지 못함(상위 프로그램이 뒤이어 ③의 명령으로 실행 예정).

## 고쳐 쓰기
- `scripts/tests/planning-auto-picks.test.mjs` 2번 시험: `makeFixtureRepo()`에 최근 소재 중복 제외용 `VID_OVERLAP`(chocolate, 90배)가 들어 있는데 시험에서 `recentTopics: {items: []}`로 호출해 제외되지 않던 문제를 `recentTopics: {items: [{label: 'EP30', words: ['chocolate']}]}`로 바로잡음.
- `scripts/tests/planning-auto-picks.test.mjs` 3번 시험: "2편만 남기기" 주석과 달리 `VID_OVERLAP.json`이 남아 유효 최근 30일 3배↑ 표본이 3편(`'충분'`)으로 계산되던 문제를 `VID_OVERLAP.json`까지 함께 삭제해 2편(`'보류'`)이 되도록 고침.
- `npm test`의 `briefing` 6,000자 미만 실패 원인 안내: 이번 작업에서 바꿀 수 있는 10개 파일 밖(`scripts/briefing.mjs`, `scripts/session-briefing-core.mjs`, `scripts/growth-rules.mjs`, `scripts/growth-check.mjs`, `knowledge/now.md`, `scripts/tests/briefing-playbook-guard.test.mjs`)에서 결정되는 브리핑 총 글자 수 문제이며, `workflow-map.mjs`·`package.json` 변경은 브리핑 출력에 영향을 주지 않음을 코드로 확인함(권한 밖 파일이라 손대지 않고 보고).
- 확인 못 한 것: 터미널 실행이 막혀 있어 수정 후 `node --test scripts/tests/planning-auto-picks.test.mjs` 및 `npm test` 재실행은 상위 프로그램에서 확인 필요.
