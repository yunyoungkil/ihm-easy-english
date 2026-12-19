import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {
  addWorkMemo,
  dueWorkMemos,
  normalizeCheckOn,
  setWorkMemoCheckOn,
  addWorkMemoComment,
  applyDiscussionComment,
  discussionThreadsForView,
  missingDiscussionParts,
  renderWorkMemoBrief as renderBriefWithDiscussions,
  unansweredDiscussionComments,
  applyOwnerBug,
  applyOwnerCode,
  applyOwnerComment,
  applyOwnerIdea,
  needsAnswer,
  ownerBugLockReason,
  ownerCodeLockReason,
  ownerIdeaLockReason,
  parseIdeaMemo,
  commentLockReason,
  ideaKeyOf,
  todoKeyOf,
  withCommentLocks,
  setWorkMemoRoute,
  countUnanswered,
  workMemoLine,
  closeWorkMemo,
  loadWorkMemos,
  memoBadgeText,
  openMemosByStage,
  openWorkMemos,
  renderWorkMemoBrief,
  renderWorkMemoHook,
  renderWorkMemoSection,
  saveWorkMemos,
  summarizeWorkMemos,
} from '../work-memo.mjs';

const NOW = new Date('2026-12-05T08:30:00Z'); // 한국 시각 12/05 17:30
const base = {now: NOW, pc: 'TEST-PC', ai: 'Claude 시험', source: '시험'};

test('loadWorkMemos: 파일이 없으면 빈 메모장을 돌려주고, 있으면 그대로 읽는다', () => {
  const dir = mkdtempSync(join(tmpdir(), 'work-memo-'));
  try {
    assert.deepEqual(loadWorkMemos(dir), {version: 1, items: []});
    mkdirSync(join(dir, 'knowledge'), {recursive: true});
    const store = addWorkMemo({version: 1, items: []}, {...base, kind: 'bug', title: '시험 버그'});
    saveWorkMemos(dir, store);
    const raw = readFileSync(join(dir, 'knowledge', 'work-memos.json'), 'utf8');
    assert.ok(raw.endsWith('}\n'), '끝에 줄바꿈이 있어야 한다');
    assert.equal(loadWorkMemos(dir).items[0].title, '시험 버그');
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('실제 메모장 파일의 칸 이름과 종류가 이 도구가 쓰는 것과 같다', () => {
  const root = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
  const real = loadWorkMemos(root);
  assert.ok(real.items.length > 0);
  for (const it of real.items) {
    for (const key of ['id', 'kind', 'title', 'detail', 'stageIds', 'createdAt', 'pc', 'ai', 'source', 'status', 'doneAt', 'evidence']) {
      assert.ok(key in it, `${it.id}에 ${key} 칸이 있어야 한다`);
    }
    assert.ok(['bug', 'feature', 'test', 'code'].includes(it.kind));
    assert.ok(['open', 'done'].includes(it.status));
  }
});

test('addWorkMemo: 번호는 종류·날짜별로 이어서 붙고 원본은 바뀌지 않는다', () => {
  const empty = {version: 1, items: []};
  const a = addWorkMemo(empty, {...base, kind: 'bug', title: '첫 버그', stageIds: ['Y1', 'Y1', 'S_REVIEW']});
  const b = addWorkMemo(a, {...base, kind: 'bug', title: '둘째 버그'});
  const c = addWorkMemo(b, {...base, kind: 'test', checkOn: '2026-12-07', title: '첫 테스트'});
  assert.equal(empty.items.length, 0, '원본은 그대로');
  assert.deepEqual(b.items.map((i) => i.id), ['bug-20261205-1', 'bug-20261205-2']);
  assert.equal(c.items[2].id, 'test-20261205-1');
  assert.deepEqual(a.items[0].stageIds, ['Y1', 'S_REVIEW']);
  assert.equal(a.items[0].createdAt, '2026-12-05T17:30:00+09:00');
  assert.equal(a.items[0].status, 'open');
  assert.equal(a.items[0].evidence, null);
  const nextDay = addWorkMemo(c, {...base, now: new Date('2026-12-06T08:00:00Z'), kind: 'bug', title: '다음 날'});
  assert.equal(nextDay.items.at(-1).id, 'bug-20261206-1');
});

test('addWorkMemo: 모르는 종류와 빈 제목은 쉬운 말로 거절한다', () => {
  assert.throws(() => addWorkMemo({items: []}, {...base, kind: 'idea', title: '가'}), /메모 종류/);
  assert.throws(() => addWorkMemo({items: []}, {...base, kind: 'bug', title: '   '}), /제목이 비어/);
  assert.throws(() => addWorkMemo({items: []}, {...base, kind: 'bug'}), /제목이 비어/);
});

test('closeWorkMemo: 근거가 없으면 끝낼 수 없고, 근거가 있으면 끝남·시각·근거가 적힌다', () => {
  const store = addWorkMemo({version: 1, items: []}, {...base, kind: 'test', checkOn: '2026-12-07', title: '끝단까지 돌려 보기'});
  const id = store.items[0].id;
  assert.throws(() => closeWorkMemo(store, id, {evidence: '', now: NOW}), /근거/);
  assert.throws(() => closeWorkMemo(store, id, {evidence: '   ', now: NOW}), /근거/);
  assert.throws(() => closeWorkMemo(store, id, {now: NOW}), /근거/);
  assert.throws(() => closeWorkMemo(store, 'nope-1', {evidence: '있음', now: NOW}), /찾지 못/);
  const closed = closeWorkMemo(store, id, {evidence: '실제로 한 번 돌려 통과', now: NOW});
  assert.equal(closed.items[0].status, 'done');
  assert.equal(closed.items[0].evidence, '실제로 한 번 돌려 통과');
  assert.equal(closed.items[0].doneAt, '2026-12-05T17:30:00+09:00');
  assert.equal(store.items[0].status, 'open', '원본은 그대로');
  assert.throws(() => closeWorkMemo(closed, id, {evidence: '또', now: NOW}), /이미 끝/);
});

test('summarize·openMemosByStage·memoBadgeText: 열린 것만 종류별로 센다', () => {
  let store = {version: 1, items: []};
  store = addWorkMemo(store, {...base, kind: 'bug', title: 'a', stageIds: ['Y1']});
  store = addWorkMemo(store, {...base, kind: 'test', checkOn: '2026-12-07', title: 'b', stageIds: ['Y1', 'S_REVIEW']});
  store = addWorkMemo(store, {...base, kind: 'test', checkOn: '2026-12-07', title: 'c', stageIds: ['Y1']});
  store = closeWorkMemo(store, 'bug-20261205-1', {evidence: '확인', now: NOW});
  assert.deepEqual(summarizeWorkMemos(store), {bug: 0, feature: 0, test: 2, code: 0});
  assert.equal(openWorkMemos(store).length, 2);
  assert.deepEqual(openMemosByStage(store).Y1, {bug: 0, feature: 0, test: 2, code: 0});
  assert.equal(memoBadgeText(openMemosByStage(store).Y1), '🧪2');
  assert.equal(memoBadgeText(undefined), '');
});

test('renderWorkMemoBrief: 개수 줄과 열린 메모 한 줄씩, 열린 것이 없으면 빈 글', () => {
  let store = {version: 1, items: []};
  assert.equal(renderWorkMemoBrief(store), '');
  assert.equal(renderWorkMemoSection(store), '');
  store = addWorkMemo(store, {...base, kind: 'bug', title: '버그 하나', stageIds: ['Y1']});
  store = addWorkMemo(store, {...base, kind: 'bug', title: '버그 둘'});
  store = addWorkMemo(store, {...base, kind: 'feature', title: '기능 하나'});
  store = addWorkMemo(store, {...base, kind: 'test', checkOn: '2026-12-07', title: '테스트 하나', stageIds: ['S_REVIEW']});
  const brief = renderWorkMemoBrief(store, {max: 8, now: NOW});
  const lines = brief.split('\n');
  assert.equal(lines[0], '열린 메모: 🐞 버그 2 · ✨ 기능 1 · 🧪 테스트 1');
  assert.equal(lines[1], '🐞 [Y1] 버그 하나 (bug-20261205-1)');
  assert.ok(lines.includes('✨ 기능 하나 (feature-20261205-1)'));
  assert.equal(lines.length, 5);
  const short = renderWorkMemoBrief(store, {max: 2, now: NOW});
  assert.ok(short.includes('그 밖에 2개'));
  const done = closeWorkMemo(store, 'bug-20261205-1', {evidence: '확인', now: NOW});
  assert.ok(!renderWorkMemoBrief(done, {now: NOW}).includes('버그 하나'));
});

test('renderWorkMemoHook: 대화 시작 훅 JSON 모양이고 열린 메모가 안내문에 들어간다', () => {
  const store = addWorkMemo({version: 1, items: []}, {...base, kind: 'bug', title: '훅 시험'});
  const out = JSON.parse(renderWorkMemoHook(store));
  assert.equal(out.hookSpecificOutput.hookEventName, 'SessionStart');
  assert.ok(out.hookSpecificOutput.additionalContext.includes('열린 메모: 🐞 버그 1'));
  assert.ok(out.hookSpecificOutput.additionalContext.includes('훅 시험'));
  const empty = JSON.parse(renderWorkMemoHook({version: 1, items: []}));
  assert.equal(empty.hookSpecificOutput.additionalContext, '');
});

test('CLI: add → list → done 이 실제 파일에 반영된다(근거 없이 끝내기는 실패)', async () => {
  const {spawnSync} = await import('node:child_process');
  const root = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
  const dir = mkdtempSync(join(tmpdir(), 'work-memo-cli-'));
  try {
    mkdirSync(join(dir, 'scripts'), {recursive: true});
    mkdirSync(join(dir, 'knowledge'), {recursive: true});
    for (const f of ['work-memo.mjs', 'growth-rules.mjs', 'studio-reach.mjs', 'site-codes.mjs']) {
      writeFileSync(join(dir, 'scripts', f), readFileSync(join(root, 'scripts', f)));
    }
    const run = (...args) => spawnSync(process.execPath, [join(dir, 'scripts', 'work-memo.mjs'), ...args], {encoding: 'utf8'});
    const noDetail = run('add', '--kind=test', '--title=설명 없는 메모');
    assert.notEqual(noDetail.status, 0, '설명 없이 적으면 화면에 (자세한 내용 없음)이 뜬다');
    assert.ok(noDetail.stderr.includes('--detail'));
    const added = run('add', '--kind=test', '--check-on=2026-12-07', '--title=끝까지 돌려 보기', '--detail=무엇을 어떻게 확인할지', '--stage=Y1');
    assert.equal(added.status, 0, added.stderr);
    const file = join(dir, 'knowledge', 'work-memos.json');
    const id = JSON.parse(readFileSync(file, 'utf8')).items[0].id;
    assert.match(id, /^test-\d{8}-1$/);
    assert.ok(run('list').stdout.includes('끝까지 돌려 보기'));
    const noProof = run('done', id);
    assert.notEqual(noProof.status, 0);
    assert.ok(noProof.stderr.includes('근거'));
    assert.equal(run('done', id, '--evidence=실제로 돌려 통과').status, 0);
    assert.equal(JSON.parse(readFileSync(file, 'utf8')).items[0].status, 'done');
    assert.ok(run('brief').stdout.includes('열린 메모가 없습니다'));
  } finally {
    rmSync(dir, {recursive: true, force: true});
  }
});

test('addWorkMemoComment: 코멘트가 이어 붙고, 빈 글·없는 메모·모르는 글쓴이는 거절하며, 원본과 다른 칸은 그대로다', () => {
  const store = addWorkMemo({version: 1, items: []}, {...base, kind: 'bug', title: '코멘트 시험', stageIds: ['Y1']});
  const id = store.items[0].id;
  const a = addWorkMemoComment(store, id, {text: '  첫 코멘트  ', by: '대표님', now: NOW});
  const b = addWorkMemoComment(a, id, {text: '답변입니다', now: NOW});
  assert.equal(store.items[0].comments, undefined, '원본은 그대로');
  assert.deepEqual(a.items[0].comments, [{text: '첫 코멘트', by: '대표님', at: '2026-12-05T17:30:00+09:00'}]);
  assert.deepEqual(b.items[0].comments.map((c) => c.by), ['대표님', 'AI'], '글쓴이 기본값은 AI');
  assert.equal(b.items[0].title, '코멘트 시험');
  assert.throws(() => addWorkMemoComment(store, id, {text: '   ', now: NOW}), /코멘트가 비어/);
  assert.throws(() => addWorkMemoComment(store, id, {now: NOW}), /코멘트가 비어/);
  assert.throws(() => addWorkMemoComment(store, 'nope-1', {text: '있음', now: NOW}), /찾지 못/);
  assert.throws(() => addWorkMemoComment(store, id, {text: '있음', by: '누군가', now: NOW}), /대표님 .{1,3} AI/);
});

test('대표님 코멘트에 답하지 않은 메모는 한 줄 끝과 머리줄에 표시되고, 답하면 사라진다', () => {
  let store = addWorkMemo({version: 1, items: []}, {...base, kind: 'bug', title: '답할 것', stageIds: ['Y1']});
  store = addWorkMemo(store, {...base, kind: 'bug', title: '조용한 것'});
  assert.equal(countUnanswered(store), 0);
  assert.equal(renderWorkMemoBrief(store).split('\n')[0], '열린 메모: 🐞 버그 2 · ✨ 기능 0 · 🧪 테스트 0');
  const asked = addWorkMemoComment(store, 'bug-20261205-2', {text: '이거 먼저 봐 주세요', by: '대표님', now: NOW});
  assert.equal(countUnanswered(asked), 1);
  const lines = renderWorkMemoBrief(asked).split('\n');
  assert.ok(lines[0].endsWith(' · 💬 답할 코멘트 1'), lines[0]);
  assert.equal(lines[1], '🐞 조용한 것 (bug-20261205-2) · 💬 대표님 코멘트 답 필요', '답할 것이 먼저 나온다');
  assert.ok(workMemoLine(asked.items[1]).endsWith(' · 💬 대표님 코멘트 답 필요'));
  assert.ok(!workMemoLine(asked.items[0]).includes('답 필요'));
  const answered = addWorkMemoComment(asked, 'bug-20261205-2', {text: '확인했습니다', now: NOW});
  assert.equal(countUnanswered(answered), 0);
  assert.ok(!renderWorkMemoBrief(answered).includes('답 필요'));
  const closed = closeWorkMemo(asked, 'bug-20261205-2', {evidence: '봤음', now: NOW});
  assert.equal(countUnanswered(closed), 0, '끝난 메모는 세지 않는다');
});

test('서버 코멘트 통로(2026-12-05): 달기·고치기가 applyOwnerComment 한 곳을 거치고, 아이디어 상태는 메모 표에서 읽는다', () => {
  const root = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
  const server = readFileSync(join(root, 'scripts', 'youtube-analytics-server.mjs'), 'utf8');
  const start = server.indexOf("url.pathname === '/api/workflow-map/work-memo-comment'");
  assert.ok(start > 0, '통로가 있어야 한다');
  const block = server.slice(start, start + 1500);
  assert.ok(block.includes('applyOwnerComment') && block.includes('parseIdeaMemo') && block.includes('saveWorkMemos'));
});

test('setWorkMemoRoute: 처리 길을 정하고, 모르는 길·없는 메모는 거절하며, 길을 바꾸면 옛 논의 표시는 지워진다', () => {
  const store = addWorkMemo({version: 1, items: []}, {...base, kind: 'feature', title: '길 시험', stageIds: ['Y1']});
  const id = store.items[0].id;
  assert.equal(store.items[0].route, undefined, '길을 안 주면 칸을 만들지 않는다(미정)');
  const moved = setWorkMemoRoute(store, id, {route: 'discussion', movedTo: 'disc-2026-12-05-x'});
  assert.equal(moved.items[0].route, 'discussion');
  assert.equal(moved.items[0].movedTo, 'disc-2026-12-05-x');
  assert.equal(store.items[0].route, undefined, '원본은 그대로');
  const now = setWorkMemoRoute(moved, id, {route: 'now'});
  assert.equal(now.items[0].route, 'now');
  assert.equal('movedTo' in now.items[0], false);
  assert.throws(() => setWorkMemoRoute(store, id, {route: '몰라'}), /처리 길/);
  assert.throws(() => setWorkMemoRoute(store, id, {}), /처리 길/);
  assert.throws(() => setWorkMemoRoute(store, 'nope-1', {route: 'now'}), /찾지 못/);
  assert.equal(workMemoLine(now.items[0]), '✨ [Y1] ⚡ 길 시험 (feature-20261205-1)');
  assert.ok(renderWorkMemoBrief(now).includes('✨ [Y1] ⚡ 길 시험'));
});

test('addWorkMemo: 처리 길과 AI 첫 코멘트를 한 번에 적을 수 있고, 모르는 길은 거절한다', () => {
  const s = addWorkMemo({version: 1, items: []}, {...base, kind: 'test', checkOn: '2026-12-07', title: '한 번에', route: 'decision', comment: '  이 방향이 맞는지 봐 주세요 '});
  assert.equal(s.items[0].route, 'decision');
  assert.deepEqual(s.items[0].comments, [{text: '이 방향이 맞는지 봐 주세요', by: 'AI', at: '2026-12-05T17:30:00+09:00'}]);
  assert.equal(countUnanswered(s), 0, 'AI가 먼저 단 코멘트는 답할 것으로 세지 않는다');
  const plain = addWorkMemo({version: 1, items: []}, {...base, kind: 'test', checkOn: '2026-12-07', title: '그냥'});
  assert.equal('route' in plain.items[0], false);
  assert.equal('comments' in plain.items[0], false);
  assert.throws(() => addWorkMemo({items: []}, {...base, kind: 'bug', title: '가', route: 'later'}), /처리 길/);
});

const LATER = new Date('2026-12-05T09:00:00Z');
const memoWithOwnerComment = () => {
  const store = addWorkMemo({version: 1, items: []}, {...base, kind: 'bug', title: '고치기 시험', comment: 'AI 첫 말'});
  return applyOwnerComment(store, [], {id: 'bug-20261205-1', text: '처음 말'}, {now: NOW}).store;
};

test('applyOwnerComment: 대표님 이름으로 달리고, 빈 글은 400, 없는 메모는 404', () => {
  const store = memoWithOwnerComment();
  assert.deepEqual(store.items[0].comments.at(-1), {text: '처음 말', by: '대표님', at: '2026-12-05T17:30:00+09:00'});
  assert.equal(applyOwnerComment(store, [], {id: 'bug-20261205-1', text: '  '}).status, 400);
  assert.equal(applyOwnerComment(store, [], {text: '가'}).status, 400);
  assert.equal(applyOwnerComment(store, [], {id: 'bug-0', text: '가'}).status, 404);
});

test('대표님 코멘트 고치기: AI가 아직 받지 않았으면 고쳐지고 원본은 그대로다', () => {
  const store = memoWithOwnerComment();
  const out = applyOwnerComment(store, [], {id: 'bug-20261205-1', text: '고친 말', index: 1, at: '2026-12-05T17:30:00+09:00'}, {now: LATER});
  assert.equal(out.status, 200);
  assert.equal(out.store.items[0].comments[1].text, '고친 말');
  assert.equal(out.store.items[0].comments[1].editedAt, '2026-12-05T18:00:00+09:00');
  assert.equal(out.comments[1].lock, '');
  assert.equal(store.items[0].comments[1].text, '처음 말');
});

test('대표님 코멘트 고치기 잠금: AI가 답한 뒤·끝난 메모·AI 코멘트·그 사이 바뀐 경우는 409', () => {
  const store = memoWithOwnerComment();
  const req = {id: 'bug-20261205-1', text: '고친 말', index: 1, at: '2026-12-05T17:30:00+09:00'};
  const answered = addWorkMemoComment(store, req.id, {text: '처리했습니다', now: LATER});
  const a = applyOwnerComment(answered, [], req);
  assert.equal(a.status, 409);
  assert.match(a.error, /AI가 이미/);
  const closed = closeWorkMemo(store, req.id, {evidence: '확인', now: LATER});
  assert.match(applyOwnerComment(closed, [], req).error, /끝난/);
  assert.match(applyOwnerComment(store, [], {...req, index: 0, at: store.items[0].comments[0].at}).error, /대표님이 단/);
  assert.equal(applyOwnerComment(store, [], {...req, at: '2026-12-05T00:00:00+09:00'}).status, 409);
  assert.equal(applyOwnerComment(store, [], {...req, index: 9}).status, 404);
  // 답을 받은 뒤 새로 단 코멘트는 다시 고칠 수 있다
  const again = applyOwnerComment(answered, [], {id: req.id, text: '새 말'}, {now: LATER}).store;
  const locks = withCommentLocks(again.items[0].comments, {closed: false}).map((c) => Boolean(c.lock));
  assert.deepEqual(locks, [false, true, false, false]); // 잠금 표시는 대표님 코멘트에만: 답받은 것은 잠기고 새것은 열림
  assert.equal(commentLockReason(again.items[0].comments, 3, {closed: false}), '');
});

test('아이디어 코멘트: 대기 중이면 달고 고치며, 끝난 아이디어는 잠기고, AI가 답할 때까지 브리핑에 뜬다', () => {
  const idea = {date: '2026-11-28', who: '대표님', idea: '**"댓글 고정 자동화"** 설명', title: '댓글 고정 자동화', pending: true};
  const key = ideaKeyOf(idea);
  assert.match(key, /^idea-2026-11-28-[0-9a-f]{10}$/);
  assert.equal(ideaKeyOf({...idea, status: '적용', pending: false}), key, '상태가 바뀌어도 같은 열쇠');
  const empty = {version: 1, items: []};
  const added = applyOwnerComment(empty, [idea], {ideaKey: key, text: '이거 먼저'}, {now: NOW});
  assert.equal(added.status, 200);
  assert.equal(added.store.ideaComments[key].comments[0].by, '대표님');
  const brief = renderWorkMemoBrief(added.store);
  assert.ok(brief.includes('댓글 고정 자동화') && brief.includes(key) && brief.includes('답 필요'));
  const edit = {ideaKey: key, text: '이건 나중에', index: 0, at: '2026-12-05T17:30:00+09:00'};
  assert.equal(applyOwnerComment(added.store, [idea], edit, {now: LATER}).store.ideaComments[key].comments[0].text, '이건 나중에');
  assert.match(applyOwnerComment(added.store, [{...idea, pending: false}], edit).error, /끝난/);
  assert.equal(applyOwnerComment(added.store, [], edit).status, 404);
  const replied = addWorkMemoComment(added.store, key, {text: '알겠습니다', now: LATER});
  assert.equal(replied.ideaComments[key].comments[1].by, 'AI');
  assert.equal(renderWorkMemoBrief(replied), '');
  assert.match(applyOwnerComment(replied, [idea], edit).error, /AI가 이미/);
});

test('지금 할 일(고칠 것·점검·정리 후보) 코멘트: 메모함과 같이 달고, 답 전엔 고치고, 답하면 잠기고 브리핑에서 사라진다', () => {
  const item = {where: '통한 요소 누적', text: '96일 전부터 비어 있음', target: 'D14', fix: 'data/youtube/success-patterns.json'};
  const key = todoKeyOf('cleanup', item);
  assert.match(key, /^todo-cleanup-[0-9a-f]{10}$/);
  assert.equal(todoKeyOf('cleanup', {...item, text: '97일 전부터 비어 있음'}), key, '날짜 숫자가 바뀌어도 같은 열쇠');
  assert.notEqual(todoKeyOf('stale', item), key);
  const added = applyOwnerComment({version: 1, items: []}, [], {todoKey: key, todoTitle: '통한 요소 누적', text: '이거 지워도 돼?'}, {now: NOW});
  assert.equal(added.status, 200);
  assert.equal(added.store.todoComments[key].title, '통한 요소 누적');
  assert.ok(renderWorkMemoBrief(added.store).includes(`📋 [지금 할 일] 통한 요소 누적 (${key})`));
  const edit = {todoKey: key, text: '지우지 말고 이유만', index: 0, at: '2026-12-05T17:30:00+09:00'};
  assert.equal(applyOwnerComment(added.store, [], edit, {now: LATER}).store.todoComments[key].comments[0].text, '지우지 말고 이유만');
  assert.equal(applyOwnerComment(added.store, [], {todoKey: key, text: '제목 없음'}).status, 200, '이미 있는 항목엔 제목 없이도 단다');
  assert.equal(applyOwnerComment({version: 1, items: []}, [], {todoKey: key, text: '가'}).status, 400, '처음 다는데 제목이 없으면 거절');
  const replied = addWorkMemoComment(added.store, key, {text: '쓰는 곳이 있어 남깁니다', now: LATER});
  assert.equal(renderWorkMemoBrief(replied), '');
  assert.match(applyOwnerComment(replied, [], edit).error, /AI가 이미/);
});


test('AI가 먼저 다는 코멘트: 대표님 코멘트가 없는 지금 할 일·아이디어 줄에도 제목을 주면 AI가 먼저 단다', () => {
  const store = {version: 1, items: []};
  const key = todoKeyOf('cleanup', {cause: '통한 요소 누적 96일째 비어 있음'});
  assert.throws(() => addWorkMemoComment(store, key, {text: '대화 결론', by: 'AI', now: NOW}), /--title/);
  const next = addWorkMemoComment(store, key, {text: '대화 결론', by: 'AI', now: NOW, title: '통한 요소 누적'});
  assert.equal(next.todoComments[key].title, '통한 요소 누적');
  assert.deepEqual(next.todoComments[key].comments.map((c) => c.by), ['AI']);
  const idea = addWorkMemoComment(store, 'idea-2026-12-05-abcdef0123', {text: '메모', by: 'AI', now: NOW, title: '아이디어 한 줄'});
  assert.equal(idea.ideaComments['idea-2026-12-05-abcdef0123'].comments.length, 1);
  assert.throws(() => addWorkMemoComment(store, 'bug-없음', {text: 'x', by: 'AI', now: NOW, title: 't'}), /찾지 못했습니다/);
});

test('논의 과정 코멘트: 메모함과 같이 줄마다 쌓이고, 답 전엔 고치고, AI가 먼저 달 수 있고, 답할 것은 브리핑에 뜬다', () => {
  const discussions = [
    {id: 'd-open', title: '열린 논의', status: 'discussing', comments: {}},
    {id: 'd-old', title: '옛 논의', status: 'applied', comments: {'proposal.1': {text: '옛 대표님 글', targetText: '옛 문장', updatedAt: '2026-12-02T00:00:00Z'}}},
  ];
  // 옛 모양은 대표님 글 하나로 읽고, 고칠 수 없고, 답할 목록에도 안 뜬다
  const oldView = discussionThreadsForView(discussions[1])['proposal.1'];
  assert.equal(oldView.comments[0].by, '대표님');
  assert.ok(oldView.comments[0].lock);
  assert.deepEqual(unansweredDiscussionComments(discussions), []);
  // 대표님 코멘트 → 답할 목록 · 브리핑
  let out = applyDiscussionComment(discussions, {discussionId: 'd-open', targetKey: 'proposal.0', targetText: '첫 제안', text: '이건 어떻게?'}, {now: NOW});
  assert.equal(out.status, 200);
  assert.equal(unansweredDiscussionComments(out.discussions)[0].key, 'proposal.0');
  assert.match(renderBriefWithDiscussions({version: 1, items: []}, {discussions: out.discussions}), /\[논의\] 열린 논의/);
  // 답 전에는 고칠 수 있다
  const at = out.comments[0].at;
  out = applyDiscussionComment(out.discussions, {discussionId: 'd-open', targetKey: 'proposal.0', text: '이건 왜?', index: 0, at}, {now: NOW});
  assert.equal(out.comments[0].text, '이건 왜?');
  // AI가 답하면 잠기고 답할 목록에서 빠진다
  out = applyDiscussionComment(out.discussions, {discussionId: 'd-open', targetKey: 'proposal.0', text: '이유는 이렇습니다'}, {now: NOW, by: 'AI'});
  assert.ok(out.comments[0].lock);
  assert.deepEqual(unansweredDiscussionComments(out.discussions), []);
  const locked = applyDiscussionComment(out.discussions, {discussionId: 'd-open', targetKey: 'proposal.0', text: '바꿈', index: 0, at: out.comments[0].at}, {now: NOW});
  assert.equal(locked.status, 409);
  // 같은 작성자·같은 문장이 15초 안에 다시 들어오면 중복 추가하지 않고, 15초 뒤에는 정상 추가한다
  const dup = applyDiscussionComment(out.discussions, {discussionId: 'd-open', targetKey: 'proposal.0', text: '이유는 이렇습니다'}, {now: new Date(NOW.getTime() + 3000), by: 'AI'});
  assert.equal(dup.comments.length, 2);
  const later = applyDiscussionComment(dup.discussions, {discussionId: 'd-open', targetKey: 'proposal.0', text: '이유는 이렇습니다'}, {now: new Date(NOW.getTime() + 20000), by: 'AI'});
  assert.equal(later.comments.length, 3);
  // AI가 논의 전체에 먼저 대화 결론을 남길 수 있다(줄 열쇠 없으면 전체)
  const whole = applyDiscussionComment(out.discussions, {discussionId: 'd-open', text: '대화 결론'}, {now: NOW, by: 'AI'});
  assert.equal(whole.discussion.comments._전체.targetText, '논의 전체');
  assert.equal(applyDiscussionComment(out.discussions, {discussionId: '없음', text: 'x'}, {now: NOW}).status, 404);
});

test('시간 짐작 기록: 예상과 실제를 쌓아 짐작이 얼마나 빗나가는지 보여 준다 (12/06 대표님)', async () => {
  const {parseEstimate, startTimeLog, endTimeLog, summarizeTimeLog, timeLogLine} = await import('../work-memo.mjs');
  assert.deepEqual(parseEstimate('40'), [40, 40]);
  assert.deepEqual(parseEstimate('30-90'), [30, 90]);
  assert.throws(() => parseEstimate('한 시간'), /분으로/);
  assert.throws(() => startTimeLog({items: []}, {task: '', estimate: '30', now: NOW}), /--task/);

  let store = startTimeLog({items: []}, {task: '옛 시장 수요표 정리', estimate: '30-90', now: NOW});
  const id = store.timeLog[0].id;
  assert.equal(id, 'time-20261205-1');
  assert.match(timeLogLine(store), /끝내지 않은 시간 기록: 옛 시장 수요표 정리 \(예상 30~90분/);
  assert.match(renderWorkMemoBrief(store), /끝내지 않은 시간 기록/, '열린 메모가 없어도 끝내지 않은 시간 기록은 브리핑에 뜬다');

  // 2시간 지났지만 대표님 답을 20분 기다림 → 실제 100분
  store = endTimeLog(store, id, {now: new Date(NOW.getTime() + 120 * 60000), pauseMin: 20, note: '대표님 답 대기 20분'});
  assert.equal(store.timeLog[0].actualMin, 100);
  assert.throws(() => endTimeLog(store, id, {now: NOW}), /이미 끝났습니다/);

  store = startTimeLog(store, {task: '작은 수정', estimate: '10', now: NOW});
  store = endTimeLog(store, store.timeLog[1].id, {now: new Date(NOW.getTime() + 10 * 60000)});
  const s = summarizeTimeLog(store);
  assert.equal(s.doneCount, 2);
  assert.equal(s.inRange, 1, '100분은 30~90분 밖, 10분은 안');
  assert.equal(s.medianRatio, (100 / 60 + 1) / 2);
  assert.match(timeLogLine(store), /시간 짐작 2건: 실제는 예상의 1\.3배\(중간값\) · 예상 범위 안 1\/2건 · 아직 건수가 적어 참고만/);
});

// ---- 대표님이 지도에서 직접 쓰는 아이디어·버그 (2026-12-06) ----
const IDEA_DOC = ['# 아이디어 메모', '', '## 쓰는 법', '', '- 설명 줄', '', '## 메모', '', '| 날짜 | 누가 | 아이디어 | 계기 | 상태 |', '|---|---|---|---|---|',
  '| 2026-11-28 | Claude Opus 5.5 | AI가 쓴 아이디어 | 시험 계기 | 대기 |',
  '| 2026-12-01 | 대표님 | 끝난 대표님 아이디어 | 시험 | 적용 |',
  '| 2026-12-02 | 대표님 | 고칠 수 있는 아이디어 | 시험 | 대기 |', '', '## 다음 절', '', '| 날짜 | 누가 | 아이디어 | 계기 | 상태 |', '|---|---|---|---|---|', '| x | y | 다른 표 | z | 대기 |', ''].join('\r\n');
const rows = (md) => parseIdeaMemo(md);
const keyOfWho = (md, who, head) => ideaKeyOf(rows(md).find((r) => r.who === who && r.idea.startsWith(head)));

test('applyOwnerIdea add: 오늘 날짜(KST) 줄이 메모 표 마지막 줄 바로 뒤에 붙고, 줄바꿈은 공백·| 는 /로 바뀌며, 표 밖은 그대로다', () => {
  const out = applyOwnerIdea(IDEA_DOC, {version: 1, items: []}, {action: 'add', text: '첫 줄\n둘째 | 줄', trigger: ''}, {now: NOW});
  assert.equal(out.status, 200);
  const lines = out.md.split('\r\n');
  const at = lines.indexOf('| 2026-12-02 | 대표님 | 고칠 수 있는 아이디어 | 시험 | 대기 |');
  assert.equal(lines[at + 1], '| 2026-12-05 | 대표님 | 첫 줄 둘째 / 줄 | 대시보드 직접 입력 | 대기 |');
  assert.equal(out.md.replace(lines[at + 1] + '\r\n', ''), IDEA_DOC, '추가된 한 줄 말고는 글자 하나도 바뀌지 않는다(줄 끝 CRLF 포함)');
  assert.ok(!out.md.includes('\n') || out.md.split('\n').length === out.md.split('\r\n').length, 'LF 만 있는 줄이 생기지 않는다');
  assert.equal(out.ideaKey, ideaKeyOf(rows(out.md)[0]), '돌려준 열쇠가 새 줄의 열쇠다');
  assert.equal(rows(out.md)[0].pending, true);
  const own = applyOwnerIdea(IDEA_DOC, {}, {action: 'add', text: '계기 있는 글', trigger: '직접 만든 계기'}, {now: NOW});
  assert.match(own.md, /\| 2026-12-05 \| 대표님 \| 계기 있는 글 \| 직접 만든 계기 \| 대기 \|/);
  assert.equal(applyOwnerIdea(IDEA_DOC, {}, {action: 'add', text: '  \n '}, {now: NOW}).status, 400);
  assert.equal(applyOwnerIdea(out.md, {}, {action: 'add', text: '첫 줄\n둘째 | 줄'}, {now: NOW}).status, 409, '같은 날 같은 글을 또 넣으면 코멘트 열쇠가 겹치므로 거절');
  assert.equal(applyOwnerIdea('# 표 없음', {}, {action: 'add', text: '가'}, {now: NOW}).status, 404);
});

test('applyOwnerIdea edit·delete: 누가=대표님·대기인 줄만 되고, 나머지는 403 + 이유이며 파일은 바뀌지 않는다', () => {
  const aiKey = keyOfWho(IDEA_DOC, 'Claude Opus 5.5', 'AI가');
  const doneKey = keyOfWho(IDEA_DOC, '대표님', '끝난');
  for (const action of ['edit', 'delete']) {
    const a = applyOwnerIdea(IDEA_DOC, {}, {action, ideaKey: aiKey, text: '고침'}, {now: NOW});
    assert.equal(a.status, 403);
    assert.match(a.error, /대표님/);
    const d = applyOwnerIdea(IDEA_DOC, {}, {action, ideaKey: doneKey, text: '고침'}, {now: NOW});
    assert.equal(d.status, 403);
    assert.match(d.error, /끝났거나 버린/);
    assert.equal(a.md, undefined);
  }
  assert.equal(applyOwnerIdea(IDEA_DOC, {}, {action: 'edit', ideaKey: 'idea-없음', text: '가'}, {now: NOW}).status, 404);
  assert.equal(applyOwnerIdea(IDEA_DOC, {}, {action: 'edit', text: '가'}, {now: NOW}).status, 400);
  assert.equal(applyOwnerIdea(IDEA_DOC, {}, {action: 'zzz'}, {now: NOW}).status, 400);
  assert.equal(ownerIdeaLockReason(rows(IDEA_DOC).find((r) => r.idea.startsWith('고칠'))), '');
  assert.match(ownerIdeaLockReason(undefined), /찾지 못/);
});

test('applyOwnerIdea edit: 본문이 바뀌어 열쇠가 바뀌면 코멘트 묶음과 제목을 새 열쇠로 옮기고, 날짜·상태·계기는 유지한다', () => {
  const oldKey = keyOfWho(IDEA_DOC, '대표님', '고칠');
  const store = {version: 1, items: [], ideaComments: {[oldKey]: {title: '옛 제목', date: '2026-12-02', comments: [{text: '대표님 말', by: '대표님', at: 'x'}]}, other: {title: '다른 줄', comments: []}}};
  const out = applyOwnerIdea(IDEA_DOC, store, {action: 'edit', ideaKey: oldKey, text: '새로 고친\n내용'}, {now: NOW});
  assert.equal(out.status, 200);
  assert.ok(out.md.includes('| 2026-12-02 | 대표님 | 새로 고친 내용 | 시험 | 대기 |'), '계기를 안 보내면 옛 계기를 유지');
  assert.notEqual(out.ideaKey, oldKey);
  assert.equal(out.store.ideaComments[oldKey], undefined);
  assert.equal(out.store.ideaComments[out.ideaKey].title, '새로 고친 내용');
  assert.equal(out.store.ideaComments[out.ideaKey].comments[0].text, '대표님 말');
  assert.deepEqual(out.store.ideaComments.other, store.ideaComments.other);
  assert.ok(store.ideaComments[oldKey], '원본 store 는 바뀌지 않는다');
  assert.equal(out.md.split('\r\n').length, IDEA_DOC.split('\r\n').length, '줄 수는 같다');
  const withTrigger = applyOwnerIdea(IDEA_DOC, {}, {action: 'edit', ideaKey: oldKey, text: '다른 글', trigger: '새 계기'}, {now: NOW});
  assert.ok(withTrigger.md.includes('| 2026-12-02 | 대표님 | 다른 글 | 새 계기 | 대기 |'));
  assert.equal(withTrigger.store, undefined, '코멘트가 없으면 store 는 건드리지 않는다');
  assert.equal(applyOwnerIdea(IDEA_DOC, {}, {action: 'edit', ideaKey: oldKey, text: ' '}, {now: NOW}).status, 400);
});

test('applyOwnerIdea delete: 그 줄과 코멘트 묶음만 지운다', () => {
  const key = keyOfWho(IDEA_DOC, '대표님', '고칠');
  const store = {version: 1, items: [], ideaComments: {[key]: {title: 't', comments: []}, keep: {title: 'k', comments: []}}};
  const out = applyOwnerIdea(IDEA_DOC, store, {action: 'delete', ideaKey: key}, {now: NOW});
  assert.equal(out.status, 200);
  assert.ok(!out.md.includes('고칠 수 있는 아이디어'));
  assert.equal(out.md.split('\r\n').length, IDEA_DOC.split('\r\n').length - 1);
  assert.deepEqual(Object.keys(out.store.ideaComments), ['keep']);
  assert.ok(out.md.includes('| x | y | 다른 표 | z | 대기 |'), '다른 표는 그대로');
});

const BUG_BASE = {version: 1, items: []};
test('applyOwnerBug add: 대표님이 쓴 버그가 첫 코멘트와 함께 생기고, 브리핑에 답 필요로 뜬다', () => {
  const out = applyOwnerBug(BUG_BASE, {action: 'add', title: '지도가 안 열려요', detail: '새로 고쳐도 그대로'}, {now: NOW, pc: 'TEST-PC'});
  assert.equal(out.status, 200);
  const it = out.store.items[0];
  assert.equal(it.id, out.id);
  assert.equal(it.kind, 'bug');
  assert.equal(it.createdBy, '대표님');
  assert.equal(it.source, '대표님 대시보드 직접 입력');
  assert.equal(it.pc, 'TEST-PC');
  assert.equal(it.ai, '');
  assert.equal(it.detail, '새로 고쳐도 그대로');
  assert.deepEqual(it.comments, [{by: '대표님', text: '새로 고쳐도 그대로', at: it.createdAt}]);
  assert.equal(needsAnswer(it), true);
  assert.equal(countUnanswered(out.store), 1);
  assert.ok(renderWorkMemoBrief(out.store).includes('💬 대표님 코멘트 답 필요'));
  const noDetail = applyOwnerBug(BUG_BASE, {action: 'add', title: '제목만'}, {now: NOW});
  assert.equal(noDetail.store.items[0].comments[0].text, '제목만', '자세한 내용이 없으면 제목이 첫 코멘트');
  assert.equal(applyOwnerBug(BUG_BASE, {action: 'add', title: ' '}, {now: NOW}).status, 400);
  assert.equal(BUG_BASE.items.length, 0, '원본은 바뀌지 않는다');
});

test('applyOwnerBug edit·delete: 대표님이 쓴 열린 버그에 AI 코멘트가 없을 때만 되고, 나머지는 403 + 이유', () => {
  const made = applyOwnerBug(BUG_BASE, {action: 'add', title: '처음', detail: '처음 내용'}, {now: NOW}).store;
  const id = made.items[0].id;
  const edited = applyOwnerBug(made, {action: 'edit', id, title: '고침', detail: '고친 내용'}, {now: NOW});
  assert.equal(edited.status, 200);
  assert.equal(edited.store.items[0].title, '고침');
  assert.equal(edited.store.items[0].detail, '고친 내용');
  assert.equal(edited.store.items[0].comments[0].text, '고친 내용');
  assert.ok(edited.store.items[0].comments[0].editedAt);
  assert.equal(edited.store.items.length, 1);
  assert.equal(applyOwnerBug(made, {action: 'edit', id, title: ' '}, {now: NOW}).status, 400);
  assert.equal(applyOwnerBug(made, {action: 'edit', id: 'bug-없음', title: 'a'}, {now: NOW}).status, 404);
  assert.equal(applyOwnerBug(made, {action: 'delete', id}, {now: NOW}).store.items.length, 0);

  // AI가 답하기 시작하면 잠긴다
  const answered = addWorkMemoComment(made, id, {text: 'AI 답', by: 'AI', now: NOW});
  for (const action of ['edit', 'delete']) {
    const r = applyOwnerBug(answered, {action, id, title: 'x'}, {now: NOW});
    assert.equal(r.status, 403);
    assert.match(r.error, /AI가 이미 답/);
  }
  // 끝난 버그
  const closed = closeWorkMemo(made, id, {evidence: '확인', now: NOW});
  assert.match(applyOwnerBug(closed, {action: 'delete', id}, {now: NOW}).error, /끝난 버그/);
  // AI가 쓴 버그·다른 종류는 대표님이 지울 수 없다
  const aiBug = addWorkMemo(BUG_BASE, {...base, kind: 'bug', title: 'AI가 쓴 버그'});
  assert.equal(applyOwnerBug(aiBug, {action: 'delete', id: aiBug.items[0].id}, {now: NOW}).status, 403);
  const feat = addWorkMemo(BUG_BASE, {...base, kind: 'feature', title: '기능'});
  assert.equal(applyOwnerBug(feat, {action: 'edit', id: feat.items[0].id, title: 'x'}, {now: NOW}).status, 403);
  assert.equal(ownerBugLockReason(made.items[0]), '');
});

test('직접 쓰기 통로: 서버 라우트는 판정 함수 한 곳만 거치고, 지도 화면은 서버가 준 잠금 이유만 쓴다', () => {
  const root = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
  const server = readFileSync(join(root, 'scripts', 'youtube-analytics-server.mjs'), 'utf8');
  const idea = server.slice(server.indexOf("url.pathname === '/api/workflow-map/owner-idea'"));
  assert.ok(idea.slice(0, 1200).includes('applyOwnerIdea') && idea.slice(0, 1200).includes('regenerateWorkflowMap'));
  const bug = server.slice(server.indexOf("url.pathname === '/api/workflow-map/owner-bug'"));
  assert.ok(bug.slice(0, 900).includes('applyOwnerBug') && bug.slice(0, 900).includes('saveWorkMemos'));
  const map = readFileSync(join(root, 'scripts', 'workflow-map.mjs'), 'utf8');
  assert.ok(map.includes('ownerLock: ownerIdeaLockReason(m)') && map.includes('ownerCodeLockReason(w)') && map.includes('ownerBugLockReason(w)'));
});

test('아이디어 직접 고치기: "대표님 · AI 이름" 줄도 대표님 글, AI만 쓴 줄은 잠김(2026-12-06)', () => {
  assert.equal(ownerIdeaLockReason({who: '대표님 · Gemini 4 Neon', pending: true}), '');
  assert.equal(ownerIdeaLockReason({who: '대표님 · Antigravity(Claude Sonnet 5.5)', pending: true}), '');
  assert.match(ownerIdeaLockReason({who: 'Claude Opus 5.5', pending: true}), /대표님인 아이디어만/);
  assert.match(ownerIdeaLockReason({who: '대표님님', pending: true}), /대표님인 아이디어만/);
  assert.match(ownerIdeaLockReason({who: '대표님 · Gemini 4 Neon', pending: false}), /끝났거나/);
});

test('대표님이 새로 쓴 아이디어는 AI가 답하기 전까지 시작 안내에 뜬다(bug-20261206-8)', async () => {
  const {unansweredOwnerIdeas, ideaKeyOf} = await import('../work-memo.mjs');
  const ideas = [
    {date: '2026-12-06', who: '대표님', idea: '연결 고리 한 줄 비평해줘', title: '연결 고리 한 줄', pending: true},
    {date: '2026-12-06', who: '대표님', idea: '이미 답한 것', title: '이미 답한 것', pending: true},
    {date: '2026-12-01', who: '대표님', idea: '끝난 것', title: '끝난 것', pending: false},
    {date: '2026-12-06', who: 'AI', idea: 'AI가 적은 것', title: 'AI가 적은 것', pending: true},
  ];
  const answeredKey = ideaKeyOf(ideas[1]);
  const store = {items: [], ideaComments: {[answeredKey]: {title: '이미 답한 것', comments: [{by: 'AI', text: '답', at: '2026-12-06T18:00:00+09:00'}]}}};
  const left = unansweredOwnerIdeas(ideas, store);
  assert.deepEqual(left.map(([, v]) => v.title), ['연결 고리 한 줄']);
  const brief = renderWorkMemoBrief(store, {ideaMemos: ideas});
  assert.match(brief, /💡 \[대표님 새 아이디어\] 연결 고리 한 줄 \(idea-2026-12-06-/);
  assert.match(brief, /답할 코멘트 1/);
  assert.equal(renderWorkMemoBrief(store, {ideaMemos: ideas.slice(1)}), '');
});

test('확인할 날짜(feature-20261206-2): 테스트 메모는 날짜가 있어야 하고, 오늘·기한 지남을 골라 브리핑 첫머리에 띄운다', () => {
  assert.equal(normalizeCheckOn(' 2026-12-07 '), '2026-12-07');
  assert.equal(normalizeCheckOn(''), '');
  assert.throws(() => normalizeCheckOn('12/07'), /2026-12-07처럼/);
  assert.throws(() => addWorkMemo({version: 1, items: []}, {...base, kind: 'test', title: '날짜 없음'}), /--check-on/);
  let s = {version: 1, items: []};
  s = addWorkMemo(s, {...base, kind: 'test', checkOn: '2026-12-04', title: '지난 것'});
  s = addWorkMemo(s, {...base, kind: 'test', checkOn: '2026-12-05', title: '오늘 것'});
  s = addWorkMemo(s, {...base, kind: 'test', checkOn: '2026-12-09', title: '나중 것'});
  s = addWorkMemo(s, {...base, kind: 'bug', title: '날짜 없는 버그'});
  const d = dueWorkMemos(s, NOW); // 한국 12/05
  assert.deepEqual(d.today.map((x) => x.title), ['오늘 것']);
  assert.deepEqual(d.overdue.map((x) => x.title), ['지난 것']);
  const moved = setWorkMemoCheckOn(s, 'test-20261205-1', '2026-12-10');
  assert.equal(dueWorkMemos(moved, NOW).overdue.length, 0, '날짜를 다시 잡으면 기한 지남에서 빠진다');
  assert.throws(() => setWorkMemoCheckOn(s, 'test-20261205-1', ''), /--on=/);
  assert.throws(() => setWorkMemoCheckOn(s, 'nope', '2026-12-10'), /찾지 못했/);
  const brief = renderBriefWithDiscussions(s, {now: NOW});
  assert.match(brief, /⏰ 확인 기한 지남 1: 지난 것/);
  assert.match(brief, /📅 오늘 확인할 것 1: 오늘 것/);
  assert.match(brief, /📅 12\/09 확인/, '메모 한 줄에도 날짜가 붙는다');
});

const SAMPLE_CLARITY = '<script type="text/javascript">(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window, document, "clarity", "script", "zrth8dbonc");</script>';
const SAMPLE_ADSENSE = '<!-- native-tech-a 가전,디지털 노트--> <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7817333569004487" crossorigin="anonymous"></script> <ins class="adsbygoogle" data-ad-client="ca-pub-7817333569004487" data-ad-slot="9460327009"></ins>';

test('applyOwnerCode: 이름 자동 채움·원문(||) 보존·첫 코멘트·브리핑 표시·비밀·길이·잠금·아이디어/버그 검사', () => {
  const added = applyOwnerCode(BUG_BASE, {action: 'add', code: SAMPLE_CLARITY, note: '영어 블로그 확인'}, {now: NOW, pc: 'TEST-PC'});
  assert.equal(added.status, 200);
  const it = added.store.items[0];
  assert.equal(it.id, added.id);
  assert.equal(it.kind, 'code');
  assert.equal(it.route, 'now');
  assert.equal(it.createdBy, '대표님');
  assert.match(it.title, /^클래리티 /);
  assert.ok(it.detail.includes('||'), '코드 안의 ||가 그대로 남아야 한다');
  assert.equal(it.comments[0].by, '대표님');
  assert.equal(it.comments[0].text, '영어 블로그 확인');
  const brief = renderWorkMemoBrief(added.store, {now: NOW});
  assert.ok(brief.split('\n')[0].includes(' · 🔑 관리 코드 1'), brief);
  assert.ok(brief.includes('💬 대표님 코멘트 답 필요'));

  const plainCode = addWorkMemo(BUG_BASE, {...base, kind: 'code', title: '직접 넣은 코드', detail: SAMPLE_CLARITY});
  assert.ok(renderWorkMemoBrief(plainCode, {now: NOW}).split('\n')[0].endsWith(' · 🔑 관리 코드 1'));

  assert.equal(applyOwnerCode(BUG_BASE, {action: 'add', code: '   '}, {now: NOW}).status, 400);
  assert.equal(applyOwnerCode(BUG_BASE, {action: 'add', code: 'x'.repeat(6001)}, {now: NOW}).status, 400);
  const secAdd = applyOwnerCode(BUG_BASE, {action: 'add', code: 'api_key=abcd1234efgh5678'}, {now: NOW});
  assert.equal(secAdd.status, 400);
  assert.equal(secAdd.store, undefined);
  assert.match(secAdd.error, /비밀값/);

  const edited = applyOwnerCode(added.store, {action: 'edit', id: it.id, title: '영어 클래리티', code: SAMPLE_ADSENSE, note: '메모 수정'}, {now: LATER});
  assert.equal(edited.status, 200);
  assert.equal(edited.store.items[0].title, '영어 클래리티');
  assert.equal(edited.store.items[0].detail, SAMPLE_ADSENSE);
  assert.equal(edited.store.items[0].comments[0].text, '메모 수정');
  const secEdit = applyOwnerCode(added.store, {action: 'edit', id: it.id, code: ['AI', 'zaSyD1234567890abcdefgHIJKLMNOPQRSTUV'].join('')}, {now: LATER});
  assert.equal(secEdit.status, 400);
  assert.equal(secEdit.store, undefined);

  const answered = addWorkMemoComment(added.store, it.id, {text: '확인했습니다', by: 'AI', now: LATER});
  assert.equal(applyOwnerCode(answered, {action: 'edit', id: it.id, code: SAMPLE_CLARITY}, {now: LATER}).status, 403);
  assert.equal(applyOwnerCode(answered, {action: 'delete', id: it.id}, {now: LATER}).status, 403);
  const closed = closeWorkMemo(added.store, it.id, {evidence: '반영 완료', now: LATER});
  assert.equal(applyOwnerCode(closed, {action: 'delete', id: it.id}, {now: LATER}).status, 403);
  const bugStore = applyOwnerBug(BUG_BASE, {action: 'add', title: '버그'}, {now: NOW}).store;
  assert.equal(applyOwnerCode(bugStore, {action: 'edit', id: bugStore.items[0].id, code: SAMPLE_CLARITY}, {now: NOW}).status, 403);
  assert.equal(applyOwnerCode(added.store, {action: 'delete', id: 'code-없음'}, {now: NOW}).status, 404);
  assert.equal(ownerCodeLockReason(added.store.items[0]), '');
  assert.equal(applyOwnerCode(added.store, {action: 'delete', id: it.id}, {now: LATER}).store.items.length, 0);

  const ideaAd = applyOwnerIdea(IDEA_DOC, {}, {action: 'add', text: SAMPLE_ADSENSE}, {now: NOW});
  assert.equal(ideaAd.status, 400);
  assert.match(ideaAd.error, /🔑 관리 코드/);
  const ideaSec = applyOwnerIdea(IDEA_DOC, {}, {action: 'add', text: '메모', trigger: ['s', 'k-1234567890abcdefghijklmnop'].join('')}, {now: NOW});
  assert.equal(ideaSec.status, 400);
  const editableKey = keyOfWho(IDEA_DOC, '대표님', '고칠');
  assert.equal(applyOwnerIdea(IDEA_DOC, {}, {action: 'edit', ideaKey: editableKey, text: SAMPLE_ADSENSE}, {now: NOW}).status, 400);
  assert.equal(applyOwnerIdea(IDEA_DOC, {}, {action: 'edit', ideaKey: editableKey, text: 'api_key=abcd1234efgh'}, {now: NOW}).status, 400);
  assert.equal(applyOwnerIdea(IDEA_DOC, {}, {action: 'add', text: '보통 아이디어'}, {now: NOW}).status, 200);

  assert.equal(applyOwnerBug(BUG_BASE, {action: 'add', title: '버그', detail: ['GOC', 'SPX-1234567890abc'].join('')}, {now: NOW}).status, 400);
  assert.equal(applyOwnerBug(bugStore, {action: 'edit', id: bugStore.items[0].id, title: '버그', detail: ['ya', '29.a0AfH6SMC1234567890abcdef'].join('')}, {now: NOW}).status, 400);
});

test('코멘트 길도 비밀값을 막는다: 관리 코드·아이디어·논의 코멘트에 열쇠 모양 글 → 400, 보통 글 → 200 (2026-12-14 검사 지적)', () => {
  const fakeJwt = ['ey', 'JhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U'].join('');
  const made = applyOwnerCode(BUG_BASE, {action: 'add', code: SAMPLE_CLARITY}, {now: NOW}).store;
  const id = made.items[0].id;
  const blocked = applyOwnerComment(made, [], {id, text: `클래리티 데이터 열쇠 ${fakeJwt}`}, {now: NOW});
  assert.equal(blocked.status, 400);
  assert.match(blocked.error, /비밀값\(JWT 토큰\)/);
  assert.equal(blocked.store, undefined);
  // 이미 단 대표님 코멘트를 고칠 때도 막는다
  const firstAt = made.items[0].comments[0].at;
  assert.equal(applyOwnerComment(made, [], {id, text: fakeJwt, index: 0, at: firstAt}, {now: NOW}).status, 400);
  assert.equal(applyOwnerComment(made, [], {id, text: '어디에 붙이면 되나요?'}, {now: NOW}).status, 200);
  const ideas = parseIdeaMemo(IDEA_DOC);
  const ideaKey = ideaKeyOf(ideas[0]);
  assert.equal(applyOwnerComment({version: 1, items: []}, ideas, {ideaKey, text: fakeJwt}, {now: NOW}).status, 400);
  const disc = [{id: 'd-open', title: '열린 논의', status: 'discussing', comments: {}}];
  assert.equal(applyDiscussionComment(disc, {discussionId: 'd-open', text: `열쇠 ${fakeJwt}`}, {now: NOW}).status, 400);
  assert.equal(applyDiscussionComment(disc, {discussionId: 'd-open', text: '보통 코멘트'}, {now: NOW}).status, 200);
});

test('서버 관리 코드 통로: /api/workflow-map/owner-code 가 판정·저장·지도 재생성·자동 올리기를 부른다', () => {
  const root = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
  const server = readFileSync(join(root, 'scripts', 'youtube-analytics-server.mjs'), 'utf8');
  const start = server.indexOf("url.pathname === '/api/workflow-map/owner-code'");
  assert.ok(start > 0, 'owner-code 라우트가 있어야 한다');
  const block = server.slice(start, start + 900);
  assert.ok(block.includes('applyOwnerCode') && block.includes('saveWorkMemos') && block.includes('regenerateWorkflowMap') && block.includes('queueOwnerWritePush'));
});

test('논의 기록은 반박·검증·나갈 방향·결론 네 칸이 다 차야 저장된다 (2026-12-19 대표님)', async () => {
  const full = '[반박] 반대 근거 [검증] 실측 3건 [나갈 방향] 이렇게 [결론] 정함';
  assert.deepEqual(missingDiscussionParts(full), []);
  assert.deepEqual(missingDiscussionParts('[반박] 있음 [검증] [나갈 방향] 있음'), ['검증', '결론']);
  assert.deepEqual(missingDiscussionParts(''), ['반박', '검증', '나갈 방향', '결론']);
  // 명령 끝단: 칸이 빠지면 파일을 안 바꾸고 실패한다(없는 논의 번호라 통과해도 저장은 안 된다).
  const {spawnSync} = await import('node:child_process');
  const root = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
  const run = (...args) => spawnSync(process.execPath, [join(root, 'scripts', 'work-memo.mjs'), 'discuss', '없는-논의', ...args], {cwd: root, encoding: 'utf8', windowsHide: true});
  const bad = run('--text=그냥 결론만');
  assert.notEqual(bad.status, 0);
  assert.match(bad.stderr + bad.stdout, /빠진 칸: \[반박\] \[검증\] \[나갈 방향\] \[결론\]/);
  for (const ok of [run('--text=' + full), run('--text=짧은 답', '--brief'), run('--text=대표님 글', '--by=대표님')]) assert.doesNotMatch(ok.stderr + ok.stdout, /빠진 칸/);
});
