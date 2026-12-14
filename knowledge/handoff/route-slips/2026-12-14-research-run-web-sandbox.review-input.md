# 검사 재료 · 2026-12-14-research-run-web-sandbox (띄우는 프로그램이 12/14 22:20에 만듦 · 이 파일은 고치지 않는다)

## 이 길 안내로 남긴 커밋

### bf66b5a0 2026-12-14 22:01:06 +0900 fix: 자동화 창이 보던 창 앞을 가리지 않게(브리핑에서 안 띄움·내린 채 띄움·다 쓰면 닫음·검은 창 숨김) + 웹 조사 가두기 + 검사 지적 반영
```
 data/ai-split/DESKTOP-UA9AKL2.jsonl                |   4 +
 .../route-slips/2026-12-14-no-focus-steal.impl.md  |  38 +++
 .../route-slips/2026-12-14-no-focus-steal.md       |  68 ++++++
 .../2026-12-14-no-focus-steal.stamps.json          |  29 +++
 ...2026-12-14-no-review-and-direct-limit.review.md |  84 +++++++
 ...26-12-14-no-review-and-direct-limit.stamps.json |  18 +-
 .../2026-12-14-research-run-web-sandbox.impl.md    |  40 ++++
 .../2026-12-14-research-run-web-sandbox.md         |  54 +++++
 ...2026-12-14-research-run-web-sandbox.stamps.json |  29 +++
 .../route-slips/2026-12-14-research-run.review.md  |  86 +++++++
 .../2026-12-14-research-run.stamps.json            |  22 +-
 knowledge/workflow-map/ai-summary.md               |  89 ++++---
 knowledge/workflow-map/viewer.html                 |  94 ++++----
 package.json                                       |   2 +-
 scripts/blog/blogger-post-settings.mjs             |   1 +
 scripts/briefing.mjs                               |   2 +-
 scripts/build-upload-package-page.mjs              |   1 +
 scripts/check-sameness.mjs                         |   2 +-
 scripts/check-voice-budget.mjs                     |   2 +-
 scripts/commit-guard.mjs                           |   8 +-
 scripts/daily-loop.mjs                             |   2 +-
 scripts/ensure-git-hooks.mjs                       |   4 +-
 scripts/generate-aistudio-image.mjs                |   1 +
 scripts/generate-aistudio-music.mjs                |   1 +
 scripts/generate-aistudio-speech.mjs               |   1 +
 scripts/generate-aistudio-video.mjs                |   1 +
 scripts/generate-flow-video.mjs                    |   1 +
 scripts/generate-web-gemini-image.mjs              |   1 +
 scripts/generate-web-gemini-video.mjs              |   1 +
 scripts/growth-check.mjs                           |   4 +-
 scripts/hub-merge.mjs                              |   4 +-
 scripts/media-craft-tools.mjs                      |   2 +-
 scripts/post-publish-pipeline.mjs                  |   1 +
 scripts/production-gate.mjs                        |   3 +-
 scripts/repair-records.mjs                         |   2 +-
 scripts/report-check.mjs                           |   2 +-
 scripts/research-run.mjs                           | 140 +++++++++--
 scripts/review-run.mjs                             |   4 +-
 scripts/route-slip.mjs                             |  10 +-
 scripts/score-gemini-test.mjs                      |   2 +-
 scripts/session-briefing-core.mjs                  |   1 +
 scripts/session-briefing-hook.mjs                  |   4 +-
 scripts/setup-automation-chrome.mjs                |  73 ++++--
 scripts/setup-studio-chrome.mjs                    |  94 ++++++--
 scripts/studio-ab-tests.mjs                        |   4 +-
 scripts/studio-export.mjs                          |   6 +-
 scripts/studio-first7d.mjs                         |   4 +-
 scripts/tests/research-run.test.mjs                | 136 ++++++++++-
 scripts/tests/route-slip.test.mjs                  |  32 ++-
 scripts/tests/setup-automation-chrome.test.mjs     |  82 ++++++-
 scripts/tests/setup-studio-chrome.test.mjs         |  93 +++++++-
 scripts/tests/windows-hide.test.mjs                | 256 +++++++++++++++++++++
 scripts/watermark-crop.mjs                         |   2 +-
 scripts/workflow-map.mjs                           |   4 +-
 54 files changed, 1443 insertions(+), 208 deletions(-)
```

## ③ 시험 출력

### `node --test scripts/tests/research-run.test.mjs` (종료 코드 0)
```
✔ parseResearchArgs · resultRelOf: 인자 파싱과 PC 현지 시각 결과 경로 (2.0215ms)
✔ buildGeminiResearchSettings · Args: --web 유무에 따른 권한과 --light 모델 및 위험 옵션 배제 (1.5574ms)
✔ buildResearchPrompt: ①~⑦ 줄 순서·필수 문구·재료/웹 유무 분기 (1.0298ms)
✔ sectionText · checkResearchResult: 통과 / 머리글 빠짐·순서 / 결론 4줄 / 출처 없는 사실 / 멈춤 보고 (13.8171ms)
✔ runResearch (가): 제미나이 차례 + 맞는 결과 파일 → 종료 0, 결론 로그, 맡긴 일 기록 research·gemini·ok (191.9183ms)
✔ runResearch (나): 틀이 틀린 결과 파일 → 종료 1 · problems 로그 · 기록은 fail (148.2282ms)
✔ runResearch (다): 클로드 차례 → spawn 없이 sonnet-worker 안내 + ① 표시 줄 뺀 넘길 글 · 종료 3 (2.317ms)
✔ runResearch (라): --question 없음 · 잘못된 slug · 없는 input · 기다림 · 약관 막힘 → 종료 2 (2.272ms)
✔ runResearch (마): --dry-run → spawn 없이 종료 0, 설정·모델·첫 글·결과 경로 출력 (3.16ms)
✔ runResearch (바): 대화 중 저장소에 다른 파일이 생겨도 되돌리거나 지우지 않고 알림 줄만 찍힘 (646.2887ms)
✔ runResearch 멈춤 보고 · 시간 초과 · --engine 덮어쓰기 (480.6818ms)
✔ freeResultRel · 설정: 겹치지 않는 이름 고르기와 웹 유무별 download_url·작업 폴더 밖 접근 막기 (0.3335ms)
✔ buildResearchPrompt: 웹이면 웹 페이지 지시 무시·열쇠 파일 안 읽기 문구, 파일 없이 웹만이면 저장소 파일 못 읽음 안내 (0.3198ms)
✔ runResearch --web: 임시 작업 폴더에서 돌고 --files 파일만 들어 있으며 결과는 저장소로 옮겨지고 임시 폴더는 지워진다 (155.0674ms)
✔ runResearch --web: 일꾼이 결과를 안 쓰면 종료 1 · 결과 파일이 없습니다 · 임시 폴더는 지워진다 (158.6108ms)
✔ runResearch --web --dry-run: 설정 줄에 작업 폴더 밖 접근 막기·내려받기 막기, 임시 작업 폴더 안내, 임시 폴더는 지워진다 (2.7054ms)
✔ runResearch: 같은 이름 결과 파일이 미리 있으면 -2 이름을 쓰고, 일꾼이 안 쓰면 미리 있던 파일을 읽지 않는다 (284.649ms)
ℹ tests 17
ℹ suites 0
ℹ pass 17
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 2231.7172
```

### `npm test` (종료 코드 0)
```
ℹ tests 1989
ℹ pass 1989
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
```
