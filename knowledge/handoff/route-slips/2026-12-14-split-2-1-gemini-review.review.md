지적: 5건 (설계 탓 3 · 구현 탓 2)

- 길 안내: `knowledge/handoff/route-slips/2026-12-14-split-2-1-gemini-review.md`
- 대상 커밋: `3f88a8b5` (`feat(review-run): 제미나이 검사를 화면 없이 띄우기(명령 없이 검사) · 결과 파일 쓰기 때 검사 도장 · 덜 쓴 쪽 고르기 (한 창 지휘 2-1) + 묶음 1 검사 지적 2건 고침`)
- 검사 방식: 제미나이 Gemini 4 Neon (XHigh) · 명령 없이 검사 (`2026-12-14-split-2-1-gemini-review.review-input.md` 시험 출력 및 변경 파일 직접 대조)

## 1. 지적 사항

### 1) [설계 탓] `runGeminiReview`가 이번 대화의 도장(`myStamp`)과 빈 응답 여부를 확인하기 전에 `recordReview`를 호출해, 실패한 실행이 도장 파일을 `reviewed`로 굳혀 버림
- **근거**:
  - `scripts/review-run.mjs` 476~488줄은 `run.code === 0 && t.result?.status === 'SUCCESS'`만 보고 곧바로 `recordReview(slip, headline)`(483줄)를 호출한다. 이번 대화의 도장 확인 `myStamp`(489줄)와 `!t.result.responseEmpty` 확인(501줄)은 모두 `recordReview` **뒤**에 있다.
  - `scripts/route-slip.mjs` 175줄의 `recordReview`는 `doc.stamps.some((s) => s.role === 'review')`만 확인하고 `session === t.conversationId`는 보지 않는다.
  - 실제 오늘 실전 기록인 `knowledge/handoff/route-slips/2026-12-14-split-1-quota-rule.stamps.json` 27~36줄과 `data/ai-split/DESKTOP-UA9AKL2.jsonl` 5~6줄이 증명하듯, 실패(`result: "fail"`)로 끝난 첫 실행(`fbd031f4`)도 `PreToolUse` 훅을 통과하면서 `role: "review"` 도장을 `.stamps.json`에 이미 남긴다.
  - 따라서 다음 두 경우에 실패 실행이 `.stamps.json`을 `reviewed` 상태로 굳혀 버린다:
    1. 결과 파일이 쓰인 뒤 도구 자동 거절 등으로 `status: 'SUCCESS'`·`response: ''`(`responseEmpty: true`, 길 안내 29줄 실측 모양)로 끝나면, 483줄이 `doc.review`를 기록한 뒤 501줄이 `ok = false`(종료 코드 `1`, `result: 'fail'`)를 반환한다. 실제로 기존 단위 시험 `scripts/tests/review-run.test.mjs` 559~564줄(`response: ''`)도 이 경로를 타고 `doc.review`를 기록한 채 실패로 끝난다(547·556·571줄과 달리 해당 시험에만 `review === null` 단언이 빠져 있음).
    2. 이전 실패 실행이 `review` 도장(또는 `.review.md`)을 남긴 상태에서 다음 실행의 `myStamp`가 비어 있거나 이번 실행이 `.review.md`를 쓰지 않아도, 483줄이 옛 도장·옛 결과 파일로 `recordReview`를 성공시켜 `doc.review`를 적은 뒤 489·501줄에서 `검사 도장: 안 찍힘`·종료 `1`로 끝난다.
  - **영향**: 실패(`exit 1`)로 보고되고 `다음 길:`이 출력되지만 `.stamps.json`은 이미 `status: 'reviewed'`가 되어, `readyForReview`(`review-run.mjs` 102줄)가 재실행을 `"이미 검사 결과가 있습니다"`로 막고, 문지기 5-2(`model-gate.mjs` 454줄)도 `implemented`가 아니라 도장을 찍지 않으며, 안내판도 `마감 기다림`으로 잘못 표시한다(`.stamps.json`은 문지기가 수동 수정도 막는다).
- **분류 이유**: 길 안내 ①(14줄)과 ②-2.f(46줄)가 `myStamp`·`responseEmpty` 확인 전에 `recordReview`를 부르도록 순서를 정했고, `recordReview`가 특정 대화 번호(`conversation_id`)가 아닌 아무 `review` 도장 1개만 본다는 점을 설계에서 놓쳤다.
- **권장 수정**: `myStamp` 계산을 476줄 앞으로 올리고, `run.code === 0 && t.result?.status === 'SUCCESS' && !t.result.responseEmpty && myStamp && changes.expected.includes(reviewRel)`일 때만 `recordReview(slip, headline)`을 호출한다. `review-run.test.mjs` 559~564줄에 `assert.equal(readStamps(join(dir, SLIP_REL)).review, null)`을 추가하고, "이전 실패 실행의 `review` 도장이 남아 있을 때 새 실행에 `myStamp`가 없으면 마감하지 않음" 시험을 더한다.

### 2) [설계 탓] `buildReviewInput`의 `npm test` 출력 필터가 Node `spec` 리포터의 실패 줄(`✖`)을 모두 버려, 시험 실패 시 명령 없는 검사가 어느 시험이 깨졌는지 알 수 없음
- **근거**:
  - `package.json` 90줄(`"test": "node --test ..."`)은 기본 `spec` 리포터로 돌며, 실제 `review-input.md` 35~39줄(`ℹ tests 1895`, `ℹ pass 1895`, `ℹ fail 0` ...)이 이 환경의 `npm test`가 `spec` 형식임을 확인해 준다.
  - 같은 저장소의 `scripts/commit-guard.mjs` 325~327줄(`^[ℹ#] ${word}`)과 355줄(`/^(?:not ok|✖) .+$/gm`)이 보여주듯, `node --test`의 `spec` 리포터(`ℹ` 요약)는 실패한 시험을 `✖ ...`로 출력하고, `not ok`는 TAP 리포터(`#` 요약)의 출력이다.
  - 그러나 `scripts/review-run.mjs` 266~269줄은 `/^\s*ℹ\s+(tests|pass|fail|cancelled|skipped)\b/` 또는 `/^\s*not ok\b/`만 남기고 `.slice(0, MATERIAL_NPM_TEST_LINES)`로 자른다.
  - **영향**: `npm test`에서 시험이 실제로 실패하면 `ℹ` 요약 5줄이 잡혀 `key.length > 0`이 되므로 끝 40줄 폴백(`lines.slice(-MATERIAL_TAIL_LINES)`)도 타지 않고, 모든 `✖` 실패 줄이 통째로 버려진다. 명령 도구가 막힌 제미나이 검사 대화는 `종료 코드 1`과 `ℹ fail N` 숫자만 받고 어느 시험이 왜 실패했는지 알 수 없다(TAP 출력일 때도 `#` 요약 줄이 빠지며, 실패가 50줄을 넘으면 맨 끝 요약 5줄이 `.slice(0, 50)`에 잘린다).
- **분류 이유**: 길 안내 ②-2.a(41줄)가 `spec` 리포터의 `ℹ`와 TAP 리포터의 `not ok`를 섞어 지정했고, ③-3 단위 시험(`scripts/tests/review-run.test.mjs` 300줄)도 실제 `node --test`가 내지 않는 혼합 문자열(`ℹ tests 10\nnot ok 2 - 깨짐`)로만 검증했다.
- **권장 수정**: 요약 줄은 `/^\s*[ℹ#]\s+(tests|pass|fail|cancelled|skipped)\b/`, 실패 줄은 `/^\s*(?:not ok\b|✖)/`(비단어 문자 `✖` 뒤에 `\b`를 쓰지 않음)로 따로 모아 실패 줄만 상한(예: 45줄)으로 자르고 요약 줄은 늘 끝에 붙인다. `review-run.test.mjs`에 실제 `spec` 형식(`✖ 실패 이름` + `ℹ fail 1`) 시험을 추가한다.

### 3) [설계 탓] `model-gate.mjs` 5-2(결과 파일 쓰기 때 검사 도장)에 보조 에이전트(`input.subagent`) 차단이 빠져 2-1의 가짜 도장 방지 규칙을 우회함
- **근거**:
  - `scripts/model-gate.mjs` 438~441줄(2-1)과 `CLAUDE.md` 20줄은 "보조 에이전트 안에서는 도장 찍기를 못 한다(훅에는 부른 대화의 모델이 보여 도장이 거짓이 된다)"를 고정 규칙으로 둔다.
  - `.claude/settings.json` 48줄은 `Write|Edit`에도 `model-gate.mjs`를 걸고 있고, `parseHookInput`(`scripts/model-gate.mjs` 68줄)은 `Write`/`Edit` 호출에도 `input.subagent`를 채운다.
  - 그런데 2-1은 `if (route && input.subagent ...)`로 명령(`Bash`/`PowerShell`)만 막고 있어, 새로 추가된 두 번째 도장 경로인 5-2(`scripts/model-gate.mjs` 450~469줄, `WRITE_TOOLS`의 `.review.md` 쓰기)는 `route === null`이라 2-1을 건너뛴다.
  - **영향**: `NEW_CHAT_MARKER`로 시작한 클로드 Opus 새 대화(아직 `stamp --role=review` 전)가 하위 보조 에이전트(`sonnet-worker`·`haiku`)에게 `.review.md` 작성을 시키면, 5-2가 `readActorModel`이 아닌 `readCurrent`(부른 Opus 대화 기록)를 읽어 `family: 'opus', effort: 'xhigh'`로 거짓 검사 도장을 찍는다.
- **분류 이유**: 길 안내 ②-1(34~35줄)이 5-2 조건을 열거할 때 5번의 `reviewSessionProblem`만 빼서 공유하도록 적고, 바로 위 2-1(`input.subagent` 차단)이 `route` 명령에만 걸려 있어 `Write`/`Edit` 도장 경로가 빠진다는 점을 설계에서 놓쳤다.
- **권장 수정**: `scripts/model-gate.mjs` 5-2 안(`slipStatus(doc) === 'implemented'` 분기 맨 앞)에 `if (input.subagent) return {action: 'deny', message: ...};`를 추가하고, `scripts/tests/model-gate.test.mjs`에 보조 에이전트의 `.review.md` `Write` 차단 시험을 더한다.

### 4) [구현 탓] `runReview`에서 남은 양 읽기 실패·구현자 미상일 때 `--engine`으로 덮어쓰면 로그는 `덮어쓰기`를 찍고 `--why`를 강제하면서 맡긴 일 기록에는 `override: false`, `picked: null`로 남김
- **근거**:
  - `scripts/review-run.mjs` 548~568줄은 `readTanksImpl`이 실패(`null`·예외)하거나 `implementer`를 몰라도 `ruleEngine`(구현 반대 회사 또는 `tiers.reviewer.both.app`)을 정하고, `const override = engine !== ruleEngine;`(563줄)로 덮어쓰기를 판정한다. `override && !why`이면 종료 코드 `2`로 막으며(`맡긴 일 기록에 남습니다`, 565줄), `--why`가 있으면 `⚠ 규칙은 <엔진> 차례 — 덮어쓰기: <why>`(568줄)를 출력한다.
  - 그러나 실제 기록 호출(`scripts/review-run.mjs` 511줄·635줄)은 `ruleEngine`이 아니라 `picked: pick === undefined ? undefined : pick.engine`을 넘긴다. `pick`이 `undefined`이면 `scripts/ai-split.mjs` 404~405줄(`picked: picked ?? null`, `override: picked !== undefined && picked !== engine`)이 `picked: null, override: false`로 기록한다.
  - 기존 시험 `scripts/tests/review-run.test.mjs` 248~257줄에서도 `implementer: 'claude'`·`readTanksImpl` 예외 상황에서 `--engine=claude --why=시험: 남은 양 읽기 고장`으로 덮어쓰기를 실행하고도 `rows[0].picked === null`, `rows[0].override === false`로 어긋난 값이 기록된다.
  - **영향**: `splitBriefingLine`(`scripts/ai-split.mjs` 439줄)의 `덮어쓰기 N` 집계와 `npm run split -- list`(`scripts/ai-split.mjs` 564줄)의 `(규칙은 …, 덮어씀)` 표시에서 해당 덮어쓰기가 누락된다.
- **분류 이유**: 길 안내 ①(16줄)은 `--engine`이 규칙과 다르면 맡긴 일 기록에 `override`·`why`가 남는다고 정했으나, 구현에서 563줄의 `ruleEngine` 기준 판정을 추가하고도 511·635줄의 `picked` 인자를 묶음 1의 `pick === undefined ? undefined : pick.engine` 그대로 둔 구현 누락이다.
- **권장 수정**: `ctx`에 `ruleEngine`을 담고 511·635줄에서 `picked: ruleEngine`을 넘긴다(`ruleEngine`이 `null`(기다림)이어도 `null !== undefined && null !== engine`이라 `override: true`가 맞고, `'claude'`/`'gemini'`면 `override === (engine !== ruleEngine)`과 정확히 일치한다). `review-run.test.mjs` 255~256줄도 `picked: 'gemini', override: true`로 맞춘다.

### 5) [구현 탓] `snapshotChanges`·`defaultRevert`가 한글(비ASCII) 파일 경로 이스케이프를 풀지 못하고, `rmSync({force: true})`가 미삭제를 성공(`ok: true`)으로 보고함
- **근거**:
  - `scripts/review-run.mjs` 145·149줄은 `git status --porcelain --untracked-files=all`을 `-c core.quotePath=false`(또는 `-z`) 없이 실행해 따옴표만 벗긴다(`line.slice(3).replace(/^"|"$/g, '')`).
  - Git 기본 설정(`core.quotePath = true`)에서는 한글 등 비ASCII 파일 이름이 `"\355\225\234\352\270\200.txt"`처럼 8진수 이스케이프로 출력되어 `path`가 실제 경로가 아닌 `\355\225\234\352\270\200.txt` 문자열이 된다(같은 저장소의 `scripts/commit-guard.mjs` 333~334줄이 `-c core.quotePath=false`를, `scripts/report-check.mjs` 126줄이 `--porcelain=v1 -z`를 명시한 이유).
  - 2-1에서 새로 추가된 `defaultRevert`(`scripts/review-run.mjs` 381~388줄)는 이 `path`를 그대로 받아 미추적 파일이면 `rmSync(join(projectDir, path), {force: true})` 뒤 무조건 `{ok: true}`를 반환한다.
  - **영향**:
    1. 검사 대화가 한글 이름의 새 파일을 만들면 `rmSync(..., {force: true})`가 존재하지 않는 `\355...` 경로에서 오류 없이 넘어가 `{ok: true}`를 돌려주므로, 실제 파일은 디스크에 남는데도 `되돌린 파일`로 잘못 보고된다.
    2. 깨끗했던 한글 추적 파일 수정은 `git checkout -- \355...`이 실패하고, 띄우기 전부터 바뀌어 있던 한글 파일은 `before`·`after` 모두 151줄 `statSync`가 실패해 `' M|gone'`으로 같아져 변경 자체가 누락된다.
- **분류 이유**: 2-1 구현에서 `defaultRevert`가 `snapshotChanges` 경로를 파일 삭제·복구에 직접 넘기도록 만들면서 비ASCII 경로 처리(`-c core.quotePath=false`)와 실제 삭제 여부 확인을 빠뜨린 구현 결함이다.
- **권장 수정**: `snapshotChanges`의 `git` 인자 앞에 `'-c', 'core.quotePath=false'`를 넣고(또는 `report-check.mjs`처럼 `--porcelain=v1 -z` 파싱), `defaultRevert`의 미추적 파일 삭제는 `existsSync(abs)`가 거짓이거나 삭제 뒤에도 파일이 남으면 `{ok: false, error: ...}`를 반환하게 고친다. `review-run.test.mjs`에 임시 git 저장소 한글 파일명 되돌리기 시험을 추가한다.

## 2. ③ 시험 출력 (`review-input.md` 원문 그대로)

### `npm test` (종료 코드 0)
```
ℹ tests 1895
ℹ pass 1895
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
```

### `node --check scripts/review-run.mjs scripts/model-gate.mjs` (종료 코드 0)
```
```

## 3. 이상 없는 항목 확인 요약
- **제미나이 실행 설정·안전선**: `buildGeminiReviewArgs`(`--model gemini-4-neon-xhigh`, `--print-timeout 1800s`, `--disable-slash-commands`, `--dangerously-skip-permissions`·`--sandbox` 미포함), `buildGeminiReviewSettings`(`command(*)`·`mcp(*)`·`read_url(*)`·`execute_url(*)` 차단, 결과 파일 경로만 대·소문자 드라이브 × 슬래시·역슬래시 4모양으로 `allow`), `buildGeminiReviewPrompt`(①~⑧ 순서·`NEW_CHAT_MARKER` 포함·`stamp`/`review-done` 명령 줄 미포함) 확인.
- **허용 명령 필터·셸 격리**: `pickSectionThreeCommands`(③ 절 밖 제외, `npm test`·`node --test`·`node --check`만 허용, 셸 메타문자 `; & | > < \` $ ( ) " '` 차단, `npm test` 중복 없이 보장) 및 `defaultRunCommand`(윈도우 `npm`만 `SAFE_CHARS_RE` 재검사 뒤 `shell: true`, `node`·`git`은 셸 없이 배열 인자 실행) 확인.
- **문지기 5-2 기본 경로·안내판**: `reviewSlipOfFile`(역슬래시·절대·상대 경로, 짝 `.md` 존재 확인), 상태 `implemented` 이외 통과, 같은 대화 중복 도장 방지, `reviewSessionProblem`(설계·구현 창 차단 + `NEW_CHAT_MARKER` 검사) 공유, `buildBoard` 안내판 문구 변경 및 `CLAUDE.md`·`.agents/rules/gemini-only.md`·`scripts/workflow-map.mjs`·`knowledge/workflow-map/discussions.json` 연결 일치 확인.
- **묶음 1 검사 지적 2건 반영(`scripts/ai-split.mjs`)**: `parseClaudeTank`의 창별 상태(`fiveHourStatus`·`weekStatus`) 분리 + `tankState`의 `rejected` 시 막은 창·초과 창 `resetsAt` 계산, `tankText`의 비율 없이 `status: 'rejected'`일 때 `한도 걸림` 표시 및 단위 시험 추가 확인.
- **금지 파일·안전선**: `route-slip.mjs`·`model-stamp.mjs`·`write-tech-post.mjs`·`model-tiers.json`·훅 설정 미변경, 가짜 성과 숫자·비밀·참고자료·과장 완료 표현 없음 확인.

## 4. 확인하지 못한 것
- 명령(터미널) 도구가 막힌 환경이라 `npm test`, `node --check`, `npm run review-run --dry-run` 등을 직접 실행하지 못했고, 띄우는 프로그램이 미리 돌려 둔 `knowledge/handoff/route-slips/2026-12-14-split-2-1-gemini-review.review-input.md` 출력과 커밋 `3f88a8b5` 변경 파일·실측 기록(`data/ai-split/DESKTOP-UA9AKL2.jsonl`, `2026-12-14-split-1-quota-rule.stamps.json`)을 직접 읽어 대조했다.

## 5. 메인 처리 (클로드 Opus, 12/14)
- 1) 채택: 마감 전에 이 대화의 도장(`myStamp`)·빈 답·이 대화의 결과 파일 쓰기 성공(`reviewWrite.ok`)을 먼저 본다. 이 대화가 쓰지 않았는지는 바뀐 파일 목록 대신 흐름 기록으로 가렸다(시험 폴더는 git이 아니라 목록이 비므로). 시험: 빈 답·옛 대화 도장만 있음·쓰기 실패 세 경우 모두 마감 안 함.
- 2) 채택: 요약 줄은 `ℹ`·`#` 둘 다, 실패 줄은 `✖`·`not ok` 둘 다, 실패 줄만 상한으로 자르고 요약은 끝에. 시험: 실제 spec 모양·TAP 모양.
- 3) 채택: 5-2에서 보조 에이전트 쓰기를 막음. 시험 추가.
- 4) 채택: 기록의 `picked`에 규칙 쪽(`ruleEngine`)을 넘김. 기존 시험 기대값을 `picked: 'gemini', override: true`로 바꿈.
- 5) 채택: `git -c core.quotePath=false`, 지운 뒤 남았는지 확인. **덤으로 찾은 것**: 이 PC 노드 24.7.0에서 `rmSync`가 한글 이름 파일을 지우면 프로세스가 통째로 죽는다(실측, `unlinkSync`는 됨) → `unlinkSync`로 바꿈. 다른 스크립트는 메모 bug-20261214-2.
- 확인: `node --test scripts/tests/review-run.test.mjs scripts/tests/model-gate.test.mjs scripts/tests/ai-split.test.mjs` → pass 65 · fail 0.
