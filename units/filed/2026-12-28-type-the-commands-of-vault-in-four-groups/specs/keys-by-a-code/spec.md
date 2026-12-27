## MODIFIED Requirements

### Requirement: `vault otp` starts `vault-key-code` through `sudo`

On macOS, `vault otp enroll` starts `sudo` with the file of `vault-key-code`, `enroll` and the path of the file of the vault that the first line of `vault file where` gives. `vault otp open <code>` starts `sudo -n` with that file, `open` and the code. `vault otp forget` starts `sudo` with that file and `forget`. It gives `sudo` no other word. When `vault file where` names no file of a vault, `vault otp enroll` says what `vault file where` says, ends with 1 and starts nothing.

#### Scenario: Enroll

- **WHEN** `vault otp enroll` is run in a terminal, and `vault file where` names `/Volumes/safe/vault.json` on its first line
- **THEN** `sudo` is started with the three words `/Library/Application Support/vault/code/vault-key-code`, `enroll` and `/Volumes/safe/vault.json`

#### Scenario: Open

- **WHEN** `vault otp open 123456` is run
- **THEN** `sudo` is started with the four words `-n`, `/Library/Application Support/vault/code/vault-key-code`, `open` and `123456`

#### Scenario: Forget

- **WHEN** `vault otp forget` is run in a terminal
- **THEN** `sudo` is started with the two words `/Library/Application Support/vault/code/vault-key-code` and `forget`

#### Scenario: A configuration file that cannot be read

- **WHEN** the configuration file holds `{`, and `vault otp enroll` is run in a terminal
- **THEN** it says `설정 파일을 읽을 수 없습니다` with the path of that file, ends with 1, and `sudo` is not started

### Requirement: The refusals of `vault otp` come in one order

Where more than one refusal of `vault otp` holds, it gives the first of these: the words that no act takes, the system that is not macOS, the missing controlling terminal, the missing file of `vault-key-code`, the file of the vault that `vault file where` does not name.

#### Scenario: Two refusals at once

- **WHEN** `vault otp open 12345` is run on Windows, `vault otp enroll` on Windows without a console, `vault otp enroll now` on macOS without a controlling terminal, `vault otp enroll` on macOS without a controlling terminal and without the file of `vault-key-code`, and `vault otp enroll` on macOS in a terminal without that file and with a configuration file that holds `{`
- **THEN** the first ends with 64, the second with 1 and the message of macOS alone, the third with 64, the fourth with 2, and the fifth with 1 and the message that names `scripts/install.sh`

### Requirement: What `vault-key-code` tells a person to start is a command of `vault otp`

Where a message of `vault-key-code` tells a person to start `vault-key-code`, to enroll or to open the keys, it gives the command of `vault otp` to type: `vault otp enroll`, `vault otp open <6자리 코드>` or `vault otp forget`. Such a message holds neither the word `sudo` nor the path of the file of `vault-key-code`. These are the forms that it shows for words that it does not take, and the messages of a start that is not by root, of a start by root without `sudo`, of a code of another user, of no enrollment, of the twentieth wrong code and of an enrollment that ended with 0. The message of a file of the vault that cannot be read names `vault file where`, and does not say to write a path after `enroll`.

#### Scenario: Words that it does not take

- **WHEN** `vault-key-code` is run with no word, with `show`, with `open 12345` and with `forget now`
- **THEN** each message holds the three forms of `vault otp`, and holds neither `sudo` nor `vault-key-code enroll`

#### Scenario: A finished enrollment

- **WHEN** an enrollment ends with 0
- **THEN** its message says that the user opens the keys with `vault otp open <6자리 코드>`, and holds neither `sudo` nor the path of the file

#### Scenario: The messages that named `sudo` or the path

- **WHEN** an ordinary user starts `vault-key-code forget` without `sudo`, root starts `vault-key-code enroll <vault file>` without `sudo`, `vault-key-code open` is run with a right code and the id of another user than the enrolled one, `vault-key-code open 123456` is run without an enrollment, and a code is given after the twentieth wrong one
- **THEN** each message names a command of `vault otp`, the third names `vault otp open`, and none holds the word `sudo` or the path of the file of `vault-key-code`

#### Scenario: A file of the vault that cannot be read

- **WHEN** `vault-key-code enroll` is run with the path of a file that is not there
- **THEN** its message names `vault file where`, and holds neither `그 한 줄만 적으세요` nor the word `sudo`
