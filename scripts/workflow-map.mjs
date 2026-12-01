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

/** @typedef {'youtube' | 'blog' | 'community' | 'system'} WorkflowDomain */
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
      {path: 'data/youtube/market-demand.json', label: '경쟁 채널·키워드'},
      {path: 'data/youtube/packaging-case-sources.json', label: '이웃 채널 사례 출처'},
    ],
    dataOutputs: [
      {path: 'data/youtube/analytics-latest.json', label: '최신 조회·유입·검색어'},
      {path: 'data/youtube/studio-metrics.json', label: '스튜디오 28일·90일 지표'},
      {path: 'data/youtube/studio-first7d.json', label: '공개 첫 7일 노출·클릭률'},
      {path: 'data/youtube/studio-ab-tests.json', label: 'A/B 테스트 실행 목록'},
      {path: 'data/youtube/studio-research.json', label: '스튜디오 조사 우수 후보'},
      {path: 'data/youtube/korean-trends.json', label: '국내·해외 한국 화제 14일'},
      {path: 'data/youtube/packaging-cases.json', label: '썸네일·제목 사례집'},
      {path: 'data/youtube/next-episode-input.md', label: '다음 기획 입력 요약 1장'},
      {path: 'data/youtube/daily-loop.json', label: '매일 루프 실행 기록'},
    ],
    refsAndRules: [
      {path: 'knowledge/data-consumption-map.md', label: '데이터 소비 지도'},
      {path: 'knowledge/youtube-operations.md', label: '유튜브 운영 지도'},
    ],
    scripts: [
      {path: 'scripts/daily-loop.mjs', label: '매일 자동 루프'},
      {path: 'scripts/next-episode-input.mjs', label: '다음 기획 입력 생성'},
      {path: 'scripts/korean-trends.mjs', label: '트렌드 수집'},
      {path: 'scripts/collect-packaging-cases.mjs', label: '사례집 자동 수집'},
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
      {path: 'data/youtube/market-demand.json', label: '경쟁 채널·기회 점수'},
      {path: 'data/youtube/audience-dna.json', label: '시청자 댓글 고민 순위'},
      {path: 'data/youtube/korean-trends.json', label: '국내·해외 한국 화제'},
      {path: 'data/youtube/studio-research.json', label: '스튜디오 조사 후보'},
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
      {path: 'scripts/market-demand.mjs', label: '경쟁·시장 수요'},
      {path: 'scripts/pitch-log.mjs', label: '피치 기록'},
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
      {path: 'data/youtube/outlier-reports', label: '합친 아웃라이어 리포트'},
      {path: 'data/youtube/narration-fix-pairs.json', label: '대표님 고친 말 짝'},
      {path: 'data/youtube/speech-patterns.json', label: '한국어 말투 실측'},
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
      {path: 'data/youtube/speech-patterns.json', label: '말투 비교 기준'},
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
      {path: 'data/youtube/outlier-frames', label: '연출 캡처 참고', optional: true},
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
    ],
    scripts: [
      {path: 'scripts/blog/keyword-volume.mjs', label: '네이버 월 검색량 조회'},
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
    ],
    scripts: [
      {path: 'scripts/blog/write-tech-post.mjs', label: '초안 작성'},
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
      {path: 'output/blog/private/coupang-reports.json', label: '쿠팡 실적 (비공개 드라이브)', optional: true},
    ],
    refsAndRules: [
      {path: 'knowledge/playbooks/blog-operations.md', label: '색인 벽·실적 기준'},
    ],
    scripts: [
      {path: 'scripts/blog/search-console.mjs', label: '구글 서치 콘솔 수집'},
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
    id: 'C1',
    code: 'C1',
    title: '커뮤니티 퀴즈·투표·설문 초안',
    domain: 'community',
    kind: 'step',
    when: '주 2~3회 분량 커뮤니티 게시물 초안을 묶어 만들 때',
    approval: '승인 대기(approved: false) 상태로 보관함에 저장',
    skills: [],
    dataInputs: [
      {path: 'data/youtube/audience-dna.json', label: '시청자 고민 소재', optional: true},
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

  if (koreanTrendsAgeHours != null && koreanTrendsAgeHours > LIMITS.trendHours) {
    mark('Y1', 'stale', `트렌드 수집 ${Math.round(koreanTrendsAgeHours)}시간 경과 (기준 ${LIMITS.trendHours}시간)`);
  }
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

  return evaluateWorkflowState({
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
  });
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

export function renderMermaidOverview(state) {
  const header = `<!-- 자동 생성 문서: npm run workflow-map (손으로 수정하지 않음) -->\n# 00. 채널 전체 운영 큰 그림 (순서도)\n\n> 갱신: ${state.generatedAt} · 정상 ${state.counts.stagesOk} · 점검 필요 ${state.counts.stagesStale} · 끊김/멈춤 ${state.counts.stagesBroken}\n\n`;
  const lines = ['```mermaid', 'flowchart TB'];

  lines.push('  subgraph YT["유튜브 흐름 (Y1~Y6 + 3대 승인 관문)"]');
  lines.push('    direction TB');
  for (const s of WORKFLOW_STAGES.filter((x) => x.domain === 'youtube')) lines.push(stageNodeLine(s, state));
  lines.push('    Y1 --> Y2 --> Y3 --> Y3_REVIEW --> Y4 --> Y4_REVIEW --> Y5_REVIEW --> Y5 --> Y6');
  lines.push('    Y6 -. "다음 편 기획 반영" .-> Y2');
  lines.push('  end');

  lines.push('  subgraph BL["블로그 흐름 (B1~B4 + 2중 검수)"]');
  lines.push('    direction TB');
  for (const s of WORKFLOW_STAGES.filter((x) => x.domain === 'blog')) lines.push(stageNodeLine(s, state));
  lines.push('    B1 --> B2 --> B2_REVIEW --> B3 --> B4');
  lines.push('    B4 -. "색인·실적 반영" .-> B1');
  lines.push('    B4 --> B4_REVIEW');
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

  lines.push('  B4_REVIEW -. "동일 애드센스 보호" .-> Y5');
  lines.push('  S_REVIEW -. "저장·규칙·위키 보호" .-> Y3_REVIEW');
  lines.push('  S_REVIEW -. "저장·규칙 보호" .-> B2_REVIEW');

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
  lines.push('  Y1 --> Y2 --> Y3 --> Y3_REVIEW --> Y4 --> Y4_REVIEW --> Y5_REVIEW --> Y5 --> Y6');
  lines.push('  Y6 -. "기준선·7일 결과 되먹임" .-> Y2');
  lines.push('  Y1 -. "다음 기획 입력 1장" .-> Y2');
  lines.push('  Y1 -. "사례집·리포트·말투" .-> Y3');
  lines.push(mermaidClassDefs());
  for (const s of ytStages) lines.push(`  class ${s.id} ${nodeClass(s, state)}`);
  lines.push('```');
  return `${lines.join('\n')}\n`;
}

export function renderMermaidBlogCommunity(state) {
  const stages = WORKFLOW_STAGES.filter((s) => s.domain === 'blog' || s.domain === 'community');
  const lines = [
    `<!-- 자동 생성 문서: npm run workflow-map (손으로 수정하지 않음) -->`,
    `# 02. 블로그 · 커뮤니티 상세 흐름`,
    ``,
    `> 갱신: ${state.generatedAt} · [큰 그림으로 돌아가기](README.md)`,
    ``,
    '```mermaid',
    'flowchart LR',
    '  subgraph BLOG["블로그 (tech.d40m.com)"]',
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

  lines.push('  subgraph COMM["유튜브 커뮤니티 (주 2~3회 독립 운영)"]');
  for (const s of stages.filter((x) => x.domain === 'community')) lines.push(stageNodeLine(s, state));
  lines.push('    C1 --> C1_REVIEW --> C2');
  lines.push('  end');

  lines.push('  Y2_REF["유튜브 시청자 고민(audience-dna)"] -. "퀴즈 소재 참고" .-> C1');
  lines.push(mermaidClassDefs());
  lines.push('  class Y2_REF stepOk');
  for (const s of stages) lines.push(`  class ${s.id} ${nodeClass(s, state)}`);
  lines.push('```');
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
    ['blog', '블로그 흐름 (B1~B4 + 2중 검수)'],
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
      lines.push(`### ${statusTag(st.status)} · ${s.code} ${s.title}`);
      lines.push(`- 언제 켜짐: ${s.when}`);
      lines.push(`- 승인·자동: ${s.approval}`);
      if (s.checks?.length) {
        lines.push(`- 검수 세부 항목 (${s.checks.length})`);
        for (const c of s.checks) lines.push(`  - ${c}`);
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

  return `${lines.join('\n')}\n`;
}

export function renderAiSummary(state) {
  const lines = [
    `<!-- 자동 생성 문서: npm run workflow-map (AI 구조 점검·고도화 전용 얇은 요약, 평소 제작 시 미열람) -->`,
    `# AI 워크플로우 연결 요약 (${state.generatedAt})`,
    ``,
    `- 단계 요약: 전체 ${state.counts.stagesTotal} / 정상 ${state.counts.stagesOk} / 점검 필요 ${state.counts.stagesStale} / 끊김·멈춤 ${state.counts.stagesBroken}`,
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
    `   - [통합 그림 뷰어 (viewer.html)](viewer.html)을 브라우저로 열면 순서도 4장 + 접이식 마인드맵을 탭으로 오가며 확대·축소해 볼 수 있습니다.`,
    `2. **접이식 마인드맵 (지금 쓰시는 Markmap 확장 프로그램 전용)**:`,
    `   - 반드시 [전체 운영 접이식 마인드맵 (workflow-mindmap.mm.md)](workflow-mindmap.mm.md)만 Markmap으로 열어 주세요. (아래 \`00~03\` 순서도 파일은 Markmap용이 아니어서 코드로 보입니다.)`,
    `3. **편집기 안에서 화살표 순서도 보기 (Mermaid 확장 프로그램 필요)**:`,
    `   - \`Markdown Preview Mermaid Support\` 설치 후 아래 4장을 열어 미리보기(\`Ctrl+Shift+V\`)를 누르시면 됩니다.`,
    `   - [00. 전체 큰 그림 (유튜브·블로그·커뮤니티·공통 검수)](00-overview-flow.md)`,
    `   - [01. 유튜브 상세 흐름 (Y1~Y6 + 3대 검수·승인 관문)](01-youtube-flow.md)`,
    `   - [02. 블로그 · 커뮤니티 상세 흐름 (B1~B4 · C1~C2 + 검수)](02-blog-community-flow.md)`,
    `   - [03. 규칙 · 스킬 · 외부 참고자료 연결 지도](03-rules-skills-refs-flow.md)`,
    `4. **AI 구조 점검 전용 얇은 요약** (평소 제작에는 읽지 않음):`,
    `   - [AI 연결 요약 (ai-summary.md)](ai-summary.md) · [데이터 소비 지도](../data-consumption-map.md)`,
    ``,
    `## 2. 현재 상태 요약`,
    ``,
    `- 단계 점검: 전체 **${state.counts.stagesTotal}개** 중 정상 **${state.counts.stagesOk}개** · 점검 필요 **${state.counts.stagesStale}개** · 끊김/멈춤 **${state.counts.stagesBroken}개**`,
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
    {id: 'blog', label: '02. 블로그·커뮤니티', code: extractMermaidBody(renderMermaidBlogCommunity(state))},
    {id: 'refs', label: '03. 규칙·스킬·참고자료', code: extractMermaidBody(renderMermaidRulesRefs(state))},
  ];
  const mindmapBody = escapeScriptText(renderMindmap(state).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trim());
  const payload = escapeScriptText(JSON.stringify({
    generatedAt: state.generatedAt,
    counts: state.counts,
    stages: WORKFLOW_STAGES.map((s) => ({
      ...s,
      status: state.stageStates.get(s.id)?.status || 'ok',
      reasons: state.stageStates.get(s.id)?.reasons || [],
    })),
    refs: [...state.connectedRefs, ...state.pendingRefs, ...state.disconnectedRefs],
    dormantScripts: state.dormantScripts,
    blogUnusedData: state.blogUnusedData,
    dataMapAudit: state.dataMapAudit,
  }));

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
    .badge { padding: 4px 10px; border-radius: 999px; background: #1e293b; color: #e2e8f0; border: 1px solid #334155; }
    .workspace { display: flex; height: calc(100% - 56px); position: relative; }
    main { flex: 1; position: relative; overflow: hidden; }
    .panel { position: absolute; inset: 12px; overflow: auto; background: #fff; border: 1px solid #cbd5e1; border-radius: 10px; padding: 16px; visibility: hidden; pointer-events: none; }
    .panel.active { visibility: visible; pointer-events: auto; }
    .markmap { width: 100%; height: 100%; min-height: 640px; }
    .markmap > svg { width: 100%; height: 100%; min-height: 640px; }
    .subbar { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; padding-bottom: 10px; border-bottom: 1px solid #e2e8f0; }
    .subbtn { border: 1px solid #cbd5e1; background: #f8fafc; color: #334155; padding: 6px 12px; border-radius: 6px; cursor: pointer; font-size: 12px; }
    .subbtn.active { background: #0f172a; color: #fff; border-color: #0f172a; }
    .flow-slot { display: none; }
    .flow-slot.active { display: block; }
    .zoom-wrap { transform-origin: top left; display: inline-block; min-width: 100%; }
    .board { display: grid; grid-template-columns: repeat(4, minmax(260px, 1fr)); gap: 14px; align-items: start; }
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
    .drawer { width: 0; overflow: hidden; background: #fff; border-left: 1px solid #cbd5e1; transition: width 0.15s ease; display: flex; flex-direction: column; }
    .drawer.open { width: 460px; min-width: 380px; }
    .drawer-head { display: flex; align-items: center; justify-content: space-between; padding: 10px 14px; background: #1e293b; color: #fff; font-size: 13px; gap: 8px; }
    .drawer-body { flex: 1; overflow: auto; padding: 14px; font-size: 13px; line-height: 1.6; }
    .md-preview h1, .md-preview h2, .md-preview h3 { margin-top: 14px; color: #0f172a; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    .md-preview table { border-collapse: collapse; width: 100%; font-size: 12px; margin: 8px 0; }
    .md-preview th, .md-preview td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; }
    .md-preview th { background: #f1f5f9; }
    .md-preview code { background: #f1f5f9; padding: 1px 4px; border-radius: 4px; font-size: 12px; }
    .json-summary { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; margin-bottom: 10px; font-size: 12px; }
    .json-tree details { margin-left: 14px; font-family: Consolas, monospace; font-size: 12px; }
    .json-leaf { margin-left: 16px; font-family: Consolas, monospace; font-size: 12px; color: #334155; }
    .dir-item { display: block; width: 100%; text-align: left; border: 1px solid #e2e8f0; background: #f8fafc; padding: 6px 10px; margin-bottom: 4px; border-radius: 5px; cursor: pointer; font-size: 12px; }
    .dir-item:hover { background: #eff6ff; border-color: #93c5fd; }
    .net-wrap { display: flex; flex-direction: column; gap: 10px; }
    #net-svg { width: 100%; min-height: 620px; border: 1px solid #e2e8f0; border-radius: 8px; background: #fcfcfd; }
    @media (max-width: 1100px) { .board { grid-template-columns: repeat(2, 1fr); } .drawer.open { width: 340px; } }
  </style>
  <script src="https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/marked/marked.min.js"></script>
  <script>window.markmap = { autoLoader: { manual: false } };</script>
  <script src="https://cdn.jsdelivr.net/npm/markmap-autoloader@0.18"></script>
</head>
<body>
  <header>
    <div class="tabs">
      <button class="tab active" data-tab="mindmap">접이식 마인드맵</button>
      <button class="tab" data-tab="cards">단계별 카드 보드</button>
      <button class="tab" data-tab="flow">화살표 순서도 (4장)</button>
      <button class="tab" data-tab="network">연결 관계망 그래프</button>
    </div>
    <div class="controls">
      <span class="badge">갱신 ${state.generatedAt} · 정상 ${state.counts.stagesOk} · 점검 ${state.counts.stagesStale} · 끊김 ${state.counts.stagesBroken}</span>
      <button class="btn" id="zoom-out">축소</button>
      <button class="btn" id="zoom-reset">원래 크기</button>
      <button class="btn" id="zoom-in">확대</button>
    </div>
  </header>
  <div class="workspace">
    <main>
      <section class="panel active" id="panel-mindmap">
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
      <section class="panel" id="panel-flow">
        <div class="subbar">
          ${flowTabs.map((t, idx) => `<button class="subbtn${idx === 0 ? ' active' : ''}" data-flow="${t.id}">${t.label}</button>`).join('')}
        </div>
        ${flowTabs.map((t, idx) => `<div class="flow-slot${idx === 0 ? ' active' : ''}" id="flow-${t.id}"><div class="zoom-wrap"><pre class="mermaid">${escapeHtmlText(t.code)}</pre></div></div>`).join('\n        ')}
      </section>
      <section class="panel" id="panel-network">
        <div class="net-wrap">
          <div style="font-size:12px;color:#475569;">단계·데이터·참고자료가 서로 어떻게 이어지는지 한눈에 봅니다. 상자를 누르면 연결된 항목이 강조되고 파일 미리보기가 열립니다.</div>
          <svg id="net-svg" viewBox="0 0 1200 720"></svg>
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
    mermaid.initialize({ startOnLoad: false, securityLevel: 'loose', theme: 'default' });
    const renderActiveFlow = () => {
      const activeSlot = document.querySelector('#panel-flow .flow-slot.active pre.mermaid:not([data-processed])');
      if (activeSlot) mermaid.run({ nodes: [activeSlot] });
    };
    let scale = 1;
    const applyZoom = () => document.querySelectorAll('.zoom-wrap').forEach((el) => { el.style.transform = 'scale(' + scale + ')'; });
    document.getElementById('zoom-in').onclick = () => { scale = Math.min(2.4, +(scale + 0.2).toFixed(1)); applyZoom(); };
    document.getElementById('zoom-out').onclick = () => { scale = Math.max(0.5, +(scale - 0.2).toFixed(1)); applyZoom(); };
    document.getElementById('zoom-reset').onclick = () => { scale = 1; applyZoom(); };

    const esc = (s) => String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    const drawer = document.getElementById('preview-drawer');
    const drawerTitle = document.getElementById('drawer-title');
    const drawerBody = document.getElementById('drawer-body');
    document.getElementById('drawer-close').onclick = () => drawer.classList.remove('open');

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

    async function openFilePreview(relPath) {
      drawer.classList.add('open');
      drawerTitle.textContent = relPath;
      drawerBody.innerHTML = '불러오는 중...';
      if (location.protocol === 'file:') {
        drawerBody.innerHTML = '<div class="json-summary"><b>파일 미리보기는 대시보드 서버에서 열 때 작동합니다.</b><br/><br/><a href="http://localhost:3001/workflow-map" target="_blank">http://localhost:3001/workflow-map 에서 열기</a></div>';
        return;
      }
      try {
        const res = await fetch('/api/workflow-map/file?path=' + encodeURIComponent(relPath));
        const info = await res.json();
        if (!res.ok) { drawerBody.innerHTML = '<div style="color:#dc2626">' + esc(info.error || '열 수 없음') + '</div>'; return; }
        if (info.kind === 'markdown') {
          const html = window.marked ? window.marked.parse(info.content || '') : '<pre>' + esc(info.content) + '</pre>';
          drawerBody.innerHTML = '<div class="json-summary">문서 미리보기 · ' + info.lines + '줄</div><div class="md-preview">' + html + '</div>';
        } else if (info.kind === 'json') {
          const s = info.summary || {};
          drawerBody.innerHTML = '<div class="json-summary"><b>JSON 요약</b> · 유형: ' + esc(s.type) + (s.count != null ? ' · 항목 ' + s.count + '개' : '') + (s.updatedAt ? ' · 갱신 ' + esc(s.updatedAt) : '') + '</div>'
            + '<div class="json-tree">' + renderJsonNode(info.data, null, 0) + '</div>';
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

    // 1) 카드 보드 렌더링
    (function buildCards() {
      const cols = [
        ['youtube', '유튜브 흐름 (Y1~Y6 + 3대 검수)'],
        ['blog', '블로그 흐름 (B1~B4 + 2중 검수)'],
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
          return '<div class="card ' + cls + '"><div class="card-head"><span>' + esc(s.code + ' ' + s.title) + '</span><span>' + badge + '</span></div>'
            + '<div class="card-meta"><b>언제:</b> ' + esc(s.when) + '<br/><b>승인:</b> ' + esc(s.approval) + '</div>'
            + checksHtml + '<div class="chips">' + chipHtml + '</div></div>';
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

    // 2) 마인드맵 내 파일 경로 클릭 → 미리보기 서랍
    document.getElementById('panel-mindmap').addEventListener('click', (e) => {
      const target = e.target.closest('code, foreignObject, text, tspan');
      if (!target) return;
      const txt = target.textContent || '';
      const pathRe = new RegExp('((?:scripts|data|knowledge|\\\\.agents|public/reference)/[^\\\\s)]+|AGENTS\\\\.md)');
      const m = txt.match(pathRe);
      if (m) {
        e.stopPropagation();
        openFilePreview(m[1]);
      }
    });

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
      const leftNodes = [...uniqueFiles.values()].filter((x) => x.kind === 'data').slice(0, 22);
      const midNodes = DATA.stages;
      const rightNodes = [...uniqueFiles.values()].filter((x) => x.kind === 'rule').slice(0, 22);
      const pos = new Map();
      leftNodes.forEach((n, i) => pos.set(n.path, {x: 30, y: 24 + i * 30, w: 230, h: 24, label: n.label, path: n.path, fill: '#dcfce7', stroke: '#16a34a'}));
      midNodes.forEach((s, i) => pos.set(s.id, {x: 470, y: 24 + i * 35, w: 250, h: 28, label: s.code + ' ' + s.title, path: s.scripts[0]?.path || '', fill: s.status === 'broken' ? '#fee2e2' : s.kind === 'gate' ? '#fef3c7' : '#dbeafe', stroke: '#2563eb'}));
      rightNodes.forEach((n, i) => pos.set(n.path, {x: 920, y: 24 + i * 30, w: 250, h: 24, label: n.label, path: n.path, fill: '#fef3c7', stroke: '#d97706'}));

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
    document.querySelectorAll('.tab').forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll('.tab').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.panel').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        const panel = document.getElementById('panel-' + btn.dataset.tab);
        if (panel) panel.classList.add('active');
        if (btn.dataset.tab === 'flow') renderActiveFlow();
      };
    });
    document.querySelectorAll('.subbtn').forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll('.subbtn').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.flow-slot').forEach((s) => s.classList.remove('active'));
        btn.classList.add('active');
        const slot = document.getElementById('flow-' + btn.dataset.flow);
        if (slot) slot.classList.add('active');
        renderActiveFlow();
      };
    });
  </script>
</body>
</html>
`;
}

/**
 * 전체 워크플로우 연결 지도 8종을 생성해 knowledge/workflow-map/에 저장한다.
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
