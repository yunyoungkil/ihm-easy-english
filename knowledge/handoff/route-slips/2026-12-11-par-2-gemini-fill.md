# 길 안내 한 장 · 묶음 2 제미나이 보완(답 끝 인수인계·압축 뒤 메모·작업 중 대표님 글·보조 에이전트 동시 막기) + 커밋 서명과 실제 모델 대조 + 첫 도장 막힘

- 논의: 2026-12-11-plan-ai-parity-takeover
- 단계: S_REVIEW
- 만든 때: 2026-12-11
- 도장: 2026-12-11-par-2-gemini-fill.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 왜(대표님 뜻, 논의 묶음 2): 제미나이 앱에는 압축·한도·도구 후 글 넣기 같은 신호가 클로드보다 적다. 못 하는 기능은 **목적으로 짝지어** 다른 길로 같은 일을 하게 하고, 그래도 안 되는 것은 장부에 '해당 없음(이유)'으로 드러낸다. 그리고 12/08 사고(아래 모델이 만든 커밋에 위 모델 서명)를 기계로 막는다.
- 장부가 원본이다: 훅을 붙이거나 바꿀 때는 `knowledge/ai-pair-ledger.json`만 고치고 `npm run ai-pair -- --write`로 `.claude/settings.json`·`.agents/hooks.json`을 다시 만든다. 두 설정 파일을 손으로 고치지 않는다(커밋 검사가 막음).
- 훅은 대화를 막지 않는다: 새 훅·바꾼 훅은 오류가 나도 조용히 끝난다(클로드 출력 없음, 제미나이 `{}`). 막는 것은 두 곳뿐 — 보조 에이전트 3명째(2-4), 서명과 실제 모델이 다른 커밋(2-5).
- 제미나이 출력 모양은 엄격하다(공식 `hooks.md` 144~158줄): 답하기 전·멈춤 훅은 `{}` 또는 `{"injectSteps":[{"systemMessage":{"systemMessage": 글}}]}`만(다른 칸·`metadata`를 넣으면 통째로 무시됨, 12/11 실측). 도구 전 훅은 통과할 때 **아무것도 출력하지 않는다**(`{"decision":"allow"}`는 대표님 확인 단계를 건너뛰게 하므로 쓰지 않는다), 막을 때만 `{"decision":"deny","reason":"..."}`·종료 0.
- 답하기 전 훅(PreInvocation)은 한 답 안에서도 도구를 쓸 때마다 다시 불린다 → 빨리 끝나야 한다. 새 답하기 전 훅은 무거운 모듈을 맨 위에서 불러오지 않고, 할 일이 있을 때만 `await import()`로 부른다.
- 12/11 대표님 결정과 이어진 것: 커밋 서명은 실제로 만든 모델(묶음 8-2 ⑤). 메인이 아래 모델 결과를 커밋하면 두 서명을 다 붙이고, 그중 하나는 **실제로 커밋 명령을 부른 모델**이어야 한다.
- 공통 규칙 0번 2항: `scripts/` 수정 → `npm test`. 실패는 실패로 보고하고 기준을 낮추지 않는다. 구현 보조는 커밋·`git add` 하지 않는다. `AGENTS.md`는 건드리지 않는다(상한 근처).

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: 이 길 안내, `knowledge/ai-pair-ledger.json`, `scripts/ai-pair-ledger.mjs`(`validateLedger`·`buildAgentHooks`, mode는 same·different·na·planned), `scripts/model-gate.mjs`(`parseHookInput`·`defaultReadCurrent`·`decideTool`·`buildGuide`·`runHook`), `scripts/model-stamp.mjs`(`readClaudeCurrent`·`readGeminiCurrent`·`geminiTranscriptPath`·`normalizeModel`·`describeCurrent`), `scripts/handoff-auto.mjs`, `scripts/report-check.mjs`(`statePaths`·`snapshotTree`·`filesChanged`·`aiCommitsSince`·`stateBaseDir`), `scripts/owner-comment-watch.mjs`, `scripts/agent-concurrency-guard.mjs`, `scripts/commit-guard.mjs`(`checkCommitMessage`·`findLowerModelSlipProblems`·`--commit-msg` 갈래 1079~1097줄), `scripts/work-memo.mjs`(`renderWorkMemoHook` 1175줄), `scripts/work-note.mjs`(`openNotes`), `scripts/session-briefing-core.mjs`(`formatAntigravityInject`), 공식 `~/.gemini/antigravity/builtin/skills/agy-customizations/docs/hooks.md`(144~190·252~289·318~420줄).

**바꿀 파일과 할 일** (일 번호 = 논의 단계)

1. **2-1 제미나이 답 끝 자동 인수인계** — `scripts/handoff-auto.mjs`
   - 새 시점 `'turn-end'`: `buildHandoffEntry`에서 `pre-compact`처럼 저장 안 한 파일을 ①칸에 적는다(`답 끝 작업 중 N개(...)`). `formatHandoffRow`의 시점 글은 `turn-end` → `답끝`(압축직전·커밋과 나란히). 옛 기록 읽기(`parseAutoHandoffRows`·`latestAutoHandoff`)가 `답끝` 줄도 읽게 한다.
   - 명령 줄 `--turn-end --agy`: 표준 입력(제미나이 Stop: `terminationReason`·`conversationId`·`transcriptPath`·`artifactDirectoryPath`)을 읽는다. 쓰는 조건 셋을 모두 만족할 때만 `runAutoHandoff('turn-end')`: ① `terminationReason === 'NO_TOOL_CALL'`(정상 끝. 오류·한도는 묶음 5 쪽지가 맡는다) ② 이번 답에서 파일이 바뀜 — `report-check.mjs`의 `statePaths({app:'gemini', session: conversationId, artifactDir})`로 답 시작 사진을 읽고 `filesChanged(시작 사진, snapshotTree(git), aiCommitsSince(git, 시작 사진.at))`가 참. 사진이 없으면 쓰지 않는다 ③ 이 PC에서 마지막 `turn-end` 기록이 10분보다 오래됨(상태 파일 `join(stateBaseDir(), 'ihm-handoff-turn-end-<PC>.json')`의 `at`).
   - 출력은 언제나 `{}` 한 줄, 종료 0. 오류도 삼킨다.
   - 시험이 진짜 저장소를 건드리지 않게 저장소 폴더는 환경 변수 `HANDOFF_AUTO_DIR`(있으면 그 폴더)로 바꿀 수 있게 한다. 상태 폴더는 이미 있는 `REPORT_STATE_DIR`를 따른다.

2. **2-2 제미나이 압축 뒤 메모 다시 보기** — 새 파일 `scripts/agy-compact-watch.mjs`
   - 사실: 제미나이 대화 기록에서 압축은 `"type":"CHECKPOINT"` 줄로 남고, 이 PC 기록 52개 모두 `content`가 `# Resuming from a compaction`으로 시작한다. 가장 큰 기록은 3.4MB.
   - 표준 입력(PreInvocation: `transcriptPath`·`conversationId`·`artifactDirectoryPath`·`invocationNum`)을 읽는다. 상태 파일 = `<artifactDirectoryPath>/scratch/.compact-seen.json`(폴더 없으면 만든다. `artifactDirectoryPath`가 없으면 `join(tmpdir(), 'ihm-compact-seen-<대화 번호>.json')`). 상태 = `{size, lastStep}`.
   - 상태가 없으면: 기록 전체를 훑어 마지막 CHECKPOINT의 `step_index`를 `lastStep`(없으면 -1)으로, 파일 크기를 `size`로 적고 **아무것도 넣지 않는다**(훅이 대화 중간에 처음 붙어도 옛 압축으로 띄우지 않음).
   - 상태가 있으면: 파일 크기가 `size`보다 작으면 처음부터, 아니면 `size` 바이트부터 끝까지만 읽는다. 마지막 줄이 줄바꿈으로 안 끝났으면 그 줄은 다음 번에 읽게 `size`를 그 줄 앞까지만 올린다. 새로 읽은 줄 중 `type === 'CHECKPOINT'`이고 `content`가 `# Resuming from a compaction`으로 시작하고 `step_index > lastStep`인 줄이 있으면 → 넣을 글을 만들어 `formatAntigravityInject` 모양으로 출력하고 `lastStep`을 올린다.
   - 넣을 글: 첫 줄 `[대화가 압축됐습니다 — 열린 메모와 하던 일 쪽지를 다시 봅니다]`, 그다음 `work-memo.mjs`의 `renderWorkMemoHook(loadWorkMemos(저장소), {discussions: loadDiscussions(저장소)})` 글(내보내져 있지 않으면 내보낸다), 그다음 `work-note.mjs`의 `openNotes(저장소)`마다 `넘겨받을 일 · <파일 이름>` 한 줄(없으면 생략). 이 무거운 모듈들은 **압축을 찾았을 때만** `await import()`로 부른다.
   - 그 밖에는 `{}`. 시간: 상태 있는 보통 호출 200ms 안(실측해 보고).

3. **2-3 제미나이 작업 중 대표님 새 글** — `scripts/owner-comment-watch.mjs`
   - 사실: 제미나이 도구 후 훅(PostToolUse)은 출력이 `overwriteResult`(도구 결과를 통째로 바꿈)뿐이라 글을 넣을 수 없다(공식 `hooks.md` 252~289줄). 대신 답하기 전 훅이 같은 답 안에서도 도구마다 다시 불린다.
   - 그래서 `--agy`일 때 표준 입력을 읽어(읽기 실패·`invocationNum` 없음 → 지금처럼 'prompt') `invocationNum`이 0이면 'prompt' 방식, 1 이상이면 'tool' 방식(새 글만, 3분에 한 번)으로 돈다. 출력 모양은 그대로(`formatAntigravityInject`).
   - 덤으로 고쳐지는 것: 지금은 제미나이가 도구를 쓸 때마다 'prompt' 방식으로 이미 띄운 글 제목 목록을 매번 다시 넣는다(토큰 낭비).
   - 클로드 쪽(`--prompt`·`--tool`, 표준 입력 안 읽음)은 바꾸지 않는다.

4. **2-4 제미나이 보조 에이전트 3명째 막기** — `scripts/agent-concurrency-guard.mjs`
   - 사실(이 PC 기록 205개): 제미나이 보조 에이전트는 `invoke_subagent` 도구로 띄우고(121번), **바로 돌아온다** — 결과 줄(GENERIC)에 `Created the following subagent:` 다음 JSON의 `"conversationId": "<번호>"`가 남고, 보조 에이전트는 자기 기록 `~/.gemini/antigravity/brain/<번호>/.system_generated/logs/transcript.jsonl`에서 따로 일한다. 끝나면 그 기록의 마지막 줄(EPHEMERAL_MESSAGE 줄은 빼고 본다)이 `tool_calls`가 없는 PLANNER_RESPONSE다. 한 답에서 두 개를 한꺼번에 띄운 기록도 있다(같은 PLANNER_RESPONSE의 `tool_calls`에 `invoke_subagent` 두 개).
   - `--agy`일 때: 입력 `toolCall.name === 'invoke_subagent'`가 아니면 아무것도 출력하지 않는다. 맞으면 `transcriptPath`(없으면 `geminiTranscriptPath(conversationId)`)를 읽어 ① 마지막 PLANNER_RESPONSE의 `invoke_subagent` 호출 수 N(0이면 1로 친다) ② 그 PLANNER_RESPONSE **앞**의 결과 줄에서 만든 보조 에이전트 번호 목록 → 그중 아직 일하는 수 R(기록 파일이 없으면 일하는 것으로, 있으면 끝부분 256KB만 읽어 위 '끝남' 규칙으로 가림). 보조 에이전트 기록 폴더는 `transcriptPath`에서 4단계 위(`brain` 폴더)를 쓴다(못 구하면 `~/.gemini/antigravity/brain`).
   - `R + N > MAX_CONCURRENT_AGENTS(2)`이면 표준 출력 `{"decision":"deny","reason":"보조 에이전트가 이미 R명 일하는 중인데 N명을 더 띄우려 합니다(동시 2명 이하 규칙). 앞 보조 에이전트가 끝난 결과를 보고 다음을 정하거나 한 번에 2명 이하로 나눠 띄우세요."}`·종료 0. 아니면 출력 없음.
   - 읽기 실패·오류는 통과(출력 없음). 클로드 갈래(`main`의 Agent·stderr·종료 2)는 그대로 둔다. 가리는 부분은 순수 함수로 내보낸다(예: `geminiSubagentState(lines, {readSub})`).

5. **2-5 커밋 서명 ↔ 실제 모델 대조** — `scripts/model-gate.mjs`, `scripts/commit-guard.mjs`, `scripts/handoff-auto.mjs`(+ `bug-20261211-4`)
   - **(가) 커밋 직전 실제 모델 적기** (`model-gate.mjs` 도구 전 훅): 명령에 `git commit`이 있으면(정규식 예: `/\bgit\b(?:\s+-c\s+\S+)*\s+commit(?![-\w])/` — `git commit -m`·`git -c a=b commit`·`git add x && git commit -F -`는 걸리고 `git commit-tree`·`git log --grep=commit`은 안 걸림) 실제 모델을 읽어 **커밋 모델 쪽지** `<git 폴더>/ai-commit-model.json`에 덮어쓴다. git 폴더 = `git rev-parse --absolute-git-dir`(실패하면 `<저장소>/.git`). 환경 변수 `AI_COMMIT_MODEL_PATH`가 있으면 그 경로(시험용). 내용: `{app, family, effort, raw, via, session, subagent, at, pc, readFailure}`. 이 일은 막지 않는다(그다음 원래 판단을 그대로 이어 간다).
   - 실제 모델 읽기 = 새 함수 `readActorModel(input, {home, sleep})`: ① 클로드 보조 에이전트 안(`input.subagent`)이면 `<기록 폴더>/<대화 번호>/subagents/agent-<agent_id>.jsonl`을 `readClaudeCurrent`로(이 PC에서 파일 이름이 `agent-<agentId>.jsonl`인 것 확인), 없거나 못 읽으면 같은 폴더 `agent-<agent_id>.meta.json`의 `model`·`effort`(이 PC 실측: `{"model":"claude-sonnet-5-5","effort":"high",...}`) ② 클로드 메인이면 `readClaudeCurrent` ③ 제미나이면 `defaultReadCurrent`.
   - **(나) commit-msg에서 대조** (`commit-guard.mjs`): 새 순수 함수 `findSignatureModelProblems(message, intent, {now})`를 내보내고 `--commit-msg` 갈래에서 쪽지를 읽어 부른다(읽기 실패는 이 검사만 건너뜀).
     - 문제 없음(빈 목록)인 경우: 쪽지 없음 / `at`이 30분보다 오래됨 / `family`가 `unknown`이거나 비었음 / 제목이 자동 커밋(`handoff-auto.mjs`의 `SKIP_SUBJECT_RE`: 대표님 글 자동 올림·PC 기록 자동 올림·자동 인수인계).
     - `Co-Authored-By:` 줄이 하나도 없으면 문제: `AI(<describeCurrent>)가 부른 커밋인데 서명이 없습니다 — <서명 예시> 줄을 넣으세요.`
     - 서명 줄 중 **하나라도** 같은 회사(클로드면 `Claude`, 제미나이면 `Gemini`)이고 실제 family 낱말(`\b<family>\b`, 대소문자 무시)을 담으면 통과. 아니면 문제: `이 커밋을 실제로 부른 모델은 <describeCurrent>인데 서명에 없습니다(지금 서명: <이름들>). 실제 모델 서명 줄을 넣으세요: <서명 예시>`.
     - 서명 예시 = 새 함수 `signatureFor(current)`: 클로드 `raw` `claude-<family>-<큰>-<작은>` → `Co-Authored-By: Claude <Family> <큰>.<작은> <noreply@anthropic.com>`(버전을 못 읽으면 버전 없이). 제미나이 `gemini-<버전>-<family>(-tiered)?-<강도>` → `Co-Authored-By: Gemini <버전> <Family> (<강도>) (Antigravity) <noreply@google.com>`(강도 글: low→Low, medium→Medium, high→High, xhigh→XHigh, max→Max).
   - **(다) 자동 인수인계가 실제 모델을 적기** (`handoff-auto.mjs`, `bug-20261211-4`): `post-commit`에서 쪽지가 있고 30분 안이면 그 쪽지로 AI 칸을 채운다(`describeCurrent` 글, 예: `클로드 opus · 엑스트라 높음`). 쓴 뒤 쪽지를 지운다(건너뛴 자동 커밋이면 지우지 않는다). 쪽지가 없으면 지금처럼 첫 서명.
   - **(라) 새 대화 첫 도장 막힘** (`bug-20261211-9`): 원인 실측 — 검사 대화 `35e2095f`에서 첫 도구 호출의 답 줄 시각은 13:09:58.892, 막힌 시각은 13:09:59.106(0.2초 뒤)인데, 그때 기록 파일에는 아직 답 줄이 없었다(기록이 조금 늦게 써짐). 같은 명령을 바로 다시 부르면 찍혔다.
     - 고침 ①: 클로드 메인 기록에서 모델을 못 읽으면(결과 null) 150ms 간격으로 최대 12번(약 1.8초) 다시 읽는다. 기다리기는 `Atomics.wait`로 하고, 시험에서 바꿀 수 있게 `sleep`·읽기 함수를 인자로 받는다. `defaultReadCurrent`(클로드 갈래)와 `readActorModel`이 같은 기다리기를 쓴다. 모델을 읽어야 하는 때만 기다린다(보통 도구 호출에는 영향 없음).
     - 고침 ②: 그래도 못 읽으면 까닭을 가려 `buildGuide` 글을 바꾼다 — 기록 경로 모름 / 파일 없음 / **파일은 있는데 답 줄이 아직 없음**(→ `이 대화의 첫 답이 아직 대화 기록에 안 들어가 모델·강도를 못 읽었습니다(새 대화 첫 명령에서 생김). 같은 명령을 한 번 더 부르면 됩니다 — 도장을 찍지 않고 멈춥니다.`) / 답 줄은 있는데 모델 칸을 못 읽음(→ 지금 글 `기록 위치나 형식이 바뀌었을 수 있습니다` 유지).

6. **장부·설정** — `knowledge/ai-pair-ledger.json` 고친 뒤 `npm run ai-pair -- --write`
   - `handoff-pre-compact`의 gemini: `{"mode":"different","name":"handoff-turn-end","event":"Stop","script":"scripts/handoff-auto.mjs","args":"--turn-end --agy","timeout":15,"how":"제미나이에는 압축 직전 신호가 없어, 파일을 바꾼 답이 정상으로 끝날 때(멈춘 까닭 NO_TOOL_CALL) 같은 자동 인수인계를 남긴다. 한 PC에 10분에 1번 이하"}`
   - `memo-brief-after-compact`의 gemini: `{"mode":"different","name":"compact-watch","event":"PreInvocation","script":"scripts/agy-compact-watch.mjs","args":"--agy","timeout":10,"how":"압축 신호 대신 대화 기록에 새 CHECKPOINT 줄('# Resuming from a compaction')이 생기면 다음 호출 때 열린 메모·하던 일 쪽지를 다시 넣는다"}`
   - `owner-watch-tool`의 gemini: `{"mode":"na","reason":"제미나이 도구 후 훅은 도구 결과를 통째로 바꾸기만 하고 글을 넣지 못한다(공식 hooks.md PostToolUse 출력은 overwriteResult뿐). 같은 일은 owner-watch-prompt 줄의 답하기 전 훅이 같은 답 안 두 번째 호출부터(invocationNum 1 이상) 작업 중 방식으로 한다"}`
   - `agent-concurrency`의 gemini: `{"mode":"same","name":"agent-concurrency","event":"PreToolUse","matcher":"invoke_subagent","script":"scripts/agent-concurrency-guard.mjs","args":"--agy","timeout":10}`
   - `commit-signature`의 두 칸 `how`: `git 쪽 커밋 검사라 두 AI 공통. 커밋 명령 직전 model-gate가 실제 모델을 git 폴더의 ai-commit-model.json에 적고, commit-msg에서 서명 줄에 그 모델이 있는지 본다(묶음 2-5)`.
   - 바꾼 줄의 `lastVerified`는 `null`(실전 확인 전).

7. **시험** — `scripts/tests/`의 해당 시험 파일에 더하고, 새 시험 파일을 만들면 `package.json`의 `test` 목록에 넣는다(③ 목록).

**건드리면 안 되는 파일**: `AGENTS.md`, `CLAUDE.md`, `.claude/settings.json`·`.agents/hooks.json`을 손으로(반드시 `npm run ai-pair -- --write`로만), `*.stamps.json`(문지기만 씀), `scripts/route-slip.mjs`의 도장 규칙, `knowledge/model-tiers.json`, `knowledge/workflow-map/discussions.json`, `knowledge/work-memos.json`(메모는 메인이 쓴다), 영상·데이터 폴더(`videos/`·`data/`·`output/`).

## ③ 끝단 시험과 통과 기준
시험은 진짜 집 폴더·진짜 저장소 파일·진짜 git 폴더를 건드리지 않는다(임시 폴더 + 환경 변수 `HANDOFF_AUTO_DIR`·`REPORT_STATE_DIR`·`AI_COMMIT_MODEL_PATH`·인자).

**단위 시험** (모두 통과해야 함)
1. `handoff-auto` — `turn-end` 줄의 시점 글이 `답끝`이고 ①칸에 저장 안 한 파일이 들어감 / `NO_TOOL_CALL`이 아니면 안 씀 / 답 시작 사진이 없거나 파일이 안 바뀌었으면 안 씀 / 10분 안 두 번째는 안 씀, 10분 지나면 씀 / 출력은 언제나 `{}` / `latestAutoHandoff`가 `답끝` 줄을 읽음.
2. `handoff-auto` (`bug-20261211-4`) — 커밋 모델 쪽지(opus·xhigh, 5분 전)가 있고 커밋 서명이 `Claude Sonnet 5.5` 다음 `Claude Opus 5.5`이면 AI 칸이 `클로드 opus · 엑스트라 높음`이고 쪽지가 지워짐 / 쪽지가 31분 전이면 첫 서명(지금 방식) / 자동 커밋 제목이면 쪽지를 안 지움.
3. `agy-compact-watch` — 상태 없음 + CHECKPOINT 2개 든 기록 → `{}`이고 상태에 마지막 step 적힘 / 그 뒤 새 CHECKPOINT 줄을 덧붙이면 → 출력 최상위 칸이 `injectSteps` 하나, `systemMessage` 안 칸도 `systemMessage` 하나, 글에 `압축` 들어감 / 같은 상태로 한 번 더 → `{}` / 줄바꿈 없이 끝난 반쪽 줄은 다음 번에 읽힘 / 파일이 줄어들면 처음부터 다시 읽음 / CHECKPOINT인데 글이 `# Resuming from a compaction`으로 시작 안 하면 무시.
4. `owner-comment-watch` — `--agy` 입력 `invocationNum: 0` → prompt 방식(이미 본 글 제목도 나옴) / `invocationNum: 3` → tool 방식(새 글만, 3분 막기) / 표준 입력이 비거나 깨졌으면 prompt 방식.
5. `agent-concurrency-guard` `--agy` — 일하는 보조 2 + 새 호출 1 → deny JSON / 끝난 1 + 일하는 1 + 새 1 → 출력 없음 / 일하는 0 + 같은 답에서 3개 → deny / 보조 기록 파일 없음 → 일하는 것으로 셈 / 마지막 PLANNER_RESPONSE 뒤에 만든 보조(지금 묶음)는 R에 안 셈 / `invoke_subagent`가 아닌 도구 → 출력 없음 / 클로드 갈래 기존 시험 그대로 통과.
6. `model-gate` (가) — `git commit -m ...`·`git -c a=b commit`·`git add x && git commit -F -` → 쪽지 씀 / `git commit-tree`·`git log --grep=commit`·`git status` → 안 씀 / 클로드 보조 에이전트 입력(`agent_id`) → 보조 기록의 모델(sonnet·high), 보조 기록이 없으면 meta.json의 모델 / 제미나이 입력 → 제미나이 기록의 모델 / 쪽지를 써도 원래 판단(통과·막기)은 그대로.
7. `model-gate` (라) — 읽기 함수가 두 번 null 뒤 값을 주면 기다려서 값을 씀(가짜 `sleep` 호출 2번) / 12번 다 null이면 null / 답 줄이 아직 없는 기록 → 막는 글에 `같은 명령을 한 번 더`가 있고 `형식이 바뀌었을 수`는 없음 / 답 줄은 있는데 모델 칸이 깨진 기록 → `형식이 바뀌었을 수` 글.
8. `commit-guard` `findSignatureModelProblems` — opus 쪽지 + `Claude Opus 5.5` → 없음 / opus + `Sonnet`·`Opus` 두 줄 → 없음 / sonnet 쪽지 + `Opus`만 → 문제이고 글에 `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` / 제미나이 hydrogen·high 쪽지 + `Gemini 4 Neon (XHigh) (Antigravity)` → 문제이고 글에 `Gemini 4 Hydrogen (High) (Antigravity)` / 31분 지난 쪽지·`unknown`·자동 커밋 제목 → 없음 / 쪽지는 새것인데 서명 줄 없음 → 문제.
9. `ai-pair-ledger` — 실제 장부·두 설정 파일 검사 문제 0개, 장부에 `plannedIn`이 `2-`로 시작하는 칸이 남지 않음, 제미나이 설정에 `handoff-turn-end`·`compact-watch`·`agent-concurrency` 이름이 있음.

**끝단 시험** (진짜 명령 줄 프로세스를 표준 입력으로 돌리는 시험 2개 이상, 시험 파일에 넣는다)
- E1 커밋 서명 흐름: 임시 폴더에 가짜 클로드 기록(답 줄 모델 `claude-sonnet-5-5`, effort `high`) → `node scripts/model-gate.mjs`에 도구 전 입력(`tool_name: Bash`, `command: git commit -F -`, `transcript_path`)을 표준 입력으로 → `AI_COMMIT_MODEL_PATH` 파일에 sonnet이 적힘 → `node scripts/commit-guard.mjs --commit-msg <메시지 파일>`(서명 `Claude Opus 5.5`만) → 종료 코드 0이 아님·출력에 `Claude Sonnet 5.5` / 서명에 Sonnet 줄을 더하면 → 그 검사 문제 없음(다른 검사 때문에 종료 코드가 흔들리면 함수 결과로 확인).
- E2 제미나이 압축 흐름: 임시 기록·임시 `artifactDirectoryPath`로 `node scripts/agy-compact-watch.mjs --agy`를 두 번(두 번째 전에 CHECKPOINT 줄 덧붙임) → 첫 번째 `{}`, 두 번째 `injectSteps`.
- E3 제미나이 동시 막기: 임시 `brain` 폴더(부모 기록 + 보조 기록 2개 일하는 중)로 `node scripts/agent-concurrency-guard.mjs --agy`에 `invoke_subagent` 입력 → 표준 출력 JSON `decision: deny`, 종료 0.

**실측 보고** (메인이 대조함): 이 PC의 진짜 제미나이 기록 중 가장 큰 것(3.4MB)에서 `agy-compact-watch` 첫 호출·두 번째 호출 시간, 진짜 기록 `06614c99-e269-4d10-bea1-2cd865539fc4`(CHECKPOINT 2개)에서 상태 없이 → `{}`인지, 진짜 기록 `021ac607`로 시작하는 대화(보조 에이전트를 띄운 대화, 디렉터리 이름으로 찾음)에서 `geminiSubagentState`가 센 R(지금은 모두 끝나 0이어야 함).

**통과 기준**: `npm test` `# fail 0`(통과 수는 지금 1666보다 늘어야 함), `node scripts/ai-pair-ledger.mjs` 문제 0개, `node --check`로 바꾼 파일 문법 통과. 대시보드 서버는 안 바꾸므로 화면 검사는 커밋 검사가 돌리는 것으로 충분.

## ④ 멈추고 위 모델에 넘길 조건
- 장부 검사(`validateLedger`)가 위 ⑥의 칸 모양을 받지 않아 검사 규칙 자체를 바꿔야 할 때.
- `.claude/settings.json`의 훅이 아닌 칸(권한 등)이 `--write`로 바뀌거나, 생성된 설정이 장부와 다를 때.
- 기존 시험이 이번 일과 상관없이 실패하거나, 기존 시험의 기대값을 바꿔야 통과할 때(특히 `model-gate.test.mjs`의 도장 시험, `report-check.test.mjs`, `ai-parity.test.mjs`).
- 커밋 메시지 검사에 새 검사를 넣었더니 이 저장소의 정상 커밋(서명 Sonnet+Opus, 자동 커밋)이 막히는 경우를 찾았을 때.
- 제미나이 공식 문서·실제 기록이 이 길 안내의 사실(⑥)과 다를 때.
- 30분 넘게 같은 시험이 안 풀릴 때. 넘길 때는 무엇을 했고 어디서 막혔는지·실패 출력 원문을 적는다.

## ⑤ 커밋 서명
- 구현 보조(Sonnet 높음)는 커밋·`git add` 하지 않는다. 메인(Opus 엑스트라 높음)이 대조한 뒤 바꾼 파일만 이름으로 담아 커밋한다.
- 서명 두 줄: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`, 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-11-par-2-gemini-fill.md` 줄.
- 이번에 만드는 2-5 검사가 이 커밋부터 돈다: 커밋 명령을 부르는 모델(메인 Opus)의 서명이 있으므로 통과해야 정상이다. 막히면 그것이 곧 버그다.

## ⑥ 상대 AI 기능 사실 확인
- 제미나이 공통 입력 칸(`hooks.md` 160~190줄): `conversationId`·`transcriptPath`·`artifactDirectoryPath`·`modelName`·`lastUserInput`·`hookEventName`·`cwd`. 출력은 엄격 검사, 모르는 칸이 있으면 오류로 기록하고 그냥 지나감(144~158줄).
- 제미나이 도구 후 훅(252~289줄): 입력 `toolCall{id,name,args}`·`stepIdx`·`error`, 출력은 `{}` 또는 `overwriteResult`뿐 → 글을 넣을 수 없다(2-3을 답하기 전 훅으로 돌린 까닭).
- 제미나이 답하기 전 훅(318~395줄): 한 답 안에서 도구마다 다시 불림, `invocationNum`으로 몇 번째인지 앎. 출력 `injectSteps`·`terminationBehavior`.
- 제미나이 멈춤 훅(421~460줄): `terminationReason` 정상 끝 = `NO_TOOL_CALL`.
- 제미나이 압축 흔적(이 PC 기록 205개 실측): `CHECKPOINT` 줄 52개, 모두 `# Resuming from a compaction`으로 시작. 따로 오는 압축 신호 훅은 없음(공식 문서 이벤트 6종).
- 제미나이 보조 에이전트(이 PC 기록 실측): `invoke_subagent`(121번)·`manage_subagents`(39번). 띄우면 바로 돌아오고 보조는 자기 대화 번호의 기록에서 일함, 끝나면 그 기록 마지막이 도구 호출 없는 PLANNER_RESPONSE. 도구 전 훅 matcher에 `invoke_subagent`를 걸었을 때 실제로 훅이 불리는지는 **실전 확인 전**(시험 메모로 남김).
- 클로드 도구 명령의 환경 변수에 `CLAUDE_CODE_SESSION_ID`·`CLAUDE_EFFORT`가 있다(이 PC 실측). 이번 설계는 두 AI를 같은 길로 다루려고 환경 변수 대신 도구 전 훅이 남기는 커밋 모델 쪽지를 쓴다.
- 클로드 보조 에이전트 기록: `<기록 폴더>/<대화 번호>/subagents/agent-<agentId>.jsonl` + `.meta.json`(`model`·`effort` 칸), 이 PC 실측.

## 지도에서 뽑은 것 (자동)
### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs, scripts/tests/data-consumption-map.test.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs, scripts/workflow-map-outputs.mjs, scripts/youtube-analytics-server.mjs, scripts/open-dashboard.mjs, scripts/work-memo.mjs, scripts/owner-comment-watch.mjs, scripts/owner-write-push.mjs, scripts/session-briefing-hook.mjs, scripts/session-briefing-core.mjs, scripts/briefing.mjs, scripts/handoff-auto.mjs, scripts/safe-pull.mjs, scripts/git-lock.mjs, scripts/pc-sync.mjs, scripts/pc-setup.mjs, scripts/loop-report.mjs, scripts/growth-rules.mjs, scripts/repair-records.mjs, scripts/stage-history.mjs, scripts/model-stamp.mjs, scripts/route-slip.mjs, scripts/model-gate.mjs, scripts/report-check.mjs
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json, knowledge/wiki-maintenance-state.json, knowledge/data-consumption-map.md, knowledge/workflow-map/discussions.json · 씀 knowledge/workflow-map/README.md
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 / 클로드·제미나이 4대 감시 훅·시작 브리핑 7기능 동일성 및 제미나이 커밋 1회 검수 알림(ai-parity.test.mjs) / 메모·아이디어 마감↔논의 과정·지도 5대 판 유기적 자동 연동 및 저장 전 일치 잠금(work-memo.mjs · commit-guard.mjs) / 실전 확인 3갈래(real·pending·unit-is-real) 강제 및 서버·훅·루프·실행기 단위시험 단독 완료 차단(checkDecisionVerify) / 새 논의 초기 대화 맥락 코멘트 누락 차단(commit-guard.mjs) / 14일 주기 위키 정리 도래 확인
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정, ⑧ 비밀·참고자료·큰 파일·위험 명령 차단
