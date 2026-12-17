지적: 1건 (설계 탓 1 · 구현 탓 0)

## 검사 대상
- 길 안내: `knowledge/handoff/route-slips/2026-12-17-token-save-1-context-board.md`
- 검사 재료: `knowledge/handoff/route-slips/2026-12-17-token-save-1-context-board.review-input.md`
- 직접 읽은 파일: `scripts/model-gate.mjs`, `scripts/report-check.mjs`, `scripts/tests/model-gate.test.mjs`, `scripts/tests/report-check.test.mjs` (대조용으로 `scripts/model-stamp.mjs`, `scripts/work-note.mjs`, `.claude/settings.json`, `.agents/hooks.json`, `scripts/commit-guard.mjs` 확인)

## 지적 목록

### 1. [설계 탓] `readClaudeContextTokens`가 `<synthetic>`·API 오류·0토큰 답 줄을 건너뛰지 않아 대화 크기가 `0`으로 읽힘
- **위치**: `scripts/model-gate.mjs:672-683` (설계 원본: 길 안내 ① 10줄)
- **근거**:
  - 길 안내 ①은 대화 크기를 읽는 조건을 `type: assistant, isSidechain 아님`으로만 정했고, 구현도 그대로 `const u = e?.type === 'assistant' && !e.isSidechain ? e.message?.usage : null; if (u) return (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0);`로 작성했다.
  - 그러나 같은 저장소에서 같은 클로드 대화 기록(`.jsonl`)을 읽는 두 도구는 `<synthetic>` 및 `isApiErrorMessage` 답 줄이 실제 기록 끝에 들어오는 것을 이미 확인해 건너뛰고 있다:
    - `scripts/model-stamp.mjs:84-86` (`if (isBlank(model) || model === '<synthetic>') continue;`, 시험 `scripts/tests/model-stamp.test.mjs:48`)
    - `scripts/work-note.mjs:454,461` (`e.isApiErrorMessage === true` · `m !== '<synthetic>'`, 시험 `scripts/tests/work-note.test.mjs:56-59`)
  - 클로드가 한도 도달(`rate_limit`)·일시 API 오류·중단 등으로 남기는 `<synthetic>` 답 줄은 `type: "assistant"`, `isSidechain: false`이면서 `message.usage`에 모든 토큰이 `0`인 객체(`{input_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0, output_tokens: 0}`)가 들어간다.
  - 객체 자체는 참(`u`가 truthy)이므로 `readClaudeContextTokens`가 직전 실제 답(예: 24만 토큰)까지 거슬러 올라가지 못하고 그 자리에서 `0`을 돌려준다.
- **실제 오류·데이터 끊김 영향 (`scripts/model-gate.mjs:774-779`)**:
  1. 대화가 20만 토큰을 넘은 상태에서 API 오류·한도 줄이 기록 끝에 붙은 뒤 다음 요청을 보내면 `readClaudeContextTokens`가 `0`을 돌려줘 `contextLine(0)`이 `null`이 되고, 새 대화 권유 줄이 누락된다.
  2. 이미 `ctx:2`(20만대) 서명이 저장된 대화였다면 서명이 `...|ctx:2`에서 `ctx:` 없는 값으로 바뀌어 권유 줄이 빠진 안내판이 헛뜨며 상태 파일을 덮어쓰고, 바로 다음 정상 답 뒤 다시 `ctx:2`로 돌아가 같은 20만대에서 안내판이 중복으로 뜬다.
- **고칠 방향**:
  - `readClaudeContextTokens`에서 `e?.type !== 'assistant' || e.isSidechain || e.isApiErrorMessage || e.message?.model === '<synthetic>'` 줄을 건너뛰고, `u`가 객체일 때 합계 `total`이 `Number.isFinite(total) && total > 0`인 경우에만 돌려주도록 바꾼다(실제 API 호출은 입력 토큰 합계가 `0`일 수 없음).
  - `scripts/tests/model-gate.test.mjs`의 `readClaudeContextTokens` 시험에 20만+ 실제 답 뒤에 `model: '<synthetic>'`·`isApiErrorMessage: true`·`usage` 전부 0인 줄이 붙었을 때 직전 실제 답 크기를 읽는 항목을 추가한다.

## 그 밖의 확인 (이상 없음)
- `scripts/model-gate.mjs`: `CONTEXT_NEW_CHAT_TOKENS = 200000`(`allow-literal:` 포함), 20만 미만일 때 `contextLine` `null` 및 `buildBoard`·`boardSignature` 기존과 완전 일치, 20만대 `ctx:2`·30만대 `ctx:3` 띠 전환, 제미나이(`--agy`) 안내판 미변경(`contextTokens = null`) 확인.
- `scripts/report-check.mjs`: `isBriefingSkipRequest`에 `하지 ?마|안 ?해|스킵|패스`가 더해져 `decideStop`의 `input.prompt || turn?.prompt` 경로로 `"오늘 브리핑은 하지마"` 등을 참으로, `"브리핑 해 줘"`·`"묶음 4 해"`를 거짓으로 가리는 것 확인.
- 건드리면 안 되는 파일(`.claude/settings.json`, `.agents/hooks.json`, `scripts/model-stamp.mjs`)이 이번 작업으로 바뀌지 않았음 확인.

## ③ 시험 출력 (검사 재료 파일에서 그대로 옮김)

### `node --test scripts/tests/model-gate.test.mjs scripts/tests/report-check.test.mjs` (종료 코드 0)
```
  ...
# Subtest: 명령 줄: 깨진 입력·빈 입력·모르는 옵션이어도 종료 코드 0, 클로드는 출력 없음·제미나이는 {}
ok 64 - 명령 줄: 깨진 입력·빈 입력·모르는 옵션이어도 종료 코드 0, 클로드는 출력 없음·제미나이는 {}
  ---
  duration_ms: 1965.4214
  type: 'test'
  ...
# Subtest: 명령 줄: 손으로 한 번 — 평범한 답은 출력 없음·종료 0
ok 65 - 명령 줄: 손으로 한 번 — 평범한 답은 출력 없음·종료 0
  ---
  duration_ms: 105.9808
  type: 'test'
  ...
# Subtest: parseHookInput: 두 AI의 칸 이름을 같은 모양으로 읽는다
ok 66 - parseHookInput: 두 AI의 칸 이름을 같은 모양으로 읽는다
  ---
  duration_ms: 0.3147
  type: 'test'
  ...
# Subtest: 시작 훅이 오늘 첫 브리핑에서 보고 틀 검사 표시를 남긴다(REPORT_STATE_DIR가 있을 때만)
ok 67 - 시작 훅이 오늘 첫 브리핑에서 보고 틀 검사 표시를 남긴다(REPORT_STATE_DIR가 있을 때만)
  ---
  duration_ms: 3260.4424
  type: 'test'
  ...
# Subtest: 시작 훅: REPORT_STATE_DIR 없이 시험 모드(BRIEFING_NO_SYNC)로 돌면 표시 파일을 쓰지 않는다
ok 68 - 시작 훅: REPORT_STATE_DIR 없이 시험 모드(BRIEFING_NO_SYNC)로 돌면 표시 파일을 쓰지 않는다
  ---
  duration_ms: 3424.2967
  type: 'test'
  ...
1..68
# tests 68
# suites 0
# pass 68
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 18662.3457
```

### `npm test` (종료 코드 0)
```
# tests 2059
# pass 2059
# fail 0
# cancelled 0
# skipped 0
```

## 메인 대조 (2026-12-17 클로드 Opus 5.5)
- 지적 1 **채택**: 실제 기록에서 `<synthetic>` 답 줄을 확인함 — `type: assistant`, `isSidechain: false`, `isApiErrorMessage: true`, usage 토큰 전부 0. `readClaudeContextTokens`가 합계 0인 줄을 건너뛰게 고치고(`total > 0`일 때만 돌려줌) 시험에 "24만 실제 답 뒤 synthetic 줄 → 242001" 항목을 더함. `node --test` 두 파일 `# pass 68` `# fail 0`, `npm test` `# pass 2059` `# fail 0`.
- 함께 적음: 메인 직접 수정 줄 수는 주석·빈 줄 포함 32줄(코드만 24줄 안팎)로 길 안내 ④의 30줄을 주석 포함으로는 조금 넘음. 구현 도장은 수정 뒤에 찍힘(찍는 단계를 빠뜨림, 인수인계 함정에 적음).
