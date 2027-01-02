import {
  comesBefore,
  isATextField,
  isMarkedAs,
} from "chrome-vault/src/login-in-the-fields";
import type { FieldsOfThePage } from "chrome-vault/src/login-in-the-fields";
import { isInSight } from "chrome-vault/src/presses-in-a-page";

interface PlaceOfAFill {
  start: HTMLInputElement | undefined;
  holds: (field: HTMLInputElement) => boolean;
}

const isMarkedForTheUserName = (field: HTMLInputElement) =>
  isMarkedAs(field, "username");

const canBeWritten = (field: HTMLInputElement) =>
  !field.disabled && !field.readOnly && isInSight(field);

const firstFrom = (
  start: HTMLInputElement | undefined,
  fields: HTMLInputElement[],
) =>
  fields.find(
    (field) =>
      start !== undefined && (field === start || comesBefore(start, field)),
  ) ?? fields[0];

function userNameFieldsAmong(fields: HTMLInputElement[]) {
  const marked = fields.filter(isMarkedForTheUserName);
  if (marked.length > 0) return marked;
  const forAnAddress = fields.filter(({ type }) => type === "email");
  if (forAnAddress.length > 0) return forAnAddress;
  return fields.length === 1 ? fields : [];
}

export class FieldsOfAFill {
  private readonly page: FieldsOfThePage;

  constructor(page: FieldsOfThePage) {
    this.page = page;
  }

  of(kind: VaultKindOfALogin, fieldThatAsked?: HTMLInputElement) {
    const place = this.placeOfAFillFrom(fieldThatAsked);
    const { inSight, forThePresent } = this.passwordsIn(place);
    const takesANewPasswordAlone =
      inSight.length > 0 && forThePresent.length === 0;
    if (
      kind === "kept" &&
      (takesANewPasswordAlone || this.page.takesANewPasswordAlone())
    )
      return "new-password-alone";
    const password = takesANewPasswordAlone
      ? inSight.find(canBeWritten)
      : firstFrom(place.start, forThePresent.filter(canBeWritten));
    if (password === undefined)
      return {
        username: this.userNameFieldAloneIn(place),
      } satisfies VaultFieldsOfAFill;
    return {
      password,
      username: this.userNameFieldBefore(password),
    } satisfies VaultFieldsOfAFill;
  }

  private placeOfAFillFrom(asked: HTMLInputElement | undefined) {
    return asked?.isConnected === true
      ? ({
          start: asked,
          holds: ({ form }) => form === asked.form,
        } satisfies PlaceOfAFill)
      : ({
          start: this.fieldOfTheFocus(),
          holds: () => true,
        } satisfies PlaceOfAFill);
  }

  private fieldOfTheFocus() {
    const { activeElement } = document;
    return activeElement instanceof HTMLInputElement &&
      (isATextField(activeElement) ||
        this.page.hasThePasswordType(activeElement))
      ? activeElement
      : undefined;
  }

  private passwordsIn({ holds }: PlaceOfAFill) {
    const { inSight, forThePresent } = this.page.passwordsByUse();
    return {
      inSight: inSight.filter(holds),
      forThePresent: (inSight.length === 0
        ? this.fieldsOfAShortCode()
        : forThePresent
      ).filter(holds),
    };
  }

  private fieldsOfAShortCode() {
    return [...document.querySelectorAll("input")].filter(
      ({ type }) => type === "password",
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
    return fields.findLast(isMarkedForTheUserName) ?? fields.at(-1);
  }

  private userNameFieldAloneIn({ start, holds }: PlaceOfAFill) {
    const fields = userNameFieldsAmong(this.textFields().filter(holds));
    return fields.find((field) => field === start) ?? fields[0];
  }
}
