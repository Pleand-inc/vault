# logins-typed-at-a-site

## Purpose

What the extension takes from a sign-in or a sign-up that a person types at a site, when the page asks to keep it in the vault, and what each press on that question does.

In this spec:

- A password field is an `input` of the type `password`, also after the page turned its type to show what was typed, that stands in the document and in no shadow root of the page. A field with `autocomplete` `one-time-code`, `cc-csc` or `cc-number` and a field whose `maxlength` is below 8 are none.
- A button is a `button`, an `input` of the type `submit`, `button` or `image`, an element other than a link with the role `button`, and a link whose address is empty, starts with `#` or runs a script. Every other link leads to another page. A button is a way out when its text, its value or its label is `취소`, `닫기`, `cancel` or `close`.
- The fields of a press are those of the form that it is in or belongs to, and those of the page where it is in no form.
- A site is the name of a host below its public suffix, such as `example.co.kr` for `login.example.co.kr`, and the host itself where it has no such name.
- The logins of a page are those of each file of the vault that can be filled on it.

## Requirements

### Requirement: A press that signs in hands the typed login to the extension

On the page of a tab the script of the extension SHALL hand the user name and the password to the background script when a password field in sight among the fields of a press holds a value, and the press submits the form, is Enter in a field, or is on a button that is no way out. A press on a link that leads to another page SHALL hand nothing. An event that the browser marks as made by a script SHALL hand nothing. A page in a frame SHALL hand nothing.

#### Scenario: Ways to sign in

- **WHEN** with an open vault a person types a user name and a password that the vault does not hold, and presses the button of a form, Enter in the field for the user name, Enter in the password field, and in a page without a form a `button` and an element with the role `button`, each on a page of its own that then shows no password field
- **THEN** each page shows the question of the vault

#### Scenario: Links

- **WHEN** the login is typed, and the person presses a link with the address `#`, one with `#next`, one with `javascript:void(0)`, one without an address, and one that leads to another page of the site, each on a page of its own that then shows no password field
- **THEN** the first four pages show the question, and the page behind the last one shows none

#### Scenario: A way out

- **WHEN** the login is typed in a layer of the page, and the person takes the layer away with a button that has the text `취소`, and in another run with one that has the label `닫기`
- **THEN** no question is shown

#### Scenario: A press in another form

- **WHEN** the login is typed and not sent, and the person presses the button of the search form of the same page, which leads to a page without a password field
- **THEN** no question is shown

#### Scenario: A field out of sight

- **WHEN** the one password field that holds a value is not in sight, and the person presses the button of its form
- **THEN** no question is shown

#### Scenario: Presses that the page makes

- **WHEN** the login is typed, and a script of the page calls `click()` on the button, sends a made `submit` to the form, and sends a made Enter to the field, each on a page of its own that then shows no password field
- **THEN** no question is shown

#### Scenario: Frames

- **WHEN** a page holds a frame of its own origin, and in another run one of another origin, and the person signs in inside the frame
- **THEN** no question is shown

### Requirement: The filled fields tell which password is meant

With one filled password field, its value SHALL be the password. Where fields are marked `new-password`, their value SHALL be the password when they hold the same, and the value of the first field without the mark SHALL be the present password. Without marks, two fields that hold the same SHALL give it as the password, two that differ SHALL give the first as the present password and the second as the password, and three SHALL give the first as the present one and the second as the password when the last two hold the same. In every other case nothing SHALL be taken. A present password that is the password itself SHALL count as none.

#### Scenario: Forms and what is taken

- **WHEN** the filled fields hold, in their order, each row of the first column, where `*` marks a field as `new-password`
- **THEN** the second and the third column are what is taken

| Fields | Password | Present password |
| --- | --- | --- |
| `a` | `a` | none |
| `a`, `a` | `a` | none |
| `a`, `b` | `b` | `a` |
| `a`, `b`, `b` | `b` | `a` |
| `a`, `a`, `a` | `a` | none |
| `a`, `b`, `c` | nothing is taken | |
| `a`, `a`, `a`, `a` | nothing is taken | |
| `b*` | `b` | none |
| `b*`, `b*` | `b` | none |
| `b*`, `b` | `b` | none |
| `a`, `b*`, `b*` | `b` | `a` |
| `b*`, `c*` | nothing is taken | |

#### Scenario: Fields that hold no password

- **WHEN** the person types a six-digit code into a field of the type `password` with `autocomplete="one-time-code"`, a code of a card into one with `cc-csc`, and seven digits into one with `maxlength="7"`, and presses the button of each page
- **THEN** no question is shown

#### Scenario: A password that the page shows

- **WHEN** the person types a password, presses the button of the page that turns the type of the field to `text`, and signs in
- **THEN** the question is shown

### Requirement: The user name is the one beside the password, or the one that the page asked for before

Among the fields of the press, the user name SHALL be the value of the first one with `autocomplete` `username`, also when it is not in sight, and without a value there that of the last text field in sight before the password field that holds one. Without either it SHALL be the last value that a field with `autocomplete` `username` held at a press in the same document. Where none of them holds a value, the login SHALL have no user name.

#### Scenario: Where the user name comes from

- **WHEN** each page of the first column signs in
- **THEN** the question names the second column

| Page | User name |
| --- | --- |
| A form with a name, a mail address and the password | The mail address |
| A form with a field marked `username`, a code of a company and the password | The value of the marked field |
| A form with a mail address, an empty text field and the password | The mail address |
| A page without a form, with a mail address and the password | The mail address |
| The password alone, with a field marked `username` that is not in sight | The value of that field |
| A field marked `username`, which the page takes out at a press on `다음`, and then the password | The user name of the step before |
| The password alone | None: the site stands alone |

### Requirement: The question comes when the page no longer asks for a password

After such a press the question SHALL be shown when for one second no password field was in sight, in the same document or on a page of the same site that the tab loaded.

#### Scenario: A page that follows

- **WHEN** the sign-in leads to a page of the site without a password field
- **THEN** that page shows the question, and not before one second passed

#### Scenario: A page that stays

- **WHEN** after the press the page loads no other page, and takes the form out of the document; and in another run hides it
- **THEN** the question is shown on it, and not before one second passed

#### Scenario: A form that is gone for a moment

- **WHEN** the page takes the form out for half a second after the press, shows it again, and takes it out for good two seconds later
- **THEN** no question is shown while the form stands, and it is shown after the form is gone for good

### Requirement: The question says whose login it is and what a press does

The question to keep a login SHALL say `이 로그인을 금고에 저장할까요?` with the user name and the host of the page of the sign-in, and SHALL have the buttons `이 사이트는 묻지 않기`, `닫기` and `저장`. The question to change one SHALL say `금고에 있는 비밀번호를 이 비밀번호로 바꿀까요?` with the name and the user name of that login, and SHALL have the buttons `닫기` and `바꾸기` alone. It SHALL stand at the top right of the window and SHALL show no password.

#### Scenario: The two questions

- **WHEN** a person signs in as `lee` at `login.example.co.kr`, which leads to a page of `www.example.co.kr`, and in another run as `kim` with a new password, where the vault holds `kim` under the name `쇼핑몰`
- **THEN** the first question says its sentence, `lee` and `login.example.co.kr` with `이 사이트는 묻지 않기`, `닫기` and `저장`, the second one says its sentence, `쇼핑몰` and `kim` with `닫기` and `바꾸기`, each stands at the top right, and neither holds the password

#### Scenario: A question that takes the place of another one

- **WHEN** the page asks to keep `kim` with `two`, another device writes `kim` with `one`, and the person presses `저장`; and in another run the page asks to change `kim` from `one` to `two`, another device deletes that login, and the person presses `바꾸기`
- **THEN** the question whether to change the password of the login of `kim` has the buttons `닫기` and `바꾸기` alone; and the question whether to keep the login has `이 사이트는 묻지 않기`, `닫기` and `저장`

### Requirement: A page that asks for a password again ends the question

After such a press, a page that the tab loads and that shows a password field SHALL end the question, and so SHALL a password field that comes into sight in the same document after the question was shown. While the form of the press still stands, a value that the person types into a field, a press on a link that leads to another page, or a press on a way out SHALL end it.

#### Scenario: A refused sign-in on a new page

- **WHEN** the sign-in leads to the page of the sign-in again, and the person then goes to the first page of the site, which has no password field
- **THEN** neither page shows a question

#### Scenario: A refused sign-in on the same page

- **WHEN** the page keeps its form and shows an error, the person types into the password field, and in another run into the field for the user name, deletes what it holds, and goes to the first page of the site
- **THEN** no question is shown

#### Scenario: Ways out of a refused sign-in

- **WHEN** the page keeps its form in a layer and shows an error, and the person presses its link for a forgotten password, which leads to a page of the site without a password field; and in another run takes the layer away with its button `닫기`
- **THEN** no question is shown

#### Scenario: A form that comes back

- **WHEN** the page takes the form out for two seconds after the press and then shows it again with an error
- **THEN** the question is gone when the form is back, and is not shown on the next page

### Requirement: Only what the vault does not hold is asked

The extension SHALL compare the login with the logins of the page, and the user name without regard to case. Where one of them holds the user name and the password, nothing SHALL be asked. Where none holds the user name, the question SHALL be whether to keep the login. Where one holds the user name with another password, the question SHALL be whether to put the password in place of that one. Where more than one does, nothing SHALL be asked. Where a file of the vault cannot be read, nothing SHALL be asked.

#### Scenario: The vault and the question

- **WHEN** the vault holds `kim` with `one` for the site and `lee` with `one` for another site, and the person signs in as `kim` with `one`; as `KIM` with `one`; as `lee` with `one`; and as `kim` with `two`
- **THEN** the question is none; none; whether to keep the login of `lee`; and whether to change the password of the login of `kim`

#### Scenario: Two logins with one user name

- **WHEN** the vault holds `kim` with `one` and `kim` with `two` for the site, and the person signs in as `kim` with `two` and then with `three`
- **THEN** nothing is asked at either

#### Scenario: A login of a further account

- **WHEN** the file of a further account holds `kim` with `one` for the site and the first file holds none, and the person signs in as `kim` with `two`
- **THEN** the question is whether to change the password of that login

#### Scenario: A file that cannot be read

- **WHEN** the file of a further account cannot be read, and the person signs in as `kim` with `one`
- **THEN** nothing is asked

### Requirement: A present password finds the login where the user name does not

Where no login of the page holds the user name, or the typed login has none, and exactly one login of the page holds the present password, the question SHALL be whether to change the password of that login. Where the typed login has no user name and no login is found so, the question whether to keep it SHALL be asked only when the page has no login.

#### Scenario: A change of the password at the site

- **WHEN** the vault holds for the site `kim` with `one`, `lee` with `four` and `park` with `four`, and for another site `choi` with `five`, and the person changes the password to `two` in a form with three fields and no user name, from `one`; from `four`; and from `five`
- **THEN** the question is whether to change the password of the login of `kim`; none; and none

#### Scenario: A change of the password in a form with a user name

- **WHEN** the vault holds `kim` with `one`, and the person changes the password to `two`, from `five` in a form that names `kim`; from `one` in a form that names `Kim Minji`; and from `five` in a form that names `lee`
- **THEN** the question is whether to change the password of the login of `kim`; the same; and whether to keep the login of `lee`

#### Scenario: A page that shows the password alone

- **WHEN** the vault holds no login for the site, and the person signs in without a user name; and in another run the vault holds `kim` with `one` for it
- **THEN** the question is whether to keep the login; and none

### Requirement: A login that the vault is changing is left alone

A login whose password the vault is changing, or whose password is not settled after a change, SHALL not be asked about.

#### Scenario: A password that the vault changes

- **WHEN** the vault holds `kim` for the site with a password that is being set, and in another run with one that a change left unsettled, and the person signs in as `kim` with a third password
- **THEN** nothing is asked

### Requirement: The question stays with the site for five minutes

The question SHALL be shown again on each page of the same site that the tab loads, until it is answered. It SHALL end five minutes after the press that signed in and at most half a minute later, when the tab loads a page of another site, and when the tab is closed.

#### Scenario: Pages of the site and of another one

- **WHEN** the person signs in at `login.example.co.kr`, and the tab goes to `www.example.co.kr`, to a second page of it, to a page of `other.co.kr`, and back
- **THEN** the two pages of `www.example.co.kr` show the question, and the two after them show none

#### Scenario: A page after the answer

- **WHEN** the person presses `저장`, and in another run `닫기`, and goes to the next page of the site
- **THEN** that page shows no question

#### Scenario: A closed tab

- **WHEN** the person closes the tab while the question stands
- **THEN** no storage of the extension holds the password, and a page of the site in another tab shows no question

#### Scenario: A background script that ended

- **WHEN** the browser ends the background script after the press, and the tab loads the page behind the sign-in after that
- **THEN** the page shows the question within a minute

#### Scenario: Five minutes

- **WHEN** the question is shown four minutes after the press, and is not answered
- **THEN** it is gone five and a half minutes after the press, and the next page of the site shows none

### Requirement: `저장` keeps the login

A press on `저장` SHALL write a login into the first file of the device, at the place of the person alone, with the host of the page of the sign-in as its name, the origin of that page as its address, the user name and the password. The question SHALL then say `저장했어요` and go after four seconds. The press SHALL put the lock off as a fill does.

#### Scenario: A kept login

- **WHEN** a device with the file of a further account signs in at `https://login.example.co.kr/start?from=home` as `kim` with `one`, and the person presses `저장` on the page that follows
- **THEN** the first file holds one login more, with the name `login.example.co.kr`, the address `https://login.example.co.kr`, `kim`, `one` and no company, the other file is as before, the time of the lock starts anew, and the page says `저장했어요` and four seconds later nothing

### Requirement: `바꾸기` puts the typed password in place of the present one

A press on `바꾸기` SHALL write the password into the login that the question names, in the file that holds it, as a save of a new password in the popup does, and SHALL change nothing else of it. A password that another device wrote into that login after the question was shown SHALL be replaced as well. The question SHALL then say `바꿨어요` and go after four seconds. The press SHALL put the lock off as a fill does.

#### Scenario: A changed password

- **WHEN** a login of a further account holds a name, an address, a memo, a company and `one`, the person signs in with `two`, and presses `바꾸기`
- **THEN** the file of that account holds the login with `two` and the time of the change, with everything else as before, the first file is as before, the time of the lock starts anew, and the page says `바꿨어요` and four seconds later nothing

#### Scenario: A password that came from another device

- **WHEN** the page asks to change the password of `kim` from `one` to `two`, and before the press on `바꾸기` another device writes `three` into that login
- **THEN** the login holds `two` after the press

### Requirement: A press writes only what was asked

When the file changed after the question was shown, so that another login or another question would be asked about now, a press SHALL write nothing. Where the vault holds the typed login by then, the question SHALL say `이미 금고에 있어요` and go after four seconds. Where another question would be asked, that one SHALL take its place. In every other case the question SHALL go.

#### Scenario: A press after a change of the file

- **WHEN** each row of the first column stands between the question and the press
- **THEN** the press writes nothing, and the second column follows

| The question, and what happens before the press | What the page shows |
| --- | --- |
| To keep `kim` with `two`; another device writes `kim` with `two` | `이미 금고에 있어요` |
| To keep `kim` with `two`; another device writes `kim` with `one` | The question whether to change the password of the login of `kim` |
| To change `kim` from `one` to `two`; another device deletes that login | The question whether to keep the login of `kim` |
| To keep `kim` with `two`; another device writes `kim` with `one` and `kim` with `three` | Nothing |

### Requirement: A write that fails can be pressed again

When the write fails, the question SHALL say `저장하지 못했어요. 다시 눌러 주세요` and SHALL keep its buttons.

#### Scenario: A host that does not answer

- **WHEN** the host ends before the press on `저장`, and in another run before one on `바꾸기`, and is there again before a second press
- **THEN** the page says after the first press that it was not saved and has the buttons that it had before, and the second press writes

### Requirement: `닫기` ends the question for that login

A press on `닫기` SHALL write nothing, and the extension SHALL not ask about the same user name at the same site again until the browser is closed. For a login without a user name the same SHALL hold for each login without one at that site.

#### Scenario: The next sign-in

- **WHEN** the person presses `닫기`, signs out, and signs in as the same user, as the same user with another password, and as another user
- **THEN** the file is as before, and the page shows no question at the first two sign-ins, and one at the third

#### Scenario: A login without a user name

- **WHEN** the person presses `닫기` at the question for a login without a user name, and signs in there without one again
- **THEN** no question is shown

#### Scenario: A browser that was closed

- **WHEN** the person presses `닫기`, closes the browser, opens it and the vault again, and signs in as the same user
- **THEN** the question is shown

### Requirement: A locked vault keeps nothing of a page

While the vault is locked the background script SHALL keep nothing of what a page hands to it. A lock SHALL end each question and forget each typed login.

#### Scenario: A sign-in with a locked vault

- **WHEN** the vault is locked, the person signs in, and unlocks the vault on the page that follows
- **THEN** no question is shown, and no storage of the extension holds the password

#### Scenario: A lock under the question

- **WHEN** a question stands in each of two tabs and the vault locks
- **THEN** both are gone, no storage of the extension holds the passwords, and no question is shown after the vault is unlocked

### Requirement: A typed login stands in the memory of the browser alone

Between the press and the answer the typed login SHALL stand in the session storage of the extension, which scripts in a page cannot read, and in no other storage. It SHALL be gone from there after the answer and with the end of the question. A login that is not asked about SHALL not be written there. In a private window nothing SHALL be taken. The background script SHALL hand the password to no page.

#### Scenario: The storages

- **WHEN** the person signs in with a password that the vault does not hold, and answers with `저장`; in another run with `닫기`; and in another one the question ends with a page of another site
- **THEN** before that the password stands in the session storage of the extension and not in its local one nor in a storage of the page, and after it in none of them

#### Scenario: Logins that are not asked about

- **WHEN** the person signs in with a login that the vault holds, with one of two that have one user name, and with one for which `닫기` was pressed
- **THEN** the session storage does not hold the password at any moment

#### Scenario: A private window

- **WHEN** a page of a private window hands a typed login over
- **THEN** no question is shown, and the session storage does not hold the password

#### Scenario: What the page is told

- **WHEN** the question is shown on a page, answered with `저장`, and in another run fails
- **THEN** no message of the background script to the page holds the password

### Requirement: The page can neither read the question nor press in it

The question SHALL stand in a closed shadow root. A press SHALL count only when the browser marks it as made by a person, the question stood for half a second at its place in its size, it is not made transparent, and, for a press of the pointer, no element above it at that point takes a press.

#### Scenario: What a script of the page gets

- **WHEN** a script of the page looks for the text of the question in the document and in the `shadowRoot` of its element, and sends a made click and a made Enter to that element
- **THEN** it finds no text, and the file is as before

#### Scenario: A question that the page changes

- **WHEN** the page sets the opacity of its document to 0.1, lays an element over the question, moves the question to the middle of the window, and scales it to a half, each in a run of its own, and the person presses where `저장` is
- **THEN** the file is as before

#### Scenario: A press at the moment of the question

- **WHEN** the person presses at the top right of the page in the moment in which the question comes there, and once more a second later
- **THEN** the first press writes nothing, and the second one does

### Requirement: The question leaves the person where they are

The question SHALL not take the focus when it comes. Its text SHALL be told to a screen reader without a move. The Tab key SHALL come to each of its buttons, and Escape in it SHALL do what `닫기` does.

#### Scenario: A field of the page has the focus

- **WHEN** the page that follows puts the focus into its search field, and the question comes while the person types there
- **THEN** each typed letter stands in the search field, and the tree that a screen reader reads holds the question as a status

#### Scenario: The keyboard

- **WHEN** the person comes to the question with the Tab key and presses Enter on `저장`, in another run on `바꾸기`, in another one on `닫기`, and in the last one Escape
- **THEN** the login is kept, the password is changed, and in the last two the file is as before, the question is gone, and the next sign-in of the same user brings none

### Requirement: `이 사이트는 묻지 않기` ends the questions to keep a login of the site

A press on `이 사이트는 묻지 않기` SHALL write nothing into the vault. From then on the extension SHALL not ask in this browser whether to keep a login of that site, whatever its user name, also after the browser was closed. It SHALL still ask there whether to change the password of a login that the vault holds.

#### Scenario: The next sign-ins

- **WHEN** the person presses `이 사이트는 묻지 않기` at the question for `kim` at `login.example.co.kr`, then signs in at `www.example.co.kr` as `kim`, as `lee` and without a user name, and, after the browser was closed and opened and the vault opened again, as `park`
- **THEN** the file is as before, no page shows a question, and the session storage holds none of the passwords of the later sign-ins at any moment

#### Scenario: A sign-in before the press

- **WHEN** the person signs in as `lee` in another tab of the same site, and presses `이 사이트는 묻지 않기` at the question for `kim` before the page of that tab asks
- **THEN** that tab shows no question

#### Scenario: Another site

- **WHEN** the person pressed `이 사이트는 묻지 않기` at `login.example.co.kr`, and signs in at `other.co.kr`
- **THEN** the question whether to keep the login is shown

#### Scenario: A login of the site that the vault holds

- **WHEN** the vault holds `kim` with `one` for the site, the person pressed `이 사이트는 묻지 않기` at the question for `lee` there, and signs in as `kim` with `two`; and in another run another device deletes the login of `kim` before the person presses `바꾸기`
- **THEN** the question is whether to change the password of the login of `kim`; and after the press on `바꾸기` the question is gone, no other one comes, and the file is as the other device left it

### Requirement: The press says where it is taken back

After the press the question SHALL say `이제 이 사이트에서는 묻지 않아요. 설정에서 바꿀 수 있어요` without a button, and go after four seconds.

#### Scenario: The last words

- **WHEN** the person presses `이 사이트는 묻지 않기`
- **THEN** the page says the sentence and has no button of the question, still says it three seconds later, and shows nothing of it four and a half seconds after the press

### Requirement: The press ends each question to keep a login of that site

The press SHALL end the question to keep a login of the same site in each other tab, and no other question.

#### Scenario: Four tabs

- **WHEN** one tab asks to keep `kim` at `login.example.co.kr`, a second one to keep `lee` at `www.example.co.kr`, a third one to change the password of `park` there, and a fourth one to keep `kim` at `other.co.kr`, and the person presses `이 사이트는 묻지 않기` in the first one
- **THEN** the question of the second tab is gone and its typed password is in no storage, and the third and the fourth tab show their questions as before

### Requirement: The sites that are not asked about stand sealed in this browser

The extension SHALL keep these sites in its local storage, sealed under the key of the vault, and SHALL hand them to no server, to no other device and to no page.

#### Scenario: What the storages show

- **WHEN** the person presses `이 사이트는 묻지 않기` at `login.example.co.kr`
- **THEN** the local storage of the extension is the one that changed for it, no storage of the extension holds `example.co.kr` in clear text, no request to a server came from the press, and no message to a page or to the program of the vault names the site

#### Scenario: Another vault

- **WHEN** the person pressed `이 사이트는 묻지 않기`, another vault takes the place of the present one and is opened, and the person signs in at the site
- **THEN** the question whether to keep the login is shown
