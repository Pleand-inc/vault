import assert from "node:assert/strict";
import { test } from "node:test";

import { answeredWith, lost } from "chrome-vault/test/account-pages";
import {
  absent,
  listedAt,
  loginOf,
  loginsOfTheVault,
  mail,
  ofTheCustomers,
  ofTheMail,
  ofTheShop,
  ofTheWork,
  openedAtALogin,
  openedInACompanyWithoutItsName,
  shop,
} from "chrome-vault/test/logins-of-a-device";
import type { MatchingDevice } from "chrome-vault/test/match-devices";
import {
  answersOfACard,
  deviceWithAPopup,
  keyOf,
  nameOfACompany,
  pass,
  reasonsOfACard,
} from "chrome-vault/test/popup-of-a-device";
import type { PopupOfADevice } from "chrome-vault/test/popup-of-a-device";
import { seconds } from "code-checks/values/time";

const pickALogin = "채울 계정을 골라 주세요";
const theVaultChanged =
  "금고가 바뀌어서 아무것도 보내지 않았어요. 계정을 확인하고 다시 눌러 주세요";
const answerTo = "PUT /api/approvals/*";
const halfASecond = seconds.of(0.5);
const untilTheNextLook = seconds.of(5);

interface Changed {
  device: MatchingDevice;
  bringTheName: () => Promise<void>;
}

test("`승인` at two logins takes a press only after a pick, and gives the picked login", async () => {
  const { mac, popup, approval } = await openedAtALogin(mail);
  const card = popup.card();
  assert.equal(card.texts().includes(pickALogin), true);
  assert.deepEqual(card.picked(), []);

  await card.press("승인");
  assert.deepEqual(popup.puts(), []);
  await card.pick("업무 메일");
  assert.equal(card.texts().includes(pickALogin), true);
  await card.press("승인");

  assert.equal(mac.loginGivenTo(approval)["password"], ofTheWork.password);
});

test("a second pick takes the place of the first", async () => {
  const { mac, popup, approval } = await openedAtALogin(mail);
  const card = popup.card();

  await card.pick("메일");
  await card.pick("업무 메일");
  assert.deepEqual(card.picked(), ["업무 메일"]);
  await card.press("승인");

  assert.equal(mac.loginGivenTo(approval)["password"], ofTheWork.password);
});

test("the one login of a site is given without a pick", async () => {
  const { mac, popup, approval } = await openedAtALogin(shop);
  assert.equal(popup.card().texts().includes(pickALogin), false);
  assert.equal(popup.card().control("본점").hidden, true);

  await popup.card().press("승인");

  assert.equal(mac.loginGivenTo(approval)["password"], ofTheShop.password);
});

test("a pick stays when another login comes, and is gone with its login", async () => {
  const { device, popup } = await openedAtALogin(mail);
  const card = popup.card();
  await card.pick("메일");

  await device.add(ofTheCustomers);
  await pass(untilTheNextLook);
  assert.deepEqual(card.names(), ["고객 메일", "메일", "업무 메일"]);
  assert.deepEqual(card.picked(), ["메일"]);

  await device.takeOut(ofTheMail.id);
  await pass(untilTheNextLook);
  assert.deepEqual(card.names(), ["고객 메일", "업무 메일"]);
  assert.deepEqual(card.picked(), []);
  await pass(seconds.of(1));
  assert.equal(card.isPressable("거절"), true);
  assert.equal(card.isPressable("승인"), false);
});

test("a pick stays with its login while another one goes and what the logins show changes", async () => {
  const opened = await openedInACompanyWithoutItsName(mail, (company) => [
    ofTheCustomers,
    ofTheMail,
    { ...ofTheWork, company },
  ]);
  const { device, popup } = opened;
  const card = popup.card();
  const { id } = ofTheWork;
  await card.pick("업무 메일");

  for (const [change, picked, listed] of [
    [
      () => device.takeOut(ofTheCustomers.id),
      "업무 메일",
      ["메일 one", "업무 메일 two 알 수 없는 회사"],
    ],
    [
      () => device.change(ofTheMail.id, { title: "하늘 메일" }),
      "업무 메일",
      ["업무 메일 two 알 수 없는 회사", "하늘 메일 one"],
    ],
    [
      () => device.change(id, { title: "회사 메일", username: "third" }),
      "회사 메일",
      ["하늘 메일 one", "회사 메일 third 알 수 없는 회사"],
    ],
    [
      () => opened.bringTheName(),
      "회사 메일",
      ["하늘 메일 one", `회사 메일 third ${nameOfACompany}`],
    ],
  ] as const) {
    await change();
    await pass(untilTheNextLook);

    assert.deepEqual(
      card.logins().map((texts) => texts.join(" ")),
      listed,
    );
    assert.deepEqual(card.picked(), [picked]);
  }
});

test("a match that takes the picked login out while its answer is sent leaves it picked", async () => {
  const { device, popup } = await openedAtALogin(mail);
  const card = popup.card();
  await card.pick("메일");
  const { release } = popup.holdEach(/^PUT /u);
  await card.press("승인");
  await device.takeOut(ofTheMail.id);
  await card.pick("업무 메일");
  assert.deepEqual(card.picked(), ["메일"]);

  await pass(seconds.of(8));
  assert.deepEqual(card.picked(), ["메일"]);
  await release();

  assert.equal(card.sentence(), "승인했어요");
  assert.deepEqual(card.picked(), ["메일"]);
});

for (const [button, picks, sentence] of [
  ["승인", ["메일"], "승인했어요"],
  ["거절", [], "거절했어요"],
] as const)
  test(`a card whose ${button} the server took takes no further pick`, async () => {
    const { popup } = await openedAtALogin(mail);
    const card = popup.card();
    for (const name of picks) await card.pick(name);
    await card.press(button);
    await pass(seconds.of(2));

    await card.pick("업무 메일");

    assert.equal(card.sentence(), sentence);
    assert.deepEqual(card.picked(), picks);
  });

test("a card whose answer was lost keeps its pick and sends the bytes of that answer again", async () => {
  const { fake, popup } = await openedAtALogin(mail);
  const card = popup.card();
  await card.pick("메일");
  fake.next(answerTo, lost);
  await card.press("승인");
  await pass(seconds.of(2));

  await card.pick("업무 메일");
  assert.deepEqual(card.picked(), ["메일"]);
  await card.press("승인");

  const [one, other] = popup.puts().map(({ text }) => text);
  assert.equal(popup.puts().length, 2);
  assert.equal(other, one);
  assert.deepEqual(card.picked(), ["메일"]);
});

test("a card whose answer the server did not take gives the login that is picked after it", async () => {
  const { fake, mac, popup, approval } = await openedAtALogin(mail);
  const card = popup.card();
  await card.pick("메일");
  fake.next(answerTo, answeredWith(503));
  await card.press("승인");

  await card.pick("업무 메일");
  await card.press("승인");

  assert.equal(popup.puts().length, 2);
  assert.equal(mac.loginGivenTo(approval)["password"], ofTheWork.password);
});

for (const [name, change, listed, buttons] of [
  [
    "a second login came",
    ({ device }) => device.add(loginOf("지점", shop, { username: "branch" })),
    ["본점 main 알 수 없는 회사", "지점 branch"],
    answersOfACard,
  ],
  [
    "the login went",
    ({ device }) => device.takeOut(ofTheShop.id),
    [],
    reasonsOfACard,
  ],
  [
    "the user name changed",
    ({ device }) => device.change(ofTheShop.id, { username: "other" }),
    ["본점 other 알 수 없는 회사"],
    answersOfACard,
  ],
  [
    "the title changed",
    ({ device }) => device.change(ofTheShop.id, { title: "지점" }),
    ["지점 main 알 수 없는 회사"],
    answersOfACard,
  ],
  [
    "the name of the company came",
    ({ bringTheName }) => bringTheName(),
    [`본점 main ${nameOfACompany}`],
    answersOfACard,
  ],
] satisfies [string, (changed: Changed) => Promise<void>, string[], string[]][])
  test(`\`승인\` after ${name} under the card sends nothing and draws the card anew`, async () => {
    const opened = await openedInACompanyWithoutItsName(shop, (company) => [
      { ...ofTheShop, company },
    ]);
    const card = opened.popup.card();
    await change({
      device: opened.device,
      bringTheName: () => opened.bringTheName(),
    });

    await card.press("승인");

    assert.deepEqual(opened.popup.puts(), []);
    assert.equal(card.sentence(), theVaultChanged);
    assert.deepEqual(
      card.logins().map((texts) => texts.join(" ")),
      listed,
    );
    assert.deepEqual(card.picked(), []);
    assert.deepEqual(card.buttons(), buttons);
  });

test("`이유 보내기` after a login for the site came sends nothing, and the card then lists it with `승인`", async () => {
  const { device, popup } = await openedAtALogin(absent);
  const came = loginOf("새 계정", absent);
  await device.add(came);

  await popup.card().press("이유 보내기");

  assert.deepEqual(popup.puts(), []);
  assert.equal(popup.card().sentence(), theVaultChanged);
  assert.deepEqual(popup.card().logins(), [listedAt(came)]);
  assert.deepEqual(popup.card().buttons(), answersOfACard);
});

test("neither a login nor a button of a card has the focus at the opening", async () => {
  const { popup } = await openedAtALogin(mail);

  const { element } = popup.card();
  for (const tag of ["input", "button"])
    assert.equal(
      [...element.querySelectorAll(tag)].some(
        (each) => each === document.activeElement,
      ),
      false,
    );
});

test("a card of two logins takes the focus from no field, and its login keeps the focus when the other one changes its place", async () => {
  const { device, mac, popup } = await deviceWithAPopup(loginsOfTheVault);
  await popup.open();
  const field = document.querySelector<HTMLElement>("#search");
  assert.ok(field);
  field.focus();
  mac.asksForALogin(mail);
  await pass(untilTheNextLook);
  const login = popup.card().control("메일");
  assert.equal(document.activeElement, field);

  login.focus();
  await device.change(ofTheWork.id, { title: "가 메일" });
  await pass(untilTheNextLook);

  assert.deepEqual(popup.card().names(), ["가 메일", "메일"]);
  assert.equal(document.activeElement, login);
});

test("a card takes no pick for a second after a login came", async () => {
  const { device, popup } = await openedAtALogin(mail);
  const card = popup.card();
  await device.add(ofTheCustomers);
  await pass(seconds.of(4));

  await card.pick("고객 메일");
  await pass(halfASecond);
  await card.pick("고객 메일");
  assert.deepEqual(card.picked(), []);
  await pass(halfASecond);
  await card.pick("고객 메일");

  assert.deepEqual(card.picked(), ["고객 메일"]);
});

async function takesNoApprovalForASecond(
  popup: PopupOfADevice,
  change: () => Promise<void>,
) {
  assert.equal(popup.card().isPressable("거절"), true);
  await change();
  await pass(seconds.of(4));

  await popup.card().press("승인");
  await pass(halfASecond);
  await popup.card().press("승인");
  assert.deepEqual(popup.puts(), []);
  await pass(halfASecond);
  await popup.card().press("승인");

  assert.equal(popup.card().sentence(), "승인했어요");
}

test("a card takes no `승인` for a second after one of its two logins went", async () => {
  const { device, popup } = await openedAtALogin(mail);

  await takesNoApprovalForASecond(popup, () => device.takeOut(ofTheWork.id));

  assert.deepEqual(popup.card().names(), ["메일"]);
});

for (const [name, change] of [
  ["title", ({ device }) => device.change(ofTheShop.id, { title: "새 본점" })],
  [
    "user name",
    ({ device }) => device.change(ofTheShop.id, { username: "other" }),
  ],
  ["name of a company", ({ bringTheName }) => bringTheName()],
] satisfies [string, (changed: Changed) => Promise<void>][])
  test(`a card takes no \`승인\` for a second after its login got another ${name}`, async () => {
    const opened = await openedInACompanyWithoutItsName(shop, (company) => [
      { ...ofTheShop, company },
    ]);

    await takesNoApprovalForASecond(opened.popup, () =>
      change({
        device: opened.device,
        bringTheName: () => opened.bringTheName(),
      }),
    );
  });

test("a card takes no pick in its first second", async () => {
  const { mac, popup } = await deviceWithAPopup(loginsOfTheVault);
  mac.asksForALogin(mail);
  await popup.open();
  const card = popup.card();

  await card.pick("메일");
  await pass(halfASecond);
  await card.pick("메일");
  assert.deepEqual(card.picked(), []);
  await pass(halfASecond);
  await card.pick("메일");

  assert.deepEqual(card.picked(), ["메일"]);
});

test("a card that got two logins and `승인` in the place of `이유 보내기` takes no pick for a second", async () => {
  const { device, popup } = await openedAtALogin(absent);
  const card = popup.card();
  await device.add(loginOf("하나", absent), loginOf("둘", absent));
  await pass(seconds.of(4));
  assert.deepEqual(card.buttons(), answersOfACard);

  await card.pick("둘");
  assert.deepEqual(card.picked(), []);
  await pass(seconds.of(1));
  await card.pick("둘");

  assert.deepEqual(card.picked(), ["둘"]);
});

for (const [name, change] of [
  ["a login came to", (device) => device.add(ofTheCustomers)],
  ["a login went from", (device) => device.takeOut(ofTheWork.id)],
] satisfies [string, (device: MatchingDevice) => Promise<void>][])
  test(`a card takes no press for a second after ${name} the card above it`, async () => {
    const { device, mac, popup } = await deviceWithAPopup([
      keyOf("first", "value of first"),
      ...loginsOfTheVault,
    ]);
    mac.asksForALogin(mail);
    mac.asksFor("first");
    await popup.openForAPress();
    const below = popup.card(1);
    assert.equal(below.isPressable("승인"), true);
    await change(device);
    await pass(seconds.of(4));

    await below.press("승인");
    assert.deepEqual(popup.puts(), []);
    await pass(seconds.of(1));
    await below.press("승인");

    assert.equal(below.sentence(), "승인했어요");
  });
