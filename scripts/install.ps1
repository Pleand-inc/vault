# vault 를 이 Windows PC 에 설치하거나 업데이트한다. scripts/install.sh 의 Windows 판.
#
#   일반 PowerShell 창에서:  .\scripts\install.ps1        (업데이트: git pull; .\scripts\install.ps1)
#   실행 정책 때문에 막히면:  powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1
#
# - CLI:         C:\Program Files\vault\vault.exe
# - Chrome 확장:  C:\Program Files\vault\extension          (Chrome 은 이 폴더에서 로드)
# - Chrome 연결: %AppData%\vault\com.pleand.vault.json + 레지스트리 HKCU\Software\Google\Chrome\NativeMessagingHosts\com.pleand.vault
#
# Program Files 는 관리자만 쓸 수 있어, 같은 사용자 권한으로 도는 프로그램(AI 에이전트 포함)이 UAC 확인 없이
# 바이너리·확장을 바꿔치기할 수 없다 (macOS 의 root 소유에 해당). 그래서 복사 단계만 UAC 로 관리자 권한을
# 받아 실행하고, 나머지(빌드, Chrome 연결의 HKCU 등록)는 지금 사용자로 한다.
#
# Windows 에 기본으로 있는 Windows PowerShell 5.1 과 PowerShell 7 둘 다에서 돌도록 쓴다 (이 파일은 UTF-8 BOM:
# 5.1 은 BOM 이 없으면 한글을 시스템 코드 페이지로 읽는다).
#
# 필요한 도구: Git, Rust, Node 22.18+ (fnm 이 있으면 extension/.node-version 의 버전을 쓴다).
# 테스트용 환경변수: VAULT_INSTALL_DIR (기본 Program Files\vault), VAULT_NO_ELEVATE=1 (UAC 없이 지금 권한으로 복사),
# VAULT_VERSION_NAME, VAULT_HOST_DIR(호스트 설정 폴더), VAULT_SKIP_CHROME=1 (connect-chrome 생략).
# VAULT_STAGE_ONLY=1 은 빌드한 vault.exe 와 버전을 매긴 확장을 VAULT_INSTALL_DIR 에 두기만 하고 끝낸다 (UAC·Chrome 연결·PATH
# 없음). scripts/build-installer.ps1 이 설치 파일에 넣을 내용을 이것으로 만든다.
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')

# 네이티브 명령 실행. Windows PowerShell 5.1 은 $ErrorActionPreference 가 Stop 이면 네이티브 명령의 stderr 한 줄도
# 오류로 바꿔 버리므로, 실행하는 동안만 Continue 로 두고 종료 코드로 판단한다.
function Invoke-Native {
  param([string]$Exe, [string[]]$Arguments = @(), [switch]$Capture, [switch]$Quiet, [switch]$AllowFailure)
  $ErrorActionPreference = 'Continue'
  $output = $null
  if ($Capture) { $output = & $Exe @Arguments 2>$null }
  elseif ($Quiet) { & $Exe @Arguments *> $null }
  else { & $Exe @Arguments }
  if ($LASTEXITCODE -ne 0 -and -not $AllowFailure) { throw "$Exe $($Arguments -join ' ') 실패 (종료 코드 $LASTEXITCODE)" }
  if ($Capture) { return ($output | Out-String).Trim() }
  return $LASTEXITCODE
}

$installDir = if ($env:VAULT_INSTALL_DIR) { $env:VAULT_INSTALL_DIR } else { Join-Path $env:ProgramFiles 'vault' }
$binPath = Join-Path $installDir 'vault.exe'
$extDir = Join-Path $installDir 'extension'

Invoke-Native git @('submodule', 'update', '--init', 'code-checks') | Out-Null

$commit = Invoke-Native git @('rev-parse', '--short', 'HEAD') -Capture -AllowFailure
if (-not $commit) { $commit = 'unknown' }
if ((Invoke-Native git @('diff', '--quiet', 'HEAD') -Quiet -AllowFailure) -ne 0) { $commit = "$commit-dirty" }
$count = Invoke-Native git @('rev-list', '--count', 'HEAD') -Capture -AllowFailure
if (-not $count) { $count = '0' }
$manifestText = Get-Content -Raw extension/manifest.json
if ($manifestText -notmatch '(?m)^\s*"version": "(\d+\.\d+)\.\d+",\r?$') { throw 'manifest.json 에서 version 을 찾지 못했습니다' }
$version = "$($Matches[1]).$count"
$stamp = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mmZ')
$versionName = if ($env:VAULT_VERSION_NAME) { $env:VAULT_VERSION_NAME } else { "$version ($commit $stamp)" }

$saved = @{ RUSTFLAGS = $env:RUSTFLAGS; VAULT_BUILD_VERSION = $env:VAULT_BUILD_VERSION; VAULT_WORDS_FILE = $env:VAULT_WORDS_FILE }
$stage = Join-Path ([IO.Path]::GetTempPath()) ('vault-install-' + [IO.Path]::GetRandomFileName())
New-Item -ItemType Directory -Path $stage | Out-Null
try {
  Write-Host "버전: $versionName"
  $env:VAULT_BUILD_VERSION = $version
  $env:RUSTFLAGS = "$env:RUSTFLAGS -C target-feature=+crt-static".Trim()
  Invoke-Native cargo @('build', '--locked', '--release', '--package', 'vault') | Out-Null
  $built = if ($env:CARGO_TARGET_DIR) { $env:CARGO_TARGET_DIR } else { 'target' }
  Copy-Item (Join-Path $built 'release\vault.exe') (Join-Path $stage 'vault.exe')

  # Node: fnm 이 있으면 .node-version 의 node 를 이 세션의 PATH 앞에 둔다 (fnm exec 는 Windows 에서 npm.cmd 를
  # 못 찾을 수 있어 node.exe 의 위치만 묻는다). 없으면 PATH 의 node 를 쓴다.
  if (Get-Command fnm -ErrorAction SilentlyContinue) {
    $nodeVersion = (Get-Content extension/.node-version).Trim()
    Invoke-Native fnm @('install', $nodeVersion) -Quiet -AllowFailure | Out-Null
    $nodeExe = Invoke-Native fnm @('exec', "--using=$nodeVersion", 'node', '-e', 'process.stdout.write(process.execPath)') -Capture
    $env:Path = (Split-Path $nodeExe) + ';' + $env:Path
  }
  if ($env:VAULT_WORDS_FILE -and -not [IO.Path]::IsPathRooted($env:VAULT_WORDS_FILE)) {
    $env:VAULT_WORDS_FILE = Join-Path (Get-Location).Path $env:VAULT_WORDS_FILE
  }
  Push-Location extension
  try {
    $lock = Get-Item package-lock.json
    $installed = Get-Item node_modules/.package-lock.json -ErrorAction SilentlyContinue
    if (-not (Test-Path node_modules/typescript/bin/tsc) -or -not $installed -or $lock.LastWriteTime -gt $installed.LastWriteTime) {
      Invoke-Native npm @('ci', '--silent') | Out-Null
    }
    Invoke-Native node @('scripts/build.ts') -Quiet | Out-Null
  } finally { Pop-Location }

  Copy-Item -Recurse extension/dist (Join-Path $stage 'extension')
  Remove-Item (Join-Path $stage 'extension/manifest.json')
  $stamped = $manifestText -replace '(?m)^(\s*)"version": "[^"]*",(\r?)$', "`$1`"version`": `"$version`", `"version_name`": `"$versionName`",`$2"
  if ($stamped.IndexOf("`"version_name`": `"$versionName`"") -lt 0) { throw 'manifest.json 에 버전을 매기지 못했습니다' }
  [IO.File]::WriteAllText((Join-Path $stage 'manifest.json'), $stamped, [Text.UTF8Encoding]::new($false))

  # 복사: manifest.json(버전)은 빼고 먼저 맞춘 뒤 마지막에 쓴다 (반쯤 복사된 상태로 다시 로드되지 않도록).
  # robocopy 는 종료 코드 8 미만이 성공이다.
  $copyScript = @"
`$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force -Path '$installDir' | Out-Null
Copy-Item -Force '$stage\vault.exe' '$binPath'
robocopy '$stage\extension' '$extDir' /MIR /XF manifest.json /NFL /NDL /NJH /NJS /NP | Out-Null
if (`$LASTEXITCODE -ge 8) { exit `$LASTEXITCODE }
Copy-Item -Force '$stage\manifest.json' '$extDir\manifest.json'
exit 0
"@
  $copyFile = Join-Path $stage 'copy.ps1'
  [IO.File]::WriteAllText($copyFile, $copyScript, [Text.UTF8Encoding]::new($true))
  $isAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
  if ($env:VAULT_NO_ELEVATE -or $env:VAULT_STAGE_ONLY -or $isAdmin) {
    Invoke-Native powershell @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $copyFile) | Out-Null
  } else {
    Write-Host 'Program Files 에 복사하려면 관리자 권한이 필요합니다. UAC 창에서 허용하세요.'
    $p = Start-Process powershell -Verb RunAs -Wait -PassThru -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $copyFile
    if ($p.ExitCode -ne 0) { throw "복사 실패 (종료 코드 $($p.ExitCode))" }
  }
} finally {
  $env:RUSTFLAGS = $saved.RUSTFLAGS
  $env:VAULT_BUILD_VERSION = $saved.VAULT_BUILD_VERSION
  $env:VAULT_WORDS_FILE = $saved.VAULT_WORDS_FILE
  Remove-Item -Recurse -Force $stage -ErrorAction SilentlyContinue
}

if ($env:VAULT_STAGE_ONLY) {
  Write-Host "준비했습니다: $installDir ($versionName)"
  return
}

# Chrome 연결은 지금 사용자의 HKCU 에 쓴다 (관리자 창이 아니라 이 창에서).
if (-not $env:VAULT_SKIP_CHROME) {
  $connectArgs = @('connect-chrome')
  if ($env:VAULT_HOST_DIR) { $connectArgs += @('--dir', $env:VAULT_HOST_DIR) }
  Invoke-Native $binPath $connectArgs -Quiet | Out-Null
}

# PATH: 사용자 PATH 에 설치 폴더를 넣는다 (새 터미널부터 적용).
$pathNote = $null
$userPath = [Environment]::GetEnvironmentVariable('Path', 'User')
if (($userPath -split ';') -notcontains $installDir) {
  $parts = @($installDir) + @($userPath -split ';' | Where-Object { $_ })
  [Environment]::SetEnvironmentVariable('Path', ($parts -join ';'), 'User')
  $pathNote = "  PATH 에 $installDir 를 넣었습니다. 새로 연 터미널부터 vault 명령을 쓸 수 있습니다."
}

Write-Host ''
Write-Host '설치했습니다.'
Write-Host "  CLI:  $binPath"
Write-Host "  확장: $extDir ($versionName)"
if ($pathNote) { Write-Host $pathNote }

# Chrome 이 이미 이 폴더에서 확장을 로드했는지: Secure Preferences 에 경로가 (JSON 이스케이프로) 적혀 있다.
$escaped = $extDir -replace '\\', '\\\\'
$userData = Join-Path $env:LOCALAPPDATA 'Google\Chrome\User Data'
$loaded = @()
if (Test-Path $userData) {
  $loaded = @(Get-ChildItem -Path $userData -Filter 'Secure Preferences' -Recurse -Depth 1 -ErrorAction SilentlyContinue |
    Where-Object { (Get-Content -Raw $_.FullName).IndexOf("`"$escaped`"") -ge 0 })
}
Write-Host ''
if ($loaded.Count -gt 0) {
  Write-Host "Chrome 이 이미 이 폴더에서 확장을 로드합니다. 다음에 로그인 페이지나 팝업을 열 때 새 버전($version)으로"
  Write-Host '스스로 다시 로드됩니다 (다시 로드되면 금고가 잠깁니다).'
} else {
  Write-Host '처음 한 번만 Chrome 에서:'
  Write-Host '  1. chrome://extensions → 개발자 모드 켜기 → 예전에 로드한 Chrome Vault 가 있으면 삭제'
  Write-Host "  2. '압축해제된 확장 프로그램을 로드합니다' → 아래 폴더 선택"
  Write-Host "     $extDir"
}
