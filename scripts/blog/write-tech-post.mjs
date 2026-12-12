// 쿠팡 블로그(tech.d40m.com) 무인 글쓰기 실행기(Claude Code CLI 비대화형 호출).
//
// [Step 2 검증 기록 — 2026-11-25 이 PC(claude.exe v2.1.312) 확인 결과]
// - 확인 바이너리: C:\Users\yunyo\.vscode\extensions\anthropic.claude-code-2.1.312-win32-x64\resources\native-binary\claude.exe
// - `--help`로 확인한 비대화형·도구 제한 옵션:
//   - `-p, --print`: 비대화형 출력 후 종료
//   - `--restricted`: 명령·코드 실행 내장 도구(Bash, PowerShell 등) 제거, 작업 폴더 밖 파일 접근 제한, user/project/local settings 무시, bypassPermissions 거부
//   - `--tools "WebSearch,WebFetch,Write"`: 내장 도구를 웹 검색·웹 읽기·파일 쓰기만으로 고정(`--restricted`에서 제외되는 WebFetch를 명시해 복원)
//   - `--allowedTools "WebSearch,WebFetch,Write"`(2026-11-26 정정: 윈도우에서 `Write(data/blog/drafts/**)` 같은 경로 규칙은 절대 경로 도구 호출과 맞지 않아 모두 거부됐다. 대신 작업 폴더를 초안 폴더로 하고 `--restricted`가 그 밖의 쓰기를 막게 했다. 시험: 안쪽 저장 성공, 바깥 파일은 거부): 허용 도구 화이트리스트(초안 폴더 쓰기만 허용)
//   - `--permission-mode dontAsk`, `--permission-prompts none`: 프롬프트 없이 미허용 도구 자동 거부
//   - `--output-format json`, `--no-session-persistence`, `--strict-mcp-config`: JSON 결과, 세션 미저장, 외부 MCP 차단
// - 실제 제한 시험(`"git status를 실행해"` 프롬프트, stdin 차단, 45초 타임아웃):
//   - CLI 옵션 파싱 오류 없이 실행되었으며, 도구 실행 없이 종료 코드 1과 JSON
//     (`api_error: "usage_limit_reached"`, `"You've hit your 5-hour limit · resets 4pm (Asia/Seoul)"`)을 반환함.
//   - 즉 옵션 조합 수용·도구 차단 동작은 확인되었고, 모델 추론 응답은 한도 해제 후 실글 시험에서 추가 확인한다.

import {spawn} from 'node:child_process';
import {createWriteStream, existsSync, readdirSync} from 'node:fs';
import {mkdir, mkdtemp, readFile, rename, rm, writeFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {DISCLOSURE} from './check-post.mjs';
import {formatBenchmarkPromptSection, formatEnglishBenchmarkPromptSection} from './benchmark-summary.mjs';
import {formatTopPostGapsPromptSection} from './top-posts-gaps.mjs';
import {formatVolume, normalizeKeyword} from './keyword-volume.mjs';
import {loadFilteredOldScQueries} from './old-sc-queries.mjs';
import {getPillar1ChannelKeywords} from '../pillar1-keywords.mjs';
import {buildNextReadPromptSection} from './next-read.mjs';
import {
  collectRecentUsedDrawerIds,
  loadDrawer,
  renderSelectedKnowledgePrompt,
  selectKnowledgeCards,
} from '../design-drawer.mjs';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROMPT_TEMPLATE_PATH = path.join(MODULE_DIR, 'prompts', 'tech-post.md');
const DEFAULT_TIMEOUT_MS = 1_200_000; // allow-literal: 글쓰기 한 편 최대 대기 시간(20분, 2026-11-27 실제 시험에서 10분 초과 2회. 스케줄러 한도 1시간 안)
const RECENT_POSTS_LIMIT = 20; // allow-literal: 프롬프트에 넣을 최근 발행 제목 최대 개수
const RECENT_BRIEFS_LIMIT = 5; // allow-literal: 프롬프트에 넣을 최근 그림 설계도 최대 개수(설계 C절)
// 2026-11-25 사용자 결정: 글 작성은 Opus로 고정(기본 모델이 바뀌어도 글 품질이 흔들리지 않게)
export const WRITER_MODEL = 'claude-opus-5-5';
export const GEMINI_FALLBACK_MODELS = ['gemini-4-neon-high', 'gemini-4-hydrogen-high'];
const CLAUDE_EXT_RE = /^anthropic\.claude-code-(\d+(?:\.\d+)*)(?:-|$)/;
const CLAUDE_LIMIT_RE = /usage_limit_reached|rate_limit_event|hit your weekly limit|hit your 5-hour limit|\brate_limit\b/i;
const GEMINI_RETRYABLE_RE = /\b503\b|\b429\b|UNAVAILABLE|RESOURCE_EXHAUSTED|quota|capacity|overloaded|rate.?limit|fetch failed/i;
const GEMINI_STDOUT_TAIL_MAX = 8192; // allow-literal: 오류 진단용 표준출력 꼬리 버퍼 상한

/** Claude 출력·오류 문구가 사용량 한도 도달인지 판정한다. */
export function isClaudeLimitError(text = '') {
  return CLAUDE_LIMIT_RE.test(String(text || ''));
}

/** Antigravity CLI(`agy.exe` / `agy`) 실행 파일 경로를 찾는다. */
export function resolveAgyExe({
  home = process.env.USERPROFILE || process.env.HOME || os.homedir(),
  exists = existsSync,
  pathEnv = process.env.PATH || '',
  platform = process.platform,
} = {}) {
  const binName = platform === 'win32' ? 'agy.exe' : 'agy';
  if (home) {
    const defaultPath = path.join(home, '.gemini', 'bin', binName);
    if (exists(defaultPath)) return defaultPath;
  }
  for (const dir of String(pathEnv).split(path.delimiter).filter(Boolean)) {
    const fullPath = path.join(dir, binName);
    if (exists(fullPath)) return fullPath;
  }
  return null;
}

/** Antigravity CLI(--settings) 안전선 설정을 만든다(셸·MCP·브라우저 실행 차단). */
export function buildAgySettings({allowWeb = true} = {}) {
  return {
    agentMode: 'accept-edits',
    toolPermission: 'request-review',
    allowNonWorkspaceAccess: false,
    permissions: {
      allow: allowWeb ? ['read_url(*)'] : [],
      deny: allowWeb
        ? ['command(*)', 'mcp(*)', 'execute_url(*)', 'download_url(*)']
        : ['command(*)', 'mcp(*)', 'read_url(*)', 'execute_url(*)', 'download_url(*)'],
    },
  };
}

function compareVersionsDesc(a, b) {
  const pa = a.version.split('.').map(Number);
  const pb = b.version.split('.').map(Number);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i += 1) {
    const diff = (pb[i] || 0) - (pa[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/** VS Code 확장 폴더에서 가장 높은 버전의 claude.exe를 찾고, 없으면 PATH에서 찾는다. */
export function resolveClaudeExe({
  home = process.env.USERPROFILE || process.env.HOME || os.homedir(),
  exists = existsSync,
  readdir = readdirSync,
  pathEnv = process.env.PATH || '',
} = {}) {
  const extRoot = path.join(home, '.vscode', 'extensions');
  try {
    const entries = readdir(extRoot);
    const candidates = [];
    for (const entry of entries) {
      const m = String(entry).match(CLAUDE_EXT_RE);
      if (!m) continue;
      const exePath = path.join(extRoot, entry, 'resources', 'native-binary', 'claude.exe');
      if (exists(exePath)) candidates.push({version: m[1], exePath});
    }
    candidates.sort(compareVersionsDesc);
    if (candidates.length > 0) return candidates[0].exePath;
  } catch {
    // 확장 폴더가 없으면 PATH 검색으로 넘어간다.
  }

  const exeNames = process.platform === 'win32' ? ['claude.exe', 'claude.cmd', 'claude'] : ['claude'];
  for (const dir of String(pathEnv).split(path.delimiter).filter(Boolean)) {
    for (const name of exeNames) {
      const fullPath = path.join(dir, name);
      if (exists(fullPath)) return fullPath;
    }
  }
  return null;
}

// 주 검색어 옆에 붙일 실측 검색량(keyword-volume.mjs가 대기열에 적은 값). 값이 없으면 아무것도 붙이지 않는다.
function targetVolumeNote(topic) {
  const v = topic?.searchVolume;
  if (!v || v.found === false || normalizeKeyword(v.keyword) !== normalizeKeyword(topic.targetKeyword)) return '';
  return ` (네이버 ${formatVolume(v)}, ${v.checkedAt || '날짜 미기록'} 조회)`;
}

/** 아직 공개 시각이 지나지 않은 미래 예약 글인지 판정한다(공개 전 404 내부 링크 방지, 2026-11-28). */
export function isPostLive(post, now = new Date()) {
  if (!post?.scheduledAt) return true;
  const scheduledMs = Date.parse(post.scheduledAt);
  if (Number.isNaN(scheduledMs)) return true;
  const nowMs = now instanceof Date ? now.getTime() : Number(now);
  return scheduledMs <= nowMs;
}

function tokenizeKeyword(text = '') {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9가-힣\s]/g, ' ')
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2);
}

async function readJsonSafe(filePath) {
  if (!existsSync(filePath)) return null;
  try {
    return JSON.parse(await readFile(filePath, 'utf8'));
  } catch {
    return null;
  }
}

const GENERIC_TOPIC_STOPWORDS = new Set([
  '설치', '방법', '공간', '확인', '이유', '조건', '차이', '주의', '비교', '오류',
  '안됨', '방지', '체크', '정리', '가이드', '최소', '필수', '여유', '사용', '해결',
  '순서', '카드', '영어', '발음', '규칙', '원리', '단어', '표현', '가지', '진짜', '연습', '훈련',
]);

// 다른 기기 키워드가 일반 단어('설치'·'방법') 하나로 섞여 들어오는 교차 오염을 막는다(2026-12-10 검수 수정).
const APPLIANCE_SUBJECT_GROUPS = [
  ['세탁기', '건조기'],
  ['냉장고', '김치냉장고'],
  ['식기세척기'],
  ['에어컨'],
  ['청소기'],
  ['에어프라이어'],
  ['케이스'],
  ['교통카드', '삼성페이', '애플페이', '맥세이프', '카드지갑', 'nfc'],
  ['보조배터리'],
  ['홈캠'],
  ['미러링', 'tv'],
];

function hasConflictingApplianceSubject(candidateText, topicText) {
  const candLow = String(candidateText || '').toLowerCase();
  const topicLow = String(topicText || '').toLowerCase();
  for (const group of APPLIANCE_SUBJECT_GROUPS) {
    const candHas = group.some((kw) => candLow.includes(kw));
    if (!candHas) continue;
    const topicHas = group.some((kw) => topicLow.includes(kw));
    if (!topicHas) return true;
  }
  return false;
}

async function readOldScMatchingQueries(projectDir, specificTokens, allTokens, mainNorm, topicText) {
  if (!allTokens.length) return [];
  const res = await loadFilteredOldScQueries({projectDir});
  if (res.missing || !Array.isArray(res.kept) || res.kept.length === 0) return [];
  const matches = [];
  for (const row of res.kept) {
    const q = String(row?.query || '').trim();
    if (!q || normalizeKeyword(q) === mainNorm) continue;
    if (hasConflictingApplianceSubject(q, topicText)) continue;
    const low = q.toLowerCase();
    const specHits = specificTokens.filter((t) => low.includes(t)).length;
    const allHits = allTokens.filter((t) => low.includes(t)).length;
    if (specificTokens.length > 0 ? specHits < 1 : allHits < 2) continue;
    matches.push({s: q, score: specHits * 200 + allHits * 30 + Math.min(80, Number(row.clicks || 0))});
  }
  return matches;
}

/**
 * 두 블로그(가전·영어) 공통 키워드·서브 롱테일 브리프를 이미 쌓인 로컬 데이터에서 조립한다(새 유료 도구 0).
 * - 가전: 대기열 주 검색어 + 기둥 1 가전블로그 연관어 + 네이버 계절 추세 + 옛 서치 콘솔 클릭어(금융·개발 잡음 필터 적용)
 * - 영어: 주 검색어 + 기둥 1 영어블로그 81묶음 + 11/28 영어 벤치마크 14편 + 유튜브 경쟁 154편 시청자 고민(entries)
 */
export async function buildBlogKeywordBrief({
  blog = 'tech',
  topic = {},
  projectDir = process.cwd(),
} = {}) {
  const isEnglish = blog === 'english';
  const mainKeyword = String(topic?.targetKeyword || topic?.searchQuery || topic?.title || '').trim();
  const mainNorm = normalizeKeyword(mainKeyword);
  const topicText = `${mainKeyword} ${topic?.title || ''} ${topic?.searchQuery || ''}`.trim();
  const tokens = [...new Set([
    ...tokenizeKeyword(mainKeyword),
    ...tokenizeKeyword(topic?.title || ''),
    ...tokenizeKeyword(topic?.searchQuery || ''),
  ])];
  const specificTokens = tokens.filter((t) => !GENERIC_TOPIC_STOPWORDS.has(t));

  const candidatePool = [];
  // 1) 기둥 1 키워드 씨앗·롱테일·연관어 (getPillar1ChannelKeywords 실제 구조: seeds[], longtails[])
  try {
    const p1 = getPillar1ChannelKeywords(projectDir, isEnglish ? '영어블로그' : '가전블로그');
    const seedItems = Array.isArray(p1?.seeds) ? p1.seeds : [];
    const allTerms = [
      ...(Array.isArray(p1?.longtails) ? p1.longtails.map((x) => (typeof x === 'string' ? x : x?.text)) : []),
      ...seedItems.flatMap((s) => {
        if (typeof s === 'string') return [s];
        return [
          s?.seed,
          ...(Array.isArray(s?.longtails) ? s.longtails.map((x) => (typeof x === 'string' ? x : x?.text)) : []),
          ...(Array.isArray(s?.naverRelatedTop) ? s.naverRelatedTop.map((x) => x?.keyword) : []),
        ];
      }),
    ].filter(Boolean);
    for (const raw of allTerms) {
      const s = String(raw).trim();
      if (!s) continue;
      if (!isEnglish && hasConflictingApplianceSubject(s, topicText)) continue;
      const low = s.toLowerCase();
      const specHits = specificTokens.filter((t) => low.includes(t)).length;
      const allHits = tokens.filter((t) => low.includes(t)).length;
      if (isEnglish) {
        if (allHits < 1) continue;
        candidatePool.push({s, score: specHits * 200 + allHits * 40});
      } else {
        if (specificTokens.length > 0 ? specHits < 1 : allHits < 2) continue;
        candidatePool.push({s, score: specHits * 200 + allHits * 35});
      }
    }
  } catch {
    // 기둥 1 파일 없으면 건너뜀
  }

  let seasonalNote = '';
  let audienceQuestions = [];
  let benchmarkNote = '';

  if (!isEnglish) {
    // 2) 네이버 계절 추세(0.00배 같은 무의미 수치는 제외)
    const trends = await readJsonSafe(path.join(projectDir, 'data', 'blog', 'naver-trends-cache.json'));
    const trendList = [...(trends?.topRising || []), ...(trends?.items || [])];
    const matchTrend = trendList.find((it) =>
      (topic?.topicId && it?.topicId === topic.topicId)
      || (mainNorm && normalizeKeyword(it?.targetKeyword) === mainNorm),
    );
    const lift = Number(matchTrend?.seasonalLift);
    if (matchTrend && Number.isFinite(lift) && lift > 0) {
      seasonalNote = `네이버 계절 추세 ${lift.toFixed(2)}배(${matchTrend.targetKeyword || mainKeyword})`;
    }
    // 3) 옛 서치 콘솔 클릭어(잡음 차단 후 기둥 1 후보와 단일 점수 순위로 통합)
    const oldMatches = await readOldScMatchingQueries(projectDir, specificTokens, tokens, mainNorm, topicText);
    candidatePool.push(...oldMatches);
  } else {
    // 2) 유튜브 경쟁 154편 시청자 고민(audience-needs.json 실제 키: entries[])
    const needs = await readJsonSafe(path.join(projectDir, 'data', 'youtube', 'competitor-hub-v2', 'audience-needs.json'));
    const candidates = [
      ...(Array.isArray(needs?.entries) ? needs.entries : []),
      ...(Array.isArray(needs?.topPainPoints) ? needs.topPainPoints : []),
      ...(Array.isArray(needs?.questions) ? needs.questions : []),
      ...(Array.isArray(needs?.items) ? needs.items : []),
    ];
    const qScored = [];
    for (const item of candidates) {
      const text = typeof item === 'string' ? item : (item?.question || item?.text || item?.pain || item?.summary || '');
      if (!text) continue;
      const low = text.toLowerCase();
      const specHits = specificTokens.filter((t) => low.includes(t)).length;
      const allHits = tokens.filter((t) => low.includes(t)).length;
      if (allHits < 1) continue;
      const occ = Number(item?.occurrences || 0);
      qScored.push({text: text.trim(), score: specHits * 200 + allHits * 30 + (Number.isFinite(occ) ? occ * 5 : 0)});
    }
    qScored.sort((a, b) => b.score - a.score);
    const seenQ = new Set();
    for (const x of qScored) {
      if (seenQ.has(x.text)) continue;
      seenQ.add(x.text);
      audienceQuestions.push(x.text);
      if (audienceQuestions.length >= 3) break;
    }
    // 3) 11/28 영어 벤치마크 14편 요약
    benchmarkNote = await formatEnglishBenchmarkPromptSection({projectDir});
  }

  candidatePool.sort((a, b) => b.score - a.score);
  const subPool = [];
  const seen = new Set(mainNorm ? [mainNorm] : []);
  for (const {s} of candidatePool) {
    const n = normalizeKeyword(s);
    if (!s || !n || seen.has(n) || s.length < 3 || s.length > 48) continue;
    seen.add(n);
    subPool.push(s);
    if (subPool.length >= 4) break;
  }

  return {
    blog: isEnglish ? 'english' : 'tech',
    mainKeyword,
    subLongtails: subPool,
    seasonalNote,
    audienceQuestions,
    benchmarkNote,
  };
}

/** buildBlogKeywordBrief 결과를 글쓰기 프롬프트 참고 블록으로 정리한다. */
export function formatKeywordBriefPromptSection(brief) {
  if (!brief || typeof brief !== 'object') return '';
  const hasSubs = Array.isArray(brief.subLongtails) && brief.subLongtails.length > 0;
  const hasQuestions = Array.isArray(brief.audienceQuestions) && brief.audienceQuestions.length > 0;
  if (!hasSubs && !brief.seasonalNote && !hasQuestions && !brief.benchmarkNote) return '';

  const lines = [
    `## 키워드·서브 롱테일 브리프 (${brief.blog === 'english' ? '영어 블로그' : '가전 블로그'} · 로컬 실측 데이터 연결)`,
    ...(brief.mainKeyword ? [`- 핵심 주 키워드: \`${brief.mainKeyword}\` (제목 앞 15자·첫 H2·첫 문단에 자연 배치)`] : []),
    ...(hasSubs ? [`- H2/H3 소제목용 서브 롱테일 후보(2~4개): ${brief.subLongtails.map((s) => `\`${s}\``).join(', ')}`] : []),
    ...(brief.seasonalNote ? [`- 계절 수요 참고: ${brief.seasonalNote}`] : []),
    ...(hasQuestions ? ['- 시청자 실제 막힘 질문:', ...brief.audienceQuestions.map((q) => `  - ${q}`)] : []),
    '- 억지 키워드 채우기 금지: 소제목과 본문 질문에 자연스럽게 녹는 것만 골라 쓴다.',
  ];
  if (brief.benchmarkNote) lines.push('', brief.benchmarkNote);
  return lines.join('\n');
}

/** 글쓰기 지침 + 주제 + 중복 방지용 기존 글 목록 + 저장 경로를 합친 프롬프트를 만든다. */
export async function buildWriterPrompt(
  topic,
  {
    posts = [],
    draftPath = `data/blog/drafts/${topic?.topicId || 'draft'}.json`,
    recentBriefs = [],
    now = new Date(),
    projectDir = process.cwd(),
    benchmarkSummary,
    topPostGapsSummary,
    stage = 'B2',
    drawer = null,
    nextRead = null,
  } = {},
) {
  const guide = await readFile(PROMPT_TEMPLATE_PATH, 'utf8');
  const benchmarkSection = typeof benchmarkSummary === 'string'
    ? benchmarkSummary
    : await formatBenchmarkPromptSection({projectDir});
  const topPostGapsSection = typeof topPostGapsSummary === 'string'
    ? topPostGapsSummary
    : await formatTopPostGapsPromptSection({projectDir, topicId: topic?.topicId, targetKeyword: topic?.targetKeyword});
  const keywordBriefSection = formatKeywordBriefPromptSection(
    await buildBlogKeywordBrief({blog: 'tech', topic, projectDir}),
  );
  const recentTitles = (posts || [])
    .slice(-RECENT_POSTS_LIMIT)
    .map((p) => `- [${p.topicId}] ${p.title}`)
    .join('\n');

  const recentHeroLines = (Array.isArray(recentBriefs) ? recentBriefs : [])
    .filter((b) => b && typeof b === 'object')
    .slice(-RECENT_BRIEFS_LIMIT)
    .map((b) => `- moment: ${b.moment ?? ''} / angle: ${b.angle ?? ''} / light: ${b.light ?? ''} / lens: ${b.lens ?? ''} / medium: ${b.medium ?? ''}`)
    .join('\n');

  // 같은 갈래로 이미 공개된 글만 본문 링크 후보에 넣는다(미공개 미래 예약 글은 404 방지, 2026-11-28).
  const sameClusterLines = topic?.cluster
    ? (posts || [])
      .filter((p) => p?.cluster === topic.cluster && p?.url && p?.topicId !== topic.topicId && isPostLive(p, now))
      .slice(-RECENT_POSTS_LIMIT)
      .map((p) => `- ${p.title} | ${p.url}${p.description ? ` | ${p.description}` : ''}`)
      .join('\n')
    : '';

  const sourceHints = Array.isArray(topic?.sourceHints) && topic.sourceHints.length
    ? topic.sourceHints.join(', ')
    : '(직접 공식 지원 페이지 검색)';

  const drawerData = drawer || loadDrawer(projectDir);
  let drawerSection = '';
  if (drawer !== null || (drawerData?.items || []).length > 0) {
    const {ids: recentUsedIds} = collectRecentUsedDrawerIds(posts);
    const selection = selectKnowledgeCards(drawerData, {stage, recentUsedIds, limit: 3});
    drawerSection = [
      '',
      renderSelectedKnowledgePrompt(selection, {stage}),
      '- 위 카드 중 실제로 쓴 것만 JSON에 `knowledgeCardRefs: [{id, whereWhy}]`로 남기고, 맞는 카드가 없으면 `knowledgeNoneReason`에 이유를 적는다(억지 적용 금지).',
    ].join('\n');
  }

  return [
    guide.trim(),
    '',
    '---',
    '## 이번 글 작업 정보',
    `- topicId: ${topic?.topicId || ''}`,
    `- 제목 방향(title): ${topic?.title || ''}`,
    `- 글 종류(kind): ${topic?.kind || 'fix'}`,
    `- 검색어(searchQuery): ${topic?.searchQuery || ''}`,
    ...(topic?.targetKeyword
      ? [`- 주 검색어(targetKeyword, 지침 1절 6항): ${topic.targetKeyword}${targetVolumeNote(topic)}`]
      : []),
    `- 참고 출처 힌트(sourceHints): ${sourceHints}`,
    `- 물건 힌트(productHint): ${topic?.productHint ?? '없음(글에 도움이 되는 물건을 직접 찾아 product를 채운다)'}`,
    `- 저장할 초안 파일 경로(draftPath): ${draftPath}`,
    '',
    '## 중요 주의사항',
    `- 대가 문구("${DISCLOSURE}")와 쿠팡 제휴 링크는 프로그램이 자동 삽입하므로 bodyHtml에 절대 직접 쓰지 않는다.`,
    `- 반드시 Write 도구를 사용해 정확히 "${draftPath}" 경로에 순수 JSON만 저장한다.`,
    '',
    '## 이미 올린 글 목록 (중복 주제·각도 피하기)',
    recentTitles || '(아직 올린 글 없음)',
    '',
    `## 같은 갈래로 이미 올린 글 (본문 링크 후보, 지침 6절)${topic?.cluster ? ` — 갈래: ${topic.cluster}` : ''}`,
    sameClusterLines || '(없음 — 이번 글에는 다른 글 링크를 넣지 않는다)',
    ...(benchmarkSection ? ['', benchmarkSection] : []),
    ...(topPostGapsSection ? ['', topPostGapsSection] : []),
    ...(keywordBriefSection ? ['', keywordBriefSection] : []),
    ...(recentHeroLines
      ? [
        '',
        '## 최근 대표 그림 설계도 (겹치지 않게)',
        recentHeroLines,
        '이 구도·빛·렌즈·화풍과 겹치지 않게 이번 글의 heroImage를 새로 정한다.',
      ]
      : []),
    ...(drawerSection ? [drawerSection] : []),
    // 이어 읽기 후보가 있을 때만 덧붙인다(없으면 예전과 똑같은 프롬프트, 2026-12-12 묶음 2).
    ...(nextRead?.candidates?.length ? ['', buildNextReadPromptSection(nextRead)] : []),
  ].join('\n');
}

/** Antigravity CLI(`agy.exe`)를 --settings 안전선으로 실행해 상위 모델 체인을 순차 시도한다. */
export async function runGeminiCli({
  entry,
  models = GEMINI_FALLBACK_MODELS,
  prompt,
  cwd,
  allowWeb = true,
  expectedFilePath,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  logPath,
  spawnImpl = spawn,
  toolMappingHint = '',
} = {}) {
  const agyExe = typeof entry === 'string' ? entry : entry?.cmd;
  if (!agyExe) {
    return {ok: false, error: 'agy 실행 파일을 찾을 수 없습니다.'};
  }
  const settingsDir = await mkdtemp(path.join(os.tmpdir(), 'blog-agy-settings-'));
  const settingsPath = path.join(settingsDir, 'settings.json');
  await writeFile(settingsPath, JSON.stringify(buildAgySettings({allowWeb}), null, 2) + '\n', 'utf8');

  const fullPrompt = `${String(prompt || '')}${toolMappingHint || ''}`;
  const modelList = (Array.isArray(models) && models.length ? models : GEMINI_FALLBACK_MODELS);
  let lastError = 'agy 실행에 실패했습니다.';

  try {
    for (const model of modelList) {
      const args = [
        '--model', model,
        '--mode', 'accept-edits',
        '--disable-slash-commands',
        '--settings', settingsPath,
        '--output-format', logPath ? 'stream-json' : 'json',
        '-p', fullPrompt,
      ];
      const attempt = await new Promise((resolve) => {
        let settled = false;
        let timedOut = false;
        let stderr = '';
        let stdoutTail = '';
        let logStream = null;
        if (logPath) {
          try {
            logStream = createWriteStream(logPath, {flags: 'a'});
            logStream.on('error', () => { logStream = null; });
          } catch { logStream = null; }
        }
        const child = spawnImpl(agyExe, args, {
          cwd,
          stdio: ['ignore', 'pipe', 'pipe'],
          windowsHide: true,
        });
        const finish = (res) => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          try { logStream?.end(); } catch { /* ignore */ }
          resolve(res);
        };
        const timer = setTimeout(() => {
          timedOut = true;
          try { child.kill('SIGTERM'); } catch { /* ignore */ }
          finish({ok: false, retryable: true, error: `agy(${model}) 제한 시간(${timeoutMs}ms) 초과`});
        }, timeoutMs);

        child.stdout?.on?.('data', (chunk) => {
          const text = String(chunk);
          logStream?.write(text);
          stdoutTail = (stdoutTail + text).slice(-GEMINI_STDOUT_TAIL_MAX);
        });
        child.stderr?.on?.('data', (chunk) => {
          const text = String(chunk);
          logStream?.write(text);
          stderr += text;
        });
        child.on('error', (err) => {
          finish({ok: false, retryable: false, error: `agy(${model}) 실행 오류: ${err.message}`});
        });
        const onDone = (code) => {
          if (timedOut) return;
          if (code !== 0) {
            const detail = stderr.trim() || stdoutTail.trim();
            const retryable = GEMINI_RETRYABLE_RE.test(detail);
            finish({ok: false, retryable, error: `agy(${model}) 종료 코드 ${code}${detail ? `: ${detail.slice(-300)}` : ''}`});
            return;
          }
          finish({ok: true, model, stdout: stdoutTail, stderr});
        };
        child.on('close', onDone);
        child.on('exit', (code) => {
          queueMicrotask(() => onDone(code));
        });
      });

      if (attempt.ok) {
        if (expectedFilePath && !existsSync(expectedFilePath)) {
          const baseName = path.basename(expectedFilePath);
          const nestedCandidates = [
            path.join(cwd, 'data', 'blog', 'drafts', baseName),
            path.join(cwd, baseName),
          ];
          for (const cand of nestedCandidates) {
            if (cand !== expectedFilePath && existsSync(cand)) {
              await mkdir(path.dirname(expectedFilePath), {recursive: true});
              await rename(cand, expectedFilePath);
              break;
            }
          }
        }
        if (expectedFilePath && !existsSync(expectedFilePath)) {
          lastError = `agy(${model}) 실행은 끝났으나 결과 파일(${path.basename(expectedFilePath)})이 저장되지 않았습니다.`;
          continue;
        }
        return {ok: true, model, stdout: attempt.stdout, stderr: attempt.stderr};
      }
      lastError = attempt.error;
      if (!attempt.retryable) break;
    }
    return {ok: false, error: lastError};
  } finally {
    await rm(settingsDir, {recursive: true, force: true});
  }
}

/** Claude Code CLI를 비대화형·도구 제한 모드로 실행해 draftPath 초안 JSON을 읽고, 한도 도달 시 Gemini로 대체한다. */
export async function runWriter({
  exe,
  prompt,
  draftPath,
  timeoutMs = DEFAULT_TIMEOUT_MS,
  spawnImpl = spawn,
  cwd = process.cwd(),
  logPath, // 주면 글쓰기 과정(stream-json)을 이 파일에 남기고, 시간 초과 때 마지막 도구 호출을 이유에 적는다(2026-11-27: 실패 원인이 안 남았음)
  geminiFallback = true,
  resolveGemini = resolveAgyExe,
  geminiModels = GEMINI_FALLBACK_MODELS,
} = {}) {
  if (!draftPath) {
    return {ok: false, error: 'draftPath가 필요합니다.'};
  }

  const draftDir = path.dirname(draftPath);
  await mkdir(draftDir, {recursive: true});
  await rm(draftPath, {force: true});

  let provider = 'claude';
  let usedModel = WRITER_MODEL;
  let claudeError = !exe ? 'claude 실행 파일을 찾을 수 없습니다.' : '';

  if (exe) {
    const args = [
      '-p',
      '--model', WRITER_MODEL,
      '--restricted',
      '--tools', 'WebSearch,WebFetch,Write',
      '--allowedTools', 'WebSearch,WebFetch,Write',
      '--permission-mode', 'dontAsk',
      '--permission-prompts', 'none',
      ...(logPath ? ['--output-format', 'stream-json', '--verbose'] : ['--output-format', 'json']),
      '--no-session-persistence',
      '--strict-mcp-config',
      prompt,
    ];

    const execResult = await new Promise((resolve) => {
      let settled = false;
      let timedOut = false;
      let stderr = '';
      let stdoutTail = '';
      const child = spawnImpl(exe, args, {
        cwd: draftDir, // 작업 폴더를 초안 폴더로 해 두면 --restricted가 그 밖의 쓰기를 막는다(2026-11-26 시험)
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      });
      let logStream = null;
      let lastTool = '';
      if (logPath) {
        try {
          logStream = createWriteStream(logPath, {flags: 'a'});
          logStream.on('error', () => { logStream = null; });
        } catch { logStream = null; }
      }
      let buf = '';
      child.stdout?.on?.('data', (chunk) => {
        const text = String(chunk);
        logStream?.write(text);
        stdoutTail = (stdoutTail + text).slice(-GEMINI_STDOUT_TAIL_MAX);
        if (logPath) {
          buf += text;
          const lines = buf.split(/\r?\n/);
          buf = lines.pop();
          for (const line of lines) {
            try {
              const ev = JSON.parse(line);
              for (const c of ev?.message?.content || []) {
                if (c?.type === 'tool_use') lastTool = `${c.name} ${JSON.stringify(c.input || {}).slice(0, 160)}`; // allow-literal: 이유 줄 길이 제한
              }
            } catch { /* 줄이 잘렸거나 JSON이 아님 */ }
          }
        }
      });

      const finish = (outcome) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try { logStream?.end(); } catch { /* ignore */ }
        resolve(outcome);
      };

      const timer = setTimeout(() => {
        timedOut = true;
        try { child.kill('SIGTERM'); } catch { /* ignore */ }
        finish({ok: false, error: `글쓰기 제한 시간(${timeoutMs}ms)을 초과했습니다.${lastTool ? ` 마지막 작업: ${lastTool}` : ''}`});
      }, timeoutMs);

      child.stderr?.on?.('data', (chunk) => { stderr += String(chunk); });
      child.on('error', (err) => {
        finish({ok: false, error: `실행 오류: ${err.message}`});
      });

      const onDone = (code) => {
        if (timedOut) return;
        if (code !== 0) {
          const detail = stderr.trim() || stdoutTail.trim();
          finish({ok: false, error: `claude 종료 코드 ${code}${detail ? `: ${detail.slice(-400)}` : ''}`});
          return;
        }
        finish({ok: true});
      };

      child.on('close', onDone);
      child.on('exit', (code) => {
        queueMicrotask(() => onDone(code));
      });
    });

    if (!execResult.ok) {
      claudeError = execResult.error;
    }
  }

  if (claudeError) {
    const canFallback = geminiFallback !== false && (!exe || isClaudeLimitError(claudeError));
    if (!canFallback) {
      return {ok: false, error: claudeError};
    }
    const gemEntry = resolveGemini();
    if (!gemEntry) {
      return {ok: false, error: claudeError};
    }
    const baseName = path.basename(draftPath);
    const toolMappingHint = `\n\n참고(제미나이 대체 실행): 웹 검색·공식 페이지 확인 후, 현재 작업 폴더 안에 파일명 "${baseName}"으로 순수 JSON만 저장하라.`;
    const gemRes = await runGeminiCli({
      entry: gemEntry,
      models: geminiModels,
      prompt,
      cwd: draftDir,
      allowWeb: true,
      expectedFilePath: draftPath,
      timeoutMs,
      logPath,
      spawnImpl,
      toolMappingHint,
    });
    if (!gemRes.ok) {
      return {ok: false, error: `${claudeError} / Gemini 대체 실패: ${gemRes.error}`};
    }
    provider = 'gemini';
    usedModel = gemRes.model;
  }

  let raw;
  try {
    raw = await readFile(draftPath, 'utf8');
  } catch (err) {
    return {ok: false, error: `초안 파일을 읽지 못했습니다(${err.code || err.message}).`};
  }

  let draft;
  try {
    draft = JSON.parse(raw);
  } catch {
    return {ok: false, error: '초안 파일이 올바른 JSON 형식이 아닙니다.'};
  }

  if (!draft || typeof draft !== 'object' || Array.isArray(draft)) {
    return {ok: false, error: '초안 JSON 루트가 객체가 아닙니다.'};
  }

  return {ok: true, draft, provider, model: usedModel};
}
