import assert from "node:assert/strict";
import { createServer } from "node:http";
import type { RequestListener } from "node:http";
import { test } from "node:test";
import type { TestContext } from "node:test";
import { setImmediate as nextTurn } from "node:timers/promises";

import { answerOf } from "chrome-vault/src/requests-to-an-issuer";
import {
  keyThatIsDue,
  makerOfTheTests,
  oneDeviceWithKeys,
} from "chrome-vault/test/changing-keys";
import { addressOfTheInterface } from "chrome-vault/test/test-issuer";

const question = {
  method: "GET",
  address: new URL("/about", addressOfTheInterface),
  value: "old-key-1",
} as const;

async function serverThatAnswers(t: TestContext, answer: RequestListener) {
  const server = createServer(answer);
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => server.close());
  const address = server.address();
  assert.ok(typeof address === "object" && address !== null);
  return `http://127.0.0.1:${address.port}` as const;
}

test("each request of a change carries the value in its header alone, asks for no cookie, follows no redirect and tells no address of the extension", async () => {
  const { changes, issuer } = await oneDeviceWithKeys(
    keyThatIsDue(),
    makerOfTheTests(),
  );

  await changes.alarm();

  assert.notEqual(issuer.asked.length, 0);
  for (const { request, value } of issuer.asked) {
    assert.deepEqual(
      [request.credentials, request.redirect, request.referrerPolicy],
      ["omit", "error", "no-referrer"],
    );
    const everythingElse = [
      request.url,
      ...[...request.headers].flatMap(([name, held]) =>
        name === "authorization" ? [] : [name, held],
      ),
      await request.text(),
    ].join("\n");
    assert.equal(request.headers.get("authorization"), `Bearer ${value}`);
    assert.equal(everythingElse.includes(value), false);
  }
});

test("a redirect is no answer, and nothing is sent to the place that it names", async (t) => {
  let isAsked = false;
  const elsewhere = await serverThatAnswers(t, (_, response) => {
    isAsked = true;
    response.end("{}");
  });
  const issuer = await serverThatAnswers(t, (_, response) => {
    response.writeHead(307, { location: `${elsewhere}/about` }).end();
  });

  const answer = await answerOf(
    { fetch },
    { ...question, address: new URL("/about", issuer) },
  );

  assert.equal(answer, null);
  assert.equal(isAsked, false);
});

test("a question about a value that is answered with a redirect ends the change as a failure", async () => {
  const k = keyThatIsDue();
  const { changes, issuer } = await oneDeviceWithKeys(k, makerOfTheTests());
  issuer.at("GET /about", async () => Response.redirect("http://localhost:1/"));

  await changes.alarm();

  assert.equal((await changes.stands(k.id)).failure?.count, 1);
  assert.deepEqual(issuer.linesOf("POST /keys"), []);
});

test("a request without an answer ends after 30 seconds and not before", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let answer: Awaited<ReturnType<typeof answerOf>> | undefined;
  const asked = answerOf(
    {
      fetch: (_, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () =>
            reject(new Error("aborted")),
          );
        }),
    },
    question,
  ).then((got) => {
    answer = got;
  });

  t.mock.timers.tick(29_999);
  await nextTurn();
  assert.equal(answer, undefined);
  t.mock.timers.tick(1);
  await asked;

  assert.equal(answer, null);
});

test("a request for a new key that no answer comes to leaves the name alone in the file", async () => {
  const k = keyThatIsDue();
  const { changes, issuer } = await oneDeviceWithKeys(k, makerOfTheTests());
  issuer.at("POST /keys", async () => {
    throw new Error("aborted");
  });

  await changes.alarm();

  const { being, failure } = await changes.stands(k.id);
  assert.equal(being?.name, issuer.names()[0]);
  assert.equal(being?.password, undefined);
  assert.equal(failure, null);
});

for (const text of ["ok", "[]", '{"account":7}', "null"])
  test(`an answer ${text} about the present value is of no form of the issuer, makes no key and counts a failure without a reason`, async () => {
    const k = keyThatIsDue();
    const { changes, issuer } = await oneDeviceWithKeys(k, makerOfTheTests());
    issuer.at("GET /about", async () => new Response(text), "old-key-1");

    await changes.alarm();

    const { failure } = await changes.stands(k.id);
    assert.deepEqual(issuer.linesOf("POST /keys"), []);
    assert.deepEqual([failure?.count, failure?.why], [1, undefined]);
  });
