// 성적 장부(2026-12-06, 1묶음): 공개한 영상 한 편 = 한 줄.
// "넣은 재료" · "공개 후 7일 결과" · "판정(두 가지)과 이유"를 같은 칸으로 나란히 두어, 잘된 영상과 안 된 영상을 비교할 수 있게 한다.
//
// 원칙
//  - 이미 있는 파일에서만 채운다. 찾을 수 없는 칸은 짐작하지 않고 '기록 없음'(NO_RECORD)으로 둔다. 숫자 칸은 null(화면에서 기록 없음으로 보인다).
//  - 판정은 지금 두 가지가 따로 있다: 기획 성적표(planning-outcome.mjs, 같은 형식 평소의 1.5배 기준)와 2축 자동 판정(outcome-feedback.mjs, 조회×시청 지속).
//    이 장부는 둘을 하나로 합치지 않고 나란히 적고, 한쪽은 "통했다", 다른 쪽은 "아니다"라고 하면 disagree 표시만 한다(합치는 일은 다음 묶음).
//  - 숫자 계산은 기존 코드를 다시 쓴다(metricsFromFirst7d·stayedObservation·parsePlanningSources·loadEpisodeOutcomes). 성과 숫자를 손으로 적거나 빈 값을 숫자로 대신하지 않는다.
//
// 결과 파일: data/youtube/episode-ledger.json (바뀐 것이 생성 시각뿐이면 다시 쓰지 않는다)
import {existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadEpisodeOutcomes} from './planning-outcome.mjs';
import {metricsFromFirst7d} from './sheet-outcomes.mjs';
import {stayedObservation} from './baseline.mjs';
import {extractSheetDrawerRefs, syncDrawerOutcomes} from './design-drawer.mjs';
import {loadSheets, sheetIdOf} from './transform-sheet.mjs';
import {buildPairMaps, readPackageVideoIds} from './shorts-pairing.mjs';
import {linkViewsBetween} from './shorts-link-traffic.mjs';

const PAIR_DAY_MS = 86400000; // allow-literal: 1일 밀리초(24*60*60*1000)
const PAIR_LINK_WINDOW_DAYS = 13; // allow-literal: 공개일 포함 14일 창(0일~+13일)

export const NO_RECORD = '기록 없음';
export const LEDGER_FILE = join('data', 'youtube', 'episode-ledger.json');
export const HOOK_SECONDS = 8; // allow-literal: '첫 훅'으로 보는 앞부분 길이(초). 실제로 말한 것만 옮긴다

/**
 * 제목 방식(3묶음, 2026-12-06): 제목에서 기계적으로 읽을 수 있는 것만. 해시태그는 빼고 센다. 좋다/나쁘다는 판단하지 않는다.
 */
export function titleShapeOf(title) {
  const t = String(title || '').replace(/#\S+/g, '').trim();
  if (!t) return NO_RECORD;
  return {question: /[?？]/.test(t), number: /\d/.test(t), quote: /['"‘’“”]/.test(t), chars: [...t].length};
}

/** 받아쓰기 낱말 [{word, from}] → 앞 HOOK_SECONDS초에 실제로 말한 글 */
export function hookFromWords(words, maxSec = HOOK_SECONDS) {
  const list = (Array.isArray(words) ? words : []).filter((w) => w && typeof w.word === 'string' && Number(w.from) < maxSec);
  return list.length ? list.map((w) => w.word.trim()).join(' ').replace(/\s+/g, ' ').trim() : '';
}

/** 자막(srt) → 앞 HOOK_SECONDS초 안에 시작한 자막 줄 */
export function hookFromSrt(text, maxSec = HOOK_SECONDS) {
  const out = [];
  for (const block of String(text || '').replace(/\r/g, '').split(/\n\s*\n/)) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    const ti = lines.findIndex((l) => l.includes('-->'));
    if (ti < 0) continue;
    const m = /^(\d+):(\d+):(\d+)[,.](\d+)/.exec(lines[ti]);
    if (!m) continue;
    const start = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4]) / 1000; // allow-literal: 시·분 → 초
    if (start >= maxSec) break;
    out.push(lines.slice(ti + 1).join(' '));
  }
  return out.join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * 영상 폴더에서 첫 훅을 읽는다(3묶음): 롱폼은 실제 녹음 받아쓰기(assets/voice/*.words.json 첫 파일), 쇼츠는 한글 자막(subtitles/subtitles-ko.srt).
 * 둘 다 없으면 null(장부에는 기록 없음). 대본 초안은 실제와 다를 수 있어 쓰지 않는다.
 */
export function readHook(projectDir, folder) {
  if (!folder) return null;
  const base = join(projectDir, 'videos', folder);
  const voiceDir = join(base, 'assets', 'voice');
  if (existsSync(voiceDir)) {
    const first = readdirSync(voiceDir).filter((f) => f.endsWith('.words.json')).sort()[0];
    if (first) {
      try {
        const text = hookFromWords(JSON.parse(readFileSync(join(voiceDir, first), 'utf8')));
        if (text) return {text, source: `videos/${folder}/assets/voice/${first}`};
      } catch { /* 깨진 파일은 다음 자료로 */ }
    }
  }
  const srt = join(base, 'subtitles', 'subtitles-ko.srt');
  if (existsSync(srt)) {
    const text = hookFromSrt(readFileSync(srt, 'utf8'));
    if (text) return {text, source: `videos/${folder}/subtitles/subtitles-ko.srt`};
  }
  return null;
}

const KST_OFFSET_MS = 9 * 60 * 60 * 1000; // allow-literal: 한국 표준시는 UTC보다 9시간 빠르다
const WHY_MAX_CHARS = 200; // allow-literal: 시트 근거 설명을 장부에 담는 길이 상한
const REASON_LINES = 3; // allow-literal: REVIEW.md "실제" 절에서 이유로 가져오는 줄 수(대표님 결정)
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

// 기획 성적표 판정 이름(next-episode-input.mjs의 VERDICT와 같은 말)
const PLANNING_LABEL = {worked: '통함', neutral: '보통', failed: '안 통함', hold: '보류', pending: '집계 전'};
// 2축 자동 판정에서 "잘 통했다"로 보는 분류(outcome-feedback.mjs의 category). 판정을 내리지 않은 분류는 아래 UNJUDGED.
const TWO_AXIS_HIT = new Set(['true_winner', 'superstar_harvest']);
const TWO_AXIS_UNJUDGED = new Set(['record_only', 'pending']);
const PLANNING_JUDGED = new Set(['worked', 'neutral', 'failed']);

const numOrNull = (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));
const round1 = (n) => Math.round(n * 10) / 10;
const text = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const firstText = (...values) => {
  for (const v of values) { const t = text(v); if (t) return t; }
  return NO_RECORD;
};

/** 공개 시각(UTC ISO)을 한국 시간 날짜·요일·시각으로 바꾼다. */
export function kstParts(publishedAt) {
  const ms = Date.parse(publishedAt);
  if (!Number.isFinite(ms)) return {date: NO_RECORD, weekday: NO_RECORD, time: NO_RECORD};
  const d = new Date(ms + KST_OFFSET_MS);
  const pad = (n) => String(n).padStart(2, '0');
  return {
    date: `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`,
    weekday: WEEKDAYS[d.getUTCDay()],
    time: `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`,
  };
}

/**
 * REVIEW.md의 "## 실제" 절에서 앞 3줄(빈 줄·자리표시 줄 제외)을 이유로 꺼낸다.
 * "(미기록)"·"*(공개 7일 후 …)*"처럼 괄호로만 된 줄과 "측정 전"은 아직 안 채웠다는 표시라 건너뛴다. 남는 줄이 없으면 NO_RECORD.
 */
export function extractReviewReason(markdown) {
  if (!markdown) return NO_RECORD;
  const lines = String(markdown).replace(/^﻿/, '').split(/\r?\n/);
  const isPlaceholder = (line) => /^\*?\(.*\)\*?$/.test(line) || /미기록/.test(line) || /^측정 전$/.test(line);
  // 이유는 "## 판정" 절을 먼저 본다(2026-12-06 메인 대조: "## 실제" 절은 숫자 줄이라 결과 칸과 겹치고 첫 줄이 긴 출처 줄이었다).
  // 판정 절이 없으면 "## 실제" 절에서 출처 줄을 빼고 가져온다.
  const pick = (heading) => {
    for (let i = 0; i < lines.length; i += 1) {
      if (!heading.test(lines[i])) continue;
      const picked = [];
      for (const raw of lines.slice(i + 1)) {
        if (/^#{1,2}\s/.test(raw)) break;
        const line = raw.trim().replace(/^[-*]\s+/, '').trim();
        if (!line || isPlaceholder(line) || /^출처[:：]/.test(line)) continue;
        picked.push(line);
        if (picked.length >= REASON_LINES) break;
      }
      if (picked.length) return picked.join('\n');
    }
    return null;
  };
  return pick(/^##\s+판정/) || pick(/^##\s+실제/) || NO_RECORD;
}

/**
 * 영상 폴더 이름(videos/<폴더>)마다 비교 시트를 찾아 묶는다.
 * 1) BRIEF.md "비교 시트:" 줄이 가리키는 id(시트 episodeId, 또는 옛 시트의 sourceVideoId — 한 시트만 쓸 때만) 2) 폴더 이름이 시트 episodeId와 같을 때.
 */
export function resolveSheetsByFolder({episodes = [], sheets = []}) {
  const byId = new Map();
  const sourceCounts = new Map();
  for (const s of sheets) {
    const sid = sheetIdOf(s);
    if (!sid) continue;
    byId.set(sid, s);
    if (s.sourceVideoId) sourceCounts.set(s.sourceVideoId, (sourceCounts.get(s.sourceVideoId) || 0) + 1);
  }
  const sourceAlias = new Map();
  for (const s of sheets) {
    const sid = sheetIdOf(s);
    if (sid && s.sourceVideoId && s.sourceVideoId !== sid && sourceCounts.get(s.sourceVideoId) === 1 && !byId.has(s.sourceVideoId)) {
      sourceAlias.set(s.sourceVideoId, s);
    }
  }
  const out = {};
  for (const ep of episodes) {
    if (!ep?.slug) continue;
    const raw = ep.sources?.transformSheet;
    const sheet = (raw && (byId.get(raw) || sourceAlias.get(raw))) || byId.get(ep.slug) || null;
    if (sheet) out[ep.slug] = sheet;
  }
  return out;
}

const truncate = (s, max) => (s.length > max ? `${s.slice(0, max - 1)}…` : s);

/** 비교 시트 8행 → {행 이름: {origin, why}}. 행이 없으면 NO_RECORD. */
function sheetRowsOf(sheet) {
  if (!Array.isArray(sheet?.rows) || !sheet.rows.length) return NO_RECORD;
  const out = {};
  for (const r of sheet.rows) {
    if (!text(r?.key)) continue;
    const why = text(r.originReason);
    out[r.key] = {origin: firstText(r.origin), why: why ? truncate(why, WHY_MAX_CHARS) : NO_RECORD};
  }
  return Object.keys(out).length ? out : NO_RECORD;
}

function testVariablesOf(sheet) {
  if (!Array.isArray(sheet?.testVariables) || !sheet.testVariables.length) return NO_RECORD;
  return sheet.testVariables.map((v) => ({variable: firstText(v?.variable), hypothesis: firstText(v?.hypothesis)}));
}

/** BRIEF.md "기획 근거" 절(parsePlanningSources 결과) → 장부 칸. 절이 없으면 NO_RECORD. */
function sourcesOf(sources) {
  if (!sources) return NO_RECORD;
  const competitors = (sources.competitors || []).map((c) => ({channelTitle: c.channelTitle, videoId: c.videoId, sourceRatio: c.sourceRatio ?? null}));
  const audience = firstText(sources.audience);
  const track = firstText(sources.track);
  // 절은 있어도 경쟁 영상·시청자 고민·형식이 하나도 읽히지 않으면 재료 기록이 아니다.
  if (!competitors.length && audience === NO_RECORD && track === NO_RECORD) return NO_RECORD;
  return {competitors, audience, track};
}

/** 7일 결과 칸. 값이 없으면 null(짐작해 채우지 않는다). */
function resultsOf({video, studio, lifetimeVideo, views7dRow, stayed}) {
  // lifetime에 첫 7일 값이 없어도 스튜디오 노출·클릭률을 받을 수 있게 빈 객체를 넘긴다(없는 칸은 null로 남는다).
  const m = metricsFromFirst7d(lifetimeVideo?.first7d ?? {}, studio ?? null, stayed ?? null);
  // 조회수는 기획 성적표가 쓰는 views-7d.json을 먼저 본다(두 판정과 같은 숫자). 없으면 전체 기간 파일의 첫 7일 값.
  const views7d = numOrNull(views7dRow?.views7d) ?? numOrNull(m.views7d);
  const avgViewSec = numOrNull(m.watchSeconds7d);
  const duration = numOrNull(video.durationSeconds);
  return {
    ready: views7d !== null,
    views7d,
    impressions7d: numOrNull(m.impressions7d),
    ctr7d: numOrNull(m.ctr7d),
    avgViewSec,
    // 첫 7일 평균 시청 시간 ÷ 영상 길이(outcome-feedback.mjs가 롱폼 시청 지속에 쓰는 계산과 같다)
    avgViewPct: avgViewSec !== null && duration !== null && duration > 0 ? round1((avgViewSec / duration) * 100) : null, // allow-literal: 비율을 %로 바꾸는 100
    stayedPct: numOrNull(m.stayedToWatch),
    subs7d: numOrNull(m.subs7d),
  };
}

/** 두 판정이 엇갈리는지: 둘 다 판정을 냈고 한쪽만 "통했다"일 때만 true. 한쪽이 기록 없음·보류·집계 전이면 의견이 없는 것이라 false. */
export function judgeDisagree(planningVerdict, twoAxisCategory) {
  if (!PLANNING_JUDGED.has(planningVerdict)) return false;
  if (!twoAxisCategory || TWO_AXIS_UNJUDGED.has(twoAxisCategory)) return false;
  return (planningVerdict === 'worked') !== TWO_AXIS_HIT.has(twoAxisCategory);
}

/**
 * 장부를 만든다(순수 함수, 파일을 읽지 않는다).
 * @param catalogVideos 카탈로그 영상 목록
 * @param episodes loadEpisodeOutcomes 결과(slug·videoId·sources·verdict·reason)
 * @param sheetsByEpisode 영상 폴더 이름 → 비교 시트(resolveSheetsByFolder)
 * @param first7d studio-first7d.json의 videos (영상별 노출·클릭률)
 * @param lifetime video-lifetime.json의 videos
 * @param views7d views-7d.json의 videos
 * @param twoAxisByEpisode pillar1-keywords.json outcomeFeedback.byEpisode (배열 또는 객체)
 * @param reviewTextByFolder 영상 폴더 이름 → REVIEW.md 본문
 * @param stayedByVideo 쇼츠 영상별 계속 시청함 관측값({value, ...})
 */
export function buildEpisodeLedger({
  catalogVideos = [], episodes = [], sheetsByEpisode = {}, first7d = {}, lifetime = {}, views7d = {},
  twoAxisByEpisode = {}, reviewTextByFolder = {}, stayedByVideo = {}, hooksByFolder = {}, now = new Date(),
  pairMaps = {longByShort: new Map(), shortsByLong: new Map(), openLoopByShort: new Map()},
  relatedDone = {},
  shortsLinkTraffic = {},
  packages = [],
}) {
  const episodeByVideo = new Map(episodes.filter((e) => e?.videoId).map((e) => [e.videoId, e]));
  const twoAxisList = Array.isArray(twoAxisByEpisode) ? twoAxisByEpisode : Object.values(twoAxisByEpisode || {});
  const twoAxisByVideo = new Map(twoAxisList.filter((t) => t?.videoId).map((t) => [t.videoId, t]));
  const packagesByVideoId = new Map((packages || []).filter((p) => p?.videoId).map((p) => [p.videoId, p]));
  const trafficVideos = shortsLinkTraffic?.videos || shortsLinkTraffic || {};

  const live = catalogVideos
    .filter((v) => v?.videoId && v.publishedAt && v.privacyStatus === 'public' && Date.parse(v.publishedAt) <= now.getTime())
    .sort((a, b) => String(a.publishedAt).localeCompare(String(b.publishedAt)));

  const rows = live.map((video) => {
    const ep = episodeByVideo.get(video.videoId) || null;
    const folder = ep?.slug || null;
    const sheet = folder ? sheetsByEpisode[folder] || null : null;
    const axis = twoAxisByVideo.get(video.videoId) || null;
    const published = kstParts(video.publishedAt);
    const folderNum = folder ? (folder.match(/^ep(\d+)/i) || [])[1] : null;
    const axisNum = axis?.label ? (String(axis.label).match(/^EP(\d+)/i) || [])[1] : null;
    const episodeNum = folderNum || axisNum || null;

    const planning = ep && ep.verdict
      ? {label: PLANNING_LABEL[ep.verdict] || firstText(ep.verdict), verdict: ep.verdict, why: firstText(ep.reason)}
      : NO_RECORD;
    const twoAxis = axis && axis.category ? {category: axis.category, label: firstText(axis.categoryLabel)} : NO_RECORD;

    return {
      videoId: video.videoId,
      episode: episodeNum ? `EP${Number(episodeNum)}` : NO_RECORD,
      folder: folder || NO_RECORD,
      format: firstText(video.format, ep?.format),
      title: firstText(video.title),
      published,
      ingredients: {
        topic: firstText(sheet?.topic, ep?.sources?.topic, axis?.topic),
        sourcesFromBrief: sourcesOf(ep?.sources),
        sheetRows: sheetRowsOf(sheet),
        testVariables: testVariablesOf(sheet),
        lengthSec: numOrNull(video.durationSeconds) ?? NO_RECORD,
        narrationTone: firstText(sheet?.ingredients?.narrationTone), // 시트 ingredients(2026-12-06 이후 시트)에 적은 말투만. 없으면 짐작하지 않는다.
        publishSlot: published.weekday === NO_RECORD ? NO_RECORD : `${published.weekday} ${published.time}`,
        // 3묶음(2026-12-06): 옛 영상도 남아 있는 파일에서 읽을 수 있는 칸만
        hook: (folder && hooksByFolder[folder]) || NO_RECORD,
        titleShape: titleShapeOf(video.title),
        thumbnail: firstText(video.thumbnail),
        designDrawerRefs: sheet && extractSheetDrawerRefs(sheet).length ? extractSheetDrawerRefs(sheet) : NO_RECORD,
      },
      results: resultsOf({
        video,
        studio: first7d[video.videoId] ?? null,
        lifetimeVideo: lifetime[video.videoId] ?? null,
        views7dRow: views7d[video.videoId] ?? null,
        stayed: video.format === 'SHORTS' ? stayedByVideo[video.videoId] ?? null : null,
      }),
      verdicts: {
        planning,
        twoAxis,
        disagree: judgeDisagree(ep?.verdict, axis?.category),
      },
      pair: (() => {
        if (video.format === 'SHORTS') {
          const longId = pairMaps?.longByShort?.get?.(video.videoId) || null;
          const openLoop = pairMaps?.openLoopByShort?.get?.(video.videoId) || NO_RECORD;
          const pkg = packagesByVideoId.get(video.videoId) || null;
          const epKeyNum = pkg?.ep || (episodeNum ? String(Number(episodeNum)) : null);
          const relatedKey = epKeyNum ? `EP${epKeyNum}-shorts:related` : null;
          const related = !longId ? '짝 없음' : (relatedKey && relatedDone?.[relatedKey] ? '연결됨' : '안 됨');
          let longformLinkViews14d = '측정 전';
          if (longId && video.publishedAt) {
            const pubDay = new Date(Date.parse(video.publishedAt)).toISOString().slice(0, 10);
            const endDay = new Date(Date.parse(`${pubDay}T00:00:00Z`) + PAIR_LINK_WINDOW_DAYS * PAIR_DAY_MS).toISOString().slice(0, 10);
            const views = linkViewsBetween(trafficVideos[longId], pubDay, endDay);
            if (views !== null) longformLinkViews14d = views;
          }
          return {role: 'shorts', longform: longId || NO_RECORD, openLoop, related, longformLinkViews14d};
        }
        const shorts = [...(pairMaps?.shortsByLong?.get?.(video.videoId) || [])];
        const entry = trafficVideos[video.videoId];
        const shortsLinkViewsTotal = entry && typeof entry.total === 'number' ? entry.total : '측정 전';
        return {role: 'longform', shorts, shortsLinkViewsTotal};
      })(),
      reason: folder ? extractReviewReason(reviewTextByFolder[folder]) : NO_RECORD,
    };
  });

  const stageDiag = diagnoseLedgerStages(rows);
  const diagByVideo = new Map(stageDiag.rows.map((d) => [d.videoId, d]));
  for (const row of rows) {
    const d = diagByVideo.get(row.videoId) || null;
    row.legacyPlan = !hasIngredients(row);
    row.diagnosis = d
      ? {
          unifiedVerdict: d.unifiedVerdict,
          bottleneck: d.bottleneck,
          lowSample: d.lowSample,
          legacyPlan: d.legacyPlan,
          confidence: d.confidence,
          stages: d.stages,
        }
      : {
          unifiedVerdict: '집계 전',
          bottleneck: '7일 성적 집계 전',
          lowSample: true,
          legacyPlan: row.legacyPlan,
          confidence: '집계 전',
          stages: null,
        };
    row.verdicts.unified = row.diagnosis.unifiedVerdict;
  }

  return {
    generatedAt: now.toISOString(),
    note: '공개한 영상 한 편 = 한 줄. 넣은 재료(비교 시트·기획 근거·디자인 서랍), 공개 후 7일 결과, 공식 4축 단계별 진단(롱폼: 노출·클릭률·시청비율·구독 / 쇼츠: 조회·초반 훅·시청비율·구독)과 구 기획 분리 꼬리표를 기록한다. 찾을 수 없는 칸은 "기록 없음"이고 짐작으로 채우지 않는다. 매일 새벽 루프가 만든다(손으로 고치지 않는다).',
    stageBaselines: stageDiag.baselines,
    ingredientComparison: buildIngredientComparison(rows),
    rows,
  };
}

/** 한 줄이라도 재료(비교 시트·시험 변수·기획 근거·디자인 서랍)가 적혀 있는지 */
export const hasIngredients = (row) => (row?.ingredients?.sheetRows !== undefined && row.ingredients.sheetRows !== NO_RECORD)
  || (row?.ingredients?.testVariables !== undefined && row.ingredients.testVariables !== NO_RECORD)
  || (row?.ingredients?.sourcesFromBrief !== undefined && row.ingredients.sourcesFromBrief !== NO_RECORD)
  || (Array.isArray(row?.ingredients?.designDrawerRefs) && row.ingredients.designDrawerRefs.length > 0);

export function summarizeLedger(rows) {
  const counts = {
    videos: rows.length,
    withIngredients: rows.filter(hasIngredients).length,
    withResults: rows.filter((r) => r.results.ready).length,
    disagree: rows.filter((r) => r.verdicts.disagree).length,
  };
  return {...counts, line: `성적 장부: 공개 영상 ${counts.videos}편 · 재료 기록 있음 ${counts.withIngredients}편 · 7일 결과 있음 ${counts.withResults}편 · 판정 엇갈림 ${counts.disagree}편`};
}

const readJson = (path, fallback) => {
  try { return JSON.parse(readFileSync(path, 'utf8').replace(/^﻿/, '')); } catch { return fallback; }
};

/** 파일을 읽어 장부를 만들고 data/youtube/episode-ledger.json에 쓴다. 생성 시각만 달라졌으면 다시 쓰지 않는다. */
export function loadAndWriteEpisodeLedger(projectDir, now = new Date()) {
  const dataDir = join(projectDir, 'data', 'youtube');
  const catalog = readJson(join(dataDir, 'catalog.json'), {videos: []});
  const catalogVideos = Array.isArray(catalog?.videos) ? catalog.videos : (Array.isArray(catalog) ? catalog : []);
  const episodes = loadEpisodeOutcomes(projectDir, now);
  const sheetsByEpisode = resolveSheetsByFolder({episodes, sheets: loadSheets(join(dataDir, 'transform-sheets'))});
  const first7d = readJson(join(dataDir, 'studio-first7d.json'), {videos: {}}).videos || {};
  const lifetime = readJson(join(dataDir, 'video-lifetime.json'), {videos: {}}).videos || {};
  const views7d = readJson(join(dataDir, 'views-7d.json'), {videos: {}}).videos || {};
  const twoAxisByEpisode = readJson(join(projectDir, 'data', 'keywords', 'pillar1-keywords.json'), {})?.outcomeFeedback?.byEpisode || {};
  const baselines = readJson(join(dataDir, 'baselines.json'), null);
  const studioMetrics = readJson(join(dataDir, 'studio-metrics.json'), null);

  const reviewTextByFolder = {};
  for (const ep of episodes) {
    const path = join(projectDir, 'videos', ep.slug, 'REVIEW.md');
    if (existsSync(path)) reviewTextByFolder[ep.slug] = readFileSync(path, 'utf8');
  }

  // 쇼츠 계속 시청함: 기준선 파일에 고정해 둔 값이 있으면 그것, 없으면 지금 스튜디오 기간 표에서 쓸 수 있는 값(sheet-outcomes.mjs와 같은 순서).
  const stayedByVideo = {};
  const frozen = baselines?.formats?.SHORTS?.stayedToWatchObserved || {};
  for (const v of catalogVideos.filter((x) => x?.format === 'SHORTS' && x.videoId)) {
    const obs = frozen[v.videoId] ?? stayedObservation({videoId: v.videoId, publishedAt: v.publishedAt}, studioMetrics);
    if (obs) stayedByVideo[v.videoId] = obs;
  }

  const hooksByFolder = {};
  for (const ep of episodes) {
    const hook = ep?.slug ? readHook(projectDir, ep.slug) : null;
    if (hook) hooksByFolder[ep.slug] = hook;
  }

  const afterPublishDone = readJson(join(dataDir, 'after-publish-done.json'), {});
  const shortsLinkTraffic = readJson(join(dataDir, 'shorts-link-traffic.json'), {videos: {}}).videos || {};
  const packages = readPackageVideoIds(projectDir);
  const pairMaps = buildPairMaps({dir: projectDir, packages, catalog: catalogVideos});

  const ledger = buildEpisodeLedger({
    catalogVideos, episodes, sheetsByEpisode, first7d, lifetime, views7d, twoAxisByEpisode,
    reviewTextByFolder, stayedByVideo, hooksByFolder, now,
    pairMaps, relatedDone: afterPublishDone, shortsLinkTraffic, packages,
  });
  const path = join(projectDir, LEDGER_FILE);
  const prev = readJson(path, null);
  const body = (l) => JSON.stringify({...l, generatedAt: null});
  const changed = !prev || body(prev) !== body(ledger);
  if (changed) writeFileSync(path, `${JSON.stringify(ledger, null, 2)}\n`);
  syncDrawerOutcomes(projectDir, ledger.rows);
  const syncedPatterns = syncSuccessPatternsFromLedger(projectDir, ledger.rows, now);
  const summary = summarizeLedger(ledger.rows);
  return {...summary, wrote: changed, patternsAdded: syncedPatterns.added.length, file: LEDGER_FILE.replace(/\\/g, '/')};
}

export const STAGE_DIAGNOSIS_DRAFT_FILE = join('knowledge', 'audits', 'episode-stage-diagnosis-draft.md');
export const REMIX_GUIDANCE_RULES = Object.freeze([
  '① 잘한 단계의 원리만 유지한다(겉모양 조각 짜깁기 금지).',
  '② 막힌 단계 딱 1~2개만 다른 잘된 편·디자인 서랍 원리로 교체 시험한다(비교 시트 "무엇을 시험하나"에 1줄 명시).',
  '③ 소표본 및 구 기획(알맹이 없음)은 믹싱 근거에서 제외한다.',
  '④ 같은 형식 2편 이상 같은 방향이면 확인, 2편 연속 부진한 재료는 쉰다.',
]);
const STAGE_MIN_SAMPLE = Object.freeze({LONGFORM: 10, SHORTS: 100}); // allow-literal: 소표본 방향만 참고 기준
const STAGE_HIGH_FACTOR = 1.15; // allow-literal: 평소값 대비 +15% 이상을 '위'로 판정
const STAGE_LOW_FACTOR = 0.85; // allow-literal: 평소값 대비 -15% 미만을 '아래'로 판정
const STAGE_MIN_POOL = 3; // allow-literal: 형식별 평소값 계산 최소 표본 수

function computeRealMedian(values = []) {
  const nums = values.filter((v) => typeof v === 'number' && Number.isFinite(v)).sort((a, b) => a - b);
  if (nums.length < STAGE_MIN_POOL) return null;
  const mid = Math.floor(nums.length / 2);
  const raw = nums.length % 2 === 1 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
  return round1(raw);
}

function gradeVsMedian(val, med) {
  if (val === null || val === undefined || !Number.isFinite(Number(val)) || med === null || med <= 0) return NO_RECORD;
  const n = Number(val);
  if (n >= med * STAGE_HIGH_FACTOR) return '위';
  if (n < med * STAGE_LOW_FACTOR) return '아래';
  return '보통';
}

/**
 * 4묶음 공식 '4축 단계별 진단'(2026-12-09 확정 · 쇼츠/롱폼 4축 분리):
 * - 롱폼 4축: ① 노출(impressions7d) ② 클릭률(ctr7d) ③ 평균 시청비율(avgViewPct) ④ 구독(subs7d)
 * - 쇼츠 4축: ① 쇼츠 조회수(views7d) ② 초반 훅(stayedPct·계속 시청함) ③ 평균 시청비율(avgViewPct) ④ 구독(subs7d)
 * - 비교 시트·재료 기록이 없는 옛 편은 legacyPlan: true(구 기획 참고용)로 분리한다.
 */
export function diagnoseLedgerStages(rows = []) {
  const readyRows = (Array.isArray(rows) ? rows : []).filter((r) => r?.results?.ready);
  const baselines = {};

  for (const fmt of ['LONGFORM', 'SHORTS']) {
    const minSample = STAGE_MIN_SAMPLE[fmt];
    const pool = readyRows.filter((r) => r.format === fmt && numOrNull(r.results?.views7d) !== null && Number(r.results.views7d) >= minSample);
    const retentionVals = pool.map((r) => (
      fmt === 'SHORTS'
        ? numOrNull(r.results?.avgViewPct)
        : (numOrNull(r.results?.avgViewPct) ?? numOrNull(r.results?.avgViewSec))
    ));
    baselines[fmt] = {
      sampleN: pool.length,
      minSample,
      views7d: computeRealMedian(pool.map((r) => numOrNull(r.results?.views7d))),
      impressions7d: computeRealMedian(pool.map((r) => numOrNull(r.results?.impressions7d))),
      ctr7d: computeRealMedian(pool.map((r) => numOrNull(r.results?.ctr7d))),
      stayedPct: fmt === 'SHORTS' ? computeRealMedian(pool.map((r) => numOrNull(r.results?.stayedPct))) : null,
      retention: computeRealMedian(retentionVals),
      retentionLabel: '평균 시청비율(%)',
    };
  }

  const diagnosed = readyRows.map((row) => {
    const fmt = row.format === 'SHORTS' ? 'SHORTS' : 'LONGFORM';
    const base = baselines[fmt];
    const res = row.results || {};
    const views7d = numOrNull(res.views7d);
    const lowSample = views7d === null || views7d < base.minSample;
    const legacyPlan = !hasIngredients(row);
    const subs7d = numOrNull(res.subs7d);
    const subGrade = subs7d === null ? NO_RECORD : (subs7d >= 1 ? '반응 있음' : '0명');

    let impGrade;
    let ctrGrade;
    let retGrade;
    let retVal;
    let bottleneck = '보통 또는 일부 지표 부족(지표별 참고)';
    let unifiedVerdict = '보통';

    if (fmt === 'SHORTS') {
      const stayedVal = numOrNull(res.stayedPct);
      retVal = numOrNull(res.avgViewPct);
      impGrade = gradeVsMedian(views7d, base.views7d);
      ctrGrade = gradeVsMedian(stayedVal, base.stayedPct);
      retGrade = gradeVsMedian(retVal, base.retention);

      if (lowSample) {
        bottleneck = '표본 작음 — 방향만 참고(단정 금지)';
        unifiedVerdict = '표본 작음';
      } else if (ctrGrade === '아래' && (retGrade === '위' || retGrade === '보통')) {
        bottleneck = '내용은 붙잡음 → 초반 2초 훅(안 넘김) 개선 우선';
        unifiedVerdict = '일부 막힘';
      } else if (ctrGrade === '위' && retGrade === '아래') {
        bottleneck = '초반 훅 대비 이탈 빠름 → 중반 전개·호흡 맞춤 필요';
        unifiedVerdict = '일부 막힘';
      } else if ((ctrGrade === '위' || ctrGrade === '보통' || ctrGrade === NO_RECORD) && (retGrade === '위' || retGrade === '보통') && impGrade === '아래') {
        bottleneck = '반응은 좋으나 확산 부족 → 주제·검색/확산 점검';
        unifiedVerdict = '일부 막힘';
      } else if (impGrade !== '아래' && ctrGrade !== '아래' && retGrade !== '아래' && (impGrade === '위' || ctrGrade === '위' || retGrade === '위' || subGrade === '반응 있음')) {
        bottleneck = '전반 양호(재현 후보)';
        unifiedVerdict = '전반 양호';
      } else if (impGrade === '아래' && (ctrGrade === '아래' || ctrGrade === NO_RECORD) && retGrade === '아래') {
        bottleneck = '소재·훅·전개 전반 재검토';
        unifiedVerdict = '재검토';
      }
    } else {
      retVal = numOrNull(res.avgViewPct) ?? numOrNull(res.avgViewSec);
      impGrade = gradeVsMedian(numOrNull(res.impressions7d), base.impressions7d);
      ctrGrade = gradeVsMedian(numOrNull(res.ctr7d), base.ctr7d);
      retGrade = gradeVsMedian(retVal, base.retention);

      if (lowSample) {
        bottleneck = '표본 작음 — 방향만 참고(단정 금지)';
        unifiedVerdict = '표본 작음';
      } else if (ctrGrade === '아래' && (retGrade === '위' || retGrade === '보통')) {
        bottleneck = '내용은 붙잡음 → 제목·썸네일(포장) 개선 우선';
        unifiedVerdict = '일부 막힘';
      } else if (ctrGrade === '위' && retGrade === '아래') {
        bottleneck = '포장 약속 대비 이탈 빠름 → 초반 훅·내용 맞춤 필요';
        unifiedVerdict = '일부 막힘';
      } else if ((ctrGrade === '위' || ctrGrade === '보통') && (retGrade === '위' || retGrade === '보통') && impGrade === '아래') {
        bottleneck = '반응은 좋으나 확산 부족 → 주제·검색/확산 점검';
        unifiedVerdict = '일부 막힘';
      } else if (impGrade !== '아래' && ctrGrade !== '아래' && retGrade !== '아래' && (impGrade === '위' || ctrGrade === '위' || retGrade === '위')) {
        bottleneck = '전반 양호(재현 후보)';
        unifiedVerdict = '전반 양호';
      } else if (impGrade === '아래' && ctrGrade === '아래' && retGrade === '아래') {
        bottleneck = '소재·포장·내용 전반 재검토';
        unifiedVerdict = '재검토';
      }
    }

    return {
      videoId: row.videoId,
      episode: row.episode,
      folder: row.folder,
      format: fmt,
      title: row.title,
      publishedDate: row.published?.date || NO_RECORD,
      lowSample,
      legacyPlan,
      planLabel: legacyPlan ? '구 기획(참고용)' : '새 워크플로우',
      confidence: lowSample ? '방향만(소표본)' : (legacyPlan ? '구 기획(참고)' : '비교 가능'),
      unifiedVerdict,
      stages: fmt === 'SHORTS'
        ? {reach: impGrade, hook: ctrGrade, retention: retGrade, subs: subGrade}
        : {impressions: impGrade, ctr: ctrGrade, retention: retGrade, subs: subGrade},
      numbers: {
        views7d,
        impressions7d: numOrNull(res.impressions7d),
        ctr7d: numOrNull(res.ctr7d),
        stayedPct: numOrNull(res.stayedPct),
        retention: retVal,
        subs7d,
      },
      bottleneck,
    };
  });

  const countsByBottleneck = {};
  for (const d of diagnosed) {
    countsByBottleneck[d.bottleneck] = (countsByBottleneck[d.bottleneck] || 0) + 1;
  }
  return {baselines, totalReady: diagnosed.length, countsByBottleneck, rows: diagnosed};
}

/**
 * 5묶음 재료별 비교 보기(2026-12-09):
 * 알맹이가 기록된 새 워크플로우 편을 중심으로 형식×재료별 성적 분포를 집계한다.
 * 구 기획(알맹이 없음)과 소표본은 믹싱 근거에서 제외한다(7묶음 대표님 합의).
 */
export function buildIngredientComparison(rows = []) {
  const ready = (Array.isArray(rows) ? rows : []).filter((r) => r?.results?.ready && r?.diagnosis);
  const newWorkflowReady = ready.filter((r) => !r.diagnosis.legacyPlan && !r.diagnosis.lowSample);
  const buckets = new Map();

  const bump = (format, key, label, verdict) => {
    const id = `${format}|${key}`;
    if (!buckets.has(id)) buckets.set(id, {format, key, label, good: 0, partial: 0, neutral: 0, review: 0, total: 0});
    const b = buckets.get(id);
    b.total += 1;
    if (verdict === '전반 양호') b.good += 1;
    else if (verdict === '일부 막힘') b.partial += 1;
    else if (verdict === '재검토') b.review += 1;
    else b.neutral += 1;
  };

  for (const r of newWorkflowReady) {
    const fmt = r.format === 'SHORTS' ? 'SHORTS' : 'LONGFORM';
    const v = r.diagnosis.unifiedVerdict;
    const ts = r.ingredients?.titleShape;
    if (ts && typeof ts === 'object') {
      if (ts.question) bump(fmt, 'title:question', '질문형 제목', v);
      if (ts.number) bump(fmt, 'title:number', '숫자 포함 제목', v);
      if (ts.quote) bump(fmt, 'title:quote', '따옴표 강조 제목', v);
    }
    if (r.ingredients?.hook && r.ingredients.hook !== NO_RECORD) bump(fmt, 'hook:present', '초반 8초 첫 훅 기록', v);
    if (Array.isArray(r.ingredients?.designDrawerRefs) && r.ingredients.designDrawerRefs.length) {
      bump(fmt, 'drawer:used', '디자인 재료 서랍 적용', v);
    }
    if (Array.isArray(r.ingredients?.testVariables) && r.ingredients.testVariables.length) {
      bump(fmt, 'vars:tested', '명시적 시험 변수 적용', v);
    }
  }

  const entries = [...buckets.values()].map((b) => {
    const confidence = b.total >= 2 && (b.good >= 2 || b.review >= 2) ? '확인' : '가설';
    const action = b.review >= 2 && b.good === 0 ? '쉬기 후보(2회 부진)' : (b.good >= 2 ? '원리 재현 후보' : '표본 누적 중');
    return {...b, confidence, action};
  }).sort((a, b) => b.total - a.total || b.good - a.good);

  return {
    totalReady: ready.length,
    newWorkflowComparable: newWorkflowReady.length,
    legacyExcluded: ready.filter((r) => r.diagnosis.legacyPlan).length,
    lowSampleExcluded: ready.filter((r) => !r.diagnosis.legacyPlan && r.diagnosis.lowSample).length,
    entries,
  };
}

/**
 * 6묶음 통한 요소 기록(success-patterns.json) = 성적 장부 자동 추출(2026-12-09):
 * 새 워크플로우(알맹이 있음) + 비교 가능 표본 + 공식 4축 진단 '전반 양호' 편만 자동으로 뽑아 기록한다.
 */
export function extractSuccessPatternsFromLedger(rows = [], existingStore = {}, now = new Date()) {
  const winners = (Array.isArray(rows) ? rows : []).filter(
    (r) => r?.videoId && r?.results?.ready && r?.diagnosis?.unifiedVerdict === '전반 양호' && !r.diagnosis.lowSample && !r.diagnosis.legacyPlan,
  );
  const prev = new Map((Array.isArray(existingStore?.entries) ? existingStore.entries : []).map((e) => [e.id || e.videoId, e]));
  const added = [];
  const changed = [];

  for (const r of winners) {
    const old = prev.get(r.videoId);
    const fmtKo = r.format === 'SHORTS' ? '쇼츠' : '롱폼';
    const vars = Array.isArray(r.ingredients?.testVariables)
      ? r.ingredients.testVariables.map((v) => v?.name).filter(Boolean)
      : [];
    const drawer = Array.isArray(r.ingredients?.designDrawerRefs) ? r.ingredients.designDrawerRefs : [];
    const factorSummary = [
      vars.length ? `시험 변수: ${vars.join(', ')}` : '',
      drawer.length ? `디자인 서랍: ${drawer.join(', ')}` : '',
      r.ingredients?.topic && r.ingredients.topic !== NO_RECORD ? `소재: ${r.ingredients.topic}` : '',
    ].filter(Boolean).join(' / ') || '새 워크플로우 4축 전반 양호';

    const entry = {
      ...(old || {}),
      id: r.videoId,
      videoId: r.videoId,
      episode: r.episode,
      title: r.title || old?.title || '',
      format: fmtKo,
      views7d: r.results.views7d ?? null,
      status: winners.filter((w) => w.format === r.format).length >= 2 ? '확정' : '가설',
      coreSuccessFactor: factorSummary,
      stages: r.diagnosis.stages,
      reusableHook: old?.reusableHook || (r.ingredients?.hook?.text || ''),
      reusableAnalogy: old?.reusableAnalogy || '',
      source: 'ledger-auto',
      diagnosedAt: old?.diagnosedAt || now.toISOString(),
      updatedAt: now.toISOString(),
    };
    if (!old) added.push(r.videoId);
    else if (old.status !== entry.status || old.coreSuccessFactor !== entry.coreSuccessFactor) changed.push(r.videoId);
    prev.set(r.videoId, entry);
  }

  const entries = [...prev.values()];
  return {
    store: {
      ...(existingStore || {}),
      schemaVersion: existingStore?.schemaVersion || 1,
      updatedAt: (added.length || changed.length) ? now.toISOString() : (existingStore?.updatedAt || null),
      entries,
    },
    added,
    changed,
  };
}

export function syncSuccessPatternsFromLedger(projectDir, rows = [], now = new Date()) {
  const file = join(projectDir, 'data', 'youtube', 'success-patterns.json');
  const existing = readJson(file, {schemaVersion: 1, updatedAt: null, entries: []});
  const res = extractSuccessPatternsFromLedger(rows, existing, now);
  if (res.added.length || res.changed.length) {
    mkdirSync(dirname(file), {recursive: true});
    writeFileSync(file, `${JSON.stringify(res.store, null, 2)}\n`, 'utf8');
  }
  return res;
}

/** 4묶음 공식 4축 단계별 진단 표를 마크다운으로 정리한다(롱폼·쇼츠 4축 분리 + 구 기획 분리). */
export function formatStageDiagnosisDraft(diagnosis, now = new Date()) {
  const bL = diagnosis.baselines?.LONGFORM || {};
  const bS = diagnosis.baselines?.SHORTS || {};
  const lines = [
    `# 4묶음 단계별 진단 초안 표 (${kstParts(now.toISOString()).date})`,
    '',
    '> 공식 4축 단계별 진단 표(2026-12-09 적용): 롱폼은 노출·클릭률·시청비율·구독, 쇼츠는 조회·초반 훅(계속 시청함)·시청비율·구독으로 분리 판정하며, 재료 기록이 없는 옛 편은 구 기획(참고용)으로 분리합니다.',
    '',
    '## 형식별 비교 기준선 (실제 중앙값 · 소표본 제외)',
    `- **롱폼** (7일 조회 ${bL.minSample ?? 10}회 이상, 표본 ${bL.sampleN ?? 0}편): 조회 ${bL.views7d ?? NO_RECORD} · 노출 ${bL.impressions7d ?? NO_RECORD} · 클릭률 ${bL.ctr7d ?? NO_RECORD}% · 평균 시청비율(%) ${bL.retention ?? NO_RECORD}`,
    `- **쇼츠** (7일 조회 ${bS.minSample ?? 100}회 이상, 표본 ${bS.sampleN ?? 0}편): 조회 ${bS.views7d ?? NO_RECORD} · 계속 시청함 ${bS.stayedPct ?? NO_RECORD}% · 평균 시청비율(%) ${bS.retention ?? NO_RECORD}`,
    '',
    '## 진단 유형별 편수 (7일 결과 있는 전체 공개 영상)',
    ...Object.entries(diagnosis.countsByBottleneck || {})
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `- ${k}: **${v}편**`),
    '',
    '## 에피소드별 4축 단계 진단 (폴더·에피소드 기록이 있는 영상 중심)',
    '| 에피소드 | 형식 | 구분 | 7일 조회 | 1축(노출/확산) | 2축(클릭/초반훅) | 3축(시청비율) | 4축(구독) | 진단 결과 |',
    '|---|---|---|---:|---|---|---|---|---|',
  ];

  const featured = (diagnosis.rows || [])
    .filter((r) => r.episode !== NO_RECORD || r.folder !== NO_RECORD)
    .sort((a, b) => String(b.publishedDate).localeCompare(String(a.publishedDate)));

  for (const r of featured) {
    const label = r.episode !== NO_RECORD ? r.episode : r.folder;
    const fmtKo = r.format === 'SHORTS' ? '쇼츠' : '롱폼';
    const vStr = r.numbers.views7d ?? NO_RECORD;
    const axis1 = r.format === 'SHORTS'
      ? `${r.stages.reach}(${vStr})`
      : `${r.stages.impressions}${r.numbers.impressions7d != null ? `(${r.numbers.impressions7d})` : ''}`;
    const axis2 = r.format === 'SHORTS'
      ? `${r.stages.hook}${r.numbers.stayedPct != null ? `(${r.numbers.stayedPct}%)` : ''}`
      : `${r.stages.ctr}${r.numbers.ctr7d != null ? `(${r.numbers.ctr7d}%)` : ''}`;
    const retStr = `${r.stages.retention}${r.numbers.retention != null ? `(${r.numbers.retention}%)` : ''}`;
    const subStr = r.numbers.subs7d != null ? `${r.numbers.subs7d}명` : NO_RECORD;
    lines.push(`| ${label} | ${fmtKo} | ${r.planLabel} | ${vStr} | ${axis1} | ${axis2} | ${retStr} | ${subStr} | ${r.bottleneck} |`);
  }
  return `${lines.join('\n')}\n`;
}

if (process.argv[1] && process.argv[1].endsWith('episode-ledger.mjs')) {
  const projectDir = join(dirname(fileURLToPath(import.meta.url)), '..');
  if (process.argv.includes('--diagnose')) {
    const ledger = readJson(join(projectDir, LEDGER_FILE), {rows: []});
    const diag = diagnoseLedgerStages(ledger.rows || []);
    const md = formatStageDiagnosisDraft(diag, new Date());
    const outPath = join(projectDir, STAGE_DIAGNOSIS_DRAFT_FILE);
    mkdirSync(dirname(outPath), {recursive: true});
    writeFileSync(outPath, md, 'utf8');
    console.log(JSON.stringify({
      ok: true,
      file: STAGE_DIAGNOSIS_DRAFT_FILE.replace(/\\/g, '/'),
      totalReady: diag.totalReady,
      baselines: diag.baselines,
      countsByBottleneck: diag.countsByBottleneck,
      featuredCount: diag.rows.filter((r) => r.episode !== NO_RECORD || r.folder !== NO_RECORD).length,
    }, null, 2));
  } else {
    const res = loadAndWriteEpisodeLedger(projectDir, new Date());
    console.log(res.line);
    console.log(res.wrote ? `${res.file}에 썼습니다.` : '바뀐 것이 없어 다시 쓰지 않았습니다.');
  }
}
