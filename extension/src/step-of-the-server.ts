import * as words from "chrome-vault/src/account-words";
import { settingsAt } from "chrome-vault/src/server";
import type { WayToAServer } from "chrome-vault/src/server";
import { addressIn } from "chrome-vault/src/server-settings";
import type { SettingsOfTheServer } from "chrome-vault/src/server-settings";
import { typedField } from "chrome-vault/src/typed-field";
import { h } from "chrome-vault/src/ui";

export const nameAndAddressOf = ({
  name,
  address,
}: Pick<SettingsOfTheServer, "name" | "address">) =>
  h(
    "div",
    { class: "server" },
    h("p", { class: "name" }, name),
    h("p", { class: "address" }, address),
  );

export function drawTheStepOfTheServer(
  into: HTMLElement,
  way: WayToAServer,
  found: (settings: SettingsOfTheServer) => void,
) {
  const server = typedField({
    name: "server",
    label: words.labelOfTheServer,
    description: words.descriptionOfTheServer,
    value: "",
    message: null,
    hints: {
      type: "url",
      autocomplete: "off",
      autocorrect: "off",
      autocapitalize: "off",
      spellcheck: "false",
      enterkeyhint: "go",
    },
  });
  const lineOfWaiting = h("p", { class: "waiting", role: "status" });
  let isAsking = false;

  const refuse = (sentence: string) => {
    server.say(sentence);
    server.input.focus();
  };

  async function settingsAskedAt(address: string) {
    isAsking = true;
    lineOfWaiting.textContent = words.waiting;
    const settings = await settingsAt(way, address);
    lineOfWaiting.textContent = "";
    isAsking = false;
    return settings;
  }

  async function findTheServer() {
    if (isAsking) return;
    const address = addressIn(server.input.value);
    if (address === null) {
      refuse(words.noAddressOfAServer);
      return;
    }
    server.say(null);
    const settings = await settingsAskedAt(address);
    if (!server.input.isConnected) return;
    if (settings === null) refuse(words.noServerAtTheAddress);
    else found(settings);
  }

  into.replaceChildren(
    h(
      "form",
      {
        class: "parts",
        novalidate: true,
        onsubmit: (event: Event) => {
          event.preventDefault();
          void findTheServer();
        },
      },
      server.box,
      h(
        "div",
        { class: "actions" },
        h(
          "button",
          { class: "btn btn-primary", type: "submit" },
          words.findTheServer,
        ),
      ),
      lineOfWaiting,
    ),
  );
  return server.input;
}
