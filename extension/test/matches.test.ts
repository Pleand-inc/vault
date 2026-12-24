import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import {
  connectedDeviceOf,
  nameOfTheConnectionOf,
} from "chrome-vault/src/connection";
import { bytesToB64 } from "chrome-vault/src/crypto";
import type { HostRequest } from "chrome-vault/src/host";
import type { Tab } from "chrome-vault/src/kinds-of-numbers";
import {
  companiesOnThisDevice,
  placesFor,
} from "chrome-vault/src/places-of-an-entry";
import { messageThatStartsAMatch } from "chrome-vault/src/state-of-the-match";
import {
  LOCK_ALARM,
  MARK_OF_A_WRITE,
  STATE_OF_THE_MATCH,
  forgetTheAgreementsOf,
  nameOfTheCompaniesOf,
  namesOfEachAgreementOf,
} from "chrome-vault/src/store";
import { addressOfTheTests } from "chrome-vault/test/account-pages";
import { setMember } from "chrome-vault/test/company-devices";
import { entryIn } from "chrome-vault/test/entries-in-a-company";
import {
  millisecondsMoved,
  serverOfTheTests,
} from "chrome-vault/test/fake-server";
import { NativePort } from "chrome-vault/test/fakes";
import {
  accountOf,
  entryOf,
  identifiersOf,
  twoDevices,
} from "chrome-vault/test/match-devices";
import { plain } from "code-checks/values/kind";

type Changes = Record<string, { newValue?: unknown }>;

interface Sender {
  id: string;
  url: string;
}

const EXTENSION_ID = "vault-extension";
const addressOfTheExtension = `chrome-extension://${EXTENSION_ID}/` as const;

const fake = serverOfTheTests();
const { one: device, two: other } = await twoDevices(fake);
const company = fake.companies.add("플리앤드", randomUUID());
fake.advance(millisecondsMoved.of(Date.now() - plain(fake.now())));
const alarmListeners = new Array<(alarm: { name: string }) => void>();
const changeListeners = new Array<(changes: Changes, area: string) => void>();
const messageListeners = new Array<
  (message: unknown, sender: Sender, reply: (told: unknown) => void) => boolean
>();
const alarmsMade = new Array<[string, unknown]>();
const alarmsCleared = new Array<string>();
const tabsClosed = new Array<Tab>();
const requestsOutside = new Array<string>();
let isWithoutAServer = false;

Object.assign(globalThis, {
  fetch: async (...sent: Parameters<typeof fetch>) => {
    const request = new Request(...sent);
    if (!request.url.startsWith(addressOfTheExtension)) {
      requestsOutside.push(request.url);
      return fake.fetch(request);
    }
    return Response.json(
      request.url === `${addressOfTheExtension}server.json` && isWithoutAServer
        ? null
        : fake.settings,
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
    idle: { onStateChanged: { addListener() {} } },
    tabs: {
      onCreated: { addListener() {} },
      async remove(id: Tab) {
        tabsClosed.push(id);
      },
    },
    runtime: {
      id: EXTENSION_ID,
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

const { MATCH_ALARM } = await import("chrome-vault/src/matches");
const { CHANGE_ALARM } = await import("chrome-vault/src/password-changes");
await import("chrome-vault/src/background");

const moment = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 5);
  });

async function requestsAfter(start: () => void) {
  const before = fake.asked.length;
  start();
  for (let waited = 0; waited < 20; waited += 1) await moment();
  return fake.asked.slice(before).map((asked) => asked.path);
}

const tell = (changes: Changes, area: string) => () => {
  for (const listener of changeListeners) listener(changes, area);
};

const ring = (name: string) => () => {
  for (const listener of alarmListeners) listener({ name });
};

function send(message: unknown, url: string) {
  const replies = new Array<unknown>();
  const [listener] = messageListeners;
  assert.ok(listener);
  const waits = listener(message, { id: EXTENSION_ID, url }, (told) =>
    replies.push(told),
  );
  return { waits, replies };
}

const nameOfTheConnection = () => {
  const [name] = [...device.pages.storage.data.keys()].filter((each) =>
    each.startsWith("account-connection/"),
  );
  assert.ok(name);
  return name;
};

function unlock() {
  device.session.data.set("dek", bytesToB64(device.dek));
}

test("the background script asks for a match each five minutes", () => {
  assert.deepEqual(
    alarmsMade.filter(([name]) => name === MATCH_ALARM),
    [[MATCH_ALARM, { periodInMinutes: 5 }]],
  );
});

test("the background script asks for a change of the passwords each ten minutes", () => {
  assert.deepEqual(
    alarmsMade.filter(([name]) => name === CHANGE_ALARM),
    [[CHANGE_ALARM, { periodInMinutes: 10 }]],
  );
});

test("a lock closes the tab of a change at once", async () => {
  device.session.data.set("tabs-of-the-changes", [7]);

  tell({ dek: {} }, "session")();
  await moment();

  assert.deepEqual(tabsClosed, [7]);
  assert.deepEqual(device.session.data.get("tabs-of-the-changes"), []);
});

test("a match that the background script runs takes an entry of the account into the file and sends another, records no use of the vault and leaves no mark of a write", async () => {
  const entry = entryOf("one", "a");
  const own = entryOf("own", "b");
  await other.hold([entry]);
  await other.match();
  await device.hold([own]);
  unlock();
  alarmsMade.length = 0;

  const asked = await requestsAfter(ring(MATCH_ALARM));

  assert.deepEqual(
    asked.map((path) => path.split("?")[0]),
    [
      "/api/entries",
      "/api/entries",
      `/api/entries/${own.id}`,
      "/api/companies",
    ],
  );
  assert.deepEqual(
    identifiersOf(await device.entries()),
    identifiersOf([entry, own]),
  );
  assert.equal(device.session.data.has(MARK_OF_A_WRITE), false);
  assert.equal(device.session.data.has(STATE_OF_THE_MATCH), true);
  assert.deepEqual(alarmsMade, []);
  assert.deepEqual(alarmsCleared.includes(LOCK_ALARM), false);
});

for (const [name, start] of [
  ["an unlock", tell({ dek: { newValue: "a2V5" } }, "session")],
  [
    "a write of the file",
    tell({ [MARK_OF_A_WRITE]: { newValue: 1 } }, "session"),
  ],
  [
    "a change of the connection",
    () => tell({ [nameOfTheConnection()]: { newValue: {} } }, "local")(),
  ],
  [
    "the load of the page of the account",
    () => {
      assert.deepEqual(
        send(
          messageThatStartsAMatch,
          `${addressOfTheExtension}account/account.html` as const,
        ),
        { waits: false, replies: [{ ok: true }] },
      );
    },
  ],
] as const)
  test(`${name} starts a match`, async () => {
    unlock();

    assert.deepEqual(await requestsAfter(start), [
      "/api/entries",
      "/api/companies",
    ]);
  });

for (const [name, start] of [
  ["a lock", tell({ dek: {} }, "session")],
  [
    "a change of the state of the match",
    tell({ [STATE_OF_THE_MATCH]: {} }, "session"),
  ],
  [
    "a mark of a write in the local storage",
    tell({ [MARK_OF_A_WRITE]: {} }, "local"),
  ],
  ["a change of the settings", tell({ settings: { newValue: {} } }, "local")],
  ["another alarm", ring("another")],
  [
    "the message of a web page",
    () => {
      send(messageThatStartsAMatch, "https://mail.example.com/login");
    },
  ],
] as const)
  test(`${name} starts no match`, async () => {
    unlock();

    assert.deepEqual(await requestsAfter(start), []);
  });

test("a company match that the background script runs takes an entry of the company into the file and sends another, and touches no time of the automatic lock", async () => {
  setMember(fake, company, { address: addressOfTheTests, mayManage: true });
  unlock();
  await requestsAfter(ring(MATCH_ALARM));
  await requestsAfter(ring(MATCH_ALARM));
  const given = entryIn(company, "given", "a");
  const own = entryIn(company, "own", "b");
  await other.add(given);
  await other.match();
  await device.add(own);
  alarmsMade.length = 0;
  alarmsCleared.length = 0;

  await requestsAfter(ring(MATCH_ALARM));

  assert.deepEqual(
    [...company.entries.keys()].toSorted(),
    identifiersOf([given, own]),
  );
  assert.equal((await device.entryOf(given.id)).company, company.id);
  assert.equal(device.session.data.has(MARK_OF_A_WRITE), false);
  assert.deepEqual(alarmsMade, []);
  assert.deepEqual(alarmsCleared, []);
});

const everyWayToStartAMatch = () => {
  tell({ dek: { newValue: "a2V5" } }, "session")();
  tell({ [MARK_OF_A_WRITE]: { newValue: 1 } }, "session")();
  tell({ [nameOfTheConnection()]: { newValue: {} } }, "local")();
  ring(MATCH_ALARM)();
};

test("a device of a company whose extension has no server sends no request, stands for no company and keeps its storage and its file as they are, and is connected and sends its new entry with the server again", async () => {
  unlock();
  await requestsAfter(ring(MATCH_ALARM));
  const storage = structuredClone([...device.pages.storage.data]);
  const { vault } = device.holder();
  for (const kept of [
    nameOfTheConnectionOf(vault),
    nameOfTheCompaniesOf(vault),
    ...namesOfEachAgreementOf(vault),
  ])
    assert.ok(device.pages.storage.data.has(kept), kept);
  const added = entryOf("added without a server", "c");
  await device.add(added);
  const file = device.file();
  isWithoutAServer = true;
  requestsOutside.length = 0;

  await requestsAfter(everyWayToStartAMatch);

  assert.deepEqual(requestsOutside, []);
  assert.deepEqual([...device.pages.storage.data], storage);
  assert.deepEqual(device.file(), file);
  const holder = { ...device.holder(), hasAServer: false };
  assert.equal(await connectedDeviceOf(holder), null);
  assert.deepEqual(placesFor(null, await companiesOnThisDevice(holder)), []);

  isWithoutAServer = false;
  await requestsAfter(ring(MATCH_ALARM));

  assert.ok(accountOf(fake).has(added.id));
  assert.notDeepEqual(
    placesFor(null, await companiesOnThisDevice(device.holder())),
    [],
  );
});

test("a restore of an older backup without a server lets the match with the server again take what came since, and deletes nothing", async () => {
  unlock();
  const backup = device.file();
  const own = entryOf("after the backup", "d");
  const ofTheCompany = entryIn(company, "after the backup", "e");
  await other.add(own, ofTheCompany);
  await other.match();
  await requestsAfter(ring(MATCH_ALARM));
  await device.entryOf(ofTheCompany.id);
  isWithoutAServer = true;
  const kept = () =>
    [...device.pages.storage.data].filter(
      ([name]) =>
        !namesOfEachAgreementOf(backup.id).some((each) => each === name),
    );
  const before = structuredClone(kept());

  await forgetTheAgreementsOf(backup.id);
  device.vault = backup;
  await requestsAfter(everyWayToStartAMatch);

  assert.deepEqual([...device.pages.storage.data], before);
  isWithoutAServer = false;
  await requestsAfter(ring(MATCH_ALARM));
  for (const entry of [own, ofTheCompany])
    assert.equal((await device.entryOf(entry.id)).password, entry.password);
  assert.equal(accountOf(fake).get(own.id)?.deleted, false);
  assert.equal(company.entries.get(ofTheCompany.id)?.deleted, false);
});

test("a match of a locked vault asks nothing", async () => {
  device.session.data.delete("dek");

  assert.deepEqual(await requestsAfter(ring(MATCH_ALARM)), []);
});
