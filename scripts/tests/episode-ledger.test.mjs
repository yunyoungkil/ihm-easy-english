// 성적 장부(scripts/episode-ledger.mjs) 시험. 실행: node --test scripts/tests/episode-ledger.test.mjs
// 가짜 데이터의 칸 이름은 실제 파일(catalog.json·studio-first7d.json·video-lifetime.json·views-7d.json·pillar1-keywords.json·transform-sheets)과 같다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, statSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {
  buildEpisodeLedger, extractReviewReason, judgeDisagree, kstParts, loadAndWriteEpisodeLedger, NO_RECORD, resolveSheetsByFolder, summarizeLedger,
} from '../episode-ledger.mjs';

const NOW = new Date('2026-12-06T00:00:00Z');
const video = (over = {}) => ({videoId: 'AAAAAAAAAAA', title: '시험 영상', publishedAt: '2026-11-18T11:00:00Z', privacyStatus: 'public', durationSeconds: 72, format: 'SHORTS', ...over});

test('자료가 하나도 없으면 짐작하지 않고 기록 없음·null로 둔다', () => {
  const {rows} = buildEpisodeLedger({catalogVideos: [video()], now: NOW});
  assert.equal(rows.length, 1);
  const r = rows[0];
  assert.equal(r.episode, NO_RECORD);
  assert.equal(r.folder, NO_RECORD);
  assert.equal(r.ingredients.topic, NO_RECORD);
  assert.equal(r.ingredients.sourcesFromBrief, NO_RECORD);
  assert.equal(r.ingredients.sheetRows, NO_RECORD);
  assert.equal(r.ingredients.testVariables, NO_RECORD);
  assert.equal(r.ingredients.narrationTone, NO_RECORD);
  assert.deepEqual(r.results, {ready: false, views7d: null, impressions7d: null, ctr7d: null, avgViewSec: null, avgViewPct: null, stayedPct: null, subs7d: null});
  assert.equal(r.verdicts.planning, NO_RECORD);
  assert.equal(r.verdicts.twoAxis, NO_RECORD);
  assert.equal(r.verdicts.disagree, false);
  assert.equal(r.reason, NO_RECORD);
});

test('공개된 영상만 공개일 오름차순으로 담는다(예약·비공개·미래 공개일은 뺀다)', () => {
  const {rows} = buildEpisodeLedger({
    catalogVideos: [
      video({videoId: 'LATE0000001', publishedAt: '2026-12-01T00:00:00Z'}),
      video({videoId: 'EARLY000001', publishedAt: '2026-10-01T00:00:00Z'}),
      video({videoId: 'PRIVATE0001', privacyStatus: 'private'}),
      video({videoId: 'FUTURE00001', publishedAt: '2026-12-25T00:00:00Z'}),
    ],
    now: NOW,
  });
  assert.deepEqual(rows.map((r) => r.videoId), ['EARLY000001', 'LATE0000001']);
});

test('공개 시각은 한국 시간 날짜·요일·시각으로 바꾼다(날짜가 넘어가는 경우 포함)', () => {
  assert.deepEqual(kstParts('2026-12-05T11:00:41Z'), {date: '2026-12-05', weekday: '토', time: '20:00'});
  assert.deepEqual(kstParts('2026-12-05T16:30:00Z'), {date: '2026-12-06', weekday: '일', time: '01:30'});
  assert.deepEqual(kstParts('아님'), {date: NO_RECORD, weekday: NO_RECORD, time: NO_RECORD});
  const {rows} = buildEpisodeLedger({catalogVideos: [video({publishedAt: '2026-11-18T11:00:00Z'})], now: NOW});
  assert.equal(rows[0].published.weekday, '수');
  assert.equal(rows[0].ingredients.publishSlot, '수 20:00');
});

const sheet = {
  episodeId: 'ep99-shorts-sample',
  topic: '시험 소재',
  testVariables: [{variable: '변수 하나', hypothesis: '가설 하나', measure: '무시'}],
  rows: [
    {key: 'title', origin: 'mixed', originReason: '가'.repeat(300)},
    {key: 'flow', origin: 'ours', originReason: '짧은 이유'},
    {key: 'ending', origin: 'ours'},
  ],
};
const episode = (over = {}) => ({
  slug: 'ep99-shorts-sample', label: 'EP99 쇼츠', videoId: 'AAAAAAAAAAA', format: 'SHORTS',
  sources: {topic: 'BRIEF 소재', competitors: [{channelTitle: '경쟁 채널', channelId: 'UC', videoId: 'BBBBBBBBBBB', sourceRatio: 12.5}], audience: '시청자 고민 한 줄', track: null, transformSheet: 'ep99-shorts-sample'},
  verdict: 'neutral', ratio: 1.1, reason: '기획 이유',
  ...over,
});

test('비교 시트·기획 근거에서 넣은 재료를 옮긴다(긴 설명은 200자로 줄이고 없는 칸은 기록 없음)', () => {
  const {rows} = buildEpisodeLedger({catalogVideos: [video()], episodes: [episode()], sheetsByEpisode: {'ep99-shorts-sample': sheet}, now: NOW});
  const ing = rows[0].ingredients;
  assert.equal(rows[0].episode, 'EP99');
  assert.equal(rows[0].folder, 'ep99-shorts-sample');
  assert.equal(ing.topic, '시험 소재');
  assert.equal(ing.sheetRows.title.origin, 'mixed');
  assert.equal(ing.sheetRows.title.why.length, 200);
  assert.ok(ing.sheetRows.title.why.endsWith('…'));
  assert.equal(ing.sheetRows.flow.why, '짧은 이유');
  assert.equal(ing.sheetRows.ending.why, NO_RECORD, '이유 칸이 없는 행은 짐작하지 않는다');
  assert.deepEqual(ing.testVariables, [{variable: '변수 하나', hypothesis: '가설 하나'}]);
  assert.deepEqual(ing.sourcesFromBrief, {competitors: [{channelTitle: '경쟁 채널', videoId: 'BBBBBBBBBBB', sourceRatio: 12.5}], audience: '시청자 고민 한 줄', track: NO_RECORD});
  assert.equal(ing.lengthSec, 72);
  assert.equal(ing.narrationTone, NO_RECORD, '시트에 말투를 안 적었으면 짐작하지 않는다');
});

test('시트 ingredients에 적은 나레이션 말투는 그대로 옮긴다', () => {
  const withTone = {...sheet, ingredients: {narrationTone: '친구에게 말하듯 반말 섞기', targetLength: '40초, 이유', publishSlot: '화 20:00, 이유'}};
  const {rows} = buildEpisodeLedger({catalogVideos: [video()], episodes: [episode()], sheetsByEpisode: {'ep99-shorts-sample': withTone}, now: NOW});
  assert.equal(rows[0].ingredients.narrationTone, '친구에게 말하듯 반말 섞기');
  assert.equal(rows[0].ingredients.publishSlot, '수 20:00', '공개 요일·시각은 실제 공개 시각이다(시트의 계획 칸이 아니다)');
});

test('기획 근거 절이 있어도 읽힌 것이 없으면 재료 기록으로 치지 않는다', () => {
  const ep = episode({sources: {topic: 'BRIEF 소재', competitors: [], audience: null, track: null, transformSheet: null}});
  const {rows} = buildEpisodeLedger({catalogVideos: [video()], episodes: [ep], now: NOW});
  assert.equal(rows[0].ingredients.sourcesFromBrief, NO_RECORD);
  assert.equal(rows[0].ingredients.topic, 'BRIEF 소재');
  assert.equal(summarizeLedger(rows).withIngredients, 0);
});

test('시트 찾기: BRIEF가 가리키는 id, 옛 시트의 sourceVideoId 별칭, 폴더 이름 순으로 찾는다', () => {
  const oldSheet = {sourceVideoId: 'SbQVBQoRciA', rows: []};
  const byFolder = {episodeId: 'ep50-folder-match'};
  const out = resolveSheetsByFolder({
    sheets: [sheet, oldSheet, byFolder],
    episodes: [
      {slug: 'ep99-shorts-sample', sources: {transformSheet: 'ep99-shorts-sample'}},
      {slug: 'ep30-shorts-chocolate', sources: {transformSheet: 'SbQVBQoRciA'}},
      {slug: 'ep50-folder-match', sources: null},
      {slug: 'ep11-gonna', sources: null},
    ],
  });
  assert.equal(out['ep99-shorts-sample'], sheet);
  assert.equal(out['ep30-shorts-chocolate'], oldSheet);
  assert.equal(out['ep50-folder-match'], byFolder);
  assert.equal('ep11-gonna' in out, false);
});

test('판정 두 가지를 합치지 않고 나란히 두며, 한쪽만 "통했다"일 때만 엇갈림 표시를 한다', () => {
  const axis = (category, categoryLabel) => ({videoId: 'AAAAAAAAAAA', label: 'EP99', category, categoryLabel});
  const build = (verdict, a) => buildEpisodeLedger({
    catalogVideos: [video()], episodes: [episode({verdict, reason: `${verdict} 이유`})], twoAxisByEpisode: a ? {0: a} : {}, now: NOW,
  }).rows[0].verdicts;

  const split = build('neutral', axis('true_winner', '⭐ 진짜 효자'));
  assert.deepEqual(split.planning, {label: '보통', verdict: 'neutral', why: 'neutral 이유'});
  assert.deepEqual(split.twoAxis, {category: 'true_winner', label: '⭐ 진짜 효자'});
  assert.equal(split.disagree, true);

  assert.equal(build('worked', axis('true_winner', 'x')).disagree, false, '둘 다 통함');
  assert.equal(build('worked', axis('underperformed_rest', 'x')).disagree, true);
  assert.equal(build('failed', axis('underperformed_rest', 'x')).disagree, false, '둘 다 아님');
  assert.equal(build('hold', axis('true_winner', 'x')).disagree, false, '보류는 의견이 없는 것');
  assert.equal(build('pending', axis('true_winner', 'x')).disagree, false);
  assert.equal(build('neutral', axis('record_only', 'x')).disagree, false);
  assert.equal(build('neutral', null).disagree, false, '2축 기록이 없으면 비교하지 않는다');
  assert.equal(build('neutral', null).twoAxis, NO_RECORD);
  assert.equal(judgeDisagree('worked', 'superstar_harvest'), false);
  assert.equal(judgeDisagree(undefined, 'true_winner'), false);
});

test('2축 판정은 배열·객체 모두 받고 videoId로 맞춘다. 폴더가 없으면 2축 라벨에서 회차를 읽는다', () => {
  const entry = {videoId: 'AAAAAAAAAAA', label: 'EP30 쇼츠', topic: '2축 소재', category: 'true_winner', categoryLabel: '⭐ 진짜 효자'};
  for (const shape of [[entry], {0: entry}]) {
    const r = buildEpisodeLedger({catalogVideos: [video()], twoAxisByEpisode: shape, now: NOW}).rows[0];
    assert.equal(r.episode, 'EP30');
    assert.equal(r.folder, NO_RECORD);
    assert.equal(r.ingredients.topic, '2축 소재');
    assert.equal(r.verdicts.twoAxis.category, 'true_winner');
  }
});

test('REVIEW.md 이유: 실제 절 앞 3줄, 자리표시 줄은 건너뛰고 다 자리표시면 기록 없음', () => {
  const md = [
    '# 리뷰', '## 계획', '- 계획 줄', '',
    '## 실제 (공개 7일)', '- 7일 조회: 1,281회', '', '- 평균 시청: 44초', '(미기록)', '- 구독: 5명', '- 네 번째 줄', '## 다음', '- 다음 절 줄',
  ].join('\n');
  assert.equal(extractReviewReason(md), '7일 조회: 1,281회\n평균 시청: 44초\n구독: 5명');
  assert.equal(extractReviewReason('## 실제\n\n*(공개 7일 후 Phase 11에서 자동/수동 정산)*\n'), NO_RECORD);
  assert.equal(extractReviewReason('## 실제 (공개 7일 뒤)\n- 측정 전\n'), NO_RECORD);
  assert.equal(extractReviewReason('## 실제\n- (미기록)\n## 다음\n- 줄'), NO_RECORD);
  assert.equal(extractReviewReason('## 계획\n- 줄\n'), NO_RECORD, '실제 절이 없다');
  // 판정 절이 있으면 그것이 이유다(실제 절은 숫자라 결과 칸과 겹침). 출처 줄은 건너뛴다(2026-12-06 메인 대조).
  const withVerdict = '## 실제 (공개 7일)\n- 출처: `data/youtube/a.json`\n- 7일 조회 22회\n## 판정\n- 클릭률이 평균 절반 → 제목·썸네일에서 막힘\n- 시청은 평소 수준\n## 확정 vs 가설\n- 줄';
  assert.equal(extractReviewReason(withVerdict), '클릭률이 평균 절반 → 제목·썸네일에서 막힘\n시청은 평소 수준');
  assert.equal(extractReviewReason('## 실제\n- 출처: x\n- 7일 조회 5회\n'), '7일 조회 5회', '판정 절이 없으면 실제 절에서 출처 줄만 빼고');
  assert.equal(extractReviewReason(''), NO_RECORD);
  assert.equal(extractReviewReason(undefined), NO_RECORD);
  const {rows} = buildEpisodeLedger({catalogVideos: [video()], episodes: [episode()], reviewTextByFolder: {'ep99-shorts-sample': md}, now: NOW});
  assert.equal(rows[0].reason, '7일 조회: 1,281회\n평균 시청: 44초\n구독: 5명');
});

test('7일 결과: 파일에 있는 값만 옮기고 쓸 수 없는 스튜디오 값·없는 값은 null로 둔다', () => {
  const lifetime = {AAAAAAAAAAA: {first7d: {views: 700, averageViewDuration: 36, subscribersGained: 3}}};
  const views7d = {AAAAAAAAAAA: {views7d: 690}};
  const usable = {AAAAAAAAAAA: {usable: true, impressions: 87, clicks: 4, ctrPercent: 4.6}};
  const r = buildEpisodeLedger({
    catalogVideos: [video()], lifetime, views7d, first7d: usable, stayedByVideo: {AAAAAAAAAAA: {value: 47.39, views: 1000}}, now: NOW,
  }).rows[0].results;
  assert.deepEqual(r, {ready: true, views7d: 690, impressions7d: 87, ctr7d: 4.6, avgViewSec: 36, avgViewPct: 50, stayedPct: 47.39, subs7d: 3});

  const unusable = buildEpisodeLedger({
    catalogVideos: [video()], lifetime, first7d: {AAAAAAAAAAA: {usable: false, impressions: 87, ctrPercent: 4.6}}, now: NOW,
  }).rows[0].results;
  assert.equal(unusable.impressions7d, null, '창이 안 맞는 스튜디오 값은 쓰지 않는다');
  assert.equal(unusable.ctr7d, null);
  assert.equal(unusable.views7d, 700, 'views-7d.json이 없으면 전체 기간 파일의 첫 7일 값');
  assert.equal(unusable.stayedPct, null);

  const longform = buildEpisodeLedger({
    catalogVideos: [video({format: 'LONGFORM'})], lifetime, stayedByVideo: {AAAAAAAAAAA: {value: 47.39}}, now: NOW,
  }).rows[0].results;
  assert.equal(longform.stayedPct, null, '계속 시청함은 쇼츠만');

  const noDuration = buildEpisodeLedger({catalogVideos: [video({durationSeconds: undefined})], lifetime, now: NOW}).rows[0];
  assert.equal(noDuration.results.avgViewPct, null, '영상 길이를 모르면 시청 비율을 계산하지 않는다');
  assert.equal(noDuration.ingredients.lengthSec, NO_RECORD);
});

test('요약 줄은 공개 영상·재료·7일 결과·엇갈림 수를 센다', () => {
  const {rows} = buildEpisodeLedger({
    catalogVideos: [video(), video({videoId: 'CCCCCCCCCCC', publishedAt: '2026-11-19T00:00:00Z'})],
    episodes: [episode()], sheetsByEpisode: {'ep99-shorts-sample': sheet}, views7d: {AAAAAAAAAAA: {views7d: 5}},
    twoAxisByEpisode: [{videoId: 'AAAAAAAAAAA', category: 'true_winner', categoryLabel: 'x'}], now: NOW,
  });
  assert.equal(summarizeLedger(rows).line, '성적 장부: 공개 영상 2편 · 재료 기록 있음 1편 · 7일 결과 있음 1편 · 판정 엇갈림 1편');
});

test('파일로 쓰기: 바뀐 것이 생성 시각뿐이면 다시 쓰지 않고, 내용이 바뀌면 쓴다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ledger-test-'));
  try {
    mkdirSync(join(dir, 'data', 'youtube'), {recursive: true});
    const catalogPath = join(dir, 'data', 'youtube', 'catalog.json');
    writeFileSync(catalogPath, JSON.stringify({videos: [video()]}));
    const ledgerPath = join(dir, 'data', 'youtube', 'episode-ledger.json');

    const first = loadAndWriteEpisodeLedger(dir, new Date('2026-12-06T00:00:00Z'));
    assert.equal(first.wrote, true);
    const written = readFileSync(ledgerPath, 'utf8');
    assert.equal(JSON.parse(written).generatedAt, '2026-12-06T00:00:00.000Z');
    assert.equal(JSON.parse(written).rows.length, 1);

    const mtime = statSync(ledgerPath).mtimeMs;
    const second = loadAndWriteEpisodeLedger(dir, new Date('2026-12-07T00:00:00Z'));
    assert.equal(second.wrote, false, '생성 시각만 달라졌으니 다시 쓰지 않는다');
    assert.equal(readFileSync(ledgerPath, 'utf8'), written);
    assert.equal(statSync(ledgerPath).mtimeMs, mtime);

    writeFileSync(catalogPath, JSON.stringify({videos: [video(), video({videoId: 'CCCCCCCCCCC', publishedAt: '2026-11-19T00:00:00Z'})]}));
    const third = loadAndWriteEpisodeLedger(dir, new Date('2026-12-08T00:00:00Z'));
    assert.equal(third.wrote, true);
    assert.equal(JSON.parse(readFileSync(ledgerPath, 'utf8')).rows.length, 2);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('3묶음: 옛 영상도 실제 녹음·자막에서 첫 훅을, 제목에서 제목 방식을, 목록에서 썸네일을 채운다(짐작 없음)', async () => {
  const {hookFromSrt, hookFromWords, readHook, titleShapeOf, buildEpisodeLedger: build, NO_RECORD: NR} = await import('../episode-ledger.mjs');
  const {mkdirSync, mkdtempSync, rmSync, writeFileSync} = await import('node:fs');
  const {tmpdir} = await import('node:os');
  const {join} = await import('node:path');
  assert.deepEqual(titleShapeOf('왜 CAT은 "캣"일까? 3초 #영어 #shorts'), {question: true, number: true, quote: true, chars: 16});
  assert.equal(titleShapeOf(''), NR);
  assert.equal(hookFromWords([{word: '단어는', from: 0.5}, {word: '분명', from: 1.2}, {word: '늦은 말', from: 9}]), '단어는 분명');
  const srt = '1\r\n00:00:00,100 --> 00:00:05,590\r\n강아지 두 마리.\r\n\r\n2\r\n00:00:05,770 --> 00:00:08,810\r\n그런데 실제로는\r\n\r\n3\r\n00:00:08,830 --> 00:00:09,591\r\ndogs\r\n';
  assert.equal(hookFromSrt(srt), '강아지 두 마리. 그런데 실제로는');
  const dir = mkdtempSync(join(tmpdir(), 'ledger-hook-'));
  try {
    mkdirSync(join(dir, 'videos', 'ep20-x', 'assets', 'voice'), {recursive: true});
    writeFileSync(join(dir, 'videos', 'ep20-x', 'assets', 'voice', '02.words.json'), JSON.stringify([{word: '둘째', from: 0}]));
    writeFileSync(join(dir, 'videos', 'ep20-x', 'assets', 'voice', '01.words.json'), JSON.stringify([{word: '첫', from: 0}, {word: '줄', from: 1}]));
    mkdirSync(join(dir, 'videos', 'ep27-shorts-y', 'subtitles'), {recursive: true});
    writeFileSync(join(dir, 'videos', 'ep27-shorts-y', 'subtitles', 'subtitles-ko.srt'), srt);
    assert.deepEqual(readHook(dir, 'ep20-x'), {text: '첫 줄', source: 'videos/ep20-x/assets/voice/01.words.json'});
    assert.equal(readHook(dir, 'ep27-shorts-y').source, 'videos/ep27-shorts-y/subtitles/subtitles-ko.srt');
    assert.equal(readHook(dir, 'ep11-none'), null);
  } finally { rmSync(dir, {recursive: true, force: true}); }
  const ledger = build({
    catalogVideos: [{videoId: 'v1', publishedAt: '2026-10-01T11:00:00Z', privacyStatus: 'public', title: '제목?', format: 'LONGFORM', thumbnail: 'https://i.ytimg.com/vi/v1/hq.jpg'}],
    episodes: [{videoId: 'v1', slug: 'ep20-x'}],
    hooksByFolder: {'ep20-x': {text: '첫 줄', source: 's'}},
    now: new Date('2026-12-06T00:00:00Z'),
  });
  const ing = ledger.rows[0].ingredients;
  assert.deepEqual(ing.hook, {text: '첫 줄', source: 's'});
  assert.equal(ing.titleShape.question, true);
  assert.equal(ing.thumbnail, 'https://i.ytimg.com/vi/v1/hq.jpg');
  assert.equal(build({catalogVideos: [{videoId: 'v2', publishedAt: '2026-10-01T11:00:00Z', privacyStatus: 'public', title: 't'}], now: new Date('2026-12-06T00:00:00Z')}).rows[0].ingredients.hook, NR);
});

test('성적 장부 ③: 시트 화면 줄에서 참조한 디자인 서랍 ID(designDrawerRefs)를 장부에 기록한다', () => {
  const sWithDrawer = {
    ...sheet,
    rows: [
      ...sheet.rows.filter((r) => r.key !== 'visual'),
      {key: 'visual', origin: 'competitor', originReason: '참조', drawerRef: 'dd-20261206-1'},
    ],
  };
  const {rows} = buildEpisodeLedger({
    catalogVideos: [video()],
    episodes: [episode()],
    sheetsByEpisode: {'ep99-shorts-sample': sWithDrawer},
    now: NOW,
  });
  assert.deepEqual(rows[0].ingredients.designDrawerRefs, ['dd-20261206-1']);
});

test('4묶음 초안: diagnoseLedgerStages는 기존 verdicts를 건드리지 않고 단계별 막힘과 소표본을 정확히 분류한다', async () => {
  const {diagnoseLedgerStages, formatStageDiagnosisDraft} = await import('../episode-ledger.mjs');
  const makeRow = (id, ep, res) => ({
    videoId: id,
    episode: ep,
    folder: `ep-${id}`,
    format: 'LONGFORM',
    title: `제목 ${ep}`,
    published: {date: '2026-12-01'},
    results: {ready: true, ...res},
    verdicts: {planning: {verdict: 'neutral'}, twoAxis: {category: 'underperformed_rest'}, disagree: false},
  });

  const rows = [
    makeRow('v1', 'EP1', {views7d: 50, impressions7d: 1000, ctr7d: 4.0, avgViewPct: 40, subs7d: 1}), // 기준선 중앙값
    makeRow('v2', 'EP2', {views7d: 60, impressions7d: 1000, ctr7d: 1.5, avgViewPct: 50, subs7d: 1}), // 낮은 클릭률 + 좋은 시청 → 포장 개선
    makeRow('v3', 'EP3', {views7d: 55, impressions7d: 1000, ctr7d: 6.5, avgViewPct: 20, subs7d: 0}), // 높은 클릭률 + 낮은 시청 → 초반 훅/내용 맞춤
    makeRow('v4', 'EP4', {views7d: 40, impressions7d: 400, ctr7d: 5.0, avgViewPct: 45, subs7d: 1}),  // 좋은 반응 + 낮은 노출 → 확산 부족
    makeRow('v5', 'EP5', {views7d: 5, impressions7d: 20, ctr7d: 10.0, avgViewPct: 60, subs7d: 0}),   // 소표본(<10) → 방향만 참고
  ];

  const diag = diagnoseLedgerStages(rows);
  assert.equal(diag.totalReady, 5);
  assert.equal(rows[0].verdicts.planning.verdict, 'neutral'); // 기존 판정 불변
  const byId = Object.fromEntries(diag.rows.map((r) => [r.videoId, r]));
  assert.equal(byId.v2.bottleneck, '내용은 붙잡음 → 제목·썸네일(포장) 개선 우선');
  assert.equal(byId.v3.bottleneck, '포장 약속 대비 이탈 빠름 → 초반 훅·내용 맞춤 필요');
  assert.equal(byId.v4.bottleneck, '반응은 좋으나 확산 부족 → 주제·검색/확산 점검');
  assert.equal(byId.v5.lowSample, true);
  assert.equal(byId.v5.bottleneck, '표본 작음 — 방향만 참고(단정 금지)');

  const md = formatStageDiagnosisDraft(diag, new Date('2026-12-08T12:00:00+09:00'));
  assert.ok(md.includes('4묶음 단계별 진단 초안 표'));
  assert.ok(md.includes('EP2'));
});

test('4~7묶음 통합: 쇼츠 4축 분리(CTR 0% 오진단 해소)·구 기획 분리·재료 비교·통한 요소 자동 추출·4원칙(2026-12-09)', async () => {
  const {diagnoseLedgerStages, buildIngredientComparison, extractSuccessPatternsFromLedger, REMIX_GUIDANCE_RULES} = await import('../episode-ledger.mjs');
  const makeShort = (id, ep, res, hasIng = true) => ({
    videoId: id,
    episode: ep,
    folder: `ep-${id}`,
    format: 'SHORTS',
    title: `제목 ${ep}?`,
    published: {date: '2026-12-01'},
    ingredients: hasIng
      ? {topic: '발음', sheetRows: [{key: 'hook'}], testVariables: [{name: '0.3초 훅'}], sourcesFromBrief: NO_RECORD, hook: {text: '첫 훅'}, titleShape: {question: true, number: false, quote: false}, designDrawerRefs: ['dd-1']}
      : {topic: NO_RECORD, sheetRows: NO_RECORD, testVariables: NO_RECORD, sourcesFromBrief: NO_RECORD, hook: NO_RECORD, titleShape: {question: false, number: false, quote: false}, designDrawerRefs: NO_RECORD},
    results: {ready: true, ...res},
    verdicts: {},
  });
  // 쇼츠 피드는 홈 노출·CTR이 0%여도 조회·계속 시청함·시청비율·구독 4축으로 정상 판정되어야 한다.
  const rows = [
    makeShort('s1', 'EP30', {views7d: 1200, impressions7d: 10, ctr7d: 0, stayedPct: 50, avgViewPct: 60, subs7d: 3}, true),
    makeShort('s2', 'EP31', {views7d: 1500, impressions7d: 5, ctr7d: 0, stayedPct: 65, avgViewPct: 75, subs7d: 5}, true),
    makeShort('s3', 'EP32', {views7d: 1300, impressions7d: 8, ctr7d: 0, stayedPct: 30, avgViewPct: 65, subs7d: 1}, true),
    makeShort('s4', 'EP20', {views7d: 1400, impressions7d: 5, ctr7d: 0, stayedPct: 60, avgViewPct: 70, subs7d: 4}, false), // 구 기획
  ];
  const diag = diagnoseLedgerStages(rows);
  const byId = Object.fromEntries(diag.rows.map((r) => [r.videoId, r]));
  assert.equal(byId.s2.unifiedVerdict, '전반 양호', 'CTR 0% 쇼츠도 조회·훅·시청비율·구독이 좋으면 전반 양호');
  assert.equal(byId.s3.bottleneck, '내용은 붙잡음 → 초반 2초 훅(안 넘김) 개선 우선');
  assert.equal(byId.s4.legacyPlan, true, '재료 기록이 없는 옛 편은 구 기획으로 분리');

  for (const r of rows) r.diagnosis = byId[r.videoId];
  const comp = buildIngredientComparison(rows);
  assert.equal(comp.newWorkflowComparable, 3);
  assert.equal(comp.legacyExcluded, 1);
  assert.ok(comp.entries.some((e) => e.key === 'title:question' && e.good >= 1));

  const extracted = extractSuccessPatternsFromLedger(rows, {schemaVersion: 1, entries: []}, new Date('2026-12-09T06:00:00Z'));
  assert.ok(extracted.added.includes('s2'));
  assert.ok(!extracted.added.includes('s4'), '구 기획(알맹이 없음)은 통한 요소 자동 추출에서 제외');
  assert.equal(REMIX_GUIDANCE_RULES.length, 4);
});

test('성적 장부(묶음 3): 롱폼·쇼츠 row에 pair 칸(짝 영상·열린 고리·연결 여부·링크 유입 조회)을 함께 기록한다', () => {
  const {rows} = buildEpisodeLedger({
    catalogVideos: [
      video({videoId: 'L3600000001', format: 'LONGFORM', title: 'EP36 롱폼', publishedAt: '2026-12-01T00:00:00Z'}),
      video({videoId: 'S3900000001', format: 'SHORTS', title: 'EP39 쇼츠 1', publishedAt: '2026-12-02T00:00:00Z'}),
      video({videoId: 'S3900000002', format: 'SHORTS', title: 'EP39 쇼츠 2', publishedAt: '2026-12-10T00:00:00Z'}),
      video({videoId: 'S4000000001', format: 'SHORTS', title: '단독 쇼츠', publishedAt: '2026-12-10T00:00:00Z'}),
    ],
    now: new Date('2026-12-25T00:00:00Z'),
    packages: [
      {folder: 'ep36-long', videoId: 'L3600000001', kind: 'long', ep: '36'},
      {folder: 'ep39-shorts-a', videoId: 'S3900000001', kind: 'shorts', ep: '39'},
      {folder: 'ep39-shorts-b', videoId: 'S3900000002', kind: 'shorts', ep: '39'},
    ],
    pairMaps: {
      longByShort: new Map([['S3900000001', 'L3600000001'], ['S3900000002', 'L3600000001']]),
      shortsByLong: new Map([['L3600000001', ['S3900000001', 'S3900000002']]]),
      openLoopByShort: new Map([['S3900000001', '본편 3분에 핵심 예외가 있다']]),
    },
    relatedDone: {'EP39-shorts:related': '2026-12-03T00:00:00Z'},
    shortsLinkTraffic: {
      L3600000001: {
        endDate: '2026-12-20',
        total: 15,
        days: {'2026-12-03': 4, '2026-12-15': 6, '2026-12-18': 5},
      },
    },
  });

  const byId = Object.fromEntries(rows.map((r) => [r.videoId, r]));
  assert.deepEqual(byId.L3600000001.pair, {
    role: 'longform',
    shorts: ['S3900000001', 'S3900000002'],
    shortsLinkViewsTotal: 15,
  });
  assert.deepEqual(byId.S3900000001.pair, {
    role: 'shorts',
    longform: 'L3600000001',
    openLoop: '본편 3분에 핵심 예외가 있다',
    related: '연결됨',
    longformLinkViews14d: 10,
  });
  // S3900000002(2026-12-10 공개)의 14일 창 끝(2026-12-23)이 endDate(2026-12-20)보다 뒤라 측정 전
  assert.equal(byId.S3900000002.pair.longformLinkViews14d, '측정 전');
  assert.equal(byId.S4000000001.pair.related, '짝 없음');
  assert.equal(byId.S4000000001.pair.longform, NO_RECORD);
});
