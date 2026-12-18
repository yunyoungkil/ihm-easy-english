# 길 안내 한 장 · 테스트 임시 폴더 격리 및 자동 정리(윈도우 부팅 지연 재발 방지)

- 논의: -
- 단계: S_REVIEW
- 만든 때: 2026-12-18
- 도장: 2026-12-18-test-temp-sandbox.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 배경: `scripts/tests/*.test.mjs`가 `os.tmpdir()`에 만든 임시 폴더(`safe-pull-*`, `studio-upload-test-*`, `loop-sync-*` 등 약 37,500개 · 하위 파일 300만 개+)를 지우지 않아 Windows `User Profile Service` 로그온('환영합니다' 화면)이 16~19분 멈추는 장애가 발생했다.
- 원천 봉쇄: `npm test`, `scripts/commit-guard.mjs`, `scripts/daily-loop.mjs` 세 경로 모두 새 공용 실행기 `scripts/test-temp-sandbox.mjs`를 거치도록 묶어, 실행마다 전용 영문 임시 폴더(`ihm-test-run-<pid>-<timestamp>`)를 만들고 `TEMP`·`TMP`·`TMPDIR`을 격리한 뒤 종료(`finally` 및 `SIGINT`/`SIGTERM`) 시 통째로 삭제한다.
- Windows 환경변수 대소문자 함정 차단: `process.env`를 일반 객체로 복사할 때 기존 `Temp`·`Tmp`·`TEMP`·`TMP`·`TMPDIR` 키를 대소문자 무시로 모두 제거한 뒤 `TEMP`, `TMP`, `TMPDIR` 3개만 격리 폴더로 설정한다.
- Node 24.7.0 `rmSync` 안전 규칙(`scripts/fs-safe.mjs`): 격리 폴더 이름은 순수 영문·숫자·하이픈(`ihm-test-run-...`)만 쓰고, Windows `.git` 읽기 전용 파일 때문에 `rmSync`가 실패하면 재귀 `chmodSync`(파일 `0o666`, 폴더 `0o777`) 후 한 번 더 지운다. 삭제 실패가 테스트 통과 종료 코드를 깨뜨리지 않게 경고만 `stderr`에 남기고, 다음 실행 시작 때 12시간 이상 지난 옛 `ihm-test-run-*` 폴더를 자동 청소한다.
- `windows-hide.test.mjs` 준수: `scripts/test-temp-sandbox.mjs`의 모든 `child_process` 호출(`spawn`) 옵션에 `windowsHide: true`를 반드시 넣는다.
- `package.json` `scripts.test` 호환성 유지: `commit-guard.mjs`·`daily-loop.mjs`·`workflow-map.mjs`가 `scripts.test`에서 `.test.mjs` 파일 경로 목록을 파싱하므로 기존 테스트 파일 나열을 그대로 유지하고 맨 앞 `node --test`만 `node scripts/test-temp-sandbox.mjs`로 바꾼다. 신규 테스트 `scripts/tests/test-temp-sandbox.test.mjs`도 목록에 추가한다.
- 단독 실행 누수 차단: `node --test scripts/tests/<파일>`로 단독 실행해도 누수되지 않도록 상위 누수 테스트 6개(`safe-pull.test.mjs`, `loop-data-sync.test.mjs`, `studio-upload.test.mjs`, `sync-render.test.mjs`, `pull-rebase-keep.test.mjs`, `post-publish-pipeline.test.mjs`)에서 생성한 임시 폴더를 배열에 모아 `after()` 훅에서 `removeTempDirSafe`로 정리한다.
- `commit-guard.mjs` 규칙 준수: 숫자 상수(예: `12 * 60 * 60 * 1000`, 재시도 횟수 등)는 대문자 상수 + 단위(`_MS`, `_TRIES`) 또는 `// allow-literal: 이유` 주석을 붙여 오탐을 막는다. 기존 출력 형식(`# pass N`, `# fail 0`, `ℹ pass N`)이 깨지지 않도록 `stdio: 'inherit'`으로 실행한다.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
- **읽을 파일**: `scripts/fs-safe.mjs`, `scripts/commit-guard.mjs`, `scripts/daily-loop.mjs`, `package.json`, `scripts/tests/windows-hide.test.mjs`, `scripts/tests/safe-pull.test.mjs`, `scripts/tests/loop-data-sync.test.mjs`, `scripts/tests/studio-upload.test.mjs`, `scripts/tests/sync-render.test.mjs`, `scripts/tests/pull-rebase-keep.test.mjs`, `scripts/tests/post-publish-pipeline.test.mjs`
- **바꿀 파일**: `scripts/test-temp-sandbox.mjs`, `scripts/tests/test-temp-sandbox.test.mjs`, `package.json`, `scripts/commit-guard.mjs`, `scripts/daily-loop.mjs`, `scripts/tests/safe-pull.test.mjs`, `scripts/tests/loop-data-sync.test.mjs`, `scripts/tests/studio-upload.test.mjs`, `scripts/tests/sync-render.test.mjs`, `scripts/tests/pull-rebase-keep.test.mjs`, `scripts/tests/post-publish-pipeline.test.mjs`
- **건드리면 안 되는 파일**: `AGENTS.md`, `scripts/model-gate.mjs`, `scripts/route-slip.mjs`, `scripts/pc-sync.mjs`, `scripts/fs-safe.mjs`, `scripts/youtube-analytics-server.mjs`

### 설계 상세 (구현 일꾼 참고)
1. `scripts/test-temp-sandbox.mjs`:
   - `export const SANDBOX_PREFIX = 'ihm-test-run-';`
   - `export const STALE_MAX_AGE_MS = 12 * 60 * 60 * 1000; // allow-literal: 비정상 종료로 남은 12시간 지난 테스트 임시 폴더 자동 정리 기준`
   - `export function makeSandboxEnv(baseEnv, sandboxDir)`: `TEMP`/`TMP`/`TMPDIR`(대소문자 무시)을 모두 제거하고 `{...filtered, TEMP: sandboxDir, TMP: sandboxDir, TMPDIR: sandboxDir}` 반환.
   - `export function removeTempDirSafe(dir)`: 경로 없으면 `true` 반환. `rmSync(dir, {recursive: true, force: true, maxRetries: 5, retryDelay: 100})` 시도 → 실패 시 재귀적으로 `chmodSync`(파일 `0o666`, 폴더 `0o777`) 후 한 번 더 `rmSync` → 그래도 실패 시 `false` 반환(예외 던지지 않음).
   - `export function cleanStaleSandboxDirs(baseTmp = tmpdir(), maxAgeMs = STALE_MAX_AGE_MS, nowMs = Date.now())`: `baseTmp` 직속 폴더 중 `SANDBOX_PREFIX`로 시작하고 `nowMs - stat.mtimeMs >= maxAgeMs`인 폴더를 `removeTempDirSafe`로 정리하고 삭제 개수 반환.
   - `export function runTestsInSandbox(args, {cwd = process.cwd(), env = process.env, baseTmp = tmpdir(), stdio = 'inherit'} = {})`: `cleanStaleSandboxDirs(baseTmp)` 실행(오류 무시) → `mkdtempSync(join(baseTmp, SANDBOX_PREFIX))` 생성 → `spawn(process.execPath, ['--test', ...args], {cwd, env: makeSandboxEnv(env, sandboxDir), stdio, windowsHide: true})` 실행 → `SIGINT`/`SIGTERM` 수신 시 자식에 전달 후 정리 → `close`/`error` 시 `finally`로 `removeTempDirSafe(sandboxDir)` 호출하고 종료 코드(`code ?? 1`) Promise 반환.
   - CLI 진입점 (`resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)`): `process.argv.slice(2)`를 받아 `runTestsInSandbox` 실행 후 `process.exitCode = code`.
2. `package.json`: `"test"` 스크립트 맨 앞 `node --test `를 `node scripts/test-temp-sandbox.mjs `로 바꾸고 맨 끝에 `scripts/tests/test-temp-sandbox.test.mjs`를 추가한다.
3. `scripts/commit-guard.mjs`: `runUnitTests()`의 `runNode(['--test', ...files], ...)`를 `runNode(['scripts/test-temp-sandbox.mjs', ...files], ...)`로 바꾼다.
4. `scripts/daily-loop.mjs`: `tests` 단계의 `run(['--test', ...files], ...)`를 `run(['scripts/test-temp-sandbox.mjs', ...files], ...)`로 바꾼다.
5. 상위 누수 테스트 6개(`safe-pull.test.mjs`, `loop-data-sync.test.mjs`, `studio-upload.test.mjs`, `sync-render.test.mjs`, `pull-rebase-keep.test.mjs`, `post-publish-pipeline.test.mjs`): `import {after} from 'node:test'`(또는 기존 `test` import에 `{after}` 추가)와 `import {removeTempDirSafe} from '../test-temp-sandbox.mjs'`를 넣고, 파일 내 모든 `mkdtempSync(...)`로 만든 경로를 `const createdTempDirs = [];`에 담아 `after(() => { for (const d of createdTempDirs) removeTempDirSafe(d); });`로 정리한다. (`studio-upload.test.mjs`는 `makePackage`가 만드는 `root`와 `studio-upload-empty-` 모두 담는다.)
6. `scripts/tests/test-temp-sandbox.test.mjs`:
   - `makeSandboxEnv`가 Windows 대소문자 키(`Temp`, `Tmp`, `TEMP`, `TMP`, `TMPDIR`)를 모두 덮어쓰는지 검증.
   - `removeTempDirSafe`가 읽기 전용(`0o444`) 파일과 중첩 하위 폴더가 든 임시 폴더를 완전히 지우는지 검증.
   - `cleanStaleSandboxDirs`가 12시간 지난 `ihm-test-run-*`만 지우고, 최신 `ihm-test-run-*`와 다른 이름 폴더는 남기는지 검증.
   - `runTestsInSandbox` 실제 통합 테스트: 임시 테스트 파일이 `os.tmpdir()`에 하위 폴더 + 읽기 전용 파일을 만들고 종료(통과 케이스 / 실패 케이스 둘 다)할 때, 종료 코드가 정확히 전달되고 `baseTmp`에 남은 `ihm-test-run-*` 폴더가 0개인지 검증.
   - 정적 계약 테스트: `package.json`의 `scripts.test`, `scripts/commit-guard.mjs`, `scripts/daily-loop.mjs` 세 곳 모두 `test-temp-sandbox.mjs`를 사용하고 직접 `['--test', ...files]`로 우회하지 않는지 검증.

## ③ 끝단 시험과 통과 기준
- `node --test scripts/tests/test-temp-sandbox.test.mjs` — 실패 0건
- `node --test scripts/tests/windows-hide.test.mjs scripts/tests/commit-guard.test.mjs scripts/tests/daily-loop.test.mjs` — 실패 0건
- `node --test scripts/tests/safe-pull.test.mjs scripts/tests/loop-data-sync.test.mjs scripts/tests/studio-upload.test.mjs scripts/tests/sync-render.test.mjs scripts/tests/pull-rebase-keep.test.mjs scripts/tests/post-publish-pipeline.test.mjs` — 실패 0건
- `npm test` — 전체 `# fail 0` 통과 + 실행 전후 `os.tmpdir()` 내 프로젝트 임시 폴더 증가 0건

## ④ 멈추고 위 모델에 넘길 조건
- `package.json`·`commit-guard.mjs`·`daily-loop.mjs` 외 다른 파일 수정이 필요해질 때
- 기존 단위 테스트 중 `TEMP`/`TMP` 격리 때문에 시스템 `tmpdir()`의 사전 존재 파일에 의존해 실패하는 테스트가 발견될 때
- `windows-hide.test.mjs`나 `commit-guard.test.mjs`의 기존 테스트 계약과 충돌할 때

## ⑤ 커밋 서명
- `Co-Authored-By: Gemini 4 Hydrogen (Antigravity) <noreply@google.com>`
- `길 안내: knowledge/handoff/route-slips/2026-12-18-test-temp-sandbox.md`

## ⑥ 상대 AI 기능 사실 확인
- 해당 없음 (Node.js 내장 `node:test`, `node:fs`, `node:child_process`, Windows 환경변수 처리만 사용)

## 지도에서 뽑은 것 (자동)
### S-검수 공통 규칙·저장·위키 건강 점검
- 방식: 저장할 때마다 자동 검사, 14일마다 AI 정리
- 승인: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 규칙·참고: AGENTS.md, knowledge/index.md, knowledge/playbooks/model-split.md
- 스크립트: scripts/commit-guard.mjs, scripts/lint-knowledge.mjs, scripts/tests/data-consumption-map.test.mjs, scripts/loop-health.mjs, scripts/workflow-map.mjs, scripts/workflow-map-outputs.mjs, scripts/youtube-analytics-server.mjs, scripts/test-client-syntax.mjs, scripts/open-dashboard.mjs, scripts/work-memo.mjs, scripts/site-codes.mjs, scripts/owner-comment-watch.mjs, scripts/owner-write-push.mjs, scripts/session-briefing-hook.mjs, scripts/session-briefing-core.mjs, scripts/briefing.mjs, scripts/briefing-sync.mjs, scripts/handoff-auto.mjs, scripts/safe-pull.mjs, scripts/git-lock.mjs, scripts/pc-sync.mjs, scripts/pc-setup.mjs, scripts/hidden-tasks.mjs, scripts/ensure-pip-tool.mjs, scripts/loop-report.mjs, scripts/growth-rules.mjs, scripts/repair-records.mjs, scripts/stage-history.mjs, scripts/model-stamp.mjs, scripts/route-slip.mjs, scripts/review-run.mjs, scripts/impl-run.mjs, scripts/research-run.mjs, scripts/ai-split.mjs, scripts/agy-terms-watch.mjs, scripts/model-gate.mjs, scripts/report-check.mjs, scripts/agy-compact-watch.mjs, scripts/ai-pair-ledger.mjs, scripts/work-note.mjs, scripts/ai-usage.mjs, scripts/agent-concurrency-guard.mjs
- 데이터: 읽음 data/youtube/daily-loop.json, data/youtube/daily-loop-shared.json, knowledge/wiki-maintenance-state.json, knowledge/data-consumption-map.md, knowledge/workflow-map/discussions.json, data/ai-split/, data/youtube/briefing-collect.json · 씀 knowledge/workflow-map/README.md, data/ai-split/, data/ai-usage/, data/youtube/briefing-collect.json
- 검사: 공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md) / 스킬 260줄 이하·두 AI 사본 일치(.agents/.claude) / 지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge) / 저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단) / 결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json) / 옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json) / 버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인 / 클로드·제미나이 4대 감시 훅·시작 브리핑 7기능 동일성 및 제미나이 커밋 1회 검수 알림(ai-parity.test.mjs) / 메모·아이디어 마감↔논의 과정·지도 5대 판 유기적 자동 연동 및 저장 전 일치 잠금(work-memo.mjs · commit-guard.mjs) / 실전 확인 3갈래(real·pending·unit-is-real) 강제 및 서버·훅·루프·실행기 단위시험 단독 완료 차단(checkDecisionVerify) / 새 논의 초기 대화 맥락 코멘트 누락 차단(commit-guard.mjs) / 두 통 나누기 규칙(5시간 차이 15%p 이상이면 덜 쓴 쪽·아니면 시간당 남는 몫·5시간 80%·주간 예비 25%·검사는 반대 회사) 및 sonnet-worker 전 30분 맡긴 일 시작 기록 훅 차단 시험(ai-split.test.mjs·agent-concurrency-guard.test.mjs) / 제미나이 검사 띄우기: 명령 막기·결과 파일 쓰기 때 검사 도장·첫 줄로 마감·일꾼 밖 파일은 되돌리지 않고 알림만 시험(review-run.test.mjs·model-gate.test.mjs) / 제미나이 구현 일꾼: 바꿀 파일만 쓰기·파일 쓰기 때 구현 도장·시험은 띄우는 쪽·고쳐 쓰기 1번 시험(impl-run.test.mjs·model-gate.test.mjs) / 14일 주기 위키 정리 도래 확인 / 제미나이 명령줄 띄우기 허용 문장(공식 FAQ) 매일 확인·사라지면 띄우기 멈춤(agy-terms-watch.test.mjs)
- 지키는 것: ④ 성과 숫자 진실성, ⑤ 공개 뒤 예측 고정, ⑧ 비밀·참고자료·큰 파일·위험 명령 차단
