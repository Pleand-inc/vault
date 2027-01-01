## MODIFIED Requirements

### Requirement: The extension gives no value of a key

No screen of the extension has a control that shows the value of a key or that copies it. The edit screen of a key changes neither its address nor its username: the address is saved as it was written, with its path, and the username, which is the access key id of a key that signs, is shown and not changed. The value of a key leaves the extension only inside the ciphertexts of an entry that is matched or sent to another device, inside the answer of `승인` to an approval, and inside the copy of a key that a person allowed to a Mac. The last two are sealed for an asking device whose seal holds and for no other.

#### Scenario: The answer to an approval

- **WHEN** a person presses `승인` at an approval of a key, and each request and each message to the host that the extension sends for it is read
- **THEN** the value of the key is in none of them in clear, in base64 or in base64url, and the answer opens with the private key of that asking device alone

#### Scenario: An asking device whose seal does not hold

- **WHEN** an approval of a key that the vault holds waits, whose asking device has a seal of another key, and a person opens the popup and presses what it offers there
- **THEN** no request and no message to the host of the extension holds an answer to that approval

#### Scenario: A key that is matched and sent to another device

- **WHEN** a key is matched with the account and sent to a paired device, and each request and each message to the host that the extension sends for the two is read
- **THEN** the value of the key is in none of them in clear, in base64 or in base64url

#### Scenario: The card of an approval

- **WHEN** a person opens the popup while an approval of a key that the vault holds waits, and presses `승인`
- **THEN** the card holds the value of the key neither before nor after the press, and no control that shows it or that copies it

#### Scenario: The screens of a key

- **WHEN** a person opens the list and the edit screen of an entry with `kind: key`
- **THEN** neither screen holds a control that shows the saved value or that copies it

#### Scenario: The access key id on the edit screen

- **WHEN** a person opens the edit screen of a key with the scheme `sigv4` and an access key id
- **THEN** the screen shows that access key id

#### Scenario: A key is saved from the edit screen

- **WHEN** a person saves the edit screen of a key with the scheme `sigv4`, the address `https://example.r2.cloudflarestorage.com/records/` and an access key id, after typing another username
- **THEN** the saved entry has that address with its path, and the access key id that it had

#### Scenario: The copy for a Mac

- **WHEN** a person allows a key to a Mac on the page of the account, and each request and each message to the host that the extension sends for it is read
- **THEN** the value of the key is in none of them in clear, in base64 or in base64url, and the copy opens with the private key of that asking device alone

#### Scenario: A Mac whose seal does not hold

- **WHEN** a person ticks a key in the step of a Mac, the server lists that Mac with another encryption key from then on, and the person presses `저장` and confirms
- **THEN** no request and no message to the host of the extension holds a copy of the key
