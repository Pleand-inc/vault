import {
  connectionOf,
  giveAServerToTheConnection,
} from "chrome-vault/src/connection";
import { settingsAt } from "chrome-vault/src/server";
import {
  addressOfTheBuild,
  serverOfAConnection,
} from "chrome-vault/src/server-settings";
import {
  openVaultOfThisDevice,
  wayToAServer,
} from "chrome-vault/src/this-device";

export async function giveItTheServerOfTheBuild() {
  const address = await addressOfTheBuild();
  if (address === null) return;
  const holder = await openVaultOfThisDevice();
  if (holder === null) return;
  const held = await connectionOf(holder);
  if (held === null || held.server !== null) return;
  const settings = await settingsAt(wayToAServer, address);
  if (settings === null) return;
  await giveAServerToTheConnection(holder, serverOfAConnection.parse(settings));
}
