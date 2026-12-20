[CmdletBinding()]
param([switch]$Rebuild, [switch]$UseInstalledPostgres)
$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot
if (!(Test-Path -LiteralPath '.\PHASE05.txt') -or !(Test-Path -LiteralPath '.\api\LifeOS.Api.csproj')) {
    throw 'Incomplete Phase 05 folder. Extract the full ZIP before starting.'
}
$busy = Get-NetTCPConnection -LocalPort 5184 -State Listen -ErrorAction SilentlyContinue
if ($busy) {
    $ownerIds = ($busy | Select-Object -ExpandProperty OwningProcess -Unique) -join ', '
    throw "Port 5184 is already in use by PID $ownerIds. Stop the previous Life OS terminal with Ctrl+C, then retry. No process was stopped."
}
Write-Host 'Life OS Phase 05 - Interactive scheduling'
function Invoke-LifeTool {
    param([string]$Program, [string[]]$Arguments)
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program failed (exit $LASTEXITCODE)." }
}
if (-not (Get-Command dotnet -ErrorAction SilentlyContinue)) { throw "Install .NET 10 SDK, then reopen this launcher." }
if (-not ((dotnet --list-sdks) -match '^10\.')) { throw "Please install the .NET 10 SDK." }
if ($UseInstalledPostgres) {
    $port = Read-Host 'PostgreSQL port (press Enter for 5432)'
    if (!$port) { $port = 5432 }
    $user = Read-Host 'PostgreSQL user (press Enter for postgres)'
    if (!$user) { $user = 'postgres' }
    $secure = Read-Host 'Password for your local PostgreSQL user' -AsSecureString
    $pass = [System.Net.NetworkCredential]::new('', $secure).Password
    $env:ConnectionStrings__LifeOS = 'Host=127.0.0.1;Port=' + [int]$port + ';Database=lifeos;Username="' + $user.Replace('"','""') + '";Password="' + $pass.Replace('"','""') + '"'
    $pass = $null
}
if (!$env:ConnectionStrings__LifeOS) {
    if (!(Get-Command docker -ErrorAction SilentlyContinue)) {
        throw 'Start Docker Desktop or create the lifeos database in PostgreSQL and run Start-Installed-Postgres.cmd.'
    }
    if (!(Test-Path .env)) {
        $parent = Split-Path -Parent $PSScriptRoot
        $oldEnv = Join-Path $parent 'LifeOS-Phase04\.env'
        if (!(Test-Path -LiteralPath $oldEnv)) { $oldEnv = Join-Path $parent 'LifeOS-Phase03\.env' }
        if (!(Test-Path -LiteralPath $oldEnv)) { $oldEnv = Join-Path $parent 'LifeOS-Phase02\.env' }
        if (Test-Path -LiteralPath $oldEnv) {
            $line = (Get-Content -LiteralPath $oldEnv -Raw).Trim()
            if ($line -notmatch '^LIFEOS_PASSWORD=[a-fA-F0-9]{64}$') {
                throw 'Unexpected earlier .env format. Check your local database configuration.'
            }
            Set-Content -Path .env -Value $line -Encoding ASCII
            Write-Host 'Reusing the existing Docker database.'
        } else {
            $volumes = docker volume ls --format '{{.Name}}'
            if ($LASTEXITCODE -ne 0) { throw 'Start Docker Desktop and try again.' }
            if ($volumes -contains 'lifeos-phase02_lifeos_data') {
                throw 'Found the existing volume. Copy the .env file from your previous project folder next to Start.ps1 first.'
            }
        }
    }
    if (!(Test-Path .env)) {
        $secret = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
        Set-Content -Path .env -Value "LIFEOS_PASSWORD=$secret" -Encoding ASCII
    }
    $env:LIFEOS_PASSWORD = (Get-Content .env -Raw).Trim().Substring('LIFEOS_PASSWORD='.Length)
    Invoke-LifeTool 'docker' @('compose','up','-d','--wait','db')
    $env:ConnectionStrings__LifeOS = "Host=127.0.0.1;Port=55432;Database=lifeos;Username=lifeos;Password=$env:LIFEOS_PASSWORD"
}
if ($Rebuild -or !(Test-Path 'api/wwwroot/index.html')) {
    Push-Location web
    try {
        Invoke-LifeTool 'npm.cmd' @('ci')
        Invoke-LifeTool 'npm.cmd' @('test')
        Invoke-LifeTool 'npm.cmd' @('run','build')
    } finally { Pop-Location }
}
Invoke-LifeTool 'dotnet' @('build','api/LifeOS.Api.csproj')
Write-Host 'Open http://127.0.0.1:5184 after the server starts. Press Ctrl+C here to stop.'
Invoke-LifeTool 'dotnet' @('run','--no-build','--project','api/LifeOS.Api.csproj')
