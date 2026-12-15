import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';
import { launchMinimized, createBackgroundTargetRaw, MINIMIZED_LAUNCH_FLAGS } from './setup-automation-chrome.mjs';

/**
 * 유튜브 스튜디오 읽기 전용 자동화용 크롬 프로필 (2026-11-13).
 * Gemini-Automation(포트 9222) 프로필은 제미나이 계정이 로그인돼 있어 채널 소유 계정과 다르다.
 * 계정을 바꾸면 AI Studio 자동화가 깨지므로 프로필과 포트(9223)를 따로 둔다.
 * 1. %LOCALAPPDATA%에서 프로필 폴더를 찾는다(PC마다 같은 방식).
 * 2. 바탕화면에 Studio-Automation 바로가기가 없으면 만든다.
 * 3. 포트 9223이 꺼져 있으면 크롬을 띄운다.
 * 4. 열린 탭 주소로 로그인 여부를 판단한다(구글 로그인 화면이면 아직 로그인 전).
 */
export const STUDIO_PORT = 9223;
export const STUDIO_URL = 'https://studio.youtube.com';

/** 열린 탭 주소 목록으로 상태를 판단한다. 로그인 화면이 보이면 "로그인 필요", 스튜디오가 열려 있으면 "로그인됨". */
export function judgeStudioLogin(urls = []) {
  const list = urls.filter(Boolean).map(String);
  if (list.some((u) => u.includes('accounts.google.com'))) return 'login-needed';
  if (list.some((u) => u.includes('studio.youtube.com'))) return 'logged-in';
  return 'unknown';
}

/**
 * 이번 실행이 직접 띄운 스튜디오 자동화 크롬을 연결 통로(CDP)의 Browser.close로 닫는다.
 * 실패해도 던지지 않고 {closed:false, error}를 돌려준다(수집 결과를 버리지 않게).
 */
export async function closeStudioChrome({
  port = STUDIO_PORT,
  fetchFn = fetch,
  WebSocketImpl = globalThis.WebSocket,
  sleepFn = (ms) => new Promise((r) => setTimeout(r, ms)),
  pollMs = 200, // allow-literal: 포트 확인 간격 200ms
  waitMs = 5000, // allow-literal: 닫기 응답·포트 닫힘 대기 최대 5초
} = {}) {
  try {
    const versionUrl = `http://127.0.0.1:${port}/json/version`;
    const res = await fetchFn(versionUrl, { signal: AbortSignal.timeout(2000) }); // allow-literal: 연결 정보 확인 2초
    if (!res.ok) return { closed: false, error: `연결 정보 응답 ${res.status}` };
    const info = await res.json();
    const url = info?.webSocketDebuggerUrl;
    if (!url) return { closed: false, error: 'webSocketDebuggerUrl 없음' };
    if (!WebSocketImpl) return { closed: false, error: 'WebSocket을 쓸 수 없음' };
    await new Promise((resolve, reject) => {
      const ws = new WebSocketImpl(url);
      const timer = setTimeout(() => { try { ws.close(); } catch {} reject(new Error('닫기 응답 시간 초과')); }, waitMs);
      ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: 'Browser.close' }));
      // 접수 응답일 뿐이라 여기서 끝내지 않는다. 오류 응답이면 실패, 연결이 닫혀야(onclose) 다음으로 간다.
      ws.onmessage = (event) => {
        let msg = null;
        try { msg = JSON.parse(typeof event?.data === 'string' ? event.data : String(event?.data ?? '')); } catch {}
        if (msg?.error) { clearTimeout(timer); try { ws.close(); } catch {} reject(new Error(msg.error.message || '닫기 거부')); }
      };
      ws.onclose = () => { clearTimeout(timer); resolve(); }; // 크롬이 응답 전에 닫혀도 닫힌 것
      ws.onerror = (event) => { clearTimeout(timer); reject(new Error(event?.message || '연결 오류')); };
    });
    // 소켓이 닫힌 뒤에도 크롬이 끝나는 데 시간이 걸리니, 포트가 응답을 멈출 때까지 확인한다.
    const attempts = Math.max(1, Math.ceil(waitMs / pollMs));
    for (let i = 0; i < attempts; i++) {
      let alive = true;
      try {
        await fetchFn(versionUrl, { signal: AbortSignal.timeout(1000) }); // allow-literal: 포트 확인 1초
      } catch {
        alive = false;
      }
      if (!alive) return { closed: true };
      await sleepFn(pollMs);
    }
    return { closed: false, error: '포트가 아직 열려 있음' };
  } catch (err) {
    return { closed: false, error: err?.message || String(err) };
  }
}

export async function setupStudioChrome({
  launchIfDown = true,
  platform = process.platform,
  env = process.env,
  chromeCandidates = null,
  fetchFn = fetch,
  skipShortcut = false,
  checkLogin = true,
  launchImpl = launchMinimized,
  createTargetImpl = createBackgroundTargetRaw,
  sleepFn = (ms) => new Promise((r) => setTimeout(r, ms)),
} = {}) {
  if (platform !== 'win32') return { supported: false, reason: 'Non-Windows OS' };

  const localAppData = env.LOCALAPPDATA || path.join(env.USERPROFILE || 'C:\\Users\\Default', 'AppData', 'Local');
  const profileDir = path.join(localAppData, 'Google', 'Chrome', 'StudioAutomationProfile');
  const chromePath = (chromeCandidates ?? [
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(localAppData, 'Google', 'Chrome', 'Application', 'chrome.exe'),
  ]).find((p) => fs.existsSync(p));
  if (!chromePath) return { supported: false, error: 'Chrome executable not found' };

  fs.mkdirSync(profileDir, { recursive: true });

  let desktopDir = path.join(env.USERPROFILE || 'C:\\Users\\Default', 'Desktop');
  if (!skipShortcut) {
    try {
      const resolved = execSync('powershell -NoProfile -Command "[Environment]::GetFolderPath(\'Desktop\')"', { encoding: 'utf8', windowsHide: true }).trim();
      if (resolved && fs.existsSync(resolved)) desktopDir = resolved;
    } catch {}
  }
  const shortcutPath = path.join(desktopDir, 'Studio-Automation.lnk');
  let shortcutCreated = false;
  if (!skipShortcut && fs.existsSync(desktopDir) && !fs.existsSync(shortcutPath)) {
    try {
      const ps = `
        $wsh = New-Object -ComObject WScript.Shell;
        $s = $wsh.CreateShortcut('${shortcutPath.replace(/'/g, "''")}');
        $s.TargetPath = '${chromePath.replace(/'/g, "''")}';
        $s.Arguments = '--remote-debugging-port=${STUDIO_PORT} --remote-allow-origins=* --user-data-dir="${profileDir.replace(/'/g, "''")}" ${STUDIO_URL}';
        $s.Description = 'Chrome profile for read-only YouTube Studio automation';
        $s.Save();
      `.replace(/\r?\n/g, ' ');
      execSync(`powershell -NoProfile -Command "${ps}"`, { stdio: 'ignore', windowsHide: true });
      shortcutCreated = true;
    } catch {}
  }

  const alive = async () => {
    try {
      return (await fetchFn(`http://127.0.0.1:${STUDIO_PORT}/json/version`, { signal: AbortSignal.timeout(1500) })).ok;
    } catch {
      return false;
    }
  };
  let isRunning = await alive();
  let launchedNow = false;
  if (!isRunning && launchIfDown) {
    try {
      // 내려간 창으로 띄워 보던 창 앞을 가리지 않게 한다(길 안내 no-focus-steal). 이번에 띄웠다는 표시는 호출한 쪽이 다 쓰고 닫는 데 쓴다.
      launchImpl({
        chromePath,
        args: [
          `--remote-debugging-port=${STUDIO_PORT}`,
          '--remote-allow-origins=*',
          `--user-data-dir=${profileDir}`,
          '--no-first-run',
          '--no-default-browser-check',
          ...MINIMIZED_LAUNCH_FLAGS,
          STUDIO_URL,
        ],
      });
      launchedNow = true;
      for (let i = 0; i < 10 && !isRunning; i++) {
        await new Promise((r) => setTimeout(r, 500));
        isRunning = await alive();
      }
    } catch (err) {
      return { supported: true, profileDir, shortcutPath, isRunning: false, error: err.message };
    }
  }

  let login = 'unknown';
  if (isRunning && checkLogin) {
    // 창 없이 켠 크롬은 인자로 준 주소를 열지 않는다. 로그인 표본을 재기 전에 내려간 창에서 스튜디오를 연다(실패해도 판정은 이어 감, 12/15 no-focus-steal-2).
    if (launchedNow) await createTargetImpl({ port: STUDIO_PORT, url: STUDIO_URL, fetchFn }).catch(() => {});
    try {
      // 새 프로필은 스튜디오 주소에서 로그인 화면으로 넘어가는 중간에 두 주소가 함께 보인다. 3초 간격으로 두 번 보고 둘 다 로그인됨일 때만 로그인됨으로 본다.
      const sample = async () => judgeStudioLogin((await (await fetchFn(`http://127.0.0.1:${STUDIO_PORT}/json/list`, { signal: AbortSignal.timeout(2000) })).json()).filter((p) => p.type === 'page').map((p) => p.url));
      await sleepFn(3000); // allow-literal: 로그인 표본 간격 3초
      const first = await sample();
      await sleepFn(3000); // allow-literal: 로그인 표본 간격 3초
      const second = await sample();
      login = first === second ? second : 'unknown';
    } catch {}
  }
  return { supported: true, profileDir, shortcutPath, shortcutCreated, port: STUDIO_PORT, isRunning, launchedNow, login };
}

const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(currentFile)) {
  setupStudioChrome().then((res) => console.log(JSON.stringify(res, null, 2))).catch(console.error);
}
