param(
  [string]$Version = "0.1.0",
  [string]$ManifestPath = "$PSScriptRoot\AppxManifest.xml"
)

$ErrorActionPreference = "Stop"

if (-not (Test-Path $ManifestPath)) {
  throw "AppxManifest.xml not found. Copy AppxManifest.template.xml to AppxManifest.xml and fill in your Microsoft Partner Center identity values first."
}

$manifestText = Get-Content $ManifestPath -Raw
if ($manifestText -match "YOUR_PARTNER_CENTER_|YOUR_PUBLISHER_DISPLAY_NAME") {
  throw "Replace all YOUR_PARTNER_CENTER_* / YOUR_PUBLISHER_DISPLAY_NAME placeholders in AppxManifest.xml before packaging."
}

$repoRoot = Split-Path $PSScriptRoot -Parent
$exePath = Join-Path $repoRoot "src-tauri\target\release\slate.exe"
if (-not (Test-Path $exePath)) {
  throw "slate.exe not found at $exePath. Run 'npm.cmd run tauri build' first."
}

$makeAppx = Get-ChildItem "C:\Program Files (x86)\Windows Kits\10\bin" -Recurse -Filter "makeappx.exe" -ErrorAction SilentlyContinue |
  Where-Object { $_.FullName -match "\\x64\\makeappx\.exe$" } |
  Sort-Object FullName -Descending |
  Select-Object -First 1

if (-not $makeAppx) {
  throw "makeappx.exe not found in Windows Kits 10."
}

$stageDir = Join-Path $PSScriptRoot "stage"
$assetsStage = Join-Path $stageDir "Assets"
if (Test-Path $stageDir) {
  Remove-Item -Recurse -Force $stageDir
}
New-Item -ItemType Directory -Force $assetsStage | Out-Null

Copy-Item $exePath (Join-Path $stageDir "slate.exe")
Copy-Item $ManifestPath (Join-Path $stageDir "AppxManifest.xml")
Copy-Item (Join-Path $PSScriptRoot "assets\*.png") $assetsStage

$outFile = Join-Path $PSScriptRoot "Slate_${Version}_x64.msix"
if (Test-Path $outFile) {
  Remove-Item -Force $outFile
}

& $makeAppx.FullName pack /d $stageDir /p $outFile /o
if ($LASTEXITCODE -ne 0) {
  throw "makeappx.exe failed with exit code $LASTEXITCODE"
}

Write-Host "Built Microsoft Store MSIX package: $outFile" -ForegroundColor Green
Write-Host "SHA256: $((Get-FileHash $outFile -Algorithm SHA256).Hash)"
