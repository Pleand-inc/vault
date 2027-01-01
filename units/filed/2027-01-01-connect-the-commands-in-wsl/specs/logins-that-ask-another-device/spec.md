## MODIFIED Requirements

### Requirement: The host hands on what an asking says

For `login-ask` with a `page` the host SHALL start its own file with `part login ask`, and hand it the page on its standard input. On Windows it SHALL start the `vault` in WSL with these words in the place of its own file, in the way that `connection-of-the-commands` gives for the acts on a connection. It SHALL send the event `login-waits-for-its-turn` or `login-waits-for-an-approval` when that process says so, and answer when it gave its last line: with `ok` true, `username` and `password`, or with `ok` false and the `error` and the `message` of that line. It SHALL answer `bad-request` when the `page` is missing or no text, and when the process ends with the status 2 and wrote no line to its standard output, as it does for a page that it refuses. When the process cannot be started, or ends in another way without a last line, it SHALL answer with the `error` `failed` and the `message` `계정을 받지 못했어요. 다시 눌러 주세요`.

#### Scenario: An asking that is given

- **WHEN** the host on M gets `login-ask` with the id 7 and the page `https://shop.example.com`, and the person presses `승인` on D2
- **THEN** it started its own file with `part login ask` and no further word, no argument and no variable of that process holds the page, and the question of the approval holds it
- **THEN** it sends the event `login-waits-for-an-approval`, and then an answer that holds the id 7, `ok` true, and the user name and the password of the login, and no other field

#### Scenario: An asking that waits for its turn

- **WHEN** a run on M waits for its approval, the host gets `login-ask`, and the person gives the approval of the run
- **THEN** the host sends the event `login-waits-for-its-turn` before the approval of the run is given, and `login-waits-for-an-approval` after it

#### Scenario: An asking that is refused

- **WHEN** the host gets `login-ask` with the id 7, and the person presses `거절` on D2
- **THEN** its answer holds the id 7, `ok` false, the `error` `device-refused` and the `message` `승인이 거절됐어요`

#### Scenario: Pages that are none

- **WHEN** the host gets `login-ask` without a `page`, with the `page` 7, and with `https://shop.example.com/login`
- **THEN** each is answered with `bad-request`, and the server gets no request

#### Scenario: A process that gives no last line

- **WHEN** the process of an asking is ended by SIGKILL, and in another run the file of `vault` was deleted after the host was started
- **THEN** each time the answer has the `error` `failed` and that `message`

#### Scenario: An asking on Windows

- **WHEN** the program that `vault\vault-in-wsl.json` names says that it waits for an approval and then gives a login, in another run ends with 2 and writes nothing, and in another the file is not there, and each time the host on Windows gets `login-ask` with the id 7 and the page `https://shop.example.com`
- **THEN** the program got the words of the file, `part login ask` and the page on its standard input, and the host gives the event and the login with the id 7 in the first run, `bad-request` in the second and the `error` `failed` in the third
