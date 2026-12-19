// 두 AI(클로드·제미나이) 대화 기록에서 부름 수·대화 크기·가중 토큰·도구 비율을 뽑아 비교한다 (2026-12-17 토큰 절약 2-5).
// 왜: 묶음 1~3으로 고친 효과를 1주 뒤 같은 잣대로 대조하려면 분석기와 기준값 저장 형식이 저장소에 남아야 한다.
//   node scripts/ai-usage.mjs [--days=7 | --from=YYYY-MM-DD --to=YYYY-MM-DD] [--json] [--save] [--compare=<파일>]
//   [--claude-dir=<폴더>] [--gemini-home=<폴더>]
// 읽기 전용: 대화 기록·제미나이 DB를 쓰거나 지우지 않고 외부로도 보내지 않는다(--save 때만 data/ai-usage/에 쓴다).
import {closeSync, existsSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, statSync, writeFileSync} from 'node:fs';
import {homedir, hostname} from 'node:os';
import {basename, dirname, isAbsolute, join, relative, resolve} from 'node:path';
import {StringDecoder} from 'node:string_decoder';
import {fileURLToPath} from 'node:url';
import {readGeminiContextSeries, readGeminiConversationTimes} from './gemini-context.mjs';
import {GEMINI_BRAIN_ROOTS} from './model-stamp.mjs';

const REPO_DIR = dirname(dirname(fileURLToPath(import.meta.url)));
const KST_OFFSET_MS = 9 * 3600 * 1000; // allow-literal: 한국 표준시(UTC+9)
const DAY_MS = 24 * 3600 * 1000; // allow-literal: 하루 밀리초
const OVER_200K = 200000; // allow-literal: 20만 토큰 기준선
const DEFAULT_DAYS = 7; // allow-literal: 기본 분석 기간(오늘 포함 7일)
const READ_CHUNK_BYTES = 64 * 1024; // allow-literal: 대용량 jsonl 줄 단위 읽기 버퍼
const RECORD_KINDS = new Set(['memo', 'split', 'route', 'workflow-map', 'note']);
const SCRIPT_TO_RECORD = {
  'work-memo': 'memo',
  'ai-split': 'split',
  'route-slip': 'route',
  'workflow-map': 'workflow-map',
  'work-note': 'note',
};

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const nonNegNum = (v) => (isNum(v) && v >= 0 ? v : 0);

function parseMs(value) {
  if (value == null || value === '') return null;
  if (value instanceof Date) {
    const t = value.getTime();
    return Number.isFinite(t) ? t : null;
  }
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  const t = Date.parse(String(value));
  return Number.isFinite(t) ? t : null;
}

export function projectSlug(dir) {
  return String(dir ?? '')
    .replace(/^([A-Za-z]):/, (_, d) => `${d.toLowerCase()}:`)
    .replace(/[^A-Za-z0-9]/g, '-');
}

export function kstDate(msOrIso) {
  const ms = parseMs(msOrIso);
  if (ms === null) return null;
  return new Date(ms + KST_OFFSET_MS).toISOString().slice(0, 10);
}

function kstHm(msOrIso) {
  const ms = parseMs(msOrIso);
  if (ms === null) return null;
  const iso = new Date(ms + KST_OFFSET_MS).toISOString();
  return `${iso.slice(5, 10)} ${iso.slice(11, 16)}`;
}

function isValidYmd(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const t = Date.parse(`${s}T00:00:00Z`);
  return Number.isFinite(t) && new Date(t).toISOString().slice(0, 10) === s;
}

function shiftYmd(ymd, deltaDays) {
  const t = Date.parse(`${ymd}T00:00:00Z`);
  return new Date(t + deltaDays * DAY_MS).toISOString().slice(0, 10);
}

function kstDayStartMs(ymd) {
  return Date.parse(`${ymd}T00:00:00+09:00`);
}

export function classifyShell(command) {
  if (typeof command !== 'string' || !command.trim()) return 'other';
  const npmRun = /\bnpm\s+(?:(?:-s|--silent)\s+)*run\s+(?:-{1,2}(?!-)[\w][\w-]*(?:=[^\s]+)?\s+)*(memo|split|route|workflow-map|note)(?![\w-])/.exec(command);
  if (npmRun) return npmRun[1];
  // node로 돌린 것만 센다 — grep·cat·sed로 그 파일을 읽기만 한 명령까지 세면 12/17 첫 셈(39%)처럼 부풀려진다
  const scriptRun = /\bnode\s+["']?(?:[^\s"']*[\\/])?scripts[\\/](work-memo|ai-split|route-slip|workflow-map|work-note)\.mjs(?![\w-])/.exec(command);
  if (scriptRun) return SCRIPT_TO_RECORD[scriptRun[1]];
  if (/\bgit\s/.test(command)) return 'git';
  if (/\b(?:npm\s+test|node\s+--test)(?![\w-])/.test(command)) return 'test';
  return 'other';
}

function forEachLineSync(filePath, onLine) {
  const fd = openSync(filePath, 'r');
  const buf = Buffer.allocUnsafe(READ_CHUNK_BYTES);
  const decoder = new StringDecoder('utf8');
  let leftover = '';
  try {
    while (true) {
      const n = readSync(fd, buf, 0, buf.length, null);
      if (n === 0) break;
      leftover += decoder.write(buf.subarray(0, n));
      let start = 0;
      while (true) {
        const nl = leftover.indexOf('\n', start);
        if (nl === -1) break;
        const line = leftover.slice(start, nl).replace(/\r$/, '');
        if (line.trim()) onLine(line);
        start = nl + 1;
      }
      if (start > 0) leftover = leftover.slice(start);
    }
    leftover += decoder.end();
    const tail = leftover.replace(/\r$/, '');
    if (tail.trim()) onLine(tail);
  } finally {
    closeSync(fd);
  }
}

function listFilesRecursive(dir, ext) {
  const out = [];
  const walk = (cur) => {
    let entries;
    try {
      entries = readdirSync(cur, {withFileTypes: true});
    } catch {
      return;
    }
    for (const ent of entries) {
      const full = join(cur, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (ent.isFile() && ent.name.endsWith(ext)) out.push(full);
    }
  };
  walk(dir);
  return out;
}

function medianOf(nums) {
  if (!nums.length) return null;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function meanOf(nums) {
  if (!nums.length) return null;
  return nums.reduce((a, b) => a + b, 0) / nums.length;
}

function minOf(nums) {
  if (!nums.length) return null;
  return nums.reduce((a, b) => (b < a ? b : a), nums[0]);
}

function maxOf(nums) {
  if (!nums.length) return null;
  return nums.reduce((a, b) => (b > a ? b : a), nums[0]);
}

function sortByDay(map) {
  const out = {};
  for (const key of Object.keys(map).sort()) out[key] = map[key];
  return out;
}

function defaultClaudeDir(projectDir) {
  const base = join(homedir(), '.claude', 'projects');
  const slug = projectSlug(projectDir);
  const exact = join(base, slug);
  if (existsSync(exact)) return exact;
  try {
    const match = readdirSync(base).find((d) => d.toLowerCase() === slug.toLowerCase());
    if (match) return join(base, match);
  } catch { /* 폴더 없으면 그대로 exact 반환 */ }
  return exact;
}

export function analyzeClaude({dir, from, to} = {}) {
  if (!dir || !existsSync(dir)) return null;
  const toDay = to ?? kstDate(Date.now());
  const fromDay = from ?? shiftYmd(toDay, -(DEFAULT_DAYS - 1));
  const fromStartMs = kstDayStartMs(fromDay);
  const files = listFilesRecursive(dir, '.jsonl');
  if (!files.length) return null;

  let calls = 0;
  let mainSessions = 0;
  let subSessions = 0;
  const models = {};
  const tokens = {input: 0, cacheWrite: 0, cacheWrite1h: 0, cacheRead: 0, output: 0};
  let weighted = 0;
  let over200kCalls = 0;
  let over200kCacheRead = 0;
  let compacts = 0;
  let toolsTotal = 0;
  let toolsRecord = 0;
  const toolsByKind = {};
  const byDay = {};
  const mainSessionCallCounts = [];
  const firstCtxValues = [];
  const maxCtxValues = [];
  const mainSessionStats = [];

  // 이어 하기·갈래 대화 파일은 앞 대화의 답을 같은 id로 복사해 둔다(12/10~16 실측 2,587줄 중 472줄) — 만든 순서대로 읽고 id는 전체에서 한 번만 센다
  const entries = [];
  for (const filePath of files) {
    try {
      const st = statSync(filePath);
      if (st.mtimeMs >= fromStartMs) entries.push({filePath, born: st.birthtimeMs > 0 ? st.birthtimeMs : st.mtimeMs});
    } catch { /* 못 읽는 파일은 건너뜀 */ }
  }
  entries.sort((a, b) => a.born - b.born || a.filePath.localeCompare(b.filePath));
  const seenMsgIds = new Set();
  const seenToolIds = new Set();
  for (const {filePath} of entries) {
    const rel = relative(dir, filePath);
    const isSub = /(?:^|[\\/])subagents[\\/]/.test(rel);
    let firstCall = null;
    let sessCalls = 0;
    let sessWeighted = 0;
    let sessMaxCtx = 0;
    let sessFirstInPeriodMs = null;

    try {
      forEachLineSync(filePath, (raw) => {
        let entry;
        try {
          entry = JSON.parse(raw);
        } catch {
          return;
        }
        if (!entry || typeof entry !== 'object') return;
        const day = kstDate(entry.timestamp);
        const inRange = Boolean(day && day >= fromDay && day <= toDay);

        if (entry.type === 'system' && entry.subtype === 'compact_boundary') {
          if (inRange) compacts++;
          return;
        }
        if (entry.type !== 'assistant') return;

        const content = entry.message?.content;
        if (inRange && Array.isArray(content)) {
          for (const block of content) {
            if (!block || block.type !== 'tool_use') continue;
            const tid = typeof block.id === 'string' && block.id ? block.id : null;
            if (tid) {
              if (seenToolIds.has(tid)) continue;
              seenToolIds.add(tid);
            }
            const toolName = typeof block.name === 'string' && block.name ? block.name : 'unknown';
            const kind = (toolName === 'Bash' || toolName === 'PowerShell')
              ? classifyShell(block.input?.command)
              : toolName;
            toolsTotal++;
            if (RECORD_KINDS.has(kind)) toolsRecord++;
            toolsByKind[kind] = (toolsByKind[kind] ?? 0) + 1;
          }
        }

        const u = entry.message?.usage;
        if (!u || typeof u !== 'object') return;
        const input = nonNegNum(u.input_tokens);
        const cacheWrite = nonNegNum(u.cache_creation_input_tokens);
        const cacheRead = nonNegNum(u.cache_read_input_tokens);
        const output = nonNegNum(u.output_tokens);
        if (input + cacheWrite + cacheRead + output === 0) return;

        const msgId = typeof entry.message?.id === 'string' && entry.message.id ? entry.message.id : null;
        const ctx = input + cacheWrite + cacheRead;
        const tsMs = parseMs(entry.timestamp);
        // 첫 답이 다른 파일에서 복사된 것이면 새 대화가 아니다 → firstCtx에서 뺀다
        if (firstCall === null) firstCall = {day, ctx, ms: tsMs, copied: Boolean(msgId && seenMsgIds.has(msgId))};
        if (msgId) {
          if (seenMsgIds.has(msgId)) return;
          seenMsgIds.add(msgId);
        }
        if (!inRange) return;

        const cacheWrite1h = Math.min(nonNegNum(u.cache_creation?.ephemeral_1h_input_tokens), cacheWrite);
        const callWeighted = input + (cacheWrite - cacheWrite1h) * 1.25 + cacheWrite1h * 2 + cacheRead * 0.1 + output * 5;

        calls++;
        tokens.input += input;
        tokens.cacheWrite += cacheWrite;
        tokens.cacheWrite1h += cacheWrite1h;
        tokens.cacheRead += cacheRead;
        tokens.output += output;
        weighted += callWeighted;

        const model = typeof entry.message?.model === 'string' && entry.message.model ? entry.message.model : 'unknown';
        models[model] = (models[model] ?? 0) + 1;

        if (ctx > OVER_200K) {
          over200kCalls++;
          over200kCacheRead += cacheRead;
        }

        const bucket = (byDay[day] ??= {calls: 0, weighted: 0});
        bucket.calls++;
        bucket.weighted += callWeighted;

        sessCalls++;
        sessWeighted += callWeighted;
        if (ctx > sessMaxCtx) sessMaxCtx = ctx;
        if (sessFirstInPeriodMs === null && tsMs !== null) sessFirstInPeriodMs = tsMs;
      });
    } catch {
      continue;
    }

    if (sessCalls > 0) {
      if (isSub) {
        subSessions++;
      } else {
        mainSessions++;
        mainSessionCallCounts.push(sessCalls);
        maxCtxValues.push(sessMaxCtx);
        if (firstCall && !firstCall.copied && firstCall.day && firstCall.day >= fromDay && firstCall.day <= toDay) {
          firstCtxValues.push(firstCall.ctx);
        }
        mainSessionStats.push({
          id: basename(filePath, '.jsonl').slice(0, 8),
          start: kstHm(firstCall?.ms ?? sessFirstInPeriodMs),
          calls: sessCalls,
          maxCtx: sessMaxCtx,
          weighted: sessWeighted,
        });
      }
    }
  }

  if (calls === 0 && compacts === 0 && toolsTotal === 0) return null;

  const topSessions = [...mainSessionStats]
    .sort((a, b) => (b.weighted - a.weighted) || a.id.localeCompare(b.id))
    .slice(0, 5)
    .map((s) => ({
      id: s.id,
      start: s.start,
      calls: s.calls,
      maxCtx: s.maxCtx,
      weightedShare: weighted > 0 ? s.weighted / weighted : null,
    }));

  return {
    calls,
    mainSessions,
    subSessions,
    models,
    tokens,
    weighted,
    rereadShare: weighted > 0 ? (tokens.cacheRead * 0.1) / weighted : null,
    over200k: {
      calls: over200kCalls,
      callShare: calls > 0 ? over200kCalls / calls : null,
      rereadShare: tokens.cacheRead > 0 ? over200kCacheRead / tokens.cacheRead : null,
    },
    callsPerMainSession: {
      median: medianOf(mainSessionCallCounts),
      mean: meanOf(mainSessionCallCounts),
    },
    firstCtx: {
      min: minOf(firstCtxValues),
      median: medianOf(firstCtxValues),
      max: maxOf(firstCtxValues),
    },
    maxCtx: {
      median: medianOf(maxCtxValues),
      max: maxOf(maxCtxValues),
    },
    compacts,
    tools: {
      total: toolsTotal,
      record: toolsRecord,
      recordShare: toolsTotal > 0 ? toolsRecord / toolsTotal : null,
      byKind: toolsByKind,
    },
    byDay: sortByDay(byDay),
    topSessions,
  };
}

export function analyzeGemini({homeDir = homedir(), from, to} = {}) {
  const toDay = to ?? kstDate(Date.now());
  const fromDay = from ?? shiftYmd(toDay, -(DEFAULT_DAYS - 1));
  const fromStartMs = kstDayStartMs(fromDay);
  const out = {};

  for (const root of GEMINI_BRAIN_ROOTS) {
    const convDir = join(homeDir, '.gemini', root, 'conversations');
    if (!existsSync(convDir)) {
      out[root] = null;
      continue;
    }
    let names;
    try {
      names = readdirSync(convDir).filter((n) => n.endsWith('.db'));
    } catch {
      out[root] = null;
      continue;
    }

    let conversations = 0;
    let calls = 0;
    let ctxSum = 0;
    let over200kCalls = 0;
    const convCallCounts = [];
    const convFirstCtxs = [];
    const convMaxCtxs = [];
    const convCtxSums = [];
    const byDay = {};

    for (const name of names) {
      const dbPath = join(convDir, name);
      let st;
      try {
        st = statSync(dbPath);
      } catch {
        continue;
      }
      if (!st.isFile() || st.mtimeMs < fromStartMs) continue;

      const times = readGeminiConversationTimes(dbPath);
      const startMs = times?.start ?? (isNum(st.birthtimeMs) && st.birthtimeMs > 0 ? st.birthtimeMs : st.mtimeMs);
      const day = kstDate(startMs);
      if (!day || day < fromDay || day > toDay) continue;

      const series = readGeminiContextSeries(dbPath);
      if (series.length === 0) continue;

      const convCalls = series.length;
      const convCtxSum = series.reduce((a, b) => a + b.tokens, 0);
      const convFirst = series[0].tokens;
      const convMax = series.reduce((a, b) => (b.tokens > a ? b.tokens : a), series[0].tokens);
      const convOver = series.filter((s) => s.tokens > OVER_200K).length;

      conversations++;
      calls += convCalls;
      ctxSum += convCtxSum;
      over200kCalls += convOver;
      convCallCounts.push(convCalls);
      convFirstCtxs.push(convFirst);
      convMaxCtxs.push(convMax);
      convCtxSums.push(convCtxSum);

      const bucket = (byDay[day] ??= {calls: 0, ctxSum: 0});
      bucket.calls += convCalls;
      bucket.ctxSum += convCtxSum;
    }

    if (conversations === 0) {
      out[root] = null;
      continue;
    }

    const sortedSums = [...convCtxSums].sort((a, b) => b - a);
    const top2Sum = sortedSums.slice(0, 2).reduce((a, b) => a + b, 0);

    out[root] = {
      conversations,
      calls,
      ctxSum,
      callsPerConversation: {
        median: medianOf(convCallCounts),
        mean: meanOf(convCallCounts),
      },
      firstCtx: {
        median: medianOf(convFirstCtxs),
      },
      maxCtx: {
        median: medianOf(convMaxCtxs),
        max: maxOf(convMaxCtxs),
      },
      over200k: {
        calls: over200kCalls,
        callShare: calls > 0 ? over200kCalls / calls : null,
      },
      top2Share: ctxSum > 0 ? top2Sum / ctxSum : null,
      byDay: sortByDay(byDay),
    };
  }

  return out;
}

function trimDecimal(s) {
  return s.replace(/\.0+$/, '');
}

function fmtNum(v) {
  if (!isNum(v)) return '모름';
  const abs = Math.abs(v);
  if (abs >= 1_000_000) return `${trimDecimal((v / 1_000_000).toFixed(1))}백만`;
  if (abs >= 10_000) return `${trimDecimal((v / 10_000).toFixed(1))}만`;
  if (Number.isInteger(v)) return v.toLocaleString('en-US');
  return trimDecimal(v.toFixed(1));
}

function fmtPct(v) {
  if (!isNum(v)) return '모름';
  return `${Math.round(v * 100)}%`;
}

function compareLine(label, beforeVal, afterVal, kind) {
  const bOk = isNum(beforeVal);
  const aOk = isNum(afterVal);
  const fmt = kind === 'ratio' ? fmtPct : fmtNum;
  const bStr = bOk ? fmt(beforeVal) : '모름';
  const aStr = aOk ? fmt(afterVal) : '모름';
  let delta = '';
  if (bOk && aOk) {
    if (kind === 'ratio') {
      const pp = Math.round((afterVal - beforeVal) * 100);
      delta = ` (${pp >= 0 ? '+' : ''}${pp}%p)`;
    } else if (beforeVal === 0) {
      delta = afterVal === 0 ? ' (0%)' : ' (-)';
    } else {
      const pct = Math.round(((afterVal - beforeVal) / beforeVal) * 100);
      delta = ` (${pct >= 0 ? '+' : ''}${pct}%)`;
    }
  }
  return `${label}: ${bStr} → ${aStr}${delta}`;
}

export function compareUsage(before, after) {
  const lines = [];
  if (before?.pc && after?.pc && before.pc !== after.pc) {
    lines.push(`⚠️ PC 이름이 다릅니다 (${before.pc} → ${after.pc}) — 대화 기록은 PC마다 따로 있어 비교가 맞지 않을 수 있습니다.`);
  }
  const bc = before?.claude ?? null;
  const ac = after?.claude ?? null;
  lines.push(compareLine('클로드 · 부름 수', bc?.calls, ac?.calls, 'num'));
  lines.push(compareLine('클로드 · 가중 토큰', bc?.weighted, ac?.weighted, 'num'));
  lines.push(compareLine('클로드 · 다시 읽기 몫', bc?.rereadShare, ac?.rereadShare, 'ratio'));
  lines.push(compareLine('클로드 · 20만 초과 부름 비율', bc?.over200k?.callShare, ac?.over200k?.callShare, 'ratio'));
  lines.push(compareLine('클로드 · 20만 초과 다시 읽기 몫', bc?.over200k?.rereadShare, ac?.over200k?.rereadShare, 'ratio'));
  lines.push(compareLine('클로드 · 새 대화 첫 호출 중간값', bc?.firstCtx?.median, ac?.firstCtx?.median, 'num'));
  lines.push(compareLine('클로드 · 대화당 부름 중간값', bc?.callsPerMainSession?.median, ac?.callsPerMainSession?.median, 'num'));
  lines.push(compareLine('클로드 · 압축 횟수', bc?.compacts, ac?.compacts, 'num'));
  lines.push(compareLine('클로드 · 기록 명령 비율', bc?.tools?.recordShare, ac?.tools?.recordShare, 'ratio'));

  for (const root of GEMINI_BRAIN_ROOTS) {
    const bg = before?.gemini?.[root] ?? null;
    const ag = after?.gemini?.[root] ?? null;
    lines.push(compareLine(`제미나이(${root}) · 부름 수`, bg?.calls, ag?.calls, 'num'));
    lines.push(compareLine(`제미나이(${root}) · 대화 크기 합`, bg?.ctxSum, ag?.ctxSum, 'num'));
    lines.push(compareLine(`제미나이(${root}) · 20만 초과 비율`, bg?.over200k?.callShare, ag?.over200k?.callShare, 'ratio'));
    lines.push(compareLine(`제미나이(${root}) · 큰 대화 2개 몫`, bg?.top2Share, ag?.top2Share, 'ratio'));
  }
  return lines;
}

function parseFlags(argv) {
  const flags = {};
  for (const arg of argv) {
    const m = /^--([^=]+)(?:=(.*))?$/.exec(String(arg));
    if (m) flags[m[1]] = m[2] ?? true;
  }
  return flags;
}

function resolvePeriod(flags, nowDate) {
  const today = kstDate(nowDate);
  if (flags.from !== undefined || flags.to !== undefined) {
    const from = flags.from !== undefined ? flags.from : null;
    const to = flags.to !== undefined ? flags.to : today;
    if (!isValidYmd(from)) return {error: `오류: --from 날짜 형식이 올바르지 않습니다(YYYY-MM-DD): ${flags.from}`};
    if (!isValidYmd(to)) return {error: `오류: --to 날짜 형식이 올바르지 않습니다(YYYY-MM-DD): ${flags.to}`};
    if (from > to) return {error: `오류: 시작 날짜(${from})가 끝 날짜(${to})보다 뒤입니다.`};
    return {from, to};
  }
  let days = DEFAULT_DAYS;
  if (flags.days !== undefined) {
    if (flags.days === true || !/^\d+$/.test(String(flags.days)) || Number(flags.days) < 1) {
      return {error: `오류: --days는 1 이상의 정수여야 합니다: ${flags.days}`};
    }
    days = Number(flags.days);
  }
  return {from: shiftYmd(today, -(days - 1)), to: today};
}

function formatSummaryLines(result) {
  const lines = [];
  lines.push(`📊 AI 사용량 (${result.from} ~ ${result.to} · ${result.pc})`);

  const c = result.claude;
  if (!c) {
    lines.push('클로드: 기록 없음');
  } else {
    lines.push(`클로드: 부름 ${fmtNum(c.calls)}번 (메인 ${c.mainSessions}·보조 ${c.subSessions}) · 가중 ${fmtNum(c.weighted)} · 다시 읽기 ${fmtPct(c.rereadShare)}`);
    lines.push(`  20만 초과: ${fmtNum(c.over200k.calls)}번 (${fmtPct(c.over200k.callShare)}) · 다시 읽기 중 ${fmtPct(c.over200k.rereadShare)}`);
    lines.push(`  새 대화 첫 호출 중간값 ${fmtNum(c.firstCtx.median)} · 대화당 부름 중간값 ${fmtNum(c.callsPerMainSession.median)}번 · 압축 ${c.compacts}번`);
    lines.push(`  기록 명령: ${c.tools.record}/${c.tools.total} (${fmtPct(c.tools.recordShare)})`);
    const dayParts = Object.entries(c.byDay).map(([d, v]) => `${d.slice(5)} ${fmtNum(v.calls)}번(${fmtNum(v.weighted)})`);
    if (dayParts.length) lines.push(`  날짜별: ${dayParts.join(' · ')}`);
    if (c.topSessions.length) {
      const topParts = c.topSessions.slice(0, 3).map((s) => `${s.id}(${s.start ?? '?'}, ${s.calls}번, 최대 ${fmtNum(s.maxCtx)}, ${fmtPct(s.weightedShare)})`);
      lines.push(`  큰 대화 상위: ${topParts.join(' / ')}`);
    }
  }

  for (const root of GEMINI_BRAIN_ROOTS) {
    const g = result.gemini?.[root];
    if (!g) {
      lines.push(`제미나이(${root}): 기록 없음`);
    } else {
      lines.push(`제미나이(${root}): 대화 ${g.conversations}개 · 부름 ${fmtNum(g.calls)}번 · 크기 합 ${fmtNum(g.ctxSum)} · 20만 초과 ${fmtPct(g.over200k.callShare)} · 큰 대화 2개 몫 ${fmtPct(g.top2Share)}`);
    }
  }

  lines.push('가중 토큰은 값 비율로 어림한 비교용 숫자(요금 아님) · 제미나이는 대화를 시작 날짜에 통째로 넣음');
  return lines;
}

export function runCli(argv = [], {log = console.log, projectDir = REPO_DIR, now = new Date()} = {}) {
  const flags = parseFlags(argv);
  const nowDate = now instanceof Date ? now : new Date(now);
  if (!Number.isFinite(nowDate.getTime())) {
    log('오류: 기준 시각(now)이 올바르지 않습니다.');
    return 1;
  }

  const period = resolvePeriod(flags, nowDate);
  if (period.error) {
    log(period.error);
    return 1;
  }
  const {from, to} = period;

  const claudeDir = typeof flags['claude-dir'] === 'string' ? flags['claude-dir'] : defaultClaudeDir(projectDir);
  const geminiHome = typeof flags['gemini-home'] === 'string' ? flags['gemini-home'] : homedir();
  const pc = hostname();

  const claude = analyzeClaude({dir: claudeDir, from, to});
  const gemini = analyzeGemini({homeDir: geminiHome, from, to});

  const result = {
    version: 1,
    pc,
    from,
    to,
    createdAt: nowDate.toISOString(),
    claude,
    gemini,
  };

  let savedPath = null;
  if (flags.save) {
    savedPath = join(projectDir, 'data', 'ai-usage', `${from}_${to}.${pc}.json`);
    mkdirSync(dirname(savedPath), {recursive: true});
    writeFileSync(savedPath, `${JSON.stringify(result, null, 2)}\n`, 'utf8');
  }

  if (typeof flags.compare === 'string') {
    const comparePath = isAbsolute(flags.compare) ? flags.compare : join(projectDir, flags.compare);
    if (!existsSync(comparePath)) {
      log(`오류: 비교 파일을 찾지 못했습니다: ${flags.compare}`);
      return 1;
    }
    let before;
    try {
      before = JSON.parse(readFileSync(comparePath, 'utf8'));
    } catch {
      log(`오류: 비교 파일 JSON을 읽지 못했습니다: ${flags.compare}`);
      return 1;
    }
    const cmpLines = compareUsage(before, result);
    if (flags.json) {
      log(JSON.stringify({before, after: result, comparison: cmpLines}, null, 2));
      return 0;
    }
    log(`📊 비교 (${before.from ?? '?'}~${before.to ?? '?'} → ${result.from}~${result.to})`);
    for (const line of cmpLines) log(line);
    if (savedPath) log(`저장: ${savedPath}`);
    return 0;
  }

  if (flags.json) {
    log(JSON.stringify(result, null, 2));
    return 0;
  }

  for (const line of formatSummaryLines(result)) log(line);
  if (savedPath) log(`저장: ${savedPath}`);
  return 0;
}

if (process.argv[1] && resolve(fileURLToPath(import.meta.url)) === resolve(process.argv[1])) {
  try {
    process.exitCode = runCli(process.argv.slice(2));
  } catch (e) {
    console.error(e?.message ?? e);
    process.exitCode = 1;
  }
}
