// 대표님 글 바로 올리기(2026-12-06, bug-20261206-6): 실제 git 임시 저장소 두 개와 원격 하나로 끝까지 돌려 본다.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {OWNER_WRITE_FILES, isOwnWorkNote, ownerWritesPendingLine, pushOwnerWrites, readOwnerWritesPending, resolveTargetPushFiles} from '../owner-write-push.mjs';
import {buildFixList} from '../workflow-map.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const git = (cwd, ...args) => execFileSync('git', args, {cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']});

function setup() {
  const base = mkdtempSync(join(tmpdir(), 'owner-push-'));
  const remote = join(base, 'remote.git');
  git(base, 'init', '--bare', '-b', 'main', remote);
  const clone = (name) => {
    const dir = join(base, name);
    git(base, 'clone', '-q', remote, dir);
    git(dir, 'config', 'user.name', 'test');
    git(dir, 'config', 'user.email', 'test@example.com');
    git(dir, 'config', 'core.hooksPath', join(base, 'no-hooks'));
    return dir;
  };
  const a = clone('a');
  git(a, 'checkout', '-q', '-b', 'main');
  for (const f of [...OWNER_WRITE_FILES, 'scripts/other.mjs']) {
    mkdirSync(join(a, dirname(f)), {recursive: true});
    writeFileSync(join(a, f), 'v1\n');
  }
  git(a, 'add', '.');
  git(a, 'commit', '-q', '-m', 'init');
  git(a, 'push', '-q', '-u', 'origin', 'main');
  const b = clone('b');
  return {base, remote, a, b, cleanup: () => rmSync(base, {recursive: true, force: true})};
}

test('대표님 글 파일만 커밋·푸시하고 다른 바뀐 파일은 그대로 둔다', async () => {
  const t = setup();
  try {
    writeFileSync(join(t.a, 'knowledge/workflow-map/discussions.json'), 'owner comment\n');
    writeFileSync(join(t.a, 'scripts/other.mjs'), 'ai half-done work\n');
    const r = await pushOwnerWrites({projectDir: t.a, entry: {kind: '논의 코멘트', file: 'knowledge/workflow-map/discussions.json'}});
    assert.deepEqual([r.ok, r.committed, r.pushed], [true, true, true]);
    const files = git(t.remote, 'show', '--name-only', '--format=%s', 'main').trim().split(/\r?\n/);
    assert.match(files[0], /대표님 글 자동 올림: 논의 코멘트/);
    assert.deepEqual(files.slice(1).filter(Boolean), ['knowledge/workflow-map/discussions.json']);
    assert.match(git(t.a, 'status', '--porcelain'), /scripts\/other\.mjs/); // AI가 하던 일은 커밋되지 않고 남는다
    assert.equal(readOwnerWritesPending(t.a).count, 0);
    // 다른 PC는 받으면 바로 대표님 글을 본다
    git(t.b, 'pull', '-q');
    assert.equal(readFileSync(join(t.b, 'knowledge/workflow-map/discussions.json'), 'utf8').replace(/\r\n/g, '\n'), 'owner comment\n'); // 이 PC는 줄끝을 CRLF로 받는다
  } finally { t.cleanup(); }
});

test('푸시가 막히면 안 올린 글로 남고, 받은 뒤 다시 올리면 비워진다', async () => {
  const t = setup();
  try {
    // 다른 PC가 먼저 올려서 원격이 앞서 있다
    writeFileSync(join(t.b, 'scripts/other.mjs'), 'other pc\n');
    git(t.b, 'commit', '-q', '-am', 'other pc work');
    git(t.b, 'push', '-q');

    writeFileSync(join(t.a, 'knowledge/work-memos.json'), 'owner memo comment\n');
    const r = await pushOwnerWrites({projectDir: t.a, entry: {kind: '메모 코멘트', file: 'knowledge/work-memos.json'}});
    assert.equal(r.ok, false);
    assert.equal(r.stage, 'push');
    const pending = readOwnerWritesPending(t.a);
    assert.equal(pending.count, 1);
    assert.match(ownerWritesPendingLine(pending), /^안 올린 대표님 글 1건/);
    // 지도 맨 위 고장 목록에 뜬다
    const fix = buildFixList({ownerWritesPending: pending}, {stages: [], files: [], loop: {}});
    assert.equal(fix.broken[0].where, '대표님 글 올리기');

    // 다음 대화 시작: 받은 뒤 다시 올린다
    git(t.a, 'pull', '-q', '--rebase', '--autostash');
    const again = await pushOwnerWrites({projectDir: t.a});
    assert.deepEqual([again.ok, again.pushed], [true, true]);
    assert.equal(readOwnerWritesPending(t.a).count, 0);
    assert.equal(ownerWritesPendingLine(readOwnerWritesPending(t.a)), '');
    assert.match(git(t.remote, 'log', '--format=%s', '-1', 'main'), /메모 코멘트/);
  } finally { t.cleanup(); }
});

test('바뀐 대표님 글이 없고 앞선 커밋도 없으면 아무것도 하지 않는다', async () => {
  const t = setup();
  try {
    const head = git(t.a, 'rev-parse', 'HEAD');
    const r = await pushOwnerWrites({projectDir: t.a});
    assert.deepEqual([r.ok, r.committed, r.pushed], [true, false, false]);
    assert.equal(git(t.a, 'rev-parse', 'HEAD'), head);
  } finally { t.cleanup(); }
});

test('서버의 대표님 글 저장 자리 여섯 곳과 대화 시작 훅이 바로 올리기를 부른다', () => {
  const server = readFileSync(join(root, 'scripts', 'youtube-analytics-server.mjs'), 'utf8');
  for (const route of ['/api/workflow-map/comment', '/api/workflow-map/work-memo-comment', '/api/workflow-map/owner-idea', '/api/workflow-map/owner-bug', '/api/workflow-map/owner-code', '/api/workflow-map/apply']) {
    const start = server.indexOf(`url.pathname === '${route}'`);
    assert.ok(start > 0, route);
    const block = server.slice(start, server.indexOf('return json(res, 200', start));
    assert.match(block, /queueOwnerWritePush\(projectDir/, `${route}에 바로 올리기 없음`);
  }
  const core = readFileSync(join(root, 'scripts', 'session-briefing-core.mjs'), 'utf8');
  assert.ok(core.indexOf('pushOwnerWrites({projectDir})') > core.indexOf('await safePull('), '받은 뒤에 남은 대표님 글을 올려야 한다');
  for (const rel of ['scripts/session-briefing-hook.mjs', 'scripts/briefing.mjs']) {
    const src = readFileSync(join(root, rel), 'utf8');
    assert.ok(src.includes('runSharedStartupPrep('), `${rel}가 공통 시작 준비(runSharedStartupPrep)를 불러야 한다`);
  }
});

test('PC 기록 파일(한 일·준비 상태)은 처음 생겨도 그 파일만 올라가고 다른 새 파일은 남는다(PC 맥락 잇기 ④·⑤)', async () => {
  const t = setup();
  try {
    mkdirSync(join(t.a, 'knowledge/activity'), {recursive: true});
    writeFileSync(join(t.a, 'knowledge/activity/PC-X.jsonl'), '{"at":"2026-12-06T09:00:00Z","kind":"업로드·예약"}\n');
    writeFileSync(join(t.a, 'knowledge/activity/PC-X.setup.json'), '{}\n');
    writeFileSync(join(t.a, 'knowledge/activity/PC-Y.jsonl'), 'other pc file\n');
    const r = await pushOwnerWrites({projectDir: t.a, pc: 'PC-X'});
    assert.deepEqual([r.ok, r.committed, r.pushed], [true, true, true]);
    const files = git(t.remote, 'show', '--name-only', '--format=%s', 'main').trim().split(/\r?\n/);
    assert.match(files[0], /^PC 기록 자동 올림: 한 일·준비 상태/);
    assert.deepEqual(files.slice(1).filter(Boolean).sort(), ['knowledge/activity/PC-X.jsonl', 'knowledge/activity/PC-X.setup.json']);
    assert.match(git(t.a, 'status', '--porcelain', '--untracked-files=all'), /PC-Y\.jsonl/);
  } finally { t.cleanup(); }
});

test('지식서랍 파일도 자동 올리기 대상에 포함되고 대시보드 10개 변경 경로가 모두 바로 올리기를 부른다(bug-20261209-1 · v2 · 시각모션)', () => {
  assert.ok(OWNER_WRITE_FILES.includes('data/youtube/design-drawer.json'));
  assert.ok(OWNER_WRITE_FILES.includes('data/youtube/design-drawer-catalog.md'));
  const server = readFileSync(join(root, 'scripts', 'youtube-analytics-server.mjs'), 'utf8');
  for (const route of [
    '/api/design-drawer/delete',
    '/api/design-drawer/hide',
    '/api/design-drawer/request-analysis',
    '/api/design-drawer/intent',
    '/api/design-drawer/add',
    '/api/design-drawer/edit',
    '/api/design-drawer/import-analysis',
    '/api/design-drawer/confirm-factcheck',
    '/api/design-drawer/delete-index',
    '/api/design-drawer/capture',
  ]) {
    const start = server.indexOf(`url.pathname === '${route}'`);
    assert.ok(start > 0, route);
    const nextRoute = server.indexOf("if (url.pathname === '/api/", start + 10);
    const block = server.slice(start, nextRoute > start ? nextRoute : start + 1500);
    assert.match(block, /queueOwnerWritePush\(projectDir/, `${route}에 바로 올리기 없음`);
  }
});

test('대시보드 자동 올리기 범위 축소(지식서랍 삭제 시 discussions.json 미포함 · PC 기록은 PC 파일만)', async () => {
  const t = setup();
  try {
    // 1) 지식서랍 삭제 버튼: design-drawer.json + 동반 catalog.md만 올라가고 옆에서 수정 중이던 discussions.json은 남는다
    writeFileSync(join(t.a, 'data/youtube/design-drawer.json'), '{"items":[]}\n');
    writeFileSync(join(t.a, 'data/youtube/design-drawer-catalog.md'), '# catalog v2\n');
    writeFileSync(join(t.a, 'knowledge/workflow-map/discussions.json'), 'ai work in progress\n');

    const r1 = await pushOwnerWrites({
      projectDir: t.a,
      pc: 'PC-X',
      entry: {kind: '지식서랍 삭제', file: 'data/youtube/design-drawer.json'},
    });
    assert.deepEqual([r1.ok, r1.committed, r1.pushed], [true, true, true]);
    const files1 = git(t.remote, 'show', '--name-only', '--format=%s', 'main').trim().split(/\r?\n/).slice(1).filter(Boolean).sort();
    assert.deepEqual(files1, ['data/youtube/design-drawer-catalog.md', 'data/youtube/design-drawer.json']);
    assert.match(git(t.a, 'status', '--porcelain'), /knowledge\/workflow-map\/discussions\.json/);

    // 2) PC 한 일 기록(entry.file 없음): PC 기록 파일만 올라가고 discussions.json은 여전히 남는다
    mkdirSync(join(t.a, 'knowledge/activity'), {recursive: true});
    writeFileSync(join(t.a, 'knowledge/activity/PC-X.jsonl'), '{"at":"2026-12-10T00:00:00Z","kind":"경쟁 분석"}\n');
    const r2 = await pushOwnerWrites({
      projectDir: t.a,
      pc: 'PC-X',
      entry: {kind: '한 일: 경쟁 분석'},
    });
    assert.deepEqual([r2.ok, r2.committed, r2.pushed], [true, true, true]);
    const files2 = git(t.remote, 'show', '--name-only', '--format=%s', 'main').trim().split(/\r?\n/).slice(1).filter(Boolean);
    assert.deepEqual(files2, ['knowledge/activity/PC-X.jsonl']);
    assert.match(git(t.a, 'status', '--porcelain'), /knowledge\/workflow-map\/discussions\.json/);

    // 3) resolveTargetPushFiles 순수 단위 확인
    assert.deepEqual(
      resolveTargetPushFiles({entry: {kind: '논의 코멘트', file: 'knowledge/workflow-map/discussions.json'}, pc: 'PC-X'}),
      ['knowledge/workflow-map/discussions.json'],
    );
    assert.deepEqual(
      resolveTargetPushFiles({entry: {kind: '한 일: 경쟁 분석'}, pc: 'PC-X'}),
      ['knowledge/activity/PC-X.jsonl', 'knowledge/activity/PC-X.setup.json'],
    );

    // 4) 새벽 자동 마감(files 배열): work-memos.json + discussions.json 두 파일만 올리고 idea-memo.md는 남긴다
    writeFileSync(join(t.a, 'knowledge/work-memos.json'), '{"closed":1}\n');
    writeFileSync(join(t.a, 'knowledge/idea-memo.md'), 'unsaved idea draft\n');
    const r3 = await pushOwnerWrites({
      projectDir: t.a,
      pc: 'PC-X',
      entry: {
        kind: '테스트 자동 마감',
        file: 'knowledge/work-memos.json',
        files: ['knowledge/work-memos.json', 'knowledge/workflow-map/discussions.json'],
      },
    });
    assert.deepEqual([r3.ok, r3.committed, r3.pushed], [true, true, true]);
    const files3 = git(t.remote, 'show', '--name-only', '--format=%s', 'main').trim().split(/\r?\n/).slice(1).filter(Boolean).sort();
    assert.deepEqual(files3, ['knowledge/work-memos.json', 'knowledge/workflow-map/discussions.json']);
    assert.match(git(t.a, 'status', '--porcelain'), /knowledge\/idea-memo\.md/);

    // 5) 파일명 없는 PC 기록 보류 상태에서 대표님 글 버튼이 성공해도 PC 기록 보류가 지워지지 않는다
    git(t.b, 'pull', '-q');
    writeFileSync(join(t.b, 'scripts/other.mjs'), 'ahead on remote\n');
    git(t.b, 'commit', '-q', '-am', 'remote ahead');
    git(t.b, 'push', '-q');
    writeFileSync(join(t.a, 'knowledge/activity/PC-X.jsonl'), '{"at":"2026-12-10T01:00:00Z","kind":"경쟁 분석"}\n');
    const failPc = await pushOwnerWrites({projectDir: t.a, pc: 'PC-X', entry: {kind: '한 일: 경쟁 분석'}});
    assert.equal(failPc.ok, false);
    assert.equal(readOwnerWritesPending(t.a).count, 1);

    git(t.a, 'pull', '-q', '--rebase', '--autostash');
    writeFileSync(join(t.a, 'data/youtube/design-drawer.json'), '{"items":[1]}\n');
    const okDrawer = await pushOwnerWrites({
      projectDir: t.a,
      pc: 'PC-X',
      entry: {kind: '지식서랍 추가', file: 'data/youtube/design-drawer.json'},
    });
    assert.deepEqual([okDrawer.ok, okDrawer.pushed], [true, true]);
    // PC 기록 보류 항목은 아직 PC 파일 대상 전송이 아니었으므로 유지된다
    assert.equal(readOwnerWritesPending(t.a).count, 1);
    // 대화 시작 재전송(entry: null)이 실행되면 비워진다
    const drain = await pushOwnerWrites({projectDir: t.a, pc: 'PC-X'});
    assert.equal(drain.ok, true);
    assert.equal(readOwnerWritesPending(t.a).count, 0);

    // daily-loop.mjs가 논의 변경 시 discussions.json도 함께 넘기는지 코드 계약 확인
    const dailySrc = readFileSync(join(root, 'scripts', 'daily-loop.mjs'), 'utf8');
    assert.ok(dailySrc.includes("files: ['knowledge/work-memos.json', 'knowledge/workflow-map/discussions.json']"));
  } finally { t.cleanup(); }
});

test('㉞-3 보류 목록에 파일 이름 없는 한 일 기록이 섞여도 다른 기록에 적힌 경쟁 영상 데이터 파일을 함께 고른다(2026-12-12 검사 지적 1)', () => {
  const PEND = 'data/youtube/competitor-hub-v2/pending.json';
  const LEDG = 'data/youtube/competitor-hub-v2/ledger.json';
  const files = resolveTargetPushFiles({entry: null, pc: 'PC-X', pendingItems: [
    {kind: '경쟁 분석 결과', file: PEND, files: [PEND, LEDG]},
    {kind: '한 일: 경쟁 분석'},
  ]});
  for (const f of [PEND, LEDG, ...OWNER_WRITE_FILES]) assert.ok(files.includes(f), f);
  // 파일 이름 없는 기록이 없으면 예전처럼 대표님 글 파일은 고르지 않는다
  const only = resolveTargetPushFiles({entry: null, pc: 'PC-X', pendingItems: [{kind: '경쟁 분석 결과', file: PEND, files: [PEND, LEDG]}]});
  assert.ok(only.includes(PEND) && only.includes(LEDG));
  assert.ok(!OWNER_WRITE_FILES.some((f) => only.includes(f)));
});

test('하던 일 쪽지(묶음 5): 쪽지 모양 파일은 어느 PC 것이든 올리고, 쪽지 폴더 밖·다른 모양 경로는 받지 않는다', async () => {
  const mine = 'knowledge/handoff/work-notes/2026-12-11-2210-PC-X-claude.md';
  assert.deepEqual(resolveTargetPushFiles({entry: {kind: '하던 일 쪽지', file: mine}, pc: 'PC-X'}), [mine]);
  assert.deepEqual(resolveTargetPushFiles({entry: {kind: '하던 일 쪽지', file: 'knowledge/handoff/work-notes/2026-12-11-2210-PC-X-gemini-2.md'}, pc: 'PC-X'}), ['knowledge/handoff/work-notes/2026-12-11-2210-PC-X-gemini-2.md']);
  // 다른 PC가 만든 쪽지도 받는다(이어받아 닫은 상태 줄이 원래 PC로 가야 한다 — 묶음 5 검사 지적 2)
  assert.deepEqual(resolveTargetPushFiles({entry: {kind: '하던 일 쪽지', file: 'knowledge/handoff/work-notes/2026-12-11-2210-PC-Y-claude.md'}, pc: 'PC-X'}), ['knowledge/handoff/work-notes/2026-12-11-2210-PC-Y-claude.md']);
  // 이 PC가 만든 쪽지인지 가리는 함수는 그대로(PC 이름이 다른 PC 이름의 앞부분이어도 섞이지 않음)
  assert.equal(isOwnWorkNote('knowledge/handoff/work-notes/2026-12-11-2210-PC-X-claude.md', 'PC'), false);
  assert.equal(isOwnWorkNote(mine, 'PC-X'), true);
  // 쪽지 폴더가 아닌 다른 handoff 파일·하위 폴더·md가 아닌 파일
  for (const other of ['knowledge/handoff/LATEST.md', 'knowledge/handoff/2026-12-11.md', 'knowledge/handoff/work-notes/sub/2026-12-11-2210-PC-X-claude.md', 'knowledge/handoff/work-notes/2026-12-11-2210-PC-X-claude.json', 'scripts/other.mjs']) {
    assert.deepEqual(resolveTargetPushFiles({entry: {kind: '하던 일 쪽지', file: other}, pc: 'PC-X'}), [], other);
  }
  // 윈도우 구분자도 받는다
  assert.deepEqual(resolveTargetPushFiles({entry: {kind: '하던 일 쪽지', file: mine.replace(/\//g, '\\')}, pc: 'PC-X'}), [mine]);
  // 보류 목록에 쪽지가 남아 있으면 대화 시작 재전송이 같이 올린다
  const pending = resolveTargetPushFiles({entry: null, pendingItems: [{kind: '하던 일 쪽지', file: mine}], pc: 'PC-X'});
  assert.ok(pending.includes(mine));

  const t = setup();
  try {
    mkdirSync(join(t.a, 'knowledge/handoff/work-notes'), {recursive: true});
    writeFileSync(join(t.a, mine), '# 하던 일 쪽지\n');
    writeFileSync(join(t.a, 'knowledge/handoff/work-notes/2026-12-11-2210-PC-Y-claude.md'), '# 다른 PC 쪽지\n');
    writeFileSync(join(t.a, 'scripts/other.mjs'), 'half-done\n');
    const r = await pushOwnerWrites({projectDir: t.a, pc: 'PC-X', entry: {kind: '하던 일 쪽지', file: mine}});
    assert.deepEqual([r.ok, r.committed, r.pushed], [true, true, true]);
    const files = git(t.remote, 'show', '--name-only', '--format=%s', 'main').trim().split(/\r?\n/);
    assert.match(files[0], /^PC 기록 자동 올림: 하던 일 쪽지 \(2026-12-11-2210-PC-X-claude\.md\)/);
    assert.deepEqual(files.slice(1).filter(Boolean), [mine], '그 쪽지 하나만 담긴다');
    const left = git(t.a, 'status', '--porcelain', '--untracked-files=all');
    assert.match(left, /PC-Y-claude\.md/, '이번에 넘기지 않은 쪽지는 덩달아 안 올라간다');
    assert.match(left, /scripts\/other\.mjs/, '하던 코드는 덩달아 안 올라간다');
  } finally { t.cleanup(); }
});

test('하던 일 쪽지(묶음 5 검사 지적 2): PC-A가 만든 쪽지를 PC-B가 닫으면 닫힘이 원래 PC로 가고 안내판에서 빠진다', async () => {
  const {writeNote, closeNote, openNotes} = await import('../work-note.mjs');
  const t = setup();
  try {
    // PC-A: 쪽지를 쓰고 올린다(안 올린 변경 없음 → 어느 PC에서나)
    const {rel} = writeNote(t.a, {ai: 'claude', pc: 'PC-A', at: new Date('2026-12-11T13:19:00Z'), reason: 'rate_limit', session: 'sess-a'});
    const upA = await pushOwnerWrites({projectDir: t.a, pc: 'PC-A', entry: {kind: '하던 일 쪽지', file: rel}});
    assert.deepEqual([upA.ok, upA.pushed], [true, true]);
    // PC-B: 받아서 이어받고 닫은 뒤 올린다
    git(t.b, 'pull', '-q');
    assert.deepEqual(openNotes(t.b).map((n) => n.rel), [rel]);
    closeNote(t.b, rel, 'PC-B에서 시험 돌려 이어서 끝냄');
    const upB = await pushOwnerWrites({projectDir: t.b, pc: 'PC-B', entry: {kind: '하던 일 쪽지', file: rel}});
    assert.deepEqual([upB.ok, upB.committed, upB.pushed], [true, true, true], '다른 PC 쪽지의 닫힘도 커밋·푸시된다');
    assert.equal(git(t.b, 'status', '--porcelain', '--', rel).trim(), '', 'PC-B에 올라가지 않은 수정이 남지 않는다');
    // PC-A: 받으면 닫혀 있고 안내판(열린 쪽지)에서 빠진다
    git(t.a, 'pull', '-q');
    assert.deepEqual(openNotes(t.a), []);
    assert.match(readFileSync(join(t.a, rel), 'utf8'), /- 상태: 닫힘 · .* · `PC-B에서 시험 돌려 이어서 끝냄`/);
  } finally { t.cleanup(); }
});

test('조사탭 가져오기 기록은 그 자리에서 그 파일만 올라간다 — 다른 PC 브리핑이 오늘 조사탭을 다시 달라고 하지 않게(bug-20261212-10)', async () => {
  const {SHARED_RECORD_FILES} = await import('../owner-write-push.mjs');
  const {STUDIO_IMPORT_LOG_REL} = await import('../import-studio-research.mjs');
  assert.ok(SHARED_RECORD_FILES.includes(STUDIO_IMPORT_LOG_REL), '가져오기 기록 경로가 두 파일에서 어긋나면 안 된다');
  const entry = {kind: '조사탭 가져오기 기록', file: STUDIO_IMPORT_LOG_REL};
  assert.deepEqual(resolveTargetPushFiles({entry, pc: 'PC-X'}), [STUDIO_IMPORT_LOG_REL]);
  // 올리지 못해 남은 기록도 다음 대화 시작 때 다시 올라간다
  assert.ok(resolveTargetPushFiles({pendingItems: [entry], pc: 'PC-X'}).includes(STUDIO_IMPORT_LOG_REL));

  const t = setup();
  try {
    mkdirSync(join(t.a, dirname(STUDIO_IMPORT_LOG_REL)), {recursive: true});
    writeFileSync(join(t.a, STUDIO_IMPORT_LOG_REL), '{"runs":[{"at":"2026-12-12T02:30:00.000Z","pc":"PC-X"}]}\n');
    writeFileSync(join(t.a, 'scripts/other.mjs'), 'ai half-done work\n');
    const r = await pushOwnerWrites({projectDir: t.a, entry, pc: 'PC-X'});
    assert.deepEqual([r.ok, r.committed, r.pushed], [true, true, true]);
    const files = git(t.remote, 'show', '--name-only', '--format=%s', 'main').trim().split(/\r?\n/);
    assert.match(files[0], /^PC 기록 자동 올림: 조사탭 가져오기 기록 \(studio-import-log\.json\)/);
    assert.deepEqual(files.slice(1).filter(Boolean), [STUDIO_IMPORT_LOG_REL]);
    assert.match(git(t.a, 'status', '--porcelain'), /scripts\/other\.mjs/); // 하던 일은 그대로 남는다
    git(t.b, 'pull', '-q');
    assert.match(readFileSync(join(t.b, STUDIO_IMPORT_LOG_REL), 'utf8'), /PC-X/); // 다른 PC는 받으면 오늘 기록을 본다
  } finally { t.cleanup(); }
});

test('㉑ 경쟁 영상 데이터 바로 올리기 허용 범위: 대기 목록·장부·영상 파일(번호 11자)만 받고 그 밖의 허브 파일은 버린다(2026-12-12 묶음 1)', async () => {
  const {isSharedRecordPath, SHARED_RECORD_FILES, autoPushFiles} = await import('../owner-write-push.mjs');
  const hub = 'data/youtube/competitor-hub-v2';
  const entry = {kind: '경쟁 분석 결과', file: `${hub}/pending.json`, files: [`${hub}/pending.json`, `${hub}/ledger.json`, `${hub}/items/AAAAAAAAAA1.json`, `${hub}/audience-needs.json`, `${hub}/trend-clips/x.json`, `${hub}/items/bad.json`, `${hub}/items/../ledger.json`]};
  assert.deepEqual(resolveTargetPushFiles({entry, pc: 'PC-X'}), [`${hub}/pending.json`, `${hub}/ledger.json`, `${hub}/items/AAAAAAAAAA1.json`]);
  // 윈도우 구분자도 받는다
  assert.deepEqual(resolveTargetPushFiles({entry: {kind: 'x', file: `${hub}\\items\\AAAAAAAAAA1.json`}, pc: 'PC-X'}), [`${hub}/items/AAAAAAAAAA1.json`]);
  assert.deepEqual([...SHARED_RECORD_FILES], ['data/youtube/studio-import-log.json', `${hub}/pending.json`, `${hub}/ledger.json`]);
  // 새벽 자동 올리기 목록에는 고정 3개만 더한다(영상 파일은 넣지 않는다)
  assert.ok(autoPushFiles('PC-X').includes(`${hub}/ledger.json`));
  assert.equal(autoPushFiles('PC-X').some((f) => f.includes('/items/')), false);
  assert.equal(isSharedRecordPath(`${hub}/items/AAAAAAAAAA1.json`), true);
  assert.equal(isSharedRecordPath(`${hub}/items/AAAAAAAAAA12.json`), false);
  // 올리지 못해 남은 기록도 다음 대화 시작 때 같은 범위로 다시 올라간다
  assert.ok(resolveTargetPushFiles({pendingItems: [entry], pc: 'PC-X'}).includes(`${hub}/items/AAAAAAAAAA1.json`));
});

test('㉒ 경쟁 분석 결과: 진짜 임시 저장소에서 대기 목록·장부·영상 파일 3개만 커밋·푸시하고 다른 허브 파일은 남긴다', async () => {
  const t = setup();
  try {
    const hub = 'data/youtube/competitor-hub-v2';
    const files = [`${hub}/pending.json`, `${hub}/ledger.json`, `${hub}/items/AAAAAAAAAA1.json`];
    for (const f of [...files, `${hub}/audience-needs.json`]) { mkdirSync(join(t.a, dirname(f)), {recursive: true}); writeFileSync(join(t.a, f), 'v1\n'); }
    git(t.a, 'add', '--', ...files, `${hub}/audience-needs.json`); git(t.a, 'commit', '-q', '-m', 'hub base'); git(t.a, 'push', '-q');
    for (const f of [...files, `${hub}/audience-needs.json`]) writeFileSync(join(t.a, f), 'v2\n');
    writeFileSync(join(t.a, `${hub}/items/BBBBBBBBBB2.json`), 'new item not in entry\n'); // 이번에 넘기지 않은 영상 파일
    const r = await pushOwnerWrites({projectDir: t.a, pc: 'PC-X', entry: {kind: '경쟁 분석 결과', file: files[0], files}});
    assert.deepEqual([r.ok, r.committed, r.pushed], [true, true, true]);
    const shown = git(t.remote, 'show', '--name-only', '--format=%s', 'main').trim().split(/\r?\n/);
    assert.match(shown[0], /^PC 기록 자동 올림: 경쟁 분석 결과 \(/);
    for (const name of ['pending.json', 'ledger.json', 'AAAAAAAAAA1.json']) assert.ok(shown[0].includes(name), `제목에 ${name}`);
    assert.deepEqual(shown.slice(1).filter(Boolean).sort(), [...files].sort());
    const left = git(t.a, 'status', '--porcelain', '--untracked-files=all');
    assert.match(left, /audience-needs\.json/); // 새벽 동기화가 올릴 파일은 덩달아 안 올라간다
    assert.match(left, /BBBBBBBBBB2\.json/);
  } finally { t.cleanup(); }
});
