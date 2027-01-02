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
- A page that gives no answer within five seconds has the popup show its list. The extension puts its new script into the tabs that were open before an update, by a reading of `extension/src/update.ts`; a page into which it could not be put does not answer.
- The popup asks once: the first master password that opens the vault in it. A vault that locks again while that popup is open, and is opened in it once more, shows the list.
- A popup that closes without its list tells nobody that the marks of the list were seen: it sends those messages when it shows the list, as the person saw no row.

### The return key that sent the master password presses nothing in the page

The popup closes while the return key that sent the master password may still be down, and the focus of the keyboard is then in the page, on a row of the menu or in the filled form. The page keeps the repeats of that key from itself until the key is let go, as it keeps the repeats of a key that pressed a button of a part.

- Reason: a repeat of the return key presses the row with the focus and sends a form. The person would have a login chosen, or a form sent, by the key that opened the vault.
- The run that built the unit returned it, and the spec `look-of-the-parts-in-a-page` has the same for a key that is held on a part.

### The passkey and the settings page go on to nothing

A vault that is opened with the passkey, with the recovery key or with the master password on the settings page leaves each page as it is.

- Reason: each of them is done in a tab of its own, so the tab of the field is no longer the one in front. A form that is filled in a tab that the person does not see is not what a press does. Going on from there needs the settings page to bring the person back to the tab of the field, which is a change of that page.
- Cost: a person who opens the vault with the passkey presses the icon a second time, as today, and a vault without a master password has nothing of this change. The icon has its title of an open vault when the person comes back to the tab.
- Settled without a question to a person: the look before the build returned that a person expects the same after the passkey, and nothing written speaks of it. The finding `An unlock with the passkey that a press of the icon asked for goes on to what the press was for` holds it.

### The popup that opens after an asking ended goes on too

On a computer with connected commands a press of the icon asks another device, and where that asking ends so that the extension opens the popup, the master password in that popup has the page go on in the same way. The box goes when the page went on.

- Reason: the box says there `금고를 잠금 해제해 채워 주세요`, and the spec `logins-that-ask-another-device` opens that popup "as at a press of the icon of a locked vault without connected commands". A popup that filled after one press and not after the other would not be told apart by the person.
- The background script keeps the tab in both places that open the popup for a press.
- It holds for each end that opens the popup, also the one whose box does not say to open the vault: `device-cannot-give` on a computer whose commands are connected to a further account alone, where the box says `답한 기기의 금고에 이 사이트의 계정이 없어요`. The popup opens there so that the person finds the login in the vault of this computer, and a fill from that vault is what the press was for. The box goes there too: a box that tells of a device without the login, beside the form that was just filled from this vault, tells of a thing that is over.
- Settled without a question to a person: the search of the scenarios returned both as behaviors that nothing written allows or forbids.

### A popup with a message stays open

Where the list of the popup has a message above it when the page went on, the popup shows its list with that message and does not close. The places of such a message are those above the list: the cards of the approvals, that the settings of the key check changed, and that an account does not open. The fourth place there, that a moved entry is left, is emptied by the screen of a locked vault and holds nothing after an unlock.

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

A second run searched the same requirement with 7 scenarios, after the look before the build and the build had changed it: 16 clauses, 5 shown in part, and 2 behaviors. It said that it had opened `extension/popup/popup.ts`, which held the code of the unit, and that no finding rests on it.

Ended: 2027-01-02T00:00:19Z

A third run searched it with 10 scenarios, after the look after the build had added the sentence on the icons: 22 clauses, 1 shown in part, and no behavior. It said that it had opened files of the code beyond its brief, and that its clause rests on the spec alone.

Ended: 2027-01-02T00:57:21Z

A fourth run searched it with the same 10 scenarios, after the sentence on a page that has nothing to go on to was written again: 21 clauses, each shown, and 1 behavior.

Ended: 2027-01-02T01:09:59Z

Ended: 2027-01-02T01:38:19Z

Cut:

- Requirement "An unlock that a press of the icon asked for goes on to what the press was for" was written with five scenarios, one for each alternative: the press fills, it opens the menu of the logins, it opens the menu that offers a new password, it has nothing to go on to, and the vault is opened elsewhere. Nothing was split and nothing was taken out.
- After the third search and the check of the body of the pull request, before the fourth search: the requirement says of each case in which nothing goes on that the page fills nothing and opens no menu, in place of "the page SHALL stay as it is", and names the box that stays for the case in which the press neither fills nor opens a menu alone, as a page that was loaded again has no box, and the look after the build saw the icons go from the page at a site without a login.
- After the look after the build, before the third search: the requirement got the sentence that the icons of the fields have the title and the color of an open vault when the page went on, and the scenario "One login of the site" names both, as the look returned that both icons stayed gray after the form was filled. The scenario "A popup with a message" says of its runs with an approval and with changed settings that the page went on, and names the filled fields in its first run alone, as what the fields hold does not depend on which message the popup shows.
- After the look before the build and after the build, before the second search: the requirement got the popup that the extension opens after an asking of another device ended, with the scenario "An asking of another device that ended", as the first search and the look returned it; the sentence that a popup with a message above its list stays open, with the scenario "A popup with a message", as the look returned it; and the sentence on the repeats of the return key that sent the master password, with three repeats in two scenarios, as the run that built the unit returned it. The scenario "A vault that is opened elsewhere" no longer names the Escape key, as how the popup is closed is no condition of the requirement.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The keyboard is where such a press leaves it, shown for the menu of the logins alone | | The scenarios `One login of the site` and `A field for a new password` name the focus of the keyboard |
| After a vault was opened from the toolbar or on the settings page, the icon stays gray with the title of a locked vault | The proposal: "Back in the page the icon has its title of an open vault, and one press does what it does today". The requirement holds the sentence now | The scenario `A vault that is opened elsewhere` names the title and the press |
| With one login the popup shows its list for a moment before it closes | The proposal: "the person does not see the list of the popup". The requirement says "without having shown its list" now | The scenario `One login of the site` |
| Second run. The page fills where such a press fills, shown for one login alone: at a site with two logins of which the page names one, the menu opens | | The scenario `Several logins of which the page names one` |
| Second run. The page goes on after an asking that ended, shown for a fill in the tab in front alone | | The scenario `An asking of another device that ended` has a run in which the menu opens, and one with another tab in front when the asking ends. The requirement says "while the tab of that page is the active one of its window" now, as the decision "Only the popup that the press opened goes on" has it |
| Second run. The repeats of the held return key press nothing, not shown for the menu with `새 비밀번호 만들기`, where a repeat would make a password | | The scenario `A field for a new password` has three repeats, and the vault holds no login of the site after them |
| Second run. The popup with a message stays open, shown for an account that does not open alone | | The scenario `A popup with a message` has a run for each of the three messages, and the requirement and the proposal name the three in place of "such as" |
| Second run. The page stays as it is where nothing goes on, not shown for the box after an asking that ended | | The scenario `Nothing to go on to` has a fourth run, in which the box still says its sentence |
| Second run. The person lets the return key go before the popup closes, and the first press of the return key in the page is kept from the page as if it were a repeat | The spec `look-of-the-parts-in-a-page`, requirement "A key that is held on a part is one press": a key is kept "until that key is let go". The requirement says it for this key now | The scenario `A return key that was let go in the popup` |
| Second run. The extension keeps the address of the page beside the tab in its session storage | The proposal: "It holds no login and no address." The requirement holds the sentence now | The scenario `What is kept for the popup` |
| Third run. The page stays as it is "with a box that it showed", shown where the press neither fills nor opens a menu alone, and not for a page that holds the field no longer | | The requirement names the box for that case alone now, and says of a page that was loaded again or that holds the field no longer that it fills nothing and opens no menu: a page that was loaded again has no box, so the sentence did not hold there as it was written |
| After the third run, from the check of the body of the pull request against its sources. "The page SHALL stay as it is" where nothing goes on: the look after the build saw the icons go from the page at a site without a login, as they do with an open vault | | The requirement says "the page SHALL fill nothing and open no menu" for each case in which nothing goes on, which is what the scenario `Nothing to go on to` names |

Asked:

- On a computer with connected commands, the asking of a press ends so that the extension opens the popup, and after the master password the popup stays with its list and the page stays empty. Nothing written allowed or forbade it. Not asked of a person: the decision "The popup that opens after an asking ended goes on too" answers it, the requirement names that popup, and the scenario `An asking of another device that ended` shows it.
- Fourth run. The asking ends with `device-cannot-give` on a computer whose commands are connected to a further account alone, the popup opens, the page goes on after the master password, and the box `답한 기기의 금고에 이 사이트의 계정이 없어요` stays beside the filled form. The requirement spoke of "a box that said to open the vault" alone, and nothing written allowed or forbade it. Not asked of a person: the same decision answers it, the requirement says "whichever end opened the popup" now, and the fourth run of that scenario shows it.

Dropped:

- none

Not searched: the sentences and the scenarios that this review and the look before the build added: the popup after an asking that ended, the box that goes, the popup with a message, the title of the icon back in the page, the list that is not shown, and the focus of the keyboard after a fill and in the menu with `새 비밀번호 만들기`. The second run searched those. What it added is not searched: the scenarios `Several logins of which the page names one`, `A return key that was let go in the popup` and `What is kept for the popup`, the runs that four scenarios got, and the sentences on the active tab, on the press after the key was let go and on what is kept for the popup. The third run searched those too. The fourth run searched the sentence that the third changed. What the fourth added is not searched: the words "whichever end opened the popup" and the fourth run of the scenario `An asking of another device that ended`.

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

### After the build

The run was handed: the same user; the acts of the unit, each with a locked vault at the page of a site (a press of the icon and the master password at a site with one login, with two, with none and at a form for a new login, with a wrong master password first, with the popup from the toolbar in place of the icon, and the same again after `잠금`); and a folder with a copy of the built extension, its text for a user, the program of the vault and a script that starts a headless Chrome for Testing with both. The copy was built before the second search and before the mend below.

The run returned that the unlock from the icon went on each time: with one login, with two and at a field for a new password, after a wrong master password, after a start of the browser, in four rounds in a row, and after the popup had stood open for four minutes. The places that it returned:

| What the run returned | What was done |
| --- | --- |
| After the fill at a site with one login both icons kept the gray of a locked vault for more than five seconds; with two logins they turned blue | Of what the unit changes, and mended in it: the requirement says that the icons have the title and the color of an open vault when the page went on, and the scenario `One login of the site` names both. The page looked at its icons again only when a menu opened or a box went, and a fill did neither; it looks at its fields again before it goes on now. Before the mend the test read `vault: 눌러서 잠금 해제` and the gray on both icons 0.4 seconds after the fill |
| The text for a user says that the page goes on only far below the table of the uses, under the design of the security | Of what the unit changes, and mended in it: the row `로그인 폼 채우기` of that table says it |
| The popup that the icon opened does not say why it opened, and looks as the one from the toolbar, which goes on to nothing; a person who gave up the popup and opened it from the toolbar got the list | Left: the decision "The popup from the toolbar and the title of the icon stay as they are". A finding holds it: `The popup that a press of the icon opened says what the master password goes on to` |
| At a site without a login the popup stays with the logins of other sites, and nothing says that the site has none | Left: the unit `the-list-says-that-the-site-has-no-login-yet` builds that sentence |
| With two logins and the user name of the second typed, the menu opens with the focus on the first row, and the return key takes the first login | Not of what this unit changes: a press with an open vault opens the menu in the same way. A sighting at the finding `A press of the icon follows the user name that is typed in the form` |
| At a form for a new login of a site with one login, the kept user name and the kept password are filled into the form, and nothing is said | Not of what this unit changes: the page fills as a press with an open vault fills. A sighting at the finding `A form for a new login has its icons at a site of which the vault holds logins` |
| From the toolbar the page is filled after one more act, the return key in the search field does nothing, and `채우기` is the fourth press of the Tab key | Left, as the proposal accepts. A sighting at the finding `The keys go from the search to the first fill` |
| At a form for a new login of a site without a login each field has the gray icon; from the field for the user name the popup stays with its list and that icon goes away | Left: the case "Nothing to go on to". A finding holds it: `An unlock from a field without an offer points to the field that has one` |
| With two logins the first row is the same each time, and a user of the second presses the down arrow each time | Not of what this unit changes: the order of the rows of the menu. A finding holds it: `The menu of a field opens on the login that was filled there last` |

What the run could not try: the automatic lock and the lock of the screen (it locked with `잠금` and by a start of the browser); closing the popup with the Escape key or by a press beside it, as the headless browser kept it open; the icon of the toolbar and its number, which the headless browser does not show; an unlock with the passkey and a fill from another device, which need a server; real sites; the install and the update from the version before.

The run said of two places that they may rest on where the focus of the keyboard was in the headless browser: the gray icons and the return key that reached the menu. The test before the mend read the gray icons in that headless browser too, so it shows that the page did not change its icons by itself, and not whether the `focus` event of a Chrome with windows would have changed them. No run looked at the icons in a Chrome with windows, before or after the mend.

Ended: 2027-01-02T01:18:54Z
