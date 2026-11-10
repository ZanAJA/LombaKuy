$ErrorActionPreference = 'Stop'

$root = $PSScriptRoot
$backend = Join-Path $root 'backend'
$frontend = Join-Path $root 'frontend'
$viteScript = Join-Path $frontend 'node_modules\vite\bin\vite.js'

if (-not (Test-Path -LiteralPath $viteScript)) {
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

if (-not (Test-Endpoint $apiUrl)) {
    # Local development can run without PostgreSQL when DATABASE_URL is unset.
    $originalDatabaseUrl = [Environment]::GetEnvironmentVariable('DATABASE_URL', 'Process')
    [Environment]::SetEnvironmentVariable('DATABASE_URL', '', 'Process')
    try {
        Start-Process -FilePath $go -ArgumentList @('run', '.') -WorkingDirectory $backend -WindowStyle Hidden `
            -RedirectStandardOutput $apiLog -RedirectStandardError $apiErrorLog | Out-Null
    } finally {
        [Environment]::SetEnvironmentVariable('DATABASE_URL', $originalDatabaseUrl, 'Process')
    }
}

if (-not (Test-Endpoint $webUrl)) {
    Start-Process -FilePath $node -ArgumentList @($viteScript, '--host', '127.0.0.1', '--port', '5173', '--strictPort') `
        -WorkingDirectory $frontend -WindowStyle Hidden `
        -RedirectStandardOutput $webLog -RedirectStandardError $webErrorLog | Out-Null
}

Start-Sleep -Seconds 2
$apiReady = Test-Endpoint $apiUrl
$webReady = Test-Endpoint $webUrl

if (-not $apiReady -or -not $webReady) {
    Write-Host "API log: $apiErrorLog"
    Write-Host "Frontend log: $webErrorLog"
    throw "Local startup incomplete. API ready: $apiReady; frontend ready: $webReady"
}

Write-Host "LombaKuy is ready: $webUrl"
Write-Host "API health: $apiUrl"
