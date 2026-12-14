import fs from 'node:fs';
import path from 'node:path';
import { spawn, execSync } from 'node:child_process';

/** 내려간 창에서 자동화가 멈추지 않게 크롬을 띄울 때 함께 넣는 플래그(2026-12-14 길 안내 no-focus-steal ①). */
export const MINIMIZED_LAUNCH_FLAGS = [
  '--disable-backgrounding-occluded-windows',
  '--disable-renderer-backgrounding',
  '--disable-background-timer-throttling',
];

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
} = {}) {
  if (platform !== 'win32') {
    return { supported: false, reason: 'Non-Windows OS' };
  }

  const localAppData = env.LOCALAPPDATA || path.join(env.USERPROFILE || 'C:\\Users\\Default', 'AppData', 'Local');
  const profileDir = path.join(localAppData, 'Google', 'Chrome', 'AutomationProfile');

  // Find Chrome executable path
  const candidates = chromeCandidates ?? [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(localAppData, 'Google', 'Chrome', 'Application', 'chrome.exe')
  ];
  const chromePath = candidates.find(p => fs.existsSync(p));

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

  // 3. Check if Chrome on port 9222 is running
  let isRunning = false;
  try {
    const res = await fetchFn('http://127.0.0.1:9222/json/version', { signal: AbortSignal.timeout(1500) });
    if (res.ok) isRunning = true;
  } catch {}

  // 4. Launch if not running
  if (!isRunning && launchIfDown) {
    try {
      // 내려간 창으로 띄워 보던 창 앞을 가리지 않게 한다(길 안내 no-focus-steal).
      launchImpl({
        chromePath,
        args: [
          '--remote-debugging-port=9222',
          '--remote-allow-origins=*',
          `--user-data-dir=${profileDir}`,
          '--no-first-run',
          '--no-default-browser-check',
          ...MINIMIZED_LAUNCH_FLAGS,
          'https://gemini.google.com/app'
        ],
      });

      // Poll up to 3 seconds for port to open
      for (let i = 0; i < 6; i++) {
        await new Promise(r => setTimeout(r, 500));
        try {
          const res = await fetchFn('http://127.0.0.1:9222/json/version', { signal: AbortSignal.timeout(1000) });
          if (res.ok) {
            isRunning = true;
            break;
          }
        } catch {}
      }
    } catch (err) {
      return { supported: true, profileDir, shortcutPath, isRunning: false, error: err.message };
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
    isLoggedIn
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
