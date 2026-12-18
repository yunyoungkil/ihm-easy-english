구현 끝

## 바꾼 파일
- `scripts/test-temp-sandbox.mjs` (신규): `SANDBOX_PREFIX`, `STALE_MAX_AGE_MS`, `makeSandboxEnv`, `removeTempDirSafe`, `cleanStaleSandboxDirs`, `runTestsInSandbox` 및 CLI 진입점 구현 (`windowsHide: true`, 읽기 전용 파일 재귀 `chmodSync` 후 `rmSync` 재시도, `SIGINT`/`SIGTERM`/`finally` 정리)
- `scripts/tests/test-temp-sandbox.test.mjs` (신규): `makeSandboxEnv` 대소문자 환경변수 덮어쓰기, `removeTempDirSafe` 읽기 전용 중첩 폴더 삭제, `cleanStaleSandboxDirs` 12시간 기준 선별 삭제, `runTestsInSandbox` 통과·실패 종료 코드 및 잔여 폴더 0건 통합 검증, `package.json`·`commit-guard.mjs`·`daily-loop.mjs` 정적 계약 검증
- `package.json`: `"test"` 스크립트 시작을 `node scripts/test-temp-sandbox.mjs `로 변경하고 끝에 `scripts/tests/test-temp-sandbox.test.mjs` 추가
- `scripts/commit-guard.mjs`: `runUnitTests()`의 `runNode(['--test', ...files], ...)`를 `runNode(['scripts/test-temp-sandbox.mjs', ...files], ...)`로 변경
- `scripts/daily-loop.mjs`: `tests` 단계의 `run(['--test', ...files], ...)`를 `run(['scripts/test-temp-sandbox.mjs', ...files], ...)`로 변경
- `scripts/tests/safe-pull.test.mjs`: `after()` 훅에서 `createdTempDirs`를 `removeTempDirSafe`로 정리하도록 추가
- `scripts/tests/loop-data-sync.test.mjs`: `after()` 훅에서 `createdTempDirs`를 `removeTempDirSafe`로 정리하도록 추가
- `scripts/tests/studio-upload.test.mjs`: `after()` 훅에서 `makePackage`의 `root`와 `studio-upload-empty-`를 `removeTempDirSafe`로 정리하도록 추가
- `scripts/tests/sync-render.test.mjs`: `after()` 훅에서 `createdTempDirs`를 `removeTempDirSafe`로 정리하도록 추가
- `scripts/tests/pull-rebase-keep.test.mjs`: `after()` 훅에서 `createdTempDirs`를 `removeTempDirSafe`로 정리하도록 추가
- `scripts/tests/post-publish-pipeline.test.mjs`: `after()` 훅에서 `createdTempDirs`를 `removeTempDirSafe`로 정리하도록 추가

## 길 안내와 다르게 한 것
- 없음 (`runTestsInSandbox` 내부 격리 폴더 이름은 `SANDBOX_PREFIX`로 시작하는 `${SANDBOX_PREFIX}${process.pid}-${Date.now()}-` 접두어로 `mkdtempSync` 생성)

## 확인 못 한 것
- 터미널 명령 실행이 제한된 구현 일꾼 환경이므로 아래 ③ 시험 명령은 직접 실행하지 못함(상위 호출 스크립트가 실행 예정):
  - `node --test scripts/tests/test-temp-sandbox.test.mjs`
  - `node --test scripts/tests/windows-hide.test.mjs scripts/tests/commit-guard.test.mjs scripts/tests/daily-loop.test.mjs`
  - `node --test scripts/tests/safe-pull.test.mjs scripts/tests/loop-data-sync.test.mjs scripts/tests/studio-upload.test.mjs scripts/tests/sync-render.test.mjs scripts/tests/pull-rebase-keep.test.mjs scripts/tests/post-publish-pipeline.test.mjs`
  - `npm test`

## 고쳐 쓰기
- 실패 원인:
  1. `test-temp-sandbox.test.mjs`가 `node --test` 안에서 실행될 때 자식 프로세스에 상속되는 `NODE_TEST_CONTEXT` 환경변수가 `runTestsInSandbox`의 자식 `node --test` 실행에도 그대로 전달될 수 있었고, Windows 절대 백슬래시 경로(`C:\...\fail.test.mjs`)를 `node --test`에 그대로 넘기면 Node 24 글로브 매칭이 0건으로 끝나 종료 코드 `0`을 반환할 수 있었다.
  2. 통합 테스트의 통과 케이스가 `passCode === 0`만 확인해, 내부 테스트 파일이 실제로 실행됐는지(임시 폴더 생성·격리 경로 사용 여부) 검증하지 못했다.
- 고친 내용:
  - `scripts/test-temp-sandbox.mjs`: `buildSandboxChildEnv`에서 `NODE_TEST_CONTEXT`를 대소문자 무시로 제거해 중첩 `node --test` 실행 시 종료 코드가 왜곡되지 않게 막고, `normalizeSandboxArgs`에서 Windows 비플래그 경로 인자의 `\`를 `/`로 바꿔 `node --test` 인자 호환성을 맞췄다.
  - `scripts/tests/test-temp-sandbox.test.mjs`: `runTestsInSandbox` 통합 테스트가 `cwd: work`와 상대 파일명(`pass.test.mjs`, `fail.test.mjs`) 및 `stdio: 'ignore'`로 실행하고, 두 내부 테스트가 실제로 실행돼 `baseTmp` 아래 `ihm-test-run-*` 격리 `tmpdir()`을 썼음을 마커 파일(`pass-ran.txt`, `fail-ran.txt`)로 함께 검증하도록 고쳤다.
- 확인하지 못한 것: 터미널 실행이 제한된 구현 일꾼 환경이므로 수정 후 `node --test scripts/tests/test-temp-sandbox.test.mjs`와 `npm test` 재실행은 상위 호출 프로그램이 확인한다.
