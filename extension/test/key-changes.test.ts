import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { beforeEach, test } from "node:test";
import { setTimeout as pause } from "node:timers/promises";

import { bytesToB64 } from "chrome-vault/src/crypto";
import type { HostRequest } from "chrome-vault/src/host";
import { keysAtTheIssuerIn } from "chrome-vault/src/keys-at-the-issuer";
import { checkForUpdate } from "chrome-vault/src/update";
import type { Entry } from "chrome-vault/src/vault";
import {
  keyThatIsDue,
  makerOfTheTests,
  oneDeviceWithKeys,
} from "chrome-vault/test/changing-keys";
import { millisecondsMoved } from "chrome-vault/test/fake-server";
import { storageArea } from "chrome-vault/test/fakes";
import {
  TestIssuer,
  addressOfTheInterface,
} from "chrome-vault/test/test-issuer";
import { isWrittenIn } from "chrome-vault/test/texts-in-clear";
import { plain } from "code-checks/values/kind";

const { device, fake } = await oneDeviceWithKeys();
fake.advance(millisecondsMoved.of(Date.now() - plain(fake.now())));

const anHourAgo = new Date(Date.now() - 60 * 60_000).toISOString();

class BrowserWithoutAWindow {
  readonly session = storageArea();
  readonly alarms = new Array<string>();
  readonly sentToTheHost = new Array<HostRequest>();
  installed = "1.1.0";
  reloads = 0;
}

const browser = new BrowserWithoutAWindow();
let issuer = new TestIssuer();

Object.assign(globalThis, {
  fetch: async (...sent: Parameters<typeof fetch>) => {
    const request = new Request(...sent);
    if (request.url.startsWith(addressOfTheInterface))
      return issuer.fetch(request);
    if (request.url.startsWith(fake.settings.address))
      return fake.fetch(request);
    return Response.json(
      request.url.endsWith("manifest.json")
        ? { version: browser.installed }
        : null,
    );
  },
  chrome: {
    storage: { session: browser.session, local: device.pages.storage },
    windows: { getAll: async () => [] },
    alarms: {
      create: async (name: string) => browser.alarms.push(name),
      clear: async (name: string) => browser.alarms.push(name),
    },
    runtime: {
      getURL: (file: string) => `chrome-extension://vault/${file}` as const,
      getManifest: () => ({ version: "1.1.0" }),
      getPlatformInfo: async () => ({ os: "mac" }),
      reload() {
        browser.reloads += 1;
      },
      async sendNativeMessage(_: string, asked: HostRequest) {
        const { disk } = device.pages;
        browser.sentToTheHost.push(asked);
        if (asked.type === "read") return { ok: true, ...(await disk.file()) };
        if (asked.type === "write")
          await disk.write(asked.vault, asked.baseRevision);
        return { ok: true, revision: "r" };
      },
    },
  },
});

const { changeTheKeys } = await import("chrome-vault/src/key-changes");

async function until(holds: () => boolean | Promise<boolean>) {
  const last = Date.now() + 20_000;
  while (!(await holds())) {
    assert.ok(Date.now() < last, "what the test waits for did not come");
    await pause(10);
  }
}

const passwordOf = async ({ id }: Entry) => (await device.entryOf(id)).password;

async function theAlarmEnded() {
  browser.installed = "1.1.1";
  await until(async () => (await checkForUpdate()) === "reload");
}

function holdTheMaking() {
  const letGo = new Array<() => void>();
  const held = new Promise<void>((resolve) => letGo.push(resolve));
  issuer.at("POST /keys", async () => {
    await held;
    return undefined;
  });
  return () => {
    issuer.at("POST /keys", null);
    for (const go of letGo) go();
  };
}

beforeEach(() => {
  issuer = new TestIssuer("old-key-1", "maker-key-1");
  browser.session.data.set("dek", bytesToB64(device.dek));
  browser.installed = "1.1.0";
  browser.sentToTheHost.length = 0;
  browser.alarms.length = 0;
});

test("an alarm of a browser without a window changes a key that is due, and the session and the alarms are as before", async () => {
  const k = keyThatIsDue();
  await device.hold([k, makerOfTheTests()]);
  const session = new Map(browser.session.data);

  changeTheKeys();
  await theAlarmEnded();

  assert.equal(await passwordOf(k), "new-key-1");
  assert.equal(browser.session.data.get("dek"), session.get("dek"));
  assert.deepEqual(browser.alarms, []);
});

test("an alarm that comes during the change of a key asks nothing about another one, and the first alarm changes both", async () => {
  const k = keyThatIsDue();
  const second = keyThatIsDue({ password: "old-key-2" });
  const third = keyThatIsDue({
    password: "old-key-3",
    change: undefined,
    keysAtTheIssuer: [
      { issuer: "test-issuer", password: "replaced", until: anHourAgo },
    ],
  });
  for (const value of ["old-key-2", "old-key-3"]) issuer.takes(value);
  issuer.tellsTheIdentifier = true;
  await device.hold([k, second, third, makerOfTheTests()]);
  const letGo = holdTheMaking();

  changeTheKeys();
  await until(() => issuer.names().length === 1);
  const asked = issuer.asked.length;
  changeTheKeys();
  await pause(200);
  const askedMeanwhile = issuer.asked.length - asked;
  letGo();
  await theAlarmEnded();

  assert.equal(askedMeanwhile, 0);
  assert.equal(await passwordOf(k), "new-key-1");
  assert.equal(await passwordOf(second), "new-key-2");
  assert.equal(issuer.names().length, 2);
  assert.deepEqual(keysAtTheIssuerIn(await device.entryOf(third.id)), []);
});

test("an installed version waits for the end of the change of a key and is loaded at the first check after it", async () => {
  const k = keyThatIsDue();
  await device.hold([k, makerOfTheTests()]);
  const letGo = holdTheMaking();
  browser.installed = "1.1.1";
  browser.reloads = 0;

  changeTheKeys();
  await until(() => issuer.names().length === 1);
  const during = await checkForUpdate();
  letGo();
  await theAlarmEnded();

  assert.equal(during, "none");
  assert.equal(await passwordOf(k), "new-key-1");
  assert.equal(browser.reloads, 1);
});

test("the values of a change and of the end of a replaced key leave the extension in the header of a request to the issuer alone", async (t) => {
  const written = new Array<unknown>();
  for (const name of ["log", "error", "warn", "info", "debug"] as const)
    t.mock.method(console, name, (...line: unknown[]) => written.push(line));
  const k = keyThatIsDue({
    keysAtTheIssuer: [
      { issuer: "test-issuer", password: "replaced-key", until: anHourAgo },
    ],
  });
  issuer.takes("replaced-key");
  for (const key of issuer.keys) key.id = randomUUID();
  issuer.tellsTheIdentifier = true;
  fake.asked.length = 0;
  await device.hold([k, makerOfTheTests()]);

  changeTheKeys();
  await theAlarmEnded();
  await device.match();

  assert.equal(await passwordOf(k), "new-key-1");
  const values = ["old-key-1", "maker-key-1", "new-key-1", "replaced-key"];
  assert.deepEqual(
    new Set(issuer.asked.map(({ value }) => value)),
    new Set(values),
  );
  const outsideOfTheHeader = await Promise.all(
    issuer.asked.map(
      async ({ request }) => `${request.url}\n${await request.text()}`,
    ),
  );
  const everything = JSON.stringify([
    written,
    browser.sentToTheHost,
    outsideOfTheHeader,
    fake.asked.map(({ path, text }) => [path, text]),
  ]);
  assert.notEqual(browser.sentToTheHost.length, 0);
  assert.notEqual(fake.asked.length, 0);
  for (const value of values)
    assert.equal(isWrittenIn(everything, value), false, value);
});

test("an alarm of a locked vault asks no issuer and writes no line of the console", async (t) => {
  const error = t.mock.method(console, "error", () => undefined);
  await device.hold([keyThatIsDue(), makerOfTheTests()]);
  browser.session.data.delete("dek");
  const before = JSON.stringify(device.file());

  changeTheKeys();
  await theAlarmEnded();

  assert.deepEqual(issuer.asked, []);
  assert.equal(error.mock.callCount(), 0);
  assert.equal(JSON.stringify(device.file()), before);
});
