import type { Message } from "chrome-vault/src/account";
import { agreementsOf } from "chrome-vault/src/agreements";
import { isAskedKey } from "chrome-vault/src/asked-keys";
import type {
  DeviceAtItsMac,
  RowOfAMac,
} from "chrome-vault/src/connected-macs";
import type { OpenVault } from "chrome-vault/src/connection";
import { copySealedFor } from "chrome-vault/src/copy-for-an-asking-device";
import type { ReaderOfACopy } from "chrome-vault/src/copy-for-an-asking-device";
import type { FileOfAMatch } from "chrome-vault/src/file-of-a-match";
import { settingsOfTheKeysOn } from "chrome-vault/src/kept-settings-of-the-keys";
import { keyGivenWithoutAPerson } from "chrome-vault/src/keys-for-an-approval";
import type { KeyWithoutATime } from "chrome-vault/src/keys-for-an-approval";
import { countOfKeys } from "chrome-vault/src/kinds-of-numbers";
import type { Version } from "chrome-vault/src/kinds-of-numbers";
import {
  keysOfThePersonIn,
  versionAgreedOn,
} from "chrome-vault/src/match-of-the-permissions";
import { readerAmong } from "chrome-vault/src/reader-of-a-copy";
import { askForTheSettingsOfTheKeys } from "chrome-vault/src/request-for-the-settings-of-the-keys";
import {
  endAPermission,
  permissionsOf,
  putAPermission,
} from "chrome-vault/src/server-of-allowed-keys";
import type { ListedPermission } from "chrome-vault/src/server-of-allowed-keys";
import { askingDevicesOf } from "chrome-vault/src/server-of-asking-devices";
import {
  importanceBy,
  settingsForAKeyBy,
} from "chrome-vault/src/settings-of-the-keys";
import { isMaker } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";

export interface RowOfAKey {
  entry: string;
  name: string;
  environment: string | null;
  isAllowed: boolean;
  isChosen: boolean;
}

export interface KeysOfAService {
  service: string | null;
  rows: RowOfAKey[];
}

export interface ChosenKeys {
  entries: string[];
  password: string;
}

export interface KeysOfAMacScreen {
  kind: "keys-of-a-mac";
  mac: RowOfAMac;
  services: KeysOfAService[];
  hasKeysThatAreAsked: boolean;
  takesAPassword: boolean;
  message: Message | null;
}

export interface VaultOfTheKeys {
  at: DeviceAtItsMac;
  holder: OpenVault;
  file: Pick<FileOfAMatch, "entries">;
}

export interface ChangeOfTheKeys {
  added: string[];
  ended: string[];
}

interface OfferedKey {
  entry: string;
  key: KeyWithoutATime;
  version: Version | null;
}

interface ReadKeys {
  kind: "read";
  offered: OfferedKey[];
  allowed: ListedPermission[];
  hasKeysThatAreAsked: boolean;
}

const hostOf = (url: string) => (url === "" ? null : new URL(url).host);

const byTheAlphabet = (one: string, other: string) =>
  one.localeCompare(other, "ko");

function byTheirServices(one: KeysOfAService, other: KeysOfAService) {
  if (one.service === null) return 1;
  if (other.service === null) return -1;
  return byTheAlphabet(one.service, other.service);
}

const rowsIn = ({ services }: KeysOfAMacScreen) =>
  services.flatMap(({ rows }) => rows);

export function changeOfTheKeys(screen: KeysOfAMacScreen, entries: string[]) {
  const rows = rowsIn(screen).map((row) => ({
    ...row,
    isChosen: entries.includes(row.entry),
  }));
  return {
    added: rows
      .filter((row) => row.isChosen && !row.isAllowed)
      .map(({ entry }) => entry),
    ended: rows
      .filter((row) => !row.isChosen && row.isAllowed)
      .map(({ entry }) => entry),
  } satisfies ChangeOfTheKeys;
}

export const withTheChosen = (screen: KeysOfAMacScreen, entries: string[]) =>
  ({
    ...screen,
    services: screen.services.map(({ service, rows }) => ({
      service,
      rows: rows.map((row) => ({
        ...row,
        isChosen: entries.includes(row.entry),
      })),
    })),
  }) satisfies KeysOfAMacScreen;

function servicesOf({ offered, allowed }: ReadKeys) {
  const services = new Map<string | null, RowOfAKey[]>();
  for (const { entry, key } of offered) {
    const service = hostOf(key.url);
    const isAllowed = allowed.some((permission) => permission.entry === entry);
    services.set(service, [
      ...(services.get(service) ?? []),
      {
        entry,
        name: key.name,
        environment: key.environment,
        isAllowed,
        isChosen: isAllowed,
      },
    ]);
  }
  return [...services]
    .map(
      ([service, rows]) =>
        ({
          service,
          rows: rows.toSorted((one, other) =>
            byTheAlphabet(one.name, other.name),
          ),
        }) satisfies KeysOfAService,
    )
    .toSorted(byTheirServices);
}

export const screenOfTheKeys = (mac: RowOfAMac, read: ReadKeys) =>
  ({
    kind: "keys-of-a-mac",
    mac,
    services: servicesOf(read),
    hasKeysThatAreAsked: read.hasKeysThatAreAsked,
    takesAPassword: false,
    message: null,
  }) satisfies KeysOfAMacScreen;

export async function keysFor(vault: VaultOfTheKeys, mac: string) {
  const permissions = await vault.at.signed(permissionsOf);
  if (permissions.kind !== "taken") return permissions;
  const settings = await vault.at.signed(askForTheSettingsOfTheKeys);
  if (settings.kind !== "taken") return settings;
  const ofTheAnswer = () => settings.body.person;
  const followed = settingsForAKeyBy(await settingsOfTheKeysOn(vault.holder));
  const agreements = await agreementsOf(vault.holder);
  const allowed = permissions.body.value.filter(
    ({ askingDevice }) => askingDevice === mac,
  );
  const entries = [...keysOfThePersonIn(await vault.file.entries()).values()];
  const offered = new Array<OfferedKey>();
  for (const entry of entries) {
    const key = keyGivenWithoutAPerson(entry, ofTheAnswer);
    if (key === null) continue;
    const version = await versionAgreedOn(entry, agreements);
    const isAllowed = allowed.some(
      (permission) => permission.entry === entry.id,
    );
    const mayBeAdded =
      version !== null && keyGivenWithoutAPerson(entry, followed) !== null;
    if (isAllowed || mayBeAdded)
      offered.push({ entry: entry.id, key, version });
  }
  const isOffered = ({ id }: Entry) =>
    offered.some(({ entry }) => entry === id);
  return {
    kind: "read",
    offered,
    allowed,
    hasKeysThatAreAsked: entries.some(
      (entry) =>
        !isOffered(entry) &&
        !isMaker(entry) &&
        [ofTheAnswer, followed].some((settingsFor) =>
          isAskedKey(entry, importanceBy(settingsFor)),
        ),
    ),
  } satisfies ReadKeys;
}

async function readerOf({ at }: VaultOfTheKeys, mac: string) {
  const answer = await at.signed(askingDevicesOf);
  return answer.kind === "taken"
    ? readerAmong(answer.body.devices, mac, at)
    : null;
}

async function copyOf(
  reader: ReaderOfACopy,
  askingDevice: string,
  { entry, key, version }: OfferedKey,
) {
  return version === null
    ? null
    : copySealedFor(
        reader,
        { id: crypto.randomUUID(), askingDevice, entry, version },
        key,
      );
}

async function addedOf(vault: VaultOfTheKeys, mac: string, keys: OfferedKey[]) {
  if (keys.length === 0) return [];
  const reader = await readerOf(vault, mac);
  if (reader === null) return [];
  const added = new Array<OfferedKey>();
  for (const key of keys) {
    const copy = await copyOf(reader, mac, key);
    if (copy === null) continue;
    const answer = await vault.at.signed((server, device) =>
      putAPermission(server, device, copy),
    );
    if (answer.kind === "taken") added.push(key);
  }
  return added;
}

async function endedOf(
  { at }: VaultOfTheKeys,
  permissions: ListedPermission[],
) {
  const ended = new Array<ListedPermission>();
  for (const permission of permissions) {
    const answer = await at.signed((server, device) =>
      endAPermission(server, device, permission.id),
    );
    if (answer.kind === "taken") ended.push(permission);
  }
  return ended;
}

export async function saveTheKeys(
  vault: VaultOfTheKeys,
  mac: string,
  change: ChangeOfTheKeys,
) {
  const read = await keysFor(vault, mac);
  if (read.kind !== "read") return read;
  const isAllowed = (entry: string) =>
    read.allowed.some((permission) => permission.entry === entry);
  const toAdd = change.added.filter((entry) => !isAllowed(entry));
  const toEnd = read.allowed.filter(({ entry }) =>
    change.ended.includes(entry),
  );
  const ended = await endedOf(vault, toEnd);
  const added = await addedOf(
    vault,
    mac,
    read.offered.filter(({ entry }) => toAdd.includes(entry)),
  );
  return {
    kind: "saved",
    isWhole: added.length === toAdd.length && ended.length === toEnd.length,
    count: countOfKeys.of(read.allowed.length + added.length - ended.length),
  } as const;
}
