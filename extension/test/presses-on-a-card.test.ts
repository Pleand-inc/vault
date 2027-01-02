import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import {
  companyNotKeptYet,
  keepTheCompanies,
} from "chrome-vault/src/kept-companies";
import type { Entry } from "chrome-vault/src/vault";
import {
  answeredAfterActingWith,
  answeredWith,
  lost,
  lostAfterActing,
} from "chrome-vault/test/account-pages";
import { answerOpenedByNode, keyAsked } from "chrome-vault/test/asking-mac";
import { bytesAskedAs } from "chrome-vault/test/fake-server";
import { entryOf } from "chrome-vault/test/match-devices";
import type { MatchingDevice } from "chrome-vault/test/match-devices";
import {
  answerTheQuestion,
  answersOfACard,
  deviceWithAPopup,
  keyOf,
  keysOfTheVault,
  lineOfTheApprovals,
  lineOfTheMacs,
  macBeside,
  nameOfACompany,
  pass,
  popupBeforeTheNameOfACompany,
  popupInACompany,
  questionShown,
  reasonsOfACard,
} from "chrome-vault/test/popup-of-a-device";
import { seconds } from "code-checks/values/time";

const away = "지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요";
const theVaultChanged =
  "금고나 키 확인 설정이 바뀌어서 아무것도 보내지 않았어요. 키를 확인하고 다시 눌러 주세요";
const isOver = "이미 끝난 요청이에요";
const mayHaveArrived =
  "이미 끝난 요청이에요. 앞서 보낸 답이 전해졌을 수 있어요";
const reasonsEndIt =
  "키가 하나씩 있는 다른 기기에서는 승인할 수 있어요. 이유를 보내면 이 요청은 끝나요";
const firstIsMissing = "이 기기의 금고에 first 키가 없어요";
const firstIsThereTwice = "이 기기의 금고에 first 키가 여러 개예요";
const eachPut = /^PUT /u;
const halfASecond = seconds.of(0.5);

type Opened = Awaited<ReturnType<typeof deviceWithAPopup>>;

async function openedAtACard(entries: Entry[], ...names: string[]) {
  const opened = await deviceWithAPopup(entries);
  const approval = opened.mac.asksFor(...names);
  await opened.popup.openForAPress();
  return { ...opened, approval };
}

const openedFor = (...names: string[]) =>
  openedAtACard(keysOfTheVault(), ...names);

const answerIn = ({ text }: { text: string }) => text;

const endsTheMac = async ({ popup }: Pick<Opened, "popup">, at = 0) => {
  await popup.card(at).press("명령 연결 끊기");
  await answerTheQuestion("confirm");
};

test("`승인` gives each key of the question from the vault, and no other key and no login of that name", async () => {
  const { mac, popup } = await deviceWithAPopup([
    ...keysOfTheVault(),
    keyOf("records", "value of staging", { environment: "staging" }),
    entryOf("records", "password of a login"),
  ]);
  const approval = mac.asksFor("first", keyAsked("records", "production"));
  await popup.openForAPress();

  await popup.card().press("승인");

  assert.deepEqual(Object.keys(mac.opened(approval)), ["keys"]);
  assert.deepEqual(
    mac.keysGivenTo(approval).map((key) => key["password"]),
    ["value of first", "value of records"],
  );
  assert.equal(popup.card().sentence(), "승인했어요");
  assert.equal(popup.puts().length, 1);
});

test("one press of `승인` for two keys sends one request while the popup stays open", async () => {
  const { mac, popup, approval } = await openedFor("first", "second");

  await popup.card().press("승인");
  await pass(seconds.of(15));
  popup.close();

  assert.equal(popup.puts().length, 1);
  assert.deepEqual(
    mac.keysGivenTo(approval).map((key) => key["name"]),
    ["first", "second"],
  );
});

test("a question that the server changed under its id gets the answer of the question that the card showed", async () => {
  const { mac, popup, approval } = await openedFor("first");
  const shown = approval.question;
  approval.question = mac.asksFor("second").question;
  await pass(seconds.of(6));

  await popup.card().press("승인");

  const answer = approval.answer ?? "";
  assert.throws(() => mac.opened(approval));
  assert.doesNotMatch(
    answerOpenedByNode(answer, {
      ...mac.placeOf(approval),
      question: shown,
    }),
    /second/u,
  );
});

for (const [name, places, marks] of [
  [
    "from the person to a company",
    (company) => ({ before: {}, after: { company } }),
    [nameOfACompany],
  ],
  [
    "from a company to the person",
    (company) => ({ before: { company }, after: {} }),
    [],
  ],
] satisfies [
  string,
  (company: string) => { before: Partial<Entry>; after: Partial<Entry> },
  string[],
][])
  test(`a key that moved ${name} counts once, with its new value`, async () => {
    const { mac, popup } = await popupInACompany((company) => {
      const { before, after } = places(company);
      const moved = keyOf("first", "new value", after);
      return [
        keyOf("first", "old value", { ...before, movedTo: moved.id }),
        moved,
      ];
    });
    const approval = mac.asksFor("first");
    await popup.openForAPress();
    const card = popup.card();
    assert.deepEqual(card.buttons(), answersOfACard);
    assert.deepEqual(card.textsAt("first"), [...marks, "8시간 동안 열려요"]);

    await card.press("승인");

    assert.deepEqual(
      mac.keysGivenTo(approval).map((key) => key["password"]),
      ["new value"],
    );
  });

test("`승인` gives a key whose mark of a move names no entry of the vault", async () => {
  const { mac, popup, approval } = await openedAtACard(
    [keyOf("first", "value of first", { movedTo: randomUUID() })],
    "first",
  );
  assert.deepEqual(popup.card().buttons(), answersOfACard);

  await popup.card().press("승인");

  assert.deepEqual(
    mac.keysGivenTo(approval).map((key) => [key["name"], key["password"]]),
    [["first", "value of first"]],
  );
});

test("two keys that name each other as the one that they moved to count as two", async () => {
  const one = keyOf("first", "one");
  const other = keyOf("first", "other", { movedTo: one.id });
  const { popup } = await openedAtACard(
    [{ ...one, movedTo: other.id }, other],
    "first",
  );

  assert.equal(popup.card().texts().includes(firstIsThereTwice), true);
});

for (const [name, change, sentence] of [
  [
    "came a second time into the vault",
    ({ device }) => device.add(keyOf("first", "another")),
    firstIsThereTwice,
  ],
  [
    "was taken out of the vault",
    ({ device }) => device.hold([]),
    firstIsMissing,
  ],
] satisfies [string, (opened: Opened) => Promise<void>, string][])
  test(`\`승인\` for a key that ${name} under the card sends nothing and draws the card anew`, async () => {
    const opened = await openedFor("first");
    const { popup } = opened;
    await change(opened);

    await popup.card().press("승인");

    assert.deepEqual(popup.puts(), []);
    assert.equal(popup.card().sentence(), theVaultChanged);
    assert.deepEqual(popup.card().buttons(), reasonsOfACard);
    assert.equal(popup.card().texts().includes(sentence), true);
  });

for (const [name, change, texts] of [
  [
    "became an asked key",
    ({ device, id }) => device.change(id, { level: "asked" }),
    ["알 수 없는 회사", "중요한 키", "15분 동안 열려요"],
  ],
  [
    "got the name of its company",
    ({ device, company }) =>
      keepTheCompanies(device.holder(), {
        [company]: companyNotKeptYet(nameOfACompany),
      }),
    [nameOfACompany, "8시간 동안 열려요"],
  ],
] satisfies [
  string,
  (held: {
    device: MatchingDevice;
    id: string;
    company: string;
  }) => Promise<void>,
  string[],
][])
  test(`\`승인\` for a key that ${name} under the card sends nothing and draws the card anew`, async () => {
    const first = keyOf("first", "value of first");
    const { company, device, mac, popup } = await popupBeforeTheNameOfACompany(
      (id) => [{ ...first, company: id }],
    );
    mac.asksFor("first");
    await popup.openForAPress();
    await change({ device, id: first.id, company: company.id });

    await popup.card().press("승인");

    assert.deepEqual(popup.puts(), []);
    assert.equal(popup.card().sentence(), theVaultChanged);
    assert.deepEqual(popup.card().buttons(), answersOfACard);
    assert.deepEqual(popup.card().textsAt("first"), texts);
  });

test("`이유 보내기` for a key that came into the vault under the card sends nothing, and the card then has `승인`", async () => {
  const { device, mac, popup, approval } = await openedFor("absent");
  await device.add(keyOf("absent", "value of absent"));

  await popup.card().press("이유 보내기");

  assert.deepEqual(popup.puts(), []);
  assert.equal(popup.card().sentence(), theVaultChanged);
  assert.deepEqual(popup.card().buttons(), answersOfACard);

  await pass(seconds.of(1));
  await popup.card().press("승인");

  assert.deepEqual(
    mac.keysGivenTo(approval).map((key) => key["name"]),
    ["absent"],
  );
});

test("`승인` gives the value that the vault holds at the press", async () => {
  const { device, mac, popup, approval } = await openedFor("first");
  await device.hold([keyOf("first", "changed value")]);

  await popup.card().press("승인");

  assert.deepEqual(
    mac.keysGivenTo(approval).map((key) => key["password"]),
    ["changed value"],
  );
});

test("`이유 보내기` sends one answer with the reason of each key that cannot be given and nothing of the others", async () => {
  const { mac, popup } = await deviceWithAPopup([
    ...keysOfTheVault(),
    keyOf("second", "another value"),
  ]);
  const approval = mac.asksFor(
    "first",
    "second",
    keyAsked("records", "staging"),
  );
  await popup.openForAPress();

  await popup.card().press("이유 보내기");

  assert.equal(popup.puts().length, 1);
  assert.deepEqual(mac.opened(approval), {
    notGiven: [
      { name: "second", environment: null, reason: "two-keys" },
      { name: "records", environment: "staging", reason: "no-key" },
    ],
  });
  assert.equal(popup.card().sentence(), "이유를 보냈어요");
});

test("a card with `이유 보내기` says that the press ends the request, which ends it on the other device whose card did not say it", async () => {
  const { mac, popup, furtherPopup } = await deviceWithAPopup();
  const other = await furtherPopup([keyOf("third", "value of third")]);
  mac.asksFor("third");
  await popup.openForAPress();
  await other.open();
  assert.equal(popup.card().texts().includes(reasonsEndIt), true);
  assert.equal(other.card().texts().includes(reasonsEndIt), false);

  await popup.card().press("이유 보내기");
  await pass(seconds.of(7));

  assert.equal(other.card().sentence(), isOver);
});

for (const name of ["first", "absent"])
  test(`\`거절\` at a question for ${name} sends one answer null and says so`, async () => {
    const { popup, approval } = await openedFor(name);

    await popup.card().press("거절");

    assert.deepEqual(popup.puts().map(answerIn), ['{"answer":null}']);
    assert.equal(approval.state, "refused");
    assert.equal(popup.card().sentence(), "거절했어요");
  });

test("`명령 연결 끊기` asks the question of the page of the account, and `연결 끊기` ends the Mac without an answer", async () => {
  const { mac, popup } = await openedFor("first");

  await popup.card().press("명령 연결 끊기");

  assert.deepEqual(questionShown(), [
    "작업실 맥의 명령 연결을 끊을까요? 다시 쓰려면 그 컴퓨터에서 새로 연결해야 해요",
    "연결 끊기",
    "취소",
  ]);
  assert.deepEqual(popup.ends(), []);

  await answerTheQuestion("confirm");

  assert.equal(popup.ends().length, 1);
  assert.notEqual(mac.row.endedAt, null);
  assert.deepEqual(popup.puts(), []);
  assert.equal(popup.card().sentence(), "작업실 맥의 명령 연결을 끊었어요");
  assert.deepEqual(popup.card().buttons(), []);
});

test("an end from one card takes the buttons of each card of that Mac and of no other", async () => {
  const { device, mac, popup } = await deviceWithAPopup();
  const home = await macBeside(device, "집 맥");
  mac.asksFor("first");
  mac.asksFor("absent");
  home.asksFor("second");
  await popup.openForAPress();
  popup.holdEach(/^GET /u);

  await endsTheMac({ popup }, 1);

  assert.deepEqual(
    popup.shownCards().map((card) => card.buttons()),
    [[], [], answersOfACard],
  );
});

test("`취소` at the question sends nothing and leaves the card as it was", async () => {
  const { popup } = await openedFor("first");
  const before = popup.card().texts();
  const asked = popup.asked().length;

  await popup.card().press("명령 연결 끊기");
  await answerTheQuestion("cancel");

  assert.equal(popup.asked().length, asked);
  assert.deepEqual(popup.card().texts(), before);
  assert.equal(popup.card().isPressable("승인"), true);
});

test("an end of a Mac that another device disconnected already reads the lists again and shows that the request is over", async () => {
  const { fake, mac, popup } = await openedFor("first");
  mac.end();
  fake.next("POST /api/asking-devices/*", answeredWith(404));

  await endsTheMac({ popup });

  assert.deepEqual(popup.lines().slice(-3), [
    `POST /api/asking-devices/${mac.id}:end`,
    lineOfTheApprovals,
    lineOfTheMacs,
  ]);
  assert.equal(popup.card().sentence(), isOver);
  assert.deepEqual(popup.card().buttons(), []);
});

for (const [name, prepare, sentence, buttons] of [
  ["leaves the Mac connected", () => undefined, away, answersOfACard],
  [
    "is followed by a list that is not read",
    ({ fake }) => fake.next(lineOfTheMacs, answeredWith(503)),
    away,
    answersOfACard,
  ],
  [
    "is followed by a list on which the Mac has ended",
    ({ mac }) => mac.end(),
    isOver,
    [],
  ],
] satisfies [string, (opened: Opened) => void, string, string[]][])
  test(`an end that is answered 500 and ${name} shows ${sentence}`, async () => {
    const opened = await openedFor("first");
    const { fake, popup } = opened;
    fake.next("POST /api/asking-devices/*", answeredWith(500));
    prepare(opened);

    await endsTheMac(opened);

    assert.equal(popup.card().sentence(), sentence);
    assert.deepEqual(popup.card().buttons(), buttons);
  });

for (const [name, plan] of [
  ["no answer", lost],
  ["the answer 503", answeredWith(503)],
] as const)
  test(`an end that gets ${name} shows the failure and each button`, async () => {
    const { fake, popup } = await openedFor("first");
    fake.next("POST /api/asking-devices/*", plan);

    await endsTheMac({ popup });

    assert.equal(popup.card().sentence(), away);
    assert.deepEqual(popup.card().buttons(), answersOfACard);
    assert.equal(popup.card().isPressable("승인"), true);
  });

test("a second press of `승인` before the answer sends nothing", async () => {
  const { popup } = await openedFor("first");
  const { release } = popup.holdEach(eachPut);

  await popup.card().press("승인");
  await popup.card().press("승인");
  await release();

  assert.equal(popup.puts().length, 1);
});

test("no button of a card that waits for an answer takes a press or opens a question", async () => {
  const { device, mac, popup } = await deviceWithAPopup();
  const home = await macBeside(device, "집 맥");
  mac.asksFor("first");
  mac.asksFor("absent");
  home.asksFor("second");
  await popup.openForAPress();
  const { release } = popup.holdEach(/^(?:PUT|POST) /u);
  await popup.card(0).press("승인");
  await popup.card(1).press("이유 보내기");
  await endsTheMac({ popup }, 2);

  for (const card of popup.shownCards())
    for (const text of card.buttons()) {
      await card.press(text ?? "");
      assert.equal(questionShown(), null);
    }
  await release();

  assert.equal(popup.puts().length, 2);
  assert.equal(popup.ends().length, 1);
});

test("a request without an answer for 10 seconds ends the wait of the card", async () => {
  const { popup } = await openedFor("first");
  popup.holdEach(eachPut);
  await popup.card().press("승인");
  await pass(seconds.of(9));
  assert.equal(popup.card().isPressable("승인"), false);

  await pass(seconds.of(2));

  assert.equal(popup.card().sentence(), away);
  assert.equal(popup.card().isPressable("승인"), true);
});

test("`승인` for an approval that another device refused is told as over, and it stays refused", async () => {
  const { mac, popup, furtherPopup } = await deviceWithAPopup();
  const other = await furtherPopup();
  const approval = mac.asksFor("first");
  await popup.open();
  await other.openForAPress();
  await other.card().press("거절");

  await popup.card().press("승인");

  assert.equal(popup.card().sentence(), isOver);
  assert.equal(approval.state, "refused");
});

test("an approval that the server does not know is told as over", async () => {
  const { fake, popup } = await openedFor("first");
  fake.next("PUT /api/approvals/*", answeredWith(404));

  await popup.card().press("승인");

  assert.equal(popup.card().sentence(), isOver);
  assert.deepEqual(popup.card().buttons(), []);
});

test("an `승인` that is answered 503 leaves each button, and a second one is taken", async () => {
  const { fake, popup } = await openedFor("first");
  fake.next("PUT /api/approvals/*", answeredWith(503));

  await popup.card().press("승인");
  assert.equal(popup.card().sentence(), away);
  assert.deepEqual(popup.card().buttons(), answersOfACard);
  await popup.card().press("승인");

  assert.equal(popup.card().sentence(), "승인했어요");
});

test("an `승인` that the server took without an answer is sent again as it was, and told as one that may have arrived", async () => {
  const { device, fake, popup } = await openedFor("first");
  fake.next("PUT /api/approvals/*", lostAfterActing);
  await popup.card().press("승인");
  assert.equal(popup.card().sentence(), away);
  assert.deepEqual(popup.card().buttons(), ["승인", "명령 연결 끊기"]);
  await device.hold([]);
  await pass(seconds.of(1));

  await popup.card().press("승인");

  const [one, other] = popup.puts().map(answerIn);
  assert.equal(popup.puts().length, 2);
  assert.equal(other, one);
  assert.equal(popup.card().sentence(), mayHaveArrived);
});

for (const [button, names, sentence] of [
  ["승인", ["first"], "승인했어요"],
  ["거절", ["first"], "거절했어요"],
  ["이유 보내기", ["absent"], "이유를 보냈어요"],
] as const)
  test(`${button} that did not reach the server leaves that button alone of the three, and is taken at the next press`, async () => {
    const { fake, popup } = await openedFor(...names);
    fake.next("PUT /api/approvals/*", lost);
    await popup.card().press(button);
    assert.deepEqual(popup.card().buttons(), [button, "명령 연결 끊기"]);
    await pass(seconds.of(1));

    await popup.card().press(button);

    assert.equal(popup.card().sentence(), sentence);
  });

test("a list without the approval after a lost answer says that the answer may have arrived", async () => {
  const { fake, popup } = await openedFor("first");
  fake.next("PUT /api/approvals/*", lostAfterActing);
  await popup.card().press("승인");

  await pass(seconds.of(6));

  assert.equal(popup.card().sentence(), mayHaveArrived);
  assert.deepEqual(popup.card().buttons(), []);
});

test("a card takes no press in its first second, and one after it", async () => {
  const { mac, popup } = await deviceWithAPopup();
  await popup.open();
  mac.asksFor("first");
  await pass(seconds.of(5));

  await popup.card().press("승인");
  await pass(halfASecond);
  await popup.card().press("승인");
  assert.deepEqual(popup.puts(), []);
  await pass(halfASecond);
  await popup.card().press("승인");

  assert.equal(popup.card().sentence(), "승인했어요");
});

for (const [text, sent, isAsked] of [
  ["거절", 1, false],
  ["명령 연결 끊기", 0, true],
] as const)
  test(`${text} takes no press in the first second of its card`, async () => {
    const { mac, popup } = await deviceWithAPopup();
    mac.asksFor("first");
    await popup.open();

    await popup.card().press(text);
    await pass(halfASecond);
    await popup.card().press(text);
    assert.deepEqual(popup.puts(), []);
    assert.equal(questionShown(), null);
    await pass(halfASecond);
    await popup.card().press(text);

    assert.equal(popup.puts().length, sent);
    assert.equal(questionShown() !== null, isAsked);
  });

test("a card whose `거절` went after a lost answer takes no press for a second", async () => {
  const { fake, popup } = await openedFor("first");
  fake.next("PUT /api/approvals/*", lost);
  await popup.card().press("승인");
  assert.deepEqual(popup.card().buttons(), ["승인", "명령 연결 끊기"]);

  await popup.card().press("승인");
  await pass(halfASecond);
  await popup.card().press("승인");
  assert.equal(popup.puts().length, 1);
  await pass(halfASecond);
  await popup.card().press("승인");

  assert.equal(popup.puts().length, 2);
});

test("a card whose Mac comes into the list takes no press for a second", async () => {
  const { device, fake, mac, popup } = await deviceWithAPopup();
  const { askingDevices } = fake.personOf(device.pages.address);
  const listed = askingDevices.splice(0);
  mac.asksFor("first");
  await popup.openForAPress();
  assert.deepEqual(popup.card().buttons(), []);
  askingDevices.push(...listed);
  await pass(seconds.of(4));

  await popup.card().press("승인");
  await pass(halfASecond);
  await popup.card().press("승인");
  assert.deepEqual(popup.puts(), []);
  await pass(halfASecond);
  await popup.card().press("승인");

  assert.equal(popup.card().sentence(), "승인했어요");
});

test("an answer that the server took is off the icon at once", async () => {
  const { icon, device, mac, popup } = await deviceWithAPopup();
  mac.asksFor("first");
  (await macBeside(device, "집 맥")).asksFor("second");
  await popup.openForAPress();
  assert.equal(icon.text, "2");

  await popup.card(0).press("승인");
  assert.equal(icon.text, "1");
  await popup.card(1).press("거절");

  assert.equal(icon.text, "");
});

test("a list that arrives after the vault was locked shows no card and no number", async () => {
  const { icon, mac, popup } = await deviceWithAPopup();
  mac.asksFor("first");
  const late = popup.holdTheNextAnswerTo(lineOfTheMacs);
  await popup.open();
  await popup.lock();

  await late.release();

  assert.deepEqual(popup.shownCards(), []);
  assert.equal(icon.text, "");
});

test("an older list of the approvals that arrives after a newer one changes neither the card nor the icon", async () => {
  const { icon, mac, popup } = await deviceWithAPopup();
  await popup.open();
  const older = popup.holdTheNextAnswerTo(lineOfTheApprovals);
  await pass(seconds.of(5));
  mac.asksFor("first");
  await pass(seconds.of(6));
  assert.equal(icon.text, "1");

  await older.release();

  assert.equal(icon.text, "1");
  assert.deepEqual(popup.card().buttons(), answersOfACard);
});

for (const [name, asked, change, before, after] of [
  [
    "`승인` in the place of `이유 보내기`",
    "absent",
    ({ device }) => device.add(keyOf("absent", "value")),
    "이유 보내기",
    "승인",
  ],
  [
    "`이유 보내기` in the place of `승인`",
    "first",
    ({ device }) => device.hold([]),
    "승인",
    "이유 보내기",
  ],
] satisfies [
  string,
  string,
  (opened: Opened) => Promise<void>,
  string,
  string,
][])
  test(`a card that is drawn again with ${name} takes no press for a second`, async () => {
    const opened = await openedFor(asked);
    const { popup } = opened;
    assert.equal(popup.card().isPressable(before), true);
    await change(opened);
    await pass(seconds.of(4));

    await popup.card().press(after);
    await pass(halfASecond);
    await popup.card().press(after);
    assert.deepEqual(popup.puts(), []);
    await pass(halfASecond);
    await popup.card().press(after);

    assert.equal(popup.puts().length, 1);
  });

test("a further approval stands below the first one, which stays without buttons when it ends", async () => {
  const { device, popup, approval } = await openedFor("first");
  const home = await macBeside(device, "집 맥");
  home.asksFor("second");
  await pass(seconds.of(5));
  assert.match(popup.card(1).texts()[0] ?? "", /^집 맥/u);

  approval.state = "ended";
  await pass(seconds.of(5));

  assert.match(popup.card(0).texts()[0] ?? "", /^작업실 맥/u);
  assert.equal(popup.card(0).sentence(), isOver);
  assert.deepEqual(popup.card(0).buttons(), []);
  assert.match(popup.card(1).texts()[0] ?? "", /^집 맥/u);
  assert.deepEqual(popup.card(1).buttons(), answersOfACard);
});

test("cards that were answered in the popup stay in their places with their sentences", async () => {
  const { mac, popup } = await deviceWithAPopup();
  mac.asksFor("first");
  mac.asksFor("second");
  mac.asksFor("absent");
  await popup.openForAPress();
  await popup.card(0).press("승인");
  await popup.card(1).press("거절");
  await popup.card(2).press("이유 보내기");

  await pass(seconds.of(15));

  assert.deepEqual(
    popup.shownCards().map((card) => [card.sentence(), card.buttons()]),
    [
      ["승인했어요", []],
      ["거절했어요", []],
      ["이유를 보냈어요", []],
    ],
  );
});

test("two answers to one asking device have public keys and vectors of their own", async () => {
  const { mac, popup } = await deviceWithAPopup();
  const approvals = [mac.asksFor("first"), mac.asksFor("first")];
  await popup.openForAPress();
  await popup.card(0).press("승인");
  await popup.card(1).press("승인");

  const [one, other] = approvals.map(({ answer }) =>
    bytesAskedAs(answer ?? ""),
  );
  assert.ok(one && other);
  assert.notDeepEqual(one.slice(1, 66), other.slice(1, 66));
  assert.notDeepEqual(one.slice(66, 78), other.slice(66, 78));
});

test("a card that failed for a while stays with its buttons and without a message, and is over after the server lists it no longer", async () => {
  const { fake, popup, approval } = await openedFor("first");
  const before = popup.card().texts();
  for (const plan of [
    { line: lineOfTheApprovals, answer: answeredWith(503) },
    { line: lineOfTheApprovals, answer: lost },
    { line: lineOfTheMacs, answer: answeredWith(503) },
  ]) {
    fake.next(plan.line, plan.answer);
    await pass(seconds.of(5));
    assert.deepEqual(popup.card().texts(), before);
    assert.equal(popup.card().sentence(), "");
  }

  approval.state = "ended";
  await pass(seconds.of(5));

  assert.equal(popup.card().sentence(), isOver);
});

test("a press on a device that was ended takes each card away and says that the connection ended", async () => {
  const { fake, device, mac, popup } = await deviceWithAPopup();
  mac.asksFor("first");
  mac.asksFor("second");
  await popup.openForAPress();
  for (const each of fake.personOf(device.pages.address).devices)
    each.endedAt = mac.now();

  await popup.card().press("승인");

  assert.deepEqual(popup.texts(), ["이 기기의 연결이 끊겼어요"]);
  assert.deepEqual(popup.shownCards(), []);
});

test("only a press on a card counts as a use of the vault", async () => {
  const { popup } = await openedFor("first");
  await pass(seconds.of(60));
  assert.equal(popup.uses, 0);

  await popup.card().press("거절");

  assert.equal(popup.uses, 1);
});

for (const [name, minutes] of [
  ["ahead", 10],
  ["behind", -10],
] as const)
  test(`a device whose clock is ten minutes ${name} shows the approval and answers it with the time of the server`, async () => {
    const { device, icon, mac, popup } = await deviceWithAPopup();
    device.pages.millisecondsAhead = minutes * 60_000;
    mac.asksFor("first");

    await popup.openForAPress();
    const [refused, taken] = popup.asked();
    assert.equal(refused?.path, "/api/approvals");
    assert.equal(taken?.path, "/api/approvals");
    assert.equal(
      Number(taken.headers.get("vault-time")) -
        Number(refused.headers.get("vault-time")),
      minutes * -60,
    );
    assert.equal(icon.text, "1");
    await popup.card().press("승인");

    assert.equal(popup.card().sentence(), "승인했어요");
    assert.equal((await device.pages.held()).state.kind, "connected");
  });

test("an answer that acted and is answered 500 leaves the card pressable", async () => {
  const { fake, popup } = await openedFor("first");
  fake.next("PUT /api/approvals/*", answeredAfterActingWith(500));

  await popup.card().press("승인");

  assert.equal(popup.card().sentence(), away);
  assert.equal(popup.card().isPressable("거절"), true);
});
