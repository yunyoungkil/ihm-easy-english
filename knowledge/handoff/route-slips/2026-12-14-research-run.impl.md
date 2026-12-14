구현 끝

## 바꾼 파일
- `scripts/research-run.mjs` (새 파일): `RESEARCH_CHAT_MARKER`, `GEMINI_RESEARCH_MODEL`, `GEMINI_RESEARCH_FAMILY`, `GEMINI_RESEARCH_EFFORT`, `GEMINI_RESEARCH_LIGHT`, `RESEARCH_PRINT_TIMEOUT`, `RESEARCH_TIMEOUT_MS`, `RESEARCH_DIR_REL`, `RESEARCH_SECTIONS`, `parseResearchArgs`, `resultRelOf`, `buildGeminiResearchSettings`, `buildGeminiResearchArgs`, `buildResearchPrompt`, `sectionText`, `checkResearchResult`, `runResearch` 및 CLI 실행부 구현.
- `scripts/tests/research-run.test.mjs` (새 파일): 설정·인자·첫 글·결과 틀 검사(`checkResearchResult`·`sectionText`) 및 `runResearch` 분기(제미나이 성공·틀 실패·클로드 차례·인자/약관/기다림 차단·`--dry-run`·일꾼 밖 파일 미되돌림 알림·멈춤 보고·시간 초과·덮어쓰기) 단위 시험 작성.
- `package.json`: `scripts`에 `"research-run": "node scripts/research-run.mjs"` 추가, `scripts.test` 끝에 `scripts/tests/research-run.test.mjs` 추가.
- `.gitignore`: `output/ai-split/` 바로 아래에 `output/research/` 추가.

## 길 안내와 다르게 한 것
- 없음.

## 확인 못 한 것
- 터미널 실행이 막힌 환경이라 `node --test scripts/tests/research-run.test.mjs`, `npm test`, 실제 `agy` 실전 1회 실행은 아직 돌리지 못함(띄우는 프로그램이 ③의 명령을 이어서 확인).

## 고쳐 쓰기
- `scripts/tests/research-run.test.mjs` 수정:
  1. `runResearch (마): --dry-run` 시험(375줄)의 인자 배열에 빠져 있던 `'--dry-run'`을 추가해 `findAgy`까지 넘어가지 않고 종료 코드 0으로 미리 보기가 출력되도록 고침.
  2. `runResearch 멈춤 보고 · 시간 초과 · --engine 덮어쓰기` 시험(418줄)에서 같은 임시 폴더·같은 시각·기본 `slug`를 공유해 앞의 멈춤 보고 테스트가 만든 결과 파일(`멈춤: 자료 없음`)을 뒤의 시간 초과 테스트가 그대로 읽어 종료 코드 3이 나오던 문제를 고치기 위해, 세 시나리오를 각각 별도 `withTmp`로 분리하고 `--engine` 덮어쓰기의 `--why` 허용(종료 0) 검증도 함께 채움.
- 확인 못 한 것: 터미널 실행이 막힌 환경이라 수정 후 `node --test scripts/tests/research-run.test.mjs`와 `npm test` 재실행은 띄우는 프로그램이 이어서 확인해야 함.
