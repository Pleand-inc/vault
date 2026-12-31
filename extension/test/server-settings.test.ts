import assert from "node:assert/strict";
import http from "node:http";
import { after, test } from "node:test";

import { moment } from "chrome-vault/src/kinds-of-numbers";
import { settingsAt } from "chrome-vault/src/server";
import type { WayToAServer } from "chrome-vault/src/server";
import {
  addressIn,
  addressOfTheBuild,
  serverOfAConnection,
} from "chrome-vault/src/server-settings";
import type { SettingsOfTheServer } from "chrome-vault/src/server-settings";
import { settingsOfTheTests } from "chrome-vault/test/fake-server";

const { address } = settingsOfTheTests;

const wayOf = (asks: typeof fetch) =>
  ({
    fetch: asks,
    now: () => moment.of(Date.now()),
  }) satisfies WayToAServer;

const settingsReadFrom = (body: unknown) =>
  settingsAt(
    wayOf(async () => Response.json(body)),
    address,
  );

function builtWith(held: unknown) {
  Object.assign(globalThis, {
    chrome: { runtime: { getURL: (name: string) => name } },
    fetch: async (name: string) =>
      name === "server.json"
        ? Response.json(held)
        : new Response("", { status: 404 }),
  });
}

const fetchOfNode = fetch;

test("a build names the address of its file or none, and a file of another form is refused", async () => {
  builtWith({ address });
  assert.equal(await addressOfTheBuild(), address);

  builtWith(null);
  assert.equal(await addressOfTheBuild(), null);

  for (const held of [{}, { address: `${address}/` }]) {
    builtWith(held);
    await assert.rejects(addressOfTheBuild(), { name: "ZodError" });
  }
});

test("the forms of one address of a server are read as its origin", () => {
  for (const [typed, origin] of [
    ["https://vault.company.example", address],
    [" Vault.Company.example/ ", address],
    ["vault.company.example", address],
    ["HTTPS://vault.company.example:443/", address],
    ["localhost:4010", "https://localhost:4010"],
    ["vault.company.example:8443", "https://vault.company.example:8443"],
    ["http://127.0.0.1:4010", "http://127.0.0.1:4010"],
  ] as const)
    assert.equal(addressIn(typed), origin, typed);
});

test("the address of a page of a server is read as that of the server", () => {
  for (const typed of [
    "https://vault.company.example/install",
    "vault.company.example/install",
    "https://vault.company.example/?settings=account",
    "vault.company.example/sign-in?next=https://other.example/",
    "https://vault.company.example/#how-to-begin",
  ])
    assert.equal(addressIn(typed), address, typed);
});

test("a text that is no address of a server is read as none", () => {
  for (const typed of [
    "",
    " ",
    "http://vault.company.example",
    "http://vault.company.example/install",
    "https://name@vault.company.example",
    "https://:word@vault.company.example/install",
    "name@vault.company.example",
    "ftp://vault.company.example",
    "a company",
  ])
    assert.equal(addressIn(typed), null, typed);
});

test("the settings that fit are given as they are, for domains apart from the address and for a name of 1 to 64 characters", async () => {
  for (const name of ["가", "가".repeat(64), "😀".repeat(64), "보기 회사"]) {
    const settings = {
      address,
      name,
      mailDomain: "mail.example",
      passkeyDomain: "passkeys.other.example",
    } satisfies SettingsOfTheServer;

    assert.deepEqual(await settingsReadFrom(settings), settings);
  }
});

test("settings without a domain of the mail are given without one", async () => {
  const { mailDomain: _, ...open } = settingsOfTheTests;

  assert.deepEqual(await settingsReadFrom(open), open);
});

test("settings that lack a value that is needed or hold one that does not fit are none as a whole", async () => {
  for (const name of serverOfAConnection.keyof().options) {
    const { [name]: _, ...others } = settingsOfTheTests;
    assert.equal(await settingsReadFrom(others), null, name);
  }

  const unfit = [
    { address: "https://vault-2.company.example" },
    ...[
      "",
      " ",
      " 보기 회사",
      "가".repeat(65),
      "보기\n회사",
      "보기\u{202E}회사",
      "보기\u{2028}회사",
      "보기\u{2029}회사",
      1,
    ].map((name) => ({ name })),
    ...[null, "", "*"].map((domain) => ({ mailDomain: domain })),
    ...["Company.example", "https://company.example", "127.0.0.1"].flatMap(
      (domain) => [{ mailDomain: domain }, { passkeyDomain: domain }],
    ),
  ] satisfies Partial<Record<keyof SettingsOfTheServer, unknown>>[];
  for (const changed of unfit)
    assert.equal(
      await settingsReadFrom({ ...settingsOfTheTests, ...changed }),
      null,
      JSON.stringify(changed),
    );
});

async function serverThat(answer: http.RequestListener) {
  const asked = new Array<http.IncomingMessage>();
  const server = http.createServer((request, response) => {
    asked.push(request);
    answer(request, response);
  });
  server.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  after(() => {
    server.closeAllConnections();
    server.close();
  });
  const held = server.address();
  assert.ok(typeof held === "object" && held !== null);
  return { asked, origin: `http://127.0.0.1:${held.port}` as const };
}

const giveTheSettings = ((request, response) => {
  response.setHeader("set-cookie", "session=1").end(
    JSON.stringify({
      ...settingsOfTheTests,
      address: `http://${request.headers.host}` as const,
    }),
  );
}) satisfies http.RequestListener;

test("an answer without the settings, a redirect to a server that has them and no answer are none, and the redirect is not followed", async () => {
  const another = await serverThat(giveTheSettings);
  const answers = {
    "404": (_, response) => response.writeHead(404).end(),
    "429": (_, response) => response.writeHead(429).end(),
    "503": (_, response) => response.writeHead(503).end(),
    "the page of another site": (_, response) =>
      response.end("<!doctype html><title>다른 사이트</title>"),
    "a redirect": (_, response) =>
      response
        .writeHead(302, { location: `${another.origin}/api/settings` })
        .end(),
    "no answer": (request) => request.destroy(),
  } satisfies Record<string, http.RequestListener>;

  for (const [name, answer] of Object.entries(answers)) {
    const { asked, origin } = await serverThat(answer);

    assert.equal(await settingsAt(wayOf(fetchOfNode), origin), null, name);
    assert.equal(asked.length, 1, name);
  }
  assert.equal(another.asked.length, 0);
});

test("a request for the settings names neither the person nor the device, and asks the browser for no cookie, no redirect and no answer that it kept", async () => {
  const { asked, origin } = await serverThat(giveTheSettings);
  const inits = new Array<RequestInit | undefined>();
  const way = wayOf((...sent) => {
    inits.push(sent[1]);
    return fetchOfNode(...sent);
  });

  assert.equal((await settingsAt(way, origin))?.address, origin);
  assert.ok(await settingsAt(way, origin));

  assert.deepEqual(
    asked.map(({ method, url }) => [method, url]),
    [
      ["GET", "/api/settings"],
      ["GET", "/api/settings"],
    ],
  );
  for (const { headers } of asked)
    assert.deepEqual(
      Object.keys(headers).filter((name) =>
        /^(?:cookie|authorization|content-|vault-)/u.test(name),
      ),
      [],
    );
  for (const init of inits)
    assert.deepEqual(init, {
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
    });
});
