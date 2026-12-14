지적: 3건 (설계 탓 3 · 구현 탓 0)

- 길 안내: `knowledge/handoff/route-slips/2026-12-14-split-2-3-gemini-impl.md`
- 대상 커밋:
  - `2bd8271e` (`feat(impl-run): 제미나이 구현 일꾼 — 명령 없이 바꿀 파일만 쓰기·시험은 띄우는 쪽·고쳐 쓰기 1번·첫 쓰기 때 구현 도장 (한 창 지휘 2-3) + 검사 대화 시간 제한 (4-1)`)
  - `1939bb11` (`feat(impl-run): 제미나이 구현 일꾼 첫 실전 — 흐름에 파일 쓰기 알림 줄 + 문지기 5-3이 <USER_REQUEST> 꼬리표를 떼고 첫 줄 표시를 봄`)
- 검사 방식: 제미나이 Gemini 4 Neon (XHigh) · 명령 없이 검사 (`2026-12-14-split-2-3-gemini-impl.review-input.md` 시험 출력 및 변경 파일·실제 길 안내 직접 대조)

## 1. 지적 사항

### 1) [설계 탓] `runImpl`이 대화의 정상 종료(`run.code === 0` · `status === 'SUCCESS'` · 빈 응답 아님)와 보고 파일 작성을 확인하지 않아, 중간에 오류·거절로 끊긴 불완전 구현이 종료 코드 `0`·성공(`result: 'ok'`)으로 처리됨
- **근거**:
  - `scripts/impl-run.mjs` 260~261줄의 성공 판정은 다음과 같다:
    `const ok = Boolean(!timedOut && !stopped && sect?.allOk && stampList.length >= 1 && revertedAll.length === 0 && alertAll.length === 0);`
  - 같은 저장소의 제미나이 검사 실행기(`scripts/review-run.mjs` 559줄)는 2-1 실측·검사 지적 1 반영으로 `run.code === 0 && t.result?.status === 'SUCCESS' && !t.result.responseEmpty`를 필수 조건에 넣었다. `2026-12-14-split-2-1-gemini-review.md` 29줄 실측대로 화면 없는 `agy`가 허락 없는 도구 호출로 자동 거절되면 종료 코드 0·`status: 'SUCCESS'`·`response: ''`(`responseEmpty: true`)로 중간 종료되며, API·한도·실행 오류 시 `status: 'ERROR'` 또는 `run.code !== 0`으로 끝난다.
  - 그러나 `impl-run.mjs` 223~238줄과 260줄은 마지막 대화(1번째 또는 2번째)의 `run.code`, `t.result?.status`, `t.result?.responseEmpty`, 그리고 보고 파일(`implRel`) 작성 여부(`reportFirst`가 `구현 끝`인지)를 전혀 확인하지 않는다. `scripts/tests/impl-run.test.mjs`에도 `status: 'ERROR'`·비정상 종료 코드·`response: ''`·보고 파일 미작성 시험이 없다.
  - **실제 오류 경로**:
    1. 바꿀 파일이 여러 개인 길 안내에서 구현 일꾼이 첫 파일 하나만 문법 오류 없이 고쳐 문지기 5-3 구현 도장(`stampList.length === 1`)을 받은 뒤, 나머지 파일과 새 시험·보고 파일(`<길 안내>.impl.md`)을 쓰기 전에 자동 거절(`responseEmpty: true`)·`status: 'ERROR'`·프로세스 오류(`run.code !== 0`)로 중단되면, 기존 시험은 그대로 통과(`sect.allOk === true`)하고 `stopped`는 `null`이다. 결과적으로 정리 줄에 `끝 ERROR`(또는 `끝 모름`)와 `보고 파일: … · 첫 줄: 없음(이번 대화가 쓰지 않음)`이 찍히면서도 종료 코드 `0`·`다음 길:` 미출력·맡긴 일 기록 `result: 'ok'`로 성공 판정된다.
    2. 2번째 고쳐 쓰기 대화(`c2`)에서도 같은 문제가 생긴다(`c2`가 중간에 오류·거절로 끊기거나, ④ 조건으로 보고 파일 첫 줄을 `멈춤:`으로 덮어써도 226줄이 `c1` 뒤에만 있어 `stopped`를 다시 읽지 않음).
    3. 1번째 대화가 시작 직후 `status: 'ERROR'`·`run.code !== 0`·`responseEmpty: true`로 실패해도 227줄이 막지 않아 전체 `npm test`(이 PC 실측 5~8분)를 그대로 돌리고, 실패 시험이 하나라도 있으면 고쳐 쓰기 2번째 대화까지 띄운다.
- **분류 이유**: 길 안내 ①(24줄) 자체가 성공 기준을 `0 = 시험 모두 통과 + 구현 도장 1개 이상 + 되돌린·알림 파일 없음`으로만 정의하고 대화 정상 종료·빈 응답·보고 파일 확인을 설계에서 빠뜨렸다.
- **권장 수정**:
  - 대화 정상 종료 판정(`const convOk = (c) => c.run.code === 0 && !c.run.timedOut && c.t.result?.status === 'SUCCESS' && !c.t.result.responseEmpty`)을 두고, `c1`이 비정상 종료면 전체 시험·`c2`를 돌리지 않고 실패(종료 `1`)로 끝낸다.
  - 최종 `ok` 조건에 마지막 대화의 `convOk(lastConv)`와 이번 실행이 쓴 보고 파일 첫 줄(`reportFirst && /^구현\s*끝\b/.test(reportFirst)`) 확인을 추가한다(`c2` 뒤에도 `멈춤:` 첫 줄이면 `stopped`로 처리).
  - `scripts/tests/impl-run.test.mjs`에 `status: 'ERROR'`·`response: ''`·비정상 종료 코드·보고 파일 미작성 시 종료 `1`·`result: 'fail'` 시험을 추가한다.

### 2) [설계 탓] 문지기 5-3이 보고 파일(`.impl.md`) 쓰기에도 `implement` 도장을 찍어, ④ `멈춤:` 보고(코드 수정 0건)만 해도 길 안내가 `implemented`(`검사 기다림`)로 굳어 재실행이 막히고 빈 구현도 도장을 얻음
- **근거**:
  - `scripts/model-gate.mjs` 504~517줄은 `const allowed = [...pickChangeableFiles(slipText), implRelOf(slipRel)];`로 바꿀 파일과 보고 파일(`.impl.md`)을 구분 없이 묶고, 어느 쪽이든 첫 쓰기이면 `{action: 'stamp', slipPath, stamp: {role: 'implement', ...}}`를 반환한다(`scripts/tests/model-gate.test.mjs` 956~957줄도 보고 파일 쓰기가 `'stamp'`를 돌려주는 것을 단언).
  - `scripts/impl-run.mjs` 66·69줄은 구현 일꾼에게 "④에 해당하면 고치지 말고 멈춘다"며 보고 파일(`<길 안내>.impl.md`)에 `멈춤: <이유>`를 쓰라고 지시한다.
  - **데이터 끊김·상태 오염 경로**:
    1. 일꾼이 ④ 조건에 걸려 코드를 한 줄도 고치지 않고 보고 파일(`<길 안내>.impl.md`)에만 `멈춤: <이유>`를 쓰면, 문지기 5-3이 `.stamps.json`에 `role: 'implement'`(`app: 'gemini'`) 도장을 찍는다. `impl-run.mjs`는 종료 `3`(멈춤 보고)·맡긴 일 `result: 'fail'`로 끝나지만, `.stamps.json`의 상태(`slipStatus`, `scripts/route-slip.mjs` 197줄)는 이미 `'implemented'`로 바뀐다.
    2. 이 상태에서 메인이 ④ 막힘을 풀어 길 안내를 보완한 뒤 `npm run impl-run -- <길 안내>`를 다시 띄우려 하면, `scripts/impl-run.mjs` 116~125줄이 `status !== 'ready'`(`이미 구현 도장이 있습니다 — 구현이 끝났으니 검사(review-run)로 갑니다`)로 영구 거절(종료 `2`)한다(`.stamps.json`은 문지기 1·2가 수동 수정도 막음).
    3. 동시에 안내판(`scripts/model-gate.mjs` 593·614~620줄)이 구현 0건인 길 안내를 `검사 기다림`으로 띄우고 `npm run review-run`을 안내하며, `readyForReview`(`scripts/review-run.mjs` 99줄)도 통과시킨다. 메인이 `sonnet-worker` 없이 직접 보완하면 마지막 구현 도장이 여전히 멈춘 제미나이로 남아 `review-run`이 구현자를 제미나이로 오판한다.
    4. `멈춤:`이 아니더라도 일꾼이 바꿀 파일을 하나도 수정하지 않고 보고 파일(`.impl.md`)에만 `구현 끝`을 쓰면 구현 도장이 1개 찍혀 `impl-run.mjs` 260줄의 `stampList.length >= 1`과 기존 시험 통과를 만족해 종료 `0`으로 통과한다.
- **분류 이유**: 길 안내 ①(18·20줄)과 ③-2(44줄)가 "보고 파일 `.impl.md` 쓰기 → 허용(도장 또는 pass)"으로 도장 발급을 허용하면서, ④ `멈춤:` 흐름(코드 미수정·보고 파일만 작성) 및 `impl-run`의 `status === 'ready'` 진입 조건과의 충돌을 설계에서 놓쳤다.
- **권장 수정**:
  - `scripts/model-gate.mjs` 5-3에서 `status` 검사·`meetsTier` 검사는 유지하되, 쓰려는 파일이 보고 파일(`samePath(projectDir, input.filePath, implRelOf(slipRel))`)이면 도장을 찍지 않고 `return pass`한다. `role: 'implement'` 도장은 실제 바꿀 파일(`pickChangeableFiles(slipText)`)을 처음 쓸 때만 찍는다.
  - `scripts/tests/model-gate.test.mjs` 956~957줄을 `pass` 기대값으로 바꾸고, `scripts/tests/impl-run.test.mjs` ④ 시험에 "바꿀 파일을 안 건드리고 보고 파일에 `멈춤:`만 쓰면 도장 파일 상태가 `ready`로 남아 재실행 가능" 검증을 추가한다.

### 3) [설계 탓] `pickChangeableFiles`가 `**바꿀 파일**` 설명 문장 안의 읽기 전용·금지 파일 경로까지 백틱으로 모두 뽑아, 실제 길 안내에서 비공개 애드센스·운영 데이터 파일까지 쓰기 허락·문지기 통과·되돌리기 제외가 동시에 열림
- **근거**:
  - `scripts/route-slip.mjs` 144~167줄의 `pickChangeableFiles`는 `**바꿀 파일**` 줄부터 `**건드리면 안 되는 파일**` 줄 앞까지의 모든 백틱 토큰 중 `CHANGEABLE_PATH_RE`(`^[A-Za-z0-9._\-/]+\.[A-Za-z0-9]+$`)와 `/` 조건(또는 `ROOT_FILES`)에 맞고 `.stamps.json`으로 끝나지 않는 것을 전부 바꿀 파일 목록으로 돌려준다. `**건드리면 안 되는 파일**` 절에 적힌 경로·별표 패턴(`dir/*`)을 빼지 않고, 비공개·비밀 경로(`output/blog/private/`, `.env*` 등)나 상위 경로(`..`)도 거르지 않는다.
  - 이 반환값 `files` 하나가 ① 제미나이 쓰기 허락(`scripts/impl-run.mjs` 162줄 `buildGeminiImplSettings`) ② 문지기 5-3 쓰기 울타리(`scripts/model-gate.mjs` 504줄) ③ 끝난 뒤 되돌리기 제외 목록(`scripts/impl-run.mjs` 207줄 `classifyChanges(..., {extraExpected: files})`) 세 겹 안전장치를 모두 결정한다.
  - **저장소 실제 길 안내 대조 결과**(최근 5개 중 2개에서 바로 재현):
    1. `knowledge/handoff/route-slips/2026-12-14-rev-4-light-watch.md`(오늘 작성):
       - 36줄(`scripts/blog/blog-status.mjs` 설명)과 38줄(`scripts/workflow-map.mjs` 설명)의 문장 속에 `` `output/blog/private/adsense-watch.json` ``, `` `data/blog/clarity-summary.json` ``, `` `data/blog/english-search-console.json` ``, `` `data/blog/blogs.json` ``이 백틱으로 들어 있다.
       - 42줄 `**건드리면 안 되는 파일**`에는 `` `output/blog/private/*` 실제 파일(쓰지 않음 — 시험은 임시 폴더) ``이 명시돼 있고, `output/blog/private/`는 비공개 애드센스 수익·클릭 기록 영역이다.
       - 그러나 `pickChangeableFiles`는 위 4개 파일 전부를 바꿀 파일로 뽑아, 쓰기 허락·문지기 통과·`extraExpected`(되돌리기·알림 생략)를 모두 열어 준다.
    2. `knowledge/handoff/route-slips/2026-12-13-rev-3-clarity-daily.md`(어제 작성):
       - 30·31·33줄 설명 문장 속의 운영 데이터 파일 `` `data/blog/clarity-daily.json` ``, `` `data/blog/clarity-summary.json` ``, `` `data/blog/section-maps.json` ``이 모두 바꿀 파일로 뽑힌다.
- **분류 이유**: 길 안내 ①(14줄)이 `**바꿀 파일**` 구간 전체의 백틱 경로를 문맥 구분 없이 정규식 하나로 뽑도록 설계했고, ③-1·④(43·54줄)에서 설명 문장에 데이터 파일 경로가 없던 `2-1` 길 안내 한 장으로만 검증해 `**건드리면 안 되는 파일**` 차감과 비밀·비공개·상위 경로 차단이 빠졌다.
- **권장 수정**:
  - `pickChangeableFiles`에서 ① `..` 포함·선행 `/` 경로 및 비밀·비공개 경로(`output/blog/private/`, `commit-guard.mjs`의 `SECRET_PATH_RE` 수준 패턴)를 항상 제외하고 ② `**건드리면 안 되는 파일**` 절에 백틱으로 적힌 경로와 접두사 패턴(`dir/*`·`dir/`)을 결과에서 차감하며 ③ `**읽을 파일**` 절에 적힌 경로가 `**바꿀 파일**` 설명 문장에 다시 언급됐을 때 대상 파일 선언(항목 앞쪽 `1. \`경로\`` 등)이 아니면 제외하거나, 길 안내 `**바꿀 파일**` 작성 규칙을 "항목 머리(또는 전용 한 줄)에 바꿀 파일 경로만, 설명 속 읽기/런타임 경로는 별도 표기"로 맞춰 `2026-12-14-rev-4-light-watch.md`·`2026-12-13-rev-3-clarity-daily.md`를 회귀 시험 재료에 넣는다.

## 2. ③ 시험 출력 (`review-input.md` 원문 그대로)

### `node --check scripts/impl-run.mjs` (종료 코드 0)
```
```

### `node --check scripts/review-run.mjs` (종료 코드 0)
```
```

### `node --check scripts/model-gate.mjs` (종료 코드 0)
```
```

### `node --check scripts/route-slip.mjs` (종료 코드 0)
```
```

### `node --test scripts/tests/impl-run.test.mjs scripts/tests/review-run.test.mjs scripts/tests/model-gate.test.mjs scripts/tests/route-slip.test.mjs` (종료 코드 0)
```
✔ runReview: 검사 차례면 첫 글을 표준 입력으로 넣어 띄우고, 마감까지 하면 0 (125.333ms)
✔ runReview: 검사 차례가 아니거나 마감을 안 했거나 미리 보기면 다르게 끝난다 (135.0738ms)
✔ runReview(묶음 1): 구현자 클로드·클로드 주간 0.8이면 규칙은 제미나이 차례라, --engine=claude --why로 덮어쓰면 경고하고 띄우고, 맡긴 일 두 줄과 남은 양 저장소를 갱신한다 (117.852ms)
✔ runReview(묶음 1): 구현자 제미나이면 규칙은 클로드 차례라 경고 없이 기록하고, 미리 보기는 규칙 줄은 내되 기록하지 않으며, 남은 양 읽기가 던져도 검사는 그대로 (232.0273ms)
✔ pickSectionThreeCommands: ③ 절의 허용 명령만 뽑고, npm test는 없으면 더하고 있어도 한 번만 (0.5544ms)
✔ defaultRunCommand: npm·node·git만 돌리고, 셸에 닿을 글자가 있으면 돌리지 않는다 (0.3559ms)
✔ buildReviewInput: 커밋 줄·--stat·명령별 종료 코드·끝 40줄, npm test는 요약 줄과 not ok 줄만, 커밋이 없으면 안내 글 (11.9782ms)
✔ 제미나이 첫 글·인자·설정: 줄 순서 고정, 새 대화 표시, 명령 줄 없음, 위험 옵션 없음, 명령·MCP·웹 막기 (0.5236ms)
✔ parseReviewHeadline: 첫 줄(없으면 첫 5줄 안)의 지적 줄을 읽고, 없으면 null (0.3842ms)
✔ createGeminiTracker: 대화 번호·결과 파일 쓰기 성공/실패·막힌 단계·끝만 뽑는다 (0.7714ms)
✔ createGeminiTracker({watchWrites: true}): 바꿀 파일 쓰기 DONE만 state.writes(중복 제거·슬래시)와 알림 줄로 뽑고, 옵션이 없으면 뽑지 않는다 (0.5192ms)
✔ revertUnexpected: 띄우기 전에 깨끗했던 파일만 되돌리고(추적은 checkout·새 파일은 지움), 이미 바뀌어 있던 파일은 알리기만 한다 (0.3301ms)
✔ runReview 제미나이 길: 구현자 클로드·클로드 주간 0.84면 auto가 제미나이, 재료 파일·인자·글이 맞고, 도장·마감·맡긴 일 두 줄·남은 양 저장소가 끝까지 맞는다 (144.2991ms)
✔ runReview 제미나이 길: 결과 파일 첫 줄이 깨지면 마감하지 않고 1, 상태가 SUCCESS가 아니거나 응답이 비어도 1과 다음 길 안내 (644.1347ms)
✔ runReview 제미나이 길: 검사 대화가 밖 파일을 바꾸면 깨끗했던 파일은 되돌리고(새 파일은 지움), 이미 바뀌어 있던 파일은 그대로 두고 알리며 1 (538.7999ms)
✔ runReview 제미나이 길: 규칙이 기다림이면 띄우지 않고 2, --engine이 규칙과 다르면 --why 없이는 거절 2·있으면 덮어쓰기로 기록 (105.4023ms)
✔ runReview 제미나이 길: 미리 보기는 아무것도 띄우지 않고 재료 파일도 만들지 않으며, agy를 못 찾으면 2 (9.0892ms)
✔ 시간 제한(4-1): 검사 대화가 끝나지 않으면 제한 시간에 멈추고 1, 마감 안 함·맡긴 일은 실패 — 클로드·제미나이 모두 (239.808ms)
✔ geminiWriteAllow: 파일마다 write_file 허락을 모양별로(대문자 드라이브 먼저·같은 글은 한 번) — 검사 설정의 허락과 같은 글 (0.2492ms)
✔ runSectionThree: ③ 허용 명령을 돌려 명령별 종료 코드·줄을 주고(npm test는 요약·실패 줄만), 모두 0일 때만 allOk (0.2894ms)
✔ runAgyConversation: 흐름을 한 줄씩 tracker에 넣고 끝나면 {code}, 제한 시간이 넘으면 끄고 {code: 1, timedOut: true} (32.1771ms)
✔ createSlip: 틀 제목 6개와 지도에서 뽑은 것이 들어간 새 파일, 덮어쓰기·한글 slug 거부 (128.174ms)
✔ extractFromMap: 없는 단계는 표시하고, 단계가 많으면 3000자 안으로 줄인다 (2.7395ms)
✔ checkSlipFilled: 새 틀은 6칸 빠짐, 채우면 0칸 (6.9495ms)
✔ 도장 파일: 상태가 설계 → 준비 → 구현 → 검사 → 닫힘으로 바뀐다 (24.4222ms)
✔ listSlips: 도장 파일이 없는 길 안내와 .review.md는 빼고 보여 준다 (11.8443ms)
✔ buildHandoffText: 검사·구현에 넘기는 문구에 꼭 들어갈 말 (0.6798ms)
✔ buildReport: 도장 시각으로 분 차이를 계산하고 없는 값은 null (0.5838ms)
✔ 명령 줄: new → ready(빈 칸이면 1) · stamp(최근 2분 도장만) · handoff(설계 완료 전이면 1) (20.7343ms)
✔ pickChangeableFiles: 실제 길 안내(2-1)에서 바꿀 파일만 뽑고, 함수 이름·꺾쇠 경로·도장 파일은 안 뽑는다 (1.3833ms)
✔ pickChangeableFiles: 손으로 만든 글 — 뿌리 파일은 받고 폴더 없는 파일은 빼고, ./는 떼고, 중복은 하나, 바꿀 파일 줄이 없으면 빈 목록 (0.5448ms)
✔ implRelOf: 길 안내 경로 → 보고 파일 경로(<이름>.impl.md) (0.2285ms)
ℹ tests 84
ℹ suites 0
ℹ pass 84
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 2478.7755
```

### `npm test` (종료 코드 0)
```
ℹ tests 1917
ℹ pass 1917
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
```

## 3. 이상 없는 항목 확인 요약
- **제미나이 구현 실행 설정·인자·안전선**: `buildGeminiImplArgs`(`--model gemini-4-hydrogen-high`, `--print-timeout 2400s`, `--disable-slash-commands`, `--output-format stream-json`, `--dangerously-skip-permissions`·`--sandbox` 미포함), `buildGeminiImplSettings`(`command(*)`·`mcp(*)`·`read_url(*)`·`execute_url(*)` 차단, `geminiWriteAllow` 4모양), `buildGeminiImplPrompt`(①~⑦ 순서·`IMPL_CHAT_MARKER` 첫 줄·`slipRel`이 `implRel`보다 먼저 와 `findSlipInText` 정확 일치·고쳐 쓰기 ⑧ 절 포함) 확인.
- **엔진 선택·클로드 분기·덮어쓰기 기록**: `pickEngine({role: 'implement'})` 연계, 남은 양 읽기 실패 시 기본 순서 `claude` 일치(`ai-split.mjs` `DEFAULT_ORDER.implement`), 클로드 차례 종료 `3`·`sonnet-worker` 안내·미기록, 규칙과 다른 `--engine` 시 `--why` 필수 및 `recordDelegationRun`의 `picked: ruleEngine`·`minutes`/`turns` 두 대화 합산·`readAgyTank` 캐시 갱신 확인.
- **`review-run.mjs` 공통 분리·4-1 시간 제한·`watchWrites`**: `geminiWriteAllow`·`runSectionThree`·`runAgyConversation` 분리가 기존 검사 동작·기대값을 변경하지 않음, 클로드 검사 `CLAUDE_REVIEW_TIMEOUT_MS`(45분) 및 `timeoutMs` 주입, `createGeminiTracker({watchWrites = false})` 기본 비활성·`watchWrites: true` 시 `write_file`/`edit_file` 등 쓰기 도구 `DONE`만 경로 추출·중복 제거·`.review.md` 제외 및 `1939bb11` 실전 확인(`2026-12-14-split-2-3-trial-write-lines.stamps.json`).
- **문지기 5-3 `<USER_REQUEST>` 처리 및 비구현 대화 격리**: `first.text.replace(/^\s*<USER_REQUEST>\s*/, '')`로 CLI 대화 기록 꼬리표 제거 후 첫 줄 `IMPL_CHAT_MARKER` 판정(실전 대화 `8d04f955`에서 `gemini-4-hydrogen-high` 도장 찍힘 확인), 표시 없는 제미나이·클로드 쓰기 미간섭, `samePath` 윈도우 대소문자·역슬래시 정규화 및 `..` 경로 정규화 확인.
- **금지 파일·문서·지도 정합성**: `ai-split.mjs`·`model-stamp.mjs`·`commit-guard.mjs`·`model-tiers.json`·훅 설정 미변경, `package.json`·`workflow-map.mjs`·`CLAUDE.md`·`.agents/rules/gemini-only.md`·`discussions.json`(`split-2-3-impl-worker` `wiredIn`·`check.by` 전 항목 일치) 확인, 가짜 성과 숫자·비밀·과장 완료 표현 없음 확인.

## 4. 확인하지 못한 것
- 명령(터미널) 도구가 막힌 환경이라 `npm test`, `node --check`, `npm run impl-run --dry-run` 등을 직접 실행하지 못했고, 띄우는 프로그램이 미리 돌려 둔 `knowledge/handoff/route-slips/2026-12-14-split-2-3-gemini-impl.review-input.md` 출력과 커밋 `2bd8271e`·`1939bb11` 변경 파일, 실전 기록(`data/ai-split/DESKTOP-UA9AKL2.jsonl`, `2026-12-14-split-2-3-trial-write-lines.stamps.json`), 저장소 실제 길 안내(`2026-12-14-rev-4-light-watch.md`, `2026-12-13-rev-3-clarity-daily.md`)를 직접 읽어 대조했다.

## 5. 메인 처리 (클로드 Opus, 12/14)
- 1) 채택: 대화마다 종료 코드 0·끝 SUCCESS·마지막 답이 비지 않았는지(`convEndedWell`, 검사 띄우기와 같은 기준)를 보고, 아니면 시험·고쳐 쓰기 없이 종료 1. 고쳐 쓰기 대화 뒤에도 `멈춤:`·제대로 안 끝남을 다시 본다(`settle`). 성공 조건에 "이번 실행이 쓴 보고 파일 첫 줄이 `구현 끝`"을 더함. 시험: 끝 ERROR·빈 답(바꿀 파일 하나 쓴 뒤) → 시험 0번·종료 1, 보고 파일 없음 → 시험 통과해도 종료 1, 고쳐 쓰기가 `멈춤:`으로 바꿈 → 최종 시험 없이 종료 3, 고쳐 쓰기가 ERROR → 종료 1.
- 2) 채택: 5-3에서 보고 파일(`.impl.md`) 쓰기는 모델 기준 검사 뒤 통과만(도장 없음). 구현 도장은 바꿀 파일 첫 쓰기 때만. 시험 956줄 기대값 `stamp` → `pass`, runHook 시험에 "보고 파일만 쓰면 도장 파일이 그대로 ready" 추가. CLAUDE.md 한 줄도 맞춤.
- 3) 채택(일부 다르게): 권장 ①·②는 그대로 — `..`·맨 앞 `/`·비밀 파일(commit-guard 수준)·`output/blog/private/`는 늘 빼고, `**건드리면 안 되는 파일**` 줄부터 절 끝까지의 경로와 폴더(`dir/*`·`dir/**`·`dir/`)를 뺀다. 권장 ③(항목 머리 경로만)은 기존 길 안내 16장에 대 보니 12장에서 진짜 바꿀 시험 파일·CLAUDE.md·.gitignore까지 빠져서 버림. 그래서 설명 속 데이터·실행 결과 경로는 길 안내 쓰는 쪽이 `건드리면 안 되는 파일`에도 적는다(함수 주석에 적음). rev-4 실제 길 안내로 비공개 애드센스 기록이 빠지는 시험 추가. 남는 것: rev-4의 `data/blog/*.json` 세 개는 그 길 안내에 금지로 안 적혀 있어 여전히 뽑힌다(이미 닫힌 길 안내라 고치지 않음).
- 확인: `node --test scripts/tests/impl-run.test.mjs scripts/tests/review-run.test.mjs scripts/tests/model-gate.test.mjs scripts/tests/route-slip.test.mjs` → tests 88 · pass 88 · fail 0.
