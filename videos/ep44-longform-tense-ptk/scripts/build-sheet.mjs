// EP44 비교 시트(4판, 롱폼 · 밝은 종이 2D 도해) 조립 — 글은 모두 content.json(과 content.sheet)에서 읽는다.
// 실행: node videos/ep44-longform-tense-ptk/scripts/build-sheet.mjs
import fs from 'node:fs';
import path from 'node:path';
import { ID, IMG, RAW, buildCuts, mmss } from './cuts.mjs';

const repo = decodeURIComponent(new URL('../../../', import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1').replace(/\/$/, '');
const here = (f) => new URL('./' + f, import.meta.url);
const content = JSON.parse(fs.readFileSync(here('content.json'), 'utf8').replace(/^\uFEFF/, ''));
const s = content.sheet || {};
const { cuts, duration } = buildCuts();
const len = (i) => Math.round((i + 1 < cuts.length ? cuts[i + 1].t : duration) - cuts[i].t);

const KYOBON = content.kyobonId || 'p_7llCpMpC0';
const BENCH = `public/reference/benchmark/${ID}`;

const titles = content.titles;
const thumbs = (content.thumbs || []).map((t) => `${IMG}/${t.file}`);
const blindPath = here('ep44-blind.json');
const blindReview = fs.existsSync(blindPath)
  ? JSON.parse(fs.readFileSync(blindPath, 'utf8').replace(/^\uFEFF/, ''))
  : undefined;

function syncDescriptionChapters(desc, cutList) {
  const lines = String(desc || '').split('\n');
  let inToc = false;
  let idx = 0;
  return lines.map((line) => {
    if (line.trim() === '[시간별 목차]') {
      inToc = true;
      return line;
    }
    if (inToc) {
      if (/^\d+:\d{2}\s+/.test(line) && idx < cutList.length) {
        const updated = line.replace(/^\d+:\d{2}/, mmss(cutList[idx].t));
        idx += 1;
        return updated;
      }
      if (!line.trim()) inToc = false;
    }
    return line;
  }).join('\n');
}

const benchmark = {
  discussions: s.benchmark?.discussions || [],
  criteriaFile: 'knowledge/decisions/2026-12-15-benchmark-test-criteria.md',
  stageIndex: 'knowledge/decisions/2026-12-15-benchmark-stage-index.md',
  kyobon: {
    videoId: KYOBON,
    ...s.benchmark?.kyobon,
    why: s.kyobonWhy,
  },
  sixLayerMap: s.benchmark?.sixLayerMap || [],
  gapSummary: s.gapSummary,
  cuts: (s.benchmark?.cuts || []).map((c) => {
    const idx = Number(String(c.ourCut || '').replace(/^cut:/, ''));
    if (!cuts[idx]) throw new Error(`benchmark.cuts 매핑 오류: ${c.ourCut}`);
    return { ...c, image: cuts[idx].image };
  }),
  emotionCurve: {
    kyobon: content.kyobonCurve,
    ours: cuts.map((c, i) => ({
      cut: i,
      sec: `${mmss(c.t)}~${mmss(i + 1 < cuts.length ? cuts[i + 1].t : duration)}`,
      role: c.role,
      emotion: c.emotion,
    })),
    diff: content.curveDiff,
  },
  compareCuts: `${BENCH}/compare-cuts.jpg`,
  compare6Layer: `${BENCH}/compare-6layer.jpg`,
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
      rhythm: `총 ${cuts.length}컷 / ${mmss(duration)}(${duration}초) — ${cuts.map((_, i) => len(i)).join(' · ')}초. ${s.rhythm}`,
      cuts,
    },
  },
  reaction: { text: content.rows.reaction },
  ending: { text: content.rows.ending, images: [cuts[cuts.length - 1].image] },
  package: {
    text: s.rows.package.oursText,
    description: syncDescriptionChapters(content.rows.description, cuts),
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
  format: 'LONGFORM',
  topic: content.topic,
  audienceBridge: content.audienceBridge,
  seriesPremise: s.seriesPremise,
  trendRef: s.trendRef,
  ingredients: {
    narrationTone: s.narrationTone,
    targetLength: `약 ${mmss(duration)}(${cuts.length}컷: ${cuts.map((_, i) => len(i)).join(' · ')}초)`,
    publishSlot: s.publishSlot,
  },
  clipRights: { usesExternalClip: false },
  ...(blindReview ? { blindReview } : {}),
  selfCritique: s.selfCritique,
  aiRecommendation: {
    title: titles[(s.aiRecommendation?.title || 1) - 1],
    thumbnail: `${IMG}/thumb-${recThumbId}.jpg`,
    thumbnailLabel: s.aiRecommendation?.thumbnailLabel,
    reason: s.aiRecommendation?.reason,
    alternative: s.aiRecommendation?.alternative,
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
    if (key === 'package' && !row.why && meta.originReason) {
      row.why = meta.originReason;
    }
    row.ours = oursByKey[key];
    return row;
  }),
  pending: s.pending,
  thumbnailPicks: [],
  titlePicks: [],
};

// 컷 데이터와 시트 원본 정합성 확인
RAW.forEach((r, i) => {
  if (cuts[i].image !== `${IMG}/cuts/${r.id}.jpg`) {
    throw new Error(`컷 ${i} 이미지 경로가 cuts.mjs와 다르다`);
  }
});

const outPath = path.join(repo, 'data/youtube/transform-sheets', `${ID}.json`);
fs.mkdirSync(path.dirname(outPath), { recursive: true });
if (fs.existsSync(outPath)) {
  const prev = JSON.parse(fs.readFileSync(outPath, 'utf8').replace(/^\uFEFF/, ''));
  for (const k of ['status', 'approvedAt', 'approvedFingerprint', 'titlePicks', 'thumbnailPicks']) {
    if (prev[k] !== undefined) sheet[k] = prev[k];
  }
}
fs.writeFileSync(outPath, JSON.stringify(sheet, null, 2) + '\n', 'utf8');
console.log('sheet', ID, 'cuts', cuts.length, 'duration', duration, blindReview ? '(백지 눈 기록 있음)' : '(백지 눈 기록 없음)');
