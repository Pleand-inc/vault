import assert from "node:assert/strict";

import type { Screen } from "chrome-vault/src/account";
import {
  PBKDF2_ITERATIONS,
  bytesToB64,
  deriveKeyFromPassword,
  randomBytes,
  seal,
} from "chrome-vault/src/crypto";
import type { KeysOfAMacScreen } from "chrome-vault/src/keys-of-a-mac";
import { countOfBytes } from "chrome-vault/src/kinds-of-numbers";
import { aad, withPasskey } from "chrome-vault/src/vault";
import type { Entry, PasswordSlot } from "chrome-vault/src/vault";
import { linesOf, listOfDevices } from "chrome-vault/test/account-pages";
import { CredentialOfTheTests } from "chrome-vault/test/authenticators";
import { macsIn } from "chrome-vault/test/connected-macs";
import { standingPermissionsOf } from "chrome-vault/test/fake-allowed-keys";
import { serverOfTheTests } from "chrome-vault/test/fake-server";
import { firstDevice } from "chrome-vault/test/match-devices";
import type { MatchingDevice } from "chrome-vault/test/match-devices";
import { allowedTo, isOfAChange } from "chrome-vault/test/permissions-of-a-mac";
import { keyOf, macBeside } from "chrome-vault/test/popup-of-a-device";

export const notWhole = {
  at: "step",
  text: "일부 키를 저장하지 못했어요. 잠시 뒤에 다시 시도해 주세요",
};

export const notReached = {
  at: "step",
  text: "지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요",
};

export const first = keyOf("first", "value of first");
export const second = keyOf("second", "value of second", {
  environment: "staging",
});
export const third = keyOf("third", "value of third", {
  url: "https://mail.example.org",
});

export function stepOfTheKeys(screen: Screen | null) {
  assert.ok(
    screen?.kind === "keys-of-a-mac",
    `the page shows ${JSON.stringify(screen)}`,
  );
  return screen;
}

export const offeredIn = ({ services }: KeysOfAMacScreen) =>
  services.map(({ service, rows }) => [
    service,
    ...rows.map(({ name, isChosen }) =>
      isChosen ? (`${name} ✓` as const) : name,
    ),
  ]);

export const chosenIn = ({ services }: KeysOfAMacScreen) =>
  services
    .flatMap(({ rows }) => rows)
    .filter(({ isChosen }) => isChosen)
    .map(({ name }) => name);

export const masterPassword = "correct horse battery staple";

export async function takeTheMasterPasswordOn(
  device: Pick<MatchingDevice, "dek" | "file" | "vault">,
) {
  const salt = randomBytes(countOfBytes.of(16));
  const key = await deriveKeyFromPassword(
    masterPassword,
    salt,
    PBKDF2_ITERATIONS,
  );
  const file = device.file();
  device.vault = {
    ...file,
    password: {
      kdf: "PBKDF2-SHA256",
      iterations: PBKDF2_ITERATIONS,
      salt: bytesToB64(salt),
      wrapped: await seal(key, device.dek, aad(file, "dek/password")),
    } satisfies PasswordSlot,
  };
}

export async function deviceWithKeys(entries: Entry[]) {
  const fake = serverOfTheTests();
  const { device } = await firstDevice(fake, entries);
  await takeTheMasterPasswordOn(device);
  await device.match();
  const mac = await macBeside(device);
  const keyOfTheAccount = await device.pages.keyOfTheAccount();
  const allow = (...keys: Entry[]) =>
    keys.map(({ id }) => allowedTo(mac, id, keyOfTheAccount));
  return { fake, device, mac, allow };
}

export type DeviceWithKeys = Awaited<ReturnType<typeof deviceWithKeys>>;

export const standingOn = ({ mac }: Pick<DeviceWithKeys, "mac">) =>
  standingPermissionsOf(mac.person()).filter(
    ({ askingDevice }) => askingDevice === mac.id,
  );

export const namesAllowedOn = (
  { mac }: Pick<DeviceWithKeys, "mac">,
  entries = [first, second, third],
) =>
  standingOn({ mac })
    .map(({ entry }) => entries.find(({ id }) => id === entry)?.title)
    .toSorted((one = "", other = "") => one.localeCompare(other));

export const changesSentTo = ({ fake }: Pick<DeviceWithKeys, "fake">) =>
  linesOf(fake.asked).filter(isOfAChange);

export async function openedStepOn({
  device,
  mac,
}: Pick<DeviceWithKeys, "device" | "mac">) {
  const page = device.pages.page();
  const list = listOfDevices(await page.load());
  const row = macsIn(list).rows.find(({ id }) => id === mac.id);
  assert.ok(row, "the page lists the Mac");
  return {
    page,
    row,
    list,
    step: stepOfTheKeys(await page.allowKeysTo(list, row)),
  };
}

export const chosen = (password: string, ...keys: Entry[]) => ({
  entries: keys.map(({ id }) => id),
  password,
});

export async function aPasskeyOn(device: MatchingDevice) {
  const credential = new CredentialOfTheTests();
  device.vault = withPasskey(
    device.file(),
    await credential.slotIn(device.file(), device.dek),
  );
  device.pages.authenticator.credentials.push(credential);
  return credential;
}
