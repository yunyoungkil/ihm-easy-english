# 길 안내 한 장 · 묶음 2 다음 글 연결 문장(이어 읽기) 시험 장치

- 논의: 2026-12-12-plan-blog-revenue-ads-learning
- 단계: B2, E2, B2_REVIEW, E2_REVIEW
- 만든 때: 2026-12-12
- 도장: 2026-12-12-rev-2-next-read-cta.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 왜(대표님 뜻, 논의 묶음 2): 두 블로그 모두 읽는 동안 광고가 0개이고, 자동 광고는 **다른 글로 넘어갈 때만 뜨는 전면 광고** 1개뿐이다(12/12 실측). 독자가 관련 글로 넘어가게 하면 더 읽고 전면 광고도 뜬다. 한 가지 문장으로 고정하지 않고 **연결 문장 종류 3가지를 글마다 바꿔 달아** 어느 종류가 잘 넘기는지 기록한다(성적 판정·자동 기울기는 묶음 4, 이번엔 고르게 뽑고 기록만).
- 연결 문장 종류(`variant`) 3개, 이름 고정: `curious`(궁금증형: 다음 글이 풀어 주는 질문), `next-problem`(이어지는 문제형: 이 글 다음에 흔히 막히는 일), `summary`(한 줄 요약형: 다음 글 핵심을 한 줄로).
- **문장은 코드가 틀로 찍지 않는다**(탈템플릿 원칙). 본문 속 이어 읽기 문장은 글을 쓰는 AI가 주어진 후보 글과 종류에 맞춰 직접 쓰고(초안 JSON 칸 `nextRead`), 코드는 고르기·검사·그리기·기록만 한다. 문장이 없거나 검사에 걸리면 **본문 속 문장은 빼고 글 끝 목록(제목 링크)만** 넣는다(발행을 막지 않음). 글 끝 목록 머리글은 `이어서 읽을 글` 한 가지(길 안내 표지라 고정 허용).
- 정책 안전선(애드센스 = 유튜브와 같은 계정): ① 연결 블록 안에 '광고'라는 말, 광고를 보거나 누르라는 말 금지 ② 한 글을 여러 페이지로 쪼개는 표현 금지(다음 페이지·2페이지·(계속)·계속됩니다 등) ③ 링크는 **같은 블로그의 이미 공개된 다른 글**만(자기 자신·예약 전·다른 블로그·바깥 주소 금지) ④ 본문 속 문장 최대 2개, 글 끝 목록 2~3개.
- 넘어간 기록 표시: 링크 주소 끝에 조각 표시 `#nr-<variant>-in`(본문 속) / `#nr-<variant>-end`(글 끝). 물음표 붙는 주소(`?from=`)는 검색에 중복 주소가 생길 수 있어 쓰지 않는다. 이 표시가 Clarity에 실제로 잡히는지는 묶음 3 설치 뒤 시험(가설).
- 고르기: 같은 묶음(`cluster`) 공개 글 먼저, 모자라면 최근 공개 글. 공개 판정은 가전 `isPostLive`(write-tech-post.mjs 140줄), 영어는 `status`가 `live`이거나 `scheduled`인데 `scheduledAt`이 지난 글. 종류 고르기는 `topicId` 해시로 3개 중 하나(같은 글은 늘 같은 종류, 많은 글에서 고르게).
- 위치: 본문 속 문장은 **첫 번째 `<h2>` 묶음이 끝난 뒤, 두 번째 `<h2>` 바로 앞**(두 번째 `<h2>`가 없으면 넣지 않음). 영상(`en-video-wrap`)·미니 과외방(`en-study-room`)·접이식(`<details>`)·쿠팡 상품 상자 안에는 절대 넣지 않는다. 글 끝 목록은 본문 맨 끝(가전은 `참고 자료` 묶음 바로 앞). 같은 글에 다시 넣으면 기존 연결 블록(클래스 `next-read-inline`·`next-read`)을 바꿔치기(두 번 쌓이지 않게).
- 모양은 글 HTML 안의 짧은 인라인 스타일로만(블로그 테마 파일은 안 바꿈 — 테마는 블로거 화면에서 손으로 올려야 해서). 글자 16px 이상, 링크 사이 세로 간격 12px 이상(휴대폰에서 잘못 누르지 않게).
- 묶음 1(광고 자리)과 맞물림: 연결 링크는 '누르는 곳'이다. 나중 묶음 1이 광고를 연결 블록에서 150px 이상 떼도록 클래스 이름 `next-read-inline`·`next-read`를 바꾸지 않는다.
- 실제 블로그에는 이번에 아무것도 올리지 않는다. 이미 공개된 글 고치기(`apply`)는 만들되 **기본은 미리보기만**, 실제 반영은 `--confirm`이 있을 때만이고 구현 보조는 실행하지 않는다(검수 1회 뒤 메인이 실행).
- 공통 규칙 0번 2항: `scripts/` 수정 → `npm test`. 실패는 실패로 보고. 구현 보조는 커밋·`git add` 하지 않는다. 성과 숫자를 손으로 쓰지 않는다(기록 칸은 실제 값 또는 빈칸).
- **검수 반영(12/12, 검사 결과 `…review.md` 지적 2건 · 둘 다 설계 탓)**: ① 연결 문장도 본문과 같은 글 검사(써 본 척·금지어·AI 티 71규칙)를 한 줄씩 거친다 — `check-post.mjs` 새 내보내기 `checkReaderLine`(기존 검사 기준은 그대로, 입력만 한 줄), `next-read.mjs` `screenNextReadLines`·`buildCheckedNextReadBlocks`(걸린 문장만 빼고 발행 계속, `render`·`apply`·`tech-run` 모두 이 길), 독자 눈 검수 지시문(`reader-review.mjs`)에 연결 문장 줄 추가. ② `package.json` 시험 목록에 `blog-next-read.test.mjs`(+ 11/27부터 빠져 있던 `blog-post-settings.test.mjs`) 추가 — 이제 저장소 시험 파일 140개 전부가 목록에 있다.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**읽을 파일**: 이 길 안내, `scripts/blog/publish-post.mjs`(`renderPostHtml` 87줄, `injectProductSectionContextually` 62줄, `publishToBlogger` 140줄 — 블로거 API 부르는 모양), `scripts/blog/tech-run.mjs`(초안 쓰기 631줄 `buildWriterPrompt` 호출, `evaluateDraft` 654줄 근처, 최종 그리기 866줄 `renderPostHtml(draft, {productLink, hero})`, 기록 974줄 `appendPost`), `scripts/blog/write-tech-post.mjs`(`buildWriterPrompt` 365줄, `isPostLive` 140줄), `scripts/blog/prompts/tech-post.md`(초안 JSON 칸 설명), `scripts/blog/check-post.mjs`(`checkTechPost` 266줄, `checkRenderedHtml` 502줄, `checkEnglishAdSlotSafety` 546줄 — 검사 모양 참고, `checkEnglishPost` 586줄), `scripts/blog/google-auth.mjs`(`getBlogAccessToken`), `data/blog/tech-posts.json`·`data/blog/english-posts.json`·`data/blog/blogs.json`(블로그 ID·주소), `data/blog/english-drafts/ep27-s-ending.json`(영어 본문 모양), 시험 모양: `scripts/tests/blog-tech-run.test.mjs`·`scripts/tests/blog-check-post.test.mjs`·`scripts/tests/blog-write-publish.test.mjs`.

**바꿀 파일**
1. 새 파일 `scripts/blog/next-read.mjs` — 내보내기:
   - `NEXT_READ_VARIANTS = ['curious','next-problem','summary']`
   - `pickNextReadCandidates({blog, topicId, posts, now, max = 3})` → 공개된 다른 글 최대 3개 `[{topicId, title, url, description, cluster}]`(같은 `cluster` 먼저, 나머지는 공개일 최근순).
   - `pickVariant(topicId)` → 해시로 3개 중 하나(결정적).
   - `buildNextReadPromptSection({candidates, variant})` → 글 쓰는 AI에게 줄 짧은 지시(한국어): 후보 글 제목·주소·요약, 종류 설명 1줄, "`nextRead` 칸에 `[{topicId, line}]` 1~2개, 후보 밖 글 금지, '광고'·페이지 쪼개기 표현 금지, 링크 글은 쓰지 말고 문장만"이라는 출력 규칙.
   - `renderNextRead({inline: [{url, title, line}], end: [{url, title, description}], variant})` → `{inlineHtml, endHtml}`. 본문 속: `<p class="next-read-inline" style="…">{line} <a href="{url}#nr-{variant}-in">{title}</a></p>`. 글 끝: `<section class="next-read" style="…"><div class="next-read-title" role="heading" aria-level="2" style="…">이어서 읽을 글</div><ul>…<li><a href="{url}#nr-{variant}-end">{title}</a></li>…</ul></section>`. 모든 글자는 이스케이프. (12/12 메인 대조 때 바꿈: 처음 설계는 `<h2>`였는데 가전 테마가 본문 `<h2>`마다 번호 배지를 붙여 400px 사진에서 "07 이어서 읽을 글"로 본문 단계처럼 보였다. `<p>`는 두 테마가 글자 크기를 `!important`로 덮어 제목 역할 `div`로 함.)
   - `injectNextRead(bodyHtml, {inlineHtml, endHtml})` → 위 ①의 위치 규칙대로 넣은 새 HTML(기존 연결 블록은 먼저 지움, 멱등).
   - `checkNextReadSafety(html, {blogHost, liveUrls, selfUrl})` → 문제 목록 `[{id, text}]`(① 정책 안전선 ①~④ + 표시 모양 `#nr-(curious|next-problem|summary)-(in|end)` + 바깥 주소). `liveUrls`가 비면 공개 여부 검사는 건너뛰고 나머지는 본다.
   - 명령 줄(파일 끝 `if (import.meta.url === pathToFileURL(process.argv[1]).href)` 모양, 다른 블로그 스크립트와 같게):
     - `plan --blog=tech|english --topic=<id>` → 후보·종류·프롬프트 조각을 JSON으로 출력(쓰기 없음).
     - `render --blog --topic --lines=<json 파일>` → 그 글 본문(영어는 `english-drafts/<id>.json`의 `bodyHtml`, 가전은 `data/blog/drafts/<id>.json`이 있으면 그것, 없으면 블로거에서 읽기만)에 넣은 결과를 `output/blog/preview/<id>.next-read.html`로 저장하고 검사 결과 출력(쓰기는 미리보기 파일뿐).
     - `apply --blog --topic --lines=<json 파일> [--confirm]` → 공개 글을 블로거에서 읽어 넣고 검사 통과 시: `--confirm` 없으면 미리보기 파일과 바뀔 글자 수만 출력, 있으면 블로거 API `PATCH /blogs/{blogId}/posts/{postId}`로 `content`만 바꾸고 글 기록(`tech-posts.json`/`english-posts.json`)에 `nextRead` 칸 저장. **구현 보조는 `--confirm`을 실행하지 않는다**(가짜 fetch 시험만).
2. `scripts/blog/write-tech-post.mjs` — `buildWriterPrompt`에 선택 인자 `nextRead`(`{candidates, variant}`)를 받아 있으면 `buildNextReadPromptSection` 글을 프롬프트에 덧붙인다(없으면 지금과 똑같은 프롬프트 — 기존 시험이 그대로 통과해야 함).
3. `scripts/blog/prompts/tech-post.md` — 초안 JSON 칸 설명에 선택 칸 `nextRead: [{topicId, line}]` 한 줄 추가("프롬프트에 이어 읽기 후보가 있을 때만").
4. `scripts/blog/tech-run.mjs` — 글 쓰기 전에 `pickNextReadCandidates`·`pickVariant`로 후보·종류를 정해 `buildWriterPrompt(..., {nextRead})`에 넘긴다(후보 0개면 넘기지 않음). 최종 그리기(866줄) 뒤에 `injectNextRead`로 넣고(초안 `nextRead` 중 후보 안 글·검사 통과 문장만 본문 속에, 글 끝 목록은 후보 2~3개 — 후보가 2개 미만이면 글 끝 목록 생략), `checkNextReadSafety`에 걸리면 **연결 블록만 빼고** 발행은 계속(이유를 실행 기록 `reasons`가 아닌 새 칸 `nextReadSkipped`에 남김). `appendPost` 기록에 `nextRead: {variant, inline: [topicId…], end: [topicId…]}`(넣은 게 없으면 칸 없음). 미리보기 모드에서도 같은 HTML이 나와야 한다.
5. `scripts/blog/publish-post.mjs` — 바꿀 필요가 없으면 바꾸지 않는다. `renderPostHtml`에 옵션을 더하는 쪽이 더 간단하면 선택 인자 `nextRead`만 더하고 없으면 지금과 같은 출력.
6. `data/blog/english-posts.json` — 공개·예약 7편에 `cluster` 칸 추가(값 고정): ep22-ed-ending·ep27-s-ending → `끝소리`, ep21-flap-t·ep18-silent-consonants·ep37-listen-frozen-questions → `소리 변화·듣기`, ep38-long-words-beats·ep36-loanword-pronunciation → `박자·강세`. 다른 칸은 건드리지 않는다(CRLF·들여쓰기 유지).
7. `data/blog/tech-posts.json` — `cluster`가 빈 2편만 채운다: magsafe-wallet-transit-card-not-read → `휴대폰 결제·교통카드·액세서리`, iphone-samsung-tv-mirroring-not-working → `휴대폰·TV 연결`. 다른 칸은 건드리지 않는다.
8. 시험: 새 파일 `scripts/tests/blog-next-read.test.mjs`(아래 ③ 1~6), `scripts/tests/blog-tech-run.test.mjs`(③ 7, 가짜 writer·가짜 fetch로).

**건드리면 안 되는 파일**: 블로그 테마(`scripts/blog/tech-theme.css`·`english-theme.css`·`*-list-tidy.html`), `scripts/blog/check-post.mjs`의 기존 검사 기준(새 검사는 `next-read.mjs`에), 쿠팡·대표 그림·애드센스 관련 파일, `knowledge/workflow-map/discussions.json`(메인이 기록), `knowledge/work-memos.json`(메인이 기록), 실제 블로거 글(읽기만), `.blogger-oauth-token.json`(읽기만, 출력 금지).

## ③ 끝단 시험과 통과 기준
1. `pickNextReadCandidates`: 자기 자신·`scheduledAt`이 미래인 글·다른 블로그 글 제외, 같은 `cluster` 먼저, 최대 3개, 후보 0개면 빈 배열.
2. `pickVariant`: 같은 `topicId`는 늘 같은 값, 서로 다른 id 300개에서 세 값이 각각 60개 이상.
3. `renderNextRead`: 표시 `#nr-<variant>-in/-end` 정확, 제목·문장의 `<`·`"` 이스케이프, 글 끝 머리글 `이어서 읽을 글`.
4. `injectNextRead`: ① 두 번째 `<h2>` 바로 앞에 들어감 ② `<h2>`가 1개뿐이면 본문 속 문장 없음 ③ 영상·미니 과외방·`<details>`·쿠팡 상품 상자 안에 안 들어감(그 상자가 두 번째 `<h2>` 바로 앞에 있으면 그 상자 뒤로) ④ 가전 `참고 자료` 묶음 바로 앞에 글 끝 목록 ⑤ 두 번 넣어도 블록이 하나씩(멱등).
5. `checkNextReadSafety`: '광고' 들어간 문장, `다음 페이지`·`2페이지`·`(계속)`, 바깥 주소, 다른 블로그 주소, 자기 자신, 공개 안 된 주소, 본문 속 3개, 표시 모양 틀림 → 각각 문제 1건. 정상 블록 → 0건.
6. `apply`: 가짜 fetch로 ① `--confirm` 없으면 PATCH 호출 0회 ② 있으면 PATCH 1회, 보낸 `content`에 블록 1개씩, 원래 본문의 나머지 글자는 그대로 ③ 검사 실패면 PATCH 0회.
7. `tech-run`(가짜 writer): 초안에 올바른 `nextRead` → 최종 HTML에 본문 속 1~2개 + 글 끝 목록, 기록에 `nextRead.variant`. 초안에 `nextRead` 없음 → 글 끝 목록만. 초안 문장에 '광고' → 본문 속 문장 빠지고 `nextReadSkipped` 기록, 발행 흐름은 그대로 `ok`. 후보 0개 → 프롬프트에 이어 읽기 조각 없음(기존 프롬프트와 같음).
8. 실제 데이터 미리보기(쓰기 없음): `node scripts/blog/next-read.mjs plan --blog=english --topic=ep27-s-ending`와 `--blog=tech --topic=power-bank-in-flight-rules-wh-check` 출력 그대로 보고. 같은 묶음 후보가 먼저 나와야 한다(ep27 → ep22).
9. 화면 확인: 메인이 쓴 시험 문장 파일 없이 `render`에 문장 없는 빈 목록(`[]`)을 줘 글 끝 목록만 넣은 미리보기 2개(영어 ep27·가전 1편)를 만들고, 크롬 화면 없이 400px·1400px로 열어 글 끝 목록이 보이고 다른 요소와 겹치지 않는지 확인(사진 경로 보고, 광고 받기 요청은 막고 연다).
10. `npm test` 실패 0. 대시보드 서버 코드는 안 건드리므로 화면 검사는 커밋 검사에 맡긴다.

## ④ 멈추고 위 모델에 넘길 조건
- 블로거 API로 글 `content`만 바꾸는 방법이 PATCH로 안 되고 다른 칸(제목·라벨·주소)까지 같이 보내야 할 것 같을 때.
- `tech-run.mjs`에 넣으면 기존 `blog-tech-run.test.mjs` 시험이 깨지는데, 시험을 고쳐야만 통과할 때(기준을 낮추지 말고 멈춤).
- 영어 본문 구조가 ①의 위치 규칙(두 번째 `<h2>`)과 맞지 않아 다른 위치 기준이 필요할 때.
- 공개 판정·후보 고르기에 `cluster` 말고 다른 정보가 필요할 때.
- 이 길 안내에 없는 파일을 바꿔야 할 때. 고치지 말고 무엇이 막혔는지만 보고한다.

## ⑤ 커밋 서명
- 구현 보조는 커밋하지 않는다. 메인(Opus)이 대조 뒤 커밋: 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-12-rev-2-next-read-cta.md` 줄과 구현 도장, 끝에 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. 새벽 자동 발행(`tech-run.mjs`)을 바꾸므로 커밋 전에 메인이 `node scripts/work-memo.mjs auto-test --zone=blog-auto` 시험 메모를 함께 담는다.

## ⑥ 상대 AI 기능 사실 확인
- 이번 일은 클로드(메인 설계 + 보조 구현)만 한다. 제미나이가 이어받을 경우: 영어 글은 제미나이가 손으로 발행해 왔으므로(12/10 커밋 `0bcf097b`), 영어 새 글을 쓸 때 `node scripts/blog/next-read.mjs plan --blog=english --topic=<id>`로 후보·종류를 받아 초안에 `nextRead` 문장을 쓰고 `render`로 미리보기 → 발행 흐름에 넣는다. 이 사용법은 메인이 반영 뒤 `knowledge/playbooks/blog-operations.md` 영어 절에 한 줄로 적는다.
- 애드센스 정책 근거(12/12 웹 확인): 광고 코드 수정·노출을 얻는 속임 방법 금지 https://support.google.com/adsense/answer/48182 · 전면 광고는 같은 사이트 안 링크를 눌러 넘어갈 때 뜸, 빈도 기본 10분 https://support.google.com/adsense/answer/16853623 · 이어 읽기 효과는 연결이 약한 곳일수록 크다(아레프스 통제 시험) https://ahrefs.com/blog/related-posts-seo/

## 지도에서 뽑은 것 (자동)
### B2 블로그 초안·대표 이미지 작성
- 방식: 월·수·금 무인 자동 작성(작업 예약 IHM-Blog-Tech-Writer)
- 승인: 초안·쿠팡 링크·대표 이미지 생성 후 B2-검수로 전달
- 규칙·참고: scripts/blog/prompts/tech-post.md, knowledge/playbooks/blog-operations.md, scripts/blog/tech-theme.css, scripts/blog/tech-list-tidy.html, data/blog/benchmarks/2026-11-28-summary.md
- 스크립트: scripts/blog/write-tech-post.mjs, scripts/blog/benchmark-summary.mjs, scripts/blog/top-posts-gaps.mjs, scripts/pillar1-keywords.mjs, scripts/blog/hero-image.mjs, scripts/blog/hero-stage.mjs, scripts/blog/coupang-partners.mjs
- 데이터: 읽음 data/blog/tech-queue.json, data/blog/tech-posts.json, data/blog/naver-trends-cache.json, data/blog/naver-hub-usage.json, data/blog/top-posts-gaps.json, data/youtube/design-drawer.json · 씀 data/blog/drafts
- 검사: 제조사 공식 출처 1:1 프로그램 대조 / 쿠팡 이미지 금지·조건부 공정위 대가 문구(링크 1개 이상 필수)·광고 속성 포함 / 11/28 블로그 벤치마크 요약·키워드·서브 롱테일 브리프 참고 / 상위 글 2층 광고 거름망(껍데기 광고 제외·정보+제휴 보존·원문 저장 0) / 가전 대표 그림 실물 다큐 매체 경계 및 두 블로그 교차 해시 중복 차단 / 지식서랍 B2 4기준 자동 선별 및 발행 기록(knowledgeCardIds) 연결
- 지키는 것: ⑦ 돈 드는 호출은 원화 견적 먼저, ⑳ 주 검색어 중복·위험 주제 차단

### E2 영어 복습 글·미니 과외방 작성
- 방식: AI가 복습 글·이미지를 씀
- 승인: 초안·대표 이미지 생성 후 E2-검수로 전달
- 규칙·참고: knowledge/playbooks/blog-operations.md, scripts/blog/english-theme.css, scripts/blog/english-list-tidy.html
- 스크립트: scripts/pillar1-keywords.mjs, scripts/blog/hero-image.mjs, scripts/blog/hero-stage.mjs
- 데이터: 읽음 data/blog/english-drafts, data/blog/english-posts.json, data/youtube/design-drawer.json · 씀 data/blog/english-drafts
- 검사: 100% 발음 원리 통일·하단 미니 과외방 구성 / 영상·버튼 근처 광고 금지(애드센스 보호) / 지식서랍 E2 자동 선별·사전 차단(억지 적용 금지)
- 지키는 것: 없음

### B2-검수 발행 전 2중 검수
- 방식: 무인 자동 규칙 검사 + 독자 눈 검수
- 승인: 자동 규칙 검사(3연속 실패 시 자동 멈춤) + 독자 눈 검수
- 규칙·참고: knowledge/playbooks/blog-operations.md
- 스크립트: scripts/blog/check-post.mjs, scripts/blog/reader-review.mjs
- 데이터: 읽음 data/blog/drafts, data/blog/tech-posts.json · 씀 data/blog/tech-paused.json
- 검사: 핵심 주 검색어 중복(자기 잠식) 차단 / 고정 대분류 라벨(4종·1~2개)·메타 150바이트 판박이 차단·제목 길이·대형 가전 소품 미스매치 차단 / 금지어·조건부 대가성 문구·쿠팡 이미지 금지·공식 출처 1:1 대조 / 같은 갈래 내부 링크 존재·개수 검사 / AI 티 71규칙 바닥선 검사 / 3연속 실패 시 자동 발행 즉시 멈춤 / 독자 눈 1회 검수 (reader-review) / 지식서랍 참조 사전 차단(checkBlogKnowledgeRefs: 단계 불일치·직전 3편 중복·보류 차단)
- 지키는 것: ③ 경험·일화·댓글 날조 금지, ⑪ 학술 전문용어 금지, ⑱ 대가 문구·광고 표시·쿠팡 이미지 금지, ⑲ 공식 출처 1:1 대조, ⑳ 주 검색어 중복·위험 주제 차단, ㉒ AI 티·독자 눈 1회 검수

### E2-검수 영어 블로그 2중 검수
- 방식: 자동 바닥선 검사 + 독자 눈 검수
- 승인: 자동 바닥선 검사 + 독자 눈 검수 통과 시 발행
- 규칙·참고: knowledge/playbooks/blog-operations.md
- 스크립트: scripts/blog/check-post.mjs, scripts/blog/reader-review.mjs
- 데이터: 읽음 data/blog/english-drafts · 씀 없음
- 검사: 학술 전문용어·금지어·고정 대분류 라벨(3종·1~2개)·메타 판박이 차단 / AI 티 71규칙 바닥선 검사 / 100% 발음 원리·따뜻한 종이 도해 대표 그림·원본 유튜브 영상 링크·하단 미니 과외방 확인 / 영어 수동 애드센스 슬롯 영상·버튼 이격 및 숨김 금지 자동 검사(안전선 21) / 독자 눈 검수 (reader-review)
- 지키는 것: ① 3060 국내파 고정, ⑪ 학술 전문용어 금지, ㉒ AI 티·독자 눈 1회 검수
