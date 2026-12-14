# 길 안내 한 장 · 기획 리스트 통합 허브 묶음 1~2: 4채널 발행 달력·업로드 패키지·성적표를 기획 리스트 한 탭으로 (8탭→6탭)

- 논의: 2026-12-14-plan-unified-planning-hub-and-auto-picks
- 단계: Y2, Y5, Y6
- 만든 때: 2026-12-14
- 도장: 2026-12-14-planning-hub-merge.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 대표님 결정(12/14 23시): 논의 `2026-12-14-plan-unified-planning-hub-and-auto-picks`의 묶음 1~2만 한다. 묶음 3(매일 추천 후보)은 하지 않는다.
- 성과 숫자 진실성: 없는 값은 빈칸·"없음"으로 두고 임의 숫자·기본값으로 채우지 않는다(`x || 100` 금지). 쇼츠 판정은 `video.format`만 쓴다.
- 자동 업로드는 `decideNextUpload` 단일 경로 그대로. 발행 규칙·업로드 서버 통로(`/api/schedule/*`)의 동작은 바꾸지 않는다(화면 위치만 옮김).
- 대시보드 인라인 문자열은 `${JSON.stringify(변수)}`만, 인라인 onclick 금지(`id`/`data-*` + 위임 처리기). 복사 버튼은 기존 `.btn-copy-text`(`data-text`=encodeURIComponent 글)을 쓴다.
- 서버 파일(9,656줄)을 더 키우지 않게 새 집계는 새 모듈 `scripts/publish-calendar.mjs`에 둔다. 비교 시트 본문은 서랍에 넣지 않는다(기존 새 창 링크 유지).
- 쉬운 한국어 화면 글(영문 개발 용어 금지).

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**코드 지도(메인 사전 조사, 줄 번호는 12/14 기준)** — S=`scripts/youtube-analytics-server.mjs`, PB=`scripts/planning-board.mjs`
- 기획 탭: S:2644-2653 상태 변수, S:3710-3741 거르기, S:3743-3888 `renderPlanningDetailDrawer`, S:3890-4097 `renderPlanningTab`, S:4099-4190 `bindPlanningEvents`(누를 때마다 `renderCurrentTab()`으로 탭 전체를 다시 그림). API GET `/api/planning-board` S:8729 → PB `buildPlanningBoard`(330-1048).
- 에피소드 탭: S:5822-5927 `renderEpisodesTab`, S:5929-6075 `renderSchedulePanelHtml`, S:6077-6226 `loadAndBindSchedulePanel`(GET `/api/schedule/queue`는 유튜브 토큰·채널 확인을 함), S:6228-6257 `bindEpisodeEvents`, S:6263-6405 `openEpisodeInspectorModal`(패키지 창). 전체 관제 배너(S:3149-3215)·전역 `.btn-inspect-pkg` 처리기(S:2933-2940)·SSE `schedule-updated`(S:7690-7697)가 이 함수들을 빌려 쓴다 → **지우지 말 것**.
- 성적표 탭: S:5673-5778 `renderBenchmarkTab`, S:5780-5795 `bindBenchmarkEvents`. 실제 데이터에 없는 칸(`verdict·reason·hasSources·audience`)을 읽어 늘 '대기'로 보임(메모 bug-20261214-9).
- 탭 버튼: 막대 S:2553-2576, 알약 S:2602-2609, switch S:3035-3080(옛 이름 넘기기 선례 `case 'tab-outlier'` S:3058), 마지막 탭 기억 localStorage `ihm_active_tab`(S:2703-2705, 2824), S:7703 `shouldRefreshTab`.
- 일정 데이터: 유튜브 `data/youtube/catalog.json` `videos[].scheduledPublishAt`·`publishedAt`·`privacyStatus`·`format` / 가전 `data/blog/tech-posts.json` `scheduledAt`·`date`·`status`·`title`·`url`, 규칙 `scripts/blog/tech-run.mjs:43-87`(`WRITING_WEEKDAYS`·`DEFAULT_PUBLISH_HOUR_KST`·`computeNextPublishSlot`) / 영어 `data/blog/english-posts.json` `status`·`scheduledAt` / 커뮤니티 `data/youtube/community-posts.json` `posts[]`(**실제 공개 목표는 `targetPublishDate`, `scheduledAt`은 예약을 기록한 시각**) / 유튜브 규칙 `data/youtube/publish-rules.json`.
- 성적: `data/youtube/episode-ledger.json` `rows[]`의 `results`·`verdicts{planning,twoAxis,disagree,unified}`·`diagnosis`·`ingredients.sourcesFromBrief{competitors,audience}`. PB:435-469 `buildYoutubeOutcome`은 지금 `results`·`diagnosis`만 읽음.

**②.1 묶음 1-1 · 4채널 통합 발행 달력 (새 `scripts/publish-calendar.mjs`)**
- `export function buildPublishCalendar(projectDir, {now = new Date(), pastDays = 14, futureDays = 45} = {})` → `{generatedAt, windowStart, windowEnd, entries:[…], rules:{youtube:{autoUploadEnabled, publishTimeKst, allowedDaysOfWeek}|null, tech:{writingWeekdays, publishHourKst, nextPublishSlot}|null}, missingSources:[…]}`. 기간 기본값에는 `// allow-literal:` 주석.
- `entries` 한 줄: `{at(ISO, KST 기준 정렬), dateKst('YYYY-MM-DD'), channel('youtube-longform'|'youtube-shorts'|'tech-blog'|'english-blog'|'community'), channelLabel, status('scheduled'|'published'), title, planKey(기획 리스트 항목 key와 같은 규칙으로 만들 수 있으면, 아니면 null), url|null, source(읽은 파일 경로)}`. 시각 오름차순.
- 유튜브: 예약은 `scheduledPublishAt`, 공개는 `publishedAt`. 롱폼/쇼츠는 `format`만으로 가른다. 가전·영어: 미래 `scheduledAt`은 scheduled, 지난 것은 published. 커뮤니티: `targetPublishDate` 기준, 영상에 안 묶인 단독 글도 넣는다(지금 기획 리스트에서 빠지는 5건).
- 파일이 없거나 깨지면 그 채널만 빼고 `missingSources`에 경로를 적는다(던지지 않음). 규칙 값은 파일·모듈에 있는 것만(`tech-run.mjs` 맨 위 import가 무거운 모듈(playwright·googleapis 등)을 부르면 그 모듈을 import하지 말고 `tech` 규칙은 null).
- PB `buildPlanningBoard` 응답에 `calendar: buildPublishCalendar(projectDir, {now})` 칸을 더한다(같은 GET 한 번으로 받음).
- PB 고칠 것: 가전 항목 `scheduledAt: null` 고정(PB:822)을 실제 `scheduledAt`으로, 미래 예약 글을 '공개 완료'로 보던 것(PB:778-780)을 예약 상태로(PB의 기존 상태 이름 중 맞는 것을 쓰고, 없으면 기존 상태를 늘리지 말고 `subStage`로 "예약됨" 표시).

**②.2 묶음 1-2 · 유튜브 항목에 업로드 패키지 글 붙이기 (PB)**
- `loadUploadPackageStatuses`(PB:249-271)가 이미 찾는 패키지 폴더에서 `title.txt`·`description.txt`·`tags.txt`·`pinned-comment.txt` 글과 썸네일 파일 유무를 더 읽어, 유튜브 항목에 `uploadPackage: {dir(폴더 이름), title, description, tags, pinnedComment, hasThumbnail, status, scheduledFor}`(없는 칸은 null)를 단다. 폴더가 없으면 `uploadPackage: null`.

**②.3 묶음 1-3 · 성적표 칸 보강 (PB)**
- `buildYoutubeOutcome`이 장부 `rows[]`에서 `verdicts`(그대로)와 `sources: {competitors: sourcesFromBrief.competitors(채널 이름·배수만), audience}`를 더 싣는다. 옛 1.5배/0.5배 판정은 화면에 쓰지 않는다.

**②.4 묶음 2-1 · 8탭 → 6탭**
- 막대·알약에서 `tab-episodes`·`tab-benchmark` 버튼을 없앤다. switch에 `case 'tab-episodes'` → 기획 탭 + 보기 'calendar', `case 'tab-benchmark'` → 기획 탭 + 보기 'scorecard'로 넘기고 `gCurrentTab`·localStorage도 `tab-planning`으로 고쳐 활성 표시가 맞게 한다. S:7703의 `tab-benchmark`는 뺀다.
- `renderEpisodesTab`·`bindEpisodeEvents`·`renderBenchmarkTab`·`bindBenchmarkEvents`와 그 탭에서만 쓰던 상태(`gEpisodeFilter`·`gBenchmarkDnaFilter`)는 지운다. **남길 것**: `renderSchedulePanelHtml`·`loadAndBindSchedulePanel`·`openEpisodeInspectorModal`·`openFacelessGuideModal`·`gEpisodes`와 `/api/episodes/summary` 첫 로드(상태 동기화 부작용 때문에 유지).

**②.5 묶음 2-2 · 기획 탭 보기 3개**
- `let gPlanView`('list'|'calendar'|'scorecard', localStorage `ihm_plan_view`)와 탭 머리 아래 보기 바꾸기 버튼 3개(목록 / 통합 발행 달력 / 성적표).
- 달력 보기: `gPlanningBoard.calendar.entries`를 날짜별로 묶어 "오늘 이후"를 먼저, "지난 14일"은 접어서. 줄마다 채널 칩·상태(예약/공개)·제목, `planKey`가 있으면 누르면 그 항목 서랍이 열린다. 위쪽에 가전 규칙(다음 공개 예정 칸이 있으면)과 `missingSources` 안내. 아래에 접이식 `<details>` "유튜브 자동 예약 설정·업로드 대기" 안에 기존 `#schedule-panel-container`를 두고, **펼쳤을 때만** `loadAndBindSchedulePanel`을 부른다. 탭 전체 다시 그리기 때 `/api/schedule/queue`를 매번 부르지 않게, 펼침 상태를 변수로 기억하고 마지막 응답을 60초 동안 재사용한다(저장·승인·즉시 업로드 버튼과 SSE `schedule-updated`는 지금처럼 새로 부름). Faceless 가이드 버튼도 이 보기로 옮긴다.
- 성적표 보기: 장부 성적이 있는 유튜브 항목(`youtubeOutcome.ready`)을 공개일 최신순 한 표로 — 편, 공개일, 7일 조회, 노출, 클릭률, 평균 시청 비율, 구독, 판정(`verdicts.unified` 또는 `diagnosis.unifiedVerdict`, 쉬운 한국어 이름), 병목, 기획 근거(경쟁 채널·배수, 시청자 고민). 빈 값은 "—". 줄을 누르면 서랍. 시청자 고민 목록은 키워드·경쟁 허브 탭에 이미 있으니 여기 두지 않는다.

**②.6 묶음 2-3 · 서랍에 업로드 패키지 칸**
- `renderPlanningDetailDrawer`의 유튜브 항목에 "업로드 패키지" 칸: 제목·태그·고정 댓글·설명(앞 3줄 미리보기 + 전체 복사) 각각 `.btn-copy-text` 복사, 썸네일 있음/없음, 상태·예약 시각. `gEpisodes`에서 트랙 `contentId === uploadPackage.dir`인 회차를 **정확히 같은 글자로만** 찾아 있으면 "📦 패키지 창 열기"(`openEpisodeInspectorModal`) 버튼. 7일 실측 칸에 판정 글과 기획 근거(경쟁 채널·배수)도 보인다.

**바꿀 파일**(이것만): `scripts/publish-calendar.mjs`(새), `scripts/tests/publish-calendar.test.mjs`(새), `scripts/planning-board.mjs`, `scripts/tests/planning-board.test.mjs`, `scripts/youtube-analytics-server.mjs`, `scripts/test-client-syntax.mjs`, `scripts/tests/dashboard-fixes.test.mjs`(바뀐 함수 이름 맞추기만), `package.json`(test 목록에 새 시험 파일 1개만), `.claude/skills/episode-planning/references/06-shorts-and-next-watch.md`, `.agents/skills/episode-planning/references/06-shorts-and-next-watch.md`("기획 근거 성적표" 탭 이름만 "기획 리스트 → 성적표 보기"로, 두 사본 똑같이)

**건드리면 안 되는 파일**: `scripts/tests/intent-spec.test.mjs`(메인이 대표님 결정으로 이미 6탭으로 고침), `scripts/youtube-publisher.mjs`, `scripts/outcome-feedback.mjs`, `scripts/planning-outcome.mjs`, `scripts/episode-ledger.mjs`, `scripts/upload-package-summary.mjs`, `scripts/studio-upload.mjs`, `data/`·`output/`·`knowledge/` 아래 전부, `.env`·`*-oauth-token.json`(읽지도 않는다).

## ③ 끝단 시험과 통과 기준
1. `node --test scripts/tests/publish-calendar.test.mjs` → 통과. 시험: 다섯 채널 합치기·시각 정렬, 기간 밖 제외, 커뮤니티는 `targetPublishDate` 기준·단독 글 포함, 쇼츠는 `format`으로만, 파일 없음·깨짐이면 그 채널만 빠지고 `missingSources`에 적힘(숫자 지어내기 없음), 규칙 값은 파일에서만.
2. `node --test scripts/tests/planning-board.test.mjs` → 통과. 새 시험: 가전 `scheduledAt`이 실린다·미래 예약 글이 공개 완료로 안 잡힌다, `uploadPackage` 글 칸·폴더 없을 때 null, `youtubeOutcome.verdicts`·`sources`, 응답에 `calendar`.
3. `node --test scripts/tests/intent-spec.test.mjs scripts/tests/dashboard-fixes.test.mjs` → 통과(intent-spec은 6탭 기대값).
4. `node --check scripts/youtube-analytics-server.mjs` → 오류 없음. `scripts/test-client-syntax.mjs`: 기획 탭을 세 보기로 각각 그리는 검사(보기 변수를 바꿔 render 호출)와 표시 글을 더한다 — fixture `gPlanningBoard`에 `calendar`(가전·커뮤니티 줄 포함)·`uploadPackage`·`verdicts`/`sources`를 넣고 표시 `TEST_CAL_TECH_TITLE`·`TEST_CAL_COMMUNITY_TITLE`·`TEST_PKG_TITLE`·`TEST_SCORE_COMPETITOR` 같은 그 샘플에만 있는 글. 에피소드·성적표 탭 항목은 뺀다. **서버를 켜서 이 검사를 돌리는 것은 메인이 한다**(일꾼은 서버를 켜거나 끄지 않는다).
5. `npm test` 전체 → fail 0.
6. 메인: 서버 다시 켜기 → `node scripts/test-client-syntax.mjs`(`ALL CLIENT TABS AND FUNCTIONS VERIFIED`) → 브라우저 1400px·400px로 6탭·보기 3개 전환·서랍 복사·패키지 창·옛 탭 기억값(`ihm_active_tab=tab-episodes`)이 기획 탭 달력으로 열림·콘솔 오류 0 확인.

## ④ 멈추고 위 모델에 넘길 조건
- 지울 함수를 다른 곳(전체 관제·SSE·전역 처리기 밖)에서도 부르는 것을 찾았을 때 — 지우지 말고 보고.
- `/api/schedule/*`·발행 규칙·자동 업로드 동작을 바꿔야만 될 때.
- 기획 항목과 패키지 폴더를 정확한 글자로 짝지을 수 없어 어림 맞추기(포함·비슷한 글자)가 필요할 때.
- 바꿀 파일 목록 밖 파일을 고쳐야 할 때, 같은 시험이 두 번 고쳐도 실패할 때.

## ⑤ 커밋 서명
- 일꾼은 커밋하지 않는다. 메인이 브라우저 확인·검사 뒤 커밋: 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-14-planning-hub-merge.md`, 서명은 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`와 구현한 쪽 실제 서명(클로드면 `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`, 제미나이면 `Co-Authored-By: Gemini 4 Hydrogen (High) (Antigravity) <noreply@google.com>`).

## ⑥ 상대 AI 기능 사실 확인
- 구현 쪽은 두 통 규칙으로 고른다(23시 기준 클로드 쪽이 시간당 남는 몫이 큼). 제미나이 창 없는 구현이면 명령을 못 돌리므로 ③의 시험은 띄우는 쪽이 돌리고, 서버 재시작·화면 검사·브라우저 확인은 어느 쪽이든 메인(클로드)이 한다.
- 서버 코드·100줄 넘음이라 다른 회사 검사(`review-run`)를 붙인다.

## 지도에서 뽑은 것 (자동)
- (지도에 없는 단계: Y7)
