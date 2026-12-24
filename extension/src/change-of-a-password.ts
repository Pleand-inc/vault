import {
  agreementsOf,
  agreementsOfTheCompanies,
  digestOf,
} from "chrome-vault/src/agreements";
import type {
  OpenVault,
  StorageOfAConnection,
} from "chrome-vault/src/connection";
import {
  isSetting,
  passwordBeingSetIn,
  withAFailure,
  withAPasswordBeingSet,
  withTheNewPassword,
  withoutThePasswordBeingSet,
  withoutWhatPassed,
} from "chrome-vault/src/fields-of-a-change";
import type { PasswordBeingSet } from "chrome-vault/src/fields-of-a-change";
import { FileOfAMatch, openedFileOf } from "chrome-vault/src/file-of-a-match";
import type { DeviceWithAFile } from "chrome-vault/src/file-of-a-match";
import { moment } from "chrome-vault/src/kinds-of-numbers";
import type { Step } from "chrome-vault/src/kinds-of-numbers";
import {
  loginsToChange,
  servedChangeOf,
} from "chrome-vault/src/logins-to-change";
import type { LoginToChange } from "chrome-vault/src/logins-to-change";
import type { WhatAMatchReached } from "chrome-vault/src/match";
import { isOverTheSize } from "chrome-vault/src/match-plan";
import { entriesInUse, entryAtTheEndOf } from "chrome-vault/src/moves";
import { newPasswordFor } from "chrome-vault/src/new-password";
import { companiesOnThisDevice } from "chrome-vault/src/places-of-an-entry";
import { recipesOfADevice } from "chrome-vault/src/recipes";
import type { Recipes } from "chrome-vault/src/recipes";
import { StepsOfAChange } from "chrome-vault/src/steps-of-a-change";
import type {
  ClockOfAChange,
  StandOfTheLogin,
  TabOfAChange,
} from "chrome-vault/src/steps-of-a-change";
import { Stopped } from "chrome-vault/src/stopped";
import { isKey } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";
import { wordsOfTheShopsOn } from "chrome-vault/src/words-of-the-shops";
import type { WordsOfTheShops } from "chrome-vault/src/words-of-the-shops";
import { plain } from "code-checks/values/kind";

export interface DeviceOfTheChanges extends DeviceWithAFile, ClockOfAChange {
  local: StorageOfAConnection;
  recipes: () => Promise<Recipes>;
  match: () => Promise<WhatAMatchReached>;
  tab: () => TabOfAChange;
}

interface WhereToChange {
  holder: OpenVault;
  built: Recipes;
  words: WordsOfTheShops | null;
}

type Settling = "begins" | "gives-way" | "refused";

const noWordYet = new Array<string>() satisfies WordsOfTheShops;

const changedEntries = (before: Entry[], after: Entry[]) => ({
  entries: after,
  isChanged:
    after.length !== before.length ||
    after.some((entry, at) => entry !== before[at]),
});

function isAsFound(entries: Entry[], found: Entry, set: PasswordBeingSet) {
  const login = entriesInUse(entries).find(({ id }) => id === found.id);
  if (login === undefined) return false;
  const being = passwordBeingSetIn(login);
  return (
    login.change !== undefined &&
    login.url === found.url &&
    login.username === found.username &&
    login.password === found.password &&
    being?.password === set.password &&
    being.since === set.since
  );
}

async function openedOn(device: DeviceOfTheChanges) {
  const keyOfTheFile = await device.keyOfTheFile();
  if (keyOfTheFile === null) return null;
  const opened = await openedFileOf(device, keyOfTheFile);
  if (opened === null) return null;
  return {
    kind: "open",
    keyOfTheFile,
    vault: opened.vault.id,
    storage: device.local,
  } satisfies OpenVault;
}

class ChangeOfAPassword {
  private readonly device: DeviceOfTheChanges;
  private readonly where: WhereToChange;
  private readonly found: Entry;
  private readonly recipe: LoginToChange["recipe"];
  private readonly set: PasswordBeingSet;

  constructor(
    device: DeviceOfTheChanges,
    where: WhereToChange,
    { login, recipe }: LoginToChange,
  ) {
    this.device = device;
    this.where = where;
    this.found = login;
    this.recipe = recipe;
    this.set = {
      password: newPasswordFor(recipe.password),
      since: new Date(plain(device.now())).toISOString(),
    };
  }

  async run() {
    if (!(await this.begins())) return;
    const settling = await this.settlesWithTheAccount();
    if (settling === "refused") await this.fails(null);
    if (settling === "gives-way") await this.takesItOut();
    if (settling !== "begins") return;
    const tab = this.device.tab();
    try {
      await this.goesThroughTheStepsIn(tab);
    } finally {
      await tab.close();
    }
  }

  private file() {
    return new FileOfAMatch(this.device, this.where.holder.vault);
  }

  private now() {
    return new Date(plain(this.device.now()));
  }

  private changes(next: (entries: Entry[]) => Entry[]) {
    return this.file().change(async (entries) =>
      changedEntries(entries, next(entries)),
    );
  }

  private async begins() {
    const { isChanged } = await this.changes((entries) => {
      const isStillDue = loginsToChange(
        entries,
        recipesOfADevice(this.where.words, this.where.built),
        this.now(),
      ).some(({ login }) => login.id === this.found.id);
      return isStillDue
        ? entries.map((entry) =>
            entry.id === this.found.id
              ? withAPasswordBeingSet(entry, this.set)
              : entry,
          )
        : entries;
    });
    return isChanged;
  }

  private async settlesWithTheAccount() {
    const reached = await this.device.match();
    const entries = await this.file().entries();
    if (!isAsFound(entries, this.found, this.set))
      return "gives-way" satisfies Settling;
    const login = entries.find(({ id }) => id === this.found.id);
    if (login === undefined) return "gives-way" satisfies Settling;
    if ((await this.agreedDigestOf(login)) === (await digestOf(login)))
      return this.isServedBy(reached.wordsOfTheShops)
        ? ("begins" satisfies Settling)
        : ("gives-way" satisfies Settling);
    return reached.notTaken.includes(login.id) || isOverTheSize(login)
      ? ("refused" satisfies Settling)
      : ("gives-way" satisfies Settling);
  }

  private isServedBy(words: WordsOfTheShops | null) {
    return (
      servedChangeOf(this.found, recipesOfADevice(words, this.where.built)) !==
      null
    );
  }

  private async agreedDigestOf({ id, company }: Entry) {
    const { holder } = this.where;
    const agreements =
      company === undefined
        ? await agreementsOf(holder)
        : (await agreementsOfTheCompanies(holder))[company];
    return agreements?.[id]?.digest;
  }

  private async goesThroughTheStepsIn(tab: TabOfAChange) {
    const { username = "", password } = this.found;
    const end = await new StepsOfAChange({
      now: this.device.now,
      wait: this.device.wait,
      recipe: this.recipe,
      values: {
        userName: username,
        presentPassword: password,
        newPassword: this.set.password,
      },
      since: moment.of(Date.parse(this.set.since)),
      tab,
      isOpen: async () => (await this.device.keyOfTheFile()) !== null,
      standOfTheLogin: () => this.standOfTheLogin(),
    }).run();
    if (end.kind === "failed") await this.fails(end.step);
    if (end.kind === "another-login") await this.takesItOut();
    if (end.kind === "taken") await this.writesTheNewPassword();
  }

  private async standOfTheLogin() {
    try {
      return isAsFound(await this.file().entries(), this.found, this.set)
        ? ("as-found" satisfies StandOfTheLogin)
        : ("another" satisfies StandOfTheLogin);
    } catch (error) {
      if (!(error instanceof Stopped)) throw error;
      return "not-readable" satisfies StandOfTheLogin;
    }
  }

  private withoutIt(entries: Entry[]) {
    return entries.map((entry) =>
      isSetting(entry, this.set.password)
        ? withoutThePasswordBeingSet(entry, this.now())
        : entry,
    );
  }

  private takesItOut() {
    return this.changes((entries) => this.withoutIt(entries));
  }

  private fails(step: Step | null) {
    const at = this.now();
    return this.changes((entries) =>
      this.withoutIt(
        isAsFound(entries, this.found, this.set)
          ? entries.map((entry) =>
              entry.id === this.found.id
                ? withAFailure(entry, { at, step })
                : entry,
            )
          : entries,
      ),
    );
  }

  private async writesTheNewPassword() {
    const mayBeAddedAgain = await this.sharesTheCompanyOfTheLogin();
    await this.changes((entries) => {
      const login = entryAtTheEndOf(this.found.id, entries);
      const written = entries.map((entry) => {
        const isTheLogin =
          entry === login &&
          !isKey(entry) &&
          entry.password !== this.set.password;
        return isTheLogin || isSetting(entry, this.set.password)
          ? withTheNewPassword(entry, this.set, this.now())
          : entry;
      });
      const isThere = written.some(
        ({ password }) => password === this.set.password,
      );
      return isThere || !mayBeAddedAgain
        ? written
        : [...written, this.loginAddedAgainTo(entries)];
    });
  }

  private loginAddedAgainTo(entries: Entry[]) {
    const isTaken = entries.some(({ id }) => id === this.found.id);
    return {
      ...withTheNewPassword(this.found, this.set, this.now()),
      id: isTaken ? globalThis.crypto.randomUUID() : this.found.id,
    } satisfies Entry;
  }

  private async sharesTheCompanyOfTheLogin() {
    const { company } = this.found;
    if (company === undefined) return true;
    return (await companiesOnThisDevice(this.where.holder)).some(
      (each) => each.company === company && each.isShared,
    );
  }
}

export async function takeOutWhatPassed(device: DeviceOfTheChanges) {
  const holder = await openedOn(device);
  if (holder === null) return;
  const now = new Date(plain(device.now()));
  await new FileOfAMatch(device, holder.vault).change(async (entries) =>
    changedEntries(
      entries,
      entries.map((entry) => withoutWhatPassed(entry, now)),
    ),
  );
}

export async function changeWhatIsDue(device: DeviceOfTheChanges) {
  const holder = await openedOn(device);
  if (holder === null) return;
  const built = await device.recipes();
  const dueBy = async (words: WordsOfTheShops | null) =>
    loginsToChange(
      await new FileOfAMatch(device, holder.vault).entries(),
      recipesOfADevice(words, built),
      new Date(plain(device.now())),
    );
  const kept = await wordsOfTheShopsOn(holder);
  if ((await dueBy(kept ?? noWordYet)).length === 0) return;
  const reached = await device.match();
  const first = (await dueBy(reached.wordsOfTheShops)).find(
    ({ login: { company } }) =>
      company === undefined || reached.companies.includes(company),
  );
  if (first === undefined) return;
  await new ChangeOfAPassword(
    device,
    { holder, built, words: reached.wordsOfTheShops },
    first,
  ).run();
}
