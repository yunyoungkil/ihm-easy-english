# 길 안내 한 장 · 창 가림 2차 수리: 크롬은 창 없이 켜고 내려간 창에서만 열기 · 예약 작업 숨김 실행 · 바탕화면 아이콘 검은 창 없애기

- 논의: -
- 단계: S_REVIEW, Y1
- 만든 때: 2026-12-15
- 도장: 2026-12-15-no-focus-steal-2.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 대상 버그: 메모 bug-20261212-4. 12/15 실전 시험(test-20261214-14)에서 대표님 답은 이렇습니다. ① 크롬이 앞을 가림 ② 바탕화면 아이콘을 누르면 검은 명령 창이 아직 뜸 ③ 예약 작업이 돌 때 크롬·검은 창이 다 떠서 포커스를 뺏음.
- 메인 실측(이 PC DESKTOP-GPI3LM1, 크롬 158.0.8127.108, 2026-12-15 11:37~11:44, 맨 앞 창을 200ms마다 기록):
  - A. 지금 방식(WScript Run 7로 '내린 채' 띄우기)은 이 PC에서 무시됩니다. 새 창 '제목 없음'이 내려가지 않은 채 맨 앞에 떠서 약 20초 동안 포커스를 가져갔습니다.
  - B. `--no-startup-window`로 창 없이 켠 뒤 CDP `Target.createTarget({url:'about:blank', newWindow:true, windowState:'minimized', background:true})`로 새 창을 만들면, 창이 내려간 채 생기고 대표님 창이 계속 맨 앞입니다. 그런데 그 뒤 Playwright `contexts()[0].newPage()`를 부르면 창이 올라와 맨 앞을 차지합니다. 그러니 **`newPage()`가 범인**입니다.
  - C. 대상 만들기를 두 번 하고 각 Page에서 `goto`하면, 두 번 모두 내려간 채이고 포커스도 유지됩니다. 단, 내려간 창의 `page.screenshot()`은 한 번 30초 시간 초과가 났습니다. 그래서 **화면 캡처하는 곳에는 쓰지 않습니다.**
  - D. 바로가기 → `pythonw.exe` → `subprocess.Popen([node, script], creationflags=0x08000000)`(CREATE_NO_WINDOW) 경로는 node가 실행되고 그 안의 git 자식도 돌았으며, 맨 앞 창 변화는 0이었습니다. `DETACHED_PROCESS`(0x8)는 쓰지 않습니다. 콘솔이 없어지면 자식 콘솔 프로그램마다 새 창이 생깁니다.
- 창 없는(headless) 크롬은 쓰지 않습니다(구글 계정 보호 안전선). 이번 방식도 창은 있고, 내려간 채로만 둡니다.
- 바탕화면 바로가기에는 `wscript.exe`·`powershell.exe`를 쓰지 않습니다. 12/08 안랩이 바로가기의 powershell→wscript 경로를 `MDP.Wscript.M4969`로 막았습니다. 예약 작업이 wscript를 부르는 방식은 PC 동기화 작업(`ihm-easy-english PC sync`)이 10분마다 써 온 방식이라 그대로 씁니다.
- 대표님이 쓰는 크롬과 이미 떠 있던 자동화 크롬은 닫지 않습니다. 이번 실행이 띄운 것만 닫습니다(지금 규칙 그대로).
- 시험 기준을 낮추거나 걸린 곳을 표시 줄로 덮지 않습니다. 새 자식 프로그램 호출에는 `windowsHide: true`를 씁니다(`scripts/tests/windows-hide.test.mjs`).

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: `scripts/setup-automation-chrome.mjs` 전체, `scripts/setup-studio-chrome.mjs` 전체, `scripts/studio-export.mjs:270-315`, `scripts/pillar1-keywords.mjs:130-260`, `scripts/open-dashboard.mjs` 전체, `scripts/make-desktop-icon.ps1`, `scripts/register-blog-tech.ps1`, `scripts/register-daily-loop.ps1`, `scripts/pc-sync.mjs:1095-1130`(숨김 예약 작업 만드는 본보기), `scripts/pc-setup.mjs:255-320`(점검 종류 `command`·자동 고치기), `knowledge/pc-setup.json`, 시험 `scripts/tests/{setup-automation-chrome,setup-studio-chrome,open-dashboard,pillar1-keywords,windows-hide}.test.mjs`.

**②.1 크롬: 창 없이 켜고 내려간 창에서만 열기** (`scripts/setup-automation-chrome.mjs`)
- `MINIMIZED_LAUNCH_FLAGS`에 `'--no-startup-window'`를 더합니다. 9222·9223 모두 뒤에서 띄울 때 첫 창이 아예 안 생깁니다. WScript Run 7 감싸기는 그대로 둡니다(해 없음).
- 새 내보내기 `openBackgroundPage(browser, {context = browser.contexts()[0], timeoutMs = 10000} = {})`: Playwright Browser에서 `browser.newBrowserCDPSession()`으로 `Target.createTarget({url:'about:blank', newWindow:true, windowState:'minimized', background:true})`를 부르고, `context`에 새로 붙는 Page 중 **그 targetId와 같은 것**을 돌려줍니다. Page의 targetId는 `context.newCDPSession(page)`로 `Target.getTargetInfo`를 불러 확인합니다. 세션은 끝에 `detach`합니다.
  - `createTarget`이 오류를 내면 `windowState` 없이 한 번 더 시도합니다. 그래도 실패하거나 시간 초과면 `context.newPage()`로 돌아가고 그 사실을 `console.warn` 한 줄로 남깁니다.
- 새 내보내기 `createBackgroundTargetRaw({port, url, fetchFn = fetch, WebSocketImpl = globalThis.WebSocket, timeoutMs = 5000})`: `/json/version`의 `webSocketDebuggerUrl`에 붙어 같은 `Target.createTarget`(minimized·background·newWindow)을 보냅니다. 돌려주는 값은 `{ok, targetId, error}`이고, 던지지 않습니다. 응답 하나만 기다리고 소켓을 닫습니다(`closeStudioChrome`의 소켓 처리 모양을 따름).
- `setupStudioChrome`(`scripts/setup-studio-chrome.mjs`): 이제 첫 창이 없어서 인자로 준 `STUDIO_URL`이 열리지 않습니다. 그러면 로그인 판정이 'unknown'이 되고 수집 3개가 모두 실패합니다(studio-export.mjs:283이 `'logged-in'`만 통과). 그래서 `launchedNow`이고 `checkLogin`이면, 로그인 표본을 재기 전에 `createBackgroundTargetRaw({port: STUDIO_PORT, url: STUDIO_URL})`로 내려간 창에서 스튜디오를 엽니다(실패해도 지금처럼 판정을 이어 감). 인자 목록의 `STUDIO_URL`은 빼도 되고 둬도 됩니다. 시험이 쉬운 쪽으로 고르세요.
- 바꿀 부르는 곳 4곳(뒤에서 도는 것만): `scripts/studio-first7d.mjs:200`, `scripts/studio-export.mjs:289`, `scripts/studio-ab-tests.mjs:280`, `scripts/post-publish-pipeline.mjs:463`. 여기의 `browser.contexts()[0].newPage()`를 `openBackgroundPage(browser)`로 바꿉니다. 이 네 파일은 `page.screenshot`을 쓰지 않습니다(메인 확인).

**②.2 네이버 자동완성 크롬** (`scripts/pillar1-keywords.mjs` `fetchNaverBrowserAutocomplete`만)
- 지금은 `chromium.launch({headless:false, channel:'chrome'})`가 보통 창을 맨 앞에 띄웁니다. 하루 첫 대화와 새벽 루프에서 돕니다. 이것을 이렇게 바꿉니다.
  1. 새 임시 프로필(`os.tmpdir()` 아래 `ihm-naver-<pid>-<시각>`)과 포트 9226으로 `launchMinimized`를 씁니다. 인자는 `--remote-debugging-port=9226`, `--remote-allow-origins=*`, `--user-data-dir=<임시>`, `--no-first-run`, `--no-default-browser-check`, `--lang=ko-KR`, `...MINIMIZED_LAUNCH_FLAGS`이고, 크롬 경로는 setup-studio-chrome의 후보 목록과 같게 찾습니다.
  2. `/json/version`이 응답할 때까지 최대 10초 기다린 뒤 `chromium.connectOverCDP`로 붙고, `openBackgroundPage(browser)`로 page를 얻습니다.
  3. `finally`에서 page를 닫고 `closeStudioChrome({port: 9226})`로 닫은 뒤 임시 프로필을 지웁니다(실패는 무시).
- 위 띄우기가 실패하거나 크롬이 없으면 지금 코드(`chromium.launch(...)` + `newContext({locale:'ko-KR'})`)로 돌아갑니다.
- 받은 답 읽기·보안문자 멈춤·간격 등 나머지 동작은 한 글자도 바꾸지 않습니다. 9226이 다른 곳에서 쓰이는지 `grep`으로 확인하고, 쓰이면 비어 있는 다른 번호를 고릅니다.

**②.3 예약 작업 숨김 실행** (새 파일 `scripts/hidden-tasks.mjs` + 두 등록 스크립트 + `knowledge/pc-setup.json`)
- `scripts/hidden-tasks.mjs`(순수 함수는 내보내고, 명령줄은 `check`·`fix`·`vbs-path`):
  - `buildRunNodeHiddenVbs()`: 인자는 `<프로젝트 폴더> <node 경로> <스크립트와 인자…>`입니다. `CurrentDirectory`를 정하고 각 인자를 큰따옴표로 감싸 잇습니다. 마지막 줄은 `WScript.Quit sh.Run(cmd, 0, True)`입니다(창 0번·끝날 때까지 기다림·끝 코드를 작업 결과로 넘김).
  - `ensureVbs()`: `%LOCALAPPDATA%\ihm-pc-sync\run-node-hidden.vbs`에 씁니다. 내용이 같으면 그대로 둡니다. pc-sync와 같은 폴더입니다.
  - `HIDDEN_TASKS = ['IHM-Blog-Tech-Writer', 'IHM-Daily-Growth-Loop']`. `check`: 이 PC에 있는 작업 중 동작(Execute)이 `node`/`node.exe`인 것이 있으면 끝 코드 1과 함께 작업 이름을 출력합니다. 없는 작업은 건너뜁니다.
  - `fix`: 해당 작업의 동작만 `wscript.exe "<vbs>" "<프로젝트>" "<node>" <원래 인자>`(작업 폴더는 프로젝트)로 바꿉니다. 바꿀 때는 PowerShell `Set-ScheduledTask -TaskName X -Action (New-ScheduledTaskAction ...)`을 씁니다. **시각·요일·켜짐/꺼짐·설정은 그대로**입니다(노트북 3:15·집 2:00, 이 PC의 꺼진 루프 작업 유지).
  - `fix`는 이어서 바탕화면 아이콘도 다시 만듭니다(②.4의 `make-desktop-icon.ps1`). 다만 지금 아이콘이 node.exe를 직접 부르고 pythonw가 있을 때만입니다.
  - PowerShell 호출은 전부 `windowsHide: true`입니다.
- `scripts/register-blog-tech.ps1`·`scripts/register-daily-loop.ps1`: 동작을 `node`에서 같은 wscript 방식으로 바꿉니다. vbs 경로는 `node scripts/hidden-tasks.mjs vbs-path`(만들고 경로 출력)로 받습니다. 주석의 사용법 줄은 그대로 둡니다.
- `knowledge/pc-setup.json`에 항목 하나를 더합니다: `id: "hidden-launch"`, 이름 "예약 작업·바탕화면 아이콘 검은 창 숨김", check `{type:"command", cmd:"node", args:["scripts/hidden-tasks.mjs","check"]}`, `auto:true`, fix `{cmd:"node", args:["scripts/hidden-tasks.mjs","fix"]}`, sources `["scripts/hidden-tasks.mjs","scripts/make-desktop-icon.ps1"]`. 다른 PC도 대화를 시작하면 저절로 고쳐집니다. `command` 점검이 끝 코드 0을 통과로 보는지 pc-setup.mjs:264에서 확인하세요.

**②.4 바탕화면 아이콘 검은 창 없애기** (`scripts/make-desktop-icon.ps1` + 새 파일 `scripts/launch-hidden.pyw` + `scripts/open-dashboard.mjs`)
- `scripts/launch-hidden.pyw`: `subprocess.Popen(sys.argv[1:], cwd=<저장소 루트>, creationflags=0x08000000, close_fds=True)` 뒤 바로 끝납니다. 주석 2줄(무엇·왜)을 답니다.
- `make-desktop-icon.ps1`: pythonw를 찾습니다. 순서는 `Get-Command pythonw` → `py -3 -c "import sys,os;print(os.path.join(os.path.dirname(sys.executable),'pythonw.exe'))"` → `$env:LOCALAPPDATA\Programs\Python\Python3*\pythonw.exe`이고, **경로에 `\WindowsApps\`가 든 것은 제외**합니다(스토어 설치 안내 껍데기).
  - 찾으면 두 아이콘의 TargetPath를 pythonw로, Arguments를 `"<저장소>\scripts\launch-hidden.pyw" "<node>" "<저장소>\scripts\open-dashboard.mjs"`(지도는 끝에 ` --map`)로 합니다.
  - 못 찾으면 지금 방식(node 직접·7번)을 그대로 두고 "파이썬이 없어 검은 창 방식 유지"를 출력합니다.
- `open-dashboard.mjs`: 창이 없어지면 진행이 안 보이니 이렇게 바꿉니다.
  1. `log()`는 `%LOCALAPPDATA%\ihm-pc-sync\open-dashboard.log`에도 덧붙입니다. 파일이 200KB를 넘으면 비우고 새로 씁니다.
  2. 새 내보내기 `buildOpeningPage(targetUrl)`는 "대시보드 켜는 중…" 한 장짜리 HTML 문자열을 돌려줍니다. 쉬운 한국어로 쓰고, 지난 초를 보여 줍니다.
     - 1초마다 `fetch(target, {mode:'no-cors', cache:'no-store'})`를 보내고, 응답이 오면 `location.replace(target)`으로 넘어갑니다.
     - 90초가 지나면 "켜지지 않았습니다. 잠시 뒤 뜨는 알림 창을 확인해 주세요."를 보여 줍니다.
     - 목적지는 `http://localhost:3001/`로 시작하는 주소만 허용합니다.
  3. 흐름 순서를 바꿉니다.
     - ① 시작하자마자 떠 있는 서버가 옛 코드인지 보고, 그렇다면 먼저 끕니다.
     - ② 곧바로 `%LOCALAPPDATA%\ihm-pc-sync\dashboard-opening.html`에 `buildOpeningPage(openUrl)`를 써서 그 파일을 엽니다. 파일 주소에 `?`·`#`를 붙이면 윈도우가 떼어 버리므로 목적지는 파일 안에 넣습니다.
     - ③ 받기(safePull) → 받은 뒤 다시 옛 코드면 재시작 → `ensureDashboard`.
     - ④ 화면 검사·지도 확인은 지금처럼 하고, 문제가 있으면 지금처럼 알림 창을 띄웁니다.
     - 마지막의 주소 열기는 ②에서 파일 쓰기·열기가 실패한 경우에만 합니다.
  - 그 밖의 동작(검사 판정·알림 문구)은 바꾸지 않습니다.

**바꿀 파일**: `scripts/setup-automation-chrome.mjs`, `scripts/setup-studio-chrome.mjs`, `scripts/studio-first7d.mjs`, `scripts/studio-export.mjs`, `scripts/studio-ab-tests.mjs`, `scripts/post-publish-pipeline.mjs`, `scripts/pillar1-keywords.mjs`, `scripts/hidden-tasks.mjs`, `scripts/launch-hidden.pyw`, `scripts/make-desktop-icon.ps1`, `scripts/open-dashboard.mjs`, `scripts/register-blog-tech.ps1`, `scripts/register-daily-loop.ps1`, `knowledge/pc-setup.json`, `scripts/workflow-map.mjs`, `scripts/tests/setup-automation-chrome.test.mjs`, `scripts/tests/setup-studio-chrome.test.mjs`, `scripts/tests/open-dashboard.test.mjs`, `scripts/tests/pillar1-keywords.test.mjs`, `scripts/tests/windows-hide.test.mjs`, `scripts/tests/hidden-tasks.test.mjs`, `scripts/tests/no-focus-steal.test.mjs` (이것만. hidden-tasks·launch-hidden·두 새 시험은 새 파일). 새 스크립트는 연결 지도 등록이 필요할 수 있습니다. 커밋 검사 `findUnmappedNewScripts`가 걸면 `scripts/workflow-map.mjs`의 S_REVIEW `scripts`에 `scripts/hidden-tasks.mjs`를 더하는 것까지만 허용합니다.

**건드리면 안 되는 파일**: `scripts/studio-upload.mjs`(업로드 경로, 따로 메모로 다룸), `scripts/blog/blogger-image-upload.mjs`·`scripts/blog/blogger-post-settings.mjs`(그림 올리기 실패 버그 bug-20261212-3이 열려 있어 섞지 않음), `scripts/generate-*.mjs`·`scripts/sheet-thumbs2.mjs`·`scripts/render-sheet-cards.mjs`(대표님 앞에서 쓰는 도구, 화면 캡처 사용), `scripts/pc-sync.mjs`, 서버 `scripts/youtube-analytics-server.mjs`. 실제 예약 작업을 바꾸는 `hidden-tasks.mjs fix` 실행과 바탕화면 아이콘 다시 만들기는 **일꾼이 하지 않습니다**(메인이 함).

## ③ 끝단 시험과 통과 기준
일꾼이 돌리는 것:
1. 새 시험 `scripts/tests/no-focus-steal.test.mjs`:
   - (a) ②.1의 네 파일에 `contexts()[0].newPage(` 글이 없고 `openBackgroundPage`를 불러 씁니다.
   - (b) 가짜 browser로 `openBackgroundPage`가 `Target.createTarget`에 `newWindow:true·windowState:'minimized'·background:true`를 보내고, targetId가 같은 page를 돌려줍니다. `createTarget` 실패 → `windowState` 없이 재시도 → 그래도 실패면 `newPage`로 돌아갑니다.
   - (c) `MINIMIZED_LAUNCH_FLAGS`에 `--no-startup-window`가 있습니다.
   - (d) 가짜 fetch·WebSocket으로 `createBackgroundTargetRaw`가 같은 인자를 보내고 응답 뒤 소켓을 닫으며, 오류에도 던지지 않습니다.
   - (e) `setupStudioChrome`이 `launchedNow`·`checkLogin`일 때 로그인 표본 전에 스튜디오 대상을 만듭니다(가짜 launchImpl·fetchFn).
2. `scripts/tests/hidden-tasks.test.mjs`:
   - vbs 글에 `sh.Run(cmd, 0, True)`와 `WScript.Quit`이 있습니다.
   - 동작 인자 만들기가 띄어쓰기 경로를 큰따옴표로 감쌉니다.
   - `node.exe`·`node` 동작은 고칠 대상, `wscript.exe`는 아닙니다.
   - pythonw 고르기가 `\WindowsApps\` 경로를 뺍니다(ps1의 고르기를 시험할 수 없으면 같은 규칙의 js 함수를 hidden-tasks.mjs에 두고 시험).
3. `scripts/tests/open-dashboard.test.mjs`에 `buildOpeningPage` 시험을 더합니다. 목적지 주소가 들어가고, `no-cors` 확인 글이 있고, localhost:3001이 아닌 목적지는 거절합니다.
4. 기존 시험이 깨지지 않아야 합니다: `node --test scripts/tests/setup-automation-chrome.test.mjs scripts/tests/setup-studio-chrome.test.mjs scripts/tests/open-dashboard.test.mjs scripts/tests/pillar1-keywords.test.mjs scripts/tests/windows-hide.test.mjs scripts/tests/no-focus-steal.test.mjs scripts/tests/hidden-tasks.test.mjs` → `# fail 0`.
5. `npm test` → `# fail 0`(전체). 출력 끝 줄 그대로 보고합니다.

메인이 돌리는 것(일꾼은 하지 않음):
- 실제 스튜디오 수집 1회를 맨 앞 창 기록과 함께 돌립니다. 대표님 창이 맨 앞을 지켜야 하고, 수집 성공, 띄운 크롬 닫힘이 기준입니다.
- 네이버 자동완성 1회를 맨 앞 창 기록과 함께 돌립니다.
- `node scripts/hidden-tasks.mjs fix` 뒤 `Get-ScheduledTask`로 확인합니다. 동작이 wscript이고, 시각·꺼짐 상태가 그대로여야 합니다.
- 숨김 vbs로 임시 시험 작업을 돌려 표시 파일이 생기고, 끝 코드 0, 창 0인지 봅니다. 그 뒤 임시 작업을 지웁니다.
- 아이콘을 다시 만들고 탐색기로 눌러 봅니다. 검은 창 0, '켜는 중' 화면에서 대시보드로 넘어가는지가 기준입니다.

### 메인 실측 결과와 덧붙인 수정 (12/15 12:20~12:40, GPI3LM1)
- 스튜디오 수집(`node scripts/studio-export.mjs`) 1회: 119초, 98편, 실패 0. 맨 앞 창은 내내 IDE, 띄운 크롬은 내내 내려간 상태(min=True), 끝난 뒤 9223 닫힘.
- 네이버 자동완성 2개 검색어: 맨 앞 창 변화 0, 9226 닫힘. 첫 검색어가 가끔 덜 친 글자('영어 발')까지만 요청되는 일은 옛 방식과 상관없이 4번 중 2번 났다(크롬 백그라운드 옵션을 넣어도 같음). 상관없는 답은 기존 거름(`naverAcAnswerMatches`·`naverAcRelevance`)이 저장 전에 버린다. 이번 수리 범위 밖.
- `hidden-tasks.mjs fix`: 두 작업 동작이 wscript로 바뀌고 시각·요일·꺼짐 상태 그대로. 숨김 vbs 임시 작업(배터리 허용) 표시 파일 생김·끝 코드 0·맨 앞 창 변화 0, 임시 작업 지움. vbs 설명 줄은 ANSI로 읽혀 한글이 깨져 영어로 바꿈(시험에 ASCII 단언 추가).
- 아이콘 1차 클릭: 검은 창 0이었지만 '켜는 중' 페이지를 `cmd /c start`(파일 연결)로 열자 **'연결 프로그램 고르기' 창**이 떠 대시보드가 안 열렸다(.html 기본 앱이 크롬인데도 이 PC에서 재현). 메인 수정: `openingPageCommand()`로 크롬 실행 파일을 찾아 `file:///` 주소로 바로 연다(못 찾으면 마지막에 주소를 바로 여는 옛 길). `window-visible` 표시 주석, 시험 1개 추가.
- 아이콘 2차 클릭: 검은 창 0, 고르기 창 0, '대시보드 켜는 중…' → 6초 뒤 대시보드 제목으로 넘어감, 화면 검사 `ALL CLIENT TABS AND FUNCTIONS VERIFIED`, 연결 지도 응답 정상.
- 커밋 검사 `findUnmappedNewScripts` 대비로 `scripts/workflow-map.mjs` S_REVIEW에 `scripts/hidden-tasks.mjs` 한 줄을 더함. `package.json` 시험 목록에 새 시험 2개, `scripts/tests/pc-setup.test.mjs` 기대 목록에 `hidden-launch`.
- `npm test` → `# tests 2038 # pass 2038 # fail 0`.

### 검사 지적 2 고치기 (12/15 13:25 메인 설계 · 일꾼 구현, 바꿀 파일은 `scripts/open-dashboard.mjs`·`scripts/tests/open-dashboard.test.mjs` 둘만)
문제: 서버가 이미 떠 있으면 '켜는 중' 페이지가 1초 만에 옛 서버로 넘어간다. 그 뒤 받기(`safePull`)가 서버 코드를 바꿔 오면 `stopServerIfStale`이 그 서버를 꺼서, 대표님 화면이 끊긴 옛 대시보드에 머문다.
고칠 방법(이대로만):
1. `buildOpeningPage(targetUrl, {ready = false, startedAt = Date.now()} = {})`로 바꾼다. 주소 검사(localhost:3001만)는 그대로.
   - `ready`가 거짓이면: 서버를 찔러 보지 않는다. "켜는 중… (N초)"만 보이고 1.5초마다 `location.reload()`로 파일을 다시 읽는다. 경과 초는 파일 안에 박은 `startedAt`(숫자)으로 센다(다시 읽어도 0부터 다시 세지 않게).
   - `ready`가 참이면: 지금처럼 1초마다 `no-cors` fetch로 `new URL('/', target)`을 찔러 응답이 오면 `location.replace(target)`.
   - 두 경우 모두 `startedAt`부터 90초가 지나면 지금 문구('켜지지 않았습니다…')로 바꾸고 멈춘다(다시 읽기·찌르기 모두 멈춤).
2. `main()`: 처음 쓰기는 `buildOpeningPage(openUrl, {ready: false, startedAt})`. `ensureDashboard(...)`가 끝난 바로 뒤(화면 검사 `spawnSync` 앞)에, 페이지를 열었으면(`openedPage`) 같은 `startedAt`으로 `ready: true` 판을 다시 쓴다. 다시 쓰기 실패는 로그 한 줄만 남기고 계속한다(던지지 않음).
3. 시험(`scripts/tests/open-dashboard.test.mjs`): ready 거짓 판에는 `location.reload`가 있고 `location.replace`·`no-cors`가 없다 · ready 참 판에는 `no-cors`와 `location.replace`가 있다 · 두 판 모두 넘겨준 `startedAt` 숫자가 들어간다 · 기존 주소 거절 시험은 그대로 통과. 소스에서 `ensureDashboard(` 뒤에 `ready: true`가 나오는지(순서) 확인하는 시험 1개.
확인 명령: `node --test scripts/tests/open-dashboard.test.mjs scripts/tests/windows-hide.test.mjs` → `# fail 0`, 그다음 `npm test` → `# fail 0`.
하지 않는 것: 서버 코드·`ensureDashboard`·`safePull`·`stopServerIfStale`·`openingPageCommand` 손대기, 새 파일 만들기, 실제 아이콘 누르기(메인이 함).

## ④ 멈추고 위 모델에 넘길 조건
- `setupStudioChrome`의 반환 모양을 바꿔야만 할 때.
- 스튜디오 수집 3개의 로그인 판정·잠금·닫기 순서를 바꿔야만 할 때.
- 네이버 함수에서 받은 답 처리·보안문자 멈춤을 건드려야만 할 때.
- "바꿀 파일" 밖 파일을 고쳐야만 시험이 통과할 때. 고치지 말고 파일:줄을 적고 멈춥니다.
- `windows-hide.test.mjs`가 새 호출을 잡는데 `windowsHide: true`로 풀리지 않을 때.
- 같은 시험이 두 번 고쳐도 실패할 때.

## ⑤ 커밋 서명
- 일꾼은 커밋하지 않습니다. 메인이 실화면 확인과 검사 뒤 커밋합니다.
- 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-15-no-focus-steal-2.md` 줄을 넣습니다.
- 서명은 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`와 `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`입니다.

## ⑥ 상대 AI 기능 사실 확인
- 구현은 두 통 규칙이 클로드로 골랐습니다(`split-20261215-114642-3b0c`, 시간당 남는 몫 클로드 0.6%·제미나이 0.5%). 그래서 sonnet-worker가 높음으로 합니다.
- 검사는 위험 코드(예약 작업·새벽 루프·공개 뒤 마무리·대시보드 실행기)라, 구현과 다른 회사인 제미나이 Neon이 `review-run`으로 합니다.
- CDP `Target.createTarget`의 `windowState`·`background`는 이 PC 크롬 158에서 실측했습니다(① 실측 B·C). 집 PC 크롬도 자동 업데이트라 같은 판으로 봅니다. 다르면 `openBackgroundPage`가 재시도와 `newPage`로 돌아갑니다.
- Node 22.20의 전역 `WebSocket`은 이미 `closeStudioChrome`이 씁니다.

## 지도에서 뽑은 것 (자동)
### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs, scripts/tests/data-consumption-map.test.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs, scripts/workflow-map-outputs.mjs, scripts/youtube-analytics-server.mjs … 외 32개
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json, knowledge/wiki-maintenance-state.json, knowledge/data-consumption-map.md, knowledge/workflow-map/discussions.json, data/ai-split/, data/youtube/briefing-collect.json · 씀 knowledge/workflow-map/README.md, data/ai-split/, data/youtube/briefing-collect.json
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 … 외 9개
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정, ⑧ 비밀·참고자료·큰 파일·위험 명령 차단

### Y1 매일 수집 (새벽 자동 + 아침 조사탭 수동)
- 방식: 두 갈래: ⚙️ 새벽 1시 자동 실행(작업 예약 IHM-Daily-Growth-Loop) + 🙋 아침 브리핑 때 대표님이 스튜디오 조사탭 6단계 릴레이(AI가 요청문을 불러 주고 결과 파일을 쌓음, 하루 1회) + 🤖 브리핑 때 AI가 네이버 자동완성(로그아웃 크롬, 14일 캐시)
- 승인: 새벽 갈래는 자동(실패 시 아침 브리핑 경고) · 조사탭 갈래는 대표님 손작업(브리핑 지침 1순위 "조사탭 데이터 보충") · 네이버는 보안문자 뜨면 즉시 멈춤
- 규칙·참고: knowledge/data-consumption-map.md, knowledge/youtube-operations.md, knowledge/playbooks/briefing/00-autonomous-briefing.md, knowledge/playbooks/design-drawer-policy.md
- 스크립트: scripts/daily-loop.mjs, scripts/hub-pending.mjs, scripts/hub-drip.mjs, scripts/hub-merge.mjs, scripts/loop-data-sync.mjs, scripts/growth-check.mjs, scripts/design-drawer.mjs … 외 18개
- 데이터: 읽음 data/youtube/studio-metrics.json, data/youtube/baselines.json, data/youtube/audience-countries.json, data/youtube/success-patterns.json, data/youtube/catalog.json, data/keywords/pillar1-keywords.json, data/youtube/competitor-hub-v2/ledger.json … 외 6개 · 씀 data/youtube/analytics-latest.json, data/youtube/studio-metrics.json, data/youtube/studio-first7d.json, data/youtube/studio-ab-tests.json, data/youtube/video-lifetime.json, data/youtube/retention, data/youtube/audience-countries.json … 외 9개
- 검사: 두 갈래 수집(새벽 자동 루프 + 아침 조사탭 6단계 릴레이 + 네이버 자동완성) / 기둥 1·2 신선도 유지 및 2축 성과 되먹임(outcome-feedback) / 지식서랍(📚 대시보드 탭·npm run drawer) 4종 입력·원리 분석·강의·노하우 2층 전체 인사이트(채택 시 자동 투입)·지정 구간 정확 캡처·임시 영상 자동 삭제·공용 상대 경로 안전선·사용 카드 자동 삭제 잠금·이미지/프레임/원본링크 미리보기·카드 선택(최대 3건) 우선 분석 요청
- 지키는 것: 없음
