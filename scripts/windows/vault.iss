; vault 의 Windows 설치 파일 (Inno Setup 6.3+). scripts/build-installer.ps1 이 부른다:
;
;   ISCC /DStageDir=<vault.exe, THIRD-PARTY-NOTICES.txt 와 extension\ 이 있는 폴더> /DAppVersion=1.1.N /DOutputDir=<출력 폴더> vault.iss
;
; scripts/install.ps1 과 같은 곳에 같은 것을 둔다. 다른 점은 Chrome 연결이다. install.ps1 은 실행한 사용자의 HKCU 에
; 등록하지만, 이 설치 파일은 관리자 권한으로 돌므로 HKLM 에 등록하고 호스트 설정 파일도 Program Files 에 둔다.
; 그래서 이 PC 의 모든 사용자에게 적용되고, 호스트 설정까지 관리자만 바꿀 수 있다. (HKCU 등록이 있으면 Chrome 은
; 그쪽을 먼저 본다 — 사용자가 따로 vault chrome connect 를 했다면 그것이 쓰인다.)
;
; 호스트 설정의 path 는 "vault.exe" 다. Windows 의 Chrome 은 상대 경로를 설정 파일이 있는 폴더 기준으로 푼다.
; 이 파일은 UTF-8 BOM 으로 저장한다 (Inno Setup 이 한글을 바르게 읽도록).

#ifndef AppVersion
  #error /DAppVersion=1.1.N 을 넘기세요 (scripts/build-installer.ps1)
#endif
#ifndef StageDir
  #error /DStageDir=<폴더> 를 넘기세요 (scripts/build-installer.ps1)
#endif
#ifndef OutputDir
  #define OutputDir "."
#endif

#define EnvKey "SYSTEM\CurrentControlSet\Control\Session Manager\Environment"
#define HostKey "Software\Google\Chrome\NativeMessagingHosts\com.pleand.vault"

[Setup]
AppId={{8C1F2A5E-4B7D-4E8A-9F3C-2D6B1A0E7C55}
AppName=vault
AppVersion={#AppVersion}
AppVerName=vault {#AppVersion}
AppPublisher=Pleand
VersionInfoVersion={#AppVersion}
DefaultDirName={autopf}\vault
DisableDirPage=yes
DisableProgramGroupPage=yes
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
ChangesEnvironment=yes
CloseApplications=yes
OutputDir={#OutputDir}
OutputBaseFilename=vault-setup-{#AppVersion}
Compression=lzma2
SolidCompression=yes
WizardStyle=modern
UninstallDisplayName=vault
UninstallDisplayIcon={app}\vault.exe
InfoAfterFile=after-install.txt

[Languages]
#if FileExists(AddBackslash(CompilerPath) + "Languages\Korean.isl")
Name: "ko"; MessagesFile: "compiler:Languages\Korean.isl"
#else
Name: "en"; MessagesFile: "compiler:Default.isl"
#endif

[Files]
Source: "{#StageDir}\vault.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "{#StageDir}\THIRD-PARTY-NOTICES.txt"; DestDir: "{app}"; Flags: ignoreversion
; 확장의 manifest.json(버전)은 다른 파일을 다 놓은 뒤 마지막에 쓴다. 이미 로드된 확장은 버전이 바뀐 것을 보고
; 스스로 다시 로드하므로(extension/src/update.ts), 반쯤 복사된 상태로 다시 로드되지 않게 한다.
Source: "{#StageDir}\extension\*"; Excludes: "\manifest.json"; DestDir: "{app}\extension"; Flags: ignoreversion recursesubdirs createallsubdirs
Source: "{#StageDir}\extension\manifest.json"; DestDir: "{app}\extension"; Flags: ignoreversion
Source: "com.pleand.vault.json"; DestDir: "{app}"; Flags: ignoreversion

[Registry]
Root: HKLM; Subkey: "{#HostKey}"; ValueType: string; ValueName: ""; ValueData: "{app}\com.pleand.vault.json"; Flags: uninsdeletekey
Root: HKLM; Subkey: "{#EnvKey}"; ValueType: expandsz; ValueName: "Path"; ValueData: "{olddata};{app}"; Check: NeedsAddPath(ExpandConstant('{app}'))

[UninstallDelete]
; 자동 업데이트(vault update install)가 관리자 전용 작업 폴더로 쓰는 곳.
Type: filesandordirs; Name: "{app}\update"

[Run]
Filename: "{code:ChromeExe}"; Parameters: "chrome://extensions"; Description: "Chrome 확장 페이지 열기 (처음 한 번 확장을 로드할 때)"; Flags: postinstall nowait skipifsilent runasoriginaluser; Check: HasChrome

[Code]
function SamePath(A, B: string): Boolean;
begin
  Result := CompareText(RemoveBackslashUnlessRoot(A), RemoveBackslashUnlessRoot(B)) = 0;
end;

function NeedsAddPath(Dir: string): Boolean;
var
  Paths, Part: string;
  I: Integer;
begin
  Result := True;
  if not RegQueryStringValue(HKLM, '{#EnvKey}', 'Path', Paths) then
    exit;
  Paths := Paths + ';';
  while Paths <> '' do
  begin
    I := Pos(';', Paths);
    Part := Copy(Paths, 1, I - 1);
    Delete(Paths, 1, I);
    if SamePath(Part, Dir) then
    begin
      Result := False;
      exit;
    end;
  end;
end;

procedure RemovePath(Dir: string);
var
  Paths, Part, Kept: string;
  I: Integer;
begin
  if not RegQueryStringValue(HKLM, '{#EnvKey}', 'Path', Paths) then
    exit;
  Paths := Paths + ';';
  Kept := '';
  while Paths <> '' do
  begin
    I := Pos(';', Paths);
    Part := Copy(Paths, 1, I - 1);
    Delete(Paths, 1, I);
    if (Part <> '') and not SamePath(Part, Dir) then
    begin
      if Kept <> '' then
        Kept := Kept + ';';
      Kept := Kept + Part;
    end;
  end;
  RegWriteExpandStringValue(HKLM, '{#EnvKey}', 'Path', Kept);
end;

function ChromeExe(Param: string): string;
begin
  if not RegQueryStringValue(HKLM, 'SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe', '', Result) then
    if not RegQueryStringValue(HKCU, 'SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\chrome.exe', '', Result) then
      Result := '';
end;

function HasChrome: Boolean;
var
  Exe: string;
begin
  Exe := ChromeExe('');
  Result := (Exe <> '') and FileExists(Exe);
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
begin
  if CurUninstallStep = usPostUninstall then
    RemovePath(ExpandConstant('{app}'));
end;
