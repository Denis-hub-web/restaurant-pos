# Simple PowerShell script to generate a custom POS icon
Add-Type -AssemblyName System.Drawing

# Create a 64x64 bitmap
$bitmap = New-Object System.Drawing.Bitmap(64, 64)
$graphics = [System.Drawing.Graphics]::FromImage($bitmap)

# Set high quality rendering
$graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$graphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAlias

# Create gradient background
$rect = New-Object System.Drawing.Rectangle(0, 0, 64, 64)
$brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect, 
    [System.Drawing.Color]::FromArgb(102, 126, 234), 
    [System.Drawing.Color]::FromArgb(118, 75, 162), 
    [System.Drawing.Drawing2D.LinearGradientMode]::Diagonal)

# Draw rounded rectangle background
$graphics.FillRectangle($brush, 0, 0, 64, 64)

# Create white brush for text
$whiteBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::White)

# Draw restaurant symbol (fork and knife)
$font = New-Object System.Drawing.Font("Arial", 24, [System.Drawing.FontStyle]::Bold)
$stringFormat = New-Object System.Drawing.StringFormat
$stringFormat.Alignment = [System.Drawing.StringAlignment]::Center
$stringFormat.LineAlignment = [System.Drawing.StringAlignment]::Center

# Draw the fork and knife symbol
$graphics.DrawString("🍽️", $font, $whiteBrush, 32, 32, $stringFormat)

# Add a subtle border
$pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(100, 255, 255, 255), 2)
$graphics.DrawRectangle($pen, 1, 1, 62, 62)

# Save as PNG
$bitmap.Save("$PSScriptRoot\pos_icon.png", [System.Drawing.Imaging.ImageFormat]::Png)

# Create a 32x32 version for better ICO compatibility
$icoBitmap = New-Object System.Drawing.Bitmap(32, 32)
$icoGraphics = [System.Drawing.Graphics]::FromImage($icoBitmap)
$icoGraphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$icoGraphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAlias

# Scale down the original image
$icoGraphics.DrawImage($bitmap, 0, 0, 32, 32)

# Save as PNG (we'll use this as the icon)
$icoBitmap.Save("$PSScriptRoot\pos_icon_32.png", [System.Drawing.Imaging.ImageFormat]::Png)

# Clean up
$graphics.Dispose()
$icoGraphics.Dispose()
$bitmap.Dispose()
$icoBitmap.Dispose()
$brush.Dispose()
$whiteBrush.Dispose()
$font.Dispose()
$pen.Dispose()

Write-Host "POS icon generated successfully!"
Write-Host "Files created:"
Write-Host "   - pos_icon.png (64x64)"
Write-Host "   - pos_icon_32.png (32x32)"
Write-Host ""
Write-Host "The icon features:"
Write-Host "   - Professional gradient background"
Write-Host "   - Restaurant fork and knife symbol"
Write-Host "   - High-quality rendering"

