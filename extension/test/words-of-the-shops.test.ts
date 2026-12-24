import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import { periodOfTheChange } from "chrome-vault/src/entry-screens";
import { recipesOfADevice } from "chrome-vault/src/recipes";
import { z } from "chrome-vault/src/schemas";
import { keepASealedItem } from "chrome-vault/src/sealed-items";
import type { Entry } from "chrome-vault/src/vault";
import {
  forgetTheWordsOfTheShops,
  keepTheWordsOfTheShops,
  nameOfTheWordsOfTheShopsOf,
  wordsOfTheShopsOn,
} from "chrome-vault/src/words-of-the-shops";
import {
  answeredWith,
  codeGivenOn,
  codeStep,
  endEachDeviceOn,
  keyToKeep,
  linesOf,
  listOfDevices,
  lost,
  addressOfTheTests,
  addressStep,
  withTheMailedCode,
} from "chrome-vault/test/account-pages";
import {
  loginThatIsDue,
  oneDeviceWith,
} from "chrome-vault/test/changing-devices";
import {
  secondAddressOfTheTests,
  serverOfTheTests,
} from "chrome-vault/test/fake-server";
import type { Plan } from "chrome-vault/test/fake-server";
import {
  firstDevice,
  openedByNodeUnderTheKeyOfTheFile,
} from "chrome-vault/test/match-devices";
import type { MatchingDevice } from "chrome-vault/test/match-devices";
import {
  builtRecipesOfTheTests,
  shopsOfTheTests,
} from "chrome-vault/test/recipes-of-the-tests";
import { plain } from "code-checks/values/kind";

const request = "GET /api/words-of-the-shops";
const longestWord = "a".repeat(200);

const thousandWords = Array.from({ length: 1_000 }, (_, at) => String(at));
const oneWordTooMany = [...thousandWords, "1000"];

const nameOfTheList = (device: MatchingDevice) =>
  nameOfTheWordsOfTheShopsOf(device.holder().vault);

const placeOfTheList = (device: MatchingDevice) => ({
  name: nameOfTheList(device),
  boundTo: `chrome-vault/words-of-the-shops/v1/${device.holder().vault}`,
});

const storedListOf = (device: MatchingDevice) =>
  device.pages.storage.data.get(nameOfTheList(device));

const listOn = (device: MatchingDevice) => wordsOfTheShopsOn(device.holder());

const choiceOn = async (device: MatchingDevice, fields: Partial<Entry> = {}) =>
  periodOfTheChange(
    loginThatIsDue(fields),
    recipesOfADevice(await listOn(device), builtRecipesOfTheTests),
  );

const stateOf = async (device: MatchingDevice) =>
  (await device.pages.held()).state.kind;

test("a device that became connected asks once with its signature after its match, and shows the choice from then on", async () => {
  const fake = serverOfTheTests();
  fake.giveTheWords(shopsOfTheTests);
  const { device } = await firstDevice(fake, [loginThatIsDue()]);
  assert.equal(await choiceOn(device), null);

  const asked = await device.asksIn(() => device.match());

  const lines = linesOf(asked);
  assert.equal(lines.at(-1), request);
  assert.equal(lines.filter((line) => line === request).length, 1);
  assert.ok(asked.at(-1)?.headers.has("vault-signature"));
  assert.deepEqual(await listOn(device), shopsOfTheTests);
  assert.equal(await choiceOn(device), 30);
});

test("a match that stopped, or whose connection a company request ended, is followed by no request for the words", async () => {
  for (const [line, status] of [
    ["GET /api/entries", 503],
    ["GET /api/companies", 401],
  ] as const) {
    const { device, fake } = await oneDeviceWith();
    fake.next(
      line,
      answeredWith(status, { time: Math.floor(plain(fake.now()) / 1000) }),
    );

    const asked = linesOf(await device.asksIn(() => device.match()));

    assert.equal(asked.includes(request), false);
  }
});

test("another list takes the place of the one before", async () => {
  const { device, fake } = await oneDeviceWith();
  fake.giveTheWords(["othermall"]);

  await device.match();

  assert.equal(await choiceOn(device, { username: "othermall" }), null);
  assert.equal(await choiceOn(device, { username: "smplst" }), 30);
});

test("the longest list and the longest word fit, and so does a list without a word", async () => {
  for (const words of [thousandWords, [longestWord], []]) {
    const { device, fake } = await oneDeviceWith();
    fake.giveTheWords(words);

    await device.match();

    assert.deepEqual(await listOn(device), words);
  }
});

for (const [name, plan] of Object.entries({
  "503": answeredWith(503),
  "404": answeredWith(404),
  "200 without words": answeredWith(200, {}),
  "an empty text": answeredWith(200, { words: [""] }),
  "a text with a space before it": answeredWith(200, { words: [" smplst"] }),
  "a text with a space after it": answeredWith(200, { words: ["smplst "] }),
  "a text of 201 characters": answeredWith(200, {
    words: [`${longestWord}a`],
  }),
  "a number": answeredWith(200, { words: [1] }),
  "1,001 words": answeredWith(200, { words: oneWordTooMany }),
  "no answer": lost,
} satisfies Record<string, Plan>))
  test(`a request for the words that gets ${name} leaves the list and the end of the match, and no change begins`, async () => {
    const { changes, device, fake, site } =
      await oneDeviceWith(loginThatIsDue());
    fake.next(request, plan);

    await changes.alarm();

    assert.deepEqual(site.asked, []);
    assert.ok(
      JSON.stringify(device.outcome()).includes('"kind":"ended"'),
      "the match went to its end",
    );
    assert.deepEqual(await listOn(device), shopsOfTheTests);
    assert.equal(await choiceOn(device), 30);
    assert.equal(await choiceOn(device, { username: "smplst" }), null);
  });

test("a request for the words that is answered 401 with the time of the device ends the connection, and no change begins", async () => {
  const { changes, device, fake, site } = await oneDeviceWith(loginThatIsDue());
  fake.next(
    request,
    answeredWith(401, { time: Math.floor(plain(fake.now()) / 1000) }),
  );

  await changes.alarm();

  assert.equal(await stateOf(device), "ended");
  assert.deepEqual(site.asked, []);
});

test("an answer that comes after the connection ended writes no list", async () => {
  const fake = serverOfTheTests();
  const { device } = await firstDevice(fake);
  const held = device.pages.holdAt(request);
  const match = device.match();
  await held.arrived;
  await device.pages.storage.remove(
    `account-connection/${device.holder().vault}`,
  );

  held.release();
  await match;

  assert.equal(storedListOf(device), undefined);
});

test("a list in clear, one with a changed byte and the list of another vault count as none", async () => {
  const { device } = await oneDeviceWith();
  const { device: other } = await oneDeviceWith();
  const { box } = z
    .object({ box: z.object({ iv: z.string(), ct: z.string() }) })
    .parse(storedListOf(device));
  const sealed = Buffer.from(box.ct, "base64");
  sealed.writeUInt8(sealed.readUInt8(0) ^ 1, 0);

  for (const written of [
    [],
    { words: [] },
    { box: { ...box, ct: sealed.toString("base64") } },
    storedListOf(other),
  ]) {
    device.pages.storage.data.set(nameOfTheList(device), written);

    assert.equal(await choiceOn(device), null);
  }
});

test("a stored list opens under the key of the file with the identifier of its own vault alone", async () => {
  const { device } = await oneDeviceWith();
  const { boundTo } = placeOfTheList(device);
  const opened = (bound: string) =>
    openedByNodeUnderTheKeyOfTheFile(device, storedListOf(device), bound);

  assert.deepEqual(JSON.parse(opened(boundTo)), shopsOfTheTests);
  assert.throws(() =>
    opened(boundTo.replace(device.holder().vault, randomUUID())),
  );
});

test("a stored list that opens and holds a number or 1,001 words counts as none", async () => {
  const { device } = await oneDeviceWith();

  for (const held of [[1], oneWordTooMany]) {
    await keepASealedItem(
      device.holder(),
      placeOfTheList(device),
      JSON.stringify(held),
    );

    assert.equal(await listOn(device), null);
  }
});

test("a match whose answer is the list that is kept leaves its ciphertext as it is", async () => {
  const { device } = await oneDeviceWith();
  const before = storedListOf(device);

  await device.match();

  assert.deepEqual(storedListOf(device), before);
});

test("each vault of a device has a list of its own, after a restore of another vault and of the first one again", async () => {
  const { device, fake } = await oneDeviceWith();
  const first = device.file();
  device.restore({ ...first, id: randomUUID() });
  await device.hold([]);
  fake.giveTheWords(["othermall"]);
  device.pages.address = "other@company.example";
  const { page, screen } = await codeGivenOn(device.pages);
  listOfDevices(await page.confirmKept(keyToKeep(screen), true));
  await device.match();
  const listOfTheSecond = await listOn(device);

  device.restore(first);

  assert.deepEqual(listOfTheSecond, ["othermall"]);
  assert.deepEqual(await listOn(device), shopsOfTheTests);
});

test("a device that its person connects to the server of another company holds no list when that server gives none, and begins no change", async () => {
  const { changes, device, fake, site } = await oneDeviceWith(loginThatIsDue());
  endEachDeviceOn(fake, addressOfTheTests);
  await device.match();
  assert.equal(await stateOf(device), "ended");
  fake.addresses.push(secondAddressOfTheTests);
  fake.giveTheWords(null);
  const another = {
    ...fake.settings,
    address: secondAddressOfTheTests,
    name: "다른 회사",
  };

  const page = device.pages.page();
  await page.reconnect();
  await page.changeTheServer();
  const code = codeStep(
    await page.askForACode(addressStep(await page.takeTheServer(another)), ""),
  );
  listOfDevices(await withTheMailedCode(device.pages, page, code));
  for (const { vault } of device.pages.wordsForgottenOf)
    await device.pages.storage.remove(nameOfTheWordsOfTheShopsOf(vault));
  await changes.alarm();

  assert.equal((await device.pages.held()).server?.address, another.address);
  assert.equal(await stateOf(device), "connected");
  assert.equal(storedListOf(device), undefined);
  assert.deepEqual(site.asked, []);
});

async function endedByItsPerson(device: MatchingDevice) {
  const page = device.pages.page();
  const list = listOfDevices(await page.load());
  const row = list.rows.find(({ isThisDevice }) => isThisDevice);
  assert.ok(row);
  await page.endADevice(list, row);
}

test("a device that its person ends holds no list", async () => {
  const { device } = await oneDeviceWith();

  await endedByItsPerson(device);

  assert.equal(await device.pages.connection(), null);
  assert.equal(storedListOf(device), undefined);
});

test("the words of one vault are forgotten in the local storage of the browser, and those of another stay", async () => {
  const { device } = await oneDeviceWith();
  const { storage } = device.pages;
  const another = { ...device.holder(), vault: "another" };
  await keepTheWordsOfTheShops(another, shopsOfTheTests);
  Object.assign(globalThis, { chrome: { storage: { local: storage } } });

  await forgetTheWordsOfTheShops(device.holder().vault);

  assert.equal(storedListOf(device), undefined);
  assert.deepEqual(await wordsOfTheShopsOn(another), shopsOfTheTests);
});
