import { h } from "chrome-vault/src/ui";

export const show = "보기";
export const hide = "숨기기";
const concealed = "••••••••";

export interface HiddenPassword {
  place: HTMLElement;
  button: HTMLButtonElement;
  password: () => string | null;
  whenShown: () => void;
}

interface RowOfAPassword {
  name: string;
  until: string | null;
  password: string;
  fill: (() => void) | null;
  whenShown: () => void;
}

let shown: HiddenPassword | undefined;

function conceal({ place, button }: HiddenPassword) {
  place.textContent = concealed;
  button.textContent = show;
}

export function concealTheShownPassword() {
  if (shown !== undefined) conceal(shown);
  shown = undefined;
}

export function showAtAPress(hidden: HiddenPassword) {
  conceal(hidden);
  hidden.button.addEventListener("click", () => {
    const wasShown = shown === hidden;
    concealTheShownPassword();
    const password = wasShown ? null : hidden.password();
    if (password === null) return;
    shown = hidden;
    hidden.place.textContent = password;
    hidden.button.textContent = hide;
    hidden.whenShown();
  });
}

let rowsMade = 0;

export function rowOfAPassword({
  name,
  until,
  password,
  fill,
  whenShown,
}: RowOfAPassword) {
  rowsMade += 1;
  const id = `name-of-a-password-${rowsMade}` as const;
  const place = h("span", { class: "saved-password" });
  const button = h("button", {
    class: "btn btn-sm",
    type: "button",
    "aria-describedby": id,
  });
  showAtAPress({ place, button, password: () => password, whenShown });
  return h(
    "div",
    { class: "field" },
    h(
      "span",
      { id },
      name,
      until !== null &&
        h("span", { class: "kept-until" }, ` ${until}` as const),
    ),
    h(
      "div",
      { class: "input-group" },
      place,
      button,
      fill !== null &&
        h(
          "button",
          {
            class: "btn btn-sm",
            type: "button",
            "aria-describedby": id,
            onclick: fill,
          },
          "채우기",
        ),
    ),
  );
}
