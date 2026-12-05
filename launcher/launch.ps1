$ErrorActionPreference = 'Stop'

$ProjectRoot = Split-Path -Parent $PSScriptRoot
$ServerEntry = Join-Path $ProjectRoot 'server\dist\index.js'
$WebDistIndex = Join-Path $ProjectRoot 'web\dist\index.html'
$HealthUrl = 'http://localhost:3001/api/health'
$AppUrl = 'http://localhost:3001'
$LogFile = Join-Path $ProjectRoot 'data\server.log'

# 1. Check if server is already running on port 3001
function Test-ServerReady {
  try {
    $res = Invoke-RestMethod -Uri $HealthUrl -TimeoutSec 2 -ErrorAction Stop
    return ($res.ok -eq $true)
  } catch {
    return $false
  }
}

if (-not (Test-ServerReady)) {
  # Build automatically if dist is missing
  if (-not (Test-Path $ServerEntry) -or -not (Test-Path $WebDistIndex)) {
    Push-Location $ProjectRoot
    try {
      & npm run build | Out-Null
    } finally {
      Pop-Location
    }
  }

  $dataDir = Join-Path $ProjectRoot 'data'
  if (-not (Test-Path $dataDir)) {
    New-Item -ItemType Directory -Path $dataDir -Force | Out-Null
  }

  # Launch Node server completely detached & hidden
  Start-Process -FilePath 'node' `
    -ArgumentList "`"$ServerEntry`"" `
    -WorkingDirectory $ProjectRoot `
    -WindowStyle Hidden `
    -RedirectStandardOutput $LogFile `
    -RedirectStandardError (Join-Path $ProjectRoot 'data\server-error.log')

  # Wait up to 8 seconds for server to become ready
  for ($i = 0; $i -lt 20; $i++) {
    Start-Sleep -Milliseconds 400
    if (Test-ServerReady) { break }
  }
}

# 2. Open in Brave App Mode (standalone desktop app window), fallback to Chrome/Edge/default browser
$browsers = @(
  'C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe',
  'C:\Program Files (x86)\BraveSoftware\Brave-Browser\Application\brave.exe',
  'C:\Program Files\Google\Chrome\Application\chrome.exe',
  'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
)

$foundBrowser = $null
foreach ($b in $browsers) {
  if (Test-Path $b) {
    $foundBrowser = $b
    break
  }
}

if ($foundBrowser) {
  Start-Process -FilePath $foundBrowser -ArgumentList "--app=$AppUrl"
} else {
  Start-Process $AppUrl
}
