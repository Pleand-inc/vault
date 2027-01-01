import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { beforeEach, test } from "node:test";

import { answeredWith } from "chrome-vault/test/account-pages";
import {
  computer,
  fake,
  itemOfTheConnection,
  putTheItemOfTheConnection,
  unlock,
} from "chrome-vault/test/background-of-a-device";
import {
  askingDevicesOn,
  endsOf,
  lineOfTheEndOf,
  onlyOneOf,
} from "chrome-vault/test/connected-macs";
import { textsIn } from "chrome-vault/test/document-of-the-tests";
import { MacOfTheTests } from "chrome-vault/test/mac-of-the-tests";
import {
  answerTheQuestion,
  openThePage,
  press,
  settled,
  shown,
} from "chrome-vault/test/page-of-the-account";

const connectedItem = itemOfTheConnection();
const heading = "명령을 연결한 Mac";
const connect = "이 Mac의 명령 연결하기";

const partOfTheMacsShown = () => {
  const texts = shown();
  const from = texts.indexOf(heading);
  return from === -1 ? [] : texts.slice(from);
};

const heldOnTheMac = () => {
  assert.ok(computer.mac);
  return computer.mac;
};

async function pressAtTheMac() {
  [...document.querySelectorAll<HTMLButtonElement>("[aria-describedby=mac-0]")]
    .find(({ textContent }) => textContent === "연결 끊기")
    ?.click();
  await settled();
}

beforeEach(() => {
  putTheItemOfTheConnection(connectedItem);
  unlock();
  askingDevicesOn(fake).length = 0;
  fake.asked.length = 0;
  computer.mac = new MacOfTheTests();
});

test("a press at the button of the page connects the commands, and the row of this Mac takes the place of the button", async () => {
  await openThePage();
  const before = partOfTheMacsShown();

  await press(connect);

  assert.deepEqual(before.slice(0, 2), [heading, connect]);
  assert.deepEqual(partOfTheMacsShown().slice(0, 6), [
    heading,
    "Mac",
    "이 Mac",
    "방금",
    "키 허용",
    "연결 끊기",
  ]);
  assert.equal(shown().includes("이 Mac의 명령을 연결했어요"), true);
  assert.equal(shown().includes(connect), false);
  assert.equal(
    heldOnTheMac().held?.device,
    onlyOneOf(askingDevicesOn(fake)).id,
  );
});

test("a page without a Mac and without a host that can connect one shows no heading and no button", async () => {
  computer.mac = null;

  await openThePage();

  assert.deepEqual(partOfTheMacsShown(), []);
  assert.equal(shown().includes(connect), false);
  assert.equal(shown()[0], "연결된 기기");
});

test("a server without asking devices leaves the list of the devices with its buttons, without the heading and the button", async () => {
  for (const status of [404, 503] as const) {
    fake.next("GET /api/asking-devices", answeredWith(status));

    await openThePage();

    assert.deepEqual(partOfTheMacsShown(), []);
    assert.equal(shown().includes(connect), false);
    assert.equal(shown()[0], "연결된 기기");
    assert.equal(shown().includes("연결 끊기"), true);
  }
});

test("the question before another account has the buttons `연결하기` and `취소`, and `취소` asks nothing of the Mac and of the server", async () => {
  const mac = heldOnTheMac();
  const another = mac.holdsTheConnectionOf(fake.settings.address, randomUUID());
  await openThePage();
  const list = shown();
  const from = fake.asked.length;

  await press(connect);
  const question = textsIn("dialog");
  await answerTheQuestion("cancel");

  assert.deepEqual(question, [
    "이 Mac의 명령을 이 계정에 연결할까요? 지금 연결된 다른 계정에서는 끊겨요",
    "연결하기",
    "취소",
  ]);
  assert.equal(mac.askedFor("asking-device-keys").length, 0);
  assert.equal(fake.asked.length, from);
  assert.deepEqual(shown(), list);
  assert.equal(mac.held?.device, another);

  await press(connect);
  await answerTheQuestion("confirm");

  assert.equal(mac.held?.device, onlyOneOf(askingDevicesOn(fake)).id);
});

test("the question at a Mac has the buttons `연결 끊기` and `취소`, and only the first one ends its connection", async () => {
  await openThePage();
  await press(connect);
  const { id } = onlyOneOf(askingDevicesOn(fake));
  const list = partOfTheMacsShown();
  const from = fake.asked.length;

  await pressAtTheMac();
  const question = textsIn("dialog");
  await answerTheQuestion("cancel");

  assert.deepEqual(question, [
    "Mac의 명령 연결을 끊을까요? 다시 쓰려면 그 Mac에서 새로 연결해야 해요",
    "연결 끊기",
    "취소",
  ]);
  assert.equal(fake.asked.length, from);
  assert.deepEqual(partOfTheMacsShown(), list);

  await pressAtTheMac();
  await answerTheQuestion("confirm");

  assert.deepEqual(endsOf(fake), [lineOfTheEndOf(id)]);
  assert.equal(shown().includes("Mac의 명령 연결을 끊었어요"), true);
  assert.deepEqual(partOfTheMacsShown().slice(0, 2), [heading, connect]);
  assert.equal(heldOnTheMac().held, null);
});

test("the page keeps the button and shows the sentence when the commands were not connected", async () => {
  heldOnTheMac().answersEach("asking-device-keys", "none");
  await openThePage();

  await press(connect);

  assert.equal(
    shown().includes(
      "이 Mac의 명령을 연결하지 못했어요. 잠시 뒤에 다시 시도해 주세요",
    ),
    true,
  );
  assert.equal(shown().includes(connect), true);
});
