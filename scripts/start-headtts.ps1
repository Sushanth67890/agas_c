$ErrorActionPreference = 'Stop'
$ProjectRoot = Split-Path -Parent $PSScriptRoot
$HeadTtsDir = Join-Path $ProjectRoot 'tools\HeadTTS'
$Entry = Join-Path $HeadTtsDir 'modules\headtts-node.mjs'
$Config = Join-Path $HeadTtsDir 'headtts-node.cinemora.json'

if (-not (Test-Path $Entry)) {
  Write-Error 'HeadTTS is not installed. Run npm run tts:setup first.'
  exit 1
}
if (-not (Test-Path $Config)) {
  Copy-Item -Force (Join-Path $ProjectRoot 'config\headtts-node.cinemora.json') $Config
}

Push-Location $HeadTtsDir
try {
  node .\modules\headtts-node.mjs --config .\headtts-node.cinemora.json
} finally {
  Pop-Location
}
