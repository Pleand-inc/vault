import type { WayToAnIssuer } from "chrome-vault/src/issuers";
import { entriesInUse } from "chrome-vault/src/moves";
import { neonForItsUses } from "chrome-vault/src/uses-at-neon";
import { isKey, isMaker } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";

export interface UseAtAService {
  at: string;
  from: string;
}

export interface KeyAtAService {
  id: string;
  name: string;
  madeAt?: string;
  lastUse?: UseAtAService;
}

export type StandOfAKey =
  | { kind: "held"; key: KeyAtAService }
  | { kind: "gone" }
  | { kind: "unknown" };

export type StandsOfTheKeys = (id: string) => StandOfAKey;

export interface ReadingAtAService {
  listsSeenBy: (makers: string[]) => Promise<StandsOfTheKeys>;
  identifierOf: (value: string) => Promise<string | null>;
}

export interface ServiceOfUses {
  name: string;
  hosts: string[];
  begin: (way: WayToAnIssuer) => ReadingAtAService;
}

export const servicesOfUses = { neon: neonForItsUses } satisfies Record<
  string,
  ServiceOfUses
>;

export type NameOfAServiceOfUses = keyof typeof servicesOfUses;

const isAtAHost = ({ url }: Entry, hosts: string[]) =>
  URL.canParse(url ?? "") && hosts.includes(new URL(url ?? "").host);

const namesOfTheServices = Object.keys(servicesOfUses).filter(
  (name): name is NameOfAServiceOfUses => name in servicesOfUses,
);

export const shownNamesOfTheServices = namesOfTheServices
  .map((name) => servicesOfUses[name].name)
  .join(", ");

export const shownNameOfTheService = (service: string) =>
  namesOfTheServices
    .filter((name) => name === service)
    .map((name) => servicesOfUses[name].name)
    .at(0) ?? service;

export const nameOfTheServiceOfUsesFor = (key: Entry) =>
  !isKey(key) || isMaker(key) || key.scheme === "sigv4"
    ? null
    : (namesOfTheServices.find((name) =>
        isAtAHost(key, servicesOfUses[name].hosts),
      ) ?? null);

export function makersOfTheUsesOf(key: Entry, entries: Entry[]) {
  const name = nameOfTheServiceOfUsesFor(key);
  if (name === null) return [];
  const { hosts } = servicesOfUses[name];
  return entriesInUse(entries).filter(
    (entry) =>
      isMaker(entry) &&
      entry.company === key.company &&
      isAtAHost(entry, hosts),
  );
}
