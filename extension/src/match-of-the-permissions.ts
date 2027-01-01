import { sealsOfAskingDevices } from "chrome-vault/src/account-keys";
import { agreementsOf, digestOf } from "chrome-vault/src/agreements";
import type { Agreements } from "chrome-vault/src/agreements";
import { keyOfTheQuestionsOf } from "chrome-vault/src/asking-device-keys";
import type { CompaniesToMatch } from "chrome-vault/src/company-match";
import {
  copySealedFor,
  wasMadeByTheAccount,
} from "chrome-vault/src/copy-for-an-asking-device";
import type { ReaderOfACopy } from "chrome-vault/src/copy-for-an-asking-device";
import { settingsOfTheKeysOn } from "chrome-vault/src/kept-settings-of-the-keys";
import { keyGivenWithoutAPerson } from "chrome-vault/src/keys-for-an-approval";
import { askForTheSettingsOfTheKeys } from "chrome-vault/src/request-for-the-settings-of-the-keys";
import {
  endAPermission,
  permissionsOf,
  putAPermission,
} from "chrome-vault/src/server-of-allowed-keys";
import type { Permission } from "chrome-vault/src/server-of-allowed-keys";
import { askingDevicesOf } from "chrome-vault/src/server-of-asking-devices";
import type { AskingDeviceOfTheServer } from "chrome-vault/src/server-of-asking-devices";
import { settingsForAKeyBy } from "chrome-vault/src/settings-of-the-keys";
import { isKey } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";
import { plain } from "code-checks/values/kind";

type VaultOfAPerson = Pick<
  CompaniesToMatch,
  "asks" | "file" | "holder" | "keyOfTheAccount"
>;

const isOfThePerson = ({ company, movedTo }: Entry) =>
  company === undefined && movedTo === undefined;

const keysOfThePersonIn = (entries: Entry[]) =>
  new Map(
    entries
      .filter((entry) => isOfThePerson(entry) && isKey(entry))
      .map((entry) => [entry.id, entry]),
  );

async function versionToSeal(
  entry: Entry,
  { version }: Permission,
  agreements: Agreements,
) {
  const agreed = agreements[entry.id];
  if (agreed === undefined || plain(agreed.version) <= plain(version))
    return null;
  return agreed.digest === (await digestOf(entry)) ? agreed.version : null;
}

export class MatchOfThePermissions {
  private readonly vault: VaultOfAPerson;
  private devicesRead: Promise<AskingDeviceOfTheServer[]> | null = null;

  constructor(vault: VaultOfAPerson) {
    this.vault = vault;
  }

  async run() {
    const keys = keysOfThePersonIn(await this.vault.file.entries());
    if (keys.size === 0) return;
    const permissions = await this.permissions();
    if (permissions.length === 0) return;
    const settings = await this.settings();
    if (settings === null) return;
    const agreements = await agreementsOf(this.vault.holder);
    const followed = settingsForAKeyBy(
      await settingsOfTheKeysOn(this.vault.holder),
    );
    for (const permission of permissions) {
      const entry = keys.get(permission.entry);
      if (entry === undefined) continue;
      if (keyGivenWithoutAPerson(entry, () => settings) === null) {
        await this.end(permission);
        continue;
      }
      const key = keyGivenWithoutAPerson(entry, followed);
      const version = await versionToSeal(entry, permission, agreements);
      if (key === null || version === null) continue;
      const reader = await this.readerOf(permission.askingDevice);
      if (reader === null || !(await wasMadeByTheAccount(reader, permission)))
        continue;
      const copy = await copySealedFor(reader, { ...permission, version }, key);
      await this.vault.asks.asked((device) =>
        putAPermission(this.vault.asks.server, device, copy),
      );
    }
  }

  private async permissions() {
    const { asks } = this.vault;
    const answer = await asks.asked((device) =>
      permissionsOf(asks.server, device),
    );
    return answer.kind === "taken" ? answer.body.value : [];
  }

  private async settings() {
    const { asks } = this.vault;
    const answer = await asks.asked((device) =>
      askForTheSettingsOfTheKeys(asks.server, device),
    );
    return answer.kind === "taken" ? answer.body.person : null;
  }

  private end({ id }: Permission) {
    const { asks } = this.vault;
    return asks.asked((device) => endAPermission(asks.server, device, id));
  }

  private async askingDevices() {
    const { asks } = this.vault;
    const answer = await asks.asked((device) =>
      askingDevicesOf(asks.server, device),
    );
    return answer.kind === "taken" ? answer.body.devices : [];
  }

  private async readerOf(askingDevice: string) {
    this.devicesRead ??= this.askingDevices();
    const found = (await this.devicesRead).find(
      ({ id, endedAt }) => id === askingDevice && endedAt === null,
    );
    if (found === undefined) return null;
    const publicKeys = {
      encryption: found.encryptionPublicKey,
      signature: found.signaturePublicKey,
    };
    const { asks, keyOfTheAccount } = this.vault;
    if (
      !(await sealsOfAskingDevices.sealHolds(
        keyOfTheAccount,
        publicKeys,
        found.seal,
      ))
    )
      return null;
    return {
      person: asks.signing.person,
      keyOfTheAccount,
      encryptionPublicKey: publicKeys.encryption,
      keyOfTheQuestions: await keyOfTheQuestionsOf(keyOfTheAccount, publicKeys),
    } satisfies ReaderOfACopy;
  }
}
