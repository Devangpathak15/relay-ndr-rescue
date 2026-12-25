$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
$dir = Join-Path $PSScriptRoot 'data/ai'
New-Item -ItemType Directory -Force $dir | Out-Null
node download-model.js
if ($LASTEXITCODE -ne 0) { throw 'Could not verify model' }
if (!(Test-Path "$dir/package.json")) { '{"private":true}' | Set-Content "$dir/package.json" -Encoding ascii }
npm.cmd install --omit=optional --prefix $dir --no-audit --no-fund --ignore-scripts --save-exact node-llama-cpp@3.22.4 '@node-llama-cpp/win-x64@3.22.4'
if ($LASTEXITCODE -ne 0) {throw 'Runtime installation failed'}
Write-Output 'Local model installed. Restart the server.'
