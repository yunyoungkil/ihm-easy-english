# 검사 결과 · 받기 사고 수리(`2026-12-11-safe-pull-autostash.md`)

- 검사 일시: 2026-12-11 (PC: `DESKTOP-UA9AKL2`)
- 검사 모델: Gemini 4 Neon (XHigh) · 독립 대화창 (`3aee628c-fae7-47d7-b518-e4a9ca378914`, 설계·구현 대화창 `92de3656-4486-4023-bf9c-6d347627b30e`와 분리)
- 검사 대상 커밋: `42321888` (`fix(sync): 받기가 '완료'라 하고 저장 안 한 변경을 임시 보관함에 남기던 사고 수리 (bug-20261211-3)`)
- 기준 문서: `knowledge/handoff/route-slips/2026-12-11-safe-pull-autostash.md`
- **총 지적: 2건 (설계 탓 1 · 구현 탓 1)**

---

## 1. 발견한 문제 (증거 · 책임 구분)

### 문제 1. `safe-pull.mjs`·`loop-data-sync.mjs`의 `defaultGit`이 종료 코드 0일 때 `stderr`를 버려 `AUTOSTASH_CONFLICT_RE` 감지가 실제 호출처에서 끊김 (데이터 끊김) — **설계 탓**
- **근거 위치**:
  - 설계 지시: `knowledge/handoff/route-slips/2026-12-11-safe-pull-autostash.md:33-37, 45` (`git(argsArray)`는 `{code, out}`를 돌려주며 `AUTOSTASH_CONFLICT_RE.test(pulled.out)`로 검사, `safe-pull.mjs`·`loop-data-sync.mjs`의 기존 `run`을 그대로 넘김)
  - 공용 부품: `scripts/pull-rebase-keep.mjs:57` (`const leftover = (after !== null && after !== before) || AUTOSTASH_CONFLICT_RE.test(String(pulled.out));`)
  - 실제 호출처: `scripts/safe-pull.mjs:85-92` 및 `scripts/loop-data-sync.mjs:50-57`의 `defaultGit` (`code === 0`일 때 `const {stdout} = await execFileAsync(...)`로 `out: String(stdout)`만 반환하고 `stderr`를 버림)
- **실측·재현 증거 (임시 저장소 git 2.51.0)**:
  - `git pull --rebase --autostash`가 커밋 뒤 훅 충돌로 autostash 적용에 실패하고 종료 코드 `0`을 낼 때 실제 출력 스트림:
    - `stdout`: `"Created autostash: fe0b4b3\n"` → `AUTOSTASH_CONFLICT_RE.test(stdout)` = **`false`**
    - `stderr`: `"From ...\\remote\n   665cb29..297f384  main       -> origin/main\nRebasing (1/1)\rApplying autostash resulted in conflicts.\nYour changes are safe in the stash.\nYou can run \"git stash pop\" or \"git stash drop\" at any time.\nSuccessfully rebased and updated refs/heads/main.\n"` → `AUTOSTASH_CONFLICT_RE.test(stderr)` = **`true`**
  - `scripts/tests/pull-rebase-keep.test.mjs:19`의 시험용 `gitFn`은 `out`에 `stdout + stderr`를 합쳐 넘겼고, `scripts/tests/loop-data-sync.test.mjs:189`의 가짜 git은 충돌 문구를 `out`에 직접 넣어 이 단절이 시험에서 가려졌다. `safe-pull.test.mjs` `⑫`는 1차 조건(`after !== before`)만으로 통과했다.
  - 실제 호출처 둘 다 `stderr`를 버리므로, `refs/stash` 조회가 실패하거나(`after === null`) 갱신이 어긋난(`after === before`) 상황에서 2차 방어선인 `AUTOSTASH_CONFLICT_RE`는 실제 실행에서 작동하지 않는다.
- **권고 방향**: `defaultGit`의 `out`에 `stderr`를 그대로 합치면 윈도 git의 CRLF 경고 등이 `diff --name-only -z`·`rev-list --count`·`merge-base` 출력을 오염시킬 수 있다. `defaultGit`이 `{code: 0, out: String(stdout), err: String(stderr || '')}`처럼 `err`를 별도 칸으로 돌려주고, `pullRebaseKeepingLocal`이 `pulled.out`과 `pulled.err`를 함께 검사하도록 맞춘다.

### 문제 2. 보관함이 그사이 바뀐 분기(`!after || topHash !== after`)에서 `after` 해시 대신 `stash@{0}`을 고정 출력해 엉뚱한 보관함을 안내함 (실제 오류) — **구현 탓**
- **근거 위치**:
  - 설계 지시: `knowledge/handoff/route-slips/2026-12-11-safe-pull-autostash.md:38` (`git(['rev-parse', 'stash@{0}']) 값이 after와 다르면(누가 그사이 보관함을 바꿈) 손대지 않고 실패(아래 실패 모양, 보관함 이름은 after 해시).`)
  - 구현: `scripts/pull-rebase-keep.mjs:32-41, 60-62` (`failure()`가 `stashRef: 'stash@{0}'`과 `error` 안 `stash@{0}` 문구를 고정하고 `after`는 `stashHash`에만 넣음)
  - 호출처 전달 누락: `scripts/safe-pull.mjs:203` (`stashRef: pulled.stashRef ?? null`만 돌려주고 `stashHash`는 전달하지 않음)
- **실측·재현 증거**:
  - `before = null`, `after = "aaaa1111"`, `git rev-parse stash@{0} = "bbbb2222"`(그사이 다른 보관함이 `stash@{0}`에 올라간 상황)으로 `pullRebaseKeepingLocal` 실행 결과:
    ```json
    {"ok":false,"stage":"autostash","stashRef":"stash@{0}","stashHash":"aaaa1111","backupDir":null,"error":"받은 뒤 이 PC의 저장 안 한 변경을 제자리에 돌려놓지 못했습니다 — 변경은 임시 보관함(stash@{0})에 그대로 있습니다. git stash apply stash@{0}로 되살린 뒤 확인하세요. 끼어든 파일: 없음"}
    ```
  - 사용자가 오류 안내대로 `git stash apply stash@{0}`을 실행하면 방금 치워 둔 자기 변경(`aaaa1111`)이 아니라 남의 보관함(`bbbb2222`)을 되살리게 되며, `safePull` 반환값과 오류 문구 어디에도 실제 해시(`aaaa1111`)가 남지 않는다. `!after`(보관함 해시가 `null`)일 때도 존재하지 않는 `stash@{0}`을 안내한다.
  - `scripts/tests/pull-rebase-keep.test.mjs`에 `topHash !== after` 분기 시험이 없어 구현 누락이 걸러지지 않았다.
- **권고 방향**: `failure()`가 `stashRef` 인자(기본 `'stash@{0}'`, 분기 4에서는 `after || '확인 필요'`)를 받아 반환 `stashRef`와 `error` 문구(`임시 보관함(${ref})`·`git stash apply ${ref}`) 둘 다 반영하게 고치고, `topHash !== after` 분기 단위 시험을 추가한다.

---

## 2. 별도 확인 정상 항목 (지적 건수 미포함)

- **원인 제거 실측(`handoff-auto.mjs`)**: 임시 저장소에서 로컬 커밋 2개를 두고 실제 `scripts/handoff-auto.mjs`의 `runAutoHandoff('post-commit', {dir})`를 커밋 직후 훅으로 연결해 `git pull --rebase --autostash`를 돌린 결과, 1/2·2/2 커밋 모두 `isRebaseInProgress === true`로 `{wrote: false, reason: 'rebase'}`를 반환했고, `README.md` 미커밋 변경 보존 및 `git stash list` 비움을 확인함.
- **현실 시나리오 보강 확인**:
  - 이 저장소처럼 기존 보관함이 이미 있는 상태(`before !== null`)에서 훅 충돌이 나도 `safePull`이 새 autostash만 복구·삭제하고 기존 `stash@{0}`을 그대로 유지함 확인.
  - 스테이지된 새 파일/수정 파일과 추적 안 된(untracked) 사용자 파일이 복구 뒤에도 유지됨 확인.
  - `loop-data-sync.mjs` 푸시 거부 뒤 `viewer.html` 3-way autostash 충돌 시 `ok: false`로 예외를 던지고 `stash@{0}`을 지우지 않음 확인.
- **변경 범위·금지 파일 준수**:
  - 커밋 `42321888`의 코드·시험·설정 변경 7종은 모두 길 안내 ② 범위 안(`scripts/pull-rebase-keep.mjs`, `scripts/safe-pull.mjs`, `scripts/loop-data-sync.mjs`, `scripts/handoff-auto.mjs`, `package.json`, 시험 4개).
  - 건드리면 안 되는 파일(`.githooks/*`, `scripts/git-lock.mjs`, `scripts/daily-loop.mjs`) 변경 0줄.
  - 이 저장소의 실제 `git stash list` 6줄(`stash@{0}`·`stash@{1}` autostash 2개 + 기존 4개) 시험 전후 동일 유지.
- **참고(유실 없음, 지적 미포함)**: 커밋 전 HEAD에 없는 새 자동 파일을 `git add`로 스테이지해 둔 상태에서 rebase 중 훅이 같은 경로를 untracked 파일로 만드는 극단 사례는 `pull-rebase-keep.mjs`가 `ls-files --others`를 보지 않아 자동 복구 대신 `ok: false, stage: 'autostash'`로 멈추지만, 보관함을 유지해 변경 유실은 없다(실제 훅은 `isRebaseInProgress`로 먼저 차단됨).

---

## 3. 기준 문서 ③ 실행 명령 및 출력 줄 그대로

- 첫 명령 (`stamp --role=review`):
```text
도장 확인: 검사 · 제미나이 neon · 엑스트라 높음
```

- 4개 관련 시험 파일 단독 실행 (`node --test scripts/tests/pull-rebase-keep.test.mjs scripts/tests/safe-pull.test.mjs scripts/tests/loop-data-sync.test.mjs scripts/tests/handoff-auto.test.mjs`):
```text
ℹ tests 47
ℹ suites 0
ℹ pass 47
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 82593.7095
```

- 전체 `npm test` (요약 줄 그대로):
```text
ℹ tests 1601
ℹ suites 0
ℹ pass 1601
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 114443.9833
```

- 구현 커밋 `42321888` 변경 파일 (`git diff-tree --no-commit-id --name-only -r 423218882c2894f3f70c23b47a30571c97066925`):
```text
knowledge/handoff/route-slips/2026-12-11-safe-pull-autostash.md
knowledge/handoff/route-slips/2026-12-11-safe-pull-autostash.stamps.json
knowledge/work-memos.json
package.json
scripts/handoff-auto.mjs
scripts/loop-data-sync.mjs
scripts/pull-rebase-keep.mjs
scripts/safe-pull.mjs
scripts/tests/handoff-auto.test.mjs
scripts/tests/loop-data-sync.test.mjs
scripts/tests/pull-rebase-keep.test.mjs
scripts/tests/safe-pull.test.mjs
```

- 이 저장소 실제 보관함 목록 (`git stash list`, 시험 전후 동일 6줄):
```text
stash@{0}: autostash
stash@{1}: autostash
stash@{2}: On feat/card-style-mobile-legibility: 2026-12-03 house-pc pre-pull backup
stash@{3}: On feat/card-style-mobile-legibility: pull-전 로컬 수정 2026-11-13 (outlier-report 수리 포함)
stash@{4}: On feat/card-style-mobile-legibility: pre-pull auto-sync data changes (2026-10-04)
stash@{5}: WIP on feat/card-style-mobile-legibility: a890693 feat(thumbnail-engine): replace crude vector doodle blobs with high-res photorealistic hero portrait cards
```
