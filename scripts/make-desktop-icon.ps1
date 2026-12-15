# 바탕화면에 '이해하면 쉬운영어 대시보드' 및 '채널 연결 지도' 아이콘을 만든다(PC마다 한 번: npm run desktop-icon).
# 두 아이콘 모두 숨김 스크립트 엔진(wscript·powershell)을 거치지 않는다(2026-12-08 안랩 오탐 차단 수리).
# 2026-12-15: pythonw.exe가 있으면 scripts/launch-hidden.pyw(창 없는 파이썬)로 node를 띄워 검은 명령 창이 뜨지 않게 한다. 파이썬이 없으면 예전처럼 node를 직접 부른다.
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$node = (Get-Command node).Source
$desktop = [Environment]::GetFolderPath('Desktop')
$shell = New-Object -ComObject WScript.Shell
$scriptPath = Join-Path $repo 'scripts\open-dashboard.mjs'
$launcher = Join-Path $repo 'scripts\launch-hidden.pyw'

# pythonw 찾기: Get-Command → py -3 → LOCALAPPDATA\Programs\Python\Python3*. 경로에 \WindowsApps\가 든 것(스토어 설치 안내 껍데기)은 뺀다.
function Test-RealPythonw($p) { return ($p -and ($p -notmatch '\\WindowsApps\\') -and (Test-Path -LiteralPath $p)) }
function Find-Pythonw {
  $c = Get-Command pythonw -All -ErrorAction SilentlyContinue | ForEach-Object { $_.Source } | Where-Object { Test-RealPythonw $_ } | Select-Object -First 1
  if ($c) { return $c }
  try {
    $p = (& py -3 -c "import sys,os;print(os.path.join(os.path.dirname(sys.executable),'pythonw.exe'))" 2>$null | Select-Object -First 1)
    if (Test-RealPythonw $p) { return $p }
  } catch { }
  $glob = Get-ChildItem -Path (Join-Path $env:LOCALAPPDATA 'Programs\Python\Python3*\pythonw.exe') -ErrorAction SilentlyContinue | ForEach-Object { $_.FullName } | Where-Object { Test-RealPythonw $_ } | Select-Object -First 1
  return $glob
}
$pythonw = Find-Pythonw
if ($pythonw -and (Test-Path -LiteralPath $launcher)) {
  $target = $pythonw
  $argsDash = '"' + $launcher + '" "' + $node + '" "' + $scriptPath + '"'
  $argsMap = $argsDash + ' --map'
  Write-Output "검은 창 없는 방식(pythonw): $pythonw"
} else {
  $target = $node
  $argsDash = '"' + $scriptPath + '"'
  $argsMap = $argsDash + ' --map'
  Write-Output '파이썬이 없어 검은 창 방식 유지'
}

$dashPath = Join-Path $desktop '이해하면 쉬운영어 대시보드.lnk'
$dash = $shell.CreateShortcut($dashPath)
$dash.TargetPath = $target
$dash.Arguments = $argsDash
$dash.WorkingDirectory = $repo
$dash.WindowStyle = 7
$dash.IconLocation = "$env:SystemRoot\System32\shell32.dll,13"
$dash.Description = '대시보드 서버 켜기 + 자동 검사 + 열기 (연결 지도는 화면 위 버튼으로 오감)'
$dash.Save()
Write-Output "바탕화면 아이콘 만듦: $dashPath"

$mapPath = Join-Path $desktop '채널 연결 지도.lnk'
$map = $shell.CreateShortcut($mapPath)
$map.TargetPath = $target
$map.Arguments = $argsMap
$map.WorkingDirectory = $repo
$map.WindowStyle = 7
$map.IconLocation = "$env:SystemRoot\System32\shell32.dll,14"
$map.Description = '대시보드 서버 켜기 + 자동 검사 + 채널 연결 지도 바로 열기'
$map.Save()
Write-Output "바탕화면 아이콘 만듦: $mapPath"
