# Fix database path issues in route files
Write-Host "🔧 Fixing database path issues..." -ForegroundColor Yellow

# Get all JS files in routes directory
$routesPath = ".\routes"
if (Test-Path $routesPath) {
    $files = Get-ChildItem -Path $routesPath -Filter "*.js"
    
    foreach ($file in $files) {
        $content = Get-Content $file.FullName -Raw
        
        # Replace incorrect database path
        if ($content -match "require\('\.\./database/database'\)") {
            $content = $content -replace "require\('\.\./database/database'\)", "require('../database/db')"
            Set-Content $file.FullName $content -NoNewline
            Write-Host "Fixed: $($file.Name)" -ForegroundColor Green
        }
    }
    
    Write-Host "✅ Database path fixes complete!" -ForegroundColor Green
} else {
    Write-Host "❌ Routes directory not found" -ForegroundColor Red
}
