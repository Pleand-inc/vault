import assert from "node:assert/strict";
import { test } from "node:test";

import { fillCredentials } from "chrome-vault/src/autofill";

function onPage(hostname: string) {
  const queries = new Array<string>();
  const page = {
    location: { hostname },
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

test("주입된 페이지의 호스트가 대조한 호스트와 다르면 페이지를 읽지도 채우지도 않는다", () => {
  const queriesElsewhere = onPage("login.attacker.example");
  assert.deepEqual(
    fillCredentials("mail.example.com", "alice@example.com", "W0rk!secret"),
    { ok: false, reason: "host-changed" },
  );
  assert.deepEqual(queriesElsewhere, []);

  const queriesHere = onPage("mail.example.com");
  assert.deepEqual(fillCredentials("mail.example.com", "", "W0rk!secret"), {
    ok: false,
    reason: "no-password-field",
  });
  assert.notDeepEqual(queriesHere, []);
});
