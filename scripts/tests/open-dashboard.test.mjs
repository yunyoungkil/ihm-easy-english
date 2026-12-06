import test from 'node:test';
import assert from 'node:assert/strict';
import {isServerStale, judgeClientCheck} from '../open-dashboard.mjs';

test('바탕화면 실행기: 코드가 서버보다 새로우면 다시 켠다', () => {
  assert.equal(isServerStale(1000, [500, 900]), false);
  assert.equal(isServerStale(1000, [500, 1500]), true);
  assert.equal(isServerStale(NaN, [1500]), false, '켜진 시각을 모르면 건드리지 않는다');
  assert.equal(isServerStale(1000, [NaN]), false);
});

test('바탕화면 실행기: 끝 코드 0과 통과 문구가 둘 다 있어야 통과', () => {
  assert.equal(judgeClientCheck(0, 'ok\nALL CLIENT TABS AND FUNCTIONS VERIFIED\n'), true);
  assert.equal(judgeClientCheck(1, 'ALL CLIENT TABS AND FUNCTIONS VERIFIED'), false);
  assert.equal(judgeClientCheck(0, 'HTTP Response Client JS length: 10'), false);
  assert.equal(judgeClientCheck(null, ''), false);
});
