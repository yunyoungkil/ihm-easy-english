// 대화 중 대표님 글 알림 훅(2026-12-06 대표님: "내가 말하기 전에 네가 먼저 알아서 처리해야 하는 거 아님?").
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {ownerWaiting, renderOwnerWatch, runOwnerWatch, TOOL_THROTTLE_MS} from '../owner-comment-watch.mjs';

const owner = (text, at) => ({text, by: '대표님', at});
const ai = (text, at) => ({text, by: 'AI', at});

test('ownerWaiting: 마지막 글이 대표님인 메모·아이디어 코멘트·할 일 코멘트·논의와 AI가 답 안 한 대표님 새 아이디어를 모두 찾는다', () => {
  const store = {
    items: [
      {id: 'feature-1', title: '답 안 함', comments: [ai('제안', '2026-12-06T18:35'), owner('알아서 해', '2026-12-06T19:20')]},
      {id: 'feature-2', title: '답함', comments: [owner('질문', '2026-12-06T10:00'), ai('답', '2026-12-06T11:00')]},
    ],
    ideaComments: {'idea-x': {title: '아이디어 줄', comments: [owner('이건?', '2026-12-06T12:00')]}},
    todoComments: {'todo-y': {title: '할 일 줄', comments: [ai('끝', '2026-12-06T12:00')]}},
  };
  const discussions = [{id: 'd1', title: '서랍', comments: {'proposal.0': {targetText: '넣기', comments: [owner('링크 칸 추가', '2026-12-06T19:38')]}}}];
  const ideaMemos = [{date: '2026-12-06', who: '대표님', title: '새 생각', idea: '새 생각 전문', pending: true}];
  const w = ownerWaiting({store, discussions, ideaMemos});
  assert.deepEqual(w.map((x) => x.where).sort(), ['논의', '대표님 새 아이디어', '메모', '아이디어 코멘트'].sort());
  assert.ok(!w.some((x) => x.ref === 'feature-2'), 'AI가 답한 줄은 빠진다');
  assert.equal(w[0].ref, 'd1#proposal.0', '최근 글이 위');
});

test('renderOwnerWatch: 대표님이 글 보낼 때는 새 글은 내용까지·이미 띄운 글은 제목만, 작업 중에는 새 글만', () => {
  const w = [{fp: 'a@1', where: '메모', ref: 'a', title: '제목A', text: '내용A', at: '2026-12-06T19:20'}, {fp: 'b@1', where: '논의', ref: 'b', title: '제목B', text: '내용B', at: '2026-12-06T19:00'}];
  const first = renderOwnerWatch(w, [], {mode: 'prompt'});
  assert.match(first, /🆕 새로 2건/);
  assert.match(first, /내용A/);
  const again = renderOwnerWatch(w, ['a@1', 'b@1'], {mode: 'prompt'});
  assert.doesNotMatch(again, /🆕/);
  assert.match(again, /- \[메모\] 제목A/);
  assert.equal(renderOwnerWatch(w, ['a@1', 'b@1'], {mode: 'tool'}), '', '작업 중엔 새 글이 없으면 조용히');
  assert.match(renderOwnerWatch(w, ['a@1'], {mode: 'tool'}), /내용B/);
  assert.equal(renderOwnerWatch([], [], {mode: 'prompt'}), '', '기다리는 글이 없으면 조용히');
});

test('runOwnerWatch: 띄운 글은 다시 새 글로 안 띄우고, 작업 중 확인은 3분에 한 번만', () => {
  const dir = mkdtempSync(join(tmpdir(), 'owner-watch-'));
  try {
    mkdirSync(join(dir, '.git'));
    mkdirSync(join(dir, 'knowledge', 'workflow-map'), {recursive: true});
    writeFileSync(join(dir, 'knowledge', 'workflow-map', 'discussions.json'), '[]');
    const store = {version: 1, items: [{id: 'bug-1', title: '버그', status: 'open', comments: [owner('왜 이래?', '2026-12-06T20:00')]}]};
    writeFileSync(join(dir, 'knowledge', 'work-memos.json'), JSON.stringify(store));
    const t0 = new Date('2026-12-06T11:00:00Z');
    assert.match(runOwnerWatch({dir, mode: 'prompt', now: t0}), /🆕 \[메모\] 버그/);
    assert.equal(runOwnerWatch({dir, mode: 'tool', now: new Date(t0.getTime() + 60 * 1000)}), '', '3분 안 → 조용히');
    // 대표님이 새 글을 더 달면 작업 중에도 띄운다(3분 지난 뒤)
    store.items[0].comments.push(owner('하나 더', '2026-12-06T20:05'));
    writeFileSync(join(dir, 'knowledge', 'work-memos.json'), JSON.stringify(store));
    assert.match(runOwnerWatch({dir, mode: 'tool', now: new Date(t0.getTime() + TOOL_THROTTLE_MS + 1000)}), /하나 더/);
    assert.ok(JSON.parse(readFileSync(join(dir, '.git', 'owner-comment-seen.json'), 'utf8')).seen.includes('bug-1@2026-12-06T20:05'));
  } finally { rmSync(dir, {recursive: true, force: true}); }
});

test('훅 연결: 대표님 글을 보낼 때와 작업 중(명령·파일 쓰기 뒤) 둘 다 이 검사가 돈다', () => {
  const s = JSON.parse(readFileSync('.claude/settings.json', 'utf8'));
  assert.ok(JSON.stringify(s.hooks.UserPromptSubmit).includes('owner-comment-watch.mjs\\" --prompt'));
  assert.ok(JSON.stringify(s.hooks.PostToolUse).includes('owner-comment-watch.mjs\\" --tool'));
});

test('ownerWaiting: 지식서랍 분석 요청(analysisRequestedAt)이 걸린 카드를 AI 알림 목록에 포함한다', () => {
  const drawerItems = [
    {id: 'dd-1', title: '요청된 카드', categories: ['강의·노하우'], intent: '핵심 분석', analysisRequestedAt: '2026-12-08T21:40:00+09:00'},
    {id: 'dd-2', title: '숨김 카드', hidden: true, analysisRequestedAt: '2026-12-08T21:41:00+09:00'},
    {id: 'dd-3', title: '일반 카드', categories: ['색·배색']},
  ];
  const w = ownerWaiting({drawerItems});
  assert.equal(w.length, 1);
  assert.equal(w[0].where, '지식서랍 분석 요청');
  assert.equal(w[0].ref, 'dd-1');
  assert.match(w[0].text, /강의·노하우/);
});
