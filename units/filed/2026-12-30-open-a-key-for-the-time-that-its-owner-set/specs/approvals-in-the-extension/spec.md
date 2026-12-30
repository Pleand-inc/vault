## MODIFIED Requirements

### Requirement: The card takes the level of a key from the vault of its device

The card SHALL show `중요한 키` at a key of the question that is an asked key in the vault of the device, and at no other. Whether the key is one SHALL be read from the `confirmation`, the `level`, the `type` and the `environment` of its entry there, as the spec `keys-for-commands` says, with the types that are important by the settings that the device follows for the owner of the key, as the spec `settings-of-the-keys` says, and from nothing of the question.

#### Scenario: An asked key and another one

- **WHEN** A asks for `first`, and for `records` of `production`
- **THEN** the popup of D2 shows `중요한 키` at `records` alone

#### Scenario: A level that differs between two devices

- **WHEN** `first` is an asked key in the vault of D1 and none in that of D2, no match took the change to D2, A asks for `first`, and the popup of each is opened
- **THEN** the popup of D1 shows `중요한 키` at `first`, and that of D2 does not

#### Scenario: A key that its type makes an asked key

- **WHEN** the vault of D2 holds the key `panel` with `type: service-management` and without an environment, a `level` and a `confirmation`, and A asks for `first` and for `panel`
- **THEN** the popup of D2 shows `중요한 키` at `panel` alone, `15분 동안 열려요` at `panel` and `8시간 동안 열려요` at `first`

#### Scenario: A key whose own choice is `usual`

- **WHEN** the vault of D2 holds the key `panel` with `type: service-management`, `level: asked` and `confirmation: usual`, and A asks for `panel`
- **THEN** the popup of D2 shows `8시간 동안 열려요` at `panel`, and no `중요한 키`

#### Scenario: A key whose own choice is `important`

- **WHEN** the vault of D2 holds the key `panel` with `confirmation: important` and without a `type` and a `level`, and A asks for `panel`
- **THEN** the popup of D2 shows `중요한 키` and `15분 동안 열려요` at `panel`

#### Scenario: An important type of another environment

- **WHEN** the vault of D2 holds the key `panel` of `staging` with `type: service-management` and neither a `level` nor a `confirmation`, and A asks for `panel` of `staging`
- **THEN** the popup of D2 shows `8시간 동안 열려요` at `panel`, and no `중요한 키`

#### Scenario: Types that the settings make important and not important

- **WHEN** D2 follows settings of the person in which `usage-fees` is an important type and `service-management` is none, the vault of D2 holds, without an environment, a `level` and a `confirmation`, the key `meter` with `type: usage-fees` and the key `panel` with `type: service-management`, and A asks for `meter`, `panel` and `records` of `production`
- **THEN** the popup of D2 shows `중요한 키` at `meter` and at `records`, whose level makes it one, and not at `panel`

#### Scenario: A type that the settings of a company make important

- **WHEN** D2 follows settings of `보기 회사` in which `usage-fees` is an important type and settings of the person in which it is none, the vault of D2 holds, with that type and without an environment, a `level` and a `confirmation`, the key `gauge` of that company and the key `meter` of the person, and A asks for both
- **THEN** the popup of D2 shows `중요한 키` at `gauge` alone

### Requirement: The card says for how long each key opens

At each key of the question that the vault of the device holds once, the card SHALL show for how long `승인` opens it by the settings that the device follows for the owner of the key: `important` for an asked key, and `usual` for another. It SHALL tell a period by its count and its unit as they were set, `분`, `시간`, `일`, `개월` or `년`, in `<period> 동안 열려요`, and each use in `이번 명령에만 열려요. 쓸 때마다 물어요`. The requirement "A key that the vault changes by itself opens for 7 days at the most" of the spec `settings-of-the-keys` shortens a period. This requirement holds for a question with `true` as `takesOpensFor`, which the question of A holds in the scenarios of this delta that name a setting, and for each other question the requirement "A card for a Mac that does not take the time of an answer gives the minutes of the question".

#### Scenario: The two numbers of a question

- **WHEN** A asks for `first`, and for `records` of `production`
- **THEN** the popup shows `8시간 동안 열려요` at `first` and `15분 동안 열려요` at `records`

#### Scenario: Hours and minutes

- **WHEN** D2 follows 24 hours as `usual` and 90 minutes as `important`, and A asks for `first`, and for `records` of `production`
- **THEN** the popup shows `24시간 동안 열려요` at `first` and `90분 동안 열려요` at `records`

#### Scenario: Days, months and years

- **WHEN** D2 follows 30 days as `usual`, in a second run 3 months and in a third 1 year, and A asks for `first`
- **THEN** the popup shows `30일 동안 열려요`, `3개월 동안 열려요` and `1년 동안 열려요`

#### Scenario: Each use

- **WHEN** D2 follows each use as `important`, and A asks for `first`, and for `records` of `production`
- **THEN** the popup shows `8시간 동안 열려요` at `first`, and `중요한 키` and `이번 명령에만 열려요. 쓸 때마다 물어요` at `records`

#### Scenario: A key of a company

- **WHEN** D2 follows 1 hour as `usual` for the person, and for `보기 회사` 2 hours as `usual` and each use as `important`, the vault of D2 holds the keys `ledger` and `safe` of that company, `safe` with `confirmation: important`, and A asks for `first`, `ledger` and `safe`
- **THEN** the popup shows `1시간 동안 열려요` at `first`, `2시간 동안 열려요` at `ledger` and `이번 명령에만 열려요. 쓸 때마다 물어요` at `safe`

#### Scenario: A key that is not held once

- **WHEN** the vault of D2 holds two keys `twice` without an environment, and A asks for `twice` and for `absent`, which that vault does not hold
- **THEN** the popup shows at `twice` and at `absent` neither a period nor that each use is asked for

### Requirement: A press rests on the vault as it stands at the press

On a press of `승인` and of `이유 보내기` the device SHALL read its vault anew, and take the settings that it then follows, on `승인` after the reading that the spec `settings-of-the-keys` gives. When the card would by that vault and those settings show another thing at a key of the question, list other logins, or show another thing at a login than it did at the press, the device SHALL send nothing, draw the card as it now is, and show at it `금고나 키 확인 설정이 바뀌어서 아무것도 보내지 않았어요. 키를 확인하고 다시 눌러 주세요` for an approval of a run, and `금고가 바뀌어서 아무것도 보내지 않았어요. 계정을 확인하고 다시 눌러 주세요` for one of a login.

#### Scenario: A key that can no longer be given

- **WHEN** the card on D2 shows `승인` for `first`, a match then brings a second key `first` into the vault of D2, and in another run takes `first` out of it, and the person presses `승인` before the card was drawn again
- **THEN** each time no `PUT /api/approvals/<id>` was sent, and the card shows the sentence, `이유 보내기` in the place of `승인`, and that `first` is there more than once, and in the other run that it is not there

#### Scenario: A key that can be given by now

- **WHEN** the card on D2 shows `이유 보내기` because `absent` is missing, a match then brings `absent` into the vault of D2, and the person presses `이유 보내기` before the card was drawn again, and then `승인`
- **THEN** no `PUT /api/approvals/<id>` was sent for the first press, the card showed the sentence and `승인` after it, and the answer of the second press holds `absent`

#### Scenario: A value that changed

- **WHEN** the card on D2 shows `승인` for `first`, a match then brings another value of `first` into the vault of D2, and the person presses `승인`
- **THEN** the answer holds the new value

#### Scenario: What the card shows at a key changed

- **WHEN** the card on D2 shows `승인` for `first`, a match then makes `first` an asked key in the vault of D2, and in another run, in which `first` is an entry of a company that D2 knows no name of, brings the name `보기 회사` of that company, and the person presses `승인` before the card was drawn again
- **THEN** each time no `PUT /api/approvals/<id>` was sent, and the card shows the sentence and `승인`, with `중요한 키` and `15분 동안 열려요` at `first` in the first run, and `보기 회사` in the other

#### Scenario: Settings that changed under the card

- **WHEN** the card on D2 shows `승인` and `15분 동안 열려요` for `records` of `production`, each use is then set as `important` on the web, and the person presses `승인` before the card was drawn again, and then once more
- **THEN** no `PUT /api/approvals/<id>` was sent for the first press, the card showed the sentence, `승인` and `이번 명령에만 열려요. 쓸 때마다 물어요` after it, and the answer of the second press gives `records` for each use

#### Scenario: A looser setting that came under the card

- **WHEN** the card on D2 shows `승인` and `8시간 동안 열려요` for `first`, 30 days are then set as `usual` on the web, and the person presses `승인` before the card was drawn again
- **THEN** the card shows `승인했어요`, and the answer gives 480 minutes for `first`

#### Scenario: Settings that changed at a press of `이유 보내기`

- **WHEN** 30 days as `usual` wait on D2, the card shows `이유 보내기` for `absent`, which the vault of D2 does not hold, and `first` with `8시간 동안 열려요`, the person confirms the 30 days on the options page, and presses `이유 보내기` before the card was drawn again
- **THEN** no `PUT /api/approvals/<id>` was sent, and the card shows the sentence, `30일 동안 열려요` at `first`, and `이유 보내기`

#### Scenario: Logins that changed under the card

- **WHEN** the card on D2 shows `승인` for `본점`, a match then brings a second login for `https://shop.example` into the vault of D2, in another run takes `본점` out of it, in a third gives `본점` the user name `other`, in a fourth gives it the title `지점`, and in a fifth, in which `본점` is an entry of a company that D2 knows no name of, brings the name `보기 회사` of that company, and the person presses `승인` before the card was drawn again
- **THEN** each time no `PUT /api/approvals/<id>` was sent, and the card shows the sentence for a login, with two logins of which none is picked in the first run, `이유 보내기` in the place of `승인` in the second, `other` at `본점` in the third, `지점` in the fourth, and `보기 회사` at `본점` in the fifth

#### Scenario: A login that can be given by now

- **WHEN** the card on D2 shows `이유 보내기` for `https://absent.example`, a match then brings a login for it into the vault of D2, and the person presses `이유 보내기` before the card was drawn again
- **THEN** no `PUT /api/approvals/<id>` was sent, and the card shows the sentence for a login, that login and `승인`

#### Scenario: A password that changed

- **WHEN** the card on D2 shows `승인` for `본점`, a match then brings another password of `본점` into the vault of D2, and the person presses `승인`
- **THEN** the answer holds the new password

### Requirement: An answer with keys holds what a run needs of each

The plaintext of the answer of `승인` at an approval of a run SHALL be the JSON object `{"keys": [ … ]}` with an object for each key of the question: `name`, which is the title of its entry in the vault, `environment`, `level`, which is `asked` for an asked key and `open` for another, and `kind`, `url`, `scheme`, `username` and `password` as the entry holds them. `environment` and `username` SHALL be null for a key without one. A ninth field, `opensFor`, SHALL say what the card said of the key: `{"minutes": <n>}` with the length of its period in minutes, or `{"each": "use"}`. The answer SHALL hold neither the `type` nor the `confirmation` of a key.

#### Scenario: The fields of two keys

- **WHEN** the vault of D2 holds a key `store` with the scheme `sigv4` and a user name, and the person presses `승인` at an approval for `store` and for `records` of `production`
- **THEN** the answer opens to two objects, `store` with those nine fields, null for `environment`, `open`, the user name and `{"minutes": 480}`, and `records` with `production`, `asked`, null for `username` and `{"minutes": 15}`

#### Scenario: Periods of the settings and each use

- **WHEN** D2 follows 1 day as `usual`, in further runs 1 month and 10 years, and each use as `important`, and the person presses `승인` at an approval for `first` and for `records` of `production`
- **THEN** `opensFor` of `first` is `{"minutes": 1440}`, `{"minutes": 43200}` and `{"minutes": 5256000}`, and that of `records` each time `{"each": "use"}`

#### Scenario: The values of a key

- **WHEN** the vault of D2 holds a key `store` with the address `https://store.example/v1`, the scheme `sigv4`, a user name and a password, and the person presses `승인` at an approval for `store`
- **THEN** the object `store` of the answer holds `key` as `kind`, `https://store.example/v1` as `url`, `sigv4` as `scheme`, and the password of the entry as `password`

#### Scenario: A key with a type and a choice

- **WHEN** the vault of D2 holds, without an environment, the key `panel` with `type: service-management` and neither a `level` nor a `confirmation`, and the key `pages` with `type: service-management`, `level: asked` and `confirmation: usual`, and the person presses `승인` at an approval for both
- **THEN** the object `panel` of the answer holds `asked` as `level` and the object `pages` holds `open`, and each has the nine fields and no other

### Requirement: The popup shows which Mac asks for a login for which site

For each approval of a login that waits, the popup SHALL show a card above the list of the entries, with the name of the description of the asking device in `<name>의 Chrome이 로그인하려고 해요`, the site, `<length> 동안 다시 묻지 않고 채워요` with `minutes` told in hours and minutes without a part that is 0, and the time of `askedAt` of the question, told from now. The site SHALL be the whole host of `page`, with its port where `page` has one, and with `http://` before it for a page of `http`. The card SHALL show every one of these as text.

#### Scenario: An approval of a login

- **WHEN** A asked for a login for `https://shop.example` 2 minutes ago, and the popup of D2 is opened
- **THEN** it shows `작업실 맥의 Chrome이 로그인하려고 해요`, `shop.example`, `15분 동안 다시 묻지 않고 채워요` and `2분 전`, each as text, with `승인`, `거절` and `명령 연결 끊기`

#### Scenario: Two approvals of a login

- **WHEN** A asks for a login for `https://shop.example`, another asking device, whose description opens to `집 맥`, asks for one for `https://mail.example`, and the popup of D2 is opened
- **THEN** it shows two cards, one with `작업실 맥` and `shop.example` and one with `집 맥` and `mail.example`

#### Scenario: Hours and minutes of a login

- **WHEN** A asks for a login for `https://shop.example` with 90 as `minutes`, and in a second run with 60
- **THEN** the card shows `1시간 30분 동안 다시 묻지 않고 채워요`, and in the second run `1시간 동안 다시 묻지 않고 채워요`

#### Scenario: A login beside the keys of a run

- **WHEN** A asks for a login for `https://shop.example`, another asking device, whose description opens to `집 맥`, asks for `second`, and the popup of D2 is opened
- **THEN** it shows two cards, one with `작업실 맥` and `shop.example` and one with `집 맥` and `second`, both above the first entry of the list

#### Scenario: A page with a port and a page of `http`

- **WHEN** A asks for a login for `https://shop.example:8443`, and in another run for `http://localhost:3000`
- **THEN** the card shows `shop.example:8443`, and in the other run `http://localhost:3000`

#### Scenario: A host under that of the login

- **WHEN** the vault of D2 holds the login `팀` for `https://team.example`, and A asks for a login for `https://login.team.example`
- **THEN** the card shows `login.team.example` as the site, and lists `팀`

#### Scenario: A host whose letters look like those of another one

- **WHEN** A asks for a login for the page `https://xn--shp-ted.example`, which a browser may write with letters that look like `shop.example`
- **THEN** the card shows `xn--shp-ted.example`

#### Scenario: A name of a Mac that holds markup

- **WHEN** the description of an asking device that asks for a login opens to `<i>맥</i>`
- **THEN** the card shows it as it is written, and holds no such element

## ADDED Requirements

### Requirement: A card for a Mac that does not take the time of an answer gives the minutes of the question

For a question of a run without `true` as `takesOpensFor`, as a Mac of an earlier version asks, the card SHALL show at each key that the vault of the device holds once, and `opensFor` of the answer SHALL give, `askedMinutes` of the question for an asked key and `keyMinutes` for another, whatever period or each use the settings give. Which key is an asked key SHALL be said as for every other question, by the settings that the device follows for the owner of the key. The card SHALL tell the minutes in hours and minutes without a part that is 0, in `<length> 동안 열려요`.

#### Scenario: A longer period and each use

- **WHEN** D2 follows 30 days as `usual` and each use as `important`, the question of A holds no `takesOpensFor`, A asks for `first` and for `records` of `production`, and the person presses `승인`
- **THEN** the card showed `8시간 동안 열려요` at `first`, and `중요한 키` and `15분 동안 열려요` at `records`, and the answer gives 480 minutes for `first` and 15 for `records`

#### Scenario: Other minutes of the Mac

- **WHEN** the question of A holds no `takesOpensFor` and gives 90 as `keyMinutes` and 60 as `askedMinutes`, and A asks for `first` and for `records` of `production`
- **THEN** the card shows `1시간 30분 동안 열려요` at `first` and `1시간 동안 열려요` at `records`

#### Scenario: A type that the settings make important

- **WHEN** D2 follows settings of the person in which `usage-fees` is an important type, the vault of D2 holds the key `meter` with that type and without an environment, a `level` and a `confirmation`, the question of A holds no `takesOpensFor`, A asks for `meter`, and the person presses `승인`
- **THEN** the card showed `중요한 키` and `15분 동안 열려요`, and the answer gives `asked` as `level` and 15 minutes

#### Scenario: Keys of a company for such a Mac

- **WHEN** D2 follows for `보기 회사` 30 days as `usual`, each use as `important` and `usage-fees` as a further important type, the vault of D2 holds the keys `ledger` without a type and `gauge` with `type: usage-fees` of that company, each without an environment, the question of A holds no `takesOpensFor`, A asks for the two, and the person presses `승인`
- **THEN** the card showed `8시간 동안 열려요` at `ledger`, and `중요한 키` and `15분 동안 열려요` at `gauge`, and the answer gives 480 minutes for `ledger` and 15 for `gauge`

#### Scenario: A key that is not held once, for such a Mac

- **WHEN** the vault of D2 holds two keys `twice` without an environment, the question of A holds no `takesOpensFor`, and A asks for `twice` and for `absent`, which that vault does not hold
- **THEN** the card shows no period at either

#### Scenario: A field of another form

- **WHEN** D2 follows 30 days as `usual`, and A asks for `first` with a question that gives `false`, and in a second run `"yes"`, as `takesOpensFor`
- **THEN** each time the card shows `8시간 동안 열려요` and `승인`

