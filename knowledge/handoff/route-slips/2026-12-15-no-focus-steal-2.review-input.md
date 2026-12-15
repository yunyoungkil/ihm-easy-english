# 검사 재료 · 2026-12-15-no-focus-steal-2 (띄우는 프로그램이 12/15 12:54에 만듦 · 이 파일은 고치지 않는다)

## 이 길 안내로 남긴 커밋
커밋 없음 — 바뀐 파일은 작업 폴더에 있다

## ③ 시험 출력

### `node --test scripts/tests/setup-automation-chrome.test.mjs scripts/tests/setup-studio-chrome.test.mjs scripts/tests/open-dashboard.test.mjs scripts/tests/pillar1-keywords.test.mjs scripts/tests/windows-hide.test.mjs scripts/tests/no-focus-steal.test.mjs scripts/tests/hidden-tasks.test.mjs` (종료 코드 0)
```
  ...
# Subtest: 찾는 함수 단위 시험: 가져오지 않은 파일과 네임스페이스 호출
ok 70 - 찾는 함수 단위 시험: 가져오지 않은 파일과 네임스페이스 호출
  ---
  duration_ms: 3.3221
  type: 'test'
  ...
# Subtest: 찾는 함수 단위 시험: promisify 변수·바로 부르기(네임스페이스 포함)를 따라간다
ok 71 - 찾는 함수 단위 시험: promisify 변수·바로 부르기(네임스페이스 포함)를 따라간다
  ---
  duration_ms: 2.4133
  type: 'test'
  ...
# Subtest: 찾는 함수 단위 시험: 기본 인자·변수에 그대로 넣은 이름(별칭)을 따라간다
ok 72 - 찾는 함수 단위 시험: 기본 인자·변수에 그대로 넣은 이름(별칭)을 따라간다
  ---
  duration_ms: 1.3054
  type: 'test'
  ...
# Subtest: 찾는 함수 단위 시험: windowsHide: false와 주석 속 windowsHide는 숨김으로 치지 않는다(주소 속 //나 띄어쓴 표기는 통과)
ok 73 - 찾는 함수 단위 시험: windowsHide: false와 주석 속 windowsHide는 숨김으로 치지 않는다(주소 속 //나 띄어쓴 표기는 통과)
  ---
  duration_ms: 0.9774
  type: 'test'
  ...
# Subtest: scripts/ 아래 모든 child_process 호출에 windowsHide나 표시가 있다 (걸린 곳 0)
ok 74 - scripts/ 아래 모든 child_process 호출에 windowsHide나 표시가 있다 (걸린 곳 0)
  ---
  duration_ms: 1163.5864
  type: 'test'
  ...
1..74
# tests 74
# suites 0
# pass 74
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 3504.0595
```

### `npm test` (종료 코드 1)
```
not ok 1986 - 실제 지도: 23단계 본문에 낡은 본문(빠진 도구·없는 명령·옛 문구)이 0건이다(12/06 16건 채움)
not ok 1990 - 3-1~3-6: 23개 단계 본문이 6개 묶음의 최신 결정과 일치하고 낡은 본문 0건이다
# tests 2038
# pass 2036
# fail 2
# cancelled 0
# skipped 0
```
