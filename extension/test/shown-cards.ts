import assert from "node:assert/strict";

import {
  shownWithin,
  textsShownWithin,
} from "chrome-vault/test/document-of-the-tests";
import { settled } from "chrome-vault/test/messages-on-their-way";

class ShownCard {
  readonly element: HTMLElement;

  constructor(element: HTMLElement) {
    this.element = element;
  }

  texts() {
    return textsShownWithin(this.element);
  }

  sentence() {
    return this.element.querySelector(".msg")?.textContent ?? "";
  }

  button(text: string) {
    const found = [...this.element.querySelectorAll("button")].find(
      (each) => each.textContent === text && !each.hidden,
    );
    assert.ok(found, `the card shows no ${text}`);
    return found;
  }

  buttons() {
    return shownWithin(this.element)
      .filter(({ tag }) => tag === "button")
      .map((button) => button.textContent);
  }

  isPressable(text: string) {
    return this.button(text).getAttribute("aria-disabled") === "false";
  }

  textsAt(name: string) {
    const row = [...this.element.querySelectorAll("li")].find(
      (each) => each.querySelector("strong")?.textContent === name,
    );
    assert.ok(row, `the card shows no key ${name}`);
    return textsShownWithin(row).slice(1);
  }

  async press(text: string) {
    this.button(text).click();
    await settled();
  }

  logins() {
    return this.rowsOfTheLogins().map((row) => textsShownWithin(row));
  }

  names() {
    return this.logins().map(([name]) => name);
  }

  control(name: string) {
    const row = this.rowsOfTheLogins().find(
      (each) => textsShownWithin(each)[0] === name,
    );
    const control = row?.querySelector("input");
    assert.ok(control, `the card lists no login ${name}`);
    return control;
  }

  picked() {
    return this.names().filter(
      (name) => name !== undefined && this.control(name).checked,
    );
  }

  async pick(name: string) {
    this.control(name).click();
    await settled();
  }

  private rowsOfTheLogins() {
    return [...this.element.querySelectorAll<HTMLElement>(".approval-login")];
  }
}

export const cardsShownIn = (place: HTMLElement) =>
  [...place.querySelectorAll<HTMLElement>(".approval")].map(
    (element) => new ShownCard(element),
  );
