# 길 안내 한 장 · 묶음 1 · 두 통 남은 양 읽기 · 덜 쓴 쪽에 맡기는 규칙 · 맡긴 일 기록과 브리핑 한 줄

- 논의: 2026-12-14-plan-claude-runs-gemini-review
- 단계: S_REVIEW
- 만든 때: 2026-12-14
- 도장: 2026-12-14-split-1-quota-rule.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 왜(대표님 12/14 결정, 논의 `2026-12-14-plan-claude-runs-gemini-review` 묶음 1): 메인 대화 하나에서 설계하고, 구현·검사·조사는 클로드·제미나이 중 **주간 몫을 덜 쓴 쪽**에 맡긴다. 이번 묶음은 그 바닥만: ① 두 통 남은 양 읽기 ② 누구에게 줄지 정하는 순수 함수 ③ 맡긴 일 기록 + 브리핑 한 줄. 제미나이를 실제로 띄우는 길(묶음 2)·한 창 지휘·안내판(묶음 3)은 만들지 않는다.
- 실측(12/14 03:15, 메인이 읽음). `agy usage` 출력은 탭으로 나뉜 줄이다("Remaining" = 남은 비율, 넷째 칸이 빈 줄도 있음):
  ```
  Gemini Models	Weekly Limit Remaining	99%	2026-12-20T11:42:28Z
  Gemini Models	Five Hour Limit Remaining	97%	2026-12-13T22:03:42Z
  Claude and GPT models	Weekly Limit Remaining	50%	2026-12-16T08:56:47Z
  Claude and GPT models	Five Hour Limit Remaining	100%	
  ```
  클로드는 `claude -p … --output-format stream-json --verbose` 출력의 `rate_limit_event` 줄(`utilization` = 쓴 비율, `resetsAt` = 초 단위 유닉스 시각):
  ```
  {"type":"rate_limit_event","rate_limit_info":{"status":"allowed_warning","resetsAt":1797523200,"rateLimitType":"seven_day","utilization":0.8,"overageStatus":"rejected","isUsingOverage":false,"surpassedThreshold":0.75,"unifiedWindows":{"five_hour":{"utilization":0.1,"resetsAt":1797202800,"status":"allowed"},"seven_day":{"utilization":0.8,"resetsAt":1797523200,"status":"allowed_warning","surpassedThreshold":0.75}},"overageEnabled":false},"uuid":"x","session_id":"y"}
  ```
  모든 값은 "쓴 비율(0~1)"로 맞춘다. 제미나이는 `(100 - 남은%) / 100`.
- 나누는 규칙(가설 상수, `SPLIT_RULES` 하나에 모으고 옆에 "가설 · 논의 2026-12-14 계획 값 · 1주 실측으로 조정" 주석):
  - `fiveHourMax: 0.8` — 5시간 창을 80% **넘게** 쓴 쪽은 뺀다(`> 0.8`).
  - `weeklyReserve: 0.25` — 주간 남은 양이 25% **아래**인 쪽은 뺀다(`1 - weekUsed < 0.25`). 한쪽이 떨어지면 다른 쪽이 이어받을 예비 몫.
  - `cacheMaxAgeMs: 10 * 60 * 1000` — 10분 안에 읽은 값은 다시 읽지 않는다.
  - `staleAfterMs: 6 * 60 * 60 * 1000` — 브리핑 줄에서 6시간 넘은 값은 "오래된 값"으로 표시.
  - 상태 `status`가 `rejected`(한도 걸림)면 뺀다. 쓴 비율 둘(5시간·주간)이 모두 null이면 "모름"으로 본다.
  - 일 종류는 `implement`(구현)·`review`(검사)·`research`(조사). 모델은 `knowledge/model-tiers.json`의 그 역할 최소 기준 그대로: `roles[role][engine].families[0]`·`minEffort`(구현: 클로드 `sonnet`·`high` / 제미나이 `hydrogen`·`high`, 검사: 클로드 `opus`·`xhigh` / 제미나이 `neon`·`xhigh`). 조사는 기준표에 역할이 없으니 `family`·`effort`를 `null`로 두고 "모델은 부르는 쪽이 정함"(경쟁 분석 자기 기준, 묶음 3-3에서 합침).
  - 검사는 **구현한 회사의 반대쪽만** 후보다(`implementer` 필수). 반대쪽이 막혔으면 같은 회사로 내려가지 않고 기다림.
  - 쓸 수 있는 후보가 여럿이면 **주간 쓴 비율이 낮은 쪽**, 같으면 5시간 쓴 비율이 낮은 쪽, 그래도 같으면 기본 순서. 회사마다 세는 법이 달라 토큰 수는 비교하지 않고 각자 한도의 비율만 비교한다.
  - 남은 양을 모르는(못 읽은) 후보는 아는 후보가 모두 막혔거나 없을 때만 기본 순서로 고른다. 기본 순서: 구현 클로드→제미나이(지금까지 방식), 조사 제미나이→클로드(경쟁 분석 지금 방식).
  - 다 막혔으면 `engine: null`·`wait: true`·`resumeAt` = 엔진마다 막은 창(들)이 풀리는 시각 중 **늦은** 것, 엔진끼리는 그중 **이른** 것.
- 메인 덮어쓰기: 메인이 규칙과 다른 엔진을 고를 수 있다(예: 제미나이 구현 일꾼이 아직 없어 소네트로). 그때 기록에 `picked`(규칙이 고른 것)·`engine`(실제)·`override: true`·`why`를 남긴다. 숨기지 않는다.
- 쓴 양 해석: 클로드에 맡긴 일의 전후 차이에는 그동안 메인 대화(클로드)가 쓴 양도 섞인다 → 기록 칸 이름은 `delta`, 출력 글에 "메인 포함"이라고 쓴다. 제미나이에 맡긴 일은 메인이 클로드면 섞이지 않는다.
- 클로드 남은 양 읽기는 하이쿠 5.5 아주 작은 호출 1번(도구 없음·저장 안 함). **작업 폴더는 임시 폴더**(`os.tmpdir()`) — 프로젝트 폴더에서 띄우면 시작 훅이 돈다. `agy usage`는 모델 호출이 아니다. 둘 다 임시 폴더에서 창을 숨기고(`windowsHide: true`) 띄운다. 실패·시간 초과는 던지지 않고 `{known: false, error}`.
- 저장 위치: 읽은 값 저장소 `output/ai-split/tanks.json`(PC마다, git에 안 올림 → `.gitignore`에 `output/ai-split/`). 맡긴 일 기록 `data/ai-split/<PC 이름>.jsonl`(git에 올림, PC마다 파일을 나눠 두 PC가 동시에 써도 충돌 없음, 한 줄에 사건 하나 덧붙이기만). PC 이름은 `os.hostname()`.
- 숫자를 손으로 쓰지 않는다: 읽은 값만, 못 읽으면 "모름"(0으로 채우지 않음). 공통 규칙 0번 2항: `scripts/` 수정 → `npm test`, 실패는 실패로 보고.
- 구현 보조는 실제 `claude`·`agy`를 띄우지 않는다(시험은 가짜 실행기만). 커밋·`git add` 하지 않는다. 저장소의 진짜 `output/ai-split/`·`data/ai-split/` 파일은 만들지 않는다(시험은 임시 폴더).

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: 이 길 안내, `scripts/pillar2-competitor-hub.mjs` 40~158줄(지금 쓰는 클로드 사용량 읽기 `parseClaudeRateLimit`·`probeClaudeUsage`·번갈아 쓰기 — 모양만 참고), `scripts/review-run.mjs` 전체(258줄), `scripts/tests/review-run.test.mjs`(가짜 실행기 `fakeSpawn` 모양), `scripts/route-slip.mjs` 148~171줄(`readStamps`·`slipStatus`), `scripts/model-stamp.mjs`의 `loadTiers`, `knowledge/model-tiers.json`, `scripts/blog/write-tech-post.mjs` 56~73줄(`resolveAgyExe`), `scripts/session-briefing-core.mjs` 231~316줄(`decorateBriefingText`), `scripts/tests/ai-pair-ledger.test.mjs` 253~285줄(브리핑 줄 시험 모양), `scripts/workflow-map.mjs` 903~970줄(S_REVIEW).

**바꿀 파일**
1. 새 파일 `scripts/ai-split.mjs` — 내보내기(이름 고정):
   - `SPLIT_RULES`, `TANKS_REL = 'output/ai-split/tanks.json'`, `LEDGER_DIR_REL = 'data/ai-split'`.
   - `parseAgyUsage(text)` → `{gemini, agyOther}`, 각각 `{known: true, fiveHourUsed, weekUsed, fiveHourResetsAt, weekResetsAt}`(시각은 ISO 문자열, 빈 칸이면 null) 또는 그 묶음 줄이 없으면 `{known: false, error}`. 줄은 탭으로 나누고(탭이 없으면 공백 2칸 이상), 첫 칸에 `gemini`가 있으면 제미나이, `claude`·`gpt`가 있으면 `agyOther`(안티그래비티 안 클로드·GPT 몫 — 기록·표시만, 규칙엔 안 씀), 둘째 칸 `weekly` → 주간, `five hour` → 5시간(대소문자 무시). 쓴 비율은 소수 4자리 반올림.
   - `parseClaudeTank(text)` → 마지막 `rate_limit_event` 줄의 `unifiedWindows.five_hour`·`seven_day`에서 `{known: true, fiveHourUsed, weekUsed, fiveHourResetsAt, weekResetsAt, status}`(창 칸이 없으면 바깥 `rateLimitType`(`five_hour`·`seven_day`)·`utilization`·`resetsAt`으로 그 창만 채우고 나머지 null). `status`는 창 하나라도 `rejected`면 `rejected`, 아니면 바깥 `status`. 줄이 없으면 `{known: false, error: '사용량 줄 없음'}`. 깨진 줄은 건너뜀.
   - `probeClaudeTank({exe = findClaudeExe(), spawnImpl = spawn, timeoutMs = 60_000, cwd = os.tmpdir()})` — 인자 `['-p', '--model', 'claude-haiku-5-5', '--output-format', 'stream-json', '--verbose', '--tools', '', '--no-session-persistence']`, 표준 입력 `reply with just ok`, 출력 → `parseClaudeTank`. 프로그램이 없으면 `{known: false, error}`. 던지지 않음. (`findClaudeExe`는 `review-run.mjs`에서 가져온다.)
   - `readAgyTank({exe = resolveAgyExe(), spawnImpl = spawn, timeoutMs = 30_000, cwd = os.tmpdir()})` — 인자 `['usage']` → `parseAgyUsage`. 프로그램 없음·종료 코드 0 아님·시간 초과면 `{gemini: {known: false, error}, agyOther: {known: false, error}}`. 던지지 않음.
   - `readTanks({projectDir, now = new Date(), force = false, readClaude = probeClaudeTank, readGemini = readAgyTank, rules = SPLIT_RULES})` → `{claude, gemini, agyOther}`, 값마다 `readAt`(ISO). 저장소에 `cacheMaxAgeMs` 안 값이 있고 `force`가 아니면 그 엔진은 읽지 않는다. 읽을 것들은 나란히. `readClaude`·`readGemini`가 던지면 그쪽만 `{known: false, error}`. 결과를 저장소에 쓴다(폴더 없으면 만듦).
   - `readTanksCache(projectDir)`(파일 없거나 깨지면 null), `updateTankCache(projectDir, engine, tank, now = new Date())`(그 엔진 값만 바꿔 씀).
   - `tankState(tank, rules = SPLIT_RULES)` → `{state: 'ok'|'blocked'|'unknown', why, resumeAt}`.
   - `pickEngine({role, tanks, implementer = null, tiers, rules = SPLIT_RULES})` → `{role, engine, family, effort, label, wait, reason, resumeAt, candidates: [{engine, state, why}]}`. `reason`은 한국어 한 줄(예: `구현 → 제미나이: 클로드 주간 80% 씀(예비 25% 아래) · 제미나이 주간 1%`). `label`은 구현이면 `tiers.implementer[engine].label`, 검사면 제미나이 `tiers.reviewer['claude-out'].label`·클로드 `tiers.reviewer['gemini-out'].label`, 조사면 `'모델은 부르는 쪽이 정함'`. 역할이 셋 밖이거나, 검사인데 `implementer`가 `claude`·`gemini`가 아니면 던진다.
   - `startDelegation({projectDir, role, task, implementer, engine, why, slip, tanks, tiers, now = new Date(), pc = os.hostname()})` → 규칙으로 고르고(`engine`을 주면 덮어쓰기), 기다림인데 덮어쓰기도 없으면 기록하지 않고 `{recorded: false, pick}`. 기록하면 한 줄 `{type: 'start', id, at, pc, role, task, slip, implementer, picked, engine, family, effort, override, why, before: {claude: {fiveHourUsed, weekUsed}, gemini: {fiveHourUsed, weekUsed}}}`(모르는 값 null) → `{recorded: true, id, pick, entry}`. 덮어쓴 엔진의 `family`·`effort`도 기준표에서 채운다. `id`는 `split-YYYYMMDD-HHMMSS-xxxx`(한국 시각, 끝 4자리 무작위 16진수).
   - `endDelegation({projectDir, id, tanks, result = 'ok', turns = null, now = new Date(), pc = os.hostname()})` → 시작 줄을 모든 PC 파일에서 찾고(없거나 이미 끝났으면 던짐) `{type: 'end', id, at, pc, minutes(시작부터, 소수 1자리), result, turns, after: {<그 엔진>: {fiveHourUsed, weekUsed}}, delta: {fiveHourUsed, weekUsed}}`(after − before, 소수 4자리, 한쪽이 null이면 null)를 **이 PC 파일**에 덧붙인다.
   - `recordDelegationRun({projectDir, role, task, implementer, engine, family, effort, picked, why, slip, before, after, minutes, turns, result, session, now, pc})` → 시작·끝 두 줄을 한 번에(검사 띄우기처럼 끝난 뒤 함께 적을 때). `minutes`를 주면 그 값.
   - `loadLedger(projectDir)` → `[{id, start, end}]`(폴더의 모든 `*.jsonl`, 깨진 줄 건너뜀, 시작 시각 순).
   - `splitBriefingLine({projectDir, now = new Date(), tiers})` → 저장소·기록만 읽는다(**아무것도 띄우지 않음**, `tiers`가 없으면 `loadTiers`로 읽고 못 읽으면 규칙 화살표 부분만 뺌). 둘 다 없으면 `''`. 모양: `⚖️ 두 통(12/14 03:15 읽음): 클로드 주간 80%·5시간 10% 씀(예비선 아래) · 제미나이 주간 1%·5시간 3% 씀 → 새 구현은 제미나이 · 최근 7일 맡긴 일 2건(클로드 1·제미나이 1, 덮어쓰기 1)`. 막힘 표시는 `(예비선 아래)`·`(5시간 80% 넘음)`·`(한도 걸림)`. 모르는 엔진은 `클로드 모름`. 읽은 때가 6시간 넘었으면 끝에 ` · 오래된 값 — npm run split -- status로 다시 읽기`. 다 막힘이면 `→ 둘 다 막힘, MM/DD HH:MM까지 기다림`. 기록만 있고 저장소가 없으면 `⚖️ 두 통 모름 · 최근 7일 맡긴 일 …`. 기록 0건이면 맡긴 일 부분은 `최근 7일 맡긴 일 0건`. 시각은 한국 시각.
   - 명령 줄(`node scripts/ai-split.mjs <명령>`, 직접 실행일 때만):
     - `status [--fresh]` → 두 통 각 한 줄(쓴 비율·풀리는 시각·막힘 이유) + 안티그래비티 안 클로드·GPT 한 줄 + 지금 고르면 구현·조사·검사(구현자 클로드일 때·제미나이일 때) 각 한 줄. `--fresh`면 10분 안 값도 다시 읽음.
     - `pick --role=<implement|review|research> [--implementer=claude|gemini]` → `reason` 한 줄 + 엔진·모델·강도. 기다림이면 종료 코드 1.
     - `start --role=<…> --task="…" [--implementer=…] [--engine=claude|gemini --why="…"] [--slip=<길 안내>]` → 기록 id와 고른 엔진·이유. `--engine`이 있는데 `--why`가 없으면 거절(종료 코드 1). 기다림이고 덮어쓰기 없으면 기록하지 않고 1.
     - `end <id> [--result=ok|fail]` → 남은 양을 **새로 읽어**(`force`) 끝 줄을 쓰고 `n분 · 클로드 주간 80%→82%(+2%p, 메인 포함)` 같은 한 줄.
     - `list [--days=7]` → 최근 기록 한 줄씩.
     - 그 밖 → 명령 목록, 종료 코드 1.
2. `scripts/review-run.mjs` — `runReview` 옵션에 `readTanksImpl = readTanks`, `now = () => new Date()`를 더한다.
   - 검사 차례·프로그램 확인 뒤, 띄우기 전: 도장 파일의 마지막 `role: 'implement'` 도장의 `app`을 구현자로 본다. `readTanksImpl({projectDir})`(던지면 null). 구현자와 남은 양이 있으면 `pickEngine({role: 'review', implementer, tanks, tiers})` → `나누는 규칙: <reason>` 한 줄. 고른 엔진이 클로드가 아니면 `⚠ 규칙상 이 검사는 <제미나이|기다림> 차례입니다 — 제미나이 검사 띄우기(묶음 2-1) 전까지는 메인 판단으로 클로드 검사를 띄웁니다` 한 줄. **막지는 않는다**(묶음 2-1에서 띄우는 쪽이 고르게 됨). `--dry-run`에서도 이 줄을 낸다.
   - 흐름 줄을 읽을 때 `rate_limit_event`가 든 마지막 줄을 기억하고, 끝난 뒤 `parseClaudeTank`로 읽어 `known`이면 `updateTankCache(projectDir, 'claude', …)`.
   - 바뀐 파일 비교 **다음에** `recordDelegationRun`: `role: 'review'`, `engine: 'claude'`, `family: 'opus'`, `effort: 'xhigh'`, `task: '검사 <길 안내 파일 이름>'`, `slip`, `implementer`, `picked`, 덮어쓰기면 `why: '제미나이 검사 띄우기(묶음 2-1) 전 — 메인 판단'`, `before`(띄우기 전 값), `after: {claude: 흐름 값}`, `minutes`·`turns`(흐름 `result`), `result`(성공이면 `ok`, 아니면 `fail`), `session` → `맡긴 일 기록: <id>` 한 줄. 기록 실패는 한 줄 알리고 넘어간다(검사 종료 코드 그대로). `--dry-run`은 기록하지 않는다.
   - 파일 머리 주석에 한 줄: 나누는 규칙·맡긴 일 기록은 `scripts/ai-split.mjs`.
3. `scripts/session-briefing-core.mjs` `decorateBriefingText` — `splitBriefingLine({projectDir})`(try/catch, 실패면 빈 줄)을 만들고 `assemble`에서 **가장 먼저**(`unmovedLine`보다 앞) `insertAfterFirstLine`해 덧붙인 줄 무리의 맨 아래에 오게 한다. 길이 압축 5단계(4단계 뒤)로 그래도 넘치면 이 줄을 뺀다. 기존 순서·압축 1~4단계는 그대로.
4. `scripts/workflow-map.mjs` S_REVIEW — `scripts`의 `review-run.mjs` 줄 바로 다음에 `{path: 'scripts/ai-split.mjs', label: '두 통(클로드·제미나이) 남은 양 읽기·덜 쓴 쪽에 맡기는 규칙·맡긴 일 기록(npm run split, 묶음 1)'}`, `dataOutputs`에 `{path: 'data/ai-split/', label: '맡긴 일 기록(PC별, 누가·무슨 일·몇 분·전후 남은 양)', optional: true}`, `checks` 끝(14일 주기 줄 앞)에 `'두 통 나누기 규칙(5시간 80%·주간 예비 25%·검사는 구현 반대 회사·모르면 기본 순서) 시험(ai-split.test.mjs)'`.
5. `package.json` — `scripts`의 `"review-run"` 줄 바로 다음에 `"split": "node scripts/ai-split.mjs"`, `test` 목록 끝에 `scripts/tests/ai-split.test.mjs`.
6. `.gitignore` — 끝에 `# 두 통 남은 양 읽은 값(PC마다 10분 저장소 · 2026-12-14 묶음 1)` 줄과 `output/ai-split/` 줄.
7. 시험: 새 파일 `scripts/tests/ai-split.test.mjs`(브리핑 줄 시험 포함 — 임시 폴더 `projectDir`로 `decorateBriefingText` 호출), `scripts/tests/review-run.test.mjs`(기존 `runReview` 호출에 가짜 `readTanksImpl`을 넘기고 새 시험 추가 — 기존 기대값은 바꾸지 않음).

**건드리면 안 되는 파일**: `scripts/pillar2-competitor-hub.mjs`(경쟁 분석 번갈아 쓰기는 묶음 3-3에서 합침 — 이번엔 읽기만), `scripts/model-stamp.mjs`·`scripts/model-gate.mjs`·`scripts/model-board.mjs`(도장·안내판은 묶음 2-2·3-2), `scripts/route-slip.mjs`, `knowledge/model-tiers.json`, `scripts/session-briefing-hook.mjs`, `CLAUDE.md`·`AGENTS.md`·`.agents/`(문서는 메인이 고침), `knowledge/workflow-map/discussions.json`, 대시보드 서버, `~/.gemini`·`~/.claude` 아래 파일.

## ③ 끝단 시험과 통과 기준
1. `parseAgyUsage`: ①의 실측 4줄 → 제미나이 주간 0.01·5시간 0.03·주간 풀림 `2026-12-20T11:42:28.000Z`, `agyOther` 주간 0.5·5시간 0·5시간 풀림 null. 빈 글·엉뚱한 글 → 둘 다 `known: false`. 탭 대신 공백 여러 칸이어도 같은 값.
2. `parseClaudeTank`: ①의 실측 줄 → 5시간 0.1·주간 0.8·주간 풀림 `2026-12-17T16:00:00.000Z`·상태 `allowed_warning`. 줄이 여러 개면 마지막 줄. 창 하나가 `rejected`면 상태 `rejected`. 줄 없으면 `known: false`.
3. `pickEngine` 표 시험(실제 `knowledge/model-tiers.json`을 읽어서): ① 지금 실측(클로드 주간 0.8·5시간 0.1, 제미나이 주간 0.01·5시간 0.03) 구현 → 제미나이, `reason`에 `예비` ② 둘 다 여유(클로드 주간 0.3, 제미나이 0.5) 구현 → 클로드 ③ 주간 같으면 5시간 낮은 쪽 ④ 클로드 5시간 0.85 → 클로드 빠짐 ⑤ 5시간 정확히 0.8 → 안 빠짐, 주간 정확히 0.75 → 안 빠짐 ⑥ 검사·구현자 클로드 → 후보는 제미나이뿐, 제미나이가 막혔으면 클로드로 안 내려가고 `wait: true`·`resumeAt` ⑦ 검사·구현자 제미나이 → 클로드 ⑧ 둘 다 막힘(클로드 주간 0.9·풀림 A, 제미나이 5시간 0.9·풀림 B, A > B) → `engine: null`·`wait: true`·`resumeAt` = B ⑨ 클로드 막힘·제미나이 모름 → 제미나이(`reason`에 `모름`) ⑩ 둘 다 모름 → 구현은 클로드, 조사는 제미나이 ⑪ 클로드 `status: 'rejected'` → 빠짐 ⑫ 구현 클로드 `sonnet`·`high`, 구현 제미나이 `hydrogen`·`high`, 검사 제미나이 `neon`·`xhigh`, 검사 클로드 `opus`·`xhigh`, 조사 null·null ⑬ 역할 엉뚱함·검사인데 구현자 없음 → 던짐.
4. `readTanks`(가짜 읽기·임시 폴더·`now` 주입): 첫 호출 두 읽기 1번씩 → 저장소 생김 → 5분 뒤 다시 부르면 읽기 0번 → 11분 뒤면 다시 읽음 → `force`면 바로 읽음 → 한쪽 읽기가 던져도 그쪽만 `known: false`, 다른 쪽은 값.
5. `probeClaudeTank`·`readAgyTank`(가짜 `spawnImpl`): 인자 목록이 위와 같고 `cwd`가 프로젝트 폴더가 아님. 시간 초과·실행 오류·종료 코드 0 아님·프로그램 없음 → 던지지 않고 `known: false`.
6. 맡긴 일 기록(임시 폴더): `startDelegation`(실측 값, 구현) → 제미나이·`override: false`·`family: 'hydrogen'`; `engine: 'claude', why` → `picked: 'gemini'`·`override: true`·`family: 'sonnet'`; 기다림+덮어쓰기 없음 → 기록 안 함; `endDelegation` → 분 수, `delta.weekUsed`(0.8→0.82면 0.02), 이미 끝난 id·없는 id → 던짐; 다른 PC 파일의 시작 줄도 찾고 끝 줄은 이 PC 파일에; `loadLedger`가 두 PC 파일을 합치고 깨진 줄은 건너뜀; `recordDelegationRun`은 두 줄.
7. `splitBriefingLine`·`decorateBriefingText`(임시 폴더): 저장소·기록이 없으면 줄 없음(기존 브리핑 그대로); 실측 값 저장소 → `⚖️ 두 통(`·`클로드 주간 80%`·`예비선 아래`·`→ 새 구현은 제미나이`가 든 줄이 덧붙은 줄 무리 안에 있고 첫 줄은 그대로; 7시간 전 값 → `오래된 값`; 8일 전 기록은 `최근 7일` 수에 안 셈; 저장소 파일이 깨져도 브리핑은 나감.
8. `review-run`: 기존 시험 모두 통과(가짜 `readTanksImpl` 인자만 더함). 새 시험: 구현 도장 `app: 'claude'`·가짜 남은 양(클로드 주간 0.8) → 출력에 `나누는 규칙:`과 `⚠ 규칙상 이 검사는 제미나이 차례`가 있고 그래도 띄움(종료 0); 가짜 흐름에 ①의 `rate_limit_event` 줄을 넣으면 끝난 뒤 임시 폴더 `data/ai-split/<PC>.jsonl`에 `role: 'review'`·`engine: 'claude'`·`after.claude.weekUsed: 0.8`이 든 시작·끝 두 줄, `output/ai-split/tanks.json` 클로드 값 갱신; `--dry-run`은 규칙 줄은 내되 기록 파일 없음; `readTanksImpl`이 던져도 검사 결과 그대로.
9. `node --check scripts/ai-split.mjs`, `npm test` 실패 0. (메인이 함) 실제 1회: `npm run split -- status --fresh`가 진짜 두 통 값을 읽고, `splitBriefingLine`이 그 값으로 줄을 내는지.

## ④ 멈추고 위 모델에 넘길 조건
- 기존 `review-run`·브리핑(`ai-pair-ledger`·`ai-parity`) 시험의 **기대값**을 바꿔야만 통과할 때(가짜 남은 양 넘기기 같은 호출 인자 추가는 허용).
- `knowledge/model-tiers.json`의 모양이 이 길 안내와 달라 `family`·`effort`를 위처럼 못 뽑을 때.
- 이 길 안내에 없는 파일을 바꿔야 할 때(특히 `pillar2-competitor-hub.mjs`·`model-gate.mjs`·`session-briefing-hook.mjs`).
- ③-3의 줄 둘이 서로 모순돼 둘 다 맞출 수 없을 때. 고치지 말고 무엇이 막혔는지만 보고한다.

## ⑤ 커밋 서명
- 구현 보조는 커밋하지 않는다. 메인(Opus)이 대조·실제 1회 뒤 커밋: 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-14-split-1-quota-rule.md` 줄, 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. 검사·브리핑 구역(`review-run.mjs`·`session-briefing-core.mjs`)을 바꾸므로 메인이 `node scripts/work-memo.mjs auto-test`로 실전 시험 메모를 건다.
- 검사는 이번에 **제미나이**가 한다(대표님 12/14 결정: 클로드 주간 80% 씀 → 묶음 2-2·2-1을 만든 뒤 그 첫 실전으로). 그 전까지 이 길 안내는 구현 도장 상태로 열어 둔다.

## ⑥ 상대 AI 기능 사실 확인
- 제미나이 명령줄 `~/.gemini/bin/agy.exe`(1.5.30). 12/14 03:15 이 PC에서 `agy usage` 실제 출력 확인(①의 4줄). 편집기와 로그인을 같이 써서 따로 로그인할 필요 없음. `agy usage`는 모델을 부르지 않는다.
- 클로드 프로그램은 명령 경로에 없고 편집기 확장 안(`…/anthropic.claude-code-<판>-win32-x64/resources/native-binary/claude.exe`)에 있다 — `review-run.mjs`의 `findClaudeExe`를 그대로 쓴다. 12/14 03:15 하이쿠 호출 1번(임시 폴더에서)으로 `rate_limit_event`에 5시간·주간이 둘 다 나오는 것 확인.
- 두 PC가 같은 계정 한도를 같이 쓴다 → 남은 양은 계정 값이라 어느 PC에서 읽어도 같다. 맡긴 일 기록만 PC별 파일.
- 제미나이가 메인일 때도 `npm run split -- status`로 두 통을 볼 수 있고, 브리핑 줄은 공용 `decorateBriefingText`라 두 AI가 같다. 제미나이가 클로드를 부르는 길은 이번 범위 밖(약관 확인 전).

## 지도에서 뽑은 것 (자동)
### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs, scripts/tests/data-consumption-map.test.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs, scripts/workflow-map-outputs.mjs, scripts/youtube-analytics-server.mjs, scripts/open-dashboard.mjs, scripts/work-memo.mjs, scripts/owner-comment-watch.mjs, scripts/owner-write-push.mjs, scripts/session-briefing-hook.mjs, scripts/session-briefing-core.mjs, scripts/briefing.mjs, scripts/handoff-auto.mjs, scripts/safe-pull.mjs, scripts/git-lock.mjs, scripts/pc-sync.mjs, scripts/pc-setup.mjs, scripts/ensure-pip-tool.mjs, scripts/loop-report.mjs, scripts/growth-rules.mjs, scripts/repair-records.mjs, scripts/stage-history.mjs, scripts/model-stamp.mjs, scripts/route-slip.mjs, scripts/review-run.mjs, scripts/model-gate.mjs, scripts/report-check.mjs, scripts/agy-compact-watch.mjs, scripts/ai-pair-ledger.mjs, scripts/work-note.mjs, scripts/agent-concurrency-guard.mjs
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json, knowledge/wiki-maintenance-state.json, knowledge/data-consumption-map.md, knowledge/workflow-map/discussions.json · 씀 knowledge/workflow-map/README.md
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 / 클로드·제미나이 4대 감시 훅·시작 브리핑 7기능 동일성 및 제미나이 커밋 1회 검수 알림(ai-parity.test.mjs) / 메모·아이디어 마감↔논의 과정·지도 5대 판 유기적 자동 연동 및 저장 전 일치 잠금(work-memo.mjs · commit-guard.mjs) / 실전 확인 3갈래(real·pending·unit-is-real) 강제 및 서버·훅·루프·실행기 단위시험 단독 완료 차단(checkDecisionVerify) / 새 논의 초기 대화 맥락 코멘트 누락 차단(commit-guard.mjs) / 14일 주기 위키 정리 도래 확인
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정, ⑧ 비밀·참고자료·큰 파일·위험 명령 차단
