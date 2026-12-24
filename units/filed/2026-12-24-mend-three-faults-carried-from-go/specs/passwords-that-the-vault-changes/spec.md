## MODIFIED Requirements

### Requirement: The password of a shop of a customer is never changed

For a login whose name, address, user name or note holds one of the words of the shops of customers, in upper or lower case, the edit screen SHALL show neither the choice `비밀번호 자동 변경` nor how a change stands, and no change SHALL begin, whatever its `change` holds. A save in the popup that gives a login one of those words SHALL take `change` and `changeFailure` out, whichever period the person chose in that save. The words of the file of the build SHALL hold whatever the other variables of the environment of the build and the storages of the extension hold.

#### Scenario: The user name and the address of a shop

- **WHEN** a file holds X with the user name `samplemall1`, with `SAMPLESTORE2@example.com`, with `smplst`, and with the address `https://smplst.example.com`, for which the extension is given a recipe that the build would refuse, each due, and the alarm comes for each
- **THEN** no tab is opened, the file has the bytes that it had, and the edit screen of each shows no choice

#### Scenario: The name and the note of a shop

- **WHEN** a file holds X with the name `관리자 SAMPLEMALL1`, in another run with a note of two lines whose second holds `smplst`, and in a third with the note `SMPLST` and a `change` of 90 days that is due by its mark, and the alarm comes for each
- **THEN** no tab is opened, and the file has the bytes that it had

#### Scenario: The edit screen of a login with the name or the note of a shop

- **WHEN** a person opens the edit screen of a login that the recipe `test-site` would serve, with the name `관리자 SAMPLEMALL1`, and in another run with a note of two lines whose second holds `smplst`, each with a `change` that failed an hour ago, and each without a `change`
- **THEN** each time the screen shows neither the choice nor when the next change comes

#### Scenario: A save that gives a login the word of a shop

- **WHEN** a person saves X, which holds a `changeFailure`, with the name `관리자 SAMPLEMALL1` and the choice as it stood, and in another run with a note of two lines whose second holds `smplst` and the choice `90일마다`
- **THEN** each time X holds neither `change` nor `changeFailure`, and the next alarm opens no tab

#### Scenario: Another build and empty storages

- **WHEN** the extension is built with the same file of words and another value for each other variable of the environment that its build reads, its storages hold nothing but what opens the vault, X has the user name `smplst`, and the alarm comes
- **THEN** no tab is opened

#### Scenario: A storage with another list of words

- **WHEN** each storage of the extension holds, under the name `recipes.json`, what that file of the build holds, with `othermall` as its one word, X has the user name `smplst`, and the alarm comes
- **THEN** no tab is opened, and the edit screen of X shows no choice
