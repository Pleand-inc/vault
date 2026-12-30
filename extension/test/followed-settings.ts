import { connectedDeviceOf } from "chrome-vault/src/connection";
import type { OpenVault } from "chrome-vault/src/connection";
import {
  changeTheSettingsKeptBy,
  settingsOfTheKeysOn,
} from "chrome-vault/src/kept-settings-of-the-keys";
import {
  afterAReading,
  afterTheConfirmationOf,
  answerWithTheSettings,
} from "chrome-vault/src/settings-of-the-keys";
import type {
  AnswerWithTheSettings,
  SettingsOfTheOwners,
} from "chrome-vault/src/settings-of-the-keys";
import type { AskingMac } from "chrome-vault/test/asking-mac";
import type { SettingsToSet } from "chrome-vault/test/fake-settings-of-the-keys";
import type { MatchingDevice } from "chrome-vault/test/match-devices";
import {
  deviceWithAPopup,
  keyOf,
  popupInACompany,
} from "chrome-vault/test/popup-of-a-device";
import type { PopupOfADevice } from "chrome-vault/test/popup-of-a-device";

export const importantKey = "중요한 키";
export const eachUseOnACard = "이번 명령에만 열려요. 쓸 때마다 물어요";
export const hoursOfTheStart = "8시간 동안 열려요";
export const minutesOfTheStart = "15분 동안 열려요";

interface DeviceWithSettings {
  device: MatchingDevice;
  mac: AskingMac;
  popup: PopupOfADevice;
}

export const keysWithTypes = () => [
  keyOf("first", "value of first"),
  keyOf("panel", "value of panel", { type: "service-management" }),
  keyOf("meter", "value of meter", { type: "usage-fees" }),
  keyOf("safe", "value of safe", { confirmation: "important" }),
];

export const deviceWithTypes = () => deviceWithAPopup(keysWithTypes());

export const companyWithTypes = () =>
  popupInACompany((company) => [
    ...keysWithTypes(),
    keyOf("ledger", "value of ledger", { company }),
    keyOf("vault-of-ledgers", "value of the vault of ledgers", {
      company,
      confirmation: "important",
    }),
    keyOf("gauge", "value of gauge", { company, type: "usage-fees" }),
    keyOf("board", "value of board", { company, type: "service-management" }),
  ]);

export const settingsAreSet = (
  { device, mac }: Pick<DeviceWithSettings, "device" | "mac">,
  settings: SettingsToSet,
  company: string | null = null,
) => device.fake.settingsOfTheKeys.set(company ?? mac.person().id, settings);

async function changeWhatIsKeptOn(
  holder: OpenVault,
  change: (kept: SettingsOfTheOwners) => SettingsOfTheOwners,
) {
  const connected = await connectedDeviceOf(holder);
  if (connected === null) throw new Error("the device is not connected");
  await changeTheSettingsKeptBy(holder, connected.signing.device, change);
}

export const readOn = (holder: OpenVault, answer: AnswerWithTheSettings) =>
  changeWhatIsKeptOn(holder, (kept) => afterAReading(kept, answer));

export const confirmedOn = (holder: OpenVault, company: string | null = null) =>
  changeWhatIsKeptOn(holder, (kept) => afterTheConfirmationOf(kept, company));

export async function followed(
  { device, mac }: Pick<DeviceWithSettings, "device" | "mac">,
  settings: SettingsToSet,
  company: string | null = null,
) {
  settingsAreSet({ device, mac }, settings, company);
  const told = device.fake.settingsOfTheKeys.toldTo(mac.person().id);
  await readOn(device.holder(), answerWithTheSettings.parse(told));
  await confirmedOn(device.holder(), company);
}

export async function cardFor(
  { mac, popup }: Pick<DeviceWithSettings, "mac" | "popup">,
  ...names: string[]
) {
  popup.close();
  for (const each of mac.person().approvals)
    if (each.state === "waits") each.state = "ended";
  mac.asksFor(...names);
  await popup.openForAPress();
  return popup.card();
}

export const settingsKeptOn = ({
  device,
}: Pick<DeviceWithSettings, "device">) => settingsOfTheKeysOn(device.holder());
