# 검사 결과 · 묶음 4 가벼운 판 · 애드센스 매일 받기 · 클릭 급증 경보 · 판정까지 남은 숫자

- 길 안내: `knowledge/handoff/route-slips/2026-12-14-rev-4-light-watch.md` (구현 커밋 1be62b9a)
- 검사: 클로드 Opus 5.5 · 엑스트라 높음, 설계·구현에 안 낀 새 대화(세션 e4925365), 2026-12-14
- 결론: **문제 0건(설계 탓 0 · 구현 탓 0).** ③ 통과 기준 1~6을 모두 직접 돌려 통과했다. 7(메인이 한 실제 1회)은 남은 결과물을 확인했다. 안전선 위반, 실제 오류, 데이터 끊김의 증거는 찾지 못했다.

## ③ 명령과 출력 줄 (그대로)

**1~5. 단위 시험** — `node --test scripts/tests/blog-ad-watch.test.mjs scripts/tests/blog-status.test.mjs scripts/tests/blog-clarity.test.mjs scripts/tests/blog-adsense-reports.test.mjs` (끝 15줄)
```
✔ buildBriefingContext는 blogStatus가 있으면 "- 쿠팡 블로그:" 줄을 넣고 null이면 생략한다 (0.842ms)
✔ 서치 콘솔 수집본이 있으면 색인·노출·클릭을 그대로 보여 준다(2026-11-27) (0.2464ms)
✔ 쿠팡 실적 수집본이 있으면 블로그 링크 클릭·주문·수수료와 계정 전체 수수료를 그대로 보여 준다(2026-11-27) (0.2636ms)
✔ summarizeBlogStatus: 상위 블로그 참고 요약 90일 경과 및 주 검색어 중복 경고를 표시한다 (0.7999ms)
✔ buildEffectiveRpmSummary 및 summarizeBlogStatus 애드센스 실측·심각 경고 연동(2026-12-10) (0.7458ms)
✔ summarizeBlogStatus: 새 인자를 안 주면 출력이 그대로, 주면 진행 줄이 붙는다 (0.8715ms)
✔ summarizeBlogStatus: 경보는 3일 이내 기록만 보이고 4일 지난 기록은 숨긴다 (0.5145ms)
ℹ tests 55
ℹ suites 0
ℹ pass 55
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 421.844
```
- ③-1 ①~⑤, ③-2(첫 실행·급증·60개 자르기·돌려준 값에 숫자 글자 없음·토큰 오류와 로그인 안내), ③-3, ③-4, ③-5가 모두 `blog-ad-watch.test.mjs`·`blog-status.test.mjs` 안의 시험과 하나씩 맞는다. 시험 본문을 읽어 길 안내의 경계값(3·40 → 경보, 2·10 → 없음, 3·100 → 없음, 2일 전/5일 전, 다른 도메인 같은 이름 무시, 노출 null·0)과 같은지 확인했다.

**6. 전체 시험** — `npm test` (끝 줄)
```
ℹ tests 1857
ℹ suites 0
ℹ pass 1857
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ todo 0
ℹ duration_ms 143617.6498
```
- 대시보드 서버 코드는 커밋에 들어 있지 않다(`git show --stat 1be62b9a`, 바뀐 21개 파일에 `youtube-analytics-server.mjs` 없음).

**7. 실제 1회 결과물 확인(메인이 돌린 것)** — 숫자는 이 파일에 옮기지 않으려고 모양만 봤다.
- `output/blog/private/adsense-watch.json`: 칸 `checkedAt,alarms,history` · checkedAt 2026-12-13T17:21:05.522Z · 경보 0 · 기록 1개 · 기록 안 도메인은 `tech.d40m.com,english.d40m.com`(다른 사이트 없음).
- `loadBlogStatus` 실제 브리핑 줄(숫자를 #로 가림):
```
판정까지 남은 숫자 가전: 광고 자리 a·b·c ##일 노출 미확인·미확인·미확인(학습 시작 ## · 판정 ###) · Clarity 글 방문 최다 #(구간 판정 ###) · 이어 읽기 도착 #(문장 비교 ##) · 구글 검색 클릭 #(하락 경보 시작 ##) · 쿠팡 링크 클릭 #(하락 경보 시작 ##)
판정까지 남은 숫자 영어: 광고 자리 a·b·c ##일 노출 미확인·미확인·미확인(학습 시작 ## · 판정 ###) · Clarity 글 방문 최다 #(구간 판정 ###) · 이어 읽기 도착 #(문장 비교 ##) · 구글 검색 클릭 #(하락 경보 시작 ##)
has 가전 true has 영어 true has 클릭 급증 false
```

## 확인했고 문제 없는 것
- **실제 파일 칸 이름 대조(코드가 읽는 이름 = 실제 이름)**:
  - 애드센스 보고: `report.byDomain.<도메인>.{clicks,impressions,pageViews}`, `byAdUnit.rows[].{domain,name,impressions,clicks}` — `snapshotFromReport`·`summarizeLearningProgress`가 읽는 길과 같다.
  - `clarity-summary.json`: `blogs.<blog>.posts[].sessions`(숫자), `nrVariants`(글자→숫자 묶음, `clarity-daily.mjs` 322줄 `bucket.nr[변형] += human`) — 합을 내는 코드와 맞다.
  - 서치 콘솔 두 파일 `totals.clicks`(숫자), 쿠팡 `blog.totals.clicks`(숫자) — 맞다.
- **루프 기록에 숫자 없음**: `runAdsenseDaily`가 돌려주는 값은 `{range, alarms(개수), kinds}`뿐이다. 실패 때 남는 글은 `collectAdSenseReports`의 오류 글이고, 수익·클릭·노출 숫자를 담지 않는다.
- **토큰 오류 길**: `getAdSenseAccessToken`은 없거나 갱신 실패면 null을 돌려준다(던지지 않음, 136~157줄). 그러면 `collectAdSenseReports`가 `adsense-reports.mjs login` 안내 글로 던지고(296줄), `runAdsenseDaily`는 그 글을 그대로 올린다. 루프 `step`이 `{ok:false, error}`로 적고(`daily-loop.mjs` 109줄), 루프 점검이 실패 단계를 모두 잡는다(`loop-health.mjs` 150~151줄).
- **비공개 보관**: `output/blog/private/`는 `.gitignore` 143줄로 깃에서 빠지고, `pc-sync.mjs` 50줄로 드라이브 공유에 들어 있다. 브리핑 줄 글이 깃에 남는 파일은 없다(저장소 전체 검색에서 시험·코드·길 안내만 나옴).
- **기존 출력 유지**: 새 인자를 안 주면 진행 줄·경보 줄이 붙지 않는다(시험 통과). `loadBlogStatus`의 새 파일 4개 중 하나가 깨져 읽기 오류가 나도, 부르는 쪽(`growth-check.mjs` 331줄)이 "블로그 상태 읽기 실패"로 보여 준다. 그래서 조용히 끊기지 않는다.
- **길 안내 ⑤**: 새벽 루프 실전 시험 메모 `test-20261214-1`(열림, 12/15 확인)에 "추가 변경: scripts/blog/ad-watch.mjs"가 붙어 있다. 커밋 메시지에 `길 안내:` 줄과 서명이 있다. 클릭·노출·수익 숫자는 커밋 메시지에 없다.
- **지도**: B4 `scripts`·`dataInputs`·`dataOutputs`·`checks`와 `DAILY_LOOP_STEPS`의 `blogAdsense`(blogClarity 다음)가 길 안내 ②-4대로 들어갔다.

## 확인하지 못한 것 (문제로 세지 않음)
- **광고 단위 이름이 애드센스 화면 이름과 똑같은지**: 코드는 `blogs.json`의 `native-tech-a` 같은 이름과 보고서 `name`이 정확히 같아야 짝을 짓는다. 그런데 메모함에 대표님이 붙여 둔 광고 코드 머리말은 `<!-- native-tech-a 가전,디지털 노트-->`, `<!-- native-en-b  영어 블로그  -->`처럼 뒤에 설명이 붙어 있다(`knowledge/idea-memo.md`).
  - 콘텐츠 내 광고 코드는 원래 이름 머리말을 넣지 않는다. 이 머리말도 스크립트 줄 앞에 있어, 대표님이 직접 단 이름표로 보인다. 12/12 인수인계도 단위 이름을 `native-tech-a·b·c`로 적었다.
  - 지금 받은 보고서에는 우리 두 도메인의 광고 단위 줄이 하나도 없다(다른 사이트 줄만 있음). 그래서 실제 이름을 맞춰 볼 수 없다.
  - 만약 애드센스 이름에 설명이 붙어 있으면, 자리 경보(다)와 '광고 자리 노출'이 계속 `미확인`으로 남는다. 이미 열린 메모 `test-20261213-1`(12/15 확인, "byAdUnit에 native- 줄이 생기는지")이 이것을 잡는다. 그때 줄 이름이 `native-…` 그대로인지 함께 보면 된다.

## 이 검사가 바꾼 것
- 이 결과 파일. 도장 파일(`…stamps.json`, 검사 도장). 마감 명령이 적는 검사 결과 줄.
- 손대지 않은 것: 코드·데이터 파일 전부. 작업 폴더의 다른 미커밋 변경은 이 검사가 쓴 것이 아니다.
