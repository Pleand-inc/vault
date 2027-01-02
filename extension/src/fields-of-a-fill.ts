import {
  comesBefore,
  isATextField,
  isMarkedAs,
} from "chrome-vault/src/login-in-the-fields";
import type { FieldsOfThePage } from "chrome-vault/src/login-in-the-fields";
import { isInSight } from "chrome-vault/src/presses-in-a-page";

const isMarkedForTheUserName = (field: HTMLInputElement) =>
  isMarkedAs(field, "username");

const canBeWritten = (field: HTMLInputElement) =>
  !field.disabled && !field.readOnly && isInSight(field);

export class FieldsOfAFill {
  private readonly page: FieldsOfThePage;

  constructor(page: FieldsOfThePage) {
    this.page = page;
  }

  of(kind: VaultKindOfALogin) {
    const password = this.passwordField(kind);
    if (password !== undefined)
      return {
        password,
        username: this.userNameFieldBefore(password),
      } satisfies VaultFieldsOfAFill;
    if (kind === "kept" && this.page.takesANewPasswordAlone())
      return "new-password-alone";
    return { username: this.userNameFieldAlone() } satisfies VaultFieldsOfAFill;
  }

  private passwordField(kind: VaultKindOfALogin) {
    const { inSight, forThePresent } = this.page.passwordsByUse();
    if (inSight.length === 0) return this.fieldOfAShortCode();
    return (kind === "made" ? inSight : forThePresent).find(canBeWritten);
  }

  private fieldOfAShortCode() {
    return [...document.querySelectorAll("input")].find(
      (field) => field.type === "password" && canBeWritten(field),
    );
  }

  private textFields() {
    return [...document.querySelectorAll("input")].filter(
      (field) =>
        isATextField(field) &&
        !this.page.hasThePasswordType(field) &&
        canBeWritten(field),
    );
  }

  private userNameFieldBefore(password: HTMLInputElement) {
    const fields = this.textFields().filter(
      (field) => field.form === password.form && comesBefore(field, password),
    );
    return fields.find(isMarkedForTheUserName) ?? fields.at(-1);
  }

  private userNameFieldAlone() {
    const fields = this.textFields();
    return (
      fields.find(isMarkedForTheUserName) ??
      fields.find(({ type }) => type === "email") ??
      (fields.length === 1 ? fields[0] : undefined)
    );
  }
}
