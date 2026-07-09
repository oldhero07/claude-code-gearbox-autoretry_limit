# Clear the terminal for a clean start
Clear-Host

# ==============================================================================
# 1. SETUP ENVIRONMENT AND CLEAN UP PREVIOUS PROCESSES
# ==============================================================================
# Set window title so it can be identified by the key injector
$Host.UI.RawUI.WindowTitle = "Claude-Gearbox"
Write-Host -NoNewline "$([char]27)]0;Claude-Gearbox$([char]7)"

# Clean up any existing duplicate scraper events
Unregister-Event -SourceIdentifier "ConsoleBufferScraper" -ErrorAction SilentlyContinue

# Clean up any leftover Node dashboard servers from crash exits
Get-CimInstance Win32_Process -Filter "Name = 'node.exe' AND CommandLine LIKE '%cc-dashboard.js%'" -ErrorAction SilentlyContinue | ForEach-Object {
    Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
}

# Remove legacy cache files
Remove-Item -Path ".console-buffer.txt", ".console-buffer.tmp" -ErrorAction SilentlyContinue

# ==============================================================================
# 2. PRINT GORGEOUS TERMINAL BANNER
# ==============================================================================
Write-Host "==================================================================" -ForegroundColor Yellow
Write-Host "   ⚙️  CLAUDE CODE GEARBOX & AUTO-RETRY IS READY ON WINDOWS        " -ForegroundColor Cyan -Bold
Write-Host "==================================================================" -ForegroundColor Yellow
Write-Host "[Local Title]: Claude-Gearbox" -ForegroundColor DarkGray
Write-Host "[Local Port] : 8899" -ForegroundColor DarkGray
Write-Host "[Auto-Retry] : Ready to monitor and auto-resume rate limits" -ForegroundColor DarkGray
Write-Host "==================================================================" -ForegroundColor Yellow
Write-Host ""

# ==============================================================================
# 3. LAUNCH BACKGROUND DASHBOARD SERVER
# ==============================================================================
Write-Host "🚀 Booting Gearbox Dashboard..." -ForegroundColor DarkYellow
$ServerProcess = Start-Process node -ArgumentList "cc-dashboard.js" -NoNewWindow -PassThru

# Wait briefly for the server to bind to the port
Start-Sleep -Seconds 1.5

Write-Host "🌐 Gearbox Control Panel is active at: http://localhost:8899" -ForegroundColor Green -Bold
Write-Host "==================================================================" -ForegroundColor Yellow
Write-Host ""

# ==============================================================================
# 4. START THE BACKGROUND CONSOLE BUFFER SCRAPER
# ==============================================================================
$Timer = New-Object System.Timers.Timer
$Timer.Interval = 2000
$Timer.AutoReset = $true

$Action = {
    try {
        $size = $Host.UI.RawUI.BufferSize
        $cursorY = $Host.UI.RawUI.CursorPosition.Y
        
        # Capture the last 40 lines above the current cursor position
        $startY = [Math]::Max(0, $cursorY - 40)
        $rect = New-Object System.Management.Automation.Host.Rectangle(0, $startY, ($size.Width - 1), $cursorY)
        $buffer = $Host.UI.RawUI.GetBufferContents($rect)
        
        $height = $cursorY - $startY + 1
        $lines = for ($y = 0; $y -lt $height; $y++) {
            $row = ""
            for ($x = 0; $x -lt $size.Width; $x++) {
                $row += $buffer[$y, $x].Character
            }
            $row.TrimEnd()
        }
        
        # Write to a temp file and rename atomically to avoid lock clashes
        $tempPath = ".console-buffer.tmp"
        $finalPath = ".console-buffer.txt"
        $lines | Out-File -FilePath $tempPath -Encoding utf8 -Force
        if (Test-Path $tempPath) {
            Move-Item -Path $tempPath -Destination $finalPath -Force -ErrorAction SilentlyContinue
        }
    } catch {
        # Catch silently to keep user CLI uninterrupted
    }
}

Register-ObjectEvent -InputObject $Timer -EventName Elapsed -Action $Action -SourceIdentifier "ConsoleBufferScraper" | Out-Null
$Timer.Start()

# ==============================================================================
# 5. EXECUTE CLAUDE CODE INTERACTIVELY
# ==============================================================================
# Splat any arguments passed to the script directly to Claude Code
npx @anthropic-ai/claude-code -n "Claude-Gearbox" @args

# ==============================================================================
# 6. TEARDOWN AND CLEANUP ON EXIT
# ==============================================================================
Write-Host "`nCleaning up background processes..." -ForegroundColor DarkGray
$Timer.Stop()
Unregister-Event -SourceIdentifier "ConsoleBufferScraper" -ErrorAction SilentlyContinue

# Terminate dashboard server
if ($ServerProcess) {
    Stop-Process -Id $ServerProcess.Id -Force -ErrorAction SilentlyContinue
}

# Delete cache files
Remove-Item -Path ".console-buffer.txt", ".console-buffer.tmp" -ErrorAction SilentlyContinue
Write-Host "Teardown complete. Goodbye!" -ForegroundColor Cyan
