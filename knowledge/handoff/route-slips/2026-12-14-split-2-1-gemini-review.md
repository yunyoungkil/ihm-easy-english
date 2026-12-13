# 길 안내 한 장 · 2-1 · 제미나이 검사를 뒤에서 띄우기(명령 없이 검사) · 결과 파일 쓰기 때 검사 도장 · 덜 쓴 쪽 고르기

- 논의: 2026-12-14-plan-claude-runs-gemini-review
- 단계: S_REVIEW
- 만든 때: 2026-12-14
- 도장: 2026-12-14-split-2-1-gemini-review.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 왜(대표님 12/14 결정, 논의 `2026-12-14-plan-claude-runs-gemini-review` 2-1): 검사는 구현한 회사의 반대쪽 새 대화가 한다. 클로드가 구현하면(소네트) 제미나이가 검사해야 하는데, 지금은 대표님이 검사 글을 제미나이 새 창에 붙여 넣는다. 이걸 메인이 `npm run review-run`으로 **제미나이 명령줄(agy)을 화면 없이 띄워** 없앤다. 대표님이 고른 길: **명령 없이 검사**.
- 실측(12/14 임시 폴더 시험 5번, 윈도우 개인 계정): ① 화면 없는 agy는 `permissions.allow`의 `command(…)`가 안 먹는다 — "모래상자 밖 명령은 물어볼 수 없어 자동 거절" 뒤 대화가 그 자리에서 끝남(`--sandbox`·`proceed-in-sandbox`도 같음). ② **규칙(deny)으로 막힌 도구는 오류로 돌아오고 대화가 이어진다**(write_file deny 시험). ③ 기본 모드에서 작업 폴더 안 파일 읽기·쓰기는 묻지 않고 된다 — 쓰기를 한 파일로 묶을 수 없다(허락 안 한 파일도 써짐). ④ `--dangerously-skip-permissions`에서는 명령 막기(`command(git)`)가 안 지켜진다 → **쓰지 않는다**.
- 그래서 제미나이 검사 대화는 **명령을 쓰지 않는다**: 설정의 `deny`에 `command(*)`·`mcp(*)`·`read_url(*)`·`execute_url(*)`, `allow`는 비움, `agentMode: ''`, `toolPermission: 'request-review'`. 할 수 있는 것은 파일 읽기와 결과 파일 쓰기뿐. 그 대신:
  - ③의 시험 명령은 **띄우는 프로그램(review-run, 사람·AI 아닌 코드)이 미리 돌려** 출력을 "검사 재료" 파일에 넣는다. 돌리는 명령은 허용 목록만: 길 안내 ③ 절의 백틱(`)으로 감싼 명령 중 `npm test` · `node --test …` · `node --check …` 로 시작하고 `;` `&` `|` `>` `<` `` ` `` `$` 가 없는 것 + 항상 `npm test`(중복 없이). 다른 명령은 돌리지 않는다.
  - **검사 도장은 문지기가 찍는다**(규칙: 도장은 문지기 장치만 `writeStamp`). 명령 `stamp --role=review` 대신, **검사 결과 파일(`<길 안내>.review.md`)을 쓰려는 순간**을 문지기(`model-gate.mjs` `decideTool`)가 검사 시작 도장으로 본다. 조건은 지금의 `stamp --role=review`와 똑같다: 길 안내 상태가 `implemented`, 이 대화에 아직 검사 도장 없음, 모델·강도가 검사 기준 이상, 이 대화가 설계·구현 대화가 아님, 첫 글에 `NEW_CHAT_MARKER`가 있음. 조건이 안 맞으면 지금처럼 막고 안내 글. 클로드·제미나이 둘 다 같은 규칙(클로드 검사는 명령으로 먼저 도장을 찍으니 쓰기 때는 이미 도장이 있어 두 번 찍히지 않는다).
  - **검사 마감(`review-done`)은 띄우는 프로그램이** 결과 파일 첫 줄 `지적: N건 (설계 탓 a · 구현 탓 b)`을 읽어 `recordReview`로 적는다(검사 도장이 없으면 `recordReview`가 거절 — 그대로 둔다). 첫 줄을 못 읽으면 마감하지 않고 실패로 알린다(메인이 읽고 판단).
  - **끝난 뒤 바뀐 파일 대조·되돌리기**: 띄우기 직전 상태(`snapshotChanges`)와 비교해 결과 파일·검사 재료 파일·도장 파일·훅이 늘 쓰는 파일(`HOOK_WRITTEN`) 말고 바뀐 파일은 **띄우기 전에 깨끗했던 파일만 되돌린다**(git이 추적하는 파일은 `git checkout -- <파일>`, 새로 생긴 추적 안 되는 파일은 지움). 띄우기 전에 이미 바뀌어 있던 파일은 되돌리지 않고 알리기만 한다(대표님·다른 일의 변경을 지우지 않게). 되돌린 것·알린 것은 정리 줄에 모두 적는다.
- 어느 쪽이 검사할지는 묶음 1 규칙(`pickEngine({role: 'review', implementer, tanks})`): 기본 `--engine=auto`. 규칙이 기다림이면 띄우지 않는다. `--engine=claude|gemini`로 규칙과 다른 쪽을 고르면 `--why="…"`가 있어야 하고(없으면 거절) 맡긴 일 기록에 `override`·`why`가 남는다.
- 제미나이 검사 모델은 `gemini-4-neon-xhigh`(기준표 검사 = 제미나이 neon·xhigh). 글은 `-p` 인자로 넘긴다(노드가 셸 없이 띄우므로 따옴표·줄바꿈이 그대로 간다 — `write-tech-post.mjs` `runGeminiCli`와 같은 방식). `--print-timeout 1800s`, 노드 쪽 시간 제한 35분. 작업 폴더는 저장소(그래야 훅·파일 읽기가 됨).
- 공통 규칙 0번 2항: `scripts/` 수정 → `npm test`, 실패는 실패로 보고. 구현 보조는 진짜 `agy.exe`·`claude.exe`를 띄우지 않는다(시험은 가짜 실행기만), 진짜 길 안내의 도장 파일을 건드리지 않는다, 커밋·`git add` 하지 않는다. 진짜 띄우기는 메인이 한다.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: 이 길 안내, `scripts/review-run.mjs` 전체, `scripts/tests/review-run.test.mjs`, `scripts/model-gate.mjs` 36~62줄(`parseHookInput` — 제미나이 `write_file`·`edit_file`의 `filePath`), 190줄(`NEW_CHAT_MARKER`), 376~498줄(`slipPathOf`·`decideTool` — 특히 5번 "구현·검사 시작 도장"의 검사 조건), 596~620줄(도장 쓰기·막기 출력), `scripts/tests/model-gate.test.mjs`(도장 시험 모양), `scripts/route-slip.mjs`(`readStamps`·`slipStatus`·`recordReview`·`buildHandoffText`·`SECTION_TITLES`), `scripts/ai-split.mjs`(`pickEngine`·`readTanks`·`readAgyTank`·`updateTankCache`·`recordDelegationRun`), `scripts/blog/write-tech-post.mjs` 56~90줄(`resolveAgyExe`·`buildAgySettings`)·470~560줄(`runGeminiCli` — agy 띄우는 모양), `knowledge/model-tiers.json`.
- agy `--output-format stream-json` 출력 모양(12/14 실측, 한 줄에 JSON 하나):
  ```
  {"event":"init","conversation_id":"f4edfca3-…","init":{"model":"gemini-4-hydrogen-high","cwd":"…","tools":[…]}}
  {"event":"step_update","step_update":{"conversation_id":"…","step_index":2,"state":"ACTIVE","step_type":"tool","tool_name":"write_file","tool_info":{"name":"write_file","parameters":{…}}}}
  {"event":"step_update","step_update":{"conversation_id":"…","step_index":2,"state":"ERROR","step_type":"tool","tool_name":"write_file","duration_seconds":0.1,"tool_info":{"name":"write_file","parameters":{…},"error":{"type":"TOOL_ERROR","message":"permission check failed for write_file …"}}}}
  {"event":"result","result":{"conversation_id":"…","status":"SUCCESS","response":"…","duration_seconds":6.0,"num_turns":1,"usage":{…},"denied_actions":[{"action":"command","display_name":"Bash"}]}}
  ```
  물어볼 수 없어 자동 거절되어 대화가 끝나면 `response`가 빈 글이고 표준 오류에 `no output produced — a tool required the "command" permission that headless mode cannot prompt for` 가 찍힌다.

**바꿀 파일**
1. `scripts/model-gate.mjs` — `decideTool`:
   - 새 내보내기 `reviewSlipOfFile(filePath, projectDir)`: 경로(역슬래시·절대 경로 모두)에서 `knowledge/handoff/route-slips/<이름>.review.md`를 찾아, 짝 길 안내 `<이름>.md`가 있으면 그 절대 경로, 아니면 null.
   - 5번의 검사 조건(설계·구현 대화가 아님 + 첫 글에 `NEW_CHAT_MARKER`)을 함수 하나(예: `reviewSessionProblem({doc, session, input, readFirst, slipRel, current, tierTable})` → 막을 글 또는 null)로 빼서 5번과 새 5-2번이 같이 쓴다(5번의 동작·글은 그대로).
   - 새 5-2번(경로 검사 1·2번 다음, `route` 처리 앞이나 뒤 어디든 `route`가 없을 때도 돌게): `input.tool`이 쓰기(클로드 `Write`·`Edit`, 제미나이 `write_file`·`edit_file`)이고 `reviewSlipOfFile`이 길 안내를 찾았고 그 상태가 `implemented`일 때만 → 지금 모델 읽기 → 검사 기준 미달이면 `guide('review', …)`로 막음 → 이 대화(`current.session ?? input.session`)의 검사 도장이 이미 있으면 통과 → `reviewSessionProblem`이 글을 주면 막음 → 아니면 `{action: 'stamp', slipPath, stamp: {role: 'review', step: 'start', app, family, effort, model, session, at, via}}`(5번과 같은 모양). 상태가 `implemented`가 아니면(설계 중·검사 끝·닫힘) 손대지 않고 통과.
2. `scripts/review-run.mjs`:
   - 옵션·인자: `--engine=auto|claude|gemini`(기본 auto), `--why="…"`. `runReview` 옵션에 `findAgy = resolveAgyExe`(write-tech-post에서 필요할 때 동적 import — 묶음 1에서 쓴 방식), `readGeminiTank = readAgyTank`, `runCommandImpl`(검사 재료용 명령 실행, 기본은 `spawnSync`로 셸 없이 — `npm`은 윈도우에서 `npm.cmd`라 `shell: true`가 필요하면 그 한 경우만, 명령은 허용 목록 검사를 통과한 것만), `revertImpl`(되돌리기, 기본 git/지우기) 주입 칸을 더한다.
   - 고르기: 구현자(마지막 implement 도장 `app`)와 `readTanksImpl` 값으로 `pickEngine` → `auto`면 그 엔진, 기다림이면 `검사를 띄우지 않았습니다: <reason>`·종료 2. `--engine`이 규칙과 다르고 `--why`가 없으면 거절·종료 2. 남은 양을 못 읽었거나 구현자를 모르면 `auto`는 제미나이(반대쪽을 모르면 검사 기본값 `tiers.reviewer.both`의 앱).
   - 클로드 길: 지금 그대로(묶음 1의 경고 줄은 "규칙과 다른 쪽을 골랐을 때"만 나오게 바꿈: `--engine=claude --why` 덮어쓰기면 `⚠ 규칙은 제미나이 차례 — 덮어쓰기: <why>`).
   - 제미나이 길(새 함수 `runGeminiReview`):
     a. 검사 재료 파일 `knowledge/handoff/route-slips/<이름>.review-input.md` 만들기(새 내보내기 `buildReviewInput({slipPath, slipRel, projectDir, runCommand, now})` → 글): 머리 줄 `# 검사 재료 · <길 안내 이름> (띄우는 프로그램이 <한국 시각>에 만듦 · 이 파일은 고치지 않는다)`; `## 이 길 안내로 남긴 커밋` — `git log --format="%h %ad %s" --date=iso --grep="길 안내: <slipRel>"`(없으면 "커밋 없음 — 바뀐 파일은 작업 폴더에 있다")와 커밋마다 `git show --stat --format= <hash>`(커밋 5개·줄 80개 상한); `## ③ 시험 출력` — 허용 목록 명령(①)마다 `### \`<명령>\` (종료 코드 N)`와 출력 끝 40줄, 단 `npm test`는 `ℹ tests|pass|fail|cancelled|skipped` 줄과 `not ok` 줄(최대 50줄)만. 새 내보내기 `pickSectionThreeCommands(slipText)` → 명령 목록.
     b. 띄우기 직전 바뀐 파일 상태를 찍는다(재료 파일을 쓴 **다음**).
     c. 설정 파일(임시 폴더)과 인자: `['--model', 'gemini-4-neon-xhigh', '--disable-slash-commands', '--settings', <설정 경로>, '--output-format', 'stream-json', '--print-timeout', '1800s', '-p', <글>]`. 새 내보내기 `GEMINI_REVIEW_MODEL = 'gemini-4-neon-xhigh'`, `buildGeminiReviewSettings()`, `buildGeminiReviewArgs({settingsPath, prompt})`.
     d. 글은 새 내보내기 `buildGeminiReviewPrompt({slipRel, tiers, inputRel})` — 줄 순서 고정: ① `이 글은 ${tiers.reviewer['claude-out'].label} 새 대화에 붙여 넣습니다. 설계·구현한 대화에서 하면 안 됩니다.`(문지기 첫 글 검사용 `NEW_CHAT_MARKER` 포함) ② `이 대화는 화면 없이 돈다(메인이 npm run review-run으로 띄움, 2026-12-14 대표님 결정 '명령 없이 검사'). 명령(터미널) 도구는 막혀 있어 쓰지 않는다. 대표님께 묻지 않고 끝까지 한다.` ③ `길 안내 한 장: <slipRel>` ④ `- 길 안내를 처음부터 끝까지 읽는다. ③의 시험은 띄우는 프로그램이 미리 돌려 둔 출력이 <inputRel>에 있다 — 그 출력 줄을 결과 파일에 그대로 옮겨 적는다. 바뀐 코드는 같은 파일의 커밋 목록을 보고 파일을 직접 읽는다.` ⑤ `- 문제는 안전선 위반·실제 오류·데이터 끊김의 증거가 있을 때만 적는다. 문제마다 근거와 "설계 탓"·"구현 탓"을 함께 적는다.` ⑥ `- 결과는 파일 <이름>.review.md(<reviewRel>)에 쓴다. 이 파일을 처음 쓰는 순간 검사 도장이 찍힌다. 첫 줄은 꼭 \`지적: N건 (설계 탓 a · 구현 탓 b)\` 모양으로 쓴다(띄우는 프로그램이 이 줄로 검사 마감을 적는다).` ⑦ `- 결과 파일 말고 다른 파일은 만들거나 고치지 않는다(끝난 뒤 바뀐 파일을 대조해 되돌린다). 코드는 고치지 않는다.` ⑧ `- 화면 위 안내판의 붙여 넣을 글·stamp·review-done 명령은 이 대화에서 하지 않는다(띄우는 프로그램이 대신한다).`
     e. 흐름 추적(새 내보내기 `createGeminiTracker()`): `init`의 `conversation_id`, `write_file`·`edit_file` 단계 중 결과 파일 경로가 든 것의 성공(`DONE`)·실패(`ERROR` + 메시지), 모든 `ERROR` 단계(도구·메시지 짧게), `result`의 `status`·`duration_seconds`·`num_turns`·`denied_actions`·`response` 앞 200자. 출력 한 줄씩 진행 글로(클로드 길과 같은 ✔·✖·■ 모양).
     f. 끝난 뒤: 결과 파일 첫 줄을 새 내보내기 `parseReviewHeadline(text)` → `{findings, design, impl}` 또는 null(정규식: `지적\s*[:：]\s*(\d+)\s*건` 그리고 `설계\s*탓\s*(\d+)`·`구현\s*탓\s*(\d+)`; 첫 줄에서 못 찾으면 첫 5줄 안에서). 읽으면 `recordReview(slipPath, …)`(거절되면 그 이유를 정리 줄에) → 검사 마감. 이 대화(`conversation_id`)의 검사 도장이 도장 파일에 있는지 확인해 정리 줄에(`검사 도장: 제미나이 neon · xhigh(대화 <앞 8자>)` 또는 `안 찍힘`).
     g. 바뀐 파일 대조(새 내보내기 `revertUnexpected({before, after, unexpected, projectDir, revertImpl})` → `{reverted: [...], alertOnly: [...]}`): ①의 되돌리기 규칙. expected는 결과 파일·재료 파일·도장 파일.
     h. 맡긴 일 기록: `recordDelegationRun`에 `engine: 'gemini'`, `family: 'neon'`, `effort: 'xhigh'`, `before`(띄우기 전 남은 양), `after: {gemini: 띄운 뒤 readGeminiTank()의 gemini 값}`(읽으면 `updateTankCache(…'gemini'…)`), `minutes`(`duration_seconds`/60, 소수 1자리), `turns`(`num_turns`), `session`(`conversation_id`), 덮어쓰기면 `why`.
     i. 성공 조건: 종료 코드 0, `result.status === 'SUCCESS'`, 검사 도장 있음, 검사 마감 적힘, 되돌린 파일·알린 파일 0. 아니면 1. 실패 때 정리 줄 끝에 `다음 길: 결과 파일을 메인이 읽고 판단하거나, npm run route -- handoff <길 안내> --to=review 글을 제미나이 새 대화에 붙여 넣기`.
     j. `--dry-run`: 고른 엔진·이유, (제미나이면) 프로그램 경로·인자(글 제외)·설정 JSON·글 전체·재료로 돌릴 명령 목록만 보이고 아무것도 돌리지 않는다(재료 파일도 안 만듦).
   - 파일 머리 주석을 고친다: 클로드·제미나이 두 길, 제미나이는 명령 없이 검사(12/14 실측·대표님 결정), 도장은 결과 파일 쓰기 때 문지기가.
3. `scripts/workflow-map.mjs` — S_REVIEW `scripts`의 `review-run.mjs` 라벨을 `'검사 대화를 메인이 화면 없이 띄우기 — 덜 쓴 쪽(구현 반대 회사): 클로드 Opus 엑스트라 높음 / 제미나이 Neon XHigh 명령 없이(npm run review-run, 12/14)'`로. `checks`에 `'제미나이 검사 띄우기: 명령 막기·결과 파일 쓰기 때 검사 도장·첫 줄로 마감·밖 파일 되돌리기 시험(review-run.test.mjs·model-gate.test.mjs)'` 한 줄(두 통 줄 다음).
4. 시험: `scripts/tests/model-gate.test.mjs`(5-2번), `scripts/tests/review-run.test.mjs`(제미나이 길·고르기·재료·되돌리기). 기존 기대값은 바꾸지 않는다 — 단 묶음 1의 "⚠ 규칙상 이 검사는 제미나이 차례" 줄을 기대하는 시험은 이번 설계로 동작이 바뀌므로(auto면 제미나이를 띄움) 그 시험만 새 동작에 맞게 고치고 보고에 적는다.

**건드리면 안 되는 파일**: `scripts/route-slip.mjs`(`buildHandoffText`·`recordReview` 그대로 씀), `scripts/model-stamp.mjs`, `scripts/ai-split.mjs`(읽기만), `scripts/blog/write-tech-post.mjs`(읽기만), `knowledge/model-tiers.json`, `.agents/hooks.json`·`.claude/settings.json`, `CLAUDE.md`·`AGENTS.md`·`.agents/`(문서는 메인), `knowledge/workflow-map/discussions.json`, 진짜 길 안내의 `.stamps.json`·`.review.md`, `~/.gemini`·`~/.claude` 아래 파일.

## ③ 끝단 시험과 통과 기준
1. 문지기 5-2(임시 폴더 길 안내, 가짜 `readCurrent`·`readFirst`): ① 상태 `implemented` + 제미나이 neon·xhigh + 새 대화 + 첫 글에 표시 → `write_file`로 `…/<이름>.review.md`(윈도우 절대 경로·역슬래시) 쓰기가 `stamp`(role review, app gemini, session = 그 대화) ② 같은 대화에 검사 도장이 이미 있으면 통과(도장 안 늘어남) ③ 설계 대화(도장의 session과 같음)가 쓰면 막음 ④ 첫 글에 표시 없으면 막음 ⑤ 제미나이 hydrogen·high면 막음(기준 미달) ⑥ 상태 `design`·`reviewed`·`closed`면 손대지 않고 통과 ⑦ 길 안내 아닌 파일·`.review.md`가 아닌 파일은 통과 ⑧ 클로드 `Write`도 같은 규칙 ⑨ 기존 5번(`stamp --role=review`) 시험 그대로 통과.
2. `pickSectionThreeCommands`: ③ 절의 `` `npm test` ``·`` `node --test a.test.mjs b.test.mjs` ``·`` `node --check x.mjs` ``는 뽑고, `` `npm run split -- status --fresh` ``·`` `node -e "…"` ``·`` `npm test; rm -rf x` ``·`` `node --test a | tee b` ``는 안 뽑음, ③ 밖 절의 명령은 안 뽑음, `npm test`는 없으면 더하고 있어도 한 번만.
3. `buildReviewInput`(가짜 `runCommand`): 커밋 줄·`--stat`·명령별 종료 코드·끝 40줄, `npm test`는 요약 줄과 `not ok` 줄만, 커밋 없으면 "커밋 없음" 글.
4. `buildGeminiReviewPrompt`: 줄 순서 ①~⑧, 첫 줄에 `NEW_CHAT_MARKER`, `stamp`·`review-done` 명령 줄이 **없음**, 재료 파일 경로·결과 파일 경로·`지적: N건 (설계 탓 a · 구현 탓 b)` 문구 있음. `buildGeminiReviewArgs`: `--model gemini-4-neon-xhigh`, `--print-timeout 1800s`, `--dangerously-skip-permissions` **없음**. `buildGeminiReviewSettings`: deny에 `command(*)`·`mcp(*)`·`read_url(*)`·`execute_url(*)`, allow 빈 목록, `toolPermission: 'request-review'`.
5. `parseReviewHeadline`: `지적: 0건 (설계 탓 0 · 구현 탓 0)` → 0·0·0, `지적: 2건 (설계 탓 1 · 구현 탓 1)`, 전각 콜론, 둘째 줄에 있어도 읽음, 없으면 null.
6. `runReview` 제미나이 길(가짜 agy 흐름·임시 git 저장소): ① 구현자 클로드·클로드 주간 0.84 → auto가 제미나이, 인자·글이 위와 같음 ② 가짜 흐름이 결과 파일을 쓰고(가짜 실행기가 파일을 만들고 문지기 대신 시험이 도장을 넣음) 첫 줄 `지적: 1건 (설계 탓 0 · 구현 탓 1)` → `recordReview`가 적힘·종료 0·맡긴 일 기록 두 줄(`engine: 'gemini'`·`session` = 가짜 대화 번호) ③ 결과 파일 첫 줄이 깨지면 마감 안 함·종료 1 ④ 가짜 흐름이 깨끗했던 다른 추적 파일을 고치면 되돌려짐(내용 원래대로)·새 파일은 지워짐·종료 1, 띄우기 전에 이미 바뀌어 있던 파일은 그대로 두고 알리기만 ⑤ `result.status`가 `SUCCESS`가 아니거나 응답이 비면 종료 1과 다음 길 안내 줄 ⑥ 규칙이 기다림이면 띄우지 않고 2 ⑦ `--engine=claude`인데 규칙은 제미나이·`--why` 없음 → 거절 2, `--why` 있음 → 클로드 길로 띄우고 기록에 `override: true` ⑧ `--dry-run` 제미나이: 아무것도 안 띄우고 재료 파일도 안 만듦.
7. 클로드 길 기존 시험 모두 통과(위 4번 예외 한 건만 새 동작에 맞춤).
8. `node --check scripts/review-run.mjs scripts/model-gate.mjs`, `npm test` 실패 0.
9. (메인이 함) 실제 1회: 묶음 1 길 안내(`2026-12-14-split-1-quota-rule`)를 `npm run review-run -- <그 길 안내>`(auto → 제미나이)로 띄워 도장·마감·바뀐 파일·맡긴 일 기록이 끝까지 맞는지. 이어서 이 길 안내도 같은 방법으로 검사.

## ④ 멈추고 위 모델에 넘길 조건
- 문지기 5-2를 넣으려면 기존 `model-gate` 시험의 기대값을 바꿔야 할 때.
- `parseHookInput`이 제미나이 `write_file`의 경로를 이 길 안내와 다른 칸에 담고 있어 `filePath`를 못 얻을 때(추측으로 칸 이름을 만들지 말고 멈춤).
- 윈도우에서 셸 없이 `npm`을 못 띄워 `shell: true`가 넓게 필요해질 때(허용 목록 밖 명령이 셸로 갈 수 있으면 멈춤).
- 이 길 안내에 없는 파일을 바꿔야 할 때. 고치지 말고 무엇이 막혔는지만 보고한다.

## ⑤ 커밋 서명
- 구현 보조는 커밋하지 않는다. 메인(Opus)이 대조·실제 1회 뒤 커밋: 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-14-split-2-1-gemini-review.md` 줄, 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. 훅(`model-gate.mjs`)·실행기(`review-run.mjs`)를 바꾸므로 메인이 실전 시험 메모를 건다.

## ⑥ 상대 AI 기능 사실 확인
- 제미나이 명령줄 `~/.gemini/bin/agy.exe` 1.5.30. `agy --help`(12/14): `--model`·`--effort`·`--settings`(JSON 또는 파일 경로, 이번 대화에만)·`--output-format text|json|stream-json`·`--print-timeout`·`--disable-slash-commands`·`--dangerously-skip-permissions`·`--sandbox`. `agy models`에 `gemini-4-neon-xhigh  Gemini 4 Neon (XHigh)` 있음.
- 권한 규칙(공식 문서 antigravity.google/docs/permissions): `command(prefix)`·`write_file(/path)`·`read_url(domain)`·`mcp(server/tool)`, 우선순위 Deny > Ask > Allow. 화면 없는 모드에서 물어야 하는 도구는 자동 거절(12/14 실측, 대화 끝남).
- 명령줄 대화도 저장소 폴더에서 돌리면 우리 훅(`.agents/hooks.json` — 문지기 `PreToolUse` `run_command|write_file|edit_file`, 안내판 `PreInvocation`, 시작 브리핑)이 돈다(12/14 실측 2). 대화 기록은 `~/.gemini/antigravity-cli/brain/<번호>/.system_generated/logs/transcript.jsonl`, 문지기가 경로를 못 받으면 2-2로 두 폴더를 다 찾는다.
- 클로드 쪽 검사 띄우기(review-run 클로드 길)는 그대로 쓴다(12/14 묶음 4 실전 통과).

## 지도에서 뽑은 것 (자동)
### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs, scripts/tests/data-consumption-map.test.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs, scripts/workflow-map-outputs.mjs, scripts/youtube-analytics-server.mjs, scripts/open-dashboard.mjs, scripts/work-memo.mjs, scripts/owner-comment-watch.mjs, scripts/owner-write-push.mjs, scripts/session-briefing-hook.mjs, scripts/session-briefing-core.mjs, scripts/briefing.mjs, scripts/handoff-auto.mjs, scripts/safe-pull.mjs, scripts/git-lock.mjs, scripts/pc-sync.mjs, scripts/pc-setup.mjs, scripts/ensure-pip-tool.mjs, scripts/loop-report.mjs, scripts/growth-rules.mjs, scripts/repair-records.mjs, scripts/stage-history.mjs, scripts/model-stamp.mjs, scripts/route-slip.mjs, scripts/review-run.mjs, scripts/ai-split.mjs, scripts/model-gate.mjs, scripts/report-check.mjs, scripts/agy-compact-watch.mjs, scripts/ai-pair-ledger.mjs, scripts/work-note.mjs, scripts/agent-concurrency-guard.mjs
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json, knowledge/wiki-maintenance-state.json, knowledge/data-consumption-map.md, knowledge/workflow-map/discussions.json, data/ai-split/ · 씀 knowledge/workflow-map/README.md, data/ai-split/
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 / 클로드·제미나이 4대 감시 훅·시작 브리핑 7기능 동일성 및 제미나이 커밋 1회 검수 알림(ai-parity.test.mjs) / 메모·아이디어 마감↔논의 과정·지도 5대 판 유기적 자동 연동 및 저장 전 일치 잠금(work-memo.mjs · commit-guard.mjs) / 실전 확인 3갈래(real·pending·unit-is-real) 강제 및 서버·훅·루프·실행기 단위시험 단독 완료 차단(checkDecisionVerify) / 새 논의 초기 대화 맥락 코멘트 누락 차단(commit-guard.mjs) / 두 통 나누기 규칙(5시간 80%·주간 예비 25%·검사는 구현 반대 회사·모르면 기본 순서) 시험(ai-split.test.mjs) / 14일 주기 위키 정리 도래 확인
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정, ⑧ 비밀·참고자료·큰 파일·위험 명령 차단
