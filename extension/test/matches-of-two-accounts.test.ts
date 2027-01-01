import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { beforeEach, test } from "node:test";

import { changeTheConnection, connectionOf } from "chrome-vault/src/connection";
import {
  MARK_OF_A_WRITE,
  STATE_OF_THE_MATCH,
  nameInTheSessionOf,
} from "chrome-vault/src/store";
import {
  addressOfTheTests,
  answeredWith,
} from "chrome-vault/test/account-pages";
import { askingMacOf } from "chrome-vault/test/asking-mac";
import {
  MATCH_ALARM,
  device,
  fake,
  further,
  network,
  requestsAfter,
  ring,
  serverAtThisTime,
  unlock,
} from "chrome-vault/test/background-of-a-device";
import { setMember } from "chrome-vault/test/company-devices";
import { entryIn } from "chrome-vault/test/entries-in-a-company";
import {
  accountOf,
  entryOf,
  identifiersOf,
} from "chrome-vault/test/match-devices";
import { offeredBy, valuesAllowedTo } from "chrome-vault/test/offers-of-a-mac";
import {
  allowedTo,
  keyInTheCopyOf,
  lineOfThePutOfThePermission,
} from "chrome-vault/test/permissions-of-a-mac";
import { keyOf } from "chrome-vault/test/popup-of-a-device";
import {
  FurtherAccountOfADevice,
  addressAtHome,
  takeAnyAddressOn,
} from "chrome-vault/test/two-accounts";

takeAnyAddressOn(fake);
const home = new FurtherAccountOfADevice(device, further, {
  fake,
  address: addressAtHome,
});
await home.hold([]);
await home.connect();
const startAMatch = ring(MATCH_ALARM);

const outcomeIn = (name: string) =>
  JSON.stringify(device.session.data.get(name));

const outcomeOfTheFirst = () => outcomeIn(STATE_OF_THE_MATCH);

const outcomeOf = ({ id }: FurtherAccountOfADevice) =>
  outcomeIn(nameInTheSessionOf(id, STATE_OF_THE_MATCH));

const personOf = (address: string) => fake.personOf(address).id;

const peopleWhoAsked = () =>
  fake.asked
    .filter(({ path }) => path !== "/api/approvals")
    .map(({ headers }) => headers.get("vault-person"));

async function accountAtAnotherServer(address: string) {
  const server = serverAtThisTime({ address });
  takeAnyAddressOn(server);
  network.servers.push(server);
  const account = new FurtherAccountOfADevice(device, further, {
    fake: server,
    address: "another@home.example",
  });
  await account.hold([entryOf("Another", "z")]);
  await account.connect();
  return account;
}

beforeEach(() => {
  unlock();
  fake.asked.length = 0;
});

test("a match brings the entries of each file to the account of that file and to no other, the first account first, and marks no write", async () => {
  const work = entryOf("Work", "a");
  const own = entryOf("Home", "b");
  await device.hold([work]);
  await home.hold([own]);

  await requestsAfter(startAMatch);

  assert.deepEqual([...accountOf(fake).keys()], [work.id]);
  assert.deepEqual([...home.onTheServer().keys()], [own.id]);
  assert.deepEqual(identifiersOf(await device.entries()), [work.id]);
  assert.deepEqual(identifiersOf(await home.entries()), [own.id]);
  assert.equal(device.session.data.has(MARK_OF_A_WRITE), false);
  const people = peopleWhoAsked();
  const startOfTheHome = people.indexOf(personOf(addressAtHome));
  assert.deepEqual(
    [...new Set(people.slice(0, startOfTheHome))],
    [personOf(addressOfTheTests)],
  );
  assert.deepEqual(
    [...new Set(people.slice(startOfTheHome))],
    [personOf(addressAtHome)],
  );
});

test("a match of an account that is in no company takes an entry of the company of another account neither from that company nor from the file of that account", async () => {
  const company = fake.companies.add("보기 회사", randomUUID());
  setMember(fake, company, { address: addressOfTheTests, mayManage: true });
  await requestsAfter(startAMatch);
  await requestsAfter(startAMatch);
  const shared = entryIn(company, "Shared", "a");
  await device.add(shared);

  await requestsAfter(startAMatch);
  await requestsAfter(startAMatch);

  assert.equal(company.entries.get(shared.id)?.deleted, false);
  assert.equal((await device.entryOf(shared.id)).company, company.id);
});

test("an account whose server is away holds the next one back in nothing, and each tells its own outcome", async () => {
  const added = entryOf("Home of a day without the server", "c");
  await home.hold([...(await home.entries()), added]);
  fake.next("GET /api/entries*", answeredWith(503));

  await requestsAfter(startAMatch);

  assert.ok(home.onTheServer().has(added.id));
  assert.match(outcomeOfTheFirst(), /"stopped"/u);
  assert.match(outcomeOf(home), /"ended"/u);
});

test("a further account whose match breaks holds the next one back in nothing", async () => {
  const another = await accountAtAnotherServer("https://vault.home.example");
  const holder = home.holder();
  const kept = await connectionOf(holder);
  await changeTheConnection(
    holder,
    (held) =>
      held && {
        ...held,
        keyPairs: {
          ...held.keyPairs,
          signature: { ...held.keyPairs.signature, privateKey: "AAAA" },
        },
      },
  );

  await requestsAfter(startAMatch);

  assert.equal(peopleWhoAsked().includes(personOf(addressAtHome)), false);
  assert.equal(another.onTheServer().size, 1);
  assert.match(outcomeOfTheFirst(), /"ended"/u);
  await changeTheConnection(holder, () => kept);
  further.takeAway(another.id);
});

for (const [name, state] of [
  ["that ended", { kind: "ended" }],
  ["without a connection", null],
] as const)
  test(`a first account ${name} asks nothing and holds a further one back in nothing`, async () => {
    const added = entryOf(`Home beside one ${name}` as const, "e");
    await home.hold([...(await home.entries()), added]);
    await changeTheConnection(
      device.holder(),
      (held) => held && state && { ...held, state },
    );

    await requestsAfter(startAMatch);

    assert.ok(home.onTheServer().has(added.id));
    assert.deepEqual([...new Set(peopleWhoAsked())], [personOf(addressAtHome)]);
  });

test("a match of a locked vault asks nothing for a further account", async () => {
  device.session.data.delete("dek");

  await requestsAfter(startAMatch);

  assert.deepEqual(peopleWhoAsked(), []);
});

test("a match seals a changed key of a further account for a Mac of that account, at the server of that account", async () => {
  const own = keyOf("private", "old value");
  const account = await accountAtAnotherServer("https://vault.second.example");
  await account.hold([own]);
  await requestsAfter(startAMatch);
  const { fake: server, address } = account.pages;
  const keyOfTheAccount = await account.pages.keyOfTheAccount();
  const mac = await askingMacOf(
    { fake: server, address, keyOfTheAccount },
    "작업실 맥",
  );
  const permission = allowedTo(mac, own.id, keyOfTheAccount);
  await account.hold([{ ...own, password: "new value" }]);
  fake.asked.length = 0;

  await requestsAfter(startAMatch);

  assert.equal(keyInTheCopyOf(mac, permission).password, "new value");
  assert.deepEqual(
    fake.askedOf(lineOfThePutOfThePermission(permission.id)),
    [],
  );
});

test("a key that a computer of a further account offered goes into the file of that account alone, by its server alone", async () => {
  const account = await accountAtAnotherServer("https://vault.third.example");
  const { fake: server, address } = account.pages;
  const mac = await askingMacOf(
    {
      fake: server,
      address,
      keyOfTheAccount: await account.pages.keyOfTheAccount(),
    },
    "작업실 맥",
  );
  const offer = offeredBy(mac);
  const ofTheFirst = identifiersOf(await device.entries());
  fake.asked.length = 0;

  await requestsAfter(startAMatch);

  assert.ok(server.personOf(address).entries.has(offer.id));
  assert.deepEqual(valuesAllowedTo(mac), ["offered value"]);
  assert.deepEqual(identifiersOf(await device.entries()), ofTheFirst);
  assert.deepEqual(
    fake.asked.filter(({ path }) => path.includes(offer.id)),
    [],
  );
});
