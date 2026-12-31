[CmdletBinding()]
param([switch]$Rebuild, [switch]$UseInstalledPostgres, [switch]$LocalHttps, [switch]$Google)
$ErrorActionPreference = "Stop"
Set-Location -LiteralPath $PSScriptRoot
if (!(Test-Path -LiteralPath '.\PHASE05.txt') -or !(Test-Path -LiteralPath '.\api\LifeOS.Api.csproj')) {
    throw 'Incomplete Life OS folder. Extract the full ZIP before starting.'
}
$useHttps = $LocalHttps -or $Google
if ($useHttps -and $env:LifeOS__PublicUrl) { throw 'Use a fresh local terminal without LifeOS__PublicUrl.' }
$lifePort = if ($useHttps -or $env:LifeOS__PublicUrl) { 8443 } else { 5184 }
$lifeUrl = if ($useHttps) { 'https://localhost:8443' } elseif ($env:LifeOS__PublicUrl) { $env:LifeOS__PublicUrl } else { 'http://127.0.0.1:5184' }
$busy = Get-NetTCPConnection -LocalPort $lifePort -State Listen -ErrorAction SilentlyContinue
if ($busy) {
    $ownerIds = ($busy | Select-Object -ExpandProperty OwningProcess -Unique) -join ', '
    throw "Port $lifePort is already in use by PID $ownerIds. Stop the previous Life OS terminal with Ctrl+C, then retry. No process was stopped."
}
Write-Host 'Life OS Phase 16.7 beta - Interactive sanctuary'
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
Write-Host "Open $lifeUrl after the server starts. Press Ctrl+C here to stop."
# Load local Gmail only after the builds. Explicit server configuration takes priority.
$mailFile = $null
if ([Environment]::OSVersion.Platform -eq [PlatformID]::Win32NT -and
    !$env:LifeOS__PublicUrl -and !$env:Mail__LocalPickup -and !$env:Mail__Host -and
    !$env:Mail__Username -and !$env:Mail__Password -and !$env:Mail__From) {
    $mailFile = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'LifeOS\gmail.xml'
}
$previous = @{}
try {
    if ($useHttps) {
        $previous['LifeOS__LocalHttps'] = $env:LifeOS__LocalHttps
        $env:LifeOS__LocalHttps = 'true'
    }
    if ($Google -and !($env:Google__ClientId -and $env:Google__ClientSecret)) {
        $clientId = (Read-Host 'Google web client ID').Trim()
        if (!$clientId.EndsWith('.apps.googleusercontent.com')) { throw 'Enter the Google OAuth web client ID.' }
        $clientSecret = Read-Host 'Google OAuth client secret' -AsSecureString
        if (!$clientSecret.Length) { throw 'Missing Google OAuth client secret.' }
        $previous['Google__ClientId'] = $env:Google__ClientId
        $previous['Google__ClientSecret'] = $env:Google__ClientSecret
        $env:Google__ClientId = $clientId
        $env:Google__ClientSecret = [System.Net.NetworkCredential]::new('', $clientSecret).Password
        $clientSecret.Dispose()
    }
    if ($mailFile -and (Test-Path -LiteralPath $mailFile -PathType Leaf)) {
        $mailCredential = Import-Clixml -LiteralPath $mailFile
        if ($mailCredential -isnot [System.Management.Automation.PSCredential]) {
            throw 'Reconfigure mail with Set-LifeOSMail.ps1.'
        }
        $settings = @{
            Mail__Host = 'smtp.gmail.com'
            Mail__Port = '465'
            Mail__ImplicitTls = 'true'
            Mail__From = $mailCredential.UserName
            Mail__Username = $mailCredential.UserName
            Mail__Password = $mailCredential.GetNetworkCredential().Password
        }
        foreach ($key in $settings.Keys) {
            $previous[$key] = [Environment]::GetEnvironmentVariable($key)
            [Environment]::SetEnvironmentVariable($key, $settings[$key], 'Process')
        }
        $settings.Clear()
        Write-Host 'Using saved Gmail settings on port 465.'
    }
    Invoke-LifeTool 'dotnet' @('run','--no-build','--project','api/LifeOS.Api.csproj')
} finally {
    foreach ($key in $previous.Keys) {
        [Environment]::SetEnvironmentVariable($key, $previous[$key], 'Process')
    }
}
