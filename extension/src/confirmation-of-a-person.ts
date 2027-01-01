import type { OpenVault } from "chrome-vault/src/connection";
import { bytesToB64 } from "chrome-vault/src/crypto";
import type { Bytes } from "chrome-vault/src/crypto";
import { keyOfTheFileByAPasskey } from "chrome-vault/src/passkeys";
import type { PageThatConfirms, Step } from "chrome-vault/src/passkeys";
import {
  WrongSecretError,
  hasMasterPassword,
  notTheMasterPassword,
  unlockWithPassword,
  usablePasskeysOf,
} from "chrome-vault/src/vault";
import type { Vault } from "chrome-vault/src/vault";

export interface AskedConfirmation extends PageThatConfirms {
  holder: OpenVault;
  reasonOfNoPasskey: string;
}

export type WayToConfirm = "passkey" | "password";

const isTheKeyOf = ({ keyOfTheFile }: OpenVault, given: Bytes) =>
  bytesToB64(given) === bytesToB64(keyOfTheFile);

export const takesAPassword = (vault: Vault, noPasskeyOpened: boolean) =>
  hasMasterPassword(vault) &&
  (noPasskeyOpened || usablePasskeysOf(vault).length === 0);

export const wayToConfirm = (vault: Vault, password: string) =>
  password !== "" || usablePasskeysOf(vault).length === 0
    ? ("password" satisfies WayToConfirm)
    : ("passkey" satisfies WayToConfirm);

async function byThePassword(
  { holder, vault }: AskedConfirmation,
  password: string,
) {
  try {
    const result = await unlockWithPassword(await vault(), password);
    if (isTheKeyOf(holder, result))
      return { isDone: true, result } satisfies Step<Bytes>;
  } catch (error) {
    if (!(error instanceof WrongSecretError)) throw error;
  }
  return { isDone: false, reason: notTheMasterPassword } satisfies Step<Bytes>;
}

async function byAPasskey(asked: AskedConfirmation) {
  const step = await keyOfTheFileByAPasskey(asked, asked.reasonOfNoPasskey);
  return step.isDone && !isTheKeyOf(asked.holder, step.result)
    ? ({ isDone: false, reason: asked.reasonOfNoPasskey } satisfies Step<Bytes>)
    : step;
}

export const confirmedBy = (
  asked: AskedConfirmation,
  way: WayToConfirm,
  password: string,
) => (way === "password" ? byThePassword(asked, password) : byAPasskey(asked));
