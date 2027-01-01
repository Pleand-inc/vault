import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { setImmediate as nextTurn } from "node:timers/promises";

import { bytesToB64 } from "chrome-vault/src/crypto";
import type {
  ContentsOfACard,
  ReplyToAList,
} from "chrome-vault/src/messages-of-the-approvals";
import { noComputers } from "chrome-vault/src/messages-of-the-uses";
import type { UsesAtTheComputers } from "chrome-vault/src/messages-of-the-uses";
import { fileOfThePublicSuffixes } from "chrome-vault/src/public-suffixes";
import { readEntries, writeEntries } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";
import {
  codeGivenOn,
  keyToKeep,
  listOfDevices,
} from "chrome-vault/test/account-pages";
import { extensionFolder } from "chrome-vault/test/copied-extension";
import {
  controlsShownIn,
  listOfThePage,
  openAPage,
  textsShownWithin,
} from "chrome-vault/test/document-of-the-tests";
import { serverAtThisTime } from "chrome-vault/test/fake-server";
import { DeviceWithPasskeys } from "chrome-vault/test/passkey-pages";
import { connectedFurtherAccountOn } from "chrome-vault/test/two-accounts";

type ListenerOfAChange = (changes: object, area: string) => void;

const longestWait = 5000;
const publicSuffixes = readFileSync(
  path.join(extensionFolder, fileOfThePublicSuffixes),
  "utf8",
);

const device = new DeviceWithPasskeys(serverAtThisTime());
const listeners = new Array<ListenerOfAChange>();

export const popupOfTheTests = {
  aSettingWaits: false,
  isClosed: false,
  addressesOfTheTab: new Array<string>(),
  isInAPrivateWindow: false,
  copied: new Array<string>(),
  tabsOpened: new Array<string>(),
  looks: new Array<MessageOfThePopup>(),
  backgroundIsSilent: false,
  furtherVaultsWithACard: new Set<string>(),
  usesAskedFor: new Array<string | null>(),
  usesAtTheComputers: new Map<string | null, Promise<UsesAtTheComputers>>(),
};

interface MessageOfThePopup {
  type: string;
  furtherVault?: string | null;
  isAtAnOpening?: boolean;
}

const aCard = {
  kind: "unconfirmed",
  approval: "an approval",
} satisfies ContentsOfACard;

function usesToldTo({ furtherVault = null }: MessageOfThePopup) {
  popupOfTheTests.usesAskedFor.push(furtherVault);
  return popupOfTheTests.usesAtTheComputers.get(furtherVault) ?? noComputers;
}

function answerOfTheBackground(message: MessageOfThePopup) {
  if (message.type === "uses-at-the-computers") return usesToldTo(message);
  if (message.type !== "approvals-list") return undefined;
  popupOfTheTests.looks.push(message);
  if (popupOfTheTests.backgroundIsSilent)
    return new Promise<ReplyToAList>(() => undefined);
  const { furtherVaultsWithACard } = popupOfTheTests;
  return {
    kind: "listed",
    cards: furtherVaultsWithACard.has(message.furtherVault ?? "")
      ? [aCard]
      : [],
    connectedMacs: null,
    aSettingWaits: popupOfTheTests.aSettingWaits,
  } satisfies ReplyToAList;
}

Object.assign(globalThis, {
  window: {
    scrollTo() {},
    close() {
      popupOfTheTests.isClosed = true;
    },
  },
  fetch: async (...sent: Parameters<typeof fetch>) => {
    const request = new Request(...sent);
    if (request.url.endsWith(fileOfThePublicSuffixes))
      return new Response(publicSuffixes);
    return device.fake.addresses.includes(new URL(request.url).origin)
      ? device.fake.fetch(request)
      : Response.json({});
  },
});
Object.defineProperty(navigator, "clipboard", {
  value: {
    writeText: async (text: string) => {
      popupOfTheTests.copied.push(text);
    },
  },
});
Object.assign(chrome.storage, {
  onChanged: { addListener: listeners.push.bind(listeners) },
});
Object.assign(chrome, {
  tabs: {
    query: async () =>
      popupOfTheTests.addressesOfTheTab.map((url) => ({
        url,
        incognito: popupOfTheTests.isInAPrivateWindow,
      })),
    create: async ({ url }: { url: string }) => {
      popupOfTheTests.tabsOpened.push(url);
    },
  },
});
Object.assign(chrome.runtime, {
  getPlatformInfo: async () => ({ os: "mac" }),
  getURL: (name: string) => `chrome-extension://an-extension/${name}` as const,
  sendMessage: async (message: MessageOfThePopup) =>
    answerOfTheBackground(message),
});

openAPage(readFileSync(path.join(extensionFolder, "popup/popup.html"), "utf8"));
await import("chrome-vault/popup/popup");

function elementOf(selector: string) {
  const element = document.querySelector<HTMLElement>(selector);
  assert.ok(element, `the popup has no ${selector}`);
  return element;
}

const isShown = (screen: string) => !elementOf(`#screen-${screen}`).hidden;

export async function untilItHolds(what: string, holds: () => boolean) {
  const end = Date.now() + longestWait;
  while (!holds()) {
    assert.ok(Date.now() < end, `the popup does not come to ${what} in time`);
    await nextTurn();
  }
}

const untilItShows = (screen: string) =>
  untilItHolds(`the screen ${screen}`, () => isShown(screen));

export const holderOfThePopup = () => {
  const { holder } = device.pages;
  assert.ok(holder.kind === "open");
  return holder;
};

export const furtherAccountOfThePopup = (entries: Entry[]) =>
  connectedFurtherAccountOn(
    { dek: device.dek, file: () => device.file, pages: device.pages },
    device.further,
    entries,
  );

export const hostOfThePopup = device;

export const requestsOfThePopup = () => device.fake.asked.length;

export async function connectThePopup() {
  const { page, screen } = await codeGivenOn(device.pages);
  listOfDevices(await page.confirmKept(keyToKeep(screen), true));
}

export function tellOfAChangedItem(name: string) {
  for (const listener of listeners) listener({ [name]: {} }, "local");
}

export function press(name: string) {
  const found = controlsShownIn("body").find(
    (each) => each.control.tag === "button" && each.name === name,
  );
  assert.ok(found, `the popup shows no button ${name}`);
  found.control.click();
}

export async function changeTheFileOutsideThePopup(entries: Entry[]) {
  device.put(await writeEntries(device.file, device.dek, entries));
}

export async function openThePopupWith(entries: Entry[]) {
  await changeTheFileOutsideThePopup(entries);
  await device.open();
  for (const listener of listeners)
    listener({ dek: { newValue: bytesToB64(device.dek) } }, "session");
  await untilItShows("list");
}

export async function openThePopupWithoutAHost(said: string) {
  const host = chrome.runtime.sendNativeMessage;
  elementOf("#screen-connect").hidden = true;
  Object.assign(chrome.runtime, {
    sendNativeMessage: async () => {
      throw new Error(said);
    },
  });
  for (const listener of listeners)
    listener({ dek: { newValue: bytesToB64(device.dek) } }, "session");
  await untilItShows("connect");
  Object.assign(chrome.runtime, { sendNativeMessage: host });
  return textsShownWithin(elementOf("#screen-connect"));
}

export async function openTheVaultInThePopup(password: string) {
  const field = document.querySelector<HTMLInputElement>("#unlock-password");
  assert.ok(field, "the popup has no field for the master password");
  field.value = password;
  press("잠금 해제");
  await untilItShows("list");
}

export async function lockThePopup() {
  if (isShown("locked")) return;
  press("잠금");
  await untilItShows("locked");
}

export function openTheEditScreenOf({ id }: Entry) {
  if (isShown("edit")) press("취소");
  const row = [...document.querySelectorAll<HTMLElement>(".entry")].find(
    (each) => each.dataset["id"] === id,
  );
  const main = row?.querySelector<HTMLElement>(".entry-main");
  assert.ok(main, `the list of the popup holds no entry ${id}`);
  main.click();
  assert.ok(isShown("edit"));
}

export const controlsOfTheEditScreen = () => controlsShownIn("#screen-edit");

export const namesOfTheControls = () =>
  controlsOfTheEditScreen().map(({ name }) => name);

function listNamed(name: string) {
  const shown = controlsOfTheEditScreen().find((each) => each.name === name);
  assert.ok(shown, `the edit screen shows no list ${name}`);
  return listOfThePage(`#${shown.control.id}`);
}

export const choicesOf = (name: string) =>
  listNamed(name).options.map((option) => option.textContent);

export const standOf = (name: string) =>
  listNamed(name).optionAtWhichItStands?.textContent;

export const pick = (name: string, choice: string) =>
  listNamed(name).pick(choice);

export function type(name: string, text: string) {
  const shown = controlsOfTheEditScreen().find((each) => each.name === name);
  assert.ok(shown, `the edit screen shows no field ${name}`);
  shown.control.value = text;
}

export const entriesOfTheFile = () => readEntries(device.file, device.dek);

export async function save() {
  press("저장");
  await untilItShows("list");
  return entriesOfTheFile();
}

export async function deleteTheOpenEntry() {
  press("삭제");
  press("한 번 더 누르면 삭제");
  await untilItShows("list");
}
