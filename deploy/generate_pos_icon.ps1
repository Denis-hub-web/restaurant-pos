# PowerShell script to generate a custom POS icon
# This creates a professional-looking icon for the desktop shortcut

Add-Type -AssemblyName System.Drawing

$projectRoot = Split-Path -Parent $PSScriptRoot
$logoPath = Join-Path $projectRoot 'public\logo.PNG'

if (Test-Path $logoPath) {
    $srcImage = [System.Drawing.Image]::FromFile($logoPath)

    $bitmap = New-Object System.Drawing.Bitmap(64, 64)
    $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
    $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $graphics.Clear([System.Drawing.Color]::Transparent)

    $scale = [Math]::Min(64.0 / $srcImage.Width, 64.0 / $srcImage.Height)
    $w = [int]([Math]::Round($srcImage.Width * $scale))
    $h = [int]([Math]::Round($srcImage.Height * $scale))
    $x = [int]([Math]::Floor((64 - $w) / 2))
    $y = [int]([Math]::Floor((64 - $h) / 2))
    $graphics.DrawImage($srcImage, $x, $y, $w, $h)

    $bitmap.Save("$PSScriptRoot\pos_icon.png", [System.Drawing.Imaging.ImageFormat]::Png)

    $icoBitmap = New-Object System.Drawing.Bitmap(32, 32)
    $icoGraphics = [System.Drawing.Graphics]::FromImage($icoBitmap)
    $icoGraphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
    $icoGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $icoGraphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
    $icoGraphics.Clear([System.Drawing.Color]::Transparent)
    $icoGraphics.DrawImage($bitmap, 0, 0, 32, 32)

    $icoBitmap.Save("$PSScriptRoot\pos_icon.ico", [System.Drawing.Imaging.ImageFormat]::Icon)

    $srcImage.Dispose()
    $graphics.Dispose()
    $icoGraphics.Dispose()
    $bitmap.Dispose()
    $icoBitmap.Dispose()
}
else {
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

    # Add shadow effect
    $shadowBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(50, 0, 0, 0))
    $graphics.FillRectangle($shadowBrush, 2, 2, 60, 60)

    # Draw the main background again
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

    # Save as PNG first
    $bitmap.Save("$PSScriptRoot\pos_icon.png", [System.Drawing.Imaging.ImageFormat]::Png)

    # Convert to ICO format using a simple method
    # Create a 32x32 version for the ICO
    $icoBitmap = New-Object System.Drawing.Bitmap(32, 32)
    $icoGraphics = [System.Drawing.Graphics]::FromImage($icoBitmap)
    $icoGraphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $icoGraphics.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAlias

    # Scale down the original image
    $icoGraphics.DrawImage($bitmap, 0, 0, 32, 32)

    # Save as ICO
    $icoBitmap.Save("$PSScriptRoot\pos_icon.ico", [System.Drawing.Imaging.ImageFormat]::Icon)

    # Clean up
    $graphics.Dispose()
    $icoGraphics.Dispose()
    $bitmap.Dispose()
    $icoBitmap.Dispose()
    $brush.Dispose()
    $shadowBrush.Dispose()
    $whiteBrush.Dispose()
    $font.Dispose()
    $pen.Dispose()
}

Write-Host "✅ POS icon generated successfully!"
Write-Host "📁 Files created:"
Write-Host "   - pos_icon.png (64x64)"
Write-Host "   - pos_icon.ico (32x32)"
Write-Host ""
Write-Host "The icon features:"
Write-Host "   - Professional gradient background"
Write-Host "   - Restaurant fork and knife symbol"
Write-Host "   - High-quality rendering"
Write-Host "   - Proper ICO format for Windows shortcuts"

