## ADDED Requirements

### Requirement: The host on Windows does an act on the connection by the `vault` in WSL

On Windows the host SHALL do each of `asking-device-status`, `asking-device-keys`, `asking-device-connect`, `asking-device-settings` and `asking-device-forget` by a program that it starts with the words of `start` in `vault\vault-in-wsl.json`, which the spec `key-program-under-wsl` describes, then `part`, `asking-device` and the word of the act. It SHALL read that file anew for each request, in the folder that `%LOCALAPPDATA%` names, whatever folder that is, hand the program the same input as it hands its own file on a Mac, and answer from its output and its status as on a Mac. The connection, its keys and its settings stand in the Linux, and the host SHALL keep nothing of them on Windows. The program SHALL get no window.

What this spec says of a connected Mac then holds for the Linux of that `vault`.

#### Scenario: The five acts

- **WHEN** `%LOCALAPPDATA%` names a folder of the test, the file there names a program with two words after it, one of them with a space, and the host on Windows gets `asking-device-status`, and each of the five requests for a further account of the page
- **THEN** each time the program was started once with the two words, `part`, `asking-device` and `status`, `keys`, `connect`, `settings` or `forget`, its standard input held what the request gave, and the answer of the host holds what the program wrote, and no file was written on Windows

#### Scenario: A refusal and a fault

- **WHEN** the program of the file ends with 2 for each of the five requests, and in another run with 1
- **THEN** the host answers each request with `bad-request` in the first run, and in the second `asking-device-status` with `installed` false and each other one with the error `asking-device`, which `asking-device-keys` also gives for a program that ends with 0 and writes no JSON

#### Scenario: An install while the host goes on

- **WHEN** the host on Windows gets `asking-device-status` without the file, again after an install wrote it, `asking-device-forget` after a second install wrote other words, and `asking-device-status` after the file was deleted
- **THEN** the first and the last answer have `installed` false, and the two between them were done with the words of the first and of the second install

#### Scenario: A connection of the commands in WSL

- **WHEN** a person installed `vault` with `scripts/install-in-wsl.sh` on a computer with Windows 11 and a TPM, presses `이 Mac의 명령 연결하기` on the page of their account in Chrome on Windows, allows a key to that computer, and runs `vault key run` with the key in the Linux
- **THEN** the page shows `이 Mac의 명령을 연결했어요`, the command is started without an approval, and no window of a console was shown

## MODIFIED Requirements

### Requirement: The host says whether the commands of the Mac can be connected

For `asking-device-status` the host SHALL give `installed` true on macOS, where the helper that makes the keys of a connection is a part of `vault`. On Linux it SHALL give it true when `vault-key-presence` is in the folder that holds the file of `vault` itself, and else false. On Windows it SHALL give it true when the `vault` in WSL answers, and else false. With `installed` true it SHALL give `server`, `person` and `device` as the connection that the Mac holds has them, or null for each without a connection, and with `installed` false null for each.

#### Scenario: A Mac that is connected and one that is not

- **WHEN** the host gets `asking-device-status` on M, on a Mac where `scripts/install.sh` installed `vault` and that holds no connection of the commands, and on such a Mac on which a release was installed
- **THEN** the answers have `installed` true, the first the address of the server, the person and the id of A, and the two others null for each of the three

#### Scenario: A computer whose commands cannot be connected

- **WHEN** the folder of the settings file holds the file `vault-key-connection.json` of a connection, and the host gets `asking-device-status` on Linux without `vault-key-presence` beside `vault`, on Linux with a `vault-key-presence` in a folder of `PATH` alone, and on Windows without `vault\vault-in-wsl.json`, with one that is no JSON, with one whose `start` is empty, with one that names a program that is not there, and with one whose program ends with 1 or writes no JSON
- **THEN** each answer has `installed` false, and null for `server`, `person` and `device`

#### Scenario: A Windows whose `vault` in WSL answers

- **WHEN** the program that `vault\vault-in-wsl.json` names writes a connection, and in another run null for its three values
- **THEN** the first answer has `installed` true with the three values of that connection, and the second `installed` true and null for each

#### Scenario: A connected Mac that lost its `vault-key-presence`

- **WHEN** M was connected by an earlier install with a file `vault-key-presence` beside `vault`, `scripts/install.sh` took that file away, and the host gets `asking-device-status`
- **THEN** the answer has `installed` true, and the address of the server, the person and the id of A

#### Scenario: A `vault` that is started through a link

- **WHEN** the host is started on Linux through a link in a folder that holds no `vault-key-presence` to a `vault` with one beside it, and in another run through a link beside a `vault-key-presence` to a `vault` whose own folder holds none
- **THEN** the first answer to `asking-device-status` has `installed` true, and the second false
