import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

import { z } from "chrome-vault/src/schemas";
import { sleep, waitUntil } from "chrome-vault/test/e2e/changing-browser";
import { doesNotAnswer } from "chrome-vault/test/e2e/service-passkeys/calls";
import type {
  SigningBrowser,
  WayOfAnExtension,
} from "chrome-vault/test/e2e/signing-browser";
import { holdAPasskey, visitTo } from "chrome-vault/test/e2e/visit";
import type { Scenario, Visit } from "chrome-vault/test/e2e/visit";
import { milliseconds } from "code-checks/values/time";

const goesWhileAQuestionStands =
  (way: WayOfAnExtension) => async (browser: SigningBrowser) => {
    for (const kind of ["create", "get"] as const) {
      await holdAPasskey(browser);
      await browser.unlock();
      const visit = await visitTo(browser);
      const call = await (kind === "create" ? visit.create() : visit.get());
      await visit.question();
      await browser.onThePageOfTheExtensions(way);
      await call.goesToTheBrowser();
      assert.equal(
        (await visit.lastCallOfTheBrowser()).isTheAskOfThePage,
        true,
      );
      assert.equal(await visit.elements(), 0);
      if (way === "turned off")
        await browser.onThePageOfTheExtensions("turned on");
      await visit.page.close();
      if (way === "removed") await browser.restart();
      else await browser.learnTheExtension();
    }
  };

async function keepsOnePasskeyIn(browser: SigningBrowser, visit: Visit) {
  await visit.page.bringToFront();
  const call = await visit.create();
  await (await visit.question()).pressWhenSeen("금고에 보관");
  await call.registered();
  assert.equal(await visit.elements(), 0);
  assert.equal((await browser.entries()).length, 1);
}

const isAnsweredBy = (visit: Visit) =>
  waitUntil("the scripts are in the open page", () =>
    visit.page.evaluate(
      () =>
        navigator.credentials.create.name === "create" &&
        !String(Reflect.get(navigator.credentials, "create")).includes(
          "callsOfTheBrowser",
        ),
    ),
  );

export const scenariosOfTheExtension = {
  "The ways in which an extension goes: loaded again":
    goesWhileAQuestionStands("loaded again"),
  "The ways in which an extension goes: turned off":
    goesWhileAQuestionStands("turned off"),
  "The ways in which an extension goes: removed":
    goesWhileAQuestionStands("removed"),

  "An extension that was taken away": async (browser) => {
    const visit = await visitTo(browser);
    await browser.onThePageOfTheExtensions("turned off");
    await visit.page.bringToFront();
    await visit.askedAndGone("create", {});
    await doesNotAnswer(browser, visit);
    await browser.onThePageOfTheExtensions("turned on");
    await browser.learnTheExtension();
  },

  "A page that was open at the update": async (browser) => {
    const visit = await visitTo(browser);
    await browser.onThePageOfTheExtensions("loaded again");
    await browser.learnTheExtension();
    await browser.unlock();
    await sleep(milliseconds.of(1000));
    await keepsOnePasskeyIn(browser, visit);
  },

  "A page that was open at the install": async (browser) => {
    await browser.beginOnANewProfile({ isWithoutTheExtension: true });
    try {
      const visit = await visitTo(browser);
      await visit.askedAndGone("create", {});
      await browser.browser.installExtension(browser.extension);
      await browser.learnTheExtension();
      await browser.unlock();
      await isAnsweredBy(visit);
      await keepsOnePasskeyIn(browser, visit);
    } finally {
      await browser.restart();
    }
  },

  "The permissions of the two manifests": async (browser) => {
    const manifest = z
      .looseObject({
        content_scripts: z.array(z.looseObject({ js: z.array(z.string()) })),
      })
      .parse(
        JSON.parse(
          fs.readFileSync(
            path.join(browser.extension, "manifest.json"),
            "utf8",
          ),
        ),
      );
    const before = {
      ...manifest,
      web_accessible_resources: undefined,
      content_scripts: manifest.content_scripts.filter(
        ({ js }) => !js.some((script) => script.includes("passkey")),
      ),
    };
    const script = await browser.script();
    const [ofBefore, ofNow] = await script.evaluate(
      (...manifests: string[]) =>
        Promise.all(
          manifests.map((each) =>
            chrome.management.getPermissionWarningsByManifest(each),
          ),
        ),
      JSON.stringify(before),
      JSON.stringify(manifest),
    );
    assert.ok(ofBefore && ofBefore.length > 0);
    assert.deepEqual(ofNow, ofBefore);
  },
} satisfies Record<string, Scenario>;
