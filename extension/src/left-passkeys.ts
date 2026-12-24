import { whileConnectedAs } from "chrome-vault/src/connection";
import type { OpenVault } from "chrome-vault/src/connection";
import { z } from "chrome-vault/src/schemas";
import { nameOfTheLeftPasskeysOf } from "chrome-vault/src/store";

const credentials = z.array(z.string());

export async function leftPasskeysOf({ storage, vault }: OpenVault) {
  const name = nameOfTheLeftPasskeysOf(vault);
  const { [name]: stored } = await storage.get(name);
  const read = credentials.safeParse(stored);
  return read.success ? read.data : [];
}

const changeTheLeftPasskeys = (
  holder: OpenVault,
  device: string,
  change: (left: string[]) => string[],
) =>
  whileConnectedAs(holder, device, async () => {
    await holder.storage.set({
      [nameOfTheLeftPasskeysOf(holder.vault)]: change(
        await leftPasskeysOf(holder),
      ),
    });
  });

export interface LeftPasskey {
  device: string;
  credential: string;
}

const without = (left: string[], credential: string) =>
  left.filter((each) => each !== credential);

export const keepAsLeft = (
  holder: OpenVault,
  { device, credential }: LeftPasskey,
) =>
  changeTheLeftPasskeys(holder, device, (left) => [
    ...without(left, credential),
    credential,
  ]);

export const keepAsNotLeft = (
  holder: OpenVault,
  { device, credential }: LeftPasskey,
) => changeTheLeftPasskeys(holder, device, (left) => without(left, credential));
