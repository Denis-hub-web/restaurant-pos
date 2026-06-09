# Download sqlite3 automatically
Write-Host "📥 Downloading sqlite3..." -ForegroundColor Yellow

# Create temp directory for download
$tempDir = "C:\temp\sqlite"
if (!(Test-Path $tempDir)) {
    New-Item -ItemType Directory -Path $tempDir -Force | Out-Null
}

# Download sqlite3 (Windows 64-bit)
$url = "https://www.sqlite.org/2024/sqlite-tools-win32-x86-3450300.zip"
$zipPath = "$tempDir\sqlite.zip"
$extractPath = "$tempDir\sqlite_extracted"

Write-Host "Downloading from: $url" -ForegroundColor Cyan
try {
    # Download using Invoke-WebRequest
    Invoke-WebRequest -Uri $url -OutFile $zipPath -UseBasicParsing
    Write-Host "Download completed!" -ForegroundColor Green
} catch {
    Write-Host "Download failed. Trying alternative method..." -ForegroundColor Yellow
    # Alternative: Use System.Net.WebClient
    $webClient = New-Object System.Net.WebClient
    $webClient.DownloadFile($url, $zipPath)
    $webClient.Dispose()
    Write-Host "Download completed!" -ForegroundColor Green
}

# Extract zip
Write-Host "Extracting..." -ForegroundColor Yellow
Expand-Archive -Path $zipPath -DestinationPath $extractPath -Force

# Find sqlite3.exe
$sqliteExe = Get-ChildItem -Path $extractPath -Name "sqlite3.exe" -Recurse | Select-Object -First 1

if ($sqliteExe) {
    $sourcePath = Join-Path $extractPath $sqliteExe
    $destPath = ".\sqlite3.exe"
    
    # Copy to current directory
    Copy-Item -Path $sourcePath -Destination $destPath -Force
    Write-Host "✅ sqlite3.exe copied to current directory!" -ForegroundColor Green
    
    # Clean up
    Remove-Item -Path $tempDir -Recurse -Force
    
    Write-Host "Now you can run: .\FIX_ALL_NOW.bat" -ForegroundColor Cyan
} else {
    Write-Host "❌ sqlite3.exe not found in extracted files" -ForegroundColor Red
}
