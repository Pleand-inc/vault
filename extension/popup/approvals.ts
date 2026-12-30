import { CardOfAnApproval } from "chrome-vault/popup/card-of-an-approval";
import type { WorldOfACard } from "chrome-vault/popup/card-of-an-approval";
import { theConnectionEnded } from "chrome-vault/src/account-words";
import type {
  ContentsOfACard,
  LookOfThePopup,
  ReplyToAList,
} from "chrome-vault/src/messages-of-the-approvals";
import { h } from "chrome-vault/src/ui";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";

const timeBetweenTwoLooks = milliseconds.of(5000);

const notRead = {
  kind: "unread",
  connectedMacs: null,
  aSettingWaits: null,
} satisfies ReplyToAList;

export interface PopupAroundTheCards extends Pick<
  WorldOfACard,
  "background" | "question" | "use"
> {
  place: HTMLElement;
  placeOfTheChangedSettings: HTMLElement;
}

export class CardsOfTheApprovals {
  private readonly place: HTMLElement;
  private readonly placeOfTheChangedSettings: HTMLElement;
  private readonly world: WorldOfACard;
  private readonly cards = new Map<string, CardOfAnApproval>();
  private timer: ReturnType<typeof setInterval> | undefined;
  private timesOpened = 0;
  private looksBegun = 0;
  private newestLook = 0;

  constructor({
    place,
    placeOfTheChangedSettings,
    ...popup
  }: PopupAroundTheCards) {
    this.place = place;
    this.placeOfTheChangedSettings = placeOfTheChangedSettings;
    this.world = {
      ...popup,
      lookAgain: () => this.look({ readsTheMacs: true, isAtAnOpening: false }),
      macWasEnded: (mac) => this.takeTheEndOf(mac),
      connectionWasEnded: () => this.showTheEndOfTheConnection(),
      countOfLoginsChanged: () => this.takeNoPressForAMoment(),
    };
  }

  open() {
    this.close();
    this.timer = setInterval(
      () => void this.look({ readsTheMacs: false, isAtAnOpening: false }),
      plain(timeBetweenTwoLooks),
    );
    void this.look({ readsTheMacs: false, isAtAnOpening: true });
  }

  close() {
    this.timesOpened += 1;
    clearInterval(this.timer);
    this.takeTheCardsAway();
    this.placeOfTheChangedSettings.hidden = true;
  }

  takeNoPressForAMoment() {
    for (const card of this.cards.values()) card.takeNoPressForAMoment();
  }

  private takeTheCardsAway() {
    for (const card of this.cards.values()) card.close();
    this.cards.clear();
    this.place.replaceChildren();
  }

  private takeTheEndOf(mac: string) {
    for (const card of this.cards.values()) card.takeTheEndOf(mac);
  }

  private showTheEndOfTheConnection() {
    this.placeOfTheChangedSettings.hidden = true;
    if (this.cards.size === 0) return;
    this.takeTheCardsAway();
    this.place.append(
      h("p", { class: "msg msg-warn", role: "status" }, theConnectionEnded),
    );
  }

  private async look(reading: LookOfThePopup) {
    const opened = this.timesOpened;
    this.looksBegun += 1;
    const look = this.looksBegun;
    const reply = await this.world.background
      .list(reading)
      .catch(() => notRead);
    if (opened !== this.timesOpened) return null;
    if (look > this.newestLook) {
      this.newestLook = look;
      this.show(reply);
    }
    return "connectedMacs" in reply ? reply.connectedMacs : null;
  }

  private show(reply: ReplyToAList) {
    if (reply.kind === "not-connected") this.showTheEndOfTheConnection();
    if (reply.kind === "listed") this.showTheCardsOf(reply.cards);
    if ("aSettingWaits" in reply && reply.aSettingWaits !== null)
      this.placeOfTheChangedSettings.hidden = !reply.aSettingWaits;
    for (const card of this.cards.values()) card.tellTheTime();
  }

  private showTheCardsOf(listed: ContentsOfACard[]) {
    if (this.cards.size === 0) this.place.replaceChildren();
    const waiting = new Map(listed.map((card) => [card.approval, card]));
    for (const [approval, card] of this.cards) card.take(waiting.get(approval));
    for (const [approval, contents] of waiting) {
      if (this.cards.has(approval)) continue;
      const card = new CardOfAnApproval(contents, this.world);
      this.cards.set(approval, card);
      this.place.append(card.element);
    }
  }
}
