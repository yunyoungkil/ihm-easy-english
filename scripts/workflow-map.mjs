#!/usr/bin/env node
// 전체 워크플로우·데이터·참고자료·검수 연결 지도 자동 생성기 (2026-12-01).
// 사람 손으로 그림을 고치지 않고, 실제 디스크·루프·거버넌스 상태를 읽어
// 머메이드(Mermaid) 순서도 4종 + 마크맵(Markmap) 마인드맵 1종 + 허브 README + AI 전용 얇은 요약을 만든다.

import {existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync} from 'node:fs';
import {basename, dirname, join, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {QUEUE_LOW, SIGNAL_CHECK_DAYS} from './blog/blog-status.mjs';
import {auditGovernance} from './lint-knowledge.mjs';
import {LIMITS, loadLoopHealth, scanCodebaseHygiene} from './loop-health.mjs';

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const COMMUNITY_STALE_DAYS = 14;

/** @typedef {'youtube' | 'blog' | 'english_blog' | 'community' | 'system'} WorkflowDomain */
/** @typedef {'step' | 'review' | 'gate'} StageKind */

export const WORKFLOW_STAGES = Object.freeze([
  {
    id: 'Y1',
    code: 'Y1',
    title: '매일 자동 수집',
    domain: 'youtube',
    kind: 'step',
    when: '매일 새벽 자동 루프(또는 수동 실행) 시 자동 실행',
    approval: '완전 자동 (실패 시 아침 브리핑 경고)',
    skills: [],
    dataInputs: [
      {path: 'data/youtube/catalog.json', label: '채널 영상 목록'},
      {path: 'data/keywords/pillar1-keywords.json', label: '기둥 1 · 3채널 키워드'},
      {path: 'data/youtube/competitor-hub-v2/ledger.json', label: '기둥 2 · 경쟁 허브 대장'},
      {path: 'data/youtube/competitor-hub-v2/audience-needs.json', label: '시청자 댓글 고민'},
      {path: 'data/youtube/packaging-case-sources.json', label: '이웃 채널 사례 출처'},
      {path: 'data/youtube/analytics-latest.json', label: '채널 검색어·유입 실측', optional: true},
      {path: 'data/blog/english-search-console.json', label: '영어 블로그 구글 실측', optional: true},
    ],
    dataOutputs: [
      {path: 'data/youtube/analytics-latest.json', label: '최신 조회·유입·검색어'},
      {path: 'data/youtube/studio-metrics.json', label: '스튜디오 28일·90일 지표'},
      {path: 'data/youtube/studio-first7d.json', label: '공개 첫 7일 노출·클릭률'},
      {path: 'data/youtube/studio-ab-tests.json', label: 'A/B 테스트 실행 목록'},
      {path: 'data/youtube/video-lifetime.json', label: '영상별 전체 기간 시청률·구독'},
      {path: 'data/youtube/retention', label: '시청 유지 곡선(이탈 지점)'},
      {path: 'data/youtube/audience-countries.json', label: '나라별 시청 비율'},
      {path: 'data/youtube/baselines.json', label: '형식별 기준선'},
      {path: 'data/youtube/packaging-cases.json', label: '썸네일·제목 사례집'},
      {path: 'data/youtube/next-episode-input.md', label: '다음 기획 입력 요약 1장'},
      {path: 'data/youtube/daily-loop.json', label: '매일 루프 실행 기록'},
      {path: 'data/keywords/pillar1-keywords.json', label: '새 기둥 1 · 키워드·롱테일 실측'},
      {path: 'data/youtube/competitor-hub-v2/ledger.json', label: '새 기둥 2 · 경쟁 허브 대장'},
    ],
    refsAndRules: [
      {path: 'knowledge/data-consumption-map.md', label: '데이터 소비 지도'},
      {path: 'knowledge/youtube-operations.md', label: '유튜브 운영 지도'},
    ],
    scripts: [
      {path: 'scripts/daily-loop.mjs', label: '매일 자동 루프'},
      {path: 'scripts/blog/keyword-volume.mjs', label: '네이버 월 검색량 실측'},
      {path: 'scripts/next-episode-input.mjs', label: '다음 기획 입력 생성'},
      {path: 'scripts/studio-export.mjs', label: '스튜디오 28일·90일 지표 수집'},
      {path: 'scripts/studio-first7d.mjs', label: '공개 첫 7일 노출·클릭률 수집'},
      {path: 'scripts/studio-ab-tests.mjs', label: 'A/B 테스트 표시 수집'},
      {path: 'scripts/video-lifetime.mjs', label: '전체 기간 시청률·구독 수집'},
      {path: 'scripts/retention-curves.mjs', label: '시청 유지 곡선 수집'},
      {path: 'scripts/audience-countries.mjs', label: '나라별 시청 비율 수집'},
      {path: 'scripts/sheet-outcomes.mjs', label: '비교 시트 첫 7일 결과 채우기'},
      {path: 'scripts/baseline.mjs', label: '형식별 기준선 계산'},
      {path: 'scripts/collect-packaging-cases.mjs', label: '사례집 자동 수집'},
      {path: 'scripts/pillar1-keywords.mjs', label: '기둥 1 키워드·롱테일 입구'},
      {path: 'scripts/pillar2-competitor-hub.mjs', label: '기둥 2 경쟁 허브'},
      {path: 'scripts/outcome-feedback.mjs', label: '2축 성과 되먹임·3중 방어'},
      {path: 'scripts/archive-cold-media.mjs', label: '구글 드라이브 2단 냉장 보관'},
    ],
  },
  {
    id: 'Y2',
    code: 'Y2',
    title: '기획·소재 고르기',
    domain: 'youtube',
    kind: 'step',
    when: '새 에피소드 기획을 시작할 때',
    approval: 'AI 제안 후 대표님 소재 선택',
    skills: [
      {path: '.agents/skills/episode-planning/SKILL.md', label: 'episode-planning'},
    ],
    dataInputs: [
      {path: 'data/youtube/next-episode-input.md', label: '다음 기획 입력 1장'},
      {path: 'data/youtube/korean-trends.json', label: '트렌드 양념(수동 1회 조사 · 12/03 매일 수집 중단)', optional: true},
      {path: 'data/keywords/pillar1-keywords.json', label: '기둥 1 · 키워드·롱테일 실측'},
      {path: 'data/youtube/competitor-hub-v2/ledger.json', label: '기둥 2 · 경쟁 허브 대장'},
      {path: 'data/youtube/competitor-hub-v2/audience-needs.json', label: '시청자 댓글 고민 순위'},
      {path: 'data/youtube/idea-board-history.json', label: '기출 소재·단어 이력'},
      {path: 'data/youtube/pitch-log.json', label: '피치 채택·폐기 이력'},
    ],
    dataOutputs: [
      {path: 'data/youtube/idea-board-history.json', label: '선택 소재 등록'},
      {path: 'data/youtube/pitch-log.json', label: '피치 검증 기록'},
    ],
    refsAndRules: [
      {path: 'knowledge/youtube-operations.md', label: '유튜브 운영 지도'},
      {path: 'knowledge/channel-data-snapshot.md', label: '채널 데이터 현황'},
    ],
    scripts: [
      {path: 'scripts/pillar1-keywords.mjs', label: '기둥 1 · 키워드 창고'},
      {path: 'scripts/pillar2-competitor-hub.mjs', label: '기둥 2 · 경쟁 허브'},
      {path: 'scripts/pitch-log.mjs', label: '피치 기록'},
      {path: 'scripts/import-studio-research.mjs', label: '조사탭 결과 가져오기(수동 하루 1회)'},
      {path: 'scripts/korean-trends.mjs', label: '국내 인기 급상승 조사(수동 1회)'},
    ],
  },
  {
    id: 'Y3',
    code: 'Y3',
    title: '비교 시트·대본 작성',
    domain: 'youtube',
    kind: 'step',
    when: '소재 확정 후 제목·썸네일·대본을 잡을 때',
    approval: '초안 작성 (Y3-검수 통과 후 승인 요청)',
    skills: [
      {path: '.agents/skills/episode-planning/SKILL.md', label: 'episode-planning'},
    ],
    dataInputs: [
      {path: 'data/youtube/packaging-cases.json', label: '제목·썸네일 사례집'},
      {path: 'data/youtube/competitor-hub-v2/items', label: '새 경쟁 허브 분석본'},
      {path: 'data/youtube/narration-fix-pairs.json', label: '대표님 고친 말 짝'},
      {path: 'data/youtube/creator-study', label: '대표님 발음 과외방'},
      {path: 'data/youtube/thumb-feed-cache.json', label: '검색 피드 비교 캐시'},
    ],
    dataOutputs: [
      {path: 'data/youtube/transform-sheets', label: '비교 시트 저장소'},
    ],
    refsAndRules: [
      {path: 'knowledge/playbooks/comparison-sheet-playbook.md', label: '비교 시트 지침'},
      {path: 'knowledge/creator-voice-card.md', label: '대표님 말하기 결 카드'},
      {path: 'knowledge/pedagogy-toolbox-2026-11-26.md', label: '6개 채널 설명 도구'},
      {path: 'knowledge/script-rules.md', label: '대본·나레이션 규칙'},
      {path: 'knowledge/thumbnail-strategy.md', label: '썸네일 전략'},
      {path: 'knowledge/click-references.md', label: '클릭 사례 모음'},
    ],
    scripts: [
      {path: 'scripts/transform-sheet.mjs', label: '비교 시트 생성·검사'},
      {path: 'scripts/packaging-cases.mjs', label: '사례집 조회'},
    ],
  },
  {
    id: 'Y3_REVIEW',
    code: 'Y3-검수',
    title: '시트·대본 검수 (승인 관문 1)',
    domain: 'youtube',
    kind: 'gate',
    when: '비교 시트·대본 초안 직후, 대표님께 승인 올리기 전',
    approval: '자동 바닥선 검사 + 백지 눈 1회 검수 → 대표님 시트 승인',
    skills: [
      {path: '.agents/skills/slop-rewrite/SKILL.md', label: 'slop-rewrite (71규칙)'},
      {path: '.agents/skills/blind-review/SKILL.md', label: 'blind-review (백지 눈 1회)'},
    ],
    dataInputs: [
      {path: 'data/youtube/transform-sheets', label: '검수 대상 비교 시트'},
      {path: 'data/youtube/narration-fix-pairs.json', label: '대표님 고친 말 짝'},
    ],
    dataOutputs: [
      {path: 'data/youtube/transform-sheets', label: '시트 blindReview·승인 상태'},
    ],
    refsAndRules: [
      {path: 'knowledge/playbooks/comparison-sheet-playbook.md', label: '비교 시트 지침'},
      {path: 'knowledge/creator-voice-card.md', label: '대표님 말하기 결 카드'},
    ],
    scripts: [
      {path: 'scripts/check-banned-terms.mjs', label: '금지어·전문용어 검사'},
      {path: 'scripts/check-narration-naturalness.mjs', label: '말투 자연스러움 비교'},
      {path: 'scripts/narration-tells.mjs', label: '짚은 티·고침 짝 검사'},
      {path: 'scripts/check-sameness.mjs', label: '소재·단어 중복 검사'},
      {path: 'scripts/transform-sheet.mjs', label: '시트 규칙·사례 편중 검사'},
    ],
    checks: [
      'FACT-CHECK.md 표 선행 여부',
      'AI 티 71규칙 (slop-rewrite) 점검',
      '금지어·학술 전문용어 차단',
      '한국어 말투 자연스러움 비교',
      '짚은 티 7기준·대표님 고침 짝 대조',
      '기출 소재·단어·사례집 편중 경고',
      '백지 눈 7가지 기준 1회 검수 (blind-review)',
      '트렌드 검토(trendRef) 기록 확인',
      '대표님 비교 시트 최종 승인',
    ],
  },
  {
    id: 'Y4',
    code: 'Y4',
    title: '화면·음성·영상 제작',
    domain: 'youtube',
    kind: 'step',
    when: 'Gate 1(비교 시트) 대표님 승인 완료 직후',
    approval: '제작 완료 후 Y4-검수(승인 관문 2)로 정지',
    skills: [
      {path: '.agents/skills/episode-planning/SKILL.md', label: 'episode-planning (제작 절)'},
    ],
    dataInputs: [
      {path: 'data/youtube/transform-sheets', label: '승인된 비교 시트'},
    ],
    dataOutputs: [],
    refsAndRules: [
      {path: 'knowledge/VIDEO_WORKFLOW.md', label: '영상 제작 표준 10단계'},
      {path: 'knowledge/hyperframes-prompting.md', label: 'HyperFrames 연출 기준'},
      {path: 'knowledge/composition-rules.md', label: '화면 컴포지션 규칙'},
      {path: 'knowledge/production-rules.md', label: '제작·글자·음성 규칙'},
      {path: 'knowledge/video-effects-toolbox-2026-11-23.md', label: '영상 효과 50가지'},
      {path: 'knowledge/free-generation-tools.md', label: '무료 생성 도구·우선순위'},
      {path: 'knowledge/google-ai-studio-prompting.md', label: '구글 AI 프롬프트 기준'},
    ],
    scripts: [
      {path: 'scripts/generate-aistudio-image.mjs', label: 'AI Studio 이미지 생성'},
      {path: 'scripts/generate-aistudio-speech.mjs', label: '음성(TTS) 생성'},
      {path: 'scripts/generate-aistudio-music.mjs', label: '배경음악 생성'},
      {path: 'scripts/generate-aistudio-video.mjs', label: '영상 클립 생성'},
    ],
  },
  {
    id: 'Y4_REVIEW',
    code: 'Y4-검수',
    title: '렌더 전 검수 (승인 관문 2)',
    domain: 'youtube',
    kind: 'gate',
    when: 'HyperFrames 구성·음성·이미지 완성 후 최종 렌더 직전',
    approval: '자동 4종 검사 통과 후 대표님 명시 승인 시에만 렌더',
    skills: [],
    dataInputs: [],
    dataOutputs: [],
    refsAndRules: [
      {path: 'knowledge/VIDEO_WORKFLOW.md', label: '영상 제작 표준 9단계'},
      {path: 'knowledge/composition-rules.md', label: '쇼츠 34px·상하 띠 기준'},
      {path: 'knowledge/youtube-operations.md', label: '워터마크 0px·금지어 안전선'},
    ],
    scripts: [
      {path: 'scripts/watermark-crop.mjs', label: '워터마크 4모서리 확인'},
      {path: 'scripts/check-text-layout.mjs', label: '화면 글자·여백 검사'},
      {path: 'scripts/production-gate.mjs', label: '음성·컷 싱크 관문'},
      {path: 'scripts/check-banned-terms.mjs', label: '금지어 검사'},
    ],
    checks: [
      'AI 이미지·영상 4모서리 워터마크 0px',
      '쇼츠 상단 0.5초 훅·아래 정보 띠·글자 34px+',
      '음성 낭독 길이↔컷 길이 예산 일치',
      '금지어·화면 글자 레이아웃 검사',
      'HyperFrames 구조 검사 (hyperframes check)',
      '대표님 명시 승인 후 최종 렌더',
    ],
  },
  {
    id: 'Y5_REVIEW',
    code: 'Y5-검수',
    title: '업로드 전 검수 (승인 관문 3)',
    domain: 'youtube',
    kind: 'gate',
    when: '렌더 완료 후 업로드 패키지를 묶고 유튜브에 올리기 직전',
    approval: '목차↔실제 시간 대조 + AI 표시·재생목록 확인 → 대표님 업로드 승인',
    skills: [],
    dataInputs: [
      {path: 'data/youtube/transform-sheets', label: '제목·설명·고정댓글 원본'},
    ],
    dataOutputs: [],
    refsAndRules: [
      {path: 'knowledge/youtube-operations.md', label: '업로드 안전선'},
    ],
    scripts: [
      {path: 'scripts/package-from-sheet.mjs', label: '시트→패키지+목차 시간 대조'},
      {path: 'scripts/build-upload-package.mjs', label: '업로드 패키지 조립'},
    ],
    checks: [
      '설명란 목차 시간↔실제 영상 timeline.json 대조',
      'AI 사용 표시(containsSyntheticMedia: true) 확인',
      '형식별 기본 재생목록 연결 확인',
      '대표님 최종 업로드 승인',
    ],
  },
  {
    id: 'Y5',
    code: 'Y5',
    title: '예약·업로드·사후 마무리',
    domain: 'youtube',
    kind: 'step',
    when: 'Gate 3(업로드) 대표님 최종 승인 직후',
    approval: '예약·업로드 후 사후 7단계 자동 마무리 (롱폼은 3쌍 A/B 테스트)',
    skills: [
      {path: '.agents/skills/publish-wrapup/SKILL.md', label: 'publish-wrapup'},
    ],
    dataInputs: [
      {path: 'data/youtube/publish-rules.json', label: '공개 간격 규칙'},
      {path: 'data/youtube/after-publish-done.json', label: '사후 처리 중복 방지'},
    ],
    dataOutputs: [
      {path: 'data/youtube/after-publish-done.json', label: '고정 댓글 게시 기록'},
      {path: 'data/youtube/catalog.json', label: '업로드 목록 갱신'},
    ],
    refsAndRules: [
      {path: 'knowledge/youtube-operations.md', label: '예약·A/B·AI 표시 규칙'},
    ],
    scripts: [
      {path: 'scripts/youtube-publisher.mjs', label: '자동 예약 단일 경로'},
      {path: 'scripts/studio-upload.mjs', label: '쇼츠 단건 업로드'},
      {path: 'scripts/post-publish-pipeline.mjs', label: '사후 고정 댓글·연결'},
    ],
  },
  {
    id: 'Y6',
    code: 'Y6',
    title: '7일·28일 성과 정산',
    domain: 'youtube',
    kind: 'step',
    when: '영상 공개 후 7일·28일이 지났을 때 (매일 루프·정산 스킬)',
    approval: '실측 숫자 정산 후 Y2 기획 입력·기준선으로 자동 되먹임',
    skills: [
      {path: '.agents/skills/performance-settlement/SKILL.md', label: 'performance-settlement'},
    ],
    dataInputs: [
      {path: 'data/youtube/views-7d.json', label: '공개 첫 7일 조회수'},
      {path: 'data/youtube/video-lifetime.json', label: '전체 기간·구독 수치'},
      {path: 'data/youtube/studio-first7d.json', label: '첫 7일 노출·클릭률'},
      {path: 'data/youtube/studio-ab-tests.json', label: 'A/B 테스트 여부'},
      {path: 'data/youtube/retention', label: '시청 유지·이탈 곡선'},
    ],
    dataOutputs: [
      {path: 'data/youtube/baselines.json', label: '형식·지표별 기준선'},
      {path: 'data/youtube/success-patterns.json', label: '통한 요소 누적'},
      {path: 'data/youtube/transform-sheets', label: '시트 근거 기록 갱신'},
    ],
    refsAndRules: [
      {path: 'knowledge/style-experiments.md', label: '스타일 실험 기록'},
      {path: 'knowledge/rule-tiers.md', label: '규칙 세 층'},
    ],
    scripts: [
      {path: 'scripts/planning-outcome.mjs', label: '7일 성적 판정'},
      {path: 'scripts/sheet-outcomes.mjs', label: '비교 시트 정산'},
      {path: 'scripts/baseline.mjs', label: '기준선 갱신'},
      {path: 'scripts/success-patterns.mjs', label: '통한 요소 기록'},
    ],
  },
  {
    id: 'B1',
    code: 'B1',
    title: '블로그 주제·검색량 보충',
    domain: 'blog',
    kind: 'step',
    when: '블로그 대기열이 6개 미만으로 줄거나 새 주제를 넣을 때',
    approval: '검색 수요·구글 색인 실측 확인 후 대기열 추가',
    skills: [],
    dataInputs: [
      {path: 'data/blog/sources', label: '옛 서치 콘솔 검색어'},
      {path: 'data/blog/search-console.json', label: '구글 색인·노출 실측'},
      {path: 'data/blog/tech-posts.json', label: '기존 발행 글 목록'},
    ],
    dataOutputs: [
      {path: 'data/blog/tech-queue.json', label: '발행 대기열'},
    ],
    refsAndRules: [
      {path: 'knowledge/playbooks/blog-operations.md', label: '블로그 운영 지침'},
      {path: 'knowledge/blog-seo-affiliate-research-2026-11-26.md', label: '블로그 SEO 실증 자료집'},
      {path: 'data/blog/benchmarks/2026-11-28-summary.md', label: '11/28 블로그 벤치마크 요약 (글쓰기 연결)', optional: true},
    ],
    scripts: [
      {path: 'scripts/blog/keyword-volume.mjs', label: '네이버 월 검색량 조회'},
      {path: 'scripts/blog/old-sc-queries.mjs', label: '옛 검색어 금융·개발 잡음 자동 차단'},
    ],
  },
  {
    id: 'B2',
    code: 'B2',
    title: '블로그 초안·대표 이미지 작성',
    domain: 'blog',
    kind: 'step',
    when: '월·수·금 자동 실행(또는 수동 실행) 시 대기열 1건을 꺼낼 때',
    approval: '초안·쿠팡 링크·대표 이미지 생성 후 B2-검수로 전달',
    skills: [],
    dataInputs: [
      {path: 'data/blog/tech-queue.json', label: '발행 대기열'},
      {path: 'data/blog/tech-posts.json', label: '같은 갈래 내부 링크 후보'},
    ],
    dataOutputs: [
      {path: 'data/blog/drafts', label: '블로그 초안 보관'},
    ],
    refsAndRules: [
      {path: 'scripts/blog/prompts/tech-post.md', label: '블로그 글쓰기 지침'},
      {path: 'knowledge/playbooks/blog-operations.md', label: '블로그 운영 지침'},
      {path: 'data/blog/benchmarks/2026-11-28-summary.md', label: '11/28 1회 수동 조사 22편 요약(자동 갱신·상위 글 자동 수집 없음)', optional: true},
    ],
    scripts: [
      {path: 'scripts/blog/write-tech-post.mjs', label: '초안 작성'},
      {path: 'scripts/blog/benchmark-summary.mjs', label: '11/28 벤치마크 요약을 글쓰기에 넣기'},
      {path: 'scripts/pillar1-keywords.mjs', label: '기둥 1 · 가전블로그 키워드 연결'},
      {path: 'scripts/blog/hero-image.mjs', label: '대표 이미지 생성'},
      {path: 'scripts/blog/hero-stage.mjs', label: '대표 이미지 합성'},
      {path: 'scripts/blog/coupang-partners.mjs', label: '쿠팡 링크·대가 문구'},
    ],
  },
  {
    id: 'B2_REVIEW',
    code: 'B2-검수',
    title: '발행 전 2중 검수',
    domain: 'blog',
    kind: 'review',
    when: '블로그 초안 생성 직후, 블로거에 올리기 직전',
    approval: '자동 규칙 검사(3연속 실패 시 자동 멈춤) + 독자 눈 검수',
    skills: [
      {path: '.agents/skills/slop-rewrite/SKILL.md', label: 'slop-rewrite (71규칙 참고)'},
    ],
    dataInputs: [
      {path: 'data/blog/drafts', label: '검수 대상 초안'},
      {path: 'data/blog/tech-posts.json', label: '내부 링크 유효성 대조'},
    ],
    dataOutputs: [
      {path: 'data/blog/tech-paused.json', label: '3연속 실패 시 멈춤 기록'},
    ],
    refsAndRules: [
      {path: 'knowledge/playbooks/blog-operations.md', label: '블로그 정책·안전선'},
    ],
    scripts: [
      {path: 'scripts/blog/check-post.mjs', label: '금지어·링크·AI 티·출처 검사'},
      {path: 'scripts/blog/reader-review.mjs', label: '독자 눈 검수'},
    ],
    checks: [
      '금지어·대가성 문구·출처 유효성 검사',
      '같은 갈래 내부 링크 존재·개수 검사',
      'AI 티 71규칙 바닥선 검사',
      '3연속 실패 시 자동 발행 즉시 멈춤',
      '독자 눈 검수 (reader-review)',
    ],
  },
  {
    id: 'B3',
    code: 'B3',
    title: '블로그 자동 발행',
    domain: 'blog',
    kind: 'step',
    when: 'B2-검수 통과 및 멈춤 상태가 아닐 때(월·수·금 무인 실행)',
    approval: '완전 자동 발행 (멈춤 상태면 즉시 중단)',
    skills: [],
    dataInputs: [
      {path: 'data/blog/tech-paused.json', label: '멈춤 여부 확인'},
      {path: 'data/blog/blogs.json', label: '블로그 계정·ID 정보'},
    ],
    dataOutputs: [
      {path: 'data/blog/tech-posts.json', label: '발행 완료 목록'},
      {path: 'data/blog/tech-runs.json', label: '실행 결과 이력'},
    ],
    refsAndRules: [
      {path: 'knowledge/playbooks/blog-operations.md', label: '블로그 운영 지침'},
    ],
    scripts: [
      {path: 'scripts/blog/tech-run.mjs', label: '무인 발행 실행기'},
      {path: 'scripts/blog/publish-post.mjs', label: '블로거 API 발행'},
      {path: 'scripts/blog/blogger-image-upload.mjs', label: '이미지 업로드'},
      {path: 'scripts/blog/blogger-post-settings.mjs', label: '발행 글 설정'},
    ],
  },
  {
    id: 'B4',
    code: 'B4',
    title: '구글 색인·쿠팡 실적 수집',
    domain: 'blog',
    kind: 'step',
    when: '무인 실행마다 또는 수동 수집 시',
    approval: '실측 수집 후 아침 브리핑과 B1 주제 선정에 반영',
    skills: [],
    dataInputs: [
      {path: 'data/blog/tech-posts.json', label: '발행 글 주소 목록'},
    ],
    dataOutputs: [
      {path: 'data/blog/search-console.json', label: '구글 색인·노출·클릭'},
      {path: 'data/blog/english-search-console.json', label: '영어 블로그 구글 실측', optional: true},
      {path: 'output/blog/private/coupang-reports.json', label: '쿠팡 실적 (비공개 드라이브)', optional: true},
    ],
    refsAndRules: [
      {path: 'knowledge/playbooks/blog-operations.md', label: '색인 벽·실적 기준'},
    ],
    scripts: [
      {path: 'scripts/blog/search-console.mjs', label: '구글 서치 콘솔 수집 (가전·영어)'},
      {path: 'scripts/blog/coupang-reports.mjs', label: '쿠팡 실적 수집'},
      {path: 'scripts/blog/blog-status.mjs', label: '브리핑 상태 요약'},
    ],
  },
  {
    id: 'B4_REVIEW',
    code: 'B4-검수',
    title: '주간 3대 경고 점검 (승인 관문)',
    domain: 'blog',
    kind: 'gate',
    when: '주 1회(7일마다) 또는 아침 브리핑 경고 점검 알림 시',
    approval: '경고 감지 시 자동 발행 즉시 정지 → 대표님 승인 전 재개 금지',
    skills: [],
    dataInputs: [
      {path: 'data/blog/signal-checks.json', label: '서치 콘솔·애드센스·쿠팡 점검표'},
    ],
    dataOutputs: [
      {path: 'data/blog/tech-paused.json', label: '경고 시 멈춤 상태 기록'},
    ],
    refsAndRules: [
      {path: 'knowledge/playbooks/blog-operations.md', label: '유튜브와 동일 애드센스 보호'},
    ],
    scripts: [
      {path: 'scripts/blog/blog-status.mjs', label: '7일 경과·경고 판정'},
      {path: 'scripts/blog/blog-store.mjs', label: '멈춤 상태 저장'},
    ],
    checks: [
      '구글 서치 콘솔 직접 조치·보안 문제 점검',
      '구글 애드센스 정책 센터 위반·제한 점검',
      '쿠팡 파트너스 공지·이메일 경고 점검',
      '경고 시 즉시 멈춤 (유튜브 동일 애드센스 보호 · 승인 전 재개 금지)',
    ],
  },
  {
    id: 'E1',
    code: 'E1',
    title: '영어 블로그 소재·검색어 선정',
    domain: 'english_blog',
    kind: 'step',
    when: '유튜브 영상 공개·예약 후 복습 글을 쓸 때',
    approval: '검색 수요·유튜브 복습 주제 확인 후 초안 대상 선정',
    skills: [],
    dataInputs: [
      {path: 'data/youtube/catalog.json', label: '유튜브 영상 목록'},
      {path: 'data/blog/english-posts.json', label: '기존 영어 블로그 글'},
      {path: 'data/keywords/pillar1-keywords.json', label: '기둥 1 · 영어블로그 키워드'},
      {path: 'data/blog/english-search-console.json', label: '영어 블로그 구글 실측', optional: true},
    ],
    dataOutputs: [
      {path: 'data/blog/english-drafts', label: '영어 블로그 초안 보관'},
    ],
    refsAndRules: [
      {path: 'knowledge/playbooks/blog-operations.md', label: '블로그 운영 지침'},
    ],
    scripts: [
      {path: 'scripts/blog/keyword-volume.mjs', label: '네이버 월 검색량 조회'},
    ],
  },
  {
    id: 'E2',
    code: 'E2',
    title: '영어 복습 글·미니 과외방 작성',
    domain: 'english_blog',
    kind: 'step',
    when: 'E1 소재 확정 후 본문·발음 복습 카드·대표 이미지를 만들 때',
    approval: '초안·대표 이미지 생성 후 E2-검수로 전달',
    skills: [],
    dataInputs: [
      {path: 'data/blog/english-drafts', label: '영어 블로그 초안'},
      {path: 'data/blog/english-posts.json', label: '기존 복습 글 연계'},
    ],
    dataOutputs: [
      {path: 'data/blog/english-drafts', label: '검수 대기 영어 초안'},
    ],
    refsAndRules: [
      {path: 'knowledge/playbooks/blog-operations.md', label: '블로그 운영 지침'},
      {path: 'scripts/blog/english-theme.css', label: '영어 블로그 테마', optional: true},
    ],
    scripts: [
      {path: 'scripts/pillar1-keywords.mjs', label: '기둥 1 · 영어블로그 키워드 연결'},
      {path: 'scripts/blog/hero-image.mjs', label: '대표 이미지 생성'},
      {path: 'scripts/blog/hero-stage.mjs', label: '대표 이미지 합성'},
    ],
  },
  {
    id: 'E2_REVIEW',
    code: 'E2-검수',
    title: '영어 블로그 2중 검수',
    domain: 'english_blog',
    kind: 'review',
    when: '영어 블로그 초안 작성 직후, 블로거에 올리기 직전',
    approval: '자동 바닥선 검사 + 독자 눈 검수 통과 시 발행',
    skills: [
      {path: '.agents/skills/slop-rewrite/SKILL.md', label: 'slop-rewrite (71규칙 참고)'},
    ],
    dataInputs: [
      {path: 'data/blog/english-drafts', label: '검수 대상 영어 초안'},
    ],
    dataOutputs: [],
    refsAndRules: [
      {path: 'knowledge/playbooks/blog-operations.md', label: '블로그 정책·안전선'},
    ],
    scripts: [
      {path: 'scripts/blog/check-post.mjs', label: '금지어·링크·AI 티·출처 검사'},
      {path: 'scripts/blog/reader-review.mjs', label: '독자 눈 검수'},
    ],
    checks: [
      '학술 전문용어·금지어 차단',
      'AI 티 71규칙 바닥선 검사',
      '원본 유튜브 영상 링크·복습 소리 확인',
      '독자 눈 검수 (reader-review)',
    ],
  },
  {
    id: 'E3',
    code: 'E3',
    title: '영어 블로그 발행·유튜브 연계',
    domain: 'english_blog',
    kind: 'step',
    when: 'E2-검수를 통과해 english.d40m.com에 올릴 때',
    approval: '발행 기록 저장 후 유튜브·커뮤니티 복습 링크와 연결',
    skills: [],
    dataInputs: [
      {path: 'data/blog/blogs.json', label: '블로그 계정·ID 정보'},
      {path: 'data/blog/english-drafts', label: '승인된 영어 초안'},
    ],
    dataOutputs: [
      {path: 'data/blog/english-posts.json', label: '영어 블로그 발행 목록'},
      {path: 'data/blog/english-search-console.json', label: '영어 블로그 구글 실측', optional: true},
    ],
    refsAndRules: [
      {path: 'knowledge/playbooks/blog-operations.md', label: '블로그 운영 지침'},
    ],
    scripts: [
      {path: 'scripts/blog/publish-post.mjs', label: '블로거 API 발행'},
      {path: 'scripts/blog/blogger-image-upload.mjs', label: '이미지 업로드'},
      {path: 'scripts/blog/blogger-post-settings.mjs', label: '발행 글 설정'},
      {path: 'scripts/blog/search-console.mjs', label: '영어 블로그 구글 실측 수집'},
    ],
  },
  {
    id: 'C1',
    code: 'C1',
    title: '커뮤니티 퀴즈·투표·설문 초안',
    domain: 'community',
    kind: 'step',
    when: '주 2~3회 분량 커뮤니티 게시물 초안을 묶어 만들 때',
    approval: '승인 대기(approved: false) 상태로 보관함에 저장',
    skills: [],
    dataInputs: [
      {path: 'data/youtube/competitor-hub-v2/audience-needs.json', label: '시청자 고민 소재', optional: true},
      {path: 'data/keywords/pillar1-keywords.json', label: '기둥 1 · 3채널 키워드', optional: true},
    ],
    dataOutputs: [
      {path: 'data/youtube/community-posts.json', label: '커뮤니티 독립 보관함'},
    ],
    refsAndRules: [
      {path: 'knowledge/decisions/2026-11-24-community-posts-workflow.md', label: '커뮤니티 독립 운영안'},
    ],
    scripts: [],
  },
  {
    id: 'C1_REVIEW',
    code: 'C1-검수',
    title: '커뮤니티 안전선·일괄 승인',
    domain: 'community',
    kind: 'gate',
    when: '커뮤니티 게시물 초안 묶음이 준비되었을 때',
    approval: '내부 번호·금지어·글자 수·이미지·중복 자동 차단 → 대표님 일괄 승인',
    skills: [],
    dataInputs: [
      {path: 'data/youtube/community-posts.json', label: '승인 대기 게시물'},
    ],
    dataOutputs: [
      {path: 'data/youtube/community-posts.json', label: '승인 완료(approved: true)'},
    ],
    refsAndRules: [
      {path: 'knowledge/decisions/2026-11-24-community-posts-workflow.md', label: '커뮤니티 안전 가드'},
    ],
    scripts: [
      {path: 'scripts/post-publish-pipeline.mjs', label: '게시 전 안전 가드 검사'},
      {path: 'scripts/banned-terms.mjs', label: '금지어 검사'},
    ],
    checks: [
      '내부 번호(EP) 노출 차단',
      '금지어·전문용어 차단',
      '형식별 글자 수·이미지 파일 존재 확인',
      '24시간 만료·중복 게시 방지',
      '대표님 일괄 승인 (approved: true)',
    ],
  },
  {
    id: 'C2',
    code: 'C2',
    title: '커뮤니티 자동 게시·성과 확인',
    domain: 'community',
    kind: 'step',
    when: '승인된 게시물이 있고 예약 시각에 도달했을 때',
    approval: '스튜디오 크롬 자동 게시 + 실제 노출 확인 (4주 뒤 성과 정산)',
    skills: [],
    dataInputs: [
      {path: 'data/youtube/community-posts.json', label: '승인된 게시물'},
    ],
    dataOutputs: [
      {path: 'data/youtube/community-posts.json', label: '게시 완료·상태 기록'},
    ],
    refsAndRules: [
      {path: 'knowledge/decisions/2026-11-24-community-posts-workflow.md', label: '4주 시험 정산 기준'},
    ],
    scripts: [
      {path: 'scripts/post-publish-pipeline.mjs', label: '스튜디오 자동 게시'},
    ],
  },
  {
    id: 'S_REVIEW',
    code: 'S-검수',
    title: '공통 규칙·저장·위키 건강 점검',
    domain: 'system',
    kind: 'review',
    when: '저장(커밋) 시 · 테스트 시 · 14일 주기 위키 점검 시',
    approval: '자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안',
    skills: [
      {path: '.agents/skills/wiki-maintenance/SKILL.md', label: 'wiki-maintenance'},
    ],
    dataInputs: [
      {path: 'knowledge/wiki-maintenance-state.json', label: '마지막 위키 정리일'},
      {path: 'knowledge/data-consumption-map.md', label: '데이터 소비 지도'},
      {path: 'knowledge/workflow-map/discussions.json', label: '설계 논의 과정 기록', optional: true},
    ],
    dataOutputs: [
      {path: 'knowledge/workflow-map/README.md', label: '전체 연결 지도 허브', optional: true},
    ],
    refsAndRules: [
      {path: 'AGENTS.md', label: '공통 운영 지도 (190줄 상한)'},
      {path: 'knowledge/index.md', label: '지식 전체 목차'},
    ],
    scripts: [
      {path: 'scripts/commit-guard.mjs', label: '저장 전 안전 검사'},
      {path: 'scripts/lint-knowledge.mjs', label: '지식·스킬 거버넌스 검사'},
      {path: 'scripts/tests/data-consumption-map.test.mjs', label: '데이터 소비 지도 시험'},
      {path: 'scripts/loop-health.mjs', label: '루프·위생 화재경보기'},
    ],
    checks: [
      'AGENTS.md 190줄·22KB·실수 정원 10개 상한',
      '스킬 260줄 이하·양쪽 AI(.agents/.claude) 일치',
      'knowledge 깨진 링크·핵심 고아 문서 0건',
      '가짜 성과 숫자·과장 완료 표현 저장 차단',
      '14일 주기 위키 정리 도래 확인',
    ],
  },
]);

const readTextSafe = (filePath) => {
  try {
    return existsSync(filePath) ? readFileSync(filePath, 'utf8') : '';
  } catch {
    return '';
  }
};

const readJsonSafe = (filePath, fallback = null) => {
  if (!existsSync(filePath)) return fallback;
  try {
    return JSON.parse(readFileSync(filePath, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    return fallback;
  }
};

const safeLabel = (text) => String(text || '').replace(/"/g, "'").replace(/\r?\n/g, ' ').trim();

export function toKstStamp(now = new Date()) {
  const kst = new Date(new Date(now).getTime() + 9 * HOUR_MS);
  return `${kst.toISOString().slice(0, 16).replace('T', ' ')} KST`;
}

/** data-consumption-map.md 표에서 행을 파싱한다 (테스트 파일 임포트 없이 순수 파싱). */
export function parseConsumptionMapRows(markdown) {
  const section = String(markdown || '').split(/^## 지도\s*$/m)[1]?.split(/^## /m)[0] || '';
  return section
    .split(/\r?\n/)
    .filter((line) => /^\|\s*`[^`]+`\s*\|/.test(line))
    .map((line) => {
      const cells = line.split('|').slice(1, -1).map((c) => c.trim());
      const nameMatch = cells[0]?.match(/`([^`]+)`/);
      if (!nameMatch) return null;
      const name = nameMatch[1];
      const consumers = [...(cells[2] || '').matchAll(/`([^`]+)`/g)]
        .map((m) => m[1])
        .filter((p) => /[/.]/.test(p) && !p.startsWith('/api/'));
      return {name, key: name.replace(/\/$/, ''), consumers, grade: cells[3] || ''};
    })
    .filter(Boolean);
}

function walkFiles(dir, {ext = null, excludeDirs = new Set()} = {}) {
  if (!existsSync(dir)) return [];
  const out = [];
  for (const entry of readdirSync(dir, {withFileTypes: true})) {
    if (excludeDirs.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      out.push(...walkFiles(full, {ext, excludeDirs}));
    } else if (entry.isFile()) {
      if (!ext || entry.name.endsWith(ext)) out.push(full);
    }
  }
  return out;
}

/** public/reference/의 주요 번들이 활성 규칙·스킬·스크립트·메모함 어디에 연결됐는지 스캔한다. */
export function scanReferenceBundles(projectDir) {
  const refRoot = join(projectDir, 'public', 'reference');
  if (!existsSync(refRoot)) return [];

  const bundles = [];
  for (const entry of readdirSync(refRoot, {withFileTypes: true})) {
    if (entry.name === 'analysis_reference') continue;
    bundles.push({
      id: entry.name,
      relPath: `public/reference/${entry.name}`,
      kind: entry.isDirectory() ? 'folder' : 'file',
      searchTokens: [entry.name],
    });
  }

  const analysisDir = join(refRoot, 'analysis_reference');
  if (existsSync(analysisDir)) {
    const doneDir = join(analysisDir, '분석완료');
    if (existsSync(doneDir)) {
      for (const entry of readdirSync(doneDir, {withFileTypes: true})) {
        bundles.push({
          id: entry.name,
          relPath: `public/reference/analysis_reference/분석완료/${entry.name}`,
          kind: entry.isDirectory() ? 'folder' : 'file',
          searchTokens: [entry.name, ...entry.name.split('_').filter((t) => t.length >= 4).slice(0, 1)],
        });
      }
    }
    const editDir = join(analysisDir, '영상편집에 관한 분석 자료');
    if (existsSync(editDir)) {
      bundles.push({
        id: '영상편집에 관한 분석 자료',
        relPath: 'public/reference/analysis_reference/영상편집에 관한 분석 자료',
        kind: 'folder',
        searchTokens: ['영상편집에 관한 분석 자료', '영상편집_'],
      });
    }
  }

  const knowledgeFiles = walkFiles(join(projectDir, 'knowledge'), {
    ext: '.md',
    excludeDirs: new Set(['workflow-map', 'logs', 'handoff', 'legacy']),
  }).filter((p) => basename(p) !== 'idea-memo.md');
  const skillFiles = walkFiles(join(projectDir, '.agents', 'skills'), {ext: '.md'});
  const scriptFiles = walkFiles(join(projectDir, 'scripts'), {
    ext: '.mjs',
    excludeDirs: new Set(['tests']),
  }).filter((p) => basename(p) !== 'workflow-map.mjs');

  const corpusEntries = [...knowledgeFiles, ...skillFiles, ...scriptFiles].map((p) => ({
    rel: relative(projectDir, p).replace(/\\/g, '/'),
    text: readTextSafe(p),
  }));
  const memoText = readTextSafe(join(projectDir, 'knowledge', 'idea-memo.md'));

  return bundles.map((b) => {
    const usedIn = [];
    for (const doc of corpusEntries) {
      if (b.searchTokens.some((tok) => tok && doc.text.includes(tok))) {
        usedIn.push(doc.rel);
      }
    }
    if (usedIn.length > 0) {
      return {...b, status: 'connected', usedIn: usedIn.slice(0, 5)};
    }
    const inMemo = b.searchTokens.some((tok) => tok && memoText.includes(tok));
    return {...b, status: inMemo ? 'pending-memo' : 'disconnected', usedIn: []};
  });
}

const VALID_STAGE_IDS = new Set(WORKFLOW_STAGES.map((s) => s.id));

export function formatStateBadge(state) {
  if (state === 'active') return '🟢 가동';
  if (state === 'pending') return '🟠 대기';
  return '🟡 예정';
}

/**
 * 반영 완료(status === 'applied')된 논의 목록에서
 * 단계별 반영 항목(notes), 추가 검수(extraChecks), 순서도 화살표(flowEdges), 미전파 경고를 수집한다.
 */
export function collectAppliedDiscussionUpdates(discussions = []) {
  const byStageId = new Map();
  const ensureStage = (stageId) => {
    if (!byStageId.has(stageId)) byStageId.set(stageId, {notes: [], extraChecks: []});
    return byStageId.get(stageId);
  };

  const flowEdgeMap = new Map();
  const unpropagated = [];
  let appliedCount = 0;

  for (const d of Array.isArray(discussions) ? discussions : []) {
    if (!d || d.status !== 'applied') continue;
    appliedCount += 1;

    const itemById = new Map((Array.isArray(d.linkItems) ? d.linkItems : []).map((it) => [it.id, it.label]));
    const appliedItems = d.appliedItems && typeof d.appliedItems === 'object' ? d.appliedItems : {};

    const combinedLinks = new Map();
    for (const l of (Array.isArray(d.suggestedLinks) ? d.suggestedLinks : [])) {
      if (!l?.itemId || !l?.stageId) continue;
      const key = `${l.itemId}::${l.stageId}`;
      if (!combinedLinks.has(key)) {
        combinedLinks.set(key, {itemId: l.itemId, stageId: l.stageId});
      }
    }

    let validLinkCount = 0;
    const invalidStages = [];
    for (const link of combinedLinks.values()) {
      if (!VALID_STAGE_IDS.has(link.stageId)) {
        invalidStages.push(link.stageId);
        continue;
      }
      validLinkCount += 1;
      const meta = appliedItems[link.itemId] || {};
      const label = itemById.get(link.itemId) || link.itemId;
      const bucket = ensureStage(link.stageId);
      if (!bucket.notes.some((n) => n.discussionId === d.id && n.itemId === link.itemId)) {
        bucket.notes.push({
          discussionId: d.id,
          discussionTitle: d.title || d.id,
          itemId: link.itemId,
          label,
          state: meta.state || 'active',
          note: meta.note || '',
        });
      }
    }

    if (d.stageChecks && typeof d.stageChecks === 'object') {
      for (const [stageId, checks] of Object.entries(d.stageChecks)) {
        if (!VALID_STAGE_IDS.has(stageId)) {
          invalidStages.push(stageId);
          continue;
        }
        const bucket = ensureStage(stageId);
        for (const c of Array.isArray(checks) ? checks : []) {
          if (c && !bucket.extraChecks.includes(c)) bucket.extraChecks.push(c);
        }
      }
    }

    for (const edge of Array.isArray(d.flowEdges) ? d.flowEdges : []) {
      if (!edge?.from || !edge?.to) continue;
      if (!VALID_STAGE_IDS.has(edge.from) || !VALID_STAGE_IDS.has(edge.to)) continue;
      const key = `${edge.from}->${edge.to}`;
      if (!flowEdgeMap.has(key)) {
        flowEdgeMap.set(key, {
          from: edge.from,
          to: edge.to,
          label: edge.label || '',
          style: edge.style === 'dotted' ? 'dotted' : 'solid',
          scopes: Array.isArray(edge.scopes) && edge.scopes.length ? edge.scopes : ['overview'],
        });
      }
    }

    if (validLinkCount === 0 || invalidStages.length > 0) {
      unpropagated.push({
        id: d.id,
        title: d.title || d.id,
        reason: validLinkCount === 0
          ? '반영됨(applied) 논의에 연결된 단계가 0개입니다'
          : `알 수 없는 단계 ID 포함: ${invalidStages.join(', ')}`,
      });
    }
  }

  return {
    appliedCount,
    byStageId,
    flowEdges: [...flowEdgeMap.values()],
    unpropagated,
  };
}

/**
 * 실제 저장소의 discussions.json 반영됨 항목이 workflow-mindmap.mm.md 및 viewer.html에
 * 빠짐없이 전파되었는지 검사한다(커밋 전 검사·테스트 공용).
 */
export function auditDiscussionPropagation(projectDir) {
  const discPath = join(projectDir, 'knowledge', 'workflow-map', 'discussions.json');
  const mmPath = join(projectDir, 'knowledge', 'workflow-map', 'workflow-mindmap.mm.md');
  const viewerPath = join(projectDir, 'knowledge', 'workflow-map', 'viewer.html');
  const discussions = readJsonSafe(discPath, []);
  const applied = (Array.isArray(discussions) ? discussions : []).filter((d) => d && d.status === 'applied');
  if (applied.length === 0) return {ok: true, problems: []};

  const problems = [];
  const prep = collectAppliedDiscussionUpdates(applied);
  for (const u of prep.unpropagated) {
    problems.push(`논의 미연결(${u.id}): ${u.reason}`);
  }

  const mmText = readTextSafe(mmPath);
  const viewerText = readTextSafe(viewerPath);
  if (!mmText || !viewerText) {
    problems.push('생성된 연결 지도 파일(workflow-mindmap.mm.md / viewer.html)이 없습니다. `npm run workflow-map`을 실행하세요.');
    return {ok: false, problems};
  }

  for (const [, bucket] of prep.byStageId.entries()) {
    for (const note of bucket.notes) {
      const probe = String(note.label || '').slice(0, 16).trim();
      if (!probe) continue;
      if (!mmText.includes(probe)) {
        problems.push(`전체 운영 마인드맵에 반영 안 된 논의 항목: "${probe}" (${note.discussionId})`);
      }
      if (!viewerText.includes(probe)) {
        problems.push(`통합 그림 뷰어(viewer.html)에 반영 안 된 논의 항목: "${probe}" (${note.discussionId})`);
      }
    }
  }

  if (problems.length > 0) {
    problems.push('해결: `npm run workflow-map` 실행 후 갱신된 지도 파일을 함께 커밋하세요.');
  }
  return {ok: problems.length === 0, problems};
}

/**
 * 순수 판정 함수: 수집된 저장소 스냅샷으로부터 각 단계 상태(ok/stale/broken)와
 * 끊긴 연결·멈춘 구간 요약 목록을 계산한다.
 */
export function evaluateWorkflowState(snapshot = {}) {
  const {
    now = new Date(),
    existingPaths = new Set(),
    loopHealth = {ok: true, problems: []},
    koreanTrendsAgeHours = null,
    missingTrendRefCount = 0,
    dataMapRows = [],
    dataYoutubeEntries = [],
    dataYoutubeMissingConsumers = [],
    blogStatus = {},
    blogUnusedData = [],
    communityState = {},
    governance = {ok: true, blocking: [], cleanup: {due: false}},
    referenceBundles = [],
    dormantScripts = [],
    discussions = [],
    researchStats = {},
  } = snapshot;

  const nowDate = now instanceof Date ? now : new Date(now);
  const stageStates = new Map();
  for (const stage of WORKFLOW_STAGES) {
    stageStates.set(stage.id, {status: 'ok', reasons: []});
  }

  const mark = (stageId, status, reason) => {
    const cur = stageStates.get(stageId);
    if (!cur) return;
    if (reason && !cur.reasons.includes(reason)) cur.reasons.push(reason);
    if (status === 'broken') cur.status = 'broken';
    else if (status === 'stale' && cur.status !== 'broken') cur.status = 'stale';
  };

  // 1) 단계별 선언 파일 존재 확인 (optional 제외)
  for (const stage of WORKFLOW_STAGES) {
    const required = [
      ...stage.skills,
      ...stage.dataInputs,
      ...stage.dataOutputs,
      ...stage.refsAndRules,
      ...stage.scripts,
    ].filter((item) => !item.optional);
    for (const item of required) {
      if (!existingPaths.has(item.path)) {
        mark(stage.id, 'broken', `필요 파일 없음: ${item.path}`);
      }
    }
  }

  // 2) data/youtube 소비 지도 대조
  const mappedKeys = new Set(dataMapRows.map((r) => r.key));
  const missingInMap = dataYoutubeEntries.filter((name) => !mappedKeys.has(name));
  const unusedGrade = dataMapRows
    .filter((r) => r.grade === '없음' || r.grade === '표시만')
    .map((r) => `${r.name}(${r.grade})`);
  if (missingInMap.length > 0) {
    mark('Y1', 'broken', `소비 지도 미등록 데이터 ${missingInMap.length}개: ${missingInMap.join(', ')}`);
  }
  if (dataYoutubeMissingConsumers.length > 0) {
    mark('Y1', 'broken', `소비 지도 연결 끊김 ${dataYoutubeMissingConsumers.length}건: ${dataYoutubeMissingConsumers.slice(0, 3).join(', ')}`);
  }

  // 3) loop-health 문제 매핑
  for (const prob of loopHealth.problems || []) {
    const id = String(prob.id || '');
    const text = String(prob.text || id);
    if (id === 'loop-step') mark('Y1', 'broken', text);
    else if (['loop-ran', 'sync-stale', 'audience-stale', 'competitors-stale', 'research-stale', 'research-thin', 'next-input-stale'].includes(id)) {
      mark('Y1', 'stale', text);
    } else if (['brief-sources', 'brief-input'].includes(id)) {
      mark('Y2', 'stale', text);
    } else if (['views7d-gap', 'pattern-gap'].includes(id)) {
      mark('Y6', 'stale', text);
    } else {
      mark('Y1', 'stale', text);
    }
  }

  // 국내 트렌드는 2026-12-03부터 매일 수집이 아니라 기획 진입 시 수동 1회 조사라, 오래됐다고 Y1(매일 자동 수집)을 경고하지 않는다.
  if (missingTrendRefCount > 0) {
    mark('Y3_REVIEW', 'stale', `트렌드 검토(trendRef) 누락 시트 ${missingTrendRefCount}편`);
  }

  // 4) 블로그 상태
  if (blogStatus.paused) {
    mark('B3', 'broken', `블로그 자동 발행 멈춤 (${blogStatus.pauseReason || '사유 확인'})`);
    mark('B4_REVIEW', 'broken', `멈춤 상태 — 대표님 승인 전 재개 금지`);
  }
  if (blogStatus.hasWarning) {
    mark('B4_REVIEW', 'broken', '주간 3대 경고 화면에서 경고 감지');
  } else if (blogStatus.signalCheckStale) {
    mark('B4_REVIEW', 'stale', `주간 경고 점검 ${SIGNAL_CHECK_DAYS}일 경과 또는 기록 없음`);
  }
  if (blogStatus.queueLow) {
    mark('B1', 'stale', `블로그 대기열 부족 (${blogStatus.queueCount ?? 0}개 / 최소 ${QUEUE_LOW}개)`);
  }
  if ((blogStatus.unmeasuredQueueCount || 0) > 0) {
    mark('B1', 'stale', `검색량 미확인 주제 ${blogStatus.unmeasuredQueueCount}개`);
  }

  // 5) 커뮤니티 상태
  if (communityState.missingFile) {
    mark('C1', 'broken', '커뮤니티 보관함(community-posts.json) 없음');
  } else {
    if ((communityState.unapprovedCount || 0) > 0) {
      mark('C1_REVIEW', 'stale', `일괄 승인 대기 게시물 ${communityState.unapprovedCount}건`);
    }
    if (communityState.staleNoActivity) {
      mark('C2', 'stale', `최근 ${COMMUNITY_STALE_DAYS}일 내 커뮤니티 게시·예약 없음`);
    }
  }

  // 6) 공통 거버넌스
  if (!governance.ok && (governance.blocking || []).length > 0) {
    mark('S_REVIEW', 'broken', `거버넌스 차단 ${governance.blocking.length}건: ${governance.blocking[0]}`);
  } else if (governance.cleanup?.due) {
    mark('S_REVIEW', 'stale', `14일 주기 위키 정리 도래 (${governance.cleanup.daysSince}일 경과)`);
  }

  // 6-1) 반영됨 논의 자동 전파 검사
  const appliedPropagation = collectAppliedDiscussionUpdates(discussions);
  for (const u of appliedPropagation.unpropagated) {
    mark('S_REVIEW', 'stale', `논의 전파 확인 필요(${u.title}): ${u.reason}`);
  }

  // 7) 참고자료 분류
  const connectedRefs = referenceBundles.filter((r) => r.status === 'connected');
  const pendingRefs = referenceBundles.filter((r) => r.status === 'pending-memo');
  const disconnectedRefs = referenceBundles.filter((r) => r.status === 'disconnected');

  const issues = [];
  for (const stage of WORKFLOW_STAGES) {
    const st = stageStates.get(stage.id);
    if (st.status !== 'ok') {
      issues.push({stageId: stage.id, code: stage.code, title: stage.title, status: st.status, reasons: st.reasons});
    }
  }

  const counts = {
    stagesTotal: WORKFLOW_STAGES.length,
    stagesOk: [...stageStates.values()].filter((s) => s.status === 'ok').length,
    stagesStale: [...stageStates.values()].filter((s) => s.status === 'stale').length,
    stagesBroken: [...stageStates.values()].filter((s) => s.status === 'broken').length,
    refsTotal: referenceBundles.length,
    refsConnected: connectedRefs.length,
    refsPending: pendingRefs.length,
    refsDisconnected: disconnectedRefs.length,
    dormantScripts: dormantScripts.length,
    blogUnusedData: blogUnusedData.length,
  };

  return {
    generatedAt: toKstStamp(nowDate),
    stageStates,
    issues,
    counts,
    connectedRefs,
    pendingRefs,
    disconnectedRefs,
    dataMapAudit: {missingInMap, unusedGrade, missingConsumers: dataYoutubeMissingConsumers},
    blogUnusedData,
    dormantScripts,
    discussions: Array.isArray(discussions) ? discussions : [],
    appliedPropagation,
    researchStats,
  };
}

/** 실제 디스크를 스캔해 워크플로우 상태 스냅샷을 수집·판정한다. */
export async function scanWorkflowState(projectDir, {now = new Date()} = {}) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const existingPaths = new Set();
  for (const stage of WORKFLOW_STAGES) {
    for (const item of [...stage.skills, ...stage.dataInputs, ...stage.dataOutputs, ...stage.refsAndRules, ...stage.scripts]) {
      if (existsSync(join(projectDir, item.path))) existingPaths.add(item.path);
    }
  }

  const loopHealth = loadLoopHealth(projectDir, nowDate);
  const koreanTrends = readJsonSafe(join(projectDir, 'data', 'youtube', 'korean-trends.json'), null);
  const koreanTrendsAgeHours = koreanTrends?.collectedAt
    ? (nowDate.getTime() - Date.parse(koreanTrends.collectedAt)) / HOUR_MS
    : null;

  const sheetsDir = join(projectDir, 'data', 'youtube', 'transform-sheets');
  let missingTrendRefCount = 0;
  if (existsSync(sheetsDir)) {
    const cutoffMs = Date.parse('2026-11-23T15:00:00Z');
    for (const f of readdirSync(sheetsDir).filter((n) => n.endsWith('.json'))) {
      const sheet = readJsonSafe(join(sheetsDir, f), null);
      const createdMs = Date.parse(sheet?.createdAt || '');
      if (Number.isFinite(createdMs) && createdMs >= cutoffMs && !sheet?.trendRef) {
        missingTrendRefCount += 1;
      }
    }
  }

  const mapMd = readTextSafe(join(projectDir, 'knowledge', 'data-consumption-map.md'));
  const dataMapRows = parseConsumptionMapRows(mapMd);
  const dataYtDir = join(projectDir, 'data', 'youtube');
  const dataYoutubeEntries = existsSync(dataYtDir) ? readdirSync(dataYtDir) : [];
  const dataYoutubeMissingConsumers = [];
  for (const row of dataMapRows) {
    if (row.grade === '없음') continue;
    if (!row.consumers.length) {
      dataYoutubeMissingConsumers.push(`${row.name}(쓰는 곳 비어 있음)`);
      continue;
    }
    const ok = row.consumers.some((p) => {
      const full = join(projectDir, p);
      return existsSync(full) && readTextSafe(full).includes(row.key);
    });
    if (!ok) dataYoutubeMissingConsumers.push(`${row.name}(소비처 미참조)`);
  }

  // 블로그 상태
  const blogDir = join(projectDir, 'data', 'blog');
  const pause = readJsonSafe(join(blogDir, 'tech-paused.json'), {paused: false});
  const queue = readJsonSafe(join(blogDir, 'tech-queue.json'), []);
  const signalChecks = readJsonSafe(join(blogDir, 'signal-checks.json'), []);
  const latestSignal = Array.isArray(signalChecks) && signalChecks.length
    ? [...signalChecks].sort((a, b) => String(a?.date || '').localeCompare(String(b?.date || ''))).at(-1)
    : null;
  const hasWarning = Boolean(latestSignal && ['searchConsole', 'adsense', 'coupang'].some((k) => latestSignal[k] === 'warning'));
  const signalDays = latestSignal?.date ? Math.floor((nowDate.getTime() - Date.parse(`${latestSignal.date}T00:00:00+09:00`)) / DAY_MS) : Infinity;
  const queueList = Array.isArray(queue) ? queue : [];
  const blogStatus = {
    paused: Boolean(pause?.paused),
    pauseReason: pause?.reason || '',
    hasWarning,
    signalCheckStale: !latestSignal || signalDays >= SIGNAL_CHECK_DAYS,
    queueLow: queueList.length < QUEUE_LOW,
    queueCount: queueList.length,
    unmeasuredQueueCount: queueList.filter((q) => !q?.searchVolume).length,
  };

  const blogScriptCorpus = walkFiles(join(projectDir, 'scripts'), {ext: '.mjs', excludeDirs: new Set(['tests'])})
    .filter((p) => basename(p) !== 'workflow-map.mjs')
    .map((p) => readTextSafe(p))
    .join('\n');
  const blogUnusedData = existsSync(blogDir)
    ? readdirSync(blogDir).filter((name) => !blogScriptCorpus.includes(name))
    : [];

  // 커뮤니티 상태
  const commPath = join(projectDir, 'data', 'youtube', 'community-posts.json');
  const commData = readJsonSafe(commPath, null);
  const commPosts = Array.isArray(commData?.posts) ? commData.posts : (Array.isArray(commData) ? commData : []);
  const unapprovedCount = commPosts.filter((p) => p && p.approved !== true && p.status !== 'posted' && p.status !== 'archived').length;
  const recentPostedOrScheduled = commPosts.some((p) => {
    const ts = Date.parse(p?.postedAt || p?.scheduledAt || p?.publishedAt || '');
    return Number.isFinite(ts) && (nowDate.getTime() - ts) <= COMMUNITY_STALE_DAYS * DAY_MS;
  });
  const communityState = {
    missingFile: !existsSync(commPath),
    unapprovedCount,
    staleNoActivity: commPosts.length > 0 && !recentPostedOrScheduled && unapprovedCount === 0,
  };

  const governance = await auditGovernance(projectDir, {now: nowDate});
  const referenceBundles = scanReferenceBundles(projectDir);
  const {dormantFiles} = scanCodebaseHygiene(projectDir, nowDate);
  const discussionsRaw = readJsonSafe(join(projectDir, 'knowledge', 'workflow-map', 'discussions.json'), []);
  const discussions = Array.isArray(discussionsRaw) ? discussionsRaw : [];

  const pcRaw = readJsonSafe(join(dataYtDir, 'packaging-cases.json'), null);
  const engRaw = readJsonSafe(join(blogDir, 'english-posts.json'), []);
  const p2Ledger = readJsonSafe(join(dataYtDir, 'competitor-hub-v2', 'ledger.json'), null);
  const p2Analyzed = Object.values(p2Ledger?.entries || {}).filter((e) => e?.status === 'analyzed').length;
  const researchStats = {
    packagingCases: Array.isArray(pcRaw) ? pcRaw.length : (Array.isArray(pcRaw?.cases) ? pcRaw.cases.length : 0),
    englishPosts: Array.isArray(engRaw) ? engRaw.length : 0,
    outlierReports: p2Analyzed,
    pillar2Analyzed: p2Analyzed,
  };

  const fileInfo = {};
  for (const stage of WORKFLOW_STAGES) {
    for (const item of [...stage.dataInputs, ...stage.dataOutputs]) {
      if (fileInfo[item.path]) continue;
      try {
        const st = statSync(join(projectDir, item.path));
        fileInfo[item.path] = {exists: true, mtimeMs: st.mtimeMs};
      } catch {
        fileInfo[item.path] = {exists: false};
      }
    }
  }

  const evaluated = evaluateWorkflowState({
    now: nowDate,
    existingPaths,
    loopHealth,
    koreanTrendsAgeHours,
    missingTrendRefCount,
    dataMapRows,
    dataYoutubeEntries,
    dataYoutubeMissingConsumers,
    blogStatus,
    blogUnusedData,
    communityState,
    governance,
    referenceBundles,
    dormantScripts: dormantFiles,
    discussions,
    researchStats,
  });
  evaluated.fileInfo = fileInfo;
  evaluated.nowIso = nowDate.toISOString();
  return evaluated;
}

function mermaidClassDefs() {
  return [
    '  classDef stepOk fill:#eef6ff,stroke:#2b6cb0,color:#1a202c,stroke-width:1.5px',
    '  classDef gateOk fill:#fefcbf,stroke:#b7791f,color:#1a202c,stroke-width:2px',
    '  classDef reviewOk fill:#f0fff4,stroke:#2f855a,color:#1a202c,stroke-width:1.5px',
    '  classDef stale fill:#fffaf0,stroke:#dd6b20,color:#7b341e,stroke-width:2.5px',
    '  classDef broken fill:#fff5f5,stroke:#c53030,color:#742a2a,stroke-width:3px',
  ].join('\n');
}

function nodeClass(stage, state) {
  const st = state.stageStates.get(stage.id)?.status || 'ok';
  if (st === 'broken') return 'broken';
  if (st === 'stale') return 'stale';
  if (stage.kind === 'gate') return 'gateOk';
  if (stage.kind === 'review') return 'reviewOk';
  return 'stepOk';
}

function statusTag(status) {
  if (status === 'broken') return '🔴 끊김/멈춤';
  if (status === 'stale') return '🟠 점검 필요';
  return '🟢 정상';
}

function stageNodeLine(stage, state, detail = '') {
  const st = state.stageStates.get(stage.id)?.status || 'ok';
  const badge = st === 'broken' ? '🔴 ' : st === 'stale' ? '🟠 ' : '';
  const extra = detail ? `<br/>${safeLabel(detail)}` : '';
  const text = `${badge}${stage.code} ${stage.title}${extra}`;
  return `  ${stage.id}["${safeLabel(text)}"]`;
}

function renderFlowEdges(state, scope, existingPairs = new Set()) {
  const edges = state.appliedPropagation?.flowEdges || [];
  const out = [];
  for (const e of edges) {
    if (!e.scopes?.includes(scope)) continue;
    const key = `${e.from}->${e.to}`;
    if (existingPairs.has(key)) continue;
    existingPairs.add(key);
    const lbl = safeLabel(e.label);
    if (e.style === 'dotted') {
      out.push(lbl ? `  ${e.from} -. "${lbl}" .-> ${e.to}` : `  ${e.from} -.-> ${e.to}`);
    } else {
      out.push(lbl ? `  ${e.from} -- "${lbl}" --> ${e.to}` : `  ${e.from} --> ${e.to}`);
    }
  }
  return out;
}

export function renderMermaidOverview(state) {
  const header = `<!-- 자동 생성 문서: npm run workflow-map (손으로 수정하지 않음) -->\n# 00. 채널 전체 운영 큰 그림 (순서도)\n\n> 갱신: ${state.generatedAt} · 정상 ${state.counts.stagesOk} · 점검 필요 ${state.counts.stagesStale} · 끊김/멈춤 ${state.counts.stagesBroken}\n\n`;
  const lines = ['```mermaid', 'flowchart TB'];

  lines.push('  subgraph YT["유튜브 흐름 (Y1~Y6 + 3대 승인 관문)"]');
  lines.push('    direction TB');
  for (const s of WORKFLOW_STAGES.filter((x) => x.domain === 'youtube')) lines.push(stageNodeLine(s, state));
  lines.push('    Y1 --> Y2 --> Y3 --> Y3_REVIEW --> Y4 --> Y4_REVIEW --> Y5_REVIEW --> Y5 --> Y6');
  lines.push('    Y6 -. "다음 편 기획 반영" .-> Y2');
  lines.push('  end');

  lines.push('  subgraph BL["가전 블로그 흐름 (B1~B4 + 2중 검수)"]');
  lines.push('    direction TB');
  for (const s of WORKFLOW_STAGES.filter((x) => x.domain === 'blog')) lines.push(stageNodeLine(s, state));
  lines.push('    B1 --> B2 --> B2_REVIEW --> B3 --> B4');
  lines.push('    B4 -. "색인·실적 반영" .-> B1');
  lines.push('    B4 --> B4_REVIEW');
  lines.push('  end');

  lines.push('  subgraph EBL["영어 블로그 흐름 (E1~E3 + 2중 검수)"]');
  lines.push('    direction TB');
  for (const s of WORKFLOW_STAGES.filter((x) => x.domain === 'english_blog')) lines.push(stageNodeLine(s, state));
  lines.push('    E1 --> E2 --> E2_REVIEW --> E3');
  lines.push('  end');

  lines.push('  subgraph CM["커뮤니티 흐름 (C1~C2)"]');
  lines.push('    direction TB');
  for (const s of WORKFLOW_STAGES.filter((x) => x.domain === 'community')) lines.push(stageNodeLine(s, state));
  lines.push('    C1 --> C1_REVIEW --> C2');
  lines.push('  end');

  lines.push('  subgraph SYS["공통 안전 바닥선"]');
  lines.push('    direction TB');
  for (const s of WORKFLOW_STAGES.filter((x) => x.domain === 'system')) lines.push(stageNodeLine(s, state));
  lines.push('  end');

  const existingPairs = new Set(['Y5->E1', 'E3->C1', 'B4_REVIEW->Y5', 'S_REVIEW->Y3_REVIEW', 'S_REVIEW->B2_REVIEW', 'S_REVIEW->E2_REVIEW', 'Y6->Y2', 'B4->B1', 'B4->B4_REVIEW']);
  lines.push('  Y5 -. "영상 복습 글 소재" .-> E1');
  lines.push('  E3 -. "복습 링크·퀴즈 공유" .-> C1');
  lines.push('  B4_REVIEW -. "동일 애드센스 보호" .-> Y5');
  lines.push('  S_REVIEW -. "저장·규칙·위키 보호" .-> Y3_REVIEW');
  lines.push('  S_REVIEW -. "저장·규칙 보호" .-> B2_REVIEW');
  lines.push('  S_REVIEW -. "저장·규칙 보호" .-> E2_REVIEW');
  lines.push(...renderFlowEdges(state, 'overview', existingPairs));

  lines.push(mermaidClassDefs());
  for (const s of WORKFLOW_STAGES) {
    lines.push(`  class ${s.id} ${nodeClass(s, state)}`);
  }
  lines.push('```');
  return `${header}${lines.join('\n')}\n`;
}

export function renderMermaidYoutube(state) {
  const ytStages = WORKFLOW_STAGES.filter((s) => s.domain === 'youtube');
  const lines = [
    `<!-- 자동 생성 문서: npm run workflow-map (손으로 수정하지 않음) -->`,
    `# 01. 유튜브 상세 흐름 (데이터 · 스킬 · 검수)`,
    ``,
    `> 갱신: ${state.generatedAt} · [큰 그림으로 돌아가기](README.md)`,
    ``,
    '```mermaid',
    'flowchart TD',
  ];
  for (const s of ytStages) {
    const skillText = s.skills.length ? `스킬: ${s.skills.map((k) => k.label).join(', ')}` : '';
    const dataText = s.dataInputs.length ? `입력 ${s.dataInputs.length}개` : '';
    const meta = [skillText, dataText].filter(Boolean).join(' · ');
    lines.push(stageNodeLine(s, state, meta));
  }
  const existingPairs = new Set(['Y6->Y2', 'Y1->Y2', 'Y1->Y3']);
  lines.push('  Y1 --> Y2 --> Y3 --> Y3_REVIEW --> Y4 --> Y4_REVIEW --> Y5_REVIEW --> Y5 --> Y6');
  lines.push('  Y6 -. "기준선·7일 결과 되먹임" .-> Y2');
  lines.push('  Y1 -. "다음 기획 입력 1장 · 기둥 1 키워드" .-> Y2');
  lines.push('  Y1 -. "사례집·경쟁 허브 분석본" .-> Y3');
  lines.push(...renderFlowEdges(state, 'youtube', existingPairs));
  lines.push(mermaidClassDefs());
  for (const s of ytStages) lines.push(`  class ${s.id} ${nodeClass(s, state)}`);
  lines.push('```');
  return `${lines.join('\n')}\n`;
}

export function renderMermaidBlogCommunity(state) {
  const stages = WORKFLOW_STAGES.filter((s) => s.domain === 'blog' || s.domain === 'english_blog' || s.domain === 'community');
  const lines = [
    `<!-- 자동 생성 문서: npm run workflow-map (손으로 수정하지 않음) -->`,
    `# 02. 블로그(가전·영어) · 커뮤니티 상세 흐름`,
    ``,
    `> 갱신: ${state.generatedAt} · [큰 그림으로 돌아가기](README.md)`,
    ``,
    '```mermaid',
    'flowchart LR',
    '  subgraph BLOG["가전 블로그 (tech.d40m.com)"]',
  ];
  for (const s of stages.filter((x) => x.domain === 'blog')) {
    const scriptText = s.scripts.length ? `도구 ${s.scripts.length}개` : '';
    lines.push(stageNodeLine(s, state, scriptText));
  }
  lines.push('    B1 --> B2 --> B2_REVIEW --> B3 --> B4');
  lines.push('    B4 -. "색인·쿠팡 실적 반영" .-> B1');
  lines.push('    B4 --> B4_REVIEW');
  lines.push('    B4_REVIEW -. "경고 시 자동 멈춤" .-> B3');
  lines.push('  end');

  lines.push('  subgraph EBLOG["영어 블로그 (english.d40m.com)"]');
  for (const s of stages.filter((x) => x.domain === 'english_blog')) {
    const scriptText = s.scripts.length ? `도구 ${s.scripts.length}개` : '';
    lines.push(stageNodeLine(s, state, scriptText));
  }
  lines.push('    E1 --> E2 --> E2_REVIEW --> E3');
  lines.push('    E3 -. "영어 서치 콘솔 실측" .-> E1');
  lines.push('  end');

  lines.push('  subgraph COMM["유튜브 커뮤니티 (주 2~3회 독립 운영)"]');
  for (const s of stages.filter((x) => x.domain === 'community')) lines.push(stageNodeLine(s, state));
  lines.push('    C1 --> C1_REVIEW --> C2');
  lines.push('  end');

  const existingPairs = new Set(['E3->C1', 'E3->E1']);
  lines.push('  Y2_REF["유튜브 영상 목록·시청자 고민"] -. "복습 글·퀴즈 소재" .-> E1');
  lines.push('  Y2_REF -. "퀴즈 소재 참고" .-> C1');
  lines.push('  E3 -. "복습 링크 공유" .-> C1');
  lines.push(...renderFlowEdges(state, 'blog', existingPairs).filter((l) => !l.includes('Y2 ') && !l.includes(' Y2')));
  lines.push(mermaidClassDefs());
  lines.push('  class Y2_REF stepOk');
  for (const s of stages) lines.push(`  class ${s.id} ${nodeClass(s, state)}`);
  lines.push('```');
  return `${lines.join('\n')}\n`;
}

export function renderMermaidResearchSynergy(state) {
  const rs = state.researchStats || {};
  const caseLabel = rs.packagingCases != null ? `${rs.packagingCases}건` : '수집 중';
  const repLabel = rs.outlierReports != null ? `${rs.outlierReports}편` : '수집 중';
  const engLabel = rs.englishPosts != null ? `${rs.englishPosts}편` : '발행 중';
  const lines = [
    `<!-- 자동 생성 문서: npm run workflow-map (손으로 수정하지 않음) -->`,
    `# 04. 키워드 · 경쟁 · 제목·썸네일 시너지 흐름`,
    ``,
    `> 갱신: ${state.generatedAt} · 4개 채널의 조사→결합 통로와 현재 빈 구멍·대기(주황색) · [큰 그림으로 돌아가기](README.md)`,
    ``,
    '```mermaid',
    'flowchart LR',
    '  subgraph YT_R["1. 유튜브 (피드 클릭 1순위)"]',
    '    YT_KW["기둥 1 · 키워드·롱테일 입구 (네이버 연관어 + 3사 자동완성)"]',
    `    YT_COMP["기둥 2 · 1시 3배↑ 자동 + 브리핑 조사탭 보충 (교육 ${repLabel})"]`,
    `    YT_CASE["사례집: 한국 15+해외 5 (${caseLabel})"]`,
    '    YT_IN["Y2/Y3 기획 출발 요약(핵심 6덩어리 + 7영역 알짜 연결)"]',
    '    YT_GAP["대기: 검색어 3곳 분담 · 반복 키워드 집계 (12/14 후)"]',
    '    YT_KW --> YT_IN',
    '    YT_CASE --> YT_IN',
    '    YT_COMP -- "구체 단어·반론·어휘·비유" --> YT_IN',
    '    YT_COMP -. "12/14 실측 후 반영" .-> YT_GAP',
    '  end',
    '  subgraph BT_R["2. 가전 블로그 (검색 문제 해결)"]',
    '    BT_GSC["구글 서치 콘솔 실측 + 네이버 월 검색량"]',
    '    BT_Q["대기열 선정 + 글쓰기 전 0.1초 방화벽(가동 중)"]',
    '    BT_POST["제목·첫 문단 키워드 + 쿠팡 링크 시너지"]',
    '    BT_BM["즉시 연결: 상위 22편 실측 요약 + 금융 잡음 차단"]',
    '    BT_GSC --> BT_Q --> BT_POST',
    '    BT_Q --> BT_BM',
    '  end',
    '  subgraph BE_R["3. 영어 블로그 (영상 복습 + 검색)"]',
    '    BE_SRC["유튜브 영상 목록 + 구글·네이버 검색량"]',
    `    BE_POST["복습 글·미니 과외방 (${engLabel}) + 방화벽(예정)"]`,
    '    BE_SRC --> BE_POST',
    '  end',
    '  subgraph CM_R["4. 커뮤니티 (3초 참여 놀이터)"]',
    '    CM_IN["시청자 고민(경쟁 허브) + 새 영상 퀴즈"]',
    '    CM_FB["조건부 되먹임: 0건 숨김 · 반응 시 기획서 자동 반영"]',
    '    CM_IN --> CM_FB',
    '  end',
    '  BE_POST -. "검색 터진 주제 역제안(예정)" .-> YT_IN',
    mermaidClassDefs(),
    '  class YT_KW,YT_COMP,YT_CASE,YT_IN,BT_GSC,BT_Q,BT_POST,BT_BM,BE_SRC,BE_POST,CM_IN,CM_FB stepOk',
    '  class YT_GAP stale',
    '```',
  ];
  return `${lines.join('\n')}\n`;
}

export function renderResearchSynergyMindmap(state) {
  const rs = state.researchStats || {};
  const caseLabel = rs.packagingCases != null ? `${rs.packagingCases}건` : '보유분';
  const repLabel = rs.outlierReports != null ? `${rs.outlierReports}편` : '보유분';
  const p2Label = rs.pillar2Analyzed != null ? `${rs.pillar2Analyzed}편` : '보유분';
  const engLabel = rs.englishPosts != null ? `${rs.englishPosts}편` : '보유분';
  const lines = [
    `# 키워드 · 경쟁 · 제목·썸네일 시너지 (${state.generatedAt})`,
    `## 1. 유튜브 (피드 클릭 1순위 · 문구 규칙은 12/14 실측까지 동결)`,
    `- 🟢 기둥 1 · 키워드·롱테일 입구: 네이버 연관어·월 검색량 + 구글·유튜브·네이버(로그아웃 크롬) 자동완성 통합 (\`data/keywords/pillar1-keywords.json\`)`,
    `- 🟢 기둥 2 · 경쟁 통합 허브 v2 (${p2Label}): 1시 공식 API(배수 3배↑+저배수 대조 자동) + 아침 브리핑 '조사탭 데이터 보충' 크롬 제미나이 링크 투입 투트랙 (\`data/youtube/competitor-hub-v2/ledger.json\`)`,
    `- 🟢 핵심 알짜 이관 완료: 옛 45편 중 3배↑ 핵심 영상·시청자 고민 105건 통합 보존 (\`data/youtube/competitor-hub-v2/audience-needs.json\`)`,
    `- 🟢 이웃 분야 사례집 ${caseLabel}: 한국 15+해외 5 (\`data/youtube/packaging-cases.json\`)`,
    `- 🟢 기획 전 기출 중복 경고(기획 출발 요약 5번, 최근 편과 겹치는 낱말 자동 표시) · 소재 후보 4가지 통과 검증 가동`,
    `- 🟡 연결 예정: 7일 성과→수확/휴식 자동 전환 · 주제 검색 소량 검증`,
    `- 🟠 동결 대기(12/14 후): 검색어 3곳 분담(설명🟢·제목🟡·썸네일🔴) · 반복 키워드 집계`,
    `## 2. 가전 블로그 (검색 문제 해결 · tech.d40m.com)`,
    `- 🟢 구글 실측 색인·노출·검색어 (\`data/blog/search-console.json\`)`,
    `- 🟢 네이버 월 검색량 조회 후 대기열 우선순위 결정 (\`data/blog/tech-queue.json\`)`,
    `- 🟢 글쓰기 전 0.1초 방화벽(본문 복붙·출처 누락·기발행 중복 차단) 실호출 가동 중`,
    `- 🟢 즉시 연결(12/03): 상위 22편 실측 요약 글쓰기 연결 (\`data/blog/benchmarks/2026-11-28-summary.md\`) · 옛 검색어 금융 잡음 차단`,
    `## 3. 영어 블로그 (영상 복습 + 검색 유입 · english.d40m.com)`,
    `- 🟢 유튜브 공개·예약 영상 → 복습 글·미니 과외방 ${engLabel} (\`data/blog/english-posts.json\`)`,
    `- 🟢 구글 서치 콘솔 실측 매일 루프 자동 수집 연결 완료 (\`data/blog/english-search-console.json\`)`,
    `- 🟡 연결 예정: 글쓰기 전 0.1초 방화벽 호출 + 검색 터진 주제 유튜브 역제안`,
    `## 4. 유튜브 커뮤니티 (3초 참여 놀이터)`,
    `- 🟢 시청자 고민 소재 (\`data/youtube/competitor-hub-v2/audience-needs.json\`) + 독립 보관함 (\`data/youtube/community-posts.json\`)`,
    `- 🟢 투표·댓글 반응 조건부 되먹임 연결 완료(0건 숨김 · 반응 시 기획 출발 노트 자동 표시)`,
  ];
  return `${lines.join('\n')}\n`;
}

export function renderMermaidRulesRefs(state) {
  const lines = [
    `<!-- 자동 생성 문서: npm run workflow-map (손으로 수정하지 않음) -->`,
    `# 03. 규칙 · 스킬 · 외부 참고자료 연결 지도`,
    ``,
    `> 갱신: ${state.generatedAt} · 참고자료 총 ${state.counts.refsTotal}개 (연결 ${state.counts.refsConnected} · 메모함 대기 ${state.counts.refsPending} · 미연결 ${state.counts.refsDisconnected}) · [큰 그림으로 돌아가기](README.md)`,
    ``,
    '```mermaid',
    'flowchart LR',
    '  subgraph RULES["공통 규칙 · 스킬"]',
    '    SK_PLAN["episode-planning"]',
    '    SK_BLIND["blind-review (백지 눈)"]',
    '    R_AGENTS["AGENTS.md (공통 안전선)"]',
    '    SK_SLOP["slop-rewrite (71규칙)"]',
    '    SK_PUB["publish-wrapup"]',
    '    SK_SETTLE["performance-settlement"]',
    '    SK_WIKI["wiki-maintenance"]',
    '  end',
    '  subgraph TARGETS["적용 단계"]',
    '    T_Y2["Y2 기획·Y3 시트·대본"]',
    '    T_Y3R["Y3-검수 (관문 1)"]',
    '    T_Y5["Y5 업로드 마무리"]',
    '    T_Y6["Y6 성과 정산"]',
    '    T_B2R["B2-검수 (블로그)"]',
    '    T_SR["S-검수 (위키 점검)"]',
    '  end',
    '  SK_PLAN --> T_Y2',
    '  SK_BLIND --> T_Y3R',
    '  R_AGENTS --> T_Y3R',
    '  R_AGENTS --> T_B2R',
    '  R_AGENTS --> T_SR',
    '  SK_SLOP --> T_Y3R',
    '  SK_SLOP --> T_B2R',
    '  SK_PUB --> T_Y5',
    '  SK_SETTLE --> T_Y6',
    '  SK_WIKI --> T_SR',
    '  subgraph REFS["외부 참고자료 (public/reference)"]',
  ];

  const allRefs = [...state.connectedRefs, ...state.pendingRefs, ...state.disconnectedRefs];
  if (allRefs.length === 0) {
    lines.push('    REF_NONE["참고자료 폴더 없음 (로컬 미보유)"]');
  } else {
    allRefs.forEach((ref, idx) => {
      const id = `REF_${idx}`;
      const tag = ref.status === 'connected' ? '🟢' : ref.status === 'pending-memo' ? '🟠 대기' : '🔴 미연결';
      lines.push(`    ${id}["${safeLabel(`${tag} ${ref.id}`)}"]`);
      if (ref.status === 'connected') {
        const target = ref.usedIn.some((p) => p.includes('blog')) ? 'T_B2R' : 'T_Y2';
        lines.push(`    ${id} --> ${target}`);
      }
    });
  }
  lines.push('  end');
  lines.push(mermaidClassDefs());
  lines.push('  class R_AGENTS,SK_PLAN,SK_SLOP,SK_BLIND,SK_PUB,SK_SETTLE,SK_WIKI,T_Y2,T_Y3R,T_Y5,T_Y6,T_B2R,T_SR stepOk');
  allRefs.forEach((ref, idx) => {
    const cls = ref.status === 'connected' ? 'reviewOk' : ref.status === 'pending-memo' ? 'stale' : 'broken';
    lines.push(`  class REF_${idx} ${cls}`);
  });
  lines.push('```');
  return `${lines.join('\n')}\n`;
}

export function renderMindmap(state) {
  const domainTitles = [
    ['youtube', '유튜브 흐름 (Y1~Y6 + 3대 검수)'],
    ['blog', '가전 블로그 흐름 (B1~B4 + 2중 검수)'],
    ['english_blog', '영어 블로그 흐름 (E1~E3 + 2중 검수)'],
    ['community', '커뮤니티 흐름 (C1~C2 + 검수)'],
    ['system', '공통 시스템 안전선 (S-검수)'],
  ];

  const lines = [
    '---',
    'markmap:',
    '  colorFreezeLevel: 2',
    '  initialExpandLevel: 3',
    '---',
    '',
    '<!-- 자동 생성 문서: npm run workflow-map (손으로 수정하지 않음) -->',
    `# 전체 운영 연결 지도 (${state.generatedAt})`,
    '',
  ];

  for (const [domain, label] of domainTitles) {
    lines.push(`## ${label}`);
    for (const s of WORKFLOW_STAGES.filter((x) => x.domain === domain)) {
      const st = state.stageStates.get(s.id) || {status: 'ok', reasons: []};
      const applied = state.appliedPropagation?.byStageId?.get(s.id);
      const mergedChecks = [...(s.checks || [])];
      for (const ec of applied?.extraChecks || []) {
        if (!mergedChecks.includes(ec)) mergedChecks.push(ec);
      }
      lines.push(`### ${statusTag(st.status)} · ${s.code} ${s.title}`);
      lines.push(`- 언제 켜짐: ${s.when}`);
      lines.push(`- 승인·자동: ${s.approval}`);
      if (mergedChecks.length) {
        lines.push(`- 검수 세부 항목 (${mergedChecks.length})`);
        for (const c of mergedChecks) lines.push(`  - ${String(c).slice(0, 175)}`);
      }
      if (applied?.notes?.length) {
        lines.push(`- 반영된 논의 결정 (${applied.notes.length})`);
        for (const n of applied.notes) {
          const prefix = formatStateBadge(n.state);
          const detail = n.note ? ` — ${n.note}` : '';
          const row = `  - [${prefix}] ${n.label}${detail}`;
          lines.push(row.length > 180 ? `${row.slice(0, 177)}...` : row);
        }
      }
      if (s.skills.length) {
        lines.push(`- 붙는 스킬 (${s.skills.length})`);
        for (const k of s.skills) lines.push(`  - ${k.label} (\`${k.path}\`)`);
      } else {
        lines.push('- 붙는 스킬: 없음 (코드/규칙 직접 실행)');
      }
      if (s.scripts.length) {
        lines.push(`- 돌아가는 도구 (${s.scripts.length})`);
        for (const sc of s.scripts) lines.push(`  - ${sc.label} (\`${sc.path}\`)`);
      } else {
        lines.push('- 돌아가는 도구: 없음');
      }
      if (s.dataInputs.length || s.dataOutputs.length) {
        lines.push(`- 끌어오는 데이터 (입력 ${s.dataInputs.length} · 출력 ${s.dataOutputs.length})`);
        for (const d of s.dataInputs) lines.push(`  - 입력: ${d.label} (\`${d.path}\`)`);
        for (const d of s.dataOutputs) lines.push(`  - 출력: ${d.label} (\`${d.path}\`)`);
      } else {
        lines.push('- 끌어오는 데이터: 없음');
      }
      if (s.refsAndRules.length) {
        lines.push(`- 참고자료·규칙 (${s.refsAndRules.length})`);
        for (const r of s.refsAndRules) lines.push(`  - ${r.label} (\`${r.path}\`)`);
      } else {
        lines.push('- 참고자료·규칙: 없음');
      }
      if (st.reasons.length) {
        lines.push(`- 현재 상태 (${st.reasons.length}건)`);
        for (const reason of st.reasons) lines.push(`  - ${reason}`);
      } else {
        lines.push('- 현재 상태: 정상 연결·가동 중');
      }
      lines.push('');
    }
  }

  lines.push('## 🔴 미연결·주의 구역');
  lines.push(`- 멈춤·점검 필요 단계 (${state.issues.length}건)`);
  if (state.issues.length === 0) {
    lines.push('  - 없음');
  } else {
    for (const iss of state.issues) {
      lines.push(`  - ${statusTag(iss.status)} ${iss.code} ${iss.title}: ${iss.reasons.join(' / ')}`);
    }
  }
  lines.push(`- 외부 참고자료 미연결 (${state.disconnectedRefs.length}건) / 메모함 대기 (${state.pendingRefs.length}건)`);
  for (const r of state.disconnectedRefs) lines.push(`  - 🔴 미연결: \`${r.relPath}\``);
  for (const r of state.pendingRefs) lines.push(`  - 🟠 12/15 이후 반영 대기(메모함): \`${r.relPath}\``);
  if (state.disconnectedRefs.length === 0 && state.pendingRefs.length === 0) lines.push('  - 없음');

  lines.push(`- 데이터 소비 지도 빈틈`);
  lines.push(`  - 미등록: ${state.dataMapAudit.missingInMap.length ? state.dataMapAudit.missingInMap.join(', ') : '없음'}`);
  if (state.dataMapAudit.unusedGrade.length) {
    lines.push(`  - 표시만/없음 등급 (${state.dataMapAudit.unusedGrade.length}건)`);
    for (const u of state.dataMapAudit.unusedGrade) lines.push(`    - ${u}`);
  } else {
    lines.push('  - 표시만/없음 등급: 없음');
  }
  lines.push(`  - 블로그 미참조 데이터: ${state.blogUnusedData.length ? state.blogUnusedData.join(', ') : '없음'}`);
  lines.push(`- 장기 미참조 스크립트 (${state.dormantScripts.length}건)`);
  for (const d of state.dormantScripts) {
    lines.push(`  - \`${d.file}\` (${d.reason})`);
  }

  const activeDisc = (state.discussions || []).filter((d) => d && d.status !== 'applied');
  if (activeDisc.length) {
    lines.push('', `## 💬 진행 중인 논의 과정 (${activeDisc.length}건)`);
    for (const d of activeDisc) {
      lines.push(`- **${String(d.title || '').slice(0, 80)}** (${d.date || ''}) — \`knowledge/workflow-map/discussions.json\``);
    }
  }

  return `${lines.join('\n')}\n`;
}

export function renderAiSummary(state) {
  const lines = [
    `<!-- 자동 생성 문서: npm run workflow-map (AI 구조 점검·고도화 전용 얇은 요약, 평소 제작 시 미열람) -->`,
    `# AI 워크플로우 연결 요약 (${state.generatedAt})`,
    ``,
    `- 단계 요약: 전체 ${state.counts.stagesTotal} / 정상 ${state.counts.stagesOk} / 점검 필요 ${state.counts.stagesStale} / 끊김·멈춤 ${state.counts.stagesBroken}`,
    `- 반영된 논의 자동 전파: ${state.appliedPropagation?.appliedCount ?? 0}건 (연결 단계 ${state.appliedPropagation?.byStageId?.size ?? 0}곳)`,
    `- 참고자료 요약: 전체 ${state.counts.refsTotal} / 연결 ${state.counts.refsConnected} / 메모함 대기 ${state.counts.refsPending} / 미연결 ${state.counts.refsDisconnected}`,
    `- 미참조 스크립트: ${state.counts.dormantScripts}건 / 블로그 미참조 데이터: ${state.counts.blogUnusedData}건`,
    ``,
    `## 즉시 확인할 끊김·주의 항목`,
  ];
  if (state.issues.length === 0) {
    lines.push('- 없음');
  } else {
    for (const iss of state.issues) {
      lines.push(`- [${iss.status}] ${iss.code} (${iss.title}): ${iss.reasons.join(' | ')}`);
    }
  }
  if (state.disconnectedRefs.length) {
    lines.push(`- [disconnected-ref] ${state.disconnectedRefs.map((r) => r.relPath).join(', ')}`);
  }
  if (state.dataMapAudit.unusedGrade.length) {
    lines.push(`- [data-map-unused] ${state.dataMapAudit.unusedGrade.join(', ')}`);
  }
  lines.push('', '## 주소 → 핵심 경로 매핑');
  for (const s of WORKFLOW_STAGES) {
    const st = state.stageStates.get(s.id)?.status || 'ok';
    const keyFiles = [...s.scripts, ...s.skills, ...s.refsAndRules].slice(0, 3).map((x) => `\`${x.path}\``).join(', ');
    lines.push(`- ${s.code} [${st}] ${s.title} -> ${keyFiles || '내부 보관함/규칙'}`);
  }
  return `${lines.join('\n')}\n`;
}

export function renderReadme(state) {
  const lines = [
    `<!-- 자동 생성 문서: npm run workflow-map (손으로 수정하지 않음) -->`,
    `# 채널 전체 워크플로우 · 연결 지도`,
    ``,
    `> 마지막 자동 갱신: **${state.generatedAt}** · 갱신 명령: \`npm run workflow-map\` (매일 새벽 자동 루프에서도 자동 갱신)`,
    ``,
    `## 1. 바로 열어 보는 법`,
    ``,
    `1. **확장 프로그램 없이 브라우저에서 한눈에 보기 (가장 쉬움)**:`,
    `   - [통합 그림 뷰어 (viewer.html)](viewer.html)을 브라우저로 열면 논의 과정 · 키워드/시너지 · 마인드맵 · 순서도 5장을 오가며 볼 수 있습니다.`,
    `2. **접이식 마인드맵 (지금 쓰시는 Markmap 확장 프로그램 전용)**:`,
    `   - 반드시 [전체 운영 접이식 마인드맵 (workflow-mindmap.mm.md)](workflow-mindmap.mm.md)만 Markmap으로 열어 주세요. (아래 \`00~04\` 순서도 파일은 Markmap용이 아니어서 코드로 보입니다.)`,
    `3. **편집기 안에서 화살표 순서도 보기 (Mermaid 확장 프로그램 필요)**:`,
    `   - \`Markdown Preview Mermaid Support\` 설치 후 아래 5장을 열어 미리보기(\`Ctrl+Shift+V\`)를 누르시면 됩니다.`,
    `   - [00. 전체 큰 그림 (유튜브·가전/영어 블로그·커뮤니티·공통 검수)](00-overview-flow.md)`,
    `   - [01. 유튜브 상세 흐름 (Y1~Y6 + 3대 검수·승인 관문)](01-youtube-flow.md)`,
    `   - [02. 블로그(가전·영어) · 커뮤니티 상세 흐름](02-blog-community-flow.md)`,
    `   - [03. 규칙 · 스킬 · 외부 참고자료 연결 지도](03-rules-skills-refs-flow.md)`,
    `   - [04. 키워드 · 경쟁 · 제목·썸네일 시너지 흐름](04-research-synergy-flow.md)`,
    `   - [05. 데이터 흐름 지도 — 만드는 단계 → 데이터 → 쓰는 단계, 상태·정책·관련 논의](05-data-flow.md)`,
    `4. **AI 구조 점검 전용 얇은 요약** (평소 제작에는 읽지 않음):`,
    `   - [AI 연결 요약 (ai-summary.md)](ai-summary.md) · [데이터 소비 지도](../data-consumption-map.md) · [논의 과정 기록](discussions.json)`,
    ``,
    `## 2. 현재 상태 요약`,
    ``,
    `- 단계 점검: 전체 **${state.counts.stagesTotal}개** 중 정상 **${state.counts.stagesOk}개** · 점검 필요 **${state.counts.stagesStale}개** · 끊김/멈춤 **${state.counts.stagesBroken}개**`,
    `- 논의 자동 전파: 완료(applied) **${state.appliedPropagation?.appliedCount ?? 0}건** · 연결된 단계 **${state.appliedPropagation?.byStageId?.size ?? 0}곳**`,
    `- 외부 참고자료: 전체 **${state.counts.refsTotal}개** 중 연결 **${state.counts.refsConnected}개** · 메모함 대기 **${state.counts.refsPending}개** · 미연결 **${state.counts.refsDisconnected}개**`,
    `- 장기 미참조 스크립트: **${state.counts.dormantScripts}개** · 블로그 미참조 데이터: **${state.counts.blogUnusedData}개**`,
    ``,
    `## 3. 주소 번호 일람표 (이 번호로 바로 위치 지시)`,
    ``,
    `| 주소 | 단계 이름 | 구분 | 현재 상태 | 비고 |`,
    `|---|---|---|---|---|`,
  ];
  for (const s of WORKFLOW_STAGES) {
    const st = state.stageStates.get(s.id) || {status: 'ok', reasons: []};
    const kindLabel = s.kind === 'gate' ? '승인 관문' : s.kind === 'review' ? '자동·눈 검수' : '실행 단계';
    const note = st.reasons.length ? st.reasons.join(' / ') : '-';
    lines.push(`| **${s.code}** | ${s.title} | ${kindLabel} | ${statusTag(st.status)} | ${note} |`);
  }
  return `${lines.join('\n')}\n`;
}

// ── 데이터 흐름 지도 (2026-12-04) ─────────────────────────────
// 원칙: 쉬운 한글 설명(영어명), 자동/수동·동작/고장 표시, 어디서 만들어져 어디로 흘러가는지 화살표.
export const STAGE_MODES = Object.freeze({
  Y1: '자동', Y2: 'AI 제안·대표 선택', Y3: 'AI 작업', Y3_REVIEW: '대표 승인', Y4: 'AI 작업', Y4_REVIEW: '대표 승인',
  Y5_REVIEW: '대표 승인', Y5: '자동', Y6: '자동', B1: '자동', B2: '자동', B2_REVIEW: '자동', B3: '자동', B4: '자동',
  B4_REVIEW: '자동(경고 시 대표 승인)', E1: 'AI 작업', E2: 'AI 작업', E2_REVIEW: '자동', E3: 'AI 작업', C1: 'AI 작업',
  C1_REVIEW: '대표 승인', C2: '자동', S_REVIEW: '자동',
});
const DISC_STATUS_KO = {applied: '반영됨', discussing: '논의 중', proposed: '제안', agreed: '합의됨', rejected: '보류', open: '논의 중'};
const DOMAIN_LABELS = {youtube: '유튜브', blog: '가전 블로그', english_blog: '영어 블로그', community: '커뮤니티', system: '공통 규칙'};
const FILE_STATUS_TEXT = {ok: '✅ 동작', stale: '🟠 오래됨', broken: '🔴 고장(파일 없음)', none: '⚪ 아직 없음(선택)'};
const STAGE_STATUS_TEXT = {ok: '✅ 동작', stale: '🟠 점검 필요', broken: '🔴 고장'};

const ageText = (ms) => {
  if (!Number.isFinite(ms)) return '';
  const h = ms / HOUR_MS;
  if (h < 1) return '방금';
  if (h < 48) return `${Math.round(h)}시간 전`;
  return `${Math.round(h / 24)}일 전`;
};

/** 단계 정의 + 파일 상태로 데이터 흐름 그래프 모델을 만든다(순수 함수). */
export function buildDataFlowModel(state) {
  const fileInfo = state.fileInfo || {};
  const nowMs = Date.parse(state.nowIso || '') || Date.now();
  const discussions = Array.isArray(state.discussions) ? state.discussions : [];
  const files = new Map();
  const touch = (item) => {
    if (!files.has(item.path)) files.set(item.path, {path: item.path, label: item.label, optional: Boolean(item.optional), producers: [], consumers: []});
    const f = files.get(item.path);
    if (!item.optional) f.optional = false;
    return f;
  };
  for (const s of WORKFLOW_STAGES) {
    for (const i of s.dataOutputs) touch(i).producers.push(s.id);
    for (const i of s.dataInputs) touch(i).consumers.push(s.id);
  }
  const fileList = [...files.values()].map((f, idx) => {
    const info = fileInfo[f.path] || {};
    const ageMs = Number.isFinite(info.mtimeMs) ? nowMs - info.mtimeMs : NaN;
    const autoProducers = f.producers.filter((id) => String(STAGE_MODES[id] || '').startsWith('자동'));
    const limitDays = f.producers.includes('Y1') ? 2 : 10;
    let status = 'ok';
    const reasons = [];
    if (!info.exists) {
      status = f.optional ? 'none' : 'broken';
      reasons.push(f.optional ? '아직 만들어지지 않음(없어도 흐름은 돎)' : '파일이 없음 — 만드는 단계를 확인');
    } else if (autoProducers.length && ageMs > limitDays * DAY_MS) {
      status = 'stale';
      reasons.push(`자동으로 ${limitDays}일 안에 갱신돼야 하는데 ${ageText(ageMs)} 갱신`);
    }
    if (!f.producers.length && !info.exists) reasons.push('만드는 단계가 지도에 없음');
    if (!f.consumers.length) reasons.push('쓰는 단계가 지도에 없음 — 연결하거나 삭제 후보');
    const related = discussions
      .filter((d) => (d.relatedFiles || []).map((r) => (r && typeof r === 'object' ? r.path : r) || '').filter(Boolean).some((p) => String(p).includes(f.path) || f.path.includes(String(p))))
      .map((d) => ({id: d.id, title: d.title, status: DISC_STATUS_KO[d.status] || d.status, date: d.date}));
    return {...f, nodeId: `D${idx}`, exists: Boolean(info.exists), ageMs, ageText: ageText(ageMs), status, reasons, related,
      mode: f.producers.length ? (autoProducers.length === f.producers.length ? '자동' : autoProducers.length ? '자동+수동' : '수동·AI 작업') : '수동'};
  });
  const stageList = WORKFLOW_STAGES.map((s) => {
    const st = state.stageStates?.get?.(s.id) || {status: 'ok', reasons: []};
    const stagePaths = [...s.scripts, ...s.refsAndRules, ...s.dataInputs, ...s.dataOutputs].map((i) => i.path);
    const related = discussions
      .filter((d) => (d.relatedFiles || []).map((r) => (r && typeof r === 'object' ? r.path : r) || '').filter(Boolean).some((p) => stagePaths.some((sp) => String(p).includes(sp) || sp.includes(String(p)))))
      .map((d) => ({id: d.id, title: d.title, status: DISC_STATUS_KO[d.status] || d.status, date: d.date}));
    return {id: s.id, nodeId: `S_${s.id}`, code: s.code, title: s.title, domain: s.domain, domainLabel: DOMAIN_LABELS[s.domain] || s.domain,
      mode: STAGE_MODES[s.id] || '수동', when: s.when, approval: s.approval, status: st.status, reasons: st.reasons || [],
      rules: s.refsAndRules.map((r) => ({label: r.label, path: r.path})), checks: s.checks || [],
      scripts: s.scripts.map((r) => ({label: r.label, path: r.path})), skills: s.skills || [], related};
  });
  const counts = {
    files: fileList.length,
    filesOk: fileList.filter((f) => f.status === 'ok').length,
    filesStale: fileList.filter((f) => f.status === 'stale').length,
    filesBroken: fileList.filter((f) => f.status === 'broken').length,
    filesNone: fileList.filter((f) => f.status === 'none').length,
    filesUnused: fileList.filter((f) => !f.consumers.length).length,
  };
  return {files: fileList, stages: stageList, counts};
}

const DF_VIEWS = [
  {id: 'all', label: '전체', domains: null},
  {id: 'youtube', label: '유튜브', domains: ['youtube']},
  {id: 'blog', label: '가전 블로그', domains: ['blog']},
  {id: 'english_blog', label: '영어 블로그', domains: ['english_blog']},
  {id: 'community', label: '커뮤니티', domains: ['community']},
  {id: 'system', label: '공통 규칙', domains: ['system']},
];

const fileShortName = (p) => String(p).split('/').filter(Boolean).at(-1) || p;

/** 한 화면(view)의 머메이드 흐름도: 만드는 단계 → 데이터 → 쓰는 단계 */
export function renderDataFlowMermaid(model, view = DF_VIEWS[0]) {
  const inView = (s) => !view.domains || view.domains.includes(s.domain);
  const coreStages = new Set(model.stages.filter(inView).map((s) => s.id));
  const files = model.files.filter((f) => [...f.producers, ...f.consumers].some((id) => coreStages.has(id)));
  const stageIds = new Set(coreStages);
  for (const f of files) for (const id of [...f.producers, ...f.consumers]) stageIds.add(id);
  const lines = ['flowchart LR'];
  lines.push('  classDef sOk fill:#eef6ff,stroke:#2b6cb0,color:#1a202c,stroke-width:1.5px');
  lines.push('  classDef sOther fill:#f1f5f9,stroke:#94a3b8,color:#64748b,stroke-dasharray:4 3');
  lines.push('  classDef fOk fill:#f0fff4,stroke:#2f855a,color:#1a202c');
  lines.push('  classDef stale fill:#fffaf0,stroke:#dd6b20,color:#7b341e,stroke-width:2.5px');
  lines.push('  classDef broken fill:#fff5f5,stroke:#c53030,color:#742a2a,stroke-width:3px');
  lines.push('  classDef none fill:#f8fafc,stroke:#cbd5e1,color:#64748b,stroke-dasharray:3 3');
  const domains = view.domains ? view.domains : Object.keys(DOMAIN_LABELS);
  for (const d of domains) {
    const ss = model.stages.filter((s) => s.domain === d && stageIds.has(s.id));
    if (!ss.length) continue;
    lines.push(`  subgraph G_${d}["${DOMAIN_LABELS[d] || d}"]`);
    for (const s of ss) lines.push(`    ${s.nodeId}(["${safeLabel(`${s.code} ${s.title}`)}<br/>${safeLabel(`${s.mode} · ${STAGE_STATUS_TEXT[s.status] || ''}`)}"])`);
    lines.push('  end');
  }
  const others = model.stages.filter((s) => stageIds.has(s.id) && !domains.includes(s.domain));
  for (const s of others) lines.push(`  ${s.nodeId}(["${safeLabel(`${s.code} ${s.title}`)}<br/>(${s.domainLabel})"])`);
  for (const f of files) {
    const sub = [FILE_STATUS_TEXT[f.status], f.ageText].filter(Boolean).join(' · ');
    lines.push(`  ${f.nodeId}[("${safeLabel(f.label)}<br/>(${safeLabel(fileShortName(f.path))})<br/>${safeLabel(sub)}")]`);
  }
  for (const f of files) {
    for (const p of f.producers) if (stageIds.has(p)) lines.push(`  S_${p} --> ${f.nodeId}`);
    for (const c of f.consumers) if (stageIds.has(c)) lines.push(`  ${f.nodeId} --> S_${c}`);
  }
  for (const s of model.stages.filter((x) => stageIds.has(x.id))) {
    const cls = !coreStages.has(s.id) || !domains.includes(s.domain) ? 'sOther' : s.status === 'broken' ? 'broken' : s.status === 'stale' ? 'stale' : 'sOk';
    lines.push(`  class ${s.nodeId} ${cls}`);
    lines.push(`  click ${s.nodeId} call dfShow("${s.nodeId}")`);
  }
  for (const f of files) {
    lines.push(`  class ${f.nodeId} ${f.status === 'ok' ? 'fOk' : f.status}`);
    lines.push(`  click ${f.nodeId} call dfShow("${f.nodeId}")`);
  }
  return lines.join('\n');
}

/** AI가 문서를 뒤지지 않고 읽는 데이터 흐름 요약 파일 */
export function renderDataFlowDoc(state) {
  const model = buildDataFlowModel(state);
  const c = model.counts;
  const out = [
    '# 데이터 흐름 지도 (자동 생성 — 손으로 고치지 않는다)',
    '',
    `> 갱신 ${state.generatedAt} · 갱신 명령 \`npm run workflow-map\` · 화면: viewer.html의 "📊 데이터 흐름" 탭`,
    `> 데이터 ${c.files}개: 동작 ${c.filesOk} · 오래됨 ${c.filesStale} · 고장 ${c.filesBroken} · 아직 없음 ${c.filesNone} · 쓰는 곳 없음 ${c.filesUnused}`,
    '',
    '## 고칠 곳 (고장·오래됨·쓰는 곳 없음)',
    '',
  ];
  const problems = model.files.filter((f) => f.status === 'broken' || f.status === 'stale' || !f.consumers.length);
  if (!problems.length) out.push('- 없음');
  for (const f of problems) out.push(`- ${FILE_STATUS_TEXT[f.status]} ${f.label} (\`${f.path}\`): ${f.reasons.join(' / ')}`);
  out.push('', '## 데이터별 흐름 (만드는 단계 → 데이터 → 쓰는 단계)', '', '| 상태 | 데이터(파일) | 방식 | 마지막 갱신 | 만드는 단계 | 쓰는 단계 | 관련 논의 |', '|---|---|---|---|---|---|---|');
  for (const f of model.files) {
    out.push(`| ${FILE_STATUS_TEXT[f.status]} | ${f.label} (\`${f.path}\`) | ${f.mode} | ${f.ageText || '-'} | ${f.producers.join(', ') || '-'} | ${f.consumers.join(', ') || '-'} | ${f.related.map((r) => r.title).join(' / ') || '-'} |`);
  }
  out.push('', '## 단계별 정책·규칙', '');
  for (const s of model.stages) {
    out.push(`### ${s.code} ${s.title} — ${s.domainLabel} · ${s.mode} · ${STAGE_STATUS_TEXT[s.status]}`);
    out.push(`- 언제: ${s.when}`, `- 승인·자동: ${s.approval}`);
    if (s.reasons.length) out.push(`- 지금 문제: ${s.reasons.join(' / ')}`);
    if (s.rules.length) out.push(`- 정책·규칙 문서: ${s.rules.map((r) => `${r.label}(\`${r.path}\`)`).join(', ')}`);
    if (s.checks.length) out.push(`- 점검 항목: ${s.checks.slice(0, 8).join(' / ')}`);
    if (s.scripts.length) out.push(`- 도구: ${s.scripts.map((r) => `${r.label}(\`${r.path}\`)`).join(', ')}`);
    if (s.related.length) out.push(`- 관련 논의: ${s.related.map((r) => `${r.title}(${r.status})`).join(' / ')}`);
    out.push('');
  }
  return out.join('\n');
}

const extractMermaidBody = (md) => {
  const m = String(md || '').match(/```mermaid\s*\r?\n([\s\S]*?)```/);
  return m ? m[1].trim() : '';
};

const escapeHtmlText = (s) => String(s || '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

const escapeScriptText = (s) => String(s || '').replace(/<\/script>/gi, '<\\/script>');

/**
 * 확장 프로그램 없이 브라우저에서 순서도 4종 + 접이식 마인드맵을
 * 탭으로 오가며 확대·축소해 볼 수 있는 독립 HTML 뷰어를 생성한다.
 */
export function renderViewerHtml(state) {
  const flowTabs = [
    {id: 'overview', label: '00. 전체 큰 그림', code: extractMermaidBody(renderMermaidOverview(state))},
    {id: 'youtube', label: '01. 유튜브 상세', code: extractMermaidBody(renderMermaidYoutube(state))},
    {id: 'blog', label: '02. 블로그(가전·영어)·커뮤니티', code: extractMermaidBody(renderMermaidBlogCommunity(state))},
    {id: 'refs', label: '03. 규칙·스킬·참고자료', code: extractMermaidBody(renderMermaidRulesRefs(state))},
    {id: 'synergy', label: '04. 키워드·경쟁·시너지', code: extractMermaidBody(renderMermaidResearchSynergy(state))},
  ];
  const dfModel = buildDataFlowModel(state);
  const dfViews = DF_VIEWS.map((v) => ({...v, code: renderDataFlowMermaid(dfModel, v)}));
  const mindmapBody = escapeScriptText(renderMindmap(state).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trim());
  const synergyMindmapBody = escapeScriptText(renderResearchSynergyMindmap(state).trim());
  const discussions = Array.isArray(state.discussions) ? state.discussions : [];
  const defaultTab = discussions.length > 0 ? 'discussion' : 'synergy';

  const payload = escapeScriptText(JSON.stringify({
    generatedAt: state.generatedAt,
    counts: state.counts,
    stages: WORKFLOW_STAGES.map((s) => {
      const applied = state.appliedPropagation?.byStageId?.get(s.id);
      const mergedChecks = [...(s.checks || [])];
      for (const ec of applied?.extraChecks || []) {
        if (!mergedChecks.includes(ec)) mergedChecks.push(ec);
      }
      return {
        ...s,
        checks: mergedChecks,
        appliedNotes: applied?.notes || [],
        status: state.stageStates.get(s.id)?.status || 'ok',
        reasons: state.stageStates.get(s.id)?.reasons || [],
      };
    }),
    refs: [...state.connectedRefs, ...state.pendingRefs, ...state.disconnectedRefs],
    dataFlow: dfModel,
    dormantScripts: state.dormantScripts,
    blogUnusedData: state.blogUnusedData,
    dataMapAudit: state.dataMapAudit,
    discussions: discussions.map((d) => ({
      id: d.id,
      date: d.date,
      status: d.status,
      title: d.title,
      summary: d.summary,
      why: d.why,
      currentAndGaps: d.currentAndGaps || [],
      proposal: d.proposal || [],
      tradeoffs: d.tradeoffs || [],
      relatedFiles: d.relatedFiles || [],
      comments: d.comments && typeof d.comments === 'object' ? d.comments : {},
      linkItems: Array.isArray(d.linkItems) ? d.linkItems : [],
      suggestedLinks: Array.isArray(d.suggestedLinks) ? d.suggestedLinks : [],
    })),
  }));

  const discSlotsHtml = discussions.map((d, idx) => {
    const mm = escapeScriptText(String(d.mindmapMd || `# ${d.title || '논의'}`).trim());
    return `<div class="disc-mm-slot${idx === 0 ? ' active' : ''}" data-disc-id="${escapeHtmlText(d.id)}"><div class="markmap"><script type="text/template">
---
markmap:
  colorFreezeLevel: 2
  initialExpandLevel: 3
---
${mm}
          </script></div></div>`;
  }).join('\n          ');

  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <title>채널 전체 워크플로우 · 연결 지도</title>
  <style>
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; height: 100%; font-family: "Malgun Gothic", "Apple SD Gothic Neo", sans-serif; background: #f1f5f9; color: #0f172a; }
    header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 16px; background: #0f172a; color: #fff; }
    .tabs { display: flex; flex-wrap: wrap; gap: 6px; }
    .tab { border: 1px solid #334155; background: #1e293b; color: #cbd5e1; padding: 7px 12px; border-radius: 6px; cursor: pointer; font-size: 13px; }
    .tab.active { background: #2563eb; border-color: #60a5fa; color: #fff; font-weight: 700; }
    .controls { display: flex; align-items: center; gap: 8px; font-size: 12px; }
    .btn { border: 1px solid #475569; background: #1e293b; color: #fff; padding: 5px 10px; border-radius: 5px; cursor: pointer; font-size: 12px; }
    .btn-light { border: 1px solid #cbd5e1; background: #fff; color: #0f172a; padding: 5px 10px; border-radius: 6px; cursor: pointer; font-size: 12px; font-weight: 600; }
    .btn-light:hover { background: #eff6ff; border-color: #60a5fa; }
    .btn-light.active { background: #2563eb; color: #fff; border-color: #2563eb; }
    .badge { padding: 4px 10px; border-radius: 999px; background: #1e293b; color: #e2e8f0; border: 1px solid #334155; }
    .workspace { display: flex; height: calc(100% - 56px); position: relative; }
    main { flex: 1; position: relative; overflow: hidden; }
    .panel { position: absolute; inset: 12px; overflow: auto; background: #fff; border: 1px solid #cbd5e1; border-radius: 10px; padding: 16px; visibility: hidden; pointer-events: none; }
    .panel.active { visibility: visible; pointer-events: auto; }
    .panel-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
    .markmap { width: 100%; height: 100%; min-height: 540px; }
    .markmap > svg { width: 100%; height: 100%; min-height: 540px; }
    .subbar { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; padding-bottom: 10px; border-bottom: 1px solid #e2e8f0; }
    .subbtn { border: 1px solid #cbd5e1; background: #f8fafc; color: #334155; padding: 6px 12px; border-radius: 6px; cursor: pointer; font-size: 12px; }
    .subbtn.active { background: #0f172a; color: #fff; border-color: #0f172a; }
    .flow-slot { display: none; }
    .flow-slot.active { display: block; }
    .zoom-wrap { transform-origin: 0 0; display: inline-block; }
    .pz-view { height: calc(100vh - 230px); min-height: 480px; overflow: hidden; cursor: grab; border: 1px solid #e2e8f0; border-radius: 8px; background: #fcfcfd; user-select: none; }
    .pz-view.dragging { cursor: grabbing; }
    .pz-view svg { max-width: none !important; height: auto; }
    .df-slot { display: none; }
    .df-slot.active { display: block; }
    .df-summary { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-bottom: 8px; font-size: 13px; }
    .df-pill { border: 1px solid #cbd5e1; border-radius: 999px; padding: 2px 10px; font-size: 12px; background: #f8fafc; }
    .df-pill.ok { background: #f0fff4; border-color: #9ae6b4; }
    .df-pill.stale { background: #fffaf0; border-color: #fbd38d; }
    .df-pill.broken { background: #fff5f5; border-color: #feb2b2; }
    .df-help { width: 100%; color: #475569; font-size: 12px; }
    .df-problems { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 8px; align-items: center; }
    .df-prob { border: 1px solid #feb2b2; background: #fff5f5; border-radius: 6px; padding: 3px 8px; font-size: 12px; cursor: pointer; }
    .df-prob.stale { border-color: #fbd38d; background: #fffaf0; }
    .df-prob.unused { border-color: #cbd5e1; background: #f8fafc; }
    .df-sec { margin: 10px 0 4px; font-weight: 700; color: #0f172a; }
    .df-box ul { margin: 2px 0 6px 18px; padding: 0; }
    .df-box li { margin: 2px 0; }
    .df-link { color: #2563eb; cursor: pointer; text-decoration: underline; }
    .board { display: grid; grid-template-columns: repeat(5, minmax(220px, 1fr)); gap: 12px; align-items: start; }
    .col { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; }
    .col h3 { margin: 0 0 10px 0; font-size: 14px; color: #1e293b; padding-bottom: 6px; border-bottom: 2px solid #cbd5e1; }
    .card { background: #fff; border: 1px solid #cbd5e1; border-left: 5px solid #2563eb; border-radius: 7px; padding: 10px; margin-bottom: 10px; font-size: 12px; }
    .card.gate { border-left-color: #d97706; background: #fffbeb; }
    .card.review { border-left-color: #16a34a; background: #f0fdf4; }
    .card.stale { border-left-color: #ea580c; background: #fff7ed; }
    .card.broken { border-left-color: #dc2626; background: #fef2f2; }
    .card-head { font-weight: 700; font-size: 13px; margin-bottom: 4px; display: flex; justify-content: space-between; gap: 6px; }
    .card-meta { color: #475569; margin: 4px 0; line-height: 1.45; }
    .chips { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 6px; }
    .chip { border: 1px solid #cbd5e1; background: #f1f5f9; color: #1e293b; padding: 2px 7px; border-radius: 999px; font-size: 11px; cursor: pointer; }
    .chip:hover { background: #dbeafe; border-color: #60a5fa; }
    .chip.skill { background: #ede9fe; border-color: #c4b5fd; }
    .chip.tool { background: #e0f2fe; border-color: #7dd3fc; }
    .chip.data { background: #dcfce7; border-color: #86efac; }
    .chip.rule { background: #fef3c7; border-color: #fcd34d; }
    .checklist { margin: 6px 0 0 16px; padding: 0; color: #334155; }
    .applied-notes { margin-top: 7px; padding-top: 6px; border-top: 1px dashed #cbd5e1; display: flex; flex-direction: column; gap: 4px; }
    .applied-note-item { font-size: 11px; line-height: 1.4; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 5px; padding: 3px 6px; color: #1e293b; }
    .applied-note-item.active { background: #f0fdf4; border-color: #bbf7d0; }
    .applied-note-item.pending { background: #fff7ed; border-color: #fed7aa; }
    .applied-note-item.planned { background: #fefce8; border-color: #fef08a; }
    /* 논의 과정 탭 */
    .disc-banner { background: #eff6ff; border: 1px solid #bfdbfe; color: #1e3a8a; border-radius: 8px; padding: 7px 12px; font-size: 12px; margin-bottom: 8px; line-height: 1.45; }
    .disc-list { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 10px; }
    .disc-pill { border: 1px solid #cbd5e1; background: #f8fafc; border-radius: 8px; padding: 7px 12px; cursor: pointer; text-align: left; max-width: 420px; }
    .disc-pill:hover { border-color: #60a5fa; background: #f0f9ff; }
    .disc-pill.active { border-color: #2563eb; background: #eff6ff; box-shadow: 0 0 0 2px rgba(37,99,235,0.15); }
    .disc-pill-title { font-weight: 700; font-size: 13px; color: #0f172a; margin-top: 2px; }
    .disc-pill-meta { font-size: 11px; color: #475569; }
    .disc-detail-grid { display: grid; grid-template-columns: repeat(2, minmax(260px, 1fr)); gap: 8px; margin-bottom: 10px; }
    .disc-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 9px 11px; font-size: 12.5px; line-height: 1.5; }
    .disc-decisions-box { background: #f0fdf4; border: 1px solid #86efac; border-left: 4px solid #16a34a; border-radius: 8px; padding: 10px 12px; margin-bottom: 10px; font-size: 12.5px; line-height: 1.55; }
    .disc-decisions-box h4 { margin: 0 0 6px 0; font-size: 13.5px; color: #14532d; display: flex; align-items: center; gap: 6px; }
    .disc-decisions-empty { color: #64748b; font-size: 12px; }
    .disc-box h4 { margin: 0 0 5px 0; font-size: 13px; color: #0f172a; }
    .disc-box ul { margin: 0; padding-left: 16px; }
    .disc-box li { margin-bottom: 3px; }
    .disc-mm-stage { position: relative; min-height: 380px; border: 1px solid #e2e8f0; border-radius: 8px; background: #fcfcfd; padding: 6px; }
    .disc-mm-slot { position: absolute; inset: 0; visibility: hidden; pointer-events: none; }
    .disc-mm-slot.active { position: relative; visibility: visible; pointer-events: auto; }
    .disc-mm-stage .mm-clickable, #panel-synergy .mm-clickable, #panel-mindmap .mm-clickable { cursor: pointer; text-decoration: underline dotted #60a5fa; text-underline-offset: 3px; }
    .disc-mm-stage .mm-clickable:hover, #panel-synergy .mm-clickable:hover, #panel-mindmap .mm-clickable:hover { color: #1d4ed8; background: #eff6ff; border-radius: 3px; }
    /* 인라인 코멘트 */
    .cmt-row { display: flex; align-items: flex-start; gap: 6px; }
    .cmt-btn { border: 1px solid transparent; background: transparent; color: #94a3b8; cursor: pointer; font-size: 12px; padding: 1px 4px; border-radius: 4px; line-height: 1.3; flex-shrink: 0; opacity: 0.55; transition: opacity 0.12s, background 0.12s; }
    .cmt-row:hover .cmt-btn, .cmt-btn:hover { opacity: 1; background: #e2e8f0; color: #1e293b; }
    .cmt-btn.has-cmt { opacity: 1; color: #2563eb; background: #dbeafe; border-color: #93c5fd; }
    .cmt-text { flex: 1; min-width: 0; cursor: pointer; border-radius: 4px; padding: 1px 3px; }
    .cmt-text:hover { background: #eff6ff; }
    .cmt-saved { margin: 4px 0 6px 24px; background: #eff6ff; border: 1px solid #93c5fd; border-left: 3px solid #2563eb; border-radius: 6px; padding: 5px 9px; font-size: 12px; color: #1e3a8a; cursor: pointer; }
    .cmt-saved:hover { background: #dbeafe; }
    .cmt-editor { margin: 5px 0 8px 24px; background: #fff; border: 1px solid #60a5fa; border-radius: 6px; padding: 8px; box-shadow: 0 2px 6px rgba(37,99,235,0.1); }
    .cmt-editor textarea { width: 100%; min-height: 56px; border: 1px solid #cbd5e1; border-radius: 5px; padding: 6px 8px; font-family: inherit; font-size: 12.5px; resize: vertical; }
    .cmt-actions { display: flex; gap: 6px; margin-top: 6px; align-items: center; }
    /* 전체 워크플로우 위치 연결선 지도 */
    .linker-wrap { border: 1px solid #cbd5e1; border-radius: 8px; background: #fff; padding: 12px; margin-bottom: 10px; }
    .linker-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
    .link-legend { display: flex; flex-wrap: wrap; gap: 12px; font-size: 12px; color: #475569; align-items: center; }
    .legend-line { display: inline-block; width: 22px; height: 0; vertical-align: middle; margin-right: 4px; }
    .legend-ai { border-top: 2px dashed #3b82f6; }
    .link-board { position: relative; display: grid; grid-template-columns: minmax(220px, 1fr) minmax(360px, 2fr); gap: 80px; align-items: start; }
    #link-svg { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 1; }
    .link-items-col, .link-stages-col { position: relative; z-index: 2; display: flex; flex-direction: column; gap: 8px; }
    .link-item-btn { text-align: left; border: 1.5px solid #cbd5e1; background: #f8fafc; border-radius: 8px; padding: 9px 11px; cursor: pointer; font-size: 12.5px; font-weight: 600; color: #0f172a; }
    .link-item-btn:hover { border-color: #60a5fa; background: #eff6ff; }
    .link-item-btn.selected { border-color: #2563eb; background: #dbeafe; box-shadow: 0 0 0 2px rgba(37,99,235,0.18); }
    .link-domain-group { border: 1px solid #e2e8f0; border-radius: 7px; padding: 6px 8px; background: #f8fafc; }
    .link-domain-title { font-size: 11px; font-weight: 700; color: #475569; margin-bottom: 4px; }
    .link-stage-grid { display: flex; flex-wrap: wrap; gap: 5px; }
    .link-stage-btn { border: 1px solid #cbd5e1; background: #fff; color: #1e293b; border-radius: 6px; padding: 4px 8px; font-size: 11.5px; cursor: default; }
    .link-stage-btn.linked-ai { border: 1.5px dashed #3b82f6; background: #eff6ff; color: #1d4ed8; font-weight: 600; }
    /* 오른쪽 미리보기 서랍 */
    .drawer { width: 0; overflow: hidden; background: #fff; border-left: 1px solid #cbd5e1; transition: width 0.15s ease; display: flex; flex-direction: column; }
    .drawer.open { width: 520px; min-width: 400px; }
    .drawer-head { display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; background: #1e293b; color: #fff; font-size: 13px; gap: 8px; }
    .drawer-body { flex: 1; overflow: auto; padding: 14px; font-size: 13px; line-height: 1.6; }
    .md-preview h1, .md-preview h2, .md-preview h3 { margin-top: 14px; color: #0f172a; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    .md-preview table { border-collapse: collapse; width: 100%; font-size: 12px; margin: 8px 0; }
    .md-preview th, .md-preview td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; }
    .md-preview th { background: #f1f5f9; }
    .md-preview code { background: #f1f5f9; padding: 1px 4px; border-radius: 4px; font-size: 12px; }
    .json-summary { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 10px 12px; margin-bottom: 10px; font-size: 12px; }
    .json-toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 10px; }
    .json-view-btns { display: flex; gap: 6px; }
    .friendly-kpis { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
    .kpi-pill { background: #eff6ff; border: 1px solid #bfdbfe; color: #1e3a8a; border-radius: 999px; padding: 3px 10px; font-size: 12px; font-weight: 600; }
    .f-card { border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; margin-bottom: 10px; background: #fff; }
    .f-card-top { display: flex; gap: 10px; align-items: flex-start; }
    .f-thumb { width: 96px; height: 54px; object-fit: cover; border-radius: 6px; border: 1px solid #cbd5e1; flex-shrink: 0; background: #f1f5f9; }
    .f-thumb-fallback { width: 96px; height: 54px; border-radius: 6px; border: 1px dashed #cbd5e1; background: #f8fafc; color: #64748b; font-size: 11px; display: flex; align-items: center; justify-content: center; text-align: center; flex-shrink: 0; line-height: 1.25; padding: 4px; }
    .f-title { font-weight: 700; font-size: 13px; color: #0f172a; line-height: 1.4; margin-bottom: 4px; }
    .f-badges { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 6px; }
    .f-badge { font-size: 11px; padding: 1px 7px; border-radius: 999px; background: #f1f5f9; border: 1px solid #cbd5e1; color: #334155; }
    .f-badge.ok { background: #dcfce7; border-color: #86efac; color: #166534; }
    .f-badge.warn { background: #fef3c7; border-color: #fcd34d; color: #92400e; }
    .f-table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 6px; }
    .f-table th { width: 32%; text-align: left; color: #475569; font-weight: 600; padding: 4px 6px; border-bottom: 1px solid #f1f5f9; vertical-align: top; }
    .f-table td { padding: 4px 6px; color: #0f172a; border-bottom: 1px solid #f1f5f9; word-break: break-word; }
    .f-more { margin-top: 4px; font-size: 12px; color: #475569; }
    .f-more summary { cursor: pointer; color: #2563eb; font-weight: 600; }
    .json-tree details { margin-left: 14px; font-family: Consolas, monospace; font-size: 12px; }
    .json-leaf { margin-left: 16px; font-family: Consolas, monospace; font-size: 12px; color: #334155; }
    .dir-item { display: block; width: 100%; text-align: left; border: 1px solid #e2e8f0; background: #f8fafc; padding: 6px 10px; margin-bottom: 4px; border-radius: 5px; cursor: pointer; font-size: 12px; }
    .dir-item:hover { background: #eff6ff; border-color: #93c5fd; }
    .net-wrap { display: flex; flex-direction: column; gap: 10px; }
    #net-svg { width: 100%; min-height: 760px; border: 1px solid #e2e8f0; border-radius: 8px; background: #fcfcfd; }
    @media (max-width: 1280px) { .board { grid-template-columns: repeat(3, minmax(220px, 1fr)); } }
    @media (max-width: 960px) { .board { grid-template-columns: repeat(2, 1fr); } .disc-detail-grid { grid-template-columns: 1fr; } .drawer.open { width: 360px; } }
  </style>
  <script src="https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/marked/marked.min.js"></script>
  <script>window.markmap = { autoLoader: { manual: false } };</script>
  <script src="https://cdn.jsdelivr.net/npm/markmap-autoloader@0.18"></script>
</head>
<body>
  <header>
    <div class="tabs">
      <button class="tab${defaultTab === 'discussion' ? ' active' : ''}" data-tab="discussion">💬 논의 과정</button>
      <button class="tab${defaultTab === 'synergy' ? ' active' : ''}" data-tab="synergy">🔍 키워드·경쟁·시너지</button>
      <button class="tab" data-tab="mindmap">🗺️ 전체 운영 마인드맵</button>
      <button class="tab" data-tab="cards">📋 단계별 카드 보드</button>
      <button class="tab" data-tab="dataflow">📊 데이터 흐름</button>
      <button class="tab" data-tab="flow">🔀 화살표 순서도 (5장)</button>
      <button class="tab" data-tab="network">🕸️ 연결 관계망</button>
    </div>
    <div class="controls">
      <span class="badge">갱신 ${state.generatedAt} · 정상 ${state.counts.stagesOk} · 점검 ${state.counts.stagesStale} · 끊김 ${state.counts.stagesBroken}</span>
      <span class="badge">그림 조작: 마우스 휠=확대·축소 · 끌기=이동 · 두 번 누르기=처음 크기</span>
    </div>
  </header>
  <div class="workspace">
    <main>
      <section class="panel${defaultTab === 'discussion' ? ' active' : ''}" id="panel-discussion">
        <div class="disc-banner">
          <b>큰 변경을 결정하기 전에 쉬운 설명과 그림으로 먼저 확인하는 곳입니다.</b> (합의가 끝나면 본 지도로 옮겨집니다.)
        </div>
        <div class="disc-list" id="disc-list"></div>
        <div id="disc-detail"></div>
        <div id="disc-linker"></div>
        <div style="font-size:11.5px;color:#475569;margin:4px 0 6px 0;">💡 마인드맵 항목 글자를 누르면 오른쪽에 실제 데이터가 바로 열립니다. (원형 점 클릭: 가지 접기/펼치기)</div>
        <div class="disc-mm-stage" id="disc-mm-stage">
          ${discSlotsHtml || '<div style="padding:20px;color:#64748b;">현재 진행 중인 설계 논의가 없습니다.</div>'}
        </div>
      </section>
      <section class="panel${defaultTab === 'synergy' ? ' active' : ''}" id="panel-synergy">
        <div class="panel-top">
          <div style="font-size:12px;color:#475569;">4개 채널(유튜브 · 가전 블로그 · 영어 블로그 · 커뮤니티)에서 키워드·경쟁 채널·제목·썸네일 시너지가 어디서 조사되어 어떻게 연결되는지 봅니다. 파일 이름을 누르면 오른쪽에 읽기 쉬운 요약이 열립니다.</div>
          <button class="btn-light" id="btn-open-flow-04">🔀 화살표 순서도(04번)로 보기</button>
        </div>
        <div class="markmap">
          <script type="text/template">
---
markmap:
  colorFreezeLevel: 2
  initialExpandLevel: 3
---
${synergyMindmapBody}
          </script>
        </div>
      </section>
      <section class="panel" id="panel-mindmap">
        <div style="font-size:12px;color:#475569;margin-bottom:6px;">가지를 눌러 끝까지 펼치고, 파일 경로가 적힌 항목을 누르면 오른쪽에 읽기 쉬운 미리보기가 열립니다.</div>
        <div class="markmap">
          <script type="text/template">
---
markmap:
  colorFreezeLevel: 2
  initialExpandLevel: 3
---
${mindmapBody}
          </script>
        </div>
      </section>
      <section class="panel" id="panel-cards">
        <div class="board" id="cards-board"></div>
        <div id="cards-orphans" style="margin-top:14px;"></div>
      </section>
      <section class="panel" id="panel-dataflow">
        <div class="df-summary">
          <b>데이터 ${dfModel.counts.files}개</b>
          <span class="df-pill ok">✅ 동작 ${dfModel.counts.filesOk}</span>
          <span class="df-pill stale">🟠 오래됨 ${dfModel.counts.filesStale}</span>
          <span class="df-pill broken">🔴 고장 ${dfModel.counts.filesBroken}</span>
          <span class="df-pill none">⚪ 아직 없음 ${dfModel.counts.filesNone}</span>
          <span class="df-pill none">🗑️ 쓰는 곳 없음 ${dfModel.counts.filesUnused}</span>
          <span class="df-help">읽는 법: 둥근 상자 = 작업 단계(자동/수동), 원통 = 데이터 파일. 화살표는 "만드는 단계 → 데이터 → 쓰는 단계" 순서입니다. 상자를 누르면 오른쪽에 설명·정책·관련 논의·지금 할 일이 나옵니다.</span>
        </div>
        <div class="df-problems" id="df-problems"></div>
        <div class="subbar">
          ${dfViews.map((v, idx) => `<button class="dfbtn subbtn${idx === 0 ? ' active' : ''}" data-dfview="${v.id}">${v.label}</button>`).join('')}
        </div>
        ${dfViews.map((v, idx) => `<div class="df-slot pz-view${idx === 0 ? ' active' : ''}" id="df-${v.id}"><div class="zoom-wrap"><pre class="mermaid">${escapeHtmlText(v.code)}</pre></div></div>`).join('\n        ')}
      </section>
      <section class="panel" id="panel-flow">
        <div class="subbar">
          ${flowTabs.map((t, idx) => `<button class="subbtn${idx === 0 ? ' active' : ''}" data-flow="${t.id}">${t.label}</button>`).join('')}
        </div>
        ${flowTabs.map((t, idx) => `<div class="flow-slot pz-view${idx === 0 ? ' active' : ''}" id="flow-${t.id}"><div class="zoom-wrap"><pre class="mermaid">${escapeHtmlText(t.code)}</pre></div></div>`).join('\n        ')}
      </section>
      <section class="panel" id="panel-network">
        <div class="net-wrap">
          <div style="font-size:12px;color:#475569;">단계·데이터·참고자료가 서로 어떻게 이어지는지 한눈에 봅니다. 상자를 누르면 연결된 항목이 강조되고 파일 미리보기가 열립니다.</div>
          <svg id="net-svg" viewBox="0 0 1200 880"></svg>
        </div>
      </section>
    </main>
    <aside class="drawer" id="preview-drawer">
      <div class="drawer-head">
        <span id="drawer-title" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">파일 미리보기</span>
        <button class="btn" id="drawer-close">닫기</button>
      </div>
      <div class="drawer-body" id="drawer-body">항목을 누르면 내용이 여기에 표시됩니다.</div>
    </aside>
  </div>
  <script>
    const DATA = ${payload};
    mermaid.initialize({ startOnLoad: false, securityLevel: 'loose', theme: 'default', maxTextSize: 300000, maxEdges: 3000 });
    const renderActiveFlow = () => {
      requestAnimationFrame(() => {
        const activeSlot = document.querySelector('#panel-flow .flow-slot.active pre.mermaid:not([data-processed])');
        if (activeSlot) mermaid.run({ nodes: [activeSlot] }).then(() => document.querySelectorAll('.pz-view svg').forEach((g) => { const vb = g.viewBox && g.viewBox.baseVal; if (vb && vb.width) { g.removeAttribute('width'); g.style.width = vb.width + 'px'; g.style.height = vb.height + 'px'; } }));
      });
    };
    // 마우스 조작: 휠=확대·축소(커서 기준), 끌기=이동, 두 번 누르기=처음 크기
    const attachPanZoom = (vp) => {
      const inner = vp.querySelector('.zoom-wrap');
      if (!inner) return;
      let s = 1, x = 0, y = 0, drag = null, moved = false;
      const apply = () => { inner.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')'; };
      vp.addEventListener('wheel', (e) => {
        e.preventDefault();
        const r = vp.getBoundingClientRect();
        const mx = e.clientX - r.left, my = e.clientY - r.top;
        const ns = Math.min(4, Math.max(0.15, s * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
        x = mx - (mx - x) * (ns / s); y = my - (my - y) * (ns / s); s = ns; apply();
      }, { passive: false });
      vp.addEventListener('mousedown', (e) => { if (e.button !== 0) return; drag = { sx: e.clientX - x, sy: e.clientY - y, ox: e.clientX, oy: e.clientY }; moved = false; });
      window.addEventListener('mousemove', (e) => {
        if (!drag) return;
        if (Math.abs(e.clientX - drag.ox) + Math.abs(e.clientY - drag.oy) > 4) { moved = true; vp.classList.add('dragging'); }
        if (moved) { x = e.clientX - drag.sx; y = e.clientY - drag.sy; apply(); }
      });
      window.addEventListener('mouseup', () => { drag = null; vp.classList.remove('dragging'); });
      vp.addEventListener('click', (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
      vp.addEventListener('dblclick', () => { s = 1; x = 0; y = 0; apply(); });
    };
    document.querySelectorAll('.pz-view').forEach(attachPanZoom);
    const renderActiveDataFlow = () => {
      requestAnimationFrame(() => {
        const slot = document.querySelector('#panel-dataflow .df-slot.active pre.mermaid:not([data-processed])');
        if (slot) mermaid.run({ nodes: [slot] }).then(() => document.querySelectorAll('.pz-view svg').forEach((g) => { const vb = g.viewBox && g.viewBox.baseVal; if (vb && vb.width) { g.removeAttribute('width'); g.style.width = vb.width + 'px'; g.style.height = vb.height + 'px'; } }));
      });
    };

    const esc = (s) => String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    const drawer = document.getElementById('preview-drawer');
    const drawerTitle = document.getElementById('drawer-title');
    const drawerBody = document.getElementById('drawer-body');
    document.getElementById('drawer-close').onclick = () => drawer.classList.remove('open');

    const FILE_TITLES = {
      'data/youtube/catalog.json': ['유튜브 채널 영상 목록', '채널에 올라간 롱폼·쇼츠 전체 목록과 조회·설명·날짜 정보'],
      'data/youtube/community-posts.json': ['커뮤니티 게시글 보관함', '유튜브 커뮤니티 퀴즈·투표·설문 초안과 예약·게시 상태'],
      'data/youtube/packaging-cases.json': ['제목·썸네일 성공 사례집', '이웃·해외 채널에서 잘 터진 제목·썸네일 조합 모음'],
      'data/youtube/packaging-case-sources.json': ['사례집 수집 채널 목록', '매일 자동으로 훑어보는 한국·해외 참고 채널 목록'],
      'data/youtube/korean-trends.json': ['국내 인기 급상승(수동)', '12/03부터 매일 수집 중단 · 기획 진입 때 필요하면 1회 조사(비어 있으면 아직 조사 전)'],
      'data/youtube/analytics-latest.json': ['채널 최신 성과 요약', '최근 조회수·구독·유입 경로·검색어 실측 데이터'],
      'data/youtube/daily-loop.json': ['매일 자동 수집 기록', '새벽 자동 수집 루프가 언제 무엇을 돌렸는지 기록'],
      'data/youtube/baselines.json': ['형식별 성과 기준선', '롱폼·쇼츠의 평소 기준 조회수와 비교 기준'],
      'data/youtube/studio-metrics.json': ['스튜디오 28일·90일 지표', '유튜브 스튜디오에서 가져온 노출·클릭률·시청 시간'],
      'data/youtube/studio-first7d.json': ['공개 첫 7일 실측 지표', '영상 공개 후 첫 일주일간 노출·클릭률 기록'],
      'data/youtube/studio-ab-tests.json': ['제목·썸네일 A/B 테스트', '유튜브 스튜디오에서 진행 중인 비교 실험 목록'],
      'data/youtube/narration-fix-pairs.json': ['대표님 고친 말 짝', 'AI 티를 빼기 위해 대표님이 직접 다듬어 주신 문장 짝'],
      'data/blog/english-posts.json': ['영어 블로그 발행 목록', 'english.d40m.com에 발행·예약된 복습 글 목록'],
      'data/blog/tech-posts.json': ['가전 블로그 발행 목록', 'tech.d40m.com에 발행·예약된 글 목록'],
      'data/blog/tech-queue.json': ['가전 블로그 글감 대기열', '앞으로 쓸 가전·디지털 주제와 월 검색량 순서'],
      'data/blog/tech-runs.json': ['가전 블로그 실행 기록', '새벽 무인 글쓰기·발행 성공/실패 이력'],
      'data/blog/search-console.json': ['가전 블로그 구글 실측', 'tech.d40m.com 글별 구글 색인 여부와 검색 노출·클릭'],
      'data/blog/english-search-console.json': ['영어 블로그 구글 실측', 'english.d40m.com 글별 구글 색인 여부와 검색 노출·클릭'],
      'data/blog/benchmarks/2026-11-28-summary.md': ['11/28 블로그 벤치마크 요약', '11/28 1회 수동 조사 · 한국 블로그 22편 말투·구조 숫자(네이버 블로그 0편, 표본 작음 · 가전 블로그 글쓰기에 연결)'],
      'data/blog/sources/old-sc-queries-2026-11-25.csv': ['옛 블로그 서치 콘솔 검색어', '이전 블로그에서 유입되던 검색어 499개 목록'],
      'data/youtube/next-episode-input.md': ['다음 기획 입력 1장', '모든 데이터를 요약해 기획 AI에게 넘기는 핵심 1장 문서'],
      'data/blog/blogs.json': ['블로그 계정·주소 설정', '운영 중인 3개 블로그(www·tech·english) 기본 정보'],
      'knowledge/workflow-map/discussions.json': ['설계 논의 과정 기록', '연결 지도 논의 과정 탭에 표시되는 안건 목록'],
      'data/keywords/pillar1-keywords.json': ['새 기둥 1 · 키워드·롱테일 입구', '네이버 연관어·월 검색량 + 구글·유튜브·네이버(로그아웃 크롬) 자동완성 통합'],
      'data/youtube/competitor-hub-v2/ledger.json': ['새 기둥 2 · 경쟁 통합 허브 대장', '분석 완료된 경쟁 영상 목록 (영상을 누르면 3덩어리 7영역 상세 분석본이 바로 열립니다)'],
      'data/youtube/competitor-hub-v2/items': ['새 기둥 2 · 경쟁 영상 분석본 폴더', '거짓 인용 대조 통과·원본 폐기 후 보존된 영상별 7영역 분석본'],
      'data/youtube/competitor-hub-v2/audience-needs.json': ['시청자 댓글 고민 (원문 확인분)', '경쟁 영상 댓글에서 원문을 확인한 시청자 질문·막힘 모음 (12/03 옛 고민 순위에서 이관)'],
    };

    const KEY_KO = {
      title: '제목', videoId: '영상 ID', publishedAt: '공개일', scheduledAt: '예약일', updatedAt: '갱신 시각',
      collectedAt: '수집 시각', syncedAt: '동기화 시각', finishedAt: '완료 시각', date: '날짜', status: '상태',
      format: '형식', views: '조회수', viewCount: '조회수', subscribers: '구독자', subscriberCount: '구독자',
      channelTitle: '채널명', channel: '채널', description: '설명', summary: '요약', url: '주소',
      thumbnail: '썸네일', tags: '태그', approved: '승인 여부', paused: '멈춤 여부', reason: '사유',
      searchVolume: '월 검색량', targetKeyword: '핵심 검색어', keyword: '검색어', cluster: '분류',
      topicId: '주제 ID', topic: '주제', name: '이름', id: 'ID', count: '개수', score: '점수',
      multiplier: '평소 대비 배수', type: '종류', language: '언어', duration: '길이', durationSec: '길이(초)',
      ctr: '클릭률', impressions: '노출수', avgViewPercentage: '평균 시청률', videos: '영상 목록',
      posts: '게시글 목록', cases: '사례 목록', sources: '출처 목록', entries: '항목 목록', items: '항목 목록',
      candidates: '후보 목록', runs: '실행 이력', pairs: '문장 짝', why: '이유',
      before: '고치기 전', after: '고친 후', note: '메모', category: '분류',
      counts: '분류 요약', tiers: '3칸 운영', crossCheck: '스튜디오 교차 검증', overrides: '수동 확정',
      keep: '유지', hold: '보류', exclude: '제외', harvest: '수확', explore: '탐색', rest: '휴식',
      method: '분류 방식', confidence: '신뢰도', tier: '운영 칸', match: '교차 판정', priorityScore: '우선 점수',
    };

    const HIDDEN_KEYS = new Set(['schemaVersion', 'uploadsPlaylist', 'channelId', 'filterVersion', 'postId', 'blogId', 'etag', 'kind', 'subscribeUrl', 'blogspot', 'videoId']);
    window.handleThumbErr = (img) => {
      if (!img) return;
      const src = String(img.getAttribute('src') || '');
      if (src.includes('maxresdefault.jpg') && !img.dataset.triedHq) {
        img.dataset.triedHq = '1';
        img.src = src.replace('maxresdefault.jpg', 'hqdefault.jpg');
        return;
      }
      img.outerHTML = '<div class="f-thumb-fallback">예약·비공개<br/>미리보기 없음</div>';
    };
    const fmtFormat = (v) => {
      const s = String(v || '').toLowerCase();
      if (s === 'shorts') return '쇼츠';
      if (s === 'longform') return '롱폼';
      return String(v || '');
    };
    const fmtStatusKo = (v) => {
      const s = String(v || '').toLowerCase();
      const map = { live: '공개됨', published: '공개됨', scheduled: '예약됨', draft: '초안', discussing: '논의 중', agreed: '합의됨', applied: '반영됨', ok: '정상', connected: '연결됨', approved: '승인됨', success: '성공', stale: '점검 필요', broken: '끊김' };
      return map[s] || String(v || '');
    };
    const labelOfKey = (k) => KEY_KO[k] || k;
    const isIsoDate = (v) => typeof v === 'string' && /^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}/.test(v);
    const fmtDate = (v) => {
      if (!isIsoDate(v)) return String(v);
      const t = Date.parse(v);
      if (!Number.isFinite(t)) return String(v);
      const k = new Date(t + 9 * 3600 * 1000);
      return k.toISOString().slice(0, 16).replace('T', ' ') + ' KST';
    };
    const fmtStatusBadge = (v) => {
      const s = String(v || '').toLowerCase();
      const label = fmtStatusKo(v);
      if (['live', 'published', 'ok', 'connected', 'agreed', 'applied', 'success', 'approved'].includes(s)) return '<span class="f-badge ok">' + esc(label) + '</span>';
      if (['scheduled', 'discussing', 'pending', 'stale'].includes(s)) return '<span class="f-badge warn">' + esc(label) + '</span>';
      return '<span class="f-badge">' + esc(label) + '</span>';
    };
    const fmtVal = (v) => {
      if (v === null || v === undefined || v === '') return '<span style="color:#94a3b8;">없음</span>';
      if (typeof v === 'boolean') return v ? '예' : '아니오';
      if (typeof v === 'number') return v.toLocaleString('ko-KR');
      if (typeof v === 'string') {
        if (isIsoDate(v)) return esc(fmtDate(v));
        if (/^https?:\\/\\//.test(v)) return '<a href="' + esc(v) + '" target="_blank" rel="noopener">링크 열기 ↗</a>';
        if (v.length > 130) {
          return esc(v.slice(0, 110)) + '… <details class="f-more"><summary>전체 글 보기</summary><div style="white-space:pre-wrap;margin-top:4px;">' + esc(v) + '</div></details>';
        }
        return esc(v);
      }
      if (Array.isArray(v)) {
        if (v.length === 0) return '<span style="color:#94a3b8;">0개</span>';
        if (v.every((x) => typeof x !== 'object' || x === null)) {
          const joined = v.slice(0, 8).map((x) => String(x)).join(', ');
          return esc(joined) + (v.length > 8 ? ' 외 ' + (v.length - 8) + '개' : '');
        }
        return '항목 ' + v.length + '개';
      }
      const keys = Object.keys(v);
      return keys.slice(0, 4).map((k) => labelOfKey(k) + ': ' + (typeof v[k] === 'object' ? '…' : String(v[k]))).join(' · ');
    };

    function renderObjectRows(obj, skipKeys = HIDDEN_KEYS) {
      const entries = Object.entries(obj || {}).filter(([k]) => !skipKeys.has(k));
      if (!entries.length) return '';
      return '<table class="f-table">' + entries.map(([k, v]) => '<tr><th>' + esc(labelOfKey(k)) + '</th><td>' + fmtVal(v) + '</td></tr>').join('') + '</table>';
    }

    function renderVideoCards(videos, limit = 20) {
      const list = videos.slice(0, limit);
      const html = list.map((v) => {
        const thumb = v.thumbnail ? '<img class="f-thumb" src="' + esc(v.thumbnail) + '" alt="" loading="lazy" onerror="window.handleThumbErr(this)" />' : '<div class="f-thumb-fallback">미리보기<br/>없음</div>';
        const badges = [
          v.format ? '<span class="f-badge">' + esc(fmtFormat(v.format)) + '</span>' : '',
          v.status ? fmtStatusBadge(v.status) : '',
          v.publishedAt ? '<span class="f-badge">' + esc(fmtDate(v.publishedAt)) + '</span>' : '',
        ].filter(Boolean).join('');
        const stats = [
          v.viewCount != null ? '조회 ' + Number(v.viewCount).toLocaleString('ko-KR') + '회' : '',
          v.views != null ? '조회 ' + Number(v.views).toLocaleString('ko-KR') + '회' : '',
        ].filter(Boolean).join(' · ');
        const desc = v.description
          ? '<details class="f-more"><summary>영상 설명 펼치기</summary><div style="white-space:pre-wrap;margin-top:4px;">' + esc(v.description) + '</div></details>'
          : '';
        return '<div class="f-card"><div class="f-card-top">' + thumb + '<div style="flex:1;min-width:0;"><div class="f-title">' + esc(v.title || '제목 없음') + '</div><div class="f-badges">' + badges + '</div>' + (stats ? '<div style="font-size:12px;color:#475569;">' + esc(stats) + '</div>' : '') + desc + '</div></div></div>';
      }).join('');
      const more = videos.length > limit ? '<div style="text-align:center;margin:8px 0;"><button class="btn-light" data-more-limit="' + (limit + 20) + '">나머지 더 보기 (' + (videos.length - limit) + '개 남음)</button></div>' : '';
      return html + more;
    }

    function renderArrayCards(arr, limit = 20) {
      const list = arr.slice(0, limit);
      const html = list.map((item, idx) => {
        if (item === null || typeof item !== 'object') {
          return '<div class="f-card"><b>#' + (idx + 1) + '</b> ' + fmtVal(item) + '</div>';
        }
        const title = item.title || item.name || item.topic || item.keyword || item.targetKeyword || item.question || item.id || item.topicId || ('항목 #' + (idx + 1));
        const thumbUrl = typeof item.thumbnail === 'string' ? item.thumbnail : (item.hero && item.hero.url ? item.hero.url : '');
        const thumb = thumbUrl ? '<img class="f-thumb" src="' + esc(thumbUrl) + '" alt="" loading="lazy" onerror="window.handleThumbErr(this)" />' : '';
        const badges = [
          item.format ? '<span class="f-badge">' + esc(fmtFormat(item.format)) + '</span>' : '',
          item.status ? fmtStatusBadge(item.status) : '',
          item.approved === true ? '<span class="f-badge ok">승인됨</span>' : item.approved === false ? '<span class="f-badge warn">승인 대기</span>' : '',
          item.date ? '<span class="f-badge">' + esc(item.date) + '</span>' : '',
          item.publishedAt ? '<span class="f-badge">' + esc(fmtDate(item.publishedAt)) + '</span>' : '',
          item.scheduledAt ? '<span class="f-badge warn">예약 ' + esc(fmtDate(item.scheduledAt)) + '</span>' : '',
        ].filter(Boolean).join('');
        const skip = new Set([...HIDDEN_KEYS, 'title', 'name', 'thumbnail', 'hero', 'status', 'format', 'approved', 'date', 'publishedAt', 'scheduledAt']);
        const entries = Object.entries(item).filter(([k]) => !skip.has(k));
        const headEntries = entries.slice(0, 6);
        const tailEntries = entries.slice(6);
        const headTable = headEntries.length ? '<table class="f-table">' + headEntries.map(([k, v]) => '<tr><th>' + esc(labelOfKey(k)) + '</th><td>' + fmtVal(v) + '</td></tr>').join('') + '</table>' : '';
        const tailHtml = tailEntries.length ? '<details class="f-more"><summary>세부 항목 ' + tailEntries.length + '개 더 보기</summary><table class="f-table">' + tailEntries.map(([k, v]) => '<tr><th>' + esc(labelOfKey(k)) + '</th><td>' + fmtVal(v) + '</td></tr>').join('') + '</table></details>' : '';
        return '<div class="f-card"><div class="f-card-top">' + thumb + '<div style="flex:1;min-width:0;"><div class="f-title">' + esc(title) + '</div><div class="f-badges">' + badges + '</div>' + headTable + tailHtml + '</div></div></div>';
      }).join('');
      const more = arr.length > limit ? '<div style="text-align:center;margin:8px 0;"><button class="btn-light" data-more-limit="' + (limit + 20) + '">나머지 더 보기 (' + (arr.length - limit) + '개 남음)</button></div>' : '';
      return html + more;
    }

    function renderFriendlyJson(relPath, data, summary, limit = 20) {
      const kpis = [];
      if (summary && summary.count != null) kpis.push('총 ' + Number(summary.count).toLocaleString('ko-KR') + '건');
      if (summary && summary.updatedAt) kpis.push('갱신 ' + fmtDate(summary.updatedAt));
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        if (data.title || data.channelTitle) kpis.push(String(data.channelTitle || data.title));
        if (Array.isArray(data.videos)) {
          const shorts = data.videos.filter((v) => String(v.format || '').toLowerCase() === 'shorts').length;
          const longf = data.videos.length - shorts;
          kpis.push('쇼츠 ' + shorts + ' · 롱폼 ' + longf);
        }
      }
      const kpiHtml = kpis.length ? '<div class="friendly-kpis">' + kpis.map((x) => '<span class="kpi-pill">' + esc(x) + '</span>').join('') + '</div>' : '';

      if (relPath === 'data/keywords/pillar1-keywords.json' && data && Array.isArray(data.seeds)) {
        const usageEntries = Object.entries(data.dailyUsage || {});
        const latestUsage = usageEntries.length ? usageEntries[usageEntries.length - 1] : null;
        const p1Kpis = [
          '시드 ' + data.seeds.length + '개',
          latestUsage ? ('오늘 사용량 ' + latestUsage[1] + ' / 20 (' + latestUsage[0] + ')') : null,
          data.updatedAt ? ('갱신 ' + fmtDate(data.updatedAt)) : null,
        ].filter(Boolean);
        const seedCards = data.seeds.map((s) => {
          const ac = s.autocompleteCounts || {};
          const ltRows = (s.longtails || []).map((lt) => {
            const vol = lt.volume && lt.volume.total != null ? Number(lt.volume.total).toLocaleString('ko-KR') + (lt.volume.lowerBound ? '+' : '') : '미조회';
            const srcBadges = (lt.sources || []).map((src) => '<span class="f-badge">' + esc(src) + '</span>').join(' ');
            return '<tr><td><b>' + esc(lt.text) + '</b></td><td>' + esc(lt.wordCount || '') + '어절</td><td>' + srcBadges + '</td><td>' + esc(vol) + '</td><td>' + esc((lt.volume && lt.volume.compIdx) || '-') + '</td></tr>';
          }).join('');
          const relRows = (s.naverRelatedTop || []).slice(0, 15).map((r) => '<tr><td>' + esc(r.keyword) + '</td><td>' + Number(r.total || 0).toLocaleString('ko-KR') + '</td><td>' + esc(r.compIdx || '-') + '</td></tr>').join('');
          return '<div class="f-card">'
            + '<div class="f-title">' + esc(s.seed) + '</div>'
            + '<div class="f-badges"><span class="f-badge ok">' + esc(s.tag || '유튜브') + '</span>'
            + '<span class="f-badge">구글 ' + Number(ac.google || 0) + '</span>'
            + '<span class="f-badge">유튜브 ' + Number(ac.youtube || 0) + '</span>'
            + '<span class="f-badge">네이버 ' + Number(ac.naver || 0) + '</span></div>'
            + (ltRows ? '<table class="f-table"><tr><th>롱테일 검색어</th><th>어절</th><th>출처</th><th>월 검색량</th><th>경쟁</th></tr>' + ltRows + '</table>' : '<div>롱테일 후보 없음</div>')
            + (relRows ? '<details class="f-more"><summary>네이버 연관어 상위 ' + Math.min(15, (s.naverRelatedTop || []).length) + '개 보기</summary><table class="f-table"><tr><th>연관어</th><th>월 검색량</th><th>경쟁</th></tr>' + relRows + '</table></details>' : '')
            + '</div>';
        }).join('');
        return '<div class="friendly-kpis">' + p1Kpis.map((x) => '<span class="kpi-pill">' + esc(x) + '</span>').join('') + '</div>' + (seedCards || '<div class="f-card">수집된 시드가 없습니다.</div>');
      }

      if (relPath === 'data/youtube/competitor-hub-v2/ledger.json' && data && data.entries && !Array.isArray(data.entries)) {
        const list = Object.entries(data.entries).map(([vid, e]) => ({videoId: vid, ...e}));
        const longCnt = list.filter((x) => x.format === '롱폼').length;
        const shortCnt = list.filter((x) => x.format === '쇼츠').length;
        const adCnt = list.filter((x) => x.adTier === 'excluded-ad').length;
        const hKpis = ['총 ' + list.length + '편', '롱폼 ' + longCnt + ' · 쇼츠 ' + shortCnt, '광고 제외 ' + adCnt + '편', data.updatedAt ? ('갱신 ' + fmtDate(data.updatedAt)) : null].filter(Boolean);
        const cards = list.map((it) => {
          const ratioText = it.outlierRatio != null ? (Number(it.outlierRatio) + '배') : '배수 보류';
          const isAd = it.adTier === 'excluded-ad';
          const openBtn = !isAd
            ? '<div style="margin-top:8px;"><button class="btn-light" data-open-file="data/youtube/competitor-hub-v2/items/' + esc(it.videoId) + '.json">📄 7영역 상세 분석 열기 →</button></div>'
            : '';
          return '<div class="f-card">'
            + '<div class="f-title">' + esc(it.videoId) + ' · ' + esc(it.matchedKeyword || '') + '</div>'
            + '<div class="f-badges"><span class="f-badge">' + esc(it.format || '-') + '</span>'
            + '<span class="f-badge ' + (it.outlierRatio != null ? 'ok' : '') + '">' + esc(ratioText) + '</span>'
            + '<span class="f-badge ' + (isAd ? 'bad' : 'ok') + '">' + esc(it.adTier || 'clean') + '</span></div>'
            + (it.analyzedAt ? '<div style="font-size:11px;color:#64748b;">분석 시각: ' + esc(fmtDate(it.analyzedAt)) + '</div>' : '')
            + openBtn
            + '</div>';
        }).join('');
        return '<div class="friendly-kpis">' + hKpis.map((x) => '<span class="kpi-pill">' + esc(x) + '</span>').join('') + '</div>' + (cards || '<div class="f-card">분석된 영상이 없습니다.</div>');
      }

      if (relPath.indexOf('data/youtube/competitor-hub-v2/items/') === 0 && data && typeof data === 'object') {
        const st = data.stats || {};
        const rt = data.ratio || {};
        const fs = data.filterStats || {};
        const dr = fs.droppedByRule || {};
        const qv = data.quoteVerification || {};
        const an = data.analysis || {};
        const backBtn = '<div style="margin-bottom:8px;"><button class="btn-light" data-open-file="data/youtube/competitor-hub-v2/ledger.json">← 경쟁 허브 대장으로 돌아가기</button></div>';
        const topKpis = [
          data.format || '-',
          rt.outlierRatio != null ? (rt.outlierRatio + '배') : ('배수 보류(' + (rt.ratioReason || '표본 부족') + ')'),
          '조회 ' + Number(st.viewCount || 0).toLocaleString('ko-KR'),
          '댓글 ' + (fs.rawCount || 0) + '→' + (fs.keptCount || 0),
          '인용 ' + (qv.verified || 0) + '/' + (qv.total || 0) + ' (' + (qv.passRate ?? 100) + '%)',
          data.rawPurged ? '원본 폐기 완료' : '원본 확인 필요',
        ];
        const metaCard = '<div class="f-card">'
          + '<div class="f-title">' + esc(data.title || data.videoId) + '</div>'
          + '<table class="f-table">'
          + '<tr><th>채널 / 키워드</th><td>' + esc(data.channelTitle || '-') + ' · ' + esc(data.matchedKeyword || '-') + '</td></tr>'
          + '<tr><th>댓글 5종 필터</th><td>원본 ' + (fs.rawCount || 0) + '개 → 통과 ' + (fs.keptCount || 0) + '개 (단답 ' + (dr.tooShort || 0) + ', 주인/링크 ' + (dr.ownerOrLink || 0) + ', 인사/이모지 ' + (dr.praiseOrEmoji || 0) + ', 상업문의 ' + (dr.commercialInquiry || 0) + ', 음질/자막 ' + (dr.techComplaint || 0) + ')</td></tr>'
          + '</table></div>';

        const pkg = an.packaging || {};
        const pkgCard = '<div class="f-card"><div class="f-title">① 포장 분석 (제목·설명·태그)</div><table class="f-table">'
          + '<tr><th>제목 훅</th><td>' + esc((pkg.titleHook && pkg.titleHook.pattern) || '-') + (pkg.titleHook && pkg.titleHook.why ? ' — ' + esc(pkg.titleHook.why) : '') + '</td></tr>'
          + '<tr><th>설명·태그</th><td>' + esc((pkg.descriptionPattern && pkg.descriptionPattern.structure) || '-') + ' ' + esc(((pkg.descriptionPattern && pkg.descriptionPattern.tags) || []).join(' ')) + '</td></tr>'
          + '<tr><th>시너지</th><td>' + esc(pkg.synergy || '-') + '</td></tr>'
          + '</table></div>';

        const nar = an.narration || {};
        const narKeys = [['first3sHook','초반 3초 훅'],['curiosityOpenClose','호기심 열기/해소'],['causality','인과 연결'],['openLoops','오픈 루프'],['patternBreaks','전환/변주'],['viewerActions','시청자 행동 유도'],['evidenceOrAnalogy','비유·증거'],['speechAndPacing','말투·호흡 리듬'],['endingPayoff','마무리 회수']];
        const narRows = narKeys.map(([k, lbl]) => {
          const val = nar[k];
          if (!val) return '';
          const arr = Array.isArray(val) ? val : [val];
          const txt = arr.map((x) => esc(x.what || '-') + (x.quote ? '<div style="color:#0369a1;font-size:11px;margin-top:2px;">“' + esc(x.quote) + '”</div>' : '')).join('<br/>');
          return '<tr><th>' + esc(lbl) + '</th><td>' + txt + '</td></tr>';
        }).join('');
        const narCard = '<div class="f-card"><div class="f-title">② 나레이션 9축 분석</div><table class="f-table">' + narRows + '</table></div>';

        const cmt = an.comments || {};
        const cmtKeys = [['resonated','공감 포인트'],['painPoints','실제 막힘·고통'],['unanswered','미해결 질문·요청'],['rawVocabulary','시청자 날것 어휘'],['sceneToCommentLinks','장면↔댓글 연결']];
        const cmtRows = cmtKeys.map(([k, lbl]) => {
          const arr = Array.isArray(cmt[k]) ? cmt[k] : [];
          if (!arr.length) return '';
          const txt = arr.map((x) => esc(x.point || x.pain || x.question || x.word || x.cause || '-') + (x.reaction ? ' → ' + esc(x.reaction) : '') + (x.quote ? '<div style="color:#047857;font-size:11px;margin-top:2px;">“' + esc(x.quote) + '”</div>' : '')).join('<hr style="border:0;border-top:1px dashed #e2e8f0;margin:4px 0;"/>');
          return '<tr><th>' + esc(lbl) + '</th><td>' + txt + '</td></tr>';
        }).join('');
        const cmtCard = '<div class="f-card"><div class="f-title">③ 댓글 5축 분석</div><table class="f-table">' + (cmtRows || '<tr><td>추출된 항목 없음</td></tr>') + '</table></div>';

        return backBtn + '<div class="friendly-kpis">' + topKpis.map((x) => '<span class="kpi-pill">' + esc(x) + '</span>').join('') + '</div>' + metaCard + pkgCard + narCard + cmtCard;
      }

      if (Array.isArray(data)) {
        return kpiHtml + (data.length ? renderArrayCards(data, limit) : '<div class="f-card">비어 있는 목록입니다.</div>');
      }
      if (data && typeof data === 'object') {
        if (Array.isArray(data.videos)) {
          const topScalar = Object.entries(data).filter(([k, v]) => !HIDDEN_KEYS.has(k) && k !== 'syncedAt' && (v === null || typeof v !== 'object'));
          const topHtml = topScalar.length ? '<div class="f-card">' + renderObjectRows(Object.fromEntries(topScalar)) + '</div>' : '';
          return kpiHtml + topHtml + renderVideoCards(data.videos, limit);
        }
        const arrayKey = ['posts', 'cases', 'sources', 'entries', 'items', 'candidates', 'runs', 'pairs', 'topics', 'channels'].find((k) => Array.isArray(data[k]));
        if (arrayKey) {
          const topScalar = Object.entries(data).filter(([k, v]) => k !== arrayKey && !HIDDEN_KEYS.has(k) && (v === null || typeof v !== 'object'));
          const topHtml = topScalar.length ? '<div class="f-card">' + renderObjectRows(Object.fromEntries(topScalar)) + '</div>' : '';
          return kpiHtml + topHtml + renderArrayCards(data[arrayKey], limit);
        }
        const scalars = {};
        const nested = [];
        for (const [k, v] of Object.entries(data)) {
          if (HIDDEN_KEYS.has(k)) continue;
          if (v !== null && typeof v === 'object') nested.push([k, v]);
          else scalars[k] = v;
        }
        let out = kpiHtml;
        if (Object.keys(scalars).length) out += '<div class="f-card">' + renderObjectRows(scalars) + '</div>';
        for (const [k, v] of nested) {
          out += '<div class="f-card"><div class="f-title">' + esc(labelOfKey(k)) + '</div>' + (Array.isArray(v) ? renderArrayCards(v, 10) : renderObjectRows(v)) + '</div>';
        }
        return out;
      }
      return kpiHtml + '<div class="f-card">' + fmtVal(data) + '</div>';
    }

    function renderJsonNode(val, key, depth) {
      if (val === null || typeof val !== 'object') {
        return '<div class="json-leaf">' + (key !== null ? '<b>' + esc(key) + ':</b> ' : '') + esc(JSON.stringify(val)) + '</div>';
      }
      const isArr = Array.isArray(val);
      const entries = isArr ? val.map((v, i) => [i, v]) : Object.entries(val);
      const label = (key !== null ? '<b>' + esc(key) + '</b> ' : '') + (isArr ? '[항목 ' + entries.length + '개]' : '{키 ' + entries.length + '개}');
      const openAttr = depth < 2 ? ' open' : '';
      return '<details' + openAttr + '><summary>' + label + '</summary>'
        + entries.slice(0, 80).map(([k, v]) => renderJsonNode(v, k, depth + 1)).join('')
        + (entries.length > 80 ? '<div class="json-leaf">… 외 ' + (entries.length - 80) + '개 생략</div>' : '')
        + '</details>';
    }

    function mountJsonDrawer(relPath, info) {
      const meta = relPath.indexOf('data/youtube/competitor-hub-v2/items/') === 0
        ? ['경쟁 영상 7영역 분석본', '거짓 인용 대조를 통과하고 원본이 폐기된 상세 분석본']
        : (FILE_TITLES[relPath] || [relPath.split('/').pop(), '데이터 파일 요약 보기']);
      let mode = 'friendly';
      let limit = 20;
      const draw = () => {
        drawerBody.innerHTML =
          '<div class="json-summary">'
          + '<div style="font-weight:700;font-size:14px;color:#0f172a;margin-bottom:2px;">' + esc(meta[0]) + '</div>'
          + '<div style="color:#475569;margin-bottom:8px;">' + esc(meta[1]) + '</div>'
          + '<div class="json-toolbar">'
          + '<div class="json-view-btns">'
          + '<button class="btn-light' + (mode === 'friendly' ? ' active' : '') + '" id="btn-json-friendly">✨ 쉽게 보기</button>'
          + '<button class="btn-light' + (mode === 'raw' ? ' active' : '') + '" id="btn-json-raw">{} 원본 JSON 보기</button>'
          + '</div>'
          + '</div>'
          + '</div>'
          + '<div id="json-content-slot">'
          + (mode === 'friendly'
            ? renderFriendlyJson(relPath, info.data, info.summary, limit)
            : '<div class="json-tree">' + renderJsonNode(info.data, null, 0) + '</div>')
          + '</div>';
        document.getElementById('btn-json-friendly').onclick = () => { mode = 'friendly'; draw(); };
        document.getElementById('btn-json-raw').onclick = () => { mode = 'raw'; draw(); };
        drawerBody.querySelectorAll('[data-more-limit]').forEach((b) => {
          b.onclick = () => { limit = Number(b.dataset.moreLimit) || 40; draw(); };
        });
        drawerBody.querySelectorAll('[data-open-file]').forEach((b) => {
          b.onclick = () => openFilePreview(b.dataset.openFile);
        });
      };
      draw();
    }

    async function parseJsonResponse(res) {
      const raw = await res.text();
      try {
        return JSON.parse(raw);
      } catch {
        if (/^\s*<!doctype|^\s*<html/i.test(raw)) {
          throw new Error('대시보드 서버(포트 3001)가 옛 버전이거나 HTML을 돌려주었습니다. 서버를 재시작한 뒤 Ctrl+Shift+R로 새로고침해 주세요.');
        }
        throw new Error('서버 응답이 올바른 JSON이 아닙니다 (HTTP ' + res.status + ').');
      }
    }

    async function openFilePreview(relPath) {
      drawer.classList.add('open');
      drawerTitle.textContent = relPath;
      drawerBody.innerHTML = '불러오는 중...';
      if (location.protocol === 'file:') {
        drawerBody.innerHTML = '<div class="json-summary"><b>파일 미리보기는 대시보드 서버에서 열 때 작동합니다.</b><br/><br/><a href="http://localhost:3001/workflow-map" target="_blank">http://localhost:3001/workflow-map 에서 열기</a></div>';
        return;
      }
      try {
        const res = await fetch('/api/workflow-map/file?path=' + encodeURIComponent(relPath), {cache: 'no-store'});
        const info = await parseJsonResponse(res);
        if (!res.ok) { drawerBody.innerHTML = '<div style="color:#dc2626">' + esc(info.error || '열 수 없음') + '</div>'; return; }
        if (info.kind === 'markdown') {
          const html = window.marked ? window.marked.parse(info.content || '') : '<pre>' + esc(info.content) + '</pre>';
          drawerBody.innerHTML = '<div class="json-summary">문서 미리보기 · ' + info.lines + '줄</div><div class="md-preview">' + html + '</div>';
        } else if (info.kind === 'json') {
          mountJsonDrawer(relPath, info);
        } else if (info.kind === 'dir') {
          drawerBody.innerHTML = '<div class="json-summary">폴더 안 파일 ' + info.entries.length + '개 (누르면 바로 열림)</div>'
            + info.entries.map((e) => '<button class="dir-item" data-path="' + esc(e.path) + '">' + (e.isDir ? '📁 ' : '📄 ') + esc(e.name) + '</button>').join('');
          drawerBody.querySelectorAll('.dir-item').forEach((b) => { b.onclick = () => openFilePreview(b.dataset.path); });
        } else {
          drawerBody.innerHTML = '<div class="json-summary"><b>코드 요약:</b> ' + esc(info.description || '상단 설명 없음') + ' (' + info.lines + '줄)</div><pre style="white-space:pre-wrap;font-size:11px;background:#f8fafc;padding:8px;border-radius:6px;">' + esc(info.content) + '</pre>';
        }
      } catch (err) {
        drawerBody.innerHTML = '<div style="color:#dc2626">불러오기 실패: ' + esc(err.message) + '</div>';
      }
    }

    // 0) 논의 과정 탭 렌더링 (인라인 코멘트 + 전체 워크플로우 위치 연결선 지도)
    let redrawCurrentLinks = () => {};
    (function buildDiscussions() {
      const listEl = document.getElementById('disc-list');
      const detailEl = document.getElementById('disc-detail');
      const linkerEl = document.getElementById('disc-linker');
      const stageEl = document.getElementById('disc-mm-stage');
      if (!DATA.discussions || !DATA.discussions.length) {
        listEl.innerHTML = '';
        detailEl.innerHTML = '<div class="disc-box">현재 등록된 논의 안건이 없습니다. 큰 구조 변경 논의가 생기면 여기에 상세 설명과 마인드맵이 표시됩니다.</div>';
        if (linkerEl) linkerEl.innerHTML = '';
        return;
      }
      const savedDiscId = (() => { try { return sessionStorage.getItem('wf_active_disc'); } catch { return null; } })();
      let activeId = (savedDiscId && DATA.discussions.some((d) => d.id === savedDiscId)) ? savedDiscId : DATA.discussions[0].id;
      let editingKey = null;
      let selectedLinkItemId = (DATA.discussions[0].linkItems && DATA.discussions[0].linkItems[0] && DATA.discussions[0].linkItems[0].id) || null;
      const statusLabel = (s) => s === 'agreed' ? '🟢 합의 완료' : s === 'applied' ? '✅ 반영 완료' : '🟡 논의 중';
      const formatEasyLine = (txt) => {
        const s = String(txt || '');
        const idx = s.indexOf(':');
        if (idx > 0 && idx < 22) return '<b>' + esc(s.slice(0, idx)) + ':</b>' + esc(s.slice(idx + 1));
        return esc(s);
      };

      const saveCommentApi = async (cur, key, targetText, commentVal) => {
        if (location.protocol === 'file:') {
          alert('저장은 대시보드 서버(http://localhost:3001/workflow-map)에서 열 때 작동합니다.');
          return;
        }
        try {
          const res = await fetch('/api/workflow-map/comment', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({discussionId: cur.id, targetKey: key, targetText, comment: commentVal}),
          });
          const out = await parseJsonResponse(res);
          if (!res.ok) { alert(out.error || '저장 실패'); return; }
          cur.comments = (out.discussion && out.discussion.comments) || {};
          editingKey = null;
          render();
        } catch (err) {
          alert('저장 오류: ' + err.message);
        }
      };

      const applyDiscussionApi = async (cur, nextStatus) => {
        if (location.protocol === 'file:') {
          alert('전체 지도 자동 반영은 대시보드 서버(http://localhost:3001/workflow-map)에서 열 때 작동합니다.');
          return;
        }
        try {
          const res = await fetch('/api/workflow-map/apply', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({discussionId: cur.id, status: nextStatus}),
          });
          const out = await parseJsonResponse(res);
          if (!res.ok) { alert(out.error || '자동 반영 실패'); return; }
          location.reload();
        } catch (err) {
          alert('자동 반영 오류: ' + err.message);
        }
      };

      const renderCommentable = (cur, key, rawText, displayHtml, wrapStyle = '') => {
        const comments = cur.comments || {};
        const saved = comments[key];
        const hasCmt = Boolean(saved && saved.text);
        const isEditing = editingKey === key;
        let html = '<div class="cmt-row"' + (wrapStyle ? ' style="' + wrapStyle + '"' : '') + '>'
          + '<button class="cmt-btn' + (hasCmt ? ' has-cmt' : '') + '" data-cmt-key="' + esc(key) + '" data-cmt-text="' + esc(rawText) + '" title="눌러서 내 코멘트 달기">💬</button>'
          + '<div class="cmt-text" data-cmt-key="' + esc(key) + '" data-cmt-text="' + esc(rawText) + '">' + displayHtml + '</div>'
          + '</div>';
        if (isEditing) {
          html += '<div class="cmt-editor" data-editor-key="' + esc(key) + '">'
            + '<textarea id="cmt-input" placeholder="이 문장에 대한 생각이나 지시를 적어 주세요 (Ctrl+Enter 저장)">' + esc(hasCmt ? saved.text : '') + '</textarea>'
            + '<div class="cmt-actions">'
            + '<button class="btn-light active" id="cmt-save">저장</button>'
            + '<button class="btn-light" id="cmt-cancel">취소</button>'
            + (hasCmt ? '<button class="btn-light" id="cmt-delete" style="color:#dc2626;border-color:#fca5a5;">삭제</button>' : '')
            + '</div></div>';
        } else if (hasCmt) {
          html += '<div class="cmt-saved" data-cmt-key="' + esc(key) + '" data-cmt-text="' + esc(rawText) + '"><b>내 코멘트:</b> ' + esc(saved.text) + ' <span style="color:#64748b;font-size:11px;">(눌러서 수정)</span></div>';
        }
        return html;
      };

      const drawLinkLines = (cur) => {
        const board = document.getElementById('link-board');
        const svg = document.getElementById('link-svg');
        if (!board || !svg) return;
        const rect = board.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        svg.setAttribute('viewBox', '0 0 ' + rect.width + ' ' + rect.height);
        svg.innerHTML = '';
        const ns = 'http://www.w3.org/2000/svg';
        const drawCurve = (fromEl, toEl, color, width, dash) => {
          if (!fromEl || !toEl) return;
          const r1 = fromEl.getBoundingClientRect();
          const r2 = toEl.getBoundingClientRect();
          const x1 = r1.right - rect.left;
          const y1 = r1.top + r1.height / 2 - rect.top;
          const x2 = r2.left - rect.left;
          const y2 = r2.top + r2.height / 2 - rect.top;
          const cx = (x1 + x2) / 2;
          const path = document.createElementNS(ns, 'path');
          path.setAttribute('d', 'M ' + x1 + ' ' + y1 + ' C ' + cx + ' ' + y1 + ', ' + cx + ' ' + y2 + ', ' + x2 + ' ' + y2);
          path.setAttribute('fill', 'none');
          path.setAttribute('stroke', color);
          path.setAttribute('stroke-width', String(width));
          if (dash) path.setAttribute('stroke-dasharray', dash);
          svg.appendChild(path);
        };
        (cur.suggestedLinks || []).forEach((l) => {
          const fromEl = board.querySelector('[data-link-item="' + l.itemId + '"]');
          const toEl = board.querySelector('[data-link-stage="' + l.stageId + '"]');
          drawCurve(fromEl, toEl, '#3b82f6', 1.8, '5,4');
        });
      };

      const renderLinkMapper = (cur) => {
        if (!linkerEl) return;
        const items = cur.linkItems || [];
        if (!items.length) { linkerEl.innerHTML = ''; return; }
        if (!items.some((x) => x.id === selectedLinkItemId)) selectedLinkItemId = items[0].id;
        const aiSet = new Set((cur.suggestedLinks || []).filter((l) => l.itemId === selectedLinkItemId).map((l) => l.stageId));
        const domains = [
          ['youtube', '유튜브'],
          ['blog', '가전 블로그'],
          ['english_blog', '영어 블로그'],
          ['community', '커뮤니티'],
          ['system', '공통 안전선'],
        ];

        const leftHtml = items.map((x) =>
          '<button class="link-item-btn' + (x.id === selectedLinkItemId ? ' selected' : '') + '" data-link-item="' + esc(x.id) + '">' + esc(x.label) + '</button>'
        ).join('');
        const rightHtml = domains.map(([dom, domLabel]) => {
          const stList = DATA.stages.filter((s) => s.domain === dom);
          return '<div class="link-domain-group"><div class="link-domain-title">' + esc(domLabel) + '</div><div class="link-stage-grid">'
            + stList.map((s) => {
              const cls = aiSet.has(s.id) ? ' linked-ai' : '';
              return '<span class="link-stage-btn' + cls + '" data-link-stage="' + esc(s.id) + '">' + esc(s.code + ' ' + s.title) + '</span>';
            }).join('')
            + '</div></div>';
        }).join('');

        linkerEl.innerHTML =
          '<div class="linker-wrap">'
          + '<div class="linker-head">'
          + '<div><b style="font-size:13.5px;">🔗 전체 워크플로우 반영 위치</b> <span style="font-size:12px;color:#475569;">(왼쪽 항목을 누르면 반영되는 단계가 강조됩니다 · 논의 변경 시 자동 갱신)</span></div>'
          + '<div class="link-legend"><span><i class="legend-line legend-ai"></i>반영 위치</span></div>'
          + '</div>'
          + '<div class="link-board" id="link-board"><svg id="link-svg"></svg>'
          + '<div class="link-items-col">' + leftHtml + '</div>'
          + '<div class="link-stages-col">' + rightHtml + '</div>'
          + '</div>'
          + '</div>';

        linkerEl.querySelectorAll('[data-link-item]').forEach((b) => {
          b.onclick = () => { selectedLinkItemId = b.dataset.linkItem; renderLinkMapper(cur); };
        });
        requestAnimationFrame(() => drawLinkLines(cur));
      };

      const render = () => {
        listEl.innerHTML = DATA.discussions.map((d) => {
          const cmtCnt = Object.keys(d.comments || {}).length;
          const decCnt = Array.isArray(d.decisions) ? d.decisions.length : 0;
          const badges = (cmtCnt ? ' · 💬 ' + cmtCnt : '') + (decCnt ? ' · ✅ ' + decCnt : '');
          return '<button class="disc-pill' + (d.id === activeId ? ' active' : '') + '" data-disc="' + esc(d.id) + '">'
            + '<div class="disc-pill-meta">' + statusLabel(d.status) + ' · ' + esc(d.date) + badges + '</div>'
            + '<div class="disc-pill-title">' + esc(d.title) + '</div>'
            + '</button>';
        }).join('');
        const cur = DATA.discussions.find((d) => d.id === activeId) || DATA.discussions[0];
        redrawCurrentLinks = () => drawLinkLines(cur);
        const fileChips = (cur.relatedFiles || []).map((f) =>
          '<button class="chip data" data-path="' + esc(f.path) + '">' + esc(f.label || f.path) + '</button>'
        ).join('');
        const applyBtnHtml = cur.status !== 'applied'
          ? '<button class="btn-light active" id="btn-disc-apply">✅ 논의 완료 · 전체 지도 자동 반영</button>'
          : '<button class="btn-light" id="btn-disc-resync">🔄 전체 지도 다시 동기화</button>';
        const decisions = Array.isArray(cur.decisions) ? cur.decisions : [];
        const decisionsBodyHtml = decisions.length
          ? decisions.map((d, i) => {
            const text = typeof d === 'string' ? d : [d?.date, d?.text].filter(Boolean).join(' · ');
            return renderCommentable(cur, 'decisions.' + i, text, '<b>' + (i + 1) + '.</b> ' + formatEasyLine(text), 'margin-bottom:4px;');
          }).join('')
          : '<div class="disc-decisions-empty">아직 확정된 결정이 없습니다. 의논해서 합의된 내용이 여기 차례대로 모입니다.</div>';
        detailEl.innerHTML =
          '<div class="disc-box" style="margin-bottom:8px;background:#fff;border-color:#cbd5e1;">'
          + '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;">'
          + '<div style="font-weight:700;font-size:14px;">' + statusLabel(cur.status) + ' · ' + esc(cur.title) + '</div>'
          + '<div style="display:flex;align-items:center;gap:8px;"><span id="disc-sync-note" style="font-size:11.5px;color:#16a34a;"></span>' + applyBtnHtml + '</div>'
          + '</div>'
          + renderCommentable(cur, 'summary', cur.summary, '<span style="color:#334155;">' + esc(cur.summary) + '</span>')
          + (fileChips ? '<div class="chips" style="margin-top:6px;">' + fileChips + '</div>' : '')
          + '</div>'
          + '<div class="disc-decisions-box">'
          + '<h4>✅ 확정된 결정 <span style="font-size:11.5px;font-weight:500;color:#166534;">(' + decisions.length + '건 · 논의가 끝나면 공식 결정문으로 저장)</span></h4>'
          + decisionsBodyHtml
          + '</div>'
          + '<div class="disc-detail-grid">'
          + '<div class="disc-box"><h4>' + renderCommentable(cur, 'box.why', '① 왜 논의하나요?', '① 왜 논의하나요?') + '</h4>'
          + renderCommentable(cur, 'why', cur.why, esc(cur.why)) + '</div>'
          + '<div class="disc-box"><h4>' + renderCommentable(cur, 'box.currentAndGaps', '② 지금 상태와 빈 곳', '② 지금 상태와 빈 곳') + '</h4>'
          + (cur.currentAndGaps || []).map((x, i) => renderCommentable(cur, 'currentAndGaps.' + i, x, '• ' + formatEasyLine(x), 'margin-bottom:3px;')).join('') + '</div>'
          + '<div class="disc-box"><h4>' + renderCommentable(cur, 'box.proposal', '③ 어떻게 바꾸자는 건가요?', '③ 어떻게 바꾸자는 건가요?') + '</h4>'
          + (cur.proposal || []).map((x, i) => renderCommentable(cur, 'proposal.' + i, x, '• ' + formatEasyLine(x), 'margin-bottom:3px;')).join('') + '</div>'
          + '<div class="disc-box"><h4>' + renderCommentable(cur, 'box.tradeoffs', '④ 주의할 점·안전장치', '④ 주의할 점·안전장치') + '</h4>'
          + (cur.tradeoffs || []).map((x, i) => renderCommentable(cur, 'tradeoffs.' + i, x, '• ' + formatEasyLine(x), 'margin-bottom:3px;')).join('') + '</div>'
          + '</div>';
        stageEl.querySelectorAll('.disc-mm-slot').forEach((slot) => {
          slot.classList.toggle('active', slot.dataset.discId === cur.id);
        });
        listEl.querySelectorAll('.disc-pill').forEach((b) => {
          b.onclick = () => {
            activeId = b.dataset.disc;
            editingKey = null;
            try { sessionStorage.setItem('wf_active_disc', activeId); } catch {}
            render();
          };
        });
        detailEl.querySelectorAll('button.chip[data-path]').forEach((b) => {
          b.onclick = () => openFilePreview(b.dataset.path);
        });
        detailEl.querySelectorAll('[data-cmt-key]').forEach((el) => {
          el.onclick = (e) => {
            e.stopPropagation();
            const k = el.dataset.cmtKey;
            editingKey = editingKey === k ? null : k;
            render();
          };
        });
        const editorInput = document.getElementById('cmt-input');
        if (editorInput) {
          editorInput.focus();
          const curTxt = detailEl.querySelector('[data-cmt-key="' + editingKey + '"]')?.dataset?.cmtText || '';
          editorInput.onkeydown = (e) => {
            if (e.ctrlKey && e.key === 'Enter') saveCommentApi(cur, editingKey, curTxt, editorInput.value);
          };
          const saveBtn = document.getElementById('cmt-save');
          const cancelBtn = document.getElementById('cmt-cancel');
          const delBtn = document.getElementById('cmt-delete');
          if (saveBtn) saveBtn.onclick = () => saveCommentApi(cur, editingKey, curTxt, editorInput.value);
          if (cancelBtn) cancelBtn.onclick = () => { editingKey = null; render(); };
          if (delBtn) delBtn.onclick = () => saveCommentApi(cur, editingKey, curTxt, '');
        }
        const applyBtn = document.getElementById('btn-disc-apply');
        if (applyBtn) applyBtn.onclick = () => applyDiscussionApi(cur, 'applied');
        const resyncBtn = document.getElementById('btn-disc-resync');
        if (resyncBtn) resyncBtn.onclick = () => applyDiscussionApi(cur, cur.status || 'applied');
        renderLinkMapper(cur);
      };
      render();
      window.addEventListener('resize', () => requestAnimationFrame(() => redrawCurrentLinks()));
      if (location.protocol !== 'file:') {
        fetch('/api/workflow-map/discussions')
          .then((r) => r.ok ? r.json() : null)
          .then((res) => {
            if (res && Array.isArray(res.discussions) && res.discussions.length) {
              DATA.discussions = res.discussions;
              render();
            }
          })
          .catch(() => {});
      }
    })();

    // 1) 카드 보드 렌더링 (5열)
    (function buildCards() {
      const cols = [
        ['youtube', '유튜브 흐름 (Y1~Y6 + 3대 검수)'],
        ['blog', '가전 블로그 (B1~B4 + 2중 검수)'],
        ['english_blog', '영어 블로그 (E1~E3 + 2중 검수)'],
        ['community', '커뮤니티 흐름 (C1~C2 + 검수)'],
        ['system', '공통 시스템 안전선 (S-검수)'],
      ];
      const board = document.getElementById('cards-board');
      board.innerHTML = cols.map(([dom, title]) => {
        const items = DATA.stages.filter((s) => s.domain === dom);
        return '<div class="col"><h3>' + esc(title) + '</h3>' + items.map((s) => {
          const cls = s.status !== 'ok' ? s.status : s.kind;
          const badge = s.status === 'broken' ? '🔴 끊김' : s.status === 'stale' ? '🟠 점검' : '🟢 정상';
          const chipHtml = [
            ...s.skills.map((x) => '<button class="chip skill" data-path="' + esc(x.path) + '">스킬: ' + esc(x.label) + '</button>'),
            ...s.scripts.map((x) => '<button class="chip tool" data-path="' + esc(x.path) + '">도구: ' + esc(x.label) + '</button>'),
            ...s.dataInputs.map((x) => '<button class="chip data" data-path="' + esc(x.path) + '">입력: ' + esc(x.label) + '</button>'),
            ...s.dataOutputs.map((x) => '<button class="chip data" data-path="' + esc(x.path) + '">출력: ' + esc(x.label) + '</button>'),
            ...s.refsAndRules.map((x) => '<button class="chip rule" data-path="' + esc(x.path) + '">규칙: ' + esc(x.label) + '</button>'),
          ].join('');
          const checksHtml = s.checks && s.checks.length
            ? '<ul class="checklist">' + s.checks.map((c) => '<li>' + esc(c) + '</li>').join('') + '</ul>' : '';
          const notesHtml = s.appliedNotes && s.appliedNotes.length
            ? '<div class="applied-notes">' + s.appliedNotes.map((n) => {
                const stBadge = n.state === 'active' ? '🟢 가동' : n.state === 'pending' ? '🟠 대기' : '🟡 예정';
                const clsNote = n.state === 'active' ? 'active' : n.state === 'pending' ? 'pending' : 'planned';
                return '<div class="applied-note-item ' + clsNote + '"><b>' + stBadge + '</b> ' + esc(n.label)
                  + (n.note ? '<div style="color:#475569;margin-top:1px;">' + esc(n.note) + '</div>' : '') + '</div>';
              }).join('') + '</div>' : '';
          return '<div class="card ' + cls + '"><div class="card-head"><span>' + esc(s.code + ' ' + s.title) + '</span><span>' + badge + '</span></div>'
            + '<div class="card-meta"><b>언제:</b> ' + esc(s.when) + '<br/><b>승인:</b> ' + esc(s.approval) + '</div>'
            + checksHtml + '<div class="chips">' + chipHtml + '</div>' + notesHtml + '</div>';
        }).join('') + '</div>';
      }).join('');
      const orphans = document.getElementById('cards-orphans');
      const disRefs = DATA.refs.filter((r) => r.status !== 'connected');
      orphans.innerHTML = '<div class="col"><h3>🔴 미연결·주의 구역 (참고자료 ' + disRefs.length + ' · 미참조 도구 ' + DATA.dormantScripts.length + ')</h3><div class="chips">'
        + disRefs.map((r) => '<button class="chip rule" data-path="' + esc(r.relPath) + '">' + (r.status === 'pending-memo' ? '🟠 대기: ' : '🔴 미연결: ') + esc(r.id) + '</button>').join('')
        + DATA.dormantScripts.map((d) => '<button class="chip tool" data-path="' + esc(d.file) + '">' + esc(d.file) + '</button>').join('')
        + '</div></div>';
      document.getElementById('panel-cards').querySelectorAll('button.chip[data-path]').forEach((b) => {
        b.onclick = () => openFilePreview(b.dataset.path);
      });
    })();

    // 2) 마인드맵 내 파일 경로 · 한글 개념 클릭 → 미리보기 서랍 (논의·시너지·전체 지도 공통)
    const NODE_PREVIEW_RULES = [
      ['기둥 1', 'data/keywords/pillar1-keywords.json'],
      ['키워드·롱테일', 'data/keywords/pillar1-keywords.json'],
      ['기둥 2', 'data/youtube/competitor-hub-v2/ledger.json'],
      ['경쟁 통합', 'data/youtube/competitor-hub-v2/ledger.json'],
      ['2-②', 'data/youtube/competitor-hub-v2/ledger.json'],
      ['무손상 1회 실전 시험', 'output/pilot-v2/trial-summary.md'],
      ['영어 블로그 구글 서치 콘솔', 'data/blog/english-search-console.json'],
      ['영어 서치 콘솔', 'data/blog/english-search-console.json'],
      ['리디렉션', 'data/blog/search-console.json'],
      ['가전 블로그 구글', 'data/blog/search-console.json'],
      ['서치 콘솔', 'data/blog/search-console.json'],
      ['옛 블로그 검색어', 'data/blog/sources/old-sc-queries-2026-11-25.csv'],
      ['옛 서치 콘솔', 'data/blog/sources/old-sc-queries-2026-11-25.csv'],
      ['상위 글 빈틈', 'data/blog/benchmarks/2026-11-28-summary.md'],
      ['빈틈 벤치마킹', 'data/blog/benchmarks/2026-11-28-summary.md'],
      ['벤치마킹', 'data/blog/benchmarks/2026-11-28-summary.md'],
      ['벤치마크', 'data/blog/benchmarks/2026-11-28-summary.md'],
      ['제조사 공식 출처', 'scripts/blog/prompts/tech-post.md'],
      ['공식 출처', 'scripts/blog/prompts/tech-post.md'],
      ['네이버 검색량', 'scripts/blog/keyword-volume.mjs'],
      ['네이버 월 검색량', 'scripts/blog/keyword-volume.mjs'],
      ['연관검색어', 'scripts/blog/keyword-volume.mjs'],
      ['시장 수요', 'data/youtube/competitor-hub-v2/ledger.json'],
      ['우리 유튜브 검색어', 'data/youtube/analytics-latest.json'],
      ['채널 검색어', 'data/youtube/analytics-latest.json'],
      ['시청자 댓글 고민', 'data/youtube/competitor-hub-v2/audience-needs.json'],
      ['댓글 고민', 'data/youtube/competitor-hub-v2/audience-needs.json'],
      ['실시간 트렌드', 'data/youtube/korean-trends.json'],
      ['해외 한국 콘텐츠', 'data/youtube/korean-trends.json'],
      ['14일 화제', 'data/youtube/korean-trends.json'],
      ['AI 3칸', 'data/keywords/pillar1-keywords.json'],
      ['키워드 3칸', 'data/keywords/pillar1-keywords.json'],
      ['서랍 A', 'data/keywords/pillar1-keywords.json'],
      ['서랍 B', 'data/keywords/pillar1-keywords.json'],
      ['4가지 통과', '.agents/skills/episode-planning/references/01-topic-and-data.md'],
      ['분류기', 'data/keywords/pillar1-keywords.json'],
      ['3원 교차', 'data/keywords/pillar1-keywords.json'],
      ['폭발 목록', 'data/youtube/competitor-hub-v2/ledger.json'],
      ['스튜디오 조사', 'data/youtube/competitor-hub-v2/ledger.json'],
      ['스튜디오 수집', 'data/youtube/competitor-hub-v2/ledger.json'],
      ['주제 검색', 'data/youtube/competitor-hub-v2/ledger.json'],
      ['합친 리포트', 'data/youtube/competitor-hub-v2/items'],
      ['경쟁 리포트', 'data/youtube/competitor-hub-v2/items'],
      ['경쟁 시너지', 'data/youtube/next-episode-input.md'],
      ['기획서', 'data/youtube/next-episode-input.md'],
      ['이웃 썸네일', 'data/youtube/packaging-cases.json'],
      ['사례집', 'data/youtube/packaging-cases.json'],
      ['영어 블로그', 'data/blog/english-posts.json'],
      ['가전 블로그', 'knowledge/playbooks/blog-operations.md'],
      ['주간 3대 경고', 'knowledge/playbooks/blog-operations.md'],
      ['커뮤니티', 'data/youtube/community-posts.json'],
      ['3대 승인', 'AGENTS.md'],
      ['개선 메모함', 'knowledge/idea-memo.md'],
    ];

    function getActiveDiscussionRelatedFiles() {
      const activePill = document.querySelector('#disc-list .disc-pill.active');
      const activeId = activePill && activePill.dataset ? activePill.dataset.disc : null;
      const cur = (DATA.discussions || []).find((d) => d.id === activeId) || (DATA.discussions || [])[0];
      return (cur && Array.isArray(cur.relatedFiles)) ? cur.relatedFiles : [];
    }

    function resolveMindmapPreviewPath(txt, relatedFiles) {
      const s = String(txt || '').trim();
      if (!s) return null;
      const pathRe = new RegExp('((?:scripts|data|knowledge|\\\\.agents|public/reference)/[^\\\\s)]+|AGENTS\\\\.md)');
      const m = s.match(pathRe);
      if (m) return m[1];
      for (const [kw, relPath] of NODE_PREVIEW_RULES) {
        if (s.includes(kw)) return relPath;
      }
      if (Array.isArray(relatedFiles)) {
        for (const f of relatedFiles) {
          if (!f || !f.path || !f.label) continue;
          const tokens = String(f.label).split(/[\\s·,/()]+/).filter((t) => t.length >= 2);
          if (tokens.some((t) => s.includes(t))) return f.path;
        }
      }
      return null;
    }

    function markClickableNodes() {
      const relatedFiles = getActiveDiscussionRelatedFiles();
      ['panel-discussion', 'panel-synergy', 'panel-mindmap'].forEach((pid) => {
        const panelEl = document.getElementById(pid);
        if (!panelEl) return;
        panelEl.querySelectorAll('foreignObject > div, foreignObject div').forEach((div) => {
          if (div.children && div.children.length > 0 && div.querySelector('div')) return;
          const resolved = resolveMindmapPreviewPath(div.textContent || '', pid === 'panel-discussion' ? relatedFiles : []);
          if (resolved) {
            div.classList.add('mm-clickable');
            div.setAttribute('title', '클릭하여 데이터 보기: ' + resolved);
          } else {
            div.classList.remove('mm-clickable');
            div.removeAttribute('title');
          }
        });
      });
    }

    ['panel-discussion', 'panel-synergy', 'panel-mindmap'].forEach((pid) => {
      const panelEl = document.getElementById(pid);
      if (!panelEl) return;
      panelEl.addEventListener('click', (e) => {
        if (e.target.closest('circle')) return;
        const target = e.target.closest('code, foreignObject, text, tspan');
        if (!target) return;
        const txt = target.textContent || '';
        const relatedFiles = pid === 'panel-discussion' ? getActiveDiscussionRelatedFiles() : [];
        const resolved = resolveMindmapPreviewPath(txt, relatedFiles);
        if (resolved) {
          e.stopPropagation();
          openFilePreview(resolved);
        }
      });
      if (typeof MutationObserver !== 'undefined') {
        const obs = new MutationObserver(() => requestAnimationFrame(markClickableNodes));
        obs.observe(panelEl, {childList: true, subtree: true});
      }
    });
    setTimeout(markClickableNodes, 400);
    setTimeout(markClickableNodes, 1200);

    // 3) 연결 관계망 그래프 (3열 SVG)
    (function buildNetwork() {
      const svg = document.getElementById('net-svg');
      const ns = 'http://www.w3.org/2000/svg';
      const el = (tag, attrs) => { const n = document.createElementNS(ns, tag); for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v); return n; };
      const uniqueFiles = new Map();
      const edges = [];
      DATA.stages.forEach((s) => {
        for (const item of [...s.dataInputs, ...s.dataOutputs]) {
          if (!uniqueFiles.has(item.path)) uniqueFiles.set(item.path, {path: item.path, label: item.label, kind: 'data'});
          edges.push([item.path, s.id]);
        }
        for (const item of [...s.skills, ...s.refsAndRules]) {
          if (!uniqueFiles.has(item.path)) uniqueFiles.set(item.path, {path: item.path, label: item.label, kind: 'rule'});
          edges.push([item.path, s.id]);
        }
      });
      const leftNodes = [...uniqueFiles.values()].filter((x) => x.kind === 'data').slice(0, 26);
      const midNodes = DATA.stages;
      const rightNodes = [...uniqueFiles.values()].filter((x) => x.kind === 'rule').slice(0, 26);
      const pos = new Map();
      leftNodes.forEach((n, i) => pos.set(n.path, {x: 30, y: 24 + i * 31, w: 230, h: 24, label: n.label, path: n.path, fill: '#dcfce7', stroke: '#16a34a'}));
      midNodes.forEach((s, i) => pos.set(s.id, {x: 470, y: 24 + i * 35, w: 250, h: 28, label: s.code + ' ' + s.title, path: s.scripts[0]?.path || '', fill: s.status === 'broken' ? '#fee2e2' : s.kind === 'gate' ? '#fef3c7' : '#dbeafe', stroke: '#2563eb'}));
      rightNodes.forEach((n, i) => pos.set(n.path, {x: 920, y: 24 + i * 31, w: 250, h: 24, label: n.label, path: n.path, fill: '#fef3c7', stroke: '#d97706'}));

      const edgeEls = [];
      edges.forEach(([from, to]) => {
        const a = pos.get(from); const b = pos.get(to);
        if (!a || !b) return;
        const x1 = a.x < b.x ? a.x + a.w : a.x;
        const x2 = a.x < b.x ? b.x : b.x + b.w;
        const line = el('line', {x1, y1: a.y + a.h / 2, x2, y2: b.y + b.h / 2, stroke: '#cbd5e1', 'stroke-width': '1.2'});
        line.dataset.a = from; line.dataset.b = to;
        svg.appendChild(line);
        edgeEls.push(line);
      });
      for (const [key, n] of pos.entries()) {
        const g = el('g', {style: 'cursor:pointer'});
        g.appendChild(el('rect', {x: n.x, y: n.y, width: n.w, height: n.h, rx: 6, fill: n.fill, stroke: n.stroke, 'stroke-width': '1.3'}));
        const t = el('text', {x: n.x + 8, y: n.y + n.h / 2 + 4, 'font-size': '11', fill: '#0f172a'});
        t.textContent = n.label.slice(0, 24);
        g.appendChild(t);
        g.onclick = () => {
          edgeEls.forEach((ln) => {
            const hit = ln.dataset.a === key || ln.dataset.b === key;
            ln.setAttribute('stroke', hit ? '#2563eb' : '#e2e8f0');
            ln.setAttribute('stroke-width', hit ? '2.4' : '1');
          });
          if (n.path) openFilePreview(n.path);
        };
        svg.appendChild(g);
      }
    })();

    // 탭 전환
    const switchTab = (tabName) => {
      document.querySelectorAll('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tabName));
      document.querySelectorAll('.panel').forEach((p) => p.classList.toggle('active', p.id === 'panel-' + tabName));
      if (tabName === 'flow') renderActiveFlow();
      if (tabName === 'dataflow') renderActiveDataFlow();
      if (tabName === 'discussion') requestAnimationFrame(() => redrawCurrentLinks());
    };
    document.querySelectorAll('.tab').forEach((btn) => {
      btn.onclick = () => switchTab(btn.dataset.tab);
    });
    const switchFlowSub = (flowId) => {
      document.querySelectorAll('.subbtn').forEach((b) => b.classList.toggle('active', b.dataset.flow === flowId));
      document.querySelectorAll('.flow-slot').forEach((s) => s.classList.toggle('active', s.id === 'flow-' + flowId));
      renderActiveFlow();
    };
    document.querySelectorAll('.subbtn[data-flow]').forEach((btn) => {
      btn.onclick = () => switchFlowSub(btn.dataset.flow);
    });
    document.querySelectorAll('.dfbtn').forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll('.dfbtn').forEach((b) => b.classList.toggle('active', b === btn));
        document.querySelectorAll('.df-slot').forEach((sl) => sl.classList.toggle('active', sl.id === 'df-' + btn.dataset.dfview));
        renderActiveDataFlow();
      };
    });
    // 데이터 흐름: 상자를 누르면 설명·정책·논의·지금 할 일
    (() => {
      const DF = DATA.dataFlow || { files: [], stages: [] };
      const byNode = {};
      DF.files.forEach((f) => { byNode[f.nodeId] = { kind: 'file', item: f }; });
      DF.stages.forEach((st) => { byNode[st.nodeId] = { kind: 'stage', item: st }; });
      const stageName = (id) => { const st = DF.stages.find((x) => x.id === id); return st ? st.code + ' ' + st.title : id; };
      const list = (arr) => arr.length ? '<ul>' + arr.map((t) => '<li>' + t + '</li>').join('') + '</ul>' : '<ul><li>없음</li></ul>';
      const statusText = { ok: '✅ 동작', stale: '🟠 오래됨', broken: '🔴 고장', none: '⚪ 아직 없음(선택)' };
      const discList = (rel) => list(rel.map((r) => esc(r.date || '') + ' ' + esc(r.title) + ' <small>(' + esc(r.status || '') + ')</small>'));
      window.dfShow = (nodeId) => {
        const hit = byNode[nodeId];
        if (!hit) return;
        const it = hit.item;
        let html = '<div class="df-box">';
        if (hit.kind === 'file') {
          drawerTitle.textContent = it.label + ' (' + it.path.split('/').filter(Boolean).pop() + ')';
          const todo = it.status === 'broken' ? '만드는 단계(' + (it.producers.map(stageName).join(', ') || '없음') + ')가 돌았는지 확인하고 고친다.'
            : it.status === 'stale' ? '자동 수집이 멈췄는지 확인하고 다시 돌린다.'
            : !it.consumers.length ? '쓰는 곳이 없다. 연결하거나 삭제 후보로 올린다.' : '할 일 없음.';
          html += '<div class="df-sec">무엇인가</div><div>' + esc(it.label) + ' — 파일: <code>' + esc(it.path) + '</code></div>';
          html += '<div class="df-sec">상태</div><div>' + statusText[it.status] + (it.ageText ? ' · 마지막 갱신 ' + esc(it.ageText) : '') + ' · 방식: ' + esc(it.mode) + '</div>';
          if (it.reasons.length) html += list(it.reasons.map(esc));
          html += '<div class="df-sec">지금 할 일</div><div>' + esc(todo) + '</div>';
          html += '<div class="df-sec">어디서 만들어지나</div>' + list(it.producers.map((id) => '<span class="df-link" data-df="S_' + id + '">' + esc(stageName(id)) + '</span>'));
          html += '<div class="df-sec">어디로 흘러가나(쓰는 곳)</div>' + list(it.consumers.map((id) => '<span class="df-link" data-df="S_' + id + '">' + esc(stageName(id)) + '</span>'));
          html += '<div class="df-sec">관련 논의</div>' + discList(it.related);
          html += '<div class="df-sec">내용 보기</div><div><span class="df-link" data-open="' + esc(it.path) + '">파일 미리보기 열기</span></div>';
        } else {
          drawerTitle.textContent = it.code + ' ' + it.title;
          const ins = DF.files.filter((f) => f.consumers.includes(it.id));
          const outs = DF.files.filter((f) => f.producers.includes(it.id));
          html += '<div class="df-sec">어떤 단계인가</div><div>' + esc(it.domainLabel) + ' · ' + esc(it.mode) + ' · ' + (statusText[it.status] || '') + '</div>';
          if (it.reasons.length) html += '<div class="df-sec">지금 문제(고칠 곳)</div>' + list(it.reasons.map(esc));
          html += '<div class="df-sec">언제 켜지나</div><div>' + esc(it.when) + '</div>';
          html += '<div class="df-sec">자동·승인 방식</div><div>' + esc(it.approval) + '</div>';
          html += '<div class="df-sec">받는 데이터</div>' + list(ins.map((f) => statusText[f.status] + ' <span class="df-link" data-df="' + f.nodeId + '">' + esc(f.label) + '</span>'));
          html += '<div class="df-sec">내보내는 데이터</div>' + list(outs.map((f) => statusText[f.status] + ' <span class="df-link" data-df="' + f.nodeId + '">' + esc(f.label) + '</span>'));
          html += '<div class="df-sec">정책·규칙 문서</div>' + list(it.rules.map((r) => '<span class="df-link" data-open="' + esc(r.path) + '">' + esc(r.label) + '</span>'));
          html += '<div class="df-sec">점검 항목</div>' + list(it.checks.map(esc));
          html += '<div class="df-sec">돌아가는 도구</div>' + list(it.scripts.map((r) => '<span class="df-link" data-open="' + esc(r.path) + '">' + esc(r.label) + '</span> <small>(' + esc(r.path.split('/').pop()) + ')</small>'));
          html += '<div class="df-sec">관련 논의</div>' + discList(it.related);
        }
        html += '</div>';
        drawerBody.innerHTML = html;
        drawer.classList.add('open');
        drawerBody.querySelectorAll('[data-df]').forEach((el) => { el.onclick = () => window.dfShow(el.dataset.df); });
        drawerBody.querySelectorAll('[data-open]').forEach((el) => { el.onclick = () => openFilePreview(el.dataset.open); });
      };
      const probBox = document.getElementById('df-problems');
      if (probBox) {
        const probs = [
          ...DF.stages.filter((x) => x.status !== 'ok').map((x) => ({ id: x.nodeId, cls: x.status === 'broken' ? '' : 'stale', text: (x.status === 'broken' ? '🔴 ' : '🟠 ') + x.code + ' ' + x.title })),
          ...DF.files.filter((f) => f.status === 'broken' || f.status === 'stale').map((f) => ({ id: f.nodeId, cls: f.status === 'broken' ? '' : 'stale', text: statusText[f.status] + ' ' + f.label })),
          ...DF.files.filter((f) => !f.consumers.length).map((f) => ({ id: f.nodeId, cls: 'unused', text: '🗑️ 쓰는 곳 없음: ' + f.label })),
        ];
        probBox.innerHTML = probs.length ? '<b style="font-size:12px;">고칠 곳:</b> ' + probs.map((p) => '<span class="df-prob ' + p.cls + '" data-df="' + p.id + '">' + esc(p.text) + '</span>').join('') : '<span style="font-size:12px;color:#2f855a;">고칠 곳 없음</span>';
        probBox.querySelectorAll('[data-df]').forEach((el) => { el.onclick = () => window.dfShow(el.dataset.df); });
      }
    })();
    const btnFlow04 = document.getElementById('btn-open-flow-04');
    if (btnFlow04) {
      btnFlow04.onclick = () => { switchTab('flow'); switchFlowSub('synergy'); };
    }
  </script>
</body>
</html>
`;
}

/**
 * 전체 워크플로우 연결 지도 9종을 생성해 knowledge/workflow-map/에 저장한다.
 */
export async function generateWorkflowMaps(projectDir, {now = new Date(), outDir = join(projectDir, 'knowledge', 'workflow-map')} = {}) {
  const state = await scanWorkflowState(projectDir, {now});
  mkdirSync(outDir, {recursive: true});

  const outputs = [
    ['README.md', renderReadme(state)],
    ['00-overview-flow.md', renderMermaidOverview(state)],
    ['01-youtube-flow.md', renderMermaidYoutube(state)],
    ['02-blog-community-flow.md', renderMermaidBlogCommunity(state)],
    ['03-rules-skills-refs-flow.md', renderMermaidRulesRefs(state)],
    ['04-research-synergy-flow.md', renderMermaidResearchSynergy(state)],
    ['05-data-flow.md', renderDataFlowDoc(state)],
    ['workflow-mindmap.mm.md', renderMindmap(state)],
    ['ai-summary.md', renderAiSummary(state)],
    ['viewer.html', renderViewerHtml(state)],
  ];

  const filesWritten = [];
  for (const [name, content] of outputs) {
    const target = join(outDir, name);
    writeFileSync(target, content, 'utf8');
    filesWritten.push(relative(projectDir, target).replace(/\\/g, '/'));
  }

  return {
    ok: state.counts.stagesBroken === 0,
    generatedAt: state.generatedAt,
    counts: state.counts,
    filesWritten,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const projectDir = dirname(dirname(fileURLToPath(import.meta.url)));
  const result = await generateWorkflowMaps(projectDir, {now: new Date()});
  console.log(JSON.stringify(result, null, 2));
}
