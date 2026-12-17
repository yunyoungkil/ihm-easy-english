# 검사 재료 · 2026-12-17-token-save-1-context-board (띄우는 프로그램이 12/17 12:04에 만듦 · 이 파일은 고치지 않는다)

## 이 길 안내로 남긴 커밋
커밋 없음 — 바뀐 파일은 작업 폴더에 있다

## ③ 시험 출력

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
