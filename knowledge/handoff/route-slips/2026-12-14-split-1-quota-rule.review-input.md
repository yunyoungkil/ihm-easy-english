# 검사 재료 · 2026-12-14-split-1-quota-rule (띄우는 프로그램이 12/14 07:38에 만듦 · 이 파일은 고치지 않는다)

## 이 길 안내로 남긴 커밋

### 046084c5 2026-12-14 03:44:41 +0900 feat(split): 두 통 남은 양 읽기·덜 쓴 쪽에 맡기는 규칙·맡긴 일 기록 (한 창 지휘 묶음 1)
```
 .agents/rules/gemini-only.md                       |   1 +
 .gitignore                                         |   2 +
 CLAUDE.md                                          |   1 +
 data/ai-split/DESKTOP-UA9AKL2.jsonl                |   2 +
 knowledge/handoff/2026-12-14.md                    |   8 +
 .../route-slips/2026-12-14-split-1-quota-rule.md   | 114 ++++
 .../2026-12-14-split-1-quota-rule.stamps.json      |  29 ++
 knowledge/work-memos.json                          |  69 +++
 knowledge/workflow-map/00-overview-flow.md         |   4 +-
 knowledge/workflow-map/ai-summary.md               |  79 +--
 knowledge/workflow-map/discussions.json            |  68 +++
 knowledge/workflow-map/viewer.html                 | 118 +++--
 knowledge/workflow-map/workflow-mindmap.mm.md      |  12 +-
 package.json                                       |   3 +-
 scripts/ai-split.mjs                               | 574 +++++++++++++++++++++
 scripts/review-run.mjs                             |  36 +-
 scripts/session-briefing-core.mjs                  |  13 +
 scripts/tests/ai-split.test.mjs                    | 383 ++++++++++++++
 scripts/tests/review-run.test.mjs                  |  92 +++-
 scripts/workflow-map.mjs                           |   4 +
 20 files changed, 1503 insertions(+), 109 deletions(-)
```

## ③ 시험 출력

### `node --check scripts/ai-split.mjs` (종료 코드 0)
```
```

### `npm test` (종료 코드 0)
```
ℹ tests 1894
ℹ pass 1894
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
```
