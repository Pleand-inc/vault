import { connectedDeviceOf } from "chrome-vault/src/connection";
import {
  FileOfAChange,
  isInAPlaceReached,
  openedOn,
} from "chrome-vault/src/file-of-a-change";
import type { DeviceThatChanges } from "chrome-vault/src/file-of-a-change";
import type { WayToAnIssuer } from "chrome-vault/src/issuers";
import { entriesInUse } from "chrome-vault/src/moves";
import {
  makersOfTheUsesOf,
  nameOfTheServiceOfUsesFor,
  servicesOfUses,
} from "chrome-vault/src/services-of-uses";
import type {
  NameOfAServiceOfUses,
  ReadingAtAService,
} from "chrome-vault/src/services-of-uses";
import { Stopped } from "chrome-vault/src/stopped";
import {
  afterAReading,
  digestOfAValue,
  isToBeAskedAbout,
  keysSeenIn,
  timesOfTheQuestionsIn,
  withAQuestion,
  withTheIdentifier,
} from "chrome-vault/src/uses-of-a-key";
import type { Question, ToldByAReading } from "chrome-vault/src/uses-of-a-key";
import type { Entry } from "chrome-vault/src/vault";

export interface DeviceThatReadsUses extends DeviceThatChanges {
  way: WayToAnIssuer;
}

interface KeyToRead {
  entry: Entry;
  service: NameOfAServiceOfUses;
  makers: string[];
}

interface ReadKey extends Pick<KeyToRead, "entry" | "service"> {
  told: ToldByAReading;
}

type MayBeAskedAbout = (entry: Entry) => boolean;

const keysToReadIn = (entries: Entry[]) =>
  entriesInUse(entries).flatMap((entry) => {
    const service = nameOfTheServiceOfUsesFor(entry);
    const makers = makersOfTheUsesOf(entry, entries).map(
      ({ password }) => password,
    );
    return service === null || makers.length === 0
      ? []
      : [{ entry, service, makers } satisfies KeyToRead];
  });

const isTheSameKey = (one: Entry, other: Entry) =>
  one.id === other.id && one.password === other.password;

class ReadingOfUses {
  private readonly device: DeviceThatReadsUses;
  private readonly file: FileOfAChange;
  private readonly at: Date;
  private readonly services = new Map<
    NameOfAServiceOfUses,
    ReadingAtAService
  >();

  constructor(device: DeviceThatReadsUses, file: FileOfAChange) {
    this.device = device;
    this.file = file;
    this.at = file.now();
  }

  async run() {
    if (keysToReadIn(await this.file.entries()).length === 0) return;
    const mayBeAskedAbout = await this.keysThatMayBeAskedAbout();
    const read = new Array<ReadKey>();
    for (const key of keysToReadIn(await this.file.entries()))
      read.push(await this.readAtItsService(key));
    await this.changeEach(read, (entry, { told }) =>
      afterAReading(entry, told),
    );
    for (const key of read)
      if (mayBeAskedAbout(key.entry)) await this.askAbout(key);
  }

  private async keysThatMayBeAskedAbout() {
    if ((await connectedDeviceOf(this.file.holder)) === null)
      return (() => true) satisfies MayBeAskedAbout;
    if (!(await this.hasAQuestion()))
      return (() => false) satisfies MayBeAskedAbout;
    const reached = await this.device.match();
    return ((entry) =>
      reached.wordsOfTheShops !== null &&
      isInAPlaceReached(entry, reached)) satisfies MayBeAskedAbout;
  }

  private async hasAQuestion() {
    for (const { entry, service } of keysToReadIn(await this.file.entries()))
      if (isToBeAskedAbout(entry, await this.questionAbout(entry, service)))
        return true;
    return false;
  }

  private async questionAbout(entry: Entry, service: string) {
    return {
      service,
      digest: await digestOfAValue(entry.password),
      at: this.at,
    } satisfies Question;
  }

  private async readAtItsService({ entry, service, makers }: KeyToRead) {
    return {
      entry,
      service,
      told: {
        ...(await this.questionAbout(entry, service)),
        standOf: await this.readingAt(service).listsSeenBy(makers),
        asked: timesOfTheQuestionsIn(entry),
      },
    } satisfies ReadKey;
  }

  private readingAt(name: NameOfAServiceOfUses) {
    const begun = this.services.get(name);
    if (begun !== undefined) return begun;
    const reading = servicesOfUses[name].begin({
      fetch: async (...sent) => {
        if ((await this.device.keyOfTheFile()) === null)
          throw new Stopped("locked");
        return this.device.way.fetch(...sent);
      },
    });
    this.services.set(name, reading);
    return reading;
  }

  private async askAbout(key: ReadKey) {
    const { entry, service, told } = key;
    const isDue = (await this.file.entries()).some(
      (each) => isTheSameKey(each, entry) && isToBeAskedAbout(each, told),
    );
    if (!isDue) return;
    const askedAt = this.file.now();
    const { entries } = await this.changeEach([key], (each) =>
      withAQuestion(each, { service, digest: told.digest, at: askedAt }),
    );
    const isWritten = entries.some(
      (each) =>
        isTheSameKey(each, entry) &&
        keysSeenIn(each).some(
          (seen) =>
            seen.digest === told.digest &&
            seen.askedAt === askedAt.toISOString(),
        ),
    );
    if (!isWritten) return;
    const id = await this.readingAt(service).identifierOf(entry.password);
    if (id === null || told.standOf(id).kind !== "held") return;
    await this.changeEach([key], (each) =>
      afterAReading(withTheIdentifier(each, told.digest, id), told),
    );
  }

  private changeEach(
    read: ReadKey[],
    change: (entry: Entry, key: ReadKey) => Entry,
  ) {
    return this.file.change((entries) =>
      entries.map((entry) => {
        const key = read.find((each) => isTheSameKey(each.entry, entry));
        return key === undefined ? entry : change(entry, key);
      }),
    );
  }
}

export async function readTheUsesOn(device: DeviceThatReadsUses) {
  const holder = await openedOn(device);
  if (holder === null) return;
  await new ReadingOfUses(device, new FileOfAChange(device, holder)).run();
}
