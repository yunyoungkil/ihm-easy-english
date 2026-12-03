#!/usr/bin/env node
// 2단 보관(구글 드라이브 냉장 보관함) 도구 (2026-12-03 2차 정비).
// - 정산 완료된 비교 시트 컷 그림(images/<id>/cuts/*), 30일 경과 동결 캡처(outlier-frames/),
//   공개 완료 후 30일 경과 블로그 초안(drafts/·english-drafts/)을 구글 드라이브 cold-archive/로 이관한다.
// - 드라이브가 연결되지 않았거나 바이트 크기 검증이 다르면 로컬 파일을 절대 삭제하지 않는다.
import {copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync} from 'node:fs';
import {dirname, join, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {findMyDrive, SYNC_FOLDER} from './pc-sync.mjs';

const DAY_MS = 86_400_000;
const DEFAULT_MAX_AGE_DAYS = 30;

function readJsonSafe(filePath, fallback) {
  try {
    if (!existsSync(filePath)) return fallback;
    return JSON.parse(readFileSync(filePath, 'utf8').replace(/^\uFEFF/, ''));
  } catch {
    return fallback;
  }
}

function walkFiles(dir) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const e of readdirSync(dir, {withFileTypes: true})) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walkFiles(p));
    else out.push(p);
  }
  return out;
}

/** 냉장 보관 이관 대상을 판별한다(미정산 시트·대표 썸네일·예약 중 초안은 절대 건드리지 않는다). */
export function findColdArchiveTargets(
  projectDir,
  {now = new Date(), frameMaxAgeDays = DEFAULT_MAX_AGE_DAYS, draftMaxAgeDays = DEFAULT_MAX_AGE_DAYS, includeFrozenFrames = false} = {},
) {
  const nowMs = now.getTime();
  const targets = [];

  // 1) 정산 완료 비교 시트 컷 그림 (thumb-*.jpg는 유지, cuts/*만 이관)
  const sheetsDir = join(projectDir, 'data', 'youtube', 'transform-sheets');
  if (existsSync(sheetsDir)) {
    for (const f of readdirSync(sheetsDir).filter((n) => n.endsWith('.json'))) {
      const sheet = readJsonSafe(join(sheetsDir, f), null);
      if (!sheet || sheet.status !== 'published' || !Array.isArray(sheet.results) || sheet.results.length === 0) continue;
      const sheetId = f.replace(/\.json$/, '');
      const cutsDir = join(sheetsDir, 'images', sheetId, 'cuts');
      for (const filePath of walkFiles(cutsDir)) {
        const size = statSync(filePath).size;
        targets.push({
          category: 'settled-sheet-cuts',
          sheetId,
          absPath: filePath,
          relPath: relative(projectDir, filePath).replace(/\\/g, '/'),
          size,
        });
      }
    }
  }

  // 2) 동결된 옛 경쟁 화면 캡처 (30일 경과 또는 includeFrozenFrames)
  const framesDir = join(projectDir, 'data', 'youtube', 'outlier-frames');
  if (existsSync(framesDir)) {
    for (const filePath of walkFiles(framesDir)) {
      const st = statSync(filePath);
      const ageDays = (nowMs - st.mtimeMs) / DAY_MS;
      if (includeFrozenFrames || ageDays >= frameMaxAgeDays) {
        targets.push({
          category: 'frozen-outlier-frames',
          absPath: filePath,
          relPath: relative(projectDir, filePath).replace(/\\/g, '/'),
          size: st.size,
        });
      }
    }
  }

  // 3) 발행 완료 후 30일 경과 블로그 초안 (예약 중이거나 미발행 초안은 보존)
  const blogChecks = [
    {draftsDir: join(projectDir, 'data', 'blog', 'drafts'), postsFile: join(projectDir, 'data', 'blog', 'tech-posts.json')},
    {draftsDir: join(projectDir, 'data', 'blog', 'english-drafts'), postsFile: join(projectDir, 'data', 'blog', 'english-posts.json')},
  ];
  for (const {draftsDir, postsFile} of blogChecks) {
    if (!existsSync(draftsDir)) continue;
    const postsRaw = readJsonSafe(postsFile, []);
    const posts = Array.isArray(postsRaw) ? postsRaw : (postsRaw?.posts || []);
    const liveIds = new Set();
    for (const p of posts) {
      const id = p?.topicId || p?.slug || p?.episodeId;
      if (!id) continue;
      const schedMs = p?.scheduledAt ? Date.parse(p.scheduledAt) : NaN;
      const isFuture = p?.status === 'scheduled' && Number.isFinite(schedMs) && schedMs > nowMs;
      if (!isFuture) liveIds.add(id);
    }
    for (const f of readdirSync(draftsDir).filter((n) => n.endsWith('.json'))) {
      const slug = f.replace(/\.json$/, '');
      if (!liveIds.has(slug)) continue;
      const filePath = join(draftsDir, f);
      const st = statSync(filePath);
      if ((nowMs - st.mtimeMs) / DAY_MS >= draftMaxAgeDays) {
        targets.push({
          category: 'published-blog-drafts',
          absPath: filePath,
          relPath: relative(projectDir, filePath).replace(/\\/g, '/'),
          size: st.size,
        });
      }
    }
  }

  return targets;
}

/**
 * 대상 파일을 구글 드라이브 cold-archive/로 복사·바이트 검증 후 로컬에서 정리한다.
 */
export function archiveColdMedia({
  projectDir = process.cwd(),
  driveRoot = undefined,
  dryRun = false,
  now = new Date(),
  frameMaxAgeDays = DEFAULT_MAX_AGE_DAYS,
  draftMaxAgeDays = DEFAULT_MAX_AGE_DAYS,
  includeFrozenFrames = false,
} = {}) {
  const targets = findColdArchiveTargets(projectDir, {now, frameMaxAgeDays, draftMaxAgeDays, includeFrozenFrames});
  const totalBytes = targets.reduce((sum, t) => sum + t.size, 0);

  if (dryRun) {
    return {
      ok: true,
      dryRun: true,
      targetsCount: targets.length,
      totalBytes,
      movedCount: 0,
      movedBytes: 0,
      byCategory: targets.reduce((acc, t) => ({...acc, [t.category]: (acc[t.category] || 0) + 1}), {}),
    };
  }

  const resolvedDrive = driveRoot === undefined ? findMyDrive() : driveRoot;
  if (!resolvedDrive || !existsSync(resolvedDrive)) {
    return {
      ok: false,
      dryRun: false,
      reason: 'drive-not-found',
      targetsCount: targets.length,
      totalBytes,
      movedCount: 0,
      movedBytes: 0,
    };
  }

  const archiveRoot = join(resolvedDrive, SYNC_FOLDER, 'cold-archive');
  let movedCount = 0;
  let movedBytes = 0;
  const archivedSheets = new Set();

  for (const t of targets) {
    const dest = join(archiveRoot, t.relPath);
    mkdirSync(dirname(dest), {recursive: true});
    copyFileSync(t.absPath, dest);
    const copiedSize = statSync(dest).size;
    if (copiedSize !== t.size) {
      throw new Error(`복사 크기 불일치로 로컬 삭제 중단: ${t.relPath} (${copiedSize} !== ${t.size})`);
    }
    unlinkSync(t.absPath);
    movedCount += 1;
    movedBytes += t.size;
    if (t.sheetId) archivedSheets.add(t.sheetId);
  }

  if (archivedSheets.size > 0) {
    const logPath = join(projectDir, 'data', 'youtube', 'archived-cuts.json');
    const prev = readJsonSafe(logPath, {sheets: {}});
    prev.sheets = prev.sheets || {};
    for (const sid of archivedSheets) {
      prev.sheets[sid] = {archivedAt: now.toISOString(), archiveRoot: join(SYNC_FOLDER, 'cold-archive').replace(/\\/g, '/')};
    }
    writeFileSync(logPath, JSON.stringify(prev, null, 2) + '\n', 'utf8');
  }

  return {
    ok: true,
    dryRun: false,
    archiveRoot,
    targetsCount: targets.length,
    totalBytes,
    movedCount,
    movedBytes,
    byCategory: targets.reduce((acc, t) => ({...acc, [t.category]: (acc[t.category] || 0) + 1}), {}),
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const projectDir = dirname(dirname(fileURLToPath(import.meta.url)));
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const includeFrozenFrames = args.includes('--include-frozen-frames');
  const res = archiveColdMedia({projectDir, dryRun, includeFrozenFrames});
  console.log(JSON.stringify(res, null, 2));
  if (!res.ok && res.reason !== 'drive-not-found') process.exit(1);
}
