// 새 기둥 2: `2-②` 유튜브 경쟁 통합 분석 허브 (2026-12-03 확정 결정문 기둥 2)
// - 기존 4개 수집기를 건드리지 않고 data/youtube/competitor-hub-v2/ 에만 독립 저장한다.
// - 공식 검색 + peer-ratio v2 배수 + 광고/협찬 2단 구분 + 댓글 5종 1차 기계 필터
//   + 7영역 3덩어리 분할 분석(agy.exe) + 거짓 인용 자동 대조 직후 원본 즉시 폐기.

import {execFile} from 'node:child_process';
import {existsSync, readdirSync, readFileSync} from 'node:fs';
import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {resolveAgyExe, runGeminiCli} from './blog/write-tech-post.mjs';
import {computePeerRatio} from './peer-ratio.mjs';

const execFileAsync = promisify(execFile);

export const HUB_DIR_REL = path.posix.join('data', 'youtube', 'competitor-hub-v2');
export const LEDGER_REL = path.posix.join(HUB_DIR_REL, 'ledger.json');
export const ITEMS_DIR_REL = path.posix.join(HUB_DIR_REL, 'items');
const ANALYSIS_MODELS = ['gemini-4-hydrogen-high', 'gemini-4-neon-high'];
const COMMENT_TARGET_MAX = 250; // allow-literal: 결정문 7번 인기순 200~300개 상한
const SHORT_MAX_SECONDS = 180; // allow-literal: 유튜브 쇼츠 길이 기준(초)
const QUOTE_MAX_CHARS = 160; // allow-literal: 짧은 인용 1~2줄 보존 상한

const SPONSOR_RE = /유료\s*광고|협찬|제공받아|소정의\s*원고료|할인\s*코드|쿠폰\s*코드|광고\s*포함/i;
const PURE_SALES_RE = /결제\s*링크|무료\s*특강\s*신청|수강\s*신청\s*링크|지금\s*바로\s*구매/i;
const URL_RE = /https?:\/\/|www\./i;
const PRAISE_ONLY_RE = /^(?:감사(?:합니다|해요|드려요)?|고맙(?:습니다|다)?|응원(?:합니다|해요)?|최고(?:예요|입니다)?|화이팅|파이팅|잘\s*보고\s*(?:갑니다|있어요)|잘\s*듣고\s*(?:갑니다|있어요)|좋아요|구독(?:하고|눌렀|완료)?|굿+|짱+|대박|멋져요|유익해요|도움(?:이|되|됐|됩니다)|[ㅋㅎㅠㅜ]+)+$/i;
const PRAISE_SENTENCE_RE = /(?:감사|고맙|응원|잘\s*보고|잘\s*듣고|잘\s*가르쳐|최고|화이팅|파이팅|건강하세요|사랑합니다|좋아요|구독)/i;
const LEARNING_CUE_RE = /안\s*들|발음|어렵|헷갈|궁금|차이|이유|규칙|받침|된소리|연음|강세|원어민|표기|목소리|입모양|혀|모음|자음|억양/;
const NON_EDU_CLIP_RE = /엔믹스|아이돌|예능|팬캠|직캠|시트콤|먹방|브이로그|오해원|유퀴즈|런닝맨|동요|어린이\s*영어|키즈|말하기\s*대회|ㅋㅋㅋ|ㅎㅎㅎ/i;
const EDU_TEACHING_CUE_RE = /입술|혀\s*위치|강세|연음|파닉스|법칙|자음|모음|원리|교정|발성/;
const COMMERCIAL_INQUIRY_RE = /앱\s*이름|무슨\s*앱|어플|교재\s*(?:이름|추천|뭐)|책\s*(?:이름|추천)|학원\s*(?:어디|추천)|수강료|가격이|구매처|링크\s*어디|무슨\s*강의/i;
const TECH_COMPLAINT_RE = /화질|음질|볼륨|소리가\s*(?:작|안)|자막\s*(?:오타|이\s*안|깨)|싱크|편집이|브금|bgm|배경음|모자이크/i;

function loadEnvApiKey(projectDir) {
  if (process.env.YOUTUBE_API_KEY?.trim()) return process.env.YOUTUBE_API_KEY.trim();
  const envPath = path.join(projectDir, '.env');
  if (existsSync(envPath)) {
    try { process.loadEnvFile(envPath); } catch { /* ignore */ }
    if (process.env.YOUTUBE_API_KEY?.trim()) return process.env.YOUTUBE_API_KEY.trim();
    try {
      const raw = readFileSync(envPath, 'utf8');
      const m = raw.match(/^\s*(?:export\s+)?YOUTUBE_API_KEY\s*=\s*(.+?)\s*$/m);
      return m ? m[1].replace(/^['"]|['"]$/g, '').trim() : '';
    } catch {
      return '';
    }
  }
  return '';
}

/** ISO 8601 길이(PT1M30S 등)를 초 단위로 바꾼다. */
export function parseIsoDurationSec(iso = '') {
  const m = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i.exec(String(iso || '').trim());
  if (!m) return null;
  return Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0);
}

/** 결정문 6번: 순수 광고(excluded-ad) vs 부분 협찬(partial-sponsor) vs 일반(clean) 판정. */
export function classifyAdTier({viewCount = 0, likeCount = 0, commentCount = 0, description = '', transcript = ''} = {}) {
  const views = Number(viewCount) || 0;
  const likes = Number(likeCount) || 0;
  const comments = Number(commentCount) || 0;
  const desc = String(description || '');
  const sub = String(transcript || '');

  if (views >= 100_000 && (likes / views) < 0.001 && comments < 5) {
    return {adTier: 'excluded-ad', reason: '조회 10만+ 대비 좋아요 0.1% 미만·댓글 5개 미만(광고 집행 추정)'};
  }
  if (PURE_SALES_RE.test(desc) && !/발음|듣기|연음|강세|단어|문장|영어/.test(sub.slice(0, 400))) {
    return {adTier: 'excluded-ad', reason: '판매·결제 유도 중심 홍보 영상'};
  }
  if (SPONSOR_RE.test(desc) || SPONSOR_RE.test(sub)) {
    return {adTier: 'partial-sponsor', tag: '협찬 포함', reason: '본문 내 협찬/광고 표기 감지(홍보 구간 제외 분석)'};
  }
  return {adTier: 'clean', reason: null};
}

/** 성인 영어 소리 교육 원본이 아닌 아이돌·예능·동요·클립 여부를 판정한다. */
export function isNonEducationalClip({title = '', description = '', channelTitle = '', transcript = ''} = {}) {
  const headText = `${title} ${channelTitle} ${String(description || '').slice(0, 400)}`;
  if (!NON_EDU_CLIP_RE.test(headText)) return {excluded: false, reason: null};
  if (EDU_TEACHING_CUE_RE.test(`${title} ${String(transcript || '').slice(0, 500)}`)) {
    return {excluded: false, reason: null};
  }
  return {excluded: true, reason: '성인 영어 소리 교육이 아닌 예능·아이돌·클립 추정'};
}

/** 결정문 7번: 댓글 5종 1차 기계 필터 + 탈락 사유별 건수 집계. */
export function filterComments(comments = [], {channelId = ''} = {}) {
  const droppedByRule = {
    ownerOrLink: 0,
    praiseOrEmoji: 0,
    commercialInquiry: 0,
    techComplaint: 0,
    tooShort: 0,
  };
  const kept = [];

  for (const c of comments || []) {
    const text = String(c?.text || '').replace(/\s+/g, ' ').trim();
    if (!text) continue;
    if ((channelId && c?.authorChannelId === channelId) || URL_RE.test(text)) {
      droppedByRule.ownerOrLink += 1;
      continue;
    }
    const compact = text.replace(/\s+/g, '');
    if (compact.length < 10) {
      droppedByRule.tooShort += 1;
      continue;
    }
    const strippedPraise = text.replace(/[\p{Emoji_Presentation}\p{Extended_Pictographic}!?.,~❤️👍🔥👏🙏😭😂😍🥰\s]/gu, '');
    if (!strippedPraise || PRAISE_ONLY_RE.test(strippedPraise)) {
      droppedByRule.praiseOrEmoji += 1;
      continue;
    }
    if (!/[a-zA-Z]{2,}|\?/.test(text) && !LEARNING_CUE_RE.test(text) && PRAISE_SENTENCE_RE.test(strippedPraise)) {
      droppedByRule.praiseOrEmoji += 1;
      continue;
    }
    if (COMMERCIAL_INQUIRY_RE.test(text)) {
      droppedByRule.commercialInquiry += 1;
      continue;
    }
    if (TECH_COMPLAINT_RE.test(text)) {
      droppedByRule.techComplaint += 1;
      continue;
    }
    kept.push({text, likeCount: Number(c?.likeCount || 0)});
  }

  return {
    kept,
    filterStats: {
      rawCount: (comments || []).length,
      keptCount: kept.length,
      droppedByRule,
    },
  };
}

const normQuote = (s = '') =>
  String(s || '')
    .toLowerCase()
    .replace(/[\s.,!?'"`~…·\-–—()[\]{}:;]/g, '');

const shortQuote = (q = '') => {
  const clean = String(q || '').replace(/\s+/g, ' ').trim();
  return clean.length > QUOTE_MAX_CHARS ? clean.slice(0, QUOTE_MAX_CHARS).trim() : clean;
};

/** 결정문 8번: 거짓 인용 자동 대조(원문에 실제 있는 짧은 인용만 남기고 나머지는 제거). */
export function verifyAnalysisQuotes({packaging = {}, narration = {}, comments = {}, title = '', description = '', transcriptText = '', filteredComments = []} = {}) {
  const titleNorm = normQuote(`${title} ${description}`);
  const subNorm = normQuote(transcriptText);
  const cmtNorm = normQuote((filteredComments || []).map((c) => c.text).join(' '));

  let total = 0;
  let verified = 0;
  let dropped = 0;

  const checkQuote = (q, haystackNorm) => {
    const raw = String(q || '').trim();
    if (!raw || raw === '없음') return '';
    total += 1;
    const nq = normQuote(raw);
    if (nq.length >= 4 && haystackNorm.includes(nq)) {
      verified += 1;
      return shortQuote(raw);
    }
    dropped += 1;
    return '';
  };

  const cleanPkg = JSON.parse(JSON.stringify(packaging || {}));
  if (cleanPkg?.titleHook?.quote) cleanPkg.titleHook.quote = checkQuote(cleanPkg.titleHook.quote, titleNorm);
  if (cleanPkg?.descriptionPattern?.quote) cleanPkg.descriptionPattern.quote = checkQuote(cleanPkg.descriptionPattern.quote, titleNorm);

  const cleanNar = JSON.parse(JSON.stringify(narration || {}));
  for (const key of Object.keys(cleanNar || {})) {
    const node = cleanNar[key];
    if (Array.isArray(node)) {
      cleanNar[key] = node.map((item) => (item && typeof item === 'object' && 'quote' in item ? {...item, quote: checkQuote(item.quote, subNorm)} : item));
    } else if (node && typeof node === 'object' && 'quote' in node) {
      node.quote = checkQuote(node.quote, subNorm);
    }
  }

  const cleanCmt = JSON.parse(JSON.stringify(comments || {}));
  for (const key of Object.keys(cleanCmt || {})) {
    const node = cleanCmt[key];
    if (Array.isArray(node)) {
      cleanCmt[key] = node.map((item) => (item && typeof item === 'object' && 'quote' in item ? {...item, quote: checkQuote(item.quote, cmtNorm)} : item));
    } else if (node && typeof node === 'object' && 'quote' in node) {
      node.quote = checkQuote(node.quote, cmtNorm);
    }
  }

  return {
    packaging: cleanPkg,
    narration: cleanNar,
    comments: cleanCmt,
    quoteVerification: {
      total,
      verified,
      dropped,
      passRate: total > 0 ? Math.round((verified / total) * 1000) / 10 : 100,
    },
  };
}

async function ytApi(endpoint, params, apiKey, fetchImpl = globalThis.fetch) {
  const url = new URL(`https://www.googleapis.com/youtube/v3/${endpoint}`);
  url.search = new URLSearchParams({...params, key: apiKey});
  const res = await fetchImpl(url, {signal: AbortSignal.timeout(20_000)});
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`YouTube API(${endpoint}) ${res.status}: ${txt.slice(0, 250)}`);
  }
  return res.json();
}

/** Python youtube_transcript_api v1.x 인스턴스 방식으로 자막을 가져온다. */
export async function fetchTranscriptPy(videoId) {
  const pyCode = [
    'import json, sys',
    'from youtube_transcript_api import YouTubeTranscriptApi',
    'vid = sys.argv[1]',
    'api = YouTubeTranscriptApi()',
    'try:',
    '    fetched = api.fetch(vid, languages=["ko", "en"])',
    'except Exception:',
    '    tlist = api.list(vid)',
    '    tr = tlist.find_transcript(["ko", "en"])',
    '    fetched = tr.fetch()',
    'rows = [{"text": s.text, "start": getattr(s, "start", 0)} for s in fetched]',
    'print(json.dumps({"ok": True, "lang": getattr(fetched, "language_code", ""), "rows": rows}, ensure_ascii=False))',
  ].join('\n');
  try {
    const {stdout} = await execFileAsync('python', ['-c', pyCode, videoId], {
      timeout: 25_000,
      maxBuffer: 10 * 1024 * 1024,
      encoding: 'utf8',
    });
    const parsed = JSON.parse(stdout);
    const text = (parsed.rows || []).map((r) => String(r.text || '').trim()).filter(Boolean).join(' ');
    return text ? {ok: true, lang: parsed.lang, text} : {ok: false, text: ''};
  } catch (err) {
    return {ok: false, text: '', error: err.message};
  }
}

async function fetchCommentsTop(videoId, apiKey, fetchImpl = globalThis.fetch) {
  const items = [];
  let pageToken = '';
  for (let p = 0; p < 3 && items.length < COMMENT_TARGET_MAX; p += 1) {
    const params = {
      part: 'snippet',
      videoId,
      order: 'relevance',
      maxResults: '100',
      textFormat: 'plainText',
      ...(pageToken ? {pageToken} : {}),
    };
    try {
      const data = await ytApi('commentThreads', params, apiKey, fetchImpl);
      for (const it of data.items || []) {
        const sn = it?.snippet?.topLevelComment?.snippet;
        if (!sn) continue;
        items.push({
          text: sn.textDisplay || sn.textOriginal || '',
          likeCount: Number(sn.likeCount || 0),
          authorChannelId: sn.authorChannelId?.value || '',
        });
      }
      pageToken = data.nextPageToken || '';
      if (!pageToken) break;
    } catch (err) {
      if (String(err.message).includes('commentsDisabled')) break;
      break;
    }
  }
  return items.slice(0, COMMENT_TARGET_MAX);
}

async function fetchChannelRecentVideos(channelId, apiKey, fetchImpl = globalThis.fetch) {
  const ch = await ytApi('channels', {part: 'contentDetails', id: channelId}, apiKey, fetchImpl);
  const uploadsId = ch?.items?.[0]?.contentDetails?.relatedPlaylists?.uploads;
  if (!uploadsId) return [];
  const pl = await ytApi('playlistItems', {part: 'contentDetails', playlistId: uploadsId, maxResults: '30'}, apiKey, fetchImpl);
  const ids = (pl.items || []).map((it) => it?.contentDetails?.videoId).filter(Boolean);
  if (!ids.length) return [];
  const vRes = await ytApi('videos', {part: 'snippet,statistics,contentDetails', id: ids.join(',')}, apiKey, fetchImpl);
  return (vRes.items || []).map((v) => {
    const dur = parseIsoDurationSec(v?.contentDetails?.duration);
    return {
      videoId: v.id,
      viewCount: Number(v?.statistics?.viewCount || 0),
      publishedAt: v?.snippet?.publishedAt,
      isShort: dur != null ? dur <= SHORT_MAX_SECONDS : null,
    };
  });
}

async function analyzeThreeChunks({video, transcriptText, keptComments, agyExe, tmpDir}) {
  const sponsorNote = video.adTier === 'partial-sponsor'
    ? '\n[주의: 부분 협찬 영상이므로 홍보·광고 구간은 제외하고 순수 교육 내용만 분석하라.]\n'
    : '';
  const pkgPath = path.join(tmpDir, 'packaging.json');
  const narPath = path.join(tmpDir, 'narration.json');
  const cmtPath = path.join(tmpDir, 'comments.json');

  const pkgPrompt = [
    '당신은 유튜브 영어 교육 영상의 포장(제목·설명란·해시태그) 분석가다. 보지 않은 썸네일 그림은 절대 추측하지 마라.',
    sponsorNote,
    `제목: ${video.title}`,
    `형식: ${video.format} (${video.durationSec}초) / 배수: ${video.ratio?.outlierRatio ?? '미측정'}배`,
    `설명란:\n${String(video.description || '').slice(0, 2000)}`,
    '',
    '현재 작업 폴더 안에 파일명 "packaging.json"으로 순수 JSON만 저장하라:',
    '{"titleHook":{"pattern":"클릭을 부르는 장치","why":"심리 근거","quote":"제목에서 그대로 인용"},"descriptionPattern":{"structure":"설명란 구성","tags":["#태그목록"],"quote":"설명란에서 그대로 인용"},"synergy":"제목-설명 시너지 1~2문장"}',
  ].join('\n');

  const narPrompt = [
    '당신은 유튜브 영어 교육 영상의 나레이션 9축 분석가다. 모든 quote는 아래 자막 원문에서 글자 그대로 가져와야 한다(지어내면 자동 탈락).',
    sponsorNote,
    `자막 원문:\n${transcriptText.slice(0, 12000)}`,
    '',
    '현재 작업 폴더 안에 파일명 "narration.json"으로 순수 JSON만 저장하라:',
    '{"first3sHook":{"what":"초반 3초 훅","quote":"자막 원문"},"curiosityOpenClose":{"what":"호기심 열기/해소","quote":"자막 원문"},"causality":{"what":"인과 연결","quote":"자막 원문"},"openLoops":[{"what":"오픈 루프","quote":"자막 원문"}],"patternBreaks":[{"what":"전환/변주","quote":"자막 원문"}],"viewerActions":[{"what":"시청자 행동 유도","quote":"자막 원문"}],"evidenceOrAnalogy":{"what":"비유·증거","quote":"자막 원문"},"speechAndPacing":{"what":"말투·호흡 리듬","quote":"자막 원문"},"endingPayoff":{"what":"마무리 회수","quote":"자막 원문"}}',
  ].join('\n');

  const cmtLines = keptComments.slice(0, 80).map((c, idx) => `${idx + 1}. (${c.likeCount}좋) ${c.text}`).join('\n');
  const cmtPrompt = [
    '당신은 유튜브 영어 교육 영상의 시청자 댓글 5축 분석가다. 모든 quote는 아래 댓글 원문에서 글자 그대로 가져와야 한다.',
    `필터 통과 댓글(${keptComments.length}개 중 상위):\n${cmtLines || '(댓글 없음)'}`,
    '',
    '현재 작업 폴더 안에 파일명 "comments.json"으로 순수 JSON만 저장하라:',
    '{"resonated":[{"point":"공감 포인트","quote":"댓글 원문"}],"painPoints":[{"pain":"실제 막힘·고통","quote":"댓글 원문"}],"unanswered":[{"question":"미해결 질문·요청","quote":"댓글 원문"}],"rawVocabulary":[{"word":"시청자 날것 표현","quote":"댓글 원문"}],"sceneToCommentLinks":[{"cause":"영상 장면·설명","reaction":"시청자 반응","quote":"댓글 원문"}]}',
  ].join('\n');

  const runChunk = async (prompt, outPath) => {
    const res = await runGeminiCli({
      entry: agyExe,
      models: ANALYSIS_MODELS,
      prompt,
      cwd: tmpDir,
      allowWeb: false,
      expectedFilePath: outPath,
      timeoutMs: 240_000,
    });
    if (!res.ok) throw new Error(res.error);
    return JSON.parse(await readFile(outPath, 'utf8'));
  };

  const [packaging, narration, comments] = await Promise.all([
    runChunk(pkgPrompt, pkgPath),
    runChunk(narPrompt, narPath),
    runChunk(cmtPrompt, cmtPath),
  ]);
  return {packaging, narration, comments};
}

async function readLedger(ledgerPath) {
  if (!existsSync(ledgerPath)) return {version: 1, updatedAt: null, entries: {}};
  try {
    const parsed = JSON.parse(await readFile(ledgerPath, 'utf8'));
    return {
      version: 1,
      updatedAt: parsed?.updatedAt || null,
      entries: parsed?.entries && typeof parsed.entries === 'object' ? parsed.entries : {},
    };
  } catch {
    return {version: 1, updatedAt: null, entries: {}};
  }
}

/**
 * 크롬 제미나이·채팅 복붙 텍스트나 URL 목록에서 유튜브 videoId와 배수 힌트(예: 100배 초과, 31배)를 뽑는다.
 */
export function extractVideoEntriesFromText(rawText = '', {sourceTag = '스튜디오조사'} = {}) {
  const lines = String(rawText || '').split(/\r?\n/);
  const found = [];
  const seen = new Set();
  const URL_ID_RE = /(?:youtube\.com\/(?:watch\?(?:[^#\s]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/g;
  const FOLDS_RE = /(\d+(?:\.\d+)?)\s*배/;

  let prevLineFolds = null;
  for (const line of lines) {
    const trimmed = line.trim();
    const foldsMatch = trimmed.match(FOLDS_RE);
    const lineFolds = foldsMatch ? Number(foldsMatch[1]) : null;
    const matches = [...trimmed.matchAll(URL_ID_RE)];
    if (matches.length) {
      for (const m of matches) {
        const videoId = m[1];
        if (!seen.has(videoId)) {
          seen.add(videoId);
          found.push({
            videoId,
            sourceTag,
            studioFoldsHint: lineFolds ?? prevLineFolds ?? null,
          });
        }
      }
      prevLineFolds = null;
    } else if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) {
      if (!seen.has(trimmed)) {
        seen.add(trimmed);
        found.push({videoId: trimmed, sourceTag, studioFoldsHint: prevLineFolds ?? null});
      }
      prevLineFolds = null;
    } else if (trimmed) {
      prevLineFolds = lineFolds;
    }
  }
  return found;
}

/**
 * 고배수(>= minOutlierRatio) + 저배수 대조군(< 1.5배) 균형 선별:
 * limit >= 2이고 고·저배수가 모두 있으면 고배수 (limit - 1)편 + 저배수 1편을 고른다.
 */
export function selectRatioBalancedCandidates(scored = [], {limit = 2, minOutlierRatio = 3} = {}) {
  const high = scored
    .filter((x) => x?.ratio?.outlierRatio != null && Number(x.ratio.outlierRatio) >= minOutlierRatio)
    .sort((a, b) => Number(b.ratio.outlierRatio) - Number(a.ratio.outlierRatio));
  const low = scored
    .filter((x) => x?.ratio?.outlierRatio != null && Number(x.ratio.outlierRatio) < 1.5)
    .sort((a, b) => Number(a.ratio.outlierRatio) - Number(b.ratio.outlierRatio));
  if (limit >= 2 && high.length > 0 && low.length > 0) {
    return [...high.slice(0, limit - 1), low[0]];
  }
  return high.slice(0, limit);
}

/**
 * 기둥 1(data/keywords/pillar1-keywords.json)의 유튜브 시드 키워드를 날짜별로 순환 선택한다.
 */
export function pickDailyPillar1Keywords(projectDir, now = new Date(), count = 2) {
  const fallback = ['영어 발음', '영어 듣기'];
  try {
    const p1Path = path.join(projectDir, 'data', 'keywords', 'pillar1-keywords.json');
    if (!existsSync(p1Path)) return fallback.slice(0, count);
    const p1 = JSON.parse(readFileSync(p1Path, 'utf8'));
    const allSeeds = Array.isArray(p1?.seeds) ? p1.seeds : [];
    const ytSeeds = allSeeds.filter((s) => !s?.tag || s.tag === '유튜브').map((s) => String(s.seed || '').trim()).filter(Boolean);
    const pool = ytSeeds.length ? ytSeeds : fallback;
    if (pool.length <= count) return pool;
    const dayIdx = Math.floor(now.getTime() / 86400000);
    const picked = [];
    for (let i = 0; i < count; i += 1) {
      picked.push(pool[(dayIdx + i) % pool.length]);
    }
    return picked;
  } catch {
    return fallback.slice(0, count);
  }
}

export function loadFrozenOutlierIds(projectDir = process.cwd()) {
  const dir = path.join(projectDir, 'data', 'youtube', 'outlier-reports');
  if (!existsSync(dir)) return new Set();
  return new Set(
    readdirSync(dir)
      .filter((f) => f.endsWith('.json'))
      .map((f) => f.replace(/\.json$/, ''))
      .filter(Boolean),
  );
}

/** 동결된 옛 교육 리포트 45편 영상 번호를 기둥 2 중복 차단 대장에 일괄 등록한다. */
export async function syncFrozenReportsToLedger(projectDir = process.cwd(), now = new Date()) {
  const ledgerPath = path.join(projectDir, LEDGER_REL);
  await mkdir(path.dirname(ledgerPath), {recursive: true});
  const ledger = await readLedger(ledgerPath);
  const frozenIds = loadFrozenOutlierIds(projectDir);
  let added = 0;
  for (const vid of frozenIds) {
    if (ledger.entries[vid]) continue;
    ledger.entries[vid] = {
      status: 'frozen-legacy-report',
      source: 'outlier-reports',
      frozenAt: now.toISOString(),
    };
    added += 1;
  }
  if (added > 0 || !existsSync(ledgerPath)) {
    ledger.updatedAt = now.toISOString();
    await writeFile(ledgerPath, JSON.stringify(ledger, null, 2) + '\n', 'utf8');
  }
  return {ledgerPath, totalFrozen: frozenIds.size, added, totalEntries: Object.keys(ledger.entries).length};
}

/**
 * 새 기둥 2(`2-②`) 실행:
 * - 주력 모드(rawText / urls): 스튜디오 조사탭+크롬 제미나이 링크를 받아 search(100) 없이 videos.list(1)로 수집 후 7영역 분석·원본 폐기.
 * - 자동·초기 모드(keywords): 공식 검색 API + 고배수(>=minOutlierRatio)·저배수 대조 선별 후 분석.
 */
export async function runPillar2Hub({
  keywords = ['영어 발음', '영어 듣기'],
  urls = [],
  rawText = '',
  sourceTag = '스튜디오조사',
  limit = 10,
  minOutlierRatio = 0,
  projectDir = process.cwd(),
  now = new Date(),
} = {}) {
  const apiKey = loadEnvApiKey(projectDir);
  if (!apiKey) throw new Error('.env에 YOUTUBE_API_KEY가 없습니다.');
  const agyExe = resolveAgyExe();
  if (!agyExe) throw new Error('agy.exe를 찾을 수 없습니다.');

  const ledgerPath = path.join(projectDir, LEDGER_REL);
  const itemsDir = path.join(projectDir, ITEMS_DIR_REL);
  await mkdir(itemsDir, {recursive: true});
  const ledger = await readLedger(ledgerPath);
  const frozenIds = loadFrozenOutlierIds(projectDir);

  // 1) 후보 수집: 링크/텍스트 직접 투입(주력) vs 키워드 검색 API(신규 채널 초기용)
  const candidateMap = new Map();
  const directText = [rawText, ...(Array.isArray(urls) ? urls : [])].filter(Boolean).join('\n');
  if (directText.trim()) {
    for (const entry of extractVideoEntriesFromText(directText, {sourceTag})) {
      if (!ledger.entries[entry.videoId] && !frozenIds.has(entry.videoId) && !candidateMap.has(entry.videoId)) {
        candidateMap.set(entry.videoId, {
          videoId: entry.videoId,
          matchedKeyword: '',
          sourceTag: entry.sourceTag,
          studioFoldsHint: entry.studioFoldsHint,
        });
      }
    }
  } else {
    for (const kw of keywords) {
      const searchRes = await ytApi('search', {
        part: 'snippet',
        q: kw,
        type: 'video',
        relevanceLanguage: 'ko',
        regionCode: 'KR',
        maxResults: '15',
      }, apiKey);
      for (const it of searchRes.items || []) {
        const vid = it?.id?.videoId;
        if (!vid || ledger.entries[vid] || frozenIds.has(vid) || candidateMap.has(vid)) continue;
        candidateMap.set(vid, {videoId: vid, matchedKeyword: kw, sourceTag: '초기키워드검색', studioFoldsHint: null});
      }
    }
  }

  const candidateIds = [...candidateMap.keys()];
  const detailed = [];
  for (let i = 0; i < candidateIds.length; i += 50) {
    const chunk = candidateIds.slice(i, i + 50);
    const vRes = await ytApi('videos', {part: 'snippet,statistics,contentDetails', id: chunk.join(',')}, apiKey);
    for (const v of vRes.items || []) {
      const dur = parseIsoDurationSec(v?.contentDetails?.duration);
      const isShort = dur != null ? dur <= SHORT_MAX_SECONDS : false;
      const candMeta = candidateMap.get(v.id) || {};
      detailed.push({
        videoId: v.id,
        matchedKeyword: candMeta.matchedKeyword || '',
        sourceTag: candMeta.sourceTag || '스튜디오조사',
        studioFoldsHint: candMeta.studioFoldsHint ?? null,
        title: v?.snippet?.title || '',
        description: v?.snippet?.description || '',
        channelId: v?.snippet?.channelId || '',
        channelTitle: v?.snippet?.channelTitle || '',
        publishedAt: v?.snippet?.publishedAt || '',
        viewCount: Number(v?.statistics?.viewCount || 0),
        likeCount: Number(v?.statistics?.likeCount || 0),
        commentCount: Number(v?.statistics?.commentCount || 0),
        durationSec: dur,
        isShort,
        format: isShort ? '쇼츠' : '롱폼',
      });
    }
  }

  // 쇼츠·롱폼 섞어서 배수/자막 있는 후보 선별
  const shorts = detailed.filter((d) => d.isShort);
  const longs = detailed.filter((d) => !d.isShort);
  const ordered = [];
  for (let i = 0; i < Math.max(shorts.length, longs.length); i += 1) {
    if (longs[i]) ordered.push(longs[i]);
    if (shorts[i]) ordered.push(shorts[i]);
  }

  const channelCache = new Map();
  const analyzed = [];
  const skipped = [];

  // 키워드 검색 모드에서 minOutlierRatio > 0 이면, 자막·댓글·AI 호출 전에 채널 배수부터 계산해 고배수+저배수 대조군만 남긴다.
  const isDirectLinkMode = Boolean(directText.trim());
  let targets = ordered;
  if (!isDirectLinkMode && minOutlierRatio > 0) {
    const scored = [];
    for (const cand of ordered) {
      const preNonEdu = isNonEducationalClip({
        title: cand.title,
        description: cand.description,
        channelTitle: cand.channelTitle,
      });
      if (preNonEdu.excluded) {
        ledger.entries[cand.videoId] = {status: 'excluded-non-edu', format: cand.format, reason: preNonEdu.reason, checkedAt: now.toISOString()};
        skipped.push({videoId: cand.videoId, reason: preNonEdu.reason});
        continue;
      }
      if (!channelCache.has(cand.channelId)) {
        channelCache.set(cand.channelId, await fetchChannelRecentVideos(cand.channelId, apiKey).catch(() => []));
      }
      const ratio = computePeerRatio({
        video: {videoId: cand.videoId, viewCount: cand.viewCount, publishedAt: cand.publishedAt, isShort: cand.isShort},
        channelVideos: channelCache.get(cand.channelId),
        now,
      });
      scored.push({...cand, precomputedRatio: ratio, ratio});
    }
    targets = selectRatioBalancedCandidates(scored, {limit: limit * 2, minOutlierRatio});
  }

  for (const cand of targets) {
    if (analyzed.length >= limit) break;

    const preNonEdu = isNonEducationalClip({
      title: cand.title,
      description: cand.description,
      channelTitle: cand.channelTitle,
    });
    if (preNonEdu.excluded) {
      ledger.entries[cand.videoId] = {status: 'excluded-non-edu', format: cand.format, reason: preNonEdu.reason, checkedAt: now.toISOString()};
      skipped.push({videoId: cand.videoId, reason: preNonEdu.reason});
      continue;
    }

    const subRes = await fetchTranscriptPy(cand.videoId);
    if (!subRes.ok || subRes.text.length < 40) {
      skipped.push({videoId: cand.videoId, reason: '자막 없음/추출 실패'});
      continue;
    }

    const postNonEdu = isNonEducationalClip({
      title: cand.title,
      description: cand.description,
      channelTitle: cand.channelTitle,
      transcript: subRes.text,
    });
    if (postNonEdu.excluded) {
      ledger.entries[cand.videoId] = {status: 'excluded-non-edu', format: cand.format, reason: postNonEdu.reason, checkedAt: now.toISOString()};
      skipped.push({videoId: cand.videoId, reason: postNonEdu.reason});
      continue;
    }

    const adCheck = classifyAdTier({
      viewCount: cand.viewCount,
      likeCount: cand.likeCount,
      commentCount: cand.commentCount,
      description: cand.description,
      transcript: subRes.text,
    });
    if (adCheck.adTier === 'excluded-ad') {
      ledger.entries[cand.videoId] = {status: 'excluded-ad', reason: adCheck.reason, checkedAt: now.toISOString()};
      skipped.push({videoId: cand.videoId, reason: adCheck.reason});
      continue;
    }

    let ratio = cand.precomputedRatio || null;
    if (!ratio) {
      if (!channelCache.has(cand.channelId)) {
        channelCache.set(cand.channelId, await fetchChannelRecentVideos(cand.channelId, apiKey).catch(() => []));
      }
      ratio = computePeerRatio({
        video: {videoId: cand.videoId, viewCount: cand.viewCount, publishedAt: cand.publishedAt, isShort: cand.isShort},
        channelVideos: channelCache.get(cand.channelId),
        now,
      });
    }

    const rawComments = await fetchCommentsTop(cand.videoId, apiKey);
    const {kept, filterStats} = filterComments(rawComments, {channelId: cand.channelId});

    const tmpDir = await mkdtemp(path.join(os.tmpdir(), `hub-v2-${cand.videoId}-`));
    try {
      const rawAnalysis = await analyzeThreeChunks({
        video: {...cand, adTier: adCheck.adTier, ratio},
        transcriptText: subRes.text,
        keptComments: kept,
        agyExe,
        tmpDir,
      });
      const verified = verifyAnalysisQuotes({
        ...rawAnalysis,
        title: cand.title,
        description: cand.description,
        transcriptText: subRes.text,
        filteredComments: kept,
      });

      const itemDoc = {
        videoId: cand.videoId,
        matchedKeyword: cand.matchedKeyword,
        sourceTag: cand.sourceTag,
        ...(cand.studioFoldsHint != null ? {studioFoldsHint: cand.studioFoldsHint} : {}),
        format: cand.format,
        title: cand.title,
        channelId: cand.channelId,
        channelTitle: cand.channelTitle,
        publishedAt: cand.publishedAt,
        durationSec: cand.durationSec,
        stats: {viewCount: cand.viewCount, likeCount: cand.likeCount, commentCount: cand.commentCount},
        ratio,
        adTier: adCheck.adTier,
        ...(adCheck.tag ? {adTag: adCheck.tag} : {}),
        filterStats,
        quoteVerification: verified.quoteVerification,
        analysis: {
          packaging: verified.packaging,
          narration: verified.narration,
          comments: verified.comments,
        },
        rawPurged: true,
        analyzedAt: now.toISOString(),
      };
      await writeFile(path.join(itemsDir, `${cand.videoId}.json`), JSON.stringify(itemDoc, null, 2) + '\n', 'utf8');
      ledger.entries[cand.videoId] = {
        status: 'analyzed',
        format: cand.format,
        sourceTag: cand.sourceTag,
        ...(cand.studioFoldsHint != null ? {studioFoldsHint: cand.studioFoldsHint} : {}),
        matchedKeyword: cand.matchedKeyword,
        outlierRatio: ratio.outlierRatio,
        adTier: adCheck.adTier,
        analyzedAt: now.toISOString(),
      };
      analyzed.push(itemDoc);
    } finally {
      // 결정문 8번: 임시 폴더 및 원본 즉시 폐기
      await rm(tmpDir, {recursive: true, force: true});
    }
  }

  ledger.updatedAt = now.toISOString();
  await writeFile(ledgerPath, JSON.stringify(ledger, null, 2) + '\n', 'utf8');

  return {
    ok: true,
    ledgerPath,
    itemsDir,
    analyzedCount: analyzed.length,
    analyzed,
    skipped,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const keywords = args.filter((a) => a.startsWith('--keyword=')).map((a) => a.slice('--keyword='.length)).filter(Boolean);
  const urlsArg = args.find((a) => a.startsWith('--urls='));
  const urls = urlsArg ? urlsArg.slice('--urls='.length).split(',').map((s) => s.trim()).filter(Boolean) : [];
  const textFileArg = args.find((a) => a.startsWith('--text-file='));
  const rawText = textFileArg ? readFileSync(textFileArg.slice('--text-file='.length), 'utf8') : '';
  const sourceArg = args.find((a) => a.startsWith('--source='));
  const sourceTag = sourceArg ? sourceArg.slice('--source='.length).trim() || '스튜디오조사' : '스튜디오조사';
  const limitArg = args.find((a) => a.startsWith('--limit='));
  const limit = limitArg ? Number(limitArg.slice('--limit='.length)) : (urls.length || rawText ? 15 : 5);
  const minRatioArg = args.find((a) => a.startsWith('--min-ratio='));
  const minOutlierRatio = minRatioArg ? Number(minRatioArg.slice('--min-ratio='.length)) : (args.includes('--auto-filter') ? 3 : 0);
  const res = await runPillar2Hub({
    keywords: keywords.length ? keywords : ['영어 발음', '영어 듣기'],
    urls,
    rawText,
    sourceTag,
    limit,
    minOutlierRatio,
  });
  console.log(JSON.stringify({
    ok: res.ok,
    analyzedCount: res.analyzedCount,
    skippedCount: res.skipped.length,
    videos: res.analyzed.map((a) => ({
      videoId: a.videoId,
      format: a.format,
      title: a.title,
      outlierRatio: a.ratio?.outlierRatio,
      ratioStatus: a.ratio?.ratioStatus,
      adTier: a.adTier,
      filterStats: a.filterStats,
      quoteVerification: a.quoteVerification,
      rawPurged: a.rawPurged,
    })),
    skipped: res.skipped,
  }, null, 2));
}
