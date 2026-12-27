import { rowThatEnds } from "chrome-vault/account/row-that-ends";
import {
  connectTheCommands,
  headingOfTheMacs,
  thisMac,
} from "chrome-vault/src/account-words";
import type { Macs, RowOfAMac } from "chrome-vault/src/connected-macs";
import { h } from "chrome-vault/src/ui";
import { plain } from "code-checks/values/kind";
import { placed } from "code-checks/values/places";

export interface PressesOnTheMacs {
  connect: () => void;
  end: (mac: RowOfAMac) => void;
}

export function partOfTheMacs(macs: Macs, presses: PressesOnTheMacs) {
  if (macs.kind !== "listed") return null;
  if (macs.rows.length === 0 && !macs.offersToConnect) return null;
  return h(
    "section",
    { class: "macs" },
    h("h2", {}, headingOfTheMacs),
    macs.rows.length > 0 &&
      h(
        "ul",
        { class: "rows" },
        placed(macs.rows).map(({ item, place }) =>
          rowThatEnds(
            {
              id: `mac-${plain(place)}` as const,
              name: item.name,
              mark: item.isThisMac ? thisMac : null,
              added: item.added,
            },
            () => presses.end(item),
          ),
        ),
      ),
    macs.offersToConnect &&
      h(
        "div",
        { class: "actions" },
        h(
          "button",
          { class: "btn", type: "button", onclick: () => presses.connect() },
          connectTheCommands,
        ),
      ),
  );
}
