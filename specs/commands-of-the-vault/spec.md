# commands-of-the-vault

## Purpose

States what the program `vault` does when a person runs it in a terminal: how it reads its command, how it asks for a secret, what each command changes, and with which status it ends.

`vault` ends with one of these:

| Status | When |
| --- | --- |
| 0 | the command did its work |
| 1 | the command could not do its work |
| 2 | the command asks a person something, and there is no controlling terminal |
| 64 | the command or an option is unknown or an old one, an option lacks its value, a word after a group is no act of it, `key add --vault` has no `--scheme`, or the arguments of `file use`, `update check`, `update install` or `update source` are not those that they take |
| 130 | the person cancelled |

A command of the vault is one of `file init`, `login add`, `login list`, `login remove`, `key add --vault`, `key list --vault`, `key remove --vault`, `master change`, `master recover` and `master recovery-key`. Each of them asks a person something and speaks on the controlling terminal, which is `/dev/tty` on macOS and the console on Windows. The other commands are `help`, `version`, `file where`, `file use`, `chrome connect`, `chrome disconnect`, `update check`, `update install` and `update source`: they write on the standard output. A message on the standard error starts with `vault: `.

The secret of a vault is its master password, or its recovery key when it has no master password. The key `K` of a scenario is a recovery key of the form `XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XXXX`. The place and the form of the file of the vault and of the file of a recovery key are those of the spec `file-of-the-vault`. The spec `keys-for-commands` states what `vault key add --vault`, `vault key list --vault` and `vault key remove --vault` do, `passkey-of-a-vault` what the commands do for a vault without a master password, `passkeys-of-services` what they do for a login with a passkey, `entries-of-a-company` and `passwords-that-the-vault-changes` which fields of an entry they keep, `host-of-the-extension` what `vault chrome connect` writes, and `signed-updates` and `source-of-an-update` what `vault update check`, `vault update install` and `vault update source` do.

In the scenarios V is a vault with the master password `correct horse battery` that holds a login `Mail` with the address `https://mail.example.com`, the user name `alice@example.com` and the password `old-secret-1`, where a scenario does not say otherwise. "The file stays" means that the file of the vault has the bytes that it had before.

## Requirements

### Requirement: `vault` prints its help

`vault` SHALL print the list of its commands with their options on the standard output and end with 0 for no command, for `help` without the name of a group after it, and for a command that it does not know that is given `--help` or `-h`. For a group of commands without an act, and for a group with `--help` or `-h`, it SHALL print the lines of that group alone and end with 0. For the group `otp` that holds with or without an act and whatever other words follow. For the groups `file`, `login`, `master`, `chrome` and `update` it holds with or without an act and wherever `--help` or `-h` stands on the command line, before the group too, other than for `vault update` with an old option, which the requirement of the old words takes, and for a command line with `--key` or with an option that `vault` does not know, which their requirements take. For the group `key` it holds for `--help` or `-h` before `key`, as the first word after `key`, as the first word after an act of the group, and wherever it stands after `add`, `list` or `remove` when `--vault` stands there too: any other one is a word of the act, which gets it with the others. Below `key add` with `--vault` the help SHALL name the words that `--type` takes: the six types and `none`. Below `key add` without `--vault` it SHALL say that the command also sends the key to the vault when the commands are connected to an account, and which keys stay on the computer: one with `--only-here`, one with `--until` and one of the scheme `variable`. It SHALL name `--only-here` at no other command. It SHALL ask nothing then, send no request, and open neither the terminal nor the file of the vault.

#### Scenario: Each way to the help

- **WHEN** `vault`, `vault help`, `vault show --help` and `vault show -h` are run without a controlling terminal
- **THEN** each prints on the standard output a line for `version`, a line for each of `login add`, `login list` and `login remove`, a line for each of `file init`, `file where`, `file use`, `master change`, `master recover`, `master recovery-key`, `chrome connect`, `chrome disconnect`, `update check`, `update install` and `update source`, a line for each of `otp enroll`, `otp open` and `otp forget`, and a line for each of `key add`, `key list`, `key remove`, `key run`, `key stand`, `key record`, `key state`, `key lock` and `key enroll`, and a line for each of `key add`, `key list` and `key remove` with `--vault`, prints no line that starts with an old word of a command, writes nothing on the standard error, and ends with 0

#### Scenario: The options in the help

- **WHEN** `vault help` is run
- **THEN** it names `--url` at `login add`, `--scheme`, `--url`, `--environment`, `--type`, `--asked`, `--open` and `--maker` at `key add` with `--vault`, `--environment` at `key remove` with `--vault`, `--key-file` at `master recover`, `--dir` at `chrome connect` and at `chrome disconnect`, `--yes` at `update install`, `--token` at `update source`, `--scheme`, `--url`, `--environment`, `--until`, `--access-key-id` and `--only-here` at `key add` without `--vault`, `--environment` at `key remove` without `--vault`, `--environment` and `--then` at `key run` and at `key stand`, and `--last` at `key record`

#### Scenario: The words of a type in the help

- **WHEN** `vault help` and `vault key --help` are run
- **THEN** each names `service-management`, `sending-and-malls`, `customer-data`, `server-secrets`, `usage-fees`, `team-internal` and `none` at `--type`, in the lines of `key add` with `--vault`

#### Scenario: Where an added key goes

- **WHEN** `vault`, `vault help`, `vault show --help`, `vault show -h` and `vault key --help` are run
- **THEN** each says in the lines of `key add` without `--vault` that the key is also sent to the vault when the commands are connected, and that one with `--only-here`, one with `--until` and one of the scheme `variable` stay on the computer, and names `--only-here` in the lines of no other command

#### Scenario: A group without an act

- **WHEN** `vault otp`, `vault otp --help`, `vault otp -h`, `vault otp --help enroll`, `vault otp enroll --help`, `vault otp open -h`, `vault otp forget now --help` and `vault otp show --help` are run without a controlling terminal
- **THEN** each prints on the standard output the lines of the help for `otp enroll`, `otp open` and `otp forget` and no line of another command, writes nothing on the standard error, and ends with 0

#### Scenario: The group of the keys

- **WHEN** `vault key`, `vault key --help`, `vault key -h`, `vault --help key`, `vault -h key run records`, `vault key run --help` and `vault key lock -h` are run without a controlling terminal, on macOS, and on Linux without `vault-key-presence` beside `vault`
- **THEN** each prints on the standard output the lines of the help for the nine commands of `key` and for the three with `--vault` and no line of another command, writes nothing on the standard error, and ends with 0

#### Scenario: A `--help` among the words of an act

- **WHEN** `vault key run records VALUE -- <command> --help` of an added key of the scheme `variable`, `vault key remove records --help` and `vault key remove records -h` are run
- **THEN** `vault` prints no help, the command of the run gets `--help` as its last word, and each of the two removals ends with 2

#### Scenario: Each of the four groups

- **WHEN** `vault file`, `vault file --help`, `vault file --help extra`, `vault file use /tmp/other.vault -h`, `vault file show --help`, `vault --help file`, `vault master`, `vault master --help`, `vault master change --help`, `vault --help master`, `vault chrome`, `vault chrome -h`, `vault -h chrome`, `vault chrome connect --dir D --help`, `vault update`, `vault update --help`, `vault --help update` and `vault update install --yes --help` are run without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes and the source of an update counts its requests
- **THEN** each prints on the standard output the lines of the help for the commands of its group, with the lines that go on under a command, and no line of another group, writes nothing on the standard error, ends with 0 at once, the settings file and the folder D are as they were, and no request was sent

#### Scenario: A help opens nothing

- **WHEN** `vault help`, `vault login remove --help`, `vault otp` and `vault key --help` are run on macOS without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes and the source of an update counts its requests
- **THEN** each ends with 0 at once, and no request was sent

#### Scenario: The group of the logins

- **WHEN** `vault login`, `vault login --help`, `vault login add Bank --help`, `vault login list -h`, `vault --help login remove Mail` and `vault login show --help` are run on macOS without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes
- **THEN** each prints on the standard output the lines of the help for `login add`, `login list` and `login remove` and no line of another command, writes nothing on the standard error, and ends with 0 at once

#### Scenario: A word of the help beside `--vault`

- **WHEN** `vault key add records --vault --help`, `vault key list --vault -h`, `vault key remove records --help --vault` and `vault --help key remove records --vault` are run on macOS without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes
- **THEN** each prints on the standard output the lines of the help for the group `key` and no line of another group, writes nothing on the standard error, and ends with 0 at once

#### Scenario: A word of the help beside an option that `vault` does not know

- **WHEN** `vault login --bogus --help` is run
- **THEN** it says `vault: 알 수 없는 옵션: --bogus` on the standard error, writes no line of the help, and ends with 64

#### Scenario: A word of the help beside an old option

- **WHEN** `vault update --check --help` and `vault login --key bearer --help` are run
- **THEN** the first says `vault: vault update --check 는 vault update check 로 바뀌었습니다` and the second `vault: --key 는 --scheme 으로 바뀌었습니다` on the standard error, and each writes no line of the help and ends with 64

### Requirement: `vault` refuses a command line that it does not know

For a command that it does not know without `--help` and `-h`, an option that it does not know and an option without its value, `vault` SHALL name what is wrong on the standard error, end with 64, and open neither the terminal nor the file of the vault. `--vault` SHALL be an option that it knows among the words after the act of `key add`, `key list` and `key remove` alone. Among the words after `otp` and after another act of `key` it is a word of that command.

#### Scenario: An unknown command

- **WHEN** `vault show Mail` is run
- **THEN** it says `vault: 알 수 없는 명령 "show". vault help 를 보세요.` on the standard error, writes nothing on the standard output, and ends with 64

#### Scenario: An unknown option

- **WHEN** `vault login add Mail --password old` is run
- **THEN** it says `vault: 알 수 없는 옵션: --password` on the standard error, writes nothing on the standard output, and ends with 64

#### Scenario: An option without its value

- **WHEN** `vault login add Mail --url`, `vault key add records --vault --scheme`, `vault key remove records --vault --environment`, `vault chrome connect --dir` and `vault master recover --key-file` are run
- **THEN** each names its last word on the standard error as an option that needs a value and ends with 64

#### Scenario: An option after an act of `key` without `--vault`

- **WHEN** `vault key add records --url` and `vault key lock --bogus` are run on macOS, and on Linux with `vault-key-presence` beside `vault`
- **THEN** each writes on the standard error the message of its act and no line that begins with `vault: `, the first message names `--url` as an option that needs a value, and each ends with 2

#### Scenario: Neither the terminal nor the file is opened

- **WHEN** `vault show Mail`, `vault login add Mail --password old` and `vault login add Mail --url` are run on macOS without a controlling terminal, and `VAULT_FILE` names a named pipe into which nobody writes
- **THEN** each ends with 64 at once, and none says that it needs a terminal

#### Scenario: `--vault` at a command that does not take it

- **WHEN** `vault login list --vault`, `vault login add Mail --vault`, `vault master change --vault`, `vault file where --vault` and `vault --vault key list` are run on macOS without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes
- **THEN** each says `vault: 알 수 없는 옵션: --vault` on the standard error, writes nothing on the standard output, and ends with 64 at once

#### Scenario: `--vault` as a word of another command

- **WHEN** `vault otp enroll --vault`, `vault key lock --vault` and `vault key run records VALUE -- <command> --vault` of an added key of the scheme `variable` are run on macOS, and on Linux with `vault-key-presence` beside `vault`
- **THEN** the first ends with 64 and writes the three forms that the spec `keys-by-a-code` gives, the second ends with 2, the command of the third gets `--vault` as its last word, and none says `알 수 없는 옵션: --vault`

### Requirement: A word or an option that a command does not use counts for nothing

A command of the vault, `file where`, `chrome connect`, `chrome disconnect` and `version` SHALL do their work as without it when they are given a word more than they use, or an option that only another command uses, other than `--vault`, which they do not know, and an option of a key at `vault login add` and `vault login remove`, which the requirement on those options refuses. `vault update check` and `vault update install` SHALL do so for such an option, `--yes` at `update check` among them, and SHALL end with 64 and their form for a word, as `vault file use` and `vault update source` do for one too many.

#### Scenario: A word and an option too many

- **WHEN** a person runs `vault login add Bank extra` and `vault login list extra --url x` on V
- **THEN** the first adds one login `Bank`, the second shows the logins, and each ends with 0

#### Scenario: A word at the update

- **WHEN** `vault update check extra`, `vault update install extra`, `vault file use /tmp/a.vault /tmp/b.vault` and `vault update source github:example/vault extra` are run
- **THEN** they say on the standard error `vault: 사용법: vault update check`, `vault: 사용법: vault update install [--yes]`, `vault: 사용법: vault file use <금고 파일 경로>` and a line that starts with `vault: 사용법: vault update source `, each sends no request, changes no file and ends with 64

#### Scenario: An option of another command at the update

- **WHEN** `vault update check --yes --dir D` and `vault update install --yes --url x` are run, where the source of an update has no newer version
- **THEN** the first prints and ends as `vault update check` does and the second as `vault update install --yes` does, and the folder D is as it was

#### Scenario: A word too many at a command that takes none

- **WHEN** `vault file where extra --url x`, `vault chrome connect extra --url x --dir D`, `vault chrome disconnect extra --url x --dir D` and `vault version extra --url x` are run
- **THEN** each does what it does without `extra` and `--url x` and ends as without them

#### Scenario: A word too many at a command that asks

- **WHEN** a person runs `vault login remove Mail extra --dir D`, `vault master change extra --url x`, `vault master recover extra --url x` and `vault master recovery-key extra --url x` on V, and `vault file init extra --url x` where there is no file of a vault
- **THEN** each asks what it asks without those words, does what it does without them and ends with 0

### Requirement: An option of an entry takes its value in two forms

`vault` SHALL read an option that takes an address, a scheme, an environment or a type as `--url <value>` and as `--url=<value>`. It SHALL read the value of `--dir` and of `--key-file` in the first form alone, and refuse the second as an option that it does not know.

#### Scenario: Both forms of an option

- **WHEN** a person runs `vault login add One --url one.example.com` and `vault login add Two --url=two.example.com` on V
- **THEN** the entries hold the addresses `https://one.example.com` and `https://two.example.com`

#### Scenario: Both forms at a key

- **WHEN** a person runs `vault key add One --vault --scheme bearer --environment staging --type usage-fees --url https://api.example.com/v1/` and `vault key add Two --vault --scheme=bearer --environment=staging --type=usage-fees --url=https://api.example.com/v1/` on V
- **THEN** both entries are keys with the scheme `bearer`, the environment `staging`, the type `usage-fees` and that address

#### Scenario: The second form at a folder and at a file

- **WHEN** `vault chrome connect --dir=hosts` and `vault master recover --key-file=key.txt` are run
- **THEN** they say `vault: 알 수 없는 옵션: --dir=hosts` and `vault: 알 수 없는 옵션: --key-file=key.txt`, each ends with 64, and no registration is written

#### Scenario: The first form at a folder and at a file

- **WHEN** `vault chrome connect --dir hosts` is run, and a person runs `vault master recover --key-file key.txt` where `key.txt` holds the recovery key of the vault
- **THEN** the folder `hosts` holds the registration, and the second command asks for a new master password and for no recovery key

### Requirement: A command of the vault runs in a controlling terminal alone

A command of the vault SHALL ask and answer on the controlling terminal, wherever its standard input and its standard output lead. Without a controlling terminal it SHALL say `vault: 터미널에서 직접 실행하세요. 비밀번호는 제어 터미널로만 입력받습니다` on the standard error, end with 2, and read nothing from its standard input. On Windows a console without a window SHALL count as no controlling terminal.

#### Scenario: A pipe

- **WHEN** `vault login list` is run on V without a controlling terminal, its standard input is an open file with the master password, and another program reads on from the same open file afterwards
- **THEN** `vault` says that sentence on the standard error, writes nothing on the standard output and ends with 2, and the other program reads the whole password

#### Scenario: A terminal with a pipe

- **WHEN** `vault login list` is run on V in a terminal, its standard input is a file with another text, its standard output goes to a file, and the person types the master password in the terminal
- **THEN** the terminal shows `Mail`, and the file of the standard output is empty

#### Scenario: A console without a window

- **WHEN** a program on Windows starts `vault login list` with a console of its own that has no window
- **THEN** `vault` ends with 2 and does not wait for a key

### Requirement: What is typed for a secret is not shown

`vault` SHALL show no character of a secret while it is typed, and no count of its characters. Enter SHALL end the input.

#### Scenario: A secret of several scripts

- **WHEN** a person types a master password of Latin, Hangul and an emoji at a prompt for a secret, and presses Enter
- **THEN** the terminal shows the prompt and an end of the line alone, and `vault` has the text that was typed

### Requirement: A secret is corrected while it is typed

At a prompt for a secret Backspace SHALL take the last character away and Ctrl-U all of them, and a control character that no requirement of this spec names SHALL count for nothing.

#### Scenario: Corrections

- **WHEN** a person types `correct horse battery금`, presses Backspace once and Enter, and in another run types `wrong`, presses Ctrl-U, types `correct horse battery` with a Tab in it and presses Enter
- **THEN** each opens V

### Requirement: An arrow key adds to a secret what it sends after the escape character

At a prompt for a secret `vault` SHALL leave the escape character of a key out and take the characters that the key sends after it as typed ones, so that a master password that was set with such a key opens the vault with the same keys.

#### Scenario: An arrow in a new master password

- **WHEN** a person types `correct horse battery` and the arrow to the left at both prompts of `vault file init`, and saves the recovery key
- **THEN** `vault login list` opens the file for `correct horse battery[D`, and not for `correct horse battery`

### Requirement: A person cancels a command

Ctrl-C and Ctrl-D at a prompt for a secret, Ctrl-C at another prompt, the end of the input at each prompt, and the signals SIGINT, SIGTERM and SIGHUP SHALL end a command of the vault with 130. The terminal SHALL show `취소했습니다.` and echo again what is typed, and the file SHALL stay.

#### Scenario: A prompt for a secret

- **WHEN** a person presses Ctrl-C, and in another run Ctrl-D, at the prompt for the master password of `vault master change`
- **THEN** each ends with 130 after `취소했습니다.`, the terminal echoes what is typed next, and the file stays

#### Scenario: A prompt that shows what is typed

- **WHEN** a person runs `vault login add New` on V and presses Ctrl-C, and in another run closes the input, at the prompt for the email
- **THEN** each ends with 130 after `취소했습니다.`, and the file stays

#### Scenario: A signal from another program

- **WHEN** `vault master change` waits at a prompt for a secret on macOS, and another program sends it SIGINT, in another run SIGTERM, and in a third SIGHUP
- **THEN** each ends with 130 after `취소했습니다.`, the terminal echoes what is typed next, and the file stays

#### Scenario: The input ends at a prompt for a secret

- **WHEN** a person has typed the new master password in full at the prompt of `vault master change` that asks for it again, and the terminal is closed before Enter
- **THEN** the command ends with 130, and the file stays

### Requirement: A question is answered with yes by a few words alone

`vault` SHALL take `y`, `yes`, `예`, `네` and `ㅇ`, in either case and with spaces around, as yes to a question that ends with `(y/N) `, and each other answer, an empty one among them, as no.

#### Scenario: Words for yes

- **WHEN** a person runs `vault login remove Mail` on V five times, each time on a fresh copy, and answers ` Y `, `yes`, `예`, `네` and `ㅇ`
- **THEN** each takes the entry out

#### Scenario: Another answer

- **WHEN** a person answers that question with nothing, with `n` and with `응`
- **THEN** each ends with 130 after `취소했습니다.`, and the file stays

### Requirement: Three wrong master passwords end a command

A command that opens a vault with a master password SHALL ask `마스터 비밀번호: ` up to three times, say `비밀번호가 올바르지 않습니다.` after the first and the second wrong one, and end with 1 and `vault: 비밀번호가 세 번 틀렸습니다.` after the third.

#### Scenario: The third one is right

- **WHEN** a person types two wrong passwords and then the right one at `vault login list` on V
- **THEN** the terminal shows `비밀번호가 올바르지 않습니다.` twice and then `Mail`, and the command ends with 0

#### Scenario: Three wrong ones

- **WHEN** a person types three wrong passwords
- **THEN** the terminal showed `마스터 비밀번호: ` three times, and the command asks no fourth time, says `vault: 비밀번호가 세 번 틀렸습니다.` and ends with 1

### Requirement: A command without a vault names the way to one

`login add`, `login list`, `login remove`, `key add --vault`, `key list --vault`, `key remove --vault`, `master change`, `master recover` and `master recovery-key` SHALL ask for no secret where there is no file of a vault, name the place of the file and `vault file init`, and end with 1.

#### Scenario: No file

- **WHEN** each of the nine commands is run in a terminal where there is no file of a vault
- **THEN** each says `vault: 금고가 없습니다: <the place of the file>` and `먼저 vault file init 을 실행하세요.`, asks for no secret, and ends with 1

### Requirement: `vault file init` makes a vault

`vault file init` SHALL name the place of the file, ask for a new master password, give the recovery key, and then write a vault without an entry that both open, and say `금고를 만들었습니다. vault login add <이름> 으로 항목을 추가하세요.`.

#### Scenario: A new vault

- **WHEN** a person runs `vault file init`, types `correct horse battery` twice and saves the recovery key
- **THEN** the terminal shows `새 금고를 만듭니다: <the place of the file>` before the first prompt and `금고를 만들었습니다. vault login add <이름> 으로 항목을 추가하세요.` at the end, the command ends with 0, `vault login list` opens the file with that password and says `저장된 로그인이 없습니다. vault login add <이름> 으로 추가하세요.`, and `vault master recover` opens it with that recovery key

#### Scenario: A recovery key that is not kept

- **WHEN** `vault file init` shows the recovery key, and the person then presses Ctrl-C
- **THEN** there was no file of a vault while the key was shown, the command ends with 130, and there is none afterwards

### Requirement: `vault file init` writes over no vault

`vault file init` SHALL end with 1 and leave a file that is there as it is, also a file that came while it asked. The file of the recovery key that it wrote SHALL be gone then.

#### Scenario: A vault that is there

- **WHEN** `vault file init` is run where V is
- **THEN** it says `vault: 이미 금고가 있습니다: <the place of the file>`, asks nothing, ends with 1, and the file stays

#### Scenario: A vault that came meanwhile

- **WHEN** another program writes a vault to the place of the file while `vault file init` shows the recovery key, and the person then saves the key into a folder
- **THEN** the command says `vault: 그 사이 다른 곳에서 금고가 만들어졌습니다.` and ends with 1, the file is that of the other program, and the folder holds no file of a recovery key

### Requirement: A new master password has ten characters and is typed twice

A command that takes a new master password SHALL say `마스터 비밀번호는 10자 이상이어야 합니다.` for a shorter one and `두 번 입력한 값이 다릅니다.` for two that differ, and ask again. After three attempts it SHALL say `vault: 마스터 비밀번호 설정을 그만둡니다.`, end with 1 and write nothing. A character is a code point of Unicode.

#### Scenario: Ten characters

- **WHEN** a person types a password of nine Hangul characters, and then one of ten, twice, at `vault file init`
- **THEN** the first is refused with that sentence, and the second is taken

#### Scenario: Code points

- **WHEN** a person types nine times `😀`, which is one code point and two units of UTF-16, and then `한글금고` in the form NFD, which is 11 code points and four characters on the screen, twice, at `vault file init`
- **THEN** the first is refused with that sentence, and the second is taken

#### Scenario: Two that differ

- **WHEN** a person types `correct horse battery` and then `correct horse batterz`, and after that the same password twice
- **THEN** the terminal shows `두 번 입력한 값이 다릅니다.`, and the password of the second attempt is taken

#### Scenario: Three attempts

- **WHEN** a person types a password of nine characters three times at `vault master change` on V
- **THEN** the command says `vault: 마스터 비밀번호 설정을 그만둡니다.` and ends with 1, and the file stays

### Requirement: A new recovery key is shown on a screen that leaves no trace

`file init`, `master recover` and `master recovery-key` SHALL show the new recovery key on the alternate screen of the terminal until the person presses Enter, and SHALL then clear that screen and go back to the one before. They SHALL clear it and go back likewise when Ctrl-C, Ctrl-D, or one of the signals SIGINT, SIGTERM and SIGHUP, ends the command on that screen, and SHALL then not ask for a folder. A signal at another moment SHALL clear no screen. They SHALL write the key on no other screen and on no output.

#### Scenario: The key and the screen after it

- **WHEN** a person runs `vault file init`, and on V `vault master recover` and `vault master recovery-key`, each with its standard output and its standard error in a file, reads the new key, presses Enter and saves it into a folder
- **THEN** each time the key was between the sequences that open and close the alternate screen, the closing one came after one that clears it, and what the terminal shows afterwards and the two files hold no group of the key

#### Scenario: Ctrl-C on that screen

- **WHEN** the person presses `x` and then Ctrl-C on that screen of `vault master recovery-key`
- **THEN** the terminal stays on that screen at the `x`, clears it and goes back to the screen before at Ctrl-C, and shows no question for a folder, the command ends with 130, and the file stays

#### Scenario: Ctrl-D on that screen

- **WHEN** the person presses `x` and then Ctrl-D on that screen of `vault master recovery-key`
- **THEN** the terminal stays on that screen at the `x`, clears it and goes back to the screen before at Ctrl-D, and shows no question for a folder, the command ends with 130, and the file stays

#### Scenario: A signal on that screen

- **WHEN** another program sends SIGINT to `vault master recovery-key`, SIGTERM to `vault master recover` and SIGHUP to `vault file init` while the new key is on that screen
- **THEN** each time the terminal clears that screen and goes back to the one before, then shows `취소했습니다.` and echoes what is typed next, neither a group of the key nor a question for a folder comes after the way back, the command ends with 130, and the file is as it was, or is not there for `vault file init`

#### Scenario: A signal before that screen and after it

- **WHEN** another program sends `vault master recovery-key` SIGHUP at the prompt for the master password, and in another run SIGINT at the question for the folder, after the person pressed Enter on that screen
- **THEN** the first terminal gets no sequence that clears a screen or closes the alternate one, the second gets none after that question, and each command ends with 130

### Requirement: A new recovery key is saved into a folder

After that screen the command SHALL ask for a folder, with the folder of the configuration or `~/Documents/vault-recovery` as the one that Enter takes, and SHALL ask whether to save there. A folder that is typed as `~/<name>` SHALL be one in the home folder. On a yes it SHALL write the file of the recovery key and name its path. On a no, and when the file cannot be written, it SHALL ask for the folder again, up to three times.

#### Scenario: The folder that Enter takes

- **WHEN** a person presses Enter at the question for the folder and answers `y`
- **THEN** `~/Documents/vault-recovery` holds a file of the recovery key, the terminal says `저장했습니다: <the path of the file>`, and the command asks for no character of the key

#### Scenario: A folder in the home folder

- **WHEN** a person types `~/keys` at the question for the folder and answers `y`
- **THEN** the folder `keys` of the home folder holds the file, and the working folder holds no folder `~`

#### Scenario: Another folder after a no

- **WHEN** a person types a folder, answers `n`, types another folder and answers `y`
- **THEN** the second folder alone holds a file of the recovery key, and the next command that asks offers the second folder

#### Scenario: A folder that cannot be written

- **WHEN** a person names a folder in which the user may write nothing, answers `y`, and then names one that can be written
- **THEN** the terminal says `저장하지 못했습니다: ` with the reason and asks again, and the second folder holds the file

### Requirement: A recovery key that is not saved is confirmed by its last characters

When the person answers `-` at the question for the folder, and after three answers that saved nothing, the command SHALL ask for the last four characters of the key, take them in either case, and show the key again after a wrong answer. After three wrong answers it SHALL end with 130 and write nothing.

#### Scenario: The right characters

- **WHEN** a person answers `-` at `vault file init` and types the last four characters of the key in lower case
- **THEN** the vault is made, and no folder holds a file of the recovery key

#### Scenario: Three folders that saved nothing

- **WHEN** a person names a folder at `vault master recovery-key` on V and answers `n`, three times, and then types the last four characters of the key
- **THEN** the command asks for no fourth folder and ends with 0, no folder holds a file of the recovery key, and the new key opens V

#### Scenario: Three wrong answers

- **WHEN** a person answers `-` at `vault master recovery-key` on V and types `0000` three times, where the key ends with other characters
- **THEN** the key was shown again after each, the command ends with 130, and the file stays

### Requirement: `vault login add` adds a login

`vault login add <name>` SHALL ask for the email, which it shows, and for the password twice, and SHALL add a login with that name when no entry has it. An empty email SHALL be taken as no user name. It SHALL ask up to three times for a password when one is empty or its two entries differ. Without a name it SHALL ask for no password and end with 1.

#### Scenario: A new login

- **WHEN** a person runs `vault login add Bank` on V, and types the master password, an email and a password twice
- **THEN** the terminal shows the email behind `이메일: ` and an end of the line alone behind each prompt for the password, the command says `저장했습니다: Bank` and ends with 0, and the vault holds a login `Bank` with that email, that password and no address

#### Scenario: A login without an email

- **WHEN** a person runs `vault login add Bank` on V, presses Enter at the email and types a password twice
- **THEN** the command asks for the email once and ends with 0, and the vault holds a login `Bank` with an empty user name and that password

#### Scenario: Two passwords that differ and an empty one

- **WHEN** a person types nothing, then two passwords that differ, and then the same password twice
- **THEN** the terminal says `비어 있을 수 없습니다.` and `두 번 입력한 값이 다릅니다.`, and the third is saved

#### Scenario: Three passwords that differ

- **WHEN** a person types two passwords that differ three times
- **THEN** the command says `vault: 비밀번호 입력을 그만둡니다.` and ends with 1, and the file stays

#### Scenario: No name

- **WHEN** a person runs `vault login add` without a name
- **THEN** it says `vault: 이름을 주세요: vault login add <이름>`, asks for no password and ends with 1

### Requirement: `vault login add` keeps the origin of an address alone

With `--url` the login SHALL hold the scheme, the host and the port of the address alone, in lower case, with `https` where no scheme was given and without a port that the scheme implies.

#### Scenario: An address with a path

- **WHEN** a person adds a login with `--url Bank.example.com/login?next=1`
- **THEN** its address is `https://bank.example.com`

#### Scenario: Addresses with a port and with `http`

- **WHEN** logins are added with `--url http://localhost:3000/a`, `--url https://a.example.com:443` and `--url ' '`
- **THEN** their addresses are `http://localhost:3000`, `https://a.example.com` and empty

### Requirement: `vault login add` refuses an address that no login can hold

For an address that cannot be read, that has another scheme than `http` and `https`, whose host has a character outside ASCII, and whose host has no dot and is none of `localhost`, `127.0.0.1` and `::1`, `vault login add` SHALL name the address, ask for no password and end with 1. It SHALL save a login for each of these three hosts, `::1` as `[::1]`.

#### Scenario: Each such address

- **WHEN** `vault login add New` is run with `--url ftp://example.com`, `--url https://금고.example`, `--url intranet` and `--url 'https://exa mple.com'`
- **THEN** each names the address, asks for no password and ends with 1, and the file stays

#### Scenario: The computer itself

- **WHEN** logins are added with `--url http://localhost`, `--url http://127.0.0.1:8080` and `--url 'http://[::1]:3000'`
- **THEN** each is saved, with the addresses `http://localhost`, `http://127.0.0.1:8080` and `http://[::1]:3000`

### Requirement: `vault login add` changes a login that has the name

When a login has the name, in either case, `vault login add` SHALL ask `"Mail" 항목이 이미 있습니다. 수정할까요? (y/N) ` with the name as the entry has it, and on a yes ask for an email and a password that Enter leaves as they are, and say `수정했습니다: ` with the name as it was typed. It SHALL keep the name as the entry has it, and the address without `--url`. It SHALL show neither the email nor the password that the login has.

#### Scenario: Another password

- **WHEN** a person runs `vault login add mail` on V, confirms, presses Enter at the email and types another password twice
- **THEN** the terminal shows `"Mail" 항목이 이미 있습니다. 수정할까요? (y/N) ` and at the end `수정했습니다: mail`, the login `Mail` holds the email and the address that it had and the new password, no other entry was added, and the terminal showed neither `alice@example.com` nor `old-secret-1`

#### Scenario: Another email and another address

- **WHEN** a person runs `vault login add Mail --url post.example.com` on V, confirms, types another email and presses Enter at the password
- **THEN** the login holds the new email, the address `https://post.example.com` and the password that it had

#### Scenario: No confirmation

- **WHEN** a person answers that question with `n`
- **THEN** the command asks for no email, ends with 130, and the file stays

### Requirement: A command writes its change onto the file as it is then

`login add`, `login remove`, `key add --vault`, `key remove --vault`, `master change`, `master recover` and `master recovery-key` SHALL read the file again when the person has answered, and write their change into what it holds then. When it then holds another vault, and when it is gone, they SHALL say on the standard error why they stop, end with 1 and write no vault, and the file of a recovery key that they wrote SHALL be gone. When it holds the entry no more that the person confirmed to change with `login add` or `key add --vault`, the command SHALL say so on the standard error, end with 1 and leave the file as it is, whatever the person typed. When the login that the person confirmed to change with `login add` is a key by then, `login add` SHALL say what it says for the name of a key, end with 1 and leave the file as it is.

#### Scenario: An entry that came meanwhile

- **WHEN** `vault login add New` waits for the password, the extension saves a login `Shop`, and the person then types the password
- **THEN** the vault holds `Mail`, `Shop` and `New`

#### Scenario: A master password while an entry came

- **WHEN** `vault master change` waits for the new master password, the extension saves a login `Shop`, and the person then types the new one twice
- **THEN** the new master password opens the vault, and it holds `Mail` and `Shop`

#### Scenario: A removal while an entry came

- **WHEN** `vault login remove Mail` on V, and in another run `vault key remove records --vault` on a vault that holds the key `records` alone, waits for the answer to its question, the extension saves a login `Shop`, and the person then answers `y`
- **THEN** each time the vault holds `Shop` alone

#### Scenario: A recovery key while an entry came

- **WHEN** `vault master recover`, and in another run `vault master recovery-key`, waits at the screen of the new recovery key, the extension saves a login `Shop`, and the person then saves the key into a folder
- **THEN** the new recovery key opens the vault each time, and it holds `Mail` and `Shop`

#### Scenario: Another vault

- **WHEN** `vault master recovery-key` waits at its screen, another vault is put in the place of the file, and the person then saves the key into a folder
- **THEN** the command says `vault: 그 사이 금고 파일이 다른 금고로 바뀌었습니다. 다시 실행하세요.` and ends with 1, the file is that other vault, and the folder holds no file of a recovery key

#### Scenario: Another vault at each other command

- **WHEN** `vault login add New`, `vault login remove Mail`, `vault master change` and `vault master recover` each wait for the last answer of the person, another vault is put in the place of the file, and the person then gives that answer
- **THEN** the first two say `vault: 금고 데이터를 복호화할 수 없습니다. 데이터가 손상되었을 수 있습니다`, the last two `vault: 그 사이 금고 파일이 다른 금고로 바뀌었습니다. 다시 실행하세요.`, each ends with 1, the file is that other vault, and no folder holds a file of the new recovery key

#### Scenario: A file that went

- **WHEN** `vault login add New`, `vault login remove Mail`, `vault master change`, `vault master recover` and `vault master recovery-key` each wait for the last answer of the person, the file of the vault is deleted, and the person then gives that answer
- **THEN** each says `vault: 금고가 없습니다: <the place of the file>` and `먼저 vault file init 을 실행하세요.` and ends with 1, there is no file of a vault, and no folder holds a file of the new recovery key

#### Scenario: A login that went

- **WHEN** a person runs `vault login add Mail` on V, confirms the change, the extension takes `Mail` out and saves a login `Shop`, and the person then presses Enter at the email and at the password, in another run types another email and presses Enter at the password, and in a third types another email and another password
- **THEN** each time the command says `vault: 그 사이 "Mail" 항목이 없어졌습니다. 다시 실행하세요.` and ends with 1, and the file has the bytes that the extension wrote

#### Scenario: A login that went before it became a key

- **WHEN** a person runs `vault key add Mail --vault --scheme bearer --url https://api.example.com/` on V, confirms the change, the extension takes `Mail` out and saves a login `Shop`, and the person then types a value twice
- **THEN** the command says `vault: 그 사이 "Mail" 항목이 없어졌습니다. 다시 실행하세요.` and ends with 1, and the file has the bytes that the extension wrote

#### Scenario: A login that became a key

- **WHEN** a person runs `vault login add Mail` on V, confirms the change, another program makes `Mail` a key with the scheme `bearer`, and the person then types another email and another password
- **THEN** the command says on the standard error that `Mail` is a key and names `vault key add Mail --vault --scheme bearer`, and ends with 1, and the file has the bytes that the other program wrote

#### Scenario: A key that went

- **WHEN** a vault holds the key `records` of the environment `staging` that asks for each use, a person runs `vault key add records --vault --scheme bearer --url https://api.example.com/ --environment staging` and confirms the change, the extension takes the key out, and the person then types a value twice
- **THEN** the command says `vault: 그 사이 "records" (staging) 항목이 없어졌습니다. 다시 실행하세요.` and ends with 1, and the file has the bytes that the extension wrote

### Requirement: `vault login list` prints the names of the logins in order

`vault login list` SHALL print each login on a line of its own, in the order of the names without regard to case, with its name and with the host and the port of its address, and then the count of the logins. It SHALL print no key, which is here each entry with `kind: key` whatever its address and its scheme, no email, no password and no note. For a vault without a login it SHALL say `저장된 로그인이 없습니다. vault login add <이름> 으로 추가하세요.`, print no count and end with 0. The scheme of the address SHALL stand before the host when it is not `https`.

#### Scenario: Three logins

- **WHEN** a person runs `vault login list` on a vault that holds the logins `beta` for `https://b.example.com`, `Alpha` for `http://localhost:3000` and `gamma` without an address, each with an email, a password and a note, and the key `records`
- **THEN** the terminal shows the lines `Alpha  ·  http://localhost:3000`, `beta  ·  b.example.com` and `gamma` in this order, then an empty line and `3개`, no email, no password and no note, and no line of the key

#### Scenario: A port at `https`

- **WHEN** a person runs `vault login list` on a vault with a login `beta` for `https://b.example.com:8443`
- **THEN** the terminal shows the line `beta  ·  b.example.com:8443`

#### Scenario: A list of the logins of an empty vault

- **WHEN** a person runs `vault login list` on a vault without an entry
- **THEN** the terminal shows `저장된 로그인이 없습니다. vault login add <이름> 으로 추가하세요.` and no count, and the command ends with 0

#### Scenario: A list of the logins of a vault with keys alone

- **WHEN** a person runs `vault login list` on a vault that holds the key `records` and no login
- **THEN** the terminal shows `저장된 로그인이 없습니다. vault login add <이름> 으로 추가하세요.`, no line of the key and no count, and the command ends with 0

### Requirement: `vault login remove` takes a login out

`vault login remove <name>` SHALL find a login by its name in either case, ask `"Mail" 항목을 지울까요? (y/N) ` with the name as the entry has it, and on a yes take the login out and say `지웠습니다: Mail`.

#### Scenario: An entry

- **WHEN** a person runs `vault login remove MAIL` on V and confirms
- **THEN** the command asks `"Mail" 항목을 지울까요? (y/N) `, says `지웠습니다: Mail` and ends with 0, and the vault holds no entry

### Requirement: `vault login remove` names the logins that are like a name that no entry has

`vault login remove` SHALL end with 1 for a name that no entry has, and name each login whose name holds that text, and no key, in either case. Without a name it SHALL say so and end with 1.

#### Scenario: A part of a name

- **WHEN** a person runs `vault login remove mai` on a vault that holds the login `Mail` and the key `mail-sender`
- **THEN** the terminal shows `비슷한 항목: Mail`, the command says `vault: "mai" 항목이 없습니다.` and ends with 1, and the file stays

#### Scenario: A name that nothing holds, and none

- **WHEN** a person runs `vault login remove Bank` and `vault login remove` on V
- **THEN** the first says `vault: "Bank" 항목이 없습니다.` and names no other entry, the second says `vault: 항목 이름을 주세요.`, and each ends with 1

#### Scenario: A part of two names

- **WHEN** a person runs `vault login remove mai` on a vault that holds the logins `Mail` and `Mailing list`, listed in this order in the file
- **THEN** the terminal shows `비슷한 항목: Mail, Mailing list`, the command says `vault: "mai" 항목이 없습니다.` and ends with 1, and the file stays

### Requirement: `vault master change` puts another master password in the place of the first

`vault master change` SHALL ask for the master password and for the new one, and write the new one into the file. The recovery key and the entries SHALL stay. It SHALL say that a copy of the file from before opens with the old one.

#### Scenario: Another master password

- **WHEN** a person runs `vault master change` on V, types the master password and then `another long secret` twice
- **THEN** the command says `마스터 비밀번호를 바꿨습니다. 이 파일의 옛 사본(백업)은 옛 비밀번호로 계속 열리니 지우세요.` and ends with 0, the new password and the recovery key open the file, the old password does not, and the vault holds `Mail`

### Requirement: `vault master recover` gives a vault another master password for its recovery key

`vault master recover` SHALL ask for the recovery key without showing it, up to three times, then for a new master password, and then give a new recovery key. The file SHALL then open with the two new ones and with neither of the old ones.

#### Scenario: The recovery key is typed

- **WHEN** a person runs `vault master recover` on V, types the recovery key, a new master password twice, and saves the new recovery key
- **THEN** the terminal shows an end of the line alone behind the prompt for the recovery key, the command says `새 마스터 비밀번호와 새 복구 키를 적용했습니다.` and ends with 0, the new password and the new recovery key open the file, and the old password and the old recovery key do not

#### Scenario: Wrong recovery keys

- **WHEN** a person types the recovery key of another vault, a text of another form and the recovery key of another vault again
- **THEN** the terminal says `복구 키가 올바르지 않습니다.` and `복구 키 형식이 올바르지 않습니다 (XXXX-XXXX-… 8묶음, 32글자).`, the command ends with 1 after the third, and the file stays

#### Scenario: The new recovery key is not kept

- **WHEN** the person presses Ctrl-C on the screen of the new recovery key
- **THEN** the command ends with 130, and the old password and the old recovery key open the file

### Requirement: `vault master recover` reads the recovery key from a file

With `--key-file <path>` `vault master recover` SHALL take the first recovery key that the file holds, in either case, and ask for none. A recovery key of a file is 8 groups of 4 letters or digits with a hyphen between them, with `O` read as `0` and `I` and `L` as `1`; a key that is written without its hyphens is none. When the file cannot be read, holds no recovery key, or holds one that does not open the vault, the command SHALL name the file, ask for no master password and end with 1.

#### Scenario: The file of a recovery key

- **WHEN** a person runs `vault master recover --key-file` with the file that `vault file init` wrote, and with a file that holds K in lower case alone, each on a vault that the key opens
- **THEN** each says `복구 키 파일을 확인했습니다: <the path>`, asks for no recovery key and goes on with the new master password

#### Scenario: Two keys in one file

- **WHEN** a person runs `vault master recover --key-file` with a file that holds the key of the vault and below it the key of another vault, and with a file that holds the two the other way round
- **THEN** the first goes on with the new master password, and the second names the path, asks for no master password and ends with 1

#### Scenario: The key in another writing

- **WHEN** a person runs `vault master recover --key-file key.txt` where the key of the vault has a `0` and the file holds it with `O` in the places of `0`, and where the file holds the key without its hyphens
- **THEN** the first goes on with the new master password, and the second says `vault: key.txt 에서 복구 키(XXXX-XXXX-… 8묶음)를 찾지 못했습니다.`, asks for no key and no master password, and ends with 1

#### Scenario: Files that open nothing

- **WHEN** the path names no file, a file with the text `hello`, and a file with the recovery key of another vault
- **THEN** each command names the path, asks for no master password and ends with 1, and the file stays

### Requirement: `vault master recovery-key` puts another recovery key in the place of the first

`vault master recovery-key` SHALL ask for the secret of the vault and give a new recovery key. The file SHALL then open with the new one and with the same master password, and not with the old one.

#### Scenario: Another recovery key

- **WHEN** a person runs `vault master recovery-key` on V, types the master password and saves the new key
- **THEN** the command says `복구 키를 새로 발급했습니다.` and ends with 0, the new recovery key and the master password open the file, and the old recovery key does not

### Requirement: `vault version` prints the version of the build

`vault version` SHALL print the version that the build gave it, which is `dev` when it gave none. `vault --version` and `vault -V`, as the first word of the command line, SHALL do what `vault version` does with the words that follow. After another word each of the two is an option that `vault` does not know, or a word of the act where the group reads its own words. `-v` SHALL stay an option that `vault` does not know.

#### Scenario: A build with a version and one without

- **WHEN** `vault version` is run of a build with the version `1.1.7` and of a build without one
- **THEN** the first prints `1.1.7`, the second `dev`, and each ends with 0

#### Scenario: The version as an option

- **WHEN** `vault --version`, `vault -V`, `vault --version extra` and `vault -V --url x` are run of a build with the version `1.1.7`
- **THEN** each prints `1.1.7` on the standard output and nothing on the standard error, and ends with 0

#### Scenario: An option that is refused

- **WHEN** `vault login --version`, `vault login list -V`, `vault --help --version`, `vault --version --bogus` and `vault -v` are run
- **THEN** each says on the standard error that its last word is an option that `vault` does not know, writes nothing on the standard output, and ends with 64

#### Scenario: The version among the words of an act

- **WHEN** `vault key run records VALUE -- <command> --version` and the same line with `-V` in its place are run of an added key of the scheme `variable`, and `vault otp enroll --version`
- **THEN** the command gets `--version` in the first and `-V` in the second as its last word, the third writes the three forms that the spec `keys-by-a-code` gives and ends with 64, and none prints a version

### Requirement: `vault` ends without a message of its inside at a file that it cannot read

For a file of the vault that has another form, for a configuration file that cannot be read, and for a file that it may not open, `vault` SHALL say on the standard error what is wrong in a sentence that starts with `vault: `, end with 1, and write nothing.

#### Scenario: Three such files

- **WHEN** `vault login list` is run where the file of the vault holds `{}`, where the configuration file holds `{`, and where the user may not read the file of the vault
- **THEN** each says one such sentence on the standard error and nothing on the standard output, asks for no password, ends with 1, and the files stay

### Requirement: A group of `vault` reads an act after its name

`vault` SHALL read `file`, `login`, `master`, `chrome` and `update` as groups of commands: `file` with the acts `init`, `where` and `use`, `login` with `add`, `list` and `remove`, `master` with `change`, `recover` and `recovery-key`, `chrome` with `connect` and `disconnect`, and `update` with `check`, `install` and `source`. The group is the first word of the command line that is no option and no value of an option, and the act is the next such word: an option stands before the group, between the group and the act, and after the act, as it stood before and after a command. `vault <group> <act>` SHALL do, with the words and the options of the command line, what the requirements say of that command. For a word after the group that is no act of it and not `help`, on a command line with neither `--help` nor `-h`, `vault` SHALL write on the standard error the line `vault: 알 수 없는 명령 "<group> <word>".` and after it the lines of the help of that group, write nothing on the standard output, end with 64, send no request, and open neither the terminal nor the file of the vault. `vault update` with `--apply`, which a program starts, and with `--check` or `--yes` and no act, which are old words, has no such word: the first does what the spec `signed-updates` says of it, and the others what the requirement of the old words says.

#### Scenario: Each act is read

- **WHEN** `vault file init`, `vault file where`, `vault file use /tmp/other.vault`, `vault login add Bank`, `vault login list`, `vault login remove Mail`, `vault master change`, `vault master recover`, `vault master recovery-key`, `vault chrome connect --dir D`, `vault chrome disconnect --dir D`, `vault update check`, `vault update install --yes` and `vault update source` are run without a controlling terminal, where the source of an update has no newer version
- **THEN** none ends with 64, none writes `알 수 없는 명령` or a line of the help, the seven that ask a person say that they need a terminal and end with 2, and each of the others does what its requirement says of it

#### Scenario: An option before the group and before the act

- **WHEN** `vault --dir D chrome connect` and `vault chrome --dir D disconnect` are run
- **THEN** the first writes the registration into the folder D, the second takes it away from there, and each ends with 0

#### Scenario: A word that is no act

- **WHEN** `vault file show`, `vault login rm`, `vault login show Mail`, `vault master passwd`, `vault chrome connect-chrome`, `vault update now`, `vault update --dir D now` and `vault master ''` are run on macOS without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes and the source of an update counts its requests
- **THEN** each ends with 64 at once, writes nothing on the standard output, writes on the standard error the line that names its group and that word and then the lines of the help of that group and of no other, and no request was sent

#### Scenario: An act of another group

- **WHEN** `vault file change`, `vault login init`, `vault master init` and `vault chrome check` are run
- **THEN** each ends with 64 and the lines of the group that was named, and does nothing of the command of the other group

#### Scenario: The word that a program starts an update with

- **WHEN** `vault update --apply` runs with one file
- **THEN** it ends as the spec `signed-updates` says of one file, and writes no line of the help of the group

### Requirement: An old word of `vault` ends with the command that took its place

An old word is `init`, `where`, `use`, `passwd`, `recover`, `recovery-key`, `connect-chrome`, `disconnect-chrome`, `update-source`, `add`, `list` or `rm` as the first word of the command line that is no option and no value of an option. `vault` with an old word, whatever words and options stand before and after it, a word of the help among them, SHALL do none of the work of that word: it opens neither the terminal nor the file of the vault and changes no file. It SHALL write on the standard error `vault: ` and the one line of the table, write nothing on the standard output, and end with 64. `vault update` SHALL end so, and send no request, with `--check` on its command line, with or without an act and a word of the help, and with `--yes` and no act. With both and no act it SHALL write the line of `--check`.

| The old word | The line |
| --- | --- |
| `vault init` | `vault init 은 vault file init 으로 바뀌었습니다` |
| `vault where` | `vault where 는 vault file where 로 바뀌었습니다` |
| `vault use` | `vault use 는 vault file use 로 바뀌었습니다` |
| `vault passwd` | `vault passwd 는 vault master change 로 바뀌었습니다` |
| `vault recover` | `vault recover 는 vault master recover 로 바뀌었습니다` |
| `vault recovery-key` | `vault recovery-key 는 vault master recovery-key 로 바뀌었습니다` |
| `vault connect-chrome` | `vault connect-chrome 은 vault chrome connect 로 바뀌었습니다` |
| `vault disconnect-chrome` | `vault disconnect-chrome 은 vault chrome disconnect 로 바뀌었습니다` |
| `vault update-source` | `vault update-source 는 vault update source 로 바뀌었습니다` |
| `vault add` | `vault add 는 vault login add 와 vault key add --vault 로 바뀌었습니다` |
| `vault list` | `vault list 는 vault login list 와 vault key list --vault 로 바뀌었습니다` |
| `vault rm` | `vault rm 은 vault login remove 와 vault key remove --vault 로 바뀌었습니다` |
| `vault update --check` | `vault update --check 는 vault update check 로 바뀌었습니다` |
| `vault update --yes` | `vault update --yes 는 vault update install --yes 로 바뀌었습니다` |

#### Scenario: Each old word

- **WHEN** each of the twelve old words is run alone, with `--help` after it, with `-h` after it and with the word `x` after it, on macOS without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes
- **THEN** each ends with 64 at once, writes nothing on the standard output, and writes on the standard error `vault: ` and the line of its word and no other line

#### Scenario: The old options of the update

- **WHEN** `vault update --check`, `vault update --check --yes`, `vault update --yes --check`, `vault update --check --help`, `vault update install --check` and `vault update --yes` are run on macOS without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes and the source of an update counts its requests
- **THEN** the first five write the line of `vault update --check` and the last the line of `vault update --yes` on the standard error and no other line, each writes nothing on the standard output and ends with 64 at once, and no request was sent

#### Scenario: An old word that wrote a setting

- **WHEN** `vault use /tmp/other.vault`, `vault connect-chrome --dir D`, `vault --dir D connect-chrome`, `vault disconnect-chrome --dir D` and `vault update-source github:example/vault` are run, where the folder D holds a registration
- **THEN** each ends with 64 and the line of its word, and the settings file, the folder D and the configuration file of the source are as they were

#### Scenario: A recovery by the old word

- **WHEN** a person runs `vault recover --key-file F` in a terminal on V, with a file F that holds the recovery key of V
- **THEN** it ends with 64 and the line of `vault recover`, the terminal shows no question, and the file stays

#### Scenario: An old word of an entry

- **WHEN** a person runs `vault add Bank`, `vault add records --key bearer --url https://api.example.com/`, `vault list --vault`, `vault rm Mail`, `vault --help add` and `vault add Mail --password x` in a terminal on V
- **THEN** each ends with 64, writes on the standard error `vault: ` and the line of its word and no other line, the terminal shows no question, and the file stays

### Requirement: What a program of the vault tells a person to type is a command of a group

Where a message of a program of the repository, a text of the extension or of a script of the install, a saved recovery key file, `README.md` or `extension/README.md` names one of the fourteen commands of `file`, `login`, `master`, `chrome` and `update`, it SHALL name it as `vault <group> <act>`. None of them SHALL hold `vault` followed by one of the twelve old words, or `vault update` followed by another word than `check`, `install`, `source` or `--apply`, other than where `vault` reads the old words and writes their lines. The two documents SHALL hold no text between backticks that starts with one of the old words other than `add` and `list`, which are acts of `login` and of `key` too. A script of the install, a script of a release and a job of the checks that start one of those commands SHALL start it by its group and its act. The extension SHALL tell that a source needs a token from the message of the host that names `vault update source --token`.

#### Scenario: The texts of the repository

- **WHEN** the folder `src` of each crate of the repository, the sources of the extension, the scripts of the install and of a release, the workflows and the two documents are read
- **THEN** none holds `vault init`, `vault where`, `vault use`, `vault passwd`, `vault recover`, `vault recovery-key`, `vault connect-chrome`, `vault disconnect-chrome`, `vault update-source` or `vault` before the word `add`, `list` or `rm`, and none holds `vault update` before another word than `check`, `install`, `source` or `--apply`, other than the file of `vault` that reads the old words; the two documents hold no text between backticks that starts with `init`, `where`, `use`, `passwd`, `recover`, `recovery-key`, `connect-chrome`, `disconnect-chrome`, `update-source` or `rm`; and no script of the install or of a release and no job of a workflow starts `vault` with an old word

#### Scenario: A message that names a command

- **WHEN** `vault login add Mail` is run where there is no file of a vault, `vault update install` is run without a controlling terminal, and `vault file init` saves a recovery key file
- **THEN** the first names `vault file init`, the second `vault update install --yes`, and the file `vault master recover --key-file`

#### Scenario: The extension and the token of a source

- **WHEN** the host answers the extension with the error of an access that was refused, which names `vault update source --token`, and in another run with an error that names no token
- **THEN** the extension says after the first that the source needs a token, and not after the second

### Requirement: A login takes no option of a key

`vault login add` and `vault login remove` with `--scheme`, `--environment`, `--type`, `--asked`, `--open` or `--maker` SHALL ask for nothing, change nothing and end with 1. The message of the first SHALL name `vault key add --vault`, and that of the second `vault key remove <name> --vault` with the name that was given, and with `--environment <word>` when one was given.

#### Scenario: Each option of a key at the add

- **WHEN** a person runs `vault login add work-mail` on V with `--scheme bearer --url https://api.example.com/`, with `--environment staging`, with `--type usage-fees`, with `--asked`, with `--open` and with `--maker`
- **THEN** each ends with 1 and names `vault key add --vault` on the standard error, the terminal shows no question, and the file stays

#### Scenario: Each option of a key at the removal

- **WHEN** a person runs `vault login remove Mail` on V with `--environment staging`, with `--scheme bearer`, with `--type usage-fees`, with `--asked`, with `--open` and with `--maker`
- **THEN** each ends with 1, the first names `vault key remove Mail --vault --environment staging` on the standard error and the others `vault key remove Mail --vault` without an environment, the terminal shows no question, and the file stays

### Requirement: The old option `--key` ends with the option that took its place

`vault` with `--key`, with a value after it, as `--key=<value>` or as the last word of the command line, SHALL write on the standard error the one line `vault: --key 는 --scheme 으로 바뀌었습니다`, whatever else stands on the command line, a word of the help among it. It SHALL write nothing on the standard output, end with 64, and open neither the terminal nor the file of the vault. An old word on the same command line ends with the line of that word. The words after `otp`, and those after an act of `key` on a command line without `--vault` after the act, are no words that this requirement reads.

#### Scenario: The old option at each kind of command

- **WHEN** `vault login add Mail --key bearer`, `vault login add Mail --key bearer --help`, `vault key add records --vault --key bearer --url https://api.example.com/`, `vault key remove records --vault --key bearer`, `vault file where --key bearer`, `vault --key bearer key list`, `vault login add Mail --bogus --key bearer` and `vault login show --key bearer` are run on macOS without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes
- **THEN** each writes on the standard error `vault: --key 는 --scheme 으로 바뀌었습니다` and no other line, writes nothing on the standard output, and ends with 64 at once

#### Scenario: The old option in one word and as the last word

- **WHEN** `vault login add Mail --key=bearer`, `vault key add records --vault --key=bearer`, `vault login add Mail --key` and `vault key add records --vault --key` are run on macOS without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes
- **THEN** each writes that line on the standard error and no other line, writes nothing on the standard output, and ends with 64 at once

#### Scenario: The old option beside an old word

- **WHEN** `vault add Mail --key bearer`, `vault --key bearer list` and `vault passwd --key` are run
- **THEN** each writes on the standard error the line of its old word and no line on `--scheme`, writes nothing on the standard output, and ends with 64

#### Scenario: The old option after an act of `key` without `--vault`

- **WHEN** `vault key add records --key bearer`, `vault key lock --key x` and `vault key run records VALUE -- <command> --key x` of an added key of the scheme `variable` are run on macOS, and on Linux with `vault-key-presence` beside `vault`
- **THEN** the first two end with 2, the command of the third gets `--key` and `x` as its last words, and none writes `vault: --key 는 --scheme 으로 바뀌었습니다`

#### Scenario: The old option after an act of `otp`

- **WHEN** `vault otp enroll --key x` is run
- **THEN** it ends with 64 and writes the three forms on the standard error, as the spec `keys-by-a-code` says of an option after `enroll`, and no line on `--scheme`

### Requirement: `vault login remove` refuses a name that keys alone have

For a name that a key has and no login, in either case, `vault login remove` SHALL ask for no confirmation, change nothing and end with 1, and its message SHALL name `vault key remove <name> --vault` and each environment that the keys of that name have.

#### Scenario: A name that keys alone have

- **WHEN** a person runs `vault login remove records` on a vault that holds the key `records` for `production`, for `staging` and without an environment, and no login of that name
- **THEN** the command asks for no confirmation and ends with 1, its message names `vault key remove records --vault`, `production` and `staging`, and the file stays

#### Scenario: The name of a key in another case

- **WHEN** a person runs `vault login remove RECORDS` on a vault that holds the key `records` and no login of that name
- **THEN** the command asks for no confirmation and ends with 1, its message names `vault key remove` and `--vault`, and the file stays

#### Scenario: A login and a key of one name

- **WHEN** a person runs `vault login remove records` on a vault that holds a login `Records` with a passkey and a key `records` without an environment, and confirms
- **THEN** the command ends with 0, the vault holds the login no more, and the key is as it was

### Requirement: The word `help` beside a group prints the help of that group

`vault help <group>` and `vault <group> help` SHALL print on the standard output the lines of the help for that group alone and end with 0, for each of the groups `file`, `login`, `master`, `chrome`, `otp`, `key` and `update`, on each system. The group is the first word after `help`, or `help` the first word after the group, and the words that follow the two count for nothing. For another first word after `help`, `vault` SHALL print the whole help. An option that `vault help` refuses is refused at `vault help <group>` too, and one that `vault <group> --help` refuses at `vault <group> help`, each with the same line. `vault` SHALL ask nothing then, send no request, and open neither the terminal nor the file of the vault.

#### Scenario: Both forms at each group

- **WHEN** `vault help <group>` and `vault <group> help` are run for each of the seven groups, and `vault help key run`, `vault key help run`, `vault otp help enroll`, `vault login help add Bank` and `vault chrome --dir D help` as well, on macOS, Linux and Windows, without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes and the source of an update counts its requests
- **THEN** each prints on the standard output the lines of the help for the commands of its group and no line of another group, writes nothing on the standard error, ends with 0 at once, and no request was sent

#### Scenario: Another word after `help`

- **WHEN** `vault help version`, `vault help show` and `vault help show key` are run
- **THEN** each prints what `vault help` prints and ends with 0

#### Scenario: The word `help` after an act of a group

- **WHEN** `vault login remove help` is run where a login is named `help`, and `vault file use help`
- **THEN** the first asks about that login, the second writes the path `help` into the settings file, and neither prints a line of the help

#### Scenario: A refused option beside the word `help`

- **WHEN** `vault help key --bogus`, `vault login help --bogus`, `vault key help --key bearer` and `vault update help --check` are run
- **THEN** the first two say `vault: 알 수 없는 옵션: --bogus`, the third `vault: --key 는 --scheme 으로 바뀌었습니다` and the fourth `vault: vault update --check 는 vault update check 로 바뀌었습니다` on the standard error, and each writes nothing on the standard output and ends with 64

### Requirement: The whole help ends with the way to the help of one group

The last line of the whole help SHALL be `한 묶음의 명령만 보려면 vault help key 처럼 묶음의 이름을 적습니다.` The help of a group SHALL not hold it.

#### Scenario: The end of the two helps

- **WHEN** `vault help` and, for each of the seven groups, `vault help <group>` are run
- **THEN** the last line of the first is that line, and no line of the others is
