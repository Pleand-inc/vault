import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";

import type { FillResult } from "chrome-vault/src/autofill";
import type { HostRequest, HostResponse } from "chrome-vault/src/host";
import { tab as tabKind } from "chrome-vault/src/kinds-of-numbers";
import type { Tab } from "chrome-vault/src/kinds-of-numbers";
import { fileOfTheServer } from "chrome-vault/src/server-settings";
import { NativePort, storageArea } from "chrome-vault/test/fakes";

interface StateOfAPage {
  url: string | undefined;
  status: "loading" | "complete";
}

type UpdateListener = (
  tab: Tab,
  change: Partial<StateOfAPage>,
  state: StateOfAPage,
) => void;

type RemovalListener = (tab: Tab) => void;

type StorageListener = (
  changes: Record<string, { newValue?: unknown }>,
  area: string,
) => void;

type MessageListener = (
  message: unknown,
  sender: { id: string; url: string | undefined; tab: { id: Tab } },
  reply: (response?: unknown) => void,
) => boolean;

interface Injection {
  target: { tabId: Tab };
  args: unknown[];
}

const idOfTheExtension = "vault-extension";
const addressOfTheExtension =
  `chrome-extension://${idOfTheExtension}/` as const;
const loadedVersion = "1.1.0";
const turnsUntilNothingIsLeftToDo = 20;

export const shop = "https://shop.example.com";

export async function quiet() {
  for (let turn = 0; turn < turnsUntilNothingIsLeftToDo; turn += 1)
    await setImmediate();
}

const updateListeners = new Set<UpdateListener>();
const removalListeners = new Set<RemovalListener>();
const storageListeners = new Array<StorageListener>();
const messageListeners = new Array<MessageListener>();
const tabs = new Array<TabOfTheTests>();

export class TabOfTheTests {
  readonly id = tabKind.of(tabs.length + 1);
  readonly boxes = new Array<VaultBox | null>();
  readonly filledWith = new Array<unknown[]>();
  readonly page: StateOfAPage;
  resultOfTheFill: FillResult;
  holdsAForm = true;
  private isClosed = false;
  private hasAnIconScript = true;
  private hasTakenTheAsking = false;

  constructor(url: string) {
    this.page = { url, status: "complete" };
    this.resultOfTheFill = {
      ok: true,
      filledUsername: true,
      filledPassword: true,
    };
    tabs.push(this);
  }

  get isOpen() {
    return !this.isClosed;
  }

  get box() {
    return this.boxes.at(-1) ?? null;
  }

  async sends(message: object) {
    const [listener] = messageListeners;
    assert.ok(listener);
    const sender = { id: idOfTheExtension, url: this.page.url, tab: this };
    const answer = await new Promise<unknown>((resolve) => {
      listener(message, sender, resolve);
    });
    await quiet();
    return answer;
  }

  presses(further: object = {}) {
    this.hasTakenTheAsking = true;
    return this.sends({ type: "inline-ask", ...further });
  }

  async beginsToLoad(url: string | undefined) {
    this.hasTakenTheAsking = false;
    this.hasAnIconScript = false;
    await this.changes({ url, status: "loading" });
  }

  async hasLoaded() {
    this.hasAnIconScript = true;
    await this.changes({ status: "complete" });
  }

  async opens(url: string | undefined) {
    await this.beginsToLoad(url);
    await this.hasLoaded();
  }

  async closes() {
    this.isClosed = true;
    for (const listener of removalListeners) listener(this.id);
    await quiet();
  }

  takes({ box }: VaultMessageToTheIcon) {
    if (!this.hasAnIconScript) throw new Error("Receiving end does not exist.");
    this.boxes.push(box);
    this.hasTakenTheAsking ||= box !== null && this.holdsAForm;
    return box === null || this.hasTakenTheAsking;
  }

  private async changes(change: Partial<StateOfAPage>) {
    Object.assign(this.page, change);
    for (const listener of updateListeners)
      listener(this.id, change, { ...this.page });
    await quiet();
  }
}

export async function closeEachTab() {
  for (const tab of tabs) if (tab.isOpen) await tab.closes();
}

function openTab(id: Tab) {
  const found = tabs.find((tab) => tab.id === id && tab.isOpen);
  if (found === undefined) throw new Error("No tab with that id.");
  return found;
}

const asksForALogin = (message: unknown) =>
  typeof message === "object" &&
  message !== null &&
  "type" in message &&
  message.type === "login-ask";

class ComputerOfTheTests {
  readonly ports = new Array<NativePort>();
  readonly messagesToThePages = new Array<unknown>();
  readonly requestsToServers = new Array<string>();
  installedVersion: string;
  popupsOpened = 0;
  reloads = 0;

  constructor() {
    this.installedVersion = loadedVersion;
  }

  get askings() {
    return this.ports.filter(({ posted }) => posted.some(asksForALogin));
  }

  lastAsking() {
    const port = this.askings.at(-1);
    assert.ok(port);
    return port;
  }

  async says(message: unknown) {
    this.lastAsking().deliver(message);
    await quiet();
  }
}

export const computer = new ComputerOfTheTests();
export const session = storageArea();
export const local = storageArea();

export const hostThatEnded = {
  ok: false,
  error: "none",
} satisfies HostResponse;

class AnswerOnTheConnection {
  answer: HostResponse;

  constructor() {
    this.answer = { ok: true, installed: true, device: "the asking device" };
  }
}

export const connection = new AnswerOnTheConnection();

export async function openTheVault() {
  session.data.set("dek", "a2V5");
  for (const listener of storageListeners)
    listener({ dek: { newValue: "a2V5" } }, "session");
  await quiet();
}

const nobodyListens = { addListener() {} };

Object.assign(globalThis, {
  fetch: async (address: string | Request) => {
    const url = typeof address === "string" ? address : address.url;
    if (!url.startsWith(addressOfTheExtension))
      computer.requestsToServers.push(url);
    return Response.json(
      url.endsWith(fileOfTheServer)
        ? null
        : { version: computer.installedVersion },
    );
  },
  chrome: {
    storage: {
      session: { ...session, async setAccessLevel() {} },
      local,
      onChanged: { addListener: storageListeners.push.bind(storageListeners) },
    },
    alarms: {
      onAlarm: nobodyListens,
      async create() {},
      async clear() {
        return true;
      },
    },
    action: {
      async setBadgeBackgroundColor() {},
      async setBadgeText() {},
      async openPopup() {
        computer.popupsOpened += 1;
      },
    },
    idle: { onStateChanged: nobodyListens },
    tabs: {
      onCreated: nobodyListens,
      onUpdated: {
        addListener: updateListeners.add.bind(updateListeners),
        removeListener: updateListeners.delete.bind(updateListeners),
      },
      onRemoved: {
        addListener: removalListeners.add.bind(removalListeners),
        removeListener: removalListeners.delete.bind(removalListeners),
      },
      get: async (id: Tab) => openTab(id).page,
      async sendMessage(id: Tab, message: VaultMessageToTheIcon) {
        computer.messagesToThePages.push(structuredClone(message));
        return openTab(id).takes(message);
      },
    },
    scripting: {
      async executeScript({ target, args }: Injection) {
        const tab = openTab(target.tabId);
        tab.filledWith.push(args);
        return [{ result: tab.resultOfTheFill }];
      },
    },
    runtime: {
      id: idOfTheExtension,
      getURL: (path: string) => `${addressOfTheExtension}${path}` as const,
      getManifest: () => ({ version: loadedVersion }),
      getPlatformInfo: async () => ({ os: "mac" }),
      reload() {
        computer.reloads += 1;
      },
      connectNative() {
        const port = new NativePort();
        computer.ports.push(port);
        return port;
      },
      onConnect: nobodyListens,
      onInstalled: nobodyListens,
      onMessage: {
        addListener: messageListeners.push.bind(messageListeners),
      },
      async sendNativeMessage(_: string, message: HostRequest) {
        if (message.type !== "asking-device-status")
          return { ok: true, vault: null, revision: null, location: "" };
        if (connection.answer === hostThatEnded)
          throw new Error("Native host has exited.");
        return connection.answer;
      },
    },
  },
});

await import("chrome-vault/src/background");
