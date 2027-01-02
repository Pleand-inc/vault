## ADDED Requirements

### Requirement: The list says that the site of the page has no login

Where the page can be filled, the popup does not say that the entries of an account are missing, as the spec `accounts-of-a-vault` tells it, no login of the vault is of the host of the page or of a host above it, with whatever scheme and port, the search field is empty or holds spaces alone, and no entries are chosen for another device, the list SHALL show the title `이 사이트` and under it the sentence `이 사이트의 로그인이 아직 없어요`, and under those the other entries with the title `다른 항목`. A key of a service is no login, whatever address it has. That group SHALL hold no button. Where no entries of an account are missing, a vault without an entry SHALL show that title and that sentence on a page that can be filled, whatever the search field holds, and not `저장된 항목이 없어요`. In each other case the list SHALL not show that sentence, and where no row fills the page and the search field is empty, its rows SHALL stand under the title `전체`.

#### Scenario: A site without a login

- **WHEN** the popup opens on `https://other.example/login`; and in another run with a vault that also holds the key S of a service with the address `https://other.example`
- **THEN** the list shows, from the top, the title `이 사이트`, the sentence `이 사이트의 로그인이 아직 없어요`, the title `다른 항목`, and the rows of L and of K, and in the other run of S too, it shows no title `전체`, and no button stands between the two titles

#### Scenario: A login of a host beside the page or below it

- **GIVEN** the vault also holds the login P of `https://login.other.example`
- **WHEN** the popup opens on `https://mail.other.example/`; and in another run on `https://other.example/`
- **THEN** in both runs the list shows the sentence `이 사이트의 로그인이 아직 없어요` under the title `이 사이트`, and the row of P under the title `다른 항목`

#### Scenario: A vault without an entry

- **WHEN** the vault holds no entry, and the popup opens on `https://other.example/login`, and the person then types `min` into the search field; in another run the popup opens on the settings page of the browser; and in another one on `https://other.example/login` on a device with a further account whose file does not open
- **THEN** before and after the typing the list shows the title `이 사이트` and the sentence `이 사이트의 로그인이 아직 없어요`, neither `저장된 항목이 없어요` nor a title `다른 항목`, and no button under the title; and in the other two runs it shows `저장된 항목이 없어요` and not that sentence

#### Scenario: Where the sentence does not stand

- **WHEN** the popup opens on `https://shop.example/login`; in other runs on `http://plain.example/`, on the settings page of the browser, on `https://shop.example:8443/login`, a page of the host of L with another port, on `https://mail.shop.example:8443/`, a page of a host below that of L with another port, on `https://other.example/login` with a vault that also holds a login of `http://other.example`, and on `https://other.example/login` on a device with a further account whose file does not open, and on one whose file the host names in `unread`; and in two more runs on `https://other.example/login`, where the person types `min` into the search field, or presses `보내기`
- **THEN** in each run the list shows no sentence `이 사이트의 로그인이 아직 없어요`; and in each but the first and the one with `min`, its rows stand under the title `전체`, and it shows no title `이 사이트`

#### Scenario: The search field is emptied again

- **WHEN** the popup is open on `https://other.example/login`, and the person types `min` into the search field and then takes the text out; and in another run types two spaces into it
- **THEN** the list shows the sentence again; and in the other run it shows the sentence, and the title `다른 항목` over the rows of L and of K

#### Scenario: A login is added

- **WHEN** the popup is open on `https://other.example/login`, and the person presses `+ 추가`, writes a user name and a password, and presses `저장`
- **THEN** the list shows the new login under `이 사이트` with `채우기`, and not the sentence

### Requirement: The list says how a login of the site gets in

Under the sentence `이 사이트의 로그인이 아직 없어요`, and nowhere else, the list SHALL show `다음에 로그인할 때 저장할지 물어요. + 추가로 직접 넣을 수도 있어요`. Where the extension does not ask about a sign-in at the page because the person chose `이 사이트는 묻지 않기` for its site, as the spec `logins-typed-at-a-site` tells a site, the list SHALL show `이 사이트에서는 저장할지 묻지 않아요. 설정에서 바꿀 수 있어요` in its place, and nowhere else. In a private window, where the extension takes no typed login, the list SHALL show `시크릿 창에서는 저장할지 묻지 않아요. + 추가로 직접 넣을 수 있어요` in the place of both, whatever the person chose for the site, and nowhere else.

#### Scenario: A site that is asked about

- **WHEN** the popup opens on `https://other.example/login`; in another run with a vault that holds no entry; and in another one after the person chose `이 사이트는 묻지 않기` at `https://www.other.co.kr`
- **THEN** in each run the list shows `다음에 로그인할 때 저장할지 물어요. + 추가로 직접 넣을 수도 있어요` under `이 사이트의 로그인이 아직 없어요`

#### Scenario: A site that is not asked about

- **WHEN** the person chose `이 사이트는 묻지 않기` at `https://www.other.co.kr`, and the popup opens on `https://www.other.co.kr/login`; and in another run on `https://login.other.co.kr/`
- **THEN** in both runs the list shows `이 사이트에서는 저장할지 묻지 않아요. 설정에서 바꿀 수 있어요` under `이 사이트의 로그인이 아직 없어요`, not `다음에 로그인할 때 저장할지 물어요. + 추가로 직접 넣을 수도 있어요`, and no button under the title `이 사이트`

#### Scenario: A private window

- **WHEN** the popup opens on `https://other.example/login` in a private window; and in another run on `https://www.other.co.kr/login` in a private window, after the person chose `이 사이트는 묻지 않기` at `https://www.other.co.kr`
- **THEN** in both runs the list shows `시크릿 창에서는 저장할지 묻지 않아요. + 추가로 직접 넣을 수 있어요` under `이 사이트의 로그인이 아직 없어요`, and neither of the other two sentences

#### Scenario: Without the first sentence

- **WHEN** the person chose `이 사이트는 묻지 않기` at `https://shop.example`, and the popup opens on `https://shop.example/login`; in other runs, without that choice, on `https://shop.example/login`, on `https://shop.example:8443/login`, on the settings page of the browser with a vault without an entry, and on `https://other.example/login`, where the person types `min` into the search field, or presses `보내기`
- **THEN** in each run, and on `https://shop.example/login` in a private window, the list shows none of `다음에 로그인할 때 저장할지 물어요. + 추가로 직접 넣을 수도 있어요`, `이 사이트에서는 저장할지 묻지 않아요. 설정에서 바꿀 수 있어요` and `시크릿 창에서는 저장할지 묻지 않아요. + 추가로 직접 넣을 수 있어요`

### Requirement: Rows that a search left have a title that says so

While the search field holds a text, which spaces alone are not, and none of the rows that it left fills the page, those rows SHALL stand under the title `검색 결과`, on a page that cannot be filled and while entries are chosen for another device too. Where one of them fills the page, the titles SHALL be `이 사이트` and `다른 항목`, as without a text. Where the text left no row of a vault that holds an entry, the list SHALL show `검색 결과가 없어요` and no title.

#### Scenario: A search that leaves no row that fills the page

- **WHEN** the popup is open on `https://other.example/login`, and the person types `min` into the search field; in another run on the settings page of the browser; and in a third run on `https://other.example/login` after a press on `보내기`
- **THEN** in each run the row of L stands under the title `검색 결과`, and the list shows no title `전체` and no title `다른 항목`

#### Scenario: A search that leaves a row that fills the page

- **WHEN** the popup is open on `https://shop.example/login`, the name of K holds the letters `sh`, and the person types `sh` into the search field; and in another run the whole name of K
- **THEN** the row of L stands under the title `이 사이트` and the row of K under the title `다른 항목`; and in the other run the row of K stands under the title `검색 결과`

#### Scenario: A search that leaves no row

- **WHEN** the popup is open on `https://other.example/login`, and the person types a text that no entry holds
- **THEN** the list shows `검색 결과가 없어요`, and no title
