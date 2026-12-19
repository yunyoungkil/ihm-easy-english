# 데이터 소비 지도

마지막 확인: 2026-12-19 (코드 소비 경로·12/17 다이어트·5절 요약 기준 대조)

## 원칙

데이터는 대시보드를 꾸미려고 모으지 않는다. **기획, 제작, 판정 중 한 곳에 실제로 들어가야 한다.** 들어가는 곳이 없으면 연결하거나 수집을 멈춘다(2026-11-12 사용자 결정).

`data/youtube/` 아래에 새 파일이나 폴더를 만들면 아래 표에 한 줄을 더한다. 빠지면 `npm test`의 `scripts/tests/data-consumption-map.test.mjs`가 실패한다. 이 시험은 "쓰는 곳" 칸에 적은 파일이 실제로 있고, 그중 하나 이상이 그 데이터 이름을 코드나 문서에 실제로 담고 있는지도 확인한다.

## 쓰임 등급

| 등급 | 뜻 |
|---|---|
| 자동 결정 | 코드가 읽고 판정이나 행동을 스스로 바꾼다. 사람이나 Claude의 기억에 기대지 않는다 |
| 기획 입력(자동) | 코드가 매일 `next-episode-input.md` 한 장으로 요약하고, 기획 스킬이 그 파일에서 출발하며, 새 편 `BRIEF.md`가 그 파일을 인용해야 시험을 통과한다 |
| 기획 입력(지시) | 스킬 문서가 Claude에게 "읽어라"라고 시킨다. Claude가 그 단계를 건너뛰면 쓰이지 않는다 |
| 표시만 | 대시보드 화면에만 나온다. 결정에 들어가지 않는다 |
| 운영 | 루프·안전장치가 스스로 돌기 위한 내부 기록 |
| 없음 | 아무 코드도 문서도 읽지 않는다 |

## 지도

| 데이터 | 만드는 곳 | 쓰는 곳 | 쓰임 등급 | 빈틈·조치 |
|---|---|---|---|---|
| `catalog.json` | 대시보드 동기화(`/api/sync`) | `scripts/planning-outcome.mjs`, `scripts/growth-check.mjs`, `scripts/loop-health.mjs`, `scripts/outcome-feedback.mjs` | 자동 결정 | 공개 7일 성적 판정·2축 되먹임의 원천. 충분히 쓰임 |
| `views-7d.json` | `scripts/planning-outcome.mjs` | `scripts/planning-outcome.mjs` | 자동 결정 | 공개 첫 7일 조회수 판정. 충분히 쓰임 |
| `baselines.json` | `scripts/baseline.mjs`(매일 루프 `baselines` 단계) | `scripts/next-episode-input.mjs` (`--full` 1절 기준선) | 기획 입력(자동) | 형식·지표별 기준선(현재 최고)과 갱신 기준. 챔피언이 바뀌면 이전 챔피언은 history에 더해진다. 2026-11-13 신설 |
| `retention/` | `scripts/retention-curves.mjs`(매일 루프 `retention` 단계) | `scripts/next-episode-input.mjs` (`--full` 10절) | 기획 입력(자동) | 영상별 시청 유지 곡선(100개 지점)과 가장 큰 이탈 구간. 조회가 형식 중앙값 이상이고 공개 7일 넘은 영상만, 14일마다 다시 받는다. 2026-11-13 신설 |
| `studio-metrics.json` | `scripts/studio-export.mjs`(매일 루프 `studioExport` 단계, Studio-Automation 크롬) | `scripts/next-episode-input.mjs` | 기획 입력(자동) | 스튜디오 고급 모드 영상별 표 14칸을 28일·90일로 저장(7일·전체는 읽는 곳이 없어 2026-11-13에 뺐다). 지금은 28일의 "신규·재방문 시청자"와 "쇼츠 계속 시청함"을 다음 기획 입력 1·3절 및 `--full` 11절에 쓴다. 90일 노출수·CTR은 `video-reach-manual.json`의 고정 키 `studio-auto-quarter` 하나에 덮어써서 클릭률 진단이 읽는다(폴더 가져오기는 쓰지 않는다). 나머지 칸은 API 값과 대조했고 판정에 쓰지 않는다. 2026-11-13 신설 |
| `studio-first7d.json` | `scripts/studio-first7d.mjs`(매일 루프 `studioFirst7d` 단계, 새 영상부터 하루 12편, 처음 따라잡기는 `--all`) | `scripts/baseline.mjs`(롱폼 `impressions7d`·`ctr7d` 기준선, 쇼츠 참고 `firstWeekReach`), `scripts/sheet-outcomes.mjs`(비교 시트 정산) | 자동 결정 | 영상별 공개 첫 7일 썸네일 노출수·클릭 수·클릭률(스튜디오 영상별 날짜 표, API에 없는 값). 클릭 수는 날짜별 노출 × 클릭률을 정수로 되살려 더하고, 날짜 표 조회수 합을 API 첫 7일 조회수와 -1/0/+1일 옮겨 대조해 창을 확인한다(`usable`이 아니면 기준선에 안 쓴다). 2026-11-13 신설(사용자 결정: 첫 7일 클릭률을 기준선에 더한다) |
| `studio-ab-tests.json` | `scripts/studio-ab-tests.mjs`(매일 루프 `studioAbTests` 단계, Studio-Automation 크롬) | `scripts/baseline.mjs`(기준선 영상에 "시안이 섞인 값" 표시), `scripts/sheet-outcomes.mjs`(근거 기록 표시), `scripts/next-episode-input.mjs` | 자동 결정 | 스튜디오 콘텐츠 목록의 "A/B 테스트 실행 중/완료됨" 표시를 영상마다 기록(롱폼 34편·쇼츠 57편 전체를 읽음, 테스트 보고서는 읽지 않는다: 시청 시간 점유율만 나오고 우리 노출 규모에서는 비어 있다). 편집 화면의 "제목 A/B 테스트" 줄은 제목만 테스트한 경우와 "제목과 썸네일" 묶음 테스트를 구분하지 못한다(kind `title`). 썸네일만 테스트한 경우의 글줄은 아직 못 봐서 그런 영상은 빈 배열. 테스트를 건 영상의 첫 7일 노출수·클릭률은 시안이 섞인 값이라 표시만 하고 후보에서 빼지 않는다. 2026-11-13 신설 |
| `video-lifetime.json` | `scripts/video-lifetime.mjs`(매일 루프 `lifetime` 단계) | `scripts/baseline.mjs`, `scripts/sheet-outcomes.mjs` | 자동 결정 | 영상별 전체 기간 수치와 공개 첫 7일(first7d) 조회수·평균 시청 시간·구독. 기준선(평균 시청 시간·구독 수)과 비교 시트 결과 기록에 쓴다(전체 기간은 채널 첫날부터 물어야 카탈로그 조회수와 맞는다). 2026-11-13 신설 |
| `shorts-link-traffic.json` | `scripts/shorts-link-traffic.mjs`(매일 루프 `shortsLinkTraffic` 단계) | `scripts/episode-ledger.mjs`(성적 장부 `pair` 14일·누적 유입), `scripts/next-episode-input.mjs`(기획 입력 3절 유입 합계·상위 3편) | 기획 입력(자동) | 공개 1일 경과 롱폼별 쇼츠 관련 동영상 링크(`SHORTS_CONTENT_LINKS`) 일별 조회수(API 한계로 쇼츠별 구분 불가, 롱폼 단위). 2026-12-17 브랜드 1안 묶음 3 신설 |
| `episode-ledger.json` | `scripts/episode-ledger.mjs`(매일 루프 `episodeLedger` 단계, 2축 되먹임 뒤 · `npm run ledger`) | `scripts/workflow-map.mjs`(Y1·Y2·Y6 데이터 연결) · `scripts/next-episode-input.mjs`(4축 진단·두 판정 나란히 표·재료 비교) · `scripts/planning-board.mjs`(기획 리스트 4축 진단) · `scripts/design-drawer.mjs` | 기획 입력(자동) | 성적 장부(2026-12-06 · 12/09 4~7묶음 완료): 공개한 영상 한 편 = 한 줄로 넣은 재료(비교 시트 8줄·시험 변수·기획 근거·디자인 서랍 참조)·7일 결과·4축 공식 진단·판정·이유(REVIEW 판정 절). 기획 입력 요약·기획 리스트·지식서랍 성과에 자동 연동된다. |
| `design-drawer.json` | `scripts/design-drawer.mjs`(대시보드 `POST /api/design-drawer/add` · `npm run drawer -- add`, `pick`, `tag`, `prompt`, URL 원본 추출 직후 영구 삭제) | `scripts/workflow-map.mjs`(Y1·Y3·Y4·Y6 연결) · `scripts/youtube-analytics-server.mjs`(대시보드 서랍 목록) · `scripts/next-episode-input.mjs`(기획 입력 서랍 요약) · `scripts/episode-ledger.mjs`(장부 성과 동기화) | 기획 입력(자동) | 디자인 재료 서랍(2026-12-06 대표님): 영상마다 장면 목록·가져온 의도(5대 카테고리 자동 분류)·꼬리표(옮길 원리/두고 올 것)·고른 장면과 이유·프레임 단위 프롬프트·7일 시청 단계 결과. 장면 그림은 `public/reference/design-drawer/`(git 제외·구글 드라이브 전용)에만 두고 URL 원본 영상은 즉시 영구 삭제. 정책은 `knowledge/playbooks/design-drawer-policy.md`, 요약 목록은 `design-drawer-catalog.md`. |
| `design-drawer-catalog.md` | `scripts/design-drawer.mjs`(저장 시 자동 생성) | `scripts/workflow-map.mjs`(Y1·Y3·Y4 표시) · `scripts/next-episode-input.mjs`(기획 입력 안내) | 기획 입력(지시) | 디자인 재료 서랍 요약 카탈로그(카테고리별 항목·의도·꼬리표 원리·7일 사용 편수·그림 폴더 경로) |
| `audience-countries.json` | `scripts/audience-countries.mjs`(매일 루프 `audienceCountries` 단계, 7일마다 다시 받음) | `scripts/next-episode-input.mjs` (`--full` 12절) | 기획 입력(자동) | 나라별 조회수·시청 시간과 점유율(최근 28일·90일, 채널 전체만. 쇼츠/롱폼 나누는 필터는 API가 거절한다). 한국 비율과 그 외 비율을 보고 제목·설명·자막 번역이 가치가 있는지 정하는 근거. 2026-11-16 신설 |
| `korean-trends.json` | `scripts/korean-trends.mjs`(**2026-12-03부터 매일 루프에서 빠짐 · 기획 진입 때 `npm run korean-trends` 수동 1회**, 12/04 현재 파일 비어 있음. Google Trends KR RSS + YouTube KR 인기 급상승 1 unit + 해외 한국 콘텐츠 YouTube US 101 units, 최근 14일 누적) | `scripts/next-episode-input.mjs` (`--full` 13절 · 14일 지속 화제·해외 한국 콘텐츠·트렌드 편 vs 일반 편 7일 3축 비교), `scripts/loop-health.mjs`(신선도·시트 검토 누락·허락 메일 회신 대기) | 기획 입력(지시) | 국내·해외 한국 콘텐츠 화제를 최근 14일 누적으로 보관(관련 보도·조회수·확인 시각 포함). 임의 필터·창작 공식을 하드코딩하지 않고 원재료 그대로 제공하며, 매 기획마다 2절 및 `--full` 13~14절과 함께 살피고 시트 `trendRef`·`clipRights`와 연결한다. 2026-11-19 신설 · 2026-11-23 확장 |
| `next-episode-input.md` | `scripts/next-episode-input.mjs`(매일 루프, `npm run next-input`) | `.claude/skills/episode-planning/references/01-topic-and-data.md`, `scripts/loop-health.mjs` | 기획 입력(자동) | 2026-11-12 신설. 아래 여러 데이터를 한 장으로 요약한 기획의 출발점. 기획 스킬 1단계가 가장 먼저 읽고, EP30부터 `BRIEF.md` 기획 근거의 `다음 기획 입력` 줄로 인용한다(의도 명세 시험·브리핑 점검이 강제) |
| `analytics-latest.json` | 대시보드 동기화 | `scripts/next-episode-input.mjs`, `scripts/briefing-sync.mjs`, `scripts/growth-check.mjs`, `scripts/loop-health.mjs` | 기획 입력(자동) | 영상별 평균 시청 비율·검색어·채널 유입 경로(트래픽 소스)가 다음 기획 입력 1절 및 `--full` 1절(상·하위 비교·유입 경로·검색어)로 들어간다(2026-11-12, 2026-12-01 유입 경로 추가) |
| `video-reach-manual.json` | 스튜디오에서 내보낸 폴더 자동 읽기(`/api/studio-scan`) | `scripts/next-episode-input.mjs`, `scripts/growth-check.mjs`, `scripts/youtube-analytics-server.mjs` | 기획 입력(자동) | 유튜브 API가 주지 않는 노출수·클릭률의 유일한 원천. 이름에 "manual"이 붙어 있지만 스튜디오 내보내기 파일을 자동으로 읽은 것이다. 가장 최근 기간 클릭률이 다음 기획 입력 1절 및 `--full` 1절로 들어간다(2026-11-12) |
| `comments.json` | 대시보드 동기화(우리 채널 댓글) | `scripts/next-episode-input.mjs`, `scripts/growth-check.mjs` | 기획 입력(자동) | 최근 60일 시청자 댓글 원문이 다음 기획 입력 1절 및 `--full` 1절(우리 채널 시청자 댓글)로 들어간다(2026-11-12 기준 최근 60일 0개, 전체 7개) |
| `success-patterns.json` | `scripts/success-patterns.mjs`(7일 판정 결과로 자동 기록) | `scripts/next-episode-input.mjs`, `scripts/success-patterns.mjs`, `scripts/loop-health.mjs` | 기획 입력(자동) | 2026-11-12 기준 0개. 표본이 작아 판정이 대부분 보류라서 생긴 정직한 빈칸이다. 개수가 다음 기획 입력 1절에 나온다 |
| `idea-board-history.json` | 기획 스킬이 등록(`/api/idea-board/history/register`) | `scripts/youtube-analytics-server.mjs`, `scripts/next-episode-input.mjs`, `scripts/check-sameness.mjs`, `scripts/transform-sheet.mjs`, `.claude/skills/episode-planning/references/01-topic-and-data.md` | 기획 입력(자동) | 같은 소재를 다시 고르지 않게 막는 목록. 다음 기획 입력 4절(`--full` 21절)과 시트 반복 검사(`topicOverlapWarnings`)가 최근 15편 기출 영어 단어 중복을 비차단 경고로 알린다(2026-12-01 연결) |
| `pitch-log.json` | 기획 스킬 Kill-First 피치(AI 자율 기록) | `scripts/next-episode-input.mjs` (4절 · `--full` 17절), `scripts/pitch-log.mjs` | 기획 입력(자동) | 2026-11-23 신설. 비교 시트 작성 전 AI가 후보를 빠르게 검증해 채택·폐기한 이유(연결 고리·한 줄 요약·핵심 시각·시리즈 축)를 기록. 다음 기획 입력 4절(`--full` 17절)로 되먹임 |
| `packaging-cases.json` | `scripts/collect-packaging-cases.mjs`(기본 꺼짐 · `IHM_PACKAGING_CASES=1`일 때만 매일 루프 `packagingCases` 단계 · 보유 리포트 승격 `--from-reports`) + AI가 분석해 추가(그림은 `transform-sheets/images/packaging-cases/`, 2026-11-25 신설 · 2026-12-01 자동 수집·사용 이력 연결 · 2026-12-17 다이어트로 선택 전환) | `scripts/packaging-cases.mjs`, `scripts/collect-packaging-cases.mjs`, `scripts/next-episode-input.mjs`, `scripts/transform-sheet.mjs`, `scripts/youtube-analytics-server.mjs` | 자동 결정 | 2026-12-17 브랜드 1안 다이어트로 기본 꺼짐(`IHM_PACKAGING_CASES=1`일 때만 매일 루프 수집과 `syncCaseUsageFromDisk` 실행). 12/17 이후 새 시트 `craft`에서는 `case:<id>`가 선택 사항이며 적었을 때만 사례집 존재 여부를 검사하고, `--full` 14-B절 아래 사례집 대조에서 미사용 사례를 본다. AI는 필요할 때 `npm run packaging-cases`로 활성 사례 전부의 한 줄 목록을 보고, 고른 3~5개를 `--show`로 원본·그림까지 연다. 대시보드 /packaging-cases(읽기 전용) |
| `packaging-case-sources.json` | `scripts/collect-packaging-cases.mjs`(매일 루프 `packagingCases` 단계, 2026-12-01 신설) | `scripts/collect-packaging-cases.mjs` | 운영 | 3060 이웃 분야 개인·팀 유튜버 채널 목록(한국 15 + 해외 5, 75:25 비율)과 마지막 스캔 시각·영구 실패 쿨다운 기록(방송국·언론·음원·영화사·게임 제외) (12/17부터 기본 꺼짐, `IHM_PACKAGING_CASES=1`일 때만 실행) |
| `transform-sheets/` | 비교 시트(`scripts/transform-sheet.mjs`, 경쟁 영상 리포트를 우리 콘텐츠로 바꾼 한 장 + 우리 쪽 이미지 `images/<영상ID>/`, 2026-11-12 신설) | `scripts/transform-sheet.mjs`, `scripts/next-episode-input.mjs`, `scripts/outlier-report-view.mjs`, `scripts/youtube-analytics-server.mjs`, `.claude/skills/episode-planning/references/01-topic-and-data.md` | 기획 입력(자동) | 경쟁 소재를 쓰는 편은 대본 전에 이 시트를 만든다(좌우 비교, 항목마다 바꾼 이유, 다른 경쟁 영상에서 가져온 것·뺀 것을 이유·근거와 함께). 정산 끝난 컷 그림은 `scripts/archive-cold-media.mjs`로 드라이브 냉장 보관한다. |
| `creator-study/` | 대표님 1:1 발음 과외방(`scripts/creator-study.mjs`, `/api/creator-study`, 2026-11-26 사용자 승인 신설) | `scripts/creator-study.mjs`, `scripts/creator-study-view.mjs`, `scripts/youtube-analytics-server.mjs`, `scripts/next-episode-input.mjs` | 기획 입력(자동) | 기존 제작·승인 흐름과 완전 분리된 대표님 개인 발음 학습 기록(시청자 순서 대본 수정·질문·핵심 단어 입모양 과외·시청자 질문 10가지). |
| `narration-fix-pairs.json` | 대본 수정 시트 반영(`/api/creator-study-apply-script`, `scripts/narration-tells.mjs`의 `appendFixPairs`) | `scripts/narration-tells.mjs`, `scripts/next-episode-input.mjs`, `scripts/outlier-report-view.mjs`, `scripts/creator-study-tutor.mjs`, `scripts/youtube-analytics-server.mjs` | 자동 결정 | 대표님이 고친 말 짝(`고치기 전 → 고친 뒤`)을 누적해 다음 편 비교 시트 대본 칸 분홍 형광펜·AI 확인·전체 검수 프롬프트와 기획 출발 문서에 자동 반영한다. |
| `thumb-feed-cache.json` | 검색 피드 탭(`scripts/thumb-feed.mjs`) | `scripts/youtube-analytics-server.mjs`, `.claude/skills/episode-planning/references/02-title-and-thumbnail.md` | 기획 입력(지시) | 실제 검색 결과 캐시. 썸네일 정할 때 사람이 눈으로 본다. 그대로 둔다 |
| `thumb-impressions.json` | 대시보드 `썸네일 느낌` 탭에서 대표님이 적을 때(`scripts/thumb-impressions.mjs`, 저장하면 자동 올리기) | `scripts/thumb-impressions.mjs`(`npm run thumb-notes -- read`·`learn`), `.claude/skills/episode-planning/references/02-title-and-thumbnail.md` | 기획 입력(지시) | 2026-12-19 신설. 경쟁 롱폼 썸네일마다 "내가 봤다면 이래서 눌렀을 것 같다"와, AI 안에 남긴 고름·아쉬움·버림. AI가 문구를 쓰기 전에 먼저 읽는다 |
| `thumb-episodes.json` | AI가 편을 열거나 안을 올릴 때(`npm run thumb-notes -- start`·`propose`) | `scripts/thumb-impressions.mjs`(대시보드 `썸네일 느낌` 탭, `learn`), `.claude/skills/episode-planning/references/02-title-and-thumbnail.md` | 기획 입력(지시) | 2026-12-19 신설. 편마다 놓은 경쟁 영상·AI 질문·문구·제목·이미지 구상과 해석 표. 판정된 안은 새 안을 올려도 남긴다 |
| `packaging-registry.json` | 제목·썸네일 교체 실험 장부(11/23 교체 6편 V1/V2 기준선, 12/07·12/21 정산용) | `scripts/youtube-analytics-server.mjs` | 운영 | **일반 성과 파일과 분리 보호.** 11월 23일에 제목·썸네일을 교체한 6편의 교체 전 vs 교체 후 비교 기준선 장부(옛 9화 항목 0건). |
| `growth-check-last.json` | 대화 시작 훅(`scripts/session-briefing-hook.mjs`)이 성장 점검에 성공할 때마다 덮어씀(PC마다, 저장소에 안 올림 `.gitignore`) | `scripts/session-briefing-hook.mjs` | 운영 | 시작 훅 안 점검이 두 번 실패하면 이 마지막 재료로 브리핑을 채우고 시각을 표시한다(묶음 4-1, bug-20261211-1). 12/12 새벽 루프 시험이 지도 누락으로 잡아 등록 |
| `publish-rules.json` | 손으로 둔 공개 일정 규칙 | `scripts/growth-check.mjs`, `scripts/youtube-analytics-server.mjs` | 운영 | 공개 간격 점검에 쓰임 |
| `after-publish-done.json` | 공개 후 자동 작업 | `scripts/growth-check.mjs`, `scripts/growth-rules.mjs` | 운영 | 고정 댓글 등 공개 후 할 일 중복 방지 |
| `community-posts.json` | 커뮤니티 독립 운영 보관함(`knowledge/decisions/2026-11-24-community-posts-workflow.md`) | `scripts/post-publish-pipeline.mjs` | 자동 결정 | 2026-11-24 신설. 영상 업로드 폴더와 분리된 주 2~3회 퀴즈·이미지 투표·텍스트 설문·이미지 게시물 보관함(`approved: true` 승인 건만 자동 게시) |
| `analysis-failures.json` | 리포트 분석 실패 기록 | `scripts/daily-loop.mjs`, `scripts/youtube-analytics-server.mjs` | 운영 | 영구 실패 영상을 다시 시도하지 않게 막는다 |
| `daily-loop.json` | 매일 루프(PC마다 따로, 깃 미추적) | `scripts/loop-report.mjs` → `scripts/loop-health.mjs`, `scripts/workflow-map.mjs` | 운영 | 브리핑의 자동 루프 점검 줄 · 연결 지도의 루프 상태. 아래 공유본과 견줘 더 최근 실행을 쓴다 |
| `daily-loop-run.json` | 매일 루프 시작·끝(`scripts/daily-loop.mjs`, PC마다 따로, 깃 미추적 `.gitignore`) | `scripts/loop-report.mjs` | 운영 | 겹쳐 돌기 막기(앞 실행이 끝 표시 없이 3시간 안·살아 있으면 두 번째는 바로 끝) · 새벽 루프 놓친 날 담당 PC 첫 대화가 오늘 이미 시작했는지 판단(2026-12-18, 검사 지적 1로 등록) |
| `daily-loop-shared.json` | 매일 루프(루프 담당 PC만, 데이터 올리기 직전 `scripts/loop-report.mjs`, 2026-12-05) | `scripts/loop-report.mjs` → `scripts/loop-health.mjs`, `scripts/workflow-map.mjs` | 운영 | 실행 기록의 PC 공유본. 루프를 안 돌리는 PC도 지난 새벽 결과(단계별 성공·실패·검사 수)를 본다. 전에는 노트북이 옛 기록으로 "16일째 안 돎"이라 잘못 알렸다 |
| `stage-status-history.json` | 매일 루프 지도 그리기 단계(루프 담당 PC만, `scripts/stage-history.mjs`, 2026-12-06 지도 본문 D-2) | `scripts/stage-history.mjs`(지난 줄과 비교해 바뀐 단계 기록) · 다음 묶음 D-7(상태 확인 시각)·D-8(근거 없음 표시)도 읽을 예정 | 운영 | 단계별 불 색깔(정상·점검·대기·고장) 최근 30회와 바뀐 단계 |
| `pinned-comment-checks.json` | 고정 댓글 고정 누르기·화면 확인(`scripts/pin-comment.mjs`, 새벽 루프 1편씩 + `npm run pin-comment`, 2026-12-06) | `scripts/pin-comment.mjs`(감사 때 이미 화면으로 확인한 편은 다시 안 봄) | 운영 | 영상별 마지막 화면 확인 결과(고정됨·안 됨·댓글 없음·실패)·누름 여부·화면 사진 경로 |
| `studio-import-log.json` | 조사탭 파일 가져오기(`scripts/import-studio-research.mjs`, 2026-12-05) | `scripts/import-studio-research.mjs`(같은 파일의 `STUDIO_IMPORT_LOG_REL`을 연결 지도·브리핑 점검이 불러 조사탭 갈래 판정) | 운영 | 가져오기 실행 기록(최근 30번: 파일·저장·갱신·대기·삭제 수). 오늘 조사탭을 했는지 판정한다. |
| `daily-loop-server.log` | 매일 루프가 띄운 서버의 기록 | `scripts/daily-loop.mjs` | 운영 | 고장 원인 확인용 |
| `briefing-state.json` | 시작 브리핑(`scripts/briefing-sync.mjs`, 깃 미추적·PC 로컬) | `scripts/briefing-sync.mjs`, `scripts/briefing.mjs`, `scripts/session-briefing-hook.mjs` | 운영 | 하루 1회(KST) 자동 브리핑·수집 완료 날짜 기록. 같은 날 이어 가는 새 채팅에서 중복 수집과 브리핑 반복을 막는다(2026-11-20 신설) |
| `briefing-collect.json` | 시작 브리핑 수집(`scripts/briefing.mjs`가 방금 모았을 때 `scripts/briefing-sync.mjs` writeBriefingCollect, 깃 추적·두 PC 공유, 2026-12-14 두 PC 묶음 2) | `scripts/briefing.mjs`(readBriefingCollect → decideCollectForce), `scripts/owner-write-push.mjs`(BRIEFING_COLLECT_FILES로 숫자 파일과 함께 바로 올림) | 운영 | 그날 첫 PC가 수집을 끝낸 날짜·PC·시각·칸(api·studio). 두 번째 PC의 대화 시작 수집은 이 표시가 오늘 것이면 다시 모으지 않고 스튜디오 창도 열지 않는다 |
| `hook-health.json` | 세션 시작 훅(`scripts/session-briefing-hook.mjs`, 깃 미추적·PC 로컬, 2026-12-09 유기적 순환 엔진 1-3) | `scripts/work-memo.mjs`, `scripts/session-briefing-hook.mjs` | 운영 | 세션 시작 훅(클로드·제미나이)의 마지막 정상 실행 시각과 응답 시간(초)을 기록해 `session-hook` 실전 테스트 메모 자동 마감 근거로 쓴다 |
| `competitor-hub-v2/` | 새 기둥 2 통합 허브(`scripts/pillar2-competitor-hub.mjs`, 핵심 3배↑ 43편·시청자 고민 105건 이관 통합) | `scripts/pillar2-competitor-hub.mjs`, `scripts/import-studio-research.mjs`(조사탭 파일 사전 검사·투입), `scripts/outcome-feedback.mjs`, `scripts/daily-loop.mjs`, `scripts/next-episode-input.mjs`, `scripts/youtube-analytics-server.mjs` | 기획 입력(자동) | 2026-12-03~04 3·4차 정비 통합 허브(1시 쇼츠·롱폼 교차+고/저배수 짝, 조사탭 중복 합치기, 3중 방어, 거짓 인용 대조 후 원본 즉시 폐기) |
| `competitor-hub-v2/trend-clips/` | 허브에서 뺀 예능·화제 인물 클립 분석본(지우지 않고 옮김, 장부 `excluded-non-edu` 줄의 제목·조회와 함께 트렌드 섞기 재료) | `scripts/pillar2-competitor-hub.mjs`(`loadTrendClipMaterial`), `scripts/next-episode-input.mjs` | 기획 입력(자동) | 2026-12-06 대표님: 예능도 채널 성격과 맞으면 쓸 수 있다 → 배수 비교에서는 빼고 트렌드 섞기 재료로 |
| `archived-cuts.json` | `scripts/archive-cold-media.mjs` | `scripts/archive-cold-media.mjs`, `scripts/transform-sheet.mjs` | 운영 | 정산 완료 비교 시트 컷 그림의 구글 드라이브 냉장 보관 이력 |

## 지운 것 (2026-11-12 사용자 승인 "전부 지우고 쭉 진행해")

| 지운 것 | 이유 |
|---|---|
| `ab-simulator-state.json`, `idea-board-state.json` | 2026-11-11에 지운 A/B 시뮬레이터·아이디어 보드의 찌꺼기. 읽는 곳 없음 |
| `idea-board-manual-draft.json`(2026-09-13), `thumbnail-registry.json`(2026-08) | 손으로 만든 옛 목록. 읽는 곳 없음 |
| `content-opportunity.json`, `scripts/content-opportunity.mjs`, 서버 `/api/content-opportunity`, `npm run content-opportunity` | 2026-08-28 이후 갱신 없음. 화면도 스킬도 부르지 않았다. 역할별 지속률 기준선 같은 계산이 필요하면 다음 기획 입력 파일에서 지금 데이터로 새로 한다 |
| `snapshots/`, `studio-browser-profile/`, `studio-debug.png` | 2026-11-12 삭제됨(동기화 스냅샷 152개 61MB·구 브라우저 프로필 23MB·디버그 캡처). 쓰는 코드 없음 |
| `studio-research.json`, `studio-research-raw.json`, `outlier-comments/`(38개), `script-insights/`(28개), `scripts/studio-research.mjs`, `scripts/analyze-outlier-comments.mjs`, `scripts/analyze-competitor-script.mjs` | 2026-12-03 기둥 1(`data/keywords/pillar1-keywords.json`) + 기둥 2(`competitor-hub-v2/`) 교체 완료 후 일괄 삭제(`audience-dna.json`은 인용 검증 105건, `outlier-reports/`는 교육 45편만 보존) |
| `data/voicebox.db`, `output/insights/` 비교육 16편, `output/script-insights/` 비교육 파일 | 2026-12-03 2차 정비: 유령 DB(132KB)와 이미 삭제된 비교육 리포트의 잔여 마크다운 일괄 삭제 |
| `market-demand.json`, `keyword-triage.json`, `outlier-reports/`, `speech-patterns.json`, `outlier-frames/`, `audience-dna.json`, `output/insights/`, `output/script-insights/` | 2026-12-04 3·4차 정비: 3배↑ 핵심 43편·시청자 고민 105건을 새 경쟁 허브(`competitor-hub-v2/`)로 이관한 뒤 옛 창고·옛 도구 20건과 함께 일괄 폐기 |
| `knowledge/audits/episode-stage-diagnosis-draft.md` | 2026-12-10 대표님 승인 삭제: 12/09 4축 공식 진단이 `episode-ledger.json`·`next-episode-input.md`·`planning-board.mjs`에 상시 자동 연동되어 정적 수동 초안 표 역할 종료 |

## 데이터 밖에서 쌓이는 분석

| 데이터 | 쓰는 곳 | 쓰임 등급 | 빈틈·조치 |
|---|---|---|---|
| `output/insights/*.md`, `output/script-insights/*.md` (사람이 읽는 리포트, 12/04 폐지) | 없음(경쟁 허브 `competitor-hub-v2/`로 이관) | 없음 | 2026-12-04 3·4차 정비로 폐지돼 현재 다음 기획 입력(16절 포함)에 쓰이지 않는다(경쟁 허브 2절·`--full` 14-B절로 대체) |
| `videos/*/REVIEW.md` (7편), `knowledge/growth/` | `scripts/next-episode-input.mjs` | 기획 입력(자동) | 공개일이 적힌 리뷰의 "다음 영상에 적용할 것"이 다음 기획 입력 5절(지난 교훈, `--full` 5절)로 들어간다(2026-11-12 신설) |
| `knowledge/visual-reference-analysis.md` (2026-09-16, 1편) | 없음 | 없음 | 연출 자료집의 첫 시도. 스킬이 읽지 않는다 → 연출 자료집으로 옮긴다 |

## 가장 큰 빈틈 네 가지 (2026-11-12 확인 → 같은 날 1·3·4번 처리)

1. ~~**우리 영상 성적이 기획으로 돌아오지 않는다.**~~ → 다음 기획 입력 2절(같은 형식 상·하위 비교)로 처리.
2. ~~**경쟁 영상 분석의 핵심(훅, 구조, 설명 방식, 연출)이 화면에만 있다.** 그리고 분석 프롬프트가 우리 철학과 미리 정한 분류로 결과를 왜곡한다.~~ → 합친 아웃라이어 리포트(`outlier-reports/`)가 다음 기획 입력 7절과 연출 자료집으로 들어가고, 분석 프롬프트 세 곳에서 철학·분류 목록을 뺐다(의도 명세 시험이 실제로 보내는 프롬프트를 가로채 확인).
3. ~~**시청자 고민 300개가 순위 없이 쌓이고, AI 추측(26개)이 시청자 고민으로 섞여 있다.**~~ → 다음 기획 입력 5절에서 시청자 댓글 출처만 순위를 낸다. 저장 단계에서 섞이는 것은 4번(합친 리포트)에서 고친다.
4. ~~**"기획 입력(지시)" 등급은 Claude가 그 단계를 건너뛰면 그대로 끊긴다.**~~ → 주요 데이터를 "기획 입력(자동)"으로 올렸다. EP30부터 `BRIEF.md`가 입력 파일을 인용하지 않으면 시험과 브리핑이 알린다. `thumb-feed-cache.json`처럼 사람이 눈으로 보는 것은 지시로 남는다.

## 고치는 순서

1. 이 지도와 시험 — 2026-11-12 완료
2. 찌꺼기 파일 정리 — 2026-11-12 완료
3. **다음 기획 입력 파일** — 2026-11-12 완료: 매일 루프가 위 1·3번 빈틈을 한 장으로 만든다(출처와 표본 수 표시, 표본이 모자라면 "가설"). 기획 스킬 1단계가 이 파일을 먼저 읽고, `BRIEF.md` 기획 근거 칸이 이 파일을 인용하게 해서 4번 빈틈을 줄인다
4. **합친 아웃라이어 리포트와 연출 자료집** — 2026-11-12 완료: 대본·댓글·화면을 한 리포트로 묶고, 철학과 분류 목록을 프롬프트에서 뺀다. 화면 연출은 캡처와 함께 쌓아 제작 단계에서 후보로 꺼낸다
