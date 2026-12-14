# 길 안내 한 장 · 기획 리스트 통합 허브 묶음 3: 매일 새벽 추천 후보 2~3개 + 권장 공개 시기

- 논의: 2026-12-14-plan-unified-planning-hub-and-auto-picks
- 단계: Y1, Y2, B1, E1
- 만든 때: 2026-12-15
- 도장: 2026-12-15-planning-auto-picks.stamps.json (문지기 장치만 쓴다)

## ① 지킬 규칙 줄
- 범위 고정: 논의 `2026-12-14-plan-unified-planning-hub-and-auto-picks`의 **묶음 3(매일 새벽 추천 후보 2~3개 + 권장 공개 시기)**만 구현한다. 추천은 "제안"일 뿐 시트·가전 대기열(`tech-queue.json`)·업로드를 자동으로 생성·수정하지 않는다(3대 승인 관문·블로그 갈래 안전선 유지).
- 선별 기준 준수:
  - 유튜브 최대 2건: 실시간 일반 트렌드(`korean-trends.json`) 제외, 영어 경쟁 허브(`loadHubItems`) 최근 30일 3배↑ 고배수 + 검증된 시청자 고민(`loadHubAudienceNeeds`) + 최근 다룬 소재 중복 제외(`scripts/planning-firewall.mjs` `findTopicOverlaps`) + 대표님 🔥최우선(`urgent`) 메모 반영.
  - 가전 블로그 최대 1건: 정해진 2갈래(`휴대폰 결제·교통카드·액세서리`, `큰 가전 설치 전 확인`) 안 · 네이버 계절 상승 `1.15`배↑(`SEASONAL_RISING_THRESHOLD`) · 기존 글 주 검색어 중복 제외(`findKeywordCannibalization`) · **추천만**, 대기열에 넣지 않음.
  - 영어 블로그 최대 1건: `catalog.json`의 공개 롱폼(`privacyStatus === 'public' && format === 'LONGFORM'`) 중 `english-posts.json`에 `live`·`published`·`scheduled` 글이 없는 편.
  - 전체 합계는 2~3건(최대 3건): 3채널 모두 후보가 있으면 유튜브 1 + 가전 1 + 영어 1로 균형 배정하고, 블로그 쪽이 비면 유튜브 2번째 후보로 채워 최대 3건.
- 패키징 동결(`AGENTS.md` 0번 9항): 제목·썸네일 문구 규칙을 건드리지 않고 새 카피를 지어내지 않는다. 후보는 기존 소재·이유·권장 시기만 담는다.
- 숫자 진실성: 없는 값은 `null` 또는 빈칸으로 두고 `x || 기본값`·임의 숫자를 금지한다. 이유 한 줄에는 실제 값(배수·편수·날짜·조회수)과 출처 칸 이름만 쓴다. 표본이 작으면(최근 30일 3배↑ 유효 경쟁 영상 3편 미만) `sampleStatus: '보류'`로 표기한다.
- 서버 통로·보안: 새 `POST` 서버 통로를 만들지 않는다(`scripts/tests/intent-spec.test.mjs` 유지). 추천 카드의 대표님 관심·보류·메모 저장은 기존 `POST /api/planning-board/note`를 후보 `key`로 그대로 재사용한다. 대시보드 인라인 `onclick` 금지(`data-*` + `addEventListener`), 인라인 문자열은 `${JSON.stringify(변수)}` 또는 `esc(...)`, 쉬운 한국어 화면 글(영문 개발 용어 금지), 모바일 400px 줄 넘침 방지.
- 루프 실패 격리: `scripts/daily-loop.mjs`에서 `step('planningAutoPicks', ...)`로 감싸 실패해도 루프 다른 단계는 계속 돈다.
- 상수 주석: 코드 내 의미 있는 리터럴 숫자에는 `// allow-literal:` 주석을 단다.

## ② 읽을 파일 · 바꿀 파일 · 건드리면 안 되는 파일
**코드 지도(메인 사전 조사, 줄 번호는 12/15 기준)**
- 경쟁 허브 `scripts/pillar2-competitor-hub.mjs`: `loadHubItems(projectDir)`(반환 항목의 배수는 `item.ratio?.outlierRatio`, 형식은 `item.format` `'쇼츠'|'롱폼'`, 등급 `item.adTier`, 공개일 `item.publishedAt`, 제목 `item.title`, 키워드 `item.matchedKeyword`, 채널 `item.channelTitle`), `loadHubAudienceNeeds(projectDir)`(`{type: 'question'|'painPoint'|'vocabulary', text, occurrences, sources:[{videoId}]}`), `isNonEducationalClip({title, description, channelTitle})` → **반환이 `{excluded, reason}` 객체이므로 반드시 `!isNonEducationalClip(x).excluded`로 검사한다**(`!isNonEducationalClip(x)` 금지).
- 중복 제외 `scripts/planning-firewall.mjs`: `findTopicOverlaps({topic, words}, recentTopics)` → `{blocking, soft}` (`blocking.length > 0`이면 제외). `recentTopics`는 `scripts/next-episode-input.mjs`의 `buildFromProject(projectDir, now).recentTopics`를 1회 호출해 재사용한다(테스트 편의를 위해 `buildAutoPicks(projectDir, {now, recentTopics})` 옵션 주입 지원).
- 블로그 모듈: `scripts/blog/naver-api-hub.mjs`(`SEASONAL_RISING_THRESHOLD = 1.15`, `TRENDS_CACHE_REL_PATH = 'data/blog/naver-trends-cache.json'`), `scripts/blog/blog-store.mjs`(`findKeywordCannibalization({targetKeyword, topicId, existingPosts})`), `scripts/blog/tech-run.mjs`(`computeNextPublishSlot({now, posts})` → `{date, publishDate}`).
- 기획 리스트 `scripts/planning-board.mjs`: `loadPlanningNotes(projectDir)`, `savePlanningNote`, `buildPlanningBoard`(1080행 `calendar` 바로 아래에 `autoPicks` 추가), `summarizePlanningNotesForNextInput`(1128-1155행: `board.autoPicks?.picks`도 키 조회 대상에 포함).
- 매일 루프 `scripts/daily-loop.mjs`: `await step('nextInput', ...)`(359-363행) 바로 뒤, `await step('workflowMap', ...)`(366행) 앞에 `planningAutoPicks` 단계 추가. `scripts/loop-data-sync.mjs`: `SYNC_INCLUDE`(20-27행)에 `'data/planning'` 추가.
- 대시보드 `scripts/youtube-analytics-server.mjs`: 상태 변수(2647-2665행)에 `let gPlanAutoPicksOpen = true;`, `renderPlanningTab()`(4172-4403행)의 `list` 보기 맨 위(`⚡ 지금 루프 신호` 카드 바로 위)에 접이식 `<details id="plan-autopicks-details">` 추천 후보 묶음 추가, `bindPlanningEvents()`(4405-4529행)에 접기/펼치기(`toggle`) 및 카드별 관심·보류·메모 저장(`POST /api/planning-board/note`) 이벤트 바인딩 추가.
- 연결 지도 `scripts/workflow-map.mjs`: `Y1`·`Y2`(152-159행)·`B1`(478-483행)·`E1`(713-716행) `scripts`에 `scripts/planning-auto-picks.mjs` 등록(커밋 검사 `findUnmappedNewScripts` 통과 필수), `Y2`·`B1`·`E1` `dataInputs`에 `data/planning/auto-picks.json`(`optional: true`) 추가, `DAILY_LOOP_STEPS`(1205-1208행 `nextInput` 다음)에 `planningAutoPicks` 추가.

**②.1 새 모듈 `scripts/planning-auto-picks.mjs`**
- 상수 내보내기: `AUTO_PICKS_REL = 'data/planning/auto-picks.json'`, `ALLOWED_TECH_CLUSTERS = Object.freeze(['휴대폰 결제·교통카드·액세서리', '큰 가전 설치 전 확인'])`, `YOUTUBE_RECENT_DAYS = 30`, `YOUTUBE_MIN_OUTLIER_RATIO = 3`, `MIN_YOUTUBE_SAMPLE = 3`, `MAX_YOUTUBE_PICKS = 2`, `MAX_TECH_PICKS = 1`, `MAX_ENGLISH_PICKS = 1`, `MAX_TOTAL_PICKS = 3` (모두 `// allow-literal:` 주석).
- `export function buildAutoPicks(projectDir, {now = new Date(), recentTopics = null} = {})`:
  - 유튜브 선별(최대 2건):
    - `loadHubItems(projectDir)`에서 `adTier`가 차단(`blocked`/`spam`)이 아니고, `!isNonEducationalClip(it).excluded`, 비학습 잡음 정규식(`육아휴직|부성\s*휴직|스웨덴\s*연구|파닉스송|영어동요|어린이\s*동요`) 미해당, `publishedAt`이 `now` 기준 최근 30일 이내(`0 <= now - pubMs <= 30일`), `Number(it.ratio?.outlierRatio) >= 3`인 항목을 모은다.
    - `recentTopics`가 주입되지 않았으면 `buildFromProject(projectDir, now).recentTopics`를 안전하게 호출한다(실패 시 `{items: []}`). 각 후보에 `findTopicOverlaps({topic: `${it.title || ''} ${it.matchedKeyword || ''}`}, recentTopics)`를 돌려 `blocking.length > 0`이면 제외하고 `excluded.youtubeOverlap`을 센다.
    - `loadHubAudienceNeeds(projectDir)`(`type === 'question' || type === 'painPoint'`)와 `videoId` 또는 핵심 어절(길이 2+ · 일반어 제외) 매칭으로 검증된 시청자 고민을 붙인다.
    - `data/planning-notes.json`에서 `priority === 'urgent'`인 미공개 유튜브 항목(`yt:*`·`pitch:*`)이 있으면(중복 제외 통과 시) 최우선 유튜브 후보로 반영하거나 관련 허브 후보에 가점을 준다.
    - 정렬: 대표님 🔥최우선 → 시청자 고민 연결 → `outlierRatio` 내림차순 → 최신 `publishedAt`. 선택된 2건끼리도 같은 `videoId`나 영어 핵심 낱말이 겹치지 않게 한다.
    - 권장 시기: 최근 14일 공개이고 `outlierRatio >= 5`이면 `'다음 빈 자리 우선 검토 (최근 14일 영어 경쟁 급상승)'`, 그 밖의 상시형은 날짜를 지어내지 말고 `'다음 빈 자리(상시형)'`.
    - 표본 판정: 최근 30일 3배↑ 유효 경쟁 영상이 `MIN_YOUTUBE_SAMPLE`(3편) 미만이면 `sampleStatus: '보류'`, 이상이면 `'충분'`.
    - 이유 한 줄: 실제 배수·공개일·형식·(있으면) 시청자 고민 횟수·출처 칸 이름만 담는다. `key`: `pick:yt:${videoId}`(대표님 최우선 피치면 `pick:yt:${slug}`).
  - 가전 블로그 선별(최대 1건):
    - `data/blog/naver-trends-cache.json`(`items`·`topRising`), `data/blog/tech-posts.json`, `data/blog/tech-queue.json`(읽기 전용)을 읽는다.
    - `ALLOWED_TECH_CLUSTERS` 포함 + 유한 `Number(seasonalLift) >= SEASONAL_RISING_THRESHOLD`(1.15) + `tech-posts.json`에 같은 `topicId`가 없고 `findKeywordCannibalization({targetKeyword, topicId, existingPosts: techPosts}).conflict === false`인 후보만 남긴다(중복 제외 수 `excluded.techCannibalized` 집계).
    - 대표님 `urgent` 메모 우선 → `seasonalLift` 내림차순 → `tech-queue.json`의 실측 `searchVolume.total` 내림차순.
    - 권장 시기: `computeNextPublishSlot({now, posts: techPosts})`의 `date`를 써서 `'${slot.date} 20:00 예약 검토 (${upcomingMonth}월 계절 ${seasonalLift}배)'`(실패 시 `'${upcomingMonth}월 계절 상승 전 우선 검토'`).
    - 이유 한 줄: 네이버 계절 배수·갈래·주 검색어·(실측 숫자가 있을 때만) 월 검색량. `key`: `pick:tech:${topicId}`. `actionNote: '추천만 표시 — 대기열 자동 편입 없음'`.
  - 영어 블로그 선별(최대 1건):
    - `data/youtube/catalog.json`에서 `privacyStatus === 'public' && format === 'LONGFORM'`인 영상만 추출(길이 기준 금지).
    - `data/blog/english-posts.json`에서 `status`가 `'live'|'published'|'scheduled'`인 `videoId`는 제외(`excluded.englishAlreadyCovered` 집계). `'candidate'`이거나 미등록인 공개 롱폼만 남긴다.
    - `data/youtube/episode-ledger.json`에서 실제 `results.views7d`(숫자일 때만)와 `catalog.json`의 `statistics.viewCount`(유한 숫자 > 0일 때만, 없으면 `null`)를 붙여 대표님 `urgent` 메모 → `views7d` 내림차순 → 누적 조회 내림차순 → 최신 `publishedAt` 순으로 1건 고른다.
    - 권장 시기: 공개 14일 이내면 `'롱폼 공개(${pubDate}) 직후 복습 글 발행 권장'`, 14일 초과면 `'공개 롱폼(${pubDate}) 복습 글 보강 권장'`.
    - `key`: `pick:eng:${videoId}`.
  - 전체 합계 조립(최대 3건): 유튜브 1순위 → 가전 1순위 → 영어 1순위 → 3건 미만이면 유튜브 2순위 순으로 담아 `picks`(최대 3건)를 구성한다.
  - 반환: `{schemaVersion: 1, generatedAt, dateKst, picks, counts: {total, youtube, blogTech, blogEnglish}, excluded: {youtubeOverlap, techCannibalized, englishAlreadyCovered}, missingSources}`. 파일이 없거나 깨져도 던지지 않고 `missingSources`에 기록한다.
- `export function loadAutoPicks(projectDir)`: `data/planning/auto-picks.json`을 안전하게 읽어 반환(없거나 깨지면 `null`).
- `export function writeAutoPicks(projectDir, {now = new Date(), recentTopics = null} = {})`: `buildAutoPicks` 실행 후 `data/planning/auto-picks.json`에 저장하고 요약 `{written: true, path: AUTO_PICKS_REL, dateKst, total, counts}` 반환. CLI 진입점(`if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]))`) 포함.

**②.2 `scripts/daily-loop.mjs` · `scripts/loop-data-sync.mjs` · `scripts/workflow-map.mjs`**
- `scripts/daily-loop.mjs`: `nextInput` 단계 뒤, `workflowMap` 단계 앞에 `await step('planningAutoPicks', async () => { const {writeAutoPicks} = await import('./planning-auto-picks.mjs'); return writeAutoPicks(projectDir, {now: new Date()}); });` 추가.
- `scripts/loop-data-sync.mjs`: `SYNC_INCLUDE` 배열에 `'data/planning'` 추가.
- `scripts/workflow-map.mjs`: `Y1`·`Y2`·`B1`·`E1` `scripts`에 `{path: 'scripts/planning-auto-picks.mjs', label: '매일 새벽 추천 후보 2~3개 + 권장 공개 시기 뽑기'}` 추가, `Y2`·`B1`·`E1` `dataInputs`에 `{path: 'data/planning/auto-picks.json', label: '매일 AI 추천 후보·권장 시기', optional: true}` 추가, `DAILY_LOOP_STEPS`에 `nextInput` 다음 `planningAutoPicks` 항목 추가.

**②.3 `scripts/planning-board.mjs` · `scripts/youtube-analytics-server.mjs` · `scripts/test-client-syntax.mjs`**
- `scripts/planning-board.mjs`: `loadAutoPicks`를 불러와 `buildPlanningBoard` 반환에 `autoPicks`를 싣는다. `autoPicks?.picks` 각 항목에 `ownerNote: notesStore.notes[p.key] || {priority: '', memo: '', updatedAt: null}`를 붙인다(`autoPicks`가 없으면 `null`). `summarizePlanningNotesForNextInput`도 `board.autoPicks?.picks`에서 제목·채널 라벨을 찾을 수 있게 보강한다.
- `scripts/youtube-analytics-server.mjs`:
  - `gPlanAutoPicksOpen`(기본 `true`) 추가.
  - `renderPlanningAutoPicksHtml(board)` 작성: 접이식 `<details id="plan-autopicks-details" ...>` 카드. 제목 `✨ 오늘의 AI 추천 후보 (N건)` + 날짜 + `"제안 전용 · 승인·제작·업로드는 기존 3대 안전선 그대로"` 안내. 후보가 없으면 `"아직 생성된 추천 후보가 없습니다. 매일 새벽 1시 루프가 자동으로 채웁니다."`. 각 카드에 채널 배지·표본 보류 배지(해당 시)·소재/제목·권장 시기·이유·출처·대표님 빠른 표시(`⭐ 관심`, `⏸️ 보류`, `✕ 해제` + 한 줄 메모 입력 + `💾 저장`) 배치.
  - `renderPlanningTab()`의 `list` 보기에서 `⚡ 지금 루프 신호` 바로 위에 `renderPlanningAutoPicksHtml(board)` 삽입.
  - `bindPlanningEvents()`에서 `<details id="plan-autopicks-details">` `toggle` 시 `gPlanAutoPicksOpen` 기억, `.btn-pick-prio` 및 `.btn-pick-save-note` 클릭 시 기존 `POST /api/planning-board/note` 호출(`{key, priority, memo}`) → 응답 `j.board`로 `gPlanningBoard` 갱신 → `renderCurrentTab()`.
- `scripts/test-client-syntax.mjs`: `fixtures.gPlanningBoard`에 `autoPicks` 샘플(`TEST_AUTO_PICK_YT_TITLE`, `TEST_AUTO_PICK_TECH_TITLE`, `TEST_AUTO_PICK_ENG_TITLE`, `TEST_AUTO_PICK_TIMING`)을 추가하고 `expectedMarkers.renderPlanningTab`에 `'오늘의 AI 추천 후보'`, `'TEST_AUTO_PICK_YT_TITLE'`, `'TEST_AUTO_PICK_TECH_TITLE'`, `'TEST_AUTO_PICK_ENG_TITLE'`, `'TEST_AUTO_PICK_TIMING'`을 추가한다.

**바꿀 파일**: `scripts/planning-auto-picks.mjs`, `scripts/tests/planning-auto-picks.test.mjs`, `scripts/daily-loop.mjs`, `scripts/loop-data-sync.mjs`, `scripts/planning-board.mjs`, `scripts/tests/planning-board.test.mjs`, `scripts/youtube-analytics-server.mjs`, `scripts/test-client-syntax.mjs`, `scripts/workflow-map.mjs`, `package.json`

**건드리면 안 되는 파일**: `scripts/tests/intent-spec.test.mjs`, `scripts/planning-firewall.mjs`, `scripts/pillar2-competitor-hub.mjs`, `scripts/next-episode-input.mjs`, `scripts/blog/tech-run.mjs`, `scripts/blog/blog-store.mjs`, `scripts/blog/naver-api-hub.mjs`, `scripts/youtube-publisher.mjs`, `data/`·`output/`·`knowledge/` 아래 파일 전부, `.env`·`*-oauth-token.json`

## ③ 끝단 시험과 통과 기준
1. `node --test scripts/tests/planning-auto-picks.test.mjs` → 통과. 필수 검증 항목:
   - 유튜브 최대 2건·가전 최대 1건·영어 최대 1건·전체 최대 3건 상한
   - 유튜브 최근 30일·3배↑·비교육 클립 제외(`isNonEducationalClip().excluded`)·실시간 일반 트렌드 미사용·`findTopicOverlaps` 영어 낱말 중복 제외·대표님 `urgent` 메모 우선 반영·상시형 날짜 지어내지 않음(`다음 빈 자리(상시형)`)·표본 부족 시 `보류`
   - 가전 블로그 2갈래 밖 제외·계절 배수 1.15배 미만 제외·이미 발행된 글 및 `findKeywordCannibalization` 중복 제외·`tech-queue.json` 미수정(파일 변경 0)
   - 영어 블로그 `format === 'LONGFORM'` 공개 편 중 이미 발행/예약된 `videoId` 제외·미작성/후보 편 선별·없는 조회수 `null` 유지(임의 숫자 0건)
   - 파일 누락·깨진 JSON이어도 던지지 않고 `missingSources` 기록
   - `writeAutoPicks` 저장 → `loadAutoPicks` 읽기 왕복
2. `node --test scripts/tests/planning-board.test.mjs` → 통과. 새 시험: `autoPicks` 로드·없을 때 `null`·후보 `key`에 대표님 `ownerNote`(관심/보류/메모) 연결 및 `summarizePlanningNotesForNextInput` 반영.
3. `node --test scripts/tests/intent-spec.test.mjs` → 통과 (6탭·허용된 POST 통로 목록 그대로, 수정 없음).
4. `node --check scripts/youtube-analytics-server.mjs` → 구문 오류 0.
5. `npm test` → 전체 통과(`fail 0`).
6. 메인(Neon) 검증: `node scripts/planning-auto-picks.mjs` 실제 실행 → 대시보드 서버 재시작 → `node scripts/test-client-syntax.mjs`(`ALL CLIENT TABS AND FUNCTIONS VERIFIED`) → 크롬 브라우저 1400px·400px에서 추천 묶음 접기/펼치기·메모 저장(`POST /api/planning-board/note`) 직접 확인.

## ④ 멈추고 위 모델에 넘길 조건
- 새 서버 `POST` 통로가 꼭 필요해 `scripts/tests/intent-spec.test.mjs`를 바꿔야 할 때.
- 선별 기준·후보 수 상한(최대 3건)·가전 대기열 비수정 원칙과 충돌할 때.
- 바꿀 파일 목록 밖 파일을 고쳐야만 통과할 때, 또는 같은 시험이 2번 고쳐도 실패할 때.

## ⑤ 커밋 서명
- 일꾼은 커밋하지 않는다. 메인이 코드 대조·서버 재시작·화면 검사·브라우저 실화면 확인 뒤 바꾼 파일만 지정해 커밋·푸시한다.
- 커밋 메시지에 `길 안내: knowledge/handoff/route-slips/2026-12-15-planning-auto-picks.md`, 서명은 `Co-Authored-By: Gemini 4 Neon (XHigh) (Antigravity) <noreply@google.com>`와 `Co-Authored-By: Gemini 4 Hydrogen (High) (Antigravity) <noreply@google.com>`.

## ⑥ 상대 AI 기능 사실 확인
- 두 통 규칙(`node scripts/ai-split.mjs status`): 클로드 주간 96% 사용(12/18 01:00 풀림)으로 제미나이 Hydrogen(High)이 구현 담당.
- `npm run impl-run`은 창 없는 제미나이 일꾼을 띄우므로 명령·웹을 막고 ②의 바꿀 파일만 쓰며, ③의 시험은 `impl-run`이 직접 실행하고 실패 시 1회 재시도한다.
- 구현이 제미나이라 다른 회사 검사는 클로드 몫이며, 12/18 01:00 이후 진행하도록 길 안내는 "검사 기다림"으로 둔다.

## 지도에서 뽑은 것 (자동)
### Y1 매일 수집 (새벽 자동 + 아침 조사탭 수동)
- 방식: 두 갈래: ⚙️ 새벽 1시 자동 실행(작업 예약 IHM-Daily-Growth-Loop) + 🙋 아침 브리핑 때 대표님이 스튜디오 조사탭 6단계 릴레이(AI가 요청문을 불러 주고 결과 파일을 쌓음, 하루 1회) + 🤖 브리핑 때 AI가 네이버 자동완성(로그아웃 크롬, 14일 캐시)
- 승인: 새벽 갈래는 자동(실패 시 아침 브리핑 경고) · 조사탭 갈래는 대표님 손작업(브리핑 지침 1순위 "조사탭 데이터 보충") · 네이버는 보안문자 뜨면 즉시 멈춤
- 규칙·참고: knowledge/data-consumption-map.md, knowledge/youtube-operations.md, knowledge/playbooks/briefing/00-autonomous-briefing.md … 외 1개
- 스크립트: scripts/daily-loop.mjs, scripts/hub-pending.mjs, scripts/hub-drip.mjs … 외 21개
- 데이터: 읽음 data/youtube/studio-metrics.json, data/youtube/baselines.json, data/youtube/audience-countries.json … 외 10개 · 씀 data/youtube/analytics-latest.json, data/youtube/studio-metrics.json, data/youtube/studio-first7d.json … 외 13개
- 검사: 두 갈래 수집(새벽 자동 루프 + 아침 조사탭 6단계 릴레이 + 네이버 자동완성) / 기둥 1·2 신선도 유지 및 2축 성과 되먹임(outcome-feedback) / 지식서랍(📚 대시보드 탭·npm run drawer) 4종 입력·원리 분석·강의·노하우 2층 전체 인사이트(채택 시 자동 투입)·지정 구간 정확 캡처·임시 영상 자동 삭제·공용 상대 경로 안전선·사용 카드 자동 삭제 잠금·이미지/프레임/원본링크 미리보기·카드 선택(최대 3건) 우선 분석 요청
- 지키는 것: 없음

### Y2 기획·소재 고르기
- 방식: AI가 소재를 제안하고 대표님이 고름
- 승인: AI 제안 후 대표님 소재 선택
- 규칙·참고: knowledge/youtube-operations.md, knowledge/channel-data-snapshot.md
- 스크립트: scripts/pillar1-keywords.mjs, scripts/pillar2-competitor-hub.mjs, scripts/pitch-log.mjs … 외 3개
- 데이터: 읽음 data/youtube/next-episode-input.md, data/youtube/korean-trends.json, data/keywords/pillar1-keywords.json … 외 7개 · 씀 data/youtube/idea-board-history.json, data/youtube/pitch-log.json
- 검사: 기둥 1·2 및 성과 2축 되먹임 기준 반영 / 기획 방화벽(npm run plan-check) 중복·재료 신선도 통과 / 국내 인기 급상승(14일 주기) 확인 … 외 1개
- 지키는 것: ① 3060 국내파 고정

### B1 블로그 주제·검색량 보충
- 방식: 대기열이 6개 밑으로 줄면 AI가 주제를 보충
- 승인: 검색 수요·구글 색인 실측 확인 후 대기열 추가
- 규칙·참고: knowledge/playbooks/blog-operations.md, knowledge/blog-seo-affiliate-research-2026-11-26.md, data/blog/benchmarks/2026-11-28-summary.md
- 스크립트: scripts/blog/keyword-volume.mjs, scripts/blog/naver-api-hub.mjs, scripts/blog/old-sc-queries.mjs … 외 1개
- 데이터: 읽음 data/blog/sources, data/blog/search-console.json, data/blog/tech-posts.json … 외 1개 · 씀 data/blog/tech-queue.json, data/blog/naver-trends-cache.json, data/blog/naver-hub-usage.json
- 검사: 핵심 주 검색어 중복(자기 잠식) 차단 / 대기열 6개 이상 유지 및 3편 버퍼 예약 준비 / 네이버 API 허브 월 500건 하드 브레이크 및 14일 추세 캐시
- 지키는 것: ⑳ 주 검색어 중복·위험 주제 차단

### E1 영어 블로그 소재·검색어 선정
- 방식: 후보는 매일 루프가 자동 등록(공개 30일 안 롱폼), 소재 확정은 AI
- 승인: 검색 수요·유튜브 복습 주제 확인 후 초안 대상 선정
- 규칙·참고: knowledge/playbooks/blog-operations.md
- 스크립트: scripts/blog/keyword-volume.mjs, scripts/planning-board.mjs
- 데이터: 읽음 data/youtube/catalog.json, data/blog/english-posts.json, data/keywords/pillar1-keywords.json … 외 2개 · 씀 data/blog/english-drafts
- 검사: 100% 발음 원리 통일(공개 30일 안 롱폼 복습 후보) / 검색 수요·구글 실측 확인
- 지키는 것: 없음
