지적: 0건 (설계 탓 0 · 구현 탓 0)

# 검사 결과 · 2026-12-14-no-focus-steal-fix

- 대상 길 안내: `knowledge/handoff/route-slips/2026-12-14-no-focus-steal-fix.md`
- 대상 커밋: `150d7530` (이 길 안내 범위에 해당하는 파일만 검사. 같은 커밋에 함께 담긴 `scripts/research-run.mjs`·`scripts/tests/research-run.test.mjs` 및 앞 길 안내 마감 기록은 다른 길 안내 `2026-12-14-research-run-web-sandbox` 몫이라 범위 밖)
- 검사 방식: 제미나이 Gemini 4 Neon (XHigh) 새 대화 · 명령 없이 검사(바뀐 파일은 직접 읽고 ③ 시험 출력은 `2026-12-14-no-focus-steal-fix.review-input.md`에서 그대로 옮김)

---

## 결론

이상 없음. 그대로 진행.

안전선 23개 위반, 실제 오류, 데이터 끊김의 근거가 발견되지 않았습니다.

---

## 이상 없는 것으로 확인한 부분

- **②.1 크롬 종료 완료 대기 (`scripts/setup-studio-chrome.mjs:31-76`, `scripts/tests/setup-studio-chrome.test.mjs:65-182`)**:
  - `/json/version` 응답의 `res.ok` 검사(42줄) 추가, `ws.onmessage`에서는 JSON 파싱 뒤 `msg?.error`가 있을 때만 실패시키고 일반 접수 응답에서는 끝내지 않음(52-56줄), `ws.onclose` 수신 뒤에야 포트 종료 확인으로 넘어감(57줄), 시간 초과 시 `ws.close()` 후 실패(49줄).
  - 소켓 닫힘 뒤 `/json/version`이 응답하지 않을 때까지 `pollMs`(기본 200ms) 간격으로 최대 `waitMs`(기본 5000ms) 확인해 멈추면 `{closed: true}`, 계속 열려 있으면 `{closed: false, error: '포트가 아직 열려 있음'}`을 돌려줌(61-72줄). 모든 실패 경로가 `try/catch` 안에서 `{closed: false, error}`로 정리돼 수집 결과를 버리지 않음.
  - 가짜 `sleepFn` 기반 단위 시험 5건(접수 응답만 오고 소켓 미종료 / 포트 2회 응답 후 종료 확인 3회 / 포트 계속 응답 / CDP `error` / `res.ok === false`)이 모두 추가되고 통과함.
- **②.2 앞단 실패에도 띄운 크롬 닫기 (`scripts/studio-export.mjs:272-337`, `scripts/studio-first7d.mjs:175-244`, `scripts/studio-ab-tests.mjs:268-310`, 각 시험 파일)**:
  - 세 수집 함수 모두 `acquireLock()`을 먼저 잡고(`studio-first7d.mjs`는 대상 0편 조기 반환 뒤 잠금), `let chrome = null` 선언 후 `try` 안에서 `setupStudioChrome({launchIfDown: true})`와 로그인 검사를 실행함.
  - `finally`가 `page.close()` → `browser.close()` → `if (chrome?.launchedNow) await closeStudioChrome().catch(() => {})` → `release()` 순서로 동작해, 이번 실행이 띄운 크롬만 앞단 오류·로그인 필요 상태에서도 닫고 이미 떠 있던 크롬이나 일반 프로필 크롬은 건드리지 않음.
  - 임시 폴더 `work`는 `try` 안 로그인 통과 뒤 생성되고 삭제 시 `if (work)` 확인을 거쳐 기존 저장·삭제 동작을 유지함(`studio-export.mjs:276,286,332`, `studio-first7d.mjs:191,198,235`).
  - 세 시험 파일 모두 함수 본문 순서를 검증하는 소스 확인 시험이 추가되고 통과함.
- **②.3 숨김 검사 보강 (`scripts/tests/windows-hide.test.mjs:162-288, 345-412`)**:
  - `expandAliases`가 `promisify(함수|네임스페이스.함수)` 변수와 기본 인자·변수 별칭(`runner = spawnSync`, `spawnImpl = spawn`, `const run = execFileSync` 등, 오른쪽이 이름 하나뿐이고 뒤가 `,` `)` `;` `}` 줄끝일 때)을 최대 5단계 추적하고, `promisify(...)(...)` 즉시 호출 패턴도 검사함.
  - `stripComments`로 인자 안 `//`·`/* */` 주석을 지운 뒤 `/windowsHide\s*:\s*true/`를 확인해 `windowsHide: false`와 주석 속 `windowsHide: true`의 거짓 통과를 막음(문자열·템플릿·정규식 안의 `//`는 유지).
  - 단위 시험 3건(345-401줄)과 전체 검사(걸린 곳 0) 통과.
- **②.4 적발 9개 파일 11곳 수리**:
  - `scripts/safe-pull.mjs:92`, `scripts/studio-auto-ingest.mjs:17,25`, `scripts/loop-data-sync.mjs:52`, `scripts/pillar2-competitor-hub.mjs:566`, `scripts/blog/check-post.mjs:201`, `scripts/run-carve.mjs:131`, `scripts/generate-aistudio-music.mjs:110`, `scripts/generate-aistudio-video.mjs:112`에 기존 인자·옵션을 유지한 채 `windowsHide: true`만 추가됨.
  - `scripts/review-run.mjs:244,246`은 바로 위 239줄 `opts`에 실제로 `windowsHide: true`가 들어 있어 `// windows-hide: opts에 있음` 표시가 사실과 일치함.
- **②.5 초점 안 뺏는 내리기 (`scripts/setup-automation-chrome.mjs:17-30`, `scripts/tests/setup-automation-chrome.test.mjs:146-172`)**:
  - `buildMinimizedLaunchCommand`가 `--headless`를 쓰지 않고(구글 계정 보호 안전선 준수) `(New-Object -ComObject WScript.Shell).Run(..., 7, $false) | Out-Null`(7 = `SW_SHOWMINNOACTIVE`, 활성화 없이 내리기)을 우선 시도하고, `WScript.Shell`이 막힌 환경이면 `catch`에서 기존 `Start-Process ... -WindowStyle Minimized`로 돌아감. 작은따옴표(`''`)와 공백 포함 인자(`--flag="a b"`, `"a b"`) 감싸기 및 단위 시험 2건 일치 확인.
- **건드리면 안 되는 파일 준수**: `scripts/youtube-analytics-server.mjs`, `scripts/studio-upload.mjs`, `scripts/session-briefing-hook.mjs`, `scripts/daily-loop.mjs`, `package.json`, `.env`·`*-oauth-token.json` 미수정 확인.

---

## ③ 시험 출력 (`2026-12-14-no-focus-steal-fix.review-input.md` 그대로)

### `node --test scripts/tests/windows-hide.test.mjs` (종료 코드 0)
```
✔ 찾는 함수 단위 시험: windowsHide가 있으면 통과, 없으면 걸린다 (3.0973ms)
✔ 찾는 함수 단위 시험: as 별칭과 여러 줄 호출, 표시 줄을 알아본다 (0.685ms)
✔ 찾는 함수 단위 시험: re.exec( 같은 다른 함수와 선언·주석·문자열 속 괄호는 무시한다 (0.5514ms)
✔ 찾는 함수 단위 시험: 가져오지 않은 파일과 네임스페이스 호출 (0.6344ms)
✔ 찾는 함수 단위 시험: promisify 변수·바로 부르기(네임스페이스 포함)를 따라간다 (0.761ms)
✔ 찾는 함수 단위 시험: 기본 인자·변수에 그대로 넣은 이름(별칭)을 따라간다 (0.4032ms)
✔ 찾는 함수 단위 시험: windowsHide: false와 주석 속 windowsHide는 숨김으로 치지 않는다(주소 속 //나 띄어쓴 표기는 통과) (0.3424ms)
✔ scripts/ 아래 모든 child_process 호출에 windowsHide나 표시가 있다 (걸린 곳 0) (132.4681ms)
ℹ tests 8
ℹ suites 0
ℹ pass 8
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 245.4868
```

### `node --test scripts/tests/setup-studio-chrome.test.mjs` (종료 코드 0)
```
✔ 구글 로그인 화면이 하나라도 열려 있으면 스튜디오 주소가 같이 보여도 로그인 필요 (0.8702ms)
✔ 스튜디오 탭만 있으면 로그인됨, 아무것도 없으면 알 수 없음 (0.1264ms)
✔ setupStudioChrome: 이번 호출이 크롬을 띄웠으면 launchedNow:true, 내려간 창용 플래그 세 개가 들어간다 (521.1592ms)
✔ setupStudioChrome: 이미 떠 있었으면 launchedNow:false이고 띄우지 않는다 (5.1346ms)
✔ closeStudioChrome: 연결 통로 주소로 연결해 Browser.close를 보낸다 (8.4438ms)
✔ closeStudioChrome: 실패해도 던지지 않고 closed:false와 이유를 돌려준다 (28.6592ms)
✔ closeStudioChrome: 접수 응답만 오고 소켓이 안 닫히면 closed:true를 돌려주지 않는다 (60.1891ms)
✔ closeStudioChrome: 소켓이 닫힌 뒤 포트가 두 번 더 응답하다 멈추면 closed:true, 확인은 3번 (14.9488ms)
✔ closeStudioChrome: 포트가 계속 응답하면 closed:false (14.741ms)
✔ closeStudioChrome: CDP 응답에 error가 있으면 closed:false (30.6541ms)
✔ closeStudioChrome: 연결 정보 응답이 ok가 아니면 closed:false (0.4081ms)
ℹ tests 11
ℹ suites 0
ℹ pass 11
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 792.3743
```

### `node --test scripts/tests/studio-export.test.mjs scripts/tests/studio-first7d.test.mjs scripts/tests/studio-ab-tests.test.mjs` (종료 코드 0)
```
✔ 보고서 팝업 파싱: 노출 부족 / 실행 중 / 승자 / 비슷한 실적을 실측 문구 기준으로 구분한다 (2.9048ms)
✔ applyEditScan + selectEditScanTargets: 보고서 미확인 완료 영상은 1회 재스캔 후 outcome·report를 저장한다 (0.4336ms)
✔ collectAbTests: 잠금을 먼저 잡고, 크롬 준비·로그인 검사는 try 안, finally에서 띄운 크롬을 닫는다(소스 글 확인, 12/14 no-focus-steal-fix) (0.7724ms)
✔ 표 데이터.csv: 합계 줄과 영상 줄을 나누고, 제목 안의 쉼표를 지킨다 (3.4135ms)
✔ 쇼츠 줄: 빈 신규·재방문은 0이 아니라 null, 계속 시청함은 값이 있다 (0.4976ms)
✔ 롱폼 줄: 계속 시청함은 비어 있어 null, 평균 시청 지속 시간 h:mm:ss는 초로 바뀐다 (0.443ms)
✔ "—" 표시도 null로 읽는다 (0.5086ms)
✔ 칸 이름이 바뀌면 조용히 넘어가지 않고 실패한다 (0.8321ms)
✔ 주소에 채널, 기간, 측정항목 10개가 들어간다 (0.5732ms)
✔ 내려받은 파일 이름에서 기간을 읽는다 (0.3394ms)
✔ 숫자로 못 읽는 값은 조용히 null이 되지 않고 던진다(% 기호가 붙기 시작하는 경우) (0.4332ms)
✔ 영상 ID가 아닌 줄이 영상으로 저장되지 않는다 (0.3981ms)
✔ 전체 기간 합계의 신규·재방문 0은 영상 줄이 모두 비어 있으면 null로 둔다(스튜디오가 계산하지 않은 값) (0.5588ms)
✔ zip 이름의 종료일은 마지막 날의 다음 날이므로 마지막 날을 따로 계산한다 (0.1703ms)
✔ 기간 이름과 받은 구간 길이가 다르면 던진다 (0.3348ms)
✔ 스튜디오 파일 이름 모양만 받는다(경로 조각 거부) (0.2412ms)
✔ 고정 키로 덮어써서 날마다 키가 늘지 않고, 노출수가 없는 영상은 건너뛴다 (0.3413ms)
✔ 같은 날 끝나는 구간이 여럿이어도 어떤 곳에서나 가장 긴 구간(90일)이 이긴다 (14.46ms)
✔ acquireLock: 죽은 PID 잠금과 오래된 빈 잠금은 30분을 기다리지 않고 즉시 회수하고, 살아 있는 PID는 막는다(12/09 묶음 C) (16.5954ms)
✔ collectStudioMetrics: 잠금을 먼저 잡고, 크롬 준비·로그인 검사는 try 안, finally에서 띄운 크롬을 닫는다(소스 글 확인, 12/14 no-focus-steal-fix) (2.4019ms)
✔ 날짜 표: 합계 줄과 날짜 줄을 나누고, 빈 조회는 null로 둔다 (2.7734ms)
✔ 날짜 표 칸이 바뀌면 조용히 넘어가지 않는다 (0.6188ms)
✔ 첫 7일: 클릭 수를 정수로 되살려 더하고 7일 클릭률을 클릭 합 나누기 노출 합으로 낸다 (0.6016ms)
✔ 반올림 허용 범위를 벗어나는 날이 있으면 approx로 표시한다 (0.1878ms)
✔ 표에 없는 날은 missingDays에 적고, 날짜 표 조회수 합이 API와 같을 때만 노출 0인 날로 보고 쓴다 (0.8508ms)
✔ 저장된 기록을 다시 계산한다: 옛 규칙(빠진 날이 있으면 제외)으로 저장된 기록이 새 규칙으로 쓸 수 있게 바뀐다 (1.4153ms)
✔ 노출이 있는데 클릭률이 비면 계산 못 한 날로 센다(0으로 두지 않는다) (0.1908ms)
✔ 시간대 확인: 조회수 합이 API와 같은 창을 데이터로 고른다 (0.3858ms)
✔ 기록: 창 앞뒤 하루씩 원본을 남기고 쓸 수 있음 여부를 적는다 (0.4785ms)
✔ 수집 대상: 공개, API 첫 7일 있음, 아직 값 없음, 3번 실패한 영상은 제외, 새 영상부터 (0.4645ms)
✔ 주소는 hub_overview 형식이고 파일 이름은 "날짜 ..." 형식도 받는다 (0.4678ms)
✔ collectStudioFirst7d: 잠금을 먼저 잡고, 크롬 준비·로그인 검사는 try 안, finally에서 띄운 크롬을 닫는다(소스 글 확인, 12/14 no-focus-steal-fix) (0.5156ms)
ℹ tests 39
ℹ suites 0
ℹ pass 39
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 952.0607
```

### `npm test` (종료 코드 0)
```
ℹ tests 2002
ℹ pass 2002
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
```

---

## 확인하지 못한 것

- 명령 도구가 막힌 검사 대화라 실제 크롬 띄우기·닫기·초점 유지는 직접 실행하지 못했습니다(메인이 임시 프로필 크롬으로 2회 초점 유지·내려감·약 40ms 닫기·남은 프로세스 0을 실측한 기록은 `knowledge/handoff/2026-12-14.md:114`에서 확인했고, 다음 날 첫 브리핑 실전 확인은 열린 메모 `test-20261214-14`로 남아 있습니다).

## 메인 판정 (클로드 Opus, 12/14 23:15)
- 지적 0건 확인. 메인이 커밋 전에 바뀐 코드(크롬 닫기·수집 3개 순서·숨김 검사)를 직접 읽었고, 임시 프로필 실제 크롬으로 2회 확인함(초점 유지·창 내려감·닫힌 직후 포트 꺼짐·남은 프로세스 0). 남은 실전 확인은 `test-20261214-14`(12/15 첫 브리핑).
