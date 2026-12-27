# Proposal

## Why

A command and the Chrome of a connected Mac ask the devices of their person for a key or for a login. Today only another computer can answer, with the vault of its Chrome extension open. A person who left the house with a phone alone cannot answer, and the agent that works on the Mac at home stops.

## What Changes

- An app for iPhone, in the folder `ios/` of this repository, is a device of the account, as the extension of a computer is.
- The person connects it once: the address of the server, the mail address, the code of the mail, and a one-time key that the extension of a connected computer shows after `다른 기기 연결하기`, or the connection key that the person kept.
- After that the app opens with Face ID, Touch ID or the passcode of the iPhone. No password is typed. It locks when it leaves the screen, and finishes a press on `승인` that was made before that.
- While it is open, the app shows a card for each approval that waits, with the words of the card of the extension: which Mac asks, for which program and keys or for which site, and for how long. The person presses `승인` or `거절`, and picks a login first when several fit. The command or the browser on the Mac goes on as after an answer of the extension.
- The app keeps its connection on the iPhone and nothing of an entry. It reads the entries of the person from the server at each opening, holds them in memory and forgets them when it locks. It shows no password and no key.
- The keys with which the iPhone signs and opens are made in its Secure Enclave. The key of the account lies in the keychain, on this iPhone alone, and is given only after the question of Face ID.
- **A waiting command, and the box of a waiting login in Chrome, say `금고가 열린 기기에서` in the place of `금고가 열린 기기의 Chrome 확장에서`.**
- The extension and the app check the bytes that they exchange against one file of examples, so that one cannot change them without the other.
- When this unit is merged, nobody has the app on an iPhone yet. To hand it to people needs the Apple Developer Program. A person can put it on their own iPhone from Xcode with a free account of Apple, for 7 days at a time. It is built and tried in the simulator, on a Mac and in CI.
- Not in this unit:
  - A notification. Until there is one, a person learns of an approval by opening the app, or from the agent.
  - The entries of a company. The card says of such a key that this device does not hold it, and that another device can approve. Of two keys of one name, one of the person and one of a company, the app knows and gives that of the person, where the extension says that there are several.
  - A control that ends the connection on the iPhone itself. The list of the devices on a computer ends it.
  - The first device of an account, a connection with a passkey, a one-time key made on the iPhone, and `명령 연결 끊기`. The extension has all four.
  - A list of the entries, a change of one, and the filling of sign-ins on the iPhone.
  - The registration of the app at Apple. Its identifier is a placeholder until then.
  - An iPad and Android.

## Capabilities

### New Capabilities

- `connection-of-a-phone`: how the app is connected to an account, what it keeps on the iPhone, how it opens and locks, and what it does when its connection ended.
- `approvals-on-a-phone`: how the app learns of an approval, what a card shows, how a person answers, and what of the entries the app reads and holds.

### Modified Capabilities

- `runs-that-ask-another-device`: the line of a waiting run names no Chrome extension.
- `logins-that-ask-another-device`: the text of the box of a waiting login names none either.

## Impact

- New: `ios/`, with the project of Xcode, a Swift package for what needs no screen, and their tests, and a file of examples of the bytes, which a script of `extension/` writes and its tests check.
- `vault-key/`: one sentence. `extension/`: one sentence, and the script and the test of the examples.
- The server does not change. An open app sends `GET /api/approvals` every 5 seconds, as an open popup does.
- `.github/workflows/ci.yml` gets a job on macOS that lints the Swift code, runs the tests of the package and drives the app in a simulator.
- The lint of Swift of `code-checks` refuses `async` and the test frameworks today. It takes an app before the code of this unit is written, by a unit of Home, and this repository then moves its submodule.
- `docs/decisions.md` gets the decisions, `docs/platform-facts.md` what the simulator showed, and `README.md` how the app is built.
