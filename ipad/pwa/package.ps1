param([switch]$SkipTests)
# Run in PowerShell 7. Creates a new artifact and never publishes it.
$ErrorActionPreference = 'Stop'
Push-Location (Join-Path $PSScriptRoot '../..')
try {
    $release = Get-Content -LiteralPath ipad/pwa/release.json -Raw | ConvertFrom-Json
    if (!$env:NODE_PATH -and (Test-Path tmp/bank-tests/node_modules/playwright)) {
        $env:NODE_PATH = (Resolve-Path tmp/bank-tests/node_modules).Path
    }
    if (!$env:PLAYWRIGHT_BROWSERS_PATH -and (Test-Path tmp/ipad-engines)) {
        $env:PLAYWRIGHT_BROWSERS_PATH = (Resolve-Path tmp/ipad-engines).Path
    }
    $steps = @('build.cjs')
    if (!$SkipTests) { $steps += @('test.cjs','test.cjs --chrome','ink-test.cjs','ink-test.cjs --chrome','update-test.cjs') }
    foreach ($step in $steps) {
        $params = ("ipad/pwa/" + $step).Split(' ')
        node @params
        if ($LASTEXITCODE -ne 0) { throw "Failed $step" }
    }
    $paths = foreach ($name in 'index.html','manifest.webmanifest','orbit-180.png','orbit-192.png','orbit-512.png','sw.js','_headers') {
        $item = Get-Item -LiteralPath (Join-Path dist/To-Mars-PWA $name)
        if ($item.Length -le 0 -or $item.Length -gt 25MB) { throw "Invalid size $name" }
        $item.FullName
    }
    $stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
    $zip = "dist/To-Mars-Pages-$($release.version)-pwa$($release.build)-$stamp.zip"
    Compress-Archive -LiteralPath $paths -DestinationPath $zip
    $archive = [IO.Compression.ZipFile]::OpenRead((Resolve-Path $zip).Path)
    try {
        if ($archive.Entries.Count -ne $paths.Count) { throw 'Unexpected ZIP contents' }
        foreach ($file in $paths) {
            $entry = $archive.GetEntry([IO.Path]::GetFileName($file))
            if (!$entry) { throw "Missing $file" }
            $stream = $entry.Open()
            try {
                if ((Get-FileHash -InputStream $stream).Hash -ne (Get-FileHash -LiteralPath $file).Hash) { throw "Mismatch $file" }
            } finally { $stream.Dispose() }
        }
    } finally { $archive.Dispose() }
    Get-FileHash -LiteralPath $zip | Format-List Path,Hash
} finally { Pop-Location }
