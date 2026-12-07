$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$icoPath = Join-Path $PSScriptRoot 'kotoba.ico'
$size = 256
$bmp = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
$g.Clear([System.Drawing.Color]::Transparent)

# Rounded warm-washi tile with vermilion hanko border
$pad = 14
$w = $size - ($pad * 2)
$r = 46
$path = New-Object System.Drawing.Drawing2D.GraphicsPath
$path.AddArc($pad, $pad, $r, $r, 180, 90)
$path.AddArc($pad + $w - $r, $pad, $r, $r, 270, 90)
$path.AddArc($pad + $w - $r, $pad + $w - $r, $r, $r, 0, 90)
$path.AddArc($pad, $pad + $w - $r, $r, $r, 90, 90)
$path.CloseFigure()

$bgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 234, 245, 248))
$borderPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 27, 108, 128), 14)
$g.FillPath($bgBrush, $path)
$g.DrawPath($borderPen, $path)

# Draw kanji seal character
$font = New-Object System.Drawing.Font('Yu Gothic UI', 124, [System.Drawing.FontStyle]::Bold, [System.Drawing.GraphicsUnit]::Pixel)
$textBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 27, 108, 128))
$sf = New-Object System.Drawing.StringFormat
$sf.Alignment = [System.Drawing.StringAlignment]::Center
$sf.LineAlignment = [System.Drawing.StringAlignment]::Center
$rect = New-Object System.Drawing.RectangleF(0, 6, $size, $size)
$g.DrawString([char]0x8A5E, $font, $textBrush, $rect, $sf)

# Encode as PNG-inside-ICO (crisp Windows Vista/10/11 256x256 icon)
$ms = New-Object System.IO.MemoryStream
$bmp.Save($ms, [System.Drawing.Imaging.ImageFormat]::Png)
$pngBytes = $ms.ToArray()

$fs = [System.IO.File]::Open($icoPath, [System.IO.FileMode]::Create)
$bw = New-Object System.IO.BinaryWriter($fs)
# ICONDIR header (6 bytes)
$bw.Write([UInt16]0)
$bw.Write([UInt16]1)
$bw.Write([UInt16]1)
# ICONDIRENTRY (16 bytes): width=0 (256), height=0 (256)
$bw.Write([Byte]0)
$bw.Write([Byte]0)
$bw.Write([Byte]0)
$bw.Write([Byte]0)
$bw.Write([UInt16]1)
$bw.Write([UInt16]32)
$bw.Write([UInt32]$pngBytes.Length)
$bw.Write([UInt32]22)
$bw.Write($pngBytes)
$bw.Close()
$fs.Close()

$g.Dispose()
$bmp.Dispose()
$ms.Dispose()

# Create Desktop shortcut (.lnk)
$wsh = New-Object -ComObject WScript.Shell
$desktop = [Environment]::GetFolderPath('Desktop')
$shortcutPath = Join-Path $desktop 'Kotoba Studio.lnk'
$sc = $wsh.CreateShortcut($shortcutPath)
$sc.TargetPath = 'wscript.exe'
$sc.Arguments = "`"$(Join-Path $PSScriptRoot 'launch.vbs')`""
$sc.WorkingDirectory = (Split-Path -Parent $PSScriptRoot)
$sc.IconLocation = "$icoPath,0"
$sc.Description = 'Mở ứng dụng học Quiz tiếng Nhật Kotoba Studio'
$sc.Save()

Write-Output "Created icon: $icoPath"
Write-Output "Created shortcut: $shortcutPath"
