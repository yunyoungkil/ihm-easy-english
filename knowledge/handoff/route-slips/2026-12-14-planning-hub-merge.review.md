지적: 2건 (설계 탓 0 · 구현 탓 2)

- 길 안내: `knowledge/handoff/route-slips/2026-12-14-planning-hub-merge.md`
- 대상 커밋: `90b01684` (`feat(planning): 기획 리스트 통합 허브 묶음 1~2 …`). 그 뒤 같은 파일을 고친 커밋이 2개 있다: `3a7a4bc4`(묶음 3, 다른 길 안내), `d520df3e`(키워드·경쟁 허브 시청자 고민 칸). 이번 검사 대상은 `90b01684`의 변경이고, ③ 시험은 두 커밋까지 들어간 지금 상태(HEAD)에서 돌렸다. 바꿀 파일 목록의 파일에 커밋 안 된 변경은 없다(`git status --short`에 `scripts/` 줄 없음).
- 검사 방식: 클로드 Opus 5.5 · 엑스트라 높음 새 대화(설계·구현에 안 낀 대화). 검사 도장: 클로드 opus · 엑스트라 높음(대화 b425d985). 길 안내 전체 → 구현 보고(`.impl.md`) → 커밋 코드 전부(`publish-calendar.mjs`·`planning-board.mjs`·서버 화면 코드·시험) → 실제 데이터 파일(카탈로그·블로그 2종·커뮤니티·장부·업로드 패키지 폴더) 대조 → ③ 명령 직접 실행.
- 세 가지 질문(계정 위험 / 되돌릴 수 없는 사고 / 클릭·수익 하락): **모두 없음.** 업로드 서버 통로(`/api/schedule/*`)는 서버 쪽 코드가 안 바뀌었고(바뀐 것은 화면 쪽 60초 재사용뿐), 즉시 업로드는 여전히 `decideNextUpload`의 중복 검사를 거친다(`scripts/youtube-analytics-server.mjs:9311-9331`). 그래서 화면이 60초 묵은 목록을 보여 줘도 같은 영상을 두 번 올리지 못한다.

## 1. 지적 사항

### 1-1. 통합 발행 달력이 아직 안 올라간 커뮤니티 글을 "공개"로 보인다 — 구현 탓

- **무슨 일인가**: 달력의 커뮤니티 줄은 글의 상태를 보지 않고, 공개 목표 시각(`targetPublishDate`)만 지나면 "공개"로 표시한다. 그런데 상태가 `queued`인 글은 써 두기만 하고 새벽 자동 게시를 기다리는 글이다. 자동 게시가 성공해야 `posted`가 되고, 게시가 막히면 끝내 올라가지 않는다. 막히는 경우는 목표 시각에서 하루를 넘긴 `expired`, 금지어, AI 티 검사 불통과, 그림 파일 없음 등이다. 이렇게 막혀도 달력은 그 글을 14일 동안 "공개"로 보인다. 같은 글을 기획 리스트 상세 창은 "후보"로 보이므로 두 화면의 말이 엇갈린다.
- **근거(코드)**:
  - `scripts/publish-calendar.mjs:206-212`: `candidate`·`draft`만 빼고, `const status = (stRaw === 'posted' || stRaw === 'published' || ms <= nowMs) ? 'published' : 'scheduled';`. 그래서 `queued`도 시각만 지나면 `published`가 된다.
  - 자동 게시 쪽 규칙(`scripts/post-publish-pipeline.mjs`): `queued` 글을 게시 대상으로 고르는 곳은 801-803줄, 목표 시각이 와야 올리는 곳은 1054줄이다. 목표 시각에서 하루가 넘으면 `'expired'`로 막는다(775-778줄). 올렸을 때만 `status = 'posted'`와 `postedAt`을 적는다(852-853줄).
  - 기획 리스트 쪽 규칙(`scripts/planning-board.mjs:785-788`): `posted`·`published`만 "게시", `scheduled`는 "예약", 나머지(`queued` 포함)는 "후보"로 본다.
- **실제 데이터**: `data/youtube/community-posts.json`의 `cp-cand-tB2ZbW0Ufgk`는 `status: "queued"`, `targetPublishDate: "2026-12-17T09:00:00Z"`(한국 시각 12/17 18:00)이다. 지금은 "예약"으로 보이지만, 12/17 18:00이 지나면 자동 게시가 됐든 안 됐든 "공개"로 바뀐다. 하루 넘게 못 올리면 `expired`라 영영 안 올라가는데도 달력은 "공개"로 남는다.
- **곁가지(지금 데이터엔 0건)**: 자동 게시가 기록하는 시각 칸은 `postedAt`(852-853줄)이다. 그런데 달력은 `targetPublishDate || publishedAt`만 읽는다(`publish-calendar.mjs:209`). 그래서 목표 시각 없이 바로 올린 글은 올라가도 달력에서 빠진다.
- **탓**: 구현 탓이다. 길 안내 ②.1은 커뮤니티를 "`targetPublishDate` 기준"이라고 날짜 칸만 적고 상태 규칙은 적지 않았다. 그래도 같은 저장소의 기획 리스트(`planning-board.mjs:785-788`)와 자동 게시(`post-publish-pipeline.mjs`)가 이미 상태로 게시 여부를 가르고 있었는데, 구현이 이 상태를 보지 않았다. 설계가 상태 규칙을 적지 않은 빈틈은 참고로 남긴다.
- **시험이 못 잡은 이유**: `scripts/tests/publish-calendar.test.mjs`의 커뮤니티 샘플은 `scheduled`(104·111줄)와 `published`(120줄)뿐이고, 시각이 지난 `queued` 글이 없다.
- **고치는 방향(제안, 코드는 고치지 않음)**: 커뮤니티의 "공개"는 `posted`·`published`이거나, `scheduled`(유튜브에 예약을 건 글)이면서 시각이 지난 글로만 한다. `queued`는 시각 전이면 "예약"(또는 "자동 게시 대기"), 시각이 지났으면 "공개"로 치지 않는다. 표시 시각은 `postedAt`이 있으면 그것을 먼저 쓴다. 시험 한 줄 예: 시각이 지난 `queued` 글은 `published`가 아니다.

### 1-2. 가전 블로그가 멈춤 상태면, 이미 예약된 글에도 "지금 막힌 이유"가 붙는다 — 구현 탓 (지금 데이터로는 안 보임)

- **무슨 일인가**: 이번 변경으로 미래 예약 가전 글이 "공개 완료"에서 "예약"(`state: 'scheduled'`)으로 바뀌었다(길 안내 ②.1 그대로). 그런데 바로 아래 막힘 조건이 `state !== 'published'`라서, 가전 블로그 무인 발행이 멈춤 상태(`data/blog/tech-paused.json`의 `paused: true`)이면 이미 블로거에 예약된 글에도 "🚨 가전 블로그 무인 발행 멈춤"이 붙는다. 그 글은 "대표님 결정 · 막힘" 신호 카드 숫자에도 들어간다. 하지만 멈춤은 새 글 쓰기만 멈춘다(`scripts/blog/tech-run.mjs:755`·`885`의 `writePause`, 예약 글은 손대지 않음). 이미 예약된 글은 블로거가 정해진 시각에 스스로 공개하니 막힌 일이 아니다.
- **근거(코드)**: `scripts/planning-board.mjs:844-846`(미래 예약이면 `state = 'scheduled'`), `861`(`if (techPaused?.paused === true && state !== 'published') blockers.push(…)`), `1028`(`blockers.length > 0`이면 결정·막힘 목록).
- **일어날 만한가**: 지금은 `paused: false`이고 미래 `scheduledAt` 가전 글도 0건이라 화면에 안 보인다. 하지만 설계가 예약 글 3~5편을 미리 쌓아 두는 것을 평소 상태로 잡고 있고(`tech-run.mjs`의 `SCHEDULE_BUFFER_TARGET = 3`, 2026-11-28 사용자 제안), 멈춤도 실제로 일어난다(`data/blog/tech-runs.json`의 `"outcome": "paused"` 2건, 메모 bug-20261212-3). 그래서 둘이 겹치는 날이 온다.
- **탓**: 구현 탓이다. ②.1의 상태 바꾸기는 설계대로 했지만, 같은 덩어리 안 15줄 아래에 있는 기존 막힘 조건을 함께 맞추지 않았다.
- **고치는 방향(제안)**: 멈춤 막힘은 아직 안 쓴 글(`state === 'in_progress'`)에만 붙인다. 시험 한 줄 예: `paused: true`이고 미래 예약 가전 글이 하나 있으면, 그 항목의 `blockers`는 비어 있다.

## 2. ③ 끝단 시험: 직접 돌린 출력

0. 첫 명령 `node scripts/route-slip.mjs stamp knowledge/handoff/route-slips/2026-12-14-planning-hub-merge.md --role=review`
   ```
   도장 확인: 검사 · 클로드 opus · 엑스트라 높음
   ```
1. `node --test scripts/tests/publish-calendar.test.mjs`
   ```
   ok 2 - 2) 파일 없음·깨진 JSON이면 던지지 않고 해당 채널만 빼며 missingSources에 경로를 적는다
   ok 3 - 3) 실제 저장소 스모크: 5채널 달력이 오류 없이 만들어지고 단독 커뮤니티 글이 포함된다
   1..3
   # tests 3
   # pass 3
   # fail 0
   # cancelled 0
   # skipped 0
   ```
2. `node --test scripts/tests/planning-board.test.mjs` (8번은 묶음 3 시험)
   ```
   ok 7 - 7) 가전 미래 예약·uploadPackage 글 칸·youtubeOutcome verdicts/sources·calendar 통합 응답
   ok 8 - 8) autoPicks 없을 때 null, 있으면 ownerNote 연결 및 summarizePlanningNotesForNextInput 반영
   1..8
   # tests 8
   # pass 8
   # fail 0
   # cancelled 0
   # skipped 0
   ```
3. `node --test scripts/tests/intent-spec.test.mjs scripts/tests/dashboard-fixes.test.mjs`
   ```
   ok 34 - AGENTS.md는 190줄·22KB 이하로 유지한다 [2026-11-27 1차 개편: 뒷부분 잘림 방지·얇은 지도 원칙]
   1..34
   # tests 34
   # pass 34
   # fail 0
   # cancelled 0
   # skipped 0
   ```
4. `node --check scripts/youtube-analytics-server.mjs && echo CHECK_OK`
   ```
   CHECK_OK
   ```
   같은 번호의 `node scripts/test-client-syntax.mjs`는 떠 있는 서버를 봐야 해서 길 안내가 메인 몫으로 정했고(③-4 끝 줄), 이 대화의 허락 명령 목록에도 없어 돌리지 않았다.
5. `npm test`
   ```
   ok 2014 - 안전선 L04: 제목·썸네일 시간 표기가 실제 영상 길이와 ±15% 넘게 어긋나면 업로드를 차단하고 맞으면 통과한다
   1..2014
   # tests 2014
   # pass 2014
   # fail 0
   # cancelled 0
   # skipped 0
   # todo 0
   ```
6. 서버 다시 켜기·`test-client-syntax`·브라우저 1400px/400px 확인: 길 안내가 메인 몫으로 정했다. 이 대화에서는 하지 않았다. 커밋 메시지에는 메인이 했다고 적혀 있다("test-client-syntax 전부 통과, 임시 프로필 크롬 1400px·400px").

## 3. 확인했고 문제없는 것 (지적 아님)

- **쇼츠 판정**: `video.format`만 쓴다(`publish-calendar.mjs:154`). 실제 카탈로그 102편 모두 `format`이 있다(LONGFORM 37 · SHORTS 65).
- **숫자 지어내기 없음**: 성적표의 빈 값은 "—"(`numCell`·`pctCell`)이고, 서랍의 빈 값은 "집계 중"이다. 새 코드에 `|| 숫자` 기본값이 없다. 커뮤니티·블로그 파일이 없거나 깨지면 그 채널만 빠지고 `missingSources`에 적힌다(시험 2).
- **판정 칸**: 장부의 `verdicts.unified` 값이 이미 한국어라(전반 양호 29 · 표본 작음 29 · 일부 막힘 17 · 보통 10 · 재검토 8 · 집계 전 5) 그대로 보인다. 옛 1.5배/0.5배 판정은 화면에서 빠졌다.
- **기획 근거 칸**: 장부 `sourcesFromBrief`의 실제 모양(`competitors[].channelTitle·sourceRatio`, `audience` 글 또는 "기록 없음")과 코드가 맞는다(`planning-board.mjs:487-500`). "배" 단위도 원래 뜻("평소 대비 N배", `planning-outcome.mjs:79`)과 맞는다.
- **업로드 패키지 짝짓기**: 패키지 상태 파일 14개 모두 `episodeId`가 폴더 이름과 같다. 그래서 `pkgBySlug.set(st.episodeId, …)` 때문에 다른 편의 패키지가 붙는 일이 지금 데이터에는 없다. 파일 이름(`title.txt`·`description.txt`·`tags.txt`·`pinned-comment.txt`·`thumbnail*.jpg`)도 실제 폴더와 같다. "패키지 창 열기"는 `contentId === dir`일 때만 열린다(정확히 같은 글자).
- **`tech-run.mjs` 불러오기**: 맨 위 import 줄을 따라가도 playwright·googleapis를 바로 부르지 않는다. 이들은 함수 안에서 필요할 때만 불린다(`blogger-post-settings.mjs:102`, `blogger-image-upload.mjs:93`, `section-map.mjs:119`, `pillar1-keywords.mjs:134`). 불러온 모듈들에 불러오는 순간 도는 코드(맨 위 await·spawn 등)도 없고, `tech-run.mjs`의 실행부는 직접 실행할 때만 돈다(1145줄). 그래서 가전 규칙을 모듈에서 읽은 것은 길 안내 ②.1 조건에 맞는다.
- **없앤 함수**: `renderEpisodesTab`·`bindEpisodeEvents`·`renderBenchmarkTab`·`bindBenchmarkEvents`·`gEpisodeFilter`·`gBenchmarkDnaFilter`를 부르는 곳이 남아 있지 않다(grep 0건, 시험 파일의 주석 1줄만 남음). 남겨야 할 `renderSchedulePanelHtml`·`loadAndBindSchedulePanel`·`openEpisodeInspectorModal`·`openFacelessGuideModal`과 전역 `.btn-inspect-pkg` 처리기(`2960-2966`)는 그대로다. 옛 탭의 인라인 `onclick="openFacelessGuideModal()"`은 id와 처리기로 바뀌었고, 새 인라인 onclick은 없다.
- **옛 탭 기억값**: `switchTab`과 `renderCurrentTab`이 둘 다 `tab-episodes`는 달력, `tab-benchmark`는 성적표로 넘기고, `ihm_active_tab`도 `tab-planning`으로 고쳐 쓴다. 다른 화면에서 옛 탭으로 가는 버튼(`data-target-tab`)도 남아 있지 않다.
- **시계 고침**: `now + 9시간` 뒤 `toISOString`으로 한국 시각이 맞다. 예전 식은 한국 PC에서 더하는 값이 0이 되어 UTC를 KST라고 보였다.
- **유튜브 규칙 요일**: `publish-rules.json`의 `allowedDaysOfWeek: [1, 4]`를 월·목으로 읽는다. `youtube-publisher.mjs:664`(1=월, 4=목)와 같다.

## 4. 확인하지 못한 것

- `node scripts/test-client-syntax.mjs`: 떠 있는 서버가 필요해 길 안내가 메인 몫으로 정했고, 이 대화의 허락 목록에도 없다.
- 브라우저 화면 확인(1400px·400px, 보기 3개 전환, 서랍 복사, 패키지 창, 콘솔 오류): 메인 몫이고, 이 대화는 화면이 없다.
- 1-1과 1-2는 코드와 실제 데이터 파일로만 확인했다. 시험 파일을 새로 만들어 돌리는 재현은 하지 않았다. 이 대화는 결과 파일 밖의 파일을 쓸 수 없고, `node -e`로 데이터 모양을 보려던 명령 1번은 허락 창 없는 모드라서 거절됐다.

## 메인 판정 (클로드 Opus, 12/15 12:20)
- 지적 1-1 **채택**: `scripts/publish-calendar.mjs:212`가 상태와 상관없이 목표 시각만 지나면 'published'로 셈을 확인. 실제 데이터에 `queued` 1건 있음. 고침: 공개는 posted·published(시각은 `postedAt` 먼저)와 시각이 지난 scheduled만, 지난 queued·그 밖 상태(expired 등)는 달력에서 뺌. 시험 `publish-calendar.test.mjs` 4) 추가(고치기 전 실패 확인).
- 지적 1-2 **채택**: `scripts/planning-board.mjs:861`이 예약된 가전 글(`state === 'scheduled'`)에도 멈춤 막힘을 붙임을 확인. 고침: `state === 'in_progress'`일 때만. 시험 `planning-board.test.mjs` 7)에 멈춤 재빌드 단언 추가(고치기 전 실패 확인).
- 메인 직접 수정 9줄(시험 제외, 30줄 이하 규칙 안). `node --test scripts/tests/publish-calendar.test.mjs scripts/tests/planning-board.test.mjs` → `# pass 12` `# fail 0`.
