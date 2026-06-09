$ErrorActionPreference = 'Continue'

$endpoints = @(
  @{ Name = 'REGULAR'; Url = $env:REGULAR_LOG_URL },
  @{ Name = 'KITCHEN'; Url = $env:KITCHEN_LOG_URL }
)

if ($env:PRINT_LOG_VIP_URL) {
  $endpoints += @{ Name = 'VIP'; Url = $env:PRINT_LOG_VIP_URL }
}

$last = @{}
$status = @{}

Write-Host ''
Write-Host 'Starting terminal log monitor...'
Write-Host 'Ctrl+C to stop.'
Write-Host ''

while ($true) {
  foreach ($ep in $endpoints) {
    $name = $ep.Name
    $url = $ep.Url

    if ([string]::IsNullOrWhiteSpace($url)) {
      continue
    }

    try {
      $resp = Invoke-WebRequest -UseBasicParsing -TimeoutSec 3 -Uri $url
      $txt = $resp.Content

      if ($status[$name] -ne 'ONLINE') {
        $status[$name] = 'ONLINE'
        Write-Host ("[$name] ONLINE: $url")
      }

      if ([string]::IsNullOrWhiteSpace($txt)) {
        continue
      }

      $lines = $txt -split "`n"
      if ($lines.Count -eq 0) {
        continue
      }

      $lastLine = $null
      if ($last.ContainsKey($name)) {
        $lastLine = $last[$name]
      }

      $start = 0
      if ($lastLine) {
        for ($i = $lines.Count - 1; $i -ge 0; $i--) {
          if ($lines[$i] -eq $lastLine) {
            $start = $i + 1
            break
          }
        }
      }

      for ($j = $start; $j -lt $lines.Count; $j++) {
        $ln = $lines[$j]
        if ([string]::IsNullOrWhiteSpace($ln)) {
          continue
        }
        Write-Host ("[$name] $ln")
      }

      $last[$name] = $lines[$lines.Count - 1]
    }
    catch {
      if ($status[$name] -ne 'OFFLINE') {
        $status[$name] = 'OFFLINE'
        Write-Host ("[$name] OFFLINE: $url")
        Write-Host ("[$name] " + $_.Exception.Message)
      }
    }
  }

  Start-Sleep -Seconds 1
}
