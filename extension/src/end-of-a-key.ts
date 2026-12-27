import type { WhereKeysChange } from "chrome-vault/src/change-of-a-key";
import type { AccountOfAValue, Issuer } from "chrome-vault/src/issuers";
import {
  holdsTheKey,
  withATryOfTheKey,
  withoutTheEndedKey,
} from "chrome-vault/src/keys-at-the-issuer";
import type { KeyAtTheIssuer } from "chrome-vault/src/keys-at-the-issuer";
import { KeysOfTheFile } from "chrome-vault/src/keys-to-change";
import { entriesInUse } from "chrome-vault/src/moves";
import { QuestionsToAnIssuer } from "chrome-vault/src/questions-to-an-issuer";
import type { Entry } from "chrome-vault/src/vault";

type OutcomeOfAnEnd = "ended" | "tried" | "left";

export class EndOfAKey {
  private readonly where: WhereKeysChange;
  private readonly entry: Entry;
  private readonly key: KeyAtTheIssuer;

  constructor(where: WhereKeysChange, entry: Entry, key: KeyAtTheIssuer) {
    this.where = where;
    this.entry = entry;
    this.key = key;
  }

  async run() {
    const outcome = await this.outcome();
    if (outcome === "left") return;
    const next = outcome === "ended" ? withoutTheEndedKey : withATryOfTheKey;
    await this.where.file.change((entries) => {
      const inUse = entriesInUse(entries);
      const now = this.where.file.now();
      return entries.map((entry) =>
        inUse.includes(entry) && holdsTheKey(entry, this.key)
          ? next(entry, this.key, now)
          : entry,
      );
    });
  }

  private async outcome() {
    const issuer = this.where.held.issuers[this.key.issuer];
    const { keys } = await this.fileNow();
    if (issuer === undefined || keys.isOfAShop(this.entry))
      return "tried" satisfies OutcomeOfAnEnd;
    const questions = new QuestionsToAnIssuer(this.where.device, issuer);
    const found = await questions.about(this.key.password);
    if (found.kind === "refused") return "ended" satisfies OutcomeOfAnEnd;
    return found.kind === "taken"
      ? this.endsWith(questions, issuer, found)
      : ("tried" satisfies OutcomeOfAnEnd);
  }

  private async fileNow() {
    const entries = await this.where.file.entries();
    return { entries, keys: new KeysOfTheFile(entries, this.where.held) };
  }

  private async endsWith(
    questions: QuestionsToAnIssuer,
    issuer: Issuer,
    found: AccountOfAValue,
  ) {
    const id = this.key.id ?? found.id;
    const maker = await questions.makerOf(
      found.account,
      (await this.fileNow()).keys.makersAt(this.key.issuer, this.entry),
    );
    if (id === undefined || maker.kind !== "maker")
      return "tried" satisfies OutcomeOfAnEnd;
    const { entries, keys } = await this.fileNow();
    const isStillToEnd =
      entriesInUse(entries).some((entry) => holdsTheKey(entry, this.key)) &&
      !keys.uses(this.key);
    if (!isStillToEnd) return "left" satisfies OutcomeOfAnEnd;
    if ((await issuer.end(maker.value, id)).kind !== "ended")
      return "tried" satisfies OutcomeOfAnEnd;
    const after = await questions.aboutUntil(
      this.key.password,
      ({ kind }) => kind === "refused",
    );
    return after.kind === "refused"
      ? ("ended" satisfies OutcomeOfAnEnd)
      : ("tried" satisfies OutcomeOfAnEnd);
  }
}
