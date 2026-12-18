import fs from 'node:fs';
import path from 'node:path';
import { spawn, execSync } from 'node:child_process';

export const AUTOMATION_DEFAULT_PORT = 9222;
export const AUTOMATION_FALLBACK_PORTS = [9224, 9225, 9227, 9228, 9229, 9230, 9231];
export const AUTOMATION_LANG_FLAGS = ['--lang=en-US', '--disable-features=Translate'];
export const AUTOMATION_PORT_FILE = 'automation-cdp-port.json';

function readRecordedPort(profileDir) {
  try {
    const p = JSON.parse(fs.readFileSync(path.join(profileDir, AUTOMATION_PORT_FILE), 'utf8'))?.port;
    return Number.isInteger(p) ? p : null;
  } catch { return null; }
}

function writeRecordedPort(profileDir, port) {
  try { fs.writeFileSync(path.join(profileDir, AUTOMATION_PORT_FILE), JSON.stringify({ port, at: new Date().toISOString() }), 'utf8'); } catch {}
}

/** 내려간 창에서 자동화가 멈추지 않게 크롬을 띄울 때 함께 넣는 플래그(2026-12-14 길 안내 no-focus-steal ①). */
export const MINIMIZED_LAUNCH_FLAGS = [
  // 첫 창을 아예 만들지 않는다. 일은 openBackgroundPage가 내려간 채로 만든 창에서만 한다(2026-12-15 길 안내 no-focus-steal-2, WScript Run 7이 이 PC에서 안 먹는 것을 실측).
  '--no-startup-window',
  '--disable-backgrounding-occluded-windows',
  '--disable-renderer-backgrounding',
  '--disable-background-timer-throttling',
];

/**
 * 프로필 Default/Preferences의 Chrome 자동 번역을 끈다(2026-12-17 확정).
 * 이미 false이거나 파일이 없거나 JSON이 깨져 있으면 쓰지 않고 { updated: false }를 반환한다.
 */
export function disableProfileAutoTranslate(profileDir) {
  try {
    const prefPath = path.join(profileDir, 'Default', 'Preferences');
    if (!fs.existsSync(prefPath)) return { updated: false };
    const raw = fs.readFileSync(prefPath, 'utf8');
    const prefs = JSON.parse(raw);
    if (!prefs || typeof prefs !== 'object' || Array.isArray(prefs)) return { updated: false };
    if (prefs.translate && typeof prefs.translate === 'object' && prefs.translate.enabled === false) {
      return { updated: false };
    }
    prefs.translate = {
      ...(prefs.translate && typeof prefs.translate === 'object' && !Array.isArray(prefs.translate) ? prefs.translate : {}),
      enabled: false,
    };
    fs.writeFileSync(prefPath, JSON.stringify(prefs), 'utf8');
    return { updated: true };
  } catch {
    return { updated: false };
  }
}

/**
 * 로컬 포트에서 Chrome CDP(/json/version)가 응답하는지 검사해 상태를 분류한다.
 * - { status: 'cdp', wsUrl }: HTTP ok + webSocketDebuggerUrl 존재
 * - { status: 'busy', httpStatus }: HTTP 응답은 왔으나 ok가 아니거나 CDP JSON이 아님
 * - { status: 'free' }: 연결 거부·네트워크 오류
 */
export async function probeCdpPort(port, { fetchFn = fetch, timeoutMs = 1500 } = {}) {
  try {
    const res = await fetchFn(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(timeoutMs) });
    if (!res?.ok) return { status: 'busy', httpStatus: res?.status ?? 0 };
    let data = null;
    try {
      data = await res.json();
    } catch {
      return { status: 'busy', httpStatus: res.status };
    }
    if (data && typeof data.webSocketDebuggerUrl === 'string' && data.webSocketDebuggerUrl) {
      return { status: 'cdp', wsUrl: data.webSocketDebuggerUrl };
    }
    return { status: 'busy', httpStatus: res.status };
  } catch {
    return { status: 'free' };
  }
}

function resolveChromePaths({ env = process.env, chromeCandidates = null } = {}) {
  const localAppData = env.LOCALAPPDATA || path.join(env.USERPROFILE || 'C:\\Users\\Default', 'AppData', 'Local');
  const profileDir = path.join(localAppData, 'Google', 'Chrome', 'AutomationProfile');
  const candidates = chromeCandidates ?? [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(localAppData, 'Google', 'Chrome', 'Application', 'chrome.exe'),
  ];
  const chromePath = candidates.find((p) => fs.existsSync(p));
  return { localAppData, profileDir, chromePath };
}

/**
 * 자동화용 크롬을 연결하거나 띄운다(포트 9222 충돌 시 fallbackPorts로 자동 우회 + 자동 번역 끄기).
 */
export async function ensureAutomationChrome({
  preferredPort = AUTOMATION_DEFAULT_PORT,
  fallbackPorts = AUTOMATION_FALLBACK_PORTS,
  startUrl = 'https://aistudio.google.com',
  platform = process.platform,
  env = process.env,
  chromeCandidates = null,
  fetchFn = fetch,
  launchImpl = launchMinimized,
  sleepFn = (ms) => new Promise((r) => setTimeout(r, ms)),
} = {}) {
  if (platform !== 'win32') {
    throw new Error('자동화용 크롬은 Windows 환경에서만 지원합니다');
  }

  const { profileDir, chromePath } = resolveChromePaths({ env, chromeCandidates });
  const busyPorts = [];
  const freePorts = [];
  const pref = await probeCdpPort(preferredPort, { fetchFn });
  if (pref.status === 'cdp') {
    return { port: preferredPort, wsUrl: pref.wsUrl, endpoint: `http://127.0.0.1:${preferredPort}`, reused: true, bypassedPreferred: false, busyPorts };
  }
  if (pref.status === 'free') {
    freePorts.push(preferredPort);
  } else {
    busyPorts.push(preferredPort);
    const recorded = readRecordedPort(profileDir);
    for (const port of [...new Set(fallbackPorts || [])].filter((p) => p !== preferredPort)) {
      const probe = await probeCdpPort(port, { fetchFn });
      if (probe.status === 'cdp' && port === recorded) {
        return { port, wsUrl: probe.wsUrl, endpoint: `http://127.0.0.1:${port}`, reused: true, bypassedPreferred: true, busyPorts };
      }
      if (probe.status === 'free') freePorts.push(port);
      else busyPorts.push(port);
    }
  }

  if (!freePorts.length) {
    throw new Error(`자동화용 크롬 포트를 열 수 없습니다(모든 후보 포트가 사용 중: ${busyPorts.join(', ')})`);
  }

  if (!chromePath) {
    throw new Error('자동화용 Chrome 실행 파일을 찾지 못했습니다');
  }
  if (!fs.existsSync(profileDir)) {
    fs.mkdirSync(profileDir, { recursive: true });
  }
  disableProfileAutoTranslate(profileDir);

  for (const port of freePorts) {
    launchImpl({
      chromePath,
      args: [
        `--remote-debugging-port=${port}`,
        '--remote-allow-origins=*',
        `--user-data-dir=${profileDir}`,
        '--no-first-run',
        '--no-default-browser-check',
        ...AUTOMATION_LANG_FLAGS,
        ...MINIMIZED_LAUNCH_FLAGS,
        startUrl,
      ],
    });

    for (let i = 0; i < 30; i += 1) {
      await sleepFn(500);
      const probe = await probeCdpPort(port, { fetchFn });
      if (probe.status === 'cdp') {
        if (port !== preferredPort) writeRecordedPort(profileDir, port);
        return {
          port,
          wsUrl: probe.wsUrl,
          endpoint: `http://127.0.0.1:${port}`,
          reused: false,
          bypassedPreferred: port !== preferredPort && busyPorts.includes(preferredPort),
          busyPorts,
        };
      }
    }
  }

  throw new Error(`자동화용 크롬을 켜지 못했습니다(시도 포트: ${freePorts.join(', ')}, 사용 중 포트: ${busyPorts.join(', ') || '없음'})`);
}

/**
 * 크롬을 띄울 PowerShell 글을 만든다. Start-Process는 인자 목록을 따옴표 없이 이어 붙이므로,
 * 띄어쓰기가 든 인자는 큰따옴표로 감싸야 크롬이 한 인자로 읽는다(--user-data-dir="C:\a b\c" 꼴).
 * 인자마다 작은따옴표로 감싸고 안의 작은따옴표는 두 개로 쓴다.
 */
export function buildMinimizedLaunchCommand({ chromePath, args = [] }) {
  const single = (text) => `'${String(text).replace(/'/g, "''")}'`;
  const oneArg = (arg) => {
    const text = String(arg);
    if (!/\s/.test(text)) return text;
    const eq = text.startsWith('--') ? text.indexOf('=') : -1;
    return eq > 0 ? `${text.slice(0, eq + 1)}"${text.slice(eq + 1)}"` : `"${text}"`;
  };
  const list = args.map((a) => single(oneArg(a))).join(',');
  // WScript.Shell Run의 7번 = 내린 채 띄우고 지금 쓰던 창은 그대로 활성(SW_SHOWMINNOACTIVE).
  // Start-Process -WindowStyle Minimized는 '활성화하며 내리기'라 대표님이 입력 없이 영상을 볼 때 초점을 뺏을 수 있다(12/14 실측 1회). 스크립트 호스트가 막힌 PC면 그쪽으로 돌아간다.
  const line = [`"${chromePath}"`, ...args.map(oneArg)].join(' ');
  return `try { (New-Object -ComObject WScript.Shell).Run(${single(line)}, 7, $false) | Out-Null } catch { Start-Process -FilePath ${single(chromePath)} -ArgumentList ${list} -WindowStyle Minimized }`;
}

/**
 * 창은 있되 내려간 채로 크롬을 띄운다(보던 창의 포커스를 뺏지 않음, 12/14 실측). 창 없는(headless) 크롬은 쓰지 않는다.
 * detached는 켜지 않는다: powershell에 detached와 windowsHide를 함께 주면 이 PC에서 크롬이 안 뜨는 것을 실측했다(12/14).
 * Start-Process가 크롬을 따로 띄우므로 부모가 끝나도 크롬은 남는다.
 */
export function launchMinimized({ chromePath, args = [], spawnImpl = spawn }) {
  const cp = spawnImpl(
    'powershell',
    ['-NoProfile', '-Command', buildMinimizedLaunchCommand({ chromePath, args })],
    { stdio: 'ignore', windowsHide: true },
  );
  if (cp && typeof cp.unref === 'function') cp.unref();
  return cp;
}

const CREATE_TARGET_PARAMS = {newWindow: true, windowState: 'minimized', background: true};

const withTimeout = (promise, ms, label) => new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error(`${label} 시간 초과`)), ms);
  promise.then((v) => { clearTimeout(timer); resolve(v); }, (e) => { clearTimeout(timer); reject(e); });
});

/**
 * 내려간 새 창을 만들고 그 창의 Page를 돌려준다(보던 창의 포커스를 뺏지 않음, 12/15 실측).
 * Playwright의 context.newPage()는 창을 올려 맨 앞으로 가져오므로, 크롬에 직접 Target.createTarget(minimized·background)을 보낸다.
 * 화면 캡처(page.screenshot)가 필요한 곳에는 쓰지 않는다(내려간 창은 캡처가 시간 초과 난 적이 있음).
 * 실패하면 windowState 없이 한 번 더, 그래도 안 되면 context.newPage()로 돌아가고 경고 한 줄을 남긴다.
 */
export async function openBackgroundPage(browser, {context = browser.contexts()[0], timeoutMs = 10000} = {}) { // allow-literal: 새 창 만들기 최대 10초
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  let session = null;
  let targetId = null;
  try {
    const before = new Set(context.pages());
    session = await browser.newBrowserCDPSession();
    const url = 'about:blank';
    try {
      ({targetId} = await withTimeout(session.send('Target.createTarget', {url, ...CREATE_TARGET_PARAMS}), timeoutMs, '새 창 만들기'));
    } catch {
      const {windowState, ...noState} = CREATE_TARGET_PARAMS;
      ({targetId} = await withTimeout(session.send('Target.createTarget', {url, ...noState}), timeoutMs, '새 창 만들기(재시도)'));
    }
    if (!targetId) throw new Error('targetId 없음');
    const deadline = Date.now() + timeoutMs;
    const checked = new Set();
    while (Date.now() < deadline) {
      for (const page of context.pages()) {
        if (before.has(page) || checked.has(page)) continue;
        checked.add(page);
        let pageSession = null;
        try {
          pageSession = await context.newCDPSession(page);
          const info = await pageSession.send('Target.getTargetInfo');
          if (info?.targetInfo?.targetId === targetId) return page;
        } catch { /* 이 Page는 건너뛰고 다음을 본다 */ } finally {
          if (pageSession) await pageSession.detach().catch(() => {});
        }
        checked.delete(page); // 못 읽었거나 다른 창이면 다음 바퀴에 다시 본다
      }
      await sleep(100); // allow-literal: Page가 붙기를 100ms 간격으로 다시 확인
    }
    throw new Error('만든 창의 Page를 찾지 못함');
  } catch (err) {
    console.warn(`[openBackgroundPage] 내려간 창 만들기 실패, context.newPage()로 돌아감: ${err?.message || err}`);
    if (targetId && session) await session.send('Target.closeTarget', {targetId}).catch(() => {});
    return context.newPage();
  } finally {
    if (session) await session.detach().catch(() => {});
  }
}

/**
 * 크롬 연결 통로(CDP)에 바로 붙어 내려간 새 창 하나를 만든다(Playwright 없이, 12/15).
 * 창 없이 켠 크롬에 스튜디오 주소를 열어 주는 데 쓴다. 던지지 않고 {ok, targetId, error}를 돌려준다.
 */
export async function createBackgroundTargetRaw({port, url, fetchFn = fetch, WebSocketImpl = globalThis.WebSocket, timeoutMs = 5000} = {}) { // allow-literal: 응답 대기 최대 5초
  try {
    const res = await fetchFn(`http://127.0.0.1:${port}/json/version`, {signal: AbortSignal.timeout(2000)}); // allow-literal: 연결 정보 확인 2초
    if (!res.ok) return {ok: false, error: `연결 정보 응답 ${res.status}`};
    const wsUrl = (await res.json())?.webSocketDebuggerUrl;
    if (!wsUrl) return {ok: false, error: 'webSocketDebuggerUrl 없음'};
    if (!WebSocketImpl) return {ok: false, error: 'WebSocket을 쓸 수 없음'};
    return await new Promise((resolve) => {
      const ws = new WebSocketImpl(wsUrl);
      let settled = false;
      const finish = (value) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try { ws.close(); } catch { /* 이미 닫힘 */ }
        resolve(value);
      };
      const timer = setTimeout(() => finish({ok: false, error: '새 창 만들기 응답 시간 초과'}), timeoutMs);
      ws.onopen = () => ws.send(JSON.stringify({id: 1, method: 'Target.createTarget', params: {url, ...CREATE_TARGET_PARAMS}}));
      ws.onmessage = (event) => {
        let msg = null;
        try { msg = JSON.parse(typeof event?.data === 'string' ? event.data : String(event?.data ?? '')); } catch { return; }
        if (msg?.id !== 1) return;
        if (msg.error) finish({ok: false, error: msg.error.message || '새 창 만들기 거부'});
        else finish({ok: true, targetId: msg.result?.targetId});
      };
      ws.onerror = (event) => finish({ok: false, error: event?.message || '연결 오류'});
      ws.onclose = () => finish({ok: false, error: '응답 전에 연결이 닫힘'});
    });
  } catch (err) {
    return {ok: false, error: err?.message || String(err)};
  }
}

/**
 * Automates Chrome AutomationProfile setup across any Windows PC.
 * 1. Resolves profile directory dynamically using %LOCALAPPDATA%
 * 2. Creates desktop shortcut 'Gemini-Automation.lnk' if missing
 * 3. Checks if Chrome debug port 9222 is alive; launches it if not
 * 4. Checks if Gemini Web is logged in
 */
export async function setupAutomationChrome({
  launchIfDown = true,
  platform = process.platform,
  env = process.env,
  chromeCandidates = null,
  fetchFn = fetch,
  skipShortcut = false,
  launchImpl = launchMinimized,
  fallbackPorts = AUTOMATION_FALLBACK_PORTS,
  sleepFn = (ms) => new Promise((r) => setTimeout(r, ms)),
} = {}) {
  if (platform !== 'win32') {
    return { supported: false, reason: 'Non-Windows OS' };
  }

  const { profileDir, chromePath } = resolveChromePaths({ env, chromeCandidates });

  if (!chromePath) {
    return { supported: false, error: 'Chrome executable not found' };
  }

  // 1. Ensure profile directory exists
  if (!fs.existsSync(profileDir)) {
    fs.mkdirSync(profileDir, { recursive: true });
  }

  // 2. Ensure Desktop shortcut exists
  const userProfile = env.USERPROFILE || 'C:\\Users\\Default';
  let desktopDir = path.join(userProfile, 'Desktop');
  if (!skipShortcut) {
    try {
      const resolved = execSync('powershell -NoProfile -Command "[Environment]::GetFolderPath(\'Desktop\')"', { encoding: 'utf8', windowsHide: true }).trim();
      if (resolved && fs.existsSync(resolved)) {
        desktopDir = resolved;
      }
    } catch {}
  }
  const shortcutPath = path.join(desktopDir, 'Gemini-Automation.lnk');

  let shortcutCreated = false;
  if (!skipShortcut && fs.existsSync(desktopDir) && !fs.existsSync(shortcutPath)) {
    try {
      const psCommand = `
        $wsh = New-Object -ComObject WScript.Shell;
        $s = $wsh.CreateShortcut('${shortcutPath.replace(/'/g, "''")}');
        $s.TargetPath = '${chromePath.replace(/'/g, "''")}';
        $s.Arguments = '--remote-debugging-port=9222 --remote-allow-origins=* --user-data-dir="${profileDir.replace(/'/g, "''")}" https://gemini.google.com/app';
        $s.Description = 'Chrome Automation Profile for Gemini Image Generation';
        $s.Save();
      `.replace(/\r?\n/g, ' ');
      execSync(`powershell -NoProfile -Command "${psCommand}"`, { stdio: 'ignore', windowsHide: true });
      shortcutCreated = true;
    } catch (e) {
      // Ignore shortcut failure if permissions restrict
    }
  }

  // 3. Check if Chrome on port 9222 is running (404 등 다른 프로세스 점유 시 fallbackPorts 자동 우회)
  let port = AUTOMATION_DEFAULT_PORT;
  let isRunning = false;
  let status9222 = 'free';
  try {
    const res = await fetchFn(`http://127.0.0.1:${AUTOMATION_DEFAULT_PORT}/json/version`, { signal: AbortSignal.timeout(1500) });
    if (res?.ok) {
      try {
        await res.json();
        status9222 = 'ok';
        isRunning = true;
      } catch {
        status9222 = 'busy';
      }
    } else {
      status9222 = 'busy';
    }
  } catch {
    status9222 = 'free';
  }

  // 4. Launch (or bypass 9222 if busy)
  if (!isRunning && status9222 === 'busy') {
    const recorded = readRecordedPort(profileDir);
    let firstFree = null;
    for (const candidate of fallbackPorts || []) {
      const probe = await probeCdpPort(candidate, { fetchFn });
      if (probe.status === 'cdp' && candidate === recorded) {
        port = candidate;
        isRunning = true;
        break;
      }
      if (probe.status === 'free' && firstFree == null) firstFree = candidate;
    }
    if (!isRunning && launchIfDown && firstFree != null) {
      try {
        disableProfileAutoTranslate(profileDir);
        launchImpl({
          chromePath,
          args: [
            `--remote-debugging-port=${firstFree}`,
            '--remote-allow-origins=*',
            `--user-data-dir=${profileDir}`,
            '--no-first-run',
            '--no-default-browser-check',
            ...AUTOMATION_LANG_FLAGS,
            ...MINIMIZED_LAUNCH_FLAGS,
            'https://gemini.google.com/app',
          ],
        });
        for (let i = 0; i < 6; i++) {
          await sleepFn(500);
          const probe = await probeCdpPort(firstFree, { fetchFn });
          if (probe.status === 'cdp') {
            writeRecordedPort(profileDir, firstFree);
            port = firstFree;
            isRunning = true;
            break;
          }
        }
      } catch (err) {
        return { supported: true, profileDir, shortcutPath, port: firstFree, isRunning: false, error: err.message };
      }
    } else if (!isRunning && firstFree != null) {
      port = firstFree;
    }
  } else if (!isRunning && launchIfDown) {
    try {
      disableProfileAutoTranslate(profileDir);
      // 내려간 창으로 띄워 보던 창 앞을 가리지 않게 한다(길 안내 no-focus-steal).
      launchImpl({
        chromePath,
        args: [
          `--remote-debugging-port=${port}`,
          '--remote-allow-origins=*',
          `--user-data-dir=${profileDir}`,
          '--no-first-run',
          '--no-default-browser-check',
          ...AUTOMATION_LANG_FLAGS,
          ...MINIMIZED_LAUNCH_FLAGS,
          'https://gemini.google.com/app'
        ],
      });

      // Poll up to 3 seconds for port to open
      for (let i = 0; i < 6; i++) {
        await sleepFn(500);
        try {
          const res = await fetchFn(`http://127.0.0.1:${port}/json/version`, { signal: AbortSignal.timeout(1000) });
          if (res.ok) {
            isRunning = true;
            break;
          }
        } catch {}
      }
    } catch (err) {
      return { supported: true, profileDir, shortcutPath, port, isRunning: false, error: err.message };
    }
  }

  // 5. 로그인 확인: 크롬이 떠 있지 않아도 프로필 Preferences로 판단한다(브리핑에서는 크롬을 안 띄우므로)
  let isLoggedIn = false;
  {
    try {
      const defaultDir = path.join(profileDir, 'Default');
      if (fs.existsSync(defaultDir)) {
        const prefPath = path.join(defaultDir, 'Preferences');
        if (fs.existsSync(prefPath)) {
          const prefStr = fs.readFileSync(prefPath, 'utf8');
          if (prefStr.includes('account_id') || prefStr.includes('google.com') || prefStr.includes('gaia_id')) {
            isLoggedIn = true;
          }
        }
      }
    } catch {}
  }

  return {
    supported: true,
    profileDir,
    shortcutPath,
    shortcutCreated,
    isRunning,
    isLoggedIn,
    port,
  };
}

import { fileURLToPath } from 'node:url';

// Direct CLI execution
const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(currentFile)) {
  setupAutomationChrome().then(res => {
    console.log(JSON.stringify(res, null, 2));
  }).catch(console.error);
}
