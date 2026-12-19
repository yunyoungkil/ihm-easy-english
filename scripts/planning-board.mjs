// 통합 기획 리스트 엔진 (2026-12-10, 논의 2026-12-09-plan-unified-planning-list-tab):
// 유튜브(롱폼·쇼츠) + 가전 블로그 + 영어 블로그 + 커뮤니티 파생 체인을 한 번에 집계한다.
// 원칙:
//  1) 진행 상태는 시트 문구만 믿지 않고 가장 앞선 실제 증거 역순으로 자동 판정한다.
//  2) 없는 실측 숫자는 임의 값으로 채우지 않는다(null 유지 → 화면에서 '집계 중'·'기록 없음').
//  3) 쿠팡 수익 수치는 includeCoupang=true일 때 로컬 화면 읽기 전용으로만 넘기며, 절대 저장소 파일에 기록하지 않는다.
//  4) 대표님 우선순위·한 줄 메모는 data/planning-notes.json에만 가볍게 저장해 두 PC가 자동 공유한다.

import {existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {classifySheetProblems, loadSheets} from './transform-sheet.mjs';
import {RENDER_APPROVAL_FILE} from './render-approval.mjs';
import {buildPublishCalendar} from './publish-calendar.mjs';
import {loadAutoPicks} from './planning-auto-picks.mjs';

export const PLANNING_NOTES_REL = 'data/planning-notes.json';
export const PLANNING_PRIORITIES = Object.freeze(['urgent', 'focus', 'hold']);
export const PLANNING_STATES = Object.freeze(['approval', 'in_progress', 'scheduled', 'published', 'dropped']);

export const STATE_LABELS = Object.freeze({
  approval: '승인 대기',
  in_progress: '기획·제작 중',
  scheduled: '예약됨',
  published: '공개 완료',
  dropped: '보류·폐기',
});

export const PRIORITY_LABELS = Object.freeze({
  urgent: '🔥 최우선',
  focus: '⭐ 관심',
  hold: '⏸️ 보류',
});

const STATE_ORDER = {approval: 0, in_progress: 1, scheduled: 2, published: 3, dropped: 4};
const PRIORITY_ORDER = {urgent: 0, focus: 1, '': 2, hold: 3};
const NEXT_LONGFORM_TARGET = '2026-12-28';
const SETTLE_DAYS_AFTER_PUBLISH = 10; // allow-literal: 공개+10일 이후 7일 성과 확정 기준
const MIN_NEW_WORKFLOW_SAMPLE = 10; // allow-literal: 표본 부족(가설) 기준
const MEMO_MAX_CHARS = 300; // allow-literal: 대표님 한 줄 메모 상한
const RETENTION_TARGET_10S = 10; // allow-literal: 초반 10초 시청 유지 확인 기준
const RETENTION_TARGET_30S = 30; // allow-literal: 유튜브 인트로 30초 시청 유지 확인 기준
const RETENTION_HALF_RATIO = 0.5; // allow-literal: 영상 절반(50%) 시청 유지 지점
const RETENTION_END_RATIO = 1; // allow-literal: 영상 끝(100%) 시청 유지 지점
const RETENTION_RATIO_TOLERANCE = 0.02; // allow-literal: 1% 눈금 배열에서 절반·끝 지점 탐색 허용 오차
const CLARITY_SECTION_KIND_LABELS = Object.freeze({h2: '소제목', h3: '소제목', intro: '도입', summary: '요약', table: '비교표', faq: 'FAQ', nextRead: '이어 읽기', comments: '댓글', footer: '하단'});

function numOrNull(v) {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

function normalizeUrlKey(raw = '') {
  return String(raw || '').trim().replace(/\/+$/, '');
}

function calcCtrPct(clicks, impressions) {
  return typeof clicks === 'number' && Number.isFinite(clicks) && typeof impressions === 'number' && Number.isFinite(impressions) && impressions > 0
    ? Number(((clicks / impressions) * 100).toFixed(2))
    : null;
}

function estimateClicks(impressions, ctr) {
  if (typeof impressions !== 'number' || !Number.isFinite(impressions) || impressions <= 0) return null;
  if (typeof ctr !== 'number' || !Number.isFinite(ctr)) return null;
  return ctr === 0 ? 0 : Math.round((impressions * ctr) / 100);
}

/** 유튜브 시청 유지 곡선 원본(data/youtube/retention/<id>.json)을 기획 리스트·서랍용 핵심 눈금으로 요약한다. */
export function summarizeRetentionForBoard(raw) {
  if (!raw || raw.empty === true || !Array.isArray(raw.points) || raw.points.length < 2) return null;
  const durationSec = typeof raw.durationSeconds === 'number' && Number.isFinite(raw.durationSeconds) && raw.durationSeconds > 0
    ? raw.durationSeconds
    : null;
  const validPoints = raw.points.filter((p) => p && typeof p.ratio === 'number' && Number.isFinite(p.ratio));
  if (validPoints.length < 2) return null;

  const findNearest = (targetRatio) => {
    let best = validPoints[0];
    let bestDiff = Math.abs(best.ratio - targetRatio);
    for (let i = 1; i < validPoints.length; i += 1) {
      const diff = Math.abs(validPoints[i].ratio - targetRatio);
      if (diff < bestDiff) {
        best = validPoints[i];
        bestDiff = diff;
      }
    }
    return {best, bestDiff};
  };

  const pickAtSec = (targetSec) => {
    if (durationSec == null || durationSec < targetSec) return null;
    const {best} = findNearest(targetSec / durationSec);
    return {
      targetSec,
      sec: Math.round(best.ratio * durationSec),
      watchPct: typeof best.watch === 'number' && Number.isFinite(best.watch) ? Number((best.watch * 100).toFixed(1)) : null,
      relativeScore: typeof best.relative === 'number' && Number.isFinite(best.relative) ? Math.round(best.relative * 100) : null,
    };
  };

  const pickAtRatio = (targetRatio, fallbackWatch) => {
    const {best, bestDiff} = findNearest(targetRatio);
    if (bestDiff <= RETENTION_RATIO_TOLERANCE) {
      return {
        sec: durationSec != null ? Math.round(best.ratio * durationSec) : null,
        watchPct: typeof best.watch === 'number' && Number.isFinite(best.watch) ? Number((best.watch * 100).toFixed(1)) : null,
        relativeScore: typeof best.relative === 'number' && Number.isFinite(best.relative) ? Math.round(best.relative * 100) : null,
      };
    }
    if (typeof fallbackWatch === 'number' && Number.isFinite(fallbackWatch)) {
      return {
        sec: null,
        watchPct: Number((fallbackWatch * 100).toFixed(1)),
        relativeScore: null,
      };
    }
    return null;
  };

  const relVals = validPoints.map((p) => p.relative).filter((v) => typeof v === 'number' && Number.isFinite(v));
  const relativeAvgScore = relVals.length ? Math.round((relVals.reduce((a, b) => a + b, 0) / relVals.length) * 100) : null;
  const topDrops = Array.isArray(raw.drops)
    ? raw.drops
        .filter((d) => d && typeof d.fromSec === 'number' && Number.isFinite(d.fromSec) && typeof d.toSec === 'number' && Number.isFinite(d.toSec) && typeof d.drop === 'number' && Number.isFinite(d.drop))
        .slice(0, 3)
        .map((d) => ({
          fromSec: Number(d.fromSec.toFixed(1)),
          toSec: Number(d.toSec.toFixed(1)),
          dropPct: Number((d.drop * 100).toFixed(1)),
        }))
    : [];

  return {
    durationSec,
    startDate: raw.startDate || null,
    endDate: raw.endDate || null,
    relativeAvgScore,
    at10s: pickAtSec(RETENTION_TARGET_10S),
    at30s: pickAtSec(RETENTION_TARGET_30S),
    atHalf: pickAtRatio(RETENTION_HALF_RATIO, raw.watchAt?.half),
    atEnd: pickAtRatio(RETENTION_END_RATIO, raw.watchAt?.end),
    topDrops,
  };
}

function loadRetentionIndex(projectDir) {
  const dir = join(projectDir, 'data', 'youtube', 'retention');
  const map = new Map();
  if (!existsSync(dir)) return map;
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.json')) continue;
    const raw = readJsonSafe(join(dir, file));
    const vid = raw?.videoId || file.replace(/\.json$/, '');
    const summary = summarizeRetentionForBoard(raw);
    if (vid && summary) map.set(vid, summary);
  }
  return map;
}

/** 클래리티 글 1건(clarity-summary.json)을 기획 리스트·서랍용 읽기 지표로 요약한다. */
export function summarizeClarityPostForBoard(post) {
  if (!post || typeof post !== 'object') return null;
  const extractDev = (d) => {
    if (!d || typeof d !== 'object') return null;
    return {
      sessions: typeof d.sessions === 'number' && Number.isFinite(d.sessions) ? Math.round(d.sessions) : null,
      scrollDepthPct: typeof d.scrollDepth === 'number' && Number.isFinite(d.scrollDepth) ? Math.round(d.scrollDepth) : null,
      activeTimeSec: typeof d.activeTime === 'number' && Number.isFinite(d.activeTime) ? Math.round(d.activeTime) : null,
      reachText: d.reach?.text || null,
    };
  };
  const rawMob = post.devices?.mobile || null;
  const rawPc = post.devices?.pc || null;
  let devKey = null;
  let repDev = null;
  if (rawMob?.reach?.text && (rawMob.sessions || 0) > 0) {
    devKey = 'mobile';
    repDev = rawMob;
  } else if (rawPc?.reach?.text && (rawPc.sessions || 0) > 0) {
    devKey = 'pc';
    repDev = rawPc;
  } else if (rawMob?.reach?.text) {
    devKey = 'mobile';
    repDev = rawMob;
  } else if (rawPc?.reach?.text) {
    devKey = 'pc';
    repDev = rawPc;
  }
  const reachLabel = repDev?.reach?.text || null;
  let reachShort = reachLabel;
  if (repDev?.reach?.reached) {
    const r = repDev.reach.reached;
    const name = r.label || CLARITY_SECTION_KIND_LABELS[r.kind] || r.kind || '';
    reachShort = name ? `'${name}'까지 (${devKey === 'mobile' ? '휴대폰' : 'PC'})` : reachLabel;
  }
  return {
    sessions: typeof post.sessions === 'number' && Number.isFinite(post.sessions) ? post.sessions : null,
    activeTimeSec: typeof post.activeTime === 'number' && Number.isFinite(post.activeTime) ? Math.round(post.activeTime) : null,
    totalTimeSec: typeof post.totalTime === 'number' && Number.isFinite(post.totalTime) ? Math.round(post.totalTime) : null,
    scrollDepthPct: typeof post.scrollDepth === 'number' && Number.isFinite(post.scrollDepth) ? Math.round(post.scrollDepth) : null,
    quickbackPct: typeof post.quickbackPct === 'number' && Number.isFinite(post.quickbackPct) ? Math.round(post.quickbackPct) : null,
    reachLabel,
    reachShort,
    devices: {mobile: extractDev(rawMob), pc: extractDev(rawPc)},
    verdictState: post.verdict?.state || null,
    verdictReasons: Array.isArray(post.verdict?.reasons) ? post.verdict.reasons.slice(0, 3) : [],
  };
}

function readJsonSafe(filePath, fallback = null) {
  if (!filePath || !existsSync(filePath)) return fallback;
  try {
    return JSON.parse(readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function readTextSafe(filePath) {
  if (!filePath || !existsSync(filePath)) return null;
  try {
    const text = readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '').trim();
    return text || null;
  } catch {
    return null;
  }
}

function normText(s = '') {
  return String(s || '').toLowerCase().replace(/[^a-z0-9가-힣]+/g, ' ').trim();
}

function extractEpNumber(raw = '') {
  const m = String(raw || '').match(/\bep\s*0*(\d+)\b/i) || String(raw || '').match(/^ep0*(\d+)(?:[-_]|$)/i);
  return m ? Number(m[1]) : null;
}

function stripHtmlToPreview(html = '', maxChars = 560) {
  const plain = String(html || '')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.length > maxChars ? `${plain.slice(0, maxChars)}…` : plain;
}

function toIsoDate(raw = '') {
  const s = String(raw || '').trim();
  if (!s) return null;
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : null;
}

function addDaysIso(dateIso, days) {
  if (!dateIso) return null;
  const dt = new Date(`${dateIso}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return null;
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

function daysBetweenIso(fromDate, toDateIso) {
  if (!toDateIso) return null;
  const kstNow = new Date(fromDate.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  const a = new Date(`${kstNow}T00:00:00Z`).getTime();
  const b = new Date(`${toDateIso}T00:00:00Z`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.round((b - a) / (24 * 3600 * 1000));
}

function mapIndexState(coverageState = '') {
  const s = String(coverageState || '').trim();
  if (!s) return '집계 전';
  if (s.includes('색인이 생성되었습니다')) return '색인됨';
  if (s.includes('리디렉션 오류')) return '리디렉션 오류';
  if (s.includes('알려지지 않은 URL')) return '미등록';
  if (s.includes('색인이 생성되지 않음')) return '미색인';
  return s;
}

function summarizeTestVariables(testVariables) {
  if (!testVariables) return [];
  if (Array.isArray(testVariables)) {
    return testVariables.map((v) => {
      if (typeof v === 'string') return v.trim();
      if (v && typeof v === 'object') return [v.name || v.variable || v.key, v.value || v.change || v.hypothesis || v.detail].filter(Boolean).join(': ');
      return '';
    }).filter(Boolean);
  }
  if (typeof testVariables === 'object') {
    return Object.entries(testVariables)
      .map(([k, v]) => `${k}: ${typeof v === 'string' ? v : JSON.stringify(v)}`)
      .filter(Boolean);
  }
  return [String(testVariables)];
}

function summarizeDrawerRefs(sheet) {
  const raw = sheet?.designDrawerRefs || sheet?.drawerRefs || [];
  if (!Array.isArray(raw)) return [];
  return raw.map((r) => {
    if (typeof r === 'string') return {id: r, why: ''};
    if (r && typeof r === 'object') return {id: String(r.id || r.cardId || ''), why: String(r.why || r.reason || r.applied || '')};
    return null;
  }).filter((x) => x && x.id);
}

function summarizeBlindReview(br) {
  if (!br || typeof br !== 'object') return null;
  const verdict = br.verdict || (br.passed === true ? 'pass' : br.passed === false ? 'fail' : '');
  const summary = br.summary || br.overall || br.note || '';
  if (!verdict && !summary) return null;
  return [verdict ? `판정: ${verdict}` : '', summary].filter(Boolean).join(' · ');
}

function summarizeAiRecommendation(rec) {
  if (!rec || typeof rec !== 'object') return null;
  const title = rec.title || rec.pickedTitle || '';
  const reason = rec.reason || rec.why || '';
  if (!title && !reason) return null;
  return [title, reason].filter(Boolean).join(' — ');
}

function extractClickWhy(sheet) {
  const out = [];
  for (const row of Array.isArray(sheet?.rows) ? sheet.rows : []) {
    const cw = row?.clickWhy;
    if (!cw || typeof cw !== 'object') continue;
    const text = [cw.source || cw.from, cw.whyClicked || cw.why].filter(Boolean).join(': ');
    if (text) out.push(text);
  }
  return out.slice(0, 4);
}

/** 대표님 우선순위·한 줄 메모를 읽는다. 없거나 깨졌으면 빈 구조. */
export function loadPlanningNotes(projectDir) {
  const filePath = join(projectDir, PLANNING_NOTES_REL);
  const raw = readJsonSafe(filePath, null);
  const notes = raw && typeof raw.notes === 'object' && !Array.isArray(raw.notes) ? raw.notes : {};
  return {
    schemaVersion: 1,
    updatedAt: raw?.updatedAt || null,
    notes,
  };
}

/** 대표님 우선순위·한 줄 메모를 저장한다. 쿠팡 수익 등 민감 필드는 절대 받지 않는다. */
export function savePlanningNote(projectDir, {key, priority = '', memo = '', now = new Date()} = {}) {
  const cleanKey = String(key || '').trim();
  if (!cleanKey) throw new Error('기획 항목 열쇠(key)가 필요합니다.');
  const cleanPriority = String(priority || '').trim();
  if (cleanPriority && !PLANNING_PRIORITIES.includes(cleanPriority)) {
    throw new Error(`허용되지 않은 우선순위입니다: ${cleanPriority}`);
  }
  const cleanMemo = String(memo || '').replace(/\r?\n/g, ' ').trim().slice(0, MEMO_MAX_CHARS);
  const store = loadPlanningNotes(projectDir);
  const nextNotes = {...store.notes};
  const nowIso = (now instanceof Date ? now : new Date(now)).toISOString();

  if (!cleanPriority && !cleanMemo) {
    delete nextNotes[cleanKey];
  } else {
    nextNotes[cleanKey] = {
      priority: cleanPriority,
      memo: cleanMemo,
      updatedAt: nowIso,
    };
  }

  const nextStore = {
    schemaVersion: 1,
    updatedAt: nowIso,
    notes: nextNotes,
  };
  const filePath = join(projectDir, PLANNING_NOTES_REL);
  mkdirSync(dirname(filePath), {recursive: true});
  writeFileSync(filePath, `${JSON.stringify(nextStore, null, 2)}\n`, 'utf8');
  return nextNotes[cleanKey] || {priority: '', memo: '', updatedAt: nowIso};
}

/**
 * 실제 진행 증거 역순 판정:
 * 시트 파일 안에 'approved'로 멈춰 있더라도 실제 공개·예약·7일 정산 증거가 있으면 그 단계를 우선한다.
 */
export function resolveYoutubeStage({
  sheet = null,
  blockers = [],
  pitch = null,
  pkgStatus = null,
  catalogItem = null,
  ledgerRow = null,
  hasRenderApproval = false,
  afterPublishComplete = false,
} = {}) {
  if (ledgerRow?.results?.ready === true) {
    return {state: 'published', subStage: '7일 정산 완료'};
  }
  const catPrivacy = String(catalogItem?.privacyStatus || catalogItem?.status?.privacyStatus || '').toLowerCase();
  const pkgSt = String(pkgStatus?.status || '').toLowerCase();
  const sheetSt = String(sheet?.status || '').toLowerCase();
  if (ledgerRow || pkgSt === 'published' || catPrivacy === 'public' || sheetSt === 'published') {
    return {state: 'published', subStage: afterPublishComplete ? '공개·마무리 완료' : '공개됨(마무리 확인)'};
  }
  if (pkgSt === 'scheduled' || Boolean(pkgStatus?.scheduledFor || pkgStatus?.scheduledPublishAt) || catPrivacy === 'private') {
    return {state: 'scheduled', subStage: '업로드 예약됨'};
  }
  if (hasRenderApproval) {
    return {state: 'in_progress', subStage: '렌더 승인 완료'};
  }
  if (sheet && String(sheet.status || '').toLowerCase() === 'archived') {
    return {state: 'dropped', subStage: '시트 보관(비교 자료)'}; // 12/15 대표님: 실패한 시험 시트는 지우지 않고 보관
  }
  if (sheet && (String(sheet.status || '').toLowerCase() === 'approved' || Boolean(sheet.approvedAt))) {
    return {state: 'in_progress', subStage: '시트 승인 · 제작 중'};
  }
  if (sheet) {
    return {state: 'approval', subStage: blockers.length ? '시트 차단 수정 필요' : '시트 승인 대기'};
  }
  if (pitch && String(pitch.decision || '').toLowerCase() === 'killed') {
    return {state: 'dropped', subStage: '피치 보류·폐기'};
  }
  if (pitch) {
    return {state: 'in_progress', subStage: '피치 후보(시트 전)'};
  }
  return {state: 'in_progress', subStage: '기획 확인 필요'};
}

function loadUploadPackageStatuses(projectDir) {
  const pkgRoot = join(projectDir, 'output', 'upload-packages');
  const bySlug = new Map();
  const byVideoId = new Map();
  const pkgBySlug = new Map();
  const pkgByVideoId = new Map();
  if (!existsSync(pkgRoot)) return {bySlug, byVideoId, pkgBySlug, pkgByVideoId};
  for (const ent of readdirSync(pkgRoot, {withFileTypes: true})) {
    if (!ent.isDirectory()) continue;
    const slug = ent.name;
    const dir = join(pkgRoot, slug);
    const st = readJsonSafe(join(dir, 'status.json')) || readJsonSafe(join(dir, 'shorts-status.json')) || null;
    let files = [];
    try {
      files = readdirSync(dir);
    } catch {
      files = [];
    }
    const uploadPackage = {
      dir: slug,
      title: readTextSafe(join(dir, 'title.txt')),
      description: readTextSafe(join(dir, 'description.txt')),
      tags: readTextSafe(join(dir, 'tags.txt')),
      pinnedComment: readTextSafe(join(dir, 'pinned-comment.txt')),
      hasThumbnail: files.some((f) => /^thumbnail.*\.(jpg|jpeg|png)$/i.test(f)),
      status: st?.status || null,
      scheduledFor: st?.scheduledFor || st?.scheduledPublishAt || null,
    };
    pkgBySlug.set(slug, uploadPackage);
    if (st?.episodeId) pkgBySlug.set(st.episodeId, uploadPackage);
    if (st?.videoId) pkgByVideoId.set(st.videoId, uploadPackage);
    if (!st) continue;
    const meta = readJsonSafe(join(dir, 'metadata.json'));
    const entry = {
      slug,
      ...st,
      metaTitle: meta?.title || st.title || '',
    };
    bySlug.set(slug, entry);
    if (st.episodeId) bySlug.set(st.episodeId, entry);
    if (st.videoId) byVideoId.set(st.videoId, entry);
  }
  return {bySlug, byVideoId, pkgBySlug, pkgByVideoId};
}

const PITCH_GENERIC_TOKENS = new Set(['영어', '단어', '발음', '원어민', '왕초보', '3060', '읽기', '듣기', '표현', '문장', '가지', '이유', '쇼츠', '롱폼']);

function sheetFormatOf(sheet) {
  const slug = String(sheet?.episodeId || sheet?.sourceVideoId || '');
  return String(sheet?.format || '').toUpperCase() === 'SHORTS' || /shorts/i.test(slug) ? 'SHORTS' : 'LONGFORM';
}

function matchPitchToSheet(pitch, sheets) {
  const pFormat = String(pitch?.format || '').toUpperCase() === 'SHORTS' ? 'SHORTS' : 'LONGFORM';
  const pTopic = normText(pitch?.topic || '');
  const pId = normText(pitch?.id || '');
  if (!pTopic && !pId) return null;
  const pTokens = new Set(pTopic.split(' ').filter((w) => w.length >= 2 && !PITCH_GENERIC_TOKENS.has(w)));
  let best = null;
  let bestScore = 0;
  for (const s of sheets) {
    if (sheetFormatOf(s) !== pFormat) continue;
    const sSlug = normText(s.episodeId || '');
    const sTopic = normText(`${s.topic || ''} ${s.aiRecommendation?.title || ''}`);
    const pSlugCore = pId.replace(/^pitch \d+ \d+ \d+ (longform|shorts) /, '').trim();
    const sSlugCore = sSlug.replace(/^ep\d+\s+(?:shorts|longform|long)\s+/, '').replace(/^ep\d+\s+/, '').trim();
    if (pSlugCore && sSlugCore && (pSlugCore.includes(sSlugCore) || sSlugCore.includes(pSlugCore))) {
      return s;
    }
    let overlap = 0;
    for (const tok of pTokens) {
      if (sTopic.includes(tok)) overlap += 1;
    }
    if (overlap >= 3 && overlap > bestScore) {
      bestScore = overlap;
      best = s;
    }
  }
  return best;
}

function buildAfterPublishFlags({epNum, isShorts, pkgStatus, afterPublishDone}) {
  const prefix = epNum != null ? `EP${epNum}-${isShorts ? 'shorts' : 'long'}` : '';
  const postedByMap = prefix ? Boolean(afterPublishDone[`${prefix}:posted`] || afterPublishDone[`${prefix}:comment-posted`] || afterPublishDone[prefix]) : false;
  const pinnedByMap = prefix ? Boolean(afterPublishDone[`${prefix}:pinned`]) : false;
  const posted = Boolean(postedByMap || pkgStatus?.pinnedCommentId || pkgStatus?.pinnedCommentAt || pkgStatus?.pinnedCommentPending === false);
  const pinned = Boolean(pinnedByMap || (pkgStatus?.pinnedCommentPending === false && Boolean(pkgStatus?.pinnedCommentId)));
  const aiMarked = Boolean(pkgStatus?.containsSyntheticMedia === true);
  const playlistLinked = Boolean(pkgStatus?.playlistId || pkgStatus?.playlist);
  const subtitlesPublished = Boolean(pkgStatus?.subtitlesPublished === true);
  const hasExplicitPkgFlags = pkgStatus != null && (pkgStatus.containsSyntheticMedia !== undefined || pkgStatus.playlistId !== undefined || pkgStatus.playlist !== undefined);
  return {
    posted,
    pinned,
    aiMarked,
    playlistLinked,
    subtitlesPublished,
    complete: hasExplicitPkgFlags ? Boolean(posted && pinned && aiMarked && playlistLinked) : Boolean(posted && pinned),
  };
}

/** 유튜브·가전 블로그·영어 블로그·커뮤니티 파생 체인을 한 번에 집계한다. */
export function buildPlanningBoard(projectDir, {now = new Date(), includeCoupang = true} = {}) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const notesStore = loadPlanningNotes(projectDir);
  const sheetsDir = join(projectDir, 'data', 'youtube', 'transform-sheets');
  const allSheets = existsSync(sheetsDir) ? loadSheets(sheetsDir) : [];
  const drawerDoc = readJsonSafe(join(projectDir, 'data', 'youtube', 'design-drawer.json'), {items: []});
  const drawerItems = Array.isArray(drawerDoc) ? drawerDoc : (Array.isArray(drawerDoc?.items) ? drawerDoc.items : []);
  const pitchDoc = readJsonSafe(join(projectDir, 'data', 'youtube', 'pitch-log.json'), {pitches: []});
  const pitches = Array.isArray(pitchDoc?.pitches) ? pitchDoc.pitches : [];
  const ledgerDoc = readJsonSafe(join(projectDir, 'data', 'youtube', 'episode-ledger.json'), {rows: []});
  const ledgerRows = Array.isArray(ledgerDoc?.rows) ? ledgerDoc.rows : [];
  const catalogDoc = readJsonSafe(join(projectDir, 'data', 'youtube', 'catalog.json'), {videos: []});
  const catalogVideos = Array.isArray(catalogDoc) ? catalogDoc : (Array.isArray(catalogDoc?.videos) ? catalogDoc.videos : []);
  const afterPublishDone = readJsonSafe(join(projectDir, 'data', 'youtube', 'after-publish-done.json'), {}) || {};
  const abDoc = readJsonSafe(join(projectDir, 'data', 'youtube', 'studio-ab-tests.json'), {videos: {}}) || {};
  const abVideos = abDoc.videos && typeof abDoc.videos === 'object' ? abDoc.videos : {};
  const first7dDoc = readJsonSafe(join(projectDir, 'data', 'youtube', 'studio-first7d.json'), {videos: {}}) || {videos: {}};
  const first7dVideos = first7dDoc.videos && typeof first7dDoc.videos === 'object' ? first7dDoc.videos : {};
  const studioMetricsDoc = readJsonSafe(join(projectDir, 'data', 'youtube', 'studio-metrics.json'), {periods: {}}) || {periods: {}};
  const studio4wVideos = studioMetricsDoc.periods?.['4_weeks']?.videos || {};
  const studioQVideos = studioMetricsDoc.periods?.quarter?.videos || {};
  const retentionByVideoId = loadRetentionIndex(projectDir);
  const commDoc = readJsonSafe(join(projectDir, 'data', 'youtube', 'community-posts.json'), []) || [];
  const commPosts = Array.isArray(commDoc) ? commDoc : (Array.isArray(commDoc?.posts) ? commDoc.posts : (Array.isArray(commDoc?.items) ? commDoc.items : []));
  const pkgIndex = loadUploadPackageStatuses(projectDir);

  // Blogs
  const techQueue = readJsonSafe(join(projectDir, 'data', 'blog', 'tech-queue.json'), []) || [];
  const techPosts = readJsonSafe(join(projectDir, 'data', 'blog', 'tech-posts.json'), []) || [];
  const techSc = readJsonSafe(join(projectDir, 'data', 'blog', 'search-console.json'), {pages: []}) || {pages: []};
  const techPaused = readJsonSafe(join(projectDir, 'data', 'blog', 'tech-paused.json'), {paused: false}) || {paused: false};
  const naverTrends = readJsonSafe(join(projectDir, 'data', 'blog', 'naver-trends-cache.json'), {items: [], topRising: []}) || {};
  const topGaps = readJsonSafe(join(projectDir, 'data', 'blog', 'top-posts-gaps.json'), {topics: {}}) || {topics: {}};
  const engPosts = readJsonSafe(join(projectDir, 'data', 'blog', 'english-posts.json'), []) || [];
  const engSc = readJsonSafe(join(projectDir, 'data', 'blog', 'english-search-console.json'), {pages: []}) || {pages: []};
  const clarityDoc = readJsonSafe(join(projectDir, 'data', 'blog', 'clarity-summary.json'), {blogs: {}}) || {blogs: {}};

  // Indexes
  const ledgerByFolder = new Map();
  const ledgerByVideoId = new Map();
  let newWorkflowReadyCount = 0;
  for (const r of ledgerRows) {
    if (r?.folder && r.folder !== '기록 없음') ledgerByFolder.set(r.folder, r);
    if (r?.videoId) ledgerByVideoId.set(r.videoId, r);
    if (!r?.legacyPlan && r?.results?.ready === true) newWorkflowReadyCount += 1;
  }

  const catalogByVideoId = new Map();
  for (const v of catalogVideos) {
    if (v?.videoId) catalogByVideoId.set(v.videoId, v);
  }

  const commByVideoId = new Map();
  for (const c of commPosts) {
    const vid = c?.videoId || c?.relatedVideoId || c?.sourceVideoId;
    if (!vid) continue;
    if (!commByVideoId.has(vid)) commByVideoId.set(vid, []);
    commByVideoId.get(vid).push(c);
  }

  const engByVideoId = new Map();
  const engByTopicId = new Map();
  for (const ep of engPosts) {
    if (ep?.videoId) engByVideoId.set(ep.videoId, ep);
    if (ep?.topicId) engByTopicId.set(ep.topicId, ep);
  }

  const techScByTopic = new Map();
  const techScByUrl = new Map();
  for (const p of Array.isArray(techSc?.pages) ? techSc.pages : []) {
    if (p?.topicId) techScByTopic.set(p.topicId, p);
    if (p?.url) techScByUrl.set(p.url, p);
  }
  const engScByTopic = new Map();
  const engScByUrl = new Map();
  for (const p of Array.isArray(engSc?.pages) ? engSc.pages : []) {
    if (p?.topicId) engScByTopic.set(p.topicId, p);
    if (p?.url) engScByUrl.set(p.url, p);
  }
  const techClarityByTopic = new Map();
  const techClarityByUrl = new Map();
  for (const p of Array.isArray(clarityDoc?.blogs?.tech?.posts) ? clarityDoc.blogs.tech.posts : []) {
    if (p?.topicId) techClarityByTopic.set(p.topicId, p);
    if (p?.url) techClarityByUrl.set(normalizeUrlKey(p.url), p);
  }
  const engClarityByTopic = new Map();
  const engClarityByUrl = new Map();
  for (const p of Array.isArray(clarityDoc?.blogs?.english?.posts) ? clarityDoc.blogs.english.posts : []) {
    if (p?.topicId) engClarityByTopic.set(p.topicId, p);
    if (p?.url) engClarityByUrl.set(normalizeUrlKey(p.url), p);
  }

  const naverTrendByTopic = new Map();
  for (const it of [...(naverTrends?.items || []), ...(naverTrends?.topRising || [])]) {
    if (it?.topicId && !naverTrendByTopic.has(it.topicId)) naverTrendByTopic.set(it.topicId, it);
  }

  const techDraftsDir = join(projectDir, 'data', 'blog', 'drafts');
  const techDraftsByTopic = new Map();
  if (existsSync(techDraftsDir)) {
    for (const f of readdirSync(techDraftsDir).filter((x) => x.endsWith('.json'))) {
      const d = readJsonSafe(join(techDraftsDir, f));
      const tid = d?.topicId || f.replace(/\.json$/, '');
      if (d) techDraftsByTopic.set(tid, d);
    }
  }

  const engDraftsDir = join(projectDir, 'data', 'blog', 'english-drafts');
  const engDraftsByTopic = new Map();
  if (existsSync(engDraftsDir)) {
    for (const f of readdirSync(engDraftsDir).filter((x) => x.endsWith('.json'))) {
      const d = readJsonSafe(join(engDraftsDir, f));
      const tid = d?.topicId || f.replace(/\.json$/, '');
      if (d) engDraftsByTopic.set(tid, d);
    }
  }

  const items = [];
  const matchedPitchIds = new Set();
  const coveredVideoIds = new Set();
  const coveredSlugs = new Set();
  const shortsByEpNum = new Map();

  // Helper to build YouTube outcome object without ever fabricating numbers
  const buildYoutubeOutcome = (ledgerRow, videoId, isLegacy) => {
    const abRaw = videoId ? abVideos[videoId] : null;
    const abTest = abRaw ? {
      state: abRaw.state || 'unknown',
      headline: abRaw.report?.headline || abRaw.headline || '',
      outcome: abRaw.outcome || abRaw.report?.outcome || null,
      optionsCount: Array.isArray(abRaw.report?.options) ? abRaw.report.options.length : null,
    } : null;

    const pubDate = toIsoDate(ledgerRow?.published?.date || catalogByVideoId.get(videoId)?.publishedAt || '');
    const settleDueDate = pubDate ? addDaysIso(pubDate, SETTLE_DAYS_AFTER_PUBLISH) : null;
    const daysUntilSettle = settleDueDate ? daysBetweenIso(nowDate, settleDueDate) : null;
    const ready = ledgerRow?.results?.ready === true;

    let confidence = '집계 전';
    if (isLegacy) confidence = '구 기획(참고)';
    else if (ready) confidence = newWorkflowReadyCount < MIN_NEW_WORKFLOW_SAMPLE ? '가설(표본 부족)' : '확인됨';

    const rawSources = ledgerRow?.ingredients?.sourcesFromBrief;
    const sources = rawSources && typeof rawSources === 'object'
      ? {
          competitors: Array.isArray(rawSources.competitors)
            ? rawSources.competitors
                .map((c) => ({
                  channelTitle: c?.channelTitle || null,
                  sourceRatio: typeof c?.sourceRatio === 'number' ? c.sourceRatio : null,
                }))
                .filter((c) => c.channelTitle)
            : [],
          audience: typeof rawSources.audience === 'string' && rawSources.audience !== '기록 없음'
            ? rawSources.audience
            : null,
        }
      : null;

    const f7 = videoId ? first7dVideos[videoId] : null;
    const f7Usable = Boolean(f7 && f7.usable === true);
    const m4 = videoId ? studio4wVideos[videoId] : null;
    const mq = videoId ? studioQVideos[videoId] : null;
    const mRecent = m4 || mq || null;
    const recentPeriodLabel = m4 ? '최근 28일' : (mq ? '최근 90일' : null);
    const ret = videoId ? (retentionByVideoId.get(videoId) || null) : null;
    const catItem = videoId ? catalogByVideoId.get(videoId) : null;
    const durationSec = ret?.durationSec ?? numOrNull(mRecent?.durationSec) ?? numOrNull(catItem?.durationSeconds);
    const clicks7d = f7Usable ? numOrNull(f7.clicks) : null;
    const avgViewSec7d = numOrNull(ledgerRow?.results?.avgViewSec);

    const recent = mRecent
      ? {
          periodLabel: recentPeriodLabel,
          views: numOrNull(mRecent.views),
          impressions: numOrNull(mRecent.impressions),
          ctr: numOrNull(mRecent.ctrPercent),
          clicksEst: estimateClicks(numOrNull(mRecent.impressions), numOrNull(mRecent.ctrPercent)),
          avgViewSec: numOrNull(mRecent.avgViewDurationSec),
          avgViewPct: numOrNull(mRecent.avgViewPercent),
          stayedPct: numOrNull(mRecent.stayedToWatchPercent),
          subs: numOrNull(mRecent.subscribers),
          newViewers: numOrNull(mRecent.newViewers),
          returningViewers: numOrNull(mRecent.returningViewers),
        }
      : null;

    let display;
    if (ready) {
      const impressions = numOrNull(ledgerRow?.results?.impressions7d) ?? (f7Usable ? numOrNull(f7.impressions) : null);
      const ctr = numOrNull(ledgerRow?.results?.ctr7d) ?? (f7Usable ? numOrNull(f7.ctrPercent) : null);
      const clicksExact = clicks7d != null;
      const clicksEst = clicksExact ? null : estimateClicks(impressions, ctr);
      display = {
        periodLabel: '7일',
        isSettled: true,
        views: numOrNull(ledgerRow?.results?.views7d),
        impressions,
        clicks: clicks7d,
        clicksExact,
        clicksEst,
        ctr,
        avgViewSec: avgViewSec7d,
        avgViewPct: numOrNull(ledgerRow?.results?.avgViewPct),
        stayedPct: numOrNull(ledgerRow?.results?.stayedPct),
        subs: numOrNull(ledgerRow?.results?.subs7d),
        durationSec,
        newViewers: recent?.newViewers ?? null,
        returningViewers: recent?.returningViewers ?? null,
        viewersPeriodLabel: recent?.periodLabel ?? null,
      };
    } else if (recent) {
      display = {
        periodLabel: `${recent.periodLabel}(집계 중)`,
        isSettled: false,
        views: recent.views,
        impressions: recent.impressions,
        clicks: null,
        clicksExact: false,
        clicksEst: recent.clicksEst,
        ctr: recent.ctr,
        avgViewSec: recent.avgViewSec,
        avgViewPct: recent.avgViewPct,
        stayedPct: recent.stayedPct,
        subs: recent.subs,
        durationSec,
        newViewers: recent.newViewers,
        returningViewers: recent.returningViewers,
        viewersPeriodLabel: recent.periodLabel,
      };
    } else {
      display = {
        periodLabel: '집계 중',
        isSettled: false,
        views: null,
        impressions: null,
        clicks: null,
        clicksExact: false,
        clicksEst: null,
        ctr: null,
        avgViewSec: null,
        avgViewPct: null,
        stayedPct: null,
        subs: null,
        durationSec,
        newViewers: null,
        returningViewers: null,
        viewersPeriodLabel: null,
      };
    }

    return {
      videoId: videoId || null,
      ready,
      settleDueDate,
      daysUntilSettle,
      views7d: typeof ledgerRow?.results?.views7d === 'number' ? ledgerRow.results.views7d : null,
      impressions7d: typeof ledgerRow?.results?.impressions7d === 'number' ? ledgerRow.results.impressions7d : null,
      ctr7d: typeof ledgerRow?.results?.ctr7d === 'number' ? ledgerRow.results.ctr7d : null,
      avgViewSec: avgViewSec7d,
      avgViewPct: typeof ledgerRow?.results?.avgViewPct === 'number' ? ledgerRow.results.avgViewPct : null,
      stayedPct: typeof ledgerRow?.results?.stayedPct === 'number' ? ledgerRow.results.stayedPct : null,
      subs7d: typeof ledgerRow?.results?.subs7d === 'number' ? ledgerRow.results.subs7d : null,
      clicks7d,
      display,
      recent,
      retention: ret,
      unifiedVerdict: ledgerRow?.diagnosis?.unifiedVerdict || ledgerRow?.verdicts?.unified || null,
      bottleneck: ledgerRow?.diagnosis?.bottleneck || null,
      verdicts: ledgerRow?.verdicts ?? null,
      sources,
      confidence,
      abTest,
    };
  };

  // Pre-match each adopted pitch to its single best-matching sheet (same format, global best score)
  const pitchBySheetObj = new Map();
  for (const pitch of pitches) {
    if (String(pitch?.decision || '').toLowerCase() !== 'adopted') continue;
    const bestSheet = matchPitchToSheet(pitch, allSheets);
    if (bestSheet && !pitchBySheetObj.has(bestSheet)) {
      pitchBySheetObj.set(bestSheet, pitch);
      matchedPitchIds.add(pitch.id);
    }
  }

  // 1) Transform Sheets (new workflow YouTube items)
  for (const sheet of allSheets) {
    const sheetRouteId = String(sheet.episodeId || sheet.sourceVideoId || '').trim();
    if (!sheetRouteId) continue;

    const sheetPubVid = sheet.publishedVideoId || sheet.videoId || null;
    const pkgBySheet = pkgIndex.bySlug.get(sheetRouteId) || (sheetPubVid ? pkgIndex.byVideoId.get(sheetPubVid) : null) || null;
    const ledgerRow = ledgerByFolder.get(sheetRouteId)
      || (sheetPubVid ? ledgerByVideoId.get(sheetPubVid) : null)
      || (pkgBySheet?.videoId ? ledgerByVideoId.get(pkgBySheet.videoId) : null)
      || null;
    const slug = (ledgerRow?.folder && ledgerRow.folder !== '기록 없음') ? ledgerRow.folder : sheetRouteId;
    coveredSlugs.add(sheetRouteId);
    coveredSlugs.add(slug);

    const fmt = sheetFormatOf(sheet);
    const isShorts = fmt === 'SHORTS';
    const pkgStatus = pkgBySheet || pkgIndex.bySlug.get(slug) || null;
    const videoId = ledgerRow?.videoId || pkgStatus?.videoId || sheetPubVid || null;
    if (videoId) coveredVideoIds.add(videoId);
    const catalogItem = videoId ? catalogByVideoId.get(videoId) : null;
    const epNum = extractEpNumber(slug) ?? extractEpNumber(ledgerRow?.episode || '');

    const adoptedPitch = pitchBySheetObj.get(sheet) || null;

    const hasRenderApproval = existsSync(join(projectDir, 'videos', slug, RENDER_APPROVAL_FILE));
    const afterPublish = buildAfterPublishFlags({epNum, isShorts, pkgStatus, afterPublishDone});

    let blockers = [];
    let warnings = [];
    try {
      const classified = classifySheetProblems(sheet, {
        imageExists: (rel) => existsSync(join(sheetsDir, rel)),
        allSheets,
        drawer: {items: drawerItems},
      });
      blockers = Array.isArray(classified?.blockers) ? classified.blockers : [];
      warnings = Array.isArray(classified?.warnings) ? classified.warnings : [];
    } catch {
      blockers = [];
      warnings = [];
    }

    const stageInfo = resolveYoutubeStage({
      sheet,
      blockers,
      pitch: adoptedPitch,
      pkgStatus,
      catalogItem,
      ledgerRow,
      hasRenderApproval,
      afterPublishComplete: afterPublish.complete,
    });
    // Only surface sheet blockers on Layer 1 when not yet published/scheduled
    const activeBlockers = (stageInfo.state === 'approval' || stageInfo.state === 'in_progress') ? blockers : [];
    const testVars = summarizeTestVariables(sheet.testVariables);
    const title = ledgerRow?.title || pkgStatus?.title || pkgStatus?.metaTitle || sheet.aiRecommendation?.title || sheet.topic || slug;
    const coreLine = testVars[0] || sheet.audienceBridge || sheet.topic || '';
    const uploadPackage = pkgIndex.pkgBySlug.get(sheetRouteId)
      || pkgIndex.pkgBySlug.get(slug)
      || (videoId ? pkgIndex.pkgByVideoId.get(videoId) : null)
      || null;

    const item = {
      key: `yt:${slug}`,
      channel: isShorts ? 'youtube_shorts' : 'youtube_longform',
      channelLabel: isShorts ? '📱 쇼츠' : '🎬 롱폼',
      state: stageInfo.state,
      stateLabel: STATE_LABELS[stageInfo.state],
      subStage: stageInfo.subStage,
      isLegacy: false,
      code: epNum != null ? `EP${epNum}` : slug.slice(0, 12),
      slug,
      epNum,
      title,
      coreLine,
      blockers: activeBlockers,
      warnings,
      scheduledAt: pkgStatus?.scheduledFor || pkgStatus?.scheduledPublishAt || null,
      publishedAt: ledgerRow?.published?.date || toIsoDate(pkgStatus?.publishedAt || catalogItem?.publishedAt || '') || null,
      updatedAt: ledgerRow?.published?.date || pkgStatus?.scheduledFor || sheet.approvedAt || sheet.createdAt || null,
      derivatives: null,
      blogSignals: null,
      youtubeOutcome: buildYoutubeOutcome(ledgerRow, videoId, false),
      uploadPackage,
      gates: {
        sheetApproved: Boolean(sheet.status === 'approved' || sheet.approvedAt || stageInfo.state === 'scheduled' || stageInfo.state === 'published'),
        renderApproved: Boolean(hasRenderApproval || stageInfo.state === 'scheduled' || stageInfo.state === 'published'),
        uploadedOrScheduled: Boolean(stageInfo.state === 'scheduled' || stageInfo.state === 'published'),
        afterPublish,
      },
      ingredients: {
        topic: sheet.topic || '',
        audienceBridge: sheet.audienceBridge || adoptedPitch?.audienceBridge || '',
        seriesPremise: sheet.seriesPremise || adoptedPitch?.seriesPremise || '',
        testVariables: testVars,
        blindReview: summarizeBlindReview(sheet.blindReview),
        aiRecommendation: summarizeAiRecommendation(sheet.aiRecommendation),
        clickWhySummary: extractClickWhy(sheet),
        drawerRefs: summarizeDrawerRefs(sheet),
        pitchReason: adoptedPitch?.reason || null,
        archiveReason: typeof sheet.archiveReason === 'string' && sheet.archiveReason.trim() ? sheet.archiveReason.trim() : null,
        visualBeats: Array.isArray(adoptedPitch?.visualBeats) ? adoptedPitch.visualBeats : [],
      },
      links: {
        sheetUrl: `/transform-sheets/${encodeURIComponent(sheetRouteId)}`,
        youtubeUrl: videoId ? `https://youtu.be/${encodeURIComponent(videoId)}` : null,
        blogUrl: null,
      },
      ownerNote: notesStore.notes[`yt:${slug}`] || {priority: '', memo: '', updatedAt: null},
    };
    items.push(item);
    if (isShorts && epNum != null) shortsByEpNum.set(epNum, item);
  }

  // 2) Remaining Pitch Log entries (not already merged into a sheet)
  for (const pitch of pitches) {
    if (!pitch?.id || matchedPitchIds.has(pitch.id)) continue;
    const isShorts = String(pitch.format || '').toUpperCase() === 'SHORTS';
    const stageInfo = resolveYoutubeStage({pitch});
    const key = `pitch:${pitch.id}`;
    items.push({
      key,
      channel: isShorts ? 'youtube_shorts' : 'youtube_longform',
      channelLabel: isShorts ? '📱 쇼츠' : '🎬 롱폼',
      state: stageInfo.state,
      stateLabel: STATE_LABELS[stageInfo.state],
      subStage: stageInfo.subStage,
      isLegacy: false,
      code: '피치',
      slug: pitch.id,
      epNum: null,
      title: pitch.topic || pitch.id,
      coreLine: pitch.tldr || pitch.audienceBridge || pitch.reason || '',
      blockers: [],
      warnings: [],
      scheduledAt: null,
      publishedAt: null,
      updatedAt: pitch.date || null,
      derivatives: null,
      blogSignals: null,
      youtubeOutcome: null,
      uploadPackage: null,
      gates: {
        sheetApproved: false,
        renderApproved: false,
        uploadedOrScheduled: false,
        afterPublish: {posted: false, pinned: false, aiMarked: false, playlistLinked: false, subtitlesPublished: false, complete: false},
      },
      ingredients: {
        topic: pitch.topic || '',
        audienceBridge: pitch.audienceBridge || '',
        seriesPremise: pitch.seriesPremise || '',
        testVariables: [],
        blindReview: null,
        aiRecommendation: null,
        clickWhySummary: [],
        drawerRefs: [],
        pitchReason: pitch.reason || '',
        visualBeats: Array.isArray(pitch.visualBeats) ? pitch.visualBeats : [],
      },
      links: {sheetUrl: null, youtubeUrl: null, blogUrl: null},
      ownerNote: notesStore.notes[key] || {priority: '', memo: '', updatedAt: null},
    });
  }

  // 3) Published Ledger rows not covered by transform sheets (legacy 90 + EP30 etc.)
  for (const row of ledgerRows) {
    if (!row?.videoId || coveredVideoIds.has(row.videoId)) continue;
    const slug = row.folder && row.folder !== '기록 없음' ? row.folder : row.videoId;
    if (coveredSlugs.has(slug)) continue;
    coveredVideoIds.add(row.videoId);
    const isShorts = String(row.format || '').toUpperCase() === 'SHORTS';
    const epNum = extractEpNumber(row.episode || '') ?? extractEpNumber(slug);
    const pkgStatus = pkgIndex.byVideoId.get(row.videoId) || pkgIndex.bySlug.get(slug) || null;
    const afterPublish = buildAfterPublishFlags({epNum, isShorts, pkgStatus, afterPublishDone});
    const stageInfo = resolveYoutubeStage({ledgerRow: row, pkgStatus, afterPublishComplete: afterPublish.complete});
    const isLegacy = Boolean(row.legacyPlan === true);
    const key = `yt:${slug}`;
    const uploadPackage = (row.videoId ? pkgIndex.pkgByVideoId.get(row.videoId) : null)
      || pkgIndex.pkgBySlug.get(slug)
      || null;
    const item = {
      key,
      channel: isShorts ? 'youtube_shorts' : 'youtube_longform',
      channelLabel: isShorts ? '📱 쇼츠' : '🎬 롱폼',
      state: stageInfo.state,
      stateLabel: STATE_LABELS[stageInfo.state],
      subStage: stageInfo.subStage,
      isLegacy,
      code: epNum != null ? `EP${epNum}` : (isLegacy ? '구편' : 'YT'),
      slug,
      epNum,
      title: row.title || slug,
      coreLine: row.diagnosis?.bottleneck || (row.ingredients?.topic && row.ingredients.topic !== '기록 없음' ? row.ingredients.topic : ''),
      blockers: [],
      warnings: [],
      scheduledAt: null,
      publishedAt: row.published?.date || null,
      updatedAt: row.published?.date || null,
      derivatives: null,
      blogSignals: null,
      youtubeOutcome: buildYoutubeOutcome(row, row.videoId, isLegacy),
      uploadPackage,
      gates: {
        sheetApproved: !isLegacy,
        renderApproved: true,
        uploadedOrScheduled: true,
        afterPublish,
      },
      ingredients: {
        topic: row.ingredients?.topic && row.ingredients.topic !== '기록 없음' ? row.ingredients.topic : '',
        audienceBridge: '',
        seriesPremise: '',
        testVariables: row.ingredients?.testVariables && row.ingredients.testVariables !== '기록 없음'
          ? summarizeTestVariables(row.ingredients.testVariables)
          : [],
        blindReview: null,
        aiRecommendation: null,
        clickWhySummary: [],
        drawerRefs: Array.isArray(row.ingredients?.designDrawerRefs) ? row.ingredients.designDrawerRefs : [],
        pitchReason: null,
        visualBeats: [],
      },
      links: {
        sheetUrl: null,
        youtubeUrl: `https://youtu.be/${encodeURIComponent(row.videoId)}`,
        blogUrl: null,
      },
      ownerNote: notesStore.notes[key] || {priority: '', memo: '', updatedAt: null},
    };
    items.push(item);
    if (isShorts && epNum != null && !shortsByEpNum.has(epNum)) shortsByEpNum.set(epNum, item);
  }

  // Attach 3-way derivative chains to all YouTube Longform rows
  for (const item of items) {
    if (item.channel !== 'youtube_longform') continue;
    const vid = item.youtubeOutcome?.videoId || null;
    const pairedShort = item.epNum != null ? shortsByEpNum.get(item.epNum) || null : null;
    const engMatch = (vid && engByVideoId.get(vid)) || (item.slug && engByTopicId.get(item.slug)) || null;
    const commList = vid ? (commByVideoId.get(vid) || []) : [];
    const commFirst = commList[0] || null;

    const engStatusRaw = String(engMatch?.status || '').toLowerCase();
    const engSchedPast = Boolean(engMatch?.scheduledAt && !Number.isNaN(Date.parse(engMatch.scheduledAt)) && Date.parse(engMatch.scheduledAt) <= nowDate.getTime());
    const engStatus = !engMatch ? 'none'
      : engStatusRaw === 'live' || engStatusRaw === 'published' || (engStatusRaw === 'scheduled' && engSchedPast) ? 'published'
        : engStatusRaw === 'scheduled' ? 'scheduled'
          : engStatusRaw === 'candidate' ? 'candidate' : 'draft';
    const engScPage = engMatch ? (engScByTopic.get(engMatch.topicId) || engScByUrl.get(engMatch.url) || null) : null;

    const commStatusRaw = String(commFirst?.status || '').toLowerCase();
    const commStatus = !commFirst ? 'none'
      : commStatusRaw === 'posted' || commStatusRaw === 'published' ? 'posted'
        : commStatusRaw === 'scheduled' ? 'scheduled' : 'candidate';

    item.derivatives = {
      shorts: pairedShort
        ? {status: pairedShort.state, label: `${pairedShort.stateLabel}`, key: pairedShort.key, title: pairedShort.title}
        : {status: 'none', label: '없음', key: null, title: null},
      englishBlog: engMatch
        ? {
          status: engStatus,
          label: engStatus === 'published' ? '공개' : engStatus === 'scheduled' ? '예약' : engStatus === 'candidate' ? '후보 대기' : '초안',
          topicId: engMatch.topicId,
          url: engMatch.url || null,
          indexState: engScPage ? mapIndexState(engScPage.index?.coverageState) : null,
        }
        : {status: 'none', label: '미등록', topicId: null, url: null, indexState: null},
      communityQuiz: commFirst
        ? {
          status: commStatus,
          label: commStatus === 'posted' ? '게시' : commStatus === 'scheduled' ? '예약' : '후보',
          count: commList.length,
          id: commFirst.id || null,
        }
        : {status: 'none', label: '미등록', count: 0, id: null},
    };
  }

  // 4) Tech Blog (merge tech-posts + drafts + tech-queue by topicId)
  const techPostByTopic = new Map();
  for (const p of techPosts) {
    if (p?.topicId) techPostByTopic.set(p.topicId, p);
  }
  const techQueueByTopic = new Map();
  for (const q of techQueue) {
    if (q?.topicId) techQueueByTopic.set(q.topicId, q);
  }
  const allTechTopicIds = new Set([
    ...techQueueByTopic.keys(),
    ...techDraftsByTopic.keys(),
    ...techPostByTopic.keys(),
  ]);

  for (const topicId of allTechTopicIds) {
    const q = techQueueByTopic.get(topicId) || null;
    const d = techDraftsByTopic.get(topicId) || null;
    const p = techPostByTopic.get(topicId) || null;
    const sc = techScByTopic.get(topicId) || (p?.url ? techScByUrl.get(p.url) : null) || null;
    const trend = naverTrendByTopic.get(topicId) || null;
    const gapRec = topGaps?.topics?.[topicId] || null;
    const gapList = Array.isArray(gapRec?.gaps) ? gapRec.gaps : (Array.isArray(gapRec?.missingPoints) ? gapRec.missingPoints : []);

    const pSchedMs = p?.scheduledAt ? Date.parse(p.scheduledAt) : NaN;
    const pIsFutureSched = Boolean(p && !Number.isNaN(pSchedMs) && pSchedMs > nowDate.getTime());
    const pStRaw = String(p?.status || '').toLowerCase();
    let state = 'in_progress';
    let subStage = '기획 대기열';
    if (p) {
      if (pIsFutureSched || (pStRaw === 'scheduled' && !p.scheduledAt)) {
        state = 'scheduled';
        subStage = '발행 예약됨';
      } else {
        state = 'published';
        subStage = '발행 완료';
      }
    } else if (d) {
      state = 'in_progress';
      subStage = '초안 완료';
    }

    const indexRaw = sc?.index?.coverageState || '';
    const indexState = (state === 'published' && p) ? mapIndexState(indexRaw) : '집계 전';
    const blockers = [];
    const warnings = [];
    if (indexState === '리디렉션 오류') blockers.push('구글 색인 리디렉션 오류 — 확인 필요');
    // 멈춤은 아직 안 쓴 글만 막는다. 이미 예약된 글은 멈춰도 그대로 공개된다(12/15 검사 지적 1-2).
    if (techPaused?.paused === true && state === 'in_progress') blockers.push(`가전 블로그 무인 발행 멈춤(${techPaused.reason || '승인 대기'})`);
    if (state === 'published' && p && (indexState === '미색인' || indexState === '미등록')) warnings.push(`구글 ${indexState}`);

    const volTotal = typeof q?.searchVolume?.total === 'number' ? q.searchVolume.total : null;
    const seasonalLift = typeof trend?.seasonalLift === 'number' ? trend.seasonalLift : null;
    const cluster = p?.cluster || q?.cluster || trend?.cluster || '';
    const targetKeyword = q?.targetKeyword || trend?.targetKeyword || '';
    const coreParts = [
      targetKeyword ? `키워드: ${targetKeyword}` : '',
      volTotal != null ? `월 ${volTotal.toLocaleString('ko-KR')}` : '',
      seasonalLift != null ? `${trend?.upcomingMonth || ''}월 ${seasonalLift}배` : '',
      cluster || '',
    ].filter(Boolean);

    const sources = Array.isArray(p?.sources) ? p.sources : (Array.isArray(d?.sources) ? d.sources : (Array.isArray(q?.sourceHints) ? q.sourceHints : []));
    const techClarityMatch = techClarityByTopic.get(topicId) || (p?.url ? techClarityByUrl.get(normalizeUrlKey(p.url)) : null) || null;
    const key = `tech:${topicId}`;
    items.push({
      key,
      channel: 'blog_tech',
      channelLabel: '🔌 가전 블로그',
      state,
      stateLabel: STATE_LABELS[state],
      subStage,
      isLegacy: false,
      code: cluster.includes('휴대폰') ? '갈래A' : cluster.includes('가전') ? '갈래B' : '가전',
      slug: topicId,
      epNum: null,
      title: p?.title || d?.title || q?.title || topicId,
      coreLine: coreParts.join(' · ') || p?.description || d?.description || '',
      blockers,
      warnings,
      scheduledAt: p?.scheduledAt || null,
      publishedAt: state === 'published' ? (p?.date || null) : null,
      updatedAt: p?.scheduledAt || p?.date || q?.searchVolume?.checkedAt || null,
      derivatives: null,
      blogSignals: {
        cluster,
        kind: q?.kind || null,
        targetKeyword,
        searchVolumeTotal: volTotal,
        seasonalLift,
        upcomingMonth: trend?.upcomingMonth || null,
        gapsCount: gapList.length,
        gaps: gapList.slice(0, 5).map((g) => (typeof g === 'string' ? g : g?.point || g?.title || JSON.stringify(g))),
        sourcesCount: sources.length,
        sources: sources.slice(0, 8),
        indexState,
        indexRaw,
        impressions28d: typeof sc?.impressions === 'number' ? sc.impressions : null,
        clicks28d: typeof sc?.clicks === 'number' ? sc.clicks : null,
        ctr28d: calcCtrPct(sc?.clicks, sc?.impressions),
        position28d: typeof sc?.position === 'number' && Number.isFinite(sc.position) ? Number(sc.position.toFixed(1)) : null,
        clarity: summarizeClarityPostForBoard(techClarityMatch),
        hasDraft: Boolean(d),
        draftPreview: d ? stripHtmlToPreview(d.bodyHtml || d.description || '') : '',
        draftSteps: Array.isArray(d?.steps) ? d.steps.slice(0, 6) : [],
        liveUrl: p?.url || null,
      },
      youtubeOutcome: null,
      gates: null,
      ingredients: null,
      links: {
        sheetUrl: null,
        youtubeUrl: null,
        blogUrl: p?.url || null,
      },
      ownerNote: notesStore.notes[key] || {priority: '', memo: '', updatedAt: null},
    });
  }

  // 5) English Blog (english-posts.json + english-drafts + english-search-console)
  const allEngTopicIds = new Set([...engByTopicId.keys(), ...engDraftsByTopic.keys()]);
  for (const topicId of allEngTopicIds) {
    const ep = engByTopicId.get(topicId) || null;
    const d = engDraftsByTopic.get(topicId) || null;
    const sc = engScByTopic.get(topicId) || (ep?.url ? engScByUrl.get(ep.url) : null) || null;
    const stRaw = String(ep?.status || '').toLowerCase();
    const schedPast = Boolean(ep?.scheduledAt && !Number.isNaN(Date.parse(ep.scheduledAt)) && Date.parse(ep.scheduledAt) <= nowDate.getTime());
    let state = 'in_progress';
    let subStage = '글감 후보';
    if (stRaw === 'live' || stRaw === 'published' || (stRaw === 'scheduled' && schedPast)) {
      state = 'published';
      subStage = '발행 완료';
    } else if (stRaw === 'scheduled') {
      state = 'scheduled';
      subStage = '발행 예약됨';
    } else if (d) {
      state = 'in_progress';
      subStage = '초안 완료';
    } else if (stRaw === 'candidate') {
      state = 'in_progress';
      subStage = '롱폼 파생 후보';
    }

    const indexRaw = sc?.index?.coverageState || '';
    const indexState = (state === 'published' || sc) ? mapIndexState(indexRaw) : '집계 전';
    const blockers = indexState === '리디렉션 오류' ? ['구글 색인 리디렉션 오류 — 확인 필요'] : [];
    const warnings = (sc && (indexState === '미색인' || indexState === '미등록')) ? [`구글 ${indexState}`] : [];
    const linkedVid = ep?.videoId || null;
    const linkedCat = linkedVid ? catalogByVideoId.get(linkedVid) : null;
    const engClarityMatch = engClarityByTopic.get(topicId) || (ep?.url ? engClarityByUrl.get(normalizeUrlKey(ep.url)) : null) || null;
    const key = `eng:${topicId}`;
    items.push({
      key,
      channel: 'blog_english',
      channelLabel: '📘 영어 블로그',
      state,
      stateLabel: STATE_LABELS[state],
      subStage,
      isLegacy: false,
      code: extractEpNumber(topicId) != null ? `EP${extractEpNumber(topicId)}` : '영블',
      slug: topicId,
      epNum: extractEpNumber(topicId),
      title: ep?.title || d?.title || linkedCat?.title || topicId,
      coreLine: ep?.description || d?.description || (linkedVid ? `원본 유튜브(${linkedVid}) 파생 글` : ''),
      blockers,
      warnings,
      scheduledAt: ep?.scheduledAt || null,
      publishedAt: state === 'published' ? (ep?.date || null) : null,
      updatedAt: ep?.scheduledAt || ep?.date || null,
      derivatives: null,
      blogSignals: {
        cluster: '영어 발음·듣기',
        kind: 'youtube-followup',
        targetKeyword: '',
        searchVolumeTotal: null,
        seasonalLift: null,
        upcomingMonth: null,
        gapsCount: 0,
        gaps: [],
        sourcesCount: linkedVid ? 1 : 0,
        sources: linkedVid ? [`https://youtu.be/${linkedVid}`] : [],
        indexState,
        indexRaw,
        impressions28d: typeof sc?.impressions === 'number' ? sc.impressions : null,
        clicks28d: typeof sc?.clicks === 'number' ? sc.clicks : null,
        ctr28d: calcCtrPct(sc?.clicks, sc?.impressions),
        position28d: typeof sc?.position === 'number' && Number.isFinite(sc.position) ? Number(sc.position.toFixed(1)) : null,
        clarity: summarizeClarityPostForBoard(engClarityMatch),
        hasDraft: Boolean(d),
        draftPreview: d ? stripHtmlToPreview(d.bodyHtml || d.description || '') : '',
        draftSteps: Array.isArray(d?.steps) ? d.steps.slice(0, 6) : [],
        liveUrl: ep?.url || null,
      },
      youtubeOutcome: null,
      gates: null,
      ingredients: null,
      links: {
        sheetUrl: null,
        youtubeUrl: linkedVid ? `https://youtu.be/${encodeURIComponent(linkedVid)}` : null,
        blogUrl: ep?.url || null,
      },
      ownerNote: notesStore.notes[key] || {priority: '', memo: '', updatedAt: null},
    });
  }

  // Sort items: state priority → owner priority → newest date
  items.sort((a, b) => {
    if (a.isLegacy !== b.isLegacy) return a.isLegacy ? 1 : -1;
    const sa = STATE_ORDER[a.state] ?? 9;
    const sb = STATE_ORDER[b.state] ?? 9;
    if (sa !== sb) return sa - sb;
    const pa = PRIORITY_ORDER[a.ownerNote?.priority || ''] ?? 2;
    const pb = PRIORITY_ORDER[b.ownerNote?.priority || ''] ?? 2;
    if (pa !== pb) return pa - pb;
    const da = String(b.updatedAt || '');
    const db = String(a.updatedAt || '');
    return da.localeCompare(db);
  });

  const activeItems = items.filter((it) => !it.isLegacy);
  const legacyItems = items.filter((it) => it.isLegacy);

  // Top 4 Loop Signal cards (strictly from real data)
  const decisionItems = activeItems.filter((it) => it.state === 'approval' || it.blockers.length > 0);
  const outcomesDueItems = activeItems.filter((it) => {
    if (it.channel !== 'youtube_longform' && it.channel !== 'youtube_shorts') return false;
    const yo = it.youtubeOutcome;
    if (!yo) return false;
    const abRunning = yo.abTest?.state === 'running';
    const settleSoon = it.state === 'published' && !yo.ready && yo.daysUntilSettle != null && yo.daysUntilSettle <= 14;
    return abRunning || settleSoon;
  });
  const gapsAndIndexItems = activeItems.filter((it) => {
    const isEngCandidate = it.channel === 'blog_english' && it.subStage === '롱폼 파생 후보';
    const isBlogIndexIssue = (it.channel === 'blog_tech' || it.channel === 'blog_english')
      && ['리디렉션 오류', '미색인', '미등록'].includes(it.blogSignals?.indexState);
    const isLongformMissingEng = it.channel === 'youtube_longform' && it.state === 'published' && it.derivatives?.englishBlog?.status === 'candidate';
    return isEngCandidate || isBlogIndexIssue || isLongformMissingEng;
  });
  const readinessItems = activeItems.filter((it) => (
    (it.channel === 'blog_tech' && it.subStage === '기획 대기열')
    || (it.code === '피치' && it.state === 'in_progress')
    || (it.channel === 'youtube_longform' && (it.state === 'approval' || it.state === 'in_progress' || it.state === 'scheduled'))
  ));

  const readyDrawerCards = drawerItems.filter((d) => String(d?.status || '') === 'ready').length;
  const unusedDrawerCards = drawerItems.filter((d) => String(d?.status || '') === 'ready' && !(Array.isArray(d?.usedIn) && d.usedIn.length > 0)).length;

  const countsByState = {approval: 0, in_progress: 0, scheduled: 0, published: 0, dropped: 0};
  const countsByChannel = {youtube_longform: 0, youtube_shorts: 0, blog_tech: 0, blog_english: 0};
  for (const it of activeItems) {
    if (countsByState[it.state] != null) countsByState[it.state] += 1;
    if (countsByChannel[it.channel] != null) countsByChannel[it.channel] += 1;
  }

  let coupangLocalSummary = null;
  if (includeCoupang) {
    const cp = readJsonSafe(join(projectDir, 'output', 'blog', 'private', 'coupang-reports.json'), null);
    if (cp) {
      const totals = cp.blog?.totals || {};
      coupangLocalSummary = {
        localOnly: true,
        range: cp.range || null,
        collectedAt: cp.collectedAt || null,
        clicks: typeof totals.clicks === 'number' ? totals.clicks : null,
        orders: typeof totals.orders === 'number' ? totals.orders : null,
        commission: typeof totals.commission === 'number' ? totals.commission : null,
      };
    }
  }

  const planKeyByVideoId = new Map();
  for (const it of items) {
    const vid = it?.youtubeOutcome?.videoId;
    if (vid && !planKeyByVideoId.has(vid)) planKeyByVideoId.set(vid, it.key);
  }
  const calendar = buildPublishCalendar(projectDir, {now: nowDate, planKeyByVideoId});
  const rawAutoPicks = loadAutoPicks(projectDir);
  const autoPicks = rawAutoPicks && typeof rawAutoPicks === 'object'
    ? {
        ...rawAutoPicks,
        picks: (Array.isArray(rawAutoPicks.picks) ? rawAutoPicks.picks : []).map((p) => ({
          ...p,
          ownerNote: (p?.key && notesStore.notes[p.key]) || {priority: '', memo: '', updatedAt: null},
        })),
      }
    : null;

  return {
    generatedAt: nowDate.toISOString(),
    totalActive: activeItems.length,
    legacyCount: legacyItems.length,
    countsByState,
    countsByChannel,
    blogPaused: Boolean(techPaused?.paused === true),
    blogPausedReason: techPaused?.paused ? (techPaused.reason || '대표님 재개 승인 대기') : '',
    newWorkflowReadyCount,
    loopSignals: {
      decisions: {
        count: decisionItems.length + (techPaused?.paused ? 1 : 0),
        approvalCount: activeItems.filter((it) => it.state === 'approval').length,
        blockedCount: activeItems.filter((it) => it.blockers.length > 0).length,
        blogPaused: Boolean(techPaused?.paused === true),
        keys: decisionItems.map((it) => it.key),
      },
      outcomesDue: {
        count: outcomesDueItems.length,
        settlingSoonCount: outcomesDueItems.filter((it) => it.state === 'published' && !it.youtubeOutcome?.ready).length,
        abRunningCount: outcomesDueItems.filter((it) => it.youtubeOutcome?.abTest?.state === 'running').length,
        keys: outcomesDueItems.map((it) => it.key),
      },
      gapsAndIndex: {
        count: gapsAndIndexItems.length,
        englishCandidatesCount: activeItems.filter((it) => it.channel === 'blog_english' && it.subStage === '롱폼 파생 후보').length,
        blogIndexIssueCount: activeItems.filter((it) => (it.channel === 'blog_tech' || it.channel === 'blog_english') && ['리디렉션 오류', '미색인', '미등록'].includes(it.blogSignals?.indexState)).length,
        keys: gapsAndIndexItems.map((it) => it.key),
      },
      readiness: {
        count: readinessItems.length,
        nextLongformTarget: NEXT_LONGFORM_TARGET,
        readyDrawerCards,
        unusedDrawerCards,
        techQueueCount: activeItems.filter((it) => it.channel === 'blog_tech' && it.subStage === '기획 대기열').length,
        openPitchesCount: activeItems.filter((it) => it.code === '피치' && it.state === 'in_progress').length,
        keys: readinessItems.map((it) => it.key),
      },
    },
    coupangLocalSummary,
    calendar,
    autoPicks,
    items,
  };
}

/** 다음 기획 준비 자료(next-episode-input.md) 맨 위에 올릴 대표님 우선순위·메모 요약 */
export function summarizePlanningNotesForNextInput(projectDir, {now = new Date(), limit = 8} = {}) {
  const store = loadPlanningNotes(projectDir);
  const entries = Object.entries(store.notes || {}).filter(([, v]) => v && (v.priority || v.memo));
  if (!entries.length) return [];
  const board = buildPlanningBoard(projectDir, {now, includeCoupang: false});
  const byKey = new Map(board.items.map((it) => [it.key, it]));
  for (const p of Array.isArray(board.autoPicks?.picks) ? board.autoPicks.picks : []) {
    if (p?.key && !byKey.has(p.key)) {
      byKey.set(p.key, {
        key: p.key,
        channelLabel: p.channelLabel || 'AI 추천',
        title: p.title || p.topic || p.key,
        stateLabel: 'AI 추천 후보',
      });
    }
  }
  return entries
    .map(([key, note]) => {
      const item = byKey.get(key);
      return {
        key,
        channelLabel: item?.channelLabel || '기획',
        title: item?.title || key,
        stateLabel: item?.stateLabel || '',
        priority: note.priority || '',
        priorityLabel: PRIORITY_LABELS[note.priority] || '',
        memo: note.memo || '',
        updatedAt: note.updatedAt || null,
      };
    })
    .sort((a, b) => {
      const pa = PRIORITY_ORDER[a.priority] ?? 2;
      const pb = PRIORITY_ORDER[b.priority] ?? 2;
      if (pa !== pb) return pa - pb;
      return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
    })
    .slice(0, limit);
}
