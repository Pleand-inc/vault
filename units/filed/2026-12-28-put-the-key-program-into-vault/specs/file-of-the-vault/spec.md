## Purpose

States where the file of a vault is, what it holds byte for byte, how a program writes it, and what the file and the folder of a recovery key hold, so that `vault`, `vault-key-code`, the extension and a program that somebody else writes read and write one file.

The programs of this repository that read the file are `vault`, which reads and writes it in the terminal and as the host of the extension and reads it for the commands of the keys, `vault-key-code`, which reads it, and the extension, which reads and writes it through the host. In this spec "the program" is `vault`. The configuration folder is `~/Library/Application Support/vault` on macOS and `%AppData%\vault` on Windows, and the configuration file is `config.json` in it.

A file of a vault is a JSON object with these fields, in this order:

| Field | What it holds |
| --- | --- |
| `format` | `chrome-vault` |
| `version` | 1 |
| `id` | a text that names the vault: 16 random bytes in base64 |
| `createdAt`, `updatedAt` | a time in UTC with milliseconds, `2026-12-24T01:02:03.004Z` |
| `connectedAt` | a time of that form, only in the file of a vault that was connected to an account |
| `password` | `kdf`, which is `PBKDF2-SHA256`, `iterations`, `salt` and `wrapped`; absent for a vault without a master password |
| `recovery` | `kdf`, which is `HKDF-SHA256`, `salt` and `wrapped` |
| `passkeys` | a list of slots, as the spec `passkey-of-a-vault` gives them; absent without a passkey |
| `data` | the entries, encrypted; absent in a file that never held any |

Bytes are written in base64 with padding. An encrypted value is an object with `iv`, 12 random bytes, and `ct`, the output of AES-256-GCM with its tag of 16 bytes at the end. Its additional data is the text `chrome-vault/v1/<id>/<purpose>`.

The key of the file is 32 random bytes. `password.wrapped` is that key, encrypted with the purpose `dek/password` under the 32 bytes that PBKDF2 with SHA-256 gives for the NFC form of the master password in UTF-8, the 16 bytes of `salt` and `iterations`. `recovery.wrapped` is that key, encrypted with the purpose `dek/recovery` under the 32 bytes that HKDF with SHA-256 gives for the 20 bytes of the recovery key, the 16 bytes of `salt` and the information `chrome-vault/recovery-kek/v1`. `data` is the JSON list of the entries, encrypted with the purpose `data` under the key of the file.

A recovery key is 20 random bytes, written in the alphabet `0123456789ABCDEFGHJKMNPQRSTVWXYZ`, the first bit first, as 32 characters in 8 groups of 4 with a hyphen between them.

In the scenarios V is a file of a vault that the program made, and `known.json` is a file of the tests that the extension or an earlier `vault`, written in Go, wrote, with its master password, its recovery key and its entries beside it.
