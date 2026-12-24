import assert from "node:assert/strict";

import {
  creationOf,
  entryWith,
  passkeyOf,
} from "chrome-vault/test/asks-of-a-service";
import { waitUntil } from "chrome-vault/test/e2e/changing-browser";
import {
  authenticatorOf,
  madeToBeFound,
  pageWith,
  settledOutcomeOf,
} from "chrome-vault/test/e2e/signing-browser";
import type { SigningBrowser } from "chrome-vault/test/e2e/signing-browser";
import { Visit, holdAPasskey, visitTo } from "chrome-vault/test/e2e/visit";
import type { Scenario } from "chrome-vault/test/e2e/visit";
import { place } from "code-checks/values/places";
import type { Place } from "code-checks/values/places";
import type { Frame, Page } from "puppeteer-core";

const firstScript = `<script>window.service.start("create", ${JSON.stringify(
  JSON.stringify(creationOf()),
)})</script>` as const;

async function frameAt(page: Page, address: string) {
  const isThere = (frame: Frame) => frame.url() === address;
  await waitUntil(`the frame ${address}`, async () => {
    const frame = page.frames().find(isThere);
    return (
      frame !== undefined &&
      (await frame.evaluate(() => document.readyState === "complete"))
    );
  });
  const frame = page.frames().find(isThere);
  assert.ok(frame);
  return frame;
}

const permissions = "publickey-credentials-get; publickey-credentials-create";
const frameOf = (address: string) =>
  `<iframe src="${address}" allow="${permissions}"></iframe>` as const;

const answersOfTheKind = (where: Page | Frame) =>
  where.evaluate(async () => {
    const { isAvailable, capabilities } = window.service.before;
    return {
      isAvailable: [
        await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(),
        await isAvailable.call(PublicKeyCredential),
      ],
      capabilities: [
        Object.entries(
          (await PublicKeyCredential.getClientCapabilities?.()) ?? {},
        ),
        Object.entries((await capabilities?.call(PublicKeyCredential)) ?? {}),
      ],
    };
  });

async function withoutAnAuthenticator(page: Page) {
  const session = await page.createCDPSession();
  await session.send("WebAuthn.enable", { enableUI: false });
}

async function givesWhatTheBrowserGives(where: Page | Frame) {
  const { isAvailable, capabilities } = await answersOfTheKind(where);
  assert.deepEqual(isAvailable, [false, false]);
  assert.deepEqual(capabilities[0], capabilities[1]);
}

export async function doesNotAnswer(browser: SigningBrowser, visit: Visit) {
  await withoutAnAuthenticator(visit.page);
  await givesWhatTheBrowserGives(visit.where);
  assert.equal(await visit.elements(), 0);
}

const pagesThatAskAtOnce = (path: string) => ({
  body: pageWith(path === "/around" ? frameOf("/frame") : firstScript),
});

export const scenariosOfTheCalls = {
  "The top document and a frame of its origin": async (browser) => {
    const parts = { answer: pagesThatAskAtOnce };
    const top = await visitTo(browser, `${browser.site}/top`, parts);
    await top.question();
    const around = await visitTo(browser, `${browser.site}/around`, parts);
    const question = await around.question();
    await question.press("닫기");

    const frame = await frameAt(around.page, `${browser.site}/frame`);
    const { error } = await settledOutcomeOf(frame, place.of(0));
    assert.equal(error, "NotAllowedError");
  },

  "The values of `mediation` that the extension answers": async (browser) => {
    await holdAPasskey(browser);
    const visit = await visitTo(browser);
    for (const beside of [
      {},
      { mediation: "optional" },
      { mediation: "required" },
    ])
      for (const kind of ["create", "get"] as const)
        await visit.askedAndClosed(kind, { beside });
    assert.deepEqual(await visit.callsOfTheBrowser(), []);
  },

  "Calls that the extension leaves": async (browser) => {
    await holdAPasskey(browser);
    const visit = await visitTo(browser);
    for (const beside of [
      { mediation: "conditional" },
      { mediation: "silent" },
      { uiMode: "immediate" },
      { password: true },
      { password: true, publicKey: undefined },
    ])
      await visit.askedAndGone("get", { beside });
    await visit.askedAndGone("create", {
      beside: { mediation: "conditional" },
    });
  },

  "Frames of another origin": async (browser) => {
    await holdAPasskey(browser);
    const other = `${browser.otherSite}/around` as const;
    const inner = `${browser.site}/inner` as const;
    const { page } = await visitTo(browser, `${browser.site}/`, {
      answer: (path) => ({
        body: pageWith(
          { "/": frameOf(other), "/around": frameOf(inner) }[path] ?? "",
        ),
      }),
    });
    for (const address of [other, inner]) {
      const frame = new Visit(page, await frameAt(page, address));
      for (const kind of ["create", "get"] as const)
        await frame.askedAndGone(kind, {});
    }
  },

  "An address that the extension does not read": async (browser) => {
    const visit = await visitTo(
      browser,
      `${browser.site.replace("localhost", "127.0.0.1")}/`,
      { hasItsOwnAuthenticator: true },
    );
    await (await visit.create()).failsWith("SecurityError");
    await visit.hasNoQuestion();
  },

  "A value and an error of the browser": async (browser) => {
    const visit = await visitTo(browser, `${browser.site}/`, {
      hasItsOwnAuthenticator: true,
    });
    const authenticator = await authenticatorOf(visit.page);
    const made = await visit.create({ more: madeToBeFound });
    await (await visit.question()).press("기기에 저장");
    await made.settled();

    const signedIn = await visit.get();
    assert.ok((await signedIn.settled()).value);
    const [held] = await authenticator.held();
    assert.ok(held);
    assert.deepEqual(
      await visit.page.evaluate((at: Place) => {
        const answer = window.service.answers[Number(at)];
        return answer instanceof PublicKeyCredential
          ? [answer.id, Object.hasOwn(answer, "rawId")]
          : null;
      }, signedIn.number),
      [Buffer.from(held.credentialId, "base64").toString("base64url"), false],
    );

    await authenticator.refuseThePerson();
    await (
      await visit.get({ more: { userVerification: "required" } })
    ).failsWith("NotAllowedError");
    await visit.hasNoQuestion();
    await browser.restart();
  },

  "The other members": async (browser) => {
    const { page } = await visitTo(browser);
    assert.deepEqual(
      await page.evaluate(() =>
        ["store", "preventSilentAccess"].map(
          (name) =>
            !Object.hasOwn(navigator.credentials, name) &&
            String(Reflect.get(navigator.credentials, name)).includes(
              "[native code]",
            ),
        ),
      ),
      [true, true],
    );
  },

  "A computer without an authenticator": async (browser) => {
    const { page } = await visitTo(browser);
    await withoutAnAuthenticator(page);
    const isAvailable = async () => (await answersOfTheKind(page)).isAvailable;

    assert.deepEqual(await isAvailable(), [true, false]);
    await browser.lock();
    assert.deepEqual(await isAvailable(), [true, false]);
    browser.takeTheVaultAway();
    assert.deepEqual(await isAvailable(), [true, false]);
  },

  "The capabilities": async (browser) => {
    const { page } = await visitTo(browser);
    await withoutAnAuthenticator(page);
    const { capabilities } = await answersOfTheKind(page);
    const [given = [], before = []] = capabilities;

    assert.ok(before.length > 0);
    assert.deepEqual(
      given,
      Object.entries({
        ...Object.fromEntries(before),
        passkeyPlatformAuthenticator: true,
        userVerifyingPlatformAuthenticator: true,
      }).toSorted(([one], [other]) => (one < other ? -1 : 1)),
    );
  },

  "The list in a field of a form": async (browser) => {
    const { page } = await visitTo(browser);
    assert.deepEqual(
      await page.evaluate(() =>
        Object.getOwnPropertyNames(PublicKeyCredential)
          .filter(
            (name) =>
              typeof Reflect.get(PublicKeyCredential, name) === "function",
          )
          .filter(
            (name) =>
              Reflect.get(PublicKeyCredential, name) !==
              window.service.before.functions[name],
          )
          .toSorted(),
      ),
      [
        "getClientCapabilities",
        "isUserVerifyingPlatformAuthenticatorAvailable",
      ],
    );
  },

  "Documents that the extension does not answer": async (browser) => {
    const other = `${browser.otherSite}/frame` as const;
    const { page } = await visitTo(browser, `${browser.site}/`, {
      answer: (path) => ({
        body: pageWith(path === "/" ? frameOf(other) : ""),
      }),
    });
    await withoutAnAuthenticator(page);
    await givesWhatTheBrowserGives(await frameAt(page, other));

    for (const address of [
      "https://10.0.0.1/",
      "https://intranet/",
      "https://github.io/",
    ])
      await doesNotAnswer(browser, await visitTo(browser, address));
  },

  "The error of the browser": async (browser) => {
    const visit = await visitTo(browser, `${browser.site}/`, {
      hasItsOwnAuthenticator: true,
    });
    await (
      await visit.create({ rp: { id: "example.com" } })
    ).failsWith("SecurityError");
    await (await visit.get({ rpId: "example.com" })).failsWith("SecurityError");
    await visit.hasNoQuestion();
  },

  "RP IDs that fit": async (browser) => {
    const visit = await visitTo(browser, "https://login.example.com:8443/");
    for (const [id, shown] of [
      [undefined, "login.example.com"],
      ["login.example.com", "login.example.com"],
      ["example.com", "example.com"],
    ] as const) {
      const call = await visit.create({
        rp: { ...(id && { id }) },
        handle: Buffer.from(`person of ${id ?? "no id"}`),
      });
      const question = await visit.question();
      assert.match(
        await question.text(),
        new RegExp(`서비스\\s+${shown}\n`, "u"),
      );
      await question.pressWhenSeen("금고에 보관");
      await call.registered();
    }
  },

  "A list that grew": async (browser) => {
    const passkey = await passkeyOf({ rpId: "example.com" });
    await browser.hold([entryWith(passkey, { url: "https://example.com" })]);
    const before = browser.bytes();
    await browser.withAFurtherPublicSuffix("example.com", async () => {
      const visit = await visitTo(browser, "https://login.example.com/");
      await visit.askedAndGone("get", { rpId: "example.com" });
      await visit.askedAndGone("create", { rp: { id: "example.com" } });
      assert.equal(browser.bytes(), before);

      const popup = await browser.pageOfTheExtension("popup/popup.html");
      await waitUntil("the popup shows the mark", () =>
        popup.evaluate(() =>
          [...document.querySelectorAll(".entry-marks span")].some(
            (mark) => mark.textContent === "패스키",
          ),
        ),
      );
    });
  },

  "The rules of a build": async (browser) => {
    await browser.withAFurtherPublicSuffix("example.com", async () => {
      const addressesAsked = await browser.recordTheRequests();
      const visit = await visitTo(browser, "https://login.example.com/");
      await visit.askedAndGone("create", { rp: { id: "example.com" } });
      const asked = await addressesAsked();
      assert.ok(asked.length > 0);
      assert.deepEqual(
        asked.filter((address) => !address.startsWith("chrome-extension://")),
        [],
      );
    });
  },
} satisfies Record<string, Scenario>;
