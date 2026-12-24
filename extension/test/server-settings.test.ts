import assert from "node:assert/strict";
import { test } from "node:test";

import { descriptionOfTheAddress } from "chrome-vault/src/account-words";
import {
  settingsOfTheBuild,
  thisBuildHasAServer,
} from "chrome-vault/src/server-settings";
import { serverOfTheBuild } from "chrome-vault/src/this-device";
import {
  DeviceOfTheTests,
  addressOfTheTests,
  addressStep,
  codeStep,
} from "chrome-vault/test/account-pages";
import { serverOfTheTests } from "chrome-vault/test/fake-server";
import { storageArea } from "chrome-vault/test/fakes";

const settings = {
  address: "https://vault.company.example",
  mailDomain: "company.example",
  passkeyDomain: "company.example",
};

function builtWith(held: unknown) {
  Object.assign(globalThis, {
    chrome: { runtime: { getURL: (name: string) => name } },
    fetch: async (name: string) =>
      name === "server.json"
        ? Response.json(held)
        : new Response("", { status: 404 }),
  });
}

test("the extension reads the server from the file of its build, and has none where the whole file is null", async () => {
  builtWith(settings);
  assert.deepEqual(await settingsOfTheBuild(), settings);
  assert.deepEqual((await serverOfTheBuild())?.settings, settings);
  assert.equal(await thisBuildHasAServer(), true);

  builtWith(null);
  assert.equal(await settingsOfTheBuild(), null);
  assert.equal(await serverOfTheBuild(), null);
  assert.equal(await thisBuildHasAServer(), false);
});

test("storages that hold another server under the names of the file and of its fields change neither the domain of the page nor where its request goes", async () => {
  const another = {
    address: "https://vault.example.com",
    mailDomain: "example.com",
    passkeyDomain: "example.com",
  };
  const fake = serverOfTheTests(settings);
  const device = new DeviceOfTheTests(fake);
  const local = device.storage;
  const { session } = device;
  const sync = storageArea();
  builtWith(settings);
  const { chrome, fetch: fetchOfTheBuild } = globalThis;
  const requests = new Array<string>();
  Object.assign(globalThis, {
    chrome: { ...chrome, storage: { local, session, sync } },
    fetch: async (...sent: Parameters<typeof fetch>) => {
      if (sent[0] === "server.json") return fetchOfTheBuild(...sent);
      const request = new Request(...sent);
      requests.push(`${request.method} ${request.url}`);
      return fake.fetch(request);
    },
  });
  for (const storage of [local, session, sync])
    await storage.set({ "server.json": another, ...another });

  const server = await serverOfTheBuild();
  assert.ok(server);
  const page = device.page({ ...server, now: fake.now });
  codeStep(
    await page.askForACode(addressStep(await page.load()), addressOfTheTests),
  );

  assert.equal(
    descriptionOfTheAddress(server.settings.mailDomain),
    "@company.example 메일로 코드를 보내요",
  );
  assert.deepEqual(requests, [`POST ${settings.address}/api/codes`]);
});

test("a file of the server without one of its fields is refused, and is no extension without a server", async () => {
  const { address, mailDomain, passkeyDomain } = settings;
  for (const held of [
    { address, mailDomain },
    { address, passkeyDomain },
    { mailDomain, passkeyDomain },
    {},
  ]) {
    builtWith(held);

    await assert.rejects(settingsOfTheBuild(), { name: "ZodError" });
    await assert.rejects(thisBuildHasAServer(), { name: "ZodError" });
  }
});
