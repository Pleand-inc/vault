import { h } from "chrome-vault/src/ui";
import type { Props } from "chrome-vault/src/ui";

export function typedField(field: {
  name: string;
  label: string;
  description: string | null;
  value: string;
  message: string | null;
  hints: Props;
}) {
  const id = `field-${field.name}` as const;
  const idOfTheDescription = `${id}-description` as const;
  const idOfTheMessage = `${id}-message` as const;
  const input = h("input", {
    class: "typed",
    id,
    name: field.name,
    value: field.value,
    "aria-describedby": `${idOfTheDescription} ${idOfTheMessage}` as const,
    ...field.hints,
  });
  const message = h("p", { class: "field-message", id: idOfTheMessage });
  const say = (text: string | null) => {
    message.textContent = text;
    if (text === null) input.removeAttribute("aria-invalid");
    else input.setAttribute("aria-invalid", "true");
  };
  say(field.message);
  const box = h(
    "div",
    { class: "typed-field" },
    h("label", { for: id }, field.label),
    h("p", { class: "description", id: idOfTheDescription }, field.description),
    input,
    message,
  );
  return { input, box, say };
}
