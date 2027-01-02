# Proposal

## Why

A person who has just made a vault on the options page reads `금고를 만들었어요. 도구 모음의 Chrome Vault 아이콘을 눌러 계정을 추가해 주세요`. The sentence names one way to put the first login into the vault: to open the popup and type the site, the user name and the password. The extension has a second way that needs nothing typed twice: the person signs in at a site as always, and a question at the upper right of the page asks whether to keep that login. The sentence does not say so, and nothing else on the options page or in the popup does. A person who follows the sentence types each login by hand, and one who does not meets the question without having been told of it.

## What Changes

- After `완료` made a vault, with a master password or with a passkey, the options page says `금고를 만들었어요. 금고를 연 채 사이트에 로그인하면 저장할지 물어요. 그 사이트에서 도구 모음의 Chrome Vault 아이콘을 눌러 직접 추가할 수도 있어요`. The question comes while the vault is open, and the form that the popup opens holds the name and the address of the site of the tab.

Not changed:

- Where the sentence stands, which is the message at the top of the page, how long it stands, which is until the page shows another message, and what the page shows beside it.
- What the page says where `완료` made no vault.
- The question about a typed login, and the popup.
- The name `Chrome Vault`, and the words `계정` and `로그인`, which the screens of the extension use for one thing.
- What `vault file init` says in a terminal.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `passkey-of-a-vault`: the sentence of a vault that was made.

## Impact

- `extension/src/passkey-words.ts`, and the browser tests that read the sentence.
- No permission, no format of the vault file, no request to a server and no message between programs changes.
