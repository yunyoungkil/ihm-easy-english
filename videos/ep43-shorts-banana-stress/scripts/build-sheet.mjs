// EP43 비교 시트(4판, 쇼츠) 조립 — 글은 모두 content.json(과 content.sheet)에서 읽는다.
// 합격 기준(시험 전에 고정): knowledge/decisions/2026-12-15-benchmark-test-criteria.md '3차 시험'
// 실행: node videos/ep43-shorts-banana-stress/scripts/build-sheet.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ID, IMG, HOOK, RAW, buildCuts } from './cuts.mjs';
import { SAFE } from './layout.mjs';

const repo = decodeURIComponent(new URL('../../../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, '');
const here = (f) => new URL('./' + f, import.meta.url);
const content = JSON.parse(fs.readFileSync(here('content.json'), 'utf8').replace(/^\uFEFF/, ''));
const s = content.sheet || {};
const { cuts, duration } = buildCuts();
const len = (i) => ((i + 1 < cuts.length ? cuts[i + 1].t : duration) - cuts[i].t).toFixed(1);

const KYOBON = 'dkRkLr7U9LM';
const BENCH = `public/reference/benchmark/${ID}`;

const titles = content.titles;
const thumbs = (content.thumbs || []).map((t) => `${IMG}/${t.file}`);
const blindPath = here('ep43-blind.json');
const blindReview = fs.existsSync(blindPath) ? JSON.parse(fs.readFileSync(blindPath, 'utf8').replace(/^\uFEFF/, '')) : undefined;

const benchmark = {
  discussion: '2026-12-15-plan-knowledge-drawer-stage-routing',
  criteriaFile: 'knowledge/decisions/2026-12-15-benchmark-test-criteria.md',
  stageIndex: 'knowledge/decisions/2026-12-15-benchmark-stage-index.md',
  kyobon: {
    videoId: KYOBON,
    ...s.benchmark.kyobon,
    why: s.kyobonWhy,
  },
  skeleton: s.benchmark.skeleton,
  gapSummary: s.gapSummary,
  cuts: (s.benchmark.cuts || []).map((c) => {
    const idx = Number(String(c.ourCut || '').replace(/^cut:/, ''));
    return { ...c, image: cuts[idx].image };
  }),
  emotionCurve: {
    kyobon: content.kyobonCurve,
    ours: cuts.map((c, i) => ({
      cut: i,
      sec: `${c.t}~${(i + 1 < cuts.length ? cuts[i + 1].t : duration).toFixed(1)}`,
      role: c.role,
      emotion: c.emotion,
    })),
    diff: content.curveDiff,
  },
  safeZone: {
    ...s.safeZone,
    covered: SAFE.overlay,
    ours: { hookTop: SAFE.hookTop, subtitleBottom: SAFE.subBottom, rightEdge: SAFE.rightEdge },
    checkImages: cuts.map((c) => `${BENCH}/safe-${path.basename(c.image)}`),
    result: s.safeZoneResult,
  },
  compareCurve: `${BENCH}/compare-curve.jpg`,
  compareCuts: `${BENCH}/compare-cuts.jpg`,
  compareNote: s.compareNote,
  remeasure: s.remeasure,
};

const recThumbId = String(s.aiRecommendation?.thumb || '').replace(/^thumb:/, '');

const oursByKey = {
  title: { text: content.rows.title, titles },
  thumbnail: {
    text: s.rows.thumbnail.oursText,
    images: thumbs,
    preview200: `${IMG}/raw/thumb-check-200px.jpg`,
  },
  opening: { text: content.rows.opening, images: [cuts[0].image] },
  flow: { text: content.rows.flow },
  visual: {
    text: content.rows.visual,
    images: cuts.map((c) => c.image),
    cutPlan: {
      durationSeconds: duration,
      rhythm: `총 ${cuts.length}컷 / ${duration}초 — ${cuts.map((_, i) => len(i)).join(' · ')}초. ${s.rhythm}`,
      hook: HOOK,
      hookWhy: s.hookWhy,
      cuts,
    },
  },
  reaction: { text: content.rows.reaction },
  ending: { text: content.rows.ending, images: [cuts[cuts.length - 1].image] },
  package: {
    text: s.rows.package.oursText,
    description: content.rows.description,
    tags: content.rows.tags,
    tagCheck: content.rows.tagCheck,
    pinnedComment: content.rows.pinnedComment,
  },
};

const ROW_ORDER = ['title', 'thumbnail', 'opening', 'flow', 'visual', 'reaction', 'ending', 'package'];
const META_FIELDS = ['origin', 'originReason', 'competitor', 'clickWhy', 'pairing', 'craft', 'eyeOrder', 'drawerRefs', 'why'];

const sheet = {
  schemaVersion: 4,
  episodeId: ID,
  sourceVideoId: KYOBON,
  createdAt: '2026-12-16',
  status: 'draft',
  format: 'SHORTS',
  topic: content.topic,
  audienceBridge: content.audienceBridge,
  seriesPremise: s.seriesPremise,
  trendRef: s.trendRef,
  ingredients: {
    narrationTone: s.narrationTone,
    targetLength: `약 ${duration}초(${cuts.length}컷: ${cuts.map((_, i) => len(i)).join(' · ')}초)`,
    publishSlot: s.publishSlot,
  },
  clipRights: { usesExternalClip: false },
  ...(blindReview ? { blindReview } : {}),
  selfCritique: s.selfCritique,
  aiRecommendation: {
    title: titles[s.aiRecommendation.title - 1],
    thumbnail: `${IMG}/thumb-${recThumbId}.jpg`,
    thumbnailLabel: s.aiRecommendation.thumbnailLabel,
    reason: s.aiRecommendation.reason,
    alternative: s.aiRecommendation.alternative,
  },
  testVariables: s.testVariables,
  glossary: s.glossary,
  references: s.references,
  rejected: s.rejected,
  benchmark,
  rows: ROW_ORDER.map((key) => {
    const meta = s.rows?.[key] || {};
    const row = { key };
    for (const field of META_FIELDS) {
      if (meta[field] !== undefined) row[field] = meta[field];
    }
    row.ours = oursByKey[key];
    return row;
  }),
  pending: s.pending,
  thumbnailPicks: [],
  titlePicks: [],
};

// 컷 데이터와 시트가 같은 원본인지 확인(대본·하단 띠가 어긋나면 멈춘다)
RAW.forEach((r, i) => {
  if (cuts[i].bottom.subtitle !== r.bottom) {
    throw new Error(`컷 ${i} 하단 띠가 cuts.mjs와 다르다`);
  }
});

const outPath = path.join(repo, 'data/youtube/transform-sheets', ID + '.json');
if (fs.existsSync(outPath)) {
  const prev = JSON.parse(fs.readFileSync(outPath, 'utf8').replace(/^\uFEFF/, ''));
  for (const k of ['status', 'approvedAt', 'approvedFingerprint', 'titlePicks', 'thumbnailPicks']) {
    if (prev[k] !== undefined) sheet[k] = prev[k];
  }
}
fs.writeFileSync(outPath, JSON.stringify(sheet, null, 2) + '\n');
console.log('sheet', ID, 'cuts', cuts.length, 'duration', duration, blindReview ? '(백지 눈 기록 있음)' : '(백지 눈 기록 없음)');
