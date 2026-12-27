# logins-that-ask-another-device

## MODIFIED Requirements

### Requirement: The box says what an asking waits for

From the press until the asking ends, but for the time in which a page loads in the tab, the box SHALL stand with one of these texts and the button `취소`, and a screen reader SHALL be told each text as it changes:

| While | Text |
| --- | --- |
| no event came yet | `계정을 가져오고 있어요` |
| the last event was `login-waits-for-its-turn` | `이 Mac의 다른 요청이 승인을 기다리고 있어요. 그 요청이 끝나면 이어서 청할게요` |
| the last event was `login-waits-for-an-approval` | `승인을 기다리고 있어요. 금고가 열린 기기에서 10분 안에 승인해 주세요` |

#### Scenario: The texts of one asking

- **WHEN** a run on M waits for its approval, the person presses the icon, the host sends nothing for 2 seconds and then that the asking waits for its turn, and the person gives the approval of the run on D2
- **THEN** the box shows the three texts one after another in the order of the table, each with `취소`

#### Scenario: A screen reader

- **WHEN** the text of the box changes while an asking waits
- **THEN** the element of the text has the role `status`, and the focus stays where it was
