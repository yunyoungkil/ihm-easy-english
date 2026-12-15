구현 끝

## 바꾼 파일
- `scripts/commit-guard.mjs`:
  - (가) `GIT_HOOK_ENV_KEYS`, `testChildEnv` 추가(대소문자 구분 없이 git 훅 환경 변수 제거) 및 `runNode`에 `{cleanGit = false}` 선택 인자를 추가해 `runUnitTests`·`runClientCheck`(`test-client-syntax`) 호출만 `cleanGit: true`로 분리.
  - (나) `safeWriteTree`, `findIndexChangedDuringCheck` 추가 및 `preCommit` 시작(`plan.skip` 확인 뒤)과 끝(`return problems` 직전)의 저장 대기 칸 트리 해시를 비교해 중간에 바뀐 경로(최대 10개)를 안내·차단(git 명령 실패 시 이 검사만 건너뜀). `commit-guard.mjs` 안에 `git add` 등 저장 대기 칸을 직접 바꾸는 호출이 없음을 확인함.
  - (다) `--commit-msg`에서 `pickCommitNoteForMessage(readCommitModelNote(commitModelNotePath(process.cwd())), message)` 결과를 `findSignatureModelProblems`에 넘김.
- `scripts/model-gate.mjs`:
  - (다) `writeCommitModelNote`가 맨 위 칸을 이번 명령 값으로 유지하면서 30분 안 최근 항목 `recent`(최대 10건, `command` 앞 4000자 포함)를 합쳐 임시 파일에 쓴 뒤 `renameSync`(실패 시 덮어쓰기)로 저장.
  - `pickCommitNoteForMessage` 추가: 커밋 메시지의 `#` 아닌 첫 비어 있지 않은 줄(8자 이상)을 `command`에 담은 30분 안 항목 중 가장 최근 것을 선택하고, 없으면 원래 `note` 그대로 반환.
- `scripts/tests/commit-guard.test.mjs`:
  - `testChildEnv`, `findIndexChangedDuringCheck` 단위·임시 git 저장소 끝단 시험 및 12/15 실제 재연(클로드 커밋 뒤 제미나이 커밋으로 쪽지가 덮인 뒤 서명 검사 통과) 시험 추가.
- `scripts/tests/model-gate.test.mjs`:
  - `writeCommitModelNote` · `pickCommitNoteForMessage` 시험(30분 만료, 10건 상한, 4000자 제한, 8자 미만 제목 fallback, `recent` 없는 옛 쪽지 호환) 추가.

## 길 안내와 다르게 한 것
- 없음 (`pickCommitNoteForMessage`는 길 안내가 허용한 두 파일 중 `scripts/model-gate.mjs`에 두고 `scripts/commit-guard.mjs`에서 불러 썼음).

## 확인 못 한 것
- 명령(터미널) 실행이 막혀 있어 ③-1 재현, ③-2(`node --test scripts/tests/commit-guard.test.mjs scripts/tests/model-gate.test.mjs`), ③-3(`npm test`), ③-4 끝단 실제 커밋은 직접 실행하지 못함(띄운 쪽에서 실행 필요).

## 고쳐 쓰기
- `scripts/model-gate.mjs`: 임시 파일 정리 시 쓰던 `rmSync(tmpPath, {force: true})`를 `scripts/fs-safe.mjs`의 `removeFileSync(tmpPath)`로 바꾸고 `rmSync` 가져오기를 지웠음(`bug-20261214-2` 회귀 검사 대응).
- `scripts/tests/model-gate.test.mjs`: `writeCommitModelNote·pickCommitNoteForMessage` 시험에서 첫 번째 항목 시각을 `at(31)`에서 `at(33)`으로 고쳤음(마지막 쓰기 시각 `at(2)` 기준으로 29분 전이라 30분 만료에서 안 빠지던 계산 어긋남 수정).
- 확인 못 한 것: 터미널 실행이 막혀 있어 위 두 수정 뒤 `node --test scripts/tests/commit-guard.test.mjs scripts/tests/model-gate.test.mjs`와 `npm test` 재실행 결과는 직접 확인하지 못함. 또한 `npm test`의 `PC 준비 목록(pc-setup.json)` 실패는 허용된 파일 밖(`.setup.json`) 상태 문제로 그대로 두었음.
