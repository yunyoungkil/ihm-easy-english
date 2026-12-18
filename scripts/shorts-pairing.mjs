/**
 * 롱폼·쇼츠 짝(pairing) 단일 계산 모듈 (2026-12-17 묶음 3).
 * 업로드 패키지 메타(`relatedLongformVideoId`), 비교 시트(`pairing`), 레거시 편 번호 순으로 짝을 해석한다.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const defaultProjectDir = dirname(__dirname);

export const LONG_SHORTS_PAIR_SINCE = '2026-12-18';
export const VIDEO_ID_RE = /^[A-Za-z0-9_-]{11}$/;

const DEFAULT_GRACE_HOURS = 48; // allow-literal: 쇼츠 공개 후 관련 동영상 연결 경고 유예 시간(48시간)
const MS_PER_HOUR = 3600000; // allow-literal: 1시간 밀리초(60*60*1000)

function readJsonSafe(filePath, fallback = null) {
  if (!existsSync(filePath)) return fallback;
  try {
    return JSON.parse(readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function toCatalogList(catalog) {
  if (Array.isArray(catalog)) return catalog;
  if (Array.isArray(catalog?.videos)) return catalog.videos;
  return [];
}

/**
 * output/upload-packages 폴더에서 폴더별 videoId를 읽는다 (2026-11-23).
 * dir은 업로드 패키지 폴더 자체이거나, 그 위의 프로젝트 폴더다(둘 다 받는다).
 * 쇼츠: ep28-shorts-fan-pan 같은 폴더의 shorts-status.json, 롱폼: ep28-f-vs-p 같은 폴더의 status.json.
 * videoId가 없는 폴더(아직 업로드 전)는 뺀다.
 */
export function readPackageVideoIds(dir = defaultProjectDir) {
  const nested = join(dir, 'output', 'upload-packages');
  const root = existsSync(nested) ? nested : dir;
  if (!existsSync(root)) return [];
  const out = [];
  for (const d of readdirSync(root, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const folder = d.name;
    const shorts = /^ep(\d+)-shorts-/i.exec(folder);
    const long = shorts ? null : /^ep(\d+)/i.exec(folder);
    const m = shorts || long;
    if (!m) continue;
    const statusFile = join(root, folder, shorts ? 'shorts-status.json' : 'status.json');
    const videoId = readJsonSafe(statusFile, null)?.videoId;
    if (!videoId) continue;
    out.push({ folder, videoId, kind: shorts ? 'shorts' : 'long', ep: m[1] });
  }
  return out;
}

/**
 * 쇼츠 1편에 연결된 롱폼 videoId를 단일 규칙으로 찾는다.
 * ① metadata.relatedLongformVideoId (11자리 VIDEO_ID_RE, catalog에 LONGFORM으로 존재)
 * ② sheet.pairing.longform (11자리면 catalog LONGFORM 확인, 폴더명이면 longPackages에서 조회)
 * ③ 없으면 null
 */
export function resolvePairedLongform({
  metadata = null,
  sheet = null,
  longPackages = [],
  catalog = [],
} = {}) {
  const catalogList = toCatalogList(catalog);
  const catalogById = new Map(catalogList.filter((v) => v?.videoId).map((v) => [v.videoId, v]));
  const isCatalogLongform = (id) => VIDEO_ID_RE.test(id) && catalogById.get(id)?.format === 'LONGFORM';

  const metaId = typeof metadata?.relatedLongformVideoId === 'string'
    ? metadata.relatedLongformVideoId.trim()
    : '';
  if (metaId && isCatalogLongform(metaId)) {
    return metaId;
  }

  const sheetLong = typeof sheet?.pairing?.longform === 'string'
    ? sheet.pairing.longform.trim()
    : '';
  if (!sheetLong) return null;

  // 11글자 폴더 이름(ep28-f-vs-p 등)도 영상 번호 꼴이라, catalog 롱폼이 아니면 폴더 찾기로 계속 간다(12/18 묶음 3 검사 지적 1)
  if (isCatalogLongform(sheetLong)) return sheetLong;

  const matchedPkg = longPackages.find((p) => p?.kind === 'long' && p.folder === sheetLong);
  if (!matchedPkg?.videoId || !VIDEO_ID_RE.test(matchedPkg.videoId)) return null;
  if (catalogById.has(matchedPkg.videoId) && catalogById.get(matchedPkg.videoId)?.format !== 'LONGFORM') {
    return null;
  }
  return matchedPkg.videoId;
}

/**
 * 프로젝트의 업로드 패키지·비교 시트·카탈로그를 읽어 짝 매핑 3종을 만든다.
 * 명시적 짝이 없으면 같은 편 번호(ep)의 롱폼 패키지로 레거시 폴백한다.
 */
export function buildPairMaps({
  dir = defaultProjectDir,
  packages = null,
  catalog = [],
} = {}) {
  const pkgList = Array.isArray(packages) ? packages : readPackageVideoIds(dir);
  const catalogList = toCatalogList(catalog);
  const catalogById = new Map(catalogList.filter((v) => v?.videoId).map((v) => [v.videoId, v]));
  const longPackages = pkgList.filter((p) => p?.kind === 'long');
  const shortsPackages = pkgList.filter((p) => p?.kind === 'shorts');

  const nestedPkgRoot = join(dir, 'output', 'upload-packages');
  const pkgRoot = existsSync(nestedPkgRoot) ? nestedPkgRoot : dir;

  const longByShort = new Map();
  const shortsByLong = new Map();
  const openLoopByShort = new Map();

  for (const sPkg of shortsPackages) {
    if (!sPkg?.videoId) continue;
    const metadata = readJsonSafe(join(pkgRoot, sPkg.folder, 'metadata.json'), null);
    const sheet = readJsonSafe(join(dir, 'data', 'youtube', 'transform-sheets', `${sPkg.folder}.json`), null);

    const openLoop = typeof sheet?.pairing?.openLoop === 'string' ? sheet.pairing.openLoop.trim() : '';
    if (openLoop) {
      openLoopByShort.set(sPkg.videoId, openLoop);
    }

    let longId = resolvePairedLongform({ metadata, sheet, longPackages, catalog: catalogList });
    if (!longId && sPkg.ep) {
      const legacyLong = longPackages.find((lp) => lp.ep === sPkg.ep && lp.videoId);
      if (legacyLong && (catalogList.length === 0 || catalogById.get(legacyLong.videoId)?.format === 'LONGFORM')) {
        longId = legacyLong.videoId;
      }
    }
    if (!longId) continue;

    longByShort.set(sPkg.videoId, longId);
    const list = shortsByLong.get(longId) || [];
    if (!list.includes(sPkg.videoId)) list.push(sPkg.videoId);
    shortsByLong.set(longId, list);
  }

  return { longByShort, shortsByLong, openLoopByShort };
}

/**
 * 공개 후 유예 시간(기본 48시간)이 지났는데 짝 롱폼과 관련 동영상이 연결되지 않은 쇼츠 목록을 찾는다.
 */
export function findUnlinkedPairs({
  catalog = [],
  longByShort = new Map(),
  done = {},
  packages = [],
  now = new Date(),
  graceHours = DEFAULT_GRACE_HOURS,
} = {}) {
  const catalogList = toCatalogList(catalog);
  const catalogById = new Map(catalogList.filter((v) => v?.videoId).map((v) => [v.videoId, v]));
  const pkgByVideoId = new Map(packages.filter((p) => p?.videoId).map((p) => [p.videoId, p]));
  const nowMs = now instanceof Date ? now.getTime() : Date.parse(now);
  const graceMs = graceHours * MS_PER_HOUR;
  const out = [];

  for (const v of catalogList) {
    if (v?.format !== 'SHORTS' || v.privacyStatus !== 'public' || !v.publishedAt) continue;
    const pubMs = Date.parse(v.publishedAt);
    if (!Number.isFinite(pubMs) || nowMs - pubMs < graceMs) continue;

    const longId = longByShort?.get(v.videoId);
    if (!longId) continue;

    const longVideo = catalogById.get(longId);
    if (!longVideo || longVideo.privacyStatus !== 'public') continue;

    const pkg = pkgByVideoId.get(v.videoId);
    const key = pkg?.ep ? `EP${pkg.ep}-shorts:related` : null;
    if (key && done?.[key]) continue;

    out.push({
      shortId: v.videoId,
      shortTitle: v.title || '',
      longId: longVideo.videoId,
      longTitle: longVideo.title || '',
    });
  }
  return out;
}
