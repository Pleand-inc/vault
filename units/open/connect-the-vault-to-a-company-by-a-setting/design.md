# Design

## Context

Read on 2026-12-24, with `develop` at 4d675c1. "The build of the company that is installed today" is the version `1.0.45`, which was built from an earlier source; its extension was read for the statements on it.

- The build writes the address of the server and the two domains into `server.json`, and the page of the account only when it has them (`extension/scripts/build.ts`). `serverOfTheBuild` of `extension/src/this-device.ts` is the one place from which a match, the page of the account and the options page take a server.
- The connection is sealed under the key of the file and names no server (`extension/src/connection.ts`). `1.0.45` keeps it in the same form and under the same name, so that this version reads a connection of `1.0.45`.
- The first line of the text that a device signs is the address of the server. A signature for one server holds at no other.
- The popup reads the domain of the passkeys from `server.json` while the vault is locked (`extension/popup/popup.ts`), when the connection cannot be read. Each slot of a passkey in the file has the domain that it was made with, in clear.
- The words of the shops are in `recipes.json`, and the build refuses a recipe that holds one. The repository holds one recipe, for a site of the tests, so that no login of a real service has its password changed today, in this version or in `1.0.45`.
- The manifest lets the extension ask each `https` address and `127.0.0.1` already. A server that a person types needs no new permission.
- A passkey for a vault that is not made yet needs a domain and nothing else of a server. `drawAVaultWithAPasskey` of `extension/src/passkeys.ts` takes the domain as a value of its caller, `createVaultWithAPasskey` of `extension/src/vault.ts` writes it into the slot, and neither asks a server or reads a connection. The one place that binds the act to the build is the press of `패스키로 금고 만들기` in `extension/options/options.ts`, which takes the domain from `serverOfTheBuild`.
- The browser makes a passkey of the extension for a domain at which nothing of the extension stands: `extension/test/e2e/passkey.ts` adds one for `vault.company.example`. Read in the test, not run for this unit.
- The options page and the page of the account are two documents. The link `회사 계정` opens the second in the tab of the first, which ends the first and what its memory holds.
- `vault` reads `github:<owner>/<repository>` without a token, and asks for the latest release over the API of GitHub (`vault-update/src/github.rs`). The key that `1.0.45` trusts is the one that `vault-update/src/keys.rs` names.

The unit touches the level of the architecture, in who owns the address of a server and the words, and the screens of the page of the account and of the options page.

## Goals / Non-Goals

**Goals:**

- One public program serves a person alone and a person of a company.
- A person sees to which server they connect before a mail address leaves the device.
- No program without the key of the file changes where a connected device sends its requests.
- An installed device goes over with its entries, its connection and its passkeys.

**Non-Goals:**

- To judge whether a server is honest. The person got the address from their company, and the page shows it.
- A device that is connected to two companies with servers of their own at once. One vault has one connection, as today.
- A way to move a device that is connected to another address of the same server. A device whose connection ended may take another one.

## Decisions

### The connection holds the server, and nothing else names it

The connection gets the address, the name and the domain of the passkeys. A match, the page of the account and the options page take them from the open connection. The domain of the mail is not kept, because it is needed only until the mail address is typed.

- Reason: the connection is the one item that only the key of the file writes. Kept there, the address and the keys that sign for it cannot be parted: another program can delete the connection or put an older one of the same vault back, and can make no new one.
- What this protects: a program with the rights of the user that writes the storages of the extension sends no request of a connected device to another server. When it deletes or replaces the words of the shops, the device changes no password until the server gave them again.
- What this does not protect: a person who types or is told a wrong address; a program that reads the key of the file from the memory of an open vault; an administrator who changes the files of the extension; a root certificate that was added to the computer; the return of an older connection of the same vault, with the server that it held; and a connection that is deleted, after which the page asks for an address again.
- Rejected: the address in `chrome.storage.local` or in the settings, in clear. Each program of the user writes there.
- Rejected: the address in the file of the vault. The file is restored from a backup on other devices, and a connection belongs to one device.

### The person types the address, and the page shows the name, the address and the domain of the mail

- Reason: the name comes from the server and proves nothing. The address is what the person can compare with what the company gave them, so that the two stand together, before the field of the mail.
- One screen shows the server and asks for the mail. Rejected: a screen of its own with a question about the server. It adds a press and shows nothing more, and nothing leaves the device before `코드 받기` in either case.
- Every answer that is no answer of a server of a vault gets one sentence at the field. A typing mistake and a server that is away look the same from the device.
- The answer holds the address of the server too, and the page refuses another one than it asked. A server that did not know of the address at which it was reached would take the code and refuse the first signed request, which ends the connection right after it was made.
- The domain of the passkeys may differ from the host of the address. Rejected: to ask that one lies within the other. A company may run its server at the address of a hosting service, and its passkeys must outlive that address.

### A server may answer at more than one address, and a device keeps the one that its connection was made with

At each address the server names that address in its settings and checks the signatures of that address. The last release of the build that is installed today writes the address that the installed vaults use, and the server goes on answering there. A person who connects later may be given another address of the same server.

- Reason: the address that people type can change, and no device loses its connection by it, because no device has to change its own.
- Rejected: one address for good. It would have to be chosen before that release, and no server could ever move.
- Rejected: a server that tells its devices of a new address. A device would then take an address from an answer, which another decision keeps to its person.

### A passkey opens the vault with the domain of its slot

The domain of a file is the one of the passkey that was added last, and the passkeys with this domain are asked for together.

- Reason: a locked vault cannot read its connection, and one ask of the browser takes one domain. The passkey that was added last is the one that the person made on this device most recently, and a file with a passkey always has one that opens it.
- The slot is in clear. Another domain that a program writes there leaves the browser without a passkey to give, because a passkey is bound to its domain. It opens nothing, and the master password and the recovery key still do.
- Rejected: a button for each domain. Two domains stand in one file only after a person changed the company, and a passkey that was not chosen comes back when the later ones are taken out.
- Rejected: to keep the domain of the connection in clear beside the vault. It says no more than the slot.

### A new passkey takes its domain from the server that the person named

The person names the server by the connection of the device, or, while there is no vault and so no connection, at `패스키로 금고 만들기`.

- Reason: the domain of a passkey cannot be changed after it was made, and a domain is owned by someone. The company owns the one of its server, and `패스키로 연결` works on a further device only when all passkeys of the account have it.
- `패스키로 금고 만들기` asks for the address first, shows the name and the address of the server as the page `회사 계정` does, and makes the passkey on a press of its own, `패스키 만들기`. The person sees which server gives the domain before the passkey is made, and the ask of the browser follows a press at once and not an answer of a server.
- What of the code of today carries it: `drawAVaultWithAPasskey` gets the domain of the settings in the place of the one of the build, and nothing below it changes. The step of the server is one part, which the options page and the page of the account both use.
- A person without a company makes the vault with a master password, as in a build without a server today, and the step says so.
- `패스키 추가` needs the connection. A device without one opens the vault with the passkeys that it has, takes them out, and takes the master password out, and adds none.
- Rejected: the domain of a passkey that is in the file already. It says nothing of the server that the person connects to, and there is none in a new vault.
- Rejected: a fixed domain of the public program. It could not be changed later, and whoever owned it would own the domain of the passkeys of every company.
- Rejected: the identifier of the extension as the domain. A passkey of it could connect no further device by the server, and whether each browser makes a passkey for an extension alone was not tried.

### The options page hands the address on to the page of the account in its link

After it made a vault with a passkey, the options page puts the address after `#` of its link `회사 계정`, and the page of the account puts it into the field. The person still presses `서버 찾기`.

- Reason: the person typed the address a moment ago. The address is no secret, and the page shows it to the person twice before a mail address leaves the device, so that a link that another program made does no more than a wrong address that a person is told.
- The history of the browser holds the address after it.
- Rejected: a channel between the two pages. It needs both open in tabs of their own.
- Rejected: `chrome.storage.session`. An address there would outlive the two pages.

### A connection that ended may go to another server

The step of the address after `다시 연결`, and that of a connection that waits, has `서버 주소 바꾸기`. The key of the account that the device kept goes with it, so that a code is all that the person needs.

- Reason: a person who gives the address of a wrong server for a connection of an earlier version ends that connection by the first refusal, and would have no way back to the right one without the connection key. The same press serves a company whose server moved, after the old address refused a device.
- Rejected: to write the address only after the server took a signed request. A device that another device ended gets the same refusal at the right address, and would be told that the address is wrong.

### The words of the shops come after each match, and a device without them changes nothing

- Reason: the words are names of customers, so that they stand in no public place, and the server that knows the company knows them. A match is the moment at which a connected device talks to the server anyway, and a change waits for one.
- A list that was kept stays in force while the server is away. An empty list is an answer; a missing or unreadable one is none, and no password is changed then.
- The words and the choice of a recipe meet on the device now. A recipe that holds a word is left out there, where the build refused it before.
- `connectedAt` stays in the file, although this version begins no change on a device that is not connected in any case. `1.0.45` reads it, and may use the same file.
- Rejected: to let the server decide for each login whether its password may be changed. The server would learn the names of the logins.
- Rejected: to change passwords without words on a device that never was connected. The program cannot tell a person without customers from one who did not connect yet.

### The build of the company goes over by one release that writes its address into the connection

The last release of the build that is installed today is a build of this source with `VAULT_SERVER_ADDRESS` and with `github:Pleand-inc/vault` as its source. It is written where `1.0.45` looks for updates, and stays there. It needs neither a token nor another value: it has the domains and the name from `GET /api/settings`.

What each installed device sees, after its person installed that release from the band of the popup as each update before it, and the extension was loaded again, which locks the vault:

| The device | What its person sees |
| --- | --- |
| Holds a connection | Unlocks the vault as before. The background script asks for the settings and writes the server into the connection. The entries, the companies and the list of the devices are as they were. The words come after the first match |
| Holds a connection that waits, or that ended | The same, and the page of the account shows the step that it showed, with the name of the server |
| Has a passkey for its vault and no connection | `패스키로 열기` opens the vault as before. The options page shows the passkey with `지우기` and no `패스키 추가` until the device is connected |
| Has neither | The vault as before. The page `회사 계정` asks for the address of the server before the mail. `패스키 추가` comes after the connection |
| Has no vault yet | `새 금고 만들기` as before. `패스키로 금고 만들기` asks for the address of the server before the passkey |
| Is in the middle of a change of a password | The extension is not loaded again while it runs a change. A change that the end of the browser cut leaves the login as one whose password is to be checked, with both passwords, as before. No login of a real service has a change |
| Has `change` at a login and no connection | The choice is not shown, no change begins, and the field stays in the file |

A device whose person installs the next version of this repository before they unlocked the vault once goes without that step, because a connection can be read and written only while the vault is open. The page then asks for the address once, and the connection, the keys and the entries stay. The same holds for a `1.0.45` that is replaced by the public installer by hand.

- Reason: no person has to know an address to stay connected, and the public source names no company.
- Rejected: the address in the public source. It names a company to everyone, and every device would ask it.
- Rejected: to write the address at the update from the side of the administrator. That side has no key of the file.
- Rejected: to connect a device again when its connection holds no server. A person who kept no connection key could not come back.

### What the server gives, and the order of the releases

`docs/requests-of-the-server.md` gets the two requests:

| Request | Who | Answer |
| --- | --- | --- |
| `GET /api/settings` | anyone | `{ address, name, mailDomain, passkeyDomain }`. The address is the one at which the request came, and the server checks a signature with the address at which its request came. The two domains are those that the build of the company that is installed today holds, because the passkeys of the accounts belong to the second one |
| `GET /api/words-of-the-shops` | a device | `{ words }`, a list, which may be empty |

1. The server answers both, and each other request as before. `1.0.45` sends neither, so that nothing changes for an installed device.
2. The workflow of this repository makes its first release. A device that reads `github:Pleand-inc/vault` finds a release from then on.
3. The last release of the build that is installed today is built from the same commit as that first release and written where `1.0.45` looks. The manifest of the extension starts the version of this source with `1.1`, so that `1.0.45` takes it as a newer one. The two releases have one version, so that no device is offered a second update at once and its person has time to unlock the vault in between.
4. The next release of this repository follows when the devices went over. The storage from which `1.0.45` reads stays for as long as a `1.0.45` may be installed somewhere.

At each step an installed device and its server know each other's requests. Going back is possible until step 3: a device that took the release does not go back to `1.0.45`, because `vault` installs no older version.

### A token of a folder does not go to GitHub

- Reason: a person whose build had no token typed one for the folder of the updates, with `vault update-source --token`. It stays in the configuration file when the default source becomes a repository of GitHub, would be sent there, and would be refused. The two forms differ by a colon.
- A person who set the source itself with `vault update-source` stays at that source, as they chose. `vault update-source default` brings them to the releases of this repository.

### The workflow builds, tries, signs and publishes in jobs that hold what they need alone

- The jobs that build run the code of the commit and its dependencies, and hold no secret. The job that signs gets the finished files, checks what they hold and signs them with the tool of a release. The job that tries installs the signed files on Windows. The job that publishes may write releases and holds no key.
- The key is the one of today, and its holder puts it into the environment `release`, which `main` alone reads. A pull request of a stranger and a work branch get none.
- Reason: everyone can propose a change to a public repository, and whoever holds the key makes updates that each installed vault takes.
- The release is a draft until it is whole, because `vault` asks for the latest release at any moment.
- It starts by hand. Rejected: a release of each push to `main`. Each installed vault offers each release to its person, with the question for an administrator.
- Rejected: a new key. `1.0.45` trusts the one of today alone.

## Risks / Trade-offs

- [Each device that is connected holds the address of its server, and a server that leaves that address loses the device] → A server gets a further address beside the old one, and goes on answering at the old one, for as long as a device is connected there.
- [The domain of the passkeys is the word of the server, and a page of that domain can ask for them] → A person who gives such a passkey on a page of that domain gives the page the output for each salt that it asks with. The server holds the salt and the wrapping of the key of the account that a connected device left for the passkey, so that whoever runs the server and the domain could open that key, and with it the entries. Whoever also has the file of the vault could open the file. This held for the domain of a build too. New is that a stranger can be the one, when a person connected to the server of a stranger and then added a passkey. Read from the requests and from how `prf` works, not tried.
- [A person types the address of a stranger, who shows the name of the company] → A stranger who passes each request on to the real server gets the ticket of the person, and the proof of the key of the account when the person opens it with the connection key. With the two the stranger can add a device to the account. That device gets no key: it reads ciphertexts and opens none, can write and delete entries of the account, and stands in the list of the devices as `확인되지 않은 기기`. A build with a fixed address did not have this risk. It is accepted: the page shows the address, which is what the person can compare, and no more is done. The way that is left for later is to bind the proof to the address, so that a proof that was given to one server holds at no other. It is not in this unit, because it changes the server and the proof of each account that exists.
- [Before a device adds itself it has the domain of the passkeys from a server that nothing proved] → A passkey that is asked for there gives an output that stays on the page and opens only what the server sent.
- [GitHub limits the requests without a token for one address of the internet, which the people of an office share] → A check is kept for six hours. Over the limit the check fails with the time at which it ends, and the next one works. How many devices share an address, and the present limit, were not checked.
- [A server that does not have the request for the words gets one after each match] → It answers 404, and nothing else changes.
- [A person who had the choice `비밀번호 자동 변경` on a device without a connection loses it] → The repository holds no recipe for a real service.

## How it is tested

- The scenarios of the page and of the background script run the built extension in a browser against the server of the tests, which gets the two requests and answers at two addresses, as the tests of the account do today.
- The connection of `1.0.45` is a fixture: an item that the code of that version sealed, for each of its three states, and a file of a vault with a passkey that it added.
- The scenarios of storages that another program wrote replace the items from outside of the extension.
- The scenarios of the build read `dist` after a build with and without the variable.
- The scenarios of the workflow run its steps with a repository, a version and a key of the tests. That a work branch gets no secret of the environment is tried once on GitHub after the environment was set up, and the result is written into the pull request.
- Once by hand before step 3: an installed `1.0.45` with a connection and one with a passkey alone, on macOS and on Windows, take the last release from a folder of the tests and then a release of this repository, and each person of the table sees what the table says.

## Scenario review
