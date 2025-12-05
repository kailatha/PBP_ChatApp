# Kill Metro helper
# Usage: Run this script from PowerShell:
#   .\scripts\kill-metro.ps1
# It will list processes listening on ports 8081 and 8088 and ask for confirmation before stopping them.

$ports = @(8081, 8088)
$allPids = @()

foreach ($port in $ports) {
    Write-Host "\nChecking port $port..." -ForegroundColor Cyan
    try {
        $entries = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
    } catch {
        Write-Warning "Get-NetTCPConnection failed (older PowerShell). Falling back to netstat output."
        $net = netstat -ano | findstr ":$port"
        if ($net) { Write-Host $net }
        continue
    }

    if (-not $entries) {
        Write-Host "No listener found on port $port." -ForegroundColor Green
        continue
    }

    $pids = $entries | Select-Object -ExpandProperty OwningProcess -Unique
    $allPids += $pids
    Write-Host "Found PIDs listening on port $port: $($pids -join ', ')" -ForegroundColor Yellow
    try {
        Get-Process -Id $pids | Format-Table Id, ProcessName, Path -AutoSize
    } catch {
        # ignore if process details not available
        Write-Host "(Could not enumerate details for some PIDs)"
    }
}

if (-not $allPids) {
    Write-Host "\nNo Metro/node processes found on ports checked." -ForegroundColor Green
    exit 0
}

$unique = $allPids | Sort-Object -Unique
Write-Host "\nProcesses to stop: $($unique -join ', ')" -ForegroundColor Magenta
$confirm = Read-Host "Stop these processes? Type 'yes' to confirm"
if ($confirm -ne 'yes') {
    Write-Host "Aborted. No processes were stopped." -ForegroundColor Yellow
    exit 0
}

foreach ($pid in $unique) {
    try {
        Stop-Process -Id $pid -Force -ErrorAction Stop
        Write-Host "Stopped PID $pid" -ForegroundColor Green
    } catch {
        Write-Warning "Failed to stop PID $pid: $_"
    }
}

Write-Host "Done." -ForegroundColor Cyan

# Offer to kill all node processes as last resort
$killAll = Read-Host "If issues persist, type 'killnode' to kill all node processes (dangerous). Otherwise press Enter"
if ($killAll -eq 'killnode') {
    $nodes = Get-Process node -ErrorAction SilentlyContinue
    if ($nodes) {
        $p = $nodes | Select-Object -ExpandProperty Id
        Write-Host "Killing node PIDs: $($p -join ', ')" -ForegroundColor Red
        $p | ForEach-Object { Stop-Process -Id $_ -Force }
        Write-Host "All node processes killed." -ForegroundColor Red
    } else {
        Write-Host "No node processes found." -ForegroundColor Green
    }
}
