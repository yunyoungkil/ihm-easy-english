# 검사 재료 · 2026-12-14-no-focus-steal-fix (띄우는 프로그램이 12/14 22:45에 만듦 · 이 파일은 고치지 않는다)

## 이 길 안내로 남긴 커밋

### 150d7530 2026-12-14 22:40:53 +0900 fix: 창 가림 수리 검사 지적 3건 + 초점 안 뺏는 내리기(실측) + 웹 조사 결과 판정 수리
```
 .../route-slips/2026-12-14-no-focus-steal-fix.md   |  77 ++++++++++
 .../2026-12-14-no-focus-steal-fix.stamps.json      |  29 ++++
 .../2026-12-14-no-focus-steal.review-input.md      | 117 +++++++++++++++
 .../2026-12-14-no-focus-steal.review.md            | 141 ++++++++++++++++++
 .../2026-12-14-no-focus-steal.stamps.json          |  18 ++-
 ...-12-14-research-run-web-sandbox.review-input.md | 102 +++++++++++++
 .../2026-12-14-research-run-web-sandbox.review.md  |  71 +++++++++
 ...2026-12-14-research-run-web-sandbox.stamps.json |  18 ++-
 scripts/blog/check-post.mjs                        |   2 +-
 scripts/generate-aistudio-music.mjs                |   2 +-
 scripts/generate-aistudio-video.mjs                |   2 +-
 scripts/loop-data-sync.mjs                         |   2 +-
 scripts/pillar2-competitor-hub.mjs                 |   1 +
 scripts/research-run.mjs                           |   2 +-
 scripts/review-run.mjs                             |   4 +-
 scripts/run-carve.mjs                              |   2 +-
 scripts/safe-pull.mjs                              |   2 +-
 scripts/setup-automation-chrome.mjs                |   5 +-
 scripts/setup-studio-chrome.mjs                    |  36 ++++-
 scripts/studio-ab-tests.mjs                        |  12 +-
 scripts/studio-auto-ingest.mjs                     |   4 +-
 scripts/studio-export.mjs                          |  17 ++-
 scripts/studio-first7d.mjs                         |  17 ++-
 scripts/tests/research-run.test.mjs                |  35 +++++
 scripts/tests/setup-automation-chrome.test.mjs     |   9 +-
 scripts/tests/setup-studio-chrome.test.mjs         |  80 +++++++++-
 scripts/tests/studio-ab-tests.test.mjs             |  19 +++
 scripts/tests/studio-export.test.mjs               |  19 +++
 scripts/tests/studio-first7d.test.mjs              |  19 +++
 scripts/tests/windows-hide.test.mjs                | 164 ++++++++++++++++++++-
 30 files changed, 980 insertions(+), 48 deletions(-)
```

## ③ 시험 출력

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
