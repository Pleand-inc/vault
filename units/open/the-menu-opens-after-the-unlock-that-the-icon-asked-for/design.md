# Design

## Context

The three places were read on 2027-01-02, at the commit `60454cc`.

- `onIconClick` of `extension/content/inline.ts` reads the state of the vault anew at each press. With a locked vault it sends `inline-unlock` and ends. With an open vault it opens the menu of the field where the field is offered a new password, fills where one login is chosen for the page, opens the menu where the site has several logins and none is chosen, and looks at the fields again where the site has no login, which takes the icons away.
- `inline-unlock` of `extension/src/background.ts` calls `chrome.action.openPopup()` and does nothing else.
- The popup reads the active tab when it opens. After the master password it keeps the key of the vault for the session and shows its list. It tells the page nothing.

The page reads the state of the vault again when its window takes the focus, when its tab is shown again, and at a press of the icon, and keeps it for five seconds otherwise. The script of the icon runs in the top frame of a page alone (`all_frames` is false in `extension/manifest.json`).

A value in a variable of the background script is lost when Chrome stops that script, which `docs/platform-facts.md` saw 31 seconds after its last port was gone.

The finding `An unlock that a press of the icon asked for goes on to what the press was for` of `findings/icon-in-a-field/` holds two sightings of a look at the built extension. In both the run pressed the gray icon a second time after the unlock, and the menu opened.

## Goals / Non-Goals

- A person who pressed the icon with a locked vault has, after the master password, what a press of the icon gives with an open vault, without a second press.
- Not a goal: a change of what a press of the icon does with an open vault.
- Not a goal: going on after the passkey or after an unlock on the settings page.
- Not a goal: that the icon of a page changes its color while a popup stands over that page.
- Not a goal: a word of the icon, of the menu or of the popup.

## Design levels

- Screen. The state after the unlock and the act that is offered match: the person asked for a login in a field, and has it or the menu that chooses it. The return key that sends the master password goes to the popup alone, and the next key goes to one target, the menu where one opened. The popup closes and the menu is a layer over the page, so nothing of the page moves.
- Web. The focus of the keyboard is in the menu after it opened, as after a press. Nothing is told to a screen reader that a press with an open vault does not tell.
- Content. No word changes.
- Layout. Nothing changes.
- Architecture. Three scripts take part, and each owns one thing: the background script keeps which tab asked for the unlock, the popup knows that the vault was opened in it, and the page knows its field and what a press does there. A part that does not answer leaves the popup with its list, which is what happens today.
- Code. Going on calls what a press calls, so a later change of what a press does changes both.
- API. No call over HTTP changes.

## Decisions

### The unlock goes on to what the press was for

After the master password opens the vault in the popup that a press of the icon opened, the page does what a press of that icon does with an open vault.

- Reason: the person pressed the icon of a field to have a login there. The unlock is a step that the vault puts in the way, and not what the person came for. It stands in the way at the first sign-in after each start of the browser.
- Dropped: leave it as it is. The popup shows the logins of the site first, each with `채우기`, so one press is left after the master password. The finding stands, and the person chooses a login in the popup though the press was in a field.
- Dropped: tell the page that the vault is open, so that the icon takes its color at once, and stop there. The popup still covers the page, and a second press is still needed.
- What other tools do, as remembered and read on no page: 1Password and Bitwarden show their menu in the field after an unlock that the field asked for.
- Cost: with one login the form is filled without a press after the master password. A press of the icon with an open vault fills in the same way, and the logins that are offered are those of the address of the tab, which the background script reads from the sender of the page's message (`sender.url` in `extension/src/background.ts`).

### Only the popup that the press opened goes on

At `inline-unlock` the background script keeps the tab of the page that sent it, in the session storage of the extension. A popup takes that value away when it opens, and goes on after the master password only when the value names the tab that is active in its window.

- Reason: a popup that the person opened from the toolbar was opened for the vault, and not for a field. A value that stayed after a popup was closed would fill a page at a later unlock that no press in that page asked for.
- The page keeps the field whose icon was pressed. A page that was loaded again while the popup was open holds no such field and does nothing.
- Dropped: keep the tab in a variable of the background script. Chrome stops that script while a person types a long master password, and the press would go on to nothing.
- Dropped: let the page alone remember that it asked. A popup from the toolbar would then go on in a page whose icon was pressed some minutes before.
- The value holds a tab and nothing of a login or of an address. No web page and no script in a page reads the session storage, as `docs/platform-facts.md` says of its access level.

### The page says whether it goes on, and the popup stays where it does not

The popup asks the page to go on and waits for its answer. It closes when the page answers that it filled or opened a menu, and shows its list otherwise, also when no page answers.

- Reason: a popup that closed over a page where nothing happened would leave the person without a sign of the unlock. The list of the popup is where a site without a login is told.
- The popup shows its list only when it stays open, so the list is not seen for a moment before the popup closes.
- A page whose script is older than this change, in a tab that was open before the extension was updated, does not answer, and the popup shows its list.

### The passkey and the settings page go on to nothing

A vault that is opened with the passkey, with the recovery key or with the master password on the settings page leaves each page as it is.

- Reason: each of them is done in a tab of its own, so the tab of the field is no longer the one in front. A form that is filled in a tab that the person does not see is not what a press does. Going on from there needs the settings page to bring the person back to the tab of the field, which is a change of that page.
- Cost: a person who opens the vault with the passkey presses the icon a second time, as today, and a vault without a master password has nothing of this change. The icon has its title of an open vault when the person comes back to the tab.
- Settled without a question to a person: the look before the build returned that a person expects the same after the passkey, and nothing written speaks of it. The finding `An unlock with the passkey that a press of the icon asked for goes on to what the press was for` holds it.

### The popup that opens after an asking ended goes on too

On a computer with connected commands a press of the icon asks another device, and where that asking ends so that the extension opens the popup, the master password in that popup has the page go on in the same way. The box goes when the page went on.

- Reason: the box says there `금고를 잠금 해제해 채워 주세요`, and the spec `logins-that-ask-another-device` opens that popup "as at a press of the icon of a locked vault without connected commands". A popup that filled after one press and not after the other would not be told apart by the person.
- The background script keeps the tab in both places that open the popup for a press.
- Settled without a question to a person: the search of the scenarios returned it as a behavior that nothing written allows or forbids.

### A popup with a message stays open

Where the list of the popup has a message above it when the page went on, the popup shows its list with that message and does not close. The places of such a message are those above the list: the cards of the approvals, that the settings of the key check changed, that an account does not open, and that a moved entry is left.

- Reason: a person who opens the vault by the icon each day would not meet what the popup alone tells.
- A message that comes later, such as a card that the server tells after the popup asked it, is not waited for. A waiting approval has the number on the icon of the toolbar, and the band of a new version stands above each screen of the popup, the one with the master password among them (`extension/popup/popup.html`).
- Dropped: close each time, and leave those messages to the next time the popup is opened. A vault with an account that does not open would then fill from the accounts that open, and say nothing.
- Dropped: never close, and leave the popup over the filled form. The person then closes a popup each day that has nothing to say.
- Settled without a question to a person: the look before the build returned it, and nothing written speaks of it.

### The popup from the toolbar and the title of the icon stay as they are

A popup that the person opened from the toolbar shows its list after the master password, and the icon of a locked vault keeps the title `vault: 눌러서 잠금 해제`.

- Reason: a popup from the toolbar was opened for the vault and not for a field, and its list with `채우기` is the way to fill from it. The title is the sentence of the requirement `The icon of a locked vault offers a login of another device on a Mac with connected commands` of the spec `logins-that-ask-another-device`, and it says the step that the press takes first.
- Cost: the two popups look alike and do two things after the master password.
- Settled without a question to a person: the look before the build returned both, and nothing written speaks of the first.

## Risks / Trade-offs

- The menu opens while the popup still has the focus of the window, and the page takes it back when the popup closes. The build has to open the menu so that it holds the focus of the keyboard then, and the scenario `Several logins of the site` fails where it does not.
- A person who opened the popup by the icon to reach another entry finds it closed after the master password, at a site with a login, and opens it again from the toolbar.

## Scenario review

One run searched 1 requirement with 5 scenarios: 9 clauses, 1 shown in part, and 2 behaviors, with a third that it named beside its limit of two.

Ended: 2027-01-02T00:00:19Z

Cut:

- Requirement "An unlock that a press of the icon asked for goes on to what the press was for" was written with five scenarios, one for each alternative: the press fills, it opens the menu of the logins, it opens the menu that offers a new password, it has nothing to go on to, and the vault is opened elsewhere. Nothing was split and nothing was taken out.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The keyboard is where such a press leaves it, shown for the menu of the logins alone | | The scenarios `One login of the site` and `A field for a new password` name the focus of the keyboard |
| After a vault was opened from the toolbar or on the settings page, the icon stays gray with the title of a locked vault | The proposal: "Back in the page the icon has its title of an open vault, and one press does what it does today". The requirement holds the sentence now | The scenario `A vault that is opened elsewhere` names the title and the press |
| With one login the popup shows its list for a moment before it closes | The proposal: "the person does not see the list of the popup". The requirement says "without having shown its list" now | The scenario `One login of the site` |

Asked:

- On a computer with connected commands, the asking of a press ends so that the extension opens the popup, and after the master password the popup stays with its list and the page stays empty. Nothing written allowed or forbade it. Not asked of a person: the decision "The popup that opens after an asking ended goes on too" answers it, the requirement names that popup, and the scenario `An asking of another device that ended` shows it.

Dropped:

- none

Not searched: the sentences and the scenarios that this review and the look before the build added: the popup after an asking that ended, the box that goes, the popup with a message, the title of the icon back in the page, the list that is not shown, and the focus of the keyboard after a fill and in the menu with `새 비밀번호 만들기`.

## Use as the user

### Before the build

The run was handed: one user, a person who keeps the logins of sites in the vault and signs in at sites in Chrome; what the icon of a locked vault and the popup do today; the section What Changes of the proposal with its lists Accepted and Not changed as they stood then; and a folder with the text of the extension for its user. Not recorded, and said so in the brief: who that person is and how often they sign in, and what they use for the same today.

| What the run returned | What was done |
| --- | --- |
| The text for a user says of the gray icon only that the popup opens to unlock | The unit changes that text, and the proposal names it |
| The title `vault: 눌러서 잠금 해제` promises an unlock and no fill | Left: the decision "The popup from the toolbar and the title of the icon stay as they are", with the requirement that holds the title |
| What is seen between the master password and the filled form, and when a fill fails after the popup closed, is unsaid | The popup closes after the page answered that it filled or opened a menu, and stays with its list otherwise: the decision "The page says whether it goes on, and the popup stays where it does not" |
| A wrong master password is unsaid | The proposal says it now. The scenario `One login of the site` had the run |
| Where the focus of the keyboard is after the popup closed is unsaid | The proposal says it now, and three scenarios name it |
| At a site with several logins the proposal opens the menu, and the text for a user fills the one that the page names | The proposal says now that the page fills as a press fills, and the scenario `Several logins of the site` has a page that names neither |
| At a site that asks for the user name first, "the form is filled" promises more than the user name that a press fills | The proposal says "fills as such a press fills" now. What a press fills there is not of what this unit changes |
| At a site without a login the popup stays, and whether it says why is unsaid | Left: the list of the popup says that the site has no login, by the unit `the-list-says-that-the-site-has-no-login-yet` |
| After `패스키로 열기` the person expects the same as after the master password, and a vault without a master password has nothing of the change | Left, and settled without a question to a person: the decision "The passkey and the settings page go on to nothing", with a finding |
| On a computer with connected commands, whether the popup that opens after an asking ended goes on is unsaid | It goes on: the decision "The popup that opens after an asking ended goes on too" |
| The same popup and the same password give two results, by the icon and from the toolbar | Left, and settled without a question to a person: the decision "The popup from the toolbar and the title of the icon stay as they are". The proposal names it as accepted |
| With another user name typed in the field, the form holds the login of the site after the master password | As a press with an open vault fills, which the finding `A press of the icon follows the user name that is typed in the form` holds. The proposal names it as accepted |
| A person who always opens the vault by the icon does not see what the popup alone tells: the band of a new version, an account that does not open, changed settings of the key check, the cards of the approvals | The popup stays open where it has a message above its list: the decision "A popup with a message stays open". The band of a new version stands above the field of the master password |
| An update tells nobody that the popup closes now | Left: the text for a user says it, and no screen does. The proposal names it |
| A press of the icon before a vault exists, and an icon on a page that was left open while the screen of the computer was locked | Not of what this unit changes |
| The steps of the install are in another text | The folder held the text of the extension alone. Nothing of the product |

What the run could not try: every act, as there is no product before the build; the comparison with the tools of today, which are not recorded.
