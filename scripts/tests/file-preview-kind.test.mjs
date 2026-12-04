// 연결 지도 파일 미리보기: 그림·영상은 그대로, 이진 파일은 글자로 읽지 않고, 코드 설명은 줄 단위로(2026-12-05).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {headerCommentLines, looksBinary, mediaKindOf, mimeOf} from '../file-preview-kind.mjs';

test('그림·영상·소리·PDF는 종류를 가르고 글자 파일은 null', () => {
  assert.equal(mediaKindOf('public/reference/anthropic_intro.gif'), 'image');
  assert.equal(mediaKindOf('a/B.MP4'), 'video');
  assert.equal(mediaKindOf('x.wav'), 'audio');
  assert.equal(mediaKindOf('doc.pdf'), 'pdf');
  assert.equal(mediaKindOf('scripts/workflow-map.mjs'), null);
  assert.equal(mimeOf('x.gif'), 'image/gif');
});

test('앞부분에 0 바이트가 있으면 이진 파일', () => {
  assert.equal(looksBinary(Buffer.from([71, 73, 70, 0, 1])), true);
  assert.equal(looksBinary(Buffer.from('안녕 hello', 'utf8')), false);
  assert.equal(looksBinary(null), false);
});

test('코드 맨 위 설명 주석을 줄마다 꺼낸다', () => {
  assert.deepEqual(headerCommentLines('#!/usr/bin/env node\n// 첫 줄\n//둘째 줄\nimport x from "y";\n// 아래 주석'), ['첫 줄', '둘째 줄']);
  assert.deepEqual(headerCommentLines('import x;'), []);
  assert.equal(headerCommentLines(Array(30).fill('// a').join('\n')).length, 14);
});

test('연결 지도 화면에 뒤로 버튼·반영 완료 접기·코드 설명 줄이 들어 있다', () => {
  const src = fs.readFileSync(new URL('../workflow-map.mjs', import.meta.url), 'utf8');
  for (const has of ['id="drawer-back"', 'disc-applied-toggle', 'code-desc-line']) assert.ok(src.includes(has), has);
});
