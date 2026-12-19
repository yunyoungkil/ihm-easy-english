// 비교 시트(scripts/transform-sheet.mjs) 시험. 2026-11-12.
// 비교 시트 = 경쟁 영상 한 편(과 다른 잘된 리포트)을 우리 콘텐츠로 바꾸는 한 장. 리포트 안에서 좌우로 비교한다.
// 규칙: 경쟁 영상이 한 편뿐이면 안 되고, 가져온 것마다 이유가 있어야 하며, 뺀 것도 이유와 함께 남는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {validateSheet, classifySheetProblems, ROW_KEYS, sheetStage, borrowedSources, referenceBiasWarnings, pairingProblems, analyzeCutPlanVariety, cutPlanVarietyWarnings, checkCutsFileVariety, STORYBOARD_SINCE, STORYBOARD_METHOD, buildStoryboardPanel, buildStoryboardFromCutPlan, storyboardProblems, storyboardWarnings} from '../transform-sheet.mjs';

const row = (key, extra = {}) => ({key, competitor: {text: '경쟁 쪽'}, ours: {text: '우리 쪽'}, why: '이유', ...extra});
const good = () => ({
  schemaVersion: 1,
  sourceVideoId: 'AAAAAAAAAAA',
  status: 'draft',
  format: 'SHORTS',
  topic: '가운데 모음이 사라지는 외래어',
  identityShare: {ours: 30, competitor: 70, reason: '확정 판정 0편이라 경쟁 쪽을 크게'},
  rows: ROW_KEYS.map((k) => (k === 'visual' ? row(k, {ours: {text: '우리 쪽', cutPlan: {durationSeconds: 50, times: [0, 2.2, 5.5, 9.5, 14, 17.3, 19.5, 22.8, 25, 28.3, 30.5, 35, 40, 44.5]}}}) : row(k))),
  borrowed: [{fromVideoId: 'BBBBBBBBBBB', what: '철자 카드 넘기기', reason: '소리가 바뀌는 글자를 눈으로 보여 줌', evidence: '2,380배 영상, 표본 1편(가설)'}],
  rejected: [{fromVideoId: 'CCCCCCCCCCC', what: '전문 강사 발언 인용', reason: '확인할 수 없는 수치 주장이라 뺀다'}],
});

test('모든 항목이 채워지고 가져온 것과 뺀 것에 이유가 있으면 통과한다', () => {
  assert.deepEqual(validateSheet(good()), []);
});

test('다른 리포트에서 가져온 것이 하나도 없으면(경쟁 영상 한 편만 본 것) 실패한다', () => {
  const s = good(); s.borrowed = [];
  assert.ok(validateSheet(s).some((p) => p.includes('다른 경쟁 영상')));
  assert.equal(borrowedSources(good()).length, 1);
});

test('가져온 것에 이유나 근거가 없으면 실패하고, 출처가 원본과 같은 영상이어도 실패한다', () => {
  const noReason = good(); noReason.borrowed[0].reason = '';
  assert.ok(validateSheet(noReason).some((p) => p.includes('이유')));
  const noEvidence = good(); noEvidence.borrowed[0].evidence = '';
  assert.ok(validateSheet(noEvidence).some((p) => p.includes('근거')));
  const same = good(); same.borrowed[0].fromVideoId = same.sourceVideoId;
  assert.ok(validateSheet(same).some((p) => p.includes('다른 경쟁 영상')));
});

test('뺀 것은 이유와 함께 남겨야 한다(실패·기각도 데이터)', () => {
  const s = good(); s.rejected = [{fromVideoId: 'CCCCCCCCCCC', what: 'x', reason: ''}];
  assert.ok(validateSheet(s).some((p) => p.includes('뺀')));
});

test('항목이 빠지거나 경쟁·우리 한쪽이 비면, 바꾼 이유가 없으면 실패한다', () => {
  const missing = good(); missing.rows = missing.rows.slice(1);
  assert.ok(validateSheet(missing).some((p) => p.includes(ROW_KEYS[0])));
  const empty = good(); empty.rows[1].ours = {text: ''};
  assert.ok(validateSheet(empty).some((p) => p.includes('우리')));
  const noWhy = good(); noWhy.rows[2].why = '';
  assert.ok(validateSheet(noWhy).some((p) => p.includes('바꾼 이유')));
});

test('우리 쪽 이미지가 적혀 있으면 실제 파일이 있어야 한다', () => {
  const s = good(); s.rows[0].ours.image = 'images/x/없는파일.png';
  assert.ok(validateSheet(s, {imageExists: () => false}).some((p) => p.includes('이미지')));
  assert.deepEqual(validateSheet(s, {imageExists: () => true}), []);
});

test('정체성 비율은 합이 100이고 근거가 있어야 한다', () => {
  const s = good(); s.identityShare = {ours: 40, competitor: 40, reason: 'x'};
  assert.ok(validateSheet(s).some((p) => p.includes('100')));
  const s2 = good(); s2.identityShare.reason = '';
  assert.ok(validateSheet(s2).some((p) => p.includes('근거')));
});

test('단계: 초안 → 승인 → 공개 → 성적 입력 순서만 허용하고, 성적이 있으면 measured', () => {
  assert.equal(sheetStage({status: 'draft'}), 'draft');
  assert.equal(sheetStage({status: 'published', outcome: {views7d: 12}}), 'measured');
  assert.equal(sheetStage({status: 'published'}), 'published');
  assert.ok(validateSheet({...good(), status: 'maybe'}).some((p) => p.includes('상태')));
});

import {renderTransformSheetPage, renderTransformSheetIndex, renderReportPage} from '../outlier-report-view.mjs';
import {renderNextEpisodeInput} from '../next-episode-input.mjs';
import {parsePlanningSources} from '../planning-outcome.mjs';

const report = {videoId: 'AAAAAAAAAAA', meta: {title: '경쟁 <영상>', channelTitle: '경쟁 채널', thumbnail: 'https://i.ytimg.com/vi/AAAAAAAAAAA/maxresdefault.jpg'}, frames: [{t: 3, file: '3.jpg'}], outlierRatio: 570};

test('시트 화면: 같은 행에 경쟁(왼쪽)과 우리(오른쪽), 바꾼 이유, 가져온 것·뺀 것을 보여 주고 글자는 이스케이프한다', () => {
  const s = good();
  s.rows[1] = row('thumbnail', {competitor: {text: '경쟁 썸네일 <b>', images: ['thumbnail']}, ours: {text: '우리 썸네일', image: 'images/AAAAAAAAAAA/thumb-A.png'}, why: '글자 수를 줄임'});
  s.rows[4] = row('visual', {competitor: {text: '컷', images: ['frame:3']}});
  const html = renderTransformSheetPage(s, report, []);
  assert.match(html, /경쟁 영상/);
  assert.match(html, /i\.ytimg\.com\/vi\/AAAAAAAAAAA\/maxresdefault\.jpg/);
  assert.match(html, /\/outlier-frames\/AAAAAAAAAAA\/3\.jpg/);
  assert.match(html, /\/transform-images\/AAAAAAAAAAA\/thumb-A\.png/);
  assert.match(html, /글자 수를 줄임/);
  assert.match(html, /철자 카드 넘기기/);
  assert.match(html, /전문 강사 발언 인용/);
  assert.match(html, /경쟁 70% · 우리 30%/);
  assert.ok(!html.includes('경쟁 썸네일 <b>'), '경쟁 썸네일 글자가 HTML로 실행되면 안 된다');
  assert.match(html, /&lt;b&gt;/);
});

test('시트 화면: 규칙을 어긴 시트는 빨간 경고로 어디가 비었는지 보여 준다', () => {
  const s = good(); s.borrowed = [];
  const html = renderTransformSheetPage(s, report, validateSheet(s));
  assert.match(html, /다른 경쟁 영상에서 가져온 것이 하나도 없다/);
});

test('시트 목록: 상태·소재·경쟁 영상 제목을 보여 주고 시트 화면 주소로 잇는다', () => {
  const html = renderTransformSheetIndex([{sheet: good(), report}]);
  assert.match(html, /\/transform-sheet\/AAAAAAAAAAA/);
  assert.match(html, /가운데 모음이 사라지는 외래어/);
  assert.match(html, /초안/);
});

test('우리 쪽 이미지가 여러 장(images)일 때도 하나하나 파일이 있어야 한다', () => {
  const s = good(); s.rows[4].ours.images = ['images/x/있음.jpg', 'images/x/없음.jpg'];
  const problems = validateSheet(s, {imageExists: (rel) => rel.endsWith('있음.jpg')});
  assert.equal(problems.filter((p) => p.includes('이미지')).length, 1);
  assert.ok(problems.some((p) => p.includes('없음.jpg')));
});

test('경쟁 영상 리포트 화면: 비교 시트가 있으면 시트 링크가 나오고, 없으면 안 나온다', () => {
  const r = {videoId: 'AAAAAAAAAAA', meta: {title: 't'}, analysis: {}, frames: [], pacing: {}, quoteCheck: {}, windowSeconds: 60};
  assert.match(renderReportPage(r, {hasSheet: true}), /\/transform-sheet\/AAAAAAAAAAA/);
  assert.doesNotMatch(renderReportPage(r), /\/transform-sheet\//);
});

test('다음 기획 입력: 비교 시트 현황(상태·가져온 영상 수)을 8절에 적는다', () => {
  const md = renderNextEpisodeInput({generatedAt: '2026-11-12T00:00:00Z', comparisons: {}, transformSheets: [{sourceVideoId: 'AAAAAAAAAAA', topic: '가운데 모음', status: 'draft', format: 'SHORTS', borrowedCount: 2, rejectedCount: 4}]});
  assert.match(md, /## 8\. 비교 시트/);
  assert.match(md, /가운데 모음/);
  assert.match(md, /\/transform-sheet\/AAAAAAAAAAA/);
  assert.doesNotMatch(md, /undefined|NaN/);
});

test('BRIEF 기획 근거의 비교 시트 줄을 읽는다', () => {
  const brief = '## 기획 근거\n- 비교 시트: SbQVBQoRciA (가운데 모음이 사라지는 외래어)\n\n## 다음\n';
  assert.equal(parsePlanningSources(brief).transformSheet, 'SbQVBQoRciA');
  assert.equal(parsePlanningSources('## 기획 근거\n- 경쟁 영상: 경쟁 근거 없음\n').transformSheet, null);
});

// ---- 컷 리듬 비교(2026-11-12 사용자: 우리도 경쟁 컷 수에 조금은 맞춰야 한다) ----
const withPlan = (times, duration = 50) => { const s = good(); s.rows.find((r) => r.key === 'visual').ours.cutPlan = {durationSeconds: duration, times}; return s; };
const withoutPlan = () => { const s = good(); delete s.rows.find((r) => r.key === 'visual').ours.cutPlan; return s; };

test('화면 연출 행에는 컷 계획(몇 초에 장면이 바뀌는지)이 있어야 한다', () => {
  assert.ok(validateSheet(withoutPlan()).some((p) => p.includes('컷 계획')));
  assert.deepEqual(validateSheet(withPlan([0, 4, 8, 12, 16])), []);
});

test('컷 계획은 시간 순서이고 영상 길이 안에 있어야 한다', () => {
  assert.ok(validateSheet(withPlan([0, 8, 4])).some((p) => p.includes('순서')));
  assert.ok(validateSheet(withPlan([0, 4, 99], 50)).some((p) => p.includes('길이')));
});

test('우리 컷 수가 경쟁의 절반 미만이면 실패한다(1분당 컷 수로 비교, 경쟁 컷 수가 없으면 비교하지 않는다)', () => {
  const comp = {perMinute: 17};
  const few = withPlan([0, 25]); // 50초에 2번 = 1분에 2.4번
  assert.ok(validateSheet(few, {competitorPacing: comp}).some((p) => p.includes('절반')));
  const enough = withPlan([0, 2.2, 5.5, 9.5, 14, 17.3, 19.5, 22.8, 25, 28.3, 30.5, 35, 40, 44.5]); // 1분에 16.8번
  assert.deepEqual(validateSheet(enough, {competitorPacing: comp}), []);
  assert.deepEqual(validateSheet(few, {competitorPacing: {perMinute: null}}), []);
  assert.deepEqual(validateSheet(few), []);
});

test('시트 화면: 경쟁 컷 시각과 우리 컷 계획을 같은 시간 막대로 보여 주고 1분당 컷 수를 적는다', () => {
  const s = withPlan([0, 10, 20, 30, 40]);
  const rep = {...report, windowSeconds: 53, pacing: {count: 3, perMinute: 17, times: [3, 10, 30]}};
  const html = renderTransformSheetPage(s, rep, []);
  assert.match(html, /컷 리듬/);
  assert.equal((html.match(/class="tick comp"/g) || []).length, 3);
  assert.equal((html.match(/class="tick ours"/g) || []).length, 5);
  assert.match(html, /경쟁 3번/);
  assert.match(html, /우리 계획 5번/);
});

test('시트 화면: 그림은 같은 높이로 제한하고 여러 장은 가로로 나란히 두며 좁으면 줄바꿈된다', () => {
  const html = renderTransformSheetPage(good(), report, []);
  assert.match(html, /\.sheet-col \.imgs\{[^}]*flex-wrap:wrap/);
  assert.match(html, /max-height:300px/);
});

test('컷 필름스트립: 경쟁 컷 프레임과 우리 컷 카드를 시간 순서로 이미지로 보여 주고 시각을 붙인다', () => {
  const s = good();
  const v = s.rows.find((r) => r.key === 'visual');
  v.ours.cutPlan = {durationSeconds: 50, cuts: [0, 2.2, 5.5, 9.5, 14, 17.3, 19.5].map((t, i) => ({t, template: 'hook', word: 'a', image: `images/AAAAAAAAAAA/cuts/cut-0${i}.png`}))};
  const rep = {...report, windowSeconds: 53, pacing: {count: 3, perMinute: 17, times: [9.5, 15, 17.3]}};
  const html = renderTransformSheetPage(s, rep, []);
  assert.equal((html.match(/class="film comp"/g) || []).length, 1);
  assert.equal((html.match(/src="\/outlier-frames\/AAAAAAAAAAA\/cut-0[0-2]\.jpg"/g) || []).length, 3);
  assert.equal((html.match(/src="\/transform-images\/AAAAAAAAAAA\/cuts\/cut-0[0-6]\.png"/g) || []).length, 7);
  assert.match(html, /<figcaption>9\.5초<\/figcaption>/);
  assert.match(html, /<figcaption>14초<\/figcaption>/);
});

test('컷 필름스트립은 가로 한 줄 스크롤이고, 그림은 300px 높이로 보이며 누르면 원본이 열린다', () => {
  const s = good();
  s.rows.find((r) => r.key === 'visual').ours.cutPlan = {durationSeconds: 50, cuts: [0, 2.2, 5.5, 9.5, 14, 17.3, 19.5].map((t, i) => ({t, template: 'hook', word: 'a', image: `images/AAAAAAAAAAA/cuts/cut-0${i}.png`}))};
  const rep = {...report, windowSeconds: 53, pacing: {count: 3, perMinute: 17, times: [9.5, 15, 17.3]}};
  const html = renderTransformSheetPage(s, rep, []);
  assert.match(html, /\.film\{[^}]*flex-wrap:nowrap[^}]*overflow-x:auto/);
  assert.match(html, /\.film img\{[^}]*height:300px/);
  assert.match(html, /<a href="\/transform-images\/AAAAAAAAAAA\/cuts\/cut-00\.png" target="_blank" rel="noopener"><img/);
  assert.match(html, /<a href="\/outlier-frames\/AAAAAAAAAAA\/cut-00\.jpg" target="_blank" rel="noopener"><img/);
});

test('이미지 주소에 파일 수정 시각(?v=)을 붙여, 그림을 다시 만들면 브라우저가 옛 파일을 쓰지 않게 한다', () => {
  const s = good();
  s.rows.find((r) => r.key === 'thumbnail').ours = {text: '우리', images: ['images/AAAAAAAAAAA/thumb-A.jpg']};
  s.rows.find((r) => r.key === 'visual').ours.cutPlan = {durationSeconds: 50, cuts: [0, 2.2, 5.5, 9.5, 14, 17.3, 19.5].map((t, i) => ({t, template: 'hook', word: 'a', image: `images/AAAAAAAAAAA/cuts/cut-0${i}.png`}))};
  const rep = {...report, windowSeconds: 53, pacing: {count: 3, perMinute: 17, times: [9.5, 15, 17.3]}};
  const html = renderTransformSheetPage(s, rep, [], {assetVersion: '1731420000'});
  assert.match(html, /src="\/transform-images\/AAAAAAAAAAA\/thumb-A\.jpg\?v=1731420000"/);
  assert.match(html, /src="\/transform-images\/AAAAAAAAAAA\/cuts\/cut-00\.png\?v=1731420000"/);
  assert.match(html, /src="\/outlier-frames\/AAAAAAAAAAA\/cut-00\.jpg\?v=1731420000"/);
  assert.match(html, /<a href="\/transform-images\/AAAAAAAAAAA\/cuts\/cut-00\.png\?v=1731420000"/);
  const none = renderTransformSheetPage(s, rep, []);
  assert.doesNotMatch(none, /\?v=/);
});

test('썸네일 시안 선택: 시트에 있는 시안만 고를 수 있고, 고르고 풀 수 있다', async () => {
  const {setThumbnailPick} = await import('../transform-sheet.mjs');
  const sheet = {rows: [{key: 'thumbnail', ours: {images: ['images/x/a.jpg', 'images/x/b.jpg']}}]};
  const one = setThumbnailPick(sheet, 'images/x/b.jpg', true);
  assert.deepEqual(one.thumbnailPicks, ['images/x/b.jpg']);
  const two = setThumbnailPick(one, 'images/x/a.jpg', true);
  assert.deepEqual(two.thumbnailPicks, ['images/x/a.jpg', 'images/x/b.jpg']);
  assert.deepEqual(setThumbnailPick(two, 'images/x/b.jpg', false).thumbnailPicks, ['images/x/a.jpg']);
  assert.throws(() => setThumbnailPick(sheet, 'images/x/zzz.jpg', true), /시안/);
});

test('시트 페이지의 썸네일 시안마다 체크박스가 있고 고른 것은 체크되어 보인다', async () => {
  const {renderTransformSheetPage} = await import('../outlier-report-view.mjs');
  const sheet = {sourceVideoId: 'AAAAAAAAAAA', topic: 't', status: 'draft', format: 'SHORTS', identityShare: {ours: 30, competitor: 70, reason: 'r'}, thumbnailPicks: ['images/x/b.jpg'],
    rows: [{key: 'thumbnail', competitor: {text: 'c'}, ours: {text: 'o', images: ['images/x/a.jpg', 'images/x/b.jpg']}, why: 'w'}], borrowed: [], rejected: []};
  const html = renderTransformSheetPage(sheet, null, []);
  assert.equal((html.match(/data-pick="/g) || []).length, 2);
  assert.match(html, /data-pick="images\/x\/b\.jpg" checked/);
  assert.doesNotMatch(html, /data-pick="images\/x\/a\.jpg" checked/);
});

test('제목 후보 선택: 시트의 후보만 고를 수 있고, 시안 체크박스·추천 배지는 그림을 가리지 않고 상단 바(.pick-head)에 둔다', async () => {
  const {setTitlePick} = await import('../transform-sheet.mjs');
  const {renderTransformSheetPage} = await import('../outlier-report-view.mjs');
  const sheet = {sourceVideoId: 'AAAAAAAAAAA', topic: 't', status: 'draft', format: 'SHORTS', identityShare: {ours: 30, competitor: 70, reason: 'r'}, titlePicks: [],
    rows: [{key: 'title', competitor: {text: 'c'}, ours: {text: 'o', titles: ['가', '나', '다']}, why: 'w'}, {key: 'thumbnail', competitor: {text: 'c'}, ours: {text: 'o', images: ['images/x/a.jpg'], preview200: 'images/x/raw/thumb-check-200px.jpg'}, why: 'w'}], borrowed: [], rejected: []};
  const one = setTitlePick(sheet, '나', true);
  assert.deepEqual(one.titlePicks, ['나']);
  assert.throws(() => setTitlePick(sheet, '없는 제목', true), /후보/);
  const html = renderTransformSheetPage(one, null, []);
  assert.equal((html.match(/data-pick-title="/g) || []).length, 3);
  assert.match(html, /data-pick-title="나" checked/);
  assert.match(html, /class="pick-head"/);
  assert.match(html, /\.thumbbox\{[^}]*overflow:auto/);
  assert.match(html, /200px 작은 화면 · 흑백 대비 확인/);
  assert.doesNotMatch(html, /이 시안 고르기/);
});

test('시트의 썸네일 시안은 유튜브 쇼츠 목록에 나오는 크기(가로 200px)로 보인다', async () => {
  const {renderTransformSheetPage} = await import('../outlier-report-view.mjs');
  const sheet = {sourceVideoId: 'AAAAAAAAAAA', topic: 't', status: 'draft', format: 'SHORTS', identityShare: {ours: 30, competitor: 70, reason: 'r'},
    rows: [{key: 'thumbnail', competitor: {text: 'c'}, ours: {text: 'o', images: ['images/x/a.jpg']}, why: 'w'}], borrowed: [], rejected: []};
  assert.match(renderTransformSheetPage(sheet, null, []), /\.pick img\.real\{width:200px/);
});

test('대본 규칙(schemaVersion 2): 컷마다 대본, 영어로 시작 금지, 컷 길이에 맞는 분량, 전체 대본은 컷 대본을 이은 것', async () => {
  const {validateSheet, fullScript, cutDurations, hangulSyllables, ROW_KEYS} = await import('../transform-sheet.mjs');
  const mk = (cuts, version = 2) => ({sourceVideoId: 'AAAAAAAAAAA', topic: 't', status: 'draft', schemaVersion: version, identityShare: {ours: 30, competitor: 70, reason: 'r'},
    rows: ROW_KEYS.map((k) => ({key: k, competitor: {text: 'c'}, ours: k === 'visual' ? {text: 'o', cutPlan: {durationSeconds: 30, cuts}} : {text: 'o'}, why: 'w'})),
    borrowed: [{fromVideoId: 'BBBBBBBBBBB', what: 'x', reason: 'r', evidence: 'e'}], rejected: []});
  const c = (t, narration) => ({t, template: 'hook', word: 'a', image: `i/${t}.png`, ...(narration === undefined ? {} : {narration})});
  const times = [0, 2.2, 5.5, 9.5, 14, 17.3, 19.5];
  const good = times.map((t) => c(t, '안녕하세요 반갑습니다'));
  assert.deepEqual(validateSheet(mk(good)).filter((p) => p.includes('대본')), []);
  assert.ok(validateSheet(mk(good.map((x, i) => (i === 3 ? c(x.t) : x)))).some((p) => p.includes('대본(narration)이 없다')));
  assert.ok(validateSheet(mk(good.map((x, i) => (i === 3 ? c(x.t, 'Chocolate 어떻게') : x)))).some((p) => p.includes('영어로 시작')));
  assert.ok(validateSheet(mk(good.map((x, i) => (i === 1 ? c(x.t, '가나다라마바사아자차카타파하가나다라마바사아자차카타파하') : x)))).some((p) => p.includes('너무 길다')));
  assert.deepEqual(validateSheet(mk(times.map((t) => c(t)), 1)).filter((p) => p.includes('대본')), [], '1판 시트는 대본이 없어도 된다');
  const plan = {durationSeconds: 30, cuts: [c(0, '하나'), c(10, '둘'), c(20, '셋')]};
  assert.deepEqual(fullScript(plan).text, '하나\n둘\n셋');
  assert.deepEqual(cutDurations(plan), [10, 10, 10]);
  assert.equal(hangulSyllables('초콜릿 abc 1'), 3);
});

test('시트 페이지: 컷 이미지 아래 컷 대본과, 아래에 컷 대본을 이은 전체 대본이 보인다', async () => {
  const {renderTransformSheetPage} = await import('../outlier-report-view.mjs');
  const cuts = [{t: 0, image: 'images/A/cuts/c0.png', narration: '첫째 줄'}, {t: 5, image: 'images/A/cuts/c1.png', narration: '둘째 줄'}];
  const sheet = {sourceVideoId: 'AAAAAAAAAAA', topic: 't', status: 'draft', format: 'SHORTS', identityShare: {ours: 30, competitor: 70, reason: 'r'},
    rows: [{key: 'visual', competitor: {text: 'c'}, ours: {text: 'o', cutPlan: {durationSeconds: 10, cuts}}, why: 'w'}], borrowed: [], rejected: []};
  const html = renderTransformSheetPage(sheet, null, []);
  assert.equal((html.match(/<div class="say">/g) || []).length, 2);
  assert.match(html, /class="card fullscript"/);
  assert.match(html, /data-fs-orig-view="1">첫째 줄<\/div>[\s\S]*5초[\s\S]*data-fs-orig-view="1">둘째 줄<\/div>/);
});

test('완성형(2판) 시트는 설명글·태그·고정 댓글 칸이 있어야 하고, 대본이 약속한 고정 댓글이 비면 실패한다', async () => {
  const {validateSheet, ROW_KEYS} = await import('../transform-sheet.mjs');
  const cuts = [0, 2.2, 5.5, 9.5, 14, 17.3, 19.5].map((t) => ({t, template: 'hook', word: 'a', image: `i/${t}.png`, narration: t === 19.5 ? '정답은 고정 댓글에 있어요' : '안녕하세요'}));
  const tagList = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
  const pkg = {description: '설명 첫 줄', tags: tagList, tagCheck: tagList.map((tag) => ({tag, verdict: '맞음', reason: 'r'})), pinnedComment: '정답입니다'};
  const mk = (p) => ({sourceVideoId: 'AAAAAAAAAAA', topic: 't', status: 'draft', schemaVersion: 2, identityShare: {ours: 30, competitor: 70, reason: 'r'},
    rows: [...ROW_KEYS.map((k) => ({key: k, competitor: {text: 'c'}, ours: k === 'visual' ? {text: 'o', cutPlan: {durationSeconds: 30, cuts}} : {text: 'o'}, why: 'w'})), ...(p ? [{key: 'package', competitor: {text: 'c'}, ours: p, why: 'w'}] : [])],
    borrowed: [{fromVideoId: 'BBBBBBBBBBB', what: 'x', reason: 'r', evidence: 'e'}], rejected: []});
  const only = (s) => validateSheet(s).filter((x) => x.includes('설명글·태그·고정 댓글') || x.includes('package'));
  assert.deepEqual(only(mk(pkg)), []);
  assert.ok(only(mk(null)).length > 0, '칸이 없으면 실패');
  assert.ok(only(mk({...pkg, pinnedComment: ''})).some((x) => x.includes('약속했는데')));
  assert.ok(only(mk({...pkg, tags: ['a', 'b']})).some((x) => x.includes('태그가')));
  assert.ok(only(mk({...pkg, tagCheck: pkg.tagCheck.slice(1)})).some((x) => x.includes('확인한 기록')), '검색창에서 확인하지 않은 태그는 실패');
  assert.ok(only(mk({...pkg, tagCheck: pkg.tagCheck.map((c, i) => (i === 0 ? {...c, verdict: '안 맞음', reason: '뜻이 다름'} : c))})).some((x) => x.includes('안 맞는다')), '안 맞는 태그는 실패');
  assert.ok(only(mk({...pkg, description: '듣기 드릴 영상'})).some((x) => x.includes('금지어')));
  const v1 = mk(null); v1.schemaVersion = 1;
  assert.deepEqual(only(v1), [], '1판은 이 칸이 없어도 된다');
});

test('경쟁 설명글·태그는 리포트 값을 그대로 보여 주고, 태그가 없으면 없다고 밝힌다. 패키지는 시트에서 복사한다', async () => {
  const {renderTransformSheetPage} = await import('../outlier-report-view.mjs');
  const {packageFilesFromSheet} = await import('../package-from-sheet.mjs');
  const sheet = {sourceVideoId: 'AAAAAAAAAAA', topic: 't', status: 'draft', format: 'SHORTS', identityShare: {ours: 30, competitor: 70, reason: 'r'}, titlePicks: ['제목 하나'],
    rows: [{key: 'package', competitor: {text: 'c'}, ours: {text: 'o', description: '우리 설명', tags: ['태그1', '태그2'], pinnedComment: '우리 고정'}, why: 'w'}], borrowed: [], rejected: []};
  const html = renderTransformSheetPage(sheet, {videoId: 'AAAAAAAAAAA', meta: {description: '경쟁 설명 줄', tags: []}}, []);
  assert.match(html, /경쟁 설명 줄/);
  assert.match(html, /태그 없음/);
  assert.match(html, /우리 고정/);
  assert.match(renderTransformSheetPage(sheet, {videoId: 'AAAAAAAAAAA', meta: {}}, []), /저장 전/);
  const files = packageFilesFromSheet(sheet);
  assert.equal(files['title.txt'], '제목 하나\n');
  assert.equal(files['tags.txt'], '태그1, 태그2\n');
  assert.throws(() => packageFilesFromSheet({...sheet, titlePicks: []}), /제목을 1~3개/);
  const multi = packageFilesFromSheet({...sheet, titlePicks: ['가', '나', '다']});
  assert.equal(multi['title.txt'], '가\n');
  assert.equal(multi['title-variants.txt'], '가\n나\n다\n');
  assert.throws(() => packageFilesFromSheet({...sheet, titlePicks: ['1', '2', '3', '4']}), /제목을 1~3개/);
  const {packageImagesFromSheet} = await import('../package-from-sheet.mjs');
  assert.deepEqual(packageImagesFromSheet({thumbnailPicks: ['images/x/a.jpg', 'images/x/b.jpg', 'images/x/c.jpg']}).map((x) => x.to), ['thumbnail.jpg', 'thumbnail-variant-b.jpg', 'thumbnail-variant-c.jpg']);
  assert.throws(() => packageImagesFromSheet({thumbnailPicks: []}), /썸네일 시안을 1~3개/);
});

test('3판 시트는 시험 변수 1~2개(무엇을·왜·어느 지표로)와 용어 풀이 칸이 있어야 하고, 1·2판은 없어도 된다', async () => {
  const {experimentProblems, validateSheet} = await import('../transform-sheet.mjs');
  const base = {schemaVersion: 3, testVariables: [{variable: '훅 유형', hypothesis: '쇼츠 상위 영상이 질문형이다(작은 표본, 가설)', measure: '조회수'}], glossary: []};
  assert.deepEqual(experimentProblems(base), []);
  assert.ok(experimentProblems({...base, testVariables: []}).some((x) => x.includes('1~2개')));
  assert.ok(experimentProblems({...base, testVariables: [base.testVariables[0], base.testVariables[0], base.testVariables[0]]}).some((x) => x.includes('1~2개')), '3개는 너무 많다');
  assert.ok(experimentProblems({...base, testVariables: [{variable: '훅', hypothesis: '', measure: '조회수'}]}).some((x) => x.includes('hypothesis')));
  assert.ok(experimentProblems({...base, glossary: undefined}).some((x) => x.includes('glossary')));
  assert.ok(experimentProblems({...base, glossary: [{term: 'minimal pair', plain: ''}]}).some((x) => x.includes('term')));
  assert.deepEqual(experimentProblems({schemaVersion: 2}), []);
  assert.deepEqual(experimentProblems({schemaVersion: 1}), []);
  assert.ok(validateSheet({...good(), schemaVersion: 3}).some((x) => x.includes('시험 변수')), 'validateSheet가 3판 검사를 부른다');
});

test('시트 화면: 3판의 시험 변수와 용어 풀이를 보여 주고, 글자는 이스케이프한다', async () => {
  const {renderTransformSheetPage} = await import('../outlier-report-view.mjs');
  const sheet = {...good(), schemaVersion: 3, testVariables: [{variable: '훅 유형 <질문형>', hypothesis: '쇼츠 상위 영상 가설', measure: '공개 7일 조회수'}], glossary: [{term: 'minimal pair', plain: '소리만 다른 짝단어'}]};
  const html = renderTransformSheetPage(sheet, report, []);
  assert.ok(html.includes('이번에 시험하는 변수') && html.includes('훅 유형 &lt;질문형&gt;') && html.includes('공개 7일 조회수'));
  assert.ok(html.includes('용어 풀이') && html.includes('minimal pair') && html.includes('소리만 다른 짝단어'));
  const plain = renderTransformSheetPage(good(), report, []);
  assert.ok(!plain.includes('이번에 시험하는 변수') && !plain.includes('용어 풀이'), '1·2판 시트에는 이 칸이 안 나온다');
});

test('4판(슬로건 업그레이드) 시트: 단일 최적안·episodeId·다중 references·입말 숫자 차단·AI 자체 비평을 검사하고 깔끔하게 그린다', async () => {
  const {validateSheet, spokenKoreanProblems, selfCritiqueProblems, sheetLinksByVideo} = await import('../transform-sheet.mjs');
  const {renderTransformSheetPage} = await import('../outlier-report-view.mjs');
  const tags = ['영어발음', '영어듣기', '영어회화', '기초영어', '생활영어', '미국발음', '영어공부', '영어단어'];
  const mkRow = (key, origin, extraOurs = {}) => ({
    key,
    origin,
    originReason: `${key} 근거`,
    competitor: origin === 'ours' ? {} : {text: `경쟁 ${key}`},
    ours: {text: `우리 ${key}`, ...extraOurs},
    why: `${key} 이유`,
  });
  const v4 = {
    schemaVersion: 4,
    episodeId: 'ep31-shorts-new',
    // 날짜 잠금(12/05~)이 생기기 전 시트로 둔다 — 작성일이 없으면 12/18부터 새 시트로 보아 콘티·짝 칸을 요구한다(12/18 검사 지적)
    createdAt: '2026-11-20',
    topic: '새 기획 쇼츠',
    status: 'draft',
    format: 'SHORTS',
    selfCritique: {
      antiTemplate: '가운데 네모 카드 고정 없이 컷별 화면 분할과 볼드 타이포로 구성',
      evolutionFromPrev: 'EP30 대비 0.5초 훅 시각 대비와 호흡 템포 강화',
      fusionCheck: '명작 A의 첫 3초 질문과 명작 B의 시각 압축을 컷 0~2에 융합',
    },
    blindReview: {
      reviewedAt: '2026-11-28',
      reviewerModel: '시험용 검수 모델',
      reviewContext: '시험용: 초안과 다른 대화에서 점검',
      checks: {mobileTitleOk: true, thumbOneSecOk: true, synergyOk: true, openingOneMinOk: true, antiSlopVoiceOk: true, midVisualLearningOk: true, thumbCraftOk: true},
      findings: ['시험용: 일곱 기준 확인'],
      verdict: 'pass',
    },
    references: [
      {videoId: 'REFAAAAAAAA', role: '훅', what: '첫 3초 반전 질문', reason: '시청자 스크롤 정지', evidence: '쇼츠 상위 5편 공통', appliedTo: ['cut:0', 'title:1']},
      {videoId: 'REFBBBBBBBB', role: '비주얼', what: '좌우 대비 화면 분할', reason: '직관적 소리 차이', evidence: '유지율 상위 영상', appliedTo: ['cut:1', 'thumb:1']},
    ],
    rejected: [],
    pending: [],
    testVariables: [{variable: '다중 명작 비주얼 융합', hypothesis: '템플릿 탈피 시 계속 시청함 상승 가설', measure: '계속 시청함'}],
    glossary: [],
    rows: [
      {
        ...mkRow('title', 'mixed', {titles: ['첫 번째 제목 후보', '두 번째 제목 후보']}),
        clickWhy: [{source: 'REFAAAAAAAA', sourceText: '참고 영상 제목 그대로', mechanism: '아는 단어가 틀렸다는 말에 "나도?" 하고 멈춘다', appliedTo: ['title:1', 'title:2']}],
        pairing: [
          {title: 'title:1', thumb: 'thumb:1', thumbDoes: '두 장면 대비', titleDoes: '틀린 상식을 말함'},
          {title: 'title:2', thumb: 'thumb:1', thumbDoes: '두 장면 대비', titleDoes: '고치는 법을 약속함'},
        ],
      },
      {
        ...mkRow('thumbnail', 'mixed', {images: ['images/ep31-shorts-new/thumb-1.jpg']}),
        clickWhy: [{source: 'REFBBBBBBBB', sourceText: '글자 없음', mechanism: '두 장면이 맞부딪혀 차이가 궁금해진다', appliedTo: ['thumb:1']}],
        craft: [
          {source: 'knowledge/ai-craft-research-2026-11-21.md#썸네일', took: '두 층 글자', appliedTo: ['thumb:1']},
          {source: 'case:x', took: '대비 장면', appliedTo: ['thumb:1']},
        ],
        eyeOrder: [{candidate: 'thumb:1', first: '큰 글자', second: '두 장면', shrink: '배경'}],
      },
      mkRow('opening', 'mixed'),
      mkRow('flow', 'ours'),
      mkRow('visual', 'ours', {
        cutPlan: {
          durationSeconds: 12,
          hook: ['네 글자 아닙니다, 딱 한 박자!'],
          hookWhy: '0.5초 내 상식 깨기로 이탈 방지(9자 초과도 자유 형태 허용)',
          cuts: [
            {t: 0, image: 'images/ep31-shorts-new/cuts/cut-01.jpg', narration: '네 글자 아닙니다.', motion: '볼드 타이포 팝업', bottom: {subtitle: '네 글자 아닙니다'}},
            {t: 3.5, image: 'images/ep31-shorts-new/cuts/cut-02.jpg', narration: '딱 한 박자예요.', motion: '좌우 대비 분할', bottom: {subtitle: '딱 한 박자'}},
            {t: 8.0, image: 'images/ep31-shorts-new/cuts/cut-03.jpg', narration: '다섯 글자도 한 박자!', motion: '압축 임팩트', bottom: {speaker: '정리'}},
          ],
        },
      }),
      mkRow('reaction', 'ours'),
      mkRow('ending', 'ours'),
      {
        key: 'package',
        origin: 'ours',
        originReason: '업로드 패키지',
        ours: {description: '설명글', tags, tagCheck: tags.map((tag) => ({tag, verdict: '맞음'})), pinnedComment: '고정 댓글'},
        why: '패키지 이유',
      },
    ],
  };

  // 1) cutPlan2·sourceVideoId·9자 훅 제한 없어도 v4는 깔끔히 통과
  const known = new Set(['x']);
  assert.deepEqual(validateSheet(v4, {imageExists: () => true, knownCaseIds: known}), []);

  // 1-1) 아래 정보 띠(2026-11-16 불변, 모양은 자율): 컷에 아래 띠 글이 없으면 v4도 막는다 [2026-11-27 재검수]
  const noBottom = structuredClone(v4);
  delete noBottom.rows.find((r) => r.key === 'visual').ours.cutPlan.cuts[1].bottom;
  assert.ok(validateSheet(noBottom, {imageExists: () => true, knownCaseIds: known}).some((p) => p.includes('1번 컷') && p.includes('아래 정보 띠')));

  // 2) 입말 숫자('4글자', '1박자')가 나레이션에 들어가면 즉시 차단
  const badNum = structuredClone(v4);
  badNum.rows.find((r) => r.key === 'visual').ours.cutPlan.cuts[0].narration = '4글자 아닙니다. 1박자예요.';
  assert.ok(spokenKoreanProblems(badNum.rows.find((r) => r.key === 'visual').ours.cutPlan).some((p) => p.includes('4글자') && p.includes('1박자')));
  assert.ok(validateSheet(badNum, {imageExists: () => true}).some((p) => p.includes('아라비아 숫자 입말')));

  // 3) AI 자체 비평(selfCritique) 누락 시 차단
  const noCrit = structuredClone(v4);
  delete noCrit.selfCritique;
  assert.ok(selfCritiqueProblems(noCrit).some((p) => p.includes('selfCritique')));
  assert.ok(validateSheet(noCrit, {imageExists: () => true}).some((p) => p.includes('selfCritique')));

  // 4) references 링크 추적 & 렌더링 확인(AI 자체 비평 + 다중 명작 + 단일 최적안 1줄)
  const links = sheetLinksByVideo([v4]);
  assert.equal(links.get('REFAAAAAAAA')[0].sheetId, 'ep31-shorts-new');
  const html = renderTransformSheetPage(v4, null, []);
  assert.ok(html.includes('🧠 AI 자체 비평'), '자체 비평 카드 표시');
  assert.ok(html.includes('🎬 융합한 명작 레퍼런스'), '다중 명작 섹션 표시');
  assert.ok(html.includes('🚀 AI 최적안 · 컷 1'), '단일 최적안 컷 라벨 표시');
  assert.ok(!html.includes('1안 (경쟁 베이스)'), '레거시 1~4안 라벨 없음');

  // 5) AI 추천 조합(aiRecommendation): 카드·★ AI 추천 배지 렌더링 및 불일치 차단
  const withRec = structuredClone(v4);
  const firstTitle = withRec.rows.find((r) => r.key === 'title').ours.titles[0];
  const firstThumb = withRec.rows.find((r) => r.key === 'thumbnail').ours.images[0];
  withRec.aiRecommendation = {
    title: firstTitle,
    thumbnail: firstThumb,
    thumbnailLabel: 'A안',
    reason: '제목과 썸네일이 말을 반복하지 않고 시선과 호기심을 분담한다.',
    alternative: '차선: 2안 + B안',
  };
  assert.deepEqual(validateSheet(withRec, {imageExists: () => true, knownCaseIds: known}), []);
  const htmlRec = renderTransformSheetPage(withRec, null, []);
  assert.ok(htmlRec.includes('🎯 AI 추천 조합'), 'AI 추천 조합 카드 표시');
  assert.ok(htmlRec.includes('★ AI 추천'), '추천 제목·썸네일 배지 표시');

  const badRec = structuredClone(withRec);
  badRec.aiRecommendation.title = '후보에 없는 임의 제목';
  assert.ok(validateSheet(badRec, {imageExists: () => true}).some((p) => p.includes('AI 추천 조합')));

  // 6) 비교 시트 UI/UX 정비(2026-11-20): 기준 영상 유튜브 조사 배수, 컷 음성 예산 배지, 레퍼런스 썸네일·결과기록, 성적 KPI 카드, 목록 대표 썸네일
  const withOutcome = structuredClone(withRec);
  withOutcome.createdAt = '2026-11-20';
  withOutcome.outcome = {views7d: 1450, watchSeconds7d: 32, subs7d: 6, stayedToWatch: 49.2};
  const htmlFull = renderTransformSheetPage(withOutcome, {
    videoId: 'REFAAAAAAAA',
    outlierRatio: 18.5,
    studioFolds: 75,
    meta: {title: '기준 영상', channelTitle: '기준 채널', thumbnail: 'https://i.ytimg.com/vi/REFAAAAAAAA/hqdefault.jpg'},
    frames: [],
  }, [], {
    refReports: [{
      videoId: 'REFAAAAAAAA',
      label: '기준 채널 · 기준 영상',
      thumbnail: 'https://i.ytimg.com/vi/REFAAAAAAAA/hqdefault.jpg',
      studioFolds: 75,
      ratioLabel: '18.5배',
      frames: [],
    }],
  });
  assert.ok(htmlFull.includes('유튜브 조사 75배'), '상단·레퍼런스에 스튜디오 조사 배수 표시');
  assert.ok(htmlFull.includes('budget-pill') && htmlFull.includes('🎙'), '컷 카드에 음성 예산 배지 표시');
  assert.ok(htmlFull.includes('class="ref-thumb"'), 'v4 레퍼런스 카드에 썸네일 미리보기 표시');
  assert.ok(htmlFull.includes('결과 기록: 아직 시험 전'), 'v4 레퍼런스 카드에 결과 기록 영역 표시');
  assert.ok(htmlFull.includes('id="btn-apply-ai-rec"'), 'AI 추천 조합 한 번에 선택 버튼 표시');
  assert.ok(htmlFull.includes('outcome-grid') && htmlFull.includes('1,450회') && htmlFull.includes('49.2%'), '성적 KPI 카드 표시');
  assert.ok(!htmlFull.includes('{"views7d":1450'), 'JSON 원문 덤프가 남지 않음');

  const idxHtml = renderTransformSheetIndex([
    {sheet: {...good(), createdAt: '2026-11-12'}, report},
    {sheet: withOutcome, report: null},
  ]);
  assert.ok(idxHtml.indexOf('ep31-shorts-new') < idxHtml.indexOf('AAAAAAAAAAA'), '시트 목록 최신 작성일 우선 정렬');
  assert.ok(idxHtml.includes('class="sheet-idx-thumb"'), '시트 목록 대표 썸네일 표시');
  assert.ok(idxHtml.includes('7일 조회 1,450회'), '시트 목록 성적 배지 표시');
});

test('referenceBiasWarnings: 직전 3편 중 2편 이상 중복된 레퍼런스만 비차단 참고 경고로 알리고 validateSheet는 막지 않는다', () => {
  const s1 = {episodeId: 'ep31', createdAt: '2026-11-19', references: [{videoId: 'REPEAT11111'}, {videoId: 'ONCE1111111'}]};
  const s2 = {episodeId: 'ep32', createdAt: '2026-11-20', references: [{videoId: 'OTHER222222'}]};
  const s3 = {episodeId: 'ep33', createdAt: '2026-11-20', references: [{videoId: 'REPEAT11111'}, {videoId: 'ONCE3333333'}]};
  const s4 = {episodeId: 'ep34', createdAt: '2026-11-22', references: [{videoId: 'REPEAT11111'}, {videoId: 'ONCE3333333'}, {videoId: 'FRESH444444'}]};
  const warnings = referenceBiasWarnings(s4, [s1, s2, s3, s4]);
  assert.equal(warnings.length, 1);
  assert.equal(warnings[0].videoId, 'REPEAT11111');
  assert.deepEqual(warnings[0].sheets, ['ep31', 'ep33']);
  assert.match(warnings[0].message, /비차단/);
});

test('clickWhy(2026-11-24 사용자): 새 4판 시트는 제목·썸네일 후보마다 "왜 눌렸나" 근거가 있어야 승인되고, 그 전 시트는 건드리지 않는다', async () => {
  const {clickWhyProblems, approveSheet} = await import('../transform-sheet.mjs');
  const CLICK_WHY_DAY = '2026-11-24';
  const {renderTransformSheetPage} = await import('../outlier-report-view.mjs');
  const tRow = (titles, clickWhy) => ({key: 'title', ours: {titles}, ...(clickWhy ? {clickWhy} : {})});
  const thRow = (images, clickWhy) => ({key: 'thumbnail', ours: {images}, ...(clickWhy ? {clickWhy} : {})});
  const entry = (appliedTo, extra = {}) => ({source: 'Bzwd5EdsQGk', sourceText: '존박 멘탈 탈탈 털어버린 명예영국인의 미친 발음', mechanism: '유명인이 당황하는 장면이라 "무슨 일?" 하고 누른다', appliedTo, ...extra});
  const sheet = (rows, extra = {}) => ({schemaVersion: 4, createdAt: CLICK_WHY_DAY, rows, ...extra});
  const ok = sheet([tRow(['제목 하나', '제목 둘'], [entry(['title:1', 'title:2'])]), thRow(['images/x/thumb-A.jpg'], [entry(['thumb:A'])])]);
  assert.deepEqual(clickWhyProblems(ok), []);

  // 칸이 아예 없으면 제목·썸네일 둘 다 막는다
  const none = sheet([tRow(['제목 하나']), thRow(['images/x/thumb-A.jpg'])]);
  const p = clickWhyProblems(none);
  assert.ok(p.some((x) => x.startsWith('제목') && x.includes('clickWhy')));
  assert.ok(p.some((x) => x.startsWith('썸네일') && x.includes('clickWhy')));

  // 근거가 이어지지 않은 후보가 있으면 막는다(EP31: 고른 제목 2번에 근거가 없었다)
  const gap = sheet([tRow(['제목 하나', '제목 둘', '제목 셋'], [entry(['title:1', 'title:3'])]), thRow(['images/x/thumb-A.jpg', 'images/x/thumb-B.jpg'], [entry(['thumb:A'])])]);
  const g = clickWhyProblems(gap);
  assert.ok(g.some((x) => x.includes('제목 후보 2번')), g.join('\n'));
  assert.ok(g.some((x) => x.includes('썸네일 시안 thumb-B')), g.join('\n'));

  // 빈 칸·없는 후보·다른 행 표기는 막는다
  const holes = sheet([tRow(['제목 하나'], [entry(['title:1'], {sourceText: ''}), entry(['title:9']), entry(['thumb:A'])]), thRow(['images/x/thumb-A.jpg'], [entry(['thumb:A'], {mechanism: ' '})])]);
  const h = clickWhyProblems(holes);
  assert.ok(h.some((x) => x.includes('sourceText')));
  assert.ok(h.some((x) => x.includes('mechanism')));
  assert.ok(h.some((x) => x.includes('title:9')));
  assert.ok(h.some((x) => x.includes('"thumb:A"') && x.startsWith('제목')));

  // 잠금 전에 있던 시트(EP31~35, 시트 이름)와 3판 이하는 이 함수가 보지 않는다(3판 이하 새 시트는 classifySheetProblems가 막는다).
  assert.deepEqual(clickWhyProblems({...none, episodeId: 'ep35-shorts-ghost-letters'}), []);
  assert.deepEqual(clickWhyProblems({...none, schemaVersion: 3}), []);
  // 2026-11-27 재검수: 작성일을 비우기·앞당기기·다른 형식으로 써도 새 시트는 검사한다.
  for (const createdAt of [undefined, '', '2026-11-22', '2026-01-01', '11/28/2026']) {
    assert.ok(clickWhyProblems({...none, episodeId: 'ep38-new', createdAt}).length > 0, `작성일 ${JSON.stringify(createdAt)}로 잠금을 피하면 안 된다`);
  }

  // 승인 관문에서 실제로 막힌다
  const v4 = {schemaVersion: 4, episodeId: 'ep99', topic: '주제', status: 'draft', createdAt: CLICK_WHY_DAY, rows: none.rows, titlePicks: ['제목 하나'], thumbnailPicks: ['images/x/thumb-A.jpg']};
  assert.throws(() => approveSheet(v4, {imageExists: () => true}), (err) => err.blockers.some((b) => b.includes('clickWhy')), '승인이 clickWhy 누락으로 막혀야 한다');

  // 시트 화면에 참고 문구와 누른 이유가 보인다(글자는 이스케이프)
  const shown = structuredClone(ok);
  shown.rows[0].clickWhy[0].sourceText = '<b>참고</b> 문구';
  const html = renderTransformSheetPage({...shown, episodeId: 'ep99', topic: '주제', status: 'draft'}, null, []);
  assert.ok(html.includes('왜 눌렸나') && html.includes('&lt;b&gt;참고&lt;/b&gt; 문구') && html.includes('무슨 일?'));
});

test('롱폼 비교 시트는 썸네일·AI 추천·컷 카드·레퍼런스 썸네일을 16:9 가로(wide) 크기로 그린다', () => {
  const base = good();
  base.rows[1] = row('thumbnail', {
    competitor: {text: '경쟁', images: ['thumb:REF11111111']},
    ours: {text: '우리', images: ['images/ep99/thumb-A.jpg', 'images/ep99/thumb-B.jpg']},
    why: '가로 비교',
  });
  base.rows[4] = row('visual', {
    ours: {
      text: '컷',
      cutPlan: {durationSeconds: 60, cuts: [{t: 0, image: 'images/ep99/cuts/cut-00.png', narration: '테스트'}]},
    },
  });
  const longSheet = {
    ...base,
    format: 'LONGFORM',
    aiRecommendation: {title: '제목', thumbnail: 'images/ep99/thumb-A.jpg', reason: '이유'},
    references: [{videoId: 'REF11111111', role: '구조', what: '참고', reason: '이유', evidence: '근거'}],
  };
  const refReports = [{videoId: 'REF11111111', label: '채널 · 롱폼', thumbnail: 'https://i.ytimg.com/vi/REF11111111/maxresdefault.jpg', isLongform: true}];
  const longHtml = renderTransformSheetPage(longSheet, null, [], {refReports});
  assert.match(longHtml, /class="real wide"/, '롱폼 썸네일 후보는 wide 클래스를 써야 한다');
  assert.match(longHtml, /실제 유튜브 롱폼 목록 크기\(16:9, 가로 320px\)/);
  assert.match(longHtml, /width:192px;height:108px/, 'AI 추천 썸네일도 16:9 가로 크기여야 한다');
  assert.match(longHtml, /width:152px;height:86px/, '경쟁 롱폼 썸네일도 16:9 가로 크기여야 한다');
  assert.match(longHtml, /class="film ours-grid wide"/, '롱폼 컷 카드 그리드는 wide 클래스를 써야 한다');
  assert.match(longHtml, /class="cut-card p4 wide"/, '롱폼 컷 카드는 wide 클래스를 써야 한다');
  assert.match(longHtml, /class="ref-thumb wide"/, '롱폼 레퍼런스 썸네일은 wide 클래스를 써야 한다');

  const shortHtml = renderTransformSheetPage({...longSheet, format: 'SHORTS'}, null, [], {
    refReports: [{...refReports[0], isLongform: false}],
  });
  assert.doesNotMatch(shortHtml, /class="real wide"/, '쇼츠 썸네일은 세로 기본 크기를 유지해야 한다');
  assert.doesNotMatch(shortHtml, /class="film ours-grid wide"/, '쇼츠 컷 카드는 세로 기본 크기를 유지해야 한다');
  assert.match(shortHtml, /width:104px;height:186px/, '쇼츠 경쟁 썸네일은 세로 비율을 유지해야 한다');
});

test('referenceBiasWarnings(2026-11-25): sourceVideoId 포함·7일 실측 유무를 비차단 참고 경고로 표시한다', () => {
  const prev1 = {episodeId: 'ep31', createdAt: '2026-11-20', sourceVideoId: 'SRC11111111', references: [{videoId: 'REF11111111'}]};
  const prev2 = {episodeId: 'ep32', createdAt: '2026-11-21', sourceVideoId: 'SRC11111111', references: [{videoId: 'REF11111111'}], results: [{videoId: 'PUB1'}]};
  const cur = {episodeId: 'ep33', createdAt: '2026-11-22', sourceVideoId: 'SRC11111111', references: [{videoId: 'REF11111111'}]};
  const warns = referenceBiasWarnings(cur, [prev1, prev2, cur]);
  assert.equal(warns.length, 2, 'sourceVideoId와 references 모두 중복 감지');
  assert.equal(warns[0].measuredHits, 1);
  assert.ok(warns[0].message.includes('7일 실측 1편 있음'));

  const unmeasured = referenceBiasWarnings(cur, [prev1, {...prev2, results: []}, cur]);
  assert.equal(unmeasured[0].measuredHits, 0);
  assert.ok(unmeasured[0].message.includes('아직 7일 실측 결과가 없다'));
  assert.ok(unmeasured[0].message.includes('재사용 허용'));
});

test('v4 롱폼 시트(2026-11-25 사용자: "나레이션 대본은 어디 있어? 시트에 없는데?"): 엔드 화면을 뺀 컷마다 낭독이나 영어 소리가 있어야 한다', async () => {
  const {v4LongformScriptProblems} = await import('../transform-sheet.mjs');
  const sheetWith = (cuts, extra = {}) => ({schemaVersion: 4, format: 'LONGFORM', rows: [{key: 'visual', ours: {cutPlan: {durationSeconds: 100, cuts}}}], ...extra});
  const noScript = sheetWith([{t: 0, image: 'a.jpg'}, {t: 30, image: 'b.jpg'}, {t: 90, image: 'end.jpg'}]);
  const p = v4LongformScriptProblems(noScript);
  assert.equal(p.length, 2, '엔드 화면(마지막 컷)을 뺀 두 컷이 걸려야 한다');
  assert.match(p[0], /0번 컷\(0초\)/);
  const ok = sheetWith([{t: 0, image: 'a.jpg', narration: '몇 단어나 들리셨어요?'}, {t: 30, image: 'b.jpg', voiceEn: ['How do I get to Seoul Station?']}, {t: 90, image: 'end.jpg'}]);
  assert.deepEqual(v4LongformScriptProblems(ok), []);
  assert.deepEqual(v4LongformScriptProblems({...noScript, format: 'SHORTS'}), [], '쇼츠는 v4ShortsProblems가 따로 본다');
  assert.deepEqual(v4LongformScriptProblems({...noScript, schemaVersion: 3}), [], '4판 전 시트는 건드리지 않는다');
  assert.deepEqual(v4LongformScriptProblems(sheetWith([])), [], '컷 계획이 없다는 문제는 cutPlanProblems가 알린다');
});

test('craftProblems(2026-11-25): 4판 시트는 만드는 법 근거·눈이 가는 순서·제목과 썸네일 일 나누기가 있어야 하고, 근거에 사례집 사례(case:)가 들어가야 한다', async () => {
  const {craftProblems, CRAFT_LEGACY_SHEETS} = await import('../transform-sheet.mjs');
  assert.ok(CRAFT_LEGACY_SHEETS.includes('ep36-everyday-words-unheard') && !CRAFT_LEGACY_SHEETS.includes('ep37-listen-frozen-questions'), 'EP37부터 본다(사용자 결정)');
  const base = (over = {}) => ({
    schemaVersion: 4, createdAt: '2026-11-25',
    rows: [
      {key: 'title', ours: {titles: ['제목 하나', '제목 둘']}},
      {key: 'thumbnail', ours: {images: ['images/EP-T/thumb-A.jpg', 'images/EP-T/thumb-B.jpg']}},
    ],
    ...over,
  });
  const known = new Set(['x']);
  const empty = craftProblems(base(), {knownCaseIds: known});
  assert.ok(empty.some((p) => p.includes('만드는 법 근거(craft)가 없다')));
  assert.ok(empty.some((p) => p.includes('눈이 가는 순서')));
  assert.ok(empty.some((p) => p.includes('썸네일과 일 나누기')));

  const full = (craftSources = ['knowledge/ai-craft-research-2026-11-21.md#썸네일', 'case:x']) => base({
    rows: [
      {key: 'title', ours: {titles: ['제목 하나', '제목 둘']}, pairing: [
        {title: 'title:1', thumb: 'thumb:A', thumbDoes: '장면', titleDoes: '사실'},
        {title: 'title:2', thumb: 'thumb:B', thumbDoes: '질문', titleDoes: '답'},
      ]},
      {key: 'thumbnail', ours: {images: ['images/EP-T/thumb-A.jpg', 'images/EP-T/thumb-B.jpg']},
        craft: craftSources.map((source, i) => ({source, took: '가져온 것', appliedTo: i === 0 ? ['thumb:A'] : ['thumb:A', 'thumb:B']})),
        eyeOrder: [
          {candidate: 'thumb:A', first: '글자', second: '얼굴', shrink: '배경'},
          {candidate: 'thumb:B', first: '얼굴', second: '글자', shrink: '소품'},
        ]},
    ],
  });
  assert.deepEqual(craftProblems(full(), {knownCaseIds: known}), []);
  assert.ok(craftProblems(full(['knowledge/ai-craft-research-2026-11-21.md#썸네일', 'case:y']), {knownCaseIds: known}).some((p) => p.includes('case:y가 사례집에 없다')));
  assert.ok(craftProblems(full(['knowledge/ai-craft-research-2026-11-21.md#썸네일', 'click-ref:z']), {knownCaseIds: known}).some((p) => p.includes('사례집 사례(case:…)가 하나도 없다')));
  assert.ok(craftProblems(full(['case:x', 'case:x']), {knownCaseIds: known}).some((p) => p.includes('제작 자료')), '제작 자료 문서 요구는 그대로');
  assert.deepEqual(craftProblems(base({episodeId: 'ep36-everyday-words-unheard'})), [], '잠금 전에 있던 시트(이름 목록)는 건드리지 않는다');
  // 2026-11-27 재검수: 작성일을 비우기만 해도 꺼지던 구멍. 작성일로는 예외를 주지 않는다.
  for (const createdAt of [undefined, '', '2026-11-24', '11/28/2026']) {
    assert.ok(craftProblems(base({createdAt}), {knownCaseIds: known}).length > 0, `작성일 ${JSON.stringify(createdAt)}로 잠금을 피하면 안 된다`);
  }
  assert.deepEqual(craftProblems(base({schemaVersion: 3})), [], '4판 전 시트는 건드리지 않는다');
});

test('renderTransformSheetPage는 만드는 법 근거·눈이 가는 순서·제목과 썸네일의 일 나누기를 보여 준다', async () => {
  const {renderTransformSheetPage} = await import('../outlier-report-view.mjs');
  const sheet = {schemaVersion: 4, episodeId: 'EP-T', format: 'LONGFORM', topic: '시험', rows: [
    {key: 'title', competitor: {text: 'c'}, ours: {text: 'o'}, why: 'w', pairing: [{title: 'title:1', thumb: 'thumb:A', thumbDoes: '장면을 보여 줌', titleDoes: '사실을 말함'}]},
    {key: 'thumbnail', competitor: {text: 'c'}, ours: {text: 'o'}, why: 'w',
      craft: [{source: 'knowledge/x.md#1', took: '두 층 글자', appliedTo: ['thumb:A']}],
      eyeOrder: [{candidate: 'thumb:A', first: '큰 글자', second: '얼굴', shrink: '배경'}]},
  ]};
  const html = renderTransformSheetPage(sheet, null, []);
  for (const must of ['만드는 법 근거', '눈이 가는 순서', '제목과 썸네일의 일 나누기', '두 층 글자', '장면을 보여 줌']) assert.ok(html.includes(must), `${must} 빠짐`);
});

test('시트 화면 정리(2026-11-25 사용자: 세로로 한참 내려야 한다): 승인에 필요한 것이 위에 모이고, 막는 문제는 접지 않고, 긴 글은 개수와 함께 접힌다', () => {
  const cuts = [
    {t: 0, image: 'images/ep99/cuts/c0.png', narration: '가'.repeat(120), voiceEn: ['Ready?', 'Ready?', 'Want some?'], motion: '천천히 다가감'},
    {t: 5, image: 'images/ep99/cuts/c1.png', narration: '짧은 줄'},
  ];
  const s = good();
  s.rows = s.rows.map((r) => {
    if (r.key === 'title') return {...r, ours: {text: '우리', titles: ['제목 가', '제목 나']}, clickWhy: [{source: 'x', sourceText: '참고 문구', mechanism: '궁금함', appliedTo: ['title:1']}]};
    if (r.key === 'thumbnail') return {...r, ours: {text: '우리', images: ['images/ep99/thumb-A.jpg', 'images/ep99/thumb-B.jpg']}};
    if (r.key === 'visual') return {...r, ours: {text: '컷', cutPlan: {durationSeconds: 10, cuts}}};
    return r;
  });
  s.rows.push(row('package', {ours: {description: '첫 줄\n둘째 줄', tags: ['a'], tagCheck: [], pinnedComment: '하나\n둘\n셋'}}));
  s.thumbnailPicks = ['images/ep99/thumb-B.jpg'];
  s.references = [{videoId: 'REF11111111', role: '구조', what: '참고', reason: '이유', evidence: '근거', appliedTo: ['title:1', 'thumb:A']}];
  const html = renderTransformSheetPage(s, null, [], {blockers: ['금지어 발견'], warnings: []});
  const at = (needle) => { const i = html.indexOf(needle); assert.ok(i >= 0, `${needle} 없음`); return i; };
  // 순서: 막는 문제 → 구간 목차 → 승인에 필요한 것(제목·썸네일 고르기·승인 버튼) → 나머지 칸
  assert.ok(at('[승인 차단] 금지어 발견') < at('<nav class="toc"') && at('<nav class="toc"') < at('id="sec-approve"'));
  assert.ok(at('id="sec-approve"') < at('data-pick-title="제목 가"') && at('data-pick="images/ep99/thumb-A.jpg"') < at('id="btn-approve-sheet"') && at('id="btn-approve-sheet"') < at('id="sec-rows"'));
  // 막는 문제는 접힌 칸 안에 들어가지 않는다
  assert.doesNotMatch(html.slice(0, at('[승인 차단] 금지어 발견')), /<details/);
  // 목차의 바로 가기마다 실제 칸이 있다
  for (const [, id] of html.match(/<nav class="toc"[^]*?<\/nav>/)[0].matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes(`id="${id}"`), `목차 ${id}에 맞는 칸이 없다`);
  // 고른 개수는 데이터에서 센다(썸네일 1/2, 제목 0/2)
  assert.match(html, /고른 썸네일 <b id="cnt-thumb">1<\/b> \/ 2개/);
  assert.match(html, /고른 제목 <b id="cnt-title">0<\/b> \/ 2개/);
  // 컷 카드: 가장 긴 카드에 맞춰 늘어나지 않고, 긴 대본·영어 소리·연출은 "더 보기"로 접는다
  assert.match(html, /\.film\.ours-grid\{[^}]*align-items:start/);
  assert.doesNotMatch(html, /\.film\.ours-grid\{[^}]*align-items:stretch/);
  assert.match(html, /<details class="cut-more"><summary>더 보기 · 대본 전체 120자 · 영어 소리 3개 · 연출 메모<\/summary>/);
  assert.equal((html.match(/class="cut-more"/g) || []).length, 1, '짧은 대본만 있는 컷은 더 보기가 없다');
  // 전체 대본·근거·설명글·고정 댓글·레퍼런스는 접히고, 접힌 줄에 데이터에서 센 숫자가 나온다
  assert.match(html, /<details class="fold" id="sec-script"><summary>전체 대본 보기 <span class="meta">— 컷 대본 2개를 이은 글\(음성에 그대로 넣는 글\) · 한글 123자 · 영어 소리 3번\(서로 다른 문장 2개\)<\/span>/);
  assert.match(html, /근거 펼치기 <span class="meta">— 왜 눌렸나 1개<\/span>/);
  assert.match(html, /설명글 보기 <span class="meta">— 2줄 · 8자<\/span>/);
  assert.match(html, /고정 댓글 보기 <span class="meta">— 3줄 · 6자<\/span>/);
  assert.match(html, /<details class="fold" id="sec-refs"><summary>🎬 융합한 명작 레퍼런스 \(다중 벤치마킹\) <span class="meta">— 1편 · 적용한 곳 2군데<\/span>/);
  // 휴대폰 폭에서 긴 주소가 화면 밖으로 밀지 않는다
  assert.match(html, /\.pkg\{[^}]*overflow-wrap:anywhere/);
});

test('200px 미리보기 잠금(2026-11-29 EP38 실수 승격): 파일이 없거나 썸네일 시안보다 오래되었으면 승인을 막는다', async () => {
  const {preview200Problems, validateSheet} = await import('../transform-sheet.mjs');
  const s = {
    schemaVersion: 4,
    episodeId: 'ep99-preview-freshness',
    format: 'LONGFORM',
    rows: [
      {key: 'thumbnail', ours: {images: ['images/ep99/thumb-A.jpg', 'images/ep99/thumb-B.jpg'], preview200: 'images/ep99/raw/thumb-check-200px.jpg'}},
    ],
  };
  // 파일이 없으면 차단
  assert.ok(preview200Problems(s, {imageExists: (rel) => !rel.includes('thumb-check-200px')}).some((p) => p.includes('200px 미리보기 파일이 없다')));
  // 미리보기가 시안보다 오래되었으면 차단
  const staleMtime = (rel) => (rel.includes('thumb-check-200px') ? 1000 : 10000);
  const stale = preview200Problems(s, {imageExists: () => true, imageMtime: staleMtime});
  assert.equal(stale.length, 2);
  assert.ok(stale[0].includes('오래된 파일이다'));
  // validateSheet를 통해서도 차단된다
  assert.ok(validateSheet(s, {imageExists: () => true, imageMtime: staleMtime}).some((p) => p.includes('오래된 파일이다')));
  // 미리보기가 시안과 같거나 최신이면 통과
  const freshMtime = (rel) => (rel.includes('thumb-check-200px') ? 12000 : 10000);
  assert.deepEqual(preview200Problems(s, {imageExists: () => true, imageMtime: freshMtime}), []);
  // 잠금 전 예외 시트(EP37)는 mtime 오래됨으로 막지 않는다
  const legacy = {...s, episodeId: 'ep37-listen-frozen-questions'};
  assert.deepEqual(preview200Problems(legacy, {imageExists: () => true, imageMtime: staleMtime}), []);
});

test('caseBiasWarnings + extractTopicEnglishWords + topicOverlapWarnings: 사례 반복 및 기출 영어 단어 중복 시 비차단 경고를 낸다', async () => {
  const {caseBiasWarnings, extractTopicEnglishWords, topicOverlapWarnings} = await import('../transform-sheet.mjs');

  assert.deepEqual(extractTopicEnglishWords('초콜릿 chocolate vs water #shorts English'), ['chocolate', 'water']);

  const prev1 = {episodeId: 'ep38', createdAt: '2026-11-28T00:00:00Z', topic: '긴 단어 박자', rows: [{key: 'thumbnail', craft: [{source: 'case:snl-tutor-clip'}]}]};
  const prev2 = {episodeId: 'ep39', createdAt: '2026-11-29T00:00:00Z', topic: '해피 뉴 이어 year vs ear', rows: [{key: 'thumbnail', craft: [{source: 'case:snl-tutor-clip'}]}]};
  const cur = {
    episodeId: 'ep40',
    createdAt: '2026-11-30T00:00:00Z',
    topic: '초콜릿 가운데 소리 chocolate · water',
    rows: [
      {key: 'title', ours: {titles: ['영국인은 chocolate 어떻게 읽을까?']}},
      {key: 'thumbnail', craft: [{source: 'case:snl-tutor-clip'}]},
    ],
  };

  const cWarn = caseBiasWarnings(cur, [prev1, prev2, cur]);
  assert.equal(cWarn.length, 1);
  assert.equal(cWarn[0].caseId, 'snl-tutor-clip');

  const historyEntries = [{episodeSlug: 'ep30-shorts-chocolate', episodeLabel: 'EP30', topic: '초콜릿 가운데 소리 chocolate', producedAt: '2026-11-18'}];
  const tWarn = topicOverlapWarnings(cur, {historyEntries, sheets: [prev1, prev2, cur]});
  assert.ok(tWarn.some((w) => w.word === 'chocolate' && w.hits.includes('EP30')));
});

// 2026-12-06 대표님(성적 장부 2묶음): 8줄로 못 담는 재료(말투·길이·공개 시각)가 비면 승인은 막지 않고 경고만.
test('ledgerIngredientWarnings: 12/06 이후 시트에서 재료 칸이 비면 경고, 승인 차단에는 넣지 않는다', async () => {
  const {ledgerIngredientWarnings, classifySheetProblems} = await import('../transform-sheet.mjs');
  assert.deepEqual(ledgerIngredientWarnings({createdAt: '2026-12-05T10:00:00+09:00'}), [], '12/06 전 시트는 보지 않는다');
  const w = ledgerIngredientWarnings({createdAt: '2026-12-06T10:00:00+09:00', ingredients: {narrationTone: '차분한 설명'}});
  assert.equal(w.length, 1);
  assert.match(w[0], /목표 길이와 이유 \/ 공개 요일·시각과 이유/);
  assert.doesNotMatch(w[0], /나레이션 말투/);
  assert.deepEqual(ledgerIngredientWarnings({createdAt: '2026-12-07', ingredients: {narrationTone: 'a', targetLength: '40초, 이유', publishSlot: '화 20:00, 이유'}}), []);
  const r = classifySheetProblems({createdAt: '2026-12-07', schemaVersion: 4});
  assert.ok(r.warnings.some((m) => m.startsWith('성적 장부 재료 칸이 비었다')), '경고로 보인다');
  assert.ok(!r.blockers.some((m) => m.startsWith('성적 장부 재료 칸이 비었다')), '승인은 막지 않는다');
});

test('④ 디자인 재료 서랍 고리(designDrawerRefProblems): 12/07 이후 시트에서 화면·첫 장면·흐름 줄이 비면 막고, 서랍 번호 또는 이유를 적으면 통과한다', async () => {
  const {designDrawerRefProblems, DRAWER_REF_SINCE} = await import('../transform-sheet.mjs');
  assert.equal(DRAWER_REF_SINCE, '2026-12-07');
  const rows = [
    {key: 'visual'},
    {key: 'opening'},
    {key: 'flow'},
  ];
  // 12/06 이전 시트는 면제
  assert.deepEqual(designDrawerRefProblems({createdAt: '2026-12-06T23:59:00+09:00', rows}), []);

  // 12/07 이후 시트에서 비어 있으면 3건 차단
  const bad = designDrawerRefProblems({createdAt: '2026-12-07T01:00:00+09:00', rows});
  assert.equal(bad.length, 3);
  assert.match(bad[0], /화면 연출: 디자인 재료 서랍 항목 번호/);

  // 서랍 ID 또는 맞는 것 없음 이유를 적으면 통과
  const good = designDrawerRefProblems({
    createdAt: '2026-12-07T01:00:00+09:00',
    rows: [
      {key: 'visual', drawerRef: 'dd-20261206-1'},
      {key: 'opening', drawerNoneReason: '자체 실측 화면으로 구성'},
      {key: 'flow', drawerRef: {none: true, reason: '기존 문답 흐름 유지'}},
    ],
  }, {knownDrawerIds: new Set(['dd-20261206-1'])});
  assert.deepEqual(good, []);

  // 서랍에 없는 ID를 적으면 차단
  const missing = designDrawerRefProblems({
    createdAt: '2026-12-07T01:00:00+09:00',
    rows: [{key: 'visual', drawerRef: 'dd-20261206-99'}],
  }, {knownDrawerIds: new Set(['dd-20261206-1'])});
  assert.match(missing[0], /없는 항목\(dd-20261206-99\)/);
});

test('④-2 지식서랍 묶음 4(4-2): 단계 불일치·직전3편 중복·보류·이유 누락 차단 + 5초 확인 렌더링', async () => {
  const {designDrawerRefProblems} = await import('../transform-sheet.mjs');
  const {renderTransformSheetPage} = await import('../outlier-report-view.mjs');
  const drawer = {
    items: [
      {id: 'dd-20261207-1', status: 'ready', targetStages: ['Y3'], categories: ['색']},
      {id: 'dd-20261207-2', status: 'ready', targetStages: ['B2'], categories: ['강의·노하우']},
      {id: 'dd-20261207-3', status: 'hold', targetStages: ['Y3'], categories: ['모션그래픽']},
      {id: 'dd-20261207-4', status: 'ready', targetStages: ['Y3'], categories: ['자막 모양']},
    ],
  };
  const allSheets = [
    {episodeId: 'ep36', createdAt: '2026-12-05', rows: [{key: 'visual', drawerRef: {id: 'dd-20261207-4', whereWhy: '직전 편 사용'}}]},
  ];
  const badSheet = {
    episodeId: 'ep38',
    createdAt: '2026-12-07T02:00:00+09:00',
    rows: [
      {key: 'visual', drawerRef: {id: 'dd-20261207-2', whereWhy: '블로그용 카드 오용'}},
      {key: 'opening', drawerRef: {id: 'dd-20261207-4', whereWhy: '직전 편과 중복'}},
      {key: 'flow', drawerRef: 'dd-20261207-3'},
    ],
  };
  const problems = designDrawerRefProblems(badSheet, {drawer, allSheets});
  assert.ok(problems.some((p) => /단계 불일치/.test(p)));
  assert.ok(problems.some((p) => /중복 배제/.test(p)));
  assert.ok(problems.some((p) => /보류\(hold\)/.test(p)));

  const okSheet = {
    episodeId: 'ep38',
    sourceVideoId: 'vid-ep38',
    topic: '테스트 주제',
    status: 'draft',
    createdAt: '2026-12-07T02:00:00+09:00',
    rows: [
      {key: 'visual', drawerRef: {id: 'dd-20261207-1', whereWhy: '첫 3초 노란 키워드 대비'}, competitor: {text: 'a'}, ours: {text: 'b'}, why: 'w'},
      {key: 'opening', drawerNoneReason: '질문 1문장 직입 구성', competitor: {text: 'a'}, ours: {text: 'b'}, why: 'w'},
      {key: 'flow', drawerNoneReason: '기존 설명 호흡 유지', competitor: {text: 'a'}, ours: {text: 'b'}, why: 'w'},
    ],
  };
  assert.deepEqual(designDrawerRefProblems(okSheet, {drawer, allSheets}), []);
  const html = renderTransformSheetPage(okSheet, null, []);
  assert.match(html, /지식서랍 5초 확인/);
  assert.match(html, /첫 3초 노란 키워드 대비/);
});

test('편 폴더 build-sheet.mjs가 이전 시트의 승인 칸을 옮기면 승인 지문(approvedFingerprint)도 옮긴다 — 빠지면 승인 뒤 시트를 다시 만들 때 음성·패키지 단계가 "승인 무효"로 막힌다(2026-12-16 EP44 검사)', async () => {
  const {readdirSync, readFileSync, existsSync} = await import('node:fs');
  const root = new URL('../../videos/', import.meta.url);
  let checked = 0;
  for (const d of readdirSync(root)) {
    const f = new URL(`${d}/scripts/build-sheet.mjs`, root);
    if (!existsSync(f)) continue;
    for (const m of readFileSync(f, 'utf8').matchAll(/\[[^\]]*'approvedAt'[^\]]*\]/g)) {
      checked += 1;
      assert.match(m[0], /'approvedFingerprint'/, `videos/${d}/scripts/build-sheet.mjs 승인 칸 목록에 approvedFingerprint가 없음: ${m[0]}`);
    }
  }
  assert.ok(checked >= 7, `검사한 승인 칸 목록 ${checked}개(7개 이상이어야 함)`);
});

test('12/17 브랜드 1안 다이어트(BENCHMARK_DIET_SINCE): 12/17 이후 시트는 서랍·사례집이 선택이고, 12/16 이전 시트·적힌 오기는 그대로 막는다', async () => {
  const {BENCHMARK_DIET_SINCE, designDrawerRefProblems, craftProblems} = await import('../transform-sheet.mjs');
  assert.equal(BENCHMARK_DIET_SINCE, '2026-12-17');

  const drawer = {
    items: [
      {id: 'dd-20261207-1', status: 'active', stages: ['Y3'], tags: {stage: 'Y3'}},
      {id: 'dd-20261207-hold', status: 'hold', stages: ['Y3']},
    ],
  };
  const emptyDrawerRows = [
    {key: 'visual', competitor: {text: 'a'}, ours: {text: 'b'}, why: 'w'},
    {key: 'opening', competitor: {text: 'a'}, ours: {text: 'b'}, why: 'w'},
    {key: 'flow', competitor: {text: 'a'}, ours: {text: 'b'}, why: 'w'},
  ];

  // 12/17 시트: 서랍 번호 없어도 통과 (knownDrawerIds, drawer 전달 모두)
  const dietEmptyDrawer = {episodeId: 'ep-new', createdAt: '2026-12-17T00:00:00Z', rows: emptyDrawerRows};
  assert.deepEqual(designDrawerRefProblems(dietEmptyDrawer, {knownDrawerIds: new Set(['dd-20261207-1'])}), []);
  assert.deepEqual(designDrawerRefProblems(dietEmptyDrawer, {drawer, allSheets: []}), []);

  // 12/17 시트: 서랍 번호를 적었는데 틀렸으면 여전히 막힘
  const dietBadDrawer = {
    episodeId: 'ep-new',
    createdAt: '2026-12-17T00:00:00Z',
    rows: [
      {key: 'visual', drawerRef: 'dd-missing'},
      {key: 'opening', drawerRef: {id: 'dd-20261207-hold', whereWhy: '보류 항목'}},
      {key: 'flow'},
    ],
  };
  assert.ok(designDrawerRefProblems(dietBadDrawer, {knownDrawerIds: new Set(['dd-20261207-1'])}).some((p) => p.includes('dd-missing')));
  assert.ok(designDrawerRefProblems(dietBadDrawer, {drawer, allSheets: []}).some((p) => /보류\(hold\)/.test(p)));

  // 12/16 시트: 서랍 번호 없으면 지금처럼 막힘
  const preDietDrawer = {episodeId: 'ep-old', createdAt: '2026-12-16T23:59:59Z', rows: emptyDrawerRows};
  assert.equal(designDrawerRefProblems(preDietDrawer, {drawer, allSheets: []}).length, 3);

  // craftProblems: 12/17 이후는 제작 자료만 있어도 통과, case: 없는 12/16 이전은 계속 막힘
  const makeCraftSheet = (createdAt, sources) => ({
    schemaVersion: 4,
    createdAt,
    rows: [
      {
        key: 'title',
        ours: {titles: ['제목1']},
        pairing: [{title: 'title:1', thumb: 'thumb:A', thumbDoes: '장면', titleDoes: '질문'}],
      },
      {
        key: 'thumbnail',
        ours: {images: ['images/EP-T/thumb-A.jpg']},
        craft: sources.map((source) => ({source, took: '적용 내용', appliedTo: ['thumb:A']})),
        eyeOrder: [{candidate: 'thumb:A', first: '글자', second: '그림', shrink: '배경'}],
      },
    ],
  });
  const known = new Set(['c1']);
  assert.deepEqual(craftProblems(makeCraftSheet('2026-12-17', ['knowledge/brand-persona.md#4절']), {knownCaseIds: known}), []);
  assert.ok(craftProblems(makeCraftSheet('2026-12-17', ['knowledge/brand-persona.md#4절', 'case:missing']), {knownCaseIds: known}).some((p) => p.includes('case:missing가 사례집에 없다')));
  assert.ok(craftProblems(makeCraftSheet('2026-12-17', ['click-ref:other']), {knownCaseIds: known}).some((p) => p.includes('제작 자료')));
  assert.ok(craftProblems(makeCraftSheet('2026-12-16', ['knowledge/brand-persona.md#4절']), {knownCaseIds: known}).some((p) => p.includes('사례집 사례(case:…)가 하나도 없다')));
});

test('2026-12-18 이후 v4 시트 pairing 검사는 형식별 필수 칸이 비면 차단(blockers)하고 12/18 이전 시트는 건드리지 않는다', () => {
  // 12/17 이전 v4 시트: pairing 없어도 통과
  const pre = {schemaVersion: 4, format: 'SHORTS', createdAt: '2026-12-17T23:59:59Z'};
  assert.deepEqual(pairingProblems(pre), []);

  // 12/18 이후 v4 쇼츠 시트: pairing 없음 → blockers에 들어감
  const noPair = {schemaVersion: 4, format: 'SHORTS', createdAt: '2026-12-18T00:00:00Z'};
  assert.ok(pairingProblems(noPair).some((p) => p.startsWith('롱폼·쇼츠 짝(pairing): ')));
  assert.ok(classifySheetProblems(noPair).blockers.some((p) => p.startsWith('롱폼·쇼츠 짝(pairing): ')));

  // none + noneReason
  assert.ok(pairingProblems({...noPair, pairing: {none: true}}).length > 0);
  assert.deepEqual(pairingProblems({...noPair, pairing: {none: true, noneReason: '단독 개념 실험'}}), []);

  // SHORTS: longform + openLoop
  assert.ok(pairingProblems({...noPair, pairing: {longform: 'L3600000001'}}).length > 0);
  assert.deepEqual(
    pairingProblems({...noPair, pairing: {longform: 'ep36-everyday-words-unheard', openLoop: '마지막 예외는 본편에서'}}),
    [],
  );

  // LONGFORM: bridge + (shorts 2~3 또는 promotedFrom 3~4)
  const longBase = {schemaVersion: 4, format: 'LONGFORM', createdAt: '2026-12-18T09:00:00Z'};
  assert.ok(pairingProblems({...longBase, pairing: {bridge: '질문 다리', shorts: [{topic: '주제1', openLoop: '고리1'}]}}).length > 0);
  assert.ok(pairingProblems({...longBase, pairing: {bridge: '질문 다리', promotedFrom: ['S1234567890', 'S1234567891']}}).length > 0);
  assert.ok(pairingProblems({...longBase, pairing: {bridge: '질문 다리', promotedFrom: ['bad', 'S1234567890', 'S1234567891']}}).length > 0);
  assert.deepEqual(
    pairingProblems({
      ...longBase,
      pairing: {
        bridge: '왜 원어민은 t를 삼키는지 3단어로 푼다',
        shorts: [
          {topic: 'mountain', openLoop: '왜 중간 n 앞 t가 사라질까?'},
          {topic: 'button', openLoop: '혀가 입천장에 붙고 끝나는 이유'},
        ],
      },
    }),
    [],
  );
  assert.deepEqual(
    pairingProblems({
      ...longBase,
      pairing: {
        bridge: '인기 퀴즈 쇼츠 3편을 한 원리로 잇는다',
        promotedFrom: ['S1234567890', 'S1234567891', 'S1234567892'],
      },
    }),
    [],
  );
});

test('컷 계획 원리 동사·연속 반복 검사: EP37 실측 5구간 일치, 옛 시트 무경고, 12/17+ 비차단 경고 및 cuts.mjs 지원', async () => {
  const {mkdtempSync, readFileSync, rmSync, writeFileSync} = await import('node:fs');
  const {tmpdir} = await import('node:os');
  const {join} = await import('node:path');
  const {renderTransformSheetPage} = await import('../outlier-report-view.mjs');

  // 1) EP37 실측 시험: 실제 시트 cutPlan에서 question-ear-first 3컷+ 연속 5구간([5, 6, 5, 6, 6]) 정확 일치
  const ep37Path = new URL('../../data/youtube/transform-sheets/ep37-listen-frozen-questions.json', import.meta.url);
  const ep37 = JSON.parse(readFileSync(ep37Path, 'utf8'));
  const ep37Plan = ep37.rows.find((r) => r.key === 'visual').ours.cutPlan;
  const ep37Variety = analyzeCutPlanVariety(ep37Plan, {checkVerb: false});
  assert.equal(ep37Variety.templateRuns.length, 5);
  assert.deepEqual(ep37Variety.templateRuns.map((r) => r.count), [5, 6, 5, 6, 6]);

  // 2) 옛 시트 무경고 시험: 2026-11-25 EP37 및 2026-12-16 시트는 cutPlanVarietyWarnings·classifySheetProblems 변화 0건
  assert.deepEqual(cutPlanVarietyWarnings(ep37), []);
  const ep37Classified = classifySheetProblems(ep37, {imageExists: () => true});
  assert.equal(ep37Classified.warnings.some((w) => w.includes('화면 연출')), false);

  const makeV4Sheet = (createdAt, cuts) => ({
    schemaVersion: 4,
    episodeId: 'ep99-motion-verb-test',
    createdAt,
    status: 'draft',
    format: 'SHORTS',
    topic: '원리 동사 연속 경고 시험',
    ingredients: {narrationTone: '차분한 동반자', targetLength: '22초', publishSlot: '금 19:00'},
    blindReview: {
      reviewedAt: createdAt,
      reviewerModel: 'Test',
      reviewContext: '분리 문맥',
      checks: {
        mobileTitleOk: true, thumbOneSecOk: true, synergyOk: true, openingOneMinOk: true,
        antiSlopVoiceOk: true, midVisualLearningOk: true, thumbCraftOk: true,
      },
      findings: ['이상 없음'],
      verdict: 'pass',
    },
    selfCritique: {antiTemplate: '원리 동사 선설계', evolutionFromPrev: '동사별 장면 분화', fusionCheck: '훅 결합'},
    references: [{videoId: 'REFAAAAAAAA', role: '훅', what: '첫 3초 질문', reason: '호기심', evidence: '표본 1', appliedTo: ['cut:0']}],
    testVariables: [{variable: '원리 동사', hypothesis: '가설', measure: '유지율'}],
    glossary: [],
    rows: [
      {
        key: 'title', origin: 'ours', originReason: '자체', ours: {text: '제목', titles: ['제목 하나']}, why: '이유',
        clickWhy: [{source: 'REFAAAAAAAA', sourceText: '원문', mechanism: '이유', appliedTo: ['title:1']}],
        pairing: [{title: 'title:1', thumb: 'thumb:A', thumbDoes: '장면', titleDoes: '질문'}],
      },
      {
        key: 'thumbnail', origin: 'ours', originReason: '자체', ours: {text: '썸네일', images: ['images/ep99/thumb-A.jpg']}, why: '이유',
        clickWhy: [{source: 'REFAAAAAAAA', sourceText: '원문', mechanism: '이유', appliedTo: ['thumb:A']}],
        craft: [{source: 'knowledge/brand-persona.md#4절', took: '브라운 선화', appliedTo: ['thumb:A']}],
        eyeOrder: [{candidate: 'thumb:A', first: '선화', second: '글자', shrink: '배경'}],
      },
      {key: 'opening', origin: 'ours', originReason: '자체', ours: {text: '오프닝'}, why: '이유'},
      {key: 'flow', origin: 'ours', originReason: '자체', ours: {text: '흐름'}, why: '이유'},
      {
        key: 'visual', origin: 'ours', originReason: '자체', why: '이유',
        ours: {
          text: '화면',
          cutPlan: {durationSeconds: 22, hook: ['제목'], hookWhy: '첫 훅', cuts},
        },
      },
      {key: 'reaction', origin: 'ours', originReason: '자체', ours: {text: '반응'}, why: '이유'},
      {key: 'ending', origin: 'ours', originReason: '자체', ours: {text: '끝'}, why: '이유'},
      {
        key: 'package', origin: 'ours', originReason: '자체', why: '이유',
        ours: {
          description: '설명',
          tags: ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8'],
          tagCheck: ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8'].map((tag) => ({tag, verdict: '맞음'})),
          pinnedComment: '댓글',
        },
      },
    ],
  });

  const times = [0, 3, 5, 11, 13, 18];
  const baseCuts = (items) => items.map((it, i) => ({
    t: times[i],
    image: `images/ep99/cuts/cut-0${i}.jpg`,
    motion: '부드럽게 등장',
    narration: '짧은 설명',
    bottom: {subtitle: '자막'},
    ...it,
  }));

  const old16 = makeV4Sheet('2026-12-16', baseCuts([
    {template: 'same-tpl'}, {template: 'same-tpl'}, {template: 'same-tpl'}, {template: 'same-tpl'},
  ]));
  assert.deepEqual(cutPlanVarietyWarnings(old16), []);
  assert.deepEqual(classifySheetProblems(old16, {imageExists: () => true}).warnings, []);

  // 3-① 틀만 3컷 연속(동사 다름) → 틀 경고 1건·동사 경고 0건·blockers 0건
  const sameTpl = makeV4Sheet('2026-12-17', baseCuts([
    {verb: '부딪히다', silentVisual: '사과 충돌', template: 'card'},
    {verb: '줄이다', silentVisual: '글자 작아짐', template: 'card'},
    {verb: '굴리다', silentVisual: '혀 굴림', template: 'card'},
    {verb: '잇다', silentVisual: '두 단어 연결', template: 'split'},
  ]));
  const resTpl = classifySheetProblems(sameTpl, {imageExists: () => true});
  assert.equal(resTpl.blockers.length, 0);
  assert.equal(resTpl.warnings.length, 1);
  assert.ok(resTpl.warnings[0].includes('같은 틀("card")') && resTpl.warnings[0].includes('3컷 연속'));

  // 3-② 동사만 3컷 연속(틀 다름) → 동사 경고 1건·틀 경고 0건·blockers 0건
  const sameVerb = makeV4Sheet('2026-12-17', baseCuts([
    {verb: '  삼켜  없애다 ', silentVisual: '첫 장면', template: 't1'},
    {verb: '삼켜 없애다', silentVisual: '둘째 장면', template: 't2'},
    {verb: '삼켜 없애다', silentVisual: '셋째 장면', template: 't3'},
    {verb: '튀기다', silentVisual: '넷째 장면', template: 't4'},
  ]));
  const resVerb = classifySheetProblems(sameVerb, {imageExists: () => true});
  assert.equal(resVerb.blockers.length, 0);
  assert.equal(resVerb.warnings.length, 1);
  assert.ok(resVerb.warnings[0].includes('같은 원리 동사("삼켜 없애다")') && resVerb.warnings[0].includes('3컷 연속'));

  // 3-③ 2컷 연속 → 경고 0건
  const twoRun = makeV4Sheet('2026-12-17', baseCuts([
    {verb: '묻다', silentVisual: '물음표', template: 'a'},
    {verb: '묻다', silentVisual: '느낌표', template: 'a'},
    {verb: '풀다', silentVisual: '해설', template: 'b'},
    {verb: '닫다', silentVisual: '정리', template: 'c'},
  ]));
  assert.deepEqual(cutPlanVarietyWarnings(twoRun), []);

  // 3-④ verb·silentVisual 빈 컷 → 비차단 경고·blockers 0건
  const missingVerb = makeV4Sheet('2026-12-17', baseCuts([
    {template: 'a'},
    {verb: '보여주다', silentVisual: '장면 2', template: 'b'},
    {verb: '비교하다', template: 'c'},
    {verb: '정리하다', silentVisual: '장면 4', template: 'd'},
  ]));
  const resMissing = classifySheetProblems(missingVerb, {imageExists: () => true});
  assert.equal(resMissing.blockers.length, 0);
  assert.equal(resMissing.warnings.length, 2);
  assert.ok(resMissing.warnings.some((w) => w.includes('원리 동사(verb)') && w.includes('1개')));
  assert.ok(resMissing.warnings.some((w) => w.includes('소리 끄고 보이는 장면(silentVisual)') && w.includes('2개')));

  // 3-⑤ 모두 채우고 반복 없음 → 경고 0건
  const cleanNew = makeV4Sheet('2026-12-17', baseCuts([
    {verb: '부딪히다', silentVisual: '질문 장면', template: 'a'},
    {verb: '비틀다', silentVisual: '반전 장면', template: 'b'},
    {verb: '쪼개다', silentVisual: '음절 분해', template: 'c'},
    {verb: '이어주다', silentVisual: '연결 선', template: 'd'},
  ]));
  assert.deepEqual(classifySheetProblems(cleanNew, {imageExists: () => true}), {blockers: [], warnings: [], all: []});

  // 3-⑥ renderTransformSheetPage가 verb·silentVisual을 이스케이프해 표시하고, 없는 옛 시트엔 라벨을 안 붙임
  const escapedSheet = makeV4Sheet('2026-12-17', baseCuts([
    {verb: '<밀어내다>', silentVisual: '<b>무음</b> 그림', template: 'a'},
  ]));
  const newHtml = renderTransformSheetPage(escapedSheet, null, []);
  assert.ok(newHtml.includes('<b>원리 동사:</b> &lt;밀어내다&gt;'));
  assert.ok(newHtml.includes('<b>무음 장면:</b> &lt;b&gt;무음&lt;/b&gt; 그림'));
  const oldHtml = renderTransformSheetPage(old16, null, []);
  assert.ok(!oldHtml.includes('원리 동사:') && !oldHtml.includes('무음 장면:'));

  // 4) 쇼츠 컷 파일(cuts.mjs) 시험: RAW 및 buildCuts() 모두 검사
  const tmpDir = mkdtempSync(join(tmpdir(), 'cuts-variety-'));
  try {
    const rawFile = join(tmpDir, 'cuts-raw.mjs');
    writeFileSync(rawFile, `export const RAW = [
      { t: 0, template: 'word-object', verb: '보여주다', silentVisual: '우유' },
      { t: 3, template: 'word-object', silentVisual: '필름' },
      { t: 6, template: 'word-object', verb: '가리키다', silentVisual: '상자' },
    ];`);
    const rawRes = await checkCutsFileVariety(rawFile);
    assert.equal(rawRes.cutCount, 3);
    assert.equal(rawRes.templateRuns.length, 1);
    assert.equal(rawRes.templateRuns[0].value, 'word-object');
    assert.deepEqual(rawRes.missingVerbIndices, [1]);

    const buildFile = join(tmpDir, 'cuts-build.mjs');
    writeFileSync(buildFile, `export function buildCuts() {
      return {
        duration: 12,
        cuts: [
          { t: 0, template: 't1', verb: '반복동사', silentVisual: '장면1' },
          { t: 4, template: 't2', verb: '반복동사', silentVisual: '장면2' },
          { t: 8, template: 't3', verb: '반복동사', silentVisual: '장면3' },
        ],
      };
    }`);
    const buildRes = await checkCutsFileVariety(buildFile);
    assert.equal(buildRes.cutCount, 3);
    assert.equal(buildRes.verbRuns.length, 1);
    assert.equal(buildRes.verbRuns[0].value, '반복동사');
    assert.equal(buildRes.missingSilentVisualIndices.length, 0);

    // 4-① RAW에 verb·silentVisual이 있는데 buildCuts()가 떨어뜨리는 경우 감지(bug-20261219-6)
    const dropFile = join(tmpDir, 'cuts-drop.mjs');
    writeFileSync(dropFile, `export const RAW = [
      { t: 0, template: 't1', verb: '보여주다', silentVisual: '장면1' },
      { t: 4, template: 't2', verb: '가르다', silentVisual: '장면2' },
    ];
    export function buildCuts() {
      return RAW.map(({t, template}) => ({t, template}));
    }`);
    const dropRes = await checkCutsFileVariety(dropFile);
    assert.deepEqual(dropRes.droppedVerbIndices, [0, 1]);
    assert.deepEqual(dropRes.droppedSilentVisualIndices, [0, 1]);
    assert.ok(dropRes.warnings.some((w) => w.includes('buildCuts()') && w.includes('원리 동사(verb) 2개')));
    assert.ok(dropRes.warnings.some((w) => w.includes('buildCuts()') && w.includes('무음 장면(silentVisual) 2개')));

    // 4-② buildCuts()가 verb·silentVisual을 그대로 넘기는 경우 누락·경고 0건
    const keepFile = join(tmpDir, 'cuts-keep.mjs');
    writeFileSync(keepFile, `export const RAW = [
      { t: 0, template: 't1', verb: '보여주다', silentVisual: '장면1' },
      { t: 4, template: 't2', verb: '가르다', silentVisual: '장면2' },
    ];
    export function buildCuts() {
      return {duration: 8, cuts: RAW.map((r) => ({...r}))};
    }`);
    const keepRes = await checkCutsFileVariety(keepFile);
    assert.deepEqual(keepRes.droppedVerbIndices, []);
    assert.deepEqual(keepRes.droppedSilentVisualIndices, []);
    assert.deepEqual(keepRes.warnings, []);
  } finally {
    rmSync(tmpDir, {recursive: true, force: true});
  }
});

test('가 방식 그림 콘티(묶음 3-2): 기존 15편 무변경, 12/18+ 필수 차단, 칸 수·설명 단일 원본 일치, 비차단 경고 및 승인 화면 배치', async () => {
  const {readdirSync, readFileSync} = await import('node:fs');
  const {join} = await import('node:path');
  const {fileURLToPath} = await import('node:url');
  const {renderTransformSheetPage} = await import('../outlier-report-view.mjs');

  assert.equal(STORYBOARD_SINCE, '2026-12-18');
  assert.equal(STORYBOARD_METHOD, 'grid-a');

  // ① 기존 실제 시트 15편(2026-12-16 이전) 전부 storyboardProblems 0건 · storyboardWarnings 0건
  const sheetsDirPath = fileURLToPath(new URL('../../data/youtube/transform-sheets/', import.meta.url));
  const realFiles = readdirSync(sheetsDirPath).filter((f) => f.endsWith('.json'));
  assert.ok(realFiles.length >= 15);
  for (const f of realFiles) {
    const realSheet = JSON.parse(readFileSync(join(sheetsDirPath, f), 'utf8'));
    if (String(realSheet?.createdAt || '').slice(0, 10) <= '2026-12-16') {
      assert.deepEqual(storyboardProblems(realSheet, {imageExists: () => true}), [], `${f} 기존 시트 차단 변화 없음`);
      assert.deepEqual(storyboardWarnings(realSheet), [], `${f} 기존 시트 경고 변화 없음`);
    }
  }

  const makeCuts = (count, extra = () => ({})) => Array.from({length: count}, (_, i) => ({
    t: i * 4 + (i % 2 === 0 ? 0 : 1),
    verb: `동사${i + 1}`,
    silentVisual: `무음 장면 ${i + 1}`,
    template: `tpl-${i + 1}`,
    image: `images/ep99-sb/cuts/cut-${String(i).padStart(2, '0')}.jpg`,
    motion: `움직임 ${i + 1} 설명`,
    narration: '짧은 설명 문장',
    bottom: {subtitle: `자막 ${i + 1}`},
    ...extra(i),
  }));

  const makeSheet = ({createdAt = '2026-12-18', format = 'SHORTS', cuts = makeCuts(4), storyboard} = {}) => ({
    schemaVersion: 4,
    episodeId: 'ep99-storyboard-test',
    createdAt,
    status: 'draft',
    format,
    topic: '가 방식 그림 콘티 단위 시험',
    pairing: format === 'SHORTS'
      ? {longform: 'ep98-longform-pair', openLoop: '롱폼에서 나머지 두 단어를 확인하세요'}
      : {bridge: '쇼츠에서 던진 질문을 여기서 풉니다', shorts: [{topic: '짝1', openLoop: '고리1'}, {topic: '짝2', openLoop: '고리2'}]},
    ingredients: {narrationTone: '차분한 동반자', targetLength: '30초', publishSlot: '금 19:00'},
    blindReview: {
      reviewedAt: createdAt,
      reviewerModel: 'Test',
      reviewContext: '분리 문맥',
      checks: {
        mobileTitleOk: true, thumbOneSecOk: true, synergyOk: true, openingOneMinOk: true,
        antiSlopVoiceOk: true, midVisualLearningOk: true, thumbCraftOk: true,
      },
      findings: ['이상 없음'],
      verdict: 'pass',
    },
    selfCritique: {antiTemplate: '원리 동사 선설계', evolutionFromPrev: '콘티 선확인', fusionCheck: '훅 결합'},
    references: [{videoId: 'REFAAAAAAAA', role: '훅', what: '첫 3초 질문', reason: '호기심', evidence: '표본 1', appliedTo: ['cut:0']}],
    testVariables: [{variable: '그림 콘티', hypothesis: '가설', measure: '유지율'}],
    glossary: [],
    rows: [
      {
        key: 'title', origin: 'ours', originReason: '자체', ours: {text: '제목', titles: ['제목 하나']}, why: '이유',
        clickWhy: [{source: 'REFAAAAAAAA', sourceText: '원문', mechanism: '이유', appliedTo: ['title:1']}],
        pairing: [{title: 'title:1', thumb: 'thumb:A', thumbDoes: '장면', titleDoes: '질문'}],
      },
      {
        key: 'thumbnail', origin: 'ours', originReason: '자체', ours: {text: '썸네일', images: ['images/ep99-sb/thumb-A.jpg']}, why: '이유',
        clickWhy: [{source: 'REFAAAAAAAA', sourceText: '원문', mechanism: '이유', appliedTo: ['thumb:A']}],
        craft: [{source: 'knowledge/brand-persona.md#4절', took: '브라운 선화', appliedTo: ['thumb:A']}],
        eyeOrder: [{candidate: 'thumb:A', first: '선화', second: '글자', shrink: '배경'}],
      },
      {key: 'opening', origin: 'ours', originReason: '자체', ours: {text: '오프닝'}, why: '이유'},
      {key: 'flow', origin: 'ours', originReason: '자체', ours: {text: '흐름'}, why: '이유'},
      {
        key: 'visual', origin: 'ours', originReason: '자체', why: '이유',
        ours: {
          text: '화면',
          cutPlan: {durationSeconds: cuts.length * 5, hook: ['제목'], hookWhy: '첫 훅', cuts},
          ...(storyboard !== undefined ? {storyboard} : {}),
        },
      },
      {key: 'reaction', origin: 'ours', originReason: '자체', ours: {text: '반응'}, why: '이유'},
      {key: 'ending', origin: 'ours', originReason: '자체', ours: {text: '끝'}, why: '이유'},
      {
        key: 'package', origin: 'ours', originReason: '자체', why: '이유',
        ours: {
          description: '설명',
          tags: ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8'],
          tagCheck: ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8'].map((tag) => ({tag, verdict: '맞음'})),
          pinnedComment: '댓글',
        },
      },
    ],
  });

  // ② 2026-12-18 이후 v4 시트 콘티 누락 시 승인 차단, 2026-12-17 이하 미입력 시트 0건
  const missing18 = makeSheet({createdAt: '2026-12-18'});
  assert.ok(storyboardProblems(missing18).some((p) => p.includes('2026-12-18 이후')));
  assert.ok(classifySheetProblems(missing18, {imageExists: () => true}).blockers.some((p) => p.includes('그림 콘티(storyboard)')));
  const missing17 = makeSheet({createdAt: '2026-12-17'});
  assert.deepEqual(storyboardProblems(missing17), []);
  // 작성일을 비우거나·빼거나·다른 꼴로 써도 콘티 잠금이 꺼지지 않는다(12/18 콘티 3-2 검사 지적 1)
  for (const createdAt of [undefined, '', '12/18/2026', '2026.12.18']) {
    const odd = makeSheet({createdAt});
    if (createdAt === undefined) delete odd.createdAt;
    assert.ok(storyboardProblems(odd).some((p) => p.includes('2026-12-18 이후')), `createdAt=${createdAt} 콘티 차단`);
    assert.ok(pairingProblems({...odd, pairing: undefined}).some((p) => p.startsWith('롱폼·쇼츠 짝(pairing): ')), `createdAt=${createdAt} 짝 칸 차단`);
  }

  // ③ buildStoryboardFromCutPlan: 쇼츠 1장(4컷) + 롱폼 2장(2+2컷) 모두 통과
  const shortsCuts = makeCuts(4);
  const shortsSb = buildStoryboardFromCutPlan({cuts: shortsCuts}, [
    {chapter: '전체 (쇼츠 4컷)', image: 'images/ep99-sb/storyboard/sheet-01.jpg', cols: 2, rows: 2},
  ]);
  const shortsValid = makeSheet({format: 'SHORTS', cuts: shortsCuts, storyboard: shortsSb});
  assert.deepEqual(storyboardProblems(shortsValid, {imageExists: () => true}), []);
  assert.deepEqual(classifySheetProblems(shortsValid, {imageExists: () => true}), {blockers: [], warnings: [], all: []});

  const longCuts = makeCuts(4);
  const longSb = buildStoryboardFromCutPlan({cuts: longCuts}, [
    {chapter: '도입', image: 'images/ep99-sb/storyboard/ch-01.jpg', cols: 2, rows: 1, fromCut: 0, toCut: 1},
    {chapter: '1장 · 원리', image: 'images/ep99-sb/storyboard/ch-02.jpg', cols: 2, rows: 1, fromCut: 2, toCut: 3},
  ]);
  const longValid = makeSheet({format: 'LONGFORM', cuts: longCuts, storyboard: longSb});
  assert.deepEqual(storyboardProblems(longValid, {imageExists: () => true}), []);
  assert.deepEqual(classifySheetProblems(longValid, {imageExists: () => true}), {blockers: [], warnings: [], all: []});

  // ④ 콘티 칸 수 ≠ 컷 수 (부족 / 초과) → 승인 차단
  const fewerSb = buildStoryboardFromCutPlan({cuts: shortsCuts}, [
    {chapter: '전체', image: 'images/ep99-sb/storyboard/sheet-01.jpg', fromCut: 0, toCut: 2},
  ]);
  assert.ok(storyboardProblems(makeSheet({cuts: shortsCuts, storyboard: fewerSb}), {imageExists: () => true}).some((p) => p.includes('콘티 칸 수(3칸)가 시트 컷 수(4컷)와 다르다')));
  const extraSb = structuredClone(shortsSb);
  extraSb.sheets[0].panels.push(buildStoryboardPanel(shortsCuts[3], 4));
  assert.ok(storyboardProblems(makeSheet({cuts: shortsCuts, storyboard: extraSb}), {imageExists: () => true}).some((p) => p.includes('콘티 칸 수(5칸)가 시트 컷 수(4컷)와 다르다')));

  // ⑤ panelNo 순서 불일치 · cutIndex 불일치 → 승인 차단
  const badPanelNo = structuredClone(shortsSb);
  badPanelNo.sheets[0].panels[1].panelNo = 9;
  assert.ok(storyboardProblems(makeSheet({cuts: shortsCuts, storyboard: badPanelNo}), {imageExists: () => true}).some((p) => p.includes('칸 번호(panelNo=9)')));
  const badCutIdx = structuredClone(shortsSb);
  badCutIdx.sheets[0].panels[2].cutIndex = 0;
  assert.ok(storyboardProblems(makeSheet({cuts: shortsCuts, storyboard: badCutIdx}), {imageExists: () => true}).some((p) => p.includes('컷 연결(cutIndex=0)')));

  // ⑥ 칸 설명 ≠ 컷 계획 글 (verb · silentVisual · motion 각각 차단, 공백 정규화는 허용)
  const diffVerb = structuredClone(shortsSb);
  diffVerb.sheets[0].panels[0].verb = '다른 동사';
  assert.ok(storyboardProblems(makeSheet({cuts: shortsCuts, storyboard: diffVerb}), {imageExists: () => true}).some((p) => p.includes('1번 칸 원리 동사(verb)가 컷 계획과 다르다')));
  const diffSilent = structuredClone(shortsSb);
  diffSilent.sheets[0].panels[1].silentVisual = '다른 무음 장면';
  assert.ok(storyboardProblems(makeSheet({cuts: shortsCuts, storyboard: diffSilent}), {imageExists: () => true}).some((p) => p.includes('2번 칸 무음 장면(silentVisual)이 컷 계획과 다르다')));
  const diffMotion = structuredClone(shortsSb);
  diffMotion.sheets[0].panels[2].motion = '다른 움직임';
  assert.ok(storyboardProblems(makeSheet({cuts: shortsCuts, storyboard: diffMotion}), {imageExists: () => true}).some((p) => p.includes('3번 칸 움직임(motion)이 컷 계획과 다르다')));
  const wsOnly = structuredClone(shortsSb);
  wsOnly.sheets[0].panels[0].verb = `  ${shortsCuts[0].verb}  `;
  wsOnly.sheets[0].panels[0].motion = `움직임   1\n설명`;
  assert.deepEqual(storyboardProblems(makeSheet({cuts: shortsCuts, storyboard: wsOnly}), {imageExists: () => true}), []);

  // ⑦ method · textInImage · chapter · imageExists 각각 승인 차단
  const badMeta = structuredClone(shortsSb);
  badMeta.method = 'panel-b';
  badMeta.textInImage = true;
  badMeta.sheets[0].chapter = '';
  const metaErrs = storyboardProblems(makeSheet({cuts: shortsCuts, storyboard: badMeta}), {imageExists: () => false});
  assert.ok(metaErrs.some((p) => p.includes("합격 확정된 'grid-a'")));
  assert.ok(metaErrs.some((p) => p.includes('textInImage: false')));
  assert.ok(metaErrs.some((p) => p.includes('구역 이름(chapter)')));
  assert.ok(metaErrs.some((p) => p.includes('이미지 파일이 없다')));

  // ⑧ 비차단 참고 경고: 롱폼 한 장 13칸 초과 / 쇼츠 3장 초과 (blockers 0건)
  const long13Cuts = makeCuts(13);
  const long13Sb = buildStoryboardFromCutPlan({cuts: long13Cuts}, [
    {chapter: '1장 몰아넣기', image: 'images/ep99-sb/storyboard/long-13.jpg', cols: 5, rows: 3},
  ]);
  const long13Res = classifySheetProblems(makeSheet({format: 'LONGFORM', cuts: long13Cuts, storyboard: long13Sb}), {imageExists: () => true});
  assert.equal(long13Res.blockers.length, 0);
  assert.ok(long13Res.warnings.some((w) => w.includes('13칸으로 권장 크기')));

  const shorts3Sheets = buildStoryboardFromCutPlan({cuts: shortsCuts}, [
    {chapter: '1장', image: 'images/ep99-sb/storyboard/s1.jpg', cutIndices: [0]},
    {chapter: '2장', image: 'images/ep99-sb/storyboard/s2.jpg', cutIndices: [1]},
    {chapter: '3장', image: 'images/ep99-sb/storyboard/s3.jpg', cutIndices: [2, 3]},
  ]);
  const shorts3Res = classifySheetProblems(makeSheet({format: 'SHORTS', cuts: shortsCuts, storyboard: shorts3Sheets}), {imageExists: () => true});
  assert.equal(shorts3Res.blockers.length, 0);
  assert.ok(shorts3Res.warnings.some((w) => w.includes('쇼츠 콘티가 3장이다')));

  // ⑨ renderTransformSheetPage: 상단 #sec-approve 안(#sheet-approve-bar 위) 펼침 · 이스케이프 · 정지 카드 접힘 / 옛 시트 무변경
  const escCuts = makeCuts(2, (i) => (i === 0 ? {verb: '<밀어내다>', silentVisual: '<b>무음</b>', motion: '화살표 & 이동', narration: '첫 <대본>'} : {}));
  const escSb = buildStoryboardFromCutPlan({cuts: escCuts}, [
    {chapter: '전체 <테스트>', image: 'images/ep99-sb/storyboard/sheet-01.jpg', cols: 2, rows: 1},
  ]);
  const sbHtml = renderTransformSheetPage(makeSheet({cuts: escCuts, storyboard: escSb}), null, []);
  const approveIdx = sbHtml.indexOf('id="sec-approve"');
  const sbIdx = sbHtml.indexOf('id="sec-storyboard"');
  const approveBarIdx = sbHtml.indexOf('id="sheet-approve-bar"');
  assert.ok(approveIdx >= 0 && sbIdx > approveIdx && sbIdx < approveBarIdx, '그림 콘티는 승인 구역 안 승인 버튼 위에 배치된다');
  assert.match(sbHtml, /\/transform-images\/ep99-storyboard-test\/storyboard\/sheet-01\.jpg/);
  assert.match(sbHtml, /<span class="sb-no">#1<\/span>/);
  assert.ok(sbHtml.includes('&lt;밀어내다&gt;') && !sbHtml.includes('<밀어내다>'));
  assert.ok(sbHtml.includes('&lt;b&gt;무음&lt;/b&gt;'));
  assert.ok(sbHtml.includes('화살표 &amp; 이동'));
  assert.ok(sbHtml.includes('첫 &lt;대본&gt;'));
  assert.match(sbHtml, /id="sec-still-cards"/);

  const oldHtml = renderTransformSheetPage(missing17, null, []);
  assert.ok(!oldHtml.includes('id="sec-storyboard"'));
  assert.ok(!oldHtml.includes('id="sec-still-cards"'));
});
