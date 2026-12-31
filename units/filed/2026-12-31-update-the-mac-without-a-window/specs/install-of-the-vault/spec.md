## ADDED Requirements

### Requirement: `vault part install` lets the administrators of a Mac update without a password

As the last thing that it does, `vault part install` SHALL write one rule of `sudo` into `/etc/sudoers.d/vault-update`, whatever file or link stood there, owned by root and with the mode 0440, after `/usr/sbin/visudo` took the text of the rule. The rule SHALL let each user of the group `admin` start, as root and without a password, the file `/Library/Application Support/vault/bin/vault` with the words `part update` and no other word, and nothing else. When the file did not hold this rule before, `vault part install` SHALL write `관리자 계정에서는 다음 업데이트부터 관리자 확인 창 없이 설치합니다 (sudo 규칙: /etc/sudoers.d/vault-update).` on its standard output. When the rule cannot be written, it SHALL write a line with the cause that says that the next update asks an administrator, leave the file as it was and no other new file beside it, and end with 0.

When a user other than root can exchange that `vault`, its folder or a folder above it, `vault part install` SHALL write no rule, delete the file `/etc/sudoers.d/vault-update` where there is one, write a line that names the place that can be exchanged and says that the next update asks an administrator, and end with 0. When the file cannot be deleted then, it SHALL end with 1 and name the file.

#### Scenario: A Mac without the rule

- **WHEN** `vault part install` is run where there is no `/etc/sudoers.d/vault-update`, in another run where a file of that name holds another rule, and in a third where a link of that name leads to a file elsewhere
- **THEN** each time it ends with 0 and writes that line once, `/etc/sudoers.d/vault-update` is a file of root with the mode 0440 whose one line is `%admin ALL = (root) NOPASSWD: /Library/Application\ Support/vault/bin/vault part update`, the file elsewhere is as it was, and the folder of the rules holds no other new file

#### Scenario: A Mac with the rule

- **WHEN** `vault part install` is run a second time, and in another run after the mode of the file of the rule was made 0644
- **THEN** each time it ends with 0, the file holds the same rule and has the mode 0440, and the output holds no line on it

#### Scenario: What the rule lets start

- **WHEN** on a Mac whose other rules ask for a password a user of the group `admin` runs `sudo -n` with the path of the installed `vault` and `part update`, and in other runs with `part update now`, with `part install`, with `version`, with no word, and with `part update` after `-u` and the name of another user than root, and with `/usr/bin/true`
- **THEN** `sudo` starts the first as root, and says of each other one that a password is required

#### Scenario: A user who is no administrator

- **WHEN** a user who is not in the group `admin` runs `sudo -n` with the path of the installed `vault` and `part update`
- **THEN** `sudo` starts nothing

#### Scenario: A rule that is not written

- **WHEN** `vault part install` is run where `visudo` refuses the rule, in another run where `visudo` cannot be started, and in a third where the folder of the rules holds a folder with a file in it at `vault-update`
- **THEN** each time it ends with 0, its standard output holds one line with the cause and the words `다음 업데이트에도 관리자 확인 창이 뜹니다`, the link to `vault` is written, what stood at `/etc/sudoers.d/vault-update` is as it was, and the folder of the rules holds no other new file

#### Scenario: A `vault` that a user can exchange

- **WHEN** `vault part install` is run where each user can write the folder that holds `bin`, and `/etc/sudoers.d/vault-update` holds the rule of an earlier install, and in another run no file is there
- **THEN** each time it ends with 0, its standard output holds one line that names that folder and the words `다음 업데이트에도 관리자 확인 창이 뜹니다`, and there is no `/etc/sudoers.d/vault-update`

#### Scenario: A rule that cannot be taken back

- **WHEN** `vault part install` is run where each user can write the folder that holds `bin`, and the folder of the rules holds a folder with a file in it at `vault-update`
- **THEN** it ends with 1, and its message names `/etc/sudoers.d/vault-update`

#### Scenario: A step that fails before

- **WHEN** `vault part install` ends with 1 because the link cannot be written, and in another run because the rules of an enrollment that cannot be carried over cannot be deleted
- **THEN** each time no `/etc/sudoers.d/vault-update` was written
