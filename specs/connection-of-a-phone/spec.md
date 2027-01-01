# connection-of-a-phone

## Purpose

States how the app for iPhone is connected to the account of a person, which keys it makes, what it keeps on the iPhone, how it opens and locks, and what it does when its connection ended.

The app is a device of the account, as the extension of a computer is. The account, the key of the account, the proof, the seal and the description of a device, a one-time key and a connection key are those of the spec `account-of-a-device`. An entry is one of the spec `entries-of-an-account`, and an approval, its question and its answer are those of the spec `approvals-in-the-extension`. The server is the one that `docs/requests-of-the-server.md` describes.

The app is open from the moment at which the question of the iPhone was answered until it locks. The question of the iPhone is the one with which iOS asks for Face ID, for Touch ID or for the passcode. The connection of the app is the address and the name of the server, the mail address, the identifiers of the person and of the device, the two private keys and the key of the account.

Where a requirement below says that the app does what a requirement of another spec says of the page or of the device, the app stands in the place of it. A scenario that runs the scenarios of that requirement leaves out those that name a thing that the app does not have, such as a passkey, a window or the vault of a password.

In the scenarios the server is a stand-in at `https://vault.company.example` with the name `보기 회사` and, where a scenario says nothing else, the mail domain `company.example`, D is a connected extension of the person `name@company.example`, and P is the app on an iPhone that has a passcode. What a scenario says of iOS itself, such as whether an item of the keychain is given without a question, is seen on an iPhone and not in a simulator.

## Requirements

### Requirement: The app shows the server before it asks for the mail

Without a connection the app SHALL show the step of the server and then the step of the address as the page of the account does by these requirements of the spec `account-of-a-device`: "The page asks for the address of the server of the company", "The page asks for the settings of the server at the address that the person sent", "The request for the settings of a server names nobody", "The page takes the settings of a server as a whole or not at all", "The page shows what the person is about to connect to before it asks for the mail" and "`서버 주소 바꾸기` goes back to the step of the server".

#### Scenario: A server of the vault

- **WHEN** the person types `vault.company.example` and presses `서버 찾기`
- **THEN** the app showed the heading `회사 계정에 연결` and the field `회사 서버 주소` with the description `회사 금고 사이트의 주소를 넣어 주세요`, one `GET /api/settings` was sent to `https://vault.company.example`, and the app shows `보기 회사`, `https://vault.company.example`, the field `회사 메일`, `코드 받기` and `서버 주소 바꾸기`

#### Scenario: An address without a server of the vault

- **WHEN** the address answers with a page, in a second run with a redirect, in a third with settings without `name`, and in a fourth not at all
- **THEN** each time the app shows `이 주소에서 회사 서버를 찾지 못했어요. 주소를 확인하거나 잠시 뒤에 다시 시도해 주세요` at the field, which holds what was typed, and the address of the redirect got no request

#### Scenario: An address without encryption

- **WHEN** the person types `http://vault.company.example`, and in a second run nothing, and presses `서버 찾기`
- **THEN** no request was sent, and the app shows `주소를 확인해 주세요. 예: vault.example.com` at the field

#### Scenario: The scenarios of the extension

- **WHEN** the scenarios of those six requirements are run with the app
- **THEN** each holds

### Requirement: The app takes a code of the mail as the extension does

`코드 받기`, the step of the code and its buttons SHALL do what these requirements of the spec `account-of-a-device` say of the page for a device that holds no connection: "The page asks the server for a code for an address of the company", "The page asks a server that names no domain of the mail for a code for any mail address", "The step of the code gives a new code and goes back to the address", "A right code gives a ticket that stays in the memory of the page" and "A ticket that the server no longer takes sends the person back for a new code". `코드 받기` SHALL let go of a ticket that the app holds, so that a ticket goes to no server but the one that gave it. The app SHALL leave out the spaces around a typed code.

#### Scenario: A code that is right

- **WHEN** the person gives `name@company.example`, presses `코드 받기`, types the code of the mail and presses `연결`
- **THEN** the app sent one `POST /api/codes`, one `POST /api/tickets` and one `GET /api/keys`, and shows the step of the connection key

#### Scenario: A server that takes any mail address

- **WHEN** the settings of the server hold no `mailDomain`, and the person types `lee@other.example` and presses `코드 받기`
- **THEN** the app showed the field `메일 주소` with the description `이 주소로 코드를 보내요`, sent one `POST /api/codes` with that address, and shows the step of the code

#### Scenario: A ticket and another server

- **WHEN** the `GET /api/keys` after a ticket gets 503, and the person goes back to the step of the server, finds a second server, asks for a code for the same mail address there, types it and presses `연결`
- **THEN** the second server gets one `POST /api/tickets`, and no request that holds the ticket of the first

#### Scenario: A code with spaces around it

- **WHEN** the person types a right code with a space before and after it and presses `연결`
- **THEN** the `POST /api/tickets` holds the code without the spaces, and the app goes on

#### Scenario: A ticket that ended

- **WHEN** the server answers the `GET /api/keys` of `연결` at the step of the connection key with 401, in a second run the one right after the ticket, in a third that of `다시 확인`, and in a fourth the `POST /api/devices`
- **THEN** each time the app shows the step of the address with `코드를 확인한 지 오래됐어요. 코드를 다시 받아 주세요`

#### Scenario: The scenarios of the extension

- **WHEN** the scenarios of those five requirements are run with the app, an address of another domain, a text that is no address at a server that names no domain of the mail, a wrong code and no code among them
- **THEN** each holds

### Requirement: The app keeps the step of a connection while the person reads the mail

While the app is not connected, it SHALL keep its step, what the person typed and its ticket in memory when it goes to the background, and show them when it comes back. When iOS ended the app in between, it SHALL show the step of the server.

#### Scenario: The code is read on the same iPhone

- **WHEN** the person presses `코드 받기`, goes to the app of their mail, copies the code, and comes back after a minute
- **THEN** the app shows the step of the code for the same address, and the code connects

#### Scenario: An app that iOS ended

- **WHEN** iOS ends the app while the person reads the mail, and the person opens it again
- **THEN** the app shows the step of the server, and no file of it holds the ticket or the mail address

### Requirement: The app opens the key of the account with the key that the person types

The step of the connection key of the app SHALL show the heading, the field, its description, the button and the messages, and on `연결` do with the typed key, what the requirement "A further device opens the key of the account with the key that the person types" of the spec `account-of-a-device` says of the page.

#### Scenario: A one-time key that D shows

- **WHEN** D shows a one-time key, and the person types it in small letters, without its hyphens and with `o` for `0`
- **THEN** the app showed the heading `연결 키 입력` and the field `연결 키`, and sends one `POST /api/devices`, whose `proof` is that of the account

#### Scenario: The connection key that the person kept

- **WHEN** no computer of the person is at hand, and the person types the connection key that they kept
- **THEN** the app sends one `POST /api/devices`, whose `proof` is that of the account, and the kept connection key connects a further device after that

#### Scenario: The scenarios of the extension

- **WHEN** the scenarios of that requirement are run with the app, a text that is no key, a key of another account, a one-time key that ran out and the second of two wrappings among them
- **THEN** each holds

### Requirement: The app says how to get a one-time key when the account has nothing that a typed key opens

When the account has a proof and `GET /api/keys` holds no wrapping of the kind `recovery` or `admission` whose first byte is 1, the step of the connection key SHALL show `연결된 기기의 계정 페이지에서 '다른 기기 연결하기'를 눌러 일회용 키를 만들어 주세요` between the heading and the field. With such a wrapping it SHALL not show the sentence.

#### Scenario: An account that only a passkey opens

- **WHEN** the account has no wrapping, in a second run one of the kind `passkey` alone, and in a third one of the kind `recovery` whose first byte is 2
- **THEN** each time the step shows the heading, then the sentence, then the field and `연결`, and a one-time key that D makes after that connects the app

#### Scenario: An account with a key that can be typed

- **WHEN** the account has a wrapping of the kind `recovery`, and in a second run one of the kind `admission`, whose first byte is 1
- **THEN** the step shows the field without the sentence

### Requirement: The app tells a request of the connection that failed as the extension does

At each step of the connection the app SHALL do what these requirements of the spec `account-of-a-device` say of the page: "A press waits for its answer", "A refusal that is not of the person's doing is told as a moment to wait" and "An answer that the page does not expect changes nothing".

#### Scenario: A server that is away at the step of the connection key

- **WHEN** the person types a right one-time key, and the server answers the `GET /api/keys` of `연결` with 503, and in a second run not at all
- **THEN** the app shows `지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요`, the field holds the key, and a second press connects the app

#### Scenario: The scenarios of the extension

- **WHEN** the scenarios of those three requirements are run with the app
- **THEN** each holds

### Requirement: The app makes no account

When `GET /api/keys` says that the account has no proof, the app SHALL show `아직 연결된 컴퓨터가 없는 계정이에요. 컴퓨터의 확장에서 먼저 연결해 주세요` and the button `다시 확인` in the place of the step of the connection key, and SHALL send no `POST /api/devices`. `다시 확인` SHALL send `GET /api/keys` again.

#### Scenario: A person without a connected computer

- **WHEN** a person whose account has no proof gives a right code
- **THEN** the app shows that sentence and `다시 확인`, no field for a key and no button `연결`, and the account still has no proof

#### Scenario: A computer that was connected meanwhile

- **WHEN** the person then connects a computer and presses `다시 확인`
- **THEN** the app shows the step of the connection key

### Requirement: The app adds itself as a device with keys of its own

The app SHALL make a key pair for signatures and one for encryption in the Secure Enclave, and send `POST /api/devices` with their public keys, the proof, the seal and the description by the spec `account-of-a-device`. The name in the description SHALL be the model of the device, such as `iPhone`. After no answer or 503 it SHALL send the same request once more, and after 409 it SHALL make two new key pairs and send once more. An app that got no answer 200 or 201 SHALL hold no connection, also when it ended before the answer came.

#### Scenario: The list on the computer

- **WHEN** the app was connected, and the page of the account is opened on D
- **THEN** its list of the devices shows `iPhone` as a device whose seal holds, and offers to end it

#### Scenario: The private keys

- **WHEN** the items that the app wrote for its two private keys are read on another device
- **THEN** no key can be made of them there, because each holds what the Secure Enclave of P alone opens

#### Scenario: An answer that was lost

- **WHEN** the server takes the first `POST /api/devices` and its answer is lost, and in a second run the first is answered with 503
- **THEN** the second one holds the same public keys, the app is connected, and the account got one device

#### Scenario: Keys that the server holds for another device

- **WHEN** the server answers the first `POST /api/devices` with 409 `keys-are-taken`, and in a second run both of them
- **THEN** the second request holds two other public keys each time, the app of the first run is connected, and that of the second shows `문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요` and is not

#### Scenario: An app that ended before the answer

- **WHEN** the app is ended after the server took `POST /api/devices` and before the answer came, and is started again
- **THEN** it shows the step of the server, and the list on D shows an `iPhone` that the person can end there

### Requirement: The key of the account is given only after the question of the iPhone

The app SHALL keep the key of the account as an item of the keychain that iOS gives only to a present person and that exists only while the iPhone has a passcode, on this iPhone alone. It SHALL write the item before it sends `POST /api/devices`, SHALL send none when the keychain did not take the item, and SHALL write the key nowhere else.

#### Scenario: The item

- **WHEN** the attributes with which the app adds the item are read
- **THEN** they are the accessibility `kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly` with the flag `userPresence`, and the item is not synchronizable

#### Scenario: A keychain that does not take the item

- **WHEN** the keychain refuses to add the item
- **THEN** no `POST /api/devices` was sent, and the app shows `문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요`

#### Scenario: A backup on another iPhone

- **WHEN** an iPhone is set up from a backup of the iPhone of P, and the app is opened there
- **THEN** the app has no key of the account, and shows the step of the server

### Requirement: The app asks for a passcode of the iPhone first

While the iPhone has no passcode, the app SHALL show `iPhone에 암호를 먼저 설정해 주세요` in the place of every other screen, and send no request. It SHALL look again each time it comes back to the screen.

#### Scenario: An iPhone that never had a passcode

- **WHEN** the person starts the app on an iPhone without a passcode, sets a passcode in the settings of iOS and comes back
- **THEN** the app showed that sentence and no field, and then shows the step of the server

#### Scenario: A passcode that was taken off

- **WHEN** the person takes the passcode off the iPhone of P, starts the app, sets a passcode and comes back
- **THEN** the app showed that sentence and sent no request, and then shows the step of the server with `이 iPhone을 다시 연결해 주세요`, because iOS removed the key of the account with the passcode

### Requirement: The app writes no secret into a file

The files of the app SHALL hold of its connection the address and the name of the server, the mail address and the two identifiers alone, and SHALL be left out of a backup. The keychain SHALL hold the two private keys and the key of the account of the app alone. No file and no setting SHALL hold a code, a ticket, a typed key, a private key, the key of the account, or any part of an entry, of a question or of an answer, and the app SHALL write no line to the log of iOS. It SHALL keep no cookie and no copy of an answer of the server on the iPhone.

#### Scenario: The folder of the app and the log after an approval

- **WHEN** the app was connected, opened, showed a card of a run and one of a login, answered both, answered a third with `이유 보내기` and locked, and every file below its folder, that of its settings among them, and every line of its process in the log are read
- **THEN** none holds the code, the ticket, the typed key, a private key, the key of the account, a password, the value of a key, a user name, the title or the note of a login, the name or the environment of a key, the name of a program, the name of the Mac, the site or the reason, and the app itself wrote no line of the log

#### Scenario: The keychain after an approval

- **WHEN** the items that the app has in the keychain are read after that
- **THEN** they are three, the two private keys and the key of the account

#### Scenario: The file of the connection

- **WHEN** the files that the app wrote are read, and their attributes with them
- **THEN** there is one, which holds those five values and no other, the mail domain of the server not among them, and is marked as left out of a backup

#### Scenario: An answer of the server that may be kept

- **WHEN** the server sends each answer with a cookie and with `Cache-Control: max-age=3600`
- **THEN** no request of the app carries the cookie, each `GET /api/entries` reaches the server, and no file below the folder of the app holds the cookie or an answer

### Requirement: The app opens with the question of the iPhone

When the app was just connected, when it is started with a connection, and when it comes back to the screen locked, it SHALL ask the question of the iPhone once by itself, with the reason `승인을 기다리는 요청을 보여 주려고 해요`, and open when the person answered it. It SHALL take the key of the account with that same answer, so that the person is asked once. While it is locked it SHALL show the button `열기`, which asks again, and nothing of an approval.

#### Scenario: A face that matches

- **WHEN** the person starts the connected app and looks at the iPhone, and in a second run comes back to it from another app
- **THEN** one question was asked with that reason, and the app shows the approvals

#### Scenario: The first opening

- **WHEN** the person presses `연결` with a right one-time key while a Mac of the person asks for a key
- **THEN** the question is asked by itself, and the card is shown after its answer

#### Scenario: A person who cancels

- **WHEN** the person cancels the question while an approval waits, and then presses `열기` and answers it
- **THEN** the app showed `열기` alone and sent no request after the first, asked no second question by itself, and shows the approval after the second

### Requirement: The app locks when it leaves the screen

The app SHALL lock when it goes to the background. It SHALL not lock for something that stands in front of it for a moment, such as its own question or the Control Center.

#### Scenario: Another app

- **WHEN** the open app shows a card, the person goes to another app and comes back a second later
- **THEN** the question of the iPhone is asked, and the card is shown only after its answer

#### Scenario: The Control Center

- **WHEN** the person opens the Control Center over the open app and closes it
- **THEN** the app is open and asks no question

#### Scenario: Its own question

- **WHEN** the person answers the question of the iPhone, which stood in front of the app
- **THEN** the app is open, and asks no second question

### Requirement: The app locks after 5 minutes without a touch

The open app SHALL lock when nobody touched it for 5 minutes. A request of the app and a card that comes or changes SHALL count as no touch. The app SHALL leave the time after which iOS turns the screen off as the person set it.

#### Scenario: An iPhone that lies on a table

- **WHEN** iOS never turns the screen off, and the open app stays on it for 5 minutes without a touch, while approvals come and go
- **THEN** it is locked, shows `열기`, and asked no question by itself

#### Scenario: A person who reads

- **WHEN** the person scrolls the cards 4 minutes after the opening
- **THEN** the app is open for 5 minutes after that

#### Scenario: An iPhone that turns its screen off

- **WHEN** iOS turns the screen off after 30 seconds, and nobody touches the open app
- **THEN** the screen is off after 30 seconds, and the app is locked

### Requirement: A lock forgets what the app held

When the app locks it SHALL let go of the key of the account, of every entry, of every question and of every answer, take the cards from its screen, and send no request until it is open again, but for what a press that is under way needs by the requirement "A press is finished after the app left the screen" of the spec `approvals-on-a-phone`.

#### Scenario: A request that is under way

- **WHEN** the app locks after it sent the `GET /api/entries` of an opening and before the answer came
- **THEN** no further request of it reaches the server, and after the next opening it reads the entries again

#### Scenario: What the app holds while it is locked

- **WHEN** the open app holds two entries and shows two cards, and locks
- **THEN** it holds no key of the account, no entry, no question and no answer, and its screen has no card

### Requirement: The app covers its screen while it is not in front

While the app is on the screen and takes no touch, as in the app switcher, it SHALL cover what it shows. The cover SHALL stand at once, without an animation.

#### Scenario: The app switcher

- **WHEN** the open app shows a card, and the person opens the app switcher
- **THEN** the picture of the app in it shows neither the Mac, nor a key, nor a site, nor a user name

#### Scenario: The first picture

- **WHEN** the screen is read at the first frame after iOS said that the app is not in front
- **THEN** the cover stands in full

### Requirement: The app signs its requests as a device of the account

The open app SHALL sign each request by the requirement "A connected device signs each of its requests" of the spec `account-of-a-device`, with the key for signatures of its Secure Enclave, and follow a clock that is off by the requirement "A device whose clock is off signs once more with the time of the server" of that spec. It SHALL follow no redirect.

#### Scenario: A signature

- **WHEN** the open app asks for the entries with two identifiers in the query, and sends an answer to an approval
- **THEN** the server takes both signatures with the public key that the app sent, and refuses each when a byte of its path, its query or its body is changed

#### Scenario: The scenarios of the extension on the clock

- **WHEN** the scenarios of the requirement on the clock are run with the app, with a clock that is 10 minutes slow and with one that is 10 minutes ahead
- **THEN** each holds

#### Scenario: A redirect

- **WHEN** the server answers a signed request with a redirect to another address
- **THEN** that address got no request

### Requirement: An app whose connection ended forgets it

When the server no longer recognizes the app, by the second answer 401 of the same requirement on the clock, the app SHALL remove its connection with its keys from the iPhone, take the cards from its screen, and show `이 기기의 연결이 끊겼어요` with the button `다시 연결`, which shows the step of the server.

#### Scenario: A lost iPhone

- **WHEN** the person ends the iPhone in the list of the devices on D while the app is open
- **THEN** within 10 seconds the app shows that sentence and no card, and neither its files nor its items of the keychain hold a part of the connection

#### Scenario: `다시 연결`

- **WHEN** the person then presses `다시 연결`
- **THEN** the app shows the step of the server with an empty field, and a new connection adds a new device

#### Scenario: A server that is away

- **WHEN** the server answers with 503 for a minute, and in a second run not at all
- **THEN** the app keeps its connection

### Requirement: An app that was installed again starts without a connection

When the app has no file of a connection, it SHALL remove every item that an earlier installation left in the keychain, and then show the step of the server.

#### Scenario: An app that was deleted

- **WHEN** a connected app is deleted from the iPhone and installed again
- **THEN** when it shows the step of the server, the keychain holds no item of the app

### Requirement: An app whose key is gone asks to be connected again

When the app has the file of its connection and the keychain says that it holds no key of the account, the app SHALL send `POST /api/devices/<id>:end` for itself, without regard to the answer, remove the rest of the connection, and show the step of the server with `이 iPhone을 다시 연결해 주세요`. It SHALL keep the connection when the person cancelled the question, or when the keychain fails in another way.

#### Scenario: A key that is gone

- **WHEN** the item of the key of the account is removed from the keychain and the app is opened
- **THEN** it sends one `POST /api/devices/<id>:end` with its own identifier and no other request, it shows the step of the server with that sentence, its files and its keychain hold no part of the connection, and the list on D shows the iPhone no longer

#### Scenario: A server that is away

- **WHEN** the item is removed, and the server does not answer
- **THEN** the app sends that one request alone, and shows that same step within 10 seconds

#### Scenario: A keychain that fails

- **WHEN** the person cancels the question, and in a second run the keychain answers with another fault than that the item is not there
- **THEN** each time the app shows `열기`, and the next opening shows the approvals

### Requirement: The app can be used with large text

Each text of the app SHALL follow the size of text that the person set in iOS, with no text cut off and each control reachable by scrolling. Each control SHALL be at least 44 by 44 points.

#### Scenario: The largest text

- **WHEN** iOS is set to its largest accessibility size, and each step of the connection and a card of each kind is shown
- **THEN** every text is larger than at the size that iOS starts with and stands in full, and every control can be brought onto the screen and pressed

#### Scenario: The smallest control

- **WHEN** iOS is set to its smallest size, and the frames of the controls of each screen are read
- **THEN** none is less than 44 points wide or high

### Requirement: The app can be used with VoiceOver

Each control of the app SHALL have a name that VoiceOver reads. A message SHALL be read when it appears, and a login that is picked SHALL be told as picked.

#### Scenario: Names

- **WHEN** the elements of each screen are read as VoiceOver reads them
- **THEN** each field has its label as its name, each button the text that it shows, and of two logins the picked one alone is told as picked

#### Scenario: A message

- **WHEN** the person types a wrong code, and in a second run presses `승인`, with VoiceOver on
- **THEN** VoiceOver reads `코드가 맞지 않거나 시간이 지났어요. 코드를 다시 받아 주세요`, and `승인했어요`, without a move of the person
