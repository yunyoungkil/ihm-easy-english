# 길 안내 한 장 · 2-3 · 제미나이 구현 일꾼(명령 없이 구현, 바꿀 파일만 쓰기) · 시험은 띄우는 쪽이 돌리고 한 번 고쳐 쓰기 · 파일 쓰기 때 구현 도장

- 논의: 2026-12-14-plan-claude-runs-gemini-review
- 단계: S_REVIEW
- 만든 때: 2026-12-14
- 도장: 2026-12-14-split-2-3-gemini-impl.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 왜(논의 `2026-12-14-plan-claude-runs-gemini-review` 2-3, 대표님 12/14 "클로드로 계속"): 두 통 규칙이 구현을 제미나이에게 줄 때(지금 클로드 주간 88%라 늘 제미나이 차례) 메인이 **제미나이 구현 일꾼(agy 명령줄, Hydrogen (High))을 화면 없이 띄워** 길 안내 한 장을 구현시킨다. 클로드 차례면 지금처럼 메인이 `sonnet-worker`를 부른다(이 길 안내는 그쪽을 안 바꾼다).
- 새 명령 `npm run impl-run -- <길 안내> [--engine=auto|claude|gemini] [--why="…"] [--dry-run]`(새 파일 `scripts/impl-run.mjs`). 길 안내 상태가 `ready`(설계 끝 도장 있음, 구현 도장 없음)일 때만 띄운다(아니면 이유 한 줄·종료 2).
- 고르기: `pickEngine({role: 'implement', tanks})`(`readTanks`), `auto`면 규칙 쪽. 규칙이 기다림이면 띄우지 않음(종료 2). `--engine`이 규칙과 다르면 `--why` 필수(없으면 종료 2), 맡긴 일 기록에 덮어쓰기로 남김(`recordDelegationRun`의 `picked`에 **규칙 쪽 엔진**을 넘김 — review-run과 같은 방식). 남은 양을 못 읽으면 규칙 쪽은 기본 순서(구현은 클로드 먼저 — `ai-split.mjs` 기본 순서와 같게).
- **클로드 쪽이 골라지면 띄우지 않는다**: `클로드 차례 — 메인이 sonnet-worker를 부릅니다(프롬프트 첫 줄 `<길 안내 경로>`, effort: "high")` 줄을 찍고 종료 3. 기록은 남기지 않는다(메인이 `npm run split -- start`로 남김).
- **제미나이는 명령 없이 구현한다**(12/14 실측: 화면 없는 agy는 명령 허락이 안 먹고 자동 거절되면 대화가 끝남 — 2-1 길 안내 ① 참고). 설정 `deny`: `command(*)`·`mcp(*)`·`read_url(*)`·`execute_url(*)`, `allow`: **길 안내 ② "바꿀 파일"에 적힌 경로 + 구현 보고 파일 `<길 안내>.impl.md`**만 `write_file(<절대 경로>)`로 — 경로마다 대문자 드라이브·역슬래시/슬래시 4모양(지금 `buildGeminiReviewSettings`와 같은 규칙, 12/14 실측: 저장소에서는 허락 없는 쓰기가 자동 거절).
- 바꿀 파일 뽑기(새 순수 함수 `pickChangeableFiles(slipText)`, `route-slip.mjs`에): ② 절 안 `**바꿀 파일**` 줄부터 `**건드리면 안 되는 파일**` 줄(없으면 다음 `## `) 앞까지에서 백틱으로 감싼 글 중 `/^[A-Za-z0-9._\-/]+\.[A-Za-z0-9]+$/`에 맞고 (`/`가 있거나 뿌리 파일 `package.json`·`CLAUDE.md`·`AGENTS.md`·`GEMINI.md`·`.gitignore` 중 하나)인 것, `.stamps.json`으로 끝나는 것은 뺀다, 앞의 `./`는 떼고 중복 없이 나온 순서대로. 하나도 없으면 띄우지 않는다(종료 2, "② 바꿀 파일에 경로가 없습니다").
- 시험은 **띄우는 프로그램이 돌린다**: 대화가 끝나면 ③ 절의 허용 명령(`pickSectionThreeCommands` 그대로, `npm test` 늘 포함)을 `runCommandImpl`로 돌린다. 하나라도 종료 코드가 0이 아니면 **고쳐 쓰기 대화를 딱 1번** 새로 띄운다(같은 설정·같은 첫 줄 표시, 글에 "고쳐 쓰기(2번째)"와 실패 출력 — 재료와 같은 필터: 실패 줄 ✖·not ok + 요약 ℹ·#, 그 밖의 명령은 끝 40줄). 그 뒤 시험을 한 번 더 돌려 최종 결과로 삼는다. 3번째는 없다(메인이 판단).
- **구현 도장은 문지기가 찍는다**(새 5-3, `model-gate.mjs`): 제미나이(`input.agy`)의 쓰기(`write_file`·`edit_file`)이고, 이 대화 첫 글(`readFirst`) 첫 줄이 새 내보내기 `IMPL_CHAT_MARKER`(= `'화면 없이 띄운 구현 일꾼 대화입니다'`)로 시작하고 `findSlipInText(첫 글)`가 길 안내를 찾을 때만 →
  - 상태 `design` → `NEED_DESIGN_STAMP`로 막음 / 상태 `reviewed`이거나 닫힘 → "검사가 끝난 길 안내는 구현 일꾼이 고치지 않습니다"로 막음.
  - 쓰려는 파일이 `pickChangeableFiles(길 안내 글)` 또는 `<길 안내>.impl.md`가 아니면 막음("길 안내 ②의 바꿀 파일이 아닙니다: <경로>") — 설정 허락이 고치기 도구까지 막는지 모르는 것에 대비한 두 번째 울타리.
  - `meetsTier(tierTable, 'implement', current)` 미달이면 `guide('implement', …)`로 막음.
  - 이 대화(세션)에 이미 implement 도장이 있으면 통과, 없으면 도장 `{role: 'implement', step: 'start', app, family, effort, model: current.raw, session, at, via}`(첫 쓰기 때 한 번).
  - 첫 줄 표시가 없는 제미나이 쓰기·클로드 쓰기는 5-3을 타지 않는다(지금 동작 그대로).
- 구현 보고 파일 `<길 안내>.impl.md`(새 `implRelOf(slipRel)`, `route-slip.mjs`): 대화가 마지막에 쓴다. 첫 줄 `구현 끝` 또는 `멈춤: <이유>`, 아래에 바꾼 파일·길 안내와 다르게 한 것·확인 못 한 것. 첫 줄이 `멈춤:`이면 시험·고쳐 쓰기 없이 끝(종료 3, 메인이 판단). 고쳐 쓰기 대화는 덮어쓰지 않고 아래에 `## 고쳐 쓰기` 절을 덧붙인다.
- 끝난 뒤: 띄우기 전 상태(`snapshotChanges`)와 비교해 바꿀 파일·보고 파일·도장 파일·`HOOK_WRITTEN` 말고 바뀐 파일은 `revertUnexpected`로 되돌림(깨끗했던 것만, 이미 바뀌어 있던 것은 알리기만). 대화마다(1·2번째) 한다.
- 결과 요약 줄(메인이 읽음): 대화 번호·끝 상태·분·거절 수, 구현 도장(대화별), 바뀐 파일, 되돌린 파일, 시험 결과(명령별 종료 코드), 보고 파일 첫 줄, 맡긴 일 기록 id. 종료 코드: 0 = 시험 모두 통과 + 구현 도장 1개 이상 + 되돌린·알림 파일 없음, 1 = 그 밖의 실패(다음 길: "메인이 결과를 보고 고치거나 sonnet-worker로"), 2 = 띄우지 않음, 3 = 클로드 차례·멈춤 보고.
- 모델 `gemini-4-hydrogen-high`(기준표 구현 = 제미나이 hydrogen·high). `--print-timeout 2400s`, 노드 쪽 제한 45분(옵션 `timeoutMs`로 시험에서 바꿈). 글은 `-p` 인자, 작업 폴더는 저장소. 맡긴 일 기록: `recordDelegationRun({role: 'implement', engine: 'gemini', family: 'hydrogen', effort: 'high', slip, picked: <규칙 쪽>, why, before, after: {gemini}, minutes(두 대화 합), turns(합), result, session(마지막 대화)})`, 끝난 뒤 `readAgyTank`로 제미나이 남은 양 갱신.
- 공통 규칙 0번 2항: `scripts/` 수정 → `npm test`, 실패는 실패로 보고. 구현 보조는 진짜 `agy.exe`·`claude.exe`를 띄우지 않는다(시험은 가짜 실행기·가짜 runCommand만 — 시험이 진짜 `npm test`를 부르지 않게 `runCommandImpl`을 꼭 넣는다), 진짜 길 안내의 도장 파일을 건드리지 않는다, 커밋·`git add`·`git stash`·`git checkout`(저장소) 하지 않는다. 진짜 띄우기는 메인이 한다.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: 이 길 안내, `scripts/review-run.mjs` 전체(특히 `runGeminiReview`·`buildGeminiReviewSettings`·`buildGeminiReviewArgs`·`buildGeminiReviewPrompt`·`createGeminiTracker`·`buildReviewInput`·`pickSectionThreeCommands`·`defaultRunCommand`·`snapshotChanges`·`classifyChanges`·`revertUnexpected`·`HOOK_WRITTEN`·`runReview`의 고르기 부분), `scripts/tests/review-run.test.mjs`(가짜 agy·가짜 runCommand·임시 git 저장소 시험 방식 — 그대로 본뜬다), `scripts/model-gate.mjs`의 `parseHookInput`·`findSlipInText`·`NEW_CHAT_MARKER`·`decideTool`(1·2, 2-1, 5-2 — 5-3은 5-2 바로 뒤에)·`defaultReadFirst`, `scripts/tests/model-gate.test.mjs`의 5-2 시험(`geminiWrite`·`fake`·`stampOf`·`makeSlip` 도우미), `scripts/route-slip.mjs`(`slipStatus`·`stampsPathOf`·`SLIP_DIR`), `scripts/tests/route-slip.test.mjs`, `scripts/ai-split.mjs`의 `pickEngine`·`recordDelegationRun`·`readTanks`·`readAgyTank`·`updateTankCache`, `knowledge/model-tiers.json`, 실제 길 안내 `knowledge/handoff/route-slips/2026-12-14-split-2-1-gemini-review.md`(바꿀 파일 뽑기 시험 재료).

**바꿀 파일**
1. `scripts/impl-run.mjs` (새) — 위 ①의 명령. 내보내기: `runImpl(argv, {projectDir, log, spawnImpl, findAgy, logDir, readTanksImpl, readGeminiTank, runCommandImpl, revertImpl, now, timeoutMs})`, `buildGeminiImplArgs({settingsPath, prompt})`, `buildGeminiImplSettings({absPaths})`, `buildGeminiImplPrompt({slipRel, implRel, files, fix = null})`(`fix`는 고쳐 쓰기 때 실패 출력 글), `GEMINI_IMPL_MODEL = 'gemini-4-hydrogen-high'`, `IMPL_TIMEOUT_MS`. 글 줄 순서 고정: ① `IMPL_CHAT_MARKER` + ` — 제미나이 Hydrogen (High) 구현 일꾼` ② `길 안내 한 장: <slipRel>` ③ "이 길 안내를 처음부터 끝까지 읽고 그대로 구현한다. ④에 해당하면 고치지 말고 멈춘다." ④ "바꿀 수 있는 파일(다른 파일 쓰기는 막혀 있다):" + 파일 목록 ⑤ "명령(터미널)은 쓸 수 없다. 시험은 끝난 뒤 띄우는 프로그램이 ③의 명령으로 돌린다 — 시험이 통과하도록 꼼꼼히 쓴다." ⑥ 보고 파일 경로와 첫 줄 규칙(`구현 끝` / `멈춤: <이유>`) ⑦ "커밋하지 않는다." (+ 고쳐 쓰기면 ⑧ "고쳐 쓰기(2번째 대화): 띄우는 프로그램이 돌린 시험이 실패했다. 실패를 고치고, 보고 파일 아래에 `## 고쳐 쓰기` 절을 덧붙인다." + 실패 출력). 첫 글에 다른 `route-slips/…md` 경로가 길 안내보다 앞에 오면 안 된다(`findSlipInText`가 첫 것을 집는다).
2. `scripts/review-run.mjs` — **동작은 그대로** 두고 함께 쓸 것만 빼낸다: `geminiWriteAllow(absPaths)`(4모양 `write_file(…)` 목록 — `buildGeminiReviewSettings`가 이것을 씀), `runAgyConversation({exe, args, projectDir, streamPath, tracker, log, limitMs, spawnImpl})` → `{code, timedOut}`(지금 `runGeminiReview` 안의 띄우기·시간 제한·흐름 읽기 그대로), `runSectionThree({slipText, runCommand})` → `{blocks: [{cmd, code, lines}], allOk}`(지금 `buildReviewInput`의 ③ 부분 그대로 — `buildReviewInput`이 이것을 씀). 기존 review-run 시험은 **기대값을 바꾸지 않고** 모두 통과해야 한다.
3. `scripts/route-slip.mjs` — 순수 내보내기 2개만 더한다: `pickChangeableFiles(slipText)`, `implRelOf(slipRel)`. 다른 함수는 고치지 않는다.
4. `scripts/model-gate.mjs` — `IMPL_CHAT_MARKER` 내보내기, `decideTool` 5-3(위 ①). 다른 단계 동작은 그대로.
5. `scripts/tests/impl-run.test.mjs` (새), `scripts/tests/model-gate.test.mjs`(5-3 시험 더하기), `scripts/tests/route-slip.test.mjs`(뽑기 시험 더하기). `scripts/tests/review-run.test.mjs`는 빼낸 함수 시험을 더할 때만.
6. `package.json` — `"impl-run": "node scripts/impl-run.mjs"`(`review-run` 다음 줄), `test` 목록에 `scripts/tests/impl-run.test.mjs`.
7. `scripts/workflow-map.mjs` — S_REVIEW 스크립트 목록에 `scripts/impl-run.mjs`(review-run 항목 옆, 같은 모양), 검사 목록에 한 줄 "제미나이 구현 일꾼: 바꿀 파일만 쓰기·파일 쓰기 때 구현 도장·시험은 띄우는 쪽·고쳐 쓰기 1번 시험(impl-run.test.mjs·model-gate.test.mjs)".

**건드리면 안 되는 파일**: `scripts/ai-split.mjs`, `scripts/model-stamp.mjs`, `scripts/commit-guard.mjs`, `knowledge/model-tiers.json`, `.agents/hooks.json`·`.claude/settings.json`, `CLAUDE.md`·`AGENTS.md`·`.agents/rules/*`(글은 메인이 고침), 진짜 길 안내·도장 파일(`knowledge/handoff/route-slips/*`), `data/ai-split/*`, `output/*`.

## ③ 끝단 시험과 통과 기준
1. `pickChangeableFiles`: 실제 길 안내 `2026-12-14-split-2-1-gemini-review.md` 글 → `scripts/model-gate.mjs`·`scripts/review-run.mjs`가 들어 있고 함수 이름(`decideTool`)·꺾쇠 경로(`<이름>.review.md`)·도장 파일은 없음. 손으로 만든 글: 뿌리 파일 `package.json` 포함·`model-gate.mjs`(폴더 없음) 제외·`./scripts/a.mjs` → `scripts/a.mjs`·중복 하나·`**바꿀 파일**`이 없으면 빈 목록·`**건드리면 안 되는 파일**` 뒤 경로는 안 들어감. `implRelOf('…/x.md')` → `'…/x.impl.md'`.
2. 문지기 5-3(임시 폴더 길 안내, 가짜 `readCurrent`·`readFirst`): 첫 글 표시+길 안내 · 상태 `ready` · 제미나이 hydrogen·high · 바꿀 파일 쓰기 → `stamp`(role implement, via gemini-hook) / 같은 대화 다시 → `pass` / 보고 파일 `.impl.md` 쓰기 → 허용(도장 또는 pass) / 목록 밖 파일 → `deny`("바꿀 파일이 아닙니다") / 상태 `design` → `deny` / 검사 끝(`reviewed`) → `deny` / flash·medium → `deny`(안내) / 첫 글 표시 없음 → 5-3 안 탐(지금 동작) / 클로드 `Write`(agy 아님) → 5-3 안 탐. 기존 model-gate 시험 기대값은 바꾸지 않는다.
3. `buildGeminiImplArgs`·`buildGeminiImplSettings`·`buildGeminiImplPrompt`: `--model gemini-4-hydrogen-high`, `--print-timeout 2400s`, `--output-format stream-json`, `--disable-slash-commands`, `--dangerously-skip-permissions`·`--sandbox` 없음 / deny 4개, allow는 파일마다 4모양(소문자 드라이브면 대문자 모양 먼저) / 글 줄 순서 ①~⑦, 첫 줄 `IMPL_CHAT_MARKER`, 고쳐 쓰기 글에 실패 출력·`## 고쳐 쓰기`.
4. `runImpl`(가짜 agy 흐름·가짜 runCommand·임시 git 저장소): ① 클로드 주간 0.84 → auto가 제미나이, 1번째 대화가 바꿀 파일·보고 파일을 쓰고 시험 통과 → 종료 0, 띄우기 1번, 맡긴 일 두 줄(role implement·engine gemini·hydrogen·high·picked gemini·override false), 제미나이 남은 양 저장소 갱신 ② 1번째 뒤 시험 실패 → 2번째 대화를 실패 출력과 함께 띄움 → 통과면 종료 0(띄우기 2번, 기록 1건·분·주고받기 합) ③ 2번째 뒤에도 실패 → 종료 1·"다음 길" ④ 보고 첫 줄 `멈춤:` → 시험·2번째 없이 종료 3 ⑤ 밖 파일 바꿈 → 깨끗했던 것만 되돌리고 종료 1 ⑥ 규칙이 클로드 → 띄우지 않고 sonnet-worker 안내·종료 3·기록 없음 ⑦ 규칙 기다림 → 2 ⑧ `--engine` 규칙과 다르고 `--why` 없음 → 2, 있으면 덮어쓰기로 기록 ⑨ 상태가 `ready`가 아님 → 2 ⑩ 바꿀 파일 0개 → 2 ⑪ 시간 제한(`timeoutMs` 작게) → 끔·종료 1 ⑫ `--dry-run` → 아무것도 안 띄우고 파일도 안 만듦 ⑬ agy를 못 찾음 → 2.
5. 기존 `review-run`·`model-gate`·`route-slip` 시험 모두 그대로 통과.
6. `node --check scripts/impl-run.mjs`, `node --check scripts/review-run.mjs`, `node --check scripts/model-gate.mjs`, `node --check scripts/route-slip.mjs`, `node --test scripts/tests/impl-run.test.mjs scripts/tests/review-run.test.mjs scripts/tests/model-gate.test.mjs scripts/tests/route-slip.test.mjs`, `npm test` 실패 0.
7. (메인이 함) 실제 1회: 작은 진짜 길 안내 1장을 `npm run impl-run`(auto → 제미나이)으로 구현시켜, 구현 도장·바꿀 파일만 바뀜·시험·기록이 끝까지 맞는지. 이어서 이 길 안내는 규칙대로 검사(구현 소네트 → 제미나이 검사, `npm run review-run`).

## ④ 멈추고 위 모델에 넘길 조건
- `runGeminiReview`에서 띄우기 부분을 빼내려면 기존 review-run 시험 기대값을 바꿔야 할 때.
- 문지기 5-3을 넣으려면 기존 model-gate 시험 기대값을 바꿔야 하거나, 5·5-2·6 단계 동작을 바꿔야 할 때.
- 실제 길 안내(2-1)에서 `pickChangeableFiles`가 바꿀 파일을 하나라도 놓치거나 엉뚱한 것을 넣어, 규칙(① 정규식·뿌리 파일 목록)만으로는 못 맞출 때.
- 이 길 안내에 없는 파일을 바꿔야 할 때. 고치지 말고 무엇이 막혔는지만 보고한다.

## ⑤ 커밋 서명
- 구현 보조(소네트)는 커밋하지 않는다. 메인(Opus)이 대조·실제 1회 뒤 커밋: 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-14-split-2-3-gemini-impl.md` 줄, 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- 앞으로 제미나이 구현 일꾼이 만든 코드를 메인이 커밋할 때는 서명에 실제 구현 모델(`Co-Authored-By: Gemini 4 Hydrogen (High) (Antigravity) <noreply@google.com>`)과 `길 안내:` 줄을 넣는다(커밋 검사가 5-3 구현 도장을 확인).

## ⑥ 상대 AI 기능 사실 확인
- 제미나이 명령줄 `~/.gemini/bin/agy.exe`(12/14 실측, 2-1 길 안내 ⑥과 같음): `--model`·`--settings`(파일 경로)·`--output-format stream-json`·`--print-timeout`·`--disable-slash-commands`. 모델 목록에 `gemini-4-hydrogen-high` 있음(`agy models`).
- 화면 없는 모드(윈도우 개인 계정): `command(…)` 허락이 안 먹고 자동 거절 → 대화 끝(그래서 명령 없이 구현). 규칙(deny)으로 막힌 도구는 오류로 돌아오고 대화가 이어진다. 저장소 폴더에서는 허락 없는 파일 쓰기가 자동 거절 → `write_file(<절대 경로>)` 허락이 필요하고, 경로는 대문자 드라이브 모양으로 본다(12/14 실전 1회째 거절 글).
- **아직 모르는 것**: `write_file(경로)` 허락이 **있는 파일 고치기 도구**(`edit_file` 등)까지 덮는지. 그래서 문지기 5-3이 목록 밖 쓰기를 한 번 더 막고, 메인의 실제 1회(③-7)에서 확인한다. 막혀서 오류가 나면 흐름의 막힌 단계로 보인다(`createGeminiTracker`의 errors).
- 명령줄 대화도 저장소에서 돌리면 우리 훅(문지기 `PreToolUse` `run_command|write_file|edit_file`)이 돈다. 대화 기록은 `~/.gemini/antigravity-cli/brain/<번호>/…/transcript.jsonl`(2-2에서 도장 장치가 찾음, 12/14 실전 2회 도장 확인).

## 지도에서 뽑은 것 (자동)
### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs, scripts/tests/data-consumption-map.test.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs, scripts/workflow-map-outputs.mjs, scripts/youtube-analytics-server.mjs, scripts/open-dashboard.mjs, scripts/work-memo.mjs, scripts/owner-comment-watch.mjs, scripts/owner-write-push.mjs, scripts/session-briefing-hook.mjs, scripts/session-briefing-core.mjs, scripts/briefing.mjs, scripts/handoff-auto.mjs, scripts/safe-pull.mjs, scripts/git-lock.mjs, scripts/pc-sync.mjs, scripts/pc-setup.mjs, scripts/ensure-pip-tool.mjs, scripts/loop-report.mjs, scripts/growth-rules.mjs, scripts/repair-records.mjs, scripts/stage-history.mjs, scripts/model-stamp.mjs, scripts/route-slip.mjs, scripts/review-run.mjs, scripts/ai-split.mjs, scripts/model-gate.mjs, scripts/report-check.mjs, scripts/agy-compact-watch.mjs, scripts/ai-pair-ledger.mjs, scripts/work-note.mjs, scripts/agent-concurrency-guard.mjs
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json, knowledge/wiki-maintenance-state.json, knowledge/data-consumption-map.md, knowledge/workflow-map/discussions.json, data/ai-split/ · 씀 knowledge/workflow-map/README.md, data/ai-split/
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 / 클로드·제미나이 4대 감시 훅·시작 브리핑 7기능 동일성 및 제미나이 커밋 1회 검수 알림(ai-parity.test.mjs) / 메모·아이디어 마감↔논의 과정·지도 5대 판 유기적 자동 연동 및 저장 전 일치 잠금(work-memo.mjs · commit-guard.mjs) / 실전 확인 3갈래(real·pending·unit-is-real) 강제 및 서버·훅·루프·실행기 단위시험 단독 완료 차단(checkDecisionVerify) / 새 논의 초기 대화 맥락 코멘트 누락 차단(commit-guard.mjs) / 두 통 나누기 규칙(5시간 80%·주간 예비 25%·검사는 구현 반대 회사·모르면 기본 순서) 시험(ai-split.test.mjs) / 제미나이 검사 띄우기: 명령 막기·결과 파일 쓰기 때 검사 도장·첫 줄로 마감·밖 파일 되돌리기 시험(review-run.test.mjs·model-gate.test.mjs) / 14일 주기 위키 정리 도래 확인
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정, ⑧ 비밀·참고자료·큰 파일·위험 명령 차단
