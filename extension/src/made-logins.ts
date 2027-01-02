import { entriesAfter } from "chrome-vault/src/changed-entries";
import { lengthOfAPassword } from "chrome-vault/src/kinds-of-numbers";
import { loginsAmong, loginsOfAPage } from "chrome-vault/src/logins-of-a-page";
import type {
  EntriesOfAFile,
  LoginOfAPage,
  LoginsOfAPage,
} from "chrome-vault/src/logins-of-a-page";
import {
  MadeLoginsOfAPage,
  holdsMadeLoginsAlone,
  madeLogin,
} from "chrome-vault/src/made-logins-of-a-page";
import type {
  EntriesWithAMadeLogin,
  MadeLogin,
} from "chrome-vault/src/made-logins-of-a-page";
import { newPasswordFor } from "chrome-vault/src/new-password";
import { publicSuffixesOfTheBuild } from "chrome-vault/src/public-suffixes";
import { rulesOfAMadePassword } from "chrome-vault/src/rules-of-a-made-password";
import { z } from "chrome-vault/src/schemas";
import { getSessionDek, touch, updateVault } from "chrome-vault/src/store";
import type { TypedLogin } from "chrome-vault/src/typed-login";
import type { Entry, Vault } from "chrome-vault/src/vault";

const nameOfTheMadeLogins = "made-logins";

const messageToMake = z.object({
  type: z.literal("inline-make"),
  username: z.string(),
  length: z.unknown().refine(lengthOfAPassword.is),
  isAChange: z.boolean(),
});

export const readAsAMessageToMake = (message: unknown) =>
  messageToMake.safeParse(message).data ?? null;

let turn = Promise.resolve();

function inTurn<Got>(run: () => Promise<Got>) {
  const done = turn.then(run);
  turn = done.then(
    () => undefined,
    () => undefined,
  );
  return done;
}

async function readTheMadeLogins() {
  const { [nameOfTheMadeLogins]: made } =
    await chrome.storage.session.get(nameOfTheMadeLogins);
  return z.array(madeLogin).safeParse(made).data ?? [];
}

export async function kindsOfTheLogins() {
  const made = new Set((await readTheMadeLogins()).map(({ id }) => id));
  return ({ vault, entry }: LoginOfAPage) =>
    vault === null && made.has(entry.id)
      ? ("made" satisfies VaultKindOfALogin)
      : ("kept" satisfies VaultKindOfALogin);
}

const keep = (made: MadeLogin[], login: MadeLogin) =>
  chrome.storage.session.set({
    [nameOfTheMadeLogins]: [...made.filter(({ id }) => id !== login.id), login],
  });

async function idOfTheLoginAfter(
  change: (entries: Entry[]) => EntriesWithAMadeLogin,
) {
  const dek = await getSessionDek();
  if (dek === null) return null;
  const ids = new Array<string | null>();
  await entriesAfter<Vault>(updateVault, dek, (entries) => {
    const after = change(entries);
    ids.push(after.id);
    return after.entries;
  });
  return ids.at(-1) ?? null;
}

export async function offersToMakeAPassword(page: string, read: LoginsOfAPage) {
  if (read.state !== "ready" || read.isAFileMissing) return false;
  const suffixes = await publicSuffixesOfTheBuild();
  const made = await readTheMadeLogins();
  return read.files.every((file) =>
    holdsMadeLoginsAlone(file, { page, suffixes }, made),
  );
}

export const makeALogin = (
  page: string,
  { username, length, isAChange }: VaultFormForANewPassword,
) =>
  inTurn(async () => {
    if (!(await offersToMakeAPassword(page, await loginsOfAPage(page))))
      return null;
    const suffixes = await publicSuffixesOfTheBuild();
    const made = await readTheMadeLogins();
    const password = newPasswordFor({ ...rulesOfAMadePassword, length });
    const logins = new MadeLoginsOfAPage(
      made,
      { page, username: username.trim(), password, present: null },
      new Date(),
    );
    const id = await idOfTheLoginAfter((entries) => {
      const file = { vault: null, entries } satisfies EntriesOfAFile;
      const isOffered =
        holdsMadeLoginsAlone(file, { page, suffixes }, made) &&
        !(isAChange && loginsAmong(entries, { vault: null, page }).length > 0);
      return isOffered ? logins.afterAPress(entries) : { entries, id: null };
    });
    if (id === null) return null;
    const isSent = made.some((login) => login.id === id && login.isSent);
    await keep(made, { id, isSent });
    await touch();
    return password;
  });

export const takeTheUserNameOf = (typed: TypedLogin) =>
  inTurn(async () => {
    const made = await readTheMadeLogins();
    if (made.length === 0) return;
    const logins = new MadeLoginsOfAPage(made, typed, new Date());
    const id = await idOfTheLoginAfter((entries) =>
      logins.afterASignIn(entries),
    );
    if (id !== null) await keep(made, { id, isSent: true });
  });
