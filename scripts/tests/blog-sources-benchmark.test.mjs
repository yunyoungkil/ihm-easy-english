import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';

import {
  classifyOldScNoise,
  loadFilteredOldScQueries,
  parseOldScQueriesCsv,
} from '../blog/old-sc-queries.mjs';
import {
  formatBenchmarkPromptSection,
  formatEnglishBenchmarkPromptSection,
  parseEnglishBenchmarkSummary,
  parseTechBenchmarkSummary,
} from '../blog/benchmark-summary.mjs';

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..');

test('parseOldScQueriesCsv: 쉼표·이중 따옴표 이스케이프 행을 정확히 파싱한다', () => {
  const csv = [
    '검색어,클릭,노출',
    '"3세대 커버드콜 종류",70,173',
    '""위닉스"" 창문형 에어컨 가격,0,3',
    '보조배터리 5000 vs 10000,6,125',
  ].join('\n');
  const rows = parseOldScQueriesCsv(csv);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[0], {query: '3세대 커버드콜 종류', clicks: 70, impressions: 173, line: 2});
  assert.ok(rows[1].query.includes('위닉스'));
  assert.equal(rows[2].clicks, 6);
});

test('classifyOldScNoise: 금융·옛 개발 잡음은 차단하고 가전·생활 주제는 통과한다', () => {
  const blocked = [
    ['3세대 커버드콜 종류', 'finance'],
    ['3세대 커버 드콜 종류', 'finance'],
    ['주식 손실 복구 퍼센트', 'finance'],
    ['irp 연금저축 금 etf 과세', 'finance'],
    ['아나콘다 설치', 'dev'],
    ['jupyter notebook 실행', 'dev'],
    ['angular 뜻', 'dev'],
    ['spyder 사용법', 'dev'],
  ];
  for (const [q, expectedCategory] of blocked) {
    const res = classifyOldScNoise(q);
    assert.equal(res.blocked, true, `${q}는 차단되어야 합니다`);
    assert.equal(res.category, expectedCategory);
    assert.ok(res.reason);
  }

  const allowed = [
    '맥세이프 카드지갑 교통카드 인식',
    '카드 스티커 단점',
    'lg 포인트 현금화',
    'lg전자 멤버십 포인트 사용처',
    '세라젬 할부조회',
    '가전 구독과 할부 구매 중 어느 것이 더 나을까요?',
  ];
  for (const q of allowed) {
    const res = classifyOldScNoise(q);
    assert.equal(res.blocked, false, `${q}는 오탐 차단되면 안 됩니다`);
  }
});

test('loadFilteredOldScQueries: 실제 CSV 원본을 건드리지 않고 금융·개발 잡음만 읽을 때 걸러낸다', async () => {
  const csvPath = path.join(REPO_ROOT, 'data/blog/sources/old-sc-queries-2026-11-25.csv');
  const before = await readFile(csvPath, 'utf8');

  const res = await loadFilteredOldScQueries({projectDir: REPO_ROOT});
  assert.equal(res.missing, false);
  assert.equal(res.total, 499);
  assert.equal(res.counts.excluded, res.excluded.length);
  assert.equal(res.counts.kept + res.counts.excluded, res.total);
  assert.ok(res.counts.finance >= 10);
  assert.ok(res.counts.dev >= 15);
  assert.ok(res.excluded.some((r) => r.query === '3세대 커버드콜 종류'));
  assert.ok(res.kept.some((r) => r.query === '맥세이프 카드지갑 교통카드 인식'));
  assert.ok(res.kept.some((r) => r.query === 'lg 포인트 현금화'));

  const after = await readFile(csvPath, 'utf8');
  assert.equal(after, before);
});

test('loadFilteredOldScQueries: 파일이 없으면 missing: true와 빈 목록을 반환한다', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'old-sc-missing-'));
  try {
    const res = await loadFilteredOldScQueries({projectDir: dir});
    assert.equal(res.missing, true);
    assert.equal(res.total, 0);
    assert.deepEqual(res.kept, []);
    assert.deepEqual(res.excluded, []);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('parseTechBenchmarkSummary & formatBenchmarkPromptSection: 실제 11/28 요약 마크다운에서 수치를 동적으로 파싱한다', async () => {
  const md = await readFile(path.join(REPO_ROOT, 'data/blog/benchmarks/2026-11-28-summary.md'), 'utf8');
  const parsed = parseTechBenchmarkSummary(md);
  assert.ok(parsed);
  assert.equal(parsed.totalMeasured, 22);
  assert.equal(parsed.tech.hapsyochePct, '51.8');
  assert.equal(parsed.tech.maxStreak, '6 / 27');
  assert.equal(parsed.ourDraft.maxStreak, '13 / 19');
  assert.equal(parsed.ourDraft.avgSentenceLen, '44.5');

  const section = await formatBenchmarkPromptSection({projectDir: REPO_ROOT});
  assert.ok(section.includes('상위 가전 블로그 실측 참고'));
  assert.ok(section.includes('우리 초안 3편'));
  assert.ok(section.includes('79.4%'));
  assert.ok(section.includes('6 / 27'));
  assert.ok(section.includes('13 / 19'));
  assert.ok(section.includes('기계 맞춤 금지'));
  assert.equal(section.includes('null'), false);

  const emptyDir = await mkdtemp(path.join(tmpdir(), 'bench-missing-'));
  try {
    const empty = await formatBenchmarkPromptSection({projectDir: emptyDir});
    assert.equal(empty, '');
  } finally {
    await rm(emptyDir, {recursive: true, force: true});
  }
});

test('parseEnglishBenchmarkSummary & formatEnglishBenchmarkPromptSection: 11/28 영어 14편 실측 파싱', async () => {
  const section = await formatEnglishBenchmarkPromptSection({projectDir: process.cwd()});
  assert.ok(section.includes('상위 영어 블로그 실측 참고'));
  assert.ok(section.includes('영어 14편'));
  assert.ok(section.includes('기계 맞춤 금지'));
  assert.equal(parseEnglishBenchmarkSummary('# empty'), null);
});
