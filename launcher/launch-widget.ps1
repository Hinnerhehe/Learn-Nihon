$ErrorActionPreference = 'Stop'

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$ReleaseExe = Join-Path $ProjectRoot 'widget\src-tauri\target\release\kotoba-streak-widget.exe'
$DebugExe = Join-Path $ProjectRoot 'widget\src-tauri\target\debug\kotoba-streak-widget.exe'

# Avoid launching duplicate widget instances
$existing = Get-Process -Name 'kotoba-streak-widget' -ErrorAction SilentlyContinue
if ($existing) {
  exit 0
}

$exePath = $null
if (Test-Path $ReleaseExe) {
  $exePath = $ReleaseExe
} elseif (Test-Path $DebugExe) {
  $exePath = $DebugExe
} else {
  # Ensure cargo is on PATH if newly installed
  $cargoBin = Join-Path $env:USERPROFILE '.cargo\bin'
  if (Test-Path $cargoBin) {
    $env:Path = "$cargoBin;$env:Path"
  }
  Push-Location $ProjectRoot
  try {
    & npm run build:widget
  } finally {
    Pop-Location
  }
  if (Test-Path $ReleaseExe) {
    $exePath = $ReleaseExe
  }
}

if ($exePath) {
  $env:KOTOBA_PROJECT_ROOT = $ProjectRoot
  Start-Process -FilePath $exePath -WorkingDirectory $ProjectRoot
}
