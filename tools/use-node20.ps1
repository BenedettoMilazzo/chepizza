# Prepend portable Node 20 to PATH for the current PowerShell session.
$nodeDir = Join-Path $PSScriptRoot "node-v20"
if (-not (Test-Path (Join-Path $nodeDir "node.exe"))) {
    Write-Error "Node 20 not found at $nodeDir"
    exit 1
}
$env:PATH = "$nodeDir;" + $env:PATH
Write-Host "Using Node: $(node -v) from $nodeDir"
