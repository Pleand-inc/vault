import { randomBytes } from "chrome-vault/src/crypto";
import {
  isStillBeingMade,
  keyBeingMadeIn,
  keyMadeIn,
  withAFailureOfAKey,
  withAKeyBeingMade,
  withTheMadeKey,
  withTheNewKey,
  withoutTheKeyBeingMade,
} from "chrome-vault/src/fields-of-a-key-change";
import type {
  KeyBeingMade,
  ReasonOfAFailure,
} from "chrome-vault/src/fields-of-a-key-change";
import type {
  DeviceThatChanges,
  FileOfAChange,
  StandWithTheAccount,
} from "chrome-vault/src/file-of-a-change";
import type { Issuer, Issuers, MadeKey } from "chrome-vault/src/issuers";
import { holdsTheKey } from "chrome-vault/src/keys-at-the-issuer";
import type { KeyAtTheIssuer } from "chrome-vault/src/keys-at-the-issuer";
import {
  KeysOfTheFile,
  isCalledOff,
  servedChangeOfTheKey,
} from "chrome-vault/src/keys-to-change";
import type { IssuersOfADevice } from "chrome-vault/src/keys-to-change";
import { countOfBytes } from "chrome-vault/src/kinds-of-numbers";
import type { WhatAMatchReached } from "chrome-vault/src/match";
import { entriesInUse } from "chrome-vault/src/moves";
import { QuestionsToAnIssuer } from "chrome-vault/src/questions-to-an-issuer";
import type { Entry } from "chrome-vault/src/vault";

export interface DeviceOfTheKeyChanges extends DeviceThatChanges {
  issuers: Issuers;
}

export interface WhereKeysChange {
  device: DeviceOfTheKeyChanges;
  file: FileOfAChange;
  held: IssuersOfADevice;
}

type StandOfTheKey =
  | { kind: "gone" }
  | { kind: "called-off" }
  | { kind: StandWithTheAccount; key: Entry };

type NextOfAKey = (key: Entry, now: Date) => Entry;

const bytesOfAName = countOfBytes.of(8);

function newNameOfAKey(now: Date) {
  const day = now.toISOString().slice(0, 10).replaceAll("-", "");
  const drawn = Array.from(randomBytes(bytesOfAName), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return `vault-${day}-${drawn}` as const;
}

class ChangeOfAKey {
  private readonly where: WhereKeysChange;
  private readonly being: KeyBeingMade;
  private readonly issuer: Issuer;
  private readonly questions: QuestionsToAnIssuer;
  private held: IssuersOfADevice;
  private account: string | null = null;
  private made: KeyAtTheIssuer | null = null;
  private readonly place: Entry;

  constructor(where: WhereKeysChange, place: Entry, being: KeyBeingMade) {
    const issuer = where.held.issuers[being.issuer];
    if (issuer === undefined)
      throw new TypeError("a change without an issuer of the build began");
    this.where = where;
    this.held = where.held;
    this.place = place;
    this.being = being;
    this.issuer = issuer;
    this.questions = new QuestionsToAnIssuer(where.device, issuer);
  }

  async begins() {
    const stand = await this.standAfterAMatch();
    if (stand.kind === "refused") return this.fails(null);
    if (stand.kind !== "agreed") return this.leaves();
    const account = await this.accountOfThePresent(stand.key);
    if (account === null) return undefined;
    const maker = await this.makerOf(account);
    if (maker === null) return undefined;
    if (!(await this.mayAskForTheKey())) return this.leaves();
    const answer = await this.issuer.make(maker, this.being.name);
    if (answer.kind === "no-answer") return undefined;
    if (answer.kind === "made") return this.keeps(answer.key);
    return this.fails(answer.kind === "not-allowed" ? "no-maker" : null);
  }

  async goesOnAfter(reached: WhatAMatchReached) {
    this.made = keyMadeIn(this.place);
    return this.made === null
      ? this.endsWhatHasItsName()
      : this.goesOnFrom(await this.standAfter(reached));
  }

  private holdersIn(entries: Entry[]) {
    return entriesInUse(entries).filter(
      (entry) => keyBeingMadeIn(entry)?.name === this.being.name,
    );
  }

  private isCalledOff(key: Entry) {
    return isCalledOff(key, this.being, this.held.wordsOfTheShops);
  }

  private async changes(next: NextOfAKey) {
    const { isChanged } = await this.where.file.change((entries) => {
      const holders = this.holdersIn(entries);
      const now = this.where.file.now();
      return entries.map((entry) =>
        holders.includes(entry) ? next(entry, now) : entry,
      );
    });
    return isChanged;
  }

  private async settles(next: NextOfAKey) {
    const isSettled = await this.changes((key, now) =>
      this.isCalledOff(key) ? withoutTheKeyBeingMade(key, now) : next(key, now),
    );
    if (!isSettled && this.made !== null) await this.endsAtOnce(this.made);
  }

  private leaves() {
    return this.settles(withoutTheKeyBeingMade);
  }

  private fails(why: ReasonOfAFailure | null) {
    return this.settles((key, at) => withAFailureOfAKey(key, { at, why }));
  }

  private async standAfterAMatch() {
    const reached = await this.where.device.match();
    if (reached.wordsOfTheShops !== null)
      this.held = { ...this.held, wordsOfTheShops: reached.wordsOfTheShops };
    return this.standAfter(reached);
  }

  private async standAfter(reached: WhatAMatchReached) {
    const { file } = this.where;
    const [key] = this.holdersIn(await file.entries());
    if (key === undefined) return { kind: "gone" } satisfies StandOfTheKey;
    if (this.isCalledOff(key))
      return { kind: "called-off" } satisfies StandOfTheKey;
    return {
      kind: await file.standOf(key, reached),
      key,
    } satisfies StandOfTheKey;
  }

  private async accountOfThePresent({ password }: Entry) {
    if (this.account !== null) return this.account;
    const answer = await this.questions.about(password);
    if (answer.kind === "taken") {
      this.account = answer.account;
      return this.account;
    }
    await this.fails(answer.kind === "refused" ? "key-refused" : null);
    return null;
  }

  private async makers() {
    return new KeysOfTheFile(
      await this.where.file.entries(),
      this.held,
    ).makersAt(this.being.issuer, this.place);
  }

  private async makerOf(account: string) {
    const maker = await this.questions.makerOf(account, await this.makers());
    if (maker.kind === "maker") return maker.value;
    await this.fails(maker.kind === "none" ? "no-maker" : null);
    return null;
  }

  private async mayAskForTheKey() {
    const { file } = this.where;
    const [key] = this.holdersIn(await file.entries());
    return (
      key !== undefined &&
      !this.isCalledOff(key) &&
      isStillBeingMade(this.being, file.now())
    );
  }

  private async keeps(key: MadeKey) {
    this.made = { issuer: this.being.issuer, ...key };
    const isKept = await this.changes((entry, now) =>
      withTheMadeKey(entry, key, now),
    );
    return isKept
      ? this.goesOnFrom(await this.standAfterAMatch())
      : this.endsAtOnce(this.made);
  }

  private async goesOnFrom(stand: StandOfTheKey) {
    if (stand.kind === "open") return undefined;
    if (stand.kind === "refused") return this.fails(null);
    if (stand.kind !== "agreed" || this.made === null) return this.leaves();
    const account = await this.accountOfThePresent(stand.key);
    return account === null ? undefined : this.tries(this.made, account);
  }

  private async tries({ password }: KeyAtTheIssuer, account: string) {
    const answer = await this.questions.aboutUntil(
      password,
      ({ kind }) => kind === "taken",
    );
    if (answer.kind !== "taken" || answer.account !== account)
      return this.fails(null);
    await this.settles(withTheNewKey);
    await this.where.device.match();
    return undefined;
  }

  private async endsAtOnce(made: KeyAtTheIssuer) {
    const { id } = made;
    const entries = await this.where.file.entries();
    const isStillHeld =
      new KeysOfTheFile(entries, this.held).uses(made) ||
      entries.some((entry) => holdsTheKey(entry, made));
    if (id === undefined || isStillHeld) return;
    const makers = await this.makers();
    await this.questions.askedUntil(
      () => this.asksForTheEndOf(id, makers),
      ({ kind }) => kind !== "no-answer",
    );
  }

  private async asksForTheEndOf(id: string, makers: Entry[]) {
    const present =
      this.account === null
        ? await this.questions.about(this.place.password)
        : ({ kind: "taken", account: this.account } as const);
    if (present.kind !== "taken") return present;
    const maker = await this.questions.makerOf(present.account, makers);
    return maker.kind === "maker" ? this.issuer.end(maker.value, id) : maker;
  }

  private async endsWhatHasItsName() {
    let isTaken = false;
    for (const { password: maker } of await this.makers()) {
      const found = await this.issuer.find(maker, this.being.name);
      if (found.kind === "no-answer") return;
      if (found.kind === "refused") continue;
      isTaken = true;
      if (!(await this.endsEach(found.ids, maker))) return;
    }
    if (isTaken) await this.fails(null);
  }

  private async endsEach(ids: string[], maker: string) {
    for (const id of ids)
      if ((await this.issuer.end(maker, id)).kind !== "ended") return false;
    return true;
  }
}

export async function goOnWithTheKey(
  where: WhereKeysChange,
  key: Entry,
  reached: WhatAMatchReached,
) {
  const being = keyBeingMadeIn(key);
  if (being !== null)
    await new ChangeOfAKey(where, key, being).goesOnAfter(reached);
}

export async function changeTheKey(where: WhereKeysChange, id: Entry["id"]) {
  const { file, held } = where;
  const dueIn = (entries: Entry[]) =>
    new KeysOfTheFile(entries, held)
      .toChange(file.now())
      .find((key) => key.id === id);
  const key = dueIn(await file.entries());
  const change = key && servedChangeOfTheKey(key, held);
  if (!change) return;
  const now = file.now();
  const being = {
    issuer: change.issuer,
    name: newNameOfAKey(now),
    since: now.toISOString(),
  } satisfies KeyBeingMade;
  const { isChanged } = await file.change((entries) => {
    const due = dueIn(entries);
    return entries.map((entry) =>
      entry === due ? withAKeyBeingMade(entry, being) : entry,
    );
  });
  if (isChanged) await new ChangeOfAKey(where, key, being).begins();
}
