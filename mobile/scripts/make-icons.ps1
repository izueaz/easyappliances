# Builds the app icon, Android adaptive icon layers and splash image from the client's logo.
# Run from the repo root:  powershell -File mobile\scripts\make-icons.ps1
# Re-run whenever the client supplies a higher-resolution logo (same blue square + white wrench layout).
param(
  [string]$Logo = 'logo\easy-logo_no_background.png',
  [string]$Out = 'mobile\assets'
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$blue = [System.Drawing.Color]::FromArgb(255, 40, 89, 147)   # sampled from the logo (#285993)

# 1. Lift the white wrench out of the logo: alpha = how close each pixel is to white rather than the blue.
$src = [System.Drawing.Bitmap]::new((Resolve-Path $Logo).Path)
$mask = [System.Drawing.Bitmap]::new($src.Width, $src.Height, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$minX = $src.Width; $minY = $src.Height; $maxX = 0; $maxY = 0
for ($y = 0; $y -lt $src.Height; $y++) {
  for ($x = 0; $x -lt $src.Width; $x++) {
    $p = $src.GetPixel($x, $y)
    $lo = [Math]::Min($p.R, [Math]::Min($p.G, $p.B))
    $a = [int]([Math]::Max(0, [Math]::Min(255, ($lo - $blue.R) * 255 / (255 - $blue.R))) * $p.A / 255)
    if ($a -gt 0) {
      $mask.SetPixel($x, $y, [System.Drawing.Color]::FromArgb($a, 255, 255, 255))
      if ($a -gt 128) { $minX = [Math]::Min($minX, $x); $maxX = [Math]::Max($maxX, $x); $minY = [Math]::Min($minY, $y); $maxY = [Math]::Max($maxY, $y) }
    }
  }
}
$src.Dispose()
$pad = 3
$wrench = [System.Drawing.Rectangle]::FromLTRB($minX - $pad, $minY - $pad, $maxX + $pad + 1, $maxY + $pad + 1)

function New-Canvas([int]$size) {
  $b = [System.Drawing.Bitmap]::new($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($b)
  $g.SmoothingMode = 'AntiAlias'; $g.InterpolationMode = 'HighQualityBicubic'; $g.PixelOffsetMode = 'HighQuality'
  return @($b, $g)
}
function Draw-Wrench($g, [int]$size, [double]$share) {
  $scale = $size * $share / [Math]::Max($wrench.Width, $wrench.Height)
  $w = $wrench.Width * $scale; $h = $wrench.Height * $scale
  $dest = [System.Drawing.RectangleF]::new(($size - $w) / 2, ($size - $h) / 2, $w, $h)
  $g.DrawImage($mask, $dest, [System.Drawing.RectangleF]$wrench, 'Pixel')
}
function Fill-Rounded($g, [int]$size, [double]$radiusShare) {
  $r = $size * $radiusShare; $d = $r * 2; $path = [System.Drawing.Drawing2D.GraphicsPath]::new()
  $path.AddArc(0, 0, $d, $d, 180, 90); $path.AddArc($size - $d, 0, $d, $d, 270, 90)
  $path.AddArc($size - $d, $size - $d, $d, $d, 0, 90); $path.AddArc(0, $size - $d, $d, $d, 90, 90); $path.CloseFigure()
  $g.FillPath([System.Drawing.SolidBrush]::new($blue), $path)
}
function Save($pair, [string]$name) { $pair[1].Dispose(); $pair[0].Save((Join-Path $Out $name), [System.Drawing.Imaging.ImageFormat]::Png); $pair[0].Dispose(); "wrote $Out\$name" }

# Android adaptive icon: wrench inside the 66% safe zone, on a solid brand-blue layer.
$c = New-Canvas 1024; Draw-Wrench $c[1] 1024 0.40; Save $c 'android-icon-foreground.png'
$c = New-Canvas 1024; Draw-Wrench $c[1] 1024 0.40; Save $c 'android-icon-monochrome.png'
$c = New-Canvas 1024; $c[1].Clear($blue); Save $c 'android-icon-background.png'
# Store / iOS icon: full-bleed square (the OS applies its own mask).
$c = New-Canvas 1024; $c[1].Clear($blue); Draw-Wrench $c[1] 1024 0.50; Save $c 'icon.png'
# Splash + favicon: the logo's rounded square.
$c = New-Canvas 1024; Fill-Rounded $c[1] 1024 0.22; Draw-Wrench $c[1] 1024 0.50; Save $c 'splash-icon.png'
$c = New-Canvas 48; Fill-Rounded $c[1] 48 0.22; Draw-Wrench $c[1] 48 0.50; Save $c 'favicon.png'
$mask.Dispose()
