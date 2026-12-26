## Purpose

States how the extension learns when and from where a key was used, what it keeps of that, what the popup shows of it, and when a person is told to change a key or to delete the one before.

A service of uses is a service that tells when each of its keys was last used. The extension knows one by a module of its build. The repository holds one, `neon`, with the host `console.neon.tech` and its programming interface at `https://console.neon.tech/api/v2`. It tells of a key when the key is no maker, its scheme is not `sigv4`, and the host of its address is `console.neon.tech`.

A key, a maker and the scheme of a key are those of the spec `keys-for-commands`. A key is in use when it has no field `movedTo` that names another entry of the file. The place of an entry is the company that its field `company` names, or the person. A maker of a key is here a maker in use that is in the place of the key and whose address has the host `console.neon.tech`.

At Neon a key belongs to a person, or to an organization and there to all of its projects or to one. `GET /auth` with a key tells its account and its number. `GET /api_keys` with a key of a person lists the keys of that person, `GET /organizations/<organization>/api_keys` those of an organization, and `GET /users/me/organizations` names the organizations of a person. An item of a list has the number of the key, its name, `created_at`, `last_used_at` and `last_used_from_addr`. The identifier of a key is its number, with the organization and `/` before it for a key of an organization.

A key of the vault holds these fields, each only where something was read. A time has the form of `createdAt`.

| Field | What it holds |
| --- | --- |
| `keysSeen` | a list of the keys at the service whose values the entry had, each with `service`, `id`, `name`, its name at the service, `madeAt`, the time at which it was made there, `digest`, the SHA-256 of its value in base64url, `askedAt`, the time at which the extension asked the service about that value, and, for one that is not the present key, `replacedAt`, the time at which the entry got another value, and `readAt`, the time of a reading that told when the key was last used |
| `uses` | the record, a list of lines, each with `key`, the identifier, `name`, the name of the key at the service, `from`, the address of the use, `day`, the day of the use on the device that read it, as `2026-12-26`, and `first` and `last`, the times of the first and of the last use that the line stands for |

The present key is the one whose digest is that of the field `password`. A match and a connected device are those of the specs `entries-of-an-account` and `account-of-a-device`, and a company match that of `entries-of-a-company`.

In the scenarios Neon is what the tests serve in its place. U is a person there with the organization `org-one`, which has the project `p-one`, and W a person without an organization. N is a key with the name `neon-chat`, the scheme `bearer`, the address `https://console.neon.tech/` and the value `key-1`, which at Neon is the key `chat-1` of `org-one`, held to `p-one`, with the number 101, made ten days ago. NM is a maker with the name `neon-maker`, the address of N and a key of U as its value. "The alarm" is the alarm of the uses. Before a scenario the extension read nothing of N, and the vault is open and holds N and NM, where the scenario does not say otherwise. The device has the time zone of Seoul, and it is 26 December 2026, 15:00 there. D1 and D2 are connected devices of one person, whose file holds N and NM.

## ADDED Requirements

### Requirement: The extension reads the uses each hour while the vault is open

Once an hour the extension SHALL read the uses of each key in use of which Neon tells and which has a maker, whether or not the device is connected with an account. It SHALL read none while the vault is locked, and SHALL not begin a reading while another one runs.

#### Scenario: An hour with an open vault

- **WHEN** a server used `key-1` from `203.0.113.7` at 14:50, and an hour passes, on a connected device and on one without an account
- **THEN** N holds the line of that use on each

#### Scenario: A locked vault

- **WHEN** the vault is locked and an hour passes
- **THEN** no request goes to Neon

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

For each place that holds a key to be read, the extension SHALL ask with each maker of that place, in the order of the file, for the keys of its person and for those of each organization of that person, each list once in a reading. It SHALL take what it learns of a key from the first maker whose lists hold the key. A maker that Neon refuses with 401, 403 or 404 SHALL see nothing, and an organization that it refuses so SHALL be passed over.

#### Scenario: Keys of an organization and of a person

- **WHEN** the vault holds N, a key of the whole of `org-one` and a key of U, each used once by a server, and the alarm comes
- **THEN** each of the three holds the line of its use, and Neon was asked once for the list of `org-one` and once for that of U

#### Scenario: A maker that does not see the key

- **WHEN** a maker with a key of W stands before NM in the file, in another run one whose value Neon refuses, and the alarm comes
- **THEN** each time N holds the line of its use

#### Scenario: An organization that is refused

- **WHEN** U has an organization `org-two` before `org-one`, and Neon answers its list with 403
- **THEN** N holds the line of its use

### Requirement: A value is asked about once, after the lists were read

A list names a key by its number and not by its value. For a key in use whose value has no digest in `keysSeen`, the extension SHALL read the lists first, then ask Neon with that value for its number, and take the last use from the lists that it had read, because the question is a use itself. It SHALL ask about no value whose digest the entry holds. A value that Neon refuses, and one whose number no list holds, SHALL leave the entry as it was.

#### Scenario: The last use before the question

- **WHEN** a server used `key-1` last on 3 November 2026 at 09:00 from `203.0.113.7`, and the alarm comes for the first time
- **THEN** N holds one line, from that address with that time, and `keysSeen` with one key that has the identifier `org-one/101`, the name `chat-1` and the time at which it was made

#### Scenario: Further alarms and a second device

- **WHEN** the alarm came on D1, D1 and D2 match, and the alarm comes on D1 again and on D2
- **THEN** Neon got one request with the value `key-1`

#### Scenario: A value that Neon refuses

- **WHEN** Neon refuses `key-1`, in another run it tells for it a number that no list holds, and the alarm comes
- **THEN** each time the file is as before, and no line is shown for N

### Requirement: A use that Neon tells becomes a line of the record

For each key of `keysSeen` that a list holds, the extension SHALL write the last use that the list tells into the record: into the line of that key with that address and that day, whose `last` it moves, or as a new line. A use at `last` of a line of the key or before it, and one within ten minutes of `askedAt` that the lists read before the question did not tell, SHALL change nothing. The file SHALL be written only when something of it changes.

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

#### Scenario: Nothing new

- **WHEN** the alarm comes twice and nobody used `key-1` in between
- **THEN** the second leaves the file unwritten

### Requirement: A reading without an answer changes nothing

An answer that does not come within 30 seconds, one with another status than 200, 401, 403 or 404, and one that does not fit SHALL count as no answer. After a list without an answer the extension SHALL change nothing of a key that no other list of the maker holds. An item without a time of its last use that can be read, or without an address, SHALL tell of no use.

#### Scenario: Neon is away

- **WHEN** N has a line, a server used `key-1` since, and Neon answers the list of `org-one` with 503, in another run not at all, and in a third with `{}`
- **THEN** each time the file is as before, and the alarm after the next answer adds the use

#### Scenario: A time that cannot be read

- **WHEN** the item of `chat-1` has `yesterday` as its `last_used_at`, in another run `null`, and in a third it has none
- **THEN** each time N holds no line, and `keysSeen` holds the key

#### Scenario: A name that would lead to another address

- **WHEN** Neon names an organization `../users/me`, in another run it tells `../101` as the number of a value
- **THEN** no request goes to an address with that text

### Requirement: The extension changes nothing at the service

A reading SHALL send requests with the method `GET` alone, to addresses that begin with `https://console.neon.tech/api/v2/`, that follow no redirect. The value of N SHALL go to `GET /auth` alone, and that of a maker to the lists alone.

#### Scenario: The requests of a reading

- **WHEN** the alarm comes for the first time, after a new value of N, and 40 days after that, and each request is read
- **THEN** each is a `GET` below that address, those with the value of N ask for `/auth`, and Neon takes each key that it took before

#### Scenario: A redirect

- **WHEN** Neon answers the list of `org-one` with a redirect to another address
- **THEN** that address gets no request, and the file is as before

### Requirement: The record keeps 90 days and 100 lines

When the extension writes the record, it SHALL take out each line whose `last` is 90 days ago or more, and then the oldest above 100. The newest line of each key of `keysSeen` SHALL stay.

#### Scenario: Old lines

- **WHEN** N holds a line of 89 days ago, one of 90 days ago and one of today, and a new use is written
- **THEN** the line of 90 days ago is gone and the others are there

#### Scenario: Many lines

- **WHEN** N holds 100 lines of one key from the last days, and a use from a new address is written
- **THEN** N holds 100 lines, the new one among them, and not the oldest

#### Scenario: The one line of a key

- **WHEN** the only line of `chat-1` is of 3 November, N got the value of `chat-2` since, and a use of `chat-2` is written on 20 February
- **THEN** the line of `chat-1` is still there

### Requirement: The key of the value before is watched while it is there

When an entry has another value than that of a key of `keysSeen` without a `replacedAt`, the next reading SHALL write `replacedAt` into that key, with `passwordChangedAt` of the entry or, without it, the time of the reading. It SHALL go on reading the uses of each such key. When a list tells the last use of such a key, the extension SHALL write the time as `readAt` if the key has none or one that is a day old or older. When the list of its organization or of its person was read and does not hold the key, the key SHALL leave `keysSeen`, and its lines SHALL stay in the record. A key whose value the entry has again SHALL lose `replacedAt` and `readAt`.

#### Scenario: A new value

- **WHEN** the alarm came, a person makes `chat-2` at Neon and gives N its value, a server uses `key-1` two hours later, and the alarm comes
- **THEN** N holds both keys, the one of `key-1` with the time of the new value as `replacedAt`, and a line of the use of `key-1`

#### Scenario: A new value in the terminal

- **WHEN** the alarm came, and `vault add` gives N the value of `chat-2`
- **THEN** N holds `keysSeen` and `uses` as before, and after the next alarm it holds both keys

#### Scenario: The key before is deleted at Neon

- **WHEN** N holds a key with `replacedAt` and lines of it, a person deletes that key at Neon, and the alarm comes, and in another run Neon answers the list with 503, and in a third with 403
- **THEN** in the first run the key is gone from `keysSeen` and its lines are there, and in the others the key is there

#### Scenario: The value before comes back

- **WHEN** N got the value of `chat-2`, the alarm came, a person gives N `key-1` again, and the alarm comes
- **THEN** the key of `key-1` has neither `replacedAt` nor `readAt`, and that of `chat-2` has a `replacedAt`

#### Scenario: One reading a day is written

- **WHEN** nobody uses the key before, and the alarm comes each hour for two days
- **THEN** its `readAt` was written twice after the first time

### Requirement: A key that is 90 days old is marked

The row of a key SHALL carry `키를 바꿔 주세요` when 90 days or more passed since the key was made, and its edit screen SHALL say how to change it. That time is `madeAt` of the present key, or without it `passwordChangedAt`, or without that `createdAt`. A key without any of the three, and one whose `change` an issuer of the spec `keys-that-the-vault-changes` serves, SHALL carry no such mark.

#### Scenario: Around 90 days

- **WHEN** `chat-1` was made 89 days ago, in another run 90 days ago
- **THEN** the row of N carries the mark in the second run alone, and there its edit screen shows `바꾼 지 90일이 지났어요. 서비스에서 새 키를 만들어 '비밀번호'에 입력해 주세요. 전에 쓰던 키는 쓰는 곳이 없을 때까지 지우지 말고 두세요`

#### Scenario: A key of another service

- **WHEN** a key with the address `https://api.example.com/` has a `passwordChangedAt` 100 days ago and a `createdAt` 200 days ago, another one has a `passwordChangedAt` 10 days ago and that `createdAt`, a third that `createdAt` alone, and a fourth neither
- **THEN** the first and the third row carry the mark, and the edit screen of the third says `금고에 넣은 지 90일이 지났어요` in the place of `바꾼 지 90일이 지났어요`

#### Scenario: A key that was made before it came into the vault

- **WHEN** N has a `createdAt` of today, `chat-1` was made 200 days ago, and the alarm comes
- **THEN** the row of N carries the mark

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

A person SHALL be asked to delete the key before when its `readAt` is 35 days or more after the later one of its `replacedAt` and of the `last` of its newest line. The row SHALL then carry `전에 쓰던 키를 지워 주세요`, once also when the spec `keys-that-the-vault-changes` asks for the same, and the edit screen `전에 쓰던 키를 35일 동안 쓴 곳이 없어요. Neon에서 지워 주세요` with the name of that key at Neon and the time of its last use. Without a reading that shows it, nobody SHALL be asked to delete a key.

#### Scenario: Around 35 days

- **WHEN** N got a new value on 1 December, a server used the key before last on 3 December at 09:00, and the alarm comes on 7 January at 08:00, and in another run at 10:00
- **THEN** the row carries `전에 쓰던 키를 아직 쓰는 곳이 있어요` after the first and `전에 쓰던 키를 지워 주세요` after the other, where the edit screen names `chat-1`

#### Scenario: A key before that was never used again

- **WHEN** the key before was last used on 20 November, N got a new value on 1 December, and the alarm comes on 4 January, and in another run on 6 January
- **THEN** the row asks to delete the key in the second run alone

#### Scenario: The vault was closed for long

- **WHEN** N got a new value 40 days ago, a server uses the key before each day, the alarm did not come since the first day, and a person opens the popup, and then the alarm comes
- **THEN** the row does not ask to delete the key, neither before the alarm nor after it

#### Scenario: Nobody can tell

- **WHEN** N got a new value 40 days ago, NM was deleted on that day, and the alarm comes, in another run Neon tells no time of a last use for the key before
- **THEN** each time the row does not ask to delete the key

### Requirement: The edit screen of a key says when it was changed and used

The edit screen of a key SHALL show `바꾼 때` with `madeAt` of the present key or, without it, `passwordChangedAt`, and without both `금고에 넣은 때` with `createdAt`. For a key whose present value is in `keysSeen` it SHALL show `마지막으로 쓴 때` and `쓴 곳` of the newest line of that key, or `아직 쓴 기록이 없어요`. For a key of which Neon tells and that has no maker, it SHALL show in their place how to add one. A time SHALL be told as that of a device is told. The edit screen of a login SHALL show none of these.

#### Scenario: A key that is used

- **WHEN** a person opens N, whose newest line is of three minutes ago from `203.0.113.7`
- **THEN** the screen shows `바꾼 때` with `10일 전`, `마지막으로 쓴 때` with `3분 전` and `쓴 곳` with `203.0.113.7`

#### Scenario: A key that got a new value

- **WHEN** N got a new value, and a person opens it before the next alarm
- **THEN** the screen shows the time of the new value as `바꾼 때`, and no use of the key before as one of the present key

#### Scenario: A key without a use

- **WHEN** the alarm came at a key that nobody ever used, and a person opens it
- **THEN** the screen shows `아직 쓴 기록이 없어요`

#### Scenario: A key without a maker

- **WHEN** the file holds N and no maker, and a person opens N, and a key with the address `https://api.example.com/`
- **THEN** the screen of N shows `마지막으로 쓴 때를 보려면 터미널에서 vault add --maker로 Neon의 개인 키를 넣어 주세요`, and that of the other key shows neither the sentence nor a last use

#### Scenario: A login

- **WHEN** a person opens a login that has a `createdAt`
- **THEN** the screen shows neither `바꾼 때` nor `금고에 넣은 때`

### Requirement: The popup lists the uses of the keys

While the open vault holds a key in use, the popup SHALL have the button `사용 기록`, which opens a screen with the lines of all keys in use. The edit screen of a key with a line SHALL have the same button, which opens the screen with the lines of that key alone. The screen SHALL list the lines by the day of their `last`, the newest first, each with the name of the entry, the address and the time of the use, or the first and the last time where they differ, and for a key before also `전에 쓰던 키` with its name at Neon. Above them it SHALL say `Neon에서 1시간마다 마지막으로 쓴 곳을 읽어요. 그 사이에 다른 곳에서 쓴 것은 남지 않아요`. Without a line it SHALL show `아직 기록이 없어요`.

#### Scenario: The lines of two keys

- **WHEN** N was used from `203.0.113.7` today from 09:12 to 14:40, a second key from `198.51.100.24` yesterday at 23:00, the key before N from `198.51.100.24` today at 13:00, and a person presses `사용 기록`
- **THEN** the screen shows under `오늘` the line of N with `오전 9시 12분부터 오후 2시 40분까지`, then that of the key before with `전에 쓰던 키 chat-1` and `오후 1시`, and under `어제` that of the second key

#### Scenario: The lines of one key

- **WHEN** a person opens N and presses `사용 기록` there
- **THEN** the screen shows the lines of N and of its key before alone, and `뒤로` leads back to the edit screen of N

#### Scenario: No line and no key

- **WHEN** the vault holds N, for which nothing was read, and in another run logins alone
- **THEN** the screen shows `아직 기록이 없어요` in the first run, and the popup has no button `사용 기록` in the other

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

- **WHEN** N and its key before have lines, and a person opens the list, N and `사용 기록`, and the text and the attributes of each screen are read
- **THEN** none holds eight characters in a row of the value of N, of the value before or of that of NM

#### Scenario: What is kept

- **WHEN** a reading of N and of its key before ended, and `keysSeen`, `uses` and the storage of the extension are read
- **THEN** none holds eight characters in a row of one of the three values

#### Scenario: A name with markup

- **WHEN** the key at Neon has the name `<img src=x onerror=alert(1)>`, and a person opens N and `사용 기록`
- **THEN** the screens show that text, and no element is made of it

### Requirement: A reading is no use of the vault

A reading SHALL not put off the time at which the vault locks by itself, and SHALL end when the vault locks, without writing.

#### Scenario: The time of the lock

- **WHEN** the vault locks after 15 minutes without a use, and a reading runs in the tenth
- **THEN** the vault locks at the fifteenth

#### Scenario: A lock during a reading

- **WHEN** the vault locks before Neon answered the list of `org-one`
- **THEN** no further request goes to Neon, and the file is as before
