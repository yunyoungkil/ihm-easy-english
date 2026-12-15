// 예약 작업·바탕화면 아이콘의 검은 창 없애기 (2026-12-15 길 안내 no-focus-steal-2).
// 문제: 작업 스케줄러가 node.exe를 바로 실행하면 검은 명령 창이 떠서 보던 창의 포커스를 뺏는다. 바탕화면 아이콘도 node.exe를 직접 불러 같다.
// 해법: 작업은 wscript.exe + 숨김 vbs(창 0, PC 동기화 작업이 10분마다 쓰는 방식)로, 아이콘은 pythonw + launch-hidden.pyw(CREATE_NO_WINDOW)로 바꾼다.
// 명령: check(고칠 것이 있으면 끝 코드 1과 이름 출력) · fix(작업 동작과 아이콘만 바꿈, 시각·요일·켜짐 여부는 그대로) · vbs-path(vbs를 만들고 경로 출력)
import {execFileSync} from 'node:child_process';
import {existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync} from 'node:fs';
import {homedir} from 'node:os';
import {basename, dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const projectDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const HIDDEN_TASKS = ['IHM-Blog-Tech-Writer', 'IHM-Daily-Growth-Loop'];
export const DESKTOP_ICON_NAMES = ['이해하면 쉬운영어 대시보드.lnk', '채널 연결 지도.lnk'];

/** pc-sync와 같은 폴더(%LOCALAPPDATA%\ihm-pc-sync). */
export function stateDir(env = process.env) {
  return join(env.LOCALAPPDATA || join(homedir(), '.local', 'state'), 'ihm-pc-sync');
}

/** 창 0으로 node 스크립트를 돌리는 vbs 글. 인자: <프로젝트 폴더> <node 경로> <스크립트와 인자…>. */
export function buildRunNodeHiddenVbs() {
  return [
    'Set sh = CreateObject("WScript.Shell")',
    'Set a = WScript.Arguments',
    'If a.Count < 3 Then WScript.Quit 2',
    'sh.CurrentDirectory = a(0)',
    'cmd = ""',
    'For i = 1 To a.Count - 1',
    '  cmd = cmd & """" & Replace(a(i), """", "\\""") & """ "',
    'Next',
    // vbs는 ANSI로 읽히므로 설명 줄은 영어로 쓴다(한글은 깨져 보임, 12/15 실측). 뜻: 창 0번·끝날 때까지 기다림·node의 끝 코드를 작업 결과로 넘긴다.
    "' window 0 (hidden), wait for exit, pass node's exit code to Task Scheduler",
    'WScript.Quit sh.Run(cmd, 0, True)',
    '',
  ].join('\r\n');
}

/** vbs를 쓴다. 내용이 같으면 그대로 둔다. 반환: 파일 경로. */
export function ensureVbs({dir = stateDir()} = {}) {
  mkdirSync(dir, {recursive: true});
  const file = join(dir, 'run-node-hidden.vbs');
  const text = buildRunNodeHiddenVbs();
  let current = null;
  try { current = readFileSync(file, 'utf8'); } catch { current = null; }
  if (current !== text) writeFileSync(file, text, 'utf8');
  return file;
}

/** 동작 프로그램이 node/node.exe(경로가 붙어도)면 고칠 대상이다. wscript.exe는 아니다. */
export function isNodeAction(execute) {
  const name = basename(String(execute || '').replace(/^"|"$/g, '').replace(/\\/g, '/')).toLowerCase();
  return name === 'node' || name === 'node.exe';
}

/** wscript 동작 인자 글: "<vbs>" "<프로젝트>" "<node>" <원래 인자 그대로>. 띄어쓰기 경로는 큰따옴표로 감싼다. */
export function buildWscriptArgument({vbs, project, nodePath, originalArguments = ''}) {
  const q = (text) => `"${String(text)}"`;
  return [q(vbs), q(project), q(nodePath), String(originalArguments || '').trim()].filter(Boolean).join(' ');
}

/**
 * pythonw 후보 중 쓸 것을 고른다. 경로에 \WindowsApps\가 든 것은 뺀다(스토어 설치 안내 껍데기, make-desktop-icon.ps1과 같은 규칙).
 * exists는 시험이 바꾼다.
 */
export function pickPythonw(candidates = [], exists = existsSync) {
  for (const c of candidates) {
    const p = String(c || '').trim();
    if (!p || /[\\/]WindowsApps[\\/]/i.test(p)) continue;
    if (exists(p)) return p;
  }
  return null;
}

/** 바탕화면 아이콘이 node.exe를 직접 부르면 고칠 대상이다(pythonw로 바꾸면 검은 창이 없다). */
export function iconNeedsHiding(targetPath) {
  return isNodeAction(targetPath);
}

const ps = (command) => execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; ${command}`], {encoding: 'utf8', windowsHide: true}).trim(); // 한글 아이콘 이름이 깨지지 않게 출력을 UTF-8로
const psq = (text) => `'${String(text).replace(/'/g, "''")}'`;
const asList = (json) => { const t = String(json || '').trim(); if (!t) return []; const v = JSON.parse(t); return Array.isArray(v) ? v : [v]; };

/** pythonw 위치(이 PC). 없으면 null. */
export function findPythonw() {
  const found = [];
  try { found.push(...ps('(Get-Command pythonw -All -ErrorAction SilentlyContinue).Source').split(/\r?\n/)); } catch { /* 없음 */ }
  try { found.push(execFileSync('py', ['-3', '-c', "import sys,os;print(os.path.join(os.path.dirname(sys.executable),'pythonw.exe'))"], {encoding: 'utf8', windowsHide: true}).trim()); } catch { /* py 없음 */ }
  const base = join(process.env.LOCALAPPDATA || '', 'Programs', 'Python');
  try {
    for (const d of readdirSync(base)) if (/^Python3/i.test(d)) found.push(join(base, d, 'pythonw.exe'));
  } catch { /* 폴더 없음 */ }
  return pickPythonw(found);
}

/** 이 PC의 예약 작업 동작·바탕화면 아이콘 대상을 읽는다. 없는 것은 목록에 없다. */
function readState() {
  const taskNames = HIDDEN_TASKS.map(psq).join(',');
  const iconNames = DESKTOP_ICON_NAMES.map(psq).join(',');
  const tasks = asList(ps(`@(Get-ScheduledTask -TaskName ${taskNames} -ErrorAction SilentlyContinue | ForEach-Object { [pscustomobject]@{name=$_.TaskName; execute=$_.Actions[0].Execute; arguments=$_.Actions[0].Arguments; workingDirectory=$_.Actions[0].WorkingDirectory} }) | ConvertTo-Json -Compress`));
  const icons = asList(ps(`$d=[Environment]::GetFolderPath('Desktop'); $sh=New-Object -ComObject WScript.Shell; @(${iconNames} | ForEach-Object { $f=Join-Path $d $_; if (Test-Path -LiteralPath $f) { [pscustomobject]@{name=$_; target=$sh.CreateShortcut($f).TargetPath} } }) | ConvertTo-Json -Compress`));
  return {tasks, icons};
}

/** 고칠 것 목록: {tasks:[작업 이름], icons:[아이콘 이름]}. 아이콘은 pythonw가 있을 때만 센다. */
export function listProblems(state, pythonw) {
  return {
    tasks: state.tasks.filter((t) => isNodeAction(t.execute)).map((t) => t.name),
    icons: pythonw ? state.icons.filter((i) => iconNeedsHiding(i.target)).map((i) => i.name) : [],
  };
}

function runCheck() {
  const problems = listProblems(readState(), findPythonw());
  const names = [...problems.tasks.map((n) => `작업 ${n}`), ...problems.icons.map((n) => `아이콘 ${n}`)];
  if (names.length) { console.log(`검은 창이 뜨는 것: ${names.join(', ')}`); return 1; }
  console.log('검은 창 없음(예약 작업·바탕화면 아이콘 모두 숨김 방식이거나 해당 없음)');
  return 0;
}

function runFix() {
  const state = readState();
  const pythonw = findPythonw();
  const problems = listProblems(state, pythonw);
  if (problems.tasks.length) {
    const vbs = ensureVbs();
    for (const name of problems.tasks) {
      const t = state.tasks.find((x) => x.name === name);
      const nodePath = /[\\/]/.test(String(t.execute)) ? String(t.execute).replace(/^"|"$/g, '') : process.execPath;
      const argument = buildWscriptArgument({vbs, project: projectDir, nodePath, originalArguments: t.arguments});
      // 동작만 바꾼다. 시각·요일·켜짐/꺼짐·설정은 Set-ScheduledTask가 건드리지 않는다.
      ps(`Set-ScheduledTask -TaskName ${psq(name)} -Action (New-ScheduledTaskAction -Execute 'wscript.exe' -Argument ${psq(argument)} -WorkingDirectory ${psq(projectDir)}) | Out-Null`);
      console.log(`작업 ${name}: wscript 숨김 실행으로 바꿈`);
    }
  }
  if (problems.icons.length) {
    execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', join(projectDir, 'scripts', 'make-desktop-icon.ps1')], {encoding: 'utf8', windowsHide: true, stdio: 'inherit'});
  }
  if (!problems.tasks.length && !problems.icons.length) console.log('고칠 것 없음');
  return 0;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const cmd = process.argv[2];
  try {
    if (cmd === 'vbs-path') console.log(ensureVbs());
    else if (cmd === 'check') process.exitCode = runCheck();
    else if (cmd === 'fix') process.exitCode = runFix();
    else { console.log('사용법: node scripts/hidden-tasks.mjs check | fix | vbs-path'); process.exitCode = 2; }
  } catch (err) {
    console.error(`hidden-tasks 오류: ${err?.message || err}`);
    process.exitCode = 1;
  }
}
