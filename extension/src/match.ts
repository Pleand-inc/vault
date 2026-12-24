import { agreementsOf, keepTheAgreements } from "chrome-vault/src/agreements";
import type { Agreements } from "chrome-vault/src/agreements";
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
import type { ListedEntry, Send } from "chrome-vault/src/match-plan";
import { ciphertextsOf, entriesOf, putAnEntry } from "chrome-vault/src/server";
import type {
  OutcomeOfAMatch,
  StateOfTheMatch,
} from "chrome-vault/src/state-of-the-match";
import { Stopped } from "chrome-vault/src/stopped";
import type { ReasonToStop } from "chrome-vault/src/stopped";
import { STATE_OF_THE_MATCH } from "chrome-vault/src/store";
import type { Entry } from "chrome-vault/src/vault";
import { plain } from "code-checks/values/kind";

export interface DeviceOfAMatch extends AsksOfADevice, DeviceWithAFile {
  local: StorageOfAConnection;
  nameOfTheDevice: () => Promise<string>;
}

export interface WhatAMatchReached {
  again: boolean;
  isEnded: boolean;
  companies: string[];
  notTaken: string[];
}

export const nothingReached = {
  again: false,
  isEnded: false,
  companies: [],
  notTaken: [],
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
      hasAServer: true,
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
        new Date(plain(this.device.server.now())),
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
    return {
      again: ofThePerson.isToRunAgain || companies.again,
      isEnded: true,
      companies: companies.shared,
      notTaken: [...ofThePerson.notTaken, ...companies.notTaken],
    } satisfies WhatAMatchReached;
  }

  private async companiesMatched() {
    try {
      return await matchTheCompanies(this.by);
    } catch (error) {
      if (!(error instanceof Stopped)) throw error;
      if (error.reason === "not-recognized") await this.end();
      return noCompanyIsMatched;
    }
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
  if (held?.state.kind !== "ended") return true;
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
    asks: new AsksOfAMatch(device, connected.signing),
    taken: await identifiersTakenBy(opened.holder),
    nameOfTheDevice: device.nameOfTheDevice,
  }).run();
}
