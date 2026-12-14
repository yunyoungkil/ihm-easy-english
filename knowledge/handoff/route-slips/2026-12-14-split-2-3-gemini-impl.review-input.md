# 검사 재료 · 2026-12-14-split-2-3-gemini-impl (띄우는 프로그램이 12/14 08:56에 만듦 · 이 파일은 고치지 않는다)

## 이 길 안내로 남긴 커밋

### 1939bb11 2026-12-14 08:52:55 +0900 feat(impl-run): 제미나이 구현 일꾼 첫 실전 — 흐름에 파일 쓰기 알림 줄 + 문지기 5-3이 <USER_REQUEST> 꼬리표를 떼고 첫 줄 표시를 봄
```
 data/ai-split/DESKTOP-UA9AKL2.jsonl                |  4 ++
 knowledge/handoff/2026-12-14.md                    |  2 +
 .../2026-12-14-split-2-3-trial-write-lines.impl.md | 13 +++++
 .../2026-12-14-split-2-3-trial-write-lines.md      | 50 ++++++++++++++++++
 ...6-12-14-split-2-3-trial-write-lines.stamps.json | 29 +++++++++++
 knowledge/workflow-map/ai-summary.md               | 24 ++++-----
 knowledge/workflow-map/discussions.json            | 60 ++++++++++++++++++++++
 knowledge/workflow-map/viewer.html                 | 22 ++++----
 scripts/impl-run.mjs                               |  4 +-
 scripts/model-gate.mjs                             |  3 +-
 scripts/review-run.mjs                             | 37 ++++++++++---
 scripts/tests/impl-run.test.mjs                    |  2 +
 scripts/tests/model-gate.test.mjs                  |  3 ++
 scripts/tests/review-run.test.mjs                  | 34 ++++++++++++
 14 files changed, 254 insertions(+), 33 deletions(-)
```

### 2bd8271e 2026-12-14 08:38:25 +0900 feat(impl-run): 제미나이 구현 일꾼 — 명령 없이 바꿀 파일만 쓰기·시험은 띄우는 쪽·고쳐 쓰기 1번·첫 쓰기 때 구현 도장 (한 창 지휘 2-3) + 검사 대화 시간 제한 (4-1)
```
 .agents/rules/gemini-only.md                       |   1 +
 CLAUDE.md                                          |   2 +-
 data/ai-split/DESKTOP-UA9AKL2.jsonl                |   1 +
 knowledge/handoff/2026-12-14.md                    |   3 +
 .../2026-12-14-split-2-3-gemini-impl.md            |  75 ++++
 .../2026-12-14-split-2-3-gemini-impl.stamps.json   |  29 ++
 knowledge/work-memos.json                          |  16 +
 knowledge/workflow-map/00-overview-flow.md         |   4 +-
 knowledge/workflow-map/ai-summary.md               |  58 +--
 knowledge/workflow-map/viewer.html                 |  66 +--
 knowledge/workflow-map/workflow-mindmap.mm.md      |   8 +-
 package.json                                       |   3 +-
 scripts/impl-run.mjs                               | 285 +++++++++++++
 scripts/model-gate.mjs                             |  47 ++-
 scripts/review-run.mjs                             | 135 +++---
 scripts/route-slip.mjs                             |  29 ++
 scripts/tests/impl-run.test.mjs                    | 460 +++++++++++++++++++++
 scripts/tests/model-gate.test.mjs                  | 120 +++++-
 scripts/tests/review-run.test.mjs                  |  88 +++-
 scripts/tests/route-slip.test.mjs                  |  39 +-
 scripts/workflow-map.mjs                           |   2 +
 21 files changed, 1347 insertions(+), 124 deletions(-)
```

## ③ 시험 출력

### `node --check scripts/impl-run.mjs` (종료 코드 0)
```
```

### `node --check scripts/review-run.mjs` (종료 코드 0)
```
```

### `node --check scripts/model-gate.mjs` (종료 코드 0)
```
```

### `node --check scripts/route-slip.mjs` (종료 코드 0)
```
```

### `node --test scripts/tests/impl-run.test.mjs scripts/tests/review-run.test.mjs scripts/tests/model-gate.test.mjs scripts/tests/route-slip.test.mjs` (종료 코드 0)
```
✔ runReview: 검사 차례면 첫 글을 표준 입력으로 넣어 띄우고, 마감까지 하면 0 (125.333ms)
✔ runReview: 검사 차례가 아니거나 마감을 안 했거나 미리 보기면 다르게 끝난다 (135.0738ms)
✔ runReview(묶음 1): 구현자 클로드·클로드 주간 0.8이면 규칙은 제미나이 차례라, --engine=claude --why로 덮어쓰면 경고하고 띄우고, 맡긴 일 두 줄과 남은 양 저장소를 갱신한다 (117.852ms)
✔ runReview(묶음 1): 구현자 제미나이면 규칙은 클로드 차례라 경고 없이 기록하고, 미리 보기는 규칙 줄은 내되 기록하지 않으며, 남은 양 읽기가 던져도 검사는 그대로 (232.0273ms)
✔ pickSectionThreeCommands: ③ 절의 허용 명령만 뽑고, npm test는 없으면 더하고 있어도 한 번만 (0.5544ms)
✔ defaultRunCommand: npm·node·git만 돌리고, 셸에 닿을 글자가 있으면 돌리지 않는다 (0.3559ms)
✔ buildReviewInput: 커밋 줄·--stat·명령별 종료 코드·끝 40줄, npm test는 요약 줄과 not ok 줄만, 커밋이 없으면 안내 글 (11.9782ms)
✔ 제미나이 첫 글·인자·설정: 줄 순서 고정, 새 대화 표시, 명령 줄 없음, 위험 옵션 없음, 명령·MCP·웹 막기 (0.5236ms)
✔ parseReviewHeadline: 첫 줄(없으면 첫 5줄 안)의 지적 줄을 읽고, 없으면 null (0.3842ms)
✔ createGeminiTracker: 대화 번호·결과 파일 쓰기 성공/실패·막힌 단계·끝만 뽑는다 (0.7714ms)
✔ createGeminiTracker({watchWrites: true}): 바꿀 파일 쓰기 DONE만 state.writes(중복 제거·슬래시)와 알림 줄로 뽑고, 옵션이 없으면 뽑지 않는다 (0.5192ms)
✔ revertUnexpected: 띄우기 전에 깨끗했던 파일만 되돌리고(추적은 checkout·새 파일은 지움), 이미 바뀌어 있던 파일은 알리기만 한다 (0.3301ms)
✔ runReview 제미나이 길: 구현자 클로드·클로드 주간 0.84면 auto가 제미나이, 재료 파일·인자·글이 맞고, 도장·마감·맡긴 일 두 줄·남은 양 저장소가 끝까지 맞는다 (144.2991ms)
✔ runReview 제미나이 길: 결과 파일 첫 줄이 깨지면 마감하지 않고 1, 상태가 SUCCESS가 아니거나 응답이 비어도 1과 다음 길 안내 (644.1347ms)
✔ runReview 제미나이 길: 검사 대화가 밖 파일을 바꾸면 깨끗했던 파일은 되돌리고(새 파일은 지움), 이미 바뀌어 있던 파일은 그대로 두고 알리며 1 (538.7999ms)
✔ runReview 제미나이 길: 규칙이 기다림이면 띄우지 않고 2, --engine이 규칙과 다르면 --why 없이는 거절 2·있으면 덮어쓰기로 기록 (105.4023ms)
✔ runReview 제미나이 길: 미리 보기는 아무것도 띄우지 않고 재료 파일도 만들지 않으며, agy를 못 찾으면 2 (9.0892ms)
✔ 시간 제한(4-1): 검사 대화가 끝나지 않으면 제한 시간에 멈추고 1, 마감 안 함·맡긴 일은 실패 — 클로드·제미나이 모두 (239.808ms)
✔ geminiWriteAllow: 파일마다 write_file 허락을 모양별로(대문자 드라이브 먼저·같은 글은 한 번) — 검사 설정의 허락과 같은 글 (0.2492ms)
✔ runSectionThree: ③ 허용 명령을 돌려 명령별 종료 코드·줄을 주고(npm test는 요약·실패 줄만), 모두 0일 때만 allOk (0.2894ms)
✔ runAgyConversation: 흐름을 한 줄씩 tracker에 넣고 끝나면 {code}, 제한 시간이 넘으면 끄고 {code: 1, timedOut: true} (32.1771ms)
✔ createSlip: 틀 제목 6개와 지도에서 뽑은 것이 들어간 새 파일, 덮어쓰기·한글 slug 거부 (128.174ms)
✔ extractFromMap: 없는 단계는 표시하고, 단계가 많으면 3000자 안으로 줄인다 (2.7395ms)
✔ checkSlipFilled: 새 틀은 6칸 빠짐, 채우면 0칸 (6.9495ms)
✔ 도장 파일: 상태가 설계 → 준비 → 구현 → 검사 → 닫힘으로 바뀐다 (24.4222ms)
✔ listSlips: 도장 파일이 없는 길 안내와 .review.md는 빼고 보여 준다 (11.8443ms)
✔ buildHandoffText: 검사·구현에 넘기는 문구에 꼭 들어갈 말 (0.6798ms)
✔ buildReport: 도장 시각으로 분 차이를 계산하고 없는 값은 null (0.5838ms)
✔ 명령 줄: new → ready(빈 칸이면 1) · stamp(최근 2분 도장만) · handoff(설계 완료 전이면 1) (20.7343ms)
✔ pickChangeableFiles: 실제 길 안내(2-1)에서 바꿀 파일만 뽑고, 함수 이름·꺾쇠 경로·도장 파일은 안 뽑는다 (1.3833ms)
✔ pickChangeableFiles: 손으로 만든 글 — 뿌리 파일은 받고 폴더 없는 파일은 빼고, ./는 떼고, 중복은 하나, 바꿀 파일 줄이 없으면 빈 목록 (0.5448ms)
✔ implRelOf: 길 안내 경로 → 보고 파일 경로(<이름>.impl.md) (0.2285ms)
ℹ tests 84
ℹ suites 0
ℹ pass 84
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 2478.7755
```

### `npm test` (종료 코드 0)
```
ℹ tests 1917
ℹ pass 1917
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
```
