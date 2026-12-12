// 바탕화면 아이콘 하나로 대시보드를 여는 실행기(2026-12-06 대표님 요청).
// 누르면: ① 서버(3001)가 꺼져 있거나 코드보다 오래된 서버면 새로 켜고 ② 화면 자동 검사(test-client-syntax)와
// 연결 지도 응답을 확인하고 ③ 검사가 실패해도 대시보드는 연 뒤 실패 내용을 알림 창으로 보여 준다(대표님 선택: 열고 알림).
// 대시보드와 연결 지도는 화면 위쪽 버튼으로 서로 오간다. 아이콘 만들기: npm run desktop-icon (PC마다 한 번).
import {execFileSync, spawn, spawnSync} from 'node:child_process';
import {appendFileSync, mkdirSync, statSync} from 'node:fs';
import {homedir} from 'node:os';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';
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

const logDir = join(process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'), 'ihm-easy-english');
const logPath = join(logDir, 'open-dashboard.log');
function log(line) {
  const text = `[${new Date().toLocaleString('ko-KR')}] ${line}`;
  console.log(text);
  try { mkdirSync(logDir, {recursive: true}); appendFileSync(logPath, `${text}\n`); } catch { /* 기록 실패는 열기를 막지 않는다 */ }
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

async function main() {
  log('대시보드 여는 중…');
  const problems = [];
  const pullRes = await safePull({projectDir, redrawMap: 'auto', log});
  const pullSummary = summarizePullForOpen(pullRes);
  log(pullSummary.logLine);
  if (pullSummary.problem) problems.push(pullSummary.problem);

  const running = listeningServer();
  const mtimes = SERVER_CODE_FILES.map((f) => { try { return statSync(join(projectDir, f)).mtimeMs; } catch { return NaN; } });
  if (running && isServerStale(running.startMs, mtimes)) {
    log(`코드가 서버보다 새로워 서버를 다시 켭니다(프로세스 ${running.pid}).`);
    try { process.kill(running.pid); } catch { /* 이미 꺼졌으면 그대로 */ }
    await new Promise((r) => setTimeout(r, 1500)); // allow-literal: 포트가 풀릴 때까지 잠깐 기다림
  }
  const state = await ensureDashboard({port: PORT, waitMs: 60000}); // allow-literal: 처음 켤 때 최대 1분 기다림
  log(state);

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

  const openUrl = targetUrlOf(process.argv.slice(2), PORT);
  spawn('cmd.exe', ['/c', 'start', '""', openUrl], {detached: true, stdio: 'ignore', windowsHide: true}).unref();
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
