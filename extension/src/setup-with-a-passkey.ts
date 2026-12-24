import { changeTheServer } from "chrome-vault/src/account-words";
import {
  makeAVaultWithAPasskey,
  makeThePasskey,
  nameTheServerFirst,
} from "chrome-vault/src/passkey-words";
import type { WayToAServer } from "chrome-vault/src/server";
import type { SettingsOfTheServer } from "chrome-vault/src/server-settings";
import {
  drawTheStepOfTheServer,
  nameAndAddressOf,
} from "chrome-vault/src/step-of-the-server";
import { h, showMessage } from "chrome-vault/src/ui";

export interface PressToMakeAPasskey {
  button: HTMLButtonElement;
  say: (text: string) => void;
}

export type MakeAPasskeyFor = (
  server: SettingsOfTheServer,
  press: PressToMakeAPasskey,
) => Promise<void>;

export function drawTheSetupWithAPasskey(
  into: HTMLElement,
  way: WayToAServer,
  make: MakeAPasskeyFor,
) {
  function showTheServer(server: SettingsOfTheServer) {
    const found = nameAndAddressOf(server);
    found.setAttribute("tabindex", "-1");
    const message = h("div", {
      class: "msg",
      id: "setup-passkey-msg",
      role: "status",
    });
    const button = h(
      "button",
      {
        class: "btn btn-primary",
        id: "btn-make-passkey",
        type: "button",
        onclick: () =>
          void make(server, {
            button,
            say: (text) => showMessage(message, text),
          }),
      },
      makeThePasskey,
    );
    into.replaceChildren(
      found,
      h(
        "div",
        { class: "row" },
        button,
        h(
          "button",
          {
            class: "btn",
            id: "btn-change-server",
            type: "button",
            onclick: askForTheServer,
          },
          changeTheServer,
        ),
      ),
      message,
    );
    found.focus();
  }

  function askForTheServer() {
    const step = h("div");
    const field = drawTheStepOfTheServer(step, way, showTheServer);
    into.replaceChildren(h("p", {}, nameTheServerFirst), step);
    field.focus();
  }

  into.replaceChildren(
    h(
      "div",
      { class: "row" },
      h(
        "button",
        {
          class: "btn",
          id: "btn-setup-passkey",
          type: "button",
          onclick: askForTheServer,
        },
        makeAVaultWithAPasskey,
      ),
    ),
  );
}
