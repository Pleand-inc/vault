import { commandsReachedBy } from "chrome-vault/src/commands-of-the-mac";
import { furtherVaultsOfTheHost } from "chrome-vault/src/further-files";
import { callHost } from "chrome-vault/src/host";

async function isConnected(furtherVault?: string) {
  const held = await commandsReachedBy(callHost, furtherVault).held();
  return Boolean(held?.device);
}

export const isTheFirstAccountConnected = () => isConnected();

export async function isAnAccountConnected() {
  if (await isTheFirstAccountConnected()) return true;
  const furtherVaults = await furtherVaultsOfTheHost();
  const connected = await Promise.all(
    furtherVaults.map((furtherVault) => isConnected(furtherVault)),
  );
  return connected.includes(true);
}
