## MODIFIED Requirements

### Requirement: The tests of the acts of the codes stand in a folder of their own for macOS alone

The tests of the acts of `vault part code` and of `vault part install`, which starts one of them, SHALL stand in the folder `crates/vault/tests/codes` and be compiled for macOS alone. That folder SHALL hold tests of these acts and no other.

#### Scenario: The folder of the tests of the codes

- **WHEN** the Rust files under `crates/vault/tests`, and the test modules under `crates/vault/src`, such as one in `crates/vault/src/otp`, are read
- **THEN** none outside `crates/vault/tests/codes` starts `vault` on macOS with `part install`, or with `part code` and words that one of its acts takes, and the tests of that folder are compiled for macOS alone

#### Scenario: A test of another command in that folder

- **WHEN** the Rust files under `crates/vault/tests/codes` are read
- **THEN** each test that starts `vault key` with one of the nine acts, or another command of `vault` such as `vault file use`, also starts an act of the codes, by `vault otp` or by `vault part code`, or `vault part install`

### Requirement: `vault` takes the programs and the places of a test of the codes only when it is built with `stand-ins`

In a `vault` that is built with the feature `stand-ins`, the acts of `vault part code`, `vault part install` and `vault otp` SHALL take from variables whose names start with `VAULT_OTP_` the programs that stand in the place of `sudo`, `visudo` and `dscl`, the user that they run as, the owner that is trusted beside root, the files and folders that are taken as those of another owner, the code folder, the folder of the rules, the place of the installed `vault`, the folder of the link to it, the terminal, the clock and the secret. A `vault` that is built without the feature SHALL take none of these from a variable, whatever its name.

#### Scenario: An enrollment and a code of a test

- **WHEN** a `vault` that is built with the feature enrolls and opens the keys with a code, with programs of the test in the place of `sudo`, `visudo` and `dscl` and folders of the test for the enrollment and the rules
- **THEN** each of the programs of the test was started, and the enrollment and the rules are in the folders of the test

#### Scenario: Each variable of a test

- **WHEN** a `vault` that is built with the feature enrolls and opens the keys with `VAULT_OTP_SUDO`, `VAULT_OTP_VISUDO`, `VAULT_OTP_DSCL`, `VAULT_OTP_CODE_FOLDER`, `VAULT_OTP_RULE_FOLDER`, `VAULT_OTP_USER`, `VAULT_OTP_TRUSTED_OWNER`, `VAULT_OTP_TERMINAL_INPUT`, `VAULT_OTP_TERMINAL_OUTPUT`, `VAULT_OTP_SECONDS` and `VAULT_OTP_SECRET` set, from a file and folders that belong to the user of the test
- **THEN** it started the three programs that the first three name and wrote into the two folders that the next two name, `enroll` took the user of `VAULT_OTP_USER` as the one that it runs as and refused no file or folder of the owner of `VAULT_OTP_TRUSTED_OWNER`, it read the password and the first code from the file of `VAULT_OTP_TERMINAL_INPUT` and wrote the QR code into that of `VAULT_OTP_TERMINAL_OUTPUT`, and it took the code that the secret of `VAULT_OTP_SECRET` gives for the time of `VAULT_OTP_SECONDS`

#### Scenario: A folder that a test takes as that of another owner

- **WHEN** a `vault` that is built with the feature enrolls with `VAULT_OTP_OWNER_OF_PLACES` set to the number of another user and the path of the file of `vault`, and in another run that of a folder above it, where both belong to the user of the test and have the mode 0755
- **THEN** each time it ends with 1, and the message names that file or folder as one of the user with that number

#### Scenario: An `adopt` and a `forget` of a test

- **WHEN** a `vault` that is built with the feature runs `vault part code adopt` on an enrollment of an earlier install, and `vault otp forget` on a Mac that the test enrolled, with programs of the test in the place of `sudo`, `visudo` and `dscl` and folders of the test for the enrollment and the rules
- **THEN** the programs of the test were started, the rules were written into and deleted from the folder of the test, and each ends with 0

#### Scenario: The last step of an install of a test

- **WHEN** a `vault` that is built with the feature runs `vault part install` with `VAULT_OTP_INSTALLED_VAULT` set to its own file and `VAULT_OTP_FOLDER_OF_THE_LINK` to a folder of the test
- **THEN** it ends with 0, and the link stands in the folder of the test and names that file

#### Scenario: The `vault` that the script installs

- **WHEN** the bytes of the `vault` that `scripts/install.sh` installed are read
- **THEN** they hold no text `VAULT_OTP_`, and no text `VAULT_SUDO`, the variable by which the script takes another program for `sudo`

#### Scenario: The files of a release

- **WHEN** the bytes of the `vault` of each bundle that `scripts/bundle-macos.sh` makes are read
- **THEN** they hold no text `VAULT_OTP_`

### Requirement: The tests of the codes start no program of the system that changes the Mac

No test SHALL start `/usr/bin/sudo`, `/usr/sbin/visudo` or `/usr/bin/dscl`. Each test that starts `vault otp`, `vault part install` or `vault part code` on macOS, with words that one of its acts takes, SHALL set `VAULT_OTP_SUDO`, `VAULT_OTP_VISUDO` and `VAULT_OTP_DSCL`, so that `vault` starts none of the three either.

#### Scenario: The programs that a test names

- **WHEN** the Rust files under `crates/vault/tests`, and the test modules under `crates/vault/src` and `crates/vault-update/src`, are read
- **THEN** none starts `/usr/bin/sudo`, `/usr/sbin/visudo` or `/usr/bin/dscl`

#### Scenario: The programs that `vault` starts in a test

- **WHEN** the Rust files under `crates/vault/tests` are read
- **THEN** each start of `vault` on macOS with `otp`, `part install` or `part code`, and words that one of its acts takes, is given `VAULT_OTP_SUDO`, `VAULT_OTP_VISUDO` and `VAULT_OTP_DSCL`
