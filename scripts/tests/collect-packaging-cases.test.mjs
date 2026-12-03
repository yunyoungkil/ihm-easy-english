// 썸네일·제목 사례집 새벽 자동 수집기(scripts/collect-packaging-cases.mjs) 단위 테스트. 2026-12-01.
import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {
  isExcludedPopularChannel,
  selectChannelsToScan,
  selectContrastCandidate,
  pickChannelOutlierPair,
  pickCompetitorReportTargets,
  buildPackagingCasePrompt,
  buildCaseRecord,
  collectPackagingCases,
  collectFromOutlierReports,
  isTransientError,
  makeUniqueCaseId,
  SOURCES_FILENAME,
} from '../collect-packaging-cases.mjs';
import {
  validateCases,
  indexLine,
  MAX_ANALYSIS_CHARS,
  MAX_TRANSFER_CHARS,
  MAX_INDEX_LINE_CHARS,
  MAKE_WITH_PREFIXES,
} from '../packaging-cases.mjs';

const NOW = new Date('2026-12-01T00:00:00Z');
const daysAgoIso = (d) => new Date(NOW.getTime() - d * 86_400_000).toISOString();

const mkVid = (videoId, viewCount, {isShort = false, ageDays = 14, title = `영상 ${videoId}`, thumb = true} = {}) => ({
  videoId,
  title,
  channelId: 'UCtestchannel1234567890',
  channelTitle: '테스트 개인 채널',
  viewCount,
  publishedAt: daysAgoIso(ageDays),
  durationSeconds: isShort ? 45 : 420,
  isShort,
  thumbnailUrl: thumb ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null,
  thumbnailUrls: thumb ? [`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`] : [],
});

const mkAiResponse = (overrides = {}) => ({
  thumbText: '큰 제목 한 줄 / 아래 보조 줄',
  credit: 'thumbnail',
  creditWhy: '대조 영상보다 인물 표정과 한 줄 문구 대비가 뚜렷해서 클릭 차이가 난다.',
  contrastDiff: '대조 영상은 설명문만 3줄 썼고, 잘된 영상은 표정 클로즈업과 질문 한 줄만 남겼다.',
  analysis: {
    synergy: '썸네일은 결과를 보여 주고 제목은 이유를 비워 서로 역할을 나눴다.',
    curiosity: '왜 저런 표정을 지었는지 궁금해서 눌러 보게 만든다.',
    clickDesire: '생활 속 손해를 바로 막을 수 있을 것 같아 누른다.',
    camera: '정면 바스트 샷으로 시선을 마주쳤다.',
    graphics: '노란 굵은 글자 한 줄과 어두운 배경 대비.',
    emotion: '놀람, 안도감',
    promise: '확인 전',
    aiLook: '실제 촬영 화면이라 인위적 느낌이 없고 작은 화면에서도 글자가 읽힌다.',
    eyeOrder: {
      first: '인물의 놀란 표정',
      second: '노란 굵은 핵심 글자',
      shrink: '배경 잡동사니를 흐리게 눌렀다',
    },
  },
  transfer: '질문은 제목에 두고 썸네일에는 달라진 장면 하나만 크게 세운다.',
  notTransferable: '출연자의 기존 인지도',
  makeWith: ['knowledge/thumbnail-strategy.md#사례집과 제작 자료에서 출발한다'],
  tags: {
    emotion: ['궁금증'],
    device: ['역할 분담'],
    situation: ['일상 실수'],
  },
  ...overrides,
});

test('isExcludedPopularChannel: 음악·게임·Topic·방송사·예고편을 거르고 개인 채널만 통과시킨다', () => {
  assert.equal(isExcludedPopularChannel({categoryId: '10', channelTitle: '가수', title: '신곡'}), true);
  assert.equal(isExcludedPopularChannel({categoryId: '20', channelTitle: '게이머', title: '게임'}), true);
  assert.equal(isExcludedPopularChannel({categoryId: '22', channelTitle: 'Artist - Topic', title: '노래'}), true);
  assert.equal(isExcludedPopularChannel({categoryId: '25', channelTitle: 'YTN', title: '뉴스 속보'}), true);
  assert.equal(isExcludedPopularChannel({categoryId: '24', channelTitle: 'tvN DRAMA', title: '예고편'}), true);
  assert.equal(isExcludedPopularChannel({categoryId: '1', channelTitle: '무비채널', title: '신작 공식 예고편 최초 공개'}), true);
  assert.equal(isExcludedPopularChannel({categoryId: '22', channelTitle: '살림연구가 김씨', title: '집안 정리 핵심 3가지'}), false);
});

test('selectChannelsToScan: 미스캔(null) 우선, 그다음 오래된 순으로 고른다', () => {
  const list = [
    {channelId: 'c3', lastScannedAt: '2026-11-30T00:00:00Z'},
    {channelId: 'c1', lastScannedAt: null},
    {channelId: 'c4', lastScannedAt: '2026-12-01T00:00:00Z'},
    {channelId: 'c2', lastScannedAt: '2026-11-28T00:00:00Z'},
  ];
  assert.deepEqual(selectChannelsToScan(list, 3).map((c) => c.channelId), ['c1', 'c2', 'c3']);
});

test('pickChannelOutlierPair: 2.5배+ & 표본 5편+ & 대조군이 있을 때만 고르고, preferFormat을 우선한다', () => {
  const ch = {channelId: 'UCtest', title: '이웃채널', genre: '살림·생활'};
  const longs = [
    mkVid('L0', 50000, {isShort: false, ageDays: 10}), // 5배
    mkVid('L1', 10000, {isShort: false, ageDays: 20}),
    mkVid('L2', 9000, {isShort: false, ageDays: 25}),
    mkVid('L3', 11000, {isShort: false, ageDays: 30}),
    mkVid('L4', 10500, {isShort: false, ageDays: 35}),
    mkVid('L5', 9500, {isShort: false, ageDays: 40}),
  ];
  const shorts = [
    mkVid('S0', 40000, {isShort: true, ageDays: 10}), // 4배
    mkVid('S1', 10000, {isShort: true, ageDays: 15}),
    mkVid('S2', 9500, {isShort: true, ageDays: 20}),
    mkVid('S3', 10200, {isShort: true, ageDays: 25}),
    mkVid('S4', 9800, {isShort: true, ageDays: 30}),
    mkVid('S5', 10500, {isShort: true, ageDays: 35}),
  ];
  const pairShort = pickChannelOutlierPair({channel: ch, channelVideos: [...longs, ...shorts], now: NOW, preferFormat: 'SHORTS'});
  assert.equal(pairShort?.target.videoId, 'S0');
  assert.equal(pairShort?.format, 'SHORTS');
  assert.ok(pairShort?.contrast && pairShort.contrast.videoId !== 'S0');

  // 이미 수집됨·쿨다운 영상 제외
  const skipped = pickChannelOutlierPair({
    channel: ch,
    channelVideos: [...longs, ...shorts],
    existingVideoIds: new Set(['S0']),
    failures: {L0: {failedAt: daysAgoIso(2)}},
    now: NOW,
    preferFormat: 'SHORTS',
  });
  assert.equal(skipped, null);

  // 대조군 썸네일이 전부 없으면 탈락
  const noContrastThumb = [
    mkVid('X0', 50000, {isShort: false, ageDays: 10, thumb: true}),
    ...Array.from({length: 5}, (_, i) => mkVid(`X${i + 1}`, 10000, {isShort: false, ageDays: 20 + i, thumb: false})),
  ];
  assert.equal(pickChannelOutlierPair({channel: ch, channelVideos: noContrastThumb, now: NOW}), null);
  assert.equal(selectContrastCandidate(noContrastThumb, noContrastThumb[0], 10000, NOW), null);
});

test('buildPackagingCasePrompt: 두 썸네일 대조와 시너지 vs 인기 주제 판정 질문 및 트렌드 키워드를 포함한다', () => {
  const prompt = buildPackagingCasePrompt({
    target: mkVid('T1', 50000, {title: '진짜 잘된 영상 제목'}),
    contrast: mkVid('C1', 10000, {title: '평소 대조 영상 제목'}),
    channel: {title: '테스트 채널', genre: '살림·생활'},
    numbers: {subs: 120000, channelMedian: 10000, xMedian: 5},
    trendsKeywords: ['김장철', '연말정산'],
  });
  assert.ok(prompt.includes('첫 번째 이미지: 잘된 영상의 썸네일'));
  assert.ok(prompt.includes('두 번째 이미지: 같은 채널'));
  assert.ok(prompt.includes('진짜 잘된 영상 제목'));
  assert.ok(prompt.includes('평소 대조 영상 제목'));
  assert.ok(prompt.includes('썸네일 이미지·썸네일 문구·제목 사이의 시너지'));
  assert.ok(prompt.includes('인기 주제/아이디어'));
  assert.ok(prompt.includes('김장철, 연말정산'));
  assert.ok(!prompt.includes('[해외 채널 추가 지침]'));

  const globalPrompt = buildPackagingCasePrompt({
    target: mkVid('G1', 50000, {title: 'Why Most People Miss This'}),
    contrast: mkVid('G2', 10000, {title: 'Regular Science Video'}),
    channel: {title: 'Veritasium', genre: '해외 과학·지식', region: 'global'},
    numbers: {subs: 20000000, channelMedian: 10000, xMedian: 5},
    trendsKeywords: ['김장철'],
  });
  assert.ok(globalPrompt.includes('[해외 채널 추가 지침]'));
  assert.ok(globalPrompt.includes('한국 3060 피드에 그대로 옮기면'));
  assert.ok(!globalPrompt.includes('김장철'));
});

test('buildCaseRecord + validateCases: 긴 AI 응답·과다 태그도 한도 안으로 잘라 0건으로 통과시킨다', () => {
  const longText = '가'.repeat(500);
  const ai = mkAiResponse({
    credit: 'invalid-credit',
    makeWith: ['wrong/path.md'],
    transfer: '나'.repeat(200),
    tags: {
      emotion: ['놀람', '긴장', '충격'],
      device: ['역할 분담', '숫자 대비', '화살표'],
      situation: ['일상 실수', '장보기', '주방'],
    },
    analysis: {
      ...mkAiResponse().analysis,
      synergy: longText,
      eyeOrder: {first: longText, second: longText, shrink: longText},
    },
  });
  const record = buildCaseRecord({
    id: makeUniqueCaseId({format: 'SHORTS', videoId: 'AbC_123-xyz', existingIds: new Set()}),
    target: mkVid('AbC_123-xyz', 50000, {isShort: true}),
    contrast: mkVid('C1', 10000, {isShort: true}),
    channel: {title: '이웃채널', genre: '살림·생활'},
    numbers: {subs: 10000, channelMedian: 10000, xMedian: 5, peerCount: 5, ageDays: 10},
    ai,
    model: 'gemini-3.5-flash',
    addedAt: '2026-12-01',
    imageRel: 'images/packaging-cases/auto-sh-abc123xyz-default.jpg',
    contrastImageRel: 'images/packaging-cases/auto-sh-abc123xyz-contrast.jpg',
  });

  assert.equal(record.credit, 'unknown');
  assert.ok(record.makeWith.every((m) => MAKE_WITH_PREFIXES.some((p) => m.startsWith(p))));
  assert.ok(record.analysis.synergy.length <= MAX_ANALYSIS_CHARS);
  assert.ok(record.analysis.eyeOrder.first.length <= MAX_ANALYSIS_CHARS);
  assert.ok(record.transfer.length <= MAX_TRANSFER_CHARS);
  assert.ok(indexLine(record).length <= MAX_INDEX_LINE_CHARS);

  const problems = validateCases(
    {schemaVersion: 1, updatedAt: '2026-12-01', cases: [record]},
    {imageExists: () => true},
  );
  assert.deepEqual(problems, []);
});

test('collectPackagingCases: 정상 2편 수집·이미지 저장·lastScannedAt 갱신 및 validateCases 통과', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'pc-collect-ok-'));
  try {
    const dataDir = join(dir, 'data', 'youtube');
    mkdirSync(dataDir, {recursive: true});
    writeFileSync(join(dataDir, 'packaging-cases.json'), JSON.stringify({schemaVersion: 1, updatedAt: '2026-11-25', cases: []}));
    writeFileSync(join(dataDir, SOURCES_FILENAME), JSON.stringify({
      schemaVersion: 1,
      updatedAt: '2026-12-01',
      channels: [
        {channelId: 'UCch1', title: '채널1', genre: '살림·생활', lastScannedAt: null},
        {channelId: 'UCch2', title: '채널2', genre: '건강·의학', lastScannedAt: null},
      ],
      failures: {},
    }));

    const bundles = {
      UCch1: {
        subs: 80000,
        videos: [
          mkVid('SH_HIT_0001', 60000, {isShort: true, ageDays: 10}),
          mkVid('SH_P1', 10000, {isShort: true, ageDays: 15}),
          mkVid('SH_P2', 9500, {isShort: true, ageDays: 20}),
          mkVid('SH_P3', 10200, {isShort: true, ageDays: 25}),
          mkVid('SH_P4', 9800, {isShort: true, ageDays: 30}),
          mkVid('SH_P5', 10500, {isShort: true, ageDays: 35}),
        ],
      },
      UCch2: {
        subs: 150000,
        videos: [
          mkVid('LF_HIT_0002', 80000, {isShort: false, ageDays: 12}),
          mkVid('LF_P1', 20000, {isShort: false, ageDays: 18}),
          mkVid('LF_P2', 19000, {isShort: false, ageDays: 24}),
          mkVid('LF_P3', 21000, {isShort: false, ageDays: 30}),
          mkVid('LF_P4', 19500, {isShort: false, ageDays: 36}),
          mkVid('LF_P5', 20500, {isShort: false, ageDays: 42}),
        ],
      },
    };

    const res = await collectPackagingCases({
      projectDir: dir,
      now: NOW,
      limit: 2,
      channelsPerRun: 4,
      deps: {
        ytKey: 'fake-yt',
        geminiKey: 'fake-gemini',
        fetchChannelBundle: async (id) => bundles[id],
        downloadThumbnail: async () => ({buffer: Buffer.from('fake-jpeg-bytes'), mimeType: 'image/jpeg', ext: 'jpg'}),
        analyzePairWithGemini: async () => ({model: 'gemini-3.5-flash', ai: mkAiResponse()}),
      },
    });

    assert.equal(res.added.length, 2);
    assert.equal(res.scannedChannels, 2);
    const savedLib = JSON.parse(readFileSync(join(dataDir, 'packaging-cases.json'), 'utf8'));
    assert.equal(savedLib.cases.length, 2);
    const imageBase = join(dataDir, 'transform-sheets');
    assert.deepEqual(validateCases(savedLib, {imageExists: (rel) => existsSync(join(imageBase, rel))}), []);
    const imgs = readdirSync(join(imageBase, 'images', 'packaging-cases'));
    assert.equal(imgs.length, 4);
    const savedSources = JSON.parse(readFileSync(join(dataDir, SOURCES_FILENAME), 'utf8'));
    assert.ok(savedSources.channels.every((c) => c.lastScannedAt === NOW.toISOString()));
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('collectPackagingCases: 기준 넘는 후보가 없으면 0편으로 정상 종료한다', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'pc-collect-empty-'));
  try {
    const dataDir = join(dir, 'data', 'youtube');
    mkdirSync(dataDir, {recursive: true});
    writeFileSync(join(dataDir, 'packaging-cases.json'), JSON.stringify({schemaVersion: 1, updatedAt: '2026-11-25', cases: []}));
    writeFileSync(join(dataDir, SOURCES_FILENAME), JSON.stringify({
      schemaVersion: 1,
      updatedAt: '2026-12-01',
      channels: [{channelId: 'UCch1', title: '채널1', genre: '살림·생활', lastScannedAt: null}],
      failures: {},
    }));

    const res = await collectPackagingCases({
      projectDir: dir,
      now: NOW,
      deps: {
        ytKey: 'fake-yt',
        geminiKey: 'fake-gemini',
        fetchChannelBundle: async () => ({
          subs: 10000,
          videos: [1, 2, 3, 4, 5, 6].map((i) => mkVid(`N${i}`, 10000 + i * 100, {ageDays: 10 + i})),
        }),
      },
    });

    assert.equal(res.added.length, 0);
    assert.match(res.note, /새 사례 없음/);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('collectPackagingCases: 일시 오류(429)는 쿨다운 기록 없이 시스템 오류로 알리고, 검사 실패 시 이미지를 지운다', async () => {
  assert.equal(isTransientError('Gemini 429 RESOURCE_EXHAUSTED'), true);
  const dir = mkdtempSync(join(tmpdir(), 'pc-collect-err-'));
  try {
    const dataDir = join(dir, 'data', 'youtube');
    mkdirSync(dataDir, {recursive: true});
    writeFileSync(join(dataDir, 'packaging-cases.json'), JSON.stringify({schemaVersion: 1, updatedAt: '2026-11-25', cases: []}));
    writeFileSync(join(dataDir, SOURCES_FILENAME), JSON.stringify({
      schemaVersion: 1,
      updatedAt: '2026-12-01',
      channels: [{channelId: 'UCch1', title: '채널1', genre: '살림·생활', lastScannedAt: null}],
      failures: {},
    }));

    const bundle = {
      subs: 50000,
      videos: [
        mkVid('ERR_VID_001', 60000, {isShort: true, ageDays: 10}),
        mkVid('P1', 10000, {isShort: true, ageDays: 15}),
        mkVid('P2', 9500, {isShort: true, ageDays: 20}),
        mkVid('P3', 10200, {isShort: true, ageDays: 25}),
        mkVid('P4', 9800, {isShort: true, ageDays: 30}),
        mkVid('P5', 10500, {isShort: true, ageDays: 35}),
      ],
    };

    // 1) 일시 오류 429 -> throw + failures 미기록
    await assert.rejects(
      () => collectPackagingCases({
        projectDir: dir,
        now: NOW,
        deps: {
          ytKey: 'fake-yt',
          geminiKey: 'fake-gemini',
          fetchChannelBundle: async () => bundle,
          downloadThumbnail: async () => ({buffer: Buffer.from('jpg'), mimeType: 'image/jpeg', ext: 'jpg'}),
          analyzePairWithGemini: async () => { throw new Error('Gemini 429 rate limit'); },
        },
      }),
      /자동 수집 실패/,
    );
    let src = JSON.parse(readFileSync(join(dataDir, SOURCES_FILENAME), 'utf8'));
    assert.equal(src.failures.ERR_VID_001, undefined);

    // 2) 유효성 검사 실패(thumbText 비어 있음 등) -> 이미지 삭제 + failures 기록
    const resInvalid = await collectPackagingCases({
      projectDir: dir,
      now: NOW,
      deps: {
        ytKey: 'fake-yt',
        geminiKey: 'fake-gemini',
        fetchChannelBundle: async () => bundle,
        downloadThumbnail: async () => ({buffer: Buffer.from('jpg'), mimeType: 'image/jpeg', ext: 'jpg'}),
        analyzePairWithGemini: async () => ({model: 'gemini-3.5-flash', ai: mkAiResponse({thumbText: ''})}),
      },
    });
    assert.equal(resInvalid.added.length, 0);
    assert.equal(resInvalid.rejected.length, 1);
    const imgDir = join(dataDir, 'transform-sheets', 'images', 'packaging-cases');
    const leftover = existsSync(imgDir) ? readdirSync(imgDir) : [];
    assert.deepEqual(leftover, [], '검사 실패 시 내려받은 이미지 파일을 남기지 않는다');
    src = JSON.parse(readFileSync(join(dataDir, SOURCES_FILENAME), 'utf8'));
    assert.ok(src.failures.ERR_VID_001?.failedAt);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('pickCompetitorReportTargets + collectFromOutlierReports: 보유 v2 3배+ 리포트를 쇼츠 우선·채널 다양화해 사례집으로 승격한다', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'pc-from-rep-'));
  try {
    const dataDir = join(dir, 'data', 'youtube');
    const repDir = join(dataDir, 'competitor-hub-v2', 'items');
    mkdirSync(repDir, {recursive: true});
    writeFileSync(join(dataDir, 'packaging-cases.json'), JSON.stringify({schemaVersion: 1, updatedAt: '2026-12-01', cases: []}));
    writeFileSync(join(dataDir, SOURCES_FILENAME), JSON.stringify({schemaVersion: 1, updatedAt: '2026-12-01', channels: [], failures: {}}));

    const writeRep = (videoId, extra) => {
      const m = extra?.meta || {};
      const dur = m.durationSeconds ?? 45;
      const ratioMethod = 'ratioMethod' in (extra || {}) ? extra.ratioMethod : 'peer-median-views-v2';
      const ratioStatus = 'ratioStatus' in (extra || {}) ? extra.ratioStatus : 'ok';
      const outlierRatio = 'outlierRatio' in (extra || {}) ? extra.outlierRatio : 10;
      return writeFileSync(join(repDir, `${videoId}.json`), JSON.stringify({
        videoId,
        format: dur <= 180 ? '쇼츠' : '롱폼',
        title: m.title || `제목 ${videoId}`,
        channelId: m.channelId || 'UCchA',
        channelTitle: m.channelTitle || '채널A',
        publishedAt: m.publishedAt || daysAgoIso(20),
        durationSec: dur,
        stats: {viewCount: m.viewCount || 100000},
        ratio: {outlierRatio, ratioMethod, ratioStatus},
      }));
    };

    writeRep('SH_A1', {outlierRatio: 50, meta: {title: '쇼츠 A1', channelId: 'UCchA', channelTitle: '채널A', durationSeconds: 40, viewCount: 500000, publishedAt: daysAgoIso(20)}});
    writeRep('SH_A2', {outlierRatio: 40, meta: {title: '쇼츠 A2', channelId: 'UCchA', channelTitle: '채널A', durationSeconds: 45, viewCount: 400000, publishedAt: daysAgoIso(25)}});
    writeRep('SH_B1', {outlierRatio: 15, meta: {title: '쇼츠 B1', channelId: 'UCchB', channelTitle: '채널B', durationSeconds: 50, viewCount: 150000, publishedAt: daysAgoIso(20)}});
    writeRep('LF_C1', {outlierRatio: 80, meta: {title: '롱폼 C1', channelId: 'UCchC', channelTitle: '채널C', durationSeconds: 600, viewCount: 800000, publishedAt: daysAgoIso(20)}});
    writeRep('OLD_SKIP', {ratioMethod: null, ratioStatus: null, outlierRatio: 999});

    // 1) pickCompetitorReportTargets: 쇼츠 우선 + 같은 채널 1편씩 먼저
    const picked = pickCompetitorReportTargets(dir, {now: NOW, limit: 3});
    assert.deepEqual(picked.map((p) => p.videoId), ['SH_A1', 'SH_B1', 'LF_C1']);

    // 2) collectFromOutlierReports: 1편 승격 → source='competitor', validateCases 통과
    const res = await collectFromOutlierReports({
      projectDir: dir,
      now: NOW,
      limit: 1,
      deps: {
        ytKey: 'fake-yt',
        geminiKey: 'fake-gemini',
        fetchChannelBundle: async (chId) => ({
          subs: 30000,
          videos: [
            mkVid('SH_A1', 500000, {isShort: true, ageDays: 20}),
            mkVid('CONTRAST_A', 10000, {isShort: true, ageDays: 25}),
            mkVid('CONTRAST_A2', 11000, {isShort: true, ageDays: 30}),
            mkVid('CONTRAST_A3', 9500, {isShort: true, ageDays: 35}),
            mkVid('CONTRAST_A4', 9800, {isShort: true, ageDays: 40}),
            mkVid('CONTRAST_A5', 10200, {isShort: true, ageDays: 45}),
          ],
        }),
        downloadThumbnail: async () => ({buffer: Buffer.from('fake-jpg'), mimeType: 'image/jpeg', ext: 'jpg'}),
        analyzePairWithGemini: async () => ({model: 'gemini-3.5-flash', ai: mkAiResponse()}),
      },
    });
    assert.equal(res.added.length, 1);
    assert.equal(res.added[0].videoId, 'SH_A1');
    const savedLib = JSON.parse(readFileSync(join(dataDir, 'packaging-cases.json'), 'utf8'));
    assert.equal(savedLib.cases[0].source, 'competitor');
    const imageBase = join(dataDir, 'transform-sheets');
    assert.deepEqual(validateCases(savedLib, {imageExists: (rel) => existsSync(join(imageBase, rel))}), []);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});
