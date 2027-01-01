## ADDED Requirements

### Requirement: The box of a made password leaves the keyboard in the form

The box that says that a password was made and kept SHALL take no focus, whether `새 비밀번호 만들기` was pressed with the keyboard or with a pointer, and its sentence SHALL stand in an element of the role `status`. After the fill the focus SHALL be in the last of the fields that got the password. The box that says that a password was not made SHALL have the focus on `닫기` where `새 비밀번호 만들기` was pressed with the keyboard.

#### Scenario: The return key on `새 비밀번호 만들기`

- **WHEN** a form has a field for a new password and a field that repeats it, and the person presses the return key on `새 비밀번호 만들기`, and then the Tab key; and in another run presses `새 비밀번호 만들기` with a pointer
- **THEN** in both runs the focus is in the field that repeats the password while the box stands, and the sentence of the box stands in an element of the role `status`; and in the first run the focus is after the Tab key on what follows that field in the form, while the box still stands

#### Scenario: A password that was not made

- **WHEN** the host of the extension is away, and the person presses the return key on `새 비밀번호 만들기`
- **THEN** the focus is on `닫기` of the box that says that the password was not made
