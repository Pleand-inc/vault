import assert from "node:assert/strict";

import { bytesToB64 } from "chrome-vault/src/crypto";
import type { HostRequest } from "chrome-vault/src/host";
import type { Tab } from "chrome-vault/src/kinds-of-numbers";
import { MARK_OF_A_WRITE } from "chrome-vault/src/store";
import { linesOf } from "chrome-vault/test/account-pages";
import { nameOfTheConnectionByNode } from "chrome-vault/test/connections-of-an-earlier-version";
import { isEncryptionUnderWay } from "chrome-vault/test/encryption-under-way";
import { serverAtThisTime } from "chrome-vault/test/fake-server";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";
import { NativePort } from "chrome-vault/test/fakes";
import {
  FurtherFilesOfTheHost,
  isAFurtherRequest,
} from "chrome-vault/test/further-files-of-the-host";
import type { MacOfTheTests } from "chrome-vault/test/mac-of-the-tests";
import { twoDevices } from "chrome-vault/test/match-devices";
import { givenUp, whileHeld } from "chrome-vault/test/messages-on-their-way";

type Changes = Record<string, { newValue?: unknown }>;

interface Sender {
  id: string;
  url: string;
}

const idOfTheExtension = "vault-extension";
export const addressOfTheExtension =
  `chrome-extension://${idOfTheExtension}/` as const;

export { serverAtThisTime };

export const fake = serverAtThisTime();
export const {
  one: device,
  two: other,
  key: connectionKey,
} = await twoDevices(fake);

export const network = {
  servers: [fake],
  held: new Map<ServerOfTheTests, Promise<undefined>>(),
  asked: new Array<string>(),
};

export const further = new FurtherFilesOfTheHost();

class BuildOfTheExtension {
  address: string | null = null;
}

export const build = new BuildOfTheExtension();

class ComputerOfThePage {
  mac: MacOfTheTests | null = null;
}

export const computer = new ComputerOfThePage();

const alarmListeners = new Array<(alarm: { name: string }) => void>();
const changeListeners = new Array<(changes: Changes, area: string) => void>();
const messageListeners = new Array<
  (message: unknown, sender: Sender, reply: (told: unknown) => void) => boolean
>();
export const alarmsMade = new Array<[string, unknown]>();
export const alarmsCleared = new Array<string>();

class IconOfTheExtension {
  text = "";
}

export const icon = new IconOfTheExtension();
export const tabsClosed = new Array<Tab>();

async function answerOfTheNetwork(request: Request) {
  const { origin } = new URL(request.url);
  network.asked.push(request.url);
  const server = network.servers.find((each) =>
    each.addresses.includes(origin),
  );
  if (server === undefined) throw new TypeError("fetch failed");
  const released = network.held.get(server);
  if (released !== undefined)
    await whileHeld(Promise.race([released, givenUp(request)]));
  return server.fetch(request);
}

Object.assign(globalThis, {
  fetch: async (...sent: Parameters<typeof fetch>) => {
    const request = new Request(...sent);
    if (!request.url.startsWith(addressOfTheExtension))
      return answerOfTheNetwork(request);
    const isTheServerOfTheBuild =
      request.url === `${addressOfTheExtension}server.json`;
    return Response.json(
      isTheServerOfTheBuild && build.address !== null
        ? { address: build.address }
        : null,
    );
  },
  chrome: {
    storage: {
      session: { ...device.session, async setAccessLevel() {} },
      local: device.pages.storage,
      onChanged: {
        addListener: changeListeners.push.bind(changeListeners),
      },
    },
    alarms: {
      onAlarm: { addListener: alarmListeners.push.bind(alarmListeners) },
      async create(name: string, info: unknown) {
        alarmsMade.push([name, info]);
      },
      async clear(name: string) {
        alarmsCleared.push(name);
        return true;
      },
    },
    action: {
      async setBadgeBackgroundColor() {},
      async setBadgeText({ text }: { text: string }) {
        icon.text = text;
      },
    },
    idle: { onStateChanged: { addListener() {} } },
    tabs: {
      onCreated: { addListener() {} },
      async remove(id: Tab) {
        tabsClosed.push(id);
      },
    },
    runtime: {
      id: idOfTheExtension,
      getURL: (path: string) => `${addressOfTheExtension}${path}` as const,
      getManifest: () => ({ version: "1.1.0" }),
      getPlatformInfo: async () => ({ os: "mac" }),
      connectNative: () => new NativePort(),
      onConnect: { addListener() {} },
      onInstalled: { addListener() {} },
      onMessage: {
        addListener: messageListeners.push.bind(messageListeners),
      },
      async sendNativeMessage(_: string, message: HostRequest) {
        if (message.type.startsWith("asking-device-"))
          return computer.mac === null
            ? { ok: false, error: "unknown-type" }
            : computer.mac.send(message);
        if (isAFurtherRequest(message)) return further.answer(message);
        if (message.type === "write") {
          device.vault = message.vault;
          device.writes += 1;
          return { ok: true, revision: `r${device.writes}` as const };
        }
        return {
          ok: true,
          vault: device.vault,
          revision: `r${device.writes}` as const,
          location: "",
        };
      },
    },
  },
});

export const { APPROVALS_ALARM } =
  await import("chrome-vault/src/approvals-of-this-device");
export const { MATCH_ALARM } = await import("chrome-vault/src/matches");
export const { CHANGE_ALARM } =
  await import("chrome-vault/src/password-changes");
export const { KEY_CHANGE_ALARM } =
  await import("chrome-vault/src/key-changes");
export const { USES_ALARM } =
  await import("chrome-vault/src/uses-of-this-device");
await import("chrome-vault/src/background");

export const moment = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 5);
  });

export async function linesAfter(start: () => void) {
  const before = new Map(
    network.servers.map((server) => [server, server.asked.length]),
  );
  start();
  for (let quiet = 0; quiet < 20; quiet += 1) {
    const asked = network.asked.length;
    await moment();
    if (network.asked.length > asked || isEncryptionUnderWay()) quiet = 0;
  }
  return network.servers.flatMap((server) =>
    linesOf(server.asked.slice(before.get(server))),
  );
}

export async function requestsAfter(start: () => void) {
  return (await linesAfter(start)).map((line) => line.replace(/^\S+ /u, ""));
}

export const tell = (changes: Changes, area: string) => () => {
  for (const listener of changeListeners) listener(changes, area);
};

export const ring = (name: string) => () => {
  for (const listener of alarmListeners) listener({ name });
};

export const addressOfThePopup =
  `${addressOfTheExtension}popup/popup.html` as const;

export function send(message: unknown, url: string) {
  const replies = new Array<unknown>();
  const [listener] = messageListeners;
  assert.ok(listener);
  const waits = listener(message, { id: idOfTheExtension, url }, (told) =>
    replies.push(told),
  );
  return { waits, replies };
}

export const answerToThePopup = (message: unknown) =>
  new Promise<unknown>((resolve) => {
    const [listener] = messageListeners;
    listener?.(
      message,
      { id: idOfTheExtension, url: addressOfThePopup },
      resolve,
    );
  });

export const nameOfTheConnection = () =>
  nameOfTheConnectionByNode(device.holder());

export const itemOfTheConnection = () =>
  structuredClone(device.pages.storage.data.get(nameOfTheConnection()));

export const putTheItemOfTheConnection = (item: unknown) =>
  device.pages.storage.data.set(nameOfTheConnection(), item);

export function unlock() {
  device.session.data.set("dek", bytesToB64(device.dek));
}

export const tellOfAnUnlock = tell({ dek: { newValue: "a2V5" } }, "session");

export function openTheVault() {
  unlock();
  tellOfAnUnlock();
}

export const everyWayToStartAMatch = () => {
  tellOfAnUnlock();
  tell({ [MARK_OF_A_WRITE]: { newValue: 1 } }, "session")();
  tell({ [nameOfTheConnection()]: { newValue: {} } }, "local")();
  ring(MATCH_ALARM)();
};
