// 롱폼 끝 화면 자리 검사(2026-12-04 사용자 결정: 끝 화면 자리 + 바탕 허용)의 판정 부분.
import test from 'node:test';
import assert from 'node:assert/strict';
import {judgeEndScreen} from '../check-end-screen.mjs';

const screen = {width: 1920, height: 1080};
const slotL = {left: 96, top: 150, right: 736, bottom: 510};
const slotR = {left: 1184, top: 150, right: 1824, bottom: 510};

test('judgeEndScreen: 끝 화면 자리 표시가 없으면 막는다', () => {
  const issues = judgeEndScreen({slots: [], items: [], screen, time: 410});
  assert.equal(issues[0].kind, 'no-end-slot');
});

test('judgeEndScreen: 자리와 겹치는 글자·그림은 막고, 화면 전체 바탕(85% 이상)과 자리 밖 글자는 통과시킨다', () => {
  const items = [
    {kind: 'graphic', selector: 'div.bg', rect: {left: 0, top: 0, right: 1920, bottom: 1080}},
    {kind: 'graphic', selector: 'img.prev-scene', rect: {left: 0, top: 0, right: 1920, bottom: 1000}},
    {kind: 'text', text: '집에 있는 영어 라벨 하나', selector: 'p', rect: {left: 700, top: 940, right: 1240, bottom: 1000}},
    {kind: 'text', text: '다음 편', selector: 'h2', rect: {left: 300, top: 300, right: 500, bottom: 360}},
    {kind: 'graphic', selector: 'img.sticker', rect: {left: 1700, top: 450, right: 1900, bottom: 650}},
    {kind: 'graphic', selector: 'div.edge', rect: {left: 736, top: 150, right: 760, bottom: 510}},
  ];
  const issues = judgeEndScreen({slots: [slotL, slotR], items, screen, time: 412});
  assert.deepEqual(issues.map((i) => i.detail), [
    '글자 "다음 편"가 끝 화면 자리와 겹칩니다',
    '그림·상자(img.sticker)가 끝 화면 자리와 겹칩니다',
  ]);
});
