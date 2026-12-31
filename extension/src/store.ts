import { b64ToBytes, bytesToB64 } from "chrome-vault/src/crypto";
import type { Bytes } from "chrome-vault/src/crypto";
import { ConflictError, callHost } from "chrome-vault/src/host";
import { minutesUntilTheLock } from "chrome-vault/src/kinds-of-numbers";
import type { MinutesUntilTheLock } from "chrome-vault/src/kinds-of-numbers";
import { validateVault } from "chrome-vault/src/vault";
import type { Vault, VaultWithEntries } from "chrome-vault/src/vault";
import { plain } from "code-checks/values/kind";

export const LOCK_ALARM = "auto-lock";
export const MARK_OF_A_WRITE = "file-written";
export const STATE_OF_THE_MATCH = "match-of-the-entries";
export const STATE_OF_THE_COMPANIES = "match-of-the-companies";

const statesOfAMatch = [STATE_OF_THE_MATCH, STATE_OF_THE_COMPANIES] as const;

type StateOfAMatch = (typeof statesOfAMatch)[number];

const stateOfAFurtherVault = <State extends StateOfAMatch>(
  state: State,
  vault: string,
) => `${state}/${vault}` as const;

export function nameInTheSessionOf(vault: string, name: string) {
  const state = statesOfAMatch.find((each) => each === name);
  return state === undefined ? name : stateOfAFurtherVault(state, vault);
}

const isAStateOfAMatch = (name: string) =>
  statesOfAMatch.some(
    (state) =>
      name === state || name.startsWith(stateOfAFurtherVault(state, "")),
  );

export interface Settings {
  autoLockMinutes: MinutesUntilTheLock;
  deviceName: string;
}

export const DEFAULT_SETTINGS = Object.freeze<Settings>({
  autoLockMinutes: minutesUntilTheLock.of(1440),
  deviceName: "",
});

export interface VaultFile {
  vault: Vault | null;
  revision: string | null;
  location: string;
}

export async function readVaultFile() {
  const res = await callHost({ type: "read" });
  return {
    vault: res.vault ? validateVault(res.vault) : null,
    revision: res.revision ?? null,
    location: res.location ?? "",
  } satisfies VaultFile;
}

export async function loadVault() {
  return (await readVaultFile()).vault;
}

export const markAWrite = () =>
  chrome.storage.session.set({ [MARK_OF_A_WRITE]: Date.now() });

export async function writeVaultFile(
  vault: VaultWithEntries,
  baseRevision: string | null,
) {
  const res = await callHost({
    type: "write",
    vault: validateVault(vault),
    baseRevision,
  });
  await markAWrite();
  return res.revision ?? null;
}

export interface KeptFile<Kept> {
  read: () => Promise<{ vault: Kept | null; revision: string | null }>;
  write: (vault: Kept, baseRevision: string | null) => Promise<unknown>;
}

const attemptsToWrite = 3;

export async function updateAFile<Kept>(
  file: KeptFile<Kept>,
  change: (vault: Kept | null) => Kept | Promise<Kept>,
  attempts = attemptsToWrite,
) {
  for (let attempt = 1; ; attempt++) {
    const { vault, revision } = await file.read();
    const next = await change(vault);
    if (next === vault) return next;
    try {
      await file.write(next, revision);
      return next;
    } catch (err) {
      if (!(err instanceof ConflictError) || attempt >= attempts) throw err;
    }
  }
}

const fileOfTheVault = {
  read: readVaultFile,
  write: writeVaultFile,
} satisfies KeptFile<Vault>;

export const updateVault = (
  change: (vault: Vault | null) => Vault | Promise<Vault>,
  attempts = attemptsToWrite,
) => updateAFile(fileOfTheVault, change, attempts);

export const updateTheVaultOf = (
  id: string,
  change: (vault: Vault) => Vault | Promise<Vault>,
) =>
  updateVault((latest) => {
    if (latest?.id !== id)
      throw new Error(
        "그 사이 금고가 바뀌었어요. 새로고침한 뒤 다시 시도해 주세요",
      );
    return change(latest);
  });

export const nameOfTheAgreementsOf = (vault: string) =>
  `account-agreements/${vault}` as const;

export const nameOfTheCompaniesOf = (vault: string) =>
  `account-companies/${vault}` as const;

export const nameOfTheAgreementsOfTheCompaniesOf = (vault: string) =>
  `account-companies-agreements/${vault}` as const;

export const nameOfTheSettingsOfTheKeysOf = (vault: string) =>
  `account-settings-of-the-keys/${vault}` as const;

export const nameOfTheLeftCompaniesOf = (vault: string) =>
  `account-companies-left/${vault}` as const;

export const nameOfTheLeftPasskeysOf = (vault: string) =>
  `account-passkeys/${vault}` as const;

export const nameOfTheSitesNotAskedOf = (vault: string) =>
  `sites-not-asked/${vault}` as const;

export const namesOfEachAgreementOf = (vault: string) => [
  nameOfTheAgreementsOf(vault),
  nameOfTheAgreementsOfTheCompaniesOf(vault),
];

export async function forgetTheAgreementsOf(vault: string) {
  for (const name of namesOfEachAgreementOf(vault))
    await chrome.storage.local.remove(name);
}

export async function loadLegacyVault() {
  const { vault } = await chrome.storage.local.get("vault");
  return vault ?? null;
}

export async function removeLegacyVault() {
  await chrome.storage.local.remove("vault");
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

function settingsFrom(stored: Record<string, unknown>) {
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    autoLockMinutes: minutesUntilTheLock.is(stored.autoLockMinutes)
      ? stored.autoLockMinutes
      : DEFAULT_SETTINGS.autoLockMinutes,
    deviceName:
      typeof stored.deviceName === "string"
        ? stored.deviceName
        : DEFAULT_SETTINGS.deviceName,
  } satisfies Settings;
}

export async function loadSettings() {
  const { settings } = await chrome.storage.local.get("settings");
  return settingsFrom(isRecord(settings) ? settings : {});
}

export async function saveSettings(settings: Settings) {
  await chrome.storage.local.set({ settings });
  if (await getSessionDek()) await touch();
}

export async function getSessionDek() {
  const { dek } = await chrome.storage.session.get("dek");
  return typeof dek === "string" ? b64ToBytes(dek) : null;
}

export async function unlockSession(dek: Bytes) {
  await chrome.storage.session.set({ dek: bytesToB64(dek) });
  await touch();
}

export async function lock() {
  await chrome.storage.session.remove("dek");
  const kept = Object.keys(await chrome.storage.session.get(null));
  for (const name of kept.filter(isAStateOfAMatch))
    await chrome.storage.session.remove(name);
  await chrome.alarms.clear(LOCK_ALARM);
}

export async function touch() {
  const autoLockMinutes = plain((await loadSettings()).autoLockMinutes);
  if (autoLockMinutes > 0) {
    await chrome.alarms.create(LOCK_ALARM, {
      delayInMinutes: Math.max(0.5, autoLockMinutes),
    });
  } else {
    await chrome.alarms.clear(LOCK_ALARM);
  }
}

export function onLockStateChange(callback: (unlocked: boolean) => void) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "session" && "dek" in changes)
      callback(Boolean(changes.dek?.newValue));
  });
}
