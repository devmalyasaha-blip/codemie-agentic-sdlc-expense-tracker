# Stops the app started by deploy-local.ps1. Leaves releases and data in place.
param(
  [string]$DeployRoot = "C:\expense-tracker-local"
)

$ErrorActionPreference = "Stop"
$pidFile = Join-Path $DeployRoot "runtime\app.pid"

if (-not (Test-Path -LiteralPath $pidFile)) { Write-Host "Nothing to stop (no PID file)."; exit 0 }

$text = Get-Content -LiteralPath $pidFile -ErrorAction SilentlyContinue | Select-Object -First 1
$procId = 0
if ([int]::TryParse("$text", [ref]$procId) -and $procId -gt 0) {
  $p = Get-Process -Id $procId -ErrorAction SilentlyContinue
  if ($p -and $p.ProcessName -eq "node") {
    Stop-Process -Id $procId -Force
    Write-Host "Stopped process $procId."
  } else {
    Write-Host "Process $procId is not running."
  }
}
Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
