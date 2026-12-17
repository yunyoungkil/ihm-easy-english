import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  AUTOMATION_DEFAULT_PORT,
  AUTOMATION_FALLBACK_PORTS,
  AUTOMATION_LANG_FLAGS,
  MINIMIZED_LAUNCH_FLAGS,
  buildMinimizedLaunchCommand,
  disableProfileAutoTranslate,
  ensureAutomationChrome,
  launchMinimized,
  probeCdpPort,
  setupAutomationChrome,
} from '../setup-automation-chrome.mjs';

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

test('포트·언어 플래그 상수: 9222 기본, 9224..9230 우회, en-US 및 Translate 비활성화 플래그가 고정되어 있다', () => {
  assert.equal(AUTOMATION_DEFAULT_PORT, 9222);
  assert.deepEqual(AUTOMATION_FALLBACK_PORTS, [9224, 9225, 9226, 9227, 9228, 9229, 9230]);
  assert.deepEqual(AUTOMATION_LANG_FLAGS, ['--lang=en-US', '--disable-features=Translate']);
});

test('disableProfileAutoTranslate: Preferences에 translate.enabled=false를 쓰고, 이미 false·없음·깨진 JSON이면 손대지 않는다', () => {
  const root = mkdtempSync(join(tmpdir(), 'auto-chrome-tr-'));
  try {
    assert.deepEqual(disableProfileAutoTranslate(root), {updated: false});

    const defDir = join(root, 'Default');
    mkdirSync(defDir, {recursive: true});
    const prefPath = join(defDir, 'Preferences');

    writeFileSync(prefPath, '{broken');
    assert.deepEqual(disableProfileAutoTranslate(root), {updated: false});

    writeFileSync(prefPath, JSON.stringify({browser: {x: 1}, translate: {enabled: true, other: 2}}));
    assert.deepEqual(disableProfileAutoTranslate(root), {updated: true});
    const updated = JSON.parse(readFileSync(prefPath, 'utf8'));
    assert.equal(updated.translate.enabled, false);
    assert.equal(updated.translate.other, 2);
    assert.equal(updated.browser.x, 1);

    assert.deepEqual(disableProfileAutoTranslate(root), {updated: false});
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
});

test('probeCdpPort: cdp(webSocketDebuggerUrl 있음)·busy(404 또는 비-CDP 200)·free(연결 거부)를 구분한다', async () => {
  const cdp = await probeCdpPort(9224, {
    fetchFn: async () => ({ok: true, status: 200, json: async () => ({webSocketDebuggerUrl: 'ws://127.0.0.1:9224/devtools/browser/1'})}),
  });
  assert.deepEqual(cdp, {status: 'cdp', wsUrl: 'ws://127.0.0.1:9224/devtools/browser/1'});

  const busy404 = await probeCdpPort(9222, {fetchFn: async () => ({ok: false, status: 404})});
  assert.deepEqual(busy404, {status: 'busy', httpStatus: 404});

  const busyNonCdp = await probeCdpPort(9222, {fetchFn: async () => ({ok: true, status: 200, json: async () => ({hello: 'world'})})});
  assert.deepEqual(busyNonCdp, {status: 'busy', httpStatus: 200});

  const free = await probeCdpPort(9224, {fetchFn: async () => { throw new Error('ECONNREFUSED'); }});
  assert.deepEqual(free, {status: 'free'});
});

test('ensureAutomationChrome: 9222 충돌(404) 시 9224 재사용 또는 새 실행(번역 끄기·언어 플래그 포함)으로 자동 우회한다', async () => {
  // 1) 9222 busy(404), 9224 이미 CDP 떠 있음 -> 재사용
  let launches = 0;
  const reused = await ensureAutomationChrome({
    platform: 'win32',
    fetchFn: async (url) => {
      if (String(url).includes(':9222/')) return {ok: false, status: 404};
      if (String(url).includes(':9224/')) return {ok: true, status: 200, json: async () => ({webSocketDebuggerUrl: 'ws://127.0.0.1:9224/b'})};
      throw new Error('ECONNREFUSED');
    },
    launchImpl: () => { launches += 1; },
    sleepFn: async () => {},
  });
  assert.equal(launches, 0);
  assert.deepEqual(reused, {
    port: 9224,
    wsUrl: 'ws://127.0.0.1:9224/b',
    endpoint: 'http://127.0.0.1:9224',
    reused: true,
    bypassedPreferred: true,
    busyPorts: [9222],
  });

  // 2) 9222 busy(404), 9224 free -> 9224에 새로 띄우고 translate.enabled=false 저장
  const root = mkdtempSync(join(tmpdir(), 'ensure-chrome-'));
  try {
    const fakeChrome = join(root, 'chrome.exe');
    writeFileSync(fakeChrome, '');
    const defDir = join(root, 'Google', 'Chrome', 'AutomationProfile', 'Default');
    mkdirSync(defDir, {recursive: true});
    writeFileSync(join(defDir, 'Preferences'), JSON.stringify({translate: {enabled: true}}));

    let up9224 = false;
    const launchCalls = [];
    const launched = await ensureAutomationChrome({
      platform: 'win32',
      env: {LOCALAPPDATA: root, USERPROFILE: root},
      chromeCandidates: [fakeChrome],
      fetchFn: async (url) => {
        if (String(url).includes(':9222/')) return {ok: false, status: 404};
        if (String(url).includes(':9224/') && up9224) {
          return {ok: true, status: 200, json: async () => ({webSocketDebuggerUrl: 'ws://127.0.0.1:9224/new'})};
        }
        throw new Error('ECONNREFUSED');
      },
      launchImpl: (opts) => { launchCalls.push(opts); up9224 = true; },
      sleepFn: async () => {},
    });
    assert.equal(launchCalls.length, 1);
    assert.ok(launchCalls[0].args.includes('--remote-debugging-port=9224'));
    for (const f of [...AUTOMATION_LANG_FLAGS, ...MINIMIZED_LAUNCH_FLAGS]) {
      assert.ok(launchCalls[0].args.includes(f), f);
    }
    assert.equal(JSON.parse(readFileSync(join(defDir, 'Preferences'), 'utf8')).translate.enabled, false);
    assert.deepEqual(launched, {
      port: 9224,
      wsUrl: 'ws://127.0.0.1:9224/new',
      endpoint: 'http://127.0.0.1:9224',
      reused: false,
      bypassedPreferred: true,
      busyPorts: [9222],
    });
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
});

test('setupAutomationChrome: 띄울 때 AUTOMATION_LANG_FLAGS를 넣고 9222가 busy면 fallbackPorts로 우회한다', async () => {
  const root = mkdtempSync(join(tmpdir(), 'setup-chrome-bypass-'));
  try {
    const fakeChrome = join(root, 'chrome.exe');
    writeFileSync(fakeChrome, '');
    const calls = [];
    let up9224 = false;
    const res = await setupAutomationChrome({
      platform: 'win32',
      env: {LOCALAPPDATA: root, USERPROFILE: root},
      chromeCandidates: [fakeChrome],
      launchIfDown: true,
      skipShortcut: true,
      fetchFn: async (url) => {
        if (String(url).includes(':9222/')) return {ok: false, status: 404};
        if (String(url).includes(':9224/') && up9224) {
          return {ok: true, status: 200, json: async () => ({webSocketDebuggerUrl: 'ws://127.0.0.1:9224/s'})};
        }
        throw new Error('ECONNREFUSED');
      },
      launchImpl: (opts) => { calls.push(opts); up9224 = true; },
      sleepFn: async () => {},
    });
    assert.equal(res.isRunning, true);
    assert.equal(res.port, 9224);
    assert.equal(calls.length, 1);
    for (const f of AUTOMATION_LANG_FLAGS) assert.ok(calls[0].args.includes(f), f);
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
});

test('AI 스튜디오 4종은 중복 ensureChrome/spawn 없이 ensureAutomationChrome과 openBackgroundPage를 쓴다', () => {
  const scriptsDir = join(dirname(fileURLToPath(import.meta.url)), '..');
  for (const name of [
    'generate-aistudio-image.mjs',
    'generate-aistudio-speech.mjs',
    'generate-aistudio-music.mjs',
    'generate-aistudio-video.mjs',
  ]) {
    const src = readFileSync(join(scriptsDir, name), 'utf8');
    assert.ok(!src.includes('async function ensureChrome'), `${name}에 중복 ensureChrome이 남아 있음`);
    assert.ok(!src.includes('DEBUG_PORT = 9222'), `${name}에 DEBUG_PORT = 9222가 남아 있음`);
    assert.ok(!src.includes('contexts()[0].newPage('), `${name}에 contexts()[0].newPage(가 남아 있음`);
    assert.ok(src.includes('ensureAutomationChrome('), `${name}이 ensureAutomationChrome을 부르지 않음`);
    assert.ok(src.includes('openBackgroundPage(browser)'), `${name}이 openBackgroundPage를 부르지 않음`);
  }
});
