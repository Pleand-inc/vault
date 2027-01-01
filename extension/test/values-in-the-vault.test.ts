import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import {
  answerAboutKeys,
  keysNamedIn,
} from "chrome-vault/src/keys-for-an-approval";
import { nameOfTheServiceOfUsesFor } from "chrome-vault/src/services-of-uses";
import { startingSettings } from "chrome-vault/src/settings-of-the-keys";
import type { Entry } from "chrome-vault/src/vault";
import { keyAsked, questionOf } from "chrome-vault/test/asking-mac";
import { textsShownWithin } from "chrome-vault/test/document-of-the-tests";
import { serverOfTheTests } from "chrome-vault/test/fake-server";
import {
  entryOf,
  twoDevicesThatMatched,
} from "chrome-vault/test/match-devices";
import {
  allowedTo,
  keyInTheCopyOf,
} from "chrome-vault/test/permissions-of-a-mac";
import { keyOf, macBeside } from "chrome-vault/test/popup-of-a-device";
import {
  controlsOfTheEditScreen,
  lockThePopup,
  namesOfTheControls,
  openTheEditScreenOf,
  openThePopupWith,
  save,
  type,
} from "chrome-vault/test/whole-popup";

afterEach(lockThePopup);

const addressOfADatabase = "postgres://name:secret@db.example.com/records";

const valueOf = (fields: Partial<Entry> = {}) =>
  keyOf("database", addressOfADatabase, {
    url: "",
    scheme: "variable",
    ...fields,
  });

async function macWithAnAllowedValue(value: Entry = valueOf()) {
  const { one, two } = await twoDevicesThatMatched(serverOfTheTests(), [value]);
  const mac = await macBeside(one);
  const permission = allowedTo(
    mac,
    value.id,
    await one.pages.keyOfTheAccount(),
  );
  return { one, two, mac, value, permission };
}

const answerFor = (name: string, entries: Entry[]) =>
  answerAboutKeys(
    questionOf([keyAsked(name)], new Date()),
    keysNamedIn(entries, () => startingSettings),
  );

test("a value of one device reaches the other through the account", async () => {
  const { two, value } = await macWithAnAllowedValue();

  const held = await two.entryOf(value.id);

  assert.equal(held?.scheme, "variable");
  assert.equal(held.password, addressOfADatabase);
});

test("a changed value is sealed for the computer that may use it, whether its address and its user name are missing or empty", async () => {
  const { url: _, ...withoutAnAddress } = valueOf();
  for (const [value, environment] of [
    [withoutAnAddress, null],
    [valueOf({ username: "", environment: "production" }), "production"],
  ] as const) {
    const { one, mac, permission } = await macWithAnAllowedValue(value);
    await one.change(value.id, { password: "changed\nvalue" });

    await one.match();

    assert.deepEqual(keyInTheCopyOf(mac, permission), {
      name: "database",
      environment,
      level: "open",
      kind: "key",
      url: "",
      scheme: "variable",
      username: null,
      password: "changed\nvalue",
    });
  }
});

for (const [name, changed] of [
  ["an address", { url: "https://db.example.com/" }],
  ["a user name", { username: "name" }],
  ["the level of a maker", { level: "maker" }],
  ["an environment of another form", { environment: "Pro duction" }],
  ["the mark of an important key", { confirmation: "important" }],
  ["the level of a key that is asked each time", { level: "asked" }],
  ["an important type", { type: "customer-data" }],
] satisfies [string, Partial<Entry>][])
  test(`the permission of a value that gets ${name} ends`, async () => {
    const { one, value, permission } = await macWithAnAllowedValue();
    await one.change(value.id, changed);

    await one.match();

    assert.equal(permission.hasEnded, true);
  });

test("a value does not stand in the way of a key of a service with its name", () => {
  const key = keyOf("database", "key of the service");

  const answer = answerFor("database", [valueOf(), key]);

  assert.deepEqual(
    answer.keys?.map(({ password }) => password),
    ["key of the service"],
  );
});

test("a value that names the host of a service has no service of uses", () => {
  const value = valueOf({ password: "https://console.neon.tech/" });

  assert.equal(nameOfTheServiceOfUsesFor(value), null);
});

test("the popup shows a value by its name alone, and its edit screen has no field for an address or a user name", async () => {
  const value = valueOf();
  const loginBeside = entryOf("mail", "value of mail");
  await openThePopupWith([value, loginBeside]);
  const list = document.querySelector("#list");
  assert.ok(list);

  const shown = textsShownWithin(list);
  openTheEditScreenOf(value);

  assert.ok(shown.includes("database"));
  for (const text of shown) assert.ok(!text.includes("db.example.com"), text);
  assert.deepEqual(namesOfTheControls(), [
    "이름",
    "종류",
    "쓸 때 확인",
    "새 비밀번호",
    "메모",
    "삭제",
    "다른 기기로 보내기",
    "취소",
    "저장",
  ]);
  assert.equal(document.activeElement?.id, "edit-name");
  for (const { name, control } of controlsOfTheEditScreen())
    assert.ok(!control.value.includes("db.example.com"), name);

  type("이름", "records");
  const [saved] = await save();

  assert.deepEqual(
    { ...saved, updatedAt: value.updatedAt },
    { ...value, title: "records" },
  );
  openTheEditScreenOf(loginBeside);
  assert.ok(namesOfTheControls().includes("사이트 주소"));
});
