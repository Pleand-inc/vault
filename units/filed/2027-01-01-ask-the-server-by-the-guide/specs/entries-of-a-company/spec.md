## MODIFIED Requirements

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
