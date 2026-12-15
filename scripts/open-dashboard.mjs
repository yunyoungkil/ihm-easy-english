// 바탕화면 아이콘 하나로 대시보드를 여는 실행기(2026-12-06 대표님 요청).
// 누르면: ① 서버(3001)가 꺼져 있거나 코드보다 오래된 서버면 새로 켜고 ② 화면 자동 검사(test-client-syntax)와
// 연결 지도 응답을 확인하고 ③ 검사가 실패해도 대시보드는 연 뒤 실패 내용을 알림 창으로 보여 준다(대표님 선택: 열고 알림).
// 대시보드와 연결 지도는 화면 위쪽 버튼으로 서로 오간다. 아이콘 만들기: npm run desktop-icon (PC마다 한 번).
// 2026-12-15: 아이콘이 검은 명령 창 없이 도는 방식(pythonw)으로 바뀌어 진행이 안 보인다. 그래서 시작하자마자 '켜는 중' 페이지를 먼저 열고, 진행은 로그 파일에도 남긴다.
import {execFileSync, spawn, spawnSync} from 'node:child_process';
import {appendFileSync, existsSync, mkdirSync, renameSync, statSync, writeFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {ensureDashboard} from './briefing-sync.mjs';
import {describeResult, safePull} from './safe-pull.mjs';

const projectDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 3001; // allow-literal: 대시보드 기본 포트(옛 AGENTS.md 1절 2번, knowledge/legacy/agents-retired-mistakes.md)
const DASHBOARD_URL = `http://localhost:${PORT}/`;

/** --map 인자가 있으면 연결 지도 주소를, 없으면 대시보드 주소를 돌려준다(2026-12-08 안랩 wscript 차단 수리). */
export function targetUrlOf(argv = [], port = PORT) {
  const args = Array.isArray(argv) ? argv : [];
  return args.includes('--map') ? `http://localhost:${port}/workflow-map` : `http://localhost:${port}/`;
}
// 서버가 불러오는 코드 중 자주 바뀌는 파일. 이보다 먼저 켜진 서버는 옛 코드로 돌고 있다.
export const SERVER_CODE_FILES = ['scripts/youtube-analytics-server.mjs', 'scripts/workflow-map.mjs', 'scripts/work-memo.mjs', 'scripts/safe-pull.mjs'];

/** 서버가 켜진 시각이 코드 파일의 마지막 수정보다 앞이면 다시 켜야 한다. 시각을 모르면 건드리지 않는다. */
export function isServerStale(serverStartMs, codeMtimesMs) {
  if (!Number.isFinite(serverStartMs)) return false;
  const newest = Math.max(...codeMtimesMs.filter(Number.isFinite));
  return Number.isFinite(newest) && newest > serverStartMs;
}

/** 화면 검사 출력에서 통과 여부를 판정한다. 끝 코드 0과 통과 문구가 둘 다 있어야 통과다. */
export function judgeClientCheck(status, output) {
  return status === 0 && /ALL CLIENT TABS AND FUNCTIONS VERIFIED/.test(String(output || ''));
}

/** 바탕화면 실행기 시작 시 원격 받기(safePull) 결과를 로그·알림용으로 요약한다. */
export function summarizePullForOpen(result) {
  const logLine = describeResult(result) || '받기 결과 없음';
  if (result?.skipped) return {ok: true, logLine, problem: null};
  if (result?.ok === false) {
    const problem = result.stage === 'conflict'
      ? `다른 PC 작업과 이 PC 수정 파일이 겹쳐 자동 받기를 건너뛰었습니다.\n${result.error}`
      : `다른 PC 내용 받기 실패(${result.stage || '알 수 없음'}): ${result.error || '알 수 없는 오류'}`;
    return {ok: false, logLine, problem};
  }
  return {ok: true, logLine, problem: null};
}

const logDir = join(process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'), 'ihm-pc-sync');
const logPath = join(logDir, 'open-dashboard.log');
const openingPagePath = join(logDir, 'dashboard-opening.html');
const LOG_MAX_BYTES = 200 * 1024; // allow-literal: 로그가 200KB를 넘으면 비우고 새로 쓴다
function log(line) {
  const text = `[${new Date().toLocaleString('ko-KR')}] ${line}`;
  console.log(text);
  try {
    mkdirSync(logDir, {recursive: true});
    let size = 0;
    try { size = statSync(logPath).size; } catch { /* 아직 없음 */ }
    if (size > LOG_MAX_BYTES) writeFileSync(logPath, `${text}\n`);
    else appendFileSync(logPath, `${text}\n`);
  } catch { /* 기록 실패는 열기를 막지 않는다 */ }
}

/**
 * '켜는 중' 페이지는 파일 연결(start)이 아니라 크롬으로 바로 연다. 12/15 GPI3LM1 실측: .html 기본 앱이 크롬인데도
 * start로 열면 '연결 프로그램 고르기' 창이 떠서 대시보드가 안 열렸다. 크롬이 없으면 null(마지막에 주소를 바로 연다).
 */
export function openingPageCommand(pagePath, {env = process.env, exists = existsSync} = {}) {
  const local = env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local');
  const chrome = ['C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe', 'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    join(local, 'Google', 'Chrome', 'Application', 'chrome.exe')].find((p) => exists(p));
  return chrome ? {file: chrome, args: [pathToFileURL(pagePath).href]} : null;
}

/**
 * '대시보드 켜는 중…' 한 장짜리 HTML. 목적지는 http://localhost:3001/ 로 시작하는 주소만 받는다(그 밖은 던진다). 파일 주소에는 ?·#를 못 붙이므로 목적지는 파일 안에 넣는다.
 * ready가 거짓(받기·서버 켜기 중)이면 서버를 찔러 보지 않고 1.5초마다 파일을 다시 읽기만 한다. 서버가 이미 떠 있어도 옛 서버로 넘어가지 않게 하려는 것이다(12/15 검사 지적 2).
 * ready가 참(서버 준비 끝)이면 1초마다 서버가 응답하는지 보고, 응답이 오면 목적지로 넘어간다. 두 경우 모두 startedAt부터 90초가 지나면 안내를 바꾸고 멈춘다.
 * 경과 초는 파일 안에 박은 startedAt으로 센다(파일을 다시 읽어도 0부터 다시 세지 않게).
 */
export function buildOpeningPage(targetUrl, {ready = false, startedAt = Date.now()} = {}) {
  const target = String(targetUrl || '');
  if (!target.startsWith(`http://localhost:${PORT}/`)) throw new Error(`열 수 없는 주소: ${target.slice(0, 80)}`);
  if (!Number.isFinite(startedAt)) throw new Error('시작 시각이 숫자가 아닙니다');
  const json = JSON.stringify(target).replace(/</g, '\\u003c');
  const started = JSON.stringify(Math.floor(startedAt));
  const waitScript = ready
    ? `const probe = new URL('/', target).href; // 서버가 켜졌는지는 가벼운 첫 화면 주소로 본다(지도 주소는 다시 만드느라 오래 걸릴 수 있음)
let busy = false;
const timer = setInterval(async () => {
  if (busy) return;
  busy = true;
  const sec = Math.floor((Date.now() - started) / 1000);
  document.getElementById('sec').textContent = sec;
  try {
    await fetch(probe, {mode: 'no-cors', cache: 'no-store'});
    clearInterval(timer);
    location.replace(target);
    return;
  } catch (e) { /* 아직 안 켜짐 */ } finally { busy = false; }
  if (sec >= 90) {
    clearInterval(timer);
    giveUp();
  }
}, 1000);`
    : `// 서버 준비 전: 서버를 찌르지 않고 파일만 1.5초마다 다시 읽는다(준비되면 실행기가 이 파일을 '준비 끝' 판으로 바꿔 쓴다)
const sec = Math.floor((Date.now() - started) / 1000);
document.getElementById('sec').textContent = sec;
if (sec >= 90) giveUp();
else setTimeout(() => location.reload(), 1500);`;
  return `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><title>대시보드 켜는 중…</title>
<style>body{font-family:'Malgun Gothic',sans-serif;background:#10141c;color:#e8edf5;display:flex;align-items:center;justify-content:center;height:100vh;margin:0}.box{text-align:center;max-width:32em;padding:2em}h1{font-size:1.6em;margin:0 0 .6em}p{color:#aab4c6;line-height:1.6}a{color:#7fb4ff}</style></head>
<body><div class="box"><h1 id="title">대시보드 켜는 중…</h1><p id="msg">서버를 켜고 있습니다. 켜지면 저절로 넘어갑니다. (<span id="sec">0</span>초)</p><p><a id="link" href="#">바로 열어 보기</a></p></div>
<script>
const target = ${json};
const started = ${started};
document.getElementById('link').href = target;
function giveUp() {
  document.getElementById('title').textContent = '켜지지 않았습니다';
  document.getElementById('msg').textContent = '켜지지 않았습니다. 잠시 뒤 뜨는 알림 창을 확인해 주세요.';
}
${waitScript}
</script></body></html>
`;
}

// 켜는 중 페이지는 1.5초마다 이 파일을 다시 읽는다. 반쯤 쓴 파일을 읽으면 다시 읽기 코드가 빠져 멈추므로, 임시 파일에 다 쓴 뒤 이름만 바꾼다.
function writeOpeningPage(html) {
  const tmp = `${openingPagePath}.tmp`;
  writeFileSync(tmp, html, 'utf8');
  try { renameSync(tmp, openingPagePath); } catch { writeFileSync(openingPagePath, html, 'utf8'); } // 크롬이 잠깐 쥐고 있으면 그냥 덮어쓴다
}

function powershell(command) {
  return execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], {encoding: 'utf8', windowsHide: true}).trim();
}

/** 3001을 듣고 있는 프로세스 번호와 켜진 시각(ms). 모르면 null. */
function listeningServer() {
  try {
    const out = powershell(`$c = Get-NetTCPConnection -LocalPort ${PORT} -State Listen -ErrorAction Stop | Select-Object -First 1; $p = Get-Process -Id $c.OwningProcess; "$($p.Id)|$([DateTimeOffset]::new($p.StartTime).ToUnixTimeMilliseconds())"`);
    const [pid, start] = out.split('|').map(Number);
    return Number.isFinite(pid) ? {pid, startMs: start} : null;
  } catch {
    return null;
  }
}

function showAlert(title, message) {
  const esc = (s) => String(s).replace(/'/g, "''");
  try {
    powershell(`Add-Type -AssemblyName PresentationFramework; [void][System.Windows.MessageBox]::Show('${esc(message)}', '${esc(title)}')`);
  } catch { /* 알림 창을 못 띄워도 기록 파일에는 남는다 */ }
}

/** 떠 있는 서버가 코드보다 옛것이면 끈다(다시 켜는 일은 ensureDashboard가 한다). */
async function stopServerIfStale() {
  const running = listeningServer();
  const mtimes = SERVER_CODE_FILES.map((f) => { try { return statSync(join(projectDir, f)).mtimeMs; } catch { return NaN; } });
  if (running && isServerStale(running.startMs, mtimes)) {
    log(`코드가 서버보다 새로워 서버를 다시 켭니다(프로세스 ${running.pid}).`);
    try { process.kill(running.pid); } catch { /* 이미 꺼졌으면 그대로 */ }
    await new Promise((r) => setTimeout(r, 1500)); // allow-literal: 포트가 풀릴 때까지 잠깐 기다림
  }
}

async function main() {
  log('대시보드 여는 중…');
  const problems = [];
  const openUrl = targetUrlOf(process.argv.slice(2), PORT);
  // ① 옛 코드 서버는 먼저 끈다 → ② 곧바로 '켜는 중' 페이지를 연다(진행이 보이도록) → ③ 받기·서버 켜기.
  await stopServerIfStale();
  let openedPage = false;
  const startedAt = Date.now();
  try {
    mkdirSync(logDir, {recursive: true});
    writeOpeningPage(buildOpeningPage(openUrl, {ready: false, startedAt})); // 서버 준비 전: 서버를 찌르지 않는 판
    const cmd = openingPageCommand(openingPagePath);
    if (!cmd) throw new Error('크롬을 찾지 못함');
    // window-visible: 대표님이 볼 크롬 창이라 숨기면 안 됨(크롬은 화면 프로그램이라 검은 창도 없음)
    spawn(cmd.file, cmd.args, {detached: true, stdio: 'ignore'}).on('error', () => {}).unref();
    openedPage = true;
  } catch (err) {
    log(`'켜는 중' 페이지를 못 열어 마지막에 주소를 바로 엽니다: ${err?.message || err}`);
  }
  const pullRes = await safePull({projectDir, redrawMap: 'auto', log});
  const pullSummary = summarizePullForOpen(pullRes);
  log(pullSummary.logLine);
  if (pullSummary.problem) problems.push(pullSummary.problem);

  await stopServerIfStale(); // 받은 코드가 서버보다 새로울 수 있다
  const state = await ensureDashboard({port: PORT, waitMs: 60000}); // allow-literal: 처음 켤 때 최대 1분 기다림
  log(state);
  if (openedPage) {
    // 서버 준비 끝: 같은 시작 시각으로 '준비 끝' 판을 다시 써 두면, 켜는 중 페이지가 다음 다시 읽기 때 서버를 보고 넘어간다
    try { writeOpeningPage(buildOpeningPage(openUrl, {ready: true, startedAt})); } catch (err) { log(`'켜는 중' 페이지를 준비 끝 판으로 못 바꿨습니다: ${err?.message || err}`); }
  }

  const check = spawnSync(process.execPath, [join(projectDir, 'scripts', 'test-client-syntax.mjs')], {
    cwd: projectDir, encoding: 'utf8', windowsHide: true, timeout: 3 * 60 * 1000, // allow-literal: 검사 상한 3분
    env: {...process.env, DASHBOARD_URL},
  });
  const checkOut = `${check.stdout || ''}${check.stderr || ''}`;
  if (judgeClientCheck(check.status, checkOut)) log('화면 검사 통과: ALL CLIENT TABS AND FUNCTIONS VERIFIED');
  else problems.push(`대시보드 화면 검사 실패\n${checkOut.trim().split(/\r?\n/).slice(-6).join('\n')}`);

  try {
    const res = await fetch(`${DASHBOARD_URL}workflow-map`, {signal: AbortSignal.timeout(150000)}); // allow-literal: 지도 다시 만들기 상한
    if (res.ok) log('연결 지도 응답 정상');
    else problems.push(`연결 지도가 열리지 않음(응답 ${res.status})`);
  } catch (err) {
    problems.push(`연결 지도가 열리지 않음(${err?.message || '알 수 없음'})`);
  }

  if (!openedPage) spawn('cmd.exe', ['/c', 'start', '""', openUrl], {detached: true, stdio: 'ignore', windowsHide: true}).unref();
  if (problems.length) {
    log(`문제 ${problems.length}건:\n${problems.join('\n')}`);
    showAlert('대시보드 자동 검사 결과', `대시보드는 열었지만 검사에서 문제가 나왔습니다. Claude에게 이 창 내용을 알려 주세요.\n\n${problems.join('\n\n')}\n\n기록: ${logPath}`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((err) => {
    log(`실행기 오류: ${err?.stack || err}`);
    showAlert('대시보드 열기 실패', `대시보드를 열지 못했습니다.\n${err?.message || err}\n\n기록: ${logPath}`);
    process.exitCode = 1;
  });
}
