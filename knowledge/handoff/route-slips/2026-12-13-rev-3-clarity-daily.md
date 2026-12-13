# 길 안내 한 장 · 묶음 3 Clarity 매일 받아오기 · 글 구간 지도 · 해석 기준

- 논의: 2026-12-12-plan-blog-revenue-ads-learning
- 단계: B4, E3
- 만든 때: 2026-12-13
- 도장: 2026-12-13-rev-3-clarity-daily.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 왜(대표님 뜻, 논의 묶음 3): 글 어느 구간에서 독자가 떠나는지 알아야 광고 자리·이어 읽기·글 구성을 숫자로 고친다. 지금 방문은 한 달 40회 안팎이라 **판정은 보류하고 기록만 쌓는다**(글 한 편 방문 100회 전에는 판정 안 함). 판정·경보·브리핑 줄은 묶음 4.
- Clarity 데이터 내보내기 API 사실(12/13 공식 문서 https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-data-export-api 확인): `GET https://www.clarity.ms/export-data/api/v1/project-live-insights?numOfDays=1|2|3&dimension1=..&dimension2=..&dimension3=..`, 머리 `Authorization: Bearer <토큰>`, 프로젝트마다 토큰 따로(관리자가 Settings → Data Export에서 만듦), **프로젝트당 하루 10번**, 최근 1~3일(24·48·72시간)만, 응답 최대 1,000줄·쪽 나눔 없음, 시간은 UTC, 오류 401(토큰)·403·400(인자)·429(하루 한도). 차원: Browser·Device·Country/Region·OS·Source·Medium·Campaign·Channel·URL(최대 3개). **응답 칸 이름은 메인이 12/14 실제 호출 6번으로 확인해 아래 ⑦에 붙였다 — 구현은 ⑦을 따른다.** 문서 예시는 숫자가 글자("9554")지만 실제로는 숫자로 왔다 → 둘 다 `Number()`로 받고 숫자가 아니면 null.
- 열쇠: `.env`의 `CLARITY_TECH_API_TOKEN`(가전 프로젝트 `zrtgeg5uul`)·`CLARITY_ENGLISH_API_TOKEN`(영어 `zrth8dbonc`, 둘 다 `data/blog/blogs.json` `clarity.projectId`). 값은 어디에도 출력·저장·커밋하지 않는다. 없는 블로그는 건너뛰고 이유만 남긴다(실패 아님).
- 하루 한도 보호: 블로그마다 UTC 하루 호출 수를 데이터 파일에 세어 **하루 4번까지만**(나머지 6번은 손 점검 몫). 한 번 받을 때 블로그당 **1번만** 부른다(⑦ "정한 것"의 차원 조합 하나). 429가 오면 그 블로그는 그날 멈춘다.
- 받는 범위: 마지막으로 받은 때부터 지난 날 수(**반올림** — 12/14 검사 지적으로 올림에서 고침: `numOfDays`는 부른 때부터 거꾸로 24·48·72시간이라 올림이면 매일 같은 시각 루프가 24시간을 몇 분만 넘겨도 2가 되어 앞날과 통째로 겹친다)로 `numOfDays`를 고른다(처음 1, 최대 3). 3일 넘게 비었으면 3으로 받고 빈 기간을 기록에 적는다. 응답은 그 기간의 평균(⑦)이라 겹치게 받으면 같은 방문이 두 번 섞인다 → 겹치게 받지 않는다(같은 UTC 날 두 번째 자동 수집은 건너뜀).
- 주소 정리: 쿼리(`?m=1` 등)·모든 조각(`#…`)·끝 `/` 차이를 지우고 글 기록(`tech-posts.json`·`english-posts.json`의 `url`)과 맞춰 `topicId`를 붙인다. 글이 아닌 주소(첫 화면·라벨·검색)는 `topicId: null`로 둔다. 조각은 지우기 전에 뜻을 남긴다: `#google_vignette`(실제 응답에 나옴, 애드센스 전면 광고가 뜬 뒤의 줄) → `vignette: true`로 따로 센다(묶음 4 광고 학습용), `#nr-<variant>-(in|end)`(아직 실제로 못 봄) → 이어 읽기로 넘어온 표시라 `nrVariant`.
- 글 구간 지도(3-2): 글에 이름표를 새로 넣지 **않는다**(글을 다시 고쳐 올릴 일이 없게, 메인 결정 — 이미 있는 모양으로 충분: `<h2>` 글·`table`·`.en-video-wrap`/`iframe`·`.en-study-room`·`details`·`.blog-product`·`.blog-ad-slot[data-ad-pos]`·`.next-read-inline`·`section.next-read`·`.blog-sources`·`#comments`). 실제 공개 글을 휴대폰(폭 400, 휴대폰 UA → 블로거가 `?m=1`로 보냄)·PC(폭 1400)로 열어 각 구간 시작이 **문서 전체 높이의 몇 %**인지 잰다. 잴 때 광고·Clarity·구글 분석 요청은 막는다(우리 점검 방문이 Clarity 숫자에 섞이지 않게, `bug-20261212-9`). 메인이 12/13 시험으로 잼: 영어 ep27 휴대폰 비교표 19.5%·영상 47.3%·과외방 53.2%·본문 끝 84.8% — 재는 법은 메인 시험 파일 `C:/Users/yunyo/AppData/Local/Temp/claude/s/144784438464/scratchpad/section-probe.mjs`를 참고(읽기만).
- 스크롤 깊이를 구간 이름으로(3-3): 평균 스크롤 깊이 %를 같은 기기 지도에서 "시작 위치 ≤ 깊이"인 마지막 구간으로 바꿔 적는다(예: `휴대폰 47%: '자주 놓치는 house…' 구간까지, 다음 영상 47.3%`). Clarity 스크롤 깊이의 정확한 정의는 문서에 없다 → 기록에 "가설: 문서 높이 대비 %" 표시. 실제 응답으로 확인한 것: `averageScrollDepth`는 **페이지 조회 평균**이고 머문 시간(`activeTime`)은 **세션 평균**이다(⑦ 계산).
- 해석 기준(3-4)은 코드 상수 + 운영 문서 한 절로: ① 글 방문(봇 뺀 세션) 100회 전은 `보류`(이유에 지금 N회) ② 평균 머문 시간 10초 미만이면 "로딩 속도부터" ③ 첫 답 구간(첫 `<h2>` 묶음) 뒤에서 떠났고 머문 시간이 충분(30초 이상)하면 "만족한 이탈 가능" ④ 같은 블로그 평균 스크롤보다 15%p 넘게 낮을 때만 "유난히 일찍 떠남: <구간>" ⑤ 들어온 곳을 따로 본다 — `Source`(⑦)로 가른다: 자기 블로그 호스트 → `블로그 안 이동`, `www.blogger.com` → `관리 화면`(우리 확인 방문일 가능성이 커서 ①~④ 셈에서 빼고 따로 보여만 줌, `bug-20261212-9`), `youtube`가 든 것 → `유튜브`, google·naver·daum·bing → `검색`, 비었거나 그 밖 → `기타`(원래 Source 글자도 보관). 이 가르기도 가설이라 상수 옆에 표시. 숫자(100·10·30·15)는 가설 기준이라 상수 이름 옆에 "가설·묶음 4에서 실측으로 조정" 주석.
- 저장: `data/blog/clarity-daily.json`(받은 기록, 깃에 올라감 — 서치 콘솔과 같은 공개 수준, 수익 숫자 없음), `data/blog/section-maps.json`(구간 지도), `data/blog/clarity-summary.json`(글별 누적·구간 이름·보류/판정). 새벽 루프 담당 PC(`data/loop-host.json`)만 받는다(다른 PC가 같은 파일을 따로 쌓아 부딪히지 않게, `loop-data-sync.mjs` `decideHost`). 기록은 400일 넘은 것부터 지운다.
- 공통 규칙 0번 2항: `scripts/` 수정 → `npm test`. 실패는 실패로 보고. 성과 숫자를 손으로 쓰지 않는다(빈 값은 null, 기본값 금지). 구현 보조는 커밋·`git add` 하지 않고, 실제 Clarity 호출도 하지 않는다(가짜 fetch만, 하루 10번 한도 보호 — 실제 호출은 메인).

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: 이 길 안내, `scripts/blog/search-console.mjs`(수집기 모양·저장 방식), `scripts/blog/naver-api-hub.mjs`(.env 열쇠 읽기·없으면 건너뛰기·하루 사용량 세기 모양: `ENV_KEYS`·사용량 파일), `scripts/daily-loop.mjs`(290~325줄 `step(...)` 모양), `scripts/loop-data-sync.mjs`(`decideHost`), `scripts/blog/next-read.mjs`(`isPublicPost`), `scripts/blog/ad-slots.mjs`(`data-ad-pos`), `data/blog/blogs.json`, `data/blog/tech-posts.json`·`english-posts.json`(url·status·scheduledAt), 시험 모양 `scripts/tests/blog-adsense-reports.test.mjs`·`scripts/tests/blog-next-read.test.mjs`(가짜 fetch).

**바꿀 파일**
1. 새 파일 `scripts/blog/clarity-daily.mjs` — 내보내기(이름 고정):
   - `CLARITY_ENV_KEYS = {tech: 'CLARITY_TECH_API_TOKEN', english: 'CLARITY_ENGLISH_API_TOKEN'}`, `CLARITY_DAILY_CALL_CAP = 4`, `CLARITY_API_URL`.
   - `normalizeUrl(raw)` → `{url, nrVariant, vignette}`(쿼리·조각·끝 `/` 정리, `#nr-<variant>-(in|end)`면 variant, `#google_vignette`면 vignette true).
   - `pickNumOfDays(lastFetchAt, now)` → `{numOfDays, gapDays}`(1~3).
   - `parseInsights(json, {posts, blogHost})` → 행 목록(⑦ 응답 모양 기준, 9개 지표를 `Url`+`Device`+`Source` 열쇠로 한 줄에 합침). 행: `{url, topicId, device, source, entry, sessions, botSessions, distinctUsers, scrollDepth, activeTime, totalTime, quickbackPct, deadClickPct, rageClickPct, nrVariant, vignette}`(없는 칸은 null, `entry`는 ①의 ⑤ 가르기 결과).
   - `collectClarity({projectDir, now, fetchImpl, env, blogs = ['tech','english'], force = false})` → 블로그마다 열쇠·한도·같은 날 여부를 보고 받거나 건너뛰고(받으면 ⑦ "정한 것"의 주소로 1번), `data/blog/clarity-daily.json`에 `{blogs: {tech: {projectId, calls: [{at, utcDay, status}], fetches: [{at, numOfDays, gapDays, truncated, rows}]}}}`로 덧붙인다(응답 줄 수가 1,000이면 `truncated: true` — 잘렸을 수 있음). 돌려주는 값 `{ok, blogs: {tech: {fetched|skipped, reason, rows}}}`(열쇠 값은 절대 안 담음).
   - `summarizeClarity({daily, maps, posts})` → 글별 누적(스크롤·머문 시간은 세션 수 가중 근사 평균 — 페이지 조회 수가 응답에 없어서, 요약에 `weighting: 'sessions-approx'`), 들어온 곳(`entry`)별 세션, 기기별(`Mobile`·`Tablet` → 휴대폰 지도, `PC` → PC 지도, 그 밖 null — 이름은 가설, ⑦), 전면 광고(`vignette`) 세션 수, 휴대폰/PC 지도로 바꾼 구간 이름(`reach`), 해석 기준 ①~⑤ 결과(`verdict: {state: '보류'|'보기', reasons: [...]}`, `관리 화면` 줄은 셈에서 뺌), 블로그 평균. `data/blog/clarity-summary.json`에 쓴다.
   - 명령 줄: `collect [--blog=tech|english] [--force]`, `summary`, `measure [--blog] [--topic] [--stale-days=7]`, `report --blog=tech|english`(사람이 읽는 표, 쓰기 없음).
2. 새 파일 `scripts/blog/section-map.mjs` — `classifySectionElements(list)`(브라우저에서 뽑은 `[{tag, className, adPos, text, topPx}]` + 문서 높이 → `[{kind, label, topPct}]`, 순수 함수·시험 대상), `measureSectionMap({url, viewport})`(Playwright, 위 차단 목록), `measureStaleMaps({projectDir, now, staleDays = 7})`(공개 글 중 지도가 없거나 7일 지난 것만, 결과 `data/blog/section-maps.json`), `describeReach(scrollPct, sections)`. kind 이름 고정: `body-start`·`hero`·`h2`·`table`·`video`·`study`·`quiz`·`product`·`ad`(label a/b/c)·`next-inline`·`next-end`·`sources`·`body-end`·`comments`.
3. `scripts/daily-loop.mjs` — `englishSearchConsole` 단계 다음에 `step('blogClarity', …)` 하나: 담당 PC가 아니면 `{skipped: 'not-loop-host'}`, 맞으면 `collectClarity` → `measureStaleMaps` → `summarizeClarity`. 어느 하나가 실패해도 루프는 계속(다른 단계와 같음). 돌려주는 값은 블로그별 받은 줄 수·건너뛴 이유·잰 지도 수만.
4. `scripts/workflow-map.mjs` — B4 `scripts`에 두 새 파일, `dataOutputs`에 새 데이터 3개(설명 한글), `checks`에 "Clarity 글별 스크롤·머문 시간·들어온 곳 매일 수집(방문 100회 전 판정 보류)" 한 줄. (커밋 검사가 새 스크립트가 지도에 안 붙으면 막는다.)
5. `.env.example` — **메인이 12/14에 이미 넣음**(7번 절 주석 5줄 + 빈 두 칸). 보조는 건드리지 않는다.
6. `knowledge/playbooks/blog-operations.md` — 묶음 1·2 줄 근처에 "Clarity 매일 받기(묶음 3)" 한 항목: 어디서 받는지·한도·구간 지도·해석 기준 ①~⑤·보류 규칙·명령.
7. 시험: 새 파일 `scripts/tests/blog-clarity.test.mjs`, `package.json` 시험 목록에 추가.

**건드리면 안 되는 파일**: 블로그 글(블로거에 아무것도 안 씀), 블로그 테마 파일, `.env`·`.env.example`(읽기만), `scripts/blog/ad-slots.mjs`·`next-read.mjs`·`tech-run.mjs`(읽기만), 다른 수집기.

## ③ 끝단 시험과 통과 기준
1. `normalizeUrl`: `…/ep27-s-ending.html?m=1#nr-curious-end` → url `…/ep27-s-ending.html`, nrVariant `curious`; `https://english.d40m.com/?m=1#google_vignette` → 첫 화면 주소·vignette true·topicId null; 첫 화면·라벨 주소는 topicId null.
2. `pickNumOfDays`: 처음 1, 20시간 뒤 1, 40시간 뒤 2, 5일 뒤 3(gapDays 2).
3. `collectClarity`(가짜 fetch): ① 열쇠 없는 블로그는 호출 0·skipped ② 같은 UTC 날 두 번째는 호출 0(force면 1) ③ 그날 4번 찬 블로그는 호출 0 ④ 429면 그 블로그 멈춤·다음 블로그는 계속 ⑤ 401이면 이유에 "토큰" ⑥ 보낸 머리에 Bearer, 보낸 주소에 `dimension1=URL&dimension2=Device&dimension3=Source`, 기록 파일·돌려준 값·로그 어디에도 토큰 글자 없음 ⑦ ⑦ 응답 예시를 가짜 fetch에 넣으면 행 수·topicId·`entry`·숫자 변환(숫자·글자 둘 다)이 맞음 ⑧ 1,000줄 응답이면 `truncated: true`.
4. `summarizeClarity`: 세션 가중 평균, 방문 99회 → `보류`(이유에 99), `관리 화면` 줄은 셈에서 빠짐(관리 화면 50회 + 검색 60회 → 60회로 보류), 100회 이상이면 ②~④ 규칙이 각각 한 번씩 걸리는 가짜 자료로 이유 확인, 들어온 곳·전면 광고 따로 집계.
5. `classifySectionElements`·`describeReach`: 고정 입력 → kind·label·topPct 순서 정확, 깊이 47% → 마지막으로 지난 구간·다음 구간.
6. 실제 화면(쓰기는 지도 파일뿐, Clarity 호출 없음): `node scripts/blog/clarity-daily.mjs measure --blog=english --topic=ep27-s-ending`과 가전 1편 결과를 보고(휴대폰 지도가 `?m=1` 주소로 열렸는지 포함).
7. `npm test` 실패 0. 대시보드 서버 코드는 안 건드린다.

## ④ 멈추고 위 모델에 넘길 조건
- ⑦ 응답 모양으로는 글별(URL) 스크롤 깊이나 머문 시간이 안 나오는 것 같을 때(다른 차원 조합이 필요하면 메인이 실제 호출로 정한다 — 보조는 실제 호출 금지).
- 휴대폰 UA로 열었을 때 `.post-body`를 못 찾는 등 블로거 휴대폰 화면 구조가 달라 지도를 못 잴 때.
- 새벽 루프 단계를 넣으면 기존 `daily-loop` 시험이 깨지는데 시험을 고쳐야만 통과할 때(기준을 낮추지 말고 멈춤).
- 이 길 안내에 없는 파일을 바꿔야 할 때. 고치지 말고 무엇이 막혔는지만 보고한다.

## ⑤ 커밋 서명
- 구현 보조는 커밋하지 않는다. 메인(Opus)이 대조 뒤 커밋: 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-13-rev-3-clarity-daily.md` 줄, 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. 새벽 루프(`daily-loop`) 구역을 바꾸므로 메인이 커밋 전에 `node scripts/work-memo.mjs auto-test --zone=daily-loop` 실전 시험 메모를 연다.

## ⑥ 상대 AI 기능 사실 확인
- 이번 일은 클로드(메인 설계·실제 호출 + 보조 구현)만 한다. 제미나이가 이어받을 경우: 수집은 새벽 루프가 하므로 제미나이가 할 일은 없고, 손으로 볼 때 `node scripts/blog/clarity-daily.mjs report --blog=tech`만 쓴다(하루 10번 한도 때문에 `collect --force`는 손으로 연달아 부르지 않는다).
- 열쇠는 `.env`에만 있고 PC끼리는 `scripts/pc-sync.mjs` 비밀 파일 맞추기(드라이브 `secrets/`)로 옮겨진다 — 대화창에 열쇠를 붙여 넣지 않는다(대화 사본이 드라이브에 올라감).

## ⑦ 실제 응답 모양 (메인이 첫 호출로 확인해 붙임)
- 확인: 2026-12-14 01:20 KST(UTC 12/13), 블로그당 3번·모두 HTTP 200 — `numOfDays=3&dimension1=URL` / `…&dimension2=Device&dimension3=Channel` / `…&dimension2=Channel&dimension3=Source`. 원본(열쇠 없음, 읽기만): `C:/Users/yunyo/AppData/Local/Temp/claude/s/144784438464/scratchpad/clarity/`.
- 모양: 배열, 원소 `{metricName, information: [행…]}`. metricName 9개: `DeadClickCount`·`ExcessiveScroll`·`RageClickCount`·`QuickbackClick`·`ScriptErrorCount`·`ErrorClickCount`·`ScrollDepth`·`Traffic`·`EngagementTime`. 지표마다 줄 순서가 다르다 → 차원 칸 값으로 맞춰 합친다.
- 행의 차원 칸 이름: URL → **`Url`**(대소문자 주의), Device → `Device`, Channel → `Channel`, Source → `Source`.
- 지표 칸:
  - `Traffic`: `totalSessionCount`·`totalBotSessionCount`·`distinctUserCount`·`pagesPerSessionPercentage`(이름과 달리 세션당 페이지 수, 그 세션 전체 기준).
  - `ScrollDepth`: `averageScrollDepth`(0~100). **페이지 조회 평균**: 영어 첫 화면 휴대폰 직접 줄 53.33(3조회)·소개 줄 97(1조회) → 합친 줄 64.25 = (53.33×3+97)/4.
  - `EngagementTime`: `totalTime`·`activeTime`(초). **세션 평균, 정수로 잘림**: 합친 줄 117 = (7×1+173×2)/3, active 5 = (7×1+4×2)/3. `totalTime`은 화면만 켜 둔 시간도 들어가(173초 중 실제 4초) **'머문 시간'은 `activeTime`**으로 쓴다.
  - 클릭류 6개(`QuickbackClick` 등): `sessionsCount`·`sessionsWithMetricPercentage`·`sessionsWithoutMetricPercentage`·`pagesViews`·`subTotal`. `quickbackPct`·`deadClickPct`·`rageClickPct`는 `sessionsWithMetricPercentage`.
- 원문 예(영어, URL+Device+Channel):
  - `{"totalSessionCount":2,"totalBotSessionCount":0,"distinctUserCount":1,"pagesPerSessionPercentage":2.5,"Url":"https://english.d40m.com/?m=1","Device":"Mobile","Channel":"Direct"}`
  - `{"averageScrollDepth":96,"Url":"https://english.d40m.com/2026/12/ep27-s-ending.html?m=1","Device":"Mobile","Channel":"Direct"}`
  - `{"totalTime":23,"activeTime":23,"Url":"https://english.d40m.com/2026/12/ep27-s-ending.html?m=1","Device":"Mobile","Channel":"Direct"}`
  - `{"sessionsCount":1,"sessionsWithMetricPercentage":100,"sessionsWithoutMetricPercentage":0,"pagesViews":1,"subTotal":1,"Url":"https://english.d40m.com/2026/12/ep22-ed-ending.html?m=1","Device":"Mobile","Channel":"Direct"}`
  - `{"averageScrollDepth":35,"Url":"https://english.d40m.com/?m=1#google_vignette","Device":"Mobile","Channel":"Referral"}`
- 원문 예(가전, URL+Channel+Source, Traffic 3줄): `Direct | tech.d40m.com | /2026/12/power-bank-in-flight-rules-wh-check.html?m=1`, `Referral | www.blogger.com | /?m=1#google_vignette`, `Referral | www.blogger.com | /?m=1`. Source는 호스트 이름 그대로 오고, 블로그 안에서 넘어간 쪽은 Source가 자기 블로그 호스트·Channel `Direct`.
- 본 값: Device는 `Mobile`만(PC·Tablet은 아직 못 봄 — 이름은 가설), Channel은 `Direct`·`Referral`만. 주소는 휴대폰이면 `?m=1`이 붙어 오고, 애드센스 전면 광고 뒤 `#google_vignette` 조각 줄이 따로 온다. `#nr-…` 조각은 아직 못 봄.
- 지금 양: 3일 동안 가전 3세션·영어 7세션, 모든 줄 `distinctUserCount` 1, 들어온 곳은 `www.blogger.com`과 블로그 안 이동뿐 → 지금 쌓인 것은 거의 우리 확인 방문으로 보인다(가설). 판정은 오래 `보류`가 맞고, 기록만 쌓는다.
- **정한 것(메인)**: 매일 블로그당 1번 `numOfDays=N&dimension1=URL&dimension2=Device&dimension3=Source`. 휴대폰/PC 지도와 맞추려면 Device, 우리 확인 방문(관리 화면)을 빼고 들어온 곳을 가르려면 Source가 있어야 한다. Channel은 Source로 대신한다. 줄을 합칠 때(조각 줄·여러 날·기기 합)는 페이지 조회 수가 응답에 없어 세션 수 가중으로 근사한다(`weighting: 'sessions-approx'`).

## 지도에서 뽑은 것 (자동)
### B4 구글 색인·쿠팡 실적 수집
- 방식: 무인 실행 때마다 자동 수집
- 승인: 실측 수집 후 아침 브리핑과 B1 주제 선정에 반영
- 규칙·참고: knowledge/playbooks/blog-operations.md
- 스크립트: scripts/blog/search-console.mjs, scripts/blog/coupang-reports.mjs, scripts/blog/adsense-reports.mjs, scripts/blog/blog-status.mjs
- 데이터: 읽음 data/blog/tech-posts.json · 씀 data/blog/search-console.json, data/blog/english-search-console.json, output/blog/private/coupang-reports.json, output/blog/private/adsense-reports.json, data/youtube/design-drawer.json
- 검사: 구글 서치 콘솔·쿠팡·애드센스 통합 Effective Page RPM 정산 → 아침 브리핑·B1 주제 선정 반영 / 지식서랍 B4 30일 이상 발행 글 서치 콘솔 분리 검증(30일 미만 대기 보호)
- 지키는 것: 없음

### E3 영어 블로그 발행·유튜브 연계
- 방식: AI가 발행하고 본문 영상 삽입·영상 설명란 링크로 유튜브와 연결
- 승인: 발행 기록 저장 · 본문에 우리 영상 삽입 · 새 롱폼은 복습 글 주소를 영상 설명란에 연결
- 규칙·참고: knowledge/playbooks/blog-operations.md
- 스크립트: scripts/blog/publish-post.mjs, scripts/blog/blogger-image-upload.mjs, scripts/blog/blogger-post-settings.mjs, scripts/blog/search-console.mjs
- 데이터: 읽음 data/blog/blogs.json, data/blog/english-drafts · 씀 data/blog/english-posts.json, data/blog/english-search-console.json, data/youtube/design-drawer.json
- 검사: 구글 서치 콘솔 실측(data/blog/english-search-console.json) 수집 / 본문 우리 영상 삽입 및 새 롱폼 설명란에 복습 글 주소 연결 / 지식서랍 E3 30일 이상 영어 복습 글 서치 콘솔 분리 검증
- 지키는 것: ㉑ 애드센스 보호
