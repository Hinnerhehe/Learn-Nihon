$ErrorActionPreference = 'Stop'

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$VbsPath = Join-Path $PSScriptRoot 'launch-widget.vbs'
$IconPath = Join-Path $ProjectRoot 'widget\src-tauri\icons\icon.ico'

$wsh = New-Object -ComObject WScript.Shell
$desktop = [Environment]::GetFolderPath('Desktop')
$shortcutPath = Join-Path $desktop 'Kotoba Streak Widget.lnk'
$sc = $wsh.CreateShortcut($shortcutPath)
$sc.TargetPath = 'wscript.exe'
$sc.Arguments = "`"$VbsPath`""
$sc.WorkingDirectory = $ProjectRoot
if (Test-Path $IconPath) {
  $sc.IconLocation = "$IconPath,0"
}
$sc.Description = 'Mở widget lịch Streak trong suốt của Kotoba Studio'
$sc.Save()

Write-Output "Created shortcut: $shortcutPath"
