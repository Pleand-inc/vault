import { titleOfAChangeOn } from "chrome-vault/src/account-words";
import { digestOf, digestsOf } from "chrome-vault/src/agreements";
import type {
  Agreement,
  Agreements,
  DigestsOfAnEntry,
} from "chrome-vault/src/agreements";
import {
  bytesOfTheCiphertextOf,
  mostBytesOfACiphertext,
} from "chrome-vault/src/entry-ciphertext";
import type {
  Opened,
  VersionOfAnEntry,
} from "chrome-vault/src/entry-ciphertext";
import { joinedEntry } from "chrome-vault/src/joined-entry";
import { countOfEntries, version } from "chrome-vault/src/kinds-of-numbers";
import type {
  CountOfEntries,
  Version,
} from "chrome-vault/src/kinds-of-numbers";
import {
  haveTheSameMarks,
  markedSince,
  withTheMarksOf,
} from "chrome-vault/src/marks-of-an-entry";
import {
  movesPointedAnew,
  standOfTheMoveOf,
  withoutTheMove,
} from "chrome-vault/src/moves";
import type { StandOfAMove } from "chrome-vault/src/moves";
import { z } from "chrome-vault/src/schemas";
import type { Entry } from "chrome-vault/src/vault";
import { plain } from "code-checks/values/kind";

export interface ListedEntry extends VersionOfAnEntry {
  isLeftBehind: boolean;
  keyTurnedAt: string | null;
}

export interface Situation {
  entries: Entry[];
  isOfThePlace: (entry: Entry) => boolean;
  taken: ReadonlySet<string>;
  listed: ListedEntry[];
  agreements: Agreements;
}

export interface Change {
  expected: { id: string; digest: string | null };
  after: (now: Entry | null) => Entry[];
  renamed: [from: string, to: string] | null;
}

export interface Send {
  id: string;
  version: Version;
  entry: Entry | null;
  agreed: Agreement | null;
}

export interface Step {
  change: Change | null;
  agreed: Record<string, Agreement | null>;
  sends: Send[];
  overTheSize: CountOfEntries;
}

interface Held extends DigestsOfAnEntry {
  inTheFile: { id: string; digest: string };
  entry: Entry;
  move: StandOfAMove;
}

interface OfThePlace extends DigestsOfAnEntry {
  listed: ListedEntry;
  entry: Entry;
}

interface OfThePlaceOnADevice extends OfThePlace {
  nameOfTheDevice: string;
}

interface Standing {
  listed: Map<string, ListedEntry>;
  agreements: Agreements;
  held: Held[];
}

const identifierOfTheServer = z.uuid();

const isTakenByTheServer = (id: string) =>
  identifierOfTheServer.safeParse(id).success && id === id.toLowerCase();

async function heldOf(entry: Entry, move: StandOfAMove) {
  const digests = await digestsOf(entry);
  return {
    ...digests,
    inTheFile: { id: entry.id, digest: digests.digest },
    entry: isTakenByTheServer(entry.id)
      ? entry
      : { ...entry, id: globalThis.crypto.randomUUID() },
    move,
  } satisfies Held;
}

function borneOutBy(listed: Map<string, ListedEntry>, agreements: Agreements) {
  return Object.fromEntries(
    Object.entries(agreements).filter(([id, agreement]) => {
      const listedVersion = listed.get(id)?.version;
      return listedVersion !== undefined && listedVersion >= agreement.version;
    }),
  ) satisfies Agreements;
}

async function standingOf(situation: Situation) {
  const { entries, taken } = situation;
  const listed = new Map(situation.listed.map((each) => [each.id, each]));
  return {
    listed,
    agreements: borneOutBy(listed, situation.agreements),
    held: await Promise.all(
      entries
        .filter(situation.isOfThePlace)
        .map((entry) => heldOf(entry, standOfTheMoveOf(entry, entries, taken))),
    ),
  } satisfies Standing;
}

const isUnchangedInThePlace = (
  listed: VersionOfAnEntry,
  agreement: Agreement | undefined,
) => agreement?.version === listed.version;

const isUnchangedOnTheDevice = (
  held: Held | undefined,
  agreement: Agreement | undefined,
) => held !== undefined && held.digest === agreement?.digest;

function changedInThePlace({ listed, agreements, held }: Standing) {
  const ofTheFile = new Map(held.map((each) => [each.entry.id, each]));
  return [...listed.values()].filter((each) => {
    const agreement = agreements[each.id];
    if (isUnchangedInThePlace(each, agreement)) return false;
    return (
      !each.deleted || isUnchangedOnTheDevice(ofTheFile.get(each.id), agreement)
    );
  });
}

export async function identifiersToReadIn(situation: Situation) {
  return changedInThePlace(await standingOf(situation))
    .filter((listed) => !listed.isLeftBehind)
    .map((listed) => listed.id);
}

const noEntry = countOfEntries.of(0);
const oneEntry = countOfEntries.of(1);
const firstVersion = version.of(1);

const versionAfter = (agreement: Agreement) =>
  version.of(plain(agreement.version) + 1);

const nothing = {
  change: null,
  agreed: {},
  sends: [],
  overTheSize: noEntry,
} satisfies Step;

export const isOverTheSize = (entry: Entry) =>
  bytesOfTheCiphertextOf(entry) > mostBytesOfACiphertext;

function sending(entry: Entry, agreed: Agreement) {
  if (isOverTheSize(entry)) return { sends: [], overTheSize: oneEntry };
  return {
    sends: [
      { id: entry.id, version: agreed.version, entry, agreed } satisfies Send,
    ],
    overTheSize: noEntry,
  };
}

const firstVersionOf = ({ digest, parts }: DigestsOfAnEntry) =>
  ({
    version: firstVersion,
    digest,
    parts,
    sentByThisDevice: true,
  }) satisfies Agreement;

const deletionAfter = (id: string, agreement: Agreement) =>
  ({
    id,
    version: versionAfter(agreement),
    entry: null,
    agreed: null,
  }) satisfies Send;

const inThePlaceOf = (held: Held, entries: Entry[]) =>
  ({
    expected: held.inTheFile,
    after: () => entries,
    renamed: null,
  }) satisfies Change;

const underAnotherIdentifier = (held: Held, entry: Entry) =>
  ({
    expected: held.inTheFile,
    after: () => [entry],
    renamed: [held.inTheFile.id, entry.id],
  }) satisfies Change;

const takenOut = (held: Held) =>
  ({
    expected: held.inTheFile,
    after: () => [],
    renamed:
      held.entry.movedTo === undefined
        ? null
        : [held.inTheFile.id, held.entry.movedTo],
  }) satisfies Change;

const marksAsOn = (held: Held, marked: Entry) =>
  haveTheSameMarks(held.entry, marked)
    ? null
    : ({
        expected: held.inTheFile,
        after: (now) => (now === null ? [] : [withTheMarksOf(now, marked)]),
        renamed: null,
      } satisfies Change);

function onlyOnTheDevice(held: Held) {
  if (held.move === "waits") return nothing;
  if (held.move === "went-through")
    return { ...nothing, change: takenOut(held) } satisfies Step;
  return {
    change:
      held.inTheFile.id === held.entry.id
        ? null
        : underAnotherIdentifier(held, held.entry),
    agreed: {},
    ...sending(held.entry, firstVersionOf(held)),
  } satisfies Step;
}

const lacksThePartsOf = (held: Held, agreement: Agreement) =>
  agreement.parts === undefined && held.digest === agreement.digest;

function unchangedInThePlace(
  listed: ListedEntry,
  held: Held | undefined,
  agreement: Agreement,
) {
  const deletion = {
    ...nothing,
    sends: [deletionAfter(listed.id, agreement)],
  } satisfies Step;
  if (held === undefined) return deletion;
  if (held.move === "waits") return nothing;
  if (held.move === "went-through")
    return { ...deletion, change: takenOut(held) } satisfies Step;
  const agreed = lacksThePartsOf(held, agreement)
    ? { [listed.id]: { ...agreement, parts: held.parts } satisfies Agreement }
    : {};
  if (held.digest === agreement.digest && listed.keyTurnedAt === null)
    return { ...nothing, agreed } satisfies Step;
  const entry = markedSince(held.entry, listed.keyTurnedAt);
  return {
    change: marksAsOn(held, entry),
    agreed,
    ...sending(entry, {
      ...agreement,
      version: versionAfter(agreement),
      digest: held.digest,
      parts: held.parts,
    }),
  } satisfies Step;
}

function writtenAgain({ listed, entry }: OfThePlace, agreed: Agreement) {
  if (listed.keyTurnedAt === null)
    return { entry, sends: [], overTheSize: noEntry };
  const marked = markedSince(entry, listed.keyTurnedAt);
  return {
    entry: marked,
    ...sending(marked, { ...agreed, version: versionAfter(agreed) }),
  };
}

async function changedOnBothSides(held: Held, nameOfTheDevice: string) {
  const entry = {
    ...withoutTheMove(held.entry),
    id: globalThis.crypto.randomUUID(),
    title: titleOfAChangeOn(held.entry.title, nameOfTheDevice),
  } satisfies Entry;
  return {
    entry,
    ...sending(entry, firstVersionOf(await digestsOf(entry))),
  };
}

const agreedOn = (account: OfThePlace, sentByThisDevice: boolean) =>
  ({
    version: account.listed.version,
    digest: account.digest,
    parts: account.parts,
    sentByThisDevice,
  }) satisfies Agreement;

async function joinedOfBothSides(
  held: Held,
  agreement: Agreement | undefined,
  account: OfThePlace,
) {
  const agreed =
    agreement?.digest === account.digest ? account.parts : agreement?.parts;
  const joinedOfTheTwo =
    agreed === undefined
      ? null
      : await joinedEntry({ agreed, device: held, account });
  if (agreement === undefined || joinedOfTheTwo === null) return null;
  const taken = agreedOn(account, agreement.sentByThisDevice);
  const entry = markedSince(joinedOfTheTwo, account.listed.keyTurnedAt);
  const digests = await digestsOf(entry);
  const isToSend =
    digests.digest !== account.digest || account.listed.keyTurnedAt !== null;
  return {
    change: inThePlaceOf(held, [entry]),
    agreed: { [account.listed.id]: taken },
    ...(isToSend
      ? sending(entry, { ...taken, ...digests, version: versionAfter(taken) })
      : { sends: [], overTheSize: noEntry }),
  } satisfies Step;
}

async function changedOnTheOtherSide(
  held: Held | undefined,
  agreement: Agreement | undefined,
  account: OfThePlaceOnADevice,
) {
  const taken = agreedOn(account, agreement?.sentByThisDevice ?? false);
  const agreed = { [account.listed.id]: taken };
  const isTheSame = held?.digest === account.digest;
  if (held !== undefined && isTheSame && held.move !== "none")
    return {
      ...nothing,
      change: marksAsOn(held, account.entry),
      agreed,
    } satisfies Step;
  const { entry, ...again } = writtenAgain(account, taken);
  if (held === undefined)
    return {
      change: {
        expected: { id: entry.id, digest: null },
        after: () => [entry],
        renamed: null,
      },
      agreed,
      ...again,
    } satisfies Step;
  if (isTheSame)
    return { change: marksAsOn(held, entry), agreed, ...again } satisfies Step;
  if (held.digest === agreement?.digest)
    return {
      change: inThePlaceOf(held, [entry]),
      agreed,
      ...again,
    } satisfies Step;
  const ofBoth = await joinedOfBothSides(held, agreement, account);
  if (ofBoth !== null) return ofBoth;
  const own = await changedOnBothSides(held, account.nameOfTheDevice);
  return {
    change: inThePlaceOf(held, [entry, own.entry]),
    agreed,
    sends: [...again.sends, ...own.sends],
    overTheSize: countOfEntries.sum([again.overTheSize, own.overTheSize]),
  } satisfies Step;
}

function deletedInThePlace(id: string, held: Held | undefined) {
  const agreed = { [id]: null };
  if (held === undefined) return { ...nothing, agreed } satisfies Step;
  if (held.move === "waits") return nothing;
  if (held.move === "went-through")
    return { ...nothing, change: takenOut(held), agreed } satisfies Step;
  const kept = {
    ...withoutTheMove(held.entry),
    id: globalThis.crypto.randomUUID(),
  } satisfies Entry;
  return {
    change: underAnotherIdentifier(held, kept),
    agreed,
    ...sending(kept, firstVersionOf(held)),
  } satisfies Step;
}

const removalOf = (held: Held) =>
  ({
    ...nothing,
    change: takenOut(held),
    agreed: { [held.entry.id]: null },
  }) satisfies Step;

async function ofThePlace(listed: ListedEntry, opened: Opened) {
  if (opened.kind !== "entry") return null;
  return {
    listed,
    entry: opened.entry,
    ...(await digestsOf(opened.entry)),
  } satisfies OfThePlace;
}

function placesTaken(standing: Standing, read: OfThePlace[]) {
  const ofTheFile = new Set(standing.held.map((each) => each.entry.id));
  const free = standing.held.filter(
    (each) =>
      each.move === "none" &&
      standing.agreements[each.entry.id] === undefined &&
      !standing.listed.has(each.entry.id),
  );
  const taken = new Map<Held, OfThePlace>();
  const newInThePlace = read
    .filter(
      (each) =>
        !ofTheFile.has(each.listed.id) &&
        standing.agreements[each.listed.id] === undefined,
    )
    .toSorted((one, other) => (one.listed.id < other.listed.id ? -1 : 1));
  for (const account of newInThePlace) {
    const place = free.find(
      (each) => each.digest === account.digest && !taken.has(each),
    );
    if (place !== undefined) taken.set(place, account);
  }
  return taken;
}

function takesItsPlace(held: Held, account: OfThePlace) {
  const agreement = agreedOn(account, false);
  const { entry, ...again } = writtenAgain(account, agreement);
  return {
    change: underAnotherIdentifier(held, entry),
    agreed: { [account.listed.id]: agreement },
    ...again,
  } satisfies Step;
}

function joined(standing: Standing) {
  const settled = standing.held.flatMap((held) => {
    const agreement = standing.agreements[held.entry.id];
    const listed = standing.listed.get(held.entry.id);
    return held.move === "none" &&
      agreement !== undefined &&
      listed !== undefined &&
      isUnchangedInThePlace(listed, agreement) &&
      isUnchangedOnTheDevice(held, agreement)
      ? [{ held, agreement }]
      : [];
  });
  const sorted = settled.toSorted((one, other) =>
    one.held.entry.id < other.held.entry.id ? -1 : 1,
  );
  const paired = new Set<Held>();
  const steps = new Map<string, Step>();
  for (const sent of sorted) {
    if (!sent.agreement.sentByThisDevice) continue;
    const taken = sorted.find(
      (each) =>
        !each.agreement.sentByThisDevice &&
        each.held.digest === sent.held.digest &&
        !paired.has(each.held),
    );
    if (taken === undefined) continue;
    paired.add(taken.held);
    const [stays, goes] =
      sent.held.entry.id < taken.held.entry.id ? [sent, taken] : [taken, sent];
    steps.set(goes.held.entry.id, {
      ...nothing,
      change: {
        ...takenOut(goes.held),
        renamed: [goes.held.entry.id, stays.held.entry.id],
      },
      sends: [deletionAfter(goes.held.entry.id, goes.agreement)],
    });
  }
  return steps;
}

export async function planOf(
  situation: Situation,
  opened: Record<string, Opened>,
  nameOfTheDevice: string,
) {
  const standing = await standingOf(situation);
  const changed = changedInThePlace(standing);
  const openedOf = (listed: ListedEntry) =>
    (listed.isLeftBehind ? undefined : opened[listed.id]) ??
    ({ kind: "not-read" } satisfies Opened);
  const read = new Map<string, OfThePlace>();
  for (const listed of changed) {
    const account = await ofThePlace(listed, openedOf(listed));
    if (account !== null) read.set(listed.id, account);
  }
  const places = placesTaken(standing, [...read.values()]);
  const inAPlace = new Set([...places.values()].map((each) => each.listed.id));
  const toJoin = joined(standing);
  const ofTheFile = new Map(
    standing.held
      .filter((each) => !places.has(each))
      .map((each) => [each.entry.id, each]),
  );
  const identifiers = new Set([
    ...ofTheFile.keys(),
    ...Object.keys(standing.agreements),
    ...standing.listed.keys(),
  ]);
  const steps = new Array<Step>();
  for (const [held, account] of places)
    steps.push(takesItsPlace(held, account));
  for (const id of identifiers) {
    if (inAPlace.has(id) || toJoin.has(id)) continue;
    const held = ofTheFile.get(id);
    const agreement = standing.agreements[id];
    const listed = standing.listed.get(id);
    if (listed === undefined) {
      if (held !== undefined) steps.push(onlyOnTheDevice(held));
      continue;
    }
    if (agreement !== undefined && isUnchangedInThePlace(listed, agreement)) {
      steps.push(unchangedInThePlace(listed, held, agreement));
      continue;
    }
    if (listed.isLeftBehind) continue;
    if (!listed.deleted) {
      const account = read.get(id);
      if (account !== undefined)
        steps.push(
          await changedOnTheOtherSide(held, agreement, {
            ...account,
            nameOfTheDevice,
          }),
        );
      continue;
    }
    if (!isUnchangedOnTheDevice(held, agreement))
      steps.push(deletedInThePlace(id, held));
    else if (held !== undefined && openedOf(listed).kind === "deletion")
      steps.push(removalOf(held));
  }
  return {
    agreements: standing.agreements,
    steps: [...steps, ...toJoin.values()],
    notRead: countOfEntries.of(
      changed.filter((listed) => openedOf(listed).kind === "not-read").length,
    ),
  };
}

export type Plan = Awaited<ReturnType<typeof planOf>>;

export async function appliedTo(entries: Entry[], steps: Step[]) {
  const digests = new Map<string, string>();
  for (const entry of entries) digests.set(entry.id, await digestOf(entry));
  const changes = new Map<string, Change>();
  const added = new Array<Entry>();
  const applied = steps.filter(({ change }) => {
    if (change === null) return true;
    const { id, digest } = change.expected;
    if (digests.get(id) !== (digest ?? undefined)) return false;
    if (digest === null) added.push(...change.after(null));
    else changes.set(id, change);
    return true;
  });
  const renamed = new Map(
    applied.flatMap(({ change }) => (change?.renamed ? [change.renamed] : [])),
  );
  return {
    applied,
    entries: movesPointedAnew(
      [
        ...entries.flatMap(
          (entry) => changes.get(entry.id)?.after(entry) ?? [entry],
        ),
        ...added,
      ],
      renamed,
    ),
    isChanged: applied.some(({ change }) => change !== null),
  };
}
