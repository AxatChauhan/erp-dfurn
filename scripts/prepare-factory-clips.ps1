param(
  [string]$SourceUrl = "https://youtu.be/umYP_lMTPYA?si=Dc0zxxGX5v065nkj",
  [double]$Beat1Start = 198.3,
  [double]$Beat1Duration = 1.0,
  [double]$Beat2Start = 240.0,
  [double]$Beat2Duration = 1.0,
  [double]$Beat3Start = 324.0,
  [double]$Beat3Duration = 0.8,
  [switch]$SkipDownload
)

$ErrorActionPreference = "Stop"

function Resolve-ToolPath {
  param([string]$Name)
  $cmd = Get-Command $Name -ErrorAction SilentlyContinue
  if ($cmd) { return $cmd.Source }

  $wingetLinks = Join-Path $env:LOCALAPPDATA "Microsoft\WinGet\Links"
  $candidate = Join-Path $wingetLinks "$Name.exe"
  if (Test-Path $candidate) { return $candidate }

  $pkgMatch = Get-ChildItem (Join-Path $env:LOCALAPPDATA "Microsoft\WinGet\Packages") -Recurse -Filter "$Name.exe" -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($pkgMatch) { return $pkgMatch.FullName }

  throw "Required tool '$Name' was not found on PATH or in WinGet packages."
}

$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..")
$ScratchDir = Join-Path $RepoRoot "scratch"
$OutDir = Join-Path $RepoRoot "public\showcase"
New-Item -ItemType Directory -Force -Path $ScratchDir | Out-Null
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

$SourceFile = Join-Path $ScratchDir "dfurn-factory-source.mp4"
$OutMp4 = Join-Path $OutDir "factory-montage.mp4"
$OutWebm = Join-Path $OutDir "factory-montage.webm"
$OutPoster = Join-Path $OutDir "factory-poster.jpg"

$YtDlp = Resolve-ToolPath "yt-dlp"
$Ffmpeg = Resolve-ToolPath "ffmpeg"

if (-not $SkipDownload -and -not (Test-Path $SourceFile)) {
  Write-Host "Downloading source video to $SourceFile..."
  & $YtDlp --ffmpeg-location (Split-Path $Ffmpeg) -f "bv*[height<=720][ext=mp4]/b[height<=720][ext=mp4]/b" --no-playlist -o $SourceFile $SourceUrl
  if ($LASTEXITCODE -ne 0) { throw "yt-dlp download failed with exit code $LASTEXITCODE" }
}

if (-not (Test-Path $SourceFile)) {
  throw "Source video missing at $SourceFile"
}

$filter = @(
  "[0:v]crop=1066:600:107:0,scale=960:540,setsar=1,fps=24,format=yuv420p[v0];",
  "[1:v]scale=960:540:force_original_aspect_ratio=increase,crop=960:540,setsar=1,fps=24,format=yuv420p[v1];",
  "[2:v]scale=960:540:force_original_aspect_ratio=increase,crop=960:540,setsar=1,fps=24,format=yuv420p[v2];",
  "[v0][v1][v2]concat=n=3:v=1:a=0[vout]"
) -join ""

Write-Host "Encoding H.264 MP4 montage -> $OutMp4"
& $Ffmpeg -y `
  -ss $Beat1Start -t $Beat1Duration -i $SourceFile `
  -ss $Beat2Start -t $Beat2Duration -i $SourceFile `
  -ss $Beat3Start -t $Beat3Duration -i $SourceFile `
  -filter_complex $filter -map "[vout]" -an -c:v libx264 -preset slow -crf 27 -pix_fmt yuv420p -movflags +faststart $OutMp4
if ($LASTEXITCODE -ne 0) { throw "ffmpeg MP4 encode failed with exit code $LASTEXITCODE" }

Write-Host "Encoding VP9 WebM fallback -> $OutWebm"
& $Ffmpeg -y -i $OutMp4 -an -c:v libvpx-vp9 -crf 34 -b:v 0 -row-mt 1 $OutWebm
if ($LASTEXITCODE -ne 0) { throw "ffmpeg WebM encode failed with exit code $LASTEXITCODE" }

Write-Host "Extracting frame-0 poster -> $OutPoster"
& $Ffmpeg -y -i $OutMp4 -frames:v 1 -q:v 3 $OutPoster
if ($LASTEXITCODE -ne 0) { throw "ffmpeg poster extraction failed with exit code $LASTEXITCODE" }

Get-Item $OutMp4, $OutWebm, $OutPoster | Select-Object Name, Length
