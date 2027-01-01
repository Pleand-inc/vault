## MODIFIED Requirements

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
