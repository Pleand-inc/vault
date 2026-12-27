## MODIFIED Requirements

### Requirement: An asking of a login speaks to the server as a run does

What the spec `runs-that-ask-another-device` says of these SHALL hold for an asking of a login as for a run: the server that the requests go to, their signature and the time that they wait for an answer, a clock that is off, a first `POST /api/approvals` without an answer, an approval that was left, how often and how long the state is asked for, and the `DELETE` after a read answer.

#### Scenario: A server that takes the requests and does not answer

- **WHEN** the server takes each `POST /api/approvals` of an asking and answers none
- **THEN** it got two, whose questions have different `nonce`s, and the asking ends with `server-not-reached` 20 to 25 seconds after the first

#### Scenario: Requests of one asking

- **WHEN** an asking waits 60 seconds and is then given
- **THEN** the server of the connection got one `POST`, 28 to 31 `GET` in those 60 seconds and one `DELETE`, each with A in `vault-device` and a signature that holds under `signaturePublicKey` of A

#### Scenario: An approval that waits for as long as it is asked for

- **WHEN** the server says of the approval of an asking at each `GET` that it still waits, also after 10 minutes
- **THEN** the asking sent one `GET` after the 10 minutes and none after that one, and ended with `device-did-not-answer`

#### Scenario: A clock that is off

- **WHEN** the clock of M is ten minutes ahead, and the person presses the icon and `승인`
- **THEN** the form is filled, and M is still a connected Mac

#### Scenario: An approval that was left

- **WHEN** `vault-key login ask` is ended by SIGKILL while it waits, and the person presses the icon once more
- **THEN** the approval that was left was withdrawn, and the approval of the second asking waits
