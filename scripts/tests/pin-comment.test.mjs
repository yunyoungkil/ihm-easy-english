// 고정 댓글 고정 누르기·눈 확인(논의 2026-12-05-plan-pinned-comment-truth 2·3·4묶음, 2026-12-06).
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {applyPinResult, judgePinState, pinTargets, runPinComments} from '../pin-comment.mjs';
import {runPostPublishPipeline} from '../post-publish-pipeline.mjs';

const PKGS = [
  {folder: 'ep27-s-ending', videoId: 'LONG27', kind: 'long', ep: '27'},
  {folder: 'ep27-shorts-dogs-cats', videoId: 'SHORT27', kind: 'shorts', ep: '27'},
  {folder: 'ep28-f-vs-p', videoId: 'LONG28', kind: 'long', ep: '28'},
];

test('judgePinState: 우리 댓글 위 "…님이 고정함" 표시를 읽었을 때만 고정으로 본다', () => {
  assert.equal(judgePinState([{author: '@이해하면쉬운영어', pinned: '@이해하면쉬운영어님이 고정함'}]).state, 'pinned');
  assert.equal(judgePinState([{author: '@다른사람', pinned: ''}, {author: '@이해하면쉬운영어', pinned: ''}]).state, 'not-pinned');
  assert.equal(judgePinState([{author: '@이해하면쉬운영어', pinned: ''}]).index, 0);
  assert.equal(judgePinState([{author: '@다른사람', pinned: '@다른사람님이 고정함'}]).state, 'no-comment', '남의 댓글 고정은 우리 고정이 아니다');
  assert.equal(judgePinState([]).state, 'no-comment');
});

test('pinTargets: 고정은 "올림"만 있고 "고정함"이 없는 편, 감사는 "고정함"이 적혔는데 화면 확인이 없는 편, 한 편 확인은 그 영상만', () => {
  const done = {'EP27-long:posted': '2026-11-19', 'EP27-shorts:pinned': '2026-11-21', 'EP28-long:posted': '2026-11-23', 'EP28-long:pinned': '2026-11-23'};
  assert.deepEqual(pinTargets({packages: PKGS, done}).map((x) => x.folder), ['ep27-s-ending']);
  const checks = {LONG28: {state: 'pinned'}};
  assert.deepEqual(pinTargets({packages: PKGS, done, checks, mode: 'audit'}).map((x) => x.folder), ['ep27-shorts-dogs-cats'], '화면으로 이미 확인한 편은 다시 안 본다');
  assert.deepEqual(pinTargets({packages: PKGS, done, mode: 'check', only: 'LONG28'}).map((x) => x.videoId), ['LONG28']);
});

test('applyPinResult: 고정함은 화면에서 읽었을 때만 적고 처음 날짜를 지킨다. 감사에서 고정이 아니면 "고정함"을 지우고 그때 날짜로 "올림"에 되돌린다', () => {
  const item = {pinnedKey: 'EP27-long:pinned', postedKey: 'EP27-long:posted'};
  const now = new Date('2026-12-06T10:00:00Z');
  assert.equal(applyPinResult({}, item, 'pinned', now)['EP27-long:pinned'], '2026-12-06');
  assert.equal(applyPinResult({'EP27-long:pinned': '2026-11-19'}, item, 'pinned', now)['EP27-long:pinned'], '2026-11-19', '처음 날짜를 덮지 않는다');
  const back = applyPinResult({'EP27-long:pinned': '2026-11-19'}, item, 'not-pinned', now);
  assert.equal(back['EP27-long:pinned'], undefined);
  assert.equal(back['EP27-long:posted'], '2026-11-19');
  assert.deepEqual(applyPinResult({'EP27-long:posted': '2026-11-19'}, item, 'fail', now), {'EP27-long:posted': '2026-11-19'}, '실패는 기록을 바꾸지 않는다');
});

test('runPinComments: 크롬에 못 붙으면 누르지 않고 이유를 돌려주며 기록을 바꾸지 않는다', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'pin-'));
  try {
    mkdirSync(join(dir, 'output', 'upload-packages', 'ep27-s-ending'), {recursive: true});
    writeFileSync(join(dir, 'output', 'upload-packages', 'ep27-s-ending', 'status.json'), JSON.stringify({videoId: 'LONG27'}));
    mkdirSync(join(dir, 'data', 'youtube'), {recursive: true});
    const done = {'EP27-long:posted': '2026-11-19'};
    writeFileSync(join(dir, 'data', 'youtube', 'after-publish-done.json'), JSON.stringify(done));
    const r = await runPinComments({dir, yes: true, connect: async () => ({ok: false, reason: 'studio-login-needed'})});
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'studio-login-needed');
    assert.deepEqual(JSON.parse(readFileSync(join(dir, 'data', 'youtube', 'after-publish-done.json'), 'utf8')), done);
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('공개 뒤 자동 관리: 고정 누르기는 새벽 루프가 켤 때만(pinComments) 돌고, 한 번에 1편·누르기 허용으로 부른다', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'pin-pipe-'));
  try {
    const calls = [];
    const pinRunner = async (opts) => { calls.push(opts); return {ok: true, results: []}; };
    await runPostPublishPipeline({projectDir: dir, pinRunner});
    assert.equal(calls.length, 0, '브리핑 등 다른 곳에서는 누르지 않는다');
    const r = await runPostPublishPipeline({projectDir: dir, pinComments: true, pinRunner});
    assert.equal(calls.length, 1);
    assert.equal(calls[0].yes, true);
    assert.equal(calls[0].max, 1);
    assert.equal(calls[0].mode, 'pin');
    assert.deepEqual(r.pinClicks, {ok: true, results: []});
  } finally { rmSync(dir, {recursive: true, force: true}); }
  // 새벽 루프가 실제로 켠다
  assert.match(readFileSync('scripts/daily-loop.mjs', 'utf8'), /runPostPublishPipeline\(\{projectDir, now: new Date\(\), pinComments: true\}\)/);
});
