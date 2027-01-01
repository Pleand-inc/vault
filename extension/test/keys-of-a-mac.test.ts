import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import { base64UrlOf } from "chrome-vault/src/base64url";
import { newKeyPairs, publicKeysOf } from "chrome-vault/src/device-keys";
import type { Entry } from "chrome-vault/src/vault";
import {
  answeredWith,
  linesOf,
  listOfDevices,
  lost,
} from "chrome-vault/test/account-pages";
import { macsIn } from "chrome-vault/test/connected-macs";
import { entryOf } from "chrome-vault/test/match-devices";
import {
  allowedTo,
  keyInTheCopyOf,
  lineOfTheEndOfThePermission,
  lineOfThePermissions,
} from "chrome-vault/test/permissions-of-a-mac";
import {
  keyOf,
  lineOfTheSettings,
  macBeside,
  nameOfTheMac,
} from "chrome-vault/test/popup-of-a-device";
import {
  changesSentTo,
  chosen,
  chosenIn,
  deviceWithKeys,
  first,
  masterPassword,
  namesAllowedOn,
  notReached,
  notWhole,
  offeredIn,
  openedStepOn,
  second,
  standingOn,
  stepOfTheKeys,
  third,
} from "chrome-vault/test/step-of-the-keys";

const threeKeys = [first, second, third];
const onThePuts = "PUT /api/allowed-keys/*";
const keysOffered = [
  ["api.example.com", "first", "second"],
  ["mail.example.org", "third"],
];

const aKeyIsAllowed = `저장했어요. ${nameOfTheMac}에 허용한 키가 1개예요`;
const twoKeysAreAllowed = `저장했어요. ${nameOfTheMac}에 허용한 키가 2개예요`;

const nothingIsAllowed = `저장했어요. ${nameOfTheMac}에 허용한 키가 없어요`;

test("a Mac that is shown as confirmed is told from one with another seal and one whose description does not open", async () => {
  const given = await deviceWithKeys(threeKeys);
  const { row } = given.mac;
  const other = await macBeside(given.device, "집 맥");
  given.mac
    .person()
    .askingDevices.push(
      { ...row, id: randomUUID(), seal: other.row.seal },
      { ...row, id: randomUUID(), description: "AQ" },
    );

  const { list } = await openedStepOn(given);

  assert.deepEqual(
    macsIn(list).rows.map(({ name, isConfirmed }) => [name, isConfirmed]),
    [
      [nameOfTheMac, true],
      ["집 맥", true],
      ["확인되지 않은 Mac", false],
      ["확인되지 않은 Mac", false],
    ],
  );
});

test("the step holds the keys of each service in the order of the alphabet, and ticks those of its own Mac alone", async () => {
  const fourth = keyOf("fourth", "value of fourth", {
    url: "https://api.example.com:8443/v1",
  });
  const given = await deviceWithKeys([third, second, first, fourth]);
  const other = await macBeside(given.device, "집 맥");
  given.allow(second);
  allowedTo(other, first.id, await given.device.pages.keyOfTheAccount());

  const { step } = await openedStepOn(given);
  const ofTheOther = await openedStepOn({ ...given, mac: other });

  assert.equal(step.mac.name, nameOfTheMac);
  assert.deepEqual(offeredIn(step), [
    ["api.example.com", "first", "second ✓"],
    ["api.example.com:8443", "fourth"],
    ["mail.example.org", "third"],
  ]);
  assert.equal(step.services[0]?.rows[1]?.environment, "staging");
  assert.equal(ofTheOther.step.mac.name, "집 맥");
  assert.deepEqual(chosenIn(ofTheOther.step), ["first"]);
});

test("the step shows the values after the keys of the services, and a value that is allowed already is ticked", async () => {
  const database = keyOf("database", "value of database", {
    url: "",
    scheme: "variable",
  });
  const given = await deviceWithKeys([database, third, first]);
  given.allow(database);

  const { step } = await openedStepOn(given);

  assert.deepEqual(offeredIn(step), [
    ["api.example.com", "first"],
    ["mail.example.org", "third"],
    [null, "database ✓"],
  ]);
});

test("the step offers no login, no asked key, no maker, no key that no command uses, none of a company and none that the account does not hold yet", async () => {
  const changed = keyOf("changed", "old value");
  const given = await deviceWithKeys([
    ...threeKeys,
    changed,
    entryOf("login", "value"),
    keyOf("important", "value", { confirmation: "important" }),
    keyOf("customers", "value", { type: "customer-data" }),
    keyOf("maker", "value", { level: "maker" }),
    keyOf("clear", "value", { url: "http://another.example/v1" }),
  ]);
  await given.device.change(changed.id, { password: "new value" });
  const ofACompany = { ...keyOf("company", "value"), company: randomUUID() };
  const moved = { ...keyOf("moved", "value"), movedTo: randomUUID() };
  await given.device.add(keyOf("added", "value"), ofACompany, moved);

  const { step } = await openedStepOn(given);

  assert.deepEqual(offeredIn(step), keysOffered);
});

test("the step offers no key that the settings of the web alone or those of the device alone ask for each time", async () => {
  for (const [type, importantTypes] of [
    ["usage-fees", ["usage-fees"]],
    ["customer-data", []],
  ] as const) {
    const given = await deviceWithKeys([first, { ...third, type }]);
    given.mac.personSets({ importantTypes });

    const { step } = await openedStepOn(given);

    assert.deepEqual(offeredIn(step), [["api.example.com", "first"]], type);
    assert.equal(step.hasKeysThatAreAsked, true, type);
  }
});

test("an allowed key that only this device would ask for stands in the step, and can be ended there", async () => {
  const given = await deviceWithKeys([{ ...third, type: "customer-data" }]);
  given.mac.personSets({ importantTypes: [] });
  given.allow(third);

  const { page, step } = await openedStepOn(given);
  const list = listOfDevices(await page.saveTheKeysOf(step, chosen("")));

  assert.deepEqual(chosenIn(step), ["third"]);
  assert.equal(step.hasKeysThatAreAsked, false);
  assert.equal(list.sentence, nothingIsAllowed);
  assert.deepEqual(standingOn(given), []);
});

test("an allowed key that changed on this device stands in the step before the next match", async () => {
  const given = await deviceWithKeys(threeKeys);
  given.allow(first);
  await given.device.change(first.id, { password: "new value" });

  const { step } = await openedStepOn(given);

  assert.deepEqual(chosenIn(step), ["first"]);
});

test("two keys of one name are both offered, and a permission whose entry the file does not hold is not", async () => {
  const twin = keyOf("first", "another value", {
    url: "https://twin.example.net",
  });
  const gone = keyOf("gone", "value");
  const given = await deviceWithKeys([...threeKeys, twin, gone]);
  given.allow(gone);
  await given.device.takeOut(gone.id);

  const { page, step } = await openedStepOn(given);
  const saved = listOfDevices(
    await page.saveTheKeysOf(
      stepOfTheKeys(await page.saveTheKeysOf(step, chosen("", first))),
      chosen(masterPassword, first),
    ),
  );

  assert.deepEqual(offeredIn(step), [
    ...keysOffered,
    ["twin.example.net", "first"],
  ]);
  assert.deepEqual(chosenIn(step), []);
  assert.equal(saved.sentence, twoKeysAreAllowed);
});

test("the step tells of keys that are asked each time only when the person has such a key that is no maker", async () => {
  const important = { confirmation: "important" } satisfies Partial<Entry>;
  const given = await deviceWithKeys([
    first,
    keyOf("maker", "value", { level: "maker", ...important }),
  ]);
  await given.device.add({
    ...keyOf("company", "value", important),
    company: randomUUID(),
  });
  const without = await openedStepOn(given);
  await given.device.add(keyOf("important", "value", important));
  const withOne = await openedStepOn(given);
  await given.device.hold([
    first,
    keyOf("customers", "value", { type: "customer-data" }),
  ]);
  const withAType = await openedStepOn(given);

  assert.deepEqual(
    [without, withOne, withAType].map(({ step }) => step.hasKeysThatAreAsked),
    [false, true, true],
  );
});

test("a vault with logins alone gives a step without a service", async () => {
  const given = await deviceWithKeys([entryOf("login", "value")]);

  const { page, step } = await openedStepOn(given);

  assert.deepEqual(step.services, []);
  assert.equal(listOfDevices(await page.leaveTheKeysOfAMac()).message, null);
});

test("no part of the step holds the value or the access key id of a key", async () => {
  const signing = keyOf("signing", "value of signing", {
    scheme: "sigv4",
    username: "access-key-id",
    region: "auto",
    service: "s3",
  });
  const given = await deviceWithKeys([...threeKeys, signing]);

  const { step } = await openedStepOn(given);

  const text = JSON.stringify(step);
  assert.equal(text.includes('"signing"'), true);
  assert.equal(text.includes("value of"), false);
  assert.equal(text.includes("access-key-id"), false);
});

test("a press ends the key that was unticked and allows the one that was ticked, whose copy the Mac opens", async () => {
  const given = await deviceWithKeys(threeKeys);
  const [ended] = given.allow(first, second);
  const { page, step } = await openedStepOn(given);
  const asked = stepOfTheKeys(
    await page.saveTheKeysOf(step, chosen("", second, third)),
  );

  const list = listOfDevices(
    await page.saveTheKeysOf(asked, chosen(masterPassword, second, third)),
  );

  const added = standingOn(given).find(({ entry }) => entry === third.id);
  assert.ok(added);
  assert.ok(ended);
  assert.equal(list.sentence, twoKeysAreAllowed);
  assert.equal(list.message, null);
  assert.deepEqual(namesAllowedOn(given), ["second", "third"]);
  assert.deepEqual(changesSentTo(given), [
    lineOfTheEndOfThePermission(ended.id),
    `PUT /api/allowed-keys/${added.id}`,
  ]);
  const copy = keyInTheCopyOf(given.mac, added);
  assert.equal(copy.name, "third");
  assert.equal(copy.environment, null);
  assert.equal(copy.password, "value of third");
});

test("the value of an allowed key is in no request and no message in clear or in base64", async () => {
  const given = await deviceWithKeys(threeKeys);
  const { page, step } = await openedStepOn(given);
  const asked = stepOfTheKeys(
    await page.saveTheKeysOf(step, chosen("", third)),
  );
  await page.saveTheKeysOf(asked, chosen(masterPassword, third));

  const bodies = given.fake.asked.map(({ text }) => text).join("\n");
  const value = Buffer.from("value of third");
  assert.deepEqual(namesAllowedOn(given), ["third"]);
  for (const form of [
    value.toString(),
    value.toString("base64").replaceAll("=", ""),
    value.toString("base64url"),
  ])
    assert.equal(bodies.includes(form), false);
});

test("the permission of another Mac stays, and a match of the device seals an allowed key again after it changed", async () => {
  const given = await deviceWithKeys(threeKeys);
  const other = await macBeside(given.device, "집 맥");
  given.allow(first);
  allowedTo(other, first.id, await given.device.pages.keyOfTheAccount());
  const { page, step } = await openedStepOn(given);
  const asked = stepOfTheKeys(
    await page.saveTheKeysOf(step, chosen("", third)),
  );
  await page.saveTheKeysOf(asked, chosen(masterPassword, third));

  await given.device.change(third.id, { password: "new value" });
  await given.device.match();

  const [allowed] = standingOn(given);
  assert.ok(allowed);
  assert.deepEqual(namesAllowedOn(given), ["third"]);
  assert.deepEqual(namesAllowedOn({ mac: other }), ["first"]);
  assert.equal(keyInTheCopyOf(given.mac, allowed).password, "new value");
});

test("a key that is allowed again gets another identifier", async () => {
  const given = await deviceWithKeys(threeKeys);
  const identifiers = new Array<string | undefined>();
  for (const keys of [[first], [], [first]]) {
    const { page, step } = await openedStepOn(given);
    const asked = await page.saveTheKeysOf(step, chosen("", ...keys));
    if (keys.length > 0)
      await page.saveTheKeysOf(
        stepOfTheKeys(asked),
        chosen(masterPassword, ...keys),
      );
    identifiers.push(standingOn(given)[0]?.id);
  }

  const [one, none, again] = identifiers;
  assert.ok(one !== undefined && again !== undefined);
  assert.equal(none, undefined);
  assert.notEqual(one, again);
});

test("a key that became important while the step stood is not allowed, and the step is shown without it", async () => {
  const given = await deviceWithKeys([first, { ...third, type: "usage-fees" }]);
  const { page, step } = await openedStepOn(given);
  const asked = stepOfTheKeys(
    await page.saveTheKeysOf(step, chosen("", third)),
  );
  given.mac.personSets({ importantTypes: ["usage-fees"] });

  const after = stepOfTheKeys(
    await page.saveTheKeysOf(asked, chosen(masterPassword, third)),
  );

  assert.deepEqual(offeredIn(after), [["api.example.com", "first"]]);
  assert.deepEqual(after.message, notWhole);
  assert.deepEqual(changesSentTo(given), []);
});

test("what another device allowed and ended meanwhile is neither sent again nor undone", async () => {
  const given = await deviceWithKeys(threeKeys);
  const [ended] = given.allow(second);
  const { page, step } = await openedStepOn(given);
  const asked = stepOfTheKeys(
    await page.saveTheKeysOf(step, chosen("", first, second)),
  );
  given.allow(first);
  assert.ok(ended);
  ended.hasEnded = true;

  const list = listOfDevices(
    await page.saveTheKeysOf(asked, chosen(masterPassword, first, second)),
  );

  assert.deepEqual(changesSentTo(given), []);
  assert.equal(list.sentence, aKeyIsAllowed);
});

test("no copy is sealed for a Mac that ended, that is gone or whose seal no longer holds, and the list says that a key was not saved", async () => {
  const anotherKey = base64UrlOf(publicKeysOf(await newKeyPairs()).encryption);
  for (const [way, changed] of [
    ["ended", { endedAt: new Date() }],
    ["gone", { id: randomUUID() }],
    ["another key", { encryptionPublicKey: anotherKey }],
  ] as const) {
    const given = await deviceWithKeys(threeKeys);
    const { page, step } = await openedStepOn(given);
    const asked = stepOfTheKeys(
      await page.saveTheKeysOf(step, chosen("", first)),
    );
    Object.assign(given.mac.row, changed);

    const list = listOfDevices(
      await page.saveTheKeysOf(asked, chosen(masterPassword, first)),
    );

    assert.deepEqual(changesSentTo(given), [], way);
    assert.deepEqual(list.message, notWhole, way);
    assert.equal(list.sentence, null, way);
  }
});

test("a key that the server refused does not hold the others back, and the step shows what stands after a match was started", async () => {
  const given = await deviceWithKeys(threeKeys);
  const { page, step } = await openedStepOn(given);
  const asked = stepOfTheKeys(
    await page.saveTheKeysOf(step, chosen("", first, third)),
  );
  given.fake.next(onThePuts, answeredWith(409, { reason: "another-state" }));

  const after = stepOfTheKeys(
    await page.saveTheKeysOf(asked, chosen(masterPassword, first, third)),
  );

  assert.deepEqual(namesAllowedOn(given), ["third"]);
  assert.deepEqual(chosenIn(after), ["third"]);
  assert.deepEqual(after.message, notWhole);
  assert.equal(given.device.pages.matchesStarted, 1);
});

test("an end that did not happen leaves the box ticked", async () => {
  const given = await deviceWithKeys(threeKeys);
  given.allow(first);
  const { page, step } = await openedStepOn(given);
  given.fake.next("DELETE /api/allowed-keys/*", answeredWith(503));

  const after = stepOfTheKeys(await page.saveTheKeysOf(step, chosen("")));

  assert.deepEqual(chosenIn(after), ["first"]);
  assert.deepEqual(after.message, notWhole);
});

test("a step that cannot be read again after a failure gives the list with the sentence", async () => {
  const given = await deviceWithKeys(threeKeys);
  given.allow(first);
  const { page, step } = await openedStepOn(given);
  given.fake.next("DELETE /api/allowed-keys/*", answeredWith(503));
  given.device.pages.afterARequest = async (request) => {
    if (request.method === "DELETE")
      given.fake.next(lineOfTheSettings, answeredWith(503));
  };

  const list = listOfDevices(await page.saveTheKeysOf(step, chosen("")));

  assert.deepEqual(list.message, notWhole);
});

for (const [way, line, plan, said] of [
  [
    "a server without permissions",
    lineOfThePermissions,
    answeredWith(404),
    "이 서버에서는 아직 키를 허용할 수 없어요",
  ],
  ["no answer to the permissions", lineOfThePermissions, lost, notReached.text],
  ["no answer to the settings", lineOfTheSettings, lost, notReached.text],
  [
    "503 to the permissions",
    lineOfThePermissions,
    answeredWith(503),
    notReached.text,
  ],
  [
    "permissions without a description",
    lineOfThePermissions,
    answeredWith(200, { value: [{ id: "1" }] }),
    "문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요",
  ],
] as const)
  test(`${way} at the press gives the list with what happened`, async () => {
    const given = await deviceWithKeys(threeKeys);
    const { page, row, list } = await openedStepOn(given);
    given.fake.next(line, plan);

    const after = listOfDevices(await page.allowKeysTo(list, row));

    assert.deepEqual(after.message, { at: "step", text: said });
    assert.equal(after.sentence, null);
  });

test("a reading that fails at the press that saves keeps the boxes and sends no change", async () => {
  for (const line of [lineOfThePermissions, lineOfTheSettings]) {
    const given = await deviceWithKeys(threeKeys);
    given.allow(first);
    const { page, step } = await openedStepOn(given);
    given.fake.next(line, lost);

    const after = stepOfTheKeys(await page.saveTheKeysOf(step, chosen("")));

    assert.deepEqual(after.message, notReached, line);
    assert.deepEqual(chosenIn(after), [], line);
    assert.deepEqual(changesSentTo(given), [], line);
  }
});

test("leaving the step sends nothing", async () => {
  const given = await deviceWithKeys(threeKeys);
  given.allow(second);
  const { page } = await openedStepOn(given);

  listOfDevices(await page.leaveTheKeysOfAMac());

  assert.deepEqual(changesSentTo(given), []);
  assert.deepEqual(namesAllowedOn(given), ["second"]);
});

test("the settings are read at each press that opens the step and at each that saves, and at no other", async () => {
  const given = await deviceWithKeys(threeKeys);
  const counts = new Array<unknown>();
  const count = () => {
    counts.push(
      linesOf(given.fake.asked).filter((line) => line === lineOfTheSettings)
        .length,
    );
  };
  const page = given.device.pages.page();
  const list = listOfDevices(await page.load());
  const [row] = macsIn(list).rows;
  assert.ok(row);
  count();
  const step = stepOfTheKeys(await page.allowKeysTo(list, row));
  count();
  const asked = stepOfTheKeys(
    await page.saveTheKeysOf(step, chosen("", first)),
  );
  count();
  await page.saveTheKeysOf(asked, chosen(masterPassword, first));
  count();
  const again = stepOfTheKeys(await page.allowKeysTo(list, row));
  await page.saveTheKeysOf(again, chosen(""));
  count();
  await page.allowKeysTo(list, row);
  await page.leaveTheKeysOfAMac();
  count();

  assert.deepEqual(counts, [0, 1, 1, 2, 4, 5]);
});
