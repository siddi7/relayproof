# Run from the project root in Windows PowerShell.
param([switch]$StartPortableDatabase)
$ErrorActionPreference = "Stop"
$project = Split-Path -Parent $PSScriptRoot
Set-Location $project
if (!(Test-Path "node_modules/tsx")) { npm.cmd ci }
if (!(Test-Path "upstream/agentic-web")) { npm.cmd run agent:build }
if ($StartPortableDatabase) {
    $postgres = Join-Path $project ".local/package/native/bin/postgres.exe"
    $data = Join-Path $project ".local/pgdata"
    if (!(Test-Path $postgres) -or !(Test-Path $data)) {
        throw "The initialized portable database is unavailable. Start PostgreSQL using docker compose up -d postgres."
    }
    $ready = Test-NetConnection -ComputerName 127.0.0.1 -Port 54329 -InformationLevel Quiet -WarningAction SilentlyContinue
    if (!$ready) {
        Start-Process -FilePath $postgres -ArgumentList @("-D", ('"' + $data + '"'), "-p", "54329", "-h", "127.0.0.1") -WindowStyle Hidden -RedirectStandardOutput (Join-Path $project ".local/pg-stdout.log") -RedirectStandardError (Join-Path $project ".local/pg-stderr.log")
        Start-Sleep -Seconds 3
    }
}
New-Item -ItemType Directory -Force ".local" | Out-Null
if (!(Test-Path ".local/token")) {
    node -e "require('fs').writeFileSync('.local/token',require('crypto').randomBytes(32).toString('hex'))"
}
if (!(Test-Path ".local/runner-token")) {
    node -e "require('fs').writeFileSync('.local/runner-token',require('crypto').randomBytes(32).toString('hex'))"
}
$env:RELAYPROOF_TOKEN = Get-Content ".local/token" -Raw
$env:RELAYPROOF_RUNNER_TOKEN = Get-Content ".local/runner-token" -Raw
npm.cmd run dev
