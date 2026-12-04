$ErrorActionPreference = 'Stop'

$root = $PSScriptRoot
$backend = Join-Path $root 'backend'
$frontend = Join-Path $root 'frontend'
$viteScript = Join-Path $frontend 'node_modules\vite\bin\vite.js'

if (-not (Test-Path -LiteralPath $viteScript)) {
    throw 'Frontend dependencies are missing. Run "npm install" in the frontend folder first.'
}

$node = (Get-Command node.exe -ErrorAction Stop).Source
$go = (Get-Command go.exe -ErrorAction SilentlyContinue).Source
if (-not $go) {
    $go = Join-Path $root '.tools\go\bin\go.exe'
    if (-not (Test-Path -LiteralPath $go)) {
        throw 'Go is missing. Install Go 1.23 or newer to start the API.'
    }
}
$apiUrl = 'http://127.0.0.1:8080/api/health'
$webUrl = 'http://127.0.0.1:5173/'
$apiLog = Join-Path $env:TEMP 'lombakuy-api-local.log'
$apiErrorLog = Join-Path $env:TEMP 'lombakuy-api-local-error.log'
$webLog = Join-Path $env:TEMP 'lombakuy-vite-local.log'
$webErrorLog = Join-Path $env:TEMP 'lombakuy-vite-local-error.log'

function Test-Endpoint($url) {
    try {
        return (Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 3).StatusCode -eq 200
    } catch {
        return $false
    }
}

# Reads only the host and port of DATABASE_URL from backend/.env; the value is never printed.
function Get-DatabaseEndpoint {
    $envFile = Join-Path $backend '.env'
    $url = [Environment]::GetEnvironmentVariable('DATABASE_URL', 'Process')
    if (-not $url -and (Test-Path -LiteralPath $envFile)) {
        $line = Select-String -LiteralPath $envFile -Pattern '^\s*DATABASE_URL\s*=\s*(.+)$' | Select-Object -First 1
        if ($line) { $url = $line.Matches[0].Groups[1].Value.Trim().Trim('"', "'") }
    }
    if (-not $url) { return $null }
    try {
        $uri = [Uri]$url
        $port = if ($uri.Port -gt 0) { $uri.Port } else { 5432 }
        return @{ Host = $uri.Host; Port = $port }
    } catch {
        return $null
    }
}

function Test-Tcp($hostName, $port) {
    $client = New-Object Net.Sockets.TcpClient
    try {
        $attempt = $client.BeginConnect($hostName, $port, $null, $null)
        return $attempt.AsyncWaitHandle.WaitOne(1500) -and $client.Connected
    } catch {
        return $false
    } finally {
        $client.Close()
    }
}

if (-not (Test-Endpoint $apiUrl)) {
    # Use PostgreSQL when it is configured and reachable. Otherwise fall back to the development
    # file store explicitly: on Windows an empty DATABASE_URL is deleted rather than blanked, so
    # the API would still read it from backend/.env and exit when the database is down.
    $database = Get-DatabaseEndpoint
    $useLocal = $true
    if ($database -and (Test-Tcp $database.Host $database.Port)) {
        $useLocal = $false
        Write-Host "Using PostgreSQL at $($database.Host):$($database.Port)."
    } elseif ($database) {
        Write-Warning "PostgreSQL at $($database.Host):$($database.Port) is not reachable; using the local development file store (backend/data/workspace.json). Data saved now will NOT be in PostgreSQL. Start it with: docker compose --env-file backend/.env up -d postgres"
    }
    $previousStorage = [Environment]::GetEnvironmentVariable('LOMBAKUY_STORAGE', 'Process')
    if ($useLocal) {
        [Environment]::SetEnvironmentVariable('LOMBAKUY_STORAGE', 'local', 'Process')
    }
    try {
        $apiProcess = Start-Process -FilePath $go -ArgumentList @('run', '.') -WorkingDirectory $backend -WindowStyle Hidden `
            -RedirectStandardOutput $apiLog -RedirectStandardError $apiErrorLog -PassThru
    } finally {
        [Environment]::SetEnvironmentVariable('LOMBAKUY_STORAGE', $previousStorage, 'Process')
    }
}

if (-not (Test-Endpoint $webUrl)) {
    Start-Process -FilePath $node -ArgumentList @($viteScript, '--host', '127.0.0.1', '--port', '5173', '--strictPort') `
        -WorkingDirectory $frontend -WindowStyle Hidden `
        -RedirectStandardOutput $webLog -RedirectStandardError $webErrorLog | Out-Null
}

# `go run` compiles first, which can take a minute on a cold cache.
$deadline = (Get-Date).AddSeconds(120)
do {
    Start-Sleep -Seconds 2
    $apiReady = Test-Endpoint $apiUrl
    $webReady = Test-Endpoint $webUrl
    $apiExited = $apiProcess -and $apiProcess.HasExited
} until (($apiReady -and $webReady) -or $apiExited -or (Get-Date) -gt $deadline)

if (-not $apiReady -or -not $webReady) {
    Write-Host "API log: $apiErrorLog"
    Write-Host "Frontend log: $webErrorLog"
    throw "Local startup incomplete. API ready: $apiReady; frontend ready: $webReady"
}

$storage = (Invoke-RestMethod -Uri $apiUrl -TimeoutSec 3).storage
Write-Host "Kompekan is ready: $webUrl"
Write-Host "API health: $apiUrl (storage: $storage)"
