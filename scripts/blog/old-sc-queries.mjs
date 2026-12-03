// 옛 블로그(www.d40m.com) 서치 콘솔 검색어 CSV를 읽을 때 금융·옛 개발 잡음을 차단한다.
// 원본 CSV 파일(data/blog/sources/old-sc-queries-2026-11-25.csv)은 수정·삭제하지 않고 읽기 단계에서만 거른다.
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const DEFAULT_OLD_SC_PATH = 'data/blog/sources/old-sc-queries-2026-11-25.csv';

const FINANCE_NOISE_RULES = [
  {re: /커버\s*드\s*콜/i, reason: '금융·ETF(커버드콜)'},
  {re: /\betf\b/i, reason: '금융·ETF'},
  {re: /주식|미국주식|국내주식|배당주|종목|시세|상장|공모주|매수|매도/i, reason: '주식·투자'},
  {re: /배당|분배금|월배당/i, reason: '배당·분배금'},
  {re: /연금저축|\birp\b|\bisa\b|퇴직연금|국민연금/i, reason: '연금·절세 계좌'},
  {re: /과세|양도세|종소세|연말정산|세금/i, reason: '세금·과세'},
  {re: /금리|대출|카드론|적금|예금|펀드|채권|파킹통장|리츠|\breits\b|청약|부동산|재테크/i, reason: '금융·재테크·대출'},
  {re: /코인|비트코인|이더리움|가상화폐|암호화폐/i, reason: '가상자산'},
  {re: /코스피|코스닥|나스닥|s\s*&\s*p/i, reason: '주가지수'},
  {re: /손실\s*복구/i, reason: '투자 손실'},
];

const DEV_NOISE_RULES = [
  {re: /아나콘다|\banaconda\b/i, reason: '옛 개발 도구(Anaconda)'},
  {re: /주피터|\bjupyter\b/i, reason: '옛 개발 도구(Jupyter)'},
  {re: /파이썬|\bpython\b/i, reason: '옛 개발 언어(Python)'},
  {re: /\bspyder\b/i, reason: '옛 개발 도구(Spyder)'},
  {re: /앵귤러|\bangular\b/i, reason: '옛 개발 프레임워크(Angular)'},
  {re: /한컴오피스\s*웹\s*컴포넌트/i, reason: '옛 웹 개발 주제'},
];

function stripBom(text) {
  return String(text || '').replace(/^\uFEFF/, '');
}

/** CSV 한 줄을 쉼표·쌍따옴표 이스케이프("") 규칙에 맞게 칸 배열로 나눈다. */
function parseCsvRow(rawLine) {
  const fields = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < rawLine.length; i += 1) {
    const ch = rawLine[i];
    if (inQuotes) {
      if (ch === '"') {
        if (rawLine[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      fields.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  fields.push(cur);
  return fields;
}

/**
 * 옛 서치 콘솔 CSV 텍스트를 `{ query, clicks, impressions, line }` 배열로 파싱한다.
 * 첫 줄 헤더(`검색어,...`)는 건너뛴다.
 */
export function parseOldScQueriesCsv(csvText) {
  const lines = stripBom(csvText).split(/\r?\n/);
  const rows = [];
  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i].trim();
    if (!raw) continue;
    const cols = parseCsvRow(raw);
    if (i === 0 && /검색어|query/i.test(cols[0] || '')) continue;
    const query = String(cols[0] ?? '').trim();
    if (!query) continue;
    const clicks = Number(cols[1] ?? 0);
    const impressions = Number(cols[2] ?? 0);
    rows.push({
      query,
      clicks: Number.isFinite(clicks) ? clicks : 0,
      impressions: Number.isFinite(impressions) ? impressions : 0,
      line: i + 1,
    });
  }
  return rows;
}

/**
 * 옛 검색어 한 건이 가전 블로그와 무관한 금융·옛 개발 잡음인지 판정한다.
 * 교통카드·카드지갑·LG 포인트·할부 등 가전/생활 주제는 차단하지 않는다.
 */
export function classifyOldScNoise(query) {
  const text = String(query || '').trim();
  if (!text) return {blocked: false, category: null, reason: null};

  for (const rule of FINANCE_NOISE_RULES) {
    if (rule.re.test(text)) {
      return {blocked: true, category: 'finance', reason: rule.reason};
    }
  }
  for (const rule of DEV_NOISE_RULES) {
    if (rule.re.test(text)) {
      return {blocked: true, category: 'dev', reason: rule.reason};
    }
  }
  return {blocked: false, category: null, reason: null};
}

/**
 * 옛 서치 콘솔 CSV를 읽어 유지 목록(`kept`)과 차단 목록(`excluded`)으로 분리한다.
 * `excluded`에 차단 사유를 남겨 주기 점검에 활용한다.
 */
export async function loadFilteredOldScQueries({
  projectDir = process.cwd(),
  filePath,
} = {}) {
  const resolved = filePath
    ? path.resolve(projectDir, filePath)
    : path.join(projectDir, DEFAULT_OLD_SC_PATH);

  if (!existsSync(resolved)) {
    return {
      sourcePath: resolved,
      missing: true,
      total: 0,
      kept: [],
      excluded: [],
      counts: {total: 0, kept: 0, excluded: 0, finance: 0, dev: 0},
    };
  }

  const csvText = await readFile(resolved, 'utf8');
  const rows = parseOldScQueriesCsv(csvText);
  const kept = [];
  const excluded = [];
  let finance = 0;
  let dev = 0;

  for (const row of rows) {
    const verdict = classifyOldScNoise(row.query);
    if (verdict.blocked) {
      if (verdict.category === 'finance') finance += 1;
      else if (verdict.category === 'dev') dev += 1;
      excluded.push({
        ...row,
        category: verdict.category,
        reason: verdict.reason,
      });
    } else {
      kept.push(row);
    }
  }

  return {
    sourcePath: resolved,
    missing: false,
    total: rows.length,
    kept,
    excluded,
    counts: {
      total: rows.length,
      kept: kept.length,
      excluded: excluded.length,
      finance,
      dev,
    },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const result = await loadFilteredOldScQueries();
    console.log(JSON.stringify({
      sourcePath: path.relative(process.cwd(), result.sourcePath).replace(/\\/g, '/'),
      counts: result.counts,
      excluded: result.excluded,
    }, null, 2));
  } catch (err) {
    console.error(`옛 검색어 필터 실패: ${err.message}`);
    process.exitCode = 1;
  }
}
