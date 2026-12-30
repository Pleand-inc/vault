import type { DeviceWithAClock } from "chrome-vault/src/clock-of-a-device";
import type { Bytes } from "chrome-vault/src/crypto";
import { bytesStoredAs } from "chrome-vault/src/device-keys";
import { dropTheKeysOfTheCompanies } from "chrome-vault/src/kept-companies";
import { z } from "chrome-vault/src/schemas";
import { keepASealedItem, sealedItemOf } from "chrome-vault/src/sealed-items";
import type { PlaceOfAnItem } from "chrome-vault/src/sealed-items";
import { serverOfAConnection } from "chrome-vault/src/server-settings";
import type { ServerOfAConnection } from "chrome-vault/src/server-settings";
import {
  nameOfTheAgreementsOf,
  nameOfTheAgreementsOfTheCompaniesOf,
  nameOfTheCompaniesOf,
  nameOfTheLeftPasskeysOf,
  nameOfTheSettingsOfTheKeysOf,
} from "chrome-vault/src/store";
import { nameOfTheWordsOfTheShopsOf } from "chrome-vault/src/words-of-the-shops";

const storedKeyPair = z.object({
  publicKey: z.string(),
  privateKey: z.string(),
});

const connection = z.object({
  server: serverOfAConnection.nullable().default(null),
  address: z.string(),
  keyOfTheAccount: z.string(),
  keyPairs: z.object({ signature: storedKeyPair, encryption: storedKeyPair }),
  gotTheKeyBy: z.enum(["drawing", "opening"]),
  state: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("waits"), connectedBefore: z.boolean() }),
    z.object({
      kind: z.literal("connected"),
      person: z.string(),
      device: z.string(),
    }),
    z.object({ kind: z.literal("ended") }),
  ]),
  keyNotKept: z.object({ wrapping: z.string().nullable() }).nullable(),
  endedByItsPerson: z.boolean(),
});

export type Connection = z.infer<typeof connection>;

export interface StorageOfAConnection {
  get: (name: string) => Promise<Record<string, unknown>>;
  set: (items: Record<string, unknown>) => Promise<void>;
  remove: (name: string) => Promise<void>;
}

export interface OpenVault {
  kind: "open";
  keyOfTheFile: Bytes;
  vault: string;
  storage: StorageOfAConnection;
}

const startOfTheNameOfAConnection = "account-connection/";

export const nameOfTheConnectionOf = (vault: string) =>
  `${startOfTheNameOfAConnection}${vault}` as const;

export const isTheNameOfAConnection = (name: string) =>
  name.startsWith(startOfTheNameOfAConnection);

const placeOfTheConnectionOf = (vault: string) =>
  ({
    name: nameOfTheConnectionOf(vault),
    boundTo: `chrome-vault/account-connection/v1/${vault}` as const,
  }) satisfies PlaceOfAnItem;

const lockOf = (vault: string) => `chrome-vault/account/${vault}` as const;

export const textOfAConnection = (held: Connection | null) =>
  JSON.stringify(held === null ? null : connection.parse(held));

export const connectionOf = (holder: OpenVault) =>
  sealedItemOf(holder, placeOfTheConnectionOf(holder.vault), connection);

export async function connectedDeviceOf(holder: OpenVault) {
  const held = await connectionOf(holder);
  if (held?.state.kind !== "connected") return null;
  if (held.server === null || held.endedByItsPerson) return null;
  return {
    server: held.server,
    signing: {
      by: "device",
      person: held.state.person,
      device: held.state.device,
      keyPairs: held.keyPairs,
    } satisfies DeviceWithAClock,
    keyOfTheAccount: bytesStoredAs(held.keyOfTheAccount),
  };
}

const namesThatGoWithTheConnectionOf = (vault: string) => [
  nameOfTheConnectionOf(vault),
  nameOfTheAgreementsOf(vault),
  nameOfTheCompaniesOf(vault),
  nameOfTheAgreementsOfTheCompaniesOf(vault),
  nameOfTheWordsOfTheShopsOf(vault),
  nameOfTheSettingsOfTheKeysOf(vault),
];

const isTheSameServer = (
  one: ServerOfAConnection | null,
  another: ServerOfAConnection | null,
) =>
  serverOfAConnection
    .keyof()
    .options.every((value) => one?.[value] === another?.[value]);

const seal = (holder: OpenVault, held: Connection) =>
  keepASealedItem(
    holder,
    placeOfTheConnectionOf(holder.vault),
    textOfAConnection(held),
  );

async function keep(
  holder: OpenVault,
  held: Connection | null,
  next: Connection | null,
) {
  if (next?.state.kind !== "connected")
    await holder.storage.remove(nameOfTheLeftPasskeysOf(holder.vault));
  if (next === null) {
    for (const name of namesThatGoWithTheConnectionOf(holder.vault))
      await holder.storage.remove(name);
    return;
  }
  if (!isTheSameServer(held?.server ?? null, next.server))
    await holder.storage.remove(nameOfTheWordsOfTheShopsOf(holder.vault));
  if (next.state.kind === "ended") await dropTheKeysOfTheCompanies(holder);
  await seal(holder, next);
}

export async function giveAServerToTheConnection(
  holder: OpenVault,
  server: ServerOfAConnection,
) {
  return navigator.locks.request(lockOf(holder.vault), async () => {
    const held = await connectionOf(holder);
    if (held === null || held.server !== null) return held;
    const next = { ...held, server } satisfies Connection;
    await seal(holder, next);
    return next;
  });
}

export async function changeTheConnection(
  holder: OpenVault,
  change: (held: Connection | null) => Connection | null,
) {
  return navigator.locks.request(lockOf(holder.vault), async () => {
    const held = await connectionOf(holder);
    const next = change(held);
    await keep(holder, held, next);
    return next;
  });
}

const isConnectedAs = (held: Connection | null, device: string) =>
  held?.state.kind === "connected" && held.state.device === device;

export const markAsEnded = (holder: OpenVault, device: string) =>
  changeTheConnection(holder, (held) =>
    held !== null && isConnectedAs(held, device)
      ? { ...held, state: { kind: "ended" } }
      : held,
  );

export async function whileThereIsAConnection<Got>(
  holder: OpenVault,
  act: () => Promise<Got>,
) {
  return navigator.locks.request(lockOf(holder.vault), async () =>
    (await connectionOf(holder)) === null ? null : act(),
  );
}

export async function whileConnectedAs<Got>(
  holder: OpenVault,
  device: string,
  act: () => Promise<Got>,
) {
  return navigator.locks.request(lockOf(holder.vault), async () =>
    isConnectedAs(await connectionOf(holder), device) ? act() : null,
  );
}
