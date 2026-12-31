import { fieldsForTheNewAmong } from "chrome-vault/src/fields-for-a-new-password";
import type { MarkOfAPassword } from "chrome-vault/src/fields-for-a-new-password";
import { isInSight } from "chrome-vault/src/presses-in-a-page";

const mostCharactersOfACode = 7;
const marksOfAFieldWithoutAPassword = new Set([
  "one-time-code",
  "cc-csc",
  "cc-number",
]);
const typesOfAText = new Set(["text", "email", "tel"]);
const wordsOfAWayOut = new Set(["취소", "닫기", "cancel", "close"]);
const everyButtonAndLink =
  'button, input[type="submit"], input[type="button"], input[type="image"], [role="button"], a';

type KindOfAPress = "button" | "way-out" | "link" | "none";

interface Press {
  kind: KindOfAPress;
  pressed: Element | null;
}

const marksOf = (field: HTMLInputElement) =>
  (field.getAttribute("autocomplete") ?? "").toLowerCase().split(/\s+/u);

const isMarkedAs = (field: HTMLInputElement, mark: string) =>
  marksOf(field).includes(mark);

function markOfThePassword(field: HTMLInputElement) {
  if (isMarkedAs(field, "current-password"))
    return "present" satisfies MarkOfAPassword;
  return isMarkedAs(field, "new-password")
    ? ("new" satisfies MarkOfAPassword)
    : ("none" satisfies MarkOfAPassword);
}

const markedUserName = (fields: HTMLInputElement[]) =>
  fields.find((field) => isMarkedAs(field, "username") && field.value !== "")
    ?.value;

const isATextField = (field: HTMLInputElement) => typesOfAText.has(field.type);

const comesBefore = (field: Node, other: Node) =>
  Boolean(
    field.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING,
  );

function leadsToAnotherPage(link: Element) {
  const address = (link.getAttribute("href") ?? "").trim();
  return (
    address !== "" &&
    !address.startsWith("#") &&
    !/^javascript:/iu.test(address)
  );
}

const isAWayOut = (button: Element) =>
  [
    button.textContent,
    button.getAttribute("value"),
    button.getAttribute("aria-label"),
  ].some((word) => wordsOfAWayOut.has((word ?? "").trim().toLowerCase()));

function kindOfAPressOn(pressed: Element) {
  if (pressed instanceof HTMLAnchorElement && leadsToAnotherPage(pressed))
    return "link" satisfies KindOfAPress;
  return isAWayOut(pressed)
    ? ("way-out" satisfies KindOfAPress)
    : ("button" satisfies KindOfAPress);
}

export function pressOf(event: Event) {
  const pressed = event
    .composedPath()
    .find(
      (each) => each instanceof Element && each.matches(everyButtonAndLink),
    );
  return pressed instanceof Element
    ? ({ kind: kindOfAPressOn(pressed), pressed } satisfies Press)
    : ({ kind: "none", pressed: null } satisfies Press);
}

const formOf = (pressed: Element) =>
  pressed instanceof HTMLButtonElement || pressed instanceof HTMLInputElement
    ? pressed.form
    : pressed.closest("form");

function fieldsBeside(pressed: Element) {
  const form = formOf(pressed);
  const fields = [...document.querySelectorAll("input")];
  return form === null ? fields : fields.filter((field) => field.form === form);
}

export class FieldsOfThePage {
  private readonly turnedToText = new WeakSet<HTMLInputElement>();
  private nameOfTheStepBefore = "";

  constructor() {
    new MutationObserver((records) => {
      for (const { target, oldValue } of records)
        if (
          target instanceof HTMLInputElement &&
          oldValue?.toLowerCase() === "password"
        )
          this.turnedToText.add(target);
    }).observe(document.documentElement, {
      subtree: true,
      attributeFilter: ["type"],
      attributeOldValue: true,
    });
  }

  private hasThePasswordType(field: HTMLInputElement) {
    return field.type === "password" || this.turnedToText.has(field);
  }

  private takesAPassword(field: HTMLInputElement) {
    return (
      this.hasThePasswordType(field) &&
      !marksOf(field).some((mark) => marksOfAFieldWithoutAPassword.has(mark)) &&
      (field.maxLength < 0 || field.maxLength > mostCharactersOfACode)
    );
  }

  private passwordsInSightAmong(fields: HTMLInputElement[]) {
    return fields.filter(
      (field) => this.takesAPassword(field) && isInSight(field),
    );
  }

  askForAPassword() {
    return (
      this.passwordsInSightAmong([...document.querySelectorAll("input")])
        .length > 0
    );
  }

  forANewPassword({ form }: HTMLInputElement) {
    const passwords = this.passwordsInSightAmong(
      [...document.querySelectorAll("input")].filter(
        (field) => field.form === form,
      ),
    );
    const fields = fieldsForTheNewAmong(passwords, markOfThePassword);
    return { fields, isAChange: passwords.length > fields.length };
  }

  userNameBeside(password: HTMLInputElement) {
    const fields = fieldsBeside(password);
    return markedUserName(fields) ?? this.nameBefore(password, fields) ?? "";
  }

  private nameBefore(password: HTMLInputElement, fields: HTMLInputElement[]) {
    return fields.findLast(
      (field) =>
        isATextField(field) &&
        !this.hasThePasswordType(field) &&
        field.value !== "" &&
        comesBefore(field, password) &&
        isInSight(field),
    )?.value;
  }

  loginBeside(pressed: Element) {
    const fields = fieldsBeside(pressed);
    const marked = markedUserName(fields);
    const passwords = this.passwordsInSightAmong(fields).filter(
      (field) => field.value !== "",
    );
    const [first] = passwords;
    const username =
      marked ??
      (first && this.nameBefore(first, fields)) ??
      this.nameOfTheStepBefore;
    this.nameOfTheStepBefore = marked ?? this.nameOfTheStepBefore;
    if (first === undefined) return null;
    return {
      passwords: passwords.map((field) => ({
        value: field.value,
        isNew: isMarkedAs(field, "new-password"),
      })),
      username,
    } satisfies VaultLoginInTheFields;
  }
}
