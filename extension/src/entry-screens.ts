import type { ChangeOfEntries } from "chrome-vault/src/changed-entries";
import { withTheChoiceForAKey } from "chrome-vault/src/choice-of-a-key-change";
import type { ChoiceForAKey } from "chrome-vault/src/choice-of-a-key-change";
import {
  changeIn,
  passwordBeingSetIn,
  withThePresentPassword,
  withTheNewPassword,
  withoutTheChange,
  withoutTheFailure,
  withoutWhatAChangeLeft,
} from "chrome-vault/src/fields-of-a-change";
import type { Change } from "chrome-vault/src/fields-of-a-change";
import {
  nameOfTheRecipeFor,
  servedChangeOf,
} from "chrome-vault/src/logins-to-change";
import { entriesInUse } from "chrome-vault/src/moves";
import type { RecipesOfADevice } from "chrome-vault/src/recipes";
import { normalizeSiteUrl, siteLabel } from "chrome-vault/src/site";
import type { Fillability } from "chrome-vault/src/site";
import { withTypeAndConfirmation } from "chrome-vault/src/type-and-confirmation";
import type { TypeAndConfirmation } from "chrome-vault/src/type-and-confirmation";
import { isKey } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";

export type EntryControl =
  | "fill"
  | "copy-username"
  | "reveal-password"
  | "edit-address"
  | "edit-username";

export type EntryForm = Required<
  Pick<Entry, "title" | "url" | "username" | "notes" | "password">
>;

export type ChosenPeriod = "as-it-stood" | "off" | Change["days"];

export interface ChoiceOfAChange extends ChoiceForAKey {
  recipes: RecipesOfADevice | null;
}

export interface FormWithAPlace extends EntryForm {
  company: string | null;
  change: ChoiceOfAChange;
  typeAndConfirmation: TypeAndConfirmation;
}

export interface AnswerOfAPerson {
  id: string;
  unsure: string;
  isTaken: boolean;
}

export function periodOfTheChange(
  entry: Entry,
  recipes: RecipesOfADevice | null,
) {
  if (nameOfTheRecipeFor(entry, recipes) === null) return null;
  return (
    servedChangeOf(entry, recipes)?.change.days ??
    ("off" satisfies ChosenPeriod)
  );
}

export const nameInTheList = (entry: Entry) =>
  entry.title || siteLabel(entry.url);

export const inTheOrderOfTheList = (one: Entry, other: Entry) =>
  nameInTheList(one).localeCompare(nameInTheList(other), "ko");

export function listControls(entry: Entry, fit: Fillability) {
  const controls = new Array<EntryControl>();
  if (fit === "ok") controls.push("fill");
  if (entry.username) controls.push("copy-username");
  return controls;
}

export function editControls(entry: Entry) {
  const controls = new Array<EntryControl>();
  if (isKey(entry)) return controls;
  if (entry.password !== "") controls.push("reveal-password");
  controls.push("edit-address", "edit-username");
  return controls;
}

export function addressOfTheForm(entry: Entry | undefined, typed: string) {
  if (
    entry &&
    (!editControls(entry).includes("edit-address") ||
      typed === entryAddress(entry))
  )
    return entry.url ?? "";
  return typed ? normalizeSiteUrl(typed) : "";
}

export function entryAddress(entry: Entry) {
  if (isKey(entry)) return entry.url ?? "";
  return siteLabel(entry.url);
}

export function entrySubtitle(entry: Entry) {
  if (isKey(entry)) return entryAddress(entry);
  return [entry.username, entryAddress(entry)].filter(Boolean).join(" · ");
}

function changedTexts(entry: Entry, form: EntryForm) {
  const controls = editControls(entry);
  return {
    ...(form.title !== (entry.title ?? "") && { title: form.title }),
    ...(form.notes !== (entry.notes ?? "") && { notes: form.notes }),
    ...(controls.includes("edit-address") &&
      form.url !== (entry.url ?? "") && { url: form.url }),
    ...(controls.includes("edit-username") &&
      form.username !== (entry.username ?? "") && { username: form.username }),
  };
}

function withTheChoice(entry: Entry, change: ChoiceOfAChange) {
  if (isKey(entry)) return withTheChoiceForAKey(entry, change);
  const { chosen, recipes } = change;
  if (recipes === null) return entry;
  const recipe = nameOfTheRecipeFor(entry, recipes);
  if (chosen === "as-it-stood")
    return entry.change === undefined ||
      (recipe !== null && changeIn(entry)?.recipe === recipe)
      ? entry
      : withoutTheChange(entry);
  if (chosen === "off" || recipe === null) return withoutTheChange(entry);
  return {
    ...withoutTheFailure(entry),
    change: { recipe, days: chosen } satisfies Change,
  } satisfies Entry;
}

function editedEntry(
  entry: Entry,
  { change, typeAndConfirmation, ...form }: Omit<FormWithAPlace, "company">,
  now: string,
) {
  const isAnotherPassword =
    form.password !== "" && form.password !== entry.password;
  const edited = {
    ...(isAnotherPassword ? withoutWhatAChangeLeft(entry, now) : entry),
    ...changedTexts(entry, form),
    password: form.password || entry.password,
    updatedAt: now,
  } satisfies Entry;
  return withTypeAndConfirmation(
    withTheChoice(edited, change),
    typeAndConfirmation,
  );
}

export function withTheUnsurePasswordSettled(
  entries: Entry[],
  { id, unsure, isTaken }: AnswerOfAPerson,
  now: Date,
) {
  const login = entries.find((entry) => entry.id === id);
  const set = login && passwordBeingSetIn(login);
  if (!set || set.password !== unsure) return entries;
  const settled = isTaken
    ? withTheNewPassword(login, set, now)
    : withThePresentPassword(login, set, now);
  return entries.map((entry) => (entry === login ? settled : entry));
}

const keptAt = (company: string | null) =>
  company === null ? {} : { company };

function movedEntry(entry: Entry, company: string | null) {
  const { company: _, movedTo: __, ...rest } = entry;
  return {
    ...rest,
    id: crypto.randomUUID(),
    ...keptAt(company),
  } satisfies Entry;
}

export const entryForAnotherAccount = (
  entry: Entry,
  { company, ...form }: FormWithAPlace,
) => movedEntry(editedEntry(entry, form, new Date().toISOString()), company);

export const forTheEntryInUse =
  (id: string, change: ChangeOfEntries) => (entries: Entry[]) =>
    entriesInUse(entries).some((entry) => entry.id === id)
      ? change(entries)
      : entries;

export function saveEntry(
  entries: Entry[],
  id: string | null,
  { company, ...form }: FormWithAPlace,
) {
  const now = new Date().toISOString();
  const { change: _, typeAndConfirmation: __, ...texts } = form;
  if (id === null)
    return [
      ...entries,
      {
        id: crypto.randomUUID(),
        ...texts,
        createdAt: now,
        updatedAt: now,
        ...keptAt(company),
      } satisfies Entry,
    ];
  return entries.flatMap((entry) => {
    if (entry.id !== id) return [entry];
    const edited = editedEntry(entry, form, now);
    if ((entry.company ?? null) === company) return [edited];
    const moved = movedEntry(edited, company);
    return [{ ...entry, movedTo: moved.id } satisfies Entry, moved];
  });
}
