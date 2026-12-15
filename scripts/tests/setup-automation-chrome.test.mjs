import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setupAutomationChrome, launchMinimized, buildMinimizedLaunchCommand, MINIMIZED_LAUNCH_FLAGS} from '../setup-automation-chrome.mjs';

test('setupAutomationChrome: Windows가 아니면 supported:false를 반환한다', async () => {
  const res = await setupAutomationChrome({platform: 'linux'});
  assert.deepEqual(res, {supported: false, reason: 'Non-Windows OS'});
});

test('setupAutomationChrome: Chrome 실행 파일이 없으면 오류를 반환한다', async () => {
  const res = await setupAutomationChrome({
    platform: 'win32',
    chromeCandidates: ['Z:\\non-existent-chrome-path\\chrome.exe'],
  });
  assert.deepEqual(res, {supported: false, error: 'Chrome executable not found'});
});

test('setupAutomationChrome: 9222 포트가 닫혀 있고 launchIfDown:false면 프로세스를 띄우지 않는다', async () => {
  const root = mkdtempSync(join(tmpdir(), 'auto-chrome-'));
  try {
    const fakeChrome = join(root, 'chrome.exe');
    writeFileSync(fakeChrome, '');
    const res = await setupAutomationChrome({
      platform: 'win32',
      env: {LOCALAPPDATA: root, USERPROFILE: root},
      chromeCandidates: [fakeChrome],
      launchIfDown: false,
      skipShortcut: true,
      fetchFn: async () => { throw new Error('ECONNREFUSED'); },
    });
    assert.equal(res.supported, true);
    assert.equal(res.isRunning, false);
    assert.equal(res.isLoggedIn, false);
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
});

test('setupAutomationChrome: 9222 포트가 열려 있고 Preferences에 구글 계정 흔적이 있으면 isLoggedIn:true', async () => {
  const root = mkdtempSync(join(tmpdir(), 'auto-chrome-login-'));
  try {
    const fakeChrome = join(root, 'chrome.exe');
    writeFileSync(fakeChrome, '');
    const prefDir = join(root, 'Google', 'Chrome', 'AutomationProfile', 'Default');
    mkdirSync(prefDir, {recursive: true});
    writeFileSync(join(prefDir, 'Preferences'), JSON.stringify({account_info: [{gaia_id: '12345'}]}));

    const res = await setupAutomationChrome({
      platform: 'win32',
      env: {LOCALAPPDATA: root, USERPROFILE: root},
      chromeCandidates: [fakeChrome],
      launchIfDown: false,
      skipShortcut: true,
      fetchFn: async (url) => ({
        ok: true,
        json: async () => (url.includes('/json/list') ? [{url: 'https://gemini.google.com/app'}] : {Browser: 'Chrome'}),
      }),
    });
    assert.equal(res.isRunning, true);
    assert.equal(res.isLoggedIn, true);
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
});

test('setupAutomationChrome: 9222 포트가 열려 있어도 Preferences에 계정 정보가 없으면 isLoggedIn:false', async () => {
  const root = mkdtempSync(join(tmpdir(), 'auto-chrome-anon-'));
  try {
    const fakeChrome = join(root, 'chrome.exe');
    writeFileSync(fakeChrome, '');
    const prefDir = join(root, 'Google', 'Chrome', 'AutomationProfile', 'Default');
    mkdirSync(prefDir, {recursive: true});
    writeFileSync(join(prefDir, 'Preferences'), JSON.stringify({browser: {has_seen_welcome_page: true}}));

    const res = await setupAutomationChrome({
      platform: 'win32',
      env: {LOCALAPPDATA: root, USERPROFILE: root},
      chromeCandidates: [fakeChrome],
      launchIfDown: false,
      skipShortcut: true,
      fetchFn: async () => ({ok: true, json: async () => []}),
    });
    assert.equal(res.isRunning, true);
    assert.equal(res.isLoggedIn, false);
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
});

test('setupAutomationChrome: 크롬이 안 떠 있고 launchIfDown:false면 띄우지 않고, Preferences에 계정 흔적이 있으면 isLoggedIn:true', async () => {
  const root = mkdtempSync(join(tmpdir(), 'auto-chrome-down-login-'));
  try {
    const fakeChrome = join(root, 'chrome.exe');
    writeFileSync(fakeChrome, '');
    const prefDir = join(root, 'Google', 'Chrome', 'AutomationProfile', 'Default');
    mkdirSync(prefDir, {recursive: true});
    writeFileSync(join(prefDir, 'Preferences'), JSON.stringify({account_info: [{gaia_id: '12345'}]}));
    let launched = 0;
    const res = await setupAutomationChrome({
      platform: 'win32',
      env: {LOCALAPPDATA: root, USERPROFILE: root},
      chromeCandidates: [fakeChrome],
      launchIfDown: false,
      skipShortcut: true,
      fetchFn: async () => { throw new Error('ECONNREFUSED'); },
      launchImpl: () => { launched += 1; },
    });
    assert.equal(launched, 0);
    assert.equal(res.isRunning, false);
    assert.equal(res.isLoggedIn, true);
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
});

test('setupAutomationChrome: 띄울 때 launchImpl에 내려간 창용 플래그(첫 창 없이 켜기 포함)가 들어간다', async () => {
  const root = mkdtempSync(join(tmpdir(), 'auto-chrome-launch-'));
  try {
    const fakeChrome = join(root, 'chrome.exe');
    writeFileSync(fakeChrome, '');
    const calls = [];
    let up = false;
    const res = await setupAutomationChrome({
      platform: 'win32',
      env: {LOCALAPPDATA: root, USERPROFILE: root},
      chromeCandidates: [fakeChrome],
      launchIfDown: true,
      skipShortcut: true,
      fetchFn: async () => { if (!up) throw new Error('ECONNREFUSED'); return {ok: true, json: async () => ({})}; },
      launchImpl: (opts) => { calls.push(opts); up = true; },
    });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].chromePath, fakeChrome);
    for (const flag of MINIMIZED_LAUNCH_FLAGS) assert.ok(calls[0].args.includes(flag), flag);
    assert.deepEqual(MINIMIZED_LAUNCH_FLAGS, ['--no-startup-window', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling']);
    assert.ok(calls[0].args.includes('--remote-debugging-port=9222'));
    assert.equal(res.isRunning, true);
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
});

test('buildMinimizedLaunchCommand: 활성화하지 않고 내리기(WScript Run 7)를 먼저 쓰고, 막히면 -WindowStyle Minimized로 돌아간다 · 띄어쓰기·작은따옴표 인자를 감싼다', () => {
  const cmd = buildMinimizedLaunchCommand({
    chromePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    args: ['--remote-debugging-port=9222', 'C:\\Users\\a b\\AutomationProfile', "--user-data-dir=C:\\Users\\O'Neil x\\AutomationProfile"],
  });
  assert.ok(cmd.startsWith(`try { (New-Object -ComObject WScript.Shell).Run('"C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --remote-debugging-port=9222 "C:\\Users\\a b\\AutomationProfile" --user-data-dir="C:\\Users\\O''Neil x\\AutomationProfile"', 7, $false) | Out-Null } catch { `), cmd);
  assert.ok(cmd.includes("Start-Process -FilePath 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' -ArgumentList "), cmd);
  assert.ok(cmd.endsWith(' -WindowStyle Minimized }'), cmd);
  assert.ok(cmd.includes("'--remote-debugging-port=9222'"), cmd);
  assert.ok(cmd.includes(`'"C:\\Users\\a b\\AutomationProfile"'`), cmd);
  assert.ok(cmd.includes(`'--user-data-dir="C:\\Users\\O''Neil x\\AutomationProfile"'`), cmd);
});

test('launchMinimized: powershell을 숨김 실행으로 부른다(detached는 켜지 않음)', () => {
  const calls = [];
  const fakeChild = {unrefCalled: false, unref() { this.unrefCalled = true; }};
  const spawnImpl = (...args) => { calls.push(args); return fakeChild; };
  const cp = launchMinimized({chromePath: 'C:\\chrome.exe', args: ['--a=1'], spawnImpl});
  assert.equal(cp, fakeChild);
  assert.equal(fakeChild.unrefCalled, true);
  assert.equal(calls.length, 1);
  const [cmd, args, opts] = calls[0];
  assert.equal(cmd, 'powershell');
  assert.deepEqual(args.slice(0, 2), ['-NoProfile', '-Command']);
  assert.ok(args[2].includes(', 7, $false)'), '활성화하지 않고 내리기');
  assert.deepEqual(opts, {stdio: 'ignore', windowsHide: true});
});
