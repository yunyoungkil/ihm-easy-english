// 안전한 받기 시험: 진짜 git으로 임시 원격(bare)과 클론 두 개(집 PC=a, 노트북=b)를 만든다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, chmodSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {safePull, isDataPath, isRegeneratedPath, describeResult, redrawWorkflowMap} from '../safe-pull.mjs';

const git = (cwd, ...args) => execFileSync('git', ['-c', 'core.autocrlf=false', ...args], {cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']}).trim();
const write = (root, rel, text) => { mkdirSync(join(root, rel, '..'), {recursive: true}); writeFileSync(join(root, rel), text, 'utf8'); };
const read = (root, rel) => readFileSync(join(root, rel), 'utf8');

function setup() {
  const base = mkdtempSync(join(tmpdir(), 'safe-pull-'));
  const remote = join(base, 'remote.git');
  mkdirSync(remote);
  git(remote, 'init', '--bare', '-b', 'main');
  const seed = join(base, 'seed');
  mkdirSync(seed);
  git(seed, 'init', '-b', 'main');
  git(seed, 'config', 'user.email', 't@t'); git(seed, 'config', 'user.name', 't');
  write(seed, 'data/youtube/catalog.json', '{"v":1}\n');
  write(seed, 'data/youtube/packaging-cases.json', '{"cases":1}\n');
  write(seed, 'scripts/x.mjs', 'export const a = 1;\n');
  write(seed, 'README.md', 'hello\n');
  git(seed, 'add', '-A'); git(seed, 'commit', '-m', 'seed');
  git(seed, 'remote', 'add', 'origin', remote); git(seed, 'push', '-u', 'origin', 'main');
  const clone = (name) => {
    const dir = join(base, name);
    git(base, 'clone', remote, dir);
    git(dir, 'config', 'user.email', 't@t'); git(dir, 'config', 'user.name', 't'); git(dir, 'config', 'core.autocrlf', 'false');
    return dir;
  };
  return {base, remote, a: clone('pcA'), b: clone('pcB'), backupRoot: join(base, 'backup')};
}

/** 집 PC(a)가 파일을 고쳐 올린다. */
function pushFromA(a, files, msg = 'update') {
  for (const [rel, text] of Object.entries(files)) write(a, rel, text);
  git(a, 'add', ...Object.keys(files)); git(a, 'commit', '-m', msg); git(a, 'push');
}

test('① 노트북이 고친 자동 데이터 파일이 원격 변경과 부딪히면 백업 후 원격 것으로 맞추고 받는다', async () => {
  const {a, b, backupRoot} = setup();
  write(b, 'data/youtube/catalog.json', '{"v":"notebook"}\n');
  pushFromA(a, {'data/youtube/catalog.json': '{"v":2}\n'});
  const logs = [];
  const r = await safePull({projectDir: b, backupRoot, now: new Date('2026-11-27T01:02:03Z'), log: (m) => logs.push(m)});
  assert.equal(r.ok, true);
  assert.deepEqual(r.restored, ['data/youtube/catalog.json']);
  assert.equal(read(b, 'data/youtube/catalog.json'), '{"v":2}\n');
  assert.ok(r.backupDir.startsWith(backupRoot));
  assert.equal(read(r.backupDir, 'data/youtube/catalog.json'), '{"v":"notebook"}\n');
  assert.deepEqual(r.conflictsNonData, []);
  assert.equal(r.upToDate, false);
  assert.ok(logs.length > 0);
  assert.equal(git(b, 'status', '--porcelain', '--untracked-files=no'), '');
  assert.match(describeResult(r), /원격 것으로 맞추고 백업/);
});

test('① 스테이지된 변경도 같은 방식으로 처리한다', async () => {
  const {a, b, backupRoot} = setup();
  write(b, 'data/youtube/catalog.json', '{"v":"staged"}\n');
  git(b, 'add', 'data/youtube/catalog.json');
  pushFromA(a, {'data/youtube/catalog.json': '{"v":2}\n'});
  const r = await safePull({projectDir: b, backupRoot});
  assert.equal(r.ok, true);
  assert.deepEqual(r.restored, ['data/youtube/catalog.json']);
  assert.equal(read(b, 'data/youtube/catalog.json'), '{"v":2}\n');
  assert.equal(read(r.backupDir, 'data/youtube/catalog.json'), '{"v":"staged"}\n');
});

test('② 원격이 안 바꾼 사람 정리 파일은 그대로 남는다', async () => {
  const {a, b, backupRoot} = setup();
  write(b, 'data/youtube/packaging-cases.json', '{"cases":"mine"}\n');
  pushFromA(a, {'data/youtube/catalog.json': '{"v":2}\n'});
  const r = await safePull({projectDir: b, backupRoot});
  assert.equal(r.ok, true);
  assert.deepEqual(r.restored, []);
  assert.equal(r.backupDir, null);
  assert.equal(read(b, 'data/youtube/packaging-cases.json'), '{"cases":"mine"}\n');
  assert.equal(read(b, 'data/youtube/catalog.json'), '{"v":2}\n');
});

test('③ 코드 파일이 부딪히면 아무것도 건드리지 않고 받지 않는다(충돌 표시가 남지 않게)', async () => {
  const {a, b, backupRoot} = setup();
  const headBefore = git(b, 'rev-parse', 'HEAD');
  write(b, 'scripts/x.mjs', 'export const a = "notebook";\n');
  write(b, 'data/youtube/catalog.json', '{"from":"notebook"}\n');
  pushFromA(a, {'scripts/x.mjs': 'export const a = 2;\n', 'data/youtube/catalog.json': '{"from":"host"}\n'});
  const r = await safePull({projectDir: b, backupRoot});
  assert.equal(r.ok, false);
  assert.equal(r.stage, 'conflict');
  assert.deepEqual(r.conflictsNonData, ['scripts/x.mjs']);
  assert.deepEqual(r.restored, []);
  // 받지 않았고(HEAD 그대로), 노트북 파일은 충돌 표시 없이 그대로, 데이터 파일도 맞추지 않음, stash도 없음
  assert.equal(git(b, 'rev-parse', 'HEAD'), headBefore);
  assert.equal(read(b, 'scripts/x.mjs'), 'export const a = "notebook";\n');
  assert.equal(read(b, 'data/youtube/catalog.json'), '{"from":"notebook"}\n');
  assert.equal(git(b, 'stash', 'list'), '');
  assert.ok(!existsSync(backupRoot));
});

test('④ 부딪힘이 없으면 그냥 받고 backupDir은 null이다', async () => {
  const {a, b, backupRoot} = setup();
  pushFromA(a, {'README.md': 'hello 2\n'});
  const r = await safePull({projectDir: b, backupRoot});
  assert.equal(r.ok, true);
  assert.equal(r.backupDir, null);
  assert.deepEqual(r.restored, []);
  assert.equal(r.upToDate, false);
  assert.equal(read(b, 'README.md'), 'hello 2\n');
  assert.ok(!existsSync(backupRoot));
  const again = await safePull({projectDir: b, backupRoot});
  assert.equal(again.ok, true);
  assert.equal(again.upToDate, true);
});

test('⑤ 원격(upstream)이 없으면 건너뛴다', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'safe-pull-noup-'));
  git(dir, 'init', '-b', 'main');
  git(dir, 'config', 'user.email', 't@t'); git(dir, 'config', 'user.name', 't'); git(dir, 'config', 'core.autocrlf', 'false');
  write(dir, 'a.txt', '1\n');
  git(dir, 'add', '-A'); git(dir, 'commit', '-m', 'x');
  const r = await safePull({projectDir: dir, backupRoot: join(dir, '..', 'unused-backup')});
  assert.deepEqual(r, {skipped: '원격 없음'});
  assert.match(describeResult(r), /원격 없음/);
});

test('fetch가 실패하면 던지지 않고 {ok:false, stage:fetch}를 돌려준다', async () => {
  const {b, backupRoot} = setup();
  git(b, 'remote', 'set-url', 'origin', join(tmpdir(), 'no-such-remote-dir.git'));
  const r = await safePull({projectDir: b, backupRoot});
  assert.equal(r.ok, false);
  assert.equal(r.stage, 'fetch');
  assert.ok(r.error.length > 0);
});

test('⑥ isDataPath: 자동 데이터 경로만 맞는다', () => {
  for (const p of [
    'data/youtube/catalog.json',
    'data/youtube/retention/new.json',
    'data/blog/posts.json',
    'data/loop-host.json',
    'output/upload-packages/ep30/status.json',
    'output/upload-packages/ep30-shorts/shorts-status.json',
    'data\\youtube\\comments.json',
  ]) assert.equal(isDataPath(p), true, p);
  for (const p of [
    'scripts/x.mjs',
    'knowledge/now.md',
    'data/other/file.json',
    'data/youtubeX/a.json',
    'data/loop-host.json.bak',
    'output/upload-packages/ep30/video.mp4',
    'output/upload-packages/ep30/sub/status.json',
    'output/upload-packages/status.json',
  ]) assert.equal(isDataPath(p), false, p);
});

test('⑦ 백업은 최근 10회분만 남는다', async () => {
  const {a, b, backupRoot} = setup();
  for (let i = 0; i < 12; i += 1) {
    write(b, 'data/youtube/catalog.json', `{"local":${i}}\n`);
    pushFromA(a, {'data/youtube/catalog.json': `{"remote":${i}}\n`}, `u${i}`);
    const r = await safePull({projectDir: b, backupRoot, now: new Date(Date.UTC(2026, 10, 1 + i))});
    assert.equal(r.ok, true);
    assert.equal(r.restored.length, 1);
  }
  const dirs = readdirSync(backupRoot).sort();
  assert.equal(dirs.length, 10);
  assert.ok(dirs[0].startsWith('2026-11-03'), dirs[0]); // 가장 오래된 두 개(11-01, 11-02)가 지워졌다
  assert.ok(dirs[9].startsWith('2026-11-12'), dirs[9]);
});

test('바꿔 끼운 git으로 fetch 실패를 던지지 않고 알린다', async () => {
  const git2 = async (args) => {
    if (args[0] === 'rev-parse') return {code: 0, out: 'origin/main\n'};
    return {code: 1, out: 'network down'};
  };
  const r = await safePull({projectDir: '.', git: git2, backupRoot: join(tmpdir(), 'unused')});
  assert.deepEqual(r, {ok: false, stage: 'fetch', error: 'network down'});
});

test('⑧ 이 PC가 다시 그린 연결 지도(생성 파일)가 원격 지도와 부딪히면 백업 후 원격 것으로 맞추고 받는다(2026-12-05)', async () => {
  // 12/05 아침 노트북: 대시보드를 켤 때 시각만 바뀐 지도 9개가 남아, 집 PC가 지도를 올린 뒤 받기가 멈췄다.
  const {a, b, backupRoot} = setup();
  pushFromA(a, {'knowledge/workflow-map/viewer.html': '<p>갱신 2026-12-04 17:09 KST</p>\n', 'knowledge/workflow-map/discussions.json': '[]\n'}, 'map v1');
  const first = await safePull({projectDir: b, backupRoot});
  assert.equal(first.ok, true);
  write(b, 'knowledge/workflow-map/viewer.html', '<p>갱신 2026-12-04 17:10 KST</p>\n'); // 노트북이 다시 그림(시각만 다름)
  pushFromA(a, {'knowledge/workflow-map/viewer.html': '<p>갱신 2026-12-05 01:48 KST · 새 논의</p>\n'}, 'map v2');
  const r = await safePull({projectDir: b, backupRoot});
  assert.equal(r.ok, true, describeResult(r));
  assert.deepEqual(r.restored, ['knowledge/workflow-map/viewer.html']);
  assert.equal(read(b, 'knowledge/workflow-map/viewer.html'), '<p>갱신 2026-12-05 01:48 KST · 새 논의</p>\n');
  assert.equal(read(r.backupDir, 'knowledge/workflow-map/viewer.html'), '<p>갱신 2026-12-04 17:10 KST</p>\n');
  assert.deepEqual(r.conflictsNonData, []);
});

test('⑧ 지도 원본(논의 기록)이 부딪히면 생성 파일과 달리 건드리지 않고 멈춘다', async () => {
  const {a, b, backupRoot} = setup();
  pushFromA(a, {'knowledge/workflow-map/discussions.json': '[]\n'}, 'disc v1');
  await safePull({projectDir: b, backupRoot});
  write(b, 'knowledge/workflow-map/discussions.json', '[{"id":"노트북 논의"}]\n');
  pushFromA(a, {'knowledge/workflow-map/discussions.json': '[{"id":"집 논의"}]\n'}, 'disc v2');
  const r = await safePull({projectDir: b, backupRoot});
  assert.equal(r.ok, false);
  assert.equal(r.stage, 'conflict');
  assert.deepEqual(r.conflictsNonData, ['knowledge/workflow-map/discussions.json']);
  assert.equal(read(b, 'knowledge/workflow-map/discussions.json'), '[{"id":"노트북 논의"}]\n');
});

test('⑧ isRegeneratedPath: 지도 생성 파일 9종만 맞는다', () => {
  assert.equal(isRegeneratedPath('knowledge/workflow-map/viewer.html'), true);
  assert.equal(isRegeneratedPath(['knowledge', 'workflow-map', 'ai-summary.md'].join(String.fromCharCode(92))), true, '윈도 경로 구분자도 맞는다');
  assert.equal(isRegeneratedPath('knowledge/workflow-map/discussions.json'), false);
  assert.equal(isRegeneratedPath('scripts/workflow-map.mjs'), false);
  assert.equal(isRegeneratedPath('knowledge/workflow-map/README.md'), true);
  assert.equal(isRegeneratedPath('README.md'), false);
});

test('⑨ 지난 받기가 지도 파일에 충돌 표시(UU)를 남겼으면, 원격이 다시 안 바꿨어도 백업 후 맞추고 받는다(2026-12-05)', async () => {
  // 새벽 데이터 올리기가 거절되면 pull --rebase --autostash가 다시 그린 지도에 충돌 표시를 남길 수 있다(11/27 실측: 종료 코드 0, UU).
  const {a, b, backupRoot} = setup();
  pushFromA(a, {'knowledge/workflow-map/viewer.html': 'v1\n'}, 'map v1');
  await safePull({projectDir: b, backupRoot});
  write(b, 'knowledge/workflow-map/viewer.html', 'v1 다시 그림\n');
  pushFromA(a, {'knowledge/workflow-map/viewer.html': 'v2\n'}, 'map v2');
  try { git(b, 'pull', '--rebase', '--autostash'); } catch { /* 충돌 표시를 남기는 것이 목적 */ }
  const unmergedBefore = git(b, 'diff', '--name-only', '--diff-filter=U');
  assert.equal(unmergedBefore, 'knowledge/workflow-map/viewer.html', `UU 상태를 만들지 못함: ${git(b, 'status', '--porcelain')}`);
  pushFromA(a, {'data/youtube/catalog.json': '{"v":3}\n'}, 'data only');
  const r = await safePull({projectDir: b, backupRoot});
  assert.equal(r.ok, true, describeResult(r));
  assert.ok(r.restored.includes('knowledge/workflow-map/viewer.html'));
  assert.equal(read(b, 'knowledge/workflow-map/viewer.html'), 'v2\n');
  assert.equal(read(b, 'data/youtube/catalog.json'), '{"v":3}\n');
  assert.equal(git(b, 'diff', '--name-only', '--diff-filter=U'), '');
});

// 2026-12-06 대표님: 다른 PC가 한 일이 이 PC 지도에 바로 보여야 한다(PC 맥락 잇기 1묶음). 받은 뒤 지도를 다시 그린다.
test('지도: 새로 받은 것이 있으면 지도를 다시 그리고, 받을 게 없으면 그리지 않는다(기본 auto)', async () => {
  const {a, b, backupRoot} = setup();
  pushFromA(a, {'README.md': 'hello map\n'});
  const calls = [];
  const redraw = async (dir) => { calls.push(dir); return 'redrawn'; };
  const r = await safePull({projectDir: b, backupRoot, redraw});
  assert.equal(r.ok, true);
  assert.equal(r.map, 'redrawn');
  assert.deepEqual(calls, [b]);
  const again = await safePull({projectDir: b, backupRoot, redraw});
  assert.equal(again.upToDate, true);
  assert.equal(again.map, undefined);
  assert.equal(calls.length, 1);
});

test('지도: 대화 시작(always)은 받을 게 없어도 다시 그리고, 실패하면 받기 요약에 알린다', async () => {
  const {b, backupRoot} = setup();
  const r = await safePull({projectDir: b, backupRoot, redrawMap: 'always', redraw: async () => '지도 다시 그리기 실패: 시험'});
  assert.equal(r.upToDate, true);
  assert.equal(r.map, '지도 다시 그리기 실패: 시험');
  assert.match(describeResult(r), /지도 다시 그리기 실패/);
  const off = await safePull({projectDir: b, backupRoot, redrawMap: false, redraw: async () => { throw new Error('불리면 안 됨'); }});
  assert.equal(off.map, undefined);
});

test('지도: 지도 코드가 없는 저장소에서는 아무것도 하지 않는다', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'safe-pull-nomap-'));
  assert.equal(await redrawWorkflowMap(dir), 'no-map-script');
});

test('대화 시작 훅은 받을 게 없어도 지도를 그리고, 같은 날 두 번째 대화도 대시보드를 켠다', () => {
  const core = readFileSync(new URL('../session-briefing-core.mjs', import.meta.url), 'utf8');
  assert.match(core, /safePull\(\{projectDir, redrawMap: 'always'\}\)/);
  assert.match(core, /if \(pulled\.map === undefined\) await redrawWorkflowMap\(projectDir\)/);
  const hook = readFileSync(new URL('../session-briefing-hook.mjs', import.meta.url), 'utf8');
  assert.ok(hook.includes('runSharedStartupPrep('), '대화 시작 훅이 공통 시작 준비를 불러야 한다');
  const cont = hook.slice(hook.indexOf('if (await hasBriefedToday({state})) {'));
  assert.ok(cont.indexOf('ensureDashboard(') > -1 && cont.indexOf('ensureDashboard(') < cont.indexOf('buildContinuationContext'), '이어 가는 대화 경로에서 출력 전에 대시보드를 켜야 한다');
});

test('⑩ 원격과 겹치는 새로 생긴(untracked) 자동 데이터 파일도 백업 후 치우고 받는다(12/09 묶음 B)', async () => {
  const {a, b, backupRoot} = setup();
  // 두 PC가 같은 경쟁 영상 결과 파일을 각자 새로 만든 상황(HEAD에 없음)
  write(b, 'data/youtube/competitor-hub-v2/items/newVid1.json', '{"pc":"b"}\n');
  pushFromA(a, {'data/youtube/competitor-hub-v2/items/newVid1.json': '{"pc":"a"}\n'}, 'add newVid1');
  const r = await safePull({projectDir: b, backupRoot});
  assert.equal(r.ok, true, describeResult(r));
  assert.deepEqual(r.restored, ['data/youtube/competitor-hub-v2/items/newVid1.json']);
  assert.equal(read(b, 'data/youtube/competitor-hub-v2/items/newVid1.json'), '{"pc":"a"}\n');
  assert.equal(read(r.backupDir, 'data/youtube/competitor-hub-v2/items/newVid1.json'), '{"pc":"b"}\n');
});

test('⑪ 공용 깃 잠금: 죽은 PID 잠금은 즉시 회수하고, 동시 실행은 순차적으로 통과한다(12/09 묶음 B)', async () => {
  const {withGitLock, gitLockPath} = await import('../git-lock.mjs');
  const {b} = setup();
  const lf = gitLockPath(b);
  write(b, '.git/ihm-git-op.lock', JSON.stringify({pid: 999999, at: new Date().toISOString(), label: 'dead'}));
  const order = [];
  const p1 = withGitLock(b, 'first', async () => {
    order.push('start-1');
    await new Promise((r) => setTimeout(r, 80));
    order.push('end-1');
    return 'ok-1';
  }, {isAlive: (pid) => pid === process.pid, waitMs: 2000, pollMs: 20});
  await new Promise((r) => setTimeout(r, 20));
  const p2 = withGitLock(b, 'second', async () => {
    order.push('start-2');
    order.push('end-2');
    return 'ok-2';
  }, {isAlive: (pid) => pid === process.pid, waitMs: 2000, pollMs: 20});
  const [r1, r2] = await Promise.all([p1, p2]);
  assert.equal(r1, 'ok-1');
  assert.equal(r2, 'ok-2');
  assert.deepEqual(order, ['start-1', 'end-1', 'start-2', 'end-2']);
  assert.equal(existsSync(lf), false);
});

// ---- 2026-12-11 bug-20261211-3: 받은 뒤 치워 둔 변경이 보관함에 남는 사고 ----

const AUTO_FILE = 'knowledge/handoff/auto/PC.md';

/** b가 이 PC 커밋 1개 + 저장 안 한 변경(자동 파일·README·notes)을 갖고, a가 다른 파일을 올린 상태. 커밋 직후 훅이 hookTarget에 한 줄씩 쓴다. */
function autostashScenario(hookTarget) {
  const env = setup();
  const {base, a, b} = env;
  pushFromA(a, {[AUTO_FILE]: '| 처음 |\n', 'notes.md': 'notes\n'});
  git(b, 'pull');
  write(b, 'local.txt', 'local commit\n');
  git(b, 'add', 'local.txt'); git(b, 'commit', '-m', 'local');
  const hooks = join(base, 'hooks');
  mkdirSync(hooks);
  const hook = join(hooks, 'post-commit');
  writeFileSync(hook, `#!/bin/sh\necho "row $(git rev-parse --short HEAD)" >> ${hookTarget}\n`, 'utf8');
  chmodSync(hook, 0o755);
  git(b, 'config', 'core.hooksPath', hooks.replace(/\\/g, '/'));
  write(b, AUTO_FILE, '| 처음 |\n| 받기 전에 고침 |\n');
  write(b, 'README.md', 'hello\n미커밋 변경\n');
  if (hookTarget === 'notes.md') write(b, 'notes.md', 'notes\n미커밋 메모\n');
  pushFromA(a, {'other.txt': 'from a\n'});
  return env;
}

test('⑫ 다시 쌓는 중 훅이 자동 파일에 써도 이 PC의 저장 안 한 변경이 제자리에 돌아오고 보관함이 비는 걸 알려 준다', async () => {
  const {b, backupRoot} = autostashScenario(AUTO_FILE);
  const r = await safePull({projectDir: b, backupRoot, redrawMap: false});
  assert.equal(r.ok, true, describeResult(r));
  assert.deepEqual(r.autostashRecovered, [AUTO_FILE]);
  assert.ok(r.autostashBackupDir.startsWith(backupRoot));
  assert.equal(read(b, 'README.md'), 'hello\n미커밋 변경\n');
  assert.equal(read(b, AUTO_FILE), '| 처음 |\n| 받기 전에 고침 |\n');
  assert.equal(git(b, 'stash', 'list'), '');
  assert.match(describeResult(r), /다시 돌려놓음/);
});

test('⑫ 되돌려 놓지 못하면 받기 실패(autostash)로 크게 알리고 보관함은 그대로 둔다', async () => {
  const {b, backupRoot} = autostashScenario('notes.md');
  const r = await safePull({projectDir: b, backupRoot, redrawMap: false});
  assert.equal(r.ok, false);
  assert.equal(r.stage, 'autostash');
  assert.equal(r.stashRef, 'stash@{0}');
  assert.match(r.error, /임시 보관함/);
  assert.match(describeResult(r), /^받기 실패\(autostash\)/);
  assert.equal(git(b, 'stash', 'list').split('\n').length, 1);
});
