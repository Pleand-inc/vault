import { agreementsOf, keepTheAgreements } from "chrome-vault/src/agreements";
import type { Agreements } from "chrome-vault/src/agreements";
import { AnswersAboutKeys } from "chrome-vault/src/answers-about-keys";
import { AsksOfAMatch } from "chrome-vault/src/asks-of-a-match";
import type { AsksOfADevice } from "chrome-vault/src/asks-of-a-match";
import {
  matchTheCompanies,
  noCompanyIsMatched,
} from "chrome-vault/src/company-match";
import type { CompaniesToMatch } from "chrome-vault/src/company-match";
import {
  changeTheConnection,
  connectedDeviceOf,
  connectionOf,
  markAsEnded,
  whileConnectedAs,
} from "chrome-vault/src/connection";
import type {
  OpenVault,
  StorageOfAConnection,
} from "chrome-vault/src/connection";
import {
  keyOfTheEntries,
  openedCiphertext,
} from "chrome-vault/src/entry-ciphertext";
import type {
  KeyOfEntries,
  VersionOfAnEntry,
} from "chrome-vault/src/entry-ciphertext";
import { FileOfAMatch, openedFileOf } from "chrome-vault/src/file-of-a-match";
import type { DeviceWithAFile } from "chrome-vault/src/file-of-a-match";
import {
  identifiersTakenBy,
  leaveEachCompany,
} from "chrome-vault/src/leaving-companies";
import type { VaultWithCompanies } from "chrome-vault/src/leaving-companies";
import {
  MatchOfAPlace,
  answerToASend,
  ciphertextOfASend,
} from "chrome-vault/src/match-of-a-place";
import type {
  PlaceOfEntries,
  ReadEntry,
} from "chrome-vault/src/match-of-a-place";
import { MatchOfTheOffers } from "chrome-vault/src/match-of-the-offers";
import { MatchOfThePermissions } from "chrome-vault/src/match-of-the-permissions";
import type { ListedEntry, Send } from "chrome-vault/src/match-plan";
import { askForTheWordsOfTheShops } from "chrome-vault/src/request-for-the-words-of-the-shops";
import { ciphertextsOf, entriesOf, putAnEntry } from "chrome-vault/src/server";
import type {
  OutcomeOfAMatch,
  StateOfTheMatch,
} from "chrome-vault/src/state-of-the-match";
import { Stopped } from "chrome-vault/src/stopped";
import type { ReasonToStop } from "chrome-vault/src/stopped";
import { STATE_OF_THE_MATCH } from "chrome-vault/src/store";
import type { Entry } from "chrome-vault/src/vault";
import { keepTheWordsOfTheShops } from "chrome-vault/src/words-of-the-shops";
import type { WordsOfTheShops } from "chrome-vault/src/words-of-the-shops";
import { plain } from "code-checks/values/kind";

export interface DeviceOfAMatch extends AsksOfADevice, DeviceWithAFile {
  local: StorageOfAConnection;
  nameOfTheDevice: () => Promise<string>;
}

export interface WhatAMatchReached {
  again: boolean;
  companies: string[];
  notTaken: string[];
  wordsOfTheShops: WordsOfTheShops | null;
}

const nothingReached = {
  again: false,
  companies: [],
  notTaken: [],
  wordsOfTheShops: null,
} satisfies WhatAMatchReached;

async function openedVaultOn(device: DeviceOfAMatch) {
  const keyOfTheFile = await device.keyOfTheFile();
  if (keyOfTheFile === null) return null;
  const opened = await openedFileOf(device, keyOfTheFile);
  if (opened === null) return null;
  return {
    holder: {
      kind: "open",
      keyOfTheFile,
      vault: opened.vault.id,
      storage: device.local,
    },
    file: new FileOfAMatch(device, opened.vault.id, opened),
  } satisfies VaultWithCompanies;
}

const listedAs = (version: VersionOfAnEntry) =>
  ({
    ...version,
    isLeftBehind: false,
    keyTurnedAt: null,
  }) satisfies ListedEntry;

class EntriesOfThePerson implements PlaceOfEntries {
  private readonly asks: AsksOfAMatch;
  private readonly holder: OpenVault;
  private readonly key: KeyOfEntries;

  constructor(asks: AsksOfAMatch, holder: OpenVault, key: KeyOfEntries) {
    this.asks = asks;
    this.holder = holder;
    this.key = key;
  }

  readonly holds = (entry: Entry) => entry.company === undefined;

  agreements() {
    return agreementsOf(this.holder);
  }

  keep(agreements: Agreements) {
    return keepTheAgreements(this.holder, agreements);
  }

  whileItIsConnected<Got>(act: () => Promise<Got>) {
    return act();
  }

  async listed() {
    const answer = await this.asks.asked((device) =>
      entriesOf(this.asks.server, device),
    );
    if (answer.kind !== "taken") throw new Stopped("away");
    return answer.body.entries.map(listedAs);
  }

  async read(identifiers: string[]) {
    const answer = await this.asks.asked((device) =>
      ciphertextsOf(this.asks.server, device, identifiers),
    );
    if (answer.kind !== "taken") throw new Stopped("away");
    return Promise.all(
      answer.body.entries.map(
        async ({ ciphertext, ...version }) =>
          ({
            listed: listedAs(version),
            opened: await openedCiphertext(this.key, version, ciphertext),
          }) satisfies ReadEntry,
      ),
    );
  }

  async put(send: Send) {
    const ciphertext = await ciphertextOfASend(this.key, send);
    return answerToASend(
      await this.asks.asked((device) =>
        putAnEntry(this.asks.server, device, {
          id: send.id,
          version: send.version,
          deleted: send.entry === null,
          ciphertext,
        }),
      ),
    );
  }
}

type PartOfARun = Pick<MatchOfThePermissions, "run">;

class MatchOfADevice {
  private readonly device: DeviceOfAMatch;
  private readonly by: CompaniesToMatch;

  constructor(device: DeviceOfAMatch, by: CompaniesToMatch) {
    this.device = device;
    this.by = by;
  }

  async run() {
    const { asks, holder, keyOfTheAccount } = this.by;
    const ofThePerson = new MatchOfAPlace(
      this.by,
      new EntriesOfThePerson(
        asks,
        holder,
        await keyOfTheEntries(keyOfTheAccount),
      ),
    );
    try {
      await this.by.file.keepTheTimeOfTheConnection(
        new Date(plain(this.device.way.now())),
      );
      const counts = await ofThePerson.matched();
      await this.tell(
        ofThePerson.notTaken.length > 0
          ? { kind: "stopped" }
          : { kind: "ended", ...counts },
      );
    } catch (error) {
      if (!(error instanceof Stopped)) throw error;
      await this.stopped(error.reason);
      return {
        ...nothingReached,
        again: ofThePerson.isToRunAgain,
        notTaken: ofThePerson.notTaken,
      } satisfies WhatAMatchReached;
    }
    const companies = await this.companiesMatched();
    const isToRunAgain = ofThePerson.isToRunAgain || companies.again;
    const isAnOfferTaken = await this.keysMatched(
      companies.isWhole && !isToRunAgain,
    );
    return {
      again: isToRunAgain || isAnOfferTaken,
      companies: companies.shared,
      notTaken: [...ofThePerson.notTaken, ...companies.notTaken],
      wordsOfTheShops: await this.wordsAnswered(),
    } satisfies WhatAMatchReached;
  }

  private async companiesMatched() {
    try {
      return await matchTheCompanies(this.by);
    } catch (error) {
      await this.endIfItIsNotRecognized(error);
      return noCompanyIsMatched;
    }
  }

  private async keysMatched(mayTakeAnOffer: boolean) {
    const answers = new AnswersAboutKeys(this.by);
    await this.whileConnected(new MatchOfThePermissions(this.by, answers));
    const offers = new MatchOfTheOffers(this.by, answers, mayTakeAnOffer);
    await this.whileConnected(offers);
    return offers.isToRunAgain;
  }

  private async whileConnected(part: PartOfARun) {
    if ((await connectedDeviceOf(this.by.holder)) === null) return;
    try {
      await part.run();
    } catch (error) {
      await this.endIfItIsNotRecognized(error);
    }
  }

  private async wordsAnswered() {
    if ((await connectedDeviceOf(this.by.holder)) === null) return null;
    try {
      const { asks } = this.by;
      const answer = await asks.asked((device) =>
        askForTheWordsOfTheShops(asks.server, device),
      );
      return answer.kind === "taken" ? this.kept(answer.body.words) : null;
    } catch (error) {
      await this.endIfItIsNotRecognized(error);
      return null;
    }
  }

  private kept(words: WordsOfTheShops) {
    const { holder, asks } = this.by;
    return whileConnectedAs(holder, asks.signing.device, async () => {
      await keepTheWordsOfTheShops(holder, words);
      return words;
    });
  }

  private async endIfItIsNotRecognized(error: unknown) {
    if (!(error instanceof Stopped)) throw error;
    if (error.reason === "not-recognized") await this.end();
  }

  private async stopped(reason: ReasonToStop) {
    if (reason === "locked") return;
    if (reason === "not-recognized") {
      await this.end();
      return;
    }
    if ((await this.device.keyOfTheFile()) !== null)
      await this.tell({ kind: "stopped" });
  }

  private async end() {
    await markAsEnded(this.by.holder, this.by.asks.signing.device);
    await leaveEachCompany(this.by);
  }

  private tell(outcome: OutcomeOfAMatch) {
    return this.by.asks.tell({
      [STATE_OF_THE_MATCH]: {
        device: this.by.asks.signing.device,
        outcome,
      } satisfies StateOfTheMatch,
    });
  }
}

export async function leaveAfterTheEnd(vault: VaultWithCompanies) {
  const held = await connectionOf(vault.holder);
  if (held?.state.kind !== "ended" || held.server === null) return true;
  if (!(await leaveEachCompany(vault))) return false;
  if (held.endedByItsPerson)
    await changeTheConnection(vault.holder, (now) =>
      now?.state.kind === "ended" && now.endedByItsPerson ? null : now,
    );
  return true;
}

export async function match(device: DeviceOfAMatch) {
  const opened = await openedVaultOn(device);
  if (opened === null) return nothingReached;
  const connected = await connectedDeviceOf(opened.holder);
  if (connected === null) {
    await leaveAfterTheEnd(opened);
    return nothingReached;
  }
  return new MatchOfADevice(device, {
    ...opened,
    keyOfTheAccount: connected.keyOfTheAccount,
    asks: new AsksOfAMatch(device, connected),
    taken: await identifiersTakenBy(opened.holder),
    nameOfTheDevice: device.nameOfTheDevice,
  }).run();
}
