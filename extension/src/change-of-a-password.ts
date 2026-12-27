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
import {
  FileOfAChange,
  isInAPlaceReached,
  openedOn,
} from "chrome-vault/src/file-of-a-change";
import type { DeviceThatChanges } from "chrome-vault/src/file-of-a-change";
import { moment } from "chrome-vault/src/kinds-of-numbers";
import type { Step } from "chrome-vault/src/kinds-of-numbers";
import {
  loginsToChange,
  servedChangeOf,
} from "chrome-vault/src/logins-to-change";
import type { LoginToChange } from "chrome-vault/src/logins-to-change";
import { entriesInUse, entryAtTheEndOf } from "chrome-vault/src/moves";
import { newPasswordFor } from "chrome-vault/src/new-password";
import { companiesOnThisDevice } from "chrome-vault/src/places-of-an-entry";
import { recipesOfADevice } from "chrome-vault/src/recipes";
import type { Recipes } from "chrome-vault/src/recipes";
import { StepsOfAChange } from "chrome-vault/src/steps-of-a-change";
import type {
  StandOfTheLogin,
  TabOfAChange,
} from "chrome-vault/src/steps-of-a-change";
import { Stopped } from "chrome-vault/src/stopped";
import { isKey } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";
import {
  noWordOfAShop,
  wordsOfTheShopsOn,
} from "chrome-vault/src/words-of-the-shops";
import type { WordsOfTheShops } from "chrome-vault/src/words-of-the-shops";
import { plain } from "code-checks/values/kind";

export interface DeviceOfTheChanges extends DeviceThatChanges {
  recipes: () => Promise<Recipes>;
  tab: () => TabOfAChange;
}

interface WhereToChange {
  file: FileOfAChange;
  built: Recipes;
  words: WordsOfTheShops | null;
}

type Settling = "begins" | "gives-way" | "refused";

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

  private get file() {
    return this.where.file;
  }

  private async begins() {
    const { isChanged } = await this.file.change((entries) => {
      const isStillDue = loginsToChange(
        entries,
        recipesOfADevice(this.where.words, this.where.built),
        this.file.now(),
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
    const entries = await this.file.entries();
    if (!isAsFound(entries, this.found, this.set))
      return "gives-way" satisfies Settling;
    const login = entries.find(({ id }) => id === this.found.id);
    if (login === undefined) return "gives-way" satisfies Settling;
    const stand = await this.file.standOf(login, reached);
    if (stand === "refused") return "refused" satisfies Settling;
    return stand === "agreed" && this.isServedBy(reached.wordsOfTheShops)
      ? ("begins" satisfies Settling)
      : ("gives-way" satisfies Settling);
  }

  private isServedBy(words: WordsOfTheShops | null) {
    return (
      servedChangeOf(this.found, recipesOfADevice(words, this.where.built)) !==
      null
    );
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
      return isAsFound(await this.file.entries(), this.found, this.set)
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
        ? withoutThePasswordBeingSet(entry, this.file.now())
        : entry,
    );
  }

  private takesItOut() {
    return this.file.change((entries) => this.withoutIt(entries));
  }

  private fails(step: Step | null) {
    const at = this.file.now();
    return this.file.change((entries) =>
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
    await this.file.change((entries) => {
      const login = entryAtTheEndOf(this.found.id, entries);
      const written = entries.map((entry) => {
        const isTheLogin =
          entry === login &&
          !isKey(entry) &&
          entry.password !== this.set.password;
        return isTheLogin || isSetting(entry, this.set.password)
          ? withTheNewPassword(entry, this.set, this.file.now())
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
      ...withTheNewPassword(this.found, this.set, this.file.now()),
      id: isTaken ? globalThis.crypto.randomUUID() : this.found.id,
    } satisfies Entry;
  }

  private async sharesTheCompanyOfTheLogin() {
    const { company } = this.found;
    if (company === undefined) return true;
    return (await companiesOnThisDevice(this.file.holder)).some(
      (each) => each.company === company && each.isShared,
    );
  }
}

export async function takeOutWhatPassed(device: DeviceOfTheChanges) {
  const holder = await openedOn(device);
  if (holder === null) return;
  const file = new FileOfAChange(device, holder);
  await file.change((entries) =>
    entries.map((entry) => withoutWhatPassed(entry, file.now())),
  );
}

export async function changeWhatIsDue(device: DeviceOfTheChanges) {
  const holder = await openedOn(device);
  if (holder === null) return;
  const built = await device.recipes();
  const file = new FileOfAChange(device, holder);
  const dueBy = async (words: WordsOfTheShops | null) =>
    loginsToChange(
      await file.entries(),
      recipesOfADevice(words, built),
      file.now(),
    );
  const kept = await wordsOfTheShopsOn(holder);
  if ((await dueBy(kept ?? noWordOfAShop)).length === 0) return;
  const reached = await device.match();
  const first = (await dueBy(reached.wordsOfTheShops)).find(({ login }) =>
    isInAPlaceReached(login, reached),
  );
  if (first === undefined) return;
  await new ChangeOfAPassword(
    device,
    { file, built, words: reached.wordsOfTheShops },
    first,
  ).run();
}
