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
- **THEN** the app shows `확인할 수 없는 승인 요청이 있어요. 회사 계정 페이지에서 명령을 연결한 컴퓨터를 확인해 주세요`, nothing of the question, and no button to answer it

#### Scenario: The scenarios of the extension

- **WHEN** the scenarios of those nine requirements are run with the app, other than those that rest on a `type`, on a `confirmation`, on the words `중요한 키` or on what a person set of `usual` and of `important`
- **THEN** each holds, but for the button `명령 연결 끊기`

#### Scenario: The minutes of the question

- **WHEN** the person set 30 days as `usual` and each use as `important` on the web, and A asks for `first` and for `records` of `production` with a question that gives 90 as `keyMinutes`, 5 as `askedMinutes` and `true` as `takesOpensFor`, and in a second run no `takesOpensFor`
- **THEN** each time the card shows `1시간 30분 동안 열려요` at `first` and `5분 동안 열려요` at `records`, and P sent no `GET /api/key-confirmation`

#### Scenario: Keys with a type or a choice on the card

- **WHEN** the account holds, each without an environment, the key `panel` with `type: service-management` and no `level`, the key `pages` with `confirmation: important` and no `level`, the key `letters` with `level: asked` and `confirmation: usual`, and the key `old` with `type: other`, the number 7 as its `confirmation` and no `level`, and the key `signing` of `production` with `type: server-secrets` and no `level`, and A asks for the five
- **THEN** the card shows `8시간 동안 열려요` at `panel`, `pages`, `old` and `signing (production)`, `15분 동안 열려요` at `letters`, `쓸 때마다 묻는 키` at `letters` alone, and nowhere `중요한 키`
