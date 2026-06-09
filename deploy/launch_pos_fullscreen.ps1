# 404 Labs POS System - Full Screen Launcher
# PowerShell script for advanced Chrome control

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "404 Labs POS System - Full Screen Launcher" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Function to find Chrome installation
function Find-Chrome {
    $chromePaths = @(
        "C:\Program Files\Google\Chrome\Application\chrome.exe",
        "C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
        "${env:LOCALAPPDATA}\Google\Chrome\Application\chrome.exe"
    )
    
    foreach ($path in $chromePaths) {
        if (Test-Path $path) {
            return $path
        }
    }
    return $null
}

# Find Chrome
$chromePath = Find-Chrome
if (-not $chromePath) {
    Write-Host "ERROR: Google Chrome not found!" -ForegroundColor Red
    Write-Host "Please install Google Chrome first." -ForegroundColor Red
    Write-Host ""
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host "Chrome found at: $chromePath" -ForegroundColor Green
Write-Host ""

# Check if POS server is running
Write-Host "Checking if POS server is running..." -ForegroundColor Yellow
$serverRunning = Get-NetTCPConnection -LocalPort 3001 -ErrorAction SilentlyContinue

if (-not $serverRunning) {
    Write-Host "Starting POS server..." -ForegroundColor Yellow
    Start-Process -FilePath "cmd" -ArgumentList "/c", "cd /d `"$PSScriptRoot`" && npm run server" -WindowStyle Minimized
    Start-Sleep -Seconds 3
} else {
    Write-Host "POS server is already running." -ForegroundColor Green
}

Write-Host ""
Write-Host "Launching 404 Labs POS System in full-screen mode..." -ForegroundColor Cyan
Write-Host ""

# Chrome arguments for full-screen POS experience
$chromeArgs = @(
    "--kiosk",
    "--app=http://localhost:3000",
    "--disable-infobars",
    "--disable-session-crashed-bubble",
    "--disable-dev-shm-usage",
    "--disable-web-security",
    "--disable-features=TranslateUI",
    "--disable-ipc-flooding-protection",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-default-apps",
    "--disable-popup-blocking",
    "--disable-prompt-on-repost",
    "--disable-hang-monitor",
    "--disable-client-side-phishing-detection",
    "--disable-component-update",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
    "--disable-field-trial-config",
    "--disable-back-forward-cache",
    "--disable-features=TranslateUI,BlinkGenPropertyTrees",
    "--force-device-scale-factor=1",
    "--high-dpi-support=1",
    "--user-data-dir=$env:TEMP\POS_Chrome_Profile",
    "--start-maximized",
    "--window-size=1920,1080"
)

# Launch Chrome
try {
    Start-Process -FilePath $chromePath -ArgumentList $chromeArgs
    Write-Host "Chrome launched successfully in full-screen mode!" -ForegroundColor Green
    Write-Host ""
    Write-Host "To exit: Press Alt+F4 or Ctrl+Alt+Delete" -ForegroundColor Yellow
    Write-Host ""
} catch {
    Write-Host "ERROR: Failed to launch Chrome" -ForegroundColor Red
    Write-Host $_.Exception.Message -ForegroundColor Red
    Write-Host ""
    Read-Host "Press Enter to exit"
    exit 1
}
