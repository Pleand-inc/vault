import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";

import { LOCK_ALARM } from "chrome-vault/src/store";
import type { Entry } from "chrome-vault/src/vault";
import {
  TabOfTheTests,
  alarms,
  closeEachTab,
  computer,
  local,
  lockTheVault,
  ring,
  session,
} from "chrome-vault/test/background-that-asks";
import { VaultOfTwoFiles } from "chrome-vault/test/vault-of-two-files";

const { TYPED_LOGINS_ALARM } =
  await import("chrome-vault/src/typed-logins-of-the-tabs");

const site = "https://login.example.co.kr";
const passwordTyped = "typed at the site";
const passwordBefore = "held before";
const oneMinute = 60_000;

const vault = new VaultOfTwoFiles();

const loginOf = (username: string, password: string, more = {}) =>
  ({
    id: `${username}-${password}`,
    title: "쇼핑몰",
    url: site,
    username,
    password,
    ...more,
  }) satisfies Entry;

const keepOf = (username: string) => ({
  kind: "keep",
  whose: `${username} · login.example.co.kr`,
});

const changeOf = (username: string) => ({
  kind: "change",
  whose: `쇼핑몰 · ${username}`,
});

class TabWithALogin extends TabOfTheTests {
  constructor(address = `${site}/login`) {
    super(address);
  }

  types(username = "kim", password = passwordTyped) {
    return this.sends({
      type: "typed-login-taken",
      login: { username, passwords: [{ value: password, isNew: false }] },
    });
  }

  asks() {
    return this.sends({ type: "typed-login-asks" });
  }

  answers(isTaken: boolean) {
    return this.sends({ type: "typed-login-answered", isTaken });
  }

  async signsIn(username?: string, password?: string) {
    await this.types(username, password);
    await this.opens(`${site}/orders`);
    return this.asks();
  }
}

const isInTheMemory = (text = passwordTyped) =>
  JSON.stringify([...session.data]).includes(text);

async function askedTab(username?: string) {
  const tab = new TabWithALogin();
  assert.notEqual(await tab.signsIn(username), null);
  return tab;
}

beforeEach(async () => {
  mock.timers.reset();
  await closeEachTab();
  session.data.clear();
  computer.messagesToThePages.length = 0;
  vault.isAway = false;
  vault.further.unread.length = 0;
  vault.further.refusesWrites = false;
  await vault.hold([]);
  await vault.open();
});

test("a sign-in asks about what the vault does not hold", async () => {
  await vault.hold([
    loginOf("kim", passwordBefore),
    { ...loginOf("lee", passwordBefore), url: "https://other.co.kr" },
  ]);
  const tab = new TabWithALogin();

  assert.equal(await tab.signsIn("kim", passwordBefore), null);
  assert.equal(await tab.signsIn("KIM", passwordBefore), null);
  assert.deepEqual(await tab.signsIn("lee", passwordBefore), keepOf("lee"));
  assert.deepEqual(await tab.signsIn("kim"), changeOf("kim"));
});

test("a login of a further file is asked about as one of the first file", async () => {
  await vault.hold([], [loginOf("kim", passwordBefore)]);
  const tab = new TabWithALogin();

  assert.equal(await tab.signsIn("kim", passwordBefore), null);
  assert.deepEqual(await tab.signsIn("kim"), changeOf("kim"));
});

test("nothing is asked while a file of the vault cannot be read", async () => {
  vault.further.unread.push("file-that-is-broken");
  const tab = new TabWithALogin();

  assert.equal(await tab.signsIn(), null);
  assert.equal(isInTheMemory(), false);
});

test("a login that is not asked about never stands in the memory", async () => {
  const written = mock.method(session.data, "set");
  await vault.hold([
    loginOf("kim", passwordTyped),
    loginOf("lee", "one"),
    loginOf("lee", "two"),
  ]);
  const tab = await askedTab("park");
  await tab.answers(false);
  written.mock.resetCalls();

  for (const username of ["kim", "lee", "park"])
    assert.equal(await tab.signsIn(username), null, username);

  assert.equal(
    JSON.stringify(written.mock.calls).includes(passwordTyped),
    false,
  );
  written.mock.restore();
});

test("a typed login stands in the memory until the answer and nowhere else", async () => {
  for (const isTaken of [true, false]) {
    await vault.hold([]);
    const tab = await askedTab(isTaken ? "kim" : "lee");
    assert.equal(isInTheMemory(), true);
    assert.equal(
      JSON.stringify([...local.data]).includes(passwordTyped),
      false,
    );
    await tab.answers(isTaken);
    assert.equal(isInTheMemory(), false);
    await tab.opens(`${site}/next`);
    assert.equal(await tab.asks(), null);
  }
});

test("a private window, a frame and a page that is not of the web hand nothing over", async () => {
  const beside = new TabWithALogin();
  beside.incognito = true;
  const framed = new TabWithALogin();
  const ofAFile = new TabWithALogin("file:///login.html");
  const login = {
    type: "typed-login-taken",
    login: {
      username: "kim",
      passwords: [{ value: passwordTyped, isNew: false }],
    },
  };

  await beside.sends(login);
  await framed.sends(login, { frameId: 3 });
  await ofAFile.sends(login);

  assert.equal(isInTheMemory(), false);
  assert.equal(await beside.asks(), null);
});

test("a message of another shape is no typed login", async () => {
  const tab = new TabWithALogin();

  await tab.sends({ type: "typed-login-taken", login: { username: "kim" } });

  assert.equal(isInTheMemory(), false);
});

test("the question follows the tab through the pages of the site and ends at another one", async () => {
  const tab = await askedTab();

  for (const address of ["https://www.example.co.kr/", `${site}/second`]) {
    tab.toldOfATypedLogin.length = 0;
    await tab.opens(address);
    assert.deepEqual(tab.toldOfATypedLogin, ["typed-login-waits"], address);
    assert.deepEqual(await tab.asks(), keepOf("kim"));
  }
  await tab.opens("https://other.co.kr/");
  assert.equal(isInTheMemory(), false);
  await tab.opens(`${site}/second`);
  assert.equal(await tab.asks(), null);
});

test("two shops below one public suffix are two sites", async () => {
  const tab = new TabWithALogin("https://one.github.io/login");
  await tab.types();

  await tab.opens("https://two.github.io/");

  assert.equal(await tab.asks(), null);
});

test("a closed tab forgets its login alone", async () => {
  const closed = await askedTab("kim");
  const open = await askedTab("lee");

  await closed.closes();

  assert.deepEqual(await open.asks(), keepOf("lee"));
  await open.closes();
  assert.equal(isInTheMemory(), false);
});

test("a tab that comes back from the memory of the browser is told of its login again", async () => {
  const tab = await askedTab();
  tab.toldOfATypedLogin.length = 0;

  await tab.sends({ type: "inline-shown-again" });

  assert.deepEqual(tab.toldOfATypedLogin, ["typed-login-waits"]);
});

test("a question ends five minutes after the press, and the alarm stands only while a login is held", async () => {
  mock.timers.enable({ apis: ["Date"], now: Date.now() });
  const tab = await askedTab();
  assert.equal(alarms.has(TYPED_LOGINS_ALARM), true);

  mock.timers.tick(5 * oneMinute - 1);
  await ring(TYPED_LOGINS_ALARM);
  assert.deepEqual(await tab.asks(), keepOf("kim"));

  mock.timers.tick(1);
  tab.toldOfATypedLogin.length = 0;
  await ring(TYPED_LOGINS_ALARM);
  assert.deepEqual(tab.toldOfATypedLogin, ["typed-login-over"]);
  assert.equal(isInTheMemory(), false);
  assert.equal(alarms.has(TYPED_LOGINS_ALARM), false);
});

test("a page asks no more once the five minutes passed", async () => {
  mock.timers.enable({ apis: ["Date"], now: Date.now() });
  const tab = await askedTab();

  mock.timers.tick(5 * oneMinute);

  assert.equal(await tab.asks(), null);
  assert.equal(isInTheMemory(), false);
});

test("the page of a new form ends the question of the one before", async () => {
  const tab = await askedTab();

  await tab.sends({ type: "typed-login-ended" });

  assert.equal(isInTheMemory(), false);
  assert.equal(await tab.asks(), null);
});

test("a kept login is one entry more in the first file, and puts the lock off", async () => {
  const further = [loginOf("lee", passwordBefore)];
  await vault.hold([], further);
  const tab = await askedTab();
  alarms.delete(LOCK_ALARM);

  assert.deepEqual(await tab.answers(true), { kind: "kept" });

  const [kept, ...more] = await vault.entries();
  assert.ok(kept);
  assert.deepEqual(more, []);
  assert.deepEqual(kept, {
    id: kept.id,
    title: "login.example.co.kr",
    url: site,
    username: "kim",
    password: passwordTyped,
    notes: "",
    createdAt: kept.createdAt,
    updatedAt: kept.createdAt,
  });
  assert.deepEqual(await vault.entriesOfTheFurtherFile(), further);
  assert.equal(alarms.has(LOCK_ALARM), true);
});

test("a changed password is written into the file that holds the login, and nothing else of it changes", async () => {
  const first = [loginOf("lee", passwordBefore)];
  const login = loginOf("kim", passwordBefore, {
    notes: "메모",
    company: "company-1",
    createdAt: "2026-12-01T00:00:00.000Z",
  });
  await vault.hold(first, [login]);
  const tab = await askedTab();
  alarms.delete(LOCK_ALARM);

  assert.deepEqual(await tab.answers(true), { kind: "changed" });

  const [changed] = await vault.entriesOfTheFurtherFile();
  assert.ok(changed);
  assert.deepEqual(changed, {
    ...login,
    password: passwordTyped,
    passwordChangedAt: changed.updatedAt,
    updatedAt: changed.updatedAt,
  });
  assert.deepEqual(await vault.entries(), first);
  assert.equal(alarms.has(LOCK_ALARM), true);
});

test("a password that another device wrote after the question is replaced as well", async () => {
  await vault.hold([loginOf("kim", passwordBefore)]);
  const tab = await askedTab();
  await vault.hold([
    { ...loginOf("kim", passwordBefore), password: "of another device" },
  ]);

  assert.deepEqual(await tab.answers(true), { kind: "changed" });

  assert.equal((await vault.entries())[0]?.password, passwordTyped);
});

test("a press writes nothing when the vault would ask another thing by then", async () => {
  const held = loginOf("kim", passwordBefore);
  const rows = [
    {
      before: [],
      after: [loginOf("kim", passwordTyped)],
      outcome: { kind: "held-already" },
    },
    {
      before: [],
      after: [held],
      outcome: { kind: "asks", question: changeOf("kim") },
    },
    {
      before: [held],
      after: [],
      outcome: { kind: "asks", question: keepOf("kim") },
    },
    {
      before: [],
      after: [held, loginOf("kim", "three")],
      outcome: { kind: "over" },
    },
  ];
  for (const { before, after, outcome } of rows) {
    await vault.hold(before);
    const tab = await askedTab();
    await vault.hold(after);

    assert.deepEqual(await tab.answers(true), outcome);
    assert.deepEqual(await vault.entries(), after);
    await tab.closes();
  }
});

test("a question that took the place of another one is answered as itself", async () => {
  const tab = await askedTab();
  await vault.hold([loginOf("kim", passwordBefore)]);
  await tab.answers(true);

  assert.deepEqual(await tab.answers(true), { kind: "changed" });

  assert.equal((await vault.entries())[0]?.password, passwordTyped);
});

test("a write that failed can be pressed again", async () => {
  for (const held of [[], [loginOf("kim", passwordBefore)]]) {
    await vault.hold(held);
    const tab = await askedTab();
    vault.isAway = true;
    assert.deepEqual(await tab.answers(true), { kind: "failed" });
    assert.equal(isInTheMemory(), true);

    vault.isAway = false;
    await tab.answers(true);

    const [written] = await vault.entries();
    assert.equal(written?.password, passwordTyped);
    await tab.closes();
  }
});

test("a further file that refuses the write keeps the question", async () => {
  await vault.hold([], [loginOf("kim", passwordBefore)]);
  const tab = await askedTab();
  vault.further.refusesWrites = true;

  assert.deepEqual(await tab.answers(true), { kind: "failed" });
  assert.equal(isInTheMemory(), true);
});

test("a login that was left is not asked about again, also after a lock, and another one is", async () => {
  const tab = await askedTab();
  assert.deepEqual(await tab.answers(false), { kind: "over" });
  await lockTheVault();
  await vault.open();

  assert.equal(await tab.signsIn("KIM"), null);
  assert.equal(await tab.signsIn("kim", "another password"), null);
  assert.deepEqual(await tab.signsIn("lee"), keepOf("lee"));
  assert.deepEqual(await vault.entries(), []);
});

test("a login without a user name that was left is not asked about again at that site", async () => {
  const tab = new TabWithALogin();
  assert.deepEqual(await tab.signsIn(""), {
    kind: "keep",
    whose: "login.example.co.kr",
  });
  await tab.answers(false);

  assert.equal(await tab.signsIn("", "another password"), null);
  await tab.opens("https://other.co.kr/login");
  await tab.types("");
  assert.deepEqual(await tab.asks(), { kind: "keep", whose: "other.co.kr" });
});

test("a locked vault takes nothing, and a lock ends the question of each tab", async () => {
  const tabs = [await askedTab("kim"), await askedTab("lee")];

  await lockTheVault();

  assert.equal(isInTheMemory(), false);
  for (const tab of tabs)
    assert.equal(tab.toldOfATypedLogin.at(-1), "typed-login-over");
  const tab = new TabWithALogin();
  assert.equal(await tab.signsIn("park"), null);
  assert.equal(isInTheMemory(), false);
  await vault.open();
  for (const each of [...tabs, tab]) assert.equal(await each.asks(), null);
});

test("no answer and no message to a page holds the password", async () => {
  const tab = new TabWithALogin();
  const answers = [await tab.types(), await tab.asks()];
  vault.isAway = true;
  answers.push(await tab.answers(true));
  vault.isAway = false;
  answers.push(await tab.answers(true));

  assert.deepEqual(answers.at(-1), { kind: "kept" });
  assert.equal(
    JSON.stringify([answers, computer.messagesToThePages]).includes(
      passwordTyped,
    ),
    false,
  );
});

test("a press on a page without a question answers nothing", async () => {
  const tab = new TabWithALogin();

  assert.deepEqual(await tab.answers(true), { kind: "over" });
  await tab.types();
  assert.deepEqual(await tab.answers(true), { kind: "over" });
  assert.deepEqual(await vault.entries(), []);
});
