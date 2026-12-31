# Design

## Context

`addressIn` of `extension/src/server-settings.ts` reads what was typed at the step of the server, for the page of the account and for the options page. `ServerAddress(typed:)` of `ios/VaultCore` does it for the app. Both took an address with no path but `/`, no query, no fragment and no user, and gave its origin.

The server of the vault answers `/api/settings` at the address at which its web answers `/install`.

The step after `서버 찾기` shows the name and the address of the server before a mail address leaves the device.

## Goals / Non-Goals

- A person who has the web of the vault open connects with what the address bar holds.
- The label `회사 서버 주소` and the sentences of the two failures stay.
- Other places that read an address of a server, such as the settings that a server gives, take the bare address alone, as before.

## Design levels

- Screen: the task is to name the server once. What the person has at hand is the page in the next tab.
- Content: the description names a thing that the person can find, the site, in place of a text that somebody gave them.
- Web: the field keeps its type `url` and its hints. What was typed stays in the field, and the next step shows the address that was asked.

## Decisions

### The path, the query and the fragment are left out

- Reason: the address bar shows that of a page, and none of the three changes which server is meant.
- They are sent nowhere: the query of a page can hold what the person does there.
- Dropped: to take only the paths that the web has. The list would have to follow the web, and another path names the same server.
- Dropped: to write the bare address into the field after the press. The next step shows it, and after a failure the person looks for the mistake in what they typed.

### An address with a user is refused as before

- Reason: `name@company.example` is a mail address in the wrong field, and it would be read as the host `company.example`. In `https://vault.company.example@other.example` a person reads another host than the one that is asked.

### An `http` address is refused as before, with a path too

- Reason: a server without encryption is taken at `127.0.0.1` alone, for a trial on one computer.

### The app tells a scheme by the start of the text

`ServerAddress` took a text that holds `://` anywhere as one with a scheme. A query can hold the address of another page, so the start of the text decides, as in the extension.

### The description is `회사 금고 사이트의 주소를 넣어 주세요`

- Reason: the web calls itself `금고`, and `사이트` is the word of the extension for a place that a person opens in the browser.
- Dropped: a second sentence that the address of any page will do. A person who pastes one finds that it is taken, and nobody has to read it.

### No button that copies the address, and no look for a server by the extension

- The web shows the address, and its unit decided against a button that needs a script.
- A look at the addresses of the open tabs would send a request to sites that the person did not name.

## Risks / Trade-offs

- A path that was typed by mistake is not told. The step after it shows the address that was asked.
- A vault up to the version 1.1.48 refuses the address of a page, as before.

## Scenario review

4 requirements were searched. The run returned 15 clauses, 4 clauses that no scenario shows in full, and 3 behaviors.

Ended: 2026-12-31T04:23:06Z

Cut:

- The page asks for the settings of the server at the address that the person sent: the scenario "The address of a page of the server" was written for the path, the query and the fragment, and the texts with one of the three went out of the scenario "Texts that are no address of a server", because they are addresses of the server now.
- Nothing else was cut: each other requirement states one behavior and changes in one sentence that the page shows.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| One field at the step of the server | | "The step of the server" names no other field |
| A device whose connection holds no server shows the field with the old description | "The description of the field says which address it is" of the proposal, and the new sentence of the requirement | "The step on a device whose connection holds no server" |
| A text with a port and no scheme is read as one with a scheme and refused | "The field takes the address of any page of the server" of the proposal, and "with `https://` before it when it names no scheme" | "Forms of one address" with `vault.company.example:8443` |
| At `패스키로 금고 만들기`: what a send asks for the address of a page, the hints of the field, and that `서버 주소 바꾸기` sends nothing | | "The address of a page of the server", "The press" and "`서버 주소 바꾸기`" of the spec `passkey-of-a-vault` |
| The link `회사 계정` of the options page holds the typed address of a page | "reads it as the address of the server" of the proposal | "The address of a page of the server" of the spec `passkey-of-a-vault` |

Asked:

- none

Dropped:

- The heading `회사 계정에 연결` at `패스키로 금고 만들기`: the requirement names the parts of the step that the options page takes, and the heading is not among them. This unit changes nothing of it.
- That the request of the app names nobody: "The scenarios of the extension" of the spec `connection-of-a-phone` runs the scenarios of that requirement.

Not searched: the sentence, the two scenarios and the things in four scenarios that the table above names.
