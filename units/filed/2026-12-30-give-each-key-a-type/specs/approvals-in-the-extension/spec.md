## MODIFIED Requirements

### Requirement: The card takes the level of a key from the vault of its device

The card SHALL show `중요한 키` at a key of the question that is an asked key in the vault of the device, and at no other. Whether the key is one SHALL be read from the `confirmation`, the `level`, the `type` and the `environment` of its entry there, as the spec `keys-for-commands` says, and from nothing of the question.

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

### Requirement: An answer with keys holds what a run needs of each

The plaintext of the answer of `승인` at an approval of a run SHALL be the JSON object `{"keys": [ … ]}` with an object for each key of the question: `name`, which is the title of its entry in the vault, `environment`, `level`, which is `asked` for an asked key and `open` for another, and `kind`, `url`, `scheme`, `username` and `password` as the entry holds them. `environment` and `username` SHALL be null for a key without one. The answer SHALL hold neither the `type` nor the `confirmation` of a key.

#### Scenario: The fields of two keys

- **WHEN** the vault of D2 holds a key `store` with the scheme `sigv4` and a user name, and the person presses `승인` at an approval for `store` and for `records` of `production`
- **THEN** the answer opens to two objects, `store` with those eight fields, null for `environment`, `open` and the user name, and `records` with `production`, `asked` and null for `username`

#### Scenario: The values of a key

- **WHEN** the vault of D2 holds a key `store` with the address `https://store.example/v1`, the scheme `sigv4`, a user name and a password, and the person presses `승인` at an approval for `store`
- **THEN** the object `store` of the answer holds `key` as `kind`, `https://store.example/v1` as `url`, `sigv4` as `scheme`, and the password of the entry as `password`

#### Scenario: A key with a type and a choice

- **WHEN** the vault of D2 holds, without an environment, the key `panel` with `type: service-management` and neither a `level` nor a `confirmation`, and the key `pages` with `type: service-management`, `level: asked` and `confirmation: usual`, and the person presses `승인` at an approval for both
- **THEN** the object `panel` of the answer holds `asked` as `level` and the object `pages` holds `open`, and each has the eight fields and no other

### Requirement: A press rests on the vault as it stands at the press

On a press of `승인` and of `이유 보내기` the device SHALL read its vault anew. When the card would by that vault show another thing at a key of the question, list other logins, or show another thing at a login than it did at the press, the device SHALL send nothing, draw the card as the vault now has it, and show at it `금고가 바뀌어서 아무것도 보내지 않았어요. 키를 확인하고 다시 눌러 주세요` for an approval of a run, and `금고가 바뀌어서 아무것도 보내지 않았어요. 계정을 확인하고 다시 눌러 주세요` for one of a login.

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

#### Scenario: Logins that changed under the card

- **WHEN** the card on D2 shows `승인` for `본점`, a match then brings a second login for `https://shop.example` into the vault of D2, in another run takes `본점` out of it, in a third gives `본점` the user name `other`, in a fourth gives it the title `지점`, and in a fifth, in which `본점` is an entry of a company that D2 knows no name of, brings the name `보기 회사` of that company, and the person presses `승인` before the card was drawn again
- **THEN** each time no `PUT /api/approvals/<id>` was sent, and the card shows the sentence for a login, with two logins of which none is picked in the first run, `이유 보내기` in the place of `승인` in the second, `other` at `본점` in the third, `지점` in the fourth, and `보기 회사` at `본점` in the fifth

#### Scenario: A login that can be given by now

- **WHEN** the card on D2 shows `이유 보내기` for `https://absent.example`, a match then brings a login for it into the vault of D2, and the person presses `이유 보내기` before the card was drawn again
- **THEN** no `PUT /api/approvals/<id>` was sent, and the card shows the sentence for a login, that login and `승인`

#### Scenario: A password that changed

- **WHEN** the card on D2 shows `승인` for `본점`, a match then brings another password of `본점` into the vault of D2, and the person presses `승인`
- **THEN** the answer holds the new password
