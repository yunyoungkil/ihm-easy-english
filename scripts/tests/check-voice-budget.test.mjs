// 실제 음성 길이 검사(2026-12-04 사용자: 음성이 장면보다 길면 렌더 전에 막는다).
import test from 'node:test';
import assert from 'node:assert/strict';
import {judgeVoiceBudget, parseVoiceClips, parseScenes, readTotalSeconds} from '../check-voice-budget.mjs';

test('judgeVoiceBudget: 음성 파일이 잡아 둔 길이보다 길면 잘림, 앞 음성이 안 끝났는데 다음이 시작하면 겹침으로 막는다', () => {
  const issues = judgeVoiceBudget({clips: [
    {id: 'v1', start: 0, duration: 2.0, actual: 2.8},
    {id: 'v2', start: 2.5, duration: 3.0, actual: 3.0},
    {id: 'v3', start: 5.0, duration: 1.0, actual: 1.0},
  ]});
  assert.deepEqual(issues.map((i) => i.kind), ['clip-cut', 'clip-overlap']);
  assert.match(issues[0].detail, /0\.8초가 잘립니다/);
});

test('judgeVoiceBudget: 장면 끝을 넘는 음성은 막고, 겹친 장면 중에는 가장 늦게 시작한 장면으로 보며, 통 음성은 장면 대신 시간표로 본다', () => {
  const scenes = [{id: 'scene-01', start: 3.6, end: 7.3}, {id: 'scene-02', start: 7.1, end: 10.8}];
  const ok = judgeVoiceBudget({clips: [{id: 'v02', start: 7.3, duration: 2.1, actual: 2.1}], scenes, total: 20});
  assert.deepEqual(ok, [], '전환으로 겹친 장면에서는 새 장면 기준');
  const over = judgeVoiceBudget({clips: [{id: 'v03', start: 9.0, duration: 2.5, actual: 2.5}], scenes, total: 20});
  assert.equal(over[0].kind, 'scene-overrun');
  const master = judgeVoiceBudget({clips: [{id: 'master', start: 0, duration: 100, actual: 100}], scenes, total: 100,
    timeline: {cuts: [{id: 'cut-01', end: 16, cues: {k01: {start: 1, end: 16.5}, beatAt: 3}}]}});
  assert.deepEqual(master.map((i) => i.kind), ['cut-overrun'], '통 음성은 컷 시간표로 넘침을 잡는다');
  const past = judgeVoiceBudget({clips: [{id: 'v9', start: 9, duration: 2, actual: 2}], total: 10});
  assert.equal(past[0].kind, 'past-end');
});

test('parseVoiceClips·parseScenes·readTotalSeconds: 음성 묶음이거나 음성 폴더의 파일만 음성으로 본다', () => {
  const html = '<div id="root" data-composition-id="ep" data-duration="40"><div id="scene-00" data-start="0" data-duration="3.5"></div>'
    + '<audio id="ko-c00" src="assets/voice-clean/c00.wav" data-start="0.1" data-duration="3.2">'
    + '<audio id="n1" src="assets/a/n1.wav" data-audio-group="voiceover" data-start="4" data-duration="1">'
    + '<audio id="bgm" src="assets/bgm/t.mp3" data-start="0" data-duration="40"></div>';
  assert.deepEqual(parseVoiceClips(html).map((c) => c.id), ['ko-c00', 'n1']);
  assert.deepEqual(parseScenes(html), [{id: 'scene-00', start: 0, end: 3.5}]);
  assert.equal(readTotalSeconds(html), 40);
});
