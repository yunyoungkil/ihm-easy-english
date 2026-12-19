// 새 기둥 2: `2-②` 유튜브 경쟁 통합 분석 허브 (2026-12-03 확정 결정문 기둥 2)
// - 기존 4개 수집기를 건드리지 않고 data/youtube/competitor-hub-v2/ 에만 독립 저장한다.
// - 공식 검색 + peer-ratio v2 배수 + 광고/협찬 2단 구분 + 댓글 5종 1차 기계 필터
//   + 7영역 3덩어리 분할 분석(agy.exe) + 거짓 인용 자동 대조 직후 원본 즉시 폐기.

import {execFile, spawn} from 'node:child_process';
import {existsSync, mkdirSync, readdirSync, readFileSync, renameSync, unlinkSync, writeFileSync} from 'node:fs';
import {mkdir, mkdtemp, readFile, rename, rm, unlink, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {resolveAgyExe, resolveClaudeExe, runGeminiCli} from './blog/write-tech-post.mjs';
import {computePeerRatio} from './peer-ratio.mjs';

const execFileAsync = promisify(execFile);

export const HUB_DIR_REL = path.posix.join('data', 'youtube', 'competitor-hub-v2');
export const LEDGER_REL = path.posix.join(HUB_DIR_REL, 'ledger.json');
export const ITEMS_DIR_REL = path.posix.join(HUB_DIR_REL, 'items');
/** 허브에서 뺀 예능·화제 인물 클립의 분석본(지우지 않고 옮김) — 배수 비교 대신 '트렌드 섞기' 재료(12/06 대표님: 채널 성격과 맞으면 쓸 수 있지 않나). */
export const TREND_CLIPS_DIR_REL = 'data/youtube/competitor-hub-v2/trend-clips';
export const AUDIENCE_NEEDS_REL = path.posix.join(HUB_DIR_REL, 'audience-needs.json');
// 2026-12-04 시험: Hydrogen Low 한 번 요청은 토큰 87% 절감했지만 댓글 항목이 62→15개로 줄어 사용자가 원래 방식 유지로 결정.
// 남의 영상 자막·댓글은 무료 API(구글 학습 사용)로 보내지 않는다.
export const ANALYSIS_MODELS = ['gemini-4-hydrogen-high', 'gemini-4-neon-high'];
// 대표님 결정(12/04, 12/05 바로잡음): 제미나이 두 모델이 모두 한도에 걸리면 소네트 5.5 Low가 분석한다
// ("설계가 아니라 분석이라 작은 모델로 해도 된다"). 12/04 "원래 하던 대로"는 Hydrogen Low 한 번 요청 시험을 접은 것이지 이 대체를 뺀 것이 아니었다.
export const CLAUDE_FALLBACK_MODEL = 'claude-sonnet-5-5';
export const CLAUDE_FALLBACK_EFFORT = 'low';
const GEMINI_QUOTA_RE = /RESOURCE_EXHAUSTED|\b429\b|quota|rate.?limit|사용\s*한도/i;
const CLAUDE_ANALYSIS_TIMEOUT_MS = 300_000; // allow-literal: 분석 한 덩어리 5분

/** 제미나이 실패가 한도 때문이라 소네트로 넘길 일인가. */
export function shouldFallbackToClaude(error = '') {
  return GEMINI_QUOTA_RE.test(String(error));
}

/** 소네트 분석 실행 인자. 지시문은 표준 입력으로 넘긴다(명령줄 길이 제한). 쓰기만 허용하고 작업 폴더 밖은 못 쓴다.
 * 출력은 줄 단위 JSON(stream-json)으로 받아, 5시간 사용량 줄(rate_limit_event)을 추가 비용 없이 읽는다(2026-12-05). */
export function buildClaudeAnalysisArgs() {
  return [
    '-p',
    '--model', CLAUDE_FALLBACK_MODEL,
    '--effort', CLAUDE_FALLBACK_EFFORT,
    '--restricted',
    '--tools', 'Write',
    '--allowedTools', 'Write',
    '--permission-mode', 'dontAsk',
    '--permission-prompts', 'none',
    '--output-format', 'stream-json',
    '--verbose',
    '--no-session-persistence',
    '--strict-mcp-config',
  ];
}

// 클로드 쪽 한도 문구(이용 한도 도달·429·rate limit). rate_limit_event 줄은 매번 나오므로 이 검사에서 뺀다.
const CLAUDE_QUOTA_RE = /usage limit|limit reached|hit your limit|rate.?limit|사용\s*한도|\b429\b|quota|overloaded/i;

/**
 * 클로드 stream-json 출력에서 마지막 rate_limit_event 줄을 읽어 5시간 사용량을 돌려준다(2026-12-05 실측).
 * 예: {"type":"rate_limit_event","rate_limit_info":{"status":"allowed","resetsAt":1796479800,"rateLimitType":"five_hour",
 *      "unifiedWindows":{"five_hour":{"utilization":0.09,"resetsAt":1796479800,"status":"allowed"},...}}}
 * utilization은 쓴 비율(0.09 = 9%). 줄이 없으면 null, 줄은 있는데 5시간 칸이 없으면 fiveHourUsed만 null.
 */
export function parseClaudeRateLimit(text = '') {
  let last = null;
  for (const line of String(text || '').split(/\r?\n/)) {
    if (!line.includes('rate_limit_event')) continue;
    try {
      const j = JSON.parse(line);
      if (j?.type === 'rate_limit_event' && j.rate_limit_info) last = j.rate_limit_info;
    } catch { /* 깨진 줄은 건너뜀 */ }
  }
  if (!last) return null;
  const w = last.unifiedWindows?.five_hour;
  const fromInfo = last.rateLimitType === 'five_hour' ? last : null;
  const used = [w?.utilization, fromInfo?.utilization].find((v) => typeof v === 'number' && Number.isFinite(v));
  return {
    fiveHourUsed: used ?? null,
    resetsAt: w?.resetsAt ?? last.resetsAt ?? null,
    status: w?.status ?? last.status ?? null,
  };
}

/**
 * 클로드 5시간 사용량을 아주 작은 호출(하이쿠 5.5, 도구 없음) 한 번으로 알아낸다. 던지지 않고, 못 알아내면 null.
 * 분석 시작 때 한 번만 부른다(그 뒤는 분석 호출 출력에서 공짜로 갱신).
 */
export async function probeClaudeUsage({exe, spawnImpl = spawn, timeoutMs = 60_000} = {}) { // allow-literal: 사용량 확인 한도 1분
  if (!exe) return null;
  return new Promise((resolve) => {
    let done = false;
    let stdout = '';
    const finish = (v) => { if (done) return; done = true; clearTimeout(timer); resolve(v); };
    let child;
    const timer = setTimeout(() => { try { child?.kill('SIGTERM'); } catch { /* ignore */ } finish(null); }, timeoutMs);
    try {
      child = spawnImpl(exe, ['-p', '--model', 'claude-haiku-5-5', '--output-format', 'stream-json', '--verbose', '--tools', '', '--no-session-persistence'], {stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true});
      child.stdout?.on?.('data', (c) => { stdout += String(c); });
      child.on('error', () => finish(null));
      child.on('close', () => finish(parseClaudeRateLimit(stdout)));
      child.stdin?.end?.('reply with just ok');
    } catch {
      finish(null);
    }
  });
}

/**
 * 분석 모델 길잡이(순수 함수, 2026-12-05 대표님 결정). 영상마다 제미나이·클로드를 번갈아 쓰되 클로드 5시간 사용량이 maxClaudeUsed 미만일 때만 쓴다.
 * - 사용량을 알고 미만이면 짝수 번째 영상은 제미나이 먼저, 홀수 번째는 클로드 먼저(나머지 하나는 한도 때 대체)
 * - 사용량을 모르면(확인 실패) 제미나이 먼저, 한도 때만 클로드(12/04 결정 유지)
 * - 클로드가 못 쓰는 상태(실행 파일 없음·한도·사용량 50% 이상)면 제미나이만
 * - 한도에 걸린 모델은 이번 실행 동안 쓰지 않는다. 둘 다 막히면 allBlocked()가 참이 되어 낮춰 돌리지 않고 분석 대기로 넘긴다.
 */
export function createAnalysisRouter({claudeAvailable = false, claudeUsage = null, maxClaudeUsed = 0.5} = {}) {
  const exhausted = new Set();
  let usage = claudeUsage && typeof claudeUsage === 'object' ? {...claudeUsage} : null;
  const usageKnown = () => typeof usage?.fiveHourUsed === 'number' && Number.isFinite(usage.fiveHourUsed);
  const claudeAllowed = () => Boolean(claudeAvailable) && !exhausted.has('claude') && (!usageKnown() || usage.fiveHourUsed < maxClaudeUsed);
  const isAllowed = (model) => (model === 'claude' ? claudeAllowed() : !exhausted.has(model));
  return {
    claudeAllowed,
    isAllowed,
    allBlocked: () => !isAllowed('gemini') && !claudeAllowed(),
    markExhausted: (model) => { exhausted.add(model); },
    updateClaudeUsage(rateLimit) {
      if (!rateLimit) return;
      usage = {...(usage || {}), ...rateLimit, fiveHourUsed: rateLimit.fiveHourUsed ?? usage?.fiveHourUsed ?? null};
      if (rateLimit.status === 'rejected') exhausted.add('claude');
    },
    claudeUsed: () => (usageKnown() ? usage.fiveHourUsed : null),
    orderFor(videoIndex = 0) {
      const g = isAllowed('gemini');
      const c = claudeAllowed();
      if (g && c) return usageKnown() && videoIndex % 2 === 1 ? ['claude', 'gemini'] : ['gemini', 'claude'];
      if (g) return ['gemini'];
      if (c) return ['claude'];
      return [];
    },
  };
}

/** 라우터 상태를 한 줄로(분석 시작 때 한 번 남김). */
export function describeAnalysisPlan(router) {
  const used = router.claudeUsed();
  if (used == null) return router.claudeAllowed() ? '분석 모델: 클로드 사용량 모름 → 제미나이 먼저, 한도 때 클로드' : '분석 모델: 클로드 쓸 수 없음 → 제미나이만';
  const pct = Math.round(used * 100);
  return router.claudeAllowed() ? `분석 모델: 클로드 5시간 사용 ${pct}% → 제미나이·클로드 번갈아` : `분석 모델: 클로드 사용 ${pct}% → 제미나이만`;
}

/** 클로드 사용량을 한 번 확인해 길잡이를 만든다(실행 파일이 없으면 확인 생략). 분석 시작 때 한 번만 부른다. */
export async function prepareAnalysisRouter({claudeExe = resolveClaudeExe(), probe = probeClaudeUsage, log = (m) => console.error(m)} = {}) {
  const usage = claudeExe ? await probe({exe: claudeExe}).catch(() => null) : null;
  const router = createAnalysisRouter({claudeAvailable: Boolean(claudeExe), claudeUsage: usage});
  log(describeAnalysisPlan(router));
  return router;
}

/** 두 모델이 모두 막혀 분석을 미룬 영상의 건너뜀 사유(다음 새벽 매일 루프가 먼저 분석한다). */
export const ANALYSIS_WAIT_REASON = '분석 대기(두 모델 한도): 다음 새벽 매일 루프가 먼저 분석';

/** 소네트로 분석 한 덩어리를 돌려 결과 파일이 생겼는지 본다. 던지지 않는다. 출력의 사용량 줄은 rateLimit으로 돌려준다. */
export async function runClaudeAnalysisChunk({exe, prompt, cwd, expectedFilePath, timeoutMs = CLAUDE_ANALYSIS_TIMEOUT_MS, spawnImpl = spawn} = {}) {
  if (!exe) return {ok: false, error: 'claude 실행 파일을 찾을 수 없습니다.'};
  return new Promise((resolve) => {
    let done = false;
    let stderr = '';
    let stdoutTail = '';
    let lineBuf = '';
    let lastRateLine = '';
    const takeLine = (line) => {
      if (line.includes('rate_limit_event')) lastRateLine = line;
      else stdoutTail = (stdoutTail + line + '\n').slice(-2000);
    };
    const finish = (r) => { if (done) return; done = true; clearTimeout(timer); resolve(r); };
    const child = spawnImpl(exe, buildClaudeAnalysisArgs(), {cwd, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true});
    const timer = setTimeout(() => { try { child.kill('SIGTERM'); } catch { /* ignore */ } finish({ok: false, error: `소네트 분석 시간 초과(${timeoutMs}ms)`, rateLimit: parseClaudeRateLimit(lastRateLine)}); }, timeoutMs);
    child.stdout?.on?.('data', (c) => {
      lineBuf += String(c);
      const lines = lineBuf.split('\n');
      lineBuf = lines.pop();
      lines.forEach(takeLine);
    });
    child.stderr?.on?.('data', (c) => { stderr += String(c); });
    child.on('error', (err) => finish({ok: false, error: `소네트 실행 오류: ${err.message}`}));
    child.on('close', (code) => {
      if (lineBuf) takeLine(lineBuf);
      const rateLimit = parseClaudeRateLimit(lastRateLine);
      const detail = (stderr.trim() || stdoutTail.trim()).slice(-300);
      const quotaExhausted = rateLimit?.status === 'rejected' || (code !== 0 && CLAUDE_QUOTA_RE.test(`${stderr}\n${stdoutTail}`));
      if (code !== 0) return finish({ok: false, error: `소네트 종료 코드 ${code}: ${detail}`, rateLimit, quotaExhausted});
      if (expectedFilePath && !existsSync(expectedFilePath)) return finish({ok: false, error: `소네트가 결과 파일(${path.basename(expectedFilePath)})을 만들지 않음${detail ? `: ${detail}` : ''}`, rateLimit, quotaExhausted});
      finish({ok: true, model: `${CLAUDE_FALLBACK_MODEL}-${CLAUDE_FALLBACK_EFFORT}`, rateLimit});
    });
    try { child.stdin?.end?.(String(prompt || '')); } catch { /* 실행 오류에서 처리 */ }
  });
}

export const TRANSCRIPT_BLOCK_REASON = '자막 받기 막힘(유튜브가 이 PC 요청을 잠시 막음, 나중에 다시 시도)';
export const WHISPER_MAX_DURATION_SEC = 300; // allow-literal: 5분(300초) 이하 짧은 영상·쇼츠에만 로컬 음성인식 적용(2026-12-07 대표님 확정)
export const MIN_COMMENTS_WITHOUT_TRANSCRIPT = 15; // allow-literal: 자막·음성인식 없어도 댓글 15개 이상이면 제목·댓글만 분석 저장(2026-12-07 대표님 확정)
export const WHISPER_MIN_TEXT_LEN = 20; // allow-literal: 짧은 발음 비교 쇼츠 허용 최소 글자 수
export const WHISPER_HALLUCINATION_RE = /^(?:thank\s+you\s+(?:so\s+much\s+)?for\s+watching\.?|thanks\s+for\s+watching\.?|subtitles\s+by[^.!?]{0,40}\.?|시청해\s*주셔서\s*감사합니다\.?|구독과\s*좋아요[^.!?]{0,20}\.?)$/i;

/** 타임스탬프 제거 후 비었거나 Whisper 대표 헛문장(Thank you for watching. 등)만으로 채워진 자막을 거른다(bug-20261215-11). */
export function isUsableTranscript(text = '') {
  const noTs = String(text || '').replace(/\[\d+:\d+[^\]]*\]/g, ' ');
  if (!noTs.replace(/\s+/g, ' ').trim()) return false;
  const parts = noTs
    .split(/[.!?\r\n]+/)
    .map((s) => s.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  if (!parts.length) return false;
  return !parts.every((p) => WHISPER_HALLUCINATION_RE.test(p));
}

/** 자막이 없거나 언어가 어긋난 5분 이하 영상만 로컬 음성인식 대상(유튜브 IP 차단 중엔 시도하지 않는다). */
export function shouldUseWhisperFallback({transcriptError = '', durationSec = 0} = {}) {
  if (describeTranscriptSkip(transcriptError) === TRANSCRIPT_BLOCK_REASON) return false;
  return Number(durationSec) > 0 && Number(durationSec) <= WHISPER_MAX_DURATION_SEC;
}

/** 자막·음성인식이 모두 없어도 댓글이 충분하면 제목·댓글만 분석 저장한다. */
export function canAnalyzeWithoutTranscript({commentCount = 0} = {}) {
  return Number(commentCount) >= MIN_COMMENTS_WITHOUT_TRANSCRIPT;
}

/**
 * 자막 받기가 막히면(켜 둔 경우) 그 회차의 남은 후보는 자막을 요청하지 않고 같은 사유로 건너뛰게 하는 문(2026-12-06).
 * notRequested 표시는 분석 대기 목록이 "요청조차 안 한 영상"의 시도 횟수를 올리지 않게 한다.
 */
export function createTranscriptGate(enabled = false) {
  let blocked = false;
  return {
    isBlocked: () => blocked,
    skipEntry: (videoId) => ({videoId, reason: TRANSCRIPT_BLOCK_REASON, notRequested: true}),
    observe: (reason) => { if (enabled && reason === TRANSCRIPT_BLOCK_REASON) blocked = true; },
  };
}

/**
 * 자막을 못 받은 이유. 유튜브가 이 PC의 요청을 잠시 막은 것(IpBlocked·요청 과다)은 영상 탓이 아니라
 * 다시 돌리면 되는 일이라 '자막 받기 막힘'으로 따로 적는다(2026-12-05 실측: 하루 수집 뒤 저장됐던 영상도 IpBlocked).
 */
export function describeTranscriptSkip(error = '') {
  const e = String(error || '');
  if (/깨짐/.test(e)) return e;
  if (/IpBlocked|RequestBlocked|blocking requests|Too Many Requests|\b429\b/i.test(e)) return TRANSCRIPT_BLOCK_REASON;
  return '자막 없음/추출 실패';
}

/** 모델이 코드 울타리를 붙여 저장해도 JSON으로 읽는다. */
export function parseAnalysisJson(text = '') {
  const s = String(text).trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  return JSON.parse(s);
}
const COMMENT_TARGET_MAX = 250; // allow-literal: 결정문 7번 인기순 200~300개 상한
export const SHORT_MAX_SECONDS = 180; // allow-literal: 유튜브 쇼츠 길이 기준(초)
const QUOTE_MAX_CHARS = 160; // allow-literal: 짧은 인용 1~2줄 보존 상한

const SPONSOR_RE = /유료\s*광고|협찬|제공받아|소정의\s*원고료|할인\s*코드|쿠폰\s*코드|광고\s*포함/i;
const PURE_SALES_RE = /결제\s*링크|무료\s*특강\s*신청|수강\s*신청\s*링크|지금\s*바로\s*구매/i;
const URL_RE = /https?:\/\/|www\./i;
// 중첩 수량자(굿+·짱+·[ㅋㅎㅠㅜ]+)를 바깥 (...)+ 안에 두면 긴 ㅋ 반복+다른 글자 댓글에서 지수 역추적(ReDoS)으로 서버가 멈춘다(bug-20261219-1).
const PRAISE_ONLY_RE = /^(?:감사(?:합니다|해요|드려요)?|고맙(?:습니다|다)?|응원(?:합니다|해요)?|최고(?:예요|입니다)?|화이팅|파이팅|잘\s*보고\s*(?:갑니다|있어요)|잘\s*듣고\s*(?:갑니다|있어요)|좋아요|구독(?:하고|눌렀|완료)?|굿|짱|대박|멋져요|유익해요|도움(?:이|되|됐|됩니다)|[ㅋㅎㅠㅜ])+$/i;
const PRAISE_SENTENCE_RE = /(?:감사|고맙|응원|잘\s*보고|잘\s*듣고|잘\s*가르쳐|최고|화이팅|파이팅|건강하세요|사랑합니다|좋아요|구독)/i;
const LEARNING_CUE_RE = /안\s*들|발음|어렵|헷갈|궁금|차이|이유|규칙|받침|된소리|연음|강세|원어민|표기|목소리|입모양|혀|모음|자음|억양/;
// 엔터·짤막·짤방·명장면: 예능 클립 채널 이름(12/06 bug-20261206-4: '짤막엔터'의 #백진경 #명예영국인 쇼츠가 745배로 허브 맨 위에 섞임 — 출연자 힘이라 배수 비교를 흐림)
const NON_EDU_CLIP_RE = /엔믹스|아이돌|예능|엔터|짤막|짤방|명장면|팬캠|직캠|시트콤|먹방|브이로그|오해원|유퀴즈|런닝맨|동요|어린이\s*영어|키즈|말하기\s*대회|ㅋㅋㅋ|ㅎㅎㅎ/i;
// 3-1(2026-12-09): 유아 파닉스송·영어동요는 EDU_TEACHING_CUE_RE('파닉스')로 우회되어서는 안 되므로 최우선 하드 차단한다.
const KIDS_SONG_HARD_BLOCK_RE = /파닉스송|영어동요|동요\s*모음|동요\s*메들리|비비파닉스|웅진빅박스|어린이\s*영어|키즈\s*영어|아기\s*영어/i;
// 3-1(2026-12-09): 유명인 연설 흘려듣기·수면 영어 연설 클립 차단(예: 앤 해서웨이 UN 육아휴직 연설 흘려듣기)
const NON_EDU_SPEECH_RE = /영어로\s*잠들기|연설\s*\|.*흘려듣기|유엔\s*연설|UN\s*연설|수면\s*영어\s*연설/i;
const SINGING_VOCAL_RE = /고음\s*발성|보컬\s*트레이닝|노래\s*발성|노래\s*잘\s*부르는|두성|흉성|믹스보이스|야생화|커버곡|노래방/i;
const ENGLISH_SUBJECT_RE = /영어|영단어|영문법|회화|리스닝|파닉스|english/i;
const ENGLISH_LEARNING_CUE_RE = /영어|영단어|영문법|잉글리[시쉬]|english|파닉스|phonics|발음|pronunciation|쉐도잉|섀도잉|리스닝|스피킹|원어민|원서|전치사|알파벳|회화|미드|토익|토플/i;
const EDU_TEACHING_CUE_RE = /입술|혀\s*위치|강세|연음|파닉스|법칙|자음|모음|원리|교정|발성/;
const COMMERCIAL_INQUIRY_RE = /앱\s*이름|무슨\s*앱|어플|교재\s*(?:이름|추천|뭐)|책\s*(?:이름|추천)|학원\s*(?:어디|추천)|수강료|가격이|구매처|링크\s*어디|무슨\s*강의/i;
const TECH_COMPLAINT_RE = /화질|음질|볼륨|소리가\s*(?:작|안)|자막\s*(?:오타|이\s*안|깨)|싱크|편집이|브금|bgm|배경음|모자이크/i;

export function loadEnvApiKey(projectDir) {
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
/**
 * 쇼츠 여부: 조사탭 출처 표시(예: '조사탭-롱폼-키워드')에 형식이 적혀 있으면 그대로 따른다.
 * 3분 이하 가로 영상도 유튜브에서는 일반 영상이라 길이만으로 판정하면 롱폼이 쇼츠로 잘못 들어간다(2026-12-04).
 */
export function resolveIsShort(durationSec, sourceTag = '') {
  const tag = String(sourceTag || '');
  if (tag.includes('롱폼')) return false;
  if (tag.includes('쇼츠')) return true;
  return durationSec != null ? durationSec <= SHORT_MAX_SECONDS : false;
}

/**
 * 조사탭(유튜브 스튜디오) 배수는 유튜브가 준 값이라 우리가 API로 계산한 배수보다 우선한다(2026-12-04 사용자 확정).
 * 우리 계산값은 computedRatio로 남겨 비교용으로만 쓴다. 스튜디오는 100배 초과를 100으로만 보여 준다.
 */
export function applyStudioRatio(ratio, studioFoldsHint) {
  const hint = Number(studioFoldsHint);
  if (studioFoldsHint == null || !Number.isFinite(hint) || hint <= 0) {
    return ratio && ratio.outlierRatio != null && !ratio.ratioSource ? {...ratio, ratioSource: '우리 계산'} : ratio;
  }
  return {
    ...(ratio || {}),
    outlierRatio: hint,
    ratioStatus: 'ok',
    ratioSource: '유튜브 스튜디오',
    ...(hint >= 100 ? {studioCapped: true} : {}), // allow-literal: 스튜디오 표시 상한 100배 초과
    computedRatio: ratio?.outlierRatio ?? null,
  };
}

/**
 * 수집 경로 표시(필터용, 2026-12-04 사용자 확정): '인사이트 조사탭'(대표님이 스튜디오 조사탭에서 준 데이터) /
 * 'API 자동 수집'(새벽 자동 수집) / '옛 수집 이관'. 여러 경로로 들어온 영상은 모두 남긴다.
 */
export function collectedViaFromTags(tags = []) {
  const out = new Set();
  for (const t of tags.map((x) => String(x || ''))) {
    if (/조사탭|스튜디오조사/.test(t)) out.add('인사이트 조사탭');
    else if (t.includes('이관')) out.add('옛 수집 이관');
    else out.add('API 자동 수집');
  }
  return [...out];
}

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

/**
 * 예능·클립으로 걸러진 영상의 장부 줄. 버리지 않고 제목·채널·조회를 남겨 '트렌드 섞기' 재료로 쓴다
 * (2026-12-06 대표님: 예능도 우리 채널 성격과 맞으면 쓸 수 있지 않나 → 허브 배수 비교에서는 빼고 기획 입력 '트렌드 섞기 재료'로 보낸다).
 */
export function nonEduLedgerEntry(cand = {}, reason, now = new Date()) {
  const views = Number(cand.viewCount ?? cand.stats?.viewCount);
  return {
    status: 'excluded-non-edu', format: cand.format, reason, checkedAt: now.toISOString(),
    trendMaterial: true, title: String(cand.title || ''), channelTitle: String(cand.channelTitle || ''),
    ...(Number.isFinite(views) ? {viewCount: views} : {}),
  };
}

/** 트렌드 섞기 재료: 장부의 예능·클립 줄(제목이 남은 것) + 허브에서 옮긴 분석본. 최근 확인 순. */
export function loadTrendClipMaterial(projectDir = process.cwd()) {
  const out = new Map();
  const dir = path.join(projectDir, TREND_CLIPS_DIR_REL);
  if (existsSync(dir)) {
    for (const name of readdirSync(dir).filter((x) => x.endsWith('.json'))) {
      try {
        const it = JSON.parse(readFileSync(path.join(dir, name), 'utf8').replace(/^﻿/, ''));
        if (it?.videoId) out.set(it.videoId, {videoId: it.videoId, title: it.title || '', channelTitle: it.channelTitle || '', format: it.format || '', viewCount: Number(it.stats?.viewCount) || null, checkedAt: it.movedToTrendClipsAt || it.analyzedAt || '', analyzed: true});
      } catch { /* 깨진 파일은 건너뜀 */ }
    }
  }
  try {
    const ledger = JSON.parse(readFileSync(path.join(projectDir, LEDGER_REL), 'utf8').replace(/^﻿/, ''));
    for (const [videoId, e] of Object.entries(ledger?.entries || {})) {
      if (e?.status !== 'excluded-non-edu' || !e.title || out.has(videoId)) continue;
      out.set(videoId, {videoId, title: e.title, channelTitle: e.channelTitle || '', format: e.format || '', viewCount: Number.isFinite(e.viewCount) ? e.viewCount : null, checkedAt: e.checkedAt || '', analyzed: false});
    }
  } catch { /* 장부가 없으면 분석본만 */ }
  return [...out.values()].sort((a, b) => String(b.checkedAt).localeCompare(String(a.checkedAt)));
}

/** 성인 영어 소리 교육 원본이 아닌 아이돌·예능·동요·클립 여부를 판정한다. */
export function isNonEducationalClip({title = '', description = '', channelTitle = '', transcript = ''} = {}) {
  const headText = `${title} ${channelTitle} ${String(description || '').slice(0, 400)}`;
  if (KIDS_SONG_HARD_BLOCK_RE.test(headText)) {
    return {excluded: true, reason: '유아·어린이 영어동요·파닉스송 제외(3060 성인 대상 아님)'};
  }
  if (NON_EDU_SPEECH_RE.test(headText)) {
    return {excluded: true, reason: '유명인 연설 흘려듣기·비학습 클립 제외'};
  }
  if (SINGING_VOCAL_RE.test(headText) && !ENGLISH_SUBJECT_RE.test(headText)) {
    return {excluded: true, reason: '노래·보컬 발성 영상 제외(영어 발음·듣기 교육 아님)'};
  }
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
  if (!cleanNar?.noTranscript) {
    for (const key of Object.keys(cleanNar || {})) {
      const node = cleanNar[key];
      if (Array.isArray(node)) {
        cleanNar[key] = node.map((item) => (item && typeof item === 'object' && 'quote' in item ? {...item, quote: checkQuote(item.quote, subNorm)} : item));
      } else if (node && typeof node === 'object' && 'quote' in node) {
        node.quote = checkQuote(node.quote, subNorm);
      }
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

export async function ytApi(endpoint, params, apiKey, fetchImpl = globalThis.fetch) {
  const url = new URL(`https://www.googleapis.com/youtube/v3/${endpoint}`);
  url.search = new URLSearchParams({...params, key: apiKey});
  const res = await fetchImpl(url, {signal: AbortSignal.timeout(20_000)});
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`YouTube API(${endpoint}) ${res.status}: ${txt.slice(0, 250)}`);
  }
  return res.json();
}

/** 글자 깨짐 표시(U+FFFD)가 하나라도 있으면 깨진 자막으로 본다. 실제 자막에는 이 글자가 나오지 않는다. */
export function hasGarbledText(text) {
  return String(text || '').includes('�');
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
    // 한국어 윈도우의 파이썬은 출력이 파이프일 때 cp949로 내보낸다. UTF-8로 읽으면 한글 자막이 전부 깨진다
    // (2026-12-04 실측: 한글 0자·깨진 글자 131자). -X utf8 + PYTHONIOENCODING으로 UTF-8 출력을 강제한다(production-gate.mjs와 같은 방식).
    const {stdout} = await execFileAsync('python', ['-X', 'utf8', '-c', pyCode, videoId], {
      timeout: 25_000,
      maxBuffer: 10 * 1024 * 1024,
      encoding: 'utf8',
      env: {...process.env, PYTHONIOENCODING: 'utf-8', PYTHONUTF8: '1'},
      windowsHide: true,
    });
    const parsed = JSON.parse(stdout);
    const text = (parsed.rows || []).map((r) => String(r.text || '').trim()).filter(Boolean).join(' ');
    if (!text) return {ok: false, text: ''};
    if (hasGarbledText(text)) return {ok: false, text: '', error: '자막 글자 깨짐(인코딩) — 분석에 넣지 않음'};
    return {ok: true, lang: parsed.lang, text};
  } catch (err) {
    return {ok: false, text: '', error: err.message};
  }
}

/**
 * 프로젝트 안에 이미 설치된 기존 Whisper(.whisper/main.exe + ggml-medium/small/base.bin)를 찾는다.
 */
export function resolveLocalWhisper(projectDir = process.cwd()) {
  const whisperDir = path.join(projectDir, '.whisper');
  const exe = path.join(whisperDir, process.platform === 'win32' ? 'main.exe' : 'main');
  if (!existsSync(exe)) return null;
  for (const modelName of ['ggml-medium.bin', 'ggml-small.bin', 'ggml-base.bin']) {
    const modelPath = path.join(whisperDir, modelName);
    if (existsSync(modelPath)) return {exe, modelPath, modelName};
  }
  return null;
}

/**
 * 2순위(2026-12-07 대표님 확정): 자막이 없거나 언어가 어긋난 5분 이하 영상에서 yt-dlp로 오디오만 임시 추출해
 * 기존 프로젝트 .whisper/main.exe로 스크립트를 만들고, finally에서 임시 음원을 즉시 삭제한다(안전선 ⑧).
 */
export async function fetchTranscriptViaWhisper(videoId, {durationSec = 0, projectDir = process.cwd(), tmpBaseDir = os.tmpdir()} = {}) {
  if (Number(durationSec) > WHISPER_MAX_DURATION_SEC) {
    return {ok: false, text: '', skipped: 'too-long', error: '5분 초과 영상은 로컬 음성인식 건너뜀'};
  }
  const localWhisper = resolveLocalWhisper(projectDir);
  if (!localWhisper) {
    return {ok: false, text: '', skipped: 'not-installed', error: '프로젝트 .whisper 미설치'};
  }
  const workDir = await mkdtemp(path.join(tmpBaseDir, 'hub-whisper-'));
  try {
    const outTpl = path.join(workDir, 'audio.%(ext)s');
    const url = `https://www.youtube.com/watch?v=${videoId}`;
    try {
      await execFileAsync('yt-dlp', [
        '-f', 'ba/bestaudio',
        '--no-playlist',
        '-o', outTpl,
        url,
      ], {timeout: 120_000, maxBuffer: 10 * 1024 * 1024, encoding: 'utf8', windowsHide: true}); // allow-literal: 음원 추출 상한 2분
    } catch (err) {
      const msg = String(err?.stderr || err?.message || err);
      const blocked = /\b429\b|Too Many Requests|Sign in to confirm|IpBlocked|RequestBlocked/i.test(msg);
      return {ok: false, text: '', blocked, error: `yt-dlp 음원 추출 실패: ${msg.slice(0, 200)}`};
    }

    const audioFile = readdirSync(workDir).find((f) => /^audio\./i.test(f));
    if (!audioFile) return {ok: false, text: '', error: '추출된 오디오 파일을 찾지 못함'};
    const audioPath = path.join(workDir, audioFile);
    const wavPath = path.join(workDir, 'audio_16k.wav');
    try {
      await execFileAsync('ffmpeg', [
        '-y', '-i', audioPath, '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', wavPath, '-loglevel', 'error',
      ], {timeout: 60_000, maxBuffer: 5 * 1024 * 1024, encoding: 'utf8', windowsHide: true}); // allow-literal: WAV 변환 상한 1분
    } catch (err) {
      return {ok: false, text: '', error: `ffmpeg WAV 변환 실패: ${String(err?.stderr || err?.message || err).slice(0, 200)}`};
    }

    const outPrefix = path.join(workDir, 'transcript');
    try {
      await execFileAsync(localWhisper.exe, [
        '-m', localWhisper.modelPath,
        '-f', wavPath,
        '-l', 'auto',
        '-otxt',
        '-of', outPrefix,
        '--prompt', '한국어와 영어가 혼용된 영어 발음 강의입니다. English pronunciation lesson in Korean.',
      ], {timeout: 300_000, maxBuffer: 10 * 1024 * 1024, encoding: 'utf8', windowsHide: true}); // allow-literal: 음성인식 상한 5분
      const txtPath = `${outPrefix}.txt`;
      if (!existsSync(txtPath)) return {ok: false, text: '', error: 'whisper 출력 파일이 생성되지 않음'};
      const text = readFileSync(txtPath, 'utf8').replace(/\s+/g, ' ').trim();
      if (!text) return {ok: false, text: '', error: '음성인식 결과가 비어 있음'};
      if (hasGarbledText(text)) return {ok: false, text: '', error: '음성인식 글자 깨짐 — 분석에 넣지 않음'};
      return {ok: true, lang: 'auto', text, source: 'whisper-cpp', model: localWhisper.modelName};
    } catch (err) {
      return {ok: false, text: '', error: `whisper.cpp 인식 실패: ${String(err?.stderr || err?.message || err).slice(0, 200)}`};
    }
  } finally {
    // 안전선 ⑧: 내려받은 임시 음원 파일은 변환 성공·실패와 무관하게 즉시 삭제한다.
    await rm(workDir, {recursive: true, force: true, maxRetries: 5, retryDelay: 500}).catch(() => {});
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

export async function fetchChannelRecentVideos(channelId, apiKey, fetchImpl = globalThis.fetch) {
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

/** 7영역 3덩어리 분석 프롬프트를 생성한다(순수 함수, 의도 명세 테스트용으로도 노출). */
export function buildHubAnalysisPrompts({video = {}, transcriptText = '', keptComments = []} = {}) {
  const sponsorNote = video.adTier === 'partial-sponsor'
    ? '\n[주의: 부분 협찬 영상이므로 홍보·광고 구간은 제외하고 순수 교육 내용만 분석하라.]\n'
    : '';
  const pkgPrompt = [
    '당신은 유튜브 영어 교육 영상의 포장(제목·설명란·해시태그) 분석가다. 보지 않은 썸네일 그림은 절대 추측하지 마라.',
    sponsorNote,
    `제목: ${video.title || ''}`,
    `형식: ${video.format || ''} (${video.durationSec ?? ''}초) / 배수: ${video.ratio?.outlierRatio ?? '미측정'}배`,
    `설명란:\n${String(video.description || '').slice(0, 2000)}`,
    '',
    '현재 작업 폴더 안에 파일명 "packaging.json"으로 순수 JSON만 저장하라:',
    '{"titleHook":{"pattern":"클릭을 부르는 장치","why":"심리 근거","quote":"제목에서 그대로 인용"},"descriptionPattern":{"structure":"설명란 구성","tags":["#태그목록"],"quote":"설명란에서 그대로 인용"},"synergy":"제목-설명 시너지 1~2문장"}',
  ].join('\n');

  const narPrompt = [
    '당신은 유튜브 영어 교육 영상의 나레이션 9축 분석가다. 모든 quote는 아래 자막 원문에서 글자 그대로 가져와야 한다(지어내면 자동 탈락).',
    sponsorNote,
    `자막 원문:\n${String(transcriptText || '').slice(0, 12000)}`,
    '',
    '현재 작업 폴더 안에 파일명 "narration.json"으로 순수 JSON만 저장하라:',
    '{"first3sHook":{"what":"초반 3초 훅","quote":"자막 원문"},"curiosityOpenClose":{"what":"호기심 열기/해소","quote":"자막 원문"},"causality":{"what":"인과 연결","quote":"자막 원문"},"openLoops":[{"what":"오픈 루프","quote":"자막 원문"}],"patternBreaks":[{"what":"전환/변주","quote":"자막 원문"}],"viewerActions":[{"what":"시청자 행동 유도","quote":"자막 원문"}],"evidenceOrAnalogy":{"what":"비유·증거","quote":"자막 원문"},"speechAndPacing":{"what":"말투·호흡 리듬","quote":"자막 원문"},"endingPayoff":{"what":"마무리 회수","quote":"자막 원문"}}',
  ].join('\n');

  const cmtLines = (keptComments || []).slice(0, 80).map((c, idx) => `${idx + 1}. (${c.likeCount}좋) ${c.text}`).join('\n');
  const cmtPrompt = [
    '당신은 유튜브 영어 교육 영상의 시청자 댓글 5축 분석가다. 모든 quote는 아래 댓글 원문에서 글자 그대로 가져와야 한다.',
    `필터 통과 댓글(${(keptComments || []).length}개 중 상위):\n${cmtLines || '(댓글 없음)'}`,
    '',
    '현재 작업 폴더 안에 파일명 "comments.json"으로 순수 JSON만 저장하라:',
    '{"resonated":[{"point":"공감 포인트","quote":"댓글 원문"}],"painPoints":[{"pain":"실제 막힘·고통","quote":"댓글 원문"}],"unanswered":[{"question":"미해결 질문·요청","quote":"댓글 원문"}],"rawVocabulary":[{"word":"시청자 날것 표현","quote":"댓글 원문"}],"sceneToCommentLinks":[{"cause":"영상 장면·설명","reaction":"시청자 반응","quote":"댓글 원문"}]}',
  ].join('\n');

  return {pkgPrompt, narPrompt, cmtPrompt};
}

/**
 * 영상 한 편의 3덩어리 분석. order(['gemini','claude'] 순서)는 영상 한 편 안에서 같고, 덩어리가 첫 모델에서 한도에 걸리면
 * 그 모델을 이번 실행 동안 못 쓰게 표시하고 다음 모델로 넘긴다(2026-12-05). 쓸 수 있는 모델이 없으면 던진다(호출한 쪽이 분석 대기로 넘긴다).
 * runGemini·runClaude는 시험에서 가짜로 바꿀 수 있게 열어 둔 자리다.
 */
export async function analyzeThreeChunks({video, transcriptText, keptComments, agyExe, claudeExe, tmpDir, router, order = ['gemini', 'claude'], hasTranscript = isUsableTranscript(transcriptText), runGemini = runGeminiCli, runClaude = runClaudeAnalysisChunk}) {
  const usableTranscript = Boolean(hasTranscript) && isUsableTranscript(transcriptText);
  const pkgPath = path.join(tmpDir, 'packaging.json');
  const narPath = path.join(tmpDir, 'narration.json');
  const cmtPath = path.join(tmpDir, 'comments.json');
  const {pkgPrompt, narPrompt, cmtPrompt} = buildHubAnalysisPrompts({video, transcriptText, keptComments});

  const usedModels = new Set();
  const runChunk = async (prompt, outPath) => {
    let lastError = '';
    let result = null;
    for (const model of order) {
      if (router && !router.isAllowed(model)) continue; // 다른 덩어리가 먼저 한도에 걸렸으면 건너뜀
      if (model === 'gemini') {
        const res = await runGemini({entry: agyExe, models: ANALYSIS_MODELS, prompt, cwd: tmpDir, allowWeb: false, expectedFilePath: outPath, timeoutMs: 240_000}); // allow-literal: 분석 한 덩어리 4분
        if (res.ok) { result = res; break; }
        if (!shouldFallbackToClaude(res.error)) throw new Error(res.error); // 한도가 아닌 실패는 다른 모델로 넘기지 않는다
        router?.markExhausted('gemini');
        lastError = `제미나이 한도: ${String(res.error).slice(0, 160)}`;
      } else {
        const res = await runClaude({exe: claudeExe, prompt, cwd: tmpDir, expectedFilePath: outPath});
        router?.updateClaudeUsage(res.rateLimit); // 사용량 줄은 호출마다 공짜로 따라온다
        if (res.ok) { result = res; break; }
        if (!res.quotaExhausted) throw new Error(`소네트 분석 실패: ${res.error}${lastError ? ` (${lastError})` : ''}`);
        router?.markExhausted('claude');
        lastError = `클로드 한도: ${String(res.error).slice(0, 160)}${lastError ? ` / ${lastError}` : ''}`;
      }
    }
    if (!result) throw new Error(lastError || '쓸 수 있는 분석 모델이 없음(두 모델 한도 또는 클로드 사용 50% 이상)');
    usedModels.add(result.model);
    return parseAnalysisJson(await readFile(outPath, 'utf8'));
  };

  // 셋이 모두 끝날 때까지 기다린다. Promise.all은 하나가 실패하면 바로 돌아와서, 나머지 분석기가 임시 폴더를 쥔 채
  // 폴더 지우기가 실행돼 EBUSY로 새벽 수집 전체가 멈췄다(2026-12-04 매일 루프).
  const settled = await Promise.allSettled([
    runChunk(pkgPrompt, pkgPath),
    ...(usableTranscript ? [runChunk(narPrompt, narPath)] : []),
    runChunk(cmtPrompt, cmtPath),
  ]);
  const failed = settled.find((s) => s.status === 'rejected');
  if (failed) throw failed.reason;
  const packaging = settled[0].value;
  const narration = usableTranscript
    ? settled[1].value
    : {noTranscript: true, reason: '자막·음성인식 스크립트 없음(제목·댓글만 분석)'};
  const comments = usableTranscript ? settled[2].value : settled[1].value;
  return {packaging, narration, comments, analysisModels: [...usedModels]};
}

export const LEDGER_SHRINK_GUARD_MIN = 5; // allow-literal: 소규모 테스트 제외, 5건 이상 장부 축소 차단

export async function readLedger(ledgerPath) {
  if (!existsSync(ledgerPath)) return {version: 1, updatedAt: null, entries: {}};
  let parsed;
  try {
    const raw = (await readFile(ledgerPath, 'utf8')).replace(/^\uFEFF/, '');
    parsed = JSON.parse(raw);
  } catch {
    throw new Error(`경쟁 허브 장부 읽기 실패(덮어쓰기 차단): ${ledgerPath}`);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error(`경쟁 허브 장부 읽기 실패(덮어쓰기 차단): ${ledgerPath}`);
  }
  return {
    ...parsed,
    version: 1,
    updatedAt: parsed.updatedAt || null,
    entries: parsed.entries && typeof parsed.entries === 'object' && !Array.isArray(parsed.entries) ? parsed.entries : {},
  };
}

export async function writeLedgerSafe(ledgerPath, ledger, {allowShrink = false} = {}) {
  await mkdir(path.dirname(ledgerPath), {recursive: true});
  const nextEntries = ledger?.entries && typeof ledger.entries === 'object' && !Array.isArray(ledger.entries)
    ? {...ledger.entries}
    : {};
  let mergedEntries = nextEntries;
  if (existsSync(ledgerPath) && !allowShrink) {
    const prev = await readLedger(ledgerPath);
    const prevEntries = prev.entries && typeof prev.entries === 'object' ? prev.entries : {};
    if (Object.keys(prevEntries).length >= LEDGER_SHRINK_GUARD_MIN && Object.keys(nextEntries).length < Object.keys(prevEntries).length) {
      mergedEntries = {...prevEntries, ...nextEntries};
    }
  }
  const outDoc = {
    ...(ledger && typeof ledger === 'object' ? ledger : {}),
    version: 1,
    updatedAt: ledger?.updatedAt ?? null,
    entries: mergedEntries,
  };
  const payload = JSON.stringify(outDoc, null, 2) + '\n';
  const tmpPath = `${ledgerPath}.tmp.${process.pid}.${Date.now()}`;
  await writeFile(tmpPath, payload, 'utf8');
  try {
    await rename(tmpPath, ledgerPath);
  } catch (err) {
    if (err?.code === 'EPERM' || err?.code === 'EBUSY' || err?.code === 'EXDEV') {
      await writeFile(ledgerPath, payload, 'utf8');
      await unlink(tmpPath).catch(() => {});
    } else {
      await unlink(tmpPath).catch(() => {});
      throw err;
    }
  }
  return outDoc;
}

export async function rebuildLedgerFromItems(projectDir = process.cwd(), {baseLedger = null, now = new Date()} = {}) {
  const ledgerPath = path.join(projectDir, LEDGER_REL);
  const itemsDir = path.join(projectDir, ITEMS_DIR_REL);
  const ledger = await readLedger(ledgerPath);
  const beforeCount = Object.keys(ledger.entries).length;
  if (baseLedger?.entries && typeof baseLedger.entries === 'object') {
    for (const [vid, entry] of Object.entries(baseLedger.entries)) {
      if (!ledger.entries[vid] && entry && typeof entry === 'object') {
        ledger.entries[vid] = entry;
      }
    }
  }
  if (existsSync(itemsDir)) {
    for (const name of readdirSync(itemsDir)) {
      if (!name.endsWith('.json')) continue;
      let item;
      try {
        item = JSON.parse(readFileSync(path.join(itemsDir, name), 'utf8').replace(/^\uFEFF/, ''));
      } catch {
        continue;
      }
      const vid = String(item?.videoId || name.replace(/\.json$/, '')).trim();
      if (!vid || ledger.entries[vid]) continue;
      ledger.entries[vid] = {
        status: 'analyzed',
        format: item.format || '',
        sourceTag: item.sourceTag || '',
        ...(item.studioFoldsHint != null ? {studioFoldsHint: item.studioFoldsHint} : {}),
        matchedKeyword: item.matchedKeyword ?? '',
        outlierRatio: item.ratio?.outlierRatio ?? null,
        adTier: item.adTier || 'clean',
        analyzedAt: item.analyzedAt || null,
      };
    }
  }
  ledger.updatedAt = now.toISOString();
  await writeLedgerSafe(ledgerPath, ledger);
  const afterCount = Object.keys(ledger.entries).length;
  return {
    ledgerPath,
    beforeCount,
    afterCount,
    restoredCount: afterCount - beforeCount,
  };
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

/** 날짜별로 쇼츠·롱폼을 번갈아 우선 수집하도록 결정한다. */
export function pickDailyFormatPreference(now = new Date()) {
  const dayIdx = Math.floor(now.getTime() / 86400000);
  return dayIdx % 2 === 0 ? '쇼츠' : '롱폼';
}

/**
 * 이미 분석된 허브 항목에 최신 수치·스튜디오 배수·출처 태그만 안전하게 합친다(기존 검증 분석은 덮어쓰지 않는다).
 */
export function mergeIntoExistingHubItem(existingDoc = {}, incoming = {}, now = new Date()) {
  const existingSources = Array.isArray(existingDoc?.sourcesMerged)
    ? existingDoc.sourcesMerged
    : (existingDoc?.sourceTag ? [existingDoc.sourceTag] : []);
  const nextSources = [...new Set([...existingSources, incoming?.sourceTag].filter(Boolean))];
  return {
    ...existingDoc,
    stats: incoming?.stats ? {...(existingDoc.stats || {}), ...incoming.stats} : existingDoc.stats,
    ratio: incoming?.ratio ? {...(existingDoc.ratio || {}), ...incoming.ratio} : existingDoc.ratio,
    ...(incoming?.studioFoldsHint != null ? {studioFoldsHint: incoming.studioFoldsHint} : {}),
    ...(incoming?.matchedKeyword && !existingDoc?.matchedKeyword ? {matchedKeyword: incoming.matchedKeyword} : {}),
    sourcesMerged: nextSources,
    collectedVia: collectedViaFromTags(nextSources),
    lastMergedAt: now.toISOString(),
  };
}

/**
 * 고배수(>= minOutlierRatio) + 저배수 대조군(< 1.5배) 균형 선별:
 * formatPreference('쇼츠'|'롱폼')가 주어지면 해당 형식 후보를 우선 고르고,
 * limit >= 2이고 고·저배수가 모두 있으면 고배수 (limit - 1)편 + 저배수 1편을 고른다.
 */
export function selectRatioBalancedCandidates(scored = [], {limit = 2, minOutlierRatio = 3, formatPreference = null} = {}) {
  const preferredPool = formatPreference
    ? scored.filter((x) => x?.format === formatPreference)
    : [];
  const pool = preferredPool.length > 0 ? preferredPool : scored;
  const high = pool
    .filter((x) => x?.ratio?.outlierRatio != null && Number(x.ratio.outlierRatio) >= minOutlierRatio)
    .sort((a, b) => Number(b.ratio.outlierRatio) - Number(a.ratio.outlierRatio));
  const low = pool
    .filter((x) => x?.ratio?.outlierRatio != null && Number(x.ratio.outlierRatio) < 1.5)
    .sort((a, b) => Number(a.ratio.outlierRatio) - Number(b.ratio.outlierRatio));
  if (limit >= 2 && high.length > 0 && low.length > 0) {
    return [...high.slice(0, limit - 1), low[0]];
  }
  if (high.length > 0) return high.slice(0, limit);
  if (low.length > 0) return low.slice(0, limit);
  return [];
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
    const ytSeeds = allSeeds.filter((s) => (!s?.tag || s.tag === '유튜브') && !s?.idea).map((s) => String(s.seed || '').trim()).filter(Boolean);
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
    await writeLedgerSafe(ledgerPath, ledger);
  }
  return {ledgerPath, totalFrozen: frozenIds.size, added, totalEntries: Object.keys(ledger.entries).length};
}

/** 새 경쟁 허브 items/*.json 전체를 배수 내림차순으로 읽는다. */
export function loadHubItems(projectDir = process.cwd()) {
  const itemsDir = path.join(projectDir, ITEMS_DIR_REL);
  if (!existsSync(itemsDir)) return [];
  const list = [];
  for (const name of readdirSync(itemsDir)) {
    if (!name.endsWith('.json')) continue;
    try {
      const parsed = JSON.parse(readFileSync(path.join(itemsDir, name), 'utf8').replace(/^\uFEFF/, ''));
      if (parsed && typeof parsed === 'object' && parsed.videoId) list.push(parsed);
    } catch { /* ignore broken json */ }
  }
  return list.sort((a, b) => {
    const ra = Number(a?.ratio?.outlierRatio ?? -1);
    const rb = Number(b?.ratio?.outlierRatio ?? -1);
    if (rb !== ra) return rb - ra;
    return String(b?.analyzedAt || '').localeCompare(String(a?.analyzedAt || ''));
  });
}

/** 새 경쟁 허브의 검증된 시청자 고민·질문 목록을 읽는다. */
export function loadHubAudienceNeeds(projectDir = process.cwd()) {
  const filePath = path.join(projectDir, AUDIENCE_NEEDS_REL);
  if (!existsSync(filePath)) return [];
  try {
    const parsed = JSON.parse(readFileSync(filePath, 'utf8').replace(/^\uFEFF/, ''));
    return Array.isArray(parsed?.entries) ? parsed.entries : [];
  } catch {
    return [];
  }
}

const isHubPainPointEntry = (entry) => Boolean(
  entry
  && (String(entry.id || '').startsWith('hubPainPoint:')
    || (Array.isArray(entry.sources) && entry.sources.length > 0 && entry.sources.every((s) => s?.sourceType === 'hubPainPoint'))),
);

/**
 * 허브 items/*.json의 검증된 시청자 고민(analysis.comments.painPoints)을 audience-needs.json에 멱등 합산한다(bug-20261215-19).
 * - 기존 이관 항목(105건 등 outlierComment 출처)은 손대지 않고 보존한다.
 * - 원문 안전선: quote가 비어 있지 않고 해당 영상에 quoteVerification이 있는 항목만 넣는다(pain은 설명 칸으로 분리).
 * - 영어와 무관한 영상(isNonEducationalClip이거나 제목·채널에 영어 공부 낱말이 없음)과 광고 제외 영상은 제외한다.
 */
export function syncAudienceNeedsFromHub(projectDir = process.cwd(), {now = new Date()} = {}) {
  const outPath = path.join(projectDir, AUDIENCE_NEEDS_REL);
  const nowIso = now instanceof Date ? now.toISOString() : new Date(now).toISOString();

  let existingDoc = {version: 1, updatedAt: null, entries: []};
  if (existsSync(outPath)) {
    try {
      const parsed = JSON.parse(readFileSync(outPath, 'utf8').replace(/^\uFEFF/, ''));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('객체 형식이 아님');
      }
      existingDoc = parsed;
    } catch (err) {
      throw new Error(`audience-needs.json 읽기 실패(덮어쓰기 차단): ${err.message}`);
    }
  }

  const existingEntries = Array.isArray(existingDoc.entries) ? existingDoc.entries : [];
  const preservedEntries = [];
  const prevHubById = new Map();
  for (const entry of existingEntries) {
    if (isHubPainPointEntry(entry)) {
      const k = String(entry.id || '');
      if (k) prevHubById.set(k, entry);
    } else {
      preservedEntries.push(entry);
    }
  }

  const itemsDir = path.join(projectDir, ITEMS_DIR_REL);
  const itemFiles = existsSync(itemsDir)
    ? readdirSync(itemsDir).filter((f) => f.endsWith('.json')).sort()
    : [];

  let scannedItems = 0;
  let excludedItems = 0;
  const byQuoteKey = new Map();

  for (const file of itemFiles) {
    let item;
    try {
      item = JSON.parse(readFileSync(path.join(itemsDir, file), 'utf8').replace(/^\uFEFF/, ''));
    } catch {
      continue;
    }
    if (!item || typeof item !== 'object' || !item.videoId) continue;
    scannedItems += 1;

    if (item.adTier === 'excluded-ad') {
      excludedItems += 1;
      continue;
    }
    // 제목이 자모로 풀려(NFD) 저장된 편이 있어 합친 뒤 본다. 영어 공부 낱말이 제목·채널에 없으면 화제 영상으로 보고 뺀다(12/18 검사 지적).
    const nfc = (v) => String(v || '').normalize('NFC');
    const clip = {title: nfc(item.title), description: nfc(item.description), channelTitle: nfc(item.channelTitle)};
    if (isNonEducationalClip(clip).excluded || !ENGLISH_LEARNING_CUE_RE.test(`${clip.title} ${clip.channelTitle}`)) {
      excludedItems += 1;
      continue;
    }
    if (!item.quoteVerification || typeof item.quoteVerification !== 'object') {
      continue;
    }

    const painPoints = Array.isArray(item.analysis?.comments?.painPoints) ? item.analysis.comments.painPoints : [];
    for (const pp of painPoints) {
      const cleanQuote = String(pp?.quote || '').replace(/\s+/g, ' ').trim();
      if (!cleanQuote || cleanQuote === '없음') continue;
      const cleanPain = String(pp?.pain || '').replace(/\s+/g, ' ').trim();
      const quoteKey = normQuote(cleanQuote) || cleanQuote.toLowerCase();
      const entryId = `hubPainPoint:${quoteKey}`;

      let bucket = byQuoteKey.get(quoteKey);
      if (!bucket) {
        bucket = {
          id: entryId,
          quote: cleanQuote,
          pain: cleanPain,
          sourcesByVideoId: new Map(),
          timestamps: [],
        };
        byQuoteKey.set(quoteKey, bucket);
      } else if (!bucket.pain && cleanPain) {
        bucket.pain = cleanPain;
      }

      const vid = String(item.videoId);
      if (!bucket.sourcesByVideoId.has(vid)) {
        bucket.sourcesByVideoId.set(vid, {
          videoId: vid,
          channelTitle: String(item.channelTitle || ''),
          sourceTag: String(item.sourceTag || ''),
          sourceType: 'hubPainPoint',
        });
      }
      if (item.analyzedAt && Number.isFinite(Date.parse(item.analyzedAt))) {
        bucket.timestamps.push(item.analyzedAt);
      }
    }
  }

  const hubEntries = [...byQuoteKey.values()].map((b) => {
    const prev = prevHubById.get(b.id);
    const sortedTs = [...b.timestamps].sort((a, c) => Date.parse(a) - Date.parse(c));
    const firstSeenAt = sortedTs[0] || prev?.firstSeenAt || nowIso;
    const lastSeenAt = sortedTs.at(-1) || prev?.lastSeenAt || nowIso;
    const sources = [...b.sourcesByVideoId.values()];
    return {
      id: b.id,
      type: 'painPoint',
      text: b.quote,
      quote: b.quote,
      pain: b.pain,
      occurrences: sources.length,
      sources,
      firstSeenAt,
      lastSeenAt,
    };
  }).sort((a, b) => (b.occurrences - a.occurrences)
    || String(b.lastSeenAt || '').localeCompare(String(a.lastSeenAt || ''))
    || String(a.id).localeCompare(String(b.id)));

  const mergedEntries = [...preservedEntries, ...hubEntries];
  const outDoc = {
    ...existingDoc,
    version: existingDoc.version || 1,
    updatedAt: nowIso,
    entries: mergedEntries,
  };

  mkdirSync(path.dirname(outPath), {recursive: true});
  const payload = JSON.stringify(outDoc, null, 2) + '\n';
  const tmpPath = `${outPath}.tmp.${process.pid}.${Date.now()}`;
  writeFileSync(tmpPath, payload, 'utf8');
  try {
    renameSync(tmpPath, outPath);
  } catch (err) {
    if (err?.code === 'EPERM' || err?.code === 'EBUSY' || err?.code === 'EXDEV') {
      writeFileSync(outPath, payload, 'utf8');
      try { unlinkSync(tmpPath); } catch { /* ignore */ }
    } else {
      try { unlinkSync(tmpPath); } catch { /* ignore */ }
      throw err;
    }
  }

  return {
    filePath: outPath,
    updatedAt: nowIso,
    preservedCount: preservedEntries.length,
    hubCount: hubEntries.length,
    totalCount: mergedEntries.length,
    scannedItems,
    excludedItems,
  };
}

/**
 * 옛 교육 리포트(배수 >= minRatio)와 원문 확인 시청자 고민(outlierComment)을 새 경쟁 허브로 손실 없이 이관한다.
 */
export async function migrateLegacyOutliersAndAudience(projectDir = process.cwd(), {minRatio = 3, now = new Date()} = {}) {
  const ledgerPath = path.join(projectDir, LEDGER_REL);
  const itemsDir = path.join(projectDir, ITEMS_DIR_REL);
  const audienceOutPath = path.join(projectDir, AUDIENCE_NEEDS_REL);
  await mkdir(itemsDir, {recursive: true});
  const ledger = await readLedger(ledgerPath);

  let migrated = 0;
  let merged = 0;
  const reportsDir = path.join(projectDir, 'data', 'youtube', 'outlier-reports');
  if (existsSync(reportsDir)) {
    for (const file of readdirSync(reportsDir).filter((f) => f.endsWith('.json'))) {
      let r;
      try {
        r = JSON.parse(readFileSync(path.join(reportsDir, file), 'utf8').replace(/^\uFEFF/, ''));
      } catch {
        continue;
      }
      const videoId = String(r?.videoId || file.replace(/\.json$/, '')).trim();
      if (!videoId) continue;
      const ratioNum = Number(r?.outlierRatio ?? r?.peerRatio?.outlierRatio ?? r?.ratio?.outlierRatio ?? 0);
      if (!Number.isFinite(ratioNum) || ratioNum < minRatio) continue;

      const itemPath = path.join(itemsDir, `${videoId}.json`);
      const meta = r?.meta || {};
      const durSec = r?.durationSeconds ?? meta?.durationSeconds ?? r?.durationSec ?? null;
      const isShort = Boolean(r?.isShort || r?.format === 'SHORTS' || (durSec != null && Number(durSec) <= SHORT_MAX_SECONDS));
      const formatLabel = isShort ? '쇼츠' : '롱폼';

      if (existsSync(itemPath)) {
        try {
          const existing = JSON.parse(readFileSync(itemPath, 'utf8').replace(/^\uFEFF/, ''));
          const updated = {
            ...existing,
            pacing: existing.pacing || r?.pacing || null,
            migratedFromLegacy: true,
          };
          await writeFile(itemPath, JSON.stringify(updated, null, 2) + '\n', 'utf8');
          merged += 1;
        } catch { /* ignore */ }
        continue;
      }

      const click = r?.analysis?.click || {};
      const opening = r?.analysis?.opening || {};
      const flow = Array.isArray(r?.analysis?.flow) ? r.analysis.flow : [];
      const cmt = r?.analysis?.comments || {};
      const itemDoc = {
        videoId,
        matchedKeyword: r?.matchedKeyword || '',
        sourceTag: '이관핵심(3배↑)',
        migratedFrom: 'outlier-reports',
        format: formatLabel,
        title: meta?.title || r?.title || '',
        channelId: meta?.channelId || r?.channelId || '',
        channelTitle: meta?.channelTitle || r?.channelTitle || '',
        publishedAt: meta?.publishedAt || r?.publishedAt || '',
        durationSec: durSec,
        stats: {
          viewCount: Number(meta?.viewCount ?? r?.viewCount ?? 0),
          likeCount: Number(meta?.likeCount ?? r?.likeCount ?? 0),
          commentCount: Number(meta?.commentCount ?? r?.commentCount ?? 0),
        },
        ratio: {
          outlierRatio: ratioNum,
          ratioMethod: r?.peerRatio?.ratioMethod || r?.ratio?.ratioMethod || 'legacy-outlier-report',
          ratioStatus: r?.peerRatio?.ratioStatus || r?.ratio?.ratioStatus || 'ok',
          peerMedianViews: r?.peerRatio?.peerMedianViews ?? r?.ratio?.peerMedianViews ?? null,
        },
        pacing: r?.pacing || null,
        adTier: 'clean',
        analysis: {
          packaging: {
            titleHook: {pattern: click.titleDevice || '', why: click.thumbnailVsTitle || '', quote: click.titleQuote || ''},
            descriptionPattern: {structure: click.thumbnailText || '', tags: [], quote: ''},
            synergy: click.thumbnailVsTitle || '',
          },
          narration: {
            first3sHook: {what: opening.first15s || '', quote: opening.quote || ''},
            curiosityOpenClose: {what: opening.reasonToKeepWatching || '', quote: ''},
            flow,
          },
          comments: {
            resonated: (cmt.emotions || []).map((e) => ({point: e.emotion || e.what || '', quote: e.quote || ''})),
            painPoints: (cmt.painPoints || []).map((p) => ({pain: p.pain || p.what || '', quote: p.quote || ''})),
            unanswered: (cmt.questions || []).map((q) => ({question: q.question || q.what || '', quote: q.quote || ''})),
            rawVocabulary: (cmt.vocabulary || []).map((v) => ({word: v.expression || v.word || '', quote: v.quote || ''})),
          },
        },
        rawPurged: true,
        analyzedAt: r?.analyzedAt || now.toISOString(),
      };
      await writeFile(itemPath, JSON.stringify(itemDoc, null, 2) + '\n', 'utf8');
      ledger.entries[videoId] = {
        status: 'analyzed',
        migratedFrom: 'outlier-reports',
        format: formatLabel,
        sourceTag: '이관핵심(3배↑)',
        outlierRatio: ratioNum,
        adTier: 'clean',
        analyzedAt: itemDoc.analyzedAt,
      };
      migrated += 1;
    }
  }

  let audienceCount = loadHubAudienceNeeds(projectDir).length;
  const dnaPath = path.join(projectDir, 'data', 'youtube', 'audience-dna.json');
  if (existsSync(dnaPath)) {
    try {
      const dna = JSON.parse(readFileSync(dnaPath, 'utf8').replace(/^\uFEFF/, ''));
      const verified = (dna?.entries || []).filter((e) => (e?.sources || []).some((s) => s?.sourceType === 'outlierComment'));
      const existingEntries = loadHubAudienceNeeds(projectDir);
      const byId = new Map(existingEntries.map((e) => [e.id || `${e.type}:${e.text}`, e]));
      for (const e of verified) {
        const key = e.id || `${e.type}:${e.text}`;
        if (!byId.has(key)) byId.set(key, e);
      }
      const mergedEntries = [...byId.values()];
      audienceCount = mergedEntries.length;
      await writeFile(audienceOutPath, JSON.stringify({
        version: 1,
        updatedAt: now.toISOString(),
        migratedFrom: 'audience-dna.json',
        entries: mergedEntries,
      }, null, 2) + '\n', 'utf8');
    } catch { /* ignore */ }
  }

  ledger.updatedAt = now.toISOString();
  await writeLedgerSafe(ledgerPath, ledger);
  return {migrated, merged, totalItems: loadHubItems(projectDir).length, audienceCount};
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
  formatPreference = null,
  projectDir = process.cwd(),
  now = new Date(),
  analysisRouter = null, // 여러 번 부를 때 같은 길잡이를 나눠 쓰려고 열어 둔 자리(없으면 처음 분석할 때 만든다)
  stopOnTranscriptBlock = false, // 켜면 자막 받기가 '막힘'으로 판정된 순간부터 남은 후보는 자막을 요청하지 않고 같은 사유로 건너뜀(2026-12-06)
  fetchTranscript = fetchTranscriptPy,
  fetchWhisper = fetchTranscriptViaWhisper,
} = {}) {
  const apiKey = loadEnvApiKey(projectDir);
  if (!apiKey) throw new Error('.env에 YOUTUBE_API_KEY가 없습니다.');
  const agyExe = resolveAgyExe();
  if (!agyExe) throw new Error('agy.exe를 찾을 수 없습니다.');
  const claudeExe = resolveClaudeExe(); // 제미나이와 번갈아 쓰거나 한도 때 대체하는 소네트용(없으면 제미나이만)

  const ledgerPath = path.join(projectDir, LEDGER_REL);
  const itemsDir = path.join(projectDir, ITEMS_DIR_REL);
  await mkdir(itemsDir, {recursive: true});
  const ledger = await readLedger(ledgerPath);
  const frozenIds = loadFrozenOutlierIds(projectDir);

  // 1) 후보 수집: 링크/텍스트 직접 투입(주력, 중복 시 수치·스튜디오 배수 합치기) vs 키워드 검색 API(1시 자동)
  const candidateMap = new Map();
  const directText = [rawText, ...(Array.isArray(urls) ? urls : [])].filter(Boolean).join('\n');
  const isDirectLinkMode = Boolean(directText.trim());
  if (isDirectLinkMode) {
    for (const entry of extractVideoEntriesFromText(directText, {sourceTag})) {
      if (candidateMap.has(entry.videoId)) continue;
      const existingEntry = ledger.entries[entry.videoId];
      if (existingEntry && (existingEntry.status === 'excluded-non-edu' || existingEntry.status === 'excluded-ad')) continue;
      const isExistingItem = existsSync(path.join(itemsDir, `${entry.videoId}.json`));
      candidateMap.set(entry.videoId, {
        videoId: entry.videoId,
        matchedKeyword: '',
        sourceTag: entry.sourceTag,
        studioFoldsHint: entry.studioFoldsHint,
        isMerge: isExistingItem || existingEntry?.status === 'analyzed',
      });
    }
  } else {
    for (const kw of keywords) {
      const searchParams = {
        part: 'snippet',
        q: kw,
        type: 'video',
        relevanceLanguage: 'ko',
        regionCode: 'KR',
        maxResults: '15',
        ...(formatPreference === '쇼츠' ? {videoDuration: 'short'} : {}),
      };
      const searchRes = await ytApi('search', searchParams, apiKey);
      for (const it of searchRes.items || []) {
        const vid = it?.id?.videoId;
        if (!vid || ledger.entries[vid] || frozenIds.has(vid) || candidateMap.has(vid)) continue;
        candidateMap.set(vid, {videoId: vid, matchedKeyword: kw, sourceTag: '초기키워드검색', studioFoldsHint: null, isMerge: false});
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
      const isShort = resolveIsShort(dur, (candidateMap.get(v.id) || {}).sourceTag);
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
        isMerge: Boolean(candMeta.isMerge),
      });
    }
  }

  // 쇼츠·롱폼 섞어서 배수/자막 있는 후보 선별
  const shorts = detailed.filter((d) => d.isShort);
  const longs = detailed.filter((d) => !d.isShort);
  const ordered = [];
  for (let i = 0; i < Math.max(shorts.length, longs.length); i += 1) {
    if (formatPreference === '쇼츠') {
      if (shorts[i]) ordered.push(shorts[i]);
      if (longs[i]) ordered.push(longs[i]);
    } else {
      if (longs[i]) ordered.push(longs[i]);
      if (shorts[i]) ordered.push(shorts[i]);
    }
  }

  const channelCache = new Map();
  const analyzed = [];
  const merged = [];
  const skipped = [];

  // 직접 투입 모드에서 이미 분석된 영상은 동일한 비교육/광고 필터 후 최신 수치·스튜디오 배수만 합친다.
  const newOrdered = [];
  for (const cand of ordered) {
    if (!cand.isMerge) {
      newOrdered.push(cand);
      continue;
    }
    const preNonEdu = isNonEducationalClip({
      title: cand.title,
      description: cand.description,
      channelTitle: cand.channelTitle,
    });
    if (preNonEdu.excluded) {
      skipped.push({videoId: cand.videoId, reason: preNonEdu.reason});
      continue;
    }
    const adCheck = classifyAdTier({
      viewCount: cand.viewCount,
      likeCount: cand.likeCount,
      commentCount: cand.commentCount,
      description: cand.description,
    });
    if (adCheck.adTier === 'excluded-ad') {
      skipped.push({videoId: cand.videoId, reason: adCheck.reason});
      continue;
    }
    const itemFile = path.join(itemsDir, `${cand.videoId}.json`);
    if (existsSync(itemFile)) {
      if (!channelCache.has(cand.channelId)) {
        channelCache.set(cand.channelId, await fetchChannelRecentVideos(cand.channelId, apiKey).catch(() => []));
      }
      const ratio = computePeerRatio({
        video: {videoId: cand.videoId, viewCount: cand.viewCount, publishedAt: cand.publishedAt, isShort: cand.isShort},
        channelVideos: channelCache.get(cand.channelId),
        now,
      });
      const existingDoc = JSON.parse(await readFile(itemFile, 'utf8'));
      const mergedDoc = mergeIntoExistingHubItem(existingDoc, {
        stats: {viewCount: cand.viewCount, likeCount: cand.likeCount, commentCount: cand.commentCount},
        ratio: applyStudioRatio(ratio, cand.studioFoldsHint ?? existingDoc.studioFoldsHint),
        studioFoldsHint: cand.studioFoldsHint,
        sourceTag: cand.sourceTag,
      }, now);
      await writeFile(itemFile, JSON.stringify(mergedDoc, null, 2) + '\n', 'utf8');
      ledger.entries[cand.videoId] = {
        ...(ledger.entries[cand.videoId] || {status: 'analyzed'}),
        format: mergedDoc.format,
        sourceTag: mergedDoc.sourceTag,
        ...(mergedDoc.studioFoldsHint != null ? {studioFoldsHint: mergedDoc.studioFoldsHint} : {}),
        outlierRatio: mergedDoc.ratio?.outlierRatio ?? ledger.entries[cand.videoId]?.outlierRatio ?? null,
        lastMergedAt: now.toISOString(),
      };
      merged.push(mergedDoc);
    }
  }

  // 키워드 검색 모드에서 minOutlierRatio > 0 이면, 자막·댓글·AI 호출 전에 채널 배수부터 계산해 고배수+저배수 대조군만 남긴다.
  let targets = newOrdered;
  if (!isDirectLinkMode && minOutlierRatio > 0) {
    const scored = [];
    for (const cand of newOrdered) {
      const preNonEdu = isNonEducationalClip({
        title: cand.title,
        description: cand.description,
        channelTitle: cand.channelTitle,
      });
      if (preNonEdu.excluded) {
        ledger.entries[cand.videoId] = nonEduLedgerEntry(cand, preNonEdu.reason, now);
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
    targets = selectRatioBalancedCandidates(scored, {limit: limit * 2, minOutlierRatio, formatPreference});
  }

  // 분석 모델 길잡이: 처음 분석할 영상이 나올 때 한 번만 클로드 사용량을 확인한다(분석할 게 없으면 확인하지 않는다).
  let router = analysisRouter;
  let analysisIndex = 0;
  const transcriptGate = createTranscriptGate(stopOnTranscriptBlock);

  for (const cand of targets) {
    if (analyzed.length >= limit) break;

    const preNonEdu = isNonEducationalClip({
      title: cand.title,
      description: cand.description,
      channelTitle: cand.channelTitle,
    });
    if (preNonEdu.excluded) {
      ledger.entries[cand.videoId] = nonEduLedgerEntry(cand, preNonEdu.reason, now);
      skipped.push({videoId: cand.videoId, reason: preNonEdu.reason});
      continue;
    }

    router ||= await prepareAnalysisRouter({claudeExe});
    if (router.allBlocked()) {
      // 두 모델이 다 막혔으면 자막·댓글도 받지 않고 대기로 넘긴다(작은 모델로 낮춰 돌리지 않는다, 2026-12-05).
      skipped.push({videoId: cand.videoId, reason: ANALYSIS_WAIT_REASON});
      continue;
    }

    if (transcriptGate.isBlocked()) {
      skipped.push(transcriptGate.skipEntry(cand.videoId)); // 이미 막혔으니 자막을 요청하지 않는다
      continue;
    }
    let subRes = await fetchTranscript(cand.videoId);
    let transcriptSource = 'youtube';
    let hasTranscript = Boolean(subRes.ok && subRes.text.length >= 40 && isUsableTranscript(subRes.text));
    if (!hasTranscript) {
      const reason = describeTranscriptSkip(subRes.error);
      if (reason === TRANSCRIPT_BLOCK_REASON) {
        transcriptGate.observe(reason);
        skipped.push({videoId: cand.videoId, reason});
        continue;
      }
      // 2순위: 자막 없음·언어 오인식 시 5분 이하 영상은 기존 프로젝트 .whisper 음성인식 시도
      if (shouldUseWhisperFallback({transcriptError: subRes.error, durationSec: cand.durationSec})) {
        const wRes = await fetchWhisper(cand.videoId, {durationSec: cand.durationSec, projectDir});
        if (wRes.blocked) {
          transcriptGate.observe(TRANSCRIPT_BLOCK_REASON);
          skipped.push({videoId: cand.videoId, reason: TRANSCRIPT_BLOCK_REASON});
          continue;
        }
        if (wRes.ok && wRes.text.length >= WHISPER_MIN_TEXT_LEN && isUsableTranscript(wRes.text)) {
          subRes = wRes;
          transcriptSource = 'whisper-cpp';
          hasTranscript = true;
        }
      }
      // 3순위: 여전히 스크립트가 없어도 댓글이 충분하면 나레이션만 비우고 제목·댓글 분석 저장
      if (!hasTranscript) {
        if (!canAnalyzeWithoutTranscript({commentCount: cand.commentCount})) {
          skipped.push({videoId: cand.videoId, reason});
          continue;
        }
        subRes = {ok: false, text: ''};
        transcriptSource = 'none';
      }
    }

    const postNonEdu = isNonEducationalClip({
      title: cand.title,
      description: cand.description,
      channelTitle: cand.channelTitle,
      transcript: subRes.text,
    });
    if (postNonEdu.excluded) {
      ledger.entries[cand.videoId] = nonEduLedgerEntry(cand, postNonEdu.reason, now);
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
    ratio = applyStudioRatio(ratio, cand.studioFoldsHint);

    const rawComments = await fetchCommentsTop(cand.videoId, apiKey);
    const {kept, filterStats} = filterComments(rawComments, {channelId: cand.channelId});

    const tmpDir = await mkdtemp(path.join(os.tmpdir(), `hub-v2-${cand.videoId}-`));
    try {
      let rawAnalysis;
      const order = router.orderFor(analysisIndex);
      if (!order.length) {
        skipped.push({videoId: cand.videoId, reason: ANALYSIS_WAIT_REASON});
        continue;
      }
      analysisIndex += 1;
      try {
        rawAnalysis = await analyzeThreeChunks({
          video: {...cand, adTier: adCheck.adTier, ratio},
          transcriptText: subRes.text,
          keptComments: kept,
          agyExe,
          claudeExe,
          tmpDir,
          router,
          order,
          hasTranscript,
        });
      } catch (err) {
        // 영상 한 편의 AI 분석 실패가 새벽 수집 전체를 멈추지 않게 그 편만 건너뛴다(대장에 안 적으므로 다음에 다시 시도된다).
        skipped.push({videoId: cand.videoId, reason: `AI 분석 실패: ${String(err?.message || err).slice(0, 160)}`});
        continue;
      }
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
        analysisModels: rawAnalysis.analysisModels || [],
        transcriptSource,
        collectedVia: collectedViaFromTags([cand.sourceTag]),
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
      // 결정문 8번: 임시 폴더 및 원본 즉시 폐기. 윈도우에서 방금 끝난 프로그램이 폴더를 잠깐 쥐고 있을 수 있어 몇 번 다시 시도하고,
      // 그래도 못 지우면 경고만 남긴다(지우기 실패가 수집 결과·대장 저장을 날리지 않게).
      await rm(tmpDir, {recursive: true, force: true, maxRetries: 5, retryDelay: 500}).catch((err) => {
        skipped.push({videoId: cand.videoId, reason: `임시 폴더 지우기 실패(분석은 저장됨): ${err.code || err.message}`});
      });
    }
  }

  ledger.updatedAt = now.toISOString();
  await writeLedgerSafe(ledgerPath, ledger);
  if (analyzed.length > 0) {
    syncAudienceNeedsFromHub(projectDir, {now});
  }

  return {
    ok: true,
    ledgerPath,
    itemsDir,
    analyzedCount: analyzed.length,
    mergedCount: merged.length,
    analyzed,
    merged,
    skipped,
    analysisRouter: router, // 다음 호출이 이어서 쓸 수 있게(분석할 영상이 없었으면 null)
    transcriptBlocked: transcriptGate.isBlocked(), // stopOnTranscriptBlock이 켜진 채 자막 받기가 막혔으면 true
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.includes('--sync-audience')) {
    console.log(JSON.stringify(syncAudienceNeedsFromHub(process.cwd()), null, 2));
    process.exit(0);
  }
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
