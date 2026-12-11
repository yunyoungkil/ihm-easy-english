# 길 안내 한 장 · 묶음 5 넘겨받기(하던 일 쪽지·상대 AI 기록 읽기·안내판·규칙 한 줄) + 시험 이름 바뀜 검사 빈틈

- 논의: 2026-12-11-plan-ai-parity-takeover
- 단계: S_REVIEW
- 만든 때: 2026-12-11
- 도장: 2026-12-11-par-5-takeover.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 왜(대표님 뜻, 논의 묶음 5): 한쪽 AI가 한도·오류로 멈추면 다른 AI가 대표님 설명 없이 그 자리에서 이어받아야 한다. 지금은 멈춘 대화가 무엇을 하다 멈췄는지 아무 데도 안 남아 대표님이 다시 설명한다.
- 한 가지 쪽지 틀·한 저장 위치·한 닫기 길: 멈춘 순간 쪽지(5-1)와 시작 때 찾아낸 쪽지(5-2)가 **같은 파일 모양**으로 `knowledge/handoff/work-notes/`에 쌓이고, 안내판이 열린 쪽지를 보여 주고, `npm run note -- done`으로 닫는다. 새 저장소·새 화면을 만들지 않는다.
- 훅은 대화를 막지 않는다: 쪽지 훅은 오류가 나도 조용히 끝나고(클로드 출력 없음, 제미나이 `{}`), 5초 안에 돌아온다(올리기는 뒤에서 따로 돈다). 시작 훅 쪽 읽기는 2초 안(긴 기록은 끝부분만 읽음).
- 쪽지에 옮기는 대화 글(대표님 요청·마지막 답)은 400자 이하로 자르고, 한 줄로 펴서 백틱으로 감싼다(커밋 검사의 완료 표현 검사는 백틱 안을 뺀다). 링크 모양 `](`은 `] (`로, 이메일·API 키 모양은 `[가림]`으로 바꾼다(커밋 검사·링크 검사·개인정보).
- 거짓 쪽지를 줄인다: 같은 대화가 다시 이어지면(같은 대화 번호로 새 요청) 그 쪽지는 저절로 닫힌다. 대표님이 직접 멈춘 것(제미나이 `USER_CANCELED`)·보조 에이전트 안의 멈춤은 쪽지를 안 쓴다.
- 공통 규칙 문서 `AGENTS.md`는 상한(22,000바이트)에 거의 닿아 있다(21,971) → 5-3 규칙 줄은 `.agents/rules/common-context.md`에 둔다(두 AI가 자동으로 읽음, 묶음 3).
- 공통 규칙 0번 2항: `scripts/` 수정 → `npm test`. 실패는 실패로 보고. 구현 보조는 커밋·`git add` 하지 않는다.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: 이 길 안내, `scripts/model-gate.mjs`(입력 읽기 `parseHookInput`, `defaultReadCurrent`, 안내판 `buildBoard`·`boardSignature`·`runHook`), `scripts/model-stamp.mjs`(`readClaudeCurrent`·`readGeminiCurrent`·`geminiTranscriptPath`·`describeCurrent`), `scripts/report-check.mjs`(`readGeminiLastAnswer`·`readClaudeLastAnswer`·`REPORT_IGNORE_PREFIXES`·`aiCommitsSince`·`readStdinText`·`makeGit`), `scripts/route-slip.mjs`(`listSlips`), `scripts/handoff-auto.mjs`(`safePcName`·`kstDayTime`·`readDirtyFiles` 모양), `scripts/work-memo.mjs`(`loadWorkMemos`, timeLog), `scripts/owner-write-push.mjs`(`resolveTargetPushFiles`·`pushOwnerWrites`), `scripts/session-briefing-hook.mjs`·`scripts/session-briefing-core.mjs`(`decorateBriefingText`의 `otherPcNote` 붙이는 자리), `scripts/ai-pair-ledger.mjs`(`claudeMemoryDir`, `--write`), `knowledge/ai-pair-ledger.json`(행 `report-check` 모양), `scripts/commit-guard.mjs`(`findMissingDecisionChecks`·`preCommit`의 논의 기록 검사 자리), `scripts/workflow-map.mjs`(`checkDecisionWiring`의 `검사 코드 없음:` 글).

**새로 만들 파일**
1. `scripts/work-note.mjs` — 하던 일 쪽지. 내보내는 것(이름 그대로):
   - `NOTE_DIR = 'knowledge/handoff/work-notes'`, `IDLE_MIN = 15`, `RECENT_HOURS = 24`.
   - `quoteForNote(text, max = 400)` — 줄바꿈을 ` / `로 펴고, 백틱은 `'`로, `](`는 `] (`로, 이메일(`[\w.+-]+@[\w-]+\.[\w.]+`)·키 모양(`AIza[0-9A-Za-z_-]{20,}`·`sk-[A-Za-z0-9_-]{20,}`)은 `[가림]`으로 바꾸고 `max`자에서 자른 뒤(잘렸으면 `…`) 백틱으로 감싼다. 빈 글이면 `(없음)`.
   - `buildNote({ai, model, pc, at, reason, reasonDetail, session, transcriptPath, lastRequest, lastAnswer, changedFiles, unsaved, unpushed, timers, slips, source})` → 쪽지 글(아래 틀 그대로). `noteFileName({at, pc, ai})` → `YYYY-MM-DD-HHMM-<safePcName>-<claude|gemini>.md`(한국 시각, 같은 이름이 있으면 `-2`…).
   - `parseNote(text)` → `{status:'열림'|'닫힘', ai, pc, at, reason, session, mustStayOnPc:boolean, title}`. `listNotes(projectDir)` → 폴더의 쪽지 전부(이름순), `openNotes(projectDir)`.
   - `writeNote(projectDir, fields)` → `{rel}`. 같은 `session`의 쪽지(열림이든 닫힘이든)가 이미 있으면 새로 쓰지 않고 `{rel: 기존, skipped: 'same-session'}`.
   - `closeNote(projectDir, idOrRel, evidence)` — 머리 `- 상태: 열림`을 `- 상태: 닫힘 · <한국 시각> · <evidence>`로. evidence가 8자 미만이면 던진다(메모장 `done`과 같은 뜻).
   - `closeResumed(projectDir, session)` — 그 대화 번호의 열린 쪽지를 `같은 대화가 다시 이어짐`으로 닫고 닫은 rel 목록을 돌려준다.
   - `changedInWindow({projectDir, git, sinceMs})` → `{changedFiles, unsaved, unpushed}`: `git status --porcelain --untracked-files=all` 중 `REPORT_IGNORE_PREFIXES`·`knowledge/handoff/work-notes/`를 뺀 파일. `unsaved` = 그 전부, `changedFiles` = 그중 수정 시각 ≥ `sinceMs`인 것 + `aiCommitsSince` 커밋의 파일, `unpushed` = `git log @{u}..HEAD --format=%h %s`(원격 없으면 빈 목록). 각 목록 최대 12줄, 넘으면 `외 N개`.
   - `readConversation(transcriptPath, {ai})` → `{ok, firstAt, lastAt, lastRequest, lastAnswer, endState:'final'|'error'|'interrupted'|'unknown', errorText, model}`. 큰 기록은 첫 줄 + 끝 512KB만 읽는다. **클로드**: 줄마다 JSON, 진짜 대표님 요청 = `type:'user'`이고 글(tool_result 아님, `isMeta` 아님, `<system-reminder>`·`<command-` 로 시작하는 글만인 것 아님). 마지막 의미 있는 줄이 `isApiErrorMessage: true`인 assistant면 `error`(`errorText` = 그 글, 예 `You've hit your 5-hour limit · resets 11:30pm (Asia/Seoul)` — 12/11 이 PC 기록에서 확인), 도구 부르기(`tool_use`)로 끝나거나 tool_result 뒤에 답이 없으면 `interrupted`, 글 답으로 끝나면 `final`. 모델은 `model`이 `<synthetic>`이 아닌 마지막 assistant. **제미나이**: 줄마다 `{type, content, ...}`(`PLANNER_RESPONSE`·`GENERIC`·`USER_INPUT`·`ERROR_MESSAGE`·`SYSTEM_MESSAGE`·`EPHEMERAL_MESSAGE`·`CHECKPOINT`). 끝 상태는 `SYSTEM_MESSAGE`·`EPHEMERAL_MESSAGE`·`CHECKPOINT`를 빼고 본 마지막 줄로: `ERROR_MESSAGE`면 `error`, `PLANNER_RESPONSE`인데 `tool_calls`가 없으면 `final`, 그 밖(`GENERIC`·`USER_INPUT`·도구 부른 `PLANNER_RESPONSE`)은 `interrupted`. 대표님 요청 = 마지막 `USER_INPUT`, 답 = `readGeminiLastAnswer`. 아는 줄 모양이 하나도 없으면 `{ok:false}`.
   - `findOtherConversation({me:'claude'|'gemini', projectDir, home = homedir(), now})` → 상대 AI의 이 프로젝트 최신 대화 `{ai, transcriptPath, session, mtimeMs}` 또는 null. 클로드 기록 = `claudeMemoryDir`와 같은 방법으로 찾은 `<home>/.claude/projects/<이름>/` 바로 아래 `*.jsonl`(하위 폴더 = 보조 에이전트 제외), 대화 번호 = 파일 이름. 제미나이 기록 = `<home>/.gemini/antigravity/brain/<id>/.system_generated/logs/transcript.jsonl` 중 수정 시각 최신 15개를 보고, 글에 프로젝트 경로가 들어 있는 첫 것(대소문자 무시, `\\`·`\`·`/` 모두 `/`로 맞춰 비교; 12/11 확인: 이 프로젝트 대화엔 `C:\\Users\\…\\project`나 `c:/Users/…/project`가 들어 있다). 대화 번호 = `<id>`. 시험용으로 `home` 인자를 받는다.
   - `scanStart({me, projectDir, home, now, git})` → `{line, rel}`. 상대 AI 최신 대화가 `RECENT_HOURS` 안이고, `endState`가 `error`이거나(`interrupted`이면서 마지막 수정이 `IDLE_MIN`분보다 오래됨), 그 대화 번호의 쪽지가 없으면 쪽지를 쓰고(`source:'start-scan'`) `line` = `🤝 다른 AI(<이름>)가 하다 멈춘 일: <까닭> — 쪽지 <rel>. 대표님께 먼저 알리고, 이어 가려면 쪽지와 원래 대화 끝부분을 읽는다.` 기록 파일이 있는데 `ok:false`면 `line` = `⚠️ 다른 AI(<이름>) 대화 기록을 못 읽음: <경로> — 기록 모양이 바뀌었을 수 있음(scripts/work-note.mjs readConversation 고치기)`. 해당 없으면 `{line:''}`. 어떤 오류도 던지지 않는다.
   - 명령 줄: `--stop-failure`(클로드 StopFailure, 표준 입력 JSON: `session_id`·`transcript_path`·`error`·`error_details`·`last_assistant_message`·`agent_id`), `--stop --agy`(제미나이 Stop: `terminationReason`·`error`·`conversationId`·`transcriptPath`·`lastUserInput`·`modelName`), `done <id> --evidence="..."`, `list`, `--push <rel>`(뒤에서 도는 올리기). 쪽지를 쓰는 경우: 클로드 = `agent_id` 없을 때 모든 오류(`rate_limit`·`server_error`·`max_output_tokens`·`billing_error`·`unknown` 등, 같은 대화가 이어지면 저절로 닫히니 다 쓴다). 제미나이 = `terminationReason`이 `MAX_TOKEN_BUDGET_EXCEEDED`·`ERROR`·`MAX_INVOCATIONS`·`MAX_FORCED_INVOCATIONS`일 때만(`NO_TOOL_CALL`·`USER_CANCELED`·그 밖은 안 씀). 쓴 뒤 `node scripts/work-note.mjs --push <rel>`을 떨어져 도는 자식 프로세스(`detached`, `stdio:'ignore'`, `unref`)로 띄우고 바로 끝낸다. `--push`는 `pushOwnerWrites({projectDir, entry:{kind:'하던 일 쪽지', file: rel}})`.
   - 시험이 진짜 git·진짜 집 폴더를 건드리지 않게 `git`·`home`·`now`·`spawn`을 인자로 받는다.
2. `scripts/tests/work-note.test.mjs` — ③의 시험. `package.json` `test` 목록에 넣는다.

**쪽지 틀**(그대로, `<…>`만 채움):
```
# 하던 일 쪽지 · <클로드|제미나이> <모델 설명 또는 모름> · <PC> · <YYYY-MM-DD HH:MM>
- 상태: 열림
- 멈춘 까닭: <reason> — <reasonDetail를 quoteForNote로>
- 대화: <session> · 기록 `<transcriptPath>` (다른 PC에서는 구글 드라이브 ihm-easy-english-sync/chats/INDEX-<PC>.md에서 이 대화 번호)
- 이어 갈 곳: <안 올린 것이 있으면 "이 PC(<PC>)에서 — 저장·올리지 않은 변경이 이 PC에만 있다", 없으면 "어느 PC에서나">
- 만든 길: <stop-hook|start-scan>

## 대표님 마지막 요청
<quoteForNote>

## 마지막 답(앞부분)
<quoteForNote>

## 이번 대화에서 바꾼 파일
- <줄마다 백틱 경로, 없으면 (없음)>

## 아직 안 올린 것
- 저장 안 한 파일 <N>개: <백틱 경로들>
- 올리지 않은 커밋 <N>개: <짧은 번호 제목을 quoteForNote로>

## 켜 둔 시간 기록 · 기다리는 길 안내
- <time-id: 일 이름 / 길 안내 이름: 상태, 없으면 (없음)>

## 넘겨받는 AI가 할 일
1. 이 쪽지와 원래 대화 끝부분을 읽는다(길 안내가 있으면 그 길 안내도).
2. 바꾼 파일을 시험으로 확인한 뒤 이어서 한다. "이 PC에서"라고 적혀 있으면 다른 PC에서 잇지 않는다.
3. 끝나면 `npm run note -- done <쪽지 이름> --evidence="무엇을 확인·이어서 했는지"`로 닫는다.
```

**바꿀 파일**
3. `knowledge/ai-pair-ledger.json` — 훅 행 하나 더(`report-check` 행 바로 뒤): `{"id":"work-note-stop","kind":"hook","purpose":"한도·오류로 멈춘 순간 하던 일 쪽지를 남겨 다른 AI가 이어받게(묶음 5-1)","claude":{"mode":"same","event":"StopFailure","script":"scripts/work-note.mjs","args":"--stop-failure","timeout":30},"gemini":{"mode":"same","name":"work-note","event":"Stop","script":"scripts/work-note.mjs","args":"--stop --agy","timeout":30}}`(다른 행에 있는 칸이 더 있으면 그 모양을 따른다). 그다음 `node scripts/ai-pair-ledger.mjs --write`로 두 훅 설정을 다시 만든다 — `.claude/settings.json`·`.agents/hooks.json`은 **이 도구로만** 바꾼다.
4. `scripts/model-gate.mjs` — `defaultReadCurrent`를 export. 안내판: `runHook` 안내판 갈래에서 `input.session`이 있으면 먼저 `closeResumed(projectDir, input.session)`(닫은 게 있으면 그 rel마다 `--push` 자식 프로세스), 그다음 `openNotes(projectDir)`를 `buildBoard({current, slips, tiers, notes})`에 넘긴다. `buildBoard`는 열린 쪽지마다 한 줄: `넘겨받을 일 · <PC> <AI> <시각> 멈춤(<까닭>) · 쪽지 knowledge/handoff/work-notes/<이름>${mustStayOnPc ? ' · 이 PC에서 이어야 함' : ''} (닫기: npm run note -- done <이름> --evidence="...")`. `boardSignature`에 `note:<이름>:<상태>`를 더한다(쪽지가 생기거나 닫히면 안내판이 다시 뜸). 쪽지 읽기 실패는 안내판을 막지 않는다.
5. `scripts/session-briefing-core.mjs` — `decorateBriefingText`가 `takeoverNote = ''`를 받아 `otherPcNote`와 같은 자리(맨 위 쪽)에 붙인다(`maxChars` 안).
6. `scripts/session-briefing-hook.mjs` — 두 갈래(같은 날 이어 가기·전체 브리핑) 모두 `scanStart({me: isAgy ? 'gemini' : 'claude', projectDir})`의 `line`을 `takeoverNote`로 넘긴다. 쪽지를 썼으면(`rel`) `--push` 자식 프로세스. 실패해도 훅은 그대로.
7. `scripts/owner-write-push.mjs` — `resolveTargetPushFiles`가 `knowledge/handoff/work-notes/` 아래이면서 파일 이름에 `safePcName(pc)`가 들어 있는 경로도 받아들인다(다른 PC 쪽지·다른 경로는 여전히 안 받음).
8. `.agents/rules/common-context.md` — 끝에 절 하나:
   ```
   ## 다른 AI가 하다 멈춘 일 넘겨받기 (2026-12-11 묶음 5)

   한쪽 AI가 한도·오류로 멈추면 하던 일 쪽지가 `knowledge/handoff/work-notes/`에 남고 안내판에 '넘겨받을 일'로 뜬다(멈춘 순간 훅이 쓰거나, 다음 대화 시작 훅이 상대 AI 기록을 읽고 쓴다).
   - 뜨면 대표님께 먼저 알리고, 쪽지와 원래 대화 끝부분을 읽고, 바꾼 파일을 시험으로 확인한 뒤 이어서 한다. "이 PC에서 이어야 함"이면 다른 PC에서 잇지 않는다.
   - 끝나면 `npm run note -- done <쪽지 이름> --evidence="..."`로 닫는다. 같은 대화가 다시 이어지면 쪽지는 저절로 닫힌다.
   ```
9. `package.json` — `"note": "node scripts/work-note.mjs"`, `test` 목록에 `scripts/tests/work-note.test.mjs`.
10. `scripts/commit-guard.mjs` — **덧붙임 bug-20261211-6**: 논의 기록 파일이 안 담긴 커밋이라도, 담긴 파일 중 하나가 반영된 결정의 `check.by` 경로이면 `findMissingDecisionChecks(HEAD의 논의 기록, readCommitted)`를 돌려 **`검사 코드 없음: <담긴 그 경로>` 글이 든 문제만** 더한다(다른 결정의 묵은 문제로 상관없는 커밋을 막지 않게). 논의 기록이 담긴 커밋은 지금처럼.
11. 시험 덧붙임: `scripts/tests/model-gate.test.mjs`(안내판 쪽지 줄·저절로 닫힘), `scripts/tests/owner-write-push.test.mjs`(이 PC 쪽지 받음·다른 PC 쪽지 안 받음), `scripts/tests/commit-guard.test.mjs`(bug-6), 브리핑 `takeoverNote` 시험은 기존 브리핑 시험 파일에.

**건드리면 안 되는 파일**: 위 목록 밖 전부. 특히 `AGENTS.md`·`CLAUDE.md`·`.agents/rules/shared-memory.md`·`gemini-only.md`, `scripts/report-check.mjs`(읽기만, 고칠 일이 생기면 ④), 두 훅 설정 손으로 고치기, 실제 집 폴더의 `.claude`·`.gemini` 파일 쓰기, `knowledge/work-memos.json`(메인이 씀).

## ③ 끝단 시험과 통과 기준
`scripts/tests/work-note.test.mjs`(임시 폴더·임시 git 저장소·가짜 home만, 실제 `~/.claude`·`~/.gemini`·이 저장소의 쪽지 폴더는 건드리지 않음):
1. `quoteForNote`: 여러 줄 → 한 줄 백틱, 백틱·`](`·이메일·`AIza…` 키가 바뀜, 401자 → 400자+`…`, 빈 글 → `(없음)`. 결과 줄을 `findClaimWords`(commit-guard)에 넣으면 `완벽`이 든 글도 문제 0.
2. 클로드 기록 3가지(임시 jsonl): ① 마지막이 `{"type":"assistant","isApiErrorMessage":true,"error":"rate_limit","message":{"model":"<synthetic>","content":[{"type":"text","text":"You've hit your 5-hour limit · resets 11:30pm (Asia/Seoul)"}]}}` → `error`·그 글, 모델은 그 앞 진짜 모델 ② 도구 부르기로 끝남 → `interrupted` ③ 글 답으로 끝남 → `final`. `<system-reminder>`만 있는 user 줄·tool_result 줄은 대표님 요청으로 안 잡힘.
3. 제미나이 기록 3가지: 끝이 `ERROR_MESSAGE` → `error` / `GENERIC` → `interrupted` / 도구 없는 `PLANNER_RESPONSE` 뒤에 `EPHEMERAL_MESSAGE`·`CHECKPOINT` → `final`. 아는 줄이 하나도 없는 파일 → `ok:false`.
4. `--stop-failure` 입력(`error:"rate_limit"`) → 쪽지 1개, 틀의 절 제목 전부·`- 상태: 열림`·`이어 갈 곳`. `agent_id`가 있으면 안 씀. 같은 `session`으로 한 번 더 → 새로 안 씀.
5. 제미나이 `--stop --agy`: `terminationReason` `MAX_TOKEN_BUDGET_EXCEEDED`·`ERROR` → 씀, `NO_TOOL_CALL`·`USER_CANCELED` → 안 씀, 출력은 늘 `{}`.
6. 임시 git: 대화 시작 뒤 고친 파일·새 파일은 `changedFiles`, 시작 전부터 바뀐 파일은 `unsaved`에만, `data/…`·쪽지 폴더는 어디에도 없음. 안 올린 파일이 있으면 `이 PC(<PC>)에서`, 없으면 `어느 PC에서나`.
7. `closeNote`: 근거 8자 미만 → 던짐, 정상 → `- 상태: 닫힘 · … · <근거>`, `openNotes`에서 빠짐. `closeResumed(같은 대화)` → 닫힘·근거 `같은 대화가 다시 이어짐`, 다른 대화 쪽지는 그대로.
8. `findOtherConversation`·`scanStart`(가짜 home): 클로드에서 → 제미나이 brain 2개 중 프로젝트 경로가 든 것만, 클로드 `projects/<이름>/sub/x.jsonl`은 무시. 끝이 `error`면 쪽지+🤝 줄, `interrupted`인데 5분 전이면 아무것도 안 함, 20분 전이면 쪽지, 이미 쪽지 있는 대화면 안 씀, 25시간 전이면 안 함, 읽을 수 없는 기록 → ⚠️ 줄.
9. 명령 줄 끝단: 임시 저장소에서 `node scripts/work-note.mjs --stop-failure`를 표준 입력과 함께 실제로 돌려 5초 안에 끝나고 쪽지가 생김(뒤에서 도는 올리기는 원격 없는 저장소라 아무것도 안 함). `done` 명령으로 닫힘.

다른 시험 파일 덧붙임: `model-gate.test.mjs` — 열린 쪽지가 있으면 안내판에 `넘겨받을 일 ·` 줄과 `이 PC에서 이어야 함`, 같은 대화 번호로 안내판 훅을 부르면 그 쪽지가 닫히고 줄이 사라짐, 서명이 쪽지 상태로 바뀜. `owner-write-push.test.mjs` — 이 PC 이름 쪽지 경로는 대상, 다른 PC 이름 쪽지·`knowledge/handoff/` 다른 파일은 대상 아님. `commit-guard.test.mjs`(bug-6) — 결정 `check.by`가 가리키는 시험 파일이 담기고 그 파일에서 `has` 글이 사라지면 문제 1개(그 경로), 상관없는 결정의 묵은 문제는 안 섞임, 글이 그대로면 0. 브리핑 — `takeoverNote`가 붙고 6,000자 시험이 그대로 통과.

**통과 기준(전부)**: `npm test` → `fail 0`, pass는 지금(1647)보다 많음 / `node scripts/ai-pair-ledger.mjs --check` → `두 설정 일치` / `node scripts/test-client-syntax.mjs`는 대시보드 서버를 안 고쳤으면 안 돌려도 됨 / `git diff --stat`에 ② 밖 파일 없음(시작 전부터 바뀐 `data/…`·`knowledge/handoff/auto/…`·`knowledge/workflow-map/…`·`.env.example`·`scripts/tests/package-from-sheet.test.mjs` 제외) / `.claude/settings.json`·`.agents/hooks.json` diff는 새 훅 한 줄씩(StopFailure·work-note Stop)만 / 실제 저장소 `knowledge/handoff/work-notes/`에 시험이 만든 파일 없음.

## ④ 멈추고 위 모델에 넘길 조건
- `scripts/report-check.mjs`·`.claude/settings.json`/`.agents/hooks.json` 손 고치기·② 밖 파일을 고쳐야 할 때
- `ai-pair-ledger.mjs --write`가 새 훅 말고 다른 훅·다른 칸까지 바꾸려 할 때
- 실제 이 PC 기록(클로드·제미나이)에서 `readConversation` 판정이 ③의 규칙과 다르게 나올 때(예: 정상으로 끝난 대화가 `interrupted`로 잡힘) — 규칙을 스스로 바꾸지 말고 예를 들어 보고
- 커밋 검사·거버넌스 검사가 `knowledge/handoff/work-notes/` 쪽지 모양을 막을 때
- 안내판 출력 모양(제미나이 `injectSteps` 하나·`systemMessage` 하나)을 바꿔야 할 때
- 브리핑 6,000자 시험이 `takeoverNote` 때문에 깨질 때(자르는 순서를 정해야 함)

## ⑤ 커밋 서명
구현 보조는 커밋하지 않는다. 메인 커밋: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>` + `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` + `길 안내: knowledge/handoff/route-slips/2026-12-11-par-5-takeover.md`. 커밋 전 메인이 위험 구역 실전 시험 메모(훅·설정 = `session-hook`, 올리기 = `daily-loop`)가 열려 있는지 확인(`test-20261211-4`·`test-20261211-3`).

## ⑥ 상대 AI 기능 사실 확인
- **클로드 `StopFailure`**(공식 https://code.claude.com/docs/en/hooks, 메인 12/11 확인): API 오류로 차례가 끝나면 `Stop` 대신 돈다. 입력 `error`(`rate_limit`·`authentication_failed`·`oauth_org_not_allowed`·`account_on_hold`·`billing_error`·`invalid_request`·`model_not_found`·`server_error`·`max_output_tokens`·`cloud_credential_error`·`unknown`), `error_details`, `last_assistant_message`(= 오류 글, 클로드 답 아님), 공통 `session_id`·`transcript_path`·`cwd`, 보조 에이전트 안에서는 `agent_id`. **출력·끝 번호는 무시됨**(막기 없음). 매처는 `error` 값.
- **사용 한도(5시간·세션 한도)가 `StopFailure`로 오는지는 공식 안내에 없음.** 다만 이 PC 기록에 한도에 걸린 줄이 `"type":"assistant","isApiErrorMessage":true,"error":"rate_limit","model":"<synthetic>"`, 글 `You've hit your 5-hour limit · resets …`/`You've hit your session limit · resets …`로 남아 있다(메인 12/11 확인, 6건) → 훅이 안 돌아도 5-2(시작 훅이 기록 끝의 이 줄을 읽음)가 잡는다. 실제로 훅이 도는지는 실전 확인 메모로.
- 클로드 사용 한도 대기 알림(`Notification`의 `quota_auto_resume_fired`·`_stale`·`_disabled`)은 기다림이 **끝날 때** 오는 것이라 멈춘 순간 쪽지에는 안 쓴다.
- **제미나이 `Stop`**(공식 `~/.gemini/antigravity/builtin/skills/agy-customizations/docs/hooks.md` 421~460줄): 입력 `terminationReason` = `NO_TOOL_CALL`(정상)·`MAX_INVOCATIONS`·`MAX_FORCED_INVOCATIONS`·`MAX_TOKEN_BUDGET_EXCEEDED`·`ERROR`·`USER_CANCELED`·`TERMINAL_STEP_TYPE`·`TERMINAL_CUSTOM_HOOK`·`INJECTED_RESPONSE`, `error`(오류일 때), 공통 `conversationId`·`transcriptPath`·`lastUserInput`. 출력 `{"decision":"continue"}`만 막기, 그 밖은 멈춤 허용. 출력은 엄격 검사(12/11 실측: 모르는 칸이 있으면 무시) → `{}`만.
- **제미나이 `SessionStart`**(같은 문서 290~316줄): 새 대화 때 한 번, 공통 칸 + `workspacePaths`·`modelName`, 출력 `injectSteps`. 지금 시작 훅이 이미 여기 붙어 있다(장부 `session-briefing`).
- **제미나이 기록**: `~/.gemini/antigravity/brain/<대화 번호>/.system_generated/logs/transcript.jsonl`, 줄 모양 `{step_index, type, status, created_at, content, model, tool_calls, error, …}`. 이 PC 기록의 `ERROR_MESSAGE` 20건은 모두 일시 오류(503 자리 없음·스트림 끊김·잘못된 도구 부르기)이고 **토큰이 바닥난 기록은 아직 없다** → 바닥났을 때 `terminationReason`이 `MAX_TOKEN_BUDGET_EXCEEDED`인지 `ERROR`인지는 실전 확인 메모로(둘 다 쪽지를 쓴다). 긴 답은 가운데가 잘려 앞뒤 약 2KB만 남는다(묶음 4 확인) → 쪽지엔 앞부분 400자만 쓴다.
- **훅 시간 상한**: 클로드 명령 훅 기본 600초(장부에 30초로 적음). 제미나이 훅은 대화를 붙잡고 동기로 돈다 → 쪽지 훅은 5초 안에 끝내고 올리기는 떨어진 자식 프로세스로.

## 지도에서 뽑은 것 (자동)
### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs, scripts/tests/data-consumption-map.test.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs, scripts/workflow-map-outputs.mjs, scripts/youtube-analytics-server.mjs, scripts/open-dashboard.mjs, scripts/work-memo.mjs, scripts/owner-comment-watch.mjs, scripts/owner-write-push.mjs, scripts/session-briefing-hook.mjs, scripts/session-briefing-core.mjs, scripts/briefing.mjs, scripts/handoff-auto.mjs, scripts/safe-pull.mjs, scripts/git-lock.mjs, scripts/pc-sync.mjs, scripts/pc-setup.mjs, scripts/loop-report.mjs, scripts/growth-rules.mjs, scripts/repair-records.mjs, scripts/stage-history.mjs, scripts/model-stamp.mjs, scripts/route-slip.mjs, scripts/model-gate.mjs, scripts/report-check.mjs
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json, knowledge/wiki-maintenance-state.json, knowledge/data-consumption-map.md, knowledge/workflow-map/discussions.json · 씀 knowledge/workflow-map/README.md
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 / 클로드·제미나이 4대 감시 훅·시작 브리핑 7기능 동일성 및 제미나이 커밋 1회 검수 알림(ai-parity.test.mjs) / 메모·아이디어 마감↔논의 과정·지도 5대 판 유기적 자동 연동 및 저장 전 일치 잠금(work-memo.mjs · commit-guard.mjs) / 실전 확인 3갈래(real·pending·unit-is-real) 강제 및 서버·훅·루프·실행기 단위시험 단독 완료 차단(checkDecisionVerify) / 새 논의 초기 대화 맥락 코멘트 누락 차단(commit-guard.mjs) / 14일 주기 위키 정리 도래 확인
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정, ⑧ 비밀·참고자료·큰 파일·위험 명령 차단
