import type { Agreements } from "chrome-vault/src/agreements";
import type { AsksOfAMatch } from "chrome-vault/src/asks-of-a-match";
import {
  ciphertextOfADeletion,
  ciphertextOfAnEntry,
} from "chrome-vault/src/entry-ciphertext";
import type { KeyOfEntries, Opened } from "chrome-vault/src/entry-ciphertext";
import type { FileOfAMatch } from "chrome-vault/src/file-of-a-match";
import { countOfEntries } from "chrome-vault/src/kinds-of-numbers";
import {
  appliedTo,
  identifiersToReadIn,
  planOf,
} from "chrome-vault/src/match-plan";
import type {
  ListedEntry,
  Send,
  Situation,
  Step,
} from "chrome-vault/src/match-plan";
import type { Answer } from "chrome-vault/src/server";
import type { CountsOfAMatch } from "chrome-vault/src/state-of-the-match";
import { Stopped } from "chrome-vault/src/stopped";
import type { Entry } from "chrome-vault/src/vault";

export interface RunOfAMatch {
  asks: AsksOfAMatch;
  file: FileOfAMatch;
  taken: Set<string>;
  nameOfTheDevice: () => Promise<string>;
}

export interface ReadEntry {
  listed: ListedEntry;
  opened: Opened;
}

export type AnswerToASend = "taken" | "another-was-first" | "not-taken";

export interface PlaceOfEntries {
  holds: (entry: Entry) => boolean;
  agreements: () => Promise<Agreements>;
  keep: (agreements: Agreements) => Promise<void>;
  whileItIsConnected: <Got>(act: () => Promise<Got>) => Promise<Got>;
  listed: () => Promise<ListedEntry[]>;
  read: (identifiers: string[]) => Promise<ReadEntry[]>;
  put: (send: Send) => Promise<AnswerToASend>;
}

export const ciphertextOfASend = (
  key: KeyOfEntries,
  { id, version, entry }: Send,
) =>
  entry === null
    ? ciphertextOfADeletion(key, id, version)
    : ciphertextOfAnEntry(key, entry, version);

export function answerToASend(answer: Answer) {
  if (answer.kind === "away") throw new Stopped("away");
  if (answer.kind === "taken") return "taken" satisfies AnswerToASend;
  return answer.kind === "refused" && answer.status === 409
    ? ("another-was-first" satisfies AnswerToASend)
    : ("not-taken" satisfies AnswerToASend);
}

const mostCiphertextsAtOnce = 40;

export class MatchOfAPlace {
  isToRunAgain = false;
  hasAStepLeft = false;
  readonly notTaken = new Array<string>();
  private readonly run: RunOfAMatch;
  private readonly place: PlaceOfEntries;
  private agreements: Agreements = {};
  private kept = "";

  constructor(run: RunOfAMatch, place: PlaceOfEntries) {
    this.run = run;
    this.place = place;
  }

  async matched() {
    const agreements = await this.place.agreements();
    this.kept = JSON.stringify(agreements);
    const situation = {
      entries: await this.run.file.entries(),
      isOfThePlace: this.place.holds,
      taken: this.run.taken,
      listed: await this.place.listed(),
      agreements,
    } satisfies Situation;
    const read = await this.read(await identifiersToReadIn(situation));
    const plan = await planOf(
      {
        ...situation,
        listed: situation.listed.map(
          (each) => read.get(each.id)?.listed ?? each,
        ),
      },
      Object.fromEntries(
        [...read].map(([id, { opened }]) => [id, opened] as const),
      ),
      await this.run.nameOfTheDevice(),
    );
    this.agreements = plan.agreements;
    const { applied } = await this.place.whileItIsConnected(() =>
      this.run.file.change((entries) => appliedTo(entries, plan.steps)),
    );
    this.hasAStepLeft = applied.length < plan.steps.length;
    for (const step of applied) this.agree(step.agreed);
    await this.keep();
    for (const send of applied.flatMap((step) => step.sends))
      await this.send(send);
    return {
      kept: countOfEntries.of(Object.keys(this.agreements).length),
      overTheSize: countOfEntries.sum(applied.map((step) => step.overTheSize)),
      notRead: plan.notRead,
    } satisfies CountsOfAMatch;
  }

  private async read(identifiers: string[]) {
    const read = new Map<string, ReadEntry>();
    for (
      let start = 0;
      start < identifiers.length;
      start += mostCiphertextsAtOnce
    )
      for (const each of await this.place.read(
        identifiers.slice(start, start + mostCiphertextsAtOnce),
      ))
        read.set(each.listed.id, each);
    return read;
  }

  private async keep() {
    const text = JSON.stringify(this.agreements);
    if (text === this.kept) return;
    await this.run.asks.open();
    await this.place.keep(this.agreements);
    this.kept = text;
  }

  private agree(agreed: Step["agreed"]) {
    this.agreements = Object.fromEntries(
      Object.entries({ ...this.agreements, ...agreed }).flatMap(
        ([id, agreement]) => (agreement === null ? [] : [[id, agreement]]),
      ),
    );
    for (const id of Object.keys(this.agreements)) this.run.taken.add(id);
  }

  private async send(send: Send) {
    const answer = await this.place.put(send);
    if (answer === "another-was-first") {
      this.isToRunAgain = true;
      return;
    }
    if (answer === "not-taken") {
      this.notTaken.push(send.id);
      return;
    }
    this.agree({ [send.id]: send.agreed });
    await this.keep();
  }
}
