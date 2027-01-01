import type { CompaniesToMatch } from "chrome-vault/src/company-match";
import { readerAmong } from "chrome-vault/src/reader-of-a-copy";
import { askForTheSettingsOfTheKeys } from "chrome-vault/src/request-for-the-settings-of-the-keys";
import { askingDevicesOf } from "chrome-vault/src/server-of-asking-devices";
import type { AskingDeviceOfTheServer } from "chrome-vault/src/server-of-asking-devices";
import type { SettingsOfTheKeys } from "chrome-vault/src/settings-of-the-keys";

type AccountOfTheKeys = Pick<CompaniesToMatch, "asks" | "keyOfTheAccount">;

export class AnswersAboutKeys {
  private readonly account: AccountOfTheKeys;
  private settingsRead: Promise<SettingsOfTheKeys | null> | null = null;
  private devicesRead: Promise<AskingDeviceOfTheServer[]> | null = null;

  constructor(account: AccountOfTheKeys) {
    this.account = account;
  }

  settings() {
    this.settingsRead ??= this.readTheSettings();
    return this.settingsRead;
  }

  async readerOf(askingDevice: string) {
    this.devicesRead ??= this.readTheAskingDevices();
    const { asks, keyOfTheAccount } = this.account;
    return readerAmong(await this.devicesRead, askingDevice, {
      person: asks.signing.person,
      keyOfTheAccount,
    });
  }

  private async readTheSettings() {
    const { asks } = this.account;
    const answer = await asks.asked((device) =>
      askForTheSettingsOfTheKeys(asks.server, device),
    );
    return answer.kind === "taken" ? answer.body.person : null;
  }

  private async readTheAskingDevices() {
    const { asks } = this.account;
    const answer = await asks.asked((device) =>
      askingDevicesOf(asks.server, device),
    );
    return answer.kind === "taken" ? answer.body.devices : [];
  }
}
