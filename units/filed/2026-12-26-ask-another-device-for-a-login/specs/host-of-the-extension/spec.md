# host-of-the-extension

## Purpose

States how the extension reaches the file of the vault: how Chrome finds and starts `vault` as the host of the extension, and what the host answers.

The host is `vault`, started by Chrome with the origin of the extension as its first argument. The two speak the native messaging of Chrome on the standard input and the standard output of the host: a message is its length in bytes, as an unsigned number of 4 bytes in the byte order of the computer, and a JSON object of that length in UTF-8. A request has a `type` and may have an `id`. An answer has `ok`, and with `ok` false a word `error` and a sentence `message`. An event is a message of the host that answers no request; it has `event`.

The origin of the extension is `chrome-extension://edabhbnanfaficofdkiibfopdoodgjhc/`, the name of the host `com.pleand.vault`. The registration of the host is the file `com.pleand.vault.json`, which names the program and the one origin that may start it, and on Windows the value of a key of the registry that names that file. The revision of a file is the SHA-256 of its bytes in lower-case hexadecimal.

The file of the vault is that of the spec `file-of-the-vault`. The requests of the updates, `update-status` and `update-apply`, are those of the spec `signed-updates`, the requests that begin with `share-` those of the spec `sending-between-devices`, the requests that begin with `asking-device-` those of the spec `connection-of-the-commands`, and the request `login-ask` that of the spec `logins-that-ask-another-device`. In the scenarios V is the file of a vault, R its revision, and the host uses the file that `VAULT_FILE` names.

## MODIFIED Requirements

### Requirement: The host answers each request in order until the input ends

The host SHALL answer each request with one message that carries the `id` of the request as it was, and SHALL end with 0 when its input ends between two messages. It SHALL give the answers in the order of the requests, but for the answer to `login-ask`, which it gives when the asking ended and which holds back no other answer. It SHALL write nothing on the standard output but messages.

#### Scenario: Three requests

- **WHEN** the host gets `ping` with the `id` 1, `read` with the `id` `"b"` and `ping` without an `id`, and the input ends
- **THEN** it gives three answers in this order with the `id` 1, the `id` `"b"` and none, and ends with 0

#### Scenario: Requests beside an asking

- **WHEN** the host gets `login-ask` with the `id` 1 on a connected Mac, then `ping` with the `id` 2 and `read` with the `id` 3 while the asking waits for its approval, and the approval is given after both were answered
- **THEN** it answers 2 and 3 in this order within 2 seconds, and 1 after them
