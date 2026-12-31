import type {
  EntryInAFile,
  FileInThePopup,
} from "chrome-vault/popup/files-in-the-popup";
import {
  descriptionOfThePlace,
  labelOfThePlace,
  placeOfThePersonAlone,
  placesFor,
} from "chrome-vault/src/places-of-an-entry";
import type { PlaceOfAnEntry } from "chrome-vault/src/places-of-an-entry";
import { $, h, requiredElement } from "chrome-vault/src/ui";

export interface PlaceInAFile {
  file: FileInThePopup;
  company: string | null;
}

interface OfferedPlace extends PlaceInAFile {
  name: string;
}

const valueOf = ({ file, company }: PlaceInAFile) =>
  file.isTheFirst
    ? (company ?? "")
    : (`${file.vault}/${company ?? ""}` as const);

const nameBesideOtherAccounts = (
  { company, name }: PlaceOfAnEntry,
  { account, isTheFirst }: FileInThePopup,
) =>
  company !== null && isTheFirst ? name : (`${name} (${account})` as const);

function placesIn(file: FileInThePopup, edited: EntryInAFile | null) {
  const places = placesFor(
    edited?.file === file ? edited.entry : null,
    file.companies,
  );
  return places.length === 0 ? [placeOfThePersonAlone] : places;
}

const placesInEach = (files: FileInThePopup[], edited: EntryInAFile | null) =>
  files.flatMap((file) =>
    placesIn(file, edited).map(
      (place) =>
        ({
          file,
          company: place.company,
          name:
            files.length === 1
              ? place.name
              : nameBesideOtherAccounts(place, file),
        }) satisfies OfferedPlace,
    ),
  );

export class PlacesOnTheEditScreen {
  private readonly list = requiredElement(HTMLSelectElement, "#edit-place");
  private offered = new Array<OfferedPlace>();

  constructor(whenAnotherIsChosen: () => void) {
    $("#edit-place-label").textContent = labelOfThePlace;
    $("#edit-place-hint").textContent = descriptionOfThePlace;
    this.list.addEventListener("change", whenAnotherIsChosen);
  }

  show(files: FileInThePopup[], edited: EntryInAFile | null) {
    this.offered = placesInEach(files, edited);
    $("#edit-place-field").hidden = this.offered.length === 1;
    $("#edit-place-hint").hidden = this.offered.every(
      ({ company }) => company === null,
    );
    this.list.replaceChildren(
      ...this.offered.map((place) =>
        h("option", { value: valueOf(place) }, place.name),
      ),
    );
    const [first] = files;
    const file = edited?.file ?? first;
    if (file === undefined) return;
    this.list.value = valueOf({ file, company: edited?.entry.company ?? null });
  }

  chosen() {
    const place = this.offered.find(
      (each) => valueOf(each) === this.list.value,
    );
    if (place === undefined) throw new Error("the list has no such place");
    return place satisfies PlaceInAFile;
  }
}
