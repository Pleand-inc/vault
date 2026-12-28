## MODIFIED Requirements

### Requirement: `승인` gives the keys of the question from the vault of the device

On a press of `승인` at an approval of a run the device SHALL take each key of the question that the card showed from its vault, by its name and its environment, and send one `PUT /api/approvals/<id>` with the answer that holds them. It SHALL give no other key and no entry that is no key. It SHALL give a key of a company as one of the person, as `vault key run` uses one by the requirement "The fill and `vault` use an entry of a company as one of the person" of the spec `entries-of-a-company`. After the answer 200 the card SHALL show `승인했어요`.

#### Scenario: What an answer holds

- **WHEN** the vault of D2 holds `records` for `production` and for `staging` and a login with the title `records`, A asks for `first` and for `records` of `production`, and the person presses `승인`
- **THEN** the answer holds `first` and the key `records` of `production` and nothing else, and the card shows `승인했어요`

#### Scenario: A question that was changed under its id

- **WHEN** the popup shows the question of `first`, the server then gives a question of `second` under the same id, and the person presses `승인`
- **THEN** no answer holds `second`

#### Scenario: A key of a company

- **WHEN** `first` in the vault of D2 is an entry of a company, A asks for `first`, and the person presses `승인`
- **THEN** the answer holds `first` with its value, and the card shows `승인했어요`

#### Scenario: One request for two keys

- **WHEN** A asks for `first` and `second`, and the person presses `승인` once
- **THEN** D2 sent one `PUT /api/approvals/<id>` until the popup was closed 15 seconds later, and its answer holds both keys

### Requirement: The card and the answer pass over the old entry of a move

For what a card shows and for what an answer holds, the device SHALL pass over an entry of its vault that moved, in the cases in which `vault` neither lists it nor opens a key from it by the requirement "`vault` passes over the old entry of a move" of the spec `entries-of-a-company`, and count the entry that it moved to alone.

#### Scenario: A key that moved before a match

- **WHEN** `first` in the vault of D2 is moved from the person to the company `보기 회사` with another value, and in another run from that company to the person, no match follows, A asks for `first`, and the person presses `승인`
- **THEN** each time the card had `승인` and no `이 기기의 금고에 first 키가 여러 개예요`, with `보기 회사` at `first` in the first run alone, and the answer holds `first` once, with the new value

#### Scenario: Two keys that name each other

- **WHEN** the vault of D2 holds two keys `first` of which the field `movedTo` of each names the other, and A asks for `first`
- **THEN** the card shows `이 기기의 금고에 first 키가 여러 개예요`

#### Scenario: A mark that names no entry of the vault

- **WHEN** the field `movedTo` of `first` in the vault of D2 names an identifier that no entry has, A asks for `first`, and the person presses `승인`
- **THEN** the card had `승인`, and the answer holds `first` with its value

#### Scenario: A login that moved before a match

- **WHEN** `본점` in the vault of D2 is moved from the person to the company `보기 회사` with another password, and in another run from that company to the person, no match follows, A asks for a login for `https://shop.example`, and the person presses `승인`
- **THEN** each time the card listed `본점` once, without `채울 계정을 골라 주세요` and with `보기 회사` in the first run alone, and the answer holds the new password

#### Scenario: Two logins that name each other

- **WHEN** the vault of D2 holds two logins for `https://pair.example` of which the field `movedTo` of each names the other, and A asks for a login for that page
- **THEN** the card lists both
