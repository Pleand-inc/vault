import { importDek, open, seal } from "chrome-vault/src/crypto";
import type { Box, Bytes } from "chrome-vault/src/crypto";
import { generateIdentity } from "chrome-vault/src/share";
import type { StoredIdentity } from "chrome-vault/src/share";

export interface PairedDevice {
  id: string;
  name: string;
  spki: string;
  pairedAt: string;
  lastSeenAt?: string;
}

export interface DeviceState {
  identity: StoredIdentity;
  devices: PairedDevice[];
}

const KEY = "devices";
const aad = (vaultId: string) => `chrome-vault/devices/v1/${vaultId}` as const;
const utf8 = (s: string) => new TextEncoder().encode(s);

interface StoredRecord {
  vaultId: string;
  box: Box;
}

const isObject = (value: unknown): value is object =>
  typeof value === "object" && value !== null;

const hasText = <Key extends string>(
  value: object,
  key: Key,
): value is Record<Key, string> =>
  typeof Object.getOwnPropertyDescriptor(value, key)?.value === "string";

const isBox = (value: unknown): value is Box =>
  isObject(value) && hasText(value, "iv") && hasText(value, "ct");

const isRecordOfVault = (
  value: unknown,
  vaultId: string,
): value is StoredRecord =>
  isObject(value) &&
  hasText(value, "vaultId") &&
  value.vaultId === vaultId &&
  "box" in value &&
  isBox(value.box);

const isStoredIdentity = (value: unknown): value is StoredIdentity =>
  isObject(value) && hasText(value, "spki") && hasText(value, "pkcs8");

function isPairedDevice(value: unknown): value is PairedDevice {
  if (!isObject(value)) return false;
  if (
    !hasText(value, "id") ||
    !hasText(value, "name") ||
    !hasText(value, "spki") ||
    !hasText(value, "pairedAt")
  )
    return false;
  return (
    !("lastSeenAt" in value) ||
    value.lastSeenAt === undefined ||
    typeof value.lastSeenAt === "string"
  );
}

function deviceStateFrom(parsed: unknown) {
  if (
    !isObject(parsed) ||
    !("identity" in parsed) ||
    !isStoredIdentity(parsed.identity)
  )
    return null;
  const devices =
    "devices" in parsed && Array.isArray(parsed.devices)
      ? parsed.devices.filter(isPairedDevice)
      : [];
  return { identity: parsed.identity, devices } satisfies DeviceState;
}

export async function loadDeviceState(dek: Bytes, vaultId: string) {
  const { [KEY]: record } = await chrome.storage.local.get(KEY);
  if (!isRecordOfVault(record, vaultId)) return null;
  try {
    return deviceStateFrom(
      JSON.parse(
        new TextDecoder().decode(
          await open(await importDek(dek), record.box, aad(vaultId)),
        ),
      ),
    );
  } catch {
    return null;
  }
}

export async function saveDeviceState(
  dek: Bytes,
  vaultId: string,
  state: DeviceState,
) {
  const record = {
    vaultId,
    box: await seal(
      await importDek(dek),
      utf8(JSON.stringify(state)),
      aad(vaultId),
    ),
  } satisfies StoredRecord;
  await chrome.storage.local.set({ [KEY]: record });
}

export async function ensureDeviceState(dek: Bytes, vaultId: string) {
  const existing = await loadDeviceState(dek, vaultId);
  if (existing) return existing;
  const fresh = {
    identity: await generateIdentity(),
    devices: new Array<PairedDevice>(),
  } satisfies DeviceState;
  await saveDeviceState(dek, vaultId, fresh);
  return fresh;
}

export async function updateDevices(
  dek: Bytes,
  vaultId: string,
  change: (devices: PairedDevice[]) => PairedDevice[],
) {
  const state = await ensureDeviceState(dek, vaultId);
  const next = {
    ...state,
    devices: change(state.devices),
  } satisfies DeviceState;
  await saveDeviceState(dek, vaultId, next);
  return next;
}

export const upsertDevice = (devices: PairedDevice[], device: PairedDevice) => [
  ...devices.filter((d) => d.id !== device.id),
  device,
];

export async function clearDeviceState() {
  await chrome.storage.local.remove(KEY);
}
