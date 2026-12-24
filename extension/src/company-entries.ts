import {
  agreementsOfTheCompanies,
  keepTheAgreementsOfTheCompanies,
} from "chrome-vault/src/agreements";
import type { Agreements } from "chrome-vault/src/agreements";
import type { AsksOfAMatch } from "chrome-vault/src/asks-of-a-match";
import { base64UrlOf } from "chrome-vault/src/base64url";
import { whileConnectedAs } from "chrome-vault/src/connection";
import type { OpenVault } from "chrome-vault/src/connection";
import {
  keyOfTheEntriesOfACompany,
  openedCiphertext,
} from "chrome-vault/src/entry-ciphertext";
import type { KeyOfEntries, Opened } from "chrome-vault/src/entry-ciphertext";
import type { KeptCompany } from "chrome-vault/src/kept-companies";
import type { Generation } from "chrome-vault/src/kinds-of-numbers";
import {
  answerToASend,
  ciphertextOfASend,
} from "chrome-vault/src/match-of-a-place";
import type {
  AnswerToASend,
  PlaceOfEntries,
  ReadEntry,
} from "chrome-vault/src/match-of-a-place";
import type { ListedEntry, Send } from "chrome-vault/src/match-plan";
import type {
  Answer,
  SigningDevice,
  StatusOfAnAnswer,
} from "chrome-vault/src/server";
import {
  ciphertextsOfTheCompany,
  entriesOfTheCompany,
  putAnEntryOfTheCompany,
} from "chrome-vault/src/server-of-companies";
import type {
  EntryOfTheCompany,
  StateOfACompany,
} from "chrome-vault/src/server-of-companies";
import { Stopped } from "chrome-vault/src/stopped";
import type { Entry } from "chrome-vault/src/vault";
import { plain } from "code-checks/values/kind";

export class CannotGoOn extends Error {}

export interface SharedCompany {
  company: string;
  kept: KeptCompany;
  newest: NonNullable<StateOfACompany["newest"]>;
}

export class EntriesOfACompany implements PlaceOfEntries {
  private readonly asks: AsksOfAMatch;
  private readonly holder: OpenVault;
  private readonly shared: SharedCompany;
  private readonly keys = new Map<Generation, KeyOfEntries | null>();

  constructor(asks: AsksOfAMatch, holder: OpenVault, shared: SharedCompany) {
    this.asks = asks;
    this.holder = holder;
    this.shared = shared;
  }

  readonly holds = (entry: Entry) => entry.company === this.shared.company;

  async agreements() {
    const { [this.shared.company]: agreements = {} } =
      await agreementsOfTheCompanies(this.holder);
    return agreements;
  }

  async keep(agreements: Agreements) {
    await this.whileItIsConnected(async () => {
      await keepTheAgreementsOfTheCompanies(this.holder, {
        ...(await agreementsOfTheCompanies(this.holder)),
        [this.shared.company]: agreements,
      });
    });
  }

  async whileItIsConnected<Got>(act: () => Promise<Got>) {
    const done = await whileConnectedAs(
      this.holder,
      this.asks.signing.device,
      async () => ({ got: await act() }),
    );
    if (done === null) throw new Stopped("locked");
    return done.got;
  }

  async listed() {
    const answer = await this.asked((device) =>
      entriesOfTheCompany(this.asks.server, device, this.shared.company),
    );
    return answer.entries.map((each) => this.listedAs(each));
  }

  async read(identifiers: string[]) {
    const { company } = this.shared;
    const answer = await this.asked((device) =>
      ciphertextsOfTheCompany(this.asks.server, device, {
        company,
        identifiers,
      }),
    );
    return Promise.all(
      answer.entries.map(async ({ ciphertext, ...version }) => {
        const key = await this.keyOf(version.generation);
        return {
          listed: this.listedAs(version),
          opened:
            key === null
              ? ({ kind: "not-read" } satisfies Opened)
              : await openedCiphertext(key, version, ciphertext),
        } satisfies ReadEntry;
      }),
    );
  }

  async put(send: Send) {
    const {
      company,
      newest: { generation },
    } = this.shared;
    const key = await this.keyOf(generation);
    if (key === null) return "not-taken" satisfies AnswerToASend;
    const ciphertext = base64UrlOf(await ciphertextOfASend(key, send));
    return answerToASend(
      await this.asks.asked((device) =>
        putAnEntryOfTheCompany(this.asks.server, device, {
          company,
          id: send.id,
          version: send.version,
          deleted: send.entry === null,
          generation,
          ciphertext,
        }),
      ),
    );
  }

  private async asked<Got>(
    request: (
      device: SigningDevice,
    ) => Promise<
      | Exclude<Answer, { kind: "taken" }>
      | { kind: "taken"; status: StatusOfAnAnswer; body: Got }
    >,
  ) {
    const answer = await this.asks.asked(request);
    if (answer.kind === "away") throw new Stopped("away");
    if (answer.kind !== "taken") throw new CannotGoOn();
    return answer.body;
  }

  private listedAs({ generation, ...version }: EntryOfTheCompany) {
    const { kept, newest } = this.shared;
    return {
      ...version,
      isLeftBehind: generation < kept.generationOfTheEntries,
      keyTurnedAt:
        generation < newest.generation ? newest.addedAt.toISOString() : null,
    } satisfies ListedEntry;
  }

  private async keyOf(generation: Generation) {
    const known = this.keys.get(generation);
    if (known !== undefined) return known;
    const { company, kept } = this.shared;
    const key = kept.keys[String(plain(generation))];
    const got =
      key === undefined
        ? null
        : await keyOfTheEntriesOfACompany({ company, generation }, key);
    this.keys.set(generation, got);
    return got;
  }
}
