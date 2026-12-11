# 길 안내 한 장 · 묶음 4 브리핑·보고 틀 답변 끝 검사(재료 받는 길 하나로 + 두 AI 멈춤 훅 검사)

- 논의: 2026-12-11-plan-ai-parity-takeover
- 단계: S_REVIEW, Y1
- 만든 때: 2026-12-11
- 도장: 2026-12-11-par-4-report-check.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 왜(대표님 지적 `bug-20261211-1`): 12/11 클로드 첫 대화에서 시작 훅 안 막힌 곳 점검(`growth-check --json`)이 실패해 브리핑 재료(7일 추이·최근 영상·조사탭 1단계 요청문) 전체가 빠졌고, 훅은 실패 이유를 안 남겼고, 안내문은 재료가 없는 `npm run growth-check`을 가리켰다. 두 AI 보고 모양도 달랐다. 실패 원인은 지금 재현 안 됨(지금 1.2초에 정상 종료) → 원인 추측으로 고치지 말고 **다시 한 번 + 이유 기록 + 마지막 재료로 채우기**로 막는다.
- 4-1 재료 받는 길 하나로: 두 AI 모두 대화 시작 훅이 재료를 모은다(이미 같은 `session-briefing-hook.mjs`, 제미나이는 `--agy`). 재료가 없거나 대표님이 브리핑을 부르면 어느 AI든 `npm run briefing -- --force`. 지침 문서의 '클로드는 훅, 제미나이는 직접 실행' 문장을 이 한 길로 고친다.
- 4-2 보고 틀 검사: 두 AI '답이 끝날 때'(멈춤) 훅에 같은 검사 도구 `scripts/report-check.mjs`. 브리핑 답이면 규칙이 이미 반드시 넣으라고 한 것만 본다(브리핑 지침 3절 "고정 양식 금지"와 부딪히지 않게): ① 시작 문구·기준 시각(지침 1절) ② 열린 메모가 있을 때 메모(3절 1순위 "열린 메모장 먼저") ③ 7일 추이(3절 1순위 "항상 전면") ④ 오늘 조사탭을 아직 안 했으면 1단계 요청문(오늘 키워드)과 필터(3절 "브리핑 맨 끝에 그대로"). 파일을 바꾼 답이면 공통 규칙 0번 1항 칸(바꾼 파일·실행한 확인 명령·확인하지 못한 것). 승인 글의 ⑤ '확인용 칸'은 "그 브리핑 턴에 파일도 바꿨으면 작업 보고 칸까지 본다"로 읽는다.
- 빠지면 **빠진 것만 적어 한 번만** 되돌린다(같은 턴 두 번째 멈춤은 무조건 통과). 검사 도구가 고장 나면 막지 않고 통과(대화를 멈추게 하면 안 됨).
- 공통 규칙 0번 2항: `scripts/` 수정 → `npm test`. 실패는 실패로 보고. 구현 보조는 커밋·`git add` 하지 않는다.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: 이 길 안내, `scripts/session-briefing-hook.mjs`(전체 169줄), `scripts/session-briefing-core.mjs` 1~60·228~298줄, `scripts/growth-rules.mjs` 286~300·420~440줄(`studioResearchRelayLine`, `buildBriefingContext`), `scripts/briefing.mjs`(전체 148줄), `scripts/model-gate.mjs` 400~440줄(훅 입력 읽기·출력 방식 본보기), `scripts/ai-pair-ledger.mjs` 40~90줄, `knowledge/ai-pair-ledger.json`(행 모양), `scripts/tests/growth-rules.test.mjs` 165~240줄(시작 훅 시험 방식), `scripts/tests/briefing-playbook-guard.test.mjs`(지침 문장을 지키는 시험인지 먼저 확인), `scripts/work-memo.mjs`의 `loadWorkMemos`.

**새로 만들 파일**
1. `scripts/report-check.mjs` — 보고 틀 검사 도구(아래).
2. `scripts/tests/report-check.test.mjs`

**바꿀 파일**
3. `scripts/session-briefing-hook.mjs` — 4-1 다시 한 번·이유 기록·마지막 재료, 브리핑 표시 남기기(아래).
4. `scripts/session-briefing-core.mjs` — 점검 다시 돌리기·마지막 재료 고르기 순수 함수 export(아래).
5. `scripts/growth-rules.mjs` — 439줄 실패 안내문.
6. `scripts/briefing.mjs` — `--force`로 다시 모은 브리핑도 표시 남기기(아래).
7. `knowledge/playbooks/briefing/00-autonomous-briefing.md` — 38·53·124줄 두 갈래 문장을 한 길로, 3절에 검사 한 줄(아래).
8. `knowledge/ai-pair-ledger.json` — 행 2개 추가(`report-turn-start`, `report-check`), `briefing-path` 행 `how` 두 칸 고침. 그 뒤 `node scripts/ai-pair-ledger.mjs --write`로 `.claude/settings.json`·`.agents/hooks.json` 다시 만들기(두 파일은 손으로 고치지 않는다).
9. `scripts/workflow-map.mjs` — S_REVIEW 단계 `scripts` 목록에 `scripts/report-check.mjs` 등록(커밋 검사 '[신규 도구 지도 미등록]' 방지, `model-stamp`·`route-slip` 등록한 자리 옆).
10. `.gitignore` — `data/youtube/growth-check-last.json` 한 줄(96줄 `briefing-state.json` 옆).
11. `package.json` — `"test"` 목록 끝에 `scripts/tests/report-check.test.mjs`.
12. `scripts/tests/growth-rules.test.mjs` — 실패 안내문·시작 훅 표시 시험 추가.

**건드리면 안 되는 파일**: 위 밖 전부. 특히 `scripts/model-gate.mjs`(읽기만), `scripts/growth-check.mjs`(원인 모름, 고치지 않음), `.claude/settings.json`·`.agents/hooks.json` 손 편집, `AGENTS.md`·`CLAUDE.md`, 길 안내 도장 파일.

### `scripts/report-check.mjs` (명령 줄: `--turn-start` | `--stop`, 제미나이는 `--agy` 함께)
- 쓰는 것: `node:fs`, `node:os`, `node:path`, `node:child_process`(`execFileSync`로 git), `./workflow-map-outputs.mjs`의 `WORKFLOW_MAP_OUTPUT_PATHS`. 다른 프로젝트 모듈은 불러오지 않는다(시작 훅이 이 파일을 불러 씀 → 순환 금지).
- `export const REPORT_IGNORE_PREFIXES = ['data/', 'output/', 'knowledge/handoff/auto/', '.playwright-mcp/']` — 뒤에서 자동 작업이 쓰는 곳. `WORKFLOW_MAP_OUTPUT_PATHS`(정확히 같은 경로)도 무시.
- `export function stateBaseDir()` → `process.env.REPORT_STATE_DIR || os.tmpdir()`.
- `export function statePaths({app, session, artifactDir})` → `{turn, briefing}`. 클로드: `<stateBaseDir>/ihm-report-turn-<s>.json`, `<stateBaseDir>/ihm-briefing-pending-<s>.json`(`<s>`는 세션 id에서 `[^A-Za-z0-9_-]`를 `_`로). 제미나이이고 `artifactDir`가 있으면: `<artifactDir>/scratch/.report-turn.json`, `<artifactDir>/scratch/.briefing-pending.json`(공식 안내가 권하는 자리, 폴더 없으면 만든다). `REPORT_STATE_DIR`가 있으면 제미나이도 클로드 방식 경로(시험용).
- `export const ANY_BRIEFING_PATH_NAME = 'ihm-briefing-pending-any.json'`(`<stateBaseDir>` 아래, 세션을 모르는 `npm run briefing -- --force`가 쓴다. 30분 안에만 유효).
- `export function writeBriefingPending(path, {app, session, expect, now})` → `{at: ISO, app, session, expect}` JSON 저장(실패 무시). `expect = {openMemos: bool, researchDue: true|false|null, researchKeyword: string|null}`.
- `export function parseHookInput(raw, {agy})` → `{app, session, transcriptPath, artifactDir, lastMessage, prompt, stopActive, invocationNum, terminationReason, agentId}`. 클로드: `session_id`, `transcript_path`, `last_assistant_message`, `prompt`(요청 받을 때 훅), `stop_hook_active`, `agent_id`. 제미나이: `conversationId`, `transcriptPath`, `artifactDirectoryPath`, `lastUserInput`, `continuationActive`, `invocationNum`, `terminationReason`. JSON이 깨졌으면 빈 값들.
- `export function isBriefingSkipRequest(text)` → `/브리핑[^\n]{0,10}(생략|건너뛰|빼고|말고|없이)|(생략|건너뛰)[^\n]{0,6}브리핑/`.
- `export function snapshotTree(git)` — `git(args)`는 표준 출력 문자열을 돌려주는 함수(실패하면 throw). `head` = `rev-parse HEAD`, `dirty` = `status --porcelain=v1 -z`를 `\0`로 나눈 항목(앞 3글자 뒤가 경로, 이름 바뀜 `R`은 다음 항목이 옛 경로이니 건너뜀) 중 무시 경로가 아닌 것을 `"XY 경로"` 문자열로 정렬. → `{at: ISO, head, dirty}`.
- `export function aiCommitsSince(git, sinceIso)` → `log -g --since=<sinceIso> --format=%gs%x00%B%x01 HEAD`를 `\x01`로 나눠, 앞칸(`%gs`)이 `commit`으로 시작하고 본문에 `/^Co-Authored-By:/mi`가 있는 항목 수. (자동 커밋 '대표님 글 자동 올림'·'PC 기록 자동 올림'은 서명이 없어 안 셈, 받기는 `pull`·`rebase`로 시작해 안 셈.)
- `export function filesChanged(start, nowSnap, aiCommits)` → `aiCommits > 0` 또는 두 `dirty` 목록이 다름.
- `export function readGeminiLastAnswer(transcriptPath)` → 줄마다 JSON. 마지막 `type === 'USER_INPUT'` 줄 뒤에서 `type === 'PLANNER_RESPONSE'`이고 `content`가 비지 않은 마지막 줄의 `content`. 없으면 `null`. → `{text, truncated: /<truncated \d+ bytes>/.test(text)}`. 깨진 줄은 건너뜀.
- `export function readClaudeLastAnswer(transcriptPath)` — `last_assistant_message`가 없을 때만 쓰는 대비책: 마지막 진짜 대표님 요청 줄(`type:'user'`이고 내용이 문자열이거나 `tool_result`가 아닌 text 조각) 뒤의 `type:'assistant'` 줄들의 text 조각을 이어 붙임. 없으면 `null`. → `{text, truncated: false}`.
- `export function checkBriefing(text, expect, {truncated = false} = {})` → `{missing: [], unknown: []}`:
  - ① 처음 400자 안에 `업데이트를 요약해서 먼저 보고드립니다`와 `/\d{1,2}\/\d{1,2}/`가 둘 다 없으면 missing `시작 문구와 기준 시각("업데이트를 요약해서 먼저 보고드립니다." + 동기화 MM/DD HH:MM · 통계 ~MM/DD)`.
  - ② `expect.openMemos`이고 `/메모/` 없음 → `truncated`면 unknown, 아니면 missing `열린 메모(버그·기능·테스트)`.
  - ③ `/7일/` 없음 → `truncated`면 unknown, 아니면 missing `최근 7일 조회·구독 추이`.
  - ④ `expect.researchDue === true`이고 (`조사해 주세요` 없음 또는 (`researchKeyword`가 있는데 그 글자 없음) 또는 `/최근\s*1년/` 없음) → missing `조사탭 1단계 요청문(오늘 키워드 "<kw>")과 필터` (맨 끝 항목이라 잘렸어도 꼬리 쪽에 있어야 하므로 missing).
- `export function checkWorkReport(text)` → missing 목록: `바꾼 파일` 없음 → `바꾼 파일`; `/확인 명령|실행한 확인/` 없음 → `실행한 확인 명령과 출력 줄`; `/확인하지 못한|확인 못 한/` 없음 → `확인하지 못한 것`. 맨 끝이라 잘렸어도 그대로 본다.
- `export function endsWithQuestion(text)` → 비지 않은 마지막 줄이 `?`로 끝나면 참(대표님께 묻고 멈춘 답은 작업 보고 칸을 요구하지 않음).
- `export function buildBounce(missing, kinds)` → `[보고 틀 검사 · 한 번만] 방금 답에서 빠진 것: <missing을 ' / '로>. 빠진 것만 짧게 이어서 답하세요(이미 쓴 내용은 되풀이하지 않습니다). 기준: <kinds에 briefing 있으면 'knowledge/playbooks/briefing/00-autonomous-briefing.md 1·3절', work 있으면 'AGENTS.md 0번 1항'>`.
- `export function decideStop({input, briefingMarker, turn, nowSnap, aiCommits, answer})` → `{action: 'block'|'pass', kinds, missing, unknown, message}`. 순서: `input.agentId` → pass / `input.stopActive` → pass / 제미나이이고 `terminationReason`이 있는데 `NO_TOOL_CALL`이 아님 → pass / `turn?.bouncedAt`이 있음 → pass / `answer` 없음 → pass / 브리핑: `briefingMarker`가 있고 `isBriefingSkipRequest(input.prompt || turn?.prompt || '')`가 거짓이면 `checkBriefing` / 작업: `turn`과 `nowSnap`이 있고 `filesChanged(turn, nowSnap, aiCommits)`이고 `endsWithQuestion`이 거짓이면 `checkWorkReport` / missing이 있으면 block.
- 명령 줄 `--turn-start`: 입력 읽기(표준 입력이 TTY면 빈 입력). 제미나이이고 `invocationNum`이 0이 아니면 아무것도 안 함. 세션이 없으면 아무것도 안 함. `snapshotTree` + `prompt`를 `turn` 경로에 저장(`{...snap, prompt}`, `bouncedAt` 없음 = 새 턴). 출력: 클로드는 없음, 제미나이는 항상 `{}`.
- 명령 줄 `--stop`: 입력 읽기 → `turn` 파일 읽기 → 브리핑 표시: 세션 표시 파일, 없으면 `ANY` 파일이 30분 안이면 그것 → 답: 클로드 `lastMessage` 있으면 `{text, truncated:false}`, 없으면 `readClaudeLastAnswer`; 제미나이 `readGeminiLastAnswer` → `turn`이 있으면 `nowSnap = snapshotTree`, `aiCommits = aiCommitsSince(turn.at)` → `decideStop`. 쓴 브리핑 표시 파일은 지운다(판정과 상관없이 첫 검사 뒤). block이면 `turn` 파일에 `bouncedAt` 기록 후 출력: 클로드 `{"decision":"block","reason":message}`, 제미나이 `{"decision":"continue","reason":message}`. pass면 클로드 출력 없음, 제미나이 `{}`. 어떤 예외든 잡아서 pass 출력, 종료 코드 항상 0.
- git 호출은 `execFileSync('git', args, {cwd: projectDir, encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore']})`(`projectDir` = 이 파일 위 폴더의 위).

### `scripts/session-briefing-core.mjs` 추가 export
- `export async function runGrowthCheckWithRetry(runOnce, {attempts = 2} = {})` — `runOnce()`는 `{check, error}`(성공이면 `error: null`)를 돌려주는 함수. 성공할 때까지 최대 `attempts`번. → `{check, attempts: 돈 횟수, error: 마지막 error|null}`.
- `export function pickCheckWithCache({result, cache, now = new Date()})` — `result.check`가 있으면 `{check: result.check, usedCacheFrom: null, warning: null}`. 없고 `cache?.check`가 있으면 `cache.check`를 깊은 복사해 쓰고, `cache.savedAt`의 한국 날짜가 `now`의 한국 날짜와 다르면 `check.briefing?.studioImportToday`와 `check.studioImportToday`를 지운다(어제 '했음'을 오늘로 믿지 않게). `warning` = `⚠️ 막힌 곳 점검이 ${attempts}번 실패해 ${MM/DD HH:MM(한국)} 마지막 재료로 채웠다(이유: ${error}). 최신 재료는 npm run briefing -- --force.` 둘 다 없으면 `{check: null, usedCacheFrom: null, warning: null}`.

### `scripts/session-briefing-hook.mjs`
- 맨 앞에서 입력 읽기: `process.stdin.isTTY`가 아니면 표준 입력을 끝까지 읽어 JSON 해석(깨지면 `{}`). 세션 id = 클로드 `session_id`, 제미나이 `conversationId`. 제미나이 `artifactDirectoryPath`.
- `runGrowthCheck`를 `{check, error}`를 돌려주게 바꾼다: 시간 초과(`error.killed` 또는 `error.signal`) → `시간 초과(20초)`, 종료 코드 오류 → `종료 코드 ${code}: ${stderr 앞 200자}`, JSON 아님 → `JSON 아님: ${stdout 앞 100자}`. 147줄에서 `runGrowthCheckWithRetry(runGrowthCheck)`로.
- 마지막 재료 파일 `CHECK_CACHE_PATH = process.env.BRIEFING_CHECK_CACHE || join(projectDir, 'data', 'youtube', 'growth-check-last.json')`. 성공하면 `{savedAt, check}` 저장 — 단 `BRIEFING_NO_SYNC === '1'`이고 `BRIEFING_CHECK_CACHE`가 없으면 저장도 읽기도 안 함(기존 시험이 실제 파일을 건드리지 않게). 실패면 `pickCheckWithCache`, `warning`이 있으면 최종 본문 맨 앞에 붙인다.
- 둘 다 없으면 `buildBriefingContext(null, nextActions, handoff, {checkError: error})`.
- 건강 기록(`recordHookHealth`)에 `growthCheck: {ok: 점검 성공 여부, attempts, error: string|null, usedCacheFrom: ISO|null}` 칸 추가(기존 칸 그대로, 이어 가기 안내 경로에서는 `growthCheck` 없이 지금처럼).
- 오늘 첫 브리핑 본문을 내보낼 때(168~169줄 경로, 이어 가기 경로 아님) 세션 id가 있으면 `writeBriefingPending(statePaths({app, session, artifactDir}).briefing, {app, session, expect})`. `expect.openMemos` = `loadWorkMemos(projectDir)`의 열린 메모(`status === 'open'`)가 하나라도 있으면 참(실패하면 거짓). `expect.researchDue` = check가 없으면 `null`, 있으면 `!(check.briefing?.studioImportToday ?? check.studioImportToday)?.done`. `expect.researchKeyword` = `researchDue === true`면 `(check.briefing?.studioResearchKeywords ?? check.studioResearchKeywords)` 첫 값, 없으면 `'영어 발음'`(`studioResearchRelayLine`과 같은 기본값), 아니면 `null`. `BRIEFING_NO_SYNC === '1'`이고 `REPORT_STATE_DIR`가 없으면 쓰지 않는다.

### `scripts/growth-rules.mjs`
- `buildBriefingContext(check, nextActions = [], handoffNote = null, {checkError = null} = {})`. 439줄 문장을 `막힌 곳 점검이 실패했다${checkError ? `(이유: ${checkError})` : ''}. 재료(7일 추이·최근 영상·조사탭 1단계 요청문)를 받으려면 npm run briefing -- --force 를 실행한다.`로.

### `scripts/briefing.mjs`
- 브리핑 본문을 다 만든 뒤 `--force`일 때 `writeBriefingPending(join(stateBaseDir(), ANY_BRIEFING_PATH_NAME), {app: null, session: null, expect})`(expect는 시작 훅과 같은 방식, 그 파일이 가진 check 값으로). check 변수를 못 찾으면 `researchDue: null`.

### 지침 문서 `00-autonomous-briefing.md`
- 38줄: `` `session-briefing-hook.mjs`(두 AI 모두 대화 시작 훅, 제미나이는 `--agy`)가 … 공급한다. 시작 훅 재료가 없거나 대표님이 브리핑을 부르면 어느 AI든 `npm run briefing -- --force`로 다시 모은다.`` 로(앞뒤 문장 뜻은 그대로).
- 53줄 괄호: `(두 AI 모두 시작 훅이 붙여 줌)`.
- 124줄: `- **원샷 수집 우선**: 재료는 대화 시작 훅이 한 번에 모은다. 재료가 없거나 다시 모아야 하면 \`npm run briefing -- --force\` 한 번으로 받는다. 같은 데이터를 5~10번 나눠 읽지 않는다.`
- 3절 첫 문단 끝에 한 줄: `- **답이 끝날 때 검사(2026-12-11 묶음 4)**: 두 AI의 멈춤 훅(\`scripts/report-check.mjs\`)이 위 규칙이 이미 반드시 넣으라고 한 것(시작 문구·기준 시각, 열린 메모, 7일 추이, 조사탭 1단계 요청문과 필터)만 보고, 빠지면 빠진 것만 한 번 되돌린다. 나머지 구성은 자유.`
- 지침 시험(`briefing-playbook-guard.test.mjs`)이 바꾸는 문장을 지키고 있으면 시험 기대값도 같은 뜻으로 고친다(④ 참고).

### 짝 장부 행
- `report-turn-start`: purpose `요청이 들어올 때 작업 폴더 상태를 적어 두기(답이 끝날 때 보고 틀 검사용, 묶음 4-2)`, claude `{"mode":"same","event":"UserPromptSubmit","script":"scripts/report-check.mjs","args":"--turn-start","timeout":10}`, gemini `{"mode":"same","name":"report-turn-start","event":"PreInvocation","script":"scripts/report-check.mjs","args":"--turn-start --agy","timeout":10}`.
- `report-check`: purpose `답이 끝날 때 브리핑·작업 보고 틀에서 빠진 것을 한 번 되돌리기(묶음 4-2)`, claude `{"mode":"same","event":"Stop","script":"scripts/report-check.mjs","args":"--stop","timeout":15}`, gemini `{"mode":"same","name":"report-check","event":"Stop","script":"scripts/report-check.mjs","args":"--stop --agy","timeout":15}`.
- `briefing-path` 두 칸 `how`: 클로드 `대화 시작 훅이 재료를 모은다. 재료가 없거나 대표님이 부르면 npm run briefing -- --force(묶음 4-1)`, 제미나이 `대화 시작 훅이 --agy로 같은 재료를 모은다. 재료가 없거나 대표님이 부르면 npm run briefing -- --force(묶음 4-1)`.

## ③ 끝단 시험과 통과 기준
`scripts/tests/report-check.test.mjs`(임시 폴더·임시 git 저장소만, `REPORT_STATE_DIR`를 임시 폴더로):
1. `checkBriefing`: 네 항목 다 있는 클로드식 브리핑 예시 → missing 0 / 조사탭 요청문 빠짐 → 그 항목만 / 오늘 키워드 다름 → missing / 시작 문구 빠짐 → missing / `openMemos:false`면 메모 안 봄 / `researchDue:false`·`null`이면 조사탭 안 봄.
2. `checkWorkReport`: 세 칸 다 있음 → 0 / 하나씩 빠짐 → 그 칸만.
3. `readGeminiLastAnswer`: 임시 `transcript.jsonl`에 USER_INPUT → PLANNER_RESPONSE(내용 있음, 이전 턴) → USER_INPUT → PLANNER_RESPONSE(`tool_calls`만) → GENERIC → PLANNER_RESPONSE(내용 있음) → 마지막 답만 / 마지막 USER_INPUT 뒤 답 없음 → null / 깨진 줄 섞여도 됨 / `<truncated 4023 bytes>` 들어간 답 → `truncated:true`, 이때 가운데 항목(메모·7일)은 unknown, 시작 문구·조사탭은 그대로 missing.
4. `readClaudeLastAnswer`: 임시 클로드 기록(user 문자열 → assistant text·tool_use → user tool_result → assistant text) → 마지막 요청 뒤 text들.
5. `decideStop`: 브리핑 표시 + 빠진 답 → block, message에 빠진 항목 이름 / `stopActive` → pass / `agentId` → pass / 제미나이 `terminationReason:'MAX_TOKEN_BUDGET_EXCEEDED'` → pass / `turn.bouncedAt` 있음 → pass / 파일 바뀜 + 칸 없음 → block / 파일 바뀜 + 마지막 줄 `?` → pass / 요청이 `브리핑 생략하고 묶음 4 해` → 브리핑 검사 안 함.
6. `snapshotTree`·`filesChanged`·`aiCommitsSince`(임시 git 저장소): `data/x.json`·`knowledge/handoff/auto/P.md`만 바뀜 → 안 바뀐 것 / `scripts/a.mjs` 바뀜 → 바뀜 / `Co-Authored-By:` 있는 커밋 1개 → 1, 서명 없는 커밋 → 0.
7. 명령 줄 끝단(자식 프로세스로 `scripts/report-check.mjs` 실행, `env: {...process.env, REPORT_STATE_DIR: tmp}`):
   - 클로드: `--turn-start`에 `{"session_id":"t1","prompt":"x"}` → 출력 없음, turn 파일 생김 / 브리핑 표시를 `writeBriefingPending`으로 써 두고 `--stop`에 `{"session_id":"t1","stop_hook_active":false,"last_assistant_message":"안녕하세요"}` → 출력 JSON `decision:"block"`, 종료 0, 브리핑 표시 파일 지워짐 / 같은 입력으로 `--stop` 다시 → 출력 없음(한 번만).
   - 제미나이: `--turn-start --agy`에 `invocationNum:1` → 출력 `{}`, turn 파일 안 생김 / `invocationNum:0` → `{}`, 생김 / 임시 transcript + 브리핑 표시로 `--stop --agy` → `{"decision":"continue",...}` / 잘 쓴 답이면 `{}`.
   - 깨진 입력(`not json`)으로 `--stop` → 출력 없음, 종료 0.
- `growth-rules.test.mjs` 추가: `buildBriefingContext(null, [], null, {checkError: '시간 초과(20초)'})`에 `npm run briefing -- --force`와 `시간 초과` 있고 `npm run growth-check 를 직접`은 없음 / `runGrowthCheckWithRetry`: 첫 번째 실패·두 번째 성공 → `attempts:2`, check 있음 / 둘 다 실패 → `error`는 두 번째 것 / `pickCheckWithCache`: 어제 저장한 마지막 재료 → `studioImportToday` 지워지고 warning에 `npm run briefing -- --force` / 오늘 저장 → 남음 / 둘 다 없음 → check null.
- 시작 훅 끝단: `BRIEFING_NO_SYNC=1`, `REPORT_STATE_DIR=<임시>`, 입력 `{"source":"startup","session_id":"t9"}`로 `session-briefing-hook.mjs` 실행 → `<임시>/ihm-briefing-pending-t9.json`에 `expect`의 세 칸이 있음. `REPORT_STATE_DIR` 없이 돌리면 표시 파일을 안 씀(기존 시험 그대로 통과).
- 짝 장부: `node scripts/ai-pair-ledger.mjs --check` → `두 설정 일치`.

**통과 기준(전부)**: `npm test` → `fail 0`, pass는 지금(1603)보다 많음 / `node scripts/ai-pair-ledger.mjs --check` 통과 / `git diff --stat`에 ② 밖 파일 없음(시작 전부터 바뀐 파일 `.env.example`·`data/…`·`knowledge/handoff/auto/…`·`knowledge/workflow-map/…` 제외) / 손으로 한 번: `echo '{"session_id":"manual","stop_hook_active":false,"last_assistant_message":"hi"}' | node scripts/report-check.mjs --stop` → 출력 없음·종료 0·1초 안.

## ④ 멈추고 위 모델에 넘길 조건
- `briefing-playbook-guard.test.mjs`가 지키는 문장이 이 길 안내의 새 문장과 뜻이 부딪힐 때(같은 뜻으로 기대값만 바꾸는 것은 해도 됨)
- 짝 장부 도구가 `Stop` 이벤트나 같은 이벤트 세 번째 훅을 거부할 때
- 기존 시작 훅 시험(`growth-rules.test.mjs` 165~240줄)이 실패 안내문 한 줄 말고 다른 이유로 깨질 때
- 시작 훅이 표준 입력 읽기에서 멈출 때(시험이 시간 초과)
- `briefing.mjs`에서 check 값을 찾을 수 없어 `expect`를 만들 수 없을 때(그 부분만 빼고 알려 줄 것)
- ② 밖 파일을 고쳐야 할 때

## ⑤ 커밋 서명
구현 보조는 커밋하지 않는다. 메인 커밋: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` + `길 안내: knowledge/handoff/route-slips/2026-12-11-par-4-report-check.md`. 커밋 전 메인이 `node scripts/work-memo.mjs auto-test --zone=session-hook`(시작 훅·두 설정 파일이 위험 구역).

## ⑥ 상대 AI 기능 사실 확인
- **제미나이 멈춤 훅**(공식 안내 `~/.gemini/antigravity/builtin/skills/agy-customizations/docs/hooks.md` 421~469줄): 입력 `executionNum`·`terminationReason`(`NO_TOOL_CALL`이 정상 끝, 그 밖 `MAX_TOKEN_BUDGET_EXCEEDED`·`ERROR`·`USER_CANCELED` 등)·`continuationActive`(이번 턴에 멈춤 훅이 이미 계속시켰으면 참 — 반복 막기용) + 공통 칸(`conversationId`·`transcriptPath`·`artifactDirectoryPath`·`lastUserInput`, 160~180줄). **답 글은 입력에 없다** → 기록 파일에서 읽는다. 출력 `{"decision":"continue","reason"}`이면 멈춤을 막고 `reason`을 시스템 글로 넣어 다시 돈다, 다른 값이면 멈춤. 출력은 엄격히 해석, 틀리면 오류만 남기고 통과(144~158줄). 구조는 matcher 없는 평평한 목록(85~107줄).
- **제미나이 답이 시작될 때 훅**(318~353줄): 모델을 부를 때마다 돈다, `invocationNum` 0이 그 턴 처음. 출력은 정해진 모양만(`{}` 가능).
- **제미나이 기록 실측**(메인, 12/11 이 PC 실제 대화 `3aee628c`·`d5884143`): 마지막 답 = 마지막 `PLANNER_RESPONSE` 줄의 `content`(도구만 부른 줄은 `content` 없이 `tool_calls`). **긴 답은 가운데가 잘려 기록됨**: 앞 약 2048바이트 + `<truncated N bytes>` + 뒤 약 2048바이트(한글 약 680자씩), `truncated_fields:["content"]`. `d5884143`에서 답 81개 중 11개 잘림 → 가운데 항목은 '확인 못 함'으로 두고 되돌리지 않는다.
- **클로드 멈춤 훅**(공식 https://code.claude.com/docs/en/hooks, 12/11 확인): 입력에 `stop_hook_active`, `last_assistant_message`(마지막 답 글 — 기록 파일보다 이것을 쓰라고 권함: 멈춤 때 기록에 마지막 답이 아직 없을 수 있음), `background_tasks`. 막기 `{"decision":"block","reason"}` → 클로드가 `reason`을 받고 계속. 연속 8번 막으면 클로드가 강제로 끝냄. 대표님 중단 때는 안 돈다. API 오류로 끝나면 멈춤 대신 `StopFailure`(이건 묶음 5에서 씀).
- **아직 실전으로 못 본 것(메인이 시험 메모로 남김)**: 제미나이 멈춤 훅이 돌 때 마지막 답이 이미 기록 파일에 써져 있는지 / 제미나이가 `{}` 출력을 오류 없이 받는지 / `continue` 뒤 제미나이가 빠진 것만 덧붙이는지 / 클로드 편집기 창에서 멈춤 훅 되돌림이 실제로 도는지.

## 지도에서 뽑은 것 (자동)
### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs, scripts/tests/data-consumption-map.test.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs, scripts/workflow-map-outputs.mjs, scripts/youtube-analytics-server.mjs … 외 19개
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json, knowledge/wiki-maintenance-state.json, knowledge/data-consumption-map.md, knowledge/workflow-map/discussions.json · 씀 knowledge/workflow-map/README.md
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 … 외 5개
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정, ⑧ 비밀·참고자료·큰 파일·위험 명령 차단

### Y1 매일 수집 (새벽 자동 + 아침 조사탭 수동)
- 방식: 두 갈래: ⚙️ 새벽 1시 자동 실행(작업 예약 IHM-Daily-Growth-Loop) + 🙋 아침 브리핑 때 대표님이 스튜디오 조사탭 6단계 릴레이(AI가 요청문을 불러 주고 결과 파일을 쌓음, 하루 1회) + 🤖 브리핑 때 AI가 네이버 자동완성(로그아웃 크롬, 14일 캐시)
- 승인: 새벽 갈래는 자동(실패 시 아침 브리핑 경고) · 조사탭 갈래는 대표님 손작업(브리핑 지침 1순위 "조사탭 데이터 보충") · 네이버는 보안문자 뜨면 즉시 멈춤
- 규칙·참고: knowledge/data-consumption-map.md, knowledge/youtube-operations.md, knowledge/playbooks/briefing/00-autonomous-briefing.md, knowledge/playbooks/design-drawer-policy.md
- 스크립트: scripts/daily-loop.mjs, scripts/hub-pending.mjs, scripts/hub-drip.mjs, scripts/growth-check.mjs, scripts/design-drawer.mjs, scripts/import-studio-research.mjs, scripts/pillar1-keywords.mjs … 외 15개
- 데이터: 읽음 data/youtube/studio-metrics.json, data/youtube/baselines.json, data/youtube/audience-countries.json, data/youtube/success-patterns.json, data/youtube/catalog.json, data/keywords/pillar1-keywords.json, data/youtube/competitor-hub-v2/ledger.json … 외 6개 · 씀 data/youtube/analytics-latest.json, data/youtube/studio-metrics.json, data/youtube/studio-first7d.json, data/youtube/studio-ab-tests.json, data/youtube/video-lifetime.json, data/youtube/retention, data/youtube/audience-countries.json … 외 9개
- 검사: 두 갈래 수집(새벽 자동 루프 + 아침 조사탭 6단계 릴레이 + 네이버 자동완성) / 기둥 1·2 신선도 유지 및 2축 성과 되먹임(outcome-feedback) / 지식서랍(📚 대시보드 탭·npm run drawer) 4종 입력·원리 분석·강의·노하우 2층 전체 인사이트(채택 시 자동 투입)·지정 구간 정확 캡처·임시 영상 자동 삭제·공용 상대 경로 안전선·사용 카드 자동 삭제 잠금·이미지/프레임/원본링크 미리보기·카드 선택(최대 3건) 우선 분석 요청
- 지키는 것: 없음

## 메인 대조 뒤 고침 (Opus, 12/11)
- 구현 보고 그대로 채택: `BRIEFING_NO_MARKER`(뒤에서 도는 수집이 세션 모르는 표시를 쓰지 않게)·입력 읽기 2초 상한·시작 훅 끝단 시험을 `report-check.test.mjs`로 옮김·옛 안내문 기대값 1줄 수정.
- 메인이 고친 것 ① **이미 바뀐 상태(M)인 파일을 같은 턴에 또 고치면 '파일 바뀜'을 못 알아챔**(보조가 한계로 보고) → 사진에 바뀐 파일마다 수정 시각(`stamps`)을 넣고 같은 경로의 시각이 다르면 바뀐 것. 옛 사진(시각 없음)은 글자만 비교. 시험 1개 추가.
- 메인이 고친 것 ② **시작 문구를 앞 400자에서만 찾음** → 오늘 첫 대화엔 안내판(묶음 8)을 답 맨 위에 옮겨 쓰므로 시작 문구가 뒤로 밀려 잘못 되돌릴 수 있었음. 1500자까지 보고, 제미나이 잘린 기록은 잘린 자리 앞에 없으면 '확인 못 함'. 시험 1개 추가, 기존 시험 기대값 1개를 같은 뜻으로 바꿈.
- 같은 내용 다른 자리(공통 규칙 1절 9번): `episode-planning/references/00-unblock-and-weekly.md`(양쪽 사본)·`briefing/01-implementation-spec.md` 두 갈래 문장도 한 길로.
- 남은 한계(실전 시험 메모 `test-20261211-5`): 세션 모르는 표시(`npm run briefing -- --force`)는 30분 안에 먼저 멈추는 쪽 AI가 가져간다(두 AI를 동시에 열어 두면 다른 쪽이 가져갈 수 있음).

## 검사 뒤 고침 (메인 Opus, 12/11) — 클로드 새 대화 검사(81c8200a) 지적 1건 + 확인 못 한 것 1건
- **지적 1(설계 탓, 사실 확인)**: 7일 추이를 `/7일/` 한 낱말로 봐서, 열린 메모 글("EP37부터 7일 결과…")만으로 저절로 통과 → 한 줄 안에 기간(7일·지난주·일주일·주간)과 조회·구독이 같이 있어야 추이 줄로 봄. 시험 1개.
- **검사가 확인 못 한 것(메인이 막음)**: 점검을 두 번 돌려 최악 20초×2 + 시작 준비로 시작 훅 60초 상한을 넘을 수 있었음(12/09 97초 초과로 알림이 버려진 자리) → 다시 돌리기는 훅 시작 30초 안에만(최악 약 50초). 시험 1개.
- 검사 도장이 같은 대화에서 두 번 찍힘(검사 대화가 첫 명령을 두 번 돌림) — 같은 대화·같은 모델이라 해는 없음.
