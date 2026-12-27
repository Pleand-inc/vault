## MODIFIED Requirements

### Requirement: `승인` gives the keys of the question from the vault of the device

On a press of `승인` at an approval of a run the device SHALL take each key of the question that the card showed from its vault, by its name and its environment, and send one `PUT /api/approvals/<id>` with the answer that holds them. It SHALL give no other key and no entry that is no key. It SHALL give a key of a company as one of the person, as `vault key run` uses one by the requirement "The fill, `vault` and `vault-key` use an entry of a company as one of the person" of the spec `entries-of-a-company`. After the answer 200 the card SHALL show `승인했어요`.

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
