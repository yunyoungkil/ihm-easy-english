# 검사 결과 · 묶음 3 Clarity 매일 받기 · 글 구간 지도 · 해석 기준

- 길 안내: `knowledge/handoff/route-slips/2026-12-13-rev-3-clarity-daily.md` (구현 커밋 673e2961)
- 검사: 클로드 Opus 5.5 · 엑스트라 높음, 설계·구현에 안 낀 새 대화(세션 8889a58c), 2026-12-14
- 결론: **문제 1건(설계 탓 1 · 구현 탓 0).** ③ 통과 기준 1~7은 모두 통과했다. 하지만 받는 기간을 고르는 규칙 때문에 12/16 새벽 루프부터 같은 하루치 방문이 두 번 셈해질 수 있다(아래 문제 1).

## ③ 명령과 출력 줄 (그대로)

**1~5. 단위 시험** — `node --test scripts/tests/blog-clarity.test.mjs`
```
✔ normalizeUrl: 쿼리·조각·끝 /를 지우고 이어 읽기·전면 광고 조각의 뜻을 남긴다
✔ classifyEntry: 들어온 곳을 가르고 관리 화면은 따로 둔다
✔ pickNumOfDays: 처음 1, 20시간 1, 40시간 2, 5일 뒤 3(빈 날 2)
✔ parseInsights: 길 안내 ⑦ 응답을 Url+Device+Source 열쇠로 한 줄에 합치고 숫자·글자 숫자를 바꾼다
✔ collectClarity ①: 열쇠 없는 블로그는 호출 0·건너뜀(실패 아님)
✔ collectClarity ②·⑥·⑦: 같은 UTC 날 두 번째는 호출 0(force면 1), 보낸 머리·주소와 토큰 비노출, 받은 줄이 맞다
✔ collectClarity: 다음 날은 겹치지 않게 기간을 고르고, 3일 넘게 비면 3과 빈 날을 적는다
✔ collectClarity ③: 그날 4번 찬 블로그는 호출 0
✔ collectClarity ④·⑤: 429면 그 블로그만 그날 멈추고 다음 블로그는 계속, 401은 이유에 토큰
✔ collectClarity ⑧: 지표 줄이 1,000이면 truncated: true
✔ summarizeClarity ④: 세션 수 가중 평균, 99회는 보류, 관리 화면은 셈에서 빠지고 따로 보인다
✔ summarizeClarity: 봇 세션은 방문에서 빠지고, 값이 빈 줄은 평균에서 빠진다(0으로 치지 않는다)
✔ summarizeClarity ②~④: 100회 이상이면 로딩·만족한 이탈·유난히 일찍 떠남이 각각 한 번씩 걸린다
✔ summarizeClarity: 들어온 곳·전면 광고·이어 읽기 표시를 따로 집계하고 지도가 없으면 reach는 null
✔ classifySectionElements: 종류·이름·위치(%)와 순서가 맞다(첫 그림만 대표 그림, 광고는 자리 글자)
✔ describeReach: 깊이 47%는 house 소제목 구간까지, 다음은 영상 47.3%
✔ measureStaleMaps: 공개 글 중 지도가 없거나 7일 지난 것만 다시 재고, 한 글이 실패해도 다음 글을 계속한다
✔ runClarityDaily: 받기·지도·요약을 차례로 하고 요약 파일을 쓴다(가짜 호출, 열쇠 값 비노출)
✔ 새벽 루프: englishSearchConsole 바로 다음에 blogClarity 단계가 있고, 담당 PC가 아니면 건너뛴다
ℹ tests 19
ℹ pass 19
ℹ fail 0
```

**6. 실제 화면 재기** — `node scripts/blog/clarity-daily.mjs measure --blog=english --topic=ep27-s-ending`
```
잰 글 1편 · 최근에 잰 글 0편 · 실패 0편
english:ep27-s-ending mobile: 높이 6234px · 열린 주소 https://english.d40m.com/2026/12/ep27-s-ending.html?m=1 (?m=1 열림)
  body-start@5 | hero@5 | h2[영어 S 끝소리 발음, 목에 손을 대면 3초…]@13.4 | table@19.5 | ad[b]@27.1 | h2[왜 buses와 watches는 한 박자가 …]@27.9 | h2[자주 놓치는 house 복수형과 짧은 필수 …]@39.5 | video@47.3 | study@53.2 | next-end@78.9 | sources@82.7 | body-end@84.8 | comments@85.5
english:ep27-s-ending pc: 높이 5430px · 열린 주소 https://english.d40m.com/2026/12/ep27-s-ending.html
  body-start@5.8 | hero@5.8 | h2[영어 S 끝소리 발음, 목에 손을 대면 3초…]@17.1 | table@22.2 | ad[b]@29.5 | h2[왜 buses와 watches는 한 박자가 …]@30.4 | h2[자주 놓치는 house 복수형과 짧은 필수 …]@40.2 | video@46.7 | study@56.2 | next-end@76.7 | sources@81.2 | body-end@83.3 | comments@84.2
```
가전 1편 — `node scripts/blog/clarity-daily.mjs measure --blog=tech --topic=power-bank-in-flight-rules-wh-check`
```
잰 글 1편 · 최근에 잰 글 0편 · 실패 0편
tech:power-bank-in-flight-rules-wh-check mobile: 높이 6363px · 열린 주소 https://tech.d40m.com/2026/12/power-bank-in-flight-rules-wh-check.html?m=1 (?m=1 열림)
  body-start@4.4 | hero@5.6 | h2[4월 20일부터 바뀐 기준]@12.7 | table@17.3 | product@24.6 | h2[비행기 안에서 못 하는 것]@32.5 | ad[b]@39 | h2[내 보조배터리가 몇 Wh인지 보는 법]@39.6 | table@43.9 | h2[단자 절연은 테이프 한 조각이면 됩니다]@49.9 | h2[자주 묻는 질문]@54.9 | ad[c]@60.5 | h2[공항 가기 전 체크리스트]@61.1 | next-end@71 | sources@75.2 | body-end@80.6 | comments@81.3
tech:power-bank-in-flight-rules-wh-check pc: 높이 5526px · 열린 주소 https://tech.d40m.com/2026/12/power-bank-in-flight-rules-wh-check.html
  body-start@5 | hero@6 | h2[4월 20일부터 바뀐 기준]@17 | table@21.1 | product@28.3 | h2[비행기 안에서 못 하는 것]@34.5 | ad[b]@40.3 | h2[내 보조배터리가 몇 Wh인지 보는 법]@41.1 | table@45.2 | h2[단자 절연은 테이프 한 조각이면 됩니다]@51.7 | h2[자주 묻는 질문]@56.2 | ad[c]@61.8 | h2[공항 가기 전 체크리스트]@62.6 | next-end@70.8 | sources@74.7 | body-end@78.7 | comments@79.6
```
- 두 글 모두 휴대폰은 `?m=1`로 열렸다. 다시 잰 4개 지도(2편 × 휴대폰·PC)의 구간·문서 높이는 커밋된 `data/blog/section-maps.json`과 한 칸도 다르지 않았다(재현됨). 재기 전에 파일 사본을 떠 두었다가 잰 뒤 되돌렸다(깃 차이 없음 확인).

**7. 전체 시험** — `npm test`
```
ℹ tests 1841
ℹ pass 1841
ℹ fail 0
ℹ skipped 0
EXIT=0
```

## 문제 1 · 매일 거의 같은 시각에 받으면 같은 하루치가 두 번 섞인다 — **설계 탓**

**근거**
1. Clarity 공식 문서 원문(12/14 다시 확인, learn.microsoft.com 데이터 내보내기 API 쪽, 2025-12-05 갱신본): "numOfDays: (1, 2, or 3) The number of days for the data export since the API call, relating to the last 24, 48, or 72 hours, respectively." → 부른 때부터 거꾸로 24·48·72시간이다.
2. `pickNumOfDays`는 지난 시간을 올림한다(`scripts/blog/clarity-daily.mjs` 92~98줄 `Math.ceil(elapsed / DAY_MS)`). 그래서 24시간을 1초만 넘겨도 2가 된다.
   실행: `pickNumOfDays('2026-12-14T16:05:00.000Z', 2026-12-15T16:05:01Z)` → `{"numOfDays":2,"gapDays":0}`.
3. 새벽 루프는 매일 01:00에 시작한다(`scripts/register-daily-loop.ps1` 15줄). blogClarity 단계 시각은 `now: new Date()`라서 앞 단계들이 걸린 시간에 따라 날마다 몇 분씩 앞뒤로 움직인다. 실제 "매일 루프 데이터 자동 동기화" 커밋 시각 11개(12/04~12/14)를 차례로 `pickNumOfDays`에 넣었다.
   ```
   지난 시간 24.018h → 2 / 24.070h → 2 / 23.910h → 1 / 24.019h → 2 / 24.044h → 2 / 23.949h → 1 / 24.038h → 2 / 24.012h → 2 / 24.005h → 2 / 24.008h → 2
   10일 중 2일치로 받는 날 8
   ```
4. 2로 받으면 [지금−48h, 지금−24h]가 바로 앞에 받은 [앞−24h, 앞]과 거의 통째로 겹친다. `summarizeClarity`는 받은 기록마다 세션을 그대로 더한다(`addRow`, 311~317줄 `bucket.sessions += human`). 그래서 그 하루 방문이 두 번 셈해진다.
   - 글 방문 수가 실제보다 최대 2배 가까이 부푼다. 그러면 해석 기준 ① "100회 전 보류"를 실제 방문 50~60회 남짓에서 넘겨 판정이 나갈 수 있다.
   - 이는 길 안내 ① 13줄 "겹치게 받지 않는다"와 공통 안전선 "성과 숫자 실제 데이터 원칙"에 어긋난다.
   - 48시간 묶음 평균은 날짜별로 다시 나눌 수 없다. 그래서 쌓인 뒤에는 깨끗하게 되돌리기 어렵다.
5. 처음 드러나는 날: 12/15 01:00 루프는 첫 실제 받기(2026-12-13T16:37:28Z)에서 약 23.5시간 뒤라 1이다(괜찮음). **12/16 01:00 루프부터** 겹침이 생길 수 있다.

**왜 설계 탓인가**
- 길 안내 ① 13줄이 "지난 날 수(**올림**)"로 정했고, ③-2가 "20시간 뒤 1, 40시간 뒤 2"만 기준으로 걸었다. 루프가 매일 같은 시각에 돌기 때문에 가장 흔한 경우가 "24시간 경계 바로 위"라는 점이 빠졌다.
- 구현은 길 안내대로 했다. 구현 시험 "다음 날은 겹치지 않게"(`blog-clarity.test.mjs` 192~205줄)는 24시간−1분만 넣어 이 경우를 잡지 못한다. 시험 기준 자체가 설계에서 왔으므로 구현 탓으로 세지 않는다.

**고칠 방향(참고, 이 검사에서는 코드를 고치지 않음)**
- 올림 대신 반올림 `Math.max(1, Math.round(elapsed / DAY_MS))`를 쓰는 방법이 있다. 그러면 ③-2의 20시간→1·40시간→2·5일→3은 그대로 맞고, 24시간±몇 분은 1이 된다. 몇 분이 빠지는 쪽이 하루치를 두 번 세는 쪽보다 낫다.
- 시험에 "24시간+5분 → 1"을 더한다.
- **12/16 01:00 루프 전에** 고치면 겹친 기록이 하나도 생기지 않는다.

## 확인했고 문제 없는 것
- **열쇠**: `.env`의 두 값을 프로그램으로 찾아봤다(값은 출력하지 않고 있다·없다만 봄). 커밋 673e2961 패치에도, 데이터 파일 3개에도 들어 있지 않다.
- **데이터 끊김 없음**:
  - 새 데이터 3개는 `data/blog` 아래라 `loop-data-sync.mjs`의 `SYNC_INCLUDE`에 들어 있다.
  - 동기화 단계(`dataSync`, 30번째)가 `blogClarity`(22번째)보다 뒤에 돈다.
  - 담당 PC 판정 `decideHost(projectDir, hostname())`은 함수 모양(43~48줄)과 맞다. `data/loop-host.json` 담당은 DESKTOP-UA9AKL2이고, 이 PC와 같다.
- **실제 받은 기록**: `data/blog/clarity-daily.json`(12/13 16:37Z, 가전 3줄·영어 6줄)이 ⑦ 모양과 맞다. 손으로 쓴 숫자는 없고 빈 값은 null이다.
- **공식 문서 대조**: 한도 원문 "Maximum of 10 API requests are allowed per project per day"가 길 안내와 같다.
- **길 안내 ⑤**: 새벽 루프 실전 시험 메모가 열려 있다(`knowledge/work-memos.json`, 대상 `daily-loop.mjs`·`clarity-daily.mjs`·`section-map.mjs`).

## 이 검사가 바꾼 것
- 이 결과 파일. 도장 파일(`…stamps.json`, 검사 도장). 마감 명령이 적는 검사 결과 줄.
- `data/blog/section-maps.json`: ③-6 재기 명령이 다시 썼다. 미리 떠 둔 사본으로 되돌렸다(차이 없음).
- 손대지 않은 것: 작업 폴더의 `knowledge/workflow-map/discussions.json`(12/14 01:55 "남은 일 점검" 글)·`ai-summary.md` 변경. 이 검사가 쓴 것이 아니다.
