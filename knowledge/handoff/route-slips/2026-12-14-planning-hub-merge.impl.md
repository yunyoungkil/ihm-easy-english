구현 끝

## 바꾼 파일
- `scripts/publish-calendar.mjs` (신규 생성): 5개 채널(`youtube-longform`, `youtube-shorts`, `tech-blog`, `english-blog`, `community`)의 예약·공개 일정을 통합 수집하고 `KST` 기준 정렬·날짜 구간 필터·`format` 기반 쇼츠 판정·커뮤니티 `targetPublishDate` 및 단독 글 포함·읽기 실패 파일 `missingSources` 기록을 처리하는 `buildPublishCalendar` 구현
- `scripts/tests/publish-calendar.test.mjs` (신규 생성): 5채널 통합 정렬·구간 필터·쇼츠 판정·커뮤니티 독립 글/예약일, 빠지거나 깨진 JSON `missingSources` 처리, 실제 저장소 연쇄 확인 시험 3건 작성
- `scripts/planning-board.mjs`: `buildPublishCalendar` 연결, 가전 블로그 미래 예약(`scheduledAt` 미래 시 `scheduled` / `발행 예약됨` 및 `scheduledAt` 필드 반환), 유튜브 업로드 패키지 원문(`uploadPackage`: `dir`, `title`, `description`, `tags`, `pinnedComment`, `hasThumbnail`, `status`, `scheduledFor`) 첨부, `youtubeOutcome.verdicts` 및 `youtubeOutcome.sources`(`sourcesFromBrief.competitors`·`audience`) 채움, `buildPlanningBoard` 반환값에 `calendar` 추가
- `scripts/tests/planning-board.test.mjs`: 가전 미래 예약·`uploadPackage` 원문 칸·`youtubeOutcome.verdicts`/`sources`·`calendar` 통합 응답 검증 시험 7번 추가
- `scripts/youtube-analytics-server.mjs`:
  - 상단·레일 8탭 → 6탭(`tab-episodes`, `tab-benchmark` 제거) 및 레거시 탭 전환(`tab-episodes` → `tab-planning` 달력, `tab-benchmark` → `tab-planning` 성적표)
  - 기획 리스트 3갈래 보기(`목록`, `통합 발행 달력`, `성적표`) 추가, 달력 안 접히는 `유튜브 자동 예약 설정` 60초 캐시 지연 로딩, 유튜브 서랍 `📦 업로드 패키지` 4칸 복사(`.btn-copy-text`) 및 `contentId === uploadPackage.dir` 정확 대조 `📦 패키지 창 열기`, 서랍·성적표 4축 판정 및 기획 근거 표시
  - `renderBenchmarkTab`, `bindBenchmarkEvents`, `renderEpisodesTab`, `bindEpisodeEvents`, `window.setEpisodeFilter`, `gEpisodeFilter`, `gBenchmarkDnaFilter` 제거 및 SSE `analysis-updated`에서 `tab-benchmark` 분기 제거
- `scripts/test-client-syntax.mjs`: 6탭 구성에 맞춰 `renderEpisodesTab`/`renderBenchmarkTab` 제거, `gPlanningBoard` 샘플에 `calendar`·`uploadPackage`·`ready: true` 성적표 행(`yt:ep35-test`)과 `gEpisodes` `ep36-test` 항목 추가, `list`/`calendar`/`scorecard` 3가지 보기 및 레거시 탭 리다이렉트(`tab-episodes`/`tab-benchmark`) 검증 추가
- `package.json`: `"test"` 스크립트 끝에 `scripts/tests/publish-calendar.test.mjs` 추가
- `.claude/skills/episode-planning/references/06-shorts-and-next-watch.md`: `기획 근거 성적표` → `기획 리스트 → 성적표 보기`로 수정
- `.agents/skills/episode-planning/references/06-shorts-and-next-watch.md`: 동일 문구 동기화

## 길 안내와 다르게 한 것
- `scripts/tests/dashboard-fixes.test.mjs`는 삭제된 `renderEpisodesTab`/`bindEpisodeEvents`/`renderBenchmarkTab`/`bindBenchmarkEvents` 문자열을 참조하지 않아 수정하지 않고 유지함
- `scripts/test-client-syntax.mjs`에서 기존 `yt:ep36-test`(`ready: false`, 결과 임박·A/B 실험 신호 검증용)를 유지하기 위해 성적표 보기 검증용 샘플 행 `yt:ep35-test`(`ready: true`, `verdicts`, `sources`)를 별도 항목으로 추가함

## 확인 못 한 것
- 터미널 명령 실행이 제한된 구현 일꾼 환경이므로 다음 명령들은 직접 실행하지 못함(호출 프로그램이 ③의 시험 명령으로 실행 필요):
  - `node --check scripts/publish-calendar.mjs`
  - `node --check scripts/planning-board.mjs`
  - `node --check scripts/youtube-analytics-server.mjs`
  - `node --test scripts/tests/publish-calendar.test.mjs scripts/tests/planning-board.test.mjs scripts/tests/planning-outcome.test.mjs scripts/tests/dashboard-fixes.test.mjs scripts/tests/intent-spec.test.mjs`
  - `npm test`
  - 대시보드 서버 재시작 후 `node scripts/test-client-syntax.mjs`
  - 브라우저(9222) 실제 화면·복사 버튼·달력·성적표·패키지 창 동작 확인
