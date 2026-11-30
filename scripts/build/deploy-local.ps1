# Deploys dist\app to a local folder, starts it in the background and runs smoke checks.
# Data lives OUTSIDE the release folders ($DeployRoot\data\expenses.json) and is never copied over or deleted.
#
#   powershell -ExecutionPolicy Bypass -File scripts\build\deploy-local.ps1
#   powershell -ExecutionPolicy Bypass -File scripts\build\deploy-local.ps1 -Port 3001 -DeployRoot D:\et
#   powershell -ExecutionPolicy Bypass -File scripts\build\deploy-local.ps1 -Release 20260101-120000   # roll back
param(
  [string]$DeployRoot = "C:\expense-tracker-local",
  [int]$Port = 3000,
  [string]$Release = ""   # name of an existing folder under releases\ to start instead of deploying a new build
)

$ErrorActionPreference = "Stop"

$repoRoot    = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
$releasesDir = Join-Path $DeployRoot "releases"
$dataDir     = Join-Path $DeployRoot "data"
$runtimeDir  = Join-Path $DeployRoot "runtime"
$pidFile     = Join-Path $runtimeDir "app.pid"
$dataFile    = Join-Path $dataDir "expenses.json"

function Stop-App {
  if (-not (Test-Path -LiteralPath $pidFile)) { return }
  $text = Get-Content -LiteralPath $pidFile -ErrorAction SilentlyContinue | Select-Object -First 1
  $procId = 0
  if ([int]::TryParse("$text", [ref]$procId) -and $procId -gt 0) {
    $p = Get-Process -Id $procId -ErrorAction SilentlyContinue
    if ($p -and $p.ProcessName -eq "node") { Stop-Process -Id $procId -Force; Start-Sleep -Milliseconds 300 }
  }
  Remove-Item -LiteralPath $pidFile -Force -ErrorAction SilentlyContinue
}

function Test-Smoke([string]$base) {
  $page = Invoke-WebRequest -UseBasicParsing -Uri "$base/" -TimeoutSec 5
  if ($page.StatusCode -ne 200) { throw "GET / returned $($page.StatusCode)" }
  $list = Invoke-WebRequest -UseBasicParsing -Uri "$base/expenses" -TimeoutSec 5
  if ($list.StatusCode -ne 200) { throw "GET /expenses returned $($list.StatusCode)" }
  $json = $list.Content | ConvertFrom-Json
  if ($null -eq $json.PSObject.Properties["expenses"] -or $null -eq $json.PSObject.Properties["totalCents"]) {
    throw "GET /expenses did not return expenses and totalCents"
  }
}

New-Item -ItemType Directory -Force -Path $releasesDir, $dataDir, $runtimeDir | Out-Null

if ($Release -ne "") {
  $releaseDir = Join-Path $releasesDir $Release
  if (-not (Test-Path -LiteralPath (Join-Path $releaseDir "src\server.js"))) { throw "Release not found: $releaseDir" }
} else {
  $built = Join-Path $repoRoot "dist\app"
  if (-not (Test-Path -LiteralPath (Join-Path $built "src\server.js"))) { throw "No build found. Run: npm run build" }
  $releaseDir = Join-Path $releasesDir (Get-Date -Format "yyyyMMdd-HHmmss")
  Write-Host "Copying build to $releaseDir"
  Copy-Item -LiteralPath $built -Destination $releaseDir -Recurse
}

Stop-App

$env:PORT = "$Port"
$env:DATA_FILE = $dataFile
$log = Join-Path $runtimeDir "server.log"
Write-Host "Starting $releaseDir on port $Port (data: $dataFile)"
$proc = Start-Process -FilePath "node" -ArgumentList "src\server.js" -WorkingDirectory $releaseDir `
  -WindowStyle Hidden -PassThru -RedirectStandardOutput $log -RedirectStandardError (Join-Path $runtimeDir "server.err.log")
Set-Content -LiteralPath $pidFile -Value $proc.Id -Encoding ascii

$base = "http://127.0.0.1:$Port"
$deadline = (Get-Date).AddSeconds(15)
$failure = "server did not answer"
$ok = $false
while ((Get-Date) -lt $deadline) {
  try { Test-Smoke $base; $ok = $true; break } catch { $failure = $_.Exception.Message; Start-Sleep -Milliseconds 500 }
}

if (-not $ok) {
  Stop-App
  throw "Smoke check failed ($failure). See $runtimeDir\server.err.log. The data file was not touched."
}

Set-Content -LiteralPath (Join-Path $runtimeDir "current-release.txt") -Value (Split-Path $releaseDir -Leaf) -Encoding ascii
Write-Host "Smoke checks passed: GET / and GET /expenses"
Write-Host "Open $base  |  stop with scripts\build\stop-local.ps1 -DeployRoot `"$DeployRoot`""
