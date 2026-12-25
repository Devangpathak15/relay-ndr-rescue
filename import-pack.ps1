param([Parameter(Mandatory=$true)][string]$Zip)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$dir=Join-Path $PSScriptRoot 'data/pack'
New-Item -ItemType Directory -Force $dir | Out-Null
$archive=[IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $Zip).Path)
try {
  foreach ($name in @('ndr_events.jsonl','sample_conversations.jsonl')) {
    $entry=$archive.GetEntry($name)
    if (!$entry -or $entry.Length -gt 10485760) { throw "Unexpected pilot entry $name" }
    [IO.Compression.ZipFileExtensions]::ExtractToFile($entry,(Join-Path $dir $name),$true)
  }
} finally { $archive.Dispose() }
Write-Output 'Pilot data copied under data/pack. Start with node pilot.js.'
