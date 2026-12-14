지적: 2건 (설계 탓 2 · 구현 탓 0)

# 검사 결과 · 작은 일은 검사 없이 닫기(100줄·위험 코드) + 메인 직접 수정 30줄 넘으면 커밋 막기

- 검사한 쪽: 클로드 Opus 5.5 · 엑스트라 높음 (설계·구현에 안 낀 새 대화, 대화 cebb140e)
- 검사 도장: `node scripts/route-slip.mjs stamp knowledge/handoff/route-slips/2026-12-14-no-review-and-direct-limit.md --role=review` → `도장 확인: 검사 · 클로드 opus · 엑스트라 높음`
- 본 것: 길 안내 전체, 구현 보고 `2026-12-14-no-review-and-direct-limit.impl.md`, 커밋 478efacb의 코드 바뀐 줄 전부(`scripts/route-slip.mjs`·`scripts/commit-guard.mjs`·`scripts/tests/pc-activity.test.mjs`·`scripts/workflow-map.mjs`), `route-slip.mjs`의 `pickChangeableFiles`·`slipStatus`·`parseArgs`·`relOf`, `commit-guard.mjs`의 3-2 길 안내 검사(196~257줄)와 `--commit-msg` 처리(1183~1224줄), `.githooks/commit-msg`, 새 시험(`route-slip.test.mjs` 245~370줄, `commit-guard.test.mjs`의 `findDirectCodeOverLimit` 시험), 이미 있던 위험 구역 정의(`scripts/work-memo.mjs:41-77` `LIVE_ZONE_SPECS`, `scripts/workflow-map.mjs:1703` `LIVE_VERIFY_REQUIRED_RE`), `closed`·`slipStatus`를 읽는 곳(`model-gate.mjs`·`review-run.mjs`·`impl-run.mjs`)

## ③ 시험 출력 (직접 돌림)

### `node --test scripts/tests/route-slip.test.mjs`
```
✔ isRiskPath · isTestPath · isCodePath: 훅·서버·발행·블로그·매일 루프는 위험, 메모 도구는 안전 (1.0056ms)
✔ measureSlipChange: 커밋의 코드·시험·문서·이진 파일을 나눠 센다 (6.7317ms)
✔ done --no-review: 작은 일 통과(closed.noReview) · 위험 파일/120줄/0줄/구현 도장 없음 거절 (86.9423ms)
ℹ tests 16
ℹ suites 0
ℹ pass 16
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 798.4648
```

### `node --test scripts/tests/commit-guard.test.mjs`
```
✔ findDirectCodeOverLimit: 30줄 넘거나 새 코드 파일이면 길 안내·직접 한 이유 줄이 있어야 통과한다 (0.8649ms)
ℹ tests 25
ℹ suites 0
ℹ pass 25
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 2083.5805
```

### `npm test`
끝 줄(`npm test 2>&1 | tail -n 20` 중 요약):
```
✔ 안전선 L04: 제목·썸네일 시간 표기가 실제 영상 길이와 ±15% 넘게 어긋나면 업로드를 차단하고 맞으면 통과한다 (502.9212ms)
ℹ tests 1970
ℹ suites 0
ℹ pass 1970
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 220007.4627
```

### ③4 끝단 확인 중 이 검사에서 읽기만으로 해 본 것
- 진짜 저장소에서 이 길 안내를 재 봄(쓰기 없음): `measureSlipChange` → `{"lines":262,"testLines":207,"codeFiles":["scripts/commit-guard.mjs","scripts/route-slip.mjs","scripts/workflow-map.mjs"],"commits":["478efacbaf054e56bbf551ffe1e2670084c445c6"]}`. 한글 `--grep`이 윈도우에서도 커밋을 찾고, 262줄 = 커밋 숫자(75+183+4)와 맞다. 바꿀 파일 중 위험은 `scripts/commit-guard.mjs` 하나로 잡힌다(이 길 안내는 `--no-review`로 못 닫는 게 맞다).
- 커밋 478efacb의 실제 담긴 줄로 `findDirectCodeOverLimit`: `길 안내:` 줄이 있으면 문제 0, 그 줄을 빼면 `[메인 직접 수정 30줄 넘음] 코드 262줄(시험 빼고)·새 코드 파일 0개 …` 1건. 30줄 정확히 → 0, 31줄 → 1.
- 임시 커밋으로 막히는지 보기와 작은 길 안내를 실제로 `done --no-review`로 닫아 보기는 파일을 써야 해서 이 검사에서는 하지 않았다(메인 몫, 커밋 메시지에 임시 저장소 확인 기록 있음).

## 지적

### 1. 위험 판정을 길 안내에 "적힌" 파일로만 해서, 같은 길 안내 커밋에 실려 들어간 위험 코드는 못 잡는다 — 실제 오류 · 설계 탓
- **무엇이 문제인가**: `done --no-review`는 위험 여부를 길 안내 ②의 바꿀 파일(`pickChangeableFiles`)로만 본다(`scripts/route-slip.mjs:567-568`). 그런데 줄 수는 "길 안내: <경로>" 줄이 붙은 커밋 전체에서 센다(`:337` 이하, `measureSlipChange`). 셈에 실제로 들어간 코드 파일 목록(`codeFiles`)은 위험 검사에 다시 넣지 않는다(`:573` 뒤 바로 줄 수 비교와 닫기).
- **어떻게 터지나**: ②에 `scripts/work-memo.mjs`만 적힌 길 안내인데, 메인이 같은 커밋(길 안내 줄 붙음)에 `scripts/daily-loop.mjs`를 15줄 함께 고쳐 담으면 → 위험 검사는 빈 목록이라 통과, 줄 수 21줄이라 통과 → 매일 루프 코드가 다른 회사 검사 없이 닫힌다. 대표님 결정 ②("위험 코드를 건드릴 때는 검사, 크기·위험은 코드가 잰다")와 어긋난다.
- **근거(재현)**: 가짜 git 출력으로 돌려 봄 — `declaredRisk []` / `{"lines":21,"testLines":0,"codeFiles":["scripts/work-memo.mjs","scripts/daily-loop.mjs"],"commits":["abc"]}` / `measuredRisk [ 'scripts/daily-loop.mjs' ]`. 실제로도 길 안내 커밋에 ② 밖 파일이 실린다: 이 길 안내의 커밋 478efacb에 ②에 없는 `scripts/workflow-map.mjs`(재 보니 `codeFiles`에 들어감)와 `scripts/tests/pc-activity.test.mjs`가 함께 담겼다. 구현 일꾼이 클로드 쪽(`sonnet-worker`)이면 ② 밖 파일을 쓰는 것도 코드로 막혀 있지 않다.
- **설계 탓인 이유**: 길 안내 ② 1번 CLI 설명이 "`pickChangeableFiles`로 바꿀 파일을 뽑고 → 위험 파일이 하나라도 있으면 거절 → `measureSlipChange`" 순서로 정했고, 잰 파일 목록으로 위험을 다시 보라는 말이 없다. 구현은 그대로 따랐다.
- **고치는 방향(참고)**: 위험 검사를 `files`(적힌 것)와 `codeFiles`(잰 것)를 합친 목록으로 한다. 시험 하나 더: "②에는 안전 파일만, 커밋에 `scripts/daily-loop.mjs`가 실리면 거절".

### 2. 새 위험 목록이 저장소에 이미 있는 "위험 파일 구역" 정의와 다르게 매일 루프의 git 당기기·올리기 코드를 안전으로 친다 — 실제 오류 · 설계 탓
- **무엇이 문제인가**: 저장소에는 이미 코드로 정한 위험 구역이 두 곳 있다: `scripts/work-memo.mjs:41-77` `LIVE_ZONE_SPECS`(커밋 때 실전 시험 메모를 강제, `commit-guard.mjs`의 `findMissingLiveTestForStaged`가 씀)와 `scripts/workflow-map.mjs:1703` `LIVE_VERIFY_REQUIRED_RE`. 둘 다 `safe-pull`·`owner-write-push`를 "새벽 자동 루프" 구역에 넣는다. 새 `RISK_PATH_RES`(`scripts/route-slip.mjs:245`)는 매일 루프를 파일 이름 `daily-loop` 하나로만 잡아, 루프가 부르는 git 당기기(`safe-pull.mjs`)·올리기(`owner-write-push.mjs`)를 안전으로 친다. 같은 "위험 코드"를 두 자리 코드가 다르게 판정한다(공통 실수 3번 "같은 내용을 다른 말로 담은 자리").
- **어떻게 터지나**: `scripts/safe-pull.mjs`를 50줄 고친 길 안내 → 커밋 검사는 "새벽 루프 구역이라 실전 시험 메모가 필요하다"고 보는데, `done --no-review`는 위험 없음·100줄 이하로 다른 회사 검사 없이 닫는다. `safe-pull`은 두 PC 자료를 합치는 매일 루프 코드라 틀리면 데이터가 덮이는 되돌리기 어려운 사고 쪽이다. `scripts/daily-loop.mjs`가 불러 쓰는 모듈 33개 중 23개가 새 목록에서 안전으로 나온다(`safe-pull`·`loop-data-sync`·`owner-write-push`·`archive-cold-media` 포함).
- **근거(재현)**: `scripts/safe-pull.mjs | newRisk false | existingZone daily-loop`, `scripts/owner-write-push.mjs | newRisk false | existingZone daily-loop`, `scripts/work-memo.mjs | newRisk false | existingZone session-hook`, `scripts/open-dashboard.mjs | newRisk false | existingZone dashboard-ui`, `scripts/make-desktop-icon.mjs | newRisk false | existingZone dashboard-ui`.
- **설계 탓인 이유**: 길 안내 ② 1번이 정규식 목록을 글자 그대로 정했고(매일 루프 = `daily-loop`), ② 3번 시험이 "메모 도구(work-memo) 거짓"을 기대값으로 못 박았다. 이미 있는 위험 구역 정의를 가져다 쓰라는 말이 없었다. 구현은 명세대로다.
- **고치는 방향(참고)**: `isRiskPath`가 지금 목록에 더해 `zoneForPath(path)`(또는 `LIVE_VERIFY_REQUIRED_RE`)가 걸리면 위험으로 친다. `work-memo`(세션 시작 훅 구역)를 위험으로 칠지는 대표님 결정 "메모 도구는 안전"과 부딪히니 메인이 정한다 — 적어도 `safe-pull`·`owner-write-push`는 넣는다. 시험의 "work-memo 거짓" 기대값을 바꾸게 되면 그 이유를 길 안내에 적는다.

## 확인했지만 문제 아님 (지적 수에 안 넣음)
- `closed.noReview`로 닫힌 길 안내를 읽는 곳: 모두 `slipStatus`를 거쳐 `'closed'`로 보므로(`model-gate.mjs:466·501·553·577`, `review-run.mjs:101`, `impl-run.mjs:118`, `commit-guard.mjs:253`) 끊기는 곳이 없다. 커밋 검사의 도장 앞뒤 검사도 `noReview`면 검사 결과 대신 구현 도장을 보게 맞췄다(`commit-guard.mjs:228-229`).
- `SLIP_LINE_RE`는 `m` 깃발이 있어 여러 줄 메시지 중간의 `길 안내:` 줄도 잡는다(`commit-guard.mjs:236`). 주석 줄(`#`)은 빼고 본다.
- 병합·되돌리기·골라 담기 건너뛰기: `git rev-parse --git-dir`의 git 폴더에서 `MERGE_HEAD`·`CHERRY_PICK_HEAD`·`REVERT_HEAD`·`rebase-merge`·`rebase-apply`를 본다. 부분 커밋(`git commit -- 경로`)일 때도 git이 훅에 넘기는 임시 목록(환경 값)을 물려받아 실제 담긴 것만 셀 것으로 본다(git 동작 기준 판단, 이 검사에서 직접 돌려 보지는 않음).
- 자동 커밋 길(`loop-data-sync.mjs:138`, `owner-write-push.mjs:236`)은 자료 파일만 담아 30줄 검사에 걸리지 않는다.
- 위험 목록이 넓게 잡는 것(예: 쇼츠 '훅' 이름이 든 파일, `token` 글자가 든 파일)은 검사를 더 붙이는 쪽이라 해가 없다. 길 안내 ②의 정규식 설명 글(`^\.githooks/` 등)은 `pickChangeableFiles`가 경로로 뽑지 않음을 진짜 길 안내로 확인했다(뽑힌 것은 코드·시험 4개뿐).
- `git commit --amend`로 나눠 담으면 30줄 검사가 고친 몫만 본다 — 일부러 피하는 길이라 이번 지적에는 넣지 않는다.

## 메인 판정 (클로드 Opus, 12/14 22:10)
- 지적 1 **채택**: `done --no-review`가 위험 판정을 ② 목록(`pickChangeableFiles`)으로만 하고, 실제로 잰 `codeFiles`는 다시 보지 않음을 코드로 확인. 메인이 직접 고침 — 위험 검사를 적힌 파일 + 잰 코드 파일 합친 목록으로.
- 지적 2 **채택**: `scripts/work-memo.mjs` `LIVE_ZONE_SPECS`·`zoneForPath`(커밋 검사의 실전 시험 구역)와 새 목록이 다르게 판정함을 확인. "메모 도구는 안전"은 대표님 결정이 아니라 메인이 길 안내 시험 예시로 적은 것이라, 기존 구역 정의를 그대로 따른다(`zoneForPath`가 걸리면 위험) — `work-memo.mjs`(세션 시작 훅 구역)도 위험으로 바뀜. 메인이 직접 고침.
