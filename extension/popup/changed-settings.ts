import { h } from "chrome-vault/src/ui";
import {
  showTheChangedSettings,
  theSettingsChanged,
} from "chrome-vault/src/words-of-the-settings-of-the-keys";

export function drawTheChangedSettings(place: HTMLElement, open: () => void) {
  place.replaceChildren(
    h("p", { role: "status" }, theSettingsChanged),
    h(
      "button",
      { class: "btn btn-sm", type: "button", onclick: open },
      showTheChangedSettings,
    ),
  );
}
