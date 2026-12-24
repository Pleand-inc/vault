import assert from "node:assert/strict";
import { test } from "node:test";

import {
  PageOfTheTests,
  creation,
  extension,
  signIn,
} from "chrome-vault/test/calls-of-pages";

extension.list = `// This Source Code Form is subject to the terms of the Mozilla Public
// ===BEGIN ICANN DOMAINS===
com
kr
co.kr
cn
公司.cn
jp
*.kawasaki.jp
!city.kawasaki.jp
*.ck
!www.ck
// ===END ICANN DOMAINS===
// ===BEGIN PRIVATE DOMAINS===
github.io
// ===END PRIVATE DOMAINS===
`;

const isAnswered = (origin: string, rpId: string | undefined) =>
  new PageOfTheTests(origin).call(creation({ rpId })).isAnswered();

const answersTo = async (origin: string, ...asked: (string | undefined)[]) =>
  Promise.all(asked.map((rpId) => isAnswered(origin, rpId)));

test("a call with the host of the page, a suffix of it and none is answered, the last with the host as its RP ID", async () => {
  assert.deepEqual(
    await answersTo(
      "https://login.example.com:8443",
      undefined,
      "login.example.com",
      "example.com",
    ),
    [true, true, true],
  );
  assert.deepEqual(await answersTo("http://localhost:3000", "localhost"), [
    true,
  ]);

  const call = new PageOfTheTests("https://login.example.com:8443").call(
    creation(),
  );
  const { service } = await (await call.question()).whole();
  assert.equal(service, "login.example.com");
});

test("a call with another name, a part of a label, other letters, a dot at an end, an address or a host of one label goes to the browser", async () => {
  for (const [origin, ...asked] of [
    [
      "https://login.example.com",
      "com",
      "ample.com",
      "other.com",
      "www.login.example.com",
      "Example.com",
      ".example.com",
      "example.com.",
      "",
    ],
    ["https://10.0.0.1", "10.0.0.1", "0.0.1"],
    ["https://intranet", undefined],
  ] as const)
    assert.deepEqual(
      await answersTo(origin, ...asked),
      asked.map(() => false),
      origin,
    );
});

test("a public suffix of one label, of two and of a private owner goes to the browser, and a name below it is answered", async () => {
  for (const [origin, suffix, name] of [
    ["https://shop.example.com", "com", "example.com"],
    ["https://shop.example.co.kr", "co.kr", "example.co.kr"],
    ["https://shop.github.io", "github.io", "shop.github.io"],
  ] as const)
    assert.deepEqual(
      await answersTo(origin, suffix, name),
      [false, true],
      origin,
    );
});

test("a rule with a wildcard makes each name directly below its domain a public suffix, and not the names below those", async () => {
  assert.deepEqual(
    await answersTo("https://shop.example.ck", "example.ck", "shop.example.ck"),
    [false, true],
  );
});

test("a rule with a wildcard makes its own domain a public suffix, though the list holds no rule for it", async () => {
  assert.deepEqual(
    await answersTo("https://city.kawasaki.jp", "kawasaki.jp", undefined),
    [false, true],
  );
  assert.deepEqual(
    await answersTo("https://shop.example.kawasaki.jp", "kawasaki.jp"),
    [false],
  );
});

test("a rule that is an exception takes its name out of the public suffixes, for its own page and for one below", async () => {
  for (const origin of ["https://www.ck", "https://login.www.ck"])
    assert.deepEqual(await answersTo(origin, "www.ck"), [true], origin);
});

test("a rule in letters beyond ASCII holds for the name in the form xn--", async () => {
  assert.deepEqual(
    await answersTo("https://shop.xn--55qx5d.cn", "xn--55qx5d.cn", undefined),
    [false, true],
  );
});

test("a creation and a sign-in of a page whose host is a public suffix go to the browser", async () => {
  for (const asked of [creation(), signIn()])
    assert.equal(
      await new PageOfTheTests("https://github.io").call(asked).isAnswered(),
      false,
    );
});
