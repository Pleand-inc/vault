import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import {
  countOfEntries,
  countOfKeysWithAMark,
} from "chrome-vault/src/kinds-of-numbers";
import {
  countFurtherEntriesNotSeen,
  showHowManyKeysGotAMark,
} from "chrome-vault/src/number-on-the-icon";
import type { Entry } from "chrome-vault/src/vault";
import { answeredWith, lost } from "chrome-vault/test/account-pages";
import { keyAsked } from "chrome-vault/test/asking-mac";
import { devicesWithoutAMatch } from "chrome-vault/test/devices-without-a-match";
import type { Plan } from "chrome-vault/test/fake-server";
import { loginOf } from "chrome-vault/test/logins-of-a-device";
import { settled } from "chrome-vault/test/messages-on-their-way";
import {
  deviceWithAPopup,
  keyOf,
  keysOfTheVault,
  lineOfTheApprovals,
  lineOfTheMacs,
  lookOfTheBackground,
  macBeside,
  nameOfTheMac,
  pass,
  popupInACompany,
  popupOn,
} from "chrome-vault/test/popup-of-a-device";
import { assertNoneIsIn } from "chrome-vault/test/texts-in-clear";
import { plain } from "code-checks/values/kind";
import { seconds } from "code-checks/values/time";

type Opened = Awaited<ReturnType<typeof deviceWithAPopup>>;

const lookAt = async ({ popup }: Pick<Opened, "popup">) => {
  await popup.worker.list(lookOfTheBackground);
};

const threeEntriesReceived = () =>
  countFurtherEntriesNotSeen(countOfEntries.of(3));

const storagesOf = ({ device }: Pick<Opened, "device">) =>
  JSON.stringify([...device.pages.storage.data, ...device.session.data]);

const requestsOf = ({ fake }: Pick<Opened, "fake">) =>
  fake.asked.map(({ path, text }) => `${path}\n${text}` as const).join("\n");

const knownTexts = {
  url: "https://url-Hd93KsQa.example/v1",
  username: "username-Vb28TyNc",
  password: "password-Jf61WrXe",
  notes: "notes-Mg47PzRu",
} satisfies Partial<Entry>;

test("a device on which no match may run sends no request for the approvals, from the background script and from an open popup", async () => {
  for (const device of await devicesWithoutAMatch()) {
    const { popup } = popupOn(device);
    device.fake.asked.length = 0;

    await lookAt({ popup });
    await popup.open();
    await pass(seconds.of(120));

    assert.deepEqual(popup.asked(), []);
    popup.close();
  }
});

for (const [line, act] of [
  [lineOfTheApprovals, async () => undefined],
  [lineOfTheMacs, async () => undefined],
  [/^PUT \/api\/approvals\//u, async ({ popup }) => popup.card().press("승인")],
  [
    /^POST \/api\/asking-devices\//u,
    async ({ popup }) => {
      await popup.card().press("명령 연결 끊기");
      document.getElementById("question-confirm")?.click();
      await settled();
    },
  ],
] satisfies [string | RegExp, (opened: Opened) => Promise<void>][])
  test(`a device that the server knows no longer from ${String(line)} on is marked as ended and asks no more`, async () => {
    const opened = await deviceWithAPopup();
    const { device, fake, mac, popup } = opened;
    mac.asksFor("first");
    device.pages.beforeARequest = async (request) => {
      const asked =
        `${request.method} ${new URL(request.url).pathname}` as const;
      if (typeof line === "string" ? asked !== line : !line.test(asked)) return;
      for (const each of fake.personOf(device.pages.address).devices)
        each.endedAt = mac.now();
    };

    await popup.openForAPress();
    await act(opened);
    const asked = popup.asked().length;
    await pass(seconds.of(35));
    await lookAt(opened);

    const last = popup.lines().at(-1) ?? "";
    assert.ok(typeof line === "string" ? last === line : line.test(last));
    assert.equal((await device.pages.held()).state.kind, "ended");
    assert.equal(popup.asked().length, asked);
  });

test("a second refusal ends the connection, without a third request", async () => {
  const opened = await deviceWithAPopup();
  const { device, fake, popup } = opened;
  device.pages.millisecondsAhead = 600_000;
  const refusal = answeredWith(401, {
    reason: "not-recognized",
    time: Math.floor(plain(fake.now()) / 1000),
  });
  fake.next(lineOfTheApprovals, refusal);
  fake.next(lineOfTheApprovals, refusal);

  await lookAt(opened);

  assert.equal(popup.asksForTheApprovals(), 2);
  assert.equal((await device.pages.held()).state.kind, "ended");
});

test("the icon shows how many approvals wait, and the received entries again after the last one", async () => {
  const opened = await deviceWithAPopup();
  const { device, icon, mac } = opened;
  await threeEntriesReceived();
  assert.equal(icon.text, "3");
  const home = await macBeside(device, "집 맥");
  const approvals = [mac.asksFor("first"), home.asksFor("second")];

  await lookAt(opened);
  assert.equal(icon.text, "2");
  for (const approval of approvals) approval.state = "given";
  await lookAt(opened);

  assert.equal(icon.text, "3");
});

test("the icon shows no number after the last approval of a device without received entries", async () => {
  const opened = await deviceWithAPopup();
  const { icon, mac } = opened;
  const approval = mac.asksFor("first");
  await lookAt(opened);
  assert.equal(icon.text, "1");

  approval.state = "given";
  await lookAt(opened);

  assert.equal(icon.text, "");
});

test("a lock takes the number of the approvals off the icon and leaves that of the received entries", async () => {
  for (const [received, text] of [
    [async () => undefined, ""],
    [threeEntriesReceived, "3"],
  ] as const) {
    const opened = await deviceWithAPopup();
    const { icon, mac, popup } = opened;
    await received();
    mac.asksFor("first");
    await lookAt(opened);
    assert.equal(icon.text, "1");

    await popup.lock();

    assert.equal(icon.text, text);
  }
});

for (const [name, end] of [
  [
    "the last approval was answered",
    async (opened: Opened) => {
      for (const approval of opened.mac.person().approvals)
        approval.state = "given";
      await lookAt(opened);
    },
  ],
  ["the vault locked", async ({ popup }: Opened) => popup.lock()],
  [
    "a match learned that the device was ended",
    async ({ device, fake, mac, popup }: Opened) => {
      for (const each of fake.personOf(device.pages.address).devices)
        each.endedAt = mac.now();
      await device.match();
      await popup.worker.lookAtTheConnection();
    },
  ],
] as const)
  test(`the icon shows the two keys with a new mark again after ${name}`, async () => {
    const opened = await deviceWithAPopup();
    const { icon, mac } = opened;
    await showHowManyKeysGotAMark(countOfKeysWithAMark.of(2));
    const forTheKeys = icon.text;
    mac.asksFor("first");
    await lookAt(opened);
    const forTheApproval = icon.text;

    await end(opened);

    assert.deepEqual([forTheKeys, forTheApproval, icon.text], ["2", "1", "2"]);
  });

test("the icon shows no number after a match learned that the device was ended", async () => {
  const opened = await deviceWithAPopup();
  const { device, fake, icon, mac, popup } = opened;
  mac.asksFor("first");
  await lookAt(opened);
  for (const each of fake.personOf(device.pages.address).devices)
    each.endedAt = mac.now();

  await device.match();
  await popup.worker.lookAtTheConnection();

  assert.equal(icon.text, "");
});

for (const [name, line, plan] of [
  ["404", lineOfTheApprovals, answeredWith(404)],
  ["503", lineOfTheApprovals, answeredWith(503)],
  [
    "a list without a question",
    lineOfTheApprovals,
    answeredWith(200, {
      approvals: [{ id: randomUUID(), askingDevice: randomUUID() }],
    }),
  ],
  ["no answer", lineOfTheApprovals, lost],
  ["503 to the asking devices", lineOfTheMacs, answeredWith(503)],
  ["no answer to the asking devices", lineOfTheMacs, lost],
] satisfies [string, string, Plan][])
  test(`the icon goes on showing the received entries, and an approval that it showed, after ${name}`, async () => {
    const opened = await deviceWithAPopup();
    const { fake, icon, mac } = opened;
    await countFurtherEntriesNotSeen(countOfEntries.of(2));
    const approval = mac.asksFor("first");

    fake.next(line, plan);
    await lookAt(opened);
    assert.equal(icon.text, "2");
    await lookAt(opened);
    assert.equal(icon.text, "1");
    fake.next(line, plan);
    await lookAt(opened);
    assert.equal(icon.text, "1");
    approval.state = "ended";
    await lookAt(opened);

    assert.equal(icon.text, "2");
  });

test("no storage holds a name of a question or its bytes, while the approval waits and after a lock", async () => {
  const opened = await deviceWithAPopup();
  const { mac, popup } = opened;
  const { question } = mac.asksFor("absent");
  await popup.open();
  assert.equal(popup.shownCards().length, 1);
  const during = storagesOf(opened);

  await popup.lock();

  for (const storages of [during, storagesOf(opened)]) {
    assertNoneIsIn(storages, ["absent", "claude", nameOfTheMac]);
    assert.equal(storages.includes(question), false);
  }
  assert.deepEqual(popup.texts(), []);
  await popup.open();
  assert.deepEqual(popup.texts(), []);
});

test("an approved key is in no request, in no storage and in no message to the host in clear, and the answer opens for its asking device alone", async () => {
  const name = "name-Qx7Zp1Lm";
  const opened = await deviceWithAPopup([
    keyOf(name, "", { ...knownTexts, scheme: "sigv4" }),
  ]);
  const { device, mac, popup } = opened;
  const another = await macBeside(device, "집 맥");
  const approval = mac.asksFor(name);
  await popup.openForAPress();
  const before = popup.card().texts();

  await popup.card().press("승인");

  assert.equal(mac.keysGivenTo(approval).length, 1);
  assert.throws(() => another.opened(approval));
  assertNoneIsIn(
    [
      requestsOf(opened),
      storagesOf(opened),
      JSON.stringify(popup.sentToTheHost),
    ].join("\n"),
    [name, ...Object.values(knownTexts)],
  );
  assertNoneIsIn([...before, ...popup.card().texts()].join("\n"), [
    knownTexts.password,
  ]);
});

test("a key of a company is given with its value and without its company, in a request that names neither", async () => {
  const name = "name-Qx7Zp1Lm";
  const { company, mac, popup } = await popupInACompany((id) => [
    keyOf(name, "", { ...knownTexts, company: id }),
  ]);
  const approval = mac.asksFor(name);
  await popup.openForAPress();

  await popup.card().press("승인");

  assert.deepEqual(mac.keysGivenTo(approval), [
    {
      name,
      environment: null,
      level: "open",
      kind: "key",
      url: knownTexts.url,
      scheme: "bearer",
      username: knownTexts.username,
      password: knownTexts.password,
      opensFor: { minutes: 480 },
    },
  ]);
  assert.equal(popup.card().sentence(), "승인했어요");
  const [put] = popup.puts();
  assert.ok(put);
  assert.deepEqual(JSON.parse(put.text), { answer: approval.answer });
  assertNoneIsIn(`${put.path}\n${put.text}`, [
    name,
    company.id,
    ...Object.values(knownTexts),
  ]);
});

test("two keys of a company that are not given are told by their name, their environment and the reason alone", async () => {
  const name = "name-Qx7Zp1Lm";
  const environment = "environment-xk52dqyh";
  const { company, mac, popup } = await popupInACompany((id) =>
    ["one", "other"].map(() =>
      keyOf(name, "", { ...knownTexts, environment, company: id }),
    ),
  );
  const approval = mac.asksFor(keyAsked(name, environment));
  await popup.openForAPress();

  await popup.card().press("이유 보내기");

  assert.deepEqual(mac.opened(approval), {
    notGiven: [{ name, environment, reason: "two-keys" }],
  });
  const [put] = popup.puts();
  assert.ok(put);
  assert.deepEqual(JSON.parse(put.text), { answer: approval.answer });
  assertNoneIsIn(`${put.path}\n${put.text}`, [
    name,
    environment,
    company.id,
    ...Object.values(knownTexts),
  ]);
});

test("a login of a company is given without its company, in a request that names neither", async () => {
  const title = "name-Qx7Zp1Lm";
  const { company, mac, popup } = await popupInACompany((id) => [
    loginOf(title, "", { ...knownTexts, company: id }),
  ]);
  const approval = mac.asksForALogin(new URL(knownTexts.url).origin);
  await popup.openForAPress();

  await popup.card().press("승인");

  assert.deepEqual(mac.loginGivenTo(approval), {
    url: knownTexts.url,
    username: knownTexts.username,
    password: knownTexts.password,
  });
  const [put] = popup.puts();
  assert.ok(put);
  assert.deepEqual(JSON.parse(put.text), { answer: approval.answer });
  assertNoneIsIn(`${put.path}\n${put.text}`, [
    title,
    company.id,
    ...Object.values(knownTexts),
  ]);
});

for (const [button, picks, answered] of [
  ["승인", ["name-Qx7Zp1Lm"], "given"],
  ["거절", [], "refused"],
] as const)
  test(`\`${button}\` at logins leaves no text of one in a request, in a storage and in a message to the host, and nothing is sent before it`, async () => {
    const another = {
      title: "name-Rw83HsVd",
      url: "https://url-Hd93KsQa.example/v2",
      username: "username-Lp46FgKe",
      password: "password-Tn95ZmBu",
      notes: "notes-Yc17XjWa",
    };
    const known = { title: "name-Qx7Zp1Lm", ...knownTexts };
    const opened = await deviceWithAPopup([
      loginOf(known.title, "", known),
      loginOf(another.title, "", another),
    ]);
    const { mac, popup } = opened;
    const approval = mac.asksForALogin(new URL(knownTexts.url).origin);
    await popup.openForAPress();
    for (const name of picks) await popup.card().pick(name);
    await pass(seconds.of(120));
    assert.deepEqual(popup.puts(), []);

    await popup.card().press(button);

    assert.equal(popup.puts().length, 1);
    assert.equal(approval.state, answered);
    assert.equal(approval.answer === null, button === "거절");
    assertNoneIsIn(
      [
        requestsOf(opened),
        storagesOf(opened),
        JSON.stringify(popup.sentToTheHost),
      ].join("\n"),
      [...Object.values(known), ...Object.values(another)],
    );
  });

test("a key that nobody approves is not answered while the popup is open for 2 minutes", async () => {
  const { mac, popup } = await deviceWithAPopup();
  mac.asksFor("first");
  await popup.open();

  await pass(seconds.of(120));

  assert.deepEqual(popup.puts(), []);
});

test("the reasons hold no other field of the two keys of one name, and no request and no storage holds one or the name", async () => {
  const name = "name-Qx7Zp1Lm";
  const opened = await deviceWithAPopup([
    ...keysOfTheVault(),
    keyOf(name, "", knownTexts),
    keyOf(name, "", knownTexts),
  ]);
  const { mac, popup } = opened;
  const approval = mac.asksFor(name);
  await popup.openForAPress();

  await popup.card().press("이유 보내기");

  assert.deepEqual(mac.opened(approval), {
    notGiven: [{ name, environment: null, reason: "two-keys" }],
  });
  assertNoneIsIn([requestsOf(opened), storagesOf(opened)].join("\n"), [
    name,
    ...Object.values(knownTexts),
  ]);
});
