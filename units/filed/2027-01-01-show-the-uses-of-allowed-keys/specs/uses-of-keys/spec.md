## ADDED Requirements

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

## MODIFIED Requirements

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
