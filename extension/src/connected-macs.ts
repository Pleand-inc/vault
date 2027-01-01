import {
  descriptionOf,
  nameUnderASeal,
  sealsOfAskingDevices,
} from "chrome-vault/src/account-keys";
import {
  macThatIsNotConfirmed,
  messagesOfTheMacs,
  sentenceOfTheMacsOf,
  sentenceOfTheMacsThatMayBeOf,
  whenAdded,
} from "chrome-vault/src/account-words";
import {
  keyOfTheQuestionsOf,
  questionKeyWrappedFor,
} from "chrome-vault/src/asking-device-keys";
import { isOfTheAccount } from "chrome-vault/src/commands-of-the-mac";
import type {
  CommandsOfTheMac,
  ConnectionOfTheMac,
  OfferedConnection,
} from "chrome-vault/src/commands-of-the-mac";
import type { Bytes } from "chrome-vault/src/crypto";
import type { DeviceToEnd } from "chrome-vault/src/device-that-a-company-needs";
import type { Answer, Server, SigningDevice } from "chrome-vault/src/server";
import {
  addAnAskingDevice,
  askingDevicesOf,
  endAnAskingDevice,
} from "chrome-vault/src/server-of-asking-devices";
import type {
  AskingDeviceOfTheServer,
  NewAskingDevice,
} from "chrome-vault/src/server-of-asking-devices";
import { plain } from "code-checks/values/kind";

export interface RowOfAMac {
  id: string;
  name: string;
  isConfirmed: boolean;
  isThisMac: boolean;
  added: string;
  addedBy: string;
}

export type Macs =
  | { kind: "none" }
  | { kind: "unread" }
  | { kind: "listed"; rows: RowOfAMac[]; offersToConnect: boolean };

export interface DeviceAtItsMac {
  commands: CommandsOfTheMac;
  keyOfTheAccount: Bytes;
  server: Server;
  address: string;
  person: string;
  device: string;
  signed: <Got extends Answer>(
    request: (server: Server, device: SigningDevice) => Promise<Got>,
  ) => Promise<Got>;
}

export const macsThatWereNotRead = { kind: "unread" } satisfies Macs;

const nothingHeld = {
  server: null,
  person: null,
  device: null,
} satisfies ConnectionOfTheMac;

const hasNotEnded = ({ endedAt }: AskingDeviceOfTheServer) => endedAt === null;

async function readBy(at: DeviceAtItsMac) {
  const answer = await at.signed(askingDevicesOf);
  if (answer.kind === "taken")
    return { kind: "read", all: answer.body.devices } as const;
  return answer.kind === "refused" && answer.status === 404
    ? ({ kind: "none" } satisfies Macs)
    : macsThatWereNotRead;
}

type ReadMacs = Awaited<ReturnType<typeof readBy>>;

async function rowsOf(
  at: DeviceAtItsMac,
  all: AskingDeviceOfTheServer[],
  held: ConnectionOfTheMac | null,
) {
  const now = new Date(plain(at.server.now()));
  const rows = await Promise.all(
    all.filter(hasNotEnded).map(async (mac) => {
      const name = await nameUnderASeal(
        at.keyOfTheAccount,
        mac,
        sealsOfAskingDevices,
      );
      return {
        id: mac.id,
        name: name ?? macThatIsNotConfirmed,
        isConfirmed: name !== null,
        isThisMac: mac.id === held?.device,
        added: whenAdded(mac.addedAt, now),
        addedBy: mac.addedBy,
      } satisfies RowOfAMac;
    }),
  );
  return [
    ...rows.filter((row) => row.isThisMac),
    ...rows.filter((row) => !row.isThisMac),
  ];
}

async function macsIn(
  at: DeviceAtItsMac,
  read: ReadMacs,
  held: ConnectionOfTheMac | null,
) {
  if (read.kind !== "read") return read;
  const ended = read.all.find(
    (mac) => mac.id === held?.device && !hasNotEnded(mac),
  );
  if (ended !== undefined) await at.commands.forget(ended.id);
  const rows = await rowsOf(
    at,
    read.all,
    ended === undefined ? held : nothingHeld,
  );
  return {
    kind: "listed",
    rows,
    offersToConnect: held !== null && !rows.some((row) => row.isThisMac),
  } satisfies Macs;
}

export const endAMac = (at: DeviceAtItsMac, id: string) =>
  at.signed((server, device) => endAnAskingDevice(server, device, id));

export async function macsOf(at: DeviceAtItsMac) {
  const read = await readBy(at);
  if (read.kind !== "read") return read;
  return macsIn(at, read, await at.commands.held());
}

export async function macsWhenThePageIsOpened(at: DeviceAtItsMac) {
  const read = await readBy(at);
  if (read.kind !== "read") return read;
  const held = await at.commands.held();
  if (held === null) return macsIn(at, read, held);
  const notHeld = read.all.filter(
    (mac) =>
      hasNotEnded(mac) && mac.addedBy === at.device && mac.id !== held.device,
  );
  for (const mac of notHeld) await endAMac(at, mac.id);
  return macsIn(at, notHeld.length === 0 ? read : await readBy(at), held);
}

export async function macHoldsAnotherAccount(at: DeviceAtItsMac) {
  const held = await at.commands.held();
  if (held === null || held.device === null) return false;
  return !isOfTheAccount(held, {
    server: at.server.settings.address,
    person: at.person,
  });
}

const nothingAdded = (sentence: string) =>
  ({ kind: "nothing-added", sentence }) as const;

const notConnected = nothingAdded(messagesOfTheMacs.notConnected);

export async function macConnectedTo(at: DeviceAtItsMac, name: string) {
  const publicKeys = await at.commands.newKeys();
  if (publicKeys === null) return notConnected;
  const added = {
    publicKeys,
    description: await descriptionOf(
      at.keyOfTheAccount,
      publicKeys.signature,
      name,
    ),
    seal: await sealsOfAskingDevices.sealOf(at.keyOfTheAccount, publicKeys),
  } satisfies NewAskingDevice;
  const answer = await at.signed((server, device) =>
    addAnAskingDevice(server, device, added),
  );
  if (answer.kind !== "taken") return notConnected;
  if ("reason" in answer.body)
    return answer.body.reason === "another-state"
      ? nothingAdded(messagesOfTheMacs.tooManyMacs)
      : notConnected;
  const identity = { person: at.person, device: answer.body.device };
  const offered = {
    ...identity,
    server: at.server.settings.address,
    questionKey: await questionKeyWrappedFor(
      publicKeys.encryption,
      identity,
      await keyOfTheQuestionsOf(at.keyOfTheAccount, publicKeys),
    ),
  } satisfies OfferedConnection;
  const isKept = await at.commands.keeps(offered, at.address);
  if (isKept) return { kind: "connected" } as const;
  await endAMac(at, identity.device);
  return {
    kind: "not-kept",
    sentence: messagesOfTheMacs.notConnected,
  } as const;
}

export async function macThatTheDeviceAdded(
  at: DeviceAtItsMac,
  listed: Macs | undefined,
) {
  const held = await at.commands.held();
  if (held === null || held.device === null) return null;
  const macs = listed?.kind === "listed" ? listed : await macsOf(at);
  const isAddedByTheDevice =
    macs.kind === "listed" &&
    macs.rows.some(
      (mac) => mac.id === held.device && mac.addedBy === at.device,
    );
  return isAddedByTheDevice ? held.device : null;
}

export function sentencesOfTheMacsOf(
  { device, name }: DeviceToEnd,
  macs: Macs,
) {
  if (macs.kind === "none") return [];
  if (macs.kind === "unread") return [sentenceOfTheMacsThatMayBeOf(name)];
  return macs.rows.some((mac) => mac.addedBy === device)
    ? [sentenceOfTheMacsOf(name)]
    : [];
}

export const mayStillBeConfirmed = (macs: Macs, id: string) =>
  macs.kind === "unread" ||
  (macs.kind === "listed" &&
    macs.rows.some((mac) => mac.id === id && mac.isConfirmed));

export const mayStillList = (macs: Macs, id: string) =>
  macs.kind === "unread" ||
  (macs.kind === "listed" && macs.rows.some((mac) => mac.id === id));
