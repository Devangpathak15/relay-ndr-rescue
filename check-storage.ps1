$ErrorActionPreference='Stop'
Set-Location $PSScriptRoot
$line=(Get-Content -LiteralPath 'data/private/relay.env' | Where-Object { $_.StartsWith('OPS_TOKEN=') })
$headers=@{Authorization='Bearer '+$line.Substring(10)}
$base='http://127.0.0.1:3180/api'
$existing=@(Invoke-RestMethod "$base/list" -Headers $headers | ForEach-Object { $_ } | Where-Object { $_.source -eq 'Eval' })
if (!$existing.Count){throw 'First send sandbox test cases through the running service.'}
$id=$existing[0].id
$probe=Invoke-RestMethod "$base/conversations/$id" -Headers $headers
$before=$probe.history | ConvertTo-Json -Depth 8 -Compress
docker compose up -d --no-build --force-recreate --wait --wait-timeout 150 relay
if ($LASTEXITCODE -ne 0) {throw 'Container replacement failed.'}
$after=(Invoke-RestMethod "$base/conversations/$id" -Headers $headers).history | ConvertTo-Json -Depth 8 -Compress
if($before -cne $after){throw 'Timeline changed during replacement'}
Write-Output 'Verified encrypted timeline survives container replacement.'
