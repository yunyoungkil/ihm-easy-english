구현 끝

## 바꾼 파일
- `scripts/pc-sync.mjs`: `SECRET_FILES`에 `.adsense-oauth-token.json` 추가(`bug-20261219-3`).
- `scripts/tests/pc-sync.test.mjs`: `SECRET_FILES` 확인 및 `.adsense-oauth-token.json` 올리기·내려받기 백업·깨진 JSON 거부·비밀값 비노출 단위 시험 추가.
- `scripts/test-temp-sandbox.mjs`: `TIMEOUT_EXIT_CODE`(124), `SANDBOX_TIMEOUT_MARGIN_MS`(15초), `createSandboxDir`, `parseSandboxCliArgs`, `resolvePresetSandboxDir`, `killProcessTree`(Windows `taskkill /PID ... /T /F` + `windowsHide: true`) 추가, `buildSandboxChildEnv`에서 `IHM_TEST_SANDBOX_DIR`·`IHM_TEST_SANDBOX_TIMEOUT_MS` 제거, `runTestsInSandbox` 자체 타임아웃·외부 `IHM_TEST_SANDBOX_DIR` 안전 수용(`SANDBOX_PREFIX` 접두어 검증) 구현(`bug-20261219-4`).
- `scripts/commit-guard.mjs`: `runUnitTests`에서 `createSandboxDir()`로 격리 폴더를 만들고 `--timeout-ms=${sandboxTimeoutMs}`와 `IHM_TEST_SANDBOX_DIR` 전달 및 `finally` `removeTempDirSafe(sandboxDir)` 정리 추가.
- `scripts/daily-loop.mjs`: `DAILY_LOOP_UNIT_TEST_TIMEOUT_MS = 10 * 60 * 1000` 상향 및 `tests` 단계 `createSandboxDir()`·`--timeout-ms=`·`IHM_TEST_SANDBOX_DIR`·`finally` `removeTempDirSafe(sandboxDir)` 정리 추가.
- `scripts/tests/test-temp-sandbox.test.mjs`: `parseSandboxCliArgs`·`IHM_TEST_SANDBOX_DIR` 안전성 및 자식 환경변수 제거·자체 타임아웃 재발 시험 ①·외부 강제 종료 재발 시험 ②·`commit-guard.mjs`/`daily-loop.mjs` 정적 계약 보강 추가.
- `scripts/ai-usage.mjs`: `classifyShell`이 `npm`과 `run` 사이(`-s`/`--silent`) 및 `run`과 스크립트 이름 사이 옵션이 낀 기록 명령을 인식하고 비슷한 이름(`memo-x`)은 걸러 내도록 수정(`bug-20261219-7`).
- `scripts/tests/ai-usage.test.mjs`: 옵션 포함 기록 명령 및 오탐 방지 케이스 추가.
- `package.json`: `scripts.test` 목록 끝에 `scripts/tests/gemini-context.test.mjs` 추가.
- `scripts/transform-sheet.mjs`: `checkCutsFileVariety`에서 `RAW`의 `verb`·`silentVisual`을 `buildCuts()`가 떨어뜨린 경우 `droppedVerbIndices`·`droppedSilentVisualIndices`와 비차단 `buildCuts()` 경고 반환(`bug-20261219-6`).
- `scripts/tests/transform-sheet.test.mjs`: `checkCutsFileVariety`의 `buildCuts()` 누락 감지 및 정상 전달 0건 시험 2건 추가.
- `.claude/skills/episode-planning/SKILL.md`, `.agents/skills/episode-planning/SKILL.md`: 5절 기준(2절·4절 및 필요 시 `--full` 14-B절)으로 옛 절 번호 정리(`bug-20261219-5`).
- `.claude/skills/episode-planning/references/01-topic-and-data.md`, `.agents/skills/episode-planning/references/01-topic-and-data.md`: 1~5절 및 `--full` 표기로 옛 절 번호 정리(`npm run plan-check`·`comparison-sheet-playbook.md` 유지).
- `.claude/skills/episode-planning/references/03-script-and-narration.md`, `.agents/skills/episode-planning/references/03-script-and-narration.md`: 2절(터진 이유 3요소) + 허브 분석본 필드(`first3sHook`·`curiosityOpenClose`·`openLoops`) 및 `--full` 안내로 정리.
- `.claude/skills/episode-planning/references/04-visual-and-assets.md`, `.agents/skills/episode-planning/references/04-visual-and-assets.md`: 쇼츠 `cuts.mjs` `buildCuts()`에서 `RAW`의 `verb`·`silentVisual` 유지 명시.
- `knowledge/playbooks/comparison-sheet-playbook.md`: 3절 D항(`2절` 및 `--full 18절`), 3절 F항·5절 `cutPlanVarietyWarnings`(`buildCuts()` 단일 원본 유지) 보강.
- `knowledge/data-consumption-map.md`: 상단 확인일(`2026-12-19`) 갱신, 옛 절 번호를 1~4절 및 `--full` 기준으로 정리, `packaging-cases.json`·`packaging-case-sources.json` 12/17 다이어트 기본 꺼짐(`IHM_PACKAGING_CASES=1`) 반영(표 구조·소비 파일 경로·등급 유지).

## 길 안내와 다르게 한 것
- `scripts/tests/test-temp-sandbox.test.mjs`의 재발 시험 ②(바깥 `execFile` 강제 종료)에서는 6초 시험 대신 2.5초 대기하는 `hang.test.mjs`를 쓰고 assertions 뒤 1.6초 대기(`setTimeout(1600)`)를 두어, Windows에서 `after()`가 작업 폴더(`work`)를 잠금 없이 정리하고 종료하도록 했습니다(재발 시험 ①은 길 안내대로 6초 `slow.test.mjs` 사용).

## 확인 못 한 것
- 구현 일꾼 대화는 터미널 명령 실행이 제한되어 있어 ③의 단위 시험·전체 `npm test`·`npm run wiki:lint`·후속 메인 실행 항목은 직접 실행하지 못했습니다(끝난 뒤 띄우는 프로그램이 검증 예정).
