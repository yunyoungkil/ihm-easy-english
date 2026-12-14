# 길 안내 한 장 · 창이 앞을 가리지 않게: 자동화 크롬은 브리핑에서 안 띄우고·내린 채 띄우고·다 쓰면 닫기 + 검은 창 번쩍임 일괄 숨김

- 논의: -
- 단계: S_REVIEW
- 만든 때: 2026-12-14
- 도장: 2026-12-14-no-focus-steal.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 대표님 12/12·12/14 결정(메모 `bug-20261212-4`, 12/14 19:20 "진행"): 문제는 '조종'이 아니라 자동화 창이 보던 창(유튜브 등) 앞을 가리고 포커스를 가져가는 것. 방향 — 필요 없을 땐 아예 안 띄움 / 띄울 땐 내린 채·보던 창 그대로 / 우리가 띄운 것은 다 쓰면 닫기 / 검은 창 번쩍임은 숨김 실행으로 일괄 정리.
- 창 없는(headless) 크롬은 쓰지 않는다(계정 보호, 12/12 대표님). 창은 있되 내려가 있을 뿐이어야 한다.
- 12/14 21:50 메인 실측: PowerShell `Start-Process -FilePath <chrome> -ArgumentList … -WindowStyle Minimized`로 띄운 크롬(임시 프로필·포트 9333)은 대표님이 보던 유튜브 크롬의 포커스를 뺏지 않았고(전후 앞 창 같음), 새 창은 내려간 상태(IsIconic true), 연결 통로 정상.
- 내려간 창에서 자동화가 멈추지 않게 띄울 때 `--disable-backgrounding-occluded-windows`·`--disable-renderer-backgrounding`·`--disable-background-timer-throttling`를 함께 넣는다.
- 창이 보여야 하는 화면 프로그램(크롬·탐색기·기본 브라우저 열기 등)을 직접 띄우는 줄에는 `windowsHide`를 넣지 않고 그 줄 끝에 `// window-visible: 이유`를 단다(windowsHide는 화면 프로그램의 창 자체를 숨길 수 있음).
- 대표님이 평소 쓰는 크롬(기본 프로필)은 건드리지 않는다. 닫기는 이번 실행이 직접 띄운 자동화 크롬(스튜디오 9223)만.
- 새 숫자 상수에는 `// allow-literal: 이유`. 로그 글은 쉬운 한국어.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: 이 길 안내, `scripts/setup-automation-chrome.mjs`(전체 149줄), `scripts/setup-studio-chrome.mjs`(전체 107줄), `scripts/session-briefing-hook.mjs`(178~186줄 `setupAutomationChrome()` 부르는 곳), `scripts/studio-export.mjs`(268~310줄), `scripts/studio-first7d.mjs`(185~230줄), `scripts/studio-ab-tests.mjs`(265~305줄), `scripts/tests/setup-automation-chrome.test.mjs`, `scripts/tests/setup-studio-chrome.test.mjs`, `package.json`의 `"test"` 줄.

**바꿀 파일**
1. `scripts/setup-automation-chrome.mjs`
   - 로그인 확인(프로필 `Default/Preferences` 읽기)을 크롬이 떠 있지 않아도 한다. 지금은 떠 있을 때만 봐서, 안 띄우면 늘 "로그인 필요"로 잘못 뜬다. `isRunning`과 상관없이 Preferences로 `isLoggedIn`을 정한다.
   - 내보내기 `launchMinimized({chromePath, args, spawnImpl = spawn})`: Windows에서 `powershell -NoProfile -Command "Start-Process -FilePath '<chrome>' -ArgumentList '<인자1>','<인자2>',… -WindowStyle Minimized"`를 `spawnImpl`로 `{detached: true, stdio: 'ignore', windowsHide: true}`로 부른다(인자마다 작은따옴표로 감싸고 안의 `'`는 `''`로). 경로·프로필에 띄어쓰기가 있어도 한 인자로 넘어가야 한다(`--user-data-dir=C:\Users\…\AutomationProfile` 꼴은 인자 하나).
   - 띄울 때(`launchIfDown` true) `launchMinimized`를 쓰고 인자에 ①의 세 플래그를 더한다. 인자 `launchImpl = launchMinimized`를 받아 시험에서 가짜를 넣을 수 있게.
   - 바탕화면 아이콘용 `execSync('powershell …')` 두 곳에 `windowsHide: true`.
2. `scripts/session-briefing-hook.mjs`: `setupAutomationChrome()` → `setupAutomationChrome({launchIfDown: false})`(로그인 확인만, 창은 그림·음성 작업 때만 그 도구들이 띄움).
3. `scripts/setup-studio-chrome.mjs`
   - 띄울 때 `launchMinimized`(setup-automation-chrome에서 가져옴) + ①의 세 플래그. 인자 `launchImpl`로 바꿔 넣을 수 있게.
   - 반환 값에 `launchedNow`(이번 호출이 띄웠으면 true, 이미 떠 있었으면 false)를 더한다.
   - 내보내기 `closeStudioChrome({port = STUDIO_PORT, fetchFn = fetch, WebSocketImpl = globalThis.WebSocket})`: `http://127.0.0.1:<port>/json/version`의 `webSocketDebuggerUrl`로 연결해 `{"id":1,"method":"Browser.close"}`를 보내고 닫힌다. 실패는 던지지 않고 `{closed: false, error}`.
   - `execSync('powershell …')` 두 곳에 `windowsHide: true`.
4. `scripts/studio-export.mjs`·`scripts/studio-first7d.mjs`·`scripts/studio-ab-tests.mjs`: 각 수집 함수의 끝(`finally`, `browser.close()` 뒤)에서 `chrome.launchedNow`가 true일 때만 `closeStudioChrome()`을 부른다(실패는 무시). `launchedNow`가 아니면 지금처럼 크롬을 그대로 둔다.
5. 검은 창 번쩍임 일괄 숨김 — 다음 파일의 `node:child_process` 호출(`spawn`·`spawnSync`·`exec`·`execSync`·`execFile`·`execFileSync`)마다 옵션에 `windowsHide: true`를 넣는다(옵션 객체가 없으면 더한다. 옵션을 변수로 넘기면 그 변수를 만드는 곳에 넣고 호출 줄 끝에 `// windows-hide: <변수>에 있음`). 화면 프로그램을 직접 띄우는 줄은 ①대로 `// window-visible: 이유`. 동작은 바꾸지 않는다(창 숨김만): `scripts/blog/blogger-post-settings.mjs`�`scripts/briefing.mjs`�`scripts/build-upload-package-page.mjs`�`scripts/check-sameness.mjs`�`scripts/check-voice-budget.mjs`�`scripts/commit-guard.mjs`�`scripts/daily-loop.mjs`�`scripts/ensure-git-hooks.mjs`�`scripts/generate-aistudio-image.mjs`�`scripts/generate-aistudio-music.mjs`�`scripts/generate-aistudio-speech.mjs`�`scripts/generate-aistudio-video.mjs`�`scripts/generate-flow-video.mjs`�`scripts/generate-web-gemini-image.mjs`�`scripts/generate-web-gemini-video.mjs`�`scripts/growth-check.mjs`�`scripts/hub-merge.mjs`�`scripts/media-craft-tools.mjs`�`scripts/post-publish-pipeline.mjs`�`scripts/production-gate.mjs`�`scripts/repair-records.mjs`�`scripts/report-check.mjs`�`scripts/review-run.mjs`�`scripts/route-slip.mjs`�`scripts/score-gemini-test.mjs`�`scripts/session-briefing-core.mjs`�`scripts/watermark-crop.mjs`�`scripts/workflow-map.mjs`
6. 새 시험 `scripts/tests/windows-hide.test.mjs`: `scripts/` 아래 `.mjs`(`scripts/tests/` 빼고)를 모두 읽어 `node:child_process`에서 가져온 이름(`as` 별칭 포함)의 호출을 찾고(앞 글자가 `.`이나 낱말 글자면 다른 함수라 뺌), 괄호 짝을 맞춰 인자 글을 뽑아 `windowsHide`가 있거나 호출 줄·바로 윗줄에 `window-visible:`·`windows-hide:` 표시가 있으면 통과. 걸린 곳을 `파일:줄` 목록으로 보여 주고 0곳이어야 통과. 찾는 함수에 대한 작은 단위 시험(가짜 글 3~4개: 통과·걸림·별칭·`re.exec(` 무시)도 넣는다. `package.json` `"test"` 줄 끝에 이 파일을 더한다.
7. 기존 시험 `scripts/tests/setup-automation-chrome.test.mjs`·`scripts/tests/setup-studio-chrome.test.mjs`에 새 시험: 크롬이 안 떠 있고 `launchIfDown: false`면 띄우지 않고(가짜 `launchImpl` 안 불림) Preferences에 계정 흔적이 있으면 `isLoggedIn: true` / 띄울 때 `launchImpl`에 세 플래그가 들어감 / `launchMinimized`가 만드는 PowerShell 글이 띄어쓰기·작은따옴표 인자를 한 인자로 감쌈·`-WindowStyle Minimized` 포함 / 스튜디오 `launchedNow` 참·거짓 / `closeStudioChrome`이 가짜 WebSocket에 `Browser.close`를 보냄·실패면 `closed: false`. 기존 시험 기대값은 바꾸지 않는다.

**건드리면 안 되는 파일**: `scripts/studio-upload.mjs`·`scripts/post-publish-pipeline.mjs`의 크롬 띄우기·닫기 동작(업로드는 사람 관문, 숨김 표시 넣기만 허용), `scripts/youtube-analytics-server.mjs`, `CLAUDE.md`·`AGENTS.md`·`.agents/`·`knowledge/`(문서는 메인), 예약 작업 등록(`IHM-Blog-Tech-Writer` 등 — 이번 범위 밖), 대표님 기본 크롬 프로필.

## ③ 끝단 시험과 통과 기준
1. `node --test scripts/tests/windows-hide.test.mjs` 통과(걸린 곳 0).
2. `node --test scripts/tests/setup-automation-chrome.test.mjs scripts/tests/setup-studio-chrome.test.mjs` 통과.
3. `npm test` 실패 0.
4. 메인 끝단 확인: (가) 스튜디오 자동화 크롬이 꺼진 상태에서 `node scripts/studio-export.mjs`(읽기 전용) → 내린 채 뜸·보던 창 그대로·수집 성공·끝나면 그 크롬이 닫힘 (나) 12/15 첫 대화 시작 때 제미나이 자동화 크롬이 안 뜸(메모로 남김).

## ④ 멈추고 위 모델에 넘길 조건
- 시험 6이 ⑤ 목록 밖 파일에서 걸린 곳을 찾을 때 — 고치지 말고 `파일:줄` 목록만 보고한다.
- 어떤 호출이 화면 프로그램인지 아닌지 판단이 안 설 때(그 줄만 보고).
- 숨김을 넣으니 기존 시험이 깨질 때(그 시험 이름만 보고).
- `launchMinimized` 인자 감싸기를 설명대로 하면 크롬이 인자를 못 읽는 꼴이 보일 때.
- 이 길 안내에 없는 파일을 바꿔야 할 때.

## ⑤ 커밋 서명
- 구현 쪽은 커밋하지 않는다. 메인이 대조·시험·끝단 확인·다른 회사 검사(훅·스튜디오 계정 크롬이라 위험 코드) 뒤 커밋: `길 안내: knowledge/handoff/route-slips/2026-12-14-no-focus-steal.md` 줄, `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`와 실제 구현 모델 서명.

## ⑥ 상대 AI 기능 사실 확인
- Node `child_process`의 `windowsHide`(기본 false): Windows에서 자식 프로세스의 콘솔 창을 숨긴다. 부모가 창 없이 돌 때(서버·예약 작업·뒤에서 도는 브리핑) 자식 콘솔 프로그램(git·powershell·cmd)이 새 검은 창을 띄우는 것을 막는다. 화면 프로그램에 주면 창이 숨을 수 있어 예외 표시가 필요하다.
- Node 24에는 전역 `WebSocket`이 있다(이 PC 24.7.0). 크롬 연결 통로의 `/json/version`이 `webSocketDebuggerUrl`을 주고, 그 주소로 `Browser.close`를 보내면 그 크롬이 닫힌다.
- 크롬의 `--start-minimized` 플래그는 믿지 않는다(메모: 무시한다는 보고). 12/14 실측은 PowerShell `-WindowStyle Minimized` 쪽만 확인했다.

## 지도에서 뽑은 것 (자동)
### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs, scripts/tests/data-consumption-map.test.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs, scripts/workflow-map-outputs.mjs, scripts/youtube-analytics-server.mjs, scripts/open-dashboard.mjs, scripts/work-memo.mjs, scripts/site-codes.mjs, scripts/owner-comment-watch.mjs, scripts/owner-write-push.mjs, scripts/session-briefing-hook.mjs, scripts/session-briefing-core.mjs, scripts/briefing.mjs, scripts/briefing-sync.mjs, scripts/handoff-auto.mjs, scripts/safe-pull.mjs, scripts/git-lock.mjs, scripts/pc-sync.mjs, scripts/pc-setup.mjs, scripts/ensure-pip-tool.mjs, scripts/loop-report.mjs, scripts/growth-rules.mjs, scripts/repair-records.mjs, scripts/stage-history.mjs, scripts/model-stamp.mjs, scripts/route-slip.mjs, scripts/review-run.mjs, scripts/impl-run.mjs, scripts/research-run.mjs, scripts/ai-split.mjs, scripts/agy-terms-watch.mjs, scripts/model-gate.mjs, scripts/report-check.mjs, scripts/agy-compact-watch.mjs, scripts/ai-pair-ledger.mjs, scripts/work-note.mjs, scripts/agent-concurrency-guard.mjs
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json, knowledge/wiki-maintenance-state.json, knowledge/data-consumption-map.md, knowledge/workflow-map/discussions.json, data/ai-split/, data/youtube/briefing-collect.json · 씀 knowledge/workflow-map/README.md, data/ai-split/, data/youtube/briefing-collect.json
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 / 클로드·제미나이 4대 감시 훅·시작 브리핑 7기능 동일성 및 제미나이 커밋 1회 검수 알림(ai-parity.test.mjs) / 메모·아이디어 마감↔논의 과정·지도 5대 판 유기적 자동 연동 및 저장 전 일치 잠금(work-memo.mjs · commit-guard.mjs) / 실전 확인 3갈래(real·pending·unit-is-real) 강제 및 서버·훅·루프·실행기 단위시험 단독 완료 차단(checkDecisionVerify) / 새 논의 초기 대화 맥락 코멘트 누락 차단(commit-guard.mjs) / 두 통 나누기 규칙(5시간 80%·주간 예비 25%·검사는 구현 반대 회사·모르면 기본 순서) 시험(ai-split.test.mjs) / 제미나이 검사 띄우기: 명령 막기·결과 파일 쓰기 때 검사 도장·첫 줄로 마감·밖 파일 되돌리기 시험(review-run.test.mjs·model-gate.test.mjs) / 제미나이 구현 일꾼: 바꿀 파일만 쓰기·파일 쓰기 때 구현 도장·시험은 띄우는 쪽·고쳐 쓰기 1번 시험(impl-run.test.mjs·model-gate.test.mjs) / 14일 주기 위키 정리 도래 확인 / 제미나이 명령줄 띄우기 허용 문장(공식 FAQ) 매일 확인·사라지면 띄우기 멈춤(agy-terms-watch.test.mjs)
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정, ⑧ 비밀·참고자료·큰 파일·위험 명령 차단
