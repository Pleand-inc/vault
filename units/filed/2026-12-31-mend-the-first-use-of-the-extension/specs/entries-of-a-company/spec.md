## MODIFIED Requirements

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
