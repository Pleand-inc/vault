## MODIFIED Requirements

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

### Requirement: The edit screen of a key says when it was changed and used

The edit screen of a key SHALL show `바꾼 때` with `madeAt` of the present key or, without it, `passwordChangedAt`, and without both `금고에 넣은 때` with `createdAt`. For a key of which Neon tells it SHALL show `마지막으로 쓴 때` and `쓴 곳` of the newest line of the present key. Without such a line it SHALL show `아직 쓴 기록이 없어요` when the present key has an `id`, and `아직 Neon에서 읽지 못했어요` when it has none and the entry has a maker. When the `readAt` of the present key is two days ago or more, it SHALL show the time of that reading, as `12일 전에 Neon에서 읽은 내용이에요`. When the entry has no maker, it SHALL show how to add one. A time SHALL be told as that of a device is told. The edit screen of a login SHALL show none of these.

#### Scenario: A key that is used

- **WHEN** a person opens N, whose newest line is of three minutes ago from `203.0.113.7`
- **THEN** the screen shows `바꾼 때` with `10일 전`, `마지막으로 쓴 때` with `3분 전` and `쓴 곳` with `203.0.113.7`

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

#### Scenario: A key with the time of its entry alone

- **WHEN** a key with the address `https://api.example.com/` has a `createdAt` of five days ago and no `passwordChangedAt`, and a person opens it
- **THEN** the screen shows `금고에 넣은 때` with `5일 전`, and not `바꾼 때`

#### Scenario: A key without a maker

- **WHEN** the file holds N and no maker, and a person opens N, and a key with the address `https://api.example.com/`
- **THEN** the screen of N shows `마지막으로 쓴 때를 보려면 터미널에서 vault key add --vault --maker로 Neon의 개인 키를 넣어 주세요`, and that of the other key shows neither the sentence nor a last use

#### Scenario: A login

- **WHEN** a person opens a login that has a `createdAt` and the address of N, in a file with NM and in one without a maker
- **THEN** the screen shows none of `바꾼 때`, `금고에 넣은 때`, `마지막으로 쓴 때`, `쓴 곳`, `아직 Neon에서 읽지 못했어요` and the sentence on how to add a maker
