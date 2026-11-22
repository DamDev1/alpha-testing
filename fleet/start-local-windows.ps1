param(
  [switch]$NoSeparateWindows
)

$ErrorActionPreference = 'Stop'
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$EnvLocalPath = Join-Path $RepoRoot '.env.local'

if (-not (Test-Path $EnvLocalPath)) {
  Write-Error "Missing .env.local at $EnvLocalPath. Create .env.local with MONGODB_URI, EXECUTION_MODE=fleet, SIGNAL_SERVER_URL, FLEET_ORCHESTRATOR_URL, and FLEET_API_KEY first."
  exit 1
}

# Read required keys from .env.local in memory without echoing any secrets to stdout
$EnvVars = @{}
Get-Content $EnvLocalPath | ForEach-Object {
  $line = $_.Trim()
  if ($line -and -not $line.StartsWith('#') -and $line.Contains('=')) {
    $idx = $line.IndexOf('=')
    $k = $line.Substring(0, $idx).Trim()
    $v = $line.Substring($idx + 1).Trim().Trim('"').Trim("'")
    $EnvVars[$k] = $v
  }
}

$MongoUri = $EnvVars['MONGODB_URI']
$FleetKey = $EnvVars['FLEET_API_KEY']
$WorkerKey = $EnvVars['WORKER_API_KEY']
$EffectiveKey = if ($FleetKey) { $FleetKey } elseif ($WorkerKey) { $WorkerKey } else { 'local-dev-fleet-secret' }
$AllowDemo = if ($EnvVars['ALLOW_DEMO_MT5']) { $EnvVars['ALLOW_DEMO_MT5'] } else { 'true' }

# Install Signal Server dependencies once if node_modules is missing
$SigDir = Join-Path $RepoRoot 'fleet\signal-server'
if (-not (Test-Path (Join-Path $SigDir 'node_modules'))) {
  Write-Host '[AlphaSync] Installing signal-server Node dependencies...'
  Push-Location $SigDir
  try {
    npm install --omit=dev
  } finally {
    Pop-Location
  }
}

$PythonExe = Join-Path $RepoRoot 'worker\.venv\Scripts\python.exe'
if (-not (Test-Path $PythonExe)) {
  $PythonExe = 'python'
}

$env:MONGODB_URI = $MongoUri
$env:FLEET_API_KEY = $EffectiveKey
if ($WorkerKey) { $env:WORKER_API_KEY = $WorkerKey }
$env:SIGNAL_SERVER_URL = 'http://127.0.0.1:8010'
$env:ALLOW_DEMO_MT5 = $AllowDemo

if ($NoSeparateWindows) {
  Write-Host '[AlphaSync] Starting credential verifier (8009), signal server (8010), and windows-local orchestrator (8011) in background jobs...'
  $p1 = Start-Process -FilePath $PythonExe -ArgumentList (Join-Path $RepoRoot 'worker\server.py') -WorkingDirectory $RepoRoot -PassThru
  $env:PORT = '8010'
  $p2 = Start-Process -FilePath 'node' -ArgumentList 'src/server.js' -WorkingDirectory $SigDir -PassThru
  $env:PORT = '8011'
  $env:FLEET_DRIVER = 'windows-local'
  $p3 = Start-Process -FilePath 'node' -ArgumentList 'src/server.js' -WorkingDirectory (Join-Path $RepoRoot 'fleet\orchestrator') -PassThru
  Write-Host "[AlphaSync] Started PIDs: worker=$($p1.Id), signal-server=$($p2.Id), orchestrator=$($p3.Id)"
  exit 0
}

Write-Host '[AlphaSync] Opening 3 local service windows (Credential Verifier :8009, Signal Server :8010, Windows MT5 Orchestrator :8011)...'

# Sensitive env vars (MONGODB_URI, FLEET_API_KEY) are inherited by child processes without appearing on command lines
Start-Process powershell -ArgumentList @(
  '-NoExit',
  '-Command',
  "Set-Location '$RepoRoot'; & '$PythonExe' worker\server.py"
)

Start-Process powershell -ArgumentList @(
  '-NoExit',
  '-Command',
  "Set-Location '$SigDir'; `$env:PORT='8010'; node src/server.js"
)

$OrchDir = Join-Path $RepoRoot 'fleet\orchestrator'
Start-Process powershell -ArgumentList @(
  '-NoExit',
  '-Command',
  "Set-Location '$OrchDir'; `$env:PORT='8011'; `$env:FLEET_DRIVER='windows-local'; node src/server.js"
)

Write-Host '[AlphaSync] All 3 fleet services launched! Run "npm run dev" in this terminal next.'
