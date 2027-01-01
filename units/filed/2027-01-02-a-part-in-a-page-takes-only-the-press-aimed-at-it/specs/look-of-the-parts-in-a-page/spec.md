## ADDED Requirements

### Requirement: The menu of a field lights one row, and Enter takes that row

While the menu of a field is open, the row with the focus of the keyboard SHALL be the only row with the background `--accent-soft`, and the return key SHALL do what a press on that row does. A pointer that moves SHALL bring the focus to the row that it is over, also when it moves within one row. A pointer that does not move SHALL bring the focus to no row, also when the menu opens under it and when the page is scrolled under it. A row under the pointer that has not the focus SHALL have the background that it has without the pointer.

#### Scenario: The pointer moves over another row

- **WHEN** the menu of a field with three logins and `새 비밀번호 만들기` is open with the focus on its first row, and the pointer moves over the third row, and in another case over `새 비밀번호 만들기`
- **THEN** the row under the pointer has the focus and is the only row with the background `--accent-soft`
- **AND** the return key fills the third login in the first case, and makes a password in the other

#### Scenario: An arrow key after the pointer

- **WHEN** the pointer has moved over the third row of that menu and rests there, and the up arrow key is pressed
- **THEN** the second row has the focus and is the only row with the background `--accent-soft`, the third row has the background that it has without the pointer, and the return key fills the second login

#### Scenario: The pointer moves within its row

- **WHEN** the pointer rests on the third row while the second row has the focus after an arrow key, and the pointer moves to another point of the third row
- **THEN** the third row has the focus and is the only row with the background `--accent-soft`

#### Scenario: A menu that opens under a pointer that rests

- **WHEN** the pointer rests where the third row of the menu comes to stand, and the menu is opened with the keyboard
- **THEN** the row that has the focus when a menu opens has it, and is the only row with the background `--accent-soft`

#### Scenario: The page is scrolled under a pointer that rests

- **WHEN** the menu is open with the focus on its first row, the pointer rests beside the menu, and the page is scrolled so that the third row comes to stand under the pointer
- **THEN** the first row has the focus and is the only row with the background `--accent-soft`

#### Scenario: The pointer leaves the menu

- **WHEN** the pointer has moved over the third row and then moves off the menu
- **THEN** the third row has the focus and is the only row with the background `--accent-soft`

## MODIFIED Requirements

### Requirement: Each thing of a part has the color of its role

In both looks, each thing of a part over a page SHALL have the color of this table. The row of the menu with the focus of the keyboard SHALL have the background of that state also when it is the row of the login that stands in the fields.

| The thing | Its color |
| --- | --- |
| The background of the menu, of the box and of the question | `--surface` |
| The border of each of the three | `--border` |
| The shadow of each of the three | black at 18 percent, in both looks |
| The title of a login in the menu, the sentence of the box, and the sentence of the question | `--text` |
| The line `vault` at the top of each of the three, the user name of a login in the menu, whose login the question is about, and `이 사이트는 묻지 않기` | `--muted` |
| `새 비밀번호 만들기` of the menu, the button of the box, `닫기` of the question, and the mark `✓ 현재` | `--accent` |
| The row of the menu of the login that stands in the fields | the background `--surface-2` |
| The row of the menu with the focus of the keyboard, and the button of the box, `닫기` and `이 사이트는 묻지 않기` under the pointer | the background `--accent-soft` |
| `저장` and `바꾸기` of the question | `--accent-text` on `--accent`, and on `--accent-hover` under the pointer |
| The ring of the focus of the keyboard, on the button of the box and on each button of the question | `--accent` |

#### Scenario: The things at rest in both looks

- **WHEN** the menu of a field with two logins, of which one stands in the fields, and with `새 비밀번호 만들기`, the box, the question with `저장` and the question with `바꾸기` are shown, once in the light look and once in the dark look
- **THEN** in each look, each thing that the table names without the pointer and without the focus has the color that the table gives it, with the value that the popup gives that variable in that look
- **AND** the shadow of each of the three is black at 18 percent in both looks

#### Scenario: The things under the pointer

- **WHEN** in each look the pointer is over the button of the box, over `닫기`, over `이 사이트는 묻지 않기`, over `저장` and over `바꾸기`, each in its turn
- **THEN** the first three buttons have the background `--accent-soft` of that look, and `저장` and `바꾸기` have the text `--accent-text` on the background `--accent-hover`

#### Scenario: The things with the focus of the keyboard

- **WHEN** in each look the focus of the keyboard is on a row of the menu, on the button of the box, and on `닫기`, `이 사이트는 묻지 않기`, `저장` and `바꾸기` of the question, each in its turn
- **THEN** the row has the background `--accent-soft` of that look, and each of the buttons has a ring in `--accent` of that look

#### Scenario: The row of the login that stands in the fields, under the pointer and with the focus

- **WHEN** in each look an arrow key brings the focus of the keyboard to the row of the login that stands in the fields, and in another case the pointer moves over it
- **THEN** in both cases the row has the background `--accent-soft` of that look and not `--surface-2`, and shows the mark `✓ 현재`
