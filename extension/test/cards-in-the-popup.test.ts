import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import type { Entry } from "chrome-vault/src/vault";
import { keyAsked, questionOf } from "chrome-vault/test/asking-mac";
import { settled } from "chrome-vault/test/messages-on-their-way";
import {
  answersOfACard,
  deviceWithAPopup,
  keyOf,
  keysOfTheVault,
  lineOfTheApprovals,
  lookOfTheBackground,
  macBeside,
  pass,
  popupInACompany,
  reasonsOfACard,
} from "chrome-vault/test/popup-of-a-device";
import { seconds } from "code-checks/values/time";

const notConfirmed =
  "확인할 수 없는 승인 요청이 있어요. 회사 계정 페이지에서 명령을 연결한 Mac을 확인해 주세요";
const importantKey = "중요한 키";
const records = keyAsked("records", "production");

test("an approval that waited before the popup was opened is shown within 2 seconds of the opening", async () => {
  const { mac, popup } = await deviceWithAPopup();
  await popup.worker.list(lookOfTheBackground);
  mac.asksFor("first");

  await popup.open();
  await pass(seconds.of(2));

  assert.equal(popup.shownCards().length, 1);
});

test("an open popup asks every 5 seconds and shows an approval that comes within 7 seconds, and a closed one asks no more", async () => {
  const { mac, popup } = await deviceWithAPopup();
  await popup.open();
  await pass(seconds.of(1));
  mac.asksFor("first");

  await pass(seconds.of(7));

  assert.equal(popup.shownCards().length, 1);
  await pass(seconds.of(12));
  assert.equal(popup.asksForTheApprovals(), 5);

  popup.close();
  await pass(seconds.of(35));

  assert.equal(popup.asksForTheApprovals(), 5);
  assert.deepEqual(popup.texts(), []);
});

test("a card shows the Mac, the program, the keys and the time of the question, with `승인` and `거절`", async () => {
  const { mac, popup } = await deviceWithAPopup();
  mac.asksFor("first", "second");
  await pass(seconds.of(120));

  await popup.open();

  assert.deepEqual(popup.card().texts(), [
    "작업실 맥의 명령이 키를 쓰려고 해요",
    "claude",
    "2분 전",
    "first",
    "8시간 동안 열려요",
    "second",
    "8시간 동안 열려요",
    ...answersOfACard,
  ]);
  await pass(seconds.of(60));
  assert.equal(popup.card().texts().includes("3분 전"), true);
});

test("two asking devices have a card each, above the list of the entries", async () => {
  const { device, mac, popup } = await deviceWithAPopup();
  const home = await macBeside(device, "집 맥");
  mac.asksFor("first");
  home.asksFor("second");

  await popup.open();

  const [one, other] = popup
    .shownCards()
    .map((card) => card.texts().join("\n"));
  assert.match(one ?? "", /^작업실 맥의[^]*\nfirst\n/u);
  assert.match(other ?? "", /^집 맥의[^]*\nsecond\n/u);
  const children = [
    ...(document.querySelector("#screen-list")?.querySelectorAll("div") ?? []),
  ].map(({ id }) => id);
  assert.ok(children.indexOf("approvals") < children.indexOf("list"));
});

test("a key is shown with its environment, its level and its minutes from the vault of the device, and the level at no other key", async () => {
  const { mac, popup } = await deviceWithAPopup();
  mac.asksFor("first", records);

  await popup.open();

  assert.deepEqual(popup.card().textsAt("first"), ["8시간 동안 열려요"]);
  assert.deepEqual(popup.card().textsAt("records"), [
    "production",
    importantKey,
    "15분 동안 열려요",
  ]);
});

test("a level that differs between two devices is shown on each as its own vault has it", async () => {
  const { mac, popup, furtherPopup } = await deviceWithAPopup();
  const other = await furtherPopup([
    keyOf("first", "value of first", { level: "asked" }),
  ]);
  mac.asksFor("first");

  await popup.open();
  await other.open();

  assert.deepEqual(popup.card().textsAt("first"), ["8시간 동안 열려요"]);
  assert.deepEqual(other.card().textsAt("first"), [
    importantKey,
    "15분 동안 열려요",
  ]);
});

for (const [name, fields, texts] of [
  [
    "A key that its type makes an asked key",
    { type: "service-management" },
    [importantKey, "15분 동안 열려요"],
  ],
  [
    "A key whose own choice is `usual`",
    { type: "service-management", level: "asked", confirmation: "usual" },
    ["8시간 동안 열려요"],
  ],
  [
    "A key whose own choice is `important`",
    { confirmation: "important" },
    [importantKey, "15분 동안 열려요"],
  ],
  [
    "An important type of another environment",
    { environment: "staging", type: "service-management" },
    ["staging", "8시간 동안 열려요"],
  ],
] satisfies [string, Partial<Entry>, string[]][])
  test(`${name}: the card shows ${texts.join(", ")} at it, and no mark at another key`, async () => {
    const panel = keyOf("panel", "value of panel", fields);
    const { mac, popup } = await deviceWithAPopup([...keysOfTheVault(), panel]);
    mac.asksFor("first", keyAsked("panel", panel.environment ?? null));

    await popup.open();

    assert.deepEqual(popup.card().textsAt("panel"), texts);
    assert.deepEqual(popup.card().textsAt("first"), ["8시간 동안 열려요"]);
  });

test("the minutes of a question without `takesOpensFor` are told in hours and minutes without a part that is 0", async () => {
  const { mac, popup } = await deviceWithAPopup();
  mac.asksWith(
    { takesOpensFor: undefined, keyMinutes: 90, askedMinutes: 60 },
    "first",
    records,
  );

  await popup.open();

  assert.deepEqual(popup.card().textsAt("first"), ["1시간 30분 동안 열려요"]);
  assert.deepEqual(popup.card().textsAt("records"), [
    "production",
    importantKey,
    "1시간 동안 열려요",
  ]);
});

test("names that hold markup are shown as they are written, without an element of theirs", async () => {
  const name = "<b>first</b>";
  const { device, popup } = await deviceWithAPopup([keyOf(name, "value")]);
  const mac = await macBeside(device, "<i>맥</i>");
  mac.asksWith({ program: "<img src=x>" }, name);

  await popup.open();

  const card = popup.card();
  const texts = card.texts();
  assert.equal(texts[0], "<i>맥</i>의 명령이 키를 쓰려고 해요");
  assert.equal(texts.includes("<img src=x>"), true);
  assert.equal(texts.includes(name), true);
  for (const tag of ["i", "img", "b"])
    assert.equal(card.element.querySelector(tag), null);
});

test("an environment that holds markup is shown as it is written, beside the time of the question", async () => {
  const environment = "<u>production</u>";
  const { mac, popup } = await deviceWithAPopup();
  mac.asksFor(keyAsked("first", environment));
  await pass(seconds.of(120));

  await popup.open();

  const card = popup.card();
  assert.equal(card.textsAt("first")[0], environment);
  assert.equal(card.texts().includes("2분 전"), true);
  assert.equal(card.element.querySelector("u"), null);
});

test("a key of a company has the name of the company and a key of the person none", async () => {
  const { mac, popup } = await popupInACompany((company) => [
    keyOf("first", "value", { company }),
    keyOf("second", "value"),
    keyOf("third", "value", { company: randomUUID() }),
  ]);
  mac.asksFor("first", "second");
  mac.asksFor("third");

  await popup.open();

  const [card, ofNoKnownCompany] = popup.shownCards();
  assert.deepEqual(card?.textsAt("first"), ["보기 회사", "8시간 동안 열려요"]);
  assert.deepEqual(card.textsAt("second"), ["8시간 동안 열려요"]);
  assert.deepEqual(ofNoKnownCompany?.textsAt("third"), [
    "알 수 없는 회사",
    "8시간 동안 열려요",
  ]);
});

test("a question that is not confirmed shows the sentence alone, without a button and nothing of the question, and is not answered", async () => {
  const { device, mac, popup } = await deviceWithAPopup();
  const another = await macBeside(device, "집 맥");
  const askOf = (changed: Partial<typeof mac.row>) =>
    macBeside(device, "다른 맥", changed);
  const outside = await askOf({});
  outside.asksFor("first");
  device.fake.personOf(device.pages.address).askingDevices.splice(-1, 1);
  (await askOf({ seal: another.row.seal })).asksFor("first");
  (await askOf({ description: "AAAA" })).asksFor("first");
  mac.asks(another.sealed(questionOf([keyAsked("first")], mac.now())));
  mac.asks(mac.sealedText("claude first"));
  mac.asksWith({ keyMinutes: 0 }, "first");

  await popup.openForAPress();

  assert.deepEqual(
    popup.shownCards().map((card) => card.texts()),
    Array.from({ length: 6 }, () => [notConfirmed]),
  );
  for (const { element } of popup.shownCards())
    for (const button of element.querySelectorAll("button")) button.click();
  await settled();
  assert.deepEqual(popup.puts(), []);
  assert.deepEqual(popup.sentToTheHost, []);
});

for (const [name, entries, asked, sentence] of [
  [
    "a key that is missing",
    keysOfTheVault(),
    ["first", "absent"],
    "이 기기의 금고에 absent 키가 없어요",
  ],
  [
    "an environment that is missing",
    keysOfTheVault(),
    [keyAsked("records", "staging")],
    "이 기기의 금고에 records (staging) 키가 없어요",
  ],
  [
    "a value",
    [keyOf("database", "value", { url: "", scheme: "variable" })],
    ["database"],
    "이 기기의 금고에 database 키가 없어요",
  ],
  [
    "two keys of one name",
    [...keysOfTheVault(), keyOf("first", "another")],
    ["first"],
    "이 기기의 금고에 first 키가 여러 개예요",
  ],
  [
    "two keys of one name and one environment",
    [
      ...keysOfTheVault(),
      keyOf("records", "another", { environment: "production" }),
    ],
    [records],
    "이 기기의 금고에 records (production) 키가 여러 개예요",
  ],
] as const)
  test(`${name} is told at the key, with \`이유 보내기\` in the place of \`승인\``, async () => {
    const { mac, popup } = await deviceWithAPopup([...entries]);
    mac.asksFor(...asked);

    await popup.open();

    assert.equal(popup.card().texts().includes(sentence), true);
    assert.deepEqual(popup.card().buttons(), reasonsOfACard);
  });

test("a server from before the approvals leaves the popup without a card and without a message", async () => {
  const { fake, mac, popup } = await deviceWithAPopup();
  mac.asksFor("first");
  const answers = [
    { line: lineOfTheApprovals, status: 404, body: {} },
    { line: lineOfTheApprovals, status: 503, body: {} },
    {
      line: lineOfTheApprovals,
      status: 200,
      body: { approvals: [{ id: randomUUID(), askingDevice: mac.id }] },
    },
    { line: "GET /api/asking-devices", status: 503, body: {} },
  ] as const;
  for (const { line, status, body } of answers) {
    fake.next(line, { kind: "answer", acting: false, status, body });

    await popup.open();

    assert.deepEqual(popup.texts(), []);
    popup.close();
  }
  for (const line of [lineOfTheApprovals, "GET /api/asking-devices"]) {
    fake.next(line, { kind: "lost", acting: false });

    await popup.open();

    assert.deepEqual(popup.texts(), []);
    popup.close();
  }
});
