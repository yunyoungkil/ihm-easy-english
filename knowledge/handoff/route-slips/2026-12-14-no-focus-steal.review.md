지적: 3건 (설계 탓 2 · 구현 탓 1)

# 검사 결과 · 2026-12-14-no-focus-steal

- 대상 길 안내: `knowledge/handoff/route-slips/2026-12-14-no-focus-steal.md`
- 대상 커밋: `bf66b5a0` (이 길 안내 범위에 해당하는 파일만 검사. 같은 커밋에 섞인 `research-run` 등 다른 길 안내 변경분은 범위 밖)
- 검사 방식: 제미나이 Gemini 4 Neon (XHigh) 새 대화 · 명령 없이 검사(코드는 직접 읽고 ③ 시험 출력은 `2026-12-14-no-focus-steal.review-input.md`에서 그대로 옮김)

---

## 지적 목록

### 1. [구현 탓] `closeStudioChrome()`이 크롬 종료 완료를 기다리지 않고 응답 즉시 성공을 돌려줘, 매일 루프 연속 수집 단계에서 경합 오류 발생 가능

- **근거 위치**:
  - `scripts/setup-studio-chrome.mjs:31-50` (`closeStudioChrome`)
  - `scripts/daily-loop.mjs:220-235` (`studioExport` → `studioFirst7d` → `studioAbTests` 연속 호출)
  - `scripts/tests/setup-studio-chrome.test.mjs:73-78`
- **실제 오류·데이터 끊김 경로**:
  - `scripts/setup-studio-chrome.mjs:42`는 `ws.onmessage = () => { clearTimeout(timer); resolve(); };`로 `Browser.close` 명령의 JSON-RPC 접수 응답(`{"id":1,"result":{}}`)만 받으면 곧바로 `{closed: true}`를 돌려준다. 웹소켓 닫힘(`ws.onclose`)이나 포트 9223(`/json/version`) 응답 중단·프로세스 종료를 기다리지 않으며, 소켓 `ws.close()`도 호출하지 않는다(34줄 `res.ok` 확인과 CDP 응답의 `error` 검사도 빠져 있다).
  - 크롬 CDP의 `Browser.close`는 접수 응답을 먼저 보낸 뒤 비동기로 창·디버깅 포트·프로필 잠금(`StudioAutomationProfile`)을 정리한다. 그런데 `scripts/daily-loop.mjs:220-235`는 `collectStudioMetrics`(`studio-export.mjs`) → `collectStudioFirst7d`(`studio-first7d.mjs`) → `collectAbTests`(`studio-ab-tests.mjs`)를 간격 없이 연달아 부른다.
  - 앞 단계가 `closeStudioChrome()`을 끝낸 직후 다음 단계의 `setupStudioChrome({launchIfDown: true})`가 실행되면 두 가지 고장이 난다.
    1. 포트 9223이 닫히기 직전이면 `alive()`가 `true`(`launchedNow: false`)로 판단한 뒤, 3초+3초 로그인 확인(`setup-studio-chrome.mjs:138-142`) 도중 크롬이 종료되어 `/json/list`가 실패 → `login: 'unknown'`으로 예외가 나 `studioFirst7d` 또는 `studioAbTests` 수집이 끊긴다.
    2. 포트는 막 닫혔지만 윈도우 프로필 잠금이 아직 안 풀렸으면 새로 띄운 크롬이 종료 중인 기존 프로세스에 인자를 넘기고 바로 종료해 5초 대기(`124-127줄`) 뒤 `isRunning: false`·`login: 'unknown'`으로 실패한다.
- **분류 이유 (구현 탓)**: 길 안내 ②.3이 "`Browser.close`를 보내고 닫힌다"고 정했는데, 구현과 가짜 WebSocket 시험(`setup-studio-chrome.test.mjs:75`)이 명령 접수 응답(`onmessage`)을 크롬 종료 완료로 간주했다.
- **고칠 방향**: `ws.onmessage`에서는 CDP `error` 여부만 확인하고 `resolve()`하지 말며, `ws.onclose`를 기다린 뒤 `http://127.0.0.1:${port}/json/version`이 실제로 응답하지 않을 때까지 짧게(예: 200ms 간격, 최대 5초) 확인하고 나서 `{closed: true}`를 반환한다. `res.ok` 검사도 추가한다.

---

### 2. [설계 탓] 검은 창 숨김 대상 목록(②.5)과 자동 검사(`windows-hide.test.mjs`)가 `promisify`·기본 인자 별칭 호출을 놓쳐, 검사는 "걸린 곳 0"으로 통과하면서도 브리핑·매일 루프 핵심 경로에 숨기지 않은 콘솔 호출 8곳이 남음

- **근거 위치**:
  - `knowledge/handoff/route-slips/2026-12-14-no-focus-steal.md:33-34` (②.5 대상 목록·②.6 검사 명세)
  - `scripts/tests/windows-hide.test.mjs:18-37, 162-190`
- **실제 오류 경로 (거짓 통과 + 검은 창 번쩍임 잔존)**:
  - 길 안내 ②.6이 "`node:child_process`에서 가져온 이름(`as` 별칭 포함)의 호출을 찾고"로만 범위를 잡았고, `scripts/tests/windows-hide.test.mjs`도 `promisify(execFile)`로 감싼 이름이나 함수 기본 인자 별칭(`runner = spawnSync`)은 추적하지 않는다. (덧붙여 183줄 `/windowsHide/.test(args)`는 `windowsHide: false`나 주석 문구도 통과시킨다.)
  - 그 결과 시험이 "걸린 곳 0"으로 통과하지만, 이번 작업이 고치려던 원래 버그(`bug-20261212-4`: 브리핑·뒤쪽 작업의 검은 창 번쩍임) 경로를 포함해 실제 콘솔 창이 뜰 수 있는 호출 8곳이 그대로 남아 있다.
    1. `scripts/safe-pull.mjs:92` (`const execFileAsync = promisify(execFile)` — 31줄): `execFileAsync('git', args, {cwd, maxBuffer, timeout})` — `windowsHide: true` 없음. **매 시작 브리핑(`session-briefing-hook.mjs` → `session-briefing-core.mjs` → `safePull`), `open-dashboard.mjs`, `daily-loop.mjs`에서 실행됨**(같은 파일 50줄 `redrawWorkflowMap`에는 있음).
    2. `scripts/studio-auto-ingest.mjs:17`, `:25` (`const execFileAsync = promisify(execFile)` — 7줄): `execFileAsync('powershell', ...)`와 `execFileAsync('tar', ...)` — 둘 다 `windowsHide: true` 없음. **브리핑 뒤쪽 스튜디오 수집(`briefing-sync.mjs` → `studio-export.mjs:295`)·`daily-loop.mjs`(`studio-export.mjs`, `studio-first7d.mjs:206`)·대시보드 스튜디오 감시에서 zip을 풀 때마다 PowerShell 검은 창이 뜸.**
    3. `scripts/loop-data-sync.mjs:52` (`const execFileAsync = promisify(execFile)` — 17줄): `execFileAsync('git', args, ...)` — `windowsHide: true` 없음 (`daily-loop.mjs`·블로그 자동 발행).
    4. `scripts/pillar2-competitor-hub.mjs:566` (`const execFileAsync = promisify(execFile)` — 16줄): `execFileAsync('python', ...)` — `windowsHide: true` 없음 (같은 파일 618·632·646줄에는 있음. `daily-loop.mjs`뿐 아니라 **낮 시간 대시보드 서버의 주기적 경쟁 분석 `hub-drip`에서도 실행되어 작업 중 파이썬 검은 창이 뜰 수 있음**).
    5. `scripts/blog/check-post.mjs:201` (`const execFileAsync = promisify(execFile)` — 16줄): `execFileAsync('python', ...)` — `windowsHide: true` 없음 (새벽 블로그 자동 발행).
    6. `scripts/run-carve.mjs:131` (`runner = spawnSync` — 97줄): `runner(process.execPath, args, { cwd, encoding: 'utf8' })` — `windowsHide: true` 없음.
    7. `scripts/generate-aistudio-music.mjs:110` (`runner = spawnSync` — 106줄): `runner('ffmpeg', ..., { encoding: 'utf8' })` — `windowsHide: true` 없음. (이 파일은 ②.5 대상 목록에 들어 있었으나 122줄 `spawn`만 표시되고 110줄이 빠짐.)
    8. `scripts/generate-aistudio-video.mjs:112` (`runner = spawnSync` — 109줄): `runner('ffmpeg', ..., { encoding: 'utf8' })` — `windowsHide: true` 없음. (이 파일도 ②.5 대상 목록에 들어 있었으나 124줄 `spawn`만 표시되고 112줄이 빠짐.)
- **분류 이유 (설계 탓)**: ②.5 대상 파일 목록을 직접 import 호출 기준으로만 뽑아 브리핑·매일 루프 핵심 파일(`safe-pull.mjs`·`studio-auto-ingest.mjs`·`loop-data-sync.mjs`·`pillar2-competitor-hub.mjs`·`blog/check-post.mjs`·`run-carve.mjs`)이 빠졌고 ④가 목록 밖 파일 수정을 막았으며, ②.6의 검사 명세 자체도 `promisify`·기본 인자 별칭을 다루지 않았다. (②.5에 포함됐던 `generate-aistudio-music.mjs:110`·`generate-aistudio-video.mjs:112`는 검사기 사각지대와 맞물려 구현에서도 누락됨.)
- **고칠 방향**: `windows-hide.test.mjs`가 `promisify(execFile|exec)` 래퍼 이름과 `= spawnSync|execFile|...` 기본 인자·변수 별칭까지 추적하고 `windowsHide:\s*true` 여부를 검사하게 보강한 뒤, 위 8곳(및 추가 적발되는 숨김 대상 호출)에 `windowsHide: true`를 넣는다.

---

### 3. [설계 탓] 스튜디오 수집 3개 파일에서 `setupStudioChrome`과 `acquireLock()`이 `try/finally` 밖에 있어, 새로 띄운 크롬이 앞단 오류·잠금 충돌 시 닫히지 않고 남음

- **근거 위치**:
  - `scripts/studio-export.mjs:273-310`
  - `scripts/studio-first7d.mjs:188-233`
  - `scripts/studio-ab-tests.mjs:269-306`
  - `knowledge/handoff/route-slips/2026-12-14-no-focus-steal.md:32` (②.4)
- **실제 오류 경로**:
  - 세 수집 함수 모두 `const chrome = await setupStudioChrome({launchIfDown: true});` → `if (!chrome.supported || chrome.login !== 'logged-in') throw ...` → `const release = acquireLock();`가 `try { ... } finally { if (chrome.launchedNow) await closeStudioChrome().catch(() => {}); release(); }` 바깥에 있다.
  - 스튜디오 크롬을 새로 띄운(`chrome.launchedNow === true`) 직후 첫 로딩이 지연되어 3초·6초 표본이 엇갈리면(`setup-studio-chrome.mjs:138-142`) `chrome.login === 'unknown'`으로 `try` 진입 전 예외가 던져지고, `closeStudioChrome()`이 한 번도 실행되지 않아 이번에 띄운 크롬이 닫히지 않고 남는다.
  - 다른 스튜디오 작업이 이미 실행 중이어서 `acquireLock()`이 예외를 던질 때도 마찬가지로 `launchedNow === true`인 크롬이 닫히지 않는다(또한 잠금을 잡기 전에 크롬을 띄우고 로그인을 검사하므로 동시 실행 시 크롬 수명 관리가 잠금 밖에서 엇갈린다).
- **분류 이유 (설계 탓)**: 길 안내 ②.4가 기존 코드의 `setupStudioChrome`·`acquireLock` 위치(`try/finally` 밖)를 고려하지 않고 "각 수집 함수의 끝(`finally`, `browser.close()` 뒤)에서 `chrome.launchedNow`가 true일 때만 `closeStudioChrome()`을 부른다"고만 지정해, 앞단 실패 경로가 정리되지 않았다.
- **고칠 방향**: 세 함수에서 `acquireLock()`을 먼저 잡거나, 최소한 `setupStudioChrome` 직후부터 `try/finally`로 감싸 `chrome.launchedNow === true`일 때(`login-needed`로 사용자가 직접 로그인해야 하는 경우를 열려 둘지 여부는 정책에 맞춰 결정) 앞단 실패·잠금 실패에서도 `closeStudioChrome()`이 반드시 실행되게 한다.

---

## 이상 없는 것으로 확인한 부분

- **브리핑 크롬 미실행 및 오프라인 로그인 확인**: `scripts/session-briefing-hook.mjs:182`가 `setupAutomationChrome({launchIfDown: false})`를 부르고, `scripts/setup-automation-chrome.mjs:156-170`이 `isRunning`과 무관하게 `Default/Preferences`로 `isLoggedIn`을 판정한다.
- **창 없는(headless) 크롬 미사용 안전선**: `scripts/setup-automation-chrome.mjs`·`scripts/setup-studio-chrome.mjs` 모두 `--headless`를 쓰지 않고 PowerShell `Start-Process -WindowStyle Minimized` + 내려간 창용 3개 플래그(`MINIMIZED_LAUNCH_FLAGS`)를 사용한다.
- **건드리면 안 되는 파일 준수**: `scripts/studio-upload.mjs`, `scripts/youtube-analytics-server.mjs`는 건드리지 않았고, `scripts/post-publish-pipeline.mjs`는 git `execFileSync`에 `windowsHide: true` 1줄만 추가했다.
- **②.5 변경 파일의 표시·옵션 추가**: ②.5에 적힌 28개 파일의 직접 호출과 화면 프로그램 8곳(`// window-visible:`) 추가는 인자 위치나 기존 동작을 깨뜨리지 않는다(단, 지적 2의 `generate-aistudio-music.mjs:110`·`generate-aistudio-video.mjs:112` 제외).

---

## ③ 시험 출력 (`2026-12-14-no-focus-steal.review-input.md` 그대로)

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

---

## 확인하지 못한 것

- 실제 윈도우 환경에서 스튜디오 크롬을 꺼 둔 상태로 `node scripts/studio-export.mjs`를 돌려 ① 내려간 채 뜨는지 ② 보던 창 포커스가 유지되는지 ③ 수집 뒤 `closeStudioChrome()`으로 실제로 닫히는지(길 안내 ③.4 (가)), 그리고 다음 날 첫 대화 시작 때 제미나이 자동화 크롬이 안 뜨는지(③.4 (나))는 명령 도구가 막힌 검사 대화에서 직접 실행하지 못했습니다. 메인의 ③.4 끝단 확인이 필요합니다.

## 메인 판정 (클로드 Opus, 12/14 22:55)
- 지적 1 **채택**: `closeStudioChrome`이 `onmessage`(접수 응답)에서 끝냄을 `scripts/setup-studio-chrome.mjs:42`에서 확인. 새벽 루프는 스튜디오 수집 3개를 연달아 부르므로 닫히는 중인 크롬과 부딪힐 수 있음.
- 지적 2 **채택**: `promisify(execFile)` 감싼 이름·기본 인자 별칭(`runner = spawnSync`)을 검사가 못 봄을 확인(예: `scripts/design-drawer.mjs:30`도 같은 꼴). 브리핑마다 도는 `safe-pull`·스튜디오 압축 풀기가 빠진 것이 원래 버그의 핵심 경로라 꼭 고침.
- 지적 3 **채택**: 세 수집 함수 모두 `setupStudioChrome`·로그인 검사·`acquireLock()`이 `try/finally` 밖임을 `scripts/studio-export.mjs:268-276`에서 확인.
- 고침: 새 길 안내 `2026-12-14-no-focus-steal-fix.md`(구현 → 두 통 규칙대로).
