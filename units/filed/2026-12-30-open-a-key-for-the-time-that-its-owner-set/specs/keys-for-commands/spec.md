## MODIFIED Requirements

### Requirement: The process that holds the keys answers eight requests alone

The process that holds the keys open answers a program that speaks to it eight requests: to open the keys, to take the keys that another device gave, to give a run its address and its token, to end that run with a status, to say whether the keys are open and when the window ends, with the end of the asked keys when a code opened them and with the end of each key that a device gave, to take a login that another device gave an asking device for an origin, to give the login that it holds for an origin, and to close. It takes the request to end a run on the connection alone on which it gave the run its address, and answers whether the end was recorded. It takes keys that another device gave only when each is of the form in which an entry of the vault is a key, and its minutes are a whole number from 1 to 5,256,000, which is 3650 days, for an asked key too; else it refuses the request and holds none of its keys. With the request for the address of a run a program can hand it keys that another device gave for that run alone; it gives the run its address with them when each is of that form, refuses the request when one is not, and holds them for no other run. It takes a login only when the login fits the origin, in the sense of the spec `logins-that-ask-another-device`, and its minutes are a whole number within the range of `loginMinutes`; else it refuses the request and holds nothing of it. For each login that it gives, whichever program asked for it, it writes the line that the same spec describes into the record file before it answers. It answers every other request that it does not know it.

#### Scenario: The three requests

- **WHEN** a program asks the process to open the keys, then for the address and the token of a run of an open key, then to close
- **THEN** the first answer says that the keys are open, the second holds an address and a token, and after the third the process has ended

#### Scenario: The request for the state

- **WHEN** a program asks the process whether the keys are open, once while they are and once after the window ended
- **THEN** the first answer says that they are open and holds the end of the window, the second says that they are closed, and neither made the process ask for presence

#### Scenario: The state of keys that a code opened

- **WHEN** `vault part hold` opened the keys of a vault that holds an asked key at 09:00, with no `keyMinutes` and no `askedMinutes` in the settings file, and a program asks the process at 09:10 whether the keys are open
- **THEN** the answer holds 17:00 as the end of the window and 09:15 as the end of the asked keys

#### Scenario: The request to end a run

- **WHEN** a program was given the address of a run, and tells the status 7 on the same connection
- **THEN** the answer says that the end was recorded, the line of the end holds 7, and the address of the run accepts no connection after it

#### Scenario: An end that another connection tells

- **WHEN** a program was given the address of a run, and tells the status 7 on another connection
- **THEN** the process answers that it does not know the request, the record file holds no line of an end of that run, and the address of the run still accepts a connection

#### Scenario: An end that cannot be recorded

- **WHEN** a program was given the address of a run, the record file is made one that cannot be written, and the program tells the status 7 on the same connection
- **THEN** the answer says that the end was not recorded

#### Scenario: The request to take keys

- **WHEN** a program hands the process that holds no key open the key `first` as one that a device gave, then asks for the address and the token of a run of `first`, and for the state
- **THEN** the first answer says that the key is open, the second holds an address and a token, the third holds the end of `first`, none of them holds its value, and no presence was asked

#### Scenario: Keys that the process does not take

- **WHEN** a program hands the process `first` with an address that starts with `http://`, with a scheme that is not one of the four, with the environment `Production`, with the levels `maker` and `high`, with 5,256,001 minutes and with 1.5 minutes, an asked key with 5,256,001 minutes, and in one request `second`, which fits, with `first` with 0 minutes
- **THEN** each request is refused, those with a level as ones that the process does not know, and after them neither `first`, nor the asked key, nor `second` is open

#### Scenario: The longest minutes of a key of a device

- **WHEN** a program hands the process `first` and an asked key, each with 5,256,000 minutes, and asks for the state
- **THEN** the first answer says that the keys are open, and the state holds for each an end 3650 days later

#### Scenario: Keys for one run alone

- **WHEN** a program asks the process, which holds no open key, for the address of a run of `first` and hands it `first` with the request, in a second run `first` with an address that starts with `http://`, and another program asks after it for the address of a run of `first` without a key
- **THEN** the first request is answered with an address and a token, that of the second run is refused, the other program gets no address each time, and no presence was asked

#### Scenario: The requests to take and to give a login

- **WHEN** a program on a connected Mac hands the process a login with the address `https://shop.example.com`, which a device gave the asking device of that Mac, for the origin `https://www.shop.example.com` with 15 minutes, then asks for the login of that origin, as a second program does after it, and then for that of `https://shop.example.com`
- **THEN** the first answer says that the login is held and holds neither its user name nor its password, the second and the third hold both, the fourth says that no login is held, no presence was asked, and the record file holds two more lines, one for each time that the login was given

#### Scenario: A login that cannot be recorded

- **WHEN** the process holds a login for an origin, the record file is made one that cannot be written, and a program asks for the login of that origin
- **THEN** the answer holds neither its user name nor its password

#### Scenario: Logins that the process does not take

- **WHEN** a program hands the process, for the origin `https://shop.example.com`, a login with the address `https://bank.example.com`, one that fits with 0 minutes, one that fits with 1.5 minutes, and one that fits with 481 minutes
- **THEN** each request is refused, and no login is held for that origin

#### Scenario: A request that the process does not know

- **WHEN** a program sends the process a request other than the eight
- **THEN** the process answers that it does not know the request

### Requirement: The type of a key is one of six, of which four are important

The `type` of a key SHALL be one of these words. Which of them are important SHALL be said by this table for the process that holds the keys and for `vault`, and for the extension by the settings that the device follows for the owner of the key, as the spec `settings-of-the-keys` says, whose starting settings are those of the table.

| Word | Name | Important |
| --- | --- | --- |
| `service-management` | `서비스 관리` | yes |
| `sending-and-malls` | `발송과 쇼핑몰` | yes |
| `customer-data` | `고객 데이터` | yes |
| `server-secrets` | `서버 비밀값` | yes |
| `usage-fees` | `사용료` | no |
| `team-internal` | `팀 내부` | no |

A `type` that is none of the six words SHALL count as none, and is not important.

#### Scenario: The four important types

- **WHEN** the keys are open, and a run is started of each of four keys without an environment, a `level` and a `confirmation`, one with each of the types `service-management`, `sending-and-malls`, `customer-data` and `server-secrets`
- **THEN** presence is asked for each key before its command is started

#### Scenario: The two types that are not important

- **WHEN** the keys are open, and a run is started of each of two keys without an environment, a `level` and a `confirmation`, one with the type `usage-fees` and one with `team-internal`
- **THEN** each command is started, and no presence is asked

#### Scenario: Settings that count in the extension alone

- **WHEN** a connected device follows settings of its person in which `usage-fees` is an important type and `service-management` is none, the keys are open on a Mac by a presence there, and runs are started of two keys without an environment, a `level` and a `confirmation`, one with the type `service-management` and one with `usage-fees`
- **THEN** presence is asked for the first before its command is started, and none for the second

#### Scenario: Settings of two owners in the extension

- **WHEN** a connected device follows settings of its person in which `usage-fees` is an important type and `service-management` is none, and for a company whose entries it shares the starting settings, and a person opens the edit screens of four keys without an environment, one of the person and one of the company with each of the two types
- **THEN** the first choice of `쓸 때 확인` reads `종류대로 (중요한 키)` at the key of the person with `usage-fees` and at that of the company with `service-management`, and `종류대로 (보통 키)` at the two others

#### Scenario: A type of another form

- **WHEN** the keys are open, and a run is started of each of four keys without an environment, a `level` and a `confirmation`, one with the type `Service-Management`, one with `none`, one with an empty one and one with the number 7
- **THEN** each command is started, and no presence is asked

### Requirement: The process and the extension decide by one file of cases whether a key is asked for

The file `test-vectors/asked-keys.json` SHALL hold cases. A case SHALL give what an entry that is otherwise of the form of a key holds as `environment`, `level`, `type` and `confirmation`, and say whether the entry is an asked key, a key that is not asked, or no key to a run and an approval. What it says SHALL be what the requirements "A key is an entry of the vault with a kind, an address and a scheme" and "A key is an asked key by its own choice, its level or its type" give for that entry with the important types of the starting settings of the spec `settings-of-the-keys`. The tests of the code that the process that holds the keys decides with and those of the extension SHALL each read every case from that file, and fail when their side decides one otherwise than it says.

#### Scenario: What the cases cover

- **WHEN** the file is read
- **THEN** it holds a case for each of the six types without an environment, which says of the four important ones that the entry is an asked key and of the two others that it is a key that is not asked, for an important type of `production`, an asked key, and of another environment, a key that is not asked, for each of the two words of `confirmation` against a `level` and against a type that say the other, for the `level` `asked` beside a type that is not important, an asked key, for an entry with none of the four, a key that is not asked, for a `type` and a `confirmation` that are no word of theirs and that are no text, and for the `level` `maker`, a `level` that is no word of its own and an `environment` that is not of its form, such as `Production`, each of which is no key

#### Scenario: One side that decides otherwise

- **WHEN** the word that is read first is changed from `confirmation` to `level`, or one type is made important that is not, or an entry with the `level` `maker` is taken as a key, each in the process, and in a second run in the extension
- **THEN** a test of that side fails each time

#### Scenario: A case that no side decides so

- **WHEN** a case is added to the file that says of an entry with `type: usage-fees` and none of the other three that it is an asked key, and the tests of the two sides are run with no test changed
- **THEN** a test of the process and one of the extension fail

### Requirement: The choice `종류대로` says what the type gives the key

The first choice of the list `쓸 때 확인` SHALL read `종류대로 (중요한 키)` when the type at which the list `종류` stands on the screen is important and the key has the environment `production` or none, and `종류대로 (보통 키)` otherwise, at `없음` too. The type is important when it is so by the settings that the device follows, without a request to the server, for the owner at which the choice `보관할 곳` stands, and for the person where the screen has no such choice. The `level` and the `confirmation` of the key SHALL not count for it. When the person changes `종류` or `보관할 곳`, the words SHALL follow at once, before a save, and the list `쓸 때 확인` SHALL stay at the choice at which it stood.

#### Scenario: An important type of `production` and of no environment

- **WHEN** a person opens the edit screens of a key of `production` and of a key without an environment, each with `type: customer-data`
- **THEN** the first choice reads `종류대로 (중요한 키)` each time

#### Scenario: An important type of another environment

- **WHEN** a person opens the edit screen of a key of `staging` with `type: customer-data`
- **THEN** the first choice reads `종류대로 (보통 키)`

#### Scenario: A type that is not important

- **WHEN** a person opens the edit screen of a key of `production` with `type: usage-fees`
- **THEN** the first choice reads `종류대로 (보통 키)`

#### Scenario: No type

- **WHEN** a person opens the edit screen of a key of `production` with `level: asked` and without a `type`
- **THEN** the first choice reads `종류대로 (보통 키)`, and the list stands at `중요한 키`

#### Scenario: A choice of the key against its type

- **WHEN** a person opens the edit screens of two keys of `production`, one with `type: customer-data` and `confirmation: usual`, and one with `type: usage-fees` and `confirmation: important`
- **THEN** the first choice reads `종류대로 (중요한 키)` at the first, whose list stands at `보통 키`, and `종류대로 (보통 키)` at the second, whose list stands at `중요한 키`

#### Scenario: Another type on the open screen

- **WHEN** a person opens the edit screen of a key without an environment, a `type`, a `level` and a `confirmation`, picks `서비스 관리` in `종류`, then `사용료`, and presses `취소`
- **THEN** the list `쓸 때 확인` stands at `종류대로 (보통 키)`, after the first pick at `종류대로 (중요한 키)` and after the second at `종류대로 (보통 키)`, and the entry is as it was

#### Scenario: Settings that the device follows

- **WHEN** the device follows settings of the person in which `usage-fees` is an important type and `customer-data` is none, and a person opens the edit screens of two keys of `production`, one with `type: usage-fees` and one with `type: customer-data`
- **THEN** the first choice reads `종류대로 (중요한 키)` at the first and `종류대로 (보통 키)` at the second, and no request went to the server

#### Scenario: Another owner on the open screen

- **WHEN** the device shares the entries of a company for which `usage-fees` is an important type, which it is not for the person, and a person opens the edit screen of a key of the person of `production` with `type: usage-fees`, chooses the company in `보관할 곳`, and then `개인`
- **THEN** the first choice reads `종류대로 (보통 키)`, after the first choice of a place `종류대로 (중요한 키)`, and after the second `종류대로 (보통 키)`, and the list `쓸 때 확인` stayed at the choice at which it stood

