#!/usr/bin/env node
// PC마다 무료 파이썬 도구를 맞춘다 (2026-12-12 대표님: "다른 PC와 도구는 명령이 없어도 맞춰야 한다").
// pc-setup.json의 auto 항목이 부른다(대화 시작·새벽 점검). 하는 일:
//   1) 사용자 파이썬 Scripts 폴더를 사용자 PATH에 넣는다(윈도우, 원래 %변수% 글자 그대로 보존).
//      pip --user 설치는 이 폴더에 명령을 두는데, PATH에 없으면 프로그램이 'yt-dlp'를 못 찾는다(12/12 노트북 실측).
//   2) 그 패키지가 없으면 pip --user 설치를 뒤에서 시작한다(대화 시작 훅 60초 안에 끝나게 기다리지 않는다).
// 출력 마지막 줄 'PATH_ADD=<폴더>'는 pc-setup이 같은 실행 안에서 다시 확인할 때 쓴다.
// 쓰는 법: node scripts/ensure-pip-tool.mjs <pip 패키지> [--module=<파이썬 모듈 이름>]
import {execFileSync, spawn} from 'node:child_process';
import {openSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const PY = process.env.PYTHON || 'python';
const STEP_TIMEOUT_MS = 8000; // allow-literal: 파이썬 한 번 묻기 상한(훅 60초 안)

/** PATH 글에 그 폴더가 이미 있나(윈도우는 대소문자·끝 \ 무시). */
export function pathHasDir(pathStr, dir, {win = process.platform === 'win32'} = {}) {
  const norm = (s) => {
    const t = String(s || '').trim().replace(/[\\/]+$/, '');
    return win ? t.toLowerCase().replace(/\//g, '\\') : t;
  };
  const want = norm(dir);
  if (!want) return true;
  return String(pathStr || '').split(win ? ';' : ':').some((p) => norm(p) === want);
}

/** PATH 글 끝에 폴더를 붙인다(이미 있으면 그대로). 원래 글(%변수% 포함)은 건드리지 않는다. */
export function appendDir(pathStr, dir, {win = process.platform === 'win32'} = {}) {
  if (pathHasDir(pathStr, dir, {win})) return String(pathStr || '');
  const sep = win ? ';' : ':';
  const base = String(pathStr || '').replace(new RegExp(`[${sep}]+$`), '');
  return base ? `${base}${sep}${dir}` : dir;
}

/** pip 패키지 이름에서 파이썬 모듈 이름 짐작: "scenedetect[opencv]"→scenedetect, "yt-dlp"→yt_dlp. */
export function guessModule(spec) {
  return String(spec || '').replace(/\[.*$/, '').replace(/[<>=!~].*$/, '').trim().replace(/-/g, '_');
}

function py(args) {
  return execFileSync(PY, args, {encoding: 'utf8', timeout: STEP_TIMEOUT_MS, windowsHide: true}).trim();
}

/** 사용자 Scripts 폴더(윈도우: %APPDATA%\Python\PythonXY\Scripts). */
function userScriptsDir() {
  return py(['-c', "import os,sysconfig;print(sysconfig.get_path('scripts', os.name + '_user'))"]);
}

function moduleInstalled(mod) {
  try {
    py(['-c', `import importlib.util,sys;sys.exit(0 if importlib.util.find_spec(${JSON.stringify(mod)}) else 1)`]);
    return true;
  } catch {
    return false;
  }
}

// 레지스트리 원문(%변수% 펼치지 않음)을 읽어 그대로 두고 끝에만 붙인 뒤, 설정이 바뀌었다고 알린다(새로 여는 창부터 보임).
const PS_ADD_USER_PATH = String.raw`
$dir = $env:IHM_ADD_DIR
$k = Get-Item 'HKCU:\Environment'
$raw = [string]$k.GetValue('Path', '', 'DoNotExpandEnvironmentNames')
$has = $false
foreach ($p in ($raw -split ';')) { if ($p.Trim().TrimEnd('\') -ieq $dir.TrimEnd('\')) { $has = $true } }
if ($has) { 'already'; exit 0 }
$new = if ($raw.Trim()) { $raw.TrimEnd(';') + ';' + $dir } else { $dir }
Set-ItemProperty -Path 'HKCU:\Environment' -Name 'Path' -Value $new -Type ExpandString
Add-Type -Namespace Ihm -Name Env -MemberDefinition '[DllImport("user32.dll", CharSet=CharSet.Auto)] public static extern System.IntPtr SendMessageTimeout(System.IntPtr h, uint m, System.UIntPtr w, string l, uint f, uint t, out System.UIntPtr r);'
$r = [System.UIntPtr]::Zero
[void][Ihm.Env]::SendMessageTimeout([System.IntPtr]0xffff, 0x1A, [System.UIntPtr]::Zero, 'Environment', 2, 3000, [ref]$r)
'added'
`;

function ensureUserPath(dir) {
  if (process.platform !== 'win32') return 'skip(윈도우 아님)';
  return execFileSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', PS_ADD_USER_PATH], {
    encoding: 'utf8', timeout: STEP_TIMEOUT_MS, windowsHide: true, env: {...process.env, IHM_ADD_DIR: dir},
  }).trim();
}

function startBackgroundInstall(spec) {
  const log = join(tmpdir(), `ihm-pip-${guessModule(spec)}.log`);
  const fd = openSync(log, 'a');
  const child = spawn(PY, ['-m', 'pip', 'install', '--user', '--disable-pip-version-check', '--no-warn-script-location', spec], {
    detached: true, stdio: ['ignore', fd, fd], windowsHide: true,
  });
  child.unref();
  return log;
}

export function main(argv = process.argv.slice(2)) {
  const spec = argv.find((a) => !a.startsWith('--'));
  if (!spec) {
    console.error('쓰는 법: node scripts/ensure-pip-tool.mjs <pip 패키지> [--module=<모듈>]');
    return 2;
  }
  const mod = (argv.find((a) => a.startsWith('--module=')) || '').slice('--module='.length) || guessModule(spec);
  const dir = userScriptsDir();
  const pathState = ensureUserPath(dir);
  if (moduleInstalled(mod)) {
    console.log(`${spec}: 이미 설치됨 · 사용자 PATH ${pathState}`);
  } else {
    const log = startBackgroundInstall(spec);
    console.log(`${spec}: 설치를 뒤에서 시작함(다음 대화부터 잡힘, 기록 ${log}) · 사용자 PATH ${pathState}`);
  }
  console.log(`PATH_ADD=${dir}`);
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    process.exitCode = main();
  } catch (err) {
    console.error(`도구 맞추기 실패: ${String(err?.message || err).slice(0, 300)}`); // allow-literal: 이유 길이
    process.exitCode = 1;
  }
}
