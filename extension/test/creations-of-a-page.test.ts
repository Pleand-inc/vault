import assert from "node:assert/strict";
import { createPrivateKey, randomBytes } from "node:crypto";
import { beforeEach, test } from "node:test";

import { saveEntry } from "chrome-vault/src/entry-screens";
import { passkeyIn } from "chrome-vault/src/passkey-of-a-service";
import { LOCK_ALARM } from "chrome-vault/src/store";
import { bothAsTheyStood } from "chrome-vault/src/type-and-confirmation";
import type { Entry } from "chrome-vault/src/vault";
import {
  alice,
  entryWith,
  passkeyOf,
} from "chrome-vault/test/asks-of-a-service";
import {
  aMomentLater,
  callOf,
  company,
  creation,
  eventually,
  extension,
  extensionsWith,
  keptBy,
  localPage,
  named,
  nameOfTheCompany,
  signIn,
} from "chrome-vault/test/calls-of-pages";
import { publicKeyOf, read } from "chrome-vault/test/service-of-the-tests";

beforeEach(() => extension.beginAnew());

const base64UrlOf = (bytes: Buffer) => bytes.toString("base64url");
const bob = "bob@example.com";
const handleOfBob = base64UrlOf(Buffer.from("bob of the service"));

const passkeyAt = async (id: string) => {
  const passkey = passkeyIn(await extension.entry(id));
  assert.ok(passkey, `the entry ${id} holds a passkey`);
  return passkey;
};

const passkeysOfTheFile = async () =>
  (await extension.entries()).flatMap((entry) => passkeyIn(entry) ?? []);

const settledOrNot = async (call: ReturnType<typeof callOf>) => {
  await aMomentLater();
  return call.outcome();
};

test("a creation with no algorithm, one of the vault among others, this device named first and an account name of 1 or 64 bytes shows the question", async () => {
  for (const asked of [
    { parameters: [] },
    {
      parameters: [-257, -7].map((alg) => ({ type: "public-key", alg })),
    },
    { attachment: "platform" },
    { hints: ["client-device"] },
    { hints: ["client-device"], attachment: "cross-platform" },
    { hints: ["client-device", "security-key", "hybrid"] },
    { userHandle: base64UrlOf(randomBytes(1)) },
    { userHandle: base64UrlOf(randomBytes(64)) },
  ])
    assert.equal(
      await callOf(creation(asked)).isAnswered(),
      true,
      JSON.stringify(asked),
    );
});

test("a creation for another algorithm, a security key, a phone and an account name of no byte or 65 goes to the browser, on an open vault and on a locked one", async () => {
  const before = extension.vault;
  for (const change of [() => undefined, () => extension.lock()]) {
    change();
    for (const asked of [
      { parameters: [{ type: "public-key", alg: -257 }] },
      { hints: ["security-key"] },
      { hints: ["hybrid"] },
      { attachment: "cross-platform" },
      { userHandle: "" },
      { userHandle: base64UrlOf(randomBytes(65)) },
    ])
      assert.equal(
        await callOf(creation(asked)).isAnswered(),
        false,
        JSON.stringify(asked),
      );
  }
  assert.equal(extension.vault, before);
});

test("a creation before a vault was made and while the program does not answer goes to the browser", async () => {
  extension.vault = null;
  assert.equal(await callOf(creation()).isAnswered(), false);

  await extension.beginAnew();
  extension.isAway = true;
  assert.equal(await callOf(creation()).isAnswered(), false);
});

test("a creation that requires a large blob, and a creation and a sign-in with a payment go to the browser", async () => {
  await extension.hold([entryWith(await passkeyOf())]);
  for (const asked of [
    creation({
      extensions: extensionsWith({
        largeBlob: { support: "required", read: false, write: false },
      }),
    }),
    creation({ extensions: extensionsWith({ payment: true }) }),
    signIn({ extensions: extensionsWith({ payment: true }) }),
  ])
    assert.equal(await callOf(asked).isAnswered(), false);
});

test("no key pair is made before the press on a creation, and none after the vault was locked", async (t) => {
  const made = t.mock.method(crypto.subtle, "generateKey");
  const file = extension.vault;
  const call = callOf(creation());
  const question = await call.question();
  const { places } = await question.creation();
  assert.equal(await settledOrNot(call), null);

  extension.session.data.delete("dek");
  question.press({ kind: "keep", entry: null, held: places[0]?.held ?? null });

  await question.becomes("locked");
  assert.equal(await settledOrNot(call), null);
  assert.equal(made.mock.callCount(), 0);
  assert.equal(extension.vault, file);
});

test("a passkey goes into the login of its page and its user name without regard to case, whose other fields stay", async () => {
  const fits = entryWith(undefined, {
    username: "Alice@example.com",
    url: localPage,
    notes: "a note",
  });
  await extension.hold([
    entryWith(undefined, { username: bob, url: localPage }),
    entryWith(undefined, { url: "https://example.com" }),
    entryWith(undefined, { url: localPage, kind: "key", scheme: "bearer" }),
    fits,
  ]);
  const call = callOf(creation({ userName: "alicE@example.com" }));
  const question = await call.question();
  const { places, chosen } = await question.creation();

  assert.deepEqual(
    places.map(({ entry }) => entry),
    [fits.id, null],
  );
  assert.equal(chosen, fits.id);

  await question.keep();
  await call.registered();
  const { passkey, updatedAt, ...rest } = await extension.entry(fits.id);
  assert.notEqual(passkey, undefined);
  assert.notEqual(updatedAt, undefined);
  assert.deepEqual(rest, fits);
  assert.equal((await passkeysOfTheFile()).length, 1);
});

test("the question stands at the login of the person and offers the one of a company by its name, which takes the passkey when it is chosen", async () => {
  await extension.knowTheCompany();
  const own = entryWith(undefined, { url: localPage, title: "하 메일" });
  const shared = entryWith(undefined, {
    url: localPage,
    title: "가 메일",
    company,
  });
  await extension.hold([shared, own]);
  const call = callOf(creation());
  const question = await call.question();
  const { places, chosen } = await question.creation();

  assert.equal(chosen, own.id);
  assert.deepEqual(
    places.map((place) => [place.name, place.company]),
    [
      ["가 메일", nameOfTheCompany],
      ["하 메일", null],
      ["", null],
    ],
  );

  await question.keepAt(shared.id);
  const { credential } = await call.registered();
  assert.equal(named(await passkeyAt(shared.id)), credential);
  assert.equal((await extension.entry(own.id)).passkey, undefined);
});

test("with logins of companies alone the question stands at the first of them by name", async () => {
  await extension.knowTheCompany();
  const [na, ga] = ["나 메일", "가 메일"].map((title) =>
    entryWith(undefined, { url: localPage, title, company }),
  );
  assert.ok(na && ga);
  await extension.hold([na, ga]);
  const { places, chosen } = await (
    await callOf(creation()).question()
  ).creation();

  assert.equal(chosen, ga.id);
  assert.deepEqual(
    places.map(({ entry }) => entry),
    [ga.id, na.id, null],
  );
});

test("without a login that fits the passkey goes into a new entry with the host, the origin and the user name of the call and an empty password", async () => {
  await keptBy(creation());

  const [entry, ...others] = await extension.entries();
  assert.ok(entry);
  const { id: _, createdAt, updatedAt, passkey, ...rest } = entry;
  assert.deepEqual(others, []);
  assert.deepEqual(rest, {
    title: "localhost",
    url: localPage,
    username: alice,
    password: "",
    notes: "",
  });
  assert.equal(createdAt, updatedAt);
  assert.equal(passkeyIn(entry)?.addedAt, createdAt);
  assert.notEqual(passkey, undefined);
});

test("a login with a passkey of another user handle takes no further one", async () => {
  const held = await passkeyOf({ handle: Buffer.from("another account") });
  const entry = entryWith(held, { url: localPage });
  await extension.hold([entry]);
  const call = callOf(creation());
  const question = await call.question();

  assert.deepEqual(
    (await question.creation()).places.map((place) => place.entry),
    [null],
  );
  await question.keep();
  await call.registered();
  assert.deepEqual(await passkeyAt(entry.id), held);
  assert.equal((await extension.entries()).length, 2);
});

test("a passkey goes into the login as the file holds it at the press, and into a new entry when that login is gone or is a key", async () => {
  const chosen = entryWith(undefined, { url: localPage });
  const further = entryWith(undefined, { title: "더한 항목" });
  for (const [now, isInTheChosen] of [
    [[further, { ...chosen, password: "changed" }], true],
    [[further], false],
    [[further, { ...chosen, kind: "key", scheme: "bearer" }], false],
  ] satisfies [Entry[], boolean][]) {
    await extension.beginAnew();
    await extension.hold([chosen]);
    const call = callOf(creation());
    const question = await call.question();
    await extension.hold(now);

    await question.keep();
    const { credential } = await call.registered();
    const entries = await extension.entries();
    const holder = entries.find((entry) => passkeyIn(entry) !== null);
    assert.ok(holder);
    assert.equal(named(await passkeyAt(holder.id)), credential);
    assert.equal(holder.id === chosen.id, isInTheChosen);
    assert.equal(entries.length, now.length + (isInTheChosen ? 0 : 1));
    if (isInTheChosen) assert.equal(holder.password, "changed");
  }
});

test("a passkey is kept beside what other programs wrote twice between the reading and the write of the file", async () => {
  const others = [entryWith(undefined), entryWith(undefined)];
  const left = [...others];
  extension.beforeAWrite = async () => {
    const other = left.shift();
    if (other) await extension.hold([...(await extension.entries()), other]);
  };
  const { credential } = await keptBy(creation());

  const entries = await extension.entries();
  assert.deepEqual(entries.slice(0, 2), others);
  assert.deepEqual((await passkeysOfTheFile()).map(named), [credential]);
});

test("a passkey that another tab kept in the chosen login is replaced only after a further press", async () => {
  const entry = entryWith(undefined, { url: localPage });
  await extension.hold([entry]);
  const call = callOf(creation());
  const question = await call.question();
  const other = await keptBy(creation({ userHandle: handleOfBob }));

  await question.keep();
  const told = await question.answer();
  assert.ok(told.type === "came-meanwhile");
  assert.equal(told.entry, entry.id);
  assert.equal(await settledOrNot(call), null);
  assert.equal(named(await passkeyAt(entry.id)), other.credential);

  question.press({ kind: "keep", entry: told.entry, held: told.held });
  const { credential } = await call.registered();
  assert.equal(named(await passkeyAt(entry.id)), credential);
});

test("after a passkey came into the chosen login, a new entry takes the passkey of the call and the login keeps the other", async () => {
  const entry = entryWith(undefined, { url: localPage });
  await extension.hold([entry]);
  const call = callOf(creation());
  const question = await call.question();
  const other = await keptBy(creation({ userHandle: handleOfBob }));
  await question.keep();
  await question.answer();

  await question.keepAt(null);
  const { credential } = await call.registered();
  assert.equal(named(await passkeyAt(entry.id)), other.credential);
  assert.deepEqual(
    (await passkeysOfTheFile()).map(named).toSorted(),
    [credential, other.credential].toSorted(),
  );
});

test("a replacement whose passkey was changed by a match writes nothing at the first press", async () => {
  const entry = entryWith(await passkeyOf(), { url: localPage });
  await extension.hold([entry]);
  const call = callOf(creation());
  const question = await call.question();
  const matched = await passkeyOf();
  await extension.change(entry.id, { passkey: matched });

  await question.keep();
  assert.equal((await question.answer()).type, "came-meanwhile");
  assert.equal(await settledOrNot(call), null);
  assert.deepEqual(await passkeyAt(entry.id), matched);
});

test("a further creation for an account replaces its passkey, and the service accepts a sign-in with the new one", async () => {
  const first = await keptBy(creation());
  const call = callOf(creation());
  const question = await call.question();
  assert.equal((await question.creation()).isAReplacement, true);

  await question.keep();
  const second = await call.registered();
  assert.notEqual(second.credential, first.credential);
  assert.deepEqual((await passkeysOfTheFile()).map(named), [second.credential]);
  assert.equal((await extension.entries()).length, 1);

  const signing = callOf(signIn());
  await (await signing.question()).signInWith(0);
  await signing.signedInBy(second);
});

test("a device without a connection keeps a passkey of a service in an entry and signs in with it", async () => {
  const kept = await keptBy(creation());
  assert.deepEqual((await passkeysOfTheFile()).map(named), [kept.credential]);

  const signing = callOf(signIn());
  await (await signing.question()).signInWith(0);
  await signing.signedInBy(kept);
});

test("two logins with a passkey of the account are offered alone, and the chosen one alone gets the new passkey", async () => {
  await extension.knowTheCompany();
  const own = entryWith(await passkeyOf(), { url: localPage, title: "하" });
  const shared = entryWith(await passkeyOf(), {
    url: localPage,
    title: "가",
    company,
  });
  await extension.hold([shared, entryWith(undefined, { url: localPage }), own]);
  const call = callOf(creation());
  const question = await call.question();
  const { places, chosen } = await question.creation();
  assert.deepEqual(
    places.map(({ entry }) => entry),
    [shared.id, own.id],
  );
  assert.equal(chosen, own.id);

  await question.keepAt(shared.id);
  const { credential } = await call.registered();
  assert.equal(named(await passkeyAt(shared.id)), credential);
  assert.deepEqual(await passkeyAt(own.id), own.passkey);
});

test("another way at a replacement leaves the passkey of the login", async () => {
  const entry = entryWith(await passkeyOf(), { url: localPage });
  await extension.hold([entry]);
  const file = extension.vault;
  const call = callOf(creation());
  (await call.question()).press({ kind: "browser" });

  assert.deepEqual(await call.settled(), { kind: "browser" });
  assert.equal(extension.vault, file);
});

test("the field of a new passkey holds the six members, with a key of P-256 that another implementation reads", async () => {
  const before = Date.now();
  const { credential, publicKey } = await keptBy(
    creation({ userHandle: base64UrlOf(Buffer.alloc(64, 0xff)) }),
  );
  const [entry] = await extension.entries();
  assert.ok(entry);
  const passkey = await passkeyAt(entry.id);

  assert.deepEqual(Object.keys(passkey).toSorted(), [
    "addedAt",
    "credential",
    "privateKey",
    "rpId",
    "userHandle",
    "userName",
  ]);
  assert.match(passkey.credential, /^[A-Za-z\d+/]{43}=$/u);
  assert.deepEqual(Buffer.from(passkey.credential, "base64"), read(credential));
  assert.equal(
    createPrivateKey({
      format: "der",
      type: "pkcs8",
      key: Buffer.from(passkey.privateKey, "base64"),
    }).asymmetricKeyDetails?.namedCurve,
    "prime256v1",
  );
  assert.ok(publicKeyOf(passkey.privateKey).equals(publicKey));
  assert.deepEqual(
    [passkey.rpId, passkey.userHandle, passkey.userName],
    ["localhost", `${"/".repeat(84)}/w==`, alice],
  );
  assert.match(passkey.addedAt, /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/u);
  const added = Date.parse(passkey.addedAt);
  assert.ok(before <= added && added <= Date.now());
});

test("two creations give two credential identifiers and two private keys", async () => {
  await keptBy(creation());
  await keptBy(creation({ userHandle: handleOfBob, userName: bob }));

  const passkeys = await passkeysOfTheFile();
  assert.equal(passkeys.length, 2);
  for (const member of ["credential", "privateKey"] as const)
    assert.equal(new Set(passkeys.map((each) => each[member])).size, 2, member);
});

test("a user name of more than 256 bytes is kept as the characters that fit into them", async () => {
  await keptBy(creation({ userName: "가".repeat(100) }));

  const [entry] = await extension.entries();
  assert.ok(entry);
  assert.equal(entry.username, "가".repeat(85));
  assert.equal((await passkeyAt(entry.id)).userName, "가".repeat(85));
});

test("the page has no answer before the write of the file ended", async () => {
  let endTheWrite: (() => void) | undefined;
  extension.beforeAWrite = () =>
    new Promise((resolve) => {
      endTheWrite = resolve;
    });
  const call = callOf(creation());
  await (await call.question()).keep();
  const end = await eventually("the write began", () => endTheWrite);
  assert.equal(await settledOrNot(call), null);

  end();
  await call.registered();
});

test("a write that fails gives a reason and no answer, and the next press keeps one passkey", async () => {
  const call = callOf(creation());
  const question = await call.question();
  extension.refusesWrites = true;
  await question.keep();
  assert.deepEqual(await question.answer(), {
    type: "reason",
    reason: "not-kept",
  });
  assert.equal(await settledOrNot(call), null);

  extension.refusesWrites = false;
  await question.keep();
  await call.registered();
  assert.equal((await passkeysOfTheFile()).length, 1);
});

test("a creation that excludes a passkey of the vault names the account of that passkey and ends with an InvalidStateError at a close and at Escape", async () => {
  const held = await passkeyOf();
  await extension.hold([entryWith(held)]);
  const file = extension.vault;
  const asked = creation({
    userName: "alice.new@example.com",
    userHandle: handleOfBob,
    excluded: [named(held)],
  });
  for (const isEscape of [false, true]) {
    const call = callOf(asked);
    const question = await call.question();
    assert.deepEqual(await question.whole(), {
      kind: "excluded",
      service: "localhost",
      account: alice,
    });
    assert.equal(await settledOrNot(call), null);

    if (isEscape) call.say({ type: "end", by: "escape" });
    else question.press({ kind: "close" });
    assert.deepEqual(await call.settled(), {
      kind: "error",
      error: "InvalidStateError",
    });
  }
  assert.equal(extension.vault, file);
});

test("a creation that excludes a credential of no entry and one of another service shows the question of a creation", async () => {
  const elsewhere = await passkeyOf({ rpId: "example.com" });
  await extension.hold([entryWith(elsewhere)]);
  const call = callOf(
    creation({
      excluded: [base64UrlOf(randomBytes(32)), named(elsewhere)],
    }),
  );

  assert.equal((await (await call.question()).whole()).kind, "creation");
});

test("another way at an excluded passkey gives the call to the browser", async () => {
  const held = await passkeyOf();
  await extension.hold([entryWith(held)]);
  const call = callOf(creation({ excluded: [named(held)] }));
  (await call.question()).press({ kind: "browser" });

  assert.deepEqual(await call.settled(), { kind: "browser" });
});

test("a press while the program does not answer gives a reason and no answer, and the next one keeps the passkey", async () => {
  const call = callOf(creation());
  const question = await call.question();
  extension.isAway = true;
  await question.keep();
  assert.deepEqual(await question.answer(), {
    type: "reason",
    reason: "not-read",
  });
  assert.equal(await settledOrNot(call), null);

  extension.isAway = false;
  await question.keep();
  await call.registered();
});

test("a press that keeps a passkey puts the lock off, and the call before it does not", async () => {
  const call = callOf(creation());
  const question = await call.question();
  assert.deepEqual(extension.alarms, []);

  await question.keep();
  await call.registered();
  assert.deepEqual(
    (await eventually("the lock is put off", () => extension.alarms[0])).name,
    LOCK_ALARM,
  );
});

test("a new passkey takes the mark of a passkey to change away and leaves that of a password", async () => {
  await extension.knowTheCompany();
  const since = "2026-12-05T09:10:11.012Z";
  const entry = entryWith(await passkeyOf(), {
    url: localPage,
    company,
    passwordToChangeSince: since,
    passkeyToChangeSince: since,
  });
  await extension.hold([entry]);
  const { credential } = await keptBy(creation());

  const kept = await extension.entry(entry.id);
  assert.equal(named(await passkeyAt(entry.id)), credential);
  assert.equal(kept.passwordToChangeSince, since);
  assert.equal("passkeyToChangeSince" in kept, false);
});

test("a passkey goes into the entry that the chosen one moved to while the question stood", async () => {
  await extension.knowTheCompany();
  const entry = entryWith(undefined, { url: localPage });
  await extension.hold([entry]);
  const call = callOf(creation());
  const question = await call.question();
  await extension.hold(
    saveEntry(await extension.entries(), entry.id, {
      title: entry.title,
      url: entry.url,
      username: entry.username,
      notes: "",
      password: "",
      company,
      change: { chosen: "as-it-stood", recipes: null, issuers: null },
      typeAndConfirmation: bothAsTheyStood,
    }),
  );

  await question.keep();
  const { credential } = await call.registered();
  const [old, moved] = await extension.entries();
  assert.ok(old && moved);
  assert.equal(old.movedTo, moved.id);
  assert.equal(old.passkey, undefined);
  assert.equal(moved.company, company);
  assert.equal(named(await passkeyAt(moved.id)), credential);
});
