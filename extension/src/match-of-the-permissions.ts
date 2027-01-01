import { agreementsOf, digestOf } from "chrome-vault/src/agreements";
import type { Agreements } from "chrome-vault/src/agreements";
import type { AnswersAboutKeys } from "chrome-vault/src/answers-about-keys";
import type { CompaniesToMatch } from "chrome-vault/src/company-match";
import {
  copySealedFor,
  wasMadeByTheAccount,
} from "chrome-vault/src/copy-for-an-asking-device";
import { settingsOfTheKeysOn } from "chrome-vault/src/kept-settings-of-the-keys";
import { keyGivenWithoutAPerson } from "chrome-vault/src/keys-for-an-approval";
import {
  endAPermission,
  permissionsOf,
  putAPermission,
} from "chrome-vault/src/server-of-allowed-keys";
import type { Permission } from "chrome-vault/src/server-of-allowed-keys";
import { settingsForAKeyBy } from "chrome-vault/src/settings-of-the-keys";
import { isKey } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";
import { plain } from "code-checks/values/kind";

export type VaultOfAPerson = Pick<
  CompaniesToMatch,
  "asks" | "file" | "holder" | "keyOfTheAccount"
>;

export const isKeyOfThePerson = (entry: Entry) =>
  isKey(entry) && entry.company === undefined && entry.movedTo === undefined;

export const keysOfThePersonIn = (entries: Entry[]) =>
  new Map(entries.filter(isKeyOfThePerson).map((entry) => [entry.id, entry]));

export async function versionAgreedOn(entry: Entry, agreements: Agreements) {
  const agreed = agreements[entry.id];
  return agreed !== undefined && agreed.digest === (await digestOf(entry))
    ? agreed.version
    : null;
}

export class MatchOfThePermissions {
  private readonly vault: VaultOfAPerson;
  private readonly answers: AnswersAboutKeys;

  constructor(vault: VaultOfAPerson, answers: AnswersAboutKeys) {
    this.vault = vault;
    this.answers = answers;
  }

  async run() {
    const keys = keysOfThePersonIn(await this.vault.file.entries());
    if (keys.size === 0) return;
    const permissions = await this.permissions();
    if (permissions.length === 0) return;
    const settings = await this.answers.settings();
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
      const version = await versionAgreedOn(entry, agreements);
      if (key === null || version === null) continue;
      if (plain(version) <= plain(permission.version)) continue;
      const reader = await this.answers.readerOf(permission.askingDevice);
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

  private end({ id }: Permission) {
    const { asks } = this.vault;
    return asks.asked((device) => endAPermission(asks.server, device, id));
  }
}
