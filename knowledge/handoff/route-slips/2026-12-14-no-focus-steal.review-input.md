# 검사 재료 · 2026-12-14-no-focus-steal (띄우는 프로그램이 12/14 22:05에 만듦 · 이 파일은 고치지 않는다)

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

### `node --test scripts/tests/windows-hide.test.mjs` (종료 코드 0)
```
✔ 찾는 함수 단위 시험: windowsHide가 있으면 통과, 없으면 걸린다 (3.1461ms)
✔ 찾는 함수 단위 시험: as 별칭과 여러 줄 호출, 표시 줄을 알아본다 (1.0753ms)
✔ 찾는 함수 단위 시험: re.exec( 같은 다른 함수와 선언·주석·문자열 속 괄호는 무시한다 (0.4779ms)
✔ 찾는 함수 단위 시험: 가져오지 않은 파일과 네임스페이스 호출 (0.5115ms)
✔ scripts/ 아래 모든 child_process 호출에 windowsHide나 표시가 있다 (걸린 곳 0) (72.9027ms)
ℹ tests 5
ℹ suites 0
ℹ pass 5
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 171.5057
```

### `node --test scripts/tests/setup-automation-chrome.test.mjs scripts/tests/setup-studio-chrome.test.mjs` (종료 코드 0)
```
✔ setupAutomationChrome: Windows가 아니면 supported:false를 반환한다 (2.6655ms)
✔ setupAutomationChrome: Chrome 실행 파일이 없으면 오류를 반환한다 (0.5486ms)
✔ setupAutomationChrome: 9222 포트가 닫혀 있고 launchIfDown:false면 프로세스를 띄우지 않는다 (4.5077ms)
✔ setupAutomationChrome: 9222 포트가 열려 있고 Preferences에 구글 계정 흔적이 있으면 isLoggedIn:true (5.4352ms)
✔ setupAutomationChrome: 9222 포트가 열려 있어도 Preferences에 계정 정보가 없으면 isLoggedIn:false (6.1693ms)
✔ setupAutomationChrome: 크롬이 안 떠 있고 launchIfDown:false면 띄우지 않고, Preferences에 계정 흔적이 있으면 isLoggedIn:true (6.6608ms)
✔ setupAutomationChrome: 띄울 때 launchImpl에 내려간 창용 플래그 세 개가 들어간다 (511.1358ms)
✔ buildMinimizedLaunchCommand: 띄어쓰기·작은따옴표가 든 인자를 한 인자로 감싸고 -WindowStyle Minimized를 붙인다 (0.3828ms)
✔ launchMinimized: powershell을 숨김 실행으로 부른다(detached는 켜지 않음) (0.3245ms)
✔ 구글 로그인 화면이 하나라도 열려 있으면 스튜디오 주소가 같이 보여도 로그인 필요 (1.0588ms)
✔ 스튜디오 탭만 있으면 로그인됨, 아무것도 없으면 알 수 없음 (0.1334ms)
✔ setupStudioChrome: 이번 호출이 크롬을 띄웠으면 launchedNow:true, 내려간 창용 플래그 세 개가 들어간다 (506.1162ms)
✔ setupStudioChrome: 이미 떠 있었으면 launchedNow:false이고 띄우지 않는다 (3.6643ms)
✔ closeStudioChrome: 연결 통로 주소로 연결해 Browser.close를 보낸다 (10.6495ms)
✔ closeStudioChrome: 실패해도 던지지 않고 closed:false와 이유를 돌려준다 (18.347ms)
ℹ tests 15
ℹ suites 0
ℹ pass 15
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 650.8617
```

### `npm test` (종료 코드 0)
```
ℹ tests 1989
ℹ pass 1989
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
```
