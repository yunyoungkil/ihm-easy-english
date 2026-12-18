# 검사 재료 · 2026-12-18-loop-catchup (띄우는 프로그램이 12/18 12:03에 만듦 · 이 파일은 고치지 않는다)

## 이 길 안내로 남긴 커밋
커밋 없음 — 바뀐 파일은 작업 폴더에 있다

## ③ 시험 출력

### `node --test scripts/tests/loop-report.test.mjs scripts/tests/daily-loop.test.mjs scripts/tests/windows-hide.test.mjs` (종료 코드 0)
```
  ...
# Subtest: 찾는 함수 단위 시험: 가져오지 않은 파일과 네임스페이스 호출
ok 35 - 찾는 함수 단위 시험: 가져오지 않은 파일과 네임스페이스 호출
  ---
  duration_ms: 2.3341
  type: 'test'
  ...
# Subtest: 찾는 함수 단위 시험: promisify 변수·바로 부르기(네임스페이스 포함)를 따라간다
ok 36 - 찾는 함수 단위 시험: promisify 변수·바로 부르기(네임스페이스 포함)를 따라간다
  ---
  duration_ms: 2.0988
  type: 'test'
  ...
# Subtest: 찾는 함수 단위 시험: 기본 인자·변수에 그대로 넣은 이름(별칭)을 따라간다
ok 37 - 찾는 함수 단위 시험: 기본 인자·변수에 그대로 넣은 이름(별칭)을 따라간다
  ---
  duration_ms: 1.1757
  type: 'test'
  ...
# Subtest: 찾는 함수 단위 시험: windowsHide: false와 주석 속 windowsHide는 숨김으로 치지 않는다(주소 속 //나 띄어쓴 표기는 통과)
ok 38 - 찾는 함수 단위 시험: windowsHide: false와 주석 속 windowsHide는 숨김으로 치지 않는다(주소 속 //나 띄어쓴 표기는 통과)
  ---
  duration_ms: 0.9402
  type: 'test'
  ...
# Subtest: scripts/ 아래 모든 child_process 호출에 windowsHide나 표시가 있다 (걸린 곳 0)
ok 39 - scripts/ 아래 모든 child_process 호출에 windowsHide나 표시가 있다 (걸린 곳 0)
  ---
  duration_ms: 566.5009
  type: 'test'
  ...
1..39
# tests 39
# suites 0
# pass 39
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 1109.9998
```

### `npm test` (종료 코드 0)
```
# tests 2132
# pass 2132
# fail 0
# cancelled 0
# skipped 0
```
