import { whenAdded } from "chrome-vault/src/account-words";
import { nameInTheList } from "chrome-vault/src/entry-screens";
import type { IssuersOfADevice } from "chrome-vault/src/keys-to-change";
import { countOfUses } from "chrome-vault/src/kinds-of-numbers";
import type { CountOfUses } from "chrome-vault/src/kinds-of-numbers";
import { marksOfUses, timeAReadingTells } from "chrome-vault/src/marks-of-uses";
import type {
  KeyBeforeWithItsUse,
  KeyWithItsUses,
  MarksOfUses,
} from "chrome-vault/src/marks-of-uses";
import { noComputers } from "chrome-vault/src/messages-of-the-uses";
import type {
  UseAtAComputer,
  UsesAtTheComputers,
} from "chrome-vault/src/messages-of-the-uses";
import {
  makersOfTheUsesOf,
  nameOfTheServiceOfUsesFor,
  shownNameOfTheService,
  shownNamesOfTheServices,
} from "chrome-vault/src/services-of-uses";
import { h } from "chrome-vault/src/ui";
import { newestLineOf, usesOf } from "chrome-vault/src/uses-of-a-key";
import type { KeySeen, Use } from "chrome-vault/src/uses-of-a-key";
import { isKey } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";
import { endTheKeyYouUsedBefore } from "chrome-vault/src/words-of-a-key-change";
import {
  changeTheKey,
  dayOfAUse,
  deleteTheKeyBeforeAt,
  howToAddAMakerOf,
  howToChangeTheKey,
  labelOfTheLastUse,
  labelOfTheNameAt,
  labelOfThePlaceOfAUse,
  labelsOfTheTimeAKeyWasMade,
  noLineYet,
  noUseYet,
  notReadYetAt,
  readingTheUsesAtTheComputers,
  replaceTheKeyWhereItIsUsed,
  theKeyBeforeIsStillUsed,
  theKeyBeforeNamed,
  theUsesAtTheComputersWereNotRead,
  timesOfALine,
  whatTheComputersTell,
  whatTheRecordHolds,
  whenItWasReadAt,
  withHowOften,
} from "chrome-vault/src/words-of-uses";

type Row = [label: string, value: string];

type LastUse = Pick<Use, "from" | "last">;

interface KeyOnAScreen extends KeyWithItsUses {
  hasAMaker: boolean;
}

interface KeyWithItsComputers extends KeyOnAScreen {
  atTheComputers: UseAtAComputer[];
  computersAreKnown: boolean;
}

interface LineOnTheRecord {
  line: Pick<Use, "from" | "first" | "last">;
  times: CountOfUses;
  nameOfTheEntry: string;
  keyBefore: string | null;
}

type StandOfTheComputers = UsesAtTheComputers | { kind: "reading" };

export interface DeviceOfThePopup {
  held: () => IssuersOfADevice | null;
  now: () => Date;
}

const rowsOf = (rows: Row[]) =>
  h(
    "dl",
    { class: "of-the-key" },
    rows.map(([label, value]) => [h("dt", {}, label), h("dd", {}, value)]),
  );

const sentenceOf = (text: string) => h("p", { class: "hint" }, text);

const rowOfTheNameOf = ({ service, name = "" }: KeySeen) =>
  [labelOfTheNameAt(shownNameOfTheService(service)), name] satisfies Row;

const rowOfTheTimeOf = ({ last }: LastUse, now: Date) =>
  [labelOfTheLastUse, whenAdded(new Date(last), now)] satisfies Row;

const rowsOfTheUse = (use: LastUse, now: Date) => [
  rowOfTheTimeOf(use, now),
  [labelOfThePlaceOfAUse, use.from] satisfies Row,
];

function askAboutTheKeysStillUsed(used: KeyBeforeWithItsUse[], now: Date) {
  return h(
    "div",
    { class: "unsure" },
    h("p", {}, replaceTheKeyWhereItIsUsed),
    used.map(({ key, newest }) =>
      rowsOf([
        rowOfTheNameOf(key),
        ...(newest === null ? [] : rowsOfTheUse(newest, now)),
      ]),
    ),
  );
}

function askToDelete({ key, newest }: KeyBeforeWithItsUse, now: Date) {
  return h(
    "div",
    { class: "unsure" },
    h("p", {}, deleteTheKeyBeforeAt(shownNameOfTheService(key.service))),
    rowsOf([
      rowOfTheNameOf(key),
      ...(newest === null ? [] : [rowOfTheTimeOf(newest, now)]),
    ]),
  );
}

function asksOf({ made, isOld, stillUsed, toDelete }: MarksOfUses, now: Date) {
  return [
    isOld &&
      made !== null &&
      h("div", { class: "unsure" }, h("p", {}, howToChangeTheKey(made.kind))),
    stillUsed.length > 0 && askAboutTheKeysStillUsed(stillUsed, now),
    ...toDelete.map((each) => askToDelete(each, now)),
  ].filter((ask) => ask !== false);
}

const newestOf = (uses: LastUse[]) =>
  uses
    .toSorted((one, other) => Date.parse(other.last) - Date.parse(one.last))
    .at(0) ?? null;

function newestLineAtTheServiceOf({ entry, uses }: KeyOnAScreen) {
  const id = uses.present?.id;
  return nameOfTheServiceOfUsesFor(entry) === null || id === undefined
    ? null
    : newestLineOf(uses.lines, id);
}

function newestUseOf(key: KeyWithItsComputers) {
  const atTheService = newestLineAtTheServiceOf(key);
  return newestOf([
    ...key.atTheComputers,
    ...(atTheService === null ? [] : [atTheService]),
  ]);
}

function sentencesOf(key: KeyWithItsComputers, now: Date) {
  const { entry, uses, hasAMaker, computersAreKnown } = key;
  const name = nameOfTheServiceOfUsesFor(entry);
  if (name === null) return [];
  const service = shownNameOfTheService(name);
  const { present } = uses;
  const hasALine = newestUseOf(key) !== null;
  const read = present?.readAt === undefined ? null : new Date(present.readAt);
  return [
    !hasALine && computersAreKnown && present?.id !== undefined && noUseYet,
    !hasALine &&
      present?.id === undefined &&
      hasAMaker &&
      notReadYetAt(service),
    read !== null &&
      now.getTime() - read.getTime() >= timeAReadingTells &&
      whenItWasReadAt(service, whenAdded(read, now)),
    !hasAMaker && howToAddAMakerOf(service),
  ].flatMap((text) => (text === false ? [] : [sentenceOf(text)]));
}

function factsOf(
  newest: LastUse | null,
  { made }: Pick<MarksOfUses, "made">,
  now: Date,
) {
  const rows = [
    ...(made === null
      ? []
      : [
          [
            labelsOfTheTimeAKeyWasMade[made.kind],
            whenAdded(made.at, now),
          ] satisfies Row,
        ]),
    ...(newest === null ? [] : rowsOfTheUse(newest, now)),
  ];
  return rows.length === 0 ? [] : [rowsOf(rows)];
}

const linesOf = ({ entry, uses, atTheComputers }: KeyWithItsComputers) => [
  ...uses.lines.map(
    (line) =>
      ({
        line,
        times: countOfUses.of(1),
        nameOfTheEntry: nameInTheList(entry),
        keyBefore: line.key === uses.present?.id ? null : line.name,
      }) satisfies LineOnTheRecord,
  ),
  ...atTheComputers.map(
    (line) =>
      ({
        line,
        times: line.times,
        nameOfTheEntry: nameInTheList(entry),
        keyBefore: null,
      }) satisfies LineOnTheRecord,
  ),
];

const shownLine = ({
  line,
  times,
  nameOfTheEntry,
  keyBefore,
}: LineOnTheRecord) =>
  h(
    "div",
    { class: "use" },
    h(
      "div",
      { class: "use-of" },
      h("strong", {}, nameOfTheEntry),
      h("span", {}, line.from),
    ),
    h("small", {}, withHowOften(timesOfALine(line), times)),
    keyBefore !== null && h("small", {}, theKeyBeforeNamed(keyBefore)),
  );

function byTheirDays(lines: LineOnTheRecord[], now: Date) {
  const days = new Map<string, LineOnTheRecord[]>();
  for (const each of lines) {
    const day = dayOfAUse(new Date(each.line.last), now);
    days.set(day, [...(days.get(day) ?? []), each]);
  }
  return [...days];
}

function newestReadingOf(keys: KeyOnAScreen[]) {
  const times = keys
    .flatMap(({ uses }) => [uses.present, ...uses.before])
    .flatMap((key) => (key?.readAt === undefined ? [] : [key.readAt]))
    .map((time) => Date.parse(time));
  return times.length === 0 ? null : new Date(Math.max(...times));
}

const sentencesOfAStand = {
  none: [],
  read: [whatTheComputersTell],
  reading: [whatTheComputersTell, readingTheUsesAtTheComputers],
  unread: [whatTheComputersTell, theUsesAtTheComputersWereNotRead],
} satisfies Record<StandOfTheComputers["kind"], string[]>;

const isSettled = ({ kind }: StandOfTheComputers) =>
  kind === "none" || kind === "read";

const isTold = ({ uses }: KeyOnAScreen) => uses.lines.length > 0;

const isOfAServiceAlone = ({ entry, atTheComputers }: KeyWithItsComputers) =>
  nameOfTheServiceOfUsesFor(entry) !== null && atTheComputers.length === 0;

export class UsesInThePopup {
  private readonly device: DeviceOfThePopup;
  private keys = new Array<KeyOnAScreen>();
  private computers: StandOfTheComputers[] = [noComputers];

  constructor(device: DeviceOfThePopup) {
    this.device = device;
  }

  async take(entries: Entry[]) {
    this.keys = await Promise.all(
      entries.filter(isKey).map(
        async (entry) =>
          ({
            entry,
            uses: await usesOf(entry),
            hasAMaker: makersOfTheUsesOf(entry, entries).length > 0,
          }) satisfies KeyOnAScreen,
      ),
    );
  }

  takeTheComputers(stand: StandOfTheComputers) {
    this.computers = [stand];
  }

  with(others: UsesInThePopup[]) {
    const all = new UsesInThePopup(this.device);
    all.keys = [this, ...others].flatMap(({ keys }) => keys);
    all.computers = [this, ...others].flatMap(({ computers }) => computers);
    return all;
  }

  holdsAKey() {
    return this.keys.length > 0;
  }

  hasALineOf({ id }: Entry) {
    return this.keys.some(
      (key) =>
        key.entry.id === id && linesOf(this.withItsComputers(key)).length > 0,
    );
  }

  marksOnTheRowOf({ id }: Entry) {
    const key = this.keys.find(({ entry }) => entry.id === id);
    if (key === undefined) return [];
    const { isOld, stillUsed, toDelete } = this.marksOf(key);
    return [
      isOld && changeTheKey,
      stillUsed.length > 0 && theKeyBeforeIsStillUsed,
      toDelete.length > 0 && endTheKeyYouUsedBefore,
    ].filter((mark) => mark !== false);
  }

  marksToChangeOnTheRowOf(entry: Entry, further: (string | null)[]) {
    return [
      ...new Set([
        ...further.filter((mark) => mark !== null),
        ...this.marksOnTheRowOf(entry),
      ]),
    ];
  }

  onTheEditScreenOf({ id }: Entry) {
    const key = this.keys.find(({ entry }) => entry.id === id);
    if (key === undefined) return [];
    const now = this.device.now();
    const atTheComputers = this.withItsComputers(key);
    const marks = this.marksOf(key);
    return [
      ...asksOf(marks, now),
      ...factsOf(newestUseOf(atTheComputers), marks, now),
      ...sentencesOf(atTheComputers, now),
      ...(this.computers.some(({ kind }) => kind === "unread")
        ? [sentenceOf(theUsesAtTheComputersWereNotRead)]
        : []),
    ];
  }

  onTheRecordOf(shown: Entry | null) {
    const keys = this.keys
      .filter(({ entry }) => shown === null || entry.id === shown.id)
      .map((key) => this.withItsComputers(key));
    const now = this.device.now();
    const read = newestReadingOf(keys);
    const lines = keys
      .flatMap(linesOf)
      .toSorted(
        (one, other) => Date.parse(other.line.last) - Date.parse(one.line.last),
      );
    const ofTheComputers = this.sentencesOnTheComputers(
      shown !== null && keys.every(isOfAServiceAlone),
    );
    return [
      ...ofTheComputers.map(sentenceOf),
      (!ofTheComputers.includes(whatTheComputersTell) || keys.some(isTold)) &&
        sentenceOf(whatTheRecordHolds(shownNamesOfTheServices)),
      read !== null &&
        now.getTime() - read.getTime() >= timeAReadingTells &&
        sentenceOf(
          whenItWasReadAt(shownNamesOfTheServices, whenAdded(read, now)),
        ),
      lines.length === 0 &&
        this.computers.every(isSettled) &&
        h("p", { class: "empty" }, noLineYet),
      ...byTheirDays(lines, now).flatMap(([day, ofTheDay]) => [
        h("div", { class: "group-label" }, day),
        ...ofTheDay.map(shownLine),
      ]),
    ].filter((part) => part !== false);
  }

  private withItsComputers(key: KeyOnAScreen) {
    const atTheComputers = this.computers
      .flatMap((stand) => (stand.kind === "read" ? stand.lines : []))
      .filter(({ entry }) => entry === key.entry.id);
    return {
      ...key,
      atTheComputers,
      computersAreKnown: this.computers.every(isSettled),
    } satisfies KeyWithItsComputers;
  }

  private sentencesOnTheComputers(isOfAService: boolean) {
    const sentences = [
      ...new Set(this.computers.flatMap(({ kind }) => sentencesOfAStand[kind])),
    ];
    return isOfAService
      ? sentences.filter((sentence) => sentence !== whatTheComputersTell)
      : sentences;
  }

  private marksOf(key: KeyOnAScreen) {
    return marksOfUses(key, this.device.held(), this.device.now());
  }
}
