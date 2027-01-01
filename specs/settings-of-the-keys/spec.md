# settings-of-the-keys

## Purpose

States how a connected device with the extension learns how often the vault is to ask before a key is used, which of these settings it follows, and how a person confirms on a device a setting with which the vault asks less often.

An owner is the person of the account or a company. The server keeps the settings of each owner, and a person changes them on the web of the vault. They have three parts:

- `usual`: the period for which a key that is not an asked key opens.
- `important`: the period for which an asked key opens, or each use, `{"each": "use"}`.
- `importantTypes`: the types, in the sense of the spec `keys-for-commands`, that are important.

A period is an object with a whole number from 1 as `count` and a `unit`, which is `hour`, `day`, `month` or `year`, and in `important` also `minute`. A month counts as 30 days and a year as 365 days. The length of a period is its number of minutes.

The starting settings are 8 hours as `usual`, 15 minutes as `important`, and `service-management`, `sending-and-malls`, `customer-data` and `server-secrets` as `importantTypes`.

A part is looser than another one of its kind when it is a longer `usual`, a longer period as `important` or a period in the place of each use, or an `importantTypes` without a type that the other holds. The stricter of two is the one that is not looser, and for `importantTypes` each type that one of the two holds. The types are compared by themselves, whatever `usual` and `important` are, also where `important` is the longer of the two.

An approval, a card and the reading of the approvals are those of the spec `approvals-in-the-extension`, an asking device that of the spec `connection-of-the-commands`, the connection of a device that of the spec `account-of-a-device`, and a usable passkey that of the spec `passkey-of-a-vault`.

In the scenarios D2 is a connected device whose vault is open and has a master password and no passkey, and A is an asking device of its person. The person is in the company `보기 회사`. The vault of D2 holds, each without an environment, a `level` and a `confirmation`, the key `first` without a type, `panel` with `type: service-management` and `meter` with `type: usage-fees`, which are of the person, and the key `ledger` without a type, which is of `보기 회사`. A question of A holds `true` as `takesOpensFor`, 480 as `keyMinutes` and 15 as `askedMinutes`. D2 keeps no settings yet, and the server gives the starting settings for the person and for `보기 회사`. "The person sets" means a change on the web of the settings of the person, and "D2 follows" that D2 read those settings, and that the person confirmed them there where they are looser. A card is that of the popup of D2. All of this holds unless a scenario says otherwise.

## Requirements

### Requirement: A device reads the settings for a card with keys and for `승인`

The device SHALL send `GET /api/key-confirmation` when the popup asks for the approvals and one of a run waits whose asking device is confirmed, before it shows the card, and on a press of `승인` at such a card, before it makes the answer. It SHALL send it at no other time, except once at an opening of the popup on a connected Mac, as the spec `settings-on-a-mac` says, in a match that found a permission, as the spec `permissions-of-the-extension` says, before a device allows an offered key to the computer that offered it, as the spec `keys-offered-by-a-computer` says, and from the page of the account at a press of `키 허용` and of `저장` in the step that it opens, as the spec `keys-of-a-mac` says. The request of the popup and that of a match SHALL be one of those that stand for the requests of one match by the requirement "A device whose clock is off asks with the time of the server" of the spec `approvals-in-the-extension`.

#### Scenario: A card and a press

- **WHEN** A asks for `first`, the popup is opened, and the person presses `승인` before the popup asks for the approvals again
- **THEN** D2 sent the request once before the card appeared and once between the press and the `PUT /api/approvals/<id>`

#### Scenario: A setting that changes while the card stands

- **WHEN** the card of `first` stands in the popup, and the person sets 1 hour as `usual`
- **THEN** the card shows `1시간 동안 열려요` after the next time that the popup asked for the approvals

#### Scenario: Nothing that needs the settings

- **WHEN** the computer of D2 holds no connection of the commands, and the popup is open for 15 seconds while no approval waits, in a second run while one of a login waits, in a third while one of a run waits whose asking device has a seal of another key, and in a fourth the popup stays closed for a minute while A asks for `first`
- **THEN** D2 sent no `GET /api/key-confirmation`

#### Scenario: The other presses

- **WHEN** the person presses `거절` at a card for `first`, in a second run `이유 보내기` at one for `absent`, which the vault of D2 does not hold, and in a third `승인` at one for a login for `https://shop.example`, for which the vault of D2 holds one login
- **THEN** D2 sent no `GET /api/key-confirmation` between the press and the `PUT /api/approvals/<id>`

#### Scenario: A clock ten minutes ahead

- **WHEN** the clock of D2 is ten minutes ahead, the person sets 1 hour as `usual`, and A asks for `first`
- **THEN** the card shows `1시간 동안 열려요`, and D2 is still connected

#### Scenario: A press with a clock ten minutes ahead

- **WHEN** the clock of D2 is ten minutes ahead, the card of `first` shows `8시간 동안 열려요`, the person sets 1 hour as `usual`, and presses `승인` before the card was drawn again
- **THEN** no answer was sent, the card shows `1시간 동안 열려요`, and D2 is still connected

#### Scenario: A match that found a permission

- **WHEN** `first` is allowed to A, D2 matches with the popup closed, and D2 matches once more after the permission ended
- **THEN** D2 sent the request once in the first match and not in the second

#### Scenario: The step of the keys of a Mac

- **WHEN** the person opens the page of the account of D2, presses `키 허용` at A, ticks `first`, presses `저장` and gives the passkey, then opens the step again, unticks `first` and presses `저장`, and opens it once more and presses `취소`
- **THEN** D2 sent the request once at each press of `키 허용`, once after the passkey was given, once at the second `저장`, and at no other step of these

#### Scenario: A match that found an offer

- **WHEN** A offered a key that the account holds by now and whose permission no device sent, D2 matches with the popup closed, and D2 matches once more
- **THEN** D2 sent the request once in the first match and not in the second

#### Scenario: An offer that waits

- **WHEN** A offered a key whose name another key of D2 has, and D2 matches with the popup closed
- **THEN** D2 did not send the request

### Requirement: An answer with the settings has one form

The device SHALL take an answer as one with the settings when it is a JSON object whose `person` holds the three parts and whose `companies` is a list of objects, each with the three parts and the identifier of a company as `company`, when each period has the form of a period and is at most 3650 days long, and when each `importantTypes` is a list of texts. It SHALL pass over a further field, and over a text of `importantTypes` that is none of the six types. Every other answer SHALL count as one without the settings.

#### Scenario: The longest and the shortest periods

- **WHEN** D2 follows for the person, one after the other, 1 `hour`, 3650 `day`, 121 `month` and 10 `year` as `usual`, and 1 `minute` and 10 `year` as `important`, and A asks for `first` and `panel` each time
- **THEN** the card shows each of these periods at its key

#### Scenario: Each fault

- **WHEN** D2 follows 1 hour as `usual`, A asks for `first`, and the server answers with a `count` of 0, of 1.5 and of `"8"`, with 11 `year`, with the unit `week`, with a `usual` in `minute` and one as each use, with `{"each": "day"}` as `important`, without `usual`, without `important`, without `importantTypes`, with the text `customer-data` as `importantTypes` and with a list that holds the number 7 beside the four types, without `person`, without `companies`, with a company without an identifier, with a fault in the settings of the company alone, and with a text that is no JSON
- **THEN** each time the card shows `1시간 동안 열려요`

#### Scenario: What a later server adds

- **WHEN** the server gives 1 hour as `usual`, a further field `note` beside the parts and the word `robots` beside the four types, and A asks for `first` and `panel`
- **THEN** the card shows `1시간 동안 열려요` at `first` and `중요한 키` at `panel` alone

### Requirement: A key follows the settings of its owner

A key whose entry has the field `company` SHALL follow the settings of that company, and each other key those of the person. The settings of the one SHALL change nothing at a key of the other.

#### Scenario: A key of a company beside one of the person

- **WHEN** D2 follows 1 hour as `usual` for the person and 2 hours for `보기 회사`, and A asks for `first` and `ledger`
- **THEN** the card shows `1시간 동안 열려요` at `first` and `2시간 동안 열려요` at `ledger`

#### Scenario: Keys of two companies

- **WHEN** the person is in a second company too, whose key `chart` without a type the vault of D2 holds, D2 follows 2 hours as `usual` for `보기 회사` and 3 hours for the second one, and A asks for `ledger` and `chart`
- **THEN** the card shows `2시간 동안 열려요` at `ledger` and `3시간 동안 열려요` at `chart`

#### Scenario: A type that is important for one owner

- **WHEN** the person adds `usage-fees` to the important types, the vault of D2 holds a second key with that type, `gauge`, which is of `보기 회사`, and A asks for `meter` and `gauge`
- **THEN** the card shows `중요한 키` at `meter` alone

### Requirement: A key that the vault changes by itself opens for 7 days at the most

A key whose entry holds `change`, as the spec `keys-that-the-vault-changes` gives the field, SHALL open for the shorter of its period and 7 days, on the card and in the answer. The card SHALL show `7일 동안 열려요` for a period that this shortens, and no reason. Each use SHALL stay each use.

#### Scenario: A longer period

- **WHEN** D2 follows 30 days as `usual`, the entry of `first` holds `change` with 30 days, A asks for `first` and `meter`, and the person presses `승인`
- **THEN** the card showed at `first` its name and `7일 동안 열려요` and nothing else, and at `meter` `30일 동안 열려요`, and the answer gives 10,080 minutes for `first` and 43,200 for `meter`

#### Scenario: A longer period of an asked key

- **WHEN** D2 follows 1 month as `important`, the entry of `panel` holds `change` with 90 days, and A asks for `panel`
- **THEN** the card shows `중요한 키` and `7일 동안 열려요`

#### Scenario: A period that is not longer

- **WHEN** D2 follows 24 hours as `usual`, in a second run 168 hours, the entry of `first` holds `change`, and A asks for `first`
- **THEN** the card shows `24시간 동안 열려요`, and in the second run `168시간 동안 열려요`

#### Scenario: Each use of a key that the vault changes

- **WHEN** D2 follows each use as `important`, the entry of `panel` holds `change`, A asks for `panel`, and the person presses `승인`
- **THEN** the card showed `이번 명령에만 열려요. 쓸 때마다 물어요`, and the answer gives `panel` for each use

### Requirement: The starting settings hold for an owner that the device knows no settings of

A device that follows no settings for an owner SHALL follow the starting settings for that owner, whatever minutes a question with `true` as `takesOpensFor` gives. A device that is not connected SHALL follow them for each owner.

#### Scenario: No kept settings and no server

- **WHEN** the server answers `GET /api/key-confirmation` with 404, and in a second run not at all, and A asks for `first` and `panel`
- **THEN** the card shows `8시간 동안 열려요` at `first`, and `중요한 키` and `15분 동안 열려요` at `panel`

#### Scenario: A company that no answer named

- **WHEN** the answer names no company, the person set 1 hour as `usual`, and A asks for `ledger`
- **THEN** the card shows `8시간 동안 열려요` at `ledger`

#### Scenario: A device that is not connected

- **WHEN** D2 follows settings of the person in which `usage-fees` is an important type, another device ends D2, D2 learned of it, and the person opens the edit screen of `meter` in the popup of D2
- **THEN** the first choice of `쓸 때 확인` reads `종류대로 (보통 키)`

#### Scenario: Keys of a company on a device that is not connected

- **WHEN** a device that was never connected holds a vault file from a backup with two keys of `보기 회사` without an environment, one with `type: service-management` and one with `type: usage-fees`, and the person opens the edit screens of the two
- **THEN** the first choice of `쓸 때 확인` reads `종류대로 (중요한 키)` at the first and `종류대로 (보통 키)` at the second

#### Scenario: A question with other minutes

- **WHEN** the server answers `GET /api/key-confirmation` with 404, and the question of A for `first` and `panel` gives 60 as `keyMinutes` and 5 as `askedMinutes`
- **THEN** the card shows `8시간 동안 열려요` at `first` and `15분 동안 열려요` at `panel`

### Requirement: A part that is not looser counts at the reading that brings it

At each reading the device SHALL compare each part of each owner with the one that it follows, and from then on follow the stricter of the two, or the new one when neither is looser. It SHALL ask the person nothing for that.

#### Scenario: A shorter period

- **WHEN** the person sets 1 hour as `usual`, and A asks for `first`
- **THEN** the first card after it shows `1시간 동안 열려요`, and nothing waits for a confirmation

#### Scenario: Each use in the place of a period

- **WHEN** the person sets each use as `important`, and A asks for `panel`
- **THEN** the first card after it shows `이번 명령에만 열려요. 쓸 때마다 물어요`, and nothing waits for a confirmation

#### Scenario: A type that becomes important

- **WHEN** the person adds `usage-fees` to the important types, and A asks for `meter`
- **THEN** the first card after it shows `중요한 키` and `15분 동안 열려요`, and nothing waits for a confirmation

#### Scenario: One length in another unit

- **WHEN** D2 follows 24 hours as `usual`, the person sets 1 day, and A asks for `first`
- **THEN** the first card after it shows `1일 동안 열려요`, and nothing waits for a confirmation

#### Scenario: A stricter part beside a looser one

- **WHEN** the person sets in one save 1 hour as `usual` and 1 hour as `important`, and A asks for `first` and `panel`
- **THEN** the first card after it shows `1시간 동안 열려요` at `first` and `15분 동안 열려요` at `panel`

#### Scenario: A type that goes and one that comes

- **WHEN** the person adds `usage-fees` to the important types and takes `service-management` out in one save, and A asks for `meter` and `panel`
- **THEN** the first card after it shows `중요한 키` at both

#### Scenario: A type that becomes important where asked keys open for longer

- **WHEN** D2 follows 1 hour as `usual` and 1 day as `important`, the person adds `usage-fees` to the important types, and A asks for `meter`
- **THEN** the first card after it shows `중요한 키` and `1일 동안 열려요`, and nothing waits for a confirmation

#### Scenario: A shorter period of a company

- **WHEN** 1 hour is set as `usual` for `보기 회사`, and A asks for `first` and `ledger`
- **THEN** the first card after it shows `8시간 동안 열려요` at `first` and `1시간 동안 열려요` at `ledger`, and nothing waits for a confirmation

### Requirement: A looser part waits until the person confirmed it on the device

A part of the last reading that is looser than the one that the device follows SHALL wait, and count on that device from the confirmation of the person there on. The confirmation on one device SHALL count on no other.

#### Scenario: A longer period

- **WHEN** the person sets 30 days as `usual`, A asks for `first`, the person confirms the setting on D2, and A asks for `first` again
- **THEN** the first card shows `8시간 동안 열려요`, and the second `30일 동안 열려요`

#### Scenario: A longer period for asked keys

- **WHEN** the person sets 1 hour as `important`, A asks for `panel`, the person confirms the setting on D2, and A asks for `panel` again
- **THEN** the first card shows `15분 동안 열려요`, and the second `1시간 동안 열려요`

#### Scenario: A period in the place of each use

- **WHEN** D2 follows each use as `important`, the person sets 15 minutes, A asks for `panel`, the person confirms the setting on D2, and A asks for `panel` again
- **THEN** the first card shows `이번 명령에만 열려요. 쓸 때마다 물어요`, and the second `15분 동안 열려요`

#### Scenario: A type that is no longer important

- **WHEN** the person takes `service-management` out of the important types, A asks for `panel`, the person confirms the setting on D2, and A asks for `panel` again
- **THEN** the first card shows `중요한 키` and `15분 동안 열려요`, and the second `8시간 동안 열려요` without `중요한 키`

#### Scenario: A type that is no longer important where asked keys open for longer

- **WHEN** D2 follows 1 hour as `usual` and 1 day as `important`, the person takes `service-management` out of the important types, A asks for `panel`, the person confirms the setting on D2, and A asks for `panel` again
- **THEN** the first card shows `중요한 키` and `1일 동안 열려요`, and the second `1시간 동안 열려요` without `중요한 키`

#### Scenario: Two devices

- **WHEN** the person sets 30 days as `usual` and confirms it on D2, and A asks for `first`
- **THEN** the card on D2 shows `30일 동안 열려요`, and that on another connected device of the person `8시간 동안 열려요`

#### Scenario: A way back to a longer period

- **WHEN** D2 follows 1 hour as `usual`, the person sets 8 hours again, and A asks for `first`
- **THEN** the card shows `1시간 동안 열려요` until the person confirmed the setting on D2

#### Scenario: A looser setting that is taken back

- **WHEN** the person sets 30 days as `usual`, a card appeared on D2, the person sets 8 hours again, and the popup asks for the approvals again
- **THEN** nothing waits for a confirmation, and the card shows `8시간 동안 열려요`

### Requirement: The first reading is compared with the starting settings

A device that has followed no settings for an owner SHALL compare what it reads for that owner with the starting settings.

#### Scenario: A device that was just connected

- **WHEN** the person set 30 days as `usual` and each use as `important` before D2 was connected, and A asks for `first` and `panel`
- **THEN** the first card on D2 shows `8시간 동안 열려요` at `first` and `이번 명령에만 열려요. 쓸 때마다 물어요` at `panel`, and the 30 days wait for a confirmation

#### Scenario: A company and the types on a device that was just connected

- **WHEN** before D2 was connected, 30 days were set as `usual` for `보기 회사`, and the person added `usage-fees` to the important types and took `service-management` out, and A asks for `ledger`, `meter` and `panel`
- **THEN** the first card on D2 shows `8시간 동안 열려요` at `ledger` and `중요한 키` at `meter` and at `panel`, and the 30 days of the company and the type that was taken out wait for a confirmation

### Requirement: A company that the server names no longer gets nothing looser

When an answer with the settings does not name a company whose settings the device follows, the device SHALL follow for it, of each part, the stricter of what it followed and the starting settings, and nothing of that company SHALL wait for a confirmation.

#### Scenario: Looser and stricter than the starting settings

- **WHEN** D2 follows for `보기 회사` 30 days as `usual` and each use as `important`, its vault holds the key `safe` of that company with `confirmation: important`, the next answer names no company, and A asks for `ledger` and `safe`
- **THEN** the card shows `8시간 동안 열려요` at `ledger` and `이번 명령에만 열려요. 쓸 때마다 물어요` at `safe`, and the popup does not show `키 확인 설정이 바뀌었어요`

#### Scenario: The types

- **WHEN** D2 follows for `보기 회사` settings in which `usage-fees` is an important type and `service-management` is none, its vault holds the keys `gauge` with `type: usage-fees` and `board` with `type: service-management` of that company, each without an environment, the next answer names no company, and A asks for `gauge` and `board`
- **THEN** the card shows `중요한 키` at both

#### Scenario: A part that waited before

- **WHEN** 30 days as `usual` wait for `보기 회사`, the popup shows `키 확인 설정이 바뀌었어요`, the next answer names no company, and A asks for `ledger`
- **THEN** the card shows `8시간 동안 열려요` at `ledger`, and the popup no longer shows the sentence

### Requirement: The device keeps the settings sealed under the key of the file

The device SHALL keep in `chrome.storage.local` what it follows and what waits, for each owner, as one ciphertext of AES-256-GCM under the key of the file, with the identifier of the vault and that of the device in the associated data. A ciphertext that does not open so, or that opens to another form, SHALL count as none. An earlier ciphertext of the same vault and the same device that is put back SHALL count as the one that the device keeps.

#### Scenario: The storages

- **WHEN** D2 follows 1 hour as `usual` for the person and for `보기 회사`, 1 hour as `important` waits for each of the two, and the storages of the extension are read
- **THEN** none holds `usual` or `importantTypes` in clear, in base64 or in base64url

#### Scenario: The kept bytes opened outside the extension

- **WHEN** D2 follows 1 hour as `usual` for the person and for `보기 회사`, 1 hour as `important` waits for each of the two, and a program that is not the extension opens the kept ciphertext with AES-256-GCM, the key of the file and the identifiers of the vault and of D2, in a second run with the identifier of another vault and in a third with that of another device
- **THEN** in the first run it opens to what D2 follows and what waits for the person and for `보기 회사`, and in the two others it does not open

#### Scenario: Settings that another program writes

- **WHEN** D2 follows 1 hour as `usual`, what it keeps is replaced by settings in clear that give 10 years, in a second run by its own bytes with one byte changed, in a third by settings that were sealed under the same key of the file with the identifier of another device, in a fourth by settings that were sealed as D2 seals them and give a `count` of 0 as `usual`, and in a fifth it is taken away, the server does not answer, and A asks for `first`
- **THEN** each time the card shows `8시간 동안 열려요`

#### Scenario: An earlier copy that is put back

- **WHEN** D2 followed 30 days as `usual`, which the person had confirmed there, follows 1 hour since the person set it, what D2 kept at the time of the 30 days is put back, the server does not answer, and A asks for `first`
- **THEN** the card shows `30일 동안 열려요`

#### Scenario: A browser that is started again

- **WHEN** the person confirmed 30 days as `usual` on D2, Chrome is started again, the vault is opened, the server answers `GET /api/key-confirmation` with 503, and A asks for `first`
- **THEN** the card shows `30일 동안 열려요`

### Requirement: The kept settings go with the connection

When the connection of the device leaves its storage, the kept settings SHALL leave it too.

#### Scenario: A device that ends itself and connects again

- **WHEN** D2 follows 1 hour as `usual`, the person ends D2 on its page of the account and connects it again, the server answers `GET /api/key-confirmation` with 503, and A asks for `first`
- **THEN** after the end the storage of D2 holds nothing of the settings, and the card shows `8시간 동안 열려요`

### Requirement: A device that gets no settings follows those that it keeps

When a reading brings no answer with the settings within 3 seconds, the device SHALL go on with the settings that it follows, show the card or give the answer by them, change nothing of what it keeps, and tell the person nothing of it. An answer 401 is that of the next requirement.

#### Scenario: A server that gives no settings

- **WHEN** D2 follows 1 hour as `usual`, the server answers `GET /api/key-confirmation` with 503, in a second run with 404 and in a third not at all, A asks for `first`, and the person presses `승인`
- **THEN** each time the card appeared within 5 seconds after the popup was opened, shows `1시간 동안 열려요` and no message on the settings, and the answer gives 60 minutes for `first`

#### Scenario: A part that waits

- **WHEN** 30 days as `usual` wait, the server then answers `GET /api/key-confirmation` with 503, A asks for `first`, and the options page is opened
- **THEN** the card shows `8시간 동안 열려요`, and the options page `보통 키: 8시간 → 30일`

### Requirement: A device that the server refuses the settings is no longer connected

For an answer 401 to `GET /api/key-confirmation` the device SHALL do what the requirement "A device whose connection the server refuses asks for no more approvals" of the spec `approvals-in-the-extension` says of the requests there.

#### Scenario: A device that was ended

- **WHEN** the popup shows a card for `first`, the person presses `승인`, and the server recognizes D2 no longer from the `GET /api/key-confirmation` on that follows the press, and the popup stays open for 35 seconds after it
- **THEN** no answer was sent, the connection of D2 is marked as ended, the popup shows `이 기기의 연결이 끊겼어요`, and D2 sent after that request no `GET /api/approvals` and no `GET /api/key-confirmation`

### Requirement: The popup says that a looser setting waits

While a part waits for a confirmation, the popup of the open vault SHALL show `키 확인 설정이 바뀌었어요` with the button `바뀐 설정 보기`, below the cards and above the list of the entries. Its coming and going SHALL move no button of a card, and each card SHALL be answerable while it stands there.

#### Scenario: A card and a setting that waits

- **WHEN** the person sets 30 days as `usual`, A asks for `first`, the popup is opened, and the person presses `승인`
- **THEN** the popup showed the card, below it the sentence with the button and below that the first entry, `승인` stood in one place before and after the sentence appeared, and the card shows `승인했어요`

#### Scenario: A sentence that goes

- **WHEN** 30 days as `usual` wait, the popup shows a card for `first` and the sentence, and the person sets 8 hours again
- **THEN** after the next time that the popup asked for the approvals the sentence is gone, and `승인`, `거절` and `명령 연결 끊기` stand where they stood before

#### Scenario: A popup without a card

- **WHEN** a part waits since an earlier card, no approval waits, and the popup is opened
- **THEN** it shows the sentence with the button above the list

#### Scenario: Nothing waits

- **WHEN** the person sets 1 hour as `usual`, and the popup shows a card for `first`
- **THEN** the popup shows no such sentence

### Requirement: `바뀐 설정 보기` opens the options page

On a press of `바뀐 설정 보기` the popup SHALL open the options page in a new tab at `#key-settings` and close itself. It SHALL ask for no passkey and no password itself.

#### Scenario: The press of the button

- **WHEN** a part waits, and the person presses `바뀐 설정 보기`
- **THEN** a new tab is opened at `options/options.html#key-settings`, the popup is closed, and it asked for no passkey and showed no field for a password

### Requirement: The options page shows what a waiting setting would change

While a part waits and the vault is open, the options page SHALL show a card with the heading `키 확인 설정이 바뀌었어요` and the text `웹에서 키를 덜 자주 묻도록 바꿨어요. 확인하면 이 기기가 바뀐 설정을 따라요. 그때까지는 더 자주 묻는 쪽을 따라요`. For each owner with a waiting part the card SHALL show `내 개인 키`, or the name of the company as the list of the popup shows it, each waiting part as this table gives it, and the button `바뀐 설정 따르기`. A period SHALL be told by its count and its unit, as on the card of an approval, and each use as `쓸 때마다`.

| Part | Text |
| --- | --- |
| `usual` | `보통 키: <what the device follows> → <what waits>` |
| `important` | `중요한 키: <what the device follows> → <what waits>` |
| `importantTypes` | `보통 키가 되는 종류: <the names of the types that would be important no longer>` |

#### Scenario: Each part of the person

- **WHEN** D2 follows each use as `important`, the person sets 30 days as `usual` and 15 minutes as `important` and takes `customer-data` and `server-secrets` out of the important types, a card appeared on D2 after it, and the options page is opened
- **THEN** it shows the card with the heading `키 확인 설정이 바뀌었어요` and the text `웹에서 키를 덜 자주 묻도록 바꿨어요. 확인하면 이 기기가 바뀐 설정을 따라요. 그때까지는 더 자주 묻는 쪽을 따라요`, and under `내 개인 키` the lines `보통 키: 8시간 → 30일`, `중요한 키: 쓸 때마다 → 15분` and `보통 키가 되는 종류: 고객 데이터, 서버 비밀값`, and one button `바뀐 설정 따르기`

#### Scenario: A part that does not wait

- **WHEN** the person sets 30 days as `usual` and 5 minutes as `important`, a card appeared on D2 after it, and the options page is opened
- **THEN** it shows `보통 키: 8시간 → 30일` and no line on `중요한 키`

#### Scenario: Two owners

- **WHEN** 30 days as `usual` wait for the person and for `보기 회사`, and the options page is opened
- **THEN** it shows `내 개인 키` and `보기 회사`, each with its line and a button of its own

#### Scenario: Nothing waits

- **WHEN** the options page is opened at `#key-settings` while nothing waits
- **THEN** it shows no such card

#### Scenario: A locked vault

- **WHEN** a part waits, and the options page is opened at `#key-settings` on the locked vault, which the person then opens there
- **THEN** it shows the card after the opening and not before

### Requirement: A passkey or the master password confirms a waiting setting

On a press of `바뀐 설정 따르기` the options page SHALL ask for a usable passkey of the vault, and SHALL take the confirmation when what the passkey gives opens the key of the file. On a vault without a usable passkey the card SHALL hold the field `마스터 비밀번호`, and the page SHALL take the confirmation when the password opens the key of the file. After the confirmation the device SHALL follow each waiting part of the owner whose button was pressed, and of no other, and the page SHALL show `이제 바뀐 설정을 따라요`.

#### Scenario: A vault with a passkey

- **WHEN** the vault of D2 has a usable passkey, 30 days as `usual` wait, and the person presses `바뀐 설정 따르기` and gives the passkey
- **THEN** the card had no field for a password, the passkey was asked once with `required` for the user verification, the page shows `이제 바뀐 설정을 따라요` and no longer the line, and the next card of an approval shows `30일 동안 열려요` at `first`

#### Scenario: A vault without a passkey

- **WHEN** 30 days as `usual` wait, and the person types the master password into the field of the card and presses `바뀐 설정 따르기`
- **THEN** no passkey was asked, the page shows `이제 바뀐 설정을 따라요`, and the next card of an approval shows `30일 동안 열려요` at `first`

#### Scenario: Several parts of one owner

- **WHEN** the vault of D2 holds the key `safe` of the person with `confirmation: important`, 30 days as `usual`, 1 hour as `important` and the types without `service-management` wait, the person types the master password and presses `바뀐 설정 따르기` once, and A asks for `first`, `safe` and `panel`
- **THEN** the options page shows `이제 바뀐 설정을 따라요` and none of the three lines, and the card of the approval `30일 동안 열려요` at `first`, `1시간 동안 열려요` at `safe`, and `30일 동안 열려요` without `중요한 키` at `panel`

#### Scenario: One owner of two

- **WHEN** 30 days as `usual` wait for the person and for `보기 회사`, the person confirms those of `내 개인 키`, and A asks for `first` and `ledger`
- **THEN** the options page shows `보기 회사` alone, and the card of the approval `30일 동안 열려요` at `first` and `8시간 동안 열려요` at `ledger`

### Requirement: The master password takes the place of a passkey that was not given or opens nothing

When the passkey is not given at a confirmation or does not open the key of the file, and the vault has a master password, the card SHALL show the field `마스터 비밀번호`, and a press of `바뀐 설정 따르기` with the field filled SHALL take the password and ask for no passkey.

#### Scenario: A passkey that is on another device

- **WHEN** the vault of D2 has a master password and a usable passkey that no authenticator at D2 holds, 30 days as `usual` wait, the person presses the button, ends the question of Chrome, types the master password and presses again
- **THEN** the card showed the field after the first press and not before, no passkey was asked at the second, and the page shows `이제 바뀐 설정을 따라요`

#### Scenario: A passkey that does not open the key of the file

- **WHEN** the vault of D2 has a master password and a usable passkey whose slot in the file was changed, 30 days as `usual` wait, the person presses the button, gives the passkey, types the master password and presses again
- **THEN** the card showed the field after the first press and not before, no passkey was asked at the second, and the page shows `이제 바뀐 설정을 따라요`

#### Scenario: A vault by a passkey alone

- **WHEN** the vault of D2 has a passkey and no master password, a part waits, and the person presses the button and ends the question of Chrome
- **THEN** the card shows no field for a password, and the button can be pressed again

### Requirement: A confirmation that does not hold leaves the settings as they are

When the passkey is not given or does not open the key of the file, the page SHALL show `패스키를 확인하지 못해서 설정을 그대로 두었어요`, and for a wrong password `비밀번호가 맞지 않아요. 다시 입력해 주세요`. Each time the device SHALL follow what it followed, and the part SHALL go on waiting.

#### Scenario: Each fault

- **WHEN** 30 days as `usual` wait on a vault with a passkey and a master password, and the person ends the question of Chrome, in a second run gives a passkey whose slot in the file was changed, and in a third ends the question and then gives a wrong password
- **THEN** the page shows the first sentence in the first two runs and the second one at the end of the third, still shows `보통 키: 8시간 → 30일`, and the next card of an approval shows `8시간 동안 열려요` at `first`

### Requirement: A lock ends a confirmation

When the vault locks before a confirmation was taken, the device SHALL follow what it followed, also when the passkey is given after it, and the page SHALL show the locked vault and no sentence of the step.

#### Scenario: A lock while the page waits

- **WHEN** the vault locks after the press of `바뀐 설정 따르기` and before the passkey is given, and the passkey is then given
- **THEN** the page shows the locked vault and none of the sentences, and after the next opening of the vault a card of an approval shows `8시간 동안 열려요` at `first`

### Requirement: A confirmation counts for what the page showed

When what waits for the owner is at the confirmation no longer what the card of the options page showed at the press, the device SHALL follow what it followed, and the page SHALL draw the card anew and show `설정이 다시 바뀌어서 그대로 두었어요. 바뀐 내용을 확인하고 다시 눌러 주세요`.

#### Scenario: A setting that changed again

- **WHEN** the options page shows `보통 키: 8시간 → 30일`, the person sets 10 years, a card for `first` appears in the popup, and the person confirms on the page that stood open
- **THEN** the page shows the sentence and `보통 키: 8시간 → 10년`, and the next card of an approval shows `8시간 동안 열려요` at `first`

#### Scenario: A setting that changes while the passkey is asked

- **WHEN** the vault of D2 has a usable passkey, the options page shows `보통 키: 8시간 → 30일`, the person presses `바뀐 설정 따르기`, D2 reads for a card in an open popup the 10 years that were set meanwhile, and the person then gives the passkey
- **THEN** the page shows the sentence and `보통 키: 8시간 → 10년`, and the next card of an approval shows `8시간 동안 열려요` at `first`
