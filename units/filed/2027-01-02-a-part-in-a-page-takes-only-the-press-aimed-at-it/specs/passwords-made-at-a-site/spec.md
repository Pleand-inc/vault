## ADDED Requirements

### Requirement: The box of a made password stands at the upper right of the window

The box that says `새 비밀번호를 만들어 금고에 저장했어요` SHALL stand at the upper right of the window, 8 points from its upper and from its right edge, also while the page is scrolled and while the window changes its size, and not under the pressed field. It SHALL go when the question about a typed login comes.

#### Scenario: The button under the pressed field

- **WHEN** the person makes a password in a form with one password field that stands away from the upper right of the window, whose button that sends it stands directly under that field, and presses that button while the box stands
- **THEN** the form is sent

#### Scenario: A page that is scrolled

- **WHEN** the person makes a password in a field that stands below the first screen of a long page, with the page scrolled to it, and scrolls the page and changes the size of the window while the box stands
- **THEN** the box stands 8 points from the upper and from the right edge of the window each time

#### Scenario: The question comes while the box stands

- **WHEN** the person makes a password, and within four seconds signs in with a login that the vault does not hold at a page that does not leave, so that the question about a typed login comes
- **THEN** the box is gone when the question stands

## MODIFIED Requirements

### Requirement: The page is told that the login is kept, and not the password

After the fill a box SHALL say `새 비밀번호를 만들어 금고에 저장했어요`, with `닫기`, and SHALL go after four seconds. No message of the background script to the script in the page SHALL hold the password.

#### Scenario: The box

- **WHEN** the person makes a password, and in another run presses `닫기` in the box
- **THEN** the box stands with the sentence and `닫기`, and is gone four seconds later, and in the other run at the press
- **AND** the password fields hold the made password at the moment at which the box comes

#### Scenario: The messages

- **WHEN** the person makes a password, and the page asks for its state again
- **THEN** no answer that the script in the page gets holds the password, and neither does a message that the background script sends to it unasked
