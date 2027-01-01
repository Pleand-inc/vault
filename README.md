# vault

각자의 컴퓨터에 두는 개인 비밀번호 금고다. 비밀번호와 API 키를 파일 하나에 암호화해 두고, Chrome 확장이 로그인 폼을 채운다.
AI 코딩 에이전트가 같은 컴퓨터에서 셸을 실행하는 것을 전제로 만들어, 사람이 승인하지 않은 값을 꺼내는 명령이 없다. macOS 와 Windows 에서 돈다.

| 구성 | 위치 | 하는 일 |
|---|---|---|
| `vault` (Rust. macOS 에서는 Swift 도) | `crates/vault/`, `crates/vault-file/`, `crates/vault-key/`, `crates/vault-update/` | 금고 만들기, 항목 넣기·지우기, 비밀번호·복구 키 관리, 명령이 금고의 키를 값을 받지 않고 쓰게 하기, macOS 에서 [인증 앱의 코드로 키 열기](#mac-앞에-없을-때-키-열기-vault-otp-macos), 업데이트. Chrome 확장이 부르는 호스트이기도 하다 |
| Chrome 확장 (TypeScript) | `extension/` | 로그인 폼 채우기, 항목 편집, 사이트의 패스키, 기기 사이에 보내기. [extension/README.md](extension/README.md) |
| 아이폰 앱 (Swift) | `ios/` | 컴퓨터 앞에 없을 때 [내 Mac 이 청한 것을 승인하기](#아이폰에서-승인하기) |
| `release` (Rust) | `crates/vault-release/` | 업데이트에 서명하는 도구 |

`vault` 와 확장은 **같은 금고 파일**을 쓴다. 확장은 파일을 직접 읽지 못하므로 Chrome 이 `vault` 를 native messaging 호스트로
실행하고, 호스트가 암호문 파일을 넘겨준다(`crates/vault/src/host.rs`). 호스트는 마스터 비밀번호를 받지 않고 복호화도 하지 않는다. 읽은 뒤
그 사이 파일이 바뀌었으면 쓰기를 거부하고(지문 비교), 명령의 쓰기와는 파일 잠금으로 순서를 맞춘다. 암호문이 아닌 채로 호스트를 지나는
비밀번호는 [다른 기기에서 승인받은 로그인](#다른-기기의-로그인으로-채우기) 하나의 것뿐이다.

프로그램은 이 저장소의 것 하나이고, 회사마다 다른 빌드가 없다. 회사에서 쓰는 사람은 설치한 뒤에
[회사 서버의 주소를 넣어 연결한다](extension/README.md#회사-계정에-연결).

기기의 항목을 인터넷으로 맞추는 서버는 이 저장소에 없다. 없어도 금고, 확장, `vault key`, 같은 네트워크에서 보내기는 된다. 쓰려면
[직접 운영한다](#금고-서버).

## 믿을지 정하기 전에

- 외부에서 보안 감사를 받은 결과는 이 저장소에 없다.
- 무엇을 막고 무엇을 못 막는지는 [AI 에이전트로부터 무엇을 막고 무엇을 못 막나](#ai-에이전트로부터-무엇을-막고-무엇을-못-막나)에,
  암호화 방식은 [extension/README.md 의 보안 설계](extension/README.md#보안-설계)에 있다.
- 암호화하는 코드는 `extension/src/crypto.ts`, `extension/src/vault.ts` 와 `crates/vault-file/src/` 다. 두 구현이 서로의 금고를 여는지
  `cargo test --locked -p vault-file` 이 확인한다.
- 프로그램이 하는 일은 `specs/` 에, 왜 그런 모양인지는 [docs/decisions.md](docs/decisions.md) 에 적혀 있다.
- 보안 허점을 찾으면 이슈에 쓰지 말고 [비공개로 신고한다](https://github.com/Pleand-inc/vault/security/advisories/new). GitHub 계정이
  있어야 하고, 공개하기 전까지는 신고한 사람과 이 저장소를 관리하는 사람만 본다.

## 설치

길은 둘이다. Chrome 웹 스토어에는 없다.

- **설치 파일.** [릴리스](https://github.com/Pleand-inc/vault/releases)에서 macOS 는 `vault-setup-<버전>.pkg`, Windows 는
  `vault-setup-<버전>.exe` 를 받아 연다. 새 버전은 [같은 곳에서 스스로 찾는다](#업데이트). 처음 열 때의 경고는
  [설치 파일 만들기](#설치-파일-만들기)에 있다. 릴리스가 아직 없으면 소스에서 설치한다.
- **소스.** 아래의 도구로 빌드한다.

어느 길이든 마지막에 [Chrome 에 확장을 넣는다](#chrome-에-확장-넣기).

### 필요한 도구

소스에서 설치하거나 설치 파일을 만들 때 쓴다.

- Git
- Rust. `rustup` 이 `rust-toolchain.toml` 에 적힌 버전을 받는다. Windows 에서는 Visual Studio 의 C++ 빌드 도구도 있어야 한다.
- Node.js 22.18 이상. fnm 이 있으면 설치 스크립트가 `extension/.node-version` 에 적힌 버전을 받아 쓰고, 없으면 PATH 의 `node` 를 쓴다.
- macOS 에서는 Swift 6.3 이상(Xcode 명령줄 도구). `vault` 를 빌드하는 데 쓴다. 없으면 빌드가 실패하고 아무것도 설치되지 않는다.

Windows 는 `winget install Git.Git Rustlang.Rustup Schniz.fnm` 으로 앞의 셋을 갖출 수 있다.

### macOS

```zsh
git clone https://github.com/Pleand-inc/vault.git
cd vault
./scripts/install.sh              # 처음 설치. 파일을 놓는 단계에서 sudo 가 비밀번호를 묻는다
git pull && ./scripts/install.sh  # 새 소스로 업데이트
```

프로그램은 root 만 바꿀 수 있는 `/Library/Application Support/vault/bin` 에 놓이고, `/usr/local/bin/vault` 는 그 프로그램으로 가는 링크다.
`/usr/local/bin` 이 이미 있으면 그 폴더의 소유자는 바뀌지 않는다.

예전 버전을 설치한 맥에서는 `install.sh`, 설치 파일, `vault update install` 이 모두 마지막에 같은 정리를 한다.

- 예전 버전이 설치한 `vault-key`, `vault-key-code`, `vault-key-presence` 가 있으면 지운다. 키를 쥔 프로세스는 끝내지 않으므로 열려 있던 키는
  그대로 쓰인다. `vault-key-presence` 를 지웠으면 `vault key lock` 을 하라고 말한다. 그 전에는 인증을 새로 묻는 `run` 이 실패한다. 떠 있던
  `vault key stand` 는 그 설치 뒤에 다시 띄운다.
- [인증 앱에 등록한](#mac-앞에-없을-때-키-열기-vault-otp-macos) 맥은 그 등록을 이어 쓰므로 다시 등록하지 않는다. 이어 쓰지 못하면 그렇게 말하고
  등록이 쓰던 sudo 규칙을 지운다. 그때는 `vault otp enroll` 로 다시 등록한다.
- 관리자 계정이 [다음 업데이트부터 관리자 확인 창 없이 설치하게](#설치된-vault-가-하는-일) sudo 규칙 `/etc/sudoers.d/vault-update` 를 쓰고, 처음 쓸 때 그렇게
  말한다.
- 이 말들을 `install.sh` 는 터미널에 쓴다. 설치 파일은 화면에 보여 주지 못해 `/var/log/install.log` 에 남긴다.

### Windows

```powershell
git clone https://github.com/Pleand-inc/vault.git
cd vault
.\scripts\install.ps1             # 처음 설치. Program Files 에 복사할 때 UAC 창이 한 번 뜬다
git pull; .\scripts\install.ps1   # 새 소스로 업데이트
```

실행 정책 때문에 막히면 `powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1` 로 실행한다.

`install.ps1` 이 만든 `vault.exe` 는 Visual C++ 런타임이 없는 컴퓨터에서도 돈다. 직접 `cargo build` 로 만든 `vault.exe` 는 그 런타임이
있어야 돈다. 같은 것을 직접 만들려면 `RUSTFLAGS` 에 `-C target-feature=+crt-static` 을 넣는다.

### Chrome 에 확장 넣기

두 시스템 모두 처음 한 번만 한다.

1. `chrome://extensions` 에서 **개발자 모드** 를 켠다.
2. **압축해제된 확장 프로그램을 로드합니다** 를 누르고 아래 표의 확장 폴더를 고른다. macOS 의 폴더 창에서는 ⌘⇧G 로 경로를 넣는다.
3. 도구 모음의 퍼즐 아이콘에서 Chrome Vault 를 고정한다.

개발자 모드는 켜 둔다. 끄면 Chrome 이 이 확장을 끈다.

| 무엇 | macOS | Windows |
|---|---|---|
| `vault` | `/Library/Application Support/vault/bin/vault` 와 그리로 가는 링크 `/usr/local/bin/vault` | `C:\Program Files\vault\vault.exe` |
| Chrome 확장 | `/Library/Application Support/vault/extension` | `C:\Program Files\vault\extension` |
| Chrome 이 호스트를 찾는 설정 | `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/com.pleand.vault.json` | `%AppData%\vault\com.pleand.vault.json` 과 레지스트리 `HKCU\Software\Google\Chrome\NativeMessagingHosts\com.pleand.vault` |

프로그램과 확장은 macOS 에서 root 소유로, Windows 에서 관리자만 쓸 수 있는 폴더에 둔다. 사용자 권한으로 도는 프로그램이
바꿔치기하지 못하게 하기 위해서다. 확장을 git 체크아웃 폴더에서 로드하면 그 폴더를 쓸 수 있는 프로그램이 확장 코드를 고칠 수 있다.

설치 스크립트는 버전(`1.1.<커밋 수>`)을 프로그램과 확장에 함께 매긴다. 다시 설치하면 확장은 다음에 쓰일 때, 곧 로그인 페이지나 팝업을 열 때
버전이 다른 것을 보고 스스로 다시 로드한다. 이미 열려 있던 탭에도 새 스크립트를 넣으므로 새로고침하지 않아도 된다. 다시 로드되면
금고가 잠긴다.

### 설치 파일 만들기

설치 파일은 개발 도구가 없는 컴퓨터에도 설치된다. [릴리스](#릴리스)의 것도 아래의 명령으로 만든다.

| | macOS | Windows |
|---|---|---|
| 명령 | `rustup target add x86_64-apple-darwin`<br>`./scripts/bundle-macos.sh build` | `.\scripts\build-installer.ps1` |
| 더 필요한 도구 | 없음 | Inno Setup 6.3 이상 (`winget install JRSoftware.InnoSetup`) |
| 나오는 것 | `build/vault-setup-<버전>.pkg` (Apple 실리콘과 Intel 공용, 최저 버전 macOS 11), 업데이트에 쓰는 묶음 `build/vault-<버전>-darwin-{arm64,amd64}.tar.gz` | `build\vault-setup-<버전>.exe` |
| Chrome 이 호스트를 찾는 설정 | `/Library/Google/Chrome/NativeMessagingHosts/com.pleand.vault.json` | `C:\Program Files\vault\com.pleand.vault.json` 과 레지스트리 `HKLM\Software\Google\Chrome\NativeMessagingHosts\com.pleand.vault` |

- 설치 파일은 서명도 공증도 하지 않으므로 처음 열 때 시스템이 경고한다. Windows 는 **추가 정보 → 실행**, macOS 는 **시스템 설정 → 개인정보
  보호 및 보안** 의 **그래도 열기** 로 연다.
- macOS 설치 파일로 설치한 맥에서도 `vault key` 와 `vault otp` 의 명령이 모두 된다.
- 사용자 폴더(Windows 는 `HKCU`)에도 호스트 설정이 있으면 Chrome 은 그쪽을 먼저 본다.
- 설치 파일에는 함께 든 라이브러리의 라이선스를 모은 `THIRD-PARTY-NOTICES.txt` 가 들어 있다.
- macOS 설치 파일은 `scripts/macos/build-pkg.sh <arm64 폴더> <amd64 폴더> <출력 폴더>` 로 따로 만들 수도 있다. 두 폴더에는
  묶음의 내용인 `vault` 와 버전을 매긴 `extension/` 이 있어야 한다. 릴리스의 묶음을 풀어 넘기면 그 릴리스와 같은 프로그램이 든다.

### 지우기

금고 파일은 어느 경우에도 남는다. 위치는 지우기 전에 `vault file where` 로 확인한다.

macOS 에서는 `vault otp forget` 부터 실행한다. [인증 앱에 등록할 때](#mac-앞에-없을-때-키-열기-vault-otp-macos) 만든 등록 파일, sudo 규칙,
사용자 `_vaultotp` 를 지우는 명령이고, 등록하지 않은 맥에서는 지울 것이 없이 끝난다. `vault` 를 먼저 지우면 규칙과 사용자가 맥에 남는다. 그다음에
[업데이트의 sudo 규칙](#설치된-vault-가-하는-일)과 나머지를 지운다.

```zsh
# macOS
vault otp forget
vault chrome disconnect
sudo rm -f /etc/sudoers.d/vault-update
sudo rm -rf /usr/local/bin/vault "/Library/Application Support/vault"
sudo rm -f /Library/Google/Chrome/NativeMessagingHosts/com.pleand.vault.json   # 설치 파일로 설치한 맥
sudo rm -f /usr/local/bin/vault-key /usr/local/bin/vault-key-presence          # 예전 버전이 설치한 파일이 남은 맥
```

Windows 에서 설치 파일로 설치했으면 설정 → 앱 → vault → 제거다. `install.ps1` 로 설치했으면 `vault chrome disconnect` 를 실행한 뒤
`C:\Program Files\vault` 폴더를 지우고 사용자 PATH 에서 그 경로를 뺀다.

## 빌드가 받는 값

값은 모두 환경 변수로 준다. 하나도 주지 않아도 빌드되고, `scripts/` 의 네 빌드 스크립트가 받은 값을 그대로 넘긴다.

| 환경 변수 | 값 | 주지 않은 빌드 |
|---|---|---|
| `VAULT_UPDATE_SOURCE` | 새 버전을 읽을 곳. `https://…/` 폴더나 `github:소유자/저장소` | 새 버전을 찾지 않는다. `vault update source <출처>` 로 나중에 정할 수 있다 |
| `VAULT_SERVER_ADDRESS` | 예전 버전으로 회사 계정에 연결한 기기를 옮길 때만 주는 [금고 서버](#금고-서버)의 주소. `https://vault.company.example` 같은 주소이거나 `http://127.0.0.1:<포트>`. 끝에 `/` 를 붙이지 않는다 | 옮기지 않는다. 그런 기기의 회사 계정 페이지가 주소를 한 번 묻는다 |

- 예전 버전의 연결에는 서버의 주소가 없다. `VAULT_SERVER_ADDRESS` 를 준 빌드는 금고가 열려 있을 때 그 주소의 서버에 설정을 묻고, 받은
  것을 연결에 적는다. 다른 데에는 그 주소를 쓰지 않는다. 회사 계정 페이지는 어느 빌드에나 있고, 새로 연결하는 사람은 주소를 직접 넣는다.
- `VAULT_SERVER_ADDRESS` 의 값이 틀리거나 비어 있으면 빌드가 그 이름을 대며 실패한다.

## 금고 서버

한 사람의 기기들이 인터넷을 거쳐 같은 항목을 갖게 하고, 금고를 여는 패스키를 만들고, 비밀번호와 키를 스스로 바꾸는 데에는 서버가 있어야 한다.
서버는 운영하는 사람의 것이다. [docs/requests-of-the-server.md](docs/requests-of-the-server.md) 의 요청에 답하는 서버를 만들고, 쓸
사람에게 그 주소를 알려 준다. 사람은 확장의 **회사 계정** 에 주소를 넣고, 확장은 그 서버에서 이름과 패스키의 도메인, 그리고 서버가 한 도메인의 메일만 받으면 그 도메인을 받는다.
서버는 암호문과 감싼 키를 옮기기만 하고 아무것도 풀지 않는다. 기기를 연결하고 항목을 맞추는 방법은
[extension/README.md](extension/README.md#회사-계정에-연결) 에 있다.

- 기기는 연결할 때 넣은 주소를 계속 쓴다. 서버는 새 주소를 기기에 알려 주지 못하므로, 주소를 옮겨도 전의 주소로 답을 계속한다.
- 패스키는 만들 때의 도메인에 묶인다. 서버의 `passkeyDomain` 은 나중에 바꾸지 않을 이름으로 정한다.

## 사용

```zsh
vault file init                                 # 마스터 비밀번호 + 복구 키
vault login add mail --url mail.example.com     # 이메일·비밀번호는 프롬프트로 입력
vault login list                                # 로그인의 이름과 사이트만 보여준다
vault login remove <이름>                       # 로그인 지우기
vault key list --vault                          # 금고 파일에 있는 키의 이름, 환경, 주소만 보여준다
vault key remove <이름> --vault                 # 환경이 있는 키는 --environment <환경> 을 붙인다
vault master change                             # 마스터 비밀번호 바꾸기
vault master recovery-key                       # 복구 키 새로 받기
vault master recover --key-file <복구 키 파일>  # 복구 키 파일로 마스터 비밀번호 재설정
vault file where                                # 금고 파일 위치와 그 설정이 어디서 왔는지
vault file use ~/secure/vault.json              # 금고 위치를 설정 파일에 기록
vault chrome connect                            # Chrome 확장이 이 금고 파일을 쓰도록 등록
vault version                                   # 이 vault 의 버전
vault update check                              # 새 버전이 있는지만
vault update install                            # 받아서 서명을 확인하고 설치. 관리자 확인이 필요하면 창이 한 번 뜬다
vault update source                             # 업데이트 출처와 토큰이 있는지 (토큰의 값은 보여주지 않는다)
```

금고의 항목을 다루는 명령은 일반 터미널 창에서 실행한다. 터미널이 붙지 않은 곳(에디터의 작업 실행기, AI 도구의 셸 등)에서는
거부된다(종료 코드 2).

`vault chrome connect` 는 지금 실행한 `vault` 를 호스트로 등록한다. 설치 스크립트가 한 번 실행하므로, `vault` 를 옮겼을 때 다시
실행한다. 금고 파일을 지우는 명령은 없다. `vault file where` 로 위치를 확인하고 직접 지운다.

**마스터 비밀번호가 없는 금고**: 확장에서 마스터 비밀번호를 빼고 패스키만 남긴 금고에서는 `vault login` 의 명령, `--vault` 를
붙인 `vault key` 의 명령, `vault master change`, `vault master recovery-key` 가 마스터 비밀번호 대신 복구 키를 묻는다. 터미널은 패스키를 묻지 않는다.
`vault master change` 는 이 금고에 마스터 비밀번호를 만들고, 복구 키와 패스키는 그대로 둔다.

**패스키가 있는 로그인**: 확장이 서비스에 만든 패스키는 그 서비스의 로그인 항목에 들어 있다. `vault login list` 는 패스키를
보여주지 않는다. `vault login remove` 는 패스키도 함께 지워진다고 말하고 묻고, `vault key add <이름> --vault` 는 그 로그인을 키로 바꾸지 않는다.

**복구 키 파일**: `vault file init`·`vault master recover`·`vault master recovery-key` 는 복구 키를 보여준 뒤 저장할 폴더를
묻고(기본값은 지난번 폴더, 처음에는 `~/Documents/vault-recovery`), 확인하면 그 폴더에 `vault-recovery-key-<시각>.txt`(0600)를
쓴다. 같은 폴더에 AI 에이전트 접근 금지 안내문 `README.md` 를 함께 둔다. 사용자의 `README.md` 가 이미 있으면
건드리지 않는다. `-` 를 입력하면 파일 없이 마지막 4글자 확인으로 넘어간다.

금고 위치를 정하는 순서:

1. 환경 변수 `VAULT_FILE`
2. 설정 파일 `~/Library/Application Support/vault/config.json` (`vault file use` 로 기록)
3. 기본값 `~/Library/Application Support/vault/vault.json`

Windows 는 2·3 이 `%AppData%\vault\config.json`, `%AppData%\vault\vault.json` 이다.

Dock 에서 띄운 Chrome 은 `~/.zshrc` 를 읽지 않으므로 셸의 `VAULT_FILE` 을 모른다. 셸과 Chrome 이 같은 파일을 보게 하려면 `vault file use` 로
설정 파일에 적는다.

**다른 계정의 파일**: 확장에서 [다른 계정](extension/README.md#한-금고에-계정-여럿)을 연결하면 그 계정의 항목은 금고 파일 옆의 폴더
`<금고 파일 이름>.further` 에 계정마다 파일 하나로 놓인다. 이 파일은 금고 파일의 키로만 열린다. 터미널의 명령은 이 파일을 읽지 않으므로
`vault login`, `vault key`, `vault file` 은 금고 파일의 항목만 다룬다. `vault key run` 만 다른 계정의 키를
[그 계정의 기기에 청해](#다른-기기에서-승인하기) 쓴다. 금고 파일을 옮기거나 지울 때는 이 폴더도 함께 옮기거나 지운다.

### 명령이 쓰는 키 (`vault key`, macOS)

API 키처럼 명령이 서비스에 보내는 값은 금고에 **키**로 넣는다. 키는 값을 읽지 않고 쓰게 한다: 명령은 이 컴퓨터의
주소와 그 실행만의 토큰을 받고, 값은 `vault` 가 서비스로 가는 요청에 붙인다.

```zsh
vault key add measuring-1 --vault --scheme x-api-key --url https://api.anthropic.com/v1/   # 값은 프롬프트로 입력
vault key enroll                            # 이 Mac 을 금고에 등록 (마스터 비밀번호를 한 번 묻는다)
vault key run measuring-1 ANTHROPIC_BASE_URL ANTHROPIC_API_KEY -- claude -p "…"
vault key lock                              # 열린 키를 바로 닫는다
```

- `vault key enroll` 은 마스터 비밀번호가 없는 금고에서는 복구 키를 묻는다. 등록한 뒤에 패스키를 넣거나 마스터 비밀번호를
  빼도 다시 등록하지 않는다.
- `--vault` 는 키가 금고 파일에 있다는 뜻이다. `--vault` 를 붙인 `vault key add`·`vault key list`·`vault key remove` 는 Windows 에서도 된다.
  `--vault` 가 없으면 [프로그램이 넣는 키](#프로그램이-넣는-키-vault-key-add)를 다룬다.
- `--scheme` 의 방식은 값을 붙이는 자리다. `x-api-key` 는 `x-api-key` 헤더, `apikey-and-bearer` 는 `apikey` 헤더와
  `authorization: Bearer …`(Supabase), `sigv4` 는 AWS Signature Version 4 서명(R2. 액세스 키 ID 를 함께 묻는다),
  `bearer` 는 `authorization: Bearer …` 하나다.
- `--url` 은 `https://` 주소다. 명령의 요청은 이 주소의 호스트로만, 이 주소의 경로 아래로만 나간다.
- `vault key run <이름> <주소 변수> <토큰 변수> -- <명령>` 은 명령을 시작하면서 두 환경 변수에
  `http://127.0.0.1:<포트>` 와 토큰을 넣는다. 명령은 서비스 주소와 키 자리에 그 둘을 쓴다. 끝나면 명령의 종료 코드로 끝난다.
- `vault key run <이름> --then <이름> … <주소 변수> <토큰 변수> -- <명령>` 은 키 여럿을 적은 차례로 쓴다. 한 실행의 키는
  주소와 방식이 같아야 한다. 요청은 처음에 첫 키로 나간다. 서비스가 429 로 답하면 같은 요청을 다음 키로 다시 보내고,
  그 뒤로는 429 를 받지 않은 키로 이어 간다. 명령은 그 요청에 모든 키가 429 를 받았을 때만 429 를 받는다.
- 키가 닫혀 있을 때 `run` 을 시작하면 macOS 가 Touch ID 나 Mac 비밀번호를 묻는다. 한 번 인증하면 그때부터 8시간 동안
  금고의 모든 키가 열려 있고, 그동안의 `run` 은 중요한 키([환경과 단계](#환경과-단계))가 아니면 묻지 않는다. 시간은 `~/Library/Application Support/vault/vault-key.json`
  의 `{"keyMinutes": 60}` 으로 바꾼다(1 에서 1440). 시간은 인증한 순간의 설정으로 정해지고, Mac 이 잠든 시간도 센다.
  인증 창에 답하지 않으면 `run` 은 창이 떠 있는 동안 기다린다.
- 명령을 계정에 연결한 Mac 의 `run` 은 이 Mac 의 인증 대신 [다른 기기에 승인을 청한다](#다른-기기에서-승인하기). 키가 열려 있는 시간도
  `vault-key.json` 이 아니라 그 절의 설정을 따른다.
- 키가 열린 동안 금고에 넣거나 바꾼 키는 `vault key lock` 뒤 다음 인증부터 쓰인다. 종류와 단계를 바꾼 것도 그때부터 따른다.
- 금고가 키를 30일이나 90일마다 새 키로 바꾸게 할 수 있다. 전의 키는 이레 뒤에 끝나므로 열려 있던 키로 도는 명령은 멈추지 않는다.
  켜는 방법과 한계는 [extension/README.md](extension/README.md#키-자동-변경) 에 있다.
- `vault key lock` 은 열려 있던 연결도 끊는다. 그때 서비스로 이미 보내고 있던 요청은 되돌리지 않는다.
- 요청 본문은 `content-length` 하나와 함께 보낸다. `sigv4` 키는 본문이 64 MiB 를 넘거나 `aws-chunked` 인 요청을 받지 않는다.
- `vault key state` 는 키가 열려 있는지와 언제까지인지 말한다. 코드로 연 키에 중요한 키가 있으면 그 키가 언제까지 열려 있는지도
  말한다. 다른 기기에서 승인받은 키는 키마다 언제까지인지 한 줄씩 말한다. 명령을 연결한 Mac 에서 열린 키들의 끝이 서로 다르면,
  끝이 같은 키끼리 묶어 이름과 함께 한 줄씩 말한다. 인증을 묻지 않고, 닫혀 있으면 종료 코드 3 으로 끝난다.

#### 다른 기기에서 승인하기

확장의 **회사 계정** 페이지에서 [이 Mac 의 명령을 연결](extension/README.md#회사-계정에-연결)해 두면, `run` 은 닫힌 키를 Touch ID 대신
내 다른 기기의 확장에 청한다. 이 Mac 의 확장에서 승인해도 된다. 그 Mac 은 청한 키만 받고, 금고의 다른 키는 열리지 않는다.

```text
measuring-1의 승인을 기다립니다. 금고가 열린 기기에서 10분 안에 승인하세요.
```

- 연결한 Mac 에서 키가 열려 있는 시간은 그 키의 주인이 금고의 웹에서 정한다. 확장에서 승인할 때도, 이 Mac 에서 인증할 때도,
  [코드](#mac-앞에-없을-때-키-열기-vault-otp-macos)로 열 때도 같다. 내 키는 내 설정, 회사의 키는 그 회사의 설정을 따르고, 정하지 않았으면
  보통 키는 8시간, 중요한 키는 15분이다. 승인 카드에 그 시간이 나온다. `vault-key.json` 의 `keyMinutes` 와 `askedMinutes` 는 쓰지 않는다.
  아이폰 앱이나 업데이트하지 않은 확장에서 승인할 때만 청한 순간의 그 두 값을 쓴다.
- 어느 [종류](#키의-종류)가 중요한 키인지도 주인마다 웹에서 정한 것을 따른다. `vault key list --vault` 의 `[중요한 키]` 표시도 같다.
- 중요한 키를 쓸 때마다 묻게 정했으면, 승인이나 인증은 그 `run` 하나에만 쓰인다. 그 `run` 은 끝날 때까지 키를 쓰고, 함께 시작했거나 다음에
  시작한 `run` 은 다시 묻는다. 그렇게 연 키는 `vault key state` 가 말하지 않는다. 코드로 열면 그런 키도 15분 동안 열려 있다.
- 웹에서 덜 자주 묻도록 바꾼 설정은 기기마다 그 확장에서 한 번 확인한 뒤부터 따른다. 더 자주 묻도록 바꾼 설정은 확인 없이 다음 승인부터
  따른다. 이 Mac 의 인증과 코드에는, 바꾼 뒤 이 Mac 의 확장 팝업을 금고가 열린 채로 한 번 띄워야 쓰인다. 이미 열린 키의 시간은 바뀌지
  않는다. 바로 닫으려면 `vault key lock` 을 한다.
- 정한 시간이 남았어도 Mac 을 다시 시작했거나 `vault key lock` 을 했으면 키가 닫혀 다시 묻는다.
- 금고에서 키를 바꿔도 이 Mac 은 시간이 끝나거나 `vault key lock` 을 할 때까지 받은 값을 쓴다. 시간이 며칠이나 몇 달이면 그동안 전의 값을 쓴다.
- 예전 버전의 `vault` 는 웹에서 정한 시간과 쓸 때마다 묻는 설정을 따르지 않고 `keyMinutes` 와 `askedMinutes` 동안 키를 연다. 설정을 믿기 전에
  키를 쓰는 Mac 마다 업데이트한다.
- 거절하거나, 10분 안에 답하지 않거나, 답한 기기의 금고에 그 키가 없으면 `run` 은 까닭을 말하고 종료 코드 1 로 끝난다. 승인은 한 시간에
  30번까지, 거절한 뒤에는 10분이 지나야 청할 수 있다.
- 함께 시작한 `run` 은 한 번에 하나씩 청한다. 같은 키를 쓰는 것들은 한 번의 승인으로 모두 시작한다. 앞의 것을 10분 기다려도 차례가 오지
  않으면 종료 코드 1 로 끝난다.
- 서버에 연결하지 못하거나 이 Mac 의 연결이 끊겼으면, 그렇다고 한 줄로 말하고 이 Mac 의 인증을 묻는다. 연결된 다른 계정이 남아 있으면, 끊긴
  뒤에는 인증을 묻지 않고 남은 계정에 청한다.
- [계정이 여럿인 금고](extension/README.md#한-금고에-계정-여럿)는 계정마다 명령을 연결한다. `run` 은 그 키를 지난번에 준 계정에 먼저 청하고, 처음 쓰는
  키는 첫 계정에 먼저 청한다. 답한 기기의 금고에 키가 없을 때만 다음 계정에 청하므로, 다른 계정의 키를 처음 쓸 때는 두 번 답한다. 거절하면 거기서
  끝난다. 다른 계정에 대한 줄은 `name@example.com 계정: ` 으로 시작한다. 다른 계정의 키는 그 계정의 기기에서만 승인할 수 있고, 이 Mac 의
  인증과 코드는 첫 계정의 키만 연다.
- 이 Mac 의 화면이 잠겨 있으면 다른 기기에 청하지 못한다. 그때 청하려는 `run` 과 승인을 기다리다가 화면이 잠긴 `run` 은 그렇다고 말하고,
  이 Mac 의 인증을 묻지 않고 종료 코드 1 로 끝난다. 연결은 그대로여서, 화면 잠금을 풀고 다시 실행하면 청한다. 열려 있는 키를 쓰는 `run` 은
  화면이 잠겨 있어도 시작한다. 자리를 비운 동안에도 승인을 받게 하려면 화면을 잠그지 않고 둔다.
- `vault key stand` 는 승인받은 키를 쓰지 않고, 언제나 이 Mac 의 인증을 묻는다.

#### 아이폰에서 승인하기

아이폰 앱은 컴퓨터의 확장과 같은, 계정의 기기 하나다. 열어 두면 기다리는 요청이 확장과 같은 카드로 나오고, `승인` 하면 Mac 의 명령이나
Chrome 이 이어서 간다. **아직 App Store 에도 TestFlight 에도 없다.** 무료 Apple 계정으로 Xcode 에서 자기 아이폰에 넣으면 7일 동안 쓸 수 있다.

- 처음 한 번 서버 주소, 메일 주소, 메일로 온 코드, 일회용 키로 연결한다. 일회용 키는 연결된 컴퓨터의 확장이 `다른 기기 연결하기` 에서 보여 준다.
  보관해 둔 연결 키로도 된다.
- 그다음부터는 Face ID, Touch ID, 아이폰 암호로 연다. 화면을 떠나거나 5분 동안 만지지 않으면 잠긴다. 암호가 없는 아이폰은 연결하지 않는다.
- 아이폰에는 연결과 키만 남고 항목은 남지 않는다. 열 때마다 서버에서 읽고 잠기면 잊는다. 비밀번호와 키의 값은 화면에 나오지 않는다.
- 알림은 없다. 요청이 온 것은 앱을 열어야 보인다. 회사 항목도 이 앱으로는 승인하지 못한다.
- 앱은 웹에서 정한 시간을 아직 따르지 않는다. 쓸 때마다 묻게 정한 키도 앱에서 승인하면 그 Mac 의 `askedMinutes` 동안 열린다.
- 잃어버린 아이폰은 컴퓨터 확장의 기기 목록에서 연결을 끊는다. 앱은 그 뒤 처음 열릴 때 가진 것을 모두 지운다.
- 최신 iOS(지금은 27)에서만 돈다. 빌드하려면 Xcode 27 이 있어야 한다.

```zsh
swift test --package-path ios/VaultCore      # 화면 없이 도는 부분
cd extension && npm ci && npm run test:phone  # 시뮬레이터에서 연결부터 승인까지
```

#### 다른 기기의 로그인으로 채우기

명령을 연결한 Mac 의 확장은 금고가 잠겨 있어도, 로그인 폼의 아이콘을 누르면
[그 사이트의 로그인을 다른 기기에 청한다](extension/README.md#잠긴-금고에서-다른-기기의-로그인으로-채우기). 확장이 부른 호스트가 `vault` 를
하나 더 시작해 청하고, 승인받은 로그인 하나의 아이디와 비밀번호를 확장에 넘긴다. 금고는 잠긴 채다.

- 승인받은 로그인은 15분 동안 이 Mac 에서 키를 쥔 프로세스가 들고 있고, 그동안 같은 출처(스킴, 호스트, 포트)의 페이지는 승인 없이 채운다. 시간은
  `vault-key.json` 의 `{"loginMinutes": 60}` 으로 바꾼다(1 에서 480). 청한 순간의 설정으로 정해지고, 카드에 나온 시간이다. 그 기기의 금고에서
  비밀번호를 바꿔도 그동안은 받은 값으로 채운다.
- `vault key lock`, 코드로 키를 여는 `vault otp open`, 로그인을 받은 연결의 끝은 들고 있던 로그인을 그 시간 전에 버린다. 다른 기기에서
  끊은 연결은 이 Mac 이 다음에 서버에 물을 때 끝난다.
- 들고 있는 로그인은 열린 키가 아니다. `run` 은 전처럼 키를 청하고, `vault key state` 는 키가 닫혀 있다고 말한다.
- `run` 과 로그인을 청하는 일은 한 번에 하나씩 차례로 하고, 한 시간에 30번과 거절 뒤 10분의 한도를 함께 쓴다.
- 로그인을 들지 못하는 예전 버전의 프로세스가 키를 열어 두고 있거나 `run` 을 돌리고 있으면 청하지 않는다. `vault key lock` 을 하면 청할 수 있다.

#### 환경과 단계

한 이름은 환경마다 값을 하나씩 가질 수 있다. 환경은 영어 소문자, 숫자, 하이픈으로 1자에서 32자까지다.

```zsh
vault key add records --vault --scheme bearer --url https://api.example.com/ --environment production   # 중요한 키가 된다
vault key add records --vault --scheme bearer --url https://staging.example.com/ --environment staging
vault key run records --environment production RECORDS_URL RECORDS_TOKEN -- ./report.sh
```

- `--environment` 가 없는 `run` 과 `stand` 는 환경이 없는 키만 쓴다. `--environment` 가 있으면 `--then` 의 이름까지 모두 그 환경의 키를 쓴다.
  그 환경의 키가 없으면 다른 환경의 키를 대신 쓰지 않고, 있는 환경을 말하며 종료 코드 1 로 끝난다.
- 단계는 셋이다. **중요한 키**(`--asked`)는 키가 열려 있어도 그 키의 인증을 따로 묻고, **보통 키**(`--open`)는 묻지 않는다.
  **발급용 키**(`--maker`)는 금고가 같은 서비스의 새 키를 만들 때만 쓰고, `run` 과 `stand` 와 승인에는 없는 이름이다. 새 키에 단계를 적지
  않으면 [종류](#키의-종류)가 정하고, 종류도 없으면 `production` 키만 중요한 키가 된다. 있는 키를 바꿀 때 적지 않으면 전에 고른 단계가 그대로다.
- 중요한 키를 이 Mac 에서 한 번 승인하면 15분 동안 그 키의 `run` 은 다시 묻지 않는다. 시간은 `vault-key.json` 의 `{"askedMinutes": 60}` 으로
  바꾼다(1 에서 480). 명령을 연결한 Mac 에서는 [웹의 설정](#다른-기기에서-승인하기)이 정한다. 승인이 끝나면
  돌고 있던 `run` 의 다음 요청도 403 을 받는다. 키를 여는 인증이 이름을 댄 중요한 키는 그 인증으로 승인된다.
- 중요한 키의 인증 창이 떠 있는 동안에는 다른 `run`, `lock`, `state` 가 기다린다.
- `vault key stand` 는 중요한 키를 받지 않는다.

#### 키의 종류

종류는 그 키로 할 수 있는 일이다. 금고의 키는 여섯 중 하나를 갖거나 갖지 않는다.

| `--type` | 이름 | `production` 이거나 환경이 없을 때 |
| --- | --- | --- |
| `service-management` | 서비스 관리 | 중요한 키 |
| `sending-and-malls` | 발송과 쇼핑몰 | 중요한 키 |
| `customer-data` | 고객 데이터 | 중요한 키 |
| `server-secrets` | 서버 비밀값 | 중요한 키 |
| `usage-fees` | 사용료 | 보통 키 |
| `team-internal` | 팀 내부 | 보통 키 |

```zsh
vault key add records --vault --scheme bearer --url https://api.example.com/ --type customer-data   # 중요한 키가 된다
vault key add records --vault --scheme bearer --url https://api.example.com/ --type none            # 종류를 없앤다
```

- 중요한 키인지는 앞에서부터 처음 맞는 것이 정한다: 그 키에 고른 것(`--asked`, `--open`, 확장의 **쓸 때 확인**), 전에 넣은 키에 남아 있는 단계,
  종류. `staging` 처럼 다른 환경의 키는 종류만으로는 중요한 키가 되지 않는다.
- 있는 키를 바꿀 때 `--type` 을 적지 않으면 종류가 그대로다. 발급용 키에는 종류가 없다.
- 열려 있는 키는 열 때 읽은 종류와 단계를 따른다. 확장에서 종류나 **쓸 때 확인**을 바꾸면 Mac 에서는 키를 다음에 열 때부터 적용되고,
  `vault key lock` 을 하면 바로 적용된다. `vault key add --vault` 로 바꾼 것도 같다.
- 예전 버전의 `vault` 와 확장은 종류만으로는 따로 묻지 않는다. 종류를 믿기 전에 기기마다 업데이트한다. 아이폰 앱은 아직 종류를 모르고,
  `--asked` 로 정했거나 확장의 **쓸 때 확인**에서 `중요한 키` 를 고른 키만 중요한 키로 다룬다.

#### 프로그램이 넣는 키 (`vault key add`)

에이전트 같은 프로그램이 일하다 받은 키는 사람 없이 넣고, 넣은 Mac 에서 사람 없이 쓴다. 넣은 키는 금고 파일이 아니라 그 옆의
`~/Library/Application Support/vault/added-keys.json` 에 있고, 값은 이 Mac 의 Secure Enclave 키로 잠겨 있다.
명령이 계정에 연결되어 있으면 금고로도 보내, 사람의 금고가 그 키를 갖게 한다.

```zsh
printf '%s' "$VALUE" | vault key add records --scheme bearer --url https://api.example.com/ --environment staging
vault key run records --environment staging RECORDS_URL RECORDS_TOKEN -- ./report.sh
printf '%s' "$VALUE" | vault key add database --scheme variable
vault key run database DATABASE_URL -- ./migrate.sh
vault key list                           # 넣은 키와 금고에서 이 컴퓨터에 허용한 키
vault key remove records --environment staging
```

- `add` 는 값을 표준 입력으로만 받고, 끝의 줄바꿈 하나는 뗀다. 터미널에서 값을 치게 두지 않고 종료 코드 2 로 끝난다. 값은 8192바이트까지다.
  아무것도 묻지 않고, 인증도 금고 파일도 쓰지 않는다.
- 이름은 영어 소문자, 숫자, 하이픈으로 1자에서 64자까지다. 이름 뒤에 `--scheme`, `--url`, `--environment`, `--until`,
  `--access-key-id`(`sigv4` 에만), `--only-here` 를 아무 차례로 적는다.
- 같은 이름과 환경으로 다시 넣으면 새 값이 전의 값을 대신한다. 한 Mac 에 256개까지 넣는다.
- `run` 과 `stand` 는 이름을 넣은 키에서 먼저 찾는다. 이름이 모두 넣은 키이면 금고가 닫혀 있어도, 환경이 `production` 이어도 인증을 묻지
  않는다. 같은 이름과 환경의 금고 키는 넣은 키에 가려진다. 중요한 키로 둘 키는 사람이 `vault key add --vault` 로 금고에 넣는다.
- `--scheme variable` 은 요청에 붙일 수 없는 값, 곧 DB 주소나 도구가 스스로 읽는 토큰을 위한 방식이다. `--url` 이 없고, `run` 에 변수 하나를
  적으면 명령이 그 변수로 값을 받는다. `vault` 는 주소와 토큰을 주지 않고 포트도 열지 않는다. `--then` 과 `stand` 에는 쓰지 못한다.
  방식에 맞지 않는 꼴의 `run` 은 맞는 꼴을 말하며 종료 코드 2 로 끝난다.
- `--until 2027-06-30` 은 끝나는 날이다. 그날(UTC)까지 쓰이고, 다음 날부터는 돌고 있던 `run` 과 `stand` 의 요청도 403 을 받는다. 끝나고
  30일이 지난 키는 다음 `add` 나 `remove` 때 파일에서 빠진다. 적지 않으면 끝이 없다.
- 시작한 `run` 과 `stand` 는 시작할 때의 값을 끝까지 쓴다. 이름이 모두 넣은 키인 실행은 다시 넣기, `remove`, `vault key lock`, 화면 잠금에도
  이어진다.
- 화면이 잠겨 있으면 `add` 와, 넣은 키를 쓰는 `run` 과 `stand` 의 시작은 그렇다고 말하며 종료 코드 1 로 끝난다.
- 명령이 계정에 연결되어 있으면 `add` 는 넣은 키를 그 계정의 기기만 여는 암호문으로 서버에 맡긴다. 계정이 여럿이면 `run` 이 먼저 묻는 계정에
  맡긴다. 확장이 그 키를 금고에 넣고 이 컴퓨터에 허용하면, 다음 `run` 이 넣은 키를 빼고 그렇다고 한 줄로 말한다. 그때부터 `run` 은 금고의 키를
  쓰고, 금고에서 값을 바꾸면 바뀐 값을 쓴다. 금고의 키를 쓰지 못하면 넣은 키는 그대로 남는다.
- `--only-here` 를 적은 키, `--until` 을 적은 키, 방식이 `variable` 인 키는 넣은 Mac 에만 둔다. 연결하기 전에 넣은 키도 보내지 않는다.
  `vault key stand` 는 이 컴퓨터에 허용한 키를 쓰지 않으므로, 고정 주소에 쓸 키는 `--only-here` 로 넣는다.
- 서버에 닿지 못해도 `add` 는 0 으로 끝나고 키는 바로 쓸 수 있다. 맡기는 일은 나중의 `run` 과 `add` 가 5분에 한 번까지 다시 한다. 금고를
  기다리는 키는 `vault key list` 에 `금고가 받기를 기다림` 으로 나온다.
- `vault key list` 는 승인 없이 쓸 수 있는 키를 보여 준다. 넣은 키에는 이름, 환경, 방식, 호스트, 넣은 날, 끝나는 날이 나오고, 금고에서 이 컴퓨터에
  허용한 키에는 이름, 환경과 `금고에서 허용함` 이 나온다. 이름과 환경이 같으면 `run` 이 쓰는 넣은 키만 나온다. 허용한 키의 이름은 서버에서 읽는다.
  서버에 닿지 못하면 하루 안에 받아 둔 키만 나오고, 그렇다고 표준 오류에 한 줄로 말한다.
- 금고가 받기 전에 다시 넣거나 `remove` 하면 맡긴 것을 거둔다. 금고가 이미 받은 키는 금고에 남고, 지우는 일은 확장에서 한다.
- 넣은 키는 넣은 Mac 에서만 열린다. 파일을 다른 Mac 으로 옮기거나 파일에서 키의 이름, 환경, 방식, 주소, 액세스 키 ID, 끝나는 날을 고치면
  열리지 않는다.

#### 실행의 기록 (`vault key record`)

`run` 과 `stand` 를 받아들이거나 거절할 때마다, 그리고 받아들인 것이 끝날 때 `~/Library/Application Support/vault/vault-key-record.jsonl`
에 한 줄이 남는다. 언제, 어느 환경의 어느 키를, 무엇으로 열어(`code`, `presence`, `window`, `device`), 어느 프로그램에 주었는지와 보낸 요청의 수,
종료 코드가 있다. 키의 값, 토큰, 명령의 인자, 요청의 경로와 본문은 없다.

```zsh
vault key record              # 마지막 20줄
vault key record --last 100   # 1 에서 10000
```

- 새 줄부터 10,000줄만 남긴다. 파일은 나만 읽을 수 있다(0600).
- 기록할 수 없으면 키를 주지 않는다. `run` 과 `stand` 는 인증을 묻지 않고 기록 파일의 경로를 말하며 종료 코드 1 로 끝난다.
- 끝난 줄만 쓰지 못하면 그렇다고 한 줄로 말하고, 종료 코드는 그대로다.
- 다른 기기에서 키를 받지 못하고 끝난 `run` 도 한 줄을 남긴다. 까닭은 `refused` 에 있다: `device-refused`(거절), `device-did-not-answer`
  (10분 안에 답이 없음), `device-cannot-give`(답한 기기가 줄 수 없음), `answer-not-opened`(답을 열 수 없음), `device-not-asked`(청하지
  못함), `connection-ended`(연결이 끊김), `withdrawn`(기다리다 멈춤), `screen-locked`(이 Mac 의 화면이 잠김).
- [로그인을 청할 때마다](#다른-기기의-로그인으로-채우기) `act` 가 `login` 인 한 줄이 남는다. `page` 는 청한 출처이고, `by` 는 다른 기기가 승인해
  받았으면 `device`, 들고 있던 로그인을 내주었으면 `held`, 받지 못했으면 `null` 이다. 받지 못한 까닭은 `refused` 에 있다. 위의 것에
  `not-connected`(연결이 없음), `server-not-reached`(서버에 닿지 않음), `minutes-out-of-range`(`loginMinutes` 가 범위 밖),
  `older-process`(로그인을 들지 못하는 예전 버전의 프로세스가 돌고 있음), `failed`(그 밖)가 더 있다. 아이디와 비밀번호는 없다. 기록할 수 없으면
  로그인을 주지 않는다.
- 다른 계정의 기기가 준 키와 로그인에는 `account` 에 그 계정의 메일 주소가 있다. 첫 계정의 것에는 `account` 가 없다.
- [넣은 키](#프로그램이-넣는-키-vault-key-add)로 받아들인 `run` 과 `stand` 의 `by` 는 `added` 이고, 방식이 `variable` 이라 명령이 값을
  받은 `run` 의 `by` 는 `added-as-a-value` 다. 사람이 이 컴퓨터에 허용한 금고의 키로 받아들인 `run` 의 `by` 는 `allowed` 이고, 명령이 값을
  받았으면 `allowed-as-a-value` 다. 넣은 키 때문에 거절된 까닭은 `added-key-ended`(끝나는 날이 지남), `added-key-not-open`(이
  Mac 에서 열리지 않음), `screen-locked`, `form-not-of-the-scheme`(방식에 맞지 않는 꼴), `no-added-key`(변수 하나를 적은 이름이 넣은 키도
  허용한 키도 아님)다. 변수 하나를 적은 이름이 허용한 키인지 서버에서 확인하지 못했으면 `server-not-reached` 다.
- 금고가 받은 키를 넣은 키에서 뺄 때는 빼기 전에 `act` 가 `hand-over` 인 한 줄을 남긴다. 시작한 프로그램은 `null` 이다.
- 넣은 키의 `add` 와 `remove` 는 파일을 바꾸기 전에 `act` 가 `add`, `remove` 인 한 줄을 남긴다. 이름, 환경, 방식, 그 명령을 시작한 프로그램이 있고
  값은 없다. 기록할 수 없으면 넣지도 빼지도 않는다.

#### 고정 주소 (`vault key stand`)

`vault key run` 없이 시작한 프로그램도 같은 키를 쓰게 하려면 고정 주소를 띄워 둔다. `vault key stand` 는 명령이 없는
`run` 이다. 설정 파일에 적은 포트와 토큰으로 요청을 받고, 끝낼 때까지 떠 있다. 요청을 거절하고, 키의 값을 붙이고, 429 에 다음
키로 넘기는 것은 `run` 과 같다.

`~/Library/Application Support/vault/vault-key.json` 의 `standing` 에 포트와 토큰을 적는다. `port` 는 1024 에서 65535 사이의
수, `token` 은 32자 이상의 글이다(`openssl rand -hex 24` 로 만든다). `standing` 이 든 이 파일은 나만 읽을 수 있어야 한다
(`chmod 600`). 셋 중 하나라도 어긋나면 `stand` 는 인증을 묻지 않고 종료 코드 1 로 끝난다.

```json
{"keyMinutes": 1440, "standing": {"port": 18100, "token": "<32자 이상의 토큰>"}}
```

키를 쓸 프로그램의 설정에 서비스 주소 대신 `http://127.0.0.1:18100` 을, 키 대신 같은 토큰을 적는다. 토큰이 그 설정 파일에도
있으므로 그 파일도 나만 읽을 수 있게 한다.

터미널에서 띄운다. 주소를 찍고, 토큰은 찍지 않는다. Ctrl-C 로 끝낸다.

```zsh
vault key stand measuring-1
```

- 키가 닫히면(시간이 끝나거나 `vault key lock`) `stand` 가 스스로 인증 창을 띄운다. 인증하면 같은 주소가 같은 토큰으로 다시
  받는다. 그때까지 온 요청은 서비스로 가지 않고 5초 안에 503 과 `retry-after` 를 받는다. 키가 닫힐 때 서비스의 답을 기다리던
  연결은 5초 안에 끊긴다. `stand` 는 끝날 때까지 포트를 쥐고 있어서, 그 사이에 다른 프로그램이 그 포트로 요청을 받지 못한다.
- 키가 닫힌 뒤의 인증 창이 인증 없이 끝나면, 내가 취소했든 화면이 잠겨 macOS 가 닫았든, `stand` 는 끝나지 않고 창이 끝난 지
  60초 뒤에 다시 묻는다. 고정 주소를 내리려면 `stand` 를 띄운 터미널에서 Ctrl-C 로 끝낸다. 처음 띄울 때의 인증 창을 취소하면
  `stand` 는 끝난다.
- `stand` 가 떠 있지 않거나 키가 닫혀 있는 동안 그 프로그램의 요청은 서비스로 가지 못한다. Mac 을 다시 켜면 `stand` 를 다시
  띄운다. 로그인할 때 저절로 띄우는 길은 없다.
- 고정 주소를 그만 쓰려면 그 프로그램의 설정에서 주소와 토큰을 지운다.

### Mac 앞에 없을 때 키 열기 (`vault otp`, macOS)

Mac 앞에 없으면 Touch ID 도 Mac 비밀번호도 줄 수 없다. 한 번 Mac 을 인증 앱에 등록해 두면, 그 뒤로는 휴대폰 인증 앱의
6자리 코드로 키를 연다. 코드는 한 번만 쓰이고 금고를 여는 값이 아니므로, 에이전트에게 불러 주어도 된다.

```zsh
vault otp enroll        # 한 번, 사람이 터미널에서
vault otp open 123456   # 코드로 키를 연다
vault otp forget        # 등록을 지운다. 사람이 터미널에서
```

- `vault otp` 는 자기 파일을 sudo 로 한 번 더 시작한다. `enroll` 과 `forget` 에서는 sudo 가 관리자 비밀번호를 묻는다.
- `enroll` 은 마스터 비밀번호(없는 금고에서는 복구 키)를 묻고, 인증 앱이 읽을 QR 코드와 비밀값을 터미널에만 보여 준 뒤 첫 코드를 묻는다. 코드가 맞으면
  코드를 확인할 숨은 사용자 `_vaultotp` 를 만들고, 금고의 키와 비밀값을 그 사용자와 root 만 읽는 파일에 둔다. `_vaultotp` 로는 아무도 로그인하지
  않는다. 에이전트가 돌고 있지 않을 때 등록한다: QR 코드가 떠 있는 동안 터미널 화면을 읽는 프로그램은 비밀값을 얻는다. 화면은 등록이
  끝나면 지워진다.
- `enroll` 이 `/etc/sudoers.d/vault-key-code` 에 쓰는 sudo 규칙은 둘이다. 등록한 사용자는 6자리 코드의 확인만 비밀번호 없이 `_vaultotp` 로
  시작한다. `_vaultotp` 는 등록한 사용자로 열린 키를 닫는 일과 등록한 금고 파일의 키를 여는 일만 시작한다. 둘 다 root 로는 아무것도 시작하지 못한다.
- `vault` 파일과 그 위의 폴더를 root 가 아닌 사용자가 바꿀 수 있으면 `enroll` 은 비밀번호를 묻기 전에 끝나고, 어느 파일이나 폴더인지 말한다.
  규칙은 등록할 때 실행한 `vault` 의 경로에 묶이므로, 다른 폴더의 `vault` 로는 코드로 키를 열지 못한다.
- `open` 은 지금, 바로 앞, 바로 뒤 30초의 코드를 받는다. 한 번 받은 코드와 그보다 앞선 코드는 다시 받지 않는다. 맞으면 열려
  있던 키를 닫고 새로 연다. 그때부터 인증했을 때와 같은 시간 동안 열려 있다. 중요한 키는 15분(`askedMinutes`), 명령을 연결한 Mac 에서는
  [웹에서 정한 시간](#다른-기기에서-승인하기) 동안 열려 있고, 그 뒤에는 새 코드로 다시 연다. `vault key stand` 의 인증 창이 떠 있는 동안에는
  그 창이 끝날 때까지 기다린다.
- 틀린 코드는 등록 하나에 20번까지다. 맞는 코드를 넣어도 이 수는 줄지 않는다. 20번이 차면 어떤 코드도 받지 않고, 다시
  `enroll` 해야 한다. Mac 앞에서의 인증은 그와 상관없이 된다.
- `forget` 은 sudo 규칙, 등록 파일, 사용자 `_vaultotp` 를 지운다. 열려 있는 키는 닫지 않는다(`vault key lock`).
- SHA-1, 6자리, 30초 코드를 만드는 인증 앱이면 된다.

## AI 에이전트로부터 무엇을 막고 무엇을 못 막나

AI 코딩 에이전트는 사용자와 **같은 OS 권한**으로 셸을 실행한다. 파일 권한으로는 막을 수 없고,
막는 수단은 "AI 가 모르는 마스터 비밀번호"와 "AI 가 보는 경로로 값을 내보내지 않는 것"이다.

**막는 것**

- 금고 파일의 항목은 전부 암호문이다. 항목 이름·사이트·이메일까지 암호화되어 있다.
- 마스터 비밀번호와 복구 키는 제어 터미널로만 받는다. 명령 인자·환경 변수·표준 입력으로는
  받지 않는다. 에이전트 셸에는 터미널이 없어서 실행하자마자 거부된다(종료 코드 2).
- 이 컴퓨터의 금고에 저장된 이메일·비밀번호를 출력하는 명령이 없다. `vault login add` 로 수정할 때도 기존 값은 보여주지 않는다.
- 확장은 저장된 비밀번호를 클립보드나 파일로 내보내지 않는다. 편집 화면에서 **보기**를 누르면 화면에 보여
  주고(선택되지 않는 글자), **숨기기**를 누르거나 화면을 떠나면 페이지에서 지운다. 그 밖에 값이 나가는 길은 로그인 폼 채우기, 켜 둔 비밀번호
  자동 변경과 키 자동 변경, 사람이 코드를 맞춰 연결해 둔 다른 기기로 보내기(받는 쪽 금고에 암호문으로 들어간다), 계정에 연결한 기기의 암호문 맞추기다. 명령에서는
  `vault key add` 가 넣은 키를 사람의 기기만 여는 암호문으로 계정의 서버에 맡긴다.
- 프로그램과 확장은 관리자만 쓸 수 있는 곳에 설치되어 관리자 확인 없이 바꿔치기할 수 없다. macOS 의 관리자 계정에서 확인 없이 되는 것은
  서명된 새 버전의 설치 하나다.
- 확장이 부르는 호스트는 금고를 암호문으로만 다룬다. 다른 프로세스가 호스트를 직접 실행해도 금고의 내용을 얻지 못한다. 다른 기기에서 승인받은
  로그인 하나의 아이디와 비밀번호는 호스트가 시작한 `vault` 에서 호스트로, 호스트에서 Chrome 으로 파이프로만 가고, 명령 인자, 로그, 파일에는
  없다.
- 금고에 있는 키의 값을 보여 주는 명령이 없다. `vault key run` 의 명령은 주소와 토큰만 받고, `vault key` 의 명령이 찍는 말과 스스로 만드는
  응답에는 키의 값, 금고의 키, 마스터 비밀번호, 복구 키가 없다. 확장은 키의 값을 보여 주지 않고 폼에 채우지 않는다. 값을 받는 명령은
  방식이 `variable` 인 키의 `run` 하나다. 프로그램이 `--scheme variable` 로 [넣은 키](#프로그램이-넣는-키-vault-key-add)이면 기록에
  `added-as-a-value` 로, 사람이 이 컴퓨터에 허용한 금고의 키이면 `allowed-as-a-value` 로 남는다.
- 키가 닫혀 있으면 사람의 인증(Touch ID, Mac 비밀번호, 등록한 인증 앱의 코드)이나 다른 기기에서의 승인 없이는 열리지 않는다. Mac 앞에서의
  인증은 물음에 "예" 라고 답하는 것이 아니라 금고의 키를 푸는 일 자체다. 다른 기기에서의 승인은 청한 키의 값만 그 Mac 에게 보내는 일이고,
  서버는 청하는 글도 답도 읽지 못한다.
- `vault key run` 의 주소는 그 실행의 토큰이 있는 요청만, 키의 주소 아래 경로로만 보낸다. 다른 호스트로 보내지 않고,
  리다이렉트를 따라가지 않으며, 환경 변수의 프록시와 인증서를 읽지 않는다.
- 업데이트는 소스에 적힌 공개키의 짝으로 서명된 것만 설치한다. 관리자 권한 단계가 파일을 관리자 전용 폴더로 복사한 뒤 그 사본으로
  서명과 SHA-256 을 다시 확인하므로, 같은 권한의 프로그램이 받아 둔 파일을 바꿔치기하거나 스스로 서명한 묶음을 넘겨도
  설치되지 않는다. 공개키는 프로그램에 들어 있고 바꾸는 설정이 없다. 설치된 것보다 옛 버전도 설치하지 않는다.

**못 막는 것**

- macOS 의 관리자 계정에서 같은 권한의 프로그램이 업데이트를 시작하는 것. 설치되는 것은 서명된 새 버전이고, 확장이 다시 로드되면서 금고가 잠긴다.
- PATH 앞쪽에 가짜 `vault` 를 끼워 넣는 것. 가짜 `vault` 는 `vault key enroll` 에 치는 마스터 비밀번호나 복구 키를 받는다.
  `command -v vault` 가 `/usr/local/bin/vault` 이고 `readlink /usr/local/bin/vault` 가 `/Library/Application Support/vault/bin/vault` 인지
  확인한다(Windows: `Get-Command vault` 가 `C:\Program Files\vault\vault.exe` 인지). `/usr/local/bin` 이 사용자 소유인 맥(Intel 맥의
  Homebrew 가 그렇게 둔다)에서는 같은 권한의 프로그램이 그 링크를 바꿀 수 있다.
  등록하라고 알리는 `vault key` 의 말에는 그 말을 한 `vault` 파일의 경로가 있다.
- 설치 스크립트를 돌리기 전에 같은 권한의 프로그램이 이 저장소의 파일을 고치는 것. 관리자만 쓸 수 있는 곳에 설치되는
  프로그램은 그 파일로 빌드된다. 설치하기 전에 `git status` 와 `git log` 로 받은 그대로인지 확인한다.
- 사용자 폴더의 호스트 설정(Windows 는 `HKCU` 레지스트리)을 고쳐 다른 실행 파일을 호스트로 등록하는 것.
  그 실행 파일도 금고는 암호문으로만 보지만, 옛 버전 파일을 돌려주는 식으로 방해할 수는 있고, 잠긴 금고의 아이콘을 눌러 다른 기기에서
  승인받은 로그인은 그대로 본다.
- 채워진 로그인 폼의 값은 그 페이지(개발자 도구, 페이지 스크립트)에서 읽을 수 있다. 모든 비밀번호 관리자가 같다.
- 보기로 띄운 비밀번호는 숨길 때까지 화면에 있다. 그동안 화면이나 화면의 글자를 읽을 수 있는 프로그램은 그 값을 읽는다:
  macOS 는 화면 기록이나 손쉬운 사용 권한을 받은 프로그램, Windows 는 같은 사용자로 도는 모든 프로그램(화면 캡처와 UI
  Automation 에 권한이 필요 없다). 그 권한으로 도는 AI 도 같다.
- 확장은 입력창 아이콘을 위해 모든 https 사이트에 콘텐츠 스크립트를 넣는다. 사이트별 채우기 판단은 Chrome 이
  보증하는 호출 주소로 하지만, 확장 코드 결함의 영향 범위는 모든 사이트다.
- **복구 키 파일을 이 컴퓨터에 두면, 같은 권한으로 도는 프로그램(AI 포함)이 그 파일만으로 금고를 열 수 있다.**
  복구 키는 마스터 비밀번호 없이 금고를 여는 키이기 때문이다. 폴더의 `README.md` 는 협조하는 AI 에게 보내는
  표시일 뿐 접근을 막지 않는다(예: 홈 전체를 검색하는 명령은 README 를 먼저 보지 않는다). 가장 안전한 것은
  종이에 옮겨 적거나 다른 기기로 옮긴 뒤 파일을 지우는 것이다.
- 직접 넣은 업데이트 출처의 토큰은 설정 파일 `config.json` 에 있어 같은 권한의 프로그램이 꺼낼 수 있다. 업데이트 파일을 읽는
  것만 되는 토큰을 쓴다. 그 토큰으로 가짜 업데이트를 설치하게 할 수는 없다(설치 여부는 서명이 정한다).
- 회사 서버의 주소를 잘못 넣는 것. 서버의 이름은 그 서버가 스스로 대는 것이라 증명하지 못한다. 화면에 나온 주소가 회사에서 받은
  주소와 같은지 견준다.
- 관리자 확인 창 자체를 흉내 내는 것. 같은 권한의 프로그램도 암호 창·UAC 를 띄울 수 있고, 사용자가 무엇을 승인하는지
  창만으로는 가리기 어렵다. 내가 `vault update install` 이나 팝업의 설치를 누른 직후가 아닌데 뜬 창은 거절한다.
- `vault` 의 인증 창을 같은 권한의 프로그램이 스스로 띄우는 것. 그 프로그램은 금고 옆의 인증 파일을 읽어 같은 창을
  제 문구로 띄울 수 있고, 사람이 승인하면 금고의 키를, 그래서 모든 항목을 얻는다. 에이전트는 `vault key run` 을 시작해
  진짜 창도 언제든 띄울 수 있으므로, 승인한 창이 누가 띄운 것인지는 알 수 없다. 내가 시작한 일이 아닌데 뜬 창은 거절한다.
  창은 언제나 `vault에서 다음 동작을 시도함:` 으로 시작하고, 그 뒤의 문구는 창을 띄운 프로그램이 정한다.
  `vault key run` 의 창은 `<키 이름> 키를 쓰려고 금고의 키를 엽니다` 와, 중요한 키의 `<키 이름> 키를 쓰는 것을 승인합니다`
  둘이다. 환경이 있는 키는 이름 뒤에 `(production)` 처럼 환경이 붙는다. 다른 문구가 붙은 창은 거절한다.
- [프로그램이 넣은 키](#프로그램이-넣는-키-vault-key-add)를 같은 권한의 프로그램이 쓰고, 바꾸고, 새로 넣는 것. 넣은 키는 사람에게 묻지
  않으므로 그 프로그램은 넣은 키로 요청을 보내고, `variable` 키의 값을 받고, 같은 이름의 키를 넣어 금고 키를 가릴 수 있다. 키체인에 둔
  값을 같은 권한의 프로그램이 읽는 것과 같다. `vault key list` 와 `vault key record` 가 무엇이 들어 있고 누가 넣었는지 말한다.
- 인증 앱에 등록한 Mac 의 root 와 사용자 `_vaultotp` 로 도는 프로그램은 마스터 비밀번호 없이 금고를 연다. 등록 파일에 금고의 키가 있기
  때문이다. 그 파일이 담긴 디스크 사본을 가진 쪽도 같다.
- 코드는 내가 준 것만 증명하고, 무엇에 쓰이는지는 증명하지 않는다. 에이전트는 아무 이유로나 코드를 청할 수 있고, 받은 코드로
  그 90초 안에 키를 연다. 에이전트는 틀린 코드 20번을 스스로 써서 등록을 끝낼 수도 있다.
- 인증 앱이 비밀값을 계정에 맞춰 두면 그 계정을 가진 쪽이 코드를 만든다. 그쪽도 이 Mac 에서 등록한 사용자로 명령을 실행해야
  키를 연다.
- 키를 쥔 프로세스는 키를 찾으려고 금고의 모든 항목을 읽는다. 그 프로세스의 메모리를 읽을 수 있는 프로그램은 열린 키를 얻는다.
- 에이전트는 읽지 못하는 키를 쓸 수는 있다. `vault key run` 을 시작할 수 있으면 그 키로 할 수 있는 일(요금 쓰기, 호출,
  쓰기와 지우기)을 한다.
- 키의 값을 복사해 간 쪽은 그 키가 서비스에서 끝날 때까지 쓴다. 자동 변경을 켠 키는 다음 변경에서 이레 뒤에 끝나고, 켜지 않은 키는 사람이
  서비스에서 지울 때 끝난다.
- 금고를 연 사람은 발급용 키도 갖는다. 그 키로 만든 새 키는 자동 변경이 끝내지 않으므로, 그때는 서비스에서 발급용 키와 모르는 키를 지운다.
- 키 여럿을 `--then` 으로 이어 시작한 명령은 그 키를 하나하나 다 쓸 수 있다.
- 다른 기기에 뜬 승인의 프로그램 이름은 청한 Mac 이 스스로 댄 것이다. 명령을 연결한 Mac 에서 내 사용자로 도는 프로그램은 어떤 키든 청할 수
  있고, 승인한 키를 그 시간 동안 쓴다. 어떤 사이트의 로그인이든 청할 수도 있다. 승인하면 그 아이디와 비밀번호를 읽고, 그 시간 동안은 다시 묻지
  않고 받는다. 받을 때마다 기록에 한 줄이 남는다. 내가 시작한 일이 아닌데 뜬 승인은 거절한다.
- 명령을 연결한 Mac 에서 내 사용자로 도는 프로그램은 다른 `run` 이 청하지 못하게 막을 수 있다. 막힌 `run` 은 10분 뒤에 끝난다.
- 실행의 기록은 내 사용자의 파일이다. 같은 권한의 프로그램이 고치거나 지울 수 있다.
- 고정 주소의 토큰은 내 사용자가 읽는 설정 파일에 있다. 키가 열려 있는 동안 내 사용자로 도는 모든 프로그램이 그 주소로 요청을
  보내 그 키를 쓴다.
- 키의 값을 응답에 담아 돌려주는 서비스는 그 값을 명령에 준다(예: 요청 헤더를 돌려주는 데이터베이스 함수).
  `sigv4` 키의 값은 어느 서비스로도 가지 않는다.
- 전에 키체인이나 파일에 두었던 키는 지우고 다시 발급하기 전까지 거기서 읽힌다.
- 파일을 가져간 쪽의 오프라인 추측(PBKDF2 60만 회). 긴 문장 비밀번호를 쓴다.
- 잠금 해제된 동안 이 컴퓨터에 악성코드가 있는 경우. 모든 비밀번호 관리자가 같다.

## 잃어버렸을 때

| 잃어버린 것 | 대응 |
|---|---|
| 마스터 비밀번호 | `vault master recover` (복구 키 입력) 또는 `vault master recover --key-file <복구 키 파일>`. 쓴 복구 키는 폐기되고 새 키가 나온다 |
| 복구 키 | `vault master recovery-key` 로 재발급 |
| 금고 파일 | 복사해 둔 사본 + 그때의 비밀번호 또는 복구 키 |
| 마스터 비밀번호가 없는 금고의 패스키 | `vault master change` (복구 키 입력)로 마스터 비밀번호를 만든다 |
| 비밀번호, 패스키, 복구 키 모두 | 복구할 수 없다 (설계상) |

## 다른 기기로 항목 보내기

같은 네트워크의 다른 컴퓨터로 항목을 보낸다. 서버가 없고, 두 컴퓨터의 `vault` 호스트가 직접 연결한다. 기기를 한 번 연결해 두면 그 뒤로는
팝업에서 기기 이름을 누르면 되고, 받는 쪽은 아무것도 누르지 않는다. 쓰는 방법은
[extension/README.md](extension/README.md#다른-기기로-보내기) 에 있다.

```
받는 쪽 Chrome (금고가 열려 있는 동안 늘)             보내는 쪽 Chrome
서비스 워커 ── 받기용 호스트 포트를 열어 둠             팝업 → 항목(들) → 기기 이름 클릭
  │ 공개키·서명·암호문만                               │ 공개키·서명·암호문만
vault 호스트 ── UDP 47133 에서 발견 질의에 답함 ◀──── vault 호스트 ── 서브넷 브로드캐스트로 그 기기의 지문을 찾음
             ── TCP(임의 포트) 대기, 연결을 차례로 ◀── ── TCP 연결, 이후 바이트열 중계
```

- **호스트는 바이트열만 나른다** (`crates/vault/src/host/sending.rs`). 발견·TCP·프레임이 전부고,
  핸드셰이크·신원 확인·암호화는 확장 안에서 WebCrypto 로 한다 (`extension/src/share.ts`). 받기용 포트는 서비스 워커가 금고가 열려 있는
  동안 계속 열어 두고(`extension/src/share-agent.ts`), 호스트는 연결을 하나씩 차례로 받는다. 1분 알람이 받기 상태를 다시 확인해, 호스트가
  죽으면 다시 띄운다.
- **임시 키 핸드셰이크**: ECDH(P-256) — 보내는 쪽이 공개키의 해시를 먼저 보내고(커밋), 받는 쪽 공개키를 받은 뒤 자기
  공개키를 공개한다. 공유 비밀에서 **코드 6자리**와 AES-256-GCM 키, 그리고 대화록 해시(transcript)를 뽑는다. 중간에
  끼어든 기기는 양쪽과 각각 다른 비밀을 가지므로 코드가 다르고, 커밋 때문에 상대 키를 본 뒤 자기 키를 골라 코드를 맞출
  수도 없다 (우연히 맞을 확률 10⁻⁶).
- **신원**: 기기마다 오래 쓰는 신원 키(ECDSA P-256)가 있다. 핸드셰이크 뒤 양쪽이 자기 공개키·이름과 **대화록에 대한
  서명**을 세션 키로 암호화해 주고받는다. 서명이 대화록을 덮으므로 중간자가 양쪽과 따로 핸드셰이크하면 서명이 맞지
  않아 거부된다. 신원 키와 연결된 기기 목록은 금고의 키(DEK)로 봉인해 `chrome.storage.local` 에 둔다
  (`extension/src/devices.ts`): 잠겨 있으면 이 기기인 척할 수 없고, 같은 사용자 권한의 프로세스가 목록을 고쳐 상대
  공개키를 바꿔치기하면 봉인이 깨져 목록 전체가 없는 것으로 취급된다. 엉뚱한 기기로 보내는 대신 다시 연결하게 된다.
- **기기 연결(처음 한 번)**: 받는 쪽이 "연결 요청 받기" 를 눌러 둔 2분 동안만 모르는 기기의 요청을 받는다.
  받는 쪽 화면의 코드를 보내는 쪽 사람이 입력해 같을 때만 보내는 쪽이 연결 확인을 보내고, 받는 쪽 사람이 허용하면 양쪽이
  서로의 신원 공개키를 저장한다. 코드 비교는 보내는 쪽에서만 강제되므로 받는 쪽 화면은 "상대가 코드를 맞게 넣었을 때만
  허용" 하라고 안내한다. 그래서 연결은 같은 자리나 통화 중에 한다.
- **연결된 기기의 항목은 바로 저장된다**. 신원이 확인된 기기이므로 미리보기·저장 버튼이 없다. 받은 항목에는
  어느 기기에서 왔는지(`receivedFrom`)가 남고, 툴바 아이콘에 받은 개수가 표시된다. 연결된 기기가 보낸 항목이 금고에 들어오는 것 자체는
  막지 않으므로, 믿지 않는 기기는 연결하지 않거나 지운다.
- **발견은 자체 UDP 브로드캐스트**다 (mDNS 아님). 같은 서브넷 안에서만 보인다. 발견 응답에 신원
  지문이 실려, 보내는 쪽은 이름이 아니라 지문으로 상대를 고르고 그 기기가 답하는 즉시 연결한다. 브로드캐스트가 막힌
  네트워크에서는 기기를 연결할 때 받는 쪽 화면에 뜨는 `IP:포트` 를 보내는 쪽이 직접 입력한다. 연결 뒤의 보내기는 발견이
  되어야 한다. 같은 컴퓨터에서 Chrome 프로필 둘이 모두 받기를 하려 하면 한쪽만 47133 을 잡는다.
- **방화벽**: Windows 에서는 금고를 처음 열어 받기가 시작될 때 `vault.exe` 가 연결을 받겠다는 창이 뜬다. "개인 네트워크"
  에서 허용한다. macOS 도 방화벽이 켜져 있으면 비슷한 창이 뜰 수 있다.

## 업데이트

[릴리스](https://github.com/Pleand-inc/vault/releases)의 설치 파일로 설치한 vault 는 이 저장소의 릴리스에서 새 버전을 찾는다. 계정도
토큰도 필요 없다. `VAULT_UPDATE_SOURCE` 없이 소스에서 빌드한 vault 는 새 버전을 찾지 않으므로 `git pull` 뒤에 설치 스크립트를 다시
실행한다. 그 vault 도 릴리스를 받게 하려면 `vault update source github:Pleand-inc/vault` 를 실행한다.

출처는 파일을 그대로 주는 곳이면 된다.

| 출처 | 있어야 하는 것 | 토큰 |
|---|---|---|
| `https://…/` | 그 폴더에 `latest.json` 과, 그 안에 이름이 적힌 파일들. 다른 주소로 넘기는 응답은 따라가지 않는다 | 폴더가 Cloudflare Access 뒤에 있으면 서비스 토큰 `<클라이언트 ID>:<비밀>` |
| `github:소유자/저장소` | 최신 릴리스에 같은 파일들 | 비공개 저장소이면 GitHub 의 읽기 토큰 |

토큰은 `vault update source --token` 으로 넣는다. 폴더의 토큰은 GitHub 로 보내지 않는다. 토큰 없이 읽는 GitHub 에는 한 네트워크
주소에서 묻는 횟수의 한도가 있고, 넘으면 풀리는 시각을 알려 준다.

`latest.json` 에는 버전, 플랫폼마다 파일의 이름·크기·SHA-256, 그 전체에 대한 Ed25519 서명이 있다. 파일은 플랫폼마다 하나로, macOS 는
`darwin-arm64` 와 `darwin-amd64` 의 묶음(`.tar.gz`), Windows 는 `windows-amd64` 의 설치 파일(`.exe`)이다.

### 릴리스

`.github/workflows/release.yml` 이 `main` 의 가장 새 커밋을 빌드해 서명하고 이 저장소의 최신 릴리스로 올린다. push 로는 시작되지 않는다.
저장소에 쓸 수 있는 사람이 GitHub 의 Actions → **release** → **Run workflow** 에서 `main` 을 골라 시작한다. 버전은
`extension/manifest.json` 의 앞 두 자리와 커밋 수다(`1.1.<커밋 수>`).

| 작업 | 하는 일 |
|---|---|
| `look` | `main` 의 가장 새 커밋이 아니거나 그 커밋의 `ci.yml` 검사가 모두 성공하지 않았으면 실패한다. 최신 릴리스보다 새 버전이 아니면 아무것도 올리지 않고 끝낸다 |
| `macos`, `windows` | `VAULT_UPDATE_SOURCE=github:<이 저장소>` 로 [설치 파일](#설치-파일-만들기)을 만든다. 버전이나 출처가 다르거나, 토큰이나 서버의 주소가 들어 있으면 실패한다 |
| `tool` | 서명하는 도구 `release` 를 빌드한다 |
| `sign` | 파일의 이름을 확인하고 macOS 묶음에 서버의 주소가 없는지 다시 본 뒤, 서명한 `latest.json` 을 만들어 소스의 공개키로 확인한다 |
| `try` | Windows 에 설치 파일을 설치하고, 호스트가 `vault.exe` 를 쥐고 있는 동안 `vault update --apply` 로 다시 설치해 본다 |
| `publish` | 릴리스 초안에 파일 다섯을 올리고, 다시 내려받아 서명과 SHA-256 을 확인한 뒤 태그 `v<버전>` 의 최신 릴리스로 공개한다 |

비밀값은 비밀키 `VAULT_UPDATE_SIGNING_KEY` 하나다. GitHub 환경 `release` 에 두고, 그 환경을 쓰는 작업은 `sign` 하나다. 저장소에 쓸 수
있는 작업은 `publish` 하나다. 도중에 실패하면 공개된 것이 없으므로, 고친 뒤 다시 시작한다. 남은 초안은 `publish` 가 같은 버전을 다시 낼
때 지운다.

첫 릴리스 전에 저장소의 설정에서 사람이 할 일은 셋이다.

1. 환경 `release` 를 만들고, 배포할 수 있는 브랜치를 `main` 으로 좁힌다. 만들지 않고 시작하면 GitHub 가 아무 제한이 없는 환경을 만든다.
2. 그 환경에 소스의 공개키와 짝인 비밀키를 `VAULT_UPDATE_SIGNING_KEY` 로 넣는다.
3. 태그를 막는 규칙이 있으면 `v*` 태그를 만들 수 있게 한다. `publish` 가 그 태그를 만든다.

다른 저장소로 복사해 릴리스를 내려면 [공개키부터 바꾼다](#내-업데이트-내기).

### 내 업데이트 내기

**이 소스에 적힌 공개키는 이 저장소를 연 회사의 것이다.** 바꾸지 않은 빌드는 회사가 서명한 업데이트만 설치하고, 내가 서명한 것은 거부한다.
GitHub 에서 [릴리스](#릴리스)의 워크플로로 내려면 1번만 하고, 폴더에 올리려면 끝까지 한다.

1. 키를 만든다. 화면에 나오는 공개키를 `crates/vault-update/src/keys.rs` 의 `PUBLIC_KEY_OF_THIS_SOURCE` 에 넣는다.

   ```zsh
   cargo run --locked -p vault-release -- keygen --out <비밀키를 둘 새 파일>
   ```

   비밀키를 가진 쪽은 내 vault 가 모두 받아들이는 업데이트를 만들 수 있다. 저장소 밖에 만들고, CI 의 비밀 같은 곳으로 옮긴 뒤 파일을
   지운다. AI 에이전트의 셸에서 실행하지 않는다.
2. `VAULT_UPDATE_SOURCE` 를 주고 [설치 파일](#설치-파일-만들기)을 만든다. 버전은 커밋 수로 정해지므로 업데이트마다 커밋이 늘어 있어야 한다.
3. 서명한다. 비밀키는 `--key-file` 이나 환경 변수 `VAULT_UPDATE_SIGNING_KEY` 로 준다. `verify` 는 소스에 적힌 공개키로 확인한다.

   ```zsh
   cargo run --locked -p vault-release -- manifest --version 1.1.42 \
     --asset darwin-arm64=build/vault-1.1.42-darwin-arm64.tar.gz \
     --asset darwin-amd64=build/vault-1.1.42-darwin-amd64.tar.gz \
     --asset windows-amd64=build/vault-setup-1.1.42.exe \
     --key-file <비밀키 파일> > latest.json
   cargo run --locked -p vault-release -- verify latest.json
   ```

4. 파일들을 출처에 올리고 `latest.json` 을 마지막에 올린다.

키를 바꾸려면, 새 공개키를 넣은 버전 하나를 옛 비밀키로 서명해 내고 그다음 버전부터 새 비밀키로 서명한다. 그 버전을 건너뛴 컴퓨터에는
설치 파일로 직접 설치한다.

### 설치된 vault 가 하는 일

- **확인**: 팝업을 열 때와 `vault update check` 나 `vault update install` 을 실행할 때 확인한다. 타이머는 없다. 팝업의 확인 결과는 `config.json` 옆 `update-check.json` 에
  6시간 두고, 실패한 확인은 1분만 둔다. 새 버전이 있으면 팝업 위쪽에 **설치** 버튼이 있는 띠가 뜬다. 설정 페이지의 **앱 업데이트** 카드는
  지금 버전, 출처, 마지막 확인 시각, 확인하지 못한 이유를 보여 준다.
- **설치**: 사용자 권한으로 받아 서명과 크기, SHA-256 을 확인한 뒤 관리자 권한의 `vault` 에 넘긴다. 관리자 쪽은 서명된 `latest.json` 과
  프로그램에 든 공개키만 믿고, 관리자 전용 폴더에 복사한 사본으로 다시 확인한다.
- **관리자 확인**: macOS 의 관리자 계정에서는 묻지 않는다. 설치의 마지막 단계가 sudo 규칙 `/etc/sudoers.d/vault-update` 를 쓰고, 이 규칙은 `admin` 그룹의
  사용자가 설치된 `vault` 의 업데이트 하나만 비밀번호 없이 root 로 시작하게 한다. 받은 파일은 표준 입력으로 넘기므로 규칙에 경로를 고르는 자리가 없다.
  관리자가 아닌 계정, 이 규칙을 쓰지 않던 버전에서 올리는 첫 업데이트, sudo 가 답하지 않는 맥에서는 암호 창이 한 번 뜬다. Windows 에서는
  업데이트마다 UAC 창이 한 번 뜬다.
- **macOS** 는 묶음을 풀어 `vault` 를 바꾸고, 새 `vault` 가 [예전 설치를 정리](#macos)한 뒤에 확장을 바꾼다. 작업 폴더는
  `/private/tmp/vault-update-…` 다. **Windows** 는 설치 파일을 묻지 않는 방식으로 실행하고, 설치 프로그램이 `vault.exe` 호스트를 닫는다. 작업 폴더는
  `C:\Program Files\vault\update\…` 다. 두 폴더에 기록 `apply.log` 가 남는다.
- macOS 의 업데이트는 설치되어 있던 버전이 한다. `vault` 를 `/usr/local/bin` 에 두던 버전(1.1.40 까지)은 새 버전도 거기에 두고 정리를 하지
  않는다. 그다음 업데이트가 `vault` 를 옮기고 정리한다. 곧바로 옮기려면 새 설치 파일이나 `scripts/install.sh` 로 설치한다.
- macOS 에서는 한 번에 업데이트 하나만 파일을 바꾸고, 바꾸기 바로 전에 설치된 버전을 다시 보아 그보다 옛 버전이면 거부한다.
- 관리자 권한으로 실행할 `vault` 를 사용자가 바꿀 수 있으면 관리자 권한을 얻기 전에 거부한다. macOS 에서는 `vault` 와 그 위의 두 폴더가 root 소유이고
  다른 사용자가 쓸 수 없어야 하며, Windows 에서는 `vault` 가 `C:\Program Files\vault` 에 있어야 한다. macOS 에서 거부되면 새 설치 파일이나
  `scripts/install.sh` 로 다시 설치한다. 그런 맥에는 업데이트의 sudo 규칙도 쓰지 않고, 있던 규칙은 지운다.
- `cargo build` 로 직접 만든 vault 는 버전이 `dev` 이고, 업데이트를 하지 않으며 확인하러 네트워크에도 가지 않는다.
- 환경 변수 `VAULT_UPDATE_TOKEN` 은 설정 파일의 토큰보다 먼저 쓰인다. 빌드에는 토큰이 들어가지 않는다.

## Windows 에서 다른 점

- **파일 쓰기**: 다른 쪽이 열어 둔 파일은 바꿔치기할 수 없어서, 잠금 밖의 읽기와 겹치면 잠깐 기다려 다시 쓴다(`crates/vault-file/src/write.rs`).
- **콘솔**: 비밀번호는 붙어 있는 콘솔로만 받는다(`crates/vault/src/console/of_windows.rs`). 콘솔이 없거나 콘솔 창이 없으면(자동화 도구가 숨겨서
  띄운 셸) 거부한다.
- **파일 권한**: macOS 에서 `vault file where` 가 내는 권한 경고(`chmod 600`)가 없다. Windows 에는 그 권한 비트가 없고, 기본값 위치인 사용자 프로필 폴더는 ACL 로 그
  사용자와 관리자에게만 열려 있다.

## 테스트

```zsh
git submodule update --init code-checks
(cd extension && npm ci && npm test)   # 타입 검사와 확장의 단위 테스트
cargo test --locked                    # Rust 프로그램. 확장의 코드로 만든 금고도 열어 보므로 위의 npm ci 뒤에 실행한다
```

macOS 에서는 `vault` 를 빌드하는 데 Swift 도 있어야 한다. 크레이트 `vault-key` 는 macOS 와 Linux 에서만 빌드되므로 Windows 에서는 `cargo test --locked -p vault-file -p vault-update -p vault-release -p vault` 로
실행한다. 실제 Chrome 으로 하는 테스트는 [extension/README.md](extension/README.md#개발) 에 있다.

GitHub Actions(`.github/workflows/ci.yml`)는 push 와 pull request 마다 macOS 와 Windows 에서 두 테스트를 돌리고, Linux 에서 `vault` 와 `vault-key` 의 테스트를 돌리고, 설치 스크립트와 설치
파일을 만들어 실제로 설치해 본다. 설치 파일로 설치한 뒤에는 Chrome 이 호스트를 띄우는지, macOS 의 sudo 규칙이 업데이트 하나만 시작하는지도 본다. 비밀값은 쓰지 않는다. [릴리스](#릴리스)는 다른 워크플로가 한다. 관리자 확인 창에
답하는 일과 Windows 콘솔에 비밀번호를 치는 일은 자동 테스트가 없다.

바꾸는 사람을 위한 문서는 셋이다. 프로그램이 지켜야 하는 것은 `specs/`, 결정과 그 이유는 [docs/decisions.md](docs/decisions.md), 확장이 기대는
Chrome 과 시스템의 동작은 [docs/platform-facts.md](docs/platform-facts.md) 에 있다.

## 라이선스

[Apache License 2.0](LICENSE). 저작권자는 [NOTICE](NOTICE) 에 있다. `extension/public_suffix_list.dat` 는 Mozilla Public License 2.0 이다.
