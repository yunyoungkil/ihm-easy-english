지적: 2건 (설계 탓 2 · 구현 탓 0)

# 검사 결과 · 2026-12-15-no-focus-steal-2

- 길 안내: `knowledge/handoff/route-slips/2026-12-15-no-focus-steal-2.md`
- 검사 모델: 제미나이 Neon (엑스트라 높음 · 명령 없이 새 대화 1회)
- 검토 범위: `scripts/setup-automation-chrome.mjs`, `scripts/setup-studio-chrome.mjs`, `scripts/studio-first7d.mjs`, `scripts/studio-export.mjs`, `scripts/studio-ab-tests.mjs`, `scripts/post-publish-pipeline.mjs`(및 호출처 `scripts/pin-comment.mjs`), `scripts/pillar1-keywords.mjs`, `scripts/hidden-tasks.mjs`, `scripts/launch-hidden.pyw`, `scripts/make-desktop-icon.ps1`, `scripts/open-dashboard.mjs`, `scripts/register-blog-tech.ps1`, `scripts/register-daily-loop.ps1`, `knowledge/pc-setup.json`, `scripts/workflow-map.mjs`, 관련 시험 7개·`package.json`·`scripts/tests/pc-setup.test.mjs`

---

## 지적 목록

### 1. [설계 탓] `connectStudio`를 내려간 창(`openBackgroundPage`)으로 바꾸면서, 이를 공유해 쓰는 고정 댓글 확인 도구(`scripts/pin-comment.mjs`)의 화면 캡처(`el.screenshot`)가 30초 시간 초과·증빙 누락 위험에 놓임
- **분류**: 설계 탓 (길 안내 ②.1이 `scripts/post-publish-pipeline.mjs:463`을 바꿀 4곳에 넣으며 "이 네 파일은 `page.screenshot`을 쓰지 않습니다(메인 확인)"라고 전제했으나, `connectStudio`를 가져다 쓰는 간접 호출처 `scripts/pin-comment.mjs`를 놓침)
- **근거**:
  - 길 안내 ① 실측 C(`2026-12-15-no-focus-steal-2.md:13`): 내려간 창(`Target.createTarget` `windowState: 'minimized', background: true`)에서 `page.screenshot()`이 30초 시간 초과가 나 **"화면 캡처하는 곳에는 쓰지 않습니다"**로 안전 기준을 세웠음.
  - `scripts/post-publish-pipeline.mjs:449-464`: 내보내는 함수 `connectStudio()`가 이제 무조건 `openBackgroundPage(browser)`로 내려간 창을 돌려줌.
  - `scripts/pin-comment.mjs:16, 136, 148`: `runPinComments()`가 기본 연결 함수로 `connectStudio`를 사용함(매일 새벽 루프 `scripts/daily-loop.mjs:162` → `scripts/post-publish-pipeline.mjs:1325`의 `pinComments: true` 경로에서도 실행됨).
  - `scripts/pin-comment.mjs:116-130, 165`: `shoot()`가 `connectStudio`에서 받은 `page` 위 요소에 대해 `await el.screenshot({path: join(dir, ...rel.split('/'))})`를 호출함. Playwright의 `locator.screenshot()`도 `page.screenshot()`과 같은 CDP `Page.captureScreenshot` 경로라 내려간 창에서 30초 시간 초과가 날 수 있음.
  - `shoot()`가 예외를 `catch { return null; }`로 삼키므로, 실제 실행 시 영상마다 30초씩 멈춘 뒤 증빙 사진(`output/pin-checks/<videoId>.png`) 없이 `data/youtube/pinned-comment-checks.json`에 `screenshot: null`이 조용히 기록되는 데이터 누락이 발생함.
- **고칠 방향**: `connectStudio({ ..., background = true })`처럼 내려간 창 여부를 고르게 두고, 화면 캡처를 남기는 `scripts/pin-comment.mjs`는 `background: false`(또는 캡처가 내려간 창에서 실제 되는지 실측 후 적용)로 분리.

### 2. [설계 탓] 서버가 이미 떠 있는 상태에서 바탕화면 아이콘을 누르면, '켜는 중' 화면이 원격 받기(`safePull`)와 새 코드 서버 재시작이 끝나기 전에 1초 만에 옛 서버로 넘어가고 곧바로 그 서버가 강제 종료됨
- **분류**: 설계 탓 (길 안내 ②.4 3번이 `① 옛 서버 끄기 → ② '켜는 중' HTML 열기 → ③ safePull → 다시 옛 서버 끄기 → ensureDashboard` 순서를 정하면서, 시작 시점에 이미 떠 있던 서버가 `safePull` 뒤에야 옛 코드가 되는 경우를 막지 않음)
- **근거**:
  - `scripts/open-dashboard.mjs:155`: 시작 직후 `await stopServerIfStale()`은 아직 `safePull()` 전이므로, 이 PC의 파일 시각과 일치하게 떠 있던 서버(평소 대화 시작 훅 `ensureDashboard`로 하루 종일 떠 있는 상태)는 끄지 않고 그대로 둠.
  - `scripts/open-dashboard.mjs:159-164`: 곧바로 `dashboard-opening.html`을 크롬으로 엶. 이 페이지(`scripts/open-dashboard.mjs:96-106`)는 1초마다 `fetch('http://localhost:3001/', {mode: 'no-cors', cache: 'no-store'})`가 응답하기만 하면 즉시 `location.replace(target)`으로 이동함.
  - `scripts/open-dashboard.mjs:168`: `safePull({projectDir, redrawMap: 'auto', log})`는 원격 확인·받기·지도 다시 그리기로 수 초 이상 걸림. 그사이 1초 만에 `dashboard-opening.html`이 이미 떠 있던 옛 서버의 응답을 받고 즉시 넘어가 버림.
  - `scripts/open-dashboard.mjs:173` → `143-146`: 다른 PC가 `SERVER_CODE_FILES`(`youtube-analytics-server.mjs`, `workflow-map.mjs`, `work-memo.mjs`, `safe-pull.mjs`)를 고쳐 올렸다면, `safePull()`이 끝난 직후 `stopServerIfStale()`이 방금 브라우저가 넘어간 그 서버에 `process.kill(running.pid)`을 보냄.
  - **실제 오류·데이터 끊김**: 다른 PC 변경을 받으려 아이콘을 누르는 핵심 상황에서 ① 브라우저가 옛 서버로 먼저 넘어가 `/workflow-map`·`/api/*`를 부르다 서버 강제 종료로 연결 끊김 오류가 나거나 ② 이미 그려진 옛 화면·받기 전 데이터에 머문 채 새 서버로 다시 넘어가지 않음(예전 코드는 `safePull`과 재시작이 다 끝난 뒤 주소를 열어 이 문제가 없었음).
- **고칠 방향**: '켜는 중' 페이지가 단순히 3001 포트 응답만 보지 말고 `safePull`과 재시작이 끝난 뒤에만 넘어가게 하거나(예: 이미 떠 있는 서버가 있을 때는 `safePull`·재시작 준비가 끝난 신호 뒤에 이동, 또는 서버가 이미 떠 있을 때는 `safePull` 전 창을 미리 넘기지 않기) 동기화 장치를 둠.

---

## 이상 없음 확인 영역

- **구현 품질 (구현 탓 0건)**:
  - `scripts/setup-automation-chrome.mjs`: `MINIMIZED_LAUNCH_FLAGS`에 `--no-startup-window` 추가, `openBackgroundPage`(재시도·targetId 대조·세션 detach·실패 시 만든 대상 정리 후 `newPage` 폴백·경고 1줄)와 `createBackgroundTargetRaw`(응답 1건 뒤 소켓 닫기·예외 미전파)가 설계대로 구현됨.
  - `scripts/setup-studio-chrome.mjs`: 반환 모양을 유지한 채 `launchedNow && checkLogin`일 때 로그인 표본 전에 `createBackgroundTargetRaw`를 호출함.
  - `scripts/studio-first7d.mjs`, `scripts/studio-export.mjs`, `scripts/studio-ab-tests.mjs`: 모두 `openBackgroundPage(browser)`로 교체됐고 화면 캡처 호출 없음.
  - `scripts/pillar1-keywords.mjs`: 임시 프로필 + 포트 9226 + `launchMinimized` + `openBackgroundPage` + `finally` 정리(`closeStudioChrome` + 임시 프로필 삭제) + 실패 시 기존 `chromium.launch` 폴백이 요구사항대로 구현됨. 응답 일치·보안문자 멈춤·간격 로직 미변경 확인.
  - `scripts/hidden-tasks.mjs`, `scripts/register-blog-tech.ps1`, `scripts/register-daily-loop.ps1`, `knowledge/pc-setup.json`: 순수 ASCII vbs(`sh.Run(cmd, 0, True)`·`WScript.Quit`), `Set-ScheduledTask`로 동작만 교체(시각·요일·꺼짐 상태 유지), `\WindowsApps\` 제외, `windowsHide: true` 준수, `pc-setup.json`의 `hidden-launch` 항목과 `pc-setup.mjs`의 `command` 종료 코드 0 판정 일치.
  - `scripts/launch-hidden.pyw`, `scripts/make-desktop-icon.ps1`: `CREATE_NO_WINDOW(0x08000000)` 사용(`DETACHED_PROCESS` 미사용), 바로가기에 `wscript`/`powershell` 미사용(안랩 오탐 안전선 유지), `pythonw` 미설치 시 기존 `node` 방식 유지.
  - 건드리면 안 되는 파일(`studio-upload.mjs`, `blogger-image-upload.mjs`, `blogger-post-settings.mjs`, `generate-*.mjs`, `pc-sync.mjs`) 미수정 확인.

---

## 범위 밖 확인 사항 (`npm test` 2건 실패 원인)

띄우는 프로그램이 12/15 12:54에 돌린 전체 `npm test`에서 아래 2건이 실패했으나, 이는 이번 길 안내(`2026-12-15-no-focus-steal-2`)의 변경 때문이 아니라 **작업 폴더의 다른 논의 반영분** 때문입니다.

- 실패 시험: `scripts/tests/workflow-map.test.mjs:1070`(1986번) · `1137`(1990번) — 둘 다 `findStaleStageBodies({discussions, npmScripts})`를 검사함.
- 원인 확인: `knowledge/workflow-map/discussions.json`의 `2026-12-14-plan-unified-planning-hub-and-auto-picks`(12/15 `applied` 처리) 안 `wiredIn`에 `scripts/publish-calendar.mjs`(193줄)와 `scripts/test-client-syntax.mjs`(311줄)가 적혀 있으나, `scripts/workflow-map.mjs`의 23개 단계(`WORKFLOW_STAGES`, 38~1007줄) 어디에도 이 두 스크립트가 등록되어 있지 않아 `findStaleStageBodies`가 `missing-tool`로 잡음.
- 이번 길 안내에서 추가한 `scripts/hidden-tasks.mjs`는 `S_REVIEW.scripts`(968줄)에 정상 등록되어 있음. 다만 커밋 전에 위 두 스크립트를 `WORKFLOW_STAGES`에 등록해 `npm test` `# fail 0`을 맞출 필요가 있음.

---

## ③ 시험 출력 (review-input.md 원문 그대로)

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

---

## 메인 판정 (클로드 Opus, 12/15 13:30)

- **지적 1 채택(실제 고장 확인)**: `scripts/pin-comment.mjs`가 `connectStudio`(이제 내려간 창)를 쓰고 `el.screenshot`으로 증빙을 찍는다. 실측: 내려간 창에서 Playwright 요소 사진 3/3 20초 시간 초과, 백그라운드 옵션(`--disable-renderer-backgrounding` 등)을 넣어도 3/3 실패, 화면 밖 일반 창도 3/3 실패. 크롬 명령 `Page.captureScreenshot`(clip)은 2/3 성공·약 2초. 그래서 검사 제안(사진 찍는 곳은 일반 창)은 앞을 가리게 되므로 받지 않고, **내려간 창은 그대로 두고 크롬 명령으로 댓글 자리만 찍기(최대 15초, 실패하면 판정만 남음)**로 고침. 실제 확인: `node scripts/pin-comment.mjs --video=tB2ZbW0Ufgk`(누르지 않는 확인) 35초, pinned→pinned, `output/pin-checks/tB2ZbW0Ufgk.png`에 '@이해하면쉬운영어님이 고정함' 댓글이 정확히 담김, 맨 앞 창 변화 없음(스튜디오 크롬 내내 min=True). 시험 `no-focus-steal.test.mjs` (f) 추가.
- **지적 2 채택(코드로 확인)**: 서버가 이미 떠 있으면 '켜는 중' 페이지가 받기 전에 옛 서버로 넘어가고, 받은 코드가 서버를 바꾸면 그 서버가 곧 꺼진다. 고칠 방법은 길 안내 "검사 지적 2 고치기" 절(ready 거짓 판은 서버를 안 찌르고 파일만 다시 읽음 → `ensureDashboard` 뒤 ready 참 판으로 다시 써서 그때 넘어감), 구현은 sonnet-worker.
- **범위 밖 시험 2건 실패**: 검사 말대로 기획 허브 논의 반영분의 `wiredIn` 도구 2개(`publish-calendar.mjs`·`test-client-syntax.mjs`)가 지도 단계 목록에 없던 탓 → `scripts/workflow-map.mjs` Y2·S_REVIEW에 등록, `workflow-map.test.mjs` 46/0.
