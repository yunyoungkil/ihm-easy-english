#!/usr/bin/env node
// 공개 후 자동 사후 관리 파이프라인 (2026-11-20, knowledge/youtube-operations.md 2절 4항 "자동화 우선 원칙").
// 
// 사람이 유튜브 스튜디오에 들어가 수작업하지 않아도,
// 영상이 공개되거나 예약 상태가 되었을 때 다음 3대 작업을 자동으로 검사하고 실행한다:
//   1. 재생목록 감사 및 자동 교정 (롱폼/쇼츠 오분류 즉시 제거, 누락 영상 자동 수납)
//   2. 고정 댓글 자동 게시 (pinned-comment.txt가 있는 신규 공개 영상에 자동 댓글 게시)
//   3. 쇼츠 관련 동영상 자동 연결 (롱폼이 공개된 쇼츠에 Studio 브라우저 자동화로 관련 동영상 매핑)
//
// 실행 결과를 data/youtube/after-publish-done.json에 기록하여 중복 실행을 방지하고
// 아침 시작 브리핑에서 한 줄로 완료 결과를 보고한다.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findBannedTerms } from './banned-terms.mjs';
import { runOptionalExternalSlop } from './production-gate.mjs';
import { openBackgroundPage } from './setup-automation-chrome.mjs';
import { recordActivity } from './pc-activity.mjs';
import { buildPairMaps, readPackageVideoIds } from './shorts-pairing.mjs';

export { readPackageVideoIds } from './shorts-pairing.mjs';

const __filename = fileURLToPath(import.meta.url);
const projectDir = dirname(dirname(__filename));

export const PLAYLIST_IDS = {
  LONGFORM: 'PLdTWj5v6v8zE',       // 이해하면 쉬운 영어 | 영어 읽는 법 기초 시즌1 (왕초보 영어 읽기)
  SHORTS_QUIZ: 'PLCbnHG8SDRes',    // 이해하면 쉬운 영어 | 영어 읽는 법 테스트 시즌1 (30초 퀴즈)
  PHONICS_AZ: 'PLDd1UzqQ4j3k',     // 이해하면 쉬운 영어 | 알파벳 파닉스 기초 A-Z (50대 왕초보)
  SENTENCES: 'PLezeewHeB6dg',      // 원어민이 매일 쓰는 초급 영어 20문장
};

const DAY_MS = 24 * 60 * 60 * 1000;

function readJsonSafe(filePath, fallback = {}) {
  try {
    return existsSync(filePath) ? JSON.parse(readFileSync(filePath, 'utf8')) : fallback;
  } catch {
    return fallback;
  }
}

/** OAuth Access Token 획득 및 필요시 refresh */
export async function getYouTubeAccessToken(dir = projectDir, fetchFn = globalThis.fetch) {
  const tokenPath = join(dir, '.youtube-oauth-token.json');
  if (!existsSync(tokenPath)) return null;

  const envPath = join(dir, '.env');
  let env = {};
  if (existsSync(envPath)) {
    const lines = readFileSync(envPath, 'utf8').split('\n');
    for (const l of lines) {
      const match = l.match(/^\s*([\w.-]+)\s*=\s*(.*)?\s*$/);
      if (match) {
        let val = (match[2] || '').trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        env[match[1]] = val;
      }
    }
  }

  const tokenData = readJsonSafe(tokenPath, null);
  if (!tokenData) return null;

  // 만료 1분 전까지 유효하면 재사용
  if (tokenData.access_token && tokenData.expires_at > Date.now() + 60_000) {
    return tokenData.access_token;
  }

  const clientId = process.env.YOUTUBE_CLIENT_ID || env.YOUTUBE_CLIENT_ID;
  const clientSecret = process.env.YOUTUBE_CLIENT_SECRET || env.YOUTUBE_CLIENT_SECRET;
  if (!clientId || !clientSecret || !tokenData.refresh_token) {
    return tokenData.access_token || null;
  }

  try {
    const res = await fetchFn('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: tokenData.refresh_token,
        grant_type: 'refresh_token',
      }),
    });
    const refreshed = await res.json();
    if (refreshed.access_token) {
      const updated = {
        ...tokenData,
        ...refreshed,
        refresh_token: refreshed.refresh_token || tokenData.refresh_token,
        expires_at: Date.now() + Number(refreshed.expires_in || 3600) * 1000,
      };
      writeFileSync(tokenPath, JSON.stringify(updated, null, 2), 'utf8');
      return updated.access_token;
    }
  } catch (err) {
    console.warn('[PostPublish] 토큰 갱신 실패:', err.message);
  }

  return tokenData.access_token || null;
}

/** 1. 재생목록 감사 및 오분류/누락 자동 교정 */
export async function auditAndFixPlaylists({
  accessToken,
  catalog,
  fetchFn = globalThis.fetch,
}) {
  if (!accessToken) return { ok: false, reason: 'no-token' };

  const actions = { removed: [], added: [] };
  const getItems = async (playlistId) => {
    const items = [];
    let pageToken = '';
    do {
      const url = `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&maxResults=50&playlistId=${playlistId}${pageToken ? `&pageToken=${pageToken}` : ''}`;
      const res = await fetchFn(url, { headers: { Authorization: `Bearer ${accessToken}` } });
      const data = await res.json();
      if (data.items) items.push(...data.items);
      pageToken = data.nextPageToken;
    } while (pageToken);
    return items;
  };

  const videos = catalog?.videos || [];

  // A. 롱폼 재생목록 (PLdTWj5v6v8zE) 점검
  try {
    const longItems = await getItems(PLAYLIST_IDS.LONGFORM);
    for (const it of longItems) {
      const vId = it.contentDetails?.videoId;
      const v = videos.find((x) => x.videoId === vId);
      // 쇼츠가 롱폼 목록에 잘못 들어가 있으면 삭제
      if (v && v.format === 'SHORTS') {
        const delRes = await fetchFn(`https://www.googleapis.com/youtube/v3/playlistItems?id=${it.id}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        if (delRes.ok || delRes.status === 204) {
          actions.removed.push({ playlistId: PLAYLIST_IDS.LONGFORM, videoId: vId, title: v.title });
        }
      }
    }

    // 누락된 롱폼 자동 수납 (20문장 롱폼 제외)
    const longItemVideoIds = new Set(longItems.map((i) => i.contentDetails?.videoId));
    const eligibleLongs = videos.filter((v) =>
      v.format === 'LONGFORM' &&
      v.videoId !== 'Ha_7wdnFNmo' &&
      v.videoId !== 'f4wkmIvplCc' &&
      !longItemVideoIds.has(v.videoId)
    );

    for (const v of eligibleLongs) {
      const insRes = await fetchFn('https://www.googleapis.com/youtube/v3/playlistItems?part=snippet', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          snippet: {
            playlistId: PLAYLIST_IDS.LONGFORM,
            resourceId: { kind: 'youtube#video', videoId: v.videoId },
          },
        }),
      });
      if (insRes.ok) {
        actions.added.push({ playlistId: PLAYLIST_IDS.LONGFORM, videoId: v.videoId, title: v.title });
      }
    }
  } catch (err) {
    console.warn('[PostPublish] 롱폼 재생목록 감사 중 오류:', err.message);
  }

  // B. 쇼츠 퀴즈 재생목록 (PLCbnHG8SDRes) 점검
  try {
    const quizItems = await getItems(PLAYLIST_IDS.SHORTS_QUIZ);
    const quizItemVideoIds = new Set(quizItems.map((i) => i.contentDetails?.videoId));
    const eligibleQuizShorts = videos.filter((v) =>
      v.format === 'SHORTS' &&
      v.title.includes('시즌1') &&
      !quizItemVideoIds.has(v.videoId)
    );

    for (const v of eligibleQuizShorts) {
      const insRes = await fetchFn('https://www.googleapis.com/youtube/v3/playlistItems?part=snippet', {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          snippet: {
            playlistId: PLAYLIST_IDS.SHORTS_QUIZ,
            resourceId: { kind: 'youtube#video', videoId: v.videoId },
          },
        }),
      });
      if (insRes.ok) {
        actions.added.push({ playlistId: PLAYLIST_IDS.SHORTS_QUIZ, videoId: v.videoId, title: v.title });
      }
    }
  } catch (err) {
    console.warn('[PostPublish] 쇼츠 재생목록 감사 중 오류:', err.message);
  }

  return { ok: true, actions };
}

// 끝낸 일 기록(after-publish-done.json) 키. 브리핑(growth-rules.mjs afterPublishTasks)이 읽는 형식과 같아야 한다.
// 2026-11-23: 폴더 이름을 대문자로 쓴 'EP27-SHORTS-DOGS-CATS:pinned'를 적어 브리핑이 고정 댓글을 계속 할 일로 띄웠다.
export function pinnedDoneKey(folder = '') {
  const shorts = /^ep(\d+)-shorts-/i.exec(folder);
  if (shorts) return `EP${shorts[1]}-shorts:pinned`;
  const long = /^ep(\d+)/i.exec(folder);
  return long ? `EP${long[1]}-long:pinned` : null;
}

// 고정 댓글은 "올림"과 "고정함"을 나눠 적는다(2026-12-06, 논의 2026-12-05-plan-pinned-comment-truth 1묶음).
// 유튜브 공개 기능(Data API)은 댓글을 올릴 수만 있고 상단 고정은 못 한다. 예전엔 올리기만 해도 ':pinned'(끝)를 적어
// 고정이 안 된 채 할 일에서 사라졌다(12/05 EP32 쇼츠 실측). 이제 자동 도구는 ':posted'만 적고, ':pinned'는 고정을 확인했을 때만.
export const postedDoneKey = (folder = '') => pinnedDoneKey(folder)?.replace(/:pinned$/, ':posted') ?? null;

/**
 * 외부 쓰기(고정 댓글·사후 관리) 전 원격 동기화 상태 검사 (2026-12-08 bug-20261208-2 재발 차단).
 * git pull이 실패했거나 원격보다 뒤처진 상태면 다른 PC가 이미 처리한 외부 쓰기를 중복 실행하지 않게 막는다.
 */
export function checkGitSyncForExternalWrite({ projectDir: dir = projectDir, pullResult = null, gitFn } = {}) {
  if (pullResult && pullResult.ok === false) {
    return {
      ok: false,
      reason: 'pull-failed',
      detail: pullResult.reason || '원격 받기 실패 상태에서는 외부 쓰기(댓글·사후 관리)를 실행하지 않습니다.',
    };
  }
  const runGit =
    gitFn ||
    ((args) =>
      execFileSync('git', args, {
        cwd: dir,
        encoding: 'utf8',
        timeout: 5000,
        stdio: ['ignore', 'pipe', 'ignore'],
        windowsHide: true,
      }));
  try {
    const out = runGit(['rev-list', '--count', 'HEAD..@{u}']);
    const behind = Number.parseInt(String(out || '').trim(), 10);
    if (Number.isFinite(behind) && behind > 0) {
      return {
        ok: false,
        reason: 'git-behind',
        behind,
        detail: `원격보다 ${behind}커밋 뒤처져 있어 외부 쓰기를 막았습니다. npm run pull 먼저 실행하세요.`,
      };
    }
    return { ok: true, behind: 0 };
  } catch {
    return { ok: true, skipped: 'no-git-upstream' };
  }
}

/** 유튜브 실제 댓글 목록(GET commentThreads)으로 채널 댓글·동일 문구 중복 게시 사전 확인 */
export async function hasExistingYoutubeComment({
  accessToken,
  videoId,
  commentText = '',
  fetchFn = globalThis.fetch,
} = {}) {
  if (!accessToken || !videoId) return { found: false, checked: false };
  try {
    const url = `https://www.googleapis.com/youtube/v3/commentThreads?part=snippet&videoId=${encodeURIComponent(videoId)}&maxResults=20`;
    const res = await fetchFn(url, {
      method: 'GET',
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res?.ok) return { found: false, checked: false };
    const data = await res.json();
    const targetNorm = String(commentText || '').replace(/\s+/g, '');
    for (const item of data?.items || []) {
      const top = item?.snippet?.topLevelComment?.snippet;
      if (!top) continue;
      const authorNorm = String(top.authorDisplayName || '').replace(/\s+/g, '');
      const textNorm = String(top.textOriginal || top.textDisplay || '').replace(/\s+/g, '');
      const sameAuthor = authorNorm.includes('이해하면쉬운영어');
      const sameText = targetNorm.length >= 10 && textNorm.startsWith(targetNorm.slice(0, 24));
      if (sameAuthor || sameText) {
        return { found: true, checked: true, commentId: item.id || null, author: top.authorDisplayName || '' };
      }
    }
    return { found: false, checked: true };
  } catch {
    return { found: false, checked: false };
  }
}

/** 2. 누락된 고정 댓글 자동 게시 */
export async function postPendingPinnedComments({
  accessToken,
  projectDir: dir = projectDir,
  catalog,
  fetchFn = globalThis.fetch,
  now = new Date(),
  pullResult = null,
  gitFn,
  skipSyncGuard = false,
}) {
  if (!accessToken) return { ok: false, reason: 'no-token' };

  if (!skipSyncGuard) {
    const syncGuard = checkGitSyncForExternalWrite({ projectDir: dir, pullResult, gitFn });
    if (!syncGuard.ok) {
      return { ok: false, blocked: true, reason: syncGuard.reason, detail: syncGuard.detail, posted: [] };
    }
  }

  const pkgRoot = join(dir, 'output', 'upload-packages');
  if (!existsSync(pkgRoot)) return { ok: true, posted: [] };

  const donePath = join(dir, 'data', 'youtube', 'after-publish-done.json');
  const doneMap = readJsonSafe(donePath, {});
  const posted = [];

  // 1. 패키지 디렉토리들에서 videoId 매핑 맵 생성
  const pkgDirs = existsSync(pkgRoot) ? readdirSync(pkgRoot) : [];
  const pkgByVideoId = new Map();
  for (const d of pkgDirs) {
    const dirPath = join(pkgRoot, d);
    try {
      if (!statSync(dirPath).isDirectory()) continue;
    } catch {
      continue;
    }
    let vid = null;
    let sFile = null;
    let sData = null;
    const sf = join(dirPath, 'status.json');
    const ssf = join(dirPath, 'shorts-status.json');
    if (existsSync(sf)) {
      sFile = sf;
      sData = readJsonSafe(sf, null);
      if (sData?.videoId) vid = sData.videoId;
    }
    if (!vid && existsSync(ssf)) {
      sFile = ssf;
      sData = readJsonSafe(ssf, null);
      if (sData?.videoId) vid = sData.videoId;
    }
    if (vid) {
      pkgByVideoId.set(vid, { pkgDir: dirPath, statusFile: sFile, status: sData, epFolder: d });
    }
  }

  const packages = (catalog?.videos || []).filter((v) => {
    // 공개 상태이거나 공개 시각이 지난 영상
    const isPublic = v.privacyStatus === 'public';
    const isScheduledPast = v.scheduledPublishAt && new Date(v.scheduledPublishAt) <= now;
    return isPublic || isScheduledPast;
  });

  for (const v of packages) {
    const vid = v.videoId;
    if (!vid) continue;

    // 이미 채널 댓글이 있거나 doneMap에 등록되어 있으면 생략 (공백 포함 채널명 "이해하면 쉬운영어" 대응)
    const hasOwnerComment = (v.comments || []).some((c) =>
      String(c.author || '').replace(/\s+/g, '').includes('이해하면쉬운영어'),
    );

    const pkgInfo = pkgByVideoId.get(vid);
    const epFolder = pkgInfo ? pkgInfo.epFolder : (v.videoFolder || '').toLowerCase();
    const doneKey = pinnedDoneKey(epFolder) || `${vid}:pinned`;
    const postedKey = postedDoneKey(epFolder) || `${vid}:posted`;
    const isRecorded = Boolean(doneMap[doneKey] || doneMap[postedKey]); // 올렸거나 고정했으면 다시 올리지 않는다
    const pkgDir = pkgInfo ? pkgInfo.pkgDir : join(pkgRoot, epFolder);
    const statusFile = pkgInfo ? pkgInfo.statusFile : join(pkgDir, 'status.json');
    const status = pkgInfo ? pkgInfo.status : readJsonSafe(statusFile, null);
    const commentTxtFile = join(pkgDir, 'pinned-comment.txt');

    // 낡은 status.pinnedCommentPending === true가 isRecorded·hasOwnerComment를 덮어쓰지 못하게 차단(bug-20261208-2)
    const needsComment = !isRecorded && !hasOwnerComment && (status?.pinnedCommentPending === true || existsSync(commentTxtFile));

    if (needsComment && existsSync(commentTxtFile)) {
      const text = readFileSync(commentTxtFile, 'utf8').trim();
      if (!text) continue;

      // 실제 유튜브 댓글 목록에 이미 올라가 있는지 사전 조회(다른 PC 게시·기록 누락 중복 차단)
      const liveCheck = await hasExistingYoutubeComment({ accessToken, videoId: vid, commentText: text, fetchFn });
      if (liveCheck.found) {
        doneMap[postedKey] = new Date().toISOString().slice(0, 10);
        writeFileSync(donePath, JSON.stringify(doneMap, null, 2), 'utf8');
        if (status && statusFile && status.pinnedCommentPending) {
          status.pinnedCommentPending = false;
          writeFileSync(statusFile, JSON.stringify(status, null, 2), 'utf8');
        }
        continue;
      }

      try {
        const res = await fetchFn('https://www.googleapis.com/youtube/v3/commentThreads?part=snippet', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            snippet: {
              videoId: vid,
              topLevelComment: {
                snippet: {
                  textOriginal: text,
                },
              },
            },
          }),
        });

        if (res.ok) {
          const resData = await res.json();
          posted.push({ videoId: vid, commentId: resData.id, title: v.title });

          if (status && statusFile) {
            status.pinnedCommentPending = false;
            status.pinnedCommentAt = new Date().toISOString();
            status.pinnedCommentId = resData.id;
            writeFileSync(statusFile, JSON.stringify(status, null, 2), 'utf8');
          }

          doneMap[postedKey] = new Date().toISOString().slice(0, 10); // 올림만. 고정함(':pinned')은 고정을 확인했을 때만 적는다
          writeFileSync(donePath, JSON.stringify(doneMap, null, 2), 'utf8');
          recordActivity(dir, { kind: '고정 댓글 올림', stage: 'Y5', text: `${epFolder || vid} 댓글 올림(고정은 화면에서 1번 눌러야 함)` }); // PC 맥락 잇기 ④(2026-12-06)
        }
      } catch (err) {
        console.warn(`[PostPublish] 고정 댓글 등록 실패 (${vid}):`, err.message);
      }
    }
  }

  return { ok: true, posted };
}

/**
 * 스튜디오 전용 크롬(포트 9223)에 붙어 새 탭을 연다 (2026-11-23).
 * 2026-11-23 원인: setupStudioChrome은 "지금 열린 탭 주소"로만 로그인을 판단한다. 크롬이 떠 있어도
 * youtube.com 탭만 있으면 login:'unknown'이 나오는데, 예전 코드는 'logged-in'이 아니면 전부 건너뛰어
 * 커뮤니티 글이 한 번도 올라가지 않았다. 실제로는 프로필이 로그인돼 있어 studio.youtube.com으로 가면 스튜디오에 남는다.
 * 그래서 'unknown'이면 스튜디오로 직접 가 본 뒤 주소로 다시 판정한다.
 * setupFn·connectFn을 주입하면 테스트에서 실제 브라우저 없이 확인할 수 있다.
 */
export async function connectStudio({ setupFn, connectFn, probeWaitMs = 4000 } = {}) {
  const studio = await import('./setup-studio-chrome.mjs');
  const { STUDIO_PORT, STUDIO_URL, judgeStudioLogin } = studio;
  const setup = setupFn || studio.setupStudioChrome;

  const chrome = await setup({ launchIfDown: true });
  if (!chrome?.supported) return { ok: false, reason: 'studio-chrome-unsupported' };
  if (chrome.login === 'login-needed') return { ok: false, reason: 'studio-login-needed' };

  let connect = connectFn;
  if (!connect) {
    const { chromium } = await import('playwright');
    connect = (url) => chromium.connectOverCDP(url);
  }
  const browser = await connect(`http://localhost:${STUDIO_PORT}`);
  const page = await openBackgroundPage(browser);

  if (chrome.login === 'unknown') {
    try {
      await page.goto(STUDIO_URL, { waitUntil: 'domcontentloaded' });
      await new Promise((resolve) => setTimeout(resolve, probeWaitMs));
      const result = judgeStudioLogin([page.url()]);
      if (result !== 'logged-in') {
        await page.close().catch(() => {});
        return { ok: false, reason: `studio-login-${result}` };
      }
    } catch (err) {
      await page.close().catch(() => {});
      return { ok: false, reason: 'studio-login-probe-failed', error: err.message };
    }
  }
  return { ok: true, browser, page };
}

/**
 * 관련 동영상을 달아야 할 쇼츠 목록 (2026-11-23, 2026-12-17 묶음 3 보강).
 * longByShort(패키지 metadata.relatedLongformVideoId → 시트 pairing.longform → 같은 편 번호 폴백)로 짝을 찾는다.
 * 롱폼은 공개됐거나 예약 시각이 지난 것만 짝으로 삼는다. 이미 끝낸 키(done)는 뺀다.
 */
export function findRelatedCandidates({
  catalog,
  packages = [],
  done = {},
  now = new Date(),
  longByShort = new Map(),
} = {}) {
  const videos = catalog?.videos || [];
  const shortsPkg = new Map(packages.filter((p) => p.kind === 'shorts').map((p) => [p.videoId, p]));
  const longEpByVideoId = new Map(packages.filter((p) => p.kind === 'long').map((p) => [p.videoId, p.ep]));

  const liveLongs = videos.filter((v) => {
    if (v.format !== 'LONGFORM') return false;
    return v.privacyStatus === 'public' || Boolean(v.scheduledPublishAt && new Date(v.scheduledPublishAt) <= now);
  });
  const liveLongById = new Map(liveLongs.map((v) => [v.videoId, v]));

  const candidates = [];
  for (const s of videos) {
    if (s.format !== 'SHORTS') continue;
    const pkg = shortsPkg.get(s.videoId);
    if (!pkg) continue;
    const key = `EP${pkg.ep}-shorts:related`;
    if (done[key]) continue;

    const pairedLongId = longByShort?.get?.(s.videoId);
    const companionLong = pairedLongId
      ? (liveLongById.get(pairedLongId) || null)
      : (liveLongs.find((l) => longEpByVideoId.get(l.videoId) === pkg.ep) || null);
    if (!companionLong) continue;
    candidates.push({ short: s, companionLong, key });
  }
  return candidates;
}

/** 3. 쇼츠 관련 동영상 자동 연결 (Studio Playwright 브라우저 컨트롤) */
export async function linkShortsRelatedVideos({
  projectDir: dir = projectDir,
  catalog,
  now = new Date(),
  connect = connectStudio,
} = {}) {
  const donePath = join(dir, 'data', 'youtube', 'after-publish-done.json');
  const doneMap = readJsonSafe(donePath, {});
  const linked = [];

  // 관련 동영상 연결이 필요한 쇼츠 탐색: 시트·메타 짝 또는 같은 에피소드 롱폼이 이미 공개된 경우
  const packages = readPackageVideoIds(dir);
  const { longByShort } = buildPairMaps({ dir, packages, catalog });
  const candidates = findRelatedCandidates({
    catalog,
    packages,
    done: doneMap,
    now,
    longByShort,
  });

  if (!candidates.length) return { ok: true, linked: [] };

  let page = null;
  try {
    const conn = await connect();
    if (!conn.ok) {
      return { ok: false, reason: conn.reason || 'studio-connect-failed', linked };
    }
    page = conn.page;

    for (const item of candidates) {
      try {
        await page.goto(`https://studio.youtube.com/video/${item.short.videoId}/edit`, { waitUntil: 'domcontentloaded' });
        await page.waitForTimeout(3500);

        const trigger = page.locator('ytcp-dropdown-trigger').filter({ hasText: '관련 동영상' });
        const triggerText = await trigger.innerText().catch(() => '');

        // 이미 관련 동영상이 지정되어 있으면 doneMap에 바로 기록
        if (triggerText.includes(item.companionLong.title.slice(0, 15))) {
          doneMap[item.key] = new Date().toISOString().slice(0, 10);
          linked.push({ shortId: item.short.videoId, longId: item.companionLong.videoId, status: 'already-linked' });
          continue;
        }

        // 트리거 클릭하여 '특정 동영상 선택' 팝업 오픈
        await trigger.click();
        await page.waitForTimeout(2500);

        const dialog = page.locator('ytcp-dialog').filter({ hasText: '특정 동영상 선택' });
        const card = dialog.locator('ytcp-entity-card').filter({ hasText: item.companionLong.title.slice(0, 12) }).first();

        if (await card.isVisible({ timeout: 4000 }).catch(() => false)) {
          await card.click();
          await page.waitForTimeout(2000);

          const saveBtn = page.locator('#save-button, ytcp-button#save').first();
          if (await saveBtn.isEnabled().catch(() => false)) {
            await saveBtn.click();
            await page.waitForTimeout(3000);
            doneMap[item.key] = new Date().toISOString().slice(0, 10);
            linked.push({ shortId: item.short.videoId, longId: item.companionLong.videoId, status: 'linked-and-saved' });
          }
        }
      } catch (err) {
        console.warn(`[PostPublish] 쇼츠 관련 동영상 연결 실패 (${item.short.videoId}):`, err.message);
      }
    }

    writeFileSync(donePath, JSON.stringify(doneMap, null, 2), 'utf8');
  } catch (err) {
    console.warn('[PostPublish] 스튜디오 자동화 실행 실패:', err.message);
    return { ok: false, error: err.message, linked };
  } finally {
    if (page) await page.close().catch(() => {});
  }

  return { ok: true, linked };
}

/** 글 앞부분(공백을 하나로 줄인 n글자). 중복 게시 확인과 게시 확인에 같이 쓴다. */
export function contentSnippet(content, n = 20) {
  return String(content ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
}

export const COMMUNITY_POST_FORMATS = ['text', 'quiz', 'text-poll', 'image-poll', 'image'];

const COMMUNITY_LIMITS = {
  quizOptionMax: 80, // allow-literal: YouTube 공식 퀴즈 답변 글자 수 제한
  quizExplanationMax: 500, // allow-literal: YouTube 공식 퀴즈 해설 글자 수 제한
  textPollOptionMax: 65, // allow-literal: YouTube 공식 텍스트 설문 보기 글자 수 제한
  imagePollCaptionMax: 36, // allow-literal: YouTube 공식 이미지 설문 보기 글자 수 제한
  minOptions: 2, // allow-literal: YouTube 설문/퀴즈 최소 보기 수
  maxOptions: 4, // allow-literal: YouTube 설문/퀴즈 최대 보기 수
  maxImages: 10, // allow-literal: YouTube 이미지 게시물 최대 이미지 수
};

function resolvePostAssetPath(dir, assetPath) {
  if (!assetPath) return '';
  return isAbsolute(assetPath) ? assetPath : join(dir, assetPath);
}

function collectCommunityPostTexts(postData) {
  const parts = [String(postData?.content ?? '')];
  if (postData?.explanation) parts.push(String(postData.explanation));
  if (Array.isArray(postData?.options)) {
    for (const opt of postData.options) {
      if (typeof opt === 'string') parts.push(opt);
      else if (opt && typeof opt.label === 'string') parts.push(opt.label);
    }
  }
  return parts.join('\n');
}

/**
 * 커뮤니티 글 전체(본문·보기·해설)에 AI 티 71규칙 바닥선 검사(slop-rewrite --strict)를 돌린다.
 * 2026-12-06 대표님: 커뮤니티는 승인 없이 자동 예약되니, AI가 검사를 빼먹어도 approved: true만으로 올라가면 안 된다.
 * 검사기를 못 찾으면 통과시키지 않는다(missing: true). 반환: {ok, missing, why}
 */
export function checkCommunitySlop(text, { run = runOptionalExternalSlop } = {}) {
  const body = String(text ?? '').trim();
  if (!body) return { ok: true, missing: false, why: '' };
  const tmp = mkdtempSync(join(tmpdir(), 'community-slop-'));
  try {
    const file = join(tmp, 'post.md');
    writeFileSync(file, `${body}\n`, 'utf8');
    const r = run(file) || {};
    const blockers = r.blockers || [];
    return { ok: blockers.length === 0, missing: r.available === false, why: blockers.join(' ') };
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

/**
 * 커뮤니티 글을 지금 올리면 안 되는 이유 (2026-11-23, 2026-11-24 확장). 없으면 null.
 * - 이미 올린 글·보관·이관 글, 아직 안 쓴 후보(candidate), 독립 보관함 자동 검사 미통과(approved !== true)
 *   (approved는 2026-12-04부터 대표님 승인이 아니라 AI가 자동 검사를 통과시켰다는 표시다)
 * - 시청자에게 보이면 안 되는 내부 에피소드 번호(EP27), 금지어 (본문·보기·해설 전체 검사)
 * - 형식별 필수 조건(quiz·text-poll·image-poll·image 보기 수·글자 수·이미지 파일 존재)
 * - 본 영상이 이미 나온 뒤의 예습 퀴즈("곧 공개될 본 영상"이 거짓말이 된다)
 * - 목표 시각에서 24시간 넘게 지난 글(늦게 올리면 시기가 맞지 않는다)
 * - AI 티 71규칙 바닥선 미통과(approved: true여도 막는다, 2026-12-06 대표님). 다른 이유가 없을 때 마지막에 본다(검사기 실행이 가장 느려서).
 */
export function communityPostBlockReason(
  postData,
  { now = new Date(), catalog, projectDir: dir = null, requireApproved = false, slopCheck = checkCommunitySlop } = {},
) {
  if (postData?.status === 'posted') return 'already-posted';
  if (postData?.status === 'scheduled') return 'already-scheduled';
  if (postData?.status === 'archived') return 'archived';
  if (postData?.status === 'migrated') return 'migrated';
  if (postData?.status === 'candidate') return 'not-written';
  if (requireApproved && postData?.approved !== true) return 'unapproved';

  const allText = collectCommunityPostTexts(postData);
  if (/\bEP\s*\d+/i.test(allText)) return 'internal-episode-number';
  if (findBannedTerms(allText).length > 0) return 'banned-terms';

  const format = postData?.format || 'text';
  if (!COMMUNITY_POST_FORMATS.includes(format)) return 'unsupported-format';

  if (format === 'quiz') {
    const opts = postData?.options;
    if (
      !Array.isArray(opts) ||
      opts.length < COMMUNITY_LIMITS.minOptions ||
      opts.length > COMMUNITY_LIMITS.maxOptions ||
      opts.some((o) => typeof o !== 'string' || !o.trim() || o.trim().length > COMMUNITY_LIMITS.quizOptionMax)
    ) {
      return 'invalid-quiz-options';
    }
    if (
      !Number.isInteger(postData?.correctIndex) ||
      postData.correctIndex < 0 ||
      postData.correctIndex >= opts.length
    ) {
      return 'invalid-quiz-correct-index';
    }
    if (
      postData?.explanation != null &&
      (typeof postData.explanation !== 'string' || postData.explanation.trim().length > COMMUNITY_LIMITS.quizExplanationMax)
    ) {
      return 'quiz-explanation-too-long';
    }
  } else if (format === 'text-poll') {
    const opts = postData?.options;
    if (
      !Array.isArray(opts) ||
      opts.length < COMMUNITY_LIMITS.minOptions ||
      opts.length > COMMUNITY_LIMITS.maxOptions ||
      opts.some((o) => typeof o !== 'string' || !o.trim() || o.trim().length > COMMUNITY_LIMITS.textPollOptionMax)
    ) {
      return 'invalid-poll-options';
    }
  } else if (format === 'image-poll') {
    const opts = postData?.options;
    if (
      !Array.isArray(opts) ||
      opts.length < COMMUNITY_LIMITS.minOptions ||
      opts.length > COMMUNITY_LIMITS.maxOptions ||
      opts.some(
        (o) =>
          !o ||
          typeof o.image !== 'string' ||
          !o.image.trim() ||
          (o.label != null && (typeof o.label !== 'string' || o.label.trim().length > COMMUNITY_LIMITS.imagePollCaptionMax)),
      )
    ) {
      return 'invalid-image-poll-options';
    }
    if (dir && opts.some((o) => !existsSync(resolvePostAssetPath(dir, o.image)))) {
      return 'missing-image-file';
    }
  } else if (format === 'image') {
    const imgs = postData?.images;
    if (
      !Array.isArray(imgs) ||
      imgs.length < 1 ||
      imgs.length > COMMUNITY_LIMITS.maxImages ||
      imgs.some((img) => typeof img !== 'string' || !img.trim())
    ) {
      return 'invalid-images';
    }
    if (dir && imgs.some((img) => !existsSync(resolvePostAssetPath(dir, img)))) {
      return 'missing-image-file';
    }
  }

  if (postData?.type === 'pre-quiz') {
    const scheduled = postData.companionVideoScheduledAt ? new Date(postData.companionVideoScheduledAt) : null;
    const scheduledOut = scheduled && !Number.isNaN(scheduled.getTime()) && scheduled <= now;
    const companion = postData.companionVideoId
      ? (catalog?.videos || []).find((v) => v.videoId === postData.companionVideoId)
      : null;
    if (scheduledOut || companion?.privacyStatus === 'public') return 'pre-quiz-after-video';
  }

  if (postData?.targetPublishDate) {
    const target = new Date(postData.targetPublishDate);
    if (!Number.isNaN(target.getTime()) && now - target > DAY_MS) return 'expired';
  }

  const slop = slopCheck(allText);
  if (!slop.ok) return slop.missing ? 'ai-slop-checker-missing' : 'ai-slop';
  return null;
}

/** 공개된 영상의 게시물이 미래 예약으로 밀려 있는지 검사한다(2026-12-20 대표님: 공개 직후 예약 없이 바로 공개). */
export function findDelayedPublishedVideoPosts(communityPosts = [], catalog = { videos: [] }, now = new Date()) {
  const nowMs = now.getTime();
  const pubIds = new Set((catalog?.videos || []).filter((v) => v?.videoId && v.privacyStatus === 'public' && (!v.publishedAt || Date.parse(v.publishedAt) <= nowMs)).map((v) => v.videoId));
  return (Array.isArray(communityPosts) ? communityPosts : [])
    .filter((p) => p?.status === 'scheduled' && pubIds.has(p.sourceVideoId || p.companionVideoId) && Number.isFinite(Date.parse(p.targetPublishDate || '')) && Date.parse(p.targetPublishDate) > nowMs)
    .map((p) => ({ id: p.id, sourceVideoId: p.sourceVideoId || p.companionVideoId, targetPublishDate: p.targetPublishDate }));
}

const COMMUNITY_URL = 'https://www.youtube.com/channel/UCwNrEdm2jYAtUlfHVvH3WQw/posts';

const normalizeText = (s) => String(s ?? '').replace(/\s+/g, ' ');

/**
 * 독립 커뮤니티 보관함(data/youtube/community-posts.json)과
 * 기존 업로드 패키지(output/upload-packages/<folder>/community-post.json)에서
 * 게시 후보 목록을 불러온다.
 */
export function loadCommunityPostItems(dir = projectDir) {
  const items = [];
  const standalonePath = join(dir, 'data', 'youtube', 'community-posts.json');
  if (existsSync(standalonePath)) {
    const queue = readJsonSafe(standalonePath, null);
    for (const postData of queue?.posts || []) {
      if (!postData || !postData.id || !postData.content) continue;
      if (postData.status === 'posted' || postData.status === 'scheduled' || postData.status === 'archived' || postData.status === 'migrated') continue;
      // 빈 후보(퀴즈를 아직 안 씀)는 올릴 글이 아니라 AI가 써서 예약할 할 일이다(2026-12-04 사용자: 승인 없이 자동 작성·자동 예약)
      if (postData.status === 'candidate') continue;
      items.push({
        id: postData.id,
        episodeId: postData.id,
        key: `${postData.id}:community-post`,
        source: 'standalone',
        requireApproved: true,
        standalonePath,
        postData,
      });
    }
  }

  const pkgRoot = join(dir, 'output', 'upload-packages');
  if (existsSync(pkgRoot)) {
    const folders = readdirSync(pkgRoot, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name);

    for (const f of folders) {
      const postFile = join(pkgRoot, f, 'community-post.json');
      if (!existsSync(postFile)) continue;

      const postData = readJsonSafe(postFile, null);
      if (!postData || !postData.content) continue;
      if (postData.status === 'posted' || postData.status === 'scheduled' || postData.status === 'archived' || postData.status === 'migrated') continue;

      const episodeId = postData.episodeId || f;
      items.push({
        id: episodeId,
        episodeId,
        key: `${episodeId}:community-post`,
        source: 'package',
        requireApproved: false,
        standalonePath: null,
        postData,
      });
    }
  }

  return items;
}

function markStandalonePostPublished(standalonePath, postId, status, now) {
  if (!standalonePath || !existsSync(standalonePath)) return;
  const queue = readJsonSafe(standalonePath, null);
  if (!queue || !Array.isArray(queue.posts)) return;
  const target = queue.posts.find((p) => p.id === postId);
  if (!target) return;
  target.status = 'posted';
  target.postedAt = now.toISOString();
  target.postedMode = status;
  queue.updatedAt = now.toISOString();
  writeFileSync(standalonePath, JSON.stringify(queue, null, 2), 'utf8');
}

async function clickModeButton(dialog, page, buttonName) {
  const modeBtn = dialog.getByRole('button', { name: buttonName, exact: true }).first();
  if (!(await modeBtn.isVisible().catch(() => false))) {
    await dialog.locator('#placeholder-area').first().click({ force: true }).catch(() => {});
    await page.waitForTimeout(600);
  }
  await modeBtn.click();
  await page.waitForTimeout(800);
}

async function fillYouTubeTextbox(box, value) {
  await box.click({ force: true });
  await box.fill(String(value ?? ''), { force: true });
}

/**
 * 유튜브 게시물 작성기(ytd-backstage-post-dialog-renderer)에 형식별로 내용을 채운다.
 * 2026-11-24 실제 한국어 작성 화면 접근성 라벨 기준(quiz / text-poll / image-poll / image / text).
 */
export async function fillCommunityPostComposer(page, dialog, postData, { projectDir: dir = projectDir } = {}) {
  const format = postData?.format || 'text';

  if (format === 'text') {
    await dialog.locator('#placeholder-area').first().click({ force: true });
    await page.waitForTimeout(1000);

    const imgCancel = dialog.locator('#image-preview-container button').first();
    if (await imgCancel.isVisible().catch(() => false)) {
      await imgCancel.click({ force: true });
      await page.waitForTimeout(500);
    }

    const editor = dialog.locator('#contenteditable-root').first();
    if (!(await editor.isVisible().catch(() => false))) return { ok: false, reason: 'editor-not-found' };
    await editor.click({ force: true });
    await editor.pressSequentially(postData.content);
    await page.waitForTimeout(800);
    return { ok: true };
  }

  if (format === 'quiz') {
    await clickModeButton(dialog, page, '퀴즈 추가');
    const editor = dialog.locator('#contenteditable-root').first();
    if (!(await editor.isVisible().catch(() => false))) return { ok: false, reason: 'editor-not-found' };
    await editor.click({ force: true });
    await editor.pressSequentially(postData.content);
    await page.waitForTimeout(400);

    const options = postData.options || [];
    for (let i = 2; i < options.length; i += 1) {
      await dialog.getByRole('button', { name: '답변 추가', exact: true }).first().click();
      await page.waitForTimeout(300);
    }

    for (let i = 0; i < options.length; i += 1) {
      const box = dialog.getByPlaceholder(`답변 ${i + 1}`, { exact: true }).first();
      await fillYouTubeTextbox(box, options[i]);
      await page.waitForTimeout(200);
    }

    if (postData.correctIndex > 0) {
      const markBtn = dialog.getByRole('button', { name: '정답으로 표시', exact: true }).nth(postData.correctIndex - 1);
      await markBtn.click({ force: true });
      await page.waitForTimeout(300);
    }

    if (postData.explanation) {
      const expBox = dialog.getByPlaceholder('설명 추가(선택사항)', { exact: true }).first();
      if (await expBox.isVisible().catch(() => false)) {
        await fillYouTubeTextbox(expBox, postData.explanation);
        await page.waitForTimeout(200);
      }
    }

    await page.waitForTimeout(500);
    return { ok: true };
  }

  if (format === 'text-poll') {
    await clickModeButton(dialog, page, '텍스트 설문조사 추가');
    const editor = dialog.locator('#contenteditable-root').first();
    if (!(await editor.isVisible().catch(() => false))) return { ok: false, reason: 'editor-not-found' };
    await editor.click({ force: true });
    await editor.pressSequentially(postData.content);
    await page.waitForTimeout(400);

    const options = postData.options || [];
    for (let i = 2; i < options.length; i += 1) {
      await dialog.getByRole('button', { name: '다른 옵션 추가', exact: true }).first().click();
      await page.waitForTimeout(300);
    }

    for (let i = 0; i < options.length; i += 1) {
      const box = dialog.getByPlaceholder('옵션 추가', { exact: true }).nth(i);
      await fillYouTubeTextbox(box, options[i]);
      await page.waitForTimeout(200);
    }

    await page.waitForTimeout(500);
    return { ok: true };
  }

  if (format === 'image-poll') {
    await clickModeButton(dialog, page, '이미지 설문조사 추가');
    const editor = dialog.locator('#contenteditable-root').first();
    if (!(await editor.isVisible().catch(() => false))) return { ok: false, reason: 'editor-not-found' };
    await editor.click({ force: true });
    await editor.pressSequentially(postData.content);
    await page.waitForTimeout(400);

    const options = postData.options || [];
    for (let i = 2; i < options.length; i += 1) {
      await dialog.getByRole('button', { name: '옵션 추가', exact: true }).first().click();
      await page.waitForTimeout(300);
    }

    for (let i = 0; i < options.length; i += 1) {
      const absImg = resolvePostAssetPath(dir, options[i].image);
      const fileInputs = dialog.locator('input[type="file"]');
      if ((await fileInputs.count()) > i) {
        await fileInputs.nth(i).setInputFiles(absImg);
      } else {
        const optionRow = dialog.locator('ytd-backstage-image-poll-option-renderer, ytd-poll-choice-renderer').nth(i);
        const uploadTrigger = optionRow.locator('button').first();
        const [chooser] = await Promise.all([
          page.waitForEvent('filechooser', { timeout: 5000 }),
          uploadTrigger.click({ force: true }),
        ]);
        await chooser.setFiles(absImg);
      }
      await page.waitForTimeout(1500);

      if (options[i].label) {
        const box = dialog.getByPlaceholder(`옵션 ${i + 1}`, { exact: true }).first();
        await fillYouTubeTextbox(box, options[i].label);
        await page.waitForTimeout(200);
      }
    }

    await page.waitForTimeout(800);
    return { ok: true };
  }

  if (format === 'image') {
    await clickModeButton(dialog, page, '이미지 추가');
    const absImages = (postData.images || []).map((img) => resolvePostAssetPath(dir, img));
    const fileInput = dialog.locator('input[type="file"]').first();
    if ((await fileInput.count()) > 0) {
      await fileInput.setInputFiles(absImages);
    } else {
      const [chooser] = await Promise.all([
        page.waitForEvent('filechooser', { timeout: 5000 }),
        dialog.getByRole('button', { name: '컴퓨터에서 선택', exact: true }).first().click(),
      ]);
      await chooser.setFiles(absImages);
    }
    await page.waitForTimeout(2500);

    const editor = dialog.locator('#contenteditable-root').first();
    if (!(await editor.isVisible().catch(() => false))) return { ok: false, reason: 'editor-not-found' };
    await editor.click({ force: true });
    await editor.pressSequentially(postData.content);
    await page.waitForTimeout(800);
    return { ok: true };
  }

  return { ok: false, reason: 'unsupported-format' };
}

/** 4. 커뮤니티 게시물 자동 관리 (독립 보관함 + 기존 업로드 패키지 통합) */
export async function manageCommunityPosts({
  projectDir: dir = projectDir,
  catalog,
  now = new Date(),
  dryRun = false,
  connect = connectStudio,
} = {}) {
  const items = loadCommunityPostItems(dir);
  if (items.length === 0) return { ok: true, posted: [], pending: [], blocked: [] };

  const donePath = join(dir, 'data', 'youtube', 'after-publish-done.json');
  const doneMap = readJsonSafe(donePath, {});
  const posted = [];
  const pending = [];
  const blocked = [];
  let page = null;

  try {
    // 1단계: 올릴 글 고르기 (브라우저 없이)
    const work = [];
    for (const item of items) {
      const { episodeId, key, postData, requireApproved } = item;
      if (doneMap[key]) continue;

      // 발행 시각 판정: targetPublishDate가 지났거나 없으면 발행 대상
      const isDue = !postData.targetPublishDate || new Date(postData.targetPublishDate) <= now;
      if (!isDue) {
        pending.push({
          episodeId,
          format: postData.format || 'text',
          targetPublishDate: postData.targetPublishDate,
        });
        continue;
      }

      const reason = communityPostBlockReason(postData, {
        now,
        catalog,
        projectDir: dir,
        requireApproved,
      });
      if (reason) {
        blocked.push({ episodeId, reason });
        continue;
      }

      if (dryRun) {
        posted.push({ episodeId, format: postData.format || 'text', status: 'dry-run-ready' });
        continue;
      }
      work.push(item);
    }

    // 2단계: 스튜디오 브라우저로 커뮤니티(게시물) 탭에 게시 (할 일이 있을 때만 한 번 연결)
    if (work.length > 0) {
      const conn = await connect();
      if (!conn.ok) {
        for (const w of work) pending.push({ episodeId: w.episodeId, reason: conn.reason || 'studio-connect-failed' });
      } else {
        page = conn.page;
        if (typeof page?.setViewportSize === 'function') await page.setViewportSize({ width: 1280, height: 1080 }).catch(() => {});
        for (const w of work) {
          const { episodeId, key, postData, source, standalonePath } = w;
          const snippet = contentSnippet(postData.content);
          const record = (status) => {
            doneMap[key] = now.toISOString().slice(0, 10);
            writeFileSync(donePath, JSON.stringify(doneMap, null, 2), 'utf8');
            if (source === 'standalone') {
              markStandalonePostPublished(standalonePath, episodeId, status, now);
            }
            posted.push({ episodeId, format: postData.format || 'text', status });
          };
          const bodyHas = async () => normalizeText(await page.locator('body').innerText().catch(() => '')).includes(snippet);
          // '최신순'은 탭(role=tab)이 아니라 글자 칩이다(2026-11-24 실제 화면 확인). 기본 '인기순'에서는 새 글이 안 보일 수 있다.
          const showLatest = async () => {
            await page.getByText('최신순', { exact: true }).first().click({ timeout: 3000 }).catch(() => {});
            await page.waitForTimeout(2000);
          };

          try {
            await page.goto(COMMUNITY_URL, { waitUntil: 'domcontentloaded' });
            await page.waitForTimeout(3000);

            const dialog = page.locator('ytd-backstage-post-dialog-renderer').first();
            if (!(await dialog.isVisible().catch(() => false))) {
              pending.push({ episodeId, reason: 'composer-not-found' });
              continue;
            }

            // 이미 같은 글이 올라가 있으면 다시 쓰지 않는다(전에 올렸는데 기록만 빠진 경우)
            await showLatest();
            if (await bodyHas()) {
              record('already-on-page');
              continue;
            }

            const filled = await fillCommunityPostComposer(page, dialog, postData, { projectDir: dir });
            if (!filled.ok) {
              pending.push({ episodeId, reason: filled.reason || 'compose-failed' });
              continue;
            }

            // 작성창에는 이름이 "게시"인 버튼이 둘이라 보이고 눌리는 쪽을 골라야 한다
            const buttons = dialog.getByRole('button', { name: '게시', exact: true });
            const count = await buttons.count();
            let postBtn = null;
            for (let i = 0; i < count; i += 1) {
              const b = buttons.nth(i);
              if ((await b.isVisible().catch(() => false)) && (await b.isEnabled().catch(() => false))) {
                postBtn = b;
                break;
              }
            }
            if (!postBtn) {
              pending.push({ episodeId, reason: 'post-button-not-found' });
              continue;
            }
            await postBtn.click();
            await page.waitForTimeout(3000);

            // 눌렀다고 올라간 것이 아니다. 새로 고쳐 글이 실제로 보일 때만 끝낸 일로 적는다.
            await page.reload({ waitUntil: 'domcontentloaded' });
            await page.waitForTimeout(3000);
            await showLatest();

            if (await bodyHas()) {
              record('published');
            } else {
              pending.push({ episodeId, reason: 'not-confirmed' });
            }
          } catch (postErr) {
            console.warn(`[PostPublish] 커뮤니티 게시물 발행 실패 (${episodeId}):`, postErr.message);
            pending.push({ episodeId, error: postErr.message });
          }
        }
      }
    }
  } catch (err) {
    console.warn('[PostPublish] 커뮤니티 게시물 관리 중 오류:', err.message);
    return { ok: false, error: err.message, posted, pending, blocked };
  } finally {
    if (page) await page.close().catch(() => {});
  }

  return { ok: true, posted, pending, blocked };
}

/**
 * 4채널 배관(2026-12-03 3차 정비):
 * 유튜브 공개 롱폼(최근 30일)이 올라오면 영어 블로그·커뮤니티 3초 퀴즈 후보를 자동 등록한다(approved: false · status candidate).
 * 커뮤니티 후보는 대표님 승인 대상이 아니라 AI가 퀴즈를 써서 유튜브에 예약할 할 일이다(2026-12-04 사용자 결정).
 */
export function syncCrossChannelCandidates({
  projectDir: dir = projectDir,
  catalog = { videos: [] },
  now = new Date(),
} = {}) {
  const nowMs = now.getTime();
  const recentLongs = (catalog?.videos || []).filter((v) => {
    if (!v?.videoId || v.format !== 'LONGFORM') return false;
    if (v.privacyStatus && v.privacyStatus !== 'public') return false;
    const pubMs = v.publishedAt ? Date.parse(v.publishedAt) : NaN;
    return Number.isFinite(pubMs) && pubMs <= nowMs && (nowMs - pubMs) <= 30 * DAY_MS;
  });

  const kstYmd = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);

  let englishAdded = 0;
  const engPath = join(dir, 'data', 'blog', 'english-posts.json');
  if (existsSync(engPath)) {
    const engPosts = readJsonSafe(engPath, []);
    if (Array.isArray(engPosts)) {
      const existingIds = new Set(engPosts.map((p) => p?.videoId).filter(Boolean));
      for (const v of recentLongs) {
        if (existingIds.has(v.videoId)) continue;
        engPosts.push({
          date: kstYmd,
          status: 'candidate',
          topicId: `yt-${v.videoId}`,
          videoId: v.videoId,
          title: v.title || '',
          source: 'youtube-auto-plumbing',
          approved: false,
          createdAt: now.toISOString(),
        });
        existingIds.add(v.videoId);
        englishAdded += 1;
      }
      if (englishAdded > 0) {
        writeFileSync(engPath, JSON.stringify(engPosts, null, 2) + '\n', 'utf8');
      }
    }
  }

  let communityAdded = 0;
  const commPath = join(dir, 'data', 'youtube', 'community-posts.json');
  if (existsSync(commPath)) {
    const commStore = readJsonSafe(commPath, null);
    if (commStore && Array.isArray(commStore.posts)) {
      const existingSrcIds = new Set(commStore.posts.map((p) => p?.sourceVideoId).filter(Boolean));
      const existingIds = new Set(commStore.posts.map((p) => p?.id).filter(Boolean));
      for (const v of recentLongs) {
        const candId = `cp-cand-${v.videoId}`;
        if (existingSrcIds.has(v.videoId) || existingIds.has(candId)) continue;
        commStore.posts.push({
          id: candId,
          format: 'quiz',
          type: 'video-followup-quiz',
          topicTrack: 'english-fun',
          sourceVideoId: v.videoId,
          sourceTitle: v.title || '',
          approved: false,
          status: 'candidate',
          content: `[자동 후보] ${v.title || v.videoId} 기반 3초 퀴즈 초안 작성 대기`,
          options: [],
          createdAt: now.toISOString(),
        });
        existingSrcIds.add(v.videoId);
        existingIds.add(candId);
        communityAdded += 1;
      }
      if (communityAdded > 0) {
        commStore.updatedAt = now.toISOString();
        writeFileSync(commPath, JSON.stringify(commStore, null, 2) + '\n', 'utf8');
      }
    }
  }

  return { ok: true, englishAdded, communityAdded };
}

/** 통합 사후 관리 파이프라인 단일 진입점 */
export async function runPostPublishPipeline({
  projectDir: dir = projectDir,
  now = new Date(),
  fetchFn = globalThis.fetch,
  pinComments = false,
  pinRunner = null,
  pullResult = null,
  gitFn,
  skipSyncGuard = false,
} = {}) {
  if (!skipSyncGuard) {
    const syncGuard = checkGitSyncForExternalWrite({ projectDir: dir, pullResult, gitFn });
    if (!syncGuard.ok) {
      return {
        at: now.toISOString(),
        blocked: true,
        reason: syncGuard.reason,
        detail: syncGuard.detail,
        playlists: { ok: false, blocked: true, reason: syncGuard.reason },
        pinnedComments: { ok: false, blocked: true, reason: syncGuard.reason, posted: [] },
        relatedVideos: { ok: false, blocked: true, reason: syncGuard.reason },
      };
    }
  }

  const catalog = readJsonSafe(join(dir, 'data', 'youtube', 'catalog.json'), { videos: [] });
  const accessToken = await getYouTubeAccessToken(dir, fetchFn);

  const results = {
    at: now.toISOString(),
    playlists: { ok: false },
    pinnedComments: { ok: false },
    relatedVideos: { ok: false },
  };

  // 1. 재생목록 교정
  if (accessToken) {
    results.playlists = await auditAndFixPlaylists({ accessToken, catalog, fetchFn });
  }

  // 2. 고정 댓글 자동 게시
  if (accessToken) {
    results.pinnedComments = await postPendingPinnedComments({
      accessToken,
      projectDir: dir,
      catalog,
      fetchFn,
      now,
      pullResult,
      gitFn,
      skipSyncGuard,
    });
  }

  // 2-2. 올린 고정 댓글을 화면에서 고정 누르고 "고정함" 표시 확인(2026-12-06, 논의 2026-12-05-plan-pinned-comment-truth 2·3묶음).
  // 새벽 루프만 켠다(pinComments). 계정 안전을 위해 한 번에 1편. 실패하면 브리핑 할 일 줄(고정 1번 누르기)이 그대로 남는다.
  if (pinComments) {
    try {
      const run = pinRunner || (await import('./pin-comment.mjs')).runPinComments;
      results.pinClicks = await run({ dir, mode: 'pin', yes: true, max: 1, now });
    } catch (err) {
      results.pinClicks = { ok: false, reason: err.message, results: [] };
    }
  }

  // 3. 쇼츠 관련 동영상 자동 연결
  results.relatedVideos = await linkShortsRelatedVideos({ projectDir: dir, catalog, now });

  // 4. 커뮤니티 예습/복습 게시물 자동 관리
  results.communityPosts = await manageCommunityPosts({ projectDir: dir, catalog, now });

  // 5. 4채널 배관: 공개 롱폼 -> 영어 블로그·커뮤니티 3초 퀴즈 후보 등록
  results.crossChannel = syncCrossChannelCandidates({ projectDir: dir, catalog, now });

  return results;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  console.log('[PostPublish] 사후 관리 파이프라인 실행 중...');
  runPostPublishPipeline({ now: new Date() })
    .then((r) => {
      console.log('[PostPublish] 완료 결과:\n', JSON.stringify(r, null, 2));
      process.exit(0);
    })
    .catch((err) => {
      console.error('[PostPublish] 오류:', err);
      process.exit(1);
    });
}
