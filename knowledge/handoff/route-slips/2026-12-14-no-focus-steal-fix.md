# 길 안내 한 장 · 창 가림 수리 검사 지적 3건: 크롬이 실제로 닫힐 때까지 기다리기 · 감싼 호출까지 숨김 검사 · 앞단 실패에도 띄운 크롬 닫기

- 논의: -
- 단계: S_REVIEW
- 만든 때: 2026-12-14
- 도장: 2026-12-14-no-focus-steal-fix.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 대상: 앞 길 안내 `2026-12-14-no-focus-steal.md`의 제미나이 검사 지적 3건(`2026-12-14-no-focus-steal.review.md`, 메인 판정 3건 모두 채택). 원래 버그는 메모 bug-20261212-4(브리핑·뒤쪽 일 때 검은 창·크롬 창이 보던 창 앞을 가림).
- 창 없는(headless) 크롬은 쓰지 않는다(구글 계정 보호 안전선). 크롬은 지금처럼 내린 채 띄운다.
- 실패해도 수집 결과를 버리지 않는다: `closeStudioChrome`은 지금처럼 던지지 않고 `{closed:false, error}`를 돌려준다.
- 대표님이 쓰는 크롬(보통 프로필)과 이미 떠 있던 자동화 크롬은 닫지 않는다. 이번 실행이 띄운 것(`launchedNow`)만 닫는다.
- 시험 기준을 낮추거나 걸린 곳을 표시 줄로 덮지 않는다. `// window-visible:` 표시는 진짜 화면 프로그램(크롬·탐색기)에만 쓴다.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: `knowledge/handoff/route-slips/2026-12-14-no-focus-steal.review.md`(지적 1~3 근거 줄), `scripts/daily-loop.mjs:215-240`(스튜디오 3개 연달아 부름).

**②.1 지적 1 — 크롬이 실제로 닫힐 때까지 기다리기** (`scripts/setup-studio-chrome.mjs` `closeStudioChrome`, 지금 31-50줄)
- `/json/version` 응답이 `res.ok`가 아니면 `{closed:false, error:'연결 정보 응답 <상태>'}`.
- `ws.onmessage`에서는 응답 글을 읽어 `error`가 있으면 그 메시지로 실패, 없으면 끝내지 않는다(접수 응답일 뿐).
- `ws.onclose`를 받아야 다음으로 간다(5초 시간 초과 그대로, 초과면 `ws.close()` 하고 실패).
- 그다음 `http://127.0.0.1:<port>/json/version`이 응답하지 않을 때까지 200ms 간격으로 최대 5초 확인한다. 응답이 멈추면 `{closed:true}`, 5초 뒤에도 응답하면 `{closed:false, error:'포트가 아직 열려 있음'}`.
- 시험에서 기다림을 줄이게 `sleepFn`·`pollMs`·`waitMs` 넣을 자리를 둔다(기본값 200ms·5000ms, `// allow-literal:` 주석 붙이기).

**②.2 지적 3 — 앞단 실패에도 띄운 크롬 닫기** (`scripts/studio-export.mjs` `collectStudioMetrics`, `scripts/studio-first7d.mjs`, `scripts/studio-ab-tests.mjs`의 수집 함수)
- 순서를 바꾼다: `const release = acquireLock();`를 먼저 잡고, 바로 `let chrome = null; try {`를 연다. `chrome = await setupStudioChrome(...)`과 로그인 검사(던지기)는 그 `try` 안으로 옮긴다.
- `finally`는 지금처럼 page → browser → `if (chrome?.launchedNow) await closeStudioChrome().catch(() => {});` → `release()` 순서. 로그인이 필요한 경우도 띄운 것이면 닫는다(오류 글이 바탕화면 아이콘을 안내함).
- 임시 폴더(`work`)는 지금 동작(받은 것 저장 뒤 지우기, first7d는 finally에서 지우기)을 바꾸지 않는다. `work`가 `try` 안에서 만들어지면 지우는 곳에서 비어 있을 수 있으니 확인 후 지운다.
- 잠금을 먼저 잡으므로 다른 스튜디오 일이 돌 때는 크롬을 띄우지 않고 곧바로 실패한다(이것이 바라는 동작).

**②.3 지적 2 — 감싼 호출까지 숨김 검사** (`scripts/tests/windows-hide.test.mjs`)
- `findImportedNames`가 넘겨준 이름에서 별칭을 더 따라간다: ① `const X = promisify(execFile)`처럼 `promisify(<잡은 이름 또는 네임스페이스.함수>)`를 받은 변수 ② `promisify(execFile)(...)`처럼 바로 부르는 것 ③ 함수 인자 기본값·변수에 그대로 넣은 이름(`runner = spawnSync`, `spawnImpl = spawn`, `const run = execFileSync`) — 오른쪽이 잡은 이름 하나뿐이고 뒤가 `,` `)` `;` `}` 줄끝일 때만.
- 통과 조건을 `/windowsHide/`에서 `/windowsHide\s*:\s*true/`로 좁힌다. 옵션을 변수로 넘기는 곳(`{...opts}`·`opts`)은 지금처럼 `// windows-hide: <변수>에 있음` 표시로 둔다(예: `scripts/review-run.mjs:244,246`의 `opts`는 239줄에 `windowsHide: true`가 있음 → 표시 줄 추가).
- 단위 시험을 더한다: promisify 변수·바로 부르기·기본 인자 별칭이 걸리는지, `windowsHide: false`와 주석 속 `windowsHide`가 걸리는지, 있는 것은 통과하는지.
- 맨 아래 전체 검사(걸린 곳 0)는 그대로 둔다.

**②.4 걸린 곳 고치기** — 보강한 검사가 찾는 곳마다 옵션에 `windowsHide: true`를 한 칸 더한다(다른 옵션·인자 순서는 그대로). 검사 지적과 메인 사전 조사로 아는 곳:
- `scripts/safe-pull.mjs:92`, `scripts/studio-auto-ingest.mjs:17,25`, `scripts/loop-data-sync.mjs:52`, `scripts/pillar2-competitor-hub.mjs:566`, `scripts/blog/check-post.mjs:201`, `scripts/run-carve.mjs:131`, `scripts/generate-aistudio-music.mjs:110`, `scripts/generate-aistudio-video.mjs:112`, `scripts/review-run.mjs:244,246`(표시 줄).
- 검사가 이 밖의 파일을 더 찾으면 아래 "바꿀 파일" 목록 안이면 고치고, 목록 밖이면 고치지 말고 멈춘다(④).

**②.5 메인 추가 (구현 뒤 실제 크롬 확인에서 찾음, 메인 직접 8줄)** — `scripts/setup-automation-chrome.mjs` `buildMinimizedLaunchCommand`: 임시 프로필 크롬 실측 1회에서 내린 채 띄운 크롬이 초점을 가져감(`focus kept: false`). `Start-Process -WindowStyle Minimized`는 '활성화하며 내리기'(SW_SHOWMINIMIZED)라, 대표님이 입력 없이 영상만 볼 때(윈도우 초점 잠금이 풀린 때) 뺏길 수 있음. → `(New-Object -ComObject WScript.Shell).Run(<명령 줄>, 7, $false)`(7 = 내린 채·지금 창 활성 유지, SW_SHOWMINNOACTIVE)를 먼저 쓰고, 막히면 `catch`에서 원래 `Start-Process`로. 시험 `scripts/tests/setup-automation-chrome.test.mjs` 2개 고침.

**바꿀 파일 (이것만)**:
scripts/setup-studio-chrome.mjs, scripts/tests/setup-studio-chrome.test.mjs, scripts/studio-export.mjs, scripts/studio-first7d.mjs, scripts/studio-ab-tests.mjs, scripts/tests/studio-export.test.mjs, scripts/tests/studio-first7d.test.mjs, scripts/tests/studio-ab-tests.test.mjs, scripts/tests/windows-hide.test.mjs, scripts/safe-pull.mjs, scripts/studio-auto-ingest.mjs, scripts/loop-data-sync.mjs, scripts/pillar2-competitor-hub.mjs, scripts/blog/check-post.mjs, scripts/run-carve.mjs, scripts/generate-aistudio-music.mjs, scripts/generate-aistudio-video.mjs, scripts/review-run.mjs, scripts/blog/hero-image.mjs, scripts/blog/write-tech-post.mjs, scripts/blog/reader-review.mjs, scripts/impl-run.mjs, scripts/research-run.mjs, scripts/ai-split.mjs, scripts/design-drawer.mjs, scripts/owner-write-push.mjs, scripts/hub-drip.mjs, scripts/setup-automation-chrome.mjs(메인 ②.5), scripts/tests/setup-automation-chrome.test.mjs(메인 ②.5)
- 위 시험 파일들(`scripts/tests/*.test.mjs`)은 가짜 실행 함수가 받은 옵션을 통째로 비교하는 곳이 있으면 기대값에 `windowsHide: true`를 더하는 것만 한다.

**건드리면 안 되는 파일**: `scripts/youtube-analytics-server.mjs`(서버, 153줄 promisify는 부르는 곳이 없음), `scripts/studio-upload.mjs`, `scripts/session-briefing-hook.mjs`, `scripts/daily-loop.mjs`, `package.json`, `knowledge/` 아래 전부, `.env`·`*-oauth-token.json`(읽지도 않는다).

## ③ 끝단 시험과 통과 기준
1. `node --test scripts/tests/windows-hide.test.mjs` → 새 단위 시험 포함 전부 통과, 전체 검사 "걸린 곳 0". 새 단위 시험은 보강 전 코드로 돌리면 실패해야 한다(보고에 그 확인을 한 줄로).
2. `node --test scripts/tests/setup-studio-chrome.test.mjs` → 통과. 새 시험: (가) 접수 응답만 오고 소켓이 안 닫히면 `closed:true`를 돌려주지 않는다 (나) 소켓이 닫힌 뒤 포트가 두 번 더 응답하다 멈추면 `closed:true`, 확인 횟수가 3번 (다) 포트가 계속 응답하면 `closed:false` (라) CDP 응답에 `error`면 `closed:false` (마) `res.ok`가 false면 `closed:false`. 가짜 sleep으로 1초 안에 끝난다.
3. `node --test scripts/tests/studio-export.test.mjs scripts/tests/studio-first7d.test.mjs scripts/tests/studio-ab-tests.test.mjs` → 통과. 수집 함수를 바로 시험하기 어렵다면 세 파일 소스에서 `acquireLock()`이 `setupStudioChrome(`보다 앞에 있고 `setupStudioChrome(`이 `try {` 안에 있는지 글로 확인하는 시험을 한 개 더한다.
4. `npm test` 전체 → `# fail 0`.
5. 실제 크롬 확인은 메인이 한다(일꾼은 크롬을 띄우지 않는다).

## ④ 멈추고 위 모델에 넘길 조건
- 보강한 검사가 "바꿀 파일" 목록 밖 파일을 찾았을 때: 고치지 말고 파일:줄 목록을 보고에 적고 멈춘다.
- 스튜디오 수집 순서를 바꾸다 기존 시험이 동작 차이(저장 순서·임시 폴더 지우기)로 깨질 때: 시험을 고쳐 맞추지 말고 멈춘다.
- `closeStudioChrome`의 반환 모양(`{closed, error}`)을 바꿔야만 될 때.
- 같은 시험이 두 번 고쳐도 실패할 때.

## ⑤ 커밋 서명
- 일꾼은 커밋하지 않는다. 메인이 검사 뒤 커밋한다. 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-14-no-focus-steal-fix.md` 줄, 서명은 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`와 `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## ⑥ 상대 AI 기능 사실 확인
- 구현은 두 통 규칙이 클로드로 골랐다(12/14 21:42 시간당 남는 몫 클로드 8.6%·제미나이 0.6%) → sonnet-worker. 검사는 위험 코드(새벽 루프·훅 경로)라 다른 회사(제미나이 Neon)가 `review-run`으로 한다.
- 크롬 CDP `Browser.close`는 접수 응답 뒤 비동기로 닫힌다(검사 지적 1 근거). Node 24의 전역 WebSocket을 쓴다(지금 코드와 같음).

## 지도에서 뽑은 것 (자동)
### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs, scripts/tests/data-consumption-map.test.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs, scripts/workflow-map-outputs.mjs, scripts/youtube-analytics-server.mjs, scripts/open-dashboard.mjs, scripts/work-memo.mjs, scripts/site-codes.mjs, scripts/owner-comment-watch.mjs, scripts/owner-write-push.mjs, scripts/session-briefing-hook.mjs, scripts/session-briefing-core.mjs, scripts/briefing.mjs, scripts/briefing-sync.mjs, scripts/handoff-auto.mjs, scripts/safe-pull.mjs, scripts/git-lock.mjs, scripts/pc-sync.mjs, scripts/pc-setup.mjs, scripts/ensure-pip-tool.mjs, scripts/loop-report.mjs, scripts/growth-rules.mjs, scripts/repair-records.mjs, scripts/stage-history.mjs, scripts/model-stamp.mjs, scripts/route-slip.mjs, scripts/review-run.mjs, scripts/impl-run.mjs, scripts/research-run.mjs, scripts/ai-split.mjs, scripts/agy-terms-watch.mjs, scripts/model-gate.mjs, scripts/report-check.mjs, scripts/agy-compact-watch.mjs, scripts/ai-pair-ledger.mjs, scripts/work-note.mjs, scripts/agent-concurrency-guard.mjs
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json, knowledge/wiki-maintenance-state.json, knowledge/data-consumption-map.md, knowledge/workflow-map/discussions.json, data/ai-split/, data/youtube/briefing-collect.json · 씀 knowledge/workflow-map/README.md, data/ai-split/, data/youtube/briefing-collect.json
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 / 클로드·제미나이 4대 감시 훅·시작 브리핑 7기능 동일성 및 제미나이 커밋 1회 검수 알림(ai-parity.test.mjs) / 메모·아이디어 마감↔논의 과정·지도 5대 판 유기적 자동 연동 및 저장 전 일치 잠금(work-memo.mjs · commit-guard.mjs) / 실전 확인 3갈래(real·pending·unit-is-real) 강제 및 서버·훅·루프·실행기 단위시험 단독 완료 차단(checkDecisionVerify) / 새 논의 초기 대화 맥락 코멘트 누락 차단(commit-guard.mjs) / 두 통 나누기 규칙(다시 채워지기 전 시간당 남는 몫이 큰 쪽·5시간 80%·주간 예비 25%·검사는 구현 반대 회사·모르면 기본 순서) 시험(ai-split.test.mjs) / 제미나이 검사 띄우기: 명령 막기·결과 파일 쓰기 때 검사 도장·첫 줄로 마감·일꾼 밖 파일은 되돌리지 않고 알림만 시험(review-run.test.mjs·model-gate.test.mjs) / 제미나이 구현 일꾼: 바꿀 파일만 쓰기·파일 쓰기 때 구현 도장·시험은 띄우는 쪽·고쳐 쓰기 1번 시험(impl-run.test.mjs·model-gate.test.mjs) / 14일 주기 위키 정리 도래 확인 / 제미나이 명령줄 띄우기 허용 문장(공식 FAQ) 매일 확인·사라지면 띄우기 멈춤(agy-terms-watch.test.mjs)
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정, ⑧ 비밀·참고자료·큰 파일·위험 명령 차단
