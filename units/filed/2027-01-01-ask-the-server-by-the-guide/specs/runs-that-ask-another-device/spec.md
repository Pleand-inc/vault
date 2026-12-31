## ADDED Requirements

### Requirement: A run reads the reason of a refusal in both forms

A refusal of the server SHALL have the same effect on a run when its body holds `error` with `code` and `message`, when it holds `reason`, and when it holds both, with `code` and `reason` the same word. A value that the server gives beside them, which is `id` or `time`, SHALL be read beside each of the three.

#### Scenario: An approval that waits

- **WHEN** the server answers the first `POST /api/approvals` of a run of `first` with 409 `another-state` and an id, in each of the three forms
- **THEN** each time the run sends `DELETE /api/approvals/<that id>` and one more `POST /api/approvals`, and the command is started after `승인`

#### Scenario: Another reason with an id

- **WHEN** the server answers the first `POST /api/approvals` of a run of `first` with 409, an id and `keys-are-taken`, in each of the three forms
- **THEN** each time the run sends no `DELETE`, writes the line of a run that cannot reach its server, and asks at the Mac

#### Scenario: The time of the server

- **WHEN** the clock of M is ten minutes ahead, and the server refuses the first `POST /api/approvals` of a run of `first` with 401 and its `time`, in each of the three forms
- **THEN** each time the run sends the request once more with the time of the server, and the command is started after `승인`
