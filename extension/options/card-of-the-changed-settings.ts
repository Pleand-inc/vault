import type { AccountWithSettings } from "chrome-vault/options/accounts-with-settings";
import type { CommandsOfTheMac } from "chrome-vault/src/commands-of-the-mac";
import { connectedDeviceOf } from "chrome-vault/src/connection";
import type { OpenVault } from "chrome-vault/src/connection";
import { bytesToB64 } from "chrome-vault/src/crypto";
import type { Bytes } from "chrome-vault/src/crypto";
import {
  changeTheSettingsKeptBy,
  settingsOfTheKeysOn,
} from "chrome-vault/src/kept-settings-of-the-keys";
import { nameBesideOtherAccounts } from "chrome-vault/src/names-of-the-accounts";
import { keyOfTheFileByAPasskey } from "chrome-vault/src/passkeys";
import type { PageThatConfirms, Step } from "chrome-vault/src/passkeys";
import {
  companiesOnThisDevice,
  nameOfTheCompany,
} from "chrome-vault/src/places-of-an-entry";
import type { CompanyOnThisDevice } from "chrome-vault/src/places-of-an-entry";
import { handTheSettingsOver } from "chrome-vault/src/settings-for-the-mac";
import {
  afterTheConfirmationOf,
  waitingIn,
} from "chrome-vault/src/settings-of-the-keys";
import type { PartsThatWait } from "chrome-vault/src/settings-of-the-keys";
import { h, showMessage } from "chrome-vault/src/ui";
import type { MessageKind } from "chrome-vault/src/ui";
import {
  WrongSecretError,
  hasMasterPassword,
  notTheMasterPassword,
  unlockWithPassword,
  usablePasskeysOf,
} from "chrome-vault/src/vault";
import type { Vault } from "chrome-vault/src/vault";
import {
  followTheChangedSettings,
  keysOfThePerson,
  labelOfTheMasterPassword,
  linesOfWhatWaits,
  theChangedSettingsAreFollowed,
  theSettingsChanged,
  theSettingsChangedAgain,
  theSettingsStay,
  whatAConfirmationDoes,
} from "chrome-vault/src/words-of-the-settings-of-the-keys";

export interface PageAroundTheChangedSettings extends Pick<
  PageThatConfirms,
  "authenticator" | "vault"
> {
  card: HTMLElement;
  commands: CommandsOfTheMac;
  accounts: () => Promise<AccountWithSettings[]>;
  openingOfTheVault: () => PageThatConfirms["isStillOpen"];
  whileAsking: (
    asker: HTMLButtonElement,
    ask: () => Promise<void>,
  ) => Promise<void>;
  sayAboveTheCards: (text: string, kind: MessageKind) => void;
  focusWhatIsLeft: () => void;
}

const isTheSame = (one: PartsThatWait, other: PartsThatWait | undefined) =>
  JSON.stringify(one) === JSON.stringify(other);

const nameOfTheOwner = (
  company: string | null,
  companies: CompanyOnThisDevice[],
) =>
  company === null ? keysOfThePerson : nameOfTheCompany(company, companies);

const isTheKeyOf = ({ keyOfTheFile }: OpenVault, given: Bytes) =>
  bytesToB64(given) === bytesToB64(keyOfTheFile);

interface WaitingOwner {
  vault: string;
  name: string;
  waiting: PartsThatWait;
}

async function ownersWaitingIn(
  account: AccountWithSettings,
  { isAlone }: { isAlone: boolean },
) {
  const { holder } = account;
  const waiting = waitingIn(await settingsOfTheKeysOn(holder));
  const companies = await companiesOnThisDevice(holder);
  return waiting.map((each) => {
    const { company } = each;
    const name = nameOfTheOwner(company, companies);
    return {
      vault: holder.vault,
      name: isAlone
        ? name
        : nameBesideOtherAccounts({ company, name }, account),
      waiting: each,
    } satisfies WaitingOwner;
  });
}

const placeOf = ({ vault, name, waiting }: WaitingOwner) =>
  `${vault}/${waiting.company ?? ""}/${name}` as const;

export class CardOfTheChangedSettings {
  private readonly page: PageAroundTheChangedSettings;
  private readonly password = h("input", {
    type: "password",
    id: "key-settings-pw",
    autocomplete: "current-password",
  });
  private readonly fieldOfThePassword = h(
    "label",
    { class: "field", hidden: true },
    h("span", {}, labelOfTheMasterPassword),
    this.password,
  );
  private readonly message = h("div", { class: "msg", role: "status" });
  private readonly list = h("div", { class: "owners-of-the-settings" });
  private readonly owners = new Map<string, HTMLElement>();
  private noPasskeyOpened = false;
  private timesTakenAway = 0;
  private lastDrawing = Promise.resolve();

  constructor(page: PageAroundTheChangedSettings) {
    this.page = page;
    page.card.replaceChildren(
      h("h2", {}, theSettingsChanged),
      h("p", { class: "muted" }, whatAConfirmationDoes),
      this.fieldOfThePassword,
      this.list,
      this.message,
    );
  }

  draw() {
    const drawAfterIt = () => this.drawWhatWaits();
    this.lastDrawing = this.lastDrawing.then(drawAfterIt, drawAfterIt);
    return this.lastDrawing;
  }

  private async drawWhatWaits() {
    const timesTakenAway = this.timesTakenAway;
    const accounts = await this.page.accounts();
    const isAlone = accounts.length === 1;
    const waiting = await Promise.all(
      accounts.map((account) => ownersWaitingIn(account, { isAlone })),
    );
    const owners = waiting.flat();
    if (owners.length === 0) {
      if (timesTakenAway === this.timesTakenAway) this.takeAway();
      return;
    }
    const vault = await this.page.vault();
    if (timesTakenAway !== this.timesTakenAway) return;
    this.drawTheOwners(owners);
    this.fieldOfThePassword.hidden = !this.takesAPassword(vault);
    this.page.card.hidden = false;
  }

  takeAway() {
    this.timesTakenAway += 1;
    this.page.card.hidden = true;
    this.owners.clear();
    this.list.replaceChildren();
    this.password.value = "";
    this.noPasskeyOpened = false;
    this.fieldOfThePassword.hidden = true;
    showMessage(this.message, "");
  }

  private takesAPassword(vault: Vault) {
    return (
      hasMasterPassword(vault) &&
      (this.noPasskeyOpened || usablePasskeysOf(vault).length === 0)
    );
  }

  private drawTheOwners(owners: WaitingOwner[]) {
    const drawn = owners.map((owner) => ({
      place: placeOf(owner),
      part: this.owners.get(placeOf(owner)) ?? this.partOf(owner),
    }));
    this.owners.clear();
    for (const { place, part } of drawn) this.owners.set(place, part);
    this.list.replaceChildren(...this.owners.values());
  }

  private partOf(owner: WaitingOwner) {
    const button = h(
      "button",
      {
        class: "btn",
        type: "button",
        onclick: () => void this.press(owner, button),
      },
      followTheChangedSettings,
    );
    return h(
      "section",
      { class: "owner-of-the-settings" },
      h("h3", { class: "sub" }, owner.name),
      linesOfWhatWaits(owner.waiting).map((line) => h("p", {}, line)),
      button,
    );
  }

  private async press(shown: WaitingOwner, button: HTMLButtonElement) {
    const isStillOpen = this.page.openingOfTheVault();
    showMessage(this.message, "");
    await this.page.whileAsking(button, () => this.confirm(shown, isStillOpen));
    if (!(await isStillOpen())) return;
    if (!this.fieldOfThePassword.hidden && !this.page.card.hidden)
      this.password.focus();
    else if (!button.isConnected) this.page.focusWhatIsLeft();
  }

  private async confirm(
    shown: WaitingOwner,
    isStillOpen: PageThatConfirms["isStillOpen"],
  ) {
    const accounts = await this.page.accounts();
    const first = accounts.find(({ isTheFirst }) => isTheFirst);
    if (first === undefined) return;
    const step = await this.keyThatIsGiven(first.holder, isStillOpen);
    if (!step.isDone) {
      if (step.reason === null || !(await isStillOpen())) return;
      await this.draw();
      this.say(step.reason, "error");
      return;
    }
    const owner = accounts.find(({ holder }) => holder.vault === shown.vault);
    const isConfirmed =
      owner !== undefined &&
      (await this.follow(owner.holder, shown.waiting, isStillOpen));
    if (isConfirmed && owner.isTheFirst)
      handTheSettingsOver(owner.holder, this.page.commands);
    if (!(await isStillOpen())) return;
    if (isConfirmed) this.owners.delete(placeOf(shown));
    else this.owners.clear();
    this.password.value = "";
    await this.draw();
    if (isConfirmed) this.say(theChangedSettingsAreFollowed, "ok");
    else this.say(theSettingsChangedAgain, "warn");
  }

  private async keyThatIsGiven(
    holder: OpenVault,
    isStillOpen: PageThatConfirms["isStillOpen"],
  ) {
    const vault = await this.page.vault();
    const isFilled = !this.fieldOfThePassword.hidden && this.password.value;
    if (isFilled || usablePasskeysOf(vault).length === 0)
      return this.keyByThePassword(vault, holder);
    const step = await keyOfTheFileByAPasskey(
      { ...this.page, isStillOpen },
      theSettingsStay,
    );
    this.noPasskeyOpened = step.isDone
      ? !isTheKeyOf(holder, step.result)
      : step.reason !== null;
    return step.isDone && this.noPasskeyOpened
      ? ({ isDone: false, reason: theSettingsStay } satisfies Step<Bytes>)
      : step;
  }

  private async keyByThePassword(vault: Vault, holder: OpenVault) {
    try {
      const result = await unlockWithPassword(vault, this.password.value);
      if (isTheKeyOf(holder, result))
        return { isDone: true, result } satisfies Step<Bytes>;
    } catch (error) {
      if (!(error instanceof WrongSecretError)) throw error;
    }
    return {
      isDone: false,
      reason: notTheMasterPassword,
    } satisfies Step<Bytes>;
  }

  private async follow(
    holder: OpenVault,
    shown: PartsThatWait,
    isStillOpen: PageThatConfirms["isStillOpen"],
  ) {
    const connected = await connectedDeviceOf(holder);
    if (connected === null) return false;
    let isConfirmed = false;
    await changeTheSettingsKeptBy(
      holder,
      connected.signing.device,
      async (kept) => {
        const waiting = waitingIn(kept).find(
          ({ company }) => company === shown.company,
        );
        isConfirmed = isTheSame(shown, waiting) && (await isStillOpen());
        return isConfirmed ? afterTheConfirmationOf(kept, shown.company) : kept;
      },
    );
    return isConfirmed;
  }

  private say(text: string, kind: MessageKind) {
    if (this.page.card.hidden) this.page.sayAboveTheCards(text, kind);
    else showMessage(this.message, text, kind);
  }
}
