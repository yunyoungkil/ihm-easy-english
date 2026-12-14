지적: 1건 (설계 탓 0 · 구현 탓 1)

# 검사 결과 · 조사 명령 검사 지적 2건: 웹 조사는 임시 폴더에 가두기 + 같은 이름 결과 파일 겹침 막기

- 검사한 쪽: 제미나이 Gemini 4 Neon · 엑스트라 높음 (설계·구현에 안 낀 새 대화, 명령 없이 검사)
- 본 것: 길 안내 `2026-12-14-research-run-web-sandbox.md` 전체, 검사 재료 `2026-12-14-research-run-web-sandbox.review-input.md` 전체, 앞선 검사 `2026-12-14-research-run.review.md`, 구현 보고 `2026-12-14-research-run-web-sandbox.impl.md`, `scripts/research-run.mjs` 전체, `scripts/tests/research-run.test.mjs` 전체, `scripts/review-run.mjs`(`geminiWriteAllow`·`runAgyConversation`·`snapshotChanges`·`classifyChanges`), `scripts/blog/write-tech-post.mjs`(75~87줄·726줄)

## ③ 시험 출력 (검사 재료 파일에서 그대로 옮김)

### `node --test scripts/tests/research-run.test.mjs` (종료 코드 0)
```
✔ parseResearchArgs · resultRelOf: 인자 파싱과 PC 현지 시각 결과 경로 (2.0215ms)
✔ buildGeminiResearchSettings · Args: --web 유무에 따른 권한과 --light 모델 및 위험 옵션 배제 (1.5574ms)
✔ buildResearchPrompt: ①~⑦ 줄 순서·필수 문구·재료/웹 유무 분기 (1.0298ms)
✔ sectionText · checkResearchResult: 통과 / 머리글 빠짐·순서 / 결론 4줄 / 출처 없는 사실 / 멈춤 보고 (13.8171ms)
✔ runResearch (가): 제미나이 차례 + 맞는 결과 파일 → 종료 0, 결론 로그, 맡긴 일 기록 research·gemini·ok (191.9183ms)
✔ runResearch (나): 틀이 틀린 결과 파일 → 종료 1 · problems 로그 · 기록은 fail (148.2282ms)
✔ runResearch (다): 클로드 차례 → spawn 없이 sonnet-worker 안내 + ① 표시 줄 뺀 넘길 글 · 종료 3 (2.317ms)
✔ runResearch (라): --question 없음 · 잘못된 slug · 없는 input · 기다림 · 약관 막힘 → 종료 2 (2.272ms)
✔ runResearch (마): --dry-run → spawn 없이 종료 0, 설정·모델·첫 글·결과 경로 출력 (3.16ms)
✔ runResearch (바): 대화 중 저장소에 다른 파일이 생겨도 되돌리거나 지우지 않고 알림 줄만 찍힘 (646.2887ms)
✔ runResearch 멈춤 보고 · 시간 초과 · --engine 덮어쓰기 (480.6818ms)
✔ freeResultRel · 설정: 겹치지 않는 이름 고르기와 웹 유무별 download_url·작업 폴더 밖 접근 막기 (0.3335ms)
✔ buildResearchPrompt: 웹이면 웹 페이지 지시 무시·열쇠 파일 안 읽기 문구, 파일 없이 웹만이면 저장소 파일 못 읽음 안내 (0.3198ms)
✔ runResearch --web: 임시 작업 폴더에서 돌고 --files 파일만 들어 있으며 결과는 저장소로 옮겨지고 임시 폴더는 지워진다 (155.0674ms)
✔ runResearch --web: 일꾼이 결과를 안 쓰면 종료 1 · 결과 파일이 없습니다 · 임시 폴더는 지워진다 (158.6108ms)
✔ runResearch --web --dry-run: 설정 줄에 작업 폴더 밖 접근 막기·내려받기 막기, 임시 작업 폴더 안내, 임시 폴더는 지워진다 (2.7054ms)
✔ runResearch: 같은 이름 결과 파일이 미리 있으면 -2 이름을 쓰고, 일꾼이 안 쓰면 미리 있던 파일을 읽지 않는다 (284.649ms)
ℹ tests 17
ℹ suites 0
ℹ pass 17
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 2231.7172
```

### `npm test` (종료 코드 0)
```
ℹ tests 1989
ℹ pass 1989
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
```

## 지적

### 1. `--web` 실행 뒤 `cleanWeb()`이 `web`을 `null`로 비운 다음에 `web ? webResultReady : ...`를 판정해 `webResultReady`가 한 번도 쓰이지 않는다 — 실제 오류 · 구현 탓
- **무엇이 문제인가**: `scripts/research-run.mjs:378`에서 `cleanWeb()`은 임시 폴더를 지운 뒤 `web = null;`로 비운다. 이 `cleanWeb()`이 `try ... finally` 블록(`scripts/research-run.mjs:468-471`) 안에서 먼저 돌고, 그다음 481줄이 실행된다.
  - `scripts/research-run.mjs:470`: `cleanWeb();` (여기서 `web`이 무조건 `null`이 됨)
  - `scripts/research-run.mjs:481`: `const hasResult = web ? webResultReady : (!preExisted && existsSync(resultAbs));`
  - 481줄 시점에는 `web`이 언제나 `null`이라 `webResultReady` 갈래는 절대 타지 않고, `--web` 실행도 늘 `(!preExisted && existsSync(resultAbs))`로 떨어진다.
- **어떻게 터지나 (두 갈래 실제 오류·데이터 끊김)**:
  1. **다른 조사의 결과 파일을 이번 결과로 오인(지적 2 위반)**: `--web` 조사 시작 시 `resultAbs`가 없어 `preExisted === false`였다. 조사 일꾼이 도는 동안 다른 조사(또는 동시 실행)가 같은 `resultAbs` 파일을 만들었고, 이번 `--web` 일꾼은 임시 폴더의 `result.md`를 쓰지 않았다(`webResultReady === false`). 그런데 481줄은 `web`이 `null`이라 `!preExisted && existsSync(resultAbs)`를 평가해 `hasResult = true`가 되고, 남의 결과 파일을 이번 조사 결과로 읽어 결론을 찍고 종료 0·`ok`로 기록한다(남의 파일이 `멈춤:`이면 종료 3).
  2. **이번 일꾼이 제대로 쓴 결과를 버림**: 354줄(`freeResultRel`)과 455줄(`preExisted = existsSync(resultAbs)`) 사이(약관 확인 `termsImpl`·`findAgy` 대기 중)에 `resultAbs`가 생겨 `preExisted === true`가 됐다. 이번 `--web` 일꾼이 임시 폴더에 `result.md`를 정상 작성해 462~466줄이 새 빈 이름(`-2.md`)으로 옮기고 `webResultReady = true`까지 세웠는데, 470줄에서 `web`이 `null`이 되므로 481줄이 `!preExisted && existsSync(resultAbs)` → `false`로 판정해 정상 결과를 버리고 `'결과 파일이 없습니다'`·종료 1·`fail`로 실패시킨다.
- **근거**: `scripts/research-run.mjs:374, 378, 455, 457, 460-471, 481-483, 506-507, 531`. 구현 보고(`2026-12-14-research-run-web-sandbox.impl.md:8`)에도 "웹은 옮겨 온 경우만 결과로 읽음"이라고 의도를 적었지만, `opts.web` 대신 `cleanWeb()`이 지워 버리는 `web` 변수를 조건에 썼다. 추가된 두 `--web` 시험(`scripts/tests/research-run.test.mjs:504-559`)은 실행 중 외부 파일 생성이나 `preExisted === true` 상황을 다루지 않아 우연히 통과했다.
- **구현 탓인 이유**: 길 안내 ①·②는 "결과 파일은 이번 대화가 쓴 것만 이번 결과로 읽는다"고 요구했고, 코드도 `webResultReady`를 따로 두어 의도대로 설계했지만, 481줄 조건에 `opts.web` 대신 이미 `null`로 지워진 `web`을 넣은 단순 구현 실수다.
- **고치는 방향(참고)**: `scripts/research-run.mjs:481`을 `const hasResult = opts.web ? webResultReady : (!preExisted && existsSync(resultAbs));`로 고치고, `--web`에서 일꾼이 `result.md`를 안 썼는데 실행 중 저장소에 `resultAbs`가 생긴 경우에도 `'결과 파일이 없습니다'`·종료 1이 나는 시험을 `scripts/tests/research-run.test.mjs`에 더한다.

## 확인했지만 문제 아님 (지적 수에 안 넣음)
- **웹 가두기와 설정(지적 1 대응)**: `buildGeminiResearchSettings`(`scripts/research-run.mjs:94-112`)가 웹 유무 모두 `download_url(*)`을 `deny`에 넣고, `web: true`일 때 `allowNonWorkspaceAccess: false`를 넣는다. `prepareWebWorkspace`(117~149줄)는 `mkdtempSync` 임시 폴더에 저장소 안 `--files`와 `--input`만 복사하고, `runAgyConversation`의 `projectDir` 자리(= `spawn`의 `cwd`, `scripts/review-run.mjs:436`)에 임시 폴더를 넘겨 저장소 맨 위의 `.env`·`*-oauth-token.json`에 닿지 않게 막는다(호출자가 일부러 `--files=.env`를 넘기지 않는 한 열쇠 파일은 임시 폴더에 들어가지 않는다). 쓰기 허락도 임시 폴더 안 `result.md` 하나뿐이고, 끝나면 임시 폴더를 지운다.
- **첫 글 안내 문구**: `buildResearchBodyLines`(163~187줄)가 `--web`일 때 웹 페이지 지시 무시·열쇠 파일 안 읽기 두 문장을 웹 줄에 넣고, 파일 없이 웹만일 때 "먼저 읽을 파일: 없음 — 저장소 파일은 이 조사에서 못 읽는다"로 바꾼다. 기존 7줄 순서 시험을 깨지 않기 위해 4번째 줄에 이어 붙인 선택은 안전선·기능에 문제가 없다.
- **비웹 모드 겹침 방지**: `freeResultRel`(84~91줄, 354~357줄)로 같은 이름 파일이 있으면 `-2`, `-3`…을 쓰고, `--web`이 아닐 때는 `!preExisted && existsSync(resultAbs)`로 띄우기 전부터 있던 파일을 읽지 않는다. 기존 시험 (가)(`scripts/tests/research-run.test.mjs:286`)의 `deny` 기대값에 `'download_url(*)'`를 더한 변경은 길 안내 ①·②의 "웹 유무와 상관없이 `download_url(*)` 막기" 요구에 따른 불가피한 갱신으로 기준을 낮춘 것이 아니다.
- **건드리면 안 되는 파일**: 이 길 안내 몫의 코드 변경은 `scripts/research-run.mjs`와 `scripts/tests/research-run.test.mjs`뿐이다(커밋 `bf66b5a0`의 `scripts/review-run.mjs` 등 다른 파일 변경은 함께 묶인 `2026-12-14-no-focus-steal` 길 안내 몫의 `windowsHide: true` 반영임을 코드로 확인).
- **확인하지 못한 것**: 진짜 `agy`가 `allowNonWorkspaceAccess: false` 상태에서 임시 폴더 안 `result.md` 쓰기 허락을 받아들이는지 여부는 명령이 막힌 이 검사에서 돌리지 않았으며, 길 안내 ③3대로 메인 실전 확인(`test-20261214-11`) 몫이다.

## 메인 판정 (클로드 Opus, 12/14 22:50)
- 지적 1 **채택**: `scripts/research-run.mjs`에서 `cleanWeb()`이 `web = null`로 비운 뒤 결과 판정이 `web ?`로 갈라 웹 갈래가 죽어 있음을 코드로 확인. 고침: 판정 조건을 `opts.web`으로(1줄, 메인 직접). 시험 2개 추가 — ① 웹 일꾼이 안 썼는데 같은 이름이 생기면 종료 1 ② 이름을 고른 뒤 약관 확인 중 같은 이름이 생겨도 일꾼 결과를 `-2`로 옮겨 읽음. 두 시험 모두 고치기 전 코드에서 실패, 고친 뒤 19개 통과.
- 확인 못 한 것(검사와 같음): 진짜 제미나이가 작업 폴더 밖 접근 막기 상태에서 임시 폴더 결과 쓰기를 받아들이는지 → 실전 메모 `test-20261214-11`.
