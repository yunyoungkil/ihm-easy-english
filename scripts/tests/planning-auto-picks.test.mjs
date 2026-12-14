import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {
  ALLOWED_TECH_CLUSTERS,
  AUTO_PICKS_REL,
  MAX_ENGLISH_PICKS,
  MAX_TECH_PICKS,
  MAX_TOTAL_PICKS,
  MAX_YOUTUBE_PICKS,
  buildAutoPicks,
  loadAutoPicks,
  writeAutoPicks,
} from '../planning-auto-picks.mjs';

function writeJson(base, rel, obj) {
  const full = join(base, rel);
  mkdirSync(join(full, '..'), {recursive: true});
  writeFileSync(full, `${JSON.stringify(obj, null, 2)}\n`, 'utf8');
}

function writeRaw(base, rel, text) {
  const full = join(base, rel);
  mkdirSync(join(full, '..'), {recursive: true});
  writeFileSync(full, text, 'utf8');
}

function makeFixtureRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'auto-picks-'));

  // 1) 유튜브 경쟁 허브 items (기준 시각: 2026-12-15T01:00:00+09:00)
  // 유효 후보 1: 10일 전 공개, 8.5배 (급상승 + 시청자 고민 연결)
  writeJson(dir, 'data/youtube/competitor-hub-v2/items/VID_YT_1.json', {
    videoId: 'VID_YT_1',
    format: '롱폼',
    adTier: 'clean',
    title: 'comfort 발음 원어민이 줄여 읽는 이유',
    matchedKeyword: 'comfort 발음',
    channelTitle: '영어소리연구소',
    publishedAt: '2026-12-05T10:00:00Z',
    stats: {viewCount: 85000},
    ratio: {outlierRatio: 8.5},
  });
  // 유효 후보 2: 20일 전 공개, 4.2배 (상시형)
  writeJson(dir, 'data/youtube/competitor-hub-v2/items/VID_YT_2.json', {
    videoId: 'VID_YT_2',
    format: '쇼츠',
    adTier: 'clean',
    title: 'schedule 영국식 vs 미국식 차이',
    matchedKeyword: 'schedule 발음',
    channelTitle: '발음노트',
    publishedAt: '2026-11-25T10:00:00Z',
    stats: {viewCount: 42000},
    ratio: {outlierRatio: 4.2},
  });
  // 유효 후보 3: 22일 전 공개, 3.5배 (VID_YT_2와 영어 단어 schedule 겹침 테스트용)
  writeJson(dir, 'data/youtube/competitor-hub-v2/items/VID_YT_DUP_WORD.json', {
    videoId: 'VID_YT_DUP_WORD',
    format: '쇼츠',
    adTier: 'clean',
    title: 'schedule 단어 강세 주의점',
    matchedKeyword: 'schedule 강세',
    channelTitle: '다른채널',
    publishedAt: '2026-11-23T10:00:00Z',
    stats: {viewCount: 15000},
    ratio: {outlierRatio: 3.5},
  });
  // 유효 후보 4: 25일 전 공개, 3.2배 (상시형, 영어 단어 안 겹침)
  writeJson(dir, 'data/youtube/competitor-hub-v2/items/VID_YT_3.json', {
    videoId: 'VID_YT_3',
    format: '롱폼',
    adTier: 'clean',
    title: 'mountain 코로 넘기는 T 소리 원리',
    matchedKeyword: 'mountain 발음',
    channelTitle: '소리꿀팁',
    publishedAt: '2026-11-20T10:00:00Z',
    stats: {viewCount: 31000},
    ratio: {outlierRatio: 3.2},
  });
  // 제외: 최근 30일 초과 (45일 전)
  writeJson(dir, 'data/youtube/competitor-hub-v2/items/VID_OLD.json', {
    videoId: 'VID_OLD',
    format: '롱폼',
    adTier: 'clean',
    title: '오래된 고배수 영상',
    channelTitle: '옛날채널',
    publishedAt: '2026-10-30T10:00:00Z',
    ratio: {outlierRatio: 25.0},
  });
  // 제외: 3배 미만 (2.9배)
  writeJson(dir, 'data/youtube/competitor-hub-v2/items/VID_LOW.json', {
    videoId: 'VID_LOW',
    format: '롱폼',
    adTier: 'clean',
    title: '저배수 영상',
    channelTitle: '일반채널',
    publishedAt: '2026-12-10T10:00:00Z',
    ratio: {outlierRatio: 2.9},
  });
  // 제외: 비교육 클립(유아 파닉스송)
  writeJson(dir, 'data/youtube/competitor-hub-v2/items/VID_KIDS.json', {
    videoId: 'VID_KIDS',
    format: '쇼츠',
    adTier: 'clean',
    title: '파닉스송 알파벳 놀이',
    channelTitle: '비비파닉스',
    publishedAt: '2026-12-12T10:00:00Z',
    ratio: {outlierRatio: 50.0},
  });
  // 제외: 최근 소재 중복 (chocolate)
  writeJson(dir, 'data/youtube/competitor-hub-v2/items/VID_OVERLAP.json', {
    videoId: 'VID_OVERLAP',
    format: '쇼츠',
    adTier: 'clean',
    title: 'chocolate 발음 다시 보기',
    channelTitle: '겹침채널',
    publishedAt: '2026-12-13T10:00:00Z',
    ratio: {outlierRatio: 90.0},
  });
  // 제외: 실시간 일반 트렌드(korean-trends.json)는 추천 소재에 절대 들어가지 않아야 함
  writeJson(dir, 'data/youtube/korean-trends.json', {
    collectedAt: '2026-12-14T10:00:00Z',
    googleTrends: [{keyword: 'TREND_ONLY_KEYWORD_SHOULD_NOT_APPEAR'}],
    youtubePopular: [{videoId: 'TREND_VID', title: 'TREND_ONLY_VIDEO_SHOULD_NOT_APPEAR'}],
  });

  // 시청자 고민
  writeJson(dir, 'data/youtube/competitor-hub-v2/audience-needs.json', {
    version: 1,
    entries: [
      {
        type: 'question',
        text: 'comfort 같은 긴 단어 중간 모음이 왜 안 들리나요?',
        occurrences: 7,
        sources: [{videoId: 'VID_YT_1', sourceType: 'outlierComment'}],
      },
      {
        type: 'painPoint',
        text: 'mountain 읽을 때 T를 너무 세게 읽게 됩니다',
        occurrences: 3,
        sources: [{videoId: 'OTHER', sourceType: 'outlierComment'}],
      },
    ],
  });

  // 2) 가전 블로그 (2갈래 안 + 1.15배↑ + 중복 제외)
  writeJson(dir, 'data/blog/naver-trends-cache.json', {
    upcomingMonth: 1,
    items: [
      // 갈래 밖 -> 제외
      {
        topicId: 'tv-mirroring-out',
        cluster: '휴대폰·TV 연결',
        title: '삼성 TV 미러링 (갈래 밖)',
        targetKeyword: '삼성 TV 미러링',
        upcomingMonth: 1,
        seasonalLift: 4.5,
      },
      // 1.15 미만 -> 제외
      {
        topicId: 'low-lift-case',
        cluster: ALLOWED_TECH_CLUSTERS[0],
        title: '투명 케이스 변색',
        targetKeyword: '케이스 변색',
        upcomingMonth: 1,
        seasonalLift: 1.14,
      },
      // 이미 발행된 글과 키워드 자기 잠식 -> 제외
      {
        topicId: 'magsafe-dup-kw',
        cluster: ALLOWED_TECH_CLUSTERS[0],
        title: '맥세이프 교통카드 중복 체크',
        targetKeyword: '맥세이프 교통카드',
        upcomingMonth: 1,
        seasonalLift: 3.1,
      },
      // 통과 후보
      {
        topicId: 'power-bank-wh',
        cluster: ALLOWED_TECH_CLUSTERS[0],
        title: '보조배터리 기내반입, 100Wh 용량 기준',
        targetKeyword: '보조배터리 기내반입',
        upcomingMonth: 1,
        seasonalLift: 2.28,
      },
      {
        topicId: 'washer-stack',
        cluster: ALLOWED_TECH_CLUSTERS[1],
        title: '세탁기 건조기 병렬 설치 공간',
        targetKeyword: '세탁기 건조기 병렬',
        upcomingMonth: 1,
        seasonalLift: 1.87,
      },
    ],
  });
  writeJson(dir, 'data/blog/tech-posts.json', [
    {
      topicId: 'magsafe-existing',
      cluster: ALLOWED_TECH_CLUSTERS[0],
      targetKeyword: '맥세이프 교통카드',
      title: '기존 발행 글',
      date: '2026-12-01',
    },
  ]);
  writeJson(dir, 'data/blog/tech-queue.json', [
    {
      topicId: 'power-bank-wh',
      cluster: ALLOWED_TECH_CLUSTERS[0],
      title: '보조배터리 기내반입, 100Wh 용량 기준',
      targetKeyword: '보조배터리 기내반입',
      searchVolume: {total: 4200},
    },
    {
      topicId: 'washer-stack',
      cluster: ALLOWED_TECH_CLUSTERS[1],
      title: '세탁기 건조기 병렬 설치 공간',
      targetKeyword: '세탁기 건조기 병렬',
      searchVolume: {total: 130},
    },
  ]);

  // 3) 영어 블로그 (공개 LONGFORM 중 미작성/candidate만, 조회수 null 유지 확인)
  writeJson(dir, 'data/youtube/catalog.json', {
    videos: [
      {
        videoId: 'ENG_COVERED',
        title: '이미 발행된 롱폼',
        format: 'LONGFORM',
        privacyStatus: 'public',
        publishedAt: '2026-12-01T10:00:00Z',
        statistics: {viewCount: '9999'},
      },
      {
        videoId: 'ENG_SHORTS',
        title: '쇼츠는 영어 블로그 대상 아님',
        format: 'SHORTS',
        privacyStatus: 'public',
        publishedAt: '2026-12-12T10:00:00Z',
        statistics: {viewCount: '50000'},
      },
      {
        videoId: 'ENG_PICK_SHORT_DUR_LONGFORM',
        title: '길이 짧아도 format이 LONGFORM인 미작성 편',
        format: 'LONGFORM',
        privacyStatus: 'public',
        publishedAt: '2026-12-10T10:00:00Z',
        durationSeconds: 45,
        statistics: {viewCount: '0'},
      },
      {
        videoId: 'ENG_PICK_2',
        title: '예전 공개 롱폼 후보',
        format: 'LONGFORM',
        privacyStatus: 'public',
        publishedAt: '2026-11-10T10:00:00Z',
        statistics: {viewCount: '120'},
      },
    ],
  });
  writeJson(dir, 'data/blog/english-posts.json', [
    {topicId: 'ep37', videoId: 'ENG_COVERED', status: 'published', title: '발행됨'},
    {topicId: 'ep38', videoId: 'ENG_PICK_SHORT_DUR_LONGFORM', status: 'candidate', title: '후보'},
  ]);
  writeJson(dir, 'data/youtube/episode-ledger.json', {
    rows: [
      {
        videoId: 'ENG_PICK_SHORT_DUR_LONGFORM',
        format: 'LONGFORM',
        results: {ready: false, views7d: null},
      },
      {
        videoId: 'ENG_PICK_2',
        format: 'LONGFORM',
        results: {ready: true, views7d: 55},
      },
    ],
  });

  return {dir, cleanup: () => rmSync(dir, {recursive: true, force: true})};
}

test('1) 균형 배정(유튜브1+가전1+영어1 최대 3건), 실시간 트렌드 제외, 영어 낱말 중복 제외, 대기열 미수정', () => {
  const f = makeFixtureRepo();
  try {
    const queueBefore = readFileSync(join(f.dir, 'data/blog/tech-queue.json'), 'utf8');
    const now = new Date('2026-12-15T01:00:00+09:00');
    const recentTopics = {items: [{label: 'EP30', words: ['chocolate']}]};

    const res = buildAutoPicks(f.dir, {now, recentTopics});
    assert.equal(res.counts.total, MAX_TOTAL_PICKS);
    assert.equal(res.counts.youtube, 1);
    assert.equal(res.counts.blogTech, MAX_TECH_PICKS);
    assert.equal(res.counts.blogEnglish, MAX_ENGLISH_PICKS);
    assert.equal(res.picks.length, 3);
    assert.deepEqual(res.missingSources, []);

    const [yt, tech, eng] = res.picks;
    // 유튜브 검증: 최근 14일 + 5배↑ 급상승 권장 시기 + 시청자 고민 연결 + 충분 표본(4편 >= 3)
    assert.equal(yt.key, 'pick:yt:VID_YT_1');
    assert.equal(yt.sampleStatus, '충분');
    assert.equal(yt.recommendedTiming, '다음 빈 자리 우선 검토 (최근 14일 영어 경쟁 급상승)');
    assert.match(yt.reason, /8\.5배/);
    assert.match(yt.reason, /audience-needs 7회/);
    assert.equal(res.excluded.youtubeOverlap, 1);

    // 실시간 트렌드 미사용
    const serialized = JSON.stringify(res);
    assert.doesNotMatch(serialized, /TREND_ONLY_/);

    // 가전 검증: 2갈래 안·1.15↑·자기 잠식 제외·대기열 미수정
    assert.equal(tech.key, 'pick:tech:power-bank-wh');
    assert.match(tech.recommendedTiming, /20:00 예약 검토 \(1월 계절 2\.28배\)/);
    assert.match(tech.reason, /4,200회/);
    assert.equal(tech.actionNote, '추천만 표시 — 대기열 자동 편입 없음');
    assert.equal(res.excluded.techCannibalized, 1);
    assert.equal(readFileSync(join(f.dir, 'data/blog/tech-queue.json'), 'utf8'), queueBefore, 'tech-queue.json을 절대 수정하지 않는다');

    // 영어 검증: format === LONGFORM 기준·candidate 선별·covered 제외
    assert.equal(eng.key, 'pick:eng:ENG_PICK_2'); // views7d(55)가 null보다 우선
    assert.equal(eng.metrics.views7d, 55);
    assert.equal(res.excluded.englishAlreadyCovered, 1);

    // ENG_PICK_2를 covered 처리하면 views7d가 null, viewCount 0->null인 ENG_PICK_SHORT_DUR_LONGFORM이 선택됨
    writeJson(f.dir, 'data/blog/english-posts.json', [
      {topicId: 'ep37', videoId: 'ENG_COVERED', status: 'scheduled'},
      {topicId: 'ep30', videoId: 'ENG_PICK_2', status: 'live'},
      {topicId: 'ep38', videoId: 'ENG_PICK_SHORT_DUR_LONGFORM', status: 'candidate'},
    ]);
    const res2 = buildAutoPicks(f.dir, {now, recentTopics});
    const eng2 = res2.picks.find((p) => p.channel === 'blog_english');
    assert.equal(eng2.key, 'pick:eng:ENG_PICK_SHORT_DUR_LONGFORM');
    assert.equal(eng2.metrics.views7d, null, '없는 7일 조회수는 null 유지');
    assert.equal(eng2.metrics.viewCount, null, '0 조회수는 null 유지');
    assert.match(eng2.recommendedTiming, /직후 복습 글 발행 권장/);
  } finally {
    f.cleanup();
  }
});

test('2) 블로그 후보가 비면 유튜브 2건으로 채우고, 선택된 2건끼리 영어 낱말 중복을 피한다', () => {
  const f = makeFixtureRepo();
  try {
    // 블로그 후보 모두 비우기
    writeJson(f.dir, 'data/blog/naver-trends-cache.json', {items: [], topRising: []});
    writeJson(f.dir, 'data/blog/english-posts.json', [
      {videoId: 'ENG_COVERED', status: 'live'},
      {videoId: 'ENG_PICK_SHORT_DUR_LONGFORM', status: 'published'},
      {videoId: 'ENG_PICK_2', status: 'scheduled'},
    ]);

    // VID_YT_1(8.5배) 빼고 VID_YT_2(schedule, 4.2배), VID_YT_DUP_WORD(schedule, 3.5배), VID_YT_3(mountain, 3.2배)만 두어 상시형·2건 중복 제외 검증
    rmSync(join(f.dir, 'data/youtube/competitor-hub-v2/items/VID_YT_1.json'));
    writeJson(f.dir, 'data/youtube/competitor-hub-v2/audience-needs.json', {version: 1, entries: []});
    const now = new Date('2026-12-15T01:00:00+09:00');
    const res = buildAutoPicks(f.dir, {now, recentTopics: {items: [{label: 'EP30', words: ['chocolate']}]}});

    assert.equal(res.counts.youtube, MAX_YOUTUBE_PICKS);
    assert.equal(res.counts.blogTech, 0);
    assert.equal(res.counts.blogEnglish, 0);
    assert.equal(res.counts.total, 2);
    assert.deepEqual(res.picks.map((p) => p.key), ['pick:yt:VID_YT_2', 'pick:yt:VID_YT_3']);
    assert.equal(res.picks[0].recommendedTiming, '다음 빈 자리(상시형)');
    assert.equal(res.picks[1].recommendedTiming, '다음 빈 자리(상시형)');
  } finally {
    f.cleanup();
  }
});

test('3) 표본 3편 미만 시 sampleStatus 보류 표기, 대표님 urgent 메모 최우선 반영', () => {
  const f = makeFixtureRepo();
  try {
    // 2편만 남기기(VID_YT_2, VID_YT_3) -> 표본 부족('보류')
    rmSync(join(f.dir, 'data/youtube/competitor-hub-v2/items/VID_YT_1.json'));
    rmSync(join(f.dir, 'data/youtube/competitor-hub-v2/items/VID_YT_DUP_WORD.json'));
    rmSync(join(f.dir, 'data/youtube/competitor-hub-v2/items/VID_OVERLAP.json'));
    writeJson(f.dir, 'data/youtube/pitch-log.json', {
      pitches: [
        {id: 'pitch-2026-12-14-urgent', format: 'LONGFORM', topic: 'would could should 약음 규칙', decision: 'proposed', reason: '대표님 요청'},
      ],
    });
    writeJson(f.dir, 'data/planning-notes.json', {
      schemaVersion: 1,
      notes: {
        'pitch:pitch-2026-12-14-urgent': {priority: 'urgent', memo: '다음 롱폼 최우선', updatedAt: '2026-12-14T12:00:00Z'},
      },
    });

    const res = buildAutoPicks(f.dir, {now: new Date('2026-12-15T01:00:00+09:00'), recentTopics: {items: []}});
    assert.equal(res.picks[0].key, 'pick:yt:pitch-2026-12-14-urgent');
    assert.equal(res.picks[0].sampleStatus, '보류');
    assert.match(res.picks[0].reason, /대표님 🔥최우선/);
  } finally {
    f.cleanup();
  }
});

test('4) 파일 누락·깨진 JSON이어도 던지지 않고 missingSources에 기록하며 writeAutoPicks → loadAutoPicks 왕복 동작', () => {
  const dir = mkdtempSync(join(tmpdir(), 'auto-picks-broken-'));
  try {
    writeRaw(dir, 'data/youtube/catalog.json', '{깨진 JSON');
    writeRaw(dir, 'data/blog/naver-trends-cache.json', '[not valid');

    const res = buildAutoPicks(dir, {now: new Date('2026-12-15T01:00:00+09:00'), recentTopics: {items: []}});
    assert.equal(res.counts.total, 0);
    assert.ok(res.missingSources.some((m) => m.includes('catalog.json')));
    assert.ok(res.missingSources.some((m) => m.includes('naver-trends-cache.json')));
    assert.ok(res.missingSources.some((m) => m.includes('tech-posts.json')));

    assert.equal(loadAutoPicks(dir), null);
    const summary = writeAutoPicks(dir, {now: new Date('2026-12-15T01:00:00+09:00'), recentTopics: {items: []}});
    assert.equal(summary.written, true);
    assert.equal(summary.path, AUTO_PICKS_REL);
    const loaded = loadAutoPicks(dir);
    assert.equal(loaded.schemaVersion, 1);
    assert.equal(loaded.dateKst, '2026-12-15');
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});
