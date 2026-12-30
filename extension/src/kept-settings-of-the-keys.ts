import {
  connectedDeviceOf,
  whileConnectedAs,
} from "chrome-vault/src/connection";
import type { OpenVault } from "chrome-vault/src/connection";
import { keepASealedItem, sealedItemOf } from "chrome-vault/src/sealed-items";
import type { PlaceOfAnItem } from "chrome-vault/src/sealed-items";
import {
  noSettingsOfAnOwner,
  settingsOfTheOwners,
} from "chrome-vault/src/settings-of-the-keys";
import type { SettingsOfTheOwners } from "chrome-vault/src/settings-of-the-keys";
import { nameOfTheSettingsOfTheKeysOf } from "chrome-vault/src/store";

const placeOfTheSettingsOf = (vault: string, device: string) =>
  ({
    name: nameOfTheSettingsOfTheKeysOf(vault),
    boundTo:
      `chrome-vault/account-settings-of-the-keys/v1/${vault}/${device}` as const,
  }) satisfies PlaceOfAnItem;

export const settingsKeptBy = async (holder: OpenVault, device: string) =>
  (await sealedItemOf(
    holder,
    placeOfTheSettingsOf(holder.vault, device),
    settingsOfTheOwners,
  )) ?? noSettingsOfAnOwner;

export async function settingsOfTheKeysOn(holder: OpenVault) {
  const connected = await connectedDeviceOf(holder);
  return connected === null
    ? noSettingsOfAnOwner
    : settingsKeptBy(holder, connected.signing.device);
}

export const changeTheSettingsKeptBy = (
  holder: OpenVault,
  device: string,
  change: (
    kept: SettingsOfTheOwners,
  ) => SettingsOfTheOwners | Promise<SettingsOfTheOwners>,
) =>
  whileConnectedAs(holder, device, async () => {
    const kept = await settingsKeptBy(holder, device);
    const text = JSON.stringify(await change(kept));
    if (JSON.stringify(kept) !== text)
      await keepASealedItem(
        holder,
        placeOfTheSettingsOf(holder.vault, device),
        text,
      );
  });
