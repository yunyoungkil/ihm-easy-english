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
  readStore,
  runPillar1,
  writeStore,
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

// ---- 아이디어 키워드·네이버 자동 수집 (2026-12-05) ----
const NOW = new Date('2026-12-05T03:00:00Z'); // 한국 12/05 12시
const iso = (daysAgo) => new Date(NOW.getTime() - daysAgo * 86_400_000).toISOString();
const relItem = (keyword, total) => ({keyword, pc: 1, mobile: 1, total, lowerBound: false, compIdx: '높음'});
const makeStore = (extra = {}) => ({
  version: 1, updatedAt: null, dailyUsage: {}, seeds: [], outcomeFeedback: null,
  cache: {
    'naver-related:영어 발음': {fetchedAt: iso(2), items: [relItem('영어학원', 41710), relItem('영어단어', 15920), relItem('영어회화', 9000), relItem('영어 발음', 99999), relItem('영어듣기', 7000), relItem('영어공부', 5000), {keyword: '값없음', total: null}, {keyword: '영', total: '<10'}]},
    'naver-related:영어 듣기': {fetchedAt: iso(2), items: [relItem('영어', 36900), relItem('영어단어', 15000), relItem('토익듣기', 20000)]},
  },
  ...extra,
});
const writeStoreFile = async (dir, store) => {
  const {mkdir, writeFile} = await import('node:fs/promises');
  await mkdir(path.join(dir, 'data', 'keywords'), {recursive: true});
  await writeFile(path.join(dir, 'data', 'keywords', 'pillar1-keywords.json'), JSON.stringify(store, null, 2));
};
const readStoreFile = async (dir) => JSON.parse(await readFile(path.join(dir, 'data', 'keywords', 'pillar1-keywords.json'), 'utf8'));

test('pickIdeaSeeds: 학원·시험 잡음과 큰 시드 자신을 빼고 월 검색량 큰 순으로 고른다(값 없는 칸은 고르지 않음)', async () => {
  const {pickIdeaSeeds} = await import('../pillar1-keywords.mjs');
  const picked = pickIdeaSeeds(makeStore(), {count: 3, now: NOW});
  // 영어학원·토익듣기는 잡음, 영어 발음은 큰 시드(공백 무시), 영어단어는 두 시드에 있어 큰 값(15920) 하나로
  assert.deepEqual(picked.map((p) => p.keyword), ['영어', '영어단어', '영어회화']);
  assert.deepEqual(picked.map((p) => p.total), [36900, 15920, 9000]);
  assert.equal(picked[1].from, '영어 발음');
  assert.equal(pickIdeaSeeds(makeStore(), {count: 1, now: NOW}).length, 1);
  assert.deepEqual(pickIdeaSeeds(makeStore(), {count: 0, now: NOW}), []);
  assert.deepEqual(pickIdeaSeeds({cache: {}}, {now: NOW}), []); // 연관어 캐시가 없으면 빈 목록(빈 값을 지어내지 않음)
  assert.deepEqual(pickIdeaSeeds(null, {now: NOW}), []);
});

test('pickIdeaSeeds: 14일 안에 쓴 것은 건너뛰고 14일째부터 다시 쓴다', async () => {
  const {pickIdeaSeeds} = await import('../pillar1-keywords.mjs');
  const store = makeStore({ideaSeedHistory: [
    {keyword: '영어', date: '2026-11-22'}, // 13일 전: 아직 쉬는 중
    {keyword: '영어단어', date: '2026-11-21'}, // 14일 전: 다시 쓸 수 있음
  ]});
  assert.deepEqual(pickIdeaSeeds(store, {count: 3, now: NOW}).map((p) => p.keyword), ['영어단어', '영어회화', '영어공부']); // 영어듣기는 다른 채널 큰 시드('영어 듣기')와 같아 뺌
  const today = makeStore({ideaSeedHistory: [{keyword: '영어', date: '2026-12-05'}]});
  assert.ok(!pickIdeaSeeds(today, {count: 3, now: NOW}).some((p) => p.keyword === '영어'));
});

test('resolveTodayIdeaSeeds: 오늘 정한 것은 기록해 두고 같은 날 다시 부르면 같은 것을 돌려준다, 하루 상한 남은 만큼만', async () => {
  const {resolveTodayIdeaSeeds} = await import('../pillar1-keywords.mjs');
  const dir = await mkdtemp(path.join(tmpdir(), 'p1-idea-'));
  try {
    await writeStoreFile(dir, makeStore({naverAutoRuns: [{at: iso(1), pc: 'X', seeds: [], collected: 0, blocked: false, reason: ''}]}));
    const first = await resolveTodayIdeaSeeds({projectDir: dir, now: NOW, count: 2, totalMainSeeds: 6});
    assert.deepEqual(first, ['영어', '영어단어']);
    const after = await readStoreFile(dir);
    assert.deepEqual(after.ideaSeedHistory.map((h) => [h.keyword, h.date]), [['영어', '2026-12-05'], ['영어단어', '2026-12-05']]);
    assert.equal(after.naverAutoRuns.length, 1); // 다른 칸은 지켜진다
    assert.deepEqual(await resolveTodayIdeaSeeds({projectDir: dir, now: new Date(NOW.getTime() + 3600_000), count: 3, totalMainSeeds: 6}), ['영어', '영어단어']);
    // 하루 상한: 20 - 오늘 쓴 15 - 큰 시드 6 < 0 이면 새로 고르지 않는다
    await writeStoreFile(dir, makeStore({dailyUsage: {'2026-12-05': 15}}));
    assert.deepEqual(await resolveTodayIdeaSeeds({projectDir: dir, now: NOW, count: 3, totalMainSeeds: 6}), []);
    // 저장소가 없으면 빈 목록(던지지 않음)
    const empty = await mkdtemp(path.join(tmpdir(), 'p1-idea-empty-'));
    try { assert.deepEqual(await resolveTodayIdeaSeeds({projectDir: empty, now: NOW}), []); } finally { await rm(empty, {recursive: true, force: true}); }
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('runPillar1DailyRefresh: 유튜브에 아이디어 키워드를 더하고 기록에 idea: true를 달며, 모르는 칸(네이버 기록)을 지우지 않는다', async () => {
  const {runPillar1DailyRefresh} = await import('../pillar1-keywords.mjs');
  const dir = await mkdtemp(path.join(tmpdir(), 'p1-daily-idea-'));
  try {
    const runs = [{at: iso(1), pc: 'PC-A', seeds: ['영어 발음'], collected: 1, blocked: false, reason: ''}];
    await writeStoreFile(dir, makeStore({naverAutoRuns: runs}));
    const fetched = [];
    const res = await runPillar1DailyRefresh({
      projectDir: dir, now: NOW, channelSeeds: {'유튜브': ['영어 발음']}, ideaCount: 2,
      deps: {
        relatedKeywords: async (s) => { fetched.push(s); return [relItem(`${s}연관`, 1000)]; },
        lookupVolumes: async () => new Map(),
        fetchGoogleSuggest: async () => ({ok: true, blocked: false, status: 200, items: []}),
        sleep: async () => {},
      },
    });
    assert.equal(res.ok, true);
    assert.equal(res.results.length, 1);
    assert.equal(res.results[0].seedCount, 3); // 큰 시드 1 + 아이디어 2
    assert.deepEqual(fetched, ['영어단어', '영어회화']); // 큰 시드는 연관어 캐시가 신선해 다시 받지 않음
    const store = await readStoreFile(dir);
    const ideas = store.seeds.filter((s) => s.idea);
    assert.deepEqual(ideas.map((s) => s.seed), ['영어단어', '영어회화']);
    assert.ok(ideas.every((s) => s.tag === '유튜브'));
    assert.equal(store.seeds.find((s) => s.seed === '영어 발음').idea, undefined);
    assert.deepEqual(store.naverAutoRuns, runs);
    assert.equal(store.ideaSeedHistory.length, 2);
    assert.equal(store.dailyUsage['2026-12-05'], 3); // 큰 시드는 구글·유튜브 캐시가 비어 받았고 아이디어 2개도 받음
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

const fakeNaver = (impl) => ({deps: {fetchNaverBrowserAutocomplete: impl}});

test('네이버 자동완성: 검색어 중간 글자에 대한 답은 버리고, 상관없는 결과는 걸러 낸다(12/03 영어 발음 → 영화 사고, 2026-12-06)', async () => {
  const {naverAcAnswerMatches, naverAcRelevance} = await import('../pillar1-keywords.mjs');
  assert.equal(naverAcAnswerMatches('https://ac.search.naver.com/nx/ac?q=%EC%98%81&st=100', '영어 발음'), false); // '영' 한 글자 답
  assert.equal(naverAcAnswerMatches('https://ac.search.naver.com/nx/ac?q=%EC%98%81%EC%96%B4+%EB%B0%9C%EC%9D%8C&st=100', '영어 발음'), true);
  assert.equal(naverAcAnswerMatches('https://ac.search.naver.com/nx/ac?q=%EC%98%81%EC%96%B4%EB%B0%9C%EC%9D%8C', '영어 발음'), true); // 띄어쓰기 무시
  assert.equal(naverAcAnswerMatches('not a url', '영어'), false);
  assert.equal(naverAcRelevance(['영화', '영화순위', '개봉영화'], '영어 발음').ok, false);
  assert.equal(naverAcRelevance(['영어 발음 기호', '영어발음 연습', '영화'], '영어 발음').ok, true);
  assert.equal(naverAcRelevance([], '영어 발음').ok, true);
});

test('runNaverAuto: 검색어와 상관없는 결과는 저장하지 않고 지난 값을 남기며 이유를 적는다', async () => {
  const {runNaverAuto} = await import('../pillar1-keywords.mjs');
  const dir = await mkdtemp(path.join(tmpdir(), 'p1-naver-bad-'));
  try {
    const store = makeStore({seeds: [{seed: '영어 발음', tag: '유튜브'}]});
    store.cache['naver-ac:영어 발음'] = {fetchedAt: iso(20), items: ['영어 발음 기호']};
    await writeStoreFile(dir, store);
    const res = await runNaverAuto({projectDir: dir, now: NOW, pc: 'PC-A', channelSeeds: {'유튜브': ['영어 발음']}, ideaCount: 0, ...fakeNaver(async () => ({blocked: false, results: new Map([['영어 발음', ['영화', '영화순위', '개봉영화']]])}))});
    assert.equal(res.collected, 0);
    assert.match(res.reason, /상관없는 결과.*영어 발음\(영화·영화순위\)/);
    const after = await readStoreFile(dir);
    assert.deepEqual(after.cache['naver-ac:영어 발음'].items, ['영어 발음 기호']);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('runNaverAuto: 없거나 만료된 시드만 받아 14일 캐시에 넣고 시도 기록을 남긴다(0개 항목은 굳히지 않음)', async () => {
  const {runNaverAuto} = await import('../pillar1-keywords.mjs');
  const dir = await mkdtemp(path.join(tmpdir(), 'p1-naver-'));
  try {
    const store = makeStore({seeds: [{seed: '영어 발음', tag: '유튜브', autocompleteCounts: {google: 1, youtube: 1, naver: 0}}]});
    store.cache['naver-ac:영어 발음'] = {fetchedAt: iso(20), items: ['옛것']}; // 만료
    store.cache['naver-ac:영어 듣기'] = {fetchedAt: iso(3), items: ['최신']}; // 신선: 받지 않음
    await writeStoreFile(dir, store);
    let asked = null;
    const channelSeeds = {'유튜브': ['영어 발음', '영어 듣기'], '가전블로그': ['교통카드 안됨']};
    const res = await runNaverAuto({projectDir: dir, now: NOW, pc: 'PC-A', channelSeeds, ideaCount: 1, ...fakeNaver(async (seeds) => {
      asked = seeds;
      return {blocked: false, results: new Map([['영어 발음', ['영어 발음 기호', '영어 발음 연습']], ['영어', []], ['교통카드 안됨', ['교통카드 안됨 해결']]])};
    })});
    assert.deepEqual(asked, ['영어 발음', '영어', '교통카드 안됨']); // 큰 시드(만료) → 오늘 아이디어 → 다른 채널, 신선한 '영어 듣기'는 뺌
    assert.equal(res.ok, true);
    assert.equal(res.collected, 2);
    assert.match(res.reason, /영어/); // 0개 항목 시드 이유가 남음
    const after = await readStoreFile(dir);
    assert.deepEqual(after.cache['naver-ac:영어 발음'].items, ['영어 발음 기호', '영어 발음 연습']);
    assert.equal(after.cache['naver-ac:영어 발음'].fetchedAt, NOW.toISOString());
    assert.equal(after.cache['naver-ac:영어'], undefined); // 빈 결과는 14일 캐시로 굳히지 않는다
    assert.deepEqual(after.cache['naver-ac:영어 듣기'].items, ['최신']);
    assert.equal(after.seeds[0].autocompleteCounts.naver, 2);
    assert.equal(after.naverAutoRuns.length, 1);
    assert.deepEqual(Object.keys(after.naverAutoRuns[0]), ['at', 'pc', 'seeds', 'collected', 'blocked', 'reason']);
    assert.equal(after.naverAutoRuns[0].pc, 'PC-A');
    assert.equal(after.dailyUsage['2026-12-05'], 3);
    // 이어서 다시 돌리면 아이디어 '영어'만 남아 있어 그것만 요청한다
    let asked2 = null;
    await runNaverAuto({projectDir: dir, now: new Date(NOW.getTime() + 60_000), channelSeeds, ideaCount: 1, ...fakeNaver(async (seeds) => { asked2 = seeds; return {blocked: false, results: new Map()}; })});
    assert.deepEqual(asked2, ['영어']);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('runNaverAuto: 보안문자로 막히면 받은 것까지만 저장하고 막힘을 기록하며, 같은 날 다시 시도하지 않는다', async () => {
  const {runNaverAuto} = await import('../pillar1-keywords.mjs');
  const dir = await mkdtemp(path.join(tmpdir(), 'p1-naver-block-'));
  try {
    await writeStoreFile(dir, makeStore());
    const channelSeeds = {'유튜브': ['영어 발음', '영어 듣기']};
    const res = await runNaverAuto({projectDir: dir, now: NOW, channelSeeds, ideaCount: 0, ...fakeNaver(async () => ({blocked: true, reason: '네이버 자동완성 중 보안문자 감지(영어 듣기)', results: new Map([['영어 발음', ['영어 발음 기호']]])}))});
    assert.equal(res.ok, false);
    assert.equal(res.blocked, true);
    assert.equal(res.collected, 1);
    const after = await readStoreFile(dir);
    assert.deepEqual(after.cache['naver-ac:영어 발음'].items, ['영어 발음 기호']);
    assert.equal(after.cache['naver-ac:영어 듣기'], undefined);
    assert.equal(after.naverAutoRuns[0].blocked, true);
    assert.match(after.naverAutoRuns[0].reason, /보안문자/);
    let called = false;
    const again = await runNaverAuto({projectDir: dir, now: new Date(NOW.getTime() + 60_000), channelSeeds, ideaCount: 0, ...fakeNaver(async () => { called = true; return {blocked: false, results: new Map()}; })});
    assert.equal(again.skipped, true);
    assert.equal(called, false);
    assert.equal((await readStoreFile(dir)).naverAutoRuns.length, 1);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('runNaverAuto: 크롬·playwright가 없어 던져도 훅으로 번지지 않고 실패 이유를 기록하며, 받을 것이 없으면 기록 없이 끝난다, 기록은 14번만', async () => {
  const {runNaverAuto, NAVER_AUTO_KEEP} = await import('../pillar1-keywords.mjs');
  const dir = await mkdtemp(path.join(tmpdir(), 'p1-naver-fail-'));
  try {
    const old = Array.from({length: NAVER_AUTO_KEEP}, (_, i) => ({at: iso(30 - i), pc: 'X', seeds: [], collected: 0, blocked: false, reason: `r${i}`}));
    await writeStoreFile(dir, makeStore({naverAutoRuns: old}));
    const channelSeeds = {'유튜브': ['영어 발음']};
    const res = await runNaverAuto({projectDir: dir, now: NOW, channelSeeds, ideaCount: 0, ...fakeNaver(async () => { throw new Error("Cannot find package 'playwright'\n at x"); })});
    assert.equal(res.ok, false);
    assert.equal(res.collected, 0);
    assert.match(res.reason, /^네이버 자동완성 실패: Cannot find package 'playwright'$/);
    const after = await readStoreFile(dir);
    assert.equal(after.naverAutoRuns.length, NAVER_AUTO_KEEP);
    assert.equal(after.naverAutoRuns.at(-1).reason, res.reason);
    assert.equal(after.naverAutoRuns[0].reason, 'r1'); // 가장 오래된 것부터 밀려남
    assert.equal(after.dailyUsage['2026-12-05'], 0); // 요청이 못 나갔으니 하루 상한을 쓰지 않음
    // 모두 최신이면 브라우저를 열지 않고 기록도 늘리지 않는다
    after.cache['naver-ac:영어 발음'] = {fetchedAt: iso(1), items: ['a']};
    await writeStoreFile(dir, after);
    let called = false;
    const none = await runNaverAuto({projectDir: dir, now: NOW, channelSeeds, ideaCount: 0, ...fakeNaver(async () => { called = true; return {results: new Map()}; })});
    assert.equal(none.skipped, true);
    assert.equal(called, false);
    assert.equal((await readStoreFile(dir)).naverAutoRuns.length, NAVER_AUTO_KEEP);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('runNaverAuto: 하루 시드 상한이 다 찼으면 받지 않고 이유를 기록한다', async () => {
  const {runNaverAuto} = await import('../pillar1-keywords.mjs');
  const dir = await mkdtemp(path.join(tmpdir(), 'p1-naver-cap-'));
  try {
    await writeStoreFile(dir, makeStore({dailyUsage: {'2026-12-05': DAILY_SEED_CAP}}));
    let called = false;
    const res = await runNaverAuto({projectDir: dir, now: NOW, channelSeeds: {'유튜브': ['영어 발음']}, ideaCount: 0, ...fakeNaver(async () => { called = true; return {results: new Map()}; })});
    assert.equal(called, false);
    assert.match(res.reason, /상한/);
    assert.deepEqual((await readStoreFile(dir)).naverAutoRuns.at(-1).seeds, []);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('startNaverAutoInBackground: 뒤에서 따로 띄우고 바로 돌아온다, IHM_NO_NAVER_AUTO=1이면 띄우지 않고, 띄우다 실패해도 던지지 않는다', async () => {
  const {startNaverAutoInBackground} = await import('../pillar1-keywords.mjs');
  const calls = [];
  let unref = 0;
  const spawnImpl = (cmd, args, opts) => { calls.push({cmd, args, opts}); return {on() {}, unref() { unref += 1; }}; };
  assert.equal(startNaverAutoInBackground({projectDir: '/p', env: {}, spawnImpl}), true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].cmd, process.execPath);
  assert.ok(calls[0].args[0].endsWith(path.join('scripts', 'pillar1-keywords.mjs')));
  assert.equal(calls[0].args[1], '--naver-auto');
  assert.equal(calls[0].opts.detached, true);
  assert.equal(calls[0].opts.stdio, 'ignore');
  assert.equal(calls[0].opts.windowsHide, true); // 2026-12-05: 빈 콘솔 창은 숨긴다(크롬 창은 headless:false라 그대로 뜸)
  assert.equal(unref, 1);
  assert.equal(startNaverAutoInBackground({projectDir: '/p', env: {IHM_NO_NAVER_AUTO: '1'}, spawnImpl}), false);
  assert.equal(calls.length, 1);
  assert.equal(startNaverAutoInBackground({projectDir: '/p', env: {}, spawnImpl: () => { throw new Error('ENOENT'); }}), false);
});

test('acquireNaverAutoLock: 이미 돌고 있으면 못 잡고, 30분 넘은 잠금은 죽은 것으로 보고 새로 잡는다', async () => {
  const {acquireNaverAutoLock} = await import('../pillar1-keywords.mjs');
  const dir = await mkdtemp(path.join(tmpdir(), 'p1-lock-'));
  try {
    const lock = path.join(dir, 'x.lock');
    assert.equal(acquireNaverAutoLock(lock), true);
    assert.equal(acquireNaverAutoLock(lock), false);
    assert.equal(acquireNaverAutoLock(lock, {nowMs: Date.now() + 31 * 60_000}), true);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('pickIdeaSeeds: 영어 소리 공부와 상관없는 말·어린이 쪽 말은 씨앗으로 고르지 않는다 (12/06 로보카폴리 사고)', async () => {
  const {pickIdeaSeeds, isIdeaSeedOnTopic} = await import('../pillar1-keywords.mjs');
  const store = {cache: {'naver-related:영어 발음': {fetchedAt: iso(1), items: [
    relItem('화상영어', 14330), relItem('오늘의회화', 13210), relItem('로보카폴리', 12100), relItem('어린이도서관', 6390),
    relItem('어린이영어', 6000), relItem('교육', 7260), relItem('여행영어', 9520), relItem('파닉스', 8770),
  ]}}};
  assert.deepEqual(pickIdeaSeeds(store, {count: 10, now: NOW}).map((p) => p.keyword), ['화상영어', '오늘의회화', '여행영어', '파닉스']);
  assert.equal(isIdeaSeedOnTopic('pronunciation'), true);
  assert.equal(isIdeaSeedOnTopic('영어 동요'), false);
});

test('runNaverAuto(2026-12-10): 정상 응답으로 0개가 확인된 시드는 14일 쿨다운(emptyConfirmed)을 저장하고, 응답 미수신·보안문자 차단 시드는 저장하지 않는다', async () => {
  const {runNaverAuto, DEFAULT_CHANNEL_SEEDS} = await import('../pillar1-keywords.mjs');
  assert.ok(DEFAULT_CHANNEL_SEEDS['가전블로그'].includes('세탁기 설치'));
  assert.ok(!DEFAULT_CHANNEL_SEEDS['가전블로그'].includes('가전 설치 공간'));
  const dir = await mkdtemp(path.join(tmpdir(), 'p1-empty-cd-'));
  try {
    await writeStoreFile(dir, makeStore());
    const channelSeeds = {'가전블로그': ['추상 죽은 시드', '지연 미응답 시드']};
    const res = await runNaverAuto({
      projectDir: dir,
      now: NOW,
      channelSeeds,
      ideaCount: 0,
      ...fakeNaver(async () => ({
        blocked: false,
        results: new Map([['추상 죽은 시드', []], ['지연 미응답 시드', []]]),
        emptyConfirmedSeeds: ['추상 죽은 시드'],
      })),
    });
    assert.equal(res.ok, true);
    const after = await readStoreFile(dir);
    assert.equal(after.cache['naver-ac:추상 죽은 시드']?.emptyConfirmed, true);
    assert.deepEqual(after.cache['naver-ac:추상 죽은 시드']?.items, []);
    assert.equal(after.cache['naver-ac:지연 미응답 시드'], undefined);
    assert.match(res.reason, /지연 미응답 시드/);
    assert.doesNotMatch(res.reason, /추상 죽은 시드/);

    // 다음 호출에서는 쿨다운 저장된 '추상 죽은 시드'는 다시 묻지 않고 '지연 미응답 시드'만 재시도한다
    let asked2 = null;
    await runNaverAuto({
      projectDir: dir,
      now: new Date(NOW.getTime() + 60_000),
      channelSeeds,
      ideaCount: 0,
      ...fakeNaver(async (seeds) => {
        asked2 = seeds;
        return {blocked: true, reason: '보안문자', results: new Map([['지연 미응답 시드', []]]), emptyConfirmedSeeds: ['지연 미응답 시드']};
      }),
    });
    assert.deepEqual(asked2, ['지연 미응답 시드']);
    const afterBlocked = await readStoreFile(dir);
    assert.equal(afterBlocked.cache['naver-ac:지연 미응답 시드'], undefined); // 보안문자 차단 때는 쿨다운 미저장
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('readStore·writeStore: 깨진 창고 파일은 빈 창고로 덮어쓰지 않고 멈추며, 저장은 임시 파일을 남기지 않는다(12/15 23→6 사고)', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'p1-store-'));
  try {
    const storePath = path.join(dir, 'pillar1-keywords.json');
    const {writeFile, readdir} = await import('node:fs/promises');
    await writeFile(storePath, '{"version":1,"seeds":[{"seed":"반쯤', 'utf8');
    await assert.rejects(() => readStore(storePath), /덮어쓰지 않음/);
    assert.equal(await readFile(storePath, 'utf8'), '{"version":1,"seeds":[{"seed":"반쯤'); // 원본 그대로
    await writeStore(storePath, {version: 1, seeds: [{seed: 'a'}]});
    assert.equal((await readStore(storePath)).seeds.length, 1);
    await writeFile(storePath, '\uFEFF' + JSON.stringify({version: 1, seeds: [{seed: 'b'}, {seed: 'c'}]}), 'utf8');
    assert.equal((await readStore(storePath)).seeds.length, 2); // BOM 붙은 파일도 읽는다
    assert.deepEqual((await readdir(dir)).filter((f) => f.endsWith('.tmp')), []);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});

test('네이버 자동완성 크롬: 창 없이 켜는 방식을 쓸 수 없으면(윈도우 아님·크롬 없음) null로 예전 방식에 맡긴다', async () => {
  const {launchNaverBackgroundChrome, NAVER_CHROME_PORT} = await import('../pillar1-keywords.mjs');
  assert.equal(NAVER_CHROME_PORT, 9226);
  let launched = 0;
  const launchImpl = () => { launched += 1; };
  assert.equal(await launchNaverBackgroundChrome({}, {platform: 'linux', launchImpl}), null);
  assert.equal(await launchNaverBackgroundChrome({}, {platform: 'win32', chromeCandidates: ['Z:\\없는\\chrome.exe'], launchImpl}), null);
  assert.equal(launched, 0);
});

test('네이버 자동완성 크롬: 크롬이 응답하지 않으면 띄운 것을 닫고 null을 돌려준다', async () => {
  const {launchNaverBackgroundChrome} = await import('../pillar1-keywords.mjs');
  const {writeFile} = await import('node:fs/promises');
  const dir = await mkdtemp(path.join(tmpdir(), 'naver-bg-'));
  try {
    const fakeChrome = path.join(dir, 'chrome.exe');
    await writeFile(fakeChrome, '');
    const launches = [];
    const closes = [];
    const res = await launchNaverBackgroundChrome({}, {
      platform: 'win32', chromeCandidates: [fakeChrome], waitMs: 300,
      launchImpl: (opts) => launches.push(opts),
      fetchFn: async () => { throw new Error('ECONNREFUSED'); },
      closeFn: async (opts) => closes.push(opts),
    });
    assert.equal(res, null);
    assert.equal(launches.length, 1);
    assert.ok(launches[0].args.includes('--remote-debugging-port=9226'));
    assert.ok(launches[0].args.includes('--no-startup-window'));
    assert.ok(launches[0].args.some((a) => a.startsWith('--user-data-dir=') && a.includes('ihm-naver-')));
    assert.deepEqual(closes, [{port: 9226}]);
  } finally {
    await rm(dir, {recursive: true, force: true});
  }
});
