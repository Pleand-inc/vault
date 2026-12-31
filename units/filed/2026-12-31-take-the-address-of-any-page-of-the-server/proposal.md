# Proposal

## Why

The page that connects a device starts with the field `회사 서버 주소` and says `회사에서 받은 주소를 넣어 주세요`. In a trial, two things stood in the way there:

- A person who has the web of the vault open in the next tab does not learn that its address is the one that is asked for. Nothing on the page names the web.
- When the person takes the address from the address bar, it is that of a page, such as `https://vault.company.example/install`. The field refuses it with `주소를 확인해 주세요. 예: vault.example.com`, although it names the server.

## What Changes

- The field takes the address of any page of the server and reads it as the address of the server.
- The description of the field says which address it is: `회사 금고 사이트의 주소를 넣어 주세요`.
- The app for the iPhone does the same, because its requirements are those of the page.

Not built: a button that copies the address on the web, and a server that is found without a person who names it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `account-of-a-device`: which texts are an address of a server, and the description of the field.
- `passkey-of-a-vault`, `connection-of-a-phone`: they name the description.

## Impact

- `extension/src/server-settings.ts`, `extension/src/account-words.ts` and `ios/VaultCore`, with their tests, and the section on the connection in `extension/README.md`.
- No format of a file and no request to a server changes.
