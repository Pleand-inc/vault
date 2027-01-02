import assert from "node:assert/strict";
import { test } from "node:test";

import { fillCredentials } from "chrome-vault/src/autofill";

const mail = "https://mail.example.com";

function onPage(
  origin: string,
  found: ReturnType<NonNullable<typeof vaultFieldsOfAFill>> = {
    username: undefined,
  },
) {
  const kindsAskedFor = new Array<VaultKindOfALogin>();
  const page = {
    location: { origin },
    vaultFieldsOfAFill: (kind: VaultKindOfALogin) => {
      kindsAskedFor.push(kind);
      return found;
    },
    HTMLInputElement: { prototype: {} },
  };
  for (const [name, value] of Object.entries(page))
    Object.defineProperty(globalThis, name, { value, configurable: true });
  return kindsAskedFor;
}

const fillTheMail = (kind: VaultKindOfALogin = "kept") =>
  fillCredentials(mail, { username: "alice", password: "W0rk!secret" }, kind);

test("주입된 페이지의 출처가 대조한 출처와 다르면 페이지를 읽지도 채우지도 않는다", () => {
  for (const elsewhere of [
    "https://mail.example.com:8443",
    "http://mail.example.com",
    "https://www.mail.example.com",
    "https://login.attacker.example",
  ]) {
    const kindsAskedFor = onPage(elsewhere);
    assert.deepEqual(
      fillTheMail(),
      { ok: false, reason: "origin-changed" },
      elsewhere,
    );
    assert.deepEqual(kindsAskedFor, [], elsewhere);
  }

  const kindsAskedForHere = onPage(mail);
  assert.deepEqual(fillTheMail(), { ok: false, reason: "no-fields" });
  assert.deepEqual(kindsAskedForHere, ["kept"]);
});

test("the page is asked for the fields of a made login as of one", () => {
  const kindsAskedFor = onPage(mail);

  fillTheMail("made");

  assert.deepEqual(kindsAskedFor, ["made"]);
});

test("a fill tells that the page takes a new password alone", () => {
  onPage(mail, "new-password-alone");

  assert.deepEqual(fillTheMail(), { ok: false, reason: "new-password-alone" });
});

test("a page without the script of the icons tells of no fill", () => {
  onPage(mail);
  Object.defineProperty(globalThis, "vaultFieldsOfAFill", {
    value: undefined,
    configurable: true,
  });

  assert.equal(fillTheMail(), null);
});
