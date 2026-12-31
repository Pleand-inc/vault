import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";

import { answerWithTheSettings } from "chrome-vault/src/settings-of-the-keys";
import {
  computer,
  device,
  fake,
  further,
  icon,
  network,
} from "chrome-vault/test/background-of-a-device";
import {
  connectionToAFurtherAccountOn,
  copyOpened,
} from "chrome-vault/test/copies-for-a-mac";
import { settingsWith } from "chrome-vault/test/fake-settings-of-the-keys";
import {
  confirmedOn,
  hoursOfTheStart,
  readOn,
} from "chrome-vault/test/followed-settings";
import { listedAt, loginOf, shop } from "chrome-vault/test/logins-of-a-device";
import { MacOfTheTests } from "chrome-vault/test/mac-of-the-tests";
import {
  answerTheQuestion,
  answersOfACard,
  keyOf,
  macBeside,
  reasonsOfACard,
} from "chrome-vault/test/popup-of-a-device";
import {
  FurtherAccountOfADevice,
  addressAtHome,
} from "chrome-vault/test/two-accounts";
import {
  bothHold,
  endAndLearnOfIt,
  endOnTheServer,
  holdTheAnswersOf,
  home,
  linesAfterALock,
  linesAfterAnUnlock,
  nameOfOne,
  nameOfOther,
  one,
  openThePopup,
  openThePopupForAPress,
  other,
  pass,
  serverAtHome,
  startAgain,
  valueAtHome,
  valueAtWork,
  valuesGivenTo,
} from "chrome-vault/test/two-connected-accounts";
import { seconds } from "code-checks/values/time";

const approved = "승인했어요";
const oneHour = "1시간 동안 열려요";
const theConnectionEnded = "이 기기의 연결이 끊겼어요";
const theConnectionAtHomeEnded = `${theConnectionEnded} (${addressAtHome})`;

const textsNaming = (element: Element, attribute: string) =>
  element
    .getAttribute(attribute)
    ?.split(" ")
    .map((id) => document.getElementById(id)?.textContent);

const aMonthWaitsAtHome = () =>
  readOn(
    home.holder(),
    answerWithTheSettings.parse({
      person: settingsWith({ usual: [30, "day"] }),
      companies: [],
    }),
  );

const accountsOf = (copies: ReturnType<MacOfTheTests["copies"]>) =>
  copies.map(({ furtherVault }) => furtherVault ?? null);

beforeEach(startAgain);

test("a key of one name in both files is given to each Mac from the file of its account", async () => {
  const atWork = one.asksFor("first");
  const atHome = other.asksFor("first");
  const popup = await openThePopupForAPress();

  await popup.cardOf(nameOfOne).press("승인");
  await popup.cardOf(nameOfOther).press("승인");

  assert.deepEqual(valuesGivenTo(one, atWork), [valueAtWork]);
  assert.deepEqual(valuesGivenTo(other, atHome), [valueAtHome]);
});

test("a key that the file of the other account alone holds is none that this account can give", async () => {
  await bothHold([keyOf("panel", valueAtWork)], []);
  other.asksFor("panel");

  const card = (await openThePopupForAPress()).cardOf(nameOfOther);

  assert.ok(card.texts().includes("이 기기의 금고에 panel 키가 없어요"));
  assert.deepEqual(card.buttons(), reasonsOfACard);
});

test("a card for a login lists and gives the login of the file of its account alone", async () => {
  const atHome = loginOf("집", shop, { username: "at home" });
  await bothHold([loginOf("회사", shop, { username: "at work" })], [atHome]);
  const approval = other.asksForALogin(shop);
  const popup = await openThePopupForAPress();
  assert.deepEqual(popup.cardOf(nameOfOther).logins(), [listedAt(atHome)]);

  await popup.cardOf(nameOfOther).press("승인");

  assert.equal(other.loginGivenTo(approval)["password"], atHome.password);
});

test("a further account shows and answers its approvals while the first account is not connected", async () => {
  await endAndLearnOfIt(device);
  const approval = other.asksFor("first");
  await linesAfterALock();
  await linesAfterAnUnlock();
  assert.equal(icon.text, "1");
  const popup = await openThePopupForAPress();

  await popup.cardOf(nameOfOther).press("승인");

  assert.deepEqual(valuesGivenTo(other, approval), [valueAtHome]);
});

test("each of two further accounts gives the key of its own file", async () => {
  const another = new FurtherAccountOfADevice(device, further, {
    fake: serverAtHome,
    address: "another@home.example",
  });
  await another.hold([keyOf("third", "value of third")]);
  await another.connect();
  const nameOfTheThird = "셋째 맥";
  const third = await macBeside(another, nameOfTheThird);
  const ofTheOther = other.asksFor("first");
  const ofTheThird = third.asksFor("third");
  const popup = await openThePopupForAPress([home, another]);

  await popup.cardOf(nameOfOther).press("승인");
  await popup.cardOf(nameOfTheThird).press("승인");

  assert.deepEqual(valuesGivenTo(other, ofTheOther), [valueAtHome]);
  assert.deepEqual(valuesGivenTo(third, ofTheThird), ["value of third"]);
});

test("each card tells how long the settings of its account let a key stay open", async () => {
  other.personSets({ usual: [1, "hour"] });
  one.asksFor("first");
  other.asksFor("first");

  const popup = await openThePopup();

  assert.ok(popup.cardOf(nameOfOne).texts().includes(hoursOfTheStart));
  assert.ok(popup.cardOf(nameOfOther).texts().includes(oneHour));
});

test("a looser setting that was confirmed for the further account counts on its card alone", async () => {
  other.personSets({ usual: [30, "day"] });
  await aMonthWaitsAtHome();
  await confirmedOn(home.holder());
  one.asksFor("first");
  other.asksFor("first");

  const popup = await openThePopup();

  assert.ok(popup.cardOf(nameOfOne).texts().includes(hoursOfTheStart));
  assert.ok(popup.cardOf(nameOfOther).texts().includes("30일 동안 열려요"));
});

test("a Mac that is ended from its card is ended for its account alone", async () => {
  one.asksFor("first");
  other.asksFor("first");
  const popup = await openThePopupForAPress();
  const shown = popup.cardOf(nameOfOne).texts();

  await popup.cardOf(nameOfOther).press("명령 연결 끊기");
  await answerTheQuestion("confirm");

  assert.notEqual(other.row.endedAt, null);
  assert.equal(one.row.endedAt, null);
  assert.deepEqual(popup.cardOf(nameOfOne).texts(), shown);
});

test("a looser setting that waits for a further account alone is told in the popup", async () => {
  await aMonthWaitsAtHome();

  const popup = await openThePopup();

  assert.deepEqual(popup.textsOfTheChangedSettings(), [
    "키 확인 설정이 바뀌었어요",
    "바뀐 설정 보기",
  ]);
});

for (const { silent, mac, name } of [
  { silent: fake, mac: other, name: nameOfOther },
  { silent: serverAtHome, mac: one, name: nameOfOne },
])
  test(`the card of ${name} is shown and pressed while the server of the other account gives no answer`, async () => {
    holdTheAnswersOf(silent);
    mac.asksFor("first");
    const popup = await openThePopup();
    await pass(seconds.of(2));

    await popup.cardOf(name).press("승인");

    assert.equal(popup.cardOf(name).sentence(), approved);
  });

test("a card from before a lock is not shown after an unlock while its server is away", async () => {
  one.asksFor("first");
  other.asksFor("first");
  const popup = await openThePopup();
  assert.deepEqual(popup.macs(), [nameOfOne, nameOfOther]);
  mock.timers.reset();
  await linesAfterALock();
  network.servers.length = 0;

  await linesAfterAnUnlock();

  assert.deepEqual((await openThePopup()).macs(), []);
});

test("a card of the first account whose server answers late stands below the one that is shown", async () => {
  const release = holdTheAnswersOf(fake);
  one.asksFor("first");
  other.asksFor("first");
  const popup = await openThePopup();
  assert.deepEqual(popup.macs(), [nameOfOther]);

  await release();

  assert.deepEqual(popup.macs(), [nameOfOther, nameOfOne]);
});

test("a card of a further account begins with the name of the account, also when its Mac is not confirmed, and one of the first account shows no name", async () => {
  one.asksFor("first");
  other.asksFor("first");
  other.asks(other.sealedText("not a question"));

  const popup = await openThePopup();

  assert.deepEqual(
    popup
      .cards()
      .map((card) => card.texts().filter((text) => text.includes("@")))
      .toSorted((some, more) => some.length - more.length),
    [[], [addressAtHome], [addressAtHome]],
  );
  for (const card of popup.cards())
    assert.equal(card.texts().indexOf(addressAtHome) > 0, false);
});

test("a card and its buttons are named by who asks, and those of a further account by the account before it", async () => {
  one.asksFor("first");
  other.asksFor("first");

  const popup = await openThePopup();

  for (const [name, account] of [
    [nameOfOne, []],
    [nameOfOther, [addressAtHome]],
  ] as const) {
    const card = popup.cardOf(name);
    const expected = [...account, `${name}의 명령이 키를 쓰려고 해요`];
    assert.deepEqual(textsNaming(card.element, "aria-labelledby"), expected);
    for (const text of answersOfACard)
      assert.deepEqual(
        textsNaming(card.button(text), "aria-describedby"),
        expected,
      );
  }
});

test("a press on a card of a further account that was ended puts the sentence with its name in the place of that card, and the card that is left takes no press for a second", async () => {
  other.asksFor("first");
  const popup = await openThePopup();
  const approval = one.asksFor("first");
  await pass(seconds.of(6));
  endOnTheServer(home);

  await popup.cardOf(nameOfOther).press("승인");

  const card = popup.cardOf(nameOfOne);
  assert.deepEqual(popup.texts(), [theConnectionAtHomeEnded, ...card.texts()]);
  await card.press("승인");
  assert.equal(approval.state, "waits");

  await pass(seconds.of(2));
  await card.press("승인");

  assert.equal(card.sentence(), approved);
});

test("the end of the connection of the first account leaves the card of the further one", async () => {
  one.asksFor("first");
  const popup = await openThePopup();
  other.asksFor("first");
  await pass(seconds.of(6));
  endOnTheServer(device);

  await pass(seconds.of(6));

  const card = popup.cardOf(nameOfOther);
  assert.deepEqual(popup.texts(), [theConnectionEnded, ...card.texts()]);
  assert.deepEqual(card.buttons(), answersOfACard);
});

test("an opening of the popup hands the settings of each account over that the commands of the Mac are connected to", async () => {
  const mac = new MacOfTheTests();
  computer.mac = mac;
  connectionToAFurtherAccountOn(mac, home);
  await openThePopup();
  const besideTheFurtherAlone = await mac.copiesOnceThereAre(1);
  mac.holdsTheConnectionOf(fake.settings.address, one.person().id);

  await openThePopup();

  const [, ...besideBoth] = await mac.copiesOnceThereAre(3);
  assert.deepEqual(accountsOf(besideTheFurtherAlone), [home.id]);
  assert.deepEqual(new Set(accountsOf(besideBoth)), new Set([null, home.id]));
});

test("a setting that changed on the server of a further account while its card stands is handed over once, for that account", async () => {
  const mac = new MacOfTheTests();
  computer.mac = mac;
  mac.holdsTheConnectionOf(fake.settings.address, one.person().id);
  connectionToAFurtherAccountOn(mac, home);
  other.asksFor("first");
  await openThePopup();
  await mac.copiesOnceThereAre(2);

  other.personSets({ usual: [1, "hour"] });
  await pass(seconds.of(15));

  const [, , copy] = await mac.copiesOnceThereAre(3);
  assert.equal(copy?.furtherVault, home.id);
  assert.deepEqual(copyOpened(home.holder(), copy), {
    person: settingsWith({ usual: [1, "hour"] }),
    companies: [],
  });
});
