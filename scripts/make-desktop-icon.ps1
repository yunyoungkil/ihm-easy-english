# 바탕화면에 '이해하면 쉬운영어 대시보드' 아이콘을 만든다(2026-12-06 대표님 요청, PC마다 한 번: npm run desktop-icon).
# 아이콘을 누르면 scripts/open-dashboard.mjs 가 서버 켜기 -> 자동 검사 -> 대시보드 열기를 한다.
$ErrorActionPreference = 'Stop'
$repo = Split-Path -Parent $PSScriptRoot
$node = (Get-Command node).Source
$desktop = [Environment]::GetFolderPath('Desktop')
$linkPath = Join-Path $desktop '이해하면 쉬운영어 대시보드.lnk'
$shell = New-Object -ComObject WScript.Shell
$link = $shell.CreateShortcut($linkPath)
$link.TargetPath = $node
$link.Arguments = '"' + (Join-Path $repo 'scripts\open-dashboard.mjs') + '"'
$link.WorkingDirectory = $repo
$link.WindowStyle = 7
$link.IconLocation = "$env:SystemRoot\System32\shell32.dll,13"
$link.Description = '대시보드 서버 켜기 + 자동 검사 + 열기 (연결 지도는 화면 위 버튼으로 오감)'
$link.Save()
Write-Output "바탕화면 아이콘 만듦: $linkPath"
