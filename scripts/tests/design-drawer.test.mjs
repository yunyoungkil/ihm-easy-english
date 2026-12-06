// 디자인 재료 서랍 1묶음(2026-12-06 대표님 확정). 받기·장면 찾기 도구 자체는 실제 영상으로 따로 돌려 봤고(EP38 파일·우리 쇼츠 주소),
// 여기서는 지킬 선(로그인 없이 받기, 이유 필수, 두고 올 것 필수)과 글 처리만 시험한다.
import assert from 'node:assert/strict';
import {mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {
  addPick, checkMotionRange, hasLoginArgs, isUrl, loadDrawer, nextDrawerId, parseSceneCsv, parseShowinfoTimes,
  picksWaitingPrompt, renderList, renderShow, saveDrawer, sceneBrowseTimes, sceneFrameTime, scenesFromCutTimes, setPickPrompt, ytDlpArgs,
} from '../design-drawer.mjs';

test('받기 명령은 로그인·쿠키 없이, 재생목록 없이, 1080 이하로 받는다', () => {
  const args = ytDlpArgs('https://www.youtube.com/watch?v=abc', '/tmp/x');
  assert.equal(hasLoginArgs(args), false);
  assert.ok(args.includes('--no-playlist'));
  assert.ok(args.includes('--encoding'));
  assert.equal(hasLoginArgs(['--cookies-from-browser', 'chrome']), true);
  assert.equal(isUrl('https://vimeo.com/1'), true);
  assert.equal(isUrl('C:/videos/a.mp4'), false);
});

test('장면 찾기 도구 목록과 영상 편집 도구 대체 결과를 같은 장면 목록으로 바꾼다', () => {
  const csv = [
    'Timecode List:,00:00:16.100',
    'Scene Number,Start Frame,Start Timecode,Start Time (seconds),End Frame,End Timecode,End Time (seconds),Length (frames),Length (timecode),Length (seconds)',
    '1,1,00:00:00.000,0.000,483,00:00:16.100,16.100,483,00:00:16.100,16.100',
    '2,484,00:00:16.100,16.100,1035,00:00:34.500,34.500,552,00:00:18.400,18.400',
  ].join('\r\n');
  assert.deepEqual(parseSceneCsv(csv), [{n: 1, start: 0, end: 16.1}, {n: 2, start: 16.1, end: 34.5}]);
  assert.deepEqual(parseSceneCsv('nothing'), []);
  const times = parseShowinfoTimes('[Parsed_showinfo_1] n:0 pts:1 pts_time:16.1 pos\n[Parsed_showinfo_1] n:1 pts:2 pts_time:34.5 pos');
  assert.deepEqual(times, [16.1, 34.5]);
  assert.deepEqual(scenesFromCutTimes(times, 40), [{n: 1, start: 0, end: 16.1}, {n: 2, start: 16.1, end: 34.5}, {n: 3, start: 34.5, end: 40}]);
});

test('짧은 장면은 가운데 1장, 긴 장면(장면 전환 없는 쇼츠)은 5초마다 더 딴다', () => {
  assert.deepEqual(sceneBrowseTimes({start: 0, end: 4}), [2]);
  const long = sceneBrowseTimes({start: 0, end: 36.79});
  assert.ok(long.length >= 7, `37초 한 장면이면 7장 안팎: ${long}`);
  assert.ok(long.includes(sceneFrameTime({start: 0, end: 36.79})));
  assert.ok(long.every((t) => t > 0 && t < 36.79));
});

test('고를 때 대표님 이유가 필수이고, 움직임 구간은 10초까지다', () => {
  const item = {id: 'dd-1', duration: 60, scenes: [{n: 1, start: 0, end: 10, image: 'a.jpg'}], picks: []};
  assert.match(addPick(item, {scene: 1}).error, /이유/);
  assert.match(addPick(item, {scene: 9, why: 'x'}).error, /없습니다/);
  assert.match(checkMotionRange(5, 20, 60), /10초/);
  assert.match(checkMotionRange(5, 4, 60), /뒤여야/);
  const one = addPick(item, {scene: 1, why: '스타일이 좋아서'});
  assert.equal(one.index, 1);
  assert.equal(one.item.picks[0].image, 'a.jpg');
  const two = addPick(one.item, {from: '12', to: '14.5', why: '모션이 좋아서', frames: ['f1.jpg']});
  assert.deepEqual([two.item.picks[1].kind, two.item.picks[1].from, two.item.picks[1].to], ['motion', 12, 14.5]);
});

test('프롬프트는 가져올 기법·두고 올 것·프롬프트 세 칸이 모두 있어야 하고, 기획용 글에 그대로 나온다', () => {
  const item = addPick({id: 'dd-1', duration: 60, scenes: [{n: 1, start: 0, end: 10, image: 'a.jpg'}], picks: []}, {scene: 1, why: '자막 모양이 좋아서'}).item;
  const drawer = {items: [item]};
  assert.equal(picksWaitingPrompt(drawer).length, 1);
  assert.match(renderList(drawer), /AI가 프롬프트를 쓸 차례 1개/);
  assert.match(setPickPrompt(item, 1, {take: '아래에서 0.2초 밀어 올림', prompt: 'p'}).error, /두고 올 것/);
  const done = setPickPrompt(item, 1, {take: '아래에서 0.2초 밀어 올림', leave: '그 채널 캐릭터·문구', prompt: '프레임 0~6: ...'}).item;
  assert.equal(picksWaitingPrompt({items: [done]}).length, 0);
  const show = renderShow(done);
  assert.match(show, /대표님: 자막 모양이 좋아서/);
  assert.match(show, /두고 올 것: 그 채널 캐릭터·문구/);
  assert.match(show, /대표 그림: a\.jpg/);
});

test('새 항목 번호는 같은 날 순번, 저장하고 다시 읽으면 같다', () => {
  const now = new Date('2026-12-06T10:00:00+09:00');
  assert.equal(nextDrawerId([], now), 'dd-20261206-1');
  assert.equal(nextDrawerId([{id: 'dd-20261206-1'}, {id: 'dd-20261205-4'}], now), 'dd-20261206-2');
  const dir = mkdtempSync(join(tmpdir(), 'drawer-'));
  try {
    assert.deepEqual(loadDrawer(dir), {items: []});
    saveDrawer(dir, {items: [{id: 'dd-20261206-1', picks: []}]});
    assert.equal(loadDrawer(dir).items[0].id, 'dd-20261206-1');
  } finally { rmSync(dir, {recursive: true, force: true}); }
});
