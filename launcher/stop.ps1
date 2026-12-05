$ErrorActionPreference = 'SilentlyContinue'
$conns = Get-NetTCPConnection -LocalPort 3001 -State Listen
foreach ($c in $conns) {
  Stop-Process -Id $c.OwningProcess -Force
}
Write-Output 'Stopped Kotoba Studio server (port 3001).'
