import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {
  addWorkMemo,
  addWorkMemoComment,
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
    assert.ok(['bug', 'feature', 'test'].includes(it.kind));
    assert.ok(['open', 'done'].includes(it.status));
  }
});

test('addWorkMemo: 번호는 종류·날짜별로 이어서 붙고 원본은 바뀌지 않는다', () => {
  const empty = {version: 1, items: []};
  const a = addWorkMemo(empty, {...base, kind: 'bug', title: '첫 버그', stageIds: ['Y1', 'Y1', 'S_REVIEW']});
  const b = addWorkMemo(a, {...base, kind: 'bug', title: '둘째 버그'});
  const c = addWorkMemo(b, {...base, kind: 'test', title: '첫 테스트'});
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
  const store = addWorkMemo({version: 1, items: []}, {...base, kind: 'test', title: '끝단까지 돌려 보기'});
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
  store = addWorkMemo(store, {...base, kind: 'test', title: 'b', stageIds: ['Y1', 'S_REVIEW']});
  store = addWorkMemo(store, {...base, kind: 'test', title: 'c', stageIds: ['Y1']});
  store = closeWorkMemo(store, 'bug-20261205-1', {evidence: '확인', now: NOW});
  assert.deepEqual(summarizeWorkMemos(store), {bug: 0, feature: 0, test: 2});
  assert.equal(openWorkMemos(store).length, 2);
  assert.deepEqual(openMemosByStage(store).Y1, {bug: 0, feature: 0, test: 2});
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
  store = addWorkMemo(store, {...base, kind: 'test', title: '테스트 하나', stageIds: ['S_REVIEW']});
  const brief = renderWorkMemoBrief(store, {max: 8});
  const lines = brief.split('\n');
  assert.equal(lines[0], '열린 메모: 🐞 버그 2 · ✨ 기능 1 · 🧪 테스트 1');
  assert.equal(lines[1], '🐞 [Y1] 버그 하나 (bug-20261205-1)');
  assert.ok(lines.includes('✨ 기능 하나 (feature-20261205-1)'));
  assert.equal(lines.length, 5);
  const short = renderWorkMemoBrief(store, {max: 2});
  assert.ok(short.includes('그 밖에 2개'));
  const done = closeWorkMemo(store, 'bug-20261205-1', {evidence: '확인', now: NOW});
  assert.ok(!renderWorkMemoBrief(done).includes('버그 하나'));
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
    for (const f of ['work-memo.mjs', 'growth-rules.mjs', 'studio-reach.mjs']) {
      writeFileSync(join(dir, 'scripts', f), readFileSync(join(root, 'scripts', f)));
    }
    const run = (...args) => spawnSync(process.execPath, [join(dir, 'scripts', 'work-memo.mjs'), ...args], {encoding: 'utf8'});
    const added = run('add', '--kind=test', '--title=끝까지 돌려 보기', '--stage=Y1');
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

test('서버 코멘트 통로(2026-12-05): 대표님 이름으로 work-memo 함수를 거쳐 저장하고 id·text가 없으면 400을 돌려준다', () => {
  const root = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
  const server = readFileSync(join(root, 'scripts', 'youtube-analytics-server.mjs'), 'utf8');
  const start = server.indexOf("url.pathname === '/api/workflow-map/work-memo-comment'");
  assert.ok(start > 0, '통로가 있어야 한다');
  const block = server.slice(start, start + 1500);
  assert.ok(block.includes("by: '대표님'") && block.includes('addWorkMemoComment') && block.includes('saveWorkMemos'));
  assert.ok(block.includes('return json(res, 400') && block.includes('return json(res, 404'));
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
  const s = addWorkMemo({version: 1, items: []}, {...base, kind: 'test', title: '한 번에', route: 'decision', comment: '  이 방향이 맞는지 봐 주세요 '});
  assert.equal(s.items[0].route, 'decision');
  assert.deepEqual(s.items[0].comments, [{text: '이 방향이 맞는지 봐 주세요', by: 'AI', at: '2026-12-05T17:30:00+09:00'}]);
  assert.equal(countUnanswered(s), 0, 'AI가 먼저 단 코멘트는 답할 것으로 세지 않는다');
  const plain = addWorkMemo({version: 1, items: []}, {...base, kind: 'test', title: '그냥'});
  assert.equal('route' in plain.items[0], false);
  assert.equal('comments' in plain.items[0], false);
  assert.throws(() => addWorkMemo({items: []}, {...base, kind: 'bug', title: '가', route: 'later'}), /처리 길/);
});
