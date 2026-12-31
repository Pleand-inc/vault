## MODIFIED Requirements

### Requirement: Nothing of a question is kept in a storage

The extension SHALL keep nothing of a question, neither its bytes nor what it opens to, and not the name of the asking device of a card, in one of its storages. It SHALL hold the opened questions in memory alone, and only while the vault is open. Of the approvals it SHALL keep in a storage only how many wait at each account, without the address of the account, and only until the vault locks.

#### Scenario: The storages while an approval waits and after a lock

- **WHEN** A asks for `absent` for the program `claude`, the popup of D2 is opened, each storage of the extension is read, the vault of D2 locks, and each storage is read again
- **THEN** none held `absent`, `claude` or `작업실 맥`, in clear, in base64 or in base64url, or the bytes of the question, and D2 shows none of the three until its vault is open again

#### Scenario: What is kept of the approvals of two accounts

- **WHEN** an approval of A waits and two of an asking device of a further account `name@home.example`, the icon of D2 shows 3, the storage of the session is read, the vault locks, and it is read again
- **THEN** it held 1 and 2 as the numbers of the two accounts, and neither `name@home.example` nor the identifier of an approval or of an asking device, and after the lock no number of an account

#### Scenario: An unlock while the server is away

- **WHEN** the popup of D2 showed a card for `first`, the vault of D2 locks, the server answers no more, the vault is opened again, and the popup is opened
- **THEN** the popup shows no card
