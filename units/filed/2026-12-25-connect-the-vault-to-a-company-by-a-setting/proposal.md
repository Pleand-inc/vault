# Proposal

## Why

The source of the vault is public, and the vault that people have installed is not built from it. The address of the server of a company, its two domains, the words of the shops whose passwords are never changed, and the token of the updates are values of a build. A company that wants its people to share entries therefore builds, signs and releases a vault of its own, and a person who installs the public one cannot connect it to anything. Two builds of one program have to be released and tried, and the reader of the public source cannot see what the other one holds.

## What Changes

- There is one vault. A person who installed it connects it to a company on the page `회사 계정`, which every vault has: they type the address that the company gave them, see the name and the address of the server, and get the code by mail as today. Without a connection the vault asks no server and works on its one device.
- The server of a company gives its name, its domain of the mail and its domain of the passkeys to anyone who asks its address, and the words of the shops to a connected device.
- The address of the server is kept inside the connection, under the key of the file of the vault. A program of the same user that writes into the storages of the extension cannot send the requests of a connected device to a server that its person never connected that vault to.
- A passkey opens the vault with the domain that its slot in the file names, on a connected device and on every other. In a file with passkeys of two domains those of the domain that was added last open it. A new passkey gets the domain of the server that the person named: `패스키 추가` takes it from the connection, and is there only on a device that has one. `패스키로 금고 만들기` asks for the address of the server first, shows whose it is, and makes the passkey for its domain. The page `회사 계정` then has the address in its field. A person without a company makes the vault with a master password.
- A server may answer at more than one address. A device keeps the one that its connection was made with.
- **Passwords are changed by themselves only on a connected device, right after its server gave it the words of the shops.** Until now a device that never was connected changed them too.
- `VAULT_MAIL_DOMAIN`, `VAULT_PASSKEY_DOMAIN`, `VAULT_WORDS_FILE` and `VAULT_UPDATE_ACCESS_TOKEN` are values of a build no more. `VAULT_SERVER_ADDRESS` stays for one purpose: a build that is given it writes the server once into a connection that an earlier version made. `VAULT_UPDATE_SOURCE` stays as it is.
- This repository releases the vault. A workflow that a person starts builds a commit of `main`, tries the update on Windows, signs the files with the key that the installed vaults trust, and publishes them as a release of GitHub, which `vault` reads without a token.
- Not in this change: the two requests on the side of the server, the last release of the build of the company that is installed today, the end of `VAULT_SERVER_ADDRESS`, and a way to move a connected device to another address of the same server.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `account-of-a-device`: the page asks for the address of a server and shows whose it is, the connection holds the server, and a connection of an earlier version gets it.
- `passkey-of-a-vault`: the domain of a passkey comes from its slot when it opens the vault, and from the server that the person named when it is made, by the connection or while making the vault.
- `passwords-that-the-vault-changes`: the words of the shops come from the server, and a device without them changes no password.
- `entries-of-an-account`: the run after a match asks for the words too.
- `source-of-an-update`: a build holds no token, and a token of a folder does not go to GitHub.
- `signed-updates`: the workflow of a release is one of this repository and publishes a release of GitHub.
- `checks-of-the-extension`: each build holds the page of the account.

## Impact

- In `extension/`: `src/connection.ts`, `src/server-settings.ts`, `src/this-device.ts`, `src/server.ts`, `src/account.ts`, `src/account-words.ts`, `src/matches.ts`, `src/recipes.ts`, `src/logins-to-change.ts`, `src/change-of-a-password.ts`, `src/password-changes.ts`, `src/presses-of-a-call.ts`, `src/store.ts`, `src/vault.ts`, `src/passkeys.ts`, `src/passkey-words.ts`, the pages `account/`, `options/` and `popup/`, and the scripts `build.ts`, `server-of-the-build.ts`, `words-of-the-shops.ts` and `checked-recipes.ts`, with their tests.
- In the program: `vault/src/main.rs`, `vault/src/source_of_updates.rs`, `vault-update/src/build.rs` and `vault-update/src/github.rs`, and `scripts/install.sh` and `scripts/install.ps1`.
- `.github/workflows/release.yml`, which is new, and the environment `release` of the repository on GitHub, which a person sets up.
- `README.md`, `extension/README.md`, `docs/requests-of-the-server.md` and `docs/decisions.md`.
- A person who connects a device types an address first. A device that is connected stays connected without a step, when its person opens the vault once with the last release of the build that is installed today. The design says what each kind of installed device sees.
- The server has to answer the two new requests before that release, and has to go on answering at each address for as long as a device is connected there.
