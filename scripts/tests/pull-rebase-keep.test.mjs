// 받기 + 치워 둔 변경 되돌려 놓기 확인 부품 시험(2026-12-11 bug-20261211-3).
// 진짜 git으로 임시 원격(bare)과 클론 두 개(a=올리는 쪽, b=받는 쪽)를 만든다. 이 저장소에서는 받기·보관함 명령을 돌리지 않는다.
import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync, spawnSync} from 'node:child_process';
import {mkdtempSync, mkdirSync, writeFileSync, readFileSync, chmodSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pullRebaseKeepingLocal, isRecoverableAfterRebase, AUTOSTASH_CONFLICT_RE} from '../pull-rebase-keep.mjs';

const git = (cwd, ...args) => execFileSync('git', ['-c', 'core.autocrlf=false', ...args], {cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']}).trim();
const write = (root, rel, text) => { mkdirSync(join(root, rel, '..'), {recursive: true}); writeFileSync(join(root, rel), text, 'utf8'); };
const read = (root, rel) => readFileSync(join(root, rel), 'utf8');
const AUTO = 'knowledge/handoff/auto/PC.md';

/** 부품이 받는 git 도우미: {code, out}(표준 출력 + 표준 오류). */
const gitFn = (cwd) => (args) => {
  const r = spawnSync('git', ['-c', 'core.autocrlf=false', ...args], {cwd, encoding: 'utf8'});
  return {code: r.status ?? 1, out: `${r.stdout || ''}${r.stderr || ''}`};
};

function setup() {
  const base = mkdtempSync(join(tmpdir(), 'pull-keep-'));
  const remote = join(base, 'remote.git');
  mkdirSync(remote);
  git(remote, 'init', '--bare', '-b', 'main');
  const seed = join(base, 'seed');
  mkdirSync(seed);
  git(seed, 'init', '-b', 'main');
  git(seed, 'config', 'user.email', 't@t'); git(seed, 'config', 'user.name', 't');
  write(seed, AUTO, '| 처음 |\n');
  write(seed, 'README.md', 'hello\n');
  write(seed, 'notes.md', 'notes\n');
  git(seed, 'add', '-A'); git(seed, 'commit', '-m', 'seed');
  git(seed, 'remote', 'add', 'origin', remote); git(seed, 'push', '-u', 'origin', 'main');
  const clone = (name) => {
    const dir = join(base, name);
    git(base, 'clone', remote, dir);
    git(dir, 'config', 'user.email', 't@t'); git(dir, 'config', 'user.name', 't'); git(dir, 'config', 'core.autocrlf', 'false');
    return dir;
  };
  return {base, a: clone('pcA'), b: clone('pcB'), backupRoot: join(base, 'backup')};
}

/** b가 이 PC 커밋 1개 + 저장 안 한 변경 둘을 갖고, a가 다른 파일을 올린 상태. hookTarget이 있으면 커밋 직후 훅이 그 파일에 한 줄씩 쓴다. */
function scenario({hookTarget = null, dirtyNotes = false} = {}) {
  const env = setup();
  const {base, a, b} = env;
  write(b, 'local.txt', 'local commit\n');
  git(b, 'add', 'local.txt'); git(b, 'commit', '-m', 'local');
  if (hookTarget) {
    const hooks = join(base, 'hooks');
    mkdirSync(hooks);
    const hook = join(hooks, 'post-commit');
    writeFileSync(hook, `#!/bin/sh\necho "row $(git rev-parse --short HEAD)" >> ${hookTarget}\n`, 'utf8');
    chmodSync(hook, 0o755);
    git(b, 'config', 'core.hooksPath', hooks.replace(/\\/g, '/'));
  }
  write(b, AUTO, '| 처음 |\n| 받기 전에 고침 |\n');
  write(b, 'README.md', 'hello\n미커밋 변경\n');
  if (dirtyNotes) write(b, 'notes.md', 'notes\n미커밋 메모\n');
  write(a, 'other.txt', 'from a\n');
  git(a, 'add', 'other.txt'); git(a, 'commit', '-m', 'a push'); git(a, 'push');
  return env;
}

test('1. 재현 → 고쳐짐: 다시 쌓는 중 훅이 자동 파일에 써도 이 PC의 저장 안 한 변경이 제자리에 돌아온다', async () => {
  const {b, backupRoot} = scenario({hookTarget: AUTO});
  const logs = [];
  const r = await pullRebaseKeepingLocal(gitFn(b), {projectDir: b, backupRoot, now: new Date('2026-12-11T01:02:03Z'), log: (m) => logs.push(m)});
  assert.equal(r.ok, true, JSON.stringify(r));
  assert.equal(read(b, 'README.md'), 'hello\n미커밋 변경\n', '저장 안 한 변경이 사라지면 안 된다');
  assert.deepEqual(r.recovered, [AUTO]);
  assert.equal(read(b, AUTO), '| 처음 |\n| 받기 전에 고침 |\n');
  assert.equal(git(b, 'stash', 'list'), '');
  assert.equal(read(b, 'other.txt'), 'from a\n', '원격 변경도 받음');
  assert.ok(r.backupDir.startsWith(backupRoot));
  assert.match(read(r.backupDir, AUTO), /^\| 처음 \|\nrow [0-9a-f]+\n$/, '백업에는 훅이 쓴 판');
  assert.ok(logs.length > 0);
});

test('2. 되돌려 놓기 불가 → 크게 실패: 자동 파일이 아닌 파일에 끼어들면 ok:false이고 보관함을 지우지 않는다', async () => {
  const {b, backupRoot} = scenario({hookTarget: 'notes.md', dirtyNotes: true});
  const r = await pullRebaseKeepingLocal(gitFn(b), {projectDir: b, backupRoot});
  assert.equal(r.ok, false);
  assert.equal(r.stage, 'autostash');
  assert.equal(r.stashRef, 'stash@{0}');
  assert.match(r.error, /임시 보관함/);
  assert.match(r.error, /notes\.md/);
  assert.equal(git(b, 'stash', 'list').split('\n').length, 1);
});

test('3. 평소: 미커밋 변경이 없으면 recovered가 비고, 있어도 훅이 없으면 그대로 두고 보관함은 빈칸이다', async () => {
  const clean = setup();
  write(clean.a, 'other.txt', 'x\n');
  git(clean.a, 'add', 'other.txt'); git(clean.a, 'commit', '-m', 'a'); git(clean.a, 'push');
  const r1 = await pullRebaseKeepingLocal(gitFn(clean.b), {projectDir: clean.b, backupRoot: clean.backupRoot});
  assert.equal(r1.ok, true);
  assert.deepEqual(r1.recovered, []);
  assert.equal(r1.backupDir, null);

  const {b, backupRoot} = scenario();
  const r2 = await pullRebaseKeepingLocal(gitFn(b), {projectDir: b, backupRoot});
  assert.equal(r2.ok, true);
  assert.deepEqual(r2.recovered, []);
  assert.equal(read(b, 'README.md'), 'hello\n미커밋 변경\n');
  assert.equal(read(b, AUTO), '| 처음 |\n| 받기 전에 고침 |\n');
  assert.equal(git(b, 'stash', 'list'), '');
});

test('4. isRecoverableAfterRebase: 자동 인수인계·연결 지도 생성 파일만 참, 역슬래시 경로도 같다', () => {
  assert.equal(isRecoverableAfterRebase('knowledge/handoff/auto/X.md'), true);
  assert.equal(isRecoverableAfterRebase('knowledge/workflow-map/viewer.html'), true);
  assert.equal(isRecoverableAfterRebase('README.md'), false);
  assert.equal(isRecoverableAfterRebase('scripts/a.mjs'), false);
  assert.equal(isRecoverableAfterRebase('knowledge\\handoff\\auto\\X.md'), true);
  assert.equal(isRecoverableAfterRebase('knowledge\\workflow-map\\viewer.html'), true);
  assert.match('Applying autostash resulted in conflicts. Your changes are safe in the stash.', AUTOSTASH_CONFLICT_RE);
});

test('5. 받기 자체가 실패하면 stage:pull로 돌려주고 다시 쌓기는 취소한다', async () => {
  const {a, b, backupRoot} = setup();
  write(b, 'README.md', 'b 커밋\n');
  git(b, 'add', 'README.md'); git(b, 'commit', '-m', 'b readme');
  write(a, 'README.md', 'a 커밋\n');
  git(a, 'add', 'README.md'); git(a, 'commit', '-m', 'a readme'); git(a, 'push');
  const r = await pullRebaseKeepingLocal(gitFn(b), {projectDir: b, backupRoot});
  assert.equal(r.ok, false);
  assert.equal(r.stage, 'pull');
  assert.ok(r.error.length > 0 && r.error.length <= 400);
  assert.throws(() => git(b, 'rev-parse', '--verify', '-q', 'REBASE_HEAD'));
});
