## ADDED Requirements

### Requirement: The card that restores a backup stands inside a narrow window

In a window 320 CSS pixels wide the field of the file in the card `백업에서 복원` SHALL stand inside the card, and the page SHALL not scroll sideways for that card, before a file is chosen and after one is, whatever the length of its name.

#### Scenario: The states that show the card

- **WHEN** the page is opened without a vault, with a locked one and with an open one that has no site and no paired device to list, in a window 320 CSS pixels wide
- **THEN** each time the page shows the card, the field of the file begins and ends between the two sides of the card, and the page does not scroll sideways

#### Scenario: A file with a long name

- **WHEN** a file whose name has 107 characters without a space is chosen in that card, in such a window and in each of those states
- **THEN** the field begins and ends between the two sides of the card, and the page does not scroll sideways
