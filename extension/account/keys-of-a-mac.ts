import * as words from "chrome-vault/src/account-words";
import type {
  ChosenKeys,
  KeysOfAMacScreen,
  RowOfAKey,
} from "chrome-vault/src/keys-of-a-mac";
import { typedField } from "chrome-vault/src/typed-field";
import { h } from "chrome-vault/src/ui";
import { labelOfTheMasterPassword } from "chrome-vault/src/words-of-the-settings-of-the-keys";

export interface PressesOnTheKeysOfAMac {
  save: (chosen: ChosenKeys) => void;
  leave: () => void;
}

const boxOfAKey = ({ entry, isChosen }: RowOfAKey) =>
  h("input", {
    type: "checkbox",
    name: "key",
    value: entry,
    checked: isChosen,
  });

const lineOfAKey = (
  { name, environment }: RowOfAKey,
  box: ReturnType<typeof boxOfAKey>,
) =>
  h(
    "label",
    { class: "key-to-allow" },
    box,
    h("span", { class: "name" }, name),
    environment !== null && h("span", { class: "environment" }, environment),
  );

const buttonThatLeaves = (text: string, leave: () => void) =>
  h("button", { class: "btn", type: "button", onclick: () => leave() }, text);

function withoutAKey(leave: () => void) {
  return h(
    "div",
    { class: "parts" },
    h("p", {}, words.thereIsNoKeyToAllow),
    h("div", { class: "actions" }, buttonThatLeaves(words.close, leave)),
  );
}

export function keysOfAMac(
  screen: KeysOfAMacScreen,
  presses: PressesOnTheKeysOfAMac,
) {
  if (screen.services.length === 0)
    return { body: withoutAKey(presses.leave), field: null };
  const password = typedField({
    name: "password",
    label: labelOfTheMasterPassword,
    description: words.passwordForAnAddition,
    value: "",
    message: screen.message?.at === "field" ? screen.message.text : null,
    hints: { type: "password", autocomplete: "current-password" },
  });
  const services = screen.services.map(({ service, rows }) => ({
    service,
    lines: rows.map((row) => ({ row, box: boxOfAKey(row) })),
  }));
  const form = h(
    "form",
    {
      class: "parts",
      onsubmit: (event: Event) => {
        event.preventDefault();
        presses.save({
          entries: services
            .flatMap(({ lines }) => lines)
            .filter(({ box }) => box.checked)
            .map(({ row }) => row.entry),
          password: password.input.value,
        });
      },
    },
    h(
      "div",
      { class: "told" },
      h("p", {}, words.sentenceOfTheKeysOfAMac(screen.mac.name)),
      screen.hasKeysThatAreAsked &&
        h("p", { class: "description" }, words.sentenceOfTheKeysThatAreAsked),
    ),
    services.map(({ service, lines }) =>
      h(
        "fieldset",
        { class: "keys-of-a-service" },
        h("legend", {}, service ?? words.headingOfTheValues),
        lines.map(({ row, box }) => lineOfAKey(row, box)),
      ),
    ),
    screen.takesAPassword && password.box,
    h(
      "div",
      { class: "actions" },
      h("button", { class: "btn btn-primary", type: "submit" }, words.save),
      buttonThatLeaves(words.cancel, presses.leave),
    ),
  );
  return { body: form, field: screen.takesAPassword ? password.input : null };
}
