## MODIFIED Requirements

### Requirement: The icon of a locked vault offers a login of another device on a Mac with connected commands

While the vault is locked and the host answers `asking-device-status` for the first account or for a further one with `installed` true and a `device`, the icon SHALL have the title and the label `vault: 눌러서 다른 기기의 계정으로 채우기`. For other answers of the host, and for none, it SHALL have the title and the label `vault: 눌러서 잠금 해제`, and a press SHALL open the popup and ask no device.

#### Scenario: A connected Mac

- **WHEN** the page is opened on M
- **THEN** the title and the label of the icon are `vault: 눌러서 다른 기기의 계정으로 채우기`

#### Scenario: A computer without connected commands

- **WHEN** the vault is locked, the host answers `installed` false, in a second run `device` null, and in a third nothing, and the person presses the icon
- **THEN** each time the title and the label of the icon were `vault: 눌러서 잠금 해제`, the popup is open, and the host got no `login-ask`

#### Scenario: An open vault

- **WHEN** the vault of the extension on M is open and holds a login that fits the page, and the person presses the icon
- **THEN** the icon had the title `vault: 눌러서 채우기`, the form is filled from that vault, and the host got no `login-ask`

#### Scenario: A Mac that is connected to a further account alone

- **WHEN** the vault is locked, the host answers for the first account and for one further account with `device` null and for another further one with a `device`, and the person presses the icon
- **THEN** the title and the label of the icon were `vault: 눌러서 다른 기기의 계정으로 채우기`, and the host got one `login-ask`

#### Scenario: Further accounts without connected commands

- **WHEN** the vault is locked, the host answers for the first account and for each further one with `device` null, and in another run does not know the message for the list of further files
- **THEN** each time the title and the label of the icon are `vault: 눌러서 잠금 해제`

### Requirement: The popup opens where a run would ask at the Mac

When an asking ends with `not-connected`, `server-not-reached`, `unknown-type` or `bad-request`, or with `device-cannot-give` while the commands are not connected to the first account, the extension SHALL also open the popup, as at a press of the icon of a locked vault without connected commands. For every other end of an asking it SHALL not open it.

#### Scenario: A server that cannot be reached

- **WHEN** M has no network, and the person presses the icon
- **THEN** the popup of the locked vault opens, and the box shows `승인을 청할 서버에 연결하지 못했어요. 금고를 잠금 해제해 채워 주세요`

#### Scenario: The other ends that open it

- **WHEN** askings end with `not-connected`, `unknown-type` and `bad-request`
- **THEN** each time the popup of the locked vault opens, and the box shows the text of that end

#### Scenario: Every other end

- **WHEN** askings end for each reason of the requirement "An asking that ended says why" but `not-connected` and `server-not-reached`, and one because its host is ended by a signal
- **THEN** no popup opens on M

#### Scenario: A further account alone that has no login

- **WHEN** M is connected to a further account alone, and the asking ends with `device-cannot-give`
- **THEN** the popup of the locked vault opens, and the box shows `답한 기기의 금고에 이 사이트의 계정이 없어요`

### Requirement: A Mac that is no longer connected gives no held login

An asking on a Mac that holds no connection SHALL end with `not-connected`, also when the process holds a login for its page. The process SHALL keep with a held login the asking device that asked for it, and SHALL give the login, whichever program asks for it, only while a connection that the Mac holds is that of this asking device. At the next request that it gets, the process SHALL drop a held login whose asking device the Mac no longer holds.

#### Scenario: A connection that was taken away

- **WHEN** a login is held, the page of the account has M forget its connection, and `vault part login ask` gets the page of that login
- **THEN** it ends with `not-connected`, and its output holds no user name

#### Scenario: A Mac that was connected again

- **WHEN** a login is held, the connection of M is taken away, another person connects the commands of M to their account within the minutes, and the icon is pressed on a page of the origin of that login
- **THEN** no field is filled from the held login, and an approval of the new asking device waits

#### Scenario: A program that asks the process itself after the end

- **WHEN** a login is held, the connection of M is taken away, a program other than `vault part login ask` asks the process for the login of that origin, and in another run whether the keys are open, the file of the connection is put back with the bytes that it had, and the program then asks for the login of that origin
- **THEN** each answer to a request for the login says that no login is held, and none holds the user name or the password

#### Scenario: The logins of two accounts

- **WHEN** M is connected to the first account and to a further one, each gave a login for a page of its own, the connection of the further one is taken away, and the icon is pressed on both pages
- **THEN** the page of the login of the first account is filled without an approval, and for the other one an approval of the first account waits

## ADDED Requirements

### Requirement: An asking goes from one account of the Mac to the next

An asking SHALL ask the accounts to which the commands are connected one after another, each with its asking device at its server: the first account, and then the further ones in the order of their identifiers in hexadecimal. It SHALL ask the next one only after an answer that holds `notGiven` with `no-login`, and SHALL end with `device-cannot-give` when each of them gave that answer. For every other end of a question it SHALL ask no other account.

In the scenarios of this requirement and of those that follow it M is connected to a further account too, whose address is `name@home.example`, and D3 is a connected device of that account with an open vault.

#### Scenario: A login of the further account

- **WHEN** the two accounts are at two servers, the vault of D3 alone holds a login that fits the page, the person presses the icon, `이유 보내기` on D2 and then `승인` on D3
- **THEN** the form is filled, and each server got one approval, of the asking device of its account alone, that of the further account after the answer of D2

#### Scenario: Two further accounts

- **WHEN** M is connected to one more further account, whose identifier comes before that of the other, and the person presses the icon and, at each approval, `이유 보내기`
- **THEN** the approvals were added at the first account, at the one with the lower identifier and at the other, in that order

#### Scenario: A question that got no answer of a device

- **WHEN** the server of the first account cannot be reached, and in another run does not recognize its asking device, and the person presses the icon
- **THEN** the first asking ends with `server-not-reached` and the other with `not-connected`, and the server of the further account got no request

#### Scenario: A site that no account has

- **WHEN** neither vault holds a login that fits the page, and the person presses the icon and `이유 보내기` on D2 and on D3
- **THEN** the asking ends with `device-cannot-give` after the second answer

#### Scenario: A refusal

- **WHEN** the person presses the icon and then `거절` on D2
- **THEN** the asking ends with `device-refused`, and no approval of the further account was added

### Requirement: An asking asks first the account that gave a login for the origin the last time

By the newest line of a login in the record file with the origin and `device` as `by`, the asking SHALL ask the account of that line before the others: the further account that the line names, of two with that address the one with the lower identifier, and the first account when the line names none. When the commands are no longer connected to that further account, it SHALL ask as if there were no such line.

#### Scenario: The second time

- **WHEN** the further account gave a login for the origin, `vault key lock` is run, and the person presses the icon on a page of that origin again
- **THEN** an approval of the further account waits, and the server got none of the first account

#### Scenario: A login that was held

- **WHEN** the further account gave a login for the origin, it was given again while it was held, `vault key lock` is run, and the person presses the icon on a page of that origin again
- **THEN** an approval of the further account waits, and the server got none of the first account

#### Scenario: The account that gave it last

- **WHEN** the further account gave a login for the origin and later the first account did, `vault key lock` is run, and the person presses the icon, and in another run the further account alone gave one for another origin
- **THEN** each time an approval of the first account waits

#### Scenario: An account that is no longer connected

- **WHEN** the further account gave a login for the origin, M then forgot the connection of that account, and the person presses the icon
- **THEN** an approval of the first account waits

### Requirement: An asking keeps its turn from one account to the next

An asking SHALL keep its turn from its first question to an account to its last.

#### Scenario: A run between two questions

- **WHEN** an asking waits for the first account, a run of `first` is started, and the person presses `이유 보내기` on D2
- **THEN** the approval of the asking at the further account is added before that of the run

### Requirement: The line of a login names the further account that gave it

The line of the record file for a login that a device of a further account gave SHALL have the field `account` with the address of the person. Each other line of a login SHALL have no such field.

#### Scenario: A login of each account

- **WHEN** D2 gives a login for one page and D3 one for another, and the login of the second page is given again while it is held
- **THEN** the line of the second page with `device` holds the `account` `name@home.example`, and neither that of the first page nor that with `held` holds the field
