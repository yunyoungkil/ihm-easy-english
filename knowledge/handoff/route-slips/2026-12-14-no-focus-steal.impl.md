구현 끝

## 바꾼 파일
- scripts/setup-automation-chrome.mjs: `MINIMIZED_LAUNCH_FLAGS`·`buildMinimizedLaunchCommand`·`launchMinimized` 내보내기 추가, 띄울 때 `launchImpl`(기본 launchMinimized)로 세 플래그 포함해 부름, 로그인 확인을 크롬이 안 떠 있어도 Preferences로 판단, 바탕화면 execSync 두 곳 windowsHide
- scripts/setup-studio-chrome.mjs: `closeStudioChrome` 추가, `launchedNow` 반환, `launchImpl`로 내려간 창 띄우기+세 플래그, 시험용 주입 인자(platform·env·chromeCandidates·fetchFn·skipShortcut·checkLogin) 추가, execSync 두 곳 windowsHide
- scripts/session-briefing-hook.mjs: `setupAutomationChrome({launchIfDown: false})`, execFile 한 곳 windowsHide
- scripts/studio-export.mjs, scripts/studio-first7d.mjs, scripts/studio-ab-tests.mjs: finally에서 `chrome.launchedNow`일 때만 `closeStudioChrome()`
- windowsHide 일괄: blog/blogger-post-settings(표시만), briefing, build-upload-package-page, check-sameness, check-voice-budget, commit-guard(4곳), daily-loop, ensure-git-hooks(2곳), generate-aistudio-image/music/speech/video(표시만), generate-flow-video(표시만), generate-web-gemini-image/video(표시만), growth-check(2곳), hub-merge(2곳), media-craft-tools, post-publish-pipeline, production-gate(2곳), repair-records, report-check, review-run(2곳), route-slip, score-gemini-test, session-briefing-core, watermark-crop, workflow-map(2곳). 모두 옵션에 `windowsHide: true`만 더함
- scripts/tests/windows-hide.test.mjs (새 파일), scripts/tests/setup-automation-chrome.test.mjs, scripts/tests/setup-studio-chrome.test.mjs (새 시험만 덧붙임, 기존 기대값 그대로)
- package.json: "test" 줄 끝에 `scripts/tests/windows-hide.test.mjs` 추가

## 화면 프로그램 예외로 둔 줄 (윗줄에 `// window-visible: 크롬은 화면 프로그램이라 숨기면 자동화 창이 안 보임`)
- scripts/blog/blogger-post-settings.mjs:47 (spawn 크롬)
- scripts/generate-aistudio-image.mjs:80, generate-aistudio-music.mjs:121, generate-aistudio-speech.mjs:80, generate-aistudio-video.mjs:123 (spawn 크롬, 윗줄 표시로 줄 번호 +1)
- scripts/generate-flow-video.mjs:103, generate-web-gemini-image.mjs:69, generate-web-gemini-video.mjs:86 (spawn 크롬)
- 이 8곳은 숨기지도 내려 띄우지도 않았다(길 안내 범위가 표시까지). 이 생성 도구들이 크롬을 직접 띄우면 창이 그대로 앞에 뜬다. 필요하면 `launchMinimized`로 바꾸는 후속 길 안내가 필요.

## 목록 밖에서 걸린 곳
- 없음. 걸린 38곳은 전부 ⑤ 목록 파일이거나(37곳), ② 바꿀 파일 2번에 든 `scripts/session-briefing-hook.mjs:74`(⑤ 목록에는 없고 ② 2번에만 있음)였다. 후자는 ② 바꿀 파일이라 windowsHide를 넣었다.

## 시험 출력 (그대로)
- `node --test scripts/tests/windows-hide.test.mjs` → `ℹ tests 5` / `ℹ pass 5` / `ℹ fail 0`
- `node --test scripts/tests/setup-automation-chrome.test.mjs scripts/tests/setup-studio-chrome.test.mjs` (+ watermark-crop-and-fallback, briefing-data 함께) → `ℹ tests 35` / `ℹ pass 35` / `ℹ fail 0` (앞의 두 파일만 합치면 15개 전부 통과, 이전 20개 중 windows-hide 5개 포함 실행에서 `ℹ pass 20` `ℹ fail 0`)
- `node --check` 바꾼 .mjs 36개 + windows-hide.test.mjs: 실패 0 (`CHECK FAIL` 출력 없음)
- 같은 이름 시험 파일(check-sameness, check-voice-budget, commit-guard, daily-loop, generate-aistudio-*, hub-merge, media-craft-tools, post-publish-pipeline, production-gate, repair-records, report-check, review-run, route-slip, score-gemini-test, studio-ab-tests(+contract), studio-export, studio-first7d(+contract), workflow-map) 한꺼번에 → `ℹ tests 334` / `ℹ pass 334` / `ℹ fail 0` / `ℹ skipped 0`
- blog-post-settings, blog-tech-run: `ℹ pass 60` / `ℹ fail 0`
- `npm test`는 길 안내대로 돌리지 않았다(메인이 두 일꾼 끝난 뒤).

## 길 안내와 다르게 한 것
1. `launchMinimized`의 spawn 옵션에서 `detached: true`를 뺐다(`{stdio: 'ignore', windowsHide: true}`). 실측: 이 PC에서 powershell을 `detached:true`로 띄우면(windowsHide 있든 없든) 크롬 대신 쓴 무해한 node 프로세스가 아예 안 떴다. `detached:false`+`windowsHide:true`는 뜨고, 부모가 끝난 뒤에도 자식(5초짜리 node)이 끝까지 살아 있었다(Start-Process가 따로 띄우므로). 크롬 자체는 띄우지 않았다.
2. 띄어쓰기가 든 인자는 `'--user-data-dir="C:\...\a b\..."'`처럼 작은따옴표 안에 큰따옴표를 한 겹 더 넣었다. Start-Process는 인자 배열을 따옴표 없이 이어 붙여서, 작은따옴표만으로는 한 인자가 안 된다. 실측(무해한 node로): 띄어쓰기·`'`·`&`가 든 인자가 모두 한 인자로 도착했다.
3. `setupStudioChrome`에 시험용 주입 인자(platform·env·chromeCandidates·fetchFn·skipShortcut·checkLogin)를 더했다(길 안내 7번 시험을 하려면 필요). 기본값은 기존 동작과 같다. 스튜디오 바로가기 만들기·바탕화면 찾기도 `skipShortcut`이면 건너뛴다.
4. 로그인 확인에서 쓰이지 않던 `/json/list` 호출(결과 미사용)을 없앴다. 동작 결과는 같다.
5. 새 시험은 암묵적으로 CRLF/LF가 섞인 파일을 줄바꿈 그대로 보존해 고쳤다.

## 확인하지 못한 것
- 실제 크롬 띄우기·내려간 창·`closeStudioChrome`의 진짜 크롬 닫기·스튜디오 스크립트 실제 실행(길 안내대로 메인이 끝단 확인). `Browser.close`는 가짜 WebSocket 시험만 했다.
- 내려간 창 상태에서 포커스 유지 여부(12/14 메인 실측만 있음, 이번에 재확인 안 함).
