# runs-that-ask-another-device

## MODIFIED Requirements

### Requirement: A run says that it waits for an approval

After the approval was added the run SHALL write one line to its standard error, `<keys>의 승인을 기다립니다. 금고가 열린 기기에서 10분 안에 승인하세요.`, with the names of the keys of the question, each followed by its environment in parentheses when it has one, and joined by a comma and a space. It SHALL write nothing to its standard output.

#### Scenario: The line of a run that waits

- **WHEN** a run of `first --then second`, and later one of `records --in production`, waits for its approval
- **THEN** the standard error of the first holds `first, second의 승인을 기다립니다. 금고가 열린 기기에서 10분 안에 승인하세요.` once, that of the second begins with `records (production)의 승인을 기다립니다.`, and the standard output of both is empty

#### Scenario: A run of which one key is open

- **WHEN** `first` is open on M, and a run of `first --then second` waits for its approval
- **THEN** its line begins with `second의 승인을 기다립니다.`
