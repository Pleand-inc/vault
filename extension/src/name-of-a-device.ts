import { nameOfADeviceOn } from "chrome-vault/src/account-words";
import { loadSettings } from "chrome-vault/src/store";

export function nameOfTheDeviceFrom(named: string, os: string) {
  const name = named.trim();
  return name === "" ? nameOfADeviceOn(os) : name;
}

export async function nameOfThisDevice() {
  const [{ deviceName }, { os }] = await Promise.all([
    loadSettings(),
    chrome.runtime.getPlatformInfo(),
  ]);
  return nameOfTheDeviceFrom(deviceName, os);
}
