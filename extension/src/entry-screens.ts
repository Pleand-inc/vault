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
import { withoutTheMarkOfThePassword } from "chrome-vault/src/marks-of-an-entry";
import { entriesInUse } from "chrome-vault/src/moves";
import type { RecipesOfADevice } from "chrome-vault/src/recipes";
import { normalizeSiteUrl, siteLabel } from "chrome-vault/src/site";
import type { Fillability } from "chrome-vault/src/site";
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

export interface ChoiceOfAChange {
  chosen: ChosenPeriod;
  recipes: RecipesOfADevice | null;
}

export interface FormWithAPlace extends EntryForm {
  company: string | null;
  change: ChoiceOfAChange;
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

function withoutWhatThePasswordLeft(entry: Entry, now: string) {
  return isKey(entry)
    ? withoutTheMarkOfThePassword(entry)
    : withoutWhatAChangeLeft(entry, now);
}

function withTheChoice(entry: Entry, { chosen, recipes }: ChoiceOfAChange) {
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
  { change, ...form }: Omit<FormWithAPlace, "company">,
  now: string,
) {
  const isAnotherPassword =
    form.password !== "" && form.password !== entry.password;
  const edited = {
    ...(isAnotherPassword ? withoutWhatThePasswordLeft(entry, now) : entry),
    ...changedTexts(entry, form),
    password: form.password || entry.password,
    updatedAt: now,
  } satisfies Entry;
  return withTheChoice(edited, change);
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

export const forTheEntryInUse =
  (id: string, change: (entries: Entry[]) => Entry[]) => (entries: Entry[]) =>
    entriesInUse(entries).some((entry) => entry.id === id)
      ? change(entries)
      : entries;

export function saveEntry(
  entries: Entry[],
  id: string | null,
  { company, ...form }: FormWithAPlace,
) {
  const now = new Date().toISOString();
  const { change: _change, ...texts } = form;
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
