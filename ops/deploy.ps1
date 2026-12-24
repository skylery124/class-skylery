param(
  [string]$Server = "root@47.118.55.141",
  [switch]$SkipTests
)

$ErrorActionPreference = "Stop"
$projectRoot = Split-Path -Parent $PSScriptRoot
$releaseId = Get-Date -Format "yyyyMMddTHHmmss"
$stage = Join-Path $projectRoot ".deploy-stage"
$archive = Join-Path $projectRoot ".deploy-$releaseId.tar.gz"
$remoteArchive = "/tmp/class-skylery-$releaseId.tar.gz"
$remoteInstaller = "/tmp/class-skylery-$releaseId-install.sh"
$remoteActivator = "/tmp/class-skylery-$releaseId-activate.sh"

function Assert-NativeSuccess {
  param([string]$Action)
  if ($LASTEXITCODE -ne 0) {
    throw "$Action failed with exit code $LASTEXITCODE"
  }
}

function Remove-SafeStage {
  $rootPath = [IO.Path]::GetFullPath($projectRoot).TrimEnd("\") + "\"
  $stagePath = [IO.Path]::GetFullPath((Join-Path $projectRoot ".deploy-stage"))
  if (-not $stagePath.StartsWith($rootPath, [StringComparison]::OrdinalIgnoreCase) -or
      (Split-Path -Leaf $stagePath) -ne ".deploy-stage") {
    throw "Refusing to remove unexpected stage path: $stagePath"
  }
  if (Test-Path -LiteralPath $stagePath) {
    Remove-Item -LiteralPath $stagePath -Recurse -Force
  }
}

Push-Location $projectRoot
try {
  if (-not $SkipTests) {
    node --check public/assets/js/app.js
    Assert-NativeSuccess "JavaScript syntax check (app.js)"
    node --check public/assets/js/code-export.js
    Assert-NativeSuccess "JavaScript syntax check (code-export.js)"
    node --check public/assets/js/dataset-library.js
    Assert-NativeSuccess "JavaScript syntax check (dataset-library.js)"
    node --check public/assets/js/rich-text.js
    Assert-NativeSuccess "JavaScript syntax check (rich-text.js)"
    node --check public/assets/js/algorithms.js
    Assert-NativeSuccess "JavaScript syntax check (algorithms.js)"
    node --check public/assets/js/charts.js
    Assert-NativeSuccess "JavaScript syntax check (charts.js)"
    node --check public/assets/js/teaching.js
    Assert-NativeSuccess "JavaScript syntax check (teaching.js)"
    node --check public/assets/js/report-format.js
    Assert-NativeSuccess "JavaScript syntax check (report-format.js)"
    node --check public/assets/js/samples.js
    Assert-NativeSuccess "JavaScript syntax check (samples.js)"
    node --check public/assets/js/dtw-config.js
    Assert-NativeSuccess "JavaScript syntax check (dtw-config.js)"
    node --check public/assets/js/voice-input.js
    Assert-NativeSuccess "JavaScript syntax check (voice-input.js)"
    node --check public/assets/js/pcm-capture-worklet.js
    Assert-NativeSuccess "JavaScript syntax check (pcm-capture-worklet.js)"
    node --test tests/*.test.mjs
    Assert-NativeSuccess "Algorithm tests"
    python -m py_compile server.py
    Assert-NativeSuccess "Python compilation"
    python -m unittest discover -s tests -p "test_server.py"
    Assert-NativeSuccess "Server tests"
  }

  Remove-SafeStage
  New-Item -ItemType Directory -Path $stage | Out-Null
  Copy-Item -LiteralPath "server.py" -Destination $stage
  Copy-Item -LiteralPath "public" -Destination $stage -Recurse
  if (Test-Path -LiteralPath 'home-members.local.html') {
    $index = Join-Path $stage 'public/index.html'
    $html = [IO.File]::ReadAllText($index)
    $anchor = '<p class="hero-lead">'
    if (!$html.Contains($anchor)) { throw 'Homepage lead missing' }
    $members = Get-Content -Raw -Encoding UTF8 -LiteralPath 'home-members.local.html'
    [IO.File]::WriteAllText($index, $html.Replace($anchor, $members + $anchor), [Text.UTF8Encoding]::new($false))
  }
  Copy-Item -LiteralPath "ops" -Destination $stage -Recurse
  Copy-Item -LiteralPath "README.md" -Destination $stage -ErrorAction SilentlyContinue
  if (Test-Path -LiteralPath $archive) {
    Remove-Item -LiteralPath $archive -Force
  }
  tar -czf $archive -C $stage .
  Assert-NativeSuccess "Release packaging"
  scp $archive "${Server}:$remoteArchive"
  Assert-NativeSuccess "Uploading release archive"
  scp "ops/install-release.sh" "${Server}:$remoteInstaller"
  Assert-NativeSuccess "Uploading release installer"
  scp "ops/activate-domain.sh" "${Server}:$remoteActivator"
  Assert-NativeSuccess "Uploading Nginx activation script"
  ssh $Server "bash '$remoteInstaller' '$remoteArchive' '$releaseId' && bash '$remoteActivator'"
  Assert-NativeSuccess "Remote installation and domain activation"
  Write-Output "Deployed https://class.skylery.cn ($releaseId)"
}
finally {
  Pop-Location
  Remove-SafeStage
  if (Test-Path -LiteralPath $archive) {
    Remove-Item -LiteralPath $archive -Force
  }
  & ssh $Server "rm -f '$remoteArchive' '$remoteInstaller' '$remoteActivator'" 2>$null
}
