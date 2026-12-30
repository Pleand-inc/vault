## MODIFIED Requirements

### Requirement: The app shows a card as the extension does

For each approval that waits the app SHALL show what these requirements of the spec `approvals-in-the-extension` say: "The popup shows who asks for which key", "The card takes the level of a key from the vault of its device", "The card says for how long each key opens", "The popup offers no answer to an asking device that is not confirmed", "A question of a login names the page and the minutes", "The popup shows which Mac asks for a login for which site", "The card lists the logins of its device that fit the page", "The card shows each login by its name and its user name" and "The card says that the vault of its device holds no login for the site". The card SHALL have no button `명령 연결 끊기`. In the place of what the spec `keys-for-commands` says, an asked key SHALL be for the app a key whose entry holds the `level` `asked`, and no other, whatever the `type` and the `confirmation` of the entry hold. The app SHALL call it `쓸 때마다 묻는 키`, and take an entry with either field as it takes one without. In the place of the settings of the spec `settings-of-the-keys`, which the app does not read, the minutes of the question SHALL say for how long a key opens: `askedMinutes` for an asked key and `keyMinutes` for another, told in hours and minutes without a part that is 0, in `<length> 동안 열려요`. The app SHALL take a question of a run with `takesOpensFor` as it takes one without.

#### Scenario: A run

- **WHEN** A asks for `first` and for `records` of `production` for the program `deploy`
- **THEN** the card shows `작업실 맥의 명령이 키를 쓰려고 해요`, `deploy`, `first` with `8시간 동안 열려요`, `records (production)` with `15분 동안 열려요` and `쓸 때마다 묻는 키`, `방금`, and as its buttons `승인` and `거절` alone

#### Scenario: A login

- **WHEN** A asked for a login for `https://shop.example` 2 minutes ago
- **THEN** the card shows `작업실 맥의 Chrome이 로그인하려고 해요`, `shop.example`, `2분 전`, `15분 동안 다시 묻지 않고 채워요`, `본점` with `main`, no password, and as its buttons `승인` and `거절` alone

#### Scenario: An asking device of the server

- **WHEN** the server gives an approval of an asking device whose seal does not hold
- **THEN** the app shows `확인할 수 없는 승인 요청이 있어요. 회사 계정 페이지에서 명령을 연결한 Mac을 확인해 주세요`, nothing of the question, and no button to answer it

#### Scenario: The scenarios of the extension

- **WHEN** the scenarios of those nine requirements are run with the app, other than those that rest on a `type`, on a `confirmation`, on the words `중요한 키` or on what a person set of `usual` and of `important`
- **THEN** each holds, but for the button `명령 연결 끊기`

#### Scenario: The minutes of the question

- **WHEN** the person set 30 days as `usual` and each use as `important` on the web, and A asks for `first` and for `records` of `production` with a question that gives 90 as `keyMinutes`, 5 as `askedMinutes` and `true` as `takesOpensFor`, and in a second run no `takesOpensFor`
- **THEN** each time the card shows `1시간 30분 동안 열려요` at `first` and `5분 동안 열려요` at `records`, and P sent no `GET /api/key-confirmation`

#### Scenario: Keys with a type or a choice on the card

- **WHEN** the account holds, each without an environment, the key `panel` with `type: service-management` and no `level`, the key `pages` with `confirmation: important` and no `level`, the key `letters` with `level: asked` and `confirmation: usual`, and the key `old` with `type: other`, the number 7 as its `confirmation` and no `level`, and the key `signing` of `production` with `type: server-secrets` and no `level`, and A asks for the five
- **THEN** the card shows `8시간 동안 열려요` at `panel`, `pages`, `old` and `signing (production)`, `15분 동안 열려요` at `letters`, `쓸 때마다 묻는 키` at `letters` alone, and nowhere `중요한 키`

### Requirement: `승인` on the app gives what the extension would give

On a press of `승인` the app SHALL send one `PUT /api/approvals/<id>` with the answer that these requirements of the spec `approvals-in-the-extension` say: "`승인` gives the keys of the question from the vault of the device", "An answer is sealed for one question and one asking device", "An answer with keys holds what a run needs of each", "`승인` at an approval of a login gives one login" and "An answer with a login holds its address, its user name and its password". In the place of what the spec `keys-for-commands` says, an asked key SHALL be for the app a key whose entry holds the `level` `asked`, and no other, whatever the `type` and the `confirmation` of the entry hold. The app SHALL take an entry with either field as it takes one without. Its answer SHALL hold the eight fields of a key without `opensFor`.

#### Scenario: A run that goes on

- **WHEN** a command of the Mac of A waits for `first` and `second`, and the person presses `승인` on P
- **THEN** the card shows `승인했어요`, and the command starts with the two values and with no other key

#### Scenario: A login that is filled

- **WHEN** the Chrome of the Mac of A waits for a login for `https://shop.example`, and the person presses `승인` on P
- **THEN** the form is filled with the user name and the password of `본점`

#### Scenario: The scenarios of the extension

- **WHEN** the scenarios of those five requirements are run with the app, other than those that rest on a `type`, on a `confirmation`, on the words `중요한 키` or on what a person set of `usual` and of `important`
- **THEN** each holds, but for the field `opensFor`

#### Scenario: The minutes of a key that the app gave

- **WHEN** the person set 30 days as `usual` on the web, a run of `first` got its approval on P, and runs of `first` are started 470 and 481 minutes after it
- **THEN** the first of the two asks nobody, and the second adds an approval

#### Scenario: Keys with a type or a choice in the answer

- **WHEN** the account holds, each without an environment, the key `panel` with `type: service-management` and no `level`, the key `pages` with `confirmation: important` and no `level`, the key `letters` with `level: asked` and `confirmation: usual`, and the key `old` with `type: other`, the number 7 as its `confirmation` and no `level`, and the key `signing` of `production` with `type: server-secrets` and no `level`, A asks for the five, and the person presses `승인`
- **THEN** the answer opens to five objects, `panel`, `pages`, `old` and `signing` with `open` as `level` and `letters` with `asked`, and none holds a `type` or a `confirmation`

### Requirement: A press rests on the account as it stands at the press

On a press of `승인` and of `이유 보내기` the app SHALL do what the requirement "A press rests on the vault as it stands at the press" of the spec `approvals-in-the-extension` says, without the settings of the spec `settings-of-the-keys` and with `금고가 바뀌어서 아무것도 보내지 않았어요. 키를 확인하고 다시 눌러 주세요` as its sentence for a run, and for that read `GET /api/entries` and the ciphertext of each entry whose version differs from the held one, and of no other. When it cannot read them, it SHALL send no answer, and the card SHALL show `지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요`. In the place of what the spec `keys-for-commands` says, an asked key SHALL be for the app a key whose entry holds the `level` `asked`, and no other, whatever the `type` and the `confirmation` of the entry hold. The app SHALL take an entry with either field as it takes one without.

#### Scenario: A value that changed while the card stood

- **WHEN** the value of `first` is changed on a computer while P shows its card, and the person presses `승인`
- **THEN** the ciphertext of `first` alone was read, and one answer is sent, which holds the new value

#### Scenario: A setting that changed on the web while the card stood

- **WHEN** P shows a card for `first` and for `records` of `production`, 1 hour is set as `usual` and each use as `important` on the web, and the person presses `승인`
- **THEN** one answer is sent, which gives the two keys without `opensFor`, the card shows `승인했어요`, and P sent no `GET /api/key-confirmation`

#### Scenario: A key that was deleted while the card stood

- **WHEN** `first` is deleted on a computer while P shows its card, and the person presses `승인`
- **THEN** no answer is sent, and the card shows that this device has no such key, `이유 보내기`, and `금고가 바뀌어서 아무것도 보내지 않았어요. 키를 확인하고 다시 눌러 주세요`

#### Scenario: A user name that changed while the card stood

- **WHEN** the user name of `본점` is changed on a computer while P shows its card, and the person presses `승인`
- **THEN** no answer is sent, and the card shows the new user name and `금고가 바뀌어서 아무것도 보내지 않았어요. 계정을 확인하고 다시 눌러 주세요`

#### Scenario: Entries that cannot be read

- **WHEN** the person presses `승인`, in a second run `이유 보내기`, and the server answers `GET /api/entries` with 503
- **THEN** each time no answer is sent, the card shows that sentence, and its buttons can be pressed

#### Scenario: A changed entry whose ciphertext cannot be read

- **WHEN** the value of `first` is changed on a computer while P shows its card, the person presses `승인`, and the server answers `GET /api/entries` without identifiers rightly and the one that names `first` with 503
- **THEN** no answer is sent, and the card shows `지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요`

#### Scenario: The scenarios of the extension

- **WHEN** the scenarios of that requirement are run with the app, other than those that rest on a `type`, on a `confirmation`, on the words `중요한 키` or on a setting of the web
- **THEN** each holds, with that sentence for a run

#### Scenario: A key that gets a type or a choice while the card stood

- **WHEN** P shows a card for `first`, the entry of `first` gets `type: service-management` on a computer, in a second run `confirmation: important`, in a third `type: other` and the number 7 as its `confirmation`, and in a fourth `level: asked` and `confirmation: usual`, and in a fifth run P shows a card for the key `signing` of `production` without a `level`, whose entry gets `type: server-secrets`, and the person presses `승인`
- **THEN** in each run but the fourth one answer is sent, which gives the key with `open` as its `level`, and in the fourth no answer is sent, and the card shows `쓸 때마다 묻는 키` and `15분 동안 열려요` at `first`, `승인`, and `금고가 바뀌어서 아무것도 보내지 않았어요. 키를 확인하고 다시 눌러 주세요`

