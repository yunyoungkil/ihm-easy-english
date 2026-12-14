#!/usr/bin/env node
// 디자인 재료 서랍 1묶음(2026-12-06 대표님 확정, 논의 2026-12-06-plan-design-reference-drawer).
// 대표님이 링크(유튜브·다른 사이트)나 가진 영상 파일을 주면: 받고(로그인 없이) → 장면이 바뀌는 곳마다 그림을 따고 →
// 대표님이 "모션이 좋아서" 등 이유를 말한 구간은 촘촘히 딴다 → AI가 프레임 단위 구현 프롬프트를 "가져올 기법 / 두고 올 것" 두 칸으로 쓴다.
// 기획 때는 영상을 다시 보지 않고 이 글(data/youtube/design-drawer.json)과 대표 그림 1장만 본다.
//
// 지킬 선(대표님 12/06): 받기는 로그인 없이·몇 편만(채널 계정과 엮지 않음, 쿠키 옵션을 절대 넘기지 않는다).
// 받은 영상·그림은 public/reference/design-drawer/(git 제외, 구글 드라이브로 두 PC 공유)에만 두고 저장소·우리 영상에 넣지 않는다.
// 똑같은 화면에 1%를 더해도 베끼기다 — 기법·원리만 가져오고 그 영상만의 그림·캐릭터·문구·배치·색 조합은 두고 온다.
//
// 쓰는 법(npm run drawer -- ...):
//   add <주소|파일> [--title=제목]           받기 + 장면 찾기 + 장면마다 그림 1장
//   pick <id> --scene=N --why="스타일이 좋아서"           장면 하나 고르기
//   pick <id> --from=12.3 --to=15 --why="모션이 좋아서" [--fps=8]   움직임 구간 촘촘히
//   tag <id> --cats="화면 구성,모션그래픽" --take="옮길 원리" --leave="두고 올 것"   ② 꼬리표 한 번
//   prompt <id> <고른 번호> --take="가져올 기법" --leave="두고 올 것" --prompt="프레임 단위 구현 프롬프트"
//   list                                      서랍 목록과 AI가 프롬프트를 쓸 차례인 것
//   show <id>                                 기획용 글(고른 장면·이유·프롬프트)
//   query <키워드> [--stage=Y2] [--limit=5]    모든 에이전트용 지식서랍 검색 + 팩트체크 선별 수칙 출력
import {execFile} from 'node:child_process';
import {existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync} from 'node:fs';
import {removeFileSync, writeFileRetrySync} from './fs-safe.mjs';
import {basename, dirname, extname, isAbsolute, join, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {hostname, tmpdir} from 'node:os';
import {promisify} from 'node:util';
import {findBannedTerms} from './banned-terms.mjs';
import {safeDeleteSyncedPathSync} from './pc-sync.mjs';

const execFileAsync = promisify(execFile);

export const DRAWER_INDEX_REL = 'data/youtube/design-drawer.json';
export const DRAWER_CATALOG_REL = 'data/youtube/design-drawer-catalog.md';
export const DRAWER_POLICY_REL = 'knowledge/playbooks/design-drawer-policy.md';
export const DRAWER_MEDIA_REL = 'public/reference/design-drawer';
export const DRAWER_CATEGORIES = Object.freeze(['화면 구성', '모션그래픽', '자막 모양', '글자 모양', '색']);
export const PICK_KINDS = Object.freeze(['scene', 'motion']);
const VIDEO_EXT_RE = /\.(mp4|mov|webm|mkv|avi|m4v)$/i;
const FRAME_WIDTH = 960; // allow-literal: 그림 가로 960px(글자 모양이 읽히고 파일은 작게)
const MOTION_FPS_DEFAULT = 8; // allow-literal: 움직임 구간은 초당 8장(0.125초 간격이면 튀어나오기·밀기 순서가 보인다)
const MOTION_MAX_SECONDS = 10; // allow-literal: 움직임 구간 상한 10초(그 이상은 장면을 나눠 고른다)
const BROWSE_EVERY_SECONDS = 5; // allow-literal: 긴 장면 안에서도 5초마다 한 장(장면 전환 없이 모션그래픽이 이어지는 쇼츠는 장면이 1개뿐이었다, 12/06 실측)
const FALLBACK_SCENE_THRESHOLD = 0.3; // allow-literal: 장면 찾기 도구가 없는 PC의 영상 편집 도구 장면 바뀜 기준(흔히 쓰는 0.3)
const TOOL_TIMEOUT_MS = 20 * 60 * 1000; // allow-literal: 받기·장면 찾기 한 번 상한 20분(10분 영상 장면 찾기 실측 약 1분)

const nowIso = () => new Date().toISOString();
const round2 = (n) => Math.round(Number(n) * 100) / 100;

// ---- 순수 함수(시험 대상) ----------------------------------------------------------------

/** 저장된 서랍을 읽는다. 없거나 깨졌으면 빈 서랍. */
export function loadDrawer(projectDir) {
  const p = join(projectDir, DRAWER_INDEX_REL);
  if (!existsSync(p)) return {items: []};
  try {
    const j = JSON.parse(readFileSync(p, 'utf8').replace(/^﻿/, ''));
    const items = Array.isArray(j?.items) ? j.items : [];
    const customIntents = Array.isArray(j?.customIntents) ? j.customIntents.map((x) => String(x || '').trim()).filter(Boolean) : [];
    const comboSynergies = Array.isArray(j?.comboSynergies) ? j.comboSynergies : [];
    const deletedLog = Array.isArray(j?.deletedLog) ? j.deletedLog : [];
    const deletedIds = Array.isArray(j?.deletedIds) ? j.deletedIds.map((x) => String(x || '').trim()).filter(Boolean) : [];
    const removedSourceIndexIds = Array.isArray(j?.removedSourceIndexIds) ? j.removedSourceIndexIds.map((x) => String(x || '').trim()).filter(Boolean) : [];
    const hiddenSourceIndexIds = Array.isArray(j?.hiddenSourceIndexIds) ? j.hiddenSourceIndexIds.map((x) => String(x || '').trim()).filter(Boolean) : [];
    return {
      items,
      ...(customIntents.length ? {customIntents} : {}),
      ...(comboSynergies.length ? {comboSynergies} : {}),
      ...(deletedLog.length ? {deletedLog} : {}),
      ...(deletedIds.length ? {deletedIds} : {}),
      ...(removedSourceIndexIds.length ? {removedSourceIndexIds} : {}),
      ...(hiddenSourceIndexIds.length ? {hiddenSourceIndexIds} : {}),
    };
  } catch {
    return {items: []};
  }
}

export function saveDrawer(projectDir, drawer, {writeFile = writeFileRetrySync} = {}) {
  const p = join(projectDir, DRAWER_INDEX_REL);
  mkdirSync(dirname(p), {recursive: true});
  const payload = {
    items: drawer.items,
    ...(Array.isArray(drawer.customIntents) && drawer.customIntents.length ? {customIntents: drawer.customIntents} : {}),
    ...(Array.isArray(drawer.comboSynergies) && drawer.comboSynergies.length ? {comboSynergies: drawer.comboSynergies} : {}),
    ...(Array.isArray(drawer.deletedLog) && drawer.deletedLog.length ? {deletedLog: drawer.deletedLog} : {}),
    ...(Array.isArray(drawer.deletedIds) && drawer.deletedIds.length ? {deletedIds: drawer.deletedIds} : {}),
    ...(Array.isArray(drawer.removedSourceIndexIds) && drawer.removedSourceIndexIds.length ? {removedSourceIndexIds: drawer.removedSourceIndexIds} : {}),
    ...(Array.isArray(drawer.hiddenSourceIndexIds) && drawer.hiddenSourceIndexIds.length ? {hiddenSourceIndexIds: drawer.hiddenSourceIndexIds} : {}),
  };
  // 카드 원본은 잠깐 잠겨도 몇 번 다시 쓴다(끝내 실패면 던짐 — 진짜 저장 실패).
  writeFile(p, `${JSON.stringify(payload, null, 2)}\n`);
  // 요약 목록은 원본에서 다시 만들 수 있으니, 끝내 못 써도 요청을 실패로 돌리지 않는다(카드는 이미 저장됨 → 화면에 오류가 뜨면 대표님이 또 넣어 같은 카드가 두 장 생김, bug-20261212-7).
  const catPath = join(projectDir, DRAWER_CATALOG_REL);
  try {
    writeFile(catPath, `${renderDrawerCatalog(drawer)}\n`);
    return {catalogOk: true};
  } catch (e) {
    console.warn(`[지식서랍] 요약 목록(${DRAWER_CATALOG_REL}) 저장 실패 — 카드는 저장됨, 다음 저장 때 다시 씀: ${e?.message ?? e}`);
    return {catalogOk: false, catalogError: String(e?.message ?? e)};
  }
}

const CATEGORY_RULES = [
  ['화면 구성', /구성|배치|레이아웃|구도|분할|프레임|여백|카드|시선|화면|스토리보드|썸네일|후킹|배너|로고|아이콘|표지|포스터|일러스트|인포그래픽|도해|시안/],
  ['모션그래픽', /모션|움직임|애니|전환|트랜지션|트렌지션|박자|속도|줌|슬라이드|등장|사라/],
  ['자막 모양', /자막|캡션|말풍선|강조띠|하단|띠/],
  ['글자 모양', /글자|폰트|글꼴|타이포|굵기|크기|제목|문구/],
  ['색', /색|컬러|톤|대비|배경색|형광|팔레트|명암/],
];

/** 가져오는 의도 문장에서 5대 카테고리를 자동 분류한다(해당 없으면 ['기타']). */
export function classifyIntentCategories(intent) {
  const text = String(intent || '').trim();
  if (!text) return ['기타'];
  const hits = CATEGORY_RULES.filter(([, re]) => re.test(text)).map(([cat]) => cat);
  return hits.length ? hits : ['기타'];
}

// ---- 지식서랍 1-1: 수시 입력 4종(영상·이미지·블로그/웹·붙여넣기) + 의도 버튼 2줄 ----
export const KNOWLEDGE_INPUT_KINDS = Object.freeze(['video', 'image', 'web', 'paste']);
export const KNOWLEDGE_INTENT_LINE1 = Object.freeze(['강의·노하우', '대본·스토리텔링']);
export const KNOWLEDGE_INTENT_LINE2 = Object.freeze(['화면 구도·레이아웃', '모션·전환', '색·배색', '자막·타이포', '편집 호흡', '썸네일·후킹']);

// ---- 지식서랍 1-2: 적용 단계·대기열 묶음(최대 3편)·위키/외부 참고자료 경로 색인 ----
export const KNOWLEDGE_STAGES = Object.freeze(['Y2', 'Y3', 'Y4', 'B2', 'E2']);
export const KNOWLEDGE_STATUSES = Object.freeze(['queued', 'analyzing', 'ready', 'hold', 'merged']);
export const KNOWLEDGE_QUEUE_BATCH_SIZE = 3; // allow-literal: 대기열 1회 분석 묶음 상한 3편(지식서랍 1-2 확정)
export const KNOWLEDGE_PRINCIPLES_COUNT = 3; // allow-literal: 핵심 원리 3줄 고정(지식서랍 2-1 확정)
export const KNOWLEDGE_CAPTURE_MAX = 3; // allow-literal: 영상 캡처 시점 상한 3곳(지식서랍 2-1 확정)
export const KNOWLEDGE_MANUAL_CAPTURE_MAX = 30; // allow-literal: 수동·Gem 타임스탬프 캡처 상한 30곳(2026-12-09 확정)
export const KNOWLEDGE_MOTION_FRAMES_PER_POINT = 5; // allow-literal: 모션·전환 1시점 기본 연속 프레임 5장(4~6장)
export const KNOWLEDGE_MANUAL_TOTAL_FRAMES_MAX = 80; // allow-literal: 수동·모션 1회 추출 전체 프레임 폭증 방지 상한
export const KNOWLEDGE_CAPTURE_WINDOW_SEC = 1; // allow-literal: 2-0 사전 실측 기반 앞뒤 오차 보정 1초
export const KNOWLEDGE_RECENT_WINDOW = 3; // allow-literal: 직전 2~3편 중복 배제 기본값 3편(지식서랍 4-1 확정)
export const KNOWLEDGE_SELECT_MAX = 3; // allow-literal: 단계별 1회 자동 선별 상한 3장(지식서랍 4-1 확정)
export const KNOWLEDGE_VERDICT_MIN_EPISODES = 2; // allow-literal: 1편 성적으로 보류 금지, 2~3편 누적 추세 기준(지식서랍 5-1 확정)
export const KNOWLEDGE_BLOG_MIN_DAYS = 30; // allow-literal: 블로그 서치 콘솔 사후 검증 30일 기준(지식서랍 5-2 확정)
export const KNOWLEDGE_COMBO_MIN_SIZE = 2; // allow-literal: 통한 조합 시너지 최소 카드 수 2장(지식서랍 5-2 확정)
export const AGENT_DRAWER_VERIFY_RULE = '열람 수칙(2026-12-08): 그대로 흡수 금지 → ① 최신 공식 정책·사실 팩트체크 ② 우리 채널(3060 국내파·안전선 23개·실측) 대조 ③ 답할 때 "우리한테 쓸 것 / 사실과 다르거나 안 맞아 버릴 것"을 근거와 함께 짧게 나눠 보고';
export const KNOWLEDGE_SOURCE_INDEX = Object.freeze([
  {id: 'wiki-voice-card', kind: 'wiki', title: '대표님 말하기 결 카드', path: 'knowledge/creator-voice-card.md', stages: ['Y2', 'Y3'], categories: ['강의·노하우'], tags: ['대본·스토리텔링', '강의·노하우'], note: '담백한 입말·진행자 전개 무기 5종·어미 교차 예시'},
  {id: 'wiki-pedagogy', kind: 'wiki', title: '쉽게 이해시키는 설명 도구 서랍', path: 'knowledge/pedagogy-toolbox-2026-11-26.md', stages: ['Y2', 'Y3'], categories: ['강의·노하우'], tags: ['강의·노하우', '대본·스토리텔링'], note: '6개 영어 채널 실측 설명 무기 5종·비유·이해 호흡'},
  {id: 'wiki-effects', kind: 'wiki', title: '영상 효과·카메라 샷 참고 도구 상자', path: 'knowledge/video-effects-toolbox-2026-11-23.md', stages: ['Y3', 'Y4'], categories: ['모션그래픽', '화면 구성'], tags: ['모션·전환', '화면 구도·레이아웃', '편집 호흡'], note: '영상 효과 50종 + 카메라 샷 14종(인물 실사·2D 모션 번역)·편집·빛·색 연출 사전'},
  {id: 'wiki-click-refs', kind: 'wiki', title: '클릭 사례 모음', path: 'knowledge/click-references.md', stages: ['Y2', 'Y3'], categories: ['화면 구성'], tags: ['썸네일·후킹', '화면 구도·레이아웃'], note: '타 분야 클릭 심리·제목·썸네일 실전 사례 모음'},
  {id: 'wiki-ai-craft', kind: 'wiki', title: 'AI 티 제거 제작 공예·레퍼런스 5축', path: 'knowledge/ai-craft-research-2026-11-21.md', stages: ['Y3', 'Y4'], categories: ['화면 구성', '색'], tags: ['화면 구도·레이아웃', '색·배색', '자막·타이포'], note: '실사·영상·이미지 공예 및 레이아웃·색·시선 5축 분석'},
  {id: 'wiki-visual-refs', kind: 'wiki', title: '레퍼런스 영상 비주얼 분석 기록', path: 'knowledge/visual-reference-analysis.md', stages: ['Y3', 'Y4'], categories: ['화면 구성', '모션그래픽'], tags: ['화면 구도·레이아웃', '모션·전환', '편집 호흡'], note: '경쟁/레퍼런스 화면 구성·모션·카메라 누적 분석'},
  {id: 'wiki-blog-seo', kind: 'wiki', title: '블로그 SEO·키워드·제휴 실증 자료집', path: 'knowledge/blog-seo-affiliate-research-2026-11-26.md', stages: ['B2', 'E2'], categories: ['강의·노하우'], tags: ['강의·노하우'], note: '구글·네이버·애드센스·쿠팡 제휴 블로그 실증 근거'},
  {id: 'ref-anthropic-intro', kind: 'reference', title: '모션·타이포 인트로 레퍼런스', path: 'public/reference/anthropic_intro.gif', stages: ['Y3', 'Y4'], categories: ['모션그래픽', '글자 모양'], tags: ['모션·전환', '자막·타이포'], note: '외부 참고자료 · 미니멀 타이포 인트로 모션 참고'},
  {id: 'ref-blog-benchmarks', kind: 'reference', title: '블로그 상위 글 벤치마크 22편 참고 폴더', path: 'public/reference/blog-benchmarks-2026-11-28', stages: ['B2', 'E2'], categories: ['강의·노하우'], tags: ['강의·노하우', '대본·스토리텔링'], note: '외부 참고자료 · 상위 블로그 글 호흡·비교표 구조 참고'},
  {id: 'ref-video-editing-8', kind: 'reference', title: '영상 스토리텔링·호흡·색감·편집 분석 8편', path: 'public/reference/analysis_reference/영상편집에 관한 분석 자료', stages: ['Y2', 'Y3', 'Y4'], categories: ['화면 구성', '모션그래픽', '색'], tags: ['편집 호흡', '색·배색', '대본·스토리텔링'], note: '외부 참고자료 · 스토리텔링·편집 호흡·색감 분석 문서 8편'},
  {id: 'ref-kallaway-storytelling', kind: 'reference', title: '칼라웨이 유튜브 성장·스토리텔링·연출 분석 8편', path: 'public/reference/analysis_reference/분석완료/Kallaway_유튜브성장_스토리텔링_연출벤치마킹', stages: ['Y2', 'Y3'], categories: ['강의·노하우'], tags: ['대본·스토리텔링', '썸네일·후킹', '강의·노하우'], note: '외부 참고자료 · 스토리텔링 전개·시청 심리·화면 차별화 8편'},
]);

const BLOG_STAGE_RE = /블로그|SEO|서치콘솔|애드센스|쿠팡|가전|포스팅|글쓰기/i;
const YOUTUBE_STAGE_RE = /유튜브|조회수|구독|기획|소재|대본|스토리|후킹|편집/i;
const VISUAL_CATS = new Set(['화면 구성', '모션그래픽', '자막 모양', '글자 모양', '색', '이미지']);

/** 입력 유형·의도·카테고리로 적용 단계(Y2/Y3/Y4/B2/E2)를 추론한다. */
export function inferTargetStages({inputKind = 'video', intentTags = [], memo = '', categories = []} = {}) {
  const tags = Array.isArray(intentTags) ? intentTags : [];
  const cats = Array.isArray(categories) ? categories : [];
  const text = [...tags, String(memo || ''), ...cats].join(' ');
  const picked = new Set();

  if (inputKind === 'image' || cats.some((c) => VISUAL_CATS.has(c))) {
    picked.add('Y3');
    picked.add('Y4');
    if (tags.includes('썸네일·후킹') || /썸네일|후킹|스토리보드|제목/i.test(text)) picked.add('Y2');
  }
  if (BLOG_STAGE_RE.test(text)) {
    picked.add('B2');
    picked.add('E2');
  }
  if (tags.includes('강의·노하우') || cats.includes('강의·노하우') || YOUTUBE_STAGE_RE.test(text)) {
    picked.add('Y2');
    picked.add('Y3');
  }
  if (!picked.size) {
    const fallback = (inputKind === 'web' || inputKind === 'paste') ? ['Y2', 'Y3', 'B2', 'E2'] : ['Y2', 'Y3', 'Y4'];
    fallback.forEach((s) => picked.add(s));
  }
  return KNOWLEDGE_STAGES.filter((s) => picked.has(s));
}

/** 구형 서랍 항목도 1-2 통합 스키마(inputKind·status·targetStages)로 정규화한다. */
export function normalizeDrawerItem(item) {
  if (!item || typeof item !== 'object') return item;
  const inputKind = KNOWLEDGE_INPUT_KINDS.includes(item.inputKind)
    ? item.inputKind
    : (item.imagePath ? 'image' : (item.pastedText ? 'paste' : (item.webExcerpt ? 'web' : 'video')));
  const status = KNOWLEDGE_STATUSES.includes(item.status)
    ? item.status
    : ((Array.isArray(item.picks) && item.picks.some((p) => p?.prompt)) || item.tags?.take ? 'ready' : 'queued');
  const rawStages = Array.isArray(item.targetStages) ? item.targetStages.filter((s) => KNOWLEDGE_STAGES.includes(s)) : [];
  const targetStages = rawStages.length
    ? KNOWLEDGE_STAGES.filter((s) => rawStages.includes(s))
    : inferTargetStages({inputKind, intentTags: item.intentTags, memo: item.intent, categories: item.categories});
  return {...item, inputKind, status, targetStages};
}

/** 대기열(status === 'queued')에서 대표님 우선 분석 요청(analysisRequestedAt)을 먼저, 그다음 오래된 순으로 1회 최대 3편씩 꺼낸다. */
export function pickQueuedBatch(drawer, {limit = KNOWLEDGE_QUEUE_BATCH_SIZE, stage = ''} = {}) {
  const items = (Array.isArray(drawer?.items) ? drawer.items : []).map(normalizeDrawerItem);
  const queued = items.filter((it) => it.status === 'queued' && it.hidden !== true && (!stage || it.targetStages.includes(stage)));
  const requested = queued
    .filter((it) => Boolean(it.analysisRequestedAt))
    .sort((a, b) => String(a.analysisRequestedAt).localeCompare(String(b.analysisRequestedAt)));
  const normal = queued.filter((it) => !it.analysisRequestedAt);
  const ordered = [...requested, ...normal];
  const cap = Math.max(1, Number(limit) || KNOWLEDGE_QUEUE_BATCH_SIZE);
  const batch = ordered.slice(0, cap);
  return {
    batch,
    totalQueued: ordered.length,
    remaining: Math.max(0, ordered.length - batch.length),
    requestedCount: requested.length,
    requestedIds: requested.map((it) => it.id),
  };
}

/**
 * 대표님이 대시보드에서 선택한 지식서랍 카드(1회 최대 3건)에 우선 분석 요청을 걸거나 취소한다(2026-12-08).
 * 토큰 소모 폭증을 막기 위해 KNOWLEDGE_QUEUE_BATCH_SIZE(3건)를 물리 상한으로 강제한다.
 */
export function requestDrawerAnalysis(projectDir, ids = [], {cancel = false, now = new Date(), maxBatch = KNOWLEDGE_QUEUE_BATCH_SIZE} = {}) {
  const idList = [...new Set((Array.isArray(ids) ? ids : [ids]).map((x) => String(x || '').trim()).filter(Boolean))];
  if (!idList.length) throw new Error('분석 요청할 카드를 1건 이상 선택해 주세요.');
  const drawer = loadDrawer(projectDir);
  const byId = new Map((drawer.items || []).map((it, i) => [it.id, i]));
  const missing = idList.filter((id) => !byId.has(id));
  if (missing.length) throw new Error(`서랍에 해당 카드가 없습니다: ${missing.join(', ')}`);

  if (cancel === true) {
    for (const id of idList) {
      const idx = byId.get(id);
      const cur = {...drawer.items[idx]};
      delete cur.analysisRequestedAt;
      if (cur.analysis && cur.status === 'queued') cur.status = 'ready';
      drawer.items[idx] = cur;
    }
    saveDrawer(projectDir, drawer);
    const requestedIds = drawer.items.filter((x) => x.hidden !== true && Boolean(x.analysisRequestedAt)).map((x) => x.id);
    return {ok: true, canceledIds: idList, requestedIds, remainingSlots: Math.max(0, maxBatch - requestedIds.length)};
  }

  for (const id of idList) {
    const it = drawer.items[byId.get(id)];
    if (it.hidden === true) throw new Error(`숨긴 카드는 숨김 해제 후 분석 요청할 수 있습니다: ${id}`);
  }
  const existingOtherRequested = drawer.items.filter(
    (x) => x.hidden !== true && Boolean(x.analysisRequestedAt) && !idList.includes(x.id),
  );
  if (existingOtherRequested.length + idList.length > maxBatch) {
    throw new Error(`한 번에 최대 ${maxBatch}건까지만 분석 요청할 수 있습니다(토큰 절약). 기존 요청을 해제한 뒤 다시 선택해 주세요.`);
  }

  const stamp = now.toISOString();
  for (const id of idList) {
    const idx = byId.get(id);
    drawer.items[idx] = {
      ...drawer.items[idx],
      status: 'queued',
      analysisRequestedAt: stamp,
      updatedAt: stamp,
    };
  }
  saveDrawer(projectDir, drawer);
  const requestedIds = drawer.items.filter((x) => x.hidden !== true && Boolean(x.analysisRequestedAt)).map((x) => x.id);
  return {ok: true, addedIds: idList, requestedIds, remainingSlots: Math.max(0, maxBatch - requestedIds.length)};
}

/** 위키 핵심 문서 + 외부 참고자료 4건의 경로 색인(원문 복사 없이 존재 여부만 확인). */
const INDEX_IMAGE_EXTS = new Set(['.gif', '.png', '.jpg', '.jpeg', '.webp']);
const INDEX_TEXT_EXTS = new Set(['.md', '.txt', '.json']);
const INDEX_MAX_BYTES = 200 * 1024; // allow-literal: 색인 읽기 전용 최대 200KB

function cleanMdInline(line = '') {
  return String(line || '')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[`*_~]/g, '')
    .replace(/^>\s?/, '')
    .replace(/^[-*+]\s+/, '')
    .replace(/^\d+\.\s+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 마크다운 문서에서 핵심 간추림(3~5줄)과 소제목 목록을 자동으로 뽑는다(2026-12-08). */
export function extractMarkdownSummary(markdown = '', {title = '', stages = [], categories = [], note = ''} = {}) {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const headings = [];
  const candidates = [];
  let inCodeFence = false;
  for (const raw of lines) {
    const trimmed = raw.trim();
    if (trimmed.startsWith('```')) { inCodeFence = !inCodeFence; continue; }
    if (inCodeFence || !trimmed) continue;
    const hm = /^#{2,3}\s+(.+)$/.exec(trimmed);
    if (hm) {
      const h = cleanMdInline(hm[1]);
      if (h && headings.length < 10 && !headings.includes(h)) headings.push(h);
      continue;
    }
    if (trimmed.startsWith('#') || trimmed.startsWith('---') || trimmed.startsWith('|')) continue;
    const cleaned = cleanMdInline(trimmed);
    if (cleaned.length >= 12 && !candidates.includes(cleaned)) {
      candidates.push(cleaned.length > 140 ? `${cleaned.slice(0, 137)}…` : cleaned);
      if (candidates.length >= 8) break;
    }
  }
  const summaryLines = [];
  const noteClean = cleanMdInline(note);
  if (noteClean) summaryLines.push(noteClean);
  for (const c of candidates) {
    if (summaryLines.length >= 5) break;
    if (!summaryLines.includes(c)) summaryLines.push(c);
  }
  if (!summaryLines.length && title) summaryLines.push(`${title} 참고 문서입니다.`);
  return {
    title,
    stages: Array.isArray(stages) ? stages : [],
    categories: Array.isArray(categories) ? categories : [],
    summaryLines: summaryLines.slice(0, 5),
    headings,
    lineCount: lines.length,
  };
}

function classifyIndexFileKind(filePath) {
  const ext = extname(String(filePath || '')).toLowerCase();
  if (INDEX_IMAGE_EXTS.has(ext)) return 'image';
  if (INDEX_TEXT_EXTS.has(ext)) return 'markdown';
  return 'other';
}

function scanIndexFolder(baseAbs, dirAbs = baseAbs, depth = 0, out = []) {
  if (depth > 2) return out;
  for (const dirent of readdirSync(dirAbs, {withFileTypes: true})) {
    if (dirent.name.startsWith('.')) continue;
    const abs = join(dirAbs, dirent.name);
    if (dirent.isDirectory()) {
      scanIndexFolder(baseAbs, abs, depth + 1, out);
      continue;
    }
    if (!dirent.isFile()) continue;
    const fileKind = classifyIndexFileKind(dirent.name);
    if (fileKind === 'other') continue;
    const subPath = relative(baseAbs, abs).replace(/\\/g, '/');
    const st = statSync(abs);
    out.push({subPath, name: dirent.name, ext: extname(dirent.name).toLowerCase(), fileKind, size: st.size});
  }
  return out.sort((a, b) => a.subPath.localeCompare(b.subPath, 'ko'));
}

/** 등록된 지식서랍 색인 10건(및 그 폴더 안 문서)만 읽기 전용으로 안전하게 연다(2026-12-08). */
export function readKnowledgeSourceIndexEntry(projectDir, id, subPath = '') {
  const cleanId = String(id || '').trim();
  const entry = KNOWLEDGE_SOURCE_INDEX.find((item) => item.id === cleanId);
  if (!entry) throw new Error('등록된 지식서랍 색인 항목이 아닙니다.');
  const drawer = loadDrawer(projectDir);
  if (Array.isArray(drawer.removedSourceIndexIds) && drawer.removedSourceIndexIds.includes(cleanId)) {
    throw new Error('삭제된 지식서랍 색인 항목입니다.');
  }
  const baseAbs = resolve(projectDir, ...entry.path.split('/'));
  const cleanSub = String(subPath || '').trim().replace(/\\/g, '/');
  if (cleanSub && (cleanSub.startsWith('/') || cleanSub.split('/').includes('..'))) {
    throw new Error('허용된 지식서랍 색인 범위 밖입니다.');
  }
  const targetAbs = cleanSub ? resolve(baseAbs, cleanSub) : baseAbs;
  const rel = relative(baseAbs, targetAbs);
  if (rel.startsWith('..') || isAbsolute(rel)) {
    throw new Error('허용된 지식서랍 색인 범위 밖입니다.');
  }
  if (!existsSync(targetAbs)) {
    return {ok: false, missing: true, id: entry.id, title: entry.title, path: entry.path, subPath: cleanSub};
  }
  const st = statSync(targetAbs);
  if (st.isDirectory()) {
    const files = scanIndexFolder(baseAbs, targetAbs, 0, []);
    return {
      ok: true,
      viewKind: 'folder',
      id: entry.id,
      title: entry.title,
      path: entry.path,
      subPath: cleanSub,
      stages: entry.stages,
      categories: entry.categories,
      note: entry.note,
      files,
    };
  }
  const ext = extname(targetAbs).toLowerCase();
  if (INDEX_IMAGE_EXTS.has(ext)) {
    const qs = `id=${encodeURIComponent(entry.id)}${cleanSub ? `&sub=${encodeURIComponent(cleanSub)}` : ''}`;
    return {
      ok: true,
      viewKind: 'image',
      id: entry.id,
      title: cleanSub ? `${entry.title} · ${basename(targetAbs)}` : entry.title,
      path: cleanSub ? `${entry.path}/${cleanSub}` : entry.path,
      subPath: cleanSub,
      stages: entry.stages,
      categories: entry.categories,
      note: entry.note,
      absPath: targetAbs,
      ext,
      rawUrl: `/api/design-drawer/index-raw?${qs}`,
    };
  }
  if (!INDEX_TEXT_EXTS.has(ext)) {
    throw new Error('읽기 지원 형식이 아닙니다(.md, .txt, .json, 이미지 파일만 지원).');
  }
  let content = readFileSync(targetAbs, 'utf8');
  let truncated = false;
  if (Buffer.byteLength(content, 'utf8') > INDEX_MAX_BYTES) {
    content = `${content.slice(0, 60000)}\n\n… (문서가 커서 앞부분만 표시했습니다)`;
    truncated = true;
  }
  const docTitle = cleanSub ? `${entry.title} · ${basename(targetAbs)}` : entry.title;
  return {
    ok: true,
    viewKind: 'markdown',
    id: entry.id,
    title: docTitle,
    path: cleanSub ? `${entry.path}/${cleanSub}` : entry.path,
    subPath: cleanSub,
    stages: entry.stages,
    categories: entry.categories,
    note: entry.note,
    truncated,
    summary: extractMarkdownSummary(content, {title: docTitle, stages: entry.stages, categories: entry.categories, note: entry.note}),
    content,
  };
}

export function buildKnowledgeSourceIndex(projectDir, {drawer = null, includeHidden = false} = {}) {
  const dr = drawer || loadDrawer(projectDir);
  const removedSet = new Set(Array.isArray(dr?.removedSourceIndexIds) ? dr.removedSourceIndexIds : []);
  const hiddenSet = new Set(Array.isArray(dr?.hiddenSourceIndexIds) ? dr.hiddenSourceIndexIds : []);
  return KNOWLEDGE_SOURCE_INDEX
    .filter((entry) => !removedSet.has(entry.id) && (includeHidden || !hiddenSet.has(entry.id)))
    .map((entry) => {
      const abs = join(projectDir, ...entry.path.split('/'));
      const exists = existsSync(abs);
      let entryKind = classifyIndexFileKind(entry.path);
      if (exists) {
        try {
          if (statSync(abs).isDirectory()) entryKind = 'folder';
        } catch { /* ignore */ }
      } else if (!extname(entry.path)) {
        entryKind = 'folder';
      }
      return {
        ...entry,
        exists,
        entryKind,
        hidden: hiddenSet.has(entry.id),
      };
    });
}

const INDEX_SCAN_SKIP_DIRS = new Set(['node_modules', '.git', 'output', 'videos', 'public', 'imports', '.hyperframes']);
const INDEX_SCAN_SKIP_RELS = new Set([
  'knowledge/workflow-map/viewer.html',
  'knowledge/workflow-map/ai-summary.md',
  'knowledge/workflow-map/workflow-mindmap.mm.md',
  'knowledge/workflow-map/03-rules-skills-refs-flow.md',
  'knowledge/workflow-map/README.md',
  'data/youtube/design-drawer-catalog.md',
  'data/youtube/design-drawer.json',
]);

function walkScanFilesForRefs(projectDir, dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, {withFileTypes: true})) {
    if (INDEX_SCAN_SKIP_DIRS.has(e.name)) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      walkScanFilesForRefs(projectDir, p, out);
    } else if (/\.(md|mjs|json)$/.test(e.name)) {
      const rel = relative(projectDir, p).replace(/\\/g, '/');
      if (!INDEX_SCAN_SKIP_RELS.has(rel)) out.push({abs: p, rel});
    }
  }
  return out;
}

/**
 * 묶음 3-1: 색인 항목(위키 7건·외부 참고자료 4건) 삭제 전 참조 영향 자동 점검.
 * 규칙·양쪽 스킬·자동 시험·위키 목차 등에서 이 파일을 가리키는지 실시간으로 찾아 반환한다.
 */
export function inspectKnowledgeSourceReferences(projectDir, id) {
  const cleanId = String(id || '').trim();
  const entry = KNOWLEDGE_SOURCE_INDEX.find((item) => item.id === cleanId);
  if (!entry) throw new Error('등록된 지식서랍 색인 항목이 아닙니다.');
  const baseName = entry.path.split('/').pop() || '';
  const files = walkScanFilesForRefs(projectDir, projectDir);
  const rulesAndSkills = [];
  const tests = [];
  const scripts = [];
  const wiki = [];
  const discussions = [];

  for (const f of files) {
    if (f.rel === entry.path) continue;
    if (f.rel.startsWith('knowledge/logs/') || f.rel.startsWith('knowledge/handoff/') || f.rel.startsWith('knowledge/legacy/')) continue;
    let text = '';
    try {
      text = readFileSync(f.abs, 'utf8');
    } catch {
      continue;
    }
    const hit = text.includes(entry.path) || (baseName.length >= 6 && text.includes(baseName)) || text.includes(entry.id);
    if (!hit) continue;
    if (f.rel === 'AGENTS.md' || f.rel.startsWith('.agents/') || f.rel.startsWith('.claude/') || f.rel === 'knowledge/workflow-map/charter.json') {
      rulesAndSkills.push(f.rel);
    } else if (f.rel === 'knowledge/workflow-map/discussions.json') {
      discussions.push(f.rel);
    } else if (f.rel.startsWith('scripts/tests/')) {
      tests.push(f.rel);
    } else if (f.rel.startsWith('scripts/')) {
      if (f.rel !== 'scripts/design-drawer.mjs') scripts.push(f.rel);
    } else if (f.rel.startsWith('knowledge/')) {
      if (f.rel !== DRAWER_POLICY_REL) wiki.push(f.rel);
    }
  }

  const blockingRefs = [...rulesAndSkills, ...tests, ...scripts, ...wiki];
  const allRefs = [...blockingRefs, ...discussions];
  const exists = existsSync(join(projectDir, ...entry.path.split('/')));

  if (entry.kind === 'reference') {
    return {
      ok: true,
      id: entry.id,
      kind: entry.kind,
      title: entry.title,
      path: entry.path,
      exists,
      mode: 'delete-reference',
      canDeleteFile: true,
      blockReason: '',
      refs: {rulesAndSkills, tests, scripts, wiki, discussions, total: allRefs.length},
      blockingRefs,
    };
  }

  const canDeleteFile = blockingRefs.length === 0;
  return {
    ok: true,
    id: entry.id,
    kind: entry.kind,
    title: entry.title,
    path: entry.path,
    exists,
    mode: canDeleteFile ? 'delete-wiki' : 'hide-only-wiki',
    canDeleteFile,
    blockReason: canDeleteFile
      ? ''
      : `운영 규칙·스킬·자동 시험·위키 ${blockingRefs.length}곳이 이 문서를 직접 가리키고 있어 화면에서 바로 지우면 저장소 검사가 깨집니다. 여기서는 '색인 숨김'만 가능하며, 실제 파일 삭제는 대화에서 AI가 연결된 링크·시험을 함께 정리한 뒤 진행하세요.`,
    refs: {rulesAndSkills, tests, scripts, wiki, discussions, total: allRefs.length},
    blockingRefs,
  };
}

/**
 * 묶음 3-2: 연결된 기존 위키·외부 참고자료 색인의 두 갈래 안전 삭제 및 숨김·복구.
 * - 외부 참고자료(reference): 공용 안전 삭제 통로(이 PC + 구글 드라이브 폐기 명부 + 오프라인 대기 폐기)로 완전 삭제 후 removedSourceIndexIds 기록.
 * - 핵심 위키(wiki): 참조 0곳(고아 문서)만 실제 파일 삭제 허용, 참조가 걸려 있으면 삭제 차단(hide만 허용).
 */
export function deleteOrHideKnowledgeSourceIndex(projectDir, id, {action = 'delete', remoteRoot = undefined, now = new Date()} = {}) {
  const cleanId = String(id || '').trim();
  const entry = KNOWLEDGE_SOURCE_INDEX.find((item) => item.id === cleanId);
  if (!entry) throw new Error('등록된 지식서랍 색인 항목이 아닙니다.');
  const drawer = loadDrawer(projectDir);
  const removed = new Set(Array.isArray(drawer.removedSourceIndexIds) ? drawer.removedSourceIndexIds : []);
  const hidden = new Set(Array.isArray(drawer.hiddenSourceIndexIds) ? drawer.hiddenSourceIndexIds : []);

  if (action === 'hide') {
    if (removed.has(cleanId)) throw new Error('이미 삭제된 색인 항목입니다.');
    hidden.add(cleanId);
    saveDrawer(projectDir, {...drawer, hiddenSourceIndexIds: [...hidden]});
    return {ok: true, action: 'hidden', id: cleanId, title: entry.title, kind: entry.kind};
  }
  if (action === 'unhide') {
    hidden.delete(cleanId);
    saveDrawer(projectDir, {...drawer, hiddenSourceIndexIds: [...hidden]});
    return {ok: true, action: 'unhidden', id: cleanId, title: entry.title, kind: entry.kind};
  }
  if (action !== 'delete') {
    throw new Error('지원하지 않는 색인 작업입니다(delete · hide · unhide).');
  }

  const impact = inspectKnowledgeSourceReferences(projectDir, cleanId);
  if (entry.kind === 'reference') {
    const purge = safeDeleteSyncedPathSync({
      projectDir,
      targetRel: entry.path,
      reason: `지식서랍 연결 외부 참고자료 완전 삭제 (${cleanId})`,
      remoteRoot,
      now,
    });
    removed.add(cleanId);
    hidden.delete(cleanId);
    saveDrawer(projectDir, {
      ...drawer,
      removedSourceIndexIds: [...removed],
      hiddenSourceIndexIds: [...hidden],
    });
    return {
      ok: true,
      action: 'deleted',
      kind: 'reference',
      id: cleanId,
      title: entry.title,
      path: entry.path,
      purge,
    };
  }

  if (!impact.canDeleteFile) {
    const err = new Error(impact.blockReason);
    err.code = 'WIKI_REFERENCED';
    err.impact = impact;
    throw err;
  }

  const knowledgeRoot = resolve(projectDir, 'knowledge');
  const targetAbs = resolve(projectDir, ...entry.path.split('/'));
  if (!targetAbs.startsWith(`${knowledgeRoot}\\`) && !targetAbs.startsWith(`${knowledgeRoot}/`)) {
    throw new Error('허용된 위키 경로(knowledge/) 밖의 파일은 삭제할 수 없습니다.');
  }
  let removedLocal = false;
  if (existsSync(targetAbs)) {
    removeFileSync(targetAbs); // 한글 이름 파일에서 rmSync가 프로세스를 죽임(bug-20261214-2)
    removedLocal = true;
  }
  removed.add(cleanId);
  hidden.delete(cleanId);
  saveDrawer(projectDir, {
    ...drawer,
    removedSourceIndexIds: [...removed],
    hiddenSourceIndexIds: [...hidden],
  });
  return {
    ok: true,
    action: 'deleted',
    kind: 'wiki',
    id: cleanId,
    title: entry.title,
    path: entry.path,
    removedLocal,
  };
}

// ---- 지식서랍 2-1 · 2-2: 핵심 원리 3줄 · 3060 적용 번역 1줄 · 23개 안전선 자동 격리 · 중복 보강 ----
const SAFETY_CONFLICT_RULES = [
  {id: 'L03', name: '경험·일화·댓글 날조 금지', re: /(?:직접\s*써\s*보니|내\s*경험담|외국인\s*친구가|지인이\s*말하길|가짜\s*댓글)/},
  {id: 'L04', name: '성과 숫자 진실성', re: /(?:0\.1초\s*만에|100%\s*(?:보장|효과|성공)|99%\s*(?:가|는)\s*모르는)/},
  {id: 'L06', name: '저작권 지키기·찍어내기 금지', re: /(?:그대로\s*(?:복사|따라\s*쓰|베끼)|템플릿\s*고정|매\s*편\s*같은\s*틀|무단\s*클립)/},
  {id: 'L12', name: '워터마크 0px', re: /(?:워터마크\s*(?:그대로|유지|방치)|로고\s*가리지\s*않)/},
  {id: 'L18', name: '쿠팡 상품 이미지·광고 누락 금지', re: /(?:쿠팡\s*(?:상품\s*)?이미지|대가\s*문구\s*생략|광고\s*표시\s*없이)/},
  {id: 'L21', name: '애드센스 보호', re: /(?:광고\s*숨기|저단가\s*광고\s*차단|광고\s*클릭\s*유도)/},
];

function detectSafetyMatches(text = '') {
  const line = String(text || '').trim();
  if (!line) return [];
  const hits = [];
  for (const r of SAFETY_CONFLICT_RULES) {
    if (r.re.test(line)) hits.push({ruleId: r.id, ruleName: r.name, reason: `${r.id} ${r.name} 충돌`, text: line});
  }
  const banned = findBannedTerms(line);
  if (banned.length) {
    hits.push({
      ruleId: 'L11',
      ruleName: '학술 전문용어 금지',
      reason: `L11 금지 전문용어(${banned.map((b) => b.term).join(', ')}) 포함`,
      text: line,
    });
  }
  return hits;
}

/** 23개 고정 안전선 충돌 기법을 '버릴 점(discardPoints)'으로 자동 격리한다. */
export function isolateSafetyConflicts(rawAnalysis = {}) {
  const principles = Array.isArray(rawAnalysis?.principles)
    ? rawAnalysis.principles.map((p) => String(p || '').trim()).filter(Boolean)
    : [];
  const safePrinciples = [];
  const autoDiscards = [];
  for (const p of principles) {
    const hits = detectSafetyMatches(p);
    if (hits.length) {
      autoDiscards.push({
        ruleId: hits.map((h) => h.ruleId).join('+'),
        ruleName: hits.map((h) => h.ruleName).join(' · '),
        reason: hits.map((h) => h.reason).join(' / '),
        text: p,
      });
    } else {
      safePrinciples.push(p);
    }
  }
  const manualDiscards = Array.isArray(rawAnalysis?.discardPoints)
    ? rawAnalysis.discardPoints.map((d) => {
        if (typeof d === 'string') {
          const t = d.trim();
          return t ? {ruleId: 'MANUAL', ruleName: '버릴 점', reason: '분석 제외', text: t} : null;
        }
        const t = String(d?.text || d?.reason || '').trim();
        return t ? {ruleId: String(d?.ruleId || 'MANUAL'), ruleName: String(d?.ruleName || '버릴 점'), reason: String(d?.reason || '분석 제외'), text: t} : null;
      }).filter(Boolean)
    : [];
  const seen = new Set();
  const discardPoints = [...autoDiscards, ...manualDiscards].filter((d) => {
    const k = `${d.ruleId}:${d.text}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const translationConflicts = detectSafetyMatches(rawAnalysis?.translation3060 || '');
  return {safePrinciples, discardPoints, translationConflicts};
}

const VISUAL_INTENT_TAGS = new Set(['화면 구도·레이아웃', '색·배색', '자막·타이포', '모션·전환', '편집 호흡', '썸네일·후킹']);
export const KNOWLEDGE_RANGE_MAX_FRAMES = 12;
export const INSIGHT_KEYWORDS_RE = /(강의|노하우|운영|방법|전략|공식|가이드|대본|스토리텔링)/;

/** 강의·노하우·운영·방법 등 전체 인사이트(2층) 추출 대상인지 판별한다(시각 자료는 1층만 유지). */
export function isInsightDrawerItem(item = {}) {
  const texts = [
    ...(Array.isArray(item?.intentTags) ? item.intentTags : []),
    ...(Array.isArray(item?.categories) ? item.categories : []),
    item?.intent,
    item?.title,
  ].map((v) => String(v || '').trim()).filter(Boolean);
  return texts.some((t) => INSIGHT_KEYWORDS_RE.test(t));
}

function normalizeFullInsights(rawList) {
  if (!Array.isArray(rawList)) return [];
  return rawList
    .map((entry) => {
      if (!entry || typeof entry !== 'object') return null;
      const timestamp = String(entry.timestamp || entry.time || '').trim();
      const title = String(entry.title || entry.topic || '').trim();
      const detail = String(entry.detail || entry.summary || entry.text || '').trim();
      const ourGap = String(entry.ourGap || entry.gap || '').trim();
      if (!title && !detail) return null;
      return {timestamp, title, detail, ...(ourGap ? {ourGap} : {})};
    })
    .filter(Boolean);
}

/** 2-1 분석 형식(원리 3줄·3060 번역 1줄·안전선 통과·시점 0~3곳)을 검증하고 정규화한다. */
export function validateKnowledgeAnalysis(rawAnalysis = {}, {
  inputKind = 'video',
  intentTags = [],
  categories = [],
  now = new Date(),
  analyzedBy = 'Gemini 4 Neon',
} = {}) {
  const {safePrinciples, discardPoints, translationConflicts} = isolateSafetyConflicts(rawAnalysis);
  if (safePrinciples.length !== KNOWLEDGE_PRINCIPLES_COUNT) {
    throw new Error(`핵심 원리는 안전선 통과 기준 정확히 ${KNOWLEDGE_PRINCIPLES_COUNT}줄이어야 합니다(현재 ${safePrinciples.length}줄).`);
  }
  const translation3060 = String(rawAnalysis?.translation3060 || '').trim();
  if (!translation3060) {
    throw new Error('우리 식 적용 번역 1줄(3060 국내파 기준)을 적어 주세요.');
  }
  if (translationConflicts.length) {
    throw new Error(`우리 식 적용 번역 1줄에 고정 안전선 충돌 표현이 있습니다: ${translationConflicts.map((c) => c.reason).join(', ')}`);
  }

  const rawPoints = Array.isArray(rawAnalysis?.capturePoints) ? rawAnalysis.capturePoints : [];
  if (rawPoints.length > KNOWLEDGE_CAPTURE_MAX) {
    throw new Error(`캡처 시점은 최대 ${KNOWLEDGE_CAPTURE_MAX}곳까지만 지정할 수 있습니다.`);
  }
  if (inputKind !== 'video' && rawPoints.length > 0) {
    throw new Error('영상 자료가 아니면 캡처 시점을 지정하지 않습니다.');
  }
  const capturePoints = rawPoints.map((pt, i) => {
    const atSec = Number(pt?.atSec);
    const reason = String(pt?.reason || '').trim();
    if (!Number.isFinite(atSec) || atSec < 0) {
      throw new Error(`캡처 시점 #${i + 1}의 초(atSec)가 올바르지 않습니다.`);
    }
    if (!reason) {
      throw new Error(`캡처 시점 #${i + 1}(${atSec}초)의 캡처 이유(reason)를 적어 주세요.`);
    }
    const windowSec = Number.isFinite(Number(pt?.windowSec)) && Number(pt.windowSec) >= 0
      ? round2(pt.windowSec)
      : KNOWLEDGE_CAPTURE_WINDOW_SEC;
    const isRange = pt?.mode === 'range' || (Number.isFinite(Number(pt?.fromSec)) && Number.isFinite(Number(pt?.toSec)));
    const prevFrames = Array.isArray(pt?.frames) ? pt.frames : null;
    return {
      ...(isRange ? {mode: 'range', fromSec: round2(Number(pt.fromSec)), toSec: round2(Number(pt.toSec))} : {}),
      atSec: round2(atSec),
      windowSec,
      reason,
      ...(prevFrames ? {frames: prevFrames} : {}),
    };
  });

  const isVisualVideo = inputKind === 'video' && (
    (Array.isArray(intentTags) && intentTags.some((t) => VISUAL_INTENT_TAGS.has(t)))
    || (Array.isArray(categories) && categories.some((c) => VISUAL_CATS.has(c)))
  );
  const noCaptureReason = String(rawAnalysis?.noCaptureReason || '').trim();
  if (isVisualVideo && capturePoints.length === 0 && !noCaptureReason) {
    throw new Error('시각 연출 영상은 캡처 시점 1~3곳 또는 생략 이유(noCaptureReason)를 적어 주세요.');
  }

  const principleKey = normalizePrincipleKey(rawAnalysis?.principleKey || safePrinciples[0]);
  const fullInsights = normalizeFullInsights(rawAnalysis?.fullInsights);
  const rawTechniques = Array.isArray(rawAnalysis?.techniques)
    ? rawAnalysis.techniques.map((t) => String(t || '').trim()).filter(Boolean)
    : [];
  const safeTechniques = [];
  for (const tech of rawTechniques) {
    const hits = detectSafetyMatches(tech);
    if (hits.length) {
      for (const h of hits) {
        discardPoints.push({ruleId: h.ruleId, ruleName: h.ruleName, reason: h.reason, text: tech});
      }
    } else {
      safeTechniques.push(tech);
    }
  }
  const rawRange = rawAnalysis?.captureRange;
  const captureRange = rawRange && Number.isFinite(Number(rawRange.fromSec)) && Number.isFinite(Number(rawRange.toSec)) && Number(rawRange.toSec) > Number(rawRange.fromSec)
    ? {fromSec: round2(Number(rawRange.fromSec)), toSec: round2(Number(rawRange.toSec))}
    : null;

  return {
    principles: safePrinciples,
    translation3060,
    discardPoints,
    capturePoints,
    principleKey,
    ...(safeTechniques.length ? {techniques: safeTechniques} : {}),
    ...(captureRange ? {captureRange} : {}),
    ...(fullInsights.length ? {fullInsights} : {}),
    ...(noCaptureReason ? {noCaptureReason} : {}),
    analyzedAt: now.toISOString(),
    analyzedBy,
  };
}

/** 대기열 최대 3편을 무료 대화 세션·로컬 도구 분석용 프롬프트와 함께 꺼낸다(유료 API·웹 봇 클릭 없음). */
export function prepareKnowledgeAnalysisBatch(projectDir, {limit = KNOWLEDGE_QUEUE_BATCH_SIZE, stage = ''} = {}) {
  const drawer = loadDrawer(projectDir);
  const picked = pickQueuedBatch(drawer, {limit, stage});
  const formatItemLine = (it, idx) => {
    const parts = [
      `${idx + 1}. [${it.id}] (${it.inputKind}${isInsightDrawerItem(it) ? ' · 인사이트형(2층)' : ''} · ${it.targetStages.join('/')}) ${it.title || it.source}`,
      `   의도: ${it.intent || '-'}`,
      `   출처: ${it.source}`,
    ];
    if (it.pastedText) {
      parts.push(`   본문 요약: ${String(it.pastedText).replace(/\s+/g, ' ').trim().slice(0, 600)}`);
    }
    if (Array.isArray(it.manualCaptures) && it.manualCaptures.length) {
      const capSummary = it.manualCaptures.slice(0, 12).map((mc) => {
        const modeTag = mc.mode === 'motion' ? '모션' : '정지';
        const timeTag = mc.fromSec != null && mc.toSec != null ? `${formatSecLabel(mc.fromSec)}~${formatSecLabel(mc.toSec)}` : formatSecLabel(mc.atSec);
        const framePaths = (mc.frames || []).map((f) => f?.path).filter(Boolean);
        return `[${modeTag} ${timeTag}] ${mc.label || mc.text || '시점'}${framePaths.length ? ` (그림 ${framePaths.length}장: ${framePaths.join(', ')})` : ''}`;
      }).join(' / ');
      parts.push(`   수동·모션 캡처(${it.manualCaptures.length}곳): ${capSummary}`);
    }
    return parts.join('\n');
  };
  const prompt = [
    '아래 지식서랍 대기 자료를 3060 국내파 눈높이로 분석해 항목마다 JSON으로 정리한다(유료 호출·웹 봇 클릭 없음).',
    '필수 형식: { "principles": ["원리1", "원리2", "원리3"], "techniques": ["가져올 구체 기법(구도·색·모션·카메라·전환·박자)"], "translation3060": "우리 채널 적용 번역 1줄", "discardPoints": ["안전선 충돌·두고 올 것·버릴 점"], "capturePoints": [{"atSec": 12.5, "windowSec": 1, "reason": "시각 예시 필요한 이유"}], "principleKey": "핵심 원리 요약 1줄" }',
    '강의·노하우·운영·방법 등 인사이트형 자료는 자막·본문을 처음부터 끝까지 빠짐없이 읽고 "fullInsights": [{"timestamp": "00:55", "title": "핵심 제목", "detail": "기준과 사례", "ourGap": "우리 채널에 새로 챙길 포인트"}]를 개수 제한 없이 함께 남긴다.',
    '주의: 23개 고정 안전선(학술 전문용어·경험 날조·저작권 복제·과장 숫자 등)에 걸리는 기법은 discardPoints로 격리한다.',
    '',
    ...picked.batch.map(formatItemLine),
  ].join('\n');
  return {...picked, prompt};
}

const STOP_WORDS = new Set(['하는', '있는', '되는', '한다', '이다', '있는가', '통해', '위해', '대한', '에서', '으로', '그리고', '또는', '사용', '적용', '방식', '효과']);

/** 원리 비교용 정규화 키를 만든다. */
export function normalizePrincipleKey(text = '') {
  return String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function principleTokens(analysis = {}) {
  const full = [
    ...(Array.isArray(analysis.principles) ? analysis.principles : []),
    String(analysis.principleKey || ''),
  ].join(' ');
  const tokens = normalizePrincipleKey(full).split(' ').filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  return new Set(tokens);
}

/** 기존 ready 카드 중 같은 원리를 다룬 카드를 찾는다(2-2 중복 보강). */
export function findSimilarPrincipleCard(items = [], candidateAnalysis = {}, {excludeId = ''} = {}) {
  const candKey = normalizePrincipleKey(candidateAnalysis?.principleKey || candidateAnalysis?.principles?.[0] || '');
  const candTokens = principleTokens(candidateAnalysis);
  for (const raw of Array.isArray(items) ? items : []) {
    const it = normalizeDrawerItem(raw);
    if (!it || it.id === excludeId || it.status !== 'ready' || !it.analysis) continue;
    const existKey = normalizePrincipleKey(it.analysis.principleKey || it.analysis.principles?.[0] || '');
    if (candKey && existKey && candKey === existKey) return raw;
    const existTokens = principleTokens(it.analysis);
    if (!candTokens.size || !existTokens.size) continue;
    let common = 0;
    for (const tok of candTokens) if (existTokens.has(tok)) common += 1;
    const union = candTokens.size + existTokens.size - common;
    const jaccard = union > 0 ? common / union : 0;
    const minRatio = common / Math.min(candTokens.size, existTokens.size);
    if (jaccard >= 0.5 || (common >= 4 && minRatio >= 0.45)) return raw;
  }
  return null;
}

/**
 * 2-2: 분석 결과를 서랍에 반영한다.
 * 같은 원리 카드가 이미 있으면 기존 원문(analysis.principles·translation3060)은 보존한 채 사례·그림만 보강한다.
 * 단, 외부 AI 초안(externalDraft: true)은 팩트체크 전이므로 기존 검증 카드에 자동 합치기하지 않는다(12/09 사전 검수 보완).
 */
export function applyKnowledgeAnalysis(projectDir, itemId, rawAnalysis, {now = new Date(), analyzedBy = 'Gemini 4 Neon', externalDraft = false} = {}) {
  const drawer = loadDrawer(projectDir);
  const idx = drawer.items.findIndex((it) => it.id === itemId);
  if (idx < 0) throw new Error(`서랍에 ${itemId}가 없습니다.`);
  const item = normalizeDrawerItem(drawer.items[idx]);
  const validated = validateKnowledgeAnalysis(rawAnalysis, {
    inputKind: item.inputKind,
    intentTags: item.intentTags,
    categories: item.categories,
    now,
    analyzedBy,
  });

  const existing = externalDraft ? null : findSimilarPrincipleCard(drawer.items, validated, {excludeId: item.id});
  if (existing) {
    const exIdx = drawer.items.findIndex((it) => it.id === existing.id);
    const exNorm = normalizeDrawerItem(drawer.items[exIdx]);
    const reinforcement = {
      fromId: item.id,
      source: item.source,
      title: item.title || item.source,
      inputKind: item.inputKind,
      intent: item.intent || '',
      imagePath: item.imagePath || '',
      capturePoints: validated.capturePoints,
      extraNote: validated.translation3060,
      addedAt: now.toISOString(),
    };
    const mergedDiscards = [...(exNorm.analysis?.discardPoints || []), ...validated.discardPoints];
    const seenD = new Set();
    const uniqDiscards = mergedDiscards.filter((d) => {
      const k = `${d.ruleId}:${d.text}`;
      if (seenD.has(k)) return false;
      seenD.add(k);
      return true;
    });
    const mergedStages = KNOWLEDGE_STAGES.filter((s) => new Set([...(exNorm.targetStages || []), ...(item.targetStages || [])]).has(s));
    const mergedCats = [...new Set([...(exNorm.categories || []), ...(item.categories || [])])];
    const updatedTarget = {
      ...exNorm,
      categories: mergedCats,
      targetStages: mergedStages,
      analysis: {
        ...exNorm.analysis,
        discardPoints: uniqDiscards,
      },
      reinforcements: [...(Array.isArray(exNorm.reinforcements) ? exNorm.reinforcements : []), reinforcement],
      updatedAt: now.toISOString(),
    };
    const mergedItem = {
      ...item,
      status: 'merged',
      mergedInto: exNorm.id,
      mergedAt: now.toISOString(),
    };
    delete mergedItem.analysisRequestedAt;
    drawer.items[exIdx] = updatedTarget;
    drawer.items[idx] = mergedItem;
    saveDrawer(projectDir, drawer);
    return {action: 'reinforced', target: updatedTarget, mergedItem};
  }

  const readyItem = {
    ...item,
    status: 'ready',
    analysis: validated,
    reinforcements: Array.isArray(item.reinforcements) ? item.reinforcements : [],
    updatedAt: now.toISOString(),
  };
  if (externalDraft) {
    readyItem.externalDraft = true;
    readyItem.externalDraftAt = now.toISOString();
    delete readyItem.factCheckedAt;
    delete readyItem.factCheckedBy;
  } else {
    delete readyItem.externalDraft;
    delete readyItem.externalDraftAt;
  }
  delete readyItem.analysisRequestedAt;
  drawer.items[idx] = readyItem;
  saveDrawer(projectDir, drawer);
  return {action: 'created', target: readyItem};
}

/** 카드에서 별도 저장된 선택 메모(없으면 합쳐진 intent에서 태그를 뺀 나머지)를 꺼낸다. */
export function extractItemMemo(item = {}) {
  if (typeof item?.memo === 'string' && item.memo.trim()) return item.memo.trim();
  const tags = new Set(Array.isArray(item?.intentTags) ? item.intentTags.map((x) => String(x || '').trim()).filter(Boolean) : []);
  return String(item?.intent || '')
    .split(' · ')
    .map((x) => x.trim())
    .filter((x) => x && !tags.has(x))
    .join(' · ');
}

/** 진짜 첫 분석 전 카드(기존 분석 결과 없음·사용 잠금 아님)만 수정 가능(재분석 대기 카드 오변경 차단). */
export function canEditQueuedDrawerItem(item, {deleteLocked = false} = {}) {
  if (!item || typeof item !== 'object') return false;
  const norm = normalizeDrawerItem(item);
  return norm.status === 'queued' && !norm.analysis && !deleteLocked;
}

/**
 * 묶음 1-1: 분석 대기 상태 카드의 의도 태그·선택 메모(·제목)를 수정하고 분류·적용 단계를 재계산한다.
 * 기존 이미지·본문·요청 상태(analysisRequestedAt) 등은 그대로 보존하며, 이미 분석 끝난 카드·재분석 대기·사용 잠금 카드는 차단한다.
 */
export function editQueuedDrawerItem(projectDir, itemId, {intentTags = [], memo = '', title = undefined} = {}, {usageOpts = {}, now = new Date()} = {}) {
  const drawer = loadDrawer(projectDir);
  const idx = drawer.items.findIndex((it) => it.id === itemId);
  if (idx < 0) throw new Error(`서랍에 ${itemId}가 없습니다.`);
  const target = normalizeDrawerItem(drawer.items[idx]);
  const {usedById} = collectUsedDrawerIds(projectDir, usageOpts);
  const lock = computeDrawerDeleteLock(target, usedById.get(itemId) || []);
  if (!canEditQueuedDrawerItem(target, {deleteLocked: lock.deleteLocked})) {
    throw new Error('이미 분석이 끝났거나 재분석·사용 잠금 상태인 카드는 수정할 수 없습니다(첫 분석 전 대기 카드만 수정 가능).');
  }
  const cleanTags = [...new Set((Array.isArray(intentTags) ? intentTags : []).map((x) => String(x || '').trim()).filter(Boolean))];
  const cleanMemo = String(memo || '').trim();
  if (!cleanTags.length && !cleanMemo) {
    throw new Error('의도 버튼을 하나 이상 고르거나 선택 메모를 적어 주세요.');
  }
  const categories = mapIntentTagsToCategories(cleanTags, cleanMemo, {inputKind: target.inputKind});
  const targetStages = inferTargetStages({inputKind: target.inputKind, intentTags: cleanTags, memo: cleanMemo, categories});
  const intentText = [...cleanTags, cleanMemo].filter(Boolean).join(' · ');
  const nextTitle = typeof title === 'string' && title.trim() ? title.trim() : target.title;
  const updated = {
    ...target,
    title: nextTitle,
    intentTags: cleanTags,
    memo: cleanMemo,
    intent: intentText,
    categories,
    targetStages,
    updatedAt: now.toISOString(),
  };
  if (!cleanMemo) delete updated.memo;
  drawer.items[idx] = updated;
  saveDrawer(projectDir, drawer);
  return updated;
}

/** 초를 MM:SS 또는 HH:MM:SS 문자열로 바꾼다. */
function formatSecLabel(sec) {
  const n = Math.max(0, Math.round(Number(sec) || 0));
  const h = Math.floor(n / 3600);
  const m = Math.floor((n % 3600) / 60);
  const s = n % 60;
  const pad = (v) => String(v).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** 캡처 시점이 지정됐으나 아직 실제 그림(frames)이 따지지 않았는지 확인한다. */
export function hasPendingCapturePoints(item = {}) {
  const norm = normalizeDrawerItem(item);
  if (norm.inputKind !== 'video' && !isUrl(norm.source)) return false;
  const manual = Array.isArray(norm?.manualCaptures) ? norm.manualCaptures : [];
  if (manual.length) {
    return manual.some((pt) => !Array.isArray(pt?.frames) || pt.frames.length === 0);
  }
  const pts = Array.isArray(norm?.analysis?.capturePoints) ? norm.analysis.capturePoints : [];
  if (!pts.length) return false;
  return pts.some((pt) => !Array.isArray(pt?.frames) || pt.frames.length === 0);
}

/**
 * 제미나이 스킬(외부 AI)에 1회 저장해 두고 유튜브 링크만 던져 우리 양식으로 뽑아 쓰는 공통 마스터 프롬프트.
 * 현재 1·2줄 고정 태그와 3줄 내 추가 태그 목록을 실시간 반영해 비슷한 결은 기존 태그를 재사용하고, 완전히 다른 결만 새 태그를 제안하게 한다.
 */
export function buildGeminiGemMasterPrompt({customIntents = []} = {}) {
  const customList = Array.isArray(customIntents) ? customIntents.map((x) => String(x || '').trim()).filter(Boolean) : [];
  return [
    '너는 한국 3060 성인(국내파 영어 학습·생활 정보) 유튜브 채널의 영상 연출·레퍼런스 분석가다.',
    '사용자가 유튜브 링크나 글 자료를 주면 분석해 반드시 아래 대괄호 항목 형식 그대로 평문(따옴표·중괄호 코드블록 없이)으로만 답해라.',
    '',
    '[공통 원칙]',
    '1. 모션그래픽·화면 스타일·구도·색 대비·카메라 움직임·장면 전환·박자(초 단위)처럼 우리 영상에 옮길 수 있는 구체적 기법을 우선 분석한다.',
    '2. 아래 안전선 위반 내용은 절대 [핵심 원리]나 [가져올 기법]에 넣지 말고 반드시 [버릴 점]으로 분리한다:',
    '   - 학술 전문용어(조음·유성음 등), 지어낸 1인칭 경험담·지인 대화, 과장 숫자(0.1초 만에·무조건 성공 등), 남의 일러스트·문구·캐릭터 그대로 베끼기, 광고 표시 누락·저작권·애드센스 정책 위반 요소.',
    '3. [핵심 원리]는 안전선을 통과한 내용만 정확히 3줄로 쓴다.',
    '4. [캡처 시점]은 최대 30곳까지 쓴다.',
    '   - 구도·색·타이포·레이아웃 정지 스타일 참고는 [정지] 00:00:00 형식으로 쓴다.',
    '   - 모션그래픽·카메라 움직임·장면 전환·강조 애니메이션은 시작~끝 구간으로 [모션] 00:01:21~00:01:24 형식으로 쓴다.',
    '   - 실제 영상 화면을 직접 확인하지 못하고 자막·제목만으로 추측한 시점은 절대 본 것처럼 꾸미지 말고 줄 끝에 (자막 추정)을 반드시 붙인다.',
    '5. [추천 태그] 작성 규칙(태그 난립 방지):',
    `   - 현재 고정 태그(1줄): ${KNOWLEDGE_INTENT_LINE1.join(', ')}`,
    `   - 현재 고정 태그(2줄): ${KNOWLEDGE_INTENT_LINE2.join(', ')}`,
    `   - 현재 내 추가 태그(3줄): ${customList.length ? customList.join(', ') : '(아직 없음)'}`,
    '   - 위 현재 태그와 결이 비슷하면 반드시 있는 태그 이름 그대로 골라 쓴다(비슷한 새 태그를 만들지 말 것).',
    '   - 현재 목록과 완전히 다른 새로운 결일 때만 "추가" 줄에 "새 태그: <20자 이내 이름>"을 최대 1개만 제안한다.',
    '',
    '--- 반드시 이 형식 그대로 출력 ---',
    '[유형]',
    '시각·모션 레퍼런스 (강의·노하우 영상이면 강의·노하우)',
    '',
    '[영상 주소]',
    '(사용자가 입력한 유튜브 링크 또는 웹 주소 그대로)',
    '',
    '[추천 태그]',
    '- 고정: (위 1줄·2줄 고정 태그 중 해당하는 것 1~3개, 쉼표로 구분)',
    '- 추가: (위 3줄 내 추가 태그 중 비슷한 것 0~2개, 쉼표로 구분 / 완전히 다른 결이면 "새 태그: 이름" 최대 1개, 없으면 없음)',
    '',
    '[핵심 원리]',
    '1. (안전선 통과 원리 1줄)',
    '2. (안전선 통과 원리 2줄)',
    '3. (안전선 통과 원리 3줄)',
    '',
    '[가져올 기법]',
    '- (화면 분할·색 대비·타이포 크기·카메라 움직임·전환 방식·박자 등 우리 영상에 옮길 구체 기법)',
    '',
    '[우리 식 적용 1줄]',
    '(3060 국내파 눈높이로 우리 영상·쇼츠·비교 시트에 어떻게 녹일지 1줄)',
    '',
    '[버릴 점]',
    '- (두고 올 것: 저작권상 베끼면 안 되는 고유 그림·문구·캐릭터, 또는 3060·안전선 불일치 요소 / 없으면 없음)',
    '',
    '[캡처 시점]',
    '- [정지] 00:00:00 | 장면 이름: 화면 구도·색·타이포 특징',
    '- [모션] 00:01:21~00:01:24 | 장면 이름: 시작→중간→끝 움직임·카메라·전환 방식',
    '',
    '[전체 핵심] (강의·노하우 영상일 때만 작성, 시각·모션 레퍼런스면 생략 가능)',
    '- [00:55] 핵심 제목 | 구체 기준과 사례 | 우리 채널에 새로 챙길 포인트',
  ].join('\n');
}

/**
 * 묶음 2-1: 외부 AI(제미나이 웹 등)에 복사해 돌릴 카드별 분석 요청문을 생성한다.
 * 따옴표 깨짐이 잦은 JSON 대신 사람도 읽기 쉬운 항목형으로 답하게 안내한다.
 */
export function buildExternalAiPrompt(item = {}, {customIntents = []} = {}) {
  const norm = normalizeDrawerItem(item);
  const customList = Array.isArray(customIntents) ? customIntents.map((x) => String(x || '').trim()).filter(Boolean) : [];
  const isVisualVideo = norm.inputKind === 'video' && (
    (Array.isArray(norm.intentTags) && norm.intentTags.some((t) => VISUAL_INTENT_TAGS.has(t)))
    || (Array.isArray(norm.categories) && norm.categories.some((c) => VISUAL_CATS.has(c)))
  );
  const isInsight = isInsightDrawerItem(norm);
  const memo = extractItemMemo(norm);
  const bodySnippet = String(norm.pastedText || norm.webExcerpt || '').trim().slice(0, 2500);
  const manualSummary = Array.isArray(norm.manualCaptures) && norm.manualCaptures.length
    ? norm.manualCaptures.slice(0, 15).map((mc) => {
      const mTag = mc.mode === 'motion' ? '[모션]' : '[정지]';
      const tTag = mc.fromSec != null && mc.toSec != null ? `${formatSecLabel(mc.fromSec)}~${formatSecLabel(mc.toSec)}` : formatSecLabel(mc.atSec);
      return `- ${mTag} ${tTag} | ${mc.label || mc.text || '참고 장면'}${(mc.frames || []).length ? ` (그림 ${mc.frames.length}장 확보)` : ''}`;
    })
    : [];
  const lines = [
    '아래 자료를 한국 3060 보통 성인(국내파 영어 학습·생활 정보) 눈높이로 분석해 아래 항목 형식 그대로 정리해 줘.',
    '주의사항:',
    '1. 학술 전문용어(조음·유성음 등), 지어낸 1인칭 경험담·지인 대화, 과장 숫자(0.1초 만에·100% 보장), 남의 화면·문구 그대로 베끼기, 쿠팡 이미지·광고 표시 누락, 애드센스 정책 위반은 절대 [핵심 원리]나 [가져올 기법]에 넣지 말고 [버릴 점]으로 따로 분리해 줘.',
    '2. [핵심 원리]는 위 안전선에 걸리지 않는 안전한 원리만 정확히 3줄로 써 줘.',
    '3. 따옴표나 중괄호(JSON) 없이 아래 대괄호 제목 그대로 평문으로 써 줘.',
    `4. [추천 태그]는 현재 고정 태그(1줄: ${KNOWLEDGE_INTENT_LINE1.join(', ')} / 2줄: ${KNOWLEDGE_INTENT_LINE2.join(', ')})와 내 추가 태그(3줄: ${customList.length ? customList.join(', ') : '없음'}) 중 비슷한 것을 먼저 고르고, 완전히 다른 결일 때만 "새 태그: 이름"을 최대 1개 제안해 줘.`,
    '',
    '--- 분석할 자료 ---',
    `- 카드 번호: ${norm.id || '-'}`,
    `- 유형: ${norm.inputKind || 'video'}${isInsight ? ' (강의·노하우 인사이트형)' : ''}`,
    `- 제목: ${norm.title || norm.source || '-'}`,
    `- 출처: ${norm.source || '-'}`,
    `- 적용 단계: ${(norm.targetStages || []).join(', ') || '-'}`,
    `- 가져오려는 의도: ${(norm.intentTags || []).join(', ') || '-'}${memo ? ` · 메모: ${memo}` : ''}`,
    ...(manualSummary.length ? ['', '--- 이미 지정/캡처된 시점 ---', ...manualSummary] : []),
    ...(bodySnippet ? ['', '--- 본문 일부 ---', bodySnippet] : []),
    '',
    '--- 반드시 이 형식 그대로 답해 줘 ---',
    '[유형]',
    isInsight ? '강의·노하우' : '시각·모션 레퍼런스',
    '',
    '[영상 주소]',
    norm.source || '-',
    '',
    '[추천 태그]',
    '- 고정: (위 1줄·2줄 고정 태그 중 해당하는 것 1~3개, 쉼표 구분)',
    '- 추가: (위 3줄 내 추가 태그 중 비슷한 것 0~2개 / 완전히 다른 결이면 "새 태그: 이름" 최대 1개, 없으면 없음)',
    '',
    '[핵심 원리]',
    '1. (안전선 통과 원리 1줄)',
    '2. (안전선 통과 원리 2줄)',
    '3. (안전선 통과 원리 3줄)',
    '',
    '[가져올 기법]',
    '- (화면 분할·색 대비·타이포 크기·카메라 움직임·전환 방식·박자 등 우리 영상에 옮길 구체 기법)',
    '',
    '[우리 식 적용 1줄]',
    '(3060 국내파 눈높이로 우리 영상·글에 어떻게 녹일지 1줄)',
    '',
    '[버릴 점]',
    '- (두고 올 것: 저작권상 베끼면 안 되는 고유 그림·문구·캐릭터, 또는 3060·안전선 불일치 요소 / 없으면 없음)',
  ];
  if (norm.inputKind === 'video' || isUrl(norm.source)) {
    lines.push(
      '',
      '[캡처 시점]',
      isVisualVideo
        ? '- [정지] 00:00:12 | 구도·색·타이포 정지 참고 이유\n- [모션] 00:01:21~00:01:24 | 모션그래픽·카메라·전환 움직임 구간 (최대 30곳 · 화면 미확인 시 끝에 "(자막 추정)" 표기, 못 잡으면 "생략 이유: 자막 기준 분석이라 실제 화면 미확인")'
        : '- [정지] 00:00:12 | 참고할 화면 이유 (최대 30곳 · 모션/전환은 [모션] 00:01:21~00:01:24 · 없으면 생략 이유: 개념·강의 중심이라 화면 캡처 불필요)',
    );
  }
  if (isInsight) {
    lines.push(
      '',
      '[전체 핵심]',
      '- [00:55] 핵심 제목 | 구체 기준과 사례 | 우리 채널에 새로 챙길 포인트',
    );
  }
  return lines.join('\n');
}

function parseTimestampSec(token = '') {
  const s = String(token || '').trim();
  if (!s) return null;
  const hms = s.match(/^(\d{1,2}):(\d{2}):(\d{2})(?:\.(\d+))?$/);
  if (hms) return Number(hms[1]) * 3600 + Number(hms[2]) * 60 + Number(hms[3]) + (hms[4] ? Number(`0.${hms[4]}`) : 0);
  const ms = s.match(/^(\d{1,3}):(\d{2})(?:\.(\d+))?$/);
  if (ms) return Number(ms[1]) * 60 + Number(ms[2]) + (ms[3] ? Number(`0.${ms[3]}`) : 0);
  const sec = s.match(/^(\d+(?:\.\d+)?)\s*(?:초|s|sec)?$/i);
  if (sec) return Number(sec[1]);
  return null;
}

function stripBulletPrefix(line = '') {
  return String(line || '')
    .trim()
    .replace(/^(?:[-*•·]|(?:\d{1,2})[.)]|[①②③④⑤⑥⑦⑧⑨⑩])\s*/, '')
    .trim();
}

/**
 * 다양한 타임스탬프 목록([정지] 00:00:00, [모션] 00:01:21~00:01:24, [00:00:00] 설명, 00:01:21 설명, 12초~22초 등)을
 * 최대 30곳까지 정지/모션 2모드 구조로 파싱한다.
 */
export function parseManualTimestamps(rawText = '', {defaultMode = 'auto', maxPoints = KNOWLEDGE_MANUAL_CAPTURE_MAX} = {}) {
  const cap = Math.max(1, Math.min(KNOWLEDGE_MANUAL_CAPTURE_MAX, Number(maxPoints) || KNOWLEDGE_MANUAL_CAPTURE_MAX));
  const lines = String(rawText || '').replace(/^\uFEFF/, '').split(/\r?\n/);
  const out = [];
  const seen = new Set();
  const timePart = '(?:\\d+\\s*분\\s*\\d+(?:\\.\\d+)?\\s*초?|\\d{1,2}:\\d{2}:\\d{2}(?:\\.\\d+)?|\\d{1,3}:\\d{2}(?:\\.\\d+)?|\\d+(?:\\.\\d+)?\\s*(?:초|s|sec))';
  const rangeRe = new RegExp(`\\[?\\s*(${timePart})\\s*(?:에서|부터|~|-|–|—)\\s*(${timePart})(?:\\s*까지)?\\s*\\]?`, 'i');
  const singleRe = new RegExp(`\\[?\\s*(${timePart})\\s*\\]?`, 'i');

  for (const rawLine of lines) {
    const cleaned = stripBulletPrefix(rawLine);
    if (!cleaned || /^(?:없음|해당\s*없음|-|---+|생략\s*이유|캡처\s*생략)/i.test(cleaned)) continue;

    let explicitMode = null;
    let body = cleaned;
    const modePrefix = body.match(/^\[?\s*(정지|스타일|스틸|모션|움직임|전환|카메라)\s*\]?\s*[:：|｜-]?\s*/i);
    if (modePrefix) {
      explicitMode = /^(?:정지|스타일|스틸)$/i.test(modePrefix[1]) ? 'still' : 'motion';
      body = body.slice(modePrefix[0].length).trim();
    }

    const captionEstimate = /\(\s*자막\s*추정\s*\)|자막\s*추정/.test(body);
    const rangeMatch = body.match(rangeRe);
    if (rangeMatch) {
      const fromSec = round2(parseTimeTokenToSec(rangeMatch[1]));
      const toSec = round2(parseTimeTokenToSec(rangeMatch[2]));
      if (Number.isFinite(fromSec) && Number.isFinite(toSec) && fromSec >= 0 && toSec > fromSec) {
        const key = `r:${fromSec}-${toSec}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const desc = body
          .replace(rangeMatch[0], '')
          .replace(/^[\s|｜:：\-–—·]+/, '')
          .trim();
        const label = desc.split(/[:：|｜]/)[0].trim().slice(0, 60) || `${formatSecLabel(fromSec)}~${formatSecLabel(toSec)} 구간`;
        const mode = explicitMode || (defaultMode === 'still' ? 'still' : 'motion');
        out.push({
          mode,
          atSec: fromSec,
          fromSec,
          toSec,
          label,
          text: desc || label,
          ...(captionEstimate ? {captionEstimate: true} : {}),
          frames: [],
        });
        if (out.length >= cap) break;
        continue;
      }
    }

    const singleMatch = body.match(singleRe);
    if (!singleMatch) continue;
    // 앞쪽 40자 안에 시점이 있어야 일반 본문 속 숫자("3초 만에") 오탐을 막는다
    if ((singleMatch.index ?? 0) > 40) continue;
    const atSec = round2(parseTimeTokenToSec(singleMatch[1]));
    if (!Number.isFinite(atSec) || atSec < 0) continue;
    // 단일 숫자+"초"만 있는 경우(예: "3초")는 줄 시작 부분일 때만 허용
    if (/^\d+(?:\.\d+)?\s*(?:초|s|sec)$/i.test(singleMatch[1].trim()) && (singleMatch.index ?? 0) > 6) continue;

    const key = `s:${atSec}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const desc = body
      .replace(singleMatch[0], '')
      .replace(/^[\s|｜:：\-–—·]+/, '')
      .trim();
    const label = desc.split(/[:：|｜]/)[0].trim().slice(0, 60) || `${formatSecLabel(atSec)} 시점`;
    const mode = explicitMode || (defaultMode === 'motion' ? 'motion' : 'still');
    out.push({
      mode,
      atSec,
      label,
      text: desc || label,
      ...(captionEstimate ? {captionEstimate: true} : {}),
      frames: [],
    });
    if (out.length >= cap) break;
  }

  return out.sort((a, b) => a.atSec - b.atSec);
}

/** 붙여넣은 텍스트가 제미나이 Gem · 외부 AI 분석 양식인지 자동 판별한다. */
export function looksLikeExternalAiAnalysisText(rawText = '') {
  const text = String(rawText || '').replace(/^\uFEFF/, '').trim();
  if (!text) return false;
  if (/```(?:json)?[\s\S]*"principles"\s*:[\s\S]*```/i.test(text)) return true;
  if (text.startsWith('{') && text.endsWith('}') && /"principles"\s*:/.test(text)) return true;
  const hasPrinciples = /(?:^|\r?\n)\s*(?:#{1,4}\s*)?(?:\*\*)?\[?\s*(?:핵심\s*원리(?:\s*3줄)?|원리(?:\s*3줄)?)\s*\]?(?:\*\*)?\s*:?/i.test(text);
  if (!hasPrinciples) return false;
  const hasCompanion = /(?:^|\r?\n)\s*(?:#{1,4}\s*)?(?:\*\*)?\[?\s*(?:우리\s*식\s*적용|3060\s*적용|적용\s*번역|가져올\s*기법|연출\s*기법|캡처\s*시점|버릴\s*점|두고\s*올\s*것)/i.test(text);
  return hasCompanion;
}

/**
 * 묶음 2-2: 외부 AI가 작성한 쉬운 항목형 답변(또는 JSON 코드블록)을 validateKnowledgeAnalysis 입력 형태로 해석한다.
 */
export function parseExternalAiAnalysisText(rawText = '', {inputKind = 'video', captureMode = 'auto'} = {}) {
  const text = String(rawText || '').replace(/^\uFEFF/, '').trim();
  if (!text) throw new Error('붙여넣을 외부 AI 답변을 입력해 주세요.');

  // 1) JSON이나 ```json ... ``` 형식이면 그대로 파싱 허용
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const maybeJson = fenced ? fenced[1].trim() : text;
  if (maybeJson.startsWith('{') && maybeJson.endsWith('}')) {
    try {
      const parsed = JSON.parse(maybeJson);
      if (parsed && typeof parsed === 'object') return parsed;
    } catch { /* JSON 파싱 실패 시 아래 항목형 파서로 부드럽게 이어감 */ }
  }

  const sections = {
    kind: [],
    sourceUrl: [],
    recommendedTags: [],
    principles: [],
    techniques: [],
    translation: [],
    discard: [],
    capture: [],
    insights: [],
  };
  const headerDefs = [
    ['kind', /^(?:#{1,4}\s*)?(?:\*\*)?\[?\s*(?:유형|분류)\s*\]?(?:\*\*)?\s*:?\s*(.*)$/i],
    ['sourceUrl', /^(?:#{1,4}\s*)?(?:\*\*)?\[?\s*(?:영상\s*주소|출처\s*주소|유튜브\s*주소|원본\s*주소)\s*\]?(?:\*\*)?\s*:?\s*(.*)$/i],
    ['recommendedTags', /^(?:#{1,4}\s*)?(?:\*\*)?\[?\s*(?:추천\s*태그(?:\([^)]*\))?|태그\s*추천)\s*\]?(?:\*\*)?\s*:?\s*(.*)$/i],
    ['principles', /^(?:#{1,4}\s*)?(?:\*\*)?\[?\s*(?:핵심\s*원리(?:\s*3줄)?|원리(?:\s*3줄)?)\s*\]?(?:\*\*)?\s*:?\s*(.*)$/i],
    ['techniques', /^(?:#{1,4}\s*)?(?:\*\*)?\[?\s*(?:가져올\s*기법(?:\([^)]*\))?|연출\s*기법|시각·?모션\s*기법)\s*\]?(?:\*\*)?\s*:?\s*(.*)$/i],
    ['translation', /^(?:#{1,4}\s*)?(?:\*\*)?\[?\s*(?:우리\s*식\s*적용(?:\s*번역)?(?:\s*1줄)?|3060\s*적용(?:\s*번역)?(?:\s*1줄)?|적용\s*번역(?:\s*1줄)?)\s*\]?(?:\*\*)?\s*:?\s*(.*)$/i],
    ['discard', /^(?:#{1,4}\s*)?(?:\*\*)?\[?\s*(?:두고\s*올\s*것\s*[·/]?\s*버릴\s*점|버릴\s*점(?:\([^)]*\))?|두고\s*올\s*것|제외할\s*점|주의할\s*점)\s*\]?(?:\*\*)?\s*:?\s*(.*)$/i],
    ['capture', /^(?:#{1,4}\s*)?(?:\*\*)?\[?\s*(?:캡처\s*시점(?:\([^)]*\))?|참고\s*시점)\s*\]?(?:\*\*)?\s*:?\s*(.*)$/i],
    ['insights', /^(?:#{1,4}\s*)?(?:\*\*)?\[?\s*(?:전체\s*핵심(?:\([^)]*\))?|전체\s*인사이트(?:\([^)]*\))?)\s*\]?(?:\*\*)?\s*:?\s*(.*)$/i],
  ];

  let current = null;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || /^---+$/.test(line)) continue;
    let matchedHeader = false;
    for (const [key, re] of headerDefs) {
      const m = line.match(re);
      if (m) {
        current = key;
        const inlineRest = String(m[1] || '').trim();
        if (inlineRest && !/^\([^)]*일 때만/.test(inlineRest)) sections[key].push(inlineRest);
        matchedHeader = true;
        break;
      }
    }
    if (matchedHeader) continue;
    if (current) sections[current].push(line);
  }

  const detectedKind = sections.kind.map(stripBulletPrefix).filter(Boolean).join(' ').trim();
  const urlMatch = sections.sourceUrl.join(' ').match(/https?:\/\/[^\s)>\]]+/i);
  const sourceUrl = urlMatch ? urlMatch[0].trim() : '';

  const recommendedTags = [];
  const newTagProposals = [];
  for (const rawTagLine of sections.recommendedTags) {
    let body = stripBulletPrefix(rawTagLine).replace(/\*\*|__/g, '').trim();
    if (!body) continue;
    body = body.replace(/^(?:고정(?:\s*태그)?|추가(?:\s*태그)?|내\s*추가(?:\s*태그)?|기존(?:\s*태그)?)\s*[:：]\s*/i, '').trim();
    if (!body || /^(?:없음|해당\s*없음|-)$/.test(body)) continue;
    for (const part of body.split(/[,;，|｜]+/)) {
      let cleaned = part.replace(/^["'`'“”‘’]+|["'`'“”‘’]+$/g, '').trim();
      if (/^[(\（].*[)\）]$/.test(cleaned) && !cleaned.slice(1, -1).includes('(')) {
        cleaned = cleaned.slice(1, -1).trim();
      }
      if (!cleaned || /^(?:없음|해당\s*없음|-)$/.test(cleaned) || /^위\s*/.test(cleaned)) continue;
      const newMatch = cleaned.match(/^새\s*태그(?:\s*제안)?\s*[:：]\s*(.+)$/i);
      if (newMatch) {
        const cand = newMatch[1]
          .replace(/\s*[(\（][^)\）]*[)\）]\s*$/, '')
          .replace(/^["'`'“”‘’<\[]+|["'`'“”‘’>\]]+$/g, '')
          .trim();
        if (cand && !/^(?:없음|해당\s*없음|이름|-)$/.test(cand) && newTagProposals.length < 1) {
          newTagProposals.push(cand);
        }
      } else {
        recommendedTags.push(cleaned);
      }
    }
  }

  const principles = sections.principles
    .map(stripBulletPrefix)
    .filter((l) => l && !/^\(안전선 통과 원리/.test(l));

  const techniques = sections.techniques
    .map(stripBulletPrefix)
    .filter((l) => l && !/^(?:없음|해당\s*없음|-)$/.test(l) && !/^\(화면 분할/.test(l));

  const translation3060 = sections.translation
    .map(stripBulletPrefix)
    .filter(Boolean)
    .join(' ')
    .trim();

  const discardPoints = sections.discard
    .map(stripBulletPrefix)
    .filter((l) => l && !/^(?:없음|해당\s*없음|-)$/.test(l));

  const manualCapturePoints = [];
  const capturePoints = [];
  let noCaptureReason = '';
  const effectiveVideo = inputKind === 'video' || Boolean(sourceUrl && VIDEO_HOST_RE.test(sourceUrl));
  if (effectiveVideo) {
    const nonReasonLines = [];
    for (const raw of sections.capture) {
      const cleaned = stripBulletPrefix(raw);
      if (!cleaned || /^(?:없음|해당\s*없음|-)$/.test(cleaned)) continue;
      const reasonMatch = cleaned.match(/^(?:생략\s*이유|캡처\s*생략|이유)\s*[:：]\s*(.+)$/i);
      if (reasonMatch) {
        noCaptureReason = reasonMatch[1].trim();
        continue;
      }
      nonReasonLines.push(cleaned);
    }
    const parsedManual = parseManualTimestamps(nonReasonLines.join('\n'), {defaultMode: captureMode || 'auto', maxPoints: KNOWLEDGE_MANUAL_CAPTURE_MAX});
    if (parsedManual.length) {
      manualCapturePoints.push(...parsedManual);
      for (const mp of parsedManual.slice(0, KNOWLEDGE_CAPTURE_MAX)) {
        if (mp.fromSec != null && mp.toSec != null && mp.toSec > mp.fromSec) {
          capturePoints.push({
            mode: 'range',
            fromSec: mp.fromSec,
            toSec: mp.toSec,
            atSec: mp.fromSec,
            windowSec: 0,
            reason: mp.text || mp.label || '참고 구간',
          });
        } else {
          capturePoints.push({
            atSec: mp.atSec,
            windowSec: KNOWLEDGE_CAPTURE_WINDOW_SEC,
            reason: mp.text || mp.label || '참고 장면',
          });
        }
      }
    } else if (nonReasonLines.length && !noCaptureReason) {
      noCaptureReason = nonReasonLines[0];
    }
  }

  const fullInsights = [];
  for (const raw of sections.insights) {
    const cleaned = stripBulletPrefix(raw);
    if (!cleaned || /^(?:없음|해당\s*없음|-)$/.test(cleaned)) continue;
    const tsMatch = cleaned.match(/^\[([^\]]+)\]\s*(.*)$/);
    const timestamp = tsMatch ? tsMatch[1].trim() : '';
    const rest = tsMatch ? tsMatch[2].trim() : cleaned;
    const parts = rest.split(/\s*[|｜]\s*/).map((p) => p.trim()).filter(Boolean);
    if (parts.length >= 2) {
      fullInsights.push({
        timestamp,
        title: parts[0],
        detail: parts[1],
        ...(parts[2] ? {ourGap: parts.slice(2).join(' · ')} : {}),
      });
    } else if (rest) {
      fullInsights.push({timestamp, title: rest.slice(0, 40), detail: rest});
    }
  }

  return {
    principles,
    translation3060,
    discardPoints,
    capturePoints,
    ...(recommendedTags.length ? {recommendedTags} : {}),
    ...(newTagProposals.length ? {newTagProposals} : {}),
    ...(techniques.length ? {techniques} : {}),
    ...(sourceUrl ? {sourceUrl} : {}),
    ...(detectedKind ? {detectedKind} : {}),
    ...(manualCapturePoints.length ? {manualCapturePoints} : {}),
    ...(noCaptureReason ? {noCaptureReason} : {}),
    ...(fullInsights.length ? {fullInsights} : {}),
    principleKey: principles[0] || '',
  };
}

/** 공백·가운뎃점·슬래시·하이픈을 뗀 비교 키로 유사 태그 중복 생성을 막는다. */
function normalizeTagCompareKey(label = '') {
  return String(label || '')
    .toLowerCase()
    .replace(/[\s·•.,/\-_()\[\]]+/g, '')
    .trim();
}

/**
 * 외부 AI의 [추천 태그]를 현재 고정 태그(1·2줄)와 3줄 customIntents에 대조해
 * 비슷한 결은 기존 태그로 재사용하고, 완전히 새로운 결(새 태그 제안 최대 1개)은 3줄 목록에 자동 추가한다.
 */
export function resolveAndApplyRecommendedTags(projectDir, {
  recommendedTags = [],
  newTagProposals = [],
  existingIntentTags = [],
  dryRun = false,
} = {}) {
  const drawer = loadDrawer(projectDir);
  const customList = Array.isArray(drawer.customIntents) ? drawer.customIntents : [];
  const canonicalByKey = new Map();
  for (const tag of [...KNOWLEDGE_INTENT_LINE1, ...KNOWLEDGE_INTENT_LINE2, ...customList]) {
    const k = normalizeTagCompareKey(tag);
    if (k && !canonicalByKey.has(k)) canonicalByKey.set(k, tag);
  }

  const resolved = [...(Array.isArray(existingIntentTags) ? existingIntentTags : [])].map((x) => String(x || '').trim()).filter(Boolean);
  const addedCustomTags = [];
  const pushUnique = (t) => { if (t && !resolved.includes(t)) resolved.push(t); };

  for (const raw of Array.isArray(recommendedTags) ? recommendedTags : []) {
    const hit = canonicalByKey.get(normalizeTagCompareKey(raw));
    if (hit) pushUnique(hit);
  }

  for (const rawNew of (Array.isArray(newTagProposals) ? newTagProposals : []).slice(0, 1)) {
    const label = String(rawNew || '').replace(/\s+/g, ' ').trim();
    if (!label) continue;
    const key = normalizeTagCompareKey(label);
    const existingHit = canonicalByKey.get(key);
    if (existingHit) {
      pushUnique(existingHit);
      continue;
    }
    if ([...label].length < 2 || [...label].length > CUSTOM_INTENT_MAX_CHARS) continue;
    if (detectSafetyMatches(label).length > 0) continue;
    if (dryRun) {
      canonicalByKey.set(key, label);
      addedCustomTags.push(label);
      pushUnique(label);
      continue;
    }
    try {
      addCustomIntent(projectDir, label);
      canonicalByKey.set(key, label);
      addedCustomTags.push(label);
      pushUnique(label);
    } catch { /* 이미 있거나 길이 제한 초과 시 무시 */ }
  }

  return {mergedTags: resolved, addedCustomTags};
}

/** 외부 AI 답변의 사전 안전선·필수 항목 줄번호 진단(카드 생성 전/후 공통 사용). */
function assertExternalAiParsedValid(parsed) {
  const rawPrinciples = Array.isArray(parsed.principles) ? parsed.principles.map((p) => String(p || '').trim()).filter(Boolean) : [];
  if (!rawPrinciples.length) {
    throw new Error('[핵심 원리] 항목을 찾지 못했습니다. 요청문 형식([핵심 원리] 1~3줄 · [우리 식 적용 1줄])대로 붙여넣어 주세요.');
  }
  const blockedLines = [];
  rawPrinciples.forEach((line, i) => {
    const hits = detectSafetyMatches(line);
    if (hits.length) {
      blockedLines.push(`${i + 1}번 줄(${hits.map((h) => `${h.ruleId} ${h.ruleName}`).join(', ')})`);
    }
  });
  const safeCount = rawPrinciples.length - blockedLines.length;
  if (blockedLines.length && safeCount !== KNOWLEDGE_PRINCIPLES_COUNT) {
    throw new Error(`핵심 원리 ${blockedLines.join(' · ')}이(가) 고정 안전선에 걸려 안전한 원리가 ${safeCount}줄만 남았습니다. 해당 줄을 쉬운 말로 고치거나 [버릴 점]으로 옮기고 안전한 원리 ${KNOWLEDGE_PRINCIPLES_COUNT}줄을 맞춰 다시 저장해 주세요.`);
  }
  if (safeCount !== KNOWLEDGE_PRINCIPLES_COUNT) {
    throw new Error(`[핵심 원리]는 정확히 ${KNOWLEDGE_PRINCIPLES_COUNT}줄이어야 합니다(현재 ${safeCount}줄). 빠진 줄을 채우거나 줄 수를 ${KNOWLEDGE_PRINCIPLES_COUNT}줄로 맞춰 주세요.`);
  }
  if (!String(parsed.translation3060 || '').trim()) {
    throw new Error('[우리 식 적용 1줄] 항목이 비어 있습니다. 3060 국내파 눈높이 적용 문장 1줄을 적어 주세요.');
  }
}

/**
 * 묶음 2-2: 외부 AI 항목형 답변을 안전선 검사·상세 오류 안내와 함께 서랍에 '외부 AI 초안'으로 저장한다.
 * 분석 대기 카드뿐 아니라 이미 저장된 카드(원리 준비됨·외부 AI 초안) 보강·재입력도 지원하며 기존 수동 캡처·실전 메모를 보존한다.
 */
export function importExternalAiAnalysis(projectDir, itemId, rawText, {now = new Date(), sourceLabel = '외부 AI(초안)', preserveManualFrames = true, captureMode = 'auto'} = {}) {
  const drawer = loadDrawer(projectDir);
  const idx = drawer.items.findIndex((it) => it.id === itemId);
  if (idx < 0) throw new Error(`서랍에 ${itemId}가 없습니다.`);
  const item = normalizeDrawerItem(drawer.items[idx]);
  const parsed = parseExternalAiAnalysisText(rawText, {
    inputKind: item.inputKind,
    intentTags: item.intentTags,
    categories: item.categories,
    captureMode,
  });

  assertExternalAiParsedValid(parsed);

  const prevManual = Array.isArray(item.manualCaptures) ? item.manualCaptures : [];
  const res = applyKnowledgeAnalysis(projectDir, itemId, parsed, {
    now,
    analyzedBy: sourceLabel,
    externalDraft: true,
  });

  if (Array.isArray(parsed.manualCapturePoints) && parsed.manualCapturePoints.length) {
    const refreshedDrawer = loadDrawer(projectDir);
    const tIdx = refreshedDrawer.items.findIndex((it) => it.id === itemId);
    if (tIdx >= 0) {
      const prevByKey = new Map();
      for (const pm of prevManual) {
        const k = pm.fromSec != null && pm.toSec != null ? `r:${pm.fromSec}-${pm.toSec}` : `s:${pm.atSec}`;
        if (Array.isArray(pm.frames) && pm.frames.length) prevByKey.set(k, pm.frames);
      }
      const nextManual = parsed.manualCapturePoints.map((mp) => {
        const k = mp.fromSec != null && mp.toSec != null ? `r:${mp.fromSec}-${mp.toSec}` : `s:${mp.atSec}`;
        const reused = preserveManualFrames ? (prevByKey.get(k) || []) : [];
        return {...mp, frames: reused};
      });
      refreshedDrawer.items[tIdx] = {
        ...refreshedDrawer.items[tIdx],
        manualCaptures: nextManual,
        updatedAt: now.toISOString(),
      };
      saveDrawer(projectDir, refreshedDrawer);
      res.target = refreshedDrawer.items[tIdx];
    }
  }

  let addedCustomTags = [];
  if ((Array.isArray(parsed.recommendedTags) && parsed.recommendedTags.length) || (Array.isArray(parsed.newTagProposals) && parsed.newTagProposals.length)) {
    const tagRes = resolveAndApplyRecommendedTags(projectDir, {
      recommendedTags: parsed.recommendedTags,
      newTagProposals: parsed.newTagProposals,
      existingIntentTags: res.target.intentTags || [],
    });
    addedCustomTags = tagRes.addedCustomTags;
    const dNow = loadDrawer(projectDir);
    const tIdx = dNow.items.findIndex((it) => it.id === itemId);
    if (tIdx >= 0) {
      const cur = normalizeDrawerItem(dNow.items[tIdx]);
      const memo = extractItemMemo(cur);
      const nextCats = mapIntentTagsToCategories(tagRes.mergedTags, memo, {inputKind: cur.inputKind});
      const nextStages = inferTargetStages({inputKind: cur.inputKind, intentTags: tagRes.mergedTags, memo, categories: nextCats});
      dNow.items[tIdx] = {
        ...cur,
        intentTags: tagRes.mergedTags,
        intent: [...tagRes.mergedTags, memo].filter(Boolean).join(' · ') || cur.intent,
        categories: nextCats,
        targetStages: nextStages,
        updatedAt: now.toISOString(),
      };
      saveDrawer(projectDir, dNow);
      res.target = dNow.items[tIdx];
    }
  }

  return {
    ...res,
    externalDraft: true,
    capturePending: hasPendingCapturePoints(res.target),
    ...(addedCustomTags.length ? {addedCustomTags} : {}),
  };
}

/** 외부 AI 초안 카드의 팩트체크 완료를 확정해 무인 블로그·전체 단계 자동 선별에 투입할 수 있게 연다. */
export function confirmExternalDraftFactCheck(projectDir, itemId, {now = new Date(), verifiedBy = '대표님'} = {}) {
  const drawer = loadDrawer(projectDir);
  const idx = drawer.items.findIndex((it) => it.id === itemId);
  if (idx < 0) throw new Error(`서랍에 ${itemId}가 없습니다.`);
  const item = normalizeDrawerItem(drawer.items[idx]);
  if (item.externalDraft !== true) {
    return item;
  }
  const updated = {
    ...item,
    externalDraft: false,
    factCheckedAt: now.toISOString(),
    factCheckedBy: String(verifiedBy || '대표님').trim(),
    updatedAt: now.toISOString(),
  };
  drawer.items[idx] = updated;
  saveDrawer(projectDir, drawer);
  return updated;
}
const IMAGE_EXT_RE = /(?:\.(png|jpe?g|webp|gif|avif|svg)(?:[?#].*)?$|[?&]format=(?:png|jpe?g|webp|gif|avif)(?:&|$))/i;
const IMAGE_SHARE_HOST_RE = /^https?:\/\/(?:pin\.it\/|(?:[a-z0-9-]+\.)?pinterest\.[a-z.]+\/pin\/)/i;
const SHARE_FETCH_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const VIDEO_HOST_RE = /(?:youtube\.com\/|youtu\.be\/|vimeo\.com\/|tiktok\.com\/|shorts\/)/i;
const INTENT_TAG_CAT_MAP = Object.freeze({
  '강의·노하우': ['강의·노하우'],
  '대본·스토리텔링': ['강의·노하우'],
  '화면 구도·레이아웃': ['화면 구성'],
  '색·배색': ['색'],
  '자막·타이포': ['자막 모양', '글자 모양'],
  '모션·전환': ['모션그래픽'],
  '편집 호흡': ['모션그래픽'],
  '썸네일·후킹': ['화면 구성'],
});
const WEB_EXCERPT_MAX_CHARS = 6000; // allow-literal: 웹 본문 요약 상한
const PASTE_TITLE_MAX_CHARS = 40; // allow-literal: 붙여넣기 자동 제목 길이
const SCRAPE_MIN_TEXT_CHARS = 80; // allow-literal: 이보다 짧으면 본문 수집 막힘(네이버 등)으로 본다
const MAX_IMAGE_DATA_BYTES = 10 * 1024 * 1024; // allow-literal: 이미지 업로드 상한 10MB
const OEMBED_TIMEOUT_MS = 5000; // allow-literal: 유튜브 제목 조회 상한 5초
const FETCH_TIMEOUT_MS = 8000; // allow-literal: 웹·이미지 주소 조회 상한 8초

/** 주소·붙여넣기 내용으로 입력 유형(video/image/web/paste)을 판별한다. */
export function detectInputKind({source = '', pastedText = '', inputKind = ''} = {}) {
  if (KNOWLEDGE_INPUT_KINDS.includes(inputKind)) return inputKind;
  const src = String(source || '').trim();
  const paste = String(pastedText || '').trim();
  if (!src && paste) return 'paste';
  if (/^data:image\//i.test(src) || IMAGE_EXT_RE.test(src) || IMAGE_SHARE_HOST_RE.test(src)) return 'image';
  if (VIDEO_HOST_RE.test(src) || VIDEO_EXT_RE.test(src)) return 'video';
  if (/^https?:\/\//i.test(src)) return 'web';
  if (paste) return 'paste';
  return 'video';
}

const LECTURE_MEMO_RE = /강의|노하우|운영|전략|기획|가이드|비법|팁|SEO|블로그|유튜브/i;

/** 의도 버튼 2줄과 사용자 추가 버튼·선택 메모를 카테고리로 묶는다(이미지는 '이미지' 포함, 비면 ['기타']). */
export function mapIntentTagsToCategories(intentTags = [], memo = '', {inputKind = ''} = {}) {
  const tags = Array.isArray(intentTags) ? intentTags : [intentTags].filter(Boolean);
  const out = new Set();
  for (const t of tags) {
    const label = String(t || '').trim();
    if (!label) continue;
    const mapped = INTENT_TAG_CAT_MAP[label];
    if (mapped) mapped.forEach((c) => out.add(c));
    else out.add(label);
  }
  const memoText = String(memo || '').trim();
  if (memoText) {
    for (const c of classifyIntentCategories(memoText)) {
      if (c !== '기타') out.add(c);
    }
    if (LECTURE_MEMO_RE.test(memoText)) out.add('강의·노하우');
  }
  if (inputKind === 'image') out.add('이미지');
  return out.size ? [...out] : ['기타'];
}

const CUSTOM_INTENT_MAX_CHARS = 20; // allow-literal: 의도 버튼 이름 상한 20자

/** 지식서랍에 사용자가 자주 쓰는 의도 버튼을 추가한다. */
export function addCustomIntent(projectDir, rawLabel) {
  const label = String(rawLabel || '').replace(/\s+/g, ' ').trim();
  if (!label) throw new Error('추가할 의도 이름을 적어 주세요.');
  if ([...label].length > CUSTOM_INTENT_MAX_CHARS) throw new Error(`의도 버튼 이름은 ${CUSTOM_INTENT_MAX_CHARS}자 이하로 적어 주세요.`);
  const drawer = loadDrawer(projectDir);
  const prev = Array.isArray(drawer.customIntents) ? drawer.customIntents : [];
  if (KNOWLEDGE_INTENT_LINE1.includes(label) || KNOWLEDGE_INTENT_LINE2.includes(label) || prev.includes(label)) {
    throw new Error('이미 있는 의도 버튼입니다.');
  }
  const next = [...prev, label];
  saveDrawer(projectDir, {...drawer, customIntents: next});
  return next;
}

/** 지식서랍에서 사용자가 추가한 의도 버튼을 지운다. */
export function removeCustomIntent(projectDir, rawLabel) {
  const label = String(rawLabel || '').replace(/\s+/g, ' ').trim();
  const drawer = loadDrawer(projectDir);
  const prev = Array.isArray(drawer.customIntents) ? drawer.customIntents : [];
  const next = prev.filter((x) => x !== label);
  saveDrawer(projectDir, {...drawer, customIntents: next});
  return next;
}

/** HTML 엔티티를 복원한다. */
function decodeHtmlEntities(str = '') {
  return String(str || '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&(apos|#39);/gi, "'")
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : _;
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : _;
    });
}

/** HTML에서 제목과 본문 텍스트를 가볍게 뽑는다(태그·스크립트·네비게이션 제거). */
export function extractHtmlTitleAndText(html = '') {
  const raw = String(html || '');
  const titleMatch = raw.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = decodeHtmlEntities(titleMatch ? titleMatch[1] : '').replace(/\s+/g, ' ').trim();
  const stripTags = (s) => decodeHtmlEntities(
    String(s || '')
      .replace(/<(script|style|noscript|svg)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
  ).replace(/\s+/g, ' ').trim();
  const withoutChrome = raw.replace(/<(header|nav|footer|aside)[^>]*>[\s\S]*?<\/\1>/gi, ' ');
  let body = stripTags(withoutChrome).slice(0, WEB_EXCERPT_MAX_CHARS);
  if (body.length < SCRAPE_MIN_TEXT_CHARS) {
    body = stripTags(raw).slice(0, WEB_EXCERPT_MAX_CHARS);
  }
  return {title, text: body};
}

const PRIVATE_OR_LOOPBACK_HOST_RE = /^(?:localhost|127\.\d+\.\d+\.\d+|0\.0\.0\.0|::1|\[::1\]|169\.254\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)$/i;

function isSafePublicHttpUrl(rawUrl = '') {
  try {
    const u = new URL(String(rawUrl || '').trim());
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return false;
    return !PRIVATE_OR_LOOPBACK_HOST_RE.test(u.hostname);
  } catch {
    return false;
  }
}

/** HTML 메타 태그(og:image·twitter:image·og:title)에서 대표 이미지 주소와 제목을 뽑는다. */
export function extractOgImageAndTitle(html = '', baseUrl = '') {
  const raw = String(html || '');
  const pickMeta = (name) => {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const r1 = new RegExp(`(?:property|name)=["']${escaped}["'][^>]*content=["']([^"']+)["']`, 'i');
    const r2 = new RegExp(`content=["']([^"']+)["'][^>]*(?:property|name)=["']${escaped}["']`, 'i');
    return raw.match(r1)?.[1] || raw.match(r2)?.[1] || '';
  };
  const rawCandidate = pickMeta('og:image')
    || pickMeta('twitter:image:src')
    || pickMeta('twitter:image')
    || raw.match(/https:\/\/i\.pinimg\.com\/(?:originals|1200x|736x)\/[^\s"'<>]+/i)?.[0]
    || '';
  let image = '';
  if (rawCandidate) {
    const decoded = decodeHtmlEntities(rawCandidate).trim();
    try {
      const resolved = baseUrl ? new URL(decoded, baseUrl).href : new URL(decoded).href;
      if (isSafePublicHttpUrl(resolved)) image = resolved;
    } catch { /* 잘못된 URL 무시 */ }
  }
  const title = decodeHtmlEntities(pickMeta('og:title') || '').replace(/\s+/g, ' ').trim();
  return {image, title};
}

async function saveImageFromResponse(res, {mediaAbs, mediaRel, projectDir}) {
  const ct = String(res?.headers?.get?.('content-type') || '').toLowerCase();
  if (!res?.ok || !ct.startsWith('image/')) return '';
  const extRaw = ct.split('/')[1]?.split(';')[0] || 'png';
  const ext = extRaw === 'jpeg' ? 'jpg' : extRaw === 'svg+xml' ? 'svg' : /^(png|jpg|webp|gif|avif|bmp)$/.test(extRaw) ? extRaw : 'png';
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > MAX_IMAGE_DATA_BYTES) throw new Error('이미지 파일이 10MB를 넘습니다.');
  if (!buf.length) return '';
  mkdirSync(mediaAbs, {recursive: true});
  const imagePath = `${mediaRel}/ref.${ext}`;
  writeFileSync(join(projectDir, imagePath), buf);
  return imagePath;
}

/** 요약 카탈로그 마크다운 생성(data/youtube/design-drawer-catalog.md). */
export function renderDrawerCatalog(drawer) {
  const items = Array.isArray(drawer?.items) ? drawer.items : [];
  const out = [
    '# 디자인 재료 서랍 카탈로그',
    '',
    `> 자동 생성: \`scripts/design-drawer.mjs\` · 항목 ${items.length}건 · 그림 저장소: \`${DRAWER_MEDIA_REL}/\`(Git 제외 · 구글 드라이브 전용)`,
    `> ${AGENT_DRAWER_VERIFY_RULE}`,
    '',
  ];
  if (!items.length) {
    out.push('서랍이 비어 있습니다.');
    return out.join('\n');
  }
  const byCat = new Map();
  for (const cat of [...DRAWER_CATEGORIES, '기타']) byCat.set(cat, []);
  for (const it of items) {
    const cats = Array.isArray(it.categories) && it.categories.length ? it.categories : classifyIntentCategories(it.intent);
    for (const c of cats) {
      if (!byCat.has(c)) byCat.set(c, []);
      byCat.get(c).push(it);
    }
  }
  for (const [cat, list] of byCat) {
    if (!list.length) continue;
    out.push(`## ${cat} (${list.length}건)`, '');
    out.push('| ID | 제목 | 의도 | 적용 단계 | 장면 | 프롬프트 | 그림 폴더 |', '|---|---|---|---|---|---|---|');
    for (const rawIt of list) {
      const it = normalizeDrawerItem(rawIt);
      if (it.status === 'merged') continue;
      const picks = Array.isArray(it.picks) ? it.picks : [];
      const done = picks.filter((p) => p.prompt).length;
      const cell = (v) => String(v || '-').replace(/\r?\n+/g, ' ').replace(/\|/g, '/').trim();
      const tagHint = it.analysis?.translation3060
        ? ` (적용: ${it.analysis.translation3060}${Array.isArray(it.analysis?.techniques) && it.analysis.techniques.length ? ` · 기법: ${it.analysis.techniques.slice(0, 2).join(', ')}` : ''})`
        : (it.tags?.take ? ` (원리: ${it.tags.take})` : '');
      const reinfHint = Array.isArray(it.reinforcements) && it.reinforcements.length ? ` · 보강 +${it.reinforcements.length}` : '';
      const outHint = it.outcomes?.usedCount ? ` · ${it.outcomes.usedCount}편 사용` : '';
      const stageText = (it.targetStages || []).join('/') || '-';
      const manualPts = Array.isArray(it.manualCaptures) ? it.manualCaptures : [];
      const autoPts = Array.isArray(it.analysis?.capturePoints) ? it.analysis.capturePoints : [];
      const capPtsCount = manualPts.length || autoPts.length;
      const capFramesCount = manualPts.reduce((s, p) => s + (p.frames?.length || 0), 0) + autoPts.reduce((s, p) => s + (p.frames?.length || 0), 0);
      const sceneCell = capPtsCount > 0 ? `캡처 ${capPtsCount}곳·${capFramesCount}장` : `${(it.scenes || []).length}개`;
      out.push(`| ${cell(it.id)} | ${cell((it.title || it.source) + reinfHint + outHint)} | ${cell((it.intent || '-') + tagHint)} | ${cell(stageText)} | ${sceneCell} | ${done}/${picks.length} | \`${cell(it.mediaDir)}\` |`);
    }
    out.push('');
  }
  const removedSet = new Set(Array.isArray(drawer?.removedSourceIndexIds) ? drawer.removedSourceIndexIds : []);
  const hiddenSet = new Set(Array.isArray(drawer?.hiddenSourceIndexIds) ? drawer.hiddenSourceIndexIds : []);
  out.push('## 연결된 위키·외부 참고자료 색인 (원문 복사 없음)', '');
  out.push('| 유형 | 제목 | 적용 단계 | 경로 |', '|---|---|---|---|');
  for (const s of KNOWLEDGE_SOURCE_INDEX) {
    if (removedSet.has(s.id) || hiddenSet.has(s.id)) continue;
    const kindLabel = s.kind === 'wiki' ? '위키' : '외부 참고';
    out.push(`| ${kindLabel} | ${s.title} | ${s.stages.join('/')} | \`${s.path}\` |`);
  }
  out.push('');
  return out.join('\n').trim();
}

/**
 * URL에서 임시로 내려받은 원본 영상만 영구 삭제한다(로컬 파일은 절대 삭제하지 않음).
 */
export function cleanupDownloadedVideo(filePath, {isDownloaded = false} = {}) {
  if (!isDownloaded || !filePath) return false;
  if (!existsSync(filePath)) return false;
  removeFileSync(filePath);
  return true;
}

/**
 * PC 2대 공용 POSIX 상대 경로(public/reference/design-drawer/...)로 정규화한다.
 * 절대 경로·상위 이동(..)·구글 드라이브 동기화 폴더 밖 경로는 차단한다.
 */
export function toCommonRelativeMediaPath(rawPath, projectDir = '') {
  const raw = String(rawPath || '').trim();
  if (!raw) throw new Error('미디어 경로가 비어 있습니다.');
  let candidate = raw;
  const looksAbs = isAbsolute(raw) || /^[A-Za-z]:[\\/]/.test(raw) || raw.startsWith('/');
  if (looksAbs) {
    if (!projectDir) throw new Error(`PC 공용 상대 경로만 허용됩니다: ${rawPath}`);
    candidate = relative(resolve(projectDir), resolve(raw));
  }
  const posix = toPosix(candidate).replace(/^\.\//, '');
  if (!posix || posix.startsWith('/') || /^[A-Za-z]:/.test(posix) || posix.split('/').includes('..')) {
    throw new Error(`허용되지 않는 미디어 경로입니다: ${rawPath}`);
  }
  if (!posix.startsWith(`${DRAWER_MEDIA_REL}/`)) {
    throw new Error(`미디어 경로는 ${DRAWER_MEDIA_REL}/ 안이어야 합니다: ${posix}`);
  }
  return posix;
}

function isSafeDrawerMediaRel(rawPath) {
  const raw = String(rawPath || '').trim();
  if (!raw) return true;
  if (isAbsolute(raw) || /^[A-Za-z]:/.test(raw) || raw.startsWith('/')) return false;
  const posix = toPosix(raw).replace(/^\.\//, '');
  if (posix.split('/').includes('..')) return false;
  return posix.startsWith(`${DRAWER_MEDIA_REL}/`);
}

/**
 * 저장 위치·원본 삭제 안전선(⑧번)을 검사한다.
 */
export function verifyDrawerSafety(projectDir, drawer) {
  const problems = [];
  const items = Array.isArray(drawer?.items) ? drawer.items : (drawer?.id ? [drawer] : []);
  const checkRel = (id, label, val) => {
    if (val && !isSafeDrawerMediaRel(val)) {
      problems.push(`${id}: ${label}(${val})가 ${DRAWER_MEDIA_REL}/ 밖이거나 절대 경로입니다.`);
    }
  };
  for (const it of items) {
    const mediaRel = String(it.mediaDir || '');
    checkRel(it.id, '그림 폴더', mediaRel);
    checkRel(it.id, '이미지 파일', it.imagePath);
    const mediaAbs = mediaRel && isSafeDrawerMediaRel(mediaRel) ? join(projectDir, mediaRel) : '';
    if ((it.sourceKind === 'url' || isUrl(it.source)) && mediaAbs && existsSync(mediaAbs)) {
      for (const dirToCheck of [mediaAbs, join(mediaAbs, 'captures'), join(mediaAbs, 'manual')]) {
        if (!existsSync(dirToCheck)) continue;
        const leftover = readdirSync(dirToCheck).filter((f) => VIDEO_EXT_RE.test(f));
        if (leftover.length) problems.push(`${it.id}: URL 원본 영상 파일(${leftover.join(', ')})이 삭제되지 않고 남아 있습니다.`);
      }
    }
    for (const sc of it.scenes || []) {
      checkRel(it.id, '장면 그림', sc.image);
      for (const im of sc.images || []) checkRel(it.id, '장면 탐색 그림', im?.path);
    }
    for (const pk of it.picks || []) {
      for (const fr of pk.frames || []) checkRel(it.id, '모션 그림', fr);
    }
    for (const pt of it.analysis?.capturePoints || []) {
      for (const fr of pt.frames || []) checkRel(it.id, '지정 시점 캡처', fr?.path);
    }
    for (const pt of it.manualCaptures || []) {
      for (const fr of pt.frames || []) checkRel(it.id, '수동 시점 캡처', fr?.path);
    }
    for (const rf of it.reinforcements || []) {
      checkRel(it.id, '보강 이미지', rf.imagePath);
      for (const pt of rf.capturePoints || []) {
        for (const fr of pt.frames || []) checkRel(it.id, '보강 캡처', fr?.path);
      }
    }
  }
  return {ok: problems.length === 0, problems};
}

/** 새 항목 id: dd-YYYYMMDD-N(KST 날짜, 같은 날 순번 · 삭제한 번호는 재사용하지 않는다). */
export function nextDrawerId(items, now = new Date(), {deletedIds = [], deletedLog = []} = {}) {
  const kst = new Date(now.getTime() + 9 * 3600 * 1000); // allow-literal: KST = UTC+9
  const day = kst.toISOString().slice(0, 10).replace(/-/g, '');
  const allIds = [
    ...(Array.isArray(items) ? items.map((it) => String(it?.id || '')) : []),
    ...(Array.isArray(deletedIds) ? deletedIds.map((id) => String(id || '')) : []),
    ...(Array.isArray(deletedLog) ? deletedLog.map((d) => String(d?.id || '')) : []),
  ];
  const used = allIds.filter((id) => id.startsWith(`dd-${day}-`)).map((id) => Number(id.split('-')[2]) || 0);
  return `dd-${day}-${(used.length ? Math.max(...used) : 0) + 1}`;
}

export const isUrl = (s) => /^https?:\/\//i.test(String(s || '').trim());

/** 받기 명령 인수. 쿠키·로그인 옵션은 절대 넣지 않는다(채널 계정 보호, 대표님 12/06). 프레임 추출 전용은 오디오 제외 경량 포맷을 기본 사용한다. */
export function ytDlpArgs(url, outDir, {videoOnly = true} = {}) {
  if (videoOnly) {
    return [
      '--no-playlist',
      '--encoding', 'utf-8', // 윈도에서 제목 한글이 깨지지 않게(12/06 실측)
      '--no-simulate',
      '--print', '%(title)s\t%(duration)s\t%(uploader)s',
      '-f', 'bv*[height<=1080][ext=mp4]/bv*[height<=1080]/b[height<=1080]/b',
      '-o', join(outDir, 'source.%(ext)s'),
      url,
    ];
  }
  return [
    '--no-playlist',
    '--encoding', 'utf-8',
    '--no-simulate',
    '--print', '%(title)s\t%(duration)s\t%(uploader)s',
    '-f', 'bv*[height<=1080]+ba/b[height<=1080]/b',
    '--merge-output-format', 'mp4',
    '-o', join(outDir, 'source.%(ext)s'),
    url,
  ];
}

/** 받기 인수에 로그인·쿠키가 섞였는지(시험·안전 확인용). */
export const hasLoginArgs = (args) => args.some((a) => /^--(cookies|cookies-from-browser|username|password|netrc)/.test(String(a)));

/** PySceneDetect list-scenes CSV → [{n, start, end}] (초). 첫 줄은 전환 시각 목록, 둘째 줄이 머리글. */
export function parseSceneCsv(text) {
  const lines = String(text || '').split(/\r?\n/).filter(Boolean);
  const headerIdx = lines.findIndex((l) => /^Scene Number,/.test(l));
  if (headerIdx < 0) return [];
  const header = lines[headerIdx].split(',');
  const iStart = header.indexOf('Start Time (seconds)');
  const iEnd = header.indexOf('End Time (seconds)');
  if (iStart < 0 || iEnd < 0) return [];
  return lines.slice(headerIdx + 1).map((l, i) => {
    const c = l.split(',');
    return {n: i + 1, start: round2(c[iStart]), end: round2(c[iEnd])};
  }).filter((s) => Number.isFinite(s.start) && Number.isFinite(s.end) && s.end > s.start);
}

/** 장면 찾기 도구가 없을 때: 영상 편집 도구 showinfo 출력의 pts_time(바뀐 시각) → 장면 목록. */
export function scenesFromCutTimes(cutTimes, duration) {
  const cuts = [...new Set(cutTimes.map(round2))].filter((t) => t > 0 && t < duration).sort((a, b) => a - b);
  const edges = [0, ...cuts, round2(duration)];
  return edges.slice(1).map((end, i) => ({n: i + 1, start: edges[i], end}));
}

export const parseShowinfoTimes = (stderr) => [...String(stderr || '').matchAll(/pts_time:([0-9.]+)/g)].map((m) => Number(m[1]));

/** 장면마다 대표 그림을 딸 시각(가운데). */
export const sceneFrameTime = (scene) => round2(scene.start + (scene.end - scene.start) / 2);

/** 장면 안에서 그림을 딸 시각들: 짧으면 가운데 1장, 길면 가운데와 그 앞뒤로 5초 간격(장면 밖으로 안 나감). */
export function sceneBrowseTimes(scene, every = BROWSE_EVERY_SECONDS) {
  const mid = sceneFrameTime(scene);
  const times = [mid];
  for (let t = mid - every; t > scene.start + 0.2; t -= every) times.unshift(round2(t));
  for (let t = mid + every; t < scene.end - 0.2; t += every) times.push(round2(t));
  return times;
}

/** 움직임 구간 확인: 숫자·순서·길이 상한. 문제가 있으면 이유 글. */
export function checkMotionRange(from, to, duration) {
  const a = Number(from);
  const b = Number(to);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return '--from과 --to를 초로 적어 주세요(예: --from=12.3 --to=15).';
  if (a < 0 || b <= a) return '--to가 --from보다 뒤여야 합니다.';
  if (Number.isFinite(duration) && b > duration + 0.5) return `영상 길이(${duration}초)보다 뒤입니다.`;
  if (b - a > MOTION_MAX_SECONDS) return `움직임 구간은 ${MOTION_MAX_SECONDS}초까지만 촘촘히 땁니다. 구간을 나눠 골라 주세요.`;
  return '';
}

/** 고른 장면 추가. 대표님 이유(why)는 필수. 반환 {item, index} 또는 {error}. */
export function addPick(item, {scene, from, to, why, fps, frames = []}) {
  const reason = String(why || '').trim();
  if (!reason) return {error: '--why로 고른 이유를 적어 주세요(예: "모션이 좋아서", "자막 모양이 좋아서").'};
  let pick;
  if (from !== undefined || to !== undefined) {
    const bad = checkMotionRange(from, to, item.duration);
    if (bad) return {error: bad};
    pick = {kind: 'motion', from: round2(from), to: round2(to), fps: Number(fps) || MOTION_FPS_DEFAULT};
  } else {
    const n = Number(scene);
    const found = (item.scenes || []).find((s) => s.n === n);
    if (!found) return {error: `장면 ${scene}번이 없습니다(1~${(item.scenes || []).length}).`};
    pick = {kind: 'scene', scene: n, from: found.start, to: found.end, image: found.image || ''};
  }
  const full = {...pick, why: reason, frames, take: '', leave: '', prompt: '', pickedAt: nowIso()};
  const picks = [...(item.picks || []), full];
  return {item: {...item, picks}, index: picks.length};
}

/**
 * ② 꼬리표 한 번(2026-12-06): 5대 카테고리(화면 구성·모션그래픽·자막 모양·글자 모양·색) +
 * "우리 것으로 옮길 원리(take)"와 "옮기면 안 되는 것(leave)"을 항목에 단다.
 */
export function setItemTags(item, {categories = [], take = '', leave = '', sceneTags = []} = {}) {
  const cats = (Array.isArray(categories) ? categories : String(categories || '').split(','))
    .map((c) => String(c || '').trim())
    .filter(Boolean);
  if (!cats.length) return {error: `--cats로 5대 카테고리(${DRAWER_CATEGORIES.join('·')}) 중 1개 이상 골라 주세요.`};
  const unknown = cats.filter((c) => !DRAWER_CATEGORIES.includes(c));
  if (unknown.length) return {error: `지원하지 않는 카테고리(${unknown.join(', ')}): ${DRAWER_CATEGORIES.join('·')} 중 하나여야 합니다.`};
  const t = String(take || '').trim();
  const l = String(leave || '').trim();
  if (!t || !l) return {error: '--take(우리 것으로 옮길 원리)와 --leave(옮기면 안 되는 것)를 모두 적어 주세요.'};
  const tags = {
    categories: [...new Set(cats)],
    take: t,
    leave: l,
    sceneTags: Array.isArray(sceneTags) ? sceneTags.filter(Boolean) : [],
    taggedAt: nowIso(),
  };
  return {item: {...item, categories: tags.categories, tags}};
}

/** 카테고리 또는 꼬리표 완료 여부로 서랍 항목을 거른다. */
export function filterDrawerItems(drawer, {category = '', taggedOnly = false} = {}) {
  const items = Array.isArray(drawer?.items) ? drawer.items : [];
  return items.filter((it) => {
    if (taggedOnly && !it.tags?.take) return false;
    if (category && !(it.categories || []).includes(category)) return false;
    return true;
  });
}

const DRAWER_ID_RE = /\bdd-\d{8}-\d+\b/g;

/**
 * ③ 시트(화면·첫 장면·흐름 줄 또는 sheet.designDrawerRefs)에서 참조한 디자인 서랍 ID(dd-YYYYMMDD-N)를 뽑는다.
 */
export function extractSheetDrawerRefs(sheet) {
  const ids = new Set();
  const collect = (val) => {
    if (!val) return;
    if (typeof val === 'string') {
      for (const m of val.matchAll(DRAWER_ID_RE)) ids.add(m[0]);
    } else if (Array.isArray(val)) {
      for (const x of val) collect(x);
    } else if (typeof val === 'object') {
      collect(val.id);
      collect(val.ref);
    }
  };
  collect(sheet?.designDrawerRefs);
  for (const r of sheet?.rows || []) {
    if (!['visual', 'opening', 'flow'].includes(r?.key)) continue;
    collect(r.drawerRef);
    collect(r.drawerRefs);
  }
  return [...ids];
}

const HIT_TWO_AXIS = new Set(['true_winner', 'superstar_harvest']);
const MISS_TWO_AXIS = new Set(['drop', 'click_trap', 'miss', 'low']);

function classifyLedgerRowOutcome(row) {
  const pv = String(row?.verdicts?.planning?.verdict || '').trim();
  const tc = String(row?.verdicts?.twoAxis?.category || '').trim();
  if (pv === 'worked' || HIT_TWO_AXIS.has(tc)) return 'hit';
  if (pv === 'failed' || (MISS_TWO_AXIS.has(tc) && pv !== 'hold' && pv !== 'pending')) return 'miss';
  return 'unjudged';
}

/**
 * 5-1 누적 판정: 1편 성적으로는 보류(hold)로 떨어뜨리지 않고 보호하며, 2~3편 이상 누적 추세로 'good'/'hold'를 판정한다.
 */
export function evaluateCumulativeCardVerdict(stats, {minEpisodes = KNOWLEDGE_VERDICT_MIN_EPISODES} = {}) {
  const hitCount = Number(stats?.hitCount) || 0;
  const missCount = Number(stats?.missCount) || 0;
  const judgedCount = hitCount + missCount;
  if (judgedCount < minEpisodes) {
    return {
      verdict: 'new',
      protectedSingle: judgedCount === 1,
      reason: judgedCount === 1 ? '1편 성적만 있어 보류 보호(최소 2편 누적 후 판정)' : '판정 표본 부족',
    };
  }
  if (missCount > hitCount) {
    return {verdict: 'hold', protectedSingle: false, reason: `누적 ${judgedCount}편 중 저조 ${missCount}편 > 통함 ${hitCount}편`};
  }
  if (hitCount >= 1) {
    return {verdict: 'good', protectedSingle: false, reason: `누적 ${judgedCount}편 중 통함 ${hitCount}편`};
  }
  return {verdict: 'new', protectedSingle: false, reason: '판정 표본 부족'};
}

/**
 * ③ 성적 장부 행(ingredients.designDrawerRefs)에서 서랍 항목별 시청 단계 결과(평균 시청 비율·계속 시청함·누적 통함/저조)를 모은다.
 * 실제 숫자가 있는 편만 평균내고, 없으면 null(가짜 숫자 금지).
 */
export function buildDrawerOutcomeStats(ledgerRows = []) {
  const stats = {};
  const round1 = (n) => Math.round(n * 10) / 10;
  for (const row of Array.isArray(ledgerRows) ? ledgerRows : []) {
    const refs = Array.isArray(row?.ingredients?.designDrawerRefs) ? row.ingredients.designDrawerRefs : [];
    if (!refs.length) continue;
    const avgViewPct = row?.results?.avgViewPct != null && row?.results?.avgViewPct !== '' && Number.isFinite(Number(row.results.avgViewPct)) ? Number(row.results.avgViewPct) : null;
    const stayedPct = row?.results?.stayedPct != null && row?.results?.stayedPct !== '' && Number.isFinite(Number(row.results.stayedPct)) ? Number(row.results.stayedPct) : null;
    const ep = row.episode || row.videoId || '';
    const outcome = classifyLedgerRowOutcome(row);
    const reasonText = typeof row?.reason === 'string' && row.reason.trim() && row.reason.trim() !== '기록 없음' ? row.reason.trim() : '';
    for (const id of [...new Set(refs)]) {
      if (!stats[id]) {
        stats[id] = {
          usedCount: 0, episodes: [], avgViewPctList: [], stayedPctList: [], avgViewPct: null, stayedPct: null,
          hitCount: 0, missCount: 0, judgedCount: 0, hitEpisodes: [], missEpisodes: [], notes: [],
        };
      }
      stats[id].usedCount += 1;
      if (ep && !stats[id].episodes.includes(ep)) stats[id].episodes.push(ep);
      if (avgViewPct !== null) stats[id].avgViewPctList.push(avgViewPct);
      if (stayedPct !== null) stats[id].stayedPctList.push(stayedPct);
      if (outcome === 'hit') {
        stats[id].hitCount += 1;
        stats[id].judgedCount += 1;
        if (ep && !stats[id].hitEpisodes.includes(ep)) stats[id].hitEpisodes.push(ep);
      } else if (outcome === 'miss') {
        stats[id].missCount += 1;
        stats[id].judgedCount += 1;
        if (ep && !stats[id].missEpisodes.includes(ep)) stats[id].missEpisodes.push(ep);
      }
      if (reasonText) stats[id].notes.push({episode: ep, note: reasonText});
    }
  }
  for (const s of Object.values(stats)) {
    if (s.avgViewPctList.length) s.avgViewPct = round1(s.avgViewPctList.reduce((a, b) => a + b, 0) / s.avgViewPctList.length);
    if (s.stayedPctList.length) s.stayedPct = round1(s.stayedPctList.reduce((a, b) => a + b, 0) / s.stayedPctList.length);
    s.cumulativeVerdict = evaluateCumulativeCardVerdict(s).verdict;
  }
  return stats;
}

/** 카드 원문을 보존한 채 하단에 [실전 학습 메모 1줄]을 중복 없이 덧붙인다(5-1). */
export function mergeLearningNote(item, note, {episode = '', now = new Date()} = {}) {
  const cleanNote = String(note || '').trim();
  if (!cleanNote) return item;
  const cleanEp = String(episode || '').trim();
  const prev = Array.isArray(item?.learningNotes) ? item.learningNotes : [];
  if (prev.some((n) => n.note === cleanNote && (!cleanEp || n.episode === cleanEp))) return item;
  return {
    ...item,
    learningNotes: [...prev, {at: now.toISOString(), ...(cleanEp ? {episode: cleanEp} : {}), note: cleanNote}],
  };
}

/** 서랍 JSON에서 특정 카드에 [실전 학습 메모 1줄]을 추가 저장한다(5-1). */
export function appendLearningNote(projectDir, itemId, note, {episode = '', now = new Date()} = {}) {
  const cleanNote = String(note || '').trim();
  if (!cleanNote) throw new Error('실전 학습 메모 내용을 적어 주세요.');
  const drawer = loadDrawer(projectDir);
  const idx = drawer.items.findIndex((it) => it.id === itemId);
  if (idx < 0) throw new Error(`서랍에 ${itemId}가 없습니다.`);
  const nextItem = mergeLearningNote(drawer.items[idx], cleanNote, {episode, now});
  drawer.items[idx] = nextItem;
  saveDrawer(projectDir, drawer);
  return nextItem;
}

/** 5-2 통한 조합 시너지 기록: 반응이 터진 영상에서 함께 쓰인 2~3장 카드 조합별 성과를 집계한다(가짜 숫자 금지). */
export function buildCardComboSynergies(ledgerRows = []) {
  const combos = {};
  const round1 = (n) => Math.round(n * 10) / 10;
  for (const row of Array.isArray(ledgerRows) ? ledgerRows : []) {
    if (classifyLedgerRowOutcome(row) !== 'hit') continue;
    const refs = [...new Set((Array.isArray(row?.ingredients?.designDrawerRefs) ? row.ingredients.designDrawerRefs : []).filter(Boolean))].sort();
    if (refs.length < KNOWLEDGE_COMBO_MIN_SIZE) continue;
    const comboKey = refs.join(' + ');
    const ep = row.episode || row.videoId || '';
    const avgViewPct = row?.results?.avgViewPct != null && row?.results?.avgViewPct !== '' && Number.isFinite(Number(row.results.avgViewPct)) ? Number(row.results.avgViewPct) : null;
    const stayedPct = row?.results?.stayedPct != null && row?.results?.stayedPct !== '' && Number.isFinite(Number(row.results.stayedPct)) ? Number(row.results.stayedPct) : null;
    if (!combos[comboKey]) {
      combos[comboKey] = {comboKey, cardIds: refs, hitCount: 0, episodes: [], avgViewPctList: [], stayedPctList: [], avgViewPct: null, stayedPct: null};
    }
    combos[comboKey].hitCount += 1;
    if (ep && !combos[comboKey].episodes.includes(ep)) combos[comboKey].episodes.push(ep);
    if (avgViewPct !== null) combos[comboKey].avgViewPctList.push(avgViewPct);
    if (stayedPct !== null) combos[comboKey].stayedPctList.push(stayedPct);
  }
  return Object.values(combos)
    .map((c) => ({
      comboKey: c.comboKey,
      cardIds: c.cardIds,
      hitCount: c.hitCount,
      episodes: c.episodes,
      avgViewPct: c.avgViewPctList.length ? round1(c.avgViewPctList.reduce((a, b) => a + b, 0) / c.avgViewPctList.length) : null,
      stayedPct: c.stayedPctList.length ? round1(c.stayedPctList.reduce((a, b) => a + b, 0) / c.stayedPctList.length) : null,
    }))
    .sort((a, b) => b.hitCount - a.hitCount || a.comboKey.localeCompare(b.comboKey));
}

/**
 * ③·5-1·5-2 성적 장부 결과를 data/youtube/design-drawer.json 각 항목의 outcomes·누적 판정·실전 학습 메모·조합 시너지에 반영한다.
 * 바뀐 것이 있을 때만 파일을 쓴다.
 */
export function syncDrawerOutcomes(projectDir, ledgerRows = [], {now = new Date()} = {}) {
  const p = join(projectDir, DRAWER_INDEX_REL);
  if (!existsSync(p)) return {updated: 0, skipped: true, comboCount: 0};
  const drawer = loadDrawer(projectDir);
  if (!drawer.items.length) return {updated: 0, skipped: false, comboCount: 0};
  const stats = buildDrawerOutcomeStats(ledgerRows);
  const comboSynergies = buildCardComboSynergies(ledgerRows);
  let updated = 0;
  const nextItems = drawer.items.map((it) => {
    const st = stats[it.id];
    const nextOut = st
      ? {
        usedCount: st.usedCount,
        episodes: st.episodes,
        avgViewPct: st.avgViewPct,
        stayedPct: st.stayedPct,
        hitCount: st.hitCount,
        missCount: st.missCount,
        judgedCount: st.judgedCount,
      }
      : null;
    const evalV = st ? evaluateCumulativeCardVerdict(st) : null;
    let nextVerdict = it.verdict;
    let nextStatus = it.status;
    if (evalV && !evalV.protectedSingle && st.judgedCount >= KNOWLEDGE_VERDICT_MIN_EPISODES) {
      nextVerdict = evalV.verdict;
      if (evalV.verdict === 'hold') nextStatus = 'hold';
      else if (evalV.verdict === 'good' && it.status === 'hold' && it.analysis?.principles?.length) nextStatus = 'ready';
    }
    let nextItem = {...it};
    if (st && st.notes.length) {
      for (const n of st.notes) nextItem = mergeLearningNote(nextItem, n.note, {episode: n.episode, now});
    }
    // 숨김 카드 성적 연동: 성적 좋음 → 자동 숨김 해제 + 배지(재숨김 시 새 표본 전까지 반복 복구 방지)
    if (it.hidden === true && evalV?.verdict === 'good' && st.judgedCount >= KNOWLEDGE_VERDICT_MIN_EPISODES) {
      const hiddenCountAt = Number(it.hiddenAtJudgedCount) || 0;
      if (st.judgedCount > hiddenCountAt) {
        nextItem.hidden = false;
        nextItem.wasHidden = true;
        delete nextItem.hiddenAt;
        nextItem.autoRestoredAt = now.toISOString();
        nextItem.autoRestoredReason = evalV.reason;
      }
    }
    const prevCheck = JSON.stringify({
      outcomes: it.outcomes || null,
      verdict: it.verdict,
      status: it.status,
      hidden: Boolean(it.hidden),
      autoRestoredAt: it.autoRestoredAt || null,
      learningNotes: it.learningNotes || null,
    });
    if (!nextOut) delete nextItem.outcomes;
    else nextItem.outcomes = nextOut;
    if (nextVerdict !== undefined) nextItem.verdict = nextVerdict;
    if (nextStatus !== undefined) nextItem.status = nextStatus;
    const nextCheck = JSON.stringify({
      outcomes: nextItem.outcomes || null,
      verdict: nextItem.verdict,
      status: nextItem.status,
      hidden: Boolean(nextItem.hidden),
      autoRestoredAt: nextItem.autoRestoredAt || null,
      learningNotes: nextItem.learningNotes || null,
    });
    if (prevCheck === nextCheck) return it;
    updated += 1;
    return nextItem;
  });
  const combosChanged = JSON.stringify(drawer.comboSynergies || []) !== JSON.stringify(comboSynergies);
  if (updated > 0 || combosChanged) {
    const nextDrawer = {...drawer, items: nextItems};
    if (comboSynergies.length) nextDrawer.comboSynergies = comboSynergies;
    else delete nextDrawer.comboSynergies;
    saveDrawer(projectDir, nextDrawer);
  }
  return {updated, skipped: false, comboCount: comboSynergies.length};
}

/**
 * 1-1 사용 여부 판별: 비교 시트·성적 장부·가전/영어 블로그 발행 기록 3곳을 대조해
 * 한 번이라도 쓰인 서랍 카드 ID와 사용처 목록을 모은다.
 */
export function collectUsedDrawerIds(projectDir, {sheets = null, ledgerRows = null, techPosts = null, englishPosts = null} = {}) {
  const usedById = new Map();
  const mark = (id, label) => {
    const clean = String(id || '').split('#')[0].trim();
    if (!clean) return;
    if (!usedById.has(clean)) usedById.set(clean, []);
    const arr = usedById.get(clean);
    if (!arr.includes(label)) arr.push(label);
  };
  const readJsonSafe = (rel) => {
    const p = join(projectDir, ...rel.split('/'));
    if (!existsSync(p)) return null;
    try { return JSON.parse(readFileSync(p, 'utf8').replace(/^\uFEFF/, '')); } catch { return null; }
  };

  let sheetList = sheets;
  if (!Array.isArray(sheetList)) {
    sheetList = [];
    const sheetsDirAbs = join(projectDir, 'data', 'youtube', 'transform-sheets');
    if (existsSync(sheetsDirAbs)) {
      for (const f of readdirSync(sheetsDirAbs).filter((n) => n.endsWith('.json'))) {
        const s = readJsonSafe(`data/youtube/transform-sheets/${f}`);
        if (s) sheetList.push(s);
      }
    }
  }
  for (const s of sheetList) {
    const sLabel = `시트:${s?.episodeId || s?.sourceVideoId || 'unknown'}`;
    for (const id of extractSheetDrawerRefs(s)) mark(id, sLabel);
  }

  let ledger = ledgerRows;
  if (!Array.isArray(ledger)) {
    const doc = readJsonSafe('data/youtube/episode-ledger.json');
    ledger = Array.isArray(doc?.rows) ? doc.rows : [];
  }
  for (const row of ledger) {
    const refs = Array.isArray(row?.ingredients?.designDrawerRefs) ? row.ingredients.designDrawerRefs : [];
    const rLabel = `장부:${row?.episode || row?.videoId || 'unknown'}`;
    for (const id of refs) mark(id, rLabel);
  }

  const blogSources = [
    ['가전블로그', techPosts ?? readJsonSafe('data/blog/tech-posts.json')],
    ['영어블로그', englishPosts ?? readJsonSafe('data/blog/english-posts.json')],
  ];
  for (const [bName, posts] of blogSources) {
    for (const p of Array.isArray(posts) ? posts : []) {
      const refs = [...(Array.isArray(p?.knowledgeCardIds) ? p.knowledgeCardIds : []), ...(Array.isArray(p?.drawerRefs) ? p.drawerRefs : [])];
      const bLabel = `${bName}:${p?.topicId || p?.title || 'post'}`;
      for (const r of refs) {
        for (const m of String(typeof r === 'object' ? (r?.id || r?.ref || '') : r).matchAll(DRAWER_ID_RE)) {
          mark(m[0], bLabel);
        }
      }
    }
  }
  return {usedById};
}

/**
 * 1-1·2-3 삭제 잠금 판정:
 * - 기획·시트·블로그에 쓰였으면 자동 삭제 잠금(deleteLocked: true)
 * - 단, 누적 성적 저조(status/verdict === 'hold')로 판정되면 잠금 해제(canDelete: true)
 */
export function computeDrawerDeleteLock(item, usedRefs = []) {
  const hasBlogUse = Boolean(item?.blogOutcomes && Object.values(item.blogOutcomes).some((b) => ((b?.maturePosts || 0) + (b?.pendingPosts || 0)) > 0));
  const used = (Array.isArray(usedRefs) && usedRefs.length > 0) || Number(item?.outcomes?.usedCount || 0) > 0 || hasBlogUse;
  const isLowPerf = item?.verdict === 'hold' || item?.status === 'hold';
  const deleteLocked = used && !isLowPerf;
  let reason = '';
  if (deleteLocked) reason = `기획·콘텐츠에 사용됨(${(usedRefs || []).slice(0, 2).join(', ') || '기록 있음'}) — 삭제 잠금`;
  else if (used && isLowPerf) reason = '성적 저조로 삭제 잠금 해제됨';
  return {used, deleteLocked, canDelete: !deleteLocked, reason};
}

/**
 * 1-2·2-3 서랍 카드 완전 삭제:
 * 잠금 카드는 차단하고, 공용 참고 폴더 안의 해당 카드 그림 폴더만 정리하며 대표님 로컬 원본 파일은 보존한다.
 */
export function deleteDrawerItem(projectDir, itemId, {usageOpts = {}, now = new Date(), remoteRoot = undefined} = {}) {
  const drawer = loadDrawer(projectDir);
  const idx = drawer.items.findIndex((it) => it.id === itemId);
  if (idx < 0) throw new Error(`서랍에 ${itemId}가 없습니다.`);
  const target = drawer.items[idx];
  const {usedById} = collectUsedDrawerIds(projectDir, usageOpts);
  const usedRefs = usedById.get(itemId) || [];
  const lock = computeDrawerDeleteLock(target, usedRefs);
  if (lock.deleteLocked) {
    throw new Error(`삭제 잠금: ${lock.reason}. 숨김 버튼을 이용해 주세요.`);
  }

  // 공용 안전 삭제 통로로 이 PC + 구글 드라이브 폐기 명부(deleted-paths.json) + 드라이브 사본까지 한 번에 정리(로컬 원본 보존)
  let deletedMediaDir = false;
  let drivePurged = false;
  let pendingPurge = false;
  const mediaRel = String(target.mediaDir || '').trim();
  if (mediaRel && isSafeDrawerMediaRel(mediaRel)) {
    const mediaRoot = resolve(projectDir, DRAWER_MEDIA_REL);
    const mediaAbs = resolve(projectDir, mediaRel);
    if (mediaAbs.startsWith(`${mediaRoot}\\`) || mediaAbs.startsWith(`${mediaRoot}/`)) {
      const purgeRes = safeDeleteSyncedPathSync({
        projectDir,
        targetRel: mediaRel,
        reason: `지식서랍 카드 삭제 (${itemId})`,
        remoteRoot,
        now,
      });
      deletedMediaDir = Boolean(purgeRes.removedLocal || purgeRes.removedRemote);
      drivePurged = Boolean(purgeRes.recordedInDrive);
      pendingPurge = Boolean(purgeRes.queuedPending);
    }
  }

  const nextItems = drawer.items
    .filter((it) => it.id !== itemId)
    .map((it) => {
      if (it.mergedInto !== itemId) return it;
      const copy = {...it};
      delete copy.mergedInto;
      if (copy.status === 'merged') copy.status = copy.analysis?.principles?.length ? 'ready' : 'queued';
      return copy;
    });

  const prevDeletedIds = Array.isArray(drawer.deletedIds) ? drawer.deletedIds : [];
  const nextDrawer = {
    ...drawer,
    items: nextItems,
    deletedIds: [...new Set([...prevDeletedIds, target.id])],
  };
  if (lock.used) {
    const prevLog = Array.isArray(drawer.deletedLog) ? drawer.deletedLog : [];
    nextDrawer.deletedLog = [...prevLog, {
      id: target.id,
      title: target.title || target.source || target.id,
      deletedAt: now.toISOString(),
      reason: target.wasHidden ? '성적 저조 · 숨겼던 자료 삭제' : '성적 저조 삭제',
    }];
  }
  saveDrawer(projectDir, nextDrawer);
  return {deletedId: itemId, deletedMediaDir, drivePurged, pendingPurge, wasUsed: lock.used};
}

/**
 * 2-1 대표님 숨김 분리(자동 보류 hold와 별도 관리):
 * 숨기면 hiddenAtJudgedCount를 기록해, 추후 새 성적이 추가되어 '좋음'이 될 때만 자동 복구한다.
 */
export function setDrawerItemHidden(projectDir, itemId, hidden, {reason = '', now = new Date()} = {}) {
  const drawer = loadDrawer(projectDir);
  const idx = drawer.items.findIndex((it) => it.id === itemId);
  if (idx < 0) throw new Error(`서랍에 ${itemId}가 없습니다.`);
  const target = drawer.items[idx];
  const next = {...target};
  if (hidden) {
    next.hidden = true;
    next.wasHidden = true;
    next.hiddenAt = now.toISOString();
    next.hiddenAtJudgedCount = Number(target.outcomes?.judgedCount || 0);
    if (String(reason || '').trim()) next.hiddenReason = String(reason).trim();
    delete next.autoRestoredAt;
    delete next.autoRestoredReason;
  } else {
    next.hidden = false;
    delete next.hiddenAt;
  }
  drawer.items[idx] = next;
  saveDrawer(projectDir, drawer);
  return next;
}

/**
 * 5-2 블로그(B4·E3) 30일 서치 콘솔 분리 검증:
 * 발행 후 30일 미만 글은 pendingPosts로 대기 보호하고, 30일 이상 글만 실제 노출·클릭·색인 실적을 집계한다.
 */
export function buildBlogDrawerOutcomes(posts = [], searchConsole = null, {minDays = KNOWLEDGE_BLOG_MIN_DAYS, now = new Date(), blogKind = 'B4'} = {}) {
  const byId = {};
  const pages = Array.isArray(searchConsole?.pages) ? searchConsole.pages : [];
  const pageByUrl = new Map(pages.filter((p) => p?.url).map((p) => [p.url, p]));
  const round1 = (n) => Math.round(n * 10) / 10;

  for (const post of Array.isArray(posts) ? posts : []) {
    const rawRefs = [...(Array.isArray(post?.knowledgeCardIds) ? post.knowledgeCardIds : []), ...(Array.isArray(post?.drawerRefs) ? post.drawerRefs : [])];
    const ids = [...new Set(rawRefs.flatMap((r) => String(typeof r === 'object' ? (r?.id || r?.ref || '') : r).match(DRAWER_ID_RE) || []))];
    if (!ids.length) continue;
    const pubMs = Date.parse(post?.date || post?.publishedAt || post?.scheduledAt || '');
    const ageDays = Number.isFinite(pubMs) ? Math.floor((now.getTime() - pubMs) / 86_400_000) : 0;
    const page = post?.url ? pageByUrl.get(post.url) : null;
    for (const id of ids) {
      if (!byId[id]) {
        byId[id] = {
          blogKind,
          maturePosts: 0,
          pendingPosts: 0,
          clicks: null,
          impressions: null,
          indexedCount: 0,
          positions: [],
          avgPosition: null,
          updatedAt: now.toISOString(),
        };
      }
      if (ageDays < minDays) {
        byId[id].pendingPosts += 1;
        continue;
      }
      byId[id].maturePosts += 1;
      if (page) {
        if (Number.isFinite(Number(page.clicks))) byId[id].clicks = (byId[id].clicks ?? 0) + Number(page.clicks);
        if (Number.isFinite(Number(page.impressions))) byId[id].impressions = (byId[id].impressions ?? 0) + Number(page.impressions);
        if (page.index?.verdict === 'PASS') byId[id].indexedCount += 1;
        if (Number.isFinite(Number(page.position))) byId[id].positions.push(Number(page.position));
      }
    }
  }
  for (const b of Object.values(byId)) {
    if (b.positions.length) b.avgPosition = round1(b.positions.reduce((a, x) => a + x, 0) / b.positions.length);
    delete b.positions;
  }
  return byId;
}

/** 5-2 블로그 30일 서치 콘솔 분리 검증 결과를 서랍 각 카드의 blogOutcomes[blogKind]에 반영한다. */
export function syncBlogDrawerOutcomes(projectDir, {posts = [], searchConsole = null, blogKind = 'B4', now = new Date()} = {}) {
  const p = join(projectDir, DRAWER_INDEX_REL);
  if (!existsSync(p)) return {updated: 0, skipped: true};
  const drawer = loadDrawer(projectDir);
  if (!drawer.items.length) return {updated: 0, skipped: false};
  const stats = buildBlogDrawerOutcomes(posts, searchConsole, {now, blogKind});
  let updated = 0;
  const nextItems = drawer.items.map((it) => {
    const st = stats[it.id];
    if (!st) return it;
    const prev = JSON.stringify(it.blogOutcomes?.[blogKind] || null);
    const next = JSON.stringify(st);
    if (prev === next) return it;
    updated += 1;
    return {...it, blogOutcomes: {...(it.blogOutcomes || {}), [blogKind]: st}};
  });
  if (updated > 0) saveDrawer(projectDir, {...drawer, items: nextItems});
  return {updated, skipped: false};
}

/** AI가 프롬프트를 쓴다. 두 칸(가져올 기법·두고 올 것)과 프롬프트가 모두 있어야 한다. */
export function setPickPrompt(item, index, {take, leave, prompt}) {
  const i = Number(index) - 1;
  const picks = [...(item.picks || [])];
  if (!picks[i]) return {error: `고른 장면 ${index}번이 없습니다(1~${picks.length}).`};
  const t = String(take || '').trim();
  const l = String(leave || '').trim();
  const p = String(prompt || '').trim();
  if (!t || !l || !p) return {error: '--take(가져올 기법), --leave(두고 올 것), --prompt(프레임 단위 구현 프롬프트) 세 칸을 모두 적어 주세요. 두고 올 것이 없다는 것은 베끼기일 수 있습니다.'};
  picks[i] = {...picks[i], take: t, leave: l, prompt: p, promptAt: nowIso()};
  return {item: {...item, picks}};
}

/** 프롬프트를 아직 안 쓴 고른 장면(AI 차례). */
export const picksWaitingPrompt = (drawer) => drawer.items.flatMap((it) => (it.picks || [])
  .map((p, i) => ({id: it.id, index: i + 1, pick: p}))
  .filter((x) => !x.pick.prompt));

/** 목록 글. */
export function renderList(drawer) {
  if (!drawer.items.length) return '서랍이 비어 있습니다. npm run drawer -- add <주소|파일>';
  const lines = drawer.items.map((it) => {
    const picks = it.picks || [];
    const done = picks.filter((p) => p.prompt).length;
    return `- ${it.id} · ${it.title || it.source} · 장면 ${(it.scenes || []).length}개 · 고른 것 ${picks.length}개(프롬프트 ${done}개)`;
  });
  const waiting = picksWaitingPrompt(drawer);
  if (waiting.length) lines.push('', `AI가 프롬프트를 쓸 차례 ${waiting.length}개: ${waiting.map((w) => `${w.id} #${w.index}(${w.pick.why})`).join(', ')}`);
  return lines.join('\n');
}

/** 기획용 글: 영상을 다시 보지 않고 이것과 대표 그림 1장만 본다. */
export function renderShow(item) {
  const out = [
    `# ${item.id} · ${item.title || item.source}`,
    `출처: ${item.source} · 길이 ${item.duration ?? '?'}초 · 장면 ${(item.scenes || []).length}개 · 넣은 PC ${item.pc || '?'}`,
    '저작권 안전선 ⑥: 원리 참고 전용(복제·재업로드 금지)',
  ];
  if (item.analysis?.principles?.length) {
    out.push('원리 3줄:');
    item.analysis.principles.forEach((p, idx) => out.push(`  ${idx + 1}. ${p}`));
    if (item.analysis.translation3060) out.push(`3060 번역: ${item.analysis.translation3060}`);
    if (item.analysis.discardPoints?.length) out.push(`버릴 점: ${item.analysis.discardPoints.join(' / ')}`);
    if (item.analysis.capturePoints?.length) {
      out.push('지정 시점 캡처:');
      item.analysis.capturePoints.forEach((pt, idx) => {
        const frameText = (pt.frames || []).map((f) => `${f.t}s:${f.path}`).join(', ') || '(미추출)';
        out.push(`  - [${idx + 1}] ${pt.atSec}초(±${pt.windowSec ?? KNOWLEDGE_CAPTURE_WINDOW_SEC}s · ${pt.reason}): ${frameText}`);
      });
    }
  }
  if (item.reinforcements?.length) {
    out.push(`사례 보강: ${item.reinforcements.length}건`);
  }
  if (item.tags?.take) {
    out.push(`꼬리표: [${(item.tags.categories || []).join(', ')}] · 옮길 원리: ${item.tags.take} · 옮기면 안 되는 것: ${item.tags.leave}`);
  }
  if (item.outcomes?.usedCount) {
    out.push(`성과(7일): ${item.outcomes.usedCount}편(${item.outcomes.episodes.join(', ')}) · 평균 시청 비율 ${item.outcomes.avgViewPct ?? '기록 없음'}% · 계속 시청함 ${item.outcomes.stayedPct ?? '기록 없음'}% · 판정 ${item.verdict === 'good' ? '잘 맞음' : (item.verdict === 'hold' ? '보류' : '표본 누적 중')}`);
  }
  if (item.learningNotes?.length) {
    out.push('실전 학습 메모:');
    item.learningNotes.forEach((n) => out.push(`  - [${n.episode || n.at.slice(0, 10)}] ${n.note}`));
  }
  if (item.blogOutcomes && Object.keys(item.blogOutcomes).length) {
    for (const [bk, bo] of Object.entries(item.blogOutcomes)) {
      out.push(`블로그 30일 실측(${bk}): 30일+ ${bo.maturePosts}편(대기 ${bo.pendingPosts}편) · 노출 ${bo.impressions ?? '기록 없음'} · 클릭 ${bo.clicks ?? '기록 없음'}`);
    }
  }
  (item.picks || []).forEach((p, i) => {
    const where = p.kind === 'motion' ? `${p.from}~${p.to}초 움직임(초당 ${p.fps}장, ${p.frames?.length || 0}장)` : `장면 ${p.scene} (${p.from}~${p.to}초)`;
    out.push('', `## ${i + 1}. ${where} — 대표님: ${p.why}`);
    const pic = p.kind === 'scene' ? p.image : p.frames?.[0];
    if (pic) out.push(`대표 그림: ${pic}`);
    if (!p.prompt) { out.push('(프롬프트 아직: AI 차례)'); return; }
    out.push(`- 가져올 기법: ${p.take}`, `- 두고 올 것: ${p.leave}`, '', p.prompt);
  });
  return out.join('\n');
}

function parseTimeTokenToSec(token = '') {
  const s = String(token || '').trim();
  if (!s) return NaN;
  const minSec = s.match(/^(\d+)\s*분\s*(\d+(?:\.\d+)?)\s*초?$/);
  if (minSec) return Number(minSec[1]) * 60 + Number(minSec[2]);
  const hms = s.match(/^(\d{1,2}):(\d{2}):(\d{2}(?:\.\d+)?)$/);
  if (hms) return Number(hms[1]) * 3600 + Number(hms[2]) * 60 + Number(hms[3]);
  const colon = s.match(/^(\d+):(\d{1,2}(?:\.\d+)?)$/);
  if (colon) return Number(colon[1]) * 60 + Number(colon[2]);
  const secOnly = s.match(/^(\d+(?:\.\d+)?)\s*(?:초|s|sec)?$/i);
  if (secOnly) return Number(secOnly[1]);
  return NaN;
}

/** 메모/의도 문자열에서 지정 구간('12초에서 22초', '0:12~0:22', '00:01:21~00:01:24', '1분 5초~1분 15초' 등)을 뽑는다. */
export function parseCaptureRangeFromText(text = '') {
  const raw = String(text || '').trim();
  if (!raw) return null;
  const part = '(?:\\d+\\s*분\\s*\\d+(?:\\.\\d+)?\\s*초?|\\d{1,2}:\\d{2}:\\d{2}(?:\\.\\d+)?|\\d+:\\d{1,2}(?:\\.\\d+)?|\\d+(?:\\.\\d+)?\\s*초?)';
  const re = new RegExp(`(${part})\\s*(?:에서|부터|~|-|–|—)\\s*(${part})(?:\\s*까지)?`);
  const m = raw.match(re);
  if (!m) return null;
  const fromSec = round2(parseTimeTokenToSec(m[1]));
  const toSec = round2(parseTimeTokenToSec(m[2]));
  if (!Number.isFinite(fromSec) || !Number.isFinite(toSec) || fromSec < 0 || toSec <= fromSec) return null;
  return {fromSec, toSec};
}

/** 지정 구간(fromSec~toSec)에서 시작·끝을 반드시 포함하고 구간 밖을 절대 넘지 않는 초 목록을 만든다. */
export function buildRangeCaptureTimestamps(fromSec, toSec, duration = Infinity, {maxFrames = KNOWLEDGE_RANGE_MAX_FRAMES} = {}) {
  const maxT = Number.isFinite(duration) && duration > 0 ? round2(Math.max(0, duration - 0.05)) : Infinity;
  const start = round2(Math.max(0, Math.min(maxT, Number(fromSec))));
  const end = round2(Math.max(start, Math.min(maxT, Number(toSec))));
  if (!Number.isFinite(start) || !Number.isFinite(end)) return [];
  if (end <= start) return [start];
  const cap = Math.max(2, Number(maxFrames) || KNOWLEDGE_RANGE_MAX_FRAMES);
  const span = round2(end - start);
  const times = [];
  if (span <= cap - 1 && Number.isInteger(start) && Number.isInteger(end)) {
    for (let t = start; t <= end; t += 1) times.push(t);
  } else {
    for (let i = 0; i < cap; i += 1) {
      times.push(round2(start + (span * i) / (cap - 1)));
    }
  }
  return [...new Set(times.map((t) => round2(Math.min(end, Math.max(start, t)))))].sort((a, b) => a - b);
}

/** 지정 시점(atSec ± windowSec) 또는 지정 구간(fromSec~toSec)에서 중복 없이 뽑을 초 목록을 만든다. */
export function buildCaptureTimestamps(capturePoints = [], duration = Infinity, {range = null} = {}) {
  const maxT = Number.isFinite(duration) && duration > 0 ? round2(Math.max(0, duration - 0.05)) : Infinity;
  if (range && Number.isFinite(Number(range.fromSec)) && Number.isFinite(Number(range.toSec)) && Number(range.toSec) > Number(range.fromSec)) {
    const pt = Array.isArray(capturePoints) && capturePoints[0]
      ? capturePoints[0]
      : {mode: 'range', fromSec: round2(range.fromSec), toSec: round2(range.toSec), atSec: round2(range.fromSec), windowSec: 0, reason: `${round2(range.fromSec)}~${round2(range.toSec)}초 지정 구간`};
    return [{index: 1, point: pt, times: buildRangeCaptureTimestamps(range.fromSec, range.toSec, duration)}];
  }
  return (Array.isArray(capturePoints) ? capturePoints : []).map((pt, i) => {
    if (pt?.mode === 'range' || (Number.isFinite(Number(pt?.fromSec)) && Number.isFinite(Number(pt?.toSec)) && Number(pt.toSec) > Number(pt.fromSec))) {
      return {index: i + 1, point: pt, times: buildRangeCaptureTimestamps(pt.fromSec, pt.toSec, duration)};
    }
    const at = round2(Number(pt.atSec));
    const w = Number.isFinite(Number(pt.windowSec)) && Number(pt.windowSec) >= 0
      ? Number(pt.windowSec)
      : KNOWLEDGE_CAPTURE_WINDOW_SEC;
    const rawTimes = w > 0 ? [round2(at - w), at, round2(at + w)] : [at];
    const times = [...new Set(rawTimes.map((t) => round2(Math.min(maxT, Math.max(0, t)))))].sort((a, b) => a - b);
    return {index: i + 1, point: pt, times};
  });
}

/** 지정 시점 원본 해상도 정지화면 추출용 ffmpeg 인수(크기 축소 없음). */
export function grabOriginalFrameArgs(file, t, out) {
  return ['-y', '-ss', String(t), '-i', file, '-frames:v', '1', '-q:v', '2', out];
}

/**
 * 원본 한 장 뽑기. 실패하면 한 번 더 하고(12/12 전체 시험 중 가끔 0장, 단독·동시 8번은 재현 안 됨 — bug-20261212-8),
 * 그래도 실패면 ffmpeg 오류 끝 두 줄을 남겨 다음에 원인을 볼 수 있게 한다. 성공하면 true.
 */
export async function grabFrameWithRetry(runImpl, file, t, absOut, log = console.log) {
  let r = await runImpl('ffmpeg', grabOriginalFrameArgs(file, t, absOut));
  if (r.code !== 0) r = await runImpl('ffmpeg', grabOriginalFrameArgs(file, t, absOut));
  if (r.code === 0) return true;
  log(`원본 한 장 뽑기 실패(${t}초, 두 번, 종료 ${r.code}): ${String(r.stderr || r.stdout || '').trim().split(/\r?\n/).slice(-2).join(' / ').slice(0, 300)}`);
  return false;
}

/**
 * 지식서랍 묶음 3(3-1~3-2): 2-3단계에서 고른 지정 시점만 원본 해상도로 캡처하고,
 * URL 임시 영상은 finally에서 즉시 영구 삭제하며 공용 상대 경로만 남긴다.
 */
export async function extractCapturePointFrames(projectDir, itemId, {runImpl = run, now = new Date(), log = console.log} = {}) {
  const drawer = loadDrawer(projectDir);
  const item = drawer.items.find((it) => it.id === itemId);
  if (!item) throw new Error(`서랍에 ${itemId}가 없습니다.`);
  const detectedRange = item.analysis?.captureRange || parseCaptureRangeFromText(item.intent);
  let capturePoints = item.analysis?.capturePoints;
  if (!detectedRange && (!Array.isArray(capturePoints) || capturePoints.length === 0)) {
    throw new Error(`${itemId}: 지정된 캡처 시점(analysis.capturePoints)이 없습니다.`);
  }
  const fromUrl = item.sourceKind === 'url' || isUrl(item.source);
  let file = '';
  let tmpDlDir = '';
  try {
    if (fromUrl) {
      tmpDlDir = mkdtempSync(join(tmpdir(), 'design-drawer-cap-'));
      const args = ytDlpArgs(item.source, tmpDlDir);
      if (hasLoginArgs(args)) throw new Error('로그인·쿠키 옵션은 쓰지 않습니다.');
      log(`원본 시점 캡처용 임시 받기(로그인 없음): ${item.source}`);
      const r = await runImpl('yt-dlp', args, {env: {...process.env, PYTHONIOENCODING: 'utf-8'}});
      const found = existsSync(tmpDlDir) ? readdirSync(tmpDlDir).find((f) => f.startsWith('source.') && !f.endsWith('.part')) : '';
      if (r.code !== 0 || !found) throw new Error(`받기 실패: ${String(r.stderr || r.stdout || '').trim().slice(-400)}`);
      file = join(tmpDlDir, found);
    } else {
      const localPath = item.localSourcePath || item.video;
      const abs = localPath ? resolve(projectDir, localPath) : '';
      if (!abs || !existsSync(abs)) throw new Error(`${itemId}: 로컬 원본 영상 파일을 찾을 수 없습니다.`);
      file = abs;
    }
    let duration = Number(item.duration);
    if (!Number.isFinite(duration) || duration <= 0) {
      const pr = await runImpl('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
      duration = round2(String(pr.stdout || '').trim());
      if (Number.isFinite(duration) && duration > 0) item.duration = duration;
    }
    const mediaRel = toCommonRelativeMediaPath(item.mediaDir || `${DRAWER_MEDIA_REL}/${item.id}`, projectDir);
    const capDirAbs = join(projectDir, mediaRel, 'captures');
    mkdirSync(capDirAbs, {recursive: true});
    if (detectedRange) {
      if (!item.analysis || typeof item.analysis !== 'object') item.analysis = {};
      item.analysis.captureRange = {fromSec: detectedRange.fromSec, toSec: detectedRange.toSec};
      capturePoints = [{
        mode: 'range',
        fromSec: detectedRange.fromSec,
        toSec: detectedRange.toSec,
        atSec: detectedRange.fromSec,
        windowSec: 0,
        reason: `${detectedRange.fromSec}~${detectedRange.toSec}초 지정 구간`,
        frames: [],
      }];
      item.analysis.capturePoints = capturePoints;
    }
    const plan = buildCaptureTimestamps(capturePoints, Number.isFinite(duration) && duration > 0 ? duration : Infinity, {range: detectedRange});
    if (detectedRange) {
      const plannedNames = new Set(
        plan.flatMap(({index, times}) => times.map((t) => `p${String(index).padStart(2, '0')}-t${String(t).replace(/\./g, '_')}.jpg`)),
      );
      // 새로 바로 덮어쓸 같은 파일명은 폐기 명부에 올리지 않아 10분 뒤 pc-sync가 새 프레임을 오삭제하지 않게 막는다
      for (const oldFile of readdirSync(capDirAbs)) {
        if (/^p\d+-t[\d_]+\.jpg$/i.test(oldFile) && !plannedNames.has(oldFile)) {
          safeDeleteSyncedPathSync({
            projectDir,
            targetRel: `${mediaRel}/captures/${oldFile}`,
            reason: `지정 구간 재캡처 이전 프레임 정리 (${itemId})`,
            now,
          });
        }
      }
    }
    let totalFrames = 0;
    for (const {index, point, times} of plan) {
      point.frames = [];
      for (const t of times) {
        const tTag = String(t).replace(/\./g, '_');
        const rel = toCommonRelativeMediaPath(`${mediaRel}/captures/p${String(index).padStart(2, '0')}-t${tTag}.jpg`, projectDir);
        const absOut = join(projectDir, rel);
        if (await grabFrameWithRetry(runImpl, file, t, absOut, log)) {
          point.frames.push({t, path: rel});
          totalFrames += 1;
        }
      }
    }
    item.mediaDir = mediaRel;
    item.capturedAt = now.toISOString();
    item.updatedAt = now.toISOString();
    if (fromUrl) item.sourceDeleted = true;
    const safety = verifyDrawerSafety(projectDir, {items: [item]});
    if (!safety.ok) throw new Error(safety.problems.join(' / '));
    saveDrawer(projectDir, drawer);
    return {item, totalFrames};
  } finally {
    if (fromUrl && file) cleanupDownloadedVideo(file, {isDownloaded: true});
    if (tmpDlDir && existsSync(tmpDlDir)) rmSync(tmpDlDir, {recursive: true, force: true});
  }
}

/**
 * 수동/Gem 2모드(정지 1장 · 모션 연속 4~6장) 추출 계획표를 만든다.
 * 전체 프레임 수가 상한(기본 80장)을 넘으면 모션당 장수를 자동 축소해 드라이브 폭증을 막는다.
 */
export function buildManualCapturePlan(points = [], duration = Infinity, {maxTotalFrames = KNOWLEDGE_MANUAL_TOTAL_FRAMES_MAX} = {}) {
  const list = Array.isArray(points) ? points.slice(0, KNOWLEDGE_MANUAL_CAPTURE_MAX) : [];
  const maxT = Number.isFinite(duration) && duration > 0 ? round2(Math.max(0, duration - 0.05)) : Infinity;
  const clamp = (t) => round2(Math.min(maxT, Math.max(0, Number(t) || 0)));

  const buildForCap = (motionMax) => list.map((pt, i) => {
    if (pt.mode === 'motion') {
      if (pt.fromSec != null && pt.toSec != null && Number(pt.toSec) > Number(pt.fromSec)) {
        const start = clamp(pt.fromSec);
        const end = clamp(pt.toSec);
        const span = round2(end - start);
        const count = Math.max(2, Math.min(motionMax, span <= 1.2 ? 4 : motionMax));
        const times = [];
        for (let k = 0; k < count; k += 1) {
          times.push(round2(start + (span * k) / Math.max(1, count - 1)));
        }
        return {index: i + 1, point: pt, times: [...new Set(times)].sort((a, b) => a - b)};
      }
      const at = clamp(pt.atSec);
      const offsets = motionMax >= 5
        ? [-0.8, -0.4, 0, 0.4, 0.8]
        : (motionMax === 4 ? [-0.6, -0.2, 0.2, 0.6] : [-0.4, 0, 0.4]);
      const times = [...new Set(offsets.map((d) => clamp(at + d)))].sort((a, b) => a - b);
      return {index: i + 1, point: pt, times};
    }
    return {index: i + 1, point: pt, times: [clamp(pt.atSec)]};
  });

  const totalOf = (pl) => pl.reduce((acc, x) => acc + x.times.length, 0);
  let plan = buildForCap(6);
  if (totalOf(plan) > maxTotalFrames) plan = buildForCap(4);
  if (totalOf(plan) > maxTotalFrames) plan = buildForCap(3);
  if (totalOf(plan) > maxTotalFrames) {
    let budget = Math.max(1, Number(maxTotalFrames) || KNOWLEDGE_MANUAL_TOTAL_FRAMES_MAX);
    plan = plan.map((entry) => {
      if (budget <= 0) return {...entry, times: []};
      const sliced = entry.times.slice(0, budget);
      budget -= sliced.length;
      return {...entry, times: sliced};
    }).filter((entry) => entry.times.length > 0);
  }
  return plan;
}

/** yt-dlp / ffmpeg 미설치 PC(노트북 등)에서 친절한 설치 안내 문구로 바꾼다. 비공개 영상·네트워크 등 실제 실행 오류는 원문을 보존한다. */
export function friendlyCaptureToolError(errText = '') {
  const msg = String(errText || '').trim();
  if (/ENOENT|not recognized|내부 또는 외부 명령|찾을 수 없|command not found|spawn\s+(?:yt-dlp|ffmpeg)/i.test(msg)) {
    if (/ffmpeg/i.test(msg) && !/yt-dlp/i.test(msg)) {
      return '이 PC에 영상 프레임 도구(ffmpeg)가 설치되어 있지 않습니다. 터미널에서 winget install Gyan.FFmpeg 설치 후 [📸 시점 캡처]를 다시 눌러 주세요.';
    }
    return '이 PC에 영상 받기 도구(yt-dlp)가 설치되어 있지 않아 카드 저장만 마쳤습니다. 프레임을 따려면 터미널에서 winget install yt-dlp.yt-dlp (또는 pip install yt-dlp) 설치 후 [📸 시점 캡처]를 눌러 주세요.';
  }
  return msg || '시점 프레임 추출 중 오류가 발생했습니다.';
}

/**
 * 수동·Gem 타임스탬프 목록(최대 30곳 · 정지 1장 / 모션 연속 4~6장)을 오디오 제외 경량 임시 받기로 추출한다.
 * 기존 수동 그림은 공용 안전 삭제 통로로 구글 드라이브까지 정리하고, 임시 원본 영상은 finally에서 무조건 삭제한다.
 */
export async function extractManualTimestampFrames(projectDir, itemId, {
  rawTimestamps = '',
  mode = 'auto',
  includeAnalysisPending = true,
  runImpl = run,
  now = new Date(),
  log = console.log,
  remoteRoot = undefined,
} = {}) {
  const drawer = loadDrawer(projectDir);
  const idx = drawer.items.findIndex((it) => it.id === itemId);
  if (idx < 0) throw new Error(`서랍에 ${itemId}가 없습니다.`);
  const item = normalizeDrawerItem(drawer.items[idx]);

  const rawText = String(rawTimestamps || '').trim();
  let targetPoints = [];
  if (rawText) {
    targetPoints = parseManualTimestamps(rawText, {defaultMode: mode, maxPoints: KNOWLEDGE_MANUAL_CAPTURE_MAX});
    if (!targetPoints.length) {
      throw new Error('인식할 수 있는 타임스탬프가 없습니다(예: [정지] 00:00:00 | 설명 또는 [모션] 00:01:21~00:01:24 | 설명).');
    }
  } else if (Array.isArray(item.manualCaptures) && item.manualCaptures.length) {
    targetPoints = item.manualCaptures.map((pt) => ({...pt, frames: []}));
  } else if (includeAnalysisPending && Array.isArray(item.analysis?.capturePoints) && item.analysis.capturePoints.length) {
    const autoRes = await extractCapturePointFrames(projectDir, itemId, {runImpl, now, log});
    return {item: autoRes.item, totalFrames: autoRes.totalFrames, pointCount: (autoRes.item.analysis?.capturePoints || []).length, delegatedToAnalysis: true};
  } else {
    throw new Error(`${itemId}: 캡처할 시점이 없습니다. 타임스탬프 목록을 붙여넣어 주세요.`);
  }

  const fromUrl = item.sourceKind === 'url' || isUrl(item.source);
  let file = '';
  let tmpDlDir = '';
  try {
    if (fromUrl) {
      tmpDlDir = mkdtempSync(join(tmpdir(), 'design-drawer-manual-'));
      const args = ytDlpArgs(item.source, tmpDlDir, {videoOnly: true});
      if (hasLoginArgs(args)) throw new Error('로그인·쿠키 옵션은 쓰지 않습니다.');
      log(`수동·모션 2모드 캡처용 오디오 제외 임시 받기(로그인 없음): ${item.source}`);
      const r = await runImpl('yt-dlp', args, {env: {...process.env, PYTHONIOENCODING: 'utf-8'}});
      const found = existsSync(tmpDlDir) ? readdirSync(tmpDlDir).find((f) => f.startsWith('source.') && !f.endsWith('.part')) : '';
      if (r.code !== 0 || !found) {
        throw new Error(friendlyCaptureToolError(`yt-dlp 받기 실패: ${String(r.stderr || r.stdout || '').trim().slice(-400)}`));
      }
      file = join(tmpDlDir, found);
    } else {
      const localPath = item.localSourcePath || item.video;
      const abs = localPath ? resolve(projectDir, localPath) : '';
      if (!abs || !existsSync(abs)) throw new Error(`${itemId}: 로컬 원본 영상 파일을 찾을 수 없습니다.`);
      file = abs;
    }

    let duration = Number(item.duration);
    if (!Number.isFinite(duration) || duration <= 0) {
      const pr = await runImpl('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
      duration = round2(String(pr.stdout || '').trim());
      if (Number.isFinite(duration) && duration > 0) item.duration = duration;
    }

    const mediaRel = toCommonRelativeMediaPath(item.mediaDir || `${DRAWER_MEDIA_REL}/${item.id}`, projectDir);
    const manualDirAbs = join(projectDir, mediaRel, 'manual');
    mkdirSync(manualDirAbs, {recursive: true});

    const plan = buildManualCapturePlan(targetPoints, Number.isFinite(duration) && duration > 0 ? duration : Infinity);
    const plannedManualNames = new Set(
      plan.flatMap(({index, times}) => times.map((t) => `m${String(index).padStart(2, '0')}-t${String(t).replace(/\./g, '_')}.jpg`)),
    );
    // 재캡처 시 사라지는 이전 manual/ 프레임만 공용 안전 삭제 통로로 구글 드라이브까지 정리(바로 덮어쓸 같은 파일명은 폐기 명부 제외)
    for (const oldFile of readdirSync(manualDirAbs)) {
      if (/^m\d+-t[\d_]+\.jpg$/i.test(oldFile) && !plannedManualNames.has(oldFile)) {
        safeDeleteSyncedPathSync({
          projectDir,
          targetRel: `${mediaRel}/manual/${oldFile}`,
          reason: `수동·모션 시점 재캡처 이전 프레임 정리 (${itemId})`,
          now,
          remoteRoot,
        });
      }
    }
    let totalFrames = 0;
    for (const {index, point, times} of plan) {
      point.frames = [];
      for (const t of times) {
        const tTag = String(t).replace(/\./g, '_');
        const rel = toCommonRelativeMediaPath(`${mediaRel}/manual/m${String(index).padStart(2, '0')}-t${tTag}.jpg`, projectDir);
        const absOut = join(projectDir, rel);
        if (await grabFrameWithRetry(runImpl, file, t, absOut, log)) {
          point.frames.push({t, path: rel});
          totalFrames += 1;
        }
      }
    }

    item.mediaDir = mediaRel;
    item.manualCaptures = targetPoints;
    item.capturedAt = now.toISOString();
    item.updatedAt = now.toISOString();
    if (fromUrl) item.sourceDeleted = true;

    const safety = verifyDrawerSafety(projectDir, {items: [item]});
    if (!safety.ok) throw new Error(safety.problems.join(' / '));
    drawer.items[idx] = item;
    saveDrawer(projectDir, drawer);
    return {item, totalFrames, pointCount: targetPoints.length};
  } finally {
    if (fromUrl && file) cleanupDownloadedVideo(file, {isDownloaded: true});
    if (tmpDlDir && existsSync(tmpDlDir)) rmSync(tmpDlDir, {recursive: true, force: true});
  }
}

// ---- 도구 실행 ---------------------------------------------------------------------------

async function run(cmd, args, opts = {}) {
  try {
    const {stdout, stderr} = await execFileAsync(cmd, args, {timeout: TOOL_TIMEOUT_MS, windowsHide: true, maxBuffer: 64 * 1024 * 1024, ...opts}); // allow-literal: 도구 출력 상한 64MB
    return {code: 0, stdout, stderr};
  } catch (err) {
    return {code: typeof err?.code === 'number' ? err.code : 1, stdout: String(err?.stdout || ''), stderr: String(err?.stderr || err?.message || err)};
  }
}

async function probeDuration(file) {
  const r = await run('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]);
  return round2(r.stdout.trim());
}

async function detectScenes(file, workDir, duration) {
  const csvDir = join(workDir, 'scenes');
  mkdirSync(csvDir, {recursive: true});
  const sd = await run('python', ['-m', 'scenedetect', '-i', file, '-o', csvDir, '-q', 'detect-adaptive', 'list-scenes', '-f', 'scenes.csv']);
  if (sd.code === 0 && existsSync(join(csvDir, 'scenes.csv'))) {
    const scenes = parseSceneCsv(readFileSync(join(csvDir, 'scenes.csv'), 'utf8'));
    if (scenes.length) return {scenes, tool: 'PySceneDetect(adaptive)'};
  }
  // 장면 찾기 도구가 없는 PC: 영상 편집 도구의 장면 바뀜 값으로 대신한다(다른 PC 설치 전에도 서랍이 돈다).
  const ff = await run('ffmpeg', ['-hide_banner', '-i', file, '-vf', `select='gt(scene,${FALLBACK_SCENE_THRESHOLD})',showinfo`, '-f', 'null', '-']);
  return {scenes: scenesFromCutTimes(parseShowinfoTimes(ff.stderr), duration), tool: `ffmpeg scene>${FALLBACK_SCENE_THRESHOLD}${sd.code !== 0 ? ' (장면 찾기 도구 없음: pip install --user "scenedetect[opencv]")' : ''}`};
}

async function grabFrame(file, t, out) {
  return run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-ss', String(t), '-i', file, '-frames:v', '1', '-vf', `scale=${FRAME_WIDTH}:-2`, '-q:v', '3', out]);
}

const toPosix = (p) => String(p).replace(/\\/g, '/');

export async function addToDrawer(projectDir, source, {title = '', intent = '', now = new Date(), log = console.log} = {}) {
  const drawer = loadDrawer(projectDir);
  const id = nextDrawerId(drawer.items, now, {deletedIds: drawer.deletedIds, deletedLog: drawer.deletedLog});
  const mediaRel = `${DRAWER_MEDIA_REL}/${id}`;
  const dir = join(projectDir, mediaRel);
  mkdirSync(dir, {recursive: true});
  const fromUrl = isUrl(source);
  const categories = classifyIntentCategories(intent);
  let file;
  let tmpDlDir = '';
  let meta = {title, uploader: ''};
  try {
    if (fromUrl) {
      tmpDlDir = mkdtempSync(join(tmpdir(), 'design-drawer-dl-'));
      const args = ytDlpArgs(source, tmpDlDir);
      if (hasLoginArgs(args)) throw new Error('로그인·쿠키 옵션은 쓰지 않습니다.');
      log(`받는 중(로그인 없이 임시 저장): ${source}`);
      const r = await run('yt-dlp', args, {env: {...process.env, PYTHONIOENCODING: 'utf-8'}});
      const found = readdirSync(tmpDlDir).find((f) => f.startsWith('source.') && !f.endsWith('.part'));
      if (r.code !== 0 || !found) throw new Error(`받기 실패: ${(r.stderr || r.stdout).trim().slice(-400)}`);
      file = join(tmpDlDir, found);
      const [t, , up] = r.stdout.trim().split(/\r?\n/).pop().split('\t');
      meta = {title: title || t || '', uploader: up || ''};
    } else {
      const abs = resolve(source);
      if (!existsSync(abs)) throw new Error(`파일이 없습니다: ${abs}`);
      file = abs;
      meta.title = title || basename(abs, extname(abs));
    }
    const duration = await probeDuration(file);
    log(`장면 찾는 중(${duration}초 영상)…`);
    const {scenes, tool} = await detectScenes(file, dir, duration);
    for (const s of scenes) {
      const times = sceneBrowseTimes(s);
      const mid = times.indexOf(sceneFrameTime(s));
      s.images = [];
      for (const [k, t] of times.entries()) {
        const rel = `${mediaRel}/scenes/${String(s.n).padStart(3, '0')}${times.length > 1 ? `-${String(k + 1).padStart(2, '0')}` : ''}.jpg`;
        const r = await grabFrame(file, t, join(projectDir, rel));
        if (r.code === 0) s.images.push({t, path: rel});
      }
      s.image = s.images.find((im) => im.t === times[mid])?.path || s.images[0]?.path || ''; // 대표 그림(가운데)
    }
    const item = {
      id,
      source: fromUrl ? source.trim() : `파일: ${basename(source)}`,
      sourceKind: fromUrl ? 'url' : 'local',
      ...(fromUrl ? {} : {localSourcePath: file}),
      sourceDeleted: fromUrl,
      title: meta.title,
      uploader: meta.uploader,
      intent: String(intent || '').trim(),
      categories,
      loopLink: 'Y1→Y3→Y4→Y6',
      addedAt: now.toISOString(),
      pc: hostname(),
      duration,
      sceneTool: tool,
      mediaDir: mediaRel,
      video: '',
      scenes,
      picks: [],
    };
    drawer.items.push(item);
    saveDrawer(projectDir, drawer);
    return item;
  } finally {
    if (fromUrl && file) cleanupDownloadedVideo(file, {isDownloaded: true});
    if (tmpDlDir && existsSync(tmpDlDir)) rmSync(tmpDlDir, {recursive: true, force: true});
  }
}

export async function pickInDrawer(projectDir, id, opts) {
  const drawer = loadDrawer(projectDir);
  const idx = drawer.items.findIndex((it) => it.id === id);
  if (idx < 0) return {error: `서랍에 ${id}가 없습니다.`};
  const item = drawer.items[idx];
  let frames = [];
  if (opts.from !== undefined || opts.to !== undefined) {
    const bad = checkMotionRange(opts.from, opts.to, item.duration);
    if (bad) return {error: bad};
    const fps = Number(opts.fps) || MOTION_FPS_DEFAULT;
    const tag = `${String(opts.from).replace('.', '_')}-${String(opts.to).replace('.', '_')}`;
    const rel = `${item.mediaDir}/motion/${tag}`;
    mkdirSync(join(projectDir, rel), {recursive: true});
    let video = item.localSourcePath || (item.video ? join(projectDir, item.video) : '');
    let tmpDlDir = '';
    const needTempUrlDl = (!video || !existsSync(video)) && isUrl(item.source);
    try {
      if (needTempUrlDl) {
        tmpDlDir = mkdtempSync(join(tmpdir(), 'design-drawer-motion-'));
        const args = ytDlpArgs(item.source, tmpDlDir);
        if (hasLoginArgs(args)) return {error: '로그인·쿠키 옵션은 쓰지 않습니다.'};
        const dl = await run('yt-dlp', args, {env: {...process.env, PYTHONIOENCODING: 'utf-8'}});
        const found = readdirSync(tmpDlDir).find((f) => f.startsWith('source.') && !f.endsWith('.part'));
        if (dl.code !== 0 || !found) return {error: `모션 추출용 임시 받기 실패: ${(dl.stderr || dl.stdout).trim().slice(-300)}`};
        video = join(tmpDlDir, found);
      }
      if (!video || !existsSync(video)) return {error: `영상 파일이 이 PC에 없습니다(${item.localSourcePath || item.video || item.source}).`};
      const r = await run('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-ss', String(opts.from), '-i', video, '-t', String(round2(opts.to - opts.from)), '-vf', `fps=${fps},scale=${FRAME_WIDTH}:-2`, '-q:v', '3', join(projectDir, rel, 'f%03d.jpg')]);
      if (r.code !== 0) return {error: `움직임 그림 따기 실패: ${r.stderr.slice(-300)}`};
      frames = readdirSync(join(projectDir, rel)).filter((f) => f.endsWith('.jpg')).sort().map((f) => `${rel}/${f}`);
    } finally {
      if (needTempUrlDl && video) cleanupDownloadedVideo(video, {isDownloaded: true});
      if (tmpDlDir && existsSync(tmpDlDir)) rmSync(tmpDlDir, {recursive: true, force: true});
    }
  }
  const out = addPick(item, {...opts, frames});
  if (out.error) return out;
  drawer.items[idx] = out.item;
  saveDrawer(projectDir, drawer);
  return {item: out.item, index: out.index};
}

// ---- 명령줄 ------------------------------------------------------------------------------

/** 중복 주소 비교용 정규화(호스트 소문자, #hash 제거, 끝 슬래시 정리). */
export function normalizeDrawerUrl(raw = '') {
  const s = String(raw || '').trim();
  if (!isUrl(s)) return s;
  try {
    const u = new URL(s);
    u.hash = '';
    const pathname = u.pathname.length > 1 ? u.pathname.replace(/\/+$/, '') : u.pathname;
    return `${u.protocol.toLowerCase()}//${u.host.toLowerCase()}${pathname}${u.search}`;
  } catch {
    return s;
  }
}

/**
 * 지식서랍 1-1: 대표님 수시 입력 4종(영상·이미지·블로그/웹·직접 붙여넣기)을 3초 컷으로 대기열에 저장한다.
 * 영상은 여기서 내려받지 않고(원본 없음) 제목만 가볍게 확인하며, 이미지는 구글 드라이브 참고 폴더에만 둔다.
 */
export async function queueKnowledgeItem(projectDir, payload = {}, {fetchImpl = globalThis.fetch, now = new Date()} = {}) {
  const inputKind = detectInputKind(payload);
  const source = String(payload.source || '').trim();
  const pastedText = String(payload.pastedText || '').trim();
  const imageDataUrl = String(payload.imageDataUrl || '').trim();
  const intentTags = Array.isArray(payload.intentTags) ? payload.intentTags.map((x) => String(x || '').trim()).filter(Boolean) : [];
  const memo = String(payload.memo ?? payload.intent ?? '').trim();
  if (!intentTags.length && !memo) throw new Error('의도 버튼을 고르거나 선택 메모를 적어 주세요.');
  if (inputKind === 'video' && !source) throw new Error('유튜브·영상 주소나 파일 경로를 적어 주세요.');
  if (inputKind === 'web' && !source) throw new Error('블로그·웹사이트 주소를 적어 주세요.');
  if (inputKind === 'image' && !source && !imageDataUrl) throw new Error('이미지 주소나 이미지 파일을 넣어 주세요.');
  if (inputKind === 'image' && !imageDataUrl && !isUrl(source)) {
    throw new Error('이미지 주소(http:// 또는 https://)를 적거나 이미지 파일을 선택해 주세요.');
  }
  if (inputKind === 'paste' && !pastedText) throw new Error('붙여넣을 본문 내용을 적어 주세요.');

  const drawer = loadDrawer(projectDir);
  const normUrl = isUrl(source) ? normalizeDrawerUrl(source) : '';
  const dupIdx = normUrl
    ? drawer.items.findIndex((it) => it.inputKind === inputKind && isUrl(it.source) && normalizeDrawerUrl(it.source) === normUrl)
    : -1;
  const existingItem = dupIdx >= 0 ? drawer.items[dupIdx] : null;

  const id = existingItem ? existingItem.id : nextDrawerId(drawer.items, now, {deletedIds: drawer.deletedIds, deletedLog: drawer.deletedLog});
  const mediaRel = existingItem?.mediaDir || `${DRAWER_MEDIA_REL}/${id}`;
  let title = String(payload.title || '').trim();
  let imagePath = existingItem?.imagePath || '';
  let imageFetchFailed = false;
  let webExcerpt = existingItem?.webExcerpt || '';
  let scrapeBlocked = false;

  if (inputKind === 'video' && isUrl(source) && /(?:youtube\.com|youtu\.be)/i.test(source) && !title && typeof fetchImpl === 'function') {
    if (!existingItem?.title || existingItem.title === source) {
      try {
        const oRes = await fetchImpl(`https://www.youtube.com/oembed?url=${encodeURIComponent(source)}&format=json`, {signal: AbortSignal.timeout(OEMBED_TIMEOUT_MS)});
        if (oRes?.ok) {
          const oj = await oRes.json();
          if (oj?.title) title = String(oj.title).trim();
        }
      } catch { /* 제목 조회 실패 시 source 유지 */ }
    }
  } else if (inputKind === 'video' && isUrl(source) && IMAGE_SHARE_HOST_RE.test(source) && !imagePath && typeof fetchImpl === 'function') {
    try {
      const vRes = await fetchImpl(source, {signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), redirect: 'follow', headers: {'user-agent': SHARE_FETCH_UA}});
      const ct = String(vRes?.headers?.get?.('content-type') || '').toLowerCase();
      if (vRes?.ok && /(?:text\/html|application\/xhtml\+xml)/i.test(ct)) {
        const og = extractOgImageAndTitle(await vRes.text(), vRes.url || source);
        if (og.title && (!title || title === source)) title = og.title;
        if (og.image) {
          const imgRes = await fetchImpl(og.image, {signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), redirect: 'follow', headers: {'user-agent': SHARE_FETCH_UA}});
          imagePath = await saveImageFromResponse(imgRes, {mediaAbs: join(projectDir, mediaRel), mediaRel, projectDir});
        }
      }
    } catch { /* 영상 미리보기 실패는 대기열 저장을 막지 않는다 */ }
  } else if (inputKind === 'image') {
    const mediaAbs = join(projectDir, mediaRel);
    if (imageDataUrl) {
      const dataMatch = imageDataUrl.match(/^data:image\/(png|jpe?g|webp|gif|avif|svg\+xml|bmp);base64,([A-Za-z0-9+/=\s]+)$/i);
      if (!dataMatch) throw new Error('지원하지 않는 이미지 형식입니다(PNG·JPG·WEBP·GIF·AVIF·SVG·BMP).');
      const rawType = dataMatch[1].toLowerCase();
      const ext = rawType === 'jpeg' ? 'jpg' : rawType === 'svg+xml' ? 'svg' : rawType;
      const buf = Buffer.from(dataMatch[2].replace(/\s+/g, ''), 'base64');
      if (!buf.length) throw new Error('이미지 파일이 비어 있습니다.');
      if (buf.length > MAX_IMAGE_DATA_BYTES) throw new Error('이미지 파일이 10MB를 넘습니다.');
      mkdirSync(mediaAbs, {recursive: true});
      imagePath = `${mediaRel}/ref.${ext}`;
      writeFileSync(join(projectDir, imagePath), buf);
      if (!title && payload.imageName) title = String(payload.imageName).trim();
    } else if (isUrl(source) && !imagePath && typeof fetchImpl === 'function') {
      try {
        const iRes = await fetchImpl(source, {signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), redirect: 'follow', headers: {'user-agent': SHARE_FETCH_UA}});
        const ct = String(iRes?.headers?.get?.('content-type') || '').toLowerCase();
        if (iRes?.ok && ct.startsWith('image/')) {
          imagePath = await saveImageFromResponse(iRes, {mediaAbs, mediaRel, projectDir});
          if (!imagePath) imageFetchFailed = true;
        } else if (iRes?.ok && /(?:text\/html|application\/xhtml\+xml)/i.test(ct)) {
          const og = extractOgImageAndTitle(await iRes.text(), iRes.url || source);
          if (og.title && !title) title = og.title;
          if (og.image) {
            const imgRes = await fetchImpl(og.image, {signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), redirect: 'follow', headers: {'user-agent': SHARE_FETCH_UA}});
            imagePath = await saveImageFromResponse(imgRes, {mediaAbs, mediaRel, projectDir});
          }
          if (!imagePath) imageFetchFailed = true;
        } else {
          imageFetchFailed = true;
        }
      } catch (err) {
        if (/10MB/.test(String(err?.message || ''))) throw err;
        imageFetchFailed = true;
      }
    }
  } else if (inputKind === 'web') {
    if (!isUrl(source)) throw new Error('블로그·웹사이트는 http:// 또는 https:// 주소를 적어 주세요.');
    if (!webExcerpt && typeof fetchImpl === 'function') {
      try {
        const wRes = await fetchImpl(source, {signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)});
        if (wRes?.ok) {
          const parsed = extractHtmlTitleAndText(await wRes.text());
          if (!title && parsed.title) title = parsed.title;
          webExcerpt = parsed.text;
        }
      } catch { /* 수집 막힘 */ }
    }
    if (webExcerpt.length < SCRAPE_MIN_TEXT_CHARS && pastedText) {
      webExcerpt = pastedText.slice(0, WEB_EXCERPT_MAX_CHARS);
    }
    if (!title && pastedText) {
      const firstLine = pastedText.split(/\r?\n/).map((l) => l.trim()).find(Boolean) || '';
      title = firstLine.slice(0, PASTE_TITLE_MAX_CHARS);
    }
    if (webExcerpt.length < SCRAPE_MIN_TEXT_CHARS) scrapeBlocked = true;
  } else if (inputKind === 'paste') {
    if (!title) {
      const firstLine = pastedText.split(/\r?\n/).map((l) => l.trim()).find(Boolean) || '';
      title = firstLine.slice(0, PASTE_TITLE_MAX_CHARS);
    }
  }

  const rawPayloadStages = Array.isArray(payload.targetStages) ? payload.targetStages.filter((s) => KNOWLEDGE_STAGES.includes(s)) : [];
  const categories = mapIntentTagsToCategories(intentTags, memo, {inputKind});
  const targetStages = rawPayloadStages.length
    ? KNOWLEDGE_STAGES.filter((s) => rawPayloadStages.includes(s))
    : inferTargetStages({inputKind, intentTags, memo, categories});

  if (existingItem) {
    const mergedTags = [...new Set([...(existingItem.intentTags || []), ...intentTags])];
    const existingMemoParts = String(existingItem.intent || '').split(' · ').map((x) => x.trim()).filter((x) => x && !mergedTags.includes(x));
    const mergedMemos = [...new Set([...existingMemoParts, ...(memo ? [memo] : [])])];
    const mergedIntentText = [...mergedTags, ...mergedMemos].filter(Boolean).join(' · ');
    const mergedCats = [...new Set([
      ...(Array.isArray(existingItem.categories) ? existingItem.categories.filter((c) => c !== '기타') : []),
      ...mapIntentTagsToCategories(mergedTags, mergedMemos.join(' '), {inputKind}),
    ])];
    const mergedStages = KNOWLEDGE_STAGES.filter((s) => new Set([...(existingItem.targetStages || []), ...targetStages]).has(s));
    const updatedItem = {
      ...existingItem,
      title: title || existingItem.title || source || id,
      intentTags: mergedTags,
      ...(mergedMemos.length ? {memo: mergedMemos.join(' · ')} : {}),
      intent: mergedIntentText || existingItem.intent || '',
      categories: mergedCats.length ? mergedCats : ['기타'],
      targetStages: mergedStages.length ? mergedStages : targetStages,
      ...(imagePath ? {imagePath} : {}),
      ...(webExcerpt ? {webExcerpt} : {}),
      ...(pastedText ? {pastedText: pastedText.slice(0, WEB_EXCERPT_MAX_CHARS)} : {}),
      updatedAt: now.toISOString(),
    };
    if (imagePath) delete updatedItem.imageFetchFailed;
    else if (imageFetchFailed) updatedItem.imageFetchFailed = true;
    if (!scrapeBlocked && webExcerpt.length >= SCRAPE_MIN_TEXT_CHARS) delete updatedItem.scrapeBlocked;
    else if (scrapeBlocked) updatedItem.scrapeBlocked = true;
    drawer.items[dupIdx] = updatedItem;
    saveDrawer(projectDir, drawer);
    return {...updatedItem, mergedDuplicate: true};
  }

  const intentText = [...intentTags, memo].filter(Boolean).join(' · ');
  const item = {
    id,
    inputKind,
    source: source || (inputKind === 'image' ? String(payload.imageName || 'uploaded-image') : '직접 붙여넣기'),
    title: title || source || id,
    intentTags,
    ...(memo ? {memo} : {}),
    intent: intentText,
    categories,
    targetStages,
    status: 'queued',
    mediaDir: mediaRel,
    ...(imagePath ? {imagePath} : {}),
    ...(imageFetchFailed ? {imageFetchFailed: true} : {}),
    ...(webExcerpt ? {webExcerpt} : {}),
    ...(pastedText ? {pastedText: pastedText.slice(0, WEB_EXCERPT_MAX_CHARS)} : {}),
    ...(scrapeBlocked ? {scrapeBlocked: true} : {}),
    scenes: [],
    picks: [],
    createdAt: now.toISOString(),
  };
  drawer.items.push(item);
  saveDrawer(projectDir, drawer);
  return item;
}

/**
 * 1클릭 원스톱 등록 도우미(대시보드 /api/design-drawer/add 및 시험 공용):
 * ① 제미나이 Gem · 외부 AI 양식이 감지되면 카드 생성 전 안전선 사전 검증 → 카드 생성 → 초안 저장 → 시점 프레임 자동 추출(도구 미설치 시 카드 보존 + 경고)
 * ② 유튜브·영상 탭에 시점 목록이 함께 들어오면 카드 저장 후 즉시 2모드 프레임 추출
 * ③ 직접 붙여넣기 탭에서 프레임 함께 따기가 켜져 있으면 영상 주소 + 타임스탬프 프레임 추출
 * ④ 그 외 일반 입력은 기존 3초 저장(queueKnowledgeItem) 그대로 실행한다.
 */
export async function addOrImportKnowledgeItem(projectDir, payload = {}, {
  fetchImpl = globalThis.fetch,
  runImpl = run,
  now = new Date(),
  log = console.log,
  remoteRoot = undefined,
} = {}) {
  const rawPasted = String(payload?.pastedText || '').trim();
  const rawTimestamps = String(payload?.timestampsText || '').trim();
  const candidateGemText = looksLikeExternalAiAnalysisText(rawPasted)
    ? rawPasted
    : (looksLikeExternalAiAnalysisText(rawTimestamps) ? rawTimestamps : '');

  if (candidateGemText) {
    const captureMode = String(payload?.captureMode || 'auto').trim() || 'auto';
    const rawSource = String(payload?.source || '').trim();
    const peekParsed = parseExternalAiAnalysisText(candidateGemText, {inputKind: 'video', captureMode});
    const resolvedSource = rawSource || peekParsed.sourceUrl || '';
    const isVideoSource = Boolean(
      resolvedSource && (
        VIDEO_HOST_RE.test(resolvedSource)
        || (payload?.inputKind === 'video' && !isUrl(resolvedSource))
      )
    );
    const resolvedKind = isVideoSource
      ? 'video'
      : (isUrl(resolvedSource) ? 'web' : (payload?.inputKind === 'video' ? 'paste' : (payload?.inputKind || 'paste')));
    const preParsed = resolvedKind === 'video'
      ? peekParsed
      : parseExternalAiAnalysisText(candidateGemText, {inputKind: resolvedKind, captureMode});
    const rawTags = Array.isArray(payload?.intentTags) ? payload.intentTags.map((x) => String(x || '').trim()).filter(Boolean) : [];
    const rawMemo = String(payload?.memo ?? payload?.intent ?? '').trim();
    const fallbackTags = rawTags.length || rawMemo
      ? rawTags
      : (/강의|노하우|운영|전략/.test(preParsed.detectedKind || '') ? ['강의·노하우'] : ['모션·전환']);

    // 먼저 디스크를 건드리지 않고(dryRun) [추천 태그]가 반영된 최종 태그 기준으로 사전 검증을 끝낸다(오거절 + 빈 카드/3줄 오염 동시 차단)
    const previewTagRes = resolveAndApplyRecommendedTags(projectDir, {
      recommendedTags: preParsed.recommendedTags,
      newTagProposals: preParsed.newTagProposals,
      existingIntentTags: rawTags,
      dryRun: true,
    });
    const previewTags = previewTagRes.mergedTags.length ? previewTagRes.mergedTags : fallbackTags;
    const previewCats = mapIntentTagsToCategories(previewTags, rawMemo, {inputKind: resolvedKind});

    assertExternalAiParsedValid(preParsed);
    validateKnowledgeAnalysis(preParsed, {
      inputKind: resolvedKind,
      intentTags: previewTags,
      categories: previewCats,
      now,
      analyzedBy: String(payload?.sourceLabel || '제미나이 스킬(초안)').trim(),
    });

    const tagRes = resolveAndApplyRecommendedTags(projectDir, {
      recommendedTags: preParsed.recommendedTags,
      newTagProposals: preParsed.newTagProposals,
      existingIntentTags: rawTags,
      dryRun: false,
    });
    const finalTags = tagRes.mergedTags.length ? tagRes.mergedTags : fallbackTags;

    const queued = await queueKnowledgeItem(projectDir, {
      ...payload,
      inputKind: resolvedKind,
      source: resolvedSource,
      pastedText: candidateGemText,
      intentTags: finalTags,
      memo: rawMemo,
    }, {fetchImpl, now});

    const imp = importExternalAiAnalysis(projectDir, queued.id, candidateGemText, {
      now,
      sourceLabel: String(payload?.sourceLabel || '제미나이 스킬(초안)').trim(),
      captureMode,
    });
    const addedCustomTags = [...new Set([...(tagRes.addedCustomTags || []), ...(imp.addedCustomTags || [])])];
    let finalItem = imp.target;
    let totalFrames = 0;
    let captureWarning = '';
    const shouldExtract = payload?.extractFrames !== false
      && isVideoSource
      && Array.isArray(finalItem.manualCaptures) && finalItem.manualCaptures.length > 0;
    if (shouldExtract) {
      try {
        const cap = await extractManualTimestampFrames(projectDir, finalItem.id, {
          runImpl,
          now,
          log,
          remoteRoot,
        });
        finalItem = cap.item;
        totalFrames = cap.totalFrames;
      } catch (err) {
        captureWarning = friendlyCaptureToolError(err?.message || String(err));
      }
    }
    return {
      item: finalItem,
      importedExternal: true,
      totalFrames,
      ...(addedCustomTags.length ? {addedCustomTags} : {}),
      ...(captureWarning ? {captureWarning} : {}),
    };
  }

  const queued = await queueKnowledgeItem(projectDir, payload, {fetchImpl, now});
  let finalItem = queued;
  let totalFrames = 0;
  let captureWarning = '';

  const tsInput = rawTimestamps || (payload?.extractFrames === true ? rawPasted : '');
  const canExtract = Boolean(tsInput)
    && (queued.inputKind === 'video' || isUrl(queued.source))
    && (Boolean(rawTimestamps) || payload?.extractFrames === true);
  if (canExtract) {
    const parsedPts = parseManualTimestamps(tsInput, {defaultMode: payload?.captureMode || 'auto'});
    if (parsedPts.length) {
      try {
        const cap = await extractManualTimestampFrames(projectDir, queued.id, {
          rawTimestamps: tsInput,
          mode: payload?.captureMode || 'auto',
          runImpl,
          now,
          log,
          remoteRoot,
        });
        finalItem = cap.item;
        totalFrames = cap.totalFrames;
      } catch (err) {
        // 추출 실패·도구 미설치 시에도 파싱된 시점 목록은 카드에 남겨 두고 경고만 돌려준다
        const drawerNow = loadDrawer(projectDir);
        const iNow = drawerNow.items.findIndex((x) => x.id === queued.id);
        if (iNow >= 0) {
          drawerNow.items[iNow] = {...drawerNow.items[iNow], manualCaptures: parsedPts, updatedAt: now.toISOString()};
          saveDrawer(projectDir, drawerNow);
          finalItem = drawerNow.items[iNow];
        }
        captureWarning = friendlyCaptureToolError(err?.message || String(err));
      }
    }
  }

  return {
    item: finalItem,
    importedExternal: false,
    totalFrames,
    ...(captureWarning ? {captureWarning} : {}),
  };
}

// ---- 묶음 4(4-1~4-3): 단계별 AI 자동 선별 · 사전 차단 · 5초 확인 ----------------------------

/** 카드의 성과 등급을 'good'(잘 맞음), 'hold'(보류), 'new'(새 카드) 중 하나로 판정한다. */
export function cardPerformanceTier(item, statsById = {}) {
  if (!item) return 'new';
  if (item.status === 'hold' || item.verdict === 'hold') return 'hold';
  const st = statsById[item.id] || item.outcomes || null;
  if (item.verdict === 'good' || (st && Number(st.usedCount) >= 1)) return 'good';
  return 'new';
}

/** 비교 시트·성적 장부·블로그 글 목록에서 직전 N편(기본 3편)에 쓰인 서랍 ID를 모은다. */
export function collectRecentUsedDrawerIds(recentEntries = [], {window = KNOWLEDGE_RECENT_WINDOW, excludeSheetId = ''} = {}) {
  const list = Array.isArray(recentEntries) ? recentEntries : [];
  const collectIdsFromVal = (val, out) => {
    if (!val) return;
    if (typeof val === 'string') {
      for (const m of val.matchAll(DRAWER_ID_RE)) out.add(m[0]);
    } else if (Array.isArray(val)) {
      for (const x of val) collectIdsFromVal(x, out);
    } else if (typeof val === 'object') {
      collectIdsFromVal(val.id || val.ref, out);
    }
  };
  const normalized = [];
  list.forEach((entry, idx) => {
    if (!entry || typeof entry !== 'object') return;
    const entryKey = String(entry.episodeId || entry.sourceVideoId || entry.topicId || entry.episode || entry.id || idx);
    if (excludeSheetId && (entry.episodeId === excludeSheetId || entry.sourceVideoId === excludeSheetId || entry.id === excludeSheetId)) {
      return;
    }
    const idSet = new Set();
    if (Array.isArray(entry.rows) || entry.designDrawerRefs) {
      for (const id of extractSheetDrawerRefs(entry)) idSet.add(id);
    }
    collectIdsFromVal(entry.ingredients?.designDrawerRefs, idSet);
    collectIdsFromVal(entry.knowledgeCardIds, idSet);
    collectIdsFromVal(entry.knowledgeCardRefs, idSet);
    collectIdsFromVal(entry.drawerRefs, idSet);
    const dateKey = String(entry.approvedAt || entry.updatedAt || entry.createdAt || entry.scheduledAt || entry.date || '');
    normalized.push({key: entryKey, date: dateKey, idx, ids: [...idSet]});
  });
  normalized.sort((a, b) => {
    if (a.date && b.date && a.date !== b.date) return b.date.localeCompare(a.date);
    if (a.date !== b.date) return a.date ? -1 : 1;
    return b.idx - a.idx;
  });
  const recentHistory = normalized.slice(0, Math.max(0, Number(window) || 0));
  const ids = new Set();
  for (const h of recentHistory) {
    for (const id of h.ids) ids.add(id);
  }
  return {ids, recentHistory};
}

/**
 * 4기준 자동 선별(4-1):
 * ① 현재 단계·의도 일치 ② 직전 2~3편 중복 배제 ③ 보류 제외 + 잘 맞음 1~2장 & 새 카드 1장 조합 ④ 충돌·같은 원리 중복 제거(맞는 카드 없으면 해당 없음).
 */
export function selectKnowledgeCards(drawer, {stage = '', intentTags = [], recentUsedIds = new Set(), statsById = {}, limit = KNOWLEDGE_SELECT_MAX, includeUnverifiedExternalDraft = false} = {}) {
  const items = Array.isArray(drawer?.items) ? drawer.items : [];
  const excluded = [];
  const cleanTags = Array.isArray(intentTags) ? intentTags.map((t) => String(t || '').trim()).filter(Boolean) : [];
  const wantCats = cleanTags.length ? mapIntentTagsToCategories(cleanTags) : [];
  const candidates = [];

  for (const raw of items) {
    const it = normalizeDrawerItem(raw);
    if (it.hidden === true) {
      excluded.push({id: it.id, reason: '대표님 숨김 상태'});
      continue;
    }
    if (it.status === 'hold' || it.verdict === 'hold') {
      excluded.push({id: it.id, reason: '보류(hold) 상태'});
      continue;
    }
    if (it.status === 'merged') {
      excluded.push({id: it.id, reason: `기존 카드(${it.mergedInto || '?'})에 합쳐짐`});
      continue;
    }
    const usable = it.status === 'ready' || Boolean(it.tags?.take);
    if (!usable) {
      excluded.push({id: it.id, reason: `분석 미완료(${it.status})`});
      continue;
    }
    if (it.externalDraft === true && (stage === 'B2' || stage === 'E2') && !includeUnverifiedExternalDraft) {
      excluded.push({id: it.id, reason: '외부 AI 초안(팩트체크 완료 전 무인 블로그 투입 제외)'});
      continue;
    }
    if (stage && !(it.targetStages || []).includes(stage)) {
      excluded.push({id: it.id, reason: `단계 불일치(${it.targetStages.join('/') || '없음'})`});
      continue;
    }
    if (cleanTags.length) {
      const itTags = new Set([...(it.intentTags || []), ...(it.categories || []), ...(it.tags?.categories || [])]);
      const tagHit = cleanTags.some((t) => itTags.has(t) || String(it.intent || '').includes(t))
        || wantCats.some((c) => itTags.has(c));
      if (!tagHit) {
        excluded.push({id: it.id, reason: '의도 불일치'});
        continue;
      }
    }
    if (recentUsedIds instanceof Set && recentUsedIds.has(it.id)) {
      excluded.push({id: it.id, reason: '직전 편 중복'});
      continue;
    }
    const tier = cardPerformanceTier(it, statsById);
    if (tier === 'hold') {
      excluded.push({id: it.id, reason: '보류(hold) 상태'});
      continue;
    }
    candidates.push({item: it, tier, stats: statsById[it.id] || it.outcomes || null});
  }

  // 기준 ④ 충돌/같은 원리(principleKey) 중복 제거: 성과·보강 수 우선
  const scoreOf = (c) => {
    const stayed = Number(c.stats?.stayedPct);
    const avg = Number(c.stats?.avgViewPct);
    const used = Number(c.stats?.usedCount) || 0;
    const reinf = Array.isArray(c.item.reinforcements) ? c.item.reinforcements.length : 0;
    return (Number.isFinite(stayed) ? stayed * 100 : 0) + (Number.isFinite(avg) ? avg * 10 : 0) + used * 5 + reinf * 2;
  };
  candidates.sort((a, b) => scoreOf(b) - scoreOf(a) || String(b.item.createdAt || '').localeCompare(String(a.item.createdAt || '')));

  const deduped = [];
  const seenKeys = new Set();
  for (const c of candidates) {
    const pKey = String(c.item.analysis?.principleKey || '').trim().toLowerCase();
    if (pKey && seenKeys.has(pKey)) {
      excluded.push({id: c.item.id, reason: `같은 원리(${pKey}) 중복`});
      continue;
    }
    if (pKey) seenKeys.add(pKey);
    deduped.push(c);
  }

  // 기준 ③ 잘 맞음 1~2장 + 새 카드 1장 조합
  const goodPool = deduped.filter((c) => c.tier === 'good');
  const newPool = deduped.filter((c) => c.tier === 'new');
  const maxPick = Math.max(0, Number(limit) || KNOWLEDGE_SELECT_MAX);
  const selected = [];
  const pickedIds = new Set();

  const goodQuota = Math.min(goodPool.length, Math.max(1, maxPick - 1));
  for (let i = 0; i < goodQuota && selected.length < maxPick; i += 1) {
    selected.push(goodPool[i]);
    pickedIds.add(goodPool[i].item.id);
  }
  if (newPool.length && selected.length < maxPick) {
    selected.push(newPool[0]);
    pickedIds.add(newPool[0].item.id);
  }
  for (const c of [...goodPool, ...newPool]) {
    if (selected.length >= maxPick) break;
    if (!pickedIds.has(c.item.id)) {
      selected.push(c);
      pickedIds.add(c.item.id);
    }
  }

  return {
    selected,
    goodCount: selected.filter((c) => c.tier === 'good').length,
    newCount: selected.filter((c) => c.tier === 'new').length,
    excluded,
    noneReason: selected.length === 0 ? '현재 단계·의도·중복 배제 기준에 맞는 카드가 없어 억지 적용하지 않음' : '',
  };
}

/**
 * 사전 검증 코드 자동 차단(4-2):
 * 단계 불일치 · 최근 2~3편 중복 · 보류(hold)/합쳐진(merged)/미완료 카드 호출 차단 + [카드 번호]+[어디에 왜 쓰는지 1줄] 확인.
 * 카드가 없으면 noneReason(해당 없음+이유)이 있어야 통과한다.
 */
export function validateKnowledgeSelection(drawer, {stage = '', refs = [], noneReason = '', recentUsedIds = new Set(), requireReason = true} = {}) {
  const problems = [];
  const rawRefs = Array.isArray(refs) ? refs : (refs ? [refs] : []);
  const normRefs = rawRefs
    .map((r) => {
      if (typeof r === 'string') return {id: r.split('#')[0].trim(), whereWhy: ''};
      if (r && typeof r === 'object') {
        return {
          id: String(r.id || r.ref || '').split('#')[0].trim(),
          whereWhy: String(r.whereWhy || r.why || r.reason || '').trim(),
        };
      }
      return null;
    })
    .filter((r) => r && r.id);

  if (normRefs.length === 0) {
    if (String(noneReason || '').trim()) return {ok: true, problems: []};
    return {ok: false, problems: ['지식서랍 카드 번호 또는 해당 없음 이유(noneReason)를 적어야 합니다.']};
  }

  const byId = new Map((Array.isArray(drawer?.items) ? drawer.items : []).map((it) => [it.id, it]));
  for (const {id, whereWhy} of normRefs) {
    const rawItem = byId.get(id);
    if (!rawItem) {
      problems.push(`${id}: 디자인 재료 서랍에 없는 카드입니다.`);
      continue;
    }
    const item = normalizeDrawerItem(rawItem);
    if (item.hidden === true) {
      problems.push(`${id}: 대표님이 숨김 처리한 카드라 호출할 수 없습니다.`);
      continue;
    }
    if (item.status === 'hold' || item.verdict === 'hold') {
      problems.push(`${id}: 보류(hold) 상태 카드라 호출할 수 없습니다.`);
      continue;
    }
    if (item.status === 'merged') {
      problems.push(`${id}: 기존 카드(${item.mergedInto || '?'})에 합쳐진 카드입니다 — 본 카드를 사용하세요.`);
      continue;
    }
    if ((item.status === 'queued' || item.status === 'analyzing') && !item.tags?.take) {
      problems.push(`${id}: 원리 분석이 끝나지 않은(${item.status}) 카드입니다.`);
      continue;
    }
    if (stage && !(item.targetStages || []).includes(stage)) {
      problems.push(`${id}: 단계 불일치(현재 ${stage}, 카드 적용 단계 ${(item.targetStages || []).join('/') || '없음'})입니다.`);
    }
    if (recentUsedIds instanceof Set && recentUsedIds.has(id)) {
      problems.push(`${id}: 직전 편에 이미 쓰여 중복 배제 대상입니다.`);
    }
    if (requireReason && !whereWhy) {
      problems.push(`${id}: [어디에 왜 쓰는지 1줄] 설명이 빠졌습니다.`);
    }
  }
  return {ok: problems.length === 0, problems};
}

/** 채택된 인사이트형 카드에 한해 2층 전체 인사이트 줄 목록을 만든다(시각 카드는 빈 배열). */
export function formatSelectedCardFullInsights(item = {}) {
  if (!isInsightDrawerItem(item)) return [];
  const full = Array.isArray(item?.analysis?.fullInsights) ? item.analysis.fullInsights : [];
  if (!full.length) return [];
  return full.map((ins) => {
    const ts = ins.timestamp ? `[${ins.timestamp}] ` : '';
    const head = ins.title ? `${ins.title} — ` : '';
    const gap = ins.ourGap ? ` (우리 새 포인트: ${ins.ourGap})` : '';
    return `  · ${ts}${head}${ins.detail}${gap}`;
  });
}

/** 선별 결과를 기획·블로그 작성 프롬프트에 넣기 좋은 짧은 텍스트로 만든다(채택된 인사이트형은 2층 전체 투입, 시각·모션 카드는 기법·시점·프레임 경로 포함). */
export function renderSelectedKnowledgePrompt(selection, {stage = '', title = '지식서랍 참고 카드 (자동 선별 · 4기준)'} = {}) {
  const lines = [`## ${title}${stage ? ` [${stage}]` : ''}`, `> ${AGENT_DRAWER_VERIFY_RULE}`];
  const sel = selection?.selected || [];
  if (!sel.length) {
    lines.push(`- 해당 없음 (${selection?.noneReason || '맞는 카드 없음'}) — 억지 적용 금지.`);
    return lines.join('\n');
  }
  for (const {item, tier} of sel) {
    const tierLabel = tier === 'good' ? '잘 맞음' : '새 카드';
    const an = item.analysis || {};
    const takeText = an.translation3060 || (an.principles || []).join(' / ') || item.tags?.take || item.intent || '-';
    const techList = Array.isArray(an.techniques) ? an.techniques.filter(Boolean) : [];
    const discardText = (an.discardPoints || []).map((d) => d.text || d.reason || '').filter(Boolean).join(', ');
    const manualPts = Array.isArray(item.manualCaptures) ? item.manualCaptures : [];
    const autoPts = Array.isArray(an.capturePoints) ? an.capturePoints : [];
    const thumb = item.imagePath || manualPts[0]?.frames?.[0]?.path || autoPts[0]?.frames?.[0]?.path || item.scenes?.[0]?.image || '';
    const draftTag = item.externalDraft === true ? ' · [외부 AI 초안 · 팩트체크 필수]' : '';
    lines.push(`- [${item.id}] (${tierLabel} · ${(item.categories || []).join(', ')}${draftTag}) ${item.title || item.source}`);
    lines.push(`  · 적용 원리: ${takeText}`);
    if (techList.length) lines.push(`  · 가져올 기법: ${techList.join(' / ')}`);
    if (discardText) lines.push(`  · 두고 올 것·버릴 점(안전선): ${discardText}`);
    if (manualPts.length) {
      lines.push(`  · 시점·모션 캡처(${manualPts.length}곳):`);
      for (const mp of manualPts.slice(0, 10)) {
        const mTag = mp.mode === 'motion' ? '모션' : '정지';
        const tTag = mp.fromSec != null && mp.toSec != null ? `${formatSecLabel(mp.fromSec)}~${formatSecLabel(mp.toSec)}` : formatSecLabel(mp.atSec);
        const frPaths = (mp.frames || []).map((f) => f?.path).filter(Boolean);
        lines.push(`    - [${mTag} ${tTag}] ${mp.text || mp.label || '참고 장면'}${frPaths.length ? ` → ${frPaths.join(', ')}` : ' (프레임 대기)'}`);
      }
    } else if (autoPts.length) {
      lines.push(`  · 지정 시점 캡처(${autoPts.length}곳):`);
      for (const pt of autoPts.slice(0, 6)) {
        const frPaths = (pt.frames || []).map((f) => f?.path).filter(Boolean);
        lines.push(`    - [${formatSecLabel(pt.atSec)}] ${pt.reason || '참고 장면'}${frPaths.length ? ` → ${frPaths.join(', ')}` : ' (프레임 대기)'}`);
      }
    } else if (thumb) {
      lines.push(`  · 참고 그림: ${thumb}`);
    }
    const fullLines = formatSelectedCardFullInsights(item);
    if (fullLines.length) {
      lines.push(`  · [2층 전체 인사이트 ${fullLines.length}개 — 채택 카드 전용]`);
      lines.push(...fullLines);
    }
  }
  return lines.join('\n');
}

/**
 * 모든 에이전트(일반 대화·전략 논의·유튜브·블로그)용 지식서랍 검색(2026-12-08 대표님 확정).
 * 숨김·보류·합쳐진 카드는 빼고, 키워드·단계에 맞는 카드와 위키/외부 색인 경로를 함께 돌려준다.
 */
export function queryKnowledgeDrawer(drawer, query = '', {stage = '', limit = 5} = {}) {
  const cleanStage = String(stage || '').trim();
  const maxItems = Math.max(1, Math.min(20, Number(limit) || 5)); // allow-literal: 에이전트 1회 조회 상한
  const tokens = String(query || '').toLowerCase().trim().split(/\s+/).filter(Boolean);
  const rawItems = Array.isArray(drawer?.items) ? drawer.items : [];

  const scored = [];
  for (const rawIt of rawItems) {
    const it = normalizeDrawerItem(rawIt);
    if (it.hidden === true) continue;
    if (it.status === 'hold' || it.verdict === 'hold' || it.status === 'merged') continue;
    const stages = Array.isArray(it.targetStages) ? it.targetStages : [];
    if (cleanStage && !stages.includes(cleanStage)) continue;

    const an = it.analysis || {};
    const full = Array.isArray(an.fullInsights) ? an.fullInsights : [];
    const manualPts = Array.isArray(it.manualCaptures) ? it.manualCaptures : [];
    const autoPts = Array.isArray(an.capturePoints) ? an.capturePoints : [];
    const techniques = Array.isArray(an.techniques) ? an.techniques : [];
    const haystack = [
      it.id,
      it.title,
      it.intent,
      ...(it.categories || []),
      ...(an.principles || []),
      ...techniques,
      an.translation3060,
      it.tags?.take,
      String(it.pastedText || '').slice(0, 1500),
      ...manualPts.flatMap((m) => [m?.label, m?.text]),
      ...autoPts.map((p) => p?.reason),
      ...full.flatMap((x) => [x?.title, x?.detail, x?.ourGap]),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    const score = tokens.length ? tokens.reduce((acc, tok) => (haystack.includes(tok) ? acc + 1 : acc), 0) : 1;
    if (tokens.length && score === 0) continue;

    const framePaths = [
      ...(it.imagePath ? [it.imagePath] : []),
      ...manualPts.flatMap((m) => (m.frames || []).map((f) => f?.path).filter(Boolean)),
      ...autoPts.flatMap((p) => (p.frames || []).map((f) => f?.path).filter(Boolean)),
    ];

    scored.push({
      score,
      readyRank: it.status === 'ready' ? 1 : 0,
      createdAt: String(it.createdAt || ''),
      entry: {
        id: it.id,
        title: it.title || it.source || it.id,
        inputKind: it.inputKind || 'video',
        categories: it.categories || [],
        targetStages: stages,
        status: it.status,
        verdict: it.verdict || null,
        translation3060: an.translation3060 || it.tags?.take || '',
        principles: Array.isArray(an.principles) ? an.principles : [],
        techniques,
        discardPoints: (an.discardPoints || []).map((d) => d.text || d.reason || '').filter(Boolean),
        manualCaptures: manualPts,
        capturePoints: autoPts,
        framePaths: [...new Set(framePaths)],
        fullInsights: full,
        source: it.source || '',
        imagePath: it.imagePath || '',
      },
    });
  }

  scored.sort((a, b) => (b.score - a.score) || (b.readyRank - a.readyRank) || b.createdAt.localeCompare(a.createdAt));
  const items = scored.slice(0, maxItems).map((x) => x.entry);

  const removedIdxSet = new Set(Array.isArray(drawer?.removedSourceIndexIds) ? drawer.removedSourceIndexIds : []);
  const hiddenIdxSet = new Set(Array.isArray(drawer?.hiddenSourceIndexIds) ? drawer.hiddenSourceIndexIds : []);
  const indexMatches = KNOWLEDGE_SOURCE_INDEX.filter((s) => {
    if (removedIdxSet.has(s.id) || hiddenIdxSet.has(s.id)) return false;
    if (cleanStage && !(s.stages || []).includes(cleanStage)) return false;
    if (!tokens.length) return true;
    const hay = [s.title, s.note, ...(s.categories || []), s.path].join(' ').toLowerCase();
    return tokens.some((tok) => hay.includes(tok));
  });

  return {
    query: String(query || '').trim(),
    stage: cleanStage,
    rule: AGENT_DRAWER_VERIFY_RULE,
    items,
    indexMatches,
  };
}

/** 지식서랍 검색 결과를 에이전트가 바로 읽고 선별할 수 있는 짧은 보고 문구로 만든다. */
export function renderQueryKnowledgeResult(result = {}) {
  const lines = [
    `# 지식서랍 열람${result.query ? `: "${result.query}"` : ''}${result.stage ? ` [${result.stage}]` : ''}`,
    `> ${result.rule || AGENT_DRAWER_VERIFY_RULE}`,
    '',
  ];
  const items = Array.isArray(result.items) ? result.items : [];
  if (!items.length) {
    lines.push('일치하는 서랍 카드가 없습니다.');
  } else {
    lines.push(`## 서랍 카드 (${items.length}건)`);
    for (const it of items) {
      lines.push(`- [${it.id}] (${it.status} · ${(it.targetStages || []).join('/') || '-'}) ${it.title}`);
      if (it.translation3060) lines.push(`  · 우리 식 적용: ${it.translation3060}`);
      if (it.principles?.length) lines.push(`  · 핵심 원리: ${it.principles.join(' / ')}`);
      if (it.techniques?.length) lines.push(`  · 가져올 기법: ${it.techniques.join(' / ')}`);
      if (it.discardPoints?.length) lines.push(`  · 안전선 버릴 점: ${it.discardPoints.join(' / ')}`);
      if (it.manualCaptures?.length) {
        const frameTotal = it.manualCaptures.reduce((s, m) => s + (m.frames?.length || 0), 0);
        lines.push(`  · 시점·모션 캡처 ${it.manualCaptures.length}곳(${frameTotal}장):`);
        for (const mc of it.manualCaptures.slice(0, 8)) {
          const mTag = mc.mode === 'motion' ? '모션' : '정지';
          const tTag = mc.fromSec != null && mc.toSec != null ? `${formatSecLabel(mc.fromSec)}~${formatSecLabel(mc.toSec)}` : formatSecLabel(mc.atSec);
          const fPaths = (mc.frames || []).map((f) => f?.path).filter(Boolean);
          lines.push(`    - [${mTag} ${tTag}] ${mc.text || mc.label || '참고 장면'}${fPaths.length ? ` → ${fPaths.join(', ')}` : ''}`);
        }
      } else if (it.framePaths?.length) {
        lines.push(`  · 참고 그림(${it.framePaths.length}장): ${it.framePaths.slice(0, 6).join(', ')}`);
      }
      if (it.fullInsights?.length) {
        lines.push(`  · 2층 인사이트 ${it.fullInsights.length}개: ${it.fullInsights.map((x) => x.title || x.detail).slice(0, 3).join(' | ')}`);
      }
      if (it.source) lines.push(`  · 출처: ${it.source}`);
    }
  }
  const idxMatches = Array.isArray(result.indexMatches) ? result.indexMatches : [];
  if (idxMatches.length) {
    lines.push('', `## 연결된 위키·외부 참고 색인 (${idxMatches.length}건)`);
    for (const s of idxMatches) {
      lines.push(`- ${s.title} [${(s.stages || []).join('/')}] → \`${s.path}\` (${s.note})`);
    }
  }
  return lines.join('\n');
}

function parseArgs(argv) {
  const pos = [];
  const opt = {};
  for (const a of argv) {
    const m = a.match(/^--([^=]+)=(.*)$/s);
    if (m) opt[m[1]] = m[2];
    else pos.push(a);
  }
  return {pos, opt};
}

if (process.argv[1] && process.argv[1].endsWith('design-drawer.mjs')) {
  const projectDir = join(dirname(fileURLToPath(import.meta.url)), '..');
  const {pos, opt} = parseArgs(process.argv.slice(2));
  const [cmd, a, b] = pos;
  const fail = (msg) => { console.error(msg); process.exit(1); };
  try {
    if (cmd === 'add') {
      if (!a) fail('넣을 주소나 파일을 주세요: npm run drawer -- add <주소|파일> --intent="가져오는 의도"');
      const item = await addToDrawer(projectDir, a, {title: opt.title, intent: opt.intent});
      console.log(`서랍에 넣었습니다: ${item.id} · ${item.title} · [${(item.categories || []).join(', ')}] · ${item.duration}초 · 장면 ${item.scenes.length}개(${item.sceneTool}) · 그림 ${item.mediaDir}/scenes/${item.sourceDeleted ? ' · 원본 자동 삭제됨' : ''}`);
      console.log(`다음: 대표님이 고른 장면과 이유 → npm run drawer -- pick ${item.id} --scene=N --why="..."  (움직임은 --from=초 --to=초)`);
    } else if (cmd === 'pick') {
      const out = await pickInDrawer(projectDir, a, {scene: opt.scene, from: opt.from, to: opt.to, why: opt.why, fps: opt.fps});
      if (out.error) fail(out.error);
      const p = out.item.picks[out.index - 1];
      console.log(`골랐습니다: ${a} #${out.index} · ${p.kind === 'motion' ? `${p.from}~${p.to}초 그림 ${p.frames.length}장` : `장면 ${p.scene}`} · 이유: ${p.why}`);
      console.log(`다음(AI): 그림을 보고 npm run drawer -- prompt ${a} ${out.index} --take="..." --leave="..." --prompt="..."`);
    } else if (cmd === 'tag') {
      const drawer = loadDrawer(projectDir);
      const idx = drawer.items.findIndex((it) => it.id === a);
      if (idx < 0) fail(`서랍에 ${a}가 없습니다.`);
      const out = setItemTags(drawer.items[idx], {categories: opt.cats, take: opt.take, leave: opt.leave});
      if (out.error) fail(out.error);
      drawer.items[idx] = out.item;
      saveDrawer(projectDir, drawer);
      console.log(`꼬리표를 달았습니다: ${a} · [${out.item.tags.categories.join(', ')}]`);
    } else if (cmd === 'prompt') {
      const drawer = loadDrawer(projectDir);
      const idx = drawer.items.findIndex((it) => it.id === a);
      if (idx < 0) fail(`서랍에 ${a}가 없습니다.`);
      const out = setPickPrompt(drawer.items[idx], b, opt);
      if (out.error) fail(out.error);
      drawer.items[idx] = out.item;
      saveDrawer(projectDir, drawer);
      console.log(`프롬프트를 적었습니다: ${a} #${b}`);
    } else if (cmd === 'show') {
      const item = loadDrawer(projectDir).items.find((it) => it.id === a);
      if (!item) fail(`서랍에 ${a}가 없습니다.`);
      console.log(renderShow(item));
    } else if (cmd === 'batch') {
      const res = prepareKnowledgeAnalysisBatch(projectDir, {limit: opt.limit, stage: opt.stage});
      console.log(`대기 ${res.totalQueued}건 중 ${res.batch.length}편 준비(남음 ${res.remaining}건):\n`);
      console.log(res.prompt);
    } else if (cmd === 'analyze') {
      if (!a || !opt.file) fail('사용법: npm run drawer -- analyze <id> --file=<분석결과.json>');
      const raw = JSON.parse(readFileSync(resolve(opt.file), 'utf8').replace(/^﻿/, ''));
      const res = applyKnowledgeAnalysis(projectDir, a, raw);
      console.log(res.action === 'reinforced'
        ? `기존 원리 카드(${res.target.id})에 사례 보강 완료(+1, 총 ${res.target.reinforcements.length}건) · ${a}는 merged 처리됨`
        : `원리 분석 저장 완료: ${res.target.id} (원리 ${res.target.analysis.principles.length}줄 · 버릴 점 ${res.target.analysis.discardPoints.length}건 · 시점 ${res.target.analysis.capturePoints.length}곳)`);
    } else if (cmd === 'capture') {
      if (!a) fail('사용법: npm run drawer -- capture <id>');
      const res = await extractCapturePointFrames(projectDir, a);
      console.log(`지정 시점 원본 캡처 완료: ${res.item.id} (총 ${res.totalFrames}장 · 임시 원본 삭제됨)`);
    } else if (cmd === 'select') {
      const stage = String(opt.stage || 'Y3').trim();
      const intentTags = opt.intent ? String(opt.intent).split(',').map((s) => s.trim()).filter(Boolean) : [];
      const res = selectKnowledgeCards(loadDrawer(projectDir), {stage, intentTags});
      console.log(renderSelectedKnowledgePrompt(res, {stage}));
    } else if (cmd === 'note') {
      if (!a || !opt.text) fail('사용법: npm run drawer -- note <id> --text="실전 학습 메모 1줄" [--episode=EP40]');
      const item = appendLearningNote(projectDir, a, opt.text, {episode: opt.episode});
      console.log(`실전 학습 메모 추가 완료: ${item.id} (총 ${item.learningNotes.length}줄)`);
    } else if (cmd === 'query') {
      const q = pos.slice(1).join(' ');
      const res = queryKnowledgeDrawer(loadDrawer(projectDir), q, {stage: opt.stage, limit: opt.limit});
      console.log(renderQueryKnowledgeResult(res));
    } else {
      console.log(renderList(loadDrawer(projectDir)));
    }
  } catch (err) {
    fail(err.message);
  }
}
