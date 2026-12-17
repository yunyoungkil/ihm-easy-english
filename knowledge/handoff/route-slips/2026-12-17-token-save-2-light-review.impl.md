구현 끝

바꾼 파일:
- `knowledge/model-tiers.json` — `roles.reviewLight` 추가, `reviewer["gemini-out"].label` 갱신, `updated`를 `2026-12-17`로 변경.
- `scripts/route-slip.mjs` — `reviewTierRoleOf(slipText)` 추가(② 바꿀 파일이 비었거나 `isRiskPath`가 있으면 `'review'`, 아니면 `'reviewLight'`).
- `scripts/gemini-context.mjs` — 새 파일 작성(`geminiConversationDbPath`, `decodeGeminiContext`, `readGeminiContextTokens`, `readGeminiContextSeries`). `node:sqlite` 로드 시 `ExperimentalWarning`만 억제하고, `1 → 9 → 10` 경로의 varint `1`(tokens)·`4`(max)만 읽으며 예외는 모두 `null`/`[]` 반환.
- `scripts/review-run.mjs` — `LIGHT_REVIEW_MODEL`·`LIGHT_REVIEW_FAMILY`·`LIGHT_REVIEW_EFFORT`·`REVIEW_TOOLS`·`pickClaudeReviewer`·`buildLightSettings` 추가, `buildReviewArgs`에 `--setting-sources user`·`--strict-mcp-config`·`--disable-slash-commands`·`--tools`·`--settings` 반영(`reviewer` 미지정 시 Opus xhigh 기본 유지, `--no-session-persistence` 미포함), `runClaudeReview`가 ② 파일·`measureSlipChange` 커밋 `codeFiles`로 모델을 고르고 `--dry-run`·시작 줄·`recordDelegationRun`에 반영.
- `scripts/model-gate.mjs` — `reviewRoleForSlip`으로 5-2(`.review.md` 쓰기)와 5(`stamp --role=review`)에서 `reviewTierRoleOf` 기준 적용(읽기 실패·`reviewLight` 미존재 시 `'review'`). `runHook` 안내판 갈래에서 `input.agy`일 때 `readGeminiContext(input.conversationId)`(기본 `readGeminiContextTokens`) 호출.
- `scripts/commit-guard.mjs` — `findStampProblems`에 `readText = () => null` 4번째 인자를 추가해 `review` 역할 도장을 길 안내 글의 `reviewTierRoleOf` 기준으로 판정(못 읽거나 `reviewLight` 없으면 `'review'`), `preCommit` 호출부에서 `readSlipForStamp`(커밋 내용 우선, 없으면 작업 폴더) 전달.
- `scripts/tests/route-slip.test.mjs`, `scripts/tests/gemini-context.test.mjs`, `scripts/tests/review-run.test.mjs`, `scripts/tests/model-gate.test.mjs`, `scripts/tests/commit-guard.test.mjs` — ③ 기준에 맞춘 단위 시험 추가.

길 안내와 다르게 한 것:
- `scripts/review-run.mjs`의 `runClaudeReview` 시작 안내 줄에서 `risky`가 `true`이지만 ② 파일이 비어 `riskFiles`가 빈 배열인 경우 빈 괄호 ` (위험 코드: )`가 붙지 않도록 `reviewer.risky && reviewer.riskFiles.length > 0`일 때만 `(위험 코드: ...)`를 붙였다.
- `scripts/review-run.mjs`의 `runReview` 옵션에 시험에서 가짜 git 출력을 넘길 수 있도록 `runGit` 옵션을 추가해 `runClaudeReview`로 넘겼다(미지정 시 `measureSlipChange` 기본 `defaultRunGit` 사용).
- `scripts/model-gate.mjs` 5번(`route.role === 'review'`)에서 `reviewSessionProblem`은 새 대화 붙여넣기 안내 문구용이라 기존대로 `tierTable`을 그대로 넘기고, 모델·강도 판정(`meetsTier`)과 `guide`에 `reviewTierRoleOf` 결과를 넘겼다.

확인 못 한 것:
- 이 대화는 명령(터미널) 도구가 비활성화되어 있어 ③의 `node --test` 및 `npm test`를 직접 실행하지 못했다(띄우는 프로그램이 이어서 실행한다).
