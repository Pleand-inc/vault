import { cancel } from "chrome-vault/src/account-words";
import { $, h, requiredElement } from "chrome-vault/src/ui";

export interface Asked {
  text: string;
  further?: string[];
  confirm: string;
}

export function questionOfThePage() {
  const dialog = requiredElement(HTMLDialogElement, "#question");
  const text = $("#question-text");
  const confirmButton = requiredElement(HTMLButtonElement, "#question-confirm");
  const cancelButton = requiredElement(HTMLButtonElement, "#question-cancel");
  cancelButton.textContent = cancel;

  dialog.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    const [last, next] = event.shiftKey
      ? [confirmButton, cancelButton]
      : [cancelButton, confirmButton];
    if (document.activeElement !== last) return;
    event.preventDefault();
    next.focus();
  });

  return {
    ask: (asked: Asked) =>
      new Promise<boolean>((resolve) => {
        text.replaceChildren(
          ...[asked.text, ...(asked.further ?? [])].map((each) =>
            h("p", {}, each),
          ),
        );
        confirmButton.textContent = asked.confirm;
        dialog.returnValue = "";
        dialog.addEventListener(
          "close",
          () => resolve(dialog.returnValue === confirmButton.value),
          { once: true },
        );
        dialog.showModal();
      }),
    isOpen: () => dialog.open,
    close: () => dialog.close(),
  };
}
