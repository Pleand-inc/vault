import { isOfTheAccount } from "chrome-vault/src/commands-of-the-mac";
import type { CommandsOfTheMac } from "chrome-vault/src/commands-of-the-mac";
import { connectedDeviceOf } from "chrome-vault/src/connection";
import type { OpenVault } from "chrome-vault/src/connection";
import { importDek, seal } from "chrome-vault/src/crypto";
import { settingsKeptBy } from "chrome-vault/src/kept-settings-of-the-keys";
import { settingsFollowedIn } from "chrome-vault/src/settings-of-the-keys";

type ConnectedDevice = NonNullable<
  Awaited<ReturnType<typeof connectedDeviceOf>>
>;

export const whatACopyIsBoundTo = (vault: string, askingDevice: string) =>
  `vault-key/settings-of-the-keys/v1/${vault}/${askingDevice}` as const;

export async function askingDeviceBeside(
  { server, signing }: Pick<ConnectedDevice, "server" | "signing">,
  commands: CommandsOfTheMac | null,
) {
  const held = (await commands?.held()) ?? null;
  if (held === null) return null;
  return isOfTheAccount(held, {
    server: server.address,
    person: signing.person,
  })
    ? held.device
    : null;
}

async function copyFor(
  askingDevice: string,
  holder: OpenVault,
  device: string,
) {
  const followed = settingsFollowedIn(await settingsKeptBy(holder, device));
  return seal(
    await importDek(holder.keyOfTheFile),
    new TextEncoder().encode(JSON.stringify(followed)),
    whatACopyIsBoundTo(holder.vault, askingDevice),
  );
}

async function handOver(holder: OpenVault, commands: CommandsOfTheMac) {
  const connected = await connectedDeviceOf(holder);
  if (connected === null) return;
  const askingDevice = await askingDeviceBeside(connected, commands);
  if (askingDevice === null) return;
  await commands.follow(
    askingDevice,
    await copyFor(askingDevice, holder, connected.signing.device),
  );
}

export function handTheSettingsOver(
  holder: OpenVault,
  commands: CommandsOfTheMac | null,
) {
  if (commands === null) return;
  handOver(holder, commands).catch((error: unknown) => console.error(error));
}
