# Run a command with portable Node 20 on PATH.
$root = Split-Path $PSScriptRoot -Parent
& (Join-Path $root "tools\use-node20.ps1")
if ($args.Count -eq 0) {
    Write-Host "Usage: .\run-with-node20.ps1 <command> [args...]"
    Write-Host "Example: .\run-with-node20.ps1 npm start"
    exit 0
}
& $args[0] $args[1..($args.Count - 1)]
