# Windows 설치 파일 build\vault-setup-<버전>.exe 를 만든다. 받는 사람은 Rust·Node·Git 없이 이 파일만 실행하면 된다.
#
#   .\scripts\build-installer.ps1
#
# 필요한 도구: install.ps1 과 같은 것(Git, Rust, Node 22.18+) + Inno Setup 6.3 이상 (winget install JRSoftware.InnoSetup).
# CI(.github/workflows/ci.yml 의 installer 작업)가 push 마다 이것을 돌려 설치 파일을 만들고, 실제로 설치·제거해 본다.
#
# 내용물은 install.ps1 이 VAULT_STAGE_ONLY 로 만든다 (빌드, 확장 버전 매기기가 한 곳에만 있도록).
$ErrorActionPreference = 'Stop'
Set-Location (Join-Path $PSScriptRoot '..')
$root = (Get-Location).Path
$out = Join-Path $root 'build'
$stage = Join-Path $out 'stage'

Remove-Item -Recurse -Force $stage -ErrorAction SilentlyContinue
$saved = @{ VAULT_INSTALL_DIR = $env:VAULT_INSTALL_DIR; VAULT_STAGE_ONLY = $env:VAULT_STAGE_ONLY }
try {
  # 이 창의 환경을 남기지 않는다 — 남으면 다음 install.ps1 이 build\stage 에 "설치" 한다.
  $env:VAULT_INSTALL_DIR = $stage
  $env:VAULT_STAGE_ONLY = '1'
  & (Join-Path $PSScriptRoot 'install.ps1')
} finally {
  $env:VAULT_INSTALL_DIR = $saved.VAULT_INSTALL_DIR
  $env:VAULT_STAGE_ONLY = $saved.VAULT_STAGE_ONLY
}

$version = (Get-Content -Raw (Join-Path $stage 'extension\manifest.json') | ConvertFrom-Json).version
if ($version -notmatch '^\d+\.\d+\.\d+$') { throw "확장 버전을 읽지 못했습니다: $version" }

$ErrorActionPreference = 'Continue'
node extension/scripts/notices-of-the-libraries.ts (Join-Path $stage 'THIRD-PARTY-NOTICES.txt') x86_64-pc-windows-msvc
if ($LASTEXITCODE -ne 0) { throw "라이브러리의 고지를 쓰지 못했습니다 (종료 코드 $LASTEXITCODE)" }
$ErrorActionPreference = 'Stop'

$iscc = (Get-Command iscc -ErrorAction SilentlyContinue).Source
if (-not $iscc) {
  $candidates = @(
    (Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6\ISCC.exe'),
    (Join-Path $env:ProgramFiles 'Inno Setup 6\ISCC.exe'),
    (Join-Path $env:LOCALAPPDATA 'Programs\Inno Setup 6\ISCC.exe')
  )
  $iscc = $candidates | Where-Object { Test-Path $_ } | Select-Object -First 1
}
if (-not $iscc) { throw 'Inno Setup 6 (ISCC.exe) 를 찾지 못했습니다. winget install JRSoftware.InnoSetup 으로 설치하세요.' }

$ErrorActionPreference = 'Continue'
& $iscc /Q "/DStageDir=$stage" "/DAppVersion=$version" "/DOutputDir=$out" (Join-Path $root 'scripts\windows\vault.iss')
if ($LASTEXITCODE -ne 0) { throw "ISCC 실패 (종료 코드 $LASTEXITCODE)" }
$ErrorActionPreference = 'Stop'

$setup = Join-Path $out "vault-setup-$version.exe"
if (-not (Test-Path $setup)) { throw "설치 파일이 없습니다: $setup" }
Write-Host ''
Write-Host "설치 파일: $setup ($([math]::Round((Get-Item $setup).Length / 1MB, 1)) MB)"
