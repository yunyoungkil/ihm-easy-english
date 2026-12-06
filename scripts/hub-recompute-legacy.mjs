#!/usr/bin/env node
// 경쟁 허브의 옛 계산 배수(legacy-outlier-report)를 새 계산(peer-median-views-v2)으로 다시 센다
// (2026-12-06, 논의 2026-12-05-plan-hub-legacy-ratio 2묶음).
//
// 옛 계산은 일평균 조회 기준이라 같은 영상이 사흘 만에 569.9 → 691.35 → 531.1로 흔들렸고 2,379배처럼 부풀었다(peer-ratio.mjs 머리 주석).
// 새 계산: 지금 누적 조회수 ÷ 같은 채널·같은 형식 최근 영상 조회수 중앙값(자기 제외).
// 옛 값은 지우지 않고 ratio.legacyOutlierRatio에 남겨 비교표로 본다. 영상이 사라져 다시 셀 수 없으면 옛 계산 그대로 둔다.
// 유튜브 공식 통로 사용량: 영상 조회 50편당 1단위 + 채널마다 약 3단위(하루 한도 10,000단위 안, 돈 안 듦).
//
// 사용: node scripts/hub-recompute-legacy.mjs            (미리 보기: 무엇이 바뀌는지 표만)
//       node scripts/hub-recompute-legacy.mjs --yes      (실제로 고쳐 씀)
import {readFileSync, readdirSync, writeFileSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {computePeerRatio} from './peer-ratio.mjs';
import {
  ITEMS_DIR_REL,
  LEDGER_REL,
  SHORT_MAX_SECONDS,
  applyStudioRatio,
  fetchChannelRecentVideos,
  loadEnvApiKey,
  parseIsoDurationSec,
  ytApi,
} from './pillar2-competitor-hub.mjs';

export const LEGACY_METHOD = 'legacy-outlier-report';
const VIDEO_BATCH = 50; // allow-literal: 유튜브 videos 요청 한 번에 받을 수 있는 최대 영상 수

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8').replace(/^﻿/, ''));
const writeJsonLike = (file, data, raw) => {
  let out = JSON.stringify(data, null, 2) + '\n';
  if (raw.includes('\r\n')) out = out.replace(/\n/g, '\r\n');
  writeFileSync(file, out, 'utf8');
};

/**
 * 옛 계산 한 편을 새 계산으로 바꾼 ratio를 돌려준다(순수 함수).
 * fresh: 유튜브에서 지금 받은 이 영상 {viewCount, publishedAt, durationSec} 또는 null(사라짐).
 * 반환: {ratio, stats, changed, why}
 */
export function recomputeLegacyItem(item, fresh, channelVideos, now = new Date()) {
  const old = item?.ratio || {};
  if (old.ratioMethod !== LEGACY_METHOD) return {ratio: old, stats: item?.stats, changed: false, why: '옛 계산 아님'};
  if (!fresh) {
    return {ratio: {...old, legacyRecheck: {at: now.toISOString(), result: 'unavailable', why: '유튜브에서 영상을 찾지 못함(지워졌거나 비공개) — 옛 계산 그대로 둠'}}, stats: item.stats, changed: false, why: '영상 없음'};
  }
  const isShort = Number.isFinite(fresh.durationSec) ? fresh.durationSec <= SHORT_MAX_SECONDS : null;
  const computed = computePeerRatio({
    video: {videoId: item.videoId, viewCount: fresh.viewCount, publishedAt: fresh.publishedAt || item.publishedAt, isShort},
    channelVideos: channelVideos || [],
    now,
  });
  const ratio = {
    ...applyStudioRatio(computed, item.studioFoldsHint),
    legacyOutlierRatio: old.outlierRatio ?? null,
    legacyRecheck: {at: now.toISOString(), result: computed.ratioStatus},
  };
  const stats = {...(item.stats || {}), viewCount: fresh.viewCount, ...(fresh.likeCount != null ? {likeCount: fresh.likeCount} : {}), ...(fresh.commentCount != null ? {commentCount: fresh.commentCount} : {})};
  return {ratio, stats, changed: true, why: computed.ratioStatus === 'ok' ? '' : computed.ratioReason};
}

async function fetchVideosById(ids, apiKey, fetchImpl) {
  const out = new Map();
  for (let i = 0; i < ids.length; i += VIDEO_BATCH) {
    const res = await ytApi('videos', {part: 'snippet,statistics,contentDetails', id: ids.slice(i, i + VIDEO_BATCH).join(',')}, apiKey, fetchImpl);
    for (const v of res.items || []) {
      out.set(v.id, {
        viewCount: Number(v?.statistics?.viewCount || 0),
        likeCount: v?.statistics?.likeCount != null ? Number(v.statistics.likeCount) : null,
        commentCount: v?.statistics?.commentCount != null ? Number(v.statistics.commentCount) : null,
        publishedAt: v?.snippet?.publishedAt,
        durationSec: parseIsoDurationSec(v?.contentDetails?.duration),
      });
    }
  }
  return out;
}

/** 허브의 옛 계산 영상을 모두 다시 센다. yes=false면 파일을 고치지 않고 결과 표만 돌려준다. */
export async function recomputeLegacyRatios({dir = process.cwd(), apiKey = loadEnvApiKey(dir), now = new Date(), yes = false, fetchImpl = globalThis.fetch} = {}) {
  if (!apiKey) throw new Error('.env에 YOUTUBE_API_KEY가 없습니다.');
  const itemsDir = path.join(dir, ITEMS_DIR_REL);
  const targets = [];
  for (const name of readdirSync(itemsDir).filter((x) => x.endsWith('.json'))) {
    const file = path.join(itemsDir, name);
    const raw = readFileSync(file, 'utf8');
    const item = JSON.parse(raw.replace(/^﻿/, ''));
    if (item?.ratio?.ratioMethod === LEGACY_METHOD) targets.push({file, raw, item});
  }
  const fresh = await fetchVideosById(targets.map((t) => t.item.videoId), apiKey, fetchImpl);
  const channelCache = new Map();
  const rows = [];
  for (const t of targets) {
    const f = fresh.get(t.item.videoId) || null;
    let channelVideos = [];
    if (f && t.item.channelId) {
      if (!channelCache.has(t.item.channelId)) channelCache.set(t.item.channelId, await fetchChannelRecentVideos(t.item.channelId, apiKey, fetchImpl).catch(() => []));
      channelVideos = channelCache.get(t.item.channelId);
    }
    const r = recomputeLegacyItem(t.item, f, channelVideos, now);
    rows.push({videoId: t.item.videoId, title: t.item.title, channelTitle: t.item.channelTitle, before: t.item.ratio.outlierRatio, after: r.ratio.outlierRatio, status: r.ratio.legacyRecheck?.result, why: r.why});
    if (yes) writeJsonLike(t.file, {...t.item, ratio: r.ratio, stats: r.stats}, t.raw);
    t.result = r;
  }
  if (yes) {
    const ledgerFile = path.join(dir, LEDGER_REL);
    const raw = readFileSync(ledgerFile, 'utf8');
    const ledger = JSON.parse(raw.replace(/^﻿/, ''));
    for (const t of targets) {
      const e = ledger.entries?.[t.item.videoId];
      if (e && t.result.changed) e.outlierRatio = t.result.ratio.outlierRatio ?? null;
    }
    ledger.updatedAt = now.toISOString();
    writeJsonLike(ledgerFile, ledger, raw);
  }
  return {total: targets.length, channels: channelCache.size, rows};
}

export function renderRecomputeTable({total, channels, rows}) {
  const fmt = (v) => (v == null ? '없음' : `${Math.round(v * 10) / 10}배`);
  const counts = rows.reduce((a, r) => ({...a, [r.status || '?']: (a[r.status || '?'] || 0) + 1}), {});
  const out = [`옛 계산 ${total}편 · 채널 ${channels}곳 · 결과: ${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(' · ')}`];
  for (const r of [...rows].sort((a, b) => (b.before ?? 0) - (a.before ?? 0))) {
    out.push(`- ${fmt(r.before)} → ${fmt(r.after)} [${r.status}] ${String(r.title || '').slice(0, 40)} (${r.channelTitle || ''})${r.why ? ` — ${r.why}` : ''}`);
  }
  return out.join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const yes = process.argv.includes('--yes');
  recomputeLegacyRatios({yes}).then((res) => {
    console.log(renderRecomputeTable(res));
    console.log(yes ? '\n고쳐 썼습니다(옛 값은 ratio.legacyOutlierRatio에 남김).' : '\n미리 보기입니다. 실제로 고치려면 --yes');
  }).catch((e) => { console.error(e.message); process.exitCode = 1; });
}
