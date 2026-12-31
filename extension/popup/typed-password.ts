import { hide, show } from "chrome-vault/popup/password-rows";
import { lengthOfAPassword } from "chrome-vault/src/kinds-of-numbers";
import { newPasswordFor } from "chrome-vault/src/new-password";
import type { Recipe } from "chrome-vault/src/recipes";
import { $, requiredElement, showMessage } from "chrome-vault/src/ui";
import { isKey } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";

const rulesOfAMadePassword = {
  length: lengthOfAPassword.of(15),
  sets: ["lower", "upper", "digits"],
  symbols: "!@#$",
} satisfies Recipe["password"];

const aPasswordIsNotCopied =
  "비밀번호는 복사할 수 없어요. 저장한 뒤 사이트에서 채우기를 눌러 주세요";

export class TypedPassword {
  private readonly field = requiredElement(HTMLInputElement, "#edit-password");
  private readonly look = requiredElement(
    HTMLButtonElement,
    "#btn-look-at-the-typed-password",
  );
  private readonly make = requiredElement(
    HTMLButtonElement,
    "#btn-make-a-password",
  );
  private isShown = false;

  constructor(whenUsed: () => void) {
    this.look.addEventListener("click", () => {
      if (this.isShown) this.conceal();
      else this.show();
    });
    this.make.addEventListener("click", () => {
      this.field.value = newPasswordFor(rulesOfAMadePassword);
      this.show();
      showMessage($("#edit-msg"), "");
      whenUsed();
    });
    for (const wayOut of ["copy", "cut", "dragstart"])
      this.field.addEventListener(wayOut, (event) => {
        event.preventDefault();
        showMessage($("#edit-msg"), aPasswordIsNotCopied, "warn");
      });
  }

  get value() {
    return this.field.value;
  }

  openFor(entry: Entry | null) {
    this.empty();
    $("#edit-password-label").textContent =
      entry === null ? "비밀번호" : "새 비밀번호";
    this.field.setAttribute(
      "placeholder",
      entry === null ? "" : "바꾸지 않으려면 비워 두세요",
    );
    this.look.hidden = entry !== null && isKey(entry);
    this.make.hidden = entry !== null;
  }

  empty() {
    this.field.value = "";
    this.conceal();
  }

  conceal() {
    this.isShown = false;
    this.field.setAttribute("type", "password");
    this.field.setAttribute("autocomplete", "new-password");
    this.look.textContent = show;
  }

  private show() {
    this.isShown = true;
    this.field.setAttribute("type", "text");
    this.field.setAttribute("autocomplete", "off");
    this.look.textContent = hide;
  }
}
