#!/usr/bin/env node
// 전체 워크플로우·데이터·참고자료·검수 연결 지도 자동 생성기 (2026-12-01).
// 사람 손으로 그림을 고치지 않고, 실제 디스크·루프·거버넌스 상태를 읽어
// 머메이드(Mermaid) 순서도 5종 + 마크맵(Markmap) 마인드맵 + 허브 README + AI 진입점(ai-summary.md) + 화면(viewer.html)을 만든다.
// 2026-12-04 개편: 대표님은 한눈에(고장·대표님 확인·점검·정리·최근 결정), AI는 진입점 한 장으로 원인·고칠 곳·정책을 찾는다.

import {ownerWritesPendingLine, readOwnerWritesPending} from './owner-write-push.mjs';
import {activitiesByStage, activityText, collectActivities, kstShort, renderActivityHtml, renderActivitySummary} from './pc-activity.mjs';
import {loadPcSetup, readSetupStatuses, renderSetupHtml, renderSetupSummary} from './pc-setup.mjs';
import {dripHealth, readDripState} from './hub-drip.mjs';
import {
  REPAIRS_REL, collectStageGitHistory, computeMapTimestamps, evaluateRepairRecords,
  findUnrecordedRecoveries, loadRepairRecords, repairsByStage, validateRepairRecords,
} from './repair-records.mjs';
import {STAGE_HISTORY_REL, readStageHistory} from './stage-history.mjs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {existsSync, mkdirSync, readdirSync, readFileSync, statSync, utimesSync, writeFileSync} from 'node:fs';
import {basename, dirname, join, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {QUEUE_LOW, SIGNAL_CHECK_DAYS} from './blog/blog-status.mjs';
import {effectivePause} from './blog/blog-store.mjs';
import {auditGovernance} from './lint-knowledge.mjs';
import {COUNTRIES_REFRESH_DAYS} from './audience-countries.mjs';
import {LIMITS, PILLAR2_FRESH_DAYS, loadLoopHealth, scanCodebaseHygiene} from './loop-health.mjs';
import {SHARED_LOOP_REPORT, readLatestLoopReport} from './loop-report.mjs';
import {WORKFLOW_MAP_OUTPUT_FILES} from './workflow-map-outputs.mjs';
import {DISCUSSION_WHOLE_KEY, NEEDS_ANSWER_MARK, OWNER, ownerBugLockReason, ownerCodeLockReason, ownerIdeaLockReason, WORK_MEMO_KINDS, WORK_MEMO_ROUTES, commentsOf, discussionThreadsForView, unansweredDiscussionComments, ideaKeyOf, todoKeyOf, withCommentLocks, parseIdeaMemo, unansweredOwnerIdeas, loadWorkMemos, memoBadgeText, needsAnswer, openMemosByStage, openWorkMemos, summarizeWorkMemos, dueWorkMemos, kstDayOf} from './work-memo.mjs';
import {describeSiteCode, siteCodesFromBlogs} from './site-codes.mjs';
import {findDelayedPublishedVideoPosts} from './post-publish-pipeline.mjs';

const DAY_MS = 24 * 60 * 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const COMMUNITY_STALE_DAYS = 14;

/** @typedef {'youtube' | 'blog' | 'english_blog' | 'community' | 'system'} WorkflowDomain */
/** @typedef {'step' | 'review' | 'gate'} StageKind */

export const WORKFLOW_STAGES = Object.freeze([
  {
    id: 'Y1',
    code: 'Y1',
    title: '매일 수집 (새벽 자동 + 아침 조사탭 수동)',
    domain: 'youtube',
    kind: 'step',
    mode: {kind: 'auto', text: '두 갈래: ⚙️ 새벽 1시 자동 실행(작업 예약 IHM-Daily-Growth-Loop) + 🙋 아침 브리핑 때 대표님이 스튜디오 조사탭 6단계 릴레이(AI가 요청문을 불러 주고 결과 파일을 쌓음, 하루 1회) + 🤖 브리핑 때 AI가 네이버 자동완성(로그아웃 크롬, 14일 캐시)'},
    when: '매일 새벽 1시 자동 · 아침 첫 브리핑 때 조사탭 보충·네이버 자동완성 · 새벽에 놓치면 담당 PC 첫 대화가 뒤에서 한 번 따라 돎(다른 PC 대화는 알림)',
    approval: '새벽 갈래는 자동(실패 시 아침 브리핑 경고) · 조사탭 갈래는 대표님 손작업(브리핑 지침 1순위 "조사탭 데이터 보충") · 네이버는 보안문자 뜨면 즉시 멈춤',
    skills: [],
    dataInputs: [
      {path: 'data/youtube/studio-metrics.json', label: '스튜디오 지표(기준선·기획 요약 계산용)'},
      {path: 'data/youtube/baselines.json', label: '형식별 기준선(성과 판정·기획 요약용)'},
      {path: 'data/youtube/audience-countries.json', label: '나라별 시청 비율(기획 요약용)'},
      {path: 'data/youtube/success-patterns.json', label: '통한 요소 누적(기획 요약용)'},
      {path: 'data/youtube/catalog.json', label: '채널 영상 목록'},
      {path: 'data/keywords/pillar1-keywords.json', label: '기둥 1 · 3채널 키워드'},
      {path: 'data/youtube/competitor-hub-v2/ledger.json', label: '기둥 2 · 경쟁 허브 대장'},
      {path: 'data/youtube/competitor-hub-v2/audience-needs.json', label: '시청자 댓글 고민'},
      {path: 'data/youtube/packaging-case-sources.json', label: '이웃 채널 사례 출처'},
      {path: 'data/youtube/analytics-latest.json', label: '채널 검색어·유입 실측', optional: true},
      {path: 'data/youtube/episode-ledger.json', label: '성적 장부(다음 기획 입력 요약·4축 진단·이중 판정 대조용)', optional: true},
      {path: 'data/blog/english-search-console.json', label: '영어 블로그 구글 실측', optional: true},
      {path: 'data/youtube/design-drawer.json', label: '지식서랍 E3 영어 블로그 30일 분리 검증', optional: true},
    ],
    dataOutputs: [
      {path: 'data/youtube/analytics-latest.json', label: '최신 조회·유입·검색어'},
      {path: 'data/youtube/studio-metrics.json', label: '스튜디오 28일·90일 지표'},
      {path: 'data/youtube/studio-first7d.json', label: '공개 첫 7일 노출·클릭률'},
      {path: 'data/youtube/studio-ab-tests.json', label: 'A/B 테스트 실행 목록'},
      {path: 'data/youtube/video-lifetime.json', label: '영상별 전체 기간 시청률·구독'},
      {path: 'data/youtube/shorts-link-traffic.json', label: '쇼츠 링크로 롱폼에 온 일별 조회'},
      {path: 'data/youtube/retention', label: '시청 유지 곡선(이탈 지점)'},
      {path: 'data/youtube/audience-countries.json', label: '나라별 시청 비율'},
      {path: 'data/youtube/baselines.json', label: '형식별 기준선'},
      {path: 'data/youtube/packaging-cases.json', label: '썸네일·제목 사례집'},
      {path: 'data/youtube/next-episode-input.md', label: '다음 기획 입력 요약 1장'},
      {path: 'data/youtube/daily-loop.json', label: '매일 루프 실행 기록'},
      {path: SHARED_LOOP_REPORT, label: '매일 루프 실행 기록 PC 공유본(담당 PC가 올림)', optional: true},
      {path: 'data/keywords/pillar1-keywords.json', label: '새 기둥 1 · 키워드·롱테일 실측'},
      {path: 'data/youtube/competitor-hub-v2/ledger.json', label: '새 기둥 2 · 경쟁 허브 대장'},
      {path: 'data/youtube/design-drawer.json', label: '🙋 지식서랍(영상·이미지·웹·글 4종 수시 입력 · 원리 3줄·3060 번역·지정 시점 캡처, 그림은 public/reference/design-drawer)', optional: true},
      {path: 'data/youtube/design-drawer-catalog.md', label: '디자인 재료 서랍 요약 카탈로그', optional: true},
    ],
    refsAndRules: [
      {path: 'knowledge/data-consumption-map.md', label: '데이터 소비 지도'},
      {path: 'knowledge/youtube-operations.md', label: '유튜브 운영 지도'},
      {path: 'knowledge/playbooks/briefing/00-autonomous-briefing.md', label: '아침 브리핑 지침(조사탭 6단계 릴레이·네이버 자동완성)'},
      {path: 'knowledge/playbooks/design-drawer-policy.md', label: '디자인 재료 서랍 운영 정책'},
    ],
    scripts: [
      {path: 'scripts/daily-loop.mjs', label: '매일 자동 루프'},
      {path: 'scripts/hub-pending.mjs', label: '경쟁 영상 분석 대기 목록(가져오기는 줄만 쌓음)'},
      {path: 'scripts/hub-drip.mjs', label: '경쟁 영상 조금씩 분석(45~90분 랜덤 · 1회 1편 · 하루 최대 6편 · 막히면 쉼)'},
      {path: 'scripts/hub-merge.mjs', label: '두 PC 경쟁 영상 데이터 영상별 합치기(대기 목록·장부·분석 파일, 받을 때 자동)'},
      {path: 'scripts/loop-data-sync.mjs', label: '루프가 모은 데이터 깃에 올리기(다른 PC가 같은 일 반복 안 하게)'},
      {path: 'scripts/growth-check.mjs', label: '성장 점검(npm run growth-check)'},
      {path: 'scripts/design-drawer.mjs', label: '🙋 지식서랍 4종 입력·대기열(3편씩)·원리 분석·지정 시점 원본 캡처·자동 선별(npm run drawer -- batch/analyze/capture/select)'},
      {path: 'scripts/import-studio-research.mjs', label: '🙋 조사탭 결과 가져오기(대표님 손작업, 아침 하루 1회 · npm run studio-import)'},
      {path: 'scripts/pillar1-keywords.mjs', label: '🤖 네이버 자동완성 포함 키워드 수집(브리핑 때 npm run pillar1)'},
      {path: 'scripts/blog/keyword-volume.mjs', label: '네이버 월 검색량 실측'},
      {path: 'scripts/next-episode-input.mjs', label: '다음 기획 입력 생성'},
      {path: 'scripts/studio-export.mjs', label: '스튜디오 28일·90일 지표 수집'},
      {path: 'scripts/studio-first7d.mjs', label: '공개 첫 7일 노출·클릭률 수집'},
      {path: 'scripts/studio-ab-tests.mjs', label: 'A/B 테스트 표시 수집'},
      {path: 'scripts/video-lifetime.mjs', label: '전체 기간 시청률·구독 수집'},
      {path: 'scripts/shorts-link-traffic.mjs', label: '쇼츠 관련 동영상 링크 롱폼 유입 일별 수집'},
      {path: 'scripts/retention-curves.mjs', label: '시청 유지 곡선 수집'},
      {path: 'scripts/audience-countries.mjs', label: '나라별 시청 비율 수집'},
      {path: 'scripts/sheet-outcomes.mjs', label: '비교 시트 첫 7일 결과 채우기'},
      {path: 'scripts/baseline.mjs', label: '형식별 기준선 계산'},
      {path: 'scripts/collect-packaging-cases.mjs', label: '사례집 자동 수집'},
      {path: 'scripts/pillar1-keywords.mjs', label: '기둥 1 키워드·롱테일 입구'},
      {path: 'scripts/pillar2-competitor-hub.mjs', label: '기둥 2 경쟁 허브(자막 없음 시 5분 이하 기존 .whisper 음성인식·댓글 15+ 제목·댓글 저장)'},
      {path: 'scripts/planning-auto-picks.mjs', label: '매일 새벽 추천 후보 2~3개 + 권장 공개 시기 뽑기'},
      {path: 'scripts/outcome-feedback.mjs', label: '2축 성과 되먹임·3중 방어'},
      {path: 'scripts/archive-cold-media.mjs', label: '구글 드라이브 2단 냉장 보관'},
    ],
    checks: [
      '두 갈래 수집(새벽 자동 루프 + 아침 조사탭 6단계 릴레이 + 네이버 자동완성)',
      '기둥 1·2 신선도 유지 및 2축 성과 되먹임(outcome-feedback)',
      '지식서랍(📚 대시보드 탭·npm run drawer) 4종 입력·원리 분석·강의·노하우 2층 전체 인사이트(채택 시 자동 투입)·지정 구간 정확 캡처·임시 영상 자동 삭제·공용 상대 경로 안전선·사용 카드 자동 삭제 잠금·이미지/프레임/원본링크 미리보기·카드 선택(최대 3건) 우선 분석 요청',
    ],
  },
  {
    id: 'Y2',
    code: 'Y2',
    title: '기획·소재 고르기',
    domain: 'youtube',
    kind: 'step',
    mode: {kind: 'user', text: 'AI가 소재를 제안하고 대표님이 고름'},
    when: '새 에피소드 기획을 시작할 때',
    approval: 'AI 제안 후 대표님 소재 선택',
    skills: [
      {path: '.agents/skills/episode-planning/SKILL.md', label: '기획 도우미(episode-planning)'},
    ],
    dataInputs: [
      {path: 'data/youtube/next-episode-input.md', label: '다음 기획 입력 1장'},
      {path: 'data/youtube/korean-trends.json', label: '트렌드 양념(수동 1회 조사 · 12/03 매일 수집 중단)', optional: true},
      {path: 'data/keywords/pillar1-keywords.json', label: '기둥 1 · 키워드·롱테일 실측'},
      {path: 'data/youtube/competitor-hub-v2/ledger.json', label: '기둥 2 · 경쟁 허브 대장'},
      {path: 'data/youtube/competitor-hub-v2/audience-needs.json', label: '시청자 댓글 고민 순위'},
      {path: 'data/youtube/idea-board-history.json', label: '기출 소재·단어 이력'},
      {path: 'data/youtube/pitch-log.json', label: '피치 채택·폐기 이력'},
      {path: 'data/youtube/design-drawer.json', label: '지식서랍 4기준 자동 선별(단계·의도·직전 3편 중복 배제·잘맞음+새카드)', optional: true},
      {path: 'data/youtube/episode-ledger.json', label: '성적 장부(통합 기획 리스트 4축 진단·재료 비교)', optional: true},
      {path: 'data/youtube/shorts-link-traffic.json', label: '쇼츠 링크로 롱폼에 온 조회(연결 후보 참고)', optional: true},
      {path: 'data/planning-notes.json', label: '기획 리스트 대표님 우선순위·한 줄 메모', optional: true},
      {path: 'data/planning/auto-picks.json', label: '매일 AI 추천 후보·권장 시기', optional: true},
    ],
    dataOutputs: [
      {path: 'data/youtube/idea-board-history.json', label: '선택 소재 등록'},
      {path: 'data/youtube/pitch-log.json', label: '피치 검증 기록'},
      {path: 'data/youtube/thumb-impressions.json', label: '대표님이 적은 썸네일 느낌·안 판정(썸네일 느낌 탭)', optional: true},
    ],
    refsAndRules: [
      {path: 'knowledge/youtube-operations.md', label: '유튜브 운영 지도'},
      {path: 'knowledge/channel-data-snapshot.md', label: '채널 데이터 현황'},
    ],
    scripts: [
      {path: 'scripts/pillar1-keywords.mjs', label: '기둥 1 · 키워드 창고'},
      {path: 'scripts/pillar2-competitor-hub.mjs', label: '기둥 2 · 경쟁 허브'},
      {path: 'scripts/pitch-log.mjs', label: '피치 기록'},
      {path: 'scripts/korean-trends.mjs', label: '국내 인기 급상승 조사(기획 시작 때 비었거나 14일 지나면 1회 · npm run korean-trends)'},
      {path: 'scripts/planning-firewall.mjs', label: '기획 방화벽(후보가 최근 영상과 겹치면 막고 재료 신선도 확인 · npm run plan-check)'},
      {path: 'scripts/planning-board.mjs', label: '통합 기획 리스트(대시보드 전체 관제 옆 · 실제 증거 역순 판정 · 파생 매칭 · 대표님 메모)'},
      {path: 'scripts/planning-auto-picks.mjs', label: '매일 새벽 추천 후보 2~3개 + 권장 공개 시기 뽑기'},
      {path: 'scripts/publish-calendar.mjs', label: '통합 발행 달력(유튜브·가전/영어 블로그·커뮤니티 예약·공개를 한 시간표로, 기획 리스트가 부름)'},
      {path: 'scripts/thumb-impressions.mjs', label: '썸네일 느낌 탭(경쟁 9편 놓기·대표님 글 읽기·AI 안과 해석 표 · npm run thumb-notes)'},
    ],
    checks: [
      '소재가 정해지면 대표님이 썸네일 느낌 탭에 먼저 적는다: 경쟁 썸네일·제목을 보고 내가 봤다면 이래서 눌렀을 것 같다(2026-12-19)',
      '기둥 1·2 및 성과 2축 되먹임 기준 반영',
      '기획 방화벽(npm run plan-check) 중복·재료 신선도 통과',
      '국내 인기 급상승(14일 주기) 확인',
      '지식서랍 4기준 자동 선별(최대 3장 · 직전 3편 중복·보류 제외 · 억지 적용 금지)',
    ],
  },
  {
    id: 'Y3',
    code: 'Y3',
    title: '비교 시트·대본 작성',
    domain: 'youtube',
    kind: 'step',
    mode: {kind: 'ai', text: 'AI가 비교 시트·대본 초안을 씀'},
    when: '소재 확정 후 제목·썸네일·대본을 잡을 때',
    approval: '초안 작성 (Y3-검수 통과 후 승인 요청)',
    skills: [
      {path: '.agents/skills/episode-planning/SKILL.md', label: '기획 도우미(episode-planning)'},
    ],
    dataInputs: [
      {path: 'data/youtube/packaging-cases.json', label: '제목·썸네일 사례집'},
      {path: 'data/youtube/competitor-hub-v2/items', label: '새 경쟁 허브 분석본'},
      {path: 'data/youtube/competitor-hub-v2/trend-clips', label: '트렌드 섞기 재료(허브에서 뺀 예능 클립)'},
      {path: 'data/youtube/narration-fix-pairs.json', label: '대표님 고친 말 짝'},
      {path: 'data/youtube/creator-study', label: '대표님 발음 과외방'},
      {path: 'data/youtube/thumb-feed-cache.json', label: '검색 피드 비교 캐시'},
      {path: 'data/youtube/design-drawer.json', label: '지식서랍(4기준 자동 선별 2~3장 · 시트 [카드 번호]+[어디에 왜 쓰는지 1줄] 기록)', optional: true},
      {path: 'data/youtube/design-drawer-catalog.md', label: '디자인 재료 서랍 요약 카탈로그', optional: true},
      {path: 'data/youtube/thumb-impressions.json', label: '대표님이 적은 썸네일 느낌(문구 쓰기 전에 먼저 읽기)', optional: true},
      {path: 'data/youtube/thumb-episodes.json', label: '지난 편 AI 안과 해석 표(문구 쓰기 전에 먼저 읽기)', optional: true},
    ],
    dataOutputs: [
      {path: 'data/youtube/transform-sheets', label: '비교 시트 저장소'},
      {path: 'data/youtube/thumb-episodes.json', label: 'AI 문구·제목·이미지 구상과 해석 표', optional: true},
    ],
    refsAndRules: [
      {path: 'knowledge/playbooks/comparison-sheet-playbook.md', label: '비교 시트 지침'},
      {path: 'knowledge/playbooks/design-drawer-policy.md', label: '디자인 재료 서랍 운영 정책'},
      {path: 'knowledge/creator-voice-card.md', label: '대표님 말하기 결 카드'},
      {path: 'knowledge/pedagogy-toolbox-2026-11-26.md', label: '6개 채널 설명 도구'},
      {path: 'knowledge/playbooks/production-memory.md', label: '제작 기억(짧은 초벌을 보며 고치기)'},
      {path: 'knowledge/script-rules.md', label: '대본·나레이션 규칙'},
      {path: 'knowledge/thumbnail-copy-card.md', label: '썸네일 문구 카드(버린 문구·고른 문구)'},
      {path: 'knowledge/thumbnail-strategy.md', label: '썸네일 전략'},
      {path: 'knowledge/click-references.md', label: '클릭 사례 모음'},
    ],
    scripts: [
      {path: 'scripts/transform-sheet.mjs', label: '비교 시트 생성·검사'},
      {path: 'scripts/packaging-cases.mjs', label: '사례집 조회'},
      {path: 'scripts/design-drawer.mjs', label: '지식서랍 4기준 자동 선별·사전 차단(selectKnowledgeCards·validateKnowledgeSelection)'},
    ],
    checks: [
      'FACT-CHECK.md 선행 확인',
      '터진 이유 3요소 근거 · 성적 장부 참조 (사례집·디자인 서랍은 12/17부터 선택)',
      '지식서랍 [카드 번호]+[어디에 왜 쓰는지 1줄] (또는 해당 없음 이유) 기록',
      '기획 리스트 탭(3층 상세·차단 배지)에서 비교 시트 즉시 열기',
      '컷 계획 첫 칸 원리 동사(verb)·무음 장면(silentVisual) · 생각 하나마다 컷(12/17 이후 새 시트)',
      '시트 조립 전 첫 1분 안팎 초벌 영상 → AI가 시청자 반응 1~2개를 묻고 대표님 답대로 그 부분만 고침 · 훅이 정해지면 나머지는 끝까지 이은 전체 초벌 한 번(2026-12-18)',
      '제목·썸네일은 문구 먼저: 제목 넣은 경쟁 판 → 느낌 나누기 → 문구만 5안 → 고른 문구에 그림 → 경쟁과 나란히 비교(2026-12-19)',
      'AI 안마다 해석 표: 대표님이 적은 말 → AI가 읽은 뜻 → 문구·제목·그림 어디에 썼나 · 적지 않은 말 인용은 저장이 막힘(2026-12-19)',
      '제작 순서: 썸네일 확정 → 첫 30초 훅(짧은 초벌) → 나머지 대본(2026-12-19)',
      '썸네일 문구는 보여 드리기 전에 문구 카드로 먼저 거른다: 스무 안 넘게 쓰고 버린 뒤 서로 다른 다섯만(2026-12-19)',
      '가 방식 그림 콘티(rows[visual].ours.storyboard): 쇼츠 한 장 · 롱폼 장마다 한 장(약 9~10칸) · 그림 안 글자 0 · 컷 계획 단일 원본(12/18 이후 새 시트)',
    ],
  },
  {
    id: 'Y3_REVIEW',
    code: 'Y3-검수',
    title: '시트·대본 검수 (승인 관문 1)',
    domain: 'youtube',
    kind: 'gate',
    mode: {kind: 'user', text: '자동 검사·백지 눈 검수 뒤 대표님 시트 승인(관문 1)'},
    when: '비교 시트·대본 초안 직후, 대표님께 승인 올리기 전',
    approval: '자동 바닥선 검사 + 백지 눈 1회 검수 → 대표님 시트 승인',
    skills: [
      {path: '.agents/skills/slop-rewrite/SKILL.md', label: 'AI 티 검사 71규칙(slop-rewrite)'},
      {path: '.agents/skills/blind-review/SKILL.md', label: '백지 눈 1회 검수(blind-review)'},
    ],
    dataInputs: [
      {path: 'data/youtube/transform-sheets', label: '검수 대상 비교 시트'},
      {path: 'data/youtube/narration-fix-pairs.json', label: '대표님 고친 말 짝'},
    ],
    dataOutputs: [
      {path: 'data/youtube/transform-sheets', label: '시트 백지 눈 검수·승인 상태(blindReview)'},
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
      {path: 'scripts/outlier-report-view.mjs', label: '비교 시트 승인 화면·지식서랍 5초 확인 표시'},
    ],
    checks: [
      '사실 확인표를 먼저 썼는지(FACT-CHECK.md)',
      'AI 티 71규칙 (slop-rewrite) 점검',
      '금지어·학술 전문용어 차단',
      '한국어 말투 자연스러움 비교',
      '짚은 티 7기준·대표님 고침 짝 대조',
      '기출 소재·단어·사례집 편중 경고',
      '백지 눈 7가지 기준 1회 검수 (blind-review)',
      '트렌드 검토(trendRef) 기록 확인',
      '시트 승인 지문 확인(승인 뒤 제목·썸네일 바뀌면 무효)',
      '성과 2축 되먹임 기준 반영 확인',
      '대표님 비교 시트 최종 승인',
      '지식서랍 사전 차단(단계 불일치·직전 3편 중복·보류·이유 누락 차단) 및 시트 5초 확인',
      '한 편 안 같은 틀·같은 동사 3컷 연속 및 동사 빈 컷 비차단 경고(scripts/transform-sheet.mjs)',
      '그림 콘티 칸 수 = 컷 수 · 칸 설명 = 컷 계획 일치 · 파일 존재 자동 차단(storyboardProblems) 및 승인 화면 상단 펼침 확인',
    ],
  },
  {
    id: 'Y4',
    code: 'Y4',
    title: '화면·음성·영상 제작',
    domain: 'youtube',
    kind: 'step',
    mode: {kind: 'ai', text: 'AI가 화면·음성·영상을 만듦'},
    when: '승인 관문 1(비교 시트) 대표님 승인 직후',
    approval: '제작 완료 후 Y4-검수(승인 관문 2)로 정지',
    skills: [
      {path: '.agents/skills/episode-planning/SKILL.md', label: '기획 도우미 제작 절(episode-planning)'},
    ],
    dataInputs: [
      {path: 'data/youtube/transform-sheets', label: '승인된 비교 시트'},
      {path: 'data/youtube/design-drawer.json', label: '지식서랍(지정 시점 원본 캡처·공용 상대 경로 · 저작권 안전선 ⑥ 원리 참고 전용)', optional: true},
    ],
    dataOutputs: [],
    refsAndRules: [
      {path: 'knowledge/brand-persona.md', label: '고유 브랜드 1안 기준표(30% 고정·70% 편별 변주)'},
      {path: 'knowledge/VIDEO_WORKFLOW.md', label: '영상 제작 표준 10단계'},
      {path: 'knowledge/playbooks/design-drawer-policy.md', label: '디자인 재료 서랍 운영 정책'},
      {path: 'knowledge/hyperframes-prompting.md', label: '영상 연출 기준(HyperFrames)'},
      {path: 'knowledge/composition-rules.md', label: '화면 컴포지션 규칙'},
      {path: 'knowledge/production-rules.md', label: '제작·글자·음성 규칙'},
      {path: 'knowledge/video-effects-toolbox-2026-11-23.md', label: '영상 효과 50가지'},
      {path: 'knowledge/free-generation-tools.md', label: '무료 생성 도구·우선순위'},
      {path: 'knowledge/google-ai-studio-prompting.md', label: '구글 AI 프롬프트 기준'},
    ],
    scripts: [
      {path: 'scripts/brand-v1.mjs', label: '고유 브랜드 1안 공용 부품·자동 검사기(30% 고정·70% 변주)'},
      {path: 'scripts/setup-automation-chrome.mjs', label: '자동화 크롬 공용 도우미(포트 9222 충돌 우회·자동 번역 끄기)'},
      {path: 'scripts/aistudio-attachments.mjs', label: 'AI 스튜디오 참고 파일 첨부·지시문 기록 도우미'},
      {path: 'scripts/generate-aistudio-image.mjs', label: '구글 AI 스튜디오 이미지 생성(나노 바나나 3·배경 자동/불투명/투명·4K·사고 높음·검색 켬)'},
      {path: 'scripts/generate-aistudio-speech.mjs', label: '음성(TTS) 생성'},
      {path: 'scripts/generate-aistudio-music.mjs', label: '배경음악 생성'},
      {path: 'scripts/generate-aistudio-video.mjs', label: '영상 클립 생성'},
    ],
    checks: [
      '고유 브랜드 1안 기준 확인(5색·5서체·모티프·움직임 말투 power3.out/expo.out·0.12/0.22/0.28초·12fps·기계음 3종·사물 변화 전·후 2~3장/Unstack + 편별 새 시각 자산 1개+ · scripts/brand-v1.mjs)',
      '워터마크 출처별 자르기(Flow·Gemini 앱만 가운데 기준 12.5% 자르기)',
      '실제 음성 길이와 컷 길이 예산 일치',
      '롱폼 마지막 10초 끝 화면 자리(end-slot) 확보(바탕 허용)',
    ],
  },
  {
    id: 'Y4_REVIEW',
    code: 'Y4-검수',
    title: '렌더 전 검수 (승인 관문 2)',
    domain: 'youtube',
    kind: 'gate',
    mode: {kind: 'user', text: '자동 검사 뒤 대표님 렌더 승인(관문 2)'},
    when: '영상 구성(HyperFrames)·음성·이미지 완성 후 최종 렌더 직전',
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
      {path: 'scripts/watermark-crop.mjs', label: '워터마크 출처별 자르기(찍히는 출처만 가운데 12.5%)'},
      {path: 'scripts/check-text-layout.mjs', label: '화면 글자·여백 검사'},
      {path: 'scripts/check-end-screen.mjs', label: '끝 화면 자리 겹침 차단'},
      {path: 'scripts/check-voice-budget.mjs', label: '실제 음성 길이 일치 검사'},
      {path: 'scripts/production-gate.mjs', label: '음성·컷 싱크 관문'},
      {path: 'scripts/render-approval.mjs', label: '렌더 승인 도장(npm run approve-render)'},
      {path: 'scripts/check-banned-terms.mjs', label: '금지어 검사'},
    ],
    checks: [
      '워터마크 출처별 자르기(찍히는 출처만 가운데 12.5% 자르기, 나머지 0px 확인)',
      '쇼츠 상단 0.5초 훅·아래 정보 띠·글자 34px+',
      '세로 쇼츠 0.5초 상단 훅(위쪽·가로 중앙)과 하단 정보 띠(안전영역 위) 좌표 검사',
      '실제 음성 길이↔컷 길이 예산 일치(check-voice-budget)',
      '롱폼 마지막 10초 끝 화면 자리 겹침 차단(check-end-screen)',
      '금지어·화면 글자 레이아웃 검사',
      '영상 구조 검사(hyperframes check)',
      '렌더 승인 도장(npm run approve-render) · 대표님 명시 승인 후 최종 렌더',
      '지식서랍 시트 참조 사전 차단(production-gate 연계)',
    ],
  },
  {
    id: 'Y5_REVIEW',
    code: 'Y5-검수',
    title: '업로드 전 검수 (승인 관문 3)',
    domain: 'youtube',
    kind: 'gate',
    mode: {kind: 'user', text: '자동 대조 뒤 대표님 업로드 승인(관문 3)'},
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
      {path: 'scripts/build-upload-package-page.mjs', label: '업로드 패키지 검증(길이 표기·금지어)'},
      {path: 'scripts/youtube-publisher.mjs', label: '예약 업로드·실제 길이 대조 차단'},
    ],
    checks: [
      '설명란 목차 시간과 실제 영상 시간표 대조(timeline.json)',
      '제목·시트 썸네일 시간 표기와 실제 영상 길이(±15%) 일치 확인',
      'AI 사용 표시(containsSyntheticMedia: true) 확인',
      '형식별 기본 재생목록 연결 확인',
      '공개 뒤 예측 칸(hypothesis) 수정 금지 확인',
      '대표님 최종 업로드 승인',
    ],
  },
  {
    id: 'Y5',
    code: 'Y5',
    title: '예약·업로드·사후 마무리',
    domain: 'youtube',
    kind: 'step',
    mode: {kind: 'ai', text: 'AI가 예약·업로드, 공개 뒤 정리는 매일 루프가 자동'},
    when: '승인 관문 3(업로드) 대표님 최종 승인 직후',
    approval: '예약·업로드 후 사후 7단계 자동 마무리 (롱폼은 3쌍 A/B 테스트)',
    skills: [
      {path: '.agents/skills/publish-wrapup/SKILL.md', label: '업로드 뒤 마무리(publish-wrapup)'},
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
      {path: 'scripts/shorts-pairing.mjs', label: '롱폼·쇼츠 짝 단일 계산(시트 pairing·메타 짝·48시간 미연결)'},
      {path: 'scripts/pin-comment.mjs', label: '고정 댓글 실제 고정 확인·누르기(새벽 루프 1편씩 · npm run pin-comment)'},
    ],
    checks: [
      '자동 예약 단일 경로(decideNextUpload) · AI 표시 · 기본 재생목록 확인',
      '예약·업로드 직후 사후 7단계 마무리 및 고정 댓글 실제 고정 확인(npm run pin-comment)',
      '쇼츠 관련 동영상 자동 연결(시트 pairing·패키지 relatedLongformVideoId 짝)',
      '원격 받기 실패·뒤처짐 시 외부 쓰기 차단 및 유튜브 실제 댓글 사전 중복 확인(post-publish-pipeline.mjs)',
    ],
  },
  {
    id: 'Y6',
    code: 'Y6',
    title: '7일·28일 성과 정산',
    domain: 'youtube',
    kind: 'step',
    mode: {kind: 'auto', text: '숫자 수집·7일 판정 기록은 매일 루프가 자동, 정산 기록(REVIEW·실험표)은 AI가 정산 스킬로'},
    when: '영상 공개 후 7일·28일이 지났을 때 (매일 루프·정산 스킬)',
    approval: '실측 숫자 정산 후 Y2 기획 입력·기준선으로 자동 되먹임',
    skills: [
      {path: '.agents/skills/performance-settlement/SKILL.md', label: '성과 정산(performance-settlement)'},
    ],
    dataInputs: [
      {path: 'data/youtube/studio-metrics.json', label: '스튜디오 28일·90일 지표(정산용)'},
      {path: 'data/youtube/baselines.json', label: '형식별 기준선(판정 기준)'},
      {path: 'data/youtube/views-7d.json', label: '공개 첫 7일 조회수'},
      {path: 'data/youtube/video-lifetime.json', label: '전체 기간·구독 수치'},
      {path: 'data/youtube/shorts-link-traffic.json', label: '쇼츠 링크로 롱폼에 온 일별 조회(성적 장부 14일 창)', optional: true},
      {path: 'data/youtube/studio-first7d.json', label: '첫 7일 노출·클릭률'},
      {path: 'data/youtube/studio-ab-tests.json', label: 'A/B 테스트 여부'},
      {path: 'data/youtube/retention', label: '시청 유지·이탈 곡선'},
    ],
    dataOutputs: [
      {path: 'data/youtube/baselines.json', label: '형식·지표별 기준선'},
      {path: 'data/youtube/success-patterns.json', label: '통한 요소 누적'},
      {path: 'data/youtube/transform-sheets', label: '시트 근거 기록 갱신'},
      {path: 'data/youtube/episode-ledger.json', label: '성적 장부(영상 한 편 = 한 줄: 재료·7일 결과·판정)'},
      {path: 'data/youtube/design-drawer.json', label: '지식서랍 2~3편 누적 판정·실전 학습 메모·조합 시너지', optional: true},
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
      {path: 'scripts/episode-ledger.mjs', label: '성적 장부 만들기'},
      {path: 'scripts/design-drawer.mjs', label: '지식서랍 7일 누적 판정·카드 진화·조합 기록'},
    ],
    checks: [
      '공개 뒤 예측 칸(hypothesis) 고정 확인',
      '2축 성과 정산(클릭+시청지속, 시청지속 모르면 효자·수확 제외)',
      '성적 장부(npm run ledger)·이중 판정 대조표 갱신 → Y2 되먹임',
      '지식서랍 2~3편 누적 판정(1편 보류 보호)·실전 학습 메모·조합 시너지 기록·숨김 카드 성적 좋음 자동 복구 및 저조 삭제 잠금 해제',
      '기획 리스트에 7일 실측·4축 병목·3쌍 A/B·표본 부족 가설 표기 연동',
    ],
  },
  {
    id: 'B1',
    code: 'B1',
    title: '블로그 주제·검색량 보충',
    domain: 'blog',
    kind: 'step',
    mode: {kind: 'ai', text: '대기열이 6개 밑으로 줄면 AI가 주제를 보충'},
    when: '블로그 대기열이 6개 미만으로 줄거나 새 주제를 넣을 때',
    approval: '검색 수요·구글 색인 실측 확인 후 대기열 추가',
    skills: [],
    dataInputs: [
      {path: 'data/blog/sources', label: '옛 서치 콘솔 검색어'},
      {path: 'data/blog/search-console.json', label: '구글 색인·노출 실측'},
      {path: 'data/blog/tech-posts.json', label: '기존 발행 글 목록'},
      {path: 'data/blog/naver-hub-usage.json', label: '네이버 API 허브 월 500건 안전 상한 기록(호출 전 차단 확인)', optional: true},
      {path: 'data/planning/auto-picks.json', label: '매일 AI 추천 후보·권장 시기', optional: true},
    ],
    dataOutputs: [
      {path: 'data/blog/tech-queue.json', label: '발행 대기열'},
      {path: 'data/blog/naver-trends-cache.json', label: '네이버 검색어트렌드 계절 선점 캐시(14일)', optional: true},
      {path: 'data/blog/naver-hub-usage.json', label: '네이버 API 허브 월 500건 안전 상한 기록', optional: true},
    ],
    refsAndRules: [
      {path: 'knowledge/playbooks/blog-operations.md', label: '블로그 운영 지침'},
      {path: 'knowledge/blog-seo-affiliate-research-2026-11-26.md', label: '블로그 검색 노출 실증 자료집(SEO)'},
      {path: 'data/blog/benchmarks/2026-11-28-summary.md', label: '11/28 블로그 벤치마크 요약 (글쓰기 연결)', optional: true},
    ],
    scripts: [
      {path: 'scripts/blog/keyword-volume.mjs', label: '네이버 월 검색량 조회'},
      {path: 'scripts/blog/naver-api-hub.mjs', label: '네이버 API 허브 공통 호출(월 500건 상한)·검색어트렌드 계절 선점'},
      {path: 'scripts/blog/old-sc-queries.mjs', label: '옛 검색어 금융·개발 잡음 자동 차단'},
      {path: 'scripts/planning-board.mjs', label: '통합 기획 리스트(가전 블로그 대기열·계절 상승·빈틈·색인 통합 조회)'},
      {path: 'scripts/planning-auto-picks.mjs', label: '매일 새벽 추천 후보 2~3개 + 권장 공개 시기 뽑기'},
    ],
    checks: [
      '사람들이 찾는 말에서 글감 출발 · 쓰기 전 질문 네 개(12/19)',
      '핵심 주 검색어 중복(자기 잠식) 차단',
      '대기열 6개 이상 유지 및 3편 버퍼 예약 준비',
      '네이버 API 허브 월 500건 하드 브레이크 및 14일 추세 캐시',
    ],
  },
  {
    id: 'B2',
    code: 'B2',
    title: '블로그 초안·대표 이미지 작성',
    domain: 'blog',
    kind: 'step',
    mode: {kind: 'auto', text: '월·수·금 무인 자동 작성(작업 예약 IHM-Blog-Tech-Writer)'},
    when: '월·수·금 자동 실행(또는 수동 실행) 시 대기열 1건을 꺼낼 때',
    approval: '초안·쿠팡 링크·대표 이미지 생성 후 B2-검수로 전달',
    skills: [],
    dataInputs: [
      {path: 'data/blog/tech-queue.json', label: '발행 대기열'},
      {path: 'data/blog/tech-posts.json', label: '같은 갈래 내부 링크 후보'},
      {path: 'data/blog/naver-trends-cache.json', label: '네이버 검색어트렌드 계절 선점 캐시(14일 · 1.15배+ 상승 주제 자동 우선 선택)', optional: true},
      {path: 'data/blog/naver-hub-usage.json', label: '네이버 API 허브 월 500건 안전 상한 기록(상위 글 조회 전 상한 확인)', optional: true},
      {path: 'data/blog/top-posts-gaps.json', label: '상위 글 2층 광고 거름망·빈틈 3개 캐시(90일 · 원문 미저장)', optional: true},
      {path: 'data/youtube/design-drawer.json', label: '지식서랍 B2 자동 선별(직전 3편 중복 배제·해당 없음 허용)', optional: true},
    ],
    dataOutputs: [
      {path: 'data/blog/drafts', label: '블로그 초안 보관'},
    ],
    refsAndRules: [
      {path: 'scripts/blog/prompts/tech-post.md', label: '블로그 글쓰기 지침'},
      {path: 'knowledge/playbooks/blog-operations.md', label: '블로그 운영 지침'},
      {path: 'scripts/blog/tech-theme.css', label: '가전 정밀 매뉴얼 테마(차가운 연회백·6px·번호 배지)'},
      {path: 'scripts/blog/tech-list-tidy.html', label: '가전 목록 정리·글꼴 가젯'},
      {path: 'data/blog/benchmarks/2026-11-28-summary.md', label: '11/28 1회 수동 조사 22편 요약(자동 갱신·상위 글 자동 수집 없음)', optional: true},
    ],
    scripts: [
      {path: 'scripts/blog/write-tech-post.mjs', label: '초안 작성'},
      {path: 'scripts/blog/benchmark-summary.mjs', label: '11/28 벤치마크 요약을 글쓰기에 넣기'},
      {path: 'scripts/blog/top-posts-gaps.mjs', label: '상위 글 2층 광고 거름망(네이버 규칙·구글 일시 본문 3등급)·빈틈 3개 추출'},
      {path: 'scripts/pillar1-keywords.mjs', label: '기둥 1 · 가전블로그 키워드 연결'},
      {path: 'scripts/blog/hero-image.mjs', label: '대표 이미지 생성'},
      {path: 'scripts/blog/hero-stage.mjs', label: '대표 이미지 합성'},
      {path: 'scripts/blog/coupang-partners.mjs', label: '쿠팡 링크·대가 문구'},
    ],
    checks: [
      '제조사 공식 출처 1:1 프로그램 대조',
      '쿠팡 이미지 금지·조건부 공정위 대가 문구(링크 1개 이상 필수)·광고 속성 포함',
      '11/28 블로그 벤치마크 요약·키워드·서브 롱테일 브리프 참고',
      '상위 글 2층 광고 거름망(껍데기 광고 제외·정보+제휴 보존·원문 저장 0)',
      '가전 대표 그림 실물 다큐 매체 경계 및 두 블로그 교차 해시 중복 차단',
      '지식서랍 B2 4기준 자동 선별 및 발행 기록(knowledgeCardIds) 연결',
    ],
  },
  {
    id: 'B2_REVIEW',
    code: 'B2-검수',
    title: '발행 전 2중 검수',
    domain: 'blog',
    kind: 'review',
    mode: {kind: 'auto', text: '무인 자동 규칙 검사 + 독자 눈 검수'},
    when: '블로그 초안 생성 직후, 블로거에 올리기 직전',
    approval: '자동 규칙 검사(3연속 실패 시 자동 멈춤) + 독자 눈 검수',
    skills: [
      {path: '.agents/skills/slop-rewrite/SKILL.md', label: 'AI 티 검사 71규칙 참고(slop-rewrite)'},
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
      '핵심 주 검색어 중복(자기 잠식) 차단',
      '고정 대분류 라벨(4종·1~2개)·메타 150바이트 판박이 차단·제목 길이·대형 가전 소품 미스매치 차단',
      '금지어·조건부 대가성 문구·쿠팡 이미지 금지·공식 출처 1:1 대조',
      '같은 갈래 내부 링크 존재·개수 검사',
      'AI 티 71규칙 바닥선 검사',
      '3연속 실패 시 자동 발행 즉시 멈춤',
      '독자 눈 1회 검수 (reader-review)',
      '지식서랍 참조 사전 차단(checkBlogKnowledgeRefs: 단계 불일치·직전 3편 중복·보류 차단)',
    ],
  },
  {
    id: 'B3',
    code: 'B3',
    title: '블로그 자동 발행',
    domain: 'blog',
    kind: 'step',
    mode: {kind: 'auto', text: '검수를 통과하면 무인 자동 발행'},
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
      {path: 'scripts/blog/publish-post.mjs', label: '블로거 발행(Blogger API)'},
      {path: 'scripts/blog/blogger-image-upload.mjs', label: '이미지 업로드'},
      {path: 'scripts/blog/blogger-post-settings.mjs', label: '발행 글 설정'},
      {path: 'scripts/blog/ad-slots.mjs', label: '글 속 광고 자리 넣기·안전 검사'},
      {path: 'scripts/blog/next-read.mjs', label: '이어 읽기 문장·글 끝 다음 글'},
    ],
    checks: [
      '3편 버퍼 예약 발행 유지',
      '글 속 광고 자리(읽기 구간 깊이 a·b·c 중 글마다 고정 1~2자리, 안전 검사 통과해야 발행) · 이어 읽기는 광고가 먼저 자리 잡은 뒤 넣고 광고가 줄면 막음',
      '비교표 직후 맥락형 제품 상자 배치(도입부 금지) 및 링크 0개 정보글 대가 문구 생략',
      '멈춤 상태 시 즉시 중단(npm run blog-resume 승인 도장 전 재개 금지)',
    ],
  },
  {
    id: 'B4',
    code: 'B4',
    title: '구글 색인·쿠팡 실적 수집',
    domain: 'blog',
    kind: 'step',
    mode: {kind: 'auto', text: '무인 실행 때마다 자동 수집'},
    when: '무인 실행마다 또는 수동 수집 시',
    approval: '실측 수집 후 아침 브리핑과 B1 주제 선정에 반영',
    skills: [],
    dataInputs: [
      {path: 'data/blog/tech-posts.json', label: '발행 글 주소 목록'},
      {path: 'data/blog/clarity-daily.json', label: 'Clarity 받은 기록(요약이 읽어 글별 누적을 만듦)', optional: true},
      {path: 'data/blog/section-maps.json', label: '글 구간 지도(요약이 읽어 스크롤 %를 구간 이름으로 바꿈)', optional: true},
      {path: 'data/blog/clarity-summary.json', label: "브리핑 '판정까지 남은 숫자'가 읽음", optional: true},
      {path: 'output/blog/private/adsense-watch.json', label: '애드센스 클릭 경보 기록(브리핑이 3일 이내 경보를 보여 줌, 비공개 드라이브)', optional: true},
    ],
    dataOutputs: [
      {path: 'data/blog/search-console.json', label: '구글 색인·노출·클릭'},
      {path: 'data/blog/english-search-console.json', label: '영어 블로그 구글 실측', optional: true},
      {path: 'data/blog/clarity-daily.json', label: '블로그 Clarity 글별 스크롤 깊이·머문 시간·들어온 곳 매일 기록(수익 숫자 없음)', optional: true},
      {path: 'data/blog/section-maps.json', label: '글 구간 지도(휴대폰·PC에서 각 구간이 문서 높이 몇 %에서 시작하는지)', optional: true},
      {path: 'data/blog/clarity-summary.json', label: 'Clarity 글별 누적·읽은 구간 이름·보류/판정', optional: true},
      {path: 'output/blog/private/coupang-reports.json', label: '쿠팡 실적 (비공개 드라이브)', optional: true},
      {path: 'output/blog/private/adsense-reports.json', label: '애드센스 실적·경고 (비공개 드라이브)', optional: true},
      {path: 'output/blog/private/adsense-watch.json', label: '애드센스 클릭 경보·기록(비공개 드라이브)', optional: true},
      {path: 'data/youtube/design-drawer.json', label: '지식서랍 B4 블로그 30일 서치 콘솔 분리 검증', optional: true},
    ],
    refsAndRules: [
      {path: 'knowledge/playbooks/blog-operations.md', label: '색인 벽·실적 기준'},
    ],
    scripts: [
      {path: 'scripts/blog/search-console.mjs', label: '구글 서치 콘솔 수집 (가전·영어)'},
      {path: 'scripts/blog/coupang-reports.mjs', label: '쿠팡 실적 수집'},
      {path: 'scripts/blog/adsense-reports.mjs', label: '애드센스 읽기 전용 수집·경고 감시'},
      {path: 'scripts/blog/ad-watch.mjs', label: '애드센스 매일 받기·클릭 급증 경보'},
      {path: 'scripts/blog/blog-status.mjs', label: '브리핑 상태 요약'},
      {path: 'scripts/blog/clarity-daily.mjs', label: 'Clarity 매일 받기·해석 기준(방문 100회 전 판정 보류)'},
      {path: 'scripts/blog/section-map.mjs', label: '글 구간 지도 재기(휴대폰·PC 실제 화면)'},
    ],
    checks: [
      '구글 서치 콘솔·쿠팡·애드센스 통합 Effective Page RPM 정산 → 아침 브리핑·B1 주제 선정 반영',
      '지식서랍 B4 30일 이상 발행 글 서치 콘솔 분리 검증(30일 미만 대기 보호)',
      'Clarity 글별 스크롤·머문 시간·들어온 곳 매일 수집(방문 100회 전 판정 보류)',
      '애드센스 매일 받기·클릭 급증 경보(실수 클릭 의심, 알리기만) · 브리핑 판정까지 남은 숫자',
    ],
  },
  {
    id: 'B4_REVIEW',
    code: 'B4-검수',
    title: '주간 3대 경고 점검 (승인 관문)',
    domain: 'blog',
    kind: 'gate',
    mode: {kind: 'ai', text: '주 1회 AI가 실제 화면 점검, 경고가 나오면 대표님 승인'},
    when: '주 1회(7일마다) 또는 아침 브리핑 경고 점검 알림 시',
    approval: '경고 감지 시 자동 발행 즉시 정지 → 대표님 승인 전 재개 금지',
    skills: [],
    dataInputs: [
      {path: 'data/blog/tech-runs.json', label: '무인 실행 결과 이력(멈춤·경고 판단)'},
      {path: 'output/blog/private/coupang-reports.json', label: '쿠팡 실적(주간 점검)', optional: true},
      {path: 'output/blog/private/adsense-reports.json', label: '애드센스 경고·실적(주간 점검)', optional: true},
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
      {path: 'scripts/blog/blog-resume.mjs', label: '멈춤 해제 대표님 명시 승인 도장(npm run blog-resume)'},
    ],
    checks: [
      '구글 서치 콘솔 직접 조치·보안 문제 점검',
      '구글 애드센스 정책 센터 위반·제한 점검',
      '쿠팡 파트너스 공지·이메일 경고 점검',
      '경고 시 즉시 멈춤 → 대표님 명시 승인 도장(npm run blog-resume) 전 재개 금지',
    ],
  },
  {
    id: 'E1',
    code: 'E1',
    title: '영어 블로그 소재·검색어 선정',
    domain: 'english_blog',
    kind: 'step',
    mode: {kind: 'ai', text: '후보는 매일 루프가 자동 등록(공개 30일 안 롱폼), 소재 확정은 AI'},
    when: '유튜브 영상 공개·예약 후 복습 글을 쓸 때',
    approval: '검색 수요·유튜브 복습 주제 확인 후 초안 대상 선정',
    skills: [],
    dataInputs: [
      {path: 'data/youtube/catalog.json', label: '유튜브 영상 목록'},
      {path: 'data/blog/english-posts.json', label: '영어 블로그 글 목록·자동 후보'},
      {path: 'data/keywords/pillar1-keywords.json', label: '기둥 1 · 영어블로그 키워드'},
      {path: 'data/blog/english-search-console.json', label: '영어 블로그 구글 실측', optional: true},
      {path: 'data/youtube/design-drawer.json', label: '지식서랍 E3 영어 블로그 30일 분리 검증', optional: true},
      {path: 'data/planning/auto-picks.json', label: '매일 AI 추천 후보·권장 시기', optional: true},
    ],
    dataOutputs: [
      {path: 'data/blog/english-drafts', label: '영어 블로그 초안 보관'},
    ],
    refsAndRules: [
      {path: 'knowledge/playbooks/blog-operations.md', label: '블로그 운영 지침'},
    ],
    scripts: [
      {path: 'scripts/blog/keyword-volume.mjs', label: '네이버 월 검색량 조회'},
      {path: 'scripts/planning-board.mjs', label: '통합 기획 리스트(롱폼↔영어 블로그 파생 누락 확인)'},
      {path: 'scripts/planning-auto-picks.mjs', label: '매일 새벽 추천 후보 2~3개 + 권장 공개 시기 뽑기'},
    ],
    checks: [
      '100% 발음 원리 통일(공개 30일 안 롱폼 복습 후보)',
      '입구는 사람들이 찾는 생활 단어 · 알맹이는 소리 원리 · 쓰기 전 질문 네 개(12/19)',
      '검색 수요·구글 실측 확인',
    ],
  },
  {
    id: 'E2',
    code: 'E2',
    title: '영어 복습 글·미니 과외방 작성',
    domain: 'english_blog',
    kind: 'step',
    mode: {kind: 'ai', text: 'AI가 복습 글·이미지를 씀'},
    when: 'E1 소재 확정 후 본문·발음 복습 카드·대표 이미지를 만들 때',
    approval: '초안·대표 이미지 생성 후 E2-검수로 전달',
    skills: [],
    dataInputs: [
      {path: 'data/blog/english-drafts', label: '영어 블로그 초안'},
      {path: 'data/blog/english-posts.json', label: '기존 복습 글 연계'},
      {path: 'data/youtube/design-drawer.json', label: '지식서랍 E2 자동 선별(해당 없음 허용)', optional: true},
    ],
    dataOutputs: [
      {path: 'data/blog/english-drafts', label: '검수 대기 영어 초안'},
    ],
    refsAndRules: [
      {path: 'knowledge/playbooks/blog-operations.md', label: '블로그 운영 지침'},
      {path: 'scripts/blog/english-theme.css', label: '영어 크림 서재 노트 테마(명조 제목·18px·테라코타)'},
      {path: 'scripts/blog/english-list-tidy.html', label: '영어 목록 정리·경량 명조(display=swap) 가젯'},
    ],
    scripts: [
      {path: 'scripts/pillar1-keywords.mjs', label: '기둥 1 · 영어블로그 키워드 연결'},
      {path: 'scripts/blog/hero-image.mjs', label: '대표 이미지 생성'},
      {path: 'scripts/blog/hero-stage.mjs', label: '대표 이미지 합성'},
    ],
    checks: [
      '100% 발음 원리 통일·하단 미니 과외방 구성',
      '영상·버튼 근처 광고 금지(애드센스 보호)',
      '지식서랍 E2 자동 선별·사전 차단(억지 적용 금지)',
    ],
  },
  {
    id: 'E2_REVIEW',
    code: 'E2-검수',
    title: '영어 블로그 2중 검수',
    domain: 'english_blog',
    kind: 'review',
    mode: {kind: 'auto', text: '자동 바닥선 검사 + 독자 눈 검수'},
    when: '영어 블로그 초안 작성 직후, 블로거에 올리기 직전',
    approval: '자동 바닥선 검사 + 독자 눈 검수 통과 시 발행',
    skills: [
      {path: '.agents/skills/slop-rewrite/SKILL.md', label: 'AI 티 검사 71규칙 참고(slop-rewrite)'},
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
      '학술 전문용어·금지어·고정 대분류 라벨(3종·1~2개)·메타 판박이 차단',
      'AI 티 71규칙 바닥선 검사',
      '100% 발음 원리·따뜻한 종이 도해 대표 그림·원본 유튜브 영상 링크·하단 미니 과외방 확인',
      '영어 수동 애드센스 슬롯 영상·버튼 이격 및 숨김 금지 자동 검사(안전선 21)',
      '독자 눈 검수 (reader-review)',
    ],
  },
  {
    id: 'E3',
    code: 'E3',
    title: '영어 블로그 발행·유튜브 연계',
    domain: 'english_blog',
    kind: 'step',
    mode: {kind: 'ai', text: 'AI가 발행하고 본문 영상 삽입·영상 설명란 링크로 유튜브와 연결'},
    when: 'E2-검수를 통과해 english.d40m.com에 올릴 때',
    approval: '발행 기록 저장 · 본문에 우리 영상 삽입 · 새 롱폼은 복습 글 주소를 영상 설명란에 연결',
    skills: [],
    dataInputs: [
      {path: 'data/blog/blogs.json', label: '블로그 계정·ID 정보'},
      {path: 'data/blog/english-drafts', label: '승인된 영어 초안'},
    ],
    dataOutputs: [
      {path: 'data/blog/english-posts.json', label: '영어 블로그 발행 목록'},
      {path: 'data/blog/english-search-console.json', label: '영어 블로그 구글 실측', optional: true},
      {path: 'data/youtube/design-drawer.json', label: '지식서랍 E3 영어 블로그 30일 분리 검증', optional: true},
    ],
    refsAndRules: [
      {path: 'knowledge/playbooks/blog-operations.md', label: '블로그 운영 지침'},
    ],
    scripts: [
      {path: 'scripts/blog/publish-post.mjs', label: '블로거 발행(Blogger API)'},
      {path: 'scripts/blog/blogger-image-upload.mjs', label: '이미지 업로드'},
      {path: 'scripts/blog/blogger-post-settings.mjs', label: '발행 글 설정'},
      {path: 'scripts/blog/search-console.mjs', label: '영어 블로그 구글 실측 수집'},
      {path: 'scripts/blog/next-read.mjs', label: '이어 읽기 문장·글 끝 다음 글(render 미리보기·검사)'},
      {path: 'scripts/blog/ad-slots.mjs', label: '글 속 광고 자리 넣기·안전 검사'},
    ],
    checks: [
      '구글 서치 콘솔 실측(data/blog/english-search-console.json) 수집',
      '발행 전 이어 읽기 render → 글 속 광고 자리 넣기(광고 유도 문구·글 쪼개기 금지, 안전 검사 통과해야 발행)',
      '본문 우리 영상 삽입 및 새 롱폼 설명란에 복습 글 주소 연결',
      '지식서랍 E3 30일 이상 영어 복습 글 서치 콘솔 분리 검증',
    ],
  },
  {
    id: 'C1',
    code: 'C1',
    title: '커뮤니티 퀴즈·투표·설문 초안',
    domain: 'community',
    kind: 'step',
    mode: {kind: 'ai', text: '후보는 매일 루프가 자동 등록, 퀴즈는 AI가 씀(대표님 승인 없음, 2026-12-04)'},
    when: '영상 예약 마무리(publish-wrapup) 때 그 영상 퀴즈를 · 쌓인 후보는 영상 없는 날에 나눠',
    approval: 'AI가 써서 자동 검사를 통과하면 approved: true로 두고 바로 C1-검수·C2로',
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
    checks: [
      '12/04 확정: 대표님 승인 없이 AI 자동 작성·자동 검사 · 12/20 확정: 공개 영상은 예약 없이 즉시 공개',
      '매일 루프 후보 자동 등록 + 예약 마무리 때 영상 퀴즈 작성',
      '기획 리스트 롱폼 파생 체인(짝 쇼츠·영어 블로그·퀴즈) 누락 확인',
    ],
  },
  {
    id: 'C1_REVIEW',
    code: 'C1-검수',
    title: '커뮤니티 자동 안전 검사',
    domain: 'community',
    kind: 'gate',
    mode: {kind: 'auto', text: '자동 검사만 — 대표님 승인 없음(2026-12-04 사용자 결정)'},
    when: 'AI가 퀴즈를 쓴 직후, 예약 전에',
    approval: '내부 번호·금지어·글자 수·이미지·중복·AI 티 자동 검사 → 통과하면 공개 영상은 예약 없이 바로 게시',
    skills: [],
    dataInputs: [
      {path: 'data/youtube/community-posts.json', label: 'AI가 쓴 게시물'},
    ],
    dataOutputs: [
      {path: 'data/youtube/community-posts.json', label: '검사 통과(approved: true)'},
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
      'AI 티 검사(slop-rewrite) 통과 뒤 approved: true',
    ],
  },
  {
    id: 'C2',
    code: 'C2',
    title: '커뮤니티 자동 게시·성과 확인',
    domain: 'community',
    kind: 'step',
    mode: {kind: 'auto', text: '새 영상 공개 직후 AI가 예약 없이 바로 게시(2026-12-20 대표님 확정 · 매일 루프 자동 게시·실제 노출 확인)'},
    when: '새 영상이 공개된 직후 바로',
    approval: '유튜브 예약 공개 + 실제 노출 확인 (4주 뒤 성과 정산)',
    skills: [],
    dataInputs: [
      {path: 'data/youtube/community-posts.json', label: '검사 통과 게시물'},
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
    checks: [
      '유튜브 자동 예약 게시·24시간 만료·중복 게시 방지',
      '4주 뒤 커뮤니티 성과 정산',
    ],
  },
  {
    id: 'S_REVIEW',
    code: 'S-검수',
    title: '공통 규칙·저장·위키 건강 점검',
    domain: 'system',
    kind: 'review',
    mode: {kind: 'auto', text: '저장할 때마다 자동 검사, 14일마다 AI 정리'},
    when: '저장(커밋) 시 · 테스트 시 · 14일 주기 위키 점검 시',
    approval: '자동 차단(줄 수·깨진 링크·양쪽 스킬 일치·가짜 숫자) + 14일 정리 초안',
    skills: [
      {path: '.agents/skills/wiki-maintenance/SKILL.md', label: '위키 정리(wiki-maintenance)'},
    ],
    dataInputs: [
      {path: 'data/youtube/daily-loop.json', label: '매일 루프 실행 기록(루프 건강 점검)'},
      {path: SHARED_LOOP_REPORT, label: '매일 루프 실행 기록 PC 공유본(다른 PC가 지난 새벽 결과를 봄)', optional: true},
      {path: 'knowledge/wiki-maintenance-state.json', label: '마지막 위키 정리일'},
      {path: 'knowledge/data-consumption-map.md', label: '데이터 소비 지도'},
      {path: 'knowledge/workflow-map/discussions.json', label: '설계 논의 과정 기록', optional: true},
      {path: 'data/ai-split/', label: '맡긴 일 기록(브리핑 ⚖️ 줄·npm run split -- list가 읽음)', optional: true},
      {path: 'data/youtube/briefing-collect.json', label: '오늘 브리핑 수집 끝 표시(있으면 두 번째 PC는 다시 모으지 않음 · briefing-sync·owner-write-push가 읽음)', optional: true},
    ],
    dataOutputs: [
      {path: 'knowledge/workflow-map/README.md', label: '전체 연결 지도 허브', optional: true},
      {path: 'data/ai-split/', label: '맡긴 일 기록(PC별, 누가·무슨 일·몇 분·전후 남은 양)', optional: true},
      {path: 'data/ai-usage/', label: '두 AI 사용량 기준값(PC별, npm run ai-usage -- --save가 쓰고 --compare가 읽음, 토큰 절약 2-5)', optional: true},
      {path: 'data/youtube/briefing-collect.json', label: '오늘 브리핑 수집 끝 표시(PC·시각) — 두 번째 PC는 받은 숫자로 브리핑하고 스튜디오 창을 열지 않음', optional: true},
    ],
    refsAndRules: [
      {path: 'AGENTS.md', label: '공통 운영 지도 (190줄 상한)'},
      {path: 'knowledge/index.md', label: '지식 전체 목차'},
      {path: 'knowledge/playbooks/model-split.md', label: '클로드 메인 분업 상세 절차(CLAUDE.md에서 옮김)'},
    ],
    scripts: [
      {path: 'scripts/commit-guard.mjs', label: '저장 전 안전 검사'},
      {path: 'scripts/lint-knowledge.mjs', label: '지식·스킬 거버넌스 검사'},
      {path: 'scripts/tests/data-consumption-map.test.mjs', label: '데이터 소비 지도 시험'},
      {path: 'scripts/loop-health.mjs', label: '루프·위생 화재경보기'},
      {path: 'scripts/workflow-map.mjs', label: '연결 지도 만들기(npm run workflow-map)'},
      {path: 'scripts/workflow-map-outputs.mjs', label: '지도 출력 파일 목록'},
      {path: 'scripts/youtube-analytics-server.mjs', label: '대시보드 서버(포트 3001)'},
      {path: 'scripts/test-client-syntax.mjs', label: '대시보드 화면 검사(탭·보기마다 샘플을 그려 확인, 서버 다시 켠 뒤)'},
      {path: 'scripts/open-dashboard.mjs', label: '대시보드 켜기·바탕화면 아이콘(열 때 다른 PC 내용 자동 받기)'},
      {path: 'scripts/work-memo.mjs', label: '놓친 일 메모장(npm run memo)'},
      {path: 'scripts/site-codes.mjs', label: '메모함 관리 코드 칸(광고·분석 번호 읽기·비밀값 막기)'},
      {path: 'scripts/owner-comment-watch.mjs', label: '대표님 글 알림(대화 중)'},
      {path: 'scripts/owner-write-push.mjs', label: '대표님 글 바로 올리기'},
      {path: 'scripts/session-briefing-hook.mjs', label: '대화 시작 훅(클로드·제미나이 공용 브리핑·메모 알림)'},
      {path: 'scripts/session-briefing-core.mjs', label: '클로드·제미나이 공통 시작 브리핑 7기능 모듈'},
      {path: 'scripts/briefing.mjs', label: '수동 시작 브리핑(npm run briefing · 공통 7기능)'},
      {path: 'scripts/briefing-sync.mjs', label: '하루 1회 수집 · 두 PC 브리핑 수집 한 번만(오늘 수집 끝 표시를 숫자와 함께 바로 올림)'},
      {path: 'scripts/handoff-auto.mjs', label: 'AI 작업 인수인계 자동 기록(PC별 파일 분리·커밋 직후·압축 직전)'},
      {path: 'scripts/safe-pull.mjs', label: '안전하게 받기(npm run pull)'},
      {path: 'scripts/git-lock.mjs', label: '공용 깃 실행 잠금(동시 실행 충돌 차단)'},
      {path: 'scripts/pc-sync.mjs', label: 'PC 2대 대용량 자료·대화 공유 및 공식 폐기 명부(npm run pc-sync)'},
      {path: 'scripts/pc-setup.mjs', label: 'PC 준비 상태 점검 및 미감지 일치 검사 · AI 개인 훅·훅이 실제로 도는지(묶음 6)'},
      {path: 'scripts/hidden-tasks.mjs', label: '예약 작업·바탕화면 아이콘을 검은 창 없는 방식으로 점검·고치기(PC 준비 점검이 부름, 12/15)'},
      {path: 'scripts/ensure-pip-tool.mjs', label: 'PC끼리 무료 파이썬 도구 맞추기(영상 받기·장면 찾기 저절로 설치·명령 경로, 12/12)'},
      {path: 'scripts/loop-report.mjs', label: '새벽 루프 결과 PC 공유본'},
      {path: 'scripts/growth-rules.mjs', label: '성장 규칙·시작 안내 문구'},
      {path: 'scripts/repair-records.mjs', label: '수리 근거 기록·자동 판정'},
      {path: 'scripts/stage-history.mjs', label: '단계 불 색깔 이력(30회)'},
      {path: 'scripts/model-stamp.mjs', label: '대화 기록에서 지금 모델·강도·대화창 읽기와 기준 판정(knowledge/model-tiers.json)'},
      {path: 'scripts/route-slip.mjs', label: '길 안내 한 장 만들기·도장·붙여 넣을 문구·측정(npm run route)'},
      {path: 'scripts/review-run.mjs', label: '검사 대화를 메인이 화면 없이 띄우기 — 구현 반대 회사: 클로드 Opus 엑스트라 높음 / 제미나이 Neon XHigh 명령 없이(npm run review-run, 12/14)'},
      {path: 'scripts/impl-run.mjs', label: '제미나이 구현 일꾼을 메인이 화면 없이 띄우기 — 명령 없이·바꿀 파일만 쓰기·시험은 띄우는 쪽이 돌리고 고쳐 쓰기 1번(npm run impl-run, 12/14 묶음 2-3)'},
      {path: 'scripts/research-run.mjs', label: '조사 넘기기 — 제미나이가 파일·기록·웹(--web)을 읽고 정해진 틀(결론·확인한 사실+출처·가설·반대 근거·못 찾은 것)로 요약만 씀, 메인은 대조만(npm run research-run, 12/14)'},
      {path: 'scripts/ai-split.mjs', label: '두 통(클로드·제미나이) 남은 양 읽기·5시간 몫 차이 15%p 이상이면 덜 쓴 쪽·아니면 주간 버려질 몫 큰 쪽에 맡기는 규칙(12/14·12/15)·맡긴 일 기록(npm run split, 묶음 1)'},
      {path: 'scripts/agy-terms-watch.mjs', label: '제미나이 띄우기 약관 문장 매일 확인 — 공식 FAQ에서 사라지면 검사·구현 띄우기 멈춤(묶음 2-4)'},
      {path: 'scripts/model-gate.mjs', label: '모델·강도 문지기 훅(길 안내 도장·기준 미달 막기·안내판)'},
      {path: 'scripts/report-check.mjs', label: '답이 끝날 때 브리핑·작업 보고 틀 검사 훅(빠진 것만 한 번 되돌림)'},
      {path: 'scripts/agy-compact-watch.mjs', label: '제미나이 대화 압축 흔적을 알아채 열린 메모·하던 일 쪽지 다시 넣는 훅(묶음 2-2)'},
      {path: 'scripts/ai-pair-ledger.mjs', label: '클로드·제미나이 짝 장부 검사·두 훅 설정 자동 생성·공용 규칙 문서 점검(묶음 1·3)'},
      {path: 'scripts/work-note.mjs', label: '하던 일 쪽지·상대 AI 대화 기록 읽기·넘겨받기(npm run note, 묶음 5)'},
      {path: 'scripts/ai-usage.mjs', label: '두 AI 대화 기록 사용량 분석·기준값 저장·전후 비교(npm run ai-usage, 토큰 절약 2-5, 12/17)'},
      {path: 'scripts/agent-concurrency-guard.mjs', label: '보조 에이전트 동시 실행 2명 상한 + sonnet-worker 전 최근 30분 맡긴 일 시작 기록 확인 훅(클로드 Agent·제미나이 invoke_subagent, 12/15)'},
    ],
    checks: [
      '공통 규칙 문서 190줄·22KB·실수 정원 10개 상한(AGENTS.md)',
      '논의 대화는 반박 → 검증 → 나갈 방향 → 결론 기록 순서, 네 칸이 비면 기록 명령이 막음(work-memo.mjs discuss, 12/19 대표님)',
      '스킬 260줄 이하·두 AI 사본 일치(.agents/.claude)',
      '지식 문서 깨진 링크·목차에서 빠진 핵심 문서 0건(knowledge)',
      '저장 안전선(비밀·참고자료·10MB+·미디어·위험 git 명령·가짜 성과 숫자·과장 완료 표현 차단)',
      '결정 반영(wiredIn)·결정적 검사(check)·단계 본문(stageBody)·원본↔대장 동기화 잠금(charter.json)',
      '옛 도구 30개 재발 차단 및 지도 최신 생성(npm run workflow-map)·수리 근거 기록(repairs.json)',
      '버그 수정 3종 기록(수리 근거 repairs.json + 메모함 버그 work-memos.json + 관련 진행 중 논의 코멘트 discussions.json) 및 화면 변경 시 서버 재시작·브라우저 직접 확인',
      '클로드·제미나이 4대 감시 훅·시작 브리핑 7기능 동일성 및 제미나이 커밋 1회 검수 알림(ai-parity.test.mjs)',
      '메모·아이디어 마감↔논의 과정·지도 5대 판 유기적 자동 연동 및 저장 전 일치 잠금(work-memo.mjs · commit-guard.mjs)',
      '실전 확인 3갈래(real·pending·unit-is-real) 강제 및 서버·훅·루프·실행기 단위시험 단독 완료 차단(checkDecisionVerify)',
      '새 논의 초기 대화 맥락 코멘트 누락 차단(commit-guard.mjs)',
      '두 통 나누기 규칙(5시간 차이 15%p 이상이면 덜 쓴 쪽·아니면 시간당 남는 몫·5시간 80%·주간 예비 25%·검사는 반대 회사) 및 sonnet-worker 전 30분 맡긴 일 시작 기록 훅 차단 시험(ai-split.test.mjs·agent-concurrency-guard.test.mjs)',
      '제미나이 검사 띄우기: 명령 막기·결과 파일 쓰기 때 검사 도장·첫 줄로 마감·일꾼 밖 파일은 되돌리지 않고 알림만 시험(review-run.test.mjs·model-gate.test.mjs)',
      '제미나이 구현 일꾼: 바꿀 파일만 쓰기·파일 쓰기 때 구현 도장·시험은 띄우는 쪽·고쳐 쓰기 1번 시험(impl-run.test.mjs·model-gate.test.mjs)',
      '14일 주기 위키 정리 도래 확인',
      '제미나이 명령줄 띄우기 허용 문장(공식 FAQ) 매일 확인·사라지면 띄우기 멈춤(agy-terms-watch.test.mjs)',
    ],
  },
]);

// ── 누가 움직이나(작업 방식) · 상태 이름 (2026-12-04 대표님 지시: 한눈에 자동/수동·고장/대기 구분) ──
export const MODE_KINDS = Object.freeze({
  auto: {icon: '⚙️', label: '자동'},
  ai: {icon: '🤖', label: 'AI 작업'},
  user: {icon: '🙋', label: '대표님 승인·선택'},
});
export const STATUS_INFO = Object.freeze({
  ok: {icon: '🟢', label: '정상', who: ''},
  stale: {icon: '🟠', label: '점검 필요', who: 'AI'},
  waiting: {icon: '⏸️', label: '대표님 확인 대기', who: '대표님'},
  broken: {icon: '🔴', label: '고장', who: 'AI'},
});
const STATUS_RANK = {ok: 0, stale: 1, waiting: 2, broken: 3};
export const stageModeText = (stage) => {
  const m = stage?.mode || {};
  const k = MODE_KINDS[m.kind] || MODE_KINDS.ai;
  return `${k.icon} ${k.label}`;
};

// ── 워크플로우 루프(단계 순서). 순서도 5장·데이터 흐름·마인드맵·AI 진입점이 모두 이 정의 하나로 그린다. ──
// 2026-12-04 실제 코드와 대조: 공개 롱폼 → 영어 블로그·커뮤니티 후보 등록은 매일 루프의 공개 뒤 정리(post-publish-pipeline.mjs)가 한다.
// "영어 블로그 → 커뮤니티 공유"는 코드·규칙 어디에도 없어 뺐고, 규칙에 있는 "복습 글 주소 → 새 롱폼 설명란"(blog-operations.md 7절 트랙 B)을 넣었다.
export const WORKFLOW_LOOPS = Object.freeze([
  {id: 'youtube', label: '유튜브 영상 루프', start: '새 편 기획을 시작할 때 · 재료는 매일 새벽 1시 자동 수집', chain: ['Y1', 'Y2', 'Y3', 'Y3_REVIEW', 'Y4', 'Y4_REVIEW', 'Y5_REVIEW', 'Y5', 'Y6'], back: [['Y6', 'Y2', '7일 결과·기준선을 다음 편 기획에 반영'], ['Y6', 'Y3', '통한 화면 원리(디자인 서랍)를 다음 편 시트 화면 줄에 반영']]},
  {id: 'blog', label: '가전 블로그 무인 루프', start: '월·수·금 새벽 무인 실행(작업 예약 IHM-Blog-Tech-Writer)', chain: ['B1', 'B2', 'B2_REVIEW', 'B3', 'B4', 'B4_REVIEW'], back: [['B4', 'B1', '색인·쿠팡 실적을 주제 고르기에 반영'], ['B4_REVIEW', 'B3', '경고가 나오면 자동 발행 멈춤']]},
  {id: 'english_blog', label: '영어 블로그 루프', start: '영상 공개 뒤 · 후보는 매일 루프가 자동 등록', chain: ['E1', 'E2', 'E2_REVIEW', 'E3'], back: [['E3', 'E1', '구글 실측을 다음 소재 고르기에 반영']]},
  {id: 'community', label: '커뮤니티 루프', start: '영상 예약 마무리 때 AI가 그 영상 퀴즈를 써서 예약 · 후보는 매일 루프가 자동 등록', chain: ['C1', 'C1_REVIEW', 'C2'], back: []},
  {id: 'system', label: '공통 안전선', start: '저장할 때마다 자동 · 14일마다 AI 정리', chain: ['S_REVIEW'], back: []},
]);
export const CROSS_LOOP_LINKS = Object.freeze([
  ['Y5', 'E1', '공개 롱폼 → 복습 글 후보 자동 등록'],
  ['Y5', 'C1', '공개 롱폼 → 3초 퀴즈 후보 자동 등록'],
  ['E3', 'Y5', '복습 글 주소 → 새 롱폼 설명란'],
  ['B4_REVIEW', 'Y5', '같은 애드센스 계정 보호'],
  ['S_REVIEW', 'Y3_REVIEW', '저장·규칙·위키 보호'],
  ['S_REVIEW', 'B2_REVIEW', '저장·규칙 보호'],
  ['S_REVIEW', 'E2_REVIEW', '저장·규칙 보호'],
]);
/**
 * 루프 사이 연결의 근거(2026-12-04 사용자: 지도 운영 규칙도 결정적 검사는 코드로).
 * 데이터가 실제로 넘어가는 연결은 그 일을 하는 파일과 들어 있어야 할 글을 적고, 시험이 매번 확인한다.
 * 근거 없이 손으로 그린 연결(12/04 영어 블로그→커뮤니티)이 다시 생기지 않게 한다. 보호 관계(같은 계정·저장 규칙)는 근거 문서를 적는다.
 */
export const CROSS_LOOP_EVIDENCE = Object.freeze({
  'Y5>E1': {path: 'scripts/post-publish-pipeline.mjs', has: 'englishAdded += 1'},
  'Y5>C1': {path: 'scripts/post-publish-pipeline.mjs', has: 'cp-cand-'},
  'E3>Y5': {path: 'knowledge/playbooks/blog-operations.md', has: '그 주소를 유튜브 설명란에 연결'},
  'B4_REVIEW>Y5': {path: 'knowledge/playbooks/blog-operations.md', has: '동일 애드센스 계정 보호'},
  'S_REVIEW>Y3_REVIEW': {path: 'scripts/commit-guard.mjs', has: 'auditGovernance'},
  'S_REVIEW>B2_REVIEW': {path: 'scripts/commit-guard.mjs', has: 'auditGovernance'},
  'S_REVIEW>E2_REVIEW': {path: 'scripts/commit-guard.mjs', has: 'auditGovernance'},
});
/** 단계가 속한 루프 */
export const loopOfStage = (id) => WORKFLOW_LOOPS.find((lp) => lp.chain.includes(id)) || null;
/** 단계의 앞·뒤(루프 순서·되돌림·다른 루프 연결). 지도·AI 진입점·화면이 같은 답을 쓴다. */
export function stageNeighbors(id) {
  const prev = [];
  const next = [];
  for (const lp of WORKFLOW_LOOPS) {
    const i = lp.chain.indexOf(id);
    if (i > 0) prev.push({id: lp.chain[i - 1], label: '', kind: 'chain'});
    if (i >= 0 && i < lp.chain.length - 1) next.push({id: lp.chain[i + 1], label: '', kind: 'chain'});
    for (const [a, b, l] of lp.back) {
      if (a === id) next.push({id: b, label: l, kind: 'back'});
      if (b === id) prev.push({id: a, label: l, kind: 'back'});
    }
  }
  for (const [a, b, l] of CROSS_LOOP_LINKS) {
    if (a === id) next.push({id: b, label: l, kind: 'cross'});
    if (b === id) prev.push({id: a, label: l, kind: 'cross'});
  }
  return {prev, next};
}

/**
 * 1-1 루프별 최단거리 검증 사양(2026-12-09 유기적 순환 엔진):
 * 고장·점검 단계가 발견되면 해당 루프의 하류 영향 사슬과 바로 돌릴 자동 시험·매일 루프 단계를 안내한다.
 */
export const LOOP_VERIFY_SPECS = Object.freeze({
  youtube: {
    tests: ['scripts/tests/episode-ledger.test.mjs', 'scripts/tests/next-episode-input.test.mjs', 'scripts/tests/pillar2-competitor-hub.test.mjs'],
    dailySteps: ['sync', 'episodeLedger', 'nextInput'],
  },
  blog: {
    tests: ['scripts/tests/blog-tech-run.test.mjs', 'scripts/tests/blog-check-post.test.mjs'],
    dailySteps: ['naverTrends'],
  },
  english_blog: {
    tests: ['scripts/tests/blog-reader-review.test.mjs'],
    dailySteps: ['englishSearchConsole'],
  },
  community: {
    tests: ['scripts/tests/post-publish-pipeline.test.mjs'],
    dailySteps: ['postPublish'],
  },
  system: {
    tests: ['scripts/tests/workflow-map.test.mjs', 'scripts/tests/commit-guard.test.mjs', 'scripts/tests/work-memo.test.mjs'],
    dailySteps: ['workflowMap', 'tests'],
  },
});

/** 단계 ID에서 소속 루프 하류 영향 사슬·교차 연결·권장 시험을 최단거리로 추적한다. */
export function traceShortestFixPath(stageId) {
  const lp = loopOfStage(stageId);
  if (!lp) return null;
  const idx = lp.chain.indexOf(stageId);
  const impactChain = idx >= 0 ? lp.chain.slice(idx) : [stageId];
  const backTargets = (lp.back || []).filter(([a]) => impactChain.includes(a)).map(([, b]) => b);
  const crossTargets = CROSS_LOOP_LINKS.filter(([a]) => impactChain.includes(a)).map(([, b]) => b);
  const spec = LOOP_VERIFY_SPECS[lp.id] || {tests: [], dailySteps: []};
  const chainStr = impactChain.join('→');
  const crossStr = crossTargets.length ? ` (+연결 ${[...new Set(crossTargets)].join(',')})` : '';
  const testStr = spec.tests.length ? ` · 검증 ${spec.tests.map((t) => t.split('/').pop()).join(', ')}` : '';
  return {
    loopId: lp.id,
    loopLabel: lp.label,
    impactChain,
    backTargets: [...new Set(backTargets)],
    crossTargets: [...new Set(crossTargets)],
    verifyTests: spec.tests,
    dailySteps: spec.dailySteps,
    summary: `${lp.label}(${chainStr}${crossStr})${testStr}`,
  };
}

// ── 매일 자동 루프(scripts/daily-loop.mjs)의 단계표. 단계 이름이 바뀌면 시험이 알려 준다. ──
// stages: 그 단계가 하는 일이 속한 작업 단계(실패하면 그 단계가 고장으로 뜬다). 결과를 쓰는 단계는 데이터로 따로 계산한다.
// maxAgeHours: 이 시간보다 오래되면 '오래됨'. 없으면 일이 있을 때만 바뀌는 파일이라 나이로 판정하지 않는다.
const DAILY_H = LIMITS.loopHours;
/**
 * 새벽 루프 단계가 통째로 건너뛰었는지(12/17 묶음 2). 단계가 skipped: true 또는 이유 글('not-loop-host' 등)을 돌려줄 때만 건너뜀이다.
 * pillar2Hub의 skipped(건너뛴 영상 목록 배열)·blogTopPostGaps의 skipped(건너뛴 개수)는 단계가 돈 것이므로 성공으로 본다.
 */
export function isLoopStepSkipped(r) {
  if (!r || r.ok === false) return false;
  const v = r.result?.skipped;
  return v === true || (typeof v === 'string' && v.trim() !== '');
}

export const DAILY_LOOP_STEPS = Object.freeze([
  {key: 'codePull', label: '다른 PC가 고친 코드 먼저 받기', script: 'scripts/safe-pull.mjs', stages: ['S_REVIEW'], outputs: []},
  {key: 'server', label: '대시보드 서버 켜기', script: 'scripts/youtube-analytics-server.mjs', stages: ['Y1'], outputs: []},
  {key: 'gitHooks', label: '저장 전 자동 검사 연결', script: 'scripts/ensure-git-hooks.mjs', stages: ['S_REVIEW'], outputs: []},
  {key: 'pcSetup', label: 'PC별 AI 개인 설정·훅 점검', script: 'scripts/pc-setup.mjs', stages: ['S_REVIEW'], outputs: []},
  {key: 'agyTerms', label: '제미나이 띄우기 약관 문장 확인', script: 'scripts/agy-terms-watch.mjs', stages: ['S_REVIEW'], outputs: []},
  {key: 'sync', label: '유튜브 성과 동기화 · 7일 판정', script: 'scripts/youtube-analytics-server.mjs', stages: ['Y1', 'Y6'], outputs: [
    {path: 'data/youtube/analytics-latest.json', maxAgeHours: LIMITS.syncHours, cadence: '매일'},
    {path: 'data/youtube/catalog.json', maxAgeHours: LIMITS.syncHours, cadence: '매일'},
    {path: 'data/youtube/views-7d.json', cadence: '공개 7일이 지난 영상이 있을 때'},
    {path: 'data/youtube/success-patterns.json', cadence: '"통함" 판정이 날 때만'},
  ]},
  {key: 'postPublish', label: '공개 뒤 자동 정리 · 재생목록·고정 댓글·커뮤니티 게시·후보 등록', script: 'scripts/post-publish-pipeline.mjs', stages: ['Y5', 'C2', 'C1', 'E1'], outputs: [
    {path: 'data/youtube/after-publish-done.json', cadence: '새 영상이 공개될 때'},
    {path: 'data/youtube/community-posts.json', cadence: '후보·게시가 생길 때'},
    {path: 'data/blog/english-posts.json', cadence: '공개 30일 안 롱폼이 새로 생길 때(복습 글 후보)'},
  ]},
  {key: 'pillar1', label: '기둥 1 키워드 창고 갱신', script: 'scripts/pillar1-keywords.mjs', stages: ['Y1'], outputs: [
    {path: 'data/keywords/pillar1-keywords.json', maxAgeHours: DAILY_H, cadence: '매일'},
  ]},
  {key: 'pillar2Hub', label: '기둥 2 경쟁 채널 수집', script: 'scripts/pillar2-competitor-hub.mjs', stages: ['Y1'], outputs: [
    {path: 'data/youtube/competitor-hub-v2/ledger.json', maxAgeHours: PILLAR2_FRESH_DAYS * 24, cadence: '매일(14일 넘으면 오래됨)'},
    {path: 'data/youtube/competitor-hub-v2/audience-needs.json', cadence: '새 경쟁 영상이 들어올 때'},
    {path: 'data/youtube/competitor-hub-v2/items', cadence: '새 경쟁 영상이 들어올 때'},
  ]},
  {key: 'lifetime', label: '영상 전체 기간 지표', script: 'scripts/video-lifetime.mjs', stages: ['Y1'], outputs: [
    {path: 'data/youtube/video-lifetime.json', cadence: '한 번에 일부씩, 14일마다 새로'},
  ]},
  {key: 'shortsLinkTraffic', label: '쇼츠 링크로 롱폼에 온 조회', script: 'scripts/shorts-link-traffic.mjs', stages: ['Y1', 'Y6'], outputs: [
    {path: 'data/youtube/shorts-link-traffic.json', maxAgeHours: DAILY_H, cadence: '매일'},
  ]},
  {key: 'audienceCountries', label: '나라별 시청 비율', script: 'scripts/audience-countries.mjs', stages: ['Y1'], outputs: [
    {path: 'data/youtube/audience-countries.json', maxAgeHours: (COUNTRIES_REFRESH_DAYS + 1) * 24, cadence: `${COUNTRIES_REFRESH_DAYS}일마다`},
  ]},
  {key: 'studioExport', label: '스튜디오 28일·90일 지표', script: 'scripts/studio-export.mjs', stages: ['Y1'], outputs: [
    {path: 'data/youtube/studio-metrics.json', maxAgeHours: DAILY_H, cadence: '매일'},
  ]},
  {key: 'studioFirst7d', label: '공개 첫 7일 노출·클릭률', script: 'scripts/studio-first7d.mjs', stages: ['Y1'], outputs: [
    {path: 'data/youtube/studio-first7d.json', cadence: '새로 받을 영상이 있을 때'},
  ]},
  {key: 'studioAbTests', label: 'A/B 테스트 목록', script: 'scripts/studio-ab-tests.mjs', stages: ['Y1'], outputs: [
    {path: 'data/youtube/studio-ab-tests.json', cadence: '확인할 영상이 있을 때'},
  ]},
  {key: 'sheetOutcomes', label: '비교 시트에 결과 기록', script: 'scripts/sheet-outcomes.mjs', stages: ['Y6'], outputs: [
    {path: 'data/youtube/transform-sheets', cadence: '첫 7일 수치가 생긴 영상이 있을 때'},
  ]},
  {key: 'baselines', label: '형식별 기준선 계산', script: 'scripts/baseline.mjs', stages: ['Y6'], outputs: [
    {path: 'data/youtube/baselines.json', maxAgeHours: DAILY_H, cadence: '매일'},
  ]},
  {key: 'outcomeFeedback', label: '성과 2축 되먹임', script: 'scripts/outcome-feedback.mjs', stages: ['Y6'], outputs: []},
  {key: 'episodeLedger', label: '성적 장부(넣은 재료·7일 결과·판정)', script: 'scripts/episode-ledger.mjs', stages: ['Y6'], outputs: [
    {path: 'data/youtube/episode-ledger.json', cadence: '공개 영상이나 결과·판정이 바뀔 때'},
  ]},
  {key: 'coldArchive', label: '오래된 대용량 파일 드라이브 보관', script: 'scripts/archive-cold-media.mjs', stages: ['S_REVIEW'], outputs: []},
  {key: 'retention', label: '시청 유지 곡선', script: 'scripts/retention-curves.mjs', stages: ['Y1'], outputs: [
    {path: 'data/youtube/retention', cadence: '한 번에 일부씩, 14일마다 새로'},
  ]},
  {key: 'packagingCases', label: '썸네일·제목 사례 수집 (기본 꺼짐 · 12/17 다이어트)', script: 'scripts/collect-packaging-cases.mjs', stages: ['Y1'], outputs: [
    {path: 'data/youtube/packaging-cases.json', cadence: '새 사례가 있을 때'},
  ]},
  {key: 'englishSearchConsole', label: '영어 블로그 구글 실측', script: 'scripts/blog/search-console.mjs', stages: ['E3'], outputs: [
    {path: 'data/blog/english-search-console.json', maxAgeHours: DAILY_H, cadence: '매일'},
  ]},
  {key: 'blogClarity', label: '블로그 Clarity 글별 읽힘 기록·구간 지도', script: 'scripts/blog/clarity-daily.mjs', stages: ['B4', 'E3'], outputs: [
    {path: 'data/blog/clarity-daily.json', cadence: '매일(루프 담당 PC만 · 열쇠 없으면 안전 건너뜀)'},
    {path: 'data/blog/clarity-summary.json', cadence: '매일'},
    {path: 'data/blog/section-maps.json', cadence: '글마다 7일에 한 번 다시 잼'},
  ]},
  {key: 'blogAdsense', label: '애드센스 매일 받기·클릭 급증 경보', script: 'scripts/blog/ad-watch.mjs', stages: ['B4'], outputs: [
    {path: 'output/blog/private/adsense-reports.json', cadence: '매일(루프 담당 PC만 · 애드센스 로그인 필요)'},
    {path: 'output/blog/private/adsense-watch.json', cadence: '매일(클릭 급증 경보·기록 60개)'},
  ]},
  {key: 'naverTrends', label: '네이버 검색어트렌드 계절 선점(14일 캐시)', script: 'scripts/blog/naver-api-hub.mjs', stages: ['B1'], outputs: [
    {path: 'data/blog/naver-trends-cache.json', cadence: '14일마다(월 2회 · 키 없으면 안전 건너뜀)'},
  ]},
  {key: 'blogTopPostGaps', label: '가전 대기열 상위 글 빈틈 3개 보충(90일 캐시)', script: 'scripts/blog/top-posts-gaps.mjs', stages: ['B1', 'B2'], outputs: [
    {path: 'data/blog/top-posts-gaps.json', cadence: '미수집 대기열만 90일 캐시(키 없으면 안전 건너뜀)'},
  ]},
  {key: 'nextInput', label: '다음 기획 입력 요약 만들기', script: 'scripts/next-episode-input.mjs', stages: ['Y1'], outputs: [
    {path: 'data/youtube/next-episode-input.md', maxAgeHours: DAILY_H, cadence: '매일'},
  ]},
  {key: 'planningAutoPicks', label: '매일 AI 추천 후보 2~3개·권장 시기 뽑기', script: 'scripts/planning-auto-picks.mjs', stages: ['Y2', 'B1', 'E1'], outputs: [
    {path: 'data/planning/auto-picks.json', maxAgeHours: DAILY_H, cadence: '매일'},
  ]},
  {key: 'workflowMap', label: '연결 지도 갱신', script: 'scripts/workflow-map.mjs', stages: ['S_REVIEW'], outputs: [
    {path: 'knowledge/workflow-map/README.md', maxAgeHours: DAILY_H, cadence: '매일'},
  ]},
  {key: 'dashboard', label: '대시보드 데이터 통로 검사', script: 'scripts/daily-loop.mjs', stages: ['S_REVIEW'], outputs: []},
  {key: 'tests', label: '자동 시험(단위·화면)', script: 'scripts/daily-loop.mjs', stages: ['S_REVIEW'], outputs: []},
  {key: 'autoCloseTests', label: '실전 확인 통과 테스트 메모 자동 마감', script: 'scripts/work-memo.mjs', stages: ['S_REVIEW'], outputs: []},
  {key: 'dataSync', label: '데이터 저장·올리기', script: 'scripts/loop-data-sync.mjs', stages: ['S_REVIEW'], outputs: []},
]);
// 루프 실행 기록 자체(루프가 안 돌면 여기서 드러난다)
const LOOP_RECORD = {path: 'data/youtube/daily-loop.json', maxAgeHours: DAILY_H, cadence: '매일 루프가 끝날 때'};

// 흔한 오류 원문 → 쉬운 말
const ERROR_HINTS = [
  [/EBUSY/i, '파일·폴더를 다른 프로그램이 잡고 있어 지우거나 옮기지 못함'],
  [/ENOENT/i, '필요한 파일·폴더를 찾지 못함'],
  [/EACCES|EPERM/i, '권한이 없어 막힘'],
  [/ETIMEDOUT|timed? ?out|시간 초과/i, '응답이 너무 늦어 시간 초과'],
  [/ECONNREFUSED|ECONNRESET|fetch failed|socket hang up/i, '연결이 끊기거나 서버가 응답하지 않음'],
  [/quota|\b429\b|rate.?limit/i, '사용 한도를 넘음'],
  [/\b401\b|\b403\b|invalid_grant|unauthori[sz]ed|login|로그인/i, '로그인·인증이 풀림'],
];
export function explainError(raw) {
  const text = String(raw || '').trim();
  if (!text) return '이유가 기록되지 않음';
  const hangul = (text.match(/[가-힣]/g) || []).length;
  if (hangul >= 6) return text.length > 90 ? `${text.slice(0, 88)}…` : text;
  for (const [re, ko] of ERROR_HINTS) if (re.test(text)) return ko;
  return '알 수 없는 오류(원문 참고)';
}

/** 마지막 매일 루프 실행에서 실패한 단계를 같은 이유끼리 묶어 쉬운 말로 돌려준다. */
export function summarizeLoopFailures(dailyLoop) {
  const steps = dailyLoop?.steps && typeof dailyLoop.steps === 'object' ? dailyLoop.steps : {};
  const groups = new Map();
  for (const [key, st] of Object.entries(steps)) {
    if (!st || st.ok !== false) continue;
    const def = DAILY_LOOP_STEPS.find((d) => d.key === key);
    const why = explainError(st.error);
    if (!groups.has(why)) groups.set(why, {why, keys: [], labels: [], scripts: [], raw: String(st.error || '').slice(0, 200)});
    const g = groups.get(why);
    g.keys.push(key);
    g.labels.push(`${def?.label || key}(${key})`);
    if (def?.script && !g.scripts.includes(def.script)) g.scripts.push(def.script);
  }
  return [...groups.values()];
}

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
      return {name, key: name.replace(/\/$/, ''), producer: cells[1] || '', consumers, grade: cells[3] || '', note: cells[4] || ''};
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

// 아이디어 표 읽기는 work-memo.mjs에 있다(서버가 지도 코드를 불러오지 않고 쓰려고, 2026-12-05).
export {parseIdeaMemo};

const VALID_STAGE_IDS = new Set(WORKFLOW_STAGES.map((s) => s.id));

// ---- 지도 맨 위 판: 슬로건·원칙·고정 안전선 대장(논의 2026-12-05-stage-body-follows-decisions 4-1·4-2, 2026-12-06) ----
// 원문은 각 원본 문서(AGENTS.md 등)가 갖고, 대장은 이름·핵심 1줄·지키는 단계·검사 코드(또는 사람 판단 이유)만 잇는다.
// 붙은 곳({path, has})이 실제로 있는지 매번 확인해서, 원본 문구가 바뀌거나 검사 코드가 사라지면 맨 위 '고칠 것'에 뜬다.
/** 지도에 보이는 '최근 한 일' 기간(시간) */
export const ACTIVITY_HOURS = 48; // allow-literal: 이틀이면 두 PC를 오간 흐름이 보인다

export const CHARTER_REL = 'knowledge/workflow-map/charter.json';
export const CHARTER_KIND_INFO = Object.freeze({
  code: {icon: '✅', label: '검사 코드'},
  human: {icon: '👤', label: '사람 판단'},
  gap: {icon: '❌', label: '검사 빈틈'},
});

/** 대장 확인. 반환 {ok, problems:[글], gaps:[{line, text}], counts:{code, human, gap}, lines:[{...안전선, kind}]} */
export function checkCharter(charter, readText) {
  const problems = [];
  const gaps = [];
  const counts = {code: 0, human: 0, gap: 0};
  if (!charter || !Array.isArray(charter.safetyLines)) {
    return {ok: false, problems: [`대장 파일(${CHARTER_REL})이 없거나 깨짐`], gaps, counts, lines: []};
  }
  const cache = new Map();
  const textOf = (path) => {
    if (!cache.has(path)) cache.set(path, readText(path) || '');
    return cache.get(path);
  };
  const hasText = (w, ctx) => {
    if (!w?.path) { problems.push(`${ctx}: 원본 위치 없음`); return; }
    const t = textOf(w.path);
    if (!t) problems.push(`${ctx}: 파일이 없음 ${w.path}`);
    else if (w.has && !t.includes(w.has)) problems.push(`${ctx}: ${w.path}에 "${String(w.has).slice(0, 40)}" 글이 없음(원본이 바뀌었으면 대장도 고친다)`);
  };
  hasText(charter.channelSlogan?.source, '채널 슬로건');
  (charter.channelPrinciples || []).forEach((pr, i) => hasText(pr.source, `채널 원칙 ${pr.n ?? i + 1}`));
  if (charter.mindmapSlogan?.source) hasText(charter.mindmapSlogan.source, '마인드맵 슬로건');
  (charter.mindmapPrinciples || []).forEach((pr, i) => { if (pr.source) hasText(pr.source, `마인드맵 원칙 ${pr.n ?? i + 1}`); });
  const lines = charter.safetyLines.map((l) => {
    const name = `${l.n || ''} ${l.name || l.id}`.trim();
    hasText(l.source, `안전선 ${name} 원본`);
    const stages = Array.isArray(l.stages) ? l.stages : [];
    if (!stages.length) problems.push(`안전선 ${name}: 지키는 단계가 비어 있음`);
    for (const st of stages) if (!VALID_STAGE_IDS.has(st)) problems.push(`안전선 ${name}: 없는 단계 ${st}`);
    const c = l.check || {};
    // 검사 코드가 일부만 막으면 by와 gap을 같이 적는다(코드로 세고 빈틈도 따로 띄운다).
    const by = Array.isArray(c.by) ? c.by : [];
    let kind = 'code';
    if (c.deterministic === false) {
      kind = 'human';
      if (!String(c.why || '').trim()) problems.push(`안전선 ${name}: 사람 판단이면 이유(why)를 적는다`);
    } else if (!by.length && c.gap) {
      kind = 'gap';
    } else if (!by.length) {
      problems.push(`안전선 ${name}: 검사 코드 위치(by)가 비어 있음`);
    }
    by.forEach((b) => hasText(b, `안전선 ${name} 검사 코드`));
    if (c.gap) {
      gaps.push({line: l, text: `${by.length ? '검사 코드가 일부만 막음' : '지키는 검사 코드 없음'} — ${c.gap}`});
      if (kind === 'code') counts.partial = (counts.partial || 0) + 1;
    }
    counts[kind] += 1;
    return {...l, kind};
  });
  const sloganLinks = (Array.isArray(charter.sloganLinks) ? charter.sloganLinks : []).map((sl, i) => {
    const label = sl.phrase || sl.id || `#${i + 1}`;
    if (!String(sl.line || '').trim()) problems.push(`슬로건 연결 고리 ${label}: 문장(line)이 비어 있음`);
    const stages = Array.isArray(sl.stages) ? sl.stages : [];
    if (!stages.length) problems.push(`슬로건 연결 고리 ${label}: 연결할 단계(stages)가 비어 있음`);
    for (const st of stages) if (!VALID_STAGE_IDS.has(st)) problems.push(`슬로건 연결 고리 ${label}: 없는 단계 ${st}`);
    if (sl.source) hasText(sl.source, `슬로건 연결 고리 ${label} 원본`);
    return sl;
  });
  const checkRuleList = (list, label) => (Array.isArray(list) ? list : []).map((rr, i) => {
    const name = `${rr.n || ''} ${rr.name || rr.id || `#${i + 1}`}`.trim();
    if (rr.source) hasText(rr.source, `${label} ${name} 원본`);
    const stages = Array.isArray(rr.stages) ? rr.stages : [];
    if (!stages.length) problems.push(`${label} ${name}: 지키는 단계가 비어 있음`);
    for (const st of stages) if (!VALID_STAGE_IDS.has(st)) problems.push(`${label} ${name}: 없는 단계 ${st}`);
    const c = rr.check || {};
    const by = Array.isArray(c.by) ? c.by : [];
    if (c.deterministic === false) {
      if (!String(c.why || '').trim()) problems.push(`${label} ${name}: 사람 판단이면 이유(why)를 적는다`);
    } else if (!by.length) {
      problems.push(`${label} ${name}: 검사 코드 위치(by)가 비어 있음`);
    }
    by.forEach((b) => hasText(b, `${label} ${name} 검사 코드`));
    return rr;
  });
  const repairRules = checkRuleList(charter.repairRules, '수리 규칙');
  const workRules = checkRuleList(charter.workRules, '작업·기록 규칙');
  return {ok: problems.length === 0, problems, gaps, counts, lines, sloganLinks, repairRules, workRules};
}

/** 단계별로 그 단계에 붙은 슬로건 연결 고리. */
export function charterSloganLinksByStage(charterCheck) {
  const map = new Map();
  for (const sl of charterCheck?.sloganLinks || []) for (const st of sl.stages || []) {
    if (!map.has(st)) map.set(st, []);
    map.get(st).push(sl);
  }
  return map;
}

/**
 * 낡은 본문 감지(2026-12-06, 논의 2026-12-05-stage-body-follows-decisions 1-1·1-2): 결정은 반영됐는데 단계 본문(도구·규칙·점검 글)이 못 따라간 곳.
 *  ① 빠진 도구(1-1): 반영된 결정이 단계에 붙인 실행 도구(scripts/*.mjs)·운영 문서(knowledge/playbooks/*.md)가 어느 단계 목록에도 없음.
 *     단계마다 따지면 공용 도구(지도·서버)까지 208건이 잡혀 쓸모가 없어서, "어느 단계에도 없는 도구"만 한 줄씩 잡는다(12/06 실측).
 *  ② 없는 명령(1-2): 단계 글에 적힌 'npm run X'가 package.json에 없음(지운 옛 도구 이름 포함).
 *  ③ 옛 문구(1-2): 결정이 appliedItems[*].replacesText(옛 문구 배열)로 "이 말은 바뀌었다"고 적은 문구가 단계 글에 남음.
 * 반환: [{kind: 'missing-tool'|'dead-command'|'old-text', stageIds, text, path?, from?}]
 */
export function findStaleStageBodies({stages = WORKFLOW_STAGES, discussions = [], npmScripts = {}} = {}) {
  const out = [];
  const listKeys = ['scripts', 'refsAndRules', 'rules', 'skills'];
  const listed = new Set(stages.flatMap((st) => listKeys.flatMap((k) => (st[k] || []).map((r) => r.path))));
  const toolRe = /^scripts\/(?!tests\/)[^/]+\.mjs$|^knowledge\/playbooks\/[^/]+\.md$/;
  const orphan = new Map();
  for (const d of discussions || []) {
    for (const [id, it] of Object.entries(d?.appliedItems || {})) {
      if (it?.state && it.state !== 'active') continue;
      const stageIds = (d.suggestedLinks || []).filter((l) => l.itemId === id).map((l) => l.stageId).filter((x) => VALID_STAGE_IDS.has(x));
      if (!stageIds.length) continue;
      for (const path of new Set((it.wiredIn || []).map((w) => w?.path).filter((x) => x && toolRe.test(x)))) {
        if (listed.has(path)) continue;
        const o = orphan.get(path) || {stageIds: new Set(), from: []};
        stageIds.forEach((x) => o.stageIds.add(x));
        o.from.push(`${d.id}#${id}`);
        orphan.set(path, o);
      }
      for (const old of (Array.isArray(it.replacesText) ? it.replacesText : [])) {
        const phrase = String(old || '').trim();
        if (!phrase) continue;
        for (const st of stages) {
          if (stageTexts(st).some((t) => t.includes(phrase))) out.push({kind: 'old-text', stageIds: [st.id], text: `옛 문구 "${phrase}"가 남음(결정 ${d.id}에서 바뀜)`, from: [`${d.id}#${id}`]});
        }
      }
    }
  }
  for (const [path, o] of orphan) out.push({kind: 'missing-tool', stageIds: [...o.stageIds], path, text: `결정이 붙인 도구 ${path}가 어느 단계 목록에도 없음(${[...o.stageIds].join('·')}에 넣는다)`, from: o.from});
  for (const st of stages) {
    for (const t of stageTexts(st)) {
      for (const m of t.matchAll(/npm run ([a-z0-9][a-z0-9:-]*)/gi)) {
        if (!(m[1] in (npmScripts || {}))) out.push({kind: 'dead-command', stageIds: [st.id], text: `없는 명령 "npm run ${m[1]}"이 단계 글에 남음`});
      }
    }
  }
  return out;
}
function stageTexts(st) {
  return [st.title, st.mode?.text, st.when, st.approval, ...(st.checks || []),
    ...['scripts', 'refsAndRules', 'rules', 'skills', 'dataInputs', 'dataOutputs'].flatMap((k) => (st[k] || []).map((r) => r.label))]
    .filter(Boolean).map(String);
}

/** 단계별로 그 단계가 지키는 안전선. */
export function charterLinesByStage(charterCheck) {
  const map = new Map();
  for (const l of charterCheck?.lines || []) for (const st of l.stages || []) {
    if (!map.has(st)) map.set(st, []);
    map.get(st).push(l);
  }
  return map;
}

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
          discussionTitle: `${d.source === 'chat' ? '💬 대화 결정 · ' : ''}${d.title || d.id}`,
          itemId: link.itemId,
          label,
          state: meta.state || 'active',
          note: meta.note || '',
          wiredIn: Array.isArray(meta.wiredIn) ? meta.wiredIn : [],
          wiring: 'unverified',
          wiringText: '',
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
 * 결정이 실제로 붙었는지 확인한다(2026-12-04 사용자: "논의가 끝났는데 루프에 반영이 안 되니 이런 문제가 생긴다").
 * 가동(active) 결정마다 appliedItems[항목].wiredIn = [{path, has}]에 "어느 파일에 무슨 글이 있어야 하는지"를 적고,
 * 지도를 만들 때마다 그 파일에 그 글이 있는지 본다. 없으면 missing, 위치를 안 적었으면 unverified.
 * readText(path)는 저장소 기준 상대 경로를 받아 글을 돌려준다(없으면 빈 문자열).
 */
// 2026-12-04 사용자: 논의가 끝나면 결정적 검사(코드·시험)도 같이 만들어져야 한다.
// 이 날짜 이후 반영된 결정은 항목마다 check를 적는다:
//   {deterministic: true, by: [{path, has}]}  → 기계가 가릴 수 있는 결정. by의 파일(시험·검사 코드)에 has 글이 있어야 반영 완료.
//   {deterministic: false, why: '…'}         → 사람 판단·취향이라 코드로 못 가리는 결정(이유 필수).
// check가 없거나, 결정적인데 검사 코드가 없으면 "빠짐"으로 그 단계에 AI 할 일이 뜨고, 커밋 검사도 막는다.
export const DECISION_CHECK_SINCE = '2026-12-04';
export function checkDecisionTest(meta, readText) {
  const c = meta?.check;
  if (!c || typeof c !== 'object') return {ok: false, text: '결정적 검사 여부 미기록(check: 검사 코드 또는 판단 이유)'};
  if (c.deterministic === false) {
    return String(c.why || '').trim() ? {ok: true, kind: 'judgment', text: `판단 항목: ${c.why}`} : {ok: false, text: '판단 항목인데 이유(why) 없음'};
  }
  const by = Array.isArray(c.by) ? c.by.filter((w) => w?.path) : [];
  if (!by.length) return {ok: false, text: '결정적 검사 코드(check.by) 없음 — 시험이나 검사 코드를 만들고 적는다'};
  const bad = by.filter((w) => {
    const text = readText(w.path);
    return !text || (w.has && !text.includes(w.has));
  });
  if (bad.length) return {ok: false, text: bad.map((w) => `검사 코드 없음: ${w.path}${w.has ? `에 "${w.has}"` : ''}`).join(' / ')};
  // 시험 파일은 npm test 목록에 있어야 실제로 돈다(12/04: 오늘 만든 시험 2개가 목록에 없어 커밋 때 안 돌았다).
  const testScript = (() => { try { return JSON.parse(readText('package.json') || '{}')?.scripts?.test || ''; } catch { return ''; } })();
  const notRun = by.filter((w) => /^scripts\/tests\/.+\.test\.mjs$/.test(w.path) && !testScript.includes(w.path));
  if (notRun.length) return {ok: false, text: `시험이 npm test 목록에 없어 안 돎: ${[...new Set(notRun.map((w) => w.path))].join(', ')} — package.json "test"에 넣는다`};
  return {ok: true, kind: 'code', text: `검사 코드 ✅ ${by.map((w) => w.path).join(', ')}`};
}

// 2026-12-06 대표님(PC 맥락 잇기 6묶음): 고쳐 놓고 끝까지 돌려 보지 않은 것이 "반영 완료"로 묻혀 다른 PC가 몰랐다.
// 이 날짜 이후 반영된 결정은 항목마다 verify를 적는다:
//   {evidence: '끝까지 돌려 본 결과'}  → 실전 확인 끝
//   {memo: 'test-…'}                   → 아직 확인 전. 메모함에 그 시험 메모가 있어야 한다(열려 있으면 "🧪 실전 확인 대기",
//                                         근거와 함께 닫혔으면 확인 끝).
// 없으면 검사 코드 빠짐과 똑같이 그 단계에 빠짐으로 뜨고 커밋도 막힌다.
export const DECISION_VERIFY_SINCE = '2026-12-06';
export const DECISION_VERIFY_KIND_SINCE = '2026-12-09';
const VERIFY_KIND_APPLIED_AT_SINCE = '2026-12-08T19:30:00+09:00';
export const LIVE_VERIFY_REQUIRED_RE = /(?:youtube-analytics-server|post-publish-pipeline|studio-upload|daily-loop|session-briefing|work-memo|open-dashboard|make-desktop-icon|owner-write-push|safe-pull|blog\/(?:tech-run|publish-post|write-tech-post)|\.agents\/hooks|\.claude\/settings)/i;
const TEST_ONLY_EVIDENCE_RE = /(?:단위\s*시험|단위\s*테스트|\.test\.mjs|\bnpm\s+test\b)/i;
const REAL_ACTION_EVIDENCE_RE = /(?:실제|실전|실측|실화면|브라우저|크롬|클릭|서버|커밋|푸시|생성|호출|HTTP|200|npm\s+run|node\s+scripts\/|바탕화면|대화|로그|스모크|바로가기)/i;

export function checkDecisionVerify(meta, readText, {requireKind = false} = {}) {
  const v = meta?.verify;
  if (!v || typeof v !== 'object') return {ok: false, text: '실전 확인 미기록(verify: 끝까지 돌려 본 결과 evidence 또는 열린 시험 메모 memo)'};
  const kind = String(v.kind || '').trim();
  const useStrict = Boolean(requireKind || kind);
  if (useStrict) {
    if (!['real', 'pending', 'unit-is-real'].includes(kind)) {
      return {ok: false, text: "실전 확인 종류(verify.kind)는 'real' | 'pending' | 'unit-is-real' 중 하나여야 함"};
    }
    if (kind === 'real') {
      const ev = String(v.evidence || '').trim();
      if (!ev) return {ok: false, text: '실전 완료(real)는 실제 실행 근거(evidence)가 필요함'};
      if (TEST_ONLY_EVIDENCE_RE.test(ev) && !REAL_ACTION_EVIDENCE_RE.test(ev)) {
        return {ok: false, text: "실전 완료(real)에 단위 시험 통과 문구만 적힘 — 실제 실행·화면 확인 결과를 적거나 kind:'pending'으로 시험 메모를 연결"};
      }
      return {ok: true, kind: 'done', text: '실전 확인 ✅(real)'};
    }
    if (kind === 'unit-is-real') {
      const wiredPaths = (Array.isArray(meta?.wiredIn) ? meta.wiredIn : []).map((w) => String(w?.path || ''));
      const blocked = wiredPaths.find((p) => LIVE_VERIFY_REQUIRED_RE.test(p));
      if (blocked) {
        return {ok: false, text: `서버·훅·루프·외부 연동·실행기(${blocked}) 변경은 unit-is-real 불가 — real 또는 pending(시험 메모) 필수`};
      }
      if (!String(v.why || '').trim()) {
        return {ok: false, text: 'unit-is-real은 단위 시험이 곧 실전인 이유(why) 필수'};
      }
      return {ok: true, kind: 'done', text: '실전 확인 ✅(단위=실전)'};
    }
    // kind === 'pending'
    const memoId = String(v.memo || '').trim();
    if (!memoId) return {ok: false, text: '실전 대기(pending)는 열린 시험 메모 번호(memo)가 필수'};
    const store = (() => { try { return JSON.parse(readText('knowledge/work-memos.json') || '{}'); } catch { return {}; } })();
    const memo = (Array.isArray(store?.items) ? store.items : []).find((m) => m?.id === memoId);
    if (!memo) return {ok: false, text: `실전 확인 시험 메모 ${memoId}가 메모함에 없음`};
    if (memo.status === 'done') {
      return String(memo.evidence || '').trim() ? {ok: true, kind: 'done', text: `실전 확인 ✅(${memoId})`} : {ok: false, text: `시험 메모 ${memoId}가 근거 없이 닫힘`};
    }
    return {ok: true, kind: 'pending', text: `🧪 실전 확인 대기(${memoId})`};
  }
  if (String(v.evidence || '').trim()) return {ok: true, kind: 'done', text: '실전 확인 ✅'};
  const memoId = String(v.memo || '').trim();
  if (!memoId) return {ok: false, text: '실전 확인 미기록(evidence도 memo도 비어 있음)'};
  const store = (() => { try { return JSON.parse(readText('knowledge/work-memos.json') || '{}'); } catch { return {}; } })();
  const memo = (Array.isArray(store?.items) ? store.items : []).find((m) => m?.id === memoId);
  if (!memo) return {ok: false, text: `실전 확인 시험 메모 ${memoId}가 메모함에 없음`};
  if (memo.status === 'done') {
    return String(memo.evidence || '').trim() ? {ok: true, kind: 'done', text: `실전 확인 ✅(${memoId})`} : {ok: false, text: `시험 메모 ${memoId}가 근거 없이 닫힘`};
  }
  return {ok: true, kind: 'pending', text: `🧪 실전 확인 대기(${memoId})`};
}

// 2026-12-06(논의 2026-12-05-stage-body-follows-decisions 2-1·2-2): 결정이 단계 본문(도구·점검 글)까지 바꾸게.
// 원안(결정 기록이 단계 본문을 직접 합성)은 단계 정의가 코드와 결정 두 곳에 생겨 "한 곳에서만 정의"와 부딪혀,
// 결정에는 "이 단계 본문에 이 글이 있어야 한다"만 적고 지도가 실제 본문(WORKFLOW_STAGES)에 있는지 확인한다.
//   stageBody: [{stage: 'Y5', has: '고정 댓글'}]  → 그 단계의 이름·점검·도구 이름·도구 경로 어딘가에 has 글이 있어야 한다
//   stageBodyNone: '이유'                        → 단계 본문이 안 바뀌는 결정(예: 데이터만 고침)
// 이 날짜 이후 반영된 결정은 둘 중 하나를 꼭 적는다(없으면 빠짐 + 커밋 막힘). stageBody는 날짜와 상관없이 적혀 있으면 확인한다.
export const DECISION_STAGEBODY_SINCE = '2026-12-07';
export function checkDecisionStageBody(meta, {required = false, stages = WORKFLOW_STAGES} = {}) {
  const wants = Array.isArray(meta?.stageBody) ? meta.stageBody.filter((w) => w && (w.stage || w.has)) : [];
  if (!wants.length) {
    if (String(meta?.stageBodyNone || '').trim()) return {ok: true, kind: 'none', text: `단계 본문 그대로: ${meta.stageBodyNone}`};
    return required ? {ok: false, text: '단계 본문 변경 미기록(stageBody: [{stage, has}] 또는 stageBodyNone: 이유)'} : {ok: true, kind: 'skip', text: ''};
  }
  const byId = new Map(stages.map((st) => [st.id, st]));
  const bad = [];
  for (const w of wants) {
    const st = byId.get(w.stage);
    if (!st) { bad.push(`없는 단계 ${w.stage || '(비어 있음)'}`); continue; }
    if (!String(w.has || '').trim()) { bad.push(`${w.stage}: 들어 있어야 할 글(has)이 비어 있음`); continue; }
    const body = [...stageTexts(st), ...['scripts', 'refsAndRules', 'rules', 'skills'].flatMap((k) => (st[k] || []).map((r) => r.path))].join(' ');
    if (!body.includes(w.has)) bad.push(`${w.stage} 본문에 "${w.has}" 없음`);
  }
  return bad.length ? {ok: false, text: `단계 본문이 결정을 못 따라감: ${bad.join(' / ')}`} : {ok: true, kind: 'body', text: `단계 본문 ✅ ${wants.map((w) => w.stage).join('·')}`};
}

export function checkDecisionWiring(discussions = [], readText = () => '') {
  const missing = [];
  const unverified = [];
  const status = new Map(); // `${discussionId}::${itemId}` → {wiring, text}
  let verified = 0;
  const checks = {code: 0, judgment: 0, missing: [], verify: {done: 0, pending: 0}, stageBody: {body: 0, none: 0}};
  for (const d of Array.isArray(discussions) ? discussions : []) {
    if (!d || d.status !== 'applied') continue;
    const labels = new Map((Array.isArray(d.linkItems) ? d.linkItems : []).map((it) => [it.id, it.label]));
    const stagesOf = (itemId) => [...new Set((Array.isArray(d.suggestedLinks) ? d.suggestedLinks : [])
      .filter((l) => l?.itemId === itemId && VALID_STAGE_IDS.has(l.stageId)).map((l) => l.stageId))];
    for (const [itemId, meta] of Object.entries(d.appliedItems || {})) {
      if (!meta || (meta.state || 'active') !== 'active') continue;
      const key = `${d.id}::${itemId}`;
      const label = labels.get(itemId) || itemId;
      const wiredIn = Array.isArray(meta.wiredIn) ? meta.wiredIn.filter((w) => w?.path) : [];
      if (!wiredIn.length) {
        unverified.push({discussionId: d.id, itemId, label, stages: stagesOf(itemId)});
        status.set(key, {wiring: 'unverified', text: '반영 위치 미기록'});
        continue;
      }
      const bad = wiredIn.filter((w) => {
        const text = readText(w.path);
        return !text || (w.has && !text.includes(w.has));
      });
      if (bad.length) {
        for (const w of bad) missing.push({discussionId: d.id, itemId, label, path: w.path, has: w.has || '', stages: stagesOf(itemId)});
        status.set(key, {wiring: 'missing', text: bad.map((w) => `❌ ${w.path}${w.has ? `에 "${w.has}" 없음` : ' 없음'}`).join(' / ')});
      } else {
        verified += 1;
        status.set(key, {wiring: 'ok', text: `✅ ${wiredIn.map((w) => w.path).join(', ')}`});
      }
      // 결정적 검사 확인(DECISION_CHECK_SINCE 이후 결정만)
      if (String(d.date || '') >= DECISION_CHECK_SINCE) {
        const t = checkDecisionTest(meta, readText);
        const cur = status.get(key);
        if (t.ok) {
          checks[t.kind] += 1;
          status.set(key, {...cur, text: `${cur.text} · ${t.text}`});
        } else {
          checks.missing.push({discussionId: d.id, itemId, label, text: t.text, stages: stagesOf(itemId)});
          if (cur.wiring === 'ok') verified -= 1;
          missing.push({discussionId: d.id, itemId, label, path: 'knowledge/workflow-map/discussions.json', has: `check(${t.text})`, stages: stagesOf(itemId)});
          status.set(key, {wiring: 'missing', text: `${cur.text} · ❌ ${t.text}`});
        }
      }
      // 단계 본문(2-1·2-2): 적혀 있으면 늘 확인, DECISION_STAGEBODY_SINCE 이후 결정은 꼭 적는다
      {
        const b = checkDecisionStageBody(meta, {required: String(d.date || '') >= DECISION_STAGEBODY_SINCE});
        const cur = status.get(key);
        if (b.ok) {
          if (b.kind !== 'skip') {
            checks.stageBody[b.kind] += 1;
            status.set(key, {...cur, text: `${cur.text} · ${b.text}`});
          }
        } else {
          checks.missing.push({discussionId: d.id, itemId, label, text: b.text, stages: stagesOf(itemId)});
          if (cur.wiring === 'ok') verified -= 1;
          missing.push({discussionId: d.id, itemId, label, path: 'scripts/workflow-map.mjs', has: `stageBody(${b.text})`, stages: stagesOf(itemId)});
          status.set(key, {...cur, wiring: 'missing', text: `${cur.text} · ❌ ${b.text}`});
        }
      }
      // 실전 확인(DECISION_VERIFY_SINCE 이후 결정만): 끝까지 돌려 본 근거 또는 열린 시험 메모
      if (String(d.date || '') >= DECISION_VERIFY_SINCE) {
        const requireKind = String(d.date || '') >= DECISION_VERIFY_KIND_SINCE || String(d.appliedAt || '') >= VERIFY_KIND_APPLIED_AT_SINCE;
        const v = checkDecisionVerify(meta, readText, {requireKind});
        const cur = status.get(key);
        if (v.ok) {
          checks.verify[v.kind] += 1;
          status.set(key, {...cur, text: `${cur.text} · ${v.text}`});
        } else {
          checks.missing.push({discussionId: d.id, itemId, label, text: v.text, stages: stagesOf(itemId)});
          if (cur.wiring === 'ok') verified -= 1;
          missing.push({discussionId: d.id, itemId, label, path: 'knowledge/workflow-map/discussions.json', has: `verify(${v.text})`, stages: stagesOf(itemId)});
          status.set(key, {wiring: 'missing', text: `${cur.text} · ❌ ${v.text}`});
        }
      }
    }
  }
  return {verified, missing, unverified, status, checks};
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

// 매일 수집(Y1) 갈래별 점검(loop-health checkY1Branches)의 문제 id → 고칠 곳(2026-12-05).
const Y1_BRANCH_FIX = Object.freeze({
  'y1-dawn-competitor': 'data/youtube/daily-loop.json · scripts/pillar2-competitor-hub.mjs',
  'y1-keywords-stale': 'scripts/pillar1-keywords.mjs',
  'y1-naver-auto': 'scripts/pillar1-keywords.mjs(--naver-auto) · scripts/session-briefing-hook.mjs',
  'y1-studio-import': 'scripts/import-studio-research.mjs',
  'y1-pending-old': 'data/youtube/competitor-hub-v2/pending.json',
});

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
    decisionWiring = {verified: 0, missing: [], unverified: [], status: new Map()},
    researchStats = {},
    dailyLoop = null,
    ideaMemos = [],
    workMemos = {version: 1, items: []},
    siteCodes = [],
  } = snapshot;

  const nowDate = now instanceof Date ? now : new Date(now);
  const stageStates = new Map();
  for (const stage of WORKFLOW_STAGES) {
    stageStates.set(stage.id, {status: 'ok', reasons: [], items: []});
  }

  // 상태 순위: 고장 > 대표님 확인 대기 > 점검 필요 > 정상. 이유마다 누가 할 일인지(who)·고칠 곳(fix)·원문(raw)을 같이 남긴다.
  const mark = (stageId, status, reason, extra = {}) => {
    const cur = stageStates.get(stageId);
    if (!cur) return;
    if (reason && !cur.reasons.includes(reason)) {
      cur.reasons.push(reason);
      cur.items.push({
        status,
        text: reason,
        who: extra.who || STATUS_INFO[status]?.who || 'AI',
        fix: extra.fix || '',
        raw: extra.raw || '',
        cause: extra.cause || '',
      });
    }
    if ((STATUS_RANK[status] ?? 0) > (STATUS_RANK[cur.status] ?? 0)) cur.status = status;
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
        mark(stage.id, 'broken', `필요 파일 없음: ${item.path}`, {fix: item.path, cause: `missing:${item.path}`});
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
    if (id === 'loop-step') {
      const groups = summarizeLoopFailures(dailyLoop);
      if (!groups.length) mark('Y1', 'broken', text, {fix: 'data/youtube/daily-loop.json'});
      for (const g of groups) {
        // 실패한 일이 속한 작업 단계에 고장을 단다(단계표의 stages). 원문이 쉬운 한글 설명과 같으면 다시 적지 않는다.
        const owners = [...new Set(g.keys.flatMap((k) => DAILY_LOOP_STEPS.find((d) => d.key === k)?.stages || ['Y1']))];
        for (const sid of owners) {
          mark(sid, 'broken', `매일 루프 ${g.labels.join(' · ')} 실패 — ${g.why}`, {fix: g.scripts.join(', '), raw: g.raw && g.raw !== g.why ? g.raw : '', cause: `step:${g.keys.join(',')}`});
        }
      }
    }
    else if (Y1_BRANCH_FIX[id]) {
      // 매일 수집 갈래별 점검(2026-12-05): 갈래마다 따로 판정한 결과를 그 갈래의 고칠 곳과 함께 Y1에 단다.
      mark('Y1', 'stale', text, {fix: Y1_BRANCH_FIX[id], cause: id});
    } else if (['loop-ran', 'sync-stale', 'audience-stale', 'competitors-stale', 'research-stale', 'research-thin', 'next-input-stale'].includes(id)) {
      mark('Y1', 'stale', text);
    } else if (['brief-sources', 'brief-input'].includes(id)) {
      mark('Y2', 'stale', text);
    } else if (['views7d-gap', 'pattern-gap'].includes(id)) {
      mark('Y6', 'stale', text);
    } else {
      mark('Y1', 'stale', text);
    }
  }

  // 대표님 손작업을 기다리는 일(조사탭 가져오기 등)은 고장이 아니라 확인 대기로 단다.
  for (const w of loopHealth.waiting || []) {
    mark('Y1', 'waiting', String(w.text || w.id), {who: w.who || '대표님', fix: Y1_BRANCH_FIX[w.id] || '', cause: String(w.id || '')});
  }

  // 국내 트렌드는 2026-12-03부터 매일 수집이 아니라 기획 진입 시 수동 1회 조사라, 오래됐다고 Y1(매일 자동 수집)을 경고하지 않는다.
  if (missingTrendRefCount > 0) {
    mark('Y3_REVIEW', 'stale', `트렌드 검토(trendRef) 누락 시트 ${missingTrendRefCount}편`);
  }

  // 4) 블로그 상태
  // 멈춤은 고장이 아니라 대표님 확인을 기다리는 상태다(2026-12-04 검수: 고장과 섞여 보이던 문제).
  if (blogStatus.paused) {
    mark('B3', 'waiting', `블로그 무인 발행 멈춤 — ${blogStatus.pauseReason || '멈춘 이유 확인'}`, {who: '대표님', fix: 'data/blog/tech-paused.json', cause: 'blog-paused'});
    mark('B4_REVIEW', 'waiting', '멈춤 상태라 대표님이 다시 켜기 전까지 재개 금지', {who: '대표님', fix: 'data/blog/tech-paused.json', cause: 'blog-paused'});
  }
  if (blogStatus.hasWarning) {
    mark('B4_REVIEW', 'broken', '주간 3대 경고 화면(서치 콘솔·애드센스·쿠팡)에서 경고 감지', {who: '대표님·AI', fix: 'data/blog/signal-checks.json'});
  } else if (blogStatus.signalCheckStale) {
    mark('B4_REVIEW', 'stale', `주간 경고 점검이 ${SIGNAL_CHECK_DAYS}일 넘게 안 됨(또는 기록 없음)`, {fix: 'data/blog/signal-checks.json'});
  }
  if (blogStatus.queueLow) {
    mark('B1', 'stale', `블로그 대기열 부족 (${blogStatus.queueCount ?? 0}개 / 최소 ${QUEUE_LOW}개)`, {fix: 'data/blog/tech-queue.json'});
  }
  if ((blogStatus.unmeasuredQueueCount || 0) > 0) {
    mark('B1', 'stale', `검색량 미확인 주제 ${blogStatus.unmeasuredQueueCount}개`, {fix: 'data/blog/tech-queue.json'});
  }

  // 5) 커뮤니티 상태
  if (communityState.missingFile) {
    mark('C1', 'broken', '커뮤니티 보관함(community-posts.json) 없음', {fix: 'data/youtube/community-posts.json'});
  } else {
    if ((communityState.unwrittenCount || 0) > 0) {
      mark('C1', 'stale', `커뮤니티 퀴즈 후보 ${communityState.unwrittenCount}건 — AI가 퀴즈를 써서 유튜브에 예약할 차례(대표님 승인 없음)`, {who: 'AI', fix: 'data/youtube/community-posts.json', cause: 'community-unwritten'});
    }
    if ((communityState.unapprovedCount || 0) > 0) {
      mark('C1_REVIEW', 'stale', `커뮤니티 글 ${communityState.unapprovedCount}건이 자동 검사 표시(approved) 없이 남음 — AI가 검사해 예약`, {who: 'AI', fix: 'data/youtube/community-posts.json'});
    }
    if (communityState.staleNoActivity) {
      mark('C2', 'stale', `최근 ${COMMUNITY_STALE_DAYS}일 내 커뮤니티 게시·예약 없음`, {fix: 'data/youtube/community-posts.json'});
    }
    if ((communityState.delayedPublishedCount || 0) > 0) {
      mark('C2', 'stale', `이미 공개된 영상 게시물 ${communityState.delayedPublishedCount}건이 미래 예약으로 밀려 있음 — 예약 없이 바로 게시`, {who: 'AI', fix: 'data/youtube/community-posts.json'});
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
  // 6-2) 결정은 됐는데 실제 파일에 안 붙은 것 → 그 결정이 걸린 단계에 표시(고칠 파일·빠진 글까지)
  for (const bucket of appliedPropagation.byStageId.values()) {
    for (const n of bucket.notes) {
      const s = decisionWiring.status?.get?.(`${n.discussionId}::${n.itemId}`);
      if (s) { n.wiring = s.wiring; n.wiringText = s.text; }
    }
  }
  for (const m of decisionWiring.missing || []) {
    for (const stageId of (m.stages.length ? m.stages : ['S_REVIEW'])) {
      mark(stageId, 'stale', `결정 «${m.label}»이 실제에 없음 — ${m.path}${m.has ? `에 "${m.has}" 없음` : ' 없음'} (논의 ${m.discussionId})`, {who: 'AI', fix: m.path, cause: `decision:${m.discussionId}:${m.itemId}`});
    }
  }

  // 7) 참고자료 분류
  const connectedRefs = referenceBundles.filter((r) => r.status === 'connected');
  const pendingRefs = referenceBundles.filter((r) => r.status === 'pending-memo');
  const disconnectedRefs = referenceBundles.filter((r) => r.status === 'disconnected');

  const issues = [];
  for (const stage of WORKFLOW_STAGES) {
    const st = stageStates.get(stage.id);
    if (st.status !== 'ok') {
      issues.push({stageId: stage.id, code: stage.code, title: stage.title, status: st.status, reasons: st.reasons, items: st.items});
    }
  }

  const counts = {
    stagesTotal: WORKFLOW_STAGES.length,
    stagesOk: [...stageStates.values()].filter((s) => s.status === 'ok').length,
    stagesStale: [...stageStates.values()].filter((s) => s.status === 'stale').length,
    stagesBroken: [...stageStates.values()].filter((s) => s.status === 'broken').length,
    stagesWaiting: [...stageStates.values()].filter((s) => s.status === 'waiting').length,
    refsTotal: referenceBundles.length,
    refsConnected: connectedRefs.length,
    refsPending: pendingRefs.length,
    refsDisconnected: disconnectedRefs.length,
    dormantScripts: dormantScripts.length,
    blogUnusedData: blogUnusedData.length,
  };

  return {
    generatedAt: toKstStamp(nowDate),
    nowIso: nowDate.toISOString(),
    dailyLoop,
    dataMapRows,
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
    decisionWiring,
    researchStats,
    ideaMemos: Array.isArray(ideaMemos) ? ideaMemos : [],
    workMemos: workMemos && Array.isArray(workMemos.items) ? workMemos : {version: 1, items: []},
    siteCodes: Array.isArray(siteCodes) ? siteCodes : [],
    // 지도 내용 지문: 단계 상태·할 일이 바뀔 때만 달라진다(갱신 시각은 넣지 않음). 열어 둔 화면이 "새 지도 있음"을 알아차리는 데 쓴다(2026-12-04).
    contentSignature: createHash('sha1')
      .update(JSON.stringify({
        counts,
        stages: [...stageStates.entries()],
        issues,
        ideaMemos: (Array.isArray(ideaMemos) ? ideaMemos : []).map((m) => [m.date, m.pending, m.status, m.idea, m.trigger]),
        workMemos: (workMemos?.items || []).map((m) => [m.id, m.status, m.title, m.detail || '', (m.stageIds || []).join(','), (m.comments || []).map((c) => c.editedAt || c.at), m.route || '', m.movedTo || '']),
        ideaComments: Object.entries(workMemos?.ideaComments || {}).map(([k, v]) => [k, commentsOf(v).map((c) => c.editedAt || c.at)]),
        todoComments: Object.entries(workMemos?.todoComments || {}).map(([k, v]) => [k, commentsOf(v).map((c) => c.editedAt || c.at)]),
      }))
      .digest('hex')
      .slice(0, 12),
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
  // 승인 없이 풀린 멈춤은 멈춤으로 본다(안전선 L02, blog-store.mjs unapprovedResume)
  const pause = effectivePause(readJsonSafe(join(blogDir, 'tech-paused.json'), {paused: false}), readJsonSafe(join(blogDir, 'tech-pause-log.json'), []));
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
  const isOpen = (p) => p && !['posted', 'archived', 'migrated', 'scheduled'].includes(p.status);
  const unwrittenCount = commPosts.filter((p) => isOpen(p) && p.status === 'candidate').length;
  const unapprovedCount = commPosts.filter((p) => isOpen(p) && p.status !== 'candidate' && p.approved !== true).length;
  const recentPostedOrScheduled = commPosts.some((p) => {
    const ts = Date.parse(p?.postedAt || p?.scheduledAt || p?.publishedAt || '');
    return Number.isFinite(ts) && (nowDate.getTime() - ts) <= COMMUNITY_STALE_DAYS * DAY_MS;
  });
  const delayedPublished = findDelayedPublishedVideoPosts(commPosts, readJsonSafe(join(dataYtDir, 'catalog.json'), {videos: []}), nowDate);
  const communityState = {
    missingFile: !existsSync(commPath),
    unapprovedCount,
    unwrittenCount,
    delayedPublishedCount: delayedPublished.length,
    staleNoActivity: commPosts.length > 0 && !recentPostedOrScheduled && unapprovedCount === 0 && unwrittenCount === 0,
  };

  const governance = await auditGovernance(projectDir, {now: nowDate});
  const referenceBundles = scanReferenceBundles(projectDir);
  const {dormantFiles} = scanCodebaseHygiene(projectDir, nowDate);
  const discussionsRaw = readJsonSafe(join(projectDir, 'knowledge', 'workflow-map', 'discussions.json'), []);
  const discussions = Array.isArray(discussionsRaw) ? discussionsRaw : [];
  const decisionWiring = checkDecisionWiring(discussions, (p) => readTextSafe(join(projectDir, p)));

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

  // 데이터 흐름 지도용 원자료: 파일 상태 · 실제 코드·문서의 쓰는 곳 증거 · 지난밤 매일 루프 결과
  const dataPaths = new Set();
  for (const stage of WORKFLOW_STAGES) for (const item of [...stage.dataInputs, ...stage.dataOutputs]) dataPaths.add(item.path);
  for (const d of DAILY_LOOP_STEPS) for (const o of d.outputs) dataPaths.add(o.path);
  dataPaths.add(LOOP_RECORD.path);
  const fileInfo = readFileFacts(projectDir, [...dataPaths]);
  const usage = scanUsageEvidence(projectDir, [...dataPaths]);
  // 이 PC 기록과 담당 PC가 올린 공유본 중 더 최근 실행(2026-12-05: 루프를 안 돌리는 PC가 옛 기록으로 "안 돎"이라 잘못 알리던 것 수리).
  const latestLoop = readLatestLoopReport(projectDir);
  const dailyLoop = latestLoop.report;
  const ideaMemos = parseIdeaMemo(readTextSafe(join(projectDir, 'knowledge', 'idea-memo.md')), {now: nowDate});
  const workMemos = loadWorkMemos(projectDir);
  const siteCodes = siteCodesFromBlogs(readJsonSafe(join(projectDir, 'data', 'blog', 'blogs.json'), null));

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
    decisionWiring,
    researchStats,
    dailyLoop,
    ideaMemos,
    workMemos,
    siteCodes,
  });
  evaluated.fileInfo = fileInfo;
  evaluated.usage = usage;
  evaluated.dailyLoop = dailyLoop;
  evaluated.dailyLoopSource = latestLoop.source;
  evaluated.dailyLoopHost = latestLoop.host;
  evaluated.dataMapRows = dataMapRows;
  evaluated.nowIso = nowDate.toISOString();
  evaluated.ownerWritesPending = readOwnerWritesPending(projectDir); // 안 올린 대표님 글(2026-12-06, PC마다 따로)
  evaluated.charter = readJsonSafe(join(projectDir, ...CHARTER_REL.split('/')), null); // 지도 맨 위 판 대장(2026-12-06)
  evaluated.charterCheck = checkCharter(evaluated.charter, (p) => readTextSafe(join(projectDir, p)));
  evaluated.staleBodies = findStaleStageBodies({discussions, npmScripts: (readJsonSafe(join(projectDir, 'package.json'), {}) || {}).scripts || {}}); // 낡은 본문(12/06 1-1·1-2)
  // 최근 한 일(PC별, 2026-12-06 PC 맥락 잇기 ④): 커밋 끝 'PC: 이름'·조사탭 쌓기 기록·knowledge/activity/<PC>.jsonl
  evaluated.activities = collectActivities(projectDir, {sinceIso: new Date(nowDate.getTime() - ACTIVITY_HOURS * 3600 * 1000).toISOString(), stages: WORKFLOW_STAGES}); // allow-literal: 시간 → 밀리초
  evaluated.pcSetupItems = loadPcSetup(projectDir); // PC마다 할 일(⑤)
  // 20분 경쟁 분석이 실제로 분석하나(2026-12-06): 두 PC 한 일 기록 + 이 PC 상태
  evaluated.dripHealth = dripHealth({activities: evaluated.activities, state: readDripState(), now: nowDate});
  evaluated.pcSetupStatuses = readSetupStatuses(projectDir);

  // 안건 D(D-3~D-8): 수리 근거 기록·자동 판정·최근 수정 5건·시각 2개 분리·근거 없음 감지
  const stageHistory = readStageHistory(projectDir);
  const repairsDoc = loadRepairRecords(projectDir);
  const gitCommitExists = (hash) => {
    try {
      execFileSync('git', ['cat-file', '-e', `${hash}^{commit}`], {cwd: projectDir, stdio: 'ignore', windowsHide: true});
      return true;
    } catch {
      return false;
    }
  };
  const gitCommitDateIso = (hash) => {
    try {
      return execFileSync('git', ['show', '-s', '--format=%cI', hash], {cwd: projectDir, encoding: 'utf8', windowsHide: true}).trim();
    } catch {
      return '';
    }
  };
  evaluated.repairProblems = validateRepairRecords(repairsDoc, {validStageIds: VALID_STAGE_IDS, commitExists: gitCommitExists});
  evaluated.evaluatedRepairs = evaluateRepairRecords(repairsDoc, {
    dailyLoop,
    getCommitDateIso: gitCommitDateIso,
    readText: (p) => readTextSafe(join(projectDir, p)),
  });
  evaluated.repairsByStage = repairsByStage(evaluated.evaluatedRepairs);
  evaluated.stageGitHistory = collectStageGitHistory(projectDir, WORKFLOW_STAGES, {limit: 5});
  const ts = computeMapTimestamps({
    evaluatedRepairs: evaluated.evaluatedRepairs,
    stageHistory,
    formatStamp: (iso) => toKstStamp(new Date(iso)),
  });
  evaluated.lastRepairAt = ts.lastRepairAt;
  evaluated.lastStatusChangeAt = ts.lastStatusChangeAt;
  evaluated.unrecordedRecoveries = findUnrecordedRecoveries({stageHistory, evaluatedRepairs: evaluated.evaluatedRepairs});
  evaluated.stageHistory = stageHistory;

  // 3-2 성적 장부 + 디자인 서랍 요약 다리(2026-12-09): 실측 파일에서 숫자만 정직하게 읽는다(없으면 null).
  const ledgerDoc = readJsonSafe(join(projectDir, 'data', 'youtube', 'episode-ledger.json'), null);
  const drawerDoc = readJsonSafe(join(projectDir, 'data', 'youtube', 'design-drawer.json'), null);
  const ledgerCmp = ledgerDoc?.ingredientComparison || null;
  const drawerItems = Array.isArray(drawerDoc?.items) ? drawerDoc.items : null;
  evaluated.creativeBridge = {
    ledgerComparable: typeof ledgerCmp?.newWorkflowComparable === 'number' ? ledgerCmp.newWorkflowComparable : null,
    ledgerLegacy: typeof ledgerCmp?.legacyExcluded === 'number' ? ledgerCmp.legacyExcluded : null,
    drawerActive: drawerItems ? drawerItems.filter((it) => it?.status !== 'archived').length : null,
  };
  return evaluated;
}

function mermaidClassDefs() {
  return [
    '  classDef stepOk fill:#eef6ff,stroke:#2b6cb0,color:#1a202c,stroke-width:1.5px',
    '  classDef gateOk fill:#fefcbf,stroke:#b7791f,color:#1a202c,stroke-width:2px',
    '  classDef reviewOk fill:#f0fff4,stroke:#2f855a,color:#1a202c,stroke-width:1.5px',
    '  classDef stale fill:#fffaf0,stroke:#dd6b20,color:#7b341e,stroke-width:2.5px',
    '  classDef broken fill:#fff5f5,stroke:#c53030,color:#742a2a,stroke-width:3px',
    '  classDef waiting fill:#f5f3ff,stroke:#7c3aed,color:#4c1d95,stroke-width:2.5px',
    '  classDef otherLoop fill:#f1f5f9,stroke:#94a3b8,color:#64748b,stroke-dasharray:4 3',
  ].join('\n');
}

/**
 * 순서도용: 루프의 순서·되돌림 화살표와 다른 루프 단계와 오가는 연결(바깥 단계는 회색 참고 상자 REF_단계).
 * 모든 순서도가 WORKFLOW_LOOPS·CROSS_LOOP_LINKS 하나에서 그리므로 그림마다 루프가 달라지지 않는다.
 */
function loopFlowLines(loopIds, existingPairs = new Set()) {
  const loops = WORKFLOW_LOOPS.filter((lp) => loopIds.includes(lp.id));
  const ids = new Set(loops.flatMap((lp) => lp.chain));
  const lines = [];
  const refs = [];
  for (const lp of loops) {
    lp.chain.forEach((id, i) => {
      if (i === 0) return;
      lines.push(`  ${lp.chain[i - 1]} --> ${id}`);
      existingPairs.add(`${lp.chain[i - 1]}->${id}`);
    });
    for (const [a, b, l] of lp.back) {
      lines.push(`  ${a} -. "${safeLabel(l)}" .-> ${b}`);
      existingPairs.add(`${a}->${b}`);
    }
  }
  const ref = (id) => {
    if (ids.has(id)) return id;
    const rid = `REF_${id}`;
    if (!refs.includes(rid)) {
      const s = WORKFLOW_STAGES.find((x) => x.id === id);
      refs.push(rid);
      lines.push(`  ${rid}["${safeLabel(`${s?.code || id} ${s?.title || ''}`)}<br/>${safeLabel(`(${loopOfStage(id)?.label || '다른 루프'})`)}"]`);
    }
    return rid;
  };
  for (const [a, b, l] of CROSS_LOOP_LINKS) {
    if (!ids.has(a) && !ids.has(b)) continue;
    lines.push(`  ${ref(a)} -. "${safeLabel(l)}" .-> ${ref(b)}`);
    existingPairs.add(`${a}->${b}`);
  }
  return {lines, refs};
}

function nodeClass(stage, state) {
  const st = state.stageStates.get(stage.id)?.status || 'ok';
  if (st === 'broken') return 'broken';
  if (st === 'waiting') return 'waiting';
  if (st === 'stale') return 'stale';
  if (stage.kind === 'gate') return 'gateOk';
  if (stage.kind === 'review') return 'reviewOk';
  return 'stepOk';
}

function statusTag(status) {
  const info = STATUS_INFO[status] || STATUS_INFO.ok;
  return `${info.icon} ${info.label}`;
}

function stageNodeLine(stage, state, detail = '') {
  const st = state.stageStates.get(stage.id)?.status || 'ok';
  const badge = st === 'ok' ? '' : `${STATUS_INFO[st]?.icon || ''} `;
  const extra = detail ? `<br/>${safeLabel(detail)}` : '';
  const memoText = memoBadgeText(openMemosByStage(state.workMemos)[stage.id]);
  const memoLine = memoText ? `<br/>${memoText}` : '';
  const text = `${badge}${stage.code} ${stage.title}<br/>${stageModeText(stage)}${extra}${memoLine}`;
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
  const header = `<!-- 자동 생성 문서: npm run workflow-map (손으로 수정하지 않음) -->\n# 00. 채널 전체 운영 큰 그림 (순서도)\n\n> 갱신: ${state.generatedAt} · 작업 단계 ${state.counts.stagesTotal}개: 정상 ${state.counts.stagesOk} · 점검 필요 ${state.counts.stagesStale} · 대표님 확인 대기 ${state.counts.stagesWaiting ?? 0} · 고장 ${state.counts.stagesBroken}\n\n`;
  const lines = ['```mermaid', 'flowchart TB'];

  // 루프마다 묶음 하나(이름은 WORKFLOW_LOOPS의 루프 이름). 순서·되돌림·루프 사이 연결도 같은 정의에서 그린다.
  const SUBGRAPH_IDS = {youtube: 'YT', blog: 'BL', english_blog: 'EBL', community: 'CM', system: 'SYS'};
  for (const lp of WORKFLOW_LOOPS) {
    lines.push(`  subgraph ${SUBGRAPH_IDS[lp.id] || lp.id}["🔁 ${safeLabel(lp.label)}"]`);
    lines.push('    direction TB');
    for (const id of lp.chain) lines.push(stageNodeLine(WORKFLOW_STAGES.find((x) => x.id === id), state));
    lines.push('  end');
  }
  const existingPairs = new Set();
  lines.push(...loopFlowLines(WORKFLOW_LOOPS.map((lp) => lp.id), existingPairs).lines);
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
  const existingPairs = new Set(['Y1->Y3']);
  const flow = loopFlowLines(['youtube'], existingPairs);
  lines.push(...flow.lines);
  lines.push('  Y1 -. "사례집·경쟁 허브 분석본" .-> Y3');
  lines.push(...renderFlowEdges(state, 'youtube', existingPairs));
  lines.push(mermaidClassDefs());
  for (const s of ytStages) lines.push(`  class ${s.id} ${nodeClass(s, state)}`);
  for (const rid of flow.refs) lines.push(`  class ${rid} otherLoop`);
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
    `  subgraph BLOG["🔁 ${loopOfStage('B1')?.label} (tech.d40m.com)"]`,
  ];
  for (const s of stages.filter((x) => x.domain === 'blog')) {
    const scriptText = s.scripts.length ? `도구 ${s.scripts.length}개` : '';
    lines.push(stageNodeLine(s, state, scriptText));
  }
  lines.push('  end');

  lines.push(`  subgraph EBLOG["🔁 ${loopOfStage('E1')?.label} (english.d40m.com)"]`);
  for (const s of stages.filter((x) => x.domain === 'english_blog')) {
    const scriptText = s.scripts.length ? `도구 ${s.scripts.length}개` : '';
    lines.push(stageNodeLine(s, state, scriptText));
  }
  lines.push('  end');

  lines.push(`  subgraph COMM["🔁 ${loopOfStage('C1')?.label} (주 2~3회 독립 운영)"]`);
  for (const s of stages.filter((x) => x.domain === 'community')) lines.push(stageNodeLine(s, state));
  lines.push('  end');

  const existingPairs = new Set();
  const flow = loopFlowLines(['blog', 'english_blog', 'community'], existingPairs);
  lines.push(...flow.lines);
  lines.push('  YT_DATA["유튜브 영상 목록 · 시청자 고민(경쟁 허브)"] -. "지난 영상 복습 글 소재" .-> E1');
  lines.push('  YT_DATA -. "퀴즈·설문 소재" .-> C1');
  lines.push(...renderFlowEdges(state, 'blog', existingPairs).filter((l) => !l.includes('Y2 ') && !l.includes(' Y2')));
  lines.push(mermaidClassDefs());
  lines.push('  class YT_DATA stepOk');
  for (const s of stages) lines.push(`  class ${s.id} ${nodeClass(s, state)}`);
  for (const rid of flow.refs) lines.push(`  class ${rid} otherLoop`);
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
    `    YT_CASE["이웃 분야 썸네일·제목 사례집 (${caseLabel})"]`,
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
    ...synergyNodeClasses(state),
    '  class YT_GAP stale',
    '```',
  ];
  return `${lines.join('\n')}\n`;
}

// 순서도 상자 ↔ 실제 파일(상자 색을 파일 상태로 정한다)
const SYNERGY_NODE_FILES = Object.freeze({
  YT_KW: 'data/keywords/pillar1-keywords.json',
  YT_COMP: 'data/youtube/competitor-hub-v2/ledger.json',
  YT_CASE: 'data/youtube/packaging-cases.json',
  YT_IN: 'data/youtube/next-episode-input.md',
  BT_GSC: 'data/blog/search-console.json',
  BT_Q: 'data/blog/tech-queue.json',
  BT_POST: 'data/blog/tech-posts.json',
  BE_SRC: 'data/blog/english-search-console.json',
  BE_POST: 'data/blog/english-posts.json',
  CM_IN: 'data/youtube/competitor-hub-v2/audience-needs.json',
  CM_FB: 'data/youtube/community-posts.json',
});
function fileStatusLookup(state) {
  const model = buildDataFlowModel(state);
  return new Map(model.files.map((f) => [f.path, f]));
}
function synergyNodeClasses(state) {
  const byPath = fileStatusLookup(state);
  const groups = new Map();
  for (const node of ['YT_KW', 'YT_COMP', 'YT_CASE', 'YT_IN', 'BT_GSC', 'BT_Q', 'BT_POST', 'BT_BM', 'BE_SRC', 'BE_POST', 'CM_IN', 'CM_FB']) {
    const f = byPath.get(SYNERGY_NODE_FILES[node]);
    const cls = !f || f.status === 'ok' || f.status === 'none' ? 'stepOk' : f.status;
    if (!groups.has(cls)) groups.set(cls, []);
    groups.get(cls).push(node);
  }
  return [...groups].map(([cls, nodes]) => `  class ${nodes.join(',')} ${cls}`);
}
/** 마인드맵 줄의 초록불(🟢)을 그 줄에 적힌 파일의 실제 상태로 바꾸고, 긴 경로는 짧은 이름으로 보인다. 계획 표시(🟡·🟠)는 그대로 둔다. */
function applyLiveFileStatus(state, lines) {
  const byPath = fileStatusLookup(state);
  const rank = {ok: 0, none: 0, stale: 1, waiting: 2, broken: 3};
  const tick = String.fromCharCode(96);
  const pathRe = new RegExp(`\(${tick}([^${tick}]+)${tick}\)`, 'g');
  return lines.map((line) => {
    const paths = [...line.matchAll(pathRe)].map((m) => m[1]);
    if (!paths.length) return line;
    let out = line;
    let worst = null;
    for (const p of paths) {
      const f = byPath.get(p);
      if (!f) continue;
      out = out.replace(`${tick}${p}${tick}`, `${tick}${f.short}${tick}`);
      if (!worst || rank[f.status] > rank[worst.status]) worst = f;
    }
    if (worst && out.startsWith('- 🟢')) out = `- ${FILE_STATUS_INFO[worst.status].icon}${out.slice('- 🟢'.length)}`;
    return out;
  });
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
    `- 🟢 이웃 분야 썸네일·제목 사례집 ${caseLabel} (\`data/youtube/packaging-cases.json\`)`,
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
  return `${applyLiveFileStatus(state, lines).join('\n')}\n`;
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

  const shortOf = buildShortNames(collectKnownPaths());
  const sp = (p) => shortOf[p] || String(p).split('/').pop();
  const codeOfId = (id) => WORKFLOW_STAGES.find((x) => x.id === id)?.code || id;
  const runSteps = state.dailyLoop?.steps && typeof state.dailyLoop.steps === 'object' ? state.dailyLoop.steps : {};
  const stepIcon = (k) => (runSteps[k] ? (runSteps[k].ok === false ? '🔴' : isLoopStepSkipped(runSteps[k]) ? '⏭️' : '🟢') : '⚪');
  // 가지 제목 = 루프 이름(순서도·데이터 흐름·AI 진입점과 같은 이름). 단계는 루프 순서대로.
  for (const lp of WORKFLOW_LOOPS) {
    // 마크맵은 '## 제목' 바로 밑 글머리표를 하위 제목과 같이 두면 그리지 않는다 → 루프 정보도 제목 줄(###)로 둔다
    lines.push(`## 🔁 ${lp.label} (${lp.chain.map(codeOfId).join(' → ')})`);
    if (lp.start) lines.push(`### 🧭 시작: ${lp.start}`);
    if (lp.back.length) lines.push(`### ↩️ 되돌림: ${lp.back.map(([a, b, l]) => `${codeOfId(a)}→${codeOfId(b)} ${l}`).join(' / ')}`);
    const ids = new Set(lp.chain);
    const crossOut = CROSS_LOOP_LINKS.filter(([a, b]) => ids.has(a) && !ids.has(b));
    const crossIn = CROSS_LOOP_LINKS.filter(([a, b]) => !ids.has(a) && ids.has(b));
    if (crossOut.length || crossIn.length) {
      lines.push(`### 🔗 다른 루프와 연결 (${crossOut.length + crossIn.length})`);
      for (const [a, b, l] of crossOut) lines.push(`- 나감: ${codeOfId(a)}→${codeOfId(b)} ${l} (${loopOfStage(b)?.label || ''})`);
      for (const [a, b, l] of crossIn) lines.push(`- 들어옴: ${codeOfId(a)}→${codeOfId(b)} ${l} (${loopOfStage(a)?.label || ''})`);
    }
    for (const s of lp.chain.map((id) => WORKFLOW_STAGES.find((x) => x.id === id)).filter(Boolean)) {
      const st = state.stageStates.get(s.id) || {status: 'ok', reasons: []};
      const applied = state.appliedPropagation?.byStageId?.get(s.id);
      const mergedChecks = [...(s.checks || [])];
      for (const ec of applied?.extraChecks || []) {
        if (!mergedChecks.includes(ec)) mergedChecks.push(ec);
      }
      lines.push(`### ${statusTag(st.status)} · ${s.code} ${s.title} · ${stageModeText(s)}`);
      lines.push(`- 누가 움직이나: ${s.mode?.text || stageModeText(s)}`);
      lines.push(`- 언제 켜짐: ${s.when}`);
      lines.push(`- 승인·자동: ${s.approval}`);
      const nb = stageNeighbors(s.id);
      const nbText = [
        nb.prev.length ? `앞 ${nb.prev.map((n) => codeOfId(n.id)).join(', ')}` : '',
        nb.next.length ? `다음 ${nb.next.map((n) => codeOfId(n.id)).join(', ')}` : '',
      ].filter(Boolean).join(' · ');
      if (nbText) lines.push(`- 루프 위치: ${nbText}`);
      const ownSteps = DAILY_LOOP_STEPS.filter((d) => (d.stages || []).includes(s.id));
      if (ownSteps.length) {
        lines.push(`- 매일 새벽 루프가 하는 일 (${ownSteps.length})`);
        for (const d of ownSteps) lines.push(`  - ${stepIcon(d.key)} ${d.label} (${d.key})`);
      }
      if (mergedChecks.length) {
        lines.push(`- 검수 세부 항목 (${mergedChecks.length})`);
        for (const c of mergedChecks) lines.push(`  - ${String(c).slice(0, 175)}`);
      }
      if (applied?.notes?.length) {
        lines.push(`- 반영된 논의 결정 (${applied.notes.length})`);
        for (const n of applied.notes) {
          const prefix = `${formatStateBadge(n.state)}${n.wiring === 'missing' ? ' ❌반영 빠짐' : n.wiring === 'ok' ? ' ✅' : ''}`;
          const detail = n.note ? ` — ${n.note}` : '';
          const row = `  - [${prefix}] ${n.label}${detail}`;
          lines.push(row.length > 180 ? `${row.slice(0, 177)}...` : row);
        }
      }
      if (s.skills.length) {
        lines.push(`- 붙는 스킬 (${s.skills.length})`);
        for (const k of s.skills) lines.push(`  - ${k.label} (\`${sp(k.path)}\`)`);
      } else {
        lines.push('- 붙는 스킬: 없음 (코드/규칙 직접 실행)');
      }
      if (s.scripts.length) {
        lines.push(`- 돌아가는 도구 (${s.scripts.length})`);
        for (const sc of s.scripts) lines.push(`  - ${sc.label} (\`${sp(sc.path)}\`)`);
      } else {
        lines.push('- 돌아가는 도구: 없음');
      }
      if (s.dataInputs.length || s.dataOutputs.length) {
        lines.push(`- 끌어오는 데이터 (입력 ${s.dataInputs.length} · 출력 ${s.dataOutputs.length})`);
        for (const d of s.dataInputs) lines.push(`  - 입력: ${d.label} (\`${sp(d.path)}\`)`);
        for (const d of s.dataOutputs) lines.push(`  - 출력: ${d.label} (\`${sp(d.path)}\`)`);
      } else {
        lines.push('- 끌어오는 데이터: 없음');
      }
      if (s.refsAndRules.length) {
        lines.push(`- 참고자료·규칙 (${s.refsAndRules.length})`);
        for (const r of s.refsAndRules) lines.push(`  - ${r.label} (\`${sp(r.path)}\`)`);
      } else {
        lines.push('- 참고자료·규칙: 없음');
      }
      if (st.reasons.length) {
        lines.push(`- 현재 상태 (${st.reasons.length}건)`);
        for (const it of st.items?.length ? st.items : st.reasons.map((text) => ({status: st.status, text, who: ''}))) {
          const row = `  - ${STATUS_INFO[it.status]?.icon || ''} [${it.who || 'AI'} 할 일] ${it.text}`;
          lines.push(row.length > 195 ? `${row.slice(0, 192)}...` : row);
        }
      } else {
        lines.push('- 현재 상태: 정상 연결·가동 중');
      }
      lines.push('');
    }
  }

  lines.push('## ⏰ 매일 자동 루프 (새벽 1시 · daily-loop.mjs)');
  lines.push('- 시작: 작업 예약 IHM-Daily-Growth-Loop · 화살표 뒤는 그 일이 속한 작업 단계');
  DAILY_LOOP_STEPS.forEach((d, i) => lines.push(`- ${stepIcon(d.key)} ${i + 1}. ${d.label} (${d.key}) → ${(d.stages || []).map(codeOfId).join('·')}`));
  lines.push('');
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

/** AI 진입점 맨 위 '지키는 것' 절(2026-12-06). 대장이 없으면 빈 배열. 안전선은 한 줄씩(토큰 절약). */
export function renderCharterSummary(charter, check) {
  if (!charter) return [];
  const c = check?.counts || {code: 0, human: 0, gap: 0};
  const out = [`## 지키는 것 (슬로건·원칙·고정 안전선 · 원본 대장 \`${CHARTER_REL}\`)`, ''];
  if (charter.channelSlogan?.text) out.push(`- 채널 슬로건: ${charter.channelSlogan.text}`);
  if (charter.channelPrinciples?.length) out.push(`- 채널 원칙: ${charter.channelPrinciples.map((p) => `${p.n}. ${p.text}`).join(' · ')}`);
  if (charter.mindmapSlogan?.text) out.push(`- 마인드맵 슬로건${charter.mindmapSlogan.status === 'agreed' ? '' : '(초안, 대표님 확인 전)'}: ${charter.mindmapSlogan.text}`);
  if (charter.mindmapPrinciples?.length) out.push(`- 마인드맵 원칙: ${charter.mindmapPrinciples.map((p) => `${p.n}. ${p.text}`).join(' · ')}`);
  out.push(`- 고정 안전선 ${check?.lines?.length || 0}개: ${CHARTER_KIND_INFO.code.icon} 검사 코드 ${c.code} · ${CHARTER_KIND_INFO.human.icon} 사람 판단 ${c.human} · ${CHARTER_KIND_INFO.gap.icon} 검사 빈틈 ${c.gap}${c.partial ? ` · ⚠️ 일부만 막음 ${c.partial}` : ''}${check?.problems?.length ? ` · ⚠️ 대장 어긋남 ${check.problems.length}(아래 '고칠 것')` : ''}`);
  for (const l of check?.lines || []) {
    const how = (l.kind === 'code' ? (l.check.by || []).map((b) => `\`${b.path}\``).join(', ') : l.kind === 'human' ? `사람 판단: ${l.check.why}` : `빈틈: ${l.check.gap}`)
      + (l.kind === 'code' && l.check.gap ? ` · ⚠️ 일부 빈틈: ${l.check.gap}` : '') + (l.check.human ? ` · 👤 ${l.check.human}` : '');
    out.push(`  - ${l.n} ${l.group} · ${l.name} — ${l.line} [${(l.stages || []).join(', ')}] ${CHARTER_KIND_INFO[l.kind].icon} ${how}`);
  }
  if (charter.freeZone?.length) out.push(`- 자유 영역(고정 금지): ${charter.freeZone.join(' · ')}`);
  if (charter.sloganLinks?.length) {
    out.push('- 슬로건 연결 고리:');
    for (const sl of charter.sloganLinks) out.push(`  - ${sl.line} [${(sl.stages || []).join(', ')}]`);
  }
  if (check?.repairRules?.length) {
    out.push(`- 수리 기록 규칙 ${check.repairRules.length}개:`);
    for (const rr of check.repairRules) {
      const how = rr.check?.deterministic === false
        ? `👤 사람 판단: ${rr.check.why}`
        : `✅ ${(rr.check?.by || []).map((b) => `\`${b.path}\``).join(', ')}`;
      out.push(`  - ${rr.n || ''} ${rr.name} — ${rr.line} [${(rr.stages || []).join(', ')}] ${how}`);
    }
  }
  if (check?.workRules?.length) {
    out.push(`- 작업·기록 규칙 ${check.workRules.length}개:`);
    for (const wr of check.workRules) {
      const how = wr.check?.deterministic === false
        ? `👤 사람 판단: ${wr.check.why}`
        : `✅ ${(wr.check?.by || []).map((b) => `\`${b.path}\``).join(', ')}${wr.check?.human ? ` · 👤 ${wr.check.human}` : ''}`;
      out.push(`  - ${wr.n || ''} ${wr.name} — ${wr.line} [${(wr.stages || []).join(', ')}] ${how}`);
    }
  }
  out.push('');
  return out;
}

/**
 * AI 진입점(knowledge/workflow-map/ai-summary.md). Claude·제미나이가 워크플로우·데이터 문제를 볼 때 여기서 시작한다.
 * 위에서부터: 읽는 법 → 지금 고칠 곳(누가 할 일인지·고칠 파일·오류 원문) → 루프 지도(### 루프 · 이름) → 최근 결정 →
 * 단계별 상세(`### Y1`로 찾기) → 매일 루프 단계 결과 → 데이터 대장(파일 이름으로 찾기).
 */
export function renderAiSummary(state) {
  const model = buildDataFlowModel(state);
  const charterByStage = charterLinesByStage(state.charterCheck);
  const sloganByStage = charterSloganLinksByStage(state.charterCheck);
  const actByStage = activitiesByStage(state.activities);
  const fix = buildFixList(state, model);
  const stageById = new Map(model.stages.map((s) => [s.id, s]));
  const fileByPath = new Map(model.files.map((f) => [f.path, f]));
  const tick = String.fromCharCode(96);
  const code = (p) => `${tick}${p}${tick}`;
  const c = state.counts;
  const lines = [
    '<!-- 자동 생성: npm run workflow-map (매일 새벽 1시 루프·저장할 때 다시 만듦). 손으로 고치지 않는다. -->',
    `# 워크플로우 지도 — AI 진입점 (문제 수정 ${state.lastRepairAt || state.generatedAt} · 상태 확인 ${state.lastStatusChangeAt || state.generatedAt})`,
    '',
    '> 읽는 법(토큰 절약): 전체를 읽지 않는다. ① 아래 "지금 고칠 곳"만 읽는다 → ② 그 단계는 `### Y1`처럼 주소로 찾아 그 절만 읽는다 → ③ 루프 전체를 따라갈 때는 `### 루프 · 유튜브 영상 루프`처럼 루프 이름으로 찾는다 → ④ 데이터 문제는 "데이터 대장"에서 파일 이름으로 찾는다.',
    '> 수리 순서: 빨간불이면 그 단계 지난 수리 근거부터 읽고 → 같은 원인인지 확인한 뒤 고친다 → 버그를 고치면 수리 근거(repairs.json) + 메모함 버그 등록·완료(work-memos.json) + 관련 진행 중 논의 코멘트(discussions.json) 3종을 함께 남기고 npm run workflow-map으로 갱신한다 → 같은 원인이 두 번째면 자동 검사로 올릴지 대표님께 제안한다.',
    '> 여기 적힌 경로로 바로 가서 고치고, 다른 문서를 뒤지지 않는다. 고친 뒤 `npm run workflow-map`으로 이 파일을 다시 만들어 확인한다. 정책·규칙은 각 단계의 "정책·규칙"과 "반영된 결정"에 있다.',
    `> 작업 단계 ${c.stagesTotal}개: 정상 ${c.stagesOk} · 점검 필요 ${c.stagesStale} · 대표님 확인 대기 ${c.stagesWaiting ?? 0} · 고장 ${c.stagesBroken} / 데이터 파일 ${model.counts.files}개 / 매일 루프 ${model.counts.loopSteps}단계(마지막 실행 ${model.loop.ageText || '기록 없음'}, 실패 ${model.counts.loopFailed})`,
    `> 결정 반영 확인: 확인됨 ${state.decisionWiring?.verified ?? 0} · ❌ 빠짐 ${state.decisionWiring?.missing?.length ?? 0} · 반영 위치 미기록 ${state.decisionWiring?.unverified?.length ?? 0} (결정마다 discussions.json appliedItems.wiredIn = [{path, has}]에 붙은 곳을 적으면 지도가 매번 확인한다)`,
    `> 결정적 검사: 검사 코드 확인 ${state.decisionWiring?.checks?.code ?? 0} · 판단 항목 ${state.decisionWiring?.checks?.judgment ?? 0} · ❌ 검사 없음 ${state.decisionWiring?.checks?.missing?.length ?? 0} (${DECISION_CHECK_SINCE} 이후 결정은 항목마다 check = {deterministic: true, by: [{path, has}]} 또는 {deterministic: false, why}. 결정적이면 시험·검사 코드까지 만들어야 반영 완료)`,
    '',
    ...renderCharterSummary(state.charter, state.charterCheck),
    ...renderActivitySummary(state.activities, {hours: ACTIVITY_HOURS, codeOf: (id) => stageById.get(id)?.code || id}),
    ...renderSetupSummary(state.pcSetupStatuses, state.pcSetupItems),
    '## 지금 고칠 곳',
    '',
  ];
  // 줄마다 코멘트 열쇠(2026-12-05 대표님): 대화에서 정한 것을 AI가 그 줄에 먼저 코멘트로 단다
  // (npm run memo -- comment <열쇠> --title="줄 제목" --text="..."). 대표님이 먼저 달지 않아도 된다.
  const section = (title, items, bucket) => {
    lines.push(`### ${title} (${items.length})`);
    if (!items.length) lines.push('- 없음');
    for (const it of items) {
      const who = it.who ? ` [${it.who}]` : '';
      const files = it.files?.length ? ` · 영향 받는 데이터: ${it.files.join(', ')}` : '';
      const where = it.fix ? ` → 고칠 곳 ${it.fix.split(', ').map(code).join(', ')}` : '';
      const raw = it.raw ? ` · 오류 원문: ${code(it.raw.replace(/`/g, "'"))}` : '';
      const also = it.also?.length ? ` (+${it.also.join(', ')})` : '';
      const key = todoKeyOf(bucket, it);
      const n = commentsOf(state.workMemos?.todoComments?.[key]).length;
      const stId = (bucket === 'broken' || bucket === 'stale') && String(it.target || '').startsWith('S_') ? String(it.target).slice(2) : '';
      const lastRep = bucket === 'broken' && stId ? (state.repairsByStage?.get?.(stId)?.own?.[0] || null) : null;
      const repHint = lastRep ? ` · 지난 수리(${lastRep.statusLabel}): ${lastRep.symptom} → ${lastRep.cause} (같은 원인인지 먼저 확인)` : '';
      const trace = stId ? traceShortestFixPath(stId) : null;
      const traceHint = trace ? ` · 🧭 최단 경로: ${trace.summary}` : '';
      lines.push(`- ${it.where}${also}${who}: ${it.text}${files}${where}${raw}${repHint}${traceHint} · 💬 ${n ? `코멘트 ${n}개 · ` : ''}열쇠 ${code(key)}`);
    }
    lines.push('');
  };
  section('🔴 고장 — AI가 고친다', fix.broken, 'broken');
  section('⏸️ 대표님 확인 대기 — 대표님께 알린다', fix.waiting, 'waiting');
  section('🟠 점검·갱신 필요 — AI가 확인한다', fix.stale, 'stale');
  section('🧹 정리 후보 — AI가 초안을 만들고 대표님이 확인', fix.cleanup, 'cleanup');

  // 놓치기 쉬운 일 메모장(2026-12-05): 열린 버그·기능·테스트. 단계 주소는 아래 단계 제목과 같은 이름(코드)으로 쓴다.
  const openWork = openWorkMemos(state.workMemos);
  const workCounts = summarizeWorkMemos(state.workMemos);
  lines.push(`## 열린 메모 (버그·기능·테스트) (${openWork.length})`, '');
  if (openWork.length) {
    const shownKinds = Object.keys(WORK_MEMO_KINDS).filter((k) => !WORK_MEMO_KINDS[k].optional || workCounts[k] > 0);
    lines.push(`> ${shownKinds.map((k) => `${WORK_MEMO_KINDS[k].icon} ${WORK_MEMO_KINDS[k].label} ${workCounts[k]}`).join(' · ')} — 끝낼 때는 근거를 적는다(${code('npm run memo -- done <id> --evidence="..."')})`);
    for (const kind of Object.keys(WORK_MEMO_KINDS)) {
      for (const it of openWork.filter((m) => m.kind === kind)) {
        const stageCodes = (it.stageIds || []).map((id) => model.stages.find((x) => x.id === id)?.code || id);
        lines.push(`- ${WORK_MEMO_KINDS[kind].icon} ${WORK_MEMO_KINDS[kind].label}${stageCodes.length ? ` · 단계 ${stageCodes.join(', ')}` : ''}${it.route ? ` · ${WORK_MEMO_ROUTES[it.route]?.icon || ''} ${WORK_MEMO_ROUTES[it.route]?.label || it.route}${it.movedTo ? `(논의로 옮김: ${it.movedTo})` : ''}` : ''} · ${it.title} (${code(it.id)})${commentsOf(it).length ? ` · 💬${commentsOf(it).length}` : ''}${needsAnswer(it) ? NEEDS_ANSWER_MARK : ''}`);
      }
    }
  } else {
    lines.push('- 없음');
  }
  lines.push('');
  // 논의 과정 코멘트 중 AI가 아직 답하지 않은 것(2026-12-05): 클로드·제미나이가 대화를 다시 찾지 않고 여기서 바로 본다.
  const discWaiting = unansweredDiscussionComments(state.discussions);
  lines.push(`## 논의 과정 · AI가 답할 대표님 코멘트 (${discWaiting.length})`, '');
  lines.push(`> 답은 ${code('npm run memo -- discuss <논의 id> --key=<줄 열쇠> --text="..." --brief')}로 같은 줄에 단다(토론 결론은 --brief 없이 네 칸). 대화에서 정한 것도 그 논의에 ${code(`--key=${DISCUSSION_WHOLE_KEY}`)}로 남긴다.`);
  if (!discWaiting.length) lines.push('- 없음');
  for (const x of discWaiting) lines.push(`- ${x.title} (${code(x.id)}) · 줄 ${code(x.key)}: ${String(x.targetText || '').slice(0, 80)}`); // allow-literal: 한 줄 길이
  lines.push('');
  // 대표님이 새로 쓴 아이디어 중 AI가 아직 답 안 한 것(2026-12-06 bug-20261206-8)
  const ownerIdeas = unansweredOwnerIdeas(state.ideaMemos, state.workMemos);
  lines.push(`## 대표님 새 아이디어 · AI가 아직 답 안 한 것 (${ownerIdeas.length})`, '');
  lines.push(`> 대화에서 다루고 ${code('npm run memo -- comment <열쇠> --title="줄 제목" --text="..."')}로 그 줄에 답한다. 원본 ${code('knowledge/idea-memo.md')}.`);
  if (!ownerIdeas.length) lines.push('- 없음');
  for (const [key, v] of ownerIdeas) lines.push(`- ${v.date} · ${String(v.idea).replace(/s+/g, ' ').slice(0, 200)} · 열쇠 ${code(key)}`); // allow-literal: 한 줄 길이
  lines.push('');

  // 단계 주소는 아래 제목(### Y3-검수)과 같은 이름으로 쓴다 — 찾기(grep)가 바로 맞게
  const codeOf = (id) => stageById.get(id)?.code || id;
  const loopLabelOf = (id) => model.loops.find((l) => l.id === id)?.label || '';
  const stepMark = (st) => (st.ok === false ? '🔴' : st.skipped ? '⏭️' : st.ok ? '🟢' : '⚪');
  const stepByKey = new Map(model.loopSteps.map((st) => [st.key, st]));
  const stageMark = (id) => {
    const st = stageById.get(id);
    const icon = MODE_KINDS[st?.modeKind]?.icon || '';
    const bad = st && st.status !== 'ok' ? ` ${STATUS_INFO[st.status].icon}` : '';
    return `${codeOf(id)}${icon}${bad}`;
  };
  lines.push('## 루프 지도 (루프 이름으로 찾기: `### 루프 ·` / ⚙️ 자동 · 🤖 AI 작업 · 🙋 대표님 승인·선택)', '');
  for (const lp of model.loops) {
    lines.push(`### 루프 · ${lp.label}`);
    if (lp.start) lines.push(`- 시작: ${lp.start}`);
    lines.push(`- 순서: ${lp.chain.map(stageMark).join(' → ')}`);
    if (lp.back.length) lines.push(`- 되돌림: ${lp.back.map(([a, b, l]) => `${codeOf(a)}→${codeOf(b)}(${l})`).join(', ')}`);
    if (lp.crossOut.length) lines.push(`- 다른 루프로 나감: ${lp.crossOut.map(([a, b, l, to]) => `${codeOf(a)}→${codeOf(b)}(${l}) [${loopLabelOf(to)}]`).join(', ')}`);
    if (lp.crossIn.length) lines.push(`- 다른 루프에서 들어옴: ${lp.crossIn.map(([a, b, l, from]) => `${codeOf(a)}→${codeOf(b)}(${l}) [${loopLabelOf(from)}]`).join(', ')}`);
    if (lp.steps.length) lines.push(`- 매일 새벽 루프가 하는 이 루프 일(${lp.steps.length}단계, 실패 ${lp.stepsFailed}): ${lp.steps.map((k) => `${k}${stepMark(stepByKey.get(k))}`).join(' ')} → 아래 "매일 자동 루프" 표`);
    lines.push(`- 지금 문제: ${lp.problemStages.length ? `${lp.problemStages.map((id) => `${STATUS_INFO[stageById.get(id).status].icon} ${codeOf(id)}`).join(', ')} → 위 "지금 고칠 곳"` : '없음'}`);
    lines.push('');
  }
  lines.push('### 루프 · 매일 자동 루프 (새벽 1시)');
  lines.push(`- 시작: 매일 새벽 1시 작업 예약 IHM-Daily-Growth-Loop(${code('scripts/register-daily-loop.ps1')}) → ${code('scripts/daily-loop.mjs')} · 마지막 실행 ${model.loop.ageText || '기록 없음'}`);
  lines.push(`- 단계별 결과·하는 일의 단계·결과를 쓰는 단계: 아래 "## 매일 자동 루프" 표 (${model.counts.loopSteps}단계, 실패 ${model.counts.loopFailed})`);
  lines.push('');

  lines.push(`## 최근 ${RECENT_DAYS}일 결정 (논의 과정 원본: ${code('knowledge/workflow-map/discussions.json')})`, '');
  if (!fix.recent.length) lines.push('- 없음');
  for (const r of fix.recent) {
    const d = (state.discussions || []).find((x) => `disc:${x.id}` === r.target);
    const summary = String(d?.summary || '').replace(/\s+/g, ' ').slice(0, 170);
    const stagesLinked = model.stages.filter((s) => s.related.some((x) => x.id === d?.id)).map((s) => s.code);
    lines.push(`- ${r.where} · ${r.text} (${r.who})${stagesLinked.length ? ` · 단계 ${stagesLinked.join(', ')}` : ''}${summary ? ` — ${summary}` : ''}`);
  }
  lines.push('');

  lines.push('## 단계별 상세 (주소로 찾기: `### Y1`)', '');
  for (const s of model.stages) {
    const st = STATUS_INFO[s.status];
    lines.push(`### ${s.code} ${s.title} — ${s.domainLabel} · ${s.mode} · ${st.icon} ${st.label}`);
    lines.push(`- 누가·언제: ${s.modeText} / ${s.when}`);
    lines.push(`- 승인·자동: ${s.approval}`);
    for (const it of s.items) lines.push(`- 지금 문제 ${STATUS_INFO[it.status].icon} [${it.who}]: ${it.text}${it.fix ? ` → ${it.fix.split(', ').map(code).join(', ')}` : ''}`);
    const stageOpenWork = openWork.filter((m) => (m.stageIds || []).includes(s.id));
    if (stageOpenWork.length) lines.push(`- 열린 메모: ${stageOpenWork.map((m) => `${WORK_MEMO_KINDS[m.kind]?.icon || '📝'} ${WORK_MEMO_ROUTES[m.route]?.icon || ''}${WORK_MEMO_ROUTES[m.route] ? ' ' : ''}${m.title}(${code(m.id)})${needsAnswer(m) ? ' 💬답 필요' : ''}`).join(' / ')}`);
    const ins = model.files.filter((f) => f.consumers.includes(s.id));
    const outs = model.files.filter((f) => f.producers.includes(s.id));
    if (ins.length) lines.push(`- 받는 데이터: ${ins.map((f) => `${f.label}(${code(f.path)})${f.status === 'ok' ? '' : ` ${FILE_STATUS_INFO[f.status].icon}`}`).join(', ')}`);
    if (outs.length) lines.push(`- 내보내는 데이터: ${outs.map((f) => `${f.label}(${code(f.path)})${f.status === 'ok' ? '' : ` ${FILE_STATUS_INFO[f.status].icon}`}`).join(', ')}`);
    if (s.scripts.length) lines.push(`- 도구: ${s.scripts.map((x) => `${x.label}(${code(x.path)})`).join(', ')}`);
    if (s.skills.length) lines.push(`- 스킬: ${s.skills.map((x) => `${x.label}(${code(x.path)})`).join(', ')}`);
    if (s.rules.length) lines.push(`- 정책·규칙: ${s.rules.map((x) => `${x.label}(${code(x.path)})`).join(', ')}`);
    const guards = charterByStage.get(s.id) || [];
    if (guards.length) lines.push(`- 지키는 안전선: ${guards.map((l) => `${l.n} ${l.name} ${CHARTER_KIND_INFO[l.kind].icon}`).join(' · ')} (맨 위 "지키는 것" 참고)`);
    const slinks = sloganByStage.get(s.id) || [];
    if (slinks.length) lines.push(`- 슬로건 연결 고리: ${slinks.map((x) => x.line).join(' / ')}`);
    const acts = actByStage.get(s.id) || [];
    if (acts.length) lines.push(`- 최근 한 일(${ACTIVITY_HOURS}시간 ${acts.length}건): ${acts.slice(0, 2).map((a) => `${kstShort(a.at)} ${a.pc || 'PC 기록 없음'} ${a.kind}: ${activityText(a)}`).join(' / ')}`); // allow-literal: 단계마다 2줄
    if (s.unrecordedRecovery) lines.push(`- ⚠️ 근거 없음: ${s.unrecordedRecovery.text}`);
    const latestRep = (s.repairs?.own || [])[0];
    if (latestRep) lines.push(`- 지난 수리(${latestRep.statusLabel}): ${latestRep.symptom} → ${latestRep.cause} (같은 원인인지 먼저 확인)`);
    else if ((s.repairs?.linked || []).length) lines.push(`- 지난 수리(연결): ${s.repairs.linked[0].stage} 단계 수리와 연결 (${s.repairs.linked[0].symptom})`);
    if (s.checks.length) lines.push(`- 점검 항목: ${s.checks.join(' / ')}`);
    // 반영된 결정은 논의별로 묶어 제목을 한 번만 쓴다(토큰 절약)
    const noteGroups = new Map();
    for (const n of s.notes) {
      const key = n.discussionId || n.discussionTitle || '';
      if (!noteGroups.has(key)) noteGroups.set(key, {title: n.discussionTitle, items: []});
      noteGroups.get(key).items.push(n);
    }
    for (const [key, g] of noteGroups) {
      const r = s.related.find((x) => x.id === key);
      lines.push(`- 반영된 결정 — 논의 «${g.title || key}»${r ? ` (${r.date}, id ${key})` : ''}:`);
      for (const n of g.items) lines.push(`  - [${formatStateBadge(n.state)}] ${n.label}${n.note ? ` — ${n.note}` : ''}${n.wiringText ? ` · 반영 위치: ${n.wiringText}` : ''}`);
    }
    const otherRelated = s.related.filter((r) => !noteGroups.has(r.id));
    if (otherRelated.length) lines.push(`- 그 밖의 관련 논의: ${otherRelated.map((r) => `${r.date} ${r.title}(${r.status}, id ${r.id})`).join(' / ')}`);
    // 2-3 최근 14일 반영 결정 핵심 교훈 3줄 압축(2026-12-09)
    const nowRefMs = Date.parse(state.nowIso || '') || Date.now();
    const recentLessons = [];
    for (const r of s.related || []) {
      const fullD = (state.discussions || []).find((x) => x?.id === r.id);
      if (!fullD || fullD.status !== 'applied') continue;
      const dMs = Date.parse(`${String(fullD.appliedAt || fullD.date || '').slice(0, 10)}T00:00:00+09:00`);
      if (!Number.isFinite(dMs) || nowRefMs - dMs > 14 * DAY_MS) continue; // allow-literal: 최근 14일 교훈 압축 창
      const txt = String(fullD.title || fullD.summary || '').replace(/\s+/g, ' ').trim();
      if (txt) recentLessons.push(txt.length > 60 ? `${txt.slice(0, 59)}…` : txt); // allow-literal: 교훈 한 줄 60자 상한
      if (recentLessons.length >= 3) break; // allow-literal: 단계별 핵심 교훈 최대 3건
    }
    if (recentLessons.length) lines.push(`- 💡 최근 14일 핵심 교훈: ${recentLessons.join(' / ')}`);
    // 3-2 성적 장부 + 디자인 서랍 요약 다리(Y2·Y3)
    if ((s.id === 'Y2' || s.id === 'Y3') && state.creativeBridge) {
      const cb = state.creativeBridge;
      const lText = cb.ledgerComparable != null
        ? `성적 장부 새 워크플로우 비교 가능 ${cb.ledgerComparable}편(구 기획 분리 ${cb.ledgerLegacy ?? 0}편)`
        : '성적 장부 집계 전';
      const dText = cb.drawerActive != null ? `디자인 서랍 활성 ${cb.drawerActive}장` : '디자인 서랍 집계 전';
      lines.push(`- 🎨 창작·성적 다리: ${lText} · ${dText}`);
    }
    const near = [
      s.loopLabel ? `루프 «${s.loopLabel}»` : '',
      s.prev.length ? `앞: ${s.prev.map((n) => `${codeOf(n.from)}${n.label ? `(${n.label})` : ''}`).join(', ')}` : '',
      s.next.length ? `다음: ${s.next.map((n) => `${codeOf(n.to)}${n.label ? `(${n.label})` : ''}`).join(', ')}` : '',
    ].filter(Boolean).join(' · ');
    if (near) lines.push(`- 루프 위치: ${near}`);
    if (s.loopStepKeys.length) {
      lines.push(`- 매일 새벽 루프가 하는 이 단계 일: ${s.loopStepKeys.map((k) => { const st = stepByKey.get(k); return `${st.label}(${k})${stepMark(st)}${st.ok === false ? ` ${st.why}` : ''}`; }).join(', ')}`);
    }
    lines.push('');
  }

  lines.push(`## 매일 자동 루프 (새벽 1시 · ${code('scripts/daily-loop.mjs')} · 마지막 실행 ${model.loop.ageText || '기록 없음'})`, '');
  lines.push('| 순서 | 단계(영어명) | 결과 | 하는 일의 단계 | 만드는 데이터 → 쓰는 단계 | 고칠 곳 |', '|---|---|---|---|---|---|');
  for (const st of model.loopSteps) {
    const result = st.ok === null ? '⚪ 기록 없음' : st.ok === false ? `🔴 실패: ${st.why}` : st.skipped ? `⏭️ 건너뜀${st.skipReason ? ` (${st.skipReason})` : ''}` : '🟢 성공';
    const outs = st.outputs.map((p) => fileByPath.get(p)?.label || p.split('/').pop()).join(', ') || '-';
    const feeds = st.feeds.length ? ` → ${st.feeds.map(codeOf).join(', ')}` : '';
    lines.push(`| ${st.order} | ${st.label}(${st.key}) | ${result} | ${st.stages.map(codeOf).join(', ') || '-'} | ${outs}${feeds} | ${code(st.script)} |`);
  }
  if (model.unknownSteps.length) lines.push('', `- 단계표에 없는 새 단계: ${model.unknownSteps.join(', ')} → ${code('scripts/workflow-map.mjs')}의 DAILY_LOOP_STEPS에 더한다.`);
  lines.push('');

  lines.push('## 데이터 대장 (파일 이름으로 찾기)', '');
  lines.push('| 상태 | 데이터(파일) | 갱신 주기 · 마지막 | 만드는 곳 | 쓰는 곳(지도 단계 / 코드 / 문서) | 쓰임 등급·메모 |', '|---|---|---|---|---|---|');
  for (const f of model.files) {
    const status = `${FILE_STATUS_INFO[f.status].icon} ${FILE_STATUS_INFO[f.status].label}${f.reasons.length ? `: ${f.reasons.join(' / ')}` : ''}`;
    const users = [
      f.consumers.length ? `단계 ${f.consumers.join(', ')}` : '',
      f.codeUsers.length ? `코드 ${f.codeUsers.slice(0, 4).join(', ')}${f.codeUsers.length > 4 ? ` 외 ${f.codeUsers.length - 4}` : ''}` : '',
      f.docUsers.length ? `문서 ${f.docUsers.slice(0, 2).map((p) => p.split('/').slice(-2).join('/')).join(', ')}${f.docUsers.length > 2 ? ` 외 ${f.docUsers.length - 2}` : ''}` : '',
    ].filter(Boolean).join(' / ') || '없음';
    const memo = [f.grade, f.mapNote].filter(Boolean).join(' — ').replace(/\|/g, '/').slice(0, 140);
    lines.push(`| ${status.replace(/\|/g, '/')} | ${f.label}(${code(f.path)}) | ${f.cadence} · ${f.ageText || '-'} | ${f.producerNames.join(', ') || '-'} | ${users.replace(/\|/g, '/')} | ${memo || '-'} |`);
  }
  lines.push('');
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
    `4. **AI 진입점 (Claude·제미나이가 워크플로우·데이터 문제를 볼 때 여기서 시작)**:`,
    `   - [워크플로우 지도 — AI 진입점 (ai-summary.md)](ai-summary.md): 지금 고칠 곳(누가 할 일·고칠 파일·오류 원문) → 루프 지도(\`### 루프 · 이름\`) → 최근 결정 → 단계별 상세(\`### Y1\`) → 매일 루프 결과 → 데이터 대장`,
    `   - 원본: [데이터 소비 지도](../data-consumption-map.md) · [논의 과정 기록](discussions.json)`,
    ``,
    `## 2. 현재 상태 요약`,
    ``,
    `- 작업 단계: 전체 **${state.counts.stagesTotal}개** 중 정상 **${state.counts.stagesOk}개** · 점검 필요 **${state.counts.stagesStale}개** · 대표님 확인 대기 **${state.counts.stagesWaiting ?? 0}개** · 고장 **${state.counts.stagesBroken}개**`,
    `- 논의 자동 전파: 완료(applied) **${state.appliedPropagation?.appliedCount ?? 0}건** · 연결된 단계 **${state.appliedPropagation?.byStageId?.size ?? 0}곳**`,
    `- 외부 참고자료: 전체 **${state.counts.refsTotal}개** 중 연결 **${state.counts.refsConnected}개** · 메모함 대기 **${state.counts.refsPending}개** · 미연결 **${state.counts.refsDisconnected}개**`,
    `- 장기 미참조 스크립트: **${state.counts.dormantScripts}개** · 블로그 미참조 데이터: **${state.counts.blogUnusedData}개**`,
    ``,
    `## 3. 루프 목록 (루프 이름으로 찾기)`,
    ``,
    `| 루프 | 시작 | 순서 | 지금 문제 |`,
    `|---|---|---|---|`,
  ];
  const codeOfId = (id) => WORKFLOW_STAGES.find((x) => x.id === id)?.code || id;
  for (const lp of WORKFLOW_LOOPS) {
    const bad = lp.chain.filter((id) => (state.stageStates.get(id)?.status || 'ok') !== 'ok');
    const badText = bad.length ? bad.map((id) => `${STATUS_INFO[state.stageStates.get(id).status].icon} ${codeOfId(id)}`).join(', ') : '없음';
    lines.push(`| 🔁 ${lp.label} | ${lp.start || '-'} | ${lp.chain.map(codeOfId).join(' → ')} | ${badText} |`);
  }
  const runSteps = state.dailyLoop?.steps && typeof state.dailyLoop.steps === 'object' ? Object.values(state.dailyLoop.steps) : [];
  const failedSteps = runSteps.filter((x) => x && x.ok === false).length;
  lines.push(`| ⏰ 매일 자동 루프 | 매일 새벽 1시(작업 예약 IHM-Daily-Growth-Loop) | ${DAILY_LOOP_STEPS.length}단계 — [AI 진입점](ai-summary.md)의 "매일 자동 루프" 표 | ${failedSteps ? `🔴 실패 ${failedSteps}단계` : '없음'} |`);
  lines.push(
    ``,
    `## 4. 주소 번호 일람표 (이 번호로 바로 위치 지시)`,
    ``,
    `| 주소 | 단계 이름 | 구분 | 누가 움직이나 | 현재 상태 | 비고 |`,
    `|---|---|---|---|---|---|`,
  );
  for (const s of WORKFLOW_STAGES) {
    const st = state.stageStates.get(s.id) || {status: 'ok', reasons: []};
    const kindLabel = s.kind === 'gate' ? '승인 관문' : s.kind === 'review' ? '자동·눈 검수' : '실행 단계';
    const note = st.reasons.length ? st.reasons.join(' / ') : '-';
    lines.push(`| **${s.code}** | ${s.title} | ${kindLabel} | ${stageModeText(s)} | ${statusTag(st.status)} | ${note} |`);
  }
  return `${lines.join('\n')}\n`;
}

// ── 데이터 흐름 지도 · 할 일 목록 (2026-12-04 개편) ─────────────────────────────
// 원칙(대표님 지시): 쉬운 한글(영어명), 자동/수동·정상/고장/대기 표시, 어디서 만들어져 어디로 흐르는지 화살표,
// 대표님은 한눈에, AI(Claude·제미나이)는 다른 문서를 뒤지지 않고 이 지도만 보고 원인·고칠 곳·정책을 안다.
const DOMAIN_LABELS = {youtube: '유튜브', blog: '가전 블로그', english_blog: '영어 블로그', community: '커뮤니티', system: '공통 규칙'};
const DISC_STATUS_KO = {applied: '반영됨', discussing: '논의 중', proposed: '제안', agreed: '합의됨', rejected: '보류', open: '논의 중'};
export const FILE_STATUS_INFO = Object.freeze({
  ok: {icon: '🟢', label: '정상'},
  stale: {icon: '🟠', label: '점검 필요'},
  waiting: {icon: '⏸️', label: '멈춤 때문에 갱신 안 됨'},
  broken: {icon: '🔴', label: '고장'},
  none: {icon: '⚪', label: '아직 없음(없어도 됨)'},
});
const LONG_EMPTY_DAYS = 30; // allow-literal: 만든 뒤 이 기간 넘게 비어 있으면 정리 후보로 알린다
const RECENT_DAYS = 7; // allow-literal: '최근 바뀐 것'으로 보여 줄 논의 기간
const HUB_SCRIPT_LIMIT = 10; // allow-literal: 지도 파일을 이보다 많이 읽는 도구는 중계 도구로 보고 논의 연결에서 뺀다

const ageText = (ms) => {
  if (!Number.isFinite(ms)) return '';
  const h = ms / HOUR_MS;
  if (h < 1) return '방금';
  if (h < 48) return `${Math.round(h)}시간 전`;
  return `${Math.round(h / 24)}일 전`;
};
const relatedFilePaths = (d) => (Array.isArray(d?.relatedFiles) ? d.relatedFiles : [])
  .map((r) => (r && typeof r === 'object' ? r.path : r) || '')
  .filter(Boolean)
  .map(String);
const discBrief = (d) => ({
  id: d.id,
  date: d.date || '',
  title: d.title || d.id,
  status: DISC_STATUS_KO[d.status] || d.status || '',
  summary: String(d.summary || '').replace(/\s+/g, ' ').slice(0, 160),
});

/** 화면에 쓸 짧은 파일 이름(겹치면 상위 폴더를 붙인다). */
export function buildShortNames(paths) {
  const byBase = new Map();
  for (const p of paths) {
    const base = String(p).split('/').filter(Boolean).at(-1) || p;
    if (!byBase.has(base)) byBase.set(base, new Set());
    byBase.get(base).add(p);
  }
  const out = {};
  for (const p of paths) {
    const parts = String(p).split('/').filter(Boolean);
    const base = parts.at(-1) || p;
    out[p] = byBase.get(base).size > 1 && parts.length > 1 ? `${parts.at(-2)}/${base}` : base;
  }
  return out;
}

/** 지도에 나오는 모든 파일 경로(단계 정의 + 매일 루프 단계표). */
export function collectKnownPaths() {
  const set = new Set();
  for (const s of WORKFLOW_STAGES) {
    for (const i of [...s.skills, ...s.dataInputs, ...s.dataOutputs, ...s.refsAndRules, ...s.scripts]) set.add(i.path);
  }
  for (const d of DAILY_LOOP_STEPS) {
    set.add(d.script);
    for (const o of d.outputs) set.add(o.path);
  }
  set.add(LOOP_RECORD.path);
  return [...set];
}

const GENERIC_BASENAMES = new Set(['README.md', 'SKILL.md', 'index.md', 'ledger.json', 'items', 'sources', 'drafts']);
/** 코드·문서 본문이 이 파일을 가리키는지(파일 이름 경계를 지켜 'search-console.json'이 'english-search-console.json'에 걸리지 않게). */
export function makePathMatcher(p) {
  const parts = String(p).split('/').filter(Boolean);
  const base = parts.at(-1) || p;
  const parent = parts.at(-2) || '';
  const escRe = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const baseRe = new RegExp(`(^|[^A-Za-z0-9_\\-])${escRe(base)}($|[^A-Za-z0-9_\\-])`);
  const generic = GENERIC_BASENAMES.has(base);
  return (text) => {
    if (text.includes(p)) return true;
    if (!text.includes(base) || !baseRe.test(text)) return false;
    return !generic || (parent && text.includes(parent));
  };
}

/** 실제 코드·스킬·플레이북에서 데이터 파일을 언급하는 곳을 찾는다(쓰는 곳 증거). */
export function scanUsageEvidence(projectDir, paths) {
  const rel = (abs) => relative(projectDir, abs).replace(/\\/g, '/');
  const scripts = walkFiles(join(projectDir, 'scripts'), {ext: '.mjs', excludeDirs: new Set(['tests', 'node_modules'])})
    .filter((abs) => basename(abs) !== 'workflow-map.mjs')
    .map((abs) => ({path: rel(abs), text: readTextSafe(abs)}));
  const docFiles = [
    ...['AGENTS.md', 'CLAUDE.md', 'knowledge/index.md', 'knowledge/youtube-operations.md'].map((p) => join(projectDir, p)).filter((abs) => existsSync(abs)),
    ...walkFiles(join(projectDir, 'knowledge', 'playbooks'), {ext: '.md'}),
    ...walkFiles(join(projectDir, '.agents', 'skills'), {ext: '.md'}),
  ];
  const docs = docFiles.map((abs) => ({path: rel(abs), text: readTextSafe(abs)}));
  const out = {};
  for (const p of paths) {
    const hit = makePathMatcher(p);
    out[p] = {
      scripts: scripts.filter((x) => x.path !== p && hit(x.text)).map((x) => x.path),
      docs: docs.filter((x) => x.path !== p && hit(x.text)).map((x) => x.path),
    };
  }
  return out;
}

/** 파일 상태 원자료(있음·고친 때·비어 있음). */
export function readFileFacts(projectDir, paths) {
  const out = {};
  for (const p of paths) {
    const abs = join(projectDir, p);
    try {
      const st = statSync(abs);
      let empty = false;
      if (st.isDirectory()) {
        empty = readdirSync(abs).length === 0;
      } else if (p.endsWith('.json') && st.size < 4096) {
        const j = readJsonSafe(abs, null);
        if (Array.isArray(j)) empty = j.length === 0;
        else if (j && typeof j === 'object') {
          const arrays = Object.values(j).filter(Array.isArray);
          empty = arrays.length > 0 && arrays.every((a) => a.length === 0);
        }
      }
      out[p] = {exists: true, mtimeMs: st.mtimeMs, isDir: st.isDirectory(), empty};
    } catch {
      out[p] = {exists: false};
    }
  }
  return out;
}

/** 단계 정의·파일 상태·매일 루프 결과·쓰는 곳 증거·논의를 묶은 흐름 모델(순수 함수). */
export function buildDataFlowModel(state) {
  const fileInfo = state.fileInfo || {};
  const usage = state.usage || {};
  const rows = Array.isArray(state.dataMapRows) ? state.dataMapRows : [];
  const nowMs = Date.parse(state.nowIso || '') || Date.now();
  const dailyLoop = state.dailyLoop || null;
  const loopRun = dailyLoop?.steps && typeof dailyLoop.steps === 'object' ? dailyLoop.steps : {};
  const discussions = Array.isArray(state.discussions) ? state.discussions.filter(Boolean) : [];
  const knownPaths = collectKnownPaths();
  const short = buildShortNames(knownPaths);
  const scriptLabel = {};
  for (const s of WORKFLOW_STAGES) for (const sc of s.scripts) if (!scriptLabel[sc.path]) scriptLabel[sc.path] = sc.label;
  for (const d of DAILY_LOOP_STEPS) if (!scriptLabel[d.script]) scriptLabel[d.script] = d.label;
  const nameOf = (p) => (scriptLabel[p] ? `${scriptLabel[p]}(${short[p] || p.split('/').pop()})` : (short[p] || p.split('/').pop()));

  // 중계 도구(지도 파일을 많이 읽는 도구)는 논의 연결에서 뺀다
  const scriptHits = new Map();
  for (const ev of Object.values(usage)) for (const sc of ev.scripts || []) scriptHits.set(sc, (scriptHits.get(sc) || 0) + 1);
  const hubScripts = new Set([...scriptHits].filter(([, n]) => n > HUB_SCRIPT_LIMIT).map(([sc]) => sc));

  // 1) 파일 목록: 단계 정의 + 매일 루프 결과물
  const files = new Map();
  const touch = (path, label, optional) => {
    if (!files.has(path)) files.set(path, {path, label, optional: Boolean(optional), producers: [], consumers: []});
    const f = files.get(path);
    if (!optional) f.optional = false;
    return f;
  };
  for (const s of WORKFLOW_STAGES) {
    for (const i of s.dataOutputs) touch(i.path, i.label, i.optional).producers.push(s.id);
    for (const i of s.dataInputs) touch(i.path, i.label, i.optional).consumers.push(s.id);
  }
  const loopDefsByPath = new Map();
  for (const d of DAILY_LOOP_STEPS) {
    for (const o of d.outputs) {
      if (!loopDefsByPath.has(o.path)) loopDefsByPath.set(o.path, []);
      loopDefsByPath.get(o.path).push({...o, key: d.key, label: d.label, script: d.script});
      if (!files.has(o.path)) touch(o.path, d.label, false);
    }
  }
  loopDefsByPath.set(LOOP_RECORD.path, [{...LOOP_RECORD, key: 'loopRecord', label: '매일 루프 실행 기록', script: 'scripts/daily-loop.mjs'}]);

  // 루프가 언제 돌았는지는 파일 시각이 아니라 실행 기록 안의 시각으로 본다(2026-12-05). 이 PC 기록과 담당 PC 공유본 중 더 최근 것.
  // 파일 시각으로 보면 루프를 안 돌리는 노트북은 늘 옛 기록 시각을 보고 "안 돎"이라 했다.
  const loopAtMs = Date.parse(dailyLoop?.finishedAt || dailyLoop?.startedAt || '');
  const loopRecordAgeMs = Number.isFinite(loopAtMs)
    ? nowMs - loopAtMs
    : (Number.isFinite(fileInfo[LOOP_RECORD.path]?.mtimeMs) ? nowMs - fileInfo[LOOP_RECORD.path].mtimeMs : NaN);
  const loopNotRun = !Number.isFinite(loopRecordAgeMs) || loopRecordAgeMs > LOOP_RECORD.maxAgeHours * HOUR_MS;
  const stageStatus = (id) => state.stageStates?.get?.(id)?.status || 'ok';

  const fileList = [...files.values()].map((f, idx) => {
    const isLoopRecord = f.path === LOOP_RECORD.path;
    const rawInfo = fileInfo[f.path] || {};
    // 이 PC에 실행 기록이 없어도 담당 PC 공유본이 있으면 기록은 있는 것이다.
    const info = isLoopRecord && dailyLoop && !rawInfo.exists ? {...rawInfo, exists: true} : rawInfo;
    const ageMs = isLoopRecord && Number.isFinite(loopAtMs)
      ? loopRecordAgeMs
      : (Number.isFinite(info.mtimeMs) ? nowMs - info.mtimeMs : NaN);
    const loopDefs = loopDefsByPath.get(f.path) || [];
    const ages = loopDefs.map((d) => d.maxAgeHours).filter(Number.isFinite);
    const maxAgeHours = ages.length ? Math.min(...ages) : null;
    const cadence = loopDefs.find((d) => d.cadence)?.cadence || '';
    const failed = loopDefs.filter((d) => loopRun[d.key]?.ok === false);
    const writerScripts = loopDefs.map((d) => d.script);
    let status = 'ok';
    let cause = '';
    const reasons = [];
    if (!info.exists) {
      status = f.optional ? 'none' : 'broken';
      cause = `missing:${f.path}`;
      reasons.push(f.optional ? '아직 만들어지지 않음(없어도 흐름은 돎)' : '파일이 없음 — 만드는 단계를 확인');
    } else if (failed.length) {
      status = 'broken';
      cause = `step:${failed.map((d) => d.key).join(',')}`;
      for (const d of failed) reasons.push(`어젯밤 매일 루프의 ${d.label}(${d.key}) 실패 — ${explainError(loopRun[d.key]?.error)}`);
    } else if (maxAgeHours && ageMs > maxAgeHours * HOUR_MS) {
      status = 'stale';
      // 루프 실행 기록 자체가 오래된 것도 같은 뿌리(루프가 안 돎)로 묶는다
      cause = loopNotRun ? 'loop-not-run' : `age:${f.path}`;
      reasons.push(`${cadence || '정해진 주기'} 갱신돼야 하는데 마지막 갱신이 ${ageText(ageMs)}${cause === 'loop-not-run' ? ' — 매일 루프가 제때 안 돎' : ''}`);
      // Y1(매일 수집)은 조사탭 대기(대표님 손작업)가 거의 매일 아침 떠도 새벽 자동 수집은 멈추지 않으므로, 오래된 파일을 '대표님 대기로 멈춤'으로 덮지 않는다(2026-12-05).
      if (f.producers.length && !f.producers.includes('Y1') && f.producers.every((id) => stageStatus(id) === 'waiting')) {
        status = 'waiting';
        reasons.push('만드는 단계가 대표님 확인 대기로 멈춰 있음');
      }
    }
    const longEmpty = Boolean(info.exists && info.empty && Number.isFinite(ageMs) && ageMs > LONG_EMPTY_DAYS * DAY_MS);
    if (longEmpty) reasons.push(`${ageText(ageMs)}부터 비어 있음 — 아직 쓰는지 확인`);

    // 쓰는 곳: 지도 단계 정의 + 데이터 소비 지도 문서 + 실제 코드 + 스킬·플레이북 문서
    const row = f.path.startsWith('data/youtube/')
      ? rows.find((r) => r.key === f.path.slice('data/youtube/'.length) || r.name === f.path.slice('data/youtube/'.length))
      : null;
    const ev = usage[f.path] || {scripts: [], docs: []};
    const codeUsers = (ev.scripts || []).filter((p) => !writerScripts.includes(p));
    const codeEvidence = writerScripts.length ? codeUsers.length > 0 : (ev.scripts || []).length >= 2;
    const docUsers = ev.docs || [];
    const isDoc = f.path.startsWith('knowledge/') && f.path.endsWith('.md');
    const unused = (!f.consumers.length && !(row?.consumers?.length) && !codeEvidence && !docUsers.length) || row?.grade === '없음';
    if (unused) reasons.push('쓰는 곳을 못 찾음(지도·코드·문서 모두) — 연결하거나 지울지 확인');
    const mapGap = !unused && !isDoc && !f.consumers.length;

    const scriptRefs = new Set([...(ev.scripts || [])].filter((p) => !hubScripts.has(p)));
    const related = discussions
      .filter((d) => relatedFilePaths(d).some((p) => p === f.path || f.path.startsWith(`${p}/`) || scriptRefs.has(p)))
      .map(discBrief);
    const producerNames = [
      ...f.producers.map((id) => id),
      ...loopDefs.filter((d) => d.key !== 'loopRecord').map((d) => `매일 루프 ${d.label}(${d.key})`),
    ];
    return {
      ...f,
      nodeId: `D${idx}`,
      short: short[f.path] || f.path.split('/').pop(),
      exists: Boolean(info.exists),
      ageMs,
      ageText: ageText(ageMs),
      cadence: cadence || '정해 두지 않음(일이 있을 때만 바뀜)',
      loopSteps: loopDefs.filter((d) => d.key !== 'loopRecord').map((d) => ({key: d.key, label: d.label, ok: loopRun[d.key]?.ok ?? null})),
      producerNames,
      status,
      cause,
      reasons,
      longEmpty,
      unused,
      mapGap,
      grade: row?.grade || '',
      mapNote: row?.note ? String(row.note).replace(/\s+/g, ' ').slice(0, 200) : '',
      codeUsers: codeUsers.map(nameOf),
      codeUserPaths: codeUsers,
      docUsers,
      writers: writerScripts.map(nameOf),
      related,
    };
  });

  // 2) 단계 (앞·뒤·속한 루프·그 단계 일을 하는 매일 루프 단계)
  const memoByStage = openMemosByStage(state.workMemos);
  const sloganByStage = charterSloganLinksByStage(state.charterCheck);
  const stageList = WORKFLOW_STAGES.map((s) => {
    const nb = stageNeighbors(s.id);
    const lp = loopOfStage(s.id);
    const st = state.stageStates?.get?.(s.id) || {status: 'ok', reasons: [], items: []};
    const stagePaths = new Set([...s.scripts, ...s.refsAndRules, ...s.dataInputs, ...s.dataOutputs, ...s.skills].map((i) => i.path));
    const linked = new Set((state.appliedPropagation?.byStageId?.get?.(s.id)?.notes || []).map((n) => n.discussionId));
    const related = discussions
      .filter((d) => linked.has(d.id) || relatedFilePaths(d).some((p) => stagePaths.has(p)))
      .map(discBrief);
    const applied = state.appliedPropagation?.byStageId?.get?.(s.id);
    const checks = [...(s.checks || [])];
    for (const ec of applied?.extraChecks || []) if (!checks.includes(ec)) checks.push(ec);
    return {
      id: s.id,
      nodeId: `S_${s.id}`,
      code: s.code,
      title: s.title,
      kind: s.kind,
      domain: s.domain,
      domainLabel: DOMAIN_LABELS[s.domain] || s.domain,
      modeKind: s.mode?.kind || 'ai',
      mode: stageModeText(s),
      modeText: s.mode?.text || '',
      when: s.when,
      approval: s.approval,
      status: st.status,
      reasons: st.reasons || [],
      items: st.items || [],
      rules: s.refsAndRules.map((r) => ({label: r.label, path: r.path, short: short[r.path]})),
      skills: s.skills.map((r) => ({label: r.label, path: r.path, short: short[r.path]})),
      scripts: s.scripts.map((r) => ({label: r.label, path: r.path, short: short[r.path]})),
      checks,
      notes: (applied?.notes || []).map((n) => ({label: n.label, note: n.note, state: n.state, discussionId: n.discussionId, discussionTitle: n.discussionTitle, wiring: n.wiring, wiringText: n.wiringText})),
      next: nb.next.map((n) => ({to: n.id, label: n.label, kind: n.kind})),
      prev: nb.prev.map((n) => ({from: n.id, label: n.label, kind: n.kind})),
      loopId: lp?.id || '',
      loopLabel: lp?.label || '',
      loopStepKeys: DAILY_LOOP_STEPS.filter((d) => (d.stages || []).includes(s.id)).map((d) => d.key),
      related,
      memoCounts: memoByStage[s.id] || null,
      memoText: memoBadgeText(memoByStage[s.id]),
      sloganLinks: sloganByStage.get(s.id) || [],
      repairs: state.repairsByStage?.get?.(s.id) || {own: [], linked: []},
      recentCommits: state.stageGitHistory?.get?.(s.id) || [],
      unrecordedRecovery: (state.unrecordedRecoveries || []).find((u) => u.stageId === s.id) || null,
    };
  });

  // 3) 매일 자동 루프 단계 결과
  const loopSteps = DAILY_LOOP_STEPS.map((d, i) => {
    const r = loopRun[d.key];
    const skipped = isLoopStepSkipped(r);
    const skipReason = skipped ? String(r.result?.reason || '').slice(0, 120) : ''; // allow-literal: 건너뜀 이유 말줄임 상한
    let resultText = '';
    if (r?.ok && r.result !== undefined) {
      try { resultText = (typeof r.result === 'string' ? r.result : JSON.stringify(r.result)).slice(0, 160); } catch { resultText = ''; }
    }
    return {
      key: d.key,
      order: i + 1,
      nodeId: `L_${d.key}`,
      label: d.label,
      script: d.script,
      scriptShort: short[d.script] || d.script.split('/').pop(),
      ok: r ? r.ok !== false : null,
      skipped,
      skipReason,
      why: r && r.ok === false ? explainError(r.error) : '',
      raw: r && r.ok === false && String(r.error || '') !== explainError(r.error) ? String(r.error || '').slice(0, 200) : '',
      resultText,
      outputs: d.outputs.map((o) => o.path),
      // 하는 일의 단계(단계표) · 만든 데이터를 쓰는 다른 단계(데이터 정의에서 계산)
      stages: [...(d.stages || [])],
      feeds: [...new Set(d.outputs.flatMap((o) => fileList.find((f) => f.path === o.path)?.consumers || []))].filter((id) => !(d.stages || []).includes(id)),
    };
  });
  const unknownSteps = Object.keys(loopRun).filter((k) => !DAILY_LOOP_STEPS.some((d) => d.key === k));

  // 4) 루프 목록: 순서·되돌림·다른 루프와 연결·그 루프 일을 하는 매일 루프 단계·지금 상태
  const stageById = new Map(stageList.map((s) => [s.id, s]));
  const loops = WORKFLOW_LOOPS.map((lp) => {
    const ids = new Set(lp.chain);
    const members = lp.chain.map((id) => stageById.get(id)).filter(Boolean);
    const steps = loopSteps.filter((st) => st.stages.some((id) => ids.has(id)));
    const status = members.reduce((w, s) => ((STATUS_RANK[s.status] ?? 0) > (STATUS_RANK[w] ?? 0) ? s.status : w), 'ok');
    return {
      id: lp.id,
      label: lp.label,
      start: lp.start || '',
      chain: [...lp.chain],
      back: lp.back.map(([a, b, l]) => [a, b, l]),
      crossOut: CROSS_LOOP_LINKS.filter(([a, b]) => ids.has(a) && !ids.has(b)).map(([a, b, l]) => [a, b, l, loopOfStage(b)?.id || '']),
      crossIn: CROSS_LOOP_LINKS.filter(([a, b]) => !ids.has(a) && ids.has(b)).map(([a, b, l]) => [a, b, l, loopOfStage(a)?.id || '']),
      steps: steps.map((st) => st.key),
      stepsFailed: steps.filter((st) => st.ok === false).length,
      status,
      problemStages: members.filter((s) => s.status !== 'ok').map((s) => s.id),
    };
  });

  const counts = {
    files: fileList.length,
    filesOk: fileList.filter((f) => f.status === 'ok').length,
    filesStale: fileList.filter((f) => f.status === 'stale').length,
    filesWaiting: fileList.filter((f) => f.status === 'waiting').length,
    filesBroken: fileList.filter((f) => f.status === 'broken').length,
    filesNone: fileList.filter((f) => f.status === 'none').length,
    filesUnused: fileList.filter((f) => f.unused).length,
    stages: stageList.length,
    loopSteps: loopSteps.length,
    loopFailed: loopSteps.filter((x) => x.ok === false).length,
  };
  return {
    files: fileList,
    stages: stageList,
    loopSteps,
    loops,
    unknownSteps,
    loop: {
      startedAt: dailyLoop?.startedAt || '',
      finishedAt: dailyLoop?.finishedAt || '',
      ageText: ageText(loopRecordAgeMs),
      notRun: loopNotRun,
    },
    counts,
  };
}

const AI_PAIR_PC_ITEM_IDS = Object.freeze(['ai-personal-hooks', 'ai-hooks-firing']); // PC 준비 점검 중 지도 맨 위에 띄우는 두 항목(묶음 6)

/** 한눈에 보는 할 일 목록: 고장(AI) · 대표님 확인 대기 · 점검(AI) · 정리 후보 · 최근 바뀐 것. 화면 위 띠와 AI 진입점 파일이 같은 목록을 쓴다. */
export function buildFixList(state, model = buildDataFlowModel(state)) {
  const out = {broken: [], waiting: [], stale: [], cleanup: [], recent: []};
  const byCause = new Map();
  const bucketOf = (status) => (status === 'broken' ? 'broken' : status === 'waiting' ? 'waiting' : 'stale');
  const stepKeys = (cause) => (String(cause).startsWith('step:') ? String(cause).slice(5).split(',') : []);
  const findCovering = (cause) => {
    if (!cause) return null;
    if (byCause.has(cause)) return byCause.get(cause);
    const keys = stepKeys(cause);
    if (!keys.length) return null;
    for (const [c, entry] of byCause) if (stepKeys(c).some((k) => keys.includes(k))) return entry;
    return null;
  };
  for (const st of model.stages) {
    for (const it of st.items) {
      // 같은 뿌리(원인)가 여러 단계에 걸치면 한 줄로 묶고 다른 단계는 "(+단계)"로 붙인다
      const same = it.cause ? byCause.get(it.cause) : null;
      if (same && same.bucket === bucketOf(it.status)) {
        if (same.target !== st.nodeId && !same.also.includes(st.code)) { same.also.push(st.code); same.alsoTargets.push(st.nodeId); }
        continue;
      }
      const entry = {target: st.nodeId, where: `${st.code} ${st.title}`, also: [], alsoTargets: [], bucket: bucketOf(it.status), text: it.text, who: it.who, fix: it.fix, raw: it.raw, cause: it.cause, files: []};
      out[bucketOf(it.status)].push(entry);
      if (it.cause && !byCause.has(it.cause)) byCause.set(it.cause, entry);
    }
  }
  for (const f of model.files) {
    if (!['broken', 'stale', 'waiting'].includes(f.status)) continue;
    const cover = findCovering(f.cause);
    if (cover) {
      if (!cover.files.includes(f.label)) cover.files.push(f.label);
      continue;
    }
    const entry = {
      target: f.nodeId,
      where: `${f.label}(${f.short})`,
      text: f.reasons[0] || FILE_STATUS_INFO[f.status].label,
      who: f.status === 'waiting' ? '대표님' : 'AI',
      fix: f.loopSteps.length ? DAILY_LOOP_STEPS.find((d) => d.key === f.loopSteps[0].key)?.script || f.path : f.path,
      raw: '',
      cause: f.cause,
      files: [],
    };
    if (f.cause === 'loop-not-run') {
      entry.where = '매일 자동 루프';
      entry.text = `매일 루프가 제때 안 돎(마지막 기록 ${model.loop.ageText || '없음'}) — 작업 예약(IHM-Daily-Growth-Loop)·PC 켜짐 확인`;
      entry.fix = 'scripts/daily-loop.mjs';
      entry.files.push(f.label);
    }
    out[bucketOf(f.status)].push(entry);
    if (f.cause) byCause.set(f.cause, entry);
  }
  // 대표님 글이 다른 PC로 안 올라갔으면 맨 위 고장에 띄운다(2026-12-06 대표님: 지도는 대표님과 AI의 머리, 두 PC가 같아야 한다).
  const ownerLine = ownerWritesPendingLine(state.ownerWritesPending);
  if (ownerLine) out.broken.unshift({target: '', where: '대표님 글 올리기', also: [], alsoTargets: [], bucket: 'broken', text: ownerLine, who: 'AI', fix: 'scripts/owner-write-push.mjs', raw: '', cause: 'owner-writes-pending', files: []});
  // 확인할 날짜가 지난 열린 확인 메모(2026-12-06 feature-20261206-2): 날짜는 메모장 checkOn, 지도 '점검'에 한 줄씩.
  for (const sb of state.staleBodies || []) {
    out.stale.push({target: sb.stageIds[0] ? `S_${sb.stageIds[0]}` : '', where: `낡은 본문 · ${sb.stageIds.join('·')}`, also: [], alsoTargets: [], bucket: 'stale', text: `${sb.text} — 단계 본문(WORKFLOW_STAGES)을 결정에 맞춘다`, who: 'AI', fix: 'scripts/workflow-map.mjs', raw: '', cause: `stale-body:${sb.kind}`, files: []});
  }
  for (const it of dueWorkMemos(state.workMemos, new Date(state.nowIso || Date.now())).overdue) {
    out.stale.push({target: '', where: `확인 기한 지남(${it.checkOn.slice(5).replace('-', '/')})`, also: [], alsoTargets: [], bucket: 'stale', text: `${it.title} (${it.id}) — 확인하고 근거와 함께 닫거나(npm run memo -- done) 날짜를 다시 잡는다(npm run memo -- due ${it.id} --on=YYYY-MM-DD)`, who: 'AI', fix: 'knowledge/work-memos.json', raw: '', cause: 'memo-overdue', files: []});
  }
  // PC마다 다른 AI 개인 설정·훅 점검(묶음 6, 2026-12-12): 개인 훅이 장부 밖에 있거나 훅이 이 PC에서 안 돈 흔적이면 맨 위 고장에 띄운다.
  const aiPairItems = new Map((state.pcSetupItems || []).filter((it) => AI_PAIR_PC_ITEM_IDS.includes(it.id)).map((it) => [it.id, it]));
  for (const status of state.pcSetupStatuses || []) {
    for (const id of AI_PAIR_PC_ITEM_IDS) {
      const v = status.items?.[id];
      const it = aiPairItems.get(id);
      if (!v || v.ok !== false || !it) continue;
      out.broken.push({target: 'S_REVIEW', where: `AI 짝 어긋남 · ${status.pc}`, also: [], alsoTargets: [], bucket: 'broken', text: `${it.name}: ${v.note || '이유 기록 없음'}`, who: 'AI', fix: (it.fixFiles || []).join(', '), raw: '', cause: `ai-pair-pc:${id}`, files: []});
    }
  }
  if (state.dripHealth) {
    const item = {target: '', where: '경쟁 분석(45~90분 랜덤)(Y1)', also: [], alsoTargets: [], bucket: state.dripHealth.level, text: state.dripHealth.text, who: 'AI', fix: 'scripts/hub-drip.mjs, scripts/pillar2-competitor-hub.mjs', raw: '', cause: 'hub-drip-zero', files: []};
    out[state.dripHealth.level === 'broken' ? 'broken' : 'stale'].push(item);
  }
  // 지도 맨 위 판 대장: 붙은 곳이 사라졌으면 고칠 것, 검사 코드가 없는 안전선은 점검(2026-12-06).
  if (state.charterCheck) {
    for (const pr of state.charterCheck.problems || []) out.broken.push({target: '', where: '지도 맨 위 판(슬로건·안전선 대장)', also: [], alsoTargets: [], bucket: 'broken', text: pr, who: 'AI', fix: CHARTER_REL, raw: '', cause: '', files: []});
    for (const g of state.charterCheck.gaps || []) out.stale.push({target: '', where: `안전선 ${g.line.n || ''} ${g.line.name || ''}`.trim(), also: [], alsoTargets: [], bucket: 'stale', text: g.text, who: 'AI', fix: CHARTER_REL, raw: '', cause: '', files: []});
  }
  for (const rp of state.repairProblems || []) {
    out.broken.push({target: '', where: '수리 근거 기록', also: [], alsoTargets: [], bucket: 'broken', text: rp, who: 'AI', fix: REPAIRS_REL, raw: '', cause: 'repair-invalid', files: []});
  }
  for (const u of state.unrecordedRecoveries || []) {
    out.stale.push({target: `S_${u.stageId}`, where: `근거 없음 · ${u.stageId}`, also: [], alsoTargets: [], bucket: 'stale', text: u.text, who: 'AI', fix: REPAIRS_REL, raw: '', cause: 'unrecorded-recovery', files: []});
  }
  const cleanupWho = 'AI 초안 → 대표님 확인';
  for (const f of model.files) {
    if (f.unused) out.cleanup.push({target: f.nodeId, where: `${f.label}(${f.short})`, text: '쓰는 곳을 못 찾음(지도·코드·문서 모두) — 연결하거나 지울지 확인', who: cleanupWho, fix: f.path, files: []});
    else if (f.longEmpty) {
      const agreedEmpty = Boolean(f.mapNote && f.mapNote.includes('정직한 빈칸'));
      out.cleanup.push({target: f.nodeId, where: `${f.label}(${f.short})`, text: `${f.ageText}부터 비어 있음 — ${agreedEmpty ? '합의된 빈칸(표본 누적 대기)' : '아직 쓰는지 확인'}${f.mapNote ? ` (소비 지도 메모: ${f.mapNote.slice(0, 80)})` : ''}`, who: agreedEmpty ? '합의 보류(참고)' : cleanupWho, fix: f.path, files: []});
    }
    else if (f.mapGap) out.cleanup.push({target: f.nodeId, where: `${f.label}(${f.short})`, text: `코드는 읽는데 지도 단계 정의에 쓰는 곳이 없음 — 지도 보강(읽는 곳: ${f.codeUsers.slice(0, 3).join(', ') || f.docUsers.slice(0, 2).join(', ')})`, who: 'AI', fix: 'scripts/workflow-map.mjs (WORKFLOW_STAGES)', files: []});
  }
  for (const d of state.dormantScripts || []) out.cleanup.push({target: '', where: d.file, text: `오래 안 쓰인 도구 — ${d.reason || '참조 없음'}`, who: cleanupWho, fix: d.file, files: []});
  for (const n of state.blogUnusedData || []) out.cleanup.push({target: '', where: `data/blog/${n}`, text: '블로그 도구가 읽지 않는 데이터', who: cleanupWho, fix: `data/blog/${n}`, files: []});
  for (const u of state.dataMapAudit?.unusedGrade || []) out.cleanup.push({target: '', where: u, text: '데이터 소비 지도 쓰임 등급이 "표시만·없음"', who: cleanupWho, fix: 'knowledge/data-consumption-map.md', files: []});
  for (const r of state.disconnectedRefs || []) out.cleanup.push({target: '', where: r.relPath, text: '어느 규칙·스킬에도 연결 안 된 참고자료', who: cleanupWho, fix: r.relPath, files: []});
  for (const k of model.unknownSteps || []) out.cleanup.push({target: '', where: `매일 루프 단계 ${k}`, text: '지도 단계표(DAILY_LOOP_STEPS)에 없는 새 단계 — 지도 보강', who: 'AI', fix: 'scripts/workflow-map.mjs (DAILY_LOOP_STEPS)', files: []});
  // 2-2 아이디어 검토 시점 도래 호출(2026-12-09): 5칸 표의 상태·계기 날짜가 오늘 이하인 대기 아이디어를 최대 3건 표시
  const dueIdeas = (Array.isArray(state.ideaMemos) ? state.ideaMemos : [])
    .filter((m) => m?.pending && m?.triggerInfo?.isDue)
    .slice(0, 3); // allow-literal: 검토 시점 도래 아이디어 최대 3건 표시
  for (const m of dueIdeas) {
    out.waiting.push({
      target: '',
      where: `아이디어 검토 시점 도래(${m.triggerInfo.dueDate || m.date})`,
      also: [],
      alsoTargets: [],
      bucket: 'waiting',
      text: `${m.title} — ${m.triggerInfo.reason} (knowledge/idea-memo.md)`,
      who: '대표님',
      fix: 'knowledge/idea-memo.md',
      raw: '',
      cause: `idea-due:${m.date}:${m.title.slice(0, 20)}`,
      files: [],
    });
  }
  // 2-1 3일 방치 시계(2026-12-09): 합의 보류(참고) 제외, todoFirstSeen 기준 3일 이상 열린 점검·정리 항목에 방치 경과일 표시
  const firstSeenMap = state.stageHistory?.todoFirstSeen && typeof state.stageHistory.todoFirstSeen === 'object'
    ? state.stageHistory.todoFirstSeen
    : {};
  const todayKstMs = Date.parse(`${new Date((Date.parse(state.nowIso || '') || Date.now()) + 9 * 3600 * 1000).toISOString().slice(0, 10)}T00:00:00+09:00`); // allow-literal: KST UTC+9
  for (const [bName, rows] of [['stale', out.stale], ['cleanup', out.cleanup]]) {
    for (const row of rows) {
      if (row.who === '합의 보류(참고)') continue;
      const key = todoKeyOf(bName, row);
      const seenDay = firstSeenMap[key];
      if (!seenDay || !/^\d{4}-\d{2}-\d{2}$/.test(seenDay)) continue;
      const seenMs = Date.parse(`${seenDay}T00:00:00+09:00`);
      if (!Number.isFinite(seenMs)) continue;
      const days = Math.floor((todayKstMs - seenMs) / DAY_MS);
      if (days >= 3) { // allow-literal: 3일 이상 방치 기준
        row.staleDays = days;
        if (!String(row.text || '').includes('방치')) {
          row.text = `${row.text} · ⏰ ${days}일째 방치 — 승격·정리 검토`;
        }
      }
    }
  }
  // 고칠 것·대표님 확인·점검·정리 후보에 연결된 열린 메모·진행 중 논의 교차 참조(2026-12-08)
  const openMemos = (state.workMemos?.items || []).filter((m) => m?.status === 'open');
  const openDiscs = (state.discussions || []).filter((d) => d?.status === 'discussing');
  for (const bucket of [out.broken, out.waiting, out.stale, out.cleanup]) {
    for (const row of bucket) {
      const hay = `${row.where || ''} ${row.fix || ''}`;
      const linkedMemoIds = openMemos
        .filter((m) => m.id && !String(row.text || '').includes(m.id) && (m.stageIds || []).some((sid) => row.target === `S_${sid}`) && row.fix && String(m.detail || '').includes(row.fix.split(' ')[0]))
        .map((m) => m.id);
      const linkedDiscIds = openDiscs
        .filter((d) => Array.isArray(d.relatedFiles) && d.relatedFiles.some((rf) => { const p = typeof rf === 'string' ? rf : rf?.path; return p && hay.includes(p); }))
        .map((d) => d.id);
      if (linkedMemoIds.length || linkedDiscIds.length) row.linkedRefs = {memos: linkedMemoIds, discussions: linkedDiscIds};
    }
  }
  const nowMs = Date.parse(state.nowIso || '') || Date.now();
  const discussionActivityDate = (d) => {
    const dates = [];
    if (d?.date && /^\d{4}-\d{2}-\d{2}/.test(d.date)) dates.push(String(d.date).slice(0, 10));
    if (d?.appliedAt && /^\d{4}-\d{2}-\d{2}/.test(d.appliedAt)) dates.push(String(d.appliedAt).slice(0, 10));
    for (const thread of Object.values(d?.comments || {})) {
      for (const c of thread?.comments || []) {
        if (c?.at && /^\d{4}-\d{2}-\d{2}/.test(c.at)) dates.push(String(c.at).slice(0, 10));
      }
    }
    return dates.sort().at(-1) || String(d?.date || '');
  };
  out.recent = (state.discussions || [])
    .map((d) => ({d, activityDate: discussionActivityDate(d)}))
    .filter(({d, activityDate}) => d && activityDate && nowMs - Date.parse(`${activityDate}T00:00:00+09:00`) <= RECENT_DAYS * DAY_MS)
    .sort((a, b) => String(b.activityDate).localeCompare(String(a.activityDate)) || String(b.d.date || '').localeCompare(String(a.d.date || '')))
    .map(({d, activityDate}) => ({
      target: `disc:${d.id}`,
      where: activityDate !== d.date ? `${activityDate} (최초 ${d.date})` : d.date,
      text: d.title || d.id,
      who: DISC_STATUS_KO[d.status] || d.status || '',
      fix: 'knowledge/workflow-map/discussions.json',
      files: [],
    }));
  return out;
}

// 보기 버튼 = 루프 이름(순서도·마인드맵·AI 진입점과 같은 이름). 루프 id와 분야(domain) 이름이 같다.
export const DF_VIEWS = Object.freeze([
  {id: 'all', label: '전체(루프 다섯 개와 그 사이 데이터)', domains: null},
  ...WORKFLOW_LOOPS.map((lp) => ({id: lp.id, label: `🔁 ${lp.label}`, domains: [lp.id]})),
]);

const DF_CLASSDEFS = [
  '  classDef sOk fill:#eef6ff,stroke:#2b6cb0,color:#1a202c,stroke-width:1.5px',
  '  classDef sOther fill:#f1f5f9,stroke:#94a3b8,color:#64748b,stroke-dasharray:4 3',
  '  classDef fOk fill:#f0fff4,stroke:#2f855a,color:#1a202c',
  '  classDef stale fill:#fffaf0,stroke:#dd6b20,color:#7b341e,stroke-width:2.5px',
  '  classDef waiting fill:#f5f3ff,stroke:#7c3aed,color:#4c1d95,stroke-width:2.5px',
  '  classDef broken fill:#fff5f5,stroke:#c53030,color:#742a2a,stroke-width:3px',
  '  classDef none fill:#f8fafc,stroke:#cbd5e1,color:#64748b,stroke-dasharray:3 3',
  '  classDef src fill:#fefce8,stroke:#a16207,color:#713f12,stroke-width:1.5px',
];
const FILE_STATUS_RANK = {ok: 0, none: 1, stale: 2, waiting: 3, broken: 4};
const DF_EDGE_STYLE = {
  broken: 'stroke:#c53030,stroke-width:3px',
  waiting: 'stroke:#7c3aed,stroke-width:2.5px',
  stale: 'stroke:#dd6b20,stroke-width:2.5px',
  none: 'stroke:#94a3b8,stroke-dasharray:4 3',
};
/** 단계 밖에서 들어오는 데이터 묶음: 매일 루프가 만드는 것 / 설정·기록 파일(손·도구로 관리) */
export const dataSourceGroups = (model) => ({
  X_LOOP: model.files.filter((f) => !f.producers.length && f.loopSteps.length),
  X_MANUAL: model.files.filter((f) => !f.producers.length && !f.loopSteps.length),
});

/**
 * 전체 보기: 파일 하나하나 대신 "단계 → 단계"로 오가는 데이터를 묶어 한 화면에 보이게 한다.
 * 화살표 글씨 = 데이터 이름(1개) 또는 개수, 색 = 그 묶음에서 가장 나쁜 상태. 파일별 상세는 분야별 보기·설명 칸에서.
 */
export function renderDataFlowOverviewMermaid(model) {
  const lines = ['flowchart LR', ...DF_CLASSDEFS];
  // 루프마다 묶음 하나, 묶음 안은 루프 순서대로
  for (const lp of model.loops || []) {
    const ss = lp.chain.map((id) => model.stages.find((s) => s.id === id)).filter(Boolean);
    if (!ss.length) continue;
    lines.push(`  subgraph G_${lp.id}["🔁 ${safeLabel(lp.label)}"]`);
    for (const s of ss) lines.push(`    ${s.nodeId}(["${stageNodeText(s)}"])`);
    lines.push('  end');
  }
  const groups = dataSourceGroups(model);
  if (groups.X_LOOP.length) lines.push(`  X_LOOP(["⏰ 매일 자동 루프가 만드는 데이터 ${groups.X_LOOP.length}개"])`);
  if (groups.X_MANUAL.length) lines.push(`  X_MANUAL(["✍️ 설정·기록 파일 ${groups.X_MANUAL.length}개<br/>(단계 밖에서 손·도구로 관리)"])`);
  const edges = new Map();
  for (const f of model.files) {
    const sources = f.producers.length ? f.producers.map((p) => `S_${p}`) : [f.loopSteps.length ? 'X_LOOP' : 'X_MANUAL'];
    for (const src of sources) {
      for (const c of f.consumers) {
        if (src === `S_${c}`) continue;
        const k = `${src}>S_${c}`;
        if (!edges.has(k)) edges.set(k, {from: src, to: `S_${c}`, files: []});
        edges.get(k).files.push(f);
      }
    }
  }
  // 굵은 화살표 = 루프 순서, 점선 = 되돌림·다른 루프와 연결, 가는 화살표 = 데이터만 오가는 길.
  // 같은 두 단계 사이의 데이터 화살표는 루프 화살표 하나로 합쳐 글씨에 데이터 이름을 단다(화살표가 겹치지 않게).
  const all = [];
  for (const lp of model.loops || []) {
    lp.chain.forEach((id, i) => { if (i > 0) all.push({from: `S_${lp.chain[i - 1]}`, to: `S_${id}`, kind: 'chain', label: '', files: []}); });
    for (const [a, b, l] of lp.back) all.push({from: `S_${a}`, to: `S_${b}`, kind: 'back', label: l, files: []});
  }
  for (const [a, b, l] of CROSS_LOOP_LINKS) all.push({from: `S_${a}`, to: `S_${b}`, kind: 'cross', label: l, files: []});
  for (const e of edges.values()) {
    const same = all.find((x) => x.from === e.from && x.to === e.to);
    if (same) same.files.push(...e.files);
    else all.push({...e, kind: 'data', label: ''});
  }
  const styles = [];
  all.forEach((e, idx) => {
    const worst = e.files.reduce((w, f) => (FILE_STATUS_RANK[f.status] > FILE_STATUS_RANK[w] ? f.status : w), 'ok');
    const one = e.files.length ? safeLabel(e.files[0].label) : '';
    const name = !e.files.length ? '' : e.files.length === 1 ? (one.length > 16 ? `${one.slice(0, 15)}…` : one) : `데이터 ${e.files.length}개`;
    const bad = ['broken', 'waiting', 'stale']
      .map((st) => {
        const n = e.files.filter((f) => f.status === st).length;
        return n ? `${FILE_STATUS_INFO[st].icon}${n}` : '';
      })
      .filter(Boolean)
      .join(' ');
    const text = [safeLabel(e.label), name ? `${name}${bad ? ` ${bad}` : ''}` : ''].filter(Boolean).join(' · ');
    const arrow = e.kind === 'chain' ? '==>' : e.kind === 'data' ? '-->' : '-.->';
    lines.push(text ? `  ${e.from} ${arrow}|"${text}"| ${e.to}` : `  ${e.from} ${arrow} ${e.to}`);
    if (worst !== 'ok' && DF_EDGE_STYLE[worst]) styles.push(`  linkStyle ${idx} ${DF_EDGE_STYLE[worst]}`);
    else if (e.kind === 'chain') styles.push(`  linkStyle ${idx} stroke:#1e3a8a,stroke-width:3px`);
  });
  lines.push(...styles);
  for (const s of model.stages) {
    lines.push(`  class ${s.nodeId} ${s.status === 'ok' ? 'sOk' : s.status}`);
    lines.push(`  click ${s.nodeId} call dfShow("${s.nodeId}")`);
  }
  for (const g of ['X_LOOP', 'X_MANUAL']) {
    if (!groups[g].length) continue;
    lines.push(`  class ${g} src`);
    lines.push(`  click ${g} call dfShow("${g}")`);
  }
  return lines.join('\n');
}
const fileNodeText = (f) => {
  const sub = [`${FILE_STATUS_INFO[f.status].icon} ${FILE_STATUS_INFO[f.status].label}`, f.ageText].filter(Boolean).join(' · ');
  return `${safeLabel(f.label)}<br/>(${safeLabel(f.short)})<br/>${safeLabel(sub)}`;
};
const stageNodeText = (s, otherDomain = false) => {
  const st = STATUS_INFO[s.status] || STATUS_INFO.ok;
  const memoLine = s.memoText ? `<br/>${s.memoText}` : '';
  return otherDomain
    ? `${safeLabel(`${s.code} ${s.title}`)}<br/>(${safeLabel(s.domainLabel)})${memoLine}`
    : `${safeLabel(`${s.code} ${s.title}`)}<br/>${safeLabel(`${s.mode} · ${st.icon} ${st.label}`)}${memoLine}`;
};

/** 한 화면(view)의 흐름도: 만드는 단계 → 데이터 → 쓰는 단계 (자기 단계로 돌아오는 화살표는 생략) */
export function renderDataFlowMermaid(model, view = DF_VIEWS[0]) {
  if (!view.domains) return renderDataFlowOverviewMermaid(model);
  const inView = (s) => !view.domains || view.domains.includes(s.domain);
  const coreStages = new Set(model.stages.filter(inView).map((s) => s.id));
  const files = model.files.filter((f) => [...f.producers, ...f.consumers].some((id) => coreStages.has(id)));
  const stageIds = new Set(coreStages);
  for (const f of files) for (const id of [...f.producers, ...f.consumers]) stageIds.add(id);
  // 루프 순서·되돌림·다른 루프와 연결(바깥 단계는 회색 상자로 같이 그린다)
  const viewLoops = (model.loops || []).filter((lp) => view.domains.includes(lp.id));
  const crossLinks = CROSS_LOOP_LINKS.filter(([a, b]) => coreStages.has(a) || coreStages.has(b));
  for (const [a, b] of crossLinks) { stageIds.add(a); stageIds.add(b); }
  const lines = ['flowchart LR', ...DF_CLASSDEFS];
  const domains = view.domains ? view.domains : Object.keys(DOMAIN_LABELS);
  for (const d of domains) {
    const ss = model.stages.filter((s) => s.domain === d && stageIds.has(s.id));
    if (!ss.length) continue;
    const loopName = (model.loops || []).find((lp) => lp.id === d)?.label;
    lines.push(`  subgraph G_${d}["${loopName ? `🔁 ${safeLabel(loopName)}` : DOMAIN_LABELS[d] || d}"]`);
    for (const s of ss) lines.push(`    ${s.nodeId}(["${stageNodeText(s)}"])`);
    lines.push('  end');
  }
  for (const s of model.stages.filter((x) => stageIds.has(x.id) && !domains.includes(x.domain))) {
    lines.push(`  ${s.nodeId}(["${stageNodeText(s, true)}"])`);
  }
  for (const f of files) lines.push(`  ${f.nodeId}[("${fileNodeText(f)}")]`);
  for (const lp of viewLoops) {
    lp.chain.forEach((id, i) => { if (i > 0) lines.push(`  S_${lp.chain[i - 1]} ==>|"루프 순서"| S_${id}`); });
    for (const [a, b, l] of lp.back) lines.push(`  S_${a} -.->|"${safeLabel(`되돌림: ${l}`)}"| S_${b}`);
  }
  for (const [a, b, l] of crossLinks) lines.push(`  S_${a} -.->|"${safeLabel(`다른 루프: ${l}`)}"| S_${b}`);
  for (const f of files) {
    for (const p of f.producers) if (stageIds.has(p)) lines.push(`  S_${p} --> ${f.nodeId}`);
    for (const c of f.consumers) if (stageIds.has(c) && !f.producers.includes(c)) lines.push(`  ${f.nodeId} --> S_${c}`);
  }
  // 이 루프 일을 하는 매일 새벽 루프 단계 묶음 → 누르면 매일 자동 루프 그림으로 간다
  const helpSteps = (model.loopSteps || []).filter((st) => st.stages.some((id) => coreStages.has(id)));
  if (helpSteps.length) {
    const failed = helpSteps.filter((st) => st.ok === false).length;
    lines.push(`  LH(["⏰ 매일 새벽 루프 ${helpSteps.length}단계가 이 루프 일을 함${failed ? ` · 🔴 실패 ${failed}` : ''}<br/>누르면 매일 자동 루프 그림"])`);
    for (const id of [...new Set(helpSteps.flatMap((st) => st.stages))].filter((x) => coreStages.has(x))) lines.push(`  LH -.-> S_${id}`);
    lines.push(`  class LH ${failed ? 'broken' : 'src'}`);
    lines.push('  click LH call dfShow("VIEW_loop")');
  }
  for (const s of model.stages.filter((x) => stageIds.has(x.id))) {
    const other = !domains.includes(s.domain);
    const cls = other ? 'sOther' : s.status === 'ok' ? 'sOk' : s.status;
    lines.push(`  class ${s.nodeId} ${cls}`);
    lines.push(`  click ${s.nodeId} call dfShow("${s.nodeId}")`);
  }
  for (const f of files) {
    lines.push(`  class ${f.nodeId} ${f.status === 'ok' ? 'fOk' : f.status}`);
    lines.push(`  click ${f.nodeId} call dfShow("${f.nodeId}")`);
  }
  return lines.join('\n');
}

/** 매일 자동 루프 그림의 묶음(시작 단계 이름으로 나눈다. 시작 단계가 바뀌어 없으면 앞 묶음에 붙는다). */
const LOOP_PHASES = Object.freeze([
  {from: 'codePull', label: '① 준비(최신 코드 받기)·유튜브 동기화'},
  {from: 'pillar1', label: '② 키워드·경쟁·스튜디오 수집'},
  {from: 'sheetOutcomes', label: '③ 성과 판정·정리·사례 수집'},
  {from: 'nextInput', label: '④ 기획 입력·지도·검사·저장'},
]);

/**
 * 매일 자동 루프(새벽 1시) 단위 흐름: 4묶음을 왼쪽→오른쪽으로 세우고, 묶음 안은 위→아래 순서.
 * 실선 = 실행 순서, 점선 = 그 단계가 만든 데이터. 계단처럼 늘어지지 않게 데이터 상자를 순서 줄에 끼워 넣는다.
 */
export function renderLoopMermaid(model) {
  const lines = ['flowchart LR', ...DF_CLASSDEFS];
  const fileByPath = new Map(model.files.map((f) => [f.path, f]));
  const phases = [];
  for (const st of model.loopSteps) {
    const ph = LOOP_PHASES.find((p) => p.from === st.key);
    if (ph || !phases.length) phases.push({label: (ph || LOOP_PHASES[0]).label, steps: []});
    phases.at(-1).steps.push(st);
  }
  const outNodes = [];
  phases.forEach((ph, pi) => {
    lines.push(`  subgraph LP${pi}["${ph.label} · ${ph.steps[0].order}~${ph.steps.at(-1).order}단계"]`);
    lines.push('    direction TB');
    let prev = '';
    if (pi === 0) {
      lines.push(`    L_START(["⏰ 매일 새벽 1시 자동 시작<br/>마지막 실행 ${safeLabel(model.loop.ageText || '기록 없음')}"])`);
      prev = 'L_START';
    }
    for (const st of ph.steps) {
      const mark = st.ok === null ? '⚪ 기록 없음' : st.ok === false ? `🔴 실패 — ${safeLabel(st.why)}` : st.skipped ? '⏭️ 건너뜀' : '🟢 성공';
      const owners = (st.stages || []).map((id) => model.stages.find((s) => s.id === id)?.code || id).join('·');
      lines.push(`    ${st.nodeId}["${st.order}. ${safeLabel(st.label)}(${safeLabel(st.key)})<br/>${mark}${owners ? ` · 단계 ${safeLabel(owners)}` : ''}"]`);
      if (prev) lines.push(`    ${prev} --> ${st.nodeId}`);
      prev = st.nodeId;
      const outs = st.outputs.map((p) => fileByPath.get(p)).filter(Boolean);
      if (!outs.length) continue;
      const oid = `O_${st.key}`;
      const worst = outs.reduce((w, f) => (FILE_STATUS_RANK[f.status] > FILE_STATUS_RANK[w] ? f.status : w), 'ok');
      lines.push(`    ${oid}[("${outs.map((f) => `${FILE_STATUS_INFO[f.status].icon} ${safeLabel(f.label)}`).join('<br/>')}")]`);
      lines.push(`    ${st.nodeId} -.-> ${oid}`);
      prev = oid;
      outNodes.push({id: oid, worst, target: outs.length === 1 ? outs[0].nodeId : st.nodeId});
    }
    lines.push('  end');
  });
  for (let i = 0; i < phases.length - 1; i += 1) lines.push(`  LP${i} --> LP${i + 1}`);
  lines.push('  class L_START src');
  for (const st of model.loopSteps) {
    lines.push(`  class ${st.nodeId} ${st.ok === false ? 'broken' : (st.ok === null || st.skipped) ? 'none' : 'sOk'}`);
    lines.push(`  click ${st.nodeId} call dfShow("${st.nodeId}")`);
  }
  for (const o of outNodes) {
    lines.push(`  class ${o.id} ${o.worst === 'ok' ? 'fOk' : o.worst}`);
    lines.push(`  click ${o.id} call dfShow("${o.target}")`);
  }
  return lines.join('\n');
}

const extractMermaidBody = (md) => {
  const m = String(md || '').match(/```mermaid\s*\r?\n([\s\S]*?)```/);
  return m ? m[1].trim() : '';
};

const escapeHtmlText = (s) => String(s || '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

/** 화면 표시용 쉬운 말 치환(원본 파일·데이터는 바꾸지 않는다, idea-2026-12-06-549c222122). */
export function easyUiText(text) {
  return String(text || '')
    .replace(/렌더 관문/g, '영상 만들기 전 검사')
    .replace(/지도 지문/g, '변경 확인값')
    .replace(/결정적 검사/g, '자동 코드 검사')
    .replace(/\bwiredIn\b/g, '연결된 위치')
    .replace(/폴백/g, '대체 방식')
    .replace(/\bpayload\b/gi, '전달 내용');
}

/**
 * 카드·할 일 항목에서 실제로 연결된 개별 출처(파일·논의·단계)만 추출한다(idea-2026-12-06-c60cb4580e).
 * 거대한 덩어리 파일(work-memos.json, idea-memo.md)은 빼고, 연결된 것이 없으면 빈 배열([])을 반환한다.
 */
export function extractSourceLinks(item, {discussionIds = [], stageCodes = {}} = {}) {
  if (!item || typeof item !== 'object') return [];
  const BULK = new Set(['knowledge/work-memos.json', 'knowledge/idea-memo.md']);
  const chunks = [
    item.detail, item.source, item.evidence, item.idea, item.trigger, item.status,
    item.text, item.fix, item.why,
    ...(Array.isArray(item.files) ? item.files : []),
  ].filter(Boolean).map((x) => String(x));
  const joined = chunks.join(' ');
  const out = [];
  const seen = new Set();
  const push = (kind, target, label) => {
    const k = `${kind}:${target}`;
    if (!target || seen.has(k)) return;
    seen.add(k);
    out.push({kind, target, label});
  };
  const fileRe = /(?:scripts|knowledge|data|\.githooks|\.claude|\.agents|videos)\/[A-Za-z0-9_./-]+\.(?:mjs|js|py|md|json|html|css|ps1)\b|\b(?:AGENTS\.md|CLAUDE\.md|package\.json)\b/g;
  const files = joined.match(fileRe) || [];
  for (const raw of files) {
    const p = raw.replace(/[),.;:'"]+$/, '');
    if (BULK.has(p)) continue;
    push('file', p, p.split('/').pop());
    if (out.filter((x) => x.kind === 'file').length >= 5) break;
  }
  const discList = Array.isArray(discussionIds) ? discussionIds : [];
  if (item.movedTo && (!discList.length || discList.includes(item.movedTo))) {
    push('disc', item.movedTo, '관련 논의 열기');
  }
  if (typeof item.target === 'string' && item.target.startsWith('disc:')) {
    push('disc', item.target.slice(5), '관련 논의 열기');
  }
  for (const id of discList) {
    if (id && joined.includes(id)) push('disc', id, '관련 논의 열기');
  }
  if (Array.isArray(item.stageIds)) {
    for (const sid of item.stageIds) {
      if (sid) push('stage', `S_${sid}`, `${stageCodes[sid] || sid} 단계`);
    }
  }
  return out;
}

/**
 * 한 줄 문장을 역할 배지([이전]/[바뀐 것]/[할 일]/[근거])와 핵심 숫자 강조 HTML로 바꾼다(idea-2026-12-06-549c222122).
 */
export function formatReadableLineHtml(text) {
  const raw = easyUiText(text);
  const escFn = (s) => String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
  const pillRules = [
    [/^(?:전|이전)\s*:\s*/, 'prev', '이전'],
    [/^(?:바뀐 것|후|변경|구현)\s*:\s*/, 'changed', '바뀐 것'],
    [/^(?:할 일|다음|해결|결정)\s*:\s*/, 'todo', '할 일'],
    [/^(?:이유|근거|실측)\s*:\s*/, 'why', '근거'],
  ];
  let prefix = '';
  let body = raw.trim();
  for (const [re, cls, label] of pillRules) {
    if (re.test(body)) {
      prefix = `<span class="ui-pill ${cls}">${label}</span> `;
      body = body.replace(re, '');
      break;
    }
  }
  const escaped = escFn(body);
  const highlighted = escaped.replace(
    /(^|[\s(·])((?:\d{1,3}(?:,\d{3})+|\d+(?:\.\d+)?)(?:\s*(?:개|건|편|회|명|일|시간|분|초|배|줄|종|장|px|%|KB|MB)|\/\d+))/g,
    '$1<strong class="ui-num">$2</strong>',
  );
  return prefix + highlighted;
}

const escapeScriptText = (s) => String(s || '').replace(/<\/script>/gi, '<\\/script>');

/**
 * 확장 프로그램 없이 브라우저에서 순서도 4종 + 접이식 마인드맵을
 * 탭으로 오가며 확대·축소해 볼 수 있는 독립 HTML 뷰어를 생성한다.
 */
/** 지도 화면 맨 위 판(접힘). 누르면 슬로건·원칙·안전선 표, 원본·검사 코드는 눌러서 미리보기. */
export function renderCharterBoardHtml(charter, check) {
  if (!charter) return '';
  const e = escapeHtmlText;
  const c = check?.counts || {code: 0, human: 0, gap: 0};
  const fileBtn = (w) => (w?.path ? `<button class="charter-file" data-path="${e(w.path)}">${e(w.path.split('/').pop())}</button>` : '');
  const draft = charter.mindmapSlogan?.status === 'agreed' ? '' : ' <span class="cb-draft">(초안 · 대표님 확인 전)</span>';
  const rows = (check?.lines || []).map((l) => {
    const howFull = (l.kind === 'code' ? (l.check.by || []).map(fileBtn).join('') : l.kind === 'human' ? formatReadableLineHtml(l.check.why) : formatReadableLineHtml(l.check.gap))
      + (l.kind === 'code' && l.check.gap ? `<br>⚠️ 일부 빈틈: ${formatReadableLineHtml(l.check.gap)}` : '') + (l.check.human ? `<br>👤 ${formatReadableLineHtml(l.check.human)}` : '');
    const needFold = (l.kind === 'human' || Boolean(l.check?.gap) || (l.check?.by || []).length > 2);
    const howHtml = needFold
      ? `<details class="ui-more"><summary>자세히 보기</summary><div style="margin-top:4px;line-height:1.55;">${howFull}</div></details>`
      : howFull;
    return `<tr><td>${e(l.n)}</td><td>${e(l.group)}</td><td><b>${e(l.name)}</b><br>${formatReadableLineHtml(l.line)} ${fileBtn(l.source)}</td><td>${e((l.stages || []).join(' · '))}</td><td>${CHARTER_KIND_INFO[l.kind].icon} ${howHtml}</td></tr>`;
  }).join('');
  const warn = check?.problems?.length ? ` · ⚠️ 대장 어긋남 ${check.problems.length}` : '';
  return `<details class="charter-board" id="charter-board"><summary>🧭 지키는 것 — 채널 슬로건 · 마인드맵 슬로건 · 고정 안전선 ${(check?.lines || []).length}개 (✅ 검사 코드 ${c.code} · 👤 사람 판단 ${c.human} · ❌ 빈틈 ${c.gap}${c.partial ? ` · ⚠️ 일부만 막음 ${c.partial}` : ''}${warn})</summary><div class="cb-body">`
    + `<div class="cb-slogan"><b>채널 슬로건</b> ${e(charter.channelSlogan?.text)} ${fileBtn(charter.channelSlogan?.source)}</div>`
    + `<div class="cb-slogan"><b>채널 원칙</b> ${(charter.channelPrinciples || []).map((p) => `${e(p.n)}. ${e(p.text)}`).join(' · ')}</div>`
    + (charter.mindmapSlogan?.text ? `<div class="cb-slogan"><b>마인드맵 슬로건</b>${draft} ${e(charter.mindmapSlogan.text)}</div>` : '')
    + (charter.mindmapPrinciples?.length ? `<div class="cb-slogan"><b>마인드맵 원칙</b> ${charter.mindmapPrinciples.map((p) => `${e(p.n)}. ${e(p.text)}`).join(' · ')}</div>` : '')
    + `<table><tr><th>번호</th><th>갈래</th><th>안전선</th><th>지키는 단계</th><th>어떻게 지키나</th></tr>${rows}</table>`
    + (charter.freeZone?.length ? `<div class="cb-slogan"><b>자유 영역(고정 금지)</b> ${charter.freeZone.map(e).join(' · ')}</div>` : '')
    + (charter.sloganLinks?.length ? `<div class="cb-slogan"><b>슬로건 연결 고리</b> ${charter.sloganLinks.map((sl) => `${e(sl.line)} [${e((sl.stages || []).join(' · '))}] ${(sl.refs || []).map(fileBtn).join('')}`).join(' / ')}</div>` : '')
    + (check?.repairRules?.length ? `<div class="cb-slogan"><b>수리 기록 규칙 ${check.repairRules.length}개</b> ${check.repairRules.map((rr) => `${e(rr.n)} ${e(rr.name)}(${rr.check?.deterministic === false ? '👤' : '✅'})`).join(' · ')}</div>` : '')
    + (check?.workRules?.length ? `<div class="cb-slogan"><b>작업·기록 규칙 ${check.workRules.length}개</b> ${check.workRules.map((wr) => `${e(wr.n)} ${e(wr.name)}(${wr.check?.deterministic === false ? '👤' : '✅'})`).join(' · ')}</div>` : '')
    + '</div></details>';
}

export function renderViewerHtml(state) {
  const flowTabs = [
    {id: 'overview', label: '00. 전체 큰 그림', code: extractMermaidBody(renderMermaidOverview(state))},
    {id: 'youtube', label: '01. 유튜브 상세', code: extractMermaidBody(renderMermaidYoutube(state))},
    {id: 'blog', label: '02. 블로그(가전·영어)·커뮤니티', code: extractMermaidBody(renderMermaidBlogCommunity(state))},
    {id: 'refs', label: '03. 규칙·스킬·참고자료', code: extractMermaidBody(renderMermaidRulesRefs(state))},
    {id: 'synergy', label: '04. 키워드·경쟁·시너지', code: extractMermaidBody(renderMermaidResearchSynergy(state))},
  ];
  const dfModel = buildDataFlowModel(state);
  // anchor: 그림이 화면보다 클 때 처음 보기에서 왼쪽에 둘 상자(그 루프의 첫 단계·매일 루프 시작)
  const dfViews = [
    ...DF_VIEWS.map((v) => ({...v, anchor: `S_${(WORKFLOW_LOOPS.find((lp) => lp.id === v.id) || WORKFLOW_LOOPS[0]).chain[0]}`, code: renderDataFlowMermaid(dfModel, v)})),
    {id: 'loop', label: '⏰ 매일 자동 루프(새벽 1시)', anchor: 'L_START', code: renderLoopMermaid(dfModel)},
  ];
  const FLOW_ANCHORS = {overview: 'Y1', youtube: 'Y1', blog: 'B1'};
  const fixList = buildFixList(state, dfModel);
  // 마인드맵·카드의 짧은 파일 이름·스킬 이름을 눌러도 미리보기가 열리게 하는 찾아보기 표
  const fileIndex = {};
  for (const [p, sn] of Object.entries(buildShortNames(collectKnownPaths()))) {
    if (sn.includes('.') || sn.includes('/') || sn.length >= 6) fileIndex[sn] = p;
  }
  for (const st of WORKFLOW_STAGES) for (const k of st.skills) fileIndex[k.label] = k.path;
  const todoChip = (key, icon, label) => `<button class="todo-chip ${key}${fixList[key].length ? ' has' : ''}" data-todo="${key}">${icon} ${label} ${fixList[key].length}</button>`;
  const ideaMemos = Array.isArray(state.ideaMemos) ? state.ideaMemos : [];
  const workMemoItems = Array.isArray(state.workMemos?.items) ? state.workMemos.items : [];
  const workMemoByStage = openMemosByStage(state.workMemos);
  const pendingMemoCount = ideaMemos.filter((m) => m.pending).length + openWorkMemos(state.workMemos).length; // 아이디어 대기 + 열린 버그·기능·테스트
  const mindmapBody = escapeScriptText(renderMindmap(state).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trim());
  const synergyMindmapBody = escapeScriptText(renderResearchSynergyMindmap(state).trim());
  const discussions = Array.isArray(state.discussions) ? state.discussions : [];
  const defaultTab = discussions.length > 0 ? 'discussion' : 'synergy';
  const sloganByStage = charterSloganLinksByStage(state.charterCheck);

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
        items: state.stageStates.get(s.id)?.items || [],
        memoText: memoBadgeText(workMemoByStage[s.id]),
        sloganLinks: sloganByStage.get(s.id) || [],
        repairs: state.repairsByStage?.get?.(s.id) || {own: [], linked: []},
        recentCommits: state.stageGitHistory?.get?.(s.id) || [],
        unrecordedRecovery: (state.unrecordedRecoveries || []).find((u) => u.stageId === s.id) || null,
      };
    }),
    refs: [...state.connectedRefs, ...state.pendingRefs, ...state.disconnectedRefs],
    dataFlow: dfModel,
    // 지금 할 일 줄마다 코멘트 열쇠·코멘트(메모함과 같은 방식, 2026-12-05). 최근 결정은 논의 화면에 코멘트가 있어 뺀다.
    fix: Object.fromEntries(Object.entries(fixList).map(([bucket, list]) => [bucket, bucket === 'recent' ? list : list.map((x) => {
      const key = todoKeyOf(bucket, x);
      return {...x, key, comments: withCommentLocks(commentsOf(state.workMemos?.todoComments?.[key]))};
    })])),
    statusInfo: STATUS_INFO,
    fileStatusInfo: FILE_STATUS_INFO,
    modeKinds: MODE_KINDS,
    fileIndex,
    dormantScripts: state.dormantScripts,
    blogUnusedData: state.blogUnusedData,
    dataMapAudit: state.dataMapAudit,
    ideaMemos: ideaMemos.map((m) => {
      const key = ideaKeyOf(m);
      return {...m, key, ownerLock: ownerIdeaLockReason(m), comments: withCommentLocks(commentsOf(state.workMemos?.ideaComments?.[key]), {closed: !m.pending})};
    }),
    workMemos: {routes: WORK_MEMO_ROUTES, siteCodes: state.siteCodes || [], items: workMemoItems.map((w) => ({...w, ...(w.kind === 'code' ? {codeInfo: describeSiteCode(w.detail)} : {}), ownerLock: w.kind === 'code' ? ownerCodeLockReason(w) : ownerBugLockReason(w), comments: withCommentLocks(commentsOf(w), {closed: w.status !== 'open'})})), stageCodes: Object.fromEntries(WORKFLOW_STAGES.map((st) => [st.id, st.code])), stageTitles: Object.fromEntries(WORKFLOW_STAGES.map((st) => [st.id, String(st.title || '').split(' (')[0]])), today: kstDayOf(new Date(state.nowIso || Date.now()))},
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
      comments: discussionThreadsForView(d), // 줄마다 {targetText, comments[]}: 메모함과 같은 방식(2026-12-05)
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
    .pz-view { height: calc(100vh - 300px); min-height: 420px; overflow: hidden; cursor: grab; border: 1px solid #e2e8f0; border-radius: 8px; background: #fcfcfd; user-select: none; }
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
    .df-prob { border: 1px solid #feb2b2; background: #fff5f5; border-radius: 6px; padding: 3px 8px; font-size: 12px; cursor: pointer; }
    .df-prob.stale { border-color: #fbd38d; background: #fffaf0; }
    .df-prob.unused { border-color: #cbd5e1; background: #f8fafc; }
    .df-sec { margin: 10px 0 4px; font-weight: 700; color: #0f172a; }
    .df-box ul { margin: 2px 0 6px 18px; padding: 0; }
    .df-box li { margin: 2px 0; }
    .df-link { color: #2563eb; cursor: pointer; text-decoration: underline; }
    .df-sub { color: #475569; font-size: 12px; margin-top: 2px; }
    .df-raw { font-family: Consolas, monospace; font-size: 11px; color: #64748b; word-break: break-all; margin-top: 2px; }
    .df-pill.waiting { background: #f5f3ff; border-color: #c4b5fd; }
    .charter-board { width: 100%; font-size: 12.5px; color: #1f2937; background: #fffbeb; border: 1px solid #fcd34d; border-radius: 8px; padding: 4px 10px; box-sizing: border-box; }
    .charter-board > summary { cursor: pointer; font-weight: 700; color: #78350f; }
    .activity-board { width: 100%; font-size: 12.5px; color: #1f2937; background: #f0f9ff; border: 1px solid #7dd3fc; border-radius: 8px; padding: 4px 10px; box-sizing: border-box; }
    .activity-board > summary { cursor: pointer; font-weight: 700; color: #075985; }
    .activity-board ul { max-height: 40vh; overflow: auto; margin: 6px 0; padding-left: 18px; line-height: 1.5; }
    .activity-board .act-pc { color: #0369a1; font-weight: 600; }
    .activity-board .act-stage { background: #e0f2fe; border-radius: 4px; padding: 0 4px; }
    .pc-setup-table { border-collapse: collapse; margin: 6px 0; }
    .pc-setup-table th, .pc-setup-table td { border: 1px solid #bae6fd; padding: 2px 8px; text-align: center; }
    .pc-setup-table td:first-child { text-align: left; }
    .charter-board .cb-body { max-height: 55vh; overflow: auto; padding: 6px 0; line-height: 1.55; }
    .charter-board .cb-slogan { margin: 4px 0; }
    .charter-board .cb-draft { color: #b45309; font-weight: 700; }
    .charter-board table { border-collapse: collapse; width: 100%; margin-top: 6px; }
    .charter-board td, .charter-board th { border-top: 1px solid #fde68a; padding: 3px 6px; vertical-align: top; text-align: left; }
    .charter-board .charter-file { border: 0; background: #fef3c7; border-radius: 4px; padding: 0 4px; margin: 1px; cursor: pointer; font-size: 11.5px; }
    .todo-strip { width: 100%; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
    .todo-title { font-size: 12px; color: #cbd5e1; font-weight: 700; margin-right: 2px; }
    .todo-chip { border: 1px solid #334155; background: #1e293b; color: #94a3b8; border-radius: 999px; padding: 4px 11px; font-size: 12px; cursor: pointer; }
    .todo-chip:hover { border-color: #93c5fd; }
    .todo-chip.has { color: #fff; font-weight: 700; }
    .todo-chip.broken.has { background: #991b1b; border-color: #f87171; }
    .todo-chip.waiting.has { background: #5b21b6; border-color: #a78bfa; }
    .todo-chip.stale.has { background: #9a3412; border-color: #fb923c; }
    .todo-chip.cleanup.has { background: #334155; border-color: #94a3b8; }
    .todo-chip.recent.has { background: #1e3a8a; border-color: #93c5fd; }
    .todo-chip.memo.has { background: #0f766e; border-color: #5eead4; }
    .memo-item { border: 1px solid #e2e8f0; border-left: 4px solid #0d9488; border-radius: 7px; padding: 9px 11px; margin-bottom: 8px; cursor: pointer; background: #fff; }
    .memo-item:hover { border-color: #5eead4; background: #f0fdfa; }
    .memo-item.done { border-left-color: #94a3b8; background: #f8fafc; }
    .memo-tabs { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; padding-bottom: 8px; border-bottom: 1px solid #e2e8f0; }
    .memo-tab { border: 1px solid #cbd5e1; background: #fff; color: #0f172a; padding: 6px 11px; border-radius: 999px; cursor: pointer; font-size: 12.5px; font-weight: 700; }
    .memo-tab:hover { background: #f0fdfa; border-color: #5eead4; }
    .memo-tab.active { background: #0f766e; color: #fff; border-color: #0f766e; }
    .memo-item.work.bug { border-left-color: #dc2626; }
    .memo-item.work.feature { border-left-color: #7c3aed; }
    .memo-item.work.test { border-left-color: #0284c7; }
    .memo-item.work.code { border-left-color: #d97706; }
    .site-codes-wrap { overflow-x: auto; margin-bottom: 6px; }
    .f-table.site-codes-table th { width: auto; white-space: nowrap; }
    .f-table.site-codes-table td.site-code-value { white-space: nowrap; word-break: normal; font-family: ui-monospace, Consolas, monospace; }
    .memo-item.work.done { border-left-color: #94a3b8; }
    .memo-cmt { border: 1px solid #e2e8f0; border-radius: 7px; padding: 6px 9px; margin-bottom: 6px; background: #fff; }
    .memo-cmt.owner { border-left: 4px solid #0d9488; background: #f0fdfa; }
    .memo-cmt.ai { border-left: 4px solid #64748b; }
    .memo-cmt-head { font-size: 11.5px; color: #64748b; margin-bottom: 2px; }
    .memo-cmt-body { font-size: 13px; line-height: 1.6; white-space: pre-wrap; word-break: break-word; color: #0f172a; }
    .memo-badge { font-size: 11px; font-weight: 700; margin-left: 4px; padding: 0 5px; border-radius: 999px; background: #f1f5f9; border: 1px solid #cbd5e1; color: #334155; white-space: nowrap; }
    .memo-filter-bar { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; align-items: center; }
    .memo-filter-select, .memo-filter-search { border: 1px solid #cbd5e1; border-radius: 7px; padding: 6px 8px; font-size: 12.5px; background: #fff; color: #0f172a; }
    .memo-filter-search { flex: 1 1 160px; min-width: 140px; }
    .memo-kind-tag { font-size: 11px; font-weight: 700; margin-right: 5px; padding: 1px 6px; border-radius: 999px; background: #f1f5f9; color: #334155; white-space: nowrap; }
    .memo-full-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 14px; font-size: 13.5px; line-height: 1.75; white-space: pre-wrap; word-break: break-word; color: #0f172a; }
    .todo-item { border: 1px solid #e2e8f0; border-left: 4px solid #94a3b8; border-radius: 6px; padding: 8px 10px; margin-bottom: 8px; }
    .todo-item.broken { border-left-color: #dc2626; }
    .todo-item.waiting { border-left-color: #7c3aed; }
    .todo-item.stale { border-left-color: #ea580c; }
    .todo-item.recent { border-left-color: #2563eb; }
    .card.waiting { border-left-color: #7c3aed; background: #f5f3ff; }
    .card-issue { font-size: 12px; margin: 4px 0; padding: 4px 6px; border-radius: 4px; background: rgba(255,255,255,0.7); }
    .card-head[data-df-open]:hover { text-decoration: underline; }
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
    .card-slogan { font-size: 11.5px; color: #78350f; background: #fffbeb; border: 1px solid #fde68a; border-radius: 5px; padding: 4px 6px; margin: 4px 0; line-height: 1.4; }
    .ui-pill { display: inline-block; font-size: 11px; font-weight: 700; border-radius: 999px; padding: 1px 8px; vertical-align: middle; }
    .ui-pill.prev { background: #f1f5f9; color: #475569; border: 1px solid #cbd5e1; }
    .ui-pill.changed { background: #dcfce7; color: #166534; border: 1px solid #86efac; }
    .ui-pill.todo { background: #fef3c7; color: #92400e; border: 1px solid #fcd34d; }
    .ui-pill.why { background: #e0f2fe; color: #075985; border: 1px solid #7dd3fc; }
    .ui-pill.owner { background: #f3e8ff; color: #6b21a8; border: 1px solid #d8b4fe; }
    .ui-pill.ai { background: #dbeafe; color: #1e40af; border: 1px solid #93c5fd; }
    .ui-num { color: #0f172a; font-weight: 800; background: #fef9c3; padding: 0 3px; border-radius: 3px; }
    .ui-summary-card { background: #f8fafc; border: 1px solid #cbd5e1; border-left: 4px solid #0d9488; border-radius: 8px; padding: 10px 13px; margin-bottom: 10px; line-height: 1.65; font-size: 13px; }
    .ui-more { margin-top: 6px; border: 1px solid #e2e8f0; border-radius: 7px; padding: 5px 9px; background: #f8fafc; }
    .ui-more > summary { cursor: pointer; font-weight: 700; font-size: 12px; color: #0f766e; list-style: none; }
    .ui-more[open] > summary { margin-bottom: 6px; padding-bottom: 4px; border-bottom: 1px dashed #cbd5e1; }
    .ui-source-links { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; padding-top: 6px; border-top: 1px dashed #cbd5e1; align-items: center; }
    .memo-full-box, .todo-item { line-height: 1.65; }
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
    /* 읽기 쉽게(2026-12-05 사용자: 빽빽해서 읽기 힘듦): 한 줄에 한 칸, 글자 키우고 줄 간격·항목 간격 넓힘, 줄바꿈 살림 */
    .disc-detail-grid { grid-template-columns: 1fr; gap: 12px; }
    .disc-detail-grid .disc-box { font-size: 14px; line-height: 1.75; padding: 14px 18px; background: #fff; }
    .disc-detail-grid .disc-box h4 { font-size: 15px; margin-bottom: 10px; padding-bottom: 6px; border-bottom: 1px solid #e2e8f0; }
    .disc-detail-grid .cmt-row { margin-bottom: 10px !important; }
    .disc-detail-grid .cmt-text { white-space: pre-line; max-width: 75em; }
    .easy-tag { display: inline-block; font-size: 12px; font-weight: 700; color: #166534; background: #dcfce7; border-radius: 999px; padding: 0 8px; margin-right: 4px; }
    .disc-applied-toggle { border: 1px dashed #94a3b8; background: #fff; border-radius: 8px; padding: 6px 12px; cursor: pointer; font-size: 12.5px; color: #334155; }
    .disc-applied-wrap { display: flex; flex-wrap: wrap; gap: 6px; width: 100%; }
    .disc-applied-wrap .disc-pill { padding: 4px 9px; max-width: 300px; }
    .disc-applied-wrap .disc-pill-title { font-size: 12px; font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .disc-applied-wrap .disc-pill-meta { font-size: 10.5px; }
    .code-desc { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px 14px; margin-bottom: 10px; font-size: 13.5px; line-height: 1.7; color: #1e293b; }
    .code-desc-head { font-weight: 700; margin-bottom: 6px; }
    .code-desc-head span { font-weight: 400; color: #64748b; font-size: 12px; }
    .code-desc-line { padding-left: 2px; }
    .code-body { white-space: pre-wrap; font-size: 12px; line-height: 1.55; background: #f8fafc; padding: 10px; border-radius: 6px; }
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
    #net-svg { display: block; background: #fcfcfd; }
    @media (max-width: 1280px) { .board { grid-template-columns: repeat(3, minmax(220px, 1fr)); } }
    @media (max-width: 960px) { .board { grid-template-columns: repeat(2, 1fr); } .disc-detail-grid { grid-template-columns: 1fr; } .drawer.open { width: 360px; } }
  </style>
  <script src="https://cdn.jsdelivr.net/npm/mermaid@11/dist/mermaid.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/marked/marked.min.js"></script>
  <script>window.markmap = { autoLoader: { manual: true } };</script>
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
      <a class="badge" id="back-to-dashboard" href="/" style="font-weight:800;text-decoration:none;">📊 대시보드로</a>
      <button class="badge" id="btn-wf-remote-pull" type="button" style="cursor:pointer;font-weight:800;background:#1e3a8a;color:#fff;border:1px solid #3b82f6;">🔄 다른 PC 내용 받기</button>
      <span class="badge">문제 수정 ${state.lastRepairAt || state.generatedAt} · 상태 확인 ${state.lastStatusChangeAt || state.generatedAt} · 작업 단계 ${state.counts.stagesTotal}개 · 데이터 파일 ${dfModel.counts.files}개 · 매일 루프 ${dfModel.counts.loopSteps}단계</span>
      <span class="badge">그림: 휠=확대·축소 · 끌기=이동 · 두 번 누르기=처음 보기로</span>
    </div>
    ${renderCharterBoardHtml(state.charter, state.charterCheck)}
    ${renderActivityHtml(state.activities, {hours: ACTIVITY_HOURS, codeOf: (id) => WORKFLOW_STAGES.find((x) => x.id === id)?.code || id})}
    ${renderSetupHtml(state.pcSetupStatuses, state.pcSetupItems)}
    <div class="todo-strip">
      <span class="todo-title">지금 할 일</span>
      ${todoChip('broken', '🔴', '고칠 것(AI)')}
      ${todoChip('waiting', '⏸️', '대표님 확인')}
      ${todoChip('stale', '🟠', '점검(AI)')}
      ${todoChip('cleanup', '🧹', '정리 후보')}
      ${todoChip('recent', '🆕', '최근 7일 결정')}
      <button class="todo-chip memo${pendingMemoCount ? ' has' : ''}" id="todo-memo-chip" data-memo-open="everything">📝 메모함 ${pendingMemoCount}</button>
    </div>
  </header>
  <div class="workspace">
    <main>
      <section class="panel${defaultTab === 'discussion' ? ' active' : ''}" id="panel-discussion">
        <div class="disc-banner">
          <b>큰 변경을 결정하기 전에 쉬운 설명과 그림으로 먼저 확인하는 곳입니다.</b> (합의가 끝나면 본 지도로 옮겨집니다.)<br>논의 대화 순서: <b>① 반박 → ② 검증 → ③ 나갈 방향 → ④ 결론 기록</b> (12/19 대표님)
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
          <b>데이터 파일 ${dfModel.counts.files}개</b>
          <span class="df-pill ok">🟢 정상 ${dfModel.counts.filesOk}</span>
          <span class="df-pill broken">🔴 고장·수집 실패 ${dfModel.counts.filesBroken}</span>
          <span class="df-pill stale">🟠 점검 ${dfModel.counts.filesStale}</span>
          <span class="df-pill waiting">⏸️ 멈춤 영향 ${dfModel.counts.filesWaiting}</span>
          <span class="df-pill none">⚪ 아직 없음 ${dfModel.counts.filesNone}</span>
          <span class="df-help">읽는 법: 둥근 상자 = 작업 단계(⚙️ 자동 · 🤖 AI 작업 · 🙋 대표님 승인·선택), 원통 = 데이터 파일. <b>굵은 화살표 = 루프 순서</b>, 점선 = 되돌림·다른 루프와 연결, 가는 화살표 = 데이터가 만들어져 쓰이는 길. 색: 초록 정상 · 주황 점검 · 보라 대표님 확인 대기 · 빨강 고장 · 회색 다른 루프. 상자를 누르면 오른쪽에 설명·누가 할 일·고칠 곳·정책·관련 논의와 "그 루프 그림으로 보기"가 나옵니다. "전체"는 루프 다섯 개와 그 사이 데이터의 큰 줄기(화살표 글씨 = 데이터 이름이나 개수, 화살표 색 = 그중 가장 나쁜 상태), 🔁 루프 이름 버튼은 그 루프의 순서와 데이터 하나하나, "⏰ 매일 자동 루프"는 새벽 1시 루프의 단계별 결과와 그 일이 속한 작업 단계입니다.</span>
        </div>
        <div class="subbar">
          ${dfViews.map((v, idx) => `<button class="dfbtn subbtn${idx === 0 ? ' active' : ''}" data-dfview="${v.id}">${v.label}</button>`).join('')}
        </div>
        ${dfViews.map((v, idx) => `<div class="df-slot pz-view${idx === 0 ? ' active' : ''}" id="df-${v.id}" data-anchor="${v.anchor}"${v.id === 'loop' ? ' data-anchor-y="0.2"' : ''}><div class="zoom-wrap"><pre class="mermaid">${escapeHtmlText(v.code)}</pre></div></div>`).join('\n        ')}
      </section>
      <section class="panel" id="panel-flow">
        <div class="subbar">
          ${flowTabs.map((t, idx) => `<button class="subbtn${idx === 0 ? ' active' : ''}" data-flow="${t.id}">${t.label}</button>`).join('')}
        </div>
        ${flowTabs.map((t, idx) => `<div class="flow-slot pz-view${idx === 0 ? ' active' : ''}" id="flow-${t.id}"${FLOW_ANCHORS[t.id] ? ` data-anchor="${FLOW_ANCHORS[t.id]}"` : ''}><div class="zoom-wrap"><pre class="mermaid">${escapeHtmlText(t.code)}</pre></div></div>`).join('\n        ')}
      </section>
      <section class="panel" id="panel-network">
        <div class="net-wrap">
          <div style="font-size:12px;color:#475569;">왼쪽 데이터 → 가운데 작업 단계(⚙️ 자동 · 🤖 AI · 🙋 대표님) → 오른쪽 규칙·스킬. 상자를 누르면 연결된 선이 파랗게 강조되고 오른쪽에 설명이 열립니다. 색: 빨강 고장 · 보라 대표님 확인 대기 · 주황 점검.</div>
          <div class="pz-view" id="net-view"><div class="zoom-wrap"><svg id="net-svg"></svg></div></div>
        </div>
      </section>
    </main>
    <aside class="drawer" id="preview-drawer">
      <div class="drawer-head">
        <span id="drawer-title" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">파일 미리보기</span>
        <span style="display:flex;gap:6px;flex-shrink:0;"><button class="btn" id="drawer-back" style="display:none" title="앞에 보던 화면으로">← 뒤로</button><button class="btn" id="drawer-close">닫기</button></span>
      </div>
      <div class="drawer-body" id="drawer-body">항목을 누르면 내용이 여기에 표시됩니다.</div>
    </aside>
  </div>
  <script>
    const DATA = ${payload};
    mermaid.initialize({ startOnLoad: false, securityLevel: 'loose', theme: 'default', maxTextSize: 300000, maxEdges: 3000 });
    // 칸 폭이 0일 때(휴대폰 폭에서 서랍이 화면을 다 덮을 때) 그리면 머메이드·마크맵이 translate(NaN) 오류를 낸다 → 폭이 생긴 뒤 그린다(bug-20261214-7)
    const whenWide = (box, fn) => {
      if (!box || box.clientWidth || !window.ResizeObserver) return fn();
      const ro = new ResizeObserver(() => { if (box.clientWidth) { ro.disconnect(); fn(); } });
      ro.observe(box);
    };
    const runMermaid = (slot) => {
      if (slot.dataset.waitWidth) return;
      slot.dataset.waitWidth = '1';
      whenWide(slot.closest('.pz-view') || slot.parentElement, () => { delete slot.dataset.waitWidth; if (!slot.hasAttribute('data-processed')) mermaid.run({ nodes: [slot] }).then(() => afterDiagramRender(slot)); });
    };
    const MM = window.markmap && window.markmap.autoLoader;
    if (MM && MM.manual) Promise.resolve(MM.ready).then(() => document.querySelectorAll('.markmap').forEach((el) => whenWide(el, () => MM.render(el))));
    const renderActiveFlow = () => {
      requestAnimationFrame(() => {
        const activeSlot = document.querySelector('#panel-flow .flow-slot.active pre.mermaid:not([data-processed])');
        if (activeSlot) runMermaid(activeSlot);
      });
    };
    // 머메이드 그림을 실제 크기로 고정한 뒤 처음 보기로 맞춘다(다 들어가면 전체, 크면 글씨가 읽히는 크기로 왼쪽 위부터)
    const afterDiagramRender = (pre) => {
      document.querySelectorAll('.pz-view svg').forEach((g) => { const vb = g.viewBox && g.viewBox.baseVal; if (vb && vb.width && g.id !== 'net-svg') { g.removeAttribute('width'); g.style.width = vb.width + 'px'; g.style.height = vb.height + 'px'; } });
      const vp = pre && pre.closest('.pz-view');
      if (vp && vp.fitView) vp.fitView();
    };
    // 마우스 조작: 휠=확대·축소(커서 기준), 끌기=이동, 두 번 누르기=처음 보기로
    const START_SCALE = 0.6; // allow-literal: 처음 보기 최소 배율(이보다 작으면 글씨를 못 읽는다, 2026-12-04 대표님: 한 화면에 다 안 보여도 됨)
    const attachPanZoom = (vp) => {
      const inner = vp.querySelector('.zoom-wrap');
      if (!inner) return;
      let s = 1, x = 0, y = 0, drag = null, moved = false;
      const apply = () => { inner.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')'; };
      const fit = () => {
        const svg = inner.querySelector('svg');
        // 위쪽 띠 높이가 화면마다 달라서, 그림 칸이 화면 아래 끝까지만 차도록 높이를 맞춘다
        const top = vp.getBoundingClientRect().top + window.scrollY;
        if (top > 0) vp.style.height = Math.max(420, window.innerHeight - top - 12) + 'px';
        const vw = vp.clientWidth, vh = vp.clientHeight;
        if (!svg || !vw || !vh) return false;
        const w = parseFloat(svg.style.width) || parseFloat(svg.getAttribute('width')) || 0;
        const h = parseFloat(svg.style.height) || parseFloat(svg.getAttribute('height')) || 0;
        if (!w || !h) return false;
        const whole = Math.min(1, (vw - 16) / w, (vh - 16) / h);
        s = Math.max(whole, START_SCALE);
        x = w * s <= vw - 16 ? (vw - w * s) / 2 : 8;
        y = h * s <= vh - 16 ? (vh - h * s) / 2 : 8;
        // 그림이 화면보다 크면 루프의 첫 상자(data-anchor)를 왼쪽 1/4·세로 가운데에 둔다(왼쪽 위가 빈 그림이 있어서)
        const anchorId = vp.dataset.anchor;
        const node = anchorId && whole < s ? [...svg.querySelectorAll('g.node')].find((g) => (g.id || '').indexOf('-flowchart-' + anchorId + '-') >= 0) : null;
        const sr = svg.getBoundingClientRect();
        if (node && sr.width > 0) {
          const nr = node.getBoundingClientRect();
          const cur = sr.width / w;
          const nx = (nr.left - sr.left + nr.width / 2) / cur, ny = (nr.top - sr.top + nr.height / 2) / cur;
          // 왼쪽·위 끝에 맞춰도 첫 상자가 보이면 끝에 맞추고(잘리는 곳 없게), 안 보일 때만 첫 상자 쪽으로 옮긴다
          if (w * s > vw - 16 && nx * s + 8 > vw * 0.6) x = Math.max(vw - w * s - 8, Math.min(8, vw * 0.25 - nx * s));
          const ay = parseFloat(vp.dataset.anchorY || '0.5');
          if (h * s > vh - 16 && ny * s + 8 > vh * 0.8) y = Math.max(vh - h * s - 8, Math.min(8, vh * ay - ny * s));
        }
        apply();
        vp.dataset.fitted = '1';
        return true;
      };
      vp.fitView = fit;
      vp.addEventListener('wheel', (e) => {
        e.preventDefault();
        const r = vp.getBoundingClientRect();
        const mx = e.clientX - r.left, my = e.clientY - r.top;
        const ns = Math.min(4, Math.max(0.04, s * (e.deltaY < 0 ? 1.12 : 1 / 1.12)));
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
      vp.addEventListener('dblclick', fit);
    };
    document.querySelectorAll('.pz-view').forEach(attachPanZoom);
    const renderActiveDataFlow = () => {
      requestAnimationFrame(() => {
        const slot = document.querySelector('#panel-dataflow .df-slot.active pre.mermaid:not([data-processed])');
        if (slot) runMermaid(slot);
      });
    };

    const esc = (s) => String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
    ${easyUiText.toString()}
    ${extractSourceLinks.toString()}
    ${formatReadableLineHtml.toString()}
    const DISC_IDS_ALL = (DATA.discussions || []).map((d) => d.id);
    const STAGE_CODE_MAP = Object.fromEntries((DATA.stages || []).map((s) => [s.id, s.code || s.id]));
    const renderSourceLinksHtml = (item, skipStage) => {
      let links = extractSourceLinks(item, {discussionIds: DISC_IDS_ALL, stageCodes: STAGE_CODE_MAP});
      if (skipStage) links = links.filter((l) => l.kind !== 'stage');
      if (!links.length) return '';
      return '<div class="ui-source-links"><span class="df-sub" style="margin:0;">원본 보기:</span>' + links.map((l) => {
        if (l.kind === 'file') return '<button class="btn-light" data-open="' + esc(l.target) + '">📄 ' + esc(l.label) + '</button>';
        if (l.kind === 'disc') return '<button class="btn-light" data-disc-open="' + esc(l.target) + '">💬 ' + esc(l.label) + '</button>';
        return '<button class="btn-light" data-df="' + esc(l.target) + '">🧭 ' + esc(l.label) + '</button>';
      }).join('') + '</div>';
    };
    const rolePillHtml = (who) => (who === '대표님' ? '<span class="ui-pill owner">대표님 할 일</span>' : '<span class="ui-pill ai">AI 할 일</span>');
    const drawer = document.getElementById('preview-drawer');
    const drawerTitle = document.getElementById('drawer-title');
    const drawerBody = document.getElementById('drawer-body');
    // 옆 창 뒤로가기(2026-12-05 사용자: 뒤로가기가 없어 다시 찾아 들어가야 했다). 앞 화면의 요소를 그대로 옮겨 두어 누름 동작도 살아 있다.
    const drawerStack = [];
    const drawerBackBtn = document.getElementById('drawer-back');
    const updateDrawerBack = () => { drawerBackBtn.style.display = drawerStack.length ? '' : 'none'; };
    function drawerPush() {
      if (!drawer.classList.contains('open') || !drawerBody.firstChild) return;
      const frag = document.createDocumentFragment();
      while (drawerBody.firstChild) frag.appendChild(drawerBody.firstChild);
      drawerStack.push({title: drawerTitle.textContent, frag, scroll: drawerBody.scrollTop});
      if (drawerStack.length > 30) drawerStack.shift();
      updateDrawerBack();
    }
    drawerBackBtn.onclick = () => {
      const prev = drawerStack.pop();
      if (!prev) return;
      drawerBody.innerHTML = '';
      drawerBody.appendChild(prev.frag);
      drawerTitle.textContent = prev.title;
      drawerBody.scrollTop = prev.scroll;
      updateDrawerBack();
    };
    document.getElementById('drawer-close').onclick = () => { drawer.classList.remove('open'); drawerStack.length = 0; updateDrawerBack(); };

    const FILE_TITLES = {
      'data/youtube/catalog.json': ['유튜브 채널 영상 목록', '채널에 올라간 롱폼·쇼츠 전체 목록과 조회·설명·날짜 정보'],
      'data/youtube/community-posts.json': ['커뮤니티 게시글 보관함', '유튜브 커뮤니티 퀴즈·투표·설문 초안과 예약·게시 상태'],
      'data/youtube/packaging-cases.json': ['제목·썸네일 성공 사례집', '이웃·해외 채널에서 잘 터진 제목·썸네일 조합 모음'],
      'data/youtube/packaging-case-sources.json': ['사례집 수집 채널 목록', '매일 자동으로 훑어보는 한국·해외 참고 채널 목록'],
      'data/youtube/korean-trends.json': ['국내 인기 급상승(수동)', '12/03부터 매일 수집 중단 · 기획 진입 때 필요하면 1회 조사(비어 있으면 아직 조사 전)'],
      'data/youtube/analytics-latest.json': ['채널 최신 성과 요약', '최근 조회수·구독·유입 경로·검색어 실측 데이터'],
      'data/youtube/daily-loop.json': ['매일 자동 수집 기록', '새벽 자동 수집 루프가 언제 무엇을 돌렸는지 기록'],
      'data/youtube/daily-loop-shared.json': ['매일 자동 수집 기록(PC 공유본)', '루프 담당 PC가 새벽 실행 결과를 그날 데이터와 함께 올린 것 — 다른 PC는 이것으로 지난 새벽 결과를 봄'],
      'data/youtube/baselines.json': ['형식별 성과 기준선', '롱폼·쇼츠의 평소 기준 조회수와 비교 기준'],
      'data/youtube/studio-metrics.json': ['스튜디오 28일·90일 지표', '유튜브 스튜디오에서 가져온 노출·클릭률·시청 시간'],
      'data/youtube/studio-first7d.json': ['공개 첫 7일 실측 지표', '영상 공개 후 첫 일주일간 노출·클릭률 기록'],
      'data/youtube/studio-ab-tests.json': ['제목·썸네일 A/B 테스트', '유튜브 스튜디오에서 진행 중인 비교 실험 목록'],
      'data/youtube/shorts-link-traffic.json': ['쇼츠 링크로 롱폼에 온 조회', '쇼츠 관련 동영상 링크(SHORTS_CONTENT_LINKS)로 롱폼에 유입된 일별 조회수'],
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
      'data/youtube/competitor-hub-v2/trend-clips': ['트렌드 섞기 재료 · 허브에서 뺀 예능 클립', '조회가 출연자 힘에서 나와 배수 비교에서는 뺀 예능·화제 인물 클립(지우지 않고 옮김). 주제가 맞으면 기획 때 트렌드 섞기에 쓴다(12/06 대표님)'],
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
      drawerPush();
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
        } else if (info.kind === 'image' || info.kind === 'video' || info.kind === 'audio' || info.kind === 'pdf') {
          // 그림·영상·소리는 그대로 보여 준다(2026-12-05 사용자: GIF가 깨진 글자로 보임)
          const sizeText = info.size >= 1048576 ? (info.size / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(info.size / 1024)) + 'KB';
          const label = {image: '그림', video: '영상', audio: '소리', pdf: 'PDF'}[info.kind];
          const view = info.kind === 'image' ? '<img src="' + esc(info.url) + '" alt="" style="max-width:100%;border-radius:8px;border:1px solid #e2e8f0;background:#fff;">'
            : info.kind === 'video' ? '<video src="' + esc(info.url) + '" controls style="max-width:100%;border-radius:8px;"></video>'
            : info.kind === 'audio' ? '<audio src="' + esc(info.url) + '" controls style="width:100%;"></audio>'
            : '<iframe src="' + esc(info.url) + '" style="width:100%;height:70vh;border:1px solid #e2e8f0;border-radius:8px;"></iframe>';
          drawerBody.innerHTML = '<div class="json-summary">' + label + ' 파일 · ' + sizeText + '</div>' + view;
        } else if (info.kind === 'binary') {
          drawerBody.innerHTML = '<div class="json-summary">글자로 볼 수 없는 파일입니다(' + Math.round(info.size / 1024) + 'KB). 탐색기에서 직접 열어 보세요.</div>';
        } else {
          const descLines = Array.isArray(info.descriptionLines) && info.descriptionLines.length ? info.descriptionLines : [info.description || '설명 주석 없음'];
          drawerBody.innerHTML = '<div class="code-desc"><div class="code-desc-head">이 파일이 하는 일 <span>(' + info.lines + '줄 · 맨 위 설명 주석)</span></div>'
            + descLines.map((l) => '<div class="code-desc-line">' + esc(l) + '</div>').join('') + '</div>'
            + '<pre class="code-body">' + esc(info.content) + '</pre>';
        }
      } catch (err) {
        drawerBody.innerHTML = '<div style="color:#dc2626">불러오기 실패: ' + esc(err.message) + '</div>';
      }
    }

    // 맨 위 판(슬로건·안전선)의 원본·검사 코드 이름을 누르면 미리보기가 열린다(2026-12-06)
    document.querySelectorAll('.charter-file').forEach((b) => { b.onclick = () => openFilePreview(b.dataset.path); });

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
      let activeId = (savedDiscId && DATA.discussions.some((d) => d.id === savedDiscId)) ? savedDiscId : (DATA.discussions.find((d) => d.status !== 'applied') || DATA.discussions[0]).id;
      let editingKey = null;
      let selectedLinkItemId = (DATA.discussions[0].linkItems && DATA.discussions[0].linkItems[0] && DATA.discussions[0].linkItems[0].id) || null;
      const statusLabel = (s) => s === 'agreed' ? '🟢 합의 완료' : s === 'applied' ? '✅ 반영 완료' : s === 'rejected' ? '⏸️ 보류·대체' : '🟡 논의 중';
      const formatEasyLine = (txt) => {
        let s = String(txt || '');
        // 맨 앞 [12/04 해결] 같은 표시는 작은 딱지로
        let tag = '';
        if (s.charAt(0) === '[') { const e = s.indexOf(']'); if (e > 0 && e < 16) { tag = '<span class="easy-tag">' + esc(s.slice(1, e)) + '</span>'; s = s.slice(e + 1).trim(); } }
        return tag + formatReadableLineHtml(s);
      };

      // 논의 코멘트는 메모함과 같은 방식(2026-12-05 대표님): 줄마다 대표님·AI 글이 쌓이고, AI가 답하기 전 대표님 글만 고친다.
      const DISC_WHOLE_KEY = ${JSON.stringify(DISCUSSION_WHOLE_KEY)};
      let editingIndex = null; // 고치는 중인 코멘트 번호(한 번에 하나)
      let commentSaving = false; // 중복 클릭·Ctrl+Enter 연속 저장 방지
      const discThread = (cur, key) => { const t = (cur.comments || {})[key]; return t && Array.isArray(t.comments) ? t.comments : []; };
      const discNeedsAnswer = (list) => list.length > 0 && list[list.length - 1].by === '대표님' && !list[list.length - 1].legacy;
      const saveCommentApi = async (cur, key, targetText, text, index, at) => {
        if (commentSaving) return;
        if (location.protocol === 'file:') {
          alert('저장은 대시보드 서버(http://localhost:3001/workflow-map)에서 열 때 작동합니다.');
          return;
        }
        if (!String(text || '').trim()) { alert('코멘트를 먼저 적어 주세요.'); return; }
        commentSaving = true;
        const saveBtn = document.getElementById('cmt-save');
        const editSaveBtn = document.getElementById('cmt-edit-save');
        const btnOrig = new Map();
        [saveBtn, editSaveBtn].forEach((b) => { if (b) { btnOrig.set(b, b.textContent); b.disabled = true; b.textContent = '저장 중…'; } });
        try {
          const payload = {discussionId: cur.id, targetKey: key, targetText, text};
          if (index !== undefined && index !== null) { payload.index = index; payload.at = at; }
          const res = await fetch('/api/workflow-map/comment', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(payload),
          });
          const out = await parseJsonResponse(res);
          if (!res.ok) { alert(out.error || '저장 실패'); return; }
          cur.comments = out.threads || cur.comments;
          editingIndex = null;
          const savedInput = document.getElementById('cmt-input');
          if (savedInput) savedInput.value = ''; // 저장한 글은 다시 그릴 때 칸에 남기지 않는다
          render();
        } catch (err) {
          alert('저장 오류: ' + err.message);
        } finally {
          commentSaving = false;
          btnOrig.forEach((lbl, b) => { b.disabled = false; b.textContent = lbl; });
        }
      };
      const discThreadHtml = (list) => list.map((c, i) => {
        const mine = c.by === '대표님';
        if (editingIndex === i) {
          return '<div class="memo-cmt owner"><textarea id="cmt-edit-input">' + esc(c.text) + '</textarea>'
            + '<div class="cmt-actions"><button class="btn-light active" id="cmt-edit-save" data-i="' + i + '">저장</button><button class="btn-light" id="cmt-edit-cancel">취소</button></div></div>';
        }
        return '<div class="memo-cmt ' + (mine ? 'owner' : 'ai') + '">'
          + '<div class="memo-cmt-head">' + esc(c.by) + ' · ' + esc(String(c.at || '').slice(0, 16).replace('T', ' ')) + (c.editedAt ? ' · 고침' : '') + '</div>'
          + '<div class="memo-cmt-body">' + esc(c.text) + '</div>'
          + (mine && !c.lock ? '<button class="btn-light" style="margin-top:4px;" data-dcmt-edit="' + i + '">✏️ 수정</button>' : '')
          + (mine && c.lock ? '<div class="df-sub">🔒 ' + esc(c.lock) + '</div>' : '')
          + '</div>';
      }).join('');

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
          window.wfSkipDrafts = true; // 저장한 글이 칸에 다시 들어가지 않게(화면 위치만 되살림)
          location.reload();
        } catch (err) {
          alert('자동 반영 오류: ' + err.message);
        }
      };

      const renderCommentable = (cur, key, rawText, displayHtml, wrapStyle = '') => {
        const list = discThread(cur, key);
        const n = list.length;
        const isEditing = editingKey === key;
        let html = '<div class="cmt-row"' + (wrapStyle ? ' style="' + wrapStyle + '"' : '') + '>'
          + '<button class="cmt-btn' + (n ? ' has-cmt' : '') + '" data-cmt-key="' + esc(key) + '" data-cmt-text="' + esc(rawText) + '" title="눌러서 코멘트 보기·달기">💬' + (n ? ' ' + n : '') + '</button>'
          + '<div class="cmt-text" data-cmt-key="' + esc(key) + '" data-cmt-text="' + esc(rawText) + '">' + displayHtml + '</div>'
          + '</div>';
        if (isEditing) {
          html += '<div class="cmt-editor" data-editor-key="' + esc(key) + '">'
            + discThreadHtml(list)
            + '<textarea id="cmt-input" placeholder="이 문장에 대한 생각이나 지시를 적어 주세요 (Ctrl+Enter 저장)"></textarea>'
            + '<div class="cmt-actions">'
            + '<button class="btn-light active" id="cmt-save">💬 코멘트 달기</button>'
            + '<button class="btn-light" id="cmt-cancel">닫기</button>'
            + '</div></div>';
        } else if (n) {
          const last = list[n - 1];
          html += '<div class="cmt-saved" data-cmt-key="' + esc(key) + '" data-cmt-text="' + esc(rawText) + '"><b>' + esc(last.by) + ':</b> ' + esc(last.text)
            + ' <span style="color:#64748b;font-size:11px;">(' + (n > 1 ? '코멘트 ' + n + '개 · ' : '') + '눌러서 보기)</span>'
            + (discNeedsAnswer(list) ? ' <span style="color:#b45309;font-size:11px;">💬 AI 답 대기</span>' : '') + '</div>';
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

      // 반영 완료 논의는 접어서 작게(2026-12-05 사용자). 최근 7일 결정 등에서 그 논의를 열면 펼쳐져 다시 보인다.
      let appliedOpen = false;
      let lastOpenedId = null;
      let lastRenderedDiscId = null;
      const render = () => {
        // 다시 그려도 같은 논의·같은 문장에 쓰던 코멘트는 남긴다(2026-12-07 bug-20261207-1: 지도가 뜬 직후 최신 논의를 받아 다시 그리면 쓰던 글이 지워졌다).
        const prevEditor = document.querySelector('.cmt-editor');
        const prevInput = document.getElementById('cmt-input');
        const keepDraft = prevEditor && prevInput && prevEditor.dataset.editorKey === editingKey && lastRenderedDiscId === activeId ? prevInput.value : '';
        lastRenderedDiscId = activeId;
        const pillHtml = (d) => {
          const cmtCnt = Object.keys(d.comments || {}).length;
          const decCnt = Array.isArray(d.decisions) ? d.decisions.length : 0;
          const waitCnt = Object.keys(d.comments || {}).filter((k) => discNeedsAnswer(discThread(d, k))).length;
          const badges = (cmtCnt ? ' · 💬 ' + cmtCnt : '') + (waitCnt ? ' · ⏳ AI 답 대기 ' + waitCnt : '') + (decCnt ? ' · ✅ ' + decCnt : '');
          return '<button class="disc-pill' + (d.id === activeId ? ' active' : '') + '" data-disc="' + esc(d.id) + '">'
            + '<div class="disc-pill-meta">' + statusLabel(d.status) + ' · ' + esc(d.date) + badges + '</div>'
            + '<div class="disc-pill-title" title="' + esc(d.title) + '">' + esc(d.title) + '</div>'
            + '</button>';
        };
        const openOnes = DATA.discussions.filter((d) => d.status !== 'applied');
        const doneOnes = DATA.discussions.filter((d) => d.status === 'applied');
        if (activeId !== lastOpenedId && doneOnes.some((d) => d.id === activeId)) appliedOpen = true;
        lastOpenedId = activeId;
        listEl.innerHTML = openOnes.map(pillHtml).join('')
          + (doneOnes.length ? '<button class="disc-applied-toggle" id="disc-applied-toggle">' + (appliedOpen ? '▾ 반영 완료 ' + doneOnes.length + '건 접기' : '▸ 반영 완료 ' + doneOnes.length + '건 보기') + '</button>'
            + '<div class="disc-applied-wrap" style="' + (appliedOpen ? '' : 'display:none') + '">' + doneOnes.map(pillHtml).join('') + '</div>' : '');
        const tg = document.getElementById('disc-applied-toggle');
        if (tg) tg.onclick = () => { appliedOpen = !appliedOpen; render(); };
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
          + renderCommentable(cur, 'summary', cur.summary, '<span style="color:#334155;">' + formatReadableLineHtml(cur.summary) + '</span>')
          + (fileChips ? '<div class="chips" style="margin-top:6px;">' + fileChips + '</div>' : '')
          + '<div style="margin-top:8px;border-top:1px dashed #cbd5e1;padding-top:6px;">'
          + renderCommentable(cur, DISC_WHOLE_KEY, '논의 전체', '<b>💬 이 논의 전체 코멘트</b> <span style="color:#64748b;font-size:12px;">대표님·클로드·제미나이가 대화에서 정한 것을 여기에 남깁니다</span>')
          + '</div>'
          + '</div>'
          + '<div class="disc-decisions-box">'
          + '<h4>✅ 확정된 결정 <span style="font-size:11.5px;font-weight:500;color:#166534;">(' + decisions.length + '건 · 논의가 끝나면 공식 결정문으로 저장)</span></h4>'
          + decisionsBodyHtml
          + '</div>'
          + '<div class="disc-detail-grid">'
          + (() => {
              const foldItems = (prefix, arr) => {
                const list = arr || [];
                const head = list.slice(0, 3).map((x, i) => renderCommentable(cur, prefix + '.' + i, x, '• ' + formatEasyLine(x), 'margin-bottom:3px;')).join('');
                if (list.length <= 3) return head;
                const rest = list.slice(3).map((x, i) => renderCommentable(cur, prefix + '.' + (i + 3), x, '• ' + formatEasyLine(x), 'margin-bottom:3px;')).join('');
                return head + '<details class="ui-more"><summary>자세히 보기 (나머지 ' + (list.length - 3) + '개)</summary><div style="margin-top:4px;">' + rest + '</div></details>';
              };
              return '<div class="disc-box"><h4>' + renderCommentable(cur, 'box.why', '① 왜 논의하나요?', '① 왜 논의하나요?') + '</h4>'
                + renderCommentable(cur, 'why', cur.why, formatReadableLineHtml(cur.why)) + '</div>'
                + '<div class="disc-box"><h4>' + renderCommentable(cur, 'box.currentAndGaps', '② 지금 상태와 빈 곳', '② 지금 상태와 빈 곳') + '</h4>'
                + foldItems('currentAndGaps', cur.currentAndGaps) + '</div>'
                + '<div class="disc-box"><h4>' + renderCommentable(cur, 'box.proposal', '③ 어떻게 바꾸자는 건가요?', '③ 어떻게 바꾸자는 건가요?') + '</h4>'
                + foldItems('proposal', cur.proposal) + '</div>'
                + '<div class="disc-box"><h4>' + renderCommentable(cur, 'box.tradeoffs', '④ 주의할 점·안전장치', '④ 주의할 점·안전장치') + '</h4>'
                + foldItems('tradeoffs', cur.tradeoffs) + '</div>';
            })()
          + '</div>';
        stageEl.querySelectorAll('.disc-mm-slot').forEach((slot) => {
          slot.classList.toggle('active', slot.dataset.discId === cur.id);
        });
        listEl.querySelectorAll('.disc-pill').forEach((b) => {
          b.onclick = () => {
            activeId = b.dataset.disc;
            editingKey = null;
            editingIndex = null;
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
            editingIndex = null;
            render();
          };
        });
        const editorInput = document.getElementById('cmt-input');
        if (editorInput && keepDraft && !editorInput.value) editorInput.value = keepDraft;
        if (editorInput) {
          const curTxt = detailEl.querySelector('[data-cmt-key="' + editingKey + '"]')?.dataset?.cmtText || '';
          editorInput.onkeydown = (e) => {
            if (e.ctrlKey && e.key === 'Enter') saveCommentApi(cur, editingKey, curTxt, editorInput.value);
          };
          const saveBtn = document.getElementById('cmt-save');
          const cancelBtn = document.getElementById('cmt-cancel');
          if (saveBtn) saveBtn.onclick = () => saveCommentApi(cur, editingKey, curTxt, editorInput.value);
          if (cancelBtn) cancelBtn.onclick = () => { editingKey = null; editingIndex = null; render(); };
          detailEl.querySelectorAll('[data-dcmt-edit]').forEach((b) => {
            b.onclick = (e) => { e.stopPropagation(); editingIndex = Number(b.dataset.dcmtEdit); render(); };
          });
          const editInput = document.getElementById('cmt-edit-input');
          const editSave = document.getElementById('cmt-edit-save');
          const editCancel = document.getElementById('cmt-edit-cancel');
          if (editInput && editSave) {
            editInput.focus();
            editSave.onclick = () => {
              const i = Number(editSave.dataset.i);
              const c = discThread(cur, editingKey)[i];
              if (c) saveCommentApi(cur, editingKey, curTxt, editInput.value, i, c.at);
            };
          } else {
            editorInput.focus();
          }
          if (editCancel) editCancel.onclick = () => { editingIndex = null; render(); };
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
          const si = DATA.statusInfo[s.status] || DATA.statusInfo.ok;
          const badge = si.icon + ' ' + si.label;
          const mk = DATA.modeKinds[(s.mode || {}).kind] || DATA.modeKinds.ai;
          const issuesHtml = (s.items || []).map((it) => '<div class="card-issue">' + (DATA.statusInfo[it.status] || si).icon + ' ' + rolePillHtml(it.who || 'AI') + ' ' + formatReadableLineHtml(it.text) + '</div>').join('');
          const chipHtml = [
            ...s.skills.map((x) => '<button class="chip skill" data-path="' + esc(x.path) + '">스킬: ' + esc(x.label) + '</button>'),
            ...s.scripts.map((x) => '<button class="chip tool" data-path="' + esc(x.path) + '">도구: ' + esc(x.label) + '</button>'),
            ...s.dataInputs.map((x) => '<button class="chip data" data-path="' + esc(x.path) + '">입력: ' + esc(x.label) + '</button>'),
            ...s.dataOutputs.map((x) => '<button class="chip data" data-path="' + esc(x.path) + '">출력: ' + esc(x.label) + '</button>'),
            ...s.refsAndRules.map((x) => '<button class="chip rule" data-path="' + esc(x.path) + '">규칙: ' + esc(x.label) + '</button>'),
          ].join('');
          const checksHtml = s.checks && s.checks.length
            ? '<ul class="checklist">' + s.checks.map((c) => '<li>' + esc(c) + '</li>').join('') + '</ul>' : '';
          const sloganHtml = s.sloganLinks && s.sloganLinks.length
            ? '<div class="card-slogan">🧭 ' + s.sloganLinks.map((x) => esc(x.line)).join('<br>') + '</div>' : '';
          const notesHtml = s.appliedNotes && s.appliedNotes.length
            ? '<div class="applied-notes">' + s.appliedNotes.map((n) => {
                const stBadge = n.state === 'active' ? '🟢 가동' : n.state === 'pending' ? '🟠 대기' : '🟡 예정';
                const clsNote = n.state === 'active' ? 'active' : n.state === 'pending' ? 'pending' : 'planned';
                return '<div class="applied-note-item ' + clsNote + '"><b>' + stBadge + '</b> ' + esc(n.label)
                  + (n.note ? '<div style="color:#475569;margin-top:1px;">' + esc(n.note) + '</div>' : '') + '</div>';
              }).join('') + '</div>' : '';
          const detailCount = (s.checks ? s.checks.length : 0) + (s.appliedNotes ? s.appliedNotes.length : 0) + s.skills.length + s.scripts.length + s.dataInputs.length + s.dataOutputs.length + s.refsAndRules.length;
          const cardMoreHtml = detailCount
            ? '<details class="ui-more"><summary>자세히 보기 (점검·도구·결정 ' + detailCount + '개)</summary>' + checksHtml + '<div class="chips" style="margin-top:4px;">' + chipHtml + '</div>' + notesHtml + '</details>'
            : '';
          return '<div class="card ' + cls + '"><div class="card-head" data-df-open="S_' + esc(s.id) + '" title="눌러서 자세히 보기"><span>' + esc(s.code + ' ' + s.title) + '</span><span>' + badge + (s.unrecordedRecovery ? '<span class="memo-badge" title="고장→정상 전환 수리 기록 없음">⚠️ 근거 없음</span>' : '') + (s.memoText ? '<span class="memo-badge" title="열린 메모(버그·기능·테스트)">' + esc(s.memoText) + '</span>' : '') + '</span></div>'
            + issuesHtml
            + '<div class="card-meta"><b>누가:</b> ' + mk.icon + ' ' + esc((s.mode || {}).text || mk.label) + '<br/><b>승인:</b> ' + esc(easyUiText(s.approval)) + '</div>'
            + sloganHtml + cardMoreHtml + '</div>';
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
      document.getElementById('panel-cards').querySelectorAll('[data-df-open]').forEach((h) => {
        h.style.cursor = 'pointer';
        h.onclick = () => { if (window.dfShow) window.dfShow(h.dataset.dfOpen); };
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
      const idx = DATA.fileIndex || {};
      const idxKeys = Object.keys(idx).sort((a, b) => b.length - a.length);
      for (const k of idxKeys) {
        if (s.includes(k)) return idx[k];
      }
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

    // 3) 연결 관계망 그래프 (3열 SVG) — 데이터·규칙을 빠짐없이 그린다(개수만큼 높이가 늘고, 마우스로 확대·이동)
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
      const fileState = {};
      ((DATA.dataFlow || {}).files || []).forEach((f) => { fileState[f.path] = f; });
      const leftNodes = [...uniqueFiles.values()].filter((x) => x.kind === 'data');
      const midNodes = DATA.stages;
      const rightNodes = [...uniqueFiles.values()].filter((x) => x.kind === 'rule');
      const ROW = 31;
      const tallest = Math.max(leftNodes.length, rightNodes.length) * ROW;
      const midGap = Math.max(36, Math.floor(tallest / Math.max(1, midNodes.length)));
      const height = Math.max(tallest, midNodes.length * midGap) + 40;
      svg.setAttribute('viewBox', '0 0 1200 ' + height);
      svg.setAttribute('width', '1200');
      svg.setAttribute('height', String(height));
      const colorOf = (st, fallback) => st === 'broken' ? ['#fee2e2', '#dc2626'] : st === 'waiting' ? ['#ede9fe', '#7c3aed'] : st === 'stale' ? ['#ffedd5', '#ea580c'] : fallback;
      const pos = new Map();
      leftNodes.forEach((n, i) => {
        const f = fileState[n.path];
        const c = colorOf(f ? f.status : 'ok', ['#dcfce7', '#16a34a']);
        pos.set(n.path, {x: 30, y: 20 + i * ROW, w: 230, h: 24, label: n.label, target: f ? f.nodeId : '', path: n.path, fill: c[0], stroke: c[1]});
      });
      midNodes.forEach((s, i) => {
        const c = colorOf(s.status, s.kind === 'gate' ? ['#fef3c7', '#2563eb'] : ['#dbeafe', '#2563eb']);
        const mk = DATA.modeKinds[(s.mode || {}).kind] || DATA.modeKinds.ai;
        pos.set(s.id, {x: 470, y: 20 + i * midGap, w: 260, h: 28, label: mk.icon + ' ' + s.code + ' ' + s.title + (s.memoText ? ' ' + s.memoText : ''), target: 'S_' + s.id, path: '', fill: c[0], stroke: c[1]});
      });
      rightNodes.forEach((n, i) => pos.set(n.path, {x: 920, y: 20 + i * ROW, w: 250, h: 24, label: n.label, target: '', path: n.path, fill: '#fef3c7', stroke: '#d97706'}));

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
        const tip = el('title', {});
        tip.textContent = n.label + (n.path ? ' (' + n.path + ')' : '');
        g.appendChild(tip);
        g.appendChild(el('rect', {x: n.x, y: n.y, width: n.w, height: n.h, rx: 6, fill: n.fill, stroke: n.stroke, 'stroke-width': '1.3'}));
        const t = el('text', {x: n.x + 8, y: n.y + n.h / 2 + 4, 'font-size': '11', fill: '#0f172a'});
        t.textContent = n.label.length > 26 ? n.label.slice(0, 25) + '…' : n.label;
        g.appendChild(t);
        g.onclick = () => {
          edgeEls.forEach((ln) => {
            const hit = ln.dataset.a === key || ln.dataset.b === key;
            ln.setAttribute('stroke', hit ? '#2563eb' : '#e2e8f0');
            ln.setAttribute('stroke-width', hit ? '2.4' : '1');
          });
          if (n.target && window.dfShow) window.dfShow(n.target);
          else if (n.path) openFilePreview(n.path);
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
      if (tabName === 'network') requestAnimationFrame(() => { const nv = document.getElementById('net-view'); if (nv && nv.fitView && !nv.dataset.fitted) nv.fitView(); });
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
    // 데이터 흐름·할 일 서랍: 상자를 누르면 설명·누가 할 일·고칠 곳·정책·관련 논의가 나온다(AI는 같은 내용을 ai-summary.md에서 읽는다)
    (() => {
      const DF = DATA.dataFlow || { files: [], stages: [], loopSteps: [] };
      const FIX = DATA.fix || {};
      const FST = DATA.fileStatusInfo || {};
      const SST = DATA.statusInfo || {};
      const byNode = {};
      DF.files.forEach((f) => { byNode[f.nodeId] = { kind: 'file', item: f }; });
      DF.stages.forEach((st) => { byNode[st.nodeId] = { kind: 'stage', item: st }; });
      (DF.loopSteps || []).forEach((st) => { byNode[st.nodeId] = { kind: 'loop', item: st }; });
      const stageName = (id) => { const st = DF.stages.find((x) => x.id === id); return st ? st.code + ' ' + st.title : id; };
      const list = (arr) => arr.length ? '<ul>' + arr.map((t) => '<li>' + t + '</li>').join('') + '</ul>' : '<ul><li>없음</li></ul>';
      const sec = (title) => '<div class="df-sec">' + title + '</div>';
      const fileBadge = (f) => (FST[f.status] || {}).icon + ' ' + (FST[f.status] || {}).label;
      const stageLink = (id) => '<span class="df-link" data-df="S_' + esc(id) + '">' + esc(stageName(id)) + '</span>';
      const fileLink = (f) => fileBadge(f) + ' <span class="df-link" data-df="' + f.nodeId + '">' + esc(f.label) + '</span> <small>(' + esc(f.short) + ')</small>';
      const openLink = (path, label) => '<span class="df-link" data-open="' + esc(path) + '">' + esc(label || path) + '</span>';
      const fixLinks = (fix) => String(fix || '').split(', ').filter(Boolean).map((p) => p.indexOf('/') >= 0 || p.indexOf('.') >= 0 ? openLink(p.split(' (')[0], p) : esc(p)).join(', ');
      const discList = (rel) => list((rel || []).map((r) => '<span class="df-link" data-disc-open="' + esc(r.id) + '">' + esc(r.date || '') + ' ' + esc(r.title) + '</span> <small>(' + esc(r.status || '') + ')</small>' + (r.summary ? '<div class="df-sub">' + esc(r.summary) + '</div>' : '')));
      // 루프 그림으로 가기: 데이터 흐름 탭으로 옮겨 그 루프 보기 버튼을 누른다('1'·빈 값 = 매일 자동 루프)
      const showLoopView = (id) => {
        const target = id && id !== '1' ? id : 'loop';
        switchTab('dataflow');
        const lb = document.querySelector('.dfbtn[data-dfview="' + target + '"]');
        if (lb) lb.click();
      };
      const openDiscussion = (id) => {
        switchTab('discussion');
        const pills = document.querySelectorAll('#disc-list .disc-pill');
        pills.forEach((p) => { if (p.dataset.disc === id) p.click(); });
      };
      const wire = () => {
        drawerBody.querySelectorAll('[data-df]').forEach((el) => { el.onclick = () => window.dfShow(el.dataset.df); });
        drawerBody.querySelectorAll('[data-open]').forEach((el) => { el.onclick = () => openFilePreview(el.dataset.open); });
        drawerBody.querySelectorAll('[data-disc-open]').forEach((el) => { el.onclick = () => openDiscussion(el.dataset.discOpen); });
        drawerBody.querySelectorAll('[data-todo]').forEach((el) => { el.onclick = () => window.showTodo(el.dataset.todo); });
        drawerBody.querySelectorAll('[data-loop-view]').forEach((el) => { el.onclick = () => showLoopView(el.dataset.loopView); });
        drawerBody.querySelectorAll('[data-memo-open]').forEach((el) => { el.onclick = () => window.showMemoList(el.dataset.memoOpen); });
        drawerBody.querySelectorAll('[data-memo-idx]').forEach((el) => { el.onclick = () => window.showMemoDetail(Number(el.dataset.memoIdx)); });
        drawerBody.querySelectorAll('[data-work-memo]').forEach((el) => { el.onclick = () => window.showWorkMemoDetail(Number(el.dataset.workMemo)); });
      };
      const show = (title, html) => {
        drawerPush();
        drawerTitle.textContent = title;
        drawerBody.innerHTML = '<div class="df-box">' + html + '</div>';
        drawer.classList.add('open');
        wire();
      };
      const fileTodo = (f) => {
        if (f.status === 'broken' && f.loopSteps.some((x) => x.ok === false)) return '어젯밤 매일 루프 단계가 실패했다. 아래 "만드는 곳"의 실패 단계를 눌러 이유와 고칠 도구를 본다.';
        if (f.status === 'broken') return '파일이 없다. 만드는 단계(' + (f.producers.map(stageName).join(', ') || '없음') + ')가 돌았는지 확인한다.';
        if (f.status === 'waiting') return '만드는 단계가 대표님 확인 대기로 멈춰 있어 갱신이 멈췄다. 멈춤이 풀리면 다시 돈다.';
        if (f.status === 'stale') return '정해진 주기보다 오래됐다. 만드는 도구가 돌았는지 확인한다.';
        if (f.unused) return '쓰는 곳을 못 찾았다. 연결하거나 지울지 정한다(AI 초안 → 대표님 확인).';
        if (f.longEmpty) return '오래 비어 있다. 아직 필요한지 확인한다.';
        if (f.mapGap) return '코드는 읽는데 지도 단계 정의에 쓰는 곳이 없다. 지도(WORKFLOW_STAGES)를 보강한다.';
        return '할 일 없음.';
      };
      // 전체 보기의 바깥 입력 묶음(단계가 만들지 않는 데이터)
      const GROUPS = {
        X_LOOP: {
          title: '⏰ 매일 자동 루프가 만드는 데이터',
          desc: '어느 작업 단계도 만들지 않고, 새벽 1시 매일 자동 루프가 직접 만드는 데이터입니다.',
          files: DF.files.filter((f) => !f.producers.length && f.loopSteps.length),
        },
        X_MANUAL: {
          title: '✍️ 설정·기록 파일',
          desc: '작업 단계가 만들지 않고 손이나 별도 도구로 관리하는 설정·기록 파일입니다. 바꾸기 전에 쓰는 단계의 정책·규칙부터 봅니다.',
          files: DF.files.filter((f) => !f.producers.length && !f.loopSteps.length),
        },
      };
      window.dfShow = (nodeId) => {
        if (String(nodeId).indexOf('VIEW_') === 0) { showLoopView(String(nodeId).slice(5)); return; }
        if (GROUPS[nodeId]) {
          const g = GROUPS[nodeId];
          let gh = sec('무엇인가') + '<div>' + esc(g.desc) + '</div>';
          if (nodeId === 'X_LOOP') gh += '<div style="margin-top:6px;"><span class="df-link" data-loop-view="1">⏰ 매일 자동 루프 그림으로 보기</span></div>';
          gh += sec('파일 ' + g.files.length + '개 → 쓰는 단계') + list(g.files.map((f) => fileLink(f) + ' <small>→ ' + esc(f.consumers.map(stageName).join(', ') || '쓰는 단계 없음') + '</small>'));
          show(g.title, gh);
          return;
        }
        const hit = byNode[nodeId];
        if (!hit) return;
        const it = hit.item;
        let html = '';
        if (hit.kind === 'file') {
          html += sec('무엇인가') + '<div>' + esc(it.label) + ' — 파일 ' + openLink(it.path, it.path) + '</div>';
          html += sec('상태') + '<div>' + fileBadge(it) + (it.ageText ? ' · 마지막 갱신 ' + esc(it.ageText) : '') + '</div>' + (it.reasons.length ? list(it.reasons.map(esc)) : '');
          html += sec('지금 할 일') + '<div>' + esc(fileTodo(it)) + '</div>';
          html += sec('갱신 주기') + '<div>' + esc(it.cadence) + '</div>';
          html += sec('어디서 만들어지나') + list([
            ...it.producers.map(stageLink),
            ...it.loopSteps.map((x) => '<span class="df-link" data-df="L_' + esc(x.key) + '">매일 루프 ' + esc(x.label) + '(' + esc(x.key) + ')</span> ' + (x.ok === false ? '🔴 실패' : x.skipped ? '⏭️ 건너뜀' : x.ok ? '🟢 성공' : '⚪ 기록 없음')),
          ]);
          html += sec('어디로 흘러가나(쓰는 단계)') + list(it.consumers.map(stageLink));
          html += sec('코드에서 읽는 곳') + list(it.codeUserPaths.map((p, i) => openLink(p, it.codeUsers[i] || p)));
          if (it.docUsers.length) html += sec('규칙·스킬 문서에서 말하는 곳') + list(it.docUsers.map((p) => openLink(p, p)));
          if (it.grade || it.mapNote) html += sec('데이터 소비 지도 기록') + '<div>' + esc([it.grade, it.mapNote].filter(Boolean).join(' — ')) + '</div>';
          html += sec('관련 논의') + discList(it.related);
          show(it.label + ' (' + it.short + ')', html);
        } else if (hit.kind === 'stage') {
          const ins = DF.files.filter((f) => f.consumers.includes(it.id));
          const outs = DF.files.filter((f) => f.producers.includes(it.id));
          const st = SST[it.status] || {};
          html += '<div class="ui-summary-card">'
            + '<div><b>' + esc(it.domainLabel) + ' · ' + esc(it.mode) + ' · ' + st.icon + ' ' + esc(st.label) + '</b></div>'
            + '<div style="margin-top:4px;"><b>언제:</b> ' + esc(easyUiText(it.when)) + ' · <b>승인:</b> ' + esc(easyUiText(it.approval)) + '</div>'
            + (it.sloganLinks && it.sloganLinks.length ? '<div style="margin-top:4px;">🧭 ' + it.sloganLinks.map((x) => formatReadableLineHtml(x.line)).join('<br>') + '</div>' : '')
            + '</div>';
          if (it.unrecordedRecovery) {
            html += sec('⚠️ 근거 없음') + '<div class="ui-summary-card">' + esc(it.unrecordedRecovery.text) + '</div>';
          }
          const repOwn = (it.repairs && it.repairs.own) || [];
          const repLinked = (it.repairs && it.repairs.linked) || [];
          if (repOwn.length || repLinked.length) {
            const renderRepItem = (r) => '<div><b>[' + esc(r.statusLabel || r.status) + ']</b> ' + esc(r.symptom) + '<div class="df-sub">원인: ' + esc(r.cause) + ' · 고친 것: ' + esc((r.fix && r.fix.commits || []).join(', ')) + ' · 확인: ' + esc(r.verifyDetail || '') + '</div></div>';
            const top3 = repOwn.slice(0, 3);
            const rest = repOwn.slice(3);
            let repHtml = top3.length ? list(top3.map(renderRepItem)) : '';
            if (rest.length) repHtml += '<details class="ui-more"><summary>이전 수리 ' + rest.length + '건 더 보기</summary>' + list(rest.map(renderRepItem)) + '</details>';
            if (repLinked.length) repHtml += list(repLinked.map((r) => '🔗 ' + stageLink(r.stage) + ' 단계 수리와 연결 — ' + esc(r.symptom)));
            html += sec('최근 수리') + repHtml;
          }
          if (it.items.length) {
            html += sec('지금 문제와 할 일') + list(it.items.map((x) => (SST[x.status] || {}).icon + ' ' + rolePillHtml(x.who || 'AI') + ' ' + formatReadableLineHtml(x.text)
              + (x.fix ? '<div class="df-sub">고칠 곳: ' + fixLinks(x.fix) + '</div>' : '')
              + (x.raw ? '<div class="df-raw">오류 원문: ' + esc(x.raw) + '</div>' : '')));
          }
          // 루프 찾아가기: 속한 루프 그림 · 앞 단계 · 다음 단계(되돌림·다른 루프 표시)
          const KIND_KO = { chain: '', back: '되돌림', cross: '다른 루프' };
          const nbItem = (id, n) => stageLink(id) + (n.label || KIND_KO[n.kind] ? ' <small>(' + esc([KIND_KO[n.kind], n.label].filter(Boolean).join(' · ')) + ')</small>' : '');
          let moreHtml = '';
          moreHtml += sec('속한 루프') + '<div>' + (it.loopId ? '<span class="df-link" data-loop-view="' + esc(it.loopId) + '">🔁 ' + esc(it.loopLabel) + ' 그림으로 보기</span>' : '없음') + '</div>';
          moreHtml += sec('앞 단계(들어오는 곳)') + list((it.prev || []).map((n) => nbItem(n.from, n)));
          moreHtml += sec('다음 단계(나가는 곳)') + list((it.next || []).map((n) => nbItem(n.to, n)));
          moreHtml += sec('누가 움직이나') + '<div>' + esc(it.modeText || it.mode) + '</div>';
          moreHtml += sec('받는 데이터') + list(ins.map(fileLink));
          moreHtml += sec('내보내는 데이터') + list(outs.map(fileLink));
          const own = DF.loopSteps.filter((x) => (x.stages || []).indexOf(it.id) >= 0);
          if (own.length) {
            moreHtml += sec('매일 새벽 루프가 하는 이 단계 일 (마지막 실행 ' + esc((DF.loop || {}).ageText || '기록 없음') + ')')
              + list(own.map((x) => (x.ok === false ? '🔴 ' : x.skipped ? '⏭️ ' : x.ok ? '🟢 ' : '⚪ ') + '<span class="df-link" data-df="' + x.nodeId + '">' + x.order + '. ' + esc(x.label) + '(' + esc(x.key) + ')</span>' + (x.ok === false ? ' — ' + esc(x.why) : x.skipped && x.skipReason ? ' — ' + esc(x.skipReason) : '')))
              + '<div class="df-sub"><span class="df-link" data-loop-view="loop">⏰ 매일 자동 루프 그림으로 보기</span></div>';
          }
          moreHtml += sec('정책·규칙 문서') + list(it.rules.map((r) => openLink(r.path, r.label) + ' <small>(' + esc(r.short || '') + ')</small>'));
          if (it.sloganLinks && it.sloganLinks.length) {
            moreHtml += sec('슬로건 연결 고리') + list(it.sloganLinks.map((x) => formatReadableLineHtml(x.line)
              + ((x.refs || []).length ? '<div class="df-sub">' + x.refs.map((r) => openLink(r.path, r.label)).join(' · ') + '</div>' : '')));
          }
          moreHtml += sec('점검 항목') + list(it.checks.map((c) => formatReadableLineHtml(c)));
          if (it.notes.length) moreHtml += sec('반영된 결정') + list(it.notes.map((n) => formatReadableLineHtml(n.label) + (n.note ? '<div class="df-sub">' + formatReadableLineHtml(n.note) + '</div>' : '') + (n.wiringText ? '<div class="df-sub">연결된 위치: ' + esc(n.wiringText) + '</div>' : '') + '<div class="df-sub">논의: ' + esc(n.discussionTitle || '') + '</div>'));
          if (it.skills.length) moreHtml += sec('붙는 스킬') + list(it.skills.map((r) => openLink(r.path, r.label)));
          if (it.recentCommits && it.recentCommits.length) {
            moreHtml += sec('최근 수정 (코드 저장 기록)') + list(it.recentCommits.map((c) => '<small>' + esc(c.date) + ' (' + esc(c.hash) + ')</small> ' + esc(c.subject)));
          }
          moreHtml += sec('돌아가는 도구') + list(it.scripts.map((r) => openLink(r.path, r.label) + ' <small>(' + esc(r.short || '') + ')</small>'));
          moreHtml += sec('관련 논의') + discList(it.related);
          html += '<details class="ui-more"><summary>자세히 보기 (데이터·규칙·도구·결정)</summary><div style="margin-top:6px;">' + moreHtml + '</div></details>';
          show(it.code + ' ' + it.title, html);
        } else {
          const outs = DF.files.filter((f) => it.outputs.includes(f.path));
          html += sec('매일 자동 루프 ' + it.order + '번째 단계') + '<div>' + esc(it.label) + ' (' + esc(it.key) + ')</div>';
          html += sec('어젯밤 결과') + '<div>' + (it.ok === false ? '🔴 실패 — ' + esc(it.why) : it.skipped ? '⏭️ 건너뜀' + (it.skipReason ? ' — ' + esc(it.skipReason) : '') : it.ok ? '🟢 성공' : '⚪ 기록 없음') + '</div>';
          if (it.raw) html += '<div class="df-raw">오류 원문: ' + esc(it.raw) + '</div>';
          if (it.resultText) html += sec('결과 요약(원문)') + '<div class="df-raw">' + esc(it.resultText) + '</div>';
          html += sec('하는 일이 속한 작업 단계') + list((it.stages || []).map(stageLink));
          if ((it.feeds || []).length) html += sec('만든 데이터를 쓰는 다른 단계') + list(it.feeds.map(stageLink));
          html += sec('고칠 곳(이 단계를 돌리는 도구)') + '<div>' + openLink(it.script, it.scriptShort) + ' · 순서는 ' + openLink('scripts/daily-loop.mjs', 'daily-loop.mjs') + '</div>';
          html += sec('만드는 데이터') + list(outs.map(fileLink));
          html += '<div class="df-sub" style="margin-top:8px;"><span class="df-link" data-loop-view="loop">⏰ 매일 자동 루프 그림으로 보기</span></div>';
          show(it.order + '. ' + it.label, html);
        }
      };
      const TODO_TITLES = {
        broken: '🔴 고칠 것 — AI가 고친다',
        waiting: '⏸️ 대표님 확인 대기',
        stale: '🟠 점검·갱신 필요 — AI가 확인한다',
        cleanup: '🧹 정리 후보 — AI 초안 → 대표님 확인',
        recent: '🆕 최근 7일 결정(논의 과정)',
      };
      window.showTodo = (key) => {
        const items = FIX[key] || [];
        let html = '<div class="df-sub" style="margin-bottom:8px;">항목을 누르면 자세한 설명으로 갑니다. 다른 목록: '
          + Object.keys(TODO_TITLES).map((k) => '<span class="df-link" data-todo="' + k + '">' + esc(TODO_TITLES[k].split(' — ')[0]) + ' ' + (FIX[k] || []).length + '</span>').join(' · ') + '</div>';
        if (!items.length) html += '<div>없음</div>';
        html += items.map((x, i) => {
          const go = x.target ? (x.target.indexOf('disc:') === 0 ? ' data-disc-open="' + esc(x.target.slice(5)) + '"' : ' data-df="' + esc(x.target) + '"') : '';
          const also = (x.also || []).map((c, i) => '<span class="df-link" data-df="' + esc((x.alsoTargets || [])[i] || '') + '">' + esc(c) + '</span>').join(', ');
          const srcHtml = renderSourceLinksHtml(x);
          const extra = (x.files && x.files.length ? '<div class="df-sub">영향 받는 데이터: ' + esc(x.files.join(', ')) + '</div>' : '')
            + (x.fix && key !== 'recent' ? '<div class="df-sub">고칠 곳: ' + fixLinks(x.fix) + '</div>' : '')
            + (x.raw ? '<div class="df-raw">오류 원문: ' + esc(x.raw) + '</div>' : '')
            + srcHtml;
          return '<div class="todo-item ' + key + '">'
            + '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:4px;">'
            + (x.who ? rolePillHtml(x.who) : '') + '<b' + (go ? ' class="df-link"' + go : '') + '>' + esc(x.where) + '</b>' + (also ? ' <small>(+' + also + ')</small>' : '')
            + '</div>'
            + '<div style="line-height:1.6;">' + formatReadableLineHtml(x.text) + '</div>'
            + (extra ? '<details class="ui-more"><summary>자세히 보기 (원본·상세)</summary>' + extra + '</details>' : '')
            + (x.key ? '<div style="margin-top:6px;"><button class="btn-light" data-todo-cmt="' + key + ':' + i + '">💬 코멘트' + (workComments(x).length ? ' ' + workComments(x).length + (workNeedsAnswer(x) ? ' · 답 필요' : '') : '') + '</button></div>' : '')
            + '</div>';
        }).join('');
        show(TODO_TITLES[key] + ' (' + items.length + ')', html);
        drawerBody.querySelectorAll('[data-todo-cmt]').forEach((el) => { el.onclick = () => { const p = el.dataset.todoCmt.split(':'); showTodoComment(p[0], Number(p[1])); }; });
      };
      // 지금 할 일 한 줄의 코멘트 화면(메모함과 같은 방식: 답 전에는 고치기, AI가 답하면 잠김)
      const showTodoComment = (bucket, i) => {
        const x = (FIX[bucket] || [])[i];
        if (!x) return;
        let html = '<div class="todo-item ' + bucket + '"><div><b>' + esc(x.where) + '</b>' + (x.who ? ' <small>[' + esc(x.who) + ']</small>' : '') + '</div><div>' + esc(x.text) + '</div>'
          + (x.fix ? '<div class="df-sub">고칠 곳: ' + fixLinks(x.fix) + '</div>' : '') + '</div>';
        html += commentSectionHtml(x);
        show('💬 ' + TODO_TITLES[bucket].split(' — ')[0] + ' · ' + x.where, html);
        wireComments(x, {todoKey: x.key, todoTitle: x.where + ' — ' + String(x.text || '').slice(0, 60)});
      };
      const MEMOS = DATA.ideaMemos || [];
      const cleanMemoText = (s) => String(s || '').split('**').join('').split('~~').join('');
      window.showMemoDetail = (idx) => {
        const m = MEMOS[idx];
        if (!m) return;
        const plainIdea = cleanMemoText(m.idea);
        const firstLine = plainIdea.split(String.fromCharCode(10))[0].trim().slice(0, 140);
        const srcHtml = renderSourceLinksHtml(m);
        let html = '<div class="ui-summary-card">'
          + '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:5px;">'
          + '<span class="f-badge ' + (m.pending ? 'warn' : 'ok') + '">' + (m.pending ? '⏳ 대기' : '✅ 완료/적용·버림') + '</span>'
          + '<span style="font-size:12px;color:#475569;">' + esc(m.date) + ' · ' + esc(m.who) + '</span>'
          + '</div>'
          + '<div>' + formatReadableLineHtml(firstLine) + '</div>'
          + '</div>';
        html += '<details class="ui-more"><summary>자세히 보기 (전문·계기·상태)</summary>'
          + sec('아이디어 전문') + '<div class="memo-full-box">' + formatReadableLineHtml(plainIdea) + '</div>'
          + sec('계기') + '<div class="memo-full-box">' + formatReadableLineHtml(m.trigger) + '</div>'
          + sec('상태 상세') + '<div class="memo-full-box">' + formatReadableLineHtml(cleanMemoText(m.status)) + '</div>'
          + srcHtml
          + '</details>';
        if (m.who === OWNER_NAME) html += ownerActHtml(m.ownerLock);
        html += commentSectionHtml(m);
        show('📝 ' + m.title, html);
        wireComments(m, {ideaKey: m.key});
        if (m.who === OWNER_NAME && !m.ownerLock) wireOwnerAct({path: '/api/workflow-map/owner-idea', base: {ideaKey: m.key}, reopen: 'pending', askDelete: '이 아이디어를 지울까요? 되돌릴 수 없습니다.', askEdit: '이 아이디어를 고칠까요?', fields: [['text', '아이디어', m.idea, true], ['trigger', '계기', m.trigger, false]]});
      };
      const WORK = (DATA.workMemos && DATA.workMemos.items) || [];
      const WORK_STAGE_CODES = (DATA.workMemos && DATA.workMemos.stageCodes) || {};
      const WORK_KINDS = [['bug', '🐞', '버그'], ['feature', '✨', '기능'], ['test', '🧪', '테스트'], ['code', '🔑', '관리 코드']];
      const workStageText = (w) => (w.stageIds || []).map((id) => WORK_STAGE_CODES[id] || id).join(', ');
      const WORK_ROUTES = (DATA.workMemos && DATA.workMemos.routes) || {};
      const workRouteText = (w) => { const r = WORK_ROUTES[w.route]; return r ? r.icon + ' ' + r.label : '❔ 처리 길 미정'; };
      const workRouteFull = (w) => workRouteText(w) + (w.movedTo ? ' (논의로 옮김: ' + w.movedTo + ')' : '');
      const workComments = (w) => (Array.isArray(w.comments) ? w.comments : []);
      const workNeedsAnswer = (w) => { const c = workComments(w); return c.length > 0 && c[c.length - 1].by === '대표님'; };
      const workThreadHtml = (w) => {
        const list = workComments(w);
        if (!list.length) return '<div class="df-sub">아직 코멘트가 없습니다.</div>';
        return list.map((c, i) => {
          const mine = c.by === '대표님';
          return '<div class="memo-cmt ' + (mine ? 'owner' : 'ai') + '" data-cmt="' + i + '">'
            + '<div class="memo-cmt-head">' + esc(c.by) + ' · ' + esc(String(c.at || '').slice(0, 16).replace('T', ' ')) + (c.editedAt ? ' · 고침' : '') + '</div>'
            + '<div class="memo-cmt-body">' + esc(c.text) + '</div>'
            + (mine && !c.lock ? '<button class="btn-light" style="margin-top:5px;" data-cmt-edit="' + i + '">✏️ 수정</button>' : '')
            + (mine && c.lock ? '<div class="df-sub">🔒 ' + esc(c.lock) + '</div>' : '')
            + '</div>';
        }).join('')
          + (workNeedsAnswer(w) ? '<div class="df-sub">💬 대표님 코멘트에 AI가 아직 답하지 않았습니다.</div>' : '');
      };
      const commentInputStyle = 'width:100%;box-sizing:border-box;font-size:13px;padding:6px;border:1px solid #cbd5e1;border-radius:6px;';
      const commentSectionHtml = (item) => sec('코멘트') + '<div id="work-thread">' + workThreadHtml(item) + '</div>'
        + '<div style="margin-top:8px;"><textarea id="work-cmt-text" rows="3" style="' + commentInputStyle + '" placeholder="이 메모에 남기고 싶은 말을 적어 주세요"></textarea>'
        + '<div style="margin-top:6px;"><button class="btn-light" id="work-cmt-btn">💬 코멘트 달기</button> <span id="work-cmt-msg" class="df-sub"></span></div></div>';
      // 대표님이 직접 쓰는 아이디어·버그(2026-12-06): 쓰기·고치기·지우기는 서버(work-memo.mjs 판정)에 맡기고, 성공하면 지도를 다시 불러와 그 목록을 다시 연다.
      const OWNER_NAME = ${JSON.stringify(OWNER)};
      const ownerPost = async (path, payload) => {
        if (location.protocol === 'file:') return {error: '직접 쓰기는 대시보드 서버(http://localhost:3001/workflow-map)에서 열 때 작동합니다.'};
        try {
          const res = await fetch(path, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload)});
          const out = await res.json().catch(() => ({}));
          return res.ok && out.ok ? out : {error: out.error || '저장하지 못했습니다.'};
        } catch (err) {
          return {error: '저장 오류: ' + err.message};
        }
      };
      const ownerSend = async (path, payload, reopen, msgEl, btns) => {
        msgEl.textContent = '저장 중…';
        btns.forEach((b) => { b.disabled = true; });
        const out = await ownerPost(path, payload);
        if (out.error) { msgEl.textContent = out.error; btns.forEach((b) => { b.disabled = false; }); return; }
        try { sessionStorage.setItem('wf-reopen-memo', reopen); } catch (e) { /* 저장소를 못 쓰면 목록은 다시 열지 못하지만 저장은 끝난 것 */ }
        window.wfSkipDrafts = true; // 저장한 글이 칸에 다시 들어가지 않게(화면 위치만 되살림)
        location.reload();
      };
      const ownerBoxStyle = 'margin:0 0 10px;padding:10px;border:1px dashed #94a3b8;border-radius:8px;background:#f8fafc;';
      const ideaWriteHtml = () => '<div style="' + ownerBoxStyle + '"><div style="font-weight:700;font-size:13px;margin-bottom:6px;">💡 아이디어 직접 쓰기</div>'
        + '<textarea id="owner-idea-text" rows="3" style="' + commentInputStyle + '" placeholder="떠오른 아이디어를 편하게 적어 주세요"></textarea>'
        + '<input id="owner-idea-trigger" type="text" style="' + commentInputStyle + 'margin-top:6px;" placeholder="어떤 일을 하다 떠올랐는지 (적지 않아도 됩니다)">'
        + '<div style="margin-top:6px;"><button class="btn-light" id="owner-idea-add">💡 아이디어 저장</button> <span id="owner-idea-msg" class="df-sub"></span></div></div>';
      const wireIdeaWrite = (reopen) => {
        const btn = drawerBody.querySelector('#owner-idea-add');
        if (!btn) return;
        btn.onclick = () => {
          const text = drawerBody.querySelector('#owner-idea-text').value.trim();
          const msg = drawerBody.querySelector('#owner-idea-msg');
          if (!text) { msg.textContent = '아이디어를 먼저 적어 주세요.'; return; }
          ownerSend('/api/workflow-map/owner-idea', {action: 'add', text, trigger: drawerBody.querySelector('#owner-idea-trigger').value.trim()}, reopen, msg, [btn]);
        };
      };
      const bugWriteHtml = () => '<div style="' + ownerBoxStyle + '"><div style="font-weight:700;font-size:13px;margin-bottom:6px;">🐞 버그 직접 쓰기</div>'
        + '<input id="owner-bug-title" type="text" style="' + commentInputStyle + '" placeholder="무엇이 잘못됐는지 한 줄로 적어 주세요">'
        + '<textarea id="owner-bug-detail" rows="3" style="' + commentInputStyle + 'margin-top:6px;" placeholder="자세한 내용 (적지 않아도 됩니다)"></textarea>'
        + '<div class="df-sub" style="margin-top:4px;">저장하면 AI가 다음 대화에서 이 글을 보고 답합니다.</div>'
        + '<div style="margin-top:6px;"><button class="btn-light" id="owner-bug-add">🐞 버그 저장</button> <span id="owner-bug-msg" class="df-sub"></span></div></div>';
      const wireBugWrite = () => {
        const btn = drawerBody.querySelector('#owner-bug-add');
        if (!btn) return;
        btn.onclick = () => {
          const title = drawerBody.querySelector('#owner-bug-title').value.trim();
          const msg = drawerBody.querySelector('#owner-bug-msg');
          if (!title) { msg.textContent = '무엇이 잘못됐는지 먼저 적어 주세요.'; return; }
          ownerSend('/api/workflow-map/owner-bug', {action: 'add', title, detail: drawerBody.querySelector('#owner-bug-detail').value.trim()}, 'bug', msg, [btn]);
        };
      };
      const SITE_CODES = (DATA.workMemos && DATA.workMemos.siteCodes) || [];
      const siteCodesHtml = () => {
        const body = SITE_CODES.length
          ? '<div class="site-codes-wrap"><table class="f-table site-codes-table"><tr><th>블로그</th><th>서비스</th><th>이름</th><th>번호</th></tr>'
            + SITE_CODES.map((c) => '<tr><td>' + esc(c.blogName || c.blog) + '</td><td>' + esc(c.service) + '</td><td>' + esc(c.label) + '</td><td class="site-code-value">' + esc(c.value) + '</td></tr>').join('')
            + '</table></div>'
          : '<div class="df-sub" style="margin-bottom:6px;">블로그 설정 파일에서 읽은 번호가 없습니다.</div>';
        return '<div style="' + ownerBoxStyle + '"><div style="font-weight:700;font-size:13px;margin-bottom:6px;">🔑 지금 블로그에 깔린 번호 (블로그 설정 파일에서 자동으로 읽음)</div>'
          + body + '<button class="btn-light" data-open="data/blog/blogs.json">📄 블로그 설정 파일</button></div>';
      };
      const codeWriteHtml = () => '<div style="' + ownerBoxStyle + '"><div style="font-weight:700;font-size:13px;margin-bottom:6px;">🔑 관리 코드 넣기</div>'
        + '<input id="owner-code-title" type="text" style="' + commentInputStyle + '" placeholder="무슨 코드인지 (예: 영어 블로그 클래리티) — 비워 두면 코드를 보고 붙입니다">'
        + '<textarea id="owner-code-text" rows="5" style="' + commentInputStyle + 'margin-top:6px;font-family:ui-monospace,Consolas,monospace;" placeholder="받은 코드나 번호를 그대로 붙여 넣어 주세요"></textarea>'
        + '<input id="owner-code-note" type="text" style="' + commentInputStyle + 'margin-top:6px;" placeholder="어디에 쓸지 등 남길 말 (적지 않아도 됩니다)">'
        + '<div class="df-sub" style="margin-top:4px;">저장하면 AI가 다음 대화에서 블로그에 실제로 깔렸는지 확인하고 블로그 설정 파일에 반영한 뒤 \\'끝남\\'으로 바꿉니다. API 열쇠·토큰·비밀번호 같은 비밀값은 넣지 마세요(저장이 막힙니다).</div>'
        + '<div style="margin-top:6px;"><button class="btn-light" id="owner-code-add">🔑 코드 저장</button> <span id="owner-code-msg" class="df-sub"></span></div></div>';
      const wireCodeWrite = () => {
        const btn = drawerBody.querySelector('#owner-code-add');
        if (!btn) return;
        btn.onclick = () => {
          const code = drawerBody.querySelector('#owner-code-text').value.trim();
          const msg = drawerBody.querySelector('#owner-code-msg');
          if (!code) { msg.textContent = '코드를 먼저 붙여 넣어 주세요.'; return; }
          ownerSend('/api/workflow-map/owner-code', {action: 'add', title: drawerBody.querySelector('#owner-code-title').value.trim(), code, note: drawerBody.querySelector('#owner-code-note').value.trim()}, 'code', msg, [btn]);
        };
      };
      // 대표님이 쓴 줄의 고치기·지우기 단추 자리. spec = {path, base(보낼 값), fields: [[칸 이름, 안내, 현재 값, 여러 줄 여부]], reopen, askDelete}
      const ownerActHtml = (lockText) => '<div id="owner-act" style="margin-top:10px;">'
        + (lockText ? '<div class="df-sub">🔒 ' + esc(lockText) + '</div>' : '<button class="btn-light" data-owner-edit="1">✏️ 고치기</button> <button class="btn-light" data-owner-del="1">🗑️ 지우기</button> <span class="df-sub" id="owner-act-msg"></span>')
        + '</div>';
      const wireOwnerAct = (spec) => {
        const box = drawerBody.querySelector('#owner-act');
        if (!box) return;
        const editBtn = box.querySelector('[data-owner-edit]');
        const delBtn = box.querySelector('[data-owner-del]');
        if (!editBtn || !delBtn) return;
        const msg = box.querySelector('#owner-act-msg');
        delBtn.onclick = () => {
          if (!confirm(spec.askDelete)) return;
          ownerSend(spec.path, Object.assign({}, spec.base, {action: 'delete'}), spec.reopen, msg, [editBtn, delBtn]);
        };
        editBtn.onclick = () => {
          box.innerHTML = spec.fields.map((fd, i) => '<div style="margin-bottom:6px;"><div class="df-sub">' + esc(fd[1]) + '</div>'
            + (fd[3] ? '<textarea rows="4" data-owner-field="' + i + '" style="' + commentInputStyle + '"></textarea>' : '<input type="text" data-owner-field="' + i + '" style="' + commentInputStyle + '">') + '</div>').join('')
            + '<button class="btn-light" data-act="save">저장</button> <button class="btn-light" data-act="cancel">취소</button> <span class="df-sub" id="owner-act-msg"></span>';
          const inputs = Array.from(box.querySelectorAll('[data-owner-field]'));
          inputs.forEach((el, i) => { el.value = spec.fields[i][2]; });
          const saveBtn = box.querySelector('[data-act="save"]');
          const cancelBtn = box.querySelector('[data-act="cancel"]');
          const editMsg = box.querySelector('#owner-act-msg');
          cancelBtn.onclick = () => { box.outerHTML = ownerActHtml(''); wireOwnerAct(spec); };
          saveBtn.onclick = () => {
            const payload = Object.assign({}, spec.base, {action: 'edit'});
            inputs.forEach((el, i) => { payload[spec.fields[i][0]] = el.value.trim(); });
            if (!confirm(spec.askEdit)) return;
            ownerSend(spec.path, payload, spec.reopen, editMsg, [saveBtn, cancelBtn]);
          };
        };
      };
      // 코멘트 달기·고치기(버그·기능·테스트·아이디어 공통). ref = {id} 또는 {ideaKey}
      const sendComment = async (payload) => {
        if (location.protocol === 'file:') return {error: '코멘트 저장은 대시보드 서버(http://localhost:3001/workflow-map)에서 열 때 작동합니다.'};
        try {
          const res = await fetch('/api/workflow-map/work-memo-comment', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload)});
          const out = await res.json().catch(() => ({}));
          return res.ok && out.comments ? out : {error: out.error || '저장하지 못했습니다.'};
        } catch (err) {
          return {error: '저장 오류: ' + err.message};
        }
      };
      const wireComments = (item, ref) => {
        const thread = drawerBody.querySelector('#work-thread');
        const addBtn = drawerBody.querySelector('#work-cmt-btn');
        const box = drawerBody.querySelector('#work-cmt-text');
        const msg = drawerBody.querySelector('#work-cmt-msg');
        if (!thread || !addBtn || !box || !msg) return;
        const draw = () => {
          thread.innerHTML = workThreadHtml(item);
          thread.querySelectorAll('[data-cmt-edit]').forEach((btn) => { btn.onclick = () => openEditor(Number(btn.dataset.cmtEdit)); });
        };
        const openEditor = (i) => {
          draw(); // 고치기 칸은 한 번에 하나
          const c = item.comments[i];
          const row = thread.querySelector('[data-cmt="' + i + '"]');
          row.innerHTML = '<textarea rows="3" style="' + commentInputStyle + '"></textarea>'
            + '<div style="margin-top:5px;"><button class="btn-light" data-act="save">저장</button> <button class="btn-light" data-act="cancel">취소</button> <span class="df-sub"></span></div>';
          const input = row.querySelector('textarea');
          const rowMsg = row.querySelector('span');
          const saveBtn = row.querySelector('[data-act="save"]');
          input.value = c.text;
          input.focus();
          row.querySelector('[data-act="cancel"]').onclick = draw;
          saveBtn.onclick = async () => {
            const text = input.value.trim();
            if (!text) { rowMsg.textContent = '내용을 적어 주세요.'; return; }
            saveBtn.disabled = true;
            rowMsg.textContent = '저장 중…';
            const out = await sendComment(Object.assign({}, ref, {text, index: i, at: c.at}));
            if (out.error) { rowMsg.textContent = out.error; saveBtn.disabled = false; return; }
            item.comments = out.comments;
            draw();
          };
        };
        addBtn.onclick = async () => {
          const text = box.value.trim();
          if (!text) { msg.textContent = '코멘트를 먼저 적어 주세요.'; return; }
          addBtn.disabled = true;
          msg.textContent = '저장 중…';
          const out = await sendComment(Object.assign({}, ref, {text}));
          addBtn.disabled = false;
          if (out.error) { msg.textContent = out.error; return; }
          item.comments = out.comments;
          draw();
          box.value = '';
          msg.textContent = '저장했습니다.';
        };
        draw();
      };
      const workDateText = (w) => String(w.createdAt || '').slice(0, 10) + (w.pc ? ' · ' + w.pc : '');
      // 확인할 날짜(2026-12-06): 오늘이면 '오늘', 지났으면 '기한 지남'
      const MEMO_TODAY = (DATA.workMemos && DATA.workMemos.today) || '';
      const dueState = (w) => (!w.checkOn || w.status !== 'open' ? '' : (w.checkOn < MEMO_TODAY ? 'over' : (w.checkOn === MEMO_TODAY ? 'today' : 'later')));
      const dueText = (w) => (w.checkOn ? '📅 확인 ' + w.checkOn.slice(5).replace('-', '/') + ({over: ' · ⏰ 기한 지남', today: ' · 오늘'}[dueState(w)] || '') : '');
      window.showWorkMemoDetail = (idx) => {
        const w = WORK[idx];
        if (!w) return;
        const kind = WORK_KINDS.find((k) => k[0] === w.kind) || ['', '📝', '메모'];
        const isOpen = w.status === 'open';
        const srcHtml = renderSourceLinksHtml(w, true);
        let html = '<div class="ui-summary-card">'
          + '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:5px;">'
          + '<span class="f-badge ' + (isOpen ? 'warn' : 'ok') + '">' + (isOpen ? '⏳ 열림' : '✅ 끝남') + '</span>'
          + (w.route === 'decision' ? '<span class="ui-pill owner">대표님 결정</span>' : '<span class="ui-pill ai">' + esc(workRouteText(w)) + '</span>')
          + '<span style="font-size:12px;color:#475569;">' + esc(workDateText(w)) + (w.ai ? ' · ' + esc(w.ai) : '') + '</span>'
          + '</div>'
          + '<div style="font-weight:700;color:#0f172a;">' + formatReadableLineHtml(w.title) + '</div>'
          + (w.checkOn ? sec('확인할 날짜') + '<div>' + esc(dueText(w)) + '</div>' : '')
          + (workStageText(w) ? sec('걸린 단계') + '<div>' + (w.stageIds || []).map((id) => '<span class="df-link" data-df="S_' + esc(id) + '">' + esc(WORK_STAGE_CODES[id] || id) + '</span>').join(', ') + '</div>' : '')
          + '</div>';
        let moreWork = sec('처리 길') + '<div>' + esc(workRouteFull(w)) + '</div>'
          + (w.kind === 'code'
            ? sec('코드') + '<pre class="memo-code" style="white-space:pre-wrap;word-break:break-all;font-family:ui-monospace,Consolas,monospace;font-size:12px;background:#f1f5f9;padding:8px;border-radius:6px;">' + esc(w.detail || '') + '</pre>'
            : sec('자세한 내용') + '<div class="memo-full-box">' + formatReadableLineHtml(w.detail || '(자세한 내용 없음)') + '</div>');
        if (w.source) moreWork += sec('어디서 나온 이야기') + '<div class="memo-full-box">' + formatReadableLineHtml(w.source) + '</div>';
        if (!isOpen) moreWork += sec('끝낸 근거 (' + esc(String(w.doneAt || '').slice(0, 10)) + ')') + '<div class="memo-full-box">' + formatReadableLineHtml(w.evidence || '') + '</div>';
        moreWork += srcHtml;
        html += '<details class="ui-more"><summary>자세히 보기 (내용·근거' + (srcHtml ? '·원본' : '') + ')</summary>' + moreWork + '</details>';
        if (w.createdBy === OWNER_NAME) html += ownerActHtml(w.ownerLock);
        html += commentSectionHtml(w);
        show(kind[1] + ' ' + w.title, html);
        wireComments(w, {id: w.id});
        if (w.createdBy === OWNER_NAME && !w.ownerLock && w.kind === 'bug') wireOwnerAct({path: '/api/workflow-map/owner-bug', base: {id: w.id}, reopen: 'bug', askDelete: '이 버그 메모를 지울까요? 되돌릴 수 없습니다.', askEdit: '이 버그 메모를 고칠까요?', fields: [['title', '제목', w.title, false], ['detail', '자세한 내용', w.detail || '', true]]});
        if (w.createdBy === OWNER_NAME && !w.ownerLock && w.kind === 'code') wireOwnerAct({path: '/api/workflow-map/owner-code', base: {id: w.id}, reopen: 'code', askDelete: '이 관리 코드 메모를 지울까요? 되돌릴 수 없습니다.', askEdit: '이 관리 코드 메모를 고칠까요?', fields: [['title', '이름', w.title, false], ['code', '코드', w.detail || '', true]]});
      };
      // 메모함 거름(2026-12-06 대표님: 메모가 쌓이기만 해서 한눈에 못 찾는다 → 한 목록에 모아 거르기).
      // 종류 탭(전체·아이디어·버그·기능·테스트) 위에 열린/끝난 · 내가 정할 것 · 처리 방식 · 단계 · 낱말 찾기를 겹쳐 건다.
      // 탭을 바꿔도 거름은 남고, 지도 위 메모함 단추로 새로 열면 지운다. 아이디어는 단계·처리 방식이 없어 그 거름을 걸면 빠진다.
      const MF_DEFAULT = {kind: 'all', status: 'open', mine: false, due: false, route: '', stage: '', q: ''};
      const MF = Object.assign({}, MF_DEFAULT);
      const MF_KIND_INFO = {all: ['📋', '전체'], idea: ['💡', '아이디어']};
      WORK_KINDS.forEach((k) => { MF_KIND_INFO[k[0]] = [k[1], k[2]]; });
      const MF_KIND_ORDER = ['all', 'idea'].concat(WORK_KINDS.map((k) => k[0]));
      const WORK_STAGE_TITLES = (DATA.workMemos && DATA.workMemos.stageTitles) || {};
      const memoRows = () => {
        const work = WORK.map((w, idx) => ({type: w.kind, idx, isOpen: w.status === 'open', stageIds: w.stageIds || [], route: w.route || '', date: String(w.createdAt || '').slice(0, 10), item: w,
          text: [w.id, w.title, w.detail, w.evidence, w.source, workStageText(w)].concat(workComments(w).map((c) => c.text)).join(' ').toLowerCase()}));
        const ideas = MEMOS.map((m, idx) => ({type: 'idea', idx, isOpen: !!m.pending, stageIds: [], route: '', date: String(m.date || ''), item: m,
          text: [m.title, cleanMemoText(m.idea), m.trigger, cleanMemoText(m.status), m.who].concat(workComments(m).map((c) => c.text)).join(' ').toLowerCase()}));
        // 새 것이 위로(같은 날이면 원래 순서)
        return work.concat(ideas).map((r, i) => Object.assign(r, {order: i})).sort((a, b) => (a.date === b.date ? a.order - b.order : (a.date < b.date ? 1 : -1)));
      };
      const mfWords = () => String(MF.q || '').toLowerCase().split(' ').filter(Boolean);
      const mfIsMine = (r) => r.isOpen && r.route === 'decision';
      const mfPass = (r, skip) => (skip === 'kind' || MF.kind === 'all' || r.type === MF.kind)
        && (skip === 'status' || MF.status === 'all' || (MF.status === 'open') === r.isOpen)
        && (!MF.mine || mfIsMine(r))
        && (!MF.due || (r.item && (dueState(r.item) === 'over' || dueState(r.item) === 'today')))
        && (skip === 'route' || !MF.route || r.route === MF.route)
        && (!MF.stage || r.stageIds.indexOf(MF.stage) >= 0)
        && mfWords().every((t) => r.text.indexOf(t) >= 0);
      const mfExtraCount = () => (MF.mine ? 1 : 0) + (MF.due ? 1 : 0) + (MF.route ? 1 : 0) + (MF.stage ? 1 : 0) + (mfWords().length ? 1 : 0);
      const memoCardHtml = (r, showKind) => {
        const kindTag = showKind ? '<span class="memo-kind-tag">' + MF_KIND_INFO[r.type][0] + ' ' + MF_KIND_INFO[r.type][1] + '</span>' : '';
        if (r.type === 'idea') {
          const m = r.item;
          const plain = cleanMemoText(m.idea);
          const preview = plain.length > 110 ? plain.slice(0, 109) + '…' : plain;
          return '<div class="memo-item' + (m.pending ? '' : ' done') + '" data-memo-idx="' + r.idx + '">'
            + '<div style="display:flex;justify-content:space-between;gap:6px;align-items:center;margin-bottom:4px;">'
            + '<span>' + kindTag + '<span class="f-badge ' + (m.pending ? 'warn' : 'ok') + '">' + (m.pending ? '⏳ 대기' : '✅ 끝남') + '</span></span>'
            + '<span style="font-size:11.5px;color:#64748b;">' + esc(m.date) + ' · ' + esc(m.who) + '</span>'
            + '</div>'
            + '<div style="font-weight:700;font-size:13.5px;color:#0f172a;margin-bottom:5px;line-height:1.45;">' + formatReadableLineHtml(m.title) + (workComments(m).length ? ' <span class="memo-badge">💬' + workComments(m).length + (workNeedsAnswer(m) ? ' 답 필요' : '') + '</span>' : '') + '</div>'
            + '<div style="font-size:12.5px;color:#475569;line-height:1.6;">' + formatReadableLineHtml(preview) + '</div>'
            + '<div style="font-size:11.5px;color:#0d9488;font-weight:600;margin-top:6px;">눌러서 자세히 보기 →</div>'
            + '</div>';
        }
        const w = r.item;
        const isOpen = r.isOpen;
        const plain = String(w.detail || '');
        const codePreview = () => {
          const ci = w.codeInfo || {};
          const parts = [ci.service, (ci.ids || []).join(', ')].filter(Boolean);
          return parts.length ? parts.join(' · ') : '코드 1개';
        };
        const preview = w.kind === 'code' ? codePreview() : (plain.length > 110 ? plain.slice(0, 109) + '…' : plain);
        const ev = String(w.evidence || '');
        const routePill = w.route === 'decision' ? '<span class="ui-pill owner">대표님 결정</span>' : '<span class="ui-pill ai">' + esc(workRouteFull(w)) + '</span>';
        return '<div class="memo-item work ' + esc(w.kind) + (isOpen ? '' : ' done') + '" data-work-memo="' + r.idx + '">'
          + '<div style="display:flex;justify-content:space-between;gap:6px;align-items:center;margin-bottom:4px;">'
          + '<span>' + kindTag + '<span class="f-badge ' + (isOpen ? 'warn' : 'ok') + '">' + (isOpen ? '⏳ 열림' : '✅ 끝남') + (workStageText(w) ? ' · ' + esc(workStageText(w)) : '') + '</span></span>'
          + '<span style="font-size:11.5px;color:#64748b;">' + esc(workDateText(w)) + '</span>'
          + '</div>'
          + '<div style="font-size:11.5px;color:#475569;margin-bottom:4px;">' + routePill + (dueText(w) ? ' · <span style="' + (dueState(w) === 'over' ? 'color:#b91c1c;font-weight:700;' : dueState(w) === 'today' ? 'color:#b45309;font-weight:700;' : '') + '">' + esc(dueText(w)) + '</span>' : '') + '</div>'
          + '<div style="font-weight:700;font-size:13.5px;color:#0f172a;margin-bottom:5px;line-height:1.45;">' + formatReadableLineHtml(w.title) + (workComments(w).length ? ' <span class="memo-badge">💬' + workComments(w).length + (workNeedsAnswer(w) ? ' 답 필요' : '') + '</span>' : '') + '</div>'
          + (preview ? '<div style="font-size:12.5px;color:#475569;line-height:1.6;">' + formatReadableLineHtml(preview) + '</div>' : '')
          + (isOpen ? '' : '<div style="font-size:12px;color:#166534;line-height:1.55;margin-top:4px;"><span class="ui-pill changed">근거</span> ' + formatReadableLineHtml(ev.length > 110 ? ev.slice(0, 109) + '…' : ev) + '</div>')
          + '<div style="font-size:11.5px;color:#0d9488;font-weight:600;margin-top:6px;">눌러서 자세히 보기 →</div>'
          + '</div>';
      };
      const memoListHtml = (rows) => {
        const list = rows.filter((r) => mfPass(r));
        let h = '<div class="df-sub" id="memo-board-count" style="margin-bottom:6px;">' + list.length + '개 보임' + (mfExtraCount() ? ' · 거름 ' + mfExtraCount() + '개 걸림' : '') + '</div>';
        if (!list.length) h += '<div class="df-sub">' + (mfExtraCount() ? '거름에 맞는 메모가 없습니다. 거름을 지워 보세요.' : '해당 메모가 없습니다.') + '</div>';
        return h + list.map((r) => memoCardHtml(r, MF.kind === 'all')).join('');
      };
      const memoBoardHtml = () => {
        const rows = memoRows();
        let h = '<div class="memo-tabs">';
        MF_KIND_ORDER.forEach((k) => {
          const n = rows.filter((r) => (k === 'all' || r.type === k) && mfPass(r, 'kind')).length;
          h += '<button class="memo-tab' + (MF.kind === k ? ' active' : '') + '" data-mf-kind="' + k + '">' + MF_KIND_INFO[k][0] + ' ' + MF_KIND_INFO[k][1] + ' ' + n + '</button>';
        });
        h += '</div>';
        const base = rows.filter((r) => mfPass(r, 'status'));
        const openN = base.filter((r) => r.isOpen).length;
        const mineN = rows.filter(mfIsMine).length;
        h += '<div class="memo-filter-bar">'
          + [['open', '열린 것 ' + openN], ['done', '끝난 것 ' + (base.length - openN)], ['all', '전부 ' + base.length]].map((s) => '<button class="btn-light' + (MF.status === s[0] ? ' active' : '') + '" data-mf-status="' + s[0] + '">' + s[1] + '</button>').join('')
          + '<button class="btn-light' + (MF.due ? ' active' : '') + '" data-mf-due="1" title="확인할 날짜가 오늘이거나 지난 열린 메모">📅 오늘·기한 지남 ' + WORK.filter((w) => dueState(w) === 'over' || dueState(w) === 'today').length + '</button>'
          + '<button class="btn-light' + (MF.mine ? ' active' : '') + '" data-mf-mine="1" title="처리 방식이 대표님 결정 필요인 열린 메모">🙋 내가 정할 것 ' + mineN + '</button>'
          + '</div>';
        const stageIds = [];
        WORK.forEach((w) => (w.stageIds || []).forEach((id) => { if (stageIds.indexOf(id) < 0) stageIds.push(id); }));
        const stageOrder = Object.keys(WORK_STAGE_CODES);
        stageIds.sort((a, b) => stageOrder.indexOf(a) - stageOrder.indexOf(b));
        const opt = (key, value, label) => '<option value="' + esc(value) + '"' + (MF[key] === value ? ' selected' : '') + '>' + esc(label) + '</option>';
        h += '<div class="memo-filter-bar">'
          + '<select class="memo-filter-select" data-mf-select="route">' + opt('route', '', '처리 방식: 전부')
          + Object.keys(WORK_ROUTES).map((k) => opt('route', k, WORK_ROUTES[k].icon + ' ' + WORK_ROUTES[k].label + ' ' + rows.filter((r) => r.route === k && mfPass(r, 'route')).length)).join('') + '</select>'
          + '<select class="memo-filter-select" data-mf-select="stage">' + opt('stage', '', '단계: 전부')
          + stageIds.map((id) => opt('stage', id, (WORK_STAGE_CODES[id] || id) + ' ' + (WORK_STAGE_TITLES[id] || ''))).join('') + '</select>'
          + '<input class="memo-filter-search" type="search" data-mf-search="1" placeholder="낱말 찾기 (예: 고정 댓글)" value="' + esc(MF.q) + '">'
          + (mfExtraCount() ? '<button class="btn-light" data-mf-clear="1">✖ 거름 지우기</button>' : '')
          + '<button class="btn-light" data-open="' + (MF.kind === 'idea' ? 'knowledge/idea-memo.md' : 'knowledge/work-memos.json') + '">📄 원본 파일</button>'
          + '</div>';
        if (MF.kind === 'idea') h += ideaWriteHtml();
        if (MF.kind === 'bug') h += bugWriteHtml();
        if (MF.kind === 'code') h += siteCodesHtml() + codeWriteHtml();
        return h + '<div id="memo-board-list">' + memoListHtml(rows) + '</div>';
      };
      const memoBoardTitle = () => '📝 메모함 · ' + MF_KIND_INFO[MF.kind][1];
      const wireMemoBoard = () => {
        const redraw = () => {
          // 거름을 바꿀 때는 뒤로 가기 기록을 쌓지 않고 그 자리에서 다시 그린다
          drawerTitle.textContent = memoBoardTitle();
          drawerBody.innerHTML = '<div class="df-box">' + memoBoardHtml() + '</div>';
          wire();
          wireMemoBoard();
        };
        drawerBody.querySelectorAll('[data-mf-kind]').forEach((el) => { el.onclick = () => { MF.kind = el.dataset.mfKind; redraw(); }; });
        drawerBody.querySelectorAll('[data-mf-status]').forEach((el) => { el.onclick = () => { MF.status = el.dataset.mfStatus; redraw(); }; });
        drawerBody.querySelectorAll('[data-mf-due]').forEach((el) => { el.onclick = () => { MF.due = !MF.due; if (MF.due) MF.status = 'open'; redraw(); }; });
        drawerBody.querySelectorAll('[data-mf-mine]').forEach((el) => { el.onclick = () => { MF.mine = !MF.mine; if (MF.mine) MF.status = 'open'; redraw(); }; });
        drawerBody.querySelectorAll('[data-mf-select]').forEach((el) => { el.onchange = () => { MF[el.dataset.mfSelect] = el.value; redraw(); }; });
        drawerBody.querySelectorAll('[data-mf-clear]').forEach((el) => { el.onclick = () => { MF.mine = false; MF.due = false; MF.route = ''; MF.stage = ''; MF.q = ''; redraw(); }; });
        const search = drawerBody.querySelector('[data-mf-search]');
        if (search) {
          // 글자를 칠 때는 목록만 바꿔 입력 칸이 커서를 잃지 않게 한다
          search.oninput = () => {
            MF.q = search.value;
            const box = drawerBody.querySelector('#memo-board-list');
            if (!box) return;
            box.innerHTML = memoListHtml(memoRows());
            box.querySelectorAll('[data-memo-idx]').forEach((el) => { el.onclick = () => window.showMemoDetail(Number(el.dataset.memoIdx)); });
            box.querySelectorAll('[data-work-memo]').forEach((el) => { el.onclick = () => window.showWorkMemoDetail(Number(el.dataset.workMemo)); });
          };
          // 다 친 뒤(칸을 떠날 때) 탭 숫자·지우기 단추도 맞춘다
          search.onchange = () => { MF.q = search.value; redraw(); };
        }
        if (MF.kind === 'idea') wireIdeaWrite('pending');
        if (MF.kind === 'bug') wireBugWrite();
        if (MF.kind === 'code') wireCodeWrite();
      };
      // 바깥(메모함 단추·다른 화면 링크·저장 뒤 다시 열기)에서 여는 길. 옛 이름(pending·all·done·bug·bug-all …)도 그대로 받는다.
      window.showMemoList = (mode) => {
        const m = String(mode || 'everything');
        Object.assign(MF, MF_DEFAULT);
        if (m === 'pending' || m === 'all' || m === 'done') {
          MF.kind = 'idea';
          MF.status = m === 'pending' ? 'open' : m;
        } else if (WORK_KINDS.some((k) => m === k[0] || m === k[0] + '-all')) {
          MF.kind = m.replace('-all', '');
          MF.status = m.indexOf('-all') > 0 ? 'all' : 'open';
        } else if (m === 'mine') {
          MF.mine = true;
        }
        show(memoBoardTitle(), memoBoardHtml());
        wireMemoBoard();
      };
      document.querySelectorAll('.todo-chip[data-todo]').forEach((b) => { b.onclick = () => window.showTodo(b.dataset.todo); });
      const memoChip = document.getElementById('todo-memo-chip');
      if (memoChip) memoChip.onclick = () => window.showMemoList('everything');
      // 직접 쓰기·고치기·지우기 저장 뒤 지도를 다시 불러왔으면 그 메모 목록을 다시 연다.
      try {
        const reopenMemo = sessionStorage.getItem('wf-reopen-memo');
        if (reopenMemo) { sessionStorage.removeItem('wf-reopen-memo'); window.showMemoList(reopenMemo); }
      } catch (e) { /* 저장소를 못 쓰면 목록은 다시 열지 않는다 */ }
    })();
    // 다시 불러와도 보던 화면과 쓰던 글을 잃지 않게(2026-12-07 대표님 bug-20261207-1: 새로 보기를 누르면 전부 초기화되고 논의 과정으로 넘어감).
    // 페이지를 떠나기 직전(새로 보기 띠·F5·저장 뒤 다시 불러오기 모두)에 탭·하위 탭·옆 창(마지막으로 연 것)·문장 코멘트 칸·쓰던 글·스크롤을
    // 세션 저장소에 두고, 새 화면이 뜨면 되살린다. 옆 창은 번호가 아니라 바뀌지 않는 열쇠(아이디어 key·메모 id)로 기억한다(새 메모가 생겨도 엉뚱한 줄이 열리지 않게).
    // 저장 버튼으로 다시 불러올 때는 방금 저장한 글이 칸에 다시 들어가지 않게 쓰던 글은 빼고(window.wfSkipDrafts) 화면 위치만 되살린다.
    (function keepViewAcrossReload() {
      const KEY = 'wf-view-state';
      const MAX_AGE_MS = 10 * 60 * 1000; // allow-literal: 10분 넘게 지난 화면 상태는 되살리지 않는다(같은 탭에서 한참 뒤 다시 열 때)
      let lastOpen = null;
      let openTrail = [];
      let isReplaying = false;
      const track = (name, toKey) => {
        const fn = window[name];
        if (typeof fn !== 'function') return;
        window[name] = function (arg) {
          const entry = {name: name, arg: toKey ? toKey(arg) : arg};
          lastOpen = entry;
          if (!isReplaying) {
            if (!drawer.classList.contains('open')) openTrail = [];
            const top = openTrail[openTrail.length - 1];
            if (!top || top.name !== entry.name || JSON.stringify(top.arg) !== JSON.stringify(entry.arg)) {
              openTrail.push(entry);
              if (openTrail.length > 15) openTrail.shift();
            }
          }
          return fn.apply(this, arguments);
        };
      };
      drawerBackBtn.addEventListener('click', () => {
        if (openTrail.length > 1) {
          openTrail.pop();
          lastOpen = openTrail[openTrail.length - 1] || null;
        }
      });
      document.getElementById('drawer-close').addEventListener('click', () => {
        openTrail = [];
        lastOpen = null;
      });
      const ideaList = () => DATA.ideaMemos || [];
      const workList = () => (DATA.workMemos && DATA.workMemos.items) || [];
      track('showTodo'); track('showMemoList'); track('dfShow'); track('openFilePreview');
      track('showMemoDetail', (i) => (ideaList()[i] || {}).key || null);
      track('showWorkMemoDetail', (i) => (workList()[i] || {}).id || null);
      const fields = () => Array.prototype.slice.call(document.querySelectorAll('textarea, input[type="text"]'));
      const fieldKey = (el) => {
        if (el.id) return el.id;
        const box = el.closest('[id]');
        const list = box ? box.querySelectorAll('textarea, input[type="text"]') : [];
        return (box ? box.id : 'doc') + '#' + Array.prototype.indexOf.call(list, el);
      };
      const save = () => {
        try {
          const drafts = {};
          const drawerShut = !drawer.classList.contains('open'); // 닫힌 옆 창에 남은 글은 이미 버린 글이라 모으지 않는다
          if (!window.wfSkipDrafts) fields().forEach((el) => { if (drawerShut && drawer.contains(el)) return; if (el.value && el.value.trim()) drafts[fieldKey(el)] = el.value; });
          const tabBtn = document.querySelector('.tab.active');
          const flowBtn = document.querySelector('.subbtn[data-flow].active');
          const dfBtn = document.querySelector('.dfbtn.active');
          const editor = document.querySelector('.cmt-editor');
          sessionStorage.setItem(KEY, JSON.stringify({
            at: Date.now(),
            tab: tabBtn ? tabBtn.dataset.tab : '',
            flow: flowBtn ? flowBtn.dataset.flow : '',
            dfview: dfBtn ? dfBtn.dataset.dfview : '',
            open: drawer.classList.contains('open') ? lastOpen : null,
            openTrail: drawer.classList.contains('open') ? openTrail.slice() : [],
            editorKey: editor ? editor.dataset.editorKey : '',
            drafts: drafts,
            scrollY: window.scrollY,
            drawerScroll: drawerBody.scrollTop,
          }));
        } catch (e) { /* 저장소를 못 쓰면 되살리지 못할 뿐 다시 불러오기는 그대로 */ }
      };
      window.wfSaveView = save;
      window.addEventListener('beforeunload', save);
      let st = null;
      try { st = JSON.parse(sessionStorage.getItem(KEY) || 'null'); sessionStorage.removeItem(KEY); } catch (e) { st = null; }
      if (!st || !(Date.now() - st.at < MAX_AGE_MS)) return;
      if (st.tab && document.querySelector('.tab[data-tab="' + st.tab + '"]')) switchTab(st.tab);
      if (st.flow && document.querySelector('.subbtn[data-flow="' + st.flow + '"]')) switchFlowSub(st.flow);
      if (st.dfview) { const b = document.querySelector('.dfbtn[data-dfview="' + st.dfview + '"]'); if (b) b.click(); }
      // 저장 뒤 메모 목록을 다시 여는 길(wf-reopen-memo)이 이미 옆 창을 열었으면 그쪽을 따른다.
      // bug-20261208-4: 앞 화면 이동 기록(openTrail)을 순서대로 되살려 새로고침 뒤에도 ← 뒤로 버튼이 살아 있게 한다.
      const trail = (Array.isArray(st.openTrail) && st.openTrail.length) ? st.openTrail : (st.open ? [st.open] : []);
      if (trail.length && !drawer.classList.contains('open')) {
        isReplaying = true;
        const restored = [];
        try {
          for (const item of trail) {
            if (!item || !item.name || typeof window[item.name] !== 'function') continue;
            let arg = item.arg;
            if (item.name === 'showMemoDetail') arg = ideaList().findIndex((m) => m.key === arg);
            if (item.name === 'showWorkMemoDetail') arg = workList().findIndex((w) => w.id === arg);
            const needsIndex = item.name === 'showMemoDetail' || item.name === 'showWorkMemoDetail';
            if (needsIndex && (arg === -1 || arg == null)) continue;
            try {
              window[item.name](arg);
              restored.push(item);
            } catch (e) { /* 되살리지 못한 단계는 건너뛴다 */ }
          }
        } finally {
          isReplaying = false;
          openTrail = restored;
          lastOpen = restored.length ? restored[restored.length - 1] : null;
        }
      }
      if (st.editorKey) {
        const b = Array.prototype.find.call(document.querySelectorAll('.cmt-btn[data-cmt-key]'), (x) => x.dataset.cmtKey === st.editorKey);
        if (b) b.click();
      }
      setTimeout(() => {
        const left = [];
        Object.keys(st.drafts || {}).forEach((k) => {
          const el = fields().find((f) => fieldKey(f) === k);
          if (el && !el.value) el.value = st.drafts[k];
          else if (!el) left.push(st.drafts[k]);
        });
        window.scrollTo(0, st.scrollY || 0);
        drawerBody.scrollTop = st.drawerScroll || 0;
        if (!left.length) return;
        // 자리를 못 찾은 글도 버리지 않는다: 화면 아래에 모아 보여 준다.
        const box = document.createElement('div');
        box.id = 'wf-lost-drafts';
        box.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:9999;max-width:420px;padding:12px;border-radius:10px;background:#fff7ed;border:1px solid #fb923c;box-shadow:0 4px 16px rgba(0,0,0,.25);font-size:14px;color:#111';
        const head = document.createElement('div');
        head.textContent = '새로 보기 전에 쓰던 글입니다. 원래 칸을 찾지 못해 여기 둡니다(복사해서 다시 붙여 넣으세요).';
        const ta = document.createElement('textarea');
        ta.readOnly = true;
        ta.style.cssText = 'width:100%;min-height:80px;margin-top:6px';
        ta.value = left.join(String.fromCharCode(10, 10));
        const close = document.createElement('button');
        close.textContent = '닫기';
        close.style.marginTop = '6px';
        close.onclick = () => box.remove();
        box.appendChild(head); box.appendChild(ta); box.appendChild(close);
        document.body.appendChild(box);
      }, 400); // allow-literal: 옆 창 파일 미리보기처럼 늦게 그려지는 칸이 생길 때까지 잠깐 기다린다
    })();
    // 열어 둔 화면이 낡지 않게: 2분마다 서버에 지금 지도 지문을 물어 다르면 "새 지도" 띠를 띄운다(2026-12-04 사용자: 발행했는데 지도가 그대로).
    (function watchNewerMap() {
      const WF_SIG = ${JSON.stringify(state.contentSignature || '')};
      if (!WF_SIG || !/^https?:/.test(location.protocol)) return;
      let shown = false;
      const check = async () => {
        if (shown || document.hidden) return;
        try {
          const r = await fetch('/api/workflow-map/stamp', {cache: 'no-store'});
          if (!r.ok) return;
          const j = await r.json();
          if (j && j.sig && j.sig !== WF_SIG) {
            shown = true;
            const bar = document.createElement('button');
            bar.id = 'wf-newer-bar';
            bar.textContent = '🔄 지도 내용이 바뀌었습니다 · 눌러서 새로 보기';
            bar.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);z-index:9999;padding:10px 18px;border:0;border-radius:999px;background:#2563eb;color:#fff;font-size:15px;font-weight:700;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.3)';
            bar.onclick = () => location.reload();
            document.body.appendChild(bar);
          }
        } catch (e) { /* 서버가 꺼져 있으면 조용히 넘어간다 */ }
      };
      setInterval(check, 120000);
      document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    })();
    const btnFlow04 = document.getElementById('btn-open-flow-04');
    if (btnFlow04) {
      btnFlow04.onclick = () => { switchTab('flow'); switchFlowSub('synergy'); };
    }
    const btnWfRemotePull = document.getElementById('btn-wf-remote-pull');
    if (btnWfRemotePull) {
      btnWfRemotePull.onclick = async () => {
        if (!/^https?:/.test(location.protocol)) {
          alert('대시보드 서버로 열었을 때만 다른 PC 내용을 받을 수 있습니다.');
          return;
        }
        const origLabel = '🔄 다른 PC 내용 받기';
        btnWfRemotePull.disabled = true;
        btnWfRemotePull.textContent = '받는 중...';
        try {
          const res = await fetch('/api/remote-pull', {method: 'POST'});
          const data = await res.json();
          if (!res.ok || !data.ok) {
            alert('다른 PC 내용 받기 실패:\\n' + (data.message || data.error || '알 수 없는 오류'));
            btnWfRemotePull.disabled = false;
            btnWfRemotePull.textContent = origLabel;
            return;
          }
          if (data.upToDate) {
            btnWfRemotePull.textContent = '✅ 이미 최신';
            setTimeout(() => {
              btnWfRemotePull.disabled = false;
              btnWfRemotePull.textContent = origLabel;
            }, 2500); // allow-literal: 상태 표시 유지 시간
            return;
          }
          if (data.needsServerRestart) {
            alert('새 내용을 받았습니다! 서버 코드가 바뀌어 바탕화면 아이콘으로 다시 열면 새 기능이 반영됩니다.');
          }
          location.reload();
        } catch (err) {
          alert('다른 PC 내용 받기 실패: ' + err.message);
          btnWfRemotePull.disabled = false;
          btnWfRemotePull.textContent = origLabel;
        }
      };
    }
  </script>
</body>
</html>
`;
}

// 파일 이름 → 그리는 함수. 파일 목록은 받기 도구와 같이 쓰는 scripts/workflow-map-outputs.mjs 한 곳에서 온다.
const MAP_RENDERERS = Object.freeze({
  'README.md': renderReadme,
  '00-overview-flow.md': renderMermaidOverview,
  '01-youtube-flow.md': renderMermaidYoutube,
  '02-blog-community-flow.md': renderMermaidBlogCommunity,
  '03-rules-skills-refs-flow.md': renderMermaidRulesRefs,
  '04-research-synergy-flow.md': renderMermaidResearchSynergy,
  'workflow-mindmap.mm.md': renderMindmap,
  'ai-summary.md': renderAiSummary,
  'viewer.html': renderViewerHtml,
});

// 지도를 다시 그려도 내용이 그대로면 파일을 건드리지 않는다(2026-12-05 사용자).
// 전에는 그릴 때마다 맨 위 "갱신" 시각만 바뀐 파일 9개가 남아, 다른 PC가 지도를 올린 다음 날 받기가 멈췄다.
// 시각 자리를 이 표시로 비워 두고 그린 뒤, 이미 있는 파일과 시각만 다른지 견준다.
export const MAP_STAMP_TOKEN = '@@WORKFLOW_MAP_STAMP@@';
const MAP_STAMP_RE = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2} KST/; // toKstStamp 모양

/** 시각 자리를 비워 두고 그린 지도(template)가 이미 있는 파일(previous)과 시각만 다른가. 줄바꿈(CRLF·LF) 차이는 무시한다. */
export function sameExceptStamp(template, previous, token = MAP_STAMP_TOKEN) {
  if (typeof template !== 'string' || typeof previous !== 'string' || !previous) return false;
  const norm = (s) => s.replace(/\r\n/g, '\n');
  const tpl = norm(template);
  const prev = norm(previous);
  const parts = tpl.split(token);
  if (parts.length === 1) return tpl === prev;
  if (!prev.startsWith(parts[0])) return false;
  const found = MAP_STAMP_RE.exec(prev.slice(parts[0].length));
  if (!found) return false;
  return parts.join(found[0]) === prev;
}

/**
 * 그린 지도들을 쓴다. 시각만 다른 파일은 쓰지 않고(깃에 바뀐 파일로 남지 않게) 파일 시각만 지금으로 둔다
 * (대시보드 서버는 파일 시각으로 "1분 지난 지도는 다시 그리기"를 판단한다. 깃은 내용만 본다).
 * @param {string} outDir
 * @param {Array<[string, string]>} templates [파일 이름, 시각 자리를 MAP_STAMP_TOKEN으로 둔 내용]
 * @param {string} stamp 이번에 바뀐 파일에 넣을 시각
 */
export function writeMapOutputs(outDir, templates, stamp, {projectDir = outDir, touchAt = new Date()} = {}) {
  mkdirSync(outDir, {recursive: true});
  const filesWritten = [];
  const filesUnchanged = [];
  for (const [name, template] of templates) {
    const target = join(outDir, name);
    const rel = relative(projectDir, target).replace(/\\/g, '/');
    if (sameExceptStamp(template, readTextSafe(target))) {
      try { utimesSync(target, touchAt, touchAt); } catch { /* 파일 시각을 못 바꿔도 지도는 그대로 쓸 수 있다 */ }
      filesUnchanged.push(rel);
      continue;
    }
    writeFileSync(target, template.split(MAP_STAMP_TOKEN).join(stamp), 'utf8');
    filesWritten.push(rel);
  }
  return {filesWritten, filesUnchanged};
}

// 명령 줄 출력 한 줄(토큰 절약 묶음 3-2, 12/17: 71줄 JSON → 한 줄, 자세히는 --json)
export function mapRunLine(r) {
  const c = r?.counts ?? {};
  return `지도 다시 만듦 ${r?.generatedAt ?? ''} · 단계 ${c.stagesOk ?? '?'}/${c.stagesTotal ?? '?'} 정상(낡음 ${c.stagesStale ?? '?'}·깨짐 ${c.stagesBroken ?? '?'}·대기 ${c.stagesWaiting ?? '?'}) · 새로 쓴 파일 ${r?.filesWritten?.length ?? 0}개${r?.ok === false ? ' · 깨진 단계 있음(--json으로 자세히)' : ''}`;
}

/**
 * 전체 워크플로우 연결 지도 9종을 생성해 knowledge/workflow-map/에 저장한다. 내용이 그대로인 파일은 쓰지 않는다.
 */
export async function generateWorkflowMaps(projectDir, {now = new Date(), outDir = join(projectDir, 'knowledge', 'workflow-map')} = {}) {
  const state = await scanWorkflowState(projectDir, {now});
  const stampFree = {...state, generatedAt: MAP_STAMP_TOKEN};
  const templates = WORKFLOW_MAP_OUTPUT_FILES.map((name) => {
    const render = MAP_RENDERERS[name];
    if (!render) throw new Error(`지도 파일 ${name}을 그리는 함수가 없다(scripts/workflow-map-outputs.mjs와 MAP_RENDERERS를 같이 고친다)`);
    return [name, render(stampFree)];
  });
  const {filesWritten, filesUnchanged} = writeMapOutputs(outDir, templates, state.generatedAt, {projectDir, touchAt: new Date()});
  const fixForHistory = buildFixList(state);
  const activeTodoKeys = [
    ...fixForHistory.stale.filter((r) => r.who !== '합의 보류(참고)').map((r) => todoKeyOf('stale', r)),
    ...fixForHistory.cleanup.filter((r) => r.who !== '합의 보류(참고)').map((r) => todoKeyOf('cleanup', r)),
  ];

  return {
    ok: state.counts.stagesBroken === 0,
    generatedAt: state.generatedAt,
    counts: state.counts,
    filesWritten,
    filesUnchanged,
    stageStatuses: Object.fromEntries([...state.stageStates.entries()].map(([id, v]) => [id, v.status])), // 단계 불 색깔(D-2 이력 재료)
    activeTodoKeys,
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const projectDir = dirname(dirname(fileURLToPath(import.meta.url)));
  const result = await generateWorkflowMaps(projectDir, {now: new Date()});
  console.log(process.argv.includes('--json') ? JSON.stringify(result, null, 2) : mapRunLine(result));
}
