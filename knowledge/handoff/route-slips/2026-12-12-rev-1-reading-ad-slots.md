# 길 안내 한 장 · 묶음 1 읽는 동안 광고 자리(콘텐츠 내 광고 6단위)와 자리별 기록

- 논의: 2026-12-12-plan-blog-revenue-ads-learning
- 단계: B3, E3, B2_REVIEW, E2_REVIEW, B4
- 만든 때: 2026-12-12
- 도장: 2026-12-12-rev-1-reading-ad-slots.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 왜(대표님 뜻, 논의 묶음 1): 두 블로그 모두 글을 읽는 동안 보이는 광고가 0개다(12/12 실측, 자동 광고는 다른 글로 넘어갈 때 뜨는 전면 광고뿐). 대표님이 애드센스에 **콘텐츠 내(인아티클) 광고 단위 6개**를 만들었다(12/12). 블로그마다 후보 자리 3곳(a·b·c) 중 **글마다 2곳**에 넣고, 자리별 성적을 애드센스에서 광고 단위 이름으로 따로 본다. 목표는 클릭률이 아니라 **실제로 보인 비율·페이지당 수익**(애드센스는 2024년부터 노출 기준 지급). 대표님 결정(12/12): 자동 광고의 아래 띠·본문 배너는 끈 채로 두고 글 중간 광고는 이 6단위만 쓴다.
- 광고 단위(값 고정, 설정은 `data/blog/blogs.json` 각 블로그 `adsense` 칸에 `client`·`inArticleUnits`로 넣고 코드는 거기서 읽는다): 게시자 `ca-pub-7817333569004487`. 가전 `tech`: a=`native-tech-a` `9460327009`, b=`native-tech-b` `7410934075`, c=`native-tech-c` `9901366041`. 영어 `english`: a=`native-en-a` `2238498449`, b=`native-en-b` `6502991171`, c=`native-en-c` `5770549340`.
- **자리 a·b·c는 깊이로 정한다**(이름표가 바뀌지 않게, 묶음 4가 나중에 자리를 옮겨도 기록이 이어짐): 글 전체 보이는 글자 수 중 그 자리 앞 글자 비율(깊이). 목표 a 0.30(허용 0.15~0.45) · b 0.55(0.40~0.70) · c 0.80(0.65~0.95). 넣을 수 있는 곳(경계)은 **맨 위 단계의 `<h2>` 바로 앞**과 **`</table>` 바로 뒤**뿐이고, 허용 범위 안에서 목표에 가장 가까운 안전한 경계를 고른다. 없으면 그 글자는 못 넣음.
- 글마다 고르기: `topicId` 해시로 2자리 조합 3개(ab·ac·bc) 중 하나(같은 글은 늘 같은 조합, 많은 글에서 고르게, 방문자마다 바꾸지 않음 — 계정 안전). 고른 글자가 못 들어가면 남은 글자 하나로 대신하고, 실제로 넣은 글자만 기록한다. 개수 상한은 보이는 글자 수로: 1,500자 이상 최대 2개, 700자 이상 1개(1자리 글은 해시로 a·b·c 중 하나), 그 밖 0개. 광고 단위 코드는 대표님이 준 원본 그대로 쓰되 **`||`가 맞다**(메모함 표에 붙으며 `//`로 깨진 사본이 있음, `(adsbygoogle = window.adsbygoogle || []).push({});`).
- 모양: `<div class="blog-ad-slot" data-ad-pos="a" style="margin:40px 0;clear:both;">` 안에 `<ins class="adsbygoogle" style="display:block; text-align:center;" data-ad-layout="in-article" data-ad-format="fluid" data-ad-client="…" data-ad-slot="…"></ins><script>(adsbygoogle = window.adsbygoogle || []).push({});</script>`. 불러오기 스크립트(`<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=…" crossorigin="anonymous"></script>`)는 글의 첫 광고 상자 안에만 1번. 최소 높이(`min-height`)는 주지 않는다(광고가 안 채워질 때 빈 칸 방지). 블로그 테마 파일은 바꾸지 않는다. '광고'라는 안내 글자도 넣지 않는다.
- **안전 검사(두 블로그 공통, 어기면 그 광고를 넣지 않음)**: ① 광고 상자·`ins`에 `display:none`·`visibility:hidden`·`height:0`·`opacity:0` 금지 ② 영상(`en-video-wrap`)·미니 과외방(`en-study-room`)·접이식(`<details>`)·쿠팡 상자(`blog-product`)·대가 문구(`blog-disclosure`)·출처 상자(`blog-sources`)·이어 읽기(`next-read-inline`·`next-read`)·대표 그림 안 금지 ③ **누르는 것과 떨어뜨리기**: 광고와 가장 가까운 누르는 것(`<a`·`<button`·`<iframe`·`<details`·`<summary`·위 상자들) 사이의 보이는 글자가 **위아래 각각 100자 이상**(휴대폰 400px에서 약 150px, 구글 공식 숫자를 빌린 우리 기준 — ③-화면 시험으로 실제 px 확인) ④ 광고끼리 사이 보이는 글자 600자 이상 ⑤ 깊이 0.15 전에는 금지(첫 화면·대가 문구 보호) ⑥ 개수는 위 상한, 블로그마다 자기 단위 3개만(다른 블로그 번호·모르는 번호·게시자 번호 다름 금지) ⑦ `ins`마다 바로 뒤 `push` 스크립트 1개. 검사 문제 id는 기존 시험이 쓰는 `ad-hidden-violation`·`ad-inside-interactive`·`ad-near-video-or-button`을 그대로 쓰고 새 것은 `ad-gap-between-ads`·`ad-too-early`·`ad-count`·`ad-unknown-unit`·`ad-missing-push`.
- 휴대폰 광고 면적 30% 이하: 발행 때는 위 글자 수 상한으로 막고(결정적), 실제 비율은 ③-화면 시험에서 잰다. 넘는 글이 나오면 멈추고 메인에게 넘긴다(상한 숫자는 메인이 고침).
- 영어 글의 옛 표시 `<!-- manual-adsense-slot: text-only -->`는 광고를 넣을 때 지운다(묶음 2 검사 지적: 이 표시는 이어 읽기 문장 자리와 0px로 붙음). 넣기·지우기는 멱등(두 번 넣어도 광고 상자 수가 같음, 지우면 원래 본문과 같음).
- 순서: 광고는 **언제나 맨 마지막에** 놓는다. 이어 읽기 블록을 넣은 뒤 광고를 놓고, 이어 읽기를 나중에 넣는 경우(`next-read.mjs` `render`·`apply`)에도 넣은 뒤 광고를 지우고 같은 글자로 다시 놓는다(이미 넣은 광고가 있을 때만).
- 실제 블로그에는 이번에 아무것도 올리지 않는다. 이미 올린 글 반영(`apply`)은 만들되 **기본은 미리보기만**, `--confirm`일 때만 블로거 본문(`content`)만 바꾼다. 구현 보조는 `--confirm`을 실행하지 않는다(검사 1회 뒤 메인이 실행).
- 공통 규칙 0번 2항: `scripts/` 수정 → `npm test`. 실패는 실패로 보고. 구현 보조는 커밋·`git add` 하지 않는다. 성과 숫자를 손으로 쓰지 않는다(애드센스 칸은 실제 값 또는 빈칸, 0으로 채우지 않음).
- **설계 고침(12/12 밤, 구현 1차 보고 뒤 메인 결정 — ④ 첫 조건에 걸림: 15편 중 7편이 2개 못 넣음)**: 간격 숫자(누르는 것 100자·광고끼리 600자)는 낮추지 않는다(계정 안전 우선). 대신 고르는 방법 두 가지를 고친다.
  - ㉠ **두 자리를 함께 고른다**: 차례로 하나씩 고르면(앞 자리를 목표에 가장 가깝게 먼저 박음) 뒤 자리가 600자 간격을 못 채우는 경우가 생긴다(가전 magsafe·power-bank). 원하는 두 글자에 대해 가능한 경계 쌍을 모두 보고, 둘 다 허용 범위 안·안전 조건 통과인 쌍 중 목표와의 차이 합이 가장 작은 쌍을 고른다. 쌍이 없을 때만 지금처럼 남은 글자 대신 쓰기 → 1개.
  - ㉡ **깊이는 '읽기 구간' 안에서 잰다**: 읽기 구간 = 글 처음부터 첫 영상(`en-video-wrap` 상자 또는 `<iframe`)·미니 과외방(`en-study-room`)·접이식(`<details`) 중 가장 먼저 나오는 것의 시작까지(없으면 글 끝). 영어 글은 뒤쪽 절반이 영상·과외방·퀴즈라 글 전체로 재면 b·c 범위에 경계가 없다. a·b·c 깊이 목표·범위, 개수 상한(1,500자·700자)은 **읽기 구간의 보이는 글자**로 계산하고, 경계도 읽기 구간 안만 쓴다. 가전 글은 영상·접이식이 없어 지금과 같다. 안전 검사 ⑤(깊이 0.15 전 금지)는 **글 전체 기준 0.15와 읽기 구간 기준 0.15를 둘 다** 만족해야 하고, ⑥ 개수 상한도 읽기 구간 글자로 본다(넣기와 검사가 같은 기준).
  - **㉡ 보정(12/12 밤, 2차 보고 대조 뒤 메인이 직접 고침)**: 개수 상한(⑥)은 다시 **글 전체 보이는 글자**로 본다. 상한은 화면 대비 광고 면적(30%)을 막는 기준이라 글 전체 높이와 맞물리기 때문이다. 읽기 구간 글자로 재니 영어 ep22(전체 1,308자·구간 604자)가 0개가 됐는데, 1차 화면 시험에서 ep22 광고 1개의 400px 비율은 9.4%였다. 자리 고르기·깊이·경계는 그대로 읽기 구간 안이다. 시험 15-2·15-4를 이 기준으로 고침.
  - **실제 반영 스위치(12/13 0시, 메인 추가)**: 가전 새벽 발행은 이 PC 작업 폴더 코드로 돌아서, 검사 전에 오늘 새벽 새 글에 광고가 들어갈 뻔했다(가전 예약 글 0편이라 새 글을 씀). 그래서 `data/blog/blogs.json` 각 블로그 `adsense.inArticleLive`(지금 `false`)를 두고, `loadAdUnits`가 `live`를 돌려준다. 꺼져 있으면 ① `tech-run`은 광고 없이 발행하고 `adsSkipped`에 스위치 이유 ② `apply`/`apply-all --confirm`은 블로거에 보내지 않고 `ad-live-off`. 미리보기(`plan`·`render`·`apply` 확인 없이)는 스위치와 무관. **검사 1회 통과 뒤 메인이 `true`로 켠다.** 시험: `blog-tech-run` "광고 자리 3)", `blog-ad-slots` "7-live)".
  - **검사 통과 뒤 실제 반영(12/13 0시~1시, 메인)**: 검사 지적 0건 → `inArticleLive` 켬 → 가전 1편·영어 예약 1편 먼저 넣고 확인(블로거가 광고 스크립트를 지우지 않음·예약 상태와 시각 그대로) → `apply-all` 두 블로그 15편. 실제 화면(400px, 광고 받기 막음)에서 확인하다 **표와 표 밑 출처 줄(※) 사이에 광고가 끼는 것**을 찾음(표 18개 중 16개에 출처 줄) → `</table>` 뒤 경계를 이어지는 `※` 줄 다음으로 미룸(`TABLE_NOTE_RE`, 시험 `2-note)`) → 15편 다시 놓음(영어 ep27 a→b, ep37·ep38·ep36 a가 출처 줄 뒤로).
  - 결과로 영어 글은 대부분 1개가 되며, 1개짜리 글은 해시로 a·b·c가 고르게 돌아가 자리별 기록이 쌓인다. 이것이 정상이다(③ 11의 "2개 못 넣음"은 더는 멈춤 조건이 아니고 표로 보고만).

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: 이 길 안내, `scripts/blog/next-read.mjs`(묶음 2 장치 — 보호 구간 찾기 `protectedRanges`·`findBlockRanges`, 블로거 읽기·`PATCH` `applyNextRead` 539줄, 명령 줄 `main` 593줄 모양을 그대로 본뜬다), `scripts/blog/check-post.mjs`(537~584줄 `AD_SLOT_RE`·`checkEnglishAdSlotSafety`, 613줄 `checkEnglishPost`에서 부름, 502줄 `checkRenderedHtml`), `scripts/blog/tech-run.mjs`(899줄 `injectNextRead` 뒤 · 1009줄 `appendPost`), `scripts/blog/publish-post.mjs`(87줄 `renderPostHtml` — 쿠팡·대가 문구·출처 상자 모양), `scripts/blog/adsense-reports.mjs`(201줄 `collectAdSenseReports`, 31줄 `REPORT_METRICS`, 보고서 풀기 `parseAdSenseReport`), `data/blog/blogs.json`, `data/blog/drafts/*.json`·`data/blog/english-drafts/*.json`(실제 본문 구조), 시험 `scripts/tests/blog-check-post.test.mjs`(500~515줄)·`scripts/tests/blog-next-read.test.mjs`·`scripts/tests/blog-tech-run.test.mjs`.

**바꿀 파일**
1. 새 파일 `scripts/blog/ad-slots.mjs` — 내보내기:
   - `AD_SLOT_LETTERS = ['a','b','c']`, 깊이 목표·허용 범위, 글자 간격 상수(100·600), 개수 상한 상수(1500·700) — 숫자마다 `// allow-literal: 길 안내 ①` 주석.
   - `loadAdUnits(blog, projectDir)` → `blogs.json`에서 `{client, units: {a:{name, slot}, …}}`.
   - `pickAdLetters(topicId, count)` → 해시로 결정적 고르기(①).
   - `findAdBoundaries(html)` → `[{offset, depth, kind: 'h2'|'table'}]`(보호 구간 안·첫 `<h2>`보다 앞은 뺌).
   - `renderAdSlot({letter, unit, client, withLoader})` → 상자 HTML(①의 모양).
   - `removeAdSlots(html)` → `blog-ad-slot` 상자와 옛 `manual-adsense-slot` 표시를 지움(넣을 때 붙인 줄바꿈까지).
   - `injectAdSlots(html, {blog, topicId, units, letters})` → `{html, placed: [{letter, name, slot, depth}], skipped: [이유]}`. `letters`를 주면 그 글자로(다시 놓기), 안 주면 `pickAdLetters`. 넣기 전 `removeAdSlots`. 넣은 뒤 `checkAdSlotSafety`에 걸리는 광고는 빼고 이유를 `skipped`에.
   - `checkAdSlotSafety(html, {blog, units})` → 문제 `[{id, text}]`(① 안전 검사 ①~⑦). `units`가 없으면 번호 검사(⑥ 뒤 절반)는 건너뛴다.
   - `reflowAdSlots(html, {blog, topicId, units})` → 이미 광고 상자가 있으면 그 글자들로 지우고 다시 놓기, 없으면 그대로.
   - 명령 줄(next-read.mjs와 같은 모양): `plan --blog=tech|english --topic=<id>`(초안 파일 본문 또는 블로거 읽기만으로 고른 글자·깊이·가장 가까운 누르는 것까지 글자 수를 JSON 출력, 쓰기 없음) · `plan-all --blog`(기록에 `postId`가 있는 모든 글을 블로거에서 읽어 같은 표, 쓰기 없음) · `render --blog --topic`(초안 본문에 넣은 결과를 `output/blog/preview/<id>.ads.html`로, 검사 결과 출력) · `apply --blog --topic [--confirm]` · `apply-all --blog [--confirm]`(블로거에서 읽어 넣고 검사 통과 때만, `--confirm` 없으면 미리보기 파일과 바뀔 글자 수만, 있으면 `PATCH` `content`만 + 글 기록 `tech-posts.json`/`english-posts.json`에 `ads: {letters: [...], at: ISO}` 저장). **공개 글과 예약 글 모두** 대상(영어 ep38·ep36은 예약 상태로 블로거에 올라가 있음).
2. `scripts/blog/check-post.mjs` — `checkEnglishAdSlotSafety`는 `checkAdSlotSafety(html, {blog: 'english'})`를 부르는 얇은 껍데기로 바꾸되 기존 시험 4개(500~515줄)가 그대로 통과해야 한다(`AD_SLOT_RE`가 잡던 옛 표시·`en-adsense-slot`도 계속 광고 자리로 본다). 다른 검사 기준은 건드리지 않는다.
3. `scripts/blog/tech-run.mjs` — 899줄 이어 읽기 넣은 뒤 `injectAdSlots(html, {blog: 'tech', topicId, units})`로 광고를 놓는다. 광고 단위 설정을 못 읽거나 검사에 걸린 광고는 **그 광고만 빼고** 발행은 계속(이유는 실행 기록 새 칸 `adsSkipped`, `reasons`에 넣지 않음). `appendPost` 기록에 `ads: {letters, at}`(넣은 게 없으면 칸 없음). 미리보기 모드에서도 같은 HTML.
4. `scripts/blog/next-read.mjs` — `renderNextReadPreview`·`applyNextRead`에서 이어 읽기를 넣은 뒤 `reflowAdSlots`를 부르고, 검사 문제에 `checkAdSlotSafety` 결과를 더한다. 광고가 없는 글은 지금과 똑같이 동작(기존 시험 그대로 통과).
5. `scripts/blog/adsense-reports.mjs` — 기존 도메인 보고서는 그대로 두고 보고서 2개를 더 받는다: ㉮ `DOMAIN_NAME`+`AD_UNIT_NAME` ㉯ `DOMAIN_NAME`+`AD_FORMAT_NAME`. 지표는 `AD_REQUESTS`·`IMPRESSIONS`·`ACTIVE_VIEW_VIEWABILITY`·`ACTIVE_VIEW_MEASURABILITY`·`CLICKS`·`ESTIMATED_EARNINGS`·`IMPRESSIONS_RPM`. 결과 파일에 `byAdUnit`·`byAdFormat` 칸(값은 받은 그대로, 없는 값은 `null`). 추가 보고서가 API 오류를 내면 그 칸에 `{error}`만 남기고 기존 수집은 성공으로 끝낸다(지표·차원 조합이 거절되면 줄인 지표로 한 번만 다시 시도, 거절된 이름을 오류 글에 남김).
6. `data/blog/blogs.json` — `tech.adsense`·`english.adsense`에 `client`·`inArticleUnits` 추가. 다른 칸은 건드리지 않는다(들여쓰기·줄바꿈 유지).
7. 시험: 새 파일 `scripts/tests/blog-ad-slots.test.mjs`(③ 1~7, ③ 15) — `package.json`의 `test` 목록에는 메인이 넣는다, `scripts/tests/blog-tech-run.test.mjs`(③ 8), `scripts/tests/blog-next-read.test.mjs`(③ 9), 애드센스 수집 시험이 있는 파일(`scripts/tests/` 안에서 `adsense-reports` 찾기, ③ 10).

**건드리면 안 되는 파일**: 블로그 테마(`scripts/blog/tech-theme.css`·`english-theme.css`·`*-list-tidy.html`), `scripts/blog/check-post.mjs`의 다른 검사 기준, 쿠팡·대표 그림 파일, `data/blog/drafts`·`english-drafts`의 초안 파일(읽기만), `knowledge/workflow-map/discussions.json`·`knowledge/work-memos.json`·`knowledge/playbooks/blog-operations.md`(메인이 기록), 실제 블로거 글(읽기만), 지금 다른 대화가 고치는 파일(`scripts/hub-merge.mjs`·`scripts/hub-drip.mjs`·`scripts/youtube-analytics-server.mjs`·`scripts/loop-data-sync.mjs`·`data/youtube/` 전체 — 이미 다른 변경이 있음, 열지도 말 것).

## ③ 끝단 시험과 통과 기준
1. `pickAdLetters`: 같은 `topicId`는 늘 같은 값, 서로 다른 id 300개에서 2자리 조합 ab·ac·bc가 각각 60개 이상, 1자리일 때 a·b·c 각각 60개 이상.
2. `findAdBoundaries`: `<h2>` 앞·`</table>` 뒤만, 첫 `<h2>` 앞·보호 구간(영상·과외방·details·쿠팡·대가 문구·출처·이어 읽기) 안은 없음, 깊이는 0~1 사이 오름차순.
3. `injectAdSlots`: ① 2,000자 글에 정확히 2개, 깊이 범위 안 ② 1,000자 글 1개, 500자 글 0개 ③ 누르는 것(`<a>` 등)과 100자 미만인 경계는 고르지 않음 ④ 고른 글자가 안 들어가면 남은 글자로 대신, `placed`에 실제 글자 ⑤ 두 번 넣어도 상자 수 같음, `removeAdSlots` 하면 원래 본문과 글자 하나까지 같음 ⑥ 옛 `manual-adsense-slot` 표시가 사라짐 ⑦ 불러오기 스크립트는 1번, `push`는 `ins`마다 1번, `||` 들어 있음 ⑧ 가전 글엔 가전 번호만, 영어 글엔 영어 번호만.
4. `checkAdSlotSafety`: 숨김 4종·보호 구간 안·누르는 것 100자 미만·광고끼리 600자 미만·깊이 0.15 전·3개·다른 블로그 번호·`push` 없음 → 각각 문제 1건. 정상 → 0건.
5. 기존 `blog-check-post.test.mjs` 광고 시험 4개 그대로 통과(시험을 고치지 않는다).
6. `reflowAdSlots`: 광고 있는 글에 이어 읽기를 넣은 뒤 다시 놓으면 같은 글자, 검사 0건. 광고 없는 글은 그대로.
7. `apply`: 가짜 fetch로 ① `--confirm` 없으면 `PATCH` 0회 ② 있으면 1회, 보낸 `content`에서 광고 상자를 지우면 원래 본문과 같음, 기록에 `ads.letters` ③ 검사 실패면 `PATCH` 0회 ④ 예약 글도 대상.
8. `tech-run`(가짜 writer): 최종 HTML에 광고 2개·기록 `ads.letters` 2개 / 설정 없음 → 광고 0개·`adsSkipped`·발행 흐름 그대로 / 이어 읽기 블록과 광고가 100자 이상 떨어짐.
9. `next-read`: 광고가 있는 본문에 `apply`하면 이어 읽기와 광고 모두 들어가고 검사 0건.
10. 애드센스 수집: 가짜 fetch로 ㉮㉯ 칸이 채워짐 / ㉮가 오류면 `byAdUnit.error`만 남고 전체는 성공.
11. 실제 데이터(쓰기 없음): `node scripts/blog/ad-slots.mjs plan-all --blog=tech`와 `--blog=english` 출력 표 그대로 보고(15편 각각 고른 글자·깊이·누르는 것까지 글자 수). 못 넣은 글자가 있으면 이유와 함께.
12. 화면 시험: `render`로 영어 3편(ep27·ep36·ep22)·가전 2편(가장 짧은 cuisinart, 가장 긴 samsung-pay) 미리보기를 만들고, 크롬 창 없이(광고 받기 요청은 막고) 휴대폰 400px·PC 1400px로 연다. 이때 시험 장치 안에서만 `ins`를 높이 360px 회색 상자로 바꿔(파일은 안 바꿈) ① 본문 전체 높이 대비 광고 상자 합의 비율(400px) ② 광고와 가장 가까운 누르는 것의 실제 거리 px를 재서 보고한다. 기준: 비율 30% 이하, 거리 150px 이상. 사진 경로 보고.
13. 실제 수집 1회: 이 PC에 `.adsense-oauth-token.json`이 있으면 `node scripts/blog/adsense-reports.mjs collect`를 돌려 `byAdUnit`·`byAdFormat`이 오류 없이 채워지는지(광고를 아직 안 넣었으니 단위 줄이 없을 수 있음 — 그때는 빈 목록이 정상) 출력 그대로 보고. 토큰이 없거나 만료면 돌리지 말고 "확인 못 함"으로 보고.
14. `npm test` 실패 0(출력 끝 줄 그대로).
15. (설계 고침 ㉠㉡ 시험) ① 차례로 고르면 둘째가 600자를 못 채우지만 함께 고르면 2개가 들어가는 본문 → 2개 ② 뒤쪽 절반이 영상·과외방·접이식인 본문 → 경계·깊이·상한이 읽기 구간 기준, 영상·과외방 뒤에는 광고 없음 ③ 영상·접이식이 없는 본문은 고치기 전과 같은 결과(가전 기존 시험 그대로 통과) ④ 검사 ⑤⑥이 읽기 구간 기준으로 넣기와 같은 판정.

## ④ 멈추고 위 모델에 넘길 조건
- 12번 화면 시험에서 비율 30% 또는 거리 150px을 넘는 글이 나올 때(숫자를 스스로 바꾸지 말고 표만 보고). (12/12 설계 고침: "15편 중 3편 이상 2개 못 넣음"은 멈춤 조건에서 뺌 — ① 설계 고침 ㉡로 영어 글은 1개가 정상)
- 블로거 API `PATCH`가 `content`만으로 안 되고 다른 칸까지 보내야 할 것 같을 때, 또는 블로거가 글 속 `<script>`를 지우는 것 같은 근거가 보일 때.
- `checkRenderedHtml` 등 기존 검사가 광고 상자(`<script>`·`<ins>`)를 문제로 잡아 기준을 고쳐야만 통과할 때.
- 기존 시험(`blog-check-post`·`blog-next-read`·`blog-tech-run`)을 고쳐야만 통과할 때(기준을 낮추지 말고 멈춤).
- 애드센스 API가 `AD_UNIT_NAME`·`AD_FORMAT_NAME` 차원을 모두 거절할 때(대신 쓸 차원 이름을 오류 글과 함께 보고).
- 이 길 안내에 없는 파일을 바꿔야 할 때. 고치지 말고 무엇이 막혔는지만 보고한다.

## ⑤ 커밋 서명
- 구현 보조는 커밋하지 않는다. 메인(Opus)이 대조 뒤 커밋: 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-12-rev-1-reading-ad-slots.md` 줄과 구현 도장, 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. 새벽 자동 발행(`tech-run.mjs`)을 바꾸므로 커밋 전에 메인이 `node scripts/work-memo.mjs auto-test --zone=blog-auto` 시험 메모를 함께 담는다.

## ⑥ 상대 AI 기능 사실 확인
- 이번 구현은 클로드(메인 설계 + 보조 구현)만 한다. 제미나이가 영어 글을 손으로 발행할 때: 이어 읽기 `render` 다음 `node scripts/blog/ad-slots.mjs render --blog=english --topic=<id>`로 광고를 놓은 미리보기·검사 결과를 받아 그 HTML로 발행한다(메인이 반영 뒤 `blog-operations.md` 7절에 한 줄).
- 근거(12/12 확인): 콘텐츠 내 광고 단위 만들기·코드 붙이는 법, 글 시작에서 두 문단쯤 아래 권장, 여러 개면 광고 사이 내용을 충분히 둠 https://support.google.com/adsense/answer/9274522 · 광고 코드 수정·노출을 얻는 속임 방법 금지 https://support.google.com/adsense/answer/48182 · 2024년부터 노출 기준 지급(논의 2026-12-12-plan-blog-revenue-ads-learning 근거 칸). 휴대폰 150px·30%는 구글 공식 숫자를 빌린 **우리 기준**(가설 아님, 정책 원문 숫자는 아님)이라 화면 시험으로 실제 px를 잰다.
- 애드센스 API 차원 이름(`AD_UNIT_NAME`·`AD_FORMAT_NAME`)은 메인 기억이라 실제 호출(③ 13)로 확인한다.

## 지도에서 뽑은 것 (자동)
### B3 블로그 자동 발행
- 방식: 검수를 통과하면 무인 자동 발행
- 승인: 완전 자동 발행 (멈춤 상태면 즉시 중단)
- 규칙·참고: knowledge/playbooks/blog-operations.md
- 스크립트: scripts/blog/tech-run.mjs, scripts/blog/publish-post.mjs, scripts/blog/blogger-image-upload.mjs, scripts/blog/blogger-post-settings.mjs
- 데이터: 읽음 data/blog/tech-paused.json, data/blog/blogs.json · 씀 data/blog/tech-posts.json, data/blog/tech-runs.json
- 검사: 3편 버퍼 예약 발행 유지 / 비교표 직후 맥락형 제품 상자 배치(도입부 금지) 및 링크 0개 정보글 대가 문구 생략 / 멈춤 상태 시 즉시 중단(npm run blog-resume 승인 도장 전 재개 금지)
- 지키는 것: ② 구글·애드센스 계정 보호, ⑱ 대가 문구·광고 표시·쿠팡 이미지 금지, ㉑ 애드센스 보호

### E3 영어 블로그 발행·유튜브 연계
- 방식: AI가 발행하고 본문 영상 삽입·영상 설명란 링크로 유튜브와 연결
- 승인: 발행 기록 저장 · 본문에 우리 영상 삽입 · 새 롱폼은 복습 글 주소를 영상 설명란에 연결
- 규칙·참고: knowledge/playbooks/blog-operations.md
- 스크립트: scripts/blog/publish-post.mjs, scripts/blog/blogger-image-upload.mjs, scripts/blog/blogger-post-settings.mjs, scripts/blog/search-console.mjs
- 데이터: 읽음 data/blog/blogs.json, data/blog/english-drafts · 씀 data/blog/english-posts.json, data/blog/english-search-console.json, data/youtube/design-drawer.json
- 검사: 구글 서치 콘솔 실측(data/blog/english-search-console.json) 수집 / 본문 우리 영상 삽입 및 새 롱폼 설명란에 복습 글 주소 연결 / 지식서랍 E3 30일 이상 영어 복습 글 서치 콘솔 분리 검증
- 지키는 것: ㉑ 애드센스 보호

### B2-검수 발행 전 2중 검수
- 방식: 무인 자동 규칙 검사 + 독자 눈 검수
- 승인: 자동 규칙 검사(3연속 실패 시 자동 멈춤) + 독자 눈 검수
- 규칙·참고: knowledge/playbooks/blog-operations.md
- 스크립트: scripts/blog/check-post.mjs, scripts/blog/reader-review.mjs
- 데이터: 읽음 data/blog/drafts, data/blog/tech-posts.json · 씀 data/blog/tech-paused.json
- 검사: 핵심 주 검색어 중복(자기 잠식) 차단 / 고정 대분류 라벨(4종·1~2개)·메타 150바이트 판박이 차단·제목 길이·대형 가전 소품 미스매치 차단 / 금지어·조건부 대가성 문구·쿠팡 이미지 금지·공식 출처 1:1 대조 / 같은 갈래 내부 링크 존재·개수 검사 / AI 티 71규칙 바닥선 검사 / 3연속 실패 시 자동 발행 즉시 멈춤 / 독자 눈 1회 검수 (reader-review) … 외 1개
- 지키는 것: ③ 경험·일화·댓글 날조 금지, ⑪ 학술 전문용어 금지, ⑱ 대가 문구·광고 표시·쿠팡 이미지 금지, ⑲ 공식 출처 1:1 대조, ⑳ 주 검색어 중복·위험 주제 차단, ㉒ AI 티·독자 눈 1회 검수

### E2-검수 영어 블로그 2중 검수
- 방식: 자동 바닥선 검사 + 독자 눈 검수
- 승인: 자동 바닥선 검사 + 독자 눈 검수 통과 시 발행
- 규칙·참고: knowledge/playbooks/blog-operations.md
- 스크립트: scripts/blog/check-post.mjs, scripts/blog/reader-review.mjs
- 데이터: 읽음 data/blog/english-drafts · 씀 없음
- 검사: 학술 전문용어·금지어·고정 대분류 라벨(3종·1~2개)·메타 판박이 차단 / AI 티 71규칙 바닥선 검사 / 100% 발음 원리·따뜻한 종이 도해 대표 그림·원본 유튜브 영상 링크·하단 미니 과외방 확인 / 영어 수동 애드센스 슬롯 영상·버튼 이격 및 숨김 금지 자동 검사(안전선 21) / 독자 눈 검수 (reader-review)
- 지키는 것: ① 3060 국내파 고정, ⑪ 학술 전문용어 금지, ㉒ AI 티·독자 눈 1회 검수

### B4 구글 색인·쿠팡 실적 수집
- 방식: 무인 실행 때마다 자동 수집
- 승인: 실측 수집 후 아침 브리핑과 B1 주제 선정에 반영
- 규칙·참고: knowledge/playbooks/blog-operations.md
- 스크립트: scripts/blog/search-console.mjs, scripts/blog/coupang-reports.mjs, scripts/blog/adsense-reports.mjs, scripts/blog/blog-status.mjs
- 데이터: 읽음 data/blog/tech-posts.json · 씀 data/blog/search-console.json, data/blog/english-search-console.json, output/blog/private/coupang-reports.json, output/blog/private/adsense-reports.json, data/youtube/design-drawer.json
- 검사: 구글 서치 콘솔·쿠팡·애드센스 통합 Effective Page RPM 정산 → 아침 브리핑·B1 주제 선정 반영 / 지식서랍 B4 30일 이상 발행 글 서치 콘솔 분리 검증(30일 미만 대기 보호)
- 지키는 것: 없음
