# Design

## Context

The parts that the extension draws inside a page were read on 2027-01-02 in their sources.

| The part | Where its colors are written |
| --- | --- |
| The icon in a field | `extension/content/inline.ts`, `makeIcon` |
| The menu of the logins | `extension/content/inline.ts`, `openMenu` |
| The box with a sentence and one button | `extension/content/inline.ts`, `makeBox` |
| The question about a typed login | `extension/src/question-in-a-page.ts`, `styles` |

The menu, the box and the question write the values of the light look of `extension/src/ui.css` as fixed colors, and one value that `ui.css` does not hold: `#f4f4f8` for the row of the login that stands in the fields. None of them reads `prefers-color-scheme`. The popup and the page of the settings follow it, by the variables of `ui.css`.

In the menu, the rule of the row of the login that stands in the fields comes after the rule of a row under the pointer or with the focus and weighs the same, and a row has no outline. So that row shows neither the pointer nor the focus.

Each part lives in a closed shadow root inside the page of a site. A page cannot read a file of the extension that the manifest does not open to it, so a part cannot link `ui.css`. A custom property of the page is inherited into a shadow root, and a rule of the page that names the element of a part wins over a rule of the shadow root for that element.

The contrast of the pairs that the three parts put together, by the formula of WCAG 2.2 and with the values of `ui.css`:

| Pair | Light | Dark |
| --- | --- | --- |
| `--text` on `--surface` | 17.82 | 14.56 |
| `--muted` on `--surface` | 5.54 | 6.20 |
| `--accent` on `--surface` | 6.29 | 5.71 |
| `--text` on `--accent-soft` | 15.73 | 12.49 |
| `--muted` on `--accent-soft` | 4.89 | 5.31 |
| `--accent` on `--accent-soft` | 5.55 | 4.90 |
| `--text` on `--surface-2` | 15.68 | 13.08 |
| `--muted` on `--surface-2` | 4.87 | 5.57 |
| `--accent` on `--surface-2` | 5.54 | 5.13 |
| `--accent-text` on `--accent` | 6.29 | 6.28 |
| `--accent-text` on `--accent-hover` | 7.90 | 8.01 |

## Goals / Non-Goals

- A person whose device asks for the dark look sees the menu, the box and the question in the dark look, as they see the popup.
- One place holds the colors of the three parts, and a test fails when they leave those of the popup.
- A person who moves through the menu with the keyboard sees where the focus is on every row.
- Not a goal: a change of what a part says, of its place, of its size or of what a press does.
- Not a goal: the icon in a field, and the frame of a passkey, which is a page of the extension and reads `ui.css`.

## Design levels

- Screen. Nothing that a person decides or does in a part changes.
- Web. The color mode is a setting of the user that the maker does not decide, and the three parts follow it. Each text has a contrast of 4.5 to 1 or more against its background, as the table above gives it. The focus of the keyboard is visible on every row of the menu. The styles under the pointer stay outside `@media (hover: hover)`, as they are written today: this change moves no rule.
- Content. No word changes.
- Code. One module holds the text of the variables for both looks, and each part puts it before its own rules, which name colors by variable.
- Layout, Architecture and API. No place, no message and no stored value changes.

## Decisions

### The menu, the box and the question follow the device, and not the page

- Reason: the three are surfaces of the vault that float over a page, as the menus that a browser draws over a field are, and those follow the device. The popup follows the device too, so the product has one look at a time.
- Dropped: the look of the page, read from its background or from its `color-scheme`. A page that states no scheme has to be guessed from a computed background, which is transparent on many elements, and a part then changes its look between two pages of one site.
- Cost: on a device that asks for the light look, a dark site gets light parts, as today.
- No sentence tells a person that the look changed. The line `vault` at the top of each part stays, and the parts take the look that the popup already has on that device.

### The icon keeps its colors

The icon stands in a field of the page, and what is beside it is the background of that field, which the device does not set.

- Reason: a look before the build computed the icon in the accent color of the dark look on a white field at 3.00 to 1, where it is 6.29 today, and the icon of a locked vault in the quiet color of the dark look at 2.76, where it is 3.36 today.
- Dropped: the icon in the accent color of the look of the device, and the icon of a locked vault in `--muted`.
- Cost: `#8b8b99` and the two colors of the icon stay written in the icon. The icon on a dark field, at 2.72 to 1, is the finding `The icon is seen in a field that the page draws dark`.

### The colors are the variables of the popup, set inside the shadow root

A module of `extension/src` holds the text of a style that gives the variables that the parts use their values, once for the light look and once under `@media (prefers-color-scheme: dark)`. The rule sets them on the element of the part inside the shadow root, such as `.menu`, and not on the host. The styles of the three parts name colors by those variables alone, but for the shadow.

- Reason: a shadow root inside a page cannot link `ui.css`, and a color written in each part is what left the parts behind.
- Reason for the element inside: a rule of the page cannot name an element inside a closed shadow root, and a value that is set on that element wins over a value that it inherits. A page that sets `--surface` on every element, also with `!important`, changes the host and not the part.
- A browser test reads the variables of the popup in both looks and compares the colors of the parts with them, so a value that is changed in `ui.css` alone fails the test.
- Dropped: `ui.css` opened to pages through `web_accessible_resources`. A page can then ask for the file, which tells it that the extension is installed.

### The row of the login that stands in the fields takes `--surface-2`

- `#f0f0f5` stands in place of `#f4f4f8` in the light look.
- Reason: a value outside `ui.css` needs a dark value of its own and a place that keeps it.

### The pointer and the focus win over the row of the login that stands in the fields

A row of the menu under the pointer or with the focus of the keyboard has the background `--accent-soft`, also the row of the login that stands in the fields. That row keeps its mark `✓ 현재`.

- Reason: a person who moves through the menu with the arrow keys otherwise loses the focus on that row, and a person with a pointer does not see which row a press takes.
- Nothing written spoke of it. It was settled without a question to a person.
- Cost: while the pointer or the focus is on that row, the mark alone says that its login stands in the fields.

### The shadow of a part stays as it is

- Reason: the proposal keeps every other color of the light look, and the shadow of the popup, `--shadow`, is made for a card on a page and not for a part that floats.
- Cost: on a page that is nearly black, a part in the dark look is told from the page by its border, at 1.42 to 1, and by its surface, at 1.10 to 1. A part in the light look on a white page is told by its border at 1.29 to 1 and by its shadow.

### A change of the look moves no focus

The look changes by a rule of the style alone, and no part is drawn anew for it.

- Reason: a person who chose a row or a button with the keyboard presses Enter next, and that press has to reach what they chose.
- Nothing written spoke of it. It was settled without a question to a person.

## Risks / Trade-offs

- Chrome on Windows was not looked at.
- A page that a site draws dark on a device that asks for the light look keeps light parts.
- Whether Chrome gives `prefers-color-scheme` the setting of the device or a setting of its own is Chrome's, and the parts and the popup follow the same answer.

## Scenario review

3 requirements with 8 scenarios were searched. The run returned 17 clauses, 4 clauses that the scenarios showed in part, and 2 behaviors.

After a look before the build took the icon out of the change, the requirements "The parts over a page take the look that the device asks for" and "The icon in a field has one look" were searched, with 3 scenarios. The run returned 5 clauses, 4 clauses that the scenarios showed in part, and 2 behaviors.

After the build, the sentence of the requirement "A page does not change the colors of a part" was narrowed, because the run that built the unit read "nor a style of a page" as wider than the three things that the tests show, and a filter of a page was neither handled nor tried. That requirement was searched, with 2 scenarios. The run returned 1 clause, which the scenarios showed in part, and 1 behavior.

Ended: 2027-01-01T15:32:22Z

Ended: 2027-01-01T16:03:59Z

Cut:

- Requirement "Each thing of a part has the color of its role": the clause "and no color that is not a color of the popup but for the shadow of a part" was taken out. Reason: it stated a second behavior, a ban on every other color, which no scenario of the table shows.
- Requirement "Each thing of a part has the color of its role": the scenario "The things under the pointer and with the focus" was split into "The things under the pointer" and "The things with the focus of the keyboard". Reason: the table treats the pointer and the focus in rows of their own.
- Requirement "Each thing of a part has the color of its role": the scenario "The icon by what a press on it does" was written, and the icon was taken out of "The things at rest in both looks". Reason: the two rows of the icon list four conditions and treat them in two ways, and the scenario named two of the four.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The colors of the page do not change a part: no scenario named a page that sets a custom property with the name of a variable of the popup | | The requirement "A page does not change the colors of a part", with the scenario "A page that sets the variables of the popup" |
| An open part takes the other look: the scenario named the menu alone, one direction alone, and the background alone | | "The device changes its look while a part is open" names the three parts, both changes, and the background, the border, the texts and the thing with the focus |
| `저장` and `바꾸기` under the pointer: no scenario named `바꾸기`, nor the color of the text | | "The things under the pointer" |
| The ring of the focus: of the buttons of the question, `닫기` alone was named | | "The things with the focus of the keyboard" names the four buttons |
| The row of the login that stands in the fields shows neither the pointer nor the focus. Two rows of the table gave that row two backgrounds, and nothing written chose. Settled without a question to a person: the pointer and the focus win | | The second sentence of "Each thing of a part has the color of its role", and the scenario "The row of the login that stands in the fields, under the pointer and with the focus" |
| A part takes the shadow `--shadow` of the popup | The proposal: "Every other color of the light look, and the shadow of each part, stays as it is" | The row of the shadow in the table, and the AND of "The things at rest in both looks" |
| The colors of each look: the scenario named the background, the border and one text | | "The light look and the dark look" names each thing of the table at rest |
| The focus of the keyboard leaves its row or button when the look changes. Nothing written spoke of it. Settled without a question to a person: the focus stays | | "and the focus of the keyboard SHALL stay on the thing of the part that it was on", and the AND of "The device changes its look while a part is open" |
| The icon of a login that is asked of another device takes another color, the same in both looks | The proposal: "The icon in a field keeps its colors in both looks" | The sentence of "The icon in a field has one look" names the colors, and its scenario the three icons and the ring |
| A page does not change the colors of a part: the scenarios named a black background alone of the colors of a page, the color scheme `dark` alone, six of the nine variables on every element alone, and the background and one text of a part alone | | "A page of the other look" names a text color on every element, both color schemes and each thing at rest; "A page that sets the variables of the popup" names the nine variables, every element and the element that carries the part |
| A page gives every element a background or a border with `!important`, and the element that carries a part takes it, so that the color shows around the part. Nothing written spoke of it. Settled without a question to a person: it is not of this unit, whose requirement holds the colors that a part sets | | The finding `A page does not color the area around a part` |

Asked:

- none

Dropped:

- none

Not searched: the scenarios "A page of the other look" and "A page that sets the variables of the popup" as they stand now, the requirement "A text of a part is read against what it stands on", the second sentence of "Each thing of a part has the color of its role" with its scenario, and each sentence and scenario that the table above names.

## Use as the user

### Before the build

The run was handed the users as the README gives them, a person who keeps passwords in the vault and fills sign-in forms with the extension, the text of What Changes as it stood then, with the icon among the parts that follow the device, and the values of the colors of the popup. Who the person is, how often they sign in and what they use today is not recorded, and the brief said so. Nothing was seen: each thing is a reading of that text.

| What the run returned | What was done |
| --- | --- |
| On a device that asks for the dark look, the icon on a white field goes from 6.29 to 1 to 3.00, and the icon of a locked vault from 3.36 to 2.76. On a dark field in the light look the icon of a locked vault goes from 5.10 to 3.09 | The icon was taken out of the change and keeps its colors. The finding `The icon is seen in a field that the page draws dark` holds the icon on a dark field as it is today |
| One color stands for a locked vault and for a login that is asked of another device, and it differs from the accent mostly by its hue | Not of what this unit changes. The finding `The icon tells a locked vault from a login that is asked of another device` |
| The text does not say whether a person is told that the parts are dark now | Left: no sentence is added. The decision "The menu, the box and the question follow the device, and not the page" gives the reason |
| The text does not say what a tab shows that was open before the update | Not of what this unit changes. The finding `A tab that was open before an update draws the parts of the new version` |
| "The device" may be the computer or the setting of Chrome | The proposal says "the look that the popup has" and "the setting that the popup follows", and the Risks say whose answer it is |
| The row of the login that stands in the fields differs from the menu by 1.14 to 1, and whether a mark says it too was unsaid | The mark `✓ 현재` stands in that row today and stays. The proposal names it now |
| That row under the pointer: the two backgrounds have nearly the same lightness, and which one shows was unsaid | The decision "The pointer and the focus win over the row of the login that stands in the fields" |
| A part that is open while the device changes its look was unsaid | The proposal and the first requirement say that it takes the other look |
| A part in the dark look over a page that is nearly black differs from it by 1.10 to 1, and its border by 1.42 | Left as it is. The decision "The shadow of a part stays as it is" gives the figures beside those of the light look on a white page |

What the run could not try: every act, as there is no product before the build; a comparison with the tools of today, and how often a thing would be met, which are not recorded.

### After the build

The run used a copy of the built extension in a folder of its own, in a headless Chrome for Testing that was joined to a copy of the program of the vault, on pages of its own on `localhost`. It set the look of the device for a page, and not in the settings of the computer. What the person uses for the same today is not recorded, and the brief said so. It made a vault, signed up and signed in several times in each look, and answered the question of a typed login each way.

It saw the menu in the dark look on a light page and on a dark page, and in the light look, and an open menu that changed with the device; the box in both looks; the question that keeps and the question that changes in both looks; and the sentences after an answer in the dark look. It judged them by eye from its pictures and measured no color. It met no place that the dark or the light look causes.

| What the run returned | What was done |
| --- | --- |
| With three logins in the menu and the pointer over the third row, the first row, which has the focus, and the third are lit alike, and Enter fills the first | Not mended in this unit. The table gives the pointer and the focus one background, as the rule of the rows did before the unit, and the unit made it hold for the row of the login in the fields too. Which row Enter takes is a behavior of the menu and not a color. The finding `The menu of a field lights one row, and Enter takes that row`, and the pull request names it as a limit |
| The box of a made password lies over the button that sends the form | Not of what this unit changes. The finding `The box of a made password covers no button of the form` |
| At a site with one login, a press of the icon at a form for a new login puts the login of the vault over a typed user name, without a menu | Not of what this unit changes. The finding `A press of the icon at a form for a new login leaves a typed user name as it is` |
| A form for a new login on a new port of `localhost` has no icon while the vault holds logins of other ports | Not of what this unit changes. The finding `A form for a new login has its icons at a site of which the vault holds logins` |
| After an unlock that a press of the gray icon asked for, the fields are empty and the icons stay gray | Not of what this unit changes. The finding `An unlock that a press of the icon asked for goes on to what the press was for` |
| A sign-in by hand while the vault is locked shows no question and no sign | Not of what this unit changes. The finding `A sign-in while the vault is locked says that nothing was kept` |
| The text of the extension for its user does not say that the parts follow the look of the device | Left. The line of the README on the module is in its part for those who change the extension |

A mend of what a user meets that no run looked at: after the run that built the unit returned, the browser test of a page of the other look and of a page that sets the variables was widened, and no color of a part was changed. The parts that the run looked at are the built ones.

Parts of what the unit changes that got no look after the build:

- The sentences after an answer in the light look, which the run saw in the dark look alone. The test of the things at rest reads the colors of each part in both looks.
- The box that waits for another device, with its `취소`, and the box of a save that failed: the run had no account of a company and no second device, and found no way to make a save fail as a user. Both boxes take their colors from the one rule of the box.
- A page that sets the variables of the popup, and a page of the other look with a color on every element: the run used plain pages of its own. The browser test builds both.
- A change of the look in the settings of the computer, and Chrome on Windows.

What the run could not try: the popup as the toolbar opens it, a site over https, and an update from the version before.

Ended: 2027-01-01T16:12:40Z
