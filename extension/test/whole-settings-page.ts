import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { setImmediate as nextTurn } from "node:timers/promises";
import { isDeepStrictEqual } from "node:util";

import type { ShareMessage, ShareState } from "chrome-vault/src/share-agent";
import { withoutTheMasterPassword } from "chrome-vault/src/vault";
import {
  codeGivenOn,
  keyToKeep,
  listOfDevices,
} from "chrome-vault/test/account-pages";
import { CredentialOfTheTests } from "chrome-vault/test/authenticators";
import { holderOn } from "chrome-vault/test/card-of-the-options-page";
import { extensionFolder } from "chrome-vault/test/copied-extension";
import {
  openAPage,
  textsShownWithin,
} from "chrome-vault/test/document-of-the-tests";
import { serverAtThisTime } from "chrome-vault/test/fake-server";
import { DeviceWithPasskeys } from "chrome-vault/test/passkey-pages";

type ListenerOfAChange = (changes: object, area: string) => void;

type StateOnThePage = "연결 안 됨" | "금고 없음" | "잠김" | "열림";

const longestWait = 5000;

const device = new DeviceWithPasskeys(serverAtThisTime());
const window = new EventTarget();
const listeners = new Array<ListenerOfAChange>();
const hostOfTheDevice = chrome.runtime.sendNativeMessage;

const { page, screen } = await codeGivenOn(device.pages);
listOfDevices(await page.confirmKept(keyToKeep(screen), true));

export const holderOfTheSettingsPage = holderOn(device);

export const notReceivingYet = {
  listening: false,
  name: "",
  id: null,
  addrs: [],
  error: "",
  pairing: null,
  outbound: null,
} satisfies ShareState;

export const backgroundOfThePage = {
  connectionsAskedFor: new Array<ShareMessage>(),
  refusalOfAConnection: "",
};

function answerOfTheBackground(message: ShareMessage) {
  if (message.type === "share-state")
    return { ok: true, state: notReceivingYet };
  if (message.type !== "share-pair-begin") return undefined;
  backgroundOfThePage.connectionsAskedFor.push(message);
  return { ok: false, error: backgroundOfThePage.refusalOfAConnection };
}

Object.assign(globalThis, {
  window: Object.assign(window, { scrollTo() {} }),
  location: { href: "", hash: "", pathname: "" },
});
Object.assign(chrome.storage, {
  onChanged: { addListener: listeners.push.bind(listeners) },
});
Object.assign(chrome.runtime, {
  getPlatformInfo: async () => ({ os: "mac" }),
  getURL: (name: string) => `chrome-extension://an-extension/${name}` as const,
  sendMessage: async (message: ShareMessage) => answerOfTheBackground(message),
});

openAPage(
  readFileSync(path.join(extensionFolder, "options/options.html"), "utf8"),
);
await import("chrome-vault/options/options");

export function elementOfThePage(selector: string) {
  const element = document.querySelector<HTMLElement>(selector);
  assert.ok(element, `the settings page has no ${selector}`);
  return element;
}

export async function untilThePageHolds(what: string, holds: () => boolean) {
  const end = Date.now() + longestWait;
  while (!holds()) {
    assert.ok(Date.now() < end, `the page does not come to ${what} in time`);
    await nextTurn();
  }
}

async function readAgain(state: StateOnThePage) {
  elementOfThePage("#status").textContent = "";
  window.dispatchEvent(new Event("focus"));
  await untilThePageHolds(
    state,
    () => elementOfThePage("#status").textContent === state,
  );
}

export async function openWithoutAHost(said: string) {
  Object.assign(chrome.runtime, {
    sendNativeMessage: async () => {
      throw new Error(said);
    },
  });
  await readAgain("연결 안 됨");
}

export async function openWithoutAVault() {
  Object.assign(chrome.runtime, {
    sendNativeMessage: async () => ({ ok: true }),
  });
  await readAgain("금고 없음");
}

const takeTheHostOfTheDevice = () =>
  Object.assign(chrome.runtime, { sendNativeMessage: hostOfTheDevice });

export async function openWithALockedVault() {
  takeTheHostOfTheDevice();
  await device.lock();
  await readAgain("잠김");
}

export async function openWithAnOpenVault() {
  takeTheHostOfTheDevice();
  await device.open();
  await readAgain("열림");
}

export async function keepAPasskeyAlone() {
  await device.hold(new CredentialOfTheTests());
  device.put(withoutTheMasterPassword(device.file));
}

export function tellOfTheReceiving(state: ShareState) {
  for (const listener of listeners)
    listener({ share: { newValue: state } }, "session");
}

const cardsShown = () =>
  [...document.querySelectorAll<HTMLElement>(".card")]
    .filter((card) => card.checkVisibility())
    .map((card) => textsShownWithin(card)[0] ?? "");

export async function assertTheCardsAre(expected: string[]) {
  const end = Date.now() + longestWait;
  while (!isDeepStrictEqual(cardsShown(), expected) && Date.now() < end)
    await nextTurn();
  assert.deepEqual(cardsShown(), expected);
}
