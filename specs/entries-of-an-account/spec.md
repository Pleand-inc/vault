# entries-of-an-account

## Purpose

States how a connected device keeps the entries of the file of its vault that belong to its person and the entries of its account the same, what it sends to the server for an entry, what it keeps of a match, and what the page of the account says of it.

The account, the key of the account, the connection of a device, the key of the file, the page of the account and the storages of the extension are those of the spec `account-of-a-device`. The server is the one that `docs/requests-of-the-server.md` describes. The entries of the account are the entries that the server keeps for the person of the device, each with an identifier, a version, a mark of deletion and a ciphertext. The entries of the file are, in this spec, those without the field `company`. The spec `entries-of-a-company` says how the others are matched.

The content of an entry is every field of it but `id`, `createdAt`, `updatedAt`, the two fields `passwordToChangeSince` and `movedTo` of the spec `entries-of-a-company`, and the field `passkeyToChangeSince` of the spec `passkeys-of-services`. Two entries are equal when their contents are.

A match is one run of the background script of the extension that reads the entries of the file and the list of the entries of the account, and brings the two to the same entries. An agreement is what a device keeps for an identifier after a match found or made the entry of the file and the entry of the account equal, or put the version of the account and a change of the device together into one entry: the version that the account held, a digest of its content and of each of the three parts of it, and whether the device itself sent the version 1 of the identifier.

For an identifier, a match tells these states apart. On the device an entry is unchanged when the file holds it with the digest of its agreement, changed when the file holds it without an agreement or with another digest, and gone when it has an agreement and the file does not hold it. On the account an entry is unchanged when the account lists the version of its agreement, changed when the account lists it as not deleted, without an agreement or at a later version, and deleted when the account lists it as deleted, without an agreement or at a later version.

## Requirements

### Requirement: The background script matches the entries on a connected device whose vault is open

A match SHALL run only on a device that is connected and whose vault is open. It SHALL send no request, and write nothing to the file and to the storages of the extension, when the device holds no connection, when its connection waits or has ended, when its person ended the device on the page and the server did not take that end yet, when its vault is locked, when the device has no vault, and when the program of the vault does not answer the extension.

#### Scenario: A connected device with an open vault

- **WHEN** D1 holds two entries, the account holds none, and a match is started
- **THEN** the account holds the two entries

#### Scenario: Devices that do not match

- **WHEN** a match is started on a device without a connection, on one whose connection waits, on one whose connection ended, on one whose own end the server answered with 503, on a connected one whose vault is locked, on one without a vault, and on one whose program of the vault does not answer
- **THEN** no request went to the server, the host got no message that writes, and the storages of the extension hold what they held

### Requirement: A match starts by itself

The background script SHALL start a match when the vault is opened, when the device becomes connected, when the extension wrote the file of the vault, each five minutes, when the page of the account is loaded, and before it changes a password as the spec `passwords-that-the-vault-changes` says.

#### Scenario: What starts a match

- **WHEN** on D1 the vault is unlocked, an entry is added in the popup, changed and deleted there, an entry is received from a paired device, the master password is changed, five minutes pass and then five more, and the page of the account is loaded, and when a device becomes connected
- **THEN** each of the ten is followed by a `GET /api/entries` of that device

#### Scenario: A password that is due

- **WHEN** the password of an entry of D1 is due for a change, and the alarm of the changes comes
- **THEN** a `GET /api/entries` of D1 follows before the file of D1 is written

### Requirement: One match runs at a time

While a match runs on a device, a further start SHALL begin no second match beside it, and SHALL be followed by one further match after the running one ended, however many starts came.

#### Scenario: Three starts during a match

- **WHEN** a match of D1 waits for an answer of the server and three more starts come
- **THEN** no second `GET /api/entries` is sent before the first match ended, and exactly one further match runs after it

### Requirement: An agreement holds the version of the account, a digest of the content and who sent the first version

The device SHALL keep its agreements in `chrome.storage.local`, under a name that holds the identifier of the vault, as one ciphertext of AES-256-GCM under the key of the file with that identifier in the associated data. An agreement SHALL hold the version of the account, the SHA-256 of the UTF-8 bytes of the JSON of the content with the names of its fields in ascending order, the same digest of each of the three parts of the content, and whether this device sent the version 1 of the identifier, and nothing else of the entry. An agreement without the digests of the parts, as an extension from before them left it, SHALL count, and SHALL get them at a match that finds the entry unchanged on the device. Agreements that do not open with the key of the file of the vault that is open SHALL count as none.

#### Scenario: The stored agreements

- **WHEN** D1 sent one entry and took another from the account, and `chrome.storage.local` of D1 is read
- **THEN** one item, whose name holds the identifier of the vault, opens with AES-256-GCM under the key of the file to the two identifiers, each with its version, with the SHA-256 that a computation outside the extension gives for its content and for each of its three parts, and with whether D1 sent its version 1, and to nothing else

#### Scenario: Agreements from before the parts

- **WHEN** D1 holds agreements without the digests of the parts for two entries, the note of the second is changed on D1 and its password on D2, D2 matches, and D1 matches
- **THEN** the agreement of the first holds the digests of its parts, D1 sent no `PUT` for it, and the file of D1 holds the second twice

#### Scenario: An entry whose times alone changed

- **WHEN** D1 matched an entry, its `createdAt` and its `updatedAt` are changed in the file and nothing of its content, and a match runs
- **THEN** no `PUT` is sent for it

#### Scenario: Agreements under the name of another vault

- **WHEN** the stored agreements of one vault are opened with the key of its file and the identifier of another vault
- **THEN** they do not open

#### Scenario: Agreements that do not open

- **WHEN** D1 matched three entries, its stored agreements are replaced by bytes that do not open, and D1 matches
- **THEN** D1 reads the ciphertexts of the three entries, sends no `PUT`, and writes nothing to the file

#### Scenario: A new master password

- **WHEN** the master password of the vault of D1 is changed and D1 matches
- **THEN** the match sent no `PUT` and read no ciphertext

### Requirement: An agreement after a write holds what was sent

An agreement that a match keeps after the server took a version SHALL hold the digest of the content that the match sent.

#### Scenario: A change while its write waits

- **WHEN** D1 sends the version 2 of an entry, the person changes the entry again in the popup before the answer comes, and a further match runs
- **THEN** the further match sends the version 3 with the second change

### Requirement: Nothing of an entry is kept or sent in clear

The device SHALL send of an entry only its identifier, its version, its mark of deletion and its ciphertext, and of an entry of a company also what the spec `entries-of-a-company` names. For an approval, as the spec `approvals-in-the-extension` gives the sealed answers, it SHALL send of a key or a login that its person approved the fields that the answer of `승인` holds, of a key that it does not give its name, its environment and the reason in the answer of `이유 보내기`, and nothing of a login that it does not give. The device SHALL keep in the storages of the extension no field of an entry.

#### Scenario: The requests and the storages after a match

- **WHEN** D1 matched entries whose title, address, user name, password, note, times and a field that the extension does not know hold known texts, and each request of the match and each storage of the extension is read
- **THEN** none holds one of those texts, in clear, in base64 or in base64url

#### Scenario: The answer to an approval of a key

- **WHEN** the person of D1 approves a key whose name, address, user name, password and note hold known texts, and each request and each storage of the extension is read after it
- **THEN** none holds one of those texts, in clear, in base64 or in base64url

#### Scenario: A key that nobody approved

- **WHEN** an approval of a key that the vault of D1 holds waits for 2 minutes while the popup of D1 is open, and the person presses nothing
- **THEN** D1 sent no `PUT /api/approvals/<id>`

#### Scenario: Keys that are not given

- **WHEN** the vault of D1 holds two keys of one name whose addresses, user names, passwords and notes hold known texts, the person presses `이유 보내기` at an approval of that name, and the answer is opened
- **THEN** it holds the name, the environment and the reason of the key and none of those texts, and no request and no storage of the extension holds one of them or the name, in clear, in base64 or in base64url

#### Scenario: The answer to an approval of a login

- **WHEN** the card on D1 lists two logins whose titles, addresses, user names, passwords and notes hold known texts, the person picks one, waits for 2 minutes and presses `승인`, and each request and each storage of the extension is read after it
- **THEN** D1 sent no `PUT /api/approvals/<id>` before the press, and no request and no storage holds one of those texts, in clear, in base64 or in base64url

#### Scenario: A login at a refusal

- **WHEN** the card on D1 lists a login whose title, address, user name, password and note hold known texts, the person presses `거절`, and each request and each storage of the extension is read after it
- **THEN** D1 sent one `PUT /api/approvals/<id>` with `answer` null, and no request and no storage holds one of those texts, in clear, in base64 or in base64url

#### Scenario: The requests for an entry of a company

- **WHEN** D1 shares the entries of a company, and sends an entry of the company whose fields hold known texts
- **THEN** the path of the `PUT` holds the identifiers of the company and of the entry, its body the version, the mark of deletion, the generation and the ciphertext alone, and no request and no storage of the extension holds one of those texts, in clear, in base64 or in base64url

### Requirement: An entry that only the device has goes to the account

For an entry without the fields `company` and `movedTo` that is changed on the device and that the account does not list, a match SHALL send `PUT /api/entries/<identifier>` with the version 1, without the mark of deletion, and after the answer 200 keep an agreement at the version 1.

#### Scenario: The first match of a device with entries

- **WHEN** D1 holds three entries, the account holds none, and a match runs
- **THEN** three `PUT` with the version 1 were sent, the account lists the three identifiers as not deleted, the file of D1 has the bytes that it had before, and a further match sends no `PUT` and reads no ciphertext

#### Scenario: An entry of a company in the file

- **WHEN** the file of D1 holds an entry of its person and one with the field `company`, the account holds none, and a match runs
- **THEN** the account lists the identifier of the first alone, and the file still holds both

#### Scenario: A mark that alone differs

- **WHEN** D1 and D2 matched two entries of their person, the field `passwordToChangeSince` is added to one and `passkeyToChangeSince` to the other in the file of D1, and D1 matches
- **THEN** D1 sends no `PUT`

#### Scenario: An entry that moves before it was ever sent

- **WHEN** an entry is added on D1 without a network and then changed to a company whose entries D1 shares, and D1 matches twice
- **THEN** the account never lists the identifier of the first of the two entries of the file, and the file of D1 holds the second alone

### Requirement: An entry that only the account has comes into the file

For an entry that is changed on the account and that the device has neither in its file nor in its agreements, a match SHALL add the entry that the ciphertext holds to the file, under the identifier of the account, and keep an agreement at the version of the account.

#### Scenario: A second device with an empty vault

- **WHEN** D1 matched three entries, D2 holds none, and a match of D2 runs
- **THEN** the file of D2 holds the three entries with the identifiers and the contents of D1, with `createdAt` and `updatedAt` as D1 holds them, and a further match of D2 sends no `PUT`, reads no ciphertext and writes nothing

### Requirement: A change of the device goes to the account as the next version

For an entry that is changed on the device and unchanged on the account, a match SHALL send the version that follows the version of the agreement, and after the answer 200 keep an agreement at that version.

#### Scenario: A password that is changed on one device

- **WHEN** D1 and D2 matched an entry at the version 1, its password is changed on D1, and D1 matches and then D2
- **THEN** D1 sent the version 2, a further match of D1 sends nothing and reads no ciphertext, and the file of D2 holds the entry with the new password

### Requirement: A change of the account comes into the file

For an entry that is unchanged on the device and changed on the account, a match SHALL put the entry that the ciphertext holds in the place of the entry of the file, and keep an agreement at the version of the account.

#### Scenario: An entry that another device changed twice

- **WHEN** D1 and D2 matched an entry at the version 1, D1 changed it twice and matched after each, and D2 matches
- **THEN** the file of D2 holds one entry under the identifier, with the content and the times of the version 3, D2 sent no `PUT`, and a further match of D2 reads no ciphertext

### Requirement: A deletion on the device goes to the account without the content of the entry

For an entry that is gone on the device and unchanged on the account, a match SHALL send the version that follows the version of the agreement with the mark of deletion and with a ciphertext that holds nothing of the entry, and after the answer 200 drop the agreement.

#### Scenario: An entry that is deleted in the popup

- **WHEN** D1 and D2 matched an entry, the person deletes it on D1, and D1 matches
- **THEN** the account lists the entry as deleted at the version 2, the ciphertext of that version opens to an entry without a field, and the agreements of D1 hold nothing for the identifier

### Requirement: A deletion on the account removes an entry that the device did not change

For an entry that is unchanged on the device and deleted on the account, a match SHALL remove the entry from the file and drop the agreement, once the ciphertext of the deleted version opened under the key of the entries; while it does not open, the entry SHALL stay in the file. For an entry that is gone on the device and deleted on the account it SHALL drop the agreement, and for a deleted entry of the account that the device holds neither in its file nor in its agreements it SHALL do nothing.

#### Scenario: An entry that another device deleted

- **WHEN** D1 and D2 matched an entry, D1 deleted it and matched, and D2 matches
- **THEN** the file of D2 no longer holds the entry, and the agreements of D2 hold nothing for the identifier

#### Scenario: A deletion that the account alone states

- **WHEN** the account lists an entry of D1 as deleted, with the ciphertext of the version before it, and D1 matches
- **THEN** the file of D1 still holds the entry

#### Scenario: A deletion on both devices

- **WHEN** D1 and D2 matched an entry, both delete it, D1 matches and then D2
- **THEN** D2 sent no `PUT` for it, and holds no agreement for it

#### Scenario: A deleted entry that a new device never had

- **WHEN** the account lists a deleted entry, and D2, which never held it, matches
- **THEN** D2 reads no ciphertext for it, and its file does not change for it

### Requirement: An entry that the device deleted and the account changed comes back into the file

For an entry that is gone on the device and changed on the account, a match SHALL add the entry of the account to the file again, and keep an agreement at the version of the account.

#### Scenario: Deleted here, changed there

- **WHEN** D1 and D2 matched an entry, D1 changes its password and matches, D2 deletes it, and D2 matches
- **THEN** the file of D2 holds the entry with the password of D1, the account lists it as not deleted, and a further match of D2 reads no ciphertext

### Requirement: An entry that the device changed and the account deleted stays under a new identifier

For an entry that is changed on the device and deleted on the account, a match SHALL give the entry a new identifier in the file, send it under that identifier with the version 1, and drop the agreement of the old identifier.

#### Scenario: Changed here, deleted there

- **WHEN** D1 and D2 matched an entry, D1 deletes it and matches, D2 changes its password, and D2 matches and then D1
- **THEN** the file of D2 holds the entry with the password of D2 under a new identifier and not under the old one, the agreements of D2 hold nothing for the old one, the account lists the new identifier at the version 1 and the old one as deleted, and the file of D1 holds the entry under the new identifier

#### Scenario: An entry without an agreement that the account lists as deleted

- **WHEN** D1 deleted an entry and matched, and D2, whose file holds an entry with that identifier and no agreement, matches
- **THEN** the file of D2 holds the entry under a new identifier, and the account lists that identifier at the version 1

### Requirement: An entry that changed on both sides stays twice

For an entry that is changed on the device and changed on the account, a match SHALL read the entry of the account. When the two are equal it SHALL keep an agreement at the version of the account, and send and write nothing for the entry. Otherwise, and when the requirement "The password and the other fields of an entry come from the side that changed them" makes no one entry of the two, it SHALL put the entry of the account in the place of the entry of the file, add the entry of the device to the file under a new identifier, with ` (<name of the device>에서 바꾼 것)` after its title, and send that entry with the version 1.

#### Scenario: Two devices change one password

- **WHEN** D1, whose name is `맥북`, and D2 matched an entry with the title `GitHub`, D2 changes its password and matches, D1 changes its password to another one, and D1 matches and then D2
- **THEN** each file holds the entry `GitHub` with the password of D2 under the old identifier, and an entry `GitHub (맥북에서 바꾼 것)` with the password of D1 under a new one

#### Scenario: Two devices make the same change

- **WHEN** D1 and D2 matched an entry, both change its password to the same text, D2 matches and then D1
- **THEN** D1 sent no `PUT`, wrote nothing to the file, and holds an agreement at the version 2

#### Scenario: An entry without a title

- **WHEN** the entry of the scenario "Two devices change one password" has no title
- **THEN** the title of the new entry is `(맥북에서 바꾼 것)`

#### Scenario: One backup on two devices that never matched

- **WHEN** D1 and D2 hold equal entries under the same identifiers and no agreement, as after a restore of one backup on both, and D1 matches and then D2
- **THEN** D2 sent no `PUT`, wrote nothing to the file, and a further match of D2 reads no ciphertext

#### Scenario: Two devices change the note

- **WHEN** D1 and D2 matched an entry, D2 changes its note and matches, D1 changes its note to another one and its password, and D1 matches
- **THEN** the file of D1 holds the entry of D2 under the old identifier, and the entry with the note and the password of D1 under a new one

### Requirement: A new entry of a match is in the file before it is sent

An entry that a match gives a new identifier, and an entry that it adds to the file as the change of the device, SHALL be in the file under its new identifier before the match sends it.

#### Scenario: A match that is cut between the file and the server

- **WHEN** an entry changed on both sides of D1, the match of D1 wrote the file and stops before it sends, and a match runs again
- **THEN** the second match sends the change of D1 once, under the identifier that the file holds for it, and the file and the account each hold the change of D1 once

### Requirement: An entry of the device that the account already has is not kept twice

When an entry of the file has no agreement and an identifier that the account does not list, and the account holds an entry that is equal to it, that is not deleted and that the device has neither in its file nor in its agreements, a match SHALL put that entry of the account into the file in the place of the entry of the device, and send nothing for the entry of the device. One entry of the account SHALL take the place of one entry of the device.

#### Scenario: An entry that was shared between two devices before

- **WHEN** D1 and D2 hold equal entries under two identifiers, as after sharing one between paired devices, and D1 matches and then D2
- **THEN** the account holds one entry, and the file of D2 holds one entry, under the identifier of D1

#### Scenario: Two equal entries on one device

- **WHEN** the file of D2 holds two entries that are equal to one entry of the account, under two identifiers that the account does not list, and D2 matches
- **THEN** the file of D2 holds the entry of the account and one of its own two, and the account holds two entries

### Requirement: Equal entries that two devices sent are joined under the lower identifier

When the file holds two equal entries that are unchanged on the device and on the account, one whose version 1 this device sent and one that it took from the account, a match SHALL keep the one with the lower identifier, remove the other from the file and send its deletion. It SHALL join no two entries that this device both sent, and no two that it both took from the account.

#### Scenario: Two first matches at the same moment

- **WHEN** D1 and D2 hold equal entries under two identifiers, both read the list of the account before either sent its entry, and each then matches twice more
- **THEN** the account lists the lower of the two identifiers as not deleted and the other as deleted, and each file holds the entry once, under the lower identifier

#### Scenario: Two equal entries that one device made

- **WHEN** D1 holds two equal entries, D1 matches, D2 matches, and each matches again
- **THEN** each file holds the two entries, and the account lists both as not deleted

### Requirement: An agreement that the account does not bear out counts as none

An agreement for an identifier that the account does not list, or lists at a lower version than the agreement, SHALL count as none.

#### Scenario: An account that lost its entries

- **WHEN** D1 matched two entries, the account then lists none, the person deletes one of the two on D1, and D1 matches
- **THEN** D1 sends the entry that its file holds with the version 1, and sends nothing for the deleted one

#### Scenario: A version that went back

- **WHEN** D1 holds an agreement at the version 3 for an entry that the account lists at the version 2 with another content, and D1 matches
- **THEN** the file of D1 holds the entry of the account under the identifier, and its own content as a new entry whose title ends with `에서 바꾼 것)`

### Requirement: An entry whose identifier the server does not take gets a new one

An entry of the file whose identifier is no UUID in lower case SHALL get a new identifier in the file before a match decides on it.

#### Scenario: An identifier in upper case and one that is no UUID

- **WHEN** the file of D1 holds an entry whose identifier is a UUID in upper case and one whose identifier is `1`, and D1 matches
- **THEN** each has a UUID in lower case in the file, with its content as it was, and the account lists the two new identifiers

### Requirement: The ciphertext of an entry is sealed under a key that comes from the key of the account

The key of the entries SHALL be 32 bytes of HKDF with SHA-256 from the key of the account, without a salt, with the info `pleand-vault/account/entries/v1`. The ciphertext of a version SHALL be the byte 1, 12 random bytes, and the output of AES-256-GCM under the key of the entries with those 12 bytes. The associated data SHALL be the UTF-8 bytes of four lines joined by a line feed: `pleand-vault/entry/v1`, the identifier, the version in decimal, and `1` for a deleted version and `0` for another. The plaintext SHALL be the JSON of the entry without its `id`, with every other field of it, and `{}` for a deleted version.

#### Scenario: A ciphertext of one device opened by another

- **WHEN** D1 sends an entry that has a field that the extension does not know, and D2 matches
- **THEN** the entry of D2 has that field with its value

#### Scenario: A ciphertext under another identifier or version

- **WHEN** the ciphertext of the version 2 of an entry is opened with the identifier of another entry, with the version 3, and with the mark of deletion
- **THEN** it opens in none of the three

#### Scenario: Two ciphertexts of one entry

- **WHEN** one entry is sealed twice for the same version
- **THEN** the two ciphertexts differ, and each starts with the byte 1

#### Scenario: The key of the entries and the plaintexts

- **WHEN** a ciphertext of an entry and a ciphertext of a deleted version that D1 sent are opened with AES-256-GCM, by a computation outside the extension, under the 32 bytes of HKDF with SHA-256 from the key of the account, without a salt, with the info `pleand-vault/account/entries/v1`, with the 12 bytes after the first byte and the four lines as the associated data, the fourth of which is `0` for the first and `1` for the second
- **THEN** the first opens to the JSON of the entry with its `title`, `password`, `createdAt` and `updatedAt`, and without `id`, and the second to `{}`

### Requirement: A ciphertext that does not open changes nothing

When a ciphertext of an entry that is changed on the account does not start with the byte 1, does not open under the key of the entries with the associated data of its identifier, its version and its mark, or opens to what the file does not take as an entry, a match SHALL not change the entry of that identifier in the file, send nothing for that identifier, and keep the agreement of it as it was.

#### Scenario: A ciphertext of another layout, a forged one and one that is no entry

- **WHEN** the account lists, at a later version than D1 agreed on, an entry whose ciphertext starts with the byte 2, one whose ciphertext was sealed under another key, and one that opens to a JSON list, and D1 changed the first of them, and D1 matches
- **THEN** the file of D1 holds the three entries as before, D1 sent no `PUT` for them, and the agreements of D1 hold for them what they held

### Requirement: An entry whose ciphertext is over 65,536 bytes stays on the device

A match SHALL send nothing for an entry whose ciphertext would have more than 65,536 bytes, and SHALL leave it in the file.

#### Scenario: A ciphertext of 65,536 bytes and one of 65,537

- **WHEN** D1 holds an entry whose ciphertext has 65,536 bytes and one whose ciphertext has 65,537, and D1 matches
- **THEN** the account lists the first alone, and the file of D1 holds both

### Requirement: A match reads a ciphertext only for an entry that it has to read

A match SHALL read the list of the entries of the account once, and SHALL read a ciphertext only for an entry that is changed on the account, and for one that is deleted on the account while the file holds it. The list that a device reads again before it writes an offered key, as the spec `keys-offered-by-a-computer` says, comes after the match.

#### Scenario: A match with nothing new

- **WHEN** D1, whose person is in no company, matched, nothing changed on either side, and D1 matches again
- **THEN** the match sent one `GET /api/entries` without an identifier, and the run sent after it one `GET /api/companies`, one `GET /api/offered-keys` as the spec `keys-offered-by-a-computer` gives it, one `GET /api/words-of-the-shops` as the spec `passwords-that-the-vault-changes` gives it, and no other request

#### Scenario: Two entries of ten changed on the account

- **WHEN** D1 and D2 matched ten entries, D1 changed one and deleted another and matched, the account lists a further entry as deleted that D2 never held, and D2 matches
- **THEN** D2 read the ciphertexts of the two identifiers and of no other

### Requirement: A match asks for at most 40 ciphertexts in one request

A match SHALL name at most 40 identifiers in one `GET /api/entries`.

#### Scenario: 41 new entries of the account

- **WHEN** the account holds 41 entries that D2 does not have, and D2 matches
- **THEN** D2 read the ciphertexts in two requests, of 40 identifiers and of one

### Requirement: A match leaves an entry that changed in the file while it ran

A match SHALL write the file of the vault by the write that names the revision that it read. When the file changed since, it SHALL read the file again, and apply a change only to an entry whose content is still what the match decided on. An entry that it could not change SHALL be decided again by a later match.

#### Scenario: The popup saves while a match waits for the server

- **WHEN** D2 reads an entry whose note another device changed at a later version of the account, and before it writes the file the person changes the note of that entry and adds another one in the popup
- **THEN** the file holds the change of the person and the added entry, and after the next match it holds the entry of the account under the identifier, and the change of the person as a new entry whose title ends with `에서 바꾼 것)`

### Requirement: A match writes the file only when it changes an entry of it

A match that adds, replaces or removes no entry of the file SHALL send the host no message that writes, unless the file lacks the field `connectedAt` of the spec `passwords-that-the-vault-changes`.

#### Scenario: A match that changes no entry of the file

- **WHEN** D1 sends two new entries and a changed one
- **THEN** the host got no message that writes

### Requirement: A match that is cut is gone on with by the next one

When a match ends before it handled every entry, because the background script stopped or an answer did not come, the next match SHALL handle what is left, and SHALL send no version of an entry that the account already holds with that content.

#### Scenario: A match that stops after three of five entries

- **WHEN** D1 holds five new entries, its match stops after the third `PUT` was answered, and a match runs again
- **THEN** the second match sends two `PUT`, for the two entries that the account lacked

#### Scenario: An answer that was lost

- **WHEN** the server wrote the version 2 that D1 sent, the answer did not reach D1, and D1 matches again
- **THEN** D1 sends no further version of the entry, and holds an agreement at the version 2

### Requirement: A write that the account refuses for its version is decided again

When the server answers a `PUT` of a match with 409, the match SHALL change nothing for that entry, go on with the other entries, and be followed by one further match.

#### Scenario: Two devices write at once

- **WHEN** D1 and D2 both send the version 2 of an entry with other passwords, the server answers D2 with 409, and D2 has a second changed entry
- **THEN** D2 keeps the first entry and its agreement as they were after that answer and sends the second, and after its further match its file holds the entry of D1 under the identifier, and its own content as a new entry whose title ends with `에서 바꾼 것)`

### Requirement: A match stops when the server is away

When a request of a match gets no answer or the answer 503, and when the list of the entries or a read of ciphertexts is answered with a status for which this spec gives the request no behavior or with an answer that does not fit the form that `docs/requests-of-the-server.md` gives for it, the match SHALL send no further request, write nothing further, and keep what it already wrote to the file and agreed on.

#### Scenario: The list or a read that the match cannot use

- **WHEN** the list of the entries of D2 is answered 503, gets no answer, is answered 418, and is answered 200 with an entry without a version, and when a read of ciphertexts is answered so
- **THEN** each time D2 sent no further request, and the host got no message that writes

#### Scenario: The server goes away after the file was written

- **WHEN** D1 took an entry of the account into its file, holds three new entries, and the second `PUT` is answered 503, and gets no answer
- **THEN** each time D1 sent no third `PUT`, its file holds the entry of the account, and it holds agreements for that entry and for the first of the three

### Requirement: A write that the server does not take leaves its entry for a later match

When a `PUT` of a match is answered with a status other than 200, 401, 409 and 503, or with an answer 200 that does not fit, the match SHALL keep no agreement for that entry, and go on with the other entries.

#### Scenario: A write that is refused at every match

- **WHEN** D1 holds three new entries, and the server answers the `PUT` of the second with 400 at each match, and with 200 without a version
- **THEN** each time the account lists the first and the third, and each later match sends a `PUT` for the second alone

### Requirement: A match signs its requests and follows a clock that is off as the page does

A match SHALL sign each request as the spec `account-of-a-device` says of a connected device. When the server answers a request of a match with 401 and a `time` that differs from the `vault-time` of that request by more than 60 seconds, the match SHALL send the request once more, signed with the time of the server, and SHALL sign the later requests of that match with its clock moved by the same difference.

#### Scenario: A clock ten minutes ahead, and one ten minutes behind

- **WHEN** the clock of D1 is ten minutes ahead, and ten minutes behind, D1 holds a new entry, and D1 matches
- **THEN** each time the second `GET /api/entries` holds the time of the server and a signature that holds under the key of D1 for signatures, the `PUT` that follows is signed with the moved clock and answered 200 at its first sending, and the match goes on to its end

### Requirement: A match ends a connection that the server no longer recognizes

When the server answers a request of a match with 401 and a `time` within 60 seconds of the `vault-time` of that request, or answers 401 to the request that the match sent once more, the match SHALL mark the connection as ended and send no further request.

#### Scenario: A device that another device ended

- **WHEN** D2 ends D1, and D1 matches, and matches again
- **THEN** the connection of D1 is marked as ended after the first request, the second match sent none, and an open page of the account of D1 shows `이 기기의 연결이 끊겼어요`

#### Scenario: A second refusal

- **WHEN** the clock of D1 is ten minutes ahead, and the server answers the request that is signed with its time with 401 too
- **THEN** D1 sends no third request, and its connection is marked as ended

### Requirement: A match stops when the vault locks

When the vault locks while a match runs, the match SHALL send no further request and write nothing further.

#### Scenario: A lock before the next request

- **WHEN** D1 holds three new entries, and the vault locks after the first `PUT` was answered
- **THEN** D1 sent no second `PUT`

#### Scenario: A lock before the write of the file

- **WHEN** D2 read the ciphertexts of entries that it does not have, and the vault locks before it writes the file
- **THEN** the host got no message that writes

### Requirement: A match is no use of the vault

A match SHALL not count as a use of the vault that puts off its automatic lock.

#### Scenario: The automatic lock

- **WHEN** D1, whose vault locks by itself at a set time, matches, takes an entry into its file and sends another
- **THEN** the time at which the vault locks by itself is what it was before the match

### Requirement: The agreements of a device go with its connection and with a restore

The device SHALL remove its agreements when it removes its connection, and SHALL remove the agreements that it holds for the vault of a backup when that backup is restored on the options page. A device without agreements SHALL match as one that never matched.

#### Scenario: A device that ends itself and connects again

- **WHEN** D1 matched three entries, its person ends D1 on the page, connects it again, and D1 matches
- **THEN** the storage of D1 held no agreements after the end, and the match after the new connection sent no `PUT` and wrote nothing to the file

#### Scenario: A restore of an older backup

- **WHEN** D1 and D2 matched an entry, D1 saves a backup, D2 changes the password of the entry and adds a second entry, both match, and the backup is restored on D1 and D1 matches
- **THEN** the file of D1 holds the entry with the password of D2, a new entry with the password of the backup whose title ends with `에서 바꾼 것)`, and the second entry, and the account lists no entry as deleted

#### Scenario: A backup of a vault that the device matched before

- **WHEN** D1 matched its vault, saves a backup, a backup of another vault is restored on D1, D2 adds an entry and matches, and the backup of the first vault is restored on D1 and D1 matches
- **THEN** the file of D1 holds the entry that D2 added, and the account lists no entry as deleted

### Requirement: The vault program reads a file that a match wrote

A match SHALL leave the file of the vault in the format `chrome-vault` of the version 1, with the identifier of the vault, the key of the file and each wrapping of that key, those of the passkeys among them, as they were.

#### Scenario: The file after a match

- **WHEN** D2, with an empty vault, matched the entries of D1, and `vault login list` and `vault key list --vault` are run on the file of D2
- **THEN** the two list the titles of the entries of D1, the file has the identifier of the vault and the two wrappings of its key as before the match, and it opens with the master password and with the recovery key of D2

#### Scenario: The passkeys after a match

- **WHEN** the file of D2 has two passkeys and no master password, and D2 matches an entry of D1 into it
- **THEN** the file holds the entry, the two slots of `passkeys` and the field `recovery` as before the match, and no field `password`, and each passkey opens it

### Requirement: The page of the account says how the entries stand

On a connected device the page of the account SHALL show, as the last part of the screen that lists the devices, the heading `항목` and one of these: `항목을 계정과 맞추고 있어요` while no match of the device ended since the vault was opened; `항목 <n>개를 계정에 보관하고 있어요` after a match that went to its end, with the count of the agreements, and `아직 보관한 항목이 없어요` when that count is 0; `항목을 계정과 맞추지 못했어요. 잠시 뒤에 다시 맞춰요` after a match that stopped because the server was away, that could not write the file, or in which the server did not take a write. After a match that went to its end it SHALL add `항목 <n>개는 너무 커서 계정에 두지 못했어요. 메모를 줄이면 다음에 올라가요` when n entries were over the size, and `계정의 항목 <n>개는 이 기기에서 읽지 못했어요` when n ciphertexts did not open. The page SHALL show none of these on a device that is not connected.

#### Scenario: Before the first match ended, and after it

- **WHEN** the page of D1, which holds three entries, is open while the first match waits for the server, and after the match went to its end
- **THEN** it shows, below the list of the devices and its buttons, the heading `항목` with `항목을 계정과 맞추고 있어요`, and then with `항목 3개를 계정에 보관하고 있어요`

#### Scenario: No entry

- **WHEN** D1 holds no entry, the account holds none, and a match went to its end
- **THEN** the page shows `아직 보관한 항목이 없어요`

#### Scenario: A match that did not go to its end

- **WHEN** the server answers the list of the entries with 503, when the program of the vault does not take the write of a match, and when the server answers a `PUT` with 400
- **THEN** each time the page shows `항목을 계정과 맞추지 못했어요. 잠시 뒤에 다시 맞춰요`

#### Scenario: An entry over the size and a ciphertext that does not open

- **WHEN** D1 holds two entries and one with a note of 70,000 characters, the account holds a ciphertext that D1 cannot open, and a match went to its end
- **THEN** the page shows `항목 2개를 계정에 보관하고 있어요`, `항목 1개는 너무 커서 계정에 두지 못했어요. 메모를 줄이면 다음에 올라가요` and `계정의 항목 1개는 이 기기에서 읽지 못했어요`

#### Scenario: A device that is not connected

- **WHEN** the page is opened on a device without a connection, on one whose connection ended, and at the step of the code
- **THEN** it shows no heading `항목`

#### Scenario: A narrow window

- **WHEN** the page shows the three sentences of the scenario "An entry over the size and a ciphertext that does not open" in a window 320 CSS pixels wide
- **THEN** the page does not scroll sideways

### Requirement: The page follows a match without a reload

When a match of the device starts or ends while the page of the account shows the screen that lists the devices, the page SHALL show what the requirement on how the entries stand gives for the new state, without a reload, and SHALL keep the focus where it was. On another screen of the page, a match SHALL change nothing of what the page shows.

#### Scenario: A match that ends while the page is open

- **WHEN** the page of D1 shows `항목 3개를 계정에 보관하고 있어요`, the button `연결 키 새로 만들기` has the focus, an entry is added in the popup, and the match that follows went to its end
- **THEN** the page shows `항목 4개를 계정에 보관하고 있어요`, the button has the focus, and the list of the devices and the buttons stand where they stood

#### Scenario: A match that ends while a connection key is shown

- **WHEN** the page of a first device shows its new connection key, and the first match of the device went to its end, and when the page shows a question before an act
- **THEN** each time the page shows the connection key, or the question, as before

### Requirement: The password and the other fields of an entry come from the side that changed them

The content of an entry has three parts: the password, which is the field `password` with the fields `passwordBeingSet`, `passwordKept`, `passwordChangedAt` and `changeFailure` of the spec `passwords-that-the-vault-changes` and `keyBeingMade` of the spec `keys-that-the-vault-changes`; the field `change` of the two specs; and the other fields. The field `keysAtTheIssuer` of the second spec and the fields `keysSeen` and `uses` of the spec `uses-of-keys` are in none of the three. For an entry that is changed on the device and on the account and whose agreement holds the digests of the three parts, a match SHALL put into the file one entry that has each part from the side that changed it. A part that both sides changed SHALL come from the account when it is the field `change`, and when it is the password and both have the same `password` or the device changed `passwordBeingSet` or `keyBeingMade` alone. When both changed the password in another way, or both changed the other fields, the match SHALL make no one entry of the two. The field `passwordToChangeSince` SHALL come with the password, unless that of the account has a later time than `passwordChangedAt` of the entry, and `passkeyToChangeSince` with the other fields; with a part that no side changed they SHALL come from the account. The match SHALL keep an agreement for the version of the account, and send the entry as a change of the device when it is not equal to that of the account. The one entry SHALL hold in `keysAtTheIssuer` each key that a side holds there, once for each value, with the `id` that a side knows, the earlier `until` and the later `triedAt`, and the key whose value is its password without the two times. It SHALL hold in `keysSeen` each key that a side holds there, once for each `digest`, with the later one of each of its times, and the key whose value is its password without `replacedAt`. It SHALL hold in `uses` each line that a side holds, one for each `key`, `from` and `day`, with the earlier `first` and the later `last`.

#### Scenario: A note on one device and a password on another

- **WHEN** D1 and D2 matched an entry, D2 changes its note and matches, a change of D1 that ends then replaces its password, and D1 matches and then D2
- **THEN** each file holds the entry once, under its identifier, with the note of D2 and the `password`, the `passwordKept` and the `passwordChangedAt` of D1, the account lists it at the version 3 and no other entry, and a further match of each sends no `PUT`

#### Scenario: A password on the account and a note on the device

- **WHEN** D1 and D2 matched an entry, D2 changes its password and matches, D1 changes its title, and D1 matches
- **THEN** the file of D1 holds the entry once, with the title of D1 and the password of D2

#### Scenario: A password that a device was to set and did not send yet

- **WHEN** D1 and D2 matched an entry, D1 puts the field `passwordBeingSet` into it, and before D1 matches D2 changes the note and matches, and in a second run the password, and in a third run puts a `passwordBeingSet` of its own into it
- **THEN** after the match of D1 its file holds the entry once each time: with the note of D2 and the field of D1, which D1 sent; with the password of D2 and without the field; and with the field of D2, while D1 sent no `PUT` in the second and the third run

#### Scenario: The choice of the period

- **WHEN** D1 and D2 matched an entry with `change` and 30 days, D2 replaces its password and matches, D1 sets 90 days, and D1 matches, and in a second run D2 takes `change` out and matches before D1 sets 90 days and matches
- **THEN** the file of D1 holds the entry once each time, with the password of D2 and 90 days, and without `change`

#### Scenario: One answer on two devices

- **WHEN** D1 and D2 matched an entry whose password is unsure, the person keeps the present password on both, an hour apart, D2 matches and then D1
- **THEN** the file of D1 holds the entry once, with the `changeFailure` of D2

#### Scenario: A mark that is later than the new password

- **WHEN** D1 and E1 share the entries of a company and matched one, D1 replaces its password by a change, a person leaves the company after that change began, E1 matches and marks the entry with the time of the new generation, and D1 matches
- **THEN** the file of D1 holds the entry once, with the password of D1 and the mark

#### Scenario: A note on one device and a change of a key on another

- **WHEN** D1 and D2 matched a key, D2 changes its note and matches, a change of the key that D1 began ends then, and D1 matches and then D2
- **THEN** each file holds the key once, with the note of D2 and the `password`, the `passwordChangedAt` and the `keysAtTheIssuer` of D1

#### Scenario: A key that a device was to make and did not send yet

- **WHEN** D1 and D2 matched a key, D1 puts the field `keyBeingMade` into it, and before D1 matches D2 gives the key another value and matches
- **THEN** the file of D1 holds the key once after its match, with the value of D2 and without the field

#### Scenario: A key that is changed while another device ends a replaced one

- **WHEN** D1 and D2 matched a key with a replaced key in its list, D2 takes the replaced key out, and in another run writes `triedAt` into it, a change on D1 makes a new value the present one and matches, and D2 matches and then D1
- **THEN** each time each file holds the key once, with the new value and with the new key, the key of before and the replaced one in the list, the last with the `triedAt` of D2 in the other run

#### Scenario: The marks of two parts

- **WHEN** D1 and D2 matched an entry with `passwordToChangeSince` and `passkeyToChangeSince`, D2 replaces its password, which takes the first mark out, and matches, D1 replaces its passkey, which takes the second mark out, and D1 matches
- **THEN** the file of D1 holds the entry once and neither mark

#### Scenario: Two devices that read the uses of one key

- **WHEN** D1 and D2 matched a key with a line of `203.0.113.7` from 10:00 to 11:00, D1 moves its `last` to 12:00 and D2 to 13:00 and adds a line of `198.51.100.24`, D2 matches and then D1
- **THEN** the file of D1 holds the key once, with one line of the first address from 10:00 to 13:00 and that of the other

#### Scenario: Two devices with a new line of one day

- **WHEN** D1 and D2 matched a key without a line, D1 adds one of `203.0.113.7` from 10:00 to 12:00, D2 one of that address and day from 09:00 to 11:00, one of that address and the day before, and one of that address and day for another key, D2 matches and then D1
- **THEN** the file of D1 holds the key once with three lines, and the one of that key and day goes from 09:00 to 12:00

#### Scenario: Two times of one key

- **WHEN** D1 and D2 matched a key with one key in `keysSeen`, D1 writes 10:00 and D2 11:00 as its `readAt`, D1 writes 09:30 and D2 09:00 as its `askedAt`, D2 matches and then D1
- **THEN** the file of D1 holds that key once in `keysSeen`, with 11:00 as `readAt` and 09:30 as `askedAt`

#### Scenario: A note on one device and a use on another

- **WHEN** D1 and D2 matched a key with a line, D2 changes its note and matches, D1 adds a line, and D1 matches
- **THEN** the file of D1 holds the key once, with the note of D2 and both lines

#### Scenario: A new value on one device and a use on another

- **WHEN** D1 and D2 matched a key with one key in `keysSeen`, D2 gives it another value, reads the new key and matches, D1 adds a line of the key before, and D1 matches
- **THEN** the file of D1 holds the key once, with the value of D2, with both keys in `keysSeen`, that of before with the `replacedAt` of D2, and with the line of D1

#### Scenario: The value before on one device and a reading on another

- **WHEN** D1 and D2 matched a key with a key in `keysSeen` that has `replacedAt`, D1 gives it the value of that key again, D2 writes a later `readAt` and matches, and D1 matches
- **THEN** the file of D1 holds the key once, with the value of D1, and that key in `keysSeen` has the `readAt` of D2 and no `replacedAt`
