import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import {
  connectedDeviceOf,
  giveAServerToTheConnection,
  nameOfTheConnectionOf,
} from "chrome-vault/src/connection";
import {
  companiesOnThisDevice,
  placesFor,
} from "chrome-vault/src/places-of-an-entry";
import { serverOfAConnection } from "chrome-vault/src/server-settings";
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
import {
  CHANGE_ALARM,
  KEY_CHANGE_ALARM,
  MATCH_ALARM,
  addressOfTheExtension,
  alarmsCleared,
  alarmsMade,
  build,
  device,
  everyWayToStartAMatch,
  fake,
  moment,
  nameOfTheConnection,
  network,
  other,
  requestsAfter,
  ring,
  send,
  tabsClosed,
  tell,
  tellOfAnUnlock,
  unlock,
} from "chrome-vault/test/background-of-a-device";
import { setMember } from "chrome-vault/test/company-devices";
import { takeTheServerOutOfTheConnection } from "chrome-vault/test/connections-of-an-earlier-version";
import { entryIn } from "chrome-vault/test/entries-in-a-company";
import {
  accountOf,
  entryOf,
  identifiersOf,
} from "chrome-vault/test/match-devices";
import { offeredBy, valuesAllowedTo } from "chrome-vault/test/offers-of-a-mac";
import { macBeside } from "chrome-vault/test/popup-of-a-device";

const company = fake.companies.add("보기 회사", randomUUID());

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

test("the background script asks for a change of the keys each ten minutes", () => {
  assert.deepEqual(
    alarmsMade.filter(([name]) => name === KEY_CHANGE_ALARM),
    [[KEY_CHANGE_ALARM, { periodInMinutes: 10 }]],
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
      "/api/offered-keys",
      "/api/words-of-the-shops",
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
  ["an unlock", tellOfAnUnlock],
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

    const asked = await requestsAfter(start);

    assert.deepEqual(
      asked.filter((path) => path !== "/api/approvals"),
      [
        "/api/entries",
        "/api/companies",
        "/api/offered-keys",
        "/api/words-of-the-shops",
      ],
    );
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

const pathsOfAMemberOfACompany =
  /^\/api\/(?:(?:entries|companies)(?:[/?].*)?|devices|offered-keys|words-of-the-shops)$/u;

test("a company match that the background script runs takes an entry of the company into the file and sends another, asks for the entries, the companies, the devices, the offered keys and the words alone, and touches no time of the automatic lock", async () => {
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

  const asked = await requestsAfter(ring(MATCH_ALARM));

  assert.equal(asked.at(-1), "/api/words-of-the-shops");
  for (const path of asked) assert.match(path, pathsOfAMemberOfACompany);
  assert.deepEqual(
    [...company.entries.keys()].toSorted(),
    identifiersOf([given, own]),
  );
  assert.equal((await device.entryOf(given.id)).company, company.id);
  assert.equal(device.session.data.has(MARK_OF_A_WRITE), false);
  assert.deepEqual(alarmsMade, []);
  assert.deepEqual(alarmsCleared, []);
});

test("the background script takes an offered key into the vault and allows it to its computer with the requests of a match and of the keys alone", async () => {
  unlock();
  await requestsAfter(ring(MATCH_ALARM));
  const mac = await macBeside(device);
  const { id } = offeredBy(mac);

  const asked = await requestsAfter(ring(MATCH_ALARM));

  assert.deepEqual(
    asked.filter((path) => !pathsOfAMemberOfACompany.test(path)).toSorted(),
    [
      "/api/asking-devices",
      "/api/asking-devices",
      "/api/key-confirmation",
      `/api/allowed-keys/${id}`,
      "/api/allowed-keys",
      `/api/offered-keys/${id}`,
    ].toSorted(),
  );
  assert.deepEqual(valuesAllowedTo(mac), ["offered value"]);
  assert.equal(device.session.data.has(MARK_OF_A_WRITE), false);
});

const eachWayToGiveTheServerAgain = {
  "that the page writes": async () => {
    await giveAServerToTheConnection(
      device.holder(),
      serverOfAConnection.parse(fake.settings),
    );
  },
  "at the address of a later build": async () => {
    build.address = fake.settings.address;
  },
};

for (const [way, giveTheServerAgain] of Object.entries(
  eachWayToGiveTheServerAgain,
))
  test(`a connection of an earlier version in a company, in a build without an address, sends no request, stands for no company and keeps its storage and its file as they are, and sends its new entry with the server ${way}`, async () => {
    build.address = null;
    unlock();
    await requestsAfter(ring(MATCH_ALARM));
    await takeTheServerOutOfTheConnection(device.holder());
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
    network.asked.length = 0;

    await requestsAfter(everyWayToStartAMatch);

    assert.deepEqual(network.asked, []);
    assert.deepEqual([...device.pages.storage.data], storage);
    assert.deepEqual(device.file(), file);
    const holder = device.holder();
    assert.equal(await connectedDeviceOf(holder), null);
    assert.deepEqual(placesFor(null, await companiesOnThisDevice(holder)), []);

    await giveTheServerAgain();
    await requestsAfter(ring(MATCH_ALARM));

    assert.ok(accountOf(fake).has(added.id));
    assert.notDeepEqual(
      placesFor(null, await companiesOnThisDevice(holder)),
      [],
    );
  });

test("a restore of an older backup under a connection without a server takes the agreements alone away, and the match with the server again takes what came since and deletes nothing", async () => {
  build.address = null;
  unlock();
  const backup = device.file();
  const own = entryOf("after the backup", "d");
  const ofTheCompany = entryIn(company, "after the backup", "e");
  await other.add(own, ofTheCompany);
  await other.match();
  await requestsAfter(ring(MATCH_ALARM));
  await device.entryOf(ofTheCompany.id);
  await takeTheServerOutOfTheConnection(device.holder());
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
  build.address = fake.settings.address;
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
