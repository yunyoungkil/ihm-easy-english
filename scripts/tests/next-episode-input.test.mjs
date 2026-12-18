// 다음 기획 입력 파일(scripts/next-episode-input.mjs) 시험. 2026-11-12.
// 가짜 데이터의 칸 이름은 실제 파일(catalog.json, views-7d.json, video-reach-manual.json,
// analytics-latest.json, comments.json, audience-dna.json)과 같다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  compareOurVideos, rankAudienceNeeds, recentViewerComments, extractReviewLessons, titleTraits,
  renderNextEpisodeInput, pickReviewLessons, summarizeOutlierReports, MIN_COMPARE_VIDEOS,
} from '../next-episode-input.mjs';

const now = new Date('2026-11-12T00:00:00Z');
const video = (id, format, publishedAt, title = `제목 ${id}`) => ({videoId: id, title, format, publishedAt, privacyStatus: 'public', statistics: {viewCount: '100'}});

function fixture(n, format = 'LONGFORM') {
  const videos = [];
  const views7d = {};
  const reach = {};
  const performance = [];
  for (let i = 1; i <= n; i += 1) {
    const id = `${format[0]}${String(i).padStart(10, '0')}`;
    videos.push(video(id, format, `2026-10-${String(i).padStart(2, '0')}T11:00:00Z`));
    views7d[id] = {views7d: i * 10, format};
    reach[id] = {periods: {
      old: {startDate: '2026-08-01', endDate: '2026-08-29', impressions: 5, ctr: 99},
      new: {startDate: '2026-08-12', endDate: '2026-11-10', impressions: 100 + i, ctr: i},
    }};
    performance.push({video: id, averageViewPercentage: 30 + i});
  }
  return {videos, views7d, reach, performance};
}

test('우리 영상 비교: 같은 형식끼리 7일 조회수로 상·하위 3편을 고르고, 가장 최근 기간의 클릭률과 시청 비율을 붙인다', () => {
  const f = fixture(8);
  const got = compareOurVideos({catalogVideos: f.videos, views7d: f.views7d, reach: f.reach, performance: f.performance, format: 'LONGFORM', now});
  assert.equal(got.status, 'ok');
  assert.equal(got.count, 8);
  assert.deepEqual(got.top.map((v) => v.views7d), [80, 70, 60]);
  assert.deepEqual(got.bottom.map((v) => v.views7d), [10, 20, 30]);
  assert.equal(got.top[0].ctr, 8, '옛 기간(99)이 아니라 가장 최근 기간 클릭률');
  assert.equal(got.top[0].impressions, 108);
  assert.equal(got.top[0].averageViewPercentage, 38);
  assert.equal(got.medianViews7d, 45);
  assert.equal(got.smallSample, true, '중앙값 45회는 판정 기준(300회)보다 작아 작은 표본으로 표시');
});

test(`우리 영상 비교: 7일 조회수가 있는 영상이 ${MIN_COMPARE_VIDEOS}편 미만이면 비교하지 않고 보류한다`, () => {
  const f = fixture(MIN_COMPARE_VIDEOS - 1);
  const got = compareOurVideos({catalogVideos: f.videos, views7d: f.views7d, reach: f.reach, performance: f.performance, format: 'LONGFORM', now});
  assert.equal(got.status, 'hold');
  assert.deepEqual(got.top, []);
});

test('우리 영상 비교: 비공개·예약 영상과 다른 형식은 빼고, 값이 없는 칸은 숫자를 지어내지 않고 null로 둔다', () => {
  const f = fixture(7);
  f.videos.push({...video('Pxxxxxxxxxx', 'LONGFORM', '2026-10-20T11:00:00Z'), privacyStatus: 'private'});
  f.views7d.Pxxxxxxxxxx = {views7d: 9999};
  f.videos.push(video('Sxxxxxxxxxx', 'SHORTS', '2026-10-21T11:00:00Z'));
  f.views7d.Sxxxxxxxxxx = {views7d: 5000};
  delete f.reach[f.videos[6].videoId];
  const got = compareOurVideos({catalogVideos: f.videos, views7d: f.views7d, reach: f.reach, performance: [], format: 'LONGFORM', now});
  assert.equal(got.count, 7);
  assert.ok(!got.top.some((v) => v.videoId === 'Pxxxxxxxxxx' || v.videoId === 'Sxxxxxxxxxx'));
  assert.equal(got.top[0].ctr, null);
  assert.equal(got.top[0].averageViewPercentage, null);
});

test('제목 특징은 사실만 센다(물음표, 앞부분 영어, 숫자, 해시태그)', () => {
  assert.deepEqual(titleTraits('sheep과 ship, 30초 듣기? #shorts'), {question: true, startsWithEnglish: true, hasNumber: true, hashtags: 1, length: 28});
  assert.deepEqual(titleTraits('영어 발음 연습'), {question: false, startsWithEnglish: false, hasNumber: false, hashtags: 0, length: 8});
});

test('시청자 고민 순위: 대본 분석에서 온 AI 추측은 빼고, 시청자 댓글 출처 영상 수로 순위를 낸다', () => {
  const entries = [
    {type: 'painPoint', text: 'AI 추측', occurrences: 9, sources: [{videoId: 'a', sourceType: 'competitorScript'}, {videoId: 'b', sourceType: 'competitorScript'}]},
    {type: 'painPoint', text: '두 영상 고민', occurrences: 2, sources: [{videoId: 'a', sourceType: 'outlierComment'}, {videoId: 'b', sourceType: 'outlierComment'}]},
    {type: 'painPoint', text: '한 영상 고민', occurrences: 5, sources: [{videoId: 'c', sourceType: 'outlierComment'}]},
    {type: 'question', text: '질문', occurrences: 1, sources: [{videoId: 'd', sourceType: 'outlierComment'}, {videoId: 'e', sourceType: 'competitorScript'}]},
    {type: 'vocabulary', text: '표현', occurrences: 3, sources: [{videoId: 'f', sourceType: 'outlierComment'}]},
  ];
  const got = rankAudienceNeeds(entries, 5);
  assert.deepEqual(got.painPoint.map((e) => e.text), ['두 영상 고민', '한 영상 고민']);
  assert.equal(got.painPoint[0].videoCount, 2);
  assert.deepEqual(got.question.map((e) => [e.text, e.videoCount]), [['질문', 1]]);
  assert.equal(got.excludedAiGuesses, 1);
});

test('우리 시청자 댓글: 채널 주인 댓글은 빼고 최근 것부터, 기간 밖은 뺀다', () => {
  const commentsByVideo = {
    v1: [
      {text: '주인 댓글', isChannelOwner: true, publishedAt: '2026-11-10T00:00:00Z'},
      {text: '이건 왜 그래요?', isChannelOwner: false, publishedAt: '2026-11-09T00:00:00Z', replyCount: 0},
    ],
    v2: [
      {text: '오래된 댓글', isChannelOwner: false, publishedAt: '2026-06-01T00:00:00Z'},
      {text: '좋아요', isChannelOwner: false, publishedAt: '2026-11-11T00:00:00Z', replyCount: 1},
    ],
  };
  const titles = {v1: '영상1', v2: '영상2'};
  const got = recentViewerComments(commentsByVideo, titles, now, 60);
  assert.deepEqual(got.map((c) => c.text), ['좋아요', '이건 왜 그래요?']);
  assert.equal(got[1].question, true);
  assert.equal(got[1].title, '영상1');
});

test('리뷰 교훈: REVIEW.md의 "다음 영상에 적용할 것" 항목만 뽑는다', () => {
  const md = '# REVIEW — ep23 (공개 2026-10-28)\n\n## 판정\n- 보류\n\n## 다음 영상에 적용할 것\n- 첫째 교훈\n- 둘째 교훈\n\n## 기타\n- 아님\n';
  assert.deepEqual(extractReviewLessons(md), {publishedOn: '2026-10-28', lessons: ['첫째 교훈', '둘째 교훈']});
  assert.deepEqual(extractReviewLessons('# REVIEW\n\n## 판정\n- x\n'), {publishedOn: null, lessons: []});
});

test('입력 파일은 값이 없으면 "측정 전"으로 쓰고, 보류면 이유를 쓴다', () => {
  const f = fixture(7);
  const longform = compareOurVideos({catalogVideos: f.videos, views7d: f.views7d, reach: {}, performance: [], format: 'LONGFORM', now});
  const shorts = compareOurVideos({catalogVideos: [], views7d: {}, reach: {}, performance: [], format: 'SHORTS', now});
  const md = renderNextEpisodeInput({
    generatedAt: now.toISOString(), freshness: {catalogSyncedAt: null, analyticsRange: null, audienceDnaUpdatedAt: null},
    comparisons: {LONGFORM: longform, SHORTS: shorts}, searchTerms: [], viewerComments: [],
    audience: {painPoint: [], question: [], excludedAiGuesses: 0}, reviews: [], outcomes: [], successPatternCount: 0,
  });
  assert.match(md, /측정 전/);
  assert.match(md, /보류/);
  assert.doesNotMatch(md, /undefined|NaN/);
});

test('평균 시청 비율은 소수 한 자리로 반올림한다(6.480000000000001 → 6.5)', () => {
  const f = fixture(6);
  f.performance[5].averageViewPercentage = 6.480000000000001;
  const got = compareOurVideos({catalogVideos: f.videos, views7d: f.views7d, reach: f.reach, performance: f.performance, format: 'LONGFORM', now});
  assert.equal(got.top[0].averageViewPercentage, 6.5);
});

test('리뷰 교훈은 공개일이 적힌(실제로 리뷰한) 편만, 최근 공개 순으로 고른다', () => {
  const reviews = [
    {slug: 'ep24', publishedOn: null, lessons: ['(공개 후 작성 예정)']},
    {slug: 'ep21', publishedOn: '2026-10-02', lessons: ['a']},
    {slug: 'ep23', publishedOn: '2026-10-28', lessons: ['b']},
    {slug: 'ep22', publishedOn: '2026-10-12', lessons: []},
  ];
  assert.deepEqual(pickReviewLessons(reviews, 3).map((r) => r.slug), ['ep23', 'ep21']);
});

test('경쟁 영상 리포트 요약: 성과 배수 큰 영상부터, 리포트 화면 주소와 함께 넣고 빈 값은 측정 전', () => {
  const reports = [
    {videoId: 'aaaaaaaaaaa', outlierRatio: 10, meta: {title: 'A', channelTitle: 'ca'}, pacing: {perMinute: 3, source: 'ffmpeg 장면 전환 감지(코드)'}, analysis: {click: {titleDevice: '숫자 약속', thumbnailText: '5개', thumbnailWordCount: 1}, opening: {first15s: '바로 시험'}, visualMoments: [{t: 1}], forUs: {adopt: '가져옴', differentiate: '다르게'}}},
    {videoId: 'bbbbbbbbbbb', outlierRatio: 99, meta: {title: 'B', channelTitle: 'cb'}, pacing: {}, analysis: {}},
  ];
  const got = summarizeOutlierReports(reports, 5);
  assert.deepEqual(got.map((r) => r.videoId), ['bbbbbbbbbbb', 'aaaaaaaaaaa']);
  const md = renderNextEpisodeInput({generatedAt: now.toISOString(), comparisons: {}, outlierReports: got});
  assert.match(md, /## 7\. 경쟁 영상 관찰/);
  assert.match(md, /\/outlier-report\/aaaaaaaaaaa/);
  assert.match(md, /바로 시험/);
  assert.doesNotMatch(md, /undefined|NaN/);
});

test('기준선 절: baselines.json의 숫자를 그대로 적고, 파일이 없으면 계산 전이라고 밝히며, 대부분 0이라 편차를 못 구한 지표는 그렇게 쓴다', async () => {
  const {renderBaselines} = await import('../next-episode-input.mjs');
  assert.ok(renderBaselines(null).join('\n').includes('기준선 계산 전'));
  const metric = (value, promoteAbove, n) => ({label: '공개 7일 조회수', meaning: '포장', unit: '회', n, median: 10, champion: {value, title: '제목 A', durationSeconds: 23}, promoteAbove, confidence: '가설'});
  const text = renderBaselines({formats: {SHORTS: {metrics: {views7d: metric(2619, 3204.32, 51)}}, LONGFORM: {metrics: {views7d: metric(203, null, 27)}}}}).join('\n');
  assert.ok(text.includes('기준선 2,619회 · 영상 23초') && text.includes('갱신 기준 3,204.32회') && text.includes('표본 51편(가설)'), text);
  assert.ok(text.includes('갱신 기준 없음'), '편차를 못 구하면 그렇게 쓴다');
});

test('이탈 지점 절: 가장 큰 이탈 구간을 초로 적고, 곡선이 없으면 수집 전이라고 밝힌다', async () => {
  const {renderRetention} = await import('../next-episode-input.mjs');
  assert.ok(renderRetention([]).join('\n').includes('이탈 곡선 수집 전'));
  const curve = (title, fromSec) => ({title, format: 'SHORTS', durationSeconds: 40, drops: [{fromSec, toSec: fromSec + 0.4, drop: 0.06}], watchAt: {end: 0.5}});
  const text = renderRetention([curve('A', 4), curve('B', 6), curve('C', 5)]).join('\n');
  assert.ok(text.includes('중앙값: 5초 (3편)'), text);
  assert.ok(text.includes('4~4.4초(6.0%p)') && text.includes('끝까지 50%'), text);
});

test('기준선 절(2026-11-13): 표본 작음·기준선 후보에서 뺀 영상·평소(최근 10편 중앙값)·참고 지표·시험 변수 묶음을 보여 주고, 옛 입력(새 칸 없음)도 그대로 처리한다', async () => {
  const {renderBaselines} = await import('../next-episode-input.mjs');
  const recent = [30, 10, 20, 40, 50].map((value, i) => ({videoId: `v${i}`, publishedAt: `2026-02-0${i + 1}T00:00:00Z`, durationSeconds: 400, value}));
  const metric = {label: '공개 7일 조회수', meaning: '포장', unit: '회', n: 8, median: 8, champion: {value: 46, title: '제목 A', durationSeconds: 500}, promoteAbove: 264.5, confidence: '가설',
    lowSample: true, sampleNote: '표본 작음: 기준 영상의 첫 7일 조회가 46회로 100회 미만 — 참고용(가설)', excluded: [{videoId: 'e1', title: '제목 B', value: 203, reason: '빈 조회 의심: 평균 시청 0초, 영상 길이의 0%'}]};
  const baselines = {formats: {LONGFORM: {metrics: {views7d: metric}, recent: {views7d: recent}, reference: {subsPer1000Views: {value: 4.93, totalSubs: 2, totalViews: 406}, watchRatio: {median: 0.215}, totalWatchMinutes: {median: 9.42}}}}};
  const text = renderBaselines(baselines, [{format: 'LONGFORM', variable: '훅 유형', videoCount: 3, goodCount: 1, lowCount: 0}]).join('\n');
  assert.ok(text.includes('표본 작음') && text.includes('기준선 후보에서 뺌') && text.includes('빈 조회 의심'), text);
  assert.ok(text.includes('평소(최근 5편 중앙값) 30회'), '다섯 값 [10,20,30,40,50]의 중앙값 30');
  assert.ok(text.includes('조회 1,000회당 구독 4.93명') && text.includes('시청률 중앙값 22%') && text.includes('기준선 아님'), text);
  assert.ok(text.includes('롱폼 · 훅 유형: 3편 중 좋은 점 후보 1편'), text);
  assert.ok(!/성공/.test(text.replace(/"성공"이라는 말을 쓰지 않는다/, '')), '"성공"을 지표 이름으로 쓰지 않는다');
});

test('리뷰 D: 기준선 절의 평소는 판정에 쓰는 것처럼 짧은 쪽·긴 쪽을 따로 보여 준다', async () => {
  const {renderBaselines} = await import('../next-episode-input.mjs');
  const rows = [];
  for (let i = 0; i < 12; i += 1) rows.push({videoId: `v${i}`, publishedAt: `2026-02-${String(i + 1).padStart(2, '0')}T00:00:00Z`, durationSeconds: i % 2 ? 60 : 20, value: i % 2 ? 1000 : 100});
  const metric = {label: '공개 7일 조회수', meaning: '포장', unit: '회', n: 12, median: 100, champion: {value: 1000, title: 'T', durationSeconds: 60}, promoteAbove: 1500, confidence: '가설'};
  const text = renderBaselines({formats: {SHORTS: {metrics: {views7d: metric}, lengthMedianSeconds: 60, recent: {views7d: rows}}}}).join('\n');
  assert.ok(text.includes('평소(최근 10편 중앙값) 짧은 영상(60초 미만) 100회 · 긴 영상 1,000회'), text);
});

// 값은 2026-11-13 스튜디오 고급 모드 표(지난 28일)에서 실제로 받은 것(합계 신규 76, 재방문 6, 쇼츠 한 편의 계속 시청함 37.28%).
test('스튜디오 실측 절: 신규 비율과 쇼츠 계속 시청함을 표 값 그대로 보여 준다', async () => {
  const {renderStudioMetrics} = await import('../next-episode-input.mjs');
  const studio = {periods: {'4_weeks': {startDate: '2026-10-16', endDate: '2026-11-13', fetchedAt: '2026-11-13T12:00:00.000Z',
    total: {newViewers: 76, returningViewers: 6, stayedToWatchPercent: 38.88},
    videos: {oMrCtSBbibc: {stayedToWatchPercent: 37.28, views: 678, durationSec: 45}, ROks87qezuU: {stayedToWatchPercent: null, views: 106, durationSec: 415}}}}};
  const text = renderStudioMetrics(studio, {oMrCtSBbibc: '양일까 배일까? sheep과 ship'}).join('\n');
  assert.ok(text.includes('신규 76명, 재방문 6명 (신규 비율 92.7%)'));
  assert.ok(text.includes('계속 시청함 37.28% (조회 678, 길이 45초)'));
  const order = renderStudioMetrics({periods: {'4_weeks': {startDate: 'a', endDate: 'b', fetchedAt: null, total: {}, videos: {few: {stayedToWatchPercent: 100, views: 2}, many: {stayedToWatchPercent: 37.28, views: 678}}}}}).join('\n');
  assert.ok(order.indexOf('many') < order.indexOf('few'), '조회가 많은 영상이 먼저 나온다');
  assert.ok(!text.includes('ROks87qezuU'), '값이 없는 롱폼은 목록에 넣지 않는다');
});

test('스튜디오 실측 절: 수집 전이면 판단하지 않는다고 쓰고 숫자를 지어내지 않는다', async () => {
  const {renderStudioMetrics} = await import('../next-episode-input.mjs');
  const text = renderStudioMetrics(null).join('\n');
  assert.ok(text.includes('수집 전'));
  assert.ok(!/\d+%/.test(text));
});

test('경쟁 영상 리포트 요약: 새 방식 배수는 숫자로, 옛 방식 값은 "옛 방식(참고용)"으로 구분하고 새 값이 먼저 온다 (2026-11-15)', () => {
  const reports = [
    {videoId: 'legacy11111', outlierRatio: 570, meta: {title: 'L', channelTitle: 'cl'}, pacing: {}, analysis: {}},
    {videoId: 'newone11111', outlierRatio: 19.6, ratioMethod: 'peer-median-views-v2', ratioStatus: 'ok', meta: {title: 'N', channelTitle: 'cn'}, pacing: {}, analysis: {}},
    {videoId: 'measuring11', outlierRatio: null, ratioMethod: 'peer-median-views-v2', ratioStatus: 'measuring', meta: {title: 'M', channelTitle: 'cm'}, pacing: {}, analysis: {}},
  ];
  const got = summarizeOutlierReports(reports, 5);
  assert.deepEqual(got.map((r) => r.videoId), ['newone11111', 'legacy11111', 'measuring11']);
  const md = renderNextEpisodeInput({generatedAt: now.toISOString(), comparisons: {}, outlierReports: got});
  assert.match(md, /평소 대비 19\.6배/);
  assert.match(md, /평소 대비 옛 방식 570배\(참고용\)/);
  assert.match(md, /평소 대비 측정 중/);
});

test('경쟁 영상 풀 요약(2026-11-25): 미사용 리포트를 형식별로 우선 보여 주고 이미 쓴 영상은 차단 없이 이력·실측 여부만 표시한다', async () => {
  const {summarizeOutlierPool} = await import('../next-episode-input.mjs');
  const reports = [
    {videoId: 'USED_S_0001', outlierRatio: 200, ratioMethod: 'peer-median-views-v2', ratioStatus: 'ok', analyzedAt: '2026-11-10T00:00:00Z', meta: {title: '이미 쓴 쇼츠', channelTitle: '채널A', durationSeconds: 45}, pacing: {}, analysis: {}},
    {videoId: 'NEW_S_00001', outlierRatio: 80, ratioMethod: 'peer-median-views-v2', ratioStatus: 'ok', analyzedAt: '2026-11-12T00:00:00Z', meta: {title: '미사용 쇼츠1', channelTitle: '채널B', durationSeconds: 40}, pacing: {}, analysis: {}},
    {videoId: 'NEW_S_00002', outlierRatio: 15, ratioMethod: 'peer-median-views-v2', ratioStatus: 'ok', analyzedAt: '2026-11-25T00:00:00Z', meta: {title: '최신 미사용 쇼츠', channelTitle: '채널C', durationSeconds: 50}, pacing: {}, analysis: {}},
    {videoId: 'NEW_S_TREND', outlierRatio: 50, ratioMethod: 'peer-median-views-v2', ratioStatus: 'ok', analyzedAt: '2026-11-20T00:00:00Z', meta: {title: '화제 인물 영어 쇼츠', channelTitle: '채널E', durationSeconds: 35}, pacing: {}, analysis: {teachesAdultEnglishSounds: false}},
    {videoId: 'NEW_L_00001', outlierRatio: 30, ratioMethod: 'peer-median-views-v2', ratioStatus: 'ok', analyzedAt: '2026-11-24T00:00:00Z', meta: {title: '미사용 롱폼1', channelTitle: '채널D', durationSeconds: 600}, pacing: {}, analysis: {}},
  ];
  const sheets = [
    {episodeId: 'ep31', status: 'approved', references: [{videoId: 'USED_S_0001'}]},
    {episodeId: 'ep33', status: 'approved', sourceVideoId: 'USED_S_0001', references: []},
  ];
  const pool = summarizeOutlierPool(reports, sheets, {unusedPerFormat: 3});
  assert.equal(pool.total, 5);
  assert.equal(pool.unusedTotal, 4);
  assert.equal(pool.usedTotal, 1);
  assert.deepEqual(pool.unusedShorts.map((r) => r.videoId), ['NEW_S_00001', 'NEW_S_00002', 'NEW_S_TREND']);
  assert.deepEqual(pool.unusedLongform.map((r) => r.videoId), ['NEW_L_00001']);
  assert.equal(pool.usedSummary[0].usedCount, 2);
  assert.equal(pool.usedSummary[0].measuredCount, 0);

  const md = renderNextEpisodeInput({generatedAt: now.toISOString(), comparisons: {}, outlierPool: pool});
  assert.ok(md.includes('미사용 4편'));
  assert.ok(md.includes('최신 미사용 쇼츠'));
  assert.ok(md.includes('확장 영어(회화·화제·공부법)'));
  assert.ok(md.includes('미사용 롱폼1'));
  assert.ok(md.includes('시트 2편 사용(ep31, ep33) · 7일 결과 측정 전'));
  assert.ok(md.includes('재사용 금지 하드코딩 없음'));
});

test('14~17절(2026-12-03): 기둥 1·2 요약·조건부 커뮤니티 신호·키워드 포화도·시청자 날것 어휘·Kill-First 피치 기록이 빈 값과 실값을 정직하게 렌더링한다', async () => {
  const {
    summarizePillar1Keywords, renderPillar1Keywords,
    summarizePillar2Hub, renderPillar2Hub,
    renderCommunitySignals,
    summarizeMarketDemand, renderMarketDemand,
    parseInsightVocabMarkdown, renderInsightsVocab,
    renderPitchLog,
  } = await import('../next-episode-input.mjs');
  const {validatePitchEntry, summarizePitchLog} = await import('../pitch-log.mjs');

  // 14-A/B절: 기둥 1·2 + 조건부 커뮤니티 반응
  assert.ok(renderPillar1Keywords(null).join('\n').includes('수집 전'));
  const p1Sum = summarizePillar1Keywords({
    updatedAt: '2026-12-03T10:00:00Z',
    seeds: [{seed: '영어 발음', tag: '유튜브', naverRelatedTop: [{keyword: '영어학원', total: 41710}, {keyword: '영어발음기호', total: 4350}]}],
  });
  const p1Md = renderPillar1Keywords(p1Sum).join('\n');
  assert.ok(!p1Md.includes('영어학원'), '학원 잡음은 기둥 1 요약에서 제외된다');
  assert.ok(p1Md.includes('영어발음기호(월 4,350)'));
  assert.ok(renderPillar2Hub(null).join('\n').includes('수집 전'));
  const p2Sum = summarizePillar2Hub(
    {updatedAt: '2026-12-03T10:00:00Z', entries: {v1: {status: 'analyzed'}, v2: {status: 'excluded-non-edu'}}},
    [{
      videoId: 'v1', format: '롱폼', title: '랩으로 발음 연습', channelTitle: '발음채널',
      ratio: {outlierRatio: 11.71}, stats: {viewCount: 193146},
      analysis: {
        packaging: {descriptionPattern: {tags: ['#영어발음']}},
        narration: {evidenceOrAnalogy: {what: '국밥 비유'}, patternBreaks: [{what: '전환어'}]},
        comments: {
          painPoints: [{pain: 'material 발음 어려움', quote: '머떠리얼'}],
          unanswered: [{question: 'What sort of 발음 요청', quote: 'What sort of'}],
          rawVocabulary: [{word: '메이쁠 씨이뤕'}],
          sceneToCommentLinks: [{cause: '강조 시연', reaction: '원어민은 저렇게 과장 안 한다는 반론', quote: 'exaggerated'}],
        },
      },
    }],
  );
  const p2Md = renderPillar2Hub(p2Sum).join('\n');
  assert.ok(p2Md.includes('11.71배') && p2Md.includes('랩으로 발음 연습'));
  assert.ok(p2Md.includes('#영어발음') && p2Md.includes('material 발음 어려움') && p2Md.includes('반론') && p2Md.includes('메이쁠 씨이뤕') && p2Md.includes('국밥 비유'));
  const slimMd = renderNextEpisodeInput({generatedAt: '2026-12-03T10:00:00Z', pillar2Hub: p2Sum});
  assert.ok(slimMd.includes('## 0. 기획 출발 요약 — 핵심 6덩어리') && slimMd.includes('material 발음 어려움'));
  assert.deepEqual(renderCommunitySignals({posts: [{id: 'c1', content: '투표'}]}), []);
  assert.ok(renderCommunitySignals({posts: [{id: 'c2', content: '투표', reactions: {votes: 12}}]}).join('\n').includes('커뮤니티 반응 신호'));

  // 15절: 키워드 포화도 + 미분석 추적 채널 경고
  assert.ok(renderMarketDemand(null).join('\n').includes('수집 전'));
  const mdSum = summarizeMarketDemand({
    byKeyword: [
      {keyword: '영어 연음 축약', opportunityScore: 44.8, marketDemandScore: 187.5, totalResults: 15334, videoCount: 14, analyzedAt: '2026-11-19T16:00:00Z'},
      {keyword: '영어 왕초보 질문', opportunityScore: 107.8, marketDemandScore: 250, totalResults: 199, videoCount: 13, analyzedAt: '2026-11-15T16:00:00Z'},
    ],
    trackedChannels: [
      {channelId: 'UC1', channelTitle: '수키', subscriberCount: 2350, analyzedAt: null, status: 'candidate'},
      {channelId: 'UC2', channelTitle: '분석됨', subscriberCount: 10000, analyzedAt: '2026-11-20T00:00:00Z', status: 'candidate'},
    ],
  });
  const mdText = renderMarketDemand(mdSum).join('\n');
  assert.ok(mdText.indexOf('영어 왕초보 질문') < mdText.indexOf('영어 연음 축약'), '기회점수 높은 키워드가 먼저 나온다');
  assert.ok(mdText.includes('미분석 추적 채널 1곳') && mdText.includes('수키(구독 2,350명)'));

  // 16절: output/insights 시청자 날것 어휘 파싱 (우리 채널 제외)
  assert.equal(parseInsightVocabMarkdown('- **채널명**: 이해하면 쉬운 영어 (★ 우리 채널)', 'ours.md'), null);
  const parsed = parseInsightVocabMarkdown([
    '# 📊 아웃라이어 영상 댓글 분석 리포트: 발음 챌린지',
    '- **채널명**: 수키 suekii',
    '- **조회수**: 4,180,208회 | **댓글 수집**: 100개',
    '## 🗣️ 3. 시청자의 생생한 어휘 (Audience Vocabulary)',
    '> `지옥의 맥도날드`, `한글 표기의 늪`',
    '## 🎯 4. 호평받은 설명 논리 (What Worked)',
    '- 멜로디로 통째로 설명해 줌',
  ].join('\n'), 'suekii.md');
  assert.deepEqual(parsed.vocab, ['지옥의 맥도날드', '한글 표기의 늪']);
  assert.ok(renderInsightsVocab([parsed]).join('\n').includes('지옥의 맥도날드'));

  // 17절: Kill-First 피치 검증 및 렌더링
  assert.ok(renderPitchLog(summarizePitchLog({pitches: []})).join('\n').includes('기록 전'));
  const bad = validatePitchEntry({id: 'p1', date: '2026-11-23', format: 'SHORTS', topic: 't', decision: 'maybe'});
  assert.ok(bad.length > 0);
  const good = {
    id: 'p2', date: '2026-11-23', format: 'SHORTS', topic: '자음군 교과서 설명',
    audienceBridge: '없음 — 교과서 용어만 나열', tldr: '자음군 3규칙 정리',
    visualBeats: ['단어 카드', '발음 표시'], seriesPremise: '단발',
    decision: 'killed', reason: 'New 시청자 연결 고리 없고 시각 한 방이 약함',
  };
  assert.deepEqual(validatePitchEntry(good), []);
  const pitchMd = renderPitchLog(summarizePitchLog({pitches: [good]})).join('\n');
  assert.ok(pitchMd.includes('폐기 1건') && pitchMd.includes('New 시청자 연결 고리 없고'));
});

test('연결 1·3·4(2026-12-01): 7절 채널 다양화·썸네일 시각과 20절(사례집)·21절(기출 단어)이 렌더링된다', async () => {
  const {summarizeOutlierPool, summarizePackagingCases, summarizeRecentTopics, summarizeTrafficSources} = await import('../next-episode-input.mjs');
  const reports = [
    {videoId: 'USED_CH_A', outlierRatio: 200, ratioMethod: 'peer-median-views-v2', ratioStatus: 'ok', meta: {title: '이미 쓴', channelId: 'CHA', channelTitle: '채널A', durationSeconds: 40}, pacing: {}, analysis: {}},
    {videoId: 'NEW_CHA_1', outlierRatio: 90, ratioMethod: 'peer-median-views-v2', ratioStatus: 'ok', meta: {title: '같은채널A1', channelId: 'CHA', channelTitle: '채널A', durationSeconds: 40}, pacing: {}, analysis: {}},
    {videoId: 'NEW_CHB_1', outlierRatio: 30, ratioMethod: 'peer-median-views-v2', ratioStatus: 'ok', meta: {title: '다른채널B1', channelId: 'CHB', channelTitle: '채널B', durationSeconds: 40}, pacing: {}, analysis: {click: {thumbnailVisual: '큰 빨간 화살표와 노란 글자'}}},
    {videoId: 'NEW_CHB_2', outlierRatio: 25, ratioMethod: 'peer-median-views-v2', ratioStatus: 'ok', meta: {title: '다른채널B2', channelId: 'CHB', channelTitle: '채널B', durationSeconds: 40}, pacing: {}, analysis: {}},
  ];
  const sheets = [{episodeId: 'ep40', createdAt: '2026-12-01', sourceVideoId: 'USED_CH_A', references: [], rows: [{key: 'thumbnail', craft: [{source: 'case:c-used', appliedTo: ['thumb:A']}]}]}];
  const pool = summarizeOutlierPool(reports, sheets, {unusedPerFormat: 2});
  // 최근 쓴 채널A보다 신선한 채널B가 먼저, 그리고 1채널 1편씩 먼저
  assert.equal(pool.unusedShorts[0].videoId, 'NEW_CHB_1');

  const casesSum = summarizePackagingCases({
    cases: [
      {id: 'c-used', status: 'active', format: 'LONGFORM', genre: '뉴스', transfer: '쓴 원리', usedIn: [{episodeId: 'ep40', appliedTo: 'thumb:A'}]},
      {id: 'c-new', status: 'active', format: 'SHORTS', genre: '살림', transfer: '새 쇼츠 원리', numbers: {xMedian: 6.2}, usedIn: []},
    ],
  }, sheets);
  const topicsSum = summarizeRecentTopics({
    historyEntries: [
      {episodeSlug: 'ep30', episodeLabel: 'EP30', topic: 'chocolate 가운데 소리', producedAt: '2026-11-18'},
      {episodeSlug: 'ep40', episodeLabel: 'EP40', topic: '영국식 chocolate 발음', producedAt: '2026-11-30'},
    ],
  });
  const trafficSources = summarizeTrafficSources([
    {insightTrafficSourceType: 'SHORTS', views: 7143, estimatedMinutesWatched: 1463},
    {insightTrafficSourceType: 'YT_SEARCH', views: 633, estimatedMinutesWatched: 139},
  ]);
  const md = renderNextEpisodeInput({
    generatedAt: now.toISOString(),
    comparisons: {},
    trafficSources,
    outlierPool: pool,
    packagingCases: casesSum,
    recentTopics: topicsSum,
    narrationFixPairs: [
      {sheetId: 'ep40-shorts-uk-us-chocolate', cutIndex: 4, beforeSentence: '넘기고,', afterSentence: '발음하고,'},
    ],
  });
  assert.ok(md.includes('### 채널 유입 경로') && md.includes('쇼츠 피드'));
  assert.ok(md.includes('대표님이 직접 고친 말 짝') && md.includes('발음하고,'));
  assert.ok(md.includes('썸네일 화면: 큰 빨간 화살표와 노란 글자'));
  assert.ok(md.includes('## 20. 썸네일·제목 사례집 현황'));
  assert.ok(md.includes('case:c-new'));
  assert.ok(md.includes('case:c-used') && md.includes('★최근 3편'));
  assert.ok(md.includes('## 21. 최근 다룬 소재·핵심 영어 단어'));
  assert.ok(md.includes('`chocolate`(2편: EP40, EP30)'));
});

test('2차 정비 슬림 출력: 비학습 검색어 필터·고/저배수 대조·일반어 불용어 제거·5절 슬림 렌더링', async () => {
  const {filterLearningSearchTerms, summarizePillar2Hub, renderPillar2Hub, summarizeRecentTopics, renderSlimNextEpisodeInput} = await import('../next-episode-input.mjs');
  const {kept, droppedCount} = filterLearningSearchTerms([
    {insightTrafficSourceDetail: '영단어', views: 200},
    {insightTrafficSourceDetail: '울타이트리프팅', views: 3},
    {insightTrafficSourceDetail: '모몽가', views: 2},
  ]);
  assert.deepEqual(kept.map((k) => k.insightTrafficSourceDetail), ['영단어']);
  assert.equal(droppedCount, 2);

  const p2 = summarizePillar2Hub(
    {updatedAt: '2026-12-03T10:00:00Z', entries: {h1: {status: 'analyzed'}, l1: {status: 'analyzed'}}},
    [
      {videoId: 'h1', format: '롱폼', title: '고배수 영상', ratio: {outlierRatio: 11.7}, stats: {viewCount: 1000}, analysis: {packaging: {titleHook: {pattern: '반전'}}, narration: {evidenceOrAnalogy: {what: '국밥 비유'}}}},
      {videoId: 'l1', format: '롱폼', title: '저배수 대조 영상', ratio: {outlierRatio: 0.8}, stats: {viewCount: 100}, analysis: {packaging: {titleHook: {pattern: '평범'}}, narration: {evidenceOrAnalogy: {what: '설명'}}}},
    ],
  );
  assert.equal(p2.ratioContrast.high.length, 1);
  assert.equal(p2.ratioContrast.low.length, 1);
  assert.ok(renderPillar2Hub(p2).join('\n').includes('고배수(3배↑) vs 저배수 대조'));

  const topics = summarizeRecentTopics({
    historyEntries: [
      {episodeSlug: 'ep31', episodeLabel: 'EP31', topic: 'chocolate 다섯 가지', producedAt: '2026-11-20'},
      {episodeSlug: 'ep40', episodeLabel: 'EP40', topic: 'chocolate 열 가지', producedAt: '2026-11-30'},
    ],
  });
  const words = topics.repeatedWords.map((w) => w.word);
  assert.ok(words.includes('chocolate'));
  assert.ok(!words.includes('가지'));

  const slim = renderSlimNextEpisodeInput({
    generatedAt: '2026-12-03T13:00:00Z',
    searchTerms: [{insightTrafficSourceDetail: '영단어', views: 200}, {insightTrafficSourceDetail: '울타이트리프팅', views: 3}],
    pillar2Hub: p2,
    recentTopics: topics,
  });
  assert.ok(!slim.includes('울타이트리프팅'));
  assert.ok(!slim.includes('## 13.'));
  assert.ok(slim.includes('## 5. 읽기 전용 참고 보관함 안내'));
});

test('기획 시작 명령: 국내 트렌드가 비었거나 14일 지났을 때만 1번 받는다(2026-12-06), 해외는 끄고 부른다', async () => {
  const {koreanTrendsNeedRefresh} = await import('../next-episode-input.mjs');
  const now = new Date('2026-12-06T10:00:00Z');
  assert.equal(koreanTrendsNeedRefresh(null, {now}), true);
  assert.equal(koreanTrendsNeedRefresh({collectedAt: '2026-12-05T00:00:00Z', googleTrends: [], youtubePopular: []}, {now}), true); // 비어 있음(12/03~12/06 실제 상태)
  assert.equal(koreanTrendsNeedRefresh({collectedAt: '2026-12-05T00:00:00Z', googleTrends: [{}], youtubePopular: []}, {now}), false);
  assert.equal(koreanTrendsNeedRefresh({collectedAt: '2026-11-20T00:00:00Z', googleTrends: [{}], youtubePopular: [{}]}, {now}), true);
  const {readFileSync} = await import('node:fs');
  const src = readFileSync(new URL('../next-episode-input.mjs', import.meta.url), 'utf8');
  assert.match(src, /collectKoreanTrends\(\{includeOverseas: false\}\)/);
  assert.ok(src.includes('if (!koreanTrendsNeedRefresh(input.koreanTrends)) out.push(...renderKoreanTrends('), '요약 0절이 가리키는 13절(트렌드)이 줄인 본에도 실려야 한다');
  const loop = readFileSync(new URL('../daily-loop.mjs', import.meta.url), 'utf8');
  assert.ok(!loop.includes('collectKoreanTrends'), '매일 새벽 루프는 국내 트렌드를 받지 않는다(12/03 잡음 판정)');
});

test('기획 방화벽: 점검 없이 "통과"라고 쓰지 않고, 실제 점검 명령(plan-check)을 가리킨다(거짓 통과 걷어 냄 ①-1 → 점검 코드 ①-2·3, 2026-12-06)', async () => {
  const {renderKeywordTriage} = await import('../next-episode-input.mjs');
  const md = renderKeywordTriage({updatedAt: '2026-12-06T00:00:00Z', recentTopics: ['a', 'b'], counts: {}}).join('\n');
  assert.match(md, /방화벽: 후보가 정해지면 npm run plan-check로 점검/);
  assert.ok(!md.includes('방화벽: 통과'));
});

test('renderTrendClips: 허브에서 뺀 예능 클립을 기획 입력의 트렌드 섞기 재료로 보이고, 없으면 절 자체를 안 쓴다(bug-20261206-4)', async () => {
  const {renderTrendClips} = await import('../next-episode-input.mjs');
  assert.deepEqual(renderTrendClips([]), []);
  const md = renderTrendClips([{videoId: 'v1', title: '콩글리시 클립', channelTitle: '짤막엔터', format: '쇼츠', viewCount: 2293834, analyzed: true}]).join('\n');
  assert.match(md, /트렌드 섞기 재료/);
  assert.match(md, /콩글리시 클립 \(짤막엔터 · 조회 2,293,834회\) · https:\/\/youtu\.be\/v1 · 분석본 있음/);
  assert.match(md, /clipRights/, '원본 클립을 쓰면 권리 증빙이 필요하다고 같이 적는다');
});

test('renderDualVerdictComparison: 두 판정(옛 1.5배 vs 새벽 2축)을 나란히 보이고 엇갈림을 상단에 표시한다(feature-20261206-4)', async () => {
  const {renderDualVerdictComparison} = await import('../next-episode-input.mjs');
  assert.deepEqual(renderDualVerdictComparison(null), []);
  const ledger = {
    rows: [
      {
        episode: 'EP20',
        format: 'LONGFORM',
        published: {date: '2026-11-20'},
        results: {views7d: 50},
        verdicts: {planning: {label: '보류', verdict: 'hold'}, twoAxis: {label: '💤 부진 (휴식)', category: 'underperformed_rest'}, disagree: false},
      },
      {
        episode: 'EP21',
        format: 'LONGFORM',
        published: {date: '2026-11-21'},
        results: {views7d: 600},
        verdicts: {planning: {label: '통함', verdict: 'worked'}, twoAxis: {label: '⭐ 진짜 효자', category: 'true_winner'}, disagree: false},
      },
      {
        episode: 'EP25',
        format: 'SHORTS',
        published: {date: '2026-11-10'},
        results: {views7d: 1286},
        verdicts: {planning: {label: '보통', verdict: 'neutral'}, twoAxis: {label: '⭐ 진짜 효자', category: 'true_winner'}, disagree: true},
      },
    ],
  };
  const lines = renderDualVerdictComparison(ledger);
  const md = lines.join('\n');
  assert.match(md, /두 판정 모두 있음 3편 · 엇갈림 1편/);
  const ep25Idx = lines.findIndex((l) => l.includes('| EP25 |'));
  const ep21Idx = lines.findIndex((l) => l.includes('| EP21 |'));
  const ep20Idx = lines.findIndex((l) => l.includes('| EP20 |'));
  assert.ok(ep25Idx > 0 && ep21Idx > ep25Idx && ep20Idx > ep21Idx, '엇갈림 행(EP25) → 최신 일치 행(EP21) → 옛 보류 행(EP20) 순');
  assert.match(lines[ep25Idx], /\| 2026-11-10 \| 1286회 \| 보통 \| ⭐ 진짜 효자 \| ⚠️ 엇갈림 \|/);
  assert.match(lines[ep21Idx], /\| 2026-11-21 \| 600회 \| 통함 \| ⭐ 진짜 효자 \| 일치 \|/);
  assert.match(lines[ep20Idx], /\| 2026-11-20 \| 50회 \| 보류 \| 💤 부진 \(휴식\) \| 보류·기록만 \|/);
});

test('renderDesignDrawerSection: 디자인 재료 서랍 항목과 7일 시청 지속 실측을 기획 입력에 표시한다', async () => {
  const {renderDesignDrawerSection} = await import('../next-episode-input.mjs');
  const md = renderDesignDrawerSection(
    {items: [{id: 'dd-20261206-1', title: '인트로 컷', categories: ['모션그래픽'], tags: {take: '0.2초 탄성'}}]},
    {rows: [{episode: 'EP38', ingredients: {designDrawerRefs: ['dd-20261206-1']}, results: {avgViewPct: 55.0, stayedPct: 70.0}}]},
  ).join('\n');
  assert.match(md, /### 디자인 재료 서랍/);
  assert.match(md, /dd-20261206-1/);
  assert.match(md, /0\.2초 탄성/);
  assert.match(md, /1편 \(평균 시청 55% · 계속 시청 70%\)/);

  // 묶음 4(4-1): 직전 3편에 쓰인 카드는 자동 선별 추천에서 제외된다
  const mdWithRecent = renderDesignDrawerSection(
    {
      items: [
        {id: 'dd-20261207-1', title: '최근 쓴 카드', status: 'ready', targetStages: ['Y3'], categories: ['색'], analysis: {principles: ['p1', 'p2', 'p3'], translation3060: '최근 카드 원리'}},
        {id: 'dd-20261207-2', title: '이번 편 추천 카드', status: 'ready', targetStages: ['Y3'], categories: ['모션그래픽'], analysis: {principles: ['m1', 'm2', 'm3'], translation3060: '새 모션 원리'}},
      ],
    },
    {rows: []},
    {sheets: [{episodeId: 'ep37', createdAt: '2026-12-07', rows: [{key: 'visual', drawerRef: 'dd-20261207-1'}]}]},
  ).join('\n');
  assert.match(mdWithRecent, /이번 편 AI 자동 선별 추천/);
  assert.match(mdWithRecent, /dd-20261207-2/);
  assert.match(mdWithRecent, /직전 3편 중복 제외됨: dd-20261207-1/);
});

test('경쟁 154편 4단계 원리 요약 및 썸네일 사례집 슬림 본문 연결(2026-12-10-plan-core-viewer-3pillar-data-loop)', async () => {
  const {
    summarizePillar2FourStage,
    renderPillar2FourStage,
    summarizePackagingCasesSlim,
    renderPackagingCasesSlim,
    summarizePillar2Hub,
    renderSlimNextEpisodeInput,
  } = await import('../next-episode-input.mjs');

  // 빈 입력 방어: 임의 대체 숫자 없이 빈 배열 반환
  assert.deepEqual(renderPillar2FourStage(summarizePillar2FourStage([])), []);
  assert.equal(summarizePackagingCasesSlim({cases: []}, []), null);
  assert.deepEqual(renderPackagingCasesSlim(null), []);

  const items = [
    {
      videoId: 'lf-high-1',
      format: '롱폼',
      title: '원어민 발음 착각 5가지',
      ratio: {ratioStatus: 'ok', computedRatio: 12.5, outlierRatio: 12.5},
      stats: {viewCount: 50000},
      analysis: {
        packaging: {titleHook: {pattern: '착각 깨기 + 숫자 5가지'}},
        narration: {
          first3sHook: {what: '단어 뜻 설명 없이 바로 귀로 들려주는 청각 훅'},
          curiosityOpenClose: {what: '익숙한 단어 오독을 제시하고 끝에서 해소'},
          openLoops: [{what: '마지막 5번 단어가 가장 많이 틀린다고 예고'}],
          patternBreaks: [{what: '발음 실패 사례 후 원어민 정상 속도 비교 전환'}],
          endingPayoff: {what: '처음 낸 3문장을 자막 없이 다시 들려주며 성취 증명'},
        },
        comments: {painPoints: [{pain: '철자대로 읽으면 원어민이 못 알아듣는 막힘'}]},
      },
    },
    {
      videoId: 'lf-mid-high',
      format: '롱폼',
      title: '3.5배 구간 테스트',
      ratio: {ratioStatus: 'ok', computedRatio: 3.5, outlierRatio: 3.5},
      stats: {viewCount: 9000},
      analysis: {
        packaging: {titleHook: {pattern: '3배 이상 고배수 합계에 포함돼야 함'}},
        narration: {
          endingPayoff: {what: '제공된 자막 원문이 세 번째 동사 설명 도중 중단되어 영상 전체의 최종 마무리는 담겨 있지 않으나 참고용'},
        },
      },
    },
    {
      videoId: 'lf-base-1',
      format: '롱폼',
      title: '기초 영어 발음 정리',
      ratio: {ratioStatus: 'ok', computedRatio: 1.8, outlierRatio: 1.8},
      stats: {viewCount: 3000},
      analysis: {
        packaging: {titleHook: {pattern: '평범한 교과서식 나열'}},
        narration: {
          first3sHook: {what: '인사 후 개념 설명'},
          patternBreaks: [{what: '단순 슬라이드 넘김'}],
          endingPayoff: {what: '구독 좋아요 부탁으로 마무리'},
        },
      },
    },
    {
      videoId: 'lf-hold-1',
      format: '롱폼',
      title: '판정 보류 영상',
      ratio: {ratioStatus: 'hold', outlierRatio: 99},
      stats: {viewCount: 99999},
      analysis: {packaging: {titleHook: {pattern: '보류라 제외돼야 함'}}},
    },
  ];
  const four = summarizePillar2FourStage(items);
  assert.equal(four['롱폼'].validCount, 3); // hold 1편 제외
  assert.equal(four['롱폼'].highCount, 2); // 12.5배 + 3.5배 모두 포함
  assert.equal(four['롱폼'].baselineCount, 1);
  assert.equal(four['롱폼'].highCount + four['롱폼'].baselineCount, four['롱폼'].validCount); // 표본 합계 일치
  assert.equal(four['롱폼'].under1Count, 0);

  const fourMd = renderPillar2FourStage(four).join('\n');
  assert.ok(fourMd.includes('4단계 원리 대조'));
  assert.ok(fourMd.includes('1배 미만 0편'));
  assert.ok(fourMd.includes('청각 훅') && fourMd.includes('성취 증명'));
  assert.ok(fourMd.includes('대조(1~2배): 인사 후 개념 설명')); // 3단계 대조군 내용 비교 포함
  assert.ok(!fourMd.includes('장치 보유율')); // 스키마 혼재 가짜 비율 제거 확인
  assert.ok(!fourMd.includes('제공된 자막 원문이')); // 잘린 자막 메타 오류 문구 제외 확인
  assert.ok(!fourMd.includes('보류라 제외돼야 함'));

  const casesLib = {
    cases: [
      {id: 'c-lf-used', status: 'active', format: 'LONGFORM', genre: '영어', usedIn: [{episodeId: 'ep36'}], numbers: {xMedian: 9}, analysis: {synergy: '기사용 롱폼'}, contrast: {why: '대조1'}},
      {id: 'c-lf-new', status: 'active', format: 'LONGFORM', genre: '방송', usedIn: [], numbers: {xMedian: 6.3}, analysis: {synergy: '썸네일 결과 선제시 + 제목 이유 질문'}, creditWhy: '같은 채널 0.6배 대비 대비 큼', contrast: {why: '대조2'}},
      {id: 'c-sh-new', status: 'active', format: 'SHORTS', genre: '예능', usedIn: [], numbers: {xMedian: 15}, transfer: '시선 고정 2컷 비교', contrast: {why: '대조3'}},
    ],
  };
  const pkgSlim = summarizePackagingCasesSlim(casesLib, [], {perFormat: 1});
  assert.equal(pkgSlim.total, 3);
  assert.equal(pkgSlim.withContrastCount, 3);
  assert.equal(pkgSlim.longform[0].id, 'c-lf-new'); // 미사용+대조군 우선
  assert.equal(pkgSlim.shorts[0].id, 'c-sh-new');

  const ledger = {updatedAt: '2026-12-10T00:00:00Z', entries: {'lf-high-1': {status: 'analyzed'}, 'lf-base-1': {status: 'analyzed'}, 'lf-hold-1': {status: 'analyzed'}}};
  const slimMd = renderSlimNextEpisodeInput({
    generatedAt: '2026-12-10T07:00:00Z',
    pillar2Hub: summarizePillar2Hub(ledger, items),
    packagingCasesSlim: pkgSlim,
  });
  assert.ok(slimMd.includes('### 4단계 원리 대조'));
  assert.ok(slimMd.includes('### 2단계 클릭 보강 · 이웃 썸네일 사례집 핵심 대조'));
  assert.ok(slimMd.includes('case:c-lf-new') && slimMd.includes('case:c-sh-new'));
});

test('bug-20261215-10·11·12 및 슬림 6종 루프 데이터·autoPicks 연결 검증', async () => {
  const {
    summarizePillar1Keywords,
    renderPillar1Keywords,
    summarizePillar2FourStage,
    renderPillar2FourStage,
    summarizePillar2Hub,
    renderSlimPlanningSummary,
    renderSlimNextEpisodeInput,
  } = await import('../next-episode-input.mjs');

  // bug-20261215-10: 가전블로그 시드·엉뚱 연관어 제외 및 유튜브 시드 6개 상한
  const p1 = summarizePillar1Keywords({
    updatedAt: '2026-12-15T00:00:00Z',
    seeds: [
      {seed: '영어 발음', tag: '유튜브', naverRelatedTop: [
        {keyword: '로보카폴리', total: 13280},
        {keyword: '중국어', total: 5000},
        {keyword: '파일', total: 4000},
        {keyword: '시사', total: 3000},
        {keyword: '영어발음기호', total: 4350},
      ]},
      {seed: '영어 듣기', tag: '유튜브', naverRelatedTop: [{keyword: '영어듣기평가', total: 2200}]},
      {seed: '세탁기 건조기', tag: '가전블로그', naverRelatedTop: [{keyword: '세탁기', total: 90000}]},
    ],
  });
  const p1FirstRelated = p1.seeds[0].topRelated.map((k) => k.keyword);
  assert.deepEqual(p1FirstRelated, ['영어발음기호']);
  assert.equal(p1.seeds[2].topRelated[0].keyword, '세탁기', '가전블로그 시드 자체에는 가전 필터 미적용');
  const p1Md = renderPillar1Keywords(p1).join('\n');
  assert.ok(p1Md.includes('영어발음기호') && !p1Md.includes('세탁기 건조기'));

  const manySeeds = Array.from({length: 8}, (_, i) => ({seed: `시드${i + 1}`, tag: '유튜브', topRelated: [{keyword: `연관${i + 1}`, total: 100}]}));
  const summary0 = renderSlimPlanningSummary({
    generatedAt: '2026-12-15T00:00:00Z',
    pillar1Keywords: {updatedAt: '2026-12-15T00:00:00Z', seeds: [...manySeeds, {seed: '세탁기추천', tag: '가전블로그', topRelated: [{keyword: '세탁기', total: 100}]}]},
    autoPicks: {
      dateKst: '2026-12-15',
      picks: [
        {channel: 'youtube_shorts', channelLabel: '📱 유튜브 쇼츠', title: '매일 쓰는 영단어 12개', recommendedTiming: '다음 빈 자리', reason: '경쟁 허브 27배'},
        {channel: 'blog_tech', channelLabel: '🔌 가전 블로그', title: '세탁기 건조기 비교', recommendedTiming: '내일', reason: '가전 글'},
      ],
    },
  }).join('\n');
  assert.ok(summary0.includes('0-2. **AI 추천 후보(2026-12-15 기준 · auto-picks.json)**:'));
  assert.ok(summary0.includes('매일 쓰는 영단어 12개') && !summary0.includes('세탁기 건조기 비교'));
  assert.ok(summary0.includes('시드6') && !summary0.includes('시드7') && !summary0.includes('세탁기추천'));

  // bug-20261215-11: 헛자막·노래 발성 문구 차단
  const fourNoise = summarizePillar2FourStage([
    {
      videoId: 'noise-1',
      format: '쇼츠',
      title: '고음 발성 연습',
      channelTitle: '보컬',
      ratio: {ratioStatus: 'ok', outlierRatio: 9},
      analysis: {
        packaging: {titleHook: {pattern: '야생화 고음 구간 정리'}},
        narration: {
          first3sHook: {what: '3초 훅 요소가 없음'},
          curiosityOpenClose: {what: 'Thank you for watching'},
          endingPayoff: {what: '한 문장뿐이라 자막 원문에 없음 회수 없이 끝남'},
        },
      },
    },
  ]);
  assert.equal(renderPillar2FourStage(fourNoise).join('\n').includes('야생화'), false);
  assert.equal(renderPillar2FourStage(fourNoise).join('\n').includes('Thank you for watching'), false);
  const hubNoise = summarizePillar2Hub(
    {updatedAt: '2026-12-15T00:00:00Z', entries: {sing1: {status: 'analyzed'}}},
    [{videoId: 'sing1', format: '쇼츠', title: '야생화 고음 발성', channelTitle: '보컬', ratio: {outlierRatio: 10}, analysis: {}}],
  );
  assert.equal(hubNoise.topItems.length, 0);

  // bug-20261215-12 + 6종 루프 데이터 연결
  const ledgerWithVerdict = {
    rows: [
      {
        episode: 'EP37',
        format: 'LONGFORM',
        published: {date: '2026-12-05'},
        results: {views7d: 112},
        verdicts: {planning: {label: '보류', verdict: 'hold'}, twoAxis: {label: '⭐ 진짜 효자', category: 'true_winner'}, disagree: true},
      },
    ],
  };
  const slimFull = renderSlimNextEpisodeInput({
    generatedAt: '2026-12-15T09:00:00Z',
    freshness: {catalogSyncedAt: '2026-12-15T00:00:00Z', analyticsRange: '2026-11-15~2026-12-14', audienceNeedsUpdatedAt: '2026-12-14T10:00:00Z'},
    outcomes: [{label: 'EP30', publishedAt: '2026-11-20', views7d: 50, verdict: 'hold', reason: '옛 표본 부족'}],
    successPatternCount: 1,
    successPatterns: [{status: '가설', format: '롱폼', episode: 'EP37', coreSuccessFactor: '질문 30개 듣기 루프', views7d: 112}],
    episodeLedger: ledgerWithVerdict,
    comparisons: {
      LONGFORM: {
        format: 'LONGFORM',
        count: 6,
        medianViews7d: 50,
        smallSample: true,
        status: 'ok',
        top: [{videoId: 'LTOP1', title: '상위 롱폼', views7d: 112, ctr: 3.5, impressions: 700, averageViewPercentage: 42}],
        bottom: [{videoId: 'LBOT1', title: '하위 롱폼', views7d: 10, ctr: null, impressions: null, averageViewPercentage: null}],
      },
    },
    retention: [{title: '유지곡선A', format: 'SHORTS', durationSeconds: 40, drops: [{fromSec: 3, toSec: 4, drop: 0.08}], watchAt: {end: 0.45}}],
    studio: {periods: {'4_weeks': {startDate: '2026-11-15', endDate: '2026-12-13', fetchedAt: '2026-12-14T00:00:00Z', total: {newViewers: 80, returningViewers: 20, stayedToWatchPercent: 41.2}, videos: {s1: {stayedToWatchPercent: 45.1, views: 500, durationSec: 38}}}}},
    titles: {s1: '스튜디오 쇼츠1'},
    audienceCountries: {periods: {'28d': {startDate: '2026-11-15', endDate: '2026-12-13', totalViews: 1000, rows: [{country: 'KR', views: 950, viewsShare: 0.95}, {country: 'US', views: 50, viewsShare: 0.05}]}}},
    viewerComments: [{videoId: 'LTOP1', title: '상위 롱폼', text: '이 발음이 왜 그렇게 들리나요?', publishedAt: '2026-12-14T00:00:00Z', question: true, replied: false}],
    trendClips: [{videoId: 'clip1', title: '예능 콩글리시', channelTitle: '예능채널', format: '쇼츠', viewCount: 50000, analyzed: false}],
    audience: {
      painPoint: [{text: '연음이 붙으면 안 들림', videoCount: 4, channels: ['채널A']}],
      question: [{text: 't 발음이 왜 ㄹ로 들리나요?', videoCount: 3, channels: ['채널B']}],
    },
  });
  assert.doesNotMatch(slimFull, /undefined|NaN/);
  assert.ok(slimFull.includes('[가설 · 롱폼 · EP37] 질문 30개 듣기 루프 (7일 조회 112회)'));
  assert.ok(slimFull.includes('### 두 판정 나란히 보기'));
  assert.ok(!slimFull.includes('옛 표본 부족'), 'episodeLedger가 있으면 옛 1.5배 보류 표로 폴백하지 않는다');
  assert.ok(slimFull.includes('### 우리 영상 상·하위 3편 비교'));
  assert.ok(slimFull.includes('## 10. 이탈 지점'));
  assert.ok(slimFull.includes('## 11. 스튜디오 실측'));
  assert.ok(slimFull.includes('## 12. 시청 국가'));
  assert.ok(slimFull.includes('### 우리 채널 시청자 댓글 (최근 60일)'));
  assert.ok(slimFull.includes('### 트렌드 섞기 재료'));
  assert.ok(slimFull.includes('### 검증된 시청자 고민·질문 (audience-needs.json · 갱신 2026-12-14)'));
  assert.ok(slimFull.includes('연음이 붙으면 안 들림'));
  assert.ok(slimFull.includes('t 발음이 왜 ㄹ로 들리나요?'));

  // episodeLedger 없으면 옛 1.5배 표 폴백 유지
  const slimFallback = renderSlimNextEpisodeInput({
    generatedAt: '2026-12-15T09:00:00Z',
    outcomes: [{label: 'EP30', publishedAt: '2026-11-20', views7d: 50, verdict: 'hold', reason: '옛 표본 부족'}],
  });
  assert.ok(slimFallback.includes('옛 표본 부족'));
});

test('12/17 다이어트 기획 입력(renderDietNextEpisodeInput): 5개 절만 내고 가장 꽉 찬 입력에서도 120줄·1만 자 안에 들어온다', async () => {
  const {renderDietNextEpisodeInput, checkPlanningInputSize, PLANNING_INPUT_LIMITS, writeNextEpisodeInput} = await import('../next-episode-input.mjs');
  const {mkdtempSync, mkdirSync, readFileSync, rmSync} = await import('node:fs');
  const {tmpdir} = await import('node:os');
  const {join} = await import('node:path');

  const longStr = (p) => `${p}_${'가나다라마바사아자차카타파하'.repeat(8)}`;
  const fullDiet = renderDietNextEpisodeInput({
    generatedAt: '2026-12-17T01:00:00Z',
    freshness: {catalogSyncedAt: '2026-12-17T00:00:00Z', analyticsRange: '2026-11-18~2026-12-16'},
    ownerPlanningNotes: Array.from({length: 12}, (_, i) => ({
      channelLabel: `채널${i}`,
      title: longStr(`기획제목${i}`),
      priorityLabel: '높음',
      memo: longStr(`메모${i}`),
    })),
    autoPicks: {
      dateKst: '2026-12-17',
      picks: [
        ...Array.from({length: 8}, (_, i) => ({
          channel: 'youtube_shorts',
          channelLabel: `유튜브${i}`,
          title: longStr(`추천${i}`),
          recommendedTiming: '이번 주 내내',
          reason: longStr(`이유${i}`),
        })),
        {channel: 'blog_tech', channelLabel: '블로그', title: '가전글제외', reason: '제외됨'},
      ],
    },
    outcomes: Array.from({length: 15}, (_, i) => ({label: `EP${i}`, publishedAt: '2026-12-10', views7d: 100 + i, verdict: i % 2 ? 'worked' : 'hold', reason: longStr(`판정이유${i}`)})),
    episodeLedger: {
      rows: Array.from({length: 15}, (_, i) => ({
        episode: `EP${40 - i}`,
        format: i % 2 ? 'SHORTS' : 'LONGFORM',
        published: {date: '2026-12-10'},
        results: {views7d: 300 + i},
        verdicts: {planning: {label: '통함', verdict: 'worked'}, twoAxis: {label: '안정형', category: 'steady'}, disagree: i < 2},
      })),
    },
    comparisons: {
      LONGFORM: {
        count: 12,
        medianViews7d: 250,
        smallSample: true,
        top: Array.from({length: 6}, (_, i) => ({videoId: `LT${i}`, title: longStr(`롱상위${i}`), views7d: 500 + i, ctr: 4.2, impressions: 1000, averageViewPercentage: 45})),
        bottom: Array.from({length: 6}, (_, i) => ({videoId: `LB${i}`, title: longStr(`롱하위${i}`), views7d: 50 + i, ctr: 1.2, impressions: 400, averageViewPercentage: 22})),
      },
      SHORTS: {
        count: 12,
        medianViews7d: 800,
        smallSample: false,
        top: Array.from({length: 6}, (_, i) => ({videoId: `ST${i}`, title: longStr(`쇼상위${i}`), views7d: 2000 + i, ctr: null, impressions: null, averageViewPercentage: 70})),
        bottom: Array.from({length: 6}, (_, i) => ({videoId: `SB${i}`, title: longStr(`쇼하위${i}`), views7d: 100 + i, ctr: null, impressions: null, averageViewPercentage: 30})),
      },
    },
    studio: {
      periods: {
        '4_weeks': {
          total: {newViewers: 1200, returningViewers: 300, stayedToWatchPercent: 46.5},
          videos: {
            sHigh: {stayedToWatchPercent: 45.0, views: 5000, durationSec: 38},
            sMid: {stayedToWatchPercent: 44.9, views: 4000, durationSec: 35},
            sExtra1: {stayedToWatchPercent: 52.1, views: 3000, durationSec: 40},
            sExtra2: {stayedToWatchPercent: 39.5, views: 2500, durationSec: 33},
            sExtra3: {stayedToWatchPercent: 48.0, views: 2000, durationSec: 31},
            sExtra4: {stayedToWatchPercent: 90.0, views: 1000, durationSec: 29},
          },
        },
      },
    },
    titles: {sHigh: '역승격 경계 쇼츠 45%', sMid: '미달 쇼츠 44.9%', sExtra1: longStr('쇼츠제목')},
    viewerComments: Array.from({length: 10}, (_, i) => ({publishedAt: '2026-12-16', title: longStr(`영상${i}`), text: longStr(`댓글내용${i}`), question: i >= 6})),
    pillar2Hub: {
      analyzedCount: 150,
      ratioContrast: {
        high: [
          ...Array.from({length: 6}, (_, i) => ({format: '롱폼', title: longStr(`경쟁롱폼${i}`), outlierRatio: 8.5 + i})),
          ...Array.from({length: 6}, (_, i) => ({format: '쇼츠', title: longStr(`경쟁쇼츠${i}`), outlierRatio: 11.2 + i})),
        ],
      },
      fourStage: {
        '롱폼': {
          validCount: 70,
          highCount: 12,
          discover: Array.from({length: 6}, (_, i) => ({text: longStr(`발견롱${i}`)})),
          watchTime: {
            openingHooks: Array.from({length: 6}, (_, i) => ({text: longStr(`훅롱${i}`)})),
            baselineHooks: Array.from({length: 4}, (_, i) => ({text: longStr(`보통훅롱${i}`)})),
            curiosityAndLoops: Array.from({length: 5}, (_, i) => ({text: longStr(`루프롱${i}`)})),
            endingPayoffs: Array.from({length: 5}, (_, i) => ({text: longStr(`회수롱${i}`)})),
            baselinePayoffs: Array.from({length: 3}, (_, i) => ({text: longStr(`보통회수롱${i}`)})),
          },
        },
        '쇼츠': {
          validCount: 80,
          highCount: 15,
          discover: Array.from({length: 6}, (_, i) => ({text: longStr(`발견쇼${i}`)})),
          watchTime: {
            openingHooks: Array.from({length: 6}, (_, i) => ({text: longStr(`훅쇼${i}`)})),
            baselineHooks: Array.from({length: 4}, (_, i) => ({text: longStr(`보통훅쇼${i}`)})),
            curiosityAndLoops: Array.from({length: 5}, (_, i) => ({text: longStr(`루프쇼${i}`)})),
            endingPayoffs: Array.from({length: 5}, (_, i) => ({text: longStr(`회수쇼${i}`)})),
            baselinePayoffs: Array.from({length: 3}, (_, i) => ({text: longStr(`보통회수쇼${i}`)})),
          },
        },
      },
    },
    pillar1Keywords: {
      seeds: Array.from({length: 8}, (_, i) => ({
        seed: `시드${i}`,
        tag: '유튜브',
        topRelated: Array.from({length: 5}, (_, j) => ({keyword: longStr(`키워드${i}_${j}`), total: 10000 - i * 100 - j})),
      })),
    },
    audience: {question: Array.from({length: 8}, (_, i) => ({text: longStr(`질문${i}`), videoCount: 10 + i}))},
    recentTopics: {items: Array.from({length: 20}, (_, i) => ({label: `EP${i}`, title: longStr(`소재제목${i}`), words: ['word1', 'word2', 'word3', 'word4', 'word5']}))},
    pitchLog: {recentKilled: Array.from({length: 8}, (_, i) => ({date: '2026-12-10', format: '롱폼', topic: longStr(`폐기${i}`), reason: longStr(`폐기사유${i}`)}))},
    reviews: Array.from({length: 6}, (_, i) => ({slug: `ep3${i}`, publishedOn: '2026-12-10', lessons: [longStr(`교훈A${i}`), longStr(`교훈B${i}`), longStr(`교훈C${i}`)]})),
    narrationFixPairs: Array.from({length: 8}, (_, i) => ({beforeSentence: longStr(`전${i}`), afterSentence: longStr(`후${i}`)})),
  });

  assert.doesNotMatch(fullDiet, /undefined|NaN/);
  const h2 = fullDiet.match(/^## .+$/gm) || [];
  assert.deepEqual(h2, [
    '## 1. 최근 성적',
    '## 2. 터진 이유 3요소 (경쟁 허브 고배수 3배↑ vs 보통)',
    '## 3. 롱폼·쇼츠 연결 후보',
    '## 4. 겹침 막기',
    '## 5. 지난 교훈',
  ]);
  const lines = fullDiet.split('\n');
  assert.equal(lines[0], '# 다음 기획 입력');
  assert.match(lines[1], /^만든 때: 2026-12-17T01:00:00Z/);
  assert.ok(lines.findIndex((l) => l === '## 1. 최근 성적') <= 6, '머리말은 6줄 안이어야 한다');

  const size = checkPlanningInputSize(fullDiet);
  assert.equal(size.ok, true, `가장 꽉 찬 입력도 상한 안에 들어와야 한다: ${size.lines}줄/${PLANNING_INPUT_LIMITS.maxLines}줄, ${size.chars}자/${PLANNING_INPUT_LIMITS.maxChars}자`);

  // 45% 이상만 롱폼 역승격 후보
  assert.match(fullDiet, /역승격 경계 쇼츠 45%.*→ 롱폼 역승격 후보/);
  assert.doesNotMatch(fullDiet, /미달 쇼츠 44\.9%.*→ 롱폼 역승격 후보/);

  // 빈 입력: 숫자를 지어내지 않고 측정 전/분석 전/수집 전/기록 전만 쓴다
  const emptyDiet = renderDietNextEpisodeInput({generatedAt: '2026-12-17T02:00:00Z'});
  assert.match(emptyDiet, /측정 전/);
  assert.match(emptyDiet, /분석 전/);
  assert.match(emptyDiet, /수집 전/);
  assert.match(emptyDiet, /기록 전/);
  assert.doesNotMatch(emptyDiet, /medianViews \|\| 100|undefined|NaN/);

  // writeNextEpisodeInput은 다이어트 판을 쓴다
  const tmpDir = mkdtempSync(join(tmpdir(), 'diet-input-'));
  try {
    mkdirSync(join(tmpDir, 'data', 'youtube'), {recursive: true});
    const written = writeNextEpisodeInput(tmpDir, new Date('2026-12-17T03:00:00Z'));
    const disk = readFileSync(join(tmpDir, 'data', 'youtube', 'next-episode-input.md'), 'utf8');
    assert.equal(written, disk);
    assert.deepEqual(disk.match(/^## .+$/gm), h2);
    assert.match(disk, /^만든 때: 2026-12-17T03:00:00\.000Z/m);
  } finally {
    rmSync(tmpDir, {recursive: true, force: true});
  }
});

test('묶음 3: 3절에서 스튜디오 쇼츠마다 짝 롱폼(연결됨/안 됨/없음)과 쇼츠 링크 유입 합계·상위 3편을 표시한다', async () => {
  const {renderDietNextEpisodeInput, checkPlanningInputSize} = await import('../next-episode-input.mjs');
  const rendered = renderDietNextEpisodeInput({
    generatedAt: '2026-12-20T01:00:00Z',
    studio: {
      periods: {
        '4_weeks': {
          videos: {
            S1: {stayedToWatchPercent: 51.2, views: 3200, durationSec: 36},
            S2: {stayedToWatchPercent: 40.0, views: 1500, durationSec: 31},
            S3: {stayedToWatchPercent: 35.0, views: 900, durationSec: 28},
          },
        },
      },
    },
    titles: {
      S1: '연결된 쇼츠',
      S2: '미연결 쇼츠',
      S3: '짝 없는 쇼츠',
      L1: '첫 번째 롱폼 본편',
      L2: '두 번째 롱폼 본편',
      L3: '세 번째 롱폼 본편',
      L4: '네 번째 롱폼 본편',
    },
    packages: [
      {folder: 'ep39-shorts-a', videoId: 'S1', kind: 'shorts', ep: '39'},
      {folder: 'ep40-shorts-b', videoId: 'S2', kind: 'shorts', ep: '40'},
    ],
    pairMaps: {
      longByShort: new Map([['S1', 'L1'], ['S2', 'L2']]),
      shortsByLong: new Map(),
      openLoopByShort: new Map(),
    },
    relatedDone: {'EP39-shorts:related': '2026-12-18T00:00:00Z'},
    shortsLinkTraffic: {
      videos: {
        L1: {total: 10},
        L2: {total: 25},
        L3: {total: 5},
        L4: {total: 2},
      },
    },
  });

  assert.match(rendered, /「연결된 쇼츠」.*→ 롱폼 역승격 후보 · 짝 롱폼 「첫 번째 롱폼 본편」\(연결됨\)/);
  assert.match(rendered, /「미연결 쇼츠」.*· 짝 롱폼 「두 번째 롱폼 본편」\(안 됨\)/);
  assert.match(rendered, /「짝 없는 쇼츠」.*· 짝 롱폼 없음/);
  assert.match(rendered, /- 쇼츠 링크로 롱폼에 온 조회\(롱폼 단위, 쇼츠별 구분 불가\): 합계 42회 · 「두 번째 롱폼 본편」 25회, 「첫 번째 롱폼 본편」 10회, 「세 번째 롱폼 본편」 5회/);
  assert.doesNotMatch(rendered, /네 번째 롱폼 본편/);
  assert.doesNotMatch(rendered, /묶음 3에서 붙인다/);
  assert.equal(checkPlanningInputSize(rendered).ok, true);
});

test('bug-20261218-3: 형식별(롱폼·쇼츠) 고배수 상위 3개씩을 배수 내림차순으로 뽑아 롱폼 수요 소재 제목이 빠지지 않는다', async () => {
  const {summarizePillar2Hub, renderDietNextEpisodeInput, checkPlanningInputSize, rankAudienceNeeds} = await import('../next-episode-input.mjs');
  const entries = {
    s1: {status: 'analyzed'}, s2: {status: 'analyzed'}, s3: {status: 'analyzed'},
    s4: {status: 'analyzed'}, s5: {status: 'analyzed'},
    l1: {status: 'analyzed'}, l2: {status: 'analyzed'},
  };
  const items = [
    {videoId: 's1', format: '쇼츠', title: '쇼츠 1등', ratio: {ratioStatus: 'ok', outlierRatio: 3860}, stats: {viewCount: 900000}, analysis: {comments: {painPoints: [{pain: '쇼츠고민1', quote: '원문1'}]}}},
    {videoId: 's2', format: '쇼츠', title: '쇼츠 2등', ratio: {ratioStatus: 'ok', outlierRatio: 2375}, stats: {viewCount: 600000}, analysis: {}},
    {videoId: 's3', format: '쇼츠', title: '쇼츠 3등', ratio: {ratioStatus: 'ok', outlierRatio: 1155}, stats: {viewCount: 300000}, analysis: {}},
    {videoId: 's4', format: '쇼츠', title: '쇼츠 4등', ratio: {ratioStatus: 'ok', outlierRatio: 500}, stats: {viewCount: 200000}, analysis: {}},
    {videoId: 's5', format: '쇼츠', title: '쇼츠 5등', ratio: {ratioStatus: 'ok', outlierRatio: 100}, stats: {viewCount: 100000}, analysis: {}},
    {videoId: 'l1', format: '롱폼', title: '롱폼 작은배수', ratio: {ratioStatus: 'ok', outlierRatio: 63.35}, stats: {viewCount: 50000}, analysis: {comments: {painPoints: [{pain: '롱폼고민1', quote: '롱폼원문1'}]}}},
    {videoId: 'l2', format: '롱폼', title: '롱폼 큰배수', ratio: {ratioStatus: 'ok', outlierRatio: 144.57}, stats: {viewCount: 120000}, analysis: {}},
  ];
  const p2 = summarizePillar2Hub({updatedAt: '2026-12-18T00:00:00Z', entries}, items);
  const longHigh = p2.ratioContrast.high.filter((x) => x.format === '롱폼');
  const shortsHigh = p2.ratioContrast.high.filter((x) => x.format === '쇼츠');
  assert.deepEqual(longHigh.map((x) => x.outlierRatio), [144.57, 63.35]);
  assert.deepEqual(shortsHigh.map((x) => x.outlierRatio), [3860, 2375, 1155]);

  const ranked = rankAudienceNeeds([
    {type: 'painPoint', text: '발음 th가 어려워요', quote: '발음 th가 어려워요', occurrences: 2, sources: [{videoId: 'v1', channelTitle: 'ch1', sourceType: 'hubPainPoint'}]},
    {type: 'painPoint', text: '대본 추측', occurrences: 5, sources: [{videoId: 'v2', channelTitle: 'ch2', sourceType: 'competitorScript'}]},
  ]);
  assert.equal(ranked.painPoint.length, 1);
  assert.equal(ranked.painPoint[0].hasQuote, true);
  assert.equal(ranked.excludedAiGuesses, 1);

  const md = renderDietNextEpisodeInput({
    generatedAt: '2026-12-18T01:00:00Z',
    freshness: {audienceNeedsUpdatedAt: '2026-12-18T05:00:00Z'},
    pillar2Hub: p2,
    audience: ranked,
  });
  const mdLines = md.split('\n');
  const longIdx = mdLines.findIndex((l) => l.includes('### 롱폼'));
  const shortsIdx = mdLines.findIndex((l) => l.includes('### 쇼츠'));
  const longLine = longIdx >= 0 ? mdLines[longIdx + 1] : '';
  const shortsLine = shortsIdx >= 0 ? mdLines[shortsIdx + 1] : '';
  assert.ok(longLine.includes('롱폼 큰배수') && longLine.includes('롱폼 작은배수'), `롱폼 수요 소재에 롱폼 제목이 나와야 함: ${longLine}`);
  assert.ok(longLine.indexOf('롱폼 큰배수') < longLine.indexOf('롱폼 작은배수'), '롱폼 배수 내림차순');
  assert.ok(shortsLine.includes('쇼츠 1등') && shortsLine.includes('쇼츠 3등') && !shortsLine.includes('쇼츠 4등'), '쇼츠 상위 3개만');
  assert.ok(shortsLine.indexOf('쇼츠 1등') < shortsLine.indexOf('쇼츠 2등') && shortsLine.indexOf('쇼츠 2등') < shortsLine.indexOf('쇼츠 3등'), '쇼츠 배수 내림차순');
  assert.match(md, /검증된 시청자 고민.*갱신 2026-12-18/);
  assert.equal(checkPlanningInputSize(md).ok, true);
});
