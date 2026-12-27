# Connect with any mail address

## Why

A server of a vault can be open: it takes each mail address, and its settings then name no domain of the mail. The page `회사 계정` refuses settings without `mailDomain`, so no device can be connected to such a server. It says that it found no server there.

## What Changes

- **The extension takes the settings of a server that name no domain of the mail.** A server that names one is taken as before. `address`, `name` and `passkeyDomain` stay needed, and a `mailDomain` that is there and is no domain name is still refused with the whole answer.
- **At an open server the page takes each mail address.** A text that is no mail address, or one longer than 254 characters, is told at the field and sent nowhere.
- **`docs/requests-of-the-server.md` says that `mailDomain` may be left out, and what it means.** It also says what a device does when a server has no words of the shops.

The words of the step of the address:

| Place | A server that names a domain, as before | An open server |
| --- | --- | --- |
| Label of the field | `회사 메일` | `메일 주소` |
| Under the field | `@company.example 메일로 코드를 보내요` | `이 주소로 코드를 보내요` |
| Message at the field | `@company.example 메일을 입력해 주세요` | `메일 주소를 확인해 주세요` |

What stays as it is:

- A device that holds a connection shows the address of that connection as text and no field, at each server.
- A device changes a password by itself only after its server gave it the words of the shops. An open server gives none, so no password is changed by itself there.

## What stays out

- The words `회사 계정` and `회사 서버` on the pages of the extension, which a person without a company reads too.
- A server that is opened, and a release of the vault. Both are acts of their own. The release comes first, because an installed vault of an earlier version refuses an open server.

## Capabilities

### Modified Capabilities

- `account-of-a-device`: which settings of a server the page takes, and which addresses it asks a code for.

## Impact

- `extension/src/server-settings.ts`, `extension/src/account.ts`, `extension/src/account-words.ts` and `extension/account/account.ts`, with their tests and the server that stands in for one there.
- `docs/requests-of-the-server.md`, `docs/decisions.md`, `README.md` and `extension/README.md`.
- No new request, no new value in a storage and no change of the file of the vault. The connection does not hold the domain of the mail, before and after.
