// 2026-11-28 블로그 벤치마크 요약(data/blog/benchmarks/2026-11-28-summary.md)을 읽어
// 가전 블로그 글쓰기 프롬프트에 넣을 실측 대조 참고 섹션을 만든다. (수치 하드코딩 금지: 파일에서 직접 파싱)
import {existsSync} from 'node:fs';
import {readFile} from 'node:fs/promises';
import path from 'node:path';

export const DEFAULT_BENCHMARK_PATH = 'data/blog/benchmarks/2026-11-28-summary.md';

function parseMarkdownTables(markdown) {
  const lines = String(markdown || '').split(/\r?\n/);
  const tables = [];
  let cur = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const cells = trimmed.slice(1, -1).split('|').map((c) => c.trim());
      if (!cur) cur = [];
      cur.push(cells);
    } else if (cur) {
      tables.push(cur);
      cur = null;
    }
  }
  if (cur) tables.push(cur);

  const parsed = [];
  for (const rows of tables) {
    if (rows.length < 3) continue;
    const isSep = rows[1].every((c) => /^:?-+:?$/.test(c));
    if (!isSep) continue;
    const headers = rows[0];
    const body = rows.slice(2).map((cells) => {
      const obj = {};
      headers.forEach((h, idx) => { obj[h] = cells[idx] ?? ''; });
      return obj;
    });
    parsed.push({headers, rows: body});
  }
  return parsed;
}

function findRow(tables, groupName, requiredHeaderFragment) {
  for (const t of tables) {
    if (requiredHeaderFragment && !t.headers.some((h) => h.includes(requiredHeaderFragment))) continue;
    const match = t.rows.find((r) => r['구분'] === groupName);
    if (match) return {headers: t.headers, row: match};
  }
  return null;
}

function valByHeader(found, headerFragment) {
  if (!found) return null;
  const key = found.headers.find((h) => h.includes(headerFragment));
  return key ? found.row[key] : null;
}

/**
 * 2026-11-28 블로그 벤치마크 요약 마크다운에서 `tech 전체`·`tech` 세부·`우리 초안` 실측 수치를 파싱한다.
 */
export function parseTechBenchmarkSummary(markdown) {
  const tables = parseMarkdownTables(markdown);
  const techSummary = findRow(tables, 'tech 전체', '말버릇 /100문장');
  const ourSummary = findRow(tables, '우리 초안', '말버릇 /100문장');
  const techOtherDetail = findRow(tables, 'tech 확실 아님', '글자 수 중앙값');
  const ourDetail = findRow(tables, '우리 초안', '글자 수 중앙값');
  const techHumanMetrics = findRow(tables, 'tech 사람 글 확실(2019)', '질문 문장');
  const techOtherMetrics = findRow(tables, 'tech 확실 아님', '질문 문장');
  const ourMetrics = findRow(tables, '우리 초안', '질문 문장');

  if (!techSummary || !ourSummary) return null;

  const sampleMatch = String(markdown).match(/잰 글은\s*(\d+)편\(tech\s*(\d+),\s*english\s*(\d+)\)/);

  return {
    totalMeasured: sampleMatch ? Number(sampleMatch[1]) : null,
    techMeasured: sampleMatch ? Number(sampleMatch[2]) : Number(valByHeader(techSummary, '글 수')) || null,
    englishMeasured: sampleMatch ? Number(sampleMatch[3]) : null,
    tech: {
      posts: valByHeader(techSummary, '글 수'),
      hapsyochePct: valByHeader(techSummary, '합쇼체'),
      haeyochePct: valByHeader(techSummary, '해요체'),
      maxStreak: valByHeader(techSummary, '최장 연속'),
      avgSentenceLen: valByHeader(techSummary, '평균 문장 길이'),
      habitsPer100: valByHeader(techSummary, '말버릇'),
      firstPersonMedian: valByHeader(techSummary, '1인칭'),
      headingMedian: valByHeader(techSummary, '소제목'),
      bodyCharsMedian: valByHeader(techOtherDetail, '글자 수 중앙값'),
      questionPctOther: valByHeader(techOtherMetrics, '질문 문장'),
      questionPctHuman: valByHeader(techHumanMetrics, '질문 문장'),
    },
    ourDraft: {
      posts: valByHeader(ourSummary, '글 수'),
      hapsyochePct: valByHeader(ourSummary, '합쇼체'),
      haeyochePct: valByHeader(ourSummary, '해요체'),
      maxStreak: valByHeader(ourSummary, '최장 연속'),
      avgSentenceLen: valByHeader(ourSummary, '평균 문장 길이'),
      habitsPer100: valByHeader(ourSummary, '말버릇'),
      firstPersonMedian: valByHeader(ourSummary, '1인칭'),
      headingMedian: valByHeader(ourSummary, '소제목'),
      bodyCharsMedian: valByHeader(ourDetail, '글자 수 중앙값'),
      questionPct: valByHeader(ourMetrics, '질문 문장'),
    },
  };
}

/**
 * 글쓰기 프롬프트에 넣을 벤치마크 실측 참고 블록을 생성한다.
 * 파일이 없거나 파싱할 수 없으면 빈 문자열(`''`)을 반환한다.
 */
export async function formatBenchmarkPromptSection({
  projectDir = process.cwd(),
  filePath,
} = {}) {
  const resolved = filePath
    ? path.resolve(projectDir, filePath)
    : path.join(projectDir, DEFAULT_BENCHMARK_PATH);

  if (!existsSync(resolved)) return '';
  let md;
  try {
    md = await readFile(resolved, 'utf8');
  } catch {
    return '';
  }

  const s = parseTechBenchmarkSummary(md);
  if (!s) return '';

  const totalLabel = s.totalMeasured ? `${s.totalMeasured}편 중 ` : '';
  const techCount = s.tech.posts || s.techMeasured || '?';
  const ourCount = s.ourDraft.posts || '?';

  return [
    `## 상위 가전 블로그 실측 참고 (2026-11-28 벤치마크 ${totalLabel}가전 ${techCount}편 vs 우리 초안 ${ourCount}편)`,
    `- 끝맺음 연속: 상위 가전 글은 같은 어미 최장 연속이 중앙값/최댓값 \`${s.tech.maxStreak}\`문장, 우리 초안은 \`${s.ourDraft.maxStreak}\`문장이었다(합쇼체 비율 ${s.tech.hapsyochePct}% vs ${s.ourDraft.hapsyochePct}%, 해요체 ${s.tech.haeyochePct}% vs ${s.ourDraft.haeyochePct}%).`,
    `- 문장 길이·질문 호흡: 상위 가전 글 평균 문장 길이 \`${s.tech.avgSentenceLen}자\` vs 우리 초안 \`${s.ourDraft.avgSentenceLen}자\`, 질문 문장 비율은 상위(${s.tech.questionPctOther ?? '?'}% / 사람 글 ${s.tech.questionPctHuman ?? '?'}%) vs 우리 초안 \`${s.ourDraft.questionPct ?? '?'}%\`였다.`,
    `- 전환·구조 밀도: 상위 가전 글은 100문장당 말버릇·접속어 \`${s.tech.habitsPer100}\`개, 소제목 글당 중앙값 \`${s.tech.headingMedian}\`개(글자 수 중앙값 ${s.tech.bodyCharsMedian ?? '?'}자)였고, 우리 초안은 말버릇 \`${s.ourDraft.habitsPer100}\`개, 소제목 \`${s.ourDraft.headingMedian}\`개(글자 수 ${s.ourDraft.bodyCharsMedian ?? '?'}자)였다.`,
    '- 적용 원칙(기계 맞춤 금지): 위 숫자를 억지로 맞추지 않는다. 다만 우리 초안이 `~합니다` 끝맺음이 길게 이어지고 문장이 길며 질문·전환 호흡이 적었던 점을 의식해, 독자가 훑어보기 편한 간결한 문장과 자연스러운 호흡으로 쓴다.',
  ].join('\n');
}

/**
 * 2026-11-28 블로그 벤치마크 요약 마크다운에서 `english 전체`(14편) 실측 수치를 파싱한다.
 */
export function parseEnglishBenchmarkSummary(markdown) {
  const tables = parseMarkdownTables(markdown);
  const engSummary = findRow(tables, 'english 전체', '말버릇 /100문장');
  const ourSummary = findRow(tables, '우리 초안', '말버릇 /100문장');
  const engOtherDetail = findRow(tables, 'english 확실 아님', '글자 수 중앙값');
  const engHumanMetrics = findRow(tables, 'english 사람 글 확실(2019)', '질문 문장');
  const engOtherMetrics = findRow(tables, 'english 확실 아님', '질문 문장');

  if (!engSummary) return null;

  const sampleMatch = String(markdown).match(/잰 글은\s*(\d+)편\(tech\s*(\d+),\s*english\s*(\d+)\)/);
  return {
    totalMeasured: sampleMatch ? Number(sampleMatch[1]) : null,
    englishMeasured: sampleMatch ? Number(sampleMatch[3]) : Number(valByHeader(engSummary, '글 수')) || null,
    english: {
      posts: valByHeader(engSummary, '글 수'),
      hapsyochePct: valByHeader(engSummary, '합쇼체'),
      haeyochePct: valByHeader(engSummary, '해요체'),
      maxStreak: valByHeader(engSummary, '최장 연속'),
      avgSentenceLen: valByHeader(engSummary, '평균 문장 길이'),
      habitsPer100: valByHeader(engSummary, '말버릇'),
      headingMedian: valByHeader(engSummary, '소제목'),
      bodyCharsMedian: valByHeader(engOtherDetail, '글자 수 중앙값'),
      questionPctOther: valByHeader(engOtherMetrics, '질문 문장'),
      questionPctHuman: valByHeader(engHumanMetrics, '질문 문장'),
    },
    ourDraft: ourSummary
      ? {
          posts: valByHeader(ourSummary, '글 수'),
          hapsyochePct: valByHeader(ourSummary, '합쇼체'),
          maxStreak: valByHeader(ourSummary, '최장 연속'),
          avgSentenceLen: valByHeader(ourSummary, '평균 문장 길이'),
        }
      : null,
  };
}

/**
 * 영어 블로그 글쓰기 프롬프트에 넣을 11/28 영어 벤치마크(14편) 실측 참고 블록을 생성한다.
 */
export async function formatEnglishBenchmarkPromptSection({
  projectDir = process.cwd(),
  filePath,
} = {}) {
  const resolved = filePath
    ? path.resolve(projectDir, filePath)
    : path.join(projectDir, DEFAULT_BENCHMARK_PATH);

  if (!existsSync(resolved)) return '';
  let md;
  try {
    md = await readFile(resolved, 'utf8');
  } catch {
    return '';
  }

  const s = parseEnglishBenchmarkSummary(md);
  if (!s) return '';

  const engCount = s.english.posts || s.englishMeasured || '?';
  return [
    `## 상위 영어 블로그 실측 참고 (2026-11-28 벤치마크 영어 ${engCount}편)`,
    `- 문장·호흡: 상위 영어 글 평균 문장 길이 \`${s.english.avgSentenceLen}자\`, 말버릇·전환어 \`${s.english.habitsPer100}/100문장\`, 질문 문장 \`${s.english.questionPctOther ?? '?'}% / 사람 글 ${s.english.questionPctHuman ?? '?'}%\`, 소제목 중앙값 \`${s.english.headingMedian}개\`(글자 수 중앙값 ${s.english.bodyCharsMedian ?? '?'}자).`,
    '- 적용 원칙(기계 맞춤 금지): 숫자를 억지로 맞추지 말고, 3060 독자 옆에서 같이 소리 내어 주는 따뜻한 1:1 코치 호흡(질문 도입·해요체/대화감·입모양 비교표·접이식 퀴즈)으로 가전 블로그와 결을 분명히 가른다.',
  ].join('\n');
}
