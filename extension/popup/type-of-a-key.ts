import { isConfirmation, typesOfAKey } from "chrome-vault/src/asked-keys";
import type { ImportanceOfTheTypes } from "chrome-vault/src/asked-keys";
import {
  bothAsTheyStood,
  confirmationAtWhichItStands,
  isAskedAsTheTypeSays,
  takesAType,
  typeAtWhichItStands,
} from "chrome-vault/src/type-and-confirmation";
import type {
  OfferedConfirmation,
  OfferedType,
  TypeAndConfirmation,
} from "chrome-vault/src/type-and-confirmation";
import { $, h, requiredElement } from "chrome-vault/src/ui";
import type { Entry } from "chrome-vault/src/vault";
import {
  asTheTypeSays,
  importantKey,
  namesOfTheTypes,
  usualKey,
  withoutAType,
} from "chrome-vault/src/words-of-the-types";

interface ShownKey {
  key: Entry;
  isOfAnImportantType: ImportanceOfTheTypes;
  type: OfferedType;
  confirmation: OfferedConfirmation;
}

const optionOf = (value: OfferedType | OfferedConfirmation, name: string) =>
  h("option", { value }, name);

const typeChosenIn = ({ value }: HTMLSelectElement) =>
  typesOfAKey.find((type) => type === value) ?? ("none" satisfies OfferedType);

const confirmationChosenIn = ({ value }: HTMLSelectElement) =>
  isConfirmation(value) ? value : ("as-the-type" satisfies OfferedConfirmation);

export class TypeOnTheEditScreen {
  private readonly types = requiredElement(HTMLSelectElement, "#edit-type");
  private readonly confirmations = requiredElement(
    HTMLSelectElement,
    "#edit-confirmation",
  );
  private readonly asTheType = optionOf("as-the-type", "");
  private shown: ShownKey | null = null;

  constructor() {
    this.types.replaceChildren(
      optionOf("none", withoutAType),
      ...typesOfAKey.map((type) => optionOf(type, namesOfTheTypes[type])),
    );
    this.confirmations.replaceChildren(
      this.asTheType,
      optionOf("important", importantKey),
      optionOf("usual", usualKey),
    );
    this.types.addEventListener("change", () => this.sayWhatTheTypeGives());
  }

  show(entry: Entry | null, isOfAnImportantType: ImportanceOfTheTypes) {
    this.shown =
      entry !== null && takesAType(entry)
        ? {
            key: entry,
            isOfAnImportantType,
            type: typeAtWhichItStands(entry),
            confirmation: confirmationAtWhichItStands(entry),
          }
        : null;
    $("#edit-type-field").hidden = this.shown === null;
    $("#edit-confirmation-field").hidden = this.shown === null;
    if (this.shown === null) return;
    this.types.value = this.shown.type;
    this.confirmations.value = this.shown.confirmation;
    this.sayWhatTheTypeGives();
  }

  chosen() {
    if (this.shown === null) return bothAsTheyStood;
    const type = typeChosenIn(this.types);
    const confirmation = confirmationChosenIn(this.confirmations);
    return {
      type: type === this.shown.type ? "as-it-stood" : type,
      confirmation:
        confirmation === this.shown.confirmation ? "as-it-stood" : confirmation,
    } satisfies TypeAndConfirmation;
  }

  private sayWhatTheTypeGives() {
    if (this.shown === null) return;
    const { key, isOfAnImportantType } = this.shown;
    const type = typeChosenIn(this.types);
    this.asTheType.textContent = asTheTypeSays(
      isAskedAsTheTypeSays(key, type, isOfAnImportantType),
    );
  }
}
