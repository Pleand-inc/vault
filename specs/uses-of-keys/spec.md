# uses-of-keys

## Purpose

States how the extension learns when and from where a key was used, what it keeps of that, what the popup shows of it, and when a person is told to change a key or to delete the one before.

A service of uses is a service that tells when each of its keys was last used. The extension knows one by a module of its build. The repository holds one, `neon`, with the host `console.neon.tech` and its programming interface at `https://console.neon.tech/api/v2`. It tells of a key when the key is no maker, its scheme is not `sigv4`, and the host of its address is `console.neon.tech`.

A key, a maker and the scheme of a key are those of the spec `keys-for-commands`. A key is in use when it has no field `movedTo` that names another entry of the file. The place of an entry is the company that its field `company` names, or the person. A maker of a key is here a maker in use that is in the place of the key and whose address has the host `console.neon.tech`.

At Neon a key belongs to a person, or to an organization and there to all of its projects or to one. `GET /auth` with a key tells its account and its number. `GET /api_keys` with a key of a person lists the keys of that person, `GET /organizations/<organization>/api_keys` those of an organization, and `GET /users/me/organizations` names the organizations of a person. An item of a list has the number of the key, its name, `created_at`, `last_used_at` and `last_used_from_addr`. The identifier of a key is its number, with the organization and `/` before it for a key of an organization.

A key of the vault holds these fields, each only where something was read. A time has the form of `createdAt`.

| Field | What it holds |
| --- | --- |
| `keysSeen` | a list of the keys at the service whose values the entry had, each with `service`, `id`, `name`, its name at the service, `madeAt`, the time at which it was made there, `digest`, the SHA-256 of its value in base64url, `askedAt`, the time at which the extension asked the service about that value, `readAt`, the time of a reading that told when the key was last used, and, for one that is not the present key, `replacedAt`, the time at which the entry got another value |
| `uses` | the record, a list of lines, each with `key`, the identifier, `name`, the name of the key at the service, `from`, the address of the use, `day`, the day of the use on the device that read it, as `2026-12-26`, and `first` and `last`, the times of the first and of the last use that the line stands for |

The present key is the one whose digest is that of the field `password`. A match and a connected device are those of the specs `entries-of-an-account` and `account-of-a-device`, and a company match that of `entries-of-a-company`.

In the scenarios Neon is what the tests serve in its place. U is a person there with the organization `org-one`, which has the project `p-one`, and W a person without an organization. N is a key with the name `neon-chat`, the scheme `bearer`, the address `https://console.neon.tech/` and the value `key-1`, which at Neon is the key `chat-1` of `org-one`, held to `p-one`, with the number 101, made ten days ago. NM is a maker with the name `neon-maker`, the address of N and a key of U as its value. "The alarm comes" says that an hour or more passed since the last reading began and that one runs. Before a scenario the extension read nothing of N, and the vault is open and holds N and NM, where the scenario does not say otherwise. The device has the time zone of Seoul, and it is 26 December 2026, 15:00 there. D1 and D2 are connected devices of one person, whose file holds N and NM.

## Requirements

### Requirement: The extension reads the uses each hour while the vault is open

While the vault is open, the extension SHALL read the uses of each key in use of which Neon tells and which has a maker, whether or not the device is connected with an account. A reading SHALL begin when an hour passed since the last one of the device began, and at the opening of the vault when that hour passed while it was locked. The extension SHALL read none while the vault is locked, and SHALL not begin a reading while another one runs.

#### Scenario: An hour with an open vault

- **WHEN** a server used `key-1` from `203.0.113.7` at 14:50, and an hour passes, on a connected device and on one without an account
- **THEN** N holds the line of that use on each

#### Scenario: A locked vault

- **WHEN** the vault is locked and an hour passes
- **THEN** no request goes to Neon

#### Scenario: The openings of a vault

- **WHEN** a reading began at 09:00, and the vault is open from 09:30 to 09:40 and from 13:00 to 14:30
- **THEN** Neon gets no request at 09:30, and the requests of one reading at 13:00 and of one at 14:00

#### Scenario: Keys of which Neon does not tell

- **WHEN** the vault holds, beside NM, a key with the address `https://api.example.com/`, one with the address of N and the scheme `sigv4`, a login with the address of N, and an entry of N whose `movedTo` names another entry of the file, and the alarm comes
- **THEN** no request goes to Neon

#### Scenario: A key without a maker

- **WHEN** the file holds N and no maker, in another run NM is in a company and N is not, and in a third the one maker has the address `https://api.example.com/`, and the alarm comes
- **THEN** no request goes to Neon

#### Scenario: Two alarms at once

- **WHEN** the alarm comes a second time while Neon has not answered the first request
- **THEN** Neon gets each request of one reading once

### Requirement: A key is looked for in the lists that its makers see

For each place that holds a key to be read, the extension SHALL ask with each maker of that place, and with no other one, for the keys of its person and for those of each organization of that person, each list once for a maker in a reading. A maker that Neon refuses with 401, 403 or 404 SHALL see nothing, and an organization that it refuses so SHALL be passed over.

#### Scenario: Keys of an organization and of a person

- **WHEN** the vault holds N, a key of the whole of `org-one` and a key of U, each used once by a server, and the alarm comes
- **THEN** each of the three holds the line of its use, and Neon was asked once for the list of `org-one` and once for that of U

#### Scenario: A maker that does not see the key

- **WHEN** a maker with a key of W stands before NM in the file, in three other runs one whose requests Neon refuses with 401, with 403 and with 404, and the alarm comes
- **THEN** each time N holds the line of its use

#### Scenario: Two makers of one person

- **WHEN** the vault holds NM and a maker with another key of U, and the alarm comes
- **THEN** N holds one line of its use, and Neon was asked once with each of the two for the list of `org-one`

#### Scenario: A key of the person and one of a company

- **WHEN** the vault holds N and NM, and in a company a key of W and a maker with another key of W, and the alarm comes
- **THEN** both keys hold the line of their use, and N holds none when NM is taken out before

#### Scenario: An organization that is refused

- **WHEN** U has an organization `org-two` before `org-one`, and Neon answers its list with 403, in two other runs with 401 and with 404
- **THEN** each time N holds the line of its use

### Requirement: A value is asked about once, after the lists were read

A list names a key by its number and not by its value, and a question with the value is a use of the key. For a key in use whose value has no `id` in `keysSeen`, the extension SHALL read the lists first, then write the digest of the value with the present time as `askedAt` into the entry, and only then ask Neon with that value for its number. It SHALL take the last use from the lists that it had read before. It SHALL ask about no value that has an `id`. A value that Neon refuses, one without an answer and one whose number no list holds SHALL keep `digest` and `askedAt` alone, and the extension SHALL ask about it again a day after `askedAt` at the earliest. A connected device SHALL ask only after a match in the same reading reached the place of the key.

#### Scenario: The last use before the question

- **WHEN** a server used `key-1` last on 3 November 2026 at 09:00 from `203.0.113.7`, in another run five minutes before the alarm, and the alarm comes for the first time
- **THEN** each time N holds one line, from that address with that time, and `keysSeen` with one key that has the identifier `org-one/101`, the name `chat-1` and the time at which it was made

#### Scenario: Further alarms and a second device

- **WHEN** the alarm came on D1, D1 matches, and the alarm comes on D1 again and on D2
- **THEN** Neon got one request with the value `key-1`, and the file of D2 holds no line of that request

#### Scenario: A server of the account that is away

- **WHEN** the alarm comes on D2 for the first time while its server does not answer, and again after it answers
- **THEN** Neon gets no request with the value `key-1` at the first alarm, and one at the second

#### Scenario: A value without a number

- **WHEN** Neon refuses `key-1`, in another run it tells for it a number that no list holds, in a third its answer comes too late, and the alarm comes each hour for 25 hours
- **THEN** each time Neon got two requests with the value `key-1`, a day apart, and N holds no line

#### Scenario: A lock after the question

- **WHEN** the vault locks after Neon got the request with `key-1` and before it answered, a person opens the vault again, and the alarm comes each hour for 25 hours
- **THEN** N holds the `id` of `chat-1` and no line of a request of the vault

### Requirement: A use that Neon tells becomes a line of the record

For each key of `keysSeen` that a list holds, the extension SHALL write the last use that the list tells into the record: into the line of that key with that address and that day, whose `last` it moves, or as a new line. A use at `last` of a line of the key or before it, and one within ten minutes of an `askedAt` that the entry held when the lists were read, SHALL change nothing. The file SHALL be written only when something of it changes.

#### Scenario: One address on one day

- **WHEN** a server used `key-1` from `203.0.113.7` at 09:12, the alarm comes, the server uses it at 15:40, and the alarm comes
- **THEN** N holds one line, with 09:12 as `first` and 15:40 as `last`

#### Scenario: Another address and another day

- **WHEN** the alarm came after a use from `203.0.113.7`, and then comes after one from `198.51.100.24` on that day, and after one from `203.0.113.7` on the next day
- **THEN** N holds three lines, each with its address and its day

#### Scenario: A day that is another one in UTC

- **WHEN** a server uses `key-1` from one address on 27 December at 08:00 in Seoul and at 10:00, and the alarm comes after each
- **THEN** N holds one line of the day `2026-12-27` for both

#### Scenario: The question of the vault

- **WHEN** the alarm came for the first time at a key that nobody ever used, and comes again an hour later
- **THEN** N holds no line

#### Scenario: A use shortly after the question

- **WHEN** a server uses `key-1` nine minutes after the first alarm, in another run eleven minutes after it, and the alarm comes again
- **THEN** N holds no line in the first run and one in the other

#### Scenario: Two keys from one address

- **WHEN** N got the value of `chat-2`, a server uses `key-1` and then the new value from one address on one day, and the alarm comes
- **THEN** N holds two lines of that address and day, one for each key

#### Scenario: A use that is older than the line

- **WHEN** the line of `203.0.113.7` has 15:40 as its `last`, and a list tells a use from there at 15:10, in another run one from `198.51.100.24` at 15:10
- **THEN** each time N holds that line alone, unchanged

#### Scenario: Nothing new

- **WHEN** a server used `key-1` once, and the alarm comes twice after it
- **THEN** the second leaves the file unwritten

### Requirement: The time of a reading is written once a day

When a list tells the last use of a key of `keysSeen`, the extension SHALL write the time of the reading as `readAt` of that key if it has none or one that is a day old or older.

#### Scenario: Two days

- **WHEN** a server used `key-1` once, and the alarm comes each hour from 09:00 on 1 January to 09:00 on 3 January
- **THEN** `readAt` was written at 09:00 on each of the three days, and at no other time

#### Scenario: A list without the time

- **WHEN** a key has a `readAt` of two days ago, and Neon answers its list with 503, in another run without a last use of the key
- **THEN** each time `readAt` is as before

### Requirement: A reading without an answer changes nothing

An answer that does not come within 30 seconds, one with another status than 200, 401, 403 or 404, and one that does not fit SHALL count as no answer. After a list without an answer the extension SHALL change nothing of a key that no other list holds. An item without a time of its last use that can be read, or without an address, SHALL tell of no use.

#### Scenario: Neon is away

- **WHEN** N has a line, a server used `key-1` since, and Neon answers the list of `org-one` with 503, in another run not at all, and in a third with `{}`
- **THEN** each time the file is as before, and the alarm after the next answer adds the use

#### Scenario: A time that cannot be read

- **WHEN** the item of `chat-1` has `yesterday` as its `last_used_at`, in another run `null`, and in a third it has none
- **THEN** each time N holds no line, and `keysSeen` holds the key

#### Scenario: A use without an address

- **WHEN** the item of `chat-1` has a last use and no `last_used_from_addr`, in another run an empty one
- **THEN** each time N holds no line

#### Scenario: A slow answer

- **WHEN** Neon answers the list of `org-one` after 29 seconds, in another run after 31
- **THEN** N holds the line of its use in the first run, and the file is as before in the other

#### Scenario: A name that would lead to another address

- **WHEN** Neon names an organization `../users/me`, in another run it tells `../101` as the number of a value
- **THEN** no request goes to an address with that text

### Requirement: The extension changes nothing at the service

A reading SHALL send requests with the method `GET` alone, to addresses that begin with `https://console.neon.tech/api/v2/`, that follow no redirect and carry no cookie of the browser. The value of a key SHALL go to `GET /auth` alone, and that of a maker to the two lists and to the one of the organizations alone.

#### Scenario: The requests of a reading

- **WHEN** the alarm comes for the first time, after a new value of N, and 40 days after that, and each request is read
- **THEN** each is a `GET` below that address, those with a value of N ask for `/auth`, those with the value of NM for `/api_keys`, `/users/me/organizations` and `/organizations/org-one/api_keys`, and Neon takes each key that it took before

#### Scenario: A redirect

- **WHEN** Neon answers the list of `org-one` with a redirect to another address, in two other runs the organizations of U and the question with `key-1`
- **THEN** each time that address gets no request, and N holds no line

#### Scenario: A person who is signed in at Neon

- **WHEN** the browser holds a cookie of `console.neon.tech`, and the alarm comes
- **THEN** no request of the reading carries it

### Requirement: The record keeps 90 days and 100 lines

When the extension writes the record, it SHALL take out each line whose `last` is 90 days ago or more, and then the oldest above 100. The newest line of each key of `keysSeen` SHALL stay.

#### Scenario: Old lines

- **WHEN** N holds a line of 89 days ago, one of 90 days ago and one of today, and a new use is written
- **THEN** the line of 90 days ago is gone and the others are there

#### Scenario: Many lines

- **WHEN** N holds 100 lines from the last days, 60 of its key and 40 of the key before, and a use from a new address is written
- **THEN** N holds 100 lines, the new one among them, and not the oldest

#### Scenario: The one line of a key

- **WHEN** the only line of `chat-1` is of 3 November, N got the value of `chat-2` since, and a use of `chat-2` is written on 20 February
- **THEN** the line of `chat-1` is still there

#### Scenario: The one line of a key among many

- **WHEN** N holds 100 lines, the oldest of which is the only one of the key before, and a use from a new address is written
- **THEN** N holds 100 lines, the one of the key before and the new one among them, and not the second oldest

### Requirement: The key of the value before is watched while it is there

When an entry has another value than that of a key of `keysSeen` without a `replacedAt`, the next reading SHALL write `replacedAt` into that key, with `passwordChangedAt` of the entry or, without it, the time of the reading, and SHALL take one without an `id` out of `keysSeen`. The extension SHALL go on reading the uses of each key with a `replacedAt`. Such a key SHALL leave `keysSeen` when the list of its organization was read and does not hold it, and a key of a person when each maker of the place gave the list of its person and none holds it. Its lines SHALL stay in the record. The present key SHALL not leave. A key whose value the entry has again SHALL lose `replacedAt`. A value that the entry got and lost between two readings SHALL not be watched.

#### Scenario: A new value

- **WHEN** the alarm came, a person makes `chat-2` at Neon and gives N its value, a server uses `key-1` two hours later, and the alarm comes
- **THEN** N holds both keys, the one of `key-1` with the time of the new value as `replacedAt`, and a line of the use of `key-1`

#### Scenario: A new value in the terminal

- **WHEN** the alarm came, and `vault key add --vault` gives N the value of `chat-2`
- **THEN** N holds `keysSeen` and `uses` as before, and after the next alarm it holds both keys

#### Scenario: A new value without its time

- **WHEN** the alarm came, N gets another value and has no `passwordChangedAt`, and the alarm comes
- **THEN** the key of `key-1` has the time of that alarm as `replacedAt`

#### Scenario: Two new values between two readings

- **WHEN** the alarm came, N gets the value of `chat-2` and then that of `chat-3`, a server uses all three, and the alarm comes
- **THEN** `keysSeen` holds `chat-1` and `chat-3`, and nothing tells of `chat-2`

#### Scenario: A value before without a number

- **WHEN** Neon refused `key-1`, N gets the value of `chat-2`, and the alarm comes
- **THEN** `keysSeen` holds `chat-2` alone

#### Scenario: The key before is deleted at Neon

- **WHEN** N holds a key with `replacedAt` and lines of it, a person deletes that key at Neon, and the alarm comes, and in another run Neon answers the list with 503, and in a third with 403
- **THEN** in the first run the key is gone from `keysSeen` and its lines are there, and in the others the key is there

#### Scenario: A key of a person that no list holds

- **WHEN** the key before is one of U that was deleted at Neon, the place holds NM and a maker with a key of W, and the alarm comes, and in another run Neon refuses NM
- **THEN** the key is gone from `keysSeen` in the first run, and is there in the other

#### Scenario: The present key is deleted at Neon

- **WHEN** a person deletes `chat-1` at Neon while N holds its value, and the alarm comes
- **THEN** `keysSeen` and `uses` of N are as before

#### Scenario: The value before comes back

- **WHEN** N got the value of `chat-2`, the alarm came, a person gives N `key-1` again, and the alarm comes
- **THEN** the key of `key-1` has no `replacedAt`, and that of `chat-2` has one

### Requirement: A key that is 90 days old is marked

The row of a key SHALL carry `키를 바꿔 주세요` when 90 days or more passed since the key was made, and its edit screen SHALL say how to change it. That time is `madeAt` of the present key, or without it `passwordChangedAt`, or without that `createdAt`. A key without any of the three, and one whose `change` an issuer of the spec `keys-that-the-vault-changes` serves, SHALL carry no such mark.

#### Scenario: Around 90 days

- **WHEN** `chat-1` was made 89 days ago, in another run 90 days ago
- **THEN** the row of N carries the mark in the second run alone, and there its edit screen shows `바꾼 지 90일이 지났어요. 서비스에서 새 키를 만들어 '비밀번호'에 입력해 주세요. 전에 쓰던 키는 쓰는 곳이 없을 때까지 지우지 말고 두세요`

#### Scenario: A key of another service

- **WHEN** a key with the address `https://api.example.com/` has a `passwordChangedAt` 100 days ago and a `createdAt` 200 days ago, another one has a `passwordChangedAt` 10 days ago and that `createdAt`, a third that `createdAt` alone, and a fourth neither
- **THEN** the first and the third row carry the mark, and the edit screen of the third says `금고에 넣은 지 90일이 지났어요` in the place of `바꾼 지 90일이 지났어요`

#### Scenario: A key that was made before it came into the vault

- **WHEN** N has a `createdAt` and a `passwordChangedAt` of today, `chat-1` was made 200 days ago, and the alarm comes
- **THEN** the row of N carries the mark

#### Scenario: A new key in the place of an old one

- **WHEN** `chat-1` was made 200 days ago, N got the value of `chat-2`, which was made ten days ago, and the alarm comes
- **THEN** the row of N does not carry the mark

#### Scenario: A login and a maker

- **WHEN** a login and NM have a `createdAt` 200 days ago
- **THEN** the row of NM carries the mark and that of the login does not

#### Scenario: A key that the vault changes

- **WHEN** a key whose `change` the test issuer serves was changed 95 days ago
- **THEN** its row carries no such mark

### Requirement: A key before that is still used is told

The key before is told as used when its newest line has a `last` after its `replacedAt` that is less than 35 days before its `readAt`. The row SHALL then carry `전에 쓰던 키를 아직 쓰는 곳이 있어요`, and the edit screen `전에 쓰던 키를 아직 쓰는 곳이 있어요. 그곳의 키를 새 키로 바꿔 주세요` with the name of that key at Neon, the time of its last use and the address.

#### Scenario: A server with the value before

- **WHEN** N got a new value four days ago, a server used the key before from `198.51.100.24` two hours ago, and the alarm comes
- **THEN** the row of N carries the mark, and the edit screen shows the sentence with `chat-1`, `2시간 전` and `198.51.100.24`

#### Scenario: No use since the new value

- **WHEN** N got a new value four days ago, the key before was last used five days ago, and the alarm comes
- **THEN** neither the row nor the edit screen tells of the key before

#### Scenario: Two keys before

- **WHEN** N got two new values, and a server uses each of the two keys before
- **THEN** the row carries the mark once, and the edit screen tells of each of the two with its name

### Requirement: A key before that nobody uses is told after 35 days

A person SHALL be asked to delete the key before when its `readAt` is less than two days ago, and 35 days or more after the later one of its `replacedAt` and of the `last` of its newest line. The row SHALL then carry `전에 쓰던 키를 지워 주세요`, and the edit screen `전에 쓰던 키를 35일 동안 쓴 곳이 없어요. Neon에서 지워 주세요` with the name of that key at Neon and the time of its last use. Without a reading that shows it, nobody SHALL be asked to delete a key.

#### Scenario: Around 35 days

- **WHEN** N got a new value on 1 December, a server used the key before last on 3 December at 09:00, and the alarm comes on 7 January at 08:00, and in another run at 10:00
- **THEN** the row carries `전에 쓰던 키를 아직 쓰는 곳이 있어요` after the first and `전에 쓰던 키를 지워 주세요` after the other, where the edit screen shows `전에 쓰던 키를 35일 동안 쓴 곳이 없어요. Neon에서 지워 주세요` with `chat-1` and `12월 3일`

#### Scenario: A key before that was never used again

- **WHEN** the key before was last used on 20 November, N got a new value on 1 December, and the alarm comes on 4 January, and in another run on 6 January
- **THEN** the row asks to delete the key in the second run alone

#### Scenario: The vault was closed for long

- **WHEN** N got a new value 40 days ago, a server uses the key before each day, the alarm did not come since the first day, and a person opens the popup, and then the alarm comes
- **THEN** the row does not ask to delete the key, neither before the alarm nor after it

#### Scenario: Nobody can tell

- **WHEN** N got a new value 40 days ago, NM was deleted on that day, and the alarm comes, in another run Neon tells no time of a last use for the key before
- **THEN** each time the row does not ask to delete the key

#### Scenario: A reading that is old

- **WHEN** the row asks to delete the key before, NM is deleted, and three days pass, and in another run the vault is closed for two months and opened while Neon does not answer
- **THEN** each time the row does not ask any more

### Requirement: The edit screen of a key says when it was changed and used

The edit screen of a key SHALL show `바꾼 때` with `madeAt` of the present key or, without it, `passwordChangedAt`, and without both `금고에 넣은 때` with `createdAt`. It SHALL show `마지막으로 쓴 때` and `쓴 곳` of the newest of its uses at the computers, each with the name of the computer, and, for a key of which Neon tells, of the lines of the present key. A use at a computer from before the key got its present value SHALL count as one of the key. For a key of which Neon tells and that has neither it SHALL show `아직 쓴 기록이 없어요` when the present key has an `id`, and `아직 Neon에서 읽지 못했어요` when it has none and the entry has a maker. When the `readAt` of the present key is two days ago or more, it SHALL show the time of that reading, as `12일 전에 Neon에서 읽은 내용이에요`. When the entry has no maker, it SHALL show how to add one. A time SHALL be told as that of a device is told. The edit screen of a login SHALL show none of these.

#### Scenario: A key that is used

- **WHEN** a person opens N, whose newest line is of three minutes ago from `203.0.113.7`
- **THEN** the screen shows `바꾼 때` with `10일 전`, `마지막으로 쓴 때` with `3분 전` and `쓴 곳` with `203.0.113.7`

#### Scenario: A key that a computer used

- **WHEN** a key with the address `https://api.example.com/` was used three hours ago at `집 맥` and yesterday at `작업실 맥`, and a person opens it
- **THEN** the screen shows `마지막으로 쓴 때` with `3시간 전` and `쓴 곳` with `집 맥`

#### Scenario: A use from before a new value

- **WHEN** a key with the address `https://api.example.com/` was used yesterday at `집 맥`, got a new value an hour ago, and a person opens it
- **THEN** the screen shows `바꾼 때` with `1시간 전`, `마지막으로 쓴 때` with `1일 전` and `쓴 곳` with `집 맥`

#### Scenario: A key that Neon and a computer tell of

- **WHEN** the newest line of N is of three hours ago from `203.0.113.7`, a computer got N five minutes ago, and a person opens N, in another run the computer got it yesterday, and in a third N has no line and the computer got it five minutes ago
- **THEN** the screen shows the use at the computer in the first and the third run and the line of Neon in the other, and never `아직 쓴 기록이 없어요`

#### Scenario: A key that got a new value

- **WHEN** N got a new value, and a person opens it before the next alarm
- **THEN** the screen shows the time of the new value as `바꾼 때`, and no use of the key before as one of the present key

#### Scenario: A key without a use

- **WHEN** the alarm came at a key that nobody ever used, and a person opens it
- **THEN** the screen shows `아직 쓴 기록이 없어요`

#### Scenario: A key that was not read

- **WHEN** a person opens N before the first alarm, and in another run after one at which Neon refused `key-1`
- **THEN** each time the screen shows `아직 Neon에서 읽지 못했어요`

#### Scenario: Readings that stopped

- **WHEN** the last reading that told of N was 12 days ago, its newest line is of 13 days ago, and Neon refused NM since, and in another run NM was deleted
- **THEN** each time the screen shows `13일 전` as `마지막으로 쓴 때` and `12일 전에 Neon에서 읽은 내용이에요`, and in the other run also how to add a maker

#### Scenario: A reading of two days ago

- **WHEN** the last reading that told of N was two days ago to the minute, and in another run a minute less, and a person opens N and its record
- **THEN** both show `2일 전에 Neon에서 읽은 내용이에요` in the first run alone

#### Scenario: A key with the time of its entry alone

- **WHEN** a key with the address `https://api.example.com/` has a `createdAt` of five days ago and no `passwordChangedAt`, and a person opens it
- **THEN** the screen shows `금고에 넣은 때` with `5일 전`, and not `바꾼 때`

#### Scenario: A key without a maker

- **WHEN** the file holds N and no maker, and a person opens N, and a key with the address `https://api.example.com/`
- **THEN** the screen of N shows `마지막으로 쓴 때를 보려면 터미널에서 vault key add --vault --maker로 Neon의 개인 키를 넣어 주세요`, and that of the other key shows neither the sentence nor a last use

#### Scenario: A login

- **WHEN** a person opens a login that has a `createdAt` and the address of N, in a file with NM and in one without a maker
- **THEN** the screen shows none of `바꾼 때`, `금고에 넣은 때`, `마지막으로 쓴 때`, `쓴 곳`, `아직 Neon에서 읽지 못했어요` and the sentence on how to add a maker

### Requirement: The popup lists the uses of the keys

While the open vault holds a key in use, the list of the popup SHALL have the button `사용 기록`, which opens a screen with the lines of all keys in use and their uses at the computers, each computer, key and day a line. The edit screen of a key with a line SHALL have the same button, which opens the screen with the lines of that key alone. The screen SHALL list the lines of computers and of Neon together under the day of their `last`, by their `last`, the newest first, each with the name of the entry, the address or the name of the computer and the time of the use, or the first and the last time where they differ, for more than one use at a computer also how many they were, as `14번`, and for a key before also `전에 쓰던 키` with its name at Neon. Above them it SHALL say, for a connected account, `컴퓨터에 허용한 키는 그 컴퓨터가 금고에서 받을 때마다 남아요. 서버에 연결하지 못한 동안 쓴 것은 남지 않아요`, but not for one key alone of which Neon tells and that no computer used. When it does not say that, or shows a line of Neon, it SHALL say `Neon에서 1시간마다 마지막으로 쓴 곳을 읽어요. 그 사이에 다른 곳에서 쓴 것은 남지 않아요`. When the newest `readAt` of the keys that it shows is two days ago or more, it SHALL say the sentence of the edit screen on the time of that reading. Without a line it SHALL show `아직 기록이 없어요`.

#### Scenario: The lines of two keys

- **WHEN** N was used from `203.0.113.7` today from 09:12 to 14:40, a second key from `198.51.100.24` yesterday at 23:00, the key before N from `198.51.100.24` today at 13:00, and a person presses `사용 기록`
- **THEN** the screen shows `Neon에서 1시간마다 마지막으로 쓴 곳을 읽어요. 그 사이에 다른 곳에서 쓴 것은 남지 않아요`, then under `오늘` the line of N with `neon-chat`, `203.0.113.7` and `오전 9시 12분부터 오후 2시 40분까지`, then that of the key before with `neon-chat`, `198.51.100.24`, `전에 쓰던 키 chat-1` and `오후 1시`, and under `어제` that of the second key with its name, `198.51.100.24` and `오후 11시`

#### Scenario: The lines of computers and of Neon

- **WHEN** `claude-api` was used yesterday at `집 맥` 14 times from 09:12 to 14:40 and once at `작업실 맥` at 11:05, and the day before at `집 맥` at 18:00, `gemini-api` yesterday at `집 맥` three times at 08:30, N yesterday from `203.0.113.7` at 12:30, and a person presses `사용 기록`
- **THEN** the screen shows the sentence on the computers, that on Neon, and under `어제` the line of `claude-api` with `집 맥` and `오전 9시 12분부터 오후 2시 40분까지 14번`, that of N with `203.0.113.7` and `오후 12시 30분`, that of `claude-api` with `작업실 맥` and `오전 11시 5분` and that of `gemini-api` with `오전 8시 30분 3번`, and under the day before that of `claude-api` with `오후 6시`, in this order

#### Scenario: The sentences above the lines

- **WHEN** the account is connected, and a person opens the record of all keys without a line, that of `claude-api`, which a computer used, that of N without a use at a computer, and that of N after one, and on a device without a connection the record of all keys
- **THEN** the first two say the sentence on the computers alone, the third that on Neon alone, the fourth that on the computers, and that on Neon where a line of Neon is shown, and the last that on Neon alone

#### Scenario: The lines after the readings stopped

- **WHEN** the newest `readAt` of all keys is of 12 days ago, in another run one key has that of today and another one that of 12 days ago, and a person presses `사용 기록`
- **THEN** the screen shows `12일 전에 Neon에서 읽은 내용이에요` in the first run alone

#### Scenario: The lines of one key

- **WHEN** a person opens N and presses `사용 기록` there
- **THEN** the screen shows the lines of N and of its key before alone, and `뒤로` leads back to the edit screen of N

#### Scenario: No line and no key

- **WHEN** the vault holds N, for which nothing was read, and in another run logins alone
- **THEN** the screen shows `아직 기록이 없어요` in the first run, and the list has no button `사용 기록` in the other

#### Scenario: A narrow popup

- **WHEN** the screen shows a line with an IPv6 address of 39 characters and an entry name of 60 characters, with a width of 360 and of 280 CSS pixels
- **THEN** no text is cut off and nothing scrolls sideways

### Requirement: The icon tells how many keys got a mark since the popup was opened

When no approval waits and no received entry is unseen, the icon of the extension SHALL show how many keys carry a mark of this spec that they did not carry when the list of the popup was last shown on this device. It SHALL count after each reading, and keep the number while the vault is locked. Opening the list SHALL take the number away and leave the marks.

#### Scenario: Two keys that got a mark

- **WHEN** one key becomes 90 days old and the key before N is used, and the alarm comes, and then the vault locks
- **THEN** the icon shows 2 after the alarm and after the lock

#### Scenario: A mark that was seen

- **WHEN** the icon shows 2, a person opens the vault and the list and closes the popup, and the alarm comes again
- **THEN** the icon shows no number, and the rows carry their marks

#### Scenario: A list that was opened on another device

- **WHEN** the icons of D1 and D2 show 2, and a person opens the list on D1
- **THEN** the icon of D1 shows no number, and that of D2 shows 2

#### Scenario: Two marks at one key

- **WHEN** a key gets two marks of this spec at one alarm
- **THEN** the icon shows 1

#### Scenario: Another mark at the same key

- **WHEN** a person saw that the key before N is still used, and 35 days without a use pass
- **THEN** the icon shows 1 after the alarm

#### Scenario: Approvals and received entries

- **WHEN** one key got a mark, three received entries are unseen and an approval waits, the approval is answered, and the entries are seen in the list
- **THEN** the icon shows 1 for the approval, then 3, and then no number

#### Scenario: A key of another service

- **WHEN** the vault holds no key of Neon, and a key of another service becomes 90 days old while the vault is open
- **THEN** the icon shows 1 within an hour

### Requirement: No value of a key is shown or kept beside it

No text of the popup, of the icon and of what the extension keeps outside the file SHALL hold the value of a key or a part of it, and `keysSeen` and `uses` SHALL hold none. What Neon tells SHALL be shown as text alone.

#### Scenario: The screens after a reading

- **WHEN** N and its key before have lines, a person opens the list, N and `사용 기록`, and the text and the attributes of each screen and the text of the icon are read
- **THEN** none holds four characters in a row of the value of N, of the value before or of that of NM, which occur in no other text of the test

#### Scenario: What is kept

- **WHEN** a reading of N and of its key before ended, and `keysSeen`, `uses` and the storage of the extension are read
- **THEN** none holds four characters in a row of one of the three values

#### Scenario: A name with markup

- **WHEN** the key at Neon has the name `<img src=x onerror=alert(1)>`, in another run `last_used_from_addr` has that text, and a person opens N and `사용 기록`
- **THEN** each time the screens show that text, and no element is made of it

### Requirement: A reading is no use of the vault

A reading SHALL not put off the time at which the vault locks by itself, and SHALL end when the vault locks, without writing.

#### Scenario: The time of the lock

- **WHEN** the vault locks after 15 minutes without a use, and a reading runs in the tenth
- **THEN** the vault locks at the fifteenth

#### Scenario: A lock during a reading

- **WHEN** the vault locks before Neon answered the list of `org-one`
- **THEN** no further request goes to Neon, and the file is as before

### Requirement: The popup asks for the uses at the computers when it opens the vault

When the popup shows the open vault, whether it was open at the opening of the popup or was opened in it, the popup SHALL have the background script ask for the uses at the computers once for each account whose device is connected and whose file holds a key in use: with `GET /api/allowed-key-uses?timeZone=<name>`, where the name is that of the time zone of the device, and, when the answer holds a line, with `GET /api/asking-devices`. The list, the edit screen and the record SHALL be shown without waiting for the answers, and an edit screen and a record that are shown when they come SHALL show what they told, with what a person typed and the field in which they type kept. An account whose server answers 404 to the first request SHALL be shown as one that is not connected.

#### Scenario: Two accounts

- **WHEN** the vault holds a key of `first`, whose computer M used it today, and a further account with the key `other`, whose computer used it yesterday, each account with a server of its own, and a person opens the popup, where the vault is open, and in another run opens the vault in it, and presses `사용 기록`
- **THEN** each time the record shows a line of each, and each server got one `GET /api/allowed-key-uses?timeZone=Asia/Seoul` and one `GET /api/asking-devices` for it, which the background script sent

#### Scenario: A device in another time zone

- **WHEN** the device stands at the time zone `America/New_York`, and the popup is opened
- **THEN** the server gets `GET /api/allowed-key-uses?timeZone=America/New_York`

#### Scenario: Nothing to ask for

- **WHEN** the popup is opened on a device without a connection whose vault holds a key, and on a connected one whose vault holds logins alone
- **THEN** no request for the uses goes to a server

#### Scenario: No line on the server

- **WHEN** no computer used a key of a connected device, and the popup is opened
- **THEN** the server gets no `GET /api/asking-devices` for the uses

#### Scenario: An answer that comes late

- **WHEN** the server answers after the person opened the edit screen of `first` and typed a name there, and in another run after the person pressed `사용 기록`
- **THEN** the edit screen shows the last use and `사용 기록`, with the typed name in its field and that field still the one in which the person types, and the record shows the line and no longer that the uses are being read

#### Scenario: An earlier server

- **WHEN** the server answers 404 to `GET /api/allowed-key-uses`, and a person opens the record of a vault with N
- **THEN** the record shows what it shows without a connection

### Requirement: A use at a computer is told with the name of the computer

A line of the server SHALL be shown for the key in use whose entry it names, with the name that the description of its asking device holds, also when the connection of that computer ended. When the seal of the asking device does not hold under the key of the account, or the list of the asking devices does not hold it, the line SHALL have `확인되지 않은 컴퓨터` in place of the name. Computers of one name SHALL have a line each. A line whose entry the file does not hold in use SHALL not be shown.

#### Scenario: A computer whose connection ended

- **WHEN** M used `first`, and a person ended the connection of M
- **THEN** the line of `first` has the name of M

#### Scenario: A computer that is not confirmed

- **WHEN** the server lists M with a changed seal, and in another run does not list it
- **THEN** each time the line of `first` has `확인되지 않은 컴퓨터`, and not the name of M

#### Scenario: A key that was deleted

- **WHEN** M used `first`, `second` and `third`, and a person deleted `second` and moved `third` to a company, where it is an entry of its own that no computer used
- **THEN** the record shows the line of `first` alone

#### Scenario: Two computers of one name

- **WHEN** two computers with the name `집 맥` used `first` on one day
- **THEN** the record shows two lines with `집 맥`

### Requirement: The popup says when the uses at the computers are not there

While the uses at the computers of an account are asked for, the record SHALL show `컴퓨터에서 쓴 기록을 불러오는 중이에요`. It SHALL show `컴퓨터에서 쓴 기록을 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요` when one of the two requests got another answer than 200, none within ten seconds of the first request or one that cannot be read, when the server recognizes the device no longer, or when the vault locked meanwhile, and it SHALL then show no use at a computer of that account. In both it SHALL show the other lines that it has, and not `아직 기록이 없어요`. The edit screen of a key of that account SHALL show in both no `아직 쓴 기록이 없어요`, and when the uses were not read the same sentence on it as the record.

#### Scenario: A server that is slow and one that is away

- **WHEN** a person opens the record while the server did not answer, and the server then answers `GET /api/allowed-key-uses` with 503, and in further runs answers it with 401, with a line whose `times` is 0, not at all for ten seconds, and answers the `GET /api/asking-devices` that follows it with 503, with a body that holds no list, and not at all until ten seconds after the first request
- **THEN** each time the record shows first that the uses are being read and then that they were not, without `아직 기록이 없어요` also where it has no line, and the lines that Neon told and those of another account whose server answered stay

#### Scenario: The edit screen without an answer

- **WHEN** a person opens N, whose present key has an `id` and no line, and a key of another service, while the uses are being read, and in another run after they were not read
- **THEN** no screen shows `아직 쓴 기록이 없어요`, and in the other run both show that the uses were not read

#### Scenario: A lock during the questions

- **WHEN** the vault locks before the server answered `GET /api/allowed-key-uses`
- **THEN** no `GET /api/asking-devices` follows, and the uses are told as not read
