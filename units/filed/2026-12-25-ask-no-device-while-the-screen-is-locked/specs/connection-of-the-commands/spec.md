## RENAMED Requirements

- FROM: `### Requirement: The keys of an asking device can be used while the screen is locked`
- TO: `### Requirement: The keys of an asking device are used while the screen is not locked`

## MODIFIED Requirements

### Requirement: The keys of an asking device are used while the screen is not locked

A signature and an agreement with the two keys SHALL succeed while a person is logged in to the Mac and its screen is not locked. When the Secure Enclave refuses the use of a key with `errSecInteractionNotAllowed`, as it does while the screen is locked, `vault-key-presence` SHALL end the acts `sign` and `open` with the status 5, SHALL write a message that names the locked screen to its standard error, and SHALL ask for no presence. It SHALL end with 5 for that refusal, whatever state of the Mac brings it about, and for no other failure.

#### Scenario: A locked screen

- **WHEN** a person logged in to M and locked its screen, a program that was started before that has `vault-key-presence` sign a text with the key of A for signatures and open the wrapped key of the questions with its key for encryption, and the same program does both once more after the person unlocked the screen
- **THEN** while the screen was locked each act ended with 5, wrote a message that names the locked screen to its standard error and nothing to its standard output, and no presence was asked, and after the unlock the signature holds under `signaturePublicKey` of A and the wrapped key of the questions opens

#### Scenario: A Mac that was started again

- **WHEN** M was connected and is started again, and its person logs in
- **THEN** a signature with the key of A for signatures holds, the wrapped key of the questions opens, and no presence was asked

#### Scenario: A failure that is no refusal of a locked Mac

- **WHEN** the screen of M is not locked, and `vault-key-presence` is to sign with bytes that are no key of the Secure Enclave of M, and to open a ciphertext that was wrapped for another key
- **THEN** the first ends with 1 and the second with 4, and neither message names a locked screen
