// 안전한 받기 시험: 진짜 git으로 임시 원격(bare)과 클론 두 개(집 PC=a, 노트북=b)를 만든다.
import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, chmodSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {safePull, isDataPath, isRegeneratedPath, describeResult, redrawWorkflowMap} from '../safe-pull.mjs';
import {removeTempDirSafe} from '../test-temp-sandbox.mjs';

const createdTempDirs = [];
after(() => { for (const d of createdTempDirs) removeTempDirSafe(d); });

const git = (cwd, ...args) => execFileSync('git', ['-c', 'core.autocrlf=false', ...args], {cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']}).trim();
const write = (root, rel, text) => { mkdirSync(join(root, rel, '..'), {recursive: true}); writeFileSync(join(root, rel), text, 'utf8'); };
const read = (root, rel) => readFileSync(join(root, rel), 'utf8');

function setup() {
  const base = mkdtempSync(join(tmpdir(), 'safe-pull-'));
  createdTempDirs.push(base);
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
  createdTempDirs.push(dir);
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
  createdTempDirs.push(dir);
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
  // 두 PC가 같은 자동 데이터 파일을 각자 새로 만든 상황(HEAD에 없음). 경쟁 영상 데이터 4종은 영상별로 합치므로(2026-12-12 묶음 1) 합치기 대상이 아닌 경로를 쓴다.
  const rel = 'data/youtube/competitor-hub-v2/trend-clips/newVid1.json';
  write(b, rel, '{"pc":"b"}\n');
  pushFromA(a, {[rel]: '{"pc":"a"}\n'}, 'add newVid1');
  const r = await safePull({projectDir: b, backupRoot});
  assert.equal(r.ok, true, describeResult(r));
  assert.deepEqual(r.restored, [rel]);
  assert.equal(read(b, rel), '{"pc":"a"}\n');
  assert.equal(read(r.backupDir, rel), '{"pc":"b"}\n');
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

// ---- 경쟁 영상 데이터 영상별 합치기(2026-12-12 묶음 1, bug-20261212-10) ----
const HUB = 'data/youtube/competitor-hub-v2';
const PEND = `${HUB}/pending.json`;
const LEDG = `${HUB}/ledger.json`;
const ILOG = 'data/youtube/studio-import-log.json';
const ITEM0 = `${HUB}/items/X0000000000.json`;
const pitem = (id, extra = {}) => ({videoId: id, multiplier: 3, capped: false, sourceTag: '조사탭-쇼츠-최근', query: '', addedAt: '2026-12-12T01:00:00.000Z', attempts: 0, lastReason: '', ...extra});
const J = (x) => `${JSON.stringify(x, null, 2)}\n`;
const parse = (root, rel) => JSON.parse(read(root, rel));

// 두 PC가 같은 시작점(대기 X0 한 편, 장부·기록 비어 있음, 영상 파일 X0 미분석)에서 출발한 상태를 만든다.
function hubSetup() {
  const t = setup();
  pushFromA(t.a, {
    [PEND]: J({version: 1, items: [pitem('X0000000000')]}),
    [LEDG]: J({version: 1, updatedAt: '2026-12-12T00:00:00.000Z', entries: {}}),
    [ILOG]: J({runs: []}),
    [ITEM0]: J({videoId: 'X0000000000', title: '시작점'}),
  }, 'hub base');
  git(t.b, 'pull', '-q');
  return t;
}

test('⑰ 노트북 시나리오: 부딪힌 경쟁 영상 데이터 4종은 원격 것으로 덮지 않고 영상별로 합치고, 내 원래 판은 백업에 남긴다', async () => {
  const {a, b, backupRoot} = hubSetup();
  // B(노트북): 대기에 X1·X2를 더하고(저장 안 함), 장부·가져오기 기록·영상 파일 X0의 스냅샷을 고침. 카탈로그도 고침.
  write(b, PEND, J({version: 1, items: [pitem('X0000000000'), pitem('X1111111111'), pitem('X2222222222')]}));
  write(b, LEDG, J({version: 1, updatedAt: '2026-12-12T12:00:00.000Z', entries: {N0000000000: {status: 'analyzed', analyzedAt: '2026-12-12T11:00:00.000Z'}}}));
  write(b, ILOG, J({runs: [{at: '2026-12-12T03:00:00.000Z', pc: 'NOTEBOOK', files: 1, saved: 0, updated: 1, pending: 2, deleted: 1}]}));
  write(b, ITEM0, J({videoId: 'X0000000000', title: '시작점', studioSnapshots: {first: {date: '2026-12-08', views: 1}, latest: {date: '2026-12-12', views: 9}}}));
  write(b, 'data/youtube/catalog.json', '{"v":"notebook"}\n');
  const bOriginal = {[PEND]: read(b, PEND), [LEDG]: read(b, LEDG), [ILOG]: read(b, ILOG), [ITEM0]: read(b, ITEM0)};
  // A(집 PC): X0을 분석 끝내(대기에서 빼고) 장부·영상 파일·기록을 올림
  pushFromA(a, {
    [PEND]: J({version: 1, items: []}),
    [LEDG]: J({version: 1, updatedAt: '2026-12-12T06:00:00.000Z', entries: {X0000000000: {status: 'analyzed', analyzedAt: '2026-12-12T05:00:00.000Z'}}}),
    [ILOG]: J({runs: [{at: '2026-12-12T02:00:00.000Z', pc: 'HOME', files: 2, saved: 0, updated: 0, pending: 1, deleted: 2}]}),
    [ITEM0]: J({videoId: 'X0000000000', title: '시작점', analyzedAt: '2026-12-12T05:00:00.000Z', analysis: {ok: 1}}),
    'data/youtube/catalog.json': '{"v":2}\n',
  }, 'A analyzed X0');
  const logs = [];
  const r = await safePull({projectDir: b, backupRoot, now: new Date('2026-12-12T13:00:00Z'), log: (m) => logs.push(m)});
  assert.equal(r.ok, true, describeResult(r));
  assert.deepEqual(parse(b, PEND).items.map((i) => i.videoId), ['X1111111111', 'X2222222222']); // X0은 다른 PC가 끝냄
  const ledger = parse(b, LEDG);
  assert.equal(ledger.entries.X0000000000.status, 'analyzed'); // 집 PC 몫
  assert.equal(ledger.entries.N0000000000.status, 'analyzed'); // 노트북 몫
  assert.equal(ledger.updatedAt, '2026-12-12T12:00:00.000Z');
  assert.deepEqual(parse(b, ILOG).runs.map((x) => x.pc), ['HOME', 'NOTEBOOK']);
  const item = parse(b, ITEM0);
  assert.equal(item.analyzedAt, '2026-12-12T05:00:00.000Z'); // 집 PC 분석본
  assert.equal(item.studioSnapshots.latest.views, 9); // 노트북이 쌓은 스튜디오 숫자
  assert.deepEqual([...r.merged].sort(), [PEND, LEDG, ILOG, ITEM0].sort());
  for (const rel of [PEND, LEDG, ILOG, ITEM0]) assert.equal(r.restored.includes(rel), false, `${rel}는 restored에 없어야 한다`);
  // ⑱ 합치기 대상이 아닌 자동 데이터(카탈로그)는 지금처럼 원격 것 + restored
  assert.deepEqual(r.restored, ['data/youtube/catalog.json']);
  assert.equal(read(b, 'data/youtube/catalog.json'), '{"v":2}\n');
  assert.equal(read(r.backupDir, 'data/youtube/catalog.json'), '{"v":"notebook"}\n');
  // 백업 폴더에 노트북 원래 판 4개
  for (const [rel, original] of Object.entries(bOriginal)) assert.equal(read(r.backupDir, rel), original, `${rel} 백업`);
  assert.ok(logs.some((m) => /영상별로 합침/.test(m)));
  // 합친 결과는 저장 안 한 변경으로 남는다(다음 바로 올리기가 올림)
  const status = git(b, 'status', '--porcelain', '--untracked-files=no');
  for (const rel of [PEND, LEDG, ILOG, ITEM0]) assert.match(status, new RegExp(rel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
  // ⑳ 요약 문구
  assert.match(describeResult(r), /경쟁 영상 데이터 4개는 영상별로 합침\(백업: /);

  // 합친 뒤 다음 받기도 막히지 않는다: 집 PC가 대기에 X9를 더하면 내 X1·X2와 같이 남는다
  pushFromA(a, {[PEND]: J({version: 1, items: [pitem('X9999999999')]})}, 'A queued X9');
  const r2 = await safePull({projectDir: b, backupRoot, now: new Date('2026-12-12T14:00:00Z')});
  assert.equal(r2.ok, true, describeResult(r2));
  assert.deepEqual(parse(b, PEND).items.map((i) => i.videoId).sort(), ['X1111111111', 'X2222222222', 'X9999999999']);
  assert.deepEqual(r2.merged, [PEND]);
});

test('⑲ 내 대기 목록이 깨진 JSON이면 합치지 않고 지금처럼 원격 것 + restored + 백업(던지지 않음)', async () => {
  const {a, b, backupRoot} = hubSetup();
  write(b, PEND, '{"version":1,"items":[{깨짐');
  write(b, ILOG, J({runs: [{at: '2026-12-12T03:00:00.000Z', pc: 'NOTEBOOK'}]}));
  pushFromA(a, {
    [PEND]: J({version: 1, items: [pitem('X7777777777')]}),
    [ILOG]: J({runs: [{at: '2026-12-12T02:00:00.000Z', pc: 'HOME'}]}),
  }, 'A changes');
  const r = await safePull({projectDir: b, backupRoot, now: new Date('2026-12-12T13:00:00Z')});
  assert.equal(r.ok, true, describeResult(r));
  assert.deepEqual(r.restored, [PEND]);
  assert.deepEqual(r.merged, [ILOG]); // 읽을 수 있는 것만 합친다
  assert.deepEqual(parse(b, PEND).items.map((i) => i.videoId), ['X7777777777']);
  assert.equal(read(r.backupDir, PEND), '{"version":1,"items":[{깨짐');
  assert.match(describeResult(r), /원격 것으로 맞추고 백업/);
});

test('합치기 대상 파일을 이 PC만 고친 경우는 받기가 건드리지 않는다(원격이 안 바꿨으면 합칠 일이 없음)', async () => {
  const {a, b, backupRoot} = hubSetup();
  write(b, PEND, J({version: 1, items: [pitem('X0000000000'), pitem('X1111111111')]}));
  pushFromA(a, {'data/youtube/catalog.json': '{"v":3}\n'}, 'A catalog only');
  const r = await safePull({projectDir: b, backupRoot});
  assert.equal(r.ok, true, describeResult(r));
  assert.deepEqual([r.restored, r.merged], [[], []]);
  assert.deepEqual(parse(b, PEND).items.map((i) => i.videoId), ['X0000000000', 'X1111111111']);
});

test('hubMergeOnly: 경쟁 영상 데이터가 아닌 자동 데이터가 부딪히면 백업·덮기 없이 conflict로 돌려주고 작업 파일은 그대로다(2026-12-12)', async () => {
  const {a, b, backupRoot} = hubSetup();
  write(b, PEND, J({version: 1, items: [pitem('X0000000000'), pitem('X1111111111')]}));
  write(b, 'data/youtube/catalog.json', '{"v":"home-night"}\n');
  const bPending = read(b, PEND);
  pushFromA(a, {[PEND]: J({version: 1, items: []}), 'data/youtube/catalog.json': '{"v":2}\n'}, 'A changes both');
  const headBefore = git(b, 'rev-parse', 'HEAD');
  const r = await safePull({projectDir: b, backupRoot, hubMergeOnly: true});
  assert.equal(r.ok, false);
  assert.equal(r.stage, 'conflict');
  assert.deepEqual(r.conflictsData, ['data/youtube/catalog.json']);
  assert.deepEqual([r.restored, r.merged, r.backupDir], [[], [], null]);
  assert.equal(existsSync(backupRoot), false, '백업 폴더를 만들지 않는다');
  assert.equal(read(b, 'data/youtube/catalog.json'), '{"v":"home-night"}\n');
  assert.equal(read(b, PEND), bPending, '허브 파일도 건드리지 않는다');
  assert.equal(git(b, 'rev-parse', 'HEAD'), headBefore, '받지 않았다');
  // 같은 상황에서 옵션을 끄면(기본) 지금처럼 백업 뒤 원격 것으로 맞추고 허브는 합친다
  const normal = await safePull({projectDir: b, backupRoot});
  assert.equal(normal.ok, true, describeResult(normal));
  assert.deepEqual(normal.restored, ['data/youtube/catalog.json']);
  assert.deepEqual(normal.merged, [PEND]);
});

test('hubMergeOnly: 경쟁 영상 데이터 4종만 부딪히면 켜져 있어도 영상별로 합친다', async () => {
  const {a, b, backupRoot} = hubSetup();
  write(b, PEND, J({version: 1, items: [pitem('X0000000000'), pitem('X1111111111')]}));
  pushFromA(a, {[PEND]: J({version: 1, items: []}), [LEDG]: J({version: 1, updatedAt: '2026-12-12T06:00:00.000Z', entries: {X0000000000: {status: 'analyzed', analyzedAt: '2026-12-12T05:00:00.000Z'}}})}, 'A analyzed X0');
  const r = await safePull({projectDir: b, backupRoot, hubMergeOnly: true});
  assert.equal(r.ok, true, describeResult(r));
  assert.deepEqual(r.merged, [PEND]);
  assert.deepEqual(r.restored, []);
  assert.deepEqual(parse(b, PEND).items.map((i) => i.videoId), ['X1111111111']);
});

// ---- 안 올린 자동 커밋 풀기(2026-12-12): 바로 올리기가 거부돼 커밋만 남은 PC가 영구히 ahead 1·behind 1로 멈추는 일 ----
const AAA = 'aaaaaaaaaaa';
const BBB = 'bbbbbbbbbbb';
const CCC = 'ccccccccccc';
const DDD = 'ddddddddddd';
const lentry = (at) => ({status: 'analyzed', analyzedAt: at});

test('㉞ 바로 올리기가 거부돼 커밋만 남아도(장부 updatedAt 줄을 둘 다 고침) 받기가 그 커밋을 풀어 영상별로 합치고, 이어서 올라가며 ahead·behind가 없다', async () => {
  const {pushOwnerWrites} = await import('../owner-write-push.mjs');
  const {a, b, backupRoot} = setup();
  const seedLedger = J({version: 1, updatedAt: '2026-12-12T00:00:00.000Z', entries: {}});
  pushFromA(a, {[PEND]: J({version: 1, items: [pitem(AAA), pitem(BBB), pitem(CCC)]}), [LEDG]: seedLedger}, 'hub seed');
  git(b, 'pull', '-q');
  // A: aaa 분석 끝 → 대기에서 빼고 장부 updatedAt T10 + aaa analyzed
  write(a, PEND, J({version: 1, items: [pitem(BBB), pitem(CCC)]}));
  write(a, LEDG, J({version: 1, updatedAt: '2026-12-12T10:00:00.000Z', entries: {[AAA]: lentry('2026-12-12T10:00:00.000Z')}}));
  const entry = {kind: '경쟁 분석 결과', file: PEND, files: [PEND, LEDG]};
  const upA = await pushOwnerWrites({projectDir: a, entry, pc: 'A'});
  assert.deepEqual([upA.ok, upA.pushed], [true, true]);
  // B: ccc 분석 끝 + ddd 새로 → 장부 updatedAt T11 + ccc analyzed. A가 먼저 올렸으니 푸시가 거부되고 커밋만 남는다
  write(b, PEND, J({version: 1, items: [pitem(AAA), pitem(BBB), pitem(DDD)]}));
  write(b, LEDG, J({version: 1, updatedAt: '2026-12-12T11:00:00.000Z', entries: {[CCC]: lentry('2026-12-12T11:00:00.000Z')}}));
  const upB = await pushOwnerWrites({projectDir: b, entry, pc: 'B'});
  assert.equal(upB.ok, false);
  assert.equal(upB.stage, 'push');
  assert.match(git(b, 'status', '-sb').split('\n')[0], /ahead 1/);

  const r = await safePull({projectDir: b, redrawMap: false, backupRoot});
  assert.equal(r.ok, true, describeResult(r));
  assert.equal(r.unwound, 1);
  assert.deepEqual([...r.merged].sort(), [LEDG, PEND].sort());
  assert.match(describeResult(r), /안 올린 경쟁 영상 데이터 커밋 1개를 풀어 영상별로 합침/);
  // 풀린 뒤에도 내 판은 백업에 남는다
  assert.equal(JSON.parse(read(r.backupDir, PEND)).items.length, 3);

  const again = await pushOwnerWrites({projectDir: b, pc: 'B'}); // entry 없음: 남은 기록으로 올림
  assert.deepEqual([again.ok, again.pushed], [true, true], JSON.stringify(again));
  assert.doesNotMatch(git(b, 'status', '-sb').split('\n')[0], /ahead|behind/);
  git(a, 'pull', '-q');
  const remotePending = JSON.parse(git(b, 'show', `origin/main:${PEND}`)).items.map((i) => i.videoId).sort();
  assert.deepEqual(remotePending, [BBB, DDD]);
  const remoteLedger = JSON.parse(git(b, 'show', `origin/main:${LEDG}`));
  assert.equal(remoteLedger.entries[AAA].status, 'analyzed');
  assert.equal(remoteLedger.entries[CCC].status, 'analyzed');
  assert.equal(remoteLedger.updatedAt, '2026-12-12T11:00:00.000Z');
  // hubMergeOnly(새벽 올리기 전 받기)도 같은 상황에서 똑같이 푼다
  assert.equal(read(a, PEND), read(b, PEND));
});

test('㉞-2 hubMergeOnly를 켜도 안 올린 경쟁 영상 데이터 커밋은 똑같이 풀어 합친다', async () => {
  const {pushOwnerWrites} = await import('../owner-write-push.mjs');
  const {a, b, backupRoot} = setup();
  pushFromA(a, {[LEDG]: J({version: 1, updatedAt: '2026-12-12T00:00:00.000Z', entries: {}})}, 'hub seed');
  git(b, 'pull', '-q');
  write(a, LEDG, J({version: 1, updatedAt: '2026-12-12T10:00:00.000Z', entries: {[AAA]: lentry('2026-12-12T10:00:00.000Z')}}));
  await pushOwnerWrites({projectDir: a, entry: {kind: '경쟁 분석 결과', file: LEDG, files: [LEDG]}, pc: 'A'});
  write(b, LEDG, J({version: 1, updatedAt: '2026-12-12T11:00:00.000Z', entries: {[CCC]: lentry('2026-12-12T11:00:00.000Z')}}));
  const upB = await pushOwnerWrites({projectDir: b, entry: {kind: '경쟁 분석 결과', file: LEDG, files: [LEDG]}, pc: 'B'});
  assert.equal(upB.stage, 'push');
  const r = await safePull({projectDir: b, redrawMap: false, backupRoot, hubMergeOnly: true});
  assert.equal(r.ok, true, describeResult(r));
  assert.deepEqual([r.unwound, r.merged], [1, [LEDG]]);
  assert.deepEqual(Object.keys(parse(b, LEDG).entries).sort(), [AAA, CCC]);
});

test('㉞-3 서버 순서 그대로(분석 결과 올리기 거부 → 이 PC 한 일 기록 올리기도 거부)여도 받기가 두 커밋을 풀어 합치고 이어서 올라간다(12/12 검사 지적 1)', async () => {
  const {pushOwnerWrites, pcOwnFiles} = await import('../owner-write-push.mjs');
  const {a, b, backupRoot} = setup();
  pushFromA(a, {[PEND]: J({version: 1, items: [pitem(AAA), pitem(BBB), pitem(CCC)]}), [LEDG]: J({version: 1, updatedAt: '2026-12-12T00:00:00.000Z', entries: {}})}, 'hub seed');
  git(b, 'pull', '-q');
  const entry = {kind: '경쟁 분석 결과', file: PEND, files: [PEND, LEDG]};
  write(a, PEND, J({version: 1, items: [pitem(BBB), pitem(CCC)]}));
  write(a, LEDG, J({version: 1, updatedAt: '2026-12-12T10:00:00.000Z', entries: {[AAA]: lentry('2026-12-12T10:00:00.000Z')}}));
  assert.equal((await pushOwnerWrites({projectDir: a, entry, pc: 'A'})).pushed, true);
  // B: 분석 결과 올리기 거부 → 곧이어 서버가 한 일 기록을 같은 길로 올림(entry에 file 없음 = 이 PC 기록 파일만) → 이것도 거부
  write(b, PEND, J({version: 1, items: [pitem(AAA), pitem(BBB), pitem(DDD)]}));
  write(b, LEDG, J({version: 1, updatedAt: '2026-12-12T11:00:00.000Z', entries: {[CCC]: lentry('2026-12-12T11:00:00.000Z')}}));
  assert.equal((await pushOwnerWrites({projectDir: b, entry, pc: 'B'})).stage, 'push');
  const [activityRel] = pcOwnFiles('B');
  write(b, activityRel, '{"kind":"경쟁 분석(45~90분 랜덤)","text":"1편 분석"}\n');
  assert.equal((await pushOwnerWrites({projectDir: b, entry: {kind: '한 일: 경쟁 분석'}, pc: 'B'})).stage, 'push');
  assert.match(git(b, 'status', '-sb').split('\n')[0], /ahead 2/);

  const r = await safePull({projectDir: b, redrawMap: false, backupRoot, pc: 'B'});
  assert.equal(r.ok, true, describeResult(r));
  assert.equal(r.unwound, 2);
  assert.deepEqual([...r.merged].sort(), [LEDG, PEND].sort());
  const again = await pushOwnerWrites({projectDir: b, pc: 'B'});
  assert.deepEqual([again.ok, again.pushed], [true, true], JSON.stringify(again));
  assert.doesNotMatch(git(b, 'status', '-sb').split('\n')[0], /ahead|behind/);
  assert.deepEqual(JSON.parse(git(b, 'show', `origin/main:${PEND}`)).items.map((i) => i.videoId).sort(), [BBB, DDD]);
  assert.deepEqual(Object.keys(JSON.parse(git(b, 'show', `origin/main:${LEDG}`)).entries).sort(), [AAA, CCC]);
  assert.match(git(b, 'show', `origin/main:${activityRel}`), /1편 분석/);
});

test('㉞-4 다른 PC의 기록 파일이 섞이면 풀지 않는다(이 PC 자기 기록만 허용)', async () => {
  const {pcOwnFiles} = await import('../owner-write-push.mjs');
  const {a, b, backupRoot} = setup();
  pushFromA(a, {[LEDG]: J({version: 1, updatedAt: '2026-12-12T00:00:00.000Z', entries: {}})}, 'hub seed');
  git(b, 'pull', '-q');
  pushFromA(a, {[LEDG]: J({version: 1, updatedAt: '2026-12-12T10:00:00.000Z', entries: {[AAA]: lentry('2026-12-12T10:00:00.000Z')}})}, 'A ledger');
  write(b, LEDG, J({version: 1, updatedAt: '2026-12-12T11:00:00.000Z', entries: {[CCC]: lentry('2026-12-12T11:00:00.000Z')}}));
  const [otherRel] = pcOwnFiles('OTHER');
  write(b, otherRel, '{"x":1}\n');
  git(b, 'add', LEDG, otherRel); git(b, 'commit', '-q', '-m', 'B local with other pc record');
  const headBefore = git(b, 'rev-parse', 'HEAD');
  const r = await safePull({projectDir: b, redrawMap: false, backupRoot, pc: 'B'});
  assert.equal(r.unwound, 0);
  assert.equal(git(b, 'rev-parse', 'HEAD'), headBefore);
});

test('㉟ 안 올린 커밋에 경쟁 영상 데이터가 아닌 파일이 같이 있으면 풀지 않는다(unwound 0, HEAD 그대로)', async () => {
  const {a, b, backupRoot} = setup();
  pushFromA(a, {[PEND]: J({version: 1, items: [pitem(AAA), pitem(BBB)]})}, 'hub seed');
  git(b, 'pull', '-q');
  pushFromA(a, {[PEND]: J({version: 1, items: [pitem(AAA), pitem(BBB, {multiplier: 7})]})}, 'A changes bbb');
  write(b, PEND, J({version: 1, items: [pitem(AAA), pitem(BBB, {multiplier: 9})]}));
  write(b, 'knowledge/now.md', '# 오늘\n');
  git(b, 'add', PEND, 'knowledge/now.md'); git(b, 'commit', '-q', '-m', 'B local commit with docs');
  const headBefore = git(b, 'rev-parse', 'HEAD');
  const r = await safePull({projectDir: b, redrawMap: false, backupRoot});
  assert.equal(r.unwound, 0);
  assert.equal(git(b, 'rev-parse', 'HEAD'), headBefore, 'HEAD가 그대로');
  assert.equal(r.ok, false); // 커밋이 부딪혀 지금처럼 받기 실패(rebase는 취소됨)
  assert.equal(r.stage, 'pull');
  assert.equal(read(b, 'knowledge/now.md'), '# 오늘\n');
});
