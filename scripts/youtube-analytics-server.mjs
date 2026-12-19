import {createServer} from 'node:http';
import {readFile, writeFile, unlink, mkdir, readdir, rename, stat} from 'node:fs/promises';
import {appendFileSync, createReadStream, existsSync, mkdirSync, readdirSync, statSync} from 'node:fs';
import {homedir} from 'node:os';
import {randomBytes} from 'node:crypto';
import {basename, dirname, extname, join, relative, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {exec, execFile} from 'node:child_process';
import {promisify} from 'node:util';
const extractVideoId = (input) => {
  const s = String(input || '').trim();
  if (/^[a-zA-Z0-9_-]{11}$/.test(s)) return s;
  const m = s.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  return m ? m[1] : null;
};
import { startStudioWatcher } from './studio-auto-ingest.mjs';
import { pickSearchQueries, rankWinners, fetchSearchFeed } from './thumb-feed.mjs';
import { buildMatrixDataset, isDiagnosable } from './matrix-diagnosis.mjs';
import { toStoredCtr } from './studio-reach.mjs';
import { applyYouTubeStatus } from './package-status-sync.mjs';
import { headerCommentLines, looksBinary, mediaKindOf, mimeOf } from './file-preview-kind.mjs';
import { getRequestBlockReason } from './request-guard.mjs';
import { describeResult, safePull } from './safe-pull.mjs';
import { SERVER_CODE_FILES, isServerStale } from './open-dashboard.mjs';
import {
  loadPublishRules,
  savePublishRules,
  scanReadyPackages,
  buildPublishQueue,
  isUploadAllowed,
  processQueueItem,
  hasUploadScope,
  approveThumbnail,
  scanPackagesNeedingAttention,
  scanUploadNotices,
  resolveAttention,
  dismissCommentNotice,
  decideNextUpload,
  isOurChannel,
  OUR_CHANNEL_ID,
} from './youtube-publisher.mjs';
import { attachShortsPackages, packageStatusSource, selectPackageVideo, packageStatusLabel, shortsPackageEpisode } from './upload-package-summary.mjs';
import { loadEpisodeOutcomes, videosNeedingViews7d, sevenDayWindow, views7dPath } from './planning-outcome.mjs';
import { recordSuccessPatterns } from './success-patterns.mjs';
import { loadPillar1Store } from './pillar1-keywords.mjs';
import { LEDGER_REL, loadHubAudienceNeeds, loadHubItems, runPillar2Hub } from './pillar2-competitor-hub.mjs';
import { runOutcomeFeedbackSync } from './outcome-feedback.mjs';
import { DRIP_ACTIVITY_KIND, DRIP_BATCH, DRIP_INTERVAL_MIN, dripStatusLine, nextRandomDripMs, readDripState, runHubDrip } from './hub-drip.mjs';
import { loadPending } from './hub-pending.mjs';
import {
  DRAWER_CATALOG_REL,
  DRAWER_CATEGORIES,
  DRAWER_MEDIA_REL,
  DRAWER_POLICY_REL,
  KNOWLEDGE_INPUT_KINDS,
  KNOWLEDGE_INTENT_LINE1,
  KNOWLEDGE_INTENT_LINE2,
  KNOWLEDGE_QUEUE_BATCH_SIZE,
  KNOWLEDGE_STAGES,
  addCustomIntent,
  addOrImportKnowledgeItem,
  addToDrawer,
  buildExternalAiPrompt,
  buildGeminiGemMasterPrompt,
  buildKnowledgeSourceIndex,
  canEditQueuedDrawerItem,
  classifyIntentCategories,
  collectUsedDrawerIds,
  computeDrawerDeleteLock,
  confirmExternalDraftFactCheck,
  deleteDrawerItem,
  deleteOrHideKnowledgeSourceIndex,
  editQueuedDrawerItem,
  extractItemMemo,
  extractManualTimestampFrames,
  friendlyCaptureToolError,
  hasPendingCapturePoints,
  importExternalAiAnalysis,
  inspectKnowledgeSourceReferences,
  loadDrawer,
  mapIntentTagsToCategories,
  normalizeDrawerItem,
  pickQueuedBatch,
  queueKnowledgeItem,
  readKnowledgeSourceIndexEntry,
  removeCustomIntent,
  requestDrawerAnalysis,
  setDrawerItemHidden,
  toCommonRelativeMediaPath,
} from './design-drawer.mjs';

// 비교 시트 동시 저장(추천 조합 원클릭 등) 시 파일 깨짐을 막는 시트별 직렬 잠금 + 원자적 저장
const sheetWriteLocks = new Map();
function withSheetLock(id, fn) {
  const prev = sheetWriteLocks.get(id) || Promise.resolve();
  const next = prev.catch(() => {}).then(fn);
  sheetWriteLocks.set(id, next);
  next.finally(() => { if (sheetWriteLocks.get(id) === next) sheetWriteLocks.delete(id); });
  return next;
}
async function writeJsonAtomic(file, data) {
  const tmp = `${file}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
  await writeFile(tmp, JSON.stringify(data, null, 2) + '\n', 'utf8');
  await rename(tmp, file);
}
import { resolveVideoFormat } from './video-format.mjs';
import { renderMarkdownPage, renderTransformSheetPage, renderTransformSheetIndex, renderPackagingCasesPage } from './outlier-report-view.mjs';
import { renderHubReportIndex, renderHubReportPage, renderMissingReportPage } from './hub-report-view.mjs';
import { loadCases as loadPackagingCases, loadRecentCaseIds as loadRecentPackagingCaseIds } from './packaging-cases.mjs';
import { buildFromProject as buildNextEpisodeInput, nextEpisodeInputPath } from './next-episode-input.mjs';
import { formatRatioLabel, ratioTier } from './peer-ratio.mjs';
import { setThumbnailPick, setTitlePick, loadSheets as loadTransformSheets, validateSheet as validateTransformSheet, classifySheetProblems, approveSheet, sheetImageExists, sheetsDir as transformSheetsDir, sheetLinksByVideo } from './transform-sheet.mjs';
import { loadCreatorStudy, saveCreatorStudy, loadAllCreatorStudies, collectReviewItems, patchCreatorStudy, applyStudyEditsToSheet, extractCutEnglish, checkApplyGuard, effectiveCutTexts, SAFE_SHEET_ID_RE } from './creator-study.mjs';
import { answerStudentQuestion, feedbackViewerGuess, feedbackScriptEdit, reviewFullScript, parseFullScriptReview, parseScriptVerdict, stripScriptVerdictLine } from './creator-study-tutor.mjs';
import { findNarrationTells, extractFixPairs, loadFixPairs, appendFixPairs } from './narration-tells.mjs';
import { queueOwnerWritePush } from './owner-write-push.mjs';
import { recordActivity } from './pc-activity.mjs';
import { pinnedDoneKey } from './post-publish-pipeline.mjs';
import { IDEA_MEMO_REL, applyDiscussionComment, applyOwnerBug, applyOwnerCode, applyOwnerComment, applyOwnerIdea, discussionThreadsForView, kstIso, loadDiscussions, loadWorkMemos, parseIdeaMemo, saveDiscussions, saveWorkMemos, syncIdeasOnDiscussionApplied, syncMemosOnDiscussionApplied } from './work-memo.mjs';
import { buildPlanningBoard, savePlanningNote, PLANNING_NOTES_REL } from './planning-board.mjs';
import { buildThumbNotesView, saveImpression, saveVerdict, THUMB_IMPRESSIONS_REL } from './thumb-impressions.mjs';

function hubItemToReportShape(item) {
  if (!item) return null;
  const isShort = item.format === '쇼츠';
  return {
    videoId: item.videoId,
    title: item.title,
    channelId: item.channelId,
    channelTitle: item.channelTitle,
    publishedAt: item.publishedAt,
    isShort,
    outlierRatio: item.ratio?.outlierRatio ?? null,
    ratio: item.ratio || null,
    pacing: item.pacing || null,
    studioFolds: item.studioFoldsHint ?? null,
    meta: {
      videoId: item.videoId,
      title: item.title,
      channelId: item.channelId,
      channelTitle: item.channelTitle,
      publishedAt: item.publishedAt,
      durationSeconds: item.durationSec ?? null,
      viewCount: item.stats?.viewCount ?? 0,
      likeCount: item.stats?.likeCount ?? 0,
      commentCount: item.stats?.commentCount ?? 0,
      thumbnail: `https://i.ytimg.com/vi/${item.videoId}/mqdefault.jpg`,
    },
    analysis: item.analysis || {},
    frames: [],
  };
}

const execFileAsync = promisify(execFile);
const projectDir = dirname(dirname(fileURLToPath(import.meta.url)));

// 연결 지도는 데이터(발행·예약·수집 기록)가 바뀌어도 누가 다시 만들기 전엔 그대로였다(2026-12-04 블로그 발행 뒤 "대표님 확인 대기" 남음).
// 지도를 열거나 열린 화면이 물을 때, 만든 지 1분이 넘었으면 지금 데이터로 다시 만든다. 동시에 여러 번 불려도 한 번만 만든다.
const WORKFLOW_MAP_MAX_AGE_MS = 60 * 1000;
let workflowMapBuilding = null;
const serverStartedAtMs = Date.now();
let remotePullInFlight = null;
// 지도는 늘 따로 띄운 node로 만든다(2026-12-04): 서버 안에서 불러오면 서버를 켠 뒤 고친 지도 코드가 반영되지 않아,
// 옛 코드로 만든 지도가 새 지도를 덮어썼다. 따로 띄우면 매번 지금 디스크에 있는 코드로 만든다.
function regenerateWorkflowMap({run = execFile} = {}) {
  return new Promise((resolveRun, rejectRun) => {
    run(process.execPath, [join(projectDir, 'scripts', 'workflow-map.mjs')], {cwd: projectDir, timeout: 120000, windowsHide: true, maxBuffer: 10 * 1024 * 1024}, (err) => (err ? rejectRun(err) : resolveRun())); // allow-literal: 지도 만들기 상한 2분
  });
}

async function ensureFreshWorkflowMap() {
  const viewerPath = join(projectDir, 'knowledge', 'workflow-map', 'viewer.html');
  const ageMs = existsSync(viewerPath) ? Date.now() - statSync(viewerPath).mtimeMs : Infinity;
  if (ageMs > WORKFLOW_MAP_MAX_AGE_MS) {
    if (!workflowMapBuilding) {
      workflowMapBuilding = regenerateWorkflowMap()
        .finally(() => { workflowMapBuilding = null; });
    }
    await workflowMapBuilding;
  }
  return viewerPath;
}
const envPath = join(projectDir, '.env');
const tokenPath = join(projectDir, '.youtube-oauth-token.json');
const youtubeDataDir = join(projectDir, 'data', 'youtube');
const catalogPath = join(youtubeDataDir, 'catalog.json');
const latestSnapshotPath = join(youtubeDataDir, 'analytics-latest.json');
const commentsPath = join(youtubeDataDir, 'comments.json');
const packagingRegistryPath = join(youtubeDataDir, 'packaging-registry.json');
const videoReachManualPath = join(youtubeDataDir, 'video-reach-manual.json');
const outputCommentsDir = join(youtubeDataDir, 'outlier-comments');
const outputInsightsDir = join(projectDir, 'output', 'insights');
const outputScriptInsightsDir = join(projectDir, 'output', 'script-insights');
const studioResearchPath = join(youtubeDataDir, 'studio-research.json');
const audienceDnaPath = join(youtubeDataDir, 'audience-dna.json');
const analysisFailuresPath = join(youtubeDataDir, 'analysis-failures.json');
const successPatternsPath = join(youtubeDataDir, 'success-patterns.json');
// 실제로 제작·예약·공개까지 간 소재의 영구 이력. 다음 기획이 같은 소재를 다시 고르지 않게 막는다
// (2026-09-04 신설. 아이디어 보드 화면은 2026-11-11에 지웠고 이 이력은 기획 스킬이 등록한다).
const ideaBoardHistoryPath = join(youtubeDataDir, 'idea-board-history.json');
const publishRulesPath = join(youtubeDataDir, 'publish-rules.json');
const globalUploadPackagesDir = join(projectDir, 'output', 'upload-packages');
const contentDir = join(projectDir, 'content');
const studioExportDir = resolve(process.env.YOUTUBE_STUDIO_EXPORT_DIR || join(projectDir, 'imports', 'youtube-studio'));
// 스캔이 끝난 Studio 폴더는 여기로 옮긴다. studioExportDir "안"이 아니라 형제 폴더인 이유:
// studio-auto-ingest.mjs가 studioExportDir을 재귀 감시하고 있어서, 그 안에서 폴더를 옮기면
// 매번 change 이벤트가 다시 발생한다(무해하긴 하지만 불필요한 노이즈). 감시 범위 밖에 둔다.
const studioArchiveDir = join(dirname(studioExportDir), 'youtube-studio-archive');
const downloadsDir = resolve(process.env.YOUTUBE_STUDIO_DOWNLOADS_DIR || join(process.env.USERPROFILE || process.env.HOME || '', 'Downloads'));
const port = Number(process.env.YOUTUBE_ANALYTICS_PORT || 3001);
const redirectUri = `http://localhost:${port}/oauth2callback`;

const sseClients = new Set();
const notifyClients = (event, data) => {
  for (const client of sseClients) {
    try {
      client.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    } catch {
      sseClients.delete(client);
    }
  }
};

const loadEnv = async () => {
  if (!existsSync(envPath)) return;
  const text = await readFile(envPath, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]]) continue;
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    process.env[match[1]] = value;
  }
};

await loadEnv();

const clientId = process.env.YOUTUBE_CLIENT_ID;
const clientSecret = process.env.YOUTUBE_CLIENT_SECRET;
const youtubeApiKey = process.env.YOUTUBE_API_KEY;
const requiredMissing = [
  ['YOUTUBE_CLIENT_ID', clientId],
  ['YOUTUBE_CLIENT_SECRET', clientSecret],
].filter(([, value]) => !value).map(([name]) => name);

const states = new Set();

const json = (res, status, data) => {
  if (!res || res.writableEnded || res.destroyed) return;
  if (res.headersSent) {
    try { res.end(); } catch { /* 이미 닫힌 연결 */ }
    return;
  }
  res.writeHead(status, {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'});
  res.end(JSON.stringify(data));
};

const redirect = (res, location) => {
  if (!res || res.writableEnded || res.destroyed) return;
  if (res.headersSent) {
    try { res.end(); } catch { /* 이미 닫힌 연결 */ }
    return;
  }
  res.writeHead(302, {Location: location, 'Cache-Control': 'no-store'});
  res.end();
};

// 정적 이미지·미디어 스트림은 파일 오류(삭제·잠금·폴더 오지정)나 브라우저 조기 중단 시 서버 전체가 꺼지지 않게 반드시 오류·닫힘을 받는다(2026-12-09).
const pipeFileSafe = (res, filePath, headers) => {
  try {
    if (!existsSync(filePath) || !statSync(filePath).isFile()) {
      return json(res, 404, {error: '파일을 찾을 수 없습니다.'});
    }
  } catch (err) {
    return json(res, 404, {error: err?.message || '파일을 열 수 없습니다.'});
  }
  const stream = createReadStream(filePath);
  stream.on('error', (err) => {
    console.warn('[Media Stream Error]', filePath, err?.code || err?.message || err);
    if (!res.headersSent && !res.writableEnded && !res.destroyed) {
      json(res, err?.code === 'ENOENT' ? 404 : 500, {error: '파일을 읽는 중 오류가 발생했습니다.'});
    } else if (!res.destroyed) {
      try { res.destroy(); } catch { /* 이미 닫힘 */ }
    }
  });
  res.on('close', () => {
    if (!stream.destroyed) stream.destroy();
  });
  if (!res.headersSent && !res.writableEnded && !res.destroyed) {
    res.writeHead(200, headers);
  }
  stream.pipe(res);
};

const loadToken = async () => {
  if (!existsSync(tokenPath)) return null;
  try {
    return JSON.parse(await readFile(tokenPath, 'utf8'));
  } catch {
    return null;
  }
};

const readJsonBody = async (req) => {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 50 * 1024 * 1024) throw new Error('요청 데이터가 너무 큽니다 (50MB 초과).');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
};

const saveToken = async (token, previous = {}) => {
  const saved = {
    ...previous,
    ...token,
    refresh_token: token.refresh_token || previous.refresh_token,
    expires_at: Date.now() + Number(token.expires_in || 3600) * 1000,
  };
  await writeFile(tokenPath, JSON.stringify(saved, null, 2), 'utf8');
  return saved;
};

const tokenRequest = async (params) => {
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: {'Content-Type': 'application/x-www-form-urlencoded'},
    body: new URLSearchParams(params),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error_description || data.error || 'Google token request failed');
  return data;
};

const getAccessToken = async () => {
  const token = await loadToken();
  if (!token) return null;
  if (token.access_token && token.expires_at > Date.now() + 60_000) return token.access_token;
  if (!token.refresh_token) return null;
  try {
    const refreshed = await tokenRequest({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: token.refresh_token,
      grant_type: 'refresh_token',
    });
    return (await saveToken(refreshed, token)).access_token;
  } catch (err) {
    console.warn('[OAuth] 토큰 갱신 실패 (재인증 필요):', err.message);
    return null;
  }
};

const googleGet = async (url, accessToken) => {
  const response = await fetch(url, {headers: accessToken ? {Authorization: `Bearer ${accessToken}`} : {}});
  const data = await response.json();
  if (!response.ok) {
    const message = data?.error?.message || `Google API request failed (${response.status})`;
    const error = new Error(message);
    error.status = response.status;
    throw error;
  }
  return data;
};

const googleGetAllPages = async (url, accessToken) => {
  const items = [];
  let pageToken = '';
  do {
    const requestUrl = new URL(url);
    if (pageToken) requestUrl.searchParams.set('pageToken', pageToken);
    const page = await googleGet(requestUrl.toString(), accessToken);
    items.push(...(page.items || []));
    pageToken = page.nextPageToken || '';
  } while (pageToken);
  return items;
};

// 쇼츠인지는 길이로 알 수 없다 — 유튜브 쇼츠는 최대 3분이라 "60초 이하" 기준이면 64초·86초 쇼츠가
// 롱폼으로 잘못 들어간다(2026-11-06 확인: 이 때문에 영상별 롱폼 합계가 공식 집계보다 1,993회 많았다).
// 유튜브가 채널마다 자동으로 두는 쇼츠 전용 재생목록(UC…→UUSH…)을 기준으로 삼는다. 이 목록의 조회수
// 합은 Analytics의 쇼츠 집계와 정확히 일치했다. 공개 영상만 들어 있어서 예약·비공개 영상은 길이로 판정한다.
const getChannelShortsIds = async (channelId, accessToken) => {
  if (!channelId?.startsWith('UC')) return null;
  try {
    const items = await googleGetAllPages(
      `https://www.googleapis.com/youtube/v3/playlistItems?part=contentDetails&maxResults=50&playlistId=UUSH${channelId.slice(2)}`,
      accessToken,
    );
    return new Set(items.map((item) => item.contentDetails?.videoId).filter(Boolean));
  } catch (err) {
    if (err.status === 404) return new Set(); // 쇼츠가 하나도 없는 채널은 이 재생목록 자체가 없다
    console.warn('[Shorts] 쇼츠 재생목록을 못 읽어 길이 기준으로 대신합니다:', err.message);
    return null;
  }
};

const chunks = (values, size) => Array.from({length: Math.ceil(values.length / size)}, (_, index) => values.slice(index * size, (index + 1) * size));

const mapConcurrent = async (items, limit, fn) => {
  const results = new Array(items.length);
  let index = 0;
  const workers = new Array(Math.min(limit, items.length)).fill(0).map(async () => {
    while (index < items.length) {
      const i = index++;
      try {
        results[i] = await fn(items[i], i);
      } catch (err) {
        results[i] = null;
      }
    }
  });
  await Promise.all(workers);
  return results;
};

let fileWriteQueue = Promise.resolve();
const saveJson = (path, value) => {
  fileWriteQueue = fileWriteQueue.then(async () => {
    await mkdir(dirname(path), {recursive: true});
    const tmpPath = `${path}.tmp.${Date.now()}`;
    await writeFile(tmpPath, JSON.stringify(value, null, 2), 'utf8');
    try {
      await rename(tmpPath, path);
    } catch (_) {
      await writeFile(path, JSON.stringify(value, null, 2), 'utf8');
      await unlink(tmpPath).catch(() => {});
    }
  }).catch(err => {
    console.error('saveJson error on', path, err);
  });
  return fileWriteQueue;
};

const loadJson = async (path, fallback = null) => {
  if (!existsSync(path)) return fallback;
  try { return JSON.parse(await readFile(path, 'utf8')); } catch { return fallback; }
};

let analysisStateLock = Promise.resolve();
const withAnalysisStateLock = (fn) => {
  const run = analysisStateLock.then(() => fn());
  analysisStateLock = run.catch(() => {});
  return run;
};
const deletedOrphanTimestamps = new Map();

// 시장 수요 레이더에서 키워드 전체(또는 영상 하나)를 지울 때 공통으로 쓰는 "고아 데이터 청소"
// 로직(2026-09-13). 호출부가 이미 market-demand.json에서 해당 videoId를 뺀 뒤, "이 videoId를
// 아직도 참조하는 키워드가 남아있는지" 확인해서 orphanedVideoIds만 여기로 넘겨준다 — 이 함수는
// 그 확인을 하지 않고 넘어온 목록을 그대로 지운다(호출부 책임).
const cascadeDeleteOrphanedVideoData = async (orphanedVideoIds) => {
  let deletedReportFiles = 0;
  let removedDnaEntries = 0;
  if (!orphanedVideoIds.length) return {deletedReportFiles, removedDnaEntries};

  const deletedAt = Date.now();
  for (const vid of orphanedVideoIds) {
    deletedOrphanTimestamps.set(vid, deletedAt);
    for (const dir of [outputInsightsDir, outputScriptInsightsDir]) {
      try {
        if (!existsSync(dir)) continue;
        const files = await readdir(dir);
        const match = files.find((f) => f.endsWith(`_${vid}.md`));
        if (match) {
          await unlink(join(dir, match));
          deletedReportFiles++;
        }
      } catch {}
    }
  }

  await withAnalysisStateLock(async () => {
    const failuresStore = await loadJson(analysisFailuresPath, {schemaVersion: 1, entries: {}});
    let failuresChanged = false;
    for (const vid of orphanedVideoIds) {
      if (failuresStore.entries[vid]) {
        delete failuresStore.entries[vid];
        failuresChanged = true;
      }
    }
    if (failuresChanged) await saveJson(analysisFailuresPath, failuresStore);

    // 시청자DNA는 여러 영상에서 뽑힌 문구가 하나의 항목으로 병합돼 있으므로(upsertAudienceDna
    // 참고), 이번에 지우는 영상이 남긴 출처(sources)만 걷어내고 — 다른 영상도 이 항목의 출처라면
    // 항목 자체는 채널 전체 지식으로 남긴다. 출처가 완전히 0개가 되면(이 영상들에서만 나온
    // 문구였다는 뜻) 그때만 항목째로 지운다.
    const dnaStore = await loadJson(audienceDnaPath, {schemaVersion: 1, entries: []});
    const orphanSet = new Set(orphanedVideoIds);
    const keptEntries = [];
    let dnaChanged = false;
    for (const entry of dnaStore.entries || []) {
      const beforeLen = (entry.sources || []).length;
      const removedCount = (entry.sources || []).filter((s) => orphanSet.has(s.videoId)).length;
      if (removedCount === 0) { keptEntries.push(entry); continue; }
      dnaChanged = true;
      entry.sources = (entry.sources || []).filter((s) => !orphanSet.has(s.videoId));
      if (entry.sources.length === 0 && beforeLen > 0) {
        removedDnaEntries++;
        continue; // 항목째로 제외
      }
      entry.occurrences = Math.max(1, (entry.occurrences || 1) - removedCount);
      keptEntries.push(entry);
    }
    if (dnaChanged) {
      dnaStore.entries = keptEntries;
      dnaStore.updatedAt = new Date().toISOString();
      await saveJson(audienceDnaPath, dnaStore);
    }
  });

  return {deletedReportFiles, removedDnaEntries};
};


const parseCsvRows = (text) => {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let index = 0; index < text.length; index++) {
    const char = text[index];
    const next = text[index + 1];
    if (char === '"') {
      if (quoted && next === '"') {
        cell += '"';
        index++;
      } else {
        quoted = !quoted;
      }
    } else if (char === ',' && !quoted) {
      row.push(cell);
      cell = '';
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && next === '\n') index++;
      row.push(cell);
      if (row.some((item) => item.trim())) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += char;
    }
  }
  row.push(cell);
  if (row.some((item) => item.trim())) rows.push(row);
  return rows;
};

const normalizeTitle = (value) => String(value || '').normalize('NFKC').replace(/\s+/g, ' ').trim().toLowerCase();
const cleanHeader = (s) => String(s || '').replace(/^\uFEFF/, '').toLowerCase().replace(/[\s_()%·.\-/]/g, '');
const columnIndex = (headers, aliases) => {
  const normalized = headers.map(cleanHeader);
  const exact = normalized.findIndex((h) => aliases.some((a) => h === a));
  return exact >= 0 ? exact : normalized.findIndex((h) => aliases.some((a) => h.includes(a)));
};

// Studio의 CTR 칸은 이미 % 값이고 % 기호가 없다. 1 이하를 비율로 보고 100을 곱하면 0.79%가 79%로 저장된다.
const numeric = (value) => {
  const raw = String(value ?? '').trim();
  const s = raw.replace(/,/g, '').replace(/%/g, '');
  if (!s || s === '—' || s === '-') return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

const durationSeconds = (iso) => {
  const match = String(iso || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const [, h, m, s] = match;
  return Number(h || 0) * 3600 + Number(m || 0) * 60 + Number(s || 0);
};

const dateRange = () => {
  const end = new Date();
  end.setUTCDate(end.getUTCDate() - 2);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 89);
  return {
    startDate: start.toISOString().slice(0, 10),
    endDate: end.toISOString().slice(0, 10),
  };
};

const analyticsQuery = (token, params) => googleGet(
  `https://youtubeanalytics.googleapis.com/v2/reports?${new URLSearchParams({ids: 'channel==MINE', ...params})}`,
  token,
);

const optionalAnalyticsQuery = async (token, params) => {
  try {
    return await analyticsQuery(token, params);
  } catch (error) {
    return {columnHeaders: [], rows: []};
  }
};

const rowObjects = (report) => {
  const headers = (report.columnHeaders || []).map((header) => header.name);
  return (report.rows || []).map((row) => Object.fromEntries(row.map((value, index) => [headers[index], value])));
};

const cleanForMatch = (s) => String(s || '')
  .normalize('NFKC')
  .toLowerCase()
  .replace(/[\uFEFF]/g, '')
  .replace(/[_|:?*"<>\\/\u2013\u2014#~`'’“”()[\]{}!,.]/g, ' ')
  .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, '')
  .replace(/\s+/g, ' ')
  .trim();

const findMatchingVideoId = (folderTitle, allCandidates) => {
  const cleanedFolder = cleanForMatch(folderTitle);
  if (!cleanedFolder) return null;

  // Direct exact match
  let exact = allCandidates.filter(c => cleanForMatch(c.title) === cleanedFolder);
  let ids = Array.from(new Set(exact.map(c => String(c.videoId || c.video || '')).filter(id => /^[A-Za-z0-9_-]{11}$/.test(id))));
  if (ids.length === 1) return ids[0];

  // Prefix or Substring match
  let partial = allCandidates.filter(c => {
    const cleaned = cleanForMatch(c.title);
    if (!cleaned) return false;
    return cleaned === cleanedFolder ||
      cleaned.startsWith(cleanedFolder) ||
      cleanedFolder.startsWith(cleaned) ||
      (cleanedFolder.length > 15 && cleaned.includes(cleanedFolder.slice(0, 25))) ||
      (cleaned.length > 15 && cleanedFolder.includes(cleaned.slice(0, 25)));
  });
  ids = Array.from(new Set(partial.map(c => String(c.videoId || c.video || '')).filter(id => /^[A-Za-z0-9_-]{11}$/.test(id))));
  if (ids.length === 1) return ids[0];

  return null;
};

const getLocalPackageThumbnailMap = async () => {
  const uploadDir = join(projectDir, 'output', 'upload-packages');
  const map = {};
  if (!existsSync(uploadDir)) return map;
  try {
    const entries = await readdir(uploadDir, { withFileTypes: true });
    for (const ent of entries) {
      if (!ent.isDirectory()) continue;
      const metaPath = join(uploadDir, ent.name, 'metadata.json');
      const thumbPng = join(uploadDir, ent.name, 'thumbnail.png');
      const thumbJpg = join(uploadDir, ent.name, 'thumbnail.jpg');
      const thumbPath = existsSync(thumbPng) ? thumbPng : (existsSync(thumbJpg) ? thumbJpg : null);
      if (existsSync(metaPath) && thumbPath) {
        try {
          const meta = await loadJson(metaPath);
          const vId = meta.youtube?.videoId || meta.videoId;
          if (vId) map[vId] = relative(projectDir, thumbPath);
        } catch (e) {}
      }
    }
  } catch (e) {}
  return map;
};

const scanStudioExportFolders = async (videos = [], packagingRegistry = {items: []}) => {
  if (!existsSync(studioExportDir)) return {imported: 0, unchanged: 0, skipped: [], waiting: [], directory: studioExportDir, autoProcessed: false};
  const entries = await readdir(studioExportDir, {withFileTypes: true});
  const folders = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);

  let candidateVideos = [...videos];
  if (candidateVideos.length === 0) {
    const catalog = await loadJson(catalogPath);
    if (catalog?.videos) candidateVideos = catalog.videos;
  }
  const candidateItems = [...candidateVideos, ...(packagingRegistry?.items || [])];

  const reach = await loadJson(videoReachManualPath) || {schemaVersion: 1, videos: {}};
  const skipped = [], waiting = [];
  let imported = 0, unchanged = 0;
  // 데이터를 reach에 무사히 반영한(=더 이상 원본 CSV가 필요 없는) 폴더만 모아뒀다가,
  // 스캔이 다 끝나고 JSON 저장까지 성공한 뒤에 archive로 옮긴다.
  const capturedFolders = [];

  for (const folder of folders) {
    const match = folder.match(/^콘텐츠\s+([0-9]{4}-[0-9]{2}-[0-9]{2})_([0-9]{4}-[0-9]{2}-[0-9]{2})\s+(.+)$/);
    if (!match) {
      skipped.push({folder, reason: '폴더명 형식 불일치'});
      continue;
    }
    const [, startDate, endDate, folderTitle] = match;
    const csvPath = join(studioExportDir, folder, '표 데이터.csv');
    if (!existsSync(csvPath)) {
      skipped.push({folder, reason: '표 데이터.csv 파일 없음'});
      continue;
    }

    try {
      const csvText = await readFile(csvPath, 'utf8');
      const rows = parseCsvRows(csvText);
      if (rows.length < 2) {
        skipped.push({folder, reason: '표 데이터.csv 내용 부족'});
        continue;
      }
      const headers = rows[0];
      const impressionsIndex = columnIndex(headers, ['impressions', '노출수', '노출', '썸네일노출수', '썸네일노출']);
      const ctrIndex = columnIndex(headers, ['impressionsclickthroughrate', '노출클릭률', '노출수클릭률', '썸네일클릭률', '썸네일노출클릭률', '클릭률', 'ctr']);
      if (impressionsIndex < 0 || ctrIndex < 0) {
        skipped.push({folder, reason: '노출수 또는 CTR 컬럼 없음'});
        continue;
      }

      const periodKey = `${startDate}_${endDate}`;

      // Check if this is a channel-wide multi-video export (where rows contain individual video IDs)
      const isMultiVideoExport = rows.length > 2 && rows.slice(1, 5).some(r => {
        const idCol = String(r[0] || '').trim();
        return /^[A-Za-z0-9_-]{11}$/.test(idCol) || candidateItems.some(v => v.videoId === idCol);
      });

      if (isMultiVideoExport) {
        let folderImported = 0;
        for (let i = 1; i < rows.length; i++) {
          const r = rows[i];
          const rawId = String(r[0] || '').trim();
          const rawTitle = String(r[1] || '').trim();
          if (!rawId || rawId === '합계' || rawId.toLowerCase() === 'total') continue;

          let vId = null;
          if (/^[A-Za-z0-9_-]{11}$/.test(rawId)) {
            vId = rawId;
          } else {
            vId = findMatchingVideoId(rawTitle || rawId, candidateItems);
          }

          if (!vId) continue;

          const impressions = numeric(r[impressionsIndex]);
          const ctr = numeric(r[ctrIndex]);
          if (impressions == null && ctr == null) continue;

          reach.videos[vId] ||= { videoId: vId, windows: {}, periods: {} };
          reach.videos[vId].periods ||= {};
          const current = reach.videos[vId].periods[periodKey];
          if (current && current.impressions === Math.round(impressions || 0) && current.ctr === toStoredCtr(ctr)) {
            unchanged++;
            continue;
          }
          reach.videos[vId].periods[periodKey] = {
            startDate,
            endDate,
            impressions: Math.round(impressions || 0),
            // CTR 칸이 비면 0이 아니라 null(없음). 0으로 저장하면 실제 CTR 0%로 판정된다(점검 3번).
            ctr: toStoredCtr(ctr),
            packageId: `youtube-${vId}`,
            source: 'youtube-studio-channel-export',
            sourceFolder: folder,
            importedAt: new Date().toISOString(),
          };
          imported++;
          folderImported++;
        }
        capturedFolders.push(folder);
        continue;
      }

      // Single Video Export matching by folderTitle
      const videoId = findMatchingVideoId(folderTitle, candidateItems);
      if (!videoId) {
        skipped.push({folder, reason: '영상 연결 실패'});
        continue;
      }

      const totalRow = rows.slice(1).find((r) => ['합계', 'total'].includes(normalizeTitle(r[0] || ''))) || rows[1];
      const impressions = numeric(totalRow[impressionsIndex]);
      const ctr = numeric(totalRow[ctrIndex]);
      if (impressions == null || ctr == null) {
        skipped.push({folder, reason: '노출수/CTR 수치 변환 실패'});
        continue;
      }

      reach.videos[videoId] ||= {videoId, windows: {}, periods: {}};
      reach.videos[videoId].periods ||= {};
      const current = reach.videos[videoId].periods[periodKey];
      if (current && current.impressions === Math.round(impressions) && current.ctr === ctr) {
        unchanged++;
        capturedFolders.push(folder);
        continue;
      }
      reach.videos[videoId].periods[periodKey] = {
        startDate,
        endDate,
        impressions: Math.round(impressions),
        ctr,
        packageId: `youtube-${videoId}`,
        source: 'youtube-studio-folder',
        sourceFolder: folder,
        importedAt: new Date().toISOString(),
      };
      imported++;
      capturedFolders.push(folder);
    } catch (err) {
      skipped.push({folder, reason: `CSV 읽기 오류: ${err.message}`});
    }
  }

  reach.lastFolderScan = {
    directory: studioExportDir,
    scanned: folders.length,
    imported,
    unchanged,
    waiting,
    skipped,
    scannedAt: new Date().toISOString(),
  };

  if (imported > 0) {
    reach.updatedAt = new Date().toISOString();
    await saveJson(videoReachManualPath, reach);
  }

  // reach에 이미 반영된(새로 가져왔든, 예전에 가져와서 unchanged든) 폴더는 원본 CSV로서 더 이상
  // 필요 없다 — JSON 저장이 끝난 뒤에만 옮겨서, 저장 도중 문제가 생겨도 원본이 남아있게 한다.
  let archived = 0;
  if (capturedFolders.length > 0) {
    await mkdir(studioArchiveDir, {recursive: true});
    for (const folder of capturedFolders) {
      try {
        const from = join(studioExportDir, folder);
        let to = join(studioArchiveDir, folder);
        if (existsSync(to)) to = join(studioArchiveDir, `${folder}_${Date.now()}`);
        await rename(from, to);
        archived++;
      } catch (err) {
        console.error(`[Studio Scan] 폴더 보관 실패 (${folder}):`, err.message);
      }
    }
  }
  reach.lastFolderScan.archived = archived;

  return {imported, unchanged, skipped, waiting, archived, directory: studioExportDir, autoProcessed: true, totalScanned: folders.length};
};

const getDashboard = async (accessToken) => {
  const {startDate, endDate} = dateRange();
  const channelData = await googleGet(
    'https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails&mine=true',
    accessToken,
  );
  const channel = channelData.items?.[0];
  if (!channel) throw new Error('승인한 계정에서 YouTube 채널을 찾지 못했습니다.');
  // 다른 채널의 숫자로 우리 채널 데이터를 덮어쓰지 않도록 저장 전에 멈춘다.
  if (!isOurChannel(channel.id)) {
    const error = new Error(`지금 연동된 채널은 "${channel.snippet?.title}"입니다. 재연동해서 "이해하면 쉬운 영어" 채널을 고르세요.`);
    error.status = 409;
    throw error;
  }

  const uploadsPlaylist = channel.contentDetails?.relatedPlaylists?.uploads;
  const uploadItems = uploadsPlaylist ? await googleGetAllPages(
    `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&playlistId=${encodeURIComponent(uploadsPlaylist)}&maxResults=50`,
    accessToken,
  ) : [];
  let recentVideos = uploadItems.map((item) => ({
    videoId: item.contentDetails?.videoId,
    title: item.snippet?.title,
    publishedAt: item.contentDetails?.videoPublishedAt || item.snippet?.publishedAt,
    thumbnail: item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.default?.url || (item.contentDetails?.videoId ? `https://i.ytimg.com/vi/${item.contentDetails.videoId}/mqdefault.jpg` : ''),
  })).filter((item) => item.videoId);

  const detailItems = [];
  for (const batch of chunks(recentVideos.map((video) => video.videoId), 50)) {
    if (!batch.length) continue;
    const details = await googleGet(`https://www.googleapis.com/youtube/v3/videos?part=snippet,contentDetails,status,statistics&id=${encodeURIComponent(batch.join(','))}`, accessToken);
    detailItems.push(...(details.items || []));
  }
  const detailsById = Object.fromEntries(detailItems.map((item) => [item.id, item]));
  recentVideos = recentVideos.map((video) => {
    const detail = detailsById[video.videoId] || {};
    return {
      ...video,
      description: detail.snippet?.description || '',
      tags: detail.snippet?.tags || [],
      categoryId: detail.snippet?.categoryId || null,
      defaultLanguage: detail.snippet?.defaultLanguage || null,
      duration: detail.contentDetails?.duration || '',
      durationSeconds: durationSeconds(detail.contentDetails?.duration),
      thumbnail: detail.snippet?.thumbnails?.maxres?.url || detail.snippet?.thumbnails?.high?.url || detail.snippet?.thumbnails?.medium?.url || video.thumbnail,
      privacyStatus: detail.status?.privacyStatus || null,
      scheduledPublishAt: detail.status?.publishAt || null,
      statistics: detail.statistics || {},
      url: `https://youtu.be/${video.videoId}`,
    };
  });

  const shortsIds = await getChannelShortsIds(channel.id, accessToken);
  recentVideos = recentVideos.map((video) => ({...video, format: resolveVideoFormat(video, shortsIds)}));

  const playlistItems = await googleGetAllPages('https://www.googleapis.com/youtube/v3/playlists?part=snippet,contentDetails&mine=true&maxResults=50', accessToken);
  const playlists = playlistItems.map((item) => ({
    playlistId: item.id,
    title: item.snippet?.title || '',
    description: item.snippet?.description || '',
    itemCount: Number(item.contentDetails?.itemCount || 0),
    url: `https://www.youtube.com/playlist?list=${item.id}`,
  }));

  // 댓글 목록을 OAuth로 읽으려면 쓰기까지 되는 youtube.force-ssl 권한이 필요하다. 지금 권한(youtube.readonly)으로는
  // 항상 403이 나서, 아래 catch가 조용히 삼키는 바람에 전 영상 댓글이 0개로 저장되고 있었다(2026-11-06 확인).
  // 공개 댓글은 API 키로 읽을 수 있으므로 권한을 넓히지 않고 키를 쓴다. 비공개·예약 영상은 키로 못 읽으니 건너뛴다.
  const commentsByVideo = {};
  const commentErrors = new Set();
  await mapConcurrent(recentVideos, 6, async (video) => {
    if (youtubeApiKey && video.privacyStatus !== 'public') {
      commentsByVideo[video.videoId] = [];
      return;
    }
    try {
      const items = await googleGetAllPages(
        `https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&videoId=${encodeURIComponent(video.videoId)}&maxResults=100${youtubeApiKey ? `&key=${encodeURIComponent(youtubeApiKey)}` : ''}`,
        youtubeApiKey ? null : accessToken,
      );
      commentsByVideo[video.videoId] = items.map((item) => {
        const top = item.snippet?.topLevelComment?.snippet;
        return {
          commentId: item.id,
          author: top?.authorDisplayName,
          authorChannelUrl: top?.authorChannelUrl,
          text: top?.textDisplay,
          likeCount: Number(top?.likeCount || 0),
          publishedAt: top?.publishedAt,
          isChannelOwner: top?.authorChannelId?.value === channel.id,
          // 답 수(누가 답했든). 시작 브리핑이 "답 없는 새 댓글"을 세는 데 쓴다(2026-11-09).
          replyCount: Number(item.snippet?.totalReplyCount || 0),
        };
      });
    } catch (err) {
      if (!/disabled/i.test(err.message)) commentErrors.add(err.message); // 댓글을 꺼 둔 영상은 오류가 아니다
      commentsByVideo[video.videoId] = [];
    }
  });
  if (commentErrors.size) console.warn(`[Comments] 댓글 수집 실패: ${[...commentErrors].join(' / ')}`);

  // 2026-11-10: 수동/추론 분류기 폐지. 추후 업로드 패키징 개편 시 status.json 기반 자동 연결로 이관
  const classifications = {};

  // 시작 브리핑의 "쇼츠→롱폼" 줄은 최근 7일 유입 경로를 따로 받는다(90일 합계로는 이번 주 변화를 못 본다, 2026-11-09).
  const traffic7dStart = new Date(Date.parse(`${endDate}T00:00:00Z`) - 6 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const [summaryReport, dailyReport, topReport, contentTypeReport, trafficReport, searchReport, traffic7dReport] = await Promise.all([
    analyticsQuery(accessToken, {
      startDate,
      endDate,
      metrics: 'views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained,subscribersLost',
    }),
    analyticsQuery(accessToken, {
      startDate,
      endDate,
      dimensions: 'day',
      metrics: 'views,estimatedMinutesWatched,subscribersGained,subscribersLost',
      sort: 'day',
    }),
    analyticsQuery(accessToken, {
      startDate,
      endDate,
      dimensions: 'video',
      metrics: 'views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,subscribersGained,subscribersLost,likes,comments',
      sort: '-views',
      maxResults: '200',
    }),
    optionalAnalyticsQuery(accessToken, {
      startDate,
      endDate,
      dimensions: 'creatorContentType',
      metrics: 'views,estimatedMinutesWatched,subscribersGained,subscribersLost',
      sort: '-views',
    }),
    optionalAnalyticsQuery(accessToken, {
      startDate,
      endDate,
      dimensions: 'insightTrafficSourceType',
      metrics: 'views,estimatedMinutesWatched',
      sort: '-views',
    }),
    optionalAnalyticsQuery(accessToken, {
      startDate,
      endDate,
      dimensions: 'insightTrafficSourceDetail',
      metrics: 'views,estimatedMinutesWatched',
      filters: 'insightTrafficSourceType==YT_SEARCH',
      sort: '-views',
      maxResults: '15',
    }),
    optionalAnalyticsQuery(accessToken, {
      startDate: traffic7dStart,
      endDate,
      dimensions: 'insightTrafficSourceType',
      metrics: 'views,estimatedMinutesWatched',
      sort: '-views',
    }),
  ]);

  const summary = rowObjects(summaryReport)[0] || {};
  const daily = rowObjects(dailyReport);
  const topRows = rowObjects(topReport);
  const videoMetrics = new Map(topRows.map((row) => [row.video, row]));

  const formatById = new Map(recentVideos.map((video) => [video.videoId, video.format]));
  const videoPerformance = topRows.map((row) => {
    const detail = detailsById[row.video] || {};
    const views = Number(row.views || 0);
    const net = Number(row.subscribersGained || 0) - Number(row.subscribersLost || 0);
    return {
      ...row,
      title: detail.snippet?.title || row.video,
      publishedAt: detail.snippet?.publishedAt || '',
      thumbnail: detail.snippet?.thumbnails?.maxres?.url || detail.snippet?.thumbnails?.high?.url || detail.snippet?.thumbnails?.medium?.url || (row.video ? `https://i.ytimg.com/vi/${row.video}/mqdefault.jpg` : ''),
      durationSeconds: durationSeconds(detail.contentDetails?.duration),
      creatorContentType: (formatById.get(row.video) || resolveVideoFormat({durationSeconds: durationSeconds(detail.contentDetails?.duration)}, null)) === 'SHORTS' ? 'SHORTS' : 'VIDEO_ON_DEMAND',
      subscriberNet: net,
      subscribersPerThousandViews: views > 0 ? (net / views) * 1000 : 0,
      classification: classifications[row.video] || null,
      url: `https://youtu.be/${row.video}`,
    };
  });

  const maxViews = Math.max(1, ...videoPerformance.map((v) => Number(v.views || 0)));
  const channelCRecommendations = recentVideos.filter((v) => v.durationSeconds >= 120).map((video) => {
    const metrics = videoMetrics.get(video.videoId) || {};
    const classification = classifications[video.videoId] || {};
    const views = Number(metrics.views || 0);
    const retention = Number(metrics.averageViewPercentage || 0);
    const relatedShorts = []; // 2026-11-10: 수동/추론 분류기 폐지 (추후 업로드 패키지 status.json 기반으로 복원 예정)
    const evidence = [metrics, ...relatedShorts].filter((row) => Number(row.views || 0) > 0);
    const evidenceViews = evidence.reduce((sum, row) => sum + Number(row.views || 0), 0);
    const evidenceSubscribers = evidence.reduce((sum, row) => sum + Number(row.subscriberNet ?? (Number(row.subscribersGained || 0) - Number(row.subscribersLost || 0))), 0);
    const weightedRetention = evidenceViews > 0
      ? evidence.reduce((sum, row) => sum + Number(row.averageViewPercentage || 0) * Number(row.views || 0), 0) / evidenceViews
      : 0;
    const subscriberRate = evidenceViews > 0 ? evidenceSubscribers / evidenceViews * 1000 : 0;
    const demandScore = Math.log10(evidenceViews + 1) / Math.log10(maxViews + 1);
    const reliability = evidenceViews / (evidenceViews + 100);
    const adjustedRetention = weightedRetention * reliability + 40 * (1 - reliability);
    const retentionScore = Math.min(adjustedRetention, 100) / 100;
    const bayesianSubscriberRate = evidenceSubscribers / (evidenceViews + 300) * 1000;
    const conversionScore = Math.min(Math.max(bayesianSubscriberRate, 0), 5) / 5;
    const score = Math.round((demandScore * 0.45 + retentionScore * 0.3 + conversionScore * 0.25) * 100);
    const strengths = [
      `근거 조회수 ${evidenceViews.toLocaleString('ko-KR')}`,
      weightedRetention > 0 ? `가중 시청률 ${weightedRetention.toFixed(1)}%` : null,
      relatedShorts.length ? `연결 쇼츠 ${relatedShorts.length}개 반영` : null,
      evidenceViews < 100 ? '표본 부족' : null,
    ].filter(Boolean);
    return {
      rank: 0,
      score,
      videoId: video.videoId,
      title: video.title,
      url: video.url,
      publishedAt: video.publishedAt,
      durationSeconds: video.durationSeconds,
      thumbnail: video.thumbnail,
      classification,
      confidence: evidenceViews >= 500 ? 'high' : evidenceViews >= 100 ? 'medium' : 'low',
      metrics: {views, averageViewPercentage: retention, subscriberNet: Number(metrics.subscriberNet || 0), subscribersPerThousandViews: Number(metrics.subscribersPerThousandViews || 0), evidenceViews, weightedRetention, evidenceSubscribers, evidenceSubscriberRate: subscriberRate},
      reason: strengths.join(' · '),
    };
  }).sort((a, b) => b.score - a.score).map((item, index) => ({...item, rank: index + 1}));

  const dashboard = {
    range: {startDate, endDate},
    channel: {
      id: channel.id,
      title: channel.snippet.title,
      thumbnail: channel.snippet.thumbnails?.default?.url,
      subscribers: Number(channel.statistics.subscriberCount || 0),
      totalViews: Number(channel.statistics.viewCount || 0),
      videos: Number(channel.statistics.videoCount || 0),
      url: `https://www.youtube.com/channel/${channel.id}`,
      subscribeUrl: `https://www.youtube.com/channel/${channel.id}?sub_confirmation=1`,
    },
    recentVideos,
    playlists,
    classifications,
    summary,
    daily,
    contentTypes: rowObjects(contentTypeReport),
    trafficSources: rowObjects(trafficReport),
    trafficSources7d: {startDate: traffic7dStart, endDate, rows: rowObjects(traffic7dReport)},
    searchTerms: rowObjects(searchReport),
    videoPerformance,
    topVideos: videoPerformance.slice(0, 15),
    channelCRecommendations: channelCRecommendations.slice(0, 10),
  };

  dashboard.packagingRegistry = await loadJson(packagingRegistryPath) || {schemaVersion: 1, items: []};
  dashboard.localThumbnails = await getLocalPackageThumbnailMap();
  dashboard.studioFolderScan = await scanStudioExportFolders(recentVideos, dashboard.packagingRegistry);
  dashboard.videoReachManual = await loadJson(videoReachManualPath) || {schemaVersion: 1, videos: {}};

  const syncedAt = new Date().toISOString();
  const snapshotId = syncedAt.replace(/[:.]/g, '-');
  const catalog = {
    schemaVersion: 1,
    syncedAt,
    channel: dashboard.channel,
    uploadsPlaylist,
    videos: recentVideos.map((video) => ({
      ...video,
      classification: classifications[video.videoId] || null,
      comments: commentsByVideo[video.videoId] || [],
      channelOwnerComments: (commentsByVideo[video.videoId] || []).filter((comment) => comment.isChannelOwner),
    })),
    playlists,
  };
  const snapshot = {schemaVersion: 1, snapshotId, syncedAt, ...dashboard};
  await saveJson(catalogPath, catalog);
  await saveJson(commentsPath, {schemaVersion: 1, syncedAt, commentsByVideo});
  // 동기화마다 snapshots/에 한 장씩 따로 쓰던 것은 읽는 곳이 없어 2026-11-12에 멈췄다(knowledge/data-consumption-map.md).
  await saveJson(latestSnapshotPath, snapshot);
  return {...dashboard, sync: {syncedAt, snapshotId, catalogPath, latestSnapshotPath, commentsPath, videoCount: recentVideos.length, playlistCount: playlists.length, commentCount: Object.values(commentsByVideo).flat().length}};
};

let memoryEpisodesSummary = null;
let lastEpisodesSummaryTime = 0;

let memoryUploadsForMatching = null;
let lastUploadsForMatchingTime = 0;

// 업로드 패키지의 videoId를 아직 모를 때, 제목으로 찾아 매칭하기 위한 채널 영상 목록.
// ⚠️ search.list(forMine=true)는 쓰지 않는다 — 여러 차례("몇 번이나 수정했는데 왜 같은 문제가
// 발생하지") 이 동기화가 실패한 진짜 원인이 여기 있었다(2026-09-20 근본 원인 확인). 그동안의
// 수정은 전부 제목 매칭 로직(제목 시안 A/B/C 누락, \r\n 버그)만 고쳤는데, search.list 자체가
// **비공개·예약 영상을 채널 소유자가 조회해도 색인 지연·누락으로 못 찾는 경우가 흔한**
// 구글 문서화된 한계가 있어 — 막 업로드해서 아직 "예약" 상태인 영상은 애초에 검색 결과에
// 안 잡힐 수 있다. 반면 채널 자신의 "업로드" 재생목록(playlistItems.list)은 소유자가 보면
// 공개 여부와 무관하게 전부 나온다 — 대시보드 메인 화면(getDashboard)이 이미 이 방식을 쓰고
// 있어서 신뢰성이 검증돼 있다. 비용도 오히려 더 싸다(search.list 100 unit vs
// playlistItems.list 1 unit). 5분 캐시로 여러 패키지를 동기화할 때 재호출을 피한다.
const getRecentUploadsForMatching = async (accessToken, {fresh = false} = {}) => {
  if (!fresh && memoryUploadsForMatching && (Date.now() - lastUploadsForMatchingTime < 5 * 60 * 1000)) {
    return memoryUploadsForMatching;
  }
  const channelData = await googleGet('https://www.googleapis.com/youtube/v3/channels?part=contentDetails&mine=true', accessToken);
  const uploadsPlaylist = channelData.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  if (!uploadsPlaylist) return [];
  const items = await googleGetAllPages(
    `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&playlistId=${encodeURIComponent(uploadsPlaylist)}&maxResults=50`,
    accessToken,
  );
  const result = items
    .map((item) => ({videoId: item.contentDetails?.videoId, title: item.snippet?.title}))
    .filter((v) => v.videoId);
  memoryUploadsForMatching = result;
  lastUploadsForMatchingTime = Date.now();
  return result;
};

// status.json은 업로드 패키지를 만든 시점에 한 번 적어둔 값이라, 예약 시각이 지나도 실제로
// 공개됐는지 아무도 다시 확인하지 않으면 영원히 "예약됨"으로 멈춰 있다(2026-09-05, 사용자가
// EP12가 실제로는 공개됐는데 대시보드는 계속 예약으로 표시하는 걸 발견). 예약 시각이 지난
// 패키지에 한해 유튜브 실제 상태를 확인해서 status.json을 갱신한다 — videoId를 이미 알면
// videos.list(1 unit)만 호출하고, 모르면 채널 업로드 목록에서 제목으로 찾아낸 뒤로는 videoId를
// 저장해 다음부터는 그 조회만 하게 한다. 5분에 한 번 이상은 확인하지 않는다.
// statusFile: 롱폼은 status.json, 쇼츠는 대시보드만 읽는 shorts-status.json(packageStatusSource 참고).
// 패키지마다 마지막으로 유튜브에 확인한 시각(메모리). 파일의 lastSyncedAt은 상태가 실제로 바뀔 때만 고친다(2026-11-24).
const packageStatusCheckedAt = new Map();
const syncUploadPackageStatusFromYouTube = async (pkgPath, statusData, title, titleCandidates, statusFile = 'status.json') => {
  if (!statusData?.status) return statusData; // status.json이 없는 옛 패키지
  // 공개일까지 유튜브 값으로 확인했으면 더 볼 게 없다. 예전 기록은 동기화한 시각이 공개일로 적혀 있어(최대 9일 차이)
  // 한 번씩 다시 확인해서 고친다. 예약일이 없는 패키지도 확인한다 — 안 그러면 EP22처럼 이미 공개된 영상이
  // 영원히 "업로드 대기"로 남는다(2026-11-06 확인).
  if (statusData.status === 'published' && statusData.publishedAtSource === 'youtube') return statusData;
  // 예약 시각이 아직 안 지났어도 동기화를 시도한다 — videoId가 없으면(막 업로드했을 수 있음)
  // 찾아서 기록해야 하고, 있어도 사용자가 유튜브 Studio에서 예약 시각을 바꿨을 수 있다(EP14에서
  // 실제로 20:00→08:00→20:00으로 바뀐 적 있음). "지난 것만 동기화"였던 예전 조건 때문에 막
  // 업로드해서 예약을 걸어도 패키징 카드에 반영이 안 되는 버그가 있었다(2026-09-11 확인).
  const checkKey = join(pkgPath, statusFile);
  const lastSyncedAt = Math.max(statusData.lastSyncedAt ? new Date(statusData.lastSyncedAt).getTime() : 0, packageStatusCheckedAt.get(checkKey) || 0);
  if (Date.now() - lastSyncedAt < 5 * 60 * 1000) return statusData;
  packageStatusCheckedAt.set(checkKey, Date.now());

  const accessToken = await getAccessToken();
  if (!accessToken) return statusData;

  try {
    let videoId = statusData.videoId || null;
    let ytVideo = null;
    if (videoId) {
      const data = await googleGet(`https://www.googleapis.com/youtube/v3/videos?part=status,snippet&id=${videoId}`, accessToken);
      ytVideo = data.items?.[0] || null;
    } else {
      // 제목 A/B 테스트 시안(title-variants.txt) 중 하나로 실제 업로드했을 수 있다 —
      // 기본 title.txt 하나만 정확히 일치시키면 그 경우 영영 못 찾는다(2026-09-18 확인,
      // EP17에서 실제로 title.txt=B인데 유튜브엔 시안 A로 올려서 동기화가 계속 실패했음).
      // 기본 제목 + 모든 시안 제목을 후보로 모아 하나라도 일치하면 매칭한다. 앞뒤 공백과
      // 연속 공백 차이는 무시한다(유튜브 Studio에서 붙여넣을 때 흔히 생김).
      const normalize = (s) => (s || '').trim().replace(/\s+/g, ' ');
      const candidateTitles = [title, ...(titleCandidates || []).map((v) => v.title)].filter(Boolean).map(normalize);
      const uploads = await getRecentUploadsForMatching(accessToken);
      let match = uploads.find((v) => candidateTitles.includes(normalize(v.title)));
      // BRIEF.md 등에 시안의 전체 제목 원문이 아니라 훅 문구 일부만 남아있는 경우가 실제로
      // 있었다(EP19, 2026-09-20 확인 — title-variants.txt에 A안이 "왜 다르게 흘릴까
      // 궁금했습니다"라는 짧은 조각으로만 적혀 있어서, 실제 업로드된 전체 제목과 정확히 일치하지
      // 않아 못 찾았다). 그런 조각도 실제 제목의 부분 문자열로는 남아있으므로, 정확히 일치하는
      // 게 없으면 길이 6자 이상인 후보에 한해 부분 문자열 포함 여부로 한 번 더 시도한다(너무
      // 짧은 후보로 느슨하게 매칭하면 엉뚱한 영상에 잘못 걸릴 수 있어 하한을 둔다).
      if (!match) {
        match = uploads.find((v) => {
          const t = normalize(v.title);
          return candidateTitles.some((c) => c.length >= 12 && t.includes(c));
        });
      }
      if (match) {
        videoId = match.videoId;
        const data = await googleGet(`https://www.googleapis.com/youtube/v3/videos?part=status,snippet&id=${videoId}`, accessToken);
        ytVideo = data.items?.[0] || null;
      }
    }
    // 상태가 실제로 바뀔 때만 파일에 쓴다. 시각만 바뀐 변경이 PC마다 생겨 새벽 루프 커밋과 부딪히던 것을 막는다(2026-11-24).
    const {updated, changed} = applyYouTubeStatus(statusData, {videoId, ytVideo});
    if (changed) await saveJson(join(pkgPath, statusFile), updated);
    return updated;
  } catch (err) {
    console.warn('[upload-package] YouTube 상태 동기화 실패:', err.message);
    return statusData;
  }
};

const getEpisodesSummary = async (forceReload = false) => {
  if (!forceReload && memoryEpisodesSummary && (Date.now() - lastEpisodesSummaryTime < 60_000)) {
    return memoryEpisodesSummary;
  }
  const episodes = [];
  if (existsSync(contentDir)) {
    const seasons = await readdir(contentDir, {withFileTypes: true});
    for (const season of seasons) {
      if (!season.isDirectory()) continue;
      const seasonPath = join(contentDir, season.name);
      const epFolders = await readdir(seasonPath, {withFileTypes: true});
      for (const ep of epFolders) {
        if (!ep.isDirectory()) continue;
        const epPath = join(seasonPath, ep.name);
        const files = await readdir(epPath);
        const epData = {
          season: season.name,
          episode: ep.name,
          tracks: {},
        };
        for (const file of files) {
          if (!file.endsWith('.json')) continue;
          try {
            const data = JSON.parse(await readFile(join(epPath, file), 'utf8'));
            const trackType = file.replace('.json', '');
            epData.tracks[trackType] = {
              file,
              contentId: data.contentId,
              status: data.status,
              classification: data.classification,
              youtube: data.youtube,
              evaluation: data.evaluation,
            };
          } catch {}
        }
        if (Object.keys(epData.tracks).length > 0) {
          episodes.push(epData);
        }
      }
    }
  }

  // HyperFrames-era 단편 에피소드는 content/<season>/<episode>/*.json 스키마를 안 쓰므로
  // 위 스캔에 안 잡힌다 — output/upload-packages/<slug>/{title,description,tags,pinned-comment}.txt를
  // 대신 읽어서 같은 모양(epData)으로 합성한다. (2026-09-04, 대시보드에 EP12가 안 보이던 문제 수정)
  const uploadPackagesDir = join(projectDir, 'output', 'upload-packages');
  if (existsSync(uploadPackagesDir)) {
    const coveredContentIds = new Set(
      episodes.flatMap((e) => Object.values(e.tracks).map((t) => t.contentId).filter(Boolean))
    );
    const pkgFolders = await readdir(uploadPackagesDir, {withFileTypes: true});
    // 쇼츠 패키지(ep24-shorts-…)는 따로 카드를 만들지 않고, 롱폼 카드를 다 모은 뒤 같은 번호 카드에 쇼츠 탭으로 붙인다.
    const shortsPackages = [];
    for (const folder of pkgFolders) {
      if (!folder.isDirectory() || coveredContentIds.has(folder.name)) continue;
      const pkgPath = join(uploadPackagesDir, folder.name);
      const titlePath = join(pkgPath, 'title.txt');
      if (!existsSync(titlePath)) continue;
      const readTextIfExists = async (name) => {
        const p = join(pkgPath, name);
        return existsSync(p) ? (await readFile(p, 'utf8')).trim() : '';
      };
      try {
        const title = await readTextIfExists('title.txt');
        if (!title) continue;
        const description = await readTextIfExists('description.txt');
        const tagsRaw = await readTextIfExists('tags.txt');
        const pinnedComment = await readTextIfExists('pinned-comment.txt');
        const timelineRaw = (await readTextIfExists('timeline.txt')) || ((description.match(/^\d+:\d+.*$/gm) || []).join('\n'));
        const epMatch = folder.name.match(/ep(\d+)/i);

        // 대시보드 A/B 시뮬레이터에서 CTR 진단까지 받은 제목 시안을 채택된 것 하나만 남기고
        // 버리지 않기 위해 title-variants.txt(있으면)를 읽어 노출한다 — 유튜브 Studio의
        // "제목 및 썸네일 테스트"는 썸네일뿐 아니라 제목도 같이 실험 대상이기 때문
        // (2026-09-18 확정, production-rules.md "업로드 패키지 변경 완료 조건" 참고).
        // 형식: "[시안ID] (메모) 제목 텍스트" 한 줄씩 — 이 패턴에 안 맞는 줄(안내 문구 등)은 무시.
        const titleVariantsRaw = await readTextIfExists('title-variants.txt');
        // ⚠️ Windows에서 저장된 파일은 줄바꿈이 \r\n이다. readTextIfExists가 파일 "전체"
        // 앞뒤 공백만 trim()하므로 마지막 줄만 우연히 trailing \r이 없어져 매칭되고, 그 앞의
        // 모든 줄(헤더는 물론 [A]/[B] 시안까지)은 줄 끝에 \r이 남아 있어 정규식의 `$`와
        // `.`(둘 다 \r을 못 건너뛴다)가 매칭에 실패해 통째로 버려지는 버그가 있었다
        // (2026-09-19 확인 — EP18에서 실제 유튜브에 올라간 제목은 [A] 시안이었는데
        // titleVariants에 [C]만 잡혀서 예약 동기화가 계속 실패했음). '\n' 대신 /\r?\n/으로
        // 쪼개 각 줄의 trailing \r을 먼저 제거해야 모든 시안이 매칭된다.
        const titleVariants = titleVariantsRaw
          ? titleVariantsRaw
              .split(/\r?\n/)
              .map((line) => line.match(/^\[([A-Za-z0-9]+)\]\s*(?:\(([^)]*)\)\s*)?(.+)$/))
              .filter(Boolean)
              .map((m) => ({id: m[1], note: m[2] || '', title: m[3].trim()}))
          : [];

        // 이 폴더 안에 실제로 있는 썸네일 후보(thumbnail-*.jpg/png)와 영상 파일(video*.mp4)을
        // 찾아서 /api/upload-package-asset/로 서빙 가능한 URL로 노출한다 — 패키지 인스펙터가
        // 텍스트뿐 아니라 실제 썸네일·영상도 보여줄 수 있게(2026-09-04, 사용자 지적으로 추가).
        const assetFiles = await readdir(pkgPath).catch(() => []);
        const thumbnailCandidates = assetFiles
          .filter((f) => /^thumbnail.*\.(jpg|jpeg|png)$/i.test(f))
          .sort()
          .map((f) => `/api/upload-package-asset/${encodeURIComponent(folder.name)}/${encodeURIComponent(f)}`);
        // 자동 업로드와 같은 규칙: 검색어로 지은 영상 파일을 video.mp4보다 먼저 고른다.
        const videoFile = selectPackageVideo(assetFiles);
        const videoAssetUrl = videoFile
          ? `/api/upload-package-asset/${encodeURIComponent(folder.name)}/${encodeURIComponent(videoFile)}`
          : null;

        // 다국어 자막·번역 메타데이터(있으면) 노출 — multilingual-metadata.json의 언어 코드별
        // {lang, title, desc}와 subtitles/subtitles-<코드>.srt 파일을 코드로 짝지어
        // 패키지 인스펙터에서 언어별 제목·설명 복사 + 자막 다운로드가 가능하게 한다
        // (2026-09-18 확정, EP17에서 사용자 지적: "자막 파일이 안 보이고 자막 나라에 적용할
        // 제목도 같이 나오게 해줘" — title-variants와 같은 이유로 파일만 있고 대시보드엔
        // 안 보이던 반쪽 완료를 막기 위해 production-rules.md에 "두 군데 다 나와야 완료"로
        // 명시해둔 규칙의 연장).
        let multilingualVariants = [];
        try {
          const metaRaw = await readTextIfExists('multilingual-metadata.json');
          if (metaRaw) {
            const meta = JSON.parse(metaRaw);
            const subtitlesDir = join(pkgPath, 'subtitles');
            const subtitleFiles = existsSync(subtitlesDir) ? await readdir(subtitlesDir).catch(() => []) : [];
            multilingualVariants = Object.entries(meta).map(([code, v]) => {
              const srtFile = subtitleFiles.find((f) => f.toLowerCase() === `subtitles-${code}.srt`.toLowerCase());
              return {
                code,
                lang: v.lang || code,
                title: v.title || '',
                desc: v.desc || '',
                srtUrl: srtFile
                  ? `/api/upload-package-asset/${encodeURIComponent(folder.name)}/subtitles/${encodeURIComponent(srtFile)}`
                  : null,
              };
            });
          }
        } catch {}

        // status.json이 있으면 예약/공개 상태를 반영한다 — 없으면 "패키지만 준비됨" 기본값.
        // 예약 시각이 지난 건에 한해 실제 유튜브 상태로 자동 동기화한다(2026-09-05 추가,
        // syncUploadPackageStatusFromYouTube 참고 — 그 전엔 예약 시각이 지나도 계속 "예약됨"으로
        // 멈춰 있는 진짜 버그였다).
        // 쇼츠 패키지는 status.json 대신 shorts-status.json을 읽고 쓴다(자동 업로드 대기열과 섞이지 않게).
        const statusSource = packageStatusSource(folder.name);
        let statusData = await loadJson(join(pkgPath, statusSource.file)) || {...statusSource.fallback};
        statusData = await syncUploadPackageStatusFromYouTube(pkgPath, statusData, title, titleVariants, statusSource.file);
        const statusLabel = packageStatusLabel(statusData);

        const track = {
          file: 'title.txt',
          contentId: folder.name,
          status: statusData.status || 'packaged',
          statusLabel,
          scheduledFor: statusData.scheduledFor || null,
          classification: null,
          youtube: {
            title,
            titleVariants,
            description,
            timeline: timelineRaw || '',
            tags: tagsRaw ? tagsRaw.split(',').map((s) => s.trim()).filter(Boolean) : [],
            pinnedComment,
            thumbnailText: [],
            thumbnailCandidates,
            multilingualVariants,
            videoAssetUrl,
            videoId: statusData.videoId || null,
            url: statusData.videoId ? `https://youtu.be/${statusData.videoId}` : null,
          },
          evaluation: null,
        };
        const shortsEpisode = shortsPackageEpisode(folder.name);
        if (shortsEpisode) {
          shortsPackages.push({episode: shortsEpisode, track});
        } else {
          episodes.push({
            season: '단편',
            episode: epMatch ? `EP${epMatch[1]}` : folder.name,
            tracks: {longform: track},
          });
        }
      } catch {}
    }
    attachShortsPackages(episodes, shortsPackages);
  }

  const sorted = episodes.sort((a, b) => {
    const numA = parseInt(a.episode.replace(/\D/g, ''), 10) || 0;
    const numB = parseInt(b.episode.replace(/\D/g, ''), 10) || 0;
    return numB - numA;
  });
  memoryEpisodesSummary = sorted;
  lastEpisodesSummaryTime = Date.now();
  return sorted;
};

// 아이디어 보드의 "🔄 이미 진행 중"/"✅ 이미 제작됨"/"✅ 이미 공개됨" 배지는 idea-board-history.json의
// status 필드를 그대로 보여준다(historyStatusLabel, 클라이언트 스크립트). 그런데 그 필드는 지금까지
// 사람이 업로드 체크리스트 마지막 단계에서 수동으로 갱신해야 했다 — 실제로는 이미 예약·공개까지
// 끝났는데 history 파일엔 "selected"로 남아 있어서 배지가 실제보다 뒤처진 상태를 보여주는 버그가
// 있었다(2026-09-11, EP15에서 발견: "예약까지 했는데 이미 진행중이라는 배지를 달음"). 업로드
// 패키지의 status.json(방금 위에서 YouTube로 새로 동기화된 값)이 진짜 최신 상태이므로, 그걸
// episodeSlug로 대조해서 history 쪽을 자동으로 따라가게 한다 — 뒤로 되돌리지는 않는다(이미
// published인데 무슨 이유로 package 쪽이 잠깐 이상해져도 history를 downgrade하지 않음).
const IDEA_BOARD_HISTORY_STATUS_RANK = {selected: 0, scheduled: 1, published: 2};

const syncIdeaBoardHistoryFromPackages = async () => {
  const history = await loadJson(ideaBoardHistoryPath, {schemaVersion: 1, entries: []});
  if (!history.entries?.length) return history;

  const uploadPackagesDir = join(projectDir, 'output', 'upload-packages');
  const now = new Date().toISOString();
  let changed = false;

  for (const entry of history.entries) {
    if (!entry.episodeSlug) continue;
    const pkgStatus = await loadJson(join(uploadPackagesDir, `${entry.episodeSlug}-longform`, 'status.json'));
    if (!pkgStatus) continue;

    // package.status는 'published'/'scheduled'/그 외(패키징만 됨) — scheduled인데 아직 videoId가
    // 없으면(패키지 생성 직후, 아직 업로드 전) history를 올리지 않는다.
    let targetStatus = null;
    if (pkgStatus.status === 'published') targetStatus = 'published';
    else if (pkgStatus.status === 'scheduled' && pkgStatus.videoId) targetStatus = 'scheduled';
    if (!targetStatus) continue;

    const currentRank = IDEA_BOARD_HISTORY_STATUS_RANK[entry.status] ?? -1;
    const targetRank = IDEA_BOARD_HISTORY_STATUS_RANK[targetStatus];
    if (targetRank <= currentRank) continue; // 이미 같거나 더 앞서 있음 — 뒤로 안 돌림

    entry.status = targetStatus;
    if (!entry.producedAt) entry.producedAt = now.slice(0, 10);
    changed = true;
  }

  if (changed) {
    history.updatedAt = now;
    await saveJson(ideaBoardHistoryPath, history);
  }
  return history;
};


/* Cyber-HUD Single Page Application HTML */
// 브라우저(화면) 코드에도 같은 판정 함수가 필요하다. 서버가 불러온 함수는 브라우저에 없어서(`resolveVideoFormat is not defined`로 터짐),
// 원본 함수 본문을 화면 코드 첫머리에 한 번만 끼워 넣는다. 규칙을 화면 코드에 따로 복사해 두지 않는다(2026-11-12).
const clientVideoFormatSource = `const resolveVideoFormat = ${resolveVideoFormat.toString()};`;
const pageHtml = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>IHM · YouTube Channel Lab // Cyber-HUD</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=JetBrains+Mono:wght@400;600;800&family=Outfit:wght@500;700;800;900&display=swap" rel="stylesheet">
<style>
:root {
  --bg-space: #05070c;
  --bg-cockpit: #090d16;
  --bg-card: #0d1320;
  --bg-card-elevated: #131b2e;
  --border-subtle: #1a253a;
  --border-active: #2f4163;
  --accent-magenta: #ff2a6d;
  --accent-magenta-dim: rgba(255, 42, 109, 0.15);
  --accent-cyan: #00f0ff;
  --accent-cyan-dim: rgba(0, 240, 255, 0.12);
  --accent-amber: #ffd166;
  --accent-amber-dim: rgba(255, 209, 102, 0.15);
  --accent-emerald: #10b981;
  --accent-emerald-dim: rgba(16, 185, 129, 0.15);
  --accent-violet: #8b5cf6;
  --text-bright: #f8fafc;
  --text-normal: #cbd5e1;
  --text-muted: #64748b;
  --font-display: 'Outfit', 'Inter', -apple-system, sans-serif;
  --font-mono: 'JetBrains Mono', monospace;
  --font-body: 'Inter', Pretendard, sans-serif;
}

* { box-sizing: border-box; margin: 0; padding: 0; }

/* Ultra-Slim Cyber-HUD Scrollbar System */
::-webkit-scrollbar {
  width: 5px;
  height: 5px;
}
::-webkit-scrollbar-track {
  background: transparent;
}
::-webkit-scrollbar-thumb {
  background: rgba(255, 255, 255, 0.12);
  border-radius: 99px;
  transition: all 0.25s ease;
}
::-webkit-scrollbar-thumb:hover {
  background: rgba(0, 240, 255, 0.45);
  box-shadow: 0 0 10px rgba(0, 240, 255, 0.5);
}
::-webkit-scrollbar-corner {
  background: transparent;
}
* {
  scrollbar-width: thin;
  scrollbar-color: rgba(255, 255, 255, 0.12) transparent;
}

body {
  background-color: var(--bg-space);
  background-image: 
    radial-gradient(circle at 10% 0%, rgba(255, 42, 109, 0.08) 0%, transparent 40%),
    radial-gradient(circle at 90% 10%, rgba(0, 240, 255, 0.07) 0%, transparent 45%),
    radial-gradient(circle at 50% 100%, rgba(139, 92, 246, 0.06) 0%, transparent 50%);
  color: var(--text-normal);
  font-family: var(--font-body);
  min-height: 100vh;
  display: flex;
  overflow-x: hidden;
}

.nav-rail {
  width: 72px;
  background: var(--bg-cockpit);
  border-right: 1px solid var(--border-subtle);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 18px 0;
  position: sticky;
  top: 0;
  height: 100vh;
  z-index: 100;
  flex-shrink: 0;
}
.rail-logo {
  width: 44px;
  height: 44px;
  border-radius: 12px;
  background: linear-gradient(135deg, var(--accent-magenta), #7928ca);
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--font-display);
  font-weight: 900;
  font-size: 20px;
  color: #fff;
  box-shadow: 0 0 20px rgba(255, 42, 109, 0.4);
  margin-bottom: 28px;
  cursor: pointer;
}
.rail-btn {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-muted);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  margin-bottom: 12px;
  position: relative;
}
.rail-btn span.label { font-size: 9px; margin-top: 3px; font-weight: 700; text-transform: uppercase; font-family: var(--font-mono); }
.rail-btn:hover { color: var(--text-bright); background: var(--bg-card-elevated); border-color: var(--border-active); }
.rail-btn.active {
  color: var(--accent-magenta);
  background: var(--accent-magenta-dim);
  border-color: var(--accent-magenta);
  box-shadow: 0 0 15px rgba(255, 42, 109, 0.3);
}
.rail-btn.active::before {
  content: '';
  position: absolute;
  left: -12px;
  top: 12px;
  bottom: 12px;
  width: 4px;
  border-radius: 0 4px 4px 0;
  background: var(--accent-magenta);
}

.app-container {
  flex: 1;
  display: flex;
  flex-direction: column;
  min-width: 0;
  max-width: 1680px;
  margin: 0 auto;
  padding: 24px 32px 80px;
}

header.cockpit-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 20px;
  margin-bottom: 24px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--border-subtle);
}
.header-left {
  min-width: 0;
  flex: 1 1 280px;
}
.header-left .eyebrow {
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  color: var(--accent-cyan);
  letter-spacing: 0.12em;
  text-transform: uppercase;
}
.pulse-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--accent-emerald);
  box-shadow: 0 0 10px var(--accent-emerald);
  animation: pulse 2s infinite;
}
@keyframes pulse {
  0% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0.7); }
  70% { transform: scale(1.1); box-shadow: 0 0 0 8px rgba(16, 185, 129, 0); }
  100% { transform: scale(0.95); box-shadow: 0 0 0 0 rgba(16, 185, 129, 0); }
}
/* "텍스트 적용" 클릭 후 워크벤치로 자동 스크롤될 때, 뭐가 바뀌었는지 시각적으로도 알려주는
   짧은 테두리 플래시. 0.9초 후 JS가 클래스를 제거한다(youtube-analytics-server.mjs 검색:
   ab-just-applied). */
@keyframes abApplyFlash {
  0% { box-shadow: 0 0 0 0 rgba(0, 240, 255, 0.9); }
  100% { box-shadow: 0 0 0 14px rgba(0, 240, 255, 0); }
}
.ab-just-applied {
  animation: abApplyFlash 0.9s ease-out;
}
h1.hero-greeting {
  font-family: var(--font-display);
  font-size: 34px;
  font-weight: 800;
  color: var(--text-bright);
  letter-spacing: -0.02em;
  margin-top: 4px;
}
.header-right {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  max-width: 100%;
}
.live-clock {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--text-muted);
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  padding: 8px 14px;
  border-radius: 8px;
}

.category-tabs-wrapper {
  position: relative;
  display: flex;
  align-items: center;
  margin-bottom: 24px;
  border-bottom: 1px solid var(--border-subtle);
  width: 100%;
}
.category-tabs {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  padding-bottom: 6px;
  scroll-behavior: smooth;
  scrollbar-width: none;
  -ms-overflow-style: none;
  width: 100%;
  cursor: grab;
}
.category-tabs.grabbing {
  cursor: grabbing;
  user-select: none;
}
.category-tabs::-webkit-scrollbar {
  display: none;
}
.tab-scroll-btn {
  background: var(--bg-card-elevated);
  border: 1px solid var(--border-active);
  color: var(--text-bright);
  width: 32px;
  height: 38px;
  border-radius: 8px;
  display: none;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  z-index: 5;
  transition: all 0.2s ease;
  margin-bottom: 6px;
  flex-shrink: 0;
  font-size: 16px;
  font-weight: 900;
}
.tab-scroll-btn:hover {
  background: var(--accent-cyan-dim);
  border-color: var(--accent-cyan);
  color: var(--accent-cyan);
}
.tab-scroll-left { margin-right: 6px; }
.tab-scroll-right { margin-left: 6px; }
.tab-pill {
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  color: var(--text-muted);
  padding: 10px 18px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.2s ease;
  display: flex;
  align-items: center;
  gap: 8px;
}
.tab-pill:hover { color: var(--text-bright); border-color: var(--border-active); background: var(--bg-card-elevated); }
.tab-pill.active {
  background: linear-gradient(135deg, rgba(255, 42, 109, 0.15), rgba(0, 240, 255, 0.1));
  color: var(--text-bright);
  border-color: var(--accent-magenta);
  box-shadow: 0 0 20px rgba(255, 42, 109, 0.2);
}

.bento-grid {
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 18px;
}
.col-12 { grid-column: span 12; }
.col-11 { grid-column: span 11; }
.col-10 { grid-column: span 10; }
.col-9  { grid-column: span 9; }
.col-8  { grid-column: span 8; }
.col-7  { grid-column: span 7; }
.col-6  { grid-column: span 6; }
.col-5  { grid-column: span 5; }
.col-4  { grid-column: span 4; }
.col-3  { grid-column: span 3; }
.col-2  { grid-column: span 2; }
.col-1  { grid-column: span 1; }

.bento-card {
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: 16px;
  padding: 20px;
  position: relative;
  overflow: hidden;
  transition: transform 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease;
}
.bento-card:hover {
  border-color: var(--border-active);
  transform: translateY(-2px);
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.6);
}
.bento-card.highlight-magenta {
  background: linear-gradient(145deg, #380718 0%, #120409 100%);
  border-color: var(--accent-magenta);
  box-shadow: 0 0 25px rgba(255, 42, 109, 0.25);
}
.bento-card.highlight-cyan {
  background: linear-gradient(145deg, #05232d 0%, #031016 100%);
  border-color: var(--accent-cyan);
  box-shadow: 0 0 25px rgba(0, 240, 255, 0.2);
}
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.card-title {
  font-family: var(--font-display);
  font-size: 13px;
  font-weight: 700;
  color: var(--text-muted);
  letter-spacing: 0.05em;
  text-transform: uppercase;
}
.card-value {
  font-family: var(--font-display);
  font-size: 32px;
  font-weight: 900;
  color: var(--text-bright);
  letter-spacing: -0.02em;
}
.card-subtext {
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 6px;
  display: flex;
  align-items: center;
  gap: 6px;
}

/* Thumbnail Styles */
.thumb-img {
  width: 100%;
  aspect-ratio: 16/9;
  object-fit: cover;
  border-radius: 10px;
  background: #080d16;
  border: 1px solid var(--border-subtle);
  display: block;
}
.thumb-mini {
  width: 68px;
  height: 38px;
  border-radius: 6px;
  object-fit: cover;
  background: #080d16;
  border: 1px solid var(--border-subtle);
  flex-shrink: 0;
}
.thumb-avatar {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 2px solid var(--accent-cyan);
  box-shadow: 0 0 12px rgba(0, 240, 255, 0.4);
  object-fit: cover;
}
.thumb-card {
  background: var(--bg-card);
  border: 1px solid var(--border-subtle);
  border-radius: 14px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  transition: all 0.25s ease;
}
.thumb-card:hover {
  border-color: var(--border-active);
  transform: translateY(-2px);
  box-shadow: 0 12px 30px rgba(0,0,0,0.6);
}
.thumb-card.has-data { border-color: var(--accent-cyan); }
.thumb-card.needs-data { border-color: var(--accent-amber); background: linear-gradient(160deg, #1f1406, #0d1320); }
.thumb-card.waiting-data { opacity: 0.8; }
.thumb-body { padding: 14px; }
.monthly-pill {
  padding: 6px 10px;
  border: 1px solid #238ca4;
  border-radius: 8px;
  background: rgba(0, 240, 255, 0.08);
  color: #eafcff;
  font-size: 11px;
  font-weight: 700;
  margin-top: 6px;
}

.sparkline-svg {
  width: 100%;
  height: 48px;
  margin-top: 10px;
}

.badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  flex-shrink: 0;
  gap: 5px;
  padding: 4px 10px;
  border-radius: 99px;
  font-size: 11px;
  font-weight: 800;
  font-family: var(--font-mono);
  letter-spacing: 0.03em;
}
.badge-strong-pass { background: var(--accent-emerald-dim); color: var(--accent-emerald); border: 1px solid var(--accent-emerald); }
.badge-pass { background: var(--accent-cyan-dim); color: var(--accent-cyan); border: 1px solid var(--accent-cyan); }
.badge-hold { background: var(--accent-amber-dim); color: var(--accent-amber); border: 1px solid var(--accent-amber); }
.badge-revise { background: var(--accent-magenta-dim); color: var(--accent-magenta); border: 1px solid var(--accent-magenta); }

.btn {
  background: var(--bg-card-elevated);
  border: 1px solid var(--border-active);
  color: var(--text-bright);
  padding: 10px 18px;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  transition: all 0.2s ease;
  text-decoration: none;
}
.btn:hover { background: var(--border-active); transform: translateY(-1px); }
.btn-magenta {
  background: var(--accent-magenta);
  color: #fff;
  border-color: var(--accent-magenta);
  box-shadow: 0 0 15px rgba(255, 42, 109, 0.4);
}
.btn-magenta:hover { background: #e02460; box-shadow: 0 0 25px rgba(255, 42, 109, 0.6); }
.btn-cyan {
  background: var(--accent-cyan);
  color: #031016;
  border-color: var(--accent-cyan);
  box-shadow: 0 0 15px rgba(0, 240, 255, 0.4);
}
.btn-cyan:hover { background: #00d2df; box-shadow: 0 0 25px rgba(0, 240, 255, 0.6); }
.btn-amber {
  background: var(--accent-amber);
  color: #1a1300;
  border-color: var(--accent-amber);
}
.btn-sm { padding: 6px 12px; font-size: 11px; border-radius: 6px; }

input[type=text], input[type=number], input[type=file], select {
  background: #080c14;
  border: 1px solid var(--border-subtle);
  color: var(--text-bright);
  padding: 8px 12px;
  border-radius: 8px;
  font-size: 13px;
  font-family: inherit;
  outline: none;
  transition: border-color 0.2s;
}
input[type=text]:focus, input[type=number]:focus, select:focus {
  border-color: var(--accent-cyan);
  box-shadow: 0 0 10px rgba(0, 240, 255, 0.2);
}
input:disabled, select:disabled {
  opacity: 0.4;
  cursor: not-allowed;
  background: #05080e;
}

.cyber-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
.cyber-table th {
  color: var(--text-muted);
  font-size: 11px;
  text-transform: uppercase;
  font-family: var(--font-mono);
  letter-spacing: 0.08em;
  padding: 12px 14px;
  border-bottom: 1px solid var(--border-subtle);
  text-align: left;
}
.cyber-table td {
  padding: 12px 14px;
  border-bottom: 1px solid rgba(26, 37, 58, 0.6);
  vertical-align: middle;
}
.cyber-table tr:hover td { background: rgba(19, 27, 46, 0.4); }
.cyber-table tr.row-saved td {
  background: rgba(0, 240, 255, 0.06);
}
.right { text-align: right !important; }

.studio-thumb-preview-wrap {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.studio-thumb-mini {
  width: 52px;
  height: 30px;
  object-fit: cover;
  border-radius: 4px;
  border: 1px solid var(--border-subtle);
  background: #080d16;
  cursor: pointer;
  transition: transform 0.15s ease, border-color 0.15s ease;
}
.studio-thumb-mini.is-shorts {
  width: 24px;
  height: 38px;
}
.studio-thumb-preview-wrap:hover .studio-thumb-mini {
  transform: scale(1.08);
  border-color: var(--accent-cyan);
}
.studio-thumb-hover-pop {
  display: none;
  position: absolute;
  left: 60px;
  top: 50%;
  transform: translateY(-50%);
  z-index: 99;
  background: #060910;
  border: 2px solid var(--accent-cyan);
  border-radius: 10px;
  padding: 4px;
  box-shadow: 0 16px 40px rgba(0,0,0,0.85);
  pointer-events: none;
}
.studio-thumb-preview-wrap:hover .studio-thumb-hover-pop {
  display: block;
}
.studio-thumb-hover-pop img {
  display: block;
  border-radius: 6px;
  max-height: 240px;
  max-width: 320px;
  object-fit: contain;
}

.tag-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 10px;
  background: #111a2d;
  border: 1px solid #1f3050;
  border-radius: 8px;
  color: var(--accent-cyan);
  font-size: 12px;
  font-weight: 600;
  margin: 3px 4px 3px 0;
  cursor: pointer;
  transition: all 0.2s;
}
.tag-chip:hover {
  background: var(--accent-cyan-dim);
  border-color: var(--accent-cyan);
  transform: translateY(-1px);
}

.modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(3, 6, 12, 0.85);
  backdrop-filter: blur(8px);
  z-index: 1000;
  display: none;
  align-items: center;
  justify-content: center;
  padding: 20px;
}
.modal-container {
  background: var(--bg-card);
  border: 1px solid var(--border-active);
  border-radius: 20px;
  width: min(900px, 95vw);
  max-height: 88vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 25px 80px rgba(0, 0, 0, 0.9);
  overflow: hidden;
}
.modal-header {
  padding: 20px 24px;
  border-bottom: 1px solid var(--border-subtle);
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.modal-body {
  padding: 24px;
  overflow-y: auto;
  line-height: 1.7;
}
.modal-close {
  background: transparent;
  border: 0;
  color: var(--text-muted);
  font-size: 24px;
  cursor: pointer;
}
.modal-close:hover { color: var(--text-bright); }

.toast {
  position: fixed;
  bottom: 28px;
  right: 28px;
  background: var(--accent-cyan);
  color: #031016;
  padding: 14px 24px;
  border-radius: 12px;
  font-weight: 900;
  font-size: 14px;
  box-shadow: 0 10px 40px rgba(0, 240, 255, 0.4);
  z-index: 9999;
  display: flex;
  align-items: center;
  gap: 10px;
  transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
}

/* Smartphone Mockup Frame & Authentic YouTube Mobile UI */
.mockup-phone {
  width: 360px;
  max-width: 100%;
  height: 600px;
  background: #000;
  border: 6px solid #27272a;
  border-radius: 32px;
  overflow: hidden;
  box-shadow: 0 16px 50px rgba(0, 0, 0, 0.85), 0 0 20px rgba(0, 240, 255, 0.1);
  display: flex;
  flex-direction: column;
  position: relative;
  margin: 0 auto;
}
.mockup-phone-header {
  height: 34px;
  background: #000;
  border-bottom: 1px solid #141417;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 14px;
  font-size: 11px;
  font-weight: 800;
  color: #fff;
  z-index: 10;
  flex-shrink: 0;
}
.mockup-phone-appbar {
  height: 38px;
  background: #000;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 12px;
  border-bottom: 1px solid #141417;
  flex-shrink: 0;
  z-index: 9;
}
.mockup-feed-scroll {
  flex: 1;
  overflow-y: auto;
  background: #000;
  padding-bottom: 16px;
  transition: filter 0.25s ease;
}
.mockup-phone-bottom-nav {
  height: 46px;
  background: #000;
  border-top: 1px solid #141417;
  display: flex;
  align-items: center;
  justify-content: space-around;
  padding: 0 4px;
  flex-shrink: 0;
  z-index: 10;
}
.nav-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-size: 9px;
  color: #aaa;
  gap: 2px;
  cursor: pointer;
}
.nav-item.active {
  color: #fff;
  font-weight: 700;
}
.nav-item-icon {
  font-size: 15px;
  line-height: 1;
}
.nav-item-create {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 1.5px solid #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  color: #fff;
}

/* Shorts 2-Column Grid Shelf */
.shorts-shelf {
  padding: 12px 8px 14px;
  border-top: 4px solid #111;
  border-bottom: 4px solid #111;
  margin: 6px 0 12px;
  background: #000;
}
.shorts-shelf-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
  padding: 0 4px;
}
.ab-feed-card-draggable {
  cursor: grab;
  user-select: none;
  transition: transform 0.15s ease, box-shadow 0.15s ease, opacity 0.15s ease;
}
.ab-feed-card-draggable:active {
  cursor: grabbing;
}
.ab-feed-card-draggable.is-dragging {
  opacity: 0.45;
  transform: scale(0.96);
}
.ab-feed-drop-zone {
  transition: all 0.2s ease;
}
.ab-feed-drop-zone.drag-over {
  outline: 2.5px dashed var(--accent-cyan) !important;
  outline-offset: -2px;
  background: rgba(0, 240, 255, 0.18) !important;
  transform: scale(0.98);
}
.shorts-shelf-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.shorts-card {
  position: relative;
  aspect-ratio: 9 / 16;
  border-radius: 10px;
  overflow: hidden;
  background: #111;
  box-shadow: 0 4px 14px rgba(0,0,0,0.6);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}
.shorts-card-img {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  z-index: 1;
}
.shorts-card-top {
  position: relative;
  z-index: 3;
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 6px 6px 0;
}
.shorts-card-bottom {
  position: relative;
  z-index: 3;
  padding: 20px 8px 8px;
  background: linear-gradient(to top, rgba(0,0,0,0.92) 0%, rgba(0,0,0,0.6) 60%, transparent 100%);
}
.shorts-card-title {
  font-size: 11px;
  font-weight: 700;
  color: #fff;
  line-height: 1.3;
  max-height: 28px;
  overflow: hidden;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  text-shadow: 0 1px 3px rgba(0,0,0,0.9);
}
.shorts-card-views {
  font-size: 9px;
  color: #ccc;
  margin-top: 3px;
  text-shadow: 0 1px 2px #000;
}

.feed-item {
  margin-bottom: 14px;
  transition: all 0.2s ease;
}
.feed-thumb-wrap {
  position: relative;
  width: 100%;
  aspect-ratio: 16/9;
  background: #18181b;
  overflow: hidden;
}
.feed-thumb-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.feed-duration {
  position: absolute;
  bottom: 6px;
  right: 6px;
  background: rgba(0,0,0,0.85);
  color: #fff;
  padding: 2px 5px;
  font-size: 10px;
  font-weight: 700;
  border-radius: 4px;
}
.feed-meta {
  display: flex;
  gap: 10px;
  padding: 10px 12px 4px;
}
.feed-avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: #27272a;
  flex-shrink: 0;
  object-fit: cover;
}
.feed-details {
  flex: 1;
  min-width: 0;
}
.feed-title {
  color: #f1f1f1;
  font-size: 13px;
  font-weight: 700;
  line-height: 1.35;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.feed-sub {
  color: #aaa;
  font-size: 11px;
  margin-top: 3px;
}
.vision-filter-blur {
  filter: blur(2.5px) !important;
}
.vision-filter-grayscale {
  filter: grayscale(100%) contrast(1.3) !important;
}

/* 4-Quadrant Matrix Styles */
.matrix-svg-container {
  width: 100%;
  aspect-ratio: 960 / 460;
  max-height: 480px;
  background: #080c14;
  border: 1px solid var(--border-subtle);
  border-radius: 14px;
  position: relative;
  overflow: hidden;
}
.matrix-bubble {
  cursor: pointer;
  transition: stroke-width 0.15s ease, stroke 0.15s ease, filter 0.15s ease, opacity 0.15s ease;
}
.matrix-bubble:hover {
  stroke-width: 4px !important;
  stroke: #ffffff !important;
  filter: drop-shadow(0 0 12px rgba(0, 240, 255, 0.95)) !important;
  opacity: 1 !important;
}
.matrix-tooltip {
  position: absolute;
  pointer-events: none;
  z-index: 50;
  background: rgba(13, 19, 32, 0.95);
  backdrop-filter: blur(10px);
  border: 1px solid var(--accent-cyan);
  box-shadow: 0 8px 32px rgba(0, 0, 0, 0.7);
  border-radius: 10px;
  padding: 12px;
  width: 280px;
  display: none;
  transition: opacity 0.15s ease;
}
.quadrant-pill-q1 { background: rgba(0, 240, 255, 0.12); color: var(--accent-cyan); border: 1px solid var(--accent-cyan); }
.quadrant-pill-q2 { background: rgba(255, 209, 102, 0.15); color: var(--accent-amber); border: 1px solid var(--accent-amber); }
.quadrant-pill-q3 { background: rgba(16, 185, 129, 0.15); color: var(--accent-emerald); border: 1px solid var(--accent-emerald); box-shadow: 0 0 12px rgba(16, 185, 129, 0.25); }
.quadrant-pill-q4 { background: rgba(139, 92, 246, 0.12); color: var(--accent-violet); border: 1px solid var(--accent-violet); }

.drawer-input-row {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1.4fr) auto;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
}
.drawer-image-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 8px;
  font-size: 12px;
}
.drawer-items-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 10px;
}
.drawer-item-card {
  border: 1px solid var(--border-subtle);
  border-radius: 8px;
  padding: 10px 12px;
  background: #05070c;
  min-width: 0;
  overflow: hidden;
}
.drawer-item-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
  min-width: 0;
}
.drawer-item-title {
  font-weight: 700;
  font-size: 12.5px;
  color: var(--text-bright);
  min-width: 0;
  flex: 1 1 auto;
  overflow-wrap: anywhere;
  word-break: break-word;
  line-height: 1.4;
}
.drawer-item-id {
  font-size: 10px;
  padding: 2px 6px;
  white-space: nowrap;
  flex-shrink: 0;
}
.drawer-item-path {
  font-size: 11px;
  margin-top: 5px;
  overflow-wrap: anywhere;
  word-break: break-all;
  color: #94a3b8;
}
.drawer-label {
  font-size: 11.5px;
  min-width: 92px;
  color: #94a3b8;
}
.drawer-field-error {
  border-color: #f87171 !important;
  outline: 2px solid rgba(248, 113, 113, 0.6) !important;
  outline-offset: 1px;
}
#drawer-image-file::file-selector-button {
  background: #1e293b;
  color: #e2e8f0;
  border: 1px solid rgba(148, 163, 184, 0.35);
  border-radius: 6px;
  padding: 4px 10px;
  cursor: pointer;
  margin-right: 8px;
  font-size: 11.5px;
}

@media(max-width: 1024px) {
  .col-8, .col-6, .col-4, .col-3 { grid-column: span 12; }
  .app-container { padding: 16px; }
}
@media(max-width: 768px) {
  .nav-rail { display: none; }
  .app-container { padding: 14px 12px 60px; width: 100%; max-width: 100%; }
  header.cockpit-header { flex-direction: column; align-items: stretch; gap: 12px; margin-bottom: 16px; padding-bottom: 14px; }
  .header-left { flex: none; width: 100%; }
  h1.hero-greeting { font-size: 22px; line-height: 1.25; word-break: keep-all; }
  .header-right { width: 100%; gap: 8px; flex-wrap: wrap; }
  .header-right .live-clock { flex: 1 1 100%; text-align: center; padding: 6px 10px; }
  .header-right .btn { flex: 1 1 140px; min-width: 0; max-width: 100%; white-space: normal; justify-content: center; text-align: center; padding: 8px 10px; font-size: 12px; }
  .category-tabs { flex-wrap: wrap; gap: 6px; overflow-x: visible; }
  .category-tabs .tab-pill { font-size: 12px; padding: 6px 10px; }
  .drawer-input-row { grid-template-columns: 1fr; }
  .drawer-items-grid { grid-template-columns: 1fr; }
  .drawer-label { min-width: auto; width: 100%; }
  .bento-card { min-width: 0; max-width: 100%; padding: 14px; }
  .card-header { flex-wrap: wrap; gap: 8px; }
}
/* === 통합 기획 리스트 탭 & 오른쪽 슬라이드 3층 상세 (2026-12-10) === */
.plan-signal-grid { display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:12px; }
@media (max-width: 1100px) { .plan-signal-grid { grid-template-columns:repeat(2, minmax(0, 1fr)); } }
@media (max-width: 640px) { .plan-signal-grid { grid-template-columns:1fr; } }
.plan-signal-card { text-align:left; background:rgba(15,23,42,0.88); border:1px solid var(--border-subtle); border-radius:12px; padding:14px 16px; cursor:pointer; transition:all .16s ease; color:var(--text-normal); }
.plan-signal-card:hover { border-color:var(--accent-cyan); transform:translateY(-1px); }
.plan-signal-card.active { border-color:var(--accent-cyan); background:rgba(0,229,255,0.12); box-shadow:0 0 18px rgba(0,229,255,0.14); }
.plan-list-wrap { display:flex; flex-direction:column; gap:8px; }
.plan-row { display:grid; grid-template-columns:144px minmax(200px, 1.9fr) minmax(130px, 0.95fr) minmax(250px, 1.85fr) 136px; gap:12px; align-items:start; padding:12px 14px; border-radius:11px; background:rgba(13,19,32,0.92); border:1px solid var(--border-subtle); cursor:pointer; transition:border-color .14s ease, background .14s ease; }
.plan-row:hover { border-color:rgba(0,229,255,0.55); background:rgba(19,29,48,0.95); }
.plan-row.selected { border-color:var(--accent-cyan); background:rgba(0,229,255,0.09); }
.plan-row.legacy { opacity:0.82; border-style:dashed; }
@media (max-width: 1180px) { .plan-row { grid-template-columns:1fr; gap:8px; } }
.plan-metrics-stack { display:flex; flex-direction:column; gap:4px; min-width:0; font-size:11.5px; line-height:1.4; }
.plan-metrics-line { display:flex; align-items:center; gap:5px; flex-wrap:wrap; min-width:0; }
.plan-chip { display:inline-flex; align-items:center; gap:4px; padding:2px 7px; border-radius:999px; font-size:11px; font-weight:700; border:1px solid rgba(148,163,184,0.3); background:rgba(15,23,42,0.75); color:var(--text-normal); white-space:nowrap; }
.plan-chip.ok { border-color:rgba(16,185,129,0.55); color:#6ee7b7; background:rgba(16,185,129,0.12); }
.plan-chip.warn { border-color:rgba(245,158,11,0.55); color:#fcd34d; background:rgba(245,158,11,0.12); }
.plan-chip.danger { border-color:rgba(244,63,94,0.65); color:#fda4af; background:rgba(244,63,94,0.16); }
.plan-chip.info { border-color:rgba(0,229,255,0.5); color:#67e8f9; background:rgba(0,229,255,0.1); }
.plan-chip.hypo { border-color:rgba(129,140,248,0.7); color:#c7d2fe; background:rgba(99,102,241,0.22); }
.plan-chip.hold { border-color:rgba(217,70,239,0.68); color:#f5d0fe; background:rgba(192,38,211,0.2); }
.plan-chip.muted { opacity:0.65; }
.plan-drawer-backdrop { position:fixed; inset:0; background:rgba(2,6,18,0.62); z-index:940; }
.plan-drawer { position:fixed; top:0; right:0; width:min(580px, 94vw); height:100vh; background:#0b1220; border-left:1.5px solid var(--accent-cyan); box-shadow:-12px 0 36px rgba(0,0,0,0.65); z-index:950; display:flex; flex-direction:column; overflow:hidden; }
.plan-drawer-head { padding:16px 20px; border-bottom:1px solid var(--border-subtle); display:flex; justify-content:space-between; align-items:flex-start; gap:12px; background:rgba(15,23,42,0.95); }
.plan-drawer-body { padding:16px 20px 32px; overflow-y:auto; display:flex; flex-direction:column; gap:14px; }
.plan-drawer-sec { background:rgba(15,23,42,0.72); border:1px solid var(--border-subtle); border-radius:10px; padding:12px 14px; }
.plan-drawer-sec h4 { font-size:12px; font-weight:800; color:var(--accent-cyan); margin:0 0 8px 0; letter-spacing:0.3px; }
.plan-view-tabs { display:flex; gap:8px; flex-wrap:wrap; align-items:center; }
.plan-cal-day { background:rgba(13,19,32,0.92); border:1px solid var(--border-subtle); border-radius:11px; padding:12px 14px; display:flex; flex-direction:column; gap:8px; }
.plan-cal-day.today { border-color:var(--accent-cyan); box-shadow:0 0 14px rgba(0,229,255,0.12); }
.plan-cal-row { display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap; padding:8px 10px; border-radius:8px; background:rgba(15,23,42,0.72); border:1px solid rgba(148,163,184,0.14); }
.plan-cal-row.clickable { cursor:pointer; transition:border-color .14s ease, background .14s ease; }
.plan-cal-row.clickable:hover { border-color:rgba(0,229,255,0.55); background:rgba(19,29,48,0.95); }
.plan-score-row { cursor:pointer; transition:background .12s ease; }
.plan-score-row:hover { background:rgba(0,229,255,0.08); }
.plan-autopicks-box { background:rgba(15,23,42,0.72); border:1px solid rgba(0,229,255,0.28); border-radius:12px; padding:12px 14px; min-width:0; }
.plan-autopicks-grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(min(270px, 100%), 1fr)); gap:10px; margin-top:10px; }
.plan-autopick-card { background:rgba(10,15,28,0.94); border:1px solid var(--border-subtle); border-radius:10px; padding:12px; display:flex; flex-direction:column; gap:7px; min-width:0; }
.plan-autopick-title { font-size:13.5px; font-weight:800; color:var(--text-bright); line-height:1.4; overflow-wrap:anywhere; word-break:break-word; }
.plan-autopick-meta { font-size:11.5px; color:var(--text-normal); line-height:1.5; overflow-wrap:anywhere; word-break:break-word; }
.tn-wrap { display:flex; flex-direction:column; gap:14px; }
.tn-card-box { padding:18px 22px; }
.tn-h2 { font-family:var(--font-display); font-size:20px; color:var(--text-bright); margin:0 0 6px 0; }
.tn-help { font-size:14px; line-height:1.6; color:var(--text-normal); }
.tn-count { font-size:15px; font-weight:800; color:var(--accent-cyan); margin:8px 0; }
.tn-btn.btn { padding:8px 14px; font-size:13px; border-radius:8px; }
.tn-actions { display:flex; gap:8px; flex-wrap:wrap; align-items:center; }
.tn-row { display:grid; gap:18px 14px; margin-bottom:18px; }
.tn-card { min-width:0; display:flex; flex-direction:column; gap:6px; }
.tn-thumb { position:relative; display:block; width:100%; padding:0; border:0; background:#05070c; border-radius:12px; overflow:hidden; cursor:pointer; aspect-ratio:16/9; }
.tn-thumb img { width:100%; height:100%; object-fit:cover; display:block; }
.tn-card.open .tn-thumb { outline:2px solid var(--accent-cyan); }
.tn-dur { position:absolute; right:6px; bottom:6px; background:rgba(0,0,0,0.82); color:#fff; font-size:13px; font-weight:700; padding:1px 6px; border-radius:5px; }
.tn-title { font-size:15px; font-weight:700; color:var(--text-bright); line-height:1.4; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden; overflow-wrap:anywhere; }
.tn-meta { font-size:13px; color:var(--text-normal); line-height:1.5; overflow-wrap:anywhere; }
.tn-yt { font-size:13px; color:var(--text-muted); text-decoration:underline; }
.tn-mark { font-size:13px; font-weight:800; padding:3px 9px; border-radius:999px; border:1px solid rgba(148,163,184,0.4); color:var(--text-normal); }
.tn-mark.click { border-color:rgba(16,185,129,0.6); color:#6ee7b7; background:rgba(16,185,129,0.12); }
.tn-mult { font-size:13px; font-weight:700; color:var(--accent-amber); }
.tn-draft { font-size:13px; color:#fcd34d; }
.tn-editor { display:grid; grid-template-columns:minmax(0,320px) minmax(0,1fr); gap:16px; border:1.5px solid var(--accent-cyan); border-radius:14px; background:rgba(13,19,32,0.96); padding:16px; margin:0 0 18px 0; }
.tn-ed-side { display:flex; flex-direction:column; gap:6px; min-width:0; }
.tn-ed-img { width:100%; aspect-ratio:16/9; object-fit:cover; border-radius:10px; display:block; }
.tn-ed-main { display:flex; flex-direction:column; gap:10px; min-width:0; }
.tn-ed-title { font-size:16px; font-weight:800; color:var(--text-bright); margin-bottom:6px; }
.tn-ed-sub { font-size:14px; font-weight:800; color:var(--accent-amber); margin-top:4px; }
.tn-q { display:flex; flex-direction:column; gap:4px; }
.tn-q-label { font-size:14px; font-weight:700; color:var(--text-bright); }
.tn-input { width:100%; box-sizing:border-box; resize:vertical; background:#080c14; border:1px solid var(--border-subtle); color:var(--text-bright); border-radius:8px; padding:8px 10px; font-size:14px; line-height:1.5; font-family:inherit; }
.tn-error { font-size:14px; color:#fda4af; background:rgba(244,63,94,0.12); border:1px solid rgba(244,63,94,0.5); border-radius:8px; padding:8px 10px; overflow-wrap:anywhere; }
.tn-empty { font-size:14px; color:var(--text-muted); padding:12px 0; line-height:1.6; }
.tn-prop { border:1px solid var(--border-subtle); border-radius:12px; padding:14px; margin-top:12px; display:flex; flex-direction:column; gap:8px; background:rgba(10,15,28,0.9); }
.tn-copy { font-size:22px; font-weight:800; color:var(--text-bright); line-height:1.35; overflow-wrap:anywhere; }
.tn-prop-line { font-size:14px; color:var(--text-normal); line-height:1.5; overflow-wrap:anywhere; }
.tn-read { display:flex; flex-direction:column; gap:6px; }
.tn-read-head, .tn-read-row { display:grid; grid-template-columns:minmax(0,1.3fr) minmax(0,1.3fr) minmax(0,0.7fr); gap:10px; }
.tn-read-head { font-size:13px; font-weight:800; color:var(--accent-cyan); }
.tn-read-row { padding:8px 10px; background:rgba(15,23,42,0.72); border:1px solid var(--border-subtle); border-radius:8px; font-size:14px; line-height:1.5; overflow-wrap:anywhere; }
.tn-src { font-size:13px; color:var(--text-muted); margin-top:2px; }
.tn-used { font-weight:800; color:var(--accent-amber); }
.tn-cell-label { display:none; font-size:13px; font-weight:800; color:var(--accent-cyan); margin-bottom:2px; }
.tn-vnote { flex:1 1 220px; min-width:0; font-size:14px; padding:8px 10px; }
@media (max-width:760px) { .tn-editor { grid-template-columns:minmax(0,1fr); } }
@media (max-width:700px) { .tn-read-head { display:none; } .tn-read-row { grid-template-columns:minmax(0,1fr); } .tn-cell-label { display:block; } .tn-copy { font-size:19px; } }
</style>
</head>
<body>

<aside class="nav-rail">
  <div class="rail-logo" title="IHM Command Center">⚡</div>
  <button class="rail-btn active" data-tab="tab-overview" title="전체 관제 (Overview & Growth Cockpit)">
    ⚡<span class="label">Overview</span>
  </button>
  <button class="rail-btn" data-tab="tab-planning" title="기획 리스트 (유튜브·블로그 루프 통합)">
    📋<span class="label">Plans</span>
  </button>
  <button class="rail-btn" data-tab="tab-thumb-notes" title="썸네일 느낌 (경쟁 썸네일을 보고 눌렀을 이유 적기)">
    👀<span class="label">Notes</span>
  </button>
  <button class="rail-btn" data-tab="tab-studio" title="Studio CSV CTR 트래커">
    📁<span class="label">Studio</span>
  </button>
  <button class="rail-btn" data-tab="tab-demand" title="키워드·경쟁 허브 (Pillar 1·2)">
    🎯<span class="label">Hub</span>
  </button>
  <button class="rail-btn" data-tab="tab-ab-simulator" title="실제 검색 피드 & 잘된 썸네일">
    📱<span class="label">Feed A/B</span>
  </button>
  <button class="rail-btn" data-tab="tab-knowledge-drawer" title="지식서랍 (수시 입력 · 원리 카드)">
    📚<span class="label">Drawer</span>
  </button>
</aside>

<main class="app-container">
  <header class="cockpit-header">
    <div class="header-left">
      <div class="eyebrow">
        <span class="pulse-dot"></span>
        <span id="channel-status-label">IHM EASY ENGLISH // COCKPIT v3.0</span>
      </div>
      <h1 class="hero-greeting" id="hero-greeting">Good day, Creator.</h1>
      <div class="card-subtext" id="channel-meta-subtext">데이터를 불러오는 중...</div>
      <div class="card-subtext" id="hub-drip-line" style="font-size:11px;opacity:.75;"></div>
    </div>
    <div class="header-right" id="header-right-container">
      <div class="live-clock" id="live-clock">--:--:-- KST</div>
      <a class="btn btn-sm btn-cyan" id="btn-open-workflow-map" href="/workflow-map" style="font-weight:800;">🗺️ 연결 지도·메모함</a>
      <button class="btn btn-sm" id="btn-remote-pull" title="다른 PC에서 올린 글·데이터·연결 지도를 받아옵니다">🔄 다른 PC 내용 받기</button>
      <button class="btn btn-magenta btn-sm" id="btn-open-studio-rpa" style="font-weight:800;">⚡ Studio 실측 데이터 가져오기</button>
      <button class="btn btn-cyan btn-sm" id="btn-sync-global">↻ 데이터 동기화</button>
      <a class="btn btn-sm btn-amber" id="btn-reauth" href="/auth" style="display:none">🔗 채널 재연결</a>
      <a class="btn btn-sm" id="btn-logout" href="/logout" style="display:none">⎋ 로그아웃</a>
    </div>
  </header>

  <div class="category-tabs-wrapper">
    <nav class="category-tabs" id="category-tabs-nav">
      <button class="tab-pill active" data-tab="tab-overview">⚡ 전체 관제 (Overview)</button>
      <button class="tab-pill" data-tab="tab-planning">📋 기획 리스트</button>
      <button class="tab-pill" data-tab="tab-thumb-notes">👀 썸네일 느낌</button>
      <button class="tab-pill" data-tab="tab-studio">📁 Studio CTR 트래커</button>
      <button class="tab-pill" data-tab="tab-demand">🎯 키워드·경쟁 허브</button>
      <button class="tab-pill" data-tab="tab-ab-simulator">🔍 검색 피드 & 잘된 썸네일</button>
      <button class="tab-pill" data-tab="tab-knowledge-drawer">📚 지식서랍</button>
    </nav>
  </div>

  <div id="tab-content-root">
    <div class="bento-card empty" style="text-align:center;padding:80px">
      <div class="pulse-dot" style="margin:0 auto 16px;width:16px;height:16px"></div>
      <h3>YouTube Channel Lab 데이터 초기화 중...</h3>
    </div>
  </div>
</main>

<div class="modal-overlay" id="global-modal">
  <div class="modal-container">
    <div class="modal-header">
      <h3 id="modal-title" style="font-family:var(--font-display);font-size:18px;color:var(--text-bright)">인스펙터</h3>
      <button class="modal-close" id="modal-close-btn">&times;</button>
    </div>
    <div class="modal-body" id="modal-body"></div>
  </div>
</div>

<script>
const fmt = new Intl.NumberFormat('ko-KR');
const sec = (n) => { n = Math.round(Number(n)||0); return Math.floor(n/60) + '분 ' + (n%60) + '초'; };
const esc = (s) => String(s??'').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Studio 구간 고르기: CTR이 있는 구간 중 가장 최근에 끝난 것, 같은 날 끝나면 더 긴 구간(scripts/studio-reach.mjs와 같은 규칙).
const periodSpanMs = (p) => (Date.parse((p && p.endDate) || '') - Date.parse((p && p.startDate) || '')) || 0;
const pickLatestPeriod = (periods) => Object.values(periods || {})
  .filter((p) => p && p.ctr != null)
  .sort((a, b) => String(b.endDate || '').localeCompare(String(a.endDate || '')) || periodSpanMs(b) - periodSpanMs(a))[0] || null;

let gDashboard = null;
let gHubV2 = null;
let gDesignDrawer = null;
let gPlanningBoard = null;
let gPlanStateFilter = 'ALL';
let gPlanChannelFilter = 'ALL';
let gPlanSignalFilter = '';
let gPlanOwnerFilter = 'ALL';
let gPlanQuery = '';
let gPlanShowLegacy = false;
let gPlanSort = 'stage';
let gPlanSelectedKey = null;
let gPlanNoteStatus = '';
let gPlanView = (function() {
  try {
    const v = localStorage.getItem('ihm_plan_view');
    return (v === 'list' || v === 'calendar' || v === 'scorecard') ? v : 'list';
  } catch (_) { return 'list'; }
})();
let gPlanScheduleOpen = false;
let gPlanAutoPicksOpen = true;
let gSchedulePanelCache = null;
const SCHEDULE_CACHE_TTL_MS = 60 * 1000; // allow-literal: 달력 보기 스케줄 API 60초 재사용
let gDrawerCatFilter = 'ALL';
let gDrawerSearchQuery = '';
let gDrawerComposing = false;
let gDrawerShowHidden = false;
let gDrawerSelectedIds = [];
let gDrawerInputKind = 'video';
let gDrawerInputKindManual = false;
let gDrawerIntentTags = [];
let gDrawerImageDataUrl = '';
let gDrawerImageName = '';
let gDrawerSourceDraft = '';
let gDrawerMemoDraft = '';
let gDrawerPasteDraft = '';
let gDrawerNewIntentDraft = '';
let gDrawerImageReading = false;
let gDrawerEditingId = '';
let gDrawerEditTags = [];
let gDrawerEditMemo = '';
let gDrawerImportId = '';
let gDrawerImportDraft = '';
let gDrawerImportError = '';
let gDrawerImportExtractFrames = true;
let gDrawerTimestampsDraft = '';
let gDrawerCaptureMode = 'auto';
let gDrawerPasteExtractFrames = false;
let gDrawerCaptureId = '';
let gDrawerCaptureDraft = '';
let gDrawerCapturePanelMode = 'auto';
let gDrawerCaptureBusyId = '';
let gDrawerShowHiddenIndex = false;
let gMarketDemand = null;
let gHubPillar1Tag = 'ALL'; // 'ALL' | '유튜브' | '가전블로그' | '영어블로그'
let gHubFormatFilter = 'ALL'; // 'ALL' | '롱폼' | '쇼츠'
let gHubRatioFilter = 'ALL'; // 'ALL' | 'HIGH' | 'LOW'
let gEpisodes = null;
let gKnowledgeDb = null;
let gNextInput = null; // 다음 기획 입력 요약(/api/next-input, 2026-11-12)
let gDemandRefreshSeq = 0;
let gLegacyDemandOpen = false;
let gDemandFilter = (function() {
  try { return localStorage.getItem('ihm_demand_filter') || 'ALL'; } catch (_) { return 'ALL'; }
})();
let gSelectedDemandKeyword = (function() {
  try { return localStorage.getItem('ihm_demand_selected_keyword') || ''; } catch (_) { return ''; }
})();
let gSelectedDemandChannel = (function() {
  try { return localStorage.getItem('ihm_demand_selected_channel') || ''; } catch (_) { return ''; }
})();
let gCurrentTab = (function() {
  try { return localStorage.getItem('ihm_active_tab') || 'tab-overview'; } catch (_) { return 'tab-overview'; }
})();
let gStudioFilter = (function() {
  try { return localStorage.getItem('ihm_studio_filter') || 'LONGFORM'; } catch (_) { return 'LONGFORM'; }
})();
let gStudioViewMode = (function() {
  try { return localStorage.getItem('ihm_studio_view_mode') || 'TABLE'; } catch (_) { return 'TABLE'; }
})();


/* 4-QUADRANT MATRIX STATE */
let gMatrixFormatFilter = 'ALL'; // 'ALL' | 'LONGFORM' | 'SHORTS'
let gMatrixQuadrantFilter = 'ALL'; // 'ALL' | 'Q1' | 'Q2' | 'Q3' | 'Q4'
// null = not manually overridden yet, so computeMatrixDataset() falls back to this channel's
// own dynamic (5%-trimmed, weighted-average) threshold instead of a hardcoded one-size-fits-all
// number (2026-10-02 fix — see the long comment inside computeMatrixDataset() for why).
let gMatrixCtrThreshold = null;
let gMatrixRetThresholdLong = null;
let gMatrixRetThresholdShorts = null;
// Side-channel for computeMatrixDataset() to publish the thresholds it actually resolved
// (user override if set, else the dynamic channel-relative value) so renderMatrixTab() can
// display/plot the real line without recomputing or threading a changed return shape through
// every call site.
let gMatrixResolvedThresholds = { ctr: null, ctrLong: null, ctrShorts: null, retLong: null, retShorts: null };

/* 검색 피드 탭의 "보통·흐림·흑백" 보기 상태 (예전 A/B 시뮬레이터 상태는 2026-11-11에 모두 지웠다) */
let gAbVisionFilter = 'normal'; // 'normal' | 'blur' | 'grayscale' — 새 피드에서도 그대로 쓴다


function updateClock() {
  const now = new Date();
  const kst = new Date(now.getTime() + 9 * 60 * 60000); // toISOString은 UTC라 9시간만 더한다(브라우저 시간대를 더하면 한국 PC에서 UTC가 KST로 보였음, 12/14)
  const timeStr = kst.toISOString().replace('T', ' ').slice(0, 19) + ' KST';
  const el = document.getElementById('live-clock');
  if (el) el.textContent = timeStr;
}
setInterval(updateClock, 1000);
updateClock();

window.addEventListener('error', function(e) {
  if (e.target && e.target.tagName === 'IMG') {
    var fallback = e.target.getAttribute('data-fallback-vid');
    if (fallback) {
      e.target.removeAttribute('data-fallback-vid');
      e.target.src = 'https://i.ytimg.com/vi/' + fallback + '/mqdefault.jpg';
    }
  }
}, true);

function showToast(msg) {
  const t = document.createElement("div");
  t.className = "toast";
  t.innerHTML = "<span>✨ " + msg + "</span>";
  document.body.appendChild(t);
  setTimeout(() => {
    t.style.opacity = "0";
    t.style.transform = "translateY(10px)";
    setTimeout(() => t.remove(), 300);
  }, 2500);
}

function copyToClipboard(text, btnElement) {
  navigator.clipboard.writeText(text).then(() => {
    showToast("클립보드에 복사되었습니다!");
    if (btnElement) {
      const orig = btnElement.innerHTML;
      btnElement.innerHTML = "✓ 복사됨";
      setTimeout(() => btnElement.innerHTML = orig, 1800);
    }
  }).catch(() => prompt("아래 내용을 복사하세요:", text));
}

function openModal(title, htmlContent) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').innerHTML = htmlContent;
  document.getElementById('global-modal').style.display = 'flex';
}
function closeModal() {
  document.getElementById('global-modal').style.display = 'none';
}
document.getElementById('modal-close-btn').onclick = closeModal;
document.getElementById('global-modal').onclick = (e) => {
  if (e.target === document.getElementById('global-modal')) closeModal();
};

function generateSparklineSvg(dataPoints, strokeColor = '#ff2a6d') {
  if (!dataPoints || dataPoints.length < 2) return '';
  const max = Math.max(1, ...dataPoints);
  const min = Math.min(0, ...dataPoints);
  const range = max - min || 1;
  const width = 280;
  const height = 48;
  
  const step = width / (dataPoints.length - 1);
  const points = dataPoints.map((v, i) => {
    const x = i * step;
    const y = height - ((v - min) / range) * (height - 8) - 4;
    return x.toFixed(1) + ',' + y.toFixed(1);
  }).join(' ');

  const areaPoints = points + ' ' + width + ',' + height + ' 0,' + height;
  const gradId = 'grad-' + Math.random().toString(36).slice(2, 8);

  return '<svg class="sparkline-svg" viewBox="0 0 ' + width + ' ' + height + '" preserveAspectRatio="none">' +
    '<defs>' +
      '<linearGradient id="' + gradId + '" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0%" stop-color="' + strokeColor + '" stop-opacity="0.35"/>' +
        '<stop offset="100%" stop-color="' + strokeColor + '" stop-opacity="0.0"/>' +
      '</linearGradient>' +
    '</defs>' +
    '<polygon fill="url(#' + gradId + ')" points="' + areaPoints + '"/>' +
    '<polyline fill="none" stroke="' + strokeColor + '" stroke-width="2.2" stroke-linecap="round" points="' + points + '"/>' +
  '</svg>';
}

function syncActiveTabButtons(tabId) {
  document.querySelectorAll('.rail-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tabId);
  });
  document.querySelectorAll('.tab-pill').forEach(btn => {
    const isActive = btn.dataset.tab === tabId;
    btn.classList.toggle('active', isActive);
    if (isActive) {
      btn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  });
}

function switchTab(tabId) {
  if (tabId === 'tab-episodes') {
    tabId = 'tab-planning';
    gPlanView = 'calendar';
    try { localStorage.setItem('ihm_plan_view', gPlanView); } catch (_) {}
  } else if (tabId === 'tab-benchmark') {
    tabId = 'tab-planning';
    gPlanView = 'scorecard';
    try { localStorage.setItem('ihm_plan_view', gPlanView); } catch (_) {}
  }
  gCurrentTab = tabId;
  try { localStorage.setItem('ihm_active_tab', tabId); } catch (_) {}
  syncActiveTabButtons(tabId);
  renderCurrentTab();
  updateTabScrollButtons();
}

function initCategoryTabsInteractions() {
  const tabsNav = document.getElementById('category-tabs-nav');
  const btnLeft = document.getElementById('btn-tab-scroll-left');
  const btnRight = document.getElementById('btn-tab-scroll-right');
  if (!tabsNav) return;

  // 1. Mouse Wheel Scroll (vertical wheel scrolls horizontally)
  tabsNav.addEventListener('wheel', (e) => {
    if (e.deltaY !== 0) {
      e.preventDefault();
      tabsNav.scrollLeft += e.deltaY * 0.9;
      updateTabScrollButtons();
    }
  }, { passive: false });

  // 2. Drag to Scroll
  let isDown = false;
  let startX = 0;
  let scrollStart = 0;

  tabsNav.addEventListener('mousedown', (e) => {
    isDown = true;
    tabsNav.classList.add('grabbing');
    startX = e.pageX - tabsNav.offsetLeft;
    scrollStart = tabsNav.scrollLeft;
  });

  window.addEventListener('mouseup', () => {
    if (isDown) {
      isDown = false;
      tabsNav.classList.remove('grabbing');
    }
  });

  tabsNav.addEventListener('mousemove', (e) => {
    if (!isDown) return;
    e.preventDefault();
    const x = e.pageX - tabsNav.offsetLeft;
    const walk = (x - startX) * 1.5;
    tabsNav.scrollLeft = scrollStart - walk;
    updateTabScrollButtons();
  });

  // 3. Arrow buttons
  if (btnLeft) {
    btnLeft.onclick = () => {
      tabsNav.scrollBy({ left: -220, behavior: 'smooth' });
      setTimeout(updateTabScrollButtons, 300);
    };
  }
  if (btnRight) {
    btnRight.onclick = () => {
      tabsNav.scrollBy({ left: 220, behavior: 'smooth' });
      setTimeout(updateTabScrollButtons, 300);
    };
  }

  tabsNav.addEventListener('scroll', updateTabScrollButtons);
  window.addEventListener('resize', updateTabScrollButtons);
  updateTabScrollButtons();
}

function updateTabScrollButtons() {
  const tabsNav = document.getElementById('category-tabs-nav');
  const btnLeft = document.getElementById('btn-tab-scroll-left');
  const btnRight = document.getElementById('btn-tab-scroll-right');
  if (!tabsNav || !btnLeft || !btnRight) return;

  const isOverflowing = tabsNav.scrollWidth > tabsNav.clientWidth + 4;
  if (!isOverflowing) {
    btnLeft.style.display = 'none';
    btnRight.style.display = 'none';
    return;
  }

  btnLeft.style.display = tabsNav.scrollLeft > 10 ? 'flex' : 'none';
  btnRight.style.display = (tabsNav.scrollLeft + tabsNav.clientWidth < tabsNav.scrollWidth - 10) ? 'flex' : 'none';
}

document.querySelectorAll('.rail-btn, .tab-pill').forEach(btn => {
  btn.onclick = () => switchTab(btn.dataset.tab);
});

document.addEventListener('click', (e) => {
  const copyBtn = e.target.closest('.btn-copy-text');
  if (copyBtn && copyBtn.dataset.text) {
    copyToClipboard(decodeURIComponent(copyBtn.dataset.text), copyBtn);
    return;
  }
  const tabBtn = e.target.closest('.btn-open-tab');
  if (tabBtn && tabBtn.dataset.targetTab) {
    switchTab(tabBtn.dataset.targetTab);
    return;
  }
  const inspectPkgBtn = e.target.closest('.btn-inspect-pkg');
  if (inspectPkgBtn && inspectPkgBtn.dataset.season && inspectPkgBtn.dataset.ep) {
    const epData = (Array.isArray(gEpisodes) ? gEpisodes : []).find(x => x.season === inspectPkgBtn.dataset.season && x.episode === inspectPkgBtn.dataset.ep);
    if (epData) {
      openEpisodeInspectorModal(epData);
      return;
    }
  }
});

// 경쟁 영상 분석 대기 한 줄(2026-12-06): 서버가 45~90분 랜덤으로 1편씩 분석하는 상태를 헤더 아래에 작은 글로 보인다.
function loadHubDripLine() {
  fetch('/api/hub-drip/status').then(function(r) { return r.ok ? r.json() : null; }).then(function(j) {
    var el = document.getElementById('hub-drip-line');
    if (el && j && j.line) el.textContent = '🧪 경쟁 영상 ' + j.line;
  }).catch(function() {});
}

async function loadAll() {
  loadHubDripLine();
  try {
    const [dashRes, hubRes, epRes, kdbRes, drawerRes, planRes, thumbNotesRes] = await Promise.all([
      fetch('/api/dashboard'),
      fetch('/api/hub-v2'),
      fetch('/api/episodes/summary'),
      fetch('/api/knowledge-db'),
      fetch('/api/design-drawer'),
      fetch('/api/planning-board'),
      fetch('/api/thumb-notes'),
    ]);

    gHubV2 = hubRes.ok ? await hubRes.json() : null;
    gDesignDrawer = drawerRes.ok ? await drawerRes.json() : null;
    gPlanningBoard = planRes.ok ? await planRes.json() : null;
    if (thumbNotesRes.ok) { gThumbNotes = await thumbNotesRes.json(); gThumbNotesLoadError = ''; }
    else { const tnErr = await thumbNotesRes.json().catch(() => ({})); gThumbNotesLoadError = '썸네일 느낌 자료를 불러오지 못했습니다: ' + (tnErr.error || ('상태 ' + thumbNotesRes.status)); }
    const epJson = epRes.ok ? await epRes.json() : [];
    gEpisodes = Array.isArray(epJson) ? epJson : [];
    gKnowledgeDb = kdbRes.ok ? await kdbRes.json() : null;
    // 다음 기획 입력 요약은 화면을 늦추지 않게 따로 불러와서, 오면 전체 관제 탭을 다시 그린다.
    fetch('/api/next-input').then(r => r.ok ? r.json() : null).then(j => {
      gNextInput = j;
      if (gCurrentTab === 'tab-overview' && gDashboard) renderCurrentTab();
    }).catch(() => {});

    if (dashRes.status === 401) {
      renderAuthRequired();
      return;
    }

    if (!dashRes.ok) {
      const errData = await dashRes.json().catch(() => ({}));
      throw new Error(errData.error || ('대시보드 데이터를 불러오지 못했습니다 (상태 코드: ' + dashRes.status + ')'));
    }
    
    gDashboard = await dashRes.json();

    if (gDashboard?.channel) {
      const syncTimeStr = gDashboard.syncedAt ? ('최근 동기화: ' + new Date(gDashboard.syncedAt).toLocaleTimeString('ko-KR', {hour: '2-digit', minute: '2-digit'})) : '동기화 완료';
      const isCached = gDashboard.isOffline ? ' (오프라인 모드)' : (' (' + syncTimeStr + ')');
      document.getElementById('hero-greeting').textContent = 'Welcome back, ' + (gDashboard.channel.title || 'Creator') + '.';
      document.getElementById('channel-meta-subtext').innerHTML = 
        '<span>구독자 <b>' + fmt.format(gDashboard.channel.subscribers || 0) + '명</b></span> · ' +
        '<span>총 조회수 <b>' + fmt.format(gDashboard.channel.totalViews || 0) + '회</b></span> · ' +
        '<span>분석 기간: ' + esc(gDashboard.range?.startDate || '') + ' ~ ' + esc(gDashboard.range?.endDate || '') + '</span>' +
        '<span style="color:var(--accent-cyan);margin-left:6px">' + isCached + '</span>';
      
      const hr = document.getElementById('header-right-container');
      if (hr && gDashboard.channel.thumbnail && !document.getElementById('channel-avatar-img')) {
        const img = document.createElement('img');
        img.id = 'channel-avatar-img';
        img.className = 'thumb-avatar';
        img.src = gDashboard.channel.thumbnail;
        img.alt = '';
        hr.insertBefore(img, hr.firstChild);
      }
      if (gDashboard.isOffline) {
        const reauthBtn = document.getElementById('btn-reauth');
        if (reauthBtn) reauthBtn.style.display = 'inline-flex';
      }
      document.getElementById('btn-logout').style.display = 'inline-flex';
    }

    syncActiveTabButtons(gCurrentTab);
    renderCurrentTab();
  } catch (err) {
    document.getElementById('tab-content-root').innerHTML = '<div class="bento-card" style="color:#ff7676;padding:40px">❌ 데이터 로드 오류: ' + esc(err.message) + '</div>';
  }
}

function renderAuthRequired() {
  document.getElementById('hero-greeting').textContent = 'YouTube 계정 연결 필요';
  document.getElementById('tab-content-root').innerHTML = 
    '<div class="bento-card highlight-cyan" style="text-align:center;padding:60px 20px">' +
      '<h2 style="font-family:var(--font-display);font-size:26px;color:var(--text-bright);margin-bottom:12px">⚡ YouTube Channel Lab 연결</h2>' +
      '<p style="color:var(--text-normal);max-width:540px;margin:0 auto 24px;line-height:1.6">Google OAuth로 채널을 연결하면 실시간 조회수, 시청 지속률, 48시간 사후 평가 및 아웃라이어 댓글 AI 분석을 자유롭게 사용할 수 있습니다.</p>' +
      '<a class="btn btn-cyan" href="/auth" style="font-size:15px;padding:12px 28px">🔗 YouTube 채널 연동 시작하기</a>' +
    '</div>';
}

function renderCurrentTab() {
  const root = document.getElementById('tab-content-root');
  if (!root) return;

  try {
    switch(gCurrentTab) {
      case 'tab-overview':
        root.innerHTML = renderOverviewTab();
        bindOverviewEvents();
        break;
      case 'tab-planning':
        root.innerHTML = renderPlanningTab();
        bindPlanningEvents();
        break;
      case 'tab-episodes':
        gPlanView = 'calendar';
        try { localStorage.setItem('ihm_plan_view', gPlanView); } catch (_) {}
        gCurrentTab = 'tab-planning';
        try { localStorage.setItem('ihm_active_tab', gCurrentTab); } catch (_) {}
        syncActiveTabButtons('tab-planning');
        root.innerHTML = renderPlanningTab();
        bindPlanningEvents();
        break;
      case 'tab-thumb-notes': {
        const tnFocus = thumbNotesCaptureFocus();
        root.innerHTML = renderThumbNotesTab();
        bindThumbNotesEvents();
        thumbNotesRestoreFocus(root, tnFocus);
        break;
      }
      case 'tab-studio':
        root.innerHTML = renderStudioTab();
        bindStudioEvents();
        break;
      case 'tab-demand':
      case 'tab-outlier':
        root.innerHTML = renderMarketDemandTab();
        bindMarketDemandEvents();
        break;
      case 'tab-benchmark':
        gPlanView = 'scorecard';
        try { localStorage.setItem('ihm_plan_view', gPlanView); } catch (_) {}
        gCurrentTab = 'tab-planning';
        try { localStorage.setItem('ihm_active_tab', gCurrentTab); } catch (_) {}
        syncActiveTabButtons('tab-planning');
        root.innerHTML = renderPlanningTab();
        bindPlanningEvents();
        break;
      case 'tab-ab-simulator':
        root.innerHTML = renderAbSimulatorTab();
        bindAbSimulatorEvents();
        break;
      case 'tab-knowledge-drawer':
        root.innerHTML = renderKnowledgeDrawerTab();
        break;
      default:
        root.innerHTML = renderOverviewTab();
        bindOverviewEvents();
    }
    bindDesignDrawerEvents(); // 서랍 카드가 있는 탭이면 버튼을 연결한다(없으면 아무 일도 안 함)
  } catch (err) {
    console.error('Tab render error:', err);
    root.innerHTML = '<div class="bento-card" style="padding:40px; color:var(--accent-magenta); text-align:center;">' +
      '<h3>⚠️ 탭 렌더링 중 오류가 발생했습니다</h3>' +
      '<p style="color:var(--text-normal); margin-top:8px;">' + esc(err.message) + '</p>' +
      '<button class="btn btn-cyan btn-open-tab" data-target-tab="tab-overview" style="margin-top:16px;">⚡ 전체 관제 탭으로 돌아가기</button>' +
    '</div>';
  }
}

/* 다음 기획 입력 요약 카드 (2026-11-12, 읽기 전용)
   매일 루프가 만드는 data/youtube/next-episode-input.md와 같은 계산(/api/next-input)을 짧게 보여 준다.
   숫자는 서버가 실제 파일에서 계산한 값을 그대로 쓰고, 표본이 작으면 가설이라고 붙인다. */
function renderNextInputCard() {
  const n = gNextInput;
  const head = '<div class="card-header"><span class="card-title">🧭 다음 기획 입력</span><span class="badge badge-hold">매일 새벽 1시 자동</span></div>';
  if (!n) return '<div class="bento-card col-12">' + head + '<div class="card-subtext">불러오는 중이거나 아직 없습니다.</div></div>';
  const outcomes = n.outcomes || [];
  const count = (v) => outcomes.filter(o => o.verdict === v).length;
  const items = [];
  items.push('판정 ' + outcomes.length + '편: 통함 ' + count('worked') + ' · 보통 ' + count('neutral') + ' · 안 통함 ' + count('failed') + ' · 보류 ' + count('hold') + ' · 집계 전 ' + count('pending') + (count('worked') + count('failed') === 0 ? ' — 아직 확정 판정이 없어 표본을 쌓는 중' : ''));
  const traitCount = (list, key) => (list || []).filter(v => v.traits && v.traits[key]).length;
  [['LONGFORM', '롱폼'], ['SHORTS', '쇼츠']].forEach(([key, label]) => {
    const c = (n.comparisons || {})[key];
    if (!c) return;
    if (c.status !== 'ok') { items.push(label + ': 비교 보류 (' + esc(c.reason || '') + ')'); return; }
    items.push(label + ' 최근 ' + c.count + '편, 7일 조회 중앙값 ' + fmt.format(c.medianViews7d) + '회' +
      (c.smallSample ? ' <span class="badge badge-hold" style="font-size:10px">작은 표본 · 가설</span>' : '') +
      ' — 상위 3편 / 하위 3편: 물음표 제목 ' + traitCount(c.top, 'question') + '/' + traitCount(c.bottom, 'question') +
      ', 영어로 시작 ' + traitCount(c.top, 'startsWithEnglish') + '/' + traitCount(c.bottom, 'startsWithEnglish'));
  });
  const q = ((n.audience || {}).question || [])[0];
  if (q) items.push('경쟁 영상 시청자 질문 1위: "' + esc(String(q.text).slice(0, 70)) + '" (경쟁 영상 ' + q.videoCount + '개)');
  const r = (n.outlierReports || [])[0];
  if (r) {
    const rLabel = r.ratioMethod === 'peer-median-views-v2'
      ? (r.ratioStatus === 'ok' && r.outlierRatio != null ? ('평소의 ' + (Math.round(Number(r.outlierRatio) * 10) / 10) + '배') : (r.ratioStatus === 'measuring' ? '측정 중' : '판정 보류'))
      : (r.outlierRatio != null ? ('옛 방식 ' + Math.round(Number(r.outlierRatio)) + '배(참고용)') : '측정 전');
    items.push('관찰한 경쟁 영상 ' + (n.outlierReports || []).length + '편 · 1위: <a href="/outlier-report/' + encodeURIComponent(r.videoId) + '" target="_blank" rel="noopener" style="color:var(--accent-amber)">' + esc(String(r.title || r.videoId).slice(0, 40)) + '</a> (' + rLabel + ')');
  }
  const when = n.fileGeneratedAt ? ('파일 ' + new Date(n.fileGeneratedAt).toLocaleString('ko-KR', {month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit'}) + ' · 이 카드는 지금 데이터로 다시 계산') : '파일 아직 없음 · 이 카드는 지금 데이터로 계산';
  return '<div class="bento-card col-12">' + head +
    '<ul style="margin:8px 0 0 18px;padding:0;line-height:1.8;font-size:13px;color:var(--text-normal)">' + items.map(t => '<li>' + t + '</li>').join('') + '</ul>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px">' +
      '<a class="btn btn-sm btn-cyan" href="/transform-sheets" target="_blank" rel="noopener">📝 비교 시트 →</a>' +
      '<a class="btn btn-sm" href="/next-input" target="_blank" rel="noopener">전체 보기 →</a>' +
      '<span class="card-subtext" style="margin-left:auto">' + esc(when) + '</span>' +
    '</div></div>';
}

/* TAB 1: OVERVIEW COCKPIT */
function renderOverviewTab() {
  if (!gDashboard) {
    return '<div class="bento-card" style="padding:40px;text-align:center"><h3>YouTube 데이터를 불러오는 중입니다...</h3></div>';
  }
  const d = gDashboard;
  const summary = d.summary || {};
  const daily = d.daily || [];
  const dailyViews = daily.map(x => Number(x.views) || 0);
  const bestVideo = [...(d.topVideos || [])].sort((a,b) => (b.subscribersPerThousandViews || 0) - (a.subscribersPerThousandViews || 0))[0];

  const types = Object.fromEntries((d.contentTypes || []).map(x => [String(x.creatorContentType).toLowerCase(), x]));
  const shorts = types.shorts || {};
  const vod = types.videoondemand || {};

  // 다음 업로드 대기/예약 패키지가 있으면 전체 관제 탭 최상단에 눈에 띄게 배치한다 (2026-09-17)
  // ⚠️ 예전엔 두 번째 fallback이 lf.status === 'scheduled'이기만 하면(이미 실제로 예약
  // 완료돼 videoId까지 있어도) 무조건 "업로드 대기"로 잡아버리는 버그가 있었다(2026-09-19
  // 확인 — EP16을 실제로 예약해도 동기화 후에도 계속 "업로드 대기"로 보이는 원인이었음).
  // "대기"는 정말 로컬 패키징만 끝나고 아직 유튜브에 아무것도 안 올라간 상태(ready_to_upload/
  // packaged, 또는 scheduled인데 videoId가 없는 경우)에만 해당해야 하므로 fallback을 없앴다.
  const epList = Array.isArray(gEpisodes) ? gEpisodes : [];
  const readyEpisode = epList.find(e => {
    const lf = e.tracks?.longform;
    return lf && (lf.status === 'ready_to_upload' || lf.status === 'packaged' || (lf.status === 'scheduled' && !lf.youtube?.url));
  });

  let readyBannerHtml = '';
  if (readyEpisode) {
    const lf = readyEpisode.tracks?.longform || {};
    const yt = lf.youtube || {};
    const thumb = (yt.thumbnailCandidates && yt.thumbnailCandidates[0]) || (yt.videoId ? ('https://i.ytimg.com/vi/' + yt.videoId + '/mqdefault.jpg') : '');
    const hasCandidate = (yt.thumbnailCandidates && yt.thumbnailCandidates.length > 0);
    const isPrivate = !!yt.videoId;
    // 예전엔 이 배너가 EP16 하나를 염두에 두고 만들어져서 날짜·길이·썸네일 시안 설명이
    // 전부 EP16 값으로 하드코딩돼 있었다 — 그래서 실제로는 다른 에피소드(예: EP18)가 이
    // 배너에 뜨는데도 "2026-09-20", "6분 45초", "시안 A" 같은 EP16 문구가 그대로 나오는
    // 버그가 있었다(2026-09-19 확인). lf.statusLabel(서버가 이미 계산해 둔 "예약 권장:
    // MM/DD(요일) HH:MM KST" 문자열)을 그대로 재사용해 항상 그 에피소드 실제 값과 맞게 한다.
    const scheduleDateText = (lf.statusLabel && lf.statusLabel.split('예약 권장: ')[1]) || '미정';

    readyBannerHtml = 
      '<div class="bento-card col-12" style="background:linear-gradient(135deg, rgba(0,240,255,0.09) 0%, rgba(13,19,32,0.95) 60%, rgba(255,42,109,0.08) 100%); border:1.5px solid var(--accent-cyan); box-shadow:0 0 25px rgba(0,240,255,0.14); padding:20px 24px; margin-bottom:16px; display:flex; flex-direction:column; gap:16px;">' +
        '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:10px;">' +
          '<div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">' +
            '<span class="pulse-dot" style="background:var(--accent-cyan); box-shadow:0 0 12px var(--accent-cyan); width:10px; height:10px; border-radius:50%; display:inline-block;"></span>' +
            '<span class="card-title" style="color:var(--accent-cyan); font-weight:800; letter-spacing:0.8px; margin:0;">🚀 최신 제작 · 다음 업로드 대기 패키지</span>' +
            '<span class="badge" style="background:rgba(0,240,255,0.18); border-color:var(--accent-cyan); color:#fff; font-weight:800; font-size:11px;">' + esc(readyEpisode.season) + ' · ' + esc(readyEpisode.episode) + '</span>' +
            '<span class="badge" style="background:rgba(255,209,102,0.15); border-color:var(--accent-amber); color:var(--accent-amber); font-weight:800; font-size:11px;">📅 공개 예약 권장: ' + esc(scheduleDateText) + '</span>' +
          '</div>' +
          '<div style="display:flex; align-items:center; gap:8px;">' +
            (isPrivate ? '<span class="badge" style="background:rgba(16,185,129,0.15); border-color:var(--accent-emerald); color:var(--accent-emerald); font-size:11px; font-weight:700;">🔒 YouTube 비공개 업로드됨 (' + esc(yt.videoId) + ')</span>' : '<span class="badge badge-hold" style="font-size:11px;">📦 로컬 패키징 완료</span>') +
          '</div>' +
        '</div>' +

        '<div style="display:flex; gap:20px; align-items:center; flex-wrap:wrap;">' +
          (thumb ? 
            '<div style="position:relative; flex-shrink:0;">' +
              '<img src="' + esc(thumb) + '" style="width:240px; height:135px; object-fit:cover; border-radius:10px; border:1px solid var(--border-active); box-shadow:0 6px 18px rgba(0,0,0,0.6); display:block;" alt="">' +
              (hasCandidate ? '<span style="position:absolute; bottom:8px; right:8px; background:rgba(0,0,0,0.75); color:var(--accent-cyan); font-size:10px; font-weight:700; padding:2px 6px; border-radius:4px; border:1px solid var(--accent-cyan);">썸네일 시안 A</span>' : '') +
            '</div>' : '') +

          '<div style="flex:1; min-width:300px;">' +
            '<h3 style="font-family:var(--font-display); font-size:19px; font-weight:800; color:#fff; line-height:1.45; margin-bottom:8px;">' + esc(yt.title || '(제목 미지정)') + '</h3>' +
            '<div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:10px;">' +
              '<span class="tag-chip" style="font-size:11px; border-color:rgba(0,240,255,0.4); color:var(--accent-cyan);">🎬 롱폼</span>' +
              '<span class="tag-chip" style="font-size:11px;">🎯 타겟: 3060 왕초보 파닉스</span>' +
              '<span class="tag-chip" style="font-size:11px;">💬 고정 댓글 1종</span>' +
              '<span class="tag-chip" style="font-size:11px;">🏷️ 태그 ' + ((yt.tags && yt.tags.length) || 20) + '개</span>' +
              (hasCandidate ? '<span class="tag-chip" style="font-size:11px; border-color:var(--accent-emerald); color:var(--accent-emerald);">🖼️ 썸네일 3종 완료</span>' : '') +
            '</div>' +
            '<div style="font-size:12px; color:var(--text-muted); line-height:1.5; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;">' +
              '📝 ' + esc((yt.description || '').slice(0, 160)) + '...' +
            '</div>' +
          '</div>' +

          '<div style="display:flex; flex-direction:column; gap:8px; flex-shrink:0; min-width:200px;">' +
            '<button class="btn btn-magenta btn-inspect-pkg" data-season="' + esc(readyEpisode.season) + '" data-ep="' + esc(readyEpisode.episode) + '" style="padding:10px 16px; font-weight:800; font-size:13px; display:flex; align-items:center; justify-content:center; gap:6px;">' +
              '📦 1-Click 업로드 패키지 열기' +
            '</button>' +
            '<a class="btn btn-outline" href="/api/upload-package-asset/' + encodeURIComponent(lf.contentId || '') + '/index.html" target="_blank" style="padding:8px 14px; font-size:12px; text-align:center; text-decoration:none; display:flex; align-items:center; justify-content:center; gap:6px;">' +
              '📄 패키지 요약 창 열기 ↗' +
            '</a>' +
            (isPrivate ? 
              '<a class="btn btn-cyan" href="https://studio.youtube.com/video/' + encodeURIComponent(yt.videoId) + '/edit" target="_blank" style="padding:8px 14px; font-size:12px; text-align:center; text-decoration:none; display:flex; align-items:center; justify-content:center; gap:6px;">' +
                '🎬 Studio에서 세부정보 입력 ↗' +
              '</a>' : '') +
          '</div>' +
        '</div>' +
      '</div>';
  }

  // 🧭 주간 브리핑 & 목표 계산 (growth-rules.mjs 공식과 연동)
  const dailyRows = d.daily || [];
  const current7 = dailyRows.slice(-7);
  const prev7 = dailyRows.slice(-14, -7);
  const c7Views = current7.reduce((sum, r) => sum + (Number(r.views) || 0), 0);
  const p7Views = prev7.reduce((sum, r) => sum + (Number(r.views) || 0), 0);
  const c7SubsNet = current7.reduce((sum, r) => sum + ((Number(r.subscribersGained) || 0) - (Number(r.subscribersLost) || 0)), 0);
  const deltaViews = c7Views - p7Views;
  const deltaViewsSign = deltaViews >= 0 ? '+' + fmt.format(deltaViews) : fmt.format(deltaViews);
  const viewGoalPct = Math.min(100, Math.round((c7Views / 1000) * 100));
  const subGoalPct = Math.min(100, Math.round((Math.max(0, c7SubsNet) / 3) * 100));

  const t7 = d.trafficSources7d?.rows || [];
  const shortsFeedViews = t7.filter(r => r.insightTrafficSourceType === 'SHORTS').reduce((s, r) => s + (Number(r.views) || 0), 0);
  const linkViews = t7.filter(r => ['RELATED_VIDEO', 'EXT_URL', 'NOTIFICATION', 'END_SCREEN'].includes(r.insightTrafficSourceType)).reduce((s, r) => s + (Number(r.views) || 0), 0);

  const nowMs = Date.now();
  const recentPubs = (d.videoPerformance || []).filter(v => {
    const pub = Date.parse(v.publishedAt);
    return pub && (nowMs - pub) <= 14 * 86400000;
  }).slice(0, 3);

  const briefingCockpitHtml = 
    '<div class="bento-card col-12" style="background:linear-gradient(135deg, rgba(16,22,34,0.95) 0%, rgba(10,14,24,0.98) 100%);border:1px solid rgba(0,240,255,0.3);border-radius:14px;padding:22px;margin-bottom:16px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px;">' +
        '<div style="display:flex;align-items:center;gap:10px;">' +
          '<span style="font-size:20px;">🧭</span>' +
          '<span class="card-title" style="color:var(--accent-cyan);font-weight:800;font-size:16px;margin:0;">주간 성장 브리핑 & 목표 현황판 (Weekly Growth Cockpit)</span>' +
          '<span class="badge badge-pass" style="font-size:11px;">최근 7일 vs 지난주 실측</span>' +
        '</div>' +
        '<div class="card-subtext" style="font-size:12px;">주간 목표: 조회수 1,000회 · 신규 구독 3명</div>' +
      '</div>' +

      '<div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(220px, 1fr));gap:16px;margin-bottom:16px;">' +
        '<div style="background:rgba(255,255,255,0.03);border:1px solid var(--border-subtle);border-radius:10px;padding:14px;">' +
          '<div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-muted);margin-bottom:6px;">' +
            '<span>주간 조회수 목표 (1,000회)</span>' +
            '<b style="color:var(--accent-cyan);">' + viewGoalPct + '%</b>' +
          '</div>' +
          '<div style="font-size:20px;font-weight:800;color:#fff;margin-bottom:8px;">' + fmt.format(c7Views) + '회 <span style="font-size:12px;font-weight:600;color:' + (deltaViews >= 0 ? 'var(--accent-emerald)' : 'var(--accent-red)') + '">(' + deltaViewsSign + ' vs 지난주)</span></div>' +
          '<div style="height:6px;background:#090d16;border-radius:99px;overflow:hidden;">' +
            '<div style="height:100%;width:' + viewGoalPct + '%;background:var(--accent-cyan);border-radius:99px;"></div>' +
          '</div>' +
        '</div>' +

        '<div style="background:rgba(255,255,255,0.03);border:1px solid var(--border-subtle);border-radius:10px;padding:14px;">' +
          '<div style="display:flex;justify-content:space-between;font-size:12px;color:var(--text-muted);margin-bottom:6px;">' +
            '<span>주간 구독 순증 (+3명)</span>' +
            '<b style="color:var(--accent-magenta);">' + subGoalPct + '%</b>' +
          '</div>' +
          '<div style="font-size:20px;font-weight:800;color:#fff;margin-bottom:8px;">+' + c7SubsNet + '명 <span style="font-size:12px;font-weight:600;color:var(--text-muted);">(목표 3명)</span></div>' +
          '<div style="height:6px;background:#090d16;border-radius:99px;overflow:hidden;">' +
            '<div style="height:100%;width:' + subGoalPct + '%;background:var(--accent-magenta);border-radius:99px;"></div>' +
          '</div>' +
        '</div>' +

        '<div style="background:rgba(255,255,255,0.03);border:1px solid var(--border-subtle);border-radius:10px;padding:14px;">' +
          '<div style="font-size:12px;color:var(--text-muted);margin-bottom:6px;">쇼츠 ➔ 롱폼 플라이휠 (최근 7일)</div>' +
          '<div style="font-size:15px;font-weight:700;color:#fff;margin-bottom:4px;">쇼츠 피드: <b>' + fmt.format(shortsFeedViews) + '</b>회</div>' +
          '<div style="font-size:13px;color:var(--accent-cyan);">링크 전환: <b>' + fmt.format(linkViews) + '</b>회 (' + (shortsFeedViews > 0 ? ((linkViews/shortsFeedViews)*100).toFixed(2) : '0') + '%)</div>' +
        '</div>' +
      '</div>' +

      (recentPubs.length > 0 ? 
        '<div style="border-top:1px solid rgba(255,255,255,0.08);padding-top:14px;">' +
          '<div style="font-size:12px;font-weight:700;color:var(--accent-amber);margin-bottom:10px;">⚡ 최근 공개 영상 성적 (골든타임 추적)</div>' +
          '<div style="display:flex;gap:12px;flex-wrap:wrap;">' +
            recentPubs.map(v => {
              const daysAgo = Math.max(0, Math.floor((nowMs - Date.parse(v.publishedAt)) / 86400000));
              return '<div style="flex:1;min-width:260px;background:rgba(0,0,0,0.3);border:1px solid var(--border-subtle);border-radius:8px;padding:10px 14px;">' +
                '<div style="font-size:13px;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + esc(v.title) + '</div>' +
                '<div style="display:flex;gap:10px;margin-top:6px;font-size:12px;color:var(--text-muted);">' +
                  '<span class="badge ' + (daysAgo <= 2 ? 'badge-amber' : 'badge-pass') + '" style="font-size:10px;">' + (daysAgo === 0 ? '오늘' : daysAgo + '일차') + '</span>' +
                  '<span>조회 <b>' + fmt.format(v.views || 0) + '</b>회</span>' +
                  '<span>시청률 <b>' + Number(v.averageViewPercentage || 0).toFixed(1) + '%</b></span>' +
                '</div>' +
              '</div>';
            }).join('') +
          '</div>' +
        '</div>' : '') +
    '</div>';

  let html = '<div class="bento-grid">' +
    readyBannerHtml +
    briefingCockpitHtml +
    renderNextInputCard() +
    '<div class="bento-card col-3">' +
      '<div class="card-header"><span class="card-title">총 조회수 (Views)</span><span class="badge badge-pass">90D</span></div>' +
      '<div class="card-value">' + fmt.format(summary.views || 0) + '</div>' +
      '<div class="card-subtext">일평균 ' + fmt.format(Math.round((summary.views||0)/Math.max(1, daily.length))) + '회</div>' +
      generateSparklineSvg(dailyViews.slice(-20), '#00f0ff') +
    '</div>' +

    '<div class="bento-card col-3">' +
      '<div class="card-header"><span class="card-title">시청 시간 (Watch Time)</span><span class="badge badge-strong-pass">HOURS</span></div>' +
      '<div class="card-value">' + fmt.format(Math.round((summary.estimatedMinutesWatched || 0)/60)) + '<span style="font-size:18px;margin-left:4px">시간</span></div>' +
      '<div class="card-subtext">총 ' + fmt.format(summary.estimatedMinutesWatched || 0) + ' 분 시청</div>' +
      generateSparklineSvg(daily.map(x => Number(x.estimatedMinutesWatched)||0).slice(-20), '#10b981') +
    '</div>' +

    '<div class="bento-card col-3">' +
      '<div class="card-header"><span class="card-title">평균 시청 지속 시간</span><span class="badge badge-hold">AVG RETENTION</span></div>' +
      '<div class="card-value">' + sec(summary.averageViewDuration) + '</div>' +
      '<div class="card-subtext">평균 시청률 <b>' + Number(summary.averageViewPercentage || 0).toFixed(1) + '%</b></div>' +
      // 일별 평균 시청 시간(초) = 시청 분 × 60 ÷ 조회수. 2026-11-12까지는 "조회수 % 50 + 40"이라는 의미 없는 값으로 그려져 있었다.
      generateSparklineSvg(daily.filter(x => Number(x.views) > 0).map(x => Number(x.estimatedMinutesWatched || 0) * 60 / Number(x.views)).slice(-20), '#ffd166') +
    '</div>' +

    '<div class="bento-card col-3">' +
      '<div class="card-header"><span class="card-title">구독자 순증</span><span class="badge badge-strong-pass">NET GAINED</span></div>' +
      '<div class="card-value">+' + fmt.format((summary.subscribersGained || 0) - (summary.subscribersLost || 0)) + '</div>' +
      '<div class="card-subtext">획득 ' + fmt.format(summary.subscribersGained || 0) + ' · 이탈 ' + fmt.format(summary.subscribersLost || 0) + '</div>' +
      generateSparklineSvg(daily.map(x => Math.max(0, (Number(x.subscribersGained)||0) - (Number(x.subscribersLost)||0))).slice(-20), '#ff2a6d') +
    '</div>' +

    (bestVideo ? 
      '<div class="bento-card highlight-magenta col-12" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:20px">' +
        '<div style="display:flex;gap:18px;align-items:center;flex:1;min-width:300px">' +
          (bestVideo.thumbnail || bestVideo.videoId ? 
            '<img class="thumb-img" style="width:220px;height:124px;flex-shrink:0" src="' + esc(bestVideo.thumbnail || 'https://i.ytimg.com/vi/' + bestVideo.videoId + '/mqdefault.jpg') + '" alt="">' : '') +
          '<div>' +
            '<div class="card-header"><span class="card-title" style="color:#ffc2d4">🔥 구독 전환 최고 성과 영상 (Signature Asset)</span></div>' +
            '<div style="font-family:var(--font-display);font-size:20px;font-weight:800;color:#fff;margin-bottom:6px">' + esc(bestVideo.title) + '</div>' +
            '<div class="card-subtext" style="color:#ffccd9">1,000뷰당 구독자 <b>+' + Number(bestVideo.subscribersPerThousandViews || 0).toFixed(1) + '명</b> 전환 · 총 조회수 ' + fmt.format(bestVideo.views) + '회</div>' +
          '</div>' +
        '</div>' +
        '<div style="display:flex;gap:10px">' +
          '<a class="btn btn-magenta" href="' + esc(bestVideo.url) + '" target="_blank">🎬 YouTube 재생</a>' +
          '<button class="btn btn-sm btn-open-tab" data-target-tab="tab-demand">🎯 키워드·경쟁 허브 열기</button>' +
        '</div>' +
      '</div>' : '') +

    '<div class="bento-card col-8">' +
      '<div class="card-header">' +
        '<span class="card-title">영상별 실시간 성장 기여도 (Top Assets)</span>' +
        '<span class="badge badge-pass">PERFORMANCE</span>' +
      '</div>' +
      '<div style="overflow-x:auto">' +
        '<table class="cyber-table">' +
          '<thead><tr><th>영상 제목</th><th>형식</th><th class="right">조회수</th><th class="right">평균시청률</th><th class="right">구독순증</th><th class="right">1천뷰당구독</th></tr></thead>' +
          '<tbody>' +
            (d.topVideos || []).slice(0, 8).map(v => {
              const thumb = v.thumbnail || (v.videoId ? 'https://i.ytimg.com/vi/' + v.videoId + '/mqdefault.jpg' : '');
              return '<tr>' +
                '<td><div style="display:flex;align-items:center;gap:10px">' +
                  (thumb ? '<img class="thumb-mini" src="' + esc(thumb) + '" alt="">' : '') +
                  '<div style="min-width:0;font-weight:700">' + esc(v.title) + '</div>' +
                '</div></td>' +
                '<td><span class="tag-chip" style="font-size:10px">' + (v.creatorContentType === 'SHORTS' ? '쇼츠' : '롱폼') + '</span></td>' +
                '<td class="right"><b>' + fmt.format(v.views || 0) + '</b></td>' +
                '<td class="right">' + Number(v.averageViewPercentage || 0).toFixed(1) + '%</td>' +
                '<td class="right"><span style="color:var(--accent-emerald)">+' + fmt.format(v.subscriberNet || 0) + '</span></td>' +
                '<td class="right"><b>' + Number(v.subscribersPerThousandViews || 0).toFixed(1) + '</b></td>' +
              '</tr>';
            }).join('') +
          '</tbody>' +
        '</table>' +
      '</div>' +
    '</div>' +

    '<div class="bento-card col-4">' +
      '<div class="card-header"><span class="card-title">쇼츠 vs 롱폼 성과 비교</span></div>' +
      '<table class="cyber-table">' +
        '<thead><tr><th>포맷</th><th class="right">조회수</th><th class="right">구독순증</th></tr></thead>' +
        '<tbody>' +
          '<tr><td><b>쇼츠 (Shorts)</b></td><td class="right"><b>' + fmt.format(shorts.views || 0) + '</b></td><td class="right">+' + fmt.format((shorts.subscribersGained||0)-(shorts.subscribersLost||0)) + '</td></tr>' +
          '<tr><td><b>롱폼 (Longform)</b></td><td class="right"><b>' + fmt.format(vod.views || 0) + '</b></td><td class="right">+' + fmt.format((vod.subscribersGained||0)-(vod.subscribersLost||0)) + '</td></tr>' +
        '</tbody>' +
      '</table>' +
      '<div class="card-header" style="margin-top:20px"><span class="card-title">유입 경로 분석 (Traffic)</span></div>' +
      (d.trafficSources || []).slice(0, 4).map(x => {
        const trafficMax = Math.max(1, ...(d.trafficSources||[]).map(t => Number(t.views)||0));
        const pct = Math.max(2, Math.round((Number(x.views||0) / trafficMax) * 100));
        return '<div style="margin:10px 0">' +
          '<div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:4px">' +
            '<span>' + esc(x.insightTrafficSourceType) + '</span>' +
            '<b>' + fmt.format(x.views || 0) + '</b>' +
          '</div>' +
          '<div style="height:5px;background:#090d16;border-radius:99px;overflow:hidden">' +
            '<div style="height:100%;width:' + pct + '%;background:linear-gradient(90deg,var(--accent-cyan),var(--accent-magenta));border-radius:99px"></div>' +
          '</div>' +
        '</div>';
      }).join('') +
    '</div>' +
  '</div>';

  // 새 키워드·경쟁 허브 현황 요약 카드 (3·4차 정비 통합)
  const hub = gHubV2;
  const p1Seeds = hub?.pillar1?.seeds || [];
  const p2Counts = hub?.pillar2?.counts || {};
  const fbCounts = hub?.outcomeFeedback?.counts || {};
  const hubSummary = hub
    ? '3채널 키워드 씨앗 <b style="color:#38bdf8">' + p1Seeds.length + '개</b> · ' +
      '경쟁 허브 <b style="color:#c4b5fd">' + Number(p2Counts.total || 0) + '편</b> (롱폼 ' + Number(p2Counts.longform || 0) + ' · 쇼츠 ' + Number(p2Counts.shorts || 0) + ' · 저배수 대조 ' + Number(p2Counts.lowRatio || 0) + ') · ' +
      '시청자 고민 <b style="color:var(--text-bright)">' + Number(p2Counts.audienceNeeds || 0) + '건</b> · ' +
      '2축 효자 <b style="color:#4ade80">' + Number((fbCounts.superstar_harvest || 0) + (fbCounts.true_winner || 0)) + '편</b>'
    : '키워드·경쟁 허브 데이터를 불러오는 중입니다';

  html += '<div class="bento-card col-12" style="background:#090d16;border:1px solid rgba(6,182,212,0.35);margin-top:14px;padding:16px 20px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px">' +
    '<div>' +
      '<div class="card-title" style="color:var(--accent-cyan);font-size:11px">PILLAR 1 & 2 · KEYWORD & COMPETITOR HUB</div>' +
      '<div style="font-size:16px;font-weight:800;color:var(--text-bright);margin-top:2px">🎯 키워드·경쟁 허브 현황</div>' +
      '<div class="card-subtext" style="margin-top:2px">' + hubSummary + '</div>' +
    '</div>' +
    '<div>' +
      '<button class="btn btn-sm btn-cyan btn-open-tab" data-target-tab="tab-demand" style="padding:6px 14px">🎯 키워드·경쟁 허브 열기 ↗</button>' +
    '</div>' +
  '</div>';

  return html;
}

function bindOverviewEvents() {
  // 2026-11-10: 영상 수동 분류 UI 폐지 (업로드 패키징 개편 시 status.json 기반 자동 연결로 이관 예정)
}

/* TAB 4: 키워드·경쟁 허브 (3·4차 정비 통합 — 기둥 1 3채널 + 기둥 2 쇼츠/롱폼·고/저배수 + 2축 되먹임 + 3중 방어) */
function renderMarketDemandTab() {
  const hub = gHubV2;
  if (!hub) {
    return '<div class="bento-grid">' +
      '<div class="bento-card col-12" style="padding:32px;text-align:center;color:var(--text-muted)">' +
        '키워드·경쟁 허브 데이터를 불러오는 중입니다...' +
      '</div>' +
    '</div>';
  }

  const p1 = hub.pillar1 || { seeds: [], outcomeFeedback: null };
  const p2 = hub.pillar2 || { counts: {}, items: [], channelDefense: {}, audienceNeeds: [] };
  const fb = hub.outcomeFeedback || { recordedCount: 0, counts: {}, harvestKeywords: [] };
  const p1Seeds = Array.isArray(p1.seeds) ? p1.seeds : [];
  const p2Items = Array.isArray(p2.items) ? p2.items : [];
  const defenseMap = p2.channelDefense || {};
  const audienceNeeds = Array.isArray(p2.audienceNeeds) ? p2.audienceNeeds : [];

  const tagCounts = { ALL: p1Seeds.length, '유튜브': 0, '가전블로그': 0, '영어블로그': 0 };
  for (const s of p1Seeds) {
    const t = s?.tag || '유튜브';
    tagCounts[t] = (tagCounts[t] || 0) + 1;
  }
  const filteredSeeds = gHubPillar1Tag === 'ALL'
    ? p1Seeds
    : p1Seeds.filter((s) => (s?.tag || '유튜브') === gHubPillar1Tag);

  const filteredItems = p2Items.filter((it) => {
    if (gHubFormatFilter !== 'ALL' && it?.format !== gHubFormatFilter) return false;
    const r = it?.ratio?.outlierRatio != null ? Number(it.ratio.outlierRatio) : null;
    if (gHubRatioFilter === 'HIGH' && (r == null || r < 3)) return false;
    if (gHubRatioFilter === 'LOW' && (r == null || r >= 1.5)) return false;
    return true;
  });

  const fbCounts = fb.counts || {};
  const highCount = p2Items.filter((i) => Number(i?.ratio?.outlierRatio || 0) >= 3).length;
  const lowCount = p2Items.filter((i) => i?.ratio?.outlierRatio != null && Number(i.ratio.outlierRatio) < 1.5).length;

  let html = '<div class="bento-grid">';

  // 1. 상단 통합 요약 배너
  html += '<div class="bento-card col-12" style="background:linear-gradient(135deg, rgba(6,182,212,0.10), rgba(139,92,246,0.08));border:1.5px solid rgba(6,182,212,0.4);padding:18px 22px">' +
    '<div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:12px">' +
      '<div>' +
        '<div class="card-title" style="color:var(--accent-cyan);font-size:11px">UNIFIED WORKFLOW · PILLAR 1 & 2</div>' +
        '<h2 style="font-family:var(--font-display);font-size:21px;font-weight:900;color:var(--text-bright);margin-top:4px">🎯 키워드·경쟁 허브</h2>' +
        '<div class="card-subtext" style="margin-top:4px">4채널 키워드 창고 + 새 경쟁 허브(쇼츠·롱폼 / 고·저배수 대조) + 2축 성과 되먹임 · 3중 방어가 한 화면에 통합되었습니다.</div>' +
      '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
        '<a class="btn btn-sm btn-cyan" href="/transform-sheets" target="_blank" rel="noopener">📝 비교 시트 →</a>' +
      '</div>' +
    '</div>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">' +
      '<span class="tag-chip" style="background:rgba(6,182,212,0.15);color:#38bdf8;border:1px solid rgba(6,182,212,0.4)">키워드 씨앗 ' + p1Seeds.length + '개 (유튜브 ' + tagCounts['유튜브'] + ' · 가전 ' + tagCounts['가전블로그'] + ' · 영어 ' + tagCounts['영어블로그'] + ')</span>' +
      '<span class="tag-chip" style="background:rgba(139,92,246,0.18);color:#ddd6fe;border:1px solid rgba(139,92,246,0.4)">경쟁 허브 ' + p2Items.length + '편 (고배수 ' + highCount + ' · 저배수 ' + lowCount + ')</span>' +
      '<span class="tag-chip" style="background:rgba(16,185,129,0.16);color:#6ee7b7;border:1px solid rgba(16,185,129,0.4)">시청자 고민 ' + audienceNeeds.length + '건</span>' +
      '<span class="tag-chip" style="background:rgba(245,158,11,0.16);color:#fbbf24;border:1px solid rgba(245,158,11,0.4)">2축 기록 ' + Number(fb.recordedCount || 0) + '편 (효자 ' + Number((fbCounts.superstar_harvest || 0) + (fbCounts.true_winner || 0)) + ' · 보석 ' + Number(fbCounts.hidden_gem_repackage || 0) + ')</span>' +
    '</div>' +
  '</div>';

  // 2. 좌측: 기둥 1 (3채널 키워드 창고)
  html += '<div class="bento-card col-5" style="background:#090e18;border:1px solid var(--border-subtle);padding:18px">' +
    '<div class="card-header" style="margin-bottom:10px;flex-wrap:wrap;gap:8px">' +
      '<div>' +
        '<span style="font-family:var(--font-display);font-size:16px;font-weight:800;color:var(--text-bright)">🔑 기둥 1 · 3채널 키워드 창고</span>' +
        '<div class="card-subtext" style="margin-top:2px">효자 수확 주제는 맨 위로 올라옵니다</div>' +
      '</div>' +
      '<div style="display:flex;gap:4px;flex-wrap:wrap">' +
        ['ALL', '유튜브', '가전블로그', '영어블로그'].map((tag) =>
          '<button class="btn btn-sm btn-hub-p1-tag ' + (gHubPillar1Tag === tag ? 'btn-cyan' : '') + '" data-tag="' + esc(tag) + '">' + (tag === 'ALL' ? '전체' : esc(tag)) + ' (' + Number(tagCounts[tag] || 0) + ')</button>'
        ).join('') +
      '</div>' +
    '</div>' +
    '<div class="demand-kw-scroll" style="display:flex;flex-direction:column;gap:8px;max-height:620px;overflow-y:auto;padding-right:4px">';

  if (filteredSeeds.length === 0) {
    html += '<div style="padding:24px;text-align:center;color:var(--text-muted)">해당 채널의 키워드가 없습니다.</div>';
  } else {
    for (const s of filteredSeeds) {
      const outcome = s?.ourOutcome || null;
      const topLts = (s?.longtails || []).slice(0, 4);
      html += '<div style="background:#05070c;border:1px solid ' + (outcome?.harvestMode ? '#f59e0b' : 'var(--border-subtle)') + ';border-radius:8px;padding:10px 12px">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">' +
          '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">' +
            '<span style="font-weight:800;font-size:13.5px;color:var(--text-bright)">' + esc(s.seed) + '</span>' +
            '<span class="tag-chip" style="font-size:10px;padding:1px 6px">' + esc(s.tag || '유튜브') + '</span>' +
          '</div>' +
          (outcome ? '<span class="tag-chip" style="background:rgba(245,158,11,0.18);color:#fbbf24;border:1px solid #f59e0b;font-size:10px;padding:1px 6px">' + esc(outcome.categoryLabel || outcome.label || '기록') + '</span>' : '') +
        '</div>' +
        '<div class="card-subtext" style="margin-top:4px;font-size:11px">연관어 ' + (s.naverRelatedTop || []).length + '개 · 롱테일 ' + (s.longtails || []).length + '개</div>' +
        (topLts.length ? '<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:6px">' + topLts.map((lt) => {
          const vol = lt?.volume?.total != null ? ' (' + fmt.format(lt.volume.total) + ')' : '';
          return '<span class="tag-chip" style="font-size:10px;padding:1px 6px;background:#090e18">' + esc(lt.text) + vol + '</span>';
        }).join('') + '</div>' : '') +
      '</div>';
    }
  }
  html += '</div></div>';

  // 3. 우측: 기둥 2 (새 경쟁 허브 + 조사탭 붙여넣기 합치기)
  html += '<div class="bento-card col-7" style="background:#090e18;border:1px solid var(--border-subtle);padding:18px">' +
    '<div class="card-header" style="margin-bottom:10px;flex-wrap:wrap;gap:8px">' +
      '<div>' +
        '<span style="font-family:var(--font-display);font-size:16px;font-weight:800;color:var(--text-bright)">📡 기둥 2 · 새 경쟁 허브 (' + filteredItems.length + '편)</span>' +
        '<div class="card-subtext" style="margin-top:2px">핵심 3배↑ 이관 + 1시 자동 쇼츠·롱폼 교차 + 조사탭 중복 합치기</div>' +
      '</div>' +
      '<div style="display:flex;gap:5px;flex-wrap:wrap">' +
        ['ALL', '롱폼', '쇼츠'].map((f) =>
          '<button class="btn btn-sm btn-hub-format ' + (gHubFormatFilter === f ? 'btn-cyan' : '') + '" data-format="' + esc(f) + '">' + (f === 'ALL' ? '전체' : esc(f)) + '</button>'
        ).join('') +
        ['ALL', 'HIGH', 'LOW'].map((r) =>
          '<button class="btn btn-sm btn-hub-ratio ' + (gHubRatioFilter === r ? 'btn-cyan' : '') + '" data-ratio="' + esc(r) + '">' + (r === 'ALL' ? '배수 전체' : (r === 'HIGH' ? '고배수 3배↑' : '저배수 1.5배↓')) + '</button>'
        ).join('') +
      '</div>' +
    '</div>' +

    // 조사탭 링크/텍스트 붙여넣기 보충 상자
    '<div style="background:#05070c;border:1px solid var(--border-subtle);border-radius:8px;padding:10px 12px;margin-bottom:12px">' +
      '<div style="font-size:11.5px;font-weight:700;color:var(--accent-cyan);margin-bottom:6px">📋 조사탭 링크·텍스트 보충 (겹치는 영상은 최신 수치로 합칩니다)</div>' +
      '<div style="display:flex;gap:8px;align-items:flex-start">' +
        '<textarea id="hub-ingest-text" rows="2" placeholder="유튜브 링크나 크롬 제미나이 조사 결과를 붙여넣으세요..." style="flex:1;background:#090e18;color:var(--text-bright);border:1px solid var(--border-subtle);border-radius:6px;padding:6px 8px;font-size:12px"></textarea>' +
        '<button class="btn btn-sm btn-cyan" id="btn-hub-ingest" style="white-space:nowrap">보충·합치기</button>' +
      '</div>' +
      '<div id="hub-ingest-status" style="font-size:11px;color:var(--text-muted);margin-top:4px"></div>' +
    '</div>' +

    '<div style="display:flex;flex-direction:column;gap:8px;max-height:520px;overflow-y:auto;padding-right:4px">';

  if (filteredItems.length === 0) {
    html += '<div style="padding:24px;text-align:center;color:var(--text-muted)">조건에 맞는 경쟁 영상이 없습니다.</div>';
  } else {
    for (const it of filteredItems.slice(0, 40)) {
      const ratioVal = it?.ratio?.outlierRatio != null ? Number(it.ratio.outlierRatio).toFixed(1) + '배' : '측정 전';
      const def = it?.channelId ? defenseMap[it.channelId] : null;
      const defBadge = def && def.rankPenalty > 0
        ? '<span class="tag-chip" style="background:rgba(239,68,68,0.16);color:#f87171;font-size:10px;padding:1px 6px">순위 1칸 하락</span>'
        : (def && def.restoredReason
          ? '<span class="tag-chip" style="background:rgba(16,185,129,0.16);color:#6ee7b7;font-size:10px;padding:1px 6px">' + esc(def.restoredReason) + '</span>'
          : (def && def.dipExemptCount > 0 ? '<span class="tag-chip" style="background:rgba(245,158,11,0.15);color:#fbbf24;font-size:10px;padding:1px 6px">동반침체 면제</span>' : ''));
      const hookText = it?.analysis?.narration?.first3sHook?.what || it?.analysis?.packaging?.titleHook?.pattern || '';
      const mergedBadge = Array.isArray(it?.sourcesMerged) && it.sourcesMerged.length > 1
        ? '<span class="tag-chip" style="font-size:10px;padding:1px 6px;color:#38bdf8">합침 ' + it.sourcesMerged.length + '회</span>'
        : '';

      html += '<div style="background:#05070c;border:1px solid var(--border-subtle);border-radius:8px;padding:10px 12px">' +
        '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;flex-wrap:wrap">' +
          '<a href="https://youtube.com/watch?v=' + encodeURIComponent(it.videoId) + '" target="_blank" rel="noopener" style="font-weight:800;font-size:13px;color:var(--text-bright);text-decoration:none;flex:1;min-width:180px">▶ ' + esc(it.title || it.videoId) + '</a>' +
          '<div style="display:flex;gap:4px;flex-wrap:wrap">' +
            '<span class="tag-chip" style="font-size:10px;padding:1px 6px">' + esc(it.format || '롱폼') + '</span>' +
            '<span class="tag-chip" style="background:rgba(245,158,11,0.18);color:#fbbf24;font-size:10px;padding:1px 6px;font-weight:800">' + esc(ratioVal) + '</span>' +
            mergedBadge +
            defBadge +
          '</div>' +
        '</div>' +
        '<div class="card-subtext" style="margin-top:3px;font-size:11px">' + esc(it.channelTitle || '') + ' · ' + esc(it.sourceTag || '') + ' · 조회 ' + fmt.format(it?.stats?.viewCount || 0) + '회</div>' +
        (hookText ? '<div style="font-size:11.5px;color:var(--text-normal);margin-top:5px;line-height:1.45">💡 ' + esc(hookText.slice(0, 140)) + '</div>' : '') +
      '</div>';
    }
  }
  html += '</div></div>';

  // 4. 하단: 검증된 시청자 고민·질문 (이관 105건+)
  html += '<div class="bento-card col-12" style="background:#090e18;border:1px solid var(--border-subtle);padding:16px 20px">' +
    '<div class="card-header" style="margin-bottom:8px">' +
      '<span class="card-title">💬 검증된 시청자 고민·질문 (' + audienceNeeds.length + '건)</span>' +
      '<span class="card-subtext">댓글 원문 확인 기반</span>' +
    '</div>' +
    // 12/15 대표님: 105건 중 앞 12건만 보이던 것을 전부 보이게(많이 나온 순, 상자 안에서 내려 보기)
    '<div id="hub-audience-needs" style="display:flex;gap:8px;flex-wrap:wrap;max-height:360px;overflow-y:auto;padding-right:4px">' +
      ([...audienceNeeds].sort((a, b) => Number(b.occurrences || 0) - Number(a.occurrences || 0)).map((n) =>
        '<span class="tag-chip" style="font-size:11px;padding:4px 9px;background:#05070c;white-space:normal;text-align:left;max-width:100%">' + esc(n.text || '') + ' (' + Number(n.occurrences || 1) + ')</span>'
      ).join('') || '<span class="card-subtext">수집된 시청자 고민이 아직 없습니다.</span>') +
    '</div>' +
  '</div>';

  html += '</div>';
  return html;
}

function bindMarketDemandEvents() {
  document.querySelectorAll('.btn-hub-p1-tag').forEach((btn) => {
    btn.onclick = () => {
      gHubPillar1Tag = btn.dataset.tag || 'ALL';
      renderCurrentTab();
    };
  });
  document.querySelectorAll('.btn-hub-format').forEach((btn) => {
    btn.onclick = () => {
      gHubFormatFilter = btn.dataset.format || 'ALL';
      renderCurrentTab();
    };
  });
  document.querySelectorAll('.btn-hub-ratio').forEach((btn) => {
    btn.onclick = () => {
      gHubRatioFilter = btn.dataset.ratio || 'ALL';
      renderCurrentTab();
    };
  });
  const ingestBtn = document.getElementById('btn-hub-ingest');
  if (ingestBtn) {
    ingestBtn.onclick = async () => {
      const ta = document.getElementById('hub-ingest-text');
      const st = document.getElementById('hub-ingest-status');
      const rawText = ta ? ta.value.trim() : '';
      if (!rawText) {
        if (st) st.textContent = '링크나 조사 결과를 먼저 붙여넣어 주세요.';
        return;
      }
      if (st) st.textContent = '분석 및 중복 합치기 중...';
      try {
        const res = await fetch('/api/hub-v2/ingest', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({rawText, sourceTag: '스튜디오조사'}),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || '요청 실패');
        if (st) st.textContent = '완료: 신규 ' + (data.analyzedCount || 0) + '편 · 합치기 ' + (data.mergedCount || 0) + '편';
        if (ta) ta.value = '';
        await refreshAnalysisDerivedDataSilently();
        renderCurrentTab();
      } catch (err) {
        if (st) st.textContent = '오류: ' + err.message;
      }
    };
  }

}

/* TAB: 📚 지식서랍 (수시 입력 · 원리 카드) */
// === 통합 기획 리스트 탭 (2026-12-10, 전체 관제 바로 옆 · 3층 점진적 공개) ===
function formatPlanDateKst(raw) {
  if (!raw) return '';
  const s = String(raw);
  const d = new Date(s);
  if (!Number.isNaN(d.getTime()) && s.includes('T')) {
    const kst = new Date(d.getTime() + 9 * 3600 * 1000);
    return (kst.getUTCMonth() + 1) + '/' + kst.getUTCDate() + ' ' + String(kst.getUTCHours()).padStart(2, '0') + ':' + String(kst.getUTCMinutes()).padStart(2, '0');
  }
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? (Number(m[2]) + '/' + Number(m[3])) : s.slice(0, 10);
}

function planStateChipClass(state) {
  if (state === 'approval') return 'danger';
  if (state === 'in_progress') return 'info';
  if (state === 'scheduled') return 'warn';
  if (state === 'published') return 'ok';
  if (state === 'dropped') return 'hold';
  return 'muted';
}

function planIndexChipClass(indexState) {
  if (indexState === '색인됨') return 'ok';
  if (indexState === '리디렉션 오류') return 'danger';
  if (indexState === '미색인' || indexState === '미등록') return 'warn';
  return 'muted';
}

function planDerivChipClass(st) {
  if (st === 'published' || st === 'posted') return 'ok';
  if (st === 'scheduled') return 'info';
  if (st === 'candidate' || st === 'draft' || st === 'in_progress' || st === 'approval') return 'warn';
  return 'muted';
}

function planPriorityBadgeHtml(note) {
  const p = note?.priority || '';
  if (p === 'urgent') return '<span class="plan-chip danger">🔥 최우선</span>';
  if (p === 'focus') return '<span class="plan-chip warn">⭐ 관심</span>';
  if (p === 'hold') return '<span class="plan-chip muted">⏸️ 보류</span>';
  return '';
}

function findEpisodeByContentId(dir) {
  if (!dir || !Array.isArray(gEpisodes)) return null;
  return gEpisodes.find(ep =>
    Object.values(ep?.tracks || {}).some(tr => tr && tr.contentId === dir)
  ) || null;
}

function formatVerdictLabel(raw) {
  if (!raw) return '';
  const map = { worked: '통함', neutral: '보통', failed: '안 통함', hold: '보류', pending: '집계 전' };
  return map[raw] || String(raw);
}

function verdictChipClass(label) {
  if (label === '전반 양호' || label === '통함') return 'ok';
  if (label === '일부 막힘' || label === '보류' || label === '표본 작음') return 'warn';
  if (label === '재검토' || label === '안 통함') return 'danger';
  return 'muted';
}

function formatSourcesSummary(sources) {
  if (!sources || typeof sources !== 'object') return [];
  const comps = Array.isArray(sources.competitors) ? sources.competitors : [];
  const parts = [];
  if (comps.length) {
    parts.push(comps.map(c => (c.channelTitle || '') + (c.sourceRatio != null ? ' (' + c.sourceRatio + '배)' : '')).filter(Boolean).join(', '));
  }
  if (sources.audience) parts.push('고민: ' + sources.audience);
  return parts;
}

function formatCalendarDateHeading(dateKst, todayKst) {
  if (!dateKst) return '';
  const parts = String(dateKst).split('-');
  if (parts.length !== 3) return dateKst;
  const d = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])));
  const days = ['일', '월', '화', '수', '목', '금', '토'];
  const wd = days[d.getUTCDay()] || '';
  const tag = dateKst === todayKst ? ' · 오늘' : '';
  return Number(parts[1]) + '월 ' + Number(parts[2]) + '일 (' + wd + ')' + tag;
}

function formatPlanDurKo(sec) {
  if (typeof sec !== 'number' || !Number.isFinite(sec)) return '집계 중';
  const s = Math.round(sec);
  if (s < 60) return s + '초';
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return m + '분' + (rem > 0 ? ' ' + rem + '초' : '');
}

function formatYoutubeCtrLine(d) {
  if (!d) return '집계 중';
  if (typeof d.impressions === 'number' && d.impressions > 0 && typeof d.ctr === 'number') {
    const clkText = d.clicksExact && typeof d.clicks === 'number'
      ? fmt.format(d.clicks)
      : (d.ctr === 0 ? '0' : (typeof d.clicksEst === 'number' ? '약 ' + fmt.format(d.clicksEst) : '?'));
    return '클릭률 ' + d.ctr + '% (' + clkText + '/' + fmt.format(d.impressions) + ')';
  }
  if (d.impressions === 0) return '노출 0 (클릭 전)';
  return '노출 집계 중';
}

function formatRetPointLabel(pt, defaultLabel) {
  if (!pt || pt.watchPct == null) return '';
  const lbl = (typeof pt.sec === 'number' && typeof pt.targetSec === 'number' && Math.abs(pt.sec - pt.targetSec) >= 3)
    ? (pt.sec + '초')
    : defaultLabel;
  return lbl + ' ' + pt.watchPct + '%';
}

function planRelChipClass(score) {
  if (typeof score !== 'number' || !Number.isFinite(score)) return 'muted';
  if (score >= 50) return 'ok';
  if (score >= 35) return 'warn';
  return 'danger';
}

function planConfidenceChipClass(confidence) {
  if (confidence === '확인됨' || confidence === '높음') return 'ok';
  if (confidence === '가설(표본 부족)') return 'hypo';
  if (confidence === '집계 전') return 'warn';
  if (confidence === '구 기획(참고)') return 'muted';
  return 'muted';
}

function planPeriodChipClass(isSettled) {
  return isSettled ? 'ok' : 'info';
}

function getPlanSortCtr(it) {
  const d = it.youtubeOutcome?.display;
  if (d || it.youtubeOutcome) {
    const imp = d?.impressions ?? it.youtubeOutcome?.impressions7d;
    const rate = d?.ctr ?? it.youtubeOutcome?.ctr7d;
    if (typeof imp === 'number' && imp > 0 && typeof rate === 'number') return rate;
    return -1;
  }
  const bs = it.blogSignals;
  if (typeof bs?.impressions28d === 'number' && bs.impressions28d > 0 && typeof bs?.ctr28d === 'number') return bs.ctr28d;
  return -1;
}

function getPlanSortClicks(it) {
  const d = it.youtubeOutcome?.display;
  if (d || it.youtubeOutcome) {
    const c = d?.clicksExact && typeof d.clicks === 'number' ? d.clicks : d?.clicksEst;
    return typeof c === 'number' ? c : -1;
  }
  const bs = it.blogSignals;
  return typeof bs?.clicks28d === 'number' ? bs.clicks28d : -1;
}

function getPlanSortImpressions(it) {
  const d = it.youtubeOutcome?.display;
  if (d || it.youtubeOutcome) {
    const imp = d?.impressions ?? it.youtubeOutcome?.impressions7d;
    return typeof imp === 'number' ? imp : -1;
  }
  const bs = it.blogSignals;
  return typeof bs?.impressions28d === 'number' ? bs.impressions28d : -1;
}

function getPlanSortRetention(it) {
  const d = it.youtubeOutcome?.display;
  if (d || it.youtubeOutcome) {
    const v = d?.avgViewPct ?? it.youtubeOutcome?.avgViewPct;
    return typeof v === 'number' ? v : -1;
  }
  const cl = it.blogSignals?.clarity;
  return (cl && (cl.sessions || 0) > 0 && typeof cl.scrollDepthPct === 'number') ? cl.scrollDepthPct : -1;
}

function getPlanSortStayed(it) {
  const d = it.youtubeOutcome?.display;
  if (d || it.youtubeOutcome) {
    const v = d?.stayedPct ?? it.youtubeOutcome?.stayedPct;
    return typeof v === 'number' ? v : -1;
  }
  return -1;
}

function getPlanSortViews(it) {
  const d = it.youtubeOutcome?.display;
  if (d || it.youtubeOutcome) {
    const v = d?.views ?? it.youtubeOutcome?.views7d;
    return typeof v === 'number' ? v : -1;
  }
  const cl = it.blogSignals?.clarity;
  return (cl && typeof cl.sessions === 'number') ? cl.sessions : -1;
}

function getFilteredPlanningItems(board) {
  const all = Array.isArray(board?.items) ? board.items : [];
  let list = gPlanShowLegacy ? all.slice() : all.filter(it => !it.isLegacy);

  if (gPlanSignalFilter && board?.loopSignals?.[gPlanSignalFilter]) {
    const allowed = new Set(board.loopSignals[gPlanSignalFilter].keys || []);
    list = list.filter(it => allowed.has(it.key));
  }
  if (gPlanStateFilter !== 'ALL') list = list.filter(it => it.state === gPlanStateFilter);
  if (gPlanChannelFilter !== 'ALL') list = list.filter(it => it.channel === gPlanChannelFilter);
  if (gPlanOwnerFilter === 'PRIORITY') list = list.filter(it => Boolean(it.ownerNote?.priority));
  else if (gPlanOwnerFilter === 'MEMO') list = list.filter(it => Boolean(it.ownerNote?.memo));

  const q = String(gPlanQuery || '').trim().toLowerCase();
  if (q) {
    list = list.filter(it => {
      const hay = [it.title, it.code, it.coreLine, it.subStage, it.ownerNote?.memo, it.blogSignals?.targetKeyword, it.blogSignals?.cluster].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }

  const pRank = { urgent: 0, focus: 1, '': 2, hold: 3 };
  const sRank = { approval: 0, in_progress: 1, scheduled: 2, published: 3, dropped: 4 };
  if (gPlanSort === 'priority') {
    list.sort((a, b) => (pRank[a.ownerNote?.priority || ''] ?? 2) - (pRank[b.ownerNote?.priority || ''] ?? 2) || (sRank[a.state] ?? 9) - (sRank[b.state] ?? 9));
  } else if (gPlanSort === 'latest') {
    list.sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  } else if (gPlanSort === 'ctr') {
    list.sort((a, b) => (getPlanSortCtr(b) - getPlanSortCtr(a)) || (getPlanSortClicks(b) - getPlanSortClicks(a)) || (getPlanSortImpressions(b) - getPlanSortImpressions(a)));
  } else if (gPlanSort === 'retention') {
    list.sort((a, b) => (getPlanSortRetention(b) - getPlanSortRetention(a)) || ((b.youtubeOutcome?.retention?.relativeAvgScore ?? -1) - (a.youtubeOutcome?.retention?.relativeAvgScore ?? -1)));
  } else if (gPlanSort === 'stayed') {
    list.sort((a, b) => (getPlanSortStayed(b) - getPlanSortStayed(a)) || (getPlanSortViews(b) - getPlanSortViews(a)));
  } else if (gPlanSort === 'views') {
    list.sort((a, b) => (getPlanSortViews(b) - getPlanSortViews(a)));
  }
  return list;
}

function renderPlanningDetailDrawer(item) {
  if (!item) return '';
  const isYt = item.channel === 'youtube_longform' || item.channel === 'youtube_shorts';
  const note = item.ownerNote || { priority: '', memo: '' };
  const prioBtn = (val, label) => '<button type="button" class="btn btn-sm ' + ((note.priority || '') === val ? 'btn-cyan' : '') + ' btn-plan-prio" data-prio="' + esc(val) + '">' + esc(label) + '</button>';

  let bodyHtml = '';
  if (item.blockers && item.blockers.length) {
    bodyHtml += '<div class="plan-drawer-sec" style="border-color:rgba(244,63,94,0.6);background:rgba(244,63,94,0.1);">' +
      '<h4 style="color:#fda4af">🚨 지금 막힌 이유 (' + item.blockers.length + ')</h4>' +
      '<ul style="margin:0;padding-left:18px;font-size:12px;color:#fecdd3;line-height:1.6;">' +
        item.blockers.map(b => '<li>' + esc(b) + '</li>').join('') +
      '</ul></div>';
  }

  // 대표님 우선순위·한 줄 메모 박스
  bodyHtml += '<div class="plan-drawer-sec">' +
    '<h4>📝 대표님 우선순위 · 한 줄 메모 (다른 PC 자동 동기화)</h4>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">' +
      prioBtn('', '표시 없음') +
      prioBtn('urgent', '🔥 최우선') +
      prioBtn('focus', '⭐ 관심') +
      prioBtn('hold', '⏸️ 보류') +
    '</div>' +
    '<div style="display:flex;gap:8px;align-items:center;">' +
      '<input id="plan-drawer-memo-input" type="text" maxlength="300" value="' + esc(note.memo || '') + '" placeholder="예: 다음 롱폼 1순위, 썸네일 대비 더 키우기..." style="flex:1;background:#070c16;border:1px solid var(--border-subtle);color:var(--text-bright);padding:8px 10px;border-radius:8px;font-size:12px;">' +
      '<button type="button" id="btn-plan-save-note" class="btn btn-cyan btn-sm" data-key="' + esc(item.key) + '">💾 저장</button>' +
    '</div>' +
    (gPlanNoteStatus ? '<div style="font-size:11px;color:#6ee7b7;margin-top:6px;">' + esc(gPlanNoteStatus) + '</div>' : '') +
  '</div>';

  if (isYt) {
    const g = item.gates || {};
    const ap = g.afterPublish || {};
    const ing = item.ingredients || {};
    const yo = item.youtubeOutcome || null;
    const chk = (ok, label) => '<span class="plan-chip ' + (ok ? 'ok' : 'muted') + '">' + (ok ? '✅ ' : '⬜ ') + esc(label) + '</span>';

    bodyHtml += '<div class="plan-drawer-sec">' +
      '<h4>🚦 3대 관문 & 사후 마무리 도장</h4>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
        chk(g.sheetApproved, '1관문 시트 승인') +
        chk(g.renderApproved, '2관문 렌더 승인') +
        chk(g.uploadedOrScheduled, '3관문 업로드·예약') +
        chk(ap.posted, '고정 댓글 게시') +
        chk(ap.pinned, '댓글 상단 고정') +
        chk(ap.aiMarked, 'AI 표시') +
        chk(ap.playlistLinked, '재생목록') +
        chk(ap.subtitlesPublished, '한국어 자막') +
      '</div></div>';

    bodyHtml += '<div class="plan-drawer-sec">' +
      '<h4>🧪 기획 재료 · 시험 변수 · 지식서랍</h4>' +
      '<div style="display:flex;flex-direction:column;gap:6px;font-size:12px;line-height:1.55;">' +
        (ing.audienceBridge ? '<div><b style="color:var(--text-bright)">시청자 고민 연결:</b> ' + esc(ing.audienceBridge) + '</div>' : '') +
        (ing.testVariables?.length ? '<div><b style="color:var(--text-bright)">이번 편 시험 변수:</b> ' + esc(ing.testVariables.join(' / ')) + '</div>' : '') +
        (ing.blindReview ? '<div><b style="color:var(--text-bright)">백지 눈 검수:</b> ' + esc(ing.blindReview) + '</div>' : '') +
        (ing.aiRecommendation ? '<div><b style="color:var(--text-bright)">AI 추천 조합:</b> ' + esc(ing.aiRecommendation) + '</div>' : '') +
        (ing.drawerRefs?.length
          ? '<div><b style="color:var(--text-bright)">참고 지식서랍:</b> ' + ing.drawerRefs.map(r => esc(r.id + (r.why ? '(' + r.why + ')' : ''))).join(', ') + '</div>'
          : '<div style="color:var(--text-muted)">참고 지식서랍: 연결 없음</div>') +
        (ing.pitchReason ? '<div><b style="color:var(--text-bright)">피치 판단 이유:</b> ' + esc(ing.pitchReason) + '</div>' : '') +
      '</div></div>';

    if (item.state === 'dropped') {
      const isArchivedSheet = item.subStage === '시트 보관(비교 자료)';
      const holdTagLabel = isArchivedSheet ? '📦 시트 보관' : '⏸️ 피치 보류';
      const holdReason = isArchivedSheet ? (ing.archiveReason || '') : (ing.pitchReason || item.coreLine || '');
      const holdReasonLabel = isArchivedSheet ? '시트 보관 이유:' : '보류·폐기 이유:';
      bodyHtml += '<div class="plan-drawer-sec"><h4>📊 시청자 지표 · 어디까지 봤는지 · A/B <span class="plan-chip hold" style="margin-left:6px">' + esc(holdTagLabel) + '</span><span class="plan-chip muted" style="margin-left:4px">미공개</span></h4><div style="font-size:12px;color:var(--text-muted);line-height:1.55;">유튜브에 아직 올리지 않은 미공개(' + esc(item.subStage || '보류·폐기') + ') 항목이라 조회·클릭·이탈 숫자가 없습니다.</div>' + (holdReason ? '<div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:rgba(192,38,211,0.08);border:1px solid rgba(217,70,239,0.28);font-size:12px;color:var(--text-normal);line-height:1.55;"><b style="color:#f5d0fe;">' + esc(holdReasonLabel) + '</b> ' + esc(holdReason) + '</div>' : '') + '</div>';
    } else if (yo) {
      const d = yo.display || null;
      const ret = yo.retention || null;
      const isShorts = item.channel === 'youtube_shorts';
      const verdictLabel = formatVerdictLabel(yo.verdicts?.unified || yo.unifiedVerdict);
      const srcParts = formatSourcesSummary(yo.sources);
      const ctrCellText = d
        ? (typeof d.impressions === 'number' && d.impressions > 0 && typeof d.ctr === 'number'
          ? (d.ctr + '% (' + (d.clicksExact && typeof d.clicks === 'number' ? fmt.format(d.clicks) : (d.ctr === 0 ? '0' : (typeof d.clicksEst === 'number' ? '약 ' + fmt.format(d.clicksEst) : '?'))) + '/' + fmt.format(d.impressions) + ')')
          : (d.impressions === 0 ? '노출 0 (클릭 전)' : '노출 집계 중'))
        : '집계 중';
      const avgDurText = (d?.avgViewSec != null ? formatPlanDurKo(d.avgViewSec) : '집계 중')
        + (d?.avgViewPct != null ? ' (' + d.avgViewPct + '%)' : '')
        + (d?.durationSec ? ' / 전체 ' + formatPlanDurKo(d.durationSec) : '');
      const box4Title = isShorts ? '안 넘김 비율' : '평균 상대 지속률';
      const box4Val = isShorts
        ? (d?.stayedPct != null ? d.stayedPct + '%' : '집계 중')
        : (ret?.relativeAvgScore != null ? ret.relativeAvgScore + '점 (평균 50점)' : '집계 전');
      const subsVal = d?.subs != null ? ((d.subs > 0 ? '+' : '') + d.subs + '명') : '집계 중';
      const viewersTitle = '신규 / 재방문' + (d?.viewersPeriodLabel ? ' (' + d.viewersPeriodLabel + ')' : '');
      const viewersVal = d?.newViewers != null
        ? ('신규 ' + fmt.format(d.newViewers) + ' · 재방문 ' + fmt.format(d.returningViewers ?? 0))
        : '집계 전';

      let retBlockHtml = '';
      if (ret) {
        const ptItems = [
          ret.at10s ? { label: formatRetPointLabel(ret.at10s, '10초'), rel: ret.at10s.relativeScore } : null,
          ret.at30s ? { label: formatRetPointLabel(ret.at30s, '30초'), rel: ret.at30s.relativeScore } : null,
          ret.atHalf?.watchPct != null ? { label: '절반 ' + ret.atHalf.watchPct + '%', rel: ret.atHalf.relativeScore } : null,
          ret.atEnd?.watchPct != null ? { label: '끝 ' + ret.atEnd.watchPct + '%', rel: ret.atEnd.relativeScore } : null,
        ].filter(Boolean);
        const ptsHtml = ptItems.length
          ? '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">' +
              ptItems.map(p => '<span class="plan-chip ' + planRelChipClass(p.rel) + '">' + esc(p.label) + (p.rel != null ? ' (상대 ' + p.rel + '점)' : '') + '</span>').join('') +
            '</div>'
          : '';
        const avgRelHtml = ret.relativeAvgScore != null
          ? '<div style="font-size:11.5px;color:var(--text-normal);margin-bottom:4px;"><b>평균 상대 지속률:</b> <span class="plan-chip ' + planRelChipClass(ret.relativeAvgScore) + '">상대 ' + ret.relativeAvgScore + '점</span> · 유튜브 같은 길이 평균 50점' + (ret.startDate && ret.endDate ? ' (' + esc(ret.startDate + ' ~ ' + ret.endDate) + ')' : '') + '</div>'
          : '';
        const dropsHtml = Array.isArray(ret.topDrops) && ret.topDrops.length
          ? '<div style="font-size:11.5px;color:#fda4af;"><b>가장 큰 이탈 구간:</b> ' + ret.topDrops.map(dr => esc(dr.fromSec + '~' + dr.toSec + '초 (-' + dr.dropPct + '%p)')).join(' · ') + '</div>'
          : '';
        retBlockHtml = '<div style="margin-top:8px;padding:8px 10px;border-radius:8px;background:rgba(7,12,22,0.75);border:1px solid rgba(148,163,184,0.18);">' +
          '<div style="font-size:11.5px;font-weight:700;color:var(--text-bright);margin-bottom:6px;">📉 어디까지 봤는지 (이탈 곡선)</div>' +
          ptsHtml + avgRelHtml + dropsHtml +
        '</div>';
      } else {
        retBlockHtml = '<div style="font-size:11.5px;color:var(--text-muted);margin-top:6px;">이탈 곡선: 집계 전 (공개 7일 후·조회 일정 수 이상부터 자동 수집)</div>';
      }

      const recentRefHtml = (yo.ready && yo.recent)
        ? '<div style="font-size:11.5px;color:var(--text-muted);margin-top:6px;padding-top:6px;border-top:1px dashed rgba(148,163,184,0.2);"><b>' + esc(yo.recent.periodLabel) + ' 참고:</b> ' + esc(formatYoutubeCtrLine(yo.recent)) + ' · 조회 ' + esc(yo.recent.views != null ? fmt.format(yo.recent.views) + '회' : '집계 중') + ' · 평균 ' + esc(formatPlanDurKo(yo.recent.avgViewSec)) + (yo.recent.avgViewPct != null ? ' (' + esc(yo.recent.avgViewPct) + '%)' : '') + '</div>'
        : '';

      bodyHtml += '<div class="plan-drawer-sec">' +
        '<h4>📊 시청자 지표 · 어디까지 봤는지 · A/B ' +
          '<span class="plan-chip ' + planConfidenceChipClass(yo.confidence || '집계 전') + '" style="margin-left:6px">' + esc(yo.confidence || '집계 전') + '</span>' +
          '<span class="plan-chip ' + planPeriodChipClass(Boolean(d?.isSettled)) + '" style="margin-left:4px">' + esc(d?.periodLabel || '집계 전') + '</span>' +
        '</h4>' +
        '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:8px;font-size:12px;">' +
          '<div><div style="color:var(--text-muted);font-size:11px">클릭률 (클릭/노출)</div><b>' + esc(ctrCellText) + '</b></div>' +
          '<div><div style="color:var(--text-muted);font-size:11px">조회수</div><b>' + esc(d?.views != null ? fmt.format(d.views) + '회' : '집계 중') + '</b></div>' +
          '<div><div style="color:var(--text-muted);font-size:11px">평균 시청시간 (비율)</div><b>' + esc(avgDurText) + '</b></div>' +
          '<div><div style="color:var(--text-muted);font-size:11px">' + esc(box4Title) + '</div><b>' + esc(box4Val) + '</b></div>' +
          '<div><div style="color:var(--text-muted);font-size:11px">구독 변화</div><b>' + esc(subsVal) + '</b></div>' +
          '<div><div style="color:var(--text-muted);font-size:11px">' + esc(viewersTitle) + '</div><b>' + esc(viewersVal) + '</b></div>' +
        '</div>' +
        retBlockHtml +
        recentRefHtml +
        (verdictLabel ? '<div style="font-size:12px;margin-top:8px;margin-bottom:6px;"><b>판정:</b> <span class="plan-chip ' + verdictChipClass(verdictLabel) + '">' + esc(verdictLabel) + '</span></div>' : '') +
        (yo.bottleneck ? '<div style="font-size:12px;color:#fcd34d;margin-bottom:6px;"><b>4축 병목:</b> ' + esc(yo.bottleneck) + '</div>' : '') +
        (srcParts.length ? '<div style="font-size:12px;color:var(--text-normal);margin-bottom:6px;"><b>기획 근거:</b> ' + esc(srcParts.join(' · ')) + '</div>' : '') +
        (yo.abTest ? '<div style="font-size:12px;color:#67e8f9;"><b>3쌍 A/B:</b> ' + esc(yo.abTest.state === 'running' ? '진행 중' : '완료') + (yo.abTest.headline ? ' — ' + esc(yo.abTest.headline) : '') + '</div>' : '') +
        (!yo.ready && yo.settleDueDate ? '<div style="font-size:11px;color:var(--text-muted);margin-top:4px;">7일 정산 예정: ' + esc(yo.settleDueDate) + (yo.daysUntilSettle != null ? ' (' + (yo.daysUntilSettle <= 0 ? '정산 가능' : 'D-' + yo.daysUntilSettle) + ')' : '') + '</div>' : '') +
      '</div>';
    }

    const up = item.uploadPackage || null;
    const matchedEp = up?.dir ? findEpisodeByContentId(up.dir) : null;
    const descLines = up?.description ? String(up.description).split(/\\r?\\n/) : [];
    const descPreview = descLines.slice(0, 3).join('\\n') + (descLines.length > 3 ? '\\n…' : '');
    bodyHtml += '<div class="plan-drawer-sec">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:8px;">' +
        '<h4 style="margin:0;">📦 업로드 패키지' + (up?.dir ? ' (' + esc(up.dir) + ')' : '') + '</h4>' +
        (matchedEp ? '<button type="button" class="btn btn-sm btn-magenta btn-plan-open-inspector" data-pkg-dir="' + esc(up.dir) + '">📦 패키지 창 열기</button>' : '') +
      '</div>' +
      (up
        ? '<div style="display:flex;flex-direction:column;gap:8px;font-size:12px;">' +
            '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
              '<span class="plan-chip ' + (up.hasThumbnail ? 'ok' : 'danger') + '">' + (up.hasThumbnail ? '🖼️ 썸네일 있음' : '⚠️ 썸네일 없음') + '</span>' +
              '<span class="plan-chip info">상태: ' + esc(up.status || '미정') + '</span>' +
              (up.scheduledFor ? '<span class="plan-chip warn">📅 예약: ' + esc(formatPlanDateKst(up.scheduledFor)) + '</span>' : '') +
            '</div>' +
            '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">' +
              '<div style="min-width:0;flex:1;"><b style="color:var(--text-bright)">제목:</b> ' + (up.title ? esc(up.title) : '<span style="color:var(--text-muted)">없음</span>') + '</div>' +
              (up.title ? '<button type="button" class="btn btn-sm btn-copy-text" data-text="' + encodeURIComponent(up.title) + '">복사</button>' : '') +
            '</div>' +
            '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">' +
              '<div style="min-width:0;flex:1;"><b style="color:var(--text-bright)">태그:</b> ' + (up.tags ? esc(up.tags) : '<span style="color:var(--text-muted)">없음</span>') + '</div>' +
              (up.tags ? '<button type="button" class="btn btn-sm btn-copy-text" data-text="' + encodeURIComponent(up.tags) + '">복사</button>' : '') +
            '</div>' +
            '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">' +
              '<div style="min-width:0;flex:1;"><b style="color:var(--text-bright)">고정 댓글:</b> ' + (up.pinnedComment ? '<div style="white-space:pre-wrap;color:var(--text-normal);margin-top:2px;">' + esc(up.pinnedComment) + '</div>' : '<span style="color:var(--text-muted)">없음</span>') + '</div>' +
              (up.pinnedComment ? '<button type="button" class="btn btn-sm btn-copy-text" data-text="' + encodeURIComponent(up.pinnedComment) + '">복사</button>' : '') +
            '</div>' +
            '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;">' +
              '<div style="min-width:0;flex:1;"><b style="color:var(--text-bright)">설명 (앞 3줄):</b> ' + (up.description ? '<div style="white-space:pre-wrap;color:var(--text-muted);margin-top:2px;">' + esc(descPreview) + '</div>' : '<span style="color:var(--text-muted)">없음</span>') + '</div>' +
              (up.description ? '<button type="button" class="btn btn-sm btn-copy-text" data-text="' + encodeURIComponent(up.description) + '">전체 복사</button>' : '') +
            '</div>' +
          '</div>'
        : '<div style="font-size:12px;color:var(--text-muted);">업로드 패키지 폴더가 아직 없습니다.</div>') +
    '</div>';

    if (item.derivatives) {
      const dv = item.derivatives;
      bodyHtml += '<div class="plan-drawer-sec">' +
        '<h4>🔗 롱폼 원소스 파생 체인 (3종)</h4>' +
        '<div style="display:flex;flex-direction:column;gap:6px;font-size:12px;">' +
          '<div>📱 <b>짝 쇼츠:</b> <span class="plan-chip ' + planDerivChipClass(dv.shorts.status) + '">' + esc(dv.shorts.label) + '</span> ' + (dv.shorts.title ? esc(dv.shorts.title) : '') + '</div>' +
          '<div>📘 <b>영어 블로그:</b> <span class="plan-chip ' + planDerivChipClass(dv.englishBlog.status) + '">' + esc(dv.englishBlog.label) + '</span> ' + (dv.englishBlog.url ? '<a href="' + esc(dv.englishBlog.url) + '" target="_blank" rel="noopener" style="color:var(--accent-cyan)">글 열기 ↗</a>' : '') + (dv.englishBlog.indexState ? ' · 색인: ' + esc(dv.englishBlog.indexState) : '') + '</div>' +
          '<div>💬 <b>커뮤니티 퀴즈:</b> <span class="plan-chip ' + planDerivChipClass(dv.communityQuiz.status) + '">' + esc(dv.communityQuiz.label) + (dv.communityQuiz.count > 1 ? ' ' + dv.communityQuiz.count + '건' : '') + '</span></div>' +
        '</div></div>';
    }
  } else {
    const bs = item.blogSignals || {};
    bodyHtml += '<div class="plan-drawer-sec">' +
      '<h4>🎯 블로그 기획 근거 · 계절 상승 · 상위 글 빈틈</h4>' +
      '<div style="display:flex;flex-direction:column;gap:6px;font-size:12px;line-height:1.55;">' +
        (bs.cluster ? '<div><b style="color:var(--text-bright)">갈래:</b> ' + esc(bs.cluster) + '</div>' : '') +
        (bs.targetKeyword ? '<div><b style="color:var(--text-bright)">주 검색어:</b> ' + esc(bs.targetKeyword) + (bs.searchVolumeTotal != null ? ' (월 ' + fmt.format(bs.searchVolumeTotal) + '회)' : '') + '</div>' : '') +
        (bs.seasonalLift != null ? '<div style="color:#6ee7b7"><b>📈 계절 상승:</b> ' + esc((bs.upcomingMonth || '') + '월 ' + bs.seasonalLift + '배') + '</div>' : '') +
        (bs.gaps?.length ? '<div><b style="color:var(--text-bright)">상위 글 빈틈 (' + bs.gaps.length + '):</b><ul style="margin:4px 0 0;padding-left:18px;">' + bs.gaps.map(g => '<li>' + esc(g) + '</li>').join('') + '</ul></div>' : '') +
        (bs.sources?.length ? '<div><b style="color:var(--text-bright)">공식 출처 (' + bs.sources.length + '):</b> ' + esc(bs.sources.slice(0, 3).join(' · ')) + '</div>' : '') +
      '</div></div>';

    const cl = bs.clarity || null;
    const gscCtrStr = (typeof bs.impressions28d === 'number' && bs.impressions28d > 0 && bs.ctr28d != null)
      ? (bs.ctr28d + '% (' + fmt.format(bs.clicks28d || 0) + '/' + fmt.format(bs.impressions28d) + ')')
      : (bs.impressions28d === 0 ? '노출 0 · 클릭 0' : '집계 전');
    let clarityDetailHtml = '';
    if (cl && (cl.sessions || 0) > 0) {
      const timeStr = formatPlanDurKo(cl.activeTimeSec) + (cl.totalTimeSec != null ? ' / 전체 ' + formatPlanDurKo(cl.totalTimeSec) : '');
      const reachList = [
        cl.devices?.mobile?.reachText ? '<div>📱 ' + esc(cl.devices.mobile.reachText) + '</div>' : '',
        cl.devices?.pc?.reachText ? '<div>🖥️ ' + esc(cl.devices.pc.reachText) + '</div>' : '',
      ].filter(Boolean).join('');
      clarityDetailHtml = '<div style="margin-top:10px;padding:8px 10px;border-radius:8px;background:rgba(7,12,22,0.75);border:1px solid rgba(148,163,184,0.18);display:flex;flex-direction:column;gap:6px;">' +
        '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;font-size:12px;">' +
          '<div><div style="color:var(--text-muted);font-size:11px">방문 수</div><b>' + esc(fmt.format(cl.sessions)) + '회</b></div>' +
          '<div><div style="color:var(--text-muted);font-size:11px">머문 시간 (활성/전체)</div><b>' + esc(timeStr) + '</b></div>' +
          '<div><div style="color:var(--text-muted);font-size:11px">스크롤 깊이</div><b>' + esc(cl.scrollDepthPct != null ? cl.scrollDepthPct + '%' : '—') + '</b></div>' +
        '</div>' +
        (reachList ? '<div style="font-size:11.5px;color:#bae6fd;line-height:1.5;">' + reachList + '</div>' : '') +
        (cl.quickbackPct != null ? '<div style="font-size:11.5px;color:var(--text-normal);"><b>빠른 이탈:</b> ' + esc(cl.quickbackPct) + '%</div>' : '') +
        (cl.verdictState ? '<div style="font-size:11px;color:var(--text-muted);"><span class="plan-chip ' + (cl.verdictState === '보류' ? 'warn' : 'info') + '" style="font-size:10px;">' + esc(cl.verdictState) + '</span>' + (cl.verdictReasons?.[0] ? ' ' + esc(cl.verdictReasons[0]) : '') + '</div>' : '') +
      '</div>';
    } else {
      clarityDetailHtml = '<div style="font-size:11.5px;color:var(--text-muted);margin-top:8px;">클래리티 읽기 기록 없음 (방문 0회 또는 집계 전)</div>';
    }

    bodyHtml += '<div class="plan-drawer-sec">' +
      '<h4>🔎 구글 검색 (28일) & 클래리티 읽기 지표</h4>' +
      '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;font-size:12px;">' +
        '<span class="plan-chip ' + planIndexChipClass(bs.indexState) + '">색인: ' + esc(bs.indexState || '집계 전') + '</span>' +
        '<span>클릭률: <b>' + esc(gscCtrStr) + '</b></span>' +
        (bs.position28d != null ? '<span>평균 순위: <b>' + esc(bs.position28d) + '위</b></span>' : '') +
      '</div>' +
      clarityDetailHtml +
      (item.channel === 'blog_tech' && gPlanningBoard?.coupangLocalSummary
        ? '<div style="font-size:11px;color:var(--text-muted);margin-top:8px;">🔒 쿠팡 최근 28일(로컬 읽기 전용 · 저장소 미기록): 클릭 ' + esc(gPlanningBoard.coupangLocalSummary.clicks ?? '기록 없음') + ' · 주문 ' + esc(gPlanningBoard.coupangLocalSummary.orders ?? '기록 없음') + '</div>'
        : '') +
    '</div>';

    if (bs.hasDraft && bs.draftPreview) {
      bodyHtml += '<div class="plan-drawer-sec">' +
        '<h4>📄 본문 초안 미리보기</h4>' +
        '<div style="font-size:12px;color:var(--text-normal);line-height:1.6;white-space:pre-wrap;">' + esc(bs.draftPreview) + '</div>' +
      '</div>';
    }
  }

  // Layer 3 Action Links
  const actionLinks = [];
  if (item.links?.sheetUrl) actionLinks.push('<a class="btn btn-cyan btn-sm" href="' + esc(item.links.sheetUrl) + '" target="_blank" rel="noopener">📝 비교 시트 전체 열기 ↗</a>');
  if (item.links?.youtubeUrl) actionLinks.push('<a class="btn btn-sm" href="' + esc(item.links.youtubeUrl) + '" target="_blank" rel="noopener">▶️ 유튜브 영상 보기 ↗</a>');
  if (item.links?.blogUrl) actionLinks.push('<a class="btn btn-cyan btn-sm" href="' + esc(item.links.blogUrl) + '" target="_blank" rel="noopener">🌐 공개 글 열기 ↗</a>');

  return '<div class="plan-drawer-backdrop" id="plan-drawer-backdrop"></div>' +
    '<aside class="plan-drawer" role="dialog" aria-label="기획 상세">' +
      '<div class="plan-drawer-head">' +
        '<div style="min-width:0;">' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px;">' +
            '<span class="plan-chip info">' + esc(item.channelLabel) + '</span>' +
            '<span class="plan-chip ' + planStateChipClass(item.state) + '">' + esc(item.stateLabel) + ' · ' + esc(item.subStage) + '</span>' +
            (item.isLegacy ? '<span class="plan-chip muted">구 기획(참고)</span>' : '') +
          '</div>' +
          '<h3 style="margin:0;font-size:16px;color:var(--text-bright);line-height:1.4;">' + esc(item.title) + '</h3>' +
        '</div>' +
        '<button type="button" class="btn btn-sm" id="btn-plan-drawer-close" aria-label="닫기">✕</button>' +
      '</div>' +
      '<div class="plan-drawer-body">' +
        (actionLinks.length ? '<div style="display:flex;gap:8px;flex-wrap:wrap;">' + actionLinks.join('') + '</div>' : '') +
        bodyHtml +
      '</div>' +
    '</aside>';
}

function renderPlanningCalendarView(board) {
  const cal = board.calendar || { entries: [], rules: {}, missingSources: [] };
  const entries = Array.isArray(cal.entries) ? cal.entries : [];
  const itemKeys = new Set((board.items || []).map(it => it.key));
  const refMs = Date.parse(cal.generatedAt || board.generatedAt || '') || Date.now();
  const todayKst = new Date(refMs + 9 * 3600 * 1000).toISOString().slice(0, 10);

  const upcoming = [];
  const past = [];
  for (const e of entries) {
    if (!e || !e.dateKst) continue;
    if (e.dateKst >= todayKst) upcoming.push(e);
    else past.push(e);
  }

  const groupByDate = (list, desc) => {
    const map = new Map();
    for (const e of list) {
      if (!map.has(e.dateKst)) map.set(e.dateKst, []);
      map.get(e.dateKst).push(e);
    }
    const dates = [...map.keys()].sort((a, b) => (desc ? b.localeCompare(a) : a.localeCompare(b)));
    return dates.map(d => ({ dateKst: d, rows: map.get(d) }));
  };

  const renderEntryRow = (e) => {
    const canOpen = Boolean(e.planKey && itemKeys.has(e.planKey));
    const timePart = (e.at && e.at.length >= 16) ? e.at.slice(11, 16) : '';
    const statusBadge = e.status === 'scheduled'
      ? '<span class="plan-chip warn">예약</span>'
      : '<span class="plan-chip ok">공개</span>';
    return '<div class="plan-cal-row' + (canOpen ? ' clickable' : '') + '"' + (canOpen ? ' data-plan-open="' + esc(e.planKey) + '"' : '') + '>' +
      '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;flex:1;">' +
        (timePart ? '<span style="font-family:var(--font-mono);font-size:11.5px;color:var(--text-muted);min-width:40px;">' + esc(timePart) + '</span>' : '') +
        '<span class="plan-chip info">' + esc(e.channelLabel || e.channel) + '</span>' +
        statusBadge +
        '<span style="font-size:13px;font-weight:700;color:var(--text-bright);overflow-wrap:anywhere;">' + esc(e.title) + '</span>' +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:6px;flex-shrink:0;">' +
        (e.url ? '<a class="btn btn-sm" href="' + esc(e.url) + '" target="_blank" rel="noopener" style="font-size:11px;padding:3px 8px;text-decoration:none;">열기 ↗</a>' : '') +
        (canOpen ? '<span style="font-size:11px;color:var(--accent-cyan);">상세 →</span>' : '') +
      '</div>' +
    '</div>';
  };

  const renderDayCards = (groups) => groups.map(g =>
    '<div class="plan-cal-day' + (g.dateKst === todayKst ? ' today' : '') + '">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<span style="font-size:13px;font-weight:800;color:var(--text-bright);">📅 ' + esc(formatCalendarDateHeading(g.dateKst, todayKst)) + '</span>' +
        '<span style="font-size:11px;color:var(--text-muted);">' + g.rows.length + '건</span>' +
      '</div>' +
      '<div style="display:flex;flex-direction:column;gap:6px;">' + g.rows.map(renderEntryRow).join('') + '</div>' +
    '</div>'
  ).join('');

  const wdNames = ['일', '월', '화', '수', '목', '금', '토'];
  const techR = cal.rules?.tech || null;
  const ytR = cal.rules?.youtube || null;
  const missing = Array.isArray(cal.missingSources) ? cal.missingSources : [];

  const ruleChips = [];
  if (techR) {
    const daysText = Array.isArray(techR.writingWeekdays) ? techR.writingWeekdays.map(d => wdNames[d] || d).join('·') : '';
    const slotText = techR.nextPublishSlot?.date ? (' · 다음 빈 예약 자리: ' + techR.nextPublishSlot.date + ' ' + (techR.publishHourKst ?? '') + ':00') : '';
    ruleChips.push('<span class="plan-chip info">🔌 가전: ' + esc((daysText ? '매주 ' + daysText + ' ' : '') + (techR.publishHourKst != null ? techR.publishHourKst + ':00' : '') + slotText) + '</span>');
  }
  if (ytR) {
    const ytDays = Array.isArray(ytR.allowedDaysOfWeek) ? ytR.allowedDaysOfWeek.map(d => wdNames[d] || d).join('·') : '';
    ruleChips.push('<span class="plan-chip ' + (ytR.autoUploadEnabled ? 'ok' : 'muted') + '">🎬 유튜브 자동 업로드: ' + (ytR.autoUploadEnabled ? '켜짐' : '꺼짐') + (ytDays ? ' (' + esc(ytDays) + ' ' + esc(ytR.publishTimeKst || '') + ')' : '') + '</span>');
  }

  const upcomingGroups = groupByDate(upcoming, false);
  const pastGroups = groupByDate(past, true);

  return '<div class="bento-card col-12" style="display:flex;flex-direction:column;gap:12px;padding:16px;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">' +
        (ruleChips.length ? ruleChips.join('') : '<span class="card-subtext">발행 규칙 정보를 불러오는 중입니다.</span>') +
      '</div>' +
      '<button type="button" class="btn btn-cyan btn-sm" id="btn-open-faceless-guide">💡 Faceless 비디오 제작 가이드</button>' +
    '</div>' +
    (missing.length
      ? '<div style="padding:8px 12px;border-radius:8px;border:1px solid rgba(245,158,11,0.5);background:rgba(245,158,11,0.12);font-size:12px;color:#fcd34d;">⚠️ 읽지 못한 일정 파일: ' + esc(missing.join(', ')) + '</div>'
      : '') +
    '<div>' +
      '<div style="font-size:13px;font-weight:800;color:var(--accent-cyan);margin-bottom:8px;">🗓️ 오늘 이후 예정 · 공개 (' + upcoming.length + '건)</div>' +
      (upcomingGroups.length
        ? '<div style="display:flex;flex-direction:column;gap:10px;">' + renderDayCards(upcomingGroups) + '</div>'
        : '<div style="padding:20px;text-align:center;color:var(--text-muted);border:1px dashed var(--border-subtle);border-radius:10px;">오늘 이후 예정된 발행이 없습니다.</div>') +
    '</div>' +
    '<details style="background:rgba(15,23,42,0.55);border:1px solid var(--border-subtle);border-radius:10px;padding:10px 14px;">' +
      '<summary style="cursor:pointer;font-size:13px;font-weight:700;color:var(--text-normal);">🕘 지난 14일 기록 (' + past.length + '건)</summary>' +
      '<div style="margin-top:10px;display:flex;flex-direction:column;gap:10px;">' +
        (pastGroups.length ? renderDayCards(pastGroups) : '<div style="color:var(--text-muted);font-size:12px;">지난 14일 발행 기록이 없습니다.</div>') +
      '</div>' +
    '</details>' +
    '<details id="plan-schedule-details"' + (gPlanScheduleOpen ? ' open' : '') + ' style="background:linear-gradient(180deg, rgba(16,22,34,0.95) 0%, rgba(10,14,24,0.95) 100%);border:1px solid rgba(0,229,255,0.25);border-radius:12px;padding:12px 16px;">' +
      '<summary style="cursor:pointer;font-size:14px;font-weight:800;color:var(--accent-cyan);">⚙️ 유튜브 자동 예약 설정 · 업로드 대기</summary>' +
      '<div id="schedule-panel-container" style="margin-top:14px;">' +
        '<div style="display:flex;align-items:center;gap:10px;color:var(--text-muted);font-size:13px">' +
          '<div class="loading-spinner" style="width:16px;height:16px;border:2px solid var(--accent-cyan);border-top-color:transparent;border-radius:50%;animation:spin 1s linear infinite"></div>' +
          '<span>발행 스케줄 및 업로드 대기 큐 로딩 중...</span>' +
        '</div>' +
      '</div>' +
    '</details>' +
  '</div>';
}

function renderPlanningScorecardView(board) {
  const rows = (board.items || [])
    .filter(it => (it.channel === 'youtube_longform' || it.channel === 'youtube_shorts') && it.youtubeOutcome?.ready === true)
    .slice()
    .sort((a, b) => String(b.publishedAt || '').localeCompare(String(a.publishedAt || '')));

  const numCell = (v, suffix) => (typeof v === 'number' ? fmt.format(v) + (suffix || '') : '—');
  const pctCell = (v) => (typeof v === 'number' ? v + '%' : '—');

  return '<div class="bento-card col-12" style="padding:16px;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:12px;">' +
      '<div>' +
        '<div style="font-size:15px;font-weight:800;color:var(--text-bright);">💡 유튜브 7일 성적표 (' + rows.length + '편)</div>' +
        '<div class="card-subtext">성적 장부의 공개 7일 실측·4축 판정·기획 근거를 공개일 최신순으로 보여 줍니다. 줄을 누르면 상세 서랍이 열립니다.</div>' +
      '</div>' +
    '</div>' +
    (!rows.length
      ? '<div style="padding:36px;text-align:center;color:var(--text-muted);">7일 성적이 집계된 유튜브 영상이 아직 없습니다.</div>'
      : '<div style="overflow-x:auto;"><table style="width:100%;min-width:980px;border-collapse:collapse;font-size:12px;text-align:left;">' +
          '<thead><tr style="border-bottom:1px solid var(--border-subtle);color:var(--text-muted);">' +
            '<th style="padding:8px 10px;">편</th>' +
            '<th style="padding:8px 10px;white-space:nowrap;">공개일</th>' +
            '<th style="padding:8px 10px;text-align:right;white-space:nowrap;">7일 조회</th>' +
            '<th style="padding:8px 10px;text-align:right;white-space:nowrap;">노출</th>' +
            '<th style="padding:8px 10px;text-align:right;white-space:nowrap;">클릭률</th>' +
            '<th style="padding:8px 10px;text-align:right;white-space:nowrap;">평균 시청 비율</th>' +
            '<th style="padding:8px 10px;text-align:right;white-space:nowrap;">구독</th>' +
            '<th style="padding:8px 10px;text-align:center;white-space:nowrap;">판정</th>' +
            '<th style="padding:8px 10px;">병목</th>' +
            '<th style="padding:8px 10px;">기획 근거</th>' +
          '</tr></thead><tbody>' +
          rows.map(it => {
            const yo = it.youtubeOutcome || {};
            const verdictLabel = formatVerdictLabel(yo.verdicts?.unified || yo.unifiedVerdict);
            const comps = Array.isArray(yo.sources?.competitors) ? yo.sources.competitors : [];
            const srcHtml = (comps.length || yo.sources?.audience)
              ? (comps.length ? comps.slice(0, 2).map(c => esc(c.channelTitle) + (c.sourceRatio != null ? ' <span style="color:var(--text-muted)">(' + esc(c.sourceRatio) + '배)</span>' : '')).join('<br>') + (comps.length > 2 ? '<div style="color:var(--text-muted)">외 ' + (comps.length - 2) + '곳(서랍에서 전체)</div>' : '') : '') + // 줄이 길어 휴대폰에서 빈칸이 커지지 않게 2곳만(12/14 화면 확인)
                (yo.sources?.audience ? '<div style="color:var(--text-muted);margin-top:2px;">고민: ' + esc(yo.sources.audience) + '</div>' : '')
              : '<span style="color:var(--text-muted)">—</span>';
            const subsText = typeof yo.subs7d === 'number' ? ((yo.subs7d > 0 ? '+' : '') + yo.subs7d + '명') : '—';
            return '<tr class="plan-score-row" data-plan-open="' + esc(it.key) + '" style="border-bottom:1px solid rgba(255,255,255,0.05);">' +
              '<td style="padding:8px 10px;">' +
                '<div style="display:flex;gap:4px;align-items:center;flex-wrap:wrap;">' +
                  '<span class="plan-chip info" style="font-size:10px;">' + esc(it.channelLabel) + '</span>' +
                  '<b style="color:var(--accent-cyan);">' + esc(it.code) + '</b>' +
                  (it.isLegacy ? '<span class="plan-chip muted" style="font-size:10px;">구 기획</span>' : '') +
                '</div>' +
                '<div style="font-size:11.5px;color:var(--text-bright);margin-top:2px;max-width:260px;">' + esc(it.title) + '</div>' +
              '</td>' +
              '<td style="padding:8px 10px;white-space:nowrap;color:var(--text-muted);">' + esc(it.publishedAt || '—') + '</td>' +
              '<td style="padding:8px 10px;text-align:right;white-space:nowrap;"><b>' + esc(numCell(yo.views7d, '회')) + '</b></td>' +
              '<td style="padding:8px 10px;text-align:right;white-space:nowrap;">' + esc(numCell(yo.impressions7d, '회')) + '</td>' +
              '<td style="padding:8px 10px;text-align:right;white-space:nowrap;">' + esc(pctCell(yo.ctr7d)) + '</td>' +
              '<td style="padding:8px 10px;text-align:right;white-space:nowrap;">' + esc(pctCell(yo.avgViewPct)) + '</td>' +
              '<td style="padding:8px 10px;text-align:right;white-space:nowrap;">' + esc(subsText) + '</td>' +
              '<td style="padding:8px 10px;text-align:center;white-space:nowrap;">' +
                (verdictLabel ? '<span class="plan-chip ' + verdictChipClass(verdictLabel) + '">' + esc(verdictLabel) + '</span>' : '<span style="color:var(--text-muted)">—</span>') +
              '</td>' +
              '<td style="padding:8px 10px;font-size:11.5px;color:var(--text-muted);max-width:210px;">' + esc(yo.bottleneck || '—') + '</td>' +
              '<td style="padding:8px 10px;font-size:11.5px;max-width:220px;">' + srcHtml + '</td>' +
            '</tr>';
          }).join('') +
        '</tbody></table></div>') +
  '</div>';
}

function renderPlanningAutoPicksHtml(board) {
  const ap = board?.autoPicks || null;
  const picks = Array.isArray(ap?.picks) ? ap.picks : [];
  const dateTag = ap?.dateKst ? '<span class="plan-chip info">' + esc(ap.dateKst) + '</span>' : '';
  const bodyHtml = !picks.length
    ? '<div style="margin-top:10px;padding:14px;border:1px dashed var(--border-subtle);border-radius:8px;font-size:12px;color:var(--text-muted);text-align:center;">아직 생성된 추천 후보가 없습니다. 매일 새벽 1시 루프가 자동으로 채웁니다.</div>'
    : '<div class="plan-autopicks-grid">' +
        picks.map(p => {
          const note = p.ownerNote || { priority: '', memo: '' };
          const prio = note.priority || '';
          const prioBtn = (val, label) =>
            '<button type="button" class="btn btn-sm ' + (prio === val && val !== '' ? 'btn-cyan ' : '') + 'btn-pick-prio" data-key="' + esc(p.key) + '" data-prio="' + esc(val) + '" style="padding:3px 8px;font-size:11px;">' + esc(label) + '</button>';
          return '<div class="plan-autopick-card">' +
            '<div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;">' +
              '<span class="plan-chip info">' + esc(p.channelLabel || '추천') + '</span>' +
              (p.sampleStatus === '보류' ? '<span class="plan-chip warn">⚠️ 표본 보류</span>' : '') +
              planPriorityBadgeHtml(note) +
            '</div>' +
            '<div class="plan-autopick-title">' + esc(p.title || p.topic || '') + '</div>' +
            '<div class="plan-autopick-meta" style="color:#67e8f9;"><b>🗓️ 권장 시기:</b> ' + esc(p.recommendedTiming || '확인 중') + '</div>' +
            '<div class="plan-autopick-meta"><b>📌 근거:</b> ' + esc(p.reason || '') + '</div>' +
            '<div class="plan-autopick-meta" style="color:var(--text-muted);font-size:11px;"><b>🔎 출처:</b> ' + esc(p.source || '') + (p.actionNote ? ' · ' + esc(p.actionNote) : '') + '</div>' +
            '<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:auto;padding-top:4px;border-top:1px solid rgba(148,163,184,0.14);">' +
              prioBtn('focus', '⭐ 관심') +
              prioBtn('hold', '⏸️ 보류') +
              prioBtn('', '✕ 해제') +
            '</div>' +
            '<div style="display:flex;gap:6px;align-items:center;min-width:0;">' +
              '<input type="text" class="pick-memo-input" data-key="' + esc(p.key) + '" maxlength="300" value="' + esc(note.memo || '') + '" placeholder="한 줄 메모..." style="flex:1;min-width:0;padding:5px 8px;font-size:11.5px;background:#070c16;border:1px solid var(--border-subtle);border-radius:6px;color:var(--text-bright);">' +
              '<button type="button" class="btn btn-sm btn-cyan btn-pick-save-note" data-key="' + esc(p.key) + '" data-prio="' + esc(prio) + '" style="padding:4px 9px;font-size:11px;white-space:nowrap;">💾 저장</button>' +
            '</div>' +
            '<div class="pick-save-status" style="font-size:10.5px;color:#fda4af;display:none;"></div>' +
          '</div>';
        }).join('') +
      '</div>';

  return '<details id="plan-autopicks-details" class="plan-autopicks-box"' + (gPlanAutoPicksOpen ? ' open' : '') + '>' +
    '<summary style="cursor:pointer;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;list-style:none;">' +
      '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">' +
        '<span style="font-size:13px;font-weight:800;color:var(--text-bright);">✨ 오늘의 AI 추천 후보 (' + picks.length + '건)</span>' +
        dateTag +
      '</div>' +
      '<span style="font-size:11px;color:var(--text-muted);">제안 전용 · 승인·제작·업로드는 기존 3대 안전선 그대로</span>' +
    '</summary>' +
    bodyHtml +
  '</details>';
}

function renderPlanningTab() {
  const board = gPlanningBoard;
  if (!board) {
    return '<div class="bento-grid"><div class="bento-card col-12" style="padding:40px;text-align:center;">' +
      '<div class="card-title">📋 기획 리스트</div>' +
      '<p style="color:var(--text-muted);margin-top:8px;">유튜브·블로그 통합 기획 데이터를 불러오는 중입니다...</p>' +
    '</div></div>';
  }

  const sig = board.loopSignals || {};
  const dec = sig.decisions || {};
  const out = sig.outcomesDue || {};
  const gap = sig.gapsAndIndex || {};
  const rdy = sig.readiness || {};
  const cs = board.countsByState || {};
  const cc = board.countsByChannel || {};
  const filtered = getFilteredPlanningItems(board);
  const selectedItem = gPlanSelectedKey ? (board.items || []).find(it => it.key === gPlanSelectedKey) || null : null;

  const viewBtn = (val, label) =>
    '<button type="button" class="btn btn-sm ' + (gPlanView === val ? 'btn-cyan' : '') + ' btn-plan-view" data-plan-view="' + val + '">' + esc(label) + '</button>';

  const sigCard = (key, icon, title, num, sub, accent) =>
    '<button type="button" class="plan-signal-card ' + (gPlanSignalFilter === key ? 'active' : '') + '" data-plan-signal="' + esc(key) + '">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
        '<span style="font-size:12px;font-weight:800;color:' + accent + ';">' + icon + ' ' + esc(title) + '</span>' +
        '<span style="font-size:20px;font-weight:900;color:var(--text-bright);">' + fmt.format(num || 0) + '</span>' +
      '</div>' +
      '<div style="font-size:11px;color:var(--text-muted);line-height:1.45;">' + esc(sub) + '</div>' +
    '</button>';

  let html = '<div class="bento-grid">' +
    '<div class="bento-card col-12" style="display:flex;flex-direction:column;gap:14px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">' +
        '<div>' +
          '<div class="card-title" style="color:var(--accent-cyan);margin-bottom:2px;">UNIFIED PLANNING LOOP</div>' +
          '<h2 style="font-family:var(--font-display);font-size:21px;color:var(--text-bright);margin:0;">📋 통합 기획 리스트 (유튜브 · 가전/영어 블로그 · 파생 루프)</h2>' +
          '<div class="card-subtext">실제 진행 증거 역순 자동 판정 · 줄 클릭 시 오른쪽 상세 창 열기 · 대표님 우선순위/메모 두 PC 자동 동기화</div>' +
        '</div>' +
        '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">' +
          (board.blogPaused ? '<span class="plan-chip danger">⚠️ 가전 블로그 발행 멈춤</span>' : '') +
          '<a class="btn btn-sm btn-cyan" href="/transform-sheets" target="_blank" rel="noopener">📝 비교 시트 전체 목록 ↗</a>' +
          '<button type="button" class="btn btn-sm" id="btn-plan-refresh">↻ 새로고침</button>' +
        '</div>' +
      '</div>' +
      '<div class="plan-view-tabs">' +
        viewBtn('list', '📋 목록') +
        viewBtn('calendar', '📅 통합 발행 달력') +
        viewBtn('scorecard', '💡 성적표') +
      '</div>';

  if (gPlanView === 'calendar') {
    html += '</div>' +
      renderPlanningCalendarView(board) +
    '</div>' +
    '<div id="plan-drawer-host">' + (selectedItem ? renderPlanningDetailDrawer(selectedItem) : '') + '</div>';
    return html;
  }

  if (gPlanView === 'scorecard') {
    html += '</div>' +
      renderPlanningScorecardView(board) +
    '</div>' +
    '<div id="plan-drawer-host">' + (selectedItem ? renderPlanningDetailDrawer(selectedItem) : '') + '</div>';
    return html;
  }

  html += renderPlanningAutoPicksHtml(board);

  html += '<div>' +
        '<div style="font-size:11px;font-weight:800;color:var(--text-muted);margin-bottom:8px;">⚡ 지금 루프 신호 (카드를 누르면 해당 항목만 바로 걸러 봅니다)</div>' +
        '<div class="plan-signal-grid">' +
          sigCard('decisions', '🚦', '대표님 결정 · 막힘', dec.count, '승인 대기 ' + (dec.approvalCount || 0) + ' · 차단 사유 ' + (dec.blockedCount || 0) + (dec.blogPaused ? ' · 블로그 멈춤' : ''), '#fda4af') +
          sigCard('outcomesDue', '📊', '결과 임박 · A/B 실험', out.count, '7일 정산 임박 ' + (out.settlingSoonCount || 0) + ' · 3쌍 A/B 진행 중 ' + (out.abRunningCount || 0), '#67e8f9') +
          sigCard('gapsAndIndex', '🔗', '파생 누락 · 색인 경고', gap.count, '영어 블로그 후보 ' + (gap.englishCandidatesCount || 0) + ' · 구글 색인 경고 ' + (gap.blogIndexIssueCount || 0), '#fcd34d') +
          sigCard('readiness', '🧰', '다음 기획 재료 상태', rdy.count, '지식서랍 미사용 ' + (rdy.unusedDrawerCards || 0) + '/' + (rdy.readyDrawerCards || 0) + '장 · 가전 대기열 ' + (rdy.techQueueCount || 0) + ' · 다음 롱폼 목표 ' + (rdy.nextLongformTarget || ''), '#6ee7b7') +
        '</div>' +
      '</div>' +
    '</div>';

  // 필터 바
  const stPill = (val, label, cnt) =>
    '<button type="button" class="btn btn-sm ' + (gPlanStateFilter === val ? 'btn-cyan' : '') + ' btn-plan-state" data-state="' + val + '">' + esc(label) + ' (' + (cnt || 0) + ')</button>';
  const chPill = (val, label, cnt) =>
    '<button type="button" class="btn btn-sm ' + (gPlanChannelFilter === val ? 'btn-magenta' : '') + ' btn-plan-channel" data-channel="' + val + '">' + esc(label) + (cnt != null ? ' (' + cnt + ')' : '') + '</button>';

  html += '<div class="bento-card col-12" style="display:flex;flex-direction:column;gap:10px;padding:14px 16px;">' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">' +
      stPill('ALL', '전체 상태', board.totalActive) +
      stPill('approval', '승인 대기', cs.approval) +
      stPill('in_progress', '기획·제작 중', cs.in_progress) +
      stPill('scheduled', '예약됨', cs.scheduled) +
      stPill('published', '공개 완료', cs.published) +
      stPill('dropped', '보류·폐기', cs.dropped) +
      (gPlanSignalFilter ? '<button type="button" class="btn btn-sm" id="btn-plan-clear-signal" style="border-color:var(--accent-amber);color:var(--accent-amber);">✕ 신호 필터 해제</button>' : '') +
    '</div>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;justify-content:space-between;">' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;">' +
        chPill('ALL', '전체 채널', null) +
        chPill('youtube_longform', '🎬 롱폼', cc.youtube_longform) +
        chPill('youtube_shorts', '📱 쇼츠', cc.youtube_shorts) +
        chPill('blog_tech', '🔌 가전 블로그', cc.blog_tech) +
        chPill('blog_english', '📘 영어 블로그', cc.blog_english) +
      '</div>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">' +
        '<select id="plan-owner-filter" style="background:#070c16;color:var(--text-normal);border:1px solid var(--border-subtle);border-radius:7px;padding:5px 8px;font-size:12px;">' +
          '<option value="ALL"' + (gPlanOwnerFilter === 'ALL' ? ' selected' : '') + '>대표님 표시: 전체</option>' +
          '<option value="PRIORITY"' + (gPlanOwnerFilter === 'PRIORITY' ? ' selected' : '') + '>🔥 우선 표시만</option>' +
          '<option value="MEMO"' + (gPlanOwnerFilter === 'MEMO' ? ' selected' : '') + '>📝 메모 있음</option>' +
        '</select>' +
        '<select id="plan-sort-select" style="background:#070c16;color:var(--text-normal);border:1px solid var(--border-subtle);border-radius:7px;padding:5px 8px;font-size:12px;">' +
          '<option value="stage"' + (gPlanSort === 'stage' ? ' selected' : '') + '>정렬: 진행 우선</option>' +
          '<option value="priority"' + (gPlanSort === 'priority' ? ' selected' : '') + '>정렬: 우선순위순</option>' +
          '<option value="latest"' + (gPlanSort === 'latest' ? ' selected' : '') + '>정렬: 최신순</option>' +
          '<option value="ctr"' + (gPlanSort === 'ctr' ? ' selected' : '') + '>정렬: 클릭률 높은 순</option>' +
          '<option value="retention"' + (gPlanSort === 'retention' ? ' selected' : '') + '>정렬: 시청 지속률·스크롤순</option>' +
          '<option value="stayed"' + (gPlanSort === 'stayed' ? ' selected' : '') + '>정렬: 쇼츠 안 넘김순</option>' +
          '<option value="views"' + (gPlanSort === 'views' ? ' selected' : '') + '>정렬: 조회수순</option>' +
        '</select>' +
        '<input id="plan-search-input" type="search" value="' + esc(gPlanQuery) + '" placeholder="제목·키워드·메모 검색..." style="background:#070c16;color:var(--text-bright);border:1px solid var(--border-subtle);border-radius:7px;padding:5px 10px;font-size:12px;width:190px;">' +
        '<label style="display:inline-flex;align-items:center;gap:5px;font-size:12px;color:var(--text-muted);cursor:pointer;">' +
          '<input type="checkbox" id="plan-legacy-toggle"' + (gPlanShowLegacy ? ' checked' : '') + '> 구 기획·예전 편 보기 (' + (board.legacyCount || 0) + '편)' +
        '</label>' +
      '</div>' +
    '</div>' +
  '</div>';

  // 리스트 본체 (1층 5덩어리)
  html += '<div class="bento-card col-12" style="padding:14px 16px;">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;font-size:12px;color:var(--text-muted);">' +
      '<span>표시 중 <b style="color:var(--text-bright)">' + filtered.length + '건</b> (신 워크플로우 7일 정산 완료 ' + (board.newWorkflowReadyCount || 0) + '편 · 표본 부족 편은 가설로 표기)</span>' +
      '<span>줄을 누르면 오른쪽 상세 창이 열립니다</span>' +
    '</div>';

  if (!filtered.length) {
    html += '<div style="padding:36px;text-align:center;color:var(--text-muted);">조건에 맞는 기획 항목이 없습니다.</div>';
  } else {
    html += '<div class="plan-list-wrap">';
    for (const it of filtered) {
      const isSel = gPlanSelectedKey === it.key;
      // 3열: 루프 연결 칩
      let loopColHtml = '';
      if (it.derivatives) {
        const dv = it.derivatives;
        loopColHtml = '<div style="display:flex;gap:4px;flex-wrap:wrap;">' +
          '<span class="plan-chip ' + planDerivChipClass(dv.shorts.status) + '">📱' + esc(dv.shorts.label) + '</span>' +
          '<span class="plan-chip ' + planDerivChipClass(dv.englishBlog.status) + '">📘' + esc(dv.englishBlog.label) + '</span>' +
          '<span class="plan-chip ' + planDerivChipClass(dv.communityQuiz.status) + '">💬' + esc(dv.communityQuiz.label) + '</span>' +
        '</div>';
      } else if (it.channel === 'blog_tech') {
        const bs = it.blogSignals || {};
        loopColHtml = '<div style="display:flex;gap:4px;flex-wrap:wrap;">' +
          (bs.seasonalLift != null ? '<span class="plan-chip ok">📈 ' + esc((bs.upcomingMonth || '') + '월 ' + bs.seasonalLift + '배') + '</span>' : '') +
          (bs.gapsCount > 0 ? '<span class="plan-chip info">🎯 빈틈 ' + bs.gapsCount + '</span>' : '') +
          (bs.sourcesCount > 0 ? '<span class="plan-chip muted">🔗 출처 ' + bs.sourcesCount + '</span>' : '') +
        '</div>';
      } else if (it.channel === 'blog_english') {
        loopColHtml = '<div style="display:flex;gap:4px;flex-wrap:wrap;">' +
          (it.links?.youtubeUrl ? '<span class="plan-chip info">🎬 유튜브 연계</span>' : '<span class="plan-chip muted">단독</span>') +
          (it.blogSignals?.hasDraft && it.state !== 'published' && it.state !== 'scheduled' ? '<span class="plan-chip ok">📄 초안</span>' : '') +
        '</div>';
      } else {
        loopColHtml = '<div style="display:flex;gap:4px;flex-wrap:wrap;">' +
          (it.links?.sheetUrl ? '<span class="plan-chip info">📝 시트</span>' : '<span class="plan-chip muted">' + esc(it.code) + '</span>') +
          (it.ingredients?.drawerRefs?.length ? '<span class="plan-chip ok">📚 서랍 ' + it.ingredients.drawerRefs.length + '</span>' : '') +
        '</div>';
      }

      // 4열: 결과·지표 (유튜브 3줄 / 블로그 3줄)
      let resultColHtml = '';
      if (it.state === 'dropped') {
        const isArchivedSheet = it.subStage === '시트 보관(비교 자료)';
        const holdTagLabel = isArchivedSheet ? '📦 시트 보관' : '⏸️ 피치 보류';
        const holdReason = isArchivedSheet ? (it.ingredients?.archiveReason || '') : (it.ingredients?.pitchReason || it.coreLine || '');
        resultColHtml = '<div class="plan-metrics-stack">' +
          '<div class="plan-metrics-line"><span class="plan-chip hold" style="font-size:10px;padding:1px 6px;">' + esc(holdTagLabel) + '</span><span class="plan-chip muted" style="font-size:10px;padding:1px 6px;">미공개</span></div>' +
          (holdReason
            ? '<div style="font-size:11px;color:var(--text-normal);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;line-height:1.45;" title="' + esc(holdReason) + '">' + esc(holdReason) + '</div>'
            : '<div style="font-size:11px;color:var(--text-muted);">' + esc(it.subStage || '보류·폐기') + '</div>') +
        '</div>';
      } else if (it.youtubeOutcome) {
        const yo = it.youtubeOutcome;
        if (it.state === 'published') {
          const d = yo.display || null;
          const ret = yo.retention || null;
          const isShorts = it.channel === 'youtube_shorts';
          const hasAnyNum = Boolean(d && (d.views != null || d.impressions != null || d.avgViewPct != null || d.stayedPct != null));
          const confLabel = yo.confidence || '집계 전';
          const confBadge = '<span class="plan-chip ' + planConfidenceChipClass(confLabel) + '" style="font-size:10px;padding:1px 6px;">' + esc(confLabel) + '</span>';
          if (hasAnyNum) {
            const periodBadge = '<span class="plan-chip ' + planPeriodChipClass(d.isSettled) + '" style="font-size:10px;padding:1px 6px;">' + esc(d.isSettled ? '7일' : ('⏳ ' + (d.periodLabel || '집계 중'))) + '</span>';
            const abBadge = yo.abTest?.state === 'running' ? '<span class="plan-chip info" style="font-size:10px;padding:1px 6px;">🧪 A/B</span>' : '';
            const line1 = isShorts
              ? '<div class="plan-metrics-line"><b>안 넘김 ' + esc(d.stayedPct != null ? d.stayedPct + '%' : '집계 중') + '</b><span style="color:var(--text-muted)">· 조회 ' + esc(d.views != null ? fmt.format(d.views) + '회' : '집계 중') + '</span>' + confBadge + periodBadge + abBadge + '</div>'
              : '<div class="plan-metrics-line"><b>' + esc(formatYoutubeCtrLine(d)) + '</b><span style="color:var(--text-muted)">· 조회 ' + esc(d.views != null ? fmt.format(d.views) + '회' : '집계 중') + '</span>' + confBadge + periodBadge + abBadge + '</div>';

            const line2Parts = ['평균 ' + formatPlanDurKo(d.avgViewSec) + (d.avgViewPct != null ? ' (' + d.avgViewPct + '%)' : '')];
            if (isShorts && typeof d.impressions === 'number' && d.impressions > 0 && typeof d.ctr === 'number') {
              line2Parts.push(formatYoutubeCtrLine(d));
            }
            if (d.subs != null && d.subs !== 0) {
              line2Parts.push('구독 ' + (d.subs > 0 ? '+' : '') + d.subs);
            }
            const verdictSpan = (d.isSettled && yo.unifiedVerdict)
              ? ' <span style="color:#6ee7b7;font-weight:700;">· ' + esc(yo.unifiedVerdict) + '</span>'
              : '';
            const line2 = '<div class="plan-metrics-line" style="color:var(--text-normal);"><span>' + esc(line2Parts.join(' · ')) + '</span>' + verdictSpan + '</div>';

            let line3 = '';
            if (ret) {
              const pt1 = isShorts ? formatRetPointLabel(ret.at10s, '10초') : formatRetPointLabel(ret.at30s, '30초');
              const ptHalf = ret.atHalf?.watchPct != null ? ('절반 ' + ret.atHalf.watchPct + '%') : '';
              const retText = [pt1, ptHalf].filter(Boolean).join(' · ');
              const retFullRange = (ret.startDate && ret.endDate) ? (ret.startDate + ' ~ ' + ret.endDate) : '';
              const retShortRange = (ret.startDate && ret.endDate)
                ? (String(ret.startDate).slice(5, 10).replace('-', '/') + '~' + String(ret.endDate).slice(5, 10).replace('-', '/'))
                : '';
              const relChip = ret.relativeAvgScore != null
                ? '<span class="plan-chip ' + planRelChipClass(ret.relativeAvgScore) + '" style="font-size:10px;padding:1px 6px;" title="' + esc((retFullRange ? '이탈 곡선 기간: ' + retFullRange + ' · ' : '') + '유튜브 같은 길이 평균 50점') + '">상대 ' + ret.relativeAvgScore + '점</span>'
                : '';
              const retPeriodSpan = retShortRange
                ? '<span style="color:var(--text-muted);font-size:10.5px;" title="' + esc('이탈 곡선 집계 기간: ' + retFullRange) + '">· 곡선 ' + esc(retShortRange) + '</span>'
                : '';
              const settleDueSpan = !yo.ready && yo.daysUntilSettle != null
                ? '<span style="color:var(--text-muted);font-size:10.5px;">· 정산 ' + esc(yo.daysUntilSettle <= 0 ? '가능' : 'D-' + yo.daysUntilSettle) + '</span>'
                : '';
              line3 = '<div class="plan-metrics-line" style="color:var(--text-muted);font-size:11px;">' +
                (retText ? '<span>' + esc(retText) + '</span>' : '') +
                relChip +
                retPeriodSpan +
                settleDueSpan +
              '</div>';
            } else {
              const settleDueSpan = !yo.ready && yo.daysUntilSettle != null
                ? ' · 정산 예정 ' + (yo.daysUntilSettle <= 0 ? '정산 가능' : 'D-' + yo.daysUntilSettle)
                : '';
              line3 = '<div class="plan-metrics-line"><span style="color:var(--text-muted);font-size:10.5px;">이탈 곡선 집계 전' + esc(settleDueSpan) + '</span></div>';
            }
            resultColHtml = '<div class="plan-metrics-stack">' + line1 + line2 + line3 + '</div>';
          } else {
            resultColHtml = '<div class="plan-metrics-stack">' +
              '<div class="plan-metrics-line">' +
                confBadge +
                '<span class="plan-chip info" style="font-size:10px;padding:1px 6px;">⏳ 집계 ' + esc(yo.daysUntilSettle != null ? (yo.daysUntilSettle <= 0 ? '정산 가능' : 'D-' + yo.daysUntilSettle) : '중') + '</span>' +
              '</div>' +
              (yo.abTest?.state === 'running' ? '<div class="plan-metrics-line"><span class="plan-chip info" style="font-size:10px;padding:1px 6px;">🧪 3쌍 A/B 진행 중</span></div>' : '') +
            '</div>';
          }
        } else if (it.state === 'scheduled') {
          resultColHtml = '<div style="font-size:12px;color:#fcd34d;">📅 ' + esc(formatPlanDateKst(it.scheduledAt) || '예약됨') + '</div>';
        } else {
          resultColHtml = '<div style="font-size:11px;color:var(--text-muted);">' + esc(it.subStage) + '</div>';
        }
      } else if (it.blogSignals) {
        const bs = it.blogSignals;
        if (it.state === 'published') {
          const gscText = (typeof bs.impressions28d === 'number' && bs.impressions28d > 0 && bs.ctr28d != null)
            ? '<b>구글 클릭률 ' + esc(bs.ctr28d) + '% (' + esc(fmt.format(bs.clicks28d || 0) + '/' + fmt.format(bs.impressions28d)) + ')</b>'
            : (bs.impressions28d === 0
              ? '<span style="color:var(--text-muted)">28일 노출 0 · 클릭 0</span>'
              : '<span style="color:var(--text-muted)">구글 집계 전</span>');
          const cl = bs.clarity || null;
          let clarityLine = '';
          if (cl && (cl.sessions || 0) > 0) {
            clarityLine = '<div class="plan-metrics-line" style="color:var(--text-normal);">방문 ' + esc(fmt.format(cl.sessions)) + '회 · 머문 ' + esc(formatPlanDurKo(cl.activeTimeSec)) + ' · 스크롤 ' + esc(cl.scrollDepthPct != null ? cl.scrollDepthPct + '%' : '—') + '</div>';
          } else if (cl && cl.sessions === 0) {
            clarityLine = '<div class="plan-metrics-line" style="color:var(--text-muted);">방문 0회 (클래리티 집계 중)</div>';
          } else {
            clarityLine = '<div class="plan-metrics-line" style="color:var(--text-muted);">클래리티 기록 없음</div>';
          }
          const reachLine = cl?.reachShort
            ? '<div style="font-size:11px;color:#bae6fd;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:280px;" title="' + esc(cl.reachLabel || cl.reachShort) + '">도달: ' + esc(cl.reachShort) + '</div>'
            : '';
          resultColHtml = '<div class="plan-metrics-stack">' +
            '<div class="plan-metrics-line"><span class="plan-chip ' + planIndexChipClass(bs.indexState) + '">색인: ' + esc(bs.indexState) + '</span>' + gscText + '</div>' +
            clarityLine +
            reachLine +
          '</div>';
        } else {
          resultColHtml = '<div style="font-size:12px;display:flex;flex-direction:column;gap:3px;">' +
            '<span class="plan-chip ' + planIndexChipClass(bs.indexState) + '">색인: ' + esc(bs.indexState) + '</span>' +
            (bs.impressions28d != null ? '<span style="font-size:11px;color:var(--text-muted);">28일 노출 ' + fmt.format(bs.impressions28d) + ' · 클릭 ' + fmt.format(bs.clicks28d || 0) + '</span>' : (it.scheduledAt ? '<span style="font-size:11px;color:#fcd34d;">📅 ' + esc(formatPlanDateKst(it.scheduledAt)) + '</span>' : '')) +
          '</div>';
        }
      } else {
        resultColHtml = '<div style="font-size:11px;color:var(--text-muted);">' + esc(it.subStage) + '</div>';
      }

      // 5열: 대표님 표시
      const ownerColHtml = '<div style="display:flex;flex-direction:column;gap:4px;align-items:flex-end;">' +
        '<div style="display:flex;gap:4px;align-items:center;">' +
          planPriorityBadgeHtml(it.ownerNote) +
          '<button type="button" class="btn btn-sm btn-plan-quick-memo" data-plan-open="' + esc(it.key) + '" title="상세·메모 편집" style="padding:3px 7px;font-size:11px;">✏️</button>' +
        '</div>' +
        (it.ownerNote?.memo ? '<div style="font-size:11px;color:#bae6fd;max-width:145px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="' + esc(it.ownerNote.memo) + '">' + esc(it.ownerNote.memo) + '</div>' : '') +
      '</div>';

      html += '<div class="plan-row' + (isSel ? ' selected' : '') + (it.isLegacy ? ' legacy' : '') + '" data-plan-open="' + esc(it.key) + '">' +
        // 1열: 정체·상태 + 빨간 막힘 배지
        '<div style="display:flex;flex-direction:column;gap:4px;">' +
          '<div style="display:flex;gap:4px;flex-wrap:wrap;">' +
            '<span class="plan-chip info">' + esc(it.channelLabel) + '</span>' +
            '<span class="plan-chip ' + planStateChipClass(it.state) + '">' + esc(it.stateLabel) + '</span>' +
          '</div>' +
          '<div style="font-size:11px;color:var(--text-muted);">' + esc(it.code + ' · ' + it.subStage) + '</div>' +
          (it.blockers?.length ? '<span class="plan-chip danger">🚨 막힘 ' + it.blockers.length + '</span>' : '') +
        '</div>' +
        // 2열: 제목 + 핵심 1줄
        '<div style="min-width:0;">' +
          '<div style="font-weight:700;font-size:13.5px;color:var(--text-bright);line-height:1.35;margin-bottom:3px;">' + esc(it.title) + '</div>' +
          (it.coreLine ? '<div style="font-size:11.5px;color:var(--text-muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;" title="' + esc(it.coreLine) + '">' + esc(it.coreLine) + '</div>' : '') +
        '</div>' +
        // 3열
        loopColHtml +
        // 4열
        resultColHtml +
        // 5열
        ownerColHtml +
      '</div>';
    }
    html += '</div>';
  }

  html += '</div></div>' +
    '<div id="plan-drawer-host">' + (selectedItem ? renderPlanningDetailDrawer(selectedItem) : '') + '</div>';
  return html;
}

function bindPlanningEvents() {
  const root = document.getElementById('tab-content-root');
  if (!root) return;

  root.querySelectorAll('.btn-plan-view').forEach(btn => {
    btn.addEventListener('click', () => {
      const v = btn.dataset.planView;
      if (v === 'list' || v === 'calendar' || v === 'scorecard') {
        gPlanView = v;
        try { localStorage.setItem('ihm_plan_view', gPlanView); } catch (_) {}
        renderCurrentTab();
      }
    });
  });

  const guideBtn = document.getElementById('btn-open-faceless-guide');
  if (guideBtn) guideBtn.addEventListener('click', () => openFacelessGuideModal());

  const schedDetails = document.getElementById('plan-schedule-details');
  if (schedDetails) {
    schedDetails.addEventListener('toggle', () => {
      gPlanScheduleOpen = Boolean(schedDetails.open);
      if (gPlanScheduleOpen) loadAndBindSchedulePanel();
    });
    if (gPlanScheduleOpen) {
      loadAndBindSchedulePanel();
    }
  }

  const autoPicksDetails = document.getElementById('plan-autopicks-details');
  if (autoPicksDetails) {
    autoPicksDetails.addEventListener('toggle', () => {
      gPlanAutoPicksOpen = Boolean(autoPicksDetails.open);
    });
  }

  const saveAutoPickNote = async (btn, key, priority) => {
    const card = btn.closest('.plan-autopick-card');
    const memoEl = card ? card.querySelector('.pick-memo-input') : null;
    const statusEl = card ? card.querySelector('.pick-save-status') : null;
    const memo = memoEl ? memoEl.value : '';
    btn.disabled = true;
    try {
      const res = await fetch('/api/planning-board/note', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, priority, memo }),
      });
      const j = await res.json();
      if (!res.ok) throw new Error(j.error || '저장 실패');
      if (j.board) gPlanningBoard = j.board;
      renderCurrentTab();
    } catch (err) {
      btn.disabled = false;
      if (statusEl) {
        statusEl.textContent = '오류: ' + err.message;
        statusEl.style.display = 'block';
      }
    }
  };

  root.querySelectorAll('.btn-pick-prio').forEach(btn => {
    btn.addEventListener('click', () => {
      saveAutoPickNote(btn, btn.dataset.key || '', btn.dataset.prio || '');
    });
  });

  root.querySelectorAll('.btn-pick-save-note').forEach(btn => {
    btn.addEventListener('click', () => {
      saveAutoPickNote(btn, btn.dataset.key || '', btn.dataset.prio || '');
    });
  });

  root.querySelectorAll('.btn-plan-open-inspector').forEach(btn => {
    btn.addEventListener('click', () => {
      const ep = findEpisodeByContentId(btn.dataset.pkgDir || '');
      if (ep) openEpisodeInspectorModal(ep);
    });
  });

  root.querySelectorAll('[data-plan-signal]').forEach(btn => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.planSignal || '';
      gPlanSignalFilter = (gPlanSignalFilter === k) ? '' : k;
      renderCurrentTab();
    });
  });

  const clearSig = document.getElementById('btn-plan-clear-signal');
  if (clearSig) clearSig.addEventListener('click', () => { gPlanSignalFilter = ''; renderCurrentTab(); });

  root.querySelectorAll('.btn-plan-state').forEach(btn => {
    btn.addEventListener('click', () => { gPlanStateFilter = btn.dataset.state || 'ALL'; renderCurrentTab(); });
  });
  root.querySelectorAll('.btn-plan-channel').forEach(btn => {
    btn.addEventListener('click', () => { gPlanChannelFilter = btn.dataset.channel || 'ALL'; renderCurrentTab(); });
  });

  const ownerSel = document.getElementById('plan-owner-filter');
  if (ownerSel) ownerSel.addEventListener('change', (e) => { gPlanOwnerFilter = e.target.value || 'ALL'; renderCurrentTab(); });
  const sortSel = document.getElementById('plan-sort-select');
  if (sortSel) sortSel.addEventListener('change', (e) => { gPlanSort = e.target.value || 'stage'; renderCurrentTab(); });
  const searchInput = document.getElementById('plan-search-input');
  if (searchInput) searchInput.addEventListener('input', (e) => { gPlanQuery = e.target.value || ''; renderCurrentTab(); });
  const legacyCb = document.getElementById('plan-legacy-toggle');
  if (legacyCb) legacyCb.addEventListener('change', (e) => { gPlanShowLegacy = Boolean(e.target.checked); renderCurrentTab(); });

  const refreshBtn = document.getElementById('btn-plan-refresh');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', async () => {
      const res = await fetch('/api/planning-board').catch(() => null);
      if (res && res.ok) gPlanningBoard = await res.json();
      renderCurrentTab();
    });
  }

  root.querySelectorAll('[data-plan-open]').forEach(el => {
    el.addEventListener('click', (e) => {
      if (e.target && e.target.closest && e.target.closest('a')) return;
      e.stopPropagation();
      gPlanSelectedKey = el.dataset.planOpen || null;
      gPlanNoteStatus = '';
      renderCurrentTab();
    });
  });

  const closeDrawer = () => { gPlanSelectedKey = null; gPlanNoteStatus = ''; renderCurrentTab(); };
  const closeBtn = document.getElementById('btn-plan-drawer-close');
  if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
  const backdrop = document.getElementById('plan-drawer-backdrop');
  if (backdrop) backdrop.addEventListener('click', closeDrawer);

  // 우선순위 선택 및 메모 저장
  let draftPriority = null;
  const selItem = gPlanSelectedKey ? (gPlanningBoard?.items || []).find(it => it.key === gPlanSelectedKey) : null;
  if (selItem) draftPriority = selItem.ownerNote?.priority || '';

  root.querySelectorAll('.btn-plan-prio').forEach(btn => {
    btn.addEventListener('click', () => {
      draftPriority = btn.dataset.prio || '';
      root.querySelectorAll('.btn-plan-prio').forEach(b => b.classList.toggle('btn-cyan', (b.dataset.prio || '') === draftPriority));
    });
  });

  const saveBtn = document.getElementById('btn-plan-save-note');
  if (saveBtn) {
    saveBtn.addEventListener('click', async () => {
      const key = saveBtn.dataset.key || '';
      const memoEl = document.getElementById('plan-drawer-memo-input');
      const memo = memoEl ? memoEl.value : '';
      saveBtn.disabled = true;
      try {
        const res = await fetch('/api/planning-board/note', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key, priority: draftPriority || '', memo }),
        });
        const j = await res.json();
        if (!res.ok) throw new Error(j.error || '저장 실패');
        if (j.board) gPlanningBoard = j.board;
        gPlanNoteStatus = '저장 완료 (다른 PC 자동 동기화 대기열에 올렸습니다)';
        renderCurrentTab();
      } catch (err) {
        gPlanNoteStatus = '오류: ' + err.message;
        renderCurrentTab();
      }
    });
  }
}

function renderKnowledgeDrawerTab() {
  return '<div class="bento-grid">' + renderKnowledgeDrawerCardHtml() + '</div>';
}

// 지식서랍 카드(전용 탭에서 렌더링 — 수시 입력 4종 + 의도 버튼 2줄 + 내가 추가 3줄 + 카드 있을 때만 목록 필터)
function renderKnowledgeDrawerCardHtml() {
  const drawerItems = Array.isArray(gDesignDrawer?.items) ? gDesignDrawer.items : [];
  const customIntents = Array.isArray(gDesignDrawer?.customIntents) ? gDesignDrawer.customIntents : [];
  const usedCats = [];
  const sourceIndex = Array.isArray(gDesignDrawer?.sourceIndex) ? gDesignDrawer.sourceIndex : [];
  drawerItems.forEach((it) => {
    (Array.isArray(it.categories) ? it.categories : ['기타']).forEach((c) => {
      if (c && !usedCats.includes(c)) usedCats.push(c);
    });
  });
  sourceIndex.forEach((s) => {
    (Array.isArray(s.categories) ? s.categories : []).forEach((c) => {
      if (c && !usedCats.includes(c)) usedCats.push(c);
    });
  });
  const drawerCats = (drawerItems.length || sourceIndex.length) ? ['ALL', ...usedCats] : [];
  const hiddenItems = drawerItems.filter((it) => it.hidden === true);
  const lowPerfHiddenCount = hiddenItems.filter((it) => it.verdict === 'hold' || it.status === 'hold').length;
  const visibleItems = gDrawerShowHidden ? drawerItems : drawerItems.filter((it) => it.hidden !== true);
  const qNorm = String(gDrawerSearchQuery || '').trim().toLowerCase();
  const matchesDrawerItem = (it) => {
    const cats = Array.isArray(it.categories) && it.categories.length ? it.categories : ['기타'];
    if (gDrawerCatFilter !== 'ALL' && !cats.includes(gDrawerCatFilter)) return false;
    if (!qNorm) return true;
    const an = it.analysis && typeof it.analysis === 'object' ? it.analysis : {};
    const hay = [
      it.title, it.memo, it.source, it.id,
      cats.join(' '),
      (Array.isArray(it.intentTags) ? it.intentTags : []).join(' '),
      an.summary, an.applyTo3060,
      ...(Array.isArray(an.principles) ? an.principles : []),
      ...(Array.isArray(an.techniques) ? an.techniques.map((t) => typeof t === 'string' ? t : (t?.name || '') + ' ' + (t?.how || '')) : []),
    ].filter(Boolean).join(' ').toLowerCase();
    return hay.includes(qNorm);
  };
  const filteredDrawer = visibleItems.filter(matchesDrawerItem);
  const kindMeta = [
    ['video', '🎬 유튜브·영상', '유튜브·영상 링크 또는 PC 파일 경로'],
    ['image', '🖼️ 이미지', '이미지 링크 입력 또는 아래 파일 선택'],
    ['web', '🌐 블로그·웹', '블로그·웹사이트 주소(http:// 또는 https://)'],
    ['paste', '📋 직접 붙여넣기', '출처 링크·메모 (선택 — 제목은 아래 본문 첫 줄에서 자동 추출)'],
  ];
  const curKindMeta = kindMeta.find((x) => x[0] === gDrawerInputKind) || kindMeta[0];
  const line1 = Array.isArray(gDesignDrawer?.intentLine1) ? gDesignDrawer.intentLine1 : ['강의·노하우', '대본·스토리텔링'];
  const line2 = Array.isArray(gDesignDrawer?.intentLine2) ? gDesignDrawer.intentLine2 : ['화면 구도·레이아웃', '모션·전환', '색·배색', '자막·타이포', '편집 호흡', '썸네일·후킹'];
  const kindBadge = (k) => k === 'image' ? '🖼️ 이미지' : k === 'web' ? '🌐 웹' : k === 'paste' ? '📋 붙여넣기' : '🎬 영상';
  const queueBatchSize = Number(gDesignDrawer?.queueBatchSize) || 3;
  const queuedCount = gDesignDrawer?.queueSummary?.totalQueued ?? drawerItems.filter((x) => (x.status || 'queued') === 'queued').length;
  const requestedItems = drawerItems.filter((it) => it.hidden !== true && Boolean(it.analysisRequestedAt));
  const requestedIds = requestedItems.map((it) => it.id);
  const requestedCount = requestedIds.length;
  gDrawerSelectedIds = gDrawerSelectedIds
    .filter((id) => drawerItems.some((it) => it.id === id && it.hidden !== true && !it.analysisRequestedAt))
    .slice(0, Math.max(0, queueBatchSize - requestedCount));
  const totalPicked = requestedCount + gDrawerSelectedIds.length;
  const capReached = totalPicked >= queueBatchSize;
  return '<div class="bento-card col-12" style="background:#090e18;border:1px solid rgba(56,189,248,0.28);padding:16px 20px">' +
    '<div class="card-header" style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px">' +
      '<div>' +
        '<span class="card-title">📚 지식서랍 (' + drawerItems.length + '건 · 수시 입력 · Y1→Y2~Y4·B2·E2→Y6)</span>' +
        '<div class="card-subtext" style="font-size:12px;margin-top:2px;color:#94a3b8">매일 수집이 아니라 원할 때 수시 입력 · 영상은 필요한 시점만 캡처 후 원본 삭제 · 이미지는 구글 드라이브 공용 폴더 전용</div>' +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">' +
        '<button id="btn-drawer-copy-master-prompt" type="button" class="btn btn-sm" style="font-size:11.5px;padding:4px 10px;background:rgba(56,189,248,0.16);color:#7dd3fc;border:1px solid rgba(56,189,248,0.35);white-space:nowrap" title="제미나이 스킬 지침에 1번 저장해 두고 링크만 던져 우리 양식·추천 태그까지 뽑아 쓰는 고정 프롬프트(현재 1·2·3줄 태그 자동 반영)">📋 제미나이 고정 프롬프트 복사</button>' +
        '<span class="tag-chip" style="font-size:11px;padding:3px 9px;background:rgba(251,191,36,0.14);color:#fcd34d;white-space:nowrap">대기 ' + queuedCount + '건 (1회 최대 ' + queueBatchSize + '편 처리)</span>' +
      '</div>' +
    '</div>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">' +
      kindMeta.map((km) => {
        const active = gDrawerInputKind === km[0];
        return '<button type="button" class="btn btn-sm btn-drawer-kind" data-kind="' + esc(km[0]) + '" style="font-size:12px;padding:5px 11px;' + (active ? 'background:var(--accent-cyan);color:#030712;font-weight:700;' : '') + '">' + esc(km[1]) + '</button>';
      }).join('') +
    '</div>' +
    '<div class="drawer-input-row">' +
      '<input id="drawer-source-input" type="text" value="' + esc(gDrawerSourceDraft) + '" placeholder="' + esc(curKindMeta[2]) + '" style="min-width:0;width:100%;padding:8px 10px;border-radius:8px;border:1px solid var(--border-subtle);background:#05070c;color:var(--text-bright);font-size:12.5px">' +
      '<input id="drawer-intent-input" type="text" value="' + esc(gDrawerMemoDraft) + '" placeholder="선택 메모 (예: 03:12 전환 시점, 예외 의도)" style="min-width:0;width:100%;padding:8px 10px;border-radius:8px;border:1px solid var(--border-subtle);background:#05070c;color:var(--text-bright);font-size:12.5px">' +
      '<button id="btn-drawer-add" type="button" class="btn btn-sm btn-cyan" style="padding:8px 14px;white-space:nowrap">서랍에 넣기</button>' +
    '</div>' +
    '<div id="drawer-image-wrap" class="drawer-image-row" style="display:' + (gDrawerInputKind === 'image' ? 'flex' : 'none') + '">' +
      '<input id="drawer-image-file" type="file" accept="image/*" style="color:var(--text-normal);max-width:100%">' +
      '<span id="drawer-image-name" class="card-subtext" style="color:#94a3b8">' + esc(gDrawerImageName ? '선택됨: ' + gDrawerImageName : '이미지 링크 대신 PC 이미지 파일을 올릴 수도 있습니다') + '</span>' +
      '<button id="btn-drawer-clear-image" type="button" class="btn btn-sm" style="display:' + (gDrawerImageName ? 'inline-flex' : 'none') + ';font-size:11px;padding:2px 8px">× 해제</button>' +
    '</div>' +
    '<div id="drawer-video-ts-wrap" style="display:' + (gDrawerInputKind === 'video' ? 'block' : 'none') + ';margin-bottom:8px;padding:8px 10px;border-radius:8px;background:rgba(15,23,42,0.55);border:1px solid rgba(56,189,248,0.2)">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px">' +
        '<span style="font-size:11.5px;color:#bae6fd;font-weight:700">⏱️ 시점·구간 목록 또는 제미나이 Gem 답변 붙여넣기 (선택 — 비우면 3초 저장, 넣으면 1클릭 저장+추출)</span>' +
        '<div style="display:flex;gap:4px;flex-wrap:wrap">' +
          [['auto', '자동([정지]/[모션])'], ['still', '정지 1장'], ['motion', '모션 연속 4~6장']].map((opt) => {
            const on = gDrawerCaptureMode === opt[0];
            return '<button type="button" class="btn btn-sm btn-drawer-cap-mode" data-mode="' + esc(opt[0]) + '" style="font-size:10.5px;padding:2px 8px;' + (on ? 'background:#38bdf8;color:#030712;font-weight:700;' : 'background:rgba(148,163,184,0.14);color:#cbd5e1;') + '">' + esc(opt[1]) + '</button>';
          }).join('') +
        '</div>' +
      '</div>' +
      '<textarea id="drawer-timestamps-input" rows="3" placeholder="예:&#10;[정지] 00:00:00 | 오프닝 타이틀 분할 구도&#10;[모션] 00:01:21~00:01:24 | 무질서→질서 전환 움직임&#10;(또는 제미나이 Gem 답변 전체를 붙여넣으면 카드 생성+안전선 검사+프레임 추출을 1번에 처리합니다)" style="width:100%;padding:7px 9px;border-radius:6px;border:1px solid var(--border-subtle);background:#05070c;color:var(--text-bright);font-size:11.5px;resize:vertical">' + esc(gDrawerTimestampsDraft) + '</textarea>' +
    '</div>' +
    '<div id="drawer-paste-wrap" style="display:' + (gDrawerInputKind === 'paste' || gDrawerInputKind === 'web' ? 'block' : 'none') + ';margin-bottom:8px">' +
      '<textarea id="drawer-paste-input" rows="4" placeholder="' + (gDrawerInputKind === 'paste' ? '글·강의 본문이나 제미나이 Gem 분석 답변을 그대로 붙여넣어 주세요 (Gem 양식 자동 감지 → 1클릭 카드 등록·프레임 추출)' : '네이버 블로그처럼 링크 읽기가 막힌 사이트면 여기에 본문을 붙여넣어도 됩니다') + '" style="width:100%;padding:8px 10px;border-radius:8px;border:1px solid var(--border-subtle);background:#05070c;color:var(--text-bright);font-size:12px;resize:vertical">' + esc(gDrawerPasteDraft) + '</textarea>' +
      '<div id="drawer-paste-hint-row" style="display:none;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:5px;padding:5px 8px;border-radius:6px;background:rgba(56,189,248,0.08);border:1px solid rgba(56,189,248,0.25);font-size:11px;color:#bae6fd">' +
        '<span id="drawer-paste-detect-badge"></span>' +
        '<label style="display:inline-flex;align-items:center;gap:5px;cursor:pointer;color:#e2e8f0"><input id="drawer-paste-extract-chk" type="checkbox"' + (gDrawerPasteExtractFrames ? ' checked' : '') + '> 타임스탬프 프레임 함께 따기</label>' +
      '</div>' +
    '</div>' +
    '<div style="display:flex;flex-direction:column;gap:5px;margin-bottom:8px">' +
      '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">' +
        '<span class="drawer-label">1줄 (자동 분류):</span>' +
        line1.map((t) => {
          const on = gDrawerIntentTags.includes(t);
          return '<button type="button" class="btn btn-sm btn-drawer-intent" data-intent="' + esc(t) + '" style="font-size:11.5px;padding:3px 10px;' + (on ? 'background:#38bdf8;color:#030712;font-weight:700;' : '') + '">' + esc(t) + '</button>';
        }).join('') +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">' +
        '<span class="drawer-label">2줄 (시각 연출):</span>' +
        line2.map((t) => {
          const on = gDrawerIntentTags.includes(t);
          return '<button type="button" class="btn btn-sm btn-drawer-intent" data-intent="' + esc(t) + '" style="font-size:11.5px;padding:3px 10px;' + (on ? 'background:#a78bfa;color:#030712;font-weight:700;' : '') + '">' + esc(t) + '</button>';
        }).join('') +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">' +
        '<span class="drawer-label">3줄 (내가 추가):</span>' +
        customIntents.map((t) => {
          const on = gDrawerIntentTags.includes(t);
          return '<span style="display:inline-flex;align-items:center;gap:2px">' +
            '<button type="button" class="btn btn-sm btn-drawer-intent" data-intent="' + esc(t) + '" style="font-size:11.5px;padding:3px 10px;' + (on ? 'background:#34d399;color:#030712;font-weight:700;' : '') + '">' + esc(t) + '</button>' +
            '<button type="button" class="btn btn-sm btn-drawer-del-intent" data-intent="' + esc(t) + '" title="이 의도 버튼 지우기" style="font-size:10px;padding:2px 6px;opacity:.7">×</button>' +
          '</span>';
        }).join('') +
        '<span style="display:inline-flex;align-items:center;gap:4px;flex-wrap:wrap">' +
          '<input id="drawer-new-intent-input" type="text" value="' + esc(gDrawerNewIntentDraft) + '" placeholder="새 의도 버튼 만들기 (예: 오프닝 훅)" style="width:190px;max-width:100%;padding:4px 8px;border-radius:6px;border:1px solid var(--border-subtle);background:#05070c;color:var(--text-bright);font-size:11.5px">' +
          '<button id="btn-drawer-add-intent" type="button" class="btn btn-sm" style="font-size:11px;padding:4px 9px;white-space:nowrap">+ 추가</button>' +
        '</span>' +
      '</div>' +
    '</div>' +
    '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:10px;font-size:11.5px">' +
      '<span id="drawer-cat-preview" style="color:var(--accent-cyan)">선택된 의도: ' + esc((() => { const parts = [...gDrawerIntentTags, ...(gDrawerMemoDraft.trim() ? [gDrawerMemoDraft.trim()] : [])]; return parts.length ? parts.join(' · ') : '버튼을 누르거나 메모를 적어 주세요'; })()) + '</span>' +
      '<span id="drawer-add-status" class="card-subtext"></span>' +
    '</div>' +
    '<div style="border-top:1px solid var(--border-subtle);padding-top:10px">' +
      (drawerCats.length ? '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px">' +
        '<input id="drawer-search-input" type="text" value="' + esc(gDrawerSearchQuery) + '" placeholder="카드·위키·참고 통합 검색 (예: 카메라, 자막, 색감)" style="flex:1 1 220px;min-width:180px;max-width:340px;padding:5px 10px;border-radius:7px;border:1px solid rgba(56,189,248,0.35);background:#05070c;color:#f8fafc;font-size:12px" />' +
        ((qNorm || gDrawerCatFilter !== 'ALL')
          ? '<button id="btn-drawer-search-clear" type="button" class="btn btn-sm" style="font-size:11px;padding:4px 9px;background:rgba(148,163,184,0.16);color:#e2e8f0">✕ 초기화</button>'
          : '') +
        '<span class="card-subtext" style="font-size:11.5px;color:#94a3b8">분류:</span>' +
        drawerCats.map((c) => {
          const active = gDrawerCatFilter === c;
          return '<button class="btn btn-sm btn-drawer-cat" data-cat="' + esc(c) + '" style="font-size:11px;padding:3px 9px;' + (active ? 'background:var(--accent-cyan);color:#030712;font-weight:700;' : '') + '">' + esc(c === 'ALL' ? '전체' : c) + '</button>';
        }).join('') +
        (hiddenItems.length
          ? '<button id="btn-drawer-toggle-hidden" type="button" class="btn btn-sm" style="margin-left:auto;font-size:11px;padding:3px 9px;' + (gDrawerShowHidden ? 'background:#475569;color:#f8fafc;font-weight:700;' : 'background:rgba(148,163,184,0.14);color:#cbd5e1;') + '">🙈 숨김 보기 (' + hiddenItems.length + '건' + (lowPerfHiddenCount ? ' · 저조 ' + lowPerfHiddenCount + '건' : '') + ')</button>'
          : '') +
      '</div>' : '') +
      ((Array.isArray(gDesignDrawer?.comboSynergies) && gDesignDrawer.comboSynergies.length)
        ? '<div style="margin-bottom:8px;padding:6px 10px;border-radius:8px;background:rgba(34,197,94,0.08);border:1px solid rgba(34,197,94,0.22);font-size:11.5px;color:#bbf7d0"><b>🔗 통한 카드 조합 시너지:</b> ' +
          esc(gDesignDrawer.comboSynergies.slice(0, 3).map((c) => c.comboKey + ' (' + c.hitCount + '편 통함' + (c.stayedPct != null ? ' · 계속 시청 ' + c.stayedPct + '%' : '') + ')').join(' / ')) +
          '</div>'
        : '') +
      (visibleItems.length
        ? '<div id="drawer-select-bar" style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px;padding:8px 12px;border-radius:8px;background:rgba(56,189,248,0.07);border:1px solid rgba(56,189,248,0.24)">' +
            '<span id="drawer-select-count" style="font-size:12px;color:#bae6fd;font-weight:700">📌 분석 선택 ' + totalPicked + ' / ' + queueBatchSize + '건 <span style="font-weight:400;color:#94a3b8">(토큰 보호 상한 ' + queueBatchSize + '건' + (requestedCount ? ' · 요청 중 ' + requestedCount + '건' : '') + ')</span></span>' +
            '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">' +
              '<button id="btn-drawer-request-analysis" type="button" class="btn btn-sm btn-cyan" style="font-size:11.5px;padding:4px 11px;' + (gDrawerSelectedIds.length ? '' : 'opacity:0.45;cursor:not-allowed;') + '"' + (gDrawerSelectedIds.length ? '' : ' disabled') + '>🚀 선택한 카드 분석 요청 (' + gDrawerSelectedIds.length + '건)</button>' +
              (requestedCount ? '<button id="btn-drawer-cancel-all-requests" type="button" class="btn btn-sm" style="font-size:11px;padding:4px 9px;background:rgba(251,191,36,0.14);color:#fcd34d">✖ 요청 전체 해제</button>' : '') +
            '</div>' +
          '</div>'
        : '') +
      '<div id="drawer-items-list" class="drawer-items-grid">' +
      (filteredDrawer.length ? filteredDrawer.slice().reverse().map((it) => {
        const cats = Array.isArray(it.categories) && it.categories.length ? it.categories : ['기타'];
        const an = it.analysis && typeof it.analysis === 'object' ? it.analysis : null;
        const capThumb = an && Array.isArray(an.capturePoints) && an.capturePoints[0] && Array.isArray(an.capturePoints[0].frames) && an.capturePoints[0].frames[0] ? an.capturePoints[0].frames[0].path : '';
        const thumb = it.imagePath || capThumb || (it.scenes && it.scenes[0] && it.scenes[0].image ? it.scenes[0].image : '');
        const reinf = Array.isArray(it.reinforcements) ? it.reinforcements : [];
        const notes = Array.isArray(it.learningNotes) ? it.learningNotes : [];
        const blogStats = it.blogOutcomes && typeof it.blogOutcomes === 'object' ? Object.entries(it.blogOutcomes) : [];
        const isLowPerf = it.verdict === 'hold' || it.status === 'hold';
        const verdictChip = it.autoRestoredAt
          ? '<span class="tag-chip" style="font-size:10px;padding:1px 6px;background:rgba(34,197,94,0.24);color:#86efac">🌟 성적 좋음(자동 복구)</span>'
          : (it.verdict === 'good'
            ? '<span class="tag-chip" style="font-size:10px;padding:1px 6px;background:rgba(34,197,94,0.2);color:#4ade80">잘 맞음</span>'
            : (isLowPerf
              ? '<span class="tag-chip" style="font-size:10px;padding:1px 6px;background:rgba(248,113,113,0.2);color:#fca5a5">⚠️ 성적 저조</span>'
              : ''));
        const lockChip = it.deleteLocked
          ? '<span class="tag-chip" style="font-size:10px;padding:1px 6px;background:rgba(59,130,246,0.18);color:#93c5fd" title="' + esc(it.lockReason || '') + '">🔒 기획 사용 중</span>'
          : '';
        const hiddenChip = it.hidden === true
          ? '<span class="tag-chip" style="font-size:10px;padding:1px 6px;background:rgba(148,163,184,0.22);color:#e2e8f0">🙈 숨김 중</span>'
          : (it.wasHidden && isLowPerf
            ? '<span class="tag-chip" style="font-size:10px;padding:1px 6px;background:rgba(251,191,36,0.18);color:#fde68a">🙈 숨겼던 자료</span>'
            : '');
        const mediaUrl = (p) => '/api/design-drawer/media?path=' + encodeURIComponent(String(p || ''));
        const rawSrc = String(it.source || '').trim();
        const safeHttpSource = (rawSrc.toLowerCase().startsWith('https://') || rawSrc.toLowerCase().startsWith('http://')) ? rawSrc : '';
        const manualFrames = [];
        if (Array.isArray(it.manualCaptures)) {
          it.manualCaptures.forEach((mp) => {
            const mTag = mp.mode === 'motion' ? '모션' : '정지';
            (mp.frames || []).forEach((fr) => {
              if (fr && fr.path) manualFrames.push({t: fr.t, path: fr.path, reason: mp.text || mp.label || '', mode: mTag, label: mp.label || ''});
            });
          });
        }
        const capFrames = [];
        if (an && Array.isArray(an.capturePoints)) {
          an.capturePoints.forEach((pt) => {
            (pt.frames || []).forEach((fr) => {
              if (fr && fr.path) capFrames.push({t: fr.t, path: fr.path, reason: pt.reason || '', mode: pt.mode === 'range' ? '모션' : '정지', label: pt.reason || ''});
            });
          });
        }
        const mergedCapFrames = [...manualFrames, ...capFrames];
        const sceneFrames = !mergedCapFrames.length && Array.isArray(it.scenes)
          ? it.scenes.filter((s) => s && s.image).slice(0, 6).map((s) => ({t: s.start ?? '', path: s.image, reason: '장면 ' + (s.n || ''), mode: '장면', label: ''}))
          : [];
        const allFrames = mergedCapFrames.length ? mergedCapFrames : sceneFrames;
        const imagePreviewHtml = it.imagePath
          ? '<a href="' + esc(mediaUrl(it.imagePath)) + '" target="_blank" rel="noopener noreferrer" title="클릭하면 원본 크기로 열립니다" style="display:block;margin-top:6px"><img src="' + esc(mediaUrl(it.imagePath)) + '" loading="lazy" alt="' + esc(it.title || it.id) + '" style="width:100%;max-height:170px;object-fit:cover;border-radius:8px;border:1px solid var(--border-subtle);display:block"></a>'
          : '';
        const framesStripHtml = allFrames.length
          ? '<div style="display:flex;gap:6px;overflow-x:auto;padding:4px 0;margin-top:6px">' +
              allFrames.map((fr) => '<a href="' + esc(mediaUrl(fr.path)) + '" target="_blank" rel="noopener noreferrer" title="' + esc((fr.mode ? '[' + fr.mode + '] ' : '') + (fr.reason ? fr.reason + ' · ' : '') + '클릭 시 원본 크기') + '" style="flex:0 0 auto;width:116px;text-decoration:none;color:#cbd5e1;font-size:10px;text-align:center"><img src="' + esc(mediaUrl(fr.path)) + '" loading="lazy" alt="' + esc(fr.t + 's') + '" style="width:116px;height:66px;object-fit:cover;border-radius:6px;border:1px solid var(--border-subtle);display:block"><div style="margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + (fr.mode ? '<span style="color:' + (fr.mode === '모션' ? '#c4b5fd' : '#7dd3fc') + ';font-weight:700">[' + esc(fr.mode) + ']</span> ' : '') + (fr.t !== '' && fr.t !== undefined ? esc(fr.t) + '초' : '') + '</div>' + (fr.label ? '<div style="color:#94a3b8;font-size:9.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + esc(fr.label) + '</div>' : '') + '</a>').join('') +
            '</div>'
          : '';
        const isRequested = Boolean(it.analysisRequestedAt);
        const isChecked = gDrawerSelectedIds.includes(it.id);
        const disableCheck = !isChecked && capReached;
        const selectControlHtml = it.hidden === true
          ? ''
          : (isRequested
            ? '<button type="button" class="btn btn-sm btn-drawer-cancel-request" data-id="' + esc(it.id) + '" style="font-size:11px;padding:2px 8px;background:rgba(251,191,36,0.16);color:#fcd34d">✖ 요청 취소</button>'
            : '<label style="display:inline-flex;align-items:center;gap:5px;font-size:11px;padding:2px 8px;border-radius:6px;border:1px solid rgba(56,189,248,0.34);background:rgba(56,189,248,0.08);color:#bae6fd;cursor:' + (disableCheck ? 'not-allowed' : 'pointer') + ';opacity:' + (disableCheck ? '0.45' : '1') + '" title="' + esc(disableCheck ? '한 번에 최대 ' + queueBatchSize + '건까지만 선택할 수 있습니다(토큰 절약)' : '선택 후 위 분석 요청 버튼을 누르면 AI가 우선 분석합니다') + '"><input type="checkbox" class="chk-drawer-select" data-id="' + esc(it.id) + '"' + (isChecked ? ' checked' : '') + (disableCheck ? ' disabled' : '') + '> 분석 선택</label>');
        const isVideoCard = it.inputKind === 'video' || Boolean(safeHttpSource && /(?:youtube\\.com\\/|youtu\\.be\\/|vimeo\\.com\\/|tiktok\\.com\\/|shorts\\/)/i.test(safeHttpSource));
        const actionBtnsHtml = '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:7px">' +
          selectControlHtml +
          (it.canEdit === true && it.hidden !== true
            ? '<button type="button" class="btn btn-sm btn-drawer-edit" data-id="' + esc(it.id) + '" style="font-size:11px;padding:2px 8px;background:rgba(167,139,250,0.16);color:#c4b5fd">' + (gDrawerEditingId === it.id ? '✏️ 수정 닫기' : '✏️ 수정') + '</button>'
            : '') +
          (it.status !== 'merged' && it.hidden !== true
            ? '<button type="button" class="btn btn-sm btn-drawer-copy-prompt" data-id="' + esc(it.id) + '" style="font-size:11px;padding:2px 8px;background:rgba(56,189,248,0.14);color:#7dd3fc">📋 요청문 복사</button>' +
              '<button type="button" class="btn btn-sm btn-drawer-open-import" data-id="' + esc(it.id) + '" style="font-size:11px;padding:2px 8px;background:rgba(52,211,153,0.15);color:#6ee7b7">' + (gDrawerImportId === it.id ? '📥 입력 창 닫기' : (it.status === 'queued' ? '📥 외부 AI 답 붙이기' : '📥 외부 AI 답 보강')) + '</button>'
            : '') +
          (isVideoCard && it.status !== 'merged' && it.hidden !== true
            ? '<button type="button" class="btn btn-sm btn-drawer-open-capture" data-id="' + esc(it.id) + '" style="font-size:11px;padding:2px 8px;background:rgba(251,191,36,0.15);color:#fde68a">' + (gDrawerCaptureId === it.id ? '📸 캡처 닫기' : '📸 시점 캡처') + '</button>'
            : '') +
          (it.externalDraft === true && it.hidden !== true
            ? '<button type="button" class="btn btn-sm btn-drawer-confirm-fc" data-id="' + esc(it.id) + '" style="font-size:11px;padding:2px 8px;background:rgba(34,197,94,0.18);color:#86efac">✅ 팩트체크 완료</button>'
            : '') +
          (safeHttpSource ? '<a href="' + esc(safeHttpSource) + '" target="_blank" rel="noopener noreferrer" class="btn btn-sm" style="font-size:11px;padding:2px 8px;text-decoration:none;background:rgba(56,189,248,0.12);color:#7dd3fc">🔗 원본 보기 ↗</a>' : '') +
          (it.hidden === true
            ? '<button type="button" class="btn btn-sm btn-drawer-unhide" data-id="' + esc(it.id) + '" style="font-size:11px;padding:2px 8px;background:rgba(34,197,94,0.16);color:#86efac">👁️ 숨김 해제</button>'
            : (it.deleteLocked
              ? '<button type="button" class="btn btn-sm btn-drawer-hide" data-id="' + esc(it.id) + '" style="font-size:11px;padding:2px 8px;background:rgba(148,163,184,0.16);color:#cbd5e1">🙈 숨김</button>'
              : '')) +
          (!it.deleteLocked
            ? '<button type="button" class="btn btn-sm btn-drawer-delete" data-id="' + esc(it.id) + '" style="font-size:11px;padding:2px 8px;background:rgba(248,113,113,0.16);color:#fca5a5">🗑️ 삭제</button>'
            : '') +
        '</div>';
        const allEditTags = [...line1, ...line2, ...customIntents];
        const editPanelHtml = gDrawerEditingId === it.id
          ? '<div class="drawer-edit-panel" style="margin-top:8px;padding:9px 10px;border-radius:8px;background:rgba(30,41,59,0.75);border:1px solid rgba(167,139,250,0.4)">' +
              '<div style="font-size:11.5px;font-weight:700;color:#c4b5fd;margin-bottom:6px">✏️ 분석 전 카드 태그·선택 메모 수정</div>' +
              '<div style="display:flex;gap:5px;flex-wrap:wrap;margin-bottom:7px">' +
                allEditTags.map((t) => {
                  const on = gDrawerEditTags.includes(t);
                  return '<button type="button" class="btn btn-sm btn-drawer-edit-tag" data-tag="' + esc(t) + '" style="font-size:11px;padding:2px 8px;' + (on ? 'background:#a78bfa;color:#030712;font-weight:700;' : '') + '">' + esc(t) + '</button>';
                }).join('') +
              '</div>' +
              '<input id="drawer-edit-memo-input" type="text" value="' + esc(gDrawerEditMemo) + '" placeholder="선택 메모 (예: 03:12 전환 시점, 예외 의도)" style="width:100%;padding:6px 8px;border-radius:6px;border:1px solid var(--border-subtle);background:#05070c;color:var(--text-bright);font-size:12px;margin-bottom:7px">' +
              '<div style="display:flex;gap:6px;justify-content:flex-end">' +
                '<button type="button" class="btn btn-sm btn-drawer-edit-cancel" style="font-size:11px;padding:3px 9px">취소</button>' +
                '<button type="button" class="btn btn-sm btn-cyan btn-drawer-edit-save" data-id="' + esc(it.id) + '" style="font-size:11px;padding:3px 11px">저장</button>' +
              '</div>' +
            '</div>'
          : '';
        const importPanelHtml = gDrawerImportId === it.id
          ? '<div class="drawer-import-panel" style="margin-top:8px;padding:9px 10px;border-radius:8px;background:rgba(15,23,42,0.85);border:1px solid rgba(52,211,153,0.4)">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px">' +
                '<span style="font-size:11.5px;font-weight:700;color:#6ee7b7">📥 외부 AI 답변 붙여넣기 (항목형 · 자동 안전선 검사)</span>' +
                '<button type="button" class="btn btn-sm btn-drawer-copy-prompt" data-id="' + esc(it.id) + '" style="font-size:10.5px;padding:2px 8px;background:rgba(56,189,248,0.14);color:#7dd3fc">📋 요청문 다시 복사</button>' +
              '</div>' +
              '<div style="font-size:11px;color:#94a3b8;margin-bottom:6px">저장 시 23개 안전선 자동 격리 + [외부 AI 초안] 배지가 붙으며, 팩트체크 완료 전에는 새벽 무인 블로그에 자동 투입되지 않습니다.</div>' +
              '<textarea id="drawer-import-textarea" rows="7" placeholder="[핵심 원리]&#10;1. ...&#10;2. ...&#10;3. ...&#10;&#10;[우리 식 적용 1줄]&#10;...&#10;&#10;[버릴 점]&#10;- 없음" style="width:100%;padding:7px 9px;border-radius:6px;border:1px solid var(--border-subtle);background:#05070c;color:var(--text-bright);font-size:11.5px;resize:vertical;margin-bottom:6px">' + esc(gDrawerImportDraft) + '</textarea>' +
              (gDrawerImportError ? '<div style="margin-bottom:7px;padding:6px 8px;border-radius:6px;background:rgba(248,113,113,0.14);border:1px solid rgba(248,113,113,0.4);color:#fca5a5;font-size:11.5px;line-height:1.5">⚠️ ' + esc(gDrawerImportError) + '</div>' : '') +
              '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap">' +
                (isVideoCard ? '<label style="display:inline-flex;align-items:center;gap:5px;font-size:11px;color:#cbd5e1;cursor:pointer"><input id="drawer-import-extract-chk" type="checkbox"' + (gDrawerImportExtractFrames ? ' checked' : '') + '> 저장 시 시점 프레임도 함께 따기</label>' : '<span></span>') +
                '<div style="display:flex;gap:6px">' +
                  '<button type="button" class="btn btn-sm btn-drawer-import-cancel" style="font-size:11px;padding:3px 9px">닫기</button>' +
                  '<button type="button" class="btn btn-sm btn-cyan btn-drawer-import-submit" data-id="' + esc(it.id) + '" style="font-size:11px;padding:3px 11px">📥 초안으로 저장</button>' +
                '</div>' +
              '</div>' +
            '</div>'
          : '';
        const isCapBusy = gDrawerCaptureBusyId === it.id;
        const capturePanelHtml = gDrawerCaptureId === it.id
          ? '<div class="drawer-capture-panel" style="margin-top:8px;padding:9px 10px;border-radius:8px;background:rgba(30,27,15,0.8);border:1px solid rgba(251,191,36,0.45)">' +
              '<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px">' +
                '<span style="font-size:11.5px;font-weight:700;color:#fde68a">📸 시점·모션 프레임 캡처 (최대 30곳 · 오디오 제외 경량 추출)</span>' +
                '<div style="display:flex;gap:4px;flex-wrap:wrap">' +
                  [['auto', '자동([정지]/[모션])'], ['still', '정지 1장'], ['motion', '모션 연속 4~6장']].map((opt) => {
                    const on = gDrawerCapturePanelMode === opt[0];
                    return '<button type="button" class="btn btn-sm btn-drawer-panel-cap-mode" data-mode="' + esc(opt[0]) + '" style="font-size:10.5px;padding:2px 7px;' + (on ? 'background:#fbbf24;color:#030712;font-weight:700;' : 'background:rgba(148,163,184,0.14);color:#cbd5e1;') + '">' + esc(opt[1]) + '</button>';
                  }).join('') +
                '</div>' +
              '</div>' +
              (it.capturePending === true ? '<div style="margin-bottom:6px"><button type="button" class="btn btn-sm btn-drawer-capture-run" data-id="' + esc(it.id) + '" data-pending="1" style="font-size:11px;padding:3px 10px;background:rgba(56,189,248,0.2);color:#7dd3fc"' + (isCapBusy ? ' disabled' : '') + '>' + (isCapBusy ? '⏳ 추출 중…' : '📸 지정된 대기 시점 바로 캡처') + '</button></div>' : '') +
              '<textarea id="drawer-capture-textarea" rows="4" placeholder="새 시점·구간을 붙여넣으면 기존 수동 그림을 정리하고 새로 땁니다.&#10;[정지] 00:00:00 | 오프닝 타이틀 분할&#10;[모션] 00:01:21~00:01:24 | 전환 움직임" style="width:100%;padding:7px 9px;border-radius:6px;border:1px solid var(--border-subtle);background:#05070c;color:var(--text-bright);font-size:11.5px;resize:vertical;margin-bottom:6px">' + esc(gDrawerCaptureDraft) + '</textarea>' +
              '<div style="display:flex;gap:6px;justify-content:flex-end">' +
                '<button type="button" class="btn btn-sm btn-drawer-capture-cancel" style="font-size:11px;padding:3px 9px">닫기</button>' +
                '<button type="button" class="btn btn-sm btn-cyan btn-drawer-capture-run" data-id="' + esc(it.id) + '" style="font-size:11px;padding:3px 11px"' + (isCapBusy ? ' disabled' : '') + '>' + (isCapBusy ? '⏳ 프레임 추출 중…' : '📸 시점 추출 실행') + '</button>' +
              '</div>' +
            '</div>'
          : '';
        const statusChip = it.status === 'ready'
          ? '<span class="tag-chip" style="font-size:10px;padding:1px 6px;background:rgba(34,197,94,0.16);color:#86efac">원리 준비됨</span>'
          : (it.status === 'merged'
            ? '<span class="tag-chip" style="font-size:10px;padding:1px 6px;background:rgba(148,163,184,0.16);color:#cbd5e1">기존 카드 보강(→ ' + esc(it.mergedInto || '') + ')</span>'
            : (it.status === 'queued'
              ? '<span class="tag-chip" style="font-size:10px;padding:1px 6px;background:rgba(251,191,36,0.16);color:#fcd34d">분석 대기</span>'
              : '<span class="tag-chip" style="font-size:10px;padding:1px 6px">장면 ' + ((it.scenes || []).length) + '개</span>'));
        const anDetails = an ? '<details style="margin-top:6px;font-size:11px;color:#cbd5e1">' +
          '<summary style="cursor:pointer;color:#93c5fd;font-weight:700">핵심 원리 ' + ((an.principles || []).length) + '줄 · 3060 적용 번역' + (reinf.length ? ' · 사례 +' + reinf.length : '') + '</summary>' +
          '<div style="margin-top:5px;padding:6px 8px;border-radius:6px;background:rgba(15,23,42,0.7);display:flex;flex-direction:column;gap:4px">' +
            (an.principles || []).map((p, idx) => '<div>' + (idx + 1) + '. ' + esc(p) + '</div>').join('') +
            ((an.techniques || []).length ? '<div style="color:#7dd3fc"><b>가져올 기법:</b> ' + esc(an.techniques.join(' / ')) + '</div>' : '') +
            (an.translation3060 ? '<div style="color:#86efac"><b>3060 적용 번역:</b> ' + esc(an.translation3060) + '</div>' : '') +
            ((an.discardPoints || []).length ? '<div style="color:#fca5a5"><b>버릴 점(안전선 격리):</b> ' + esc(an.discardPoints.map((d) => (d.ruleId ? '[' + d.ruleId + '] ' : '') + (d.text || d.reason || '')).join(' / ')) + '</div>' : '') +
            ((it.manualCaptures || []).length ? '<div style="color:#fde68a"><b>시점·모션 캡처(' + it.manualCaptures.length + '곳):</b> ' + esc(it.manualCaptures.map((mp) => '[' + (mp.mode === 'motion' ? '모션' : '정지') + ' ' + (mp.fromSec != null && mp.toSec != null ? mp.fromSec + '~' + mp.toSec + '초' : mp.atSec + '초') + '] ' + (mp.label || mp.text || '') + ((mp.frames || []).length ? ' (' + mp.frames.length + '장)' : '')).join(' · ')) + '</div>' : '') +
            ((an.capturePoints || []).length ? '<div style="color:#fcd34d"><b>캡처 시점:</b> ' + esc(an.capturePoints.map((pt) => (pt.mode === 'range' && pt.fromSec !== undefined ? pt.fromSec + '~' + pt.toSec + '초 지정 구간' : pt.atSec + '초(±' + (pt.windowSec ?? 1) + 's · ' + pt.reason + ')') + (Array.isArray(pt.frames) && pt.frames.length ? ' · 그림 ' + pt.frames.length + '장' : '')).join(' · ')) + '</div>' : '') +
            (reinf.length ? '<div style="color:#c4b5fd"><b>추가 사례(' + reinf.length + '건):</b> ' + esc(reinf.map((r) => (r.title || r.fromId) + (r.extraNote ? ' — ' + r.extraNote : '')).join(' / ')) + '</div>' : '') +
            (notes.length ? '<div style="color:#a7f3d0"><b>실전 학습 메모(' + notes.length + '줄):</b> ' + esc(notes.map((n) => (n.episode ? '[' + n.episode + '] ' : '') + n.note).join(' / ')) + '</div>' : '') +
            (blogStats.length ? '<div style="color:#bae6fd"><b>블로그 30일 실측:</b> ' + esc(blogStats.map(([bk, bo]) => bk + ' 30일+ ' + bo.maturePosts + '편(대기 ' + bo.pendingPosts + '편 · 노출 ' + (bo.impressions ?? '-') + ' · 클릭 ' + (bo.clicks ?? '-') + ')').join(' / ')) + '</div>' : '') +
          '</div>' +
        '</details>' : '';
        const fullInsList = an && Array.isArray(an.fullInsights) ? an.fullInsights : [];
        const tsJumpUrl = (tsText) => {
          if (!safeHttpSource || !tsText) return '';
          const lo = safeHttpSource.toLowerCase();
          if (lo.indexOf('youtube.com') < 0 && lo.indexOf('youtu.be') < 0) return '';
          const firstPart = String(tsText).split('~')[0].trim();
          const parts = firstPart.split(':');
          if (parts.length < 2) return '';
          const sec = (Number(parts[0]) || 0) * 60 + (Number(parts[1]) || 0);
          if (!sec || sec < 0) return '';
          const base = safeHttpSource.replace(/([?&])t=\d+s?/g, '').replace(/[?&]$/, '');
          return base + (base.indexOf('?') >= 0 ? '&' : '?') + 't=' + sec + 's';
        };
        const fullInsHtml = fullInsList.length ? '<details class="drawer-full-insights" style="margin-top:5px;font-size:11px;color:#e2e8f0">' +
          '<summary style="cursor:pointer;color:#fde68a;font-weight:700">📚 전체 인사이트 ' + fullInsList.length + '개 펼치기</summary>' +
          '<div style="margin-top:5px;padding:6px 8px;border-radius:6px;background:rgba(15,23,42,0.75);display:flex;flex-direction:column;gap:6px">' +
            fullInsList.map((ins, idx) => {
              const jump = tsJumpUrl(ins.timestamp);
              const tsBadge = ins.timestamp
                ? (jump ? '<a href="' + esc(jump) + '" target="_blank" rel="noopener noreferrer" style="color:#7dd3fc;text-decoration:none;font-weight:700">[' + esc(ins.timestamp) + ' ↗]</a> ' : '<span style="color:#7dd3fc;font-weight:700">[' + esc(ins.timestamp) + ']</span> ')
                : '';
              const gapHtml = ins.ourGap ? '<div style="color:#86efac;margin-top:2px"><b>우리 새 포인트:</b> ' + esc(ins.ourGap) + '</div>' : '';
              return '<div style="border-left:2px solid rgba(253,230,138,0.45);padding-left:7px">' +
                '<div>' + tsBadge + '<b>' + (idx + 1) + '. ' + esc(ins.title || '') + '</b></div>' +
                (ins.detail ? '<div style="color:#cbd5e1;margin-top:1px">' + esc(ins.detail) + '</div>' : '') +
                gapHtml +
              '</div>';
            }).join('') +
          '</div>' +
        '</details>' : '';
        return '<div class="drawer-item-card">' +
          '<div class="drawer-item-head">' +
            '<div class="drawer-item-title">' + esc(kindBadge(it.inputKind) + ' · ' + (it.title || it.source || it.id)) + '</div>' +
            '<span class="tag-chip drawer-item-id">' + esc(it.id) + '</span>' +
          '</div>' +
          (it.intent ? '<div style="font-size:11.5px;color:var(--text-normal);margin-top:4px;overflow-wrap:anywhere">의도: ' + esc(it.intent) + '</div>' : '') +
          '<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:6px">' +
            cats.map((c) => '<span class="tag-chip" style="font-size:10px;padding:1px 6px;background:rgba(56,189,248,0.14);color:#7dd3fc">' + esc(c) + '</span>').join('') +
            (Array.isArray(it.targetStages) ? it.targetStages : []).map((st) => '<span class="tag-chip" style="font-size:10px;padding:1px 6px;background:rgba(167,139,250,0.15);color:#c4b5fd">' + esc(st) + '</span>').join('') +
            statusChip +
            (isRequested ? '<span class="tag-chip" style="font-size:10px;padding:1px 6px;background:rgba(56,189,248,0.22);color:#7dd3fc;font-weight:700">📌 분석 요청됨</span>' : '') +
            (it.externalDraft === true ? '<span class="tag-chip" style="font-size:10px;padding:1px 6px;background:rgba(251,191,36,0.22);color:#fde68a;font-weight:700">📝 외부 AI 초안(팩트체크 전)</span>' : (it.factCheckedAt ? '<span class="tag-chip" style="font-size:10px;padding:1px 6px;background:rgba(34,197,94,0.2);color:#86efac">✅ 팩트체크 완료</span>' : '')) +
            (it.capturePending === true ? '<span class="tag-chip" style="font-size:10px;padding:1px 6px;background:rgba(56,189,248,0.18);color:#7dd3fc">📸 시점 ' + ((an?.capturePoints || []).length) + '곳 지정됨 · 그림 캡처 대기</span>' : '') +
            verdictChip +
            lockChip +
            hiddenChip +
            (reinf.length ? '<span class="tag-chip" style="font-size:10px;padding:1px 6px;background:rgba(192,132,252,0.18);color:#e9d5ff">사례 보강 +' + reinf.length + '</span>' : '') +
            (it.scrapeBlocked ? '<span class="tag-chip" style="font-size:10px;padding:1px 6px;background:rgba(248,113,113,0.16);color:#fca5a5">직접 붙여넣기 필요</span>' : '') +
            (it.imageFetchFailed ? '<span class="tag-chip" style="font-size:10px;padding:1px 6px;background:rgba(248,113,113,0.16);color:#fca5a5">이미지 저장 실패</span>' : '') +
          '</div>' +
          imagePreviewHtml +
          framesStripHtml +
          anDetails +
          fullInsHtml +
          actionBtnsHtml +
          editPanelHtml +
          importPanelHtml +
          capturePanelHtml +
          (thumb ? '<div class="drawer-item-path">그림 경로: ' + esc(thumb) + '</div>' : '') +
        '</div>';
      }).join('') : '<div class="card-subtext">아직 저장된 지식 자료가 없습니다. 위에서 유형을 고르고 링크나 글을 넣어 보세요.</div>') +
      '</div>' +
      ((() => {
        const visibleIdx = sourceIndex.filter((s) => !s.hidden);
        const hiddenIdx = sourceIndex.filter((s) => s.hidden);
        const baseIdx = gDrawerShowHiddenIndex ? sourceIndex : visibleIdx;
        const matchesSourceIndex = (s) => {
          const cats = Array.isArray(s.categories) ? s.categories : [];
          if (gDrawerCatFilter !== 'ALL' && !cats.includes(gDrawerCatFilter)) return false;
          if (!qNorm) return true;
          const hay = [
            s.title, s.note, s.path,
            cats.join(' '),
            (Array.isArray(s.tags) ? s.tags : []).join(' '),
            (Array.isArray(s.stages) ? s.stages : []).join(' '),
          ].filter(Boolean).join(' ').toLowerCase();
          return hay.includes(qNorm);
        };
        const shownIdx = baseIdx.filter(matchesSourceIndex);
        const filterActive = Boolean(qNorm || gDrawerCatFilter !== 'ALL');
        const autoOpen = filterActive && shownIdx.length > 0;
        if (!sourceIndex.length) return '';
        return '<details id="drawer-source-index-details"' + (autoOpen ? ' open' : '') + ' style="margin-top:12px;border-top:1px solid var(--border-subtle);padding-top:10px">' +
          '<summary style="cursor:pointer;font-size:12px;font-weight:700;color:#94a3b8">📚 연결된 기존 위키·외부 참고자료 색인 (' + (filterActive ? '일치 ' + shownIdx.length + ' / ' + visibleIdx.length : visibleIdx.length) + '건 · 원문 복사 없음 · 클릭 열람' + (hiddenIdx.length ? ' · 숨김 ' + hiddenIdx.length + '건' : '') + ')</summary>' +
          (hiddenIdx.length
            ? '<div style="margin-top:6px;display:flex;justify-content:flex-end"><button type="button" id="btn-drawer-toggle-hidden-index" class="btn btn-sm" style="font-size:11px;padding:3px 9px;' + (gDrawerShowHiddenIndex ? 'background:#475569;color:#f8fafc;font-weight:700;' : 'background:rgba(148,163,184,0.14);color:#cbd5e1;') + '">' + (gDrawerShowHiddenIndex ? '🙈 숨긴 색인 접기' : '🙈 숨긴 색인 보기 (' + hiddenIdx.length + '건)') + '</button></div>'
            : '') +
          (shownIdx.length ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:8px;margin-top:8px">' +
            shownIdx.map((s) => {
              const btnLabel = s.entryKind === 'folder' ? '📂 목록 보기' : (s.entryKind === 'image' ? '🖼️ 미리보기' : '📖 열어 보기');
              const tagList = [...new Set([...(Array.isArray(s.tags) ? s.tags : []), ...(Array.isArray(s.categories) ? s.categories : [])])];
              return '<div class="drawer-item-card" style="padding:8px 10px;' + (s.hidden ? 'opacity:0.65;border-style:dashed;' : '') + '">' +
                '<div class="drawer-item-head">' +
                  '<div class="drawer-item-title" style="font-size:12px">' + esc((s.kind === 'wiki' ? '📖 위키' : '📎 외부 참고') + ' · ' + s.title) + (s.hidden ? ' <span class="tag-chip" style="font-size:10px;padding:1px 5px">숨김</span>' : '') + '</div>' +
                  '<span class="tag-chip drawer-item-id">' + esc((s.stages || []).join('/')) + '</span>' +
                '</div>' +
                (s.note ? '<div class="drawer-index-note" style="margin-top:4px;font-size:11.5px;color:#cbd5e1;line-height:1.45">' + esc(s.note) + '</div>' : '') +
                (tagList.length ? '<div style="display:flex;gap:4px;flex-wrap:wrap;margin-top:5px">' + tagList.map((t) => '<span class="tag-chip" style="font-size:10px;padding:1px 6px;background:rgba(56,189,248,0.12);color:#7dd3fc">' + esc(t) + '</span>').join('') + '</div>' : '') +
                '<div class="drawer-item-path" style="margin-top:4px">' + esc(s.path) + (s.exists === false ? ' (이 PC에 없음)' : '') + '</div>' +
                '<div style="margin-top:6px;display:flex;justify-content:flex-end;gap:6px;flex-wrap:wrap">' +
                  (s.exists === false
                    ? '<span class="tag-chip" style="opacity:0.6">이 PC에 없음</span>'
                    : '<button type="button" class="btn-drawer-index-open" data-id="' + esc(s.id) + '" style="padding:4px 10px;border-radius:6px;border:1px solid rgba(56,189,248,0.45);background:rgba(56,189,248,0.12);color:#7dd3fc;font-size:11px;font-weight:700;cursor:pointer">' + btnLabel + '</button>') +
                  (s.hidden
                    ? '<button type="button" class="btn-drawer-index-unhide" data-id="' + esc(s.id) + '" style="padding:4px 9px;border-radius:6px;border:1px solid rgba(34,197,94,0.45);background:rgba(34,197,94,0.14);color:#86efac;font-size:11px;font-weight:700;cursor:pointer">👁️ 숨김 해제</button>'
                    : '<button type="button" class="btn-drawer-index-delete" data-id="' + esc(s.id) + '" style="padding:4px 9px;border-radius:6px;border:1px solid rgba(248,113,113,0.45);background:rgba(248,113,113,0.14);color:#fca5a5;font-size:11px;font-weight:700;cursor:pointer">🗑️ 삭제</button>') +
                '</div>' +
              '</div>';
            }).join('') +
          '</div>' : '<div class="card-subtext" style="margin-top:8px">현재 검색어·분류와 일치하는 위키·참고자료가 없습니다.</div>') +
        '</details>';
      })()) +
      '<div id="drawer-index-modal" style="display:none;position:fixed;inset:0;z-index:9999;background:rgba(2,6,23,0.78);align-items:center;justify-content:center;padding:18px">' +
        '<div id="drawer-index-dialog" style="width:min(900px,96vw);max-height:88vh;overflow:auto;background:#0f172a;border:1px solid rgba(148,163,184,0.35);border-radius:14px;padding:18px 20px;box-shadow:0 24px 60px rgba(0,0,0,0.6);color:#e2e8f0">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;border-bottom:1px solid rgba(148,163,184,0.2);padding-bottom:10px;margin-bottom:12px">' +
            '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
              '<button type="button" id="drawer-index-back" style="display:none;padding:4px 10px;border-radius:6px;border:1px solid rgba(148,163,184,0.35);background:rgba(148,163,184,0.12);color:#cbd5e1;font-size:12px;cursor:pointer">← 폴더 목록으로</button>' +
              '<div id="drawer-index-modal-title" style="font-size:15px;font-weight:800;color:#f8fafc"></div>' +
            '</div>' +
            '<button type="button" id="drawer-index-close" style="padding:5px 12px;border-radius:8px;border:1px solid rgba(148,163,184,0.35);background:rgba(15,23,42,0.8);color:#e2e8f0;font-size:12px;font-weight:700;cursor:pointer">닫기 ✕</button>' +
          '</div>' +
          '<div id="drawer-index-modal-body" style="font-size:13px;line-height:1.65"></div>' +
        '</div>' +
      '</div>' +
    '</div>' +
  '</div>';
}

// 지식서랍 전용 탭(tab-knowledge-drawer)의 입력·버튼·필터 이벤트를 연결한다.
function bindDesignDrawerEvents() {
  const syncDrawerDrafts = () => {
    const s = document.getElementById('drawer-source-input');
    const m = document.getElementById('drawer-intent-input');
    const p = document.getElementById('drawer-paste-input');
    const ts = document.getElementById('drawer-timestamps-input');
    const ni = document.getElementById('drawer-new-intent-input');
    if (s) gDrawerSourceDraft = s.value;
    if (m) gDrawerMemoDraft = m.value;
    if (p) gDrawerPasteDraft = p.value;
    if (ts) gDrawerTimestampsDraft = ts.value;
    if (ni) gDrawerNewIntentDraft = ni.value;
  };
  const clearFieldErrors = () => {
    ['drawer-source-input', 'drawer-intent-input', 'drawer-paste-input', 'drawer-new-intent-input'].forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.style.borderColor = '';
      el.classList.remove('drawer-field-error');
    });
  };
  const searchInput = document.getElementById('drawer-search-input');
  if (searchInput) {
    const applySearch = () => {
      syncDrawerDrafts();
      const pos = searchInput.selectionStart;
      gDrawerSearchQuery = searchInput.value || '';
      renderCurrentTab();
      const nextInput = document.getElementById('drawer-search-input');
      if (nextInput) {
        nextInput.focus();
        if (typeof pos === 'number') {
          try { nextInput.setSelectionRange(pos, pos); } catch {}
        }
      }
    };
    searchInput.addEventListener('compositionstart', () => { gDrawerComposing = true; });
    searchInput.addEventListener('compositionend', () => { gDrawerComposing = false; applySearch(); });
    searchInput.oninput = () => { if (!gDrawerComposing) applySearch(); };
  }
  const clearSearchBtn = document.getElementById('btn-drawer-search-clear');
  if (clearSearchBtn) {
    clearSearchBtn.onclick = () => {
      syncDrawerDrafts();
      gDrawerSearchQuery = '';
      gDrawerCatFilter = 'ALL';
      renderCurrentTab();
    };
  }
  document.querySelectorAll('.btn-drawer-cat').forEach((btn) => {
    btn.onclick = () => {
      syncDrawerDrafts();
      gDrawerCatFilter = btn.dataset.cat || 'ALL';
      renderCurrentTab();
    };
  });
  document.querySelectorAll('.btn-drawer-kind').forEach((btn) => {
    btn.onclick = () => {
      syncDrawerDrafts();
      gDrawerInputKind = btn.dataset.kind || 'video';
      gDrawerInputKindManual = true;
      renderCurrentTab();
    };
  });
  document.querySelectorAll('.btn-drawer-intent').forEach((btn) => {
    btn.onclick = () => {
      syncDrawerDrafts();
      const t = btn.dataset.intent || '';
      if (!t) return;
      if (gDrawerIntentTags.includes(t)) gDrawerIntentTags = gDrawerIntentTags.filter((x) => x !== t);
      else gDrawerIntentTags = [...gDrawerIntentTags, t];
      renderCurrentTab();
    };
  });
  const imgFileEl = document.getElementById('drawer-image-file');
  const clearImgBtn = document.getElementById('btn-drawer-clear-image');
  const resetImageSelection = () => {
    gDrawerImageDataUrl = '';
    gDrawerImageName = '';
    gDrawerImageReading = false;
    if (imgFileEl) imgFileEl.value = '';
    const nmEl = document.getElementById('drawer-image-name');
    if (nmEl) nmEl.textContent = '이미지 링크 대신 PC 이미지 파일을 올릴 수도 있습니다';
    if (clearImgBtn) clearImgBtn.style.display = 'none';
  };
  if (clearImgBtn) clearImgBtn.onclick = resetImageSelection;
  if (imgFileEl) {
    imgFileEl.onchange = () => {
      const f = imgFileEl.files && imgFileEl.files[0];
      if (!f) { resetImageSelection(); return; }
      if (f.size > 10 * 1024 * 1024) {
        resetImageSelection();
        setDrawerStatus('warn', '⚠️ 이미지 파일은 10MB 이하만 올릴 수 있습니다.');
        return;
      }
      gDrawerImageReading = true;
      const reader = new FileReader();
      reader.onload = () => {
        gDrawerImageReading = false;
        gDrawerImageDataUrl = String(reader.result || '');
        gDrawerImageName = f.name || 'image';
        const nmEl = document.getElementById('drawer-image-name');
        if (nmEl) nmEl.textContent = '선택됨: ' + gDrawerImageName;
        if (clearImgBtn) clearImgBtn.style.display = 'inline-flex';
      };
      reader.onerror = () => {
        resetImageSelection();
        setDrawerStatus('error', '❌ 이미지 파일을 읽지 못했습니다.');
      };
      reader.readAsDataURL(f);
    };
  }
  const drawerSourceEl = document.getElementById('drawer-source-input');
  const drawerIntentEl = document.getElementById('drawer-intent-input');
  const drawerPasteEl = document.getElementById('drawer-paste-input');
  const drawerTsEl = document.getElementById('drawer-timestamps-input');
  const drawerPreviewEl = document.getElementById('drawer-cat-preview');
  const refreshPasteHint = () => {
    const row = document.getElementById('drawer-paste-hint-row');
    const badge = document.getElementById('drawer-paste-detect-badge');
    const chk = document.getElementById('drawer-paste-extract-chk');
    if (!row || !badge) return;
    const txt = drawerPasteEl ? drawerPasteEl.value : gDrawerPasteDraft;
    const src = drawerSourceEl ? drawerSourceEl.value.trim() : gDrawerSourceDraft.trim();
    const isGem = /\\[\\s*핵심\\s*원리/i.test(txt) && /\\[\\s*(?:우리\\s*식\\s*적용|가져올\\s*기법|캡처\\s*시점|버릴\\s*점|두고\\s*올\\s*것)/i.test(txt);
    const hasVideoUrl = /(?:youtube\\.com\\/|youtu\\.be\\/|vimeo\\.com\\/|tiktok\\.com\\/|shorts\\/)/i.test(src + ' ' + txt);
    const hasTs = /(?:^|\\n)\\s*(?:[-*•·]\\s*)?(?:\\[\\s*(?:정지|모션|스타일|전환)\\s*\\]\\s*)?\\[?\\d{1,2}:\\d{2}/m.test(txt);
    if (isGem) {
      row.style.display = 'flex';
      badge.textContent = '✨ 제미나이 Gem 양식 감지됨 — [서랍에 넣기] 1번으로 카드 등록·안전선 검사' + (hasVideoUrl && hasTs ? '·프레임 추출까지 자동 처리' : '');
      if (chk && !chk.dataset.userTouched) { chk.checked = true; gDrawerPasteExtractFrames = true; }
    } else if (hasVideoUrl && hasTs) {
      row.style.display = 'flex';
      badge.textContent = '⏱️ 영상 주소와 타임스탬프가 함께 감지되었습니다 (기본 꺼짐 — 필요할 때만 켜세요)';
      if (chk && !chk.dataset.userTouched) { chk.checked = false; gDrawerPasteExtractFrames = false; }
    } else {
      row.style.display = 'none';
      if (chk && !chk.dataset.userTouched) { chk.checked = false; gDrawerPasteExtractFrames = false; }
    }
  };
  const pasteExtractChk = document.getElementById('drawer-paste-extract-chk');
  if (pasteExtractChk) {
    pasteExtractChk.onchange = () => {
      pasteExtractChk.dataset.userTouched = '1';
      gDrawerPasteExtractFrames = pasteExtractChk.checked;
    };
  }
  const refreshPreview = () => {
    if (drawerIntentEl) gDrawerMemoDraft = drawerIntentEl.value;
    if (!drawerPreviewEl) return;
    const memo = drawerIntentEl ? drawerIntentEl.value.trim() : '';
    const parts = [...gDrawerIntentTags, ...(memo ? [memo] : [])];
    drawerPreviewEl.textContent = parts.length ? '선택된 의도: ' + parts.join(' · ') : '선택된 의도: 버튼을 누르거나 메모를 적어 주세요';
  };
  if (drawerIntentEl) drawerIntentEl.oninput = refreshPreview;
  if (drawerPasteEl) drawerPasteEl.oninput = () => { gDrawerPasteDraft = drawerPasteEl.value; refreshPasteHint(); };
  if (drawerTsEl) drawerTsEl.oninput = () => { gDrawerTimestampsDraft = drawerTsEl.value; };
  document.querySelectorAll('.btn-drawer-cap-mode').forEach((btn) => {
    btn.onclick = () => {
      syncDrawerDrafts();
      gDrawerCaptureMode = btn.dataset.mode || 'auto';
      renderCurrentTab();
    };
  });
  refreshPasteHint();
  const autoPlaceholders = {
    video: '유튜브·영상 링크 또는 PC 파일 경로',
    image: '이미지 링크 입력 또는 아래 파일 선택',
    web: '블로그·웹사이트 주소(http:// 또는 https://)',
    paste: '출처 링크·메모 (선택 — 제목은 아래 본문 첫 줄에서 자동 추출)',
  };
  if (drawerSourceEl) {
    drawerSourceEl.oninput = () => {
      gDrawerSourceDraft = drawerSourceEl.value;
      if (gDrawerInputKindManual || gDrawerInputKind === 'paste' || (gDrawerInputKind === 'image' && gDrawerImageDataUrl)) return;
      const v = drawerSourceEl.value.trim();
      if (/^https?:\\/\\//i.test(v)) {
        if (/(?:\\.(png|jpe?g|webp|gif|avif|svg)(?:[?#].*)?$|[?&]format=(?:png|jpe?g|webp|gif|avif)(?:&|$)|^https?:\\/\\/(?:pin\\.it\\/|(?:[a-z0-9-]+\\.)?pinterest\\.[a-z.]+\\/pin\\/))/i.test(v)) gDrawerInputKind = 'image';
        else if (/(?:youtube\\.com\\/|youtu\\.be\\/|vimeo\\.com\\/|tiktok\\.com\\/|shorts\\/)/i.test(v)) gDrawerInputKind = 'video';
        else gDrawerInputKind = 'web';
        document.querySelectorAll('.btn-drawer-kind').forEach((b) => {
          const active = b.dataset.kind === gDrawerInputKind;
          b.style.background = active ? 'var(--accent-cyan)' : '';
          b.style.color = active ? '#030712' : '';
          b.style.fontWeight = active ? '700' : '';
        });
        drawerSourceEl.placeholder = autoPlaceholders[gDrawerInputKind] || autoPlaceholders.video;
        if (drawerPasteEl) {
          drawerPasteEl.placeholder = gDrawerInputKind === 'paste'
            ? '글·강의 본문을 그대로 붙여넣어 주세요'
            : '네이버 블로그처럼 링크 읽기가 막힌 사이트면 여기에 본문을 붙여넣어도 됩니다';
        }
        const imgWrap = document.getElementById('drawer-image-wrap');
        const pasteWrap = document.getElementById('drawer-paste-wrap');
        const videoTsWrap = document.getElementById('drawer-video-ts-wrap');
        if (imgWrap) imgWrap.style.display = gDrawerInputKind === 'image' ? 'flex' : 'none';
        if (pasteWrap) pasteWrap.style.display = (gDrawerInputKind === 'paste' || gDrawerInputKind === 'web') ? 'block' : 'none';
        if (videoTsWrap) videoTsWrap.style.display = gDrawerInputKind === 'video' ? 'block' : 'none';
      }
      refreshPasteHint();
    };
  }
  const drawerAddBtn = document.getElementById('btn-drawer-add');
  // 눌렀을 때 결과가 눈에 띄게(2026-12-07 대표님 bug-20261207-2: "클릭해봤는데 아무 변화가 없었다" — 안내가 흐린 회색 작은 글씨라 안 보였다).
  // 빈 칸은 빨간 테두리로 짚고, 넣는 중·실패·성공을 색 있는 큰 글씨로 버튼 아래에 보인다. 성공 글은 화면을 다시 그린 뒤에도 남긴다.
  const setDrawerStatus = (kind, text) => {
    const el = document.getElementById('drawer-add-status');
    if (!el) return;
    const colors = {warn: '#fbbf24', busy: '#22d3ee', error: '#f87171', ok: '#4ade80'};
    el.textContent = text;
    el.style.cssText = 'color:' + (colors[kind] || 'inherit') + ';font-size:13.5px;font-weight:700';
  };
  const addIntentBtn = document.getElementById('btn-drawer-add-intent');
  const newIntentEl = document.getElementById('drawer-new-intent-input');
  if (newIntentEl) newIntentEl.oninput = () => { gDrawerNewIntentDraft = newIntentEl.value; };
  const submitNewIntent = async () => {
    clearFieldErrors();
    const label = newIntentEl ? newIntentEl.value.trim() : '';
    if (!label) {
      if (newIntentEl) {
        newIntentEl.style.borderColor = '#f87171';
        newIntentEl.classList.add('drawer-field-error');
        newIntentEl.focus();
      }
      setDrawerStatus('warn', '⚠️ 추가할 새 의도 버튼 이름을 적어 주세요.');
      return;
    }
    if (addIntentBtn && addIntentBtn.disabled) return;
    if (addIntentBtn) addIntentBtn.disabled = true;
    try {
      const res = await fetch('/api/design-drawer/intent', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({action: 'add', label}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || '추가 실패');
      if (!gDesignDrawer) gDesignDrawer = {items: [], customIntents: []};
      gDesignDrawer.customIntents = data.customIntents || [];
      if (!gDrawerIntentTags.includes(label)) gDrawerIntentTags = [...gDrawerIntentTags, label];
      gDrawerNewIntentDraft = '';
      syncDrawerDrafts();
      renderCurrentTab();
      setDrawerStatus('ok', '✅ 새 의도 버튼을 추가했습니다: ' + label);
    } catch (err) {
      setDrawerStatus('error', '❌ ' + err.message);
      if (addIntentBtn) addIntentBtn.disabled = false;
    }
  };
  if (addIntentBtn) addIntentBtn.onclick = submitNewIntent;
  if (newIntentEl) newIntentEl.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); submitNewIntent(); } };
  document.querySelectorAll('.btn-drawer-del-intent').forEach((btn) => {
    btn.onclick = async () => {
      const label = btn.dataset.intent || '';
      if (!label || btn.disabled) return;
      btn.disabled = true;
      try {
        const res = await fetch('/api/design-drawer/intent', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({action: 'remove', label}),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || '삭제 실패');
        if (!gDesignDrawer) gDesignDrawer = {items: [], customIntents: []};
        gDesignDrawer.customIntents = data.customIntents || [];
        gDrawerIntentTags = gDrawerIntentTags.filter((x) => x !== label);
        syncDrawerDrafts();
        renderCurrentTab();
        setDrawerStatus('ok', '🗑️ 의도 버튼을 지웠습니다: ' + label);
      } catch (err) {
        setDrawerStatus('error', '❌ ' + err.message);
        btn.disabled = false;
      }
    };
  });
  if (drawerAddBtn) {
    drawerAddBtn.onclick = async () => {
      clearFieldErrors();
      if (gDrawerImageReading) {
        setDrawerStatus('warn', '⚠️ 이미지 파일을 읽는 중입니다. 잠시만 기다려 주세요.');
        return;
      }
      const srcEl = document.getElementById('drawer-source-input');
      const intEl = document.getElementById('drawer-intent-input');
      const pasteEl = document.getElementById('drawer-paste-input');
      const tsEl = document.getElementById('drawer-timestamps-input');
      const source = srcEl ? srcEl.value.trim() : '';
      const memo = intEl ? intEl.value.trim() : '';
      const pastedText = pasteEl ? pasteEl.value.trim() : '';
      const timestampsText = tsEl ? tsEl.value.trim() : '';
      const looksGem = /\\[\\s*핵심\\s*원리/i.test(pastedText + '\\n' + timestampsText) && /\\[\\s*(?:우리\\s*식\\s*적용|가져올\\s*기법|캡처\\s*시점|버릴\\s*점|두고\\s*올\\s*것)/i.test(pastedText + '\\n' + timestampsText);
      const hasSource = gDrawerInputKind === 'paste'
        ? Boolean(pastedText)
        : (gDrawerInputKind === 'image' ? Boolean(source || gDrawerImageDataUrl) : Boolean(source || looksGem));
      const hasIntent = gDrawerIntentTags.length > 0 || Boolean(memo) || looksGem;
      if (!hasSource || !hasIntent) {
        if (!hasSource) {
          if (gDrawerInputKind === 'paste' && pasteEl) {
            pasteEl.style.borderColor = '#f87171';
            pasteEl.classList.add('drawer-field-error');
          } else if (srcEl) {
            srcEl.style.borderColor = '#f87171';
            srcEl.classList.add('drawer-field-error');
          }
        }
        if (!hasIntent && intEl) {
          intEl.style.borderColor = '#f87171';
          intEl.classList.add('drawer-field-error');
        }
        let msg = '';
        if (!hasSource && !hasIntent) {
          msg = gDrawerInputKind === 'paste'
            ? '⚠️ 본문 내용과 의도 버튼 또는 메모를 채워 주세요(빨간 테두리 칸).'
            : '⚠️ 주소(또는 파일)와 의도 버튼 또는 메모를 채워 주세요(빨간 테두리 칸).';
        } else if (!hasSource) {
          msg = gDrawerInputKind === 'paste'
            ? '⚠️ 본문 내용을 채워 주세요(빨간 테두리 칸).'
            : '⚠️ 주소(또는 파일)를 채워 주세요(빨간 테두리 칸).';
        } else {
          msg = '⚠️ 의도 버튼 또는 메모를 채워 주세요(빨간 테두리 칸).';
        }
        setDrawerStatus('warn', msg);
        const first = !hasSource ? (gDrawerInputKind === 'paste' ? pasteEl : srcEl) : intEl;
        if (first) first.focus();
        return;
      }
      const willExtract = Boolean((gDrawerInputKind === 'video' && timestampsText) || (gDrawerInputKind === 'paste' && (looksGem ? gDrawerPasteExtractFrames !== false : gDrawerPasteExtractFrames)));
      drawerAddBtn.disabled = true;
      const btnLabel = drawerAddBtn.textContent;
      drawerAddBtn.textContent = willExtract ? '저장·추출 중…' : '넣는 중…';
      setDrawerStatus('busy', willExtract ? '⏳ 카드 저장 및 오디오 제외 시점 프레임 추출 중입니다(영상 길이에 따라 수 초~수십 초)…' : '⏳ 지식서랍에 저장하는 중입니다(약 1~3초)…');
      try {
        const res = await fetch('/api/design-drawer/add', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            inputKind: gDrawerInputKind,
            source,
            pastedText,
            timestampsText: gDrawerInputKind === 'video' ? timestampsText : '',
            captureMode: gDrawerCaptureMode,
            extractFrames: gDrawerInputKind === 'paste' ? gDrawerPasteExtractFrames : true,
            intentTags: gDrawerIntentTags,
            memo,
            imageDataUrl: gDrawerInputKind === 'image' ? gDrawerImageDataUrl : '',
            imageName: gDrawerInputKind === 'image' ? gDrawerImageName : '',
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || '추가 실패');
        const drRes = await fetch('/api/design-drawer');
        if (drRes.ok) gDesignDrawer = await drRes.json();
        if (srcEl) srcEl.value = '';
        if (intEl) intEl.value = '';
        if (pasteEl) pasteEl.value = '';
        if (tsEl) tsEl.value = '';
        gDrawerIntentTags = [];
        gDrawerImageDataUrl = '';
        gDrawerImageName = '';
        gDrawerImageReading = false;
        gDrawerSourceDraft = '';
        gDrawerMemoDraft = '';
        gDrawerPasteDraft = '';
        gDrawerTimestampsDraft = '';
        gDrawerPasteExtractFrames = false;
        gDrawerInputKindManual = false;
        const it = data.item || {};
        const itemCats = Array.isArray(it.categories) && it.categories.length ? it.categories : ['기타'];
        if (gDrawerCatFilter !== 'ALL' && !itemCats.includes(gDrawerCatFilter)) gDrawerCatFilter = 'ALL';
        renderCurrentTab();
        const extraParts = [];
        if (data.importedExternal) extraParts.push('외부 AI 초안 자동 등록');
        if (Number(data.totalFrames) > 0) extraParts.push('프레임 ' + data.totalFrames + '장 추출 완료');
        if (Array.isArray(data.addedCustomTags) && data.addedCustomTags.length) extraParts.push('✨ 새 태그(' + data.addedCustomTags.join(', ') + ') 3줄 자동 추가 — 제미나이 스킬 지침에도 반영하려면 상단 [📋 제미나이 고정 프롬프트 복사]로 1번 덮어쓰기');
        if (it.mergedDuplicate) extraParts.push('기존 카드에 합침');
        if (it.scrapeBlocked) extraParts.push('웹 수집 막힘(본문 붙여넣기 권장)');
        if (it.imageFetchFailed) extraParts.push('이미지 주소 내려받기 실패');
        const extra = extraParts.length ? ' · ' + extraParts.join(' · ') : '';
        if (data.captureWarning) {
          setDrawerStatus('warn', '✅ 카드 저장 완료(' + (it.title || it.id || '') + extra + ') · ⚠️ ' + data.captureWarning);
        } else {
          setDrawerStatus('ok', '✅ 서랍에 넣었습니다: ' + (it.title || it.id || '') + ' · ' + ((it.categories || []).join(', ') || '기타') + extra + ' (아래 목록 맨 앞)');
        }
      } catch (err) {
        setDrawerStatus('error', '❌ 넣지 못했습니다: ' + err.message);
        drawerAddBtn.disabled = false;
        drawerAddBtn.textContent = btnLabel;
      }
    };
  }
  const toggleHiddenBtn = document.getElementById('btn-drawer-toggle-hidden');
  if (toggleHiddenBtn) {
    toggleHiddenBtn.onclick = () => {
      gDrawerShowHidden = !gDrawerShowHidden;
      renderCurrentTab();
    };
  }
  document.querySelectorAll('.btn-drawer-delete').forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.dataset.id || '';
      if (!id || btn.disabled) return;
      if (!confirm('이 서랍 자료를 완전히 삭제할까요? (컴퓨터 원래 파일은 지워지지 않습니다)')) return;
      btn.disabled = true;
      try {
        const res = await fetch('/api/design-drawer/delete', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({id}),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || '삭제 실패');
        const drRes = await fetch('/api/design-drawer');
        if (drRes.ok) gDesignDrawer = await drRes.json();
        renderCurrentTab();
        setDrawerStatus('ok', '🗑️ 서랍 자료를 삭제했습니다: ' + id);
      } catch (err) {
        setDrawerStatus('error', '❌ ' + err.message);
        btn.disabled = false;
      }
    };
  });
  const toggleCardHidden = async (btn, hidden) => {
    const id = btn.dataset.id || '';
    if (!id || btn.disabled) return;
    btn.disabled = true;
    try {
      const res = await fetch('/api/design-drawer/hide', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({id, hidden}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || '상태 변경 실패');
      const drRes = await fetch('/api/design-drawer');
      if (drRes.ok) gDesignDrawer = await drRes.json();
      renderCurrentTab();
      setDrawerStatus('ok', hidden ? '🙈 카드를 숨겼습니다(성적 추적은 계속됩니다): ' + id : '👁️ 카드 숨김을 풀었습니다: ' + id);
    } catch (err) {
      setDrawerStatus('error', '❌ ' + err.message);
      btn.disabled = false;
    }
  };
  document.querySelectorAll('.btn-drawer-hide').forEach((btn) => { btn.onclick = () => toggleCardHidden(btn, true); });
  document.querySelectorAll('.btn-drawer-unhide').forEach((btn) => { btn.onclick = () => toggleCardHidden(btn, false); });

  const drawerQueueCap = Number(gDesignDrawer?.queueBatchSize) || 3;
  const currentRequestedIds = (Array.isArray(gDesignDrawer?.items) ? gDesignDrawer.items : [])
    .filter((it) => it.hidden !== true && Boolean(it.analysisRequestedAt))
    .map((it) => it.id);
  document.querySelectorAll('.chk-drawer-select').forEach((chk) => {
    chk.onchange = () => {
      const id = chk.dataset.id || '';
      if (!id) return;
      if (chk.checked) {
        if (!gDrawerSelectedIds.includes(id)) {
          if (currentRequestedIds.length + gDrawerSelectedIds.length >= drawerQueueCap) {
            chk.checked = false;
            setDrawerStatus('error', '⚠️ 한 번에 최대 ' + drawerQueueCap + '건까지만 선택할 수 있습니다(토큰 절약).');
            return;
          }
          gDrawerSelectedIds = [...gDrawerSelectedIds, id];
        }
      } else {
        gDrawerSelectedIds = gDrawerSelectedIds.filter((x) => x !== id);
      }
      renderCurrentTab();
    };
  });
  const submitAnalysisRequest = async (ids, cancel, btn) => {
    if (!ids.length || (btn && btn.disabled)) return;
    if (btn) btn.disabled = true;
    try {
      const res = await fetch('/api/design-drawer/request-analysis', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({ids, cancel}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || '요청 처리 실패');
      if (!cancel) gDrawerSelectedIds = [];
      const drRes = await fetch('/api/design-drawer');
      if (drRes.ok) gDesignDrawer = await drRes.json();
      renderCurrentTab();
      setDrawerStatus('ok', cancel
        ? '✖ 지식서랍 분석 요청을 취소했습니다 (' + ids.length + '건).'
        : '📌 선택한 ' + ids.length + '건의 우선 분석을 요청했습니다. 다음 대화에서 AI가 바로 확인합니다.');
    } catch (err) {
      setDrawerStatus('error', '❌ ' + err.message);
      if (btn) btn.disabled = false;
    }
  };
  const reqAnalysisBtn = document.getElementById('btn-drawer-request-analysis');
  if (reqAnalysisBtn) {
    reqAnalysisBtn.onclick = () => submitAnalysisRequest([...gDrawerSelectedIds], false, reqAnalysisBtn);
  }
  const cancelAllReqBtn = document.getElementById('btn-drawer-cancel-all-requests');
  if (cancelAllReqBtn) {
    cancelAllReqBtn.onclick = () => submitAnalysisRequest([...currentRequestedIds], true, cancelAllReqBtn);
  }
  document.querySelectorAll('.btn-drawer-cancel-request').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.id || '';
      if (id) submitAnalysisRequest([id], true, btn);
    };
  });

  const indexModal = document.getElementById('drawer-index-modal');
  const indexTitleEl = document.getElementById('drawer-index-modal-title');
  const indexBodyEl = document.getElementById('drawer-index-modal-body');
  const indexCloseBtn = document.getElementById('drawer-index-close');
  const indexBackBtn = document.getElementById('drawer-index-back');
  const renderSimpleMarkdownHtml = (rawMd) => {
    const lines = String(rawMd || '').replace(/\\r\\n/g, '\\n').split('\\n');
    const out = [];
    let inList = false;
    let inTable = false;
    let inCode = false;
    const closeList = () => { if (inList) { out.push('</ul>'); inList = false; } };
    const closeTable = () => { if (inTable) { out.push('</tbody></table></div>'); inTable = false; } };
    const fmtInline = (s) => esc(s)
      .replace(/\\x60([^\\x60]+)\\x60/g, '<code style="background:rgba(148,163,184,0.16);padding:1px 5px;border-radius:4px;font-size:12px">$1</code>')
      .replace(/\\*\\*([^*]+)\\*\\*/g, '<strong style="color:#f8fafc">$1</strong>');
    for (const raw of lines) {
      const t = raw.trim();
      if (t.startsWith('\\x60\\x60\\x60')) {
        closeList(); closeTable();
        if (!inCode) { out.push('<pre style="background:#020617;padding:10px;border-radius:8px;overflow:auto;font-size:12px"><code>'); inCode = true; }
        else { out.push('</code></pre>'); inCode = false; }
        continue;
      }
      if (inCode) { out.push(esc(raw) + '\\n'); continue; }
      if (!t) { closeList(); closeTable(); continue; }
      if (t.startsWith('|') && t.endsWith('|')) {
        closeList();
        const cells = t.slice(1, -1).split('|').map((c) => c.trim());
        if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
        if (!inTable) {
          out.push('<div style="overflow:auto;margin:8px 0"><table style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr>' + cells.map((c) => '<th style="text-align:left;padding:6px 8px;border:1px solid rgba(148,163,184,0.25);background:rgba(30,41,59,0.8)">' + fmtInline(c) + '</th>').join('') + '</tr></thead><tbody>');
          inTable = true;
        } else {
          out.push('<tr>' + cells.map((c) => '<td style="padding:6px 8px;border:1px solid rgba(148,163,184,0.2)">' + fmtInline(c) + '</td>').join('') + '</tr>');
        }
        continue;
      }
      closeTable();
      if (/^#{1,3}\\s+/.test(t)) {
        closeList();
        const lvl = t.match(/^#+/)[0].length;
        const sz = lvl === 1 ? '16px' : (lvl === 2 ? '14px' : '13px');
        out.push('<div style="font-size:' + sz + ';font-weight:800;color:#93c5fd;margin:14px 0 6px">' + fmtInline(t.replace(/^#+\\s+/, '')) + '</div>');
        continue;
      }
      if (t.startsWith('>')) {
        closeList();
        out.push('<div style="border-left:3px solid #38bdf8;padding:4px 10px;margin:6px 0;background:rgba(56,189,248,0.08);color:#cbd5e1">' + fmtInline(t.replace(/^>\\s?/, '')) + '</div>');
        continue;
      }
      if (/^[-*+]\\s+/.test(t) || /^\\d+\\.\\s+/.test(t)) {
        if (!inList) { out.push('<ul style="margin:6px 0 6px 18px;padding:0">'); inList = true; }
        out.push('<li style="margin:3px 0">' + fmtInline(t.replace(/^(?:[-*+]|\\d+\\.)\\s+/, '')) + '</li>');
        continue;
      }
      closeList();
      if (/^---+$/.test(t)) { out.push('<hr style="border:none;border-top:1px solid rgba(148,163,184,0.2);margin:10px 0">'); continue; }
      out.push('<p style="margin:6px 0">' + fmtInline(t) + '</p>');
    }
    closeList(); closeTable();
    if (inCode) out.push('</code></pre>');
    return out.join('');
  };
  const closeIndexModal = () => { if (indexModal) indexModal.style.display = 'none'; };
  const openIndexEntry = async (id, sub) => {
    if (!indexModal || !indexTitleEl || !indexBodyEl) return;
    if (indexModal.parentElement !== document.body) document.body.appendChild(indexModal);
    indexModal.style.display = 'flex';
    indexTitleEl.textContent = '불러오는 중…';
    indexBodyEl.innerHTML = '<div style="padding:20px;color:#94a3b8">자료를 읽고 있습니다…</div>';
    if (indexBackBtn) {
      indexBackBtn.style.display = sub ? 'inline-block' : 'none';
      indexBackBtn.onclick = () => openIndexEntry(id, '');
    }
    try {
      const qs = 'id=' + encodeURIComponent(id) + (sub ? '&sub=' + encodeURIComponent(sub) : '');
      const res = await fetch('/api/design-drawer/index-read?' + qs);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || '열람 실패');
      indexTitleEl.textContent = data.title || id;
      if (data.viewKind === 'image') {
        indexBodyEl.innerHTML =
          '<div style="font-size:12px;color:#94a3b8;margin-bottom:10px">' + esc(data.path || '') + (data.note ? ' · ' + esc(data.note) : '') + '</div>' +
          '<div style="text-align:center;background:#020617;border-radius:10px;padding:12px">' +
            '<img src="' + esc(data.rawUrl || '') + '" alt="' + esc(data.title || '') + '" style="max-width:100%;max-height:66vh;border-radius:8px;object-fit:contain">' +
          '</div>';
        return;
      }
      if (data.viewKind === 'folder') {
        const files = Array.isArray(data.files) ? data.files : [];
        indexBodyEl.innerHTML =
          '<div style="font-size:12px;color:#94a3b8;margin-bottom:10px">폴더: ' + esc(data.path || '') + ' · 파일 ' + files.length + '개 (클릭하면 바로 열립니다)</div>' +
          (files.length ? '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:8px">' +
            files.map((f) => '<button type="button" class="btn-drawer-index-sub" data-id="' + esc(id) + '" data-sub="' + esc(f.subPath) + '" style="text-align:left;padding:9px 11px;border-radius:8px;border:1px solid rgba(148,163,184,0.25);background:rgba(30,41,59,0.6);color:#e2e8f0;cursor:pointer">' +
              '<div style="font-size:12px;font-weight:700">' + (f.fileKind === 'image' ? '🖼️ ' : '📄 ') + esc(f.name) + '</div>' +
              '<div style="font-size:11px;color:#94a3b8;margin-top:3px">' + esc(f.subPath) + ' · ' + Math.max(1, Math.round((f.size || 0) / 1024)) + 'KB</div>' +
            '</button>').join('') +
          '</div>' : '<div style="color:#94a3b8">표시할 문서나 그림이 없습니다.</div>');
        indexBodyEl.querySelectorAll('.btn-drawer-index-sub').forEach((b) => {
          b.onclick = () => openIndexEntry(b.dataset.id || id, b.dataset.sub || '');
        });
        return;
      }
      const sum = data.summary || {};
      const sumLines = Array.isArray(sum.summaryLines) ? sum.summaryLines : [];
      const headings = Array.isArray(sum.headings) ? sum.headings : [];
      const stagesHtml = (data.stages || []).map((st) => '<span class="tag-chip" style="background:rgba(56,189,248,0.18);color:#7dd3fc">' + esc(st) + '</span>').join(' ');
      indexBodyEl.innerHTML =
        '<div style="background:rgba(56,189,248,0.08);border:1px solid rgba(56,189,248,0.3);border-radius:10px;padding:12px 14px;margin-bottom:14px">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:8px">' +
            '<div style="font-size:13px;font-weight:800;color:#7dd3fc">✨ 핵심 간추림</div>' +
            '<div>' + stagesHtml + '</div>' +
          '</div>' +
          '<ul style="margin:0 0 8px 18px;padding:0;font-size:12.5px;color:#e2e8f0">' +
            sumLines.map((l) => '<li style="margin:3px 0">' + esc(l) + '</li>').join('') +
          '</ul>' +
          (headings.length ? '<div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:6px">' + headings.map((h) => '<span class="tag-chip" style="font-size:11px">#' + esc(h) + '</span>').join('') + '</div>' : '') +
        '</div>' +
        '<div style="font-size:11px;color:#94a3b8;margin-bottom:8px">원본 경로(읽기 전용): ' + esc(data.path || '') + '</div>' +
        '<div style="border-top:1px solid rgba(148,163,184,0.2);padding-top:10px">' + renderSimpleMarkdownHtml(data.content || '') + '</div>';
    } catch (err) {
      indexTitleEl.textContent = '열람 오류';
      indexBodyEl.innerHTML = '<div style="color:#f87171;padding:12px">❌ ' + esc(err.message) + '</div>';
    }
  };
  document.querySelectorAll('.btn-drawer-index-open').forEach((btn) => {
    btn.onclick = () => openIndexEntry(btn.dataset.id || '', '');
  });
  const toggleHiddenIndexBtn = document.getElementById('btn-drawer-toggle-hidden-index');
  if (toggleHiddenIndexBtn) {
    toggleHiddenIndexBtn.onclick = () => {
      gDrawerShowHiddenIndex = !gDrawerShowHiddenIndex;
      renderCurrentTab();
      const det = document.getElementById('drawer-source-index-details');
      if (det) det.open = true;
    };
  }
  // 묶음 1: 분석 대기 카드 태그·선택 메모 수정 이벤트
  document.querySelectorAll('.btn-drawer-edit').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.id || '';
      if (!id) return;
      if (gDrawerEditingId === id) {
        gDrawerEditingId = '';
        renderCurrentTab();
        return;
      }
      const item = (gDesignDrawer?.items || []).find((x) => x.id === id);
      if (!item) return;
      gDrawerEditingId = id;
      gDrawerImportId = '';
      gDrawerEditTags = Array.isArray(item.intentTags) ? [...item.intentTags] : [];
      gDrawerEditMemo = String(item.memo || '');
      renderCurrentTab();
    };
  });
  document.querySelectorAll('.btn-drawer-edit-tag').forEach((btn) => {
    btn.onclick = () => {
      const memoEl = document.getElementById('drawer-edit-memo-input');
      if (memoEl) gDrawerEditMemo = memoEl.value;
      const t = btn.dataset.tag || '';
      if (!t) return;
      if (gDrawerEditTags.includes(t)) gDrawerEditTags = gDrawerEditTags.filter((x) => x !== t);
      else gDrawerEditTags = [...gDrawerEditTags, t];
      renderCurrentTab();
    };
  });
  document.querySelectorAll('.btn-drawer-edit-cancel').forEach((btn) => {
    btn.onclick = () => { gDrawerEditingId = ''; renderCurrentTab(); };
  });
  document.querySelectorAll('.btn-drawer-edit-save').forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.dataset.id || '';
      const memoEl = document.getElementById('drawer-edit-memo-input');
      const memo = memoEl ? memoEl.value.trim() : gDrawerEditMemo.trim();
      if (!id || btn.disabled) return;
      btn.disabled = true;
      try {
        const res = await fetch('/api/design-drawer/edit', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({id, intentTags: gDrawerEditTags, memo}),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || '수정 실패');
        const drRes = await fetch('/api/design-drawer');
        if (drRes.ok) gDesignDrawer = await drRes.json();
        gDrawerEditingId = '';
        renderCurrentTab();
        setDrawerStatus('ok', '✏️ 카드 태그·메모를 수정했습니다: ' + id);
      } catch (err) {
        setDrawerStatus('error', '❌ ' + err.message);
        btn.disabled = false;
      }
    };
  });
  // 상단 제미나이 Gem 고정 마스터 프롬프트 복사 버튼
  const copyMasterPromptBtn = document.getElementById('btn-drawer-copy-master-prompt');
  if (copyMasterPromptBtn) {
    copyMasterPromptBtn.onclick = async () => {
      if (copyMasterPromptBtn.disabled) return;
      copyMasterPromptBtn.disabled = true;
      try {
        const res = await fetch('/api/design-drawer/master-prompt');
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || '프롬프트 생성 실패');
        const promptText = String(data.prompt || '');
        let copied = false;
        if (navigator?.clipboard?.writeText) {
          try { await navigator.clipboard.writeText(promptText); copied = true; } catch {}
        }
        if (copied) {
          setDrawerStatus('ok', '📋 제미나이 고정 프롬프트를 복사했습니다(현재 1·2·3줄 태그 반영됨). 제미나이 스킬 지침에 저장해 두고 링크만 넣어 쓰세요.');
        } else if (indexModal && indexTitleEl && indexBodyEl) {
          if (indexModal.parentElement !== document.body) document.body.appendChild(indexModal);
          indexModal.style.display = 'flex';
          if (indexBackBtn) indexBackBtn.style.display = 'none';
          indexTitleEl.textContent = '📋 제미나이 고정 프롬프트 (현재 1·2·3줄 태그 반영)';
          indexBodyEl.innerHTML = '<div style="font-size:12px;color:#94a3b8;margin-bottom:8px">자동 복사가 차단되어 창으로 띄웠습니다. 전체 선택(Ctrl+A) 후 복사해 제미나이 스킬 지침에 저장해 두세요.</div><textarea readonly rows="18" style="width:100%;padding:10px;border-radius:8px;background:#020617;color:#e2e8f0;border:1px solid rgba(148,163,184,0.3);font-size:12px">' + esc(promptText) + '</textarea>';
        }
      } catch (err) {
        setDrawerStatus('error', '❌ ' + err.message);
      } finally {
        copyMasterPromptBtn.disabled = false;
      }
    };
  }
  // 묶음 2: 외부 AI 요청문 복사 · 항목형 답변 붙여넣기 · 시점 캡처 · 팩트체크 완료
  document.querySelectorAll('.btn-drawer-copy-prompt').forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.dataset.id || '';
      if (!id || btn.disabled) return;
      btn.disabled = true;
      try {
        const res = await fetch('/api/design-drawer/external-prompt?id=' + encodeURIComponent(id));
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || '요청문 생성 실패');
        const promptText = String(data.prompt || '');
        let copied = false;
        if (navigator?.clipboard?.writeText) {
          try { await navigator.clipboard.writeText(promptText); copied = true; } catch {}
        }
        if (copied) {
          setDrawerStatus('ok', '📋 외부 AI 요청문을 복사했습니다(' + id + '). 외부 AI에 붙여넣고 받은 답을 [외부 AI 답 붙이기]에 넣어 주세요.');
        } else if (indexModal && indexTitleEl && indexBodyEl) {
          if (indexModal.parentElement !== document.body) document.body.appendChild(indexModal);
          indexModal.style.display = 'flex';
          if (indexBackBtn) indexBackBtn.style.display = 'none';
          indexTitleEl.textContent = '📋 외부 AI 요청문 (' + id + ')';
          indexBodyEl.innerHTML = '<div style="font-size:12px;color:#94a3b8;margin-bottom:8px">자동 복사가 차단되어 창으로 띄웠습니다. 전체 선택(Ctrl+A) 후 복사해 외부 AI에 넣어 주세요.</div><textarea readonly rows="16" style="width:100%;padding:10px;border-radius:8px;background:#020617;color:#e2e8f0;border:1px solid rgba(148,163,184,0.3);font-size:12px">' + esc(promptText) + '</textarea>';
        }
      } catch (err) {
        setDrawerStatus('error', '❌ ' + err.message);
      } finally {
        btn.disabled = false;
      }
    };
  });
  document.querySelectorAll('.btn-drawer-open-import').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.id || '';
      if (!id) return;
      if (gDrawerImportId === id) {
        gDrawerImportId = '';
        gDrawerImportError = '';
      } else {
        gDrawerImportId = id;
        gDrawerEditingId = '';
        gDrawerCaptureId = '';
        gDrawerImportError = '';
      }
      renderCurrentTab();
    };
  });
  document.querySelectorAll('.btn-drawer-import-cancel').forEach((btn) => {
    btn.onclick = () => { gDrawerImportId = ''; gDrawerImportError = ''; renderCurrentTab(); };
  });
  const impExtChk = document.getElementById('drawer-import-extract-chk');
  if (impExtChk) impExtChk.onchange = () => { gDrawerImportExtractFrames = impExtChk.checked; };
  document.querySelectorAll('.btn-drawer-import-submit').forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.dataset.id || '';
      const ta = document.getElementById('drawer-import-textarea');
      const text = ta ? ta.value : gDrawerImportDraft;
      gDrawerImportDraft = text;
      const extChk = document.getElementById('drawer-import-extract-chk');
      const extractFrames = extChk ? extChk.checked : false;
      if (!id || btn.disabled) return;
      btn.disabled = true;
      setDrawerStatus('busy', extractFrames ? '⏳ 외부 AI 답변 저장 및 시점 프레임 추출 중입니다…' : '⏳ 외부 AI 답변을 저장하는 중입니다…');
      try {
        const res = await fetch('/api/design-drawer/import-analysis', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({id, text, extractFrames}),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || '외부 AI 답변 저장 실패');
        const drRes = await fetch('/api/design-drawer');
        if (drRes.ok) gDesignDrawer = await drRes.json();
        gDrawerImportId = '';
        gDrawerImportDraft = '';
        gDrawerImportError = '';
        renderCurrentTab();
        const frameNote = Number(data.totalFrames) > 0 ? ' · 프레임 ' + data.totalFrames + '장 추출 완료' : '';
        const newTagNote = Array.isArray(data.addedCustomTags) && data.addedCustomTags.length
          ? ' · ✨ 새 태그(' + data.addedCustomTags.join(', ') + ') 3줄 자동 추가(제미나이 스킬 지침 갱신 권장)'
          : '';
        if (data.captureWarning) {
          setDrawerStatus('warn', '📥 외부 AI 초안 저장 완료(' + id + newTagNote + ') · ⚠️ ' + data.captureWarning);
        } else {
          setDrawerStatus('ok', '📥 외부 AI 초안으로 저장했습니다(' + id + frameNote + newTagNote + '). 팩트체크 완료 전에는 무인 블로그에 자동 투입되지 않습니다.');
        }
      } catch (err) {
        gDrawerImportError = err.message;
        renderCurrentTab();
      }
    };
  });
  document.querySelectorAll('.btn-drawer-open-capture').forEach((btn) => {
    btn.onclick = () => {
      const id = btn.dataset.id || '';
      if (!id) return;
      if (gDrawerCaptureId === id) {
        gDrawerCaptureId = '';
      } else {
        gDrawerCaptureId = id;
        gDrawerEditingId = '';
        gDrawerImportId = '';
      }
      renderCurrentTab();
    };
  });
  document.querySelectorAll('.btn-drawer-panel-cap-mode').forEach((btn) => {
    btn.onclick = () => {
      const ta = document.getElementById('drawer-capture-textarea');
      if (ta) gDrawerCaptureDraft = ta.value;
      gDrawerCapturePanelMode = btn.dataset.mode || 'auto';
      renderCurrentTab();
    };
  });
  document.querySelectorAll('.btn-drawer-capture-cancel').forEach((btn) => {
    btn.onclick = () => { gDrawerCaptureId = ''; renderCurrentTab(); };
  });
  document.querySelectorAll('.btn-drawer-capture-run').forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.dataset.id || '';
      if (!id || gDrawerCaptureBusyId) return;
      const isPendingRun = btn.dataset.pending === '1';
      const ta = document.getElementById('drawer-capture-textarea');
      const rawTimestamps = isPendingRun ? '' : (ta ? ta.value.trim() : gDrawerCaptureDraft.trim());
      if (!isPendingRun && !rawTimestamps) {
        setDrawerStatus('warn', '⚠️ 추출할 타임스탬프 목록을 입력하거나 [지정된 대기 시점 바로 캡처]를 눌러 주세요.');
        return;
      }
      gDrawerCaptureDraft = ta ? ta.value : gDrawerCaptureDraft;
      gDrawerCaptureBusyId = id;
      renderCurrentTab();
      setDrawerStatus('busy', '⏳ 오디오 제외 경량 받기 및 시점 프레임 추출 중입니다(' + id + ')…');
      try {
        const res = await fetch('/api/design-drawer/capture', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({id, rawTimestamps, mode: gDrawerCapturePanelMode}),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || '시점 캡처 실패');
        const drRes = await fetch('/api/design-drawer');
        if (drRes.ok) gDesignDrawer = await drRes.json();
        gDrawerCaptureBusyId = '';
        gDrawerCaptureId = '';
        gDrawerCaptureDraft = '';
        renderCurrentTab();
        setDrawerStatus('ok', '📸 시점 캡처를 마쳤습니다(' + id + ' · ' + (data.pointCount || 0) + '곳 · ' + (data.totalFrames || 0) + '장, 원본 영상 즉시 삭제됨).');
      } catch (err) {
        gDrawerCaptureBusyId = '';
        renderCurrentTab();
        setDrawerStatus('error', '❌ ' + err.message);
      }
    };
  });
  document.querySelectorAll('.btn-drawer-confirm-fc').forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.dataset.id || '';
      if (!id || btn.disabled) return;
      if (!confirm('이 외부 AI 초안 카드의 내용·안전선 팩트체크를 마치셨나요? 완료하면 전체 단계(블로그 포함) 자동 선별에 쓰일 수 있습니다.')) return;
      btn.disabled = true;
      try {
        const res = await fetch('/api/design-drawer/confirm-factcheck', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({id}),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data?.error || '팩트체크 확정 실패');
        const drRes = await fetch('/api/design-drawer');
        if (drRes.ok) gDesignDrawer = await drRes.json();
        renderCurrentTab();
        setDrawerStatus('ok', '✅ 팩트체크 완료로 확정했습니다: ' + id);
      } catch (err) {
        setDrawerStatus('error', '❌ ' + err.message);
        btn.disabled = false;
      }
    };
  });
  // 묶음 3: 연결된 위키·외부 참고자료 색인 사전 참조 확인 및 두 갈래 안전 삭제·숨김
  const runIndexAction = async (id, action) => {
    const res = await fetch('/api/design-drawer/delete-index', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({id, action}),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data?.error || '색인 처리 실패');
    const drRes = await fetch('/api/design-drawer');
    if (drRes.ok) gDesignDrawer = await drRes.json();
    closeIndexModal();
    renderCurrentTab();
    const det = document.getElementById('drawer-source-index-details');
    if (det) det.open = true;
    const msgMap = {
      deleted: '🗑️ 색인 항목을 실제 파일·드라이브까지 완전 삭제했습니다: ' + id,
      hidden: '🙈 색인 목록에서 숨겼습니다(원본 파일 보존): ' + id,
      unhidden: '👁️ 숨겼던 색인 항목을 다시 표시했습니다: ' + id,
    };
    setDrawerStatus('ok', msgMap[data.action] || '색인 처리 완료: ' + id);
  };
  document.querySelectorAll('.btn-drawer-index-unhide').forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.dataset.id || '';
      if (!id || btn.disabled) return;
      btn.disabled = true;
      try { await runIndexAction(id, 'unhide'); } catch (err) { setDrawerStatus('error', '❌ ' + err.message); btn.disabled = false; }
    };
  });
  document.querySelectorAll('.btn-drawer-index-delete').forEach((btn) => {
    btn.onclick = async () => {
      const id = btn.dataset.id || '';
      if (!id || !indexModal || !indexTitleEl || !indexBodyEl) return;
      if (indexModal.parentElement !== document.body) document.body.appendChild(indexModal);
      indexModal.style.display = 'flex';
      if (indexBackBtn) indexBackBtn.style.display = 'none';
      indexTitleEl.textContent = '🗑️ 색인 삭제 전 영향 확인 중…';
      indexBodyEl.innerHTML = '<div style="padding:16px;color:#94a3b8">이 자료를 가리키는 규칙·스킬·시험이 있는지 확인하고 있습니다…</div>';
      try {
        const res = await fetch('/api/design-drawer/index-impact?id=' + encodeURIComponent(id));
        const imp = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(imp?.error || '영향 확인 실패');
        const blocking = Array.isArray(imp.blockingRefs) ? imp.blockingRefs : [];
        indexTitleEl.textContent = (imp.canDeleteFile ? '🗑️ 색인 완전 삭제 확인 · ' : '🛡️ 핵심 위키 보호 안내 · ') + (imp.title || id);
        const refListHtml = blocking.length
          ? '<div style="margin:10px 0;padding:10px 12px;border-radius:8px;background:rgba(248,113,113,0.1);border:1px solid rgba(248,113,113,0.35)">' +
              '<div style="font-size:12px;font-weight:700;color:#fca5a5;margin-bottom:6px">이 문서를 가리키는 곳 (' + blocking.length + '곳):</div>' +
              '<ul style="margin:0 0 0 18px;padding:0;font-size:11.5px;color:#e2e8f0">' +
                blocking.slice(0, 15).map((r) => '<li style="margin:2px 0">' + esc(r) + '</li>').join('') +
                (blocking.length > 15 ? '<li>… 외 ' + (blocking.length - 15) + '곳</li>' : '') +
              '</ul>' +
            '</div>'
          : '<div style="margin:10px 0;padding:8px 12px;border-radius:8px;background:rgba(34,197,94,0.1);border:1px solid rgba(34,197,94,0.3);color:#86efac;font-size:12px">✅ 운영 규칙·스킬에 직접 걸린 깨짐 위험이 없습니다.</div>';
        const noticeHtml = imp.kind === 'reference'
          ? '<div style="font-size:12.5px;color:#fde68a;margin-bottom:8px">⚠️ <b>완전 삭제</b>를 누르면 이 PC와 구글 드라이브(폐기 명부)에서 실제 파일·폴더까지 지워지며 동기화로 다시 살아나지 않습니다.</div>'
          : (imp.canDeleteFile
            ? '<div style="font-size:12.5px;color:#fde68a;margin-bottom:8px">⚠️ 연결된 규칙·스킬·시험이 0곳인 문서입니다. 완전 삭제하면 실제 위키 파일이 지워지고 색인에서 제외됩니다.</div>'
            : '<div style="font-size:12.5px;color:#fca5a5;margin-bottom:8px">🛡️ ' + esc(imp.blockReason || '') + '</div>');
        indexBodyEl.innerHTML =
          '<div style="font-size:12px;color:#94a3b8;margin-bottom:8px">경로: ' + esc(imp.path || '') + '</div>' +
          noticeHtml +
          refListHtml +
          '<div style="display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap;margin-top:14px">' +
            '<button type="button" id="btn-idx-modal-cancel" class="btn btn-sm" style="padding:6px 12px">취소</button>' +
            '<button type="button" id="btn-idx-modal-hide" class="btn btn-sm" style="padding:6px 12px;background:rgba(148,163,184,0.2);color:#e2e8f0">🙈 색인에서만 숨김 (파일 보존)</button>' +
            (imp.canDeleteFile
              ? '<button type="button" id="btn-idx-modal-delete" class="btn btn-sm" style="padding:6px 12px;background:rgba(248,113,113,0.24);border:1px solid rgba(248,113,113,0.5);color:#fecaca;font-weight:700">🗑️ 실제 파일·드라이브까지 완전 삭제</button>'
              : '') +
          '</div>';
        const cancelB = document.getElementById('btn-idx-modal-cancel');
        const hideB = document.getElementById('btn-idx-modal-hide');
        const delB = document.getElementById('btn-idx-modal-delete');
        if (cancelB) cancelB.onclick = closeIndexModal;
        if (hideB) hideB.onclick = async () => { hideB.disabled = true; try { await runIndexAction(id, 'hide'); } catch (e) { setDrawerStatus('error', '❌ ' + e.message); hideB.disabled = false; } };
        if (delB) delB.onclick = async () => {
          if (!confirm('정말로 [' + (imp.title || id) + ']의 실제 파일' + (imp.kind === 'reference' ? '과 구글 드라이브 사본' : '') + '까지 완전히 삭제할까요? 이 작업은 되돌릴 수 없습니다.')) return;
          delB.disabled = true;
          try { await runIndexAction(id, 'delete'); } catch (e) { setDrawerStatus('error', '❌ ' + e.message); delB.disabled = false; }
        };
      } catch (err) {
        indexTitleEl.textContent = '영향 확인 오류';
        indexBodyEl.innerHTML = '<div style="color:#f87171;padding:12px">❌ ' + esc(err.message) + '</div>';
      }
    };
  });
  if (indexCloseBtn) indexCloseBtn.onclick = closeIndexModal;
  if (indexModal) {
    indexModal.onclick = (e) => { if (e.target === indexModal) closeIndexModal(); };
  }
  if (typeof document !== 'undefined' && !window._drawerIndexEscBound) {
    window._drawerIndexEscBound = true;
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const m = document.getElementById('drawer-index-modal');
        if (m && m.style.display !== 'none') m.style.display = 'none';
      }
    });
  }
}

// 댓글/대본 분석이 끝난 직후 그 결과로 갱신되는 두 화면(시장 수요 레이더 / 데이터 자산)의 캐시를
// 조용히 새로고침한다 — 분석은 보통 시장 수요 카드에서 시작해서 아웃라이어 랩 탭으로 넘어와
// 진행되는데, 분석 전에 불러온 gMarketDemand/gKnowledgeDb는 새로 생긴 리포트 파일과
// audience-dna.json 항목을 모르는 상태 그대로라 그 탭들로 돌아가도 안 바뀌는 문제가 있었다
// (2026-09-07, 시장 수요 쪽은 사용자 지적으로 발견 — 데이터 자산도 gKnowledgeDb가 초기 로드
// 때와 삭제할 때만 갱신되고 분석 후엔 안 갱신되는 같은 구조라 같이 고침). 지금 보이는 탭을
// 다시 그리지는 않고 데이터만 갱신 — 다음에 그 탭으로 전환할 때 자동으로 최신 상태로 뜬다.
async function refreshAnalysisDerivedDataSilently() {
  const seqAtStart = gDemandRefreshSeq;
  try {
    const [hubRes, kdbRes] = await Promise.all([
      fetch('/api/hub-v2'),
      fetch('/api/knowledge-db'),
    ]);
    if (seqAtStart !== gDemandRefreshSeq) return false;
    if (hubRes.ok) gHubV2 = await hubRes.json();
    if (kdbRes.ok) gKnowledgeDb = await kdbRes.json();
    return true;
  } catch (err) {
    console.warn('Failed to refresh hub v2 / knowledge DB after analysis:', err);
    return false;
  }
}

/* 업로드 스케줄 패널 & 패키지 인스펙터 모달 (기획 리스트 달력 보기 · 전체 관제 배너 · 서랍에서 공용 사용) */
function renderSchedulePanelHtml(data) {
  if (!data || !data.rules) return '<div style="color:var(--text-muted)">스케줄 데이터를 불러올 수 없습니다.</div>';
  const rules = data.rules;
  const queue = data.queue || [];
  const throttle = data.throttle || { allowed: true, uploadsLast24h: 0, uploadsLast7d: 0 };
  const isEnabled = rules.autoUploadEnabled;

  const days = [
    { label: '일', val: 0 },
    { label: '월', val: 1 },
    { label: '화', val: 2 },
    { label: '수', val: 3 },
    { label: '목', val: 4 },
    { label: '금', val: 5 },
    { label: '토', val: 6 },
  ];

  let daysHtml = days.map(d => {
    const checked = (rules.allowedDaysOfWeek || []).includes(d.val) ? 'checked' : '';
    return '<label style="display:inline-flex;align-items:center;gap:4px;cursor:pointer;padding:4px 8px;background:rgba(255,255,255,0.05);border-radius:6px;font-size:12px">' +
      '<input type="checkbox" class="sched-day-cb" value="' + d.val + '" ' + checked + '> ' + d.label +
    '</label>';
  }).join(' ');

  const attention = data.attention || [];
  const notices = data.notices || [];
  const hasScope = data.hasUploadScope === true;
  const channelOk = data.channelOk === true;

  const alertBox = (color, body, actions) =>
    '<div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;background:rgba(0,0,0,0.25);border:1px solid ' + color + ';border-radius:10px;padding:10px 14px;margin-bottom:10px;font-size:13px;color:var(--text-normal)">' +
      '<div style="min-width:0;overflow-wrap:anywhere">' + body + '</div>' +
      (actions ? '<div style="display:flex;gap:8px;flex-shrink:0">' + actions + '</div>' : '') +
    '</div>';

  let alertsHtml = '';
  if (data.connectedChannel && !channelOk) {
    alertsHtml += alertBox('var(--accent-red)', '🛑 지금 연동된 채널은 <b>' + esc(data.connectedChannel.title) + '</b>입니다. 우리 채널이 아니라 올리지도 동기화하지도 않습니다. 재연동할 때 <b>이해하면 쉬운 영어</b>를 골라 주세요.',
      '<a class="btn btn-sm btn-amber" href="/auth" style="padding:4px 10px;font-size:12px">🔗 채널 재연동</a>');
  } else if (!hasScope) {
    alertsHtml += alertBox('var(--accent-gold)', '⚠️ 유튜브 업로드 권한이 없어 지금은 올릴 수 없습니다. 채널을 재연동하면 권한이 추가됩니다.',
      '<a class="btn btn-sm btn-amber" href="/auth" style="padding:4px 10px;font-size:12px">🔗 채널 재연동</a>');
  }
  attention.forEach((item) => {
    const isThumbnail = item.kind === 'thumbnail_failed';
    const title = isThumbnail ? '썸네일 등록 실패. 이대로면 자동 생성 썸네일로 공개될 수 있습니다.' : '업로드 실패. 해결할 때까지 다음 영상을 올리지 않습니다.';
    const actions = '<button class="btn btn-sm btn-cyan btn-resolve-upload" data-epid="' + esc(item.episodeId) + '" data-action="retry" style="padding:4px 10px;font-size:12px">다시 시도</button>' +
      (isThumbnail ? '<button class="btn btn-sm btn-outline btn-resolve-upload" data-epid="' + esc(item.episodeId) + '" data-action="dismiss" style="padding:4px 10px;font-size:12px">스튜디오에서 해결함</button>' : '');
    alertsHtml += alertBox('var(--accent-red)', '🛑 <b>' + esc(item.episodeId) + '</b> ' + title + '<br><span style="color:var(--text-muted);font-size:12px">' + esc(item.message) + '</span>', actions);
  });
  notices.forEach((item) => {
    const message = item.published
      ? '공개됐습니다. 지금 고정 댓글을 등록하고 고정해 주세요.'
      : '고정 댓글은 공개된 뒤 직접 등록해 주세요. 예약 영상에는 댓글을 달 수 없습니다.';
    const openLink = item.published && item.videoId
      ? '<a class="btn btn-sm btn-outline" href="https://youtu.be/' + encodeURIComponent(item.videoId) + '" target="_blank" rel="noopener" style="padding:4px 10px;font-size:12px">영상 열기</a>'
      : '';
    alertsHtml += alertBox('rgba(255,255,255,0.15)', '💬 <b>' + esc(item.episodeId) + '</b> ' + message,
      openLink + '<button class="btn btn-sm btn-outline btn-comment-done" data-epid="' + esc(item.episodeId) + '" style="padding:4px 10px;font-size:12px">등록함</button>');
  });
  if (isEnabled && data.nextDecision && !data.nextDecision.ok) {
    alertsHtml += alertBox('rgba(255,255,255,0.15)', '⏸️ 자동 업로드 대기 중: ' + esc(data.nextDecision.reason), '');
  }

  let queueRowsHtml = '';
  if (queue.length === 0) {
    queueRowsHtml = '<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--text-muted)">대기 중인 패키지가 없습니다.</td></tr>';
  } else {
    queue.forEach((item, idx) => {
      const kstDateStr = item.scheduledFor ? new Date(item.scheduledFor).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', weekday: 'short', hour: '2-digit', minute: '2-digit' }) : '-';
      const blockers = item.blockers || [];
      const thumbnailApproved = !!item.thumbnailFileName && !!item.thumbnailApproval && item.thumbnailApproval.sha256 === item.thumbnailSha256;
      const thumbnailCell = item.thumbnailFileName
        ? '<img src="/api/upload-package-asset/' + encodeURIComponent(item.episodeId) + '/' + encodeURIComponent(item.thumbnailFileName) + '" alt="' + esc(item.episodeId) + ' 썸네일" loading="lazy" style="width:112px;aspect-ratio:16/9;object-fit:cover;border-radius:6px;display:block">' +
          (thumbnailApproved
            ? '<div style="margin-top:4px;font-size:11px;color:#10b981">✓ 승인됨</div>'
            : '<button class="btn btn-sm btn-cyan btn-approve-thumbnail" data-epid="' + esc(item.episodeId) + '" style="margin-top:4px;padding:2px 8px;font-size:11px">이 썸네일 승인</button>')
        : '<span style="font-size:12px;color:var(--accent-red)">thumbnail.jpg 없음</span>';
      const statusCell = blockers.length
        ? blockers.map((text) => '<div style="font-size:12px;color:var(--accent-red);overflow-wrap:anywhere">' + esc(text) + '</div>').join('')
        : '<span class="badge badge-pass" style="background:rgba(0,229,255,0.15);color:var(--accent-cyan)">준비 완료</span>';
      const canUpload = idx === 0 && blockers.length === 0 && attention.length === 0 && hasScope && channelOk;
      queueRowsHtml += '<tr style="border-bottom:1px solid rgba(255,255,255,0.05)">' +
        '<td style="padding:10px 8px;color:var(--text-muted);font-weight:700">#' + (idx + 1) + '</td>' +
        '<td style="padding:10px 8px">' + thumbnailCell + '</td>' +
        '<td style="padding:10px 8px;font-weight:700;color:var(--accent-cyan);white-space:nowrap">' + esc(item.episodeId) + '</td>' +
        '<td style="padding:10px 8px;color:var(--text-bright);max-width:280px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="' + esc(item.title) + '">' + esc(item.title) + '</td>' +
        '<td style="padding:10px 8px;color:var(--accent-gold);font-weight:700;white-space:nowrap">🗓️ ' + esc(kstDateStr) + '</td>' +
        '<td style="padding:10px 8px;min-width:150px">' + statusCell + '</td>' +
        '<td style="padding:10px 8px;white-space:nowrap">' +
          (canUpload ? '<button class="btn btn-sm btn-magenta btn-upload-now" data-epid="' + esc(item.episodeId) + '" style="padding:4px 10px;font-size:12px">🚀 즉시 예약 업로드</button>' : '<span style="font-size:12px;color:var(--text-muted)">' + (idx === 0 ? '조건 미충족' : '앞 편 다음') + '</span>') +
        '</td>' +
      '</tr>';
    });
  }

  return alertsHtml + '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;margin-bottom:16px">' +
    '<div style="display:flex;align-items:center;flex-wrap:wrap;gap:12px;min-width:0">' +
      '<span style="font-size:18px;font-weight:800;color:var(--text-bright)">📅 YouTube 자동 예약 업로드 & 발행 스케줄러</span>' +
      '<span class="badge" style="' + (isEnabled ? 'background:rgba(16,185,129,0.2);color:#10b981' : 'background:rgba(255,255,255,0.1);color:var(--text-muted)') + '">' + (isEnabled ? '🟢 자동 업로드 활성' : '⚪ 자동 업로드 비활성') + '</span>' +
      '<button id="btn-toggle-auto-upload" class="btn btn-sm ' + (isEnabled ? 'btn-danger' : 'btn-cyan') + '" style="padding:3px 10px;font-size:12px">' + (isEnabled ? '자동 업로드 끄기' : '자동 업로드 켜기') + '</button>' +
    '</div>' +
    '<div style="display:flex;align-items:center;flex-wrap:wrap;gap:8px;font-size:12px;color:var(--text-muted)">' +
      '<span class="tag-chip" style="background:rgba(0,229,255,0.08);color:var(--accent-cyan)">🛡️ 일일 한도: ' + throttle.uploadsLast24h + '/1편</span>' +
      '<span class="tag-chip" style="background:rgba(168,85,247,0.08);color:var(--accent-purple)">🛡️ 주간 한도: ' + throttle.uploadsLast7d + '/2편</span>' +
    '</div>' +
  '</div>' +
  '<div style="background:rgba(0,0,0,0.25);border:1px solid rgba(255,255,255,0.07);border-radius:10px;padding:14px;margin-bottom:16px;display:flex;flex-wrap:wrap;align-items:center;gap:16px">' +
    '<div style="display:flex;align-items:center;gap:8px">' +
      '<label style="font-size:13px;font-weight:700;color:var(--text-normal)">⏰ 발행 시각:</label>' +
      '<input type="time" id="sched-publish-time" value="' + esc(rules.publishTimeKst || '23:00') + '" style="background:#0c101d;border:1px solid rgba(255,255,255,0.15);color:#fff;padding:4px 8px;border-radius:6px;font-size:13px">' +
      '<span style="font-size:11px;color:var(--text-muted)">KST (밤 11시)</span>' +
    '</div>' +
    '<div style="display:flex;align-items:center;flex-wrap:wrap;gap:8px">' +
      '<label style="font-size:13px;font-weight:700;color:var(--text-normal)">🗓️ 발행 요일:</label>' +
      daysHtml +
    '</div>' +
    '<div style="display:flex;align-items:center;gap:8px">' +
      '<button id="btn-save-schedule-rules" class="btn btn-sm btn-cyan" style="padding:5px 14px;font-weight:700">💾 스케줄 설정 저장</button>' +
    '</div>' +
  '</div>' +
  '<div style="margin-top:12px">' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">' +
      '<span style="font-size:14px;font-weight:700;color:var(--text-bright)">📋 대기 큐 (에피소드 오름차순 예약 목록)</span>' +
      '<span style="font-size:12px;color:var(--text-muted)">총 ' + queue.length + '편 대기 중</span>' +
    '</div>' +
    '<div style="font-size:12px;color:var(--text-muted);margin-bottom:8px">올라간 뒤 끝 화면, 재생목록, 댓글 고정, 제목·썸네일 테스트는 스튜디오에서 직접 합니다.</div>' +
    '<div style="overflow-x:auto">' +
      '<table style="width:100%;border-collapse:collapse;font-size:13px;text-align:left">' +
        '<thead>' +
          '<tr style="border-bottom:1px solid rgba(255,255,255,0.1);color:var(--text-muted);font-size:12px">' +
            '<th style="padding:8px">#</th>' +
            '<th style="padding:8px">메인 썸네일</th>' +
            '<th style="padding:8px">에피소드</th>' +
            '<th style="padding:8px">제목</th>' +
            '<th style="padding:8px">예약 배정 일시 (KST)</th>' +
            '<th style="padding:8px">상태</th>' +
            '<th style="padding:8px">수동 제어</th>' +
          '</tr>' +
        '</thead>' +
        '<tbody>' +
          queueRowsHtml +
        '</tbody>' +
      '</table>' +
    '</div>' +
  '</div>';
}

async function loadAndBindSchedulePanel(opts = {}) {
  const container = document.getElementById('schedule-panel-container');
  if (!container) return;
  const force = opts && opts.force === true;
  try {
    const nowMs = Date.now();
    let data = (!force && gSchedulePanelCache && (nowMs - gSchedulePanelCache.fetchedAt) < SCHEDULE_CACHE_TTL_MS)
      ? gSchedulePanelCache.data
      : null;
    if (!data) {
      const res = await fetch('/api/schedule/queue');
      data = await res.json();
      gSchedulePanelCache = { data, fetchedAt: Date.now() };
    }
    container.innerHTML = renderSchedulePanelHtml(data);

    // Toggle switch
    const toggleBtn = document.getElementById('btn-toggle-auto-upload');
    if (toggleBtn) {
      toggleBtn.onclick = async () => {
        const nextState = !data.rules.autoUploadEnabled;
        if (nextState && !confirm('자동 업로드를 켜면 썸네일을 승인한 영상부터 순서대로 유튜브에 비공개 예약으로 올라갑니다. 켤까요?')) return;
        toggleBtn.disabled = true;
        try {
          const toggleRes = await fetch('/api/schedule/rules', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...data.rules, autoUploadEnabled: nextState }),
          });
          if (!toggleRes.ok) throw new Error((await toggleRes.json()).error || '요청 실패');
          await loadAndBindSchedulePanel({ force: true });
        } catch (err) {
          alert('설정 변경 실패: ' + err.message);
        } finally {
          toggleBtn.disabled = false;
        }
      };
    }

    // Save rules
    const saveBtn = document.getElementById('btn-save-schedule-rules');
    if (saveBtn) {
      saveBtn.onclick = async () => {
        const timeInput = document.getElementById('sched-publish-time');
        const cbs = document.querySelectorAll('.sched-day-cb:checked');
        const allowedDays = Array.from(cbs).map(cb => parseInt(cb.value, 10));

        saveBtn.disabled = true;
        saveBtn.textContent = '저장 중...';
        try {
          await fetch('/api/schedule/rules', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ...data.rules,
              publishTimeKst: timeInput.value || '23:00',
              allowedDaysOfWeek: allowedDays,
            }),
          });
          alert('발행 스케줄 설정이 저장되었습니다.');
          await loadAndBindSchedulePanel({ force: true });
        } catch (err) {
          alert('저장 실패: ' + err.message);
        } finally {
          saveBtn.disabled = false;
          saveBtn.textContent = '💾 스케줄 설정 저장';
        }
      };
    }

    // Approve thumbnail buttons
    document.querySelectorAll('.btn-approve-thumbnail').forEach(btn => {
      btn.onclick = async () => {
        btn.disabled = true;
        try {
          const approveRes = await fetch('/api/schedule/approve-thumbnail', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ episodeId: btn.dataset.epid }),
          });
          if (!approveRes.ok) throw new Error((await approveRes.json()).error || '승인 실패');
          await loadAndBindSchedulePanel({ force: true });
        } catch (err) {
          alert('썸네일 승인 실패: ' + err.message);
          btn.disabled = false;
        }
      };
    });

    // Pinned comment done buttons
    document.querySelectorAll('.btn-comment-done').forEach(btn => {
      btn.onclick = async () => {
        btn.disabled = true;
        try {
          const doneRes = await fetch('/api/schedule/comment-done', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ episodeId: btn.dataset.epid }),
          });
          if (!doneRes.ok) throw new Error((await doneRes.json()).error || '처리 실패');
          await loadAndBindSchedulePanel({ force: true });
        } catch (err) {
          alert('처리 실패: ' + err.message);
          btn.disabled = false;
        }
      };
    });

    // Resolve failed upload buttons
    document.querySelectorAll('.btn-resolve-upload').forEach(btn => {
      btn.onclick = async () => {
        btn.disabled = true;
        try {
          const resolveRes = await fetch('/api/schedule/resolve', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ episodeId: btn.dataset.epid, action: btn.dataset.action }),
          });
          if (!resolveRes.ok) throw new Error((await resolveRes.json()).error || '처리 실패');
          await loadAndBindSchedulePanel({ force: true });
        } catch (err) {
          alert('처리 실패: ' + err.message);
          btn.disabled = false;
        }
      };
    });

    // Upload Now buttons
    document.querySelectorAll('.btn-upload-now').forEach(btn => {
      btn.onclick = async () => {
        const epId = btn.dataset.epid;
        if (!confirm('[' + epId + '] 영상을 지금 YouTube에 예약 상태로 업로드하시겠습니까?')) return;

        btn.disabled = true;
        btn.textContent = '업로드 중 (수 분 소요)...';
        try {
          const upRes = await fetch('/api/schedule/upload-now', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ episodeId: epId, force: true }),
          });
          const upData = await upRes.json();
          if (!upRes.ok) throw new Error(upData.error || '업로드 실패');
          const warnings = upData.result?.warnings || [];
          alert('[' + epId + '] YouTube 예약 업로드 성공! (Video ID: ' + (upData.result?.videoId || '') + ')' + (warnings.length ? ' 주의: ' + warnings.join(' / ') : ''));
          await loadAndBindSchedulePanel({ force: true });
          if (typeof fetchDashboardData === 'function') fetchDashboardData();
        } catch (err) {
          alert('업로드 실패: ' + err.message);
          btn.disabled = false;
          btn.textContent = '🚀 즉시 예약 업로드';
        }
      };
    });
  } catch (err) {
    container.innerHTML = '<div style="color:var(--accent-red)">스케줄러 데이터를 불러오지 못했습니다: ' + esc(err.message) + '</div>';
  }
}

function openEpisodeInspectorModal(epData) {
  const tracks = epData.tracks || {};
  let tabsHtml = '<div style="display:flex;gap:8px;margin-bottom:16px">';
  Object.keys(tracks).forEach((t, i) => {
    tabsHtml += '<button class="btn btn-sm ' + (i === 0 ? 'btn-cyan' : '') + ' ep-modal-tab" data-track="' + t + '">' + t.toUpperCase() + '</button>';
  });
  tabsHtml += '</div>';

  let bodyHtml = tabsHtml + '<div id="ep-modal-track-content"></div>';
  openModal(epData.season.toUpperCase() + ' ' + epData.episode.toUpperCase() + ' 업로드 패키지 인스펙터', bodyHtml);

  const renderTrackDetail = (trackKey) => {
    const data = tracks[trackKey] || {};
    const yt = data.youtube || {};
    const candidates = yt.thumbnailCandidates || [];
    // 로컬 후보 썸네일이 있으면 항상 그 갤러리를 보여준다 — CDN 썸네일(i.ytimg.com)은 videoId가
    // 있어도 영상이 비공개/예약 상태면 깨진 이미지로 뜨기 때문(2026-09-11 확인). 로컬 파일이
    // 없을 때만 CDN 단일 이미지로 폴백.
    const cdnThumbUrl = yt.videoId ? 'https://i.ytimg.com/vi/' + yt.videoId + '/mqdefault.jpg' : '';
    const hasLocalCandidates = candidates.length > 0;

    const content =
      '<div style="display:grid;gap:14px">' +
        (!hasLocalCandidates && cdnThumbUrl ? '<img class="thumb-img" style="max-height:220px;margin-bottom:8px" src="' + esc(cdnThumbUrl) + '" alt="">' : '') +
        (hasLocalCandidates ?
          '<div style="background:#080d16;padding:14px;border-radius:12px;border:1px solid var(--border-subtle)">' +
            '<div class="card-title" style="margin-bottom:8px">🖼️ 썸네일 후보 (' + candidates.length + '종)</div>' +
            '<div style="display:flex;gap:10px;flex-wrap:wrap">' +
              candidates.map((c) => '<img src="' + esc(c) + '" style="width:180px;border-radius:8px;border:1px solid var(--border-subtle)" alt="">').join('') +
            '</div>' +
          '</div>' : '') +
        (yt.videoAssetUrl ?
          '<div style="background:#080d16;padding:14px;border-radius:12px;border:1px solid var(--border-subtle)">' +
            '<div class="card-title" style="margin-bottom:8px">🎬 영상 미리보기</div>' +
            '<video src="' + esc(yt.videoAssetUrl) + '" controls style="width:100%;max-height:360px;border-radius:8px;background:#000"></video>' +
          '</div>' : '') +
        '<div style="background:#080d16;padding:14px;border-radius:12px;border:1px solid var(--border-subtle)">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">' +
            '<span class="card-title">📌 영상 제목</span>' +
            '<button class="btn btn-sm btn-copy-text" data-text="' + encodeURIComponent(yt.title || '') + '">복사</button>' +
          '</div>' +
          '<div style="font-weight:700;font-size:15px;color:var(--text-bright)">' + esc(yt.title || '') + '</div>' +
        '</div>' +

        ((yt.titleVariants && yt.titleVariants.length > 0) ?
          '<div style="background:#080d16;padding:14px;border-radius:12px;border:1px solid var(--border-subtle)">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">' +
              '<span class="card-title">🔤 제목 A/B 테스트 후보 (' + yt.titleVariants.length + '종)</span>' +
              '<span style="font-size:11px;color:var(--text-muted)">Studio "제목 및 썸네일 테스트"에 등록</span>' +
            '</div>' +
            '<div style="display:flex;flex-direction:column;gap:8px">' +
              yt.titleVariants.map((v) =>
                '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 12px;background:rgba(15,20,30,0.6);border-radius:8px;border:1px solid var(--border-subtle)">' +
                  '<div>' +
                    '<span style="font-size:11px;color:var(--accent-amber);font-weight:800;display:block;margin-bottom:2px">[' + esc(v.id) + ']' + (v.note ? ' ' + esc(v.note) : '') + '</span>' +
                    '<span style="font-size:13px;color:var(--text-normal)">' + esc(v.title) + '</span>' +
                  '</div>' +
                  '<button class="btn btn-sm btn-copy-text" data-text="' + encodeURIComponent(v.title) + '">복사</button>' +
                '</div>'
              ).join('') +
            '</div>' +
          '</div>' : '') +

        ((yt.multilingualVariants && yt.multilingualVariants.length > 0) ?
          '<div style="background:#080d16;padding:14px;border-radius:12px;border:1px solid var(--border-subtle)">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">' +
              '<span class="card-title">🌍 다국어 자막 & 번역 메타데이터 (' + yt.multilingualVariants.length + '개 언어)</span>' +
              '<span style="font-size:11px;color:var(--text-muted)">Studio [자막] 메뉴에 언어별 등록</span>' +
            '</div>' +
            '<div style="display:flex;flex-direction:column;gap:10px">' +
              yt.multilingualVariants.map((v) => {
                const flag = {ko: '🇰🇷', en: '🇺🇸', ja: '🇯🇵', es: '🇪🇸', vi: '🇻🇳', 'zh-cn': '🇨🇳', 'zh-tw': '🇹🇼'}[v.code] || '🌐';
                return '<div style="padding:12px;background:rgba(15,20,30,0.6);border-radius:8px;border:1px solid var(--border-subtle)">' +
                  '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">' +
                    '<span style="font-size:12px;color:var(--accent-amber);font-weight:800">' + flag + ' ' + esc(v.lang) + '</span>' +
                    (v.srtUrl ? '<a class="btn btn-sm" href="' + esc(v.srtUrl) + '" download style="text-decoration:none">⬇ .srt 다운로드</a>' : '<span style="font-size:11px;color:var(--text-muted)">.srt 없음</span>') +
                  '</div>' +
                  '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:6px">' +
                    '<span style="font-size:13px;font-weight:700;color:var(--text-bright)">' + esc(v.title) + '</span>' +
                    '<button class="btn btn-sm btn-copy-text" data-text="' + encodeURIComponent(v.title) + '" style="flex-shrink:0">제목 복사</button>' +
                  '</div>' +
                  '<details>' +
                    '<summary style="cursor:pointer;font-size:11px;color:var(--text-muted)">설명문 보기</summary>' +
                    '<div style="display:flex;justify-content:flex-end;margin:6px 0">' +
                      '<button class="btn btn-sm btn-copy-text" data-text="' + encodeURIComponent(v.desc) + '">설명문 복사</button>' +
                    '</div>' +
                    '<pre style="white-space:pre-wrap;font-family:inherit;font-size:12px;line-height:1.5;color:var(--text-muted);max-height:200px;overflow-y:auto;margin:0">' + esc(v.desc) + '</pre>' +
                  '</details>' +
                '</div>';
              }).join('') +
            '</div>' +
          '</div>' : '') +

        '<div style="background:#080d16;padding:14px;border-radius:12px;border:1px solid var(--border-subtle)">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">' +
            '<span class="card-title">💬 고정 댓글 (Pinned Comment)</span>' +
            '<button class="btn btn-sm btn-copy-text" data-text="' + encodeURIComponent(yt.pinnedComment || '') + '">복사</button>' +
          '</div>' +
          '<pre style="white-space:pre-wrap;font-family:inherit;font-size:13px;line-height:1.5;color:var(--text-normal)">' + esc(yt.pinnedComment || '') + '</pre>' +
        '</div>' +

        '<div style="background:#080d16;padding:14px;border-radius:12px;border:1px solid var(--border-subtle)">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">' +
            '<span class="card-title">📝 영상 설명문 (Description 전체 복사)</span>' +
            '<button class="btn btn-sm btn-copy-text" data-text="' + encodeURIComponent(yt.description || '') + '">설명문 전체 복사</button>' +
          '</div>' +
          '<pre style="white-space:pre-wrap;font-family:inherit;font-size:12px;line-height:1.5;color:var(--text-muted);max-height:360px;overflow-y:auto">' + esc(yt.description || '') + '</pre>' +
        '</div>' +

        (yt.timeline ? 
          '<div style="background:#080d16;padding:14px;border-radius:12px;border:1.5px solid var(--accent-amber);box-shadow:0 0 15px rgba(255,209,102,0.12)">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">' +
              '<div>' +
                '<span class="card-title" style="color:var(--accent-amber);font-weight:800">⏱️ 영상 순서 / 챕터 타임라인 (Timestamps)</span>' +
                '<div style="font-size:11px;color:var(--text-muted);margin-top:2px">유튜브 챕터 자동 생성 규격 (0:00부터 12개 씬 분절 완료)</div>' +
              '</div>' +
              '<button class="btn btn-sm btn-amber btn-copy-text" data-text="' + encodeURIComponent(yt.timeline) + '">⏱️ 타임라인만 복사</button>' +
            '</div>' +
            '<pre style="white-space:pre-wrap;font-family:inherit;font-size:13px;line-height:1.6;color:var(--text-bright);background:rgba(0,0,0,0.4);padding:12px;border-radius:8px;margin:0;border:1px solid rgba(255,209,102,0.2)">' + esc(yt.timeline) + '</pre>' +
          '</div>' : '') +

        '<div style="background:#080d16;padding:14px;border-radius:12px;border:1px solid var(--border-subtle)">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">' +
            '<span class="card-title">🏷️ 태그 목록</span>' +
            '<button class="btn btn-sm btn-copy-text" data-text="' + encodeURIComponent((yt.tags || []).join(', ')) + '">태그 전체 복사</button>' +
          '</div>' +
          '<div>' + (yt.tags || []).map(t => '<span class="tag-chip">' + esc(t) + '</span>').join('') + '</div>' +
        '</div>' +
      '</div>';
    document.getElementById('ep-modal-track-content').innerHTML = content;
  };

  const firstTrack = Object.keys(tracks)[0];
  if (firstTrack) renderTrackDetail(firstTrack);

  document.querySelectorAll('.ep-modal-tab').forEach(tBtn => {
    tBtn.onclick = () => {
      document.querySelectorAll('.ep-modal-tab').forEach(b => b.classList.remove('btn-cyan'));
      tBtn.classList.add('btn-cyan');
      renderTrackDetail(tBtn.dataset.track);
    };
  });
}

function openFacelessGuideModal() {
  const guide = 
    '<div style="line-height:1.7;font-size:14px">' +
      '<h3 style="color:var(--accent-cyan);margin-bottom:8px">🎬 Faceless Explainer & HyperFrames 제작 원칙</h3>' +
      '<p>1. <b>첫 3초 시각적 스턴건 (Visual Stun Gun)</b>: 모바일 화면에서 스크롤을 멈추게 하는 강렬한 대조 자막 카드 제시</p>' +
      '<p>2. <b>가치 탐색 (Value Hunting)</b>: 단순 암기가 아닌 발음의 원리(강세 자석, 입모양, 유음화 등)를 15초 안에 해명</p>' +
      '<p>3. <b>시각적 검증 (Visual Validation)</b>: 4개 단어 실전 퀴즈와 발음 강조색(사이언/마젠타)으로 머릿속에 각인</p>' +
      '<p>4. <b>Track B 독립 디자인</b>: 쇼츠 B는 고정 템플릿에 가두지 않고 에피소드마다 신선한 메신저/상황극 컨셉 적용</p>' +
    '</div>';
  openModal('Faceless Explainer 비디오 가이드', guide);
}

/* TAB 5: STUDIO CSV CTR TRACKER */
function renderStudioTab() {
  const d = gDashboard || {};
  const scan = d.studioFolderScan || {};
  const reachManual = d.videoReachManual || {videos: {}};
  const savedReachMap = reachManual.videos || {};
  const packages = d.packagingRegistry?.items || [];
  const packagedVideos = new Set(packages.map(x => x.videoId).filter(Boolean));
  const allVideos = d.recentVideos || [];

  const apiPackages = allVideos.filter(v => !packagedVideos.has(v.videoId)).map(v => ({
    id: 'youtube-' + v.videoId,
    videoId: v.videoId,
    title: v.title,
    thumbnailUrl: v.thumbnail || 'https://i.ytimg.com/vi/' + v.videoId + '/mqdefault.jpg',
    version: '현재',
    status: 'published',
    format: v.format || resolveVideoFormat(v, null),
    publishedAt: v.publishedAt,
    durationSeconds: v.durationSeconds,
  }));
  const allItems = [...packages, ...apiPackages];

  const totalWithDataCount = allItems.filter(item => {
    const s = savedReachMap[item.videoId] || {};
    return Object.keys(s.periods || {}).length > 0 || Object.keys(s.windows || {}).length > 0;
  }).length;

  const filteredItems = allItems.filter(item => {
    const s = savedReachMap[item.videoId] || {};
    const hasData = Object.keys(s.periods || {}).length > 0 || Object.keys(s.windows || {}).length > 0;
    const isShort = item.format === 'SHORTS'; // 쇼츠 판정은 video.format만(AGENTS.md 1절 8번, 길이 60초 판정은 3분 쇼츠를 롱폼으로 잘못 셈)

    if (gStudioFilter === 'HAS_DATA') return hasData;
    if (gStudioFilter === 'LONGFORM') return !isShort;
    if (gStudioFilter === 'SHORTS') return isShort;
    return true;
  }).sort((a, b) => {
    const sA = savedReachMap[a.videoId] || {};
    const sB = savedReachMap[b.videoId] || {};
    const hasA = Object.keys(sA.periods || {}).length > 0 || Object.keys(sA.windows || {}).length > 0;
    const hasB = Object.keys(sB.periods || {}).length > 0 || Object.keys(sB.windows || {}).length > 0;
    if (hasA && !hasB) return -1;
    if (!hasA && hasB) return 1;
    return (Date.parse(b.publishedAt || 0) || 0) - (Date.parse(a.publishedAt || 0) || 0);
  });

  const thumbCards = filteredItems.length > 0 ? filteredItems.map(x => {
    const saved = savedReachMap[x.videoId] || {};
    const reach = saved.windows || {};
    const periods = saved.periods || {};
    const periodList = Object.values(periods);
    const windowList = Object.entries(reach).filter(([w, v]) => v && (v.impressions != null || v.ctr != null));
    const hasData = periodList.length > 0 || windowList.length > 0;

    const video = allVideos.find(v => v.videoId === x.videoId) || x;
    // 쇼츠 판정은 format만 쓴다(유튜브 쇼츠 재생목록 기준). 60초 규칙은 61~180초 쇼츠를 놓친다.
    const isShort = (x.format || video.format) === 'SHORTS';
    const metrics = (d.videoPerformance || []).find(v => v.video === x.videoId) || video.metrics || {};
    const localThumbnails = d.localThumbnails || {};
    let image = localThumbnails[x.videoId]
      ? '/api/package-image?videoId=' + encodeURIComponent(x.videoId)
      : (x.thumbnailPath 
          ? '/api/package-image?id=' + encodeURIComponent(x.id) 
          : (video.thumbnail || x.thumbnailUrl || ''));
    if (!image && x.videoId) {
      image = 'https://i.ytimg.com/vi/' + x.videoId + '/mqdefault.jpg';
    }
    if (image && image.includes('maxresdefault.jpg') && image.includes('sqp=')) {
      image = 'https://i.ytimg.com/vi/' + (x.videoId || '') + '/hqdefault.jpg';
    }

    const windowPills = windowList.map(([w, v]) => 
      '<div class="monthly-pill" style="border-left:3px solid var(--accent-amber);padding:6px 10px;margin-bottom:5px;background:rgba(255,209,102,0.06);border-radius:6px">' +
        '<div style="font-family:var(--font-mono);font-size:11px;color:var(--accent-amber);font-weight:700">' + esc(w) + ' 구간 성과</div>' +
        '<div style="font-size:13px;margin-top:2px">노출 <b style="color:var(--text-bright)">' + fmt.format(v.impressions||0) + '회</b> · CTR <b style="color:var(--accent-magenta);font-size:14px">' + Number(v.ctr||0).toFixed(2) + '%</b></div>' +
      '</div>'
    );

    // Studio 폴더를 겹치는 날짜로 계속 가져오면 periods가 영상당 수십 개까지 쌓인다. 대부분
    // 26~27일이 겹치는 28일 롤링 윈도우라 둘을 나란히 보여줘도 사실상 같은 정보의 반복이고,
    // (일별 세부 데이터가 없어서) 수치를 정확히 합산할 방법도 없다 — 그래서 최신 구간 하나만
    // "현재 값"으로 보여주고, 그 직전 구간과 비교한 증감만 같이 표시한다.
    const sortedPeriods = periodList.sort((a, b) => String(b.endDate || '').localeCompare(String(a.endDate || '')));
    const latestPeriod = sortedPeriods[0];
    const previousPeriod = sortedPeriods[1];
    const olderCount = sortedPeriods.length - (previousPeriod ? 2 : 1);

    const periodPills = [];
    if (latestPeriod) {
      const ctrDelta = previousPeriod ? Number((latestPeriod.ctr - previousPeriod.ctr).toFixed(2)) : null;
      const trendHtml = ctrDelta == null ? '' :
        (Math.abs(ctrDelta) < 0.01
          ? '<span class="card-subtext" style="margin-left:6px">· 직전 구간과 동일</span>'
          : '<span style="margin-left:6px;font-size:12px;font-weight:700;color:' + (ctrDelta > 0 ? 'var(--accent-emerald)' : 'var(--accent-magenta)') + '">' + (ctrDelta > 0 ? '▲' : '▼') + ' ' + Math.abs(ctrDelta).toFixed(2) + '%p</span>');
      periodPills.push(
        '<div class="monthly-pill" style="border-left:3px solid var(--accent-cyan);padding:6px 10px;margin-bottom:5px;background:rgba(0,240,255,0.06);border-radius:6px">' +
          '<div style="display:flex;justify-content:space-between;align-items:center">' +
            '<span style="font-family:var(--font-mono);font-size:11px;color:var(--accent-cyan);font-weight:700">' + esc(latestPeriod.startDate) + ' ~ ' + esc(latestPeriod.endDate) + '</span>' +
            '<span class="badge badge-pass" style="font-size:9px;padding:2px 6px">Studio CSV 최신</span>' +
          '</div>' +
          '<div style="font-size:13px;margin-top:3px">노출 <b style="color:var(--text-bright)">' + fmt.format(latestPeriod.impressions||0) + '회</b> · CTR <b style="color:var(--accent-magenta);font-size:14px">' + Number(latestPeriod.ctr||0).toFixed(2) + '%</b>' + trendHtml + '</div>' +
          (previousPeriod ? '<div class="card-subtext" style="font-size:10px;margin-top:2px">직전 구간(' + esc(previousPeriod.startDate) + '~' + esc(previousPeriod.endDate) + ') CTR ' + Number(previousPeriod.ctr||0).toFixed(2) + '% 대비</div>' : '') +
        '</div>'
      );
    }
    if (olderCount > 0) {
      periodPills.push(
        '<div class="card-subtext" style="font-size:11px;padding:4px 2px;opacity:0.7">+ 겹치는 과거 구간 ' + olderCount + '개 더 있음 (표시·진단에는 미사용)</div>'
      );
    }

    const pills = [...periodPills, ...windowPills].join('');

    const isPrivate = video.privacyStatus === 'private';
    const isScheduled = !!video.scheduledPublishAt;
    const schedDate = video.scheduledPublishAt ? String(video.scheduledPublishAt).slice(5, 10) : '';
    const statusChip = isScheduled 
      ? '<span class="tag-chip" style="position:absolute;top:8px;left:8px;background:rgba(255,183,3,0.9);color:#000;font-weight:800;font-size:10px">⏳ ' + esc(schedDate) + ' 공개 예정</span>'
      : (isPrivate ? '<span class="tag-chip" style="position:absolute;top:8px;left:8px;background:rgba(255,42,109,0.85);color:#fff;font-weight:800;font-size:10px">🔒 비공개 영상</span>' : '');
    const collectionBadge = hasData 
      ? '<span class="badge badge-strong-pass" style="margin-top:4px">✓ CTR 연결 완료 (' + (periodList.length + windowList.length) + '건)</span>'
      : '<span class="badge badge-hold" style="margin-top:4px">Studio CSV 대기</span>';

    return '<div class="thumb-card ' + (hasData ? 'has-data' : 'waiting-data') + ' col-4" style="' + (hasData ? 'border-color:rgba(0,240,255,0.4);' : '') + '">' +
      '<div style="position:relative;background:#05070c;border-radius:14px 14px 0 0;overflow:hidden;">' +
        (isShort ? (
          '<div style="display:flex;justify-content:center;align-items:center;height:180px;background:#000;">' +
            '<img src="' + esc(image || '') + '" data-fallback-vid="' + esc(x.videoId || '') + '" alt="" style="height:100%;aspect-ratio:9/16;object-fit:contain;border:0;display:block;">' +
          '</div>'
        ) : (
          '<img class="thumb-img" src="' + esc(image || '') + '" data-fallback-vid="' + esc(x.videoId || '') + '" alt="" style="width:100%;aspect-ratio:16/9;object-fit:cover;border:0;display:block;">'
        )) +
        statusChip +
        '<span class="tag-chip" style="position:absolute;top:8px;right:8px;background:rgba(0,0,0,0.75);backdrop-filter:blur(4px);font-size:10px">' + (isShort ? '쇼츠 (9:16)' : '롱폼 (16:9)') + '</span>' +
      '</div>' +
      '<div class="thumb-body" style="padding:14px">' +
        '<div class="card-header" style="margin-bottom:6px">' +
          '<span class="card-title" style="font-size:11px">패키징 ' + esc(x.version || '현재') + '</span>' +
          collectionBadge +
        '</div>' +
        '<div style="font-weight:700;font-size:14px;color:var(--text-bright);line-height:1.4;margin:4px 0 8px;min-height:38px">' + esc(x.title || x.videoId) + '</div>' +
        '<div class="card-subtext" style="font-size:12px;margin-bottom:10px">' +
          '조회수 <b>' + fmt.format(metrics.views || 0) + '회</b> · 시청률 <b>' + Number(metrics.averageViewPercentage || 0).toFixed(1) + '%</b> · 구독순증 <b>+' + fmt.format(metrics.subscriberNet || 0) + '</b>' +
        '</div>' +
        '<div style="margin-top:8px">' + (pills || '<div class="card-subtext" style="padding:12px 0;text-align:center;background:rgba(255,255,255,0.02);border-radius:6px">YouTube Studio 폴더를 imports/youtube-studio에 넣으면 자동 연동됩니다.</div>') + '</div>' +
      '</div>' +
    '</div>';
  }).join('') : '<div class="bento-card col-12 card-subtext" style="text-align:center;padding:40px">선택한 필터 조건에 해당하는 영상이 없습니다.</div>';

  const tableRows = filteredItems.length > 0 ? filteredItems.map(x => {
    const saved = savedReachMap[x.videoId] || {};
    const reach = saved.windows || {};
    const periods = saved.periods || {};
    const periodList = Object.values(periods);
    const windowList = Object.entries(reach).filter(([w, v]) => v && (v.impressions != null || v.ctr != null));
    const hasData = periodList.length > 0 || windowList.length > 0;

    const video = allVideos.find(v => v.videoId === x.videoId) || x;
    const isShort = (x.format || video.format) === 'SHORTS';
    const localThumbnails = d.localThumbnails || {};
    let image = localThumbnails[x.videoId]
      ? '/api/package-image?videoId=' + encodeURIComponent(x.videoId)
      : (x.thumbnailPath 
          ? '/api/package-image?id=' + encodeURIComponent(x.id) 
          : (video.thumbnail || x.thumbnailUrl || ''));
    if (!image && x.videoId) {
      image = 'https://i.ytimg.com/vi/' + x.videoId + '/mqdefault.jpg';
    }
    if (image && image.includes('maxresdefault.jpg') && image.includes('sqp=')) {
      image = 'https://i.ytimg.com/vi/' + (x.videoId || '') + '/hqdefault.jpg';
    }

    const sortedPeriods = periodList.sort((a, b) => String(b.endDate || '').localeCompare(String(a.endDate || '')));
    const latestPeriod = sortedPeriods[0];
    const previousPeriod = sortedPeriods[1];
    const ctrDelta = (latestPeriod && previousPeriod && latestPeriod.ctr != null && previousPeriod.ctr != null)
      ? Number((latestPeriod.ctr - previousPeriod.ctr).toFixed(2))
      : null;

    let deltaHtml = '<span style="color:var(--text-muted);font-size:11px;">-</span>';
    if (ctrDelta != null) {
      if (Math.abs(ctrDelta) < 0.01) {
        deltaHtml = '<span style="color:var(--text-muted);font-size:11px;">동일</span>';
      } else if (ctrDelta > 0) {
        deltaHtml = '<span style="color:var(--accent-emerald);font-weight:700;font-size:11px;">▲ +' + ctrDelta.toFixed(2) + '%p</span>';
      } else {
        deltaHtml = '<span style="color:var(--accent-magenta);font-weight:700;font-size:11px;">▼ ' + ctrDelta.toFixed(2) + '%p</span>';
      }
    }

    const isSmallSample = latestPeriod && Number(latestPeriod.impressions || 0) < 1000;
    const watchUrl = x.videoId ? 'https://youtu.be/' + encodeURIComponent(x.videoId) : null;

    return '<tr>' +
      '<td style="text-align:center;">' +
        '<div class="studio-thumb-preview-wrap">' +
          '<img class="studio-thumb-mini' + (isShort ? ' is-shorts' : '') + '" src="' + esc(image) + '" alt="">' +
          '<div class="studio-thumb-hover-pop">' +
            '<img src="' + esc(image) + '" style="' + (isShort ? 'height:220px;aspect-ratio:9/16;' : 'width:240px;aspect-ratio:16/9;') + 'object-fit:cover;" alt="">' +
          '</div>' +
        '</div>' +
      '</td>' +
      '<td>' +
        '<span class="tag-chip" style="font-size:10px;padding:2px 6px;' + (isShort ? 'border-color:var(--accent-magenta);color:var(--accent-magenta);' : 'border-color:var(--accent-cyan);color:var(--accent-cyan);') + '">' + (isShort ? '📱 쇼츠' : '📺 롱폼') + '</span>' +
      '</td>' +
      '<td>' +
        (watchUrl 
          ? '<a href="' + esc(watchUrl) + '" target="_blank" rel="noopener" style="color:var(--text-bright);text-decoration:none;font-weight:700;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden;" title="' + esc(x.title || x.videoId) + '">▶ ' + esc(x.title || x.videoId) + '</a>'
          : '<span style="color:var(--text-bright);font-weight:700;">' + esc(x.title || x.videoId) + '</span>') +
      '</td>' +
      '<td>' +
        (latestPeriod ? (
          '<div><b style="font-family:var(--font-mono);font-size:13px;color:var(--text-bright);">' + fmt.format(latestPeriod.impressions || 0) + '회</b>' +
          (isSmallSample ? '<div style="font-size:10px;color:var(--accent-amber);white-space:nowrap;">🌱 초기 반응 수집 중</div>' : '') + '</div>'
        ) : '<span style="color:var(--text-muted);font-size:12px;">-</span>') +
      '</td>' +
      '<td>' +
        (latestPeriod && latestPeriod.ctr != null ? (
          '<b style="font-family:var(--font-mono);font-size:14px;color:' + (latestPeriod.ctr >= 5 ? 'var(--accent-emerald)' : 'var(--accent-cyan)') + ';">' + Number(latestPeriod.ctr).toFixed(2) + '%</b>'
        ) : '<span style="color:var(--text-muted);font-size:12px;">-</span>') +
      '</td>' +
      '<td>' + deltaHtml + '</td>' +
      '<td>' +
        (latestPeriod ? (
          '<span style="font-family:var(--font-mono);font-size:11px;color:var(--text-muted);white-space:nowrap;">' + esc(String(latestPeriod.startDate || '').slice(5)) + ' ~ ' + esc(String(latestPeriod.endDate || '').slice(5)) + '</span>'
        ) : '<span style="color:var(--text-muted);font-size:11px;">-</span>') +
      '</td>' +
      '<td>' +
        (hasData 
          ? '<span class="badge badge-strong-pass" style="font-size:9px;padding:2px 6px;">✓ 연결 (' + (periodList.length + windowList.length) + ')</span>'
          : '<span class="badge badge-hold" style="font-size:9px;padding:2px 6px;">대기</span>') +
      '</td>' +
    '</tr>';
  }).join('') : '<tr><td colspan="8" style="text-align:center;padding:40px;color:var(--text-muted);">선택한 필터 조건에 해당하는 영상이 없습니다.</td></tr>';

  const tableViewHtml = 
    '<div class="bento-card col-12" style="overflow-x:auto;padding:0;border:1px solid var(--border-subtle);border-radius:12px;">' +
      '<table class="cyber-table">' +
        '<thead>' +
          '<tr>' +
            '<th style="width:64px;text-align:center;">미리보기</th>' +
            '<th style="width:80px;">포맷</th>' +
            '<th>영상 제목</th>' +
            '<th style="width:140px;">노출수</th>' +
            '<th style="width:110px;">최신 CTR</th>' +
            '<th style="width:100px;">추이</th>' +
            '<th style="width:130px;">분석 구간</th>' +
            '<th style="width:100px;">상태</th>' +
          '</tr>' +
        '</thead>' +
        '<tbody>' +
          tableRows +
        '</tbody>' +
      '</table>' +
    '</div>';

  return '<div class="bento-grid">' +
    '<div class="bento-card col-12">' +
      '<div style="display:flex;justify-content:space-between;align-items:flex-start;flex-wrap:wrap;gap:16px">' +
        '<div>' +
          '<div class="card-title" style="color:var(--accent-cyan)">STUDIO CTR & REACH TRACKER</div>' +
          '<h2 style="font-family:var(--font-display);font-size:22px;color:var(--text-bright);margin-top:2px">📁 YouTube Studio CTR & 도달 성과 트래커</h2>' +
          '<div class="card-subtext">스튜디오에서 내보낸 노출수·CTR 데이터를 자동 감지하여 채널 영상과 매칭·보존합니다.</div>' +
        '</div>' +
        '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">' +
          '<a class="btn btn-sm" href="https://studio.youtube.com" target="_blank" rel="noopener" style="text-decoration:none;">🎬 Studio 열기 ↗</a>' +
          '<button class="btn btn-cyan btn-sm" id="btn-studio-rescan">↻ 수동 재스캔</button>' +
          '<div style="display:flex;gap:4px;background:#080d16;padding:3px 6px;border-radius:10px;border:1px solid var(--border-subtle);">' +
            '<button class="tab-pill btn-studio-view-toggle' + (gStudioViewMode === 'TABLE' ? ' active' : '') + '" data-mode="TABLE">📋 컴팩트 목록 (권장)</button>' +
            '<button class="tab-pill btn-studio-view-toggle' + (gStudioViewMode === 'CARD' ? ' active' : '') + '" data-mode="CARD">🖼️ 카드 뷰</button>' +
          '</div>' +
        '</div>' +
      '</div>' +

      '<div style="background:linear-gradient(90deg, rgba(0,240,255,0.08), rgba(255,42,109,0.05));border:1px solid rgba(0,240,255,0.25);border-radius:10px;padding:12px 16px;margin-top:14px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px">' +
        '<div style="display:flex;align-items:center;gap:12px">' +
          '<span class="pulse-dot" style="background:var(--accent-cyan);box-shadow:0 0 10px var(--accent-cyan)"></span>' +
          '<div>' +
            '<div style="font-family:var(--font-mono);font-size:12px;font-weight:700;color:var(--accent-cyan)">DOWNLOADS AUTO-INGEST LIVE ACTIVE (실시간 무인 감시 작동 중)</div>' +
            '<div style="font-size:12px;color:var(--text-normal);margin-top:2px">YouTube Studio에서 <b>[내보내기 ➔ CSV/ZIP]</b>만 누르면 <code>다운로드</code> 폴더에서 0.1초 만에 <b>자동 낚아채기 ➔ 압축해제 ➔ 매칭 ➔ 대시보드 반영</b>까지 완전 무인 처리됩니다.</div>' +
          '</div>' +
        '</div>' +
        '<span class="badge badge-strong-pass" style="font-size:10px">실시간 대기 중</span>' +
      '</div>' +

      '<div style="display:flex;gap:12px;margin-top:14px;flex-wrap:wrap;align-items:center">' +
        '<span class="badge badge-strong-pass">총 CTR 연결 완료: ' + totalWithDataCount + '개 영상</span>' +
        '<span class="badge badge-pass">신규 수집: ' + (scan.imported || 0) + '개</span>' +
        '<span class="badge badge-pass">기존 유지: ' + (scan.unchanged || 0) + '개</span>' +
        (scan.archived ? '<span class="badge badge-pass" title="반영 완료된 원본 CSV 폴더를 imports/youtube-studio-archive로 자동 이동">📦 폴더 정리: ' + scan.archived + '개</span>' : '') +
        (scan.skipped && scan.skipped.length > 0 ? '<span class="badge badge-hold">스킵/미연결: ' + scan.skipped.length + '개</span>' : '') +
      '</div>' +
      '<div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap">' +
        '<button class="tab-pill studio-filter-btn' + (gStudioFilter === 'LONGFORM' ? ' active' : '') + '" data-filter="LONGFORM">📺 롱폼 (' + allItems.filter(i => i.format !== 'SHORTS').length + ')</button>' +
        '<button class="tab-pill studio-filter-btn' + (gStudioFilter === 'SHORTS' ? ' active' : '') + '" data-filter="SHORTS">📱 쇼츠 (' + allItems.filter(i => i.format === 'SHORTS').length + ')</button>' +
        '<button class="tab-pill studio-filter-btn' + (gStudioFilter === 'HAS_DATA' ? ' active' : '') + '" data-filter="HAS_DATA">✨ CTR 수집 완료 (' + totalWithDataCount + ')</button>' +
        '<button class="tab-pill studio-filter-btn' + (gStudioFilter === 'ALL' ? ' active' : '') + '" data-filter="ALL">전체 보기 (' + allItems.length + ')</button>' +
      '</div>' +
    '</div>' +
    (gStudioViewMode === 'TABLE' ? tableViewHtml : thumbCards) +
  '</div>';
}

function bindStudioEvents() {
  document.querySelectorAll('.btn-studio-view-toggle').forEach(btn => {
    btn.onclick = () => {
      gStudioViewMode = btn.dataset.mode;
      try { localStorage.setItem('ihm_studio_view_mode', gStudioViewMode); } catch (_) {}
      renderCurrentTab();
    };
  });
  const rescanBtn = document.getElementById('btn-studio-rescan');
  if (rescanBtn) {
    rescanBtn.onclick = async () => {
      rescanBtn.disabled = true;
      rescanBtn.textContent = '스캔 중...';
      try {
        const res = await fetch('/api/studio-scan', {method: 'POST'});
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || '스캔 실패');
        if (gDashboard) {
          gDashboard.studioFolderScan = data.scan;
          gDashboard.videoReachManual = data.videoReachManual;
        }
        showToast('Studio 폴더를 스캔하여 CTR 데이터를 갱신했습니다! (신규: ' + (data.scan.imported || 0) + ', 유지: ' + (data.scan.unchanged || 0) + ')');
        renderCurrentTab();
      } catch (err) {
        alert('Studio 스캔 오류: ' + err.message);
      } finally {
        rescanBtn.disabled = false;
        rescanBtn.textContent = '↻ Studio 폴더 즉시 재스캔';
      }
    };
  }

  document.querySelectorAll('.studio-filter-btn').forEach(btn => {
    btn.onclick = () => {
      gStudioFilter = btn.dataset.filter;
      try { localStorage.setItem('ihm_studio_filter', gStudioFilter); } catch (_) {}
      renderCurrentTab();
    };
  });
}

/* TAB: CTR VS RETENTION 4-QUADRANT MATRIX & ACTION HUB */
function computeMatrixDataset() {
  const d = gDashboard || {};
  const allVideos = d.recentVideos || [];
  const performanceMap = new Map((d.videoPerformance || []).map(p => [p.video, p]));
  const reachManual = d.videoReachManual?.videos || {};
  const packages = d.packagingRegistry?.items || [];
  const packageMap = new Map(packages.map(pkg => [pkg.videoId, pkg]));

  // 1. Minimum Sample Size Parameters (Configurable)
  // 2026-10-02 parity fix: this was 100 while scripts/matrix-diagnosis.mjs (the server-side
  // twin of this function, used by /api/matrix/data) has always used 30 — "default 30 for
  // early growth channels" per its own comment. The mismatch meant videos the server
  // confidently classified into a quadrant were instead stuck in LOW_SAMPLE on the client,
  // found via a same-snapshot parity check (feeding identical gDashboard data to both
  // functions and diffing the output) while fixing the separate dynamic-CTR-threshold bug.
  const minImpressions = 30;
  const minViews = 10;

  // Dynamic (channel-relative) Q1/Q2/Q3/Q4 thresholds — mirrors scripts/matrix-diagnosis.mjs
  // calcTrimmedWeightedStats() exactly (2026-10-02 fix). Before this, the Matrix tab always
  // used hardcoded 6.0%/42%/70% regardless of channel size, which silently hid every real Q1
  // video on a small channel (this channel's own 5%-trimmed, impression/view-weighted average
  // is far below 6.0% CTR) — found when a user couldn't see Q1 videos onscreen that the
  // server's own /api/matrix/data endpoint (which already did this calculation, but was never
  // wired to the UI) reported. A lightweight pre-scan computes the same stats the main loop
  // below would derive anyway, just early enough to resolve the threshold before quadrant
  // assignment needs it.
  const preScan = [];
  for (const v of allVideos) {
    const perf = performanceMap.get(v.videoId) || {};
    const reach = reachManual[v.videoId] || {};
    const pkg = packageMap.get(v.videoId) || {};
    const durationSec = Number(v.durationSeconds || perf.durationSeconds || 0);
    const isShort = (v.format || resolveVideoFormat({...v, durationSeconds: durationSec}, null)) === 'SHORTS';
    const views = Number(perf.views || v.statistics?.viewCount || 0);
    let retentionRate = 0;
    let hasValidRetention = (views >= minViews);
    if (perf.averageViewPercentage != null && Number(perf.averageViewPercentage) > 0) {
      retentionRate = Number(perf.averageViewPercentage);
    } else if (perf.averageViewDuration != null && durationSec > 0) {
      retentionRate = Math.min(100, Math.round((Number(perf.averageViewDuration) / durationSec) * 1000) / 10);
    } else {
      hasValidRetention = false;
    }
    let ctr = null, impressions = 0, hasRealCtr = false;
    const windows = reach.windows || {};
    const periods = reach.periods || {};
    if (windows['28d'] && windows['28d'].ctr != null) {
      ctr = Number(windows['28d'].ctr); impressions = Number(windows['28d'].impressions || 0); hasRealCtr = true;
    } else if (windows['lifetime'] && windows['lifetime'].ctr != null) {
      ctr = Number(windows['lifetime'].ctr); impressions = Number(windows['lifetime'].impressions || 0); hasRealCtr = true;
    } else if (windows['first_48h'] && windows['first_48h'].ctr != null) {
      ctr = Number(windows['first_48h'].ctr); impressions = Number(windows['first_48h'].impressions || 0); hasRealCtr = true;
    } else {
      const latestPeriod = pickLatestPeriod(periods);
      if (latestPeriod) { ctr = Number(latestPeriod.ctr); impressions = Number(latestPeriod.impressions || 0); hasRealCtr = true; }
    }
    preScan.push({ format: isShort ? 'SHORTS' : 'LONGFORM', views, impressions, ctr, hasRealCtr, retentionRate, hasValidRetention });
  }

  function calcTrimmedWeightedStats(statItems) {
    if (!statItems.length) return { weightedCtr: null, weightedRet: null };
    const sorted = [...statItems].sort((a, b) => a.views - b.views);
    const trimCount = Math.floor(sorted.length * 0.05);
    const trimmed = sorted.slice(trimCount, sorted.length - trimCount || sorted.length);
    const totalImpressions = trimmed.reduce((acc, x) => acc + (x.impressions || 0), 0);
    const totalClicks = trimmed.reduce((acc, x) => acc + ((x.impressions || 0) * (x.ctr || 0) / 100), 0);
    const weightedCtr = totalImpressions > 0 ? Math.round(((totalClicks / totalImpressions) * 100) * 10) / 10 : null;
    const totalViews = trimmed.reduce((acc, x) => acc + x.views, 0);
    const totalRetWeight = trimmed.reduce((acc, x) => acc + (x.views * x.retentionRate), 0);
    const weightedRet = totalViews > 0 ? Math.round((totalRetWeight / totalViews) * 10) / 10 : null;
    return { weightedCtr, weightedRet };
  }

  const verifiedLongPreScan = preScan.filter(x => x.format === 'LONGFORM' && x.hasRealCtr && x.hasValidRetention);
  const verifiedShortsPreScan = preScan.filter(x => x.format === 'SHORTS' && x.hasRealCtr && x.hasValidRetention);
  const dynamicStatsLong = calcTrimmedWeightedStats(verifiedLongPreScan);
  const dynamicStatsShorts = calcTrimmedWeightedStats(verifiedShortsPreScan);

  // A non-null gMatrixCtrThreshold/etc. means the user explicitly moved the slider — that
  // always wins (matches matrix-diagnosis.mjs's customThresholds override precedence).
  // 데이터가 없으면 임의 대신값 대신 null("기준 없음")로 둔다.
  const resolvedCtrThresholdLong = gMatrixCtrThreshold != null ? gMatrixCtrThreshold : dynamicStatsLong.weightedCtr;
  const resolvedCtrThresholdShorts = gMatrixCtrThreshold != null ? gMatrixCtrThreshold : dynamicStatsShorts.weightedCtr;
  const resolvedRetThresholdLong = gMatrixRetThresholdLong != null ? gMatrixRetThresholdLong : dynamicStatsLong.weightedRet;
  const resolvedRetThresholdShorts = gMatrixRetThresholdShorts != null ? gMatrixRetThresholdShorts : dynamicStatsShorts.weightedRet;
  gMatrixResolvedThresholds = { ctr: resolvedCtrThresholdLong, ctrLong: resolvedCtrThresholdLong, ctrShorts: resolvedCtrThresholdShorts, retLong: resolvedRetThresholdLong, retShorts: resolvedRetThresholdShorts };

  const items = [];

  for (const v of allVideos) {
    const videoId = v.videoId;
    if (!videoId) continue;

    const perf = performanceMap.get(videoId) || {};
    const reach = reachManual[videoId] || {};
    const pkg = packageMap.get(videoId) || {};

    // 3. Format Validation (Duration & Role Check)
    const durationSec = Number(v.durationSeconds || perf.durationSeconds || 0);
    // 60초 컷오프만 쓰면 새는 사례가 있다 — 유튜브가 쇼츠 자격 길이를 최대 3분까지 넓혀서,
    // 제작자가 "#쇼츠"를 붙인 진짜 쇼츠인데 실제 길이가 60초를 넘는 영상이 실제로 있다
    // (2026-09-07, 4사분면 매트릭스 "롱폼" 필터에 쇼츠가 섞여 나온다는 지적으로 발견 — 86초짜리
    // "#쇼츠" 영상 2건이 durationSec<=60에 안 걸려서 LONGFORM으로 잘못 분류되고 있었음).
    // 제목에 명시적으로 쇼츠 표시가 있으면 길이와 무관하게 그걸 우선한다.
    const isShort = (v.format || resolveVideoFormat({...v, durationSeconds: durationSec}, null)) === 'SHORTS';

    const views = Number(perf.views || v.statistics?.viewCount || 0);
    const subscribersGained = Number(perf.subscribersGained || 0);

    let retentionRate = 0;
    let hasValidRetention = (views >= minViews);
    if (perf.averageViewPercentage != null && Number(perf.averageViewPercentage) > 0) {
      retentionRate = Number(perf.averageViewPercentage);
    } else if (perf.averageViewDuration != null && durationSec > 0) {
      retentionRate = Math.min(100, Math.round((Number(perf.averageViewDuration) / durationSec) * 1000) / 10);
    } else {
      retentionRate = 0;
      hasValidRetention = false;
    }

    let ctr = null;
    let impressions = 0;
    let hasRealCtr = false;

    const windows = reach.windows || {};
    const periods = reach.periods || {};

    if (windows['28d'] && windows['28d'].ctr != null) {
      ctr = Number(windows['28d'].ctr);
      impressions = Number(windows['28d'].impressions || 0);
      hasRealCtr = true;
    } else if (windows['lifetime'] && windows['lifetime'].ctr != null) {
      ctr = Number(windows['lifetime'].ctr);
      impressions = Number(windows['lifetime'].impressions || 0);
      hasRealCtr = true;
    } else if (windows['first_48h'] && windows['first_48h'].ctr != null) {
      ctr = Number(windows['first_48h'].ctr);
      impressions = Number(windows['first_48h'].impressions || 0);
      hasRealCtr = true;
    } else {
      // periods는 겹치는 Studio 폴더를 계속 가져올 때마다 항목이 쌓인다 — Object.values()[0]은
      // 삽입 순서(=가장 먼저 수집된 오래된 구간)라서 새 데이터를 넣어도 진단이 안 바뀌는 버그였다.
      // endDate가 가장 최신인 구간을 쓰고, 같은 날 끝나면 더 긴 구간을 쓴다.
      const latestPeriod = pickLatestPeriod(periods);
      if (latestPeriod) {
        ctr = Number(latestPeriod.ctr);
        impressions = Number(latestPeriod.impressions || 0);
        hasRealCtr = true;
      }
    }

    const localThumbnails = d.localThumbnails || {};
    const thumb = localThumbnails[videoId]
      ? ('/api/package-image?videoId=' + encodeURIComponent(videoId))
      : (v.thumbnail || pkg.thumbnailUrl || (pkg.thumbnailPath ? ('/api/package-image?id=' + encodeURIComponent(pkg.id)) : ('https://i.ytimg.com/vi/' + videoId + '/mqdefault.jpg')));

    const pubStr = v.scheduledPublishAt || v.publishedAt || pkg.publishedAt || '';
    const pubDate = pubStr ? new Date(pubStr) : null;
    const now = new Date();
    const ageHours = pubDate ? (now.getTime() - pubDate.getTime()) / (1000 * 60 * 60) : 999;
    const is48hWarmup = ageHours >= 0 && ageHours < 48;
    const hasStatisticalSignificance = hasRealCtr && hasValidRetention && !is48hWarmup && impressions >= minImpressions && views >= minViews;

    const ctrThresh = isShort ? resolvedCtrThresholdShorts : resolvedCtrThresholdLong;
    const retThresh = isShort ? resolvedRetThresholdShorts : resolvedRetThresholdLong;

    if (!hasRealCtr) {
      items.push({
        videoId,
        title: v.title || pkg.title || ('영상 ' + videoId),
        thumbnail: thumb,
        format: isShort ? 'SHORTS' : 'LONGFORM',
        views,
        impressions,
        ctr: null,
        hasRealCtr: false,
        retentionRate: Math.round(retentionRate * 10) / 10,
        hasValidRetention,
        hasStatisticalSignificance: false,
        avgDurationSec: Number(perf.averageViewDuration || 0),
        durationSec,
        subscribersGained,
        publishedAt: pubStr,
        ageHours: Math.round(ageHours * 10) / 10,
        is48hWarmup,
        quadrant: 'PENDING_STUDIO',
        tentativeQuadrant: null,
        quadrantLabel: 'Studio CSV 대기',
        actionBadge: '📁 Studio CSV 필요',
        actionHint: '실제 노출수/CTR 데이터가 아직 수집되지 않았습니다. Studio에서 표 데이터를 다운로드하면 자동 연결됩니다.',
        isVerified: false,
      });
      continue;
    }

    if (!hasStatisticalSignificance) {
      if (is48hWarmup) {
        items.push({
          videoId,
          title: v.title || pkg.title || ('영상 ' + videoId),
          thumbnail: thumb,
          format: isShort ? 'SHORTS' : 'LONGFORM',
          views,
          impressions,
          ctr: Math.round((ctr || 0) * 100) / 100,
          hasRealCtr: true,
          retentionRate: Math.round(retentionRate * 10) / 10,
          hasValidRetention: true,
          hasStatisticalSignificance: false,
          avgDurationSec: Number(perf.averageViewDuration || 0),
          durationSec,
          subscribersGained,
          publishedAt: pubStr,
          ageHours: Math.round(ageHours * 10) / 10,
          is48hWarmup: true,
          quadrant: 'WARMUP',
          tentativeQuadrant: 'WARMUP',
          quadrantLabel: '48H 골든타임 집계 중',
          actionBadge: '⏳ 초기 반응 수집 중 (교체 보류)',
          actionHint: '공개 후 ' + Math.floor(ageHours) + '시간 경과. 충성 구독자 초기 반응 집계 중이므로 48시간 데이터 정착 전까지 섣부른 썸네일 교체는 보류하세요.',
          isVerified: false,
        });
        continue;
      }

      items.push({
        videoId,
        title: v.title || pkg.title || ('영상 ' + videoId),
        thumbnail: thumb,
        format: isShort ? 'SHORTS' : 'LONGFORM',
        views,
        impressions,
        ctr: Math.round((ctr || 0) * 100) / 100,
        hasRealCtr: true,
        retentionRate: Math.round(retentionRate * 10) / 10,
        hasValidRetention: false,
        hasStatisticalSignificance: false,
        avgDurationSec: Number(perf.averageViewDuration || 0),
        durationSec,
        subscribersGained,
        publishedAt: pubStr,
        ageHours: Math.round(ageHours * 10) / 10,
        is48hWarmup: false,
        quadrant: 'LOW_SAMPLE',
        tentativeQuadrant: null,
        quadrantLabel: '표본 부족 (노출 ' + impressions + '회 / 조회 ' + views + '회)',
        actionBadge: '📊 표본 수집 중',
        actionHint: '노출수 또는 조회수 모수가 적어 데이터 착시 노이즈가 있습니다. 최소 노출(' + minImpressions + '회+) 확보 후 확정 평가됩니다.',
        isVerified: false,
      });
      continue;
    }

    if (ctrThresh == null || retThresh == null) {
      items.push({
        videoId,
        title: v.title || pkg.title || ('영상 ' + videoId),
        thumbnail: thumb,
        format: isShort ? 'SHORTS' : 'LONGFORM',
        views,
        impressions,
        ctr: Math.round((ctr || 0) * 100) / 100,
        hasRealCtr: true,
        retentionRate: Math.round(retentionRate * 10) / 10,
        hasValidRetention: true,
        hasStatisticalSignificance: true,
        avgDurationSec: Number(perf.averageViewDuration || 0),
        durationSec,
        subscribersGained,
        publishedAt: pubStr,
        ageHours: Math.round(ageHours * 10) / 10,
        is48hWarmup: false,
        quadrant: 'NO_BASELINE',
        tentativeQuadrant: null,
        quadrantLabel: '기준 없음 (표본 부족)',
        actionBadge: '📏 기준선 수집 중',
        actionHint: '같은 형식의 비교 기준선(실측 CTR·시청률)이 아직 없어 사분면을 확정하지 않습니다.',
        isVerified: false,
      });
      continue;
    }

    const highCtr = (ctr || 0) >= ctrThresh;
    const highRet = retentionRate >= retThresh;

    let quadrant = 'Q4';
    let quadrantLabel = '기획 재검토';
    let actionBadge = '⚠️ 소재/타겟 피벗';
    let actionHint = '주제와 타겟 시청자층의 결핍을 재정의하고 다음 기획 시 배제할 패턴으로 학습';

    if (highCtr && highRet) {
      quadrant = 'Q1';
      quadrantLabel = '알고리즘 효자 영상';
      actionBadge = '🏆 후속편/시리즈 확장 1순위';
      actionHint = '알고리즘 추천 폭발 중! 2편 제작, 쇼츠 파생 변형, 재생목록 상단 배치 필수';
    } else if (highCtr && !highRet) {
      quadrant = 'Q2';
      quadrantLabel = '낚시성 의심 / 초반이탈';
      actionBadge = '⚡ 오프닝 5초 후킹 재설계';
      actionHint = '썸네일은 잘 클릭되나 30초 내 이탈 발생. 첫 5초 인트로와 본문 기대치 일치화 필요';
    } else if (!highCtr && highRet) {
      quadrant = 'Q3';
      quadrantLabel = '숨은 보석 영상';
      actionBadge = '💎 썸네일·제목 교체 1순위';
      actionHint = '영상 완성도와 시청 지속률은 극상! 썸네일과 제목만 바꾸면 즉시 역주행 폭발 가능';
    }

    items.push({
      videoId,
      title: v.title || pkg.title || ('영상 ' + videoId),
      thumbnail: thumb,
      format: isShort ? 'SHORTS' : 'LONGFORM',
      views,
      impressions,
      ctr: Math.round((ctr || 0) * 100) / 100,
      hasRealCtr: true,
      retentionRate: Math.round(retentionRate * 10) / 10,
      hasValidRetention: true,
      hasStatisticalSignificance: true,
      avgDurationSec: Number(perf.averageViewDuration || 0),
      durationSec,
      subscribersGained,
      publishedAt: pubStr,
      ageHours: Math.round(ageHours * 10) / 10,
      is48hWarmup: false,
      quadrant,
      tentativeQuadrant: quadrant,
      quadrantLabel,
      actionBadge,
      actionHint,
      isVerified: true,
    });
  }

  return items;
}

function renderMatrixTab() {
  const allItems = computeMatrixDataset();
  const filteredByFormat = allItems.filter(v => {
    if (gMatrixFormatFilter === 'LONGFORM') return v.format === 'LONGFORM';
    if (gMatrixFormatFilter === 'SHORTS') return v.format === 'SHORTS';
    return true;
  });

  const verifiedList = filteredByFormat.filter(v => v.isVerified);
  const q1List = filteredByFormat.filter(v => v.quadrant === 'Q1');
  const q2List = filteredByFormat.filter(v => v.quadrant === 'Q2');
  const q3List = filteredByFormat.filter(v => v.quadrant === 'Q3');
  const q4List = filteredByFormat.filter(v => v.quadrant === 'Q4');
  const warmupList = filteredByFormat.filter(v => v.quadrant === 'WARMUP');
  const pendingStudioList = filteredByFormat.filter(v => v.quadrant === 'PENDING_STUDIO');
  const lowSampleList = filteredByFormat.filter(v => v.quadrant === 'LOW_SAMPLE');

  // Chart renders verified videos + warmup videos
  const chartVideos = filteredByFormat.filter(v => v.hasRealCtr && v.hasValidRetention);

  const displayList = gMatrixQuadrantFilter === 'ALL'
    ? (verifiedList.length > 0 ? verifiedList : filteredByFormat)
    : gMatrixQuadrantFilter === 'VERIFIED'
    ? verifiedList
    : filteredByFormat.filter(v => v.quadrant === gMatrixQuadrantFilter);

  // SVG Scatter plot parameters
  const svgWidth = 960;
  const svgHeight = 460;
  const padLeft = 65;
  const padRight = 35;
  const padTop = 35;
  const padBottom = 45;
  const chartW = svgWidth - padLeft - padRight;
  const chartH = svgHeight - padTop - padBottom;

  const maxCtr = 15;
  const maxRet = 100;

  const getX = (ctrVal) => padLeft + (Math.min(maxCtr, Math.max(0, ctrVal || 0)) / maxCtr) * chartW;
  const getY = (retVal) => (padTop + chartH) - (Math.min(maxRet, Math.max(0, retVal || 0)) / maxRet) * chartH;

  const activeCtrThresh = gMatrixFormatFilter === 'SHORTS' ? gMatrixResolvedThresholds.ctrShorts : gMatrixResolvedThresholds.ctrLong;
  const activeRetThresh = gMatrixFormatFilter === 'SHORTS' ? gMatrixResolvedThresholds.retShorts : gMatrixResolvedThresholds.retLong;
  const hasBaselineLines = activeCtrThresh != null && activeRetThresh != null;
  const threshX = hasBaselineLines ? getX(activeCtrThresh) : null;
  const threshY = hasBaselineLines ? getY(activeRetThresh) : null;

  // SVG Bubbles (verified + warmup with real CTR)
  const bubblesSvg = chartVideos.map(v => {
    const cx = getX(v.ctr);
    const cy = getY(v.retentionRate);
    const r = Math.max(5, Math.min(22, 5 + Math.log10(v.views + 1) * 3.5));

    let stroke = '#8b5cf6';
    let fill = 'rgba(139, 92, 246, 0.3)';
    let strokeDash = 'none';

    if (v.quadrant === 'WARMUP') {
      stroke = '#ffb703';
      fill = 'rgba(255, 183, 3, 0.45)';
      strokeDash = '4,2';
    } else if (v.quadrant === 'Q1') {
      stroke = '#00f0ff';
      fill = 'rgba(0, 240, 255, 0.4)';
    } else if (v.quadrant === 'Q2') {
      stroke = '#ffd166';
      fill = 'rgba(255, 209, 102, 0.4)';
    } else if (v.quadrant === 'Q3') {
      stroke = '#10b981';
      fill = 'rgba(16, 185, 129, 0.55)';
    }

    return '<circle class="matrix-bubble" cx="' + cx + '" cy="' + cy + '" r="' + r + '" fill="' + fill + '" stroke="' + stroke + '" stroke-width="2" stroke-dasharray="' + strokeDash + '" ' +
      'data-video-id="' + esc(v.videoId) + '" ' +
      'data-title="' + encodeURIComponent(v.title) + '" ' +
      'data-ctr="' + (v.ctr != null ? v.ctr : '대기') + '" ' +
      'data-ret="' + v.retentionRate + '" ' +
      'data-views="' + v.views + '" ' +
      'data-format="' + v.format + '" ' +
      'data-quadrant="' + v.quadrant + '" ' +
      'data-quadrant-label="' + encodeURIComponent(v.quadrantLabel) + '" ' +
      'data-thumb="' + encodeURIComponent(v.thumbnail) + '" ' +
      'data-action="' + encodeURIComponent(v.actionBadge) + '"/>';
  }).join('');

  return '<div class="bento-grid">' +
    /* HEADER SUMMARY CARD */
    '<div class="bento-card highlight-cyan col-12">' +
      '<div style="display:flex; justify-content:space-between; align-items:flex-start; flex-wrap:wrap; gap:16px;">' +
        '<div>' +
          '<div class="card-title" style="color:var(--accent-cyan)">STRICT VERIFIED DATA // ALGORITHM 4-QUADRANT MATRIX</div>' +
          '<h2 style="font-family:var(--font-display); font-size:24px; color:#fff; margin-top:2px">📊 CTR vs 시청 지속률 4사분면 진단 매트릭스 & 액션 허브</h2>' +
          '<p style="color:var(--text-normal); margin-top:4px; font-size:13px">가짜 추정치를 전면 배제하고, <b>Studio CSV 실측 CTR</b>과 <b>유효 표본(조회수 10회 이상)</b>이 확보된 영상만 엄격하게 사분면에 배치합니다.</p>' +
        '</div>' +
        '<div style="display:flex; gap:8px; flex-wrap:wrap; align-items:center;">' +
          '<span class="badge badge-pass" style="font-size:12px; padding:6px 12px;">🟢 실측 검증 완료 ' + verifiedList.length + '개</span>' +
          (warmupList.length > 0 ? '<span class="badge" style="border-color:var(--accent-amber); color:var(--accent-amber); font-size:12px; padding:6px 12px; background:rgba(255,183,3,0.1);">⏳ 48H 집계중 ' + warmupList.length + '개</span>' : '') +
          (pendingStudioList.length > 0 ? '<span class="badge" style="border-color:var(--accent-violet); color:var(--accent-violet); font-size:12px; padding:6px 12px;">📁 Studio CSV 대기 ' + pendingStudioList.length + '개</span>' : '') +
          (lowSampleList.length > 0 ? '<span class="badge badge-hold" style="font-size:12px; padding:6px 12px;">📊 표본 부족 ' + lowSampleList.length + '개</span>' : '') +
        '</div>' +
      '</div>' +

      /* FILTER & THRESHOLD STRIP */
      '<div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:12px; margin-top:18px; padding-top:14px; border-top:1px solid var(--border-subtle);">' +
        '<div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">' +
          '<span style="font-size:11px; font-weight:700; color:var(--text-muted);">포맷 필터:</span>' +
          '<button class="tab-pill btn-matrix-format' + (gMatrixFormatFilter === 'ALL' ? ' active' : '') + '" data-format="ALL">전체 (' + allItems.length + ')</button>' +
          '<button class="tab-pill btn-matrix-format' + (gMatrixFormatFilter === 'LONGFORM' ? ' active' : '') + '" data-format="LONGFORM">롱폼 (' + allItems.filter(v => v.format === 'LONGFORM').length + ')</button>' +
          '<button class="tab-pill btn-matrix-format' + (gMatrixFormatFilter === 'SHORTS' ? ' active' : '') + '" data-format="SHORTS">쇼츠 (' + allItems.filter(v => v.format === 'SHORTS').length + ')</button>' +
        '</div>' +

        '<div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">' +
          '<span style="font-size:11px; font-weight:700; color:var(--text-muted);">사분면 필터:</span>' +
          '<button class="tab-pill btn-matrix-quadrant' + (gMatrixQuadrantFilter === 'ALL' || gMatrixQuadrantFilter === 'VERIFIED' ? ' active' : '') + '" data-quadrant="VERIFIED">🟢 실측 검증 (' + verifiedList.length + ')</button>' +
          '<button class="tab-pill btn-matrix-quadrant' + (gMatrixQuadrantFilter === 'Q1' ? ' active' : '') + '" data-quadrant="Q1">🏆 Q1 효자 (' + q1List.length + ')</button>' +
          '<button class="tab-pill btn-matrix-quadrant' + (gMatrixQuadrantFilter === 'Q2' ? ' active' : '') + '" data-quadrant="Q2">⚡ Q2 이탈 (' + q2List.length + ')</button>' +
          '<button class="tab-pill btn-matrix-quadrant' + (gMatrixQuadrantFilter === 'Q3' ? ' active' : '') + '" data-quadrant="Q3" style="' + (gMatrixQuadrantFilter === 'Q3' ? 'border-color:var(--accent-emerald);color:var(--accent-emerald);' : '') + '">💎 Q3 숨은보석 (' + q3List.length + ')</button>' +
          '<button class="tab-pill btn-matrix-quadrant' + (gMatrixQuadrantFilter === 'Q4' ? ' active' : '') + '" data-quadrant="Q4">⚠️ Q4 재검토 (' + q4List.length + ')</button>' +
          (warmupList.length > 0 ? '<button class="tab-pill btn-matrix-quadrant' + (gMatrixQuadrantFilter === 'WARMUP' ? ' active' : '') + '" data-quadrant="WARMUP" style="' + (gMatrixQuadrantFilter === 'WARMUP' ? 'border-color:var(--accent-amber);color:var(--accent-amber);' : '') + '">⏳ 48H 집계중 (' + warmupList.length + ')</button>' : '') +
          (pendingStudioList.length > 0 ? '<button class="tab-pill btn-matrix-quadrant' + (gMatrixQuadrantFilter === 'PENDING_STUDIO' ? ' active' : '') + '" data-quadrant="PENDING_STUDIO">📁 Studio 대기 (' + pendingStudioList.length + ')</button>' : '') +
        '</div>' +

        '<div style="display:flex; gap:12px; align-items:center; flex-wrap:wrap; font-size:12px;">' +
          '<label style="display:flex; align-items:center; gap:4px; color:var(--accent-cyan);">CTR 기준: <input type="number" id="input-matrix-ctr-thresh" value="' + (activeCtrThresh != null ? activeCtrThresh : '') + '" placeholder="기준 없음" step="0.5" min="1" max="20" style="width:65px; padding:3px 6px; font-size:12px;">%</label>' +
          '<label style="display:flex; align-items:center; gap:4px; color:var(--accent-magenta);">지속률 기준: <input type="number" id="input-matrix-ret-thresh" value="' + (activeRetThresh != null ? activeRetThresh : '') + '" placeholder="기준 없음" step="5" min="10" max="95" style="width:65px; padding:3px 6px; font-size:12px;">%</label>' +
        '</div>' +
      '</div>' +
    '</div>' +

    /* INTERACTIVE SVG 4-QUADRANT MATRIX CHART */
    '<div class="bento-card col-12" style="padding:16px;">' +
      '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">' +
        '<div class="card-title" style="color:var(--accent-cyan)">SCATTER PLOT INTERACTIVE CANVAS (버블 클릭 시 AI 처방전 모달 열람)</div>' +
        '<div style="font-size:11px; color:var(--text-muted)">※ Studio CSV 실제 CTR이 등록된 검증 영상만 산점도에 표시됩니다. (현재 ' + chartVideos.length + '개 등록)</div>' +
      '</div>' +

      '<div class="matrix-svg-container" style="position:relative;">' +
        '<svg viewBox="0 0 ' + svgWidth + ' ' + svgHeight + '" style="width:100%; height:100%; display:block;">' +
          '<defs>' +
            '<radialGradient id="grad-q1" cx="100%" cy="0%" r="90%"><stop offset="0%" stop-color="rgba(0,240,255,0.14)"/><stop offset="100%" stop-color="rgba(0,240,255,0.01)"/></radialGradient>' +
            '<radialGradient id="grad-q2" cx="100%" cy="100%" r="90%"><stop offset="0%" stop-color="rgba(255,209,102,0.12)"/><stop offset="100%" stop-color="rgba(255,209,102,0.01)"/></radialGradient>' +
            '<radialGradient id="grad-q3" cx="0%" cy="0%" r="90%"><stop offset="0%" stop-color="rgba(16,185,129,0.16)"/><stop offset="100%" stop-color="rgba(16,185,129,0.01)"/></radialGradient>' +
            '<radialGradient id="grad-q4" cx="0%" cy="100%" r="90%"><stop offset="0%" stop-color="rgba(139,92,246,0.12)"/><stop offset="100%" stop-color="rgba(139,92,246,0.01)"/></radialGradient>' +
          '</defs>' +

          /* Quadrant Tint Rectangles */
          (hasBaselineLines ? (
            '<rect x="' + threshX + '" y="' + padTop + '" width="' + (padLeft + chartW - threshX) + '" height="' + (threshY - padTop) + '" fill="url(#grad-q1)"/>' +
            '<rect x="' + threshX + '" y="' + threshY + '" width="' + (padLeft + chartW - threshX) + '" height="' + (padTop + chartH - threshY) + '" fill="url(#grad-q2)"/>' +
            '<rect x="' + padLeft + '" y="' + padTop + '" width="' + (threshX - padLeft) + '" height="' + (threshY - padTop) + '" fill="url(#grad-q3)"/>' +
            '<rect x="' + padLeft + '" y="' + threshY + '" width="' + (threshX - padLeft) + '" height="' + (padTop + chartH - threshY) + '" fill="url(#grad-q4)"/>'
          ) : '') +

          /* Quadrant Watermark Labels */
          '<text x="' + (padLeft + chartW - 14) + '" y="' + (padTop + 24) + '" text-anchor="end" fill="rgba(0,240,255,0.7)" font-family="var(--font-display)" font-size="14" font-weight="800">🏆 Q1. 알고리즘 효자 영상 (High CTR · High Retention)</text>' +
          '<text x="' + (padLeft + chartW - 14) + '" y="' + (padTop + chartH - 14) + '" text-anchor="end" fill="rgba(255,209,102,0.7)" font-family="var(--font-display)" font-size="14" font-weight="800">⚡ Q2. 낚시성 의심/초반이탈 (High CTR · Low Retention)</text>' +
          '<text x="' + (padLeft + 14) + '" y="' + (padTop + 24) + '" text-anchor="start" fill="rgba(16,185,129,0.9)" font-family="var(--font-display)" font-size="14" font-weight="900">💎 Q3. 숨은 보석 영상 ➔ 썸네일 교체 1순위! (Low CTR · High Retention)</text>' +
          '<text x="' + (padLeft + 14) + '" y="' + (padTop + chartH - 14) + '" text-anchor="start" fill="rgba(139,92,246,0.6)" font-family="var(--font-display)" font-size="14" font-weight="800">⚠️ Q4. 기획 재검토 (Low CTR · Low Retention)</text>' +

          /* Grid Ticks & Lines */
          [20, 40, 60, 80, 100].map(rVal => {
            const y = getY(rVal);
            return '<line x1="' + padLeft + '" y1="' + y + '" x2="' + (padLeft + chartW) + '" y2="' + y + '" stroke="rgba(255,255,255,0.05)" stroke-width="1"/>' +
              '<text x="' + (padLeft - 10) + '" y="' + (y + 4) + '" text-anchor="end" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10">' + rVal + '%</text>';
          }).join('') +

          [3, 6, 9, 12, 15].map(cVal => {
            const x = getX(cVal);
            return '<line x1="' + x + '" y1="' + padTop + '" x2="' + x + '" y2="' + (padTop + chartH) + '" stroke="rgba(255,255,255,0.05)" stroke-width="1"/>' +
              '<text x="' + x + '" y="' + (padTop + chartH + 18) + '" text-anchor="middle" fill="var(--text-muted)" font-family="var(--font-mono)" font-size="10">' + cVal + '%</text>';
          }).join('') +

          /* Threshold Dashed Dividing Crosshairs */
          (hasBaselineLines ? (
            '<line x1="' + threshX + '" y1="' + padTop + '" x2="' + threshX + '" y2="' + (padTop + chartH) + '" stroke="var(--accent-cyan)" stroke-width="1.8" stroke-dasharray="6,4"/>' +
            '<line x1="' + padLeft + '" y1="' + threshY + '" x2="' + (padLeft + chartW) + '" y2="' + threshY + '" stroke="var(--accent-magenta)" stroke-width="1.8" stroke-dasharray="6,4"/>'
          ) : '') +

          /* Axis Main Lines */
          '<line x1="' + padLeft + '" y1="' + padTop + '" x2="' + padLeft + '" y2="' + (padTop + chartH) + '" stroke="var(--border-active)" stroke-width="2"/>' +
          '<line x1="' + padLeft + '" y1="' + (padTop + chartH) + '" x2="' + (padLeft + chartW) + '" y2="' + (padTop + chartH) + '" stroke="var(--border-active)" stroke-width="2"/>' +

          /* Axis Titles */
          '<text x="' + (padLeft + chartW / 2) + '" y="' + (padTop + chartH + 36) + '" text-anchor="middle" fill="var(--accent-cyan)" font-family="var(--font-mono)" font-size="11" font-weight="700">실제 노출 클릭률 (CTR %) ➔</text>' +
          '<text x="' + (padLeft - 40) + '" y="' + (padTop + chartH / 2) + '" text-anchor="middle" fill="var(--accent-magenta)" font-family="var(--font-mono)" font-size="11" font-weight="700" transform="rotate(-90 ' + (padLeft - 40) + ' ' + (padTop + chartH / 2) + ')">▲ 평균 시청 지속률 (Retention %)</text>' +

          /* Video Bubbles */
          bubblesSvg +
        '</svg>' +

        /* Floating Tooltip Container */
        '<div id="matrix-chart-tooltip" class="matrix-tooltip"></div>' +
      '</div>' +
    '</div>' +

    /* 4-QUADRANT ACTION HUB BENTO GRID */
    '<div class="bento-card col-12">' +
      '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:16px;">' +
        '<div>' +
          '<div class="card-title" style="color:var(--accent-emerald)">ACTION HUB (사분면별 최적화 작업 허브)</div>' +
          '<h3 style="font-family:var(--font-display); font-size:18px; color:#fff; margin-top:2px;">사분면별 진단 대상 영상 (' + displayList.length + '개)</h3>' +
        '</div>' +
      '</div>' +

      '<div style="display:grid; grid-template-columns:repeat(auto-fill, minmax(320px, 1fr)); gap:14px;">' +
        displayList.map(v => {
          let bColor = 'var(--accent-violet)';
          let badgeClass = 'quadrant-pill-q4';
          if (v.quadrant === 'WARMUP') { bColor = 'var(--accent-amber)'; badgeClass = 'badge-hold'; }
          else if (v.quadrant === 'PENDING_STUDIO') { bColor = 'var(--accent-violet)'; badgeClass = 'tag-chip'; }
          else if (v.quadrant === 'LOW_SAMPLE') { bColor = 'var(--accent-amber)'; badgeClass = 'badge-hold'; }
          else if (v.quadrant === 'Q1') { bColor = 'var(--accent-cyan)'; badgeClass = 'quadrant-pill-q1'; }
          else if (v.quadrant === 'Q2') { bColor = 'var(--accent-amber)'; badgeClass = 'quadrant-pill-q2'; }
          else if (v.quadrant === 'Q3') { bColor = 'var(--accent-emerald)'; badgeClass = 'quadrant-pill-q3'; }

          const ctrDisplay = v.hasRealCtr ? (v.ctr + '% ✓ (실측)') : '<span style="color:var(--text-muted)">Studio 대기</span>';

          return '<div style="background:#080c14; border:1px solid ' + (v.quadrant === 'WARMUP' ? 'var(--accent-amber)' : v.quadrant === 'Q3' ? 'var(--accent-emerald)' : 'var(--border-subtle)') + '; border-radius:12px; padding:14px; display:flex; flex-direction:column; justify-content:space-between; position:relative; box-shadow:' + (v.quadrant === 'WARMUP' ? '0 0 16px rgba(255,183,3,0.15)' : v.quadrant === 'Q3' ? '0 0 16px rgba(16,185,129,0.15)' : 'none') + ';">' +
            '<div>' +
              '<div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">' +
                '<span class="badge ' + badgeClass + '" style="font-size:10px;">' + (v.quadrant === 'WARMUP' ? '⏳ 48H 집계중' : v.quadrant === 'PENDING_STUDIO' ? '📁 Studio 대기' : v.quadrant === 'LOW_SAMPLE' ? '📊 표본 부족' : esc(v.quadrant)) + ' · ' + esc(v.quadrantLabel) + '</span>' +
                '<span class="tag-chip" style="font-size:10px;">' + esc(v.format) + '</span>' +
              '</div>' +
              '<div style="display:flex; gap:10px; margin-bottom:10px;">' +
                '<img src="' + esc(v.thumbnail) + '" style="width:96px; height:54px; object-fit:cover; border-radius:6px; flex-shrink:0; background:#000;">' +
                '<div style="flex:1; min-width:0;">' +
                  '<div style="font-weight:700; font-size:13px; color:var(--text-bright); line-height:1.35; overflow:hidden; display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; margin-bottom:4px;">' + esc(v.title) + '</div>' +
                  '<div class="card-subtext" style="font-size:11px;">조회수 ' + fmt.format(v.views) + '회 · ' + (v.durationSec ? (Math.floor(v.durationSec/60) + '분 ' + (v.durationSec%60) + '초') : '') + '</div>' +
                '</div>' +
              '</div>' +

              '<div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; background:#05070c; padding:8px 10px; border-radius:8px; border:1px solid var(--border-subtle); margin-bottom:10px; font-size:11px;">' +
                '<div>노출 클릭률 (CTR): <b style="color:' + bColor + '">' + ctrDisplay + '</b></div>' +
                '<div>시청지속률: <b style="color:var(--text-bright)">' + (v.hasValidRetention ? (v.retentionRate + '%') : '<span style="color:var(--text-muted)">표본 미달</span>') + '</b></div>' +
              '</div>' +

              '<div style="font-size:11px; color:var(--text-normal); margin-bottom:10px; line-height:1.4;">' +
                '💡 ' + esc(v.actionHint) +
              '</div>' +
            '</div>' +

            '<div style="display:flex; gap:6px; flex-wrap:wrap; justify-content:flex-end;">' +
              (v.quadrant === 'PENDING_STUDIO' ? 
                '<button class="btn btn-sm btn-cyan btn-open-tab" data-target-tab="tab-studio" style="font-size:11px; padding:6px 12px;">📁 Studio CSV 가져오기</button>' : '') +
              (v.quadrant === 'Q3' ? 
                '<button class="btn btn-sm btn-cyan btn-send-to-ab" data-video-id="' + esc(v.videoId) + '" data-title="' + encodeURIComponent(v.title) + '" data-thumb="' + encodeURIComponent(v.thumbnail) + '" style="font-size:11px; padding:6px 12px; font-weight:800; background:linear-gradient(135deg, rgba(16,185,129,0.3), rgba(0,240,255,0.2)); border-color:var(--accent-emerald); color:#fff;">🎯 A/B 시뮬레이터로 썸네일 개선</button>' : '') +
              (v.isVerified ?
                '<button class="btn btn-sm btn-matrix-diagnose" data-video-id="' + esc(v.videoId) + '" style="font-size:11px; padding:6px 10px;">🤖 AI 처방전</button>' : '') +
            '</div>' +
          '</div>';
        }).join('') +
      '</div>' +
    '</div>' +
  '</div>';
}



/* STUDIO RPA CUSTOM METRIC COLLECTOR MODAL */
/* STUDIO DIRECT EXPORT & AUTO-INGEST MODAL */
function openStudioRpaModal() {
  let modalHtml = 
    '<div style="display:flex; flex-direction:column; gap:16px;">' +
      /* Header Banner */
      '<div style="background:linear-gradient(135deg, rgba(0,240,255,0.1), rgba(255,42,109,0.06)); border:1px solid var(--accent-cyan); border-radius:12px; padding:16px;">' +
        '<div class="card-title" style="color:var(--accent-cyan)">⚡ YOUTUBE STUDIO REAL-TIME DATA INGEST</div>' +
        '<h3 style="font-family:var(--font-display); font-size:18px; color:#fff; margin-top:2px;">YouTube Studio 실측 데이터 1초 가져오기</h3>' +
        '<p style="font-size:12px; color:var(--text-normal); margin-top:4px; line-height:1.5;">' +
          '원클릭으로 스튜디오 분석 창을 열고 <b>[고급 모드 ➔ 우상단 내보내기 ➔ CSV]</b>를 누르면, 대시보드 <b>실시간 감시기가 0.1초 만에 낚아채서 4사분면 매트릭스와 전체 통계에 즉시 자동 반영</b>합니다.' +
        '</p>' +
      '</div>' +

      /* 3-Step Visual Workflow */
      '<div style="display:grid; grid-template-columns:repeat(3, 1fr); gap:10px;">' +
        '<div style="background:#080c14; border:1px solid var(--border-subtle); border-radius:10px; padding:12px; text-align:center;">' +
          '<div style="font-size:20px; margin-bottom:4px;">1️⃣</div>' +
          '<div style="font-weight:700; font-size:12px; color:#fff;">스튜디오 열기</div>' +
          '<div style="font-size:11px; color:var(--text-muted); margin-top:2px;">아래 버튼 클릭 시 평소 크롬에서 즉시 열림</div>' +
        '</div>' +
        '<div style="background:#080c14; border:1px solid var(--border-subtle); border-radius:10px; padding:12px; text-align:center;">' +
          '<div style="font-size:20px; margin-bottom:4px;">2️⃣</div>' +
          '<div style="font-weight:700; font-size:12px; color:#fff;">내보내기 클릭</div>' +
          '<div style="font-size:11px; color:var(--text-muted); margin-top:2px;">우상단 [내보내기 ➔ CSV] 1번 클릭</div>' +
        '</div>' +
        '<div style="background:#080c14; border:1px solid var(--border-subtle); border-radius:10px; padding:12px; text-align:center;">' +
          '<div style="font-size:20px; margin-bottom:4px;">3️⃣</div>' +
          '<div style="font-weight:700; font-size:12px; color:var(--accent-emerald);">0.1초 자동 반영</div>' +
          '<div style="font-size:11px; color:var(--text-muted); margin-top:2px;">대시보드 실시간 감시기가 즉시 병합</div>' +
        '</div>' +
      '</div>' +

      /* Live Watcher Active Status */
      '<div style="background:rgba(16,185,129,0.08); border:1px solid rgba(16,185,129,0.3); border-radius:10px; padding:12px 16px; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:10px;">' +
        '<div style="display:flex; align-items:center; gap:10px;">' +
          '<span class="pulse-dot" style="background:var(--accent-emerald); box-shadow:0 0 10px var(--accent-emerald);"></span>' +
          '<div style="font-size:12px; color:#fff;"><b>실시간 다운로드 감시기 가동 중</b> <span style="color:var(--text-muted); font-size:11px;">(Downloads 폴더 감시)</span></div>' +
        '</div>' +
        '<span class="badge badge-strong-pass" style="font-size:10px;">LIVE ACTIVE</span>' +
      '</div>' +

      /* Action Buttons */
      '<div style="display:flex; justify-content:flex-end; gap:10px; margin-top:6px;">' +
        '<button class="btn btn-sm" onclick="closeModal()" style="border-color:var(--border-subtle);">닫기</button>' +
        '<button class="btn btn-magenta" id="btn-open-studio-direct-link" style="padding:10px 24px; font-weight:800; font-size:13px;">' +
          '🚀 YouTube Studio에서 내보내기 열기' +
        '</button>' +
      '</div>' +
    '</div>';

  openModal('⚡ YouTube Studio 실측 데이터 1초 가져오기', modalHtml);
  bindStudioRpaModalEvents();
}

function bindStudioRpaModalEvents() {
  const directBtn = document.getElementById('btn-open-studio-direct-link');
  if (directBtn) {
    directBtn.onclick = () => {
      const channelId = gDashboard?.channel?.id || 'UCwNrEdm2jYAtUlfHVvH3WQw';
      const url = 'https://studio.youtube.com/channel/' + channelId + '/analytics/tab-overview';
      window.open(url, '_blank');
      showToast('스튜디오 창이 열렸습니다. 우상단 [내보내기 ➔ CSV]를 클릭하시면 0.1초 만에 자동 반영됩니다!');
    };
  }
}

/* TAB: 썸네일 느낌 (2026-12-19 대표님 확정)
   대표님이 모아 둔 경쟁 롱폼 썸네일을 유튜브 피드처럼 보며 "내가 봤다면 이래서 눌렀을 것 같다"를 적는 곳.
   답을 미리 보이지 않는다: 평소 대비 배수는 서버가 반응을 저장한 영상에만 넣어 보낸다(없는 영상은 ratio 칸 자체가 없다).
   화면은 서버 알림·동기화 때 통째로 다시 그려지므로, 적던 글은 입력할 때마다 gThumbNotesDrafts와 localStorage에 담고 다시 그릴 때 채운다.
   저장에 성공해야 초안을 지운다. 저장 로직은 scripts/thumb-impressions.mjs. */
let gThumbNotes = null;
let gThumbNotesView = '';
let gThumbNotesFilter = 'left';
let gThumbNotesOpenId = '';
let gThumbNotesShown = 24;
let gThumbNotesDrafts = (function() {
  try {
    const d = JSON.parse(localStorage.getItem('ihm_thumb_notes_drafts') || '{}');
    return d && typeof d === 'object' ? d : {};
  } catch (_) { return {}; }
})();
let gThumbNotesError = null;
let gThumbNotesBusy = false;
let gThumbNotesLoadError = '';
let gThumbNotesDeleteArm = '';
let gThumbNotesResizeBound = false;
let gThumbNotesCols = 0;
const THUMB_NOTES_FIELDS = ['who', 'curious', 'gain', 'thought', 'free'];
const THUMB_NOTES_PAGE = 24;

function thumbNotesPersist() {
  try { localStorage.setItem('ihm_thumb_notes_drafts', JSON.stringify(gThumbNotesDrafts)); } catch (_) {}
}

function thumbNotesEpisode() {
  const eps = gThumbNotes && gThumbNotes.episodes;
  return eps && eps.length ? eps[0] : null;
}

function thumbNotesEffectiveView() {
  return gThumbNotesView || (thumbNotesEpisode() ? 'episode' : 'all');
}

function thumbNotesCols() {
  const w = (typeof window !== 'undefined' && window.innerWidth) || 1200;
  return w < 560 ? 1 : (w < 900 ? 2 : 3);
}

function thumbNotesFmtViews(n) {
  if (typeof n !== 'number') return '조회수 기록 없음';
  if (n >= 10000) return '조회수 ' + (Math.round(n / 1000) / 10) + '만회';
  return '조회수 ' + fmt.format(n) + '회';
}

function thumbNotesAgo(iso) {
  const t = Date.parse(iso || '');
  if (!t) return '올린 때 모름';
  const days = Math.floor((Date.now() - t) / 86400000);
  if (days < 1) return '오늘';
  if (days < 30) return days + '일 전';
  if (days < 365) return Math.floor(days / 30) + '개월 전';
  return Math.floor(days / 365) + '년 전';
}

function thumbNotesDur(sec) {
  if (typeof sec !== 'number') return '';
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return (h ? h + ':' + String(m).padStart(2, '0') : String(m)) + ':' + String(s).padStart(2, '0');
}

function thumbNotesMultText(v) {
  return v.ratio == null ? '평소 기록 없음' : '평소의 ' + (Math.round(v.ratio * 10) / 10) + '배';
}

// 입력칸의 값: 적던 글(초안)이 있으면 그것, 없으면 저장된 글.
function thumbNotesFieldValue(vid, field, aiId) {
  const d = gThumbNotesDrafts[vid];
  if (d && typeof d === 'object') return aiId ? ((d.ai && d.ai[aiId]) || '') : (d[field] || '');
  const e = gThumbNotes && gThumbNotes.entries ? gThumbNotes.entries[vid] : null;
  if (!e) return '';
  return aiId ? ((e.aiAnswers && e.aiAnswers[aiId]) || '') : (e[field] || '');
}

function thumbNotesEnsureDraft(vid) {
  let d = gThumbNotesDrafts[vid];
  if (d && typeof d === 'object') return d;
  const e = gThumbNotes && gThumbNotes.entries ? gThumbNotes.entries[vid] : null;
  d = {ai: Object.assign({}, (e && e.aiAnswers) || {})};
  THUMB_NOTES_FIELDS.forEach(function(f) { d[f] = (e && e[f]) || ''; });
  gThumbNotesDrafts[vid] = d;
  return d;
}

function thumbNotesCardHtml(v, entry) {
  const vid = v.videoId;
  const open = gThumbNotesOpenId === vid;
  let mark = '';
  let buttons;
  if (entry) {
    mark = '<span class="tn-mark ' + (entry.reaction === 'click' ? 'click' : 'pass') + '">' + (entry.reaction === 'click' ? '👆 눌렀을 것 같다' : '그냥 지나감') + '</span>' +
      '<span class="tn-mult">' + esc(thumbNotesMultText(v)) + '</span>';
    buttons = '<button type="button" class="btn tn-btn tn-btn-open" data-vid="' + esc(vid) + '">' + (open ? '적는 칸 열려 있음' : '고치기') + '</button>';
  } else {
    buttons = '<button type="button" class="btn tn-btn tn-btn-click" data-vid="' + esc(vid) + '">👆 눌렀을 것 같다</button>' +
      '<button type="button" class="btn tn-btn tn-btn-pass" data-vid="' + esc(vid) + '"' + (gThumbNotesBusy ? ' disabled' : '') + '>그냥 지나간다</button>';
  }
  const draftTag = gThumbNotesDrafts[vid] && !open ? '<span class="tn-draft">적던 글 있음</span>' : '';
  return '<div class="tn-card' + (open ? ' open' : '') + '" data-vid="' + esc(vid) + '">' +
    '<button type="button" class="tn-thumb" data-vid="' + esc(vid) + '" title="눌러서 적는 칸 열기">' +
      '<img src="' + esc(v.thumbnail || '') + '" alt="" loading="lazy">' +
      (v.durationSec != null ? '<span class="tn-dur">' + esc(thumbNotesDur(v.durationSec)) + '</span>' : '') +
    '</button>' +
    '<div class="tn-title">' + esc(v.title || '') + '</div>' +
    '<div class="tn-meta">' + esc(v.channelTitle || '') + ' · ' + esc(thumbNotesFmtViews(v.viewCount)) + ' · ' + esc(thumbNotesAgo(v.publishedAt)) + '</div>' +
    (mark || draftTag ? '<div class="tn-actions">' + mark + draftTag + '</div>' : '') +
    '<div class="tn-actions">' + buttons +
      '<a class="tn-yt" href="' + esc(v.url || '') + '" target="_blank" rel="noopener">유튜브에서 보기</a></div>' +
    (!open && gThumbNotesError && gThumbNotesError.key === vid ? '<div class="tn-error">저장하지 못했습니다. 이유: ' + esc(gThumbNotesError.text) + '</div>' : '') +
  '</div>';
}

function thumbNotesEditorHtml(v, entry) {
  const vid = v.videoId;
  const ep = thumbNotesEpisode();
  const aiQs = ep && ep.videoIds.indexOf(vid) >= 0 && ep.questions ? ep.questions : [];
  const qs = (gThumbNotes && gThumbNotes.questions) || [];
  const field = function(label, attrs, ph, value) {
    return '<label class="tn-q"><span class="tn-q-label">' + esc(label) + '</span>' +
      '<textarea class="tn-input" rows="2" maxlength="600" ' + attrs + ' placeholder="' + esc(ph) + '">' + esc(value) + '</textarea></label>';
  };
  const idAttr = 'data-vid="' + esc(vid) + '"';
  let html = '<div class="tn-editor" data-vid="' + esc(vid) + '">' +
    '<div class="tn-ed-side">' +
      '<img class="tn-ed-img" src="' + esc(v.thumbnail || '') + '" alt="">' +
      '<div class="tn-title" style="-webkit-line-clamp:4">' + esc(v.title || '') + '</div>' +
      '<div class="tn-meta">' + esc(v.channelTitle || '') + ' · ' + esc(thumbNotesFmtViews(v.viewCount)) + ' · ' + esc(thumbNotesAgo(v.publishedAt)) + '</div>' +
      '<a class="tn-yt" href="' + esc(v.url || '') + '" target="_blank" rel="noopener">유튜브에서 보기</a>' +
    '</div>' +
    '<div class="tn-ed-main">' +
      '<div class="tn-ed-title">👆 내가 시청자라면 이래서 눌렀을 것 같다</div>';
  qs.forEach(function(q) {
    html += field(q.text, idAttr + ' data-field="' + esc(q.id) + '"', q.example ? '예) ' + q.example : '', thumbNotesFieldValue(vid, q.id));
  });
  if (aiQs.length) {
    html += '<div class="tn-ed-sub">AI가 따로 여쭙는 것</div>';
    aiQs.forEach(function(q) {
      html += field(q.text, idAttr + ' data-field="ai" data-ai="' + esc(q.id) + '"', '', thumbNotesFieldValue(vid, 'ai', q.id));
    });
  }
  html += field('자유롭게 적는 칸', idAttr + ' data-field="free"', '떠오르는 대로 적어 주세요. 모두 비워도 저장됩니다.', thumbNotesFieldValue(vid, 'free'));
  if (gThumbNotesError && gThumbNotesError.key === vid) {
    html += '<div class="tn-error">저장하지 못했습니다. 이유: ' + esc(gThumbNotesError.text) + ' (적은 글은 그대로 남아 있습니다.)</div>';
  }
  html += '<div class="tn-actions">' +
    '<button type="button" class="btn btn-cyan tn-btn tn-save" data-vid="' + esc(vid) + '"' + (gThumbNotesBusy ? ' disabled' : '') + '>저장</button>' +
    '<button type="button" class="btn tn-btn tn-close">닫기</button>' +
    (entry ? '<button type="button" class="btn tn-btn tn-delete" data-vid="' + esc(vid) + '">' + (gThumbNotesDeleteArm === vid ? '정말 지울까요? 한 번 더 누르세요' : '지우기') + '</button>' : '') +
    '</div></div></div>';
  return html;
}

function thumbNotesFeedHtml(list, entries) {
  const cols = thumbNotesCols();
  gThumbNotesCols = cols;
  let html = '';
  for (let i = 0; i < list.length; i += cols) {
    const row = list.slice(i, i + cols);
    html += '<div class="tn-row" style="grid-template-columns:repeat(' + cols + ',minmax(0,1fr))">' +
      row.map(function(v) { return thumbNotesCardHtml(v, entries[v.videoId]); }).join('') + '</div>';
    const openV = row.filter(function(v) { return v.videoId === gThumbNotesOpenId; })[0];
    if (openV) html += thumbNotesEditorHtml(openV, entries[openV.videoId]);
  }
  return html;
}

function thumbNotesProposalsHtml(ep, byId) {
  const usedLabel = {copy: '문구', title: '제목', image: '그림'};
  const verdicts = [['pick', '고름'], ['maybe', '아쉬움'], ['drop', '버림']];
  let html = '<div class="bento-card tn-card-box"><div class="tn-ed-title">🤖 AI 답 · 읽은 글로 만든 안</div>';
  const props = ep.proposals || [];
  if (!props.length) {
    return html + '<div class="tn-empty">다 적으신 뒤 대화에서 "적었어"라고 하시면 여기에 AI 답이 놓입니다.</div></div>';
  }
  props.forEach(function(p) {
    const cur = p.verdict && p.verdict.verdict ? p.verdict.verdict : '';
    const noteKey = 'v:' + ep.id + ':' + p.id;
    const noteVal = typeof gThumbNotesDrafts[noteKey] === 'string' ? gThumbNotesDrafts[noteKey] : (p.verdict && p.verdict.note ? p.verdict.note : '');
    html += '<div class="tn-prop">' +
      '<div class="tn-copy">' + esc(p.copy || '') + '</div>' +
      '<div class="tn-prop-line"><b>제목</b> ' + esc(p.title || '') + '</div>' +
      '<div class="tn-prop-line"><b>이미지 구상</b> ' + esc(p.imageIdea || '') + '</div>' +
      '<div class="tn-read">' +
        '<div class="tn-read-head"><div>대표님이 적으신 말</div><div>AI가 이렇게 읽었습니다</div><div>그래서 여기에 썼습니다</div></div>' +
        (p.reading || []).map(function(r) {
          const src = byId[r.videoId];
          return '<div class="tn-read-row">' +
            '<div><span class="tn-cell-label">대표님이 적으신 말</span>' + esc(r.said || '') + '<div class="tn-src">' + esc(src ? src.title : '') + '</div></div>' +
            '<div><span class="tn-cell-label">AI가 이렇게 읽었습니다</span>' + esc(r.understood || '') + '</div>' +
            '<div><span class="tn-cell-label">그래서 여기에 썼습니다</span><span class="tn-used">' + esc(usedLabel[r.usedFor] || r.usedFor || '') + '</span></div>' +
          '</div>';
        }).join('') +
      '</div>' +
      '<div class="tn-actions">' +
        verdicts.map(function(x) {
          return '<button type="button" class="btn tn-btn tn-verdict' + (cur === x[0] ? ' btn-cyan' : '') + '" data-ep="' + esc(ep.id) + '" data-pid="' + esc(p.id) + '" data-verdict="' + x[0] + '">' + x[1] + '</button>';
        }).join('') +
        '<input type="text" class="tn-vnote" maxlength="600" data-ep="' + esc(ep.id) + '" data-pid="' + esc(p.id) + '" value="' + esc(noteVal) + '" placeholder="한 줄 이유 (고름·아쉬움·버림을 누를 때 함께 저장됩니다)">' +
      '</div>' +
      (gThumbNotesError && gThumbNotesError.key === noteKey ? '<div class="tn-error">저장하지 못했습니다. 이유: ' + esc(gThumbNotesError.text) + '</div>' : '') +
    '</div>';
  });
  return html + '</div>';
}

function renderThumbNotesTab() {
  const head = '<div class="bento-card tn-card-box">' +
    '<h2 class="tn-h2">👀 썸네일 느낌</h2>' +
    '<div class="tn-help">내가 시청자라면 눌렀을 것만 적으면 됩니다. 나머지는 그냥 지나간다 한 번이면 됩니다.</div>';
  const d = gThumbNotes;
  if (!d || !d.videos) {
    return '<div class="tn-wrap">' + head + '<div class="tn-empty">' + (gThumbNotesLoadError ? esc(gThumbNotesLoadError) : '불러오는 중...') + '</div></div></div>';
  }
  const ep = thumbNotesEpisode();
  const view = thumbNotesEffectiveView();
  const entries = d.entries || {};
  const byId = {};
  d.videos.forEach(function(v) { byId[v.videoId] = v; });
  let list;
  if (view === 'episode') list = ep ? ep.videoIds.map(function(id) { return byId[id]; }).filter(Boolean) : [];
  else list = d.videos;
  let click = 0;
  let pass = 0;
  list.forEach(function(v) {
    const e = entries[v.videoId];
    if (e && e.reaction === 'click') click += 1;
    else if (e && e.reaction === 'pass') pass += 1;
  });
  const left = list.length - click - pass;
  let html = '<div class="tn-wrap">' + head +
    '<div class="tn-count">적은 것 ' + click + ' · 지나간 것 ' + pass + ' · 남은 것 ' + left + '</div>' +
    '<div class="tn-actions">' +
      [['episode', '이번 편'], ['all', '모은 썸네일 전부']].map(function(x) {
        return '<button type="button" class="btn tn-btn tn-view-btn' + (view === x[0] ? ' btn-cyan' : '') + '" data-view="' + x[0] + '">' + x[1] + '</button>';
      }).join('') +
    '</div>' +
    (view === 'episode' && ep ? '<div class="tn-help">이번 편 주제: <b>' + esc(ep.topic || '') + '</b></div>' : '') +
  '</div>';
  if (d.brokenCount) html += '<div class="tn-error">읽지 못한 경쟁 영상 파일이 ' + d.brokenCount + '개 있어 그만큼 빠져 있습니다.</div>';
  if (view === 'episode' && !ep) {
    return html + '<div class="bento-card tn-card-box"><div class="tn-empty">아직 준비된 편이 없습니다. 대화에서 다음 편 기획을 시작하면 여기에 아홉 편이 놓입니다.</div></div></div>';
  }
  let shown = list;
  if (view === 'all') {
    html += '<div class="tn-actions">' +
      [['left', '남은 것'], ['click', '눌렀을 것 같다'], ['pass', '지나간 것'], ['all', '전부']].map(function(x) {
        return '<button type="button" class="btn tn-btn tn-filter-btn' + (gThumbNotesFilter === x[0] ? ' btn-cyan' : '') + '" data-filter="' + x[0] + '">' + x[1] + '</button>';
      }).join('') + '</div>';
    shown = list.filter(function(v) {
      const e = entries[v.videoId];
      if (gThumbNotesFilter === 'left') return !e;
      if (gThumbNotesFilter === 'click') return e && e.reaction === 'click';
      if (gThumbNotesFilter === 'pass') return e && e.reaction === 'pass';
      return true;
    });
  }
  const total = shown.length;
  if (view === 'all') shown = shown.slice(0, gThumbNotesShown);
  html += shown.length ? thumbNotesFeedHtml(shown, entries) : '<div class="bento-card tn-card-box"><div class="tn-empty">이 조건에 맞는 썸네일이 없습니다.</div></div>';
  if (view === 'all' && total > shown.length) {
    html += '<div class="tn-actions"><button type="button" class="btn tn-btn tn-more">더 보기 (' + (total - shown.length) + '개 남음)</button></div>';
  }
  if (view === 'episode' && ep) html += thumbNotesProposalsHtml(ep, byId);
  return html + '</div>';
}

// 다시 그리기 전후로 입력 중인 칸과 커서 자리를 기억했다가 되돌린다.
function thumbNotesCaptureFocus() {
  const a = document.activeElement;
  if (!a || (a.tagName !== 'TEXTAREA' && a.tagName !== 'INPUT') || !a.dataset) return null;
  if (!a.dataset.vid && !a.dataset.pid) return null;
  return {vid: a.dataset.vid || '', field: a.dataset.field || '', ai: a.dataset.ai || '', ep: a.dataset.ep || '', pid: a.dataset.pid || '', start: a.selectionStart, end: a.selectionEnd};
}

function thumbNotesRestoreFocus(root, f) {
  if (!f || !root || !root.querySelector) return;
  let sel = '';
  if (f.pid) sel = '.tn-vnote[data-ep="' + f.ep + '"][data-pid="' + f.pid + '"]';
  else sel = '.tn-input[data-vid="' + f.vid + '"][data-field="' + f.field + '"]' + (f.ai ? '[data-ai="' + f.ai + '"]' : '');
  const el = root.querySelector(sel);
  if (!el) return;
  el.focus();
  try { el.setSelectionRange(f.start, f.end); } catch (_) {}
}

async function thumbNotesPost(url, body, errKey) {
  if (gThumbNotesBusy) return false;
  gThumbNotesBusy = true;
  gThumbNotesError = null;
  try {
    const res = await fetch(url, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
    const j = await res.json().catch(function() { return {}; });
    if (!res.ok || !j.view) throw new Error(j.error || ('상태 ' + res.status));
    gThumbNotes = j.view;
    return true;
  } catch (err) {
    gThumbNotesError = {key: errKey, text: err.message || String(err)};
    return false;
  } finally {
    gThumbNotesBusy = false;
  }
}

// reaction: 'click'(적은 글과 함께 저장) · 'pass'(바로 저장) · ''(그 영상 기록 지우기)
async function thumbNotesSave(vid, reaction) {
  const ep = thumbNotesEpisode();
  const inEp = !!(ep && ep.videoIds.indexOf(vid) >= 0);
  const body = {videoId: vid, reaction: reaction, episodeId: inEp ? ep.id : ''};
  if (reaction === 'click' || (reaction === 'pass' && gThumbNotesDrafts[vid])) {
    THUMB_NOTES_FIELDS.forEach(function(f) { body[f] = thumbNotesFieldValue(vid, f); });
    const ai = {};
    (inEp ? (ep.questions || []) : []).forEach(function(q) { ai[q.id] = thumbNotesFieldValue(vid, 'ai', q.id); });
    body.aiAnswers = ai;
  }
  const ok = await thumbNotesPost('/api/thumb-notes/impression', body, vid);
  if (ok) {
    delete gThumbNotesDrafts[vid];
    thumbNotesPersist();
    gThumbNotesDeleteArm = '';
    if (reaction !== 'pass' || gThumbNotesOpenId === vid) gThumbNotesOpenId = '';
    const saved = gThumbNotes.videos.filter(function(v) { return v.videoId === vid; })[0];
    if (typeof showToast === 'function') showToast(reaction === '' ? '지웠습니다.' : '저장했습니다.' + (saved && saved.ratio != null ? ' 실제로는 ' + thumbNotesMultText(saved) + ' 본 영상입니다.' : ''));
  }
  renderCurrentTab();
}

async function thumbNotesSaveVerdict(epId, pid, verdict, quiet) {
  for (let i = 0; gThumbNotesBusy && i < 100; i++) await new Promise(function(r) { setTimeout(r, 50); });
  const noteKey = 'v:' + epId + ':' + pid;
  const ep = thumbNotesEpisode();
  const prop = ep ? (ep.proposals || []).filter(function(p) { return p.id === pid; })[0] : null;
  const note = typeof gThumbNotesDrafts[noteKey] === 'string' ? gThumbNotesDrafts[noteKey] : (prop && prop.verdict ? prop.verdict.note || '' : '');
  const ok = await thumbNotesPost('/api/thumb-notes/verdict', {episodeId: epId, proposalId: pid, verdict: verdict, note: note}, noteKey);
  if (ok) {
    delete gThumbNotesDrafts[noteKey];
    thumbNotesPersist();
  }
  if (ok && quiet) return; // 이유만 고쳤을 때 다시 그리면 막 누르던 단추가 사라진다
  renderCurrentTab();
}

function bindThumbNotesEvents() {
  const root = document.getElementById('tab-content-root');
  if (!root) return;
  const all = function(sel, fn) { Array.prototype.forEach.call(root.querySelectorAll(sel), fn); };
  all('.tn-view-btn', function(b) {
    b.addEventListener('click', function() { gThumbNotesView = b.dataset.view || ''; gThumbNotesOpenId = ''; renderCurrentTab(); });
  });
  all('.tn-filter-btn', function(b) {
    b.addEventListener('click', function() { gThumbNotesFilter = b.dataset.filter || 'left'; gThumbNotesShown = THUMB_NOTES_PAGE; gThumbNotesOpenId = ''; renderCurrentTab(); });
  });
  all('.tn-more', function(b) {
    b.addEventListener('click', function() { gThumbNotesShown += THUMB_NOTES_PAGE; renderCurrentTab(); });
  });
  all('.tn-thumb', function(b) {
    b.addEventListener('click', function() {
      gThumbNotesOpenId = gThumbNotesOpenId === b.dataset.vid ? '' : (b.dataset.vid || '');
      gThumbNotesDeleteArm = '';
      gThumbNotesError = null;
      renderCurrentTab();
    });
  });
  const openOnly = function(b) {
    b.addEventListener('click', function() {
      gThumbNotesOpenId = b.dataset.vid || '';
      gThumbNotesDeleteArm = '';
      gThumbNotesError = null;
      renderCurrentTab();
    });
  };
  all('.tn-btn-click', openOnly);
  all('.tn-btn-open', openOnly);
  all('.tn-btn-pass', function(b) { b.addEventListener('click', function() { thumbNotesSave(b.dataset.vid, 'pass'); }); });
  all('.tn-input', function(el) {
    el.addEventListener('input', function() {
      const d = thumbNotesEnsureDraft(el.dataset.vid);
      if (el.dataset.ai) { d.ai = d.ai || {}; d.ai[el.dataset.ai] = el.value; }
      else d[el.dataset.field] = el.value;
      thumbNotesPersist();
    });
  });
  all('.tn-save', function(b) { b.addEventListener('click', function() { thumbNotesSave(b.dataset.vid, 'click'); }); });
  all('.tn-close', function(b) {
    b.addEventListener('click', function() { gThumbNotesOpenId = ''; gThumbNotesDeleteArm = ''; gThumbNotesError = null; renderCurrentTab(); });
  });
  all('.tn-delete', function(b) {
    b.addEventListener('click', function() {
      if (gThumbNotesDeleteArm !== b.dataset.vid) { gThumbNotesDeleteArm = b.dataset.vid; renderCurrentTab(); return; }
      thumbNotesSave(b.dataset.vid, '');
    });
  });
  all('.tn-verdict', function(b) {
    b.addEventListener('click', function() {
      const ep = thumbNotesEpisode();
      const prop = ep ? (ep.proposals || []).filter(function(p) { return p.id === b.dataset.pid; })[0] : null;
      const cur = prop && prop.verdict ? prop.verdict.verdict : '';
      thumbNotesSaveVerdict(b.dataset.ep, b.dataset.pid, cur === b.dataset.verdict ? '' : b.dataset.verdict);
    });
  });
  all('.tn-vnote', function(el) {
    el.addEventListener('input', function() {
      gThumbNotesDrafts['v:' + el.dataset.ep + ':' + el.dataset.pid] = el.value;
      thumbNotesPersist();
    });
    el.addEventListener('change', function() {
      const ep = thumbNotesEpisode();
      const prop = ep ? (ep.proposals || []).filter(function(p) { return p.id === el.dataset.pid; })[0] : null;
      if (prop && prop.verdict && prop.verdict.verdict) thumbNotesSaveVerdict(el.dataset.ep, el.dataset.pid, prop.verdict.verdict, true);
    });
  });
  if (!gThumbNotesResizeBound && typeof window !== 'undefined' && window.addEventListener) {
    gThumbNotesResizeBound = true;
    let timer = null;
    window.addEventListener('resize', function() {
      clearTimeout(timer);
      timer = setTimeout(function() {
        if (gCurrentTab === 'tab-thumb-notes' && thumbNotesCols() !== gThumbNotesCols) renderCurrentTab();
      }, 150);
    });
  }
}

/* TAB: 실제 검색 피드 & 잘된 썸네일 (2026-11-11 재설계)
   예전 "A/B 피드 시뮬레이터 · AI CTR 예측기"를 대신한다. 비교 대상은 그 편 검색어로 실제 한국 유튜브를 검색한 결과이고
   (서버가 하루 캐시), 잘된 썸네일은 구독자 대비 조회 배수·경쟁 채널 평소 대비 배수 같은 실제 숫자로만 고른다.
   지어낸 영상·AI 예상 CTR은 없다. 사람은 보기만 하고, Claude는 Phase 6 썸네일 방향의 근거로 쓴다. */
let gThumbFeedPackages = null;
let gThumbFeedPkg = (function() { try { return localStorage.getItem('ihm_thumbfeed_pkg') || ''; } catch (_) { return ''; } })();
let gThumbFeedQuery = '';
let gThumbFeedThumbIdx = 0;
let gThumbFeedData = null;
let gThumbFeedLoading = false;
let gThumbFeedError = '';

function thumbFeedCurrentPkg() {
  const list = gThumbFeedPackages || [];
  return list.find(p => p.name === gThumbFeedPkg) || list[0] || null;
}

function thumbFeedQueries(pkg) {
  const qs = (pkg && pkg.queries ? pkg.queries.slice() : []);
  return qs;
}

function renderAbSimulatorTab() {
  const pkg = thumbFeedCurrentPkg();
  const filterCss = gAbVisionFilter === 'blur' ? 'filter:blur(2.5px);' : (gAbVisionFilter === 'grayscale' ? 'filter:grayscale(1);' : '');
  const fmtNum = (n) => (n == null ? '-' : fmt.format(n));
  let html = '<div class="bento-grid">' +
    '<div class="bento-card col-12" style="padding:18px 22px">' +
      '<div class="card-title" style="color:var(--accent-cyan);font-size:12px">REAL SEARCH FEED (READ-ONLY)</div>' +
      '<h2 style="font-family:var(--font-display);font-size:20px;color:var(--text-bright);margin-top:2px">🔍 실제 검색 피드 & 잘된 썸네일</h2>' +
      '<div class="card-subtext" style="margin-top:6px;line-height:1.6">' +
        '시청자가 칠 법한 검색어로 실제 한국 유튜브를 검색한 결과 사이에 우리 썸네일을 넣어 봅니다. 아래에는 구독자 수에 비해 조회가 크게 터진 썸네일을 모았습니다. ' +
        '점수를 지어내지 않고 실제 숫자만 씁니다. 같은 검색어는 하루 한 번만 새로 검색합니다(유튜브 사용량 약 100).' +
      '</div>' +
    '</div>';

  if (!gThumbFeedPackages) {
    html += '<div class="bento-card col-12" style="padding:30px;text-align:center;color:var(--text-muted)">' + (gThumbFeedError ? esc(gThumbFeedError) : '패키지 목록을 불러오는 중...') + '</div></div>';
    return html;
  }
  if (!pkg) {
    html += '<div class="bento-card col-12" style="padding:30px;text-align:center;color:var(--text-muted)">썸네일이 들어 있는 업로드 패키지가 없습니다.</div></div>';
    return html;
  }

  const queries = thumbFeedQueries(pkg);
  const thumbs = pkg.thumbnails || [];
  const ourThumb = thumbs[Math.min(gThumbFeedThumbIdx, thumbs.length - 1)] || null;
  const isShorts = pkg.format === 'SHORTS';

  html += '<div class="bento-card col-12" style="padding:14px 18px;display:flex;flex-direction:column;gap:10px">' +
    '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">' +
      '<span class="card-subtext" style="white-space:nowrap">패키지</span>' +
      '<select id="thumbfeed-pkg" style="background:#05070c;color:var(--text-bright);border:1px solid var(--border-subtle);border-radius:6px;padding:6px 8px;max-width:100%">' +
        gThumbFeedPackages.map(p => '<option value="' + esc(p.name) + '"' + (p.name === pkg.name ? ' selected' : '') + '>' +
          esc(p.name) + (p.status === 'published' ? ' · 공개됨' : (p.status === 'scheduled' ? ' · 예약' : '')) + '</option>').join('') +
      '</select>' +
    '</div>' +
    '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">' +
      '<span class="card-subtext" style="white-space:nowrap">검색어</span>' +
      queries.map(q => '<button class="btn btn-sm btn-thumbfeed-query ' + (q === gThumbFeedQuery ? 'btn-cyan' : '') + '" data-query="' + esc(q) + '">' + esc(q) + '</button>').join('') +
    '</div>' +
    '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap">' +
      '<span class="card-subtext" style="white-space:nowrap">우리 썸네일</span>' +
      thumbs.map((t, i) => '<button class="btn btn-sm btn-thumbfeed-thumb ' + (ourThumb && t.file === ourThumb.file ? 'btn-cyan' : '') + '" data-idx="' + i + '">' + esc(t.file) + '</button>').join('') +
      '<span class="card-subtext" style="margin-left:12px;white-space:nowrap">보기</span>' +
      [['normal', '보통'], ['blur', '흐림'], ['grayscale', '흑백']].map(f => '<button class="btn btn-sm btn-thumbfeed-filter ' + (gAbVisionFilter === f[0] ? 'btn-cyan' : '') + '" data-filter="' + f[0] + '">' + f[1] + '</button>').join('') +
    '</div>' +
  '</div>';

  const d = gThumbFeedData;
  if (gThumbFeedLoading || !d) {
    html += '<div class="bento-card col-12" style="padding:30px;text-align:center;color:var(--text-muted)">' +
      (gThumbFeedError ? '검색 실패: ' + esc(gThumbFeedError) : '"' + esc(gThumbFeedQuery) + '" 검색 결과를 불러오는 중...') + '</div></div>';
    return html;
  }

  // 피드: 검색 결과 3번째 자리에 우리 썸네일
  const ours = {isOurs: true, title: pkg.title, channelTitle: '이해하면 쉬운영어', thumbnail: ourThumb ? ourThumb.url : '', views: null};
  const feedItems = (d.feed || []).slice(0, 11);
  feedItems.splice(Math.min(2, feedItems.length), 0, ours);
  const card = (x) => {
    const link = x.videoId ? 'https://www.youtube.com/watch?v=' + encodeURIComponent(x.videoId) : '';
    const img = '<img src="' + esc(x.thumbnail || '') + '" alt="" style="width:100%;aspect-ratio:' + (isShorts ? '9/16' : '16/9') + ';object-fit:cover;border-radius:8px;display:block;' + filterCss + '">';
    // 우리 썸네일에 테두리를 두르지 않는다 — 실제 유튜브에는 없어서 우리 것만 눈에 띄는 착시가 생긴다(2026-11-11). 제목 앞 작은 표시만 둔다.
    return '<div>' +
      (link ? '<a href="' + esc(link) + '" target="_blank" rel="noopener">' + img + '</a>' : img) +
      '<div style="font-size:12px;color:var(--text-bright);margin-top:6px;line-height:1.35">' + (x.isOurs ? '<span class="tag-chip" style="background:rgba(245,158,11,0.2);color:#fbbf24;border:1px solid #f59e0b;font-size:10px;padding:1px 6px;margin-right:4px">우리 영상</span>' : '') + esc(x.title || '') + '</div>' +
      '<div style="font-size:11px;color:var(--text-muted);margin-top:2px">' + esc(x.channelTitle || '') + (x.views != null ? ' · 조회수 ' + fmtNum(x.views) + '회' : '') + '</div>' +
    '</div>';
  };
  html += '<div class="bento-card col-12">' +
    '<div class="card-header"><div>' +
      '<span class="card-title" style="color:var(--text-bright)">📱 "' + esc(d.query) + '" 실제 검색 결과 ' + (d.feed || []).length + '개 + 우리 썸네일(3번째)</span>' +
      '<div class="card-subtext">검색 시각 ' + esc(String(d.fetchedAt || '').slice(0, 16).replace('T', ' ')) + ' UTC' + (d.fromCache ? ' (오늘 저장해 둔 결과)' : '') + ' · 휴대폰 화면 너비로 보여 줍니다</div>' +
    '</div></div>' +
    '<div style="max-width:' + (isShorts ? '420px' : '380px') + ';margin:10px auto 0;display:grid;grid-template-columns:' + (isShorts ? '1fr 1fr' : '1fr') + ';gap:14px">' +
      feedItems.map(card).join('') +
    '</div>' +
  '</div>';

  const winnerCard = (x, badge) => {
    const link = x.videoId ? 'https://www.youtube.com/watch?v=' + encodeURIComponent(x.videoId) : '';
    return '<div class="bento-card col-3" style="padding:10px">' +
      '<a href="' + esc(link) + '" target="_blank" rel="noopener"><img src="' + esc(x.thumbnail || '') + '" alt="" style="width:100%;aspect-ratio:' + (isShorts ? '9/16' : '16/9') + ';object-fit:cover;border-radius:6px;display:block"></a>' +
      '<div style="margin-top:6px"><span class="tag-chip" style="background:rgba(245,158,11,0.18);color:#fbbf24;border:1px solid #f59e0b;font-weight:800">' + esc(badge) + '</span></div>' +
      '<div style="font-size:12px;color:var(--text-bright);margin-top:4px;line-height:1.35">' + esc(x.title || '') + '</div>' +
      '<div style="font-size:11px;color:var(--text-muted);margin-top:2px">' + esc(x.channelTitle || '') + (x.views != null ? ' · 조회수 ' + fmtNum(x.views) + '회' : '') + '</div>' +
    '</div>';
  };
  const winners = d.winners || [];
  html += '<div class="bento-card col-12"><div class="card-header"><div>' +
      '<span class="card-title" style="color:var(--accent-amber)">🏆 이 검색에서 잘된 썸네일 (구독자 수 대비 조회 배수 순)</span>' +
      '<div class="card-subtext">채널이 작은데도 조회가 많이 나온 영상일수록 썸네일·제목의 힘이 컸다고 볼 수 있습니다. 구독자 1,000명 미만이거나 구독자 수를 숨긴 채널은 뺐습니다(배수가 의미 없이 커져서).</div>' +
    '</div></div>' +
    (winners.length ? '<div class="bento-grid" style="padding:0;margin-top:8px">' + winners.map(x => winnerCard(x, '구독자 대비 ' + x.ratio + '배')).join('') + '</div>'
      : '<div style="padding:20px;text-align:center;color:var(--text-muted)">이 검색 결과에는 비교할 영상이 없습니다.</div>') +
  '</div>';

  const outs = d.competitorOutliers || [];
  html += '<div class="bento-card col-12"><div class="card-header"><div>' +
      '<span class="card-title" style="color:var(--accent-magenta)">📈 경쟁 채널에서 평소보다 크게 터진 썸네일</span>' +
      '<div class="card-subtext">경쟁 허브에 모은 영상 중 그 채널 평소 조회보다 많이 나온 영상입니다(새 계산 배수 먼저, 옛 계산은 뒤, ' + (isShorts ? '쇼츠' : '롱폼') + '만).</div>' +
    '</div></div>' +
    (outs.length ? '<div class="bento-grid" style="padding:0;margin-top:8px">' + outs.map(x => winnerCard(x, '평소 대비 ' + (x.ratioLabel || '측정 전'))).join('') + '</div>'
      : '<div style="padding:20px;text-align:center;color:var(--text-muted)">해당 형식의 경쟁 아웃라이어가 없습니다.</div>') +
  '</div>';

  html += '</div>';
  return html;
}

function bindAbSimulatorEvents() {
  const load = async () => {
    if (!gThumbFeedPackages) {
      if (gThumbFeedLoading) return;
      gThumbFeedLoading = true;
      try {
        const res = await fetch('/api/thumb-feed/packages');
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'HTTP ' + res.status);
        gThumbFeedPackages = data.packages || [];
        gThumbFeedError = '';
      } catch (err) {
        gThumbFeedError = '패키지 목록을 못 불러왔습니다: ' + err.message;
      }
      gThumbFeedLoading = false;
      if (gCurrentTab === 'tab-ab-simulator') renderCurrentTab();
      return;
    }
    const pkg = thumbFeedCurrentPkg();
    if (!pkg) return;
    const queries = thumbFeedQueries(pkg);
    if (!gThumbFeedQuery || queries.indexOf(gThumbFeedQuery) === -1) gThumbFeedQuery = queries[0] || '';
    if (!gThumbFeedQuery) return;
    const want = pkg.format + '::' + gThumbFeedQuery;
    if ((gThumbFeedData && gThumbFeedData.key === want) || gThumbFeedLoading || gThumbFeedError) return;
    gThumbFeedLoading = true;
    try {
      const res = await fetch('/api/thumb-feed?query=' + encodeURIComponent(gThumbFeedQuery) + '&format=' + encodeURIComponent(pkg.format));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'HTTP ' + res.status);
      data.key = want;
      gThumbFeedData = data;
      gThumbFeedError = '';
    } catch (err) {
      gThumbFeedError = err.message;
    }
    gThumbFeedLoading = false;
    if (gCurrentTab === 'tab-ab-simulator') renderCurrentTab();
  };

  const sel = document.getElementById('thumbfeed-pkg');
  if (sel) sel.onchange = () => {
    gThumbFeedPkg = sel.value;
    try { localStorage.setItem('ihm_thumbfeed_pkg', gThumbFeedPkg); } catch (_) {}
    gThumbFeedQuery = ''; gThumbFeedThumbIdx = 0; gThumbFeedData = null; gThumbFeedError = '';
    renderCurrentTab();
  };
  document.querySelectorAll('.btn-thumbfeed-query').forEach(btn => {
    btn.onclick = () => { gThumbFeedQuery = btn.dataset.query || ''; gThumbFeedData = null; gThumbFeedError = ''; renderCurrentTab(); };
  });
  document.querySelectorAll('.btn-thumbfeed-thumb').forEach(btn => {
    btn.onclick = () => { gThumbFeedThumbIdx = Number(btn.dataset.idx) || 0; renderCurrentTab(); };
  });
  document.querySelectorAll('.btn-thumbfeed-filter').forEach(btn => {
    btn.onclick = () => { gAbVisionFilter = btn.dataset.filter || 'normal'; renderCurrentTab(); };
  });
  load();
}

const btnRpa = document.getElementById('btn-open-studio-rpa');
if (btnRpa) btnRpa.onclick = () => openStudioRpaModal();

document.getElementById('btn-sync-global').onclick = async () => {
  const btn = document.getElementById('btn-sync-global');
  btn.disabled = true;
  btn.textContent = '동기화 중...';
  try {
    const res = await fetch('/api/sync');
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || '동기화 실패');
    showToast('YouTube 최신 데이터와 동기화되었습니다!');
    await loadAll();
  } catch (err) {
    alert('동기화 실패: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = '↻ 데이터 동기화';
  }
};

const btnRemotePull = document.getElementById('btn-remote-pull');
if (btnRemotePull) {
  btnRemotePull.onclick = async () => {
    btnRemotePull.disabled = true;
    btnRemotePull.textContent = '받는 중...';
    try {
      const res = await fetch('/api/remote-pull', {method: 'POST'});
      const data = await res.json();
      if (!res.ok || !data.ok) {
        alert('다른 PC 내용 받기 실패:\\n' + (data.message || data.error || '알 수 없는 오류'));
        return;
      }
      if (data.upToDate) {
        showToast('이미 최신 상태입니다.');
        return;
      }
      showToast(data.needsServerRestart
        ? '새 내용을 받았습니다! 서버 코드가 바뀌어 바탕화면 아이콘으로 다시 열면 새 기능이 반영됩니다.'
        : '다른 PC의 새 내용을 받아 반영했습니다!');
      await loadAll();
    } catch (err) {
      alert('다른 PC 내용 받기 실패: ' + err.message);
    } finally {
      btnRemotePull.disabled = false;
      btnRemotePull.textContent = '🔄 다른 PC 내용 받기';
    }
  };
}

// Real-time live auto-ingest listener via SSE
if (window.EventSource) {
  try {
    const evtSource = new EventSource('/api/events');
    evtSource.addEventListener('studio-updated', (e) => {
      try {
        const data = JSON.parse(e.data);
        if (gDashboard) {
          gDashboard.studioFolderScan = data.scan;
          gDashboard.videoReachManual = data.videoReachManual;
        }
        const name = data.event?.folderName || data.event?.filename || '신규 데이터';
        showToast('🎉 스튜디오 CTR 데이터가 자동 감지되어 연결되었습니다! (' + esc(name) + ')');
        if (gCurrentTab === 'tab-studio') {
          renderCurrentTab();
        }
      } catch (err) {
        console.error('SSE data parse error:', err);
      }
    });
    evtSource.addEventListener('schedule-updated', (e) => {
      try {
        gSchedulePanelCache = null;
        if (gPlanScheduleOpen && typeof loadAndBindSchedulePanel === 'function') loadAndBindSchedulePanel({ force: true });
        if (typeof showToast === 'function') showToast('🚀 유튜브 예약 업로드가 완료되었습니다!');
      } catch (err) {
        console.error('SSE schedule-updated error:', err);
      }
    });
    evtSource.addEventListener('analysis-updated', async () => {
      try {
        const applied = await refreshAnalysisDerivedDataSilently();
        if (!applied) return;
        const activeTag = document.activeElement && document.activeElement.tagName;
        const shouldRefreshTab = gCurrentTab === 'tab-demand';
        if (shouldRefreshTab && activeTag !== 'INPUT' && activeTag !== 'TEXTAREA') {
          const kwScrollEl = document.querySelectorAll('.demand-kw-scroll')[0];
          const prevScrollTop = kwScrollEl ? kwScrollEl.scrollTop : 0;
          renderCurrentTab();
          const nextKwScrollEl = document.querySelectorAll('.demand-kw-scroll')[0];
          if (nextKwScrollEl && prevScrollTop > 0) nextKwScrollEl.scrollTop = prevScrollTop;
        }
      } catch (err) {
        console.error('SSE analysis-updated error:', err);
      }
    });
  } catch (err) {
    console.warn('SSE connection warning:', err);
  }
}

initCategoryTabsInteractions();
loadAll();
</script>
</body>
</html>`;

let memoryDashboardCache = null;
let lastDashboardCacheTime = 0;
let memoryMarketDemand = null;
let lastMarketDemandTime = 0;

// 시장 수요 레이더의 아웃라이어 카드에 "이미 분석함" 표시를 하기 위해, 저장된 리포트 파일명에서
// videoId를 역추출해 인덱스를 만든다. 댓글/대본 리포트 둘 다 파일명이 `..._${videoId}.md`로
// 끝나는 관례를 따른다(옛 댓글·대본 분석 도구가 남긴 파일 관례, 도구는 12/03 정리로 없어짐).
async function getFullDashboardData(forceLiveSync = false) {
  if (forceLiveSync) {
    const accessToken = await getAccessToken();
    if (!accessToken) throw new Error('YouTube 채널 재연동(로그인)이 필요합니다.');
    const dashboard = await getDashboard(accessToken);
    memoryDashboardCache = dashboard;
    lastDashboardCacheTime = Date.now();
    return dashboard;
  }

  // Return in-memory cache if fresh (< 30s)
  if (memoryDashboardCache && (Date.now() - lastDashboardCacheTime < 30_000)) {
    return memoryDashboardCache;
  }

  // 1. Instantly return cached snapshot from local storage
  const cached = await loadJson(latestSnapshotPath);
  if (cached) {
    const catalog = await loadJson(catalogPath);
    const packaging = cached.packagingRegistry || await loadJson(packagingRegistryPath) || {schemaVersion: 1, items: []};
    const localThumbs = await getLocalPackageThumbnailMap();
    const scan = await scanStudioExportFolders(cached.recentVideos || catalog?.videos || [], packaging);
    const reach = await loadJson(videoReachManualPath) || {schemaVersion: 1, videos: {}};
    const token = await loadToken();
    const isOnline = Boolean(token?.access_token || token?.refresh_token);

    const fullData = {
      ...cached,
      localThumbnails: localThumbs,
      studioFolderScan: scan,
      videoReachManual: reach,
      isOffline: !isOnline,
    };
    memoryDashboardCache = fullData;
    lastDashboardCacheTime = Date.now();
    return fullData;
  }

  // 2. If no snapshot exists on disk, run live sync once on bootstrap
  const accessToken = await getAccessToken();
  if (accessToken) {
    try {
      const dashboard = await getDashboard(accessToken);
      memoryDashboardCache = dashboard;
      lastDashboardCacheTime = Date.now();
      return dashboard;
    } catch (err) {
      console.warn('[Dashboard] 실시간 API 조회 실패, 캐시 데이터로 대체합니다:', err.message);
    }
  }

  return null;
}

// 폴더(하위 폴더 포함) 안 파일 중 가장 늦은 수정 시각(초). 그림을 다시 만들면 값이 바뀌어 이미지 주소의 ?v=가 달라진다(브라우저 캐시 방지).
function latestFileMtime(dirs) {
  let latest = 0;
  const walk = (dir) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      const st = statSync(full);
      if (st.isDirectory()) walk(full);
      else if (st.mtimeMs > latest) latest = st.mtimeMs;
    }
  };
  dirs.forEach(walk);
  return latest ? String(Math.floor(latest / 1000)) : '';
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${port}`);
    const blockReason = getRequestBlockReason({headers: req.headers, method: req.method, pathname: url.pathname, port});
    if (blockReason) {
      console.warn(`[Request Guard] 외부 요청 차단 (${blockReason}): ${req.method} ${url.pathname}`);
      return json(res, 403, {error: '다른 사이트에서 온 요청이라 막았습니다. 대시보드 화면에서 다시 시도하세요.'});
    }
    if (url.pathname === '/') {
      res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'});
      res.end(pageHtml.replace('<script>', () => '<script>' + String.fromCharCode(10) + clientVideoFormatSource + String.fromCharCode(10)));
      return;
    }
    // 합친 아웃라이어 리포트 화면(읽기 전용, 2026-11-12). 캡처는 2026-11-16부터 깃으로 동기화된다 —
    // 빠진 캡처가 있으면 서버가 뒤에서 하나씩 만들고 화면은 안내를 띄운 뒤 스스로 새로고침한다.
    if (url.pathname === '/outlier-reports') {
      res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'});
      res.end(renderHubReportIndex(loadHubItems(projectDir), {sheetLinks: sheetLinksByVideo(loadTransformSheets()), format: String(url.searchParams.get('format') || '')}));
      return;
    }
    const outlierReportMatch = url.pathname.match(/^\/outlier-report\/([\w-]{11})$/);
    if (outlierReportMatch) {
      const hubItem = loadHubItems(projectDir).find((i) => i.videoId === outlierReportMatch[1]);
      const allSheets = loadTransformSheets();
      if (!hubItem) {
        res.writeHead(404, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'});
        res.end(renderMissingReportPage(outlierReportMatch[1], {sheets: allSheets}));
        return;
      }
      res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'});
      res.end(renderHubReportPage(hubItem, {sheetLinks: sheetLinksByVideo(allSheets).get(outlierReportMatch[1]) || [], sheets: allSheets}));
      return;
    }
    // 비교 시트(2026-11-12): 경쟁 영상과 우리가 만들 콘텐츠를 같은 행에서 좌우로 비교한다. 읽기 전용.
    if (url.pathname === '/transform-sheets') {
      const reports = new Map(loadHubItems(projectDir).map((i) => [i.videoId, hubItemToReportShape(i)]));
      res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'});
      res.end(renderTransformSheetIndex(loadTransformSheets().map((sheet) => ({sheet, report: reports.get(sheet.sourceVideoId) || null}))));
      return;
    }
    // 썸네일·문구·제목 사례집(2026-11-25): 읽기 전용. 비교 시트는 여기서 고른 사례를 만드는 법 근거(case:…)로 든다.
    if (url.pathname === '/packaging-cases') {
      res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'});
      res.end(renderPackagingCasesPage(loadPackagingCases(), {recentIds: loadRecentPackagingCaseIds()}));
      return;
    }
    const sheetMatch = url.pathname.match(/^\/transform-sheet\/([\w-]{3,60})$/);
    if (sheetMatch) {
      const sid = sheetMatch[1];
      const sheet = loadTransformSheets().find((x) => x.episodeId === sid || x.sourceVideoId === sid);
      if (!sheet) return json(res, 404, {error: '이 영상의 비교 시트가 없습니다.'});
      const srcVid = sheet.sourceVideoId || '';
      const hubById = new Map(loadHubItems(projectDir).map((i) => [i.videoId, hubItemToReportShape(i)]));
      const report = srcVid ? (hubById.get(srcVid) || null) : null;
      res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'});
      const pacingForCheck = (rep) => rep?.pacing || null;
      const thumbIds = (sheet.rows || []).flatMap((r) => (r.competitor?.images || []).map((tk) => String(tk).match(/^thumb:([A-Za-z0-9_-]{11})$/)?.[1]).filter(Boolean));
      const refVideoIds = (sheet.references || []).map((r) => r.videoId).filter(Boolean);
      const refIds = [...new Set([srcVid, ...(sheet.borrowed || []).map((b) => b.fromVideoId).filter(Boolean), ...refVideoIds, ...thumbIds].filter(Boolean))];
      const refReports = [];
      for (const rid of refIds) {
        const rr = hubById.get(rid);
        if (!rr) continue;
        refReports.push({videoId: rid, label: (rr.meta?.channelTitle || '').trim() + ' · ' + String(rr.meta?.title || rid).slice(0, 26), thumbnail: rr.meta?.thumbnail || '', isLongform: !rr.isShort, studioFolds: rr.studioFolds ?? null, ratioLabel: formatRatioLabel(rr), duration: Number(rr.meta?.durationSeconds) || 0, cutCount: Number(rr.pacing?.count) || 0, moments: [], frames: []});
      }
      const allSheets = loadTransformSheets();
      const classified = classifySheetProblems(sheet, {imageExists: sheetImageExists, competitorPacing: pacingForCheck(report), allSheets, drawer: loadDrawer(projectDir)});
      const study = loadCreatorStudy(sid);
      const reviewItems = collectReviewItems(sid, loadAllCreatorStudies());
      res.end(renderTransformSheetPage(sheet, report, classified.blockers, {refReports, cases: loadPackagingCases().cases, blockers: classified.blockers, warnings: classified.warnings, study, reviewItems, fixPairs: loadFixPairs(), assetVersion: latestFileMtime([join(transformSheetsDir, 'images', sid)])}));
      return;
    }
    if (url.pathname === '/api/creator-study' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const vid = String(body.targetSheetId || body.videoId || '');
      if (!SAFE_SHEET_ID_RE.test(vid)) return json(res, 400, {error: '시트 ID가 이상합니다.'});
      const file = join(transformSheetsDir, vid + '.json');
      if (!existsSync(file)) return json(res, 404, {error: '비교 시트가 없습니다.'});
      try {
        const current = loadCreatorStudy(vid);
        const next = patchCreatorStudy(current, body);
        const saved = saveCreatorStudy(vid, next);
        return json(res, 200, {ok: true, study: saved});
      } catch (e) { return json(res, 400, {error: e.message}); }
    }
    if (url.pathname === '/api/creator-study-apply-script' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const vid = String(body.videoId || '');
      if (!SAFE_SHEET_ID_RE.test(vid)) return json(res, 400, {error: '시트 ID가 이상합니다.'});
      const file = join(transformSheetsDir, vid + '.json');
      if (!existsSync(file)) return json(res, 404, {error: '비교 시트가 없습니다.'});
      try {
        const cutIndex = body.cutIndex !== undefined && body.cutIndex !== null && body.cutIndex !== '' ? Number(body.cutIndex) : null;
        if (cutIndex !== null && (!Number.isInteger(cutIndex) || cutIndex < 0)) {
          return json(res, 400, {error: '컷 번호가 올바르지 않습니다.'});
        }
        const sheet = await loadJson(file);
        let study = loadCreatorStudy(vid);
        const sheetCuts = ((sheet.rows || []).find((r) => r.key === 'visual')?.ours?.cutPlan?.cuts) || [];
        const origOf = (i) => (sheetCuts[i] ? String(sheetCuts[i].narration || '') : '');
        let applyStudy = study;
        let skippedCount = 0;
        let appliedIdx = [];
        if (cutIndex !== null) {
          // 장면 하나: 그 장면의 AI 확인(저장된 피드백의 고친 글)이 지금 적용할 글과 같을 때만 적용한다
          const wantText = typeof body.text === 'string' && body.text.trim() ? body.text.trim() : String(study.scriptEdits?.[String(cutIndex)] || '').trim();
          if (wantText && wantText !== origOf(cutIndex).trim()) {
            const guard = checkApplyGuard(study, cutIndex, wantText);
            if (guard) return json(res, 400, {error: guard});
          }
          if (typeof body.text === 'string' && body.text.trim()) {
            study = patchCreatorStudy(study, {action: 'set_cut_edit', cutIndex, text: body.text, originalText: origOf(cutIndex)});
            saveCreatorStudy(vid, study);
          }
          applyStudy = study;
          appliedIdx = [cutIndex];
        } else {
          // 한 번에: AI 확인을 받은 장면만 반영하고, 건너뛴 장면 수를 알려 준다
          const okEdits = {};
          for (const [k, v] of Object.entries(study.scriptEdits || {})) {
            const i = Number(k);
            if (!sheetCuts[i] || String(v).trim() === origOf(i).trim()) continue;
            if (checkApplyGuard(study, i, v) === null) okEdits[k] = v; else skippedCount += 1;
          }
          applyStudy = {...study, scriptEdits: okEdits};
          appliedIdx = Object.keys(okEdits).map(Number);
        }
        const {sheet: next, appliedCount} = applyStudyEditsToSheet(sheet, applyStudy, {cutIndex});
        let pairsAdded = 0;
        if (appliedCount > 0) {
          await writeFile(file, JSON.stringify(next, null, 2) + '\n', 'utf8');
          // 적용한 고침을 "고치기 전 → 고친 뒤" 짝으로 쌓는다(다음 편 검사·AI 확인에 쓰임)
          try {
            const nextCuts = ((next.rows || []).find((r) => r.key === 'visual')?.ours?.cutPlan?.cuts) || [];
            const entries = appliedIdx.flatMap((i) => extractFixPairs(origOf(i), String(nextCuts[i]?.narration || '')).map((p) => ({...p, sheetId: vid, cutIndex: i})));
            pairsAdded = appendFixPairs(entries);
          } catch (e) { console.error('고친 말 짝 저장 실패:', e.message); }
        }
        return json(res, 200, {ok: true, appliedCount, skippedCount, cutIndex, pairsAdded});
      } catch (e) { return json(res, 400, {error: e.message}); }
    }
    if (url.pathname === '/api/creator-study-tutor' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const vid = String(body.videoId || '');
      if (!SAFE_SHEET_ID_RE.test(vid)) return json(res, 400, {error: '시트 ID가 이상합니다.'});
      const file = join(transformSheetsDir, vid + '.json');
      if (!existsSync(file)) return json(res, 404, {error: '비교 시트가 없습니다.'});
      const apiKey = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY;
      try {
        const sheet = await loadJson(file);
        const cuts = ((sheet.rows || []).find((r) => r.key === 'visual')?.ours?.cutPlan?.cuts) || [];
        const mode = String(body.mode || '');

        if (mode === 'ask_line' || mode === 'ask_free') {
          const question = String(body.question || '').trim();
          if (!question) return json(res, 400, {error: '질문 내용을 입력해 주세요.'});
          const qId = `${mode === 'ask_line' ? 'lq' : 'fq'}-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
          // 먼저 질문을 안전하게 저장한다(AI 호출이 실패해도 질문 유실 방지)
          let st = loadCreatorStudy(vid);
          st = patchCreatorStudy(st, mode === 'ask_line'
            ? {action: 'add_line_question', id: qId, cutIndex: body.cutIndex, sentenceIndex: body.sentenceIndex, excerpt: body.excerpt, question}
            : {action: 'add_free_question', id: qId, question});
          saveCreatorStudy(vid, st);

          const cut = mode === 'ask_line' ? cuts[Number(body.cutIndex)] : null;
          const aiRes = await answerStudentQuestion({
            sheet,
            question,
            excerpt: mode === 'ask_line' ? String(body.excerpt || '') : '',
            cutNarration: cut ? String(cut.narration || '') : '',
            cutEnglish: cut ? extractCutEnglish(cut) : [],
            apiKey,
          });
          st = patchCreatorStudy(loadCreatorStudy(vid), {action: 'set_question_answer', kind: mode === 'ask_line' ? 'line' : 'free', id: qId, answer: aiRes.text});
          saveCreatorStudy(vid, st);
          return json(res, 200, {ok: true, id: qId, question, answer: aiRes.text, model: aiRes.model});
        }

        if (mode === 'retry_thread_turn') {
          const kind = body.kind === 'line' ? 'line' : (body.kind === 'viewer' ? 'viewer' : 'free');
          const id = String(body.id || '');
          const turnIdx = Number(body.turnIndex);
          const st = loadCreatorStudy(vid);
          const list = kind === 'line' ? st.lineQuestions : (kind === 'viewer' ? st.viewerQuestions : st.freeQuestions);
          const target = list.find((q) => q.id === id);
          if (!target) return json(res, 404, {error: '원래 질문을 찾지 못했습니다.'});
          if (!Array.isArray(target.thread) || turnIdx < 0 || turnIdx >= target.thread.length) {
            return json(res, 400, {error: '해당 대화 순번을 찾을 수 없습니다.'});
          }
          // 다시 생성할 질문 찾기 (현재 turn이 teacher면 바로 앞의 student 발언)
          let studentPrompt = '';
          if (target.thread[turnIdx].role === 'teacher' && turnIdx > 0) {
            studentPrompt = target.thread[turnIdx - 1].text;
          } else {
            studentPrompt = target.thread[turnIdx].text;
          }
          const baseThread = [];
          if (kind === 'viewer') {
            baseThread.push({role: 'student', text: `시청자 질문: ${target.q}`});
            if (target.guessFeedback || target.teacherAnswer) baseThread.push({role: 'teacher', text: target.guessFeedback || target.teacherAnswer});
          } else {
            baseThread.push({role: 'student', text: target.question});
            if (target.answer) baseThread.push({role: 'teacher', text: target.answer});
          }
          for (let i = 0; i < turnIdx; i++) {
            if (target.thread[i].role === 'student' && i === turnIdx - 1) continue;
            baseThread.push(target.thread[i]);
          }
          const cut = kind === 'line' ? cuts[Number(target.cutIndex)] : null;
          const aiRes = await answerStudentQuestion({
            sheet,
            question: studentPrompt,
            excerpt: target.excerpt || '',
            cutNarration: cut ? String(cut.narration || '') : '',
            cutEnglish: cut ? extractCutEnglish(cut) : [],
            thread: baseThread,
            apiKey,
          });
          const updated = patchCreatorStudy(loadCreatorStudy(vid), {action: 'update_question_thread_turn', kind, id, turnIndex: turnIdx, text: aiRes.text});
          saveCreatorStudy(vid, updated);
          return json(res, 200, {ok: true, id, turnIndex: turnIdx, answer: aiRes.text, model: aiRes.model});
        }

        if (mode === 'retry_answer') {
          const kind = body.kind === 'line' ? 'line' : 'free';
          const id = String(body.id || '');
          const st = loadCreatorStudy(vid);
          const list = kind === 'line' ? st.lineQuestions : st.freeQuestions;
          const target = list.find((q) => q.id === id);
          if (!target) return json(res, 404, {error: '질문을 찾지 못했습니다.'});
          const cut = kind === 'line' ? cuts[Number(target.cutIndex)] : null;
          const aiRes = await answerStudentQuestion({
            sheet,
            question: target.question,
            excerpt: target.excerpt || '',
            cutNarration: cut ? String(cut.narration || '') : '',
            cutEnglish: cut ? extractCutEnglish(cut) : [],
            apiKey,
          });
          const updated = patchCreatorStudy(loadCreatorStudy(vid), {action: 'set_question_answer', kind, id, answer: aiRes.text});
          saveCreatorStudy(vid, updated);
          return json(res, 200, {ok: true, id, answer: aiRes.text, model: aiRes.model});
        }

        if (mode === 'followup') {
          const kind = body.kind === 'line' ? 'line' : (body.kind === 'viewer' ? 'viewer' : 'free');
          const id = String(body.id || '');
          const followUp = String(body.question || '').trim();
          if (!followUp) return json(res, 400, {error: '이어서 물어볼 내용을 입력해 주세요.'});
          const st = loadCreatorStudy(vid);
          const list = kind === 'line' ? st.lineQuestions : (kind === 'viewer' ? st.viewerQuestions : st.freeQuestions);
          const target = list.find((q) => q.id === id);
          if (!target) return json(res, 404, {error: '원래 질문을 찾지 못했습니다.'});
          const cut = kind === 'line' ? cuts[Number(target.cutIndex)] : null;
          const baseThread = [];
          if (kind === 'viewer') {
            baseThread.push({role: 'student', text: `시청자 질문: ${target.q}${target.guess ? ` (내 생각: ${target.guess})` : ''}`});
            if (target.guessFeedback || target.teacherAnswer) {
              baseThread.push({role: 'teacher', text: target.guessFeedback || target.teacherAnswer});
            }
          } else {
            baseThread.push({role: 'student', text: target.question});
            if (target.answer) baseThread.push({role: 'teacher', text: target.answer});
          }
          for (const t of target.thread || []) baseThread.push(t);
          const aiRes = await answerStudentQuestion({
            sheet,
            question: followUp,
            excerpt: target.excerpt || '',
            cutNarration: cut ? String(cut.narration || '') : '',
            cutEnglish: cut ? extractCutEnglish(cut) : [],
            thread: baseThread,
            apiKey,
          });
          const updated = patchCreatorStudy(loadCreatorStudy(vid), {action: 'append_question_thread', kind, id, question: followUp, answer: aiRes.text});
          saveCreatorStudy(vid, updated);
          return json(res, 200, {ok: true, id, question: followUp, answer: aiRes.text, model: aiRes.model});
        }

        if (mode === 'vq_feedback') {
          const id = String(body.id || '');
          const guess = String(body.guess || '').trim();
          let st = loadCreatorStudy(vid);
          const target = st.viewerQuestions.find((vq) => vq.id === id);
          if (!target) return json(res, 404, {error: '해당 시청자 질문을 찾지 못했습니다.'});
          st = patchCreatorStudy(st, {action: 'update_viewer_question', id, guess});
          saveCreatorStudy(vid, st);

          const aiRes = await feedbackViewerGuess({sheet, viewerQuestion: target, guess, apiKey});
          st = patchCreatorStudy(loadCreatorStudy(vid), {action: 'update_viewer_question', id, guess, guessFeedback: aiRes.text});
          saveCreatorStudy(vid, st);
          return json(res, 200, {ok: true, id, guess, guessFeedback: aiRes.text, model: aiRes.model});
        }

        if (mode === 'feedback_script_edit') {
          const cutIndex = Number(body.cutIndex);
          const draft = String(body.draft || '').trim();
          if (!Number.isInteger(cutIndex) || cutIndex < 0 || cutIndex >= cuts.length) {
            return json(res, 400, {error: '장면 번호가 올바르지 않습니다.'});
          }
          if (!draft) return json(res, 400, {error: '수정할 대본을 입력해 주세요.'});
          const cut = cuts[cutIndex];
          const originalNarration = String(cut?.narration || '').trim();
          const plan = (sheet.rows || []).find((r) => r.key === 'visual')?.ours?.cutPlan;
          const nextT = cutIndex + 1 < cuts.length ? Number(cuts[cutIndex + 1]?.t) : Number(plan?.durationSeconds);
          const cutDurationSec = Number.isFinite(Number(cut?.t)) && Number.isFinite(nextT) && nextT > Number(cut?.t) ? nextT - Number(cut.t) : null;
          // 먼저 수정본을 안전하게 저장한다(AI 연결이 실패해도 수정본 유실 방지)
          let st = patchCreatorStudy(loadCreatorStudy(vid), {action: 'set_cut_edit', cutIndex, text: draft, originalText: originalNarration});
          saveCreatorStudy(vid, st);

          const prevCut = cutIndex > 0 ? cuts[cutIndex - 1] : null;
          const nextCut = cutIndex + 1 < cuts.length ? cuts[cutIndex + 1] : null;
          // 고친 글에 검사기를 돌린다(다른 장면은 저장된 수정본 또는 원문 그대로 두고 이 장면만 고친 글로 바꿔 본다)
          const savedPairs = loadFixPairs();
          const draftTells = findNarrationTells(effectiveCutTexts(cuts, st, {[cutIndex]: draft}), {pairs: savedPairs}).findings.filter((f) => f.cutIndex === cutIndex);
          const aiRes = await feedbackScriptEdit({
            sheet,
            cutIndex,
            originalNarration,
            draft,
            cutMotion: String(cut?.motion || ''),
            cutEnglish: extractCutEnglish(cut),
            prevNarration: String(prevCut?.narration || ''),
            nextNarration: String(nextCut?.narration || ''),
            cutDurationSec,
            draftTells,
            fixPairs: savedPairs.slice(-10),
            apiKey,
          });
          st = patchCreatorStudy(loadCreatorStudy(vid), {
            action: 'set_cut_feedback',
            cutIndex,
            draft,
            originalText: originalNarration,
            feedback: aiRes.text,
            model: aiRes.model,
          });
          saveCreatorStudy(vid, st);
          return json(res, 200, {ok: true, cutIndex, draft, feedback: aiRes.text, model: aiRes.model, verdict: parseScriptVerdict(aiRes.text), feedbackBody: stripScriptVerdictLine(aiRes.text), draftTells});
        }

        if (mode === 'review_full_script') {
          // 대본 전체를 다시 보낸다: 컷마다 저장된 수정본(없으면 원문)을 이어 붙여 앞뒤 맥락·AI 티만 검수받는다
          const st = loadCreatorStudy(vid);
          const texts = effectiveCutTexts(cuts, st);
          const savedPairs = loadFixPairs();
          const {findings} = findNarrationTells(texts, {pairs: savedPairs});
          const cutList = texts.map((text, i) => ({cutIndex: i, text, findings: findings.filter((f) => f.cutIndex === i)})).filter((c) => c.text.trim());
          if (!cutList.length) return json(res, 400, {error: '검토할 대본이 없습니다.'});
          const aiRes = await reviewFullScript({sheet, cuts: cutList, fixPairs: savedPairs.slice(-10), apiKey});
          const parsed = parseFullScriptReview(aiRes.text);
          const updated = patchCreatorStudy(loadCreatorStudy(vid), {action: 'add_script_review', model: aiRes.model, raw: aiRes.text, items: parsed.items});
          saveCreatorStudy(vid, updated);
          return json(res, 200, {ok: true, model: aiRes.model, raw: aiRes.text, items: parsed.items, summary: parsed.summary});
        }

        if (mode === 'followup_script_edit') {
          const cutIndex = Number(body.cutIndex);
          const question = String(body.question || '').trim();
          if (!Number.isInteger(cutIndex) || cutIndex < 0 || cutIndex >= cuts.length) {
            return json(res, 400, {error: '장면 번호가 올바르지 않습니다.'});
          }
          if (!question) return json(res, 400, {error: '추가로 물어볼 내용을 입력해 주세요.'});
          const cut = cuts[cutIndex];
          const originalNarration = String(cut?.narration || '').trim();
          const st = loadCreatorStudy(vid);
          const fb = st.scriptFeedbacks?.[String(cutIndex)];
          const draft = String(body.draft || fb?.draft || st.scriptEdits?.[String(cutIndex)] || originalNarration).trim();
          const baseThread = [];
          if (fb?.feedback) {
            baseThread.push({role: 'student', text: `수정 대본: ${fb.draft || draft}`});
            baseThread.push({role: 'teacher', text: fb.feedback});
          }
          for (const t of fb?.thread || []) baseThread.push(t);
          const prevCut = cutIndex > 0 ? cuts[cutIndex - 1] : null;
          const nextCut = cutIndex + 1 < cuts.length ? cuts[cutIndex + 1] : null;
          const aiRes = await feedbackScriptEdit({
            sheet,
            cutIndex,
            originalNarration,
            draft,
            cutMotion: String(cut?.motion || ''),
            cutEnglish: extractCutEnglish(cut),
            prevNarration: String(prevCut?.narration || ''),
            nextNarration: String(nextCut?.narration || ''),
            thread: baseThread,
            followUp: question,
            apiKey,
          });
          const updated = patchCreatorStudy(loadCreatorStudy(vid), {
            action: 'append_cut_feedback_thread',
            cutIndex,
            question,
            answer: aiRes.text,
          });
          saveCreatorStudy(vid, updated);
          return json(res, 200, {ok: true, cutIndex, question, answer: aiRes.text, model: aiRes.model});
        }

        return json(res, 400, {error: '알 수 없는 과외 요청입니다.'});
      } catch (e) {
        return json(res, 500, {error: e.message || '선생님 답변 생성 중 오류가 발생했습니다.'});
      }
    }
    if (url.pathname === '/api/transform-sheet-approve' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const vid = String(body.videoId || '');
      if (!/^[\w-]{3,60}$/.test(vid)) return json(res, 400, {error: '시트 ID가 이상합니다.'});
      const file = join(transformSheetsDir, vid + '.json');
      if (!existsSync(file)) return json(res, 404, {error: '비교 시트가 없습니다.'});
      try {
        const result = await withSheetLock(vid, async () => {
          const sheet = await loadJson(file);
          const allSheets = loadTransformSheets();
          const {sheet: next, warnings} = approveSheet(sheet, {imageExists: sheetImageExists, allSheets, requirePicks: true, expectedId: vid, drawer: loadDrawer(projectDir)});
          await writeJsonAtomic(file, next);
          return {ok: true, status: next.status, approvedAt: next.approvedAt, warnings};
        });
        return json(res, 200, result);
      } catch (e) {
        return json(res, 400, {error: e.message, blockers: e.blockers || [], warnings: e.warnings || []});
      }
    }
    if (url.pathname === '/api/transform-sheet-pick' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const vid = String(body.videoId || '');
      if (!/^[\w-]{3,60}$/.test(vid)) return json(res, 400, {error: '시트 ID가 이상합니다.'});
      const file = join(transformSheetsDir, vid + '.json');
      if (!existsSync(file)) return json(res, 404, {error: '비교 시트가 없습니다.'});
      try {
        const result = await withSheetLock(vid, async () => {
          const pick = body.kind === 'title' ? setTitlePick : setThumbnailPick;
          const next = pick(await loadJson(file), String(body.image || ''), body.picked === true);
          await writeJsonAtomic(file, next);
          return {ok: true, thumbnailPicks: next.thumbnailPicks, titlePicks: next.titlePicks};
        });
        return json(res, 200, result);
      } catch (e) { return json(res, 400, {error: e.message}); }
    }
    const sheetImageMatch = url.pathname.match(/^\/transform-images\/([\w-]{3,60})\/((?:cuts\d*\/|raw\/|storyboard\/)?[\w.-]{1,60}\.(?:jpg|png))$/);
    if (sheetImageMatch) {
      if (sheetImageMatch[2].includes('..')) return json(res, 400, {error: '잘못된 이미지 경로입니다.'});
      const imagePath = join(transformSheetsDir, 'images', sheetImageMatch[1], sheetImageMatch[2]);
      if (!existsSync(imagePath)) return json(res, 404, {error: '이미지가 없습니다.'});
      res.writeHead(200, {'Content-Type': sheetImageMatch[2].endsWith('.png') ? 'image/png' : 'image/jpeg', 'Cache-Control': 'no-cache'});
      res.end(await readFile(imagePath));
      return;
    }
    // 연출 자료집 페이지(탭은 6개로 두기로 한 결정 때문에 따로 연다): 모든 리포트의 화면 변화. 빠진 캡처는 뒤에서 만든다.
    if (url.pathname === '/visual-library') {
      res.writeHead(302, {'Location': '/outlier-reports', 'Cache-Control': 'no-store'});
      res.end();
      return;
    }
    // 다음 기획 입력(매일 루프가 만드는 파일과 같은 계산)을 전체 관제 카드와 전체 페이지로 보여 준다.
    if (url.pathname === '/api/next-input') {
      const input = buildNextEpisodeInput(projectDir);
      let fileGeneratedAt = null;
      try { fileGeneratedAt = ((await readFile(nextEpisodeInputPath(projectDir), 'utf8')).match(/^만든 때: (\S+)/m) || [])[1] || null; } catch { /* 파일 없음 */ }
      return json(res, 200, {...input, fileGeneratedAt});
    }
    if (url.pathname === '/next-input') {
      let markdown = '';
      try { markdown = await readFile(nextEpisodeInputPath(projectDir), 'utf8'); } catch { markdown = '# 다음 기획 입력\n\n아직 파일이 없습니다. `npm run next-input`으로 만들거나 매일 루프를 기다립니다.'; }
      res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'});
      res.end(renderMarkdownPage('다음 기획 입력', markdown));
      return;
    }
    if (url.pathname === '/workflow-map') {
      const viewerPath = await ensureFreshWorkflowMap();
      res.writeHead(200, {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store'});
      res.end(await readFile(viewerPath, 'utf8'));
      return;
    }
    if (url.pathname === '/api/workflow-map/stamp') {
      // 열어 둔 지도 화면이 2분마다 묻는다: 지금 데이터로 만든 지도의 내용 지문(단계 상태·할 일이 바뀔 때만 달라짐).
      const viewerPath = await ensureFreshWorkflowMap();
      const html = await readFile(viewerPath, 'utf8');
      const sig = (html.match(/const WF_SIG = "([0-9a-f]*)"/) || [])[1] || '';
      return json(res, 200, {ok: true, sig});
    }
    if (req.method === 'POST' && url.pathname === '/api/remote-pull') {
      if (!remotePullInFlight) {
        remotePullInFlight = safePull({projectDir, redrawMap: 'auto'}).finally(() => { remotePullInFlight = null; });
      }
      const result = await remotePullInFlight;
      let needsServerRestart = false;
      if (result?.ok && !result.upToDate) {
        const mtimes = SERVER_CODE_FILES.map((f) => { try { return statSync(join(projectDir, f)).mtimeMs; } catch { return NaN; } });
        needsServerRestart = isServerStale(serverStartedAtMs, mtimes);
        if (result.map !== 'redrawn') await regenerateWorkflowMap().catch(() => {});
      }
      const ok = Boolean(result?.ok || result?.skipped);
      const status = ok ? 200 : (result?.stage === 'conflict' ? 409 : 500);
      return json(res, status, {
        ok,
        upToDate: Boolean(result?.upToDate),
        skipped: result?.skipped || null,
        stage: result?.stage || null,
        message: describeResult(result),
        restored: result?.restored || [],
        conflictsNonData: result?.conflictsNonData || [],
        needsServerRestart,
      });
    }
    if (url.pathname === '/api/workflow-map/discussions') {
      const discussionsPath = join(projectDir, 'knowledge', 'workflow-map', 'discussions.json');
      let discussions = [];
      if (existsSync(discussionsPath)) {
        try {
          const raw = await readFile(discussionsPath, 'utf8');
          const parsed = JSON.parse(raw.replace(/^\uFEFF/, ''));
          if (Array.isArray(parsed)) discussions = parsed;
        } catch {
          discussions = [];
        }
      }
      return json(res, 200, {ok: true, discussions});
    }
    if (req.method === 'POST' && url.pathname === '/api/workflow-map/comment') {
      // 논의 과정 코멘트는 메모함과 같은 방식(2026-12-05): 대표님·AI 글이 줄마다 쌓이고, AI가 답하기 전 대표님 글만 고친다. 판정은 work-memo.mjs 한 곳.
      const body = await readJsonBody(req);
      const out = applyDiscussionComment(loadDiscussions(projectDir), body, {now: new Date(), by: '대표님'});
      if (out.status !== 200) return json(res, out.status, {error: out.error});
      saveDiscussions(projectDir, out.discussions);
      await regenerateWorkflowMap();
      queueOwnerWritePush(projectDir, {kind: '논의 코멘트', file: 'knowledge/workflow-map/discussions.json'}); // 다른 PC 지도에 바로 보이게(2026-12-06)
      return json(res, 200, {ok: true, comments: out.comments, threads: discussionThreadsForView(out.discussion)});
    }
    // 연결 지도 메모함(아이디어·버그·기능·테스트)에 대표님이 코멘트를 달거나 고친다(2026-12-05 사용자 요청). 잠금 판정은 work-memo.mjs 한 곳.
    if (req.method === 'POST' && url.pathname === '/api/workflow-map/work-memo-comment') {
      const body = await readJsonBody(req);
      const memoPath = join(projectDir, 'knowledge', 'work-memos.json');
      if (!existsSync(memoPath)) return json(res, 404, {error: 'work-memos.json 파일이 없습니다.'});
      const ideaPath = join(projectDir, 'knowledge', 'idea-memo.md');
      const ideas = parseIdeaMemo(existsSync(ideaPath) ? await readFile(ideaPath, 'utf8') : '');
      const out = applyOwnerComment(loadWorkMemos(projectDir), ideas, body, {now: new Date()});
      if (out.status !== 200) return json(res, out.status, {error: out.error});
      saveWorkMemos(projectDir, out.store);
      await regenerateWorkflowMap();
      queueOwnerWritePush(projectDir, {kind: '메모 코멘트', file: 'knowledge/work-memos.json'});
      return json(res, 200, {ok: true, comments: out.comments});
    }
    // 대표님이 지도 메모함에서 아이디어·버그를 직접 쓰고 고치고 지운다(2026-12-06 대표님 확정). 허용 여부·글 처리는 work-memo.mjs 한 곳.
    if (req.method === 'POST' && url.pathname === '/api/workflow-map/owner-idea') {
      const body = await readJsonBody(req);
      const ideaPath = join(projectDir, 'knowledge', 'idea-memo.md');
      if (!existsSync(ideaPath)) return json(res, 404, {error: 'idea-memo.md 파일이 없습니다.'});
      const out = applyOwnerIdea(await readFile(ideaPath, 'utf8'), loadWorkMemos(projectDir), body, {now: new Date()});
      if (out.status !== 200) return json(res, out.status, {error: out.error});
      await writeFile(ideaPath, out.md, 'utf8');
      if (out.store) saveWorkMemos(projectDir, out.store);
      await regenerateWorkflowMap();
      queueOwnerWritePush(projectDir, {kind: '아이디어', file: 'knowledge/idea-memo.md'});
      return json(res, 200, {ok: true, ideaKey: out.ideaKey || ''});
    }
    if (req.method === 'POST' && url.pathname === '/api/workflow-map/owner-bug') {
      const body = await readJsonBody(req);
      const out = applyOwnerBug(loadWorkMemos(projectDir), body, {now: new Date()});
      if (out.status !== 200) return json(res, out.status, {error: out.error});
      saveWorkMemos(projectDir, out.store);
      await regenerateWorkflowMap();
      queueOwnerWritePush(projectDir, {kind: '버그', file: 'knowledge/work-memos.json'});
      return json(res, 200, {ok: true, id: out.id});
    }
    if (req.method === 'POST' && url.pathname === '/api/workflow-map/owner-code') {
      const body = await readJsonBody(req);
      const out = applyOwnerCode(loadWorkMemos(projectDir), body, {now: new Date()});
      if (out.status !== 200) return json(res, out.status, {error: out.error});
      saveWorkMemos(projectDir, out.store);
      await regenerateWorkflowMap();
      queueOwnerWritePush(projectDir, {kind: '관리 코드', file: 'knowledge/work-memos.json'});
      return json(res, 200, {ok: true, id: out.id});
    }
    if (req.method === 'POST' && url.pathname === '/api/workflow-map/apply') {
      const body = await readJsonBody(req);
      const discussionId = String(body?.discussionId || '').trim();
      if (!discussionId) return json(res, 400, {error: 'discussionId가 필요합니다.'});
      const discussionsPath = join(projectDir, 'knowledge', 'workflow-map', 'discussions.json');
      if (!existsSync(discussionsPath)) return json(res, 404, {error: 'discussions.json 파일이 없습니다.'});
      const list = JSON.parse((await readFile(discussionsPath, 'utf8')).replace(/^\uFEFF/, ''));
      const target = Array.isArray(list) ? list.find((d) => d && d.id === discussionId) : null;
      if (!target) return json(res, 404, {error: '해당 논의 안건을 찾지 못했습니다.'});
      const nextStatus = String(body?.status || '').trim();
      if (['discussing', 'agreed', 'applied'].includes(nextStatus)) {
        target.status = nextStatus;
        if (nextStatus === 'applied' && !target.appliedAt) target.appliedAt = kstIso(new Date());
      }
      await writeFile(discussionsPath, JSON.stringify(list, null, 2) + '\n', 'utf8');
      let syncedMemos = {closedIds: [], keptDecisionIds: []};
      let syncedIdeas = [];
      if (target.status === 'applied') {
        const now = new Date();
        let memoStore = loadWorkMemos(projectDir);
        const memoRes = syncMemosOnDiscussionApplied(memoStore, target, {now});
        let memoDirty = false;
        if (memoRes.changed) {
          memoStore = memoRes.store;
          memoDirty = true;
        }
        syncedMemos = {closedIds: memoRes.closedIds, keptDecisionIds: memoRes.keptDecisionIds};
        const ideaPath = join(projectDir, ...IDEA_MEMO_REL.split('/'));
        if (existsSync(ideaPath)) {
          const ideaRes = syncIdeasOnDiscussionApplied(await readFile(ideaPath, 'utf8'), memoStore, target, {now});
          if (ideaRes.changed) {
            await writeFile(ideaPath, ideaRes.ideaMd, 'utf8');
            memoStore = ideaRes.store;
            memoDirty = true;
            syncedIdeas = ideaRes.appliedIdeaKeys;
            queueOwnerWritePush(projectDir, {kind: '아이디어 자동 정리', file: IDEA_MEMO_REL});
          }
        }
        if (memoDirty) {
          saveWorkMemos(projectDir, memoStore);
          queueOwnerWritePush(projectDir, {kind: '메모 자동 정리', file: 'knowledge/work-memos.json'});
        }
      }
      await regenerateWorkflowMap();
      queueOwnerWritePush(projectDir, {kind: '논의 상태', file: 'knowledge/workflow-map/discussions.json'});
      return json(res, 200, {ok: true, discussion: target, syncedMemos, syncedIdeas});
    }
    // 미리보기용 원본 파일(그림·영상·소리·PDF만). 경로 검사는 /api/workflow-map/file과 같다(2026-12-05).
    if (url.pathname === '/api/workflow-map/raw') {
      const rawRel = String(url.searchParams.get('path') || '').replace(/\\/g, '/').replace(/^\/+/, '');
      if (!rawRel || rawRel.includes('..') || /(^\.env|client_secret|oauth-token|voicebox\.db|coupang-reports\.json)/i.test(rawRel) || !mimeOf(rawRel)) {
        return json(res, 403, {error: '열 수 없는 경로입니다.'});
      }
      const absPath = resolve(projectDir, rawRel);
      const relCheck = relative(projectDir, absPath);
      if (!relCheck || relCheck.startsWith('..') || !existsSync(absPath)) return json(res, 404, {error: '파일이 없습니다.'});
      pipeFileSafe(res, absPath, {'content-type': mimeOf(rawRel), 'cache-control': 'no-store'});
      return;
    }
    if (url.pathname === '/api/workflow-map/file') {
      try {
        const rawRel = String(url.searchParams.get('path') || '').replace(/\\/g, '/').replace(/^\/+/, '');
        if (!rawRel || rawRel.includes('..') || /(^\.env|client_secret|oauth-token|voicebox\.db|coupang-reports\.json)/i.test(rawRel)) {
          return json(res, 403, {error: '열 수 없는 경로입니다.'});
        }
        const absPath = resolve(projectDir, rawRel);
        const relCheck = relative(projectDir, absPath);
        if (!relCheck || relCheck.startsWith('..')) return json(res, 403, {error: '허용되지 않은 경로입니다.'});
        if (!existsSync(absPath)) return json(res, 404, {error: '파일 또는 폴더가 없습니다.'});
        const st = await stat(absPath);
        if (st.isDirectory()) {
          const entries = (await readdir(absPath, {withFileTypes: true}))
            .map((e) => ({name: e.name, isDir: e.isDirectory(), path: `${rawRel.replace(/\/$/, '')}/${e.name}`}))
            .sort((a, b) => Number(b.isDir) - Number(a.isDir) || a.name.localeCompare(b.name));
          return json(res, 200, {kind: 'dir', path: rawRel, entries: entries.slice(0, 200)});
        }
        // 그림·영상·소리·PDF는 글자로 읽지 않고 화면에 그대로 보여 준다(2026-12-05 사용자: GIF가 깨진 글자로 보임).
        const media = mediaKindOf(rawRel);
        if (media) return json(res, 200, {kind: media, path: rawRel, size: st.size, url: `/api/workflow-map/raw?path=${encodeURIComponent(rawRel)}`});
        const buf = await readFile(absPath);
        if (looksBinary(buf)) return json(res, 200, {kind: 'binary', path: rawRel, size: st.size});
        const text = buf.toString('utf8');
        const lines = text.split(/\r?\n/).length;
        if (rawRel.endsWith('.md')) {
          return json(res, 200, {kind: 'markdown', path: rawRel, content: text, lines});
        }
        if (rawRel.endsWith('.json')) {
          try {
            const parsed = JSON.parse(text.replace(/^\uFEFF/, ''));
            const isArr = Array.isArray(parsed);
            const keys = isArr ? [] : (parsed && typeof parsed === 'object' ? Object.keys(parsed) : []);
            const count = isArr ? parsed.length : (Array.isArray(parsed?.videos) ? parsed.videos.length : Array.isArray(parsed?.entries) ? parsed.entries.length : Array.isArray(parsed?.posts) ? parsed.posts.length : null);
            const updatedAt = parsed?.updatedAt || parsed?.collectedAt || parsed?.syncedAt || parsed?.finishedAt || null;
            const slim = isArr && parsed.length > 100 ? parsed.slice(0, 100) : parsed;
            return json(res, 200, {kind: 'json', path: rawRel, summary: {type: isArr ? '배열' : typeof parsed, count, keys: keys.slice(0, 12), updatedAt}, data: slim});
          } catch {
            return json(res, 200, {kind: 'code', path: rawRel, description: 'JSON 파싱 실패 — 원문 보기', content: text.split(/\r?\n/).slice(0, 200).join('\n'), lines});
          }
        }
        const descLines = headerCommentLines(text);
        return json(res, 200, {
          kind: 'code',
          path: rawRel,
          descriptionLines: descLines,
          description: descLines.join(' ') || '설명 주석 없음',
          content: text.split(/\r?\n/).slice(0, 250).join('\n'),
          lines,
        });
      } catch (err) {
        return json(res, 500, {error: err.message || '파일 읽기 오류'});
      }
    }
    if (url.pathname === '/auth') {
      if (requiredMissing.length) return json(res, 500, {error: `.env에 ${requiredMissing.join(', ')} 설정이 필요합니다.`});
      const state = randomBytes(24).toString('hex');
      states.add(state);
      setTimeout(() => states.delete(state), 10 * 60 * 1000).unref();
      const params = new URLSearchParams({
        client_id: clientId,
        redirect_uri: redirectUri,
        response_type: 'code',
        access_type: 'offline',
        // 계정과 채널을 고르는 화면을 항상 띄운다. 기본값으로 다른 채널이 잡히는 일을 막기 위해서다.
        prompt: 'select_account consent',
        include_granted_scopes: 'true',
        scope: 'https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/yt-analytics.readonly https://www.googleapis.com/auth/youtube.upload https://www.googleapis.com/auth/youtube.force-ssl',
        state,
      });
      return redirect(res, `https://accounts.google.com/o/oauth2/v2/auth?${params}`);
    }
    if (url.pathname === '/oauth2callback') {
      const state = url.searchParams.get('state');
      const code = url.searchParams.get('code');
      const oauthError = url.searchParams.get('error');
      if (oauthError) throw new Error(`Google 승인이 취소되었거나 실패했습니다: ${oauthError}`);
      if (!state || !states.delete(state)) return json(res, 400, {error: 'OAuth state가 만료되었거나 일치하지 않습니다. 처음부터 다시 연결하세요.'});
      if (!code) return json(res, 400, {error: 'Google 인증 코드가 없습니다.'});
      const token = await tokenRequest({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      });
      // 다른 채널로 로그인했으면 저장하지 않는다. 기존 연동은 그대로 남는다.
      const connected = await fetchConnectedChannel(token.access_token);
      if (!isOurChannel(connected?.id)) {
        const name = String(connected?.title || '확인 실패').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
        res.writeHead(409, {'Content-Type': 'text/html; charset=utf-8'});
        res.end(`<!doctype html><html lang="ko"><meta charset="utf-8"><title>다른 채널입니다</title><body style="font-family:sans-serif;padding:40px;line-height:1.7"><h1>다른 채널로 로그인했습니다</h1><p>선택한 채널: <b>${name}</b></p><p>이 연동은 저장하지 않았습니다. <b>이해하면 쉬운 영어</b> 채널을 골라 다시 연결해 주세요.</p><p><a href="/auth">다시 연결하기</a> · <a href="/">대시보드로 돌아가기</a></p></body></html>`);
        return;
      }
      await saveToken(token);
      return redirect(res, '/');
    }
    if (url.pathname === '/api/dashboard') {
      const data = await getFullDashboardData();
      if (!data) return json(res, 401, {error: 'YouTube 채널 연결이 필요합니다.'});
      return json(res, 200, data);
    }
    if (url.pathname === '/api/events') {
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        'Connection': 'keep-alive',
      });
      res.write(': connected\n\n');
      sseClients.add(res);
      req.on('close', () => sseClients.delete(res));
      return;
    }
    if (url.pathname === '/api/studio-scan' && (req.method === 'POST' || req.method === 'GET')) {
      const catalog = await loadJson(catalogPath);
      const packaging = await loadJson(packagingRegistryPath) || {schemaVersion: 1, items: []};
      const videos = catalog?.videos || [];
      const scanResult = await scanStudioExportFolders(videos, packaging);
      const reach = await loadJson(videoReachManualPath) || {schemaVersion: 1, videos: {}};
      if (memoryDashboardCache) {
        memoryDashboardCache.studioFolderScan = scanResult;
        memoryDashboardCache.videoReachManual = reach;
      }
      notifyClients('studio-updated', { event: { type: 'manual-scan' }, scan: scanResult, videoReachManual: reach });
      return json(res, 200, {ok: true, scan: scanResult, videoReachManual: reach});
    }
    if (url.pathname === '/api/package-image') {
      const id = String(url.searchParams.get('id') || '');
      const videoId = String(url.searchParams.get('videoId') || '');
      let relPath = null;
      if (id) {
        const registry = await loadJson(packagingRegistryPath);
        const item = registry?.items?.find((entry) => entry.id === id);
        if (item?.thumbnailPath) relPath = item.thumbnailPath;
      }
      if (!relPath && videoId) {
        const localMap = await getLocalPackageThumbnailMap();
        if (localMap[videoId]) relPath = localMap[videoId];
      }
      if (!relPath || !/^output[\\/]/.test(relPath) || relPath.includes('..')) {
        return json(res, 404, {error: '등록된 로컬 썸네일이 없습니다.'});
      }
      const filePath = resolve(projectDir, relPath);
      if (!existsSync(filePath)) return json(res, 404, {error: '썸네일 파일을 찾지 못했습니다.'});
      const image = await readFile(filePath);
      const isPng = filePath.endsWith('.png');
      res.writeHead(200, {'Content-Type': isPng ? 'image/png' : 'image/jpeg', 'Cache-Control': 'max-age=3600'});
      res.end(image);
      return;
    }
    if (url.pathname.startsWith('/api/upload-package-asset/')) {
      // 에피소드 패키지 인스펙터가 output/upload-packages/<폴더>/ 안의 썸네일 후보·영상 파일을
      // 서빙하기 위한 라우트(2026-09-04 추가). 폴더명·파일명 둘 다 사용자 입력이 아니라 서버가
      // readdir로 찾은 실제 파일명만 URL로 내보내지만, 공개 라우트인 만큼 경로 이탈은 방어적으로
      // 한 번 더 막는다 — 폴더명은 output/upload-packages 바로 아래 한 단계로 고정.
      // 폴더명 다음에 오는 나머지 구간은 전부 파일 경로로 합친다(2026-09-18 확장) —
      // subtitles/subtitles-en.srt처럼 패키지 안에 한 단계 하위 폴더(예: 다국어 자막)가
      // 생기면서 기존의 "정확히 2구간(폴더/파일)만 허용" 제약이 막아버려서 넓힘. 각 구간마다
      // '..'·'\\' 금지는 그대로 유지해 경로 이탈을 막는다.
      const rest = decodeURIComponent(url.pathname.slice('/api/upload-package-asset/'.length));
      const parts = rest.split('/');
      if (parts.length < 2 || parts.some((p) => !p || p.includes('..') || p.includes('\\'))) {
        return json(res, 400, {error: '잘못된 경로입니다.'});
      }
      const [pkgFolder, ...fileParts] = parts;
      const filename = fileParts.join('/');
      const filePath = join(projectDir, 'output', 'upload-packages', pkgFolder, ...fileParts);
      if (!existsSync(filePath)) return json(res, 404, {error: '파일을 찾지 못했습니다.'});
      const ext = filename.split('.').pop().toLowerCase();
      const contentType = {jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', mp4: 'video/mp4', html: 'text/html; charset=utf-8', srt: 'application/x-subrip; charset=utf-8'}[ext] || 'application/octet-stream';
      //썸네일 등은 같은 파일명으로 내용만 교체되는 경우가 흔하다(예: thumbnail-b.jpg 재생성).
      // 예전엔 'max-age=3600'으로 무조건 캐시해서, 파일을 갈아 끼워도 브라우저가 최대 1시간
      // 동안 옛 이미지를 계속 보여주는 버그가 있었다(2026-09-20 확인). Last-Modified 기반
      // 검증으로 바꿔 파일이 실제로 바뀌었으면 즉시 새로 받아오고, 안 바뀌었으면 304로 여전히
      // 가볍게 응답한다.
      const stats = await stat(filePath);
      const lastModified = stats.mtime.toUTCString();
      const ifModifiedSince = req.headers['if-modified-since'];
      if (ifModifiedSince && new Date(ifModifiedSince).getTime() >= stats.mtime.getTime()) {
        res.writeHead(304, {'Cache-Control': 'no-cache', 'Last-Modified': lastModified});
        res.end();
        return;
      }
      const data = await readFile(filePath);
      res.writeHead(200, {'Content-Type': contentType, 'Cache-Control': 'no-cache', 'Last-Modified': lastModified});
      res.end(data);
      return;
    }
    if (url.pathname.startsWith('/api/video-project-asset/')) {
      // 업로드 패키지가 아직 안 만들어진 영상 프로젝트(videos/<프로젝트>/)의 썸네일을 서빙한다
      // (2026-09-07 추가). A/B 시뮬레이터가 생성 직후엔 output/temp-thumbnails/를 가리키는데,
      // 그 폴더는 .gitignore 대상이라 다른 PC에는 그 파일이 없다 — VIDEO_WORKFLOW.md 규칙대로
      // videos/<프로젝트>/thumbnail-*.jpg로 옮긴 뒤에는 이 라우트로 바꿔 가리켜야 다른 PC에서도
      // 똑같이 보인다. 공개 라우트라 경로 이탈 방어 + 썸네일 파일명 패턴으로 노출 범위를 좁힌다.
      const rest = decodeURIComponent(url.pathname.slice('/api/video-project-asset/'.length));
      const parts = rest.split('/');
      if (parts.length !== 2 || parts.some((p) => !p || p.includes('..') || p.includes('\\'))) {
        return json(res, 400, {error: '잘못된 경로입니다.'});
      }
      const [project, filename] = parts;
      if (!/^thumbnail(-[a-z0-9]+)?\.(jpg|jpeg|png)$/i.test(filename)) {
        return json(res, 400, {error: '허용되지 않은 파일명입니다.'});
      }
      const filePath = join(projectDir, 'videos', project, filename);
      if (!existsSync(filePath)) return json(res, 404, {error: '파일을 찾지 못했습니다.'});
      const contentType = filename.toLowerCase().endsWith('.png') ? 'image/png' : 'image/jpeg';
      // 같은 이유로 no-cache + Last-Modified 검증으로 변경 (위 /api/upload-package-asset/ 참고).
      const projStats = await stat(filePath);
      const projLastModified = projStats.mtime.toUTCString();
      const projIfModifiedSince = req.headers['if-modified-since'];
      if (projIfModifiedSince && new Date(projIfModifiedSince).getTime() >= projStats.mtime.getTime()) {
        res.writeHead(304, {'Cache-Control': 'no-cache', 'Last-Modified': projLastModified});
        res.end();
        return;
      }
      const data = await readFile(filePath);
      res.writeHead(200, {'Content-Type': contentType, 'Cache-Control': 'no-cache', 'Last-Modified': projLastModified});
      res.end(data);
      return;
    }
    // 경쟁 영상 분석 대기 상태(2026-12-06): 읽기만 한다.
    if (url.pathname === '/api/hub-drip/status' && req.method === 'GET') {
      let pending = null;
      try { pending = loadPending(projectDir).items.length; } catch { pending = null; }
      const state = { ...readDripState(), nextRunAt: hubDripNextAt ? new Date(hubDripNextAt).toISOString() : null };
      return json(res, 200, { pending, line: pending == null ? '' : dripStatusLine(state, pending, new Date()), state });
    }
    if (url.pathname === '/api/hub-v2' && req.method === 'GET') {
      const pillar1 = loadPillar1Store(projectDir);
      const items = loadHubItems(projectDir);
      const audienceNeeds = loadHubAudienceNeeds(projectDir);
      const ledger = await loadJson(join(projectDir, LEDGER_REL), {version: 1, entries: {}, channelDefense: {}, outcomeFeedbackSummary: null});
      const outcomeFeedback = await runOutcomeFeedbackSync(projectDir, new Date()).catch(() => ({
        ok: false,
        recordedCount: ledger?.outcomeFeedbackSummary?.recordedCount || 0,
        counts: ledger?.outcomeFeedbackSummary?.counts || {},
        harvestKeywords: pillar1?.outcomeFeedback?.harvestKeywords || [],
        evaluated: [],
      }));
      return json(res, 200, {
        generatedAt: new Date().toISOString(),
        pillar1: {
          updatedAt: pillar1.updatedAt,
          seeds: pillar1.seeds || [],
          outcomeFeedback: pillar1.outcomeFeedback || null,
        },
        pillar2: {
          counts: {
            total: items.length,
            longform: items.filter((i) => i.format === '롱폼').length,
            shorts: items.filter((i) => i.format === '쇼츠').length,
            highRatio: items.filter((i) => Number(i?.ratio?.outlierRatio || 0) >= 3).length,
            lowRatio: items.filter((i) => i?.ratio?.outlierRatio != null && Number(i.ratio.outlierRatio) < 1.5).length,
            audienceNeeds: audienceNeeds.length,
          },
          items,
          channelDefense: ledger.channelDefense || {},
          audienceNeeds,
        },
        outcomeFeedback: {
          recordedCount: outcomeFeedback.recordedCount || 0,
          counts: outcomeFeedback.counts || {},
          harvestKeywords: outcomeFeedback.harvestKeywords || [],
          evaluated: outcomeFeedback.evaluated || [],
        },
      });
    }
    if (url.pathname === '/api/hub-v2/ingest' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const rawText = String(body.rawText || '').trim();
      const urls = Array.isArray(body.urls) ? body.urls : [];
      if (!rawText && urls.length === 0) {
        return json(res, 400, {error: '조사탭 링크 또는 텍스트가 필요합니다.'});
      }
      try {
        const resHub = await runPillar2Hub({
          rawText,
          urls,
          sourceTag: String(body.sourceTag || '스튜디오조사').trim() || '스튜디오조사',
          limit: Number(body.limit) || 10,
          projectDir,
          now: new Date(),
        });
        notifyClients('analysis-updated', {analyzedCount: resHub.analyzedCount, mergedCount: resHub.mergedCount});
        return json(res, 200, {
          ok: true,
          analyzedCount: resHub.analyzedCount,
          mergedCount: resHub.mergedCount,
          skippedCount: resHub.skipped.length,
        });
      } catch (err) {
        return json(res, 500, {error: err.message});
      }
    }
    if (url.pathname === '/api/planning-board' && req.method === 'GET') {
      try {
        return json(res, 200, buildPlanningBoard(projectDir, { includeCoupang: true }));
      } catch (err) {
        return json(res, 500, { error: err.message });
      }
    }
    if (url.pathname === '/api/planning-board/note' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const saved = savePlanningNote(projectDir, {
          key: body?.key,
          priority: body?.priority || '',
          memo: body?.memo || '',
        });
        queueOwnerWritePush(projectDir, { kind: '기획 리스트 메모', file: PLANNING_NOTES_REL });
        recordPcActivity({
          kind: '기획 리스트 메모',
          stage: 'Y2',
          text: `${String(body?.key || '')} (${body?.priority || '일반'}) ${String(body?.memo || '').slice(0, 40)}`.trim(),
        });
        return json(res, 200, { ok: true, saved, board: buildPlanningBoard(projectDir, { includeCoupang: true }) });
      } catch (err) {
        return json(res, 400, { error: err.message });
      }
    }
    if (url.pathname === '/api/thumb-notes' && req.method === 'GET') {
      try {
        return json(res, 200, buildThumbNotesView(projectDir));
      } catch (err) {
        return json(res, 500, { error: err.message });
      }
    }
    if (url.pathname === '/api/thumb-notes/impression' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        saveImpression(projectDir, {
          videoId: body?.videoId,
          reaction: body?.reaction || '',
          who: body?.who, curious: body?.curious, gain: body?.gain, thought: body?.thought, free: body?.free,
          aiAnswers: body?.aiAnswers,
          episodeId: body?.episodeId || '',
        });
        queueOwnerWritePush(projectDir, { kind: '썸네일 느낌', file: THUMB_IMPRESSIONS_REL });
        recordPcActivity({ kind: '썸네일 느낌', stage: 'Y2', text: `${String(body?.videoId || '')} ${body?.reaction === 'click' ? '눌렀을 것 같다' : body?.reaction === 'pass' ? '그냥 지나감' : '기록 지움'}` });
        return json(res, 200, { ok: true, view: buildThumbNotesView(projectDir) });
      } catch (err) {
        return json(res, 400, { error: err.message });
      }
    }
    if (url.pathname === '/api/thumb-notes/verdict' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        saveVerdict(projectDir, { episodeId: body?.episodeId, proposalId: body?.proposalId, verdict: body?.verdict || '', note: body?.note || '' });
        queueOwnerWritePush(projectDir, { kind: '썸네일 느낌', file: THUMB_IMPRESSIONS_REL });
        recordPcActivity({ kind: '썸네일 느낌', stage: 'Y3', text: `${String(body?.episodeId || '')} ${String(body?.proposalId || '')} ${body?.verdict || '판정 지움'}` });
        return json(res, 200, { ok: true, view: buildThumbNotesView(projectDir) });
      } catch (err) {
        return json(res, 400, { error: err.message });
      }
    }
    if (url.pathname === '/api/design-drawer' && req.method === 'GET') {
      const drawer = loadDrawer(projectDir);
      const {usedById} = collectUsedDrawerIds(projectDir);
      const items = (drawer.items || []).map((raw) => {
        const it = normalizeDrawerItem(raw);
        const usedRefs = usedById.get(it.id) || [];
        const lock = computeDrawerDeleteLock(it, usedRefs);
        return {
          ...it,
          memo: extractItemMemo(it),
          canEdit: canEditQueuedDrawerItem(it, {deleteLocked: lock.deleteLocked}),
          capturePending: hasPendingCapturePoints(it),
          usedRefs,
          deleteLocked: lock.deleteLocked,
          canDelete: lock.canDelete,
          lockReason: lock.reason,
        };
      });
      const qBatch = pickQueuedBatch(drawer);
      return json(res, 200, {
        items,
        comboSynergies: Array.isArray(drawer.comboSynergies) ? drawer.comboSynergies : [],
        hiddenCount: items.filter((x) => x.hidden === true).length,
        categories: DRAWER_CATEGORIES,
        stages: KNOWLEDGE_STAGES,
        queueBatchSize: KNOWLEDGE_QUEUE_BATCH_SIZE,
        queueSummary: {
          totalQueued: qBatch.totalQueued,
          nextBatchIds: qBatch.batch.map((x) => x.id),
          remaining: qBatch.remaining,
          requestedCount: qBatch.requestedCount,
          requestedIds: qBatch.requestedIds,
        },
        sourceIndex: buildKnowledgeSourceIndex(projectDir, {drawer, includeHidden: true}),
        inputKinds: KNOWLEDGE_INPUT_KINDS,
        intentLine1: KNOWLEDGE_INTENT_LINE1,
        intentLine2: KNOWLEDGE_INTENT_LINE2,
        customIntents: Array.isArray(drawer.customIntents) ? drawer.customIntents : [],
        catalogPath: DRAWER_CATALOG_REL,
        policyPath: DRAWER_POLICY_REL,
        mediaDir: DRAWER_MEDIA_REL,
      });
    }
    if (url.pathname === '/api/design-drawer/media' && req.method === 'GET') {
      try {
        const rawPath = url.searchParams.get('path') || '';
        const rel = toCommonRelativeMediaPath(rawPath, projectDir);
        const ext = extname(rel).toLowerCase();
        const mimeMap = {'.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif'};
        const mime = mimeMap[ext];
        if (!mime) return json(res, 403, {error: '허용되지 않는 이미지 형식입니다.'});
        const abs = join(projectDir, rel);
        if (!existsSync(abs)) return json(res, 404, {error: '이미지 파일을 찾을 수 없습니다.'});
        pipeFileSafe(res, abs, {'Content-Type': mime, 'Cache-Control': 'no-cache'});
        return;
      } catch (err) {
        return json(res, 403, {error: err.message});
      }
    }
    if (url.pathname === '/api/design-drawer/index-read' && req.method === 'GET') {
      try {
        const id = url.searchParams.get('id') || '';
        const sub = url.searchParams.get('sub') || '';
        const entry = readKnowledgeSourceIndexEntry(projectDir, id, sub);
        if (entry.missing) return json(res, 404, {error: '이 PC에 해당 파일이 없습니다.', ...entry});
        const {absPath, ...safeEntry} = entry;
        return json(res, 200, safeEntry);
      } catch (err) {
        return json(res, 403, {error: err.message});
      }
    }
    if (url.pathname === '/api/design-drawer/index-raw' && req.method === 'GET') {
      try {
        const id = url.searchParams.get('id') || '';
        const sub = url.searchParams.get('sub') || '';
        const entry = readKnowledgeSourceIndexEntry(projectDir, id, sub);
        if (entry.missing) return json(res, 404, {error: '이 PC에 해당 이미지가 없습니다.'});
        if (entry.viewKind !== 'image' || !entry.absPath) return json(res, 403, {error: '이미지 색인 항목만 원본 미리보기가 가능합니다.'});
        const mimeMap = {'.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif'};
        const mime = mimeMap[entry.ext];
        if (!mime) return json(res, 403, {error: '허용되지 않는 이미지 형식입니다.'});
        pipeFileSafe(res, entry.absPath, {'Content-Type': mime, 'Cache-Control': 'no-cache'});
        return;
      } catch (err) {
        return json(res, 403, {error: err.message});
      }
    }
    if (url.pathname === '/api/design-drawer/index-impact' && req.method === 'GET') {
      try {
        const id = url.searchParams.get('id') || '';
        const impact = inspectKnowledgeSourceReferences(projectDir, id);
        return json(res, 200, impact);
      } catch (err) {
        return json(res, 400, {error: err.message});
      }
    }
    if (url.pathname === '/api/design-drawer/delete-index' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const id = String(body?.id || '').trim();
        const action = String(body?.action || 'delete').trim();
        const resIdx = deleteOrHideKnowledgeSourceIndex(projectDir, id, {action});
        recordActivity(projectDir, {kind: '지식서랍', stage: 'Y1', text: `색인 ${resIdx.action}: ${id}`, ref: id});
        queueOwnerWritePush(projectDir, {kind: '지식서랍 색인 정리', file: 'data/youtube/design-drawer.json'});
        return json(res, 200, resIdx);
      } catch (err) {
        const status = err?.code === 'WIKI_REFERENCED' ? 409 : 400;
        return json(res, status, {error: err.message, ...(err?.impact ? {impact: err.impact} : {})});
      }
    }
    if (url.pathname === '/api/design-drawer/edit' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const item = editQueuedDrawerItem(projectDir, String(body?.id || '').trim(), {
          intentTags: Array.isArray(body?.intentTags) ? body.intentTags : [],
          memo: body?.memo ?? '',
          title: body?.title,
        });
        recordActivity(projectDir, {kind: '지식서랍', stage: 'Y1', text: `대기 카드 수정: ${item.id}`, ref: item.id});
        queueOwnerWritePush(projectDir, {kind: '지식서랍 수정', file: 'data/youtube/design-drawer.json'});
        return json(res, 200, {ok: true, item});
      } catch (err) {
        return json(res, 400, {error: err.message});
      }
    }
    if (url.pathname === '/api/design-drawer/master-prompt' && req.method === 'GET') {
      const drawer = loadDrawer(projectDir);
      return json(res, 200, {ok: true, prompt: buildGeminiGemMasterPrompt({customIntents: drawer.customIntents || []})});
    }
    if (url.pathname === '/api/design-drawer/external-prompt' && req.method === 'GET') {
      try {
        const id = url.searchParams.get('id') || '';
        const drawer = loadDrawer(projectDir);
        const item = (drawer.items || []).find((x) => x.id === id);
        if (!item) return json(res, 404, {error: `서랍에 ${id}가 없습니다.`});
        return json(res, 200, {ok: true, id, prompt: buildExternalAiPrompt(item, {customIntents: drawer.customIntents || []})});
      } catch (err) {
        return json(res, 400, {error: err.message});
      }
    }
    if (url.pathname === '/api/design-drawer/capture' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const id = String(body?.id || '').trim();
        const capRes = await extractManualTimestampFrames(projectDir, id, {
          rawTimestamps: String(body?.rawTimestamps || ''),
          mode: String(body?.mode || 'auto'),
        });
        recordActivity(projectDir, {kind: '지식서랍', stage: 'Y1', text: `시점 캡처: ${id} (${capRes.totalFrames}장)`, ref: id});
        queueOwnerWritePush(projectDir, {kind: '지식서랍 시점 캡처', file: 'data/youtube/design-drawer.json'});
        return json(res, 200, {ok: true, ...capRes});
      } catch (err) {
        return json(res, 400, {error: friendlyCaptureToolError(err?.message || String(err))});
      }
    }
    if (url.pathname === '/api/design-drawer/import-analysis' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const id = String(body?.id || '').trim();
        const result = importExternalAiAnalysis(projectDir, id, String(body?.text || ''), {
          sourceLabel: String(body?.sourceLabel || '외부 AI(초안)').trim(),
        });
        let totalFrames = 0;
        let captureWarning = '';
        if (body?.extractFrames === true && hasPendingCapturePoints(result.target)) {
          try {
            const cap = await extractManualTimestampFrames(projectDir, id);
            result.target = cap.item;
            totalFrames = cap.totalFrames;
          } catch (capErr) {
            captureWarning = friendlyCaptureToolError(capErr?.message || String(capErr));
          }
        }
        recordActivity(projectDir, {kind: '지식서랍', stage: 'Y1', text: `외부 AI 초안 저장: ${id}`, ref: id});
        queueOwnerWritePush(projectDir, {kind: '지식서랍 외부 AI 답변 저장', file: 'data/youtube/design-drawer.json'});
        return json(res, 200, {ok: true, ...result, totalFrames, ...(captureWarning ? {captureWarning} : {})});
      } catch (err) {
        return json(res, 400, {error: err.message});
      }
    }
    if (url.pathname === '/api/design-drawer/confirm-factcheck' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const id = String(body?.id || '').trim();
        const item = confirmExternalDraftFactCheck(projectDir, id, {verifiedBy: '대표님'});
        recordActivity(projectDir, {kind: '지식서랍', stage: 'Y1', text: `팩트체크 완료: ${id}`, ref: id});
        queueOwnerWritePush(projectDir, {kind: '지식서랍 팩트체크 완료', file: 'data/youtube/design-drawer.json'});
        return json(res, 200, {ok: true, item});
      } catch (err) {
        return json(res, 400, {error: err.message});
      }
    }
    if (url.pathname === '/api/design-drawer/delete' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const resDel = deleteDrawerItem(projectDir, String(body?.id || '').trim());
        recordActivity(projectDir, {kind: '지식서랍', stage: 'Y1', text: `삭제: ${resDel.deletedId}`, ref: resDel.deletedId});
        queueOwnerWritePush(projectDir, {kind: '지식서랍 삭제', file: 'data/youtube/design-drawer.json'});
        return json(res, 200, {ok: true, ...resDel});
      } catch (err) {
        const msg = String(err?.message || '');
        return json(res, msg.includes('삭제 잠금') ? 409 : 400, {error: msg});
      }
    }
    if (url.pathname === '/api/design-drawer/hide' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const item = setDrawerItemHidden(projectDir, String(body?.id || '').trim(), body?.hidden === true, {reason: body?.reason || ''});
        recordActivity(projectDir, {kind: '지식서랍', stage: 'Y1', text: `${item.hidden ? '숨김' : '숨김 해제'}: ${item.id}`, ref: item.id});
        queueOwnerWritePush(projectDir, {kind: '지식서랍 숨김', file: 'data/youtube/design-drawer.json'});
        return json(res, 200, {ok: true, item});
      } catch (err) {
        return json(res, 400, {error: err.message});
      }
    }
    if (url.pathname === '/api/design-drawer/request-analysis' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const cancel = body?.cancel === true;
        const result = requestDrawerAnalysis(projectDir, body?.ids, {cancel});
        const refs = cancel ? (result.canceledIds || []) : (result.addedIds || []);
        recordActivity(projectDir, {
          kind: '지식서랍',
          stage: 'Y1',
          text: `${cancel ? '분석 요청 해제' : '우선 분석 요청'}: ${refs.join(', ')}`,
          ref: refs[0] || '',
        });
        queueOwnerWritePush(projectDir, {kind: '지식서랍 분석 요청', file: 'data/youtube/design-drawer.json'});
        return json(res, 200, result);
      } catch (err) {
        return json(res, 400, {error: err.message});
      }
    }
    if (url.pathname === '/api/design-drawer/intent' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const action = String(body?.action || 'add').trim();
        if (action !== 'add' && action !== 'remove') {
          return json(res, 400, {error: '지원하지 않는 의도 작업입니다.'});
        }
        const customIntents = action === 'remove'
          ? removeCustomIntent(projectDir, body?.label)
          : addCustomIntent(projectDir, body?.label);
        queueOwnerWritePush(projectDir, {kind: '지식서랍 의도 편집', file: 'data/youtube/design-drawer.json'});
        return json(res, 200, {ok: true, customIntents});
      } catch (err) {
        return json(res, 400, {error: err.message});
      }
    }
    if (url.pathname === '/api/design-drawer/add' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        if (body?.legacyExtract === true) {
          const source = String(body.source || '').trim();
          const intent = String(body.intent || '').trim();
          const title = String(body.title || '').trim();
          if (!source || !intent) return json(res, 400, {error: '참고 영상 주소(또는 파일 경로)와 가져오는 의도를 모두 적어 주세요.'});
          const item = await addToDrawer(projectDir, source, {title, intent});
          recordActivity(projectDir, {kind: '지식서랍', stage: 'Y1', text: `${item.title || item.id} (${(item.categories || []).join(', ')})`, ref: item.id});
          queueOwnerWritePush(projectDir, {kind: '지식서랍 추가', file: 'data/youtube/design-drawer.json'});
          return json(res, 200, {ok: true, item, categories: classifyIntentCategories(intent)});
        }
        const addRes = await addOrImportKnowledgeItem(projectDir, body);
        const item = addRes.item;
        recordActivity(projectDir, {
          kind: '지식서랍',
          stage: 'Y1',
          text: `${item.title || item.id} [${item.inputKind}] (${(item.categories || []).join(', ')})`,
          ref: item.id,
        });
        queueOwnerWritePush(projectDir, {kind: '지식서랍 추가', file: 'data/youtube/design-drawer.json'});
        return json(res, 200, {
          ok: true,
          item,
          importedExternal: addRes.importedExternal === true,
          totalFrames: addRes.totalFrames || 0,
          ...(Array.isArray(addRes.addedCustomTags) && addRes.addedCustomTags.length ? {addedCustomTags: addRes.addedCustomTags} : {}),
          ...(addRes.captureWarning ? {captureWarning: addRes.captureWarning} : {}),
          categories: item.categories || mapIntentTagsToCategories(item.intentTags, item.intent, {inputKind: item.inputKind}),
        });
      } catch (err) {
        const isClientErr = /적어 주세요|넣어 주세요|넘습니다|선택해 주세요|지원하지 않는|비어 있습니다|JSON|너무 큽니다|안전선|원리|찾지 못했습니다|줄이어야|충돌/.test(String(err?.message || ''));
        return json(res, isClientErr ? 400 : 500, {error: err.message});
      }
    }
    if (url.pathname === '/api/episodes/summary') {
      return json(res, 200, await getEpisodesSummary());
    }
    if (url.pathname === '/api/schedule/rules' && req.method === 'GET') {
      const rules = await loadPublishRules(publishRulesPath);
      return json(res, 200, rules);
    }
    if (url.pathname === '/api/schedule/rules' && req.method === 'POST') {
      const body = await readJsonBody(req);
      // 권한 없이 켜면 올라가지도 않으면서 켜진 것처럼 보이므로 막는다.
      if (body.autoUploadEnabled === true && !hasUploadScope((await loadToken())?.scope)) {
        return json(res, 409, { error: '유튜브 업로드 권한이 없습니다. 먼저 채널을 재연동해 주세요.' });
      }
      if (body.autoUploadEnabled === true) {
        const accessToken = await getAccessToken();
        const connected = accessToken ? await getConnectedChannel(accessToken) : null;
        if (!isOurChannel(connected?.id)) {
          return json(res, 409, { error: `지금 연동된 채널은 "${connected?.title || '확인 실패'}"입니다. 재연동해서 "이해하면 쉬운 영어" 채널을 고르세요.` });
        }
      }
      const updated = await savePublishRules(publishRulesPath, body);
      return json(res, 200, { ok: true, rules: updated });
    }
    if (url.pathname === '/api/schedule/queue' && req.method === 'GET') {
      const rules = await loadPublishRules(publishRulesPath);
      const context = await loadUploadContext({ accessToken: await getAccessToken() });
      const queue = buildPublishQueue({ readyPackages: context.readyPackages, rules, latestScheduledDate: context.latestScheduledDate });
      const throttle = isUploadAllowed({
        recentUploadHistory: context.recentUploadHistory,
        maxUploadsPerDay: rules.maxUploadsPerDay,
        maxUploadsPerWeek: rules.maxUploadsPerWeek,
      });
      const nextDecision = decideNextUpload({ ...context, rules, skipDuplicateCheck: true });
      return json(res, 200, {
        ok: true,
        rules,
        queue,
        throttle,
        latestScheduledDate: context.latestScheduledDate,
        hasUploadScope: context.hasScope,
        connectedChannel: context.connectedChannel,
        channelOk: isOurChannel(context.connectedChannel?.id),
        attention: context.attention,
        notices: await scanUploadNotices(globalUploadPackagesDir),
        nextDecision: { ok: nextDecision.ok, reason: nextDecision.reason || null, episodeId: nextDecision.item?.episodeId || null },
      });
    }
    if (url.pathname === '/api/schedule/approve-thumbnail' && req.method === 'POST') {
      const { episodeId } = await readJsonBody(req);
      const readyPackages = await scanReadyPackages(globalUploadPackagesDir);
      const target = readyPackages.find((p) => p.episodeId === episodeId);
      if (!target) return json(res, 404, { error: `대기 중인 패키지(${episodeId})를 찾을 수 없습니다.` });
      try {
        return json(res, 200, { ok: true, approval: await approveThumbnail(target.pkgDir) });
      } catch (err) {
        return json(res, 400, { error: err.message });
      }
    }
    if (url.pathname === '/api/schedule/comment-done' && req.method === 'POST') {
      const { episodeId } = await readJsonBody(req);
      const notices = await scanUploadNotices(globalUploadPackagesDir);
      const target = notices.find((p) => p.episodeId === episodeId);
      if (!target) return json(res, 404, { error: `고정 댓글 안내가 있는 패키지(${episodeId})를 찾을 수 없습니다.` });
      await dismissCommentNotice(target.pkgDir);
      // 대표님이 '등록함'을 누르면 고정까지 한 것으로 적는다(2026-12-06: 자동 도구는 올림만 적고 고정은 못 한다).
      const pinKey = pinnedDoneKey(basename(target.pkgDir));
      if (pinKey) {
        const donePath = join(projectDir, 'data', 'youtube', 'after-publish-done.json');
        let doneMap = {};
        try { doneMap = JSON.parse(await readFile(donePath, 'utf8')); } catch { doneMap = {}; }
        doneMap[pinKey] = new Date().toISOString().slice(0, 10);
        await writeFile(donePath, JSON.stringify(doneMap, null, 2), 'utf8');
      }
      recordPcActivity({ kind: '고정 댓글 등록함', stage: 'Y5', text: `${episodeId} 고정 댓글 고정까지 함(대표님 확인)` });
      return json(res, 200, { ok: true });
    }
    if (url.pathname === '/api/schedule/resolve' && req.method === 'POST') {
      const { episodeId, action } = await readJsonBody(req);
      if (isUploadWorkerRunning) {
        return json(res, 409, { error: '현재 다른 동영상 업로드가 진행 중입니다. 잠시 후 다시 시도해 주세요.' });
      }
      const attention = await scanPackagesNeedingAttention(globalUploadPackagesDir);
      const target = attention.find((p) => p.episodeId === episodeId);
      if (!target) return json(res, 404, { error: `해결할 문제가 있는 패키지(${episodeId})를 찾을 수 없습니다.` });
      const accessToken = await getAccessToken();
      const result = await resolveAttention({ pkgDir: target.pkgDir, action, accessToken });
      return json(res, result.ok ? 200 : 502, result.ok ? { ok: true } : { error: result.error });
    }
    if (url.pathname === '/api/schedule/upload-now' && req.method === 'POST') {
      const body = await readJsonBody(req);
      const { episodeId, force } = body;
      if (!episodeId) return json(res, 400, { error: 'episodeId가 필요합니다.' });

      if (isUploadWorkerRunning) {
        return json(res, 409, { error: '현재 다른 동영상 업로드가 진행 중입니다. 잠시 후 다시 시도해 주세요.' });
      }

      const accessToken = await getAccessToken();
      if (!accessToken) return json(res, 401, { error: 'YouTube 채널 재연동(로그인)이 필요합니다.' });

      const rules = await loadPublishRules(publishRulesPath);

      isUploadWorkerRunning = true;
      try {
        const context = await loadUploadContext({ accessToken, checkChannel: true });
        const decision = decideNextUpload({ ...context, rules, episodeId, force: force === true });
        if (!decision.ok) {
          if (decision.code === 'duplicate') await getEpisodesSummary(true);
          return json(res, 409, { error: decision.reason, code: decision.code });
        }

        const result = await processQueueItem({ item: decision.item, accessToken, rules });
        if (result.success) {
          await finishSuccessfulUpload(decision.item.episodeId, result.videoId);
          return json(res, 200, { ok: true, result });
        } else {
          return json(res, 500, { error: result.error });
        }
      } finally {
        isUploadWorkerRunning = false;
      }
    }
    if (url.pathname === '/api/catalog') {
      const catalog = await loadJson(catalogPath);
      if (!catalog) return json(res, 404, {error: '저장된 YouTube 카탈로그가 없습니다. 먼저 /api/sync를 실행하세요.'});
      return json(res, 200, catalog);
    }
    if (url.pathname === '/api/insights/list') {
      const reports = [];
      if (existsSync(outputInsightsDir)) {
        const files = await readdir(outputInsightsDir);
        for (const file of files) {
          if (!file.endsWith('.md')) continue;
          try {
            const stat = await readFile(join(outputInsightsDir, file), 'utf8');
            const titleMatch = stat.match(/^# 📊 아웃라이어 영상 댓글 분석 리포트:\s*(.+)$/m);
            const dateMatch = stat.match(/분석 일자\*\*:\s*([0-9-]+)/);
            const channelMatch = stat.match(/채널명\*\*:\s*([^\n|]+)/);
            const typeMatch = stat.match(/분석 유형\*\*:\s*([^\n]+)/);
            const channelName = channelMatch ? channelMatch[1].trim() : '';
            const isMyChannel = channelName.includes('이해하면 쉬운') || (typeMatch && typeMatch[1].includes('우리 채널')) || file.includes('5MiM1tIpQ');
            reports.push({
              file,
              title: titleMatch ? titleMatch[1].trim() : file.replace(/\.md$/, ''),
              date: dateMatch ? dateMatch[1] : '',
              channelName,
              isMyChannel,
            });
          } catch {}
        }
      }
      return json(res, 200, {
        ok: true,
        reports: reports.reverse(),
      });
    }
    if (url.pathname === '/api/insights/report') {
      const file = url.searchParams.get('file');
      if (!file || file.includes('..') || !file.endsWith('.md')) return json(res, 400, {error: '올바른 리포트 파일명이 아닙니다.'});
      const filePath = join(outputInsightsDir, file);
      if (!existsSync(filePath)) return json(res, 404, {error: '리포트 파일을 찾을 수 없습니다.'});
      const content = await readFile(filePath, 'utf8');
      return json(res, 200, {ok: true, file, content});
    }
    if (url.pathname === '/api/scripts/list') {
      const reports = [];
      if (existsSync(outputScriptInsightsDir)) {
        const files = await readdir(outputScriptInsightsDir);
        for (const file of files) {
          if (!file.endsWith('.md')) continue;
          try {
            const stat = await readFile(join(outputScriptInsightsDir, file), 'utf8');
            const titleMatch = stat.match(/^# 📜 아웃라이어 영상 대본·스크립트 역설계 리포트:\s*(.+)$/m);
            const dateMatch = stat.match(/분석 일자\*\*:\s*([0-9-]+)/);
            const channelMatch = stat.match(/채널명\*\*:\s*([^\n|]+)/);
            const typeMatch = stat.match(/분석 유형\*\*:\s*([^\n]+)/);
            const channelName = channelMatch ? channelMatch[1].trim() : '';
            const isMyChannel = channelName.includes('이해하면 쉬운') || (typeMatch && typeMatch[1].includes('우리 채널')) || file.includes('5MiM1tIpQ');
            reports.push({
              file,
              title: titleMatch ? titleMatch[1].trim() : file.replace(/\.md$/, ''),
              date: dateMatch ? dateMatch[1] : '',
              channelName,
              isMyChannel,
            });
          } catch {}
        }
      }
      return json(res, 200, { ok: true, reports: reports.reverse() });
    }
    if (url.pathname === '/api/scripts/report') {
      const file = url.searchParams.get('file');
      if (!file || file.includes('..') || !file.endsWith('.md')) return json(res, 400, {error: '올바른 리포트 파일명이 아닙니다.'});
      const filePath = join(outputScriptInsightsDir, file);
      if (!existsSync(filePath)) return json(res, 404, {error: '리포트 파일을 찾을 수 없습니다.'});
      const content = await readFile(filePath, 'utf8');
      return json(res, 200, {ok: true, file, content});
    }
    if (url.pathname === '/api/sync' && (req.method === 'POST' || req.method === 'GET')) {
      const accessToken = await getAccessToken();
      if (!accessToken) return json(res, 401, {error: 'YouTube 채널 재연동(로그인)이 필요합니다.'});
      try {
        const dashboard = await getFullDashboardData(true);
        // 업로드 패키징(에피소드 탭)도 이 자리에서 같이 강제 새로고침한다 — 안 그러면
        // getEpisodesSummary()의 60초 메모리 캐시가 이 동기화 직후의 /api/episodes/summary
        // 요청까지 그대로 막아서, 방금 예약 건 영상의 videoId가 패키징 카드에 반영이 안 되는
        // 버그가 있었다(2026-09-11 확인 — "동기화해도 업로드 패키징에 안 나타남").
        await getEpisodesSummary(true);
        // 그 새로고침된 패키지 상태를 아이디어 보드 이력에도 반영한다 — 안 그러면 예약·공개까지
        // 끝난 에피소드도 "🔄 이미 진행 중" 배지에 계속 머물러 있는 버그가 있었다(2026-09-11
        // 확인 — "예약까지 했는데 이미 진행중이라는 배지를 달음").
        await syncIdeaBoardHistoryFromPackages();
        // 7일 판정 → 경쟁 채널 상태 반영을 동기화마다 자동으로 돌린다(2026-11-11, 자동화 우선 원칙).
        // 전에는 경쟁 탭의 "D+7 자율 순환" 버튼을 눌러야만 돌았다. 실패해도 동기화 자체는 성공으로 둔다.
        let d7 = null;
        try {
          // 판정 재료: 공개 10일이 지난 영상의 "공개 후 첫 7일 조회수"를 아직 안 받은 것만 받아 쌓는다(분석 API, 할당량 부담 없음).
          const views7dFile = views7dPath(projectDir);
          const views7dStore = await loadJson(views7dFile, {schemaVersion: 1, videos: {}});
          const catalogForViews = await loadJson(catalogPath, {videos: []});
          const todo = videosNeedingViews7d(catalogForViews.videos || [], views7dStore.videos || {}, new Date()).slice(0, 40);
          for (const v of todo) {
            const window7 = sevenDayWindow(v.publishedAt);
            try {
              const report = await analyticsQuery(accessToken, {...window7, metrics: 'views', filters: `video==${v.videoId}`});
              const views7d = Number(report.rows?.[0]?.[0] ?? 0);
              views7dStore.videos[v.videoId] = {views7d, ...window7, format: v.format || null, fetchedAt: new Date().toISOString()};
            } catch (err) {
              // 한 편이 실패해도 나머지는 계속 받는다. 실패한 편은 다음 동기화 때 다시 시도된다.
            }
          }
          if (todo.length) {
            views7dStore.updatedAt = new Date().toISOString();
            await saveJson(views7dFile, views7dStore);
          }
          const now = new Date();
          const outcomes = loadEpisodeOutcomes(projectDir, now);
          const fb = await runOutcomeFeedbackSync(projectDir, now);
          const patterns = recordSuccessPatterns(await loadJson(successPatternsPath, {schemaVersion: 1, entries: []}), outcomes, now);
          if (patterns.added.length || patterns.changed.length) await saveJson(successPatternsPath, patterns.store);
          d7 = {
            applied: fb.recordedCount || 0,
            hold: outcomes.filter((o) => o.verdict === 'hold').length,
            harvest: (fb.harvestKeywords || []).length,
            channelDefense: fb.channelDefenseCount || 0,
            patternsAdded: patterns.added.length,
            patternsChanged: patterns.changed.length,
          };
        } catch (err) {
          d7 = {error: err.message};
        }
        return json(res, 200, {ok: true, sync: dashboard.sync, channel: dashboard.channel, d7});
      } catch (err) {
        return json(res, err.status || 500, {error: err.message});
      }
    }
    if (url.pathname === '/api/matrix/data') {
      const ctrThreshold = url.searchParams.get('ctrThreshold');
      const retentionThresholdLong = url.searchParams.get('retentionThresholdLong');
      const retentionThresholdShorts = url.searchParams.get('retentionThresholdShorts');

      const dashboardData = await getFullDashboardData();
      if (!dashboardData) return json(res, 401, {error: 'YouTube 채널 데이터가 없습니다.'});

      const matrix = buildMatrixDataset(dashboardData, {
        ctrThreshold: ctrThreshold ? Number(ctrThreshold) : undefined,
        retentionThresholdLong: retentionThresholdLong ? Number(retentionThresholdLong) : undefined,
        retentionThresholdShorts: retentionThresholdShorts ? Number(retentionThresholdShorts) : undefined,
      });

      return json(res, 200, matrix);
    }
    // ---- 실제 검색 피드 & 잘된 썸네일 (2026-11-11, 예전 A/B 시뮬레이터·AI CTR 예측기 대체) ----
    // 패키지 목록: 아직 공개 안 된 편 먼저, 그다음 최근 공개 편. 썸네일 파일과 검색어 후보를 함께 준다.
    if (url.pathname === '/api/thumb-feed/packages') {
      const packagesDir = join(projectDir, 'output', 'upload-packages');
      const dirs = existsSync(packagesDir) ? (await readdir(packagesDir, {withFileTypes: true})).filter((d) => d.isDirectory()) : [];
      const items = [];
      for (const d of dirs) {
        const dir = join(packagesDir, d.name);
        const isShorts = existsSync(join(dir, 'shorts-status.json'));
        const status = await loadJson(join(dir, isShorts ? 'shorts-status.json' : 'status.json'), {});
        const files = await readdir(dir).catch(() => []);
        const thumbs = files.filter((f) => /^thumbnail[\w-]*\.(jpg|jpeg|png)$/i.test(f)).sort((a, b) => (a === 'thumbnail.jpg' ? -1 : b === 'thumbnail.jpg' ? 1 : a.localeCompare(b)));
        if (!thumbs.length) continue;
        const title = existsSync(join(dir, 'title.txt')) ? (await readFile(join(dir, 'title.txt'), 'utf8')).split(/\r?\n/)[0].trim() : d.name;
        const tags = existsSync(join(dir, 'tags.txt')) ? (await readFile(join(dir, 'tags.txt'), 'utf8')).split(/[,\n]/) : [];
        items.push({
          name: d.name,
          title,
          format: isShorts ? 'SHORTS' : 'LONGFORM',
          status: status.status || 'packaged',
          when: status.publishedAt || status.scheduledFor || null,
          thumbnails: thumbs.map((f) => ({file: f, url: '/api/upload-package-asset/' + encodeURIComponent(d.name) + '/' + encodeURIComponent(f)})),
          queries: pickSearchQueries(tags, title),
        });
      }
      items.sort((a, b) => (a.status === 'published') - (b.status === 'published') || String(b.when || '').localeCompare(String(a.when || '')));
      return json(res, 200, {ok: true, packages: items});
    }
    // 실제 한국 유튜브 검색 결과(하루 캐시) + 잘된 썸네일(검색 결과 중 구독자 대비 조회 배수 순, 경쟁 채널 아웃라이어).
    if (url.pathname === '/api/thumb-feed') {
      const query = String(url.searchParams.get('query') || '').trim().slice(0, 80);
      const format = url.searchParams.get('format') === 'SHORTS' ? 'SHORTS' : 'LONGFORM';
      try {
        const feed = await fetchSearchFeed({query, format, apiKey: process.env.YOUTUBE_API_KEY, cachePath: join(youtubeDataDir, 'thumb-feed-cache.json')});
        // 2026-12-06: 옛 시장 수요표(market-demand.json)가 12/03에 지워져 이 칸이 늘 비었다 → 새 경쟁 허브 영상에서 평소보다 많이 나온 것을 고른다.
        // 새 계산 배수가 먼저, 옛 계산(legacy)은 뒤(ratioTier). 배수 값이 없는 영상은 "크게 터진" 칸에 넣지 않는다.
        const outliers = loadHubItems(projectDir)
          .map((it) => ({...(it.ratio || {}), videoId: it.videoId, title: it.title, channelTitle: it.channelTitle, isShort: it.format === '쇼츠', viewCount: it.stats?.viewCount ?? null}))
          .filter((o) => o.videoId && (format === 'SHORTS') === o.isShort && Number.isFinite(Number(o.outlierRatio)) && Number(o.outlierRatio) > 1)
          .sort((a, b) => ratioTier(a) - ratioTier(b) || (Number(b.outlierRatio) || 0) - (Number(a.outlierRatio) || 0))
          .slice(0, 12)
          .map((o) => ({videoId: o.videoId, title: o.title, channelTitle: o.channelTitle, views: o.viewCount || null, outlierRatio: o.outlierRatio, ratioLabel: formatRatioLabel(o),
            // 비교용이라 늘 큰 크기(hqdefault 480px) — 저장된 작은 미리보기는 흐려서 우리 썸네일만 선명해 보였다(2026-11-11)
            thumbnail: 'https://i.ytimg.com/vi/' + o.videoId + '/hqdefault.jpg'}));
        return json(res, 200, {
          ok: true,
          query: feed.query, format, fetchedAt: feed.fetchedAt, fromCache: feed.fromCache,
          feed: feed.items.filter((x) => (format === 'SHORTS') === x.isShort),
          winners: rankWinners(feed.items, {format, ourChannelId: OUR_CHANNEL_ID}),
          competitorOutliers: outliers,
        });
      } catch (err) {
        return json(res, 502, {error: err.message});
      }
    }
    if (url.pathname === '/api/knowledge-db') {
      const [audienceDna, successPatterns] = await Promise.all([
        loadJson(audienceDnaPath, {schemaVersion: 1, entries: []}),
        loadJson(successPatternsPath, {schemaVersion: 1, entries: []}),
      ]);
      return json(res, 200, {ok: true, audienceDna, successPatterns});
    }
    // 이 GET 자체는 읽기 전용 — 실제 제작으로 이어진 소재의 영구 이력. state와 별도 파일이라
    // "🔄 후보 5개 생성"이 새 후보를 뽑아도 지워지지 않는다. 기록을 쓰는 쪽은 바로 아래
    // /history/register.
    if (url.pathname === '/api/idea-board/history' && req.method === 'GET') {
      try {
        const history = await loadJson(ideaBoardHistoryPath, {schemaVersion: 1, entries: []});
        return json(res, 200, history || {schemaVersion: 1, entries: []});
      } catch (err) {
        return json(res, 500, {error: err.message});
      }
    }
    // "이 주제로 진행 →" 버튼을 누르는 즉시 호출된다(2026-09-07) — 예전엔 영상이 완전히
    // 제작·예약된 뒤에야 사람이 수동으로 이 파일을 채워서, 선택 시점과 기록 시점 사이(길면
    // 며칠)에 후보를 다시 생성하면 같은 소재가 또 추천될 수 있었다. topic 문자열을 키로
    // upsert하므로, 이후 대본/렌더/예약 단계에서 같은 topic으로 다시 이 엔드포인트나 파일을
    // 직접 갱신하면(episodeSlug/episodeLabel/status/producedAt 채우기) 새로 안 늘어나고
    // 같은 항목이 업데이트된다.
    if (url.pathname === '/api/idea-board/history/register' && req.method === 'POST') {
      try {
        const body = await readJsonBody(req);
        const topic = String(body.topic || '').trim();
        if (!topic) return json(res, 400, {error: 'topic이 필요합니다.'});
        const history = await loadJson(ideaBoardHistoryPath, {schemaVersion: 1, entries: []});
        const now = new Date().toISOString();
        const idx = history.entries.findIndex((e) => String(e.topic || '').trim() === topic);
        const prev = idx !== -1 ? history.entries[idx] : null;
        // ⚠️ episodeSlug/episodeLabel/status/producedAt는 예전엔 body 값을 읽지 않고 무조건
        // prev(이전 저장값) 또는 null만 넣었다 — 바로 위 주석은 "대본/렌더/예약 단계에서 이
        // 엔드포인트를 다시 호출하면 갱신된다"고 적혀 있었지만 실제 코드는 그걸 절대 반영하지
        // 못하는 상태였다(2026-09-20 확인 — EP19가 실제로 업로드·예약까지 끝났는데도 이 값들이
        // 전부 비어 있어서, status.json 동기화를 아무리 고쳐도 아이디어 카드까지는 못 이어졌다).
        // body에 값이 오면 그걸 우선하고, 없을 때만 이전 값을 유지하도록 고침.
        const entry = {
          topic,
          angleOrHook: body.angleOrHook || prev?.angleOrHook || '',
          targetAudience: body.targetAudience || prev?.targetAudience || '',
          rank: body.rank ?? prev?.rank ?? null,
          score: body.score ?? prev?.score ?? null,
          dataSourceRefs: body.dataSourceRefs || prev?.dataSourceRefs || [],
          episodeSlug: body.episodeSlug || prev?.episodeSlug || null,
          episodeLabel: body.episodeLabel || prev?.episodeLabel || null,
          status: body.status || prev?.status || 'selected',
          selectedAt: prev?.selectedAt || now,
          producedAt: body.producedAt || prev?.producedAt || null,
        };
        if (idx !== -1) history.entries[idx] = entry; else history.entries.push(entry);
        history.schemaVersion = history.schemaVersion || 1;
        history.updatedAt = now;
        await saveJson(ideaBoardHistoryPath, history);
        return json(res, 200, {ok: true, entries: history.entries});
      } catch (err) {
        return json(res, 500, {error: err.message});
      }
    }
    if (url.pathname === '/logout') {
      if (existsSync(tokenPath)) await unlink(tokenPath);
      return redirect(res, '/');
    }
    json(res, 404, {error: 'Not found'});
  } catch (error) {
    console.error(error.message);
    json(res, error.status || 500, {error: error.message});
  }
});

let studioWatcher = null;
function startStudioAutoIngest() {
  if (studioWatcher) return studioWatcher;
  studioWatcher = startStudioWatcher({
  downloadsDir,
  studioExportDir,
  onIngest: async (event) => {
    console.log('[Studio Auto-Ingest Event]', event);
    try {
      const catalog = await loadJson(catalogPath);
      const packaging = await loadJson(packagingRegistryPath) || {schemaVersion: 1, items: []};
      const scanResult = await scanStudioExportFolders(catalog?.videos || [], packaging);
      const reach = await loadJson(videoReachManualPath) || {schemaVersion: 1, videos: {}};
      if (memoryDashboardCache) {
        memoryDashboardCache.studioFolderScan = scanResult;
        memoryDashboardCache.videoReachManual = reach;
      }
      notifyClients('studio-updated', { event, scan: scanResult, videoReachManual: reach });
    } catch (err) {
      console.error('[Studio Auto-Ingest Handler Error]', err);
    }
  },
});
  return studioWatcher;
}

async function getRecentUploadHistory() {
  if (!existsSync(globalUploadPackagesDir)) return [];
  const entries = await readdir(globalUploadPackagesDir, { withFileTypes: true });
  const history = [];
  for (const ent of entries) {
    if (!ent.isDirectory()) continue;
    const sPath = join(globalUploadPackagesDir, ent.name, 'status.json');
    if (existsSync(sPath)) {
      try {
        const s = JSON.parse(await readFile(sPath, 'utf8'));
        // 스튜디오 수동 업로드 및 자동 업로드 일시를 통합 반영
        const dt = s.uploadedAt || (s.status === 'scheduled' ? s.lastSyncedAt : null) || (s.status === 'published' ? s.publishedAt : null);
        if (dt) {
          history.push({ uploadedAt: dt, videoId: s.videoId, episodeId: ent.name });
        }
      } catch {}
    }
  }
  return history;
}

async function getLatestScheduledDate() {
  if (!existsSync(globalUploadPackagesDir)) return null;
  const entries = await readdir(globalUploadPackagesDir, { withFileTypes: true });
  let latest = null;
  for (const ent of entries) {
    if (!ent.isDirectory()) continue;
    const sPath = join(globalUploadPackagesDir, ent.name, 'status.json');
    if (existsSync(sPath)) {
      try {
        const s = JSON.parse(await readFile(sPath, 'utf8'));
        const dt = s.scheduledFor || (s.status === 'published' ? s.publishedAt : null);
        if (dt && (!latest || new Date(dt) > new Date(latest))) {
          latest = dt;
        }
      } catch {}
    }
  }
  return latest;
}

let isUploadWorkerRunning = false;
async function fetchConnectedChannel(accessToken) {
  try {
    const data = await googleGet('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', accessToken);
    const channel = data.items?.[0];
    return channel ? { id: channel.id, title: channel.snippet?.title || '' } : null;
  } catch (err) {
    console.warn('[Auto-Upload] 연동 채널 조회 실패:', err.message);
    return null;
  }
}

// 화면을 열 때마다 유튜브를 호출하지 않도록 토큰이 같으면 저장해 둔 값을 쓴다. 실패는 저장하지 않는다.
let connectedChannelMemo = { accessToken: null, channel: null };
async function getConnectedChannel(accessToken, { fresh = false } = {}) {
  if (!fresh && connectedChannelMemo.accessToken === accessToken && connectedChannelMemo.channel) return connectedChannelMemo.channel;
  const channel = await fetchConnectedChannel(accessToken);
  connectedChannelMemo = { accessToken, channel };
  return channel;
}

// 영상은 이미 올라간 뒤다. 여기서 오류가 나도 업로드 실패로 보고하면 사람이 다시 누르게 되므로 삼키고 기록만 한다.
// 커밋이 안 남는 실제 작업을 이 PC 기록에 남기고 올린다(2026-12-06 PC 맥락 잇기 ④): 다른 PC 브리핑·지도 '최근 한 일'에 보인다.
function recordPcActivity(entry) {
  if (recordActivity(projectDir, entry)) queueOwnerWritePush(projectDir, { kind: `한 일: ${entry.kind}` });
}

async function finishSuccessfulUpload(episodeId, videoId) {
  recordPcActivity({ kind: '업로드·예약', stage: 'Y5', text: `${episodeId} 올림(영상 ${videoId || '?'})` });
  try {
    await getEpisodesSummary(true);
    await syncIdeaBoardHistoryFromPackages();
    notifyClients('schedule-updated', { episodeId, videoId });
  } catch (err) {
    console.warn(`[Auto-Upload] 업로드 뒤 정리 오류 (${episodeId}, 영상은 올라갔음):`, err.message);
  }
}

// 자동 업로드와 수동 버튼, 화면 표시가 같은 정보로 판단하도록 한곳에서 모은다.
// checkChannel은 실제로 올리기 직전에만 켠다. 화면을 열 때마다 유튜브를 호출하지 않기 위해서다.
async function loadUploadContext({ accessToken = null, checkChannel = false } = {}) {
  const [token, readyPackages, attention, latestScheduledDate, recentUploadHistory] = await Promise.all([
    loadToken(),
    scanReadyPackages(globalUploadPackagesDir),
    scanPackagesNeedingAttention(globalUploadPackagesDir),
    getLatestScheduledDate(),
    getRecentUploadHistory(),
  ]);
  let existingUploads = null;
  if (checkChannel && accessToken) {
    try {
      existingUploads = await getRecentUploadsForMatching(accessToken, { fresh: true });
    } catch (err) {
      console.warn('[Auto-Upload] 채널 업로드 목록 조회 실패:', err.message);
    }
  }
  const connectedChannel = accessToken ? await getConnectedChannel(accessToken, { fresh: checkChannel }) : null;
  return { hasScope: hasUploadScope(token?.scope), connectedChannel, readyPackages, attention, latestScheduledDate, recentUploadHistory, existingUploads };
}

let lastAutoUploadWaitReason = null;
async function runAutoUploadCheck() {
  if (isUploadWorkerRunning) return;
  isUploadWorkerRunning = true;
  try {
    const rules = await loadPublishRules(publishRulesPath);
    if (!rules.autoUploadEnabled) return;

    const accessToken = await getAccessToken();
    if (!accessToken) return;

    const context = await loadUploadContext({ accessToken, checkChannel: true });
    const decision = decideNextUpload({ ...context, rules });
    if (!decision.ok) {
      if (decision.code === 'duplicate') await getEpisodesSummary(true);
      if (decision.reason !== lastAutoUploadWaitReason) console.log(`[Auto-Upload] 대기: ${decision.reason}`);
      lastAutoUploadWaitReason = decision.reason;
      return;
    }
    lastAutoUploadWaitReason = null;

    const target = decision.item;
    console.log(`[Auto-Upload] 자동 예약 업로드 실행: ${target.episodeId} -> ${target.scheduledFor}`);
    const res = await processQueueItem({ item: target, accessToken, rules });
    if (res.success) {
      console.log(`[Auto-Upload] 업로드 완료: ${target.episodeId} (videoId: ${res.videoId})`);
      for (const warning of res.warnings || []) console.warn(`[Auto-Upload] 주의: ${target.episodeId}: ${warning}`);
      await finishSuccessfulUpload(target.episodeId, res.videoId);
    } else {
      console.warn(`[Auto-Upload] 업로드 실패: ${target.episodeId}: ${res.error}`);
    }
  } catch (err) {
    console.error('[Auto-Upload] 주기적 점검 오류:', err.message);
  } finally {
    isUploadWorkerRunning = false;
  }
}

// 경쟁 영상 분석 대기를 서버가 켜져 있는 동안 45~90분 랜덤 간격으로 1회 1편씩 분석한다(2026-12-07 대표님 확정: 기계적 패턴·집 IP 재차단 예방).
// 시작 약 2분 뒤 첫 실행. 이 PC가 막혀 쉬는 중·오늘 상한 도달·새벽 루프 실행 중이면 runHubDrip이 알아서 건너뛴다. 오류는 로그만. IHM_HUB_DRIP_OFF=1이면 켜지 않는다(검사용 서버).
let hubDripRunning = false;
let hubDripNextAt = null;
function scheduleNextHubDrip(delayMs = nextRandomDripMs()) {
  hubDripNextAt = Date.now() + delayMs;
  setTimeout(runHubDripTick, delayMs).unref();
}
async function runHubDripTick() {
  if (hubDripRunning) return;
  hubDripRunning = true;
  try {
    const r = await runHubDrip({ projectDir, maxItems: DRIP_BATCH, now: new Date(), runHub: runPillar2Hub, pullBeforeRun: true, pushAfterRun: true });
    if (r.ran) console.log(`[분석 대기] ${r.done}편 분석 · 남음 ${r.left}편${r.blocked ? ' · 유튜브 막힘, 쉼' : ''}`);
    if (r.ran) recordPcActivity({ kind: DRIP_ACTIVITY_KIND, stage: 'Y1', text: `${r.done}편 분석 · 남음 ${r.left}편${r.blocked ? ' · 자막 막힘으로 쉼' : ''}` });
    if (r.error) console.error('[분석 대기] 오류:', r.error);
  } catch (err) {
    console.error('[분석 대기] 오류:', err.message);
  } finally {
    hubDripRunning = false;
    scheduleNextHubDrip();
  }
}

// 긴 영상 프레임 추출(최대 20분) 도중 요청 제한에 걸리지 않게 25분으로 넉넉히 두고, 비정상 소켓·예외는 기록해 서버가 조용히 죽지 않게 막는다(2026-12-09).
server.requestTimeout = 25 * 60 * 1000; // allow-literal: 지식서랍 영상 프레임 추출 상한(20분)보다 넉넉한 HTTP 요청 상한(25분)
const serverErrorLogPath = join(process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'), 'ihm-easy-english', 'server-error.log');
const appendServerErrorLog = (kind, err) => {
  const detail = err?.stack || err?.message || String(err);
  console.error(`[Server ${kind}]`, detail);
  try {
    mkdirSync(dirname(serverErrorLogPath), {recursive: true});
    appendFileSync(serverErrorLogPath, `[${new Date().toISOString()}] [${kind}] ${detail}\n`, 'utf8');
  } catch { /* 기록 실패로 서버를 멈추지 않는다 */ }
};
server.on('clientError', (err, socket) => {
  if (err?.code !== 'ECONNRESET' && socket?.writable) {
    try { socket.end('HTTP/1.1 400 Bad Request\r\n\r\n'); } catch { /* 이미 닫힘 */ }
  }
});
process.on('unhandledRejection', (reason) => {
  appendServerErrorLog('unhandledRejection', reason);
});
process.on('uncaughtException', (err) => {
  appendServerErrorLog('uncaughtException', err);
});

server.on('error', (err) => {
  appendServerErrorLog('listenError', err);
  if (err?.code === 'EADDRINUSE' || err?.code === 'EACCES') process.exit(1);
});

server.listen(port, '127.0.0.1', () => {
  startStudioAutoIngest();
  setInterval(runAutoUploadCheck, 5 * 60 * 1000).unref(); // allow-literal: 자동 예약 업로드 점검 주기(5분)
  if (process.env.IHM_HUB_DRIP_OFF !== '1') {
    const firstDelayMs = 2 * 60 * 1000; // allow-literal: 서버를 켠 뒤 2분 뒤 첫 실행
    scheduleNextHubDrip(firstDelayMs);
  }
  console.log(`YouTube Channel Lab: http://localhost:${port}`);
  console.log(`OAuth callback: ${redirectUri}`);
  console.log(`Downloads Auto-Ingest: watching ${downloadsDir}`);
  if (requiredMissing.length) console.log(`Missing env: ${requiredMissing.join(', ')}`);
});
