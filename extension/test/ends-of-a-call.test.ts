import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { canAnswerAt } from "chrome-vault/src/passkey-calls";
import type { PasskeyOfAService } from "chrome-vault/src/passkey-of-a-service";
import { checkForUpdate } from "chrome-vault/src/update";
import {
  alice,
  entryWith,
  passkeyOf,
} from "chrome-vault/test/asks-of-a-service";
import {
  PageOfTheTests,
  QuestionOfTheTests,
  aMomentLater,
  callOf,
  creation,
  eventually,
  extension,
  named,
  signIn,
} from "chrome-vault/test/calls-of-pages";
import { publicKeyOf } from "chrome-vault/test/service-of-the-tests";
import { milliseconds } from "code-checks/values/time";

beforeEach(() => extension.beginAnew());

const tenSeconds = milliseconds.of(10_000);

type CallOfTheTests = ReturnType<typeof callOf>;

const notAllowed = { kind: "error", error: "NotAllowedError" } as const;
const pending = { kind: "error", error: "OperationError" } as const;
const lockedAt = (of: VaultPasskeyCall["kind"]) => ({
  kind: "locked",
  of,
  service: "localhost",
});

const registeredWith = (passkey: PasskeyOfAService) => ({
  credential: named(passkey),
  publicKey: publicKeyOf(passkey.privateKey),
});

const outcomeOfNow = async (call: CallOfTheTests) => {
  await aMomentLater();
  return call.outcome();
};

async function heldPasskey() {
  const passkey = await passkeyOf();
  await extension.hold([entryWith(passkey)]);
  return passkey;
}

const waysToEnd = {
  "a close": (_: CallOfTheTests, press: (kind: "close") => void) =>
    press("close"),
  Escape: (call: CallOfTheTests) => call.say({ type: "end", by: "escape" }),
  "the end of the time": (call: CallOfTheTests) =>
    call.say({ type: "end", by: "time" }),
  "the removal of the element": (call: CallOfTheTests) =>
    call.say({ type: "end", by: "removal" }),
};

for (const [name, end] of Object.entries(waysToEnd))
  test(`${name} gives a NotAllowedError at a creation and at a sign-in, on an open vault and on a locked one, and writes nothing`, async () => {
    await heldPasskey();
    const file = extension.vault;
    for (const change of [() => undefined, () => extension.lock()]) {
      change();
      for (const asked of [
        creation({ userName: "bob@example.com", userHandle: "Ym9i" }),
        signIn(),
      ]) {
        const call = callOf(asked);
        const question = await call.question();
        end(call, (kind) => question.press({ kind }));
        assert.deepEqual(await call.settled(), notAllowed);
      }
    }
    assert.equal(extension.vault, file);
  });

test("another way gives the call to the browser at a creation, a sign-in and a locked vault, and the vault keeps nothing", async () => {
  await heldPasskey();
  const file = extension.vault;
  for (const change of [() => undefined, () => extension.lock()]) {
    change();
    for (const asked of [creation(), signIn()]) {
      const call = callOf(asked);
      (await call.question()).press({ kind: "browser" });
      assert.deepEqual(await call.settled(), { kind: "browser" });
    }
  }
  assert.equal(extension.vault, file);
});

test("a call that is taken back while its question stands ends with an AbortError, and no key and no signature is made", async (t) => {
  await heldPasskey();
  const file = extension.vault;
  const made = t.mock.method(crypto.subtle, "generateKey");
  const signed = t.mock.method(crypto.subtle, "sign");
  for (const asked of [creation(), signIn()]) {
    const call = callOf(asked);
    await call.question();
    call.say({ type: "end", by: "abort" });
    assert.deepEqual(await call.settled(), {
      kind: "error",
      error: "AbortError",
    });
  }
  assert.deepEqual([made.mock.callCount(), signed.mock.callCount()], [0, 0]);
  assert.equal(extension.vault, file);
});

test("a call that is taken back after the press keeps its passkey and is answered", async () => {
  let endTheWrite: (() => void) | undefined;
  extension.beforeAWrite = () =>
    new Promise((resolve) => {
      endTheWrite = resolve;
    });
  const call = callOf(creation());
  await (await call.question()).keep();
  const end = await eventually("the write began", () => endTheWrite);
  call.say({ type: "end", by: "abort" });
  assert.equal(await outcomeOfNow(call), null);

  end();
  await call.registered();
  assert.equal((await extension.entries()).length, 1);
});

test("a call that was taken back after a press that failed ends with the AbortError", async () => {
  const call = callOf(creation());
  const question = await call.question();
  extension.refusesWrites = true;
  await question.keep();
  call.say({ type: "end", by: "abort" });

  assert.deepEqual(await call.settled(), {
    kind: "error",
    error: "AbortError",
  });
});

test("a sign-in on a locked vault asks to open it, whether the vault holds a passkey for it or none", async () => {
  await heldPasskey();
  extension.lock();
  const holding = await (await callOf(signIn()).question()).whole();
  await extension.hold([]);
  const empty = await (await callOf(signIn()).question()).whole();

  assert.deepEqual(
    [holding, empty],
    [lockedAt("sign-in"), lockedAt("sign-in")],
  );
});

test("a creation on a locked vault asks to open it without the name of the account, also when it excludes a passkey of the vault", async () => {
  const passkey = await heldPasskey();
  extension.lock();
  for (const excluded of [[], [named(passkey)]])
    assert.deepEqual(
      await (await callOf(creation({ excluded })).question()).whole(),
      lockedAt("creation"),
    );
});

test("a sign-in before a vault was made, and on a locked one while the program does not answer goes to the browser", async () => {
  extension.vault = null;
  assert.equal(await callOf(signIn()).isAnswered(), false);

  await extension.beginAnew();
  extension.lock();
  extension.isAway = true;
  assert.equal(await callOf(signIn()).isAnswered(), false);
});

test("the button that opens the vault opens the popup in the window of the page and leaves the question", async () => {
  extension.lock();
  const call = callOf(signIn());
  (await call.question()).press({ kind: "open" });

  assert.equal(
    await eventually("the popup opens", () => extension.windowsOfThePopup[0]),
    call.page.window,
  );
  assert.equal(await outcomeOfNow(call), null);
});

test("a sign-in goes on with the accounts when the vault is opened, and not before", async () => {
  const passkey = await heldPasskey();
  extension.lock();
  const call = callOf(signIn());
  const question = await call.question();
  assert.deepEqual(await question.whole(), lockedAt("sign-in"));

  extension.open();
  await question.becomes("sign-in");
  await question.signInWith(0);
  await call.signedInBy(registeredWith(passkey));
});

test("a creation goes on with the name of the account when the vault is opened", async () => {
  extension.lock();
  const call = callOf(creation());
  const question = await call.question();
  extension.open();
  const view = await question.becomes("creation");
  assert.ok(view.kind === "creation");
  assert.equal(view.account, alice);

  await question.keep();
  await call.registered();
  assert.equal((await extension.entries()).length, 1);
});

test("a call in a tab that is not in front goes on when the tab is shown again, and not when the vault is opened", async () => {
  extension.lock();
  const call = callOf(signIn());
  await call.question();
  call.say({ type: "visibility", isShown: false });
  extension.open();
  assert.equal(await outcomeOfNow(call), null);

  call.say({ type: "visibility", isShown: true });
  assert.deepEqual(await call.settled(), { kind: "browser" });
});

test("a sign-in that no passkey of the opened vault fits goes to the browser without a further question", async () => {
  await extension.hold([
    entryWith(await passkeyOf({ rpId: "example.com" })),
    entryWith(await passkeyOf()),
  ]);
  const elsewhere = named(await passkeyOf());
  extension.lock();
  const call = callOf(signIn({ allowed: [elsewhere] }));
  const question = await call.question();
  extension.open();

  assert.deepEqual(await call.settled(), { kind: "browser" });
  assert.deepEqual(question.views, [lockedAt("sign-in")]);
});

test("a vault that locks under a creation asks to be opened, and the creation goes on after it", async () => {
  const call = callOf(creation());
  const question = await call.question();
  await question.creation();
  extension.lock();
  assert.deepEqual(await question.becomes("locked"), lockedAt("creation"));

  extension.open();
  await question.becomes("creation");
  await question.keep();
  await call.registered();
});

test("a vault that locks under a sign-in asks to be opened without an account, and the sign-in goes on after it", async () => {
  const passkey = await heldPasskey();
  const call = callOf(signIn());
  const question = await call.question();
  await question.signIn();
  extension.lock();
  assert.deepEqual(await question.becomes("locked"), lockedAt("sign-in"));

  extension.open();
  await question.becomes("sign-in");
  await question.signInWith(0);
  await call.signedInBy(registeredWith(passkey));
});

test("each further call of a tab gets an OperationError while its question stands, and the first one is answered", async () => {
  await heldPasskey();
  const page = new PageOfTheTests();
  const first = page.call(
    creation({ userName: "bob@example.com", userHandle: "Ym9i" }),
  );
  const question = await first.question();
  for (const asked of [signIn(), creation(), signIn(), creation()])
    assert.deepEqual(await page.call(asked).settled(), pending);
  assert.equal(question.views.length, 1);

  await question.keep();
  await first.registered();
});

test("a second call that comes before the question of the first is shown gets the OperationError, and is answered when the first went to the browser", async () => {
  const page = new PageOfTheTests();
  const toTheBrowser = page.call(signIn());
  const second = page.call(creation());
  const third = page.call(creation());

  assert.deepEqual(await toTheBrowser.settled(), { kind: "browser" });
  await second.question();
  assert.deepEqual(await third.settled(), pending);
});

test("a further call for an RP ID that does not fit goes to the browser while a question stands", async () => {
  const page = new PageOfTheTests();
  await page.call(creation()).question();

  assert.equal(
    await page.call(creation({ rpId: "example.com" })).isAnswered(),
    false,
  );
});

test("the questions of two tabs are each answered for their own challenge", async () => {
  const passkey = await heldPasskey();
  const [one, other] = [callOf(signIn()), callOf(signIn())];
  const [ofTheOne, ofTheOther] = [await one.question(), await other.question()];

  await ofTheOther.signInWith(0);
  await other.signedInBy(registeredWith(passkey));
  assert.equal(await outcomeOfNow(one), null);
  await ofTheOne.signInWith(0);
  await one.signedInBy(registeredWith(passkey));
});

test("a call after a question that was closed shows a question", async () => {
  const page = new PageOfTheTests();
  const first = page.call(creation());
  (await first.question()).press({ kind: "close" });
  await first.settled();

  assert.equal(await page.call(creation()).isAnswered(), true);
});

test("a call whose document went away makes no key and no signature for a press, and writes nothing", async (t) => {
  await heldPasskey();
  const file = extension.vault;
  const made = t.mock.method(crypto.subtle, "generateKey");
  const signed = t.mock.method(crypto.subtle, "sign");
  for (const asked of [creation(), signIn()]) {
    const call = callOf(asked);
    const question = await call.question();
    call.goAway();
    if (asked.kind === "creation") await question.keep();
    else await question.signInWith(0);
    await aMomentLater();
  }
  assert.deepEqual([made.mock.callCount(), signed.mock.callCount()], [0, 0]);
  assert.equal(extension.vault, file);
});

test("a press from the document of the question of another tab signs nothing, and the call goes on waiting", async (t) => {
  await heldPasskey();
  const signed = t.mock.method(crypto.subtle, "sign");
  const [first, second] = [callOf(signIn()), callOf(signIn())];
  const account = (await (await first.question()).signIn()).accounts[0];
  await second.question();
  assert.ok(account);

  first.questionBy(second.page).press({
    kind: "sign-in",
    entry: account.entry,
    credential: account.credential,
  });
  assert.equal(await outcomeOfNow(first), null);
  assert.equal(await outcomeOfNow(second), null);
  assert.equal(signed.mock.callCount(), 0);
});

test("a press from another document in the tab of the question signs nothing, though it names the call", async (t) => {
  await heldPasskey();
  const signed = t.mock.method(crypto.subtle, "sign");
  const call = callOf(signIn());
  const account = (await (await call.question()).signIn()).accounts[0];
  assert.ok(account);
  const { page } = call;
  const ofAnotherDocument = Object.assign(new PageOfTheTests(), {
    sender: () => page.sender(),
  });

  call.questionBy(ofAnotherDocument).press({
    kind: "sign-in",
    entry: account.entry,
    credential: account.credential,
  });
  assert.equal(await outcomeOfNow(call), null);
  assert.equal(signed.mock.callCount(), 0);
});

test("the document of the question in a frame that the page made is told nothing, while no question stands and while one does", async () => {
  await heldPasskey();
  const page = new PageOfTheTests();
  const before = new QuestionOfTheTests(page, "a token of the page");
  await page.call(signIn()).question();
  const beside = new QuestionOfTheTests(page, "another token of the page");
  await aMomentLater();

  assert.deepEqual([before.views, beside.views], [[], []]);
});

test("a question that begins again after the background script was stopped takes the press", async () => {
  const page = new PageOfTheTests();
  const call = page.call(creation(), { isStanding: true });
  const question = call.questionBy(page, "creation");
  await aMomentLater();
  question.press({ kind: "keep", entry: null, held: null });

  await call.registered();
  assert.equal((await extension.entries()).length, 1);
});

test("a page can be answered whether the vault is open, locked or not made yet, and one at an address, a host of one label or a public suffix cannot", async () => {
  for (const change of [
    () => undefined,
    () => extension.lock(),
    () => {
      extension.vault = null;
    },
  ]) {
    change();
    assert.equal(await canAnswerAt("http://localhost:3000"), true);
  }
  for (const origin of [
    "https://10.0.0.1",
    "https://intranet",
    "https://github.io",
    undefined,
  ])
    assert.equal(await canAnswerAt(origin), false, origin);
});

test("an installed update waits while a question stands and is loaded at the first check after it", async (t) => {
  const page = new PageOfTheTests();
  const call = page.call(creation());
  const question = await call.question();
  let reloads = 0;
  Object.assign(chrome.runtime, {
    reload: () => {
      reloads += 1;
    },
  });
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ version: "1.1.1" }),
  );
  assert.equal(await checkForUpdate({ throttleMs: tenSeconds }), "none");
  assert.equal(reloads, 0);

  question.press({ kind: "close" });
  await call.settled();
  await aMomentLater();
  assert.equal(await checkForUpdate({ throttleMs: tenSeconds }), "reload");
  assert.equal(reloads, 1);
});
