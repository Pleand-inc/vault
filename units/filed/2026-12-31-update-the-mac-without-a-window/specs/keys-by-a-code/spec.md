## MODIFIED Requirements

### Requirement: An install carries the enrollment of an earlier install over

After it wrote the link that the spec `install-of-the-vault` describes, `vault part install` SHALL start `adopt` where the code folder holds an enrollment file. When `adopt` ends with another status than 0, `vault part install` SHALL delete the file of the rules, `/etc/sudoers.d/vault-key-code`, write `이전 등록을 옮기지 못했습니다. vault otp enroll 로 다시 등록하세요.` on its standard output and go on. Where the code folder holds no enrollment file, it SHALL delete the file of the rules and write no such line. When the file of the rules cannot be deleted, it SHALL end with 1 and name that file. Nothing else of an install SHALL start `adopt` or change the rules.

#### Scenario: A Mac that was enrolled before

- **WHEN** a Mac holds an enrollment that `vault-key-code` wrote as root, with 3 wrong codes, `vault part install` is run, and the enrolled user runs `vault otp open` with a wrong code and then with the right code of the step of now
- **THEN** `vault part install` ends with 0 and asks for neither a password of the vault nor a code, the first `open` says that 16 wrong codes are left, and the second opens the keys

#### Scenario: A code folder without `vault-key-code`

- **WHEN** `vault part install` is run on a Mac that `vault otp enroll` of `/usr/local/bin/vault` enrolled and whose code folder holds no `vault-key-code`, and `vault otp open` is run with a right code
- **THEN** `vault part install` ends with 0 and its output holds no line on an enrollment, the rules name `/Library/Application Support/vault/bin/vault`, and the keys are open

#### Scenario: An enrollment that cannot be carried over

- **WHEN** `vault part install` is run where the code folder holds `vault-key-code` and an enrollment file that is no JSON, and `/etc/sudoers.d/vault-key-code` holds the rule of an earlier install, by which `vault-key-code open` runs as root
- **THEN** it writes that line on its standard output and nothing on its standard error, ends with 0, the enrollment file has the bytes that it had, and neither `/etc/sudoers.d/vault-key-code` nor the `vault-key-code` of the code folder exists

#### Scenario: An install for the user alone

- **WHEN** `scripts/install.sh` is run with `VAULT_SUDO` empty, and in another run with `VAULT_BIN_DIR` set
- **THEN** neither starts `vault part code adopt`

#### Scenario: A staged install

- **WHEN** `scripts/install.sh` is run with `VAULT_STAGE_ONLY` set to a folder, where the code folder holds a file `vault-key-code`
- **THEN** it does not start `vault part code adopt`

#### Scenario: A link in the place of the program

- **WHEN** `vault part install` is run where `vault-key-code` in the code folder is a link to a file, `/etc/sudoers.d/vault-key-code` holds the rule of an earlier install, and the code folder holds an enrollment that root wrote, and in another run no enrollment
- **THEN** each time it ends with 0, the `vault-key-code` of the code folder is gone and the file that it led to is as it was, in the first run the enrollment is that of the account of the codes with its two rules, and in the second there is no `/etc/sudoers.d/vault-key-code` and the output holds no line on an enrollment

#### Scenario: Rules that cannot be deleted

- **WHEN** `vault part install` is run on a Mac whose folder of the rules holds a folder with a file in it at `vault-key-code`, once without an enrollment and once with an enrollment file that is no JSON
- **THEN** each time it ends with 1, its message names `/etc/sudoers.d/vault-key-code`, and its standard output is empty

