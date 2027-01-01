import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import { version } from "chrome-vault/src/kinds-of-numbers";
import type { Entry } from "chrome-vault/src/vault";
import {
  addressOfTheTests,
  answeredWith,
  linesOf,
  lost,
} from "chrome-vault/test/account-pages";
import type { AskingMac } from "chrome-vault/test/asking-mac";
import {
  addresses,
  companyWithItsPeople,
  firstDeviceAt,
  setMember,
  sharedCompany,
} from "chrome-vault/test/company-devices";
import {
  entryIn,
  saveInThePopupOf,
} from "chrome-vault/test/entries-in-a-company";
import { standingOffersOf } from "chrome-vault/test/fake-offered-keys";
import type { OfferOfTheFake } from "chrome-vault/test/fake-offered-keys";
import type { Plan } from "chrome-vault/test/fake-server";
import {
  entryOf,
  identifiersOf,
  keptOnTheAccount,
  lasting,
  lineOfThePutOf,
} from "chrome-vault/test/match-devices";
import {
  heldAsOffered,
  leavesTheOffer,
  lineOfTheEndOfTheOffer,
  lineOfTheOffers,
  macWithAnOffer,
  matchToTheEnd,
  offeredAs,
  offeredBy,
  offeredKey,
  permissionsOfTheMac,
  placeOfAnOffer,
  sealedOfferBy,
  valuesAllowedTo,
} from "chrome-vault/test/offers-of-a-mac";
import {
  allowedTo,
  lineOfThePermissions,
  lineOfThePutOfThePermission,
} from "chrome-vault/test/permissions-of-a-mac";
import {
  keyOf,
  lineOfTheMacs,
  lineOfTheSettings,
  macBeside,
} from "chrome-vault/test/popup-of-a-device";

const listOfTheEntries = "GET /api/entries";
const wordsOfTheShops = "GET /api/words-of-the-shops";

const offersLeftWith = (mac: AskingMac) =>
  standingOffersOf(mac.person()).map(({ id }) => id);

const titlesAndValues = (entries: Entry[]) =>
  entries.map(({ title, password }) => [title, password]);

const offeredValue = {
  name: "database",
  environment: "production",
  scheme: "variable",
  url: "",
  password: "first line\nsecond line",
};

const theOfferedKey = [offeredKey.name, offeredKey.password];

test("a vault without a key and without an offer asks for the offers once, after the companies", async () => {
  const { one, mac } = await macWithAnOffer();
  mac.person().offers.length = 0;

  const lines = linesOf(await one.asksIn(() => one.match()));

  assert.deepEqual(lines, [
    listOfTheEntries,
    "GET /api/companies",
    lineOfTheOffers,
    wordsOfTheShops,
  ]);
});

test("the offers are asked for after the permissions", async () => {
  const second = keyOf("second", "value");
  const { one, mac } = await macWithAnOffer([second]);
  allowedTo(mac, second.id, await one.pages.keyOfTheAccount());

  const lines = linesOf(await one.asksIn(() => one.match()));

  assert.ok(lines.indexOf(lineOfThePermissions) >= 0);
  assert.ok(
    lines.indexOf(lineOfThePermissions) < lines.indexOf(lineOfTheOffers),
  );
});

test("a key that a computer offered stands in the file and in the account with what was offered, is allowed to that computer, and its offer ends", async () => {
  const { fake, one, mac, offer } = await macWithAnOffer();

  await matchToTheEnd(one);

  const time = offer.offeredAt.toISOString();
  assert.deepEqual(await one.entries(), [
    {
      id: offer.id,
      kind: "key",
      title: "first",
      url: "https://api.example.com/v1",
      scheme: "bearer",
      password: "offered value",
      createdAt: time,
      updatedAt: time,
    },
  ]);
  assert.deepEqual(lasting(fake), [offer.id]);
  assert.deepEqual(
    permissionsOfTheMac(mac).map(({ id, entry }) => [id, entry]),
    [[offer.id, offer.id]],
  );
  assert.deepEqual(valuesAllowedTo(mac), ["offered value"]);
  assert.deepEqual(offersLeftWith(mac), []);
});

test("the environment and the user name of an offer are taken, and a level, a type, a confirmation and an unknown field are passed over", async () => {
  const { one, offer } = await macWithAnOffer([], {
    name: "store-2",
    environment: "production",
    scheme: "sigv4",
    username: "name of an access key",
    level: "maker",
    type: "customer-data",
    confirmation: "important",
    further: "text",
  });

  await matchToTheEnd(one);

  const time = offer.offeredAt.toISOString();
  assert.deepEqual(await one.entryOf(offer.id), {
    id: offer.id,
    kind: "key",
    title: "store-2",
    environment: "production",
    url: "https://api.example.com/v1",
    scheme: "sigv4",
    username: "name of an access key",
    password: "offered value",
    createdAt: time,
    updatedAt: time,
  });
});

test("an offer of each further scheme and one with a name of 64 letters are taken", async () => {
  const { one, mac, offer } = await macWithAnOffer([], {
    name: "a".repeat(64),
    scheme: "x-api-key",
  });
  const second = offeredBy(mac, { scheme: "apikey-and-bearer" });

  await matchToTheEnd(one);

  assert.deepEqual(
    identifiersOf(await one.entries()),
    [offer.id, second.id].toSorted(),
  );
});

test("an offered value of two lines stands in the vault, and the computer that offered it opens it", async () => {
  const { one, mac, offer } = await macWithAnOffer([], offeredValue);

  await matchToTheEnd(one);

  const time = offer.offeredAt.toISOString();
  assert.deepEqual(await one.entryOf(offer.id), {
    id: offer.id,
    kind: "key",
    title: "database",
    environment: "production",
    url: "",
    scheme: "variable",
    password: "first line\nsecond line",
    createdAt: time,
    updatedAt: time,
  });
  assert.deepEqual(valuesAllowedTo(mac), ["first line\nsecond line"]);
  assert.deepEqual(offersLeftWith(mac), []);
});

test("the same value from a second computer is allowed to it, and another value under that name waits", async () => {
  for (const [given, allowed, isLeft] of [
    [offeredValue, ["first line\nsecond line"], false],
    [{ ...offeredValue, password: "another" }, [], true],
  ] as const) {
    const { one, offer } = await macWithAnOffer([], offeredValue);
    await matchToTheEnd(one);
    const second = await macBeside(one);
    const offered = offeredBy(second, given);

    await matchToTheEnd(one);

    assert.deepEqual(identifiersOf(await one.entries()), [offer.id]);
    assert.deepEqual(valuesAllowedTo(second), allowed);
    assert.deepEqual(offersLeftWith(second), isLeft ? [offered.id] : []);
  }
});

test("an offer of a value that the person made important ends without a permission, and one waits beside an entry of its name that is no value", async () => {
  for (const [changed, isLeft] of [
    [{ confirmation: "important" }, false],
    [{ url: "https://db.example.com/" }, true],
  ] satisfies [Partial<Entry>, boolean][]) {
    const { name, ...fields } = offeredValue;
    const held = {
      ...entryOf(name, offeredValue.password),
      ...fields,
      username: "",
      kind: "key",
      scheme: "variable",
      ...changed,
    } satisfies Entry;
    const { one, mac } = await macWithAnOffer([held], offeredValue);

    await matchToTheEnd(one);

    assert.deepEqual(permissionsOfTheMac(mac), []);
    assert.equal(offersLeftWith(mac).length > 0, isLeft);
    assert.deepEqual(await one.entries(), [held]);
  }
});

const withoutEachField = Object.keys(offeredKey).map((name) => [
  `without the field ${name}`,
  JSON.stringify({ ...offeredKey, [name]: undefined }),
]);

const withANumberInEachField = Object.keys(offeredKey).map((name) => [
  `with a number as ${name}`,
  JSON.stringify({ ...offeredKey, [name]: 1 }),
]);

const withAnotherField = Object.entries({
  "with an empty name": { name: "" },
  "with capital letters and a space in the name": { name: "First Key" },
  "with a name of 65 letters": { name: "a".repeat(65) },
  "with a space in the environment": { environment: "Pro duction" },
  "of a scheme that no key has": { scheme: "basic" },
  "of a value with an address": { scheme: "variable" },
  "of a value with a user name": {
    scheme: "variable",
    url: "",
    username: "name",
  },
  "of a value with an empty user name": {
    scheme: "variable",
    url: "",
    username: "",
  },
  "of a value with null as its address": { scheme: "variable", url: null },
  "of a key of a service without an address": { url: "" },
  "with an address without TLS": { url: "http://api.example.com" },
  "with an empty value": { password: "" },
}).map(([name, changed]) => [
  name,
  JSON.stringify({ ...offeredKey, ...changed }),
]);

test("an offer whose plaintext does not have the form is left, and the one after it is taken", async () => {
  for (const [name = "", plaintext = ""] of [
    ["that is no JSON", "first"],
    ["that is a list", "[]"],
    ...withoutEachField,
    ...withANumberInEachField,
    ...withAnotherField,
  ]) {
    const { one, mac } = await macWithAnOffer();
    mac.person().offers.length = 0;
    const left = offeredAs(mac, plaintext);
    const taken = offeredBy(mac, { name: "second" });

    await matchToTheEnd(one);

    assert.deepEqual(identifiersOf(await one.entries()), [taken.id], name);
    assert.deepEqual(offersLeftWith(mac), [left.id], name);
  }
});

test("an offer that was sealed for another place, under another key or in another layout is left", async () => {
  const { one, mac, offer } = await macWithAnOffer();
  const other = await macBeside(one);
  const place = placeOfAnOffer(mac, offer.id);
  const plaintext = JSON.stringify(offeredKey);
  const layout = Buffer.from(sealedOfferBy(mac, place, plaintext), "base64url");
  layout[0] = 2;
  for (const [name, sealedKey] of Object.entries({
    "another person": sealedOfferBy(
      mac,
      { ...place, person: randomUUID() },
      plaintext,
    ),
    "another asking device": sealedOfferBy(
      mac,
      { ...place, askingDevice: other.id },
      plaintext,
    ),
    "another id": sealedOfferBy(mac, { ...place, id: randomUUID() }, plaintext),
    "another first line": sealedOfferBy(
      mac,
      { ...place, name: "pleand-vault/allowed-key/v1" },
      plaintext,
    ),
    "the key of another asking device": sealedOfferBy(other, place, plaintext),
    "another first byte": layout.toString("base64url"),
  })) {
    Object.assign(offer, { sealedKey });

    await leavesTheOffer(one, name);
  }
});

test("an offer of an asking device that no device of the account sealed, that ended or that the server does not list is left", async () => {
  const { fake, one, mac } = await macWithAnOffer();
  for (const [name, devices] of Object.entries({
    "with a seal of another account": [{ ...mac.row, seal: "AQ" }],
    "that ended": [{ ...mac.row, endedAt: new Date() }],
    "that is not listed": [],
  })) {
    fake.next(lineOfTheMacs, answeredWith(200, { devices }));

    await leavesTheOffer(one, name);
  }
});

test("an entry that another program added while the device wrote the offer stays", async () => {
  const { one, offer } = await macWithAnOffer();
  const login = entryOf("login", "value");
  const { write } = one.pages.disk;
  let isAdded = false;
  one.pages.disk.write = async (...written) => {
    if (!isAdded) await one.add(login);
    isAdded = true;
    return write(...written);
  };

  await one.match();

  assert.deepEqual(
    identifiersOf(await one.entries()),
    identifiersOf([login, await one.entryOf(offer.id)]),
  );
});

test("an offer whose name and environment another key of the vault has is left, whoever holds that key", async () => {
  const another = { password: "another value" };
  for (const [name, held] of Object.entries({
    "a key of the person with another value": [heldAsOffered(another)],
    "a key that waits for its place in a company": [
      heldAsOffered({ movedTo: randomUUID() }),
    ],
    "a maker of keys": [heldAsOffered({ ...another, level: "maker" })],
    "a key that no command can use": [heldAsOffered({ url: "" })],
    "two keys, one of them the offered one": [
      heldAsOffered(),
      heldAsOffered(another),
    ],
  })) {
    const { one } = await macWithAnOffer();
    await one.hold(held);
    await one.match();

    await leavesTheOffer(one, name);
  }
});

test("a login of the name and a key of the name in another environment hold no offer back", async () => {
  const { fake, one, offer } = await macWithAnOffer([
    entryOf("first", "value"),
    heldAsOffered({ environment: "staging" }),
  ]);

  await matchToTheEnd(one);

  assert.ok(lasting(fake).includes(offer.id));
});

test("an offer is taken once its name became free", async () => {
  const held = heldAsOffered({ password: "another value" });
  const { fake, one, offer } = await macWithAnOffer([held]);
  await leavesTheOffer(one);
  await one.takeOut(held.id);

  await matchToTheEnd(one);

  assert.deepEqual(lasting(fake), [offer.id]);
});

test("of two offers of one name the first is taken and the other stands", async () => {
  const { one, mac } = await macWithAnOffer();
  const other = await macBeside(one);
  const second = offeredBy(other, { password: "another value" });

  await matchToTheEnd(one);

  assert.deepEqual(titlesAndValues(await one.entries()), [theOfferedKey]);
  assert.deepEqual(offersLeftWith(mac), [second.id]);
});

test("a change of the value after the offer ended reaches the computer that offered the key", async () => {
  const { one, two, mac, offer } = await macWithAnOffer();
  await matchToTheEnd(one, two);
  await two.change(offer.id, { password: "new value" });

  await two.match();

  assert.deepEqual(valuesAllowedTo(mac), ["new value"]);
});

test("a change of the value before the permission reaches the computer that offered the key", async () => {
  const { fake, one, two, mac, offer } = await macWithAnOffer();
  fake.next(lineOfThePutOfThePermission(offer.id), lost);
  await one.match();
  await one.match();
  assert.deepEqual(valuesAllowedTo(mac), []);
  two.pages.beforeARequest = async ({ url }) => {
    if (url.endsWith("/api/offered-keys")) throw new TypeError("fetch failed");
  };
  await two.match();
  await two.change(offer.id, { password: "new value" });
  two.pages.beforeARequest = async () => undefined;

  await two.match();

  assert.deepEqual(valuesAllowedTo(mac), ["new value"]);
  assert.deepEqual(offersLeftWith(mac), []);
});

for (const [name, isEnded] of [
  ["stands", false],
  ["was ended by the person", true],
] as const)
  test(`an offer whose end got no answer ends at the next match, where its permission ${name}`, async () => {
    const { fake, one, mac, offer } = await macWithAnOffer();
    fake.next(lineOfTheEndOfTheOffer(offer.id), { ...lost, acting: false });
    await one.match();
    await one.match();
    assert.deepEqual(offersLeftWith(mac), [offer.id]);
    for (const permission of permissionsOfTheMac(mac))
      permission.hasEnded = isEnded;

    await one.match();

    assert.deepEqual(offersLeftWith(mac), []);
    assert.deepEqual(titlesAndValues(await one.entries()), [theOfferedKey]);
    assert.deepEqual(valuesAllowedTo(mac), isEnded ? [] : ["offered value"]);
  });

for (const [name, plan] of Object.entries({
  "409 for another version": answeredWith(409, {
    reason: "another-version",
    version: version.of(2),
  }),
  "404": answeredWith(404, { reason: "not-found" }),
  "503": answeredWith(503),
}))
  test(`a permission that is answered ${name} leaves the offer for the next match`, async () => {
    const { fake, one, mac, offer } = await macWithAnOffer();
    fake.next(lineOfThePutOfThePermission(offer.id), plan);
    await one.match();
    await one.match();
    assert.deepEqual(offersLeftWith(mac), [offer.id]);

    await one.match();

    assert.deepEqual(valuesAllowedTo(mac), ["offered value"]);
    assert.deepEqual(offersLeftWith(mac), []);
  });

test("an entry of an offer that the account did not take is allowed to no computer and is not written twice", async () => {
  const { fake, one, mac, offer } = await macWithAnOffer();
  const refusal = { ...answeredWith(403), acting: false } satisfies Plan;
  fake.next(lineOfThePutOf(offer.id), refusal);
  await one.match();

  await one.match();

  assert.deepEqual(titlesAndValues(await one.entries()), [theOfferedKey]);
  assert.deepEqual(permissionsOfTheMac(mac), []);
  assert.deepEqual(offersLeftWith(mac), [offer.id]);
  await one.match();
  assert.equal((await one.entries()).length, 1);
});

test("the same key from a second computer makes no second entry and is allowed to that computer too", async () => {
  const held = heldAsOffered();
  const { one, mac, offer } = await macWithAnOffer([held]);

  await one.match();

  assert.deepEqual(identifiersOf(await one.entries()), [held.id]);
  assert.deepEqual(
    permissionsOfTheMac(mac).map(({ id, entry }) => [id, entry]),
    [[offer.id, held.id]],
  );
  assert.deepEqual(valuesAllowedTo(mac), ["offered value"]);
  assert.deepEqual(offersLeftWith(mac), []);
});

test("a key with the value of the offer and another address, scheme or user name is another key", async () => {
  for (const [name, changed] of Object.entries({
    address: { url: "https://api.example.com/v2" },
    scheme: { scheme: "x-api-key" },
    "user name": { username: "name" },
  } satisfies Record<string, Partial<Entry>>)) {
    const { one } = await macWithAnOffer([heldAsOffered(changed)]);

    await leavesTheOffer(one, name);
  }
});

test("an offer of a key that is allowed to the computer already ends, and the permission stays one", async () => {
  const held = heldAsOffered();
  const { one, mac } = await macWithAnOffer([held]);
  const { id } = allowedTo(mac, held.id, await one.pages.keyOfTheAccount());

  await one.match();

  assert.deepEqual(
    permissionsOfTheMac(mac).map((each) => each.id),
    [id],
  );
  assert.deepEqual(offersLeftWith(mac), []);
});

test("an offer of a key that the person made important ends without a permission", async () => {
  for (const [name, changed, importantTypes] of [
    ["by the key", { confirmation: "important" }, []],
    ["by its type on the web", { type: "usage-fees" }, ["usage-fees"]],
  ] satisfies [string, Partial<Entry>, string[]][]) {
    const held = heldAsOffered(changed);
    const { one, mac } = await macWithAnOffer([held]);
    mac.personSets({ importantTypes });

    await one.match();

    assert.deepEqual(permissionsOfTheMac(mac), [], name);
    assert.deepEqual(offersLeftWith(mac), [], name);
    assert.deepEqual(await one.entries(), [held], name);
  }
});

test("an offer whose entry became a maker of keys or got an address that no command can use ends without a permission", async () => {
  for (const [name, changed] of Object.entries({
    "a maker of keys": { level: "maker" },
    "another address": { url: "http://api.example.com" },
  } satisfies Record<string, Partial<Entry>>)) {
    const { fake, one, mac, offer } = await macWithAnOffer();
    fake.next(lineOfThePutOfThePermission(offer.id), {
      ...lost,
      acting: false,
    });
    await one.match();
    await one.match();
    await one.change(offer.id, changed);

    await one.match();

    assert.deepEqual(permissionsOfTheMac(mac), [], name);
    assert.deepEqual(offersLeftWith(mac), [], name);
  }
});

test("an offer of a key that only the settings of the device ask each time is left", async () => {
  const { one, mac } = await macWithAnOffer([
    heldAsOffered({ type: "customer-data" }),
  ]);
  mac.personSets({ importantTypes: [] });

  await leavesTheOffer(one);
});

test("a key is allowed to no computer while the server does not answer for the settings", async () => {
  const { fake, one } = await macWithAnOffer([heldAsOffered()]);
  fake.next(lineOfTheSettings, answeredWith(503));

  await leavesTheOffer(one);
});

test("the settings are read once for a match that allows an offered key, and not for an offer that waits or without an offer", async () => {
  const { one, mac, offer } = await macWithAnOffer([heldAsOffered()]);
  const readsOfTheSettings = async () =>
    linesOf(await one.asksIn(() => one.match())).filter(
      (line) => line === lineOfTheSettings,
    ).length;
  assert.equal(await readsOfTheSettings(), 1);
  assert.deepEqual(offersLeftWith(mac), []);
  for (const permission of permissionsOfTheMac(mac)) permission.hasEnded = true;
  assert.equal(await readsOfTheSettings(), 0);

  const waiting = offeredBy(mac, { password: "another value" });

  assert.equal(await readsOfTheSettings(), 0);
  assert.deepEqual(offersLeftWith(mac), [waiting.id]);
  assert.notEqual(waiting.id, offer.id);
});

test("an offer waits while the account holds a key that another device sent during the match", async () => {
  const { fake, one, two, mac, offer } = await macWithAnOffer();
  const sent = heldAsOffered({ password: "another value" });
  one.pages.beforeARequest = async ({ url }) => {
    if (!url.endsWith("/api/offered-keys")) return;
    one.pages.beforeARequest = async () => undefined;
    fake.next(lineOfTheOffers, answeredWith(503));
    await two.add(sent);
    await two.match();
  };

  const { again } = await one.match();

  assert.equal(again, false);
  assert.deepEqual(await one.entries(), []);
  await matchToTheEnd(one);
  assert.deepEqual(lasting(fake), [sent.id]);
  assert.deepEqual(offersLeftWith(mac), [offer.id]);
});

test("the same key that two computers offered, taken by two devices that overlap, is one entry that is allowed to both", async () => {
  const { fake, one, two, mac } = await macWithAnOffer();
  const other = await macBeside(one);
  offeredBy(other);
  const before = standingOffersOf(mac.person());
  two.pages.beforeARequest = async ({ url }) => {
    if (!url.endsWith("/api/offered-keys")) return;
    two.pages.beforeARequest = async () => undefined;
    mac.person().offers = before.slice(0, 1);
    await matchToTheEnd(one);
    mac.person().offers = before.slice(1);
  };

  await matchToTheEnd(two, one);

  assert.equal(lasting(fake).length, 1);
  for (const device of [one, two])
    assert.deepEqual(titlesAndValues(await device.entries()), [theOfferedKey]);
  for (const computer of [mac, other])
    assert.deepEqual(valuesAllowedTo(computer), ["offered value"]);
  assert.deepEqual(offersLeftWith(mac), []);
});

test("an offer waits while a match of a company stopped", async () => {
  const { fake, company, d1 } = await sharedCompany();
  const mac = await macBeside(d1);
  const offer = offeredBy(mac);
  fake.next(`GET /api/companies/${company.id}`, answeredWith(503));
  await d1.match();
  assert.deepEqual(await d1.entries(), []);

  await matchToTheEnd(d1);

  assert.deepEqual(identifiersOf(await d1.entries()), [offer.id]);
});

test("an offer does not wait for a company that did not admit the device yet", async () => {
  const { fake, company, d1 } = await sharedCompany();
  await d1.match();
  setMember(fake, company, { address: addresses.r, mayManage: false });
  const waiting = await firstDeviceAt(fake, addresses.r);
  const offer = offeredBy(await macBeside(waiting));

  await matchToTheEnd(waiting);

  assert.equal(await waiting.standing(company), "waits");
  assert.deepEqual(identifiersOf(await waiting.entries()), [offer.id]);
});

test("an offer is left while the account holds an entry that the device cannot read", async () => {
  for (const isOfTheOffer of [false, true]) {
    const { fake, one, offer } = await macWithAnOffer();
    fake
      .personOf(addressOfTheTests)
      .entries.set(isOfTheOffer ? offer.id : randomUUID(), {
        version: version.of(1),
        deleted: false,
        ciphertext: "AQ",
        changedAt: new Date(),
      });

    await leavesTheOffer(one, String(isOfTheOffer));
  }
});

test("an offer is left when the account does not answer before it is written", async () => {
  const { fake, one, offer } = await macWithAnOffer();
  one.pages.beforeARequest = async ({ url }) => {
    if (!url.endsWith("/api/offered-keys")) return;
    one.pages.beforeARequest = async () => undefined;
    fake.next(listOfTheEntries, answeredWith(503));
  };
  await leavesTheOffer(one);

  await matchToTheEnd(one);

  assert.deepEqual(identifiersOf(await one.entries()), [offer.id]);
});

test("a key that the person deleted does not come back from an offer whose end got no answer", async () => {
  const { fake, one, two, mac, offer } = await macWithAnOffer();
  fake.next(lineOfTheEndOfTheOffer(offer.id), { ...lost, acting: false });
  await one.match();
  await one.match();
  assert.deepEqual(lasting(fake), [offer.id]);
  await one.takeOut(offer.id);

  await matchToTheEnd(one, two);

  for (const device of [one, two]) assert.deepEqual(await device.entries(), []);
  assert.deepEqual(offersLeftWith(mac), []);
});

test("a key that the person moved to a company under another title does not come back from an offer whose end got no answer", async () => {
  const { fake, company, d1 } = await sharedCompany();
  const mac = await macBeside(d1);
  const offer = offeredBy(mac);
  fake.next(lineOfTheEndOfTheOffer(offer.id), { ...lost, acting: false });
  await d1.match();
  await d1.match();
  assert.deepEqual(offersLeftWith(mac), [offer.id]);
  await saveInThePopupOf(d1, offer.id, {
    title: "second",
    company: company.id,
  });

  await matchToTheEnd(d1);

  assert.deepEqual(
    (await d1.entries()).map(({ title, company: place }) => [title, place]),
    [["second", company.id]],
  );
  assert.deepEqual(offersLeftWith(mac), []);
});

test("a key that the person deleted before the account held it is taken again from its offer", async () => {
  const { fake, one, offer } = await macWithAnOffer();
  const refusal = { ...answeredWith(403), acting: false } satisfies Plan;
  fake.next(lineOfThePutOf(offer.id), refusal);
  await one.match();
  await one.match();
  await one.takeOut(offer.id);

  await matchToTheEnd(one);

  assert.deepEqual(lasting(fake), [offer.id]);
});

test("two devices that take one offer at once make one entry and one permission", async () => {
  const { fake, one, two, mac, offer } = await macWithAnOffer();
  await one.match();
  await two.match();
  for (const device of [one, two])
    assert.deepEqual(identifiersOf(await device.entries()), [offer.id]);

  await matchToTheEnd(one, two);

  assert.deepEqual(lasting(fake), [offer.id]);
  for (const device of [one, two])
    assert.deepEqual(titlesAndValues(await device.entries()), [theOfferedKey]);
  assert.deepEqual(valuesAllowedTo(mac), ["offered value"]);
  assert.deepEqual(offersLeftWith(mac), []);
});

const withoutEachValue = ({ ...offer }: OfferOfTheFake) =>
  Object.keys(offer).map(
    (name) =>
      [
        `a list with an offer without ${name}`,
        answeredWith(200, { value: [offer, { ...offer, [name]: undefined }] }),
      ] satisfies [string, Plan],
  );

test("no fault of the list of the offers changes anything of a match, and the next match looks again", async () => {
  const { offer: example } = await macWithAnOffer();
  const faults = [
    ["404", answeredWith(404)],
    ["503", answeredWith(503)],
    ["no answer", lost],
    ...withoutEachValue(example),
  ] satisfies [string, Plan][];
  assert.equal(faults.length, 7);
  for (const [name, plan] of faults) {
    const login = entryOf("login", "value");
    const { fake, one, offer } = await macWithAnOffer([login]);
    await one.change(login.id, { password: "new value" });
    fake.next(lineOfTheOffers, plan);

    const lines = linesOf(await one.asksIn(() => one.match()));

    assert.equal(keptOnTheAccount(fake, login.id).version, version.of(2), name);
    assert.equal(lines.at(-1), wordsOfTheShops, name);
    assert.equal((await one.entries()).length, 1, name);
    await matchToTheEnd(one);
    assert.ok(lasting(fake).includes(offer.id), name);
  }
});

test("an end of an offer that is answered 503 changes nothing of the match, and the next match ends the offer", async () => {
  const { fake, one, mac, offer } = await macWithAnOffer([heldAsOffered()]);
  fake.next(lineOfTheEndOfTheOffer(offer.id), {
    ...answeredWith(503),
    acting: false,
  });

  const lines = linesOf(await one.asksIn(() => one.match()));

  assert.equal(lines.at(-1), wordsOfTheShops);
  assert.deepEqual(offersLeftWith(mac), [offer.id]);
  await one.match();
  assert.deepEqual(offersLeftWith(mac), []);
  assert.deepEqual(valuesAllowedTo(mac), ["offered value"]);
  assert.equal((await one.entries()).length, 1);
});

test("a device whose clock is ten minutes ahead takes an offer and stays connected", async () => {
  const { fake, one, offer } = await macWithAnOffer();
  one.pages.millisecondsAhead = 600_000;

  await matchToTheEnd(one);

  assert.deepEqual(lasting(fake), [offer.id]);
  assert.equal((await one.pages.held()).state.kind, "connected");
});

test("a file that cannot be written ends nothing of the match, and the next match takes the offer", async () => {
  const { fake, one, offer } = await macWithAnOffer();
  one.refusesWrites = true;

  const lines = linesOf(await one.asksIn(() => one.match()));

  assert.equal(lines.at(-1), wordsOfTheShops);
  one.refusesWrites = false;
  await matchToTheEnd(one);
  assert.deepEqual(lasting(fake), [offer.id]);
});

test("a device that the server no longer recognizes at a request for the offers is marked as ended", async () => {
  for (const lineOf of [() => lineOfTheOffers, lineOfTheEndOfTheOffer]) {
    const { fake, one, offer } = await macWithAnOffer([heldAsOffered()]);
    const time = Math.floor(new Date(offer.offeredAt).getTime() / 1000);
    fake.next(
      lineOf(offer.id),
      answeredWith(401, { reason: "not-recognized", time }),
    );

    await one.match();

    assert.equal((await one.pages.held()).state.kind, "ended");
    assert.deepEqual(await one.pages.page().load(), { kind: "ended" });
  }
});

test("an offer of the name of a key of a company is left by a member of that company", async () => {
  const { fake, company } = companyWithItsPeople();
  const d1 = await firstDeviceAt(fake, addresses.p);
  await d1.match();
  await d1.add({
    ...entryIn(company, "first", "offered value"),
    kind: "key",
    scheme: "bearer",
    url: "https://api.example.com/v1",
  });
  await d1.match();
  offeredBy(await macBeside(d1));

  await leavesTheOffer(d1);
});
