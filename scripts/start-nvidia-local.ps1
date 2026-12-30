param(
    [string]$SecretPath = (Join-Path ([Environment]::GetFolderPath("UserProfile")) ".config/nvidia/agent.env"),
    [switch]$StartPortableDatabase
)
$ErrorActionPreference = "Stop"
$project = Split-Path -Parent $PSScriptRoot
Set-Location $project
if (!(Test-Path -LiteralPath $SecretPath -PathType Leaf)) {
    throw "Create the NVIDIA secret file outside the repository and enter your key privately first."
}
$env:RELAYPROOF_ROUTER_PROFILE = "nvidia-nim"
$env:RELAYPROOF_WEB_ORIGIN = "http://127.0.0.1:4173"
$env:RELAYPROOF_SUPPLIER_ORIGIN = "http://localhost:4174"
$env:RELAYPROOF_LOGISTICS_ORIGIN = "http://localhost:4175"
# Generate the public artifacts before reading the credential.
Remove-Item Env:NVIDIA_API_KEY -ErrorAction SilentlyContinue
npm.cmd run agent:build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
$entries = @(Get-Content -LiteralPath $SecretPath | Where-Object { $_ -match "^\s*NVIDIA_API_KEY\s*=" })
if ($entries.Count -ne 1) { throw "The local secret file must contain exactly one NVIDIA_API_KEY entry." }
$secretValue = ($entries[0] -replace "^\s*NVIDIA_API_KEY\s*=\s*", "").Trim().Trim("'").Trim('"')
if ([string]::IsNullOrWhiteSpace($secretValue) -or $secretValue -match "YOUR_API_KEY|PLACEHOLDER|^<.*>$") {
    throw "A real local NVIDIA key is required."
}
try {
    $env:NVIDIA_API_KEY = $secretValue
    $env:RELAYPROOF_NVIDIA_RELAY_ENABLED = "1"
    $env:RELAYPROOF_NVIDIA_DAILY_LIMIT = "30"
    & (Join-Path $PSScriptRoot "start-local.ps1") -StartPortableDatabase:$StartPortableDatabase
} finally {
    Remove-Item Env:NVIDIA_API_KEY -ErrorAction SilentlyContinue
    Remove-Item Env:RELAYPROOF_NVIDIA_RELAY_ENABLED -ErrorAction SilentlyContinue
    $secretValue = $null
    $entries = $null
}
