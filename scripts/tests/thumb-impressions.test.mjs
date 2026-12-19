import assert from 'node:assert/strict';
import {existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {
  DEFAULT_QUESTIONS,
  THUMB_EPISODES_REL,
  THUMB_IMPRESSIONS_REL,
  buildThumbNotesView,
  learningDigest,
  loadHubLongforms,
  pickEpisodeVideos,
  saveImpression,
  saveProposals,
  saveVerdict,
  stableShuffle,
  startEpisode,
} from '../thumb-impressions.mjs';
import {OWNER_WRITE_FILES} from '../owner-write-push.mjs';

// 실제 허브 파일의 칸 이름(format, videoId, title, channelTitle, matchedKeyword, publishedAt, durationSec, stats.viewCount, ratio.outlierRatio)을 그대로 쓴다.
function hubItem(videoId, extra = {}) {
  return {
    videoId,
    format: '롱폼',
    title: `제목 ${videoId}`,
    channelTitle: '시험 채널',
    matchedKeyword: '영어 듣기',
    publishedAt: '2026-10-04T00:00:15Z',
    durationSec: 600,
    stats: {viewCount: 1000, likeCount: 10, commentCount: 1},
    ratio: {ratioStatus: 'ok', outlierRatio: 10},
    ...extra,
  };
}

function makeProject(items) {
  const dir = mkdtempSync(join(tmpdir(), 'thumb-imp-'));
  const itemsDir = join(dir, 'data/youtube/competitor-hub-v2/items');
  mkdirSync(itemsDir, {recursive: true});
  for (const it of items) writeFileSync(join(itemsDir, `${it.videoId}.json`), JSON.stringify(it), 'utf8');
  return dir;
}

const ids = Array.from({length: 12}, (_, i) => `vid${String(i).padStart(8, '0')}`); // 11자
const baseItems = () => ids.map((id, i) => hubItem(id, {stats: {viewCount: 1000 * (i + 1)}, ratio: {ratioStatus: 'ok', outlierRatio: 100 - i * 5}}));

test('길 안내 칸: 화면 자료 파일이 대표님 글 자동 올리기 목록에 있다', () => {
  assert.ok(OWNER_WRITE_FILES.includes(THUMB_IMPRESSIONS_REL));
  assert.equal(DEFAULT_QUESTIONS.length, 4);
});

test('허브 롱폼만 읽고 쇼츠·깨진 파일은 건너뛴다(깨진 개수를 센다)', () => {
  const dir = makeProject([...baseItems().slice(0, 3), hubItem('short000001', {format: '쇼츠'})]);
  writeFileSync(join(dir, 'data/youtube/competitor-hub-v2/items/broken00000.json'), '{깨진', 'utf8');
  try {
    const {videos, brokenCount} = loadHubLongforms(dir);
    assert.equal(videos.length, 3);
    assert.equal(brokenCount, 1);
    assert.ok(!videos.some((v) => v.videoId === 'short000001'));
    assert.equal(videos[0].viewCount, 1000);
    assert.equal(videos[0].ratio, 100);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('배수는 반응을 저장하기 전에는 화면 자료에 키도 없고, 저장 뒤 그 영상에만 생긴다', () => {
  const dir = makeProject(baseItems());
  try {
    const before = buildThumbNotesView(dir);
    assert.ok(!JSON.stringify(before).includes('"ratio"'), '저장 전 화면 자료에 ratio 칸이 있으면 안 된다');
    assert.ok(!JSON.stringify(before).includes('matchedKeyword'));
    assert.equal(before.videos.length, 12);
    assert.deepEqual(before.counts, {total: 12, click: 0, pass: 0, left: 12});
    assert.match(before.videos[0].thumbnail, /^https:\/\/i\.ytimg\.com\/vi\/.{11}\/hqdefault\.jpg$/);

    saveImpression(dir, {videoId: ids[0], reaction: 'click', who: '영어 뉴스로 공부하는 사람'});
    saveImpression(dir, {videoId: ids[1], reaction: 'pass'});
    const after = buildThumbNotesView(dir);
    const withRatio = after.videos.filter((v) => 'ratio' in v);
    assert.deepEqual(withRatio.map((v) => v.videoId).sort(), [ids[0], ids[1]].sort());
    assert.equal(after.videos.find((v) => v.videoId === ids[0]).ratio, 100);
    assert.deepEqual(after.counts, {total: 12, click: 1, pass: 1, left: 10});
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('배수가 없는 영상(보류)은 반응을 저장해도 null이고 숫자를 지어내지 않는다', () => {
  const dir = makeProject([hubItem(ids[0], {ratio: {ratioStatus: 'hold', outlierRatio: null}}), hubItem(ids[1])]);
  try {
    saveImpression(dir, {videoId: ids[0], reaction: 'click'});
    const v = buildThumbNotesView(dir).videos.find((x) => x.videoId === ids[0]);
    assert.equal(v.ratio, null);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('섞인 순서는 늘 같고 배수순·조회순이 아니다', () => {
  const dir = makeProject(baseItems());
  try {
    const a = buildThumbNotesView(dir).videos.map((v) => v.videoId);
    const b = buildThumbNotesView(dir).videos.map((v) => v.videoId);
    assert.deepEqual(a, b);
    assert.notDeepEqual(a, ids, '번호순과 같으면 안 된다');
    assert.notDeepEqual(a, [...ids].reverse(), '배수 내림차순(번호순 반대)과 같으면 안 된다');
    assert.deepEqual(stableShuffle(ids.map((videoId) => ({videoId}))).map((v) => v.videoId), a);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('저장·고침·삭제: 줄바꿈 유지, 600자 제한, 만든 때 보존', () => {
  const dir = makeProject(baseItems());
  try {
    const t1 = new Date('2026-12-19T00:00:00Z');
    const t2 = new Date('2026-12-20T00:00:00Z');
    const first = saveImpression(dir, {videoId: ids[0], reaction: 'click', who: '  첫 줄\r\n둘째 줄  ', free: 'ㅁ'.repeat(700), now: t1});
    assert.equal(first.who, '첫 줄\n둘째 줄');
    assert.equal(first.free.length, 600);
    const second = saveImpression(dir, {videoId: ids[0], reaction: 'click', who: '고침', now: t2});
    assert.equal(second.createdAt, t1.toISOString());
    assert.equal(second.updatedAt, t2.toISOString());
    assert.equal(second.who, '고침');
    const onDisk = JSON.parse(readFileSync(join(dir, THUMB_IMPRESSIONS_REL), 'utf8'));
    assert.equal(onDisk.entries[ids[0]].who, '고침');
    assert.equal(saveImpression(dir, {videoId: ids[0], reaction: ''}), null);
    assert.deepEqual(JSON.parse(readFileSync(join(dir, THUMB_IMPRESSIONS_REL), 'utf8')).entries, {});
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('모아 두지 않은 영상·잘못된 번호·알 수 없는 반응은 거절한다', () => {
  const dir = makeProject(baseItems());
  try {
    assert.throws(() => saveImpression(dir, {videoId: 'zzzzzzzzzzz', reaction: 'click'}), /없는 영상/);
    assert.throws(() => saveImpression(dir, {videoId: 'abc', reaction: 'click'}), /11자/);
    assert.throws(() => saveImpression(dir, {videoId: ids[0], reaction: 'like'}), /반응/);
    assert.throws(() => saveImpression(dir, {videoId: ids[0], reaction: 'click', episodeId: 'nope'}), /편/);
    assert.ok(!existsSync(join(dir, THUMB_IMPRESSIONS_REL)), '거절이면 파일이 생기지 않는다');
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('빈 파일·없는 파일은 오류 없이 빈 화면 자료, 깨진 파일은 알려 준다', () => {
  const dir = makeProject(baseItems().slice(0, 2));
  try {
    assert.equal(buildThumbNotesView(dir).episodes.length, 0);
    mkdirSync(join(dir, 'data/youtube'), {recursive: true});
    writeFileSync(join(dir, THUMB_IMPRESSIONS_REL), '', 'utf8');
    writeFileSync(join(dir, THUMB_EPISODES_REL), '  \n', 'utf8');
    assert.equal(buildThumbNotesView(dir).counts.left, 2);
    writeFileSync(join(dir, THUMB_IMPRESSIONS_REL), '{깨진', 'utf8');
    assert.throws(() => buildThumbNotesView(dir), /깨져/);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('편 고르기: 낱말이 많이 맞는 순·같으면 조회수 순, 덜 터진 편 1편을 마지막에 섞는다', () => {
  const vids = [
    {videoId: 'a0000000001', title: '영어 듣기 쉐도잉', matchedKeyword: '', viewCount: 100, ratio: 50},
    {videoId: 'a0000000002', title: '영어 듣기', matchedKeyword: '', viewCount: 900, ratio: 60},
    {videoId: 'a0000000003', title: '영어', matchedKeyword: '', viewCount: 5000, ratio: 70},
    {videoId: 'a0000000004', title: '영어 듣기 쉐도잉 뉴스', matchedKeyword: '', viewCount: 10, ratio: 80},
    {videoId: 'a0000000005', title: '영어 듣기', matchedKeyword: '', viewCount: 50, ratio: 1.5},
    {videoId: 'a0000000006', title: '요리', matchedKeyword: '', viewCount: 99999, ratio: 1},
  ];
  const kw = ['영어', '듣기', '쉐도잉', '뉴스'];
  const picked = pickEpisodeVideos(vids, {keywords: kw, limit: 3}).map((v) => v.videoId);
  // 점수: 04=4, 01=3, 02=2(900), 05=2(50), 03=1 → 상위 3 = 04,01,02, 덜 터진(05, 1.5배) 1편을 마지막 자리에 섞음
  assert.deepEqual(picked, ['a0000000004', 'a0000000001', 'a0000000005']);
  const all = pickEpisodeVideos(vids, {keywords: kw});
  assert.equal(all.length, 5, '맞는 편이 모자라면 있는 만큼만(요리 제외)');
  assert.ok(!all.some((v) => v.videoId === 'a0000000006'));
});

test('편 열기: 질문 붙임·영상 번호 검사·다시 열어도 AI 안이 남는다', () => {
  const dir = makeProject(baseItems());
  try {
    assert.throws(() => startEpisode(dir, {id: 'EP 1', topic: '주제'}), /영문 소문자/);
    assert.throws(() => startEpisode(dir, {id: 'ep-1', topic: ''}), /주제/);
    assert.throws(() => startEpisode(dir, {id: 'ep-1', topic: '주제', videoIds: ['zzzzzzzzzzz']}), /없는 번호/);
    const ep = startEpisode(dir, {id: 'ep-1', topic: '영어 듣기', keywords: ['영어'], questions: ['왜 눌렀나요?']});
    assert.equal(ep.videoIds.length, 9);
    assert.equal(ep.questions.length, 1);
    assert.equal(ep.questions[0].text, '왜 눌렀나요?');
    saveImpression(dir, {videoId: ep.videoIds[0], reaction: 'click', who: '직장인 시청자', episodeId: 'ep-1', aiAnswers: {[ep.questions[0].id]: '제목이 궁금해서'}});
    saveProposals(dir, {episodeId: 'ep-1', proposals: [{id: 'p1', copy: '문구', title: '제목', imageIdea: '구상', reading: [{videoId: ep.videoIds[0], said: '직장인 시청자', understood: '직장인 대상', usedFor: 'copy'}]}]});
    const again = startEpisode(dir, {id: 'ep-1', topic: '바뀐 주제', videoIds: ep.videoIds.slice(0, 2)});
    assert.equal(again.topic, '바뀐 주제');
    assert.equal(again.videoIds.length, 2);
    assert.equal(again.proposals.length, 1, '안은 지워지지 않는다');
    assert.equal(again.questions.length, 1, '질문을 안 주면 앞 질문이 남는다');
    assert.equal(again.createdAt, ep.createdAt);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('AI 안 저장: 대표님이 적은 말 그대로면 통과, 아니면 이유와 함께 거절하고 파일이 안 바뀐다', () => {
  const dir = makeProject(baseItems());
  try {
    const ep = startEpisode(dir, {id: 'ep-2', topic: '주제', videoIds: ids.slice(0, 3)});
    saveImpression(dir, {videoId: ids[0], reaction: 'click', who: '영어  뉴스로\n공부하는 사람', free: '이 영상만 보면 되겠네', aiAnswers: {'ai-1': '숫자가 눈에 띄었다'}});
    const good = {id: 'p1', copy: '문구 하나', title: '제목 하나', imageIdea: '그림 하나', reading: [
      {videoId: ids[0], said: '영어 뉴스로 공부하는 사람', understood: '뉴스 학습자 대상', usedFor: 'copy'},
      {videoId: ids[0], said: '숫자가 눈에 띄었다', understood: '숫자 훅', usedFor: 'title'},
    ]};
    const file = join(dir, THUMB_EPISODES_REL);
    const saved = saveProposals(dir, {episodeId: ep.id, proposals: [good]});
    assert.equal(saved.proposals.length, 1);
    const snapshot = readFileSync(file, 'utf8');

    const bad = {...good, id: 'p2', reading: [{videoId: ids[0], said: '대표님이 쓰지 않은 말', understood: '해석', usedFor: 'image'}]};
    assert.throws(() => saveProposals(dir, {episodeId: ep.id, proposals: [good, bad]}), /p2.*해석 1번째 줄.*그대로 들어 있지 않습니다/s);
    const noEntry = {...good, id: 'p3', reading: [{videoId: ids[1], said: '아무 말', understood: '해석', usedFor: 'image'}]};
    assert.throws(() => saveProposals(dir, {episodeId: ep.id, proposals: [noEntry]}), /적은 글이 없습니다/);
    assert.throws(() => saveProposals(dir, {episodeId: ep.id, proposals: [good, {...good}]}), /겹칩니다/);
    assert.throws(() => saveProposals(dir, {episodeId: ep.id, proposals: [{...good, id: 'p4', reading: []}]}), /1줄 이상/);
    assert.throws(() => saveProposals(dir, {episodeId: ep.id, proposals: []}), /1개 이상/);
    assert.throws(() => saveProposals(dir, {episodeId: ep.id, proposals: Array.from({length: 7}, (_, i) => ({...good, id: `x${i}`}))}), /6개 이하/);
    assert.throws(() => saveProposals(dir, {episodeId: 'nope', proposals: [good]}), /편/);
    assert.equal(readFileSync(file, 'utf8'), snapshot, '거절이면 파일이 그대로여야 한다');
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('판정 저장·고침·삭제, 화면 자료에 합쳐진다, 없는 안은 거절', () => {
  const dir = makeProject(baseItems());
  try {
    const ep = startEpisode(dir, {id: 'ep-3', topic: '주제', videoIds: ids.slice(0, 2)});
    saveImpression(dir, {videoId: ids[0], reaction: 'click', who: '직장인'});
    saveProposals(dir, {episodeId: ep.id, proposals: [{id: 'p1', copy: 'c', title: 't', imageIdea: 'i', reading: [{videoId: ids[0], said: '직장인', understood: 'u', usedFor: 'copy'}]}]});
    assert.throws(() => saveVerdict(dir, {episodeId: 'ep-3', proposalId: 'zz', verdict: 'pick'}), /안이 없습니다/);
    assert.throws(() => saveVerdict(dir, {episodeId: 'ep-3', proposalId: 'p1', verdict: 'best'}), /판정/);
    saveVerdict(dir, {episodeId: 'ep-3', proposalId: 'p1', verdict: 'pick', note: '이게 좋다'});
    let view = buildThumbNotesView(dir);
    assert.deepEqual(view.episodes[0].proposals[0].verdict.verdict, 'pick');
    assert.equal(view.episodes[0].proposals[0].verdict.note, '이게 좋다');
    saveVerdict(dir, {episodeId: 'ep-3', proposalId: 'p1', verdict: ''});
    view = buildThumbNotesView(dir);
    assert.equal(view.episodes[0].proposals[0].verdict, null);
    assert.deepEqual(JSON.parse(readFileSync(join(dir, THUMB_IMPRESSIONS_REL), 'utf8')).verdicts, {});
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('learningDigest: 비었을 때 안내, 쌓이면 최근 순 글과 판정·해석 표', () => {
  const dir = makeProject(baseItems());
  try {
    assert.equal(learningDigest(dir), '아직 쌓인 글이 없습니다.');
    const ep = startEpisode(dir, {id: 'ep-4', topic: '주제', videoIds: ids.slice(0, 2)});
    saveImpression(dir, {videoId: ids[0], reaction: 'click', who: '오래된 글', now: new Date('2026-12-01T00:00:00Z')});
    saveImpression(dir, {videoId: ids[1], reaction: 'click', who: '최근 글', now: new Date('2026-12-05T00:00:00Z')});
    saveProposals(dir, {episodeId: ep.id, proposals: [{id: 'p1', copy: '고른 문구', title: 't', imageIdea: 'i', reading: [{videoId: ids[1], said: '최근 글', understood: '해석 하나', usedFor: 'copy'}]}]});
    saveVerdict(dir, {episodeId: ep.id, proposalId: 'p1', verdict: 'pick', note: '한 줄'});
    const text = learningDigest(dir);
    assert.ok(text.indexOf('최근 글') < text.indexOf('오래된 글'), '최근 순');
    assert.match(text, /\[고름\] 문구 "고른 문구"/);
    assert.match(text, /"최근 글" → 해석 하나 \(문구에 씀\)/);
    assert.match(text, /평소의 95배/);
    assert.equal(learningDigest(dir, {limit: 1}).includes('오래된 글'), false);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

// ---- 2026-12-20 메인 대조에서 찾은 글 잃는 자리 ----
test('다른 편이나 "모은 썸네일 전부"에서 고쳐도 앞 편 AI 질문의 답이 지워지지 않는다', () => {
  const dir = makeProject(baseItems());
  try {
    const a = startEpisode(dir, {id: 'ep-a', topic: '첫 편', videoIds: ids.slice(0, 2), questions: ['왜 눌렀나요?']});
    const b = startEpisode(dir, {id: 'ep-b', topic: '둘째 편', videoIds: ids.slice(0, 2), questions: ['색이 먼저 보였나요?']});
    assert.notEqual(a.questions[0].id, b.questions[0].id, '질문이 다르면 답 자리도 달라야 한다');
    saveImpression(dir, {videoId: ids[0], reaction: 'click', episodeId: 'ep-a', aiAnswers: {[a.questions[0].id]: '숫자 때문에'}});
    const edited = saveImpression(dir, {videoId: ids[0], reaction: 'click', who: '직장인'}); // 전부 보기: 편 이름·AI 답을 안 보냄
    assert.equal(edited.aiAnswers[a.questions[0].id], '숫자 때문에');
    assert.equal(edited.episodeId, 'ep-a');
    const cleared = saveImpression(dir, {videoId: ids[0], reaction: 'click', episodeId: 'ep-a', aiAnswers: {[a.questions[0].id]: ''}});
    assert.deepEqual(cleared.aiAnswers, {}, '대표님이 직접 비우면 지워진다');
    saveImpression(dir, {videoId: ids[0], reaction: 'click', episodeId: 'ep-a', aiAnswers: {[a.questions[0].id]: '숫자 때문에'}});
    assert.match(learningDigest(dir), /왜 눌렀나요\? 숫자 때문에/, '다음 편에 읽을 글에 질문 글도 나온다');
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('새 안을 올려도 대표님이 판정하신 앞 안은 남고, 판정된 안 이름은 다시 못 쓴다', () => {
  const dir = makeProject(baseItems());
  try {
    startEpisode(dir, {id: 'ep-c', topic: '주제', videoIds: ids.slice(0, 2)});
    saveImpression(dir, {videoId: ids[0], reaction: 'click', who: '직장인'});
    const p = (id, copy) => ({id, copy, title: 't', imageIdea: 'i', reading: [{videoId: ids[0], said: '직장인', understood: 'u', usedFor: 'copy'}]});
    saveProposals(dir, {episodeId: 'ep-c', proposals: [p('a1', '버려진 문구'), p('a2', '판정 없는 문구')]});
    saveVerdict(dir, {episodeId: 'ep-c', proposalId: 'a1', verdict: 'drop', note: '뻔하다'});
    assert.throws(() => saveProposals(dir, {episodeId: 'ep-c', proposals: [p('a1', '다른 문구')]}), /이미 판정/);
    const ep = saveProposals(dir, {episodeId: 'ep-c', proposals: [p('b1', '새 문구')]});
    assert.deepEqual(ep.proposals.map((x) => x.id), ['b1', 'a1'], '새 안이 앞, 판정된 안은 뒤에 남는다');
    assert.match(learningDigest(dir), /\[버림\] 문구 "버려진 문구".*뻔하다/);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('맞는 영상이 하나도 없으면 빈 편을 만들지 않고, 질문 없이 다시 열면 앞 질문이 남는다', () => {
  const dir = makeProject(baseItems());
  try {
    assert.throws(() => startEpisode(dir, {id: 'ep-d', topic: '주제', keywords: ['없는낱말']}), /맞는 영상이 없습니다/);
    startEpisode(dir, {id: 'ep-d', topic: '주제', videoIds: ids.slice(0, 2), questions: ['왜 눌렀나요?']});
    assert.equal(startEpisode(dir, {id: 'ep-d', topic: '바꾼 주제'}).questions.length, 1);
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});
