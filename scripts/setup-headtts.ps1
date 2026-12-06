$ErrorActionPreference = 'Stop'
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$ToolsDir = Join-Path $ProjectRoot 'tools'
$HeadTtsDir = Join-Path $ToolsDir 'HeadTTS'
$ConfigSource = Join-Path $ProjectRoot 'config\headtts-node.cinemora.json'

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  throw 'Git is required for the one-time HeadTTS setup. Install Git for Windows and rerun npm run tts:setup.'
}
if (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
  throw 'npm was not found. Install Node.js 22+ and reopen PowerShell.'
}
New-Item -ItemType Directory -Force -Path $ToolsDir | Out-Null

if (-not (Test-Path (Join-Path $HeadTtsDir '.git'))) {
  if (Test-Path $HeadTtsDir) {
    throw "The folder $HeadTtsDir already exists but is not a HeadTTS Git clone. Rename or remove it, then rerun this script."
  }
  Write-Host '[HeadTTS] Cloning the official HeadTTS repository...' -ForegroundColor Cyan
  git clone https://github.com/met4citizen/HeadTTS $HeadTtsDir
  if ($LASTEXITCODE -ne 0) { throw 'Git clone failed. Check your internet connection and try again.' }
} else {
  Write-Host '[HeadTTS] Existing HeadTTS checkout found; keeping it as-is.' -ForegroundColor Cyan
}

Write-Host '[HeadTTS] Applying Windows-compatible postinstall fix...' -ForegroundColor Cyan
$HeadTtsPackageJson = Join-Path $HeadTtsDir 'package.json'
$WindowsPatchScript = Join-Path $ProjectRoot 'scripts\patch-headtts-windows.mjs'
if (-not (Test-Path $HeadTtsPackageJson)) {
  throw "HeadTTS package.json was not found at $HeadTtsPackageJson"
}
if (-not (Test-Path $WindowsPatchScript)) {
  throw "Windows compatibility patch was not found at $WindowsPatchScript"
}
node $WindowsPatchScript $HeadTtsPackageJson
if ($LASTEXITCODE -ne 0) { throw 'Could not apply the Windows-compatible HeadTTS postinstall fix.' }

Write-Host '[HeadTTS] Installing local TTS dependencies. This is a one-time setup.' -ForegroundColor Cyan
Push-Location $HeadTtsDir
try {
  npm install
  if ($LASTEXITCODE -ne 0) { throw 'HeadTTS dependency installation failed. Review the npm error above.' }
  $CacheDir = Join-Path $HeadTtsDir 'node_modules\@huggingface\transformers\.cache'
  if (-not (Test-Path $CacheDir)) {
    New-Item -ItemType Directory -Force -Path $CacheDir | Out-Null
  }
  Copy-Item -Force $ConfigSource (Join-Path $HeadTtsDir 'headtts-node.cinemora.json')
} finally {
  Pop-Location
}

Write-Host ''
Write-Host '[HeadTTS] Setup completed.' -ForegroundColor Green
Write-Host 'The first server start may download the Kokoro model and voice files.' -ForegroundColor Yellow
Write-Host 'Run npm run dev to start CINEMORA and the local narration service together.' -ForegroundColor Green
