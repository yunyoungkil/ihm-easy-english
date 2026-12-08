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
import {basename, dirname, extname, isAbsolute, join, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {hostname, tmpdir} from 'node:os';
import {promisify} from 'node:util';
import {findBannedTerms} from './banned-terms.mjs';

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
    return {
      items,
      ...(customIntents.length ? {customIntents} : {}),
      ...(comboSynergies.length ? {comboSynergies} : {}),
      ...(deletedLog.length ? {deletedLog} : {}),
    };
  } catch {
    return {items: []};
  }
}

export function saveDrawer(projectDir, drawer) {
  const p = join(projectDir, DRAWER_INDEX_REL);
  mkdirSync(dirname(p), {recursive: true});
  const payload = {
    items: drawer.items,
    ...(Array.isArray(drawer.customIntents) && drawer.customIntents.length ? {customIntents: drawer.customIntents} : {}),
    ...(Array.isArray(drawer.comboSynergies) && drawer.comboSynergies.length ? {comboSynergies: drawer.comboSynergies} : {}),
    ...(Array.isArray(drawer.deletedLog) && drawer.deletedLog.length ? {deletedLog: drawer.deletedLog} : {}),
  };
  writeFileSync(p, `${JSON.stringify(payload, null, 2)}\n`, 'utf8');
  const catPath = join(projectDir, DRAWER_CATALOG_REL);
  writeFileSync(catPath, `${renderDrawerCatalog(drawer)}\n`, 'utf8');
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
export const KNOWLEDGE_INTENT_LINE1 = Object.freeze(['강의·노하우']);
export const KNOWLEDGE_INTENT_LINE2 = Object.freeze(['색·배색', '자막·타이포', '모션·전환', '편집 호흡', '썸네일·후킹']);

// ---- 지식서랍 1-2: 적용 단계·대기열 묶음(최대 3편)·위키/외부 참고자료 경로 색인 ----
export const KNOWLEDGE_STAGES = Object.freeze(['Y2', 'Y3', 'Y4', 'B2', 'E2']);
export const KNOWLEDGE_STATUSES = Object.freeze(['queued', 'analyzing', 'ready', 'hold', 'merged']);
export const KNOWLEDGE_QUEUE_BATCH_SIZE = 3; // allow-literal: 대기열 1회 분석 묶음 상한 3편(지식서랍 1-2 확정)
export const KNOWLEDGE_PRINCIPLES_COUNT = 3; // allow-literal: 핵심 원리 3줄 고정(지식서랍 2-1 확정)
export const KNOWLEDGE_CAPTURE_MAX = 3; // allow-literal: 영상 캡처 시점 상한 3곳(지식서랍 2-1 확정)
export const KNOWLEDGE_CAPTURE_WINDOW_SEC = 1; // allow-literal: 2-0 사전 실측 기반 앞뒤 오차 보정 1초
export const KNOWLEDGE_RECENT_WINDOW = 3; // allow-literal: 직전 2~3편 중복 배제 기본값 3편(지식서랍 4-1 확정)
export const KNOWLEDGE_SELECT_MAX = 3; // allow-literal: 단계별 1회 자동 선별 상한 3장(지식서랍 4-1 확정)
export const KNOWLEDGE_VERDICT_MIN_EPISODES = 2; // allow-literal: 1편 성적으로 보류 금지, 2~3편 누적 추세 기준(지식서랍 5-1 확정)
export const KNOWLEDGE_BLOG_MIN_DAYS = 30; // allow-literal: 블로그 서치 콘솔 사후 검증 30일 기준(지식서랍 5-2 확정)
export const KNOWLEDGE_COMBO_MIN_SIZE = 2; // allow-literal: 통한 조합 시너지 최소 카드 수 2장(지식서랍 5-2 확정)
export const AGENT_DRAWER_VERIFY_RULE = '열람 수칙(2026-12-08): 그대로 흡수 금지 → ① 최신 공식 정책·사실 팩트체크 ② 우리 채널(3060 국내파·안전선 23개·실측) 대조 ③ 답할 때 "우리한테 쓸 것 / 사실과 다르거나 안 맞아 버릴 것"을 근거와 함께 짧게 나눠 보고';
export const KNOWLEDGE_SOURCE_INDEX = Object.freeze([
  {id: 'wiki-voice-card', kind: 'wiki', title: '대표님 말하기 결 카드', path: 'knowledge/creator-voice-card.md', stages: ['Y2', 'Y3'], categories: ['강의·노하우'], note: '담백한 입말·진행자 전개 무기 예시'},
  {id: 'wiki-pedagogy', kind: 'wiki', title: '쉽게 이해시키는 설명 도구 서랍', path: 'knowledge/pedagogy-toolbox-2026-11-26.md', stages: ['Y2', 'Y3'], categories: ['강의·노하우'], note: '6개 영어 채널 실측 설명 무기 5종'},
  {id: 'wiki-effects', kind: 'wiki', title: '영상 효과 50가지 참고 도구 상자', path: 'knowledge/video-effects-toolbox-2026-11-23.md', stages: ['Y3', 'Y4'], categories: ['모션그래픽', '화면 구성'], note: '촬영·편집·빛·색 연출 기법 서랍'},
  {id: 'wiki-click-refs', kind: 'wiki', title: '클릭 사례 모음', path: 'knowledge/click-references.md', stages: ['Y2', 'Y3'], categories: ['화면 구성'], note: '타 분야 클릭 심리·제목·썸네일 사례'},
  {id: 'wiki-ai-craft', kind: 'wiki', title: 'AI 티 제거 제작 공예·레퍼런스 5축', path: 'knowledge/ai-craft-research-2026-11-21.md', stages: ['Y3', 'Y4'], categories: ['화면 구성', '색'], note: '실사·영상·이미지 공예 및 5축 분석'},
  {id: 'wiki-visual-refs', kind: 'wiki', title: '레퍼런스 영상 비주얼 분석 기록', path: 'knowledge/visual-reference-analysis.md', stages: ['Y3', 'Y4'], categories: ['화면 구성', '모션그래픽'], note: '경쟁/레퍼런스 화면 구성·모션 누적'},
  {id: 'wiki-blog-seo', kind: 'wiki', title: '블로그 SEO·키워드·제휴 실증 자료집', path: 'knowledge/blog-seo-affiliate-research-2026-11-26.md', stages: ['B2', 'E2'], categories: ['강의·노하우'], note: '구글·네이버·제휴 블로그 실증 근거'},
  {id: 'ref-anthropic-intro', kind: 'reference', title: '모션·타이포 인트로 레퍼런스', path: 'public/reference/anthropic_intro.gif', stages: ['Y3', 'Y4'], categories: ['모션그래픽', '글자 모양'], note: '미연결 외부 참고자료 · 인트로 모션 참고'},
  {id: 'ref-blog-benchmarks', kind: 'reference', title: '블로그 상위 글 벤치마크 22편 참고 폴더', path: 'public/reference/blog-benchmarks-2026-11-28', stages: ['B2', 'E2'], categories: ['강의·노하우'], note: '미연결 외부 참고자료 · 상위 글 호흡 참고'},
  {id: 'ref-video-editing-8', kind: 'reference', title: '영상 스토리텔링·호흡·색감·편집 분석 8편', path: 'public/reference/analysis_reference/영상편집에 관한 분석 자료', stages: ['Y2', 'Y3', 'Y4'], categories: ['화면 구성', '모션그래픽', '색'], note: '미연결 외부 참고자료 · 편집 분석 문서 8편'},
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

/** 위키 핵심 문서 + 미연결 외부 참고자료 3건의 경로 색인(원문 복사 없이 존재 여부만 확인). */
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
  const entry = KNOWLEDGE_SOURCE_INDEX.find((item) => item.id === String(id || '').trim());
  if (!entry) throw new Error('등록된 지식서랍 색인 항목이 아닙니다.');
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

export function buildKnowledgeSourceIndex(projectDir) {
  return KNOWLEDGE_SOURCE_INDEX.map((entry) => {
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
    };
  });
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

const VISUAL_INTENT_TAGS = new Set(['색·배색', '자막·타이포', '모션·전환', '편집 호흡', '썸네일·후킹']);
export const KNOWLEDGE_RANGE_MAX_FRAMES = 12;
export const INSIGHT_KEYWORDS_RE = /(강의|노하우|운영|방법|전략|공식|가이드)/;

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
  const prompt = [
    '아래 지식서랍 대기 자료를 3060 국내파 눈높이로 분석해 항목마다 JSON으로 정리한다(유료 호출·웹 봇 클릭 없음).',
    '필수 형식: { "principles": ["원리1", "원리2", "원리3"], "translation3060": "우리 채널 적용 번역 1줄", "discardPoints": ["안전선 충돌·버릴 점"], "capturePoints": [{"atSec": 12.5, "windowSec": 1, "reason": "시각 예시 필요한 이유"}], "principleKey": "핵심 원리 요약 1줄" }',
    '강의·노하우·운영·방법 등 인사이트형 자료는 자막·본문을 처음부터 끝까지 빠짐없이 읽고 "fullInsights": [{"timestamp": "00:55", "title": "핵심 제목", "detail": "기준과 사례", "ourGap": "우리 채널에 새로 챙길 포인트"}]를 개수 제한 없이 함께 남긴다.',
    '주의: 23개 고정 안전선(학술 전문용어·경험 날조·저작권 복제·과장 숫자 등)에 걸리는 기법은 discardPoints로 격리한다.',
    '',
    ...picked.batch.map((it, idx) => `${idx + 1}. [${it.id}] (${it.inputKind}${isInsightDrawerItem(it) ? ' · 인사이트형(2층)' : ''} · ${it.targetStages.join('/')}) ${it.title || it.source}\n   의도: ${it.intent || '-'}\n   출처: ${it.source}`),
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
 */
export function applyKnowledgeAnalysis(projectDir, itemId, rawAnalysis, {now = new Date(), analyzedBy = 'Gemini 4 Neon'} = {}) {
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

  const existing = findSimilarPrincipleCard(drawer.items, validated, {excludeId: item.id});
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
  delete readyItem.analysisRequestedAt;
  drawer.items[idx] = readyItem;
  saveDrawer(projectDir, drawer);
  return {action: 'created', target: readyItem};
}
const IMAGE_EXT_RE = /(?:\.(png|jpe?g|webp|gif|avif|svg)(?:[?#].*)?$|[?&]format=(?:png|jpe?g|webp|gif|avif)(?:&|$))/i;
const IMAGE_SHARE_HOST_RE = /^https?:\/\/(?:pin\.it\/|(?:[a-z0-9-]+\.)?pinterest\.[a-z.]+\/pin\/)/i;
const SHARE_FETCH_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const VIDEO_HOST_RE = /(?:youtube\.com\/|youtu\.be\/|vimeo\.com\/|tiktok\.com\/|shorts\/)/i;
const INTENT_TAG_CAT_MAP = Object.freeze({
  '강의·노하우': ['강의·노하우'],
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
        ? ` (적용: ${it.analysis.translation3060})`
        : (it.tags?.take ? ` (원리: ${it.tags.take})` : '');
      const reinfHint = Array.isArray(it.reinforcements) && it.reinforcements.length ? ` · 보강 +${it.reinforcements.length}` : '';
      const outHint = it.outcomes?.usedCount ? ` · ${it.outcomes.usedCount}편 사용` : '';
      const stageText = (it.targetStages || []).join('/') || '-';
      out.push(`| ${cell(it.id)} | ${cell((it.title || it.source) + reinfHint + outHint)} | ${cell((it.intent || '-') + tagHint)} | ${cell(stageText)} | ${(it.scenes || []).length}개 | ${done}/${picks.length} | \`${cell(it.mediaDir)}\` |`);
    }
    out.push('');
  }
  out.push('## 연결된 위키·외부 참고자료 색인 (원문 복사 없음)', '');
  out.push('| 유형 | 제목 | 적용 단계 | 경로 |', '|---|---|---|---|');
  for (const s of KNOWLEDGE_SOURCE_INDEX) {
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
  rmSync(filePath, {force: true});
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
      for (const dirToCheck of [mediaAbs, join(mediaAbs, 'captures')]) {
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
    for (const rf of it.reinforcements || []) {
      checkRel(it.id, '보강 이미지', rf.imagePath);
      for (const pt of rf.capturePoints || []) {
        for (const fr of pt.frames || []) checkRel(it.id, '보강 캡처', fr?.path);
      }
    }
  }
  return {ok: problems.length === 0, problems};
}

/** 새 항목 id: dd-YYYYMMDD-N(KST 날짜, 같은 날 순번). */
export function nextDrawerId(items, now = new Date()) {
  const kst = new Date(now.getTime() + 9 * 3600 * 1000); // allow-literal: KST = UTC+9
  const day = kst.toISOString().slice(0, 10).replace(/-/g, '');
  const used = items.map((it) => String(it.id)).filter((id) => id.startsWith(`dd-${day}-`)).map((id) => Number(id.split('-')[2]) || 0);
  return `dd-${day}-${(used.length ? Math.max(...used) : 0) + 1}`;
}

export const isUrl = (s) => /^https?:\/\//i.test(String(s || '').trim());

/** 받기 명령 인수. 쿠키·로그인 옵션은 절대 넣지 않는다(채널 계정 보호, 대표님 12/06). */
export function ytDlpArgs(url, outDir) {
  return [
    '--no-playlist',
    '--encoding', 'utf-8', // 윈도에서 제목 한글이 깨지지 않게(12/06 실측)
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
export function deleteDrawerItem(projectDir, itemId, {usageOpts = {}, now = new Date()} = {}) {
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

  // 공용 참고 폴더(public/reference/design-drawer/...) 안의 이 카드 폴더만 안전하게 삭제(로컬 원본 보존)
  let deletedMediaDir = false;
  const mediaRel = String(target.mediaDir || '').trim();
  if (mediaRel && isSafeDrawerMediaRel(mediaRel)) {
    const mediaRoot = resolve(projectDir, DRAWER_MEDIA_REL);
    const mediaAbs = resolve(projectDir, mediaRel);
    if (mediaAbs.startsWith(`${mediaRoot}\\`) || mediaAbs.startsWith(`${mediaRoot}/`)) {
      if (existsSync(mediaAbs)) {
        rmSync(mediaAbs, {recursive: true, force: true});
        deletedMediaDir = true;
      }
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

  const nextDrawer = {...drawer, items: nextItems};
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
  return {deletedId: itemId, deletedMediaDir, wasUsed: lock.used};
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
  const colon = s.match(/^(\d+):(\d{1,2}(?:\.\d+)?)$/);
  if (colon) return Number(colon[1]) * 60 + Number(colon[2]);
  const secOnly = s.match(/^(\d+(?:\.\d+)?)\s*초?$/);
  if (secOnly) return Number(secOnly[1]);
  return NaN;
}

/** 메모/의도 문자열에서 지정 구간('12초에서 22초', '0:12~0:22', '1분 5초~1분 15초' 등)을 뽑는다. */
export function parseCaptureRangeFromText(text = '') {
  const raw = String(text || '').trim();
  if (!raw) return null;
  const part = '(?:\\d+\\s*분\\s*\\d+(?:\\.\\d+)?\\s*초?|\\d+:\\d{1,2}(?:\\.\\d+)?|\\d+(?:\\.\\d+)?\\s*초?)';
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
      for (const oldFile of readdirSync(capDirAbs)) {
        if (/^p\d+-t[\d_]+\.jpg$/i.test(oldFile)) rmSync(join(capDirAbs, oldFile), {force: true});
      }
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
    let totalFrames = 0;
    for (const {index, point, times} of plan) {
      point.frames = [];
      for (const t of times) {
        const tTag = String(t).replace(/\./g, '_');
        const rel = toCommonRelativeMediaPath(`${mediaRel}/captures/p${String(index).padStart(2, '0')}-t${tTag}.jpg`, projectDir);
        const absOut = join(projectDir, rel);
        const r = await runImpl('ffmpeg', grabOriginalFrameArgs(file, t, absOut));
        if (r.code === 0) {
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
  const id = nextDrawerId(drawer.items, now);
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

  const id = existingItem ? existingItem.id : nextDrawerId(drawer.items, now);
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
export function selectKnowledgeCards(drawer, {stage = '', intentTags = [], recentUsedIds = new Set(), statsById = {}, limit = KNOWLEDGE_SELECT_MAX} = {}) {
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

/** 선별 결과를 기획·블로그 작성 프롬프트에 넣기 좋은 짧은 텍스트로 만든다(채택된 인사이트형은 2층 전체 투입). */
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
    const discardText = (an.discardPoints || []).map((d) => d.text || d.reason || '').filter(Boolean).join(', ');
    const thumb = item.imagePath || an.capturePoints?.[0]?.frames?.[0]?.path || item.scenes?.[0]?.image || '';
    lines.push(`- [${item.id}] (${tierLabel} · ${(item.categories || []).join(', ')}) ${item.title || item.source}`);
    lines.push(`  · 적용 원리: ${takeText}`);
    if (discardText) lines.push(`  · 버릴 점(안전선): ${discardText}`);
    if (thumb) lines.push(`  · 참고 그림: ${thumb}`);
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
    const haystack = [
      it.id,
      it.title,
      it.intent,
      ...(it.categories || []),
      ...(an.principles || []),
      an.translation3060,
      it.tags?.take,
      ...full.flatMap((x) => [x?.title, x?.detail, x?.ourGap]),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    const score = tokens.length ? tokens.reduce((acc, tok) => (haystack.includes(tok) ? acc + 1 : acc), 0) : 1;
    if (tokens.length && score === 0) continue;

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
        discardPoints: (an.discardPoints || []).map((d) => d.text || d.reason || '').filter(Boolean),
        fullInsights: full,
        source: it.source || '',
        imagePath: it.imagePath || '',
      },
    });
  }

  scored.sort((a, b) => (b.score - a.score) || (b.readyRank - a.readyRank) || b.createdAt.localeCompare(a.createdAt));
  const items = scored.slice(0, maxItems).map((x) => x.entry);

  const indexMatches = KNOWLEDGE_SOURCE_INDEX.filter((s) => {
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
      if (it.discardPoints?.length) lines.push(`  · 안전선 버릴 점: ${it.discardPoints.join(' / ')}`);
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
