<!-- 자동 생성 문서: npm run workflow-map (AI 구조 점검·고도화 전용 얇은 요약, 평소 제작 시 미열람) -->
# AI 워크플로우 연결 요약 (2026-12-04 01:07 KST)

- 단계 요약: 전체 23 / 정상 19 / 점검 필요 1 / 끊김·멈춤 3
- 반영된 논의 자동 전파: 8건 (연결 단계 20곳)
- 참고자료 요약: 전체 6 / 연결 2 / 메모함 대기 1 / 미연결 3
- 미참조 스크립트: 0건 / 블로그 미참조 데이터: 0건

## 즉시 확인할 끊김·주의 항목
- [broken] Y1 (매일 자동 수집): 매일 루프 실패 단계: pillar2Hub(EBUSY: resource busy or locked, rmdir 'C:\Users\yunyo\AppData\Local\Temp\hub-v2-), studioExport(스튜디오 수집이 이미 실행 중임(다른 실행이 끝난 뒤 다시)), studioFirst7d(스튜디오 수집이 이미 실행 중임(다른 실행이 끝난 뒤 다시)), studioAbTests(스튜디오 수집이 이미 실행 중임(다른 실행이 끝난 뒤 다시))
- [broken] B3 (블로그 자동 발행): 블로그 자동 발행 멈춤 (임시 글 1편(lg-membership-points-use-and-convert) 대표님 확인 전까지 무인 실행 일시 대기(2026-12-03))
- [broken] B4-검수 (주간 3대 경고 점검 (승인 관문)): 멈춤 상태 — 대표님 승인 전 재개 금지 | 주간 경고 점검 7일 경과 또는 기록 없음
- [stale] C1-검수 (커뮤니티 안전선·일괄 승인): 일괄 승인 대기 게시물 7건
- [disconnected-ref] public/reference/anthropic_intro.gif, public/reference/blog-benchmarks-2026-11-28, public/reference/analysis_reference/영상편집에 관한 분석 자료

## 주소 → 핵심 경로 매핑
- Y1 [broken] 매일 자동 수집 -> `scripts/daily-loop.mjs`, `scripts/blog/keyword-volume.mjs`, `scripts/next-episode-input.mjs`
- Y2 [ok] 기획·소재 고르기 -> `scripts/pillar1-keywords.mjs`, `scripts/pillar2-competitor-hub.mjs`, `scripts/pitch-log.mjs`
- Y3 [ok] 비교 시트·대본 작성 -> `scripts/transform-sheet.mjs`, `scripts/packaging-cases.mjs`, `.agents/skills/episode-planning/SKILL.md`
- Y3-검수 [ok] 시트·대본 검수 (승인 관문 1) -> `scripts/check-banned-terms.mjs`, `scripts/check-narration-naturalness.mjs`, `scripts/narration-tells.mjs`
- Y4 [ok] 화면·음성·영상 제작 -> `scripts/generate-aistudio-image.mjs`, `scripts/generate-aistudio-speech.mjs`, `scripts/generate-aistudio-music.mjs`
- Y4-검수 [ok] 렌더 전 검수 (승인 관문 2) -> `scripts/watermark-crop.mjs`, `scripts/check-text-layout.mjs`, `scripts/production-gate.mjs`
- Y5-검수 [ok] 업로드 전 검수 (승인 관문 3) -> `scripts/package-from-sheet.mjs`, `scripts/build-upload-package.mjs`, `knowledge/youtube-operations.md`
- Y5 [ok] 예약·업로드·사후 마무리 -> `scripts/youtube-publisher.mjs`, `scripts/studio-upload.mjs`, `scripts/post-publish-pipeline.mjs`
- Y6 [ok] 7일·28일 성과 정산 -> `scripts/planning-outcome.mjs`, `scripts/sheet-outcomes.mjs`, `scripts/baseline.mjs`
- B1 [ok] 블로그 주제·검색량 보충 -> `scripts/blog/keyword-volume.mjs`, `scripts/blog/old-sc-queries.mjs`, `knowledge/playbooks/blog-operations.md`
- B2 [ok] 블로그 초안·대표 이미지 작성 -> `scripts/blog/write-tech-post.mjs`, `scripts/blog/benchmark-summary.mjs`, `scripts/pillar1-keywords.mjs`
- B2-검수 [ok] 발행 전 2중 검수 -> `scripts/blog/check-post.mjs`, `scripts/blog/reader-review.mjs`, `.agents/skills/slop-rewrite/SKILL.md`
- B3 [broken] 블로그 자동 발행 -> `scripts/blog/tech-run.mjs`, `scripts/blog/publish-post.mjs`, `scripts/blog/blogger-image-upload.mjs`
- B4 [ok] 구글 색인·쿠팡 실적 수집 -> `scripts/blog/search-console.mjs`, `scripts/blog/coupang-reports.mjs`, `scripts/blog/blog-status.mjs`
- B4-검수 [broken] 주간 3대 경고 점검 (승인 관문) -> `scripts/blog/blog-status.mjs`, `scripts/blog/blog-store.mjs`, `knowledge/playbooks/blog-operations.md`
- E1 [ok] 영어 블로그 소재·검색어 선정 -> `scripts/blog/keyword-volume.mjs`, `knowledge/playbooks/blog-operations.md`
- E2 [ok] 영어 복습 글·미니 과외방 작성 -> `scripts/pillar1-keywords.mjs`, `scripts/blog/hero-image.mjs`, `scripts/blog/hero-stage.mjs`
- E2-검수 [ok] 영어 블로그 2중 검수 -> `scripts/blog/check-post.mjs`, `scripts/blog/reader-review.mjs`, `.agents/skills/slop-rewrite/SKILL.md`
- E3 [ok] 영어 블로그 발행·유튜브 연계 -> `scripts/blog/publish-post.mjs`, `scripts/blog/blogger-image-upload.mjs`, `scripts/blog/blogger-post-settings.mjs`
- C1 [ok] 커뮤니티 퀴즈·투표·설문 초안 -> `knowledge/decisions/2026-11-24-community-posts-workflow.md`
- C1-검수 [stale] 커뮤니티 안전선·일괄 승인 -> `scripts/post-publish-pipeline.mjs`, `scripts/banned-terms.mjs`, `knowledge/decisions/2026-11-24-community-posts-workflow.md`
- C2 [ok] 커뮤니티 자동 게시·성과 확인 -> `scripts/post-publish-pipeline.mjs`, `knowledge/decisions/2026-11-24-community-posts-workflow.md`
- S-검수 [ok] 공통 규칙·저장·위키 건강 점검 -> `scripts/commit-guard.mjs`, `scripts/lint-knowledge.mjs`, `scripts/tests/data-consumption-map.test.mjs`
