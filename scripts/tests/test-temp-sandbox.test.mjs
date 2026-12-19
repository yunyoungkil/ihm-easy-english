import test, {after} from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, utimesSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  SANDBOX_PREFIX,
  SANDBOX_TIMEOUT_MARGIN_MS,
  STALE_MAX_AGE_MS,
  TIMEOUT_EXIT_CODE,
  cleanStaleSandboxDirs,
  createSandboxDir,
  makeSandboxEnv,
  parseSandboxCliArgs,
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
  assert.ok(commitGuard.includes('--timeout-ms='), 'commit-guard.mjs가 --timeout-ms=를 넘겨야 한다');
  assert.ok(commitGuard.includes('IHM_TEST_SANDBOX_DIR'), 'commit-guard.mjs가 IHM_TEST_SANDBOX_DIR를 넘겨야 한다');
  assert.ok(commitGuard.includes('removeTempDirSafe'), 'commit-guard.mjs가 finally에서 removeTempDirSafe를 호출해야 한다');

  const dailyLoop = readFileSync(join(projectDir, 'scripts', 'daily-loop.mjs'), 'utf8');
  assert.ok(dailyLoop.includes("'scripts/test-temp-sandbox.mjs'"), 'daily-loop.mjs가 test-temp-sandbox.mjs를 사용해야 한다');
  assert.ok(!/run\(\s*\[\s*['"]--test['"]/.test(dailyLoop), 'daily-loop.mjs가 [--test, ...files]로 직접 실행하면 안 된다');
  assert.ok(dailyLoop.includes('--timeout-ms='), 'daily-loop.mjs가 --timeout-ms=를 넘겨야 한다');
  assert.ok(dailyLoop.includes('IHM_TEST_SANDBOX_DIR'), 'daily-loop.mjs가 IHM_TEST_SANDBOX_DIR를 넘겨야 한다');
  assert.ok(dailyLoop.includes('removeTempDirSafe'), 'daily-loop.mjs가 finally에서 removeTempDirSafe를 호출해야 한다');
  assert.match(dailyLoop, /DAILY_LOOP_UNIT_TEST_TIMEOUT_MS\s*=\s*10\s*\*\s*60\s*\*\s*1000/, 'daily-loop.mjs 단위 시험 제한이 10분 이상이어야 한다');
});

test('parseSandboxCliArgs: -- 앞쪽의 양의 정수 --timeout-ms=만 뽑아내고 testArgs에서 제거한다', () => {
  assert.deepEqual(parseSandboxCliArgs(['--timeout-ms=1200', 'a.test.mjs']), {timeoutMs: 1200, testArgs: ['a.test.mjs']});
  assert.deepEqual(parseSandboxCliArgs(['a.test.mjs', '--timeout-ms=5000']), {timeoutMs: 5000, testArgs: ['a.test.mjs']});
  assert.deepEqual(parseSandboxCliArgs(['--timeout-ms=0', 'a.test.mjs']), {timeoutMs: null, testArgs: ['a.test.mjs']});
  assert.deepEqual(parseSandboxCliArgs(['--timeout-ms=abc', 'a.test.mjs']), {timeoutMs: null, testArgs: ['a.test.mjs']});
  assert.deepEqual(parseSandboxCliArgs(['--', '--timeout-ms=1200', 'a.test.mjs']), {timeoutMs: null, testArgs: ['--', '--timeout-ms=1200', 'a.test.mjs']});
  assert.deepEqual(parseSandboxCliArgs(['a.test.mjs']), {timeoutMs: null, testArgs: ['a.test.mjs']});
  assert.ok(SANDBOX_TIMEOUT_MARGIN_MS >= 1000);
});

test('IHM_TEST_SANDBOX_DIR 안전성: 접두어 없는 경로는 무시하고, 자식 환경에서 SANDBOX 환경변수를 제거한다', async () => {
  const work = mkdtempSync(join(tmpdir(), 'sandbox-safe-'));
  createdTempDirs.push(work);
  const baseTmp = join(work, 'tmp');
  const unsafeDir = join(work, 'not-a-sandbox-dir');
  mkdirSync(baseTmp, {recursive: true});
  mkdirSync(unsafeDir, {recursive: true});
  writeFileSync(join(unsafeDir, 'keep.txt'), 'must-stay', 'utf8');

  const envMarker = join(work, 'child-env.json');
  const checkTest = join(work, 'check-env.test.mjs');
  writeFileSync(checkTest, [
    "import test from 'node:test';",
    "import assert from 'node:assert/strict';",
    "import {writeFileSync} from 'node:fs';",
    "import {tmpdir} from 'node:os';",
    "test('child env strips sandbox vars', () => {",
    `  writeFileSync(${JSON.stringify(envMarker)}, JSON.stringify({`,
    '    tmp: tmpdir(),',
    '    dirVar: process.env.IHM_TEST_SANDBOX_DIR ?? null,',
    '    timeoutVar: process.env.IHM_TEST_SANDBOX_TIMEOUT_MS ?? null,',
    '  }), "utf8");',
    '  assert.ok(tmpdir().includes("ihm-test-run-"));',
    '});',
    '',
  ].join('\n'), 'utf8');

  const code = await runTestsInSandbox(['check-env.test.mjs'], {
    cwd: work,
    baseTmp,
    stdio: 'ignore',
    env: {
      ...process.env,
      IHM_TEST_SANDBOX_DIR: unsafeDir,
      IHM_TEST_SANDBOX_TIMEOUT_MS: '60000',
    },
  });
  assert.equal(code, 0);
  assert.equal(existsSync(join(unsafeDir, 'keep.txt')), true, '접두어가 없는 경로는 절대 지우면 안 된다');
  const seen = JSON.parse(readFileSync(envMarker, 'utf8'));
  assert.ok(seen.tmp.startsWith(baseTmp), '접두어 없는 IHM_TEST_SANDBOX_DIR는 무시하고 baseTmp에 새 폴더를 만든다');
  assert.equal(seen.dirVar, null, '자식 환경에서 IHM_TEST_SANDBOX_DIR를 제거해야 한다');
  assert.equal(seen.timeoutVar, null, '자식 환경에서 IHM_TEST_SANDBOX_TIMEOUT_MS를 제거해야 한다');
  assert.deepEqual(readdirSync(baseTmp).filter((n) => n.startsWith(SANDBOX_PREFIX)), []);
});

const runExecFile = (file, args, opts) => new Promise((resolve) => {
  execFile(file, args, opts, (err, stdout, stderr) => {
    resolve({
      err,
      code: err ? (err.code ?? 1) : 0,
      killed: Boolean(err?.killed),
      out: `${stdout || ''}${stderr || ''}`,
    });
  });
});

test('재발 시험 ①(자체 타임아웃): 제한 시간 초과 시 자식 트리를 종료하고 격리 폴더를 즉시 삭제한 뒤 코드 124를 반환한다(bug-20261219-4)', async () => {
  const work = mkdtempSync(join(tmpdir(), 'sandbox-timeout-'));
  createdTempDirs.push(work);
  const baseTmp = join(work, 'tmp');
  mkdirSync(baseTmp, {recursive: true});

  const slowMarker = join(work, 'slow-ran.txt');
  const slowTest = join(work, 'slow.test.mjs');
  writeFileSync(slowTest, [
    "import test from 'node:test';",
    "import {chmodSync, mkdirSync, writeFileSync} from 'node:fs';",
    "import {tmpdir} from 'node:os';",
    "import {join} from 'node:path';",
    "test('slow test creates readonly file then sleeps 6s', async () => {",
    "  const d = join(tmpdir(), 'slow-nested');",
    "  mkdirSync(d, {recursive: true});",
    "  const f = join(d, 'ro.txt');",
    "  writeFileSync(f, 'readonly', 'utf8');",
    "  chmodSync(f, 0o444);",
    "  await new Promise((r) => setTimeout(r, 4000));",
    `  writeFileSync(${JSON.stringify(slowMarker)}, 'after-4s', 'utf8');`,
    "  await new Promise((r) => setTimeout(r, 2000));",
    '});',
    '',
  ].join('\n'), 'utf8');

  const sandboxScript = join(projectDir, 'scripts', 'test-temp-sandbox.mjs');
  const res = await runExecFile(process.execPath, [sandboxScript, '--timeout-ms=1200', 'slow.test.mjs'], {
    cwd: work,
    env: makeSandboxEnv(process.env, baseTmp),
    timeout: 15000,
    windowsHide: true,
  });
  assert.equal(res.code, TIMEOUT_EXIT_CODE);
  assert.equal(res.killed, false);
  assert.equal(existsSync(slowMarker), false, '자식 프로세스 트리가 4초 전에 종료되어야 한다');
  assert.deepEqual(readdirSync(baseTmp).filter((n) => n.startsWith(SANDBOX_PREFIX)), []);
});

test('재발 시험 ②(바깥 execFile 강제 종료 + IHM_TEST_SANDBOX_DIR 호출측 정리): 강제 종료 뒤에도 격리 폴더를 남기지 않는다(bug-20261219-4)', async () => {
  const work = mkdtempSync(join(tmpdir(), 'sandbox-outer-kill-'));
  createdTempDirs.push(work);
  const baseTmp = join(work, 'tmp');
  mkdirSync(baseTmp, {recursive: true});

  const hangTest = join(work, 'hang.test.mjs');
  writeFileSync(hangTest, [
    "import test from 'node:test';",
    "import {chmodSync, mkdirSync, writeFileSync} from 'node:fs';",
    "import {tmpdir} from 'node:os';",
    "import {join} from 'node:path';",
    "test('hang test creates readonly file and waits', async () => {",
    "  const d = join(tmpdir(), 'hang-nested');",
    "  mkdirSync(d, {recursive: true});",
    "  const f = join(d, 'ro.txt');",
    "  writeFileSync(f, 'readonly', 'utf8');",
    "  chmodSync(f, 0o444);",
    "  await new Promise((r) => setTimeout(r, 2500));",
    '});',
    '',
  ].join('\n'), 'utf8');

  const sandboxScript = join(projectDir, 'scripts', 'test-temp-sandbox.mjs');
  const presetDir = createSandboxDir(baseTmp);
  let res;
  try {
    res = await runExecFile(process.execPath, [sandboxScript, 'hang.test.mjs'], {
      cwd: work,
      env: {...makeSandboxEnv(process.env, baseTmp), IHM_TEST_SANDBOX_DIR: presetDir},
      timeout: 1200,
      windowsHide: true,
    });
  } finally {
    removeTempDirSafe(presetDir);
  }
  assert.equal(res.killed, true);
  assert.equal(existsSync(presetDir), false);
  assert.deepEqual(readdirSync(baseTmp).filter((n) => n.startsWith(SANDBOX_PREFIX)), []);
  // Windows에서 cwd(work) 잠금 없이 after()가 임시 폴더를 완전히 지울 수 있도록 자식 자연 종료를 잠시 기다린다.
  await new Promise((r) => setTimeout(r, 1600));
});
