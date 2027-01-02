import {
  withPasswordsKept,
  withTheNewPassword,
} from "chrome-vault/src/fields-of-a-change";
import { loginsAmong } from "chrome-vault/src/logins-of-a-page";
import type { EntriesOfAFile } from "chrome-vault/src/logins-of-a-page";
import { entriesInUse } from "chrome-vault/src/moves";
import { siteOfAnAddress } from "chrome-vault/src/public-suffixes";
import type { PublicSuffixes } from "chrome-vault/src/public-suffixes";
import { z } from "chrome-vault/src/schemas";
import { entryFillability } from "chrome-vault/src/site";
import { keptLogin } from "chrome-vault/src/typed-login";
import type { TypedLogin } from "chrome-vault/src/typed-login";
import { isOneUserName } from "chrome-vault/src/user-names";
import { isKey } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";

export const madeLogin = z.object({ id: z.string(), isSent: z.boolean() });

export type MadeLogin = z.infer<typeof madeLogin>;

export interface EntriesWithAMadeLogin {
  entries: Entry[];
  id: string | null;
}

interface LoginToWrite {
  taken: Entry;
  written: Entry;
  gone: Entry[];
}

interface PageOfASite {
  page: string;
  suffixes: PublicSuffixes;
}

const isOfTheSite = ({ page, suffixes }: PageOfASite, entry: Entry) =>
  !isKey(entry) &&
  siteOfAnAddress(entry.url, suffixes) === siteOfAnAddress(page, suffixes);

export function holdsMadeLoginsAlone(
  { vault, entries }: EntriesOfAFile,
  place: PageOfASite,
  made: MadeLogin[],
) {
  return entriesInUse(entries).every((entry) => {
    const isOfThePage = entryFillability(entry, place.page) === "ok";
    const isMade = vault === null && made.some(({ id }) => id === entry.id);
    return isOfThePage ? isMade : !isOfTheSite(place, entry);
  });
}

const isNameless = ({ username = "" }: Entry) => username === "";

const without = (entries: Entry[], gone: Entry[]) =>
  gone.length === 0
    ? entries
    : entries.filter((entry) => !gone.includes(entry));

const withInPlace = (entries: Entry[], taken: Entry, written: Entry) =>
  written === taken
    ? entries
    : entries.map((entry) => (entry === taken ? written : entry));

export class MadeLoginsOfAPage {
  private readonly made: MadeLogin[];
  private readonly given: TypedLogin;
  private readonly now: Date;

  constructor(made: MadeLogin[], given: TypedLogin, now: Date) {
    this.made = made;
    this.given = given;
    this.now = now;
  }

  private among(entries: Entry[]) {
    return loginsAmong(entries, { vault: null, page: this.given.page })
      .map(({ entry }) => entry)
      .filter((entry) => this.made.some(({ id }) => id === entry.id));
  }

  private isNotSent({ id }: Entry) {
    return this.made.some((made) => made.id === id && !made.isSent);
  }

  private isNotSentAndNameless(entry: Entry) {
    return this.isNotSent(entry) && isNameless(entry);
  }

  private hasTheUserName({ username }: Entry) {
    return (
      this.given.username !== "" && isOneUserName(username, this.given.username)
    );
  }

  private withThePassword(entry: Entry) {
    const { password } = this.given;
    const since = this.now.toISOString();
    return entry.password === password
      ? entry
      : withTheNewPassword(entry, { password, since }, this.now);
  }

  private withTheUserName(entry: Entry) {
    const { username } = this.given;
    return username === "" || this.hasTheUserName(entry)
      ? entry
      : ({
          ...entry,
          username,
          updatedAt: this.now.toISOString(),
        } satisfies Entry);
  }

  private withThePasswordsOf(entry: Entry, gone: Entry[]) {
    const passwords = gone
      .map(({ password }) => password)
      .filter((password) => password !== entry.password);
    return withPasswordsKept(entry, passwords, this.now);
  }

  private joined(entries: Entry[], { taken, written, gone }: LoginToWrite) {
    return {
      entries: withInPlace(
        without(entries, gone),
        taken,
        this.withThePasswordsOf(this.withTheUserName(written), gone),
      ),
      id: taken.id,
    } satisfies EntriesWithAMadeLogin;
  }

  afterAPress(entries: Entry[]) {
    const logins = this.among(entries);
    const open = logins.filter((login) => this.isNotSentAndNameless(login));
    const taken = logins.find((login) => this.hasTheUserName(login)) ?? open[0];
    if (taken === undefined) {
      const kept = keptLogin(this.given, this.now);
      return {
        entries: [...entries, kept],
        id: kept.id,
      } satisfies EntriesWithAMadeLogin;
    }
    return this.joined(entries, {
      taken,
      written: this.withThePassword(taken),
      gone: open.filter((login) => login !== taken),
    });
  }

  afterASignIn(entries: Entry[]) {
    const { username, password } = this.given;
    const logins = this.among(entries);
    const isSentNow = (login: Entry) => login.password === password;
    const named = logins.find((login) => this.hasTheUserName(login));
    const open = logins.filter(
      (login) =>
        isNameless(login) && (isSentNow(login) || this.isNotSent(login)),
    );
    const taken =
      named ??
      logins.find(isSentNow) ??
      (username === "" ? undefined : open[0]);
    if (taken === undefined)
      return { entries, id: null } satisfies EntriesWithAMadeLogin;
    return this.joined(entries, {
      taken,
      written: open.some(isSentNow) ? this.withThePassword(taken) : taken,
      gone: taken === named ? open : [],
    });
  }
}
