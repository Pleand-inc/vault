$ErrorActionPreference = 'Stop'

$ProviderOfTheTpm = 'Microsoft Platform Crypto Provider'
$StatusOfAMisuse = 2
$StatusOfAFailure = 1
$StatusOfACiphertextThatDoesNotOpen = 4
$StatusOfALockedScreen = 5
$OverwriteNoKey = 0
$TagOfTheCiphertextIsWrong = 0xC000A002
$InformationOfASession = 25
$NameOfTheUserOfASession = 5
$ASessionThatAScreenShows = 0
$ASessionThatIsNotLocked = 1
$NoSessionAtTheScreen = -1
$PlaceOfTheConnectionOfASession = 12
$PlaceOfTheFlagsOfASession = 16
$Acts = 'make', 'agree', 'make-asking-keys', 'sign', 'open'
$Usage = 'usage: vault-key-presence make | agree | make-asking-keys | sign | open'
$BytesOfANonce = 12
$BytesOfATag = 16
$BytesOfACoordinate = 32

Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
[StructLayout(LayoutKind.Sequential)]
public struct ModeOfAnAuthenticatedCipher {
  public int Size;
  public int Version;
  public IntPtr Nonce;
  public int BytesOfTheNonce;
  public IntPtr AuthenticatedData;
  public int BytesOfTheAuthenticatedData;
  public IntPtr Tag;
  public int BytesOfTheTag;
  public IntPtr MacContext;
  public int BytesOfTheMacContext;
  public int BytesOfTheAad;
  public long BytesOfTheData;
  public int Flags;
}
public static class CallsOfWindows {
  [DllImport("ncrypt.dll", CharSet = CharSet.Unicode)] public static extern int NCryptOpenStorageProvider(out IntPtr provider, string name, int flags);
  [DllImport("ncrypt.dll", CharSet = CharSet.Unicode)] public static extern int NCryptCreatePersistedKey(IntPtr provider, out IntPtr key, string algorithm, string name, int legacy, int flags);
  [DllImport("ncrypt.dll", CharSet = CharSet.Unicode)] public static extern int NCryptOpenKey(IntPtr provider, out IntPtr key, string name, int legacy, int flags);
  [DllImport("ncrypt.dll")] public static extern int NCryptFinalizeKey(IntPtr key, int flags);
  [DllImport("ncrypt.dll", CharSet = CharSet.Unicode)] public static extern int NCryptExportKey(IntPtr key, IntPtr exportKey, string blobType, IntPtr parameters, byte[] output, int size, out int written, int flags);
  [DllImport("ncrypt.dll", CharSet = CharSet.Unicode)] public static extern int NCryptImportKey(IntPtr provider, IntPtr importKey, string blobType, IntPtr parameters, out IntPtr key, byte[] data, int size, int flags);
  [DllImport("ncrypt.dll")] public static extern int NCryptSecretAgreement(IntPtr privateKey, IntPtr publicKey, out IntPtr secret, int flags);
  [DllImport("ncrypt.dll", CharSet = CharSet.Unicode)] public static extern int NCryptDeriveKey(IntPtr secret, string kdf, IntPtr parameters, byte[] output, int size, out int written, int flags);
  [DllImport("ncrypt.dll")] public static extern int NCryptSignHash(IntPtr key, IntPtr padding, byte[] hash, int hashSize, byte[] signature, int size, out int written, int flags);
  [DllImport("ncrypt.dll")] public static extern int NCryptDeleteKey(IntPtr key, int flags);
  [DllImport("ncrypt.dll")] public static extern int NCryptFreeObject(IntPtr handle);
  [DllImport("bcrypt.dll", CharSet = CharSet.Unicode)] public static extern int BCryptOpenAlgorithmProvider(out IntPtr algorithm, string id, string implementation, int flags);
  [DllImport("bcrypt.dll", CharSet = CharSet.Unicode)] public static extern int BCryptSetProperty(IntPtr handle, string property, byte[] input, int size, int flags);
  [DllImport("bcrypt.dll")] public static extern int BCryptGenerateSymmetricKey(IntPtr algorithm, out IntPtr key, IntPtr keyObject, int keyObjectSize, byte[] secret, int secretSize, int flags);
  [DllImport("bcrypt.dll")] public static extern int BCryptDecrypt(IntPtr key, byte[] input, int inputSize, ref ModeOfAnAuthenticatedCipher mode, byte[] iv, int ivSize, byte[] output, int outputSize, out int written, int flags);
  [DllImport("bcrypt.dll")] public static extern int BCryptEncrypt(IntPtr key, byte[] input, int inputSize, ref ModeOfAnAuthenticatedCipher mode, byte[] iv, int ivSize, byte[] output, int outputSize, out int written, int flags);
  [DllImport("bcrypt.dll")] public static extern int BCryptDestroyKey(IntPtr key);
  [DllImport("bcrypt.dll")] public static extern int BCryptCloseAlgorithmProvider(IntPtr algorithm, int flags);
  [DllImport("kernel32.dll")] public static extern int WTSGetActiveConsoleSessionId();
  [DllImport("wtsapi32.dll")] public static extern bool WTSQuerySessionInformationW(IntPtr server, int session, int kind, out IntPtr buffer, out int bytes);
  [DllImport("wtsapi32.dll")] public static extern void WTSFreeMemory(IntPtr memory);
}
'@

class FailureOfTheHelper : System.Exception {
  [int]$Status
  FailureOfTheHelper([int]$status, [string]$message) : base($message) { $this.Status = $status }
}

function Stop-With([int]$status, [string]$message) {
  throw [FailureOfTheHelper]::new($status, $message)
}

function Assert-Done([string]$call, [int]$status) {
  if ($status -ne 0) {
    Stop-With $StatusOfAFailure ('{0} answered 0x{1:X8}' -f $call, $status)
  }
}

function Read-Session([int]$session, [int]$kind) {
  $buffer = [IntPtr]::Zero
  $bytes = 0
  if (-not [CallsOfWindows]::WTSQuerySessionInformationW([IntPtr]::Zero, $session, $kind, [ref]$buffer, [ref]$bytes)) {
    Stop-With $StatusOfAFailure "the state of the session $session was not read"
  }
  $buffer
}

function Get-ScreenOf([int]$session) {
  if ($session -eq $NoSessionAtTheScreen) {
    return @{ connection = $NoSessionAtTheScreen; flags = $NoSessionAtTheScreen }
  }
  $buffer = Read-Session $session $InformationOfASession
  try {
    @{
      connection = [System.Runtime.InteropServices.Marshal]::ReadInt32($buffer, $PlaceOfTheConnectionOfASession)
      flags      = [System.Runtime.InteropServices.Marshal]::ReadInt32($buffer, $PlaceOfTheFlagsOfASession)
    }
  }
  finally { [CallsOfWindows]::WTSFreeMemory($buffer) }
}

function Get-UserOf([int]$session) {
  if ($session -eq $NoSessionAtTheScreen) { return '' }
  $buffer = Read-Session $session $NameOfTheUserOfASession
  try { [System.Runtime.InteropServices.Marshal]::PtrToStringUni($buffer) }
  finally { [CallsOfWindows]::WTSFreeMemory($buffer) }
}

function Select-SessionOfThePerson([int]$own, [hashtable]$atTheScreen, [string]$person) {
  if ($own -ne 0) { return $own }
  if ($atTheScreen.user -ne $person) { return $NoSessionAtTheScreen }
  $atTheScreen.session
}

function Get-ScreenOfThePerson {
  $atTheScreen = [CallsOfWindows]::WTSGetActiveConsoleSessionId()
  $own = [System.Diagnostics.Process]::GetCurrentProcess().SessionId
  Get-ScreenOf (Select-SessionOfThePerson $own @{ session = $atTheScreen; user = Get-UserOf $atTheScreen } ([Environment]::UserName))
}

function Assert-TheScreenIsOpen([hashtable]$screen) {
  if ($screen.connection -ne $ASessionThatAScreenShows -or $screen.flags -ne $ASessionThatIsNotLocked) {
    Stop-With $StatusOfALockedScreen 'the screen of this computer is locked'
  }
}

function Open-Provider([string]$name) {
  $provider = [IntPtr]::Zero
  Assert-Done 'NCryptOpenStorageProvider' ([CallsOfWindows]::NCryptOpenStorageProvider([ref]$provider, $name, 0))
  $provider
}

function Get-PublicKey([IntPtr]$key) {
  $blob = New-Object byte[] 72
  $written = 0
  Assert-Done 'NCryptExportKey' ([CallsOfWindows]::NCryptExportKey($key, [IntPtr]::Zero, 'ECCPUBLICBLOB', [IntPtr]::Zero, $blob, $blob.Length, [ref]$written, 0))
  if ($written -ne $blob.Length) { Stop-With $StatusOfAFailure "the public key has $written bytes" }
  [byte[]](@(4) + $blob[8..71])
}

function New-NameOfAKey([string]$use) {
  $random = New-Object byte[] 16
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($random)
  'vault-key-{0}-{1}' -f $use, (-join ($random | ForEach-Object { $_.ToString('x2') }))
}

function New-Key([IntPtr]$provider, [string]$algorithm, [string]$use) {
  $name = New-NameOfAKey $use
  $key = [IntPtr]::Zero
  Assert-Done 'NCryptCreatePersistedKey' ([CallsOfWindows]::NCryptCreatePersistedKey($provider, [ref]$key, $algorithm, $name, 0, $OverwriteNoKey))
  try {
    Assert-Done 'NCryptFinalizeKey' ([CallsOfWindows]::NCryptFinalizeKey($key, 0))
    [ordered]@{
      key       = [Convert]::ToBase64String([System.Text.Encoding]::UTF8.GetBytes($name))
      publicKey = [Convert]::ToBase64String((Get-PublicKey $key))
    }
  }
  finally { [void][CallsOfWindows]::NCryptFreeObject($key) }
}

function New-AskingKeys([IntPtr]$provider) {
  [ordered]@{
    encryption = New-Key $provider 'ECDH_P256' 'encryption'
    signature  = New-Key $provider 'ECDSA_P256' 'signature'
  }
}

function Get-Field($request, [string]$field) {
  $base64 = $request.PSObject.Properties[$field].Value
  if ($base64 -isnot [string]) { Stop-With $StatusOfAMisuse "the request has no text in the field $field" }
  try { , [Convert]::FromBase64String($base64) }
  catch { Stop-With $StatusOfAMisuse "the field $field is no base64" }
}

function Get-Fields($request, [string[]]$fields) {
  $asked = @{}
  foreach ($field in $fields) { $asked[$field] = Get-Field $request $field }
  $asked
}

function Open-KeyNamedBy([IntPtr]$provider, [byte[]]$handle, [string]$use) {
  $name = [System.Text.Encoding]::UTF8.GetString($handle)
  if ($name -cnotmatch "^vault-key-$use-[0-9a-f]{32}`$") {
    Stop-With $StatusOfAFailure 'the key is not one that this program made'
  }
  $key = [IntPtr]::Zero
  $status = [CallsOfWindows]::NCryptOpenKey($provider, [ref]$key, $name, 0, 0)
  if ($status -ne 0) {
    Stop-With $StatusOfAFailure ('the key is not of this computer: NCryptOpenKey answered 0x{0:X8}' -f $status)
  }
  $key
}

function Get-WhatTwoKeysAgreeOn([IntPtr]$provider, [IntPtr]$own, [byte[]]$publicKeyOfThePeer) {
  if ($publicKeyOfThePeer.Length -ne 65 -or $publicKeyOfThePeer[0] -ne 4) {
    Stop-With $StatusOfAMisuse 'the key of the peer is no P-256 key'
  }
  $blob = [byte[]](@(0x45, 0x43, 0x4B, 0x31, $BytesOfACoordinate, 0, 0, 0) + $publicKeyOfThePeer[1..64])
  $peer = [IntPtr]::Zero
  $status = [CallsOfWindows]::NCryptImportKey($provider, [IntPtr]::Zero, 'ECCPUBLICBLOB', [IntPtr]::Zero, [ref]$peer, $blob, $blob.Length, 0)
  if ($status -ne 0) { Stop-With $StatusOfAMisuse 'the key of the peer is no P-256 key' }
  try {
    $secret = [IntPtr]::Zero
    Assert-Done 'NCryptSecretAgreement' ([CallsOfWindows]::NCryptSecretAgreement($own, $peer, [ref]$secret, 0))
    try {
      $agreed = New-Object byte[] $BytesOfACoordinate
      $written = 0
      Assert-Done 'NCryptDeriveKey' ([CallsOfWindows]::NCryptDeriveKey($secret, 'TRUNCATE', [IntPtr]::Zero, $agreed, $agreed.Length, [ref]$written, 0))
      [Array]::Reverse($agreed)
      , $agreed
    }
    finally { [void][CallsOfWindows]::NCryptFreeObject($secret) }
  }
  finally { [void][CallsOfWindows]::NCryptFreeObject($peer) }
}

function Get-KeyOfTheCiphertext([byte[]]$agreed, [byte[]]$salt, [byte[]]$info) {
  $extracting = [System.Security.Cryptography.HMACSHA256]::new($salt)
  $extracted = $extracting.ComputeHash($agreed)
  $expanding = [System.Security.Cryptography.HMACSHA256]::new($extracted)
  $key = $expanding.ComputeHash([byte[]]($info + @(1)))
  [Array]::Clear($extracted, 0, $extracted.Length)
  , $key
}

function Copy-ToMemory([byte[]]$bytes) {
  $memory = [System.Runtime.InteropServices.Marshal]::AllocHGlobal([Math]::Max($bytes.Length, 1))
  [System.Runtime.InteropServices.Marshal]::Copy($bytes, 0, $memory, $bytes.Length)
  $memory
}

function Invoke-AesGcm([string]$act, [byte[]]$key, [hashtable]$parts) {
  $algorithm = [IntPtr]::Zero
  Assert-Done 'BCryptOpenAlgorithmProvider' ([CallsOfWindows]::BCryptOpenAlgorithmProvider([ref]$algorithm, 'AES', [NullString]::Value, 0))
  $mode = [System.Text.Encoding]::Unicode.GetBytes("ChainingModeGCM`0")
  $keyOfWindows = [IntPtr]::Zero
  $nonce = Copy-ToMemory $parts.nonce
  $authenticated = Copy-ToMemory $parts.associatedData
  $tag = Copy-ToMemory $parts.tag
  try {
    Assert-Done 'BCryptSetProperty' ([CallsOfWindows]::BCryptSetProperty($algorithm, 'ChainingMode', $mode, $mode.Length, 0))
    Assert-Done 'BCryptGenerateSymmetricKey' ([CallsOfWindows]::BCryptGenerateSymmetricKey($algorithm, [ref]$keyOfWindows, [IntPtr]::Zero, 0, $key, $key.Length, 0))
    $cipher = New-Object ModeOfAnAuthenticatedCipher
    $cipher.Size = [System.Runtime.InteropServices.Marshal]::SizeOf([type][ModeOfAnAuthenticatedCipher])
    $cipher.Version = 1
    $cipher.Nonce = $nonce
    $cipher.BytesOfTheNonce = $parts.nonce.Length
    $cipher.AuthenticatedData = $authenticated
    $cipher.BytesOfTheAuthenticatedData = $parts.associatedData.Length
    $cipher.Tag = $tag
    $cipher.BytesOfTheTag = $parts.tag.Length
    $output = New-Object byte[] $parts.text.Length
    $written = 0
    if ($act -eq 'open') {
      $status = [CallsOfWindows]::BCryptDecrypt($keyOfWindows, $parts.text, $parts.text.Length, [ref]$cipher, $null, 0, $output, $output.Length, [ref]$written, 0)
      if ($status -eq $TagOfTheCiphertextIsWrong) {
        Stop-With $StatusOfACiphertextThatDoesNotOpen 'the ciphertext was not opened'
      }
      Assert-Done 'BCryptDecrypt' $status
      return , $output
    }
    Assert-Done 'BCryptEncrypt' ([CallsOfWindows]::BCryptEncrypt($keyOfWindows, $parts.text, $parts.text.Length, [ref]$cipher, $null, 0, $output, $output.Length, [ref]$written, 0))
    $tagOfTheSealed = New-Object byte[] $parts.tag.Length
    [System.Runtime.InteropServices.Marshal]::Copy($tag, $tagOfTheSealed, 0, $tagOfTheSealed.Length)
    , [byte[]]($output + $tagOfTheSealed)
  }
  finally {
    if ($keyOfWindows -ne [IntPtr]::Zero) { [void][CallsOfWindows]::BCryptDestroyKey($keyOfWindows) }
    [void][CallsOfWindows]::BCryptCloseAlgorithmProvider($algorithm, 0)
    [System.Runtime.InteropServices.Marshal]::FreeHGlobal($nonce)
    [System.Runtime.InteropServices.Marshal]::FreeHGlobal($authenticated)
    [System.Runtime.InteropServices.Marshal]::FreeHGlobal($tag)
  }
}

function Open-Sealed([IntPtr]$provider, $request) {
  $asked = Get-Fields $request 'key', 'publicKeyOfThePeer', 'salt', 'info', 'sealed', 'associatedData'
  $sealed = $asked.sealed
  if ($sealed.Length -lt $BytesOfANonce + $BytesOfATag) {
    Stop-With $StatusOfACiphertextThatDoesNotOpen 'the ciphertext was not opened'
  }
  $own = Open-KeyNamedBy $provider $asked.key 'encryption'
  try { $agreed = Get-WhatTwoKeysAgreeOn $provider $own $asked.publicKeyOfThePeer }
  finally { [void][CallsOfWindows]::NCryptFreeObject($own) }
  $key = Get-KeyOfTheCiphertext $agreed $asked.salt $asked.info
  [Array]::Clear($agreed, 0, $agreed.Length)
  $endOfTheText = $sealed.Length - $BytesOfATag
  $text = New-Object byte[] ($endOfTheText - $BytesOfANonce)
  [Array]::Copy($sealed, $BytesOfANonce, $text, 0, $text.Length)
  try {
    $opened = Invoke-AesGcm 'open' $key @{
      nonce          = [byte[]]$sealed[0..($BytesOfANonce - 1)]
      text           = $text
      tag            = [byte[]]$sealed[$endOfTheText..($sealed.Length - 1)]
      associatedData = $asked.associatedData
    }
  }
  finally { [Array]::Clear($key, 0, $key.Length) }
  [ordered]@{ opened = [Convert]::ToBase64String($opened) }
}

function Read-WhatIsAsked([string]$act) {
  if ($act -cin 'open', 'sign') { return [Console]::In.ReadToEnd() }
  ''
}

function Get-Signature([IntPtr]$provider, $request) {
  $asked = Get-Fields $request 'key', 'text'
  $key = Open-KeyNamedBy $provider $asked.key 'signature'
  try {
    $hash = [System.Security.Cryptography.SHA256]::Create().ComputeHash($asked.text)
    $signature = New-Object byte[] (2 * $BytesOfACoordinate)
    $written = 0
    Assert-Done 'NCryptSignHash' ([CallsOfWindows]::NCryptSignHash($key, [IntPtr]::Zero, $hash, $hash.Length, $signature, $signature.Length, [ref]$written, 0))
    [ordered]@{ signature = [Convert]::ToBase64String($signature) }
  }
  finally { [void][CallsOfWindows]::NCryptFreeObject($key) }
}

function Read-Request([string]$asked) {
  try { $request = $asked | ConvertFrom-Json }
  catch { $request = $null }
  if ($request -isnot [System.Management.Automation.PSCustomObject]) {
    Stop-With $StatusOfAMisuse 'the request is no JSON object'
  }
  $request
}

function Get-Answer([string]$act, [string]$asked, [string]$nameOfTheProvider) {
  switch -CaseSensitive ($act) {
    'make-asking-keys' { $answer = { param($provider) New-AskingKeys $provider } }
    'open' { $request = Read-Request $asked; $answer = { param($provider) Open-Sealed $provider $request } }
    'sign' { $request = Read-Request $asked; $answer = { param($provider) Get-Signature $provider $request } }
    { $_ -cin 'make', 'agree' } { Stop-With $StatusOfAFailure 'this computer has no key that asks for the presence of a person' }
    default { Stop-With $StatusOfAMisuse $Usage }
  }
  $provider = Open-Provider $nameOfTheProvider
  try { (& $answer $provider) | ConvertTo-Json -Compress }
  finally { [void][CallsOfWindows]::NCryptFreeObject($provider) }
}

function Get-EndOfTheHelper([string[]]$arguments, [hashtable]$surroundings) {
  try {
    if ($arguments.Count -ne 1 -or $arguments[0] -cnotin $Acts) { Stop-With $StatusOfAMisuse $Usage }
    Assert-TheScreenIsOpen (& $surroundings.screen)
    @{ status = 0; answer = Get-Answer $arguments[0] (& $surroundings.asked $arguments[0]) $surroundings.provider }
  }
  catch [FailureOfTheHelper] { @{ status = $_.Exception.Status; said = $_.Exception.Message } }
  catch { @{ status = $StatusOfAFailure; said = $_.Exception.GetBaseException().Message } }
}

function Invoke-Helper([string[]]$arguments) {
  $end = Get-EndOfTheHelper $arguments @{
    provider = $ProviderOfTheTpm
    screen   = { Get-ScreenOfThePerson }
    asked    = { param($act) Read-WhatIsAsked $act }
  }
  if ($end.status -eq 0) { [Console]::Out.WriteLine($end.answer) } else { [Console]::Error.WriteLine($end.said) }
  $end.status
}

if ($MyInvocation.InvocationName -ne '.') {
  exit (Invoke-Helper $args)
}
