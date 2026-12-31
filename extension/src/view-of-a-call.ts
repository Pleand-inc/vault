import { base64UrlOf } from "chrome-vault/src/base64url";
import type {
  CallOfAPage,
  CreationOfAPage,
  SignInOfAPage,
} from "chrome-vault/src/call-of-a-page";
import { b64ToBytes, bytesToB64 } from "chrome-vault/src/crypto";
import { entriesInUse } from "chrome-vault/src/moves";
import {
  passkeyIn,
  userNameThatIsKept,
} from "chrome-vault/src/passkey-of-a-service";
import type { PasskeyOfAService } from "chrome-vault/src/passkey-of-a-service";
import { companyIn } from "chrome-vault/src/places-of-an-entry";
import type { CompanyOnThisDevice } from "chrome-vault/src/places-of-an-entry";
import { entryFillability, siteLabel } from "chrome-vault/src/site";
import { isKey } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";
import {
  anEntryWithoutAName,
  keptAt,
  keptOn,
} from "chrome-vault/src/words-of-a-passkey";

export interface PlaceOfAPasskey {
  entry: string | null;
  name: string;
  company: string | null;
  held: string | null;
}

export interface AccountOfASignIn {
  entry: string;
  credential: string;
  userName: string;
  name: string;
  company: string | null;
  kept: string | null;
}

export type ViewOfACall =
  | { kind: "locked"; of: CallOfAPage["kind"]; service: string }
  | {
      kind: "creation";
      service: string;
      account: string;
      places: PlaceOfAPasskey[];
      chosen: string | null;
      isAReplacement: boolean;
    }
  | { kind: "excluded"; service: string; account: string }
  | { kind: "sign-in"; service: string; accounts: AccountOfASignIn[] };

export type KindOfAView = ViewOfACall["kind"];

export interface VaultOfACall {
  entries: Entry[];
  companies: CompanyOnThisDevice[];
}

interface VaultsAtAMoment {
  vaults: VaultOfACall[];
  now: Date;
}

export interface PlaceOfACall {
  rpId: string;
  origin: string;
}

interface Held {
  entry: Entry;
  passkey: PasskeyOfAService;
}

interface HeldAtItsPlace extends Held {
  company: string | null;
}

const nameOf = ({ title, url }: Entry) =>
  title || siteLabel(url) || anEntryWithoutAName;

const byTheNameOfTheEntry = (one: Entry, other: Entry) =>
  nameOf(one).localeCompare(nameOf(other), "ko");

const byTheNameOfItsEntry = ({ entry: one }: Held, { entry: other }: Held) =>
  byTheNameOfTheEntry(one, other);

const passkeysFor = (rpId: string, entries: Entry[]) =>
  entriesInUse(entries).flatMap((entry) => {
    const passkey = passkeyIn(entry);
    return passkey?.rpId === rpId ? [{ entry, passkey } satisfies Held] : [];
  });

const isNamedIn = (named: string[], { passkey }: Held) =>
  named.includes(base64UrlOf(b64ToBytes(passkey.credential)));

function isOfTheUser(entry: Entry, userName: string) {
  const own = (entry.username ?? "").toLowerCase();
  return [userName, userNameThatIsKept(userName)].some(
    (name) => name.toLowerCase() === own,
  );
}

const placesIn = (entries: Entry[], companies: CompanyOnThisDevice[]) =>
  entries.map(
    (entry) =>
      ({
        entry: entry.id,
        name: nameOf(entry),
        company: companyIn(entry, companies),
        held: passkeyIn(entry)?.credential ?? null,
      }) satisfies PlaceOfAPasskey,
  );

const placeOfANewEntry = {
  entry: null,
  name: "",
  company: null,
  held: null,
} satisfies PlaceOfAPasskey;

const firstPlaceIn = (places: PlaceOfAPasskey[]) =>
  (places.find(({ company }) => company === null) ?? places[0])?.entry ?? null;

export function viewOfACreation(
  call: CreationOfAPage,
  { rpId, origin }: PlaceOfACall,
  { entries, companies }: VaultOfACall,
) {
  const held = passkeysFor(rpId, entries).toSorted(byTheNameOfItsEntry);
  const excluded = held.find((each) => isNamedIn(call.excluded, each));
  if (excluded)
    return {
      kind: "excluded",
      service: rpId,
      account: excluded.passkey.userName,
    } satisfies ViewOfACall;
  const userHandle = bytesToB64(call.userHandle);
  const ofTheAccount = held
    .filter(({ passkey }) => passkey.userHandle === userHandle)
    .map(({ entry }) => entry);
  const isAReplacement = ofTheAccount.length > 0;
  const places = placesIn(
    isAReplacement
      ? ofTheAccount
      : entriesInUse(entries)
          .filter(
            (entry) =>
              !isKey(entry) &&
              entry.passkey === undefined &&
              entryFillability(entry, origin) === "ok" &&
              isOfTheUser(entry, call.userName),
          )
          .toSorted(byTheNameOfTheEntry),
    companies,
  );
  return {
    kind: "creation",
    service: rpId,
    account: userNameThatIsKept(call.userName),
    places: isAReplacement ? places : [...places, placeOfANewEntry],
    chosen: firstPlaceIn(places),
    isAReplacement,
  } satisfies ViewOfACall;
}

const readsLike = (one: AccountOfASignIn, other: AccountOfASignIn) =>
  one.userName === other.userName &&
  one.name === other.name &&
  one.company === other.company;

interface AccountAndDay {
  account: AccountOfASignIn;
  added: Date;
}

function withItsDay(
  { account, added }: AccountAndDay,
  each: AccountAndDay[],
  now: Date,
) {
  const alike = each.filter(
    (other) => other.account !== account && readsLike(other.account, account),
  );
  if (alike.length === 0 || Number.isNaN(added.getTime())) return account;
  const day = keptOn(added, now);
  const isOfOneDay = alike.some((other) => keptOn(other.added, now) === day);
  return {
    ...account,
    kept: isOfOneDay ? keptAt(added, now) : day,
  } satisfies AccountOfASignIn;
}

export function viewOfASignIn(
  { allowed }: SignInOfAPage,
  rpId: string,
  { vaults, now }: VaultsAtAMoment,
) {
  const accounts = vaults
    .flatMap(({ entries, companies }) =>
      passkeysFor(rpId, entries).map(
        ({ entry, passkey }) =>
          ({
            entry,
            passkey,
            company: companyIn(entry, companies),
          }) satisfies HeldAtItsPlace,
      ),
    )
    .filter((each) => allowed === undefined || isNamedIn(allowed, each))
    .toSorted(byTheNameOfItsEntry)
    .map(
      ({ entry, passkey, company }) =>
        ({
          account: {
            entry: entry.id,
            credential: passkey.credential,
            userName: passkey.userName,
            name: nameOf(entry),
            company,
            kept: null,
          },
          added: new Date(passkey.addedAt),
        }) satisfies AccountAndDay,
    );
  if (accounts.length === 0) return null;
  return {
    kind: "sign-in",
    service: rpId,
    accounts: accounts.map((each) => withItsDay(each, accounts, now)),
  } satisfies ViewOfACall;
}

export const viewOfALockedVault = (
  { kind }: Pick<CallOfAPage, "kind">,
  rpId: string,
) => ({ kind: "locked", of: kind, service: rpId }) satisfies ViewOfACall;
