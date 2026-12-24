import {
  agreementsOf,
  agreementsOfTheCompanies,
  digestOf,
} from "chrome-vault/src/agreements";
import { connectedDeviceOf } from "chrome-vault/src/connection";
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
import { loginsToChange } from "chrome-vault/src/logins-to-change";
import type { LoginToChange } from "chrome-vault/src/logins-to-change";
import type { WhatAMatchReached } from "chrome-vault/src/match";
import { isOverTheSize } from "chrome-vault/src/match-plan";
import { entriesInUse, entryAtTheEndOf } from "chrome-vault/src/moves";
import { newPasswordFor } from "chrome-vault/src/new-password";
import { companiesOnThisDevice } from "chrome-vault/src/places-of-an-entry";
import type { RecipesOfABuild } from "chrome-vault/src/recipes";
import { StepsOfAChange } from "chrome-vault/src/steps-of-a-change";
import type {
  ClockOfAChange,
  StandOfTheLogin,
  TabOfAChange,
} from "chrome-vault/src/steps-of-a-change";
import { Stopped } from "chrome-vault/src/stopped";
import { isKey } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";
import { plain } from "code-checks/values/kind";

export interface DeviceOfTheChanges extends DeviceWithAFile, ClockOfAChange {
  local: StorageOfAConnection;
  recipes: () => Promise<RecipesOfABuild>;
  hasAServer: () => Promise<boolean>;
  match: () => Promise<WhatAMatchReached>;
  tab: () => TabOfAChange;
}

interface OpenedVault {
  holder: OpenVault;
  wasConnected: boolean;
}

interface WhereToChange {
  vault: OpenedVault;
  isConnected: boolean;
  recipes: RecipesOfABuild;
}

type Settling = "begins" | "gives-way" | "refused";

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
    holder: {
      kind: "open",
      keyOfTheFile,
      vault: opened.vault.id,
      storage: device.local,
      hasAServer: await device.hasAServer(),
    },
    wasConnected: opened.vault.connectedAt !== undefined,
  } satisfies OpenedVault;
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
    if (this.where.isConnected) {
      const settling = await this.settlesWithTheAccount();
      if (settling === "refused") await this.fails(null);
      if (settling === "gives-way") await this.takesItOut();
      if (settling !== "begins") return;
    }
    const tab = this.device.tab();
    try {
      await this.goesThroughTheStepsIn(tab);
    } finally {
      await tab.close();
    }
  }

  private file() {
    return new FileOfAMatch(this.device, this.where.vault.holder.vault);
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
        this.where.recipes,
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
      return "begins" satisfies Settling;
    return reached.notTaken.includes(login.id) || isOverTheSize(login)
      ? ("refused" satisfies Settling)
      : ("gives-way" satisfies Settling);
  }

  private async agreedDigestOf({ id, company }: Entry) {
    const { holder } = this.where.vault;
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
    return (await companiesOnThisDevice(this.where.vault.holder)).some(
      (each) => each.company === company && each.isShared,
    );
  }
}

export async function takeOutWhatPassed(device: DeviceOfTheChanges) {
  const opened = await openedOn(device);
  if (opened === null) return;
  const now = new Date(plain(device.now()));
  await new FileOfAMatch(device, opened.holder.vault).change(async (entries) =>
    changedEntries(
      entries,
      entries.map((entry) => withoutWhatPassed(entry, now)),
    ),
  );
}

async function firstToChange(
  device: DeviceOfTheChanges,
  { vault, isConnected, recipes }: WhereToChange,
) {
  const due = async () =>
    loginsToChange(
      await new FileOfAMatch(device, vault.holder.vault).entries(),
      recipes,
      new Date(plain(device.now())),
    );
  const logins = await due();
  if (!isConnected)
    return logins.find(({ login }) => login.company === undefined);
  if (logins.length === 0) return undefined;
  const reached = await device.match();
  if (!reached.isEnded) return undefined;
  return (await due()).find(
    ({ login: { company } }) =>
      company === undefined || reached.companies.includes(company),
  );
}

export async function changeWhatIsDue(device: DeviceOfTheChanges) {
  const vault = await openedOn(device);
  if (vault === null) return;
  const isConnected = (await connectedDeviceOf(vault.holder)) !== null;
  if (vault.wasConnected && !isConnected) return;
  const where = {
    vault,
    isConnected,
    recipes: await device.recipes(),
  } satisfies WhereToChange;
  const first = await firstToChange(device, where);
  if (first === undefined) return;
  await new ChangeOfAPassword(device, where, first).run();
}
