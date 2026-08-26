$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$outDir = [System.IO.Path]::GetDirectoryName($PSScriptRoot)
$outFile = Join-Path $outDir 'icon.ico'

function New-BaseBitmap {
    $size = 512
    $bmp = New-Object System.Drawing.Bitmap($size, $size)
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
    $g.Clear([System.Drawing.Color]::Transparent)

    $rect = New-Object System.Drawing.Rectangle(24, 24, 464, 464)
    $path = New-Object System.Drawing.Drawing2D.GraphicsPath
    $radius = 96
    $d = $radius * 2
    $path.AddArc($rect.X, $rect.Y, $d, $d, 180, 90)
    $path.AddArc($rect.Right - $d, $rect.Y, $d, $d, 270, 90)
    $path.AddArc($rect.Right - $d, $rect.Bottom - $d, $d, $d, 0, 90)
    $path.AddArc($rect.X, $rect.Bottom - $d, $d, $d, 90, 90)
    $path.CloseFigure()

    $brush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
        $rect,
        [System.Drawing.Color]::FromArgb(255, 102, 126, 234),
        [System.Drawing.Color]::FromArgb(255, 118, 75, 162),
        45)
    $g.FillPath($brush, $path)

    $clockRect = New-Object System.Drawing.Rectangle(116, 116, 280, 280)
    $g.FillEllipse([System.Drawing.Brushes]::White, $clockRect)

    $pen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 45, 55, 72), 20)
    $g.DrawEllipse($pen, $clockRect)

    $penM = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 118, 75, 162), 26)
    $penM.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $penM.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $g.DrawLine($penM, 256, 256, 256, 160)

    $penH = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 102, 126, 234), 26)
    $penH.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
    $penH.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
    $g.DrawLine($penH, 256, 256, 344, 190)

    $g.Dispose()
    return $bmp
}

function Add-PngEntry {
    param($offsetRef, $bmp, $size)
    $resized = New-Object System.Drawing.Bitmap($bmp, $size, $size)
    $ms = New-Object System.IO.MemoryStream
    $resized.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
    $png = $ms.ToArray()
    $ms.Dispose()
    $resized.Dispose()

    $w = if ($size -ge 256) { 0 } else { $size }
    $h = if ($size -ge 256) { 0 } else { $size }
    $entry = New-Object byte[] 16
    $entry[0] = $w
    $entry[1] = $h
    $entry[2] = 0
    $entry[3] = 0
    [System.BitConverter]::GetBytes([uint16]1).CopyTo($entry, 4)
    [System.BitConverter]::GetBytes([uint16]32).CopyTo($entry, 6)
    [System.BitConverter]::GetBytes([uint32]$png.Length).CopyTo($entry, 8)
    [System.BitConverter]::GetBytes([uint32]$offsetRef.Value).CopyTo($entry, 12)
    $offsetRef.Value += $png.Length

    $script:entries += $entry
    $script:blobs += $png
}

$base = New-BaseBitmap

$sizes = @(256, 128, 64, 48, 32, 24, 16)
$script:entries = @()
$script:blobs = @()
$offset = 6 + (16 * $sizes.Count)
$offsetRef = [System.Management.Automation.PSReference]$offset

foreach ($s in $sizes) {
    Add-PngEntry -offsetRef $offsetRef -bmp $base -size $s
}

$ms2 = New-Object System.IO.MemoryStream
$ms2.WriteByte(0); $ms2.WriteByte(0)
$ms2.WriteByte(1); $ms2.WriteByte(0)
$ms2.Write([System.BitConverter]::GetBytes([uint16]$sizes.Count), 0, 2)
foreach ($e in $script:entries) { $ms2.Write($e, 0, $e.Length) }
foreach ($b in $script:blobs) { $ms2.Write($b, 0, $b.Length) }

[System.IO.File]::WriteAllBytes($outFile, $ms2.ToArray())
$ms2.Dispose()
$base.Dispose()
Write-Output ("icon created: {0} ({1} bytes)" -f $outFile, (Get-Item $outFile).Length)