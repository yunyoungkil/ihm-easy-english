지적: 1건 (설계 탓 1 · 구현 탓 0)

# 검사 결과 · 2026-12-18-test-temp-sandbox

- 대상 길 안내: `knowledge/handoff/route-slips/2026-12-18-test-temp-sandbox.md`
- 검사 대상 커밋: `a0d278e1 fix(tests): isolate and auto-clean test temp directories` (뒤 커밋 `5b6b46c5`가 `scripts/daily-loop.mjs`를 다른 기능으로 고쳤지만, 실행기 줄 `run(['scripts/test-temp-sandbox.mjs', ...files], 5 * 60 * 1000)`은 434줄에 그대로 있다)
- 검사자: 클로드 Opus 5.5 · 엑스트라 높음 · 설계·구현에 안 낀 새 대화 (도장 출력: `도장 확인: 검사 · 클로드 opus · 엑스트라 높음`)
- 검사 PC: DESKTOP-GPI3LM1 · Node v22.20.0 · `os.tmpdir()` = `C:\Users\yunyo\AppData\Local\Temp`
- 방식: 길 안내 전체·구현 기록(`.impl.md`)·바꾼 파일 11개 diff를 읽고, ③ 명령 4개를 직접 돌리고, `node -e`로 개인 임시 폴더 안에서 실행기 동작을 재현했다(재현에 쓴 폴더 `review-kill-probe-*`·`review-pipe-probe-*`는 끝에서 지웠고 `probeCleaned true`를 확인했다).

---

## 지적 사항

### 1. [설계 탓] 시간 초과로 강제 종료되면(commit-guard 10분 · daily-loop 5분) 격리 폴더가 지워지지 않는다. 윈도우에서는 SIGTERM을 받아 처리할 수 없다

- **분류**: 설계 탓. 길 안내 ①은 "종료(`finally` 및 `SIGINT`/`SIGTERM`) 시 통째로 삭제"라고 정했고, 설계 상세 3·4번은 부르는 쪽(`commit-guard.mjs` `runNode`, `daily-loop.mjs` `run`)의 `execFile(..., {timeout})`을 그대로 둔 채 인자만 바꾸게 했다. 윈도우에서 `execFile`의 시간 초과는 `child.kill('SIGTERM')`이고, 이는 곧바로 `TerminateProcess`다. 그래서 실행기 안의 `process.on('SIGTERM')`이나 `finally`가 돌 틈이 없다. 구현은 설계대로 만들어졌다.
- **근거**:
  1. **재현(이 PC, 개인 임시 폴더 안)**: `execFile(process.execPath, ['scripts/test-temp-sandbox.mjs', 'slow.test.mjs'], {timeout: 1500, windowsHide: true})`로 commit-guard·daily-loop와 같은 방식으로 불렀다. 4초 걸리는 시험 하나를 넣었다. 출력은 다음과 같다.
     ```
     killed true signal SIGTERM ms 1546 sandboxLeftRightAfterKill 1
     after8s sandboxLeft 1 orphanTestStillRan false
     probeCleaned true
     ```
     실행기는 SIGTERM으로 1.5초 만에 꺼졌다. `ihm-test-run-*` 격리 폴더 1개는 8초 뒤에도 남아 있었다. 같은 방식이라도 정상 종료일 때는 `ok {"code":0,"pass":"1","fail":"0"} bad {"code":1,"pass":"0","fail":"1"} sandboxLeft 0`로 남는 폴더가 없었다. 강제 종료 경로에서만 정리가 빠진다.
  2. **실제로 남은 폴더(이 PC의 TEMP)**: 검사를 시작할 때 `C:\Users\yunyo\AppData\Local\Temp\ihm-test-run-28136-1797563992929-vX41NA`가 남아 있었다.
     - 이름의 시각 `1797563992929` = `2026-12-18T03:19:52.929Z`(12:19 KST)이고, 마지막으로 바뀐 때는 `2026-12-18T03:29:43.444Z`다. 약 9분 51초 동안 돌다 멈춘 것으로, commit-guard의 `UNIT_TEST_TIMEOUT_MS = 10 * 60 * 1000`과 맞는다. 다만 어느 호출이 끊었는지는 기록이 없어 확정하지 못했다.
     - 바로 아래 항목은 55개였고, 그중 `safe-pull-*`이 22개였다. 정리하지 못하고 끝난 실행이라는 뜻이다. 12/18 15:10 앞선 검사 쪽지(`knowledge/handoff/work-notes/2026-12-18-1510-DESKTOP-GPI3LM1-claude.md:12`)는 이 폴더의 하위 항목을 7,888개로 적었다.
  3. **시간 초과는 실제로 닿는 거리다**: 이번 `npm test` 전체 실행이 `# duration_ms 341275.4115`(341초)였다. 이는 `daily-loop.mjs:434`의 제한 `5 * 60 * 1000`(300초)보다 길다. commit-guard 주석(`scripts/commit-guard.mjs:458`, `:452`)도 부하가 걸린 PC에서 327~470초라고 적고 있다. 다만 12/18 18:05 KST 루프(`data/youtube/daily-loop-shared.json`의 `tests.error: "단위 테스트 0개 실패, 대시보드 화면 검사 실패"`)는 300초 안에 끝나 통과 수를 읽었다. 그러니 매번 넘는 것은 아니다.
  4. **새 시험이 이 경로를 못 잡는다**: `scripts/tests/test-temp-sandbox.test.mjs:94-153` 통합 시험은 `runTestsInSandbox`를 같은 프로세스 안에서 `await`만 한다. 바깥에서 실행기 프로세스를 강제로 끄는 경우는 다루지 않는다(설계 상세 6번 목록에도 없다).
- **영향 범위**: 다음 실행이 시작될 때 `cleanStaleSandboxDirs`가 12시간 지난 폴더를 지운다. 그래서 37,500개 같은 끝없는 누적은 이 경로만으로는 다시 생기지 않는다. 이번 `npm test`도 위 28136 폴더(약 24시간 지남)를 지웠다. `ihm-test-run-*` 1→0개, TEMP 전체 425→423개였다. 그러나 강제 종료가 한 번 날 때마다 최대 수천 개 파일이 최소 12시간, 다음 실행이 없으면 그보다 오래 TEMP에 남는다. 길 안내 ①의 "종료 시 통째로 삭제" 계약은 자동 경로 두 곳의 시간 초과 상황에서 지켜지지 않는다.
- **고칠 방향(제안, 코드는 고치지 않음)**:
  - 실행기가 스스로 시간 제한을 갖게 한다. 예를 들어 `--timeout-ms=<부르는 쪽 제한 - 여유>` 인자나 환경변수를 둔다. 제한에 닿으면 실행기가 자식 `node --test`를 끄고(윈도우는 `taskkill /T /F` 등 트리 종료), 같은 프로세스 안에서 `removeTempDirSafe`를 부른 뒤 종료 코드를 돌려준다. commit-guard·daily-loop는 이 제한을 자기 `execFile` 제한보다 짧게 넘긴다.
  - 또는 부르는 쪽이 격리 폴더 경로(예: `IHM_TEST_SANDBOX_DIR`)를 정해 넘기고, `execFile`이 `err.killed`로 끝나면 부르는 쪽이 그 폴더를 지운다.
  - 재발 시험을 둔다. 실행기를 `execFile` + 짧은 `timeout`으로 띄워 강제 종료한 뒤, `baseTmp`에 `ihm-test-run-*`이 0개인지 본다(위 재현과 같은 모양).
  - 함께 볼 것: `daily-loop.mjs:434`의 300초 제한은 이번 실측(341초)보다 짧다. commit-guard는 12/12에 같은 이유로 10분으로 올렸다.

---

## 이상 없음을 확인한 항목

- `scripts/test-temp-sandbox.mjs`: `SANDBOX_PREFIX = 'ihm-test-run-'`, `STALE_MAX_AGE_MS`(`allow-literal` 주석 있음), `makeSandboxEnv`(대소문자 무시로 `TEMP`/`TMP`/`TMPDIR` 제거 뒤 3개만 다시 넣음), `removeTempDirSafe`(없으면 `true`, `rmSync` 실패 시 재귀 `chmodSync` 0o666/0o777 뒤 다시 시도, 예외 없이 `false`), `cleanStaleSandboxDirs`(직속 폴더·접두어·`mtimeMs` 기준), `runTestsInSandbox`(시작 때 옛 폴더 청소 → `mkdtempSync` → `spawn(..., {windowsHide: true})` → `finally` 정리 → `code ?? 1`)가 설계 상세 1번과 맞다. 길 안내와 다르게 한 점(`NODE_TEST_CONTEXT` 제거, 윈도우 경로 `\`→`/`)은 `.impl.md` "고쳐 쓰기"에 이유가 적혀 있다. 중첩 실행 시험과 아래 파이프 재현에서 종료 코드가 맞게 전달됐다.
- 출력 형식: `execFile` 파이프로 불러도 `# pass N`·`# fail N` 줄이 그대로 나와 commit-guard `parseTestCounts`와 daily-loop 정규식이 읽을 수 있다(재현: `ok {"code":0,"pass":"1","fail":"0"}` / `bad {"code":1,"pass":"0","fail":"1"}`).
- `package.json` `scripts.test`: 맨 앞만 `node scripts/test-temp-sandbox.mjs`로 바뀌었고 기존 목록은 그대로이며, 끝에 `scripts/tests/test-temp-sandbox.test.mjs`가 붙었다. 첫 낱말은 `.test.mjs`로 끝나지 않아, `.test.mjs`를 걸러 읽는 commit-guard·daily-loop·workflow-map 목록에 섞이지 않는다.
- `scripts/commit-guard.mjs:459`, `scripts/daily-loop.mjs:434`: 둘 다 실행기를 거친다(정적 계약 시험이 통과함).
- 누수 시험 6개: 파일 안의 `mkdtempSync(` 24곳(loop-data-sync 10, post-publish-pipeline 7, safe-pull 3, studio-upload 2, pull-rebase-keep 1, sync-render 1)이 모두 `createdTempDirs`에 담기고 `after()`에서 `removeTempDirSafe`로 지워진다. `studio-upload`는 `makePackage`의 `root`와 `studio-upload-empty-`를 둘 다 담는다. 6개를 `node --test`로 바로 돌린 뒤에도 TEMP 전체 수(425)와 프로젝트 이름 패턴 수가 그대로였다.
- `npm test` 실행 전후 TEMP: 프로젝트 이름 패턴(`safe-pull-`·`loop-*`·`studio-upload-`·`sync-render-`·`pull-keep-`·`pinned-`·`community-`·`related-`·`comm-cand-`·`ihm-test-run-`·`sandbox-`)이 늘어난 것은 0건이다. 실행 중 새로 생긴 것은 GUID 이름 파일 2개(`3ed5fa36-….tmp` 0바이트, `e5781b6c-….tmp` 5,728바이트)뿐이었다. 시험 폴더 이름 패턴이 아니고 폴더도 아니어서 다른 프로그램 것으로 보이지만, 출처는 확인하지 못했다. 검사 시작 때부터 있던 `loop-sync-rVID1i`는 2026-12-15에 생겼으므로 이번 수정 전의 것이다.
- 강제 종료 뒤 고아 프로세스: 재현에서 4초짜리 안쪽 시험이 끝까지 돌지 않았다(`orphanTestStillRan false`). 실행기가 죽은 뒤에도 안쪽 시험이 계속 돈다는 증거는 없다.
- 길 안내 ④의 멈춤 조건: `TEMP`/`TMP` 격리 때문에 실패하는 기존 시험은 없다(`npm test` 2136개 모두 통과).
- 건드리면 안 되는 파일(`AGENTS.md`, `scripts/model-gate.mjs`, `scripts/route-slip.mjs`, `scripts/pc-sync.mjs`, `scripts/fs-safe.mjs`, `scripts/youtube-analytics-server.mjs`): `a0d278e1` 변경 목록에 없다.

---

## ③ 시험 출력 (이 대화에서 직접 실행)

명령마다 `2>&1 | tail -n N`으로 끝부분만 받았다. 파이프 때문에 종료 코드는 따로 잡지 못했고, `# fail 0` 줄로 판정했다.

### `node --test scripts/tests/test-temp-sandbox.test.mjs` (끝 25줄)
```
  ---
  duration_ms: 7.9211
  type: 'test'
  ...
# Subtest: runTestsInSandbox 통합: 통과·실패 모두 종료 코드를 정확히 전달하고 격리 폴더를 남기지 않는다
ok 4 - runTestsInSandbox 통합: 통과·실패 모두 종료 코드를 정확히 전달하고 격리 폴더를 남기지 않는다
  ---
  duration_ms: 422.1399
  type: 'test'
  ...
# Subtest: 정적 계약: package.json·commit-guard.mjs·daily-loop.mjs 모두 test-temp-sandbox.mjs를 거친다
ok 5 - 정적 계약: package.json·commit-guard.mjs·daily-loop.mjs 모두 test-temp-sandbox.mjs를 거친다
  ---
  duration_ms: 3.3522
  type: 'test'
  ...
1..5
# tests 5
# suites 0
# pass 5
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 557.7123
```

### `node --test scripts/tests/windows-hide.test.mjs scripts/tests/commit-guard.test.mjs scripts/tests/daily-loop.test.mjs` (끝 12줄)
```
  duration_ms: 191.7721
  type: 'test'
  ...
1..52
# tests 52
# suites 0
# pass 52
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 2545.0199
```

### `node --test scripts/tests/safe-pull.test.mjs scripts/tests/loop-data-sync.test.mjs scripts/tests/studio-upload.test.mjs scripts/tests/sync-render.test.mjs scripts/tests/pull-rebase-keep.test.mjs scripts/tests/post-publish-pipeline.test.mjs` (끝 10줄)
```
  ...
1..128
# tests 128
# suites 0
# pass 128
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 173149.8783
```

### `npm test` (끝 15줄)
```
# Subtest: 안전선 L04: 제목·썸네일 시간 표기가 실제 영상 길이와 ±15% 넘게 어긋나면 업로드를 차단하고 맞으면 통과한다
ok 2136 - 안전선 L04: 제목·썸네일 시간 표기가 실제 영상 길이와 ±15% 넘게 어긋나면 업로드를 차단하고 맞으면 통과한다
  ---
  duration_ms: 666.8387
  type: 'test'
  ...
1..2136
# tests 2136
# suites 0
# pass 2136
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 341275.4115
```

### `npm test` 전후 `os.tmpdir()` 수
```
전: C:\Users\yunyo\AppData\Local\Temp total 425 {"safe-pull-":0,"loop-sync-":1,"loop-host-":0,"loop-paths-":0,"loop-autostash-":0,"loop-prepull-":0,"studio-upload-":0,"sync-render-":0,"pull-keep-":0,"pinned-":0,"community-":0,"related-":0,"comm-cand-":0,"ihm-test-run-":1,"sandbox-":0}
뒤: C:\Users\yunyo\AppData\Local\Temp total 423 {"safe-pull-":0,"loop-sync-":1,"loop-host-":0,"loop-paths-":0,"loop-autostash-":0,"loop-prepull-":0,"studio-upload-":0,"sync-render-":0,"pull-keep-":0,"pinned-":0,"community-":0,"related-":0,"comm-cand-":0,"ihm-test-run-":0,"sandbox-":0} createdSinceStart ["3ed5fa36-34f9-49e4-8abe-678e445f3f9a.tmp","e5781b6c-d289-4038-af12-24e30052950e.tmp"]
```
`ihm-test-run-` 1→0은 12시간 지난 옛 폴더 자동 청소가 설계대로 동작한 결과다(지적 1의 28136 폴더).
