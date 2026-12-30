# Run interactively under your own Windows account. The key is masked at entry
# and encrypted with Windows DPAPI; no plaintext credential is written to disk.
$ErrorActionPreference = "Stop"
$project = Split-Path -Parent $PSScriptRoot
$local = Join-Path $project ".local"
New-Item -ItemType Directory -Force $local | Out-Null
$key = Read-Host "Paste your scoped OpenRouter key" -AsSecureString
if ($key.Length -eq 0) { throw "A key is required." }
$key | ConvertFrom-SecureString | Set-Content -LiteralPath (Join-Path $local "conformance-openrouter.dpapi") -Encoding ASCII
Write-Output "Encrypted OpenRouter key saved locally."
