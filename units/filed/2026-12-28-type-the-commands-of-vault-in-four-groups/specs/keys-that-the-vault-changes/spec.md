## MODIFIED Requirements

### Requirement: Each program that writes the file keeps the fields of a change of a key

The vault program and the extension SHALL leave each of the five fields of a key as it was, with a field inside it that they do not know, when they write the file for another reason than those that this spec gives.

#### Scenario: Writes for another entry

- **WHEN** the file holds K with each of the five fields, one with a further field inside it, `vault add` adds an entry, `vault rm` takes another one out, `vault master change` is run, another entry is saved in the popup, a match takes an entry in, and K itself gets another note in the popup and is moved to a company
- **THEN** K holds the five fields with their values, and in the company too
