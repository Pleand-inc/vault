import {
  noOtherDeviceApproves,
  noOtherDeviceHoldsTheKey,
  theNeedOfTheCompaniesIsNotKnown,
} from "chrome-vault/src/account-words";
import type { DeviceWithAClock } from "chrome-vault/src/clock-of-a-device";
import {
  companyNotKeptYet,
  noGeneration,
} from "chrome-vault/src/kept-companies";
import type {
  KeptCompanies,
  KeptCompany,
} from "chrome-vault/src/kept-companies";
import type {
  StateOfACompany,
  stateOf,
} from "chrome-vault/src/server-of-companies";
import {
  StandingOfACompany,
  checkedStateOf,
  holdsTheRoot,
  newestRootOf,
  withTheRoot,
} from "chrome-vault/src/standing-of-a-company";
import type { CheckedState } from "chrome-vault/src/standing-of-a-company";

export interface NamedCompany {
  id: string;
  name: string;
}

export interface DeviceToEnd {
  device: string;
  name: string;
}

export interface StatesReadAtAPress {
  signing: DeviceWithAClock;
  kept: KeptCompanies;
  stateOf: (company: string) => ReturnType<typeof stateOf>;
}

interface Need {
  sentences: string[];
  isKnown: boolean;
}

const nothingToSay = { sentences: [], isKnown: true } satisfies Need;

const notKnown = { sentences: [], isKnown: false } satisfies Need;

function isRefused(state: StateOfACompany, kept: KeptCompany) {
  const isOfAnotherRoot = kept.root !== null && !holdsTheRoot(state, kept.root);
  return (
    isOfAnotherRoot ||
    (state.newest?.generation ?? noGeneration) < kept.newestGeneration
  );
}

function standingFrom(checked: CheckedState, kept: KeptCompany) {
  const newest = newestRootOf(checked);
  return new StandingOfACompany(
    checked,
    kept.root === null && newest !== null ? withTheRoot(kept, newest) : kept,
  );
}

async function needOf(
  read: StatesReadAtAPress,
  { id, name }: NamedCompany,
  ending: DeviceToEnd,
) {
  const answer = await read.stateOf(id);
  if (answer.kind === "refused" && answer.status === 404) return nothingToSay;
  if (answer.kind !== "taken") return notKnown;
  const state = answer.body;
  const kept = read.kept[id] ?? companyNotKeptYet(name);
  if (isRefused(state, kept)) return notKnown;
  const standing = standingFrom(
    await checkedStateOf({ company: id, receiver: read.signing }, state),
    kept,
  );
  const isTheOnlyOneOf = (devices: StateOfACompany["devices"]) =>
    devices.length === 1 && devices[0]?.device === ending.device;
  const mayBeAskedToSign = state.devices.filter((each) =>
    standing.maySign(each),
  );
  const canOpen = state.devices.filter(
    (each) => each.hasTheNewestKey && standing.stands(each),
  );
  const sentences = new Array<string>();
  if (isTheOnlyOneOf(mayBeAskedToSign))
    sentences.push(noOtherDeviceApproves(name, ending.name));
  if (isTheOnlyOneOf(canOpen))
    sentences.push(noOtherDeviceHoldsTheKey(name, ending.name));
  return { sentences, isKnown: true } satisfies Need;
}

export async function needsOfTheCompanies(
  read: StatesReadAtAPress,
  companies: NamedCompany[],
  ending: DeviceToEnd,
) {
  const needs = new Array<Need>();
  for (const company of companies.toSorted((one, other) =>
    one.name.localeCompare(other.name, "ko"),
  ))
    needs.push(await needOf(read, company, ending));
  return [
    ...needs.flatMap(({ sentences }) => sentences),
    ...(needs.every(({ isKnown }) => isKnown)
      ? []
      : [theNeedOfTheCompaniesIsNotKnown]),
  ];
}
