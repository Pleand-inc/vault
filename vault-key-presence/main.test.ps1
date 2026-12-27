param([string]$NameOfTheProvider = 'Microsoft Software Key Storage Provider')

$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'main.ps1')

$AProviderThatIsNotThere = 'A provider that this computer does not have'
$ReplaceTheKeyOfThatName = 0x80
$ScreenThatIsOpen = @{ connection = 0; flags = 1 }
$CountOfTheTests = ([regex]::Matches((Get-Content -Raw $PSCommandPath), "(?m)^\s*Test-That '")).Count
$script:Failed = @()
$script:Passed = 0
$script:NamesOfTheKeysOfTheTests = @()

function Test-That([string]$name, [scriptblock]$holds) {
  try {
    $held = @(& $holds)
    if ($held.Count -eq 1 -and $held[0] -eq $true) { $script:Passed += 1; return }
    $script:Failed += $name
  }
  catch { $script:Failed += "$name ($($_.Exception.GetBaseException().Message))" }
}

function ConvertFrom-Hex([string]$hex) {
  $bytes = New-Object byte[] ($hex.Length / 2)
  for ($place = 0; $place -lt $bytes.Length; $place += 1) {
    $bytes[$place] = [Convert]::ToByte($hex.Substring(2 * $place, 2), 16)
  }
  , $bytes
}

function ConvertTo-Hex([byte[]]$bytes) {
  -join ($bytes | ForEach-Object { $_.ToString('x2') })
}

function ConvertTo-Base64OfText([string]$text) {
  [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($text))
}

function Get-EndOf([string[]]$arguments, [string]$asked, [hashtable]$screen) {
  Get-EndOfTheHelper $arguments @{
    provider = $NameOfTheProvider
    screen   = { $screen }.GetNewClosure()
    asked    = { $asked }.GetNewClosure()
  }
}

function Get-EndOfAsking([string]$act, [hashtable]$request) {
  Get-EndOf @($act) ($request | ConvertTo-Json -Compress) $ScreenThatIsOpen
}

function Get-EndOfStarting([string[]]$arguments) {
  $ErrorActionPreference = 'Continue'
  $said = & powershell.exe -NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -File @arguments 2>&1
  @{ status = $LASTEXITCODE; said = "$said" }
}

function New-KeyNamed([IntPtr]$provider, [string]$name) {
  $key = [IntPtr]::Zero
  Assert-Done 'NCryptCreatePersistedKey' ([CallsOfWindows]::NCryptCreatePersistedKey($provider, [ref]$key, 'ECDH_P256', $name, 0, $ReplaceTheKeyOfThatName))
  Assert-Done 'NCryptFinalizeKey' ([CallsOfWindows]::NCryptFinalizeKey($key, 0))
  $key
}

function New-KeyOfOneUse([IntPtr]$provider) {
  $key = [IntPtr]::Zero
  Assert-Done 'NCryptCreatePersistedKey' ([CallsOfWindows]::NCryptCreatePersistedKey($provider, [ref]$key, 'ECDH_P256', [NullString]::Value, 0, 0))
  Assert-Done 'NCryptFinalizeKey' ([CallsOfWindows]::NCryptFinalizeKey($key, 0))
  $key
}

function Get-KeysOfTheTests {
  if ($null -eq $script:Made) {
    $made = (Get-EndOf @('make-asking-keys') '' $ScreenThatIsOpen).answer | ConvertFrom-Json
    foreach ($key in $made.encryption.key, $made.signature.key) {
      $script:NamesOfTheKeysOfTheTests += [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($key))
    }
    $script:Made = $made
  }
  $script:Made
}

function New-Sealed([byte[]]$publicKeyOfTheOwner, [string]$text, [string]$associated) {
  $software = Open-Provider 'Microsoft Software Key Storage Provider'
  $ofOneUse = New-KeyOfOneUse $software
  try {
    $peer = Get-PublicKey $ofOneUse
    $salt = [byte[]]($peer + $publicKeyOfTheOwner)
    $info = [System.Text.Encoding]::UTF8.GetBytes('vault-key/added-key/v1')
    $key = Get-KeyOfTheCiphertext (Get-WhatTwoKeysAgreeOn $software $ofOneUse $publicKeyOfTheOwner) $salt $info
    $nonce = [byte[]](1..12)
    $sealed = Invoke-AesGcm 'seal' $key @{
      nonce          = $nonce
      text           = [System.Text.Encoding]::UTF8.GetBytes($text)
      tag            = New-Object byte[] 16
      associatedData = [System.Text.Encoding]::UTF8.GetBytes($associated)
    }
    @{
      publicKeyOfThePeer = [Convert]::ToBase64String($peer)
      salt               = [Convert]::ToBase64String($salt)
      info               = [Convert]::ToBase64String($info)
      sealed             = [Convert]::ToBase64String([byte[]]($nonce + $sealed))
      associatedData     = ConvertTo-Base64OfText $associated
    }
  }
  finally {
    [void][CallsOfWindows]::NCryptFreeObject($ofOneUse)
    [void][CallsOfWindows]::NCryptFreeObject($software)
  }
}

function Get-RequestToOpen {
  if ($null -eq $script:RequestToOpen) {
    $made = Get-KeysOfTheTests
    $request = New-Sealed ([Convert]::FromBase64String($made.encryption.publicKey)) 'the value of a key' 'the fields of a key'
    $request.key = $made.encryption.key
    $script:RequestToOpen = $request
  }
  $script:RequestToOpen.Clone()
}

function Get-RequestToSign {
  @{ key = (Get-KeysOfTheTests).signature.key; text = ConvertTo-Base64OfText 'a text to sign' }
}

function Get-RequestSealedToAKeyOfAnotherProgram {
  $provider = Open-Provider $NameOfTheProvider
  $key = New-KeyNamed $provider 'a-key-of-another-program'
  $script:NamesOfTheKeysOfTheTests += 'a-key-of-another-program'
  try {
    $request = New-Sealed (Get-PublicKey $key) 'the value of another program' 'its fields'
    $request.key = ConvertTo-Base64OfText 'a-key-of-another-program'
    $request
  }
  finally {
    [void][CallsOfWindows]::NCryptFreeObject($key)
    [void][CallsOfWindows]::NCryptFreeObject($provider)
  }
}

function Remove-KeysOfTheTests {
  if ($script:NamesOfTheKeysOfTheTests.Count -eq 0) { return }
  $provider = Open-Provider $NameOfTheProvider
  foreach ($name in $script:NamesOfTheKeysOfTheTests) {
    $key = [IntPtr]::Zero
    if ([CallsOfWindows]::NCryptOpenKey($provider, [ref]$key, $name, 0, 0) -eq 0) {
      [void][CallsOfWindows]::NCryptDeleteKey($key, 0)
    }
  }
  [void][CallsOfWindows]::NCryptFreeObject($provider)
}

function Test-ThatEachEndsWith([int]$status, [object[]]$ends) {
  @($ends | Where-Object { $_.status -ne $status -or $null -ne $_.answer }).Count -eq 0
}

try {
  Test-That 'make-asking-keys ends with 0 and answers, in one line of JSON, the names of two keys of this program in base64 and their P-256 public keys of 65 bytes' {
    $end = Get-EndOf @('make-asking-keys') '' $ScreenThatIsOpen
    $made = $end.answer | ConvertFrom-Json
    $names = $made.encryption.key, $made.signature.key | ForEach-Object { [System.Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($_)) }
    $script:NamesOfTheKeysOfTheTests += $names
    $encryption = [Convert]::FromBase64String($made.encryption.publicKey)
    $signature = [Convert]::FromBase64String($made.signature.publicKey)
    $end.status -eq 0 -and $end.answer -notmatch "`n" -and
    $names[0] -cmatch '^vault-key-encryption-[0-9a-f]{32}$' -and $names[1] -cmatch '^vault-key-signature-[0-9a-f]{32}$' -and
    $encryption.Length -eq 65 -and $encryption[0] -eq 4 -and $signature.Length -eq 65 -and $signature[0] -eq 4
  }

  Test-That 'a second make-asking-keys gives two names that the first did not give' {
    $first = Get-KeysOfTheTests
    $script:Made = $null
    $second = Get-KeysOfTheTests
    $second.encryption.key -ne $first.encryption.key -and $second.signature.key -ne $first.signature.key
  }

  Test-That 'the private half of a key is not exported' {
    $provider = Open-Provider $NameOfTheProvider
    $key = Open-KeyNamedBy $provider ([Convert]::FromBase64String((Get-KeysOfTheTests).encryption.key)) 'encryption'
    $blob = New-Object byte[] 256
    $written = 0
    $status = [CallsOfWindows]::NCryptExportKey($key, [IntPtr]::Zero, 'ECCPRIVATEBLOB', [IntPtr]::Zero, $blob, $blob.Length, [ref]$written, 0)
    [void][CallsOfWindows]::NCryptFreeObject($key)
    [void][CallsOfWindows]::NCryptFreeObject($provider)
    $status -ne 0
  }

  Test-That 'what the key agrees on with a key of the software is what the software derives' {
    $made = Get-KeysOfTheTests
    $other = [System.Security.Cryptography.ECDiffieHellmanCng]::new(256)
    $blob = $other.Key.Export([System.Security.Cryptography.CngKeyBlobFormat]::EccPublicBlob)
    $provider = Open-Provider $NameOfTheProvider
    $key = Open-KeyNamedBy $provider ([Convert]::FromBase64String($made.encryption.key)) 'encryption'
    $agreed = Get-WhatTwoKeysAgreeOn $provider $key ([byte[]](@(4) + $blob[8..71]))
    $ofTheHelper = [byte[]](@(0x45, 0x43, 0x4B, 0x31, 32, 0, 0, 0) + [Convert]::FromBase64String($made.encryption.publicKey)[1..64])
    $public = [System.Security.Cryptography.CngKey]::Import($ofTheHelper, [System.Security.Cryptography.CngKeyBlobFormat]::EccPublicBlob)
    [void][CallsOfWindows]::NCryptFreeObject($key)
    [void][CallsOfWindows]::NCryptFreeObject($provider)
    (ConvertTo-Hex ([System.Security.Cryptography.SHA256]::Create().ComputeHash($agreed))) -eq (ConvertTo-Hex $other.DeriveKeyMaterial($public))
  }

  Test-That 'the key of a ciphertext is HKDF with SHA-256, as test case 1 of RFC 5869 gives it' {
    $key = Get-KeyOfTheCiphertext (ConvertFrom-Hex ('0b' * 22)) (ConvertFrom-Hex '000102030405060708090a0b0c') (ConvertFrom-Hex 'f0f1f2f3f4f5f6f7f8f9')
    (ConvertTo-Hex $key) -eq '3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf'
  }

  Test-That 'a ciphertext of AES-256-GCM opens as the test case of its specification with a key of 256 bits and authenticated data gives it' {
    $opened = Invoke-AesGcm 'open' (ConvertFrom-Hex 'feffe9928665731c6d6a8f9467308308feffe9928665731c6d6a8f9467308308') @{
      nonce          = ConvertFrom-Hex 'cafebabefacedbaddecaf888'
      text           = ConvertFrom-Hex '522dc1f099567d07f47f37a32a84427d643a8cdcbfe5c0c97598a2bd2555d1aa8cb08e48590dbb3da7b08b1056828838c5f61e6393ba7a0abcc9f662'
      tag            = ConvertFrom-Hex '76fc6ece0f4e1768cddf8853bb2d551b'
      associatedData = ConvertFrom-Hex 'feedfacedeadbeeffeedfacedeadbeefabaddad2'
    }
    (ConvertTo-Hex $opened) -eq 'd9313225f88406e5a55909c5aff5269a86a7a9531534f7da2e4c303d8a318a721c3c0c95956809532fcf0e2449a6b525b16aedf5aa0de657ba637b39'
  }

  Test-That 'open ends with 0 and answers in the field opened, in base64, the text that was sealed to the key' {
    $end = Get-EndOfAsking 'open' (Get-RequestToOpen)
    $opened = [Convert]::FromBase64String(($end.answer | ConvertFrom-Json).opened)
    $end.status -eq 0 -and [System.Text.Encoding]::UTF8.GetString($opened) -eq 'the value of a key'
  }

  Test-That 'open ends with 4 and answers no text when the authenticated data is another, a byte of the ciphertext is another, the ciphertext is shorter than a nonce and a tag, or the key is another one of this program' {
    $otherData = Get-RequestToOpen
    $otherData.associatedData = ConvertTo-Base64OfText 'other fields'
    $otherByte = Get-RequestToOpen
    $bytes = [Convert]::FromBase64String($otherByte.sealed)
    $bytes[14] = $bytes[14] -bxor 1
    $otherByte.sealed = [Convert]::ToBase64String($bytes)
    $short = Get-RequestToOpen
    $short.sealed = [Convert]::ToBase64String((New-Object byte[] 27))
    $otherKey = Get-RequestToOpen
    $script:Made = $null
    $otherKey.key = (Get-KeysOfTheTests).encryption.key
    Test-ThatEachEndsWith 4 ($otherData, $otherByte, $short, $otherKey | ForEach-Object { Get-EndOfAsking 'open' $_ })
  }

  Test-That 'open and sign end with 1 for a key that the provider holds under a name that this program did not give, and say that the key is not one of this program' {
    $toOpen = Get-RequestSealedToAKeyOfAnotherProgram
    $toSign = Get-RequestToSign
    $toSign.key = $toOpen.key
    $ends = (Get-EndOfAsking 'open' $toOpen), (Get-EndOfAsking 'sign' $toSign)
    (Test-ThatEachEndsWith 1 $ends) -and @($ends | Where-Object { $_.said -ne 'the key is not one that this program made' }).Count -eq 0
  }

  Test-That 'open and sign end with 1 for a name of this program that the provider does not hold' {
    $toOpen = Get-RequestToOpen
    $toOpen.key = ConvertTo-Base64OfText ('vault-key-encryption-' + ('0' * 32))
    $toSign = Get-RequestToSign
    $toSign.key = ConvertTo-Base64OfText ('vault-key-signature-' + ('0' * 32))
    Test-ThatEachEndsWith 1 (Get-EndOfAsking 'open' $toOpen), (Get-EndOfAsking 'sign' $toSign)
  }

  Test-That 'open ends with 1 for the key that signs, and sign ends with 1 for the key that opens' {
    $made = Get-KeysOfTheTests
    $toOpen = Get-RequestToOpen
    $toOpen.key = $made.signature.key
    $toSign = Get-RequestToSign
    $toSign.key = $made.encryption.key
    Test-ThatEachEndsWith 1 (Get-EndOfAsking 'open' $toOpen), (Get-EndOfAsking 'sign' $toSign)
  }

  Test-That 'open ends with 2 when the key of the peer is no P-256 key' {
    $request = Get-RequestToOpen
    $request.publicKeyOfThePeer = [Convert]::ToBase64String((New-Object byte[] 65))
    Test-ThatEachEndsWith 2 (Get-EndOfAsking 'open' $request)
  }

  Test-That 'open and sign end with 2 for a request that is no JSON, that is JSON and no object, that lacks a field, and whose field is no base64' {
    $withoutAField = Get-RequestToOpen
    $withoutAField.Remove('associatedData')
    $withoutBase64 = Get-RequestToOpen
    $withoutBase64.salt = 'not base64!'
    $withoutAText = Get-RequestToSign
    $withoutAText.Remove('text')
    Test-ThatEachEndsWith 2 @(
      (Get-EndOf @('open') 'not json' $ScreenThatIsOpen), (Get-EndOf @('sign') 'not json' $ScreenThatIsOpen),
      (Get-EndOf @('open') '[1, 2]' $ScreenThatIsOpen), (Get-EndOf @('sign') '5' $ScreenThatIsOpen),
      (Get-EndOfAsking 'open' $withoutAField), (Get-EndOfAsking 'open' $withoutBase64), (Get-EndOfAsking 'sign' $withoutAText)
    )
  }

  Test-That 'sign ends with 0 and answers in the field signature, in base64, 64 bytes that the public key verifies for the SHA-256 hash of the text' {
    $made = Get-KeysOfTheTests
    $end = Get-EndOfAsking 'sign' (Get-RequestToSign)
    $signature = [Convert]::FromBase64String(($end.answer | ConvertFrom-Json).signature)
    $blob = [byte[]](@(0x45, 0x43, 0x53, 0x31, 32, 0, 0, 0) + [Convert]::FromBase64String($made.signature.publicKey)[1..64])
    $verifier = [System.Security.Cryptography.ECDsaCng]::new([System.Security.Cryptography.CngKey]::Import($blob, [System.Security.Cryptography.CngKeyBlobFormat]::EccPublicBlob))
    $hash = [System.Security.Cryptography.SHA256]::Create().ComputeHash([System.Text.Encoding]::UTF8.GetBytes('a text to sign'))
    $end.status -eq 0 -and $signature.Length -eq 64 -and $verifier.VerifyHash($hash, $signature)
  }

  Test-That 'make and agree end with 1 and say that this computer has no key that asks for the presence of a person' {
    $ends = (Get-EndOf @('make') '' $ScreenThatIsOpen), (Get-EndOf @('agree') '{}' $ScreenThatIsOpen)
    (Test-ThatEachEndsWith 1 $ends) -and @($ends | Where-Object { $_.said -notmatch 'no key that asks for the presence of a person' }).Count -eq 0
  }

  Test-That 'no act, an act that is not of the list, an act in other letters and two acts end with 2 and say how the program is used' {
    $ends = @(), @('close'), @('OPEN'), @('open', 'sign') | ForEach-Object { Get-EndOf $_ '{}' $ScreenThatIsOpen }
    (Test-ThatEachEndsWith 2 $ends) -and @($ends | Where-Object { $_.said -notmatch '^usage: vault-key-presence' }).Count -eq 0
  }

  Test-That 'a screen that is locked, a state that is not known, a session that no screen shows and no session end each act with 5' {
    $screens = @{ connection = 0; flags = 0 }, @{ connection = 0; flags = -1 }, @{ connection = 4; flags = 1 }, (Get-ScreenOf $NoSessionAtTheScreen)
    $ends = foreach ($screen in $screens) {
      foreach ($act in 'make', 'agree', 'make-asking-keys', 'sign', 'open') { Get-EndOf @($act) '{}' $screen }
    }
    $ends.Count -eq 20 -and (Test-ThatEachEndsWith 5 $ends)
  }

  Test-That 'behind a locked screen the input is not read and the provider is not asked' {
    $script:TheInputWasRead = $false
    $end = Get-EndOfTheHelper @('open') @{
      provider = $AProviderThatIsNotThere
      screen   = { @{ connection = 0; flags = 0 } }
      asked    = { $script:TheInputWasRead = $true; '{}' }
    }
    $end.status -eq 5 -and -not $script:TheInputWasRead
  }

  Test-That 'an act that is not of the list ends with 2 behind a locked screen too' {
    Test-ThatEachEndsWith 2 (Get-EndOf @('close') '' @{ connection = 0; flags = 0 })
  }

  Test-That 'the session of the person is the one of the process, and for a process of session 0 the one at the screen when it is of the same user, and none when it is of another' {
    $atTheScreen = @{ session = 3; user = 'The Person' }
    (Select-SessionOfThePerson 2 $atTheScreen 'someone') -eq 2 -and
    (Select-SessionOfThePerson 0 $atTheScreen 'the person') -eq 3 -and
    (Select-SessionOfThePerson 0 $atTheScreen 'someone') -eq $NoSessionAtTheScreen -and
    (Select-SessionOfThePerson 0 @{ session = $NoSessionAtTheScreen; user = '' } 'someone') -eq $NoSessionAtTheScreen
  }

  Test-That 'the state of the screen of the person is read from Windows as two numbers' {
    $screen = Get-ScreenOfThePerson
    $screen.connection -is [int] -and $screen.flags -is [int]
  }

  Test-That 'the program started with two acts ends with 2 and writes how it is used' {
    $end = Get-EndOfStarting (Join-Path $PSScriptRoot 'main.ps1'), 'open', 'sign'
    $end.status -eq 2 -and $end.said -match 'usage: vault-key-presence'
  }

  if ($NameOfTheProvider -ne $AProviderThatIsNotThere) {
    Test-That 'these tests, run with a provider that the computer does not have, name the tests that do not hold and end with 1' {
      $end = Get-EndOfStarting $PSCommandPath, '-NameOfTheProvider', $AProviderThatIsNotThere
      $end.status -eq 1 -and $end.said -match 'FAILED: make-asking-keys ends with 0'
    }
  }
}
finally { Remove-KeysOfTheTests }

"passed: $script:Passed of $CountOfTheTests, failed: $($script:Failed.Count)"
$script:Failed | ForEach-Object { "FAILED: $_" }
if ($script:Passed -ne $CountOfTheTests) { exit 1 }
exit 0
