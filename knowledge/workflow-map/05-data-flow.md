# 데이터 흐름 지도 (자동 생성 — 손으로 고치지 않는다)

> 갱신 2026-12-04 18:34 KST · 갱신 명령 `npm run workflow-map` · 화면: viewer.html의 "📊 데이터 흐름" 탭
> 데이터 46개: 동작 43 · 오래됨 3 · 고장 0 · 아직 없음 0 · 쓰는 곳 없음 8

## 고칠 곳 (고장·오래됨·쓰는 곳 없음)

- ✅ 동작 스튜디오 28일·90일 지표 (`data/youtube/studio-metrics.json`): 쓰는 단계가 지도에 없음 — 연결하거나 삭제 후보
- 🟠 오래됨 공개 첫 7일 노출·클릭률 (`data/youtube/studio-first7d.json`): 자동으로 2일 안에 갱신돼야 하는데 3일 전 갱신
- 🟠 오래됨 나라별 시청 비율 (`data/youtube/audience-countries.json`): 자동으로 2일 안에 갱신돼야 하는데 4일 전 갱신 / 쓰는 단계가 지도에 없음 — 연결하거나 삭제 후보
- ✅ 동작 형식별 기준선 (`data/youtube/baselines.json`): 쓰는 단계가 지도에 없음 — 연결하거나 삭제 후보
- ✅ 동작 매일 루프 실행 기록 (`data/youtube/daily-loop.json`): 쓰는 단계가 지도에 없음 — 연결하거나 삭제 후보
- 🟠 오래됨 통한 요소 누적 (`data/youtube/success-patterns.json`): 자동으로 10일 안에 갱신돼야 하는데 95일 전 갱신 / 쓰는 단계가 지도에 없음 — 연결하거나 삭제 후보
- ✅ 동작 실행 결과 이력 (`data/blog/tech-runs.json`): 쓰는 단계가 지도에 없음 — 연결하거나 삭제 후보
- ✅ 동작 쿠팡 실적 (비공개 드라이브) (`output/blog/private/coupang-reports.json`): 쓰는 단계가 지도에 없음 — 연결하거나 삭제 후보
- ✅ 동작 전체 연결 지도 허브 (`knowledge/workflow-map/README.md`): 쓰는 단계가 지도에 없음 — 연결하거나 삭제 후보

## 데이터별 흐름 (만드는 단계 → 데이터 → 쓰는 단계)

| 상태 | 데이터(파일) | 방식 | 마지막 갱신 | 만드는 단계 | 쓰는 단계 | 관련 논의 |
|---|---|---|---|---|---|---|
| ✅ 동작 | 최신 조회·유입·검색어 (`data/youtube/analytics-latest.json`) | 자동 | 18시간 전 | Y1 | Y1 | - |
| ✅ 동작 | 스튜디오 28일·90일 지표 (`data/youtube/studio-metrics.json`) | 자동 | 방금 | Y1 | - | - |
| 🟠 오래됨 | 공개 첫 7일 노출·클릭률 (`data/youtube/studio-first7d.json`) | 자동 | 3일 전 | Y1 | Y6 | - |
| ✅ 동작 | A/B 테스트 실행 목록 (`data/youtube/studio-ab-tests.json`) | 자동 | 41시간 전 | Y1 | Y6 | - |
| ✅ 동작 | 영상별 전체 기간 시청률·구독 (`data/youtube/video-lifetime.json`) | 자동 | 18시간 전 | Y1 | Y6 | - |
| ✅ 동작 | 시청 유지 곡선(이탈 지점) (`data/youtube/retention`) | 자동 | 18시간 전 | Y1 | Y6 | - |
| 🟠 오래됨 | 나라별 시청 비율 (`data/youtube/audience-countries.json`) | 자동 | 4일 전 | Y1 | - | - |
| ✅ 동작 | 형식별 기준선 (`data/youtube/baselines.json`) | 자동 | 18시간 전 | Y1, Y6 | - | - |
| ✅ 동작 | 썸네일·제목 사례집 (`data/youtube/packaging-cases.json`) | 자동 | 18시간 전 | Y1 | Y3 | 4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비) / 전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비 / 4개 채널 키워드·경쟁 분석 연결하기 |
| ✅ 동작 | 다음 기획 입력 요약 1장 (`data/youtube/next-episode-input.md`) | 자동 | 18시간 전 | Y1 | Y2 | 4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비) / 4개 채널 키워드·경쟁 분석 연결하기 |
| ✅ 동작 | 매일 루프 실행 기록 (`data/youtube/daily-loop.json`) | 자동 | 17시간 전 | Y1 | - | - |
| ✅ 동작 | 새 기둥 1 · 키워드·롱테일 실측 (`data/keywords/pillar1-keywords.json`) | 자동 | 방금 | Y1 | Y1, Y2, E1, C1 | 성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비) / 아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비) / 4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비) / 전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비 / 키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결 |
| ✅ 동작 | 새 기둥 2 · 경쟁 허브 대장 (`data/youtube/competitor-hub-v2/ledger.json`) | 자동 | 방금 | Y1 | Y1, Y2 | 성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비) / 아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비) / 4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비) / 전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비 / 키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결 |
| ✅ 동작 | 채널 영상 목록 (`data/youtube/catalog.json`) | 자동 | 18시간 전 | Y5 | Y1, E1 | - |
| ✅ 동작 | 시청자 댓글 고민 (`data/youtube/competitor-hub-v2/audience-needs.json`) | 수동 | 18시간 전 | - | Y1, Y2, C1 | - |
| ✅ 동작 | 이웃 채널 사례 출처 (`data/youtube/packaging-case-sources.json`) | 수동 | 18시간 전 | - | Y1 | - |
| ✅ 동작 | 영어 블로그 구글 실측 (`data/blog/english-search-console.json`) | 자동+수동 | 18시간 전 | B4, E3 | Y1, E1 | 전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비 / 키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결 |
| ✅ 동작 | 선택 소재 등록 (`data/youtube/idea-board-history.json`) | 수동·AI 작업 | 4일 전 | Y2 | Y2 | - |
| ✅ 동작 | 피치 검증 기록 (`data/youtube/pitch-log.json`) | 수동·AI 작업 | 4일 전 | Y2 | Y2 | - |
| ✅ 동작 | 트렌드 양념(수동 1회 조사 · 12/03 매일 수집 중단) (`data/youtube/korean-trends.json`) | 수동 | 20시간 전 | - | Y2 | 전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비 |
| ✅ 동작 | 비교 시트 저장소 (`data/youtube/transform-sheets`) | 자동+수동 | 20시간 전 | Y3, Y3_REVIEW, Y6 | Y3_REVIEW, Y4, Y5_REVIEW | - |
| ✅ 동작 | 새 경쟁 허브 분석본 (`data/youtube/competitor-hub-v2/items`) | 수동 | 방금 | - | Y3 | - |
| ✅ 동작 | 대표님 고친 말 짝 (`data/youtube/narration-fix-pairs.json`) | 수동 | 3일 전 | - | Y3, Y3_REVIEW | - |
| ✅ 동작 | 대표님 발음 과외방 (`data/youtube/creator-study`) | 수동 | 4일 전 | - | Y3 | - |
| ✅ 동작 | 검색 피드 비교 캐시 (`data/youtube/thumb-feed-cache.json`) | 수동 | 17시간 전 | - | Y3 | - |
| ✅ 동작 | 고정 댓글 게시 기록 (`data/youtube/after-publish-done.json`) | 자동 | 3일 전 | Y5 | Y5 | - |
| ✅ 동작 | 공개 간격 규칙 (`data/youtube/publish-rules.json`) | 수동 | 28일 전 | - | Y5 | - |
| 🟠 오래됨 | 통한 요소 누적 (`data/youtube/success-patterns.json`) | 자동 | 95일 전 | Y6 | - | - |
| ✅ 동작 | 공개 첫 7일 조회수 (`data/youtube/views-7d.json`) | 수동 | 18시간 전 | - | Y6 | - |
| ✅ 동작 | 발행 대기열 (`data/blog/tech-queue.json`) | 자동 | 6일 전 | B1 | B2 | 4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비) |
| ✅ 동작 | 옛 서치 콘솔 검색어 (`data/blog/sources`) | 수동 | 9일 전 | - | B1 | 전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비 |
| ✅ 동작 | 구글 색인·노출 실측 (`data/blog/search-console.json`) | 자동 | 방금 | B4 | B1 | 키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결 |
| ✅ 동작 | 기존 발행 글 목록 (`data/blog/tech-posts.json`) | 자동 | 6일 전 | B3 | B1, B2, B2_REVIEW, B4 | - |
| ✅ 동작 | 블로그 초안 보관 (`data/blog/drafts`) | 자동 | 24시간 전 | B2 | B2_REVIEW | - |
| ✅ 동작 | 3연속 실패 시 멈춤 기록 (`data/blog/tech-paused.json`) | 자동 | 24시간 전 | B2_REVIEW, B4_REVIEW | B3 | - |
| ✅ 동작 | 실행 결과 이력 (`data/blog/tech-runs.json`) | 자동 | 방금 | B3 | - | - |
| ✅ 동작 | 블로그 계정·ID 정보 (`data/blog/blogs.json`) | 수동 | 3일 전 | - | B3, E3 | - |
| ✅ 동작 | 쿠팡 실적 (비공개 드라이브) (`output/blog/private/coupang-reports.json`) | 자동 | 8시간 전 | B4 | - | - |
| ✅ 동작 | 서치 콘솔·애드센스·쿠팡 점검표 (`data/blog/signal-checks.json`) | 수동 | 8일 전 | - | B4_REVIEW | - |
| ✅ 동작 | 영어 블로그 초안 보관 (`data/blog/english-drafts`) | 수동·AI 작업 | 3일 전 | E1, E2 | E2, E2_REVIEW, E3 | - |
| ✅ 동작 | 기존 영어 블로그 글 (`data/blog/english-posts.json`) | 수동·AI 작업 | 18시간 전 | E3 | E1, E2 | 아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비) / 4개 채널 키워드·경쟁 분석 연결하기 |
| ✅ 동작 | 커뮤니티 독립 보관함 (`data/youtube/community-posts.json`) | 자동+수동 | 18시간 전 | C1, C1_REVIEW, C2 | C1_REVIEW, C2 | 아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비) / 4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비) |
| ✅ 동작 | 전체 연결 지도 허브 (`knowledge/workflow-map/README.md`) | 자동 | 방금 | S_REVIEW | - | 큰 변경은 마인드맵으로 먼저 보고 결정하기 |
| ✅ 동작 | 마지막 위키 정리일 (`knowledge/wiki-maintenance-state.json`) | 수동 | 7일 전 | - | S_REVIEW | - |
| ✅ 동작 | 데이터 소비 지도 (`knowledge/data-consumption-map.md`) | 수동 | 방금 | - | S_REVIEW | 성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비) / 4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비) |
| ✅ 동작 | 설계 논의 과정 기록 (`knowledge/workflow-map/discussions.json`) | 수동 | 방금 | - | S_REVIEW | - |

## 단계별 정책·규칙

### Y1 매일 자동 수집 — 유튜브 · 자동 · 🔴 고장
- 언제: 매일 새벽 자동 루프(또는 수동 실행) 시 자동 실행
- 승인·자동: 완전 자동 (실패 시 아침 브리핑 경고)
- 지금 문제: 매일 루프 실패 단계: pillar2Hub(EBUSY: resource busy or locked, rmdir 'C:\Users\yunyo\AppData\Local\Temp\hub-v2-), studioExport(스튜디오 수집이 이미 실행 중임(다른 실행이 끝난 뒤 다시)), studioFirst7d(스튜디오 수집이 이미 실행 중임(다른 실행이 끝난 뒤 다시)), studioAbTests(스튜디오 수집이 이미 실행 중임(다른 실행이 끝난 뒤 다시))
- 정책·규칙 문서: 데이터 소비 지도(`knowledge/data-consumption-map.md`), 유튜브 운영 지도(`knowledge/youtube-operations.md`)
- 도구: 매일 자동 루프(`scripts/daily-loop.mjs`), 네이버 월 검색량 실측(`scripts/blog/keyword-volume.mjs`), 다음 기획 입력 생성(`scripts/next-episode-input.mjs`), 스튜디오 28일·90일 지표 수집(`scripts/studio-export.mjs`), 공개 첫 7일 노출·클릭률 수집(`scripts/studio-first7d.mjs`), A/B 테스트 표시 수집(`scripts/studio-ab-tests.mjs`), 전체 기간 시청률·구독 수집(`scripts/video-lifetime.mjs`), 시청 유지 곡선 수집(`scripts/retention-curves.mjs`), 나라별 시청 비율 수집(`scripts/audience-countries.mjs`), 비교 시트 첫 7일 결과 채우기(`scripts/sheet-outcomes.mjs`), 형식별 기준선 계산(`scripts/baseline.mjs`), 사례집 자동 수집(`scripts/collect-packaging-cases.mjs`), 기둥 1 키워드·롱테일 입구(`scripts/pillar1-keywords.mjs`), 기둥 2 경쟁 허브(`scripts/pillar2-competitor-hub.mjs`), 2축 성과 되먹임·3중 방어(`scripts/outcome-feedback.mjs`), 구글 드라이브 2단 냉장 보관(`scripts/archive-cold-media.mjs`)
- 관련 논의: 성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비)(반영됨) / 아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)(반영됨) / 4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)(반영됨) / 채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영(반영됨) / 전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비(반영됨) / 키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결(반영됨) / 4개 채널 키워드·경쟁 분석 연결하기(반영됨)

### Y2 기획·소재 고르기 — 유튜브 · AI 제안·대표 선택 · ✅ 동작
- 언제: 새 에피소드 기획을 시작할 때
- 승인·자동: AI 제안 후 대표님 소재 선택
- 정책·규칙 문서: 유튜브 운영 지도(`knowledge/youtube-operations.md`), 채널 데이터 현황(`knowledge/channel-data-snapshot.md`)
- 도구: 기둥 1 · 키워드 창고(`scripts/pillar1-keywords.mjs`), 기둥 2 · 경쟁 허브(`scripts/pillar2-competitor-hub.mjs`), 피치 기록(`scripts/pitch-log.mjs`), 조사탭 결과 가져오기(수동 하루 1회)(`scripts/import-studio-research.mjs`), 국내 인기 급상승 조사(수동 1회)(`scripts/korean-trends.mjs`)
- 관련 논의: 성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비)(반영됨) / 아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)(반영됨) / 4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)(반영됨) / 채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영(반영됨) / 전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비(반영됨) / 키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결(반영됨) / 4개 채널 키워드·경쟁 분석 연결하기(반영됨)

### Y3 비교 시트·대본 작성 — 유튜브 · AI 작업 · ✅ 동작
- 언제: 소재 확정 후 제목·썸네일·대본을 잡을 때
- 승인·자동: 초안 작성 (Y3-검수 통과 후 승인 요청)
- 정책·규칙 문서: 비교 시트 지침(`knowledge/playbooks/comparison-sheet-playbook.md`), 대표님 말하기 결 카드(`knowledge/creator-voice-card.md`), 6개 채널 설명 도구(`knowledge/pedagogy-toolbox-2026-11-26.md`), 대본·나레이션 규칙(`knowledge/script-rules.md`), 썸네일 전략(`knowledge/thumbnail-strategy.md`), 클릭 사례 모음(`knowledge/click-references.md`)
- 도구: 비교 시트 생성·검사(`scripts/transform-sheet.mjs`), 사례집 조회(`scripts/packaging-cases.mjs`)
- 관련 논의: 4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)(반영됨) / 전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비(반영됨) / 4개 채널 키워드·경쟁 분석 연결하기(반영됨)

### Y3-검수 시트·대본 검수 (승인 관문 1) — 유튜브 · 대표 승인 · ✅ 동작
- 언제: 비교 시트·대본 초안 직후, 대표님께 승인 올리기 전
- 승인·자동: 자동 바닥선 검사 + 백지 눈 1회 검수 → 대표님 시트 승인
- 정책·규칙 문서: 비교 시트 지침(`knowledge/playbooks/comparison-sheet-playbook.md`), 대표님 말하기 결 카드(`knowledge/creator-voice-card.md`)
- 점검 항목: FACT-CHECK.md 표 선행 여부 / AI 티 71규칙 (slop-rewrite) 점검 / 금지어·학술 전문용어 차단 / 한국어 말투 자연스러움 비교 / 짚은 티 7기준·대표님 고침 짝 대조 / 기출 소재·단어·사례집 편중 경고 / 백지 눈 7가지 기준 1회 검수 (blind-review) / 트렌드 검토(trendRef) 기록 확인
- 도구: 금지어·전문용어 검사(`scripts/check-banned-terms.mjs`), 말투 자연스러움 비교(`scripts/check-narration-naturalness.mjs`), 짚은 티·고침 짝 검사(`scripts/narration-tells.mjs`), 소재·단어 중복 검사(`scripts/check-sameness.mjs`), 시트 규칙·사례 편중 검사(`scripts/transform-sheet.mjs`)

### Y4 화면·음성·영상 제작 — 유튜브 · AI 작업 · ✅ 동작
- 언제: Gate 1(비교 시트) 대표님 승인 완료 직후
- 승인·자동: 제작 완료 후 Y4-검수(승인 관문 2)로 정지
- 정책·규칙 문서: 영상 제작 표준 10단계(`knowledge/VIDEO_WORKFLOW.md`), HyperFrames 연출 기준(`knowledge/hyperframes-prompting.md`), 화면 컴포지션 규칙(`knowledge/composition-rules.md`), 제작·글자·음성 규칙(`knowledge/production-rules.md`), 영상 효과 50가지(`knowledge/video-effects-toolbox-2026-11-23.md`), 무료 생성 도구·우선순위(`knowledge/free-generation-tools.md`), 구글 AI 프롬프트 기준(`knowledge/google-ai-studio-prompting.md`)
- 도구: AI Studio 이미지 생성(`scripts/generate-aistudio-image.mjs`), 음성(TTS) 생성(`scripts/generate-aistudio-speech.mjs`), 배경음악 생성(`scripts/generate-aistudio-music.mjs`), 영상 클립 생성(`scripts/generate-aistudio-video.mjs`)

### Y4-검수 렌더 전 검수 (승인 관문 2) — 유튜브 · 대표 승인 · ✅ 동작
- 언제: HyperFrames 구성·음성·이미지 완성 후 최종 렌더 직전
- 승인·자동: 자동 4종 검사 통과 후 대표님 명시 승인 시에만 렌더
- 정책·규칙 문서: 영상 제작 표준 9단계(`knowledge/VIDEO_WORKFLOW.md`), 쇼츠 34px·상하 띠 기준(`knowledge/composition-rules.md`), 워터마크 0px·금지어 안전선(`knowledge/youtube-operations.md`)
- 점검 항목: AI 이미지·영상 4모서리 워터마크 0px / 쇼츠 상단 0.5초 훅·아래 정보 띠·글자 34px+ / 음성 낭독 길이↔컷 길이 예산 일치 / 금지어·화면 글자 레이아웃 검사 / HyperFrames 구조 검사 (hyperframes check) / 대표님 명시 승인 후 최종 렌더
- 도구: 워터마크 4모서리 확인(`scripts/watermark-crop.mjs`), 화면 글자·여백 검사(`scripts/check-text-layout.mjs`), 음성·컷 싱크 관문(`scripts/production-gate.mjs`), 금지어 검사(`scripts/check-banned-terms.mjs`)
- 관련 논의: 채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영(반영됨)

### Y5-검수 업로드 전 검수 (승인 관문 3) — 유튜브 · 대표 승인 · ✅ 동작
- 언제: 렌더 완료 후 업로드 패키지를 묶고 유튜브에 올리기 직전
- 승인·자동: 목차↔실제 시간 대조 + AI 표시·재생목록 확인 → 대표님 업로드 승인
- 정책·규칙 문서: 업로드 안전선(`knowledge/youtube-operations.md`)
- 점검 항목: 설명란 목차 시간↔실제 영상 timeline.json 대조 / AI 사용 표시(containsSyntheticMedia: true) 확인 / 형식별 기본 재생목록 연결 확인 / 대표님 최종 업로드 승인
- 도구: 시트→패키지+목차 시간 대조(`scripts/package-from-sheet.mjs`), 업로드 패키지 조립(`scripts/build-upload-package.mjs`)
- 관련 논의: 채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영(반영됨)

### Y5 예약·업로드·사후 마무리 — 유튜브 · 자동 · ✅ 동작
- 언제: Gate 3(업로드) 대표님 최종 승인 직후
- 승인·자동: 예약·업로드 후 사후 7단계 자동 마무리 (롱폼은 3쌍 A/B 테스트)
- 정책·규칙 문서: 예약·A/B·AI 표시 규칙(`knowledge/youtube-operations.md`)
- 도구: 자동 예약 단일 경로(`scripts/youtube-publisher.mjs`), 쇼츠 단건 업로드(`scripts/studio-upload.mjs`), 사후 고정 댓글·연결(`scripts/post-publish-pipeline.mjs`)
- 관련 논의: 채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영(반영됨)

### Y6 7일·28일 성과 정산 — 유튜브 · 자동 · ✅ 동작
- 언제: 영상 공개 후 7일·28일이 지났을 때 (매일 루프·정산 스킬)
- 승인·자동: 실측 숫자 정산 후 Y2 기획 입력·기준선으로 자동 되먹임
- 정책·규칙 문서: 스타일 실험 기록(`knowledge/style-experiments.md`), 규칙 세 층(`knowledge/rule-tiers.md`)
- 도구: 7일 성적 판정(`scripts/planning-outcome.mjs`), 비교 시트 정산(`scripts/sheet-outcomes.mjs`), 기준선 갱신(`scripts/baseline.mjs`), 통한 요소 기록(`scripts/success-patterns.mjs`)
- 관련 논의: 성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비)(반영됨)

### B1 블로그 주제·검색량 보충 — 가전 블로그 · 자동 · ✅ 동작
- 언제: 블로그 대기열이 6개 미만으로 줄거나 새 주제를 넣을 때
- 승인·자동: 검색 수요·구글 색인 실측 확인 후 대기열 추가
- 정책·규칙 문서: 블로그 운영 지침(`knowledge/playbooks/blog-operations.md`), 블로그 SEO 실증 자료집(`knowledge/blog-seo-affiliate-research-2026-11-26.md`), 11/28 블로그 벤치마크 요약 (글쓰기 연결)(`data/blog/benchmarks/2026-11-28-summary.md`)
- 도구: 네이버 월 검색량 조회(`scripts/blog/keyword-volume.mjs`), 옛 검색어 금융·개발 잡음 자동 차단(`scripts/blog/old-sc-queries.mjs`)
- 관련 논의: 4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)(반영됨) / 채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영(반영됨) / 전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비(반영됨) / 키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결(반영됨) / 4개 채널 키워드·경쟁 분석 연결하기(반영됨)

### B2 블로그 초안·대표 이미지 작성 — 가전 블로그 · 자동 · ✅ 동작
- 언제: 월·수·금 자동 실행(또는 수동 실행) 시 대기열 1건을 꺼낼 때
- 승인·자동: 초안·쿠팡 링크·대표 이미지 생성 후 B2-검수로 전달
- 정책·규칙 문서: 블로그 글쓰기 지침(`scripts/blog/prompts/tech-post.md`), 블로그 운영 지침(`knowledge/playbooks/blog-operations.md`), 11/28 1회 수동 조사 22편 요약(자동 갱신·상위 글 자동 수집 없음)(`data/blog/benchmarks/2026-11-28-summary.md`)
- 도구: 초안 작성(`scripts/blog/write-tech-post.mjs`), 11/28 벤치마크 요약을 글쓰기에 넣기(`scripts/blog/benchmark-summary.mjs`), 기둥 1 · 가전블로그 키워드 연결(`scripts/pillar1-keywords.mjs`), 대표 이미지 생성(`scripts/blog/hero-image.mjs`), 대표 이미지 합성(`scripts/blog/hero-stage.mjs`), 쿠팡 링크·대가 문구(`scripts/blog/coupang-partners.mjs`)
- 관련 논의: 성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비)(반영됨) / 아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)(반영됨) / 4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)(반영됨) / 전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비(반영됨) / 키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결(반영됨) / 4개 채널 키워드·경쟁 분석 연결하기(반영됨)

### B2-검수 발행 전 2중 검수 — 가전 블로그 · 자동 · ✅ 동작
- 언제: 블로그 초안 생성 직후, 블로거에 올리기 직전
- 승인·자동: 자동 규칙 검사(3연속 실패 시 자동 멈춤) + 독자 눈 검수
- 정책·규칙 문서: 블로그 정책·안전선(`knowledge/playbooks/blog-operations.md`)
- 점검 항목: 금지어·대가성 문구·출처 유효성 검사 / 같은 갈래 내부 링크 존재·개수 검사 / AI 티 71규칙 바닥선 검사 / 3연속 실패 시 자동 발행 즉시 멈춤 / 독자 눈 검수 (reader-review)
- 도구: 금지어·링크·AI 티·출처 검사(`scripts/blog/check-post.mjs`), 독자 눈 검수(`scripts/blog/reader-review.mjs`)
- 관련 논의: 4개 채널 키워드·경쟁 분석 연결하기(반영됨)

### B3 블로그 자동 발행 — 가전 블로그 · 자동 · 🔴 고장
- 언제: B2-검수 통과 및 멈춤 상태가 아닐 때(월·수·금 무인 실행)
- 승인·자동: 완전 자동 발행 (멈춤 상태면 즉시 중단)
- 지금 문제: 블로그 자동 발행 멈춤 (임시 글 1편(lg-membership-points-use-and-convert) 대표님 확인 전까지 무인 실행 일시 대기(2026-12-03))
- 정책·규칙 문서: 블로그 운영 지침(`knowledge/playbooks/blog-operations.md`)
- 도구: 무인 발행 실행기(`scripts/blog/tech-run.mjs`), 블로거 API 발행(`scripts/blog/publish-post.mjs`), 이미지 업로드(`scripts/blog/blogger-image-upload.mjs`), 발행 글 설정(`scripts/blog/blogger-post-settings.mjs`)
- 관련 논의: 4개 채널 키워드·경쟁 분석 연결하기(반영됨)

### B4 구글 색인·쿠팡 실적 수집 — 가전 블로그 · 자동 · ✅ 동작
- 언제: 무인 실행마다 또는 수동 수집 시
- 승인·자동: 실측 수집 후 아침 브리핑과 B1 주제 선정에 반영
- 정책·규칙 문서: 색인 벽·실적 기준(`knowledge/playbooks/blog-operations.md`)
- 도구: 구글 서치 콘솔 수집 (가전·영어)(`scripts/blog/search-console.mjs`), 쿠팡 실적 수집(`scripts/blog/coupang-reports.mjs`), 브리핑 상태 요약(`scripts/blog/blog-status.mjs`)
- 관련 논의: 전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비(반영됨) / 키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결(반영됨) / 4개 채널 키워드·경쟁 분석 연결하기(반영됨)

### B4-검수 주간 3대 경고 점검 (승인 관문) — 가전 블로그 · 자동(경고 시 대표 승인) · 🔴 고장
- 언제: 주 1회(7일마다) 또는 아침 브리핑 경고 점검 알림 시
- 승인·자동: 경고 감지 시 자동 발행 즉시 정지 → 대표님 승인 전 재개 금지
- 지금 문제: 멈춤 상태 — 대표님 승인 전 재개 금지 / 주간 경고 점검 7일 경과 또는 기록 없음
- 정책·규칙 문서: 유튜브와 동일 애드센스 보호(`knowledge/playbooks/blog-operations.md`)
- 점검 항목: 구글 서치 콘솔 직접 조치·보안 문제 점검 / 구글 애드센스 정책 센터 위반·제한 점검 / 쿠팡 파트너스 공지·이메일 경고 점검 / 경고 시 즉시 멈춤 (유튜브 동일 애드센스 보호 · 승인 전 재개 금지)
- 도구: 7일 경과·경고 판정(`scripts/blog/blog-status.mjs`), 멈춤 상태 저장(`scripts/blog/blog-store.mjs`)
- 관련 논의: 4개 채널 키워드·경쟁 분석 연결하기(반영됨)

### E1 영어 블로그 소재·검색어 선정 — 영어 블로그 · AI 작업 · ✅ 동작
- 언제: 유튜브 영상 공개·예약 후 복습 글을 쓸 때
- 승인·자동: 검색 수요·유튜브 복습 주제 확인 후 초안 대상 선정
- 정책·규칙 문서: 블로그 운영 지침(`knowledge/playbooks/blog-operations.md`)
- 도구: 네이버 월 검색량 조회(`scripts/blog/keyword-volume.mjs`)
- 관련 논의: 성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비)(반영됨) / 아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)(반영됨) / 4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)(반영됨) / 채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영(반영됨) / 전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비(반영됨) / 키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결(반영됨) / 4개 채널 키워드·경쟁 분석 연결하기(반영됨)

### E2 영어 복습 글·미니 과외방 작성 — 영어 블로그 · AI 작업 · ✅ 동작
- 언제: E1 소재 확정 후 본문·발음 복습 카드·대표 이미지를 만들 때
- 승인·자동: 초안·대표 이미지 생성 후 E2-검수로 전달
- 정책·규칙 문서: 블로그 운영 지침(`knowledge/playbooks/blog-operations.md`), 영어 블로그 테마(`scripts/blog/english-theme.css`)
- 도구: 기둥 1 · 영어블로그 키워드 연결(`scripts/pillar1-keywords.mjs`), 대표 이미지 생성(`scripts/blog/hero-image.mjs`), 대표 이미지 합성(`scripts/blog/hero-stage.mjs`)
- 관련 논의: 성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비)(반영됨) / 아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)(반영됨) / 4개 채널 키워드·경쟁 분석 연결하기(반영됨)

### E2-검수 영어 블로그 2중 검수 — 영어 블로그 · 자동 · ✅ 동작
- 언제: 영어 블로그 초안 작성 직후, 블로거에 올리기 직전
- 승인·자동: 자동 바닥선 검사 + 독자 눈 검수 통과 시 발행
- 정책·규칙 문서: 블로그 정책·안전선(`knowledge/playbooks/blog-operations.md`)
- 점검 항목: 학술 전문용어·금지어 차단 / AI 티 71규칙 바닥선 검사 / 원본 유튜브 영상 링크·복습 소리 확인 / 독자 눈 검수 (reader-review)
- 도구: 금지어·링크·AI 티·출처 검사(`scripts/blog/check-post.mjs`), 독자 눈 검수(`scripts/blog/reader-review.mjs`)
- 관련 논의: 4개 채널 키워드·경쟁 분석 연결하기(반영됨)

### E3 영어 블로그 발행·유튜브 연계 — 영어 블로그 · AI 작업 · ✅ 동작
- 언제: E2-검수를 통과해 english.d40m.com에 올릴 때
- 승인·자동: 발행 기록 저장 후 유튜브·커뮤니티 복습 링크와 연결
- 정책·규칙 문서: 블로그 운영 지침(`knowledge/playbooks/blog-operations.md`)
- 도구: 블로거 API 발행(`scripts/blog/publish-post.mjs`), 이미지 업로드(`scripts/blog/blogger-image-upload.mjs`), 발행 글 설정(`scripts/blog/blogger-post-settings.mjs`), 영어 블로그 구글 실측 수집(`scripts/blog/search-console.mjs`)
- 관련 논의: 아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)(반영됨) / 전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비(반영됨) / 키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결(반영됨) / 4개 채널 키워드·경쟁 분석 연결하기(반영됨)

### C1 커뮤니티 퀴즈·투표·설문 초안 — 커뮤니티 · AI 작업 · ✅ 동작
- 언제: 주 2~3회 분량 커뮤니티 게시물 초안을 묶어 만들 때
- 승인·자동: 승인 대기(approved: false) 상태로 보관함에 저장
- 정책·규칙 문서: 커뮤니티 독립 운영안(`knowledge/decisions/2026-11-24-community-posts-workflow.md`)
- 관련 논의: 성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비)(반영됨) / 아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)(반영됨) / 4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)(반영됨) / 전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비(반영됨) / 키워드 조사 → 잡음 제거 → 유튜브·블로그 전체 연결(반영됨)

### C1-검수 커뮤니티 안전선·일괄 승인 — 커뮤니티 · 대표 승인 · 🟠 점검 필요
- 언제: 커뮤니티 게시물 초안 묶음이 준비되었을 때
- 승인·자동: 내부 번호·금지어·글자 수·이미지·중복 자동 차단 → 대표님 일괄 승인
- 지금 문제: 일괄 승인 대기 게시물 7건
- 정책·규칙 문서: 커뮤니티 안전 가드(`knowledge/decisions/2026-11-24-community-posts-workflow.md`)
- 점검 항목: 내부 번호(EP) 노출 차단 / 금지어·전문용어 차단 / 형식별 글자 수·이미지 파일 존재 확인 / 24시간 만료·중복 게시 방지 / 대표님 일괄 승인 (approved: true)
- 도구: 게시 전 안전 가드 검사(`scripts/post-publish-pipeline.mjs`), 금지어 검사(`scripts/banned-terms.mjs`)
- 관련 논의: 아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)(반영됨) / 4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)(반영됨)

### C2 커뮤니티 자동 게시·성과 확인 — 커뮤니티 · 자동 · ✅ 동작
- 언제: 승인된 게시물이 있고 예약 시각에 도달했을 때
- 승인·자동: 스튜디오 크롬 자동 게시 + 실제 노출 확인 (4주 뒤 성과 정산)
- 정책·규칙 문서: 4주 시험 정산 기준(`knowledge/decisions/2026-11-24-community-posts-workflow.md`)
- 도구: 스튜디오 자동 게시(`scripts/post-publish-pipeline.mjs`)
- 관련 논의: 아침 브리핑 알림판 · 4채널 배관 · 새 키워드·경쟁 허브 탭 교체 (3차 정비)(반영됨) / 4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)(반영됨)

### S-검수 공통 규칙·저장·위키 건강 점검 — 공통 규칙 · 자동 · ✅ 동작
- 언제: 저장(커밋) 시 · 테스트 시 · 14일 주기 위키 점검 시
- 승인·자동: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 정책·규칙 문서: 공통 운영 지도 (190줄 상한)(`AGENTS.md`), 지식 전체 목차(`knowledge/index.md`)
- 점검 항목: AGENTS.md 190줄·22KB·실수 정원 10개 상한 / 스킬 260줄 이하·양쪽 AI(.agents/.claude) 일치 / knowledge 깨진 링크·핵심 고아 문서 0건 / 가짜 성과 숫자·과장 완료 표현 저장 차단 / 14일 주기 위키 정리 도래 확인
- 도구: 저장 전 안전 검사(`scripts/commit-guard.mjs`), 지식·스킬 거버넌스 검사(`scripts/lint-knowledge.mjs`), 데이터 소비 지도 시험(`scripts/tests/data-consumption-map.test.mjs`), 루프·위생 화재경보기(`scripts/loop-health.mjs`)
- 관련 논의: 성과 2축 자동 되먹임 · 경쟁 허브 3중 방어 · 옛 창고·도구 일괄 단일화 (4차 정비)(반영됨) / 4채널 데이터 생명주기 · 중복 차단 · 보관 정리 기준 (2차 정비)(반영됨) / 큰 변경은 마인드맵으로 먼저 보고 결정하기(반영됨)
