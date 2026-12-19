# 길 안내 한 장 · 교차 검사 지적 4건 + 애드센스 토큰 PC 공유 일괄 수리

- 논의: -
- 단계: S_REVIEW, Y2, Y3, Y4, B4
- 만든 때: 2026-12-19
- 도장: 2026-12-19-review-fixes-and-adsense-sync.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 배경: 2026-12-19 교차 검사 4건에서 나온 미해결 지적 4건(`bug-20261219-4`·`-5`·`-6`·`-7`)과 애드센스 토큰 PC 공유 누락(`bug-20261219-3`)을 한 번에 수리한다.
- **애드센스 토큰 PC 공유 (`bug-20261219-3`)**: `scripts/pc-sync.mjs`의 `SECRET_FILES`에 `.adsense-oauth-token.json`을 추가해 두 PC가 애드센스 로그인 토큰을 안전하게 나누게 한다. 토큰 값·내용은 로그·반환값·오류 문구에 절대 노출하지 않는다(기존 `syncSecrets` 비밀 보호 원칙 준수).
- **테스트 임시 폴더 시간 초과 즉시 정리 + 새벽 루프 10분 상향 (`bug-20261219-4`)**:
  - Windows에서 `execFile(..., {timeout})`은 `TerminateProcess`로 즉시 종료돼 자식 `test-temp-sandbox.mjs`의 `SIGTERM`/`finally`가 돌지 못한다. 따라서 이중 방어선으로 막는다: ① `scripts/test-temp-sandbox.mjs`가 자체 시간 제한(`--timeout-ms=<ms>` · `IHM_TEST_SANDBOX_TIMEOUT_MS`)을 받아 제한 도달 시 Windows는 `taskkill /PID <pid> /T /F` (`windowsHide: true` 필수)로 자식 프로세스 트리를 종료하고 격리 폴더를 직접 지운 뒤 표준 타임아웃 코드(`124`)를 반환한다. ② 호출측(`scripts/commit-guard.mjs`·`scripts/daily-loop.mjs`)이 `createSandboxDir()`로 격리 폴더를 먼저 만들어 `IHM_TEST_SANDBOX_DIR`로 넘기고, 바깥 제한 시간보다 15초 짧은 `--timeout-ms=`를 전달하며, `finally`에서 `removeTempDirSafe(sandboxDir)`를 한 번 더 불러 바깥 `execFile` 강제 종료 시에도 격리 폴더가 즉시 사라지게 한다.
  - 안전장치: `IHM_TEST_SANDBOX_DIR`은 `basename(resolve(dir))`가 `SANDBOX_PREFIX`(`ihm-test-run-`)로 시작할 때만 수용해 임의 폴더 삭제를 원천 차단한다. `buildSandboxChildEnv`에서 `IHM_TEST_SANDBOX_DIR`·`IHM_TEST_SANDBOX_TIMEOUT_MS`를 제거해 중첩 `test-temp-sandbox` 실행이 부모 격리 폴더를 건드리지 않게 한다.
  - `scripts/daily-loop.mjs` `tests` 단계의 단위 시험 제한을 5분(`5 * 60 * 1000`)에서 10분(`DAILY_LOOP_UNIT_TEST_TIMEOUT_MS = 10 * 60 * 1000`)으로 상향해 `commit-guard.mjs`와 일치시킨다(2026-12-19 실측 341초).
  - `windows-hide.test.mjs` 준수: `scripts/test-temp-sandbox.mjs`에 추가하는 `spawnSync` 호출에도 반드시 `windowsHide: true`를 넣는다.
  - `commit-guard.mjs` 숫자 상수 규칙 준수: 새로 추가하는 시간·종료코드 상수 줄마다 `// allow-literal: <이유>`를 붙인다.
- **AI 사용량 분석기 기록 명령 옵션 허용 (`bug-20261219-7`)**: `scripts/ai-usage.mjs`의 `classifyShell`이 `npm run -s memo`·`npm run --silent workflow-map`·`npm -s run route`처럼 `npm`과 `run` 사이 또는 `run`과 스크립트 이름 사이에 옵션이 낀 기록 명령을 모두 잡되, `npm run -s memo-x` 같은 비슷한 이름은 계속 `'other'`로 걸러 낸다. `package.json` `scripts.test`에 `scripts/tests/gemini-context.test.mjs`를 추가해 `npm test`에 포함시킨다.
- **쇼츠 `buildCuts()` 원리 동사·무음 장면 누락 감지 및 지침 명시 (`bug-20261219-6`)**:
  - 이미 만든 `videos/ep40~44` 파일은 건드리지 않는다(기존 영상 무변경 원칙).
  - `scripts/transform-sheet.mjs`의 `checkCutsFileVariety`가 `buildCuts()` 반환값과 `RAW`를 대조해 `RAW`에 적은 `verb`·`silentVisual`을 `buildCuts()`가 떨어뜨린 경우 `droppedVerbIndices`·`droppedSilentVisualIndices`와 명확한 `buildCuts()` 비차단 경고를 반환한다.
  - `.claude`/`.agents` `04-visual-and-assets.md` 두 사본과 `knowledge/playbooks/comparison-sheet-playbook.md`에 "쇼츠 `cuts.mjs`의 `buildCuts()`는 `RAW`의 `verb`·`silentVisual`을 그대로 반환 객체에 넘긴다"를 명시한다.
- **기획 스킬·데이터 소비 지도 옛 입력지 절 번호 정리 (`bug-20261219-5`)**:
  - `.claude/skills/episode-planning/`과 `.agents/skills/episode-planning/` 두 사본은 바이트 단위로 완전히 동일해야 하며(`ai-parity.test.mjs`), `SKILL.md`는 260줄 이하를 유지한다.
  - `knowledge/data-consumption-map.md`의 표 구조·소비 파일 목록·등급을 `data-consumption-map.test.mjs` 계약에 맞게 유지하면서 옛 입력지 절 번호와 12/17 사례집 기본 꺼짐 상태를 실제 코드와 일치시킨다.
  - `knowledge/` 및 스킬 문서의 기존 필수 문구(`playbook-guard.test.mjs`·`planning-firewall.test.mjs`·`wiki:lint` 링크 규칙)를 깨뜨리지 않는다.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
- **읽을 파일**: `scripts/pc-sync.mjs`, `scripts/tests/pc-sync.test.mjs`, `scripts/test-temp-sandbox.mjs`, `scripts/tests/test-temp-sandbox.test.mjs`, `scripts/commit-guard.mjs`, `scripts/daily-loop.mjs`, `scripts/ai-usage.mjs`, `scripts/tests/ai-usage.test.mjs`, `package.json`, `scripts/transform-sheet.mjs`, `scripts/tests/transform-sheet.test.mjs`, `.claude/skills/episode-planning/SKILL.md`, `.claude/skills/episode-planning/references/01-topic-and-data.md`, `.claude/skills/episode-planning/references/03-script-and-narration.md`, `.claude/skills/episode-planning/references/04-visual-and-assets.md`, `knowledge/playbooks/comparison-sheet-playbook.md`, `knowledge/data-consumption-map.md`, `scripts/tests/data-consumption-map.test.mjs`, `scripts/tests/playbook-guard.test.mjs`, `scripts/tests/planning-firewall.test.mjs`, `scripts/tests/windows-hide.test.mjs`, `data/youtube/next-episode-input.md`
- **바꿀 파일**: `scripts/pc-sync.mjs`, `scripts/tests/pc-sync.test.mjs`, `scripts/test-temp-sandbox.mjs`, `scripts/tests/test-temp-sandbox.test.mjs`, `scripts/commit-guard.mjs`, `scripts/daily-loop.mjs`, `scripts/ai-usage.mjs`, `scripts/tests/ai-usage.test.mjs`, `package.json`, `scripts/transform-sheet.mjs`, `scripts/tests/transform-sheet.test.mjs`, `.claude/skills/episode-planning/SKILL.md`, `.agents/skills/episode-planning/SKILL.md`, `.claude/skills/episode-planning/references/01-topic-and-data.md`, `.agents/skills/episode-planning/references/01-topic-and-data.md`, `.claude/skills/episode-planning/references/03-script-and-narration.md`, `.agents/skills/episode-planning/references/03-script-and-narration.md`, `.claude/skills/episode-planning/references/04-visual-and-assets.md`, `.agents/skills/episode-planning/references/04-visual-and-assets.md`, `knowledge/playbooks/comparison-sheet-playbook.md`, `knowledge/data-consumption-map.md`
- **건드리면 안 되는 파일**: `AGENTS.md`, `scripts/model-gate.mjs`, `scripts/route-slip.mjs`, `scripts/fs-safe.mjs`, `scripts/youtube-analytics-server.mjs`, `scripts/next-episode-input.mjs`, `videos/`, `data/`

### 설계 상세 (구현 일꾼 참고)
1. **애드센스 토큰 PC 공유 (`scripts/pc-sync.mjs`, `scripts/tests/pc-sync.test.mjs`)**:
   - `scripts/pc-sync.mjs` 546줄: `export const SECRET_FILES = ['.env', '.blogger-oauth-token.json', '.youtube-oauth-token.json', '.adsense-oauth-token.json'];`
   - `scripts/tests/pc-sync.test.mjs`: `SECRET_FILES`를 import하고 새 테스트 추가 — ① `SECRET_FILES`에 `.adsense-oauth-token.json` 포함 확인 ② `syncSecrets`로 로컬 `.adsense-oauth-token.json`이 드라이브로 올라가고 새 버전 수신 시 백업이 남으며 깨진 JSON은 거부되고 토큰 비밀값이 로그·반환값에 나오지 않음을 검증.
2. **테스트 임시 폴더 시간 초과 즉시 정리 + 루프 10분 상향 (`scripts/test-temp-sandbox.mjs`, `scripts/commit-guard.mjs`, `scripts/daily-loop.mjs`, `scripts/tests/test-temp-sandbox.test.mjs`)**:
   - `scripts/test-temp-sandbox.mjs`:
     - `import {spawn, spawnSync} from 'node:child_process';` 및 `import {basename, join, resolve} from 'node:path';`
     - 상수 추가:
       - `export const TIMEOUT_EXIT_CODE = 124; // allow-literal: 제한 시간 초과 표준 종료 코드`
       - `export const SANDBOX_TIMEOUT_MARGIN_MS = 15 * 1000; // allow-literal: 호출측 execFile 강제 종료보다 15초 앞서 자체 종료·정리할 여유 시간`
     - `export function createSandboxDir(baseTmp = tmpdir())`: `mkdirSync(baseTmp, {recursive: true}); return mkdtempSync(join(baseTmp, `${SANDBOX_PREFIX}${process.pid}-${Date.now()}-`));`
     - `export function parseSandboxCliArgs(argv = [])`: 인자 배열에서 `--` 앞쪽의 `/^--timeout-ms=(\d+)$/` (양의 정수)를 추출해 `{timeoutMs, testArgs}` 반환(`--timeout-ms=`는 `testArgs`에서 제거). 유효하지 않거나 없으면 `timeoutMs: null`.
     - `function resolvePresetSandboxDir(rawPath)`: 비어 있지 않고 `basename(resolve(rawPath)).startsWith(SANDBOX_PREFIX)`일 때만 `resolve(rawPath)` 반환, 아니면 `null`.
     - `buildSandboxChildEnv(baseEnv, sandboxDir)`: 기존 `NODE_TEST_CONTEXT` 외에 `IHM_TEST_SANDBOX_DIR`·`IHM_TEST_SANDBOX_TIMEOUT_MS`도 대소문자 무시로 제거.
     - `function killProcessTree(child, sig = 'SIGTERM')`: `!child || !child.pid`이면 무시. `process.platform === 'win32'`이면 `try { spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], {stdio: 'ignore', windowsHide: true}); } catch {}` 실행 뒤 보조로 `try { child.kill(); } catch {}`. 그 외 OS는 `try { child.kill(sig); } catch {}`.
     - `runTestsInSandbox(args = [], {cwd = process.cwd(), env = process.env, baseTmp = tmpdir(), stdio = 'inherit', timeoutMs = null, sandboxDir: presetSandboxDir = null} = {})`:
       - `const parsed = parseSandboxCliArgs(args);`
       - `const envTimeout = Number(env?.IHM_TEST_SANDBOX_TIMEOUT_MS);`
       - `const effectiveTimeoutMs = Number.isFinite(Number(timeoutMs)) && Number(timeoutMs) > 0 ? Number(timeoutMs) : (parsed.timeoutMs ?? (Number.isFinite(envTimeout) && envTimeout > 0 ? envTimeout : null));`
       - `const presetDir = resolvePresetSandboxDir(presetSandboxDir ?? env?.IHM_TEST_SANDBOX_DIR);`
       - `presetDir`가 있으면 `mkdirSync(presetDir, {recursive: true})`로 준비해 `sandboxDir = presetDir` 사용, 없으면 `createSandboxDir(baseTmp)`.
       - `spawn(process.execPath, ['--test', ...normalizeSandboxArgs(parsed.testArgs)], ...)`
       - `let timedOut = false; let runTimer = null;`
       - `handleSignal(sig, fallbackCode)`에서 `killProcessTree(child, sig)` 사용.
       - `effectiveTimeoutMs`가 있으면 `runTimer = setTimeout(() => { timedOut = true; try { process.stderr.write(`[test-temp-sandbox] 제한 시간(${effectiveTimeoutMs}ms) 초과로 테스트를 종료하고 격리 폴더를 정리합니다.\n`); } catch {} handleSignal('SIGTERM', TIMEOUT_EXIT_CODE); }, effectiveTimeoutMs); runTimer.unref?.();`
       - `done(code)`에서 `runTimer`·`signalTimer` 둘 다 `clearTimeout`.
       - `child.on('close', (code, signal) => ...)`에서 `if (timedOut) done(TIMEOUT_EXIT_CODE);`를 가장 먼저 확인.
   - `scripts/commit-guard.mjs`:
     - 상단 import에 `import {createSandboxDir, removeTempDirSafe, SANDBOX_TIMEOUT_MARGIN_MS} from './test-temp-sandbox.mjs';` 추가.
     - `runUnitTests()`에서 `const sandboxDir = createSandboxDir();`, `const sandboxTimeoutMs = Math.max(1000, UNIT_TEST_TIMEOUT_MS - SANDBOX_TIMEOUT_MARGIN_MS);`를 만들고 `try { res = await runNode(['scripts/test-temp-sandbox.mjs', `--timeout-ms=${sandboxTimeoutMs}`, ...files], {IHM_TEST_SANDBOX_DIR: sandboxDir}, UNIT_TEST_TIMEOUT_MS, {cleanGit: true}); } finally { removeTempDirSafe(sandboxDir); }`로 변경.
   - `scripts/daily-loop.mjs`:
     - 상단 import에 `import {createSandboxDir, removeTempDirSafe, SANDBOX_TIMEOUT_MARGIN_MS} from './test-temp-sandbox.mjs';` 추가.
     - `export const DAILY_LOOP_UNIT_TEST_TIMEOUT_MS = 10 * 60 * 1000; // allow-literal: 단위 테스트 전체 실행 제한 10분(2026-12-19 실측 341초로 기존 5분 초과, commit-guard와 통일)` 선언.
     - `tests` 단계의 `run(args, timeoutMs, extraEnv = {})`가 `env: {...process.env, ...extraEnv}`를 넘기게 하고, `const sandboxDir = createSandboxDir();`, `const sandboxTimeoutMs = Math.max(1000, DAILY_LOOP_UNIT_TEST_TIMEOUT_MS - SANDBOX_TIMEOUT_MARGIN_MS);`를 만들어 `try { unit = await run(['scripts/test-temp-sandbox.mjs', `--timeout-ms=${sandboxTimeoutMs}`, ...files], DAILY_LOOP_UNIT_TEST_TIMEOUT_MS, {IHM_TEST_SANDBOX_DIR: sandboxDir}); } finally { removeTempDirSafe(sandboxDir); }`로 변경.
   - `scripts/tests/test-temp-sandbox.test.mjs`:
     - `parseSandboxCliArgs` 단위 시험 및 `IHM_TEST_SANDBOX_DIR` 안전성(접두어 없는 경로는 무시하고 새 `ihm-test-run-*` 생성 · 자식 환경에서 `IHM_TEST_SANDBOX_DIR`/`IHM_TEST_SANDBOX_TIMEOUT_MS` 제거) 시험 추가.
     - 재발 시험 ①(자체 타임아웃): `execFile(process.execPath, [sandboxScript, '--timeout-ms=1200', 'slow.test.mjs'], {cwd: work, env: makeSandboxEnv(process.env, baseTmp), timeout: 15000, windowsHide: true})`로 6초 걸리는 시험(내부에서 읽기 전용 임시 파일 생성 + 4초 뒤 마커 파일 작성 시도)을 실행 → 종료 코드 `TIMEOUT_EXIT_CODE`(124), 마커 파일 미생성(자식 트리 종료됨), `baseTmp`의 `ihm-test-run-*` 0개 확인.
     - 재발 시험 ②(바깥 `execFile` 강제 종료 + `IHM_TEST_SANDBOX_DIR` 호출측 정리): `presetDir = createSandboxDir(baseTmp)`를 `IHM_TEST_SANDBOX_DIR`로 넘겨 `--timeout-ms` 없이 `execFile(..., {timeout: 1200, windowsHide: true})`로 강제 종료시킨 뒤 `finally`에서 `removeTempDirSafe(presetDir)` 호출 → `err.killed === true`, `existsSync(presetDir) === false`, `baseTmp`의 `ihm-test-run-*` 0개 확인.
     - 정적 계약 시험 보강: `commit-guard.mjs`·`daily-loop.mjs`가 모두 `--timeout-ms=`·`IHM_TEST_SANDBOX_DIR`·`removeTempDirSafe`를 쓰고, `daily-loop.mjs`가 `DAILY_LOOP_UNIT_TEST_TIMEOUT_MS`(10분 이상)를 쓰는지 검증.
3. **AI 사용량 분석기 옵션 허용 + 시험 목록 (`scripts/ai-usage.mjs`, `scripts/tests/ai-usage.test.mjs`, `package.json`)**:
   - `scripts/ai-usage.mjs` 79줄: `const npmRun = /\bnpm\s+(?:(?:-s|--silent)\s+)*run\s+(?:--?[\w-]+(?:=[^\s]+)?\s+)*(memo|split|route|workflow-map|note)(?![\w-])/.exec(command);`
   - `scripts/tests/ai-usage.test.mjs`: `classifyShell` 시험에 `npm run -s memo -- done a` (`'memo'`), `npm run --silent workflow-map` (`'workflow-map'`), `npm run --silent split -- status` (`'split'`), `npm -s run route -- list` (`'route'`), `npm run --loglevel=silent note -- list` (`'note'`), `npm run -s memo-x` (`'other'`) 추가.
   - `package.json`: `"test"` 문자열 끝에 ` scripts/tests/gemini-context.test.mjs` 추가.
4. **쇼츠 `buildCuts()` 누락 감지 + 지침 보강 (`scripts/transform-sheet.mjs`, `scripts/tests/transform-sheet.test.mjs`, `04-visual-and-assets.md` 두 사본, `comparison-sheet-playbook.md`)**:
   - `scripts/transform-sheet.mjs` `checkCutsFileVariety`:
     - `const rawCuts = typeof mod.buildCuts === 'function' && Array.isArray(mod.RAW) ? mod.RAW : null;`
     - `droppedVerbIndices = []`, `droppedSilentVisualIndices = []` 계산: `checkVerb && rawCuts && rawCuts.length === cuts.length`일 때 각 인덱스 `i`에서 `filled(rawCuts[i]?.verb) && !filled(cuts[i]?.verb)`이면 `droppedVerbIndices.push(i)`, `filled(rawCuts[i]?.silentVisual) && !filled(cuts[i]?.silentVisual)`이면 `droppedSilentVisualIndices.push(i)`.
     - `warnings` 배열을 `[...dropWarnings, ...analysis.warnings]`로 구성:
       - `droppedVerbIndices.length > 0`이면 `` `참고 경고(화면 연출): RAW에 적은 원리 동사(verb) ${droppedVerbIndices.length}개가 buildCuts() 반환값에서 빠져 있다(${formatCutIndexPreview(droppedVerbIndices)}) — buildCuts()에서 verb·silentVisual을 그대로 넘겨야 비교 시트·검사기 단일 원본이 맞는다(비차단)` `` 추가.
       - `droppedSilentVisualIndices.length > 0`이면 `` `참고 경고(화면 연출): RAW에 적은 무음 장면(silentVisual) ${droppedSilentVisualIndices.length}개가 buildCuts() 반환값에서 빠져 있다(${formatCutIndexPreview(droppedSilentVisualIndices)}) — buildCuts()에서 verb·silentVisual을 그대로 넘겨야 비교 시트·검사기 단일 원본이 맞는다(비차단)` `` 추가.
     - 반환 객체: `{file: absPath, cutCount: cuts.length, ...analysis, droppedVerbIndices, droppedSilentVisualIndices, warnings}`.
   - `scripts/tests/transform-sheet.test.mjs`: `checkCutsFileVariety` 시험에 두 케이스 추가 — ① `RAW`에 `verb`·`silentVisual`이 있는데 `buildCuts()`가 떨어뜨리는 경우 `droppedVerbIndices`·`droppedSilentVisualIndices` 및 `buildCuts()` 안내 경고 확인 ② `buildCuts()`가 `verb`·`silentVisual`을 그대로 넘기는 경우 `dropped*` 0건·경고 0건 확인.
   - `.claude/skills/episode-planning/references/04-visual-and-assets.md` & `.agents/skills/episode-planning/references/04-visual-and-assets.md`(완전 동일): 38줄 `컷 계획 순서·단위` 끝에 `쇼츠 \`cuts.mjs\`의 \`buildCuts()\`는 \`RAW\`의 \`verb\`·\`silentVisual\`을 떨어뜨리지 않고 그대로 반환 객체에 실어 비교 시트(\`build-sheet.mjs\`)와 검사기(\`check-sameness --cuts\`)가 같은 단일 원본을 읽게 한다.` 추가.
   - `knowledge/playbooks/comparison-sheet-playbook.md`: 3절 F항과 5절 `cutPlanVarietyWarnings` 항목에 `쇼츠 \`cuts.mjs\`의 \`buildCuts()\`는 \`RAW\`의 \`verb\`·\`silentVisual\`을 그대로 반환 객체에 넘겨 단일 원본을 유지한다.` 추가.
5. **기획 스킬 두 사본·데이터 소비 지도·비교 시트 지침 옛 절 번호 정리**:
   - 새 기본 `data/youtube/next-episode-input.md` 5절 구조: `0.`(대표님 메모) · `0-2.`(AI 추천) · `1절` 최근 성적(판정·상하위·시청자·계속시청함·댓글) · `2절` 터진 이유 3요소(경쟁 허브 고배수 vs 보통·수요 근거 키워드/시청자 고민/질문) · `3절` 롱폼·쇼츠 연결 후보 · `4절` 겹침 막기(최근 10편 키워드·폐기 피치) · `5절` 지난 교훈(리뷰 교훈·고친 말 짝). 옛 21개 구역(네이버 14-A·허브 상세 14-B·기준선 9·이탈 곡선 10·국가 12·트렌드 13·다채널 말 덩어리 18·사례집 20 등)은 필요 시 `node scripts/next-episode-input.mjs --full`로 띄워 본다.
   - `.claude/skills/episode-planning/SKILL.md` & `.agents/skills/episode-planning/SKILL.md`: 87줄(`14-B절 수집 시각` → `2절 갱신 시각(상세는 --full 14-B절)`) · 93줄(`17절` → `4절`).
   - `.claude/skills/episode-planning/references/01-topic-and-data.md` & `.agents/skills/episode-planning/references/01-topic-and-data.md`: 31줄(`0절 ②`·`14-B절` → `2절`·`--full 14-B절`), 40줄 표(`다음 기획 입력 2절` → `다음 기획 입력 1절`), 109~110줄(`0절 ②`·`14-B절` → `2절`·`--full 14-B절`), 131~132줄(`0절·14-A·14-B·17·21절` → `1~5절` 및 필요 시 `--full 14-A·14-B절`), 137줄(`0절 ③·1절·17절·21절` → `1절·4절·5절`), 141줄(`0절 ④`·`14-B절` → `2절`·`--full 13절`), 167줄 기획 근거 예시(`0절 ②`·`14-B절` → `2절`·`4절` 예시), 185줄(`9·10절에도 나온다` → `필요 시 --full 9·10절에서도 본다`). `npm run plan-check`와 `comparison-sheet-playbook.md` 문구는 유지.
   - `.claude/skills/episode-planning/references/03-script-and-narration.md` & `.agents/skills/episode-planning/references/03-script-and-narration.md`: 162줄 `0절 ②의 "나레이션 비유·전환" 줄` → `2절(터진 이유 3요소: 첫 3초 훅·궁금증 호흡)` + 허브 분석본(`items/<영상ID>.json`의 `first3sHook`·`curiosityOpenClose`·`openLoops`, 옛 전체 판 요약은 필요 시 `--full`).
   - `knowledge/playbooks/comparison-sheet-playbook.md`: 83줄 `next-episode-input.md 18절에 누적된` → `next-episode-input.md 2절(필요 시 --full 18절에 누적된 다채널 실제 사람 말 덩어리 exemplars)`.
   - `knowledge/data-consumption-map.md`: 상단 `마지막 확인: 2026-12-19`로 갱신, 표에서 옛 절 번호(`baselines.json` 9절 → `--full` 9절, `retention/` 10절 → `--full` 10절, `studio-metrics.json` 11절 → 1·3절 및 `--full` 11절, `audience-countries.json` 12절 → `--full` 12절, `korean-trends.json` 13·14절 → `--full` 13절 및 2절, `analytics-latest.json` 2·3절 → 1절 및 `--full` 2·3절, `video-reach-manual.json` 2절 → 1절 및 `--full` 2절, `comments.json` 4절 → 1절 및 `--full` 4절, `idea-board-history.json` 21절 → 4절 및 `--full` 21절, `pitch-log.json` 17절 → 4절 및 `--full` 17절) 정리, `packaging-cases.json`·`packaging-case-sources.json` 설명을 2026-12-17 다이어트 실제 동작(기본 꺼짐·`IHM_PACKAGING_CASES=1`일 때만 수집 및 `syncCaseUsageFromDisk` 실행·12/17+ 시트 `case:<id>` 선택·`--full` 20절)에 맞게 수정. 표의 모든 데이터 이름·소비 파일 경로·등급 칸은 `data-consumption-map.test.mjs` 통과가 깨지지 않게 유지.

## ③ 끝단 시험과 통과 기준
- `node --test scripts/tests/pc-sync.test.mjs scripts/tests/test-temp-sandbox.test.mjs scripts/tests/ai-usage.test.mjs scripts/tests/gemini-context.test.mjs` — 실패 0건
- `node --test scripts/tests/transform-sheet.test.mjs scripts/tests/check-sameness.test.mjs scripts/tests/data-consumption-map.test.mjs scripts/tests/playbook-guard.test.mjs scripts/tests/planning-firewall.test.mjs scripts/tests/ai-parity.test.mjs` — 실패 0건
- `node --test scripts/tests/windows-hide.test.mjs scripts/tests/commit-guard.test.mjs scripts/tests/daily-loop.test.mjs` — 실패 0건
- `npm test` — 전체 `# fail 0` 통과 (신규 `gemini-context.test.mjs` 포함)
- (메인 실행) `npm run wiki:lint` — `ok: true` 종료 코드 0
- (메인 실행) `node scripts/ai-usage.mjs --from=2026-12-10 --to=2026-12-16 --save` — 기준값 `tools.record` 171 → 196(`recordShare` 8.6%) 재저장 확인
- (메인 실행) `videos/brand-v1-eu-cities-test/scripts/build_composition.mjs` 새 움직임 고정값 반영·재조립 → `checkBrandV1Spec` problems 0 · warnings 0 확인
- (메인 실행) `npm run pc-sync` — `.adsense-oauth-token.json` 드라이브 공유 완료 확인

## ④ 멈추고 위 모델에 넘길 조건
- ② `바꿀 파일` 외 다른 파일 수정이 필요할 때
- `commit-guard.mjs`·`daily-loop.mjs`·`windows-hide.test.mjs`·`data-consumption-map.test.mjs`·`ai-parity.test.mjs`의 기존 테스트 계약과 충돌할 때
- `taskkill /T /F`나 `IHM_TEST_SANDBOX_DIR` 처리에서 Windows 권한·잠금 오류가 재발 시험에서 해소되지 않을 때

## ⑤ 커밋 서명
- `Co-Authored-By: Gemini 4 Hydrogen (Antigravity) <noreply@google.com>`
- `길 안내: knowledge/handoff/route-slips/2026-12-19-review-fixes-and-adsense-sync.md`

## ⑥ 상대 AI 기능 사실 확인
- 해당 없음 (Node.js 표준 `node:child_process`·`node:fs`·`node:test` 및 저장소 문서 정리만 사용)

## 지도에서 뽑은 것 (자동)
### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md … 외 1개
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs … 외 40개
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json … 외 5개 · 씀 knowledge/workflow-map/README.md, data/ai-split/ … 외 2개
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) … 외 14개
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정 … 외 1개

### Y2 기획·소재 고르기
- 방식: AI가 소재를 제안하고 대표님이 고름
- 승인: AI 제안 후 대표님 소재 선택
- 규칙·참고: knowledge/youtube-operations.md, knowledge/channel-data-snapshot.md
- 스크립트: scripts/pillar1-keywords.mjs, scripts/pillar2-competitor-hub.mjs … 외 6개
- 데이터: 읽음 data/youtube/next-episode-input.md, data/youtube/korean-trends.json … 외 10개 · 씀 data/youtube/idea-board-history.json, data/youtube/pitch-log.json
- 검사: 기둥 1·2 및 성과 2축 되먹임 기준 반영 / 기획 방화벽(npm run plan-check) 중복·재료 신선도 통과 … 외 2개
- 지키는 것: ① 3060 국내파 고정

### Y3 비교 시트·대본 작성
- 방식: AI가 비교 시트·대본 초안을 씀
- 승인: 초안 작성 (Y3-검수 통과 후 승인 요청)
- 규칙·참고: knowledge/playbooks/comparison-sheet-playbook.md, knowledge/playbooks/design-drawer-policy.md … 외 6개
- 스크립트: scripts/transform-sheet.mjs, scripts/packaging-cases.mjs … 외 1개
- 데이터: 읽음 data/youtube/packaging-cases.json, data/youtube/competitor-hub-v2/items … 외 6개 · 씀 data/youtube/transform-sheets
- 검사: FACT-CHECK.md 선행 확인 / 터진 이유 3요소 근거 · 성적 장부 참조 (사례집·디자인 서랍은 12/17부터 선택) … 외 5개
- 지키는 것: ① 3060 국내파 고정, ③ 경험·일화·댓글 날조 금지 … 외 3개

### Y4 화면·음성·영상 제작
- 방식: AI가 화면·음성·영상을 만듦
- 승인: 제작 완료 후 Y4-검수(승인 관문 2)로 정지
- 규칙·참고: knowledge/brand-persona.md, knowledge/VIDEO_WORKFLOW.md … 외 7개
- 스크립트: scripts/brand-v1.mjs, scripts/setup-automation-chrome.mjs … 외 5개
- 데이터: 읽음 data/youtube/transform-sheets, data/youtube/design-drawer.json · 씀 없음
- 검사: 고유 브랜드 1안 기준 확인(5색·5서체·모티프·움직임 말투 power3.out/expo.out·0.12/0.22/0.28초·12fps·기계음 3종·사물 변화 전·후 2~3장/Unstack + 편별 새 시각 자산 1개+ · scripts/brand-v1.mjs) / 워터마크 출처별 자르기(Flow·Gemini 앱만 가운데 기준 12.5% 자르기) … 외 2개
- 지키는 것: ② 구글·애드센스 계정 보호, ⑦ 돈 드는 호출은 원화 견적 먼저 … 외 3개

### B4 구글 색인·쿠팡 실적 수집
- 방식: 무인 실행 때마다 자동 수집
- 승인: 실측 수집 후 아침 브리핑과 B1 주제 선정에 반영
- 규칙·참고: knowledge/playbooks/blog-operations.md
- 스크립트: scripts/blog/search-console.mjs, scripts/blog/coupang-reports.mjs … 외 5개
- 데이터: 읽음 data/blog/tech-posts.json, data/blog/clarity-daily.json … 외 3개 · 씀 data/blog/search-console.json, data/blog/english-search-console.json … 외 7개
- 검사: 구글 서치 콘솔·쿠팡·애드센스 통합 Effective Page RPM 정산 → 아침 브리핑·B1 주제 선정 반영 / 지식서랍 B4 30일 이상 발행 글 서치 콘솔 분리 검증(30일 미만 대기 보호) … 외 2개
- 지키는 것: 없음
