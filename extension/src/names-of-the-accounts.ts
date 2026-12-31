import { accountWithoutAConnection } from "chrome-vault/src/account-words";
import { connectionOf } from "chrome-vault/src/connection";
import type { OpenVault } from "chrome-vault/src/connection";
import type { FurtherFile } from "chrome-vault/src/further-files";
import type { PlaceOfAnEntry } from "chrome-vault/src/places-of-an-entry";

export interface AccountOnThisDevice {
  vault: string;
  address: string | null;
  server: string | null;
}

export interface NamedAccount extends AccountOnThisDevice {
  name: string;
}

export interface AccountOfAPlace {
  account: string;
  isTheFirst: boolean;
}

export const nameBesideOtherAccounts = (
  { company, name }: PlaceOfAnEntry,
  { account, isTheFirst }: AccountOfAPlace,
) =>
  company !== null && isTheFirst ? name : (`${name} (${account})` as const);

export const nameOfTheAccountOf = (
  { vault }: OpenVault,
  accounts: NamedAccount[],
) =>
  accounts.find((account) => account.vault === vault)?.name ??
  accountWithoutAConnection;

const compared = (address: string) => address.trim().toLowerCase();

export const isTheSameAddress = (one: string | null, other: string | null) =>
  one !== null && other !== null && compared(one) === compared(other);

function nameOf(account: AccountOnThisDevice, accounts: AccountOnThisDevice[]) {
  const { address, server } = account;
  if (address === null) return accountWithoutAConnection;
  const isRepeated = accounts.some(
    (each) => each !== account && isTheSameAddress(each.address, address),
  );
  return isRepeated && server !== null
    ? (`${address} (${new URL(server).host})` as const)
    : address;
}

export async function accountOfTheFirst(first: OpenVault) {
  const held = await connectionOf(first);
  return {
    vault: first.vault,
    address: held?.address ?? null,
    server: held?.server?.address ?? null,
  } satisfies AccountOnThisDevice;
}

export async function accountsOnThisDevice(
  first: OpenVault,
  files: Pick<FurtherFile, "holder" | "account">[],
) {
  const accounts = [
    await accountOfTheFirst(first),
    ...files.map(
      ({ holder, account }) =>
        ({ vault: holder.vault, ...account }) satisfies AccountOnThisDevice,
    ),
  ];
  return accounts.map(
    (account) =>
      ({ ...account, name: nameOf(account, accounts) }) satisfies NamedAccount,
  );
}
