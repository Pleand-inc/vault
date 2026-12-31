import { LoginsOfACard } from "chrome-vault/popup/logins-of-a-card";
import {
  end,
  messages,
  questionOfTheEndOfAMac,
  sentenceOfTheEndOfAMac,
  whenAdded,
} from "chrome-vault/src/account-words";
import type {
  ApprovalsOfTheBackground,
  ConfirmedCard,
  ContentsOfACard,
  KeyOnACard,
  LoginOnACard,
  ReplyToARequest,
} from "chrome-vault/src/messages-of-the-approvals";
import type { questionOfThePage } from "chrome-vault/src/question";
import { h, showMessage } from "chrome-vault/src/ui";
import type { MessageKind } from "chrome-vault/src/ui";
import {
  areTheSameLogins,
  canBeGiven,
} from "chrome-vault/src/what-a-card-shows";
import {
  endTheCommands,
  fillsFor,
  opensFor,
  theApprovalIsNotConfirmed,
  theApprovalIsOver,
  theApprovalIsOverAfterAnAnswer,
  whyItIsNotGiven,
  wordsOfTheAnswers,
  wordsOfWhatIsAsked,
} from "chrome-vault/src/words-of-an-approval";
import type { AnsweringPress } from "chrome-vault/src/words-of-an-approval";
import { importantKey } from "chrome-vault/src/words-of-the-types";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";

const timeWithoutAPress = milliseconds.of(1000);

const withoutAnAnswer = {
  kind: "without-an-answer",
} satisfies ReplyToARequest;

type ButtonOfACard = AnsweringPress | "end";

interface SentAnswer {
  press: AnsweringPress;
  answer: string | null;
}

interface Said {
  text: string;
  kind: MessageKind;
}

interface FurtherAccountOfACard {
  vault: string;
  name: string;
}

export interface WorldOfACard {
  background: ApprovalsOfTheBackground;
  further: FurtherAccountOfACard | null;
  question: Pick<ReturnType<typeof questionOfThePage>, "ask" | "close">;
  use: () => void;
  lookAgain: () => Promise<string[] | null>;
  macWasEnded: (mac: string) => void;
  connectionWasEnded: () => void;
  countOfLoginsChanged: () => void;
}

const failed = { text: messages.away, kind: "error" } satisfies Said;

const nameOfTheCard = (
  approval: string,
  further: FurtherAccountOfACard | null,
) =>
  further === null
    ? (`approval-${approval}` as const)
    : (`approval-${further.vault}-${approval}` as const);

const loginsIn = (contents: ContentsOfACard) =>
  contents.kind === "confirmed" && contents.asked.kind === "login"
    ? contents.asked.logins
    : [];

const rowOfAKey = (key: KeyOnACard) =>
  h(
    "li",
    {},
    h(
      "p",
      { class: "approval-key" },
      h("strong", {}, key.name),
      key.environment !== null && h("span", {}, key.environment),
    ),
    h(
      "p",
      { class: "approval-marks" },
      ...[
        key.company,
        key.isAskedEachTime ? importantKey : null,
        key.opensFor === null ? null : opensFor(key.opensFor),
        whyItIsNotGiven(key),
      ].map((mark) => mark !== null && h("span", {}, mark)),
    ),
  );

export class CardOfAnApproval {
  readonly element: HTMLElement;
  private readonly approval: string;
  private readonly world: WorldOfACard;
  private readonly who: HTMLElement;
  private readonly program = h("span", { class: "approval-program" });
  private readonly site = h("span", { class: "approval-site" });
  private readonly time = h("span", { class: "approval-time" });
  private readonly length = h("p", { class: "approval-length" });
  private readonly keys = h("ul", { class: "approval-keys" });
  private readonly logins: LoginsOfACard;
  private readonly details: HTMLElement;
  private readonly warning = h("p", { class: "hint" });
  private readonly actions: HTMLElement;
  private readonly sentence = h("p", { class: "msg", role: "status" });
  private readonly buttons: Map<ButtonOfACard, HTMLButtonElement>;
  private contents: ContentsOfACard;
  private loginsDrawn: LoginOnACard[];
  private said: Said | null = null;
  private answerThatMayHaveArrived: SentAnswer | null = null;
  private offered = new Array<ButtonOfACard>();
  private isSending = false;
  private isOver = false;
  private isAsking = false;
  private takesPresses = false;
  private wait: ReturnType<typeof setTimeout> | undefined;

  constructor(contents: ContentsOfACard, world: WorldOfACard) {
    this.contents = contents;
    this.loginsDrawn = loginsIn(contents);
    this.approval = contents.approval;
    this.world = world;
    const { further } = world;
    const name = nameOfTheCard(contents.approval, further);
    const nameOfTheAccount = `${name}-account` as const;
    const names =
      further === null ? name : (`${nameOfTheAccount} ${name}` as const);
    this.who = h("p", { class: "approval-who", id: name });
    this.logins = new LoginsOfACard(name, () => this.drawTheButtons());
    this.details = h(
      "div",
      {},
      this.who,
      h("p", { class: "approval-request" }, this.program, this.site, this.time),
      this.length,
      this.keys,
      this.logins.element,
    );
    const button = (text: string, look: string, press: () => Promise<void>) =>
      h(
        "button",
        {
          class: look,
          type: "button",
          "aria-describedby": names,
          onclick: () => void press(),
        },
        text,
      );
    const answers = (["approve", "tell-why", "refuse"] as const).map(
      (press) =>
        [
          press,
          button(wordsOfTheAnswers[press].button, "btn", () =>
            this.answerWith(press),
          ),
        ] as const,
    );
    this.buttons = new Map<ButtonOfACard, HTMLButtonElement>([
      ...answers,
      [
        "end",
        button(endTheCommands, "btn-link approval-end", () => this.endTheMac()),
      ],
    ]);
    this.actions = h(
      "div",
      { class: "approval-actions" },
      ...this.buttons.values(),
    );
    this.element = h(
      "div",
      { class: "approval", role: "group", "aria-labelledby": names },
      further !== null &&
        h(
          "p",
          { class: "approval-account", id: nameOfTheAccount },
          further.name,
        ),
      this.details,
      this.warning,
      this.actions,
      this.sentence,
    );
    this.draw();
  }

  take(listed: ContentsOfACard | undefined) {
    if (this.isOver || this.isSending) {
      this.tellTheTime();
      return;
    }
    if (listed === undefined) {
      this.isOverWith(this.sentenceOfTheEnd());
      return;
    }
    if (this.answerThatMayHaveArrived === null && this.asksTheSameAs(listed))
      this.contents = listed;
    this.draw();
  }

  takeTheEndOf(mac: string) {
    if (this.contents.kind === "confirmed" && this.contents.mac.id === mac)
      this.take(undefined);
  }

  tellTheTime() {
    if (this.contents.kind === "confirmed")
      this.time.textContent = whenAdded(
        new Date(this.contents.askedAt),
        new Date(),
      );
  }

  takeNoPressForAMoment() {
    this.takesPresses = false;
    this.drawTheButtons();
    clearTimeout(this.wait);
    this.wait = setTimeout(() => {
      this.takesPresses = true;
      this.drawTheButtons();
    }, plain(timeWithoutAPress));
  }

  close() {
    clearTimeout(this.wait);
    if (this.isAsking) this.world.question.close();
  }

  private asksTheSameAs(listed: ContentsOfACard) {
    return (
      this.contents.kind !== "confirmed" ||
      listed.kind !== "confirmed" ||
      this.contents.question === listed.question
    );
  }

  private sentenceOfTheEnd() {
    return {
      text:
        this.answerThatMayHaveArrived === null
          ? theApprovalIsOver
          : theApprovalIsOverAfterAnAnswer,
      kind: "warn",
    } satisfies Said;
  }

  private isPressable() {
    return this.takesPresses && !this.isSending && !this.isAsking;
  }

  private takes(press: ButtonOfACard) {
    return (
      this.isPressable() && !(press === "approve" && this.logins.waitForAPick())
    );
  }

  private takesPicks() {
    return (
      this.isPressable() &&
      !this.isOver &&
      this.answerThatMayHaveArrived === null
    );
  }

  private buttonsToOffer() {
    if (this.isOver || this.contents.kind !== "confirmed") return [];
    if (this.answerThatMayHaveArrived !== null)
      return [this.answerThatMayHaveArrived.press, "end"] as const;
    return [
      canBeGiven(this.contents.asked) ? "approve" : "tell-why",
      "refuse",
      "end",
    ] as const;
  }

  private draw() {
    const { contents } = this;
    this.details.hidden = contents.kind !== "confirmed";
    if (contents.kind === "confirmed") this.drawTheDetailsOf(contents);
    const buttons = this.offered;
    const logins = this.loginsDrawn;
    this.offered = [...this.buttonsToOffer()];
    this.loginsDrawn = loginsIn(contents);
    this.logins.draw(this.loginsDrawn);
    this.actions.hidden = this.offered.length === 0;
    this.warning.hidden = !this.offered.includes("tell-why");
    if (
      this.offered.join(" ") !== buttons.join(" ") ||
      !areTheSameLogins(this.loginsDrawn, logins)
    )
      this.takeNoPressForAMoment();
    if (this.loginsDrawn.length !== logins.length)
      this.world.countOfLoginsChanged();
    this.drawTheButtons();
    this.drawTheSentence();
  }

  private drawTheDetailsOf({ name, asked }: ConfirmedCard) {
    const isForKeys = asked.kind === "keys";
    const words = wordsOfWhatIsAsked[asked.kind];
    this.who.textContent = words.whoAsks(name);
    this.warning.textContent = words.reasonsEndTheApproval;
    this.program.hidden = !isForKeys;
    this.keys.hidden = !isForKeys;
    this.site.hidden = isForKeys;
    this.length.hidden = isForKeys;
    this.logins.element.hidden = isForKeys;
    if (isForKeys) {
      this.program.textContent = asked.program;
      this.keys.replaceChildren(...asked.keys.map(rowOfAKey));
    } else {
      this.site.textContent = asked.site;
      this.length.textContent = fillsFor(asked.minutes);
    }
    this.tellTheTime();
  }

  private drawTheButtons() {
    for (const [name, button] of this.buttons) {
      button.hidden = !this.offered.includes(name);
      button.setAttribute("aria-disabled", String(!this.takes(name)));
    }
    this.logins.drawThePicks(this.takesPicks());
  }

  private drawTheSentence() {
    const isToConfirm = this.contents.kind !== "confirmed" && !this.isOver;
    const said = isToConfirm
      ? ({ text: theApprovalIsNotConfirmed, kind: "warn" } satisfies Said)
      : this.said;
    if (this.sentence.textContent !== (said?.text ?? ""))
      showMessage(this.sentence, said?.text, said?.kind);
  }

  private say(said: Said) {
    this.said = said;
    this.draw();
  }

  private isOverWith(said: Said) {
    this.isOver = true;
    this.say(said);
  }

  private async whileItIsSent<Got>(send: () => Promise<Got>) {
    this.isSending = true;
    this.said = null;
    this.draw();
    try {
      return await send();
    } finally {
      this.isSending = false;
      this.draw();
    }
  }

  private async answerFor(press: AnsweringPress, card: ConfirmedCard) {
    if (press === "refuse") return { press, answer: null } satisfies SentAnswer;
    const prepared = await this.world.background
      .prepare(card, this.logins.picked)
      .catch(() => ({ kind: "unread" }) as const);
    if (prepared.kind === "prepared")
      return { press, answer: prepared.answer } satisfies SentAnswer;
    if (prepared.kind === "changed") {
      this.contents = prepared.card;
      this.say({
        text: wordsOfWhatIsAsked[card.asked.kind].theVaultChanged,
        kind: "warn",
      });
    }
    if (prepared.kind === "unread") this.say(failed);
    if (prepared.kind === "not-connected") this.world.connectionWasEnded();
    return null;
  }

  private async answerWith(press: AnsweringPress) {
    const { contents } = this;
    if (!this.takes(press) || contents.kind !== "confirmed") return;
    this.world.use();
    await this.whileItIsSent(async () => {
      const sent =
        this.answerThatMayHaveArrived ??
        (await this.answerFor(press, contents));
      if (sent === null) return;
      const { kind } = await this.world.background
        .answer(this.approval, sent.answer)
        .catch(() => withoutAnAnswer);
      this.takeTheReply(kind, sent);
    });
  }

  private takeTheReply(kind: ReplyToARequest["kind"], sent: SentAnswer) {
    if (kind === "taken")
      this.isOverWith({
        text: wordsOfTheAnswers[sent.press].taken,
        kind: "ok",
      });
    if (kind === "over") this.isOverWith(this.sentenceOfTheEnd());
    if (kind === "not-connected") this.world.connectionWasEnded();
    if (kind === "without-an-answer") this.answerThatMayHaveArrived = sent;
    if (["without-an-answer", "away", "not-taken"].includes(kind))
      this.say(failed);
  }

  private async asksBeforeTheEndOf(card: ConfirmedCard) {
    this.isAsking = true;
    this.drawTheButtons();
    try {
      return await this.world.question.ask({
        text: questionOfTheEndOfAMac(card.name),
        confirm: end,
      });
    } finally {
      this.isAsking = false;
      this.drawTheButtons();
    }
  }

  private async endTheMac() {
    const { contents } = this;
    if (!this.isPressable() || contents.kind !== "confirmed") return;
    this.world.use();
    if (!(await this.asksBeforeTheEndOf(contents))) return;
    this.world.use();
    const mac = contents.mac.id;
    const { kind } = await this.whileItIsSent(() =>
      this.world.background.end(mac).catch(() => withoutAnAnswer),
    );
    if (kind === "locked") return;
    if (kind === "not-connected") {
      this.world.connectionWasEnded();
      return;
    }
    if (kind === "taken") {
      this.isOverWith({
        text: sentenceOfTheEndOfAMac(contents.name),
        kind: "ok",
      });
      this.world.macWasEnded(mac);
    }
    if (kind === "away" || kind === "without-an-answer") this.say(failed);
    if (kind === "without-an-answer") return;
    const connectedMacs = await this.world.lookAgain();
    const isStillConnected = connectedMacs?.includes(mac) ?? true;
    if (kind === "not-taken" && isStillConnected) this.say(failed);
  }
}
