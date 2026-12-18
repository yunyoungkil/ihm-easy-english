지적: 2건 (설계 탓 2 · 구현 탓 0)

# 검사 결과 · 2026-12-18-loop-catchup

- 대상 길 안내: `knowledge/handoff/route-slips/2026-12-18-loop-catchup.md`
- 검사 방식: 명령 없이 코드·시험 재료(`2026-12-18-loop-catchup.review-input.md`) 직접 대조 (Gemini 4 Neon, XHigh)

---

## 지적 사항

### 1. [설계 탓] 새 실행 기록 파일(`data/youtube/daily-loop-run.json`)이 데이터 소비 지도에 미등록 — 담당 PC 첫 실행 즉시 `workflowMap` 고장·`tests` 단계 실패·커밋 차단

- **분류**: 설계 탓 (`2026-12-18-loop-catchup.md` ② 바꿀 파일·설계 상세에 `knowledge/data-consumption-map.md` 등록 누락)
- **근거**:
  1. `scripts/loop-report.mjs:20`에서 `LOOP_RUN_RECORD = 'data/youtube/daily-loop-run.json'`을 정의하고, `scripts/daily-loop.mjs:125`가 실행 첫머리에서 `writeLoopRunRecord(projectDir, runRecord)`로 해당 파일을 디스크에 생성한다.
  2. `knowledge/data-consumption-map.md`(24~70줄)에는 `daily-loop-run.json` 행이 없다(같은 깃 제외 로컬 기록인 `daily-loop.json`·`briefing-state.json`·`growth-check-last.json`·`hook-health.json`은 모두 등록돼 있다).
  3. `scripts/workflow-map.mjs:2032-2039`는 `data/youtube/` 실제 목록과 소비 지도를 대조해 미등록 파일이 있으면 Y1을 즉시 `broken`(`소비 지도 미등록 데이터 1개: daily-loop-run.json`)으로 표시한다.
  4. `scripts/tests/data-consumption-map.test.mjs:35-39`는 `readdirSync('data/youtube')`의 모든 항목이 `knowledge/data-consumption-map.md`에 있는지 검사한다. 지금은 노트북(`DESKTOP-GPI3LM1`) 디스크에 `daily-loop-run.json`이 아직 없어 `npm test`가 통과했지만, 담당 PC(`DESKTOP-UA9AKL2`)에서 `daily-loop.mjs`가 **한 번만 실행돼도** 같은 실행 안의 `workflowMap`(397줄)이 Y1을 고장으로 표시하고 `tests`(426~448줄)가 실패(`ok: false`)한다. 이로 인해 `autoCloseTests`(453줄)가 `test-20261217-3`을 자동 마감하지 못하며, 이후 담당 PC의 모든 스크립트 커밋(`commit-guard.mjs` `runUnitTests`)도 막힌다(12/12 `growth-check-last.json`, 12/14 `briefing-collect.json` 사고와 동일).
- **고칠 방향**:
  - `knowledge/data-consumption-map.md` 표에 `daily-loop-run.json` 행을 추가한다(만드는 곳: `scripts/daily-loop.mjs`, 쓰는 곳: `scripts/loop-report.mjs`·`scripts/daily-loop.mjs`, 쓰임 등급: `운영`).
  - 함께 `scripts/workflow-map.mjs` Y1 `dataOutputs`에도 `{path: LOOP_RUN_RECORD, label: '매일 루프 겹쳐 돌기 방지 실행 기록(PC 로컬)', optional: true}`를 등록해 `data-consumption-map.test.mjs:56` 사전 검사와 연결한다.

### 2. [설계 탓] 담당 PC 첫 대화에서 `daily-loop.mjs`와 `briefing.mjs --background`·`pillar1-keywords.mjs --naver-auto`가 동시 기동 — 외부 유튜브 중복 쓰기 위험·스튜디오 크롬 충돌·키워드 데이터 유실

- **분류**: 설계 탓 (`2026-12-18-loop-catchup.md` 설계 상세 2번이 `session-briefing-hook.mjs`에서 `daily-loop.mjs`를 띄울 때 뒤이어 도는 기존 배경 수집들과의 동시 실행 분리를 누락)
- **근거**:
  1. `scripts/session-briefing-hook.mjs:129-143`은 담당 PC(`DESKTOP-UA9AKL2`)에서 새벽 루프를 놓친 날 `decision.action === 'run'`이면 `scripts/daily-loop.mjs`를 뒤에서 띄운다.
  2. 그런데 바로 이어지는 같은 훅 실행의 첫 대화 경로(`checkDaily && !hasBriefedToday`, 165~200줄)에서 `decision.action === 'run'` 여부를 보지 않고 178줄 `startNaverAutoInBackground({projectDir})`(`pillar1-keywords.mjs --naver-auto`)와 195줄 `startBackgroundBriefingSync()`(`briefing.mjs --background`)를 그대로 함께 띄운다.
  3. **외부 유튜브 중복 쓰기 및 `/api/sync` 동시 실행**: 담당 PC가 그날 첫 PC라 `data/youtube/briefing-collect.json`이 오늘 날짜가 아니면, `briefing.mjs --background`(86~112줄)가 `collectForce = true`로 `POST /api/sync`와 `runPostPublishPipeline`을 돌리고, 동시에 `daily-loop.mjs`(169~178줄)도 `POST /api/sync`와 `runPostPublishPipeline({pinComments: true})`를 돌린다. `youtube-analytics-server.mjs:9422`(`/api/sync`)와 `post-publish-pipeline.mjs:1256`(`runPostPublishPipeline`) 모두 프로세스 간 잠금이 없어, 새로 공개된 영상의 고정 댓글(`postPendingPinnedComments`, 390~418줄)이나 발행 시기가 된 커뮤니티 글(`manageCommunityPosts`, 1109~1136줄)이 동시에 유튜브에 중복 게시될 수 있다(과거 `bug-20261208-2`와 같은 외부 중복 쓰기 위험).
  4. **스튜디오 크롬(포트 9223) 강제 종료 및 `studioExport` 실패**: `briefing.mjs --background`(91줄)가 띄운 `studio-export.mjs`는 `tmpdir()/studio-export.lock`을 잡고 스튜디오 크롬을 띄운 뒤(`chrome.launchedNow = true`), 완료 시 `finally`(`studio-export.mjs:312`)에서 `closeStudioChrome()`으로 크롬을 닫는다. 같은 시각 `daily-loop.mjs`의 `postPublish`(`pin-comment.mjs:165`·`linkShortsRelatedVideos:552`·`manageCommunityPosts:1075`)는 `acquireLock()` 없이 같은 9223 크롬을 쓰므로 도중 크롬이 닫혀 실패할 수 있고, 반대로 `briefing.mjs`의 `studio-export.mjs`(상한 120초)가 잠금을 쥔 채 `daily-loop.mjs`가 `studioExport`(242줄)에 도달하면 `acquireLock()`(`studio-export.mjs:238-240`)이 대기 없이 즉시 예외(`스튜디오 수집이 이미 실행 중임`)를 던져 단계가 실패한다.
  5. **`data/keywords/pillar1-keywords.json` 덮어쓰기 유실**: `session-briefing-hook.mjs:178`의 `--naver-auto`와 `daily-loop.mjs:181`의 `runPillar1DailyRefresh`가 동시에 실행된다. `acquireNaverAutoLock`(`pillar1-keywords.mjs:862`)은 `--naver-auto`끼리만 막고 `runPillar1`과는 잠금을 공유하지 않으며, `runPillar1`(`pillar1-keywords.mjs:413→567`)은 시작 시 읽은 `store`를 여러 네트워크 호출·`1400ms` 대기 후 재읽기 없이 파일 전체에 덮어쓴다(`runNaverAuto:681`과 다름). 그사이 `--naver-auto`가 저장한 `naver-ac:*` 캐시와 `naverAutoRuns` 기록이 덮여 사라지고 `checkNaverAuto`(`loop-health.mjs:75`) 오경보로 이어진다.
- **고칠 방향**:
  - `session-briefing-hook.mjs`에서 `decision.action === 'run'`으로 `daily-loop.mjs`를 띄운 경우, `daily-loop.mjs`가 이미 서버 기동·`/api/sync`·`postPublish`·`studioExport`·데이터 푸시를 모두 수행하므로 `startBackgroundBriefingSync()`를 중복 기동하지 않는다(두 PC 중복 수집 방지 표시 `briefing-collect.json`이 필요하면 `daily-loop.mjs`에서 `sync`/`studioExport` 성공 뒤 함께 갱신).
  - `pillar1-keywords.json` 동시 쓰기는 `decision.action === 'run'`일 때 `startNaverAutoInBackground` 동시 기동을 피하거나, `runPillar1`이 저장 직전 최신 `store`를 다시 읽어 `naver-ac:*`·`naverAutoRuns`를 보존하며 병합(또는 잠금 공유)하도록 막는다.

---

## 이상 없음을 확인한 항목

- `scripts/loop-report.mjs`: `LOOP_RUN_RECORD`·`CATCHUP_AFTER_KST_HOUR`·`LOOP_RUN_STALE_MS` 상수(`allow-literal` 포함), `isLoopRunActive`·`decideLoopCatchUp`(한국 시각 2시 경계, 오늘 시작 판정, 3시간·PID 활성 검사 순서)·`readLoopCatchUpInputs`(예외 안전성)·`formatLoopCatchUpNote`·`readLoopRunRecord`·`writeLoopRunRecord` 모두 길 안내 설계 상세와 일치.
- `scripts/daily-loop.mjs`: 첫 단계(`codePull`) 전 `isLoopRunActive(prevRun)` 검사 → `'already-running'` 조기 종료(`daily-loop.json`·공유본·`dataSync` 미실행), 시작/종료 시 `writeLoopRunRecord` 기록 일치.
- `scripts/session-briefing-hook.mjs`: `!skipSync` 가드, `IHM_LOOP_TRIGGER: 'catch-up'`, `detached: true`, `stdio: 'ignore'`, `windowsHide: true`, `child.unref()`, `try/catch` 보호, `takeoverNote` 병합(`session-briefing-core.mjs` 미수정) 모두 길 안내와 일치.
- `.gitignore`: `data/youtube/briefing-state.json` 바로 아래에 `data/youtube/daily-loop-run.json` 추가 확인.
- `scripts/workflow-map.mjs`: Y1 `when` 문구만 변경(`discussions.json` `stageBody` 조건 일치).
- `scripts/tests/loop-report.test.mjs`, `scripts/tests/daily-loop.test.mjs`: 설계 상세 6번의 단위·정적 계약 시험 항목(a~h, 문구 3종, `already-running`·훅 가드·`.gitignore`) 모두 구현 확인.
- 길 안내 ② 건드리면 안 되는 파일 미변경 확인.

---

## ③ 시험 출력 (검사 재료 `2026-12-18-loop-catchup.review-input.md` 원문)

### `node --test scripts/tests/loop-report.test.mjs scripts/tests/daily-loop.test.mjs scripts/tests/windows-hide.test.mjs` (종료 코드 0)
```
  ...
# Subtest: 찾는 함수 단위 시험: 가져오지 않은 파일과 네임스페이스 호출
ok 35 - 찾는 함수 단위 시험: 가져오지 않은 파일과 네임스페이스 호출
  ---
  duration_ms: 2.3341
  type: 'test'
  ...
# Subtest: 찾는 함수 단위 시험: promisify 변수·바로 부르기(네임스페이스 포함)를 따라간다
ok 36 - 찾는 함수 단위 시험: promisify 변수·바로 부르기(네임스페이스 포함)를 따라간다
  ---
  duration_ms: 2.0988
  type: 'test'
  ...
# Subtest: 찾는 함수 단위 시험: 기본 인자·변수에 그대로 넣은 이름(별칭)을 따라간다
ok 37 - 찾는 함수 단위 시험: 기본 인자·변수에 그대로 넣은 이름(별칭)을 따라간다
  ---
  duration_ms: 1.1757
  type: 'test'
  ...
# Subtest: 찾는 함수 단위 시험: windowsHide: false와 주석 속 windowsHide는 숨김으로 치지 않는다(주소 속 //나 띄어쓴 표기는 통과)
ok 38 - 찾는 함수 단위 시험: windowsHide: false와 주석 속 windowsHide는 숨김으로 치지 않는다(주소 속 //나 띄어쓴 표기는 통과)
  ---
  duration_ms: 0.9402
  type: 'test'
  ...
# Subtest: scripts/ 아래 모든 child_process 호출에 windowsHide나 표시가 있다 (걸린 곳 0)
ok 39 - scripts/ 아래 모든 child_process 호출에 windowsHide나 표시가 있다 (걸린 곳 0)
  ---
  duration_ms: 566.5009
  type: 'test'
  ...
1..39
# tests 39
# suites 0
# pass 39
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 1109.9998
```

### `npm test` (종료 코드 0)
```
# tests 2132
# pass 2132
# fail 0
# cancelled 0
# skipped 0
```

---

## 메인 대조 (2026-12-18 · 클로드 Opus 5.5)

- **지적 1 채택**: `scripts/tests/data-consumption-map.test.mjs`가 `readdirSync('data/youtube')` 전부를 지도와 대조하는 것 확인 → 담당 PC에서 첫 실행 뒤 그날 루프 `tests` 단계가 실패했을 것. `knowledge/data-consumption-map.md`에 `daily-loop-run.json` 줄 추가(쓰는 곳 `scripts/loop-report.mjs` — 글자 그대로 들어 있음). Y1 `dataOutputs` 등록은 지도 줄만으로 시험이 막혀 생략. 재발 시험: `daily-loop.test.mjs` "검사 지적 1".
- **지적 2 채택**: `scripts/briefing.mjs`의 뒤쪽 수집이 `runPostPublishPipeline`(고정 댓글·커뮤니티 글 = 유튜브 바깥 쓰기)을 부르는 것 확인 → 따라 도는 루프의 `postPublish`와 겹치면 중복 게시 위험(계정 위험). `session-briefing-hook.mjs`에 `loopCatchUpLaunched` 표시를 두고, 띄운 날은 `startBackgroundBriefingSync`·`startNaverAutoInBackground`를 띄우지 않음(동기화·스튜디오 수집은 루프가 맡는다고 브리핑 칸에 표시). `pillar1-keywords` 병합·잠금 공유 안은 고르지 않음(같이 안 띄우면 겹치지 않음). 재발 시험: `daily-loop.test.mjs` "검사 지적 2".
- 확인: `node --test` 관련 5개 파일 `# pass 59` · `# fail 0`.
