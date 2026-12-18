# 길 안내 한 장 · 새벽 루프 놓친 날 담당 PC 첫 대화에서 한 번 따라 돌리기 · 겹쳐 돌기 막기

- 논의: 2026-12-18-chat-loop-catchup-host-first-chat
- 단계: Y1, S_REVIEW
- 만든 때: 2026-12-18
- 도장: 2026-12-18-loop-catchup.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 배경: 새벽 1시 예약(`IHM-Daily-Growth-Loop`)은 루프 담당 PC(`data/loop-host.json`의 `host`, 지금 `DESKTOP-UA9AKL2`)에서만 돈다. 그 PC가 잠자기면 놓친 실행을 따라 돌리지 않아 12/17·12/18 이틀 연속 안 돌았다(bug-20261217-6). 노트북(`DESKTOP-GPI3LM1`)은 12/04 결정대로 예약이 꺼져 있다.
- 대표님 결정(2026-12-18, 논의 `2026-12-18-chat-loop-catchup-host-first-chat`): **새벽 루프를 놓친 날은 담당 PC에서 대화가 시작될 때 뒤에서 한 번 따라 돌린다. 담당이 아닌 PC는 돌리지 않고 안내판에 알림 한 줄만 띄운다.** 담당 규칙(`decideHost`)은 바꾸지 않는다.
- "놓친 날" 판단(한국 시각 기준): ① 지금이 오늘 새벽 2시 이후 ② 오늘 날짜로 시작한 루프 기록이 없음(공유본·이 PC 기록 중 최근 것의 `startedAt` + 아래 실행 기록의 `startedAt` 중 최근 것) ③ 지금 루프가 돌고 있지 않음. 셋 다 맞을 때만 담당 PC는 `run`, 다른 PC는 `notify`, 아니면 `none`.
- 대화 시작마다 확인하지만, 띄운 루프가 시작하자마자 실행 기록을 남기므로 그날 두 번째 대화부터는 ②에 걸려 다시 안 띄운다(그날 첫 대화가 띄우는 셈). 실패해도 그날은 다시 띄우지 않는다(무한 재시작 방지).
- 겹쳐 돌기 막기: 새벽 루프는 시작할 때 `data/youtube/daily-loop-run.json`(깃에 안 올림)에 `{pid, startedAt, trigger}`를 쓰고 끝에 `finishedAt`·`ok`를 더한다. 앞 기록에 `finishedAt`이 없고 3시간 안이고 그 pid가 살아 있으면 두 번째 실행은 아무 단계도 돌리지 않고 `daily-loop.json`도 덮어쓰지 않고 정상 종료한다.
- 시작 장치는 10초 안에 답해야 한다(SessionStart 60초 상한, 12/09 묶음 C). 판단은 작은 JSON 3개 읽기뿐이어야 하고, 루프는 `spawn(... {detached: true, stdio: 'ignore', windowsHide: true})` + `unref()`로 기다리지 않는다(`startBackgroundBriefingSync`와 같은 방식). 판단·띄우기가 실패해도 대화 시작을 막지 않는다(`try/catch`로 감싸고 조용히 넘김).
- 시험(`BRIEFING_NO_SYNC=1`)에서는 절대 루프를 띄우지 않는다(`!skipSync`일 때만).
- `windows-hide.test.mjs` 준수: 새 `spawn`에 `windowsHide: true`.
- `commit-guard.mjs` 규칙 준수: 숫자 상수는 대문자 이름 + 단위(`_MS`, `_HOUR`) 또는 `// allow-literal: 이유` 주석.
- 작업 폴더에 다른 AI가 고치는 중인 파일(`scripts/youtube-analytics-server.mjs`, `scripts/tests/dashboard-fixes.test.mjs` 등)과 이미 스테이징된 기록 파일이 있다. **커밋은 아래 ② 바꿀 파일만 이름으로 지정해 담는다**(`git add -A`/`.` 금지, 스테이징된 남의 파일은 `git restore --staged`로 내리지 말고 `git commit -- <파일들>`처럼 경로를 지정).

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
- **읽을 파일**: `scripts/loop-report.mjs`(특히 `readLatestLoopReport`·`pickLatestLoopReport`), `scripts/loop-data-sync.mjs`(`decideHost`), `scripts/git-lock.mjs`(`isPidAlive`), `scripts/growth-rules.mjs`(`kstDateOf`), `scripts/session-briefing-hook.mjs`, `scripts/session-briefing-core.mjs`(`decorateBriefingText`의 `takeoverNote`), `scripts/daily-loop.mjs`(`run()` 첫머리·끝), `scripts/tests/loop-report.test.mjs`, `scripts/tests/daily-loop.test.mjs`, `scripts/tests/windows-hide.test.mjs`
- **바꿀 파일**: `scripts/loop-report.mjs`, `scripts/session-briefing-hook.mjs`, `scripts/daily-loop.mjs`, `scripts/workflow-map.mjs`(Y1 단계 `when` 글 한 군데만), `.gitignore`(한 줄), `scripts/tests/loop-report.test.mjs`, `scripts/tests/daily-loop.test.mjs`
- **건드리면 안 되는 파일**: `AGENTS.md`, `CLAUDE.md`, `data/loop-host.json`, `scripts/loop-data-sync.mjs`, `scripts/register-daily-loop.ps1`, `scripts/session-briefing-core.mjs`, `scripts/youtube-analytics-server.mjs`, `scripts/tests/dashboard-fixes.test.mjs`, `scripts/model-gate.mjs`, `scripts/route-slip.mjs`, `knowledge/workflow-map/discussions.json`, `knowledge/work-memos.json`

### 설계 상세 (구현 일꾼 참고)
1. `scripts/loop-report.mjs`에 더한다(새 파일 만들지 않음):
   - `export const LOOP_RUN_RECORD = 'data/youtube/daily-loop-run.json';`
   - `export const CATCHUP_AFTER_KST_HOUR = 2; // allow-literal: 새벽 1시 예약이 돌 시간을 비워 두고 2시부터 따라 돌기`
   - `export const LOOP_RUN_STALE_MS = 3 * 60 * 60 * 1000; // allow-literal: 실행 기록이 3시간 넘으면 멈춘 것으로 보고 무시`
   - `export function isLoopRunActive(record, {now = new Date(), isAlive = isPidAlive} = {})`: `record?.startedAt`이 있고 `finishedAt`이 없고 `now - startedAt < LOOP_RUN_STALE_MS`이고 `isAlive(record.pid)`이면 `true`.
   - `export function decideLoopCatchUp({now = new Date(), isHost, latestStartedAt = null, runRecord = null, isAlive = isPidAlive} = {})` → `{action: 'run'|'notify'|'none', reason, lastAt}`. 순서: 한국 시각 시(時)가 `CATCHUP_AFTER_KST_HOUR` 미만이면 `none`('새벽 2시 전') → `latestStartedAt`과 `runRecord?.startedAt` 중 최근 값의 한국 날짜가 오늘이면 `none`('오늘 이미 시작함') → `isLoopRunActive(runRecord)`면 `none`('실행 중') → `isHost`면 `run`, 아니면 `notify`. `lastAt`은 둘 중 최근 값(없으면 `null`). 한국 날짜는 `growth-rules.mjs`의 `kstDateOf`를 쓰고, 한국 시(時)는 `new Date(now.getTime() + 9h).getUTCHours()`.
   - `export function readLoopCatchUpInputs(projectDir, {thisHost = hostname()} = {})` → `{isHost: decideHost(projectDir, thisHost).allowed, host: decideHost(...).host, latestStartedAt: readLatestLoopReport(projectDir, {thisHost})?.report?.startedAt ?? null, runRecord: readJson(join(projectDir, LOOP_RUN_RECORD))}`. 파일이 없거나 깨져도 던지지 않는다.
   - `export function formatLoopCatchUpNote(decision, {host} = {})`: `run` → `🔁 오늘 새벽 루프가 안 돌아(마지막 시작 M/D HH:MM) 뒤에서 한 번 돌립니다 — 15~20분, 끝나면 데이터를 올립니다.` / `notify` → `⏰ 받아 둔 기록으로는 오늘 새벽 루프가 안 돌았습니다(마지막 시작 M/D HH:MM · 담당 PC ${host}). 담당 PC에서 대화를 열면 뒤에서 한 번 따라 돕니다.` / `none` → `''`. 시각은 한국 시각, 기록 없으면 '기록 없음'.
2. `scripts/session-briefing-hook.mjs`: 다른 AI 쪽지(`takeoverNote`) 블록 바로 뒤, `checkDaily` 분기 전에:
   - `let loopCatchUpNote = ''; try { if (!skipSync) { const inputs = readLoopCatchUpInputs(projectDir); const decision = decideLoopCatchUp(inputs); if (decision.action === 'run') { const child = spawn(process.execPath, [join(projectDir, 'scripts', 'daily-loop.mjs')], {cwd: projectDir, env: {...process.env, IHM_LOOP_TRIGGER: 'catch-up'}, detached: true, stdio: 'ignore', windowsHide: true}); child.unref(); } loopCatchUpNote = formatLoopCatchUpNote(decision, {host: inputs.host}); } } catch { /* 따라 돌기 판단이 실패해도 대화 시작은 그대로 */ }`
   - 두 군데 `decorateBriefingText(..., {..., takeoverNote})` 호출에서 `takeoverNote: [takeoverNote, loopCatchUpNote].filter(Boolean).join('\n')`로 넘긴다(`session-briefing-core.mjs`는 고치지 않음).
3. `scripts/daily-loop.mjs` `run()` 첫머리(`const report = ...` 직후, 첫 단계 전):
   - `LOOP_RUN_RECORD`의 앞 기록을 읽어 `isLoopRunActive(prev)`면 `console.log(JSON.stringify({skipped: 'already-running', prev}))` 후 `return {startedAt: report.startedAt, ok: true, skipped: 'already-running', steps: {}}`(이 경우 `daily-loop.json`·공유본·데이터 올리기 모두 안 함).
   - 아니면 `{pid: process.pid, startedAt: report.startedAt, trigger: process.env.IHM_LOOP_TRIGGER || 'schedule'}`을 쓴다(쓰기 실패는 무시하고 루프 계속).
   - `run()` 끝 `daily-loop.json`을 쓴 직후 같은 기록에 `finishedAt`·`ok`를 더해 다시 쓴다(실패 무시).
   - 실행 기록 읽기·쓰기는 `loop-report.mjs`에서 가져온 상수·함수를 쓴다.
4. `.gitignore`: `data/youtube/briefing-state.json` 줄 바로 아래에 `data/youtube/daily-loop-run.json`.
5. `scripts/workflow-map.mjs` Y1 단계 `when` 글 끝에 ` · 새벽에 놓치면 담당 PC 첫 대화가 뒤에서 한 번 따라 돎(다른 PC 대화는 알림)`을 붙인다(그 밖은 고치지 않음).
6. 시험:
   - `scripts/tests/loop-report.test.mjs`: `decideLoopCatchUp` — (a) 담당 PC·오늘 기록 없음·2시 이후 → `run` (b) 다른 PC 같은 조건 → `notify` (c) 오늘 01:10 시작 기록 있음 → `none` (d) 한국 시각 01:30 → `none` (e) 실행 기록이 어제 23:00 시작·`finishedAt` 없음·pid 살아 있음·3시간 안 → `none`('실행 중') (f) 같은 기록인데 pid 죽음 → `run` (g) 3시간 넘음 → `run` (h) 오늘 시작한 실행 기록만 있고 보고서는 어제 → `none`(그날 두 번째 대화). `isAlive`는 가짜 함수로 넣는다. `formatLoopCatchUpNote` 세 경우 문구에 '뒤에서 한 번 돌립니다' / '담당 PC' / 빈 글.
   - `scripts/tests/daily-loop.test.mjs`: 정적 계약 — `daily-loop.mjs`가 `isLoopRunActive`로 앞 실행을 확인하고 `'already-running'`으로 일찍 끝나는 코드를 첫 단계(`codePull`) 전에 갖는지, `LOOP_RUN_RECORD`를 쓰는지. `session-briefing-hook.mjs`가 `decideLoopCatchUp`을 부르고 `IHM_LOOP_TRIGGER: 'catch-up'`·`windowsHide: true`·`!skipSync` 조건을 갖는지. `.gitignore`에 `data/youtube/daily-loop-run.json`이 있는지.

## ③ 끝단 시험과 통과 기준
- `node --test scripts/tests/loop-report.test.mjs scripts/tests/daily-loop.test.mjs scripts/tests/windows-hide.test.mjs` — 실패 0건
- `npm test` — 전체 `# fail 0`
- 시작 장치 응답 시간: `echo {} | BRIEFING_NO_SYNC=1 node scripts/session-briefing-hook.mjs`가 오류 없이 끝나고 루프 프로세스를 띄우지 않음(`data/youtube/daily-loop-run.json`이 새로 생기지 않음)
- 판단 실측(띄우지 않고 확인): `node -e "import('./scripts/loop-report.mjs').then(m=>{const i=m.readLoopCatchUpInputs(process.cwd());console.log(JSON.stringify({...i, decision:m.decideLoopCatchUp(i)}))})"` — 노트북(`DESKTOP-GPI3LM1`)에서는 `isHost:false`, 오늘 공유본이 없으면 `action:"notify"`
- `npm run workflow-map` 오류 없음

## ④ 멈추고 위 모델에 넘길 조건
- ② 바꿀 파일 밖(특히 `session-briefing-core.mjs`·`loop-data-sync.mjs`·작업 예약 등록 스크립트)을 고쳐야 할 때
- 기존 시험이 시작 장치 출력 글을 글자 그대로 비교해 알림 줄 때문에 깨질 때(시험 기준을 바꾸지 말고 보고)
- `daily-loop.mjs`의 기존 단계 순서·`process.exit` 동작을 바꿔야 할 때

## ⑤ 커밋 서명
- 구현한 실제 모델 서명(예: `Co-Authored-By: Gemini 4 Hydrogen (Antigravity) <noreply@google.com>`)
- `길 안내: knowledge/handoff/route-slips/2026-12-18-loop-catchup.md`

## ⑥ 상대 AI 기능 사실 확인
- 해당 없음 (Node.js 내장 `child_process.spawn`·`process.kill(pid, 0)`·`fs`만 사용, 이미 저장소에 같은 방식이 있음: `session-briefing-hook.mjs` `startBackgroundBriefingSync`, `git-lock.mjs` `isPidAlive`)

## 지도에서 뽑은 것 (자동)
### Y1 매일 수집 (새벽 자동 + 아침 조사탭 수동)
- 방식: 두 갈래: ⚙️ 새벽 1시 자동 실행(작업 예약 IHM-Daily-Growth-Loop) + 🙋 아침 브리핑 때 대표님이 스튜디오 조사탭 6단계 릴레이(AI가 요청문을 불러 주고 결과 파일을 쌓음, 하루 1회) + 🤖 브리핑 때 AI가 네이버 자동완성(로그아웃 크롬, 14일 캐시)
- 승인: 새벽 갈래는 자동(실패 시 아침 브리핑 경고) · 조사탭 갈래는 대표님 손작업(브리핑 지침 1순위 "조사탭 데이터 보충") · 네이버는 보안문자 뜨면 즉시 멈춤
- 규칙·참고: knowledge/data-consumption-map.md, knowledge/youtube-operations.md, knowledge/playbooks/briefing/00-autonomous-briefing.md, knowledge/playbooks/design-drawer-policy.md
- 스크립트: scripts/daily-loop.mjs, scripts/hub-pending.mjs, scripts/hub-drip.mjs, scripts/hub-merge.mjs, scripts/loop-data-sync.mjs, scripts/growth-check.mjs, scripts/design-drawer.mjs … 외 19개
- 데이터: 읽음 data/youtube/studio-metrics.json, data/youtube/baselines.json, data/youtube/audience-countries.json, data/youtube/success-patterns.json, data/youtube/catalog.json, data/keywords/pillar1-keywords.json, data/youtube/competitor-hub-v2/ledger.json … 외 6개 · 씀 data/youtube/analytics-latest.json, data/youtube/studio-metrics.json, data/youtube/studio-first7d.json, data/youtube/studio-ab-tests.json, data/youtube/video-lifetime.json, data/youtube/shorts-link-traffic.json, data/youtube/retention … 외 10개
- 검사: 두 갈래 수집(새벽 자동 루프 + 아침 조사탭 6단계 릴레이 + 네이버 자동완성) / 기둥 1·2 신선도 유지 및 2축 성과 되먹임(outcome-feedback) / 지식서랍(📚 대시보드 탭·npm run drawer) 4종 입력·원리 분석·강의·노하우 2층 전체 인사이트(채택 시 자동 투입)·지정 구간 정확 캡처·임시 영상 자동 삭제·공용 상대 경로 안전선·사용 카드 자동 삭제 잠금·이미지/프레임/원본링크 미리보기·카드 선택(최대 3건) 우선 분석 요청
- 지키는 것: 없음

### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md, knowledge/playbooks/model-split.md
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs, scripts/tests/data-consumption-map.test.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs, scripts/workflow-map-outputs.mjs, scripts/youtube-analytics-server.mjs … 외 35개
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json, knowledge/wiki-maintenance-state.json, knowledge/data-consumption-map.md, knowledge/workflow-map/discussions.json, data/ai-split/, data/youtube/briefing-collect.json · 씀 knowledge/workflow-map/README.md, data/ai-split/, data/ai-usage/, data/youtube/briefing-collect.json
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 … 외 9개
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정, ⑧ 비밀·참고자료·큰 파일·위험 명령 차단
