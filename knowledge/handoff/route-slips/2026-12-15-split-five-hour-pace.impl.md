구현 끝

## 바꾼 파일
- `scripts/ai-split.mjs`
  - `SPLIT_RULES`에 `fiveHourGap: 0.15` (`// allow-literal: ...`) 추가
  - `pickEngine`에서 두 후보 모두 `state === 'ok'`이고 두 후보 모두 `fiveHourUsed`가 유한 숫자(`isNum`)일 때, 차이가 `fiveHourGap`(기본 `0.15`) 이상이면 5시간 쓴 비율이 낮은 쪽을 선택하고 `fiveHourGapPct`와 `5시간 차이 N%p라 덜 쓴 쪽` 사유를 반환하도록 수정(한쪽이라도 모르거나 차이가 기준 미만이면 기존 주간 규칙으로 넘어가며 `fiveHourGapPct: null` 유지)
  - `splitBriefingLine`에서 `pick.fiveHourGapPct != null`일 때 `→ 새 구현은 <엔진>(5시간 차이 <N>%p라 덜 쓴 쪽)`으로 표시하도록 수정
- `scripts/tests/ai-split.test.mjs`
  - 기존 테스트 2곳(120행 경계 5시간 `0.8`, 176-199행 시간당 남는 몫)을 5시간 차이 15%p 미만 조건에 맞게 조정하고, 기존 `0.8` vs `0.1`은 5시간 차이로 제미나이가 뽑힘을 함께 확인
  - `pickEngine(5시간 몫 맞추기 · 12/15 논의) 및 splitBriefingLine 문구` 테스트 추가(경계 15%p/14%p, `fiveHourUsed: null` 폴백, `role: 'review'` 반대 회사 강제, 12/15 11:46 실제 기록 재현, 브리핑 줄 문구)
- `scripts/agent-concurrency-guard.mjs`
  - `./ai-split.mjs`의 `loadLedger`를 단방향으로 가져오도록 추가(`REPO_DIR` 계산 포함)
  - `SPLIT_RECORD_WINDOW_MS`(30분), `FUTURE_SKEW_MS`(1분) 상수(`// allow-literal: ...`) 및 `checkSonnetSplitRecord` 추가(최근 30분 안, 진행 중 `!e.end`, `role === 'implement'`, `engine === 'claude'`, `override` 시 비어 있지 않은 `why` 확인)
  - `main()`에서 `tool_name === 'Agent'`일 때 `transcript_path`가 있으면 `checkAgentLimit`을 먼저 확인하고, 이어서 `checkSonnetSplitRecord`를 검사해 미충족 시 `stderr` 출력 후 종료 코드 `2`로 차단하도록 수정
- `scripts/tests/agent-concurrency-guard.test.mjs`
  - `checkSonnetSplitRecord` 단위 시험 및 `node scripts/agent-concurrency-guard.mjs` 끝단(`spawnSync`) 시험 추가(기록 없음, 최근 30분 안 진행 중 기록, 31분 전 만료, 이미 끝남, 다른 역할/엔진, 덮어쓰기 이유 유무, `sonnet-worker` 아닌 에이전트 통과)

## 길 안내와 다르게 한 것
- 없음 (길 안내 ①~②의 규격대로 구현함)

## 확인 못 한 것
- 명령(터미널)이 막힌 구현 일꾼 환경이라 `node --test scripts/tests/ai-split.test.mjs`, `node --test scripts/tests/agent-concurrency-guard.test.mjs`, `npm test`는 직접 실행하지 못했습니다. 띄우는 프로그램(③ 끝단 시험)에서 실행해 확인해야 합니다.
