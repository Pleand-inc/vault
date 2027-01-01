import { agreementsOf } from "chrome-vault/src/agreements";
import type { Agreements } from "chrome-vault/src/agreements";
import type { AnswersAboutKeys } from "chrome-vault/src/answers-about-keys";
import { copySealedFor } from "chrome-vault/src/copy-for-an-asking-device";
import type { ReaderOfACopy } from "chrome-vault/src/copy-for-an-asking-device";
import type { VersionOfAnEntry } from "chrome-vault/src/entry-ciphertext";
import { settingsOfTheKeysOn } from "chrome-vault/src/kept-settings-of-the-keys";
import { keyGivenWithoutAPerson } from "chrome-vault/src/keys-for-an-approval";
import {
  isKeyOfThePerson,
  versionAgreedOn,
} from "chrome-vault/src/match-of-the-permissions";
import type { VaultOfAPerson } from "chrome-vault/src/match-of-the-permissions";
import {
  entryOfAnOffer,
  hasTheNameOf,
  isTheSameKeyAs,
} from "chrome-vault/src/offered-key";
import { entriesOf } from "chrome-vault/src/server";
import { putThePermissionOfAnOffer } from "chrome-vault/src/server-of-allowed-keys";
import { endAnOffer, offersOf } from "chrome-vault/src/server-of-offered-keys";
import type { Offer } from "chrome-vault/src/server-of-offered-keys";
import { settingsForAKeyBy } from "chrome-vault/src/settings-of-the-keys";
import { isKey } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";

type AnswerToThePermission = Awaited<
  ReturnType<typeof putThePermissionOfAnOffer>
>;

const keysNamedAs = (entries: Entry[], offered: Entry) =>
  entries.filter((entry) => isKey(entry) && hasTheNameOf(entry, offered));

const isFreeFor = (entries: Entry[], offered: Entry) =>
  entries.every(({ id }) => id !== offered.id) &&
  keysNamedAs(entries, offered).length === 0;

function keyToAllow(entries: Entry[], offered: Entry) {
  const taken = entries.find(({ id }) => id === offered.id);
  if (taken !== undefined) return isKeyOfThePerson(taken) ? taken : null;
  const [held, ...others] = keysNamedAs(entries, offered);
  return held !== undefined &&
    others.length === 0 &&
    isKeyOfThePerson(held) &&
    isTheSameKeyAs(held, offered)
    ? held
    : null;
}

const areAgreedOn = (listed: VersionOfAnEntry[], agreements: Agreements) =>
  listed.every(
    ({ id, version, deleted }) =>
      deleted || agreements[id]?.version === version,
  );

const endsTheOffer = (answer: AnswerToThePermission) =>
  answer.kind === "taken" &&
  (answer.status !== 409 ||
    ("reason" in answer.body && answer.body.reason === "another-state"));

export class MatchOfTheOffers {
  isToRunAgain = false;
  private readonly vault: VaultOfAPerson;
  private readonly answers: AnswersAboutKeys;
  private readonly mayTake: boolean;

  constructor(
    vault: VaultOfAPerson,
    answers: AnswersAboutKeys,
    mayTake: boolean,
  ) {
    this.vault = vault;
    this.answers = answers;
    this.mayTake = mayTake;
  }

  async run() {
    for (const offer of await this.offers()) await this.lookAt(offer);
  }

  private async offers() {
    const { asks } = this.vault;
    const answer = await asks.asked((device) => offersOf(asks.server, device));
    return answer.kind === "taken" ? answer.body.value : [];
  }

  private async lookAt(offer: Offer) {
    const reader = await this.answers.readerOf(offer.askingDevice);
    if (reader === null) return;
    const offered = await entryOfAnOffer(reader, offer);
    if (offered === null) return;
    const entries = await this.vault.file.entries();
    const held = keyToAllow(entries, offered);
    if (held !== null) await this.allow(held, offer, reader);
    else if (this.mayTake && isFreeFor(entries, offered))
      await this.take(offered);
  }

  private async take(offered: Entry) {
    const { asks, file, holder } = this.vault;
    const answer = await asks.asked((device) => entriesOf(asks.server, device));
    if (answer.kind !== "taken") return;
    const { entries: listed } = answer.body;
    if (listed.some(({ id, deleted }) => id === offered.id && deleted)) {
      await this.end(offered.id);
      return;
    }
    if (!areAgreedOn(listed, await agreementsOf(holder))) return;
    const { isChanged } = await file.change(async (entries) =>
      isFreeFor(entries, offered)
        ? { entries: [...entries, offered], isChanged: true }
        : { entries, isChanged: false },
    );
    this.isToRunAgain ||= isChanged;
  }

  private async allow(held: Entry, offer: Offer, reader: ReaderOfACopy) {
    const { asks, holder } = this.vault;
    const version = await versionAgreedOn(held, await agreementsOf(holder));
    if (version === null) return;
    const settings = await this.answers.settings();
    if (settings === null) return;
    if (keyGivenWithoutAPerson(held, () => settings) === null) {
      await this.end(offer.id);
      return;
    }
    const key = keyGivenWithoutAPerson(
      held,
      settingsForAKeyBy(await settingsOfTheKeysOn(holder)),
    );
    if (key === null) return;
    const copy = await copySealedFor(
      reader,
      {
        id: offer.id,
        askingDevice: offer.askingDevice,
        entry: held.id,
        version,
      },
      key,
    );
    const answer = await asks.asked((device) =>
      putThePermissionOfAnOffer(asks.server, device, copy),
    );
    if (endsTheOffer(answer)) await this.end(offer.id);
  }

  private end(id: string) {
    const { asks } = this.vault;
    return asks.asked((device) => endAnOffer(asks.server, device, id));
  }
}
