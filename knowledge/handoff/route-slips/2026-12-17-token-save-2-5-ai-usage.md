# 길 안내 한 장 · 토큰 절약 2-5: 두 AI 사용량 분석기(ai-usage)

- 논의: 2026-12-17-chat-token-save
- 단계: S_REVIEW
- 만든 때: 2026-12-17
- 도장: 2026-12-17-token-save-2-5-ai-usage.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 배경: 12/17 대표님 "토큰 소모가 너무 많다" → 임시 스크립트로 두 AI의 7일 대화 기록을 재서 원인을 찾았다(클로드 7일 2,643번 부름 · 다시 읽기 몫 64%, 그중 62%가 대화 20만 토큰을 넘은 뒤 · 새 대화 첫 호출 약 7만 3천 · 도구 2,447번 중 기록용 명령 960번(39%) / 제미나이 채팅창 대화 2개가 대화 크기 합의 89%). 묶음 1~3으로 고친 효과를 **12/24에 같은 잣대로 12/10~12/16과 비교**하려면 분석기를 저장소 명령으로 남기고, 기준값을 오늘 파일로 저장해 둬야 한다(대화 기록은 PC에만 있고 오래되면 지워질 수 있음).
- 이름에 `token`을 넣지 않는다(`isRiskPath`가 위험 코드로 본다). 파일 `scripts/ai-usage.mjs`, 명령 `npm run ai-usage`.
- 읽기만 한다: 대화 기록 파일·제미나이 DB를 절대 쓰거나 지우지 않는다(SQLite는 `readOnly: true`). 외부로 아무것도 보내지 않는다.
- 숫자는 기록에 있는 값만 센다. 못 읽은 값은 0으로 채우지 않고 `null`로 둔다(성과 숫자 진실성 원칙과 같다). "가중 토큰"은 요금이 아니라 **값 비율로 어림한 비교용 숫자**임을 출력에 밝힌다.
- 날짜는 한국 시각(UTC+9) 기준 날짜로 자른다. `--from`·`--to`는 그 날짜를 포함한다.

### 클로드 쪽 (`~/.claude/projects/<프로젝트 이름>/`)
- 프로젝트 이름 = 저장소 절대 경로에서 영문·숫자가 아닌 글자를 모두 `-`로 바꾼 것(이 PC: `c--Users-yunyo--gemini-antigravity-ide-scratch-ihm-easy-english`, 확인함). `--claude-dir=<폴더>`로 바꿔 끼울 수 있다(시험용).
- 그 폴더 아래 모든 `*.jsonl`(하위 폴더 포함). 경로에 `/subagents/`(윈도우는 `\subagents\`)가 들어 있으면 보조 일꾼 대화, 아니면 메인 대화. 수정 시각이 `--from` 날짜 시작보다 이르면 열지 않는다(빠르게).
- 한 줄씩 JSON으로 읽고(깨진 줄은 건너뜀) `type === 'assistant'`이고 `message.usage`가 있는 줄을 **한 번의 부름**으로 센다. 같은 파일 안에서 `message.id`가 같으면 한 번만(한 답이 여러 줄로 나뉘어 저장된다). `timestamp`의 한국 날짜가 기간 밖이면 뺀다. 토큰 합(`input_tokens + cache_creation_input_tokens + cache_read_input_tokens + output_tokens`)이 0인 줄(오류·한도 때 붙는 `<synthetic>` 답)은 뺀다.
- 부름마다: 대화 크기 `ctx = input_tokens + cache_creation_input_tokens + cache_read_input_tokens`. 1시간 캐시 쓰기 = `usage.cache_creation.ephemeral_1h_input_tokens`(없으면 0). 가중 토큰 = `input×1 + (캐시쓰기−1시간분)×1.25 + 1시간분×2 + cache_read×0.1 + output×5`.
- 도구 부름: `assistant` 줄의 `message.content` 안 `type === 'tool_use'` 조각을 `id`로 한 번만 센다(그 줄의 `timestamp`가 기간 안일 때). 셸 도구(`Bash`·`PowerShell`)는 `input.command` 글로 갈래를 나눈다 — **기록 명령**: `npm run (memo|split|route|workflow-map|note)` 또는 `scripts/(work-memo|ai-split|route-slip|workflow-map|work-note)\.mjs`가 들어 있으면 그 이름(memo·split·route·workflow-map·note). 그 밖의 셸은 `git`(`\bgit\s`)·`test`(`npm test|node --test`)·`other`. 셸이 아닌 도구는 도구 이름 그대로.
- 압축 횟수: `type === 'system' && subtype === 'compact_boundary'` 줄(기간 안).
- 결과(`claude`):
  - `calls`, `mainSessions`(기간 안 부름이 1번 이상인 메인 파일 수), `subSessions`, `models`(`message.model` → 부름 수)
  - `tokens: {input, cacheWrite, cacheWrite1h, cacheRead, output}`, `weighted`, `rereadShare`(= `cacheRead×0.1 / weighted`, 다시 읽기 몫)
  - `over200k: {calls, callShare, rereadShare}` — `ctx > 200000`인 부름 수, 그 비율, 다시 읽기(`cacheRead×0.1`) 중 그 부름들이 차지한 비율
  - `callsPerMainSession: {median, mean}`
  - `firstCtx: {min, median, max}` — 메인 대화 파일의 **첫 부름이 기간 안인** 것만, 그 첫 부름의 ctx
  - `maxCtx: {median, max}` — 메인 대화별 최대 ctx
  - `compacts`
  - `tools: {total, record, recordShare, byKind: {이름: 수}}`
  - `byDay: {'YYYY-MM-DD': {calls, weighted}}`
  - `topSessions`: 가중 토큰 큰 메인 대화 5개 `{id: 파일 이름 앞 8글자, start: 첫 부름 시각(한국 'MM-DD HH:mm'), calls, maxCtx, weightedShare}`
- 숫자가 하나도 없으면(폴더 없음 포함) `claude: null`.

### 제미나이 쪽 (`~/.gemini/<root>/conversations/*.db`, root는 `GEMINI_BRAIN_ROOTS` = antigravity(채팅창) · antigravity-cli(뒤에서 띄우는 일꾼))
- `scripts/gemini-context.mjs`에 `export function readGeminiConversationTimes(dbPath)` 하나를 **더한다**(다른 함수는 그대로): `steps` 표에서 `idx`가 가장 작은 줄과 가장 큰 줄의 `metadata`(protobuf) 필드 **1 → varint 1번 = 초 단위 시각**(12/17 실측: `m.1.1 = 2026-12-17T03:55:18Z`) → `{start, end}`(밀리초 숫자). 못 읽으면 `null`(예외 모두 null, 읽기 전용, 이미 있는 `walkFields`·`loadSqlite` 재사용).
- 대화 하나 = DB 파일 하나. 대화 시작 시각(`start`, 못 읽으면 파일 만든 시각 `birthtimeMs`)의 한국 날짜가 기간 안인 대화만 센다(대화를 시작 날짜에 통째로 넣는다 — 날짜 경계를 넘는 대화는 시작 날짜 쪽. 출력에 밝힌다). 수정 시각이 `--from` 시작보다 이르면 열지 않는다.
- 대화마다 `readGeminiContextSeries(dbPath)`(이미 있음): 부름 수 = 줄 수, 크기 합 = tokens 합, 첫 부름 크기 = 첫 줄 tokens, 최대.
- 결과(`gemini`): root별 `{conversations, calls, ctxSum, callsPerConversation: {median, mean}, firstCtx: {median}, maxCtx: {median, max}, over200k: {calls, callShare}, top2Share(크기 합이 큰 대화 2개가 전체 크기 합에서 차지한 비율), byDay: {날짜: {calls, ctxSum}}}`. 그 root에 센 대화가 없으면 그 root 값은 `null`. `--gemini-home=<폴더>`로 집 폴더를 바꿔 끼울 수 있다(시험용, 기본 `os.homedir()`).

### 명령 (`node scripts/ai-usage.mjs …`, `package.json`에 `"ai-usage": "node scripts/ai-usage.mjs"`)
- 기간: `--from=YYYY-MM-DD --to=YYYY-MM-DD`, 없으면 `--days=N`(기본 7, 오늘 포함 끝 N일). 날짜 모양이 틀리거나 from > to면 한국어 오류 한 줄 + 종료 1.
- 출력(기본): 한국어 15줄 안팎 요약 — 기간·PC 이름 / 클로드: 부름·메인/보조 대화 수·가중 토큰·다시 읽기 몫·20만 넘은 부름 비율과 그 다시 읽기 몫·새 대화 첫 호출 중간값·대화당 부름 중간값·압축 횟수·기록 명령 비율(수/전체)·날짜별 한 줄·큰 대화 3개 / 제미나이: root별 한 줄(대화·부름·크기 합·20만 넘은 비율·큰 대화 2개 몫). 큰 숫자는 `21만`·`2.6백만`처럼 읽기 쉽게. 마지막 줄에 "가중 토큰은 값 비율로 어림한 비교용 숫자(요금 아님) · 제미나이는 대화를 시작 날짜에 통째로 넣음".
- `--json`: 결과 객체를 JSON으로만 찍는다.
- `--save`: 결과를 `data/ai-usage/<from>_<to>.<PC 이름>.json`에 쓴다(PC 이름 = `os.hostname()`, 폴더 없으면 만듦, 2칸 들여쓰기 + 끝 줄바꿈). 모양: `{version: 1, pc, from, to, createdAt(ISO), claude, gemini}`. 쓴 경로를 한 줄 찍는다.
- `--compare=<저장 파일>`: 지금 기간 결과와 저장 파일을 나란히 — 핵심 지표만(클로드: calls·weighted·rereadShare·over200k.callShare·over200k.rereadShare·firstCtx.median·callsPerMainSession.median·compacts·tools.recordShare / 제미나이 root별: calls·ctxSum·over200k.callShare·top2Share) `이름: 전 → 후 (±N%)` 한 줄씩. 비율 지표는 `%p` 차이로. 한쪽이 null이면 `모름`. PC 이름이 다르면 경고 한 줄(대화 기록은 PC마다 따로라 비교가 안 맞음).
- 함수로도 쓸 수 있게 export: `projectSlug(dir)`, `kstDate(msOrIso)`, `classifyShell(command)`, `analyzeClaude({dir, from, to})`, `analyzeGemini({homeDir, from, to})`, `compareUsage(before, after)` → 줄 배열, `runCli(argv, {log, projectDir, now})` → 종료 코드. 파일을 직접 실행할 때만 `runCli`를 부른다(`import.meta.url`과 `process.argv[1]` 비교, 다른 스크립트와 같은 방식).

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: `scripts/gemini-context.mjs`(walkFields·loadSqlite·readGeminiContextSeries) · `scripts/model-stamp.mjs`(GEMINI_BRAIN_ROOTS) · `scripts/tests/gemini-context.test.mjs`(임시 SQLite·protobuf 만드는 법) · `scripts/ai-split.mjs`(runCli·직접 실행 판정 모양)

**바꿀 파일**: `scripts/ai-usage.mjs`(새), `scripts/tests/ai-usage.test.mjs`(새), `scripts/gemini-context.mjs`(readGeminiConversationTimes 더하기만), `scripts/tests/gemini-context.test.mjs`(그 시험 더하기만), `package.json`(scripts에 ai-usage 한 줄)

**건드리면 안 되는 파일**: `scripts/model-stamp.mjs` · `data/ai-usage/` 아래 실제 저장 파일(시험은 임시 폴더만, 기준값 저장은 메인이 한다) · 실제 `~/.claude`·`~/.gemini` 파일 쓰기 · 그 밖의 모든 파일

## ③ 끝단 시험과 통과 기준
1. `node --test scripts/tests/ai-usage.test.mjs scripts/tests/gemini-context.test.mjs` → `fail 0`. 새 시험(모두 임시 폴더, 실제 집 폴더는 안 읽음):
   - 클로드: 임시 폴더에 메인 대화 2개 + `<세션>/subagents/agent-x.jsonl` 1개. ① 같은 `message.id` 두 줄 → 부름 1 ② 기간 밖(한국 날짜 기준 — UTC `2026-12-09T15:30:00Z`는 한국 12/10이라 **안**, `2026-12-16T15:30:00Z`는 한국 12/17이라 **밖**) ③ 토큰 합 0 줄 빠짐 ④ 깨진 JSON 줄 건너뜀 ⑤ ctx 21만 부름 1개 → `over200k.calls` 1, `rereadShare` 손 계산과 같음 ⑥ 가중 토큰 손 계산과 같음(1시간 캐시 포함) ⑦ `firstCtx`는 메인만·첫 부름이 기간 밖인 대화는 빠짐 ⑧ 보조 대화는 `subSessions`로 ⑨ `tool_use` 같은 id 두 번 → 1, `npm run memo -- time-end x`·`node scripts/route-slip.mjs done y`·`node scripts/workflow-map.mjs` → 기록 명령, `git status` → git, `npm test` → test, `Read` → Read ⑩ `compact_boundary` 1 ⑪ 폴더 없음 → null.
   - `classifyShell`: 위 갈래 + `npm run memo-x`처럼 비슷한 이름은 기록 명령이 아님.
   - 제미나이: 임시 집 폴더에 `.gemini/antigravity/conversations/a.db`·`.gemini/antigravity-cli/conversations/b.db`(시험 안에서 `node:sqlite`로 `steps(idx, metadata)`·`gen_metadata(idx, data, size)` 만들고 손으로 만든 protobuf) → root별 대화·부름·크기 합·20만 넘은 비율·top2Share가 손 계산과 같음, 시작 시각이 기간 밖인 대화는 빠짐, `steps` 표가 없으면 파일 만든 시각으로.
   - `readGeminiConversationTimes`: 두 줄 `steps` → `{start, end}` 밀리초 / 표 없음·깨진 metadata·파일 없음 → null.
   - `compareUsage`: 줄 수·`±N%`·`%p`·한쪽 null이면 `모름`·PC 이름 다르면 경고 줄.
   - `runCli`: `--from=2026-12-10 --to=2026-12-09` → 종료 1·한국어 오류 / `--save`가 임시 프로젝트 폴더의 `data/ai-usage/2026-12-10_2026-12-16.<hostname>.json`에 `version: 1` 파일을 씀(`projectDir` 옵션) / `--json` 출력이 `JSON.parse`로 읽힘.
2. `npm test` → `fail 0`.
3. 실전(메인이 한다): `node scripts/ai-usage.mjs --from=2026-12-10 --to=2026-12-16 --save` → 저장 파일이 생기고, 클로드 숫자가 12/17 임시 분석(부름 약 2,600 · 기록 명령 약 39% · 첫 호출 약 7만)과 크게 다르지 않은지 메인이 대조.

## ④ 멈추고 위 모델에 넘길 조건
- 실제 대화 기록 줄 모양이 위 설명과 달라 숫자를 셀 수 없을 때(추측해서 세지 말고 멈춤).
- `gemini-context.mjs`의 기존 함수·기존 시험을 바꿔야만 될 때.
- 바꿀 파일 밖을 고쳐야만 될 때.

## ⑤ 커밋 서명
구현한 모델의 서명(`Co-Authored-By: <Gemini 모델명> (Antigravity) <noreply@google.com>` 또는 클로드) · 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-17-token-save-2-5-ai-usage.md`. 커밋은 메인이 한다.

## ⑥ 상대 AI 기능 사실 확인
- 클로드 대화 기록 줄 모양(`message.id`·`message.usage`의 `cache_creation.ephemeral_1h_input_tokens`·`timestamp`·`subagents/agent-*.jsonl` 위치)은 12/17 이 PC 실제 파일로 확인. 공식 문서에 없는 내부 형식이라 바뀌면 숫자가 `null`/0으로 나오고, 그때는 분석기만 고치면 된다(다른 기능을 막지 않음).
- 안티그래비티 `steps.metadata` 1→1 시각과 `gen_metadata` 1→9→10→1 대화 크기는 12/17 실측 추정(공식 문서 없음).

## 지도에서 뽑은 것 (자동)
