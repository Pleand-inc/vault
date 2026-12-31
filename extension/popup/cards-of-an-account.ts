import { CardOfAnApproval } from "chrome-vault/popup/card-of-an-approval";
import type { WorldOfACard } from "chrome-vault/popup/card-of-an-approval";
import {
  theConnectionEnded,
  theConnectionOfAnAccountEnded,
} from "chrome-vault/src/account-words";
import type {
  ContentsOfACard,
  LookOfThePopup,
  ReplyToAList,
} from "chrome-vault/src/messages-of-the-approvals";
import { h } from "chrome-vault/src/ui";

export type AccountWithApprovals = Pick<WorldOfACard, "background" | "further">;

interface PlaceOfTheCards extends Pick<WorldOfACard, "question" | "use"> {
  place: HTMLElement;
  takeNoPressForAMoment: () => void;
  aSettingWaitsOrNot: () => void;
}

const notRead = {
  kind: "unread",
  connectedMacs: null,
  aSettingWaits: null,
} satisfies ReplyToAList;

export class CardsOfAnAccount {
  aSettingWaits = false;
  private readonly popup: PlaceOfTheCards;
  private readonly world: WorldOfACard;
  private readonly cards = new Map<string, CardOfAnApproval>();
  private readonly endOfTheConnection: HTMLElement;
  private isClosed = false;
  private looksBegun = 0;
  private newestLook = 0;

  constructor(account: AccountWithApprovals, popup: PlaceOfTheCards) {
    this.popup = popup;
    this.endOfTheConnection = h(
      "p",
      { class: "msg msg-warn", role: "status" },
      account.further === null
        ? theConnectionEnded
        : theConnectionOfAnAccountEnded(account.further.name),
    );
    this.world = {
      ...account,
      question: popup.question,
      use: popup.use,
      lookAgain: () => this.look({ readsTheMacs: true, isAtAnOpening: false }),
      macWasEnded: (mac) => this.takeTheEndOf(mac),
      connectionWasEnded: () => this.showTheEndOfTheConnection(),
      countOfLoginsChanged: popup.takeNoPressForAMoment,
    };
  }

  close() {
    this.isClosed = true;
    this.takeTheCardsAway();
    this.endOfTheConnection.remove();
  }

  takeNoPressForAMoment() {
    for (const card of this.cards.values()) card.takeNoPressForAMoment();
  }

  async look(reading: LookOfThePopup) {
    this.looksBegun += 1;
    const look = this.looksBegun;
    const reply = await this.world.background
      .list(reading)
      .catch(() => notRead);
    if (this.isClosed) return null;
    if (look > this.newestLook) {
      this.newestLook = look;
      this.show(reply);
    }
    return "connectedMacs" in reply ? reply.connectedMacs : null;
  }

  private takeTheCardsAway() {
    for (const card of this.cards.values()) {
      card.close();
      card.element.remove();
    }
    this.cards.clear();
  }

  private takeTheEndOf(mac: string) {
    for (const card of this.cards.values()) card.takeTheEndOf(mac);
  }

  private showTheEndOfTheConnection() {
    this.tellWhetherASettingWaits(false);
    const [first] = this.cards.values();
    if (first === undefined) return;
    first.element.before(this.endOfTheConnection);
    this.takeTheCardsAway();
    this.popup.takeNoPressForAMoment();
  }

  private show(reply: ReplyToAList) {
    if (reply.kind === "not-connected") this.showTheEndOfTheConnection();
    if (reply.kind === "listed") this.showTheCardsOf(reply.cards);
    if ("aSettingWaits" in reply && reply.aSettingWaits !== null)
      this.tellWhetherASettingWaits(reply.aSettingWaits);
    for (const card of this.cards.values()) card.tellTheTime();
  }

  private tellWhetherASettingWaits(waits: boolean) {
    this.aSettingWaits = waits;
    this.popup.aSettingWaitsOrNot();
  }

  private showTheCardsOf(listed: ContentsOfACard[]) {
    this.endOfTheConnection.remove();
    const waiting = new Map(listed.map((card) => [card.approval, card]));
    for (const [approval, card] of this.cards) card.take(waiting.get(approval));
    for (const [approval, contents] of waiting) {
      if (this.cards.has(approval)) continue;
      const card = new CardOfAnApproval(contents, this.world);
      this.cards.set(approval, card);
      this.popup.place.append(card.element);
    }
  }
}
