import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import {
  PLAYLIST_IDS,
  COMMUNITY_POST_FORMATS,
  auditAndFixPlaylists,
  postPendingPinnedComments,
  pinnedDoneKey,
  postedDoneKey,
  manageCommunityPosts,
  checkCommunitySlop,
  communityPostBlockReason,
  findDelayedPublishedVideoPosts,
  loadCommunityPostItems,
  contentSnippet,
  readPackageVideoIds,
  findRelatedCandidates,
  connectStudio,
} from '../post-publish-pipeline.mjs';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { removeTempDirSafe } from '../test-temp-sandbox.mjs';

const createdTempDirs = [];
const trackTempDir = (dir) => { createdTempDirs.push(dir); return dir; };
after(() => { for (const d of createdTempDirs) removeTempDirSafe(d); });

test('PLAYLIST_IDS: 4대 핵심 재생목록 상수가 정의되어 있다', () => {
  assert.equal(PLAYLIST_IDS.LONGFORM, 'PLdTWj5v6v8zE');
  assert.equal(PLAYLIST_IDS.SHORTS_QUIZ, 'PLCbnHG8SDRes');
  assert.equal(PLAYLIST_IDS.PHONICS_AZ, 'PLDd1UzqQ4j3k');
  assert.equal(PLAYLIST_IDS.SENTENCES, 'PLezeewHeB6dg');
});

test('auditAndFixPlaylists: 토큰이 없으면 ok:false를 반환한다', async () => {
  const res = await auditAndFixPlaylists({ accessToken: null, catalog: { videos: [] } });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'no-token');
});

test('auditAndFixPlaylists: 롱폼 목록에 쇼츠가 섞여 있으면 DELETE를 호출해 제거한다', async () => {
  const calls = [];
  const fakeFetch = async (url, opts = {}) => {
    calls.push({ url, method: opts.method || 'GET' });
    if (url.includes('playlistItems?part=')) {
      return {
        ok: true,
        json: async () => ({
          items: [
            { id: 'item-long-1', contentDetails: { videoId: 'vid-long-1' } },
            { id: 'item-short-1', contentDetails: { videoId: 'vid-short-1' } },
          ],
        }),
      };
    }
    if (opts.method === 'DELETE') {
      return { ok: true, status: 204 };
    }
    return { ok: true, json: async () => ({}) };
  };

  const catalog = {
    videos: [
      { videoId: 'vid-long-1', format: 'LONGFORM', title: '롱폼 1' },
      { videoId: 'vid-short-1', format: 'SHORTS', title: '쇼츠 1' },
    ],
  };

  const res = await auditAndFixPlaylists({
    accessToken: 'test-token',
    catalog,
    fetchFn: fakeFetch,
  });

  assert.equal(res.ok, true);
  assert.equal(res.actions.removed.length, 1);
  assert.equal(res.actions.removed[0].videoId, 'vid-short-1');
  const deleteCalls = calls.filter((c) => c.method === 'DELETE');
  assert.equal(deleteCalls.length, 1);
  assert.ok(deleteCalls[0].url.includes('item-short-1'));
});

test('postPendingPinnedComments: 토큰이 없으면 ok:false를 반환한다', async () => {
  const res = await postPendingPinnedComments({ accessToken: null, catalog: { videos: [] } });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'no-token');
});

// 2026-11-23: 파이프라인이 'EP27-SHORTS-DOGS-CATS:pinned'로 적어 브리핑(growth-rules afterPublishTasks)이
// 'EP27-shorts:pinned'를 못 찾고 "고정 댓글 등록"을 계속 할 일로 띄웠다. 같은 키 형식으로 적고 읽는지 본다.
test('pinnedDoneKey: 브리핑이 읽는 키 형식(EP27-shorts:pinned / EP28-long:pinned)을 만든다', () => {
  assert.equal(pinnedDoneKey('ep27-shorts-dogs-cats'), 'EP27-shorts:pinned');
  assert.equal(pinnedDoneKey('ep28-f-vs-p'), 'EP28-long:pinned');
  assert.equal(pinnedDoneKey('misc-folder'), null);
});

async function pinnedFixture({ done = {} } = {}) {
  const { mkdtempSync, mkdirSync, writeFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { tmpdir } = await import('node:os');
  const dir = trackTempDir(mkdtempSync(join(tmpdir(), 'pinned-')));
  const pkg = join(dir, 'output', 'upload-packages', 'ep27-shorts-dogs-cats');
  mkdirSync(pkg, { recursive: true });
  mkdirSync(join(dir, 'data', 'youtube'), { recursive: true });
  writeFileSync(join(pkg, 'shorts-status.json'), JSON.stringify({ status: 'published', videoId: 'vid27' }));
  writeFileSync(join(pkg, 'pinned-comment.txt'), '끝소리가 제일 헷갈린 단어는?');
  writeFileSync(join(dir, 'data', 'youtube', 'after-publish-done.json'), JSON.stringify(done));
  const catalog = { videos: [{ videoId: 'vid27', privacyStatus: 'public', title: 't', comments: [] }] };
  const calls = [];
  const fetchFn = async (url, opts) => {
    calls.push({ url, method: opts?.method });
    if (opts?.method === 'GET') return { ok: true, json: async () => ({ items: [] }) };
    return { ok: true, json: async () => ({ id: 'c1' }) };
  };
  return { dir, catalog, calls, fetchFn };
}

test('postPendingPinnedComments: 올리면 "올림"(:posted)만 적고 "고정함"(:pinned)은 적지 않는다(2026-12-06, 자동 도구는 고정을 못 함)', async () => {
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { dir, catalog, calls, fetchFn } = await pinnedFixture();
  const res = await postPendingPinnedComments({ accessToken: 't', projectDir: dir, catalog, fetchFn });
  assert.equal(res.posted.length, 1);
  assert.deepEqual(calls.map((c) => c.method), ['GET', 'POST']);
  const done = JSON.parse(readFileSync(join(dir, 'data', 'youtube', 'after-publish-done.json'), 'utf8'));
  assert.ok(done['EP27-shorts:posted'], JSON.stringify(done));
  assert.equal(done['EP27-shorts:pinned'], undefined, '올리기만 했는데 고정 완료로 적으면 안 된다(12/05 EP32 사고)');
});

test('postPendingPinnedComments: 이미 올린 편(:posted)은 채널 댓글이 목록에 아직 없어도 다시 올리지 않는다', async () => {
  const { dir, catalog, calls, fetchFn } = await pinnedFixture({ done: { 'EP27-shorts:posted': '2026-12-06' } });
  const res = await postPendingPinnedComments({ accessToken: 't', projectDir: dir, catalog, fetchFn });
  assert.equal(res.posted.length, 0);
  assert.equal(calls.length, 0);
});

test('postedDoneKey: 고정함 키와 짝인 올림 키를 만든다', () => {
  assert.equal(postedDoneKey('ep27-shorts-dogs-cats'), 'EP27-shorts:posted');
  assert.equal(postedDoneKey('ep28-f-vs-p'), 'EP28-long:posted');
  assert.equal(postedDoneKey('misc-folder'), null);
});

test('postPendingPinnedComments: 이미 기록된 편은 채널 댓글이 목록에 없어도 다시 게시하지 않는다', async () => {
  const { dir, catalog, calls, fetchFn } = await pinnedFixture({ done: { 'EP27-shorts:pinned': '2026-11-21' } });
  const res = await postPendingPinnedComments({ accessToken: 't', projectDir: dir, catalog, fetchFn });
  assert.equal(res.posted.length, 0);
  assert.equal(calls.length, 0);
});

test('manageCommunityPosts: community-post.json 파일이 없으면 ok:true와 빈 목록을 반환한다', async () => {
  const res = await manageCommunityPosts({
    projectDir: 'C:\\non-existent-dir-for-test',
    dryRun: true,
  });
  assert.equal(res.ok, true);
  assert.equal(res.posted.length, 0);
  assert.equal(res.pending.length, 0);
});

test('manageCommunityPosts: dryRun 모드에서는 브라우저 없이 발행 대상을 식별한다', async () => {
  const res = await manageCommunityPosts({
    dryRun: true,
  });
  assert.equal(res.ok, true);
  assert.ok(Array.isArray(res.posted));
  assert.ok(Array.isArray(res.pending));
});

// ---- 2026-11-23: 커뮤니티 글 차단·게시 확인, 관련 동영상 짝짓기, 스튜디오 연결 ----

const NOW = new Date('2026-11-23T12:00:00Z');
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const okPost = (extra = {}) => ({
  episodeId: 'ep99-test',
  type: 'summary-quiz',
  targetPublishDate: new Date(NOW.getTime() - HOUR).toISOString(),
  content: '강아지들을 소리 내어 읽을 때 마지막 소리는 어떻게 날까요?',
  status: 'ready',
  ...extra,
});

test('communityPostBlockReason: 목표 시각에서 24시간 넘게 지난 글은 expired', () => {
  const p = okPost({ targetPublishDate: new Date(NOW.getTime() - 2 * DAY).toISOString() });
  assert.equal(communityPostBlockReason(p, { now: NOW }), 'expired');
});

test('communityPostBlockReason: 본 영상이 이미 나온 예습 퀴즈는 pre-quiz-after-video (예약 시각 / 카탈로그 공개)', () => {
  const byTime = okPost({ type: 'pre-quiz', companionVideoScheduledAt: new Date(NOW.getTime() - HOUR).toISOString() });
  assert.equal(communityPostBlockReason(byTime, { now: NOW }), 'pre-quiz-after-video');

  const byCatalog = okPost({ type: 'pre-quiz', companionVideoId: 'L1' });
  const catalog = { videos: [{ videoId: 'L1', privacyStatus: 'public' }] };
  assert.equal(communityPostBlockReason(byCatalog, { now: NOW, catalog }), 'pre-quiz-after-video');

  // 본 영상이 아직 비공개면 막지 않는다
  const notYet = { videos: [{ videoId: 'L1', privacyStatus: 'private' }] };
  assert.equal(communityPostBlockReason(byCatalog, { now: NOW, catalog: notYet }), null);
});

test('communityPostBlockReason: 내부 에피소드 번호, 금지어, 이미 올린 글을 막는다', () => {
  assert.equal(communityPostBlockReason(okPost({ content: '채널 최신 영상(EP27)에서 확인하세요' }), { now: NOW }), 'internal-episode-number');
  assert.equal(communityPostBlockReason(okPost({ content: '조음 원리를 알아봅니다' }), { now: NOW }), 'banned-terms');
  assert.equal(communityPostBlockReason(okPost({ status: 'posted' }), { now: NOW }), 'already-posted');
});

test('communityPostBlockReason: AI 티(slop-rewrite)에 걸리면 approved: true라도 자동 예약을 막는다(안전선 L23)', () => {
  const fail = () => ({ ok: false, missing: false, why: 'AT-01 S2' });
  assert.equal(communityPostBlockReason(okPost({ approved: true }), { now: NOW, requireApproved: true, slopCheck: fail }), 'ai-slop');
  // 검사기를 못 찾으면 통과시키지 않는다
  const missing = () => ({ ok: false, missing: true, why: '검사기 없음' });
  assert.equal(communityPostBlockReason(okPost({ approved: true }), { now: NOW, requireApproved: true, slopCheck: missing }), 'ai-slop-checker-missing');
  // 검사기에는 본문·보기·해설 전체가 넘어간다
  let seen = '';
  const spy = (t) => { seen = t; return { ok: true, missing: false, why: '' }; };
  const quiz = okPost({ format: 'quiz', content: '본문 글', options: ['보기 가', '보기 나'], correctIndex: 0, explanation: '해설 글' });
  assert.equal(communityPostBlockReason(quiz, { now: NOW, slopCheck: spy }), null);
  for (const part of ['본문 글', '보기 가', '보기 나', '해설 글']) assert.ok(seen.includes(part), part);
});

test('checkCommunitySlop: 실제 71규칙 검사기가 AI 티 글은 막고 평범한 글은 통과시킨다', () => {
  const bad = checkCommunitySlop('단순한 발음이 아니라 소통의 열쇠입니다. 단순한 규칙이 아니라 습관입니다. 이는 매우 중요합니다 — 정말로 — 그리고 핵심입니다.');
  assert.equal(bad.ok, false, '이항 대구 연쇄(AT-01)를 막아야 한다');
  assert.equal(bad.missing, false);
  assert.equal(checkCommunitySlop(okPost().content).ok, true);
  assert.deepEqual(checkCommunitySlop('   '), { ok: true, missing: false, why: '' });
  // 검사기 실행 결과(available:false)를 그대로 missing으로 옮긴다
  assert.equal(checkCommunitySlop('글', { run: () => ({ available: false, blockers: ['없음'] }) }).missing, true);
});

test('communityPostBlockReason: 목표 시각이 1시간 전인 정상 글은 null', () => {
  assert.equal(communityPostBlockReason(okPost(), { now: NOW, catalog: { videos: [] } }), null);
});

test('manageCommunityPosts: dryRun에서 기한 지난 글은 blocked(expired)에 들어가고 posted에 없으며 기록 파일을 건드리지 않는다', async () => {
  const dir = trackTempDir(mkdtempSync(join(tmpdir(), 'community-')));
  const pkg = join(dir, 'output', 'upload-packages', 'ep99-test');
  mkdirSync(pkg, { recursive: true });
  writeFileSync(join(pkg, 'community-post.json'), JSON.stringify(okPost({
    targetPublishDate: new Date(NOW.getTime() - 3 * DAY).toISOString(),
  })));
  const res = await manageCommunityPosts({ projectDir: dir, catalog: { videos: [] }, now: NOW, dryRun: true });
  assert.equal(res.ok, true);
  assert.deepEqual(res.blocked, [{ episodeId: 'ep99-test', reason: 'expired' }]);
  assert.equal(res.posted.length, 0);
  assert.equal(existsSync(join(dir, 'data', 'youtube', 'after-publish-done.json')), false);
});

test('manageCommunityPosts: 막힌 글만 있으면 스튜디오에 연결하지 않는다', async () => {
  const dir = trackTempDir(mkdtempSync(join(tmpdir(), 'community-')));
  const pkg = join(dir, 'output', 'upload-packages', 'ep99-test');
  mkdirSync(pkg, { recursive: true });
  writeFileSync(join(pkg, 'community-post.json'), JSON.stringify(okPost({ content: '최신 영상(EP27)' })));
  let connected = 0;
  const res = await manageCommunityPosts({
    projectDir: dir, catalog: { videos: [] }, now: NOW,
    connect: async () => { connected += 1; return { ok: false, reason: 'x' }; },
  });
  assert.equal(connected, 0);
  assert.equal(res.blocked[0].reason, 'internal-episode-number');
});

test('contentSnippet: 공백을 하나로 줄이고 n글자로 자른다', () => {
  assert.equal(contentSnippet('가나다\n\n  라마   바사'), '가나다 라마 바사');
  assert.equal(contentSnippet('  abcdefghij klmnopqrstuvwxyz  ', 12), 'abcdefghij k');
  assert.equal(contentSnippet('가'.repeat(30)).length, 20);
});

function relatedFixture() {
  const dir = trackTempDir(mkdtempSync(join(tmpdir(), 'related-')));
  const root = join(dir, 'output', 'upload-packages');
  const mk = (folder, file, data) => {
    mkdirSync(join(root, folder), { recursive: true });
    writeFileSync(join(root, folder, file), JSON.stringify(data));
  };
  mk('ep28-shorts-fan-pan', 'shorts-status.json', { videoId: 'S1' });
  mk('ep28-f-vs-p', 'status.json', { videoId: 'L1' });
  mk('ep29-shorts-very-berry', 'shorts-status.json', { videoId: 'S2' }); // 짝 롱폼 패키지 없음
  mk('ep30-shorts-no-id', 'shorts-status.json', {}); // videoId 없음
  return { dir, root };
}
const relCatalog = (long = { privacyStatus: 'public', scheduledPublishAt: null }) => ({
  videos: [
    { videoId: 'S1', format: 'SHORTS', title: '쇼츠 제목', privacyStatus: 'public' },
    { videoId: 'L1', format: 'LONGFORM', title: '롱폼 제목', ...long },
    { videoId: 'S2', format: 'SHORTS', title: '다른 쇼츠', privacyStatus: 'public' },
  ],
});

test('readPackageVideoIds: 쇼츠·롱폼 폴더에서 videoId와 에피소드 번호를 읽고 videoId 없는 폴더는 뺀다', () => {
  const { dir, root } = relatedFixture();
  for (const arg of [dir, root]) {
    const got = readPackageVideoIds(arg).sort((a, b) => a.folder.localeCompare(b.folder));
    assert.deepEqual(got, [
      { folder: 'ep28-f-vs-p', videoId: 'L1', kind: 'long', ep: '28' },
      { folder: 'ep28-shorts-fan-pan', videoId: 'S1', kind: 'shorts', ep: '28' },
      { folder: 'ep29-shorts-very-berry', videoId: 'S2', kind: 'shorts', ep: '29' },
    ]);
  }
});

test('findRelatedCandidates: 같은 에피소드 롱폼이 공개된 쇼츠만 EPnn-shorts:related 키로 고른다', () => {
  const { dir } = relatedFixture();
  const packages = readPackageVideoIds(dir);
  const got = findRelatedCandidates({ catalog: relCatalog(), packages, done: {}, now: NOW });
  assert.equal(got.length, 1); // ep29 쇼츠는 짝 롱폼이 없어 빠진다
  assert.equal(got[0].key, 'EP28-shorts:related');
  assert.equal(got[0].short.videoId, 'S1');
  assert.equal(got[0].companionLong.videoId, 'L1');

  // 이미 끝낸 키
  assert.equal(findRelatedCandidates({ catalog: relCatalog(), packages, done: { 'EP28-shorts:related': '2026-11-23' }, now: NOW }).length, 0);

  // 롱폼이 비공개이고 예약이 미래
  const future = relCatalog({ privacyStatus: 'private', scheduledPublishAt: new Date(NOW.getTime() + DAY).toISOString() });
  assert.equal(findRelatedCandidates({ catalog: future, packages, done: {}, now: NOW }).length, 0);

  // 롱폼이 비공개여도 예약 시각이 지났으면 짝으로 본다
  const past = relCatalog({ privacyStatus: 'private', scheduledPublishAt: new Date(NOW.getTime() - HOUR).toISOString() });
  assert.equal(findRelatedCandidates({ catalog: past, packages, done: {}, now: NOW }).length, 1);
});

// 가짜 브라우저: 실제 크롬·네트워크 없이 connectStudio의 판정만 본다.
function fakeConnect(urlAfterGoto) {
  const state = { gotos: [], closed: false };
  const page = {
    goto: async (u) => { state.gotos.push(u); },
    url: () => urlAfterGoto,
    close: async () => { state.closed = true; },
  };
  const browser = { contexts: () => [{ newPage: async () => page }] };
  return { state, page, browser, connectFn: async () => browser };
}

test('connectStudio: 로그인 필요나 지원 안 함이면 크롬에 붙지 않고 ok:false', async () => {
  let connected = 0;
  const connectFn = async () => { connected += 1; };
  const a = await connectStudio({ setupFn: async () => ({ supported: true, login: 'login-needed' }), connectFn, probeWaitMs: 0 });
  assert.deepEqual(a, { ok: false, reason: 'studio-login-needed' });
  const b = await connectStudio({ setupFn: async () => ({ supported: false }), connectFn, probeWaitMs: 0 });
  assert.deepEqual(b, { ok: false, reason: 'studio-chrome-unsupported' });
  assert.equal(connected, 0);
});

test('connectStudio: unknown이면 스튜디오로 가 보고, 구글 로그인 화면이면 ok:false(탭 닫음)', async () => {
  const f = fakeConnect('https://accounts.google.com/v3/signin');
  const res = await connectStudio({ setupFn: async () => ({ supported: true, login: 'unknown' }), connectFn: f.connectFn, probeWaitMs: 0 });
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'studio-login-login-needed');
  assert.equal(f.state.gotos.length, 1);
  assert.equal(f.state.closed, true);
});

test('connectStudio: unknown이어도 스튜디오에 그대로 남으면 ok:true와 page를 돌려준다', async () => {
  const f = fakeConnect('https://studio.youtube.com/channel/UCxxxx');
  const res = await connectStudio({ setupFn: async () => ({ supported: true, login: 'unknown' }), connectFn: f.connectFn, probeWaitMs: 0 });
  assert.equal(res.ok, true);
  assert.equal(res.page, f.page);
  assert.equal(f.state.closed, false);
});

test('connectStudio: 이미 logged-in이면 스튜디오로 다시 가지 않고 바로 연결한다', async () => {
  const f = fakeConnect('https://studio.youtube.com/');
  const res = await connectStudio({ setupFn: async () => ({ supported: true, login: 'logged-in' }), connectFn: f.connectFn, probeWaitMs: 0 });
  assert.equal(res.ok, true);
  assert.equal(f.state.gotos.length, 0);
});

// ---- 2026-11-24: 독립 커뮤니티 보관함 · 퀴즈/설문/이미지 형식 검사 · 승인 관문 ----

test('COMMUNITY_POST_FORMATS: 5가지 지원 형식이 정의되어 있다', () => {
  assert.deepEqual(COMMUNITY_POST_FORMATS, ['text', 'quiz', 'text-poll', 'image-poll', 'image']);
});

test('communityPostBlockReason: 독립 보관함 미승인(approved !== true)과 예약·보관·이관 상태를 구분한다', () => {
  assert.equal(communityPostBlockReason(okPost({ approved: false }), { now: NOW, requireApproved: true }), 'unapproved');
  assert.equal(communityPostBlockReason(okPost({ approved: true }), { now: NOW, requireApproved: true }), null);
  assert.equal(communityPostBlockReason(okPost({ status: 'scheduled' }), { now: NOW }), 'already-scheduled');
  assert.equal(communityPostBlockReason(okPost({ status: 'archived' }), { now: NOW }), 'archived');
  assert.equal(communityPostBlockReason(okPost({ status: 'migrated' }), { now: NOW }), 'migrated');
});

test('communityPostBlockReason: quiz 형식의 보기 수·정답 위치·글자 수·해설·금지어를 검사한다', () => {
  const validQuiz = okPost({
    format: 'quiz',
    options: ['give me', 'get me', 'game me'],
    correctIndex: 0,
    explanation: '빨리 말하면 한 덩어리로 들립니다.',
  });
  assert.equal(communityPostBlockReason(validQuiz, { now: NOW }), null);
  assert.equal(communityPostBlockReason({ ...validQuiz, options: ['하나만'] }, { now: NOW }), 'invalid-quiz-options');
  assert.equal(communityPostBlockReason({ ...validQuiz, options: ['가'.repeat(81), '나'] }, { now: NOW }), 'invalid-quiz-options');
  assert.equal(communityPostBlockReason({ ...validQuiz, correctIndex: 5 }, { now: NOW }), 'invalid-quiz-correct-index');
  assert.equal(communityPostBlockReason({ ...validQuiz, explanation: '가'.repeat(501) }, { now: NOW }), 'quiz-explanation-too-long');
  assert.equal(communityPostBlockReason({ ...validQuiz, explanation: '조음 원리입니다' }, { now: NOW }), 'banned-terms');
  assert.equal(communityPostBlockReason({ ...validQuiz, options: ['EP27 참고', '정상 보기'] }, { now: NOW }), 'internal-episode-number');
});

test('communityPostBlockReason: text-poll, image-poll, image 형식과 이미지 파일 존재 여부를 검사한다', () => {
  const dir = trackTempDir(mkdtempSync(join(tmpdir(), 'community-assets-')));
  const imgPath = join(dir, 'sample.png');
  writeFileSync(imgPath, 'fake-png');

  assert.equal(
    communityPostBlockReason(okPost({ format: 'text-poll', options: ['A', 'B'] }), { now: NOW }),
    null,
  );
  assert.equal(
    communityPostBlockReason(okPost({ format: 'text-poll', options: ['가'.repeat(66), 'B'] }), { now: NOW }),
    'invalid-poll-options',
  );

  assert.equal(
    communityPostBlockReason(
      okPost({ format: 'image-poll', options: [{ label: '간판 A', image: 'sample.png' }, { label: '간판 B', image: 'sample.png' }] }),
      { now: NOW, projectDir: dir },
    ),
    null,
  );
  assert.equal(
    communityPostBlockReason(
      okPost({ format: 'image-poll', options: [{ label: '가'.repeat(37), image: 'sample.png' }, { label: 'B', image: 'sample.png' }] }),
      { now: NOW, projectDir: dir },
    ),
    'invalid-image-poll-options',
  );
  assert.equal(
    communityPostBlockReason(
      okPost({ format: 'image-poll', options: [{ label: 'A', image: 'missing.png' }, { label: 'B', image: 'sample.png' }] }),
      { now: NOW, projectDir: dir },
    ),
    'missing-image-file',
  );

  assert.equal(
    communityPostBlockReason(okPost({ format: 'image', images: ['sample.png'] }), { now: NOW, projectDir: dir }),
    null,
  );
  assert.equal(
    communityPostBlockReason(okPost({ format: 'image', images: ['missing.png'] }), { now: NOW, projectDir: dir }),
    'missing-image-file',
  );
  assert.equal(
    communityPostBlockReason(okPost({ format: 'unknown-type' }), { now: NOW }),
    'unsupported-format',
  );
});

test('manageCommunityPosts: 독립 보관함 승인된 퀴즈만 통과시키고 미승인·보관·이관 글은 걸러낸다', async () => {
  const dir = trackTempDir(mkdtempSync(join(tmpdir(), 'community-standalone-')));
  mkdirSync(join(dir, 'data', 'youtube'), { recursive: true });
  mkdirSync(join(dir, 'output', 'upload-packages', 'ep27-old'), { recursive: true });
  mkdirSync(join(dir, 'output', 'upload-packages', 'ep32-old'), { recursive: true });

  writeFileSync(
    join(dir, 'output', 'upload-packages', 'ep27-old', 'community-post.json'),
    JSON.stringify(okPost({ status: 'archived' })),
  );
  writeFileSync(
    join(dir, 'output', 'upload-packages', 'ep32-old', 'community-post.json'),
    JSON.stringify(okPost({ status: 'migrated' })),
  );
  writeFileSync(
    join(dir, 'data', 'youtube', 'community-posts.json'),
    JSON.stringify({
      schemaVersion: 1,
      posts: [
        {
          id: 'cp-approved-quiz',
          format: 'quiz',
          approved: true,
          status: 'ready',
          targetPublishDate: new Date(NOW.getTime() - HOUR).toISOString(),
          content: '원어민 발음 퀴즈입니다',
          options: ['보기 1', '보기 2', '보기 3'],
          correctIndex: 1,
          explanation: '쉬운 해설입니다.',
        },
        {
          id: 'cp-unapproved-quiz',
          format: 'quiz',
          approved: false,
          status: 'ready',
          targetPublishDate: new Date(NOW.getTime() - HOUR).toISOString(),
          content: '아직 승인 전인 퀴즈입니다',
          options: ['보기 1', '보기 2'],
          correctIndex: 0,
        },
        {
          id: 'cp-scheduled-quiz',
          format: 'quiz',
          approved: true,
          status: 'scheduled',
          targetPublishDate: new Date(NOW.getTime() - HOUR).toISOString(),
          content: '이미 유튜브에 예약한 퀴즈입니다',
          options: ['보기 1', '보기 2'],
          correctIndex: 0,
        },
      ],
    }),
  );

  const loaded = loadCommunityPostItems(dir);
  assert.equal(loaded.length, 2);

  const res = await manageCommunityPosts({ projectDir: dir, catalog: { videos: [] }, now: NOW, dryRun: true });
  assert.equal(res.ok, true);
  assert.deepEqual(res.posted, [{ episodeId: 'cp-approved-quiz', format: 'quiz', status: 'dry-run-ready' }]);
  assert.deepEqual(res.blocked, [{ episodeId: 'cp-unapproved-quiz', reason: 'unapproved' }]);
  assert.equal(res.pending.length, 0);
});

test('커뮤니티 빈 후보(candidate)는 올릴 글 목록에서 빠지고 not-written으로 막힌다(2026-12-04)', () => {
  const dir = trackTempDir(mkdtempSync(join(tmpdir(), 'comm-cand-')));
  mkdirSync(join(dir, 'data', 'youtube'), { recursive: true });
  writeFileSync(join(dir, 'data', 'youtube', 'community-posts.json'), JSON.stringify({ posts: [
    { id: 'cp-cand-x', format: 'quiz', status: 'candidate', approved: false, content: '[자동 후보] 초안 작성 대기', options: [] },
  ] }));
  assert.equal(loadCommunityPostItems(dir).length, 0);
  assert.equal(communityPostBlockReason({ status: 'candidate', content: 'x' }), 'not-written');
});

test('findRelatedCandidates: longByShort가 있으면 편 번호가 다른 롱폼(EP39 쇼츠→EP36 롱폼)도 관련 동영상 후보로 찾는다', () => {
  const catalog = {
    videos: [
      { videoId: 'L3600000001', format: 'LONGFORM', privacyStatus: 'public', title: 'EP36 롱폼' },
      { videoId: 'S3900000001', format: 'SHORTS', privacyStatus: 'public', title: 'EP39 쇼츠' },
    ],
  };
  const packages = [
    { folder: 'ep36-everyday-words-unheard', videoId: 'L3600000001', kind: 'long', ep: '36' },
    { folder: 'ep39-shorts-cross', videoId: 'S3900000001', kind: 'shorts', ep: '39' },
  ];
  // longByShort 없이 레거시(편 번호 일치)만으로는 짝이 없다
  assert.equal(findRelatedCandidates({ catalog, packages }).length, 0);

  // longByShort로 교차 편 짝을 넘기면 EP39 쇼츠 ↔ EP36 롱폼 후보가 잡힌다
  const longByShort = new Map([['S3900000001', 'L3600000001']]);
  const candidates = findRelatedCandidates({ catalog, packages, longByShort });
  assert.equal(candidates.length, 1);
  assert.equal(candidates[0].short.videoId, 'S3900000001');
  assert.equal(candidates[0].companionLong.videoId, 'L3600000001');
  assert.equal(candidates[0].key, 'EP39-shorts:related');
});

test('findDelayedPublishedVideoPosts: 이미 공개된 영상의 게시물이 미래 예약으로 밀려 있으면 잡아낸다(2026-12-20)', () => {
  const now = new Date('2026-12-20T00:00:00+09:00');
  const catalog = {
    videos: [
      { videoId: 'PUB1', privacyStatus: 'public', publishedAt: '2026-12-19T11:00:00Z' },
      { videoId: 'FUT1', privacyStatus: 'private', scheduledPublishAt: '2026-12-22T11:00:00Z' },
    ],
  };
  const posts = [
    { id: 'cp-delayed', status: 'scheduled', sourceVideoId: 'PUB1', targetPublishDate: '2026-12-21T09:00:00Z' },
    { id: 'cp-posted', status: 'posted', sourceVideoId: 'PUB1', targetPublishDate: '2026-12-21T09:00:00Z' },
    { id: 'cp-past', status: 'scheduled', sourceVideoId: 'PUB1', targetPublishDate: '2026-12-19T09:00:00Z' },
    { id: 'cp-future-vid', status: 'scheduled', sourceVideoId: 'FUT1', targetPublishDate: '2026-12-22T09:00:00Z' },
  ];
  const delayed = findDelayedPublishedVideoPosts(posts, catalog, now);
  assert.equal(delayed.length, 1);
  assert.equal(delayed[0].id, 'cp-delayed');
  assert.equal(delayed[0].sourceVideoId, 'PUB1');
});

test('manageCommunityPosts: 축소 창 post-button-not-found 방지를 위해 1280x1080 뷰포트를 설정한다(bug-20261219-8)', async () => {
  const dir = trackTempDir(mkdtempSync(join(tmpdir(), 'comm-viewport-')));
  mkdirSync(join(dir, 'data', 'youtube'), { recursive: true });
  writeFileSync(
    join(dir, 'data', 'youtube', 'community-posts.json'),
    JSON.stringify({
      posts: [
        {
          id: 'cp-now-quiz',
          format: 'quiz',
          approved: true,
          status: 'ready',
          content: '즉시 공개 테스트 퀴즈 질문입니다',
          options: ['보기 하나', '보기 둘'],
          correctIndex: 0,
        },
      ],
    }),
  );
  let viewportSet = null;
  const fakePage = {
    setViewportSize: async (size) => { viewportSet = size; },
    goto: async () => {},
    waitForTimeout: async () => {},
    locator: () => ({ first: () => ({ isVisible: async () => false }) }),
    close: async () => {},
  };
  const res = await manageCommunityPosts({
    projectDir: dir,
    catalog: { videos: [] },
    now: new Date('2026-12-20T00:00:00+09:00'),
    connect: async () => ({ ok: true, page: fakePage }),
  });
  assert.equal(res.ok, true);
  assert.deepEqual(viewportSet, { width: 1280, height: 1080 });
});
