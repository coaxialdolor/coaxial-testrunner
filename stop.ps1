# Stop script for Coaxial Test Runner (Windows PowerShell)

Write-Host "🧪 Coaxial Test Runner - Stopping..." -ForegroundColor Cyan
Write-Host "====================================" -ForegroundColor Cyan
Write-Host ""

# Find and kill processes on port 9324
$connections = Get-NetTCPConnection -LocalPort 9324 -ErrorAction SilentlyContinue
if ($connections) {
    Write-Host "Stopping server on port 9324..." -ForegroundColor Yellow
    $processes = $connections | Select-Object -ExpandProperty OwningProcess -Unique
    foreach ($pid in $processes) {
        try {
            Stop-Process -Id $pid -Force -ErrorAction SilentlyContinue
            Write-Host "  Stopped process $pid" -ForegroundColor Green
        } catch {
            Write-Host "  Warning: Could not stop process $pid" -ForegroundColor Yellow
        }
    }
    Start-Sleep -Seconds 1
    
    # Verify it's stopped
    $stillRunning = Get-NetTCPConnection -LocalPort 9324 -ErrorAction SilentlyContinue
    if (-not $stillRunning) {
        Write-Host "✅ Server stopped successfully" -ForegroundColor Green
    } else {
        Write-Host "⚠️  Warning: Port 9324 may still be in use" -ForegroundColor Yellow
    }
} else {
    Write-Host "ℹ️  No server found running on port 9324" -ForegroundColor Cyan
}

# Also kill any node processes running server.cjs
$serverProcesses = Get-Process -Name "node" -ErrorAction SilentlyContinue | Where-Object {
    $_.CommandLine -like "*server.cjs*"
}
if ($serverProcesses) {
    Write-Host "Stopping server processes..." -ForegroundColor Yellow
    foreach ($proc in $serverProcesses) {
        try {
            Stop-Process -Id $proc.Id -Force -ErrorAction SilentlyContinue
            Write-Host "  Stopped process $($proc.Id)" -ForegroundColor Green
        } catch {
            # Ignore errors
        }
    }
    Write-Host "✅ All server processes stopped" -ForegroundColor Green
}

Write-Host ""
Write-Host "Done!" -ForegroundColor Green

