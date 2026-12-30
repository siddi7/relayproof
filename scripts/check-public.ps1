param(
    [Parameter(Mandatory=$true)][string]$WebOrigin,
    [Parameter(Mandatory=$true)][string]$SupplierOrigin,
    [Parameter(Mandatory=$true)][string]$ComplianceOrigin,
    [switch]$ScriptedOnly
)
$ErrorActionPreference = "Stop"
$project = Split-Path -Parent $PSScriptRoot
Set-Location $project
$env:RELAYPROOF_WEB_ORIGIN = $WebOrigin
$env:RELAYPROOF_SUPPLIER_ORIGIN = $SupplierOrigin
$env:RELAYPROOF_LOGISTICS_ORIGIN = $ComplianceOrigin
if (Test-Path "C:/Program Files/Google/Chrome/Application/chrome.exe") {
    $env:CHROME_PATH = "C:/Program Files/Google/Chrome/Application/chrome.exe"
}
if ($ScriptedOnly) {
    npm.cmd run conformance:release -- --scripted-only
    exit $LASTEXITCODE
}
$keyPath = Join-Path $project ".local/conformance-openrouter.dpapi"
if (!(Test-Path -LiteralPath $keyPath)) {
    throw "Run scripts/set-conformance-key.ps1 interactively first."
}
try {
    $secure = (Get-Content -LiteralPath $keyPath -Raw).Trim() | ConvertTo-SecureString
    $env:CONFORMANCE_OPENROUTER_API_KEY = [System.Net.NetworkCredential]::new("", $secure).Password
    $env:RELAYPROOF_LIVE_APPROVED = "1"
    npm.cmd run conformance:release
    $result = $LASTEXITCODE
} finally {
    Remove-Item Env:CONFORMANCE_OPENROUTER_API_KEY -ErrorAction SilentlyContinue
    Remove-Item Env:RELAYPROOF_LIVE_APPROVED -ErrorAction SilentlyContinue
}
exit $result
