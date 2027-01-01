# keys-of-a-mac

## Purpose

States how a person allows keys to a connected Mac from the page of the account and ends that: where the step is, which keys it offers, what confirms it, what `저장` sends, and what the page says afterwards.

The page of the account, a connected device, a further account and the key of the account are those of the specs `account-of-a-device` and `accounts-of-a-vault`, and the list of the Macs is that of the spec `connection-of-the-commands`. A permission, its seal and what keeps it at the value of its entry are those of the spec `permissions-of-the-extension`. A key that is asked each time and the settings that a device follows are those of the spec `settings-of-the-keys`. A usable passkey is that of the spec `passkey-of-a-vault`, and an agreement that of the spec `entries-of-an-account`.

The step of a Mac is the screen that the button `키 허용` opens in the place of the list of the devices.

In the scenarios D1 is a connected device whose vault is open and agrees with the account, and A is the asking device of the Mac `작업실 맥`, whose seal holds. The file of D1 holds the keys `first` for `https://api.example.com/v1`, `second` for the same address with the environment `staging`, and `third` for `https://mail.example.org`, none of which is asked each time. Nothing is allowed to A, and the vault has a usable passkey and a master password, unless a scenario says otherwise.

## Requirements

### Requirement: The row of a confirmed Mac opens the step of its keys

Each row of the list of the Macs, except one that is shown as not confirmed, SHALL have the button `키 허용` before `연결 끊기`. A press SHALL show the step of that Mac under the heading `<name>에 키 허용`. A row of a Mac that is shown as not confirmed SHALL have no such button.

#### Scenario: A confirmed Mac and one that is not

- **WHEN** the list holds A, an asking device whose seal was made with another key and one whose seal holds and whose description does not open
- **THEN** the row of A has `키 허용` and `연결 끊기` in this order, and each of the two others `연결 끊기` alone

#### Scenario: Two confirmed Macs

- **WHEN** the list holds A and after it the confirmed Mac `집 맥`, `first` is allowed to `집 맥`, and the person presses `키 허용` at `집 맥`
- **THEN** the page shows the heading `집 맥에 키 허용` and the box of `first` ticked

### Requirement: The step offers the keys that a command may use without a person

The step SHALL show a box for each key of the person that a command can use, that is not asked each time by the settings in the answer to `GET /api/key-confirmation` nor by those that the device follows, and whose content the account holds as an agreement says. A key that is allowed to the Mac already SHALL have its box too when only the settings that the device follows ask for it each time, or when its content is not that of an agreement. Two keys with one name and one environment SHALL each have a box. The step SHALL not show a permission whose entry the file does not hold. It SHALL show the keys of one service together under the host and the port of their address, the services and the keys of each in the order of the alphabet, and at each key its name and its environment. The values of the spec `values-in-the-vault` SHALL stand after the services, under `주소 없는 값`. The box of a key that is allowed to this Mac SHALL be ticked, and no other.

#### Scenario: Keys of two services

- **WHEN** the file holds `third`, `second` and `first` in this order and the key `fourth` for `https://api.example.com:8443/v1`, `second` is allowed to A, `first` to another Mac of the person, and the step of A is opened
- **THEN** it shows `first` and `second` with `staging` under `api.example.com`, then `fourth` under `api.example.com:8443`, then `third` under `mail.example.org`, and the box of `second` alone is ticked

#### Scenario: A value beside the keys of services

- **WHEN** the file also holds the value `database`, as the spec `values-in-the-vault` describes one, `database` is allowed to A, and the step of A is opened
- **THEN** it shows `database` after `third`, under `주소 없는 값` and with its box ticked

#### Scenario: Keys that are not offered

- **WHEN** the file of D1 also holds a login, a key that is marked as important, one of the type `customer-data`, a maker of keys, one with an `http` address of another computer, one of a company, one that waits for its place in a company, one that was added and one whose value changed after the last match, and the step is opened
- **THEN** it offers `first`, `second` and `third` alone

#### Scenario: A type that became important on the web alone, and one that became usual there alone

- **WHEN** `third` has the type `usage-fees`, which the person added to the important types on the web after the last reading of D1, in another run `customer-data`, which the person took out of them on the web and did not confirm on D1, and the step is opened
- **THEN** each time it does not offer `third`

#### Scenario: An allowed key that changed on this device

- **WHEN** `first` is allowed to A, its value changes on D1, and the step is opened before D1 matches
- **THEN** it offers `first` with its box ticked

#### Scenario: An allowed key that only this device would ask for

- **WHEN** `third` has the type `customer-data`, which the person took out of the important types on the web and did not confirm on D1, `third` is allowed to A, and the person unticks it in the step and presses `저장`
- **THEN** the step offered `third` with its box ticked, and nothing is allowed to A

#### Scenario: Two keys of one name

- **WHEN** the file holds a second key `first` without an environment for another service, and the step is opened
- **THEN** it offers both

#### Scenario: A permission whose entry the file does not hold

- **WHEN** a key that the file of D1 does not hold is allowed to A, and the step is opened
- **THEN** it offers `first`, `second` and `third` alone, with no box ticked

### Requirement: The step says what an allowed key does and that important keys are not in it

A step that offers a key SHALL say `고른 키는 <name>의 명령이 승인 없이 바로 써요`. When the file holds a key of the person that is asked each time, that the step does not offer and that is no maker of keys, it SHALL also say `쓸 때마다 묻는 중요한 키는 여기에 없어요`, and otherwise not.

#### Scenario: With an important key and without one

- **WHEN** the step is opened on a file that also holds a maker of keys and a key of a company that are asked each time, in a second run after the person added a key that is marked as important, and in a third one of the type `customer-data`
- **THEN** the first sentence stands in each run, and the second sentence in the second and the third alone

### Requirement: The step without a key to offer says so

When no key can be offered, the step SHALL show `허용할 수 있는 키가 없어요. 금고에 보통 키를 넣으면 여기에서 고를 수 있어요` and the button `닫기`, and no `저장`. `닫기` SHALL show the list of the devices.

#### Scenario: A vault with logins alone

- **WHEN** the file of D1 holds logins alone, the step is opened, and the person presses `닫기`
- **THEN** the step shows the sentence and `닫기` alone, and then the page shows the list of the devices

### Requirement: The step shows no value of a key

No text and no attribute of the step SHALL hold the value or the username of a key.

#### Scenario: The step of two keys

- **WHEN** the step is opened
- **THEN** the page holds the value of none of the three keys

#### Scenario: A key with an access key id

- **WHEN** the file also holds a key with the scheme `sigv4`, and the step is opened
- **THEN** the page holds neither its access key id nor its value

### Requirement: `저장` sends what the person changed

On a press of `저장` the page SHALL send, for each key whose box the person ticked and that was not allowed to the Mac, one `PUT /api/allowed-keys/<id>` with a new `id`, the version of the agreement, a description with the seal of the account and a copy that the Mac can open, and for each key whose box the person unticked one `DELETE` for each permission of that key for this Mac. It SHALL send neither for a key whose box stands as the step showed it. It SHALL read the list of the permissions after the press and before it sends either, and SHALL send no `PUT` for a key that the list names as allowed to the Mac by then, nor for one that the step would no longer offer.

#### Scenario: One key more and one key less

- **WHEN** `first` and `second` are allowed to A, and the person unticks `first`, ticks `third` and presses `저장`
- **THEN** the page sent one `DELETE`, for `first`, and one `PUT`, for `third`, and A opens the copy of `third` with its name, environment and value

#### Scenario: A key that is allowed to another Mac too

- **WHEN** `first` is allowed to A and to another Mac, and the person unticks it in the step of A and presses `저장`
- **THEN** the permission of the other Mac stands

#### Scenario: A changed key that another device seals

- **WHEN** `third` was allowed to A in the step, its value changes on another device, and that device matches
- **THEN** A opens the new value

#### Scenario: A key that is allowed again

- **WHEN** the person allows `first` to A, ends that in the step and allows it once more
- **THEN** the two `PUT` have another `id` each, and `first` is allowed to A

#### Scenario: A key that became important meanwhile

- **WHEN** `third` has the type `usage-fees`, the step of A is open with `third` ticked, the person adds `usage-fees` to the important types on the web, and presses `저장`
- **THEN** the page sent no `PUT`, and shows the step without `third` and with `일부 키를 저장하지 못했어요. 잠시 뒤에 다시 시도해 주세요`

#### Scenario: A change of another device meanwhile

- **WHEN** the step of A is open, another device allows `first` to A and ends the permission of `second`, which the step shows as ticked, and the person ticks `first` and presses `저장`
- **THEN** the page sent no `PUT` and no `DELETE`, and shows the sentence with the count of 1

### Requirement: A copy is sealed only for a Mac whose seal holds at that time

Before it seals a key, the page SHALL read `GET /api/asking-devices` and SHALL seal only when that list holds the Mac as one that has not ended and whose seal holds. It SHALL otherwise send no `PUT`, and show the list of the devices with `일부 키를 저장하지 못했어요. 잠시 뒤에 다시 시도해 주세요`.

#### Scenario: A Mac that ended and one with another public key

- **WHEN** the step of A is open, the server lists A as ended, in another run not at all, and in a third with an encryption key that its seal does not cover, and the person ticks `first` and presses `저장`
- **THEN** each time the page sent no `PUT`, and shows the list of the devices with that sentence

### Requirement: A passkey or the master password confirms that a key is allowed

When the person ticked a key that was not allowed, the page SHALL send nothing to the server after the press of `저장` before a usable passkey of the vault, or its master password, opened the key of the file. It SHALL ask for a passkey first. When the vault has no usable passkey, the step SHALL show the field `마스터 비밀번호` after the press and not before, and keep the boxes as the person set them. A press with the field filled SHALL take the password and ask for no passkey. The confirmation SHALL count for the boxes as they stood at the press.

#### Scenario: A vault with a passkey

- **WHEN** the person ticks `first`, presses `저장` and gives the passkey
- **THEN** the step had no field for a password, the passkey was asked once with `required` for the user verification, no request went to the server between the press and the passkey, and `first` is allowed to A

#### Scenario: A box that is ticked while a press goes on

- **WHEN** the person ticks `first`, presses `저장`, and ticks `third` before the confirmation or the server answered
- **THEN** the device sends a `PUT` for `first` and none for `third`

#### Scenario: A vault without a passkey

- **WHEN** the vault has a master password and no passkey, the person ticks `first`, presses `저장`, types the password and presses `저장` again
- **THEN** the field appeared after the first press with the box of `first` ticked, no request went to the server between the opening of the step and the second press, and `first` is allowed to A

### Requirement: The master password takes the place of a passkey that did not confirm

When the passkey is not given or does not open the key of the file, the page SHALL send nothing and show `패스키를 확인하지 못해서 저장하지 않았어요`, with the boxes as the person set them, and with the field `마스터 비밀번호` when the vault has a master password. For a wrong password it SHALL send nothing and show `비밀번호가 맞지 않아요. 다시 입력해 주세요` at the field.

#### Scenario: A passkey that is not given, and then the password

- **WHEN** the person ticks `first`, presses `저장`, ends the question of Chrome, types a wrong password, presses `저장`, types the right one and presses `저장`
- **THEN** the page shows the first sentence, then the second one, each time with the box of `first` ticked, asked for one passkey, and `first` is allowed to A after the third press alone

#### Scenario: An end in the same press

- **WHEN** `second` is allowed to A, the person ticks `first`, unticks `second`, presses `저장`, gives a passkey whose slot in the file was changed, types a wrong password and presses `저장`
- **THEN** the page showed the first sentence with the field and then the second one, sent neither a `PUT` nor a `DELETE`, and `second` alone is allowed to A

#### Scenario: A vault by a passkey alone

- **WHEN** the vault has a passkey and no master password, the person ticks `first`, presses `저장` and ends the question of Chrome
- **THEN** the page shows the first sentence and no field for a password, and nothing is allowed to A

### Requirement: The end of a permission needs no confirmation

When the person ticked no key that was not allowed, `저장` SHALL ask for no passkey and show no field for a password.

#### Scenario: A key less

- **WHEN** `first` and `second` are allowed to A, and the person unticks `first` and presses `저장`
- **THEN** no passkey was asked, the step showed no field for a password, also in another run on a vault without a passkey, and `second` alone is allowed to A

### Requirement: The first vault of the computer confirms for each account

On the page of a further account the passkey and the master password that confirm SHALL be those of the first vault file, which open it, and the keys, the permissions and the requests SHALL be those of the further account.

#### Scenario: A further account

- **WHEN** the step of a Mac of a further account is opened on D1, the person ticks a key of that account, presses `저장` and gives the passkey of the first vault file
- **THEN** the step offered the keys of the further account alone, and the key is allowed to that Mac at the server of the further account

#### Scenario: A further account on a computer without a passkey

- **WHEN** the first vault file has a master password and no passkey, the person ticks a key of the further account, presses `저장`, types the master password of the first vault file and presses `저장`
- **THEN** the key is allowed to that Mac

### Requirement: The page says what is allowed after `저장`

When the server took each change, the page SHALL show the list of the devices with `저장했어요. <name>에 허용한 키가 <count>개예요`, where the count is that of the permissions of the Mac, and with `저장했어요. <name>에 허용한 키가 없어요` when none is left.

#### Scenario: Two keys and no key

- **WHEN** `second` is allowed to A, the person ticks `first` and presses `저장`, and then opens the step again, unticks both and presses `저장`
- **THEN** the page shows the list with `저장했어요. 작업실 맥에 허용한 키가 2개예요`, and then with `저장했어요. 작업실 맥에 허용한 키가 없어요`

#### Scenario: A permission that the step does not show

- **WHEN** a key that the file of D1 does not hold is allowed to A, and the person ticks `first` and presses `저장`
- **THEN** the page shows the list with `저장했어요. 작업실 맥에 허용한 키가 2개예요`

### Requirement: A change that the server did not take is told

When the server did not take a change, the page SHALL go on with the other changes, start a match, and show the step again with the boxes as the permissions stand then and `일부 키를 저장하지 못했어요. 잠시 뒤에 다시 시도해 주세요`. When the list does not hold the Mac as a confirmed one any more, or the step cannot be read again, it SHALL show the list of the devices with that sentence.

#### Scenario: One copy of two

- **WHEN** the person ticks `first` and `third` and presses `저장`, and the server answers the `PUT` of `first` with 409
- **THEN** `third` is allowed to A, the step shows the sentence with the box of `third` ticked and that of `first` not, and one match was started

#### Scenario: An end that did not happen

- **WHEN** `first` is allowed to A, the person unticks it and presses `저장`, and the server answers the `DELETE` with 503
- **THEN** the step shows the sentence with the box of `first` ticked

#### Scenario: A step that cannot be read again

- **WHEN** the person ticks `first` and presses `저장`, the server answers the `PUT` with 503, and after it each `GET /api/key-confirmation` too
- **THEN** the page shows the list of the devices with the sentence

### Requirement: A step or a change that cannot be read says so

When the server answers `GET /api/allowed-keys` with 404 at a press of `키 허용`, the page SHALL show the list with `이 서버에서는 아직 키를 허용할 수 없어요`. For every other failure of a reading at that press it SHALL show the list with the sentence that the page has for that failure. For a failure of `GET /api/allowed-keys` or `GET /api/key-confirmation` at a press of `저장` it SHALL show the step with the boxes as the person set them and that sentence, and SHALL send neither a `PUT` nor a `DELETE`.

#### Scenario: A server without permissions

- **WHEN** the server answers `GET /api/allowed-keys` with 404, and the person presses `키 허용`
- **THEN** the page shows the list of the devices with the sentence

#### Scenario: A server that is away

- **WHEN** `GET /api/allowed-keys` gets no answer at a press of `키 허용`, in a second run `GET /api/key-confirmation` gets none there, and in a third and a fourth the one and the other get none after a press of `저장` with `first` unticked that was allowed
- **THEN** each time the page shows `지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요`, in the first two runs with the list and in the others with the step and the box of `first` not ticked, and sent neither a `PUT` nor a `DELETE`

#### Scenario: An answer that does not fit

- **WHEN** the server answers `GET /api/allowed-keys` at a press of `키 허용` with 503, and in another run with 200 and a list without a `description`
- **THEN** each time the page shows the list of the devices with the sentence that it has for that answer

### Requirement: `취소` leaves each permission as it is

`취소` of the step SHALL show the list of the devices, and the page SHALL send neither a `PUT` nor a `DELETE`.

#### Scenario: A ticked box

- **WHEN** `second` is allowed to A, and the person ticks `first`, unticks `second` and presses `취소`
- **THEN** the page shows the list of the devices, and `second` alone is allowed to A

### Requirement: A lock ends the step

When the vault locks before the confirmation was taken, the page SHALL send nothing for the press, also when the passkey is given after the lock, and SHALL show the locked vault. A lock after the confirmation SHALL end the changes of the press that were not sent yet. What was sent stands, and the page SHALL show the locked vault.

#### Scenario: A lock while the passkey is asked

- **WHEN** `second` is allowed to A, the person ticks `first`, unticks `second` and presses `저장`, the vault locks, and the passkey is then given
- **THEN** the page shows the locked vault, and `second` alone is allowed to A

#### Scenario: A lock while the field of the password stands

- **WHEN** the vault has no passkey, the person ticks `first` and presses `저장`, the vault locks, and the person types the master password and presses `저장`
- **THEN** the page shows the locked vault, and nothing is allowed to A

#### Scenario: A lock between two keys

- **WHEN** the person ticks `first` and `third` and confirms, and the vault locks when the server took the `PUT` of `first`
- **THEN** the page shows the locked vault, `first` is allowed to A and `third` is not, and the step that is opened after the next opening of the vault has the box of `first` alone ticked
