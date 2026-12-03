import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';

import {
  ALLOWED_TAGS,
  DAILY_SEED_CAP,
  classifyLongtail,
  fetchGoogleSuggest,
  isCacheFresh,
  runPillar1,
} from '../pillar1-keywords.mjs';
import {normalizeKeyword} from '../blog/keyword-volume.mjs';

test('classifyLongtail & isCacheFresh: 어절 분류 및 14일 캐시 만료 판정', () => {
  const core = classifyLongtail('영어 발음 안 들리는 이유');
  assert.equal(core.wordCount, 5);
  assert.equal(core.isLongtail, true);
  assert.equal(core.isCoreLongtail, true);

  const single = classifyLongtail('영어');
  assert.equal(single.isLongtail, false);

  const now = Date.parse('2026-12-03T10:00:00Z');
  assert.equal(isCacheFresh({fetchedAt: '2026-11-25T10:00:00Z'}, now), true);
  assert.equal(isCacheFresh({fetchedAt: '2026-11-18T10:00:00Z'}, now), false);
});

test('fetchGoogleSuggest: 429/403 응답 시 우회 없이 즉시 차단 반환', async () => {
  const blocked = await fetchGoogleSuggest('영어 발음', {
    fetchImpl: async () => ({status: 429, ok: false, json: async () => []}),
  });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.blocked, true);
  assert.equal(blocked.status, 429);
});

test('runPillar1: 3원천 통합·검색량 병합·14일 캐시 재사용·하루 20개 상한·보안문자 중단', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'pillar1-test-'));
  try {
    let relatedCalls = 0;
    let googleCalls = 0;
    let naverCalls = 0;
    const deps = {
      sleep: async () => {},
      relatedKeywords: async (seed) => {
        relatedCalls += 1;
        return [{keyword: `${seed}교정`, pc: 100, mobile: 900, total: 1000, lowerBound: false, compIdx: '중간'}];
      },
      fetchGoogleSuggest: async (seed, {ds}) => {
        googleCalls += 1;
        return {
          ok: true,
          blocked: false,
          status: 200,
          items: ds === 'yt' ? [`${seed} 연습`, `${seed} 교정 방법`] : [`${seed} 기초`, `${seed} 연습`],
        };
      },
      fetchNaverBrowserAutocomplete: async (seeds) => {
        naverCalls += 1;
        return {blocked: false, results: new Map(seeds.map((s) => [s, [`${s} 연습`, `${s} 잘하는 법`]]))};
      },
      lookupVolumes: async (keywords) => {
        const m = new Map();
        for (const k of keywords) {
          m.set(normalizeKeyword(k), {query: k, found: true, pc: 50, mobile: 250, total: 300, lowerBound: false, compIdx: '낮음'});
        }
        return m;
      },
    };

    const r1 = await runPillar1({seeds: ['영어 발음'], tag: '유튜브', projectDir: dir, now: new Date('2026-12-03T10:00:00Z'), deps});
    assert.equal(r1.ok, true);
    assert.equal(r1.usedToday, 1);
    assert.equal(relatedCalls, 1);
    assert.equal(googleCalls, 2);
    assert.equal(naverCalls, 1);
    assert.ok(r1.seedRecords[0].longtails.some((x) => x.sources.length === 3 && x.volume.total === 300));

    // 같은 날 재실행 시 14일 캐시 히트 → 네트워크 호출 0회
    const r2 = await runPillar1({seeds: ['영어 발음'], tag: '유튜브', projectDir: dir, now: new Date('2026-12-04T10:00:00Z'), deps});
    assert.equal(r2.ok, true);
    assert.equal(relatedCalls, 1);
    assert.equal(googleCalls, 2);
    assert.equal(naverCalls, 1);

    // 허용되지 않은 태그 거부
    assert.ok(ALLOWED_TAGS.includes('가전블로그'));
    await assert.rejects(() => runPillar1({seeds: ['테스트'], tag: '불법태그', projectDir: dir, deps}));

    // 보안문자 감지 시 즉시 차단 신호 반환
    const rBlocked = await runPillar1({
      seeds: ['영어 듣기'],
      tag: '유튜브',
      projectDir: dir,
      now: new Date('2026-12-03T10:00:00Z'),
      deps: {
        ...deps,
        fetchNaverBrowserAutocomplete: async () => ({blocked: true, reason: '보안문자 감지', results: new Map()}),
      },
    });
    assert.equal(rBlocked.ok, false);
    assert.match(rBlocked.blockedSignals[0], /보안문자/);

    // 하루 상한(20개) 초과 시 중단
    const manySeeds = Array.from({length: DAILY_SEED_CAP + 3}, (_, i) => `시드${i}`);
    const rCap = await runPillar1({
      seeds: manySeeds,
      tag: '영어블로그',
      projectDir: dir,
      now: new Date('2026-12-05T10:00:00Z'),
      skipNaverBrowser: true,
      deps,
    });
    assert.equal(rCap.ok, false);
    assert.equal(rCap.usedToday, DAILY_SEED_CAP);
    const saved = JSON.parse(await readFile(rCap.storePath, 'utf8'));
    assert.equal(saved.dailyUsage['2026-12-05'], DAILY_SEED_CAP);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('filterAcademyNoise 및 runPillar1DailyRefresh: 유튜브·영어블로그 학원 잡음을 거르고 3채널 시드를 갱신한다', async () => {
  const {filterAcademyNoise, runPillar1DailyRefresh} = await import('../pillar1-keywords.mjs');
  const filtered = filterAcademyNoise([
    {keyword: '영어학원', total: 41710},
    {keyword: '해커스인강', total: 15450},
    {keyword: '영어발음기호', total: 4350},
  ], '유튜브');
  assert.deepEqual(filtered.map((k) => k.keyword), ['영어발음기호']);
  assert.equal(filterAcademyNoise([{keyword: '영어학원', total: 100}], '가전블로그').length, 1);

  const dir = await mkdtemp(path.join(tmpdir(), 'p1-daily-'));
  try {
    const res = await runPillar1DailyRefresh({
      projectDir: dir,
      skipNaverBrowser: true,
      channelSeeds: {'유튜브': ['영어 발음'], '가전블로그': ['교통카드 안됨']},
      deps: {
        relatedKeywords: async (s) => [{keyword: s === '영어 발음' ? '영어발음기호' : '삼성페이 교통카드', total: 3000}],
        lookupVolumes: async () => new Map(),
        fetchGoogleSuggest: async () => ({ok: true, blocked: false, status: 200, items: []}),
        sleep: async () => {},
      },
    });
    assert.equal(res.ok, true);
    assert.equal(res.results.length, 2);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});
