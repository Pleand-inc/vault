## MODIFIED Requirements

### Requirement: A run that cannot ask its server asks at the Mac

When the first `POST /api/approvals` of a run gets no answer, the run SHALL send one more, with a new question. When a later one gets no answer, or any of them an answer for which this spec gives no other behavior, the run SHALL write to its standard error `승인을 청할 서버에 연결하지 못했습니다. 이 Mac의 인증으로 키를 엽니다.` and ask at the Mac. An approval that the server added for such a run waits until its end, or until the next run of the Mac withdraws it.

#### Scenario: A server that cannot be reached

- **WHEN** a run of `first` is started on M without a network, and the person gives their presence
- **THEN** the run wrote that line, presence was asked once with a reason that holds `first`, the command is started, and M is still a connected Mac

#### Scenario: A server that takes the requests and does not answer

- **WHEN** the server takes each `POST /api/approvals` of a run of `first` and answers none
- **THEN** it got two, whose questions have different `nonce`s, and the run wrote that line once, 20 to 25 seconds after the first of them, and presence was asked after it

#### Scenario: A server that answers late

- **WHEN** the server answers the first `POST /api/approvals` of a run of `first` with 201 and an id after 9 seconds
- **THEN** the run sent no second one, waits for that approval, and did not write that line

#### Scenario: A first request or its answer that was lost

- **WHEN** the first `POST /api/approvals` of a run of `first` does not reach the server, and in another run reaches it and its answer is lost, every other request is answered, and the person presses `승인` at the approval that waits
- **THEN** each time one approval of A waited at the press, the command is started, and no presence was asked, and in the second run the approval whose answer was lost was withdrawn

#### Scenario: An approval that no run knows of

- **WHEN** the server added an approval for a run of `first`, no answer of the server reached that run, the person cancelled the prompt at M, and a run of `second` is started, which the server answers
- **THEN** the approval of `first` waited until the run of `second` withdrew it, and the approval of `second` waits

#### Scenario: Answers without a behavior

- **WHEN** the server answers runs of `first` with 503, with 404, with 201 without an id, with 409 `another-state` also to the second request, and with a redirect to another address
- **THEN** each run wrote that line and presence was asked, and the other address got no request

#### Scenario: A Mac where no presence can be asked

- **WHEN** no presence file holds the id of the vault in use, and a run of `first` is started on M without a network
- **THEN** the run wrote that line and ends with 1 with the message that names `vault key enroll`
