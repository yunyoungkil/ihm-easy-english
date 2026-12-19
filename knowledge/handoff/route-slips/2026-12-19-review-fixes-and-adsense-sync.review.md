지적: 1건 (설계 탓 1 · 구현 탓 0)

# 검사 결과 · 2026-12-19-review-fixes-and-adsense-sync

- 대상 길 안내: `knowledge/handoff/route-slips/2026-12-19-review-fixes-and-adsense-sync.md`
- 검사 대상: 아직 커밋하지 않은 작업 폴더 변경(`git status`의 `M` 표시). 바꿀 파일 21개 모두 바뀌어 있고, 구현 기록은 `.impl.md`에 있다. 같은 폴더의 `data/`·`knowledge/workflow-map/`·`knowledge/work-memos.json`·`output/blog/pages/*-privacy.md` 변경은 루프·메인 기록이거나 12/12 클래리티 개인정보 안내 같은 다른 작업이다. 구현 기록에 없어 이번 구현 몫으로 보지 않았다.
- 검사자: 클로드 Opus 5.5 · 엑스트라 높음 · 설계·구현에 안 낀 새 대화 (도장 출력: `도장 확인: 검사 · 클로드 opus · 엑스트라 높음`)
- 검사 PC: DESKTOP-GPI3LM1 · Node v22.20.0 · `os.tmpdir()` = `C:\Users\yunyo\AppData\Local\Temp`
- 방식: 길 안내 전체, `.impl.md`, 바꾼 코드·문서 diff를 읽었다. ③ 명령 4개를 직접 돌렸다. `node -e`로 다음 다섯 가지를 확인했다.
  1. 실행기 두 시간 초과 경로를 개인 임시 폴더(`review-tree-kill-*`)에서 재현했다. 끝에 지웠고 `probeCleaned true`를 확인했다.
  2. `--full` 출력을 메모리에서 만들어 절 제목을 셌다. 파일은 쓰지 않았고, 실행 뒤 `git status --short`가 처음과 같았다.
  3. 실제 쇼츠 컷 파일 5개(EP40~44)에서 `RAW` 길이와 `buildCuts()` 길이를 비교했다. import만 했다.
  4. 허브 분석본 칸 이름이 실제로 있는지 셌다.
  5. `classifyShell`의 처리 시간을 쟀다.

---

## 지적 사항

### 1. [설계 탓] 옛 절 번호 정리(`bug-20261219-5`)가 `--full`에 없는 절을 새로 가리키고, 옛 번호 몇 곳은 그대로 남았다

- **분류**: 설계 탓. 길 안내 설계 상세 5번은 "옛 21개 구역(… 기준선 9 · … 다채널 말 덩어리 18 · 사례집 20 등)은 필요 시 `node scripts/next-episode-input.mjs --full`로 띄워 본다"를 전제로 삼았다. 그 위에 문서마다 고칠 번호(`--full` 2·3절, 4절, 9절, 18절, 20절)를 하나하나 정했다. 구현은 그 지시를 글자 그대로 옮겼다. 그런데 이 전제가 실제 코드와 다르다. 아래 ㄴ의 두 곳은 설계의 고칠 목록에 아예 없었다.
- **근거**:
  1. **`--full`이 실제로 띄우는 것은 옛 21구역 판이 아니라 12/03 슬림 판이다.**
     - `scripts/next-episode-input.mjs:2499-2500`: `--full`이면 `renderSlimNextEpisodeInput(buildFromProject(projectDir))`를 출력한다.
     - 21구역을 모두 그리는 `renderNextEpisodeInput`(`:454`)은 스크립트 어디에서도 부르지 않는다(`grep` 결과 정의 1줄뿐).
     - 이 PC의 실제 데이터로 메모리에서 만든 `--full` 출력은 472줄이다. 들어 있는 `##` 절은 `0`·`1`·`10`·`11`·`12`·`13`·`14-A`·`14-B`·`21`·`17`·`19`·`5`뿐이다. 확인 출력은 다음과 같다.
       ```
       has 말 덩어리: false has ## 18.: false has ## 20.: false has ## 9.: false has ## 2.: false has ## 4.: false
       ```
     - 12/17 검사(`2026-12-17-brand-v1-diet-bundle2.review.md:45`)도 "옛 판(`renderSlimNextEpisodeInput`) … 472줄 · 절 12개"라고 적어 두었다.
     - 설계가 믿은 문구는 생성기 꼬리말(`scripts/next-episode-input.mjs:2471`)로 보인다. 이 꼬리말은 "옛 전체 판(… 21개 구역)은 … `--full`로 띄운다"라고 적는데, 실제와 다르다. 이 파일은 이번에 건드리면 안 되는 파일이다.
  2. **이번에 새로 적은 `--full` 번호 중 출력에 없는 것**
     - `knowledge/playbooks/comparison-sheet-playbook.md:83` (Y3 D항, 대본 쓰기 직전에 읽을 것): "필요 시 `--full` 18절에 누적된 다채널 실제 사람 말 덩어리 `exemplars`". `--full`에는 18절도 "말 덩어리" 글자도 없다.
       - `buildFromProject`가 `speechPatterns: null`로 고정한다(`:1892`).
       - 원천 파일 `data/youtube/speech-patterns.json`도 이 PC에 없다(`ls` 결과 없음).
       - 따라서 지시대로 하면 읽을 재료가 어디에도 없다.
     - `knowledge/data-consumption-map.md:47` (`packaging-cases.json`): "`--full` 20절에서 미사용 사례를 본다". `--full`에는 20절이 없다. 사례집은 14-B절 아래 `### 2단계 클릭 보강 · 이웃 썸네일 사례집 핵심 대조`(`renderPackagingCasesSlim`, `:1621`)로만 나온다.
     - `knowledge/data-consumption-map.md:41`·`:42`·`:43`: `analytics-latest.json`은 "`--full` 2·3절", `video-reach-manual.json`은 "`--full` 2절", `comments.json`은 "`--full` 4절"로 적었다. `--full`에는 `## 2.`~`## 4.`이 없다. 이 값들은 `## 1.` 안(상·하위 비교·유입 경로·검색어·`### 우리 채널 시청자 댓글`)에 있다.
     - `knowledge/data-consumption-map.md:28`과 `01-topic-and-data.md:185`(두 사본)의 "`--full` 9절"·"`--full` 9·10절": 기준선 내용은 있다. 다만 `renderBaselines(...).slice(1)`(`:1948`)가 `## 9.` 제목을 떼고 `## 1.` 안에 넣는다. 그래서 "9절"이라는 제목은 찾을 수 없다. 10절은 있다.
  3. **옛 번호가 그대로 남은 곳 (설계의 고칠 목록에 없었음)**
     - `knowledge/playbooks/comparison-sheet-playbook.md:74` (Y3 A항, 비교 시트 맨 첫 단계): "`data/youtube/next-episode-input.md` 14~17절(스튜디오 소형 폭발 90편 · 키워드 포화도 · 시청자 날것 어휘 · 이전 폐기 피치)을 먼저 읽는다". 기본 입력지에는 1~5절뿐이다. 15절(포화도)·16절(날것 어휘)은 `--full`에도 없다. 같은 파일의 83줄은 이번에 고쳤지만 74줄은 손대지 않았다.
     - `knowledge/data-consumption-map.md:90` "다음 기획 입력 16절로 자동 공급", `:91` "리뷰 교훈이 다음 기획 입력 6절로". 지금 리뷰 교훈은 기본 입력지 5절이다. 16절은 어느 판에도 없다.
- **영향**: 코드·시험에는 영향이 없다. 절 번호를 읽는 코드가 없고, ③ 시험과 `npm test`는 모두 통과했다. 그러나 이 수리의 목적은 문서가 가리키는 절을 실제 코드와 맞추는 것이었다(①·12/17 검사 지적 2). 그런데 Y3 단계 지침 두 줄(A항 첫 단계, D항 대본 직전)과 데이터 소비 지도 여섯 줄이 여전히 없는 절을 가리킨다. 특히 D항의 `exemplars`는 원천 데이터 자체가 없어 끊긴 연결이다. 지시를 따르는 AI는 없는 절을 찾게 된다.
- **고칠 방향(제안, 이 검사는 고치지 않음)**:
  - `--full`이 실제로 내는 절(0·1·10~14-B·17·19·21)만 `--full N절`로 적는다.
  - 2·3·4·9절 재료는 "`--full` 1절(성적·기준선·검색 유입)"로 적고, 20절은 "`--full` 14-B절 아래 사례집 대조"로 적는다.
  - 18절 `exemplars`는 지금 원천이 없다는 사실을 적거나 지시를 뺀다.
  - 플레이북 74줄, 소비 지도 90·91줄도 같은 묶음에서 1~5절 기준으로 고친다.
  - 생성기 꼬리말(`:2471`)의 "21개 구역" 문구는 다음에 `next-episode-input.mjs`를 여는 묶음에서 실제와 맞춘다.

---

## 참고 (지적으로 세지 않음)

- **`classifyShell` 새 정규식의 지수 되짚기** (`scripts/ai-usage.mjs:79`):
  - 원인: `(?:--?[\w-]+(?:=[^\s]+)?\s+)*`에서 `--a` 같은 낱말 하나를 `-`+`-a`로도, `--`+`a`로도 나눌 수 있다. 맞지 않는 명령에서는 낱말마다 경우가 두 배가 된다.
  - 측정: `npm run` 뒤에 `--a`를 n개 붙이고 끝에 `x`를 단 명령으로 쟀다.
    ```
    n 16 ms 1.7 / n 18 ms 6.5 / n 20 ms 19.6 / n 22 ms 83.5
    ```
    2개 늘 때마다 약 4배다. 30개면 수십 초 단위로 늘어날 것으로 계산된다.
  - 지적으로 세지 않은 이유: `npm run` 바로 뒤에 `--옵션`이 20개 넘게 이어지는 명령은 실제 기록에서 생기기 어렵다. 메인이 같은 코드로 12/10~12/16 기간을 이미 다시 저장했고(`createdAt 2026-12-19T05:08:45Z`), 멈춤 없이 끝났다.
  - 고칠 방향: 다음에 손볼 때 `-{1,2}(?!-)[\w][\w-]*`처럼 나누는 방법을 하나로 줄이면 막힌다.
- **재발 시험 ①의 마커 확인 시점** (`scripts/tests/test-temp-sandbox.test.mjs`):
  - 문제: 마커는 4초 뒤에 쓰인다. 그런데 시험은 실행기가 끝난 직후(약 2.1초) 바로 확인한다. 그래서 이 시험만으로는 자식 트리가 정말 죽었는지 가리지 못한다.
  - 실제 동작은 맞다. 이 대화의 재현에서 자체 시간 초과(`--timeout-ms=1200`)와 바깥 강제 종료(`execFile` `timeout: 1200` + `IHM_TEST_SANDBOX_DIR`) 모두 6초 뒤까지 마커가 생기지 않았다. 남은 폴더도 0개였다.
    ```
    selfTimeout code 124 ms 2119 | outerKill killed true ms 1240 existedAfterRm false
    after6s marker1(selfTimeout orphan) false marker2(outerKill orphan) false baseTmp entries []
    probeCleaned true
    ```
- **이 대화에서 돌리지 않은 ③ 항목**:
  - `npm run wiki:lint`, `videos/brand-v1-eu-cities-test/scripts/build_composition.mjs` 재조립·`checkBrandV1Spec`, `npm run pc-sync`(드라이브로 토큰을 보냄)는 "(메인 실행)"으로 적혀 있다. 이 검사에 허락된 명령에도 없어서 돌리지 않았다.
  - `ai-usage --save` 재저장은 작업 폴더의 `data/ai-usage/2026-12-10_2026-12-16.DESKTOP-GPI3LM1.json`에서 결과를 확인했다(`record` 171→196, `recordShare` 0.0856, `createdAt 2026-12-19T05:08:45Z` = 구현 도장 뒤).
- 구현 일꾼은 `.impl.md`에 "③ 시험을 직접 돌리지 못했다"고 적었다. 아래 ③ 출력은 모두 이 검사 대화에서 처음 돌린 것이다.

---

## 이상 없음을 확인한 항목

- **애드센스 토큰 공유 (`bug-20261219-3`)**
  - `scripts/pc-sync.mjs:546` `SECRET_FILES`에 `.adsense-oauth-token.json`이 더해졌다. 실제 수집기가 쓰는 이름(`scripts/blog/adsense-reports.mjs:16` `ADSENSE_TOKEN_FILE`)과 같다.
  - `.gitignore:10`에 이미 있어 깃에는 실리지 않는다.
  - 새 시험은 올리기·새 판 받기 전 백업·깨진 JSON 거부·`SECRET_VALUE` 비노출(로그와 반환값 모두)을 확인하고 통과했다.
  - 다른 토큰 두 개와 같은 경로라서 안전선 "구글·애드센스 계정 보호"를 새로 어기는 점은 찾지 못했다.
- **실행기 시간 제한·호출측 정리 (`bug-20261219-4`)**
  - `scripts/test-temp-sandbox.mjs`의 상수 두 개에 `allow-literal`이 붙어 있다.
  - `createSandboxDir`, `parseSandboxCliArgs`(`--` 뒤는 건드리지 않음), `resolvePresetSandboxDir`가 설계와 맞다. `resolvePresetSandboxDir`는 `basename`이 `ihm-test-run-`으로 시작할 때만 받는다. 시험에서 접두어 없는 폴더의 `keep.txt`가 남았다.
  - `buildSandboxChildEnv`는 `IHM_TEST_SANDBOX_DIR`·`IHM_TEST_SANDBOX_TIMEOUT_MS`를 대소문자 무시로 뺀다. 그래서 `npm test` 안의 중첩 실행이 바깥 격리 폴더를 지우지 않는다.
  - `killProcessTree`의 `spawnSync('taskkill', …, {windowsHide: true})`는 `windows-hide` 시험을 통과했다.
  - `close`에서 `timedOut`을 먼저 보고 124를 돌려준다.
  - 호출측 두 곳도 설계와 맞다. `scripts/commit-guard.mjs:460-467`과 `scripts/daily-loop.mjs:436-443`은 격리 폴더 생성 → `--timeout-ms=<제한-15초>` + `IHM_TEST_SANDBOX_DIR` → `finally`에서 `removeTempDirSafe` 순서다. commit-guard는 `testChildEnv`가 덧붙인 환경을 그대로 넘긴다(`:421-427`).
  - `DAILY_LOOP_UNIT_TEST_TIMEOUT_MS = 10 * 60 * 1000`이다. 이번 `npm test`는 352.8초로 옛 300초는 넘고 새 600초 안이다. 루프의 `step`에는 따로 시간 제한이 없어 10분과 충돌하지 않는다.
- **임시 폴더 누수**: `npm test` 전후 `os.tmpdir()` 항목 수가 464 → 464였다. `ihm-test-run-`·`sandbox-`·`review-`는 모두 0 → 0이었다.
- **`classifyShell` 옵션 허용 (`bug-20261219-7`)**: 설계 6가지 경우(`-s memo`, `--silent workflow-map`, `--silent split`, `npm -s run route`, `--loglevel=silent note`, `-s memo-x`→`other`)가 시험으로 묶였고 통과했다. 재저장 값 `memo 104 + workflow-map 22 + route 48 + note 4 + split 18 = 196`이 `record` 196과 맞다.
- **`package.json`**: `scripts.test` 끝에만 `scripts/tests/gemini-context.test.mjs`가 붙었다. `npm test` 결과가 2,136개(12/18)에서 2,145개로 늘었다.
- **`buildCuts()` 누락 감지 (`bug-20261219-6`)**
  - `checkCutsFileVariety`는 `RAW`와 `buildCuts()` 길이가 같을 때만 칸별로 비교하고, 비차단 경고 두 종을 앞에 붙인다. `filled`(`:688`)와 `formatCutIndexPreview`(`:1226`)는 이미 있는 함수다. `check-sameness --cuts`는 `res.warnings`를 그대로 찍어 연결이 이어진다.
  - 실제 컷 파일 길이는 다음과 같다. 다섯 편 모두 같아서 감지가 실제 모양에서 작동한다. 지금 `RAW`에 `verb`가 없어 기존 편에 새 경고는 없다.
    ```
    ep40 RAW 14 buildCuts 14 · ep41 14/14 · ep42 5/5 · ep43 6/6 · ep44 6/6
    ```
  - `videos/` 아래 컷 파일은 바뀌지 않았다.
  - 지침 두 곳(`04-visual-and-assets.md` 38줄 두 사본, `comparison-sheet-playbook.md` 86·125줄)에 안내가 들어갔다.
- **스킬 두 사본**
  - `ai-parity` 시험이 통과했다. `SKILL.md`는 두 사본 모두 125줄로 260줄 이하다.
  - `03-script-and-narration.md` 162줄이 새로 가리키는 허브 분석본 칸도 실제로 있다. 207편 중 `first3sHook` 207 · `curiosityOpenClose` 207 · `openLoops` 166이다.
  - 기본 입력지 1~5절 내용은 `renderDietNextEpisodeInput`와 맞다. 1절에는 판정·상하위·시청자 4주·계속 시청함·댓글이 있고, 2절에는 3요소와 수요 근거 키워드·고민·질문이 있다. 그래서 1~5절로 바꾼 줄들은 맞다. 문제는 위 지적 1의 `--full` 번호 쪽뿐이다.
- **데이터 소비 지도 다이어트 반영**
  - `packaging-cases.json`·`packaging-case-sources.json`의 "기본 꺼짐 · `IHM_PACKAGING_CASES=1`" 설명이 들어갔다.
  - "`case:<id>` 필수" 문장이 빠졌다.
  - `data-consumption-map` 시험이 통과했다.
- **건드리면 안 되는 파일**: `AGENTS.md`, `scripts/model-gate.mjs`, `scripts/route-slip.mjs`, `scripts/fs-safe.mjs`, `scripts/youtube-analytics-server.mjs`, `scripts/next-episode-input.mjs`는 `git status`에 없다. `videos/brand-v1-eu-cities-test/`는 12/18부터 추적되지 않던 폴더다.
- **길 안내와 다르게 한 점**: 재발 시험 ②를 2.5초 시험으로 바꾸고 끝에 1.6초를 기다리게 했다. `.impl.md`에 이유가 적혀 있고, 시험이 통과하며 위 재현 결과와도 맞는다.

---

## ③ 시험 출력 (이 대화에서 직접 실행)

명령마다 `2>&1 | tail -n N`으로 끝부분만 받았다. 백그라운드 실행 기록의 종료 코드는 모두 `0`이었다.

### `node --test scripts/tests/pc-sync.test.mjs scripts/tests/test-temp-sandbox.test.mjs scripts/tests/ai-usage.test.mjs scripts/tests/gemini-context.test.mjs` (끝부분)
```
# Subtest: 재발 시험 ①(자체 타임아웃): 제한 시간 초과 시 자식 트리를 종료하고 격리 폴더를 즉시 삭제한 뒤 코드 124를 반환한다(bug-20261219-4)
ok 45 - 재발 시험 ①(자체 타임아웃): 제한 시간 초과 시 자식 트리를 종료하고 격리 폴더를 즉시 삭제한 뒤 코드 124를 반환한다(bug-20261219-4)
  ---
  duration_ms: 2157.7396
  type: 'test'
  ...
# Subtest: 재발 시험 ②(바깥 execFile 강제 종료 + IHM_TEST_SANDBOX_DIR 호출측 정리): 강제 종료 뒤에도 격리 폴더를 남기지 않는다(bug-20261219-4)
ok 46 - 재발 시험 ②(바깥 execFile 강제 종료 + IHM_TEST_SANDBOX_DIR 호출측 정리): 강제 종료 뒤에도 격리 폴더를 남기지 않는다(bug-20261219-4)
  ---
  duration_ms: 2871.4645
  type: 'test'
  ...
1..46
# tests 46
# suites 0
# pass 46
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 6406.6435
```

### `node --test scripts/tests/transform-sheet.test.mjs scripts/tests/check-sameness.test.mjs scripts/tests/data-consumption-map.test.mjs scripts/tests/playbook-guard.test.mjs scripts/tests/planning-firewall.test.mjs scripts/tests/ai-parity.test.mjs` (끝부분)
```
# Subtest: 컷 계획 원리 동사·연속 반복 검사: EP37 실측 5구간 일치, 옛 시트 무경고, 12/17+ 비차단 경고 및 cuts.mjs 지원
ok 91 - 컷 계획 원리 동사·연속 반복 검사: EP37 실측 5구간 일치, 옛 시트 무경고, 12/17+ 비차단 경고 및 cuts.mjs 지원
  ---
  duration_ms: 51.0618
  type: 'test'
  ...
# Subtest: 가 방식 그림 콘티(묶음 3-2): 기존 15편 무변경, 12/18+ 필수 차단, 칸 수·설명 단일 원본 일치, 비차단 경고 및 승인 화면 배치
ok 92 - 가 방식 그림 콘티(묶음 3-2): 기존 15편 무변경, 12/18+ 필수 차단, 칸 수·설명 단일 원본 일치, 비차단 경고 및 승인 화면 배치
  ---
  duration_ms: 49.3357
  type: 'test'
  ...
1..92
# tests 92
# suites 0
# pass 92
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 3567.2645
```

### `node --test scripts/tests/windows-hide.test.mjs scripts/tests/commit-guard.test.mjs scripts/tests/daily-loop.test.mjs` (끝 15줄)
```
# Subtest: scripts/ 아래 모든 child_process 호출에 windowsHide나 표시가 있다 (걸린 곳 0)
ok 52 - scripts/ 아래 모든 child_process 호출에 windowsHide나 표시가 있다 (걸린 곳 0)
  ---
  duration_ms: 143.8833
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
# duration_ms 2779.384
```

### `npm test` (끝 15줄)
```
# Subtest: 안전선 L04: 제목·썸네일 시간 표기가 실제 영상 길이와 ±15% 넘게 어긋나면 업로드를 차단하고 맞으면 통과한다
ok 2145 - 안전선 L04: 제목·썸네일 시간 표기가 실제 영상 길이와 ±15% 넘게 어긋나면 업로드를 차단하고 맞으면 통과한다
  ---
  duration_ms: 696.9598
  type: 'test'
  ...
1..2145
# tests 2145
# suites 0
# pass 2145
# fail 0
# cancelled 0
# skipped 0
# todo 0
# duration_ms 352834.1932
```

### `npm test` 전후 `os.tmpdir()`
```
전: C:\Users\yunyo\AppData\Local\Temp total 464 ihm-test-run- 0 []
뒤: C:\Users\yunyo\AppData\Local\Temp total 464 ihm-test-run- 0 review- 0 sandbox- 0
```
