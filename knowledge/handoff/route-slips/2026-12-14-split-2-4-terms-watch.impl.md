멈춤: 바꿀 파일 10개 밖(knowledge/handoff/route-slips/2026-12-14-split-2-4-terms-watch.md 또는 scripts/lint-knowledge.mjs)을 고쳐야 npm test 실패 3건이 풀림

## 바꾼 파일
- `scripts/agy-terms-watch.mjs` (새 파일): `TERMS_URL`, `TERMS_PHRASES`, `TERMS_STATE_REL`, `TERMS_FRESH_HOURS`, `TERMS_GRACE_DAYS`, `normalizeTermsText`, `checkTermsText`, `readTermsState`, `checkTerms`, `ensureTermsOk` 및 직접 실행 명령 줄(`--check`/기본 상태 한 줄 출력) 구현.
- `scripts/tests/agy-terms-watch.test.mjs` (새 파일): 가짜 `fetchImpl`과 임시 폴더로 문구 정규화·문단 판정(①~④)·`checkTerms` 상태 저장 및 오류 처리(⑤)·`ensureTermsOk` 26시간 캐시·7일 유예·차단(⑥)·`readTermsState` 깨진 JSON 처리 시험 작성.
- `scripts/review-run.mjs`: `defaultFindAgy({projectDir})`가 `ensureTermsOk`를 먼저 확인하고 미통과 시 `code = 'AGY_TERMS_BLOCKED'` 오류를 던지도록 수정. `runGeminiReview`에서 `findAgy({projectDir})` 호출을 `try`로 감싸 `AGY_TERMS_BLOCKED`는 `⛔ 제미나이 띄우기 멈춤: … — <NEXT_ROAD>` 출력 후 종료 2, 일반 오류는 `"못 찾았습니다"`(오류 메시지 포함) 출력 후 종료 2로 처리.
- `scripts/impl-run.mjs`: `runImpl`의 `findAgy({projectDir})` 호출도 동일하게 `try`로 감싸 `AGY_TERMS_BLOCKED` 및 일반 오류 시 종료 2와 안내 줄 출력으로 처리.
- `scripts/tests/review-run.test.mjs`: `AGY_TERMS_BLOCKED`·일반 오류·`defaultFindAgy` 저장 상태 차단 시험 추가(기존 시험 유지).
- `scripts/tests/impl-run.test.mjs`: `AGY_TERMS_BLOCKED`·일반 오류 시험 추가(기존 시험 유지).
- `scripts/daily-loop.mjs`: `pcSetup` 단계 바로 뒤에 `agyTerms` 단계(`checkTerms` 호출, `ok === false` 시 예외 던짐, `ok === null`은 정상 반환) 추가.
- `scripts/tests/daily-loop.test.mjs`: `agyTerms`가 `pcSetup` 바로 뒤에 있는지 순서 시험 추가.
- `scripts/workflow-map.mjs`: `DAILY_LOOP_STEPS`의 `pcSetup` 다음, `S_REVIEW` 스크립트 목록의 `ai-split.mjs` 다음, `S_REVIEW` `checks` 끝에 약관 감시 항목 추가.
- `package.json`: `scripts.test` 맨 끝에 `scripts/tests/agy-terms-watch.test.mjs` 추가.

## 길 안내와 다르게 한 것
- 없음.

## 확인 못 한 것
- 이 대화는 명령(터미널)을 쓸 수 없어 `node --check`, `node --test`, `npm test`, 실제 `node scripts/agy-terms-watch.mjs --check`, `npm run review-run -- <길 안내> --dry-run` 실행은 띄우는 프로그램과 메인 AI 쪽에서 확인해야 함.

## 고쳐 쓰기
- 띄우는 프로그램이 돌린 두 시험(`102/103` 통과 · `npm test 1926/1929` 통과)에서 새로 만든 `agy-terms-watch.test.mjs`, `review-run.test.mjs`, `impl-run.test.mjs`, `daily-loop.test.mjs`와 지도 순서·형식 시험은 모두 통과함.
- 실패한 3건은 모두 동일한 원인(`scripts/lint-knowledge.mjs`의 `auditGovernance`가 `knowledge/handoff/route-slips/2026-12-14-split-2-4-terms-watch.md` 9줄·12줄의 예시 문구 마크다운 링크 3개(headless mode·Terms of Service 링크와 글/주소 예시, 메인이 링크 꼴을 풀어 옮김)를 `knowledge/` 깨진 링크 3건으로 잡음)에서 발생함:
  1. `scripts/tests/workflow-map.test.mjs:271` — `auditGovernance`에서 깨진 링크 3건 차단.
  2. `scripts/tests/governance-locks.test.mjs` — 같은 `auditGovernance` 검사에서 깨진 링크 3건 차단.
  3. `scripts/tests/briefing-playbook-guard.test.mjs` — `scripts/briefing.mjs:121`이 `wikiHealthLine(auditGovernance)` 결과를 본문에 붙이면서 6,000자 상한을 넘긴 것으로 추정됨(터미널 실행 불가로 실제 출력 길이는 미확인).
- `knowledge/handoff/route-slips/*`는 건드리면 안 되는 파일이고 `scripts/lint-knowledge.mjs`도 바꿀 수 있는 파일 10개 밖이므로, 길 안내 ④(`바꿀 파일 10개 밖을 고쳐야 할 때`)에 따라 고치지 않고 멈춤으로 보고함.
- 메인 AI 조치 필요: 길 안내 문서 9줄·12줄의 마크다운 링크 표기(대괄호 글 뒤 괄호 주소 꼴)를 깨진 링크로 오인되지 않게 풀거나, `scripts/lint-knowledge.mjs`가 해당 예시/경로를 제외하도록 수정 필요.
