# 길 안내 한 장 · 작은 일은 검사 없이 닫기(100줄·위험 코드 기준) + 메인 직접 수정 30줄 넘으면 커밋 막기

- 논의: -
- 단계: S_REVIEW
- 만든 때: 2026-12-14
- 도장: 2026-12-14-no-review-and-direct-limit.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 대표님 12/14 결정 ②: 다른 회사 새 대화 검사는 **코드가 100줄(시험 빼고)을 넘거나 위험 코드(훅·발행·업로드·서버·계정·돈·매일 루프)를 건드릴 때만** 붙인다. 그 밖은 메인이 바뀐 부분을 읽고 자동 시험 통과로 닫는다. 지금은 길 안내를 닫으려면 검사 결과가 꼭 있어야 해서 작은 일도 검사를 기다리며 열려 있다 → 작은 일은 `done --no-review`로 닫는 길을 만든다. 크기·위험은 사람 말이 아니라 코드가 잰다(공통 규칙 "결정적 검사는 코드로").
- 대표님 12/14 결정 ①: 메인이 직접 고치는 코드는 **시험 파일을 빼고 30줄 이하·새 코드 파일 없음**뿐이다. 그 밖의 코드는 길 안내 한 장으로 맡긴다. 이것도 커밋 검사가 잰다: 코드가 30줄을 넘거나 새 코드 파일이 있는 커밋은 메시지에 `길 안내: <경로>` 줄이나 `직접 한 이유: …` 줄이 있어야 저장된다(급한 수리 등 메인이 꼭 해야 했던 경우의 탈출구).
- 병합·되돌리기·골라 담기 커밋(다른 PC 변경을 받는 커밋)은 이 30줄 검사를 건너뛴다.
- 기존 검사(아래 모델 서명 + 코드 → 길 안내 도장)는 그대로 둔다.
- 새 숫자 상수에는 `// allow-literal: 대표님 12/14 결정`.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: 이 길 안내, `scripts/route-slip.mjs`(머리 설명 1~10줄, `slipStatus`·`recordReview`·`closeSlip` 205~235줄, `pickChangeableFiles`, CLI 370~440줄 특히 `done`), `scripts/tests/route-slip.test.mjs`, `scripts/commit-guard.mjs`(196~260줄 3-2 길 안내 검사·`SLIP_LINE_RE`·`CODE_DIR_RE`·`LOWER_MODEL_SIGNATURE`, 1128~1170줄 `--commit-msg` 처리와 `report`), `scripts/tests/commit-guard.test.mjs`(`findLowerModelSlipProblems` 시험이 있는 곳).

**바꿀 파일**
1. `scripts/route-slip.mjs`
   - 내보내기 `NO_REVIEW_MAX_LINES = 100`, `RISK_PATH_RES`(정규식 목록): `^\.githooks/`, `^\.claude/`, `^\.gemini/`, `^scripts/(commit-guard|model-gate|agent-concurrency-guard|pc-sync)\.mjs$`, 경로에 `hook`(대소문자 무시), 경로에 `publish|upload|studio|oauth|token|adsense|payment|billing`(대소문자 무시), `^scripts/blog/`, `server\.mjs$`, `daily-loop`. `isRiskPath(path)`.
   - 내보내기 `isTestPath(path)`: `^scripts/tests/` 또는 `\.test\.(mjs|js)$`. `isCodePath(path)`: 확장자 `mjs|js|cjs|ts|py|ps1|sh|bat|cmd`.
   - 내보내기 `measureSlipChange({slipRel, files, runGit})` → `{lines, testLines, codeFiles, commits}`. `runGit(args)`는 git 출력 글을 돌려주는 함수(시험에서 가짜로 넣음, 기본은 `spawnSync('git', …)`). 셈: ① `git log --format=%H -F --grep=<"길 안내: " + slipRel>`로 찾은 커밋마다 `git show --numstat --format= <해시>` ② 아직 안 올린 변경 `git diff --numstat HEAD -- <files…>` ③ `files` 중 git이 모르는 새 파일은 줄 수. 코드 파일(`isCodePath`)만 세고 시험 파일은 `testLines`로 따로, 그 밖(문서·JSON)은 안 센다. 이진 파일(`-`)은 0.
   - `closeSlip(slipPath, {at, noReview})`: `noReview`가 있으면 검사 결과 대신 구현 도장이 있는지 보고(없으면 에러 '구현 도장이 없습니다'), `closed = {at, noReview}`로 적는다. 없으면 지금과 같다.
   - CLI `done <길 안내> --no-review`: 길 안내 글에서 `pickChangeableFiles`로 바꿀 파일을 뽑고 → 위험 파일이 하나라도 있으면 거절(`위험 코드라 다른 회사 검사가 필요합니다: <파일들> — npm run review-run -- <길 안내>`) → `measureSlipChange` → `lines`가 0이면 거절(`바뀐 코드를 못 찾았습니다 — 커밋 메시지에 "길 안내: <경로>" 줄이 있는지, 아직 안 올린 변경이 있는지 확인`) → `lines > NO_REVIEW_MAX_LINES`면 거절(`코드 N줄(시험 빼고)이라 다른 회사 검사가 필요합니다(100줄 넘음)`) → 통과면 `closeSlip(…, {noReview: {lines, testLines, files: codeFiles, rule: '2026-12-14 대표님: 100줄 이하·위험 코드 없음'}})`, 출력 `검사 없이 닫았습니다: 코드 N줄(시험 M줄 따로)·위험 코드 없음`. `--no-review` 없는 `done`은 지금과 같다. 쓰는 법 글(머리 설명·CLI 안내)에 `done <길 안내> [--no-review]`.
2. `scripts/commit-guard.mjs`
   - 내보내기 `DIRECT_CODE_MAX_LINES = 30`, `findDirectCodeOverLimit(message, rows)` — `rows = [{path, added, deleted, status}]`(커밋에 담긴 것). 코드 = `^scripts/.*\.(mjs|js|cjs)$` 또는 `^\.githooks/`, 단 `^scripts/tests/`는 뺀다. `lines` = 코드 줄 더하기+빼기 합, `newFiles` = 코드 중 `status === 'A'`. `lines > 30` 또는 `newFiles`가 있고, 메시지(주석 줄 `#` 빼고)에 `SLIP_LINE_RE` 줄도 `^직접 한 이유:\s*\S.{3,}` 줄도 없으면 문제 한 줄: `[메인 직접 수정 30줄 넘음] 코드 N줄(시험 빼고)·새 코드 파일 K개 — 길 안내 한 장으로 맡기고 커밋 메시지에 "길 안내: knowledge/handoff/route-slips/<파일>.md" 줄을 넣거나, 메인이 꼭 해야 했으면 "직접 한 이유: …" 한 줄(2026-12-14 대표님 결정)`.
   - `--commit-msg` 처리: `git diff --cached --numstat --no-renames`와 `git diff --cached --name-status --no-renames`로 `rows`를 만들어 부른다. git 폴더에 `MERGE_HEAD`·`CHERRY_PICK_HEAD`·`REVERT_HEAD`가 있거나 `rebase-merge`·`rebase-apply` 폴더가 있으면 이 검사만 건너뛴다(git 폴더는 `git rev-parse --git-dir`). 읽기 실패는 이 검사만 건너뛴다(기존 `lowerProblems`와 같은 try 꼴). 나온 문제는 기존 문제들과 같은 길로 보고해 커밋을 막는다.
3. 시험
   - `scripts/tests/route-slip.test.mjs`에 새 시험: `isRiskPath`(훅·서버·발행·블로그·매일 루프 참, 메모 도구(work-memo) 거짓), `measureSlipChange`(가짜 `runGit`: 커밋 1개 코드 40줄+시험 200줄+문서 10줄 → `lines 40`·`testLines 200`), `done --no-review`(임시 폴더 길 안내: 작은 일 통과·`closed.noReview` 기록 / 위험 파일 거절 / 120줄 거절 / 0줄 거절 / 구현 도장 없음 거절). 기존 시험 기대값은 바꾸지 않는다.
   - `scripts/tests/commit-guard.test.mjs`에 새 시험: 코드 31줄·길 안내 줄 없음 → 문제 1 / 같은 커밋 + `길 안내:` 줄 → 0 / `직접 한 이유:` 줄 → 0 / 시험 파일만 300줄 → 0 / 새 코드 파일 5줄 → 문제 1 / 코드 30줄 정확히 → 0 / 문서·JSON만 500줄 → 0.

**건드리면 안 되는 파일**: `scripts/ai-split.mjs`·`scripts/review-run.mjs`·`scripts/impl-run.mjs`·`scripts/research-run.mjs`·`scripts/model-gate.mjs`, `.githooks/` 안 파일(검사 본체만 고침), `CLAUDE.md`·`AGENTS.md`·`.agents/`·`knowledge/`(문서는 메인), 기존 길 안내·도장 파일.

## ③ 끝단 시험과 통과 기준
1. `node --test scripts/tests/route-slip.test.mjs` 통과.
2. `node --test scripts/tests/commit-guard.test.mjs` 통과.
3. `npm test` 실패 0.
4. 메인이 끝단 확인: 이 길 안내 커밋 자체가 `길 안내:` 줄로 통과하는지, 30줄 넘는 코드 변경을 길 안내 줄 없이 임시 커밋해 보면 막히는지(되돌림), 작은 길 안내 하나를 `done --no-review`로 닫아 보기.

## ④ 멈추고 위 모델에 넘길 조건
- `pickChangeableFiles`가 바꿀 파일을 이 길 안내 설명과 다르게 뽑아 위험 판정이 틀어질 때.
- `--commit-msg` 처리 구조가 설명과 달라 기존 검사 흐름을 크게 바꿔야 할 때.
- 기존 시험 기대값을 바꿔야만 통과할 때.
- 이 길 안내에 없는 파일을 바꿔야 할 때.

## ⑤ 커밋 서명
- 구현 쪽은 커밋하지 않는다. 메인이 대조·다른 회사 검사(커밋 검사는 훅이라 위험 코드)·끝단 확인 뒤 커밋: `길 안내: knowledge/handoff/route-slips/2026-12-14-no-review-and-direct-limit.md` 줄, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`와 실제 구현 모델 서명.

## ⑥ 상대 AI 기능 사실 확인
- 창 없는 제미나이 일꾼은 명령을 못 돌린다(허락 밖 명령 시도 시 대화가 빈 답으로 끝남, `test-20261214-10`). git 출력이 필요한 함수는 `runGit`을 인자로 받아 시험에서 가짜를 넣는 꼴로 쓴다.
- 커밋 검사(`commit-guard.mjs`)는 `.githooks/`의 pre-commit·commit-msg 훅이 부른다. 이번에는 검사 본체만 고친다.

## 지도에서 뽑은 것 (자동)
### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs, scripts/tests/data-consumption-map.test.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs, scripts/workflow-map-outputs.mjs, scripts/youtube-analytics-server.mjs, scripts/open-dashboard.mjs, scripts/work-memo.mjs, scripts/site-codes.mjs, scripts/owner-comment-watch.mjs, scripts/owner-write-push.mjs, scripts/session-briefing-hook.mjs, scripts/session-briefing-core.mjs, scripts/briefing.mjs, scripts/briefing-sync.mjs, scripts/handoff-auto.mjs, scripts/safe-pull.mjs, scripts/git-lock.mjs, scripts/pc-sync.mjs, scripts/pc-setup.mjs, scripts/ensure-pip-tool.mjs, scripts/loop-report.mjs, scripts/growth-rules.mjs, scripts/repair-records.mjs, scripts/stage-history.mjs, scripts/model-stamp.mjs, scripts/route-slip.mjs, scripts/review-run.mjs, scripts/impl-run.mjs, scripts/research-run.mjs, scripts/ai-split.mjs, scripts/agy-terms-watch.mjs, scripts/model-gate.mjs, scripts/report-check.mjs, scripts/agy-compact-watch.mjs, scripts/ai-pair-ledger.mjs, scripts/work-note.mjs, scripts/agent-concurrency-guard.mjs
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json, knowledge/wiki-maintenance-state.json, knowledge/data-consumption-map.md, knowledge/workflow-map/discussions.json, data/ai-split/, data/youtube/briefing-collect.json · 씀 knowledge/workflow-map/README.md, data/ai-split/, data/youtube/briefing-collect.json
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 / 클로드·제미나이 4대 감시 훅·시작 브리핑 7기능 동일성 및 제미나이 커밋 1회 검수 알림(ai-parity.test.mjs) / 메모·아이디어 마감↔논의 과정·지도 5대 판 유기적 자동 연동 및 저장 전 일치 잠금(work-memo.mjs · commit-guard.mjs) / 실전 확인 3갈래(real·pending·unit-is-real) 강제 및 서버·훅·루프·실행기 단위시험 단독 완료 차단(checkDecisionVerify) / 새 논의 초기 대화 맥락 코멘트 누락 차단(commit-guard.mjs) / 두 통 나누기 규칙(5시간 80%·주간 예비 25%·검사는 구현 반대 회사·모르면 기본 순서) 시험(ai-split.test.mjs) / 제미나이 검사 띄우기: 명령 막기·결과 파일 쓰기 때 검사 도장·첫 줄로 마감·밖 파일 되돌리기 시험(review-run.test.mjs·model-gate.test.mjs) / 제미나이 구현 일꾼: 바꿀 파일만 쓰기·파일 쓰기 때 구현 도장·시험은 띄우는 쪽·고쳐 쓰기 1번 시험(impl-run.test.mjs·model-gate.test.mjs) / 14일 주기 위키 정리 도래 확인 / 제미나이 명령줄 띄우기 허용 문장(공식 FAQ) 매일 확인·사라지면 띄우기 멈춤(agy-terms-watch.test.mjs)
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정, ⑧ 비밀·참고자료·큰 파일·위험 명령 차단
