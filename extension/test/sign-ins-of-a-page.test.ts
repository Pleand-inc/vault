import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { beforeEach, test } from "node:test";

import { bytesToB64 } from "chrome-vault/src/crypto";
import { saveEntry } from "chrome-vault/src/entry-screens";
import { withoutTheEntry } from "chrome-vault/src/moves";
import type { PasskeyOfAService } from "chrome-vault/src/passkey-of-a-service";
import { LOCK_ALARM } from "chrome-vault/src/store";
import { bothAsTheyStood } from "chrome-vault/src/type-and-confirmation";
import type { Entry } from "chrome-vault/src/vault";
import {
  alice,
  entryWith,
  handleOfAlice,
  passkeyOf,
} from "chrome-vault/test/asks-of-a-service";
import {
  aMomentLater,
  callOf,
  company,
  creation,
  eventually,
  extension,
  keptBy,
  localPage,
  named,
  nameOfTheCompany,
  signIn,
} from "chrome-vault/test/calls-of-pages";
import { serverOfTheTests } from "chrome-vault/test/fake-server";
import { twoDevices } from "chrome-vault/test/match-devices";
import type { MatchingDevice } from "chrome-vault/test/match-devices";
import { publicKeyOf } from "chrome-vault/test/service-of-the-tests";

beforeEach(() => extension.beginAnew());

const registeredWith = (passkey: PasskeyOfAService) => ({
  credential: named(passkey),
  publicKey: publicKeyOf(passkey.privateKey),
});

const goesToTheBrowser = async (asked = signIn()) =>
  assert.equal(await callOf(asked).isAnswered(), false);

const settledOrNot = async (call: ReturnType<typeof callOf>) => {
  await aMomentLater();
  return call.outcome();
};

test("a sign-in without a list and with one that names the passkey among others shows the question", async () => {
  const passkey = await passkeyOf();
  await extension.hold([entryWith(passkey)]);
  for (const allowed of [
    undefined,
    [randomBytes(32).toString("base64url"), named(passkey)],
  ])
    assert.equal(await callOf(signIn({ allowed })).isAnswered(), true);
});

test("a sign-in goes to the browser while the vault holds no passkey, one of another service, one that the list does not name, one in a key, and while the program does not answer", async () => {
  const passkey = await passkeyOf();
  await goesToTheBrowser();
  await extension.hold([entryWith(await passkeyOf({ rpId: "example.com" }))]);
  await goesToTheBrowser();
  await extension.hold([entryWith(passkey, { kind: "key", scheme: "bearer" })]);
  await goesToTheBrowser();
  await extension.hold([entryWith(passkey)]);
  await goesToTheBrowser(
    signIn({ allowed: [randomBytes(32).toString("base64url")] }),
  );
  extension.isAway = true;
  await goesToTheBrowser();
});

test("an entry that comes into the file while a page is open is offered at the next sign-in of that page", async () => {
  const call = callOf(signIn());
  assert.deepEqual(await call.settled(), { kind: "browser" });

  await extension.hold([entryWith(await passkeyOf())]);
  assert.equal(await call.page.call(signIn()).isAnswered(), true);
});

test("the question lists the accounts of the service by the names of their entries, that of a company with its name, and a list of the call leaves the named one alone", async () => {
  await extension.knowTheCompany();
  const ofTheCompany = await passkeyOf();
  await extension.hold([
    entryWith(await passkeyOf(), { title: "나 메일" }),
    entryWith(await passkeyOf({ userName: "" }), { title: "가 메일" }),
    entryWith(ofTheCompany, { title: "다 메일", company }),
    entryWith(await passkeyOf({ rpId: "example.com" })),
  ]);

  const view = await (await callOf(signIn()).question()).signIn();
  assert.equal(view.service, "localhost");
  assert.deepEqual(
    view.accounts.map((each) => [each.name, each.userName, each.company]),
    [
      ["가 메일", "", null],
      ["나 메일", alice, null],
      ["다 메일", alice, nameOfTheCompany],
    ],
  );

  const { accounts } = await (
    await callOf(signIn({ allowed: [named(ofTheCompany)] })).question()
  ).signIn();
  assert.deepEqual(
    accounts.map((each) => each.name),
    ["다 메일"],
  );
});

const daysInTheQuestionOf = async (entries: Entry[]) => {
  await extension.hold(entries);
  const { accounts } = await (await callOf(signIn()).question()).signIn();
  return accounts.map(({ kept }) => kept);
};

const keptAs = async (addedAt: Date, more: Partial<Entry> = {}) =>
  entryWith(await passkeyOf({ addedAt }), { title: "localhost", ...more });

test("accounts of one name show the day on which their passkey was kept, with another year named, and one of another name shows none", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 22, 12) });
  const ofBob = await passkeyOf({ userName: "bob@example.com" });

  assert.deepEqual(
    await daysInTheQuestionOf([
      await keptAs(new Date(2026, 11, 3)),
      await keptAs(new Date(2025, 10, 20)),
      entryWith(ofBob, { title: "localhost" }),
    ]),
    ["12월 3일에 보관", "2025년 11월 20일에 보관", null],
  );
});

test("accounts of one name and one day show the time too, and the one of another day the day alone", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 22, 12) });

  assert.deepEqual(
    await daysInTheQuestionOf([
      await keptAs(new Date(2026, 11, 3, 9, 5)),
      await keptAs(new Date(2026, 11, 3, 15, 20)),
      await keptAs(new Date(2026, 11, 4)),
    ]),
    [
      "12월 3일 오전 9시 5분에 보관",
      "12월 3일 오후 3시 20분에 보관",
      "12월 4일에 보관",
    ],
  );
});

test("accounts of one name that a company or the name of an entry tells apart show no day", async () => {
  await extension.knowTheCompany();
  const day = new Date(2026, 11, 3);

  assert.deepEqual(
    await daysInTheQuestionOf([
      await keptAs(day, { title: "메일" }),
      await keptAs(day, { title: "메일", company }),
      await keptAs(day, { title: "은행" }),
    ]),
    [null, null, null],
  );
});

test("an account whose passkey holds no day that can be read is listed without one", async () => {
  const day = new Date(2025, 11, 3);
  const withoutADay = { ...(await passkeyOf()), addedAt: "" };

  assert.deepEqual(
    await daysInTheQuestionOf([
      entryWith(withoutADay, { title: "localhost" }),
      await keptAs(day),
    ]),
    [null, "2025년 12월 3일에 보관"],
  );
});

test("the service accepts the assertion of the second of two accounts for its public key and its user handle", async () => {
  const second = await passkeyOf({ handle: Buffer.from("the second") });
  await extension.hold([
    entryWith(await passkeyOf(), { title: "가" }),
    entryWith(second, { title: "나" }),
  ]);
  const call = callOf(signIn());
  await (await call.question()).signInWith(1);

  assert.equal(
    (await call.signedInBy(registeredWith(second))).toString(),
    "the second",
  );
});

test("the question lists the accounts of a further file among those of the first by their names, each with the company of its own file, and the choice of one signs in with its passkey", async () => {
  const atHome = await passkeyOf({ handle: Buffer.from("at home") });
  const inUse = entryWith(atHome, { title: "나 메일" });
  await extension.hold([
    { ...entryWith(await passkeyOf(), { title: "가 메일" }), id: inUse.id },
    entryWith(await passkeyOf(), { title: "다 메일" }),
  ]);
  const own = await extension.holdInAFurtherFile([
    inUse,
    entryWith(await passkeyOf(), { title: "라 메일", company }),
  ]);
  await extension.knowTheCompany(own);
  const call = callOf(signIn());
  const question = await call.question();

  assert.deepEqual(
    (await question.signIn()).accounts.map((each) => [each.name, each.company]),
    [
      ["가 메일", null],
      ["나 메일", null],
      ["다 메일", null],
      ["라 메일", nameOfTheCompany],
    ],
  );
  await question.signInWith(1);
  assert.equal(
    (await call.signedInBy(registeredWith(atHome))).toString(),
    "at home",
  );
});

test("the service accepts each of three sign-ins with a kept passkey, with and without a list, the counter at 0 and the user handle of the creation", async () => {
  const registered = await keptBy(creation());
  for (const allowed of [undefined, [registered.credential], undefined]) {
    const call = callOf(signIn({ allowed }));
    await (await call.question()).signInWith(0);
    assert.deepEqual(await call.signedInBy(registered), handleOfAlice);
  }
});

const showThePagesTo = (device: MatchingDevice) => {
  extension.vault = device.file();
  extension.session.data.set("dek", bytesToB64(device.dek));
};

test("the service accepts the assertion that another device of the person gives with a passkey that came to it by a match", async () => {
  const { one, two } = await twoDevices(serverOfTheTests());
  showThePagesTo(one);
  const registered = await keptBy(creation());
  one.vault = extension.vault;
  await one.match();
  await two.match();
  showThePagesTo(two);

  const call = callOf(signIn());
  await (await call.question()).signInWith(0);

  assert.deepEqual(await call.signedInBy(registered), handleOfAlice);
});

test("a passkey signs in when the file holds it in another entry at the press", async () => {
  const passkey = await passkeyOf();
  await extension.hold([entryWith(passkey)]);
  const call = callOf(signIn());
  const question = await call.question();
  await extension.hold([entryWith(passkey)]);

  await question.signInWith(0);
  await call.signedInBy(registeredWith(passkey));
});

test("a passkey that left the file and a key that cannot sign give a reason and no answer until another press", async () => {
  const entry = entryWith(await passkeyOf());
  for (const now of [
    [],
    [
      {
        ...entry,
        passkey: {
          ...entry.passkey,
          privateKey: randomBytes(32).toString("base64"),
        },
      },
    ],
  ]) {
    await extension.hold([entry]);
    const call = callOf(signIn());
    const question = await call.question();
    await extension.hold(now);
    await question.signInWith(0);

    assert.deepEqual(await question.answer(), {
      type: "reason",
      reason: "not-signed",
    });
    assert.equal(await settledOrNot(call), null);
    question.press({ kind: "browser" });
    assert.deepEqual(await call.settled(), { kind: "browser" });
  }
});

test("a press while the program does not answer gives a reason, after which the account signs in, goes to the browser or is closed", async () => {
  const passkey = await passkeyOf();
  await extension.hold([entryWith(passkey)]);
  for (const next of ["sign-in", "browser", "close"] as const) {
    const call = callOf(signIn());
    const question = await call.question();
    extension.isAway = true;
    await question.signInWith(0);
    assert.deepEqual(await question.answer(), {
      type: "reason",
      reason: "not-read",
    });
    assert.equal(await settledOrNot(call), null);

    extension.isAway = false;
    if (next === "sign-in") {
      await question.signInWith(0);
      await call.signedInBy(registeredWith(passkey));
      continue;
    }
    question.press({ kind: next });
    assert.deepEqual(
      await call.settled(),
      next === "browser"
        ? { kind: "browser" }
        : { kind: "error", error: "NotAllowedError" },
    );
  }
});

test("no signature is made before the press, and none for a press that comes after the vault was locked", async (t) => {
  const signed = t.mock.method(crypto.subtle, "sign");
  await extension.hold([entryWith(await passkeyOf())]);
  const call = callOf(signIn());
  const question = await call.question();
  await question.signIn();
  assert.equal(await settledOrNot(call), null);

  extension.session.data.delete("dek");
  await question.signInWith(0);
  await question.becomes("locked");
  assert.equal(await settledOrNot(call), null);
  assert.equal(signed.mock.callCount(), 0);
});

test("a sign-in puts the lock off at its press, and calls that are taken back do not", async () => {
  await extension.hold([entryWith(await passkeyOf())]);
  for (let minute = 0; minute < 10; minute++) {
    const call = callOf(signIn());
    await call.question();
    call.say({ type: "end", by: "abort" });
    await call.settled();
  }
  await aMomentLater();
  assert.deepEqual(extension.alarms, []);

  const call = callOf(signIn());
  await (await call.question()).signInWith(0);
  assert.deepEqual(
    (await eventually("the lock is put off", () => extension.alarms[0])).name,
    LOCK_ALARM,
  );
});

const right = await passkeyOf();

for (const [name, passkey] of Object.entries({
  "a text": "a passkey",
  "an empty object": {},
  "one without a private key": { ...right, privateKey: undefined },
  "a user handle of 65 bytes": {
    ...right,
    userHandle: randomBytes(65).toString("base64"),
  },
  "a credential that is no base64": { ...right, credential: "no base64!" },
  ...Object.fromEntries(
    Object.keys(right).map((member) => [
      `a number as ${member}` as const,
      { ...right, [member]: 1 },
    ]),
  ),
  "an empty credential": { ...right, credential: "" },
  "an empty private key": { ...right, privateKey: "" },
  "a private key that is no base64": { ...right, privateKey: "no base64!" },
  "an empty user handle": { ...right, userHandle: "" },
  "a user handle that is no base64": { ...right, userHandle: "no base64!" },
  "an empty RP ID": { ...right, rpId: "" },
}))
  test(`a sign-in goes to the browser for a field with ${name}, and the field stays as it is when another entry is kept`, async () => {
    const entry = entryWith(undefined, { passkey });
    await extension.hold([entry]);
    const { passkey: held } = await extension.entry(entry.id);

    assert.equal(await callOf(signIn()).isAnswered(), false);
    await keptBy(creation({ userName: "another@example.com" }));
    assert.deepEqual((await extension.entry(entry.id)).passkey, held);
  });

test("a passkey with a member that the extension does not know signs in and keeps that member in the popup", async () => {
  const passkey = { ...right, ofAnotherProgram: ["kept"] };
  const entry = entryWith(passkey);
  await extension.hold([entry]);
  await extension.hold(
    saveEntry(await extension.entries(), entry.id, {
      title: "another title",
      url: entry.url,
      username: "another@example.com",
      notes: "another note",
      password: "another password",
      company: null,
      change: { chosen: "as-it-stood", recipes: null, issuers: null },
      typeAndConfirmation: bothAsTheyStood,
    }),
  );
  assert.deepEqual((await extension.entry(entry.id)).passkey, passkey);

  const call = callOf(signIn());
  await (await call.question()).signInWith(0);
  await call.signedInBy(registeredWith(passkey));
});

test("a login of a company that moved to the person is offered once, without the company, and signs in", async () => {
  await extension.knowTheCompany();
  const passkey = await passkeyOf();
  const entry = entryWith(passkey, { company });
  await extension.hold(
    saveEntry([entry], entry.id, {
      title: entry.title,
      url: entry.url,
      username: entry.username,
      notes: "",
      password: "",
      company: null,
      change: { chosen: "as-it-stood", recipes: null, issuers: null },
      typeAndConfirmation: bothAsTheyStood,
    }),
  );
  const call = callOf(signIn());
  const question = await call.question();

  assert.deepEqual(
    (await question.signIn()).accounts.map((each) => each.company),
    [null],
  );
  await question.signInWith(0);
  await call.signedInBy(registeredWith(passkey));
});

test("a passkey of a company signs in until its entry is taken out of the file", async () => {
  await extension.knowTheCompany();
  const passkey = await passkeyOf();
  const entry = entryWith(passkey, { company, url: localPage });
  await extension.hold([entry]);
  const call = callOf(signIn());
  await (await call.question()).signInWith(0);
  await call.signedInBy(registeredWith(passkey));

  await extension.hold(withoutTheEntry([entry], entry.id));
  assert.equal(await callOf(signIn()).isAnswered(), false);
});
