# entries-of-a-company

## Purpose

States how the members of a company share entries of their vaults: how a device enrolls for a company, how the first device of a company and the devices after it are signed, how another device takes the place of the first, how the key of the company reaches each signed device and turns when a device leaves, how the entries of the company are matched, and what the page of the account and the popup show of them.

The account, the key of the account, the connection of a device, the seal of a device, the key of the file, the page of the account and the storages of the extension are those of the spec `account-of-a-device`. A match, an agreement, the content of an entry and the states of an entry are those of the spec `entries-of-an-account`. The server is the one that `docs/requests-of-the-server.md` describes. Bytes go to the server and come from it as base64url without padding, and an identifier is written as a UUID in lower case.

The server says which companies a person is a member of, and whether the person may manage the members of each. A device believes the server on these two, and on when a grant or a generation was added and a device, an enrollment or a grant ended. Which device holds which public key, and which key is the key of a company, it checks by signatures.

The state of a company is the answer of `GET /api/companies/<company>`: each device that was ever enrolled for the company, with its person, the mail address of that person, its two public keys, its signer and signature, the time of its end, and whether it has a wrapping of the newest generation; each grant, with the times of its addition and of its end; the newest generation; and the wrappings for the device that asks. A device stands for a company when neither it nor its enrollment ended and its person is a member.

A grant is the statement of a device that another one may sign. A root of a company is a device that signed its own grant, and the newest root is the one whose grant the server added last. Each device reckons from the root that it keeps: a device waits when it stands for the company and does not count as signed, also when its enrollment holds a signature that leads to no root, and a device may sign when it counts as signed, stands for the company, its person may manage the members, and it holds a grant that counts and did not end.

The key of a company has generations, numbered from 1, each 32 random bytes. A wrapping is the key of one generation, encrypted for the public key of one device and signed by the device that wrote it. A turn is the making of the next generation. A device shares the entries of a company when it stands for it and holds the key of its newest generation.

A company match is the part of a run of the background script that follows the match of the entries of the person and handles one company.

In the scenarios A is the company `플리앤드`. P is a member who may manage its members, with the devices D1 and D2 and the address `p@company.example`. Q is a member who may not, with the devices E1 and E2 and the address `q@company.example`. All are connected and their vaults are open. "A is shared" means that D1 is the root of A, that E1 was signed by D1, that no other device is enrolled, that both share the entries of A at the generation 1, and that both matched. R is a second member who may manage, with the device F1 and the address `r@company.example`. "D1 is gone" means that A was shared by D1, E1 and F1, each signed by D1 and F1 without a grant, and that the device D1 then ended.

## Requirements

### Requirement: A company match follows the match of the entries of the person

After each match of the entries of its person that did not stop, a device SHALL send one `GET /api/companies` and run one company match for each company of that answer, in ascending order of the identifiers.

#### Scenario: A member of two companies

- **WHEN** Q is a member of A and of another company B, and E1 matches
- **THEN** after the requests for the entries of Q, E1 sends one `GET /api/companies`, and then the requests of the company with the lower identifier before those of the other

#### Scenario: A person in no company

- **WHEN** the server answers `GET /api/companies` of a device with an empty list, and the device adds, changes and deletes entries and matches
- **THEN** the device sends no other request whose path starts with `/api/companies`, and its file, its agreements and its other requests are those of a match without this spec

#### Scenario: A match of the person that stopped

- **WHEN** `GET /api/entries` of E1 is answered 503
- **THEN** E1 sends no `GET /api/companies`

#### Scenario: An entry of the person that the server does not take

- **WHEN** a `PUT /api/entries/<identifier>` of E1 is answered 400
- **THEN** E1 goes on with `GET /api/companies` and the company match of A

### Requirement: No second run begins beside a company match

The company matches SHALL be part of the run that they follow, and a start during them SHALL be one during a match.

#### Scenario: A start during a company match

- **WHEN** a company match of E1 waits for an answer and a further start comes
- **THEN** no `GET /api/entries` is sent before the company match ended, and one further run follows it

### Requirement: A list of the companies that the device cannot use changes nothing

For an answer other than 200 to `GET /api/companies`, for one that does not fit its form, and for none, a device SHALL run no company match, and SHALL keep the entries of each company in its file and what it keeps of each company.

#### Scenario: A server without the request, and one that is away

- **WHEN** A is shared, and `GET /api/companies` of E1 is answered 404, 418, 503, 200 with a company without a name, and gets no answer
- **THEN** each time E1 sends no request whose path starts with `/api/companies/`, its file has the bytes that it had, what it keeps of A still opens to the root, the name, the key and the agreements, and the page shows how the entries of the person stand as without this request

### Requirement: A company match keeps what a match keeps

A company match SHALL sign its requests, follow a clock that is off, end a connection that the server no longer recognizes, stop when the vault locks, stop when the server is away, write the file by the revision that it read and leave the automatic lock as it is, each as the spec `entries-of-an-account` says of a match. A company match that stops because the vault locked, the server was away or the connection ended SHALL be followed by no other company match of that run.

#### Scenario: A lock, a server that is away and an ended device

- **WHEN** Q is a member of A and of B, and in the company match of the first the vault locks after an answer, a request is answered 503, a request gets no answer, and a request is answered 401 with the time of the clock of E1
- **THEN** each time E1 sends no further request in that run, and after the 401 its connection is marked as ended

#### Scenario: A lock and a server that is away before the file is written

- **WHEN** a company match of E1 read the ciphertext of a new entry of A, and before the file is written the vault locks, and when the read of the ciphertext is answered 503 and gets no answer
- **THEN** each time the host got no message that writes

#### Scenario: An entry that is saved while a company match runs

- **WHEN** a company match of E1 waits for the ciphertext of a new entry of A, and the person of E1 adds an entry in the popup before the answer comes
- **THEN** the file of E1 holds the added entry after that match, and both entries after the next one

#### Scenario: The automatic lock

- **WHEN** E1, whose vault locks by itself at a set time, takes an entry of A into its file and sends another
- **THEN** the time at which the vault locks by itself is what it was before the match

#### Scenario: A clock ten minutes ahead

- **WHEN** the clock of E1 is ten minutes ahead, and E1 matches with a new entry of A
- **THEN** the requests of the company match are signed with the moved clock, and each is answered 200 at its first sending

### Requirement: A request that a company match cannot go on with leaves that company for the next match

When the state of a company, the list of its entries, a read of its ciphertexts, or a request that adds a root, an enrollment, a signature, a grant, a wrapping or a generation is answered with a status for which this spec gives no behavior, or with an answer that does not fit its form, the device SHALL end the company match of that company, and go on with the next company. It SHALL keep what it already learned of the company, wrote to the file and agreed on.

#### Scenario: One of two companies

- **WHEN** Q is a member of A and of B, and the state of the first is answered 404, 418, and 200 with a device whose `encryptionPublicKey` has 64 bytes
- **THEN** each time E1 sends no further request for the first company, sends the requests of the second, and its file holds the entries of the first as before

#### Scenario: Each other request of a company match

- **WHEN** a device is in two companies, and in the company match of the first the list of the entries, a read of ciphertexts, and the request that adds a root, an enrollment, a signature, a grant, a wrapping and a generation are answered 418, each in a match of its own, and the list, the read and the generation also with a body that does not fit
- **THEN** each time the device sends no further request for the first company in that run and sends those of the second

#### Scenario: What a match learned before it ended

- **WHEN** a member left A, D1 added the generation 2 and got the answer 201, the list of the entries after it is answered 418, and D1 matches again
- **THEN** the second match adds no generation, and writes the entries of A again under the generation 2

### Requirement: The first device of a person who may manage becomes the root of a company without one

When the state of a company holds no generation and no grant, the device keeps no root of it, and its person may manage the members, a company match SHALL draw 32 random bytes as the key of the generation 1 and send one `PUT /api/companies/<company>/roots/<grant>`, whose path alone holds the new identifier of a grant to itself. Its body SHALL hold `signature`, the signature of its own enrollment by itself, `grant` with `signature`, that of the grant by itself, and `wrapping`, a wrapping of that key for itself. After the answer 201, or 200, which the server gives to a root that it took before, the device SHALL keep itself as the root of the company and the key as the generation 1.

#### Scenario: The first device of an admin

- **WHEN** A has no device, and D1 matches
- **THEN** one `PUT /api/companies/<A>/roots/<grant>` was sent, the grant of A has the identifier of that path, the body holds no identifier of it, the three signatures hold under the signature public key of D1 over the texts that this spec gives, its wrapping opens with the private key of D1 to 32 bytes, and after the answer 201 D1 keeps itself as the root and shares the entries of A in that same match

#### Scenario: One device in two companies

- **WHEN** D1 becomes the root of A and of B in one run
- **THEN** the keys of the two generations 1 differ, and so do the identifiers of the two grants

#### Scenario: Two devices at once

- **WHEN** D1 and a device of another person who may manage both read the state of A without a root, and both send the request
- **THEN** the server answers one with 201 and the other with 409, and the other then keeps the first as the root, enrolls itself without a signature, and holds no key of A

#### Scenario: An answer that was lost

- **WHEN** the server took the root request of D1, the answer did not reach D1, and D1 matches again
- **THEN** D1 sends no second root request, keeps itself as the root, and takes the key of the generation 1 from its wrapping

#### Scenario: A root request that arrived twice

- **WHEN** the root request of D1 reaches the server twice, and D1 gets the answer 200 to the second
- **THEN** D1 keeps itself as the root and shares the entries of A in that same match, and A has one grant and one generation

### Requirement: A device enrolls itself for a company that has a root

When the state of a company holds a root, and neither the device nor another device of its person that stands for the company is enrolled, a company match SHALL send one `PUT /api/companies/<company>/devices/<device>` with its own identifier and `signature` null, with no act of the person.

#### Scenario: The first device of a member

- **WHEN** D1 is the root of A, and E1 matches, and matches again
- **THEN** E1 sent one `PUT` with `signature` null and its own identifier in the path, and the state of A lists E1 as a device that waits

#### Scenario: A further device of a person whose first device stands

- **WHEN** E1 is enrolled for A, waiting and then signed, and E2 matches each time
- **THEN** E2 sends no `PUT` for an enrollment

#### Scenario: A further device after the first one ended

- **WHEN** E1 waited for a signature, the person ended E1 on the page of E2, and E2 matches
- **THEN** E2 enrolls itself without a signature

### Requirement: A device of a person who may not manage waits for a root

When the state of a company holds no root and the person of the device may not manage its members, a company match SHALL send nothing after the reading of the state.

#### Scenario: A member before the admin

- **WHEN** A has no device, E1 matches, D1 matches, and E1 matches again
- **THEN** the first match of E1 sent for A the reading of its state alone, and the second one enrolled E1

### Requirement: A device keeps the root of a company that it sees first

A device that keeps no root of a company SHALL keep, from the first state that holds a root whose signature of its own grant holds, the identifiers and the two public keys of the newest of these roots. While a state with a generation or a grant holds none of them, it SHALL send nothing after the reading of the state.

#### Scenario: The root at the first sight

- **WHEN** D1 is the root of A, and E1 matches for the first time
- **THEN** E1 keeps the identifiers and the two public keys of D1 as the root of A

#### Scenario: A root before and a root now

- **WHEN** D1 is gone, F1 became the new root of A, and a device of a third member matches for the first time
- **THEN** it keeps F1 as the root of A

#### Scenario: A state without a root that holds

- **WHEN** F1, which keeps no root of A, reads a state with the generation 1 and one device that signed its own grant with a signature that does not hold, and then a state with the generation 1 and no grant
- **THEN** each time F1 keeps no root, takes no wrapping, and sends for A nothing after the reading, neither an enrollment nor a root

### Requirement: A device refuses a state that lacks the root that it keeps

When the state of a company does not hold the root that a device keeps with the same two public keys, a company match SHALL send nothing after the reading of the state, write nothing to the file, and keep the root, the keys and the entries that it has.

#### Scenario: A root that is not there, and one with another key

- **WHEN** A is shared, and the server gives E1 a state of A without D1 in which another device is the root, then one in which D1 has another signature public key, one in which D1 has another encryption public key, and then the state of before
- **THEN** the first three times E1 sends nothing for A after the reading and its file has the bytes that it had, and the fourth time E1 shares the entries of A as before

### Requirement: A device keeps the root of a company that it left

A device SHALL keep the root of a company after it is no longer in the company and after its connection ended, until its connection is removed or its person accepts another root.

#### Scenario: A person who left and came back

- **WHEN** A is shared, the server says once that Q is no member of A, and then that Q is one again, with a state without D1 in which another device is the root
- **THEN** E1 refuses the state

#### Scenario: A connection that ended

- **WHEN** A is shared, E2 ends E1, and E1 matches
- **THEN** what E1 keeps of A opens to the root D1 and to no key

### Requirement: The page offers to make this device the new root when no device may sign

When, reckoned from the newest root of a company, no device may sign, the page of a device that keeps a root of that company and whose person may manage its members SHALL show, under the heading of the company and in the place of the sentence of a device that waits, `이 회사에 승인하는 기기가 없어요. 이 기기에서 승인하게 하면 다른 기기는 모두 다시 승인을 받아야 해요` and the button `이 기기에서 승인하기`. Otherwise it SHALL show neither.

#### Scenario: The only device that may sign is gone

- **WHEN** D1 is gone, each device matches, and the page is opened on F1 and on E1
- **THEN** the page of F1 shows the sentence and the button, and that of E1 does not

#### Scenario: The person of the only device that may sign manages no more

- **WHEN** A is shared by D1, E1 and F1, F1 has no grant, and the server says that P may no longer manage the members of A
- **THEN** the page of F1 shows the sentence and the button, and that of D1 does not

#### Scenario: Another device that may sign is left

- **WHEN** D1 gave F1 a grant, D1 ended, and the page of F1 is opened after a match
- **THEN** it shows neither, and lists the devices that wait with `승인`

#### Scenario: A new root that is gone too

- **WHEN** D1 is gone, F1 became the new root and ended without a grant to another device, and the page is opened on a device that keeps D1 as the root and whose person may manage
- **THEN** it shows the sentence and the button

#### Scenario: A device that waits

- **WHEN** D1 is gone, and the page is opened on a device that waits and whose person may manage
- **THEN** it shows the sentence and the button, and not `관리자의 승인을 기다리고 있어요`

#### Scenario: A device that keeps no root

- **WHEN** the one root of A signed its own grant with a signature that does not hold and ended, and the page is opened on a device that keeps no root of A and whose person may manage
- **THEN** it shows neither

### Requirement: `이 기기에서 승인하기` makes this device the new root after a confirmation

`이 기기에서 승인하기` SHALL ask `이 기기에서 승인할까요? 다른 기기는 이 기기를 받아들이고 다시 승인을 받아야 바뀐 항목을 받아요`, with the buttons `이 기기에서 승인하기` and `취소`. Only the first button of the question SHALL send one `PUT /api/companies/<company>/roots/<grant>`, whose path alone holds the new identifier of a grant to itself, with the signature of the own enrollment by itself, the signature of the grant by itself, and `wrapping` null. After the answer 201, or 200, which the server gives to a root that it took before, the device SHALL keep itself as the root of the company in the place of the one before, keep the keys that it holds, say `이제 이 기기에서 승인해요` and start a match.

#### Scenario: A signed device, one that waits and one that is not enrolled

- **WHEN** D1 is gone, and the person of a device that D1 signed, of one that waits and of one that is not enrolled, each of a person who may manage, presses the button and confirms, each in a company of its own
- **THEN** each time the question read `이 기기에서 승인할까요? 다른 기기는 이 기기를 받아들이고 다시 승인을 받아야 바뀐 항목을 받아요`, one `PUT /api/companies/<company>/roots/<grant>` was sent whose two signatures hold under the key of that device, whose path has an identifier that no grant of the company had, and whose body has no identifier and `wrapping` null, the device keeps itself as the root and the keys that it held, the page says `이제 이 기기에서 승인해요`, a match starts, and the page lists each other device that stands for the company under `승인을 기다리는 기기`

#### Scenario: `취소`

- **WHEN** the person presses the button and then `취소`
- **THEN** no request is sent, and F1 keeps D1 as the root

#### Scenario: Two admins at once

- **WHEN** D1 is gone, and the persons of F1 and of another device that may become the root both confirm, and the server takes that of F1
- **THEN** the other request is answered 409, that device keeps D1 as the root, and its page after its match asks to accept F1

#### Scenario: A press whose request arrived twice

- **WHEN** D1 is gone, the person of F1 confirms, the request reaches the server twice, and F1 gets the answer 200 to the second
- **THEN** F1 keeps itself as the root, its page says `이제 이 기기에서 승인해요`, and A has one grant of F1

### Requirement: A device whose new root was taken without an answer keeps itself as the root

When a device keeps another root, and the newest root of a state is the device itself by a grant to itself that it had not read before and whose signature holds under its own key, the device SHALL keep itself as the root as after the answer 201, with no press, and its open page SHALL say `이제 이 기기에서 승인해요`.

#### Scenario: An answer that did not come

- **WHEN** D1 is gone, the person of F1 confirms, the server takes the root request, the answer does not reach F1, and F1 matches with its page open
- **THEN** F1 keeps itself as the root, sent no second root request, and its page says `이제 이 기기에서 승인해요` and lists E1 with `승인`

#### Scenario: A grant that the device did not sign

- **WHEN** D1 is gone, and the state of A names F1 as the newest root by a grant whose signature F1 did not make
- **THEN** F1 keeps D1 as the root, and its page does not say `이제 이 기기에서 승인해요`

### Requirement: The page asks to accept a new root

When, reckoned from the root that the device keeps, no device may sign, the newest root of the state is another device whose signature of its own grant holds, and, reckoned from that root, a device may sign, the page SHALL show under the heading of the company `승인하는 기기가 바뀌었어요. 관리자 화면의 확인 글자와 같을 때만 받아들여 주세요`, the mail address of the person of that root, or `주소를 알 수 없는 멤버` in its place when the server gives none for that person, the fingerprint of that root, and the button `받아들이기`. It SHALL do so also when the device of that root ended. A device SHALL take another device as the new root in no other way. When the device that becomes the root again is the root that the device keeps, the page SHALL ask nothing: the device keeps it and goes on.

#### Scenario: The kept root is the root again

- **WHEN** D1, which E1 keeps as the root of A, lost its grant, no device may sign, D1 becomes the root of A again with a new grant of its own, and the page of E1 is opened
- **THEN** it shows neither `승인하는 기기가 바뀌었어요` nor `받아들이기`, and E1 counts the devices that D1 signs from then on as signed

#### Scenario: The page of a member after a new root

- **WHEN** D1 is gone, F1 became the new root of A, and E1 matches three times with its page open
- **THEN** the page shows the sentence, `r@company.example`, the fingerprint that the page of F1 shows for F1, and `받아들이기`, and E1 keeps D1 as the root

#### Scenario: A new root in one of two companies

- **WHEN** Q is a member of A and of `가나상사`, E1 stands signed for both, D1 is gone from A alone, F1 became the new root of A, and the page of E1 is opened after a match
- **THEN** the sentence, `r@company.example`, the fingerprint of F1 and `받아들이기` stand under the heading `플리앤드`, and none of them under `가나상사`

#### Scenario: A new root of a member without a mail address

- **WHEN** D1 is gone, F1 became the new root of A, the state gives no mail address for R, and the page of E1 is opened after a match
- **THEN** it shows the sentence, `주소를 알 수 없는 멤버`, the fingerprint of F1 and `받아들이기`

#### Scenario: Another root while the kept one leads to a device that may sign

- **WHEN** A is shared, and the state holds a further device that signed its own grant after D1 did
- **THEN** the page of E1 does not ask to accept it, and E1 counts that device as signed only when signatures lead from it to D1

#### Scenario: A new root that ended after it gave a grant

- **WHEN** D1 is gone, F1 became the new root and gave a second device F2 of R a grant, F1 ended, the person of E1 presses `받아들이기`, and `승인` is pressed at E1 on F2
- **THEN** before the press the page of E1 showed the fingerprint of F1 that the page of F2 shows, and after the match of E1 it counts F2 and itself as signed

#### Scenario: New roots that lead to no device that may sign

- **WHEN** D1 is gone, and the newest root of A is one whose signature of its own grant does not hold, one that ended without a grant to another device, one whose one grant ended, and one whose person may no longer manage and that gave no grant
- **THEN** each time the page of E1 does not ask to accept it

### Requirement: `받아들이기` takes the new root that the page shows

`받아들이기` SHALL make the device keep the identifiers and the two public keys that the shown fingerprint was made from as the root of the company in the place of the one before, with the keys that it holds left as they are. The page SHALL then say `새로 승인하는 기기를 받아들였어요` and start a match. It SHALL send no request for the press itself.

#### Scenario: The way of a member to the new root

- **WHEN** D1 is gone, F1 became the new root of A, and the person of E1 presses `받아들이기`
- **THEN** the page says `새로 승인하는 기기를 받아들였어요`, the first request after the press is that of a match which the press started, E1 keeps F1 as the root and the key of the generation 1 that it held, its page shows after that match `관리자의 승인을 기다리고 있어요` with its fingerprint, and the page of F1 lists E1 with `승인`

#### Scenario: Keys that changed behind the page

- **WHEN** the page of E1 shows the new root F1, the server then gives another encryption public key for F1, and the person presses `받아들이기`
- **THEN** E1 keeps the keys that the page showed, and refuses the state with the other key

### Requirement: A device that did not accept the new root goes on with what it holds

While the page asks to accept a new root, a company match SHALL send no enrollment, signature, wrapping and generation. It SHALL match the entries of the company as long as the device shares them.

#### Scenario: Before and after the turn of the new root

- **WHEN** D1 is gone, F1 became the new root, an entry of A is changed on E1 before the key turned and another one after it, and E1 matches after each without a press on `받아들이기`
- **THEN** the first change was sent, the second was not sent and stays in the file of E1, and E1 sent no other request that writes for A

#### Scenario: Occasions for each request that waits

- **WHEN** D1 is gone, F1 became the new root, a device that D1 signed has no wrapping of the newest generation, a member who has it left, E1 has a further device E2 that is not enrolled, and E1 matches without a press on `받아들이기`, and when E1 then ends and E2, which keeps D1 as the root, matches without that press
- **THEN** E1 sent no wrapping, no generation and no signature for E2, and E2 sent no enrollment

### Requirement: The devices of a company are signed again under a new root

A device whose enrollment holds a signature that an earlier root led to SHALL be signed again under the new root by `승인` on a device that may sign, and the new signature SHALL take the place of the one before. The device SHALL stay connected and enrolled, with the keys that it holds.

#### Scenario: A member with two devices

- **WHEN** A is shared by D1, E1, E2 and F1, D1 ended, F1 became the new root, E1 and E2 accepted it, the person of F1 presses `승인` at E1 and then, after a match of E1, at E2
- **THEN** before the second press E1 had sent no signature for E2 and the page of F1 listed E2 with `승인`, after it the enrollments of both hold a signature by F1 and both count as signed on F1, and both were connected all the time and hold the key of the generation 1

#### Scenario: A signature before the acceptance

- **WHEN** F1 became the new root, `승인` is pressed at E1, and the person of E1 presses `받아들이기` after it
- **THEN** E1 counts as signed in its first match after `받아들이기`

### Requirement: What a device signs for a company names its purpose and its parties

A signature of an enrollment, of a grant and of a wrapping SHALL be the 64 bytes `r ‖ s` of ECDSA on P-256 with SHA-256, by the key for signatures of the device that signs, over the UTF-8 bytes of lines joined by a line feed. The lines SHALL be these, with a public key and a hash in base64url and a generation in decimal:

| Line | An enrollment | A grant | A wrapping |
| --- | --- | --- | --- |
| 1 | `pleand-vault/company/enrollment/v1` | `pleand-vault/company/grant/v1` | `pleand-vault/company/wrapping/v1` |
| 2 | The company | The company | The company |
| 3 | The person of the device | The identifier of the grant | The generation |
| 4 | The device | The person of the device | The person of the device |
| 5 | Its encryption public key | The device | The device |
| 6 | Its signature public key | Its encryption public key | The person of the writer |
| 7 | The person of the signer | Its signature public key | The writer |
| 8 | The signer | The person of the signer | The SHA-256 of the wrapped key |
| 9 | | The signer | |

#### Scenario: The three texts of known values

- **WHEN** a device signs an enrollment, a grant and a wrapping of known values
- **THEN** each signature holds, by a computation outside the extension, over the lines that the table gives

#### Scenario: A signature in the place of another

- **WHEN** the signature of an enrollment is checked as that of a grant, that of a grant for A as one for B, that of a wrapping of the generation 1 as one of the generation 2, and that of an enrollment with one byte of each public key changed
- **THEN** none holds

### Requirement: A device counts as signed when signatures lead from it to the root

A device SHALL count another device of a company, and itself, as signed when it is the root that the device keeps, or when its enrollment holds a signature that holds under the signature public key of its signer, and that signer either counts as signed and is a device of the same person, or counts as signed and holds a grant that counts. A grant SHALL count when its signature holds and its signer is the root, or counts as signed and holds a grant that counts. A chain that does not end at the root SHALL count for nothing. A signer that ended, or whose grant ended, after it signed SHALL leave what it signed as it was.

#### Scenario: Each kind of chain

- **WHEN** D1 is the root of A, D1 signed E1 and F1, E1 signed E2 of the same person, D1 gave D2 a grant after it signed D2, D2 gave F1 a grant, and F1 signed a device of a fourth person
- **THEN** E1 counts each of them as signed

#### Scenario: Chains that do not reach the root

- **WHEN** the state of A holds a device of Q that a device of another person without a grant signed, two devices that signed each other, a device whose encryption public key was replaced after D1 signed it, a device that a stranger with a grant of its own signature signed, a device signed by F1, which D1 signed and whose grant names D1 as its signer with a signature that does not hold, and a device whose signature is bytes that are none
- **THEN** D1 counts none of them as signed, and writes no wrapping for them

#### Scenario: A signer that ended

- **WHEN** D1 signed E1, D2 holds a grant from D1, and the enrollment of D1 ends
- **THEN** E1 still counts as signed, and a device that D2 signs counts too

#### Scenario: A signer whose grant ended

- **WHEN** D2 holds a grant from D1 and signed a device of a third person, and the grant of D2 then ends while D2 stands
- **THEN** E1, which matched before the end, and a device whose first match is after it both count D2 and the device of the third person as signed

### Requirement: A device that ended stays ended

A device SHALL keep, for each company, which devices it read as ended, and SHALL count each of them as ended from then on, whatever a later state says.

#### Scenario: An end that the server takes back

- **WHEN** E1 read that D2 ended, and a later state gives D2 as not ended
- **THEN** E1 writes no wrapping for D2

### Requirement: What a device signs after its end counts for nothing

A device SHALL keep, for each company, which signed enrollments and grants it read. An enrollment or a grant that it reads for the first time after an earlier match read its signer as ended SHALL count for nothing, and a wrapping for this device SHALL not be taken when an earlier match read its writer as ended.

#### Scenario: A signature by a device that was ended before

- **WHEN** E1 read the state of A in which D2, which holds a grant, ended, and a later state holds an enrollment of a new device signed by D2, a grant signed by D2 and a wrapping of the generation 2 for E1 by D2, in each of which the signature holds
- **THEN** E1 counts the new device and the grant for nothing, and does not take the wrapping

#### Scenario: A device that was away

- **WHEN** D2 signed a device of a third person and wrote the generation 2, D2 then ended, and E1, whose last match was before all of it, matches
- **THEN** E1 counts that device as signed and takes the wrapping of the generation 2

#### Scenario: What was read before the end

- **WHEN** E1 read a device of a third person that D2 signed and a grant that D2 gave, D2 then ended, and E1 matches three times
- **THEN** after each match E1 counts that device as signed and that grant as one that counts

### Requirement: What a device signs while its person is no member counts for nothing

From the first state that no longer names the person of a device as a member until a state names the person as one again, a device SHALL count that device as one that ended, also when neither the device nor its enrollment did: an enrollment and a grant that it signed SHALL count for nothing and a wrapping that it wrote SHALL not be taken, when no match up to that first state read them.

#### Scenario: A newer generation from a member who left

- **WHEN** A is shared, D1 reads a state that says that Q is no member while E1 and its enrollment stand, and a later state that says so too holds the generation 2 with a wrapping for D1 by E1, a device of Q that E1 signed and a grant by E1, in each of which the signature holds
- **THEN** D1 takes no wrapping of E1, counts the device and the grant for nothing, and sends no entry of A under the generation 2

#### Scenario: A device that was signed before its signer left

- **WHEN** E1 signed E2, D1 reads both for the first time in the state that says that Q is no member, and Q is then a member again
- **THEN** D1 counts E1 and E2 as signed after the return, and wrote no wrapping for them before it

### Requirement: What a device signs after the end of its grant counts for nothing

An enrollment of a device of another person and a grant SHALL count for nothing when a device reads them for the first time after an earlier match read the grant of their signer as ended, that of the root to itself among them, unless the signer holds another grant that counts and did not end. The signer itself SHALL go on as a signed device of a member: a further device of its own person that it signs SHALL count, and its wrappings SHALL be taken.

#### Scenario: A device whose grant ended

- **WHEN** D2 holds a grant from D1, E1 reads a state in which that grant ended while D2 stands, and a later state holds for the first time a device of a third person signed by D2, a grant to F1 by D2, a further device of P signed by D2, and a wrapping of the generation 2 for E1 by D2
- **THEN** E1 counts the device of the third person and the grant for nothing, counts the further device of P as signed, and takes the wrapping

#### Scenario: Another grant after the end

- **WHEN** the grant of D2 ended, D1 gives D2 a new grant, and D2 then signs a device of a third person
- **THEN** E1 counts that device as signed

### Requirement: What a device signs while its person may not manage counts for nothing

From the first state that says that the person of a device may not manage the members until a state says that the person may, a device SHALL count that device, the root among them, as one whose grant ended, whether or not its grant did: an enrollment of a device of another person and a grant that it signed SHALL count for nothing, when no match up to that first state read them. What was read before SHALL stay as it was.

#### Scenario: A person who may no longer manage, with a grant that did not end

- **WHEN** D2 holds a grant from D1 and signed a device of a third person, E1 reads both, R becomes the only person who may manage, E1 reads a state that says so and in which the grant of D2 did not end, and a later state holds for the first time a device of a fourth person signed by D2, a grant to F1 by D2, and a further device of P signed by D2
- **THEN** E1 counts the device of the fourth person and the grant for nothing, and still counts D2, the device of the third person and the further device of P as signed

#### Scenario: A person who may manage again

- **WHEN** E1 read that P may not manage the members, a later state says that P may, and D2, whose grant from D1 did not end, then signs a device of a third person
- **THEN** E1 counts that device as signed

### Requirement: The fingerprint of a device is 16 characters made from its two public keys

The fingerprint of a device SHALL be the first 10 bytes of the SHA-256 of the UTF-8 bytes of `pleand-vault/company/fingerprint/v1`, a line feed, the 65 bytes of its encryption public key and the 65 bytes of its signature public key, written as a one-time key is written, in 4 groups of 4 characters with a hyphen between the groups. The page SHALL show it with the label `확인 글자`.

#### Scenario: One device on two pages

- **WHEN** E1 waits for a signature, and the page of the account is opened on E1 and on D1
- **THEN** both show, with the label `확인 글자`, the same 4 groups of 4 characters for E1, which a computation outside the extension gives for the two public keys of E1

#### Scenario: A public key that the server replaced

- **WHEN** the state of A that D1 reads holds another encryption public key for E1, and then another signature public key, than E1 has
- **THEN** each time the fingerprint of E1 on the page of D1 differs from the one on the page of E1

### Requirement: The page of a device that may sign lists the devices that wait

Under the heading of a company, on a device that may sign, the page SHALL show, when a device that stands for the company waits, the heading `승인을 기다리는 기기`, the sentence `의심스러우면 그 기기의 계정 페이지에 보이는 확인 글자와 같은지 비교해 주세요`, and one row for each such device, the one that waited longest first: the mail address of its person that the server gives, its fingerprint, the time at which it was enrolled, told as the list of the devices of the account tells a time, and the buttons `승인` and `끊기`. A device of a person for whom the server gives no mail address SHALL have its row too, with `주소를 알 수 없는 멤버` in the place of the address. On another device, and when none waits, it SHALL show none of these.

#### Scenario: A device of a member without a mail address

- **WHEN** a device of a member for whom the state gives no mail address waits for A, and the page of D1 is opened
- **THEN** the list has a row with `주소를 알 수 없는 멤버`, the fingerprint of that device, `승인` and `끊기`

#### Scenario: Two devices that wait

- **WHEN** E1 of Q was enrolled for A three minutes ago and a device of a third person one minute ago, and the page of D1 is opened
- **THEN** it shows the heading, the sentence and two rows, the first with `q@company.example`, the fingerprint of E1, `3분 전`, `승인` and `끊기`

#### Scenario: Pages without the list

- **WHEN** a device waits for A, and the page is opened on E1, which is signed and whose person may not manage, and on a device of a person who may manage that has no grant
- **THEN** neither shows `승인을 기다리는 기기`, the sentence below that heading, the address or the fingerprint of the device that waits, a button `승인`, or `끊기` for that device

#### Scenario: Devices that wait for two companies

- **WHEN** D1 may sign for A and for a second company, one device waits for A and another one for the second company, and the page of D1 is opened after a match
- **THEN** the heading, the sentence and the row of the device that waits for A stand under the heading `플리앤드`, and the heading, the sentence and the row of the other one under that of the second company, and neither part has the row of the other

#### Scenario: Devices that wait no more

- **WHEN** three devices of three members waited for A, one of them ended, the person of another one is no member any more, and the page of D1 is opened after a match
- **THEN** the list has one row, that of the third

#### Scenario: Nothing waits

- **WHEN** A is shared, and the page is opened on D1
- **THEN** it shows neither `승인을 기다리는 기기` nor the sentence below that heading

### Requirement: `승인` signs the device whose fingerprint the page shows

`승인` SHALL sign the enrollment of the device of its row with the two public keys that the shown fingerprint was made from, send one `PUT /api/companies/<company>/devices/<device>` with that signature, and ask no question before it. After the answer 200 the page SHALL say `<address>의 기기를 승인했어요` and start a match, which gives the device its wrapping.

#### Scenario: The first device of a member

- **WHEN** E1 waits for A, the person of D1 presses `승인` at its row, nothing else starts a match of D1, and E1 matches after it
- **THEN** one `PUT` with a signature by D1 was sent and then a wrapping for E1, the page of D1 says `q@company.example의 기기를 승인했어요` and lists E1 no longer as one that waits, and E1 shares the entries of A

#### Scenario: Keys that changed behind the row

- **WHEN** the page of D1 shows the row of E1, the server then gives another encryption public key for E1, and the person presses `승인`
- **THEN** the signature is over the keys that the row was made from, no device counts E1 with the other key as signed, and no wrapping is written for it

### Requirement: A press on a device of a company that the server does not take says so

For the answer 403 to the request of `승인`, `끊기` or `이 기기에서 승인하기` the page SHALL show `이 회사를 관리하는 권한이 없어요. 권한을 확인한 뒤에 다시 시도해 주세요`. For the answers 404 and 409 it SHALL show no sentence and start a match, after which it shows the devices as the state then gives them. For the answer 503 and for none it SHALL show `지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요`, and for every other answer `문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요`. It SHALL not send the request again by itself.

#### Scenario: Each answer to each of the three presses

- **WHEN** the request of a press on `승인`, of a confirmed `끊기` and of a confirmed `이 기기에서 승인하기` is answered 403, 404, 409, 503, 418, and gets no answer
- **THEN** each time the page shows what the requirement gives and no sentence of an approval, of an end or of a new root, a match starts after the 404 and the 409, and one request of the press was sent

#### Scenario: Another admin approved first

- **WHEN** the pages of D1 and of D2, which both may sign, show the row of E1, and `승인` is pressed on D1 and then on D2
- **THEN** the second is answered 409, and the page of D2 lists E1 under `회사의 기기` after its match

### Requirement: A signed device signs the further devices of its person

A device that stands for a company and counts as signed SHALL, in each company match, read `GET /api/devices` of its person, and for each other device of that list that has not ended, that is not enrolled for the company, and whose seal holds under the key of the seals, sign its enrollment with the two public keys that the seal holds for and send `PUT /api/companies/<company>/devices/<device>` with that signature, with no act of a person. It SHALL sign no device whose seal does not hold. A device that is enrolled SHALL be signed on a press on `승인` alone, whether its enrollment holds no signature or one that leads to no root. When `GET /api/devices` is answered with a status for which this spec gives no behavior, or with an answer that does not fit its form, the device SHALL sign none and go on with the company match.

#### Scenario: A second device of a member

- **WHEN** A is shared, E2 is connected, and E1 matches and then E2
- **THEN** E1 sent one `PUT` for E2 with its signature over the two public keys of E2 and a wrapping for E2, no page was opened and no button pressed, and the file of E2 holds the entries of A

#### Scenario: A device that the server put into the account

- **WHEN** `GET /api/devices` of E1 holds a device whose seal was made with another key than the key of the account, and a device of Q with another encryption public key than the one that its seal holds for
- **THEN** E1 signs no enrollment for either

#### Scenario: A device that ended

- **WHEN** `GET /api/devices` of E1 holds a device of Q that ended and that was never enrolled for A
- **THEN** E1 sends no `PUT` for it

#### Scenario: Two first devices that both wait

- **WHEN** E1 and E2 both read the state of A before either was enrolled and both wait, D1 signs E1 after a press, and E1 matches
- **THEN** E1 sends no `PUT` for E2, and the page of D1 still lists E2 as one that waits

#### Scenario: A further device of an admin that waits

- **WHEN** D2 waits for A, D1, the root, matches, and the page of D1 is opened
- **THEN** D1 sends no `PUT` for D2, and its page lists D2 with `승인`

#### Scenario: A signature that leads to no root

- **WHEN** E2 waits for A without a signature, and the state then gives its enrollment a signature by a device that is not signed
- **THEN** E1 sends no `PUT` for E2, and the page of D1 lists E2 with `승인`

#### Scenario: A list of the devices that cannot be used

- **WHEN** E2 is connected and not enrolled for A, an entry of A is added on E1, and `GET /api/devices` of E1 is answered 418, and 200 with a device without a seal
- **THEN** each time E1 sends the entry and no `PUT` for E2, and the first match with a list that fits signs E2

### Requirement: A device that may sign gives a grant to each signed device of a person who may manage

A device that may sign SHALL, in each company match, send one `PUT /api/companies/<company>/grants/<grant>` with a new identifier and its signature for each device that stands for the company, counts as signed, whose person may manage the members, and that has no grant that counts and did not end.

#### Scenario: A second admin

- **WHEN** D1 signs the first device F1 of R, who may manage the members of A, after one press, D1 and F1 match, and E1 waits for A
- **THEN** D1 sent one grant for F1, and the page of F1 lists E1 with `승인`

#### Scenario: A grant that stands, and one that ended

- **WHEN** D1 gave F1 a grant and matches again, and the state then gives that grant as ended while F1 stands, and D1 matches
- **THEN** the first of the two matches sent no grant, and the second one grant for F1 with another identifier

#### Scenario: A member who may not manage

- **WHEN** A is shared, and D1 matches
- **THEN** D1 sends no grant for E1

#### Scenario: A person who may no longer manage

- **WHEN** F1 holds a grant, the server then says that R may not manage the members of A, and the page of F1 is opened while a device waits
- **THEN** the page of F1 shows no `승인을 기다리는 기기`, F1 gives no grant, and F1 still shares the entries of A

### Requirement: A key of a company is encrypted for the public key of one device

The wrapped key of a wrapping SHALL be the byte 1, the 65 bytes of the public key of a new key pair of ECDH on P-256, 12 random bytes, and the output of AES-256-GCM of the 32 bytes of the key of the generation. The key that wraps SHALL be the 32 bytes of HKDF with SHA-256 from the 32 bytes of ECDH between the new private key and the encryption public key of the device, with the 65 bytes of the new public key followed by the 65 bytes of the encryption public key as the salt and `pleand-vault/company/key/v1` as the info. The associated data SHALL be the UTF-8 bytes of five lines joined by a line feed: `pleand-vault/company/key/v1`, the company, the generation in decimal, the person of the device and the device. The new private key SHALL be used for one wrapping and kept nowhere.

#### Scenario: A wrapping opened outside the extension

- **WHEN** a wrapping that D1 wrote for E1 is opened by a computation outside the extension with the private key of E1 for encryption
- **THEN** the wrapped key has 126 bytes, starts with the byte 1, and opens to the key of the generation that D1 holds

#### Scenario: A wrapping of another place

- **WHEN** a wrapping for E1 is opened with the private key of D1, and with the private key of E1 under another company, another generation and another device in the associated data
- **THEN** it opens in none of the four

#### Scenario: Two wrappings of one key

- **WHEN** D1 writes the wrappings of one generation for two devices
- **THEN** the two public keys after the first byte differ, and the 12 bytes after them too

#### Scenario: The private key of a wrapping

- **WHEN** D1 wrote a wrapping for E1, and each storage of the extension of D1 is read
- **THEN** none holds a private key with which the wrapping opens

### Requirement: A device takes a key of a company only from a wrapping of a signed device

A company match SHALL take from the state each wrapping of a generation whose key the device does not hold, when its writer counts as signed, its signature holds, and it opens with the private key of the device to 32 bytes. A key that the device holds SHALL never be replaced by another one of the same generation. A wrapping that it does not take SHALL change nothing.

#### Scenario: The wrapping of a signed device

- **WHEN** D1 wrote a wrapping of the generation 1 for E1, and E1 matches
- **THEN** E1 holds the key of the generation 1

#### Scenario: Wrappings that are not taken

- **WHEN** the state of A gives E1 a wrapping that a device without a signature wrote, one whose writer is not in the state, one whose signature was made for the generation 1 under the generation 2, one whose wrapped key was changed after it was signed, one whose first byte is 2, and one that opens to 16 bytes
- **THEN** E1 takes none of them, sends no entry of A, its file has the bytes that it had, and it holds no key and no agreement of A that it did not hold before

#### Scenario: Another key for a generation that the device holds

- **WHEN** E1 holds the key of the generation 1, and the state gives a wrapping of the generation 1 with another key whose signature holds
- **THEN** E1 keeps the key that it holds

### Requirement: A device that shares the entries writes the wrappings that are missing

A device that shares the entries of a company and counts as signed SHALL, in each company match, send one `POST /api/companies/<company>/wrappings` with the newest generation and a wrapping for each device that stands for the company, counts as signed and has no wrapping of that generation, those that it signed in the same match among them. When none is missing it SHALL send no such request.

#### Scenario: A device that was signed by another one

- **WHEN** D1 signed the first device of a third person and its vault locked before it wrote a wrapping, and E1 matches
- **THEN** E1 sends one request with one wrapping for that device, and none for a device that waits, that ended or whose person is no member

#### Scenario: Nothing is missing

- **WHEN** A is shared, and D1 matches twice
- **THEN** neither match sends a `POST` for A

#### Scenario: A new root that holds no key

- **WHEN** D1 and E1 share the entries of A, D1 ended, a waiting device of R became the new root, E1 accepted it, `승인` was pressed at E1, and E1 matches
- **THEN** E1 sent a wrapping of the newest generation for the new root and then the next generation, and the new root holds the keys of both after its match

### Requirement: The key of a company turns when a device that has it leaves

When the state says that a device which does not stand for the company has a wrapping of the newest generation, a device that shares the entries of that company and counts as signed SHALL, after it wrote the wrappings that are missing, draw 32 random bytes as the key of the next generation and send one `POST /api/companies/<company>/generations` with the number that follows the newest generation and a wrapping of the new key for each device that stands for the company and counts as signed, itself among them, with no act of a person. After the answer 201 it SHALL hold the key as the newest generation and go on with it in the same match.

#### Scenario: A member who left

- **WHEN** A is shared, the server says that Q is no longer a member of A, and D1 matches
- **THEN** D1 sent one request with the generation 2 and one wrapping, for D1, the key of the generation 2 is not that of the generation 1, in the same match D1 wrote the entries of A again under it, and no page was opened and no button pressed

#### Scenario: Two turns from one key

- **WHEN** D1 makes the generation 2 of A, and makes it once more from a copy of its storages and of the company as they were before
- **THEN** the two keys of the generation 2 differ

#### Scenario: A device that waits while the key turns

- **WHEN** a member left A, a device of a third person waits for A, and D1 matches
- **THEN** the request of D1 holds no wrapping for the device that waits

#### Scenario: A device whose connection ended, and one whose enrollment ended

- **WHEN** A is shared and E2 shares its entries too, the person of E1 ends the device E2 on the page of the account, and E1 matches, and in another company the enrollment of E2 alone ends
- **THEN** each time E1 made the next generation with wrappings for D1 and E1 and none for E2

#### Scenario: A device that never had the key

- **WHEN** a device waits for A, its enrollment ends, and D1 matches
- **THEN** no generation is added

#### Scenario: The match after a turn

- **WHEN** the key of A turned, and each device that stands for A matches twice
- **THEN** no further generation is added

#### Scenario: A turn whose answer was lost

- **WHEN** the server took the generation 2 of D1, the answer did not reach D1, and D1 matches again
- **THEN** D1 takes the key of the generation 2 from its own wrapping, and adds no generation

### Requirement: The key of a company turns after a new root

When the newest generation was added before the grant of the root that a device keeps, a device that shares the entries of that company and counts as signed SHALL make the next generation as it does when a device that has the key leaves.

#### Scenario: A new root that holds the key

- **WHEN** A is shared by D1, E1 and F1, F1 has no grant, P may no longer manage the members but stays a member, F1 became the new root, and F1 matches twice
- **THEN** F1 made the generation 2 with a wrapping for itself alone, and no generation in its second match

#### Scenario: The first root

- **WHEN** D1 became the root of A with the generation 1, and D1 matches again
- **THEN** no generation is added

### Requirement: A device that may sign makes a new key when no device holds the newest one

When a device may sign, does not hold the key of the newest generation, and no device that stands for the company has a wrapping of it, a company match SHALL make the next generation as a turn makes it, with a wrapping for each device that stands for the company and counts as signed, whether the device is the root or not. The entries of the generations before SHALL count as entries that this device cannot read, which its page says with their count.

#### Scenario: The only device with the key is gone

- **WHEN** D1 alone shared an entry of A and ended, a waiting device of R became the new root, and it matches, and an entry of A is added on it
- **THEN** it made the generation 2, the new entry was sent under it, and its page says `회사의 항목 1개는 이 기기에서 읽지 못했어요`

#### Scenario: A device that may sign and is not the root

- **WHEN** D1, the root, alone held the key of A and shared an entry, D1 signed E1 and F1 and gave F1 a grant, its vault locked before it wrote their wrappings, D1 ended, and E1 matches and then F1
- **THEN** E1 adds no generation, F1 made the generation 2 with a wrapping for E1 and one for F1, the page of F1 says `회사의 항목 1개는 이 기기에서 읽지 못했어요` and offers no `이 기기에서 승인하기`, and an entry of A that is added on F1 comes into the file of E1

#### Scenario: Another device still has the key

- **WHEN** E1 shares the entries of A and did not accept the new root yet, and the new root, which holds no key, matches
- **THEN** no generation is added

### Requirement: A device reads the state again when another device was first

When a root, an enrollment, a signature, a grant, wrappings or a generation that a company match sends is answered with 409, the device SHALL read the state of the company once more and go on with what it says, SHALL drop a key that it drew for the refused request, and SHALL send no further request of that kind for that company in that match.

#### Scenario: Two turns at once

- **WHEN** D1 and E1 both send the generation 2 of A after a third member left, and the server takes that of D1
- **THEN** E1 reads the state again, holds the key of D1 as the generation 2 and not its own, and sends no second generation, and A has the generations 1 and 2

#### Scenario: A server that answers each time with 409

- **WHEN** each request that adds a root, an enrollment, a signature, a grant or wrappings is answered 409, each kind in a company of its own, and the device matches twice
- **THEN** in each match the device sends one request of that kind, reads the state of that company once more after it and sends no second one, no further run follows for it, and what the device keeps opens to no key that it drew for a refused root

### Requirement: A device refuses a newest generation that is older than one it saw

A device SHALL keep the number of the newest generation that it read of a company. When a state names a lower one or none, a company match SHALL send nothing after the reading of the state and write nothing.

#### Scenario: A generation that the server hides

- **WHEN** E1 shares the entries of A at the generation 2, an entry of A is added on E1, E1 has a further device that is not enrolled, the company lists a later version of another entry, and the state then names the generation 1 as the newest, and then none
- **THEN** each time E1 sends for A nothing after the reading of the state and its file has the bytes that it had, and it sends the entry after a state names the generation 2 again

### Requirement: An entry of a company names its company

An entry of the file SHALL belong to the company whose identifier its field `company` holds, and an entry without that field to the person. The entries of both SHALL stay in the one list of the file under the key of the file. An entry that a company match takes from a company SHALL have the identifier of that company in its field `company`, whatever its ciphertext says.

#### Scenario: The file of a device that shares entries

- **WHEN** E1 holds an entry of Q and takes an entry of A
- **THEN** the file of E1 is of the format `chrome-vault` of the version 1, and its list holds the first without `company` and the second with the identifier of A

#### Scenario: A ciphertext that names another company

- **WHEN** a ciphertext of an entry of A opens to an entry whose field `company` holds the identifier of B
- **THEN** the file of E1 holds the entry with the identifier of A

### Requirement: Each program that writes the file keeps the company of an entry

The vault program and the extension SHALL leave the fields `company`, `passwordToChangeSince`, `passkeyToChangeSince` and `movedTo` of each entry as they were when they write the file for another reason than those that this spec and the specs `passwords-that-the-vault-changes` and `passkeys-of-services` give.

#### Scenario: The vault program writes another entry

- **WHEN** a file holds an entry of A with the fields `company`, `passwordToChangeSince` and `passkeyToChangeSince` and an entry with the field `movedTo`, and `vault login add` and `vault key add --vault` each add an entry and `vault login remove` and `vault key remove --vault` each take out another one
- **THEN** the two entries hold the four fields with their values, and the added entries have none of them

#### Scenario: The extension writes an entry

- **WHEN** the note of an entry of A that has the fields `company`, `passwordToChangeSince` and `passkeyToChangeSince` is changed in the popup, the file holds an entry with the field `movedTo` too, and an entry is received from a paired device
- **THEN** the two entries hold the four fields with their values

### Requirement: The fill and `vault` use an entry of a company as one of the person

An entry of a company SHALL be filled into a page, listed by `vault login list` or `vault key list --vault` and used by `vault key run` as an entry without the field `company` is.

#### Scenario: An entry of a company in each program

- **WHEN** the file of E1 holds a login of A for `https://example.com` and a key of A, the login is filled from the popup and from the icon in the field, `vault login list` and `vault key list --vault` are run, and `vault key run` names the key
- **THEN** the page holds the user name and the password, the first list holds the title of the login and the second that of the key, and the command of the run is served with the key

### Requirement: The entries of a company are matched as those of the person are

A company match of a device that shares the entries of the company SHALL do for the entries of the file with that company, and for the entries of the company, what the spec `entries-of-an-account` says a match does for the entries of the person and of the account. It SHALL ask `GET /api/companies/<company>/entries`, at most 40 identifiers in one read, and `PUT /api/companies/<company>/entries/<identifier>`, and SHALL keep agreements of that company apart from those of the person and of another company. It SHALL send no entry of one company to another one or to `/api/entries`.

#### Scenario: An entry that a member adds

- **WHEN** A is shared, an entry of A and an entry of the person are added on D1, and D1 matches and then E1
- **THEN** D1 sent the first to `/api/companies/<A>/entries/<identifier>` with the version 1 and not to `/api/entries`, the second to `/api/entries` alone, the file of E1 holds the first with its content and not the second, and a further match of each sends no `PUT` and reads no ciphertext

#### Scenario: A change on both devices

- **WHEN** D1, whose name is `맥북`, and E1 matched the entry `GitHub` of A, E1 changes its password and matches, D1 changes its password to another one and matches, and then E1
- **THEN** each file holds `GitHub` with the password of E1 and `GitHub (맥북에서 바꾼 것)` with that of D1, both of A

#### Scenario: A deletion

- **WHEN** an entry of A is deleted on E1, and E1 matches and then D1
- **THEN** the company lists it as deleted, with a ciphertext that holds nothing of it, and the file of D1 no longer holds it

#### Scenario: 41 entries of a company

- **WHEN** A holds 41 entries, and a device that was just signed matches
- **THEN** it read them in two requests, of 40 identifiers and of one

#### Scenario: An entry that is changed on one device and deleted on another

- **WHEN** D1 and E1 matched an entry of A, E1 deletes it and matches, D1 changes its password, and D1 matches and then E1
- **THEN** A lists the old identifier as deleted and a new one at the version 1, and the files of both hold the entry once, under the new identifier, with the password of D1 and the company A

#### Scenario: Equal entries that two members sent

- **WHEN** D1 and E1 hold equal entries of A under two identifiers, both read the list before either sent its entry, and each then matches twice more
- **THEN** each file holds the entry once, under the lower identifier, and A lists the other as deleted

#### Scenario: An entry over the size and a ciphertext that does not open

- **WHEN** E1 holds an entry of A whose ciphertext has 65,537 bytes, and A lists a later version of an entry of E1 with a ciphertext that was sealed under another key, and E1 matches
- **THEN** E1 sent no `PUT` for either, and its file holds both as before

#### Scenario: Two companies

- **WHEN** Q is a member of A and of B, E1 shares the entries of both, an entry of each is added on E1, E1 matches, deletes the entry of A, and matches twice
- **THEN** each entry was sent to its own company alone, the deletion to A alone, nothing of either to `/api/entries`, B still lists its entry as not deleted, and the last match sends no `PUT` and reads no ciphertext

#### Scenario: A match with nothing new

- **WHEN** A is shared, nothing changed, and E1 matches
- **THEN** the requests of E1 are one each of `GET /api/entries`, `GET /api/companies`, `GET /api/companies/<A>`, `GET /api/devices` and `GET /api/companies/<A>/entries`, and the host got no message that writes

### Requirement: A device without the newest key leaves the entries of the company as they are

A company match of a device that does not share the entries of the company SHALL ask for none of its entries and send none, and SHALL leave the entries of that company in the file, unless the device is no longer in the company.

#### Scenario: A device that waits for a key

- **WHEN** E1 holds the generation 1, the state names the generation 2 and gives no wrapping of it for E1, and an entry of A was changed on E1
- **THEN** E1 sends no request for the entries of A, its file holds them with the change, and the match after it got the wrapping sends the change

### Requirement: The ciphertext of an entry of a company is sealed under the key of its generation

The ciphertext of a version of an entry of a company SHALL be the byte 1, 12 random bytes, and the output of AES-256-GCM under the 32 bytes of the key of the newest generation. The associated data SHALL be the UTF-8 bytes of six lines joined by a line feed: `pleand-vault/company/entry/v1`, the company, the generation in decimal, the identifier, the version in decimal, and `1` for a deleted version and `0` for another. The plaintext SHALL be the JSON of the entry without its `id` and its `company`, with every other field of it, and `{}` for a deleted version. Each `PUT` SHALL name the newest generation, that of a deletion too.

#### Scenario: A ciphertext opened outside the extension

- **WHEN** A has the generation 2, D1 sent two entries of A and the deletion of a third, and the ciphertexts are opened by a computation outside the extension under the key of the generation 2
- **THEN** each of the three `PUT` names the generation 2, the 12 bytes after the first byte differ among the three, the first two open to the JSON of their entry with a field that the extension does not know and without `id` and `company`, and the third to `{}`

#### Scenario: A ciphertext in another place

- **WHEN** the ciphertext of an entry of A is opened as one of another company, of another generation, of another identifier, of another version, and with the mark of deletion
- **THEN** it opens in none of the five

#### Scenario: A generation whose key the device does not hold

- **WHEN** a device that was signed at the generation 2 reads an entry of A that is still of the generation 1, and D1, which holds both keys, then matches, and that device again
- **THEN** the first match of the device adds nothing for the entry and sends nothing for it, and the second one takes the entry

### Requirement: An entry that meets a newer generation is decided again

When a `PUT` of an entry of a company is answered with 409, because the company has another version of the entry or a newer generation, the company match SHALL change nothing for that entry, go on with the other entries, and be followed by one further run.

#### Scenario: A turn while entries are sent

- **WHEN** D1 holds three new entries of A, and E1 adds the generation 2 after the first `PUT` of D1 was answered
- **THEN** the second and the third `PUT` of D1 are answered 409, and the further run of D1 sends each of the two entries once, under the generation 2

#### Scenario: Another version of the entry

- **WHEN** D1 holds an entry of A whose password it changed and a new one, and E1 sends another password of the first after D1 read the list
- **THEN** the `PUT` of the first is answered 409 and that of the second 200, the file of D1 holds its own change of the first after that match, and after the further run it holds the entry of E1 and the change of D1 as a new entry of A

### Requirement: After a turn each entry of the company is written again under the new key

A company match SHALL, after it took what the company changed, write each entry that is not deleted, that the file holds unchanged as the company lists it and whose listed version is of an older generation, once more: with its next version, under the newest generation.

#### Scenario: The entries after a member left

- **WHEN** A holds three entries that D1 and E1 matched, one of them deleted, Q leaves, and D1 matches
- **THEN** D1 sent the next version of the two others under the generation 2, their content but for the field `passwordToChangeSince` as before, and nothing for the deleted one

#### Scenario: Two devices after one turn

- **WHEN** D1 made the generation 2 of A, and D1 and F1, which both hold the entries at the generation 1, both write them again at once, and each matches again
- **THEN** each entry is in each file once, with one more version than before the turn and the same time in the field

#### Scenario: A match that stops in between

- **WHEN** D1 made the generation 2 and its vault locked after one of three entries was written again, and D1 matches again
- **THEN** D1 writes the two others and not the first

#### Scenario: A change from before the turn that this device did not take yet

- **WHEN** E1 changed an entry of A under the generation 1 and matched, a third member then left, and D1, which holds the entry as it was before that change, matches
- **THEN** D1 sent the entry once under the generation 2, with the change of E1

#### Scenario: An entry that this device cannot open

- **WHEN** A lists, under the generation 1, an entry whose ciphertext D1 cannot open, a member left, and D1 matches
- **THEN** D1 sends no version of that entry

### Requirement: A turn marks the password of each entry of the company as one to change

Before a company match sends the next version of an entry that is not deleted and whose listed version is of an older generation than the newest, it SHALL put into the entry of the file the field `passwordToChangeSince` when its password is not empty, and the field `passkeyToChangeSince` when it has the field `passkey`, each with the time at which the server added the newest generation, unless the entry has that field. This field and the field `passkeyToChangeSince` of the spec `passkeys-of-services` are no part of the content of an entry: when an entry of the file equals the listed one but for one of them or both, a match SHALL take them as the same entry, send nothing for it, and give the entry of the file both fields as the listed version has them, or take away one that this version does not have.

#### Scenario: An entry that no one changed, and one that the person changed

- **WHEN** D1 holds two matched entries of A, the note of the second is changed on D1, Q leaves, and D1 matches
- **THEN** both entries of the file of D1 have the field with the time of the generation 2, and each was sent once, with the field in its content

#### Scenario: A second turn before the password was changed

- **WHEN** an entry has the field from the generation 2, and the key turns to the generation 3
- **THEN** the entry is written under the generation 3, and the field keeps its time

#### Scenario: An entry that is new after the turn

- **WHEN** an entry of A is added after the generation 2 was made
- **THEN** it has no field `passwordToChangeSince`

#### Scenario: Entries with a passkey

- **WHEN** D1 holds a matched entry of A with a password and a passkey, and one with a passkey and an empty password, Q leaves, and D1 matches
- **THEN** the first has both fields with the time of the generation 2, and the second has `passkeyToChangeSince` with that time and no `passwordToChangeSince`

#### Scenario: A backup from before the turn

- **WHEN** E1 saves a backup of two entries of A, the second with a passkey, the key turns, D1 writes both again, the first with `passwordToChangeSince` and the second with that field and `passkeyToChangeSince`, E1 matches, and the backup is restored on E1 and E1 matches
- **THEN** E1 sent no `PUT` after the restore, and its file and that of D1 each hold the two entries once, with the fields that D1 wrote

### Requirement: A version of a generation that the company left behind counts for nothing

A device SHALL keep, for each company, the newest generation under which a company match of it read the list of the entries and went to its end. A version, a deletion or a new entry that the company lists under an older generation than the kept one, and that the device did not read up to that match, SHALL count as one whose ciphertext does not open. The first company match that reads the list under a newest generation SHALL take the versions of older generations that the company lists. An entry whose ciphertext does not open SHALL not put off that the device keeps the generation.

#### Scenario: A change and a deletion under the key of a device that left

- **WHEN** each entry of A is of the generation 2, E1 matched, and the company then lists a later version of one entry, a deletion of another and a new entry, each under the generation 1 with a ciphertext that opens under the key of that generation
- **THEN** the file of E1 does not change for the three, and E1 sends nothing for them

#### Scenario: An entry that no device can open

- **WHEN** A lists an entry of the generation 1 whose ciphertext no device can open, the key turned to the generation 2, D1 and E1 each matched to the end, and the company then lists a later version of another entry and a new entry, both under the generation 1 with ciphertexts that open under the key of that generation
- **THEN** the files of D1 and of E1 do not change for the two

#### Scenario: A device that was away during the turn

- **WHEN** E1 matched at the generation 1, D1 then changed an entry and deleted another under the generation 1, the key turned, and E1 matches before the entries were written again
- **THEN** E1 takes the change and the deletion

#### Scenario: A first match under the new generation that is cut

- **WHEN** D1 changed two entries of A under the generation 1, the key turned, E1 gets the answer 418 to the read of their ciphertexts, and E1 matches again before the entries were written again
- **THEN** the second match takes both changes

### Requirement: The popup marks an entry of a company and a password to change

In the list of the popup an entry of a company SHALL carry the name of the company, and an entry of a company that the device knows no name of `알 수 없는 회사`. An entry with the field `passwordToChangeSince` SHALL carry `비밀번호를 바꿔 주세요`, unless its password is unsure as the spec `passwords-that-the-vault-changes` says. An entry of the person SHALL carry no name of a company.

#### Scenario: Three entries in the list

- **WHEN** the file of E1 holds an entry of Q, one of A, and one of A with the field `passwordToChangeSince`, and the popup is opened
- **THEN** the first carries neither text, the second `플리앤드`, and the third `플리앤드` and `비밀번호를 바꿔 주세요`

#### Scenario: A company that the device does not know

- **WHEN** a backup with an entry of A is restored on a device that never matched A, and the popup is opened before a match
- **THEN** the entry carries `알 수 없는 회사`

### Requirement: `vault login add` and `vault key add --vault` take the mark away with another password

When `vault login add` writes to an entry that exists a password, or `vault key add --vault` a value, that differs from the one that the entry held, it SHALL take the field `passwordToChangeSince` out of the entry. On every other write the vault program SHALL keep the field.

#### Scenario: Another password, and another value of a key

- **WHEN** a login and a key of A have the field, `vault login add <title>` is run for the first and `vault key add <title> --vault --scheme bearer --url https://api.example.com/v1/` for the second, each is confirmed, and another password and another value are typed
- **THEN** neither entry has the field, and both keep the field `company` with its value

#### Scenario: A write that leaves the password

- **WHEN** `vault login add` is run three times on a login of A with the field, once with another address of mail and Enter at the password, once with the password that the entry held typed again, and once without the confirmation
- **THEN** each time the entry has the field with its value

### Requirement: Another password in the popup takes the mark away

When a person saves an entry in the popup with a password that differs from the one that the entry held, the popup SHALL take the field `passwordToChangeSince` out of the entry. Another save SHALL leave it.

#### Scenario: The password, and the note alone

- **WHEN** two entries of A carry `비밀번호를 바꿔 주세요`, the password of the first and the note of the second are changed on E1, and E1 matches and then D1
- **THEN** on both devices the first no longer carries the sentence and the second does

### Requirement: The screen of an entry asks where the entry is kept

When the device shares the entries of one company or more, and when the edited entry is one of a company, the screen that adds or edits an entry SHALL show, directly below its heading, one choice with the label `보관할 곳` and the description `회사를 고르면 그 회사의 구성원이 함께 써요`, with `개인`, the names of the companies whose entries the device shares, and the name of the company of the edited entry. A new entry SHALL stand at `개인` and an edited one at where it is. Otherwise the screen SHALL show no such choice.

#### Scenario: A new entry of a company

- **WHEN** the person of E1 presses `+ 추가`, chooses `플리앤드` and saves
- **THEN** the choice stood directly below the heading, with the label `보관할 곳`, the description `회사를 고르면 그 회사의 구성원이 함께 써요` and `개인` chosen, and the entry of the file has the identifier of A in its field `company`

#### Scenario: Two companies, and an edited entry

- **WHEN** E1 shares the entries of A and of a second company, and the screen is opened for a new entry, for an entry of the second company and for one of the person
- **THEN** each time the choice holds `개인` and the names of both companies, and it stands at `개인`, at the second company and at `개인`

#### Scenario: An entry of a company that the device does not share

- **WHEN** E1 waits for the key of the newest generation of A, its one company, and the screen is opened for an entry of A
- **THEN** the choice holds `개인` and `플리앤드` and stands at `플리앤드`

#### Scenario: A device that shares nothing

- **WHEN** the screen is opened on a device in no company, and on E1 while it waits for a signature
- **THEN** it shows no `보관할 곳`, and a saved entry has no field `company`

### Requirement: An entry that moves is added as a new one beside the old one

When a person saves an entry with another choice of `보관할 곳`, the popup SHALL add the entry to the file under a new identifier, with its field `company` set or taken away and every other field that the person did not change as it was, and SHALL leave the old entry in the file with the field `movedTo`, which holds the new identifier, and with nothing else of it changed. The field is no part of the content of an entry.

#### Scenario: The file after a move that no match followed

- **WHEN** E1 has no network, an entry of A with the field `passwordToChangeSince` is changed to `개인` on E1 and its note with it, and the person saves
- **THEN** the file holds the old entry with the identifier, the note and the company that it had and with `movedTo`, and the new entry with the new note, without `company` and with `passwordToChangeSince`

#### Scenario: Another field alone

- **WHEN** the note of an entry of A is changed and `보관할 곳` is left
- **THEN** the entry keeps its identifier, and no entry has the field `movedTo`

### Requirement: The popup and the fill use the new entry of a move alone

While the file holds an entry with the field `movedTo` and the entry that the field names, the list of the popup and the fill SHALL use the second alone. A deletion in the popup SHALL take out of the file, with the entry that a person removes, each older entry whose fields `movedTo` lead to it, however many moves there were. Entries whose fields `movedTo` lead from one to the next and back to the first SHALL each be used as one without the field, so that none of them goes out of sight.

#### Scenario: Two entries that name each other in the popup

- **WHEN** a file holds two logins of which the field `movedTo` of each names the other, and the popup is opened
- **THEN** the list holds both

#### Scenario: Three logins whose moves lead back to the first in the popup and the fill

- **WHEN** a file holds three logins of one site whose fields `movedTo` lead from the first to the second, from the second to the third and from the third to the first, the popup is opened, and each login is filled from the popup and from the icon in the field
- **THEN** the popup and the icon each offer the three, and the page holds the password of the chosen one each time

#### Scenario: A moved login before a match

- **WHEN** a login of A for `https://example.com` is changed to `개인` with another password on E1 without a network, the popup is opened, and the login is filled from the popup and from the icon in the field
- **THEN** the popup and the icon each offer the title once, and the page holds the new password each time

#### Scenario: A moved entry that is deleted before a match

- **WHEN** an entry of P is changed to `플리앤드` on D1 without a network and then deleted in the popup, and D1 matches
- **THEN** the file of D1 holds neither entry, the account of P lists the old identifier as deleted, and A lists nothing new

#### Scenario: An entry that moved twice and is deleted before a match

- **WHEN** a matched entry of P is changed to `플리앤드` and back to `개인` on D1 without a network and then deleted in the popup, and D1 matches twice
- **THEN** the file of D1 holds none of the three entries before the matches and after them, neither the list of the popup nor the icon in the field offers one, the account of P lists the first identifier as deleted and neither of the others, and A lists nothing new

### Requirement: `vault` passes over the old entry of a move

While the file holds an entry with the field `movedTo` and the entry that the field names, `vault` SHALL neither list nor change the first, and the process that holds the keys SHALL open no key from it. `vault login remove` and `vault key remove --vault` SHALL take out of the file, with the entry that a person removes, each older entry whose fields `movedTo` lead to it, however many moves there were. An entry whose field `movedTo` names no entry of the file SHALL be used by both as one without the field, and so SHALL each of the entries whose fields `movedTo` lead from one to the next and back to the first. A removal of one entry of such a circle SHALL leave the others of the circle in the file, and of the older entries outside the circle it SHALL take out those whose fields `movedTo` lead to the removed entry before they lead to another one of the circle.

#### Scenario: Two entries that name each other in the programs

- **WHEN** a file holds a login and a key of which the field `movedTo` of each names the other, `vault login list` and `vault key list --vault` are run, and `vault key run` names the key
- **THEN** the first list holds the login and the second the key, and the command is served with the key

#### Scenario: Three entries whose moves lead back to the first

- **WHEN** a file holds a login, a key and another login whose fields `movedTo` lead from the first to the second, from the second to the third and from the third to the first, `vault login list` and `vault key list --vault` are run, and `vault key run` names the key
- **THEN** the first list holds the two logins and the second the key, and the command is served with the key

#### Scenario: A removal of one of three entries whose moves lead back to the first

- **WHEN** a file holds three such entries, one older entry whose field `movedTo` names the first of them and one whose field names the second, and `vault login remove` of the first is run and confirmed
- **THEN** the file holds the second, the third and the older entry of the second as they were, and neither the first nor its older entry

#### Scenario: The vault program

- **WHEN** a file holds the old entry of a login that moved and the new one, both with the same title, and `vault login list`, `vault login add <title>` with another password and `vault login remove <title>` are run in this order, each confirmed
- **THEN** the list holds the title once, after `vault login add` the new entry has the other password and the old one what it had, and after `vault login remove` the file holds neither

#### Scenario: A run of a key that moved

- **WHEN** a file holds the old entry of a key that moved and the new one with another value, both with the same name, `vault key run` names the key, and the command sends a request
- **THEN** the service receives the request once, with the new value

#### Scenario: A removal of a key that moved twice

- **WHEN** a file holds a login and the three entries of a key that moved twice, all three with the same name and each with another value, `vault login list` and `vault key list --vault` are run, `vault key run` names the key and the command sends a request, `vault key remove --vault` of the key is run and confirmed, the keys that the process holds open are locked, and the two lists and `vault key run` are run again
- **THEN** the list of the keys holds the key once and the service receives the value of the third entry, and after the removal the file holds the login alone, the list of the logins holds it, the list of the keys holds no key, and `vault key run` finds no key of that name

#### Scenario: A mark that names no entry of the file

- **WHEN** a file holds a login and a key whose fields `movedTo` name identifiers that no entry has, `vault login list` and `vault key list --vault` are run, and `vault key run` names the key
- **THEN** the first list holds the login and the second the key, and the command is served with the key

### Requirement: The old entry of a move is deleted once the new one was taken

While an entry has the field `movedTo`, a match SHALL send nothing for it. Once the place where the new entry goes took it, the match SHALL take the old entry out of the file and send its deletion to where it was, in that run or in the next one. An entry that moves again before that SHALL be taken out once the entry at the end of the fields `movedTo` was taken. When the place where the old entry was lists a change of it before that, a match SHALL take the change as it takes every other and take the field `movedTo` away, so that both entries stay.

#### Scenario: From the person to a company

- **WHEN** D1 and D2 share the entries of A and matched an entry of P, the person of D1 chooses `플리앤드` for it and saves, and D1 matches twice and then D2
- **THEN** A lists the new identifier at the version 1, the `PUT` of it was answered before that of the deletion was sent, the account of P lists the old identifier as deleted, and the file of D2 holds the entry once, with the company A

#### Scenario: From a company to the person, and to another company

- **WHEN** Q is a member of A and of B, an entry of A is changed to `개인` on E1 and another one to B, and E1 matches twice and then D1, which is in A alone
- **THEN** A lists both old identifiers as deleted, the file of D1 holds neither entry, the file of E1 holds each once, the first without `company` and the second with that of B, and no entry has the field `movedTo`

#### Scenario: A place that does not take the entry

- **WHEN** an entry of P is changed to `플리앤드` on D1, and the `PUT` of the new entry is answered 503 at three matches and 200 at the fourth
- **THEN** after the third match the account of P lists the old identifier as not deleted at the version that it had, and after the fifth as deleted

#### Scenario: An entry that moves twice

- **WHEN** an entry of P is changed to `플리앤드` and then back to `개인` on D1 without a network, and D1 matches twice
- **THEN** the file of D1 and the account of P hold the entry once, under the last identifier, and A lists nothing new

#### Scenario: A change by another device while the move waits

- **WHEN** an entry of A is changed to `개인` on E1 without a network, D1 changes the password of the entry and matches, and E1 matches twice
- **THEN** A lists the entry of D1 as not deleted, and the file of E1 holds it and the entry of Q that the move made

### Requirement: A move that does not go through leaves the old entry as it was

When a device removes the entries of a company to which a move goes before the company took the new entry, the old entry SHALL stay in the file without the field `movedTo`, and the new one SHALL be kept as an entry of the person only when its content differs from that of the old one. A new one that is not kept SHALL be in neither count of what the page says of the removal. An entry whose field `movedTo` names an entry that is neither in the file nor was taken SHALL count as one without the field.

#### Scenario: A person who left before the company took the entry

- **WHEN** the person of E1 changes an entry of Q to `플리앤드` and leaves the other fields, the server then says that Q is no member of A, and E1 matches
- **THEN** the file of E1 and the account of Q hold the entry once, under its old identifier and as it was, no deletion was sent, and the page says of A that no entry was removed or kept

#### Scenario: A move with another change

- **WHEN** the same person changes the note with the move
- **THEN** the file of E1 holds the entry with the old note under its old identifier, and one with the new note under a new identifier, both without `company`

#### Scenario: A company that the device leaves with an entry that moves out of it

- **WHEN** an entry of A is changed to `개인` on E1 without a network, and the first match after it says that Q is no member of A
- **THEN** the file of E1 holds the entry of Q that the move made and no entry of A, and the page of E1 counts none as kept

### Requirement: An entry that is sent to a paired device does not take its company along

An entry of a company that a person sends to a paired device SHALL be saved there without the fields `company`, `passwordToChangeSince`, `passkeyToChangeSince` and `movedTo`.

#### Scenario: An entry of a company sent from the popup

- **WHEN** the person of E1 sends an entry of A with the fields `company`, `passwordToChangeSince` and `passkeyToChangeSince` to a paired device
- **THEN** the entry that the paired device saves has none of the three

### Requirement: The page lists the devices of the company to a person who may manage

Under the heading of a company, on a device that keeps the root of the company and whose person may manage its members, the page SHALL list the devices that stand for the company and count as signed. When there is at least one, the page SHALL show the heading `회사의 기기` and below it one row for each, this device first with the mark `이 기기`: the mail address of its person, its fingerprint, the time at which it was enrolled, and, for each device but this one, the button `끊기`. When there is none, the page SHALL not show that heading. When the root that the device keeps took the place of another one and has no row, the page SHALL show `승인하는 기기를 받아들일 때 비교할 확인 글자`, the mail address of the person of that root and its fingerprint, below the rows where there are any. In a row and at that root the page SHALL show `주소를 알 수 없는 멤버` in the place of the mail address of a person for whom the server gives none.

#### Scenario: The devices of a shared company

- **WHEN** A is shared, D1 was enrolled five minutes ago and E1 three minutes ago, a device of a third person waits and another one ended, and the page is opened on D1 and on E1
- **THEN** the page of D1 shows under `회사의 기기` two rows, `p@company.example` with the fingerprint of D1, `5분 전` and `이 기기`, without `끊기`, and then `q@company.example` with the fingerprint of E1, `3분 전` and `끊기`, and the page of E1 shows no `회사의 기기`

#### Scenario: A new root that ended

- **WHEN** D1 is gone, F1 became the new root and gave a second device F2 of R a grant, F1 ended, and the page is opened on F2, and in another company on a device with a grant from the first root, which ended
- **THEN** the page of F2 shows below the rows `승인하는 기기를 받아들일 때 비교할 확인 글자`, `r@company.example` and the fingerprint of F1, and the other page does not

#### Scenario: A company in which no device counts as signed

- **WHEN** D1 was the only device of A that counted as signed and ended while F1 waits, and the page is opened on F1, and in another company on a device that waits and whose person may manage, after it accepted a new root that was the only device that counted as signed and that ended
- **THEN** neither page shows `회사의 기기`, the second shows `승인하는 기기를 받아들일 때 비교할 확인 글자`, the mail address of the person of that new root and its fingerprint, and the page of F1 does not

#### Scenario: The devices of two companies

- **WHEN** A is shared, D1 is the root of another company too, in which it signed a device of R, and the page is opened on D1
- **THEN** it shows under the heading of A a row for D1 and one for E1, and under the heading of the other company a row for D1 and one for the device of R

#### Scenario: A device that may not sign

- **WHEN** A is shared, F1 of R, who may manage, is enrolled after D1 and E1, and the page is opened on F1 while it waits, and again after D1 signed it and before it has a grant
- **THEN** the page shows a row for D1 and then one for E1 the first time, and a row for F1 with `이 기기`, one for D1 and one for E1, in this order, the second time

#### Scenario: A signed device that stands for the company no more

- **WHEN** A is shared, and the page of D1 is opened after a match, once after the enrollment of E1 ended and its device did not, and once after Q is no longer a member of A
- **THEN** each time it shows a row for D1 and none for E1

#### Scenario: A new root that has a row

- **WHEN** D1 is gone, F1 became the new root and signed a second device F2 of R, and the page is opened on F2
- **THEN** it shows a row for F2 and one for F1, and not `승인하는 기기를 받아들일 때 비교할 확인 글자`

#### Scenario: Members without a mail address in the list

- **WHEN** D1 is gone, F1 became the new root, signed a second device F2 of R and a device of another member, and ended, the server gives a mail address for neither person, and the page is opened on F2
- **THEN** it shows a row for each of the two devices with `주소를 알 수 없는 멤버` and the fingerprint of the device, and below the rows `승인하는 기기를 받아들일 때 비교할 확인 글자`, `주소를 알 수 없는 멤버` and the fingerprint of F1

### Requirement: `끊기` ends the enrollment of a device after a confirmation

`끊기` at a device of a company SHALL ask `<address>의 기기를 이 회사에서 끊을까요? 그 기기에서 회사 항목이 지워지고, 되돌릴 수 없어요`, with the buttons `끊기` and `취소`. Only `끊기` of the question SHALL send one `POST /api/companies/<company>/devices/<device>:end`. After the answer 200 the page SHALL say `<address>의 기기를 끊었어요` and start a match, which turns the key when that device had it.

#### Scenario: A device that shares the entries

- **WHEN** A is shared, and the person of D1 presses `끊기` at E1 and confirms
- **THEN** the question reads `q@company.example의 기기를 이 회사에서 끊을까요? 그 기기에서 회사 항목이 지워지고, 되돌릴 수 없어요`, one `POST /api/companies/<A>/devices/<E1>:end` is sent, the page says `q@company.example의 기기를 끊었어요`, and the match after it adds the generation 2 with a wrapping for D1 alone

#### Scenario: A device that waits

- **WHEN** the person presses `끊기` at a device under `승인을 기다리는 기기` and confirms
- **THEN** the device is listed no more, and no generation is added

#### Scenario: `취소`

- **WHEN** the person presses `끊기` at E1 and then `취소`
- **THEN** no request is sent, and the list holds E1

### Requirement: A device that is no longer in a company removes its entries and its keys

When the answer 200 to `GET /api/companies` does not hold a company, or the state of a company says that the enrollment of this device ended, the device SHALL remove each entry of that company from its file but those that it made or changed and did not send, and each key, each agreement and the name of that company from its storage. It SHALL send no deletion for them. It SHALL keep the entries of the person and of each other company. The keys that the process of the spec `keys-for-commands` holds open SHALL stay as they are until its window ends or `vault key lock`.

#### Scenario: A person who left

- **WHEN** Q is a member of A and of B, E1 shares the entries of both, its file holds two entries of A that it matched, a third one of A that E1 made and did not send, one of B and one of Q, the server says that Q is no longer a member of A, and E1 matches
- **THEN** the file of E1 holds the entry of B, that of Q and the third one alone, what E1 keeps opens to no key, no agreement and no name of A and to the key of B, no `PUT` was sent for the two, and D1 still holds them

#### Scenario: A key that the process holds open

- **WHEN** the file of E1 holds a key of A, `vault key run` on the same computer opened the keys, E1 removes the entries of A because Q left, a run names that key, the keys are closed by `vault key lock`, and in another case by the end of the window, the keys are opened again, and a run names the key once more
- **THEN** in each case the first run is served with the key, and the second finds no key of that name

#### Scenario: An enrollment that an admin ended

- **WHEN** the person of D1 ended the enrollment of E1, and E1 matches
- **THEN** the file of E1 holds no entry of A, what E1 keeps opens to no key, no agreement and no name of A, and E1 sends no enrollment for A again

#### Scenario: A person who came back

- **WHEN** E1 removed the entries of A because Q left, the key turned, Q is a member again, and D1 matches and then E1
- **THEN** D1 wrote a wrapping of the generation 2 for E1 without a press, and the file of E1 holds the entries of A again

### Requirement: An entry of a company that was not sent stays as one of the person

An entry of a company that a device removes from its file and that the device made or changed and did not send SHALL stay in the file as an entry of the person: without the field `company`, under a new identifier, and with each other field as it was. An entry for which the device has no agreement, as after a restore, SHALL count as one that it did not send. One that differs from what was sent by the fields `passwordToChangeSince` and `passkeyToChangeSince` alone SHALL count as sent.

#### Scenario: A new entry, a changed one and one that was sent

- **WHEN** A is shared, E1 has no network, an entry of A is added and the password of another one changed on E1, the file holds a third one that both devices matched, and the first match of E1 after it says that Q is no member of A
- **THEN** the file of E1 holds the first two with their last content under new identifiers and without `company`, and not the third, no request for them went to `/api/companies/<A>/entries`, and a further match adds both to the account of Q

#### Scenario: A connection that ended

- **WHEN** an entry of A was added on E1 and not sent, E2 ends E1, and E1 matches
- **THEN** the file of E1 holds the entry under a new identifier and without `company`, and `다시 연결` and a match add it to the account of Q

#### Scenario: A turn that this device did not send

- **WHEN** the key of A turned, E1 put the field `passwordToChangeSince` into an entry that it matched, its `PUT` was answered 503, and the next match says that Q is no member of A
- **THEN** the file of E1 does not hold the entry

### Requirement: A device whose connection ended removes the entries and the keys of each company

When a device marks its connection as ended after an answer 401, and when its own end was taken after `연결 끊기` at this device, the device SHALL remove for each company what a device that is no longer in it removes, and keep what such a device keeps. It SHALL do so before it removes its connection. When the vault locks or the file cannot be written before, it SHALL keep its connection and do so when the vault is open the next time. It SHALL keep the entries of the person.

#### Scenario: A device that another device ended

- **WHEN** E1 shares the entries of A and of a second company, its file holds two matched entries of A, one of the second company and one of Q, E2 ends E1, and E1 matches with its page closed
- **THEN** the file of E1 holds the entry of Q alone, what E1 keeps opens to no key of either company, and E1 sent no request after the 401

#### Scenario: `연결 끊기` at this device

- **WHEN** the person of E1 presses `연결 끊기` at E1 and confirms, and the server answers 200
- **THEN** the file of E1 holds the entry of Q alone, and the storage of E1 holds no connection

#### Scenario: An end that the server did not take

- **WHEN** the server answers the own end of E1 with 503
- **THEN** the file of E1 still holds the entries of A

#### Scenario: A lock between the end and the removal

- **WHEN** the vault of E1 locks after the 401 of a match and before the file was written, and is opened again
- **THEN** the file of E1 holds no entry of A, and E1 sent no request

#### Scenario: An own end before the file could be written

- **WHEN** the server answers the own end of E1 with 200, and before the file is written the vault locks, and when the host refuses the write of the file
- **THEN** each time the storage of E1 still holds its connection, and after the vault is opened the next time and the write is taken the file holds no entry of A and the storage no connection

#### Scenario: `다시 연결`

- **WHEN** E1 removed the entries of A after its connection ended, the person connects it again, E2, which is signed, matches, and then E1
- **THEN** the file of E1 holds the entries of A again, and no `승인` was pressed

### Requirement: A question before an end rests on states that are read at the press

At the press that opens the question of `연결 끊기` a connected device SHALL send `GET /api/companies` and read the state of each company of the answer, and at the press on `끊기` at a device of a company the state of that company, and SHALL show the question after these answers. It SHALL reckon from the root that it keeps, and where it keeps none from the newest root of the state, and SHALL keep nothing of what it read for the question. When the list or a state gets no answer, one that this device cannot use or a state that it refuses, the question SHALL add once, after the sentences of the states that were read, `회사에 꼭 필요한 기기인지 지금 확인하지 못했어요`, and its buttons SHALL do what they do without that sentence. An answer 404 SHALL add nothing, and so SHALL a list that was not read on a page whose last list of the companies was empty.

#### Scenario: A device that was just connected

- **WHEN** D1 alone has the key of A, D2 was just connected and read no state of A, and its person presses `연결 끊기` at D1 on D2
- **THEN** the question adds the sentence of the device that may sign and that of the key, and D2 keeps no root of A from it

#### Scenario: A state that changed since the last match

- **WHEN** D1 matched while E1 shared the entries of A, E1 then ended, and `연결 끊기` is pressed at D1
- **THEN** the question adds the sentence of the key

#### Scenario: What cannot be read

- **WHEN** `연결 끊기` is pressed at D1, and the state of A is answered 503, gets no answer, is answered 418, and lacks D1, and `GET /api/companies` is answered 503, and the person confirms
- **THEN** each time the question adds `회사에 꼭 필요한 기기인지 지금 확인하지 못했어요` once, and the confirmation sends the end of D1

#### Scenario: One of two states

- **WHEN** P is a member of two companies, D1 is the only device of each, and the state of the second is answered 503 at the press on `연결 끊기` at D1
- **THEN** the question adds the two sentences for the first company and then `회사에 꼭 필요한 기기인지 지금 확인하지 못했어요`

#### Scenario: Nothing to say

- **WHEN** `연결 끊기` is pressed at a device of a person in no company, at one whose server answers `GET /api/companies` with 404, and at one whose page read an empty list before and gets 503 now
- **THEN** no question adds a sentence of a company

### Requirement: A question before an end says that no device may sign after it

When the device of a question before an end, that of `연결 끊기` or of `끊기` at a device of a company, is the only one of a company that may sign, as the states that were read at the press say, the question SHALL add `<name of the company>에서 승인하는 기기가 <device>뿐이에요. 끊으면 새 기기를 정하고 모두 다시 승인을 받아야 해요`, with `이 기기` for this device and else the name under which the question names the device.

#### Scenario: The only device that may sign

- **WHEN** A is shared, and `연결 끊기` is pressed on D1 at D1, and on D2, which waits, at D1, which its list names `사무실 PC`
- **THEN** the first question adds `플리앤드에서 승인하는 기기가 이 기기뿐이에요. 끊으면 새 기기를 정하고 모두 다시 승인을 받아야 해요`, and the second the same with `사무실 PC뿐이에요`

#### Scenario: `끊기` at the only device that may sign

- **WHEN** A is shared by D1, E1 and F1, F1 has no grant, and `끊기` is pressed at D1 on F1
- **THEN** the question adds `플리앤드에서 승인하는 기기가 p@company.example의 기기뿐이에요. 끊으면 새 기기를 정하고 모두 다시 승인을 받아야 해요`

#### Scenario: A second device that may sign, and one that may not

- **WHEN** D1 gave D2 a grant and `연결 끊기` is pressed at D1, and `연결 끊기` is pressed on E1 at E1
- **THEN** neither question adds the sentence

### Requirement: A question before an end says that nobody can open the entries after it

When the device of such a question has a wrapping of the newest generation of a company and no other device that stands for the company has one, as the states that were read at the press say, the question SHALL add `<name of the company>의 항목을 여는 키가 <device>에만 있어요. 끊으면 이 회사의 항목을 아무도 열 수 없어요`, after the sentence on the device that may sign where both hold.

#### Scenario: The only device of a company

- **WHEN** D1 is the only device of A, and `연결 끊기` is pressed at D1
- **THEN** the question reads its text of a person in no company, then the sentence of the device that may sign, and then `플리앤드의 항목을 여는 키가 이 기기에만 있어요. 끊으면 이 회사의 항목을 아무도 열 수 없어요`

#### Scenario: Another device that holds the key

- **WHEN** A is shared, and `연결 끊기` is pressed at D1
- **THEN** the question adds the sentence of the device that may sign and not that of the key

#### Scenario: Another device than this one

- **WHEN** D1 alone has the key of A, `연결 끊기` is pressed at D1, which the list names `사무실 PC`, on D2, and `끊기` is pressed at D1 on a device that is not enrolled for A, keeps its root and whose person may manage
- **THEN** the first question adds `플리앤드의 항목을 여는 키가 사무실 PC에만 있어요. 끊으면 이 회사의 항목을 아무도 열 수 없어요`, and the second the same with `p@company.example의 기기에만 있어요`

#### Scenario: Two companies

- **WHEN** D1 is the only device of A and of a second company, and `연결 끊기` is pressed at D1
- **THEN** the question adds both sentences for each of the two, in the order of their names

### Requirement: The page says once what became of the entries of a company that the device left

After a device removed entries of a company or kept some of them as entries of the person, the next screen that the page of the account shows on an open vault SHALL show `<name of the company>의 항목 <n>개를 이 기기에서 지웠어요. 이 기기가 그 회사에서 빠졌어요` when it removed n, one or more, and `<name of the company>에 아직 보내지 않은 항목 <m>개는 개인 항목으로 남겼어요` when it kept m, one or more, and SHALL show them at no later loading.

#### Scenario: The page after a person left

- **WHEN** E1 removed two entries of A while its page was closed, and the page is opened, and then loaded again
- **THEN** the first shows `플리앤드의 항목 2개를 이 기기에서 지웠어요. 이 기기가 그 회사에서 빠졌어요`, and the second does not

#### Scenario: The page after an end

- **WHEN** E1 removed two entries of A because another device ended it, and because its own person did, and the page is opened or stays open
- **THEN** the sentence stands once, with `이 기기의 연결이 끊겼어요`, and with the step of the address

#### Scenario: Entries that were not sent

- **WHEN** E1 removed two entries of A and kept one that it had not sent, and in another vault kept one and removed none, and the page is opened
- **THEN** the first page shows `플리앤드의 항목 2개를 이 기기에서 지웠어요. 이 기기가 그 회사에서 빠졌어요` and `플리앤드에 아직 보내지 않은 항목 1개는 개인 항목으로 남겼어요`, and the second the last of the two sentences alone

### Requirement: What a device keeps of the companies stands where its connection stands

The device SHALL keep the root, the keys of the generations, the name and the other things that it keeps of each company in `chrome.storage.local`, the storage in which the key of the account is kept, under a name that holds the identifier of the vault, as one ciphertext of AES-256-GCM under the key of the file with that identifier in the associated data. It SHALL keep the agreements of the companies in a second item of the same form. It SHALL write a key of a generation to no other place of the storages of the extension, to no entry of the file, and to no request but as a wrapped key.

#### Scenario: The storages of a device that shares entries

- **WHEN** A is shared, the key turned once, and each storage of the extension of E1 and each request that E1 sent are read
- **THEN** none of them and no entry of the file of E1 holds the bytes of a key of A, in base64 or in base64url, two items for the companies stand in `chrome.storage.local`, each under a name with the identifier of the vault, and by a computation outside the extension with the key of the file and that identifier the first opens to the root D1 and the keys of the generations 1 and 2, and the second to the agreements of A

#### Scenario: The item of another vault

- **WHEN** the item of one vault is opened with the key of its file and the identifier of another vault
- **THEN** it does not open

### Requirement: A company match that learned nothing writes nothing to the storages

A company match after which a device keeps the same of each company as before SHALL write neither item.

#### Scenario: A match that learned nothing

- **WHEN** A is shared, and E1 matches again
- **THEN** no item of `chrome.storage.local` was written

### Requirement: What a device keeps of the companies goes with its connection

The device SHALL remove both items when it removes its connection.

#### Scenario: A device that ends itself

- **WHEN** the person of E1 ends E1 on its page
- **THEN** the storage of E1 holds neither item

### Requirement: A restore removes the agreements of the companies

When a backup is restored on the options page, the device SHALL remove the agreements of the companies that it holds for the vault of that backup, and keep the roots and the keys.

#### Scenario: A restore of an older backup

- **WHEN** E1 saves a backup, D1 changes the password of an entry of A, both match, and the backup is restored on E1 and E1 matches
- **THEN** the file of E1 holds the entry with the password of D1 and its own older one as a new entry of A whose title ends with `에서 바꾼 것)`, and A lists no entry as deleted

#### Scenario: The keys after a restore

- **WHEN** A is shared, and a backup of the vault is restored on E1 while it has no network
- **THEN** the item of the roots and the keys has the bytes that it had, and no agreement of A is stored

### Requirement: The server gets nothing of an entry of a company in clear

The device SHALL send of an entry of a company only its company, its identifier, its version, its generation, its mark of deletion and its ciphertext, and of a key or a login of a company also what the spec `entries-of-an-account` lets it send of one for an approval.

#### Scenario: The requests of a company

- **WHEN** D1 sent a login and a key of A in which each field but `id` and `company` holds a known value, the times, the environment, the level and `passwordToChangeSince` among them, the key turned, and D1 wrote them again
- **THEN** no request of D1 holds one of those values, in clear, in base64 or in base64url, and the body of each `PUT` has the fields `version`, `deleted`, `generation` and `ciphertext` alone

#### Scenario: A key of a company that is given for an approval

- **WHEN** E1 holds a key of A whose fields hold known values, Q presses `승인` at an approval of that key, and the request is read and its answer opened
- **THEN** the body of the `PUT /api/approvals/<id>` has the field `answer` alone, the request holds none of those values and not the identifier of A, in clear, in base64 or in base64url, and the answer holds the key without its company

#### Scenario: Keys of a company that are not given for an approval

- **WHEN** E1 holds two keys of A of one name and one environment whose fields hold known values, Q presses `이유 보내기` at an approval of that name and environment, and the request is read and its answer opened
- **THEN** the body of the `PUT /api/approvals/<id>` has the field `answer` alone, the request holds none of those values and not the identifier of A, in clear, in base64 or in base64url, and the answer holds the name, the environment and the reason `two-keys` and no other of those values

#### Scenario: A login of a company that is given for an approval

- **WHEN** E1 holds a login of A whose fields hold known values, Q presses `승인` at an approval of a login for its site, and the request is read and its answer opened
- **THEN** the body of the `PUT /api/approvals/<id>` has the field `answer` alone, the request holds none of those values and not the identifier of A, in clear, in base64 or in base64url, and the answer holds the login without its company

### Requirement: The page says how the device stands for each company

On a connected device whose vault was opened, once a run with `GET /api/companies` ended, the page of the account SHALL show, between the buttons below the list of the devices and the heading `항목`, one part for each company of the answer, in the order of their names, with the name as its heading and the first of these that holds:

| What holds | The sentence |
| --- | --- |
| The device refuses the state | `승인하는 기기의 정보가 전과 달라서 회사 항목을 맞추지 않아요. 관리자에게 알려 주세요` |
| The enrollment of the device ended | `이 기기는 이 회사의 항목을 쓸 수 없어요. 다시 쓰려면 이 기기의 연결을 끊고 새로 연결해 주세요` |
| The company match stopped, or the server did not take a write of it | `회사 항목을 맞추지 못했어요. 잠시 뒤에 다시 맞춰요` |
| The device keeps no root of the company | `이 회사의 관리자가 기기를 연결하면 승인을 받을 수 있어요` |
| The device is not enrolled | `이 계정의 다른 기기에서 금고를 열면 이 기기도 회사 항목을 쓸 수 있어요. 그 기기를 더 쓰지 않으면 위 목록에서 연결을 끊어 주세요` |
| The page asks to accept a new root | What the requirement on a new root gives |
| The device waits, and no device may sign | `이 회사에 승인하는 기기가 없어요. 관리자가 승인할 기기를 정하면 승인을 받을 수 있어요` |
| The device waits | `관리자의 승인을 기다리고 있어요`, the fingerprint of the device, and `의심스러우면 관리자 화면의 확인 글자와 같은지 비교해 주세요` |
| The device does not hold the key of the newest generation | `회사 항목을 여는 키를 기다리고 있어요. 이 회사의 항목을 쓰는 다른 기기에서 금고를 열면 받아요` |
| The device agreed on n entries | `항목 <n>개를 함께 쓰고 있어요` |
| The device agreed on none | `아직 함께 쓰는 항목이 없어요` |

A device in no company, and one that is not connected, SHALL show no such part.

#### Scenario: The way of a first device

- **WHEN** the page of E1 is open after a match before A has a root, after E1 enrolled, after D1 signed it and before a wrapping, and after E1 took two entries of A
- **THEN** it shows under `플리앤드` the sentence of a company without a root, then that of a device that waits with its fingerprint, then that of the key, and then `항목 2개를 함께 쓰고 있어요`, each above the heading `항목`

#### Scenario: A further device before the first one matched

- **WHEN** E1 shares the entries of A, E2 is connected, and E2 matches before E1
- **THEN** the page of E2 shows the sentence of a device that is not enrolled

#### Scenario: What does not go on

- **WHEN** the state of A lacks D1, the enrollment of E1 ended, the state of A was answered 418, a `PUT` of an entry of A was answered 400, F1 became the new root after D1 was gone, and E1 waits while the only device that may sign ended
- **THEN** each time the page of E1 shows what the table gives for it and no other of the table

#### Scenario: Two companies

- **WHEN** Q is a member of `플리앤드` and of `가나상사`, and the page of E1 is open after a match
- **THEN** below the buttons under the list of the devices and above the heading `항목` stand two parts, `가나상사` and then `플리앤드`, each with one sentence of the table

#### Scenario: A company without an entry

- **WHEN** A is shared, and nobody added an entry to it
- **THEN** the page of E1 shows `아직 함께 쓰는 항목이 없어요`

#### Scenario: A device in no company

- **WHEN** the page is opened on a connected device whose `GET /api/companies` gave an empty list, and on a device that is not connected
- **THEN** neither shows a part of a company

#### Scenario: A lock

- **WHEN** A is shared, the vault of E1 is locked and opened again, and the page is shown before the first run ended
- **THEN** it shows no part of a company, and after that run the part of A

### Requirement: The page counts the entries of a company that did not go through

On a device that shares the entries of a company, the page SHALL add below the sentence of the company `항목 <n>개는 너무 커서 회사에 두지 못했어요. 메모를 줄이면 다음에 올라가요` when n entries were over the size, and `회사의 항목 <n>개는 이 기기에서 읽지 못했어요` when n ciphertexts did not open.

#### Scenario: One over the size and one that does not open

- **WHEN** A is shared with one entry that E1 took, one of E1 with a note of 70,000 characters and one whose ciphertext E1 cannot open
- **THEN** the page of E1 shows `항목 1개를 함께 쓰고 있어요` and the two sentences below it, each with the count 1

### Requirement: The page follows a company match without a reload

When a run ends while the page shows the list of the devices, the page SHALL show what this spec gives for each company in the new state, without a reload, and SHALL keep the focus where it was as long as that control is still there. On another screen of the page, and while a question before an act is open, it SHALL change nothing of what the page shows.

#### Scenario: A device that begins to wait while the page of an admin is open

- **WHEN** the page of D1 is open with the focus on `연결 키 새로 만들기`, E1 enrolls, and D1 matches
- **THEN** the page shows the row of E1 with `승인`, and the button keeps the focus

#### Scenario: A match during a question

- **WHEN** the question of `끊기` at E1 is open, and a match of D1 ends
- **THEN** the question stays with its text, and `끊기` in it ends E1

#### Scenario: A match during another screen

- **WHEN** the page of D1 shows a one-time key, E1 enrolls, and D1 matches
- **THEN** the page still shows the one-time key and no part of a company

### Requirement: The parts of the companies do not scroll sideways in a narrow window

The page SHALL show the parts of the companies, and the popup its list and its screen of an entry with the choice `보관할 곳`, without sideways scrolling, the page at a width of 320 CSS pixels.

#### Scenario: Long names in a narrow window

- **WHEN** the page of a device that may sign shows a company whose name has 40 characters, a device that waits and a signed one, each of a person whose address has 60 characters, and the question of `끊기` with the sentence that it could not check and with the two others that it can add, the page of a second device asks to accept a new root, that of a third shows `이 기기에서 승인하기` and then its question, and that of a fourth says what became of the entries of that company after the device left it, in a window 320 CSS pixels wide, and the popup shows an entry of that company and its screen
- **THEN** neither scrolls sideways

### Requirement: The popup saves and deletes an entry only while the file uses it

When a person presses `저장` on the screen of an entry that was opened from the list, or confirms a deletion there, the popup SHALL read the file anew and SHALL write the change only when the file holds an entry with the identifier that the screen was opened for and uses that entry, which it does not while the entry has a field `movedTo` that leads to another entry of the file. Otherwise the popup SHALL leave the bytes of the file as they are, SHALL stay on the screen with each field as the person left it, SHALL say neither `저장했어요` nor `삭제했어요`, and SHALL show between the fields and the button `저장` the sentence `그 사이 금고가 바뀌어서 저장하지 못했어요. 목록에서 다시 확인해 주세요` after `저장` and `그 사이 금고가 바뀌어서 삭제하지 못했어요. 목록에서 다시 확인해 주세요` after a deletion. After `취소` the list SHALL show the entries that the file uses then.

#### Scenario: A save after the entry left the file or moved

- **WHEN** the screen of a login is open in the popup, and once the login is taken out of the file by another program and once it is moved, so that the file holds it with a field `movedTo` beside a new entry, and each time the name, the address, the username, the note and the period of the change are changed, another password is typed and `저장` is pressed
- **THEN** each time the file has the bytes that it had before the press, the popup shows the screen with each of those fields as it was typed or chosen, the element between the fields and the button `저장` reads `그 사이 금고가 바뀌어서 저장하지 못했어요. 목록에서 다시 확인해 주세요`, and the popup does not say `저장했어요`

#### Scenario: A deletion after the entry left the file or moved

- **WHEN** the screen of a login without a passkey and the screen of a login with one are open in turn, for each of them once the login is taken out of the file by another program and once it is moved, and each time the note is changed and the deletion is confirmed, by a second press for the first login and in the question for the second
- **THEN** each time the file has the bytes that it had before the confirmation, the popup shows the screen with the changed note, the element between the fields and the button `저장` reads `그 사이 금고가 바뀌어서 삭제하지 못했어요. 목록에서 다시 확인해 주세요`, and the popup does not say `삭제했어요`

#### Scenario: The list after an act that was not written

- **WHEN** the popup showed one of the two sentences, once for a login that moved and once for a login that left the file, and `취소` is pressed
- **THEN** for the first the list shows the new entry of the move once and no row for the old one, and for the second it shows no row for the login

#### Scenario: Another entry changed meanwhile

- **WHEN** the screens of two logins are open in turn, each time another program adds an entry to the file, and the note of the first is changed and `저장` is pressed, and the deletion of the second is pressed twice
- **THEN** after the first the file holds the login with the new note and the added entry, and the popup shows the list and says `저장했어요`, and after the second the file holds the added entry and not the login, and the popup shows the list and says `삭제했어요`

#### Scenario: An entry whose move leads to no entry of the file

- **WHEN** a file holds two logins whose fields `movedTo` name an identifier that no entry of the file has, the screen of each is opened in turn, the note of the first is changed and `저장` is pressed, and the deletion of the second is pressed twice
- **THEN** the file holds the first with the new note and does not hold the second, and the popup says `저장했어요` and then `삭제했어요`
