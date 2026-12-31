## MODIFIED Requirements

### Requirement: `vault otp` refuses words that no act takes

`vault otp` ends with 64, starts nothing, writes nothing on the standard output and writes the three forms `vault otp enroll`, `vault otp open <6자리 코드>` and `vault otp forget` on the standard error when the word after `otp` is none of `enroll`, `open` and `forget`, when `open` is not followed by one word of six digits and nothing else, and when a word or an option follows `enroll` or `forget`. `--help` and `-h` are no such option, and `help` as the word after `otp` is no such word: the spec `commands-of-the-vault` gives what they print.

#### Scenario: An act that the group does not have

- **WHEN** `vault otp show` is run
- **THEN** it ends with 64, the standard error holds the three forms, the standard output holds nothing, and `sudo` is not started

#### Scenario: A code of another form

- **WHEN** `vault otp open`, `vault otp open 12345`, `vault otp open 12345a` and `vault otp open 123456 7` are run
- **THEN** each ends with 64, its message holds the three forms, and `sudo` is not started

#### Scenario: A word or an option after `enroll` or `forget`

- **WHEN** `vault otp enroll /Volumes/safe/vault.json`, `vault otp enroll --yes`, `vault otp forget now` and `vault otp forget --yes` are run in a terminal
- **THEN** each ends with 64, its message holds the three forms, and `sudo` is not started

#### Scenario: The word `help` after an act

- **WHEN** `vault otp enroll help`, `vault otp open help` and `vault otp forget help` are run
- **THEN** each ends with 64, its message holds the three forms, and `sudo` is not started

