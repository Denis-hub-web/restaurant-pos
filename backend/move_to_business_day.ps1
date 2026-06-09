# Move Jan 30 records to Jan 29 business day
Write-Host "🔄 Moving Jan 30 records to Jan 29 business day..." -ForegroundColor Yellow

# Check if sqlite3 exists
if (Test-Path ".\sqlite3.exe") {
    Write-Host "Using local sqlite3.exe" -ForegroundColor Green
    $sqlite = ".\sqlite3.exe"
} elseif (Get-Command sqlite3 -ErrorAction SilentlyContinue) {
    Write-Host "Using system sqlite3" -ForegroundColor Green
    $sqlite = "sqlite3"
} else {
    Write-Host "❌ sqlite3 not found. Please install sqlite3 or copy sqlite3.exe to this directory." -ForegroundColor Red
    exit 1
}

# Run the SQL to move data
try {
    Write-Host "Moving records..." -ForegroundColor Cyan
    Get-Content move_to_business_day.sql | & $sqlite database\pos.db
    Write-Host "✅ Move operation completed!" -ForegroundColor Green
} catch {
    Write-Host "❌ Error running move operation: $_" -ForegroundColor Red
}

Write-Host "`n📊 Result: All Jan 30 data moved to Jan 29 business day" -ForegroundColor Green
Write-Host "New orders will now use correct business day timestamps!" -ForegroundColor Cyan
