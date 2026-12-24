# Decisions

The entries below are about the code of the Chrome extension in `extension/`, and paths in them are relative to `extension/`. Each section is one part of the extension, and each entry is headed by the file and the names it decides; find an entry by the file or by the name of the code.

Code of the extension that has no entry here has no recorded reason beyond what its names, its tests and the specs in `specs/` say.

## Content scripts

### `content/protocol.d.ts`, `content/choose.ts` The content scripts share their types through a global declaration file and their functions through globals

The message types that the content scripts and `src/background.ts` both read are global declarations in `content/protocol.d.ts`, which emits nothing; `src/background.ts` uses the same names. `content/choose.ts` assigns `globalThis.vaultChooseCandidate`, declared as a `var` in `content/protocol.d.ts`, and `content/inline.ts` calls it by that name; the manifest loads `content/choose.js` before `content/inline.js` in the same isolated world.

- Reason: a content script is a classic script and not a module, so it cannot import, and a name that it defines is a global of the isolated world. `content/choose.ts` assigns to `globalThis` instead of declaring a top-level function, because Oxlint reads a `.ts` file as a module and reported the top-level function as unused.

### `content/inline.ts` `makeIcon`, `openMenu` The icon and the list are drawn in a closed Shadow DOM

- Reason: a page script cannot read what is inside a closed Shadow DOM, such as the list of usernames. `test/e2e/run.ts` checks from the page that the `shadowRoot` of `vault-inline-icon` is `null`.

### `src/background.ts` `handleInline` The site is judged by `sender.url` only, and the password never reaches the content script

The service worker reads the address of the calling frame from `sender.url`, which Chrome sets, and not from the message. It handles only the entries that fit that address (`entriesFor`), and for `inline-fill` it fills the frame itself with `chrome.scripting.executeScript`. The shapes of the messages are in `content/protocol.d.ts`.

- Reason: not recorded.

### `content/inline.ts` `trustworthyClick` A click on the icon or the list is taken only when it passes a check against clickjacking

The click must be made by a person (`isTrusted`), the product of the opacity of the icon and of its ancestors must be at least 0.9 (`opaque`), and, unless the press came from the keyboard, the topmost element at the point of the click must be the icon.

- Reason: against clickjacking.
- Cost: a cover that lets the click through (`pointer-events:none`) is not caught by this check. The filled value is still only an entry that fits the address of the site, so the attacker who can use it is limited to one who put a script into the same site (XSS and the like).

### `content/inline.ts` `removeLeftoversOfEarlierInstance`, `teardown` A new instance removes what an earlier one left, and a disconnected instance stops by itself

At start, the script removes the `vault-inline-icon` and `vault-inline-menu` elements that are in the page. When an instance sees that it is disconnected (`alive` is false), `teardown` stops observing the page and removes its own icons and list.

- Reason: when the extension is reloaded, this script runs again in a new isolated world, and the earlier instance, which lost its connection, leaves its icons and lists in the page.

### `content/inline.ts` `fill`, `forgetStatus` After a fill that did not succeed, the next press asks the status anew

- Reason: the vault may have been locked in between.

### `src/background.ts` `inline-unlock` Pressing the icon while the vault is locked opens the toolbar popup to unlock

- Reason: the master password is not taken through an input inside a web page.

## Popup

### `popup/popup.ts` `openEdit`, `concealSavedPassword` The saved password is in the DOM only while it is revealed

The saved password is not put into an input. The button `#btn-reveal` puts it into `#edit-saved-password`, and pressing it again or any change of screen (`show`, which calls `concealSavedPassword`) takes it out. A password input left empty keeps the existing value; the test '키를 편집해 저장해도 kind·scheme·주소·아이디는 그대로이고, 비워 둔 값은 바뀌지 않는다' of `test/entry-screens.test.ts` holds that.

- Reason: while the password is in the DOM, the developer tools can read it. `show` takes it out because saving, cancelling, deleting and locking all change the screen.

### `popup/popup.ts` `#form-unlock` The popup records `state.dek` before it calls `unlockSession`

- Reason: the listener given to `onLockStateChange` calls `init()` when the vault is unlocked and `state.dek` is empty; recording `state.dek` first keeps it from entering a second time.

### `popup/popup.ts` `#form-edit` A new password is asked twice

- Reason: the input is masked, so the popup asks twice to catch a typo, as the CLI does.

### `popup/popup.ts` `enter`, `src/background.ts` `entriesFor` A vault that the session key no longer opens is locked

`enter` locks and shows the locked screen with '금고가 바뀌었습니다. 다시 잠금 해제하세요.' when reading the entries fails, and `entriesFor` locks when `readEntries` throws `InvalidVaultError`.

- Reason: the vault was replaced elsewhere by another vault, so the session key no longer matches it.

### `popup/popup.ts` `enter`, `src/share-agent.ts` `markSeen` Opening the popup counts as having seen the received entries

`enter` sends `share-seen`, and `markSeen` clears the count of received entries on the toolbar icon. The list of devices comes from the service worker (`shareDevices`).

- Reason: not recorded.

## Keys and the vault

### `src/crypto.ts` The vault uses envelope encryption

A random 256-bit DEK seals the vault data with AES-256-GCM. The master password through PBKDF2-SHA256 gives KEK_pw (`deriveKeyFromPassword`), the random 160-bit recovery key through HKDF-SHA256 gives KEK_rk (`deriveKeyFromRecoveryKey`), and each KEK seals one copy of the DEK with AES-256-GCM. The same code runs in the extension and in Node 22.

- Reason: the recovery key has enough entropy to need no slow KDF, so only the password that a person chooses is stretched. PBKDF2 is used because WebCrypto has no Argon2.

### `src/crypto.ts` `PBKDF2_ITERATIONS` A new password slot uses 600000 iterations

- Reason: it is the recommendation of the OWASP Password Storage Cheat Sheet for PBKDF2-HMAC-SHA256.

### `src/vault.ts` `validateVault`, `src/crypto.ts` `MIN_PBKDF2_ITERATIONS` A vault from outside the program is validated, and one with fewer iterations than `MIN_PBKDF2_ITERATIONS` is not opened

`validateVault` is used on the values that come from outside the program: a file, a backup, an answer of the host.

- Reason: a defense against a tampered backup file. The test 'validateVault 는 엉뚱한 파일과 약화된 KDF 설정을 거부한다' of `test/vault.test.ts` holds the refusal.

### `src/crypto.ts` `CROCKFORD_BASE32`, `formatRecoveryKey`, `parseRecoveryKey` The recovery key is written in Crockford Base32, four letters a group in eight groups, and read leniently

`parseRecoveryKey` reads O as 0 and I or L as 1. Two tests of `test/vault.test.ts` hold the form and the lenient reading.

- Reason: Crockford Base32 has no letters that are confused (I, L, O, U).

### `src/vault.ts` The operations on a vault are pure functions that do not know where the vault is stored

- Reason: they are tested in Node as they are.

### `src/vault.ts` `Vault` The vault has the format of the program `vault`

The format is the one of `../vault-file/src/form.rs`, and the tests `../vault-file/tests/scenarios/both_languages.rs`, `both_languages_with_moves.rs` and `both_languages_with_passkeys.rs` check that each side opens the other's file. The type `Vault` is the exact shape that is stored on disk and in backup files.

- Reason: not recorded.

### `src/vault.ts` `writeEntries` The stored vault is all ciphertext

The titles and the URLs of the entries are sealed in one block with the rest of the data. The test '저장 형태(JSON)에 평문 항목이 없다' of `test/vault.test.ts` holds it.

- Reason: a locked vault does not show which sites it holds accounts for.

### `src/vault.ts` `aad` Each ciphertext is bound by its AAD to its vault and to its purpose

- Reason: a piece swapped in from elsewhere fails to decrypt. The test '다른 금고의 데이터 조각을 끼워 넣으면 열리지 않는다 (AAD 에 금고 ID 가 묶여 있다)' of `test/vault.test.ts` holds the part of the vault id.

### `src/vault.ts` `recoverWithRecoveryKey` Recovering with the recovery key also replaces the recovery key

- Reason: the recovery key that was typed is treated as exposed. The test '복구: 새 비밀번호가 적용되고, 쓴 복구 키는 폐기되며, 데이터는 그대로다' of `test/vault.test.ts` holds it.

## Storage and the host

### `src/store.ts` The DEK is kept in `chrome.storage.session` while the vault is unlocked, and `chrome.storage.local` holds the settings only

All access to storage is in `src/store.ts`. The vault is a file that the vault app keeps through native messaging, the same file as the CLI's. A vault that an older version kept in `chrome.storage.local` is read as legacy (`loadLegacyVault`) and moved.

- Reason: `chrome.storage.session` holds the DEK in memory only, and it is gone when the browser closes.

### `src/background.ts` `setAccessLevel` The service worker sets the access level of `chrome.storage.session` to `TRUSTED_CONTEXTS`

- Reason: only extension pages may read the unlocked key. This is the default, and the call states it explicitly.

### `src/store.ts` `DEFAULT_SETTINGS` The default auto-lock is 24 hours

- Reason: the master password is typed once a day.

### `src/host.ts` The vault app only reads and writes the vault file

The app sees the vault file as ciphertext. The master password and the decryption are handled only inside the extension. The protocol is in `../vault/src/host.rs` and `../vault/src/host/`.

- Reason: not recorded.

## Autofill

### `src/site.ts` `fillability` An entry is filled only when the address of the entry and the address of the page give `ok`

- Reason: a password is not filled into a phishing site. The test 'fillability: 비슷하게 생긴 피싱 도메인은 mismatch' of `test/site.test.ts` holds such cases.

### `src/site.ts` `pageSupport` An `http` page that is not on localhost is `insecure`, and nothing is filled into it

- Reason: the risk of sending in plaintext. The test 'pageSupport: localhost 가 아닌 http 페이지는 insecure' of `test/site.test.ts` holds the behavior.

## Devices and sharing

### `src/devices.ts` The list of paired devices and the identity key of this device are sealed with the DEK in `chrome.storage.local`

The AAD of the seal holds the vault id (`aad`).

- Reason: while the vault is locked, the identity key cannot be used, so no one can pretend to be this device without the master password; this is the same protection as the values of the vault. A process with the same user rights that changes storage to swap the public key of a paired device for its own breaks the seal, and the whole list is treated as absent, so the person connects again instead of sending to a wrong device. When the vault is replaced by another one, such as a restored backup, the record does not open and the list starts anew. Tests of `test/devices.test.ts` hold these: '봉인된 기록을 고치면(바꿔치기) 전체가 없는 것으로 취급된다', and the assertions '다른 DEK 로는 열리지 않는다' and '다른 금고의 것은 쓰지 않는다'.

### `src/devices.ts` The list of devices is kept outside the vault file

- Reason: the vault data is one array of entries and must stay compatible byte for byte with the program `vault`, so state that only the extension has, such as the list of devices, stays outside the file format. When the browser profile is deleted, the devices are connected again.

### `src/share.ts` The host carries the network, and `src/share.ts` does the handshake, the identity check and the encryption

The host does discovery, TCP and frames (`../vault/src/host/sending.rs`, `../vault/src/host/sending/`). The flow between devices, such as when to receive, whom to trust and where to store, is in `src/share-agent.ts`.

- Reason: only public keys, hashes, signatures and ciphertexts pass through the host and the network, so the host has no way to see plaintext.

### `src/share.ts` `initiate`, `respond` The handshake commits to the initiator's key before the responder sends its own

The initiator, which is the side that connects and sends, sends `commit = SHA-256(pubI)`; the responder sends `pubR`; the initiator sends `pubI`, which the responder compares with the commit. Both sides compute `K = ECDH(P-256)`, `transcript = SHA-256(commit ‖ pubR ‖ pubI)`, a six-digit `sas` from `HKDF(K, salt=transcript, …/sas)` and the AES-256-GCM key from `HKDF(K, salt=transcript, …/key)` (`derive`).

- Reason: a man in the middle holds a different K with each side, so the two codes differ, and the commit keeps him from choosing his key after he saw the other's to make the codes match (a chance of 10^-6). The test '중간자: 양쪽과 따로 핸드셰이크하면 두 코드가 다르고, 한쪽의 인사를 다른 세션으로 옮기면 서명이 맞지 않는다' of `test/share.test.ts` holds the different codes.

### `src/share.ts` `signHello`, `recvHello` Each side signs the transcript with its long-lived identity key, and paired devices need no code

Each device has a long-lived identity key (ECDSA P-256). In the hello, each side sends its public key and its name with a signature over the transcript, sealed with the session key. `recvHello` returns a `PeerHello` only after the signature is verified: the peer surely holds the private key of that public key, and whether to trust that public key is decided by the caller (`known` in `src/share-agent.ts`).

- Reason: the signature covers the transcript, so a hello cannot be moved into another session; a man in the middle who makes a separate handshake with each side gets a different transcript, and the signature does not match. Paired devices need no code because their identity keys were exchanged on the day the code was matched once. The test of the man in the middle in `test/share.test.ts`, named in the entry on the handshake, also holds that a hello moved into the receiver's session is refused.

### `src/share.ts` `fingerprint`, `Identity.id`, `src/devices.ts` `PairedDevice.id` A device is known by the fingerprint of its identity public key

`fingerprint` writes the first 10 bytes of the SHA-256 of the SPKI as 20 hex letters; the test '지문은 공개키 SHA-256 의 앞 10바이트를 16진수 20글자로 쓴 것이다' of `test/share.test.ts` holds the form. `Identity.id` is the name tag by which other devices recognize this device, and `PairedDevice.id` holds the fingerprint of the peer.

- Reason: no person compares a fingerprint; devices match it among themselves. `PairedDevice.id` keeps its name because the field is stored and cannot be renamed.

### `src/share.ts` `confirmPairing`, `awaitPairing` Pairing stores the identities only after the person on the initiator's side typed the code and the person on the responder's side allowed it

The person on the initiator's side types the `sas` shown on the responder's screen. Only when it is equal does the initiator send `pair(ok)`, and the responder answers `pair(ok)` when its person allows the request. Only then do both sides store each other's identity.

- Reason: not recorded.
- Cost: only the initiator enforces the comparison of the codes, so the person on the responder's side must allow only when the other side typed the right code. The options page says so: "그 사람이 위 코드를 맞게 넣었을 때만 허용하세요."

### `src/share.ts` `sendEntry`, `receiveNext`, `src/share-agent.ts` `receiveEntries` The receiver saves each entry into the vault at once

Each `entry` frame is answered with `ack` or `reject`, and `done` ends the sending.

- Reason: a paired device sent it.

### `src/share-agent.ts`, `src/share-client.ts` Sharing runs in the service worker, and the extension pages only send commands and draw the state

`src/share-agent.ts` runs in the service worker and carries a send to its end. It holds the state of pairing on the responding side (`RespondingPairing`: the code shown, the wait for the person to allow) and on the requesting side (`RequestingPairing`: the wait for the code to be typed), and publishes it as `share` in `chrome.storage.session`; the options page subscribes to it (`onShareState`) and draws it. `ShareState.lastReceived` holds the last entry received, for the guidance on a screen.

- Reason: not recorded.

### `src/background.ts`, `src/share-agent.ts` `ensureListening` The extension receives while the vault is unlocked, and an alarm of one minute starts receiving again

While the vault is unlocked, one host port stays open (`share-listen`) and the incoming connections are handled in turn. `ensureListening` is called each time the service worker starts, when the vault is unlocked, and on each `SHARE_ALARM` of one minute; it does nothing when receiving already goes on. When the vault is locked, receiving stops.

- Reason: the alarm keeps receiving from staying cut after the worker started again. Receiving stops at locking because while locked neither the identity key nor the vault can be used.

### `src/share-agent.ts` `ensureListening` Starting to receive is tried up to five times, 300 ms apart

- Reason: just after receiving stopped, such as after a change of the name or just after unlocking, the earlier host may still hold the discovery port.

### `src/share-agent.ts` `handleInbound`, `throwawayIdentity` A connection that arrives after the vault was locked gets the hello and the answer `busy`, and nothing else

`handleInbound` answers with a throwaway identity that is not stored.

- Reason: the vault was locked in between, and while it is locked the identity key cannot be used.

### `src/share-agent.ts` `listDevices`, `DeviceSummary` The list of devices for the screens leaves out the public keys

- Reason: the screens do not need them.

### `src/share-agent.ts` `restartListening` Changing the name of this PC restarts receiving

- Reason: the restart changes the name in the answers to discovery.

## Updates

### `src/update.ts` `checkForUpdate` The extension reloads itself when the installed version differs, and it compares only at moments of use

The loaded version comes from `chrome.runtime.getManifest()` and the installed version from reading `manifest.json` in the folder; when they differ, `checkForUpdate` calls `chrome.runtime.reload()`. It compares when the icon script of a page with a login field asks the status (`inline-status`, throttled to 10 seconds) and when the toolbar popup opens (`init` sends `update-check`, and the reload closes the popup too). Only an extension page may send `update-check` (`fromExtensionPage` in `src/background.ts`); the `sender.url` of a content script is the address of its page. When the app was installed while the browser was closed, the next start reads the new files as they are. The tests of `test/update.test.ts` hold the reload and the throttle, and `test/e2e/update.ts` waits `UPDATE_CHECK_INTERVAL_MS` before it opens a login page again.

- Reason: the extension does not keep checking on a timer. Opening a login page is also a moment of use, and the check is spaced 10 seconds apart so that not every page checks.

### `src/background.ts` `injectIntoOpenTabs` Just after an install or a reload, the icon script is put into the tabs that are already open

- Reason: the tabs need not be reloaded.

### `src/app-update.ts` The host checks, downloads, verifies the signature of and installs the app

The app is the vault binary and this extension (`../vault-update/`, `../vault/src/host/update.rs`). The extension shows the status and, when a person presses the button, asks for the install. After the install, the extension sees the new version in the folder the next time it is used and reloads itself (`src/update.ts`).

- Reason: not recorded.

### `src/app-update.ts`, `src/background.ts` Requests for the app update go through the service worker

`fetchStatus`, `apply` and `handleAppUpdateMessage` run in the service worker and call the host; `requestStatus`, `requestApply` and `lastApply` run in the popup and the options page and call the service worker. The service worker carries an install to its end and leaves the result in `chrome.storage.session` (`APPLY_KEY`).

- Reason: pressing install brings the administrator's confirmation (the password window of macOS, UAC on Windows) to the front, and the popup closes. When the page that sent a request closes, Chrome ends the host that the page started. The host on Windows waits until the person answers UAC, so ending it would cancel the request for confirmation too. The service worker stays alive when the popup closes.

### `popup/popup.ts` `renderUpdateBar` The popup first shows the result of an install pressed just before

The result is shown when it is younger than `millisecondsAnApplyIsShown` (`appliedJustNow`).

- Reason: the administrator's window made the popup close, and the popup was opened again.

### `popup/popup.ts` `renderUpdateBar` The popup asks the status of the app update each time it opens, without making the drawing wait

- Reason: the host keeps the status in a cache of 6 hours, so the answer usually comes at once.

### `src/app-update.ts` `bannerText` The bar at the top of the popup shows only when a new version is there

When the status could not be checked, or the build is a development build, the popup shows nothing; the options page shows it. The test '팝업 띠: 서명된 새 버전이 있을 때만 보인다' of `test/app-update.test.ts` holds the behavior.

- Reason: such a status would clutter the popup.

## Options page

### `options/options.ts` `commitSlots` Changing a key slot writes only that slot onto the latest vault

`commitSlots` writes the password slot or the recovery slot onto the vault that it reads again, and keeps the rest of it.

- Reason: entries added in the popup while the recovery key is shown are not lost. The DEK stays the same, so it keeps matching the other slot and the data.

### `options/options.ts` `saveRecoveryKeyToFolder` The recovery key file and a README.md are written into a folder that the person chooses

The README.md tells AI agents to stay out of the folder.

- Reason: the CLI writes them the same way.

### `options/options.ts` The options page reads the vault file again each time its tab gets focus

It does not while a recovery key waits to be confirmed (`pending`).

- Reason: the CLI can change the vault file too.

## Interface and scripts

### `src/ui.ts` `busy` A button disables itself and shows a working label while its task runs

- Reason: it prevents a second click on devices where PBKDF2 is slow.

### `scripts/make-icons.ts` The lock icons are drawn as PNG files without dependencies

The script uses `node:fs` and `node:zlib` only.

- Reason: not recorded.

## Tests

### `test/inline.test.ts` The test runs `content/choose.ts` as a global script in a vm context

It strips the types of the file without a build, runs it in a vm context and calls the global that it creates.

- Reason: that is the way Chrome runs a content script.

### `test/xlang.ts` The script takes secrets as arguments

- Reason: it is for tests only; a real tool does not take secrets as arguments.

### `test/e2e/installed-host.ts` The check of the installed host goes through the options page

When the options page opens, it asks the host to read the vault file and shows the result in `data-state` of `#status`: `disconnected` when the host could not be started, and `none` when it started and there is no vault.

- Reason: calling the chrome API by `evaluate` in the service worker gives 'chrome is not defined' in Chrome 156.

### `test/e2e/run.ts` The folder picker is replaced with a fake folder

Only `showDirectoryPicker` is replaced, and the script checks what was actually written into the fake folder.

- Reason: the folder picker of macOS cannot be operated in headless Chrome.

### `test/e2e/share.ts` The receiver B is unlocked first

The receiving host holds UDP 47133, so that port must be free.

- Reason: both Chrome go into the receiving state and one of them cannot take the port. B, unlocked first, holds it; A cannot receive but can still send.

### `test/e2e/share.ts` `fireTheAlarmOfListeningNow` The script fires a one-shot alarm of the name `share-listen` at once

It first checks that the periodic alarm of one minute is set, then fires the one-shot alarm, as `test/e2e/run.ts` does for auto-lock, to see that `onAlarm` and `ensureListening` start receiving again after the host died.

- Reason: in use, the periodic alarm restarts receiving after the host died, the same path as a service worker that stopped and started again.
