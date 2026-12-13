# 검사 재료 · 2026-12-14-split-2-1-gemini-review (띄우는 프로그램이 12/14 08:00에 만듦 · 이 파일은 고치지 않는다)

## 이 길 안내로 남긴 커밋

### 3f88a8b5 2026-12-14 07:57:27 +0900 feat(review-run): 제미나이 검사를 화면 없이 띄우기(명령 없이 검사) · 결과 파일 쓰기 때 검사 도장 · 덜 쓴 쪽 고르기 (한 창 지휘 2-1) + 묶음 1 검사 지적 2건 고침
```
 .agents/rules/gemini-only.md                       |   2 +-
 CLAUDE.md                                          |   2 +-
 data/ai-split/DESKTOP-UA9AKL2.jsonl                |   6 +
 knowledge/handoff/2026-12-14.md                    |   6 +
 .../2026-12-14-split-1-quota-rule.review-input.md  |  43 ++
 .../2026-12-14-split-1-quota-rule.review.md        |  54 +++
 .../2026-12-14-split-1-quota-rule.stamps.json      |  33 +-
 .../2026-12-14-split-2-1-gemini-review.md          |  91 +++++
 .../2026-12-14-split-2-1-gemini-review.stamps.json |  29 ++
 knowledge/work-memos.json                          |  13 +-
 knowledge/workflow-map/ai-summary.md               |  94 ++---
 knowledge/workflow-map/discussions.json            |  98 +++++
 knowledge/workflow-map/viewer.html                 | 107 ++---
 knowledge/workflow-map/workflow-mindmap.mm.md      |   7 +-
 scripts/ai-split.mjs                               |  15 +-
 scripts/model-gate.mjs                             |  75 +++-
 scripts/review-run.mjs                             | 403 +++++++++++++++++--
 scripts/tests/ai-split.test.mjs                    |  21 +
 scripts/tests/model-gate.test.mjs                  | 133 ++++++-
 scripts/tests/review-run.test.mjs                  | 440 ++++++++++++++++++++-
 scripts/workflow-map.mjs                           |   3 +-
 21 files changed, 1502 insertions(+), 173 deletions(-)
```

## ③ 시험 출력

### `npm test` (종료 코드 0)
```
ℹ tests 1895
ℹ pass 1895
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
```

### `node --check scripts/review-run.mjs scripts/model-gate.mjs` (종료 코드 0)
```
```
