# approvals-on-a-phone

## Purpose

States how the app for iPhone learns that a Mac asks for the keys of a command or for a login for its Chrome, which entries it reads for that, what a card shows, how a person answers it, and how the bytes of the app and of the extension are kept the same.

The app, when it is open and when it locks are those of the spec `connection-of-a-phone`. An approval of a run and one of a login, their questions, their answers, the card of an approval and its words are those of the spec `approvals-in-the-extension`. An asking device, its seal, its description and the key of the questions are those of the spec `connection-of-the-commands`, and an entry and its ciphertext those of the spec `entries-of-an-account`.

The held entries are the entries of the person that the app opened and holds in memory. Where a requirement below says that the app does what a requirement of the spec `approvals-in-the-extension` says, the app stands in the place of the extension, of its popup and of the device, the held entries stand in the place of its vault, and the lock of the app in the place of the closing of the popup. A scenario that runs the scenarios of that requirement leaves out those that name an entry of a company, a storage of the extension, a window or the focus of a keyboard.

In the scenarios P is a connected and open app, and A an asking device of its person, whose description opens to `작업실 맥`. The account holds the keys `first` and `second`, which are not asked keys, and the asked key `records` of `production`. It holds the login `본점` with the address `https://shop.example` and the user name `main`, and for `https://mail.example` the logins `메일` with the user name `one` and `업무 메일` with `two`. A question of a run gives 480 as `keyMinutes` and 15 as `askedMinutes`, and a question of a login 15 as `minutes`. A person presses a button or a login of a card more than 1 second after the card appeared and after its buttons or its logins changed. All of this holds unless a scenario says otherwise.

## Requirements

### Requirement: The app asks for the approvals while it is open

The app SHALL send `GET /api/approvals` when it is opened and every 5 seconds after that until it locks. While it is locked it SHALL send none.

#### Scenario: An approval that comes while the app is open

- **WHEN** A asks for `first` while P is open
- **THEN** P shows its card within 7 seconds

#### Scenario: An approval that waits already

- **WHEN** A asked for `first` a minute before the person opens P
- **THEN** P shows its card within 3 seconds after the answer of the person, on a network that answers each request within half a second

#### Scenario: A locked app

- **WHEN** P is locked for a minute
- **THEN** the server got no request of it in that minute

### Requirement: The app reads the entries of the person at each opening

At each opening the app SHALL send `GET /api/entries`, then ask for the ciphertexts of the entries that are not deleted, 40 at most in one request, and open each by the spec `entries-of-an-account`. An entry that does not open, or opens to what is no entry, SHALL count as one that the account does not hold. The app SHALL send no request that changes an entry.

#### Scenario: Ninety entries

- **WHEN** the account holds 90 entries and 5 deleted ones, and P is opened
- **THEN** one request without identifiers and three with 40, 40 and 10 were sent, and none names a deleted entry

#### Scenario: An entry that does not open

- **WHEN** the ciphertext of `second` has a changed byte, in a second run opens to `{}`, and A asks for `first` and `second`
- **THEN** each time the card says of `second` that this device has no such key, and shows `first` as one that it has

#### Scenario: A key that is changed on a computer

- **WHEN** the value of `first` is changed on a computer while P is locked, and the person opens P and approves a run of `first`
- **THEN** the run gets the new value

#### Scenario: The requests of many openings

- **WHEN** P is opened ten times and answers a card of each kind, and the requests that the server got are read
- **THEN** each request to `/api/entries` is a `GET`

### Requirement: The app shows no card before it read the entries

Until the entries were read after an opening, the app SHALL show no card. In their place it SHALL show `요청을 가져오고 있어요`.

#### Scenario: Entries that take long

- **WHEN** A asks for `first`, and the server answers `GET /api/approvals` at once and `GET /api/entries` after 4 seconds
- **THEN** P shows `요청을 가져오고 있어요` for these 4 seconds, and then the card with `승인`, and at no moment says that this device has no such key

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

### Requirement: The app says that no approval waits

When the server answered that none waits and the app shows no card, it SHALL show `기다리는 요청이 없어요`.

#### Scenario: Nothing waits

- **WHEN** P is opened while no approval waits
- **THEN** it shows `요청을 가져오고 있어요` until the answers of the server, and then `기다리는 요청이 없어요`

### Requirement: The app says that it does not reach the server

When a `GET /api/approvals`, a `GET /api/asking-devices` or a `GET /api/entries` that no press sent got no answer or one that does not fit, the app SHALL show `서버에 연결할 수 없어요. 연결되면 이어서 보여 줄게요` at the lower edge of the screen, where it moves no card, and not as an alert. It SHALL send the request that failed again with its next `GET /api/approvals`, and take the sentence away when each of the three has an answer that fits. Beside the sentence it SHALL not show `기다리는 요청이 없어요`.

#### Scenario: A tunnel

- **WHEN** the iPhone has no network for 20 seconds while P shows a card
- **THEN** the sentence stands within 15 seconds, the card stays where it is and can be pressed, and the sentence is gone within 7 seconds after the network is back

#### Scenario: An opening without a network

- **WHEN** A asks for `first`, the person opens P without a network, and the network comes back after 20 seconds
- **THEN** P showed the sentence, and neither `기다리는 요청이 없어요` nor a card, and shows the card with `승인` within 10 seconds after the network is back

#### Scenario: One request of the three

- **WHEN** the server answers `GET /api/entries` with 503, in a second run `GET /api/asking-devices` with a body that does not fit, and the other two rightly
- **THEN** each time the sentence stands, and is gone after the first right answer to that request

### Requirement: The app knows the entries of the person alone

A key of the question or a login for the page that is not among the held entries SHALL count as one that the device does not have, also when a company of the person has it, and a held one SHALL count as the only one, also when a company has one of the same name. The app SHALL send no request for the entries of a company.

#### Scenario: A key of a company

- **WHEN** A asks for `shared`, which only a company of the person has
- **THEN** the card shows `이 기기의 금고에 shared 키가 없어요`, `키가 하나씩 있는 다른 기기에서는 승인할 수 있어요. 이유를 보내면 이 요청은 끝나요`, `이유 보내기` and `거절`, and no `승인`, and the server got no request that begins with `/api/companies`

#### Scenario: A name that a company has too

- **WHEN** a company of the person has a key `first` too, and A asks for `first`
- **THEN** the card has `승인`, and the answer holds the value of the person

#### Scenario: A login of a company

- **WHEN** A asks for a login for `https://mail.example`, for which only a company of the person has a login
- **THEN** the card shows `이 기기의 금고에 이 사이트의 계정이 없어요`, `이유 보내기` and `거절`, and no `승인`

#### Scenario: A site for which a company has a login too

- **WHEN** the person has one login for `https://mail.example` and a company of the person has another, and A asks for a login for that page
- **THEN** the card shows the login of the person alone, `승인` can be pressed without a pick, and the answer holds that login

### Requirement: The app says what it cannot give as the extension does

A card of the app SHALL do what these requirements of the spec `approvals-in-the-extension` say: "The card says which key the vault of its device cannot give, and why", "A device answers which keys it cannot give", "The card says before `이유 보내기` that it ends the request" and "A device answers that it holds no login for the page".

#### Scenario: Two keys of one name

- **WHEN** the account holds two keys `first` without an environment, and A asks for `first`
- **THEN** the card shows `이 기기의 금고에 first 키가 여러 개예요` and `이유 보내기` in the place of `승인`

#### Scenario: Reasons

- **WHEN** the person presses `이유 보내기` at a card of a run of `first` and of `missing`, which the account does not hold
- **THEN** the card shows `이유를 보냈어요`, and the run ends with 1 and names `missing` alone

#### Scenario: The scenarios of the extension

- **WHEN** the scenarios of those four requirements are run with the app
- **THEN** each holds

### Requirement: A person picks one of several logins on the app

When more than one held login fits the page, the card SHALL do what these requirements of the spec `approvals-in-the-extension` say: "A person picks one of several logins before `승인`", "A pick stays with its login" and "The pick stands still while `승인` is sent and once the server took an answer".

#### Scenario: Two logins

- **WHEN** A asks for a login for `https://mail.example`, and the person presses `메일`, then `업무 메일` and then `승인`
- **THEN** the card showed `채울 계정을 골라 주세요`, `승인` could not be pressed before the pick, and the answer holds the user name `two`

#### Scenario: The scenarios of the extension

- **WHEN** the scenarios of those three requirements are run with the app
- **THEN** each holds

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

### Requirement: `거절` on the app refuses the approval

On a press of `거절` the app SHALL send one `PUT /api/approvals/<id>` with `answer` null and without reading the entries, and after the answer 200 show `거절했어요`.

#### Scenario: A question that the person did not expect

- **WHEN** a command of the Mac of A waits, and the person presses `거절` on P
- **THEN** the server got no `GET /api/entries` after the press, the card shows `거절했어요` without a button, and the command ends without a key

### Requirement: A press on a card of the app waits for its answer

From a press on a card until the server answered its last request or 10 seconds passed, no button and no login of that card SHALL take a press. A press that has no answer after 10 seconds SHALL send nothing more.

#### Scenario: Two quick presses

- **WHEN** the person presses `승인` twice within half a second, and then `거절`, and the server answers after 2 seconds
- **THEN** one `PUT /api/approvals/<id>` was sent, that of `승인`

#### Scenario: Entries that come after the press was given up

- **WHEN** the person presses `승인`, the server answers its `GET /api/entries` after 12 seconds, and the person presses `거절` after 11
- **THEN** one `PUT /api/approvals/<id>` was sent, that of `거절`

### Requirement: A press is finished after the app left the screen

When the app goes to the background while a press waits for its answer, it SHALL send what is left of the requests of that press, and hold what the press needs, and that alone, until the answer or until the 10 seconds of the press passed.

#### Scenario: A person who presses and leaves

- **WHEN** a command of the Mac of A waits for `first`, the person presses `승인` and goes to another app before the `GET /api/entries` of the press was answered
- **THEN** the command starts with the value of `first`, and the app holds no entry, no key of the account and no answer after that

#### Scenario: The next opening

- **WHEN** the person then opens P again
- **THEN** the question of the iPhone is asked, and P shows `기다리는 요청이 없어요`

### Requirement: A card of the app takes no press right after it appeared, changed or moved

The cards of the app SHALL do what the requirement "The buttons of a card take no press right after the card appeared or its buttons changed" of the spec `approvals-in-the-extension` says. During the first second after a card moved without a touch of the person, as when a card above it changed its height, no button and no login of it SHALL take a press either.

#### Scenario: A card that comes under the finger

- **WHEN** a card appears, and the person presses the place of its `승인` half a second later, and once more 2 seconds after it appeared
- **THEN** the first press sent no request, and the second one is answered with `승인했어요`

#### Scenario: A card that moved

- **WHEN** the first of two cards gets a further line of text, and the person presses `승인` of the second half a second later
- **THEN** that press sent no request

#### Scenario: The scenarios of the extension

- **WHEN** the scenarios of that requirement are run with the app
- **THEN** each holds

### Requirement: The app tells what became of an answer as the extension does

A card of the app SHALL do what these requirements of the spec `approvals-in-the-extension` say: "An answer that comes too late is told", "A request of a card that failed may be sent again" and "An answer that may have arrived is sent again as it was".

#### Scenario: Another device was faster

- **WHEN** the person refuses the approval on a computer, and presses `승인` on P before P asked again
- **THEN** the card shows `이미 끝난 요청이에요` and no button

#### Scenario: An answer that was lost

- **WHEN** the server takes the answer of `승인` and its reply is lost, and the person presses `승인` again
- **THEN** the card had `승인` and no `거절` between the two presses, both requests hold the same bytes, and the card shows `이미 끝난 요청이에요. 앞서 보낸 답이 전해졌을 수 있어요`

#### Scenario: The scenarios of the extension

- **WHEN** the scenarios of those three requirements are run with the app
- **THEN** each holds

### Requirement: A card stays in its place until the app locks

The cards of the app SHALL do what the requirement "A card keeps its place while the popup is open" of the spec `approvals-in-the-extension` says.

#### Scenario: Two approvals that ended

- **WHEN** P shows the cards of two approvals, the person refuses the first, and the second ends after 10 minutes, while the person touches the screen now and then
- **THEN** the first shows `거절했어요`, the second `이미 끝난 요청이에요` within 7 seconds, neither has a button, and neither moved

#### Scenario: A second approval

- **WHEN** A asks for `first`, and 20 seconds later another Mac of the person for a login
- **THEN** the card of the login stands below that of the run, which did not move

### Requirement: The app tells of an approval below the edge of the screen

While a card that can be answered stands wholly below what the screen shows, the app SHALL show the button `기다리는 요청 보기` at the lower edge of the screen, where it moves no card. A press SHALL scroll to the first of those cards.

#### Scenario: A screen full of cards that ended

- **WHEN** the cards of ended approvals fill the screen of P, A asks for `first`, and the person presses `기다리는 요청 보기`
- **THEN** the button stood within 7 seconds, no card moved before the press, and the card of `first` is on the screen after it and the button is gone

### Requirement: The app shows no value of an entry

The app SHALL show no password and no value of a key, have no control that shows or copies one, and write nothing to the clipboard.

#### Scenario: Every screen

- **WHEN** the clipboard holds `before`, a card of each kind is shown, answered and stays, and the text and the controls of each screen are read after each step
- **THEN** no text holds a password or the value of a key, there is no control but those that this spec and the spec `connection-of-a-phone` name, and the clipboard holds `before`

### Requirement: The extension and the app read one file of examples of their bytes

The file `test-vectors/account.json` SHALL hold, for each form of bytes that the app makes or opens, one example that the code of the extension made, and one that the code of the app made where the app makes that form. The tests of the extension and those of the app SHALL each open every example, and check that the bytes that come without a random part are the same. The file SHALL hold no key of a person.

#### Scenario: The forms

- **WHEN** the file is read
- **THEN** it holds an example of the extension of the keys that come from the key of the account, of the wrapping of a connection key and of a one-time key, of the seal and the description of a device and of an asking device, of the signature of a request, of the ciphertext of an entry, and of a question and an answer of each kind, and one of the app of the seal and the description of a device, of the signature of a request and of an answer of each kind

#### Scenario: A change on one side

- **WHEN** one of the names under which a key is derived, one line of the bytes that are signed, or the first byte of a layout is changed in the extension, and in a second run in the app
- **THEN** a test of that side fails each time

#### Scenario: An answer of the app

- **WHEN** the tests of the extension open the example of an answer that the app made with the code that stands in for the asking Mac
- **THEN** it opens to the keys that the example names

#### Scenario: Where the examples come from

- **WHEN** the two programs that write the file are read
- **THEN** each key, each name and each value of an example is made by them, and none is read from an account
