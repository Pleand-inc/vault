import type { WorldOfACard } from "chrome-vault/popup/card-of-an-approval";
import { CardsOfAnAccount } from "chrome-vault/popup/cards-of-an-account";
import type { AccountWithApprovals } from "chrome-vault/popup/cards-of-an-account";
import type { LookOfThePopup } from "chrome-vault/src/messages-of-the-approvals";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";

const timeBetweenTwoLooks = milliseconds.of(5000);

export interface PopupAroundTheCards extends Pick<
  WorldOfACard,
  "question" | "use"
> {
  place: HTMLElement;
  placeOfTheChangedSettings: HTMLElement;
  accounts: () => AccountWithApprovals[];
}

export class CardsOfTheApprovals {
  private readonly popup: PopupAroundTheCards;
  private accounts = new Array<CardsOfAnAccount>();
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(popup: PopupAroundTheCards) {
    this.popup = popup;
  }

  open() {
    this.close();
    this.accounts = this.popup.accounts().map(
      (account) =>
        new CardsOfAnAccount(account, {
          ...this.popup,
          takeNoPressForAMoment: () => this.takeNoPressForAMoment(),
          aSettingWaitsOrNot: () => this.showWhetherASettingWaits(),
        }),
    );
    this.timer = setInterval(
      () => this.look({ readsTheMacs: false, isAtAnOpening: false }),
      plain(timeBetweenTwoLooks),
    );
    this.look({ readsTheMacs: false, isAtAnOpening: true });
  }

  close() {
    clearInterval(this.timer);
    for (const account of this.accounts) account.close();
    this.accounts = [];
    this.showWhetherASettingWaits();
  }

  takeNoPressForAMoment() {
    for (const account of this.accounts) account.takeNoPressForAMoment();
  }

  private look(reading: LookOfThePopup) {
    for (const account of this.accounts) void account.look(reading);
  }

  private showWhetherASettingWaits() {
    this.popup.placeOfTheChangedSettings.hidden = !this.accounts.some(
      ({ aSettingWaits }) => aSettingWaits,
    );
  }
}
