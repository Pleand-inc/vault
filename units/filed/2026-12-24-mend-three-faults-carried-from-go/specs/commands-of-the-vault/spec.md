## MODIFIED Requirements

### Requirement: A new recovery key is shown on a screen that leaves no trace

`init`, `recover` and `recovery-key` SHALL show the new recovery key on the alternate screen of the terminal until the person presses Enter, and SHALL then clear that screen and go back to the one before. They SHALL clear it and go back likewise when Ctrl-C, Ctrl-D, or one of the signals SIGINT, SIGTERM and SIGHUP, ends the command on that screen, and SHALL then not ask for a folder. A signal at another moment SHALL clear no screen. They SHALL write the key on no other screen and on no output.

#### Scenario: The key and the screen after it

- **WHEN** a person runs `vault init`, and on V `vault recover` and `vault recovery-key`, each with its standard output and its standard error in a file, reads the new key, presses Enter and saves it into a folder
- **THEN** each time the key was between the sequences that open and close the alternate screen, the closing one came after one that clears it, and what the terminal shows afterwards and the two files hold no group of the key

#### Scenario: Ctrl-C on that screen

- **WHEN** the person presses `x` and then Ctrl-C on that screen of `vault recovery-key`
- **THEN** the terminal stays on that screen at the `x`, clears it and goes back to the screen before at Ctrl-C, and shows no question for a folder, the command ends with 130, and the file stays

#### Scenario: Ctrl-D on that screen

- **WHEN** the person presses `x` and then Ctrl-D on that screen of `vault recovery-key`
- **THEN** the terminal stays on that screen at the `x`, clears it and goes back to the screen before at Ctrl-D, and shows no question for a folder, the command ends with 130, and the file stays

#### Scenario: A signal on that screen

- **WHEN** another program sends SIGINT to `vault recovery-key`, SIGTERM to `vault recover` and SIGHUP to `vault init` while the new key is on that screen
- **THEN** each time the terminal clears that screen and goes back to the one before, then shows `취소했습니다.` and echoes what is typed next, neither a group of the key nor a question for a folder comes after the way back, the command ends with 130, and the file is as it was, or is not there for `vault init`

#### Scenario: A signal before that screen and after it

- **WHEN** another program sends `vault recovery-key` SIGHUP at the prompt for the master password, and in another run SIGINT at the question for the folder, after the person pressed Enter on that screen
- **THEN** the first terminal gets no sequence that clears a screen or closes the alternate one, the second gets none after that question, and each command ends with 130

### Requirement: A command writes its change onto the file as it is then

`add`, `rm`, `passwd`, `recover` and `recovery-key` SHALL read the file again when the person has answered, and write their change into what it holds then. When it then holds another vault, and when it is gone, they SHALL say on the standard error why they stop, end with 1 and write no vault, and the file of a recovery key that they wrote SHALL be gone. When it holds the entry no more that the person confirmed to change with `add`, `add` SHALL say so on the standard error, end with 1 and leave the file as it is, whatever the person typed. When that entry is a key by then and `add` was given no `--key`, `add` SHALL say what it says for the name of a key, end with 1 and leave the file as it is.

#### Scenario: An entry that came meanwhile

- **WHEN** `vault add New` waits for the password, the extension saves a login `Shop`, and the person then types the password
- **THEN** the vault holds `Mail`, `Shop` and `New`

#### Scenario: A master password while an entry came

- **WHEN** `vault passwd` waits for the new master password, the extension saves a login `Shop`, and the person then types the new one twice
- **THEN** the new master password opens the vault, and it holds `Mail` and `Shop`

#### Scenario: A removal while an entry came

- **WHEN** `vault rm Mail` waits for the answer to its question, the extension saves a login `Shop`, and the person then answers `y`
- **THEN** the vault holds `Shop` alone

#### Scenario: A recovery key while an entry came

- **WHEN** `vault recover`, and in another run `vault recovery-key`, waits at the screen of the new recovery key, the extension saves a login `Shop`, and the person then saves the key into a folder
- **THEN** the new recovery key opens the vault each time, and it holds `Mail` and `Shop`

#### Scenario: Another vault

- **WHEN** `vault recovery-key` waits at its screen, another vault is put in the place of the file, and the person then saves the key into a folder
- **THEN** the command says `vault: 그 사이 금고 파일이 다른 금고로 바뀌었습니다. 다시 실행하세요.` and ends with 1, the file is that other vault, and the folder holds no file of a recovery key

#### Scenario: Another vault at each other command

- **WHEN** `vault add New`, `vault rm Mail`, `vault passwd` and `vault recover` each wait for the last answer of the person, another vault is put in the place of the file, and the person then gives that answer
- **THEN** the first two say `vault: 금고 데이터를 복호화할 수 없습니다. 데이터가 손상되었을 수 있습니다`, the last two `vault: 그 사이 금고 파일이 다른 금고로 바뀌었습니다. 다시 실행하세요.`, each ends with 1, the file is that other vault, and no folder holds a file of the new recovery key

#### Scenario: A file that went

- **WHEN** `vault add New`, `vault rm Mail`, `vault passwd`, `vault recover` and `vault recovery-key` each wait for the last answer of the person, the file of the vault is deleted, and the person then gives that answer
- **THEN** each says `vault: 금고가 없습니다: <the place of the file>` and `먼저 vault init 을 실행하세요.` and ends with 1, there is no file of a vault, and no folder holds a file of the new recovery key

#### Scenario: A login that went

- **WHEN** a person runs `vault add Mail` on V, confirms the change, the extension takes `Mail` out and saves a login `Shop`, and the person then presses Enter at the email and at the password, in another run types another email and presses Enter at the password, and in a third types another email and another password
- **THEN** each time the command says `vault: 그 사이 "Mail" 항목이 없어졌습니다. 다시 실행하세요.` and ends with 1, and the file has the bytes that the extension wrote

#### Scenario: A login that went before it became a key

- **WHEN** a person runs `vault add Mail --key bearer --url https://api.example.com/` on V, confirms the change, the extension takes `Mail` out and saves a login `Shop`, and the person then types a value twice
- **THEN** the command says `vault: 그 사이 "Mail" 항목이 없어졌습니다. 다시 실행하세요.` and ends with 1, and the file has the bytes that the extension wrote

#### Scenario: A login that became a key

- **WHEN** a person runs `vault add Mail` on V, confirms the change, another program makes `Mail` a key with the scheme `bearer`, and the person then types another email and another password
- **THEN** the command says `vault: "Mail" 은 키입니다. 값을 바꾸려면 --key bearer --url <주소> 를 함께 주세요.` and ends with 1, and the file has the bytes that the other program wrote

#### Scenario: A key that went

- **WHEN** a vault holds the key `records` of the environment `staging` that asks for each use, a person runs `vault add records --key bearer --url https://api.example.com/ --environment staging` and confirms the change, the extension takes the key out, and the person then types a value twice
- **THEN** the command says `vault: 그 사이 "records" (staging) 항목이 없어졌습니다. 다시 실행하세요.` and ends with 1, and the file has the bytes that the extension wrote
