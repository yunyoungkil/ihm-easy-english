---
markmap:
  colorFreezeLevel: 2
  initialExpandLevel: 3
---

<!-- 자동 생성 문서: npm run workflow-map (손으로 수정하지 않음) -->
# 전체 운영 연결 지도 (2026-12-03 20:23 KST)

## 유튜브 흐름 (Y1~Y6 + 3대 검수)
### 🟢 정상 · Y1 매일 자동 수집
- 언제 켜짐: 매일 새벽 자동 루프(또는 수동 실행) 시 자동 실행
- 승인·자동: 완전 자동 (실패 시 아침 브리핑 경고)
- 반영된 논의 결정 (3)
  - [🟢 가동] ① 네이버·구글 조사 → AI 3칸 잡음 제거(통과·보류·제외) — 유튜브 5소스(네이버 실측 35건·댓글·영어 서치 콘솔 매일 루프 포함)·3단계 분류(유지 39/보류 2/제외 11)·2서랍(A 11/B 28) 가동 중
  - [🟢 가동] ② 스튜디오 두 갈래 교차 판정(겹침·폭발·검색) → 수확·탐색·휴식 3칸 기획 — 기획 입력 22절(2서랍·네이버 실측) + 기획 지침서 4가지 통과 검증 가동 · 주제 검색 소량 검증/커뮤니티 시험은 자율 적용
  - [🟢 가동] 경쟁 키워드·시너지 핵심 1줄 전달 — 기획 입력서 자동 출력 가동 중 (검색어 3곳 분담 12/14 대기)
- 붙는 스킬: 없음 (코드/규칙 직접 실행)
- 돌아가는 도구 (6)
  - 매일 자동 루프 (`scripts/daily-loop.mjs`)
  - 키워드 3칸·2서랍·네이버 실측 (`scripts/keyword-triage.mjs`)
  - 네이버 월 검색량 실측 (`scripts/blog/keyword-volume.mjs`)
  - 다음 기획 입력 생성 (`scripts/next-episode-input.mjs`)
  - 국내 트렌드 수집(잡음 차단) (`scripts/korean-trends.mjs`)
  - 사례집 자동 수집 (`scripts/collect-packaging-cases.mjs`)
- 끌어오는 데이터 (입력 6 · 출력 12)
  - 입력: 채널 영상 목록 (`data/youtube/catalog.json`)
  - 입력: 경쟁 채널·키워드 (`data/youtube/market-demand.json`)
  - 입력: 이웃 채널 사례 출처 (`data/youtube/packaging-case-sources.json`)
  - 입력: 시청자 댓글 고민 (`data/youtube/audience-dna.json`)
  - 입력: 채널 검색어·유입 실측 (`data/youtube/analytics-latest.json`)
  - 입력: 영어 블로그 구글 실측 (`data/blog/english-search-console.json`)
  - 출력: 최신 조회·유입·검색어 (`data/youtube/analytics-latest.json`)
  - 출력: 스튜디오 28일·90일 지표 (`data/youtube/studio-metrics.json`)
  - 출력: 공개 첫 7일 노출·클릭률 (`data/youtube/studio-first7d.json`)
  - 출력: A/B 테스트 실행 목록 (`data/youtube/studio-ab-tests.json`)
  - 출력: 스튜디오 조사 우수 후보 (`data/youtube/studio-research.json`)
  - 출력: 국내 화제 14일(해외 중지·잡음 차단) (`data/youtube/korean-trends.json`)
  - 출력: 키워드 3칸·2서랍·네이버 실측 (`data/youtube/keyword-triage.json`)
  - 출력: 썸네일·제목 사례집 (`data/youtube/packaging-cases.json`)
  - 출력: 다음 기획 입력 요약 1장 (`data/youtube/next-episode-input.md`)
  - 출력: 매일 루프 실행 기록 (`data/youtube/daily-loop.json`)
  - 출력: 새 기둥 1 · 키워드·롱테일 실측 (`data/keywords/pillar1-keywords.json`)
  - 출력: 새 기둥 2 · 경쟁 허브 대장 (`data/youtube/competitor-hub-v2/ledger.json`)
- 참고자료·규칙 (2)
  - 데이터 소비 지도 (`knowledge/data-consumption-map.md`)
  - 유튜브 운영 지도 (`knowledge/youtube-operations.md`)
- 현재 상태: 정상 연결·가동 중

### 🟢 정상 · Y2 기획·소재 고르기
- 언제 켜짐: 새 에피소드 기획을 시작할 때
- 승인·자동: AI 제안 후 대표님 소재 선택
- 검수 세부 항목 (3)
  - 기획 전 0.1초 방화벽 (기획 입력 22절 상단 48h 신선도 자동 점검 가동)
  - 2서랍 자유 조립(서랍 A 큰 주제 · 서랍 B 구체 소재) + 수확·탐색·휴식 3칸 확인
  - 소재 후보 4가지 통과 검증(2초 포장 · 3층 확장 · 첫 15초 즉각 증명 · 과거 실패 대조)
- 반영된 논의 결정 (5)
  - [🟢 가동] ② 스튜디오 두 갈래 교차 판정(겹침·폭발·검색) → 수확·탐색·휴식 3칸 기획 — 기획 입력 22절(2서랍·네이버 실측) + 기획 지침서 4가지 통과 검증 가동 · 주제 검색 소량 검증/커뮤니티 시험은 자율 적용
  - [🟢 가동] 🛡️ 유튜브 기획 전 0.1초 방화벽(신선도·중복·분류 누락) — 기획 입력 22절 상단 48시간 신선도 + 기출 중복 59건 방화벽 자동 점검 가동 중
  - [🟢 가동] 경쟁 키워드·시너지 핵심 1줄 전달 — 기획 입력서 자동 출력 가동 중 (검색어 3곳 분담 12/14 대기)
  - [🟡 예정] 커뮤니티 반응 다음 기획 되먹임 — 투표·댓글 반응 → 다음 기획 되먹임 연결 예정
  - [🟢 가동] 큰 변경 전 논의 과정 먼저 올리기 — AGENTS.md 반영 · 완료 시 전체 지도 자동 전파
- 붙는 스킬 (1)
  - episode-planning (`.agents/skills/episode-planning/SKILL.md`)
- 돌아가는 도구 (3)
  - 경쟁·시장 수요 (`scripts/market-demand.mjs`)
  - 기획 전 0.1초 방화벽(22절 신선도 자동 점검) (`scripts/keyword-triage.mjs`)
  - 피치 기록 (`scripts/pitch-log.mjs`)
- 끌어오는 데이터 (입력 8 · 출력 2)
  - 입력: 다음 기획 입력 1장 (`data/youtube/next-episode-input.md`)
  - 입력: 키워드 3칸·2서랍·네이버 실측 (`data/youtube/keyword-triage.json`)
  - 입력: 경쟁 채널·기회 점수 (`data/youtube/market-demand.json`)
  - 입력: 시청자 댓글 고민 순위 (`data/youtube/audience-dna.json`)
  - 입력: 국내 화제 14일(잡음 차단) (`data/youtube/korean-trends.json`)
  - 입력: 스튜디오 조사 후보 (`data/youtube/studio-research.json`)
  - 입력: 기출 소재·단어 이력 (`data/youtube/idea-board-history.json`)
  - 입력: 피치 채택·폐기 이력 (`data/youtube/pitch-log.json`)
  - 출력: 선택 소재 등록 (`data/youtube/idea-board-history.json`)
  - 출력: 피치 검증 기록 (`data/youtube/pitch-log.json`)
- 참고자료·규칙 (2)
  - 유튜브 운영 지도 (`knowledge/youtube-operations.md`)
  - 채널 데이터 현황 (`knowledge/channel-data-snapshot.md`)
- 현재 상태: 정상 연결·가동 중

### 🟢 정상 · Y3 비교 시트·대본 작성
- 언제 켜짐: 소재 확정 후 제목·썸네일·대본을 잡을 때
- 승인·자동: 초안 작성 (Y3-검수 통과 후 승인 요청)
- 반영된 논의 결정 (1)
  - [🟢 가동] 경쟁 키워드·시너지 핵심 1줄 전달 — 기획 입력서 자동 출력 가동 중 (검색어 3곳 분담 12/14 대기)
- 붙는 스킬 (1)
  - episode-planning (`.agents/skills/episode-planning/SKILL.md`)
- 돌아가는 도구 (2)
  - 비교 시트 생성·검사 (`scripts/transform-sheet.mjs`)
  - 사례집 조회 (`scripts/packaging-cases.mjs`)
- 끌어오는 데이터 (입력 6 · 출력 1)
  - 입력: 제목·썸네일 사례집 (`data/youtube/packaging-cases.json`)
  - 입력: 합친 아웃라이어 리포트 (`data/youtube/outlier-reports`)
  - 입력: 대표님 고친 말 짝 (`data/youtube/narration-fix-pairs.json`)
  - 입력: 한국어 말투 실측 (`data/youtube/speech-patterns.json`)
  - 입력: 대표님 발음 과외방 (`data/youtube/creator-study`)
  - 입력: 검색 피드 비교 캐시 (`data/youtube/thumb-feed-cache.json`)
  - 출력: 비교 시트 저장소 (`data/youtube/transform-sheets`)
- 참고자료·규칙 (6)
  - 비교 시트 지침 (`knowledge/playbooks/comparison-sheet-playbook.md`)
  - 대표님 말하기 결 카드 (`knowledge/creator-voice-card.md`)
  - 6개 채널 설명 도구 (`knowledge/pedagogy-toolbox-2026-11-26.md`)
  - 대본·나레이션 규칙 (`knowledge/script-rules.md`)
  - 썸네일 전략 (`knowledge/thumbnail-strategy.md`)
  - 클릭 사례 모음 (`knowledge/click-references.md`)
- 현재 상태: 정상 연결·가동 중

### 🟢 정상 · Y3-검수 시트·대본 검수 (승인 관문 1)
- 언제 켜짐: 비교 시트·대본 초안 직후, 대표님께 승인 올리기 전
- 승인·자동: 자동 바닥선 검사 + 백지 눈 1회 검수 → 대표님 시트 승인
- 검수 세부 항목 (9)
  - FACT-CHECK.md 표 선행 여부
  - AI 티 71규칙 (slop-rewrite) 점검
  - 금지어·학술 전문용어 차단
  - 한국어 말투 자연스러움 비교
  - 짚은 티 7기준·대표님 고침 짝 대조
  - 기출 소재·단어·사례집 편중 경고
  - 백지 눈 7가지 기준 1회 검수 (blind-review)
  - 트렌드 검토(trendRef) 기록 확인
  - 대표님 비교 시트 최종 승인
- 반영된 논의 결정 (1)
  - [🟡 예정] ④ 검수·7일 수확/휴식 되먹임 + 영어 블로그 검색 성과 유튜브 역제안 — 12/07~12/14 정산·색인 축적 후 자동 되먹임 연결 예정
- 붙는 스킬 (2)
  - slop-rewrite (71규칙) (`.agents/skills/slop-rewrite/SKILL.md`)
  - blind-review (백지 눈 1회) (`.agents/skills/blind-review/SKILL.md`)
- 돌아가는 도구 (5)
  - 금지어·전문용어 검사 (`scripts/check-banned-terms.mjs`)
  - 말투 자연스러움 비교 (`scripts/check-narration-naturalness.mjs`)
  - 짚은 티·고침 짝 검사 (`scripts/narration-tells.mjs`)
  - 소재·단어 중복 검사 (`scripts/check-sameness.mjs`)
  - 시트 규칙·사례 편중 검사 (`scripts/transform-sheet.mjs`)
- 끌어오는 데이터 (입력 3 · 출력 1)
  - 입력: 검수 대상 비교 시트 (`data/youtube/transform-sheets`)
  - 입력: 대표님 고친 말 짝 (`data/youtube/narration-fix-pairs.json`)
  - 입력: 말투 비교 기준 (`data/youtube/speech-patterns.json`)
  - 출력: 시트 blindReview·승인 상태 (`data/youtube/transform-sheets`)
- 참고자료·규칙 (2)
  - 비교 시트 지침 (`knowledge/playbooks/comparison-sheet-playbook.md`)
  - 대표님 말하기 결 카드 (`knowledge/creator-voice-card.md`)
- 현재 상태: 정상 연결·가동 중

### 🟢 정상 · Y4 화면·음성·영상 제작
- 언제 켜짐: Gate 1(비교 시트) 대표님 승인 완료 직후
- 승인·자동: 제작 완료 후 Y4-검수(승인 관문 2)로 정지
- 붙는 스킬 (1)
  - episode-planning (제작 절) (`.agents/skills/episode-planning/SKILL.md`)
- 돌아가는 도구 (4)
  - AI Studio 이미지 생성 (`scripts/generate-aistudio-image.mjs`)
  - 음성(TTS) 생성 (`scripts/generate-aistudio-speech.mjs`)
  - 배경음악 생성 (`scripts/generate-aistudio-music.mjs`)
  - 영상 클립 생성 (`scripts/generate-aistudio-video.mjs`)
- 끌어오는 데이터 (입력 2 · 출력 0)
  - 입력: 승인된 비교 시트 (`data/youtube/transform-sheets`)
  - 입력: 연출 캡처 참고 (`data/youtube/outlier-frames`)
- 참고자료·규칙 (7)
  - 영상 제작 표준 10단계 (`knowledge/VIDEO_WORKFLOW.md`)
  - HyperFrames 연출 기준 (`knowledge/hyperframes-prompting.md`)
  - 화면 컴포지션 규칙 (`knowledge/composition-rules.md`)
  - 제작·글자·음성 규칙 (`knowledge/production-rules.md`)
  - 영상 효과 50가지 (`knowledge/video-effects-toolbox-2026-11-23.md`)
  - 무료 생성 도구·우선순위 (`knowledge/free-generation-tools.md`)
  - 구글 AI 프롬프트 기준 (`knowledge/google-ai-studio-prompting.md`)
- 현재 상태: 정상 연결·가동 중

### 🟢 정상 · Y4-검수 렌더 전 검수 (승인 관문 2)
- 언제 켜짐: HyperFrames 구성·음성·이미지 완성 후 최종 렌더 직전
- 승인·자동: 자동 4종 검사 통과 후 대표님 명시 승인 시에만 렌더
- 검수 세부 항목 (6)
  - AI 이미지·영상 4모서리 워터마크 0px
  - 쇼츠 상단 0.5초 훅·아래 정보 띠·글자 34px+
  - 음성 낭독 길이↔컷 길이 예산 일치
  - 금지어·화면 글자 레이아웃 검사
  - HyperFrames 구조 검사 (hyperframes check)
  - 대표님 명시 승인 후 최종 렌더
- 반영된 논의 결정 (1)
  - [🟡 예정] ④ 검수·7일 수확/휴식 되먹임 + 영어 블로그 검색 성과 유튜브 역제안 — 12/07~12/14 정산·색인 축적 후 자동 되먹임 연결 예정
- 붙는 스킬: 없음 (코드/규칙 직접 실행)
- 돌아가는 도구 (4)
  - 워터마크 4모서리 확인 (`scripts/watermark-crop.mjs`)
  - 화면 글자·여백 검사 (`scripts/check-text-layout.mjs`)
  - 음성·컷 싱크 관문 (`scripts/production-gate.mjs`)
  - 금지어 검사 (`scripts/check-banned-terms.mjs`)
- 끌어오는 데이터: 없음
- 참고자료·규칙 (3)
  - 영상 제작 표준 9단계 (`knowledge/VIDEO_WORKFLOW.md`)
  - 쇼츠 34px·상하 띠 기준 (`knowledge/composition-rules.md`)
  - 워터마크 0px·금지어 안전선 (`knowledge/youtube-operations.md`)
- 현재 상태: 정상 연결·가동 중

### 🟢 정상 · Y5-검수 업로드 전 검수 (승인 관문 3)
- 언제 켜짐: 렌더 완료 후 업로드 패키지를 묶고 유튜브에 올리기 직전
- 승인·자동: 목차↔실제 시간 대조 + AI 표시·재생목록 확인 → 대표님 업로드 승인
- 검수 세부 항목 (4)
  - 설명란 목차 시간↔실제 영상 timeline.json 대조
  - AI 사용 표시(containsSyntheticMedia: true) 확인
  - 형식별 기본 재생목록 연결 확인
  - 대표님 최종 업로드 승인
- 반영된 논의 결정 (1)
  - [🟡 예정] ④ 검수·7일 수확/휴식 되먹임 + 영어 블로그 검색 성과 유튜브 역제안 — 12/07~12/14 정산·색인 축적 후 자동 되먹임 연결 예정
- 붙는 스킬: 없음 (코드/규칙 직접 실행)
- 돌아가는 도구 (2)
  - 시트→패키지+목차 시간 대조 (`scripts/package-from-sheet.mjs`)
  - 업로드 패키지 조립 (`scripts/build-upload-package.mjs`)
- 끌어오는 데이터 (입력 1 · 출력 0)
  - 입력: 제목·설명·고정댓글 원본 (`data/youtube/transform-sheets`)
- 참고자료·규칙 (1)
  - 업로드 안전선 (`knowledge/youtube-operations.md`)
- 현재 상태: 정상 연결·가동 중

### 🟢 정상 · Y5 예약·업로드·사후 마무리
- 언제 켜짐: Gate 3(업로드) 대표님 최종 승인 직후
- 승인·자동: 예약·업로드 후 사후 7단계 자동 마무리 (롱폼은 3쌍 A/B 테스트)
- 붙는 스킬 (1)
  - publish-wrapup (`.agents/skills/publish-wrapup/SKILL.md`)
- 돌아가는 도구 (3)
  - 자동 예약 단일 경로 (`scripts/youtube-publisher.mjs`)
  - 쇼츠 단건 업로드 (`scripts/studio-upload.mjs`)
  - 사후 고정 댓글·연결 (`scripts/post-publish-pipeline.mjs`)
- 끌어오는 데이터 (입력 2 · 출력 2)
  - 입력: 공개 간격 규칙 (`data/youtube/publish-rules.json`)
  - 입력: 사후 처리 중복 방지 (`data/youtube/after-publish-done.json`)
  - 출력: 고정 댓글 게시 기록 (`data/youtube/after-publish-done.json`)
  - 출력: 업로드 목록 갱신 (`data/youtube/catalog.json`)
- 참고자료·규칙 (1)
  - 예약·A/B·AI 표시 규칙 (`knowledge/youtube-operations.md`)
- 현재 상태: 정상 연결·가동 중

### 🟢 정상 · Y6 7일·28일 성과 정산
- 언제 켜짐: 영상 공개 후 7일·28일이 지났을 때 (매일 루프·정산 스킬)
- 승인·자동: 실측 숫자 정산 후 Y2 기획 입력·기준선으로 자동 되먹임
- 반영된 논의 결정 (1)
  - [🟡 예정] ④ 검수·7일 수확/휴식 되먹임 + 영어 블로그 검색 성과 유튜브 역제안 — 12/07~12/14 정산·색인 축적 후 자동 되먹임 연결 예정
- 붙는 스킬 (1)
  - performance-settlement (`.agents/skills/performance-settlement/SKILL.md`)
- 돌아가는 도구 (4)
  - 7일 성적 판정 (`scripts/planning-outcome.mjs`)
  - 비교 시트 정산 (`scripts/sheet-outcomes.mjs`)
  - 기준선 갱신 (`scripts/baseline.mjs`)
  - 통한 요소 기록 (`scripts/success-patterns.mjs`)
- 끌어오는 데이터 (입력 5 · 출력 3)
  - 입력: 공개 첫 7일 조회수 (`data/youtube/views-7d.json`)
  - 입력: 전체 기간·구독 수치 (`data/youtube/video-lifetime.json`)
  - 입력: 첫 7일 노출·클릭률 (`data/youtube/studio-first7d.json`)
  - 입력: A/B 테스트 여부 (`data/youtube/studio-ab-tests.json`)
  - 입력: 시청 유지·이탈 곡선 (`data/youtube/retention`)
  - 출력: 형식·지표별 기준선 (`data/youtube/baselines.json`)
  - 출력: 통한 요소 누적 (`data/youtube/success-patterns.json`)
  - 출력: 시트 근거 기록 갱신 (`data/youtube/transform-sheets`)
- 참고자료·규칙 (2)
  - 스타일 실험 기록 (`knowledge/style-experiments.md`)
  - 규칙 세 층 (`knowledge/rule-tiers.md`)
- 현재 상태: 정상 연결·가동 중

## 가전 블로그 흐름 (B1~B4 + 2중 검수)
### 🟢 정상 · B1 블로그 주제·검색량 보충
- 언제 켜짐: 블로그 대기열이 6개 미만으로 줄거나 새 주제를 넣을 때
- 승인·자동: 검색 수요·구글 색인 실측 확인 후 대기열 추가
- 반영된 논의 결정 (2)
  - [🟢 가동] ① 네이버·구글 조사 → AI 3칸 잡음 제거(통과·보류·제외) — 유튜브 5소스(네이버 실측 35건·댓글·영어 서치 콘솔 매일 루프 포함)·3단계 분류(유지 39/보류 2/제외 11)·2서랍(A 11/B 28) 가동 중
  - [🟢 가동] ③ 블로그 상위 글 빈틈 벤치마킹 + 글쓰기 전 0.1초 방화벽 — 가전 블로그 글쓰기 전 0.1초 방화벽 실호출 가동 중 · 12/24 점검 후 빈틈 벤치마킹 본격화
- 붙는 스킬: 없음 (코드/규칙 직접 실행)
- 돌아가는 도구 (2)
  - 네이버 월 검색량 조회 (`scripts/blog/keyword-volume.mjs`)
  - 옛 검색어 금융·개발 잡음 자동 차단 (`scripts/blog/old-sc-queries.mjs`)
- 끌어오는 데이터 (입력 3 · 출력 1)
  - 입력: 옛 서치 콘솔 검색어 (`data/blog/sources`)
  - 입력: 구글 색인·노출 실측 (`data/blog/search-console.json`)
  - 입력: 기존 발행 글 목록 (`data/blog/tech-posts.json`)
  - 출력: 발행 대기열 (`data/blog/tech-queue.json`)
- 참고자료·규칙 (3)
  - 블로그 운영 지침 (`knowledge/playbooks/blog-operations.md`)
  - 블로그 SEO 실증 자료집 (`knowledge/blog-seo-affiliate-research-2026-11-26.md`)
  - 11/28 블로그 벤치마크 요약 (글쓰기 연결) (`data/blog/benchmarks/2026-11-28-summary.md`)
- 현재 상태: 정상 연결·가동 중

### 🟢 정상 · B2 블로그 초안·대표 이미지 작성
- 언제 켜짐: 월·수·금 자동 실행(또는 수동 실행) 시 대기열 1건을 꺼낼 때
- 승인·자동: 초안·쿠팡 링크·대표 이미지 생성 후 B2-검수로 전달
- 검수 세부 항목 (2)
  - 글쓰기 전 0.1초 방화벽(본문 복붙 차단·공식 출처·기발행 중복 주제) 실호출 가동 중
  - [12/24 대기] 상위 글 빈틈 벤치마킹 요약 참고
- 반영된 논의 결정 (1)
  - [🟢 가동] ③ 블로그 상위 글 빈틈 벤치마킹 + 글쓰기 전 0.1초 방화벽 — 가전 블로그 글쓰기 전 0.1초 방화벽 실호출 가동 중 · 12/24 점검 후 빈틈 벤치마킹 본격화
- 붙는 스킬: 없음 (코드/규칙 직접 실행)
- 돌아가는 도구 (6)
  - 초안 작성 (`scripts/blog/write-tech-post.mjs`)
  - 상위 글 벤치마크 요약 연결 (`scripts/blog/benchmark-summary.mjs`)
  - 글쓰기 전 0.1초 방화벽(실호출 가동 중) (`scripts/keyword-triage.mjs`)
  - 대표 이미지 생성 (`scripts/blog/hero-image.mjs`)
  - 대표 이미지 합성 (`scripts/blog/hero-stage.mjs`)
  - 쿠팡 링크·대가 문구 (`scripts/blog/coupang-partners.mjs`)
- 끌어오는 데이터 (입력 2 · 출력 1)
  - 입력: 발행 대기열 (`data/blog/tech-queue.json`)
  - 입력: 같은 갈래 내부 링크 후보 (`data/blog/tech-posts.json`)
  - 출력: 블로그 초안 보관 (`data/blog/drafts`)
- 참고자료·규칙 (3)
  - 블로그 글쓰기 지침 (`scripts/blog/prompts/tech-post.md`)
  - 블로그 운영 지침 (`knowledge/playbooks/blog-operations.md`)
  - 11/28 상위 글 실측 요약 (`data/blog/benchmarks/2026-11-28-summary.md`)
- 현재 상태: 정상 연결·가동 중

### 🟢 정상 · B2-검수 발행 전 2중 검수
- 언제 켜짐: 블로그 초안 생성 직후, 블로거에 올리기 직전
- 승인·자동: 자동 규칙 검사(3연속 실패 시 자동 멈춤) + 독자 눈 검수
- 검수 세부 항목 (5)
  - 금지어·대가성 문구·출처 유효성 검사
  - 같은 갈래 내부 링크 존재·개수 검사
  - AI 티 71규칙 바닥선 검사
  - 3연속 실패 시 자동 발행 즉시 멈춤
  - 독자 눈 검수 (reader-review)
- 반영된 논의 결정 (1)
  - [🟡 예정] ④ 검수·7일 수확/휴식 되먹임 + 영어 블로그 검색 성과 유튜브 역제안 — 12/07~12/14 정산·색인 축적 후 자동 되먹임 연결 예정
- 붙는 스킬 (1)
  - slop-rewrite (71규칙 참고) (`.agents/skills/slop-rewrite/SKILL.md`)
- 돌아가는 도구 (2)
  - 금지어·링크·AI 티·출처 검사 (`scripts/blog/check-post.mjs`)
  - 독자 눈 검수 (`scripts/blog/reader-review.mjs`)
- 끌어오는 데이터 (입력 2 · 출력 1)
  - 입력: 검수 대상 초안 (`data/blog/drafts`)
  - 입력: 내부 링크 유효성 대조 (`data/blog/tech-posts.json`)
  - 출력: 3연속 실패 시 멈춤 기록 (`data/blog/tech-paused.json`)
- 참고자료·규칙 (1)
  - 블로그 정책·안전선 (`knowledge/playbooks/blog-operations.md`)
- 현재 상태: 정상 연결·가동 중

### 🔴 끊김/멈춤 · B3 블로그 자동 발행
- 언제 켜짐: B2-검수 통과 및 멈춤 상태가 아닐 때(월·수·금 무인 실행)
- 승인·자동: 완전 자동 발행 (멈춤 상태면 즉시 중단)
- 붙는 스킬: 없음 (코드/규칙 직접 실행)
- 돌아가는 도구 (4)
  - 무인 발행 실행기 (`scripts/blog/tech-run.mjs`)
  - 블로거 API 발행 (`scripts/blog/publish-post.mjs`)
  - 이미지 업로드 (`scripts/blog/blogger-image-upload.mjs`)
  - 발행 글 설정 (`scripts/blog/blogger-post-settings.mjs`)
- 끌어오는 데이터 (입력 2 · 출력 2)
  - 입력: 멈춤 여부 확인 (`data/blog/tech-paused.json`)
  - 입력: 블로그 계정·ID 정보 (`data/blog/blogs.json`)
  - 출력: 발행 완료 목록 (`data/blog/tech-posts.json`)
  - 출력: 실행 결과 이력 (`data/blog/tech-runs.json`)
- 참고자료·규칙 (1)
  - 블로그 운영 지침 (`knowledge/playbooks/blog-operations.md`)
- 현재 상태 (1건)
  - 블로그 자동 발행 멈춤 (임시 글 1편(lg-membership-points-use-and-convert) 대표님 확인 전까지 무인 실행 일시 대기(2026-12-03))

### 🟢 정상 · B4 구글 색인·쿠팡 실적 수집
- 언제 켜짐: 무인 실행마다 또는 수동 수집 시
- 승인·자동: 실측 수집 후 아침 브리핑과 B1 주제 선정에 반영
- 반영된 논의 결정 (1)
  - [🟢 가동] 영어 블로그 4단계 흐름 연결 — 영어 블로그 4단계·구글 서치 콘솔 수집 도구 연결 완료
- 붙는 스킬: 없음 (코드/규칙 직접 실행)
- 돌아가는 도구 (3)
  - 구글 서치 콘솔 수집 (가전·영어) (`scripts/blog/search-console.mjs`)
  - 쿠팡 실적 수집 (`scripts/blog/coupang-reports.mjs`)
  - 브리핑 상태 요약 (`scripts/blog/blog-status.mjs`)
- 끌어오는 데이터 (입력 1 · 출력 3)
  - 입력: 발행 글 주소 목록 (`data/blog/tech-posts.json`)
  - 출력: 구글 색인·노출·클릭 (`data/blog/search-console.json`)
  - 출력: 영어 블로그 구글 실측 (`data/blog/english-search-console.json`)
  - 출력: 쿠팡 실적 (비공개 드라이브) (`output/blog/private/coupang-reports.json`)
- 참고자료·규칙 (1)
  - 색인 벽·실적 기준 (`knowledge/playbooks/blog-operations.md`)
- 현재 상태: 정상 연결·가동 중

### 🔴 끊김/멈춤 · B4-검수 주간 3대 경고 점검 (승인 관문)
- 언제 켜짐: 주 1회(7일마다) 또는 아침 브리핑 경고 점검 알림 시
- 승인·자동: 경고 감지 시 자동 발행 즉시 정지 → 대표님 승인 전 재개 금지
- 검수 세부 항목 (4)
  - 구글 서치 콘솔 직접 조치·보안 문제 점검
  - 구글 애드센스 정책 센터 위반·제한 점검
  - 쿠팡 파트너스 공지·이메일 경고 점검
  - 경고 시 즉시 멈춤 (유튜브 동일 애드센스 보호 · 승인 전 재개 금지)
- 반영된 논의 결정 (1)
  - [🟡 예정] ④ 검수·7일 수확/휴식 되먹임 + 영어 블로그 검색 성과 유튜브 역제안 — 12/07~12/14 정산·색인 축적 후 자동 되먹임 연결 예정
- 붙는 스킬: 없음 (코드/규칙 직접 실행)
- 돌아가는 도구 (2)
  - 7일 경과·경고 판정 (`scripts/blog/blog-status.mjs`)
  - 멈춤 상태 저장 (`scripts/blog/blog-store.mjs`)
- 끌어오는 데이터 (입력 1 · 출력 1)
  - 입력: 서치 콘솔·애드센스·쿠팡 점검표 (`data/blog/signal-checks.json`)
  - 출력: 경고 시 멈춤 상태 기록 (`data/blog/tech-paused.json`)
- 참고자료·규칙 (1)
  - 유튜브와 동일 애드센스 보호 (`knowledge/playbooks/blog-operations.md`)
- 현재 상태 (1건)
  - 멈춤 상태 — 대표님 승인 전 재개 금지

## 영어 블로그 흐름 (E1~E3 + 2중 검수)
### 🟢 정상 · E1 영어 블로그 소재·검색어 선정
- 언제 켜짐: 유튜브 영상 공개·예약 후 복습 글을 쓸 때
- 승인·자동: 검색 수요·유튜브 복습 주제 확인 후 초안 대상 선정
- 반영된 논의 결정 (3)
  - [🟢 가동] ① 네이버·구글 조사 → AI 3칸 잡음 제거(통과·보류·제외) — 유튜브 5소스(네이버 실측 35건·댓글·영어 서치 콘솔 매일 루프 포함)·3단계 분류(유지 39/보류 2/제외 11)·2서랍(A 11/B 28) 가동 중
  - [🟢 가동] ③ 블로그 상위 글 빈틈 벤치마킹 + 글쓰기 전 0.1초 방화벽 — 가전 블로그 글쓰기 전 0.1초 방화벽 실호출 가동 중 · 12/24 점검 후 빈틈 벤치마킹 본격화
  - [🟢 가동] 영어 블로그 4단계 흐름 연결 — 영어 블로그 4단계·구글 서치 콘솔 수집 도구 연결 완료
- 붙는 스킬: 없음 (코드/규칙 직접 실행)
- 돌아가는 도구 (1)
  - 네이버 월 검색량 조회 (`scripts/blog/keyword-volume.mjs`)
- 끌어오는 데이터 (입력 4 · 출력 1)
  - 입력: 유튜브 영상 목록 (`data/youtube/catalog.json`)
  - 입력: 기존 영어 블로그 글 (`data/blog/english-posts.json`)
  - 입력: 키워드 3칸 분류·교차검증 (`data/youtube/keyword-triage.json`)
  - 입력: 영어 블로그 구글 실측 (`data/blog/english-search-console.json`)
  - 출력: 영어 블로그 초안 보관 (`data/blog/english-drafts`)
- 참고자료·규칙 (1)
  - 블로그 운영 지침 (`knowledge/playbooks/blog-operations.md`)
- 현재 상태: 정상 연결·가동 중

### 🟢 정상 · E2 영어 복습 글·미니 과외방 작성
- 언제 켜짐: E1 소재 확정 후 본문·발음 복습 카드·대표 이미지를 만들 때
- 승인·자동: 초안·대표 이미지 생성 후 E2-검수로 전달
- 검수 세부 항목 (1)
  - [연결 예정] 글쓰기 전 0.1초 방화벽(본문 복붙 차단·출처·중복 주제)
- 반영된 논의 결정 (1)
  - [🟢 가동] ③ 블로그 상위 글 빈틈 벤치마킹 + 글쓰기 전 0.1초 방화벽 — 가전 블로그 글쓰기 전 0.1초 방화벽 실호출 가동 중 · 12/24 점검 후 빈틈 벤치마킹 본격화
- 붙는 스킬: 없음 (코드/규칙 직접 실행)
- 돌아가는 도구 (3)
  - 글쓰기 전 0.1초 방화벽(실호출 가동 중) (`scripts/keyword-triage.mjs`)
  - 대표 이미지 생성 (`scripts/blog/hero-image.mjs`)
  - 대표 이미지 합성 (`scripts/blog/hero-stage.mjs`)
- 끌어오는 데이터 (입력 2 · 출력 1)
  - 입력: 영어 블로그 초안 (`data/blog/english-drafts`)
  - 입력: 기존 복습 글 연계 (`data/blog/english-posts.json`)
  - 출력: 검수 대기 영어 초안 (`data/blog/english-drafts`)
- 참고자료·규칙 (2)
  - 블로그 운영 지침 (`knowledge/playbooks/blog-operations.md`)
  - 영어 블로그 테마 (`scripts/blog/english-theme.css`)
- 현재 상태: 정상 연결·가동 중

### 🟢 정상 · E2-검수 영어 블로그 2중 검수
- 언제 켜짐: 영어 블로그 초안 작성 직후, 블로거에 올리기 직전
- 승인·자동: 자동 바닥선 검사 + 독자 눈 검수 통과 시 발행
- 검수 세부 항목 (4)
  - 학술 전문용어·금지어 차단
  - AI 티 71규칙 바닥선 검사
  - 원본 유튜브 영상 링크·복습 소리 확인
  - 독자 눈 검수 (reader-review)
- 반영된 논의 결정 (1)
  - [🟡 예정] ④ 검수·7일 수확/휴식 되먹임 + 영어 블로그 검색 성과 유튜브 역제안 — 12/07~12/14 정산·색인 축적 후 자동 되먹임 연결 예정
- 붙는 스킬 (1)
  - slop-rewrite (71규칙 참고) (`.agents/skills/slop-rewrite/SKILL.md`)
- 돌아가는 도구 (2)
  - 금지어·링크·AI 티·출처 검사 (`scripts/blog/check-post.mjs`)
  - 독자 눈 검수 (`scripts/blog/reader-review.mjs`)
- 끌어오는 데이터 (입력 1 · 출력 0)
  - 입력: 검수 대상 영어 초안 (`data/blog/english-drafts`)
- 참고자료·규칙 (1)
  - 블로그 정책·안전선 (`knowledge/playbooks/blog-operations.md`)
- 현재 상태: 정상 연결·가동 중

### 🟢 정상 · E3 영어 블로그 발행·유튜브 연계
- 언제 켜짐: E2-검수를 통과해 english.d40m.com에 올릴 때
- 승인·자동: 발행 기록 저장 후 유튜브·커뮤니티 복습 링크와 연결
- 반영된 논의 결정 (2)
  - [🟡 예정] ④ 검수·7일 수확/휴식 되먹임 + 영어 블로그 검색 성과 유튜브 역제안 — 12/07~12/14 정산·색인 축적 후 자동 되먹임 연결 예정
  - [🟢 가동] 영어 블로그 4단계 흐름 연결 — 영어 블로그 4단계·구글 서치 콘솔 수집 도구 연결 완료
- 붙는 스킬: 없음 (코드/규칙 직접 실행)
- 돌아가는 도구 (4)
  - 블로거 API 발행 (`scripts/blog/publish-post.mjs`)
  - 이미지 업로드 (`scripts/blog/blogger-image-upload.mjs`)
  - 발행 글 설정 (`scripts/blog/blogger-post-settings.mjs`)
  - 영어 블로그 구글 실측 수집 (`scripts/blog/search-console.mjs`)
- 끌어오는 데이터 (입력 2 · 출력 2)
  - 입력: 블로그 계정·ID 정보 (`data/blog/blogs.json`)
  - 입력: 승인된 영어 초안 (`data/blog/english-drafts`)
  - 출력: 영어 블로그 발행 목록 (`data/blog/english-posts.json`)
  - 출력: 영어 블로그 구글 실측 (`data/blog/english-search-console.json`)
- 참고자료·규칙 (1)
  - 블로그 운영 지침 (`knowledge/playbooks/blog-operations.md`)
- 현재 상태: 정상 연결·가동 중

## 커뮤니티 흐름 (C1~C2 + 검수)
### 🟢 정상 · C1 커뮤니티 퀴즈·투표·설문 초안
- 언제 켜짐: 주 2~3회 분량 커뮤니티 게시물 초안을 묶어 만들 때
- 승인·자동: 승인 대기(approved: false) 상태로 보관함에 저장
- 반영된 논의 결정 (1)
  - [🟢 가동] ② 스튜디오 두 갈래 교차 판정(겹침·폭발·검색) → 수확·탐색·휴식 3칸 기획 — 기획 입력 22절(2서랍·네이버 실측) + 기획 지침서 4가지 통과 검증 가동 · 주제 검색 소량 검증/커뮤니티 시험은 자율 적용
- 붙는 스킬: 없음 (코드/규칙 직접 실행)
- 돌아가는 도구: 없음
- 끌어오는 데이터 (입력 2 · 출력 1)
  - 입력: 시청자 고민 소재 (`data/youtube/audience-dna.json`)
  - 입력: 새 인접 주제 시험 후보 (예정) (`data/youtube/keyword-triage.json`)
  - 출력: 커뮤니티 독립 보관함 (`data/youtube/community-posts.json`)
- 참고자료·규칙 (1)
  - 커뮤니티 독립 운영안 (`knowledge/decisions/2026-11-24-community-posts-workflow.md`)
- 현재 상태: 정상 연결·가동 중

### 🟢 정상 · C1-검수 커뮤니티 안전선·일괄 승인
- 언제 켜짐: 커뮤니티 게시물 초안 묶음이 준비되었을 때
- 승인·자동: 내부 번호·금지어·글자 수·이미지·중복 자동 차단 → 대표님 일괄 승인
- 검수 세부 항목 (5)
  - 내부 번호(EP) 노출 차단
  - 금지어·전문용어 차단
  - 형식별 글자 수·이미지 파일 존재 확인
  - 24시간 만료·중복 게시 방지
  - 대표님 일괄 승인 (approved: true)
- 붙는 스킬: 없음 (코드/규칙 직접 실행)
- 돌아가는 도구 (2)
  - 게시 전 안전 가드 검사 (`scripts/post-publish-pipeline.mjs`)
  - 금지어 검사 (`scripts/banned-terms.mjs`)
- 끌어오는 데이터 (입력 1 · 출력 1)
  - 입력: 승인 대기 게시물 (`data/youtube/community-posts.json`)
  - 출력: 승인 완료(approved: true) (`data/youtube/community-posts.json`)
- 참고자료·규칙 (1)
  - 커뮤니티 안전 가드 (`knowledge/decisions/2026-11-24-community-posts-workflow.md`)
- 현재 상태: 정상 연결·가동 중

### 🟢 정상 · C2 커뮤니티 자동 게시·성과 확인
- 언제 켜짐: 승인된 게시물이 있고 예약 시각에 도달했을 때
- 승인·자동: 스튜디오 크롬 자동 게시 + 실제 노출 확인 (4주 뒤 성과 정산)
- 반영된 논의 결정 (1)
  - [🟡 예정] 커뮤니티 반응 다음 기획 되먹임 — 투표·댓글 반응 → 다음 기획 되먹임 연결 예정
- 붙는 스킬: 없음 (코드/규칙 직접 실행)
- 돌아가는 도구 (1)
  - 스튜디오 자동 게시 (`scripts/post-publish-pipeline.mjs`)
- 끌어오는 데이터 (입력 1 · 출력 1)
  - 입력: 승인된 게시물 (`data/youtube/community-posts.json`)
  - 출력: 게시 완료·상태 기록 (`data/youtube/community-posts.json`)
- 참고자료·규칙 (1)
  - 4주 시험 정산 기준 (`knowledge/decisions/2026-11-24-community-posts-workflow.md`)
- 현재 상태: 정상 연결·가동 중

## 공통 시스템 안전선 (S-검수)
### 🟢 정상 · S-검수 공통 규칙·저장·위키 건강 점검
- 언제 켜짐: 저장(커밋) 시 · 테스트 시 · 14일 주기 위키 점검 시
- 승인·자동: 자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안
- 검수 세부 항목 (7)
  - AGENTS.md 190줄·22KB·실수 정원 10개 상한
  - 스킬 260줄 이하·양쪽 AI(.agents/.claude) 일치
  - knowledge 깨진 링크·핵심 고아 문서 0건
  - 가짜 성과 숫자·과장 완료 표현 저장 차단
  - 14일 주기 위키 정리 도래 확인
  - 큰 구조 변경 전 논의 과정(discussions.json) 먼저 올리고 합의 후 반영
  - 반영됨(applied) 논의의 전체 지도 자동 전파 누락 여부 점검
- 반영된 논의 결정 (2)
  - [🟢 가동] 큰 변경 전 논의 과정 먼저 올리기 — AGENTS.md 반영 · 완료 시 전체 지도 자동 전파
  - [🟢 가동] 데이터 파일 쉬운 카드 보기 우선 — 미리보기 한글 카드 기본 표시 가동 중
- 붙는 스킬 (1)
  - wiki-maintenance (`.agents/skills/wiki-maintenance/SKILL.md`)
- 돌아가는 도구 (4)
  - 저장 전 안전 검사 (`scripts/commit-guard.mjs`)
  - 지식·스킬 거버넌스 검사 (`scripts/lint-knowledge.mjs`)
  - 데이터 소비 지도 시험 (`scripts/tests/data-consumption-map.test.mjs`)
  - 루프·위생 화재경보기 (`scripts/loop-health.mjs`)
- 끌어오는 데이터 (입력 3 · 출력 1)
  - 입력: 마지막 위키 정리일 (`knowledge/wiki-maintenance-state.json`)
  - 입력: 데이터 소비 지도 (`knowledge/data-consumption-map.md`)
  - 입력: 설계 논의 과정 기록 (`knowledge/workflow-map/discussions.json`)
  - 출력: 전체 연결 지도 허브 (`knowledge/workflow-map/README.md`)
- 참고자료·규칙 (2)
  - 공통 운영 지도 (190줄 상한) (`AGENTS.md`)
  - 지식 전체 목차 (`knowledge/index.md`)
- 현재 상태: 정상 연결·가동 중

## 🔴 미연결·주의 구역
- 멈춤·점검 필요 단계 (2건)
  - 🔴 끊김/멈춤 B3 블로그 자동 발행: 블로그 자동 발행 멈춤 (임시 글 1편(lg-membership-points-use-and-convert) 대표님 확인 전까지 무인 실행 일시 대기(2026-12-03))
  - 🔴 끊김/멈춤 B4-검수 주간 3대 경고 점검 (승인 관문): 멈춤 상태 — 대표님 승인 전 재개 금지
- 외부 참고자료 미연결 (3건) / 메모함 대기 (1건)
  - 🔴 미연결: `public/reference/anthropic_intro.gif`
  - 🔴 미연결: `public/reference/blog-benchmarks-2026-11-28`
  - 🔴 미연결: `public/reference/analysis_reference/영상편집에 관한 분석 자료`
  - 🟠 12/15 이후 반영 대기(메모함): `public/reference/analysis_reference/분석완료/Kallaway_유튜브성장_스토리텔링_연출벤치마킹`
- 데이터 소비 지도 빈틈
  - 미등록: 없음
  - 표시만/없음 등급 (6건)
    - studio-research-raw.json(없음)
    - outlier-comments/(표시만)
    - script-insights/(표시만)
    - snapshots/(없음)
    - studio-browser-profile/(없음)
    - studio-debug.png(없음)
  - 블로그 미참조 데이터: english-drafts
- 장기 미참조 스크립트 (20건)
  - `scripts/analyze-bgm.mjs` (package.json·스크립트·테스트 어디서도 미참조(77일 전 수정))
  - `scripts/build-ep18-subtitles.mjs` (일회성 과거 에피소드 스크립트(참조 0곳, 75일 전 수정))
  - `scripts/build-ep19-index-html.mjs` (일회성 과거 에피소드 스크립트(참조 0곳, 74일 전 수정))
  - `scripts/build-ep19-subtitles.mjs` (일회성 과거 에피소드 스크립트(참조 0곳, 74일 전 수정))
  - `scripts/build-ep20-index-html.mjs` (일회성 과거 에피소드 스크립트(참조 0곳, 73일 전 수정))
  - `scripts/build-ep20-subtitles.mjs` (일회성 과거 에피소드 스크립트(참조 0곳, 73일 전 수정))
  - `scripts/build-ep22-subtitles.mjs` (일회성 과거 에피소드 스크립트(참조 0곳, 48일 전 수정))
  - `scripts/build-multilingual-subtitles.mjs` (package.json·스크립트·테스트 어디서도 미참조(75일 전 수정))
  - `scripts/check-youtube-api-key.mjs` (package.json·스크립트·테스트 어디서도 미참조(111일 전 수정))
  - `scripts/extract-ep16-captions.mjs` (package.json·스크립트·테스트 어디서도 미참조(74일 전 수정))
  - `scripts/extract-ep17-captions.mjs` (package.json·스크립트·테스트 어디서도 미참조(75일 전 수정))
  - `scripts/extract-ep18-captions.mjs` (package.json·스크립트·테스트 어디서도 미참조(75일 전 수정))
  - `scripts/extract-ep19-captions.mjs` (package.json·스크립트·테스트 어디서도 미참조(74일 전 수정))
  - `scripts/extract-ep20-captions.mjs` (package.json·스크립트·테스트 어디서도 미참조(73일 전 수정))
  - `scripts/find-syntax-error.mjs` (package.json·스크립트·테스트 어디서도 미참조(95일 전 수정))
  - `scripts/gen-ep20-translations.mjs` (일회성 과거 에피소드 스크립트(참조 0곳, 73일 전 수정))
  - `scripts/generate-core-pass-sfx.mjs` (package.json·스크립트·테스트 어디서도 미참조(112일 전 수정))
  - `scripts/generate-ep18-html.mjs` (package.json·스크립트·테스트 어디서도 미참조(75일 전 수정))
  - `scripts/sheet-thumbs1.mjs` (package.json·스크립트·테스트 어디서도 미참조(16일 전 수정))
  - `scripts/sheet-thumbs3.mjs` (package.json·스크립트·테스트 어디서도 미참조(16일 전 수정))

## 💬 진행 중인 논의 과정 (2건)
- **채널 큰 키워드(네이버) → 배수 경쟁 수집 → 원본 폐기 · 7영역 AI 심층 분석 · 1:1 운영** (2026-12-03) — `knowledge/workflow-map/discussions.json`
- **전체 데이터 수집 · 거름망 · 4채널 연결 통합 정비** (2026-12-02) — `knowledge/workflow-map/discussions.json`
