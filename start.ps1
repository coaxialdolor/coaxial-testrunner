# Start script for Coaxial Test Runner (Windows PowerShell)

$ErrorActionPreference = "Continue"

Set-Location $PSScriptRoot

Write-Host "🧪 Coaxial Test Runner - Starting..." -ForegroundColor Cyan
Write-Host "====================================" -ForegroundColor Cyan
Write-Host ""

# Check if dependencies are installed
if (-not (Test-Path "node_modules")) {
    Write-Host "⚠️  Dependencies not found. Running install..." -ForegroundColor Yellow
    & "$PSScriptRoot\install.ps1"
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ Installation failed. Cannot start." -ForegroundColor Red
        exit 1
    }
}

# Clear port 9324 if needed
Write-Host "Checking port 9324..." -ForegroundColor Yellow
$portInUse = Get-NetTCPConnection -LocalPort 9324 -ErrorAction SilentlyContinue
if ($portInUse) {
    Write-Host "⚠️  Port 9324 is in use. Clearing..." -ForegroundColor Yellow
    $processes = Get-NetTCPConnection -LocalPort 9324 -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -Unique
    foreach ($pid in $processes) {
        try {
            Stop-Process -Id $pid -Force -ErrorAction SilentlyContinue
        } catch {
            # Ignore errors
        }
    }
    Start-Sleep -Seconds 1
    Write-Host "✓ Port cleared" -ForegroundColor Green
} else {
    Write-Host "✓ Port 9324 is available" -ForegroundColor Green
}

# Create testreports directory if it doesn't exist
$reportsDir = Join-Path $PSScriptRoot "testreports"
if (-not (Test-Path $reportsDir)) {
    New-Item -ItemType Directory -Path $reportsDir | Out-Null
    Write-Host "✓ Created testreports directory" -ForegroundColor Green
}

Write-Host ""
Write-Host "Starting server..." -ForegroundColor Yellow
Write-Host "Server will be available at http://localhost:9324" -ForegroundColor Cyan
Write-Host "Browser will open automatically..." -ForegroundColor Cyan
Write-Host ""
Write-Host "Press Ctrl+C to stop the server" -ForegroundColor Yellow
Write-Host ""

# Start the server
node server.cjs

