import assert from "node:assert/strict";
import { test } from "node:test";

import { fillCredentials } from "chrome-vault/src/autofill";

function onPage(origin: string) {
  const queries = new Array<string>();
  const page = {
    location: { origin },
    document: {
      querySelectorAll: (selector: string) => {
        queries.push(selector);
        return [];
      },
    },
    HTMLInputElement: { prototype: {} },
  };
  for (const [name, value] of Object.entries(page))
    Object.defineProperty(globalThis, name, { value, configurable: true });
  return queries;
}

const fillTheMail = () =>
  fillCredentials("https://mail.example.com", "alice", "W0rk!secret");

test("주입된 페이지의 출처가 대조한 출처와 다르면 페이지를 읽지도 채우지도 않는다", () => {
  for (const elsewhere of [
    "https://mail.example.com:8443",
    "http://mail.example.com",
    "https://www.mail.example.com",
    "https://login.attacker.example",
  ]) {
    const queries = onPage(elsewhere);
    assert.deepEqual(
      fillTheMail(),
      { ok: false, reason: "origin-changed" },
      elsewhere,
    );
    assert.deepEqual(queries, [], elsewhere);
  }

  const queriesHere = onPage("https://mail.example.com");
  assert.deepEqual(fillTheMail(), { ok: false, reason: "no-fields" });
  assert.notDeepEqual(queriesHere, []);
});
