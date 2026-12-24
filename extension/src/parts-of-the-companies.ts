import {
  memberWith,
  sentenceOfTheEntriesKeptAsOnesOfThePerson,
  sentenceOfTheRemovedEntries,
  sentenceOfTheSharedEntries,
  sentenceOfTheSharedEntriesNotRead,
  sentenceOfTheSharedEntriesOverTheSize,
  sentencesOfACompany,
  whenAdded,
} from "chrome-vault/src/account-words";
import { fingerprintOf } from "chrome-vault/src/company-keys";
import type { LeftCompany } from "chrome-vault/src/left-companies";
import { companiesToldTo } from "chrome-vault/src/state-of-the-companies";
import type {
  DeviceOfACompany,
  NewRootToAccept,
  ToldCompany,
} from "chrome-vault/src/state-of-the-companies";
import { plain } from "code-checks/values/kind";

export interface RowOfACompany {
  device: DeviceOfACompany;
  member: string;
  fingerprint: string;
  added: string;
  isThisDevice: boolean;
}

export interface SignedPart {
  rows: RowOfACompany[];
  rootToCompare: { member: string; fingerprint: string } | null;
}

export interface PartOfACompany {
  company: string;
  name: string;
  sentence: string | null;
  sentencesOfWhatDidNotGoThrough: string[];
  fingerprintOfThisDevice: string | null;
  newRoot: {
    offered: NewRootToAccept;
    member: string;
    fingerprint: string;
  } | null;
  mayBecomeTheRoot: boolean;
  waiting: RowOfACompany[];
  signed: SignedPart | null;
}

interface PageOfADevice {
  device: string;
  now: Date;
}

function sentenceOf({ standing, mayBecomeTheRoot, entries }: ToldCompany) {
  if (standing.kind === "asks-to-accept") return null;
  if (standing.kind === "shares" && entries !== null && plain(entries.kept) > 0)
    return sentenceOfTheSharedEntries(entries.kept);
  const waits = ["waits", "nobody-approves"].includes(standing.kind);
  return waits && mayBecomeTheRoot ? null : sentencesOfACompany[standing.kind];
}

function sentencesOfWhatDidNotGoThrough({ standing, entries }: ToldCompany) {
  if (standing.kind !== "shares" || entries === null) return [];
  const { overTheSize, notRead } = entries;
  return [
    ...(plain(overTheSize) === 0
      ? []
      : [sentenceOfTheSharedEntriesOverTheSize(overTheSize)]),
    ...(plain(notRead) === 0
      ? []
      : [sentenceOfTheSharedEntriesNotRead(notRead)]),
  ];
}

const rowsOf = (devices: DeviceOfACompany[], page: PageOfADevice) =>
  Promise.all(
    devices.map(
      async (device) =>
        ({
          device,
          member: memberWith(device.address),
          fingerprint: await fingerprintOf(device),
          added: whenAdded(new Date(device.enrolledAt), page.now),
          isThisDevice: device.device === page.device,
        }) satisfies RowOfACompany,
    ),
  );

async function signedPartOf({ signed }: ToldCompany, page: PageOfADevice) {
  if (signed === null) return null;
  const { devices, rootToCompare } = signed;
  return {
    rows: await rowsOf(devices, page),
    rootToCompare: rootToCompare && {
      member: memberWith(rootToCompare.address),
      fingerprint: await fingerprintOf(rootToCompare),
    },
  } satisfies SignedPart;
}

async function partOf(told: ToldCompany, page: PageOfADevice) {
  const { standing, newRoot } = told;
  const sentence = sentenceOf(told);
  return {
    company: told.company,
    name: told.name,
    sentence,
    sentencesOfWhatDidNotGoThrough: sentencesOfWhatDidNotGoThrough(told),
    fingerprintOfThisDevice:
      standing.kind === "waits" && sentence !== null
        ? await fingerprintOf(standing.keys)
        : null,
    newRoot: newRoot && {
      offered: newRoot,
      member: memberWith(newRoot.address),
      fingerprint: await fingerprintOf(newRoot.root),
    },
    mayBecomeTheRoot: told.mayBecomeTheRoot,
    waiting: await rowsOf(told.waiting, page),
    signed: await signedPartOf(told, page),
  } satisfies PartOfACompany;
}

export const partsOfTheCompanies = (
  stored: unknown,
  device: string,
  now: Date,
) =>
  Promise.all(
    companiesToldTo(stored, device).map((told) =>
      partOf(told, { device, now }),
    ),
  );

export const thisDeviceBecameARoot = (stored: unknown, device: string) =>
  companiesToldTo(stored, device).some(({ becameTheRoot }) => becameTheRoot);

export const sentencesOfTheCompaniesLeft = (left: LeftCompany[]) =>
  left.flatMap(({ name, removed, kept }) => [
    ...(plain(removed) === 0
      ? []
      : [sentenceOfTheRemovedEntries(name, removed)]),
    ...(plain(kept) === 0
      ? []
      : [sentenceOfTheEntriesKeptAsOnesOfThePerson(name, kept)]),
  ]);
