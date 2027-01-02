import { UsesInThePopup } from "chrome-vault/popup/uses";
import { entriesAfter } from "chrome-vault/src/changed-entries";
import type {
  ChangeOfEntries,
  ChangedEntries,
} from "chrome-vault/src/changed-entries";
import { connectedDeviceOf } from "chrome-vault/src/connection";
import type { OpenVault } from "chrome-vault/src/connection";
import {
  changeTheEntriesOf,
  furtherFilesOfThisDevice,
} from "chrome-vault/src/further-files";
import type { FurtherFile } from "chrome-vault/src/further-files";
import { settingsOfTheKeysOn } from "chrome-vault/src/kept-settings-of-the-keys";
import { issuersOfADevice } from "chrome-vault/src/keys-to-change";
import type { IssuersOfADevice } from "chrome-vault/src/keys-to-change";
import { usesAskedOfTheBackground } from "chrome-vault/src/messages-of-the-uses";
import { entriesInUse } from "chrome-vault/src/moves";
import {
  accountsOnThisDevice,
  nameOfTheAccountOf,
} from "chrome-vault/src/names-of-the-accounts";
import { companiesOnThisDevice } from "chrome-vault/src/places-of-an-entry";
import type { CompanyOnThisDevice } from "chrome-vault/src/places-of-an-entry";
import { recipesOfADevice, recipesOfTheBuild } from "chrome-vault/src/recipes";
import type { RecipesOfADevice } from "chrome-vault/src/recipes";
import { noSettingsOfAnOwner } from "chrome-vault/src/settings-of-the-keys";
import type { SettingsOfTheOwners } from "chrome-vault/src/settings-of-the-keys";
import { updateVault } from "chrome-vault/src/store";
import { issuersOfThisDevice } from "chrome-vault/src/this-device";
import type { Entry, Vault } from "chrome-vault/src/vault";
import { wordsOfTheShopsOn } from "chrome-vault/src/words-of-the-shops";

interface KeptFile {
  holder: OpenVault;
  change: (change: ChangeOfEntries) => Promise<ChangedEntries>;
}

interface ServedChanges {
  recipes: RecipesOfADevice | null;
  issuers: IssuersOfADevice | null;
}

export interface EntryInAFile {
  file: FileInThePopup;
  entry: Entry;
}

const noChangeIsServed = {
  recipes: null,
  issuers: null,
} satisfies ServedChanges;

export class FileInThePopup {
  readonly account: string;
  readonly isTheFirst: boolean;
  readonly uses = new UsesInThePopup({
    held: () => this.issuers,
    now: () => new Date(),
  });
  entries = new Array<Entry>();
  companies = new Array<CompanyOnThisDevice>();
  settings: SettingsOfTheOwners = noSettingsOfAnOwner;
  recipes: RecipesOfADevice | null = null;
  issuers: IssuersOfADevice | null = null;
  isConnected = false;
  private readonly kept: KeptFile;

  constructor(kept: KeptFile, account: string, isTheFirst: boolean) {
    this.kept = kept;
    this.account = account;
    this.isTheFirst = isTheFirst;
  }

  get vault() {
    return this.kept.holder.vault;
  }

  async read(entries: Entry[], { recipes, issuers }: ServedChanges) {
    const { holder } = this.kept;
    this.recipes = recipes;
    this.issuers = issuers;
    this.companies = await companiesOnThisDevice(holder);
    this.isConnected = (await connectedDeviceOf(holder)) !== null;
    await this.readTheSettings();
    await this.take(entries);
    return this;
  }

  async readTheComputers() {
    if (!this.isConnected || !this.uses.holdsAKey()) return;
    this.uses.takeTheComputers({ kind: "reading" });
    this.uses.takeTheComputers(
      await usesAskedOfTheBackground(this.isTheFirst ? null : this.vault),
    );
  }

  async readTheSettings() {
    this.settings = await settingsOfTheKeysOn(this.kept.holder);
  }

  async change(change: ChangeOfEntries) {
    const { entries, isChanged } = await this.kept.change(change);
    await this.take(entries);
    return isChanged;
  }

  async entryAsItStands(id: string) {
    await this.change((entries) => entries);
    return this.entries.find((entry) => entry.id === id) ?? null;
  }

  private async take(entries: Entry[]) {
    this.entries = entriesInUse(entries);
    await this.uses.take(this.entries);
  }
}

async function changesServedOn(first: OpenVault) {
  const words = await wordsOfTheShopsOn(first);
  return {
    recipes: recipesOfADevice(words, await recipesOfTheBuild()),
    issuers: issuersOfADevice(words, issuersOfThisDevice),
  } satisfies ServedChanges;
}

const theFirstFile = (holder: OpenVault) =>
  ({
    holder,
    change: (change) =>
      entriesAfter<Vault>(updateVault, holder.keyOfTheFile, change),
  }) satisfies KeptFile;

const aFurtherFile = ({ holder }: FurtherFile) =>
  ({
    holder,
    change: (change) => changeTheEntriesOf({ holder }, change),
  }) satisfies KeptFile;

export async function filesOfThePopup(holder: OpenVault, entries: Entry[]) {
  const { files, isOneMissing } = await furtherFilesOfThisDevice();
  const accounts = await accountsOnThisDevice(holder, files);
  const nameOf = (each: OpenVault) => nameOfTheAccountOf(each, accounts);
  const first = new FileInThePopup(theFirstFile(holder), nameOf(holder), true);
  await first.read(entries, await changesServedOn(holder));
  const further = await Promise.all(
    files.map((file) =>
      new FileInThePopup(aFurtherFile(file), nameOf(file.holder), false).read(
        file.entries,
        noChangeIsServed,
      ),
    ),
  );
  return { files: [first, ...further], isOneMissing };
}
