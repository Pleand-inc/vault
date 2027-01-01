import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { beforeEach, test } from "node:test";

import type { Entry } from "chrome-vault/src/vault";
import {
  MATCH_ALARM,
  device,
  fake,
  requestsAfter,
  ring,
  unlock,
} from "chrome-vault/test/background-of-a-device";
import { askingDevicesOn } from "chrome-vault/test/connected-macs";
import {
  buttonsShown,
  field,
  messageAt,
} from "chrome-vault/test/document-of-the-tests";
import {
  openThePage,
  press,
  settled,
  shown,
} from "chrome-vault/test/page-of-the-account";
import {
  keyOf,
  macBeside,
  nameOfTheMac,
} from "chrome-vault/test/popup-of-a-device";
import {
  first as firstKey,
  masterPassword,
  namesAllowedOn,
  second as secondKey,
  takeTheMasterPasswordOn,
  third as thirdKey,
} from "chrome-vault/test/step-of-the-keys";

const allow = "키 허용";
const save = "저장";
const whatAnAllowedKeyDoes = `고른 키는 ${nameOfTheMac}의 명령이 승인 없이 바로 써요`;
const importantKeysAreNotHere = "쓸 때마다 묻는 중요한 키는 여기에 없어요";

const withANewId = <Key extends Entry>(key: Key) => ({
  ...key,
  id: randomUUID(),
});

let first = withANewId(firstKey);
let second = withANewId(secondKey);
let third = withANewId(thirdKey);

await takeTheMasterPasswordOn(device);

async function holdAndMatch(...entries: Entry[]) {
  await device.hold(entries);
  await requestsAfter(ring(MATCH_ALARM));
}

const boxes = () => [
  ...document.querySelectorAll<HTMLInputElement>("[name=key]"),
];

function tick({ id }: Entry, isTicked = true) {
  const box = boxes().find(({ value }) => value === id);
  assert.ok(box, "the step has a box for the key");
  box.checked = isTicked;
}

const ticked = () =>
  boxes()
    .filter(({ checked }) => checked)
    .map(({ value }) => value);

const hasAField = () => document.getElementById("field-password") !== null;

async function pressAt(name: string) {
  const labelled = [
    ...document.querySelectorAll<HTMLButtonElement>("button"),
  ].filter(({ textContent }) => textContent === allow);
  const button = labelled.find((each) => {
    const label = each.getAttribute("aria-describedby") ?? "";
    return document.getElementById(label)?.textContent === name;
  });
  assert.ok(button, `the page shows no ${allow} at ${name}`);
  button.click();
  await settled();
}

beforeEach(async () => {
  unlock();
  askingDevicesOn(fake).length = 0;
  first = withANewId(firstKey);
  second = withANewId(secondKey);
  third = withANewId(thirdKey);
  await holdAndMatch(third, second, first);
  await macBeside(device);
});

test("the step names the Mac and what an allowed key does, and shows the keys under their service without a field for a password", async () => {
  await openThePage();
  await pressAt(nameOfTheMac);

  assert.deepEqual(shown(), [
    `${nameOfTheMac}에 키 허용`,
    whatAnAllowedKeyDoes,
    "api.example.com",
    "first",
    "second",
    "staging",
    "mail.example.org",
    "third",
    save,
    "취소",
  ]);
  assert.deepEqual(ticked(), []);
  assert.equal(hasAField(), false);
});

test("the step shows a value under a heading of its own after the services", async () => {
  const database = keyOf("database", "value of database", {
    url: "",
    scheme: "variable",
  });
  await holdAndMatch(database, third);
  await openThePage();
  await pressAt(nameOfTheMac);

  assert.deepEqual(shown().slice(2, -2), [
    "mail.example.org",
    "third",
    "주소 없는 값",
    "database",
  ]);
});

test("the step says that important keys are not in it when the person has one", async () => {
  await holdAndMatch(
    first,
    keyOf("important", "value", { confirmation: "important" }),
  );
  await openThePage();
  await pressAt(nameOfTheMac);

  assert.deepEqual(shown().slice(1, 5), [
    whatAnAllowedKeyDoes,
    importantKeysAreNotHere,
    "api.example.com",
    "first",
  ]);
});

test("a press that saves brings the field of the master password with the boxes as they were set, and the next one allows the keys that were ticked at it", async () => {
  const mac = await macBeside(device, "집 맥");
  await openThePage();
  await pressAt("집 맥");
  tick(first);

  await press(save);
  const tickedWithTheField = ticked();
  field("password").value = "a wrong password";
  await press(save);
  const messageAtTheField = messageAt("password");
  const tickedAfterTheMessage = ticked();
  field("password").value = masterPassword;
  const saved = press(save);
  tick(third);
  await saved;

  assert.deepEqual(tickedWithTheField, [first.id]);
  assert.equal(messageAtTheField, "비밀번호가 맞지 않아요. 다시 입력해 주세요");
  assert.deepEqual(tickedAfterTheMessage, [first.id]);
  assert.equal(
    shown().includes("저장했어요. 집 맥에 허용한 키가 1개예요"),
    true,
  );
  assert.equal(shown().includes("명령을 연결한 Mac"), true);
  assert.deepEqual(namesAllowedOn({ mac }, [first, second, third]), ["first"]);
});

test("a key that is unticked is ended without a field for a password", async () => {
  const mac = await macBeside(device, "집 맥");
  await openThePage();
  await pressAt("집 맥");
  tick(first);
  await press(save);
  field("password").value = masterPassword;
  await press(save);

  await pressAt("집 맥");
  const tickedAtTheStart = ticked();
  tick(first, false);
  await press(save);

  assert.deepEqual(tickedAtTheStart, [first.id]);
  assert.equal(
    shown().includes("저장했어요. 집 맥에 허용한 키가 없어요"),
    true,
  );
  assert.deepEqual(namesAllowedOn({ mac }, [first, second, third]), []);
});

test("leaving the step shows the list of the devices", async () => {
  await openThePage();
  await pressAt(nameOfTheMac);
  tick(first);

  await press("취소");

  assert.equal(shown().includes("명령을 연결한 Mac"), true);
  assert.equal(boxes().length, 0);
});

test("a step without a key to offer says so and can be closed alone", async () => {
  await holdAndMatch();
  await openThePage();
  await pressAt(nameOfTheMac);

  assert.deepEqual(shown(), [
    `${nameOfTheMac}에 키 허용`,
    "허용할 수 있는 키가 없어요. 금고에 보통 키를 넣으면 여기에서 고를 수 있어요",
    "닫기",
  ]);

  await press("닫기");

  assert.equal(shown().includes("명령을 연결한 Mac"), true);
});

test("a Mac that is not confirmed has the button that ends its connection alone", async () => {
  const { row } = await macBeside(device, "집 맥");
  askingDevicesOn(fake).splice(0, Infinity, {
    ...row,
    id: randomUUID(),
    description: "AQ",
  });

  await openThePage();

  const shownAtTheMacs = shown();
  assert.equal(shownAtTheMacs.includes("확인되지 않은 Mac"), true);
  assert.equal(buttonsShown().includes(allow), false);
  assert.equal(buttonsShown().includes("연결 끊기"), true);
});
