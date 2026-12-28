## Purpose

States how a person connects the commands of a Mac to their account from the page of the account, which keys the Mac makes for it, what the extension and the Mac hand each other, what the Mac keeps and when it forgets it, and how the page lists the connected Macs and ends one.

An asking device is the identity under which the commands of one Mac ask the devices of a person: an id that the server gave it and two key pairs. It is no device of the account: it holds no key of the account and reads no entry. The key of the questions of an asking device is the one symmetric key that it shares with the devices of the account. The connection of the commands is what `vault` keeps on the Mac of an asking device: the address of the server, the person, the id, the handles of the two private keys and the wrapped key of the questions. A connected Mac is one that holds such a connection.

The host does an act on the connection by starting the file of `vault` itself once more, with the words `part asking-device` that the spec `keys-for-commands` gives.

The server is the one that `docs/requests-of-the-server.md` describes. The server ends the asking devices that a device added when that device ends. The account, the key of the account, the key of the descriptions, a connected device and the page of the account are those of the spec `account-of-a-device`. The host and its messages are those of the spec `host-of-the-extension`, and the settings file and the presence of a person those of the spec `keys-for-commands`.

In the scenarios D1 and D2 are connected devices of one person. D1 is the extension on the Mac M. M is a connected Mac whose asking device is A, and D1 added A, unless a scenario says otherwise.

## MODIFIED Requirements

### Requirement: The host says whether the commands of the Mac can be connected

For `asking-device-status` the host SHALL give `installed` true when `vault-key-presence`, which makes the keys of a connection, is in the folder that holds the file of `vault` itself, and false in every other case and on Windows. With `installed` true it SHALL give `server`, `person` and `device` as the connection that the Mac holds has them, or null for each without a connection, and with `installed` false null for each.

#### Scenario: A Mac that is connected and one that is not

- **WHEN** the host gets `asking-device-status` on M, and on a Mac where `scripts/install.sh` installed `vault` and `vault-key-presence` and that holds no connection of the commands
- **THEN** the answers have `installed` true, the first the address of the server, the person and the id of A, and the second null for each of the three

#### Scenario: A computer whose commands cannot be connected

- **WHEN** the host gets `asking-device-status` on Windows, on a Mac without `vault-key-presence` beside `vault`, as one that a release was installed on, and on one that has a `vault-key-presence` in a folder of `PATH` alone
- **THEN** each answer has `installed` false and `device` null

#### Scenario: A connected Mac that lost its `vault-key-presence`

- **WHEN** `vault-key-presence` is taken from beside `vault` on M, whose file of the connection stays, and the host gets `asking-device-status`
- **THEN** the answer has `installed` false, and null for `server`, `person` and `device`

#### Scenario: A `vault` that is started through a link

- **WHEN** the host is started through a link in a folder that holds no `vault-key-presence`, and in another run through a link beside a `vault-key-presence` to a `vault` whose own folder holds none
- **THEN** the first answer to `asking-device-status` has `installed` true, and the second false

### Requirement: The private keys of an asking device stay in the Secure Enclave of its Mac

`vault-key-presence` beside `vault` SHALL make the two private keys in the Secure Enclave, and nothing SHALL hold more of them than a handle that this Secure Enclave made.

#### Scenario: What the Mac keeps

- **WHEN** M was connected, and each file that `vault` and `vault-key-presence` wrote, each output of the two, each message between the extension and the host, and each item that the two put into the keychain is read
- **THEN** none holds a private key that makes a signature of A or opens the wrapped key of the questions without the Secure Enclave of M

#### Scenario: The two handles

- **WHEN** M was connected, and the two handles of its connection are opened on M as keys of the Secure Enclave
- **THEN** each opens, and their public keys are `encryptionPublicKey` and `signaturePublicKey` of A

#### Scenario: The program that makes the keys

- **WHEN** a program of the test that gives two known public keys stands as `vault-key-presence` beside `vault`, another one that gives two others stands in a folder of `PATH`, and the host gets `asking-device-keys`
- **THEN** the answer holds the public keys of the first

### Requirement: The keys of an asking device are made and used without a presence

The making of the two keys, a signature with the one and an agreement with the other SHALL ask for no presence.

#### Scenario: Keys that a program of Chrome makes and uses

- **WHEN** a person presses `이 Mac의 명령 연결하기` in Chrome, whose host then starts `vault` once more and through it `vault-key-presence`, and a program that this host started has `vault-key-presence` sign a text with the key for signatures
- **THEN** the two keys are made, the wrapped key of the questions is opened with the one for encryption, the signature holds under the public key of the other, and no presence was asked

### Requirement: The host keeps the connection that the extension gives

For `asking-device-connect` with `server`, `person`, `device` and `questionKey` the host SHALL keep them with the handles of the key pairs that wait, in the place of the connection that the Mac held, and answer `ok` true.

#### Scenario: A first connection and a second one

- **WHEN** the host on a Mac without a connection of the commands gets `asking-device-keys` and `asking-device-connect`, and then both again with another `server`, `person` and `device`
- **THEN** both answers of `asking-device-connect` have `ok` true, `asking-device-status` gives the first `server`, `person` and `device` after the first and the second of each after the second, and with the handles that the Mac keeps then its wrapped key opens and a signature holds under the second `signaturePublicKey`

### Requirement: The connection of the commands is read by its owner alone

`vault` SHALL keep the connection, and the handles of the key pairs that wait for one, each in a file of its own in the folder of the settings file, with the mode 0600. The file of the connection SHALL be `vault-key-connection.json`.

#### Scenario: The file of a connection

- **WHEN** M was connected
- **THEN** the file stands in the folder of the settings file and has the mode 0600 and the owner who runs Chrome, and the settings file has the bytes that it had

#### Scenario: The file of the keys that wait

- **WHEN** the host got `asking-device-keys` on a Mac without a connection of the commands, and in another run on M, and no `asking-device-connect` followed yet
- **THEN** each time each file that holds a handle of the two new keys stands in the folder of the settings file and has the mode 0600 and the owner who runs Chrome, and on M the file of the connection has the bytes that it had

#### Scenario: A connection that an earlier install kept

- **WHEN** the folder of the settings file holds the file `vault-key-connection.json` as the `vault-key` of an earlier install wrote it, with the fields `server`, `person`, `device`, `questionKey` and `keys`, and the host gets `asking-device-status`
- **THEN** the answer has `installed` true and the `server`, the `person` and the `device` of that file

### Requirement: No argument, no variable and no file on the way carries a value of the connection

Between the host, the `vault` that it starts and `vault-key-presence`, a value of the connection and a handle of a key SHALL go to a program that is started over its standard input alone, and come from it over its standard output alone.

#### Scenario: What the started programs are given

- **WHEN** the host gets `asking-device-keys`, `asking-device-connect`, `login-ask`, whose login is given, and `asking-device-forget`, and starts `vault` once more for each, which starts `vault-key-presence` for the keys, for the wrapped key and for each signature
- **THEN** no argument, no variable and no standard error of one of these programs holds the address of the server, the person, the device, the wrapped key or a handle, and no file holds one of them at any time but those that `vault` keeps, and what it writes in their folder to put them in place

### Requirement: The Mac forgets its connection when the extension says that it ended

For `asking-device-forget` with `device` the host SHALL remove the connection that the Mac holds, with its handles and its wrapped key, when that `device` is its asking device, and leave it as it is when it is another one. It SHALL answer `ok` true in both cases, and also when the Mac holds no connection.

#### Scenario: The connection that is named and another one

- **WHEN** the host on M gets `asking-device-forget` with the id of another asking device, then with that of A, and then with that of A once more
- **THEN** each answer has `ok` true, the file of the connection has the bytes that it had after the first and is gone after the second, and `asking-device-status` then gives `installed` true and null for `device`

### Requirement: The key of the questions stands in clear nowhere on the Mac

Nothing that `vault` prints or writes into a file SHALL hold the key of the questions, and `vault-key-presence` SHALL write no file. The extension SHALL make the key from the key of the account whenever it needs it, and keep it in none of its storages.

#### Scenario: The files and the output of a connection

- **WHEN** a person connects the commands of M, and in another run the host gets a `questionKey` that opens and a `person` that is no UUID, and each file and each output of `vault` is read
- **THEN** none holds the 32 bytes of the key of the questions, or a part of 8 characters or more of it in base64, base64url or hexadecimal

#### Scenario: The key at each use

- **WHEN** a person connects the commands of M, the extension of D1 then opens the question of an approval of A twice, and each derivation from the key of the account is counted
- **THEN** the key of the questions was derived once for the connection and once more for each of the two openings

#### Scenario: The storages of the extension and the files of `vault-key-presence`

- **WHEN** a person connects the commands of M, and each storage of the extension of D1 is read, and each file that `vault-key-presence` opened for writing is listed
- **THEN** no storage holds the key of the questions in base64, base64url or hexadecimal, or as bytes, and the list is empty
