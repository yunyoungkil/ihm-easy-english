import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  classifyKeywordDrawer,
  classifyKeywords,
  collectMultiSourceKeywords,
  computeKeywordTiersAndCrossCheck,
  extractAudienceDnaKeywords,
  heuristicTriageKeyword,
  runBlogPreWriteFirewall,
  runKeywordTriage,
  runYoutubePrePlanFirewall,
} from '../keyword-triage.mjs';
import { renderKeywordTriage } from '../next-episode-input.mjs';

function makeTempProject() {
  const dir = mkdtempSync(join(tmpdir(), 'kw-triage-'));
  mkdirSync(join(dir, 'data/youtube'), { recursive: true });
  return dir;
}

test('collectMultiSourceKeywords merges 4 sources and deduplicates case-insensitively', () => {
  const dir = makeTempProject();
  try {
    writeFileSync(
      join(dir, 'data/youtube/market-demand.json'),
      JSON.stringify({
        byKeyword: {
          영단어: { searchVolume: 120, channelCount: 4 },
          'bts reaction': { searchVolume: 900 },
        },
        d7AutonomousCycle: { discoveredKeywords: ['영단어', '발음 테스트'] },
      })
    );
    writeFileSync(
      join(dir, 'data/youtube/analytics-latest.json'),
      JSON.stringify({
        searchTerms: [
          { term: '발음 테스트', views: 250, impressions: 1200 },
          { term: 'right light', views: 30 },
        ],
      })
    );
    writeFileSync(
      join(dir, 'data/youtube/audience-dna.json'),
      JSON.stringify({
        entries: [{ keyword: '어순 감각', segment: '초급' }, { topic: 'Right Light' }],
      })
    );
    writeFileSync(
      join(dir, 'data/youtube/naver-trends.json'),
      JSON.stringify(['원어민 뉘앙스', '생활 영어'])
    );

    const items = collectMultiSourceKeywords(dir);
    const byLower = new Map(items.map((x) => [x.keyword.toLowerCase(), x]));
    assert.equal(byLower.has('영단어'), true);
    assert.deepEqual(byLower.get('영단어').sources.sort(), ['market-demand', 'market-demand-discovered'].sort());
    assert.equal(byLower.get('right light').sources.length, 2);
    assert.equal(byLower.has('원어민 뉘앙스'), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('heuristicTriageKeyword filters entertainment noise and keeps learning terms', () => {
  assert.equal(heuristicTriageKeyword('bts reaction').status, 'exclude');
  assert.equal(heuristicTriageKeyword('zlet-kytjly - 갑자기 난리남').status, 'exclude');
  assert.equal(heuristicTriageKeyword('이해하면 쉬운영어').status, 'exclude');
  assert.equal(heuristicTriageKeyword('발음 테스트').status, 'keep');
  assert.equal(heuristicTriageKeyword('right light').status, 'keep');
  assert.equal(heuristicTriageKeyword('트렌드 추천').status, 'hold');
});

test('classifyKeywords respects manual overrides first and falls back to heuristic', async () => {
  const items = [
    { keyword: 'bts reaction', sources: ['market-demand'], metrics: {} },
    { keyword: '미드 표현', sources: ['naver-trends'], metrics: {} },
  ];
  const out = await classifyKeywords(items, {
    overrides: { 'bts reaction': { status: 'keep', reason: '대표님 수동 확정' } },
    useAi: false,
  });
  assert.equal(out[0].status, 'keep');
  assert.equal(out[0].method, 'override');
  assert.equal(out[1].status, 'keep');
  assert.equal(out[1].method, 'heuristic');
});

test('computeKeywordTiersAndCrossCheck handles object-map studioResearch.candidates and 3-way match', () => {
  const classified = [
    { keyword: '발음', status: 'keep', sources: ['youtube-analytics'], metrics: { views: 300, impressions: 1500 } },
    { keyword: '전치사', status: 'keep', sources: ['naver-trends'], metrics: { views: 10 } },
    { keyword: '시제', status: 'keep', sources: ['market-demand'], metrics: { views: 20 } },
    { keyword: '관사', status: 'keep', sources: ['market-demand'], metrics: { views: 5 } },
  ];
  const studioResearch = {
    candidates: {
      v1: { title: '원어민 발음 비밀', source: 'feed' },
      v2: { title: '발음 헷갈림 정리', source: 'search' },
      v3: { title: '전치사 그림으로 이해', source: 'feed' },
      v4: { title: '시제 한 번에', fromSearch: true },
    },
  };
  const marketDemand = {
    byKeyword: {
      관사: { recentUploadCount: 4 },
    },
  };

  const { tiers, crossCheck } = computeKeywordTiersAndCrossCheck(classified, studioResearch, marketDemand);
  assert.equal(tiers.harvest.length, 1);
  assert.equal(tiers.harvest[0].keyword, '발음');
  assert.equal(tiers.rest.length, 1);
  assert.equal(tiers.rest[0].keyword, '관사');
  assert.equal(tiers.explore.length, 2);

  const byKw = Object.fromEntries(crossCheck.map((r) => [r.keyword, r]));
  assert.equal(byKw['발음'].match, 'both');
  assert.equal(byKw['전치사'].match, 'feed_only');
  assert.equal(byKw['시제'].match, 'search_only');
  assert.equal(byKw['관사'].match, 'none');
});

test('runYoutubePrePlanFirewall blocks stale, excluded, duplicate, and empty inputs', () => {
  const freshIso = new Date().toISOString();
  const staleIso = new Date(Date.now() - 60 * 3600 * 1000).toISOString();

  assert.equal(runYoutubePrePlanFirewall({ triageData: null, topic: 'a' }).ok, false);
  assert.equal(runYoutubePrePlanFirewall({ triageData: { updatedAt: staleIso, items: [] }, topic: '발음' }).ok, false);

  const triageData = {
    updatedAt: freshIso,
    items: [
      { keyword: 'bts reaction', status: 'exclude', reason: '잡음' },
      { keyword: '트렌드', status: 'hold', reason: '보류' },
    ],
    recentTopics: ['already covered'],
  };
  assert.equal(runYoutubePrePlanFirewall({ triageData, topic: '', keyword: '' }).ok, false);
  assert.equal(runYoutubePrePlanFirewall({ triageData, topic: '테스트', keyword: 'bts reaction' }).ok, false);
  assert.equal(runYoutubePrePlanFirewall({ triageData, topic: 'Already Covered', keyword: '발음' }).ok, false);

  const okRes = runYoutubePrePlanFirewall({ triageData, topic: '새로운 주제', keyword: '트렌드' });
  assert.equal(okRes.ok, true);
  assert.equal(okRes.warnings.length, 1);
});

test('runBlogPreWriteFirewall blocks copied HTML/long text, missing sources, and duplicate topics', () => {
  assert.equal(
    runBlogPreWriteFirewall({
      html: '<p>남의 블로그 본문 복사</p>',
      topic: '공기청정기 비교',
      sourceHints: ['https://official.example.com'],
    }).ok,
    false
  );
  assert.equal(
    runBlogPreWriteFirewall({
      html: '가'.repeat(301),
      topic: '공기청정기 비교',
      sourceHints: ['https://official.example.com'],
    }).ok,
    false
  );
  assert.equal(
    runBlogPreWriteFirewall({
      html: '스펙: 22평형, CADR 450',
      topic: '공기청정기 비교',
      sourceHints: [],
    }).ok,
    false
  );
  assert.equal(
    runBlogPreWriteFirewall({
      html: '스펙: 22평형',
      topic: '이미 쓴 주제',
      sourceHints: ['https://official.example.com'],
      existingSlugsOrTopics: ['이미 쓴 주제'],
    }).ok,
    false
  );
  assert.equal(
    runBlogPreWriteFirewall({
      html: '스펙: 22평형, 소비전력 35W',
      topic: '새 가전 스펙 정리',
      keyword: '가전 스펙',
      sourceHints: ['https://official.example.com'],
      existingSlugsOrTopics: ['다른 주제'],
    }).ok,
    true
  );
});

test('runKeywordTriage writes output file when write=true', async () => {
  const dir = makeTempProject();
  try {
    writeFileSync(join(dir, 'data/youtube/market-demand.json'), JSON.stringify({ byKeyword: { 영단어: {} } }));
    const res = await runKeywordTriage(dir, { useAi: false, nowIso: '2026-12-02T00:00:00.000Z' });
    assert.equal(res.counts.total, 1);
    assert.equal(res.counts.keep, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('runKeywordTriage reads insightTrafficSourceDetail, keeps 영단어/파닉스, and excludes noise', async () => {
  const dir = makeTempProject();
  try {
    writeFileSync(join(dir, 'data/youtube/market-demand.json'), JSON.stringify({ byKeyword: { 파닉스: {} } }));
    writeFileSync(
      join(dir, 'data/youtube/analytics-latest.json'),
      JSON.stringify({
        searchTerms: [
          { insightTrafficSourceDetail: '영단어', views: 203 },
          { insightTrafficSourceDetail: '울타이트리프팅', views: 3 },
          { insightTrafficSourceDetail: '봄웜 메이크업', views: 2 },
          { insightTrafficSourceDetail: 'bts reaction', views: 2 },
        ],
      })
    );
    const res = await runKeywordTriage(dir, { useAi: false, nowIso: '2026-12-02T00:00:00.000Z' });
    const byKw = Object.fromEntries(res.items.map((x) => [x.keyword, x]));
    assert.equal(byKw['영단어']?.status, 'keep');
    assert.equal(byKw['파닉스']?.status, 'keep');
    assert.equal(byKw['울타이트리프팅']?.status, 'exclude');
    assert.equal(byKw['봄웜 메이크업']?.status, 'exclude');
    assert.equal(byKw['bts reaction']?.status, 'exclude');
    assert.equal(res.tiers.harvest.some((x) => x.keyword === '영단어'), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('extractAudienceDnaKeywords extracts specific English expressions and genuine learning vocab while dropping noise', () => {
  assert.deepEqual(
    extractAudienceDnaKeywords({ type: 'vocabulary', text: '흘려듣기', occurrences: 3 }),
    ['흘려듣기']
  );
  assert.deepEqual(
    extractAudienceDnaKeywords({ type: 'vocabulary', text: '조카랑 실랑이', occurrences: 2 }),
    []
  );
  assert.deepEqual(
    extractAudienceDnaKeywords({
      type: 'question',
      text: "💬 'You lost me'와 'I'm not following you'는 완전히 같은 의미로 대체 가능한가요?",
      occurrences: 1,
    }),
    ['You lost me', "I'm not following you"]
  );
  const askedWords = extractAudienceDnaKeywords({
    type: 'painPoint',
    text: "asked, rural처럼 특정 자음 연결 소리에서 혀가 꼬임 - 💬 'asked가 어려워요'",
    occurrences: 1,
  });
  assert.equal(askedWords.includes('asked'), true);
  assert.equal(askedWords.includes('rural'), true);
  assert.deepEqual(
    extractAudienceDnaKeywords({ type: 'question', text: '강아지 견종 Labrador와 Poodle 이름 유래', occurrences: 1 }),
    []
  );
});

test('collectMultiSourceKeywords handles empty and populated english-search-console.json', () => {
  const dir = makeTempProject();
  try {
    mkdirSync(join(dir, 'data/blog'), { recursive: true });
    writeFileSync(join(dir, 'data/blog/english-search-console.json'), JSON.stringify({ queries: [] }));
    assert.equal(collectMultiSourceKeywords(dir).length, 0);

    writeFileSync(
      join(dir, 'data/blog/english-search-console.json'),
      JSON.stringify({ queries: [{ query: '영어 발음 규칙', impressions: 120, clicks: 8 }] })
    );
    const items = collectMultiSourceKeywords(dir);
    assert.equal(items.length, 1);
    assert.deepEqual(items[0].sources, ['english-search-console']);
    assert.equal(items[0].metrics.impressions, 120);
    assert.equal(items[0].metrics.clicks, 8);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('classifyKeywordDrawer separates broad topics (drawer A) and specific materials (drawer B)', () => {
  assert.equal(classifyKeywordDrawer('영어공부법'), 'broad_topic');
  assert.equal(classifyKeywordDrawer('기초영어'), 'broad_topic');
  assert.equal(classifyKeywordDrawer('파닉스'), 'broad_topic');
  assert.equal(classifyKeywordDrawer('You lost me'), 'specific_material');
  assert.equal(classifyKeywordDrawer('asked'), 'specific_material');
  assert.equal(classifyKeywordDrawer('영어 연음 축약'), 'specific_material');
  assert.equal(classifyKeywordDrawer('발음 테스트'), 'specific_material');
});

test('runKeywordTriage attaches real Naver volumes, preserves <10 without fabrication, and handles errors', async () => {
  const dir = makeTempProject();
  try {
    writeFileSync(
      join(dir, 'data/youtube/market-demand.json'),
      JSON.stringify({
        byKeyword: {
          영단어: {},
          '영어 연음 축약': {},
          '영어 왕초보, 어디서부터 시작하죠?': {},
        },
      })
    );

    const mockLookup = async (keywords) => {
      assert.equal(keywords.includes('영어 왕초보, 어디서부터 시작하죠?'), false);
      return new Map([
        ['영단어', { found: true, pc: 1000, mobile: 4000, total: 5000, lowerBound: false, compIdx: '높음' }],
        ['영어연음축약', { found: true, pc: '<10', mobile: '<10', total: 0, lowerBound: true, compIdx: '낮음' }],
      ]);
    };

    const res = await runKeywordTriage(dir, {
      useAi: false,
      fetchNaverVolume: true,
      lookupVolumesImpl: mockLookup,
      nowIso: '2026-12-02T00:00:00.000Z',
    });
    assert.equal(res.naverVolumeStatus.queried, 2);
    assert.equal(res.naverVolumeStatus.matched, 2);
    assert.equal(res.naverVolumeStatus.skipped, 1);
    assert.equal(res.counts.broadTopic >= 1, true);
    assert.equal(res.counts.specificMaterial >= 1, true);

    const byKw = Object.fromEntries(res.items.map((x) => [x.keyword, x]));
    assert.equal(byKw['영단어'].metrics.naverVolume.total, 5000);
    assert.equal(byKw['영단어'].metrics.searchVolume, 5000);
    assert.equal(byKw['영어 연음 축약'].metrics.naverVolume.total, 0);
    assert.equal(byKw['영어 연음 축약'].metrics.naverVolume.lowerBound, true);
    assert.equal(byKw['영어 연음 축약'].metrics.searchVolume, undefined);

    const errDir = makeTempProject();
    try {
      writeFileSync(join(errDir, 'data/youtube/market-demand.json'), JSON.stringify({ byKeyword: { 영단어: {} } }));
      const errRes = await runKeywordTriage(errDir, {
        useAi: false,
        fetchNaverVolume: true,
        lookupVolumesImpl: async () => {
          throw new Error('auth missing');
        },
        nowIso: '2026-12-02T00:00:00.000Z',
      });
      assert.equal(errRes.naverVolumeStatus.error, 'auth missing');
    } finally {
      rmSync(errDir, { recursive: true, force: true });
    }
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('renderKeywordTriage renders drawer A, drawer B-1, drawer B-2, Naver volume, and firewall freshness', () => {
  const now = new Date('2026-12-02T12:00:00.000Z');
  const lines = renderKeywordTriage(
    {
      updatedAt: '2026-12-02T10:00:00.000Z',
      recentTopics: ['ep11-gonna', 'GOING TO를 원어민처럼 읽으면 GONNA가 됩니다'],
      counts: { total: 3, keep: 3, hold: 0, exclude: 0, harvest: 1, explore: 2, rest: 0, broadTopic: 1, specificMaterial: 2, recentTopics: 2 },
      naverVolumeStatus: { enabled: true, queried: 2, matched: 2, skipped: 0, error: null },
      drawers: {
        broadTopic: [
          { keyword: '영단어', tier: 'harvest', sources: ['youtube-analytics'], metrics: { views: 203, naverVolume: { total: 5000, lowerBound: false } } },
        ],
        specificMaterial: [
          { keyword: 'asked', tier: 'explore', sources: ['audience-dna'], metrics: { naverVolume: { total: 0, lowerBound: true } } },
          { keyword: 'You lost me', tier: 'explore', sources: ['audience-dna'], metrics: {} },
        ],
      },
      crossCheck: [{ keyword: '영단어', tier: 'harvest', match: 'none', priorityScore: 3 }],
    },
    now
  ).join('\n');

  assert.equal(lines.includes('방화벽: 통과(최신 · 기출 중복 차단 2건)'), true);
  assert.equal(lines.includes('서랍 A · 큰 주제'), true);
  assert.equal(lines.includes('서랍 B-1 · 구체 단어·발음'), true);
  assert.equal(lines.includes('서랍 B-2 · 시청자 구문·고민 표현'), true);
  assert.equal(lines.includes('You lost me'), true);
  assert.equal(lines.includes('네이버 월 5,000회'), true);
  assert.equal(lines.includes('네이버 월 <10'), true);
});

test('heuristicTriageKeyword keeps 흘려듣기/입근육 and excludes 듀로/모몽가/벽 통과/슈뻘맨/아이언하트', () => {
  assert.equal(heuristicTriageKeyword('흘려듣기').status, 'keep');
  assert.equal(heuristicTriageKeyword('입근육').status, 'keep');
  for (const noise of ['듀로', '모몽가', '벽 통과', '슈뻘맨', '아이언하트']) {
    assert.equal(heuristicTriageKeyword(noise).status, 'exclude');
  }
});

test('runKeywordTriage populates recentTopics from idea-board-history.json so firewall blocks covered topics', async () => {
  const dir = makeTempProject();
  try {
    writeFileSync(join(dir, 'data/youtube/market-demand.json'), JSON.stringify({ byKeyword: { 영단어: {} } }));
    writeFileSync(
      join(dir, 'data/youtube/idea-board-history.json'),
      JSON.stringify({
        entries: [{ topic: '버튼과 커튼의 삼켜지는 T', episodeSlug: 'ep33-shorts-swallowed-t' }],
      })
    );
    const res = await runKeywordTriage(dir, { useAi: false, nowIso: new Date().toISOString() });
    assert.equal(res.recentTopics.includes('버튼과 커튼의 삼켜지는 T'), true);
    assert.equal(res.recentTopics.includes('ep33-shorts-swallowed-t'), true);

    const fwBlocked = runYoutubePrePlanFirewall({ triageData: res, topic: '버튼과 커튼의 삼켜지는 T', keyword: '영단어' });
    assert.equal(fwBlocked.ok, false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
