import type { LoginOnACard } from "chrome-vault/src/messages-of-the-approvals";
import { h } from "chrome-vault/src/ui";
import {
  noLoginForTheSite,
  noUsername,
  pickALogin,
} from "chrome-vault/src/words-of-an-approval";

interface GroupOfThePicks {
  name: string;
  takesAPick: () => boolean;
  pick: (login: string) => void;
}

class RowOfALogin {
  readonly login: string;
  readonly element: HTMLElement;
  readonly control: HTMLInputElement;
  private readonly name = h("strong");
  private readonly username = h("span");
  private readonly marks = h("span", { class: "approval-marks" });

  constructor(login: string, { name, takesAPick, pick }: GroupOfThePicks) {
    this.login = login;
    this.control = h("input", {
      type: "radio",
      name,
      onclick: (event: Event) => {
        if (!takesAPick()) event.preventDefault();
      },
      onchange: () => pick(login),
    });
    this.element = h(
      "label",
      { class: "approval-login" },
      this.control,
      h(
        "span",
        { class: "approval-login-names" },
        h("span", { class: "approval-key" }, this.name, this.username),
        this.marks,
      ),
    );
  }

  hasTheFocus() {
    return document.activeElement === this.control;
  }

  draw({ name, username, company, site }: LoginOnACard) {
    const marks = [company, site].filter((mark) => mark !== null);
    this.name.textContent = name;
    this.username.textContent = username ?? noUsername;
    this.marks.hidden = marks.length === 0;
    this.marks.replaceChildren(...marks.map((mark) => h("span", {}, mark)));
  }
}

export class LoginsOfACard {
  readonly element: HTMLElement;
  picked: string | null = null;
  private readonly nameOfTheGroup: string;
  private readonly group: GroupOfThePicks;
  private readonly toPick: HTMLElement;
  private readonly none = h("p", {}, noLoginForTheSite);
  private readonly list = h("div", { class: "approval-keys" });
  private rows = new Array<RowOfALogin>();
  private takesPicks = false;

  constructor(nameOfTheCard: string, whenPicked: () => void) {
    this.nameOfTheGroup = `${nameOfTheCard}-logins` as const;
    this.toPick = h("p", { id: this.nameOfTheGroup }, pickALogin);
    this.group = {
      name: this.nameOfTheGroup,
      takesAPick: () => this.takesPicks,
      pick: (login) => {
        this.picked = login;
        whenPicked();
      },
    };
    this.element = h(
      "div",
      { class: "approval-logins" },
      this.toPick,
      this.none,
      this.list,
    );
  }

  waitForAPick() {
    return this.rows.length > 1 && this.picked === null;
  }

  draw(logins: LoginOnACard[]) {
    const rows = logins.map((login) => this.rowOf(login));
    this.put(rows);
    this.rows = rows;
    if (logins.every(({ id }) => id !== this.picked)) this.picked = null;
    const isToPick = logins.length > 1;
    this.toPick.hidden = !isToPick;
    this.none.hidden = logins.length > 0;
    if (isToPick) {
      this.list.setAttribute("role", "radiogroup");
      this.list.setAttribute("aria-labelledby", this.nameOfTheGroup);
    } else {
      this.list.removeAttribute("role");
      this.list.removeAttribute("aria-labelledby");
    }
  }

  drawThePicks(areTaken: boolean) {
    this.takesPicks = areTaken && this.rows.length > 1;
    for (const { login, control } of this.rows) {
      control.hidden = this.rows.length < 2;
      control.checked = login === this.picked;
      control.setAttribute("aria-disabled", String(!this.takesPicks));
    }
  }

  private rowOf(login: LoginOnACard) {
    const row =
      this.rows.find((each) => each.login === login.id) ??
      new RowOfALogin(login.id, this.group);
    row.draw(login);
    return row;
  }

  private put(rows: RowOfALogin[]) {
    const stay = this.rows.filter((row) => rows.includes(row));
    for (const row of this.rows) if (!stay.includes(row)) row.element.remove();
    if (
      rows.length === stay.length &&
      rows.every((row, place) => row === stay[place])
    )
      return;
    const elements = rows.map(({ element }) => element);
    const placeOfTheFocus = rows.findIndex((row) => row.hasTheFocus());
    this.list.prepend(...elements.slice(0, Math.max(placeOfTheFocus, 0)));
    this.list.append(...elements.slice(placeOfTheFocus + 1));
  }
}
