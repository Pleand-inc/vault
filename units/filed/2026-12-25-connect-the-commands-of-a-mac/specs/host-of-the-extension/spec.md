## Purpose

States how the extension reaches the file of the vault: how Chrome finds and starts `vault` as the host of the extension, and what the host answers.

The host is `vault`, started by Chrome with the origin of the extension as its first argument. The two speak the native messaging of Chrome on the standard input and the standard output of the host: a message is its length in bytes, as an unsigned number of 4 bytes in the byte order of the computer, and a JSON object of that length in UTF-8. A request has a `type` and may have an `id`. An answer has `ok`, and with `ok` false a word `error` and a sentence `message`. An event is a message of the host that answers no request; it has `event`.

The origin of the extension is `chrome-extension://edabhbnanfaficofdkiibfopdoodgjhc/`, the name of the host `com.pleand.vault`. The registration of the host is the file `com.pleand.vault.json`, which names the program and the one origin that may start it, and on Windows the value of a key of the registry that names that file. The revision of a file is the SHA-256 of its bytes in lower-case hexadecimal.

The file of the vault is that of the spec `file-of-the-vault`. The requests of the updates, `update-status` and `update-apply`, are those of the spec `signed-updates`, the requests that begin with `share-` those of the spec `sending-between-devices`, and the requests that begin with `asking-device-` those of the spec `connection-of-the-commands`. In the scenarios V is the file of a vault, R its revision, and the host uses the file that `VAULT_FILE` names.

