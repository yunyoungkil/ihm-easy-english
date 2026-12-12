# 길 안내 한 장 · 묶음 6 PC별 AI 설정 매일 점검(개인 훅·제미나이 훅 실제로 도는지 + 지도 맨 위 띄우기)

- 논의: 2026-12-11-plan-ai-parity-takeover
- 단계: S_REVIEW
- 만든 때: 2026-12-12
- 도장: 2026-12-12-par-6-pc-ai-settings.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 왜(대표님 뜻, 논의 묶음 6): 저장소 안 훅 설정은 장부·시험이 지키지만, **PC마다 다른 개인 설정**(클로드 개인 설정, 제미나이 전역 훅)과 **훅이 그 PC에서 실제로 도는지**는 아무도 안 본다. 어긋나면 한쪽 AI만 규칙을 어기는데 아무도 모른다.
- 새 화면·새 저장소를 만들지 않는다. 이미 있는 'PC 준비 점검'(`knowledge/pc-setup.json` + `scripts/pc-setup.mjs`, 결과 `knowledge/activity/<PC>.setup.json`)에 **항목 2개**를 더하고, 지도 맨 위 '지금 고칠 곳'에 띄우기만 한다.
- 설계에서 뺀 것(과잉, 이유): 논의 6-1의 "모델 선택이 정한 값인지"는 넣지 않는다. 모델·강도는 대화마다 바뀌고, 이미 묶음 8 문지기 훅(`scripts/model-gate.mjs`)이 대화마다 읽어 막는다. 제미나이 설정 파일의 모델 값은 `MODEL_PLACEHOLDER_M533`처럼 뜻을 알 수 없는 번호라 맞다/틀리다를 가릴 수도 없다(12/12 이 PC `~/.gemini/config/config.json` 확인).
- 사실 확인(12/12 웹, 아래 ⑥): 제미나이 전역 훅은 `~/.gemini/config/hooks.json`, 프로젝트 훅은 `.agents/hooks.json`. 윈도우 편집기에서 프로젝트 훅이 아예 안 도는 사례가 포럼에 보고됨 → "실제로 돌았는지"는 설정 글이 아니라 **돈 흔적**으로 본다.
- 점검은 대화를 막지 않는다: 읽기 실패·파일 없음은 조용히 넘기고(해당 칸 ok, note에 이유), 2초 안에 끝난다. 개인 설정 파일을 고치지 않는다(사람이 할 일로만 띄움, `auto:false`).
- 공통 규칙 0번 2항: `scripts/` 수정 → `npm test`. 실패는 실패로 보고. 구현 보조는 커밋·`git add` 하지 않는다.
- 성과 숫자 아님 → 숫자 진실성 규칙과 무관. 단, 날짜·시각은 실제 파일 값만 쓴다(없으면 '흔적 없음').

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: 이 길 안내, `scripts/pc-setup.mjs`(전부, 183줄), `knowledge/pc-setup.json`, `scripts/tests/pc-setup.test.mjs`, `scripts/ai-pair-ledger.mjs`(`claudeMemoryDir`·`buildClaudeHooks`·`buildAgentHooks`), `knowledge/ai-pair-ledger.json`(훅 행의 `claude.script`/`gemini.script`, 행 `pc-settings`), `scripts/work-note.mjs`(`readConversation` 503줄·`findOtherConversation` 608줄 — 대화 기록 찾기·첫 시각 읽기를 **다시 쓰지 말고 가져다 쓴다**), `scripts/model-gate.mjs`(`runHook`의 `if (board) {` 갈래, 582줄 근처 — 제미나이는 `invocationNum !== 0`이면 바로 돌아가는 줄 다음), `scripts/daily-loop.mjs`(`step('gitHooks'…)` 121줄 근처 모양), `scripts/workflow-map.mjs`(`buildFixList` 3588줄, `evaluated.pcSetupStatuses` 2271줄, `pcSetupItems` 2268줄), `scripts/tests/workflow-map.test.mjs`·`scripts/tests/daily-loop.test.mjs`(있는 시험 모양).

**바꿀 파일**
1. `scripts/model-gate.mjs` — 안내판 갈래(`if (board) {` 안, 제미나이 `invocationNum` 거르는 줄 바로 다음, 서명 비교로 일찍 돌아가기 **전**)에서 `recordHookSeen(projectDir, input.agy ? 'gemini' : 'claude', input.session, now)`를 부른다(try/catch로 감싸 실패해도 안내판은 그대로). 안내판 훅은 두 AI 모두 **요청마다** 돌므로(클로드 UserPromptSubmit, 제미나이 PreInvocation) 이어 간 대화·압축 뒤 대화도 흔적이 남는다(시작 훅은 클로드 `resume`·`compact`에 안 돌아서 흔적 자리로 안 씀). `recordHookSeen`은 `scripts/pc-setup.mjs`에서 export한다: 이 PC 전용 파일 `tmp/ai-hook-seen.json`(`HOOK_SEEN_REL`, `.gitignore`의 `tmp`라 안 올라감 — 12/12 `git check-ignore` 확인)에 `{claude:{at, sessions:[최근 30개]}, gemini:{…}}` 모양으로, 그 AI 칸의 `at`을 지금으로, `sessions` 맨 앞에 대화 번호를 넣는다(이미 있으면 맨 앞으로 옮김, 30개 넘으면 뒤를 버림). 대화 번호가 비었으면 `at`만 갱신. `BRIEFING_NO_SYNC=1`이면 쓰지 않는다(시험 환경 보호, 시험은 경로 인자로 임시 폴더를 준다).
2. `scripts/pc-setup.mjs` — `checkSetupItem`에 확인 종류 2개를 더한다(시험이 진짜 집 폴더를 안 건드리게 `home`·`now`·`readText`를 인자로 받고 기본값은 실제 값):
   - `type: 'ai-personal-hooks'` — 장부 밖 개인 훅 찾기. 대상 3곳: `<home>/.claude/settings.json`의 `hooks`, `<projectDir>/.claude/settings.local.json`의 `hooks`, `<home>/.gemini/config/hooks.json`(제미나이 전역, 모양은 `.agents/hooks.json`과 같다고 보고 이름→이벤트→명령 배열; 모양이 다르면 그 파일 안의 모든 `"command"` 글을 모은다). 각 명령 글에서 `scripts/<이름>.mjs`를 뽑아, 장부 훅 행들의 `claude.script`·`gemini.script` 집합에 없으면 '장부 밖'. 명령에 `scripts/…mjs`가 아예 없는 훅도 '장부 밖'. 결과 `{ok: 장부 밖 0개, note: ok면 '개인 훅 없음' 또는 '장부 안 훅만', 아니면 '<파일 짧은 이름>: <명령 앞 60자>' 최대 3개 + '외 N개'}`. 파일이 없거나 JSON이 깨지면 그 파일은 건너뛰고 note 끝에 `(읽기 실패: 이름)`.
   - `type: 'ai-hooks-firing'` — 훅이 이 PC에서 실제로 돌았는지. 흔적 = `tmp/ai-hook-seen.json`. 각 AI(클로드·제미나이)마다 이 프로젝트의 **가장 최근 대화**를 `work-note.mjs`의 `findOtherConversation`으로 찾는다(`{me:'gemini'}`가 **클로드** 대화, `{me:'claude'}`가 **제미나이** 대화를 돌려준다 — 이름과 반대, 12/12 코드 확인). 대화 번호(`session`, 클로드 = 기록 파일 이름, 제미나이 = `brain/<id>` — 훅 입력의 `session_id`·`conversationId`와 같음, 12/12 `geminiTranscriptPath` 확인)가 흔적 `sessions`에 있으면 ✓. 없으면, 그 대화 기록 파일의 수정 시각이 최근 7일 안이고 대화 첫 시각(`readConversation(...).firstAt`, 없으면 파일 수정 시각)이 10분보다 오래됐을 때만 ✗(막 열린 대화·오래된 대화는 판정 안 함 = ok). **시각 비교로 판정하지 않는다**(창을 열어 두고 늦게 쓰면 흔적이 첫 시각보다 이르게 남아 거짓 ✗가 됨). 결과 note 예: `클로드 ✓ · 제미나이 ✗ 12/11 22:10 대화에 훅 흔적 없음` / 판정 안 하면 `제미나이 최근 대화 없음`. 흔적 파일이 아예 없고 두 AI 다 판정 대상이면 둘 다 ✗.
3. `knowledge/pc-setup.json` — 항목 2개 추가(`auto:false`, `optional` 없음):
   - `{"id":"ai-personal-hooks","name":"AI 개인 훅이 장부 밖에 없음","why":"클로드 개인 설정·제미나이 전역 훅은 PC마다 따로라 장부·시험이 못 본다(묶음 6).","check":{"type":"ai-personal-hooks"},"auto":false,"how":"그 훅을 개인 설정 파일에서 지우거나 장부(knowledge/ai-pair-ledger.json)에 올린다","fixFiles":["~/.claude/settings.json",".claude/settings.local.json","~/.gemini/config/hooks.json"],"sources":["scripts/pc-setup.mjs","knowledge/ai-pair-ledger.json"]}`
   - `{"id":"ai-hooks-firing","name":"두 AI 훅이 이 PC에서 실제로 돎","why":"윈도우 편집기에서 프로젝트 훅이 안 도는 사례가 있다(12/12 확인). 설정이 맞아도 안 돌면 그 AI만 규칙을 모른다.","check":{"type":"ai-hooks-firing"},"auto":false,"how":"제미나이: 편집기에서 이 폴더를 프로젝트로 열었는지·훅 허용을 확인하고 새 대화를 연다 / 클로드: .claude/settings.json 훅이 켜졌는지(/hooks) 확인","fixFiles":[".agents/hooks.json",".claude/settings.json","scripts/model-gate.mjs"],"sources":["scripts/pc-setup.mjs","scripts/model-gate.mjs","scripts/work-note.mjs"]}`
   - `validatePcSetup`이 새 칸 `fixFiles`를 막지 않는지 확인(막으면 허용).
4. `scripts/daily-loop.mjs` — `gitHooks` 단계 바로 뒤에 `step('pcSetup', …)`: `runPcSetup({projectDir})` → `saveSetupStatus(projectDir, status)` → 결과 `{pc, bad: [실패 항목 id]}`. 단계가 실패해도 루프는 계속(다른 단계와 같은 방식).
5. `scripts/workflow-map.mjs` — `buildFixList`에서 `state.pcSetupStatuses`의 각 PC 상태 중 id가 `ai-personal-hooks`·`ai-hooks-firing`이고 `ok:false`인 칸마다 `out.broken.push({target:'S_REVIEW', where:`AI 짝 어긋남 · ${pc}`, also:[], alsoTargets:[], bucket:'broken', text:`${항목 name}: ${note}`, who:'AI', fix: 항목.fixFiles.join(', '), raw:'', cause:`ai-pair-pc:${id}`, files:[]})`. 지금 있는 다른 push와 같은 칸 모양을 따른다(누락 칸이 있으면 그 모양에 맞춘다).
6. `knowledge/ai-pair-ledger.json` — 행 `pc-settings`의 `claude`·`gemini`를 `planned`에서 실제로: `{"mode":"same","file":"scripts/pc-setup.mjs","how":"PC 준비 점검 항목 ai-personal-hooks·ai-hooks-firing(대화 시작·새벽 루프), 어긋나면 지도 '지금 고칠 곳'"}`. 다른 칸이 필요하면 `validateLedger`가 요구하는 모양을 따른다. 그다음 `node scripts/ai-pair-ledger.mjs --write`를 돌려 두 훅 설정에 변화가 없음을 확인(이번엔 훅 행을 안 바꾸므로 diff 0이어야 함).
7. 시험: `scripts/tests/pc-setup.test.mjs`(아래 ③ 1~6), `scripts/tests/workflow-map.test.mjs`(③ 7), `scripts/tests/daily-loop.test.mjs`(③ 8, 단계 목록을 검사하는 시험이 있으면 거기에).

**건드리면 안 되는 파일**: `.claude/settings.json`·`.agents/hooks.json`(장부 `--write`로만, 이번엔 바뀌면 안 됨), `~/.claude/*`·`~/.gemini/*` 실제 개인 설정(읽기만), `AGENTS.md`, `.agents/rules/*`, `knowledge/workflow-map/discussions.json`(메인이 마감 기록), 이미 커밋된 다른 길 안내.

## ③ 끝단 시험과 통과 기준
1. `ai-personal-hooks`: 임시 집 폴더에 클로드 개인 설정 `hooks`가 비어 있음 → ok. 장부 밖 스크립트 훅 1개 → ok:false, note에 그 명령 앞부분. 장부 안 스크립트 훅만 → ok. 제미나이 전역 `hooks.json`에 장부 밖 훅 → ok:false. 깨진 JSON → 건너뛰고 note에 `읽기 실패`.
2. `ai-hooks-firing`: 임시 집 폴더에 제미나이 대화 기록(`brain/<id>/.system_generated/logs/transcript.jsonl`, 이 프로젝트 경로가 든 글, 첫 시각 20분 전) + 흔적 `gemini.sessions`에 `<id>` → ok. 흔적에 다른 번호만 → ok:false. 흔적 파일 없음 → ok:false. 대화 파일 수정 시각 8일 전 → 판정 안 함(ok). 첫 시각 3분 전 → 판정 안 함(ok). 흔적 `at`이 대화 첫 시각보다 30분 이른데 `sessions`에 번호가 있음 → ok(시각으로 판정하지 않음을 지키는 시험).
3. 클로드 쪽도 같은 판정이 대칭으로 도는지 1건.
4. `runPcSetup`이 새 항목을 `auto:false`라 고치려 들지 않고 `todo`에 넣는지.
5. `validatePcSetup(loadPcSetup(실제))` 문제 0개(새 칸 `fixFiles` 포함).
6. 흔적 쓰기: `recordHookSeen`을 임시 경로로 두 AI 차례로·같은 번호 두 번·31개 번호로 불러 ① 두 칸이 다 남고 ② 같은 번호는 한 번만(맨 앞) ③ 30개 상한. `runHook(…, {board:true})`를 클로드 입력(`session_id`)·제미나이 입력(`conversationId`, `invocationNum:0`)으로 불러 흔적이 남는지(시험용 경로 인자 또는 `projectDir` 임시 폴더). 흔적 쓰기가 던져도 안내판 출력이 그대로인지.
7. `buildFixList`: `pcSetupStatuses`에 `ai-hooks-firing` ok:false인 PC 1개 → `broken`에 `AI 짝 어긋남 · <PC>` 1줄, `fix`에 fixFiles. ok면 0줄. 다른 항목(예 `yt-dlp` 실패)은 broken에 안 들어감(지금처럼).
8. 새벽 루프 단계 목록에 `pcSetup`이 `gitHooks` 뒤에 있음.
9. 실제 이 PC에서 `node -e`로 `runPcSetup({projectDir})` 돌려 새 두 칸 결과와 note를 출력(보고에 그대로 붙임). 2초 안.
10. `npm test` 실패 0, `node scripts/ai-pair-ledger.mjs` 출력 `두 설정 일치`, `npm run workflow-map` 오류 없음. 대시보드 서버 코드는 안 건드리므로 화면 검사는 커밋 검사에 맡긴다.

## ④ 멈추고 위 모델에 넘길 조건
- `findOtherConversation`·`readConversation`이 위 설명과 다르게 동작해(예: `me` 뜻이 반대가 아님) 그대로 쓸 수 없을 때.
- 흔적 파일을 `tmp/` 말고 다른 곳에 둬야 할 것 같을 때, 또는 `model-gate.mjs` 안내판 갈래에 흔적 쓰기를 넣으면 기존 안내판 시험(`scripts/tests/model-gate.test.mjs`)이 깨질 때.
- 장부 `validateLedger`가 `pc-settings` 행 새 모양을 거부해 다른 칸 설계가 필요할 때.
- `buildFixList`의 broken 줄 모양이 위와 달라 지도 다른 칸(코멘트 열쇠 등)이 깨질 때.
- 시험이 진짜 `~/.claude`·`~/.gemini`를 읽어야만 통과할 때(인자로 못 바꿈).
- 그 밖에 이 길 안내에 없는 파일을 바꿔야 할 때. 고치지 말고 무엇이 막혔는지만 보고한다.

## ⑤ 커밋 서명
- 구현 보조는 커밋하지 않는다. 메인(Opus)이 대조 뒤 커밋: 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-12-par-6-pc-ai-settings.md` 줄과 구현 도장, 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## ⑥ 상대 AI 기능 사실 확인
- 제미나이 전역 훅 위치 `~/.gemini/config/hooks.json`, 프로젝트 훅 `.agents/hooks.json` — 공식 문서 https://antigravity.google/docs/hooks (12/12 검색 확인). 비공식 글은 `~/.gemini/antigravity-cli/hooks.json`도 말하나 공식 확인 안 됨 → 이번엔 보지 않는다.
- 윈도우 편집기에서 `.agents/hooks.json` 훅이 안 도는 보고: https://discuss.ai.google.dev/t/stop-and-posttooluse-hooks-in-agents-hooks-json-never-fire-antigravity-ide-1-107-0-windows/178288 (일부 이벤트, 판 1.107.0) → 흔적으로 확인하는 이유.
- 이 PC(GPI3LM1) 12/12 실측: `~/.claude/settings.json` 훅 없음, `.claude/settings.local.json` 없음, `~/.gemini/config/hooks.json` 없음, 제미나이 대화 기록은 `~/.gemini/antigravity/brain/<id>/.system_generated/logs/transcript.jsonl`.

## 지도에서 뽑은 것 (자동)
### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs, scripts/tests/data-consumption-map.test.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs, scripts/workflow-map-outputs.mjs, scripts/youtube-analytics-server.mjs, scripts/open-dashboard.mjs, scripts/work-memo.mjs, scripts/owner-comment-watch.mjs, scripts/owner-write-push.mjs, scripts/session-briefing-hook.mjs, scripts/session-briefing-core.mjs, scripts/briefing.mjs, scripts/handoff-auto.mjs, scripts/safe-pull.mjs, scripts/git-lock.mjs, scripts/pc-sync.mjs, scripts/pc-setup.mjs, scripts/loop-report.mjs, scripts/growth-rules.mjs, scripts/repair-records.mjs, scripts/stage-history.mjs, scripts/model-stamp.mjs, scripts/route-slip.mjs, scripts/model-gate.mjs, scripts/report-check.mjs, scripts/agy-compact-watch.mjs
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json, knowledge/wiki-maintenance-state.json, knowledge/data-consumption-map.md, knowledge/workflow-map/discussions.json · 씀 knowledge/workflow-map/README.md
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 / 클로드·제미나이 4대 감시 훅·시작 브리핑 7기능 동일성 및 제미나이 커밋 1회 검수 알림(ai-parity.test.mjs) / 메모·아이디어 마감↔논의 과정·지도 5대 판 유기적 자동 연동 및 저장 전 일치 잠금(work-memo.mjs · commit-guard.mjs) / 실전 확인 3갈래(real·pending·unit-is-real) 강제 및 서버·훅·루프·실행기 단위시험 단독 완료 차단(checkDecisionVerify) / 새 논의 초기 대화 맥락 코멘트 누락 차단(commit-guard.mjs) / 14일 주기 위키 정리 도래 확인
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정, ⑧ 비밀·참고자료·큰 파일·위험 명령 차단
