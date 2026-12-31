import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import {
  changeTheConnection,
  nameOfTheConnectionOf,
} from "chrome-vault/src/connection";
import type { Connection, OpenVault } from "chrome-vault/src/connection";
import { openedFurtherVault } from "chrome-vault/src/further-vault";
import { z } from "chrome-vault/src/schemas";
import type { Entry } from "chrome-vault/src/vault";
import { pageOfAnAccount } from "chrome-vault/src/way-to-the-account";
import type { AccountOfAPage } from "chrome-vault/src/way-to-the-account";
import {
  DeviceOfTheTests,
  addressOfTheTests,
  answeredWith,
  codeGivenOn,
  keyToKeep,
} from "chrome-vault/test/account-pages";
import {
  MATCH_ALARM,
  device,
  fake,
  further,
  itemOfTheConnection,
  network,
  requestsAfter,
  ring,
  serverAtThisTime,
  unlock,
} from "chrome-vault/test/background-of-a-device";
import { statesOfAConnection } from "chrome-vault/test/connections-of-an-earlier-version";
import {
  buttonsShown,
  field,
  messageAt,
  textsIn,
} from "chrome-vault/test/document-of-the-tests";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";
import { entryOf, identifiersOf } from "chrome-vault/test/match-devices";
import {
  addressOfThePage,
  answerTheQuestion,
  giveTheCodeOf,
  openThePage,
  openThePageAt,
  press,
  send,
  sendTheAddress,
  shown,
} from "chrome-vault/test/page-of-the-account";
import {
  FurtherAccountOfADevice,
  addressAtHome,
  takeAnyAddressOn,
} from "chrome-vault/test/two-accounts";

const connectAnother = "다른 계정 연결하기";
const { address } = fake.settings;
const atHome = serverAtThisTime({ address: "https://vault.home.example" });
network.servers.push(atHome);
for (const server of network.servers) takeAnyAddressOn(server);
const storage = device.pages.storage.data;
const storageAtTheStart = structuredClone([...storage]);

beforeEach(async () => {
  storage.clear();
  for (const [name, item] of storageAtTheStart)
    storage.set(name, structuredClone(item));
  for (const { id } of further.vaults()) further.takeAway(id);
  further.isOfAnEarlierVersion = false;
  further.refusesWrites = false;
  further.asked.length = 0;
  for (const server of network.servers) server.people.delete(addressAtHome);
  await device.hold([]);
  device.session.data.clear();
  unlock();
  network.asked.length = 0;
});

const open = (account: AccountOfAPage) =>
  openThePageAt(pageOfAnAccount(account, addressOfThePage));

const openFor = ({ id }: FurtherAccountOfADevice) =>
  open({ kind: "further", vault: id });

async function accountAt(
  server: ServerOfTheTests,
  addressOfThePerson: string,
  ...entries: Entry[]
) {
  const account = new FurtherAccountOfADevice(device, further, {
    fake: server,
    address: addressOfThePerson,
  });
  await account.hold(entries);
  return account;
}

async function connectedAccountAt(
  server: ServerOfTheTests,
  ...entries: Entry[]
) {
  const account = await accountAt(server, addressAtHome, ...entries);
  const key = await account.connect();
  return { account, key };
}

const giveTheStateTo = (holder: OpenVault, state: Connection["state"] | null) =>
  changeTheConnection(holder, (held) => held && state && { ...held, state });

const sendTheMail = (typed: string) => send("address", typed, "코드 받기");

async function goToTheAddressAt(server: ServerOfTheTests) {
  await open({ kind: "new" });
  await sendTheAddress(server.settings.address);
}

async function goToTheCodeOf(server: ServerOfTheTests) {
  await goToTheAddressAt(server);
  await sendTheMail(addressAtHome);
  await giveTheCodeOf(server, addressAtHome);
}

async function keyOfAnAccountWithADeviceElsewhere() {
  const elsewhere = new DeviceOfTheTests(fake);
  elsewhere.address = addressAtHome;
  const { page, screen } = await codeGivenOn(elsewhere);
  const kept = keyToKeep(screen);
  await page.confirmKept(kept, true);
  return kept.key;
}

const openedFiles = () =>
  Promise.all(
    further.vaults().map((vault) => openedFurtherVault(vault, device.dek)),
  );

async function onlyFile() {
  const [file, ...more] = await openedFiles();
  assert.ok(file);
  assert.deepEqual(more, []);
  return file;
}

const nameShown = () => textsIn("main")[1];

const linksShown = () =>
  [...document.querySelectorAll("a")].map((link) => ({
    name: link.textContent,
    address: link.getAttribute("href") ?? "",
  }));

const namesOfTheLinks = () => linksShown().map(({ name }) => name);

async function pressTheLink(name: string) {
  const link = linksShown().find((each) => each.name === name);
  assert.ok(link, `the page has no link ${name}`);
  await openThePageAt(link.address);
}

const linesTo = (server: ServerOfTheTests) =>
  network.asked.filter((each) => each.startsWith(server.settings.address));

const itemsOf = (vault: string) =>
  [...storage].filter(([name]) => name.includes(vault));

test("the button for another account stands on the page of a connected account alone, beside a first one that is connected and a host that knows further files", async () => {
  const { account } = await connectedAccountAt(fake);
  const pages = {
    "a first account without a connection": async () => {
      await giveTheStateTo(device.holder(), null);
      await openThePage();
    },
    "one that waits": async () => {
      await giveTheStateTo(device.holder(), statesOfAConnection.waits);
      await openThePage();
    },
    "one that ended": async () => {
      await giveTheStateTo(device.holder(), statesOfAConnection.ended);
      await openThePage();
    },
    "one whose host is of an earlier version": async () => {
      further.isOfAnEarlierVersion = true;
      await openThePage();
      further.isOfAnEarlierVersion = false;
    },
    "a connected one": async () => openThePage(),
    "a further one beside it": async () => openFor(account),
    "a further one beside a first that ended": async () => {
      await giveTheStateTo(device.holder(), statesOfAConnection.ended);
      await openFor(account);
    },
  };
  const item = itemOfTheConnection();
  const shownOn = new Array<string>();

  for (const [name, openIt] of Object.entries(pages)) {
    storage.set(nameOfTheConnectionOf(device.holder().vault), item);
    await openIt();
    if (buttonsShown().includes(connectAnother)) shownOn.push(name);
  }

  assert.deepEqual(shownOn, ["a connected one", "a further one beside it"]);
});

test("the button leads to a page that starts with the server of the first account, lists that one and sends nothing", async () => {
  await openThePage();
  network.asked.length = 0;
  await press(connectAnother);

  await openThePageAt(location.href);

  assert.equal(field("server").value, address);
  assert.deepEqual(network.asked, []);
  assert.deepEqual(textsIn("main").slice(-2), [
    "이 금고의 다른 계정",
    addressOfTheTests,
  ]);
});

test("a further account that is connected has one further file without an entry, its page lists its devices, and the first connection and the first file stay as they were", async () => {
  const item = itemOfTheConnection();
  const file = device.file();
  await goToTheCodeOf(atHome);
  const kept = document.getElementById("kept");
  assert.ok(kept instanceof HTMLInputElement);
  kept.checked = true;
  await press("완료");

  const { vault, account, entries } = await onlyFile();
  assert.deepEqual(account, {
    server: atHome.settings.address,
    address: addressAtHome,
  });
  assert.deepEqual(entries, []);
  assert.deepEqual(shown().slice(0, 2), ["연결된 기기", addressAtHome]);
  assert.equal(
    location.href,
    pageOfAnAccount({ kind: "further", vault }, addressOfThePage),
  );
  assert.deepEqual(itemOfTheConnection(), item);
  assert.deepEqual(device.file(), file);
});

test("a person who goes back at the step of the connection key leaves no file and no connection, and one who gives the key has both", async () => {
  const key = await keyOfAnAccountWithADeviceElsewhere();
  const before = structuredClone([...storage]);

  await goToTheCodeOf(fake);

  assert.equal(shown()[0], "연결 키 입력");
  assert.equal(further.writes(), 0);
  assert.deepEqual([...storage], before);

  await send("connection-key", key, "연결");

  const { vault } = await onlyFile();
  assert.ok(storage.has(nameOfTheConnectionOf(vault)));
  assert.equal(shown()[0], "연결된 기기");
});

test("a host that does not write the file leaves the storages as they are, no device is added, and the page says that a problem came up", async () => {
  const before = structuredClone([...storage]);
  further.refusesWrites = true;

  await goToTheCodeOf(fake);

  assert.deepEqual([...storage], before);
  assert.deepEqual(further.vaults(), []);
  assert.equal(fake.personOf(addressAtHome).devices.length, 0);
  assert.equal(shown()[0], "문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요");
});

test("an account that ended is connected again from the list with the file that it had", async () => {
  const entry = entryOf("Home", "a");
  const { account } = await connectedAccountAt(fake, entry);
  await giveTheStateTo(account.holder(), statesOfAConnection.ended);
  await openThePage();
  await pressTheLink(addressAtHome);
  await press("다시 연결");
  await press("코드 받기");
  await giveTheCodeOf(fake, addressAtHome);

  assert.equal(shown()[0], "연결된 기기");
  const { vault, entries } = await onlyFile();
  assert.equal(vault, account.id);
  assert.deepEqual(entries, [entry]);
});

test("a further account without a connection in this profile starts with the server of its file, asks for no address, and is connected with that file", async () => {
  const { account, key } = await connectedAccountAt(atHome);
  storage.delete(nameOfTheConnectionOf(account.id));
  await openThePage();

  await pressTheLink(addressAtHome);

  assert.equal(field("server").value, atHome.settings.address);
  await press("서버 찾기");
  assert.ok(shown().includes(`${addressAtHome}로 코드를 보내요`));
  assert.equal(document.getElementById("field-address"), null);
  await press("코드 받기");
  await giveTheCodeOf(atHome, addressAtHome);
  await send("connection-key", key, "연결");
  assert.equal(shown()[0], "연결된 기기");
  assert.equal((await onlyFile()).vault, account.id);
});

test("a further account that its person connects at another server is named by that server from then on", async () => {
  const account = await accountAt(atHome, addressAtHome, entryOf("Home", "a"));
  await openFor(account);
  await sendTheAddress(address);
  await press("코드 받기");
  await giveTheCodeOf(fake, addressAtHome);

  const file = await onlyFile();
  assert.deepEqual(file.account, { server: address, address: addressAtHome });
  assert.equal(file.entries.length, 1);
});

test("an account whose further file is gone gets its entries from the server into a new file when it is connected again", async () => {
  const entry = entryOf("Home", "a");
  const { account, key } = await connectedAccountAt(fake, entry);
  await requestsAfter(ring(MATCH_ALARM));
  further.takeAway(account.id);

  await openFor(account);
  assert.equal(shown()[0], "문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요");
  await goToTheCodeOf(fake);
  await send("connection-key", key, "연결");
  await requestsAfter(ring(MATCH_ALARM));

  const { vault, entries } = await onlyFile();
  assert.notEqual(vault, account.id);
  assert.deepEqual(identifiersOf(entries), [entry.id]);
});

const accountThatIsThere = "이미 있는 계정이에요. 아래 목록에서 골라 주세요";

test("the address of an account that is there is refused at the field without a request, for a new account and for the first one, whatever its case and the spaces around it", async () => {
  const { account } = await connectedAccountAt(fake);
  await giveTheStateTo(account.holder(), statesOfAConnection.ended);
  for (const typed of [" Name@Company.example ", addressAtHome]) {
    await goToTheAddressAt(fake);
    network.asked.length = 0;
    await sendTheMail(typed);

    assert.equal(messageAt("address"), accountThatIsThere, typed);
    assert.deepEqual(network.asked, [], typed);
  }

  await giveTheStateTo(device.holder(), null);
  await openThePage();
  await sendTheAddress(address);
  network.asked.length = 0;
  await sendTheMail(addressAtHome);

  assert.equal(messageAt("address"), accountThatIsThere);
  assert.deepEqual(network.asked, []);
});

test("an address that a file names is refused at the step when another account has it at the server that was typed", async () => {
  await connectedAccountAt(fake);
  const account = await accountAt(atHome, addressAtHome);
  await openFor(account);
  await sendTheAddress(address);
  network.asked.length = 0;
  await press("코드 받기");

  assert.equal(shown()[0], accountThatIsThere);
  assert.deepEqual(network.asked, []);
});

test("the address of the first account is taken at another server", async () => {
  await goToTheAddressAt(atHome);
  await sendTheMail(addressOfTheTests);

  assert.deepEqual(linesTo(atHome).slice(-1), [
    `${atHome.settings.address}/api/codes`,
  ]);
});

test("the page names its account and leads to the other one, and each page asks the server of its account", async () => {
  await connectedAccountAt(atHome);

  await openThePage();

  assert.equal(nameShown(), addressOfTheTests);
  assert.deepEqual(namesOfTheLinks(), [addressAtHome]);
  assert.ok(linesTo(fake).includes(`${address}/api/devices`));
  assert.deepEqual(linesTo(atHome), []);
  network.asked.length = 0;

  await pressTheLink(addressAtHome);

  assert.equal(nameShown(), addressAtHome);
  assert.deepEqual(namesOfTheLinks(), [addressOfTheTests]);
  assert.ok(linesTo(atHome).includes(`${atHome.settings.address}/api/devices`));
  assert.deepEqual(linesTo(fake), []);
});

test("two accounts with one address are named by their servers too", async () => {
  await accountAt(atHome, addressOfTheTests);
  await accountAt(fake, addressAtHome);

  await openThePage();

  assert.equal(nameShown(), `${addressOfTheTests} (vault.company.example)`);
  assert.deepEqual(namesOfTheLinks().toSorted(), [
    `${addressOfTheTests} (vault.home.example)`,
    addressAtHome,
  ]);
});

test("a device with one account shows no name of it and no list of accounts, and a locked one neither", async () => {
  await openThePage();
  assert.equal(textsIn("main").includes(addressOfTheTests), false);
  assert.deepEqual(linksShown(), []);

  await accountAt(fake, addressAtHome);
  device.session.data.delete("dek");
  await openThePage();
  assert.deepEqual(shown(), [
    "회사 계정",
    "금고가 잠겨 있어요. 금고를 연 뒤에 이 페이지를 다시 열어 주세요",
    "금고 설정",
  ]);
});

test("each page tells what the match of its own account reached", async () => {
  const { account } = await connectedAccountAt(fake, entryOf("Home", "a"));
  fake.next("GET /api/entries*", answeredWith(503));
  await requestsAfter(ring(MATCH_ALARM));

  await openThePage();
  const ofTheFirst = textsIn("#entries");
  await openFor(account);

  assert.deepEqual(ofTheFirst.slice(1), [
    "항목을 계정과 맞추지 못했어요. 잠시 뒤에 다시 맞춰요",
  ]);
  assert.deepEqual(textsIn("#entries").slice(1), [
    "항목 1개를 계정에 보관하고 있어요",
  ]);
});

const deviceIn = (held: Connection | null) =>
  z.object({ device: z.string() }).parse(held?.state).device;

test("the end of this device on the page of one account changes nothing of the other one, and leaves the file of its own with its entries", async () => {
  for (const isOfTheFirst of [false, true]) {
    const { account } = await connectedAccountAt(fake, entryOf("Home", "b"));
    await device.hold([entryOf("Work", "a")]);
    await requestsAfter(ring(MATCH_ALARM));
    const first = device.holder().vault;
    const [other, own] = isOfTheFirst
      ? [account.id, first]
      : [first, account.id];
    const kept = structuredClone(itemsOf(other));
    const files = structuredClone([device.file(), account.fileOnTheHost()]);
    const { pages } = isOfTheFirst ? account : device;
    const deviceOfTheOther = deviceIn(await pages.connection());

    await (isOfTheFirst ? openThePage() : openFor(account));
    await press("연결 끊기");
    await answerTheQuestion("confirm");

    assert.equal(storage.has(nameOfTheConnectionOf(own)), false);
    assert.deepEqual(itemsOf(other), kept);
    assert.deepEqual([device.file(), account.fileOnTheHost()], files);
    assert.equal(
      fake
        .personOf(pages.address)
        .devices.find(({ id }) => id === deviceOfTheOther)?.endedAt,
      null,
    );
    further.takeAway(account.id);
    fake.people.delete(addressAtHome);
  }
});
