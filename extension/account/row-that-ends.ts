import { end } from "chrome-vault/src/account-words";
import { h } from "chrome-vault/src/ui";

export interface RowThatEnds {
  id: string;
  name: string;
  mark: string | null;
  added: string;
}

export const rowThatEnds = (
  { id, name, mark, added }: RowThatEnds,
  pressEnd: () => void,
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
      "button",
      {
        class: "btn",
        type: "button",
        "aria-describedby": id,
        onclick: pressEnd,
      },
      end,
    ),
  );
