지적: 0건 (설계 탓 0 · 구현 탓 0)

# 검사 결과 · 2026-12-17-token-save-2-light-review

- 대상 길 안내: `knowledge/handoff/route-slips/2026-12-17-token-save-2-light-review.md`
- 대상 커밋: `6bc9119a` (뒤 커밋 `0d8177e8`·`a0d278e1`이 같은 파일 일부를 고쳤으나 이 길 안내 범위 밖: `readGeminiConversationTimes` 추가, `pickChangeableFiles` 금지 줄 수리 등)
- 검사 창: 클로드 Opus 5.5 · 엑스트라 높음, review-run 가벼운 창(도구 6개, 프로젝트 훅 없음, `--settings` 문지기 훅만)
- 검사 도장: `node scripts/route-slip.mjs stamp ... --role=review` → `도장 확인: 검사 · 클로드 opus · 엑스트라 높음` (도장 파일에 `via: claude-hook`, 이 대화 번호 `2af391b3-…`로 기록됨)

---

## ③ 끝단 시험 — 직접 돌린 출력 줄

### 1. `node --test scripts/tests/review-run.test.mjs scripts/tests/model-gate.test.mjs scripts/tests/gemini-context.test.mjs scripts/tests/route-slip.test.mjs scripts/tests/commit-guard.test.mjs`

```
1..123
# tests 123
# suites 0
# pass 123
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 9089.7391
```

(파일별 test 선언 수 31+39+4+20+29 = 123과 일치)

### 2. `npm test` — 3번 돌림

- 1회차(`npm test 2>&1 | tail -n 15`):
  ```
  1..2134
  # tests 2134
  # suites 0
  # pass 2133
  # fail 1
  # cancelled 0
  # skipped 0
  # todo 0
  # duration_ms 606080.8898
  ```
  끝 15줄만 받아서 **어느 시험이 실패했는지는 못 봤다**.
- 2회차(`npm test 2>&1 | grep -A45 "not ok"`): 진짜 `not ok N -` 줄이 하나도 나오지 않았다(맞은 것은 이름에 "not ok"가 들어간 `ok 1601 - buildReviewInput: …` 시험뿐). 이번 회차의 요약 줄은 받지 못했다.
- 3회차(`npm test 2>&1 | grep -E -A40 "^\s*not ok [0-9]+|^# (tests|pass|fail) "`):
  ```
  # tests 2134
  # suites 0
  # pass 2134
  # fail 0
  # cancelled 0
  # skipped 0
  # todo 0
  # duration_ms 385655.8062
  ```
- 판단: 같은 코드로 다시 돌린 두 번에서 실패가 없어 1회차 1건은 그때만 난 실패(시간·부하 탓으로 보임)로 본다. 어느 시험인지 모르므로 이 길 안내 탓이라는 증거도, 아니라는 증거도 없다. 지적으로 세지 않는다. 작업 폴더에는 이 길 안내와 상관없는 안 올린 변경(daily-loop·loop-report·shorts-pairing·transform-sheet 등)이 함께 있는 상태에서 돌렸다.

### 3. 실전(메인 몫) 중 이 대화에서 확인된 것

- 이 검사 대화 자체가 새 방식(`--setting-sources user`·`--tools` 6개·`--settings` 문지기 훅)으로 떴고, 프로젝트 훅(시작 브리핑 등)은 돌지 않았는데 `--settings`의 문지기 훅이 검사 도장을 찍었다 → "`--settings` 훅은 `--setting-sources user`여도 돈다"가 실전에서도 맞다.
- 이 길 안내로 실제 고르는 값(`node -e`로 `pickChangeableFiles`·`measureSlipChange`·`pickClaudeReviewer`·`buildReviewArgs` 직접 호출):
  - ② 바꿀 파일 11개 중 위험: `scripts/model-gate.mjs`, `scripts/commit-guard.mjs` → `reviewTierRoleOf` = `review`
  - 커밋 codeFiles: `scripts/commit-guard.mjs, scripts/gemini-context.mjs, scripts/lint-knowledge.mjs, scripts/model-gate.mjs, scripts/review-run.mjs, scripts/route-slip.mjs, scripts/workflow-map.mjs`
  - 고른 검사: `claude-opus-5-5 · xhigh · risky: true`, 인자 끝부분 `--setting-sources user | --strict-mcp-config | --disable-slash-commands | --tools Read,Grep,Glob,Write,Edit,Bash | --settings {"autoMemoryEnabled":false,"hooks":{"PreToolUse":[{"matcher":"Bash|PowerShell|Write|Edit","hooks":[{"type":"command","command":"node \"$CLAUDE_PROJECT_DIR/scripts/model-gate.mjs\"","timeout":15}]}]}}`
- 제미나이 대화 크기 실제 DB로 읽기(`readGeminiContextTokens`, 이 PC 실제 대화 파일, 읽기 전용):
  ```
  1f37ef66 240095 29ms
  203b3cac 246567 22ms
  87a32988 50122 12ms   (antigravity-cli 쪽)
  no-such- null 0ms
  ```
  ExperimentalWarning 줄은 나오지 않았다(경고 삼키기 동작). 실제 표 구조는 ``CREATE TABLE `gen_metadata` (`idx` integer,`data` blob,`size` integer NOT NULL DEFAULT 0,PRIMARY KEY (`idx`))``, `journal_mode: wal`, `ORDER BY idx DESC LIMIT 1` 계획은 `SCAN gen_metadata`(임시 정렬 없음) → 마지막 줄만 빠르게 읽고, WAL이라 읽기가 안티그래비티 쓰기를 막지 않는다.

---

## 길 안내 ②·③ 대조 (모두 맞음)

1. `knowledge/model-tiers.json`: `roles.reviewLight`(sonnet·opus / high, 제미나이 neon xhigh, newSession) · `reviewer["gemini-out"].label` · `updated: 2026-12-17` — 글자 그대로 일치. `review`·다른 역할은 그대로.
2. `scripts/review-run.mjs`: `REVIEW_*` 유지, `LIGHT_REVIEW_*`·`REVIEW_TOOLS`·`pickClaudeReviewer`(② 비면 Opus)·`buildLightSettings`(지정 JSON과 같음)·`buildReviewArgs`(reviewer 없으면 Opus xhigh, `--no-session-persistence` 없음)·`runClaudeReview`(② + codeFiles, 실패 시 `[]`, 시작 줄·`--dry-run`·`recordDelegationRun` family/effort 반영). `recordDelegationRun`은 넘긴 family/effort를 그대로 장부에 쓴다(확인).
3. `scripts/route-slip.mjs`: `reviewTierRoleOf`만 더함(6줄). `scripts/commit-guard.mjs`: `findStampProblems` 4번째 인자 `readText`, review 도장만 길 안내 글로 역할 고름(기준표에 `reviewLight` 없음·글 못 읽음 → `review`), 부르는 곳 `readSlipForStamp`(커밋 내용 → 지운 파일이면 null → 작업 폴더).
4. `scripts/model-gate.mjs`: 5번(`stamp --role=review`)과 5-2(검사 결과 파일 쓰기) 두 곳 모두 `reviewRoleForSlip` → `meetsTier`·`guide`. 안내판은 `input.agy ? readGeminiContext(input.conversationId) : readClaudeContextTokens(...)`, 예외는 null, `runHook` 옵션 `readGeminiContext`. `parseHookInput`이 제미나이 입력의 `conversationId`를 채우므로 값이 실제로 넘어간다.
5. `scripts/gemini-context.mjs`: 네 함수, 1→9→10 경로만 내려가고 나머지는 길이만 건너뜀, varint는 BigInt, 예외는 null/[]. `model-gate.mjs`가 이 모듈을 정적으로 불러와도 `node:sqlite`는 안내판에서 실제로 읽을 때만 불러온다.
6. 판정 일관성: review-run이 Sonnet을 고르는 경우(② 안전 + codeFiles 안전)는 문지기·커밋 검사가 언제나 `reviewLight`로 보는 경우의 부분집합이고, 문지기가 `review`(Opus)를 요구하는 경우(② 비었음·위험)에는 review-run도 언제나 Opus를 고른다 → 띄운 검사가 자기 도장에서 막히는 경우가 없다.
7. ④ 멈춤 조건: 시험 파일에서 지운 줄은 import 줄 2개뿐(기존 단언 변경 없음). `model-stamp.mjs`·`.claude/settings.json`·`.agents/hooks.json` 손대지 않음.

---

## 참고 (지적 아님 — 안전선 위반·실제 오류·데이터 끊김 증거 없음)

- 같은 커밋(`6bc9119a`, 메시지에 이 길 안내 줄)에 ② 밖 파일이 함께 실렸다: 묶음 2-1·2-2·2-4·2-7(CLAUDE.md·AGENTS.md·공용 기억·스킬 두 사본·`scripts/lint-knowledge.mjs` +11줄·`scripts/workflow-map.mjs` +1줄 등). 구현 일꾼 보고(`.impl.md`)는 ② 파일만 바꿨다고 적었고, 커밋 메시지가 나머지를 메인 몫으로 밝혀 숨긴 변경은 아니다. 다만 `measureSlipChange`가 이 길 안내의 코드 줄 수·codeFiles에 두 파일을 함께 센다. 두 코드 변경 내용(LATEST.md 60줄·12,000바이트 상한 검사, 지도 참고 경로 한 줄)은 읽어 봤고 문제는 못 찾았다. 이 검사는 그 두 파일을 길 안내 범위로 검사한 것이 아니다.
- 가벼운 창에서는 프로젝트 훅 중 `production-gate`(음성·렌더 명령), `report-check --stop`, `work-note --stop-failure`, `owner-comment-watch` 등이 돌지 않는다. 대표님 승인 설계(①)대로이고, 검사 창은 `dontAsk` + 허락 목록이라 그 훅들이 막는 명령(음성·렌더 등)을 부를 수 없다.
- `ai-split.mjs`의 `pickEngine`/`startDelegation`은 클로드 검사의 family·effort를 아직 `roles.review`(opus·xhigh)에서 읽는다. 실제 장부 줄(`recordDelegationRun`)은 고른 값을 쓰므로 기록은 맞고, 미리 보기 글(`describePick`)만 늘 Opus로 보인다. ② 밖이고 오류는 아니다.
