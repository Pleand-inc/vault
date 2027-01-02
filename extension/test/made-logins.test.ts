import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";

import { newPasswordFor } from "chrome-vault/src/new-password";
import { rulesOfAMadePassword } from "chrome-vault/src/rules-of-a-made-password";
import { LOCK_ALARM } from "chrome-vault/src/store";
import type { Entry } from "chrome-vault/src/vault";
import {
  TabOfTheTests,
  alarms,
  closeEachTab,
  computer,
  files,
  hostThatEnded,
  lockTheVault,
  session,
} from "chrome-vault/test/background-that-asks";
import { VaultOfTwoFiles } from "chrome-vault/test/vault-of-two-files";

const site = "https://join.example.co.kr";
const lengthOfAMadePassword = 15;
const timeAPasswordIsKept = 30 * 24 * 60 * 60_000;
const now = new Date("2026-12-31T00:00:00.000Z");
const typedByHand = "typed by hand 1!";

const vault = new VaultOfTwoFiles();

const loginOf = (username: string, more = {}) =>
  ({
    id: `held-${username}`,
    title: "held before",
    url: site,
    username,
    password: "held before",
    ...more,
  }) satisfies Entry;

class TabWithASignUp extends TabOfTheTests {
  constructor(address = `${site}/start?from=home`) {
    super(address);
    this.resultOfTheFill = true;
  }

  status() {
    return this.sends({ type: "inline-status" });
  }

  makes(username = "", more = {}) {
    return this.sends({
      type: "inline-make",
      username,
      length: lengthOfAMadePassword,
      isAChange: false,
      ...more,
    });
  }

  async made(username?: string) {
    assert.deepEqual(await this.makes(username), { ok: true });
    return this.lastPassword();
  }

  lastPassword() {
    const [address, password, ...more] = this.filledWith.at(-1) ?? [];
    assert.deepEqual([address, more], [site, []]);
    assert.ok(typeof password === "string");
    return password;
  }

  async signsUp(username: string, ...passwords: string[]) {
    await this.sends({
      type: "typed-login-taken",
      login: {
        username,
        passwords: passwords.map((value) => ({ value, isNew: true })),
      },
    });
    await this.opens(`${site}/next`);
    return this.sends({ type: "typed-login-asks" });
  }
}

const isOffered = async (tab: TabWithASignUp) =>
  JSON.stringify(await tab.status()).includes('"makesAPassword":true');

const loginsOfTheSite = async () =>
  (await vault.entries())
    .filter(({ url }) => url === site)
    .map(({ username, password, passwordKept }) => ({
      username,
      password,
      kept: passwordKept,
    }));

const keptUntilThirtyDaysAfter = (...passwords: string[]) =>
  passwords.map((password) => ({
    password,
    until: new Date(now.getTime() + timeAPasswordIsKept).toISOString(),
  }));

beforeEach(async () => {
  mock.timers.reset();
  await closeEachTab();
  session.data.clear();
  computer.messagesToThePages.length = 0;
  vault.isAway = false;
  vault.further.unread.length = 0;
  await vault.hold([]);
  await vault.open();
  mock.timers.enable({ apis: ["Date"], now });
});

for (const [name, { url, offered }] of Object.entries({
  "a login of another site": {
    url: "https://other.example.org",
    offered: true,
  },
  "a login of the page": { url: site, offered: false },
  "a login of another host of the site": {
    url: "https://login.example.co.kr",
    offered: false,
  },
}))
  test(`${name} in any file ${offered ? "leaves the offer" : "keeps the offer away"}`, async () => {
    const held = [loginOf("kim", { url })];

    await vault.hold(held);
    assert.equal(await isOffered(new TabWithASignUp()), offered);

    await vault.hold([], held);
    assert.equal(await isOffered(new TabWithASignUp()), offered);
  });

test("a key of the site is no login of it", async () => {
  await vault.hold([
    loginOf("kim", { url: "https://login.example.co.kr", kind: "key" }),
  ]);

  assert.equal(await isOffered(new TabWithASignUp()), true);
});

test("a login that was made on one host of the site keeps the offer away from another one", async () => {
  await new TabWithASignUp().made("kim");

  assert.equal(
    await isOffered(new TabWithASignUp("https://www.example.co.kr/start")),
    false,
  );
});

test("a password is neither offered nor made in a private window, and while a file cannot be read", async () => {
  const beside = new TabWithASignUp();
  beside.incognito = true;
  assert.equal(await isOffered(beside), false);
  assert.deepEqual(await beside.makes("kim"), { ok: false, reason: "no-form" });

  vault.further.unread.push("file-that-is-broken");
  const tab = new TabWithASignUp();
  assert.equal(await isOffered(tab), false);
  assert.deepEqual(await tab.makes("kim"), { ok: false, reason: "not-made" });

  assert.deepEqual(await vault.entries(), []);
  assert.deepEqual([...beside.filledWith, ...tab.filledWith], []);
});

test("a login that was made on the page keeps the offer as long as each file can be read", async () => {
  const tab = new TabWithASignUp();
  await tab.made("kim");
  assert.equal(await isOffered(tab), true);

  vault.further.unread.push("file-that-is-broken");

  assert.equal(await isOffered(tab), false);
});

test("a press writes the login of the person into the first file and then hands its password to the page", async () => {
  const further = loginOf("lee", { url: "https://other.example.org" });
  await vault.hold([], [further]);
  alarms.delete(LOCK_ALARM);
  const tab = new TabWithASignUp();

  const password = await tab.made(" kim ");

  const [login, ...more] = await vault.entries();
  assert.ok(login);
  assert.deepEqual(more, []);
  assert.deepEqual(login, {
    id: login.id,
    title: "join.example.co.kr",
    url: site,
    username: "kim",
    notes: "",
    password,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  });
  assert.match(password, /^[a-zA-Z0-9!@#$]{15}$/u);
  assert.deepEqual(await vault.entriesOfTheFurtherFile(), [further]);
  assert.equal(alarms.has(LOCK_ALARM), true);
});

test("a made password has as many characters as the form takes, and a form that asks for fewer than twelve gets none", async () => {
  const tab = new TabWithASignUp();

  assert.deepEqual(await tab.makes("kim", { length: 12 }), { ok: true });
  assert.equal(tab.lastPassword().length, 12);
  assert.deepEqual(await tab.makes("kim", { length: 11 }), {
    ok: false,
    reason: "no-form",
  });
});

test("a press fills nothing when the login cannot be written", async () => {
  const tab = new TabWithASignUp();
  const { answer } = files;
  files.answer = (message) =>
    message.type === "write" ? hostThatEnded : answer(message);

  const told = await tab.makes("kim");

  files.answer = answer;
  assert.deepEqual(told, { ok: false, error: "none" });
  assert.deepEqual(tab.filledWith, []);
  assert.deepEqual(await vault.entries(), []);
});

test("a made password is the one that the rules of the popup give for the same random bytes", async (t) => {
  t.mock.method(crypto, "getRandomValues", (bytes: Uint8Array) =>
    bytes.fill(7),
  );

  assert.equal(
    await new TabWithASignUp().made("kim"),
    newPasswordFor(rulesOfAMadePassword),
  );
});

test("a login stays when the page could not be filled, and the next press takes it", async () => {
  const tab = new TabWithASignUp();
  tab.resultOfTheFill = false;

  assert.deepEqual(await tab.makes("kim"), { ok: false });
  const first = tab.lastPassword();
  assert.deepEqual(await loginsOfTheSite(), [
    { username: "kim", password: first, kept: undefined },
  ]);

  tab.resultOfTheFill = true;
  const second = await tab.made("kim");
  assert.deepEqual(await loginsOfTheSite(), [
    {
      username: "kim",
      password: second,
      kept: keptUntilThirtyDaysAfter(first),
    },
  ]);
});

test("a press writes nothing beside a login that came after the list", async () => {
  const tab = new TabWithASignUp();
  assert.equal(await isOffered(tab), true);
  const came = loginOf("kim");
  await vault.hold([came]);

  assert.deepEqual(await tab.makes("lee"), { ok: false, reason: "not-made" });

  assert.deepEqual(await vault.entries(), [came]);
  assert.deepEqual(tab.filledWith, []);
});

test("a form that asks for the present password too gets no password while the page has a made login", async () => {
  const tab = new TabWithASignUp();
  assert.deepEqual(await tab.makes("kim", { isAChange: true }), { ok: true });

  assert.deepEqual(await tab.makes("kim", { isAChange: true }), {
    ok: false,
    reason: "not-made",
  });
});

test("no answer to the page holds a made password, and neither does a message that it did not ask for, such as the one that shows a box", async () => {
  const tab = new TabWithASignUp();
  const answer = await tab.makes("kim");
  const password = tab.lastPassword();
  const state = await tab.status();
  await lockTheVault();
  await tab.presses();

  assert.notEqual(tab.box, null);
  const told = [answer, state, ...computer.messagesToThePages];
  assert.equal(JSON.stringify(told).includes(password), false);
});

test("further presses take the login of the sign-up until another user name stands beside the password", async () => {
  const tab = new TabWithASignUp();
  const first = await tab.made();
  const second = await tab.made("kim");
  assert.deepEqual(await loginsOfTheSite(), [
    {
      username: "kim",
      password: second,
      kept: keptUntilThirtyDaysAfter(first),
    },
  ]);
  await tab.signsUp("kim", second, second);
  const third = await tab.made("KIM");
  const ofKim = {
    username: "kim",
    password: third,
    kept: keptUntilThirtyDaysAfter(first, second),
  };
  assert.deepEqual(await loginsOfTheSite(), [ofKim]);

  const ofAnother = await tab.made("lee");

  assert.deepEqual(await loginsOfTheSite(), [
    ofKim,
    { username: "lee", password: ofAnother, kept: undefined },
  ]);
});

for (const username of ["lee", ""])
  test(`a press with \`${username}\` as the user name leaves the login of another one, though nothing of it was sent`, async () => {
    const tab = new TabWithASignUp();
    const first = await tab.made("kim");
    const second = await tab.made(username);

    assert.deepEqual(await loginsOfTheSite(), [
      { username: "kim", password: first, kept: undefined },
      { username, password: second, kept: undefined },
    ]);
  });

test("a press with the user name of a sent login takes away the one that was made without a name", async () => {
  const tab = new TabWithASignUp();
  const first = await tab.made("kim");
  await tab.signsUp("kim", first);
  const second = await tab.made();
  const third = await tab.made("kim");

  assert.deepEqual(await loginsOfTheSite(), [
    {
      username: "kim",
      password: third,
      kept: keptUntilThirtyDaysAfter(first, second),
    },
  ]);
});

test("a login is no made one after the browser was closed", async () => {
  const tab = new TabWithASignUp();
  await tab.made("kim");
  session.data.clear();
  await vault.open();

  assert.equal(await isOffered(tab), false);
});

for (const [when, username] of Object.entries({
  "typed after the press": "",
  "written anew after the press": "kin",
}))
  test(`a made login takes the user name that was ${when}, without a question`, async () => {
    const tab = new TabWithASignUp();
    const password = await tab.made(username);

    assert.equal(await tab.signsUp("kim", password, password), null);

    assert.deepEqual(await loginsOfTheSite(), [
      { username: "kim", password, kept: undefined },
    ]);
  });

test("the login of the user name takes the password that was made without one and sent, and the other login goes", async () => {
  const tab = new TabWithASignUp();
  const first = await tab.made("kim");
  await tab.signsUp("kim", first);
  const second = await tab.made();

  assert.equal(await tab.signsUp("kim", second), null);

  assert.deepEqual(await loginsOfTheSite(), [
    {
      username: "kim",
      password: second,
      kept: keptUntilThirtyDaysAfter(first),
    },
  ]);
});

test("the login of the user name keeps its password when another than the made one was sent, and is asked about unless it is its own", async () => {
  const tab = new TabWithASignUp();
  const first = await tab.made("kim");
  await tab.signsUp("kim", first);

  const second = await tab.made();
  assert.equal(await tab.signsUp("kim", first), null);
  const third = await tab.made();
  assert.deepEqual(await tab.signsUp("kim", typedByHand), {
    kind: "change",
    whose: "join.example.co.kr · kim",
  });

  assert.deepEqual(await loginsOfTheSite(), [
    {
      username: "kim",
      password: first,
      kept: keptUntilThirtyDaysAfter(second, third),
    },
  ]);
});

test("a made login gets no user name from a sign-in at a locked vault, and gets it at the next one", async () => {
  const tab = new TabWithASignUp();
  const password = await tab.made();
  await lockTheVault();

  assert.equal(await tab.signsUp("kim", password), null);
  await vault.open();
  const whileItWasLocked = await loginsOfTheSite();
  assert.equal(await tab.signsUp("kim", password), null);

  assert.deepEqual(
    [...whileItWasLocked, ...(await loginsOfTheSite())].map(
      ({ username }) => username,
    ),
    ["", "kim"],
  );
});

test("two made logins with a user name each stay when one is sent with the password of the other, and it is asked about", async () => {
  const tab = new TabWithASignUp();
  const ofKim = await tab.made("kim");
  await tab.signsUp("kim", ofKim);
  const ofLee = await tab.made("lee");

  assert.deepEqual(await tab.signsUp("lee", ofKim), {
    kind: "change",
    whose: "join.example.co.kr · lee",
  });

  assert.deepEqual(await loginsOfTheSite(), [
    { username: "kim", password: ofKim, kept: undefined },
    { username: "lee", password: ofLee, kept: undefined },
  ]);
});

test("a made login takes another user name that is sent with its password", async () => {
  const tab = new TabWithASignUp();
  const password = await tab.made("kim");
  await tab.signsUp("kim", password);

  assert.equal(await tab.signsUp("kim2", password), null);

  assert.deepEqual(await loginsOfTheSite(), [
    { username: "kim2", password, kept: undefined },
  ]);
});

test("a made login keeps its user name when none is sent, and nothing is asked", async () => {
  const tab = new TabWithASignUp();
  const password = await tab.made("kim");

  assert.equal(await tab.signsUp("", password), null);

  assert.deepEqual(await loginsOfTheSite(), [
    { username: "kim", password, kept: undefined },
  ]);
});

test("a made login without a name takes the one that is sent with a password of the person, and is asked about", async () => {
  const tab = new TabWithASignUp();
  const password = await tab.made();

  assert.deepEqual(await tab.signsUp("kim", typedByHand), {
    kind: "change",
    whose: "join.example.co.kr · kim",
  });

  assert.deepEqual(await loginsOfTheSite(), [
    { username: "kim", password, kept: undefined },
  ]);
});

test("a login that was there before gives its user name to no other", async () => {
  const before = loginOf("kim", { password: "one" });
  await vault.hold([before]);
  const tab = new TabWithASignUp();

  assert.deepEqual(await tab.signsUp("lee", "one"), {
    kind: "keep",
    whose: "lee · join.example.co.kr",
  });

  assert.deepEqual(await vault.entries(), [before]);
});

test("a made login takes no user name that is sent at another site", async () => {
  await new TabWithASignUp().made();
  const elsewhere = new TabWithASignUp("https://other.example.org/login");

  await elsewhere.signsUp("lee", typedByHand);

  assert.equal((await loginsOfTheSite())[0]?.username, "");
});
