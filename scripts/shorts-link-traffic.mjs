/**
 * 쇼츠 관련 동영상 링크(SHORTS_CONTENT_LINKS)로 롱폼에 유입된 일별 조회수 수집기 (2026-12-17 묶음 3).
 * YouTube Analytics API의 `insightTrafficSourceType == SHORTS_CONTENT_LINKS` 일별 합계를 저장한다.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { accessTokenFromDisk } from './retention-curves.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const projectDir = dirname(__dirname);
const dataDir = join(projectDir, 'data', 'youtube');

export const SHORTS_LINK_SOURCE = 'SHORTS_CONTENT_LINKS';
export const shortsLinkTrafficPath = join(dataDir, 'shorts-link-traffic.json');

const DAY_MS = 86400000; // allow-literal: 1일 밀리초(24*60*60*1000)
const REPORT_LAG_DAYS = 3; // allow-literal: 유튜브 분석 집계 2~3일 지연 몫

function readJsonSafe(filePath, fallback) {
  if (!existsSync(filePath)) return fallback;
  try {
    return JSON.parse(readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath, data) {
  mkdirSync(dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.tmp-${process.pid}`;
  writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  renameSync(tmpPath, filePath);
}

function toCatalogList(catalog) {
  if (Array.isArray(catalog)) return catalog;
  if (Array.isArray(catalog?.videos)) return catalog.videos;
  return [];
}

function parseAnalyticsRows(body) {
  const headers = Array.isArray(body?.columnHeaders) ? body.columnHeaders.map((h) => h.name) : [];
  const dayIdx = headers.includes('day') ? headers.indexOf('day') : 0; // allow-literal: 기본 응답 0번 열(day)
  const sourceIdx = headers.includes('insightTrafficSourceType') ? headers.indexOf('insightTrafficSourceType') : 1; // allow-literal: 기본 응답 1번 열
  const viewsIdx = headers.includes('views') ? headers.indexOf('views') : 2; // allow-literal: 기본 응답 2번 열(views)

  const days = {};
  let total = 0;
  for (const row of body?.rows || []) {
    if (!Array.isArray(row)) continue;
    if (row[sourceIdx] !== SHORTS_LINK_SOURCE) continue;
    const views = Number(row[viewsIdx] || 0);
    if (!Number.isFinite(views) || views <= 0) continue;
    const day = String(row[dayIdx] || '');
    if (!day) continue;
    days[day] = (days[day] || 0) + views;
    total += views;
  }
  return { total, days };
}

/**
 * 공개 후 하루가 지난 롱폼 영상마다 `SHORTS_CONTENT_LINKS` 유입 일별 조회수를 수집해 저장한다.
 */
export async function collectShortsLinkTraffic({
  now = new Date(),
  accessToken = null,
  fetchImpl = fetch,
  catalog = null,
  path = shortsLinkTrafficPath,
} = {}) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const nowMs = nowDate.getTime();
  const catalogList = catalog !== null
    ? toCatalogList(catalog)
    : toCatalogList(readJsonSafe(join(dataDir, 'catalog.json'), { videos: [] }));

  const targets = catalogList.filter((v) => {
    if (!v?.videoId || v.format !== 'LONGFORM' || v.privacyStatus !== 'public' || !v.publishedAt) return false;
    const pubMs = Date.parse(v.publishedAt);
    return Number.isFinite(pubMs) && nowMs - pubMs >= DAY_MS;
  });

  if (!targets.length) {
    return { requested: 0, saved: 0, failed: [] };
  }

  const token = accessToken || await accessTokenFromDisk();
  const store = readJsonSafe(path, { videos: {} });
  if (!store.videos || typeof store.videos !== 'object') store.videos = {};

  const endDate = new Date(nowMs - DAY_MS).toISOString().slice(0, 10);
  let saved = 0;
  const failed = [];

  for (const v of targets) {
    const startDate = new Date(Date.parse(v.publishedAt)).toISOString().slice(0, 10);
    if (startDate > endDate) continue;

    const params = new URLSearchParams({
      ids: 'channel==MINE',
      startDate,
      endDate,
      metrics: 'views',
      dimensions: 'day,insightTrafficSourceType',
      filters: `video==${v.videoId}`,
      sort: 'day',
    });

    try {
      const res = await fetchImpl(`https://youtubeanalytics.googleapis.com/v2/reports?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        failed.push(`${v.videoId}: HTTP ${res.status}`);
        continue;
      }
      const body = await res.json();
      const { total, days } = parseAnalyticsRows(body);
      store.videos[v.videoId] = {
        fetchedAt: nowDate.toISOString(),
        startDate,
        endDate,
        total,
        days,
      };
      saved += 1;
    } catch (err) {
      failed.push(`${v.videoId}: ${err?.message || String(err)}`);
    }
  }

  if (saved > 0) {
    writeJsonAtomic(path, store);
  }

  return { requested: targets.length, saved, failed };
}

/**
 * 수집된 롱폼 유입 기록에서 [startDate, endDate] 구간의 쇼츠 링크 유입 조회수를 합산한다.
 * 수집 기록이 없거나 `endDate`까지 데이터가 아직 채워지지 않았으면 `null`을 반환한다.
 */
export function linkViewsBetween(entry, startDate, endDate) {
  // 유튜브 분석은 2~3일 늦게 차므로 창 끝 + 3일까지 받은 기록만 확정값으로 본다(12/18 묶음 3 검사 지적 3, planning-outcome·video-lifetime과 같은 몫)
  const readyDay = new Date(Date.parse(`${endDate}T00:00:00Z`) + REPORT_LAG_DAYS * DAY_MS).toISOString().slice(0, 10);
  if (!entry || typeof entry.endDate !== 'string' || entry.endDate < readyDay) {
    return null;
  }
  let sum = 0;
  for (const [day, views] of Object.entries(entry.days || {})) {
    if (day >= startDate && day <= endDate) {
      sum += Number(views || 0);
    }
  }
  return sum;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const result = await collectShortsLinkTraffic();
  const store = readJsonSafe(shortsLinkTrafficPath, { videos: {} });
  const totalViews = Object.values(store.videos || {}).reduce((acc, v) => acc + Number(v?.total || 0), 0);
  console.log(`쇼츠 링크 유입 수집: 롱폼 ${result.saved}/${result.requested}편 · 합계 ${totalViews}회 · 실패 ${result.failed.length}건`);
}
