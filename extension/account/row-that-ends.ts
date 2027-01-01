import { end } from "chrome-vault/src/account-words";
import { h } from "chrome-vault/src/ui";
import type { Child } from "chrome-vault/src/ui";

export interface RowThatEnds {
  id: string;
  name: string;
  mark: string | null;
  added: string;
}

interface ButtonOfARow extends Pick<RowThatEnds, "id"> {
  text: string;
}

export const buttonOfARow = ({ id, text }: ButtonOfARow, press: () => void) =>
  h(
    "button",
    { class: "btn", type: "button", "aria-describedby": id, onclick: press },
    text,
  );

export const rowThatEnds = (
  { id, name, mark, added }: RowThatEnds,
  pressEnd: () => void,
  further: Child = null,
) =>
  h(
    "li",
    {},
    h(
      "div",
      { class: "device" },
      h(
        "p",
        { class: "name", id },
        name,
        mark !== null && h("span", { class: "this-device" }, mark),
      ),
      h("p", { class: "added" }, added),
    ),
    h(
      "div",
      { class: "actions" },
      further,
      buttonOfARow({ id, text: end }, pressEnd),
    ),
  );
