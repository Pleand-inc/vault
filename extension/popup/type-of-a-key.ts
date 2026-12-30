import { isConfirmation, typesOfAKey } from "chrome-vault/src/asked-keys";
import {
  importanceBy,
  noSettingsOfAnOwner,
  settingsForAKeyBy,
} from "chrome-vault/src/settings-of-the-keys";
import type { SettingsOfTheOwners } from "chrome-vault/src/settings-of-the-keys";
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
  type: OfferedType;
  confirmation: OfferedConfirmation;
}

const optionOf = (value: OfferedType | OfferedConfirmation, name: string) =>
  h("option", { value }, name);

const typeChosenIn = ({ value }: HTMLSelectElement) =>
  typesOfAKey.find((type) => type === value) ?? ("none" satisfies OfferedType);

const confirmationChosenIn = ({ value }: HTMLSelectElement) =>
  isConfirmation(value) ? value : ("as-the-type" satisfies OfferedConfirmation);

function keptAt(key: Entry, place: string) {
  const { company: _, ...keyOfThePerson } = key;
  return place === ""
    ? keyOfThePerson
    : ({ ...keyOfThePerson, company: place } satisfies Entry);
}

export class TypeOnTheEditScreen {
  private readonly types = requiredElement(HTMLSelectElement, "#edit-type");
  private readonly confirmations = requiredElement(
    HTMLSelectElement,
    "#edit-confirmation",
  );
  private readonly places = requiredElement(HTMLSelectElement, "#edit-place");
  private readonly asTheType = optionOf("as-the-type", "");
  private settings: SettingsOfTheOwners = noSettingsOfAnOwner;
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
    for (const list of [this.types, this.places])
      list.addEventListener("change", () => this.sayWhatTheTypeGives());
  }

  follow(settings: SettingsOfTheOwners) {
    this.settings = settings;
    this.sayWhatTheTypeGives();
  }

  show(entry: Entry | null) {
    this.shown =
      entry !== null && takesAType(entry)
        ? {
            key: entry,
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
    this.asTheType.textContent = asTheTypeSays(
      isAskedAsTheTypeSays(
        keptAt(this.shown.key, this.places.value),
        typeChosenIn(this.types),
        importanceBy(settingsForAKeyBy(this.settings)),
      ),
    );
  }
}
