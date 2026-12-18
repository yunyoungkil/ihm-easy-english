import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import {chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, utimesSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  SANDBOX_PREFIX,
  STALE_MAX_AGE_MS,
  cleanStaleSandboxDirs,
  makeSandboxEnv,
  removeTempDirSafe,
  runTestsInSandbox,
} from '../test-temp-sandbox.mjs';

const projectDir = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const createdTempDirs = [];
after(() => {
  for (const d of createdTempDirs) removeTempDirSafe(d);
});

test('makeSandboxEnv: Windows 대소문자 변형(Temp·Tmp·TEMP·TMP·TMPDIR)을 모두 제거하고 격리 폴더로 덮어쓴다', () => {
  const sandboxDir = 'C:\\sandbox\\ihm-test-run-1';
  const baseEnv = {
    PATH: 'C:\\Windows\\System32',
    CUSTOM_FLAG: 'keep',
    Temp: 'C:\\Users\\a\\AppData\\Local\\Temp',
    Tmp: 'C:\\Users\\a\\AppData\\Local\\Tmp',
    TEMP: 'C:\\Windows\\Temp',
    TMP: 'C:\\Windows\\Tmp',
    TMPDIR: '/tmp/old',
    tEmP: 'C:\\mixed',
  };
  const out = makeSandboxEnv(baseEnv, sandboxDir);
  const tempKeys = Object.keys(out).filter((k) => /^(temp|tmp|tmpdir)$/i.test(k)).sort();
  assert.deepEqual(tempKeys, ['TEMP', 'TMP', 'TMPDIR']);
  assert.equal(out.TEMP, sandboxDir);
  assert.equal(out.TMP, sandboxDir);
  assert.equal(out.TMPDIR, sandboxDir);
  assert.equal(out.PATH, baseEnv.PATH);
  assert.equal(out.CUSTOM_FLAG, 'keep');
  assert.equal(baseEnv.Temp, 'C:\\Users\\a\\AppData\\Local\\Temp', '원본 객체를 변경하지 않는다');
});

test('removeTempDirSafe: 읽기 전용(0o444) 파일과 중첩 하위 폴더를 완전히 지우고, 없는 경로는 true를 반환한다', () => {
  const missing = join(tmpdir(), `no-such-sandbox-${Date.now()}`);
  assert.equal(removeTempDirSafe(missing), true);

  const root = mkdtempSync(join(tmpdir(), 'sandbox-rm-'));
  createdTempDirs.push(root);
  const nested = join(root, '.git', 'objects', 'pack');
  mkdirSync(nested, {recursive: true});
  const roFile = join(nested, 'pack-test.idx');
  writeFileSync(roFile, 'readonly-git-object', 'utf8');
  chmodSync(roFile, 0o444);
  const subFile = join(root, 'nested.txt');
  writeFileSync(subFile, 'hello', 'utf8');
  chmodSync(subFile, 0o444);

  assert.equal(removeTempDirSafe(root), true);
  assert.equal(existsSync(root), false);
});

test('cleanStaleSandboxDirs: 12시간 지난 ihm-test-run-*만 지우고 최신 폴더와 다른 이름 폴더는 남긴다', () => {
  const base = mkdtempSync(join(tmpdir(), 'sandbox-stale-'));
  createdTempDirs.push(base);
  const nowMs = Date.UTC(2026, 11, 18, 12, 0, 0);
  const staleAt = new Date(nowMs - STALE_MAX_AGE_MS - 60_000);
  const freshAt = new Date(nowMs - 60_000);

  const staleDir = join(base, `${SANDBOX_PREFIX}999-old`);
  const staleNested = join(staleDir, 'sub');
  mkdirSync(staleNested, {recursive: true});
  const staleFile = join(staleNested, 'ro.txt');
  writeFileSync(staleFile, 'old', 'utf8');
  chmodSync(staleFile, 0o444);
  utimesSync(staleDir, staleAt, staleAt);

  const freshDir = join(base, `${SANDBOX_PREFIX}1000-new`);
  mkdirSync(freshDir, {recursive: true});
  utimesSync(freshDir, freshAt, freshAt);

  const otherDir = join(base, 'unrelated-old-dir');
  mkdirSync(otherDir, {recursive: true});
  utimesSync(otherDir, staleAt, staleAt);

  const deleted = cleanStaleSandboxDirs(base, STALE_MAX_AGE_MS, nowMs);
  assert.equal(deleted, 1);
  assert.equal(existsSync(staleDir), false);
  assert.equal(existsSync(freshDir), true);
  assert.equal(existsSync(otherDir), true);
});

test('runTestsInSandbox 통합: 통과·실패 모두 종료 코드를 정확히 전달하고 격리 폴더를 남기지 않는다', async () => {
  const work = mkdtempSync(join(tmpdir(), 'sandbox-int-'));
  createdTempDirs.push(work);
  const baseTmp = join(work, 'tmp');
  mkdirSync(baseTmp, {recursive: true});

  const passMarker = join(work, 'pass-ran.txt');
  const failMarker = join(work, 'fail-ran.txt');
  const passTest = join(work, 'pass.test.mjs');
  writeFileSync(passTest, [
    "import test from 'node:test';",
    "import assert from 'node:assert/strict';",
    "import {chmodSync, mkdirSync, writeFileSync} from 'node:fs';",
    "import {tmpdir} from 'node:os';",
    "import {join} from 'node:path';",
    "test('inner pass creates readonly nested temp', () => {",
    "  const d = join(tmpdir(), 'nested', 'deep');",
    "  mkdirSync(d, {recursive: true});",
    "  const f = join(d, 'ro.txt');",
    "  writeFileSync(f, 'x', 'utf8');",
    "  chmodSync(f, 0o444);",
    `  writeFileSync(${JSON.stringify(passMarker)}, tmpdir(), 'utf8');`,
    "  assert.ok(tmpdir().includes('ihm-test-run-'));",
    "});",
    '',
  ].join('\n'), 'utf8');

  const failTest = join(work, 'fail.test.mjs');
  writeFileSync(failTest, [
    "import test from 'node:test';",
    "import assert from 'node:assert/strict';",
    "import {chmodSync, mkdirSync, writeFileSync} from 'node:fs';",
    "import {tmpdir} from 'node:os';",
    "import {join} from 'node:path';",
    "test('inner fail creates readonly nested temp', () => {",
    "  const d = join(tmpdir(), 'nested', 'fail');",
    "  mkdirSync(d, {recursive: true});",
    "  const f = join(d, 'ro.txt');",
    "  writeFileSync(f, 'x', 'utf8');",
    "  chmodSync(f, 0o444);",
    `  writeFileSync(${JSON.stringify(failMarker)}, tmpdir(), 'utf8');`,
    "  assert.equal(1, 2);",
    "});",
    '',
  ].join('\n'), 'utf8');

  const passCode = await runTestsInSandbox(['pass.test.mjs'], {cwd: work, baseTmp, stdio: 'ignore'});
  assert.equal(passCode, 0);
  assert.equal(existsSync(passMarker), true, 'pass.test.mjs가 실제로 실행되어야 한다');
  assert.ok(readFileSync(passMarker, 'utf8').startsWith(baseTmp));
  assert.ok(readFileSync(passMarker, 'utf8').includes(SANDBOX_PREFIX));
  assert.deepEqual(readdirSync(baseTmp).filter((n) => n.startsWith(SANDBOX_PREFIX)), []);

  const failCode = await runTestsInSandbox(['fail.test.mjs'], {cwd: work, baseTmp, stdio: 'ignore'});
  assert.notEqual(failCode, 0);
  assert.equal(existsSync(failMarker), true, 'fail.test.mjs가 실제로 실행되어야 한다');
  assert.ok(readFileSync(failMarker, 'utf8').startsWith(baseTmp));
  assert.ok(readFileSync(failMarker, 'utf8').includes(SANDBOX_PREFIX));
  assert.deepEqual(readdirSync(baseTmp).filter((n) => n.startsWith(SANDBOX_PREFIX)), []);
});

test('정적 계약: package.json·commit-guard.mjs·daily-loop.mjs 모두 test-temp-sandbox.mjs를 거친다', () => {
  const pkg = JSON.parse(readFileSync(join(projectDir, 'package.json'), 'utf8'));
  const testScript = String(pkg.scripts?.test || '');
  assert.match(testScript, /^node scripts\/test-temp-sandbox\.mjs\s+/);
  assert.ok(!/^node --test\b/.test(testScript), 'package.json scripts.test가 node --test로 직접 실행하면 안 된다');
  assert.ok(testScript.includes('scripts/tests/test-temp-sandbox.test.mjs'), '신규 테스트가 npm test 목록에 있어야 한다');

  const commitGuard = readFileSync(join(projectDir, 'scripts', 'commit-guard.mjs'), 'utf8');
  assert.ok(commitGuard.includes("'scripts/test-temp-sandbox.mjs'"), 'commit-guard.mjs가 test-temp-sandbox.mjs를 사용해야 한다');
  assert.ok(!/runNode\(\s*\[\s*['"]--test['"]/.test(commitGuard), 'commit-guard.mjs가 [--test, ...files]로 직접 실행하면 안 된다');

  const dailyLoop = readFileSync(join(projectDir, 'scripts', 'daily-loop.mjs'), 'utf8');
  assert.ok(dailyLoop.includes("'scripts/test-temp-sandbox.mjs'"), 'daily-loop.mjs가 test-temp-sandbox.mjs를 사용해야 한다');
  assert.ok(!/run\(\s*\[\s*['"]--test['"]/.test(dailyLoop), 'daily-loop.mjs가 [--test, ...files]로 직접 실행하면 안 된다');
});
