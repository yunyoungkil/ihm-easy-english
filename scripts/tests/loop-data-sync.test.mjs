// 매일 루프 데이터 자동 동기화(scripts/loop-data-sync.mjs). 진짜 git(임시 원격 + 임시 복제본 둘)으로 시험한다.
import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {syncData, syncPaths, decideHost, readHost, hostFilePath} from '../loop-data-sync.mjs';
import {removeTempDirSafe} from '../test-temp-sandbox.mjs';

const createdTempDirs = [];
const trackTempDir = (dir) => { createdTempDirs.push(dir); return dir; };
after(() => { for (const d of createdTempDirs) removeTempDirSafe(d); });

const git = (cwd, ...args) => execFileSync('git', args, {cwd, encoding: 'utf8'}).trim();
const write = (root, rel, text) => { mkdirSync(join(root, rel, '..'), {recursive: true}); writeFileSync(join(root, rel), text, 'utf8'); };

/** 원격 하나와 거기서 복제한 PC 두 대(A, B)를 만든다. */
function setup() {
  const base = trackTempDir(mkdtempSync(join(tmpdir(), 'loop-sync-')));
  const remote = join(base, 'remote.git');
  mkdirSync(remote);
  git(remote, 'init', '--bare', '-b', 'main');
  const seed = join(base, 'seed');
  mkdirSync(seed);
  git(seed, 'init', '-b', 'main');
  git(seed, 'config', 'user.email', 't@t'); git(seed, 'config', 'user.name', 't');
  write(seed, '.gitignore', 'data/youtube/outlier-frames/\n');
  write(seed, 'data/youtube/catalog.json', '{"v":1}\n');
  write(seed, 'src.mjs', 'export const a = 1;\n');
  git(seed, 'add', '-A'); git(seed, 'commit', '-m', 'seed');
  git(seed, 'remote', 'add', 'origin', remote); git(seed, 'push', '-u', 'origin', 'main');
  const clone = (name) => {
    const dir = join(base, name);
    git(base, 'clone', remote, dir);
    git(dir, 'config', 'user.email', 't@t'); git(dir, 'config', 'user.name', 't');
    return dir;
  };
  return {remote, a: clone('pcA'), b: clone('pcB')};
}

test('담당 PC가 데이터를 올리고, 코드·무시 파일은 올리지 않는다', async () => {
  const {remote, a} = setup();
  write(a, 'data/youtube/catalog.json', '{"v":2}\n');               // 수정
  write(a, 'data/youtube/retention/new.json', '{"points":[]}\n');    // 새 파일
  write(a, 'data/keywords/pillar1-keywords.json', '{"seeds":[]}\n'); // 새 기둥 1
  write(a, 'data/youtube/outlier-frames/f.jpg', 'x');                // 무시됨
  write(a, 'src.mjs', 'export const a = 2;\n');                      // 코드
  const r = await syncData({projectDir: a, now: new Date('2026-11-16T00:00:00Z'), thisHost: 'PC-A'});
  assert.equal(r.pushed, true);
  assert.equal(r.committed, 4, '수정 1 + 새 파일 2 + 담당 PC 파일 1');
  const files = git(remote, 'ls-tree', '-r', '--name-only', 'main').split('\n');
  assert.ok(files.includes('data/youtube/retention/new.json'));
  assert.ok(files.includes('data/keywords/pillar1-keywords.json'));
  assert.ok(files.includes('data/loop-host.json'));
  assert.ok(!files.includes('data/youtube/outlier-frames/f.jpg'));
  assert.equal(git(remote, 'show', 'main:src.mjs'), 'export const a = 1;', '코드는 올라가지 않았다');
  assert.match(git(a, 'status', '--porcelain'), /src\.mjs/, '코드 변경은 그대로 남아 있다');
  assert.equal(readHost(a), 'PC-A');
});

test('담당이 아닌 PC는 아무것도 올리지 않는다', async () => {
  const {remote, a, b} = setup();
  write(a, 'data/youtube/a.json', '{}\n');
  await syncData({projectDir: a, thisHost: 'PC-A'});
  git(b, 'pull', '--rebase');
  write(b, 'data/youtube/b.json', '{}\n');
  const before = git(remote, 'rev-parse', 'main');
  const r = await syncData({projectDir: b, thisHost: 'PC-B'});
  assert.match(r.skipped, /담당 PC가 아님/);
  assert.equal(git(remote, 'rev-parse', 'main'), before);
});

test('올릴 변경이 없으면 커밋하지 않는다', async () => {
  const {a} = setup();
  await syncData({projectDir: a, thisHost: 'PC-A'}); // 담당 파일만 올라감
  const r = await syncData({projectDir: a, thisHost: 'PC-A'});
  assert.equal(r.skipped, '올릴 변경 없음');
});

test('푸시가 거부되면 pull --rebase 뒤 한 번 더 올린다', async () => {
  const {remote, a, b} = setup();
  await syncData({projectDir: a, thisHost: 'PC-A'});
  git(b, 'pull', '--rebase');
  write(b, 'docs.md', 'x\n'); git(b, 'add', 'docs.md'); git(b, 'commit', '-m', 'other'); git(b, 'push'); // 다른 PC가 먼저 푸시
  write(a, 'data/youtube/retention/r.json', '{}\n');
  const r = await syncData({projectDir: a, thisHost: 'PC-A'});
  assert.equal(r.pushed, true);
  const files = git(remote, 'ls-tree', '-r', '--name-only', 'main').split('\n');
  assert.ok(files.includes('docs.md') && files.includes('data/youtube/retention/r.json'));
});

test('같은 데이터 파일이 부딪히면 rebase를 취소하고 실패로 알린다(force push 없음)', async () => {
  const {remote, a, b} = setup();
  await syncData({projectDir: a, thisHost: 'PC-A'});
  git(b, 'pull', '--rebase');
  write(b, 'data/youtube/catalog.json', '{"v":"B"}\n'); git(b, 'add', '-A'); git(b, 'commit', '-m', 'B'); git(b, 'push');
  write(a, 'data/youtube/catalog.json', '{"v":"A"}\n');
  const before = git(remote, 'rev-parse', 'main');
  await assert.rejects(() => syncData({projectDir: a, thisHost: 'PC-A'}), /pull --rebase도 실패/);
  assert.equal(git(remote, 'rev-parse', 'main'), before, '원격은 그대로');
  assert.ok(!existsSync(join(a, '.git', 'rebase-merge')), 'rebase가 남아 있지 않다');
});

test('담당 파일 읽기: 없음·깨짐은 null, 이름 비교는 대소문자를 가리지 않는다', () => {
  const base = trackTempDir(mkdtempSync(join(tmpdir(), 'loop-host-')));
  assert.equal(readHost(base), null);
  assert.deepEqual(decideHost(base, 'X'), {allowed: true, claim: true, host: 'X'});
  write(base, 'data/loop-host.json', '{깨짐');
  assert.equal(readHost(base), null);
  writeFileSync(hostFilePath(base), JSON.stringify({host: 'Desktop-A'}), 'utf8');
  assert.equal(decideHost(base, 'DESKTOP-a').allowed, true);
  assert.equal(decideHost(base, 'Other').allowed, false);
  assert.equal(JSON.parse(readFileSync(hostFilePath(base), 'utf8')).host, 'Desktop-A');
});

// ---- syncPaths: 담당 PC 검사 없이 지정 경로만 올린다(2026-11-27 블로그 무인 실행 기록) ----

/** 호출을 기록하는 가짜 git. diffOut은 diff --cached --name-only의 출력. */
function fakeGit({diffOut = '', upstream = 0, pushCodes = [0]} = {}) {
  const calls = [];
  const pushes = [...pushCodes];
  const git = async (args) => {
    calls.push(args);
    if (args[0] === 'rev-parse') return {code: upstream, out: 'origin/main'};
    if (args[0] === 'diff') return {code: 0, out: diffOut};
    if (args[0] === 'push') return {code: pushes.length ? pushes.shift() : 0, out: ''};
    return {code: 0, out: ''};
  };
  return {git, calls};
}

test('syncPaths: 담당 PC가 달라도 지정한 경로만 담아 커밋·푸시하고 label을 커밋 메시지로 쓴다(담당 파일은 만들지 않는다)', async () => {
  const dir = trackTempDir(mkdtempSync(join(tmpdir(), 'loop-paths-')));
  mkdirSync(join(dir, 'data'), {recursive: true});
  writeFileSync(hostFilePath(dir), JSON.stringify({host: 'PC-A'}), 'utf8');
  const {git, calls} = fakeGit({diffOut: 'data/blog/tech-runs.json\n'});
  const label = 'chore(blog): 무인 실행 기록 2026-11-25 published (PC-B)';
  const r = await syncPaths({projectDir: dir, paths: ['data/blog'], label, thisHost: 'PC-B', git});
  assert.deepEqual(r, {committed: 1, pushed: true});
  const adds = calls.filter((c) => c[0] === 'add');
  assert.deepEqual(adds, [['add', '-A', '--', 'data/blog']], '지정한 경로만 담는다');
  const commit = calls.find((c) => c[0] === 'commit');
  assert.equal(commit[2], label);
  assert.ok(calls.some((c) => c[0] === 'push'));
  assert.equal(JSON.parse(readFileSync(hostFilePath(dir), 'utf8')).host, 'PC-A', '담당 파일은 그대로');
});

test('syncPaths: 담을 변경이 없으면 skipped, upstream이 없으면 skipped이고 커밋하지 않는다', async () => {
  const dir = trackTempDir(mkdtempSync(join(tmpdir(), 'loop-paths-')));
  const none = fakeGit({diffOut: ''});
  assert.deepEqual(await syncPaths({projectDir: dir, paths: ['data/blog'], thisHost: 'PC-B', git: none.git}), {skipped: '올릴 변경 없음'});
  assert.ok(!none.calls.some((c) => c[0] === 'commit' || c[0] === 'push'));
  const noUp = fakeGit({upstream: 1});
  const r = await syncPaths({projectDir: dir, paths: ['data/blog'], thisHost: 'PC-B', git: noUp.git});
  assert.match(r.skipped, /upstream/);
  assert.ok(!noUp.calls.some((c) => c[0] === 'add'));
});

test('syncPaths: label이 없으면 경로·호스트가 든 기본 커밋 메시지를 쓰고, paths가 비면 던진다', async () => {
  const dir = trackTempDir(mkdtempSync(join(tmpdir(), 'loop-paths-')));
  const {git, calls} = fakeGit({diffOut: 'data/blog/a.json\ndata/blog/b.json\n'});
  await syncPaths({projectDir: dir, paths: ['data/blog'], now: new Date('2026-11-27T00:00:00Z'), thisHost: 'PC-B', git});
  assert.equal(calls.find((c) => c[0] === 'commit')[2], 'chore(data): data/blog 동기화 2026-11-27 (2개, PC-B)');
  await assert.rejects(() => syncPaths({projectDir: dir, paths: [], git}), /paths가 필요/);
});

test('syncPaths(진짜 git): 담당이 아닌 PC도 data/blog만 올리고 data/youtube·코드는 올리지 않는다', async () => {
  const {remote, a, b} = setup();
  await syncData({projectDir: a, thisHost: 'PC-A'}); // A가 담당
  git(b, 'pull', '--rebase');
  write(b, 'data/blog/tech-runs.json', '[{"host":"PC-B"}]\n');
  write(b, 'data/youtube/other.json', '{}\n');
  write(b, 'src.mjs', 'export const a = 3;\n');
  const r = await syncPaths({projectDir: b, paths: ['data/blog'], label: 'chore(blog): 시험', thisHost: 'PC-B'});
  assert.deepEqual(r, {committed: 1, pushed: true});
  const files = git(remote, 'ls-tree', '-r', '--name-only', 'main').split('\n');
  assert.ok(files.includes('data/blog/tech-runs.json'));
  assert.ok(!files.includes('data/youtube/other.json'));
  assert.equal(git(remote, 'log', '-1', '--format=%s', 'main'), 'chore(blog): 시험');
  assert.equal(git(remote, 'show', 'main:src.mjs'), 'export const a = 1;');
  // 같은 데이터를 담당 PC 검사로 올리려 하면 여전히 막힌다
  assert.match((await syncData({projectDir: b, thisHost: 'PC-B'})).skipped, /담당 PC가 아님/);
});

test('푸시 거부 뒤 받은 다음 치워 둔 변경을 돌려놓지 못하면 던지고 메시지에 임시 보관함을 적는다(2026-12-11 bug-20261211-3)', async () => {
  const dir = trackTempDir(mkdtempSync(join(tmpdir(), 'loop-autostash-')));
  const pushes = [1, 0];
  let pulled = false;
  const git = async (args) => {
    if (args[0] === 'rev-parse' && args.includes('--abbrev-ref')) return {code: 0, out: 'origin/main'};
    if (args[0] === 'diff') return {code: 0, out: 'data/blog/a.json\n'}; // 커밋할 파일
    if (args[0] === 'push') return {code: pushes.shift() ?? 0, out: ''};
    if (args[0] === 'pull') { pulled = true; return {code: 0, out: 'Applying autostash resulted in conflicts. Your changes are safe in the stash.'}; }
    if (args[0] === 'rev-parse' && args.includes('refs/stash')) return pulled ? {code: 0, out: 'abc123\n'} : {code: 1, out: ''};
    if (args[0] === 'rev-parse' && args.includes('stash@{0}')) return {code: 0, out: 'abc123\n'};
    if (args[0] === '-c' && args.includes('--cached')) return {code: 0, out: ''};
    if (args[0] === '-c') return {code: 0, out: 'notes.md\0'}; // 끼어든 파일(자동 파일 아님)
    return {code: 0, out: ''};
  };
  await assert.rejects(() => syncPaths({projectDir: dir, paths: ['data/blog'], thisHost: 'PC-B', git}), /임시 보관함/);
});

// ---- 새벽 올리기 전 합치기 받기(pull 인자, 2026-12-12 묶음 1) ----

test('㉙ syncData: 커밋 명령보다 먼저 합치기 받기를 1번 부른다(redrawMap:false)', async () => {
  const dir = trackTempDir(mkdtempSync(join(tmpdir(), 'loop-prepull-')));
  const {git, calls} = fakeGit({diffOut: 'data/youtube/x.json\n'});
  const pullCalls = [];
  const pull = async (opts) => { pullCalls.push(opts); calls.push(['PULL']); return {ok: true, restored: [], merged: []}; };
  const r = await syncData({projectDir: dir, thisHost: 'PC-A', git, pull});
  assert.deepEqual([r.committed, r.pushed], [1, true]);
  assert.equal(r.prePull, undefined, '받기가 성공하면 결과에 prePull을 남기지 않는다');
  assert.equal(pullCalls.length, 1);
  assert.deepEqual(pullCalls[0], {projectDir: dir, redrawMap: false});
  const iPull = calls.findIndex((c) => c[0] === 'PULL');
  const iAdd = calls.findIndex((c) => c[0] === 'add');
  const iCommit = calls.findIndex((c) => c[0] === 'commit');
  assert.ok(iPull >= 0 && iPull < iAdd && iPull < iCommit, '담기·커밋보다 먼저 받는다');
  // 시험의 가짜 git이면 pull을 안 넘겨도 진짜 받기를 하지 않는다(null 기본)
  const plain = fakeGit({diffOut: 'data/youtube/x.json\n'});
  assert.deepEqual(await syncData({projectDir: dir, thisHost: 'PC-A', git: plain.git}), {committed: 1, pushed: true});
});

test('㉚ 합치기 받기가 실패하거나 던져도 커밋·푸시는 계속하고 결과에 prePull 요약만 남긴다', async () => {
  const dir = trackTempDir(mkdtempSync(join(tmpdir(), 'loop-prepull-')));
  const failed = fakeGit({diffOut: 'data/youtube/x.json\n'});
  const r1 = await syncData({projectDir: dir, thisHost: 'PC-A', git: failed.git, pull: async () => ({ok: false, stage: 'conflict', error: '코드 부딪힘'})});
  assert.deepEqual([r1.committed, r1.pushed], [1, true]);
  assert.match(r1.prePull, /conflict/);
  assert.match(r1.prePull, /코드 부딪힘/);
  assert.ok(failed.calls.some((c) => c[0] === 'commit') && failed.calls.some((c) => c[0] === 'push'));
  const thrown = fakeGit({diffOut: 'data/youtube/x.json\n'});
  const r2 = await syncData({projectDir: dir, thisHost: 'PC-A', git: thrown.git, pull: async () => { throw new Error('네트워크'); }});
  assert.deepEqual([r2.committed, r2.pushed], [1, true]);
  assert.match(r2.prePull, /네트워크/);
});

test('㉛ 담당 PC가 아니거나 원격이 없으면 합치기 받기도 부르지 않는다', async () => {
  const dir = trackTempDir(mkdtempSync(join(tmpdir(), 'loop-prepull-')));
  mkdirSync(join(dir, 'data'), {recursive: true});
  writeFileSync(hostFilePath(dir), JSON.stringify({host: 'PC-A'}), 'utf8');
  let pulls = 0;
  const pull = async () => { pulls += 1; return {ok: true}; };
  const notHost = await syncData({projectDir: dir, thisHost: 'PC-B', git: fakeGit({diffOut: 'data/youtube/x.json\n'}).git, pull});
  assert.match(notHost.skipped, /담당 PC가 아님/);
  const noUpstream = await syncData({projectDir: dir, thisHost: 'PC-A', git: fakeGit({upstream: 1}).git, pull});
  assert.match(noUpstream.skipped, /upstream/);
  assert.equal(pulls, 0);
});

test('㉜ 노트북(A)이 대기 목록에 Y1을 바로 올린 뒤 집 PC(B)가 Y0을 분석해 새벽 올리기를 하면 부딪히지 않고 원격 대기 = Y1만, A가 받아도 같다', async () => {
  const {safePull} = await import('../safe-pull.mjs');
  const {pushOwnerWrites} = await import('../owner-write-push.mjs');
  const backupRoot = trackTempDir(mkdtempSync(join(tmpdir(), 'loop-prepull-backup-'))); // 진짜 백업 폴더(%LOCALAPPDATA%)를 건드리지 않게 임시 폴더로
  const PEND = 'data/youtube/competitor-hub-v2/pending.json';
  const LEDG = 'data/youtube/competitor-hub-v2/ledger.json';
  const pit = (id) => ({videoId: id, multiplier: 3, capped: false, sourceTag: '조사탭-쇼츠-최근', query: '', addedAt: '2026-12-12T01:00:00.000Z', attempts: 0, lastReason: ''});
  const J = (x) => `${JSON.stringify(x, null, 2)}\n`;
  const ids = (root) => JSON.parse(readFileSync(join(root, PEND), 'utf8')).items.map((i) => i.videoId).sort();
  const {remote, a, b} = setup();
  // 집 PC(B)가 담당: 대기 Y0 한 편 + 빈 장부를 먼저 올려 두 PC가 같은 시작점에 선다
  write(b, PEND, J({version: 1, items: [pit('Y0000000000')]}));
  write(b, LEDG, J({version: 1, updatedAt: '2026-12-12T00:00:00.000Z', entries: {}}));
  const base = await syncData({projectDir: b, thisHost: 'PC-B', pull: (o) => safePull({...o, backupRoot})});
  assert.equal(base.pushed, true);
  git(a, 'pull', '--rebase');
  // 노트북(A): 대기에 Y1을 넣고 그 자리에서 바로 올린다(담당 PC가 아니어도 올라가는 길)
  write(a, PEND, J({version: 1, items: [pit('Y0000000000'), pit('Y1111111111')]}));
  const up = await pushOwnerWrites({projectDir: a, pc: 'PC-A', entry: {kind: '조사탭 가져오기 기록', file: PEND, files: [PEND]}});
  assert.deepEqual([up.ok, up.pushed], [true, true]);
  // 집 PC(B): Y0을 분석 끝내(대기에서 빼고 장부에 analyzed) 새벽 올리기를 한다
  write(b, PEND, J({version: 1, items: []}));
  write(b, LEDG, J({version: 1, updatedAt: '2026-12-12T05:00:00.000Z', entries: {Y0000000000: {status: 'analyzed', analyzedAt: '2026-12-12T04:00:00.000Z'}}}));
  const r = await syncData({projectDir: b, thisHost: 'PC-B', pull: (o) => safePull({...o, backupRoot})});
  assert.equal(r.pushed, true, JSON.stringify(r));
  assert.equal(r.prePull, undefined);
  const remotePending = JSON.parse(git(remote, 'show', `main:${PEND}`)).items.map((i) => i.videoId);
  assert.deepEqual(remotePending, ['Y1111111111'], 'Y0은 B가 분석 끝냈고 Y1은 A가 넣은 것 — 둘 다 살아남는다');
  assert.ok(JSON.parse(git(remote, 'show', `main:${LEDG}`)).entries.Y0000000000, '장부에도 B의 분석 결과');
  git(a, 'pull', '--rebase');
  assert.deepEqual(ids(a), ['Y1111111111']);
  assert.deepEqual(ids(b), ['Y1111111111']);
});
