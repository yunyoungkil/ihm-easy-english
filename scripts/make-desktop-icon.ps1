# 바탕화면에 '이해하면 쉬운영어 대시보드' 및 '채널 연결 지도' 아이콘을 만든다(PC마다 한 번: npm run desktop-icon).
# 두 아이콘 모두 숨김 스크립트 엔진을 거치지 않고 node.exe로 scripts/open-dashboard.mjs를 직접 실행한다(2026-12-08 안랩 오탐 차단 수리).
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$node = (Get-Command node).Source
$desktop = [Environment]::GetFolderPath('Desktop')
$shell = New-Object -ComObject WScript.Shell
$scriptPath = Join-Path $repo 'scripts\open-dashboard.mjs'

$dashPath = Join-Path $desktop '이해하면 쉬운영어 대시보드.lnk'
$dash = $shell.CreateShortcut($dashPath)
$dash.TargetPath = $node
$dash.Arguments = '"' + $scriptPath + '"'
$dash.WorkingDirectory = $repo
$dash.WindowStyle = 7
$dash.IconLocation = "$env:SystemRoot\System32\shell32.dll,13"
$dash.Description = '대시보드 서버 켜기 + 자동 검사 + 열기 (연결 지도는 화면 위 버튼으로 오감)'
$dash.Save()
Write-Output "바탕화면 아이콘 만듦: $dashPath"

$mapPath = Join-Path $desktop '채널 연결 지도.lnk'
$map = $shell.CreateShortcut($mapPath)
$map.TargetPath = $node
$map.Arguments = '"' + $scriptPath + '" --map'
$map.WorkingDirectory = $repo
$map.WindowStyle = 7
$map.IconLocation = "$env:SystemRoot\System32\shell32.dll,14"
$map.Description = '대시보드 서버 켜기 + 자동 검사 + 채널 연결 지도 바로 열기'
$map.Save()
Write-Output "바탕화면 아이콘 만듦: $mapPath"
