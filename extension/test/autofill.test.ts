import assert from "node:assert/strict";
import { test } from "node:test";

import { fillCredentials } from "chrome-vault/src/autofill";

const mail = "https://mail.example.com";

type FieldsOfThePage = NonNullable<typeof vaultFieldsOfAFill>;

function onPage(
  origin: string,
  found: ReturnType<FieldsOfThePage> = { username: undefined, passwords: [] },
) {
  const askings = new Array<Parameters<FieldsOfThePage>>();
  const page = {
    location: { origin },
    vaultFieldsOfAFill: (...asking: Parameters<FieldsOfThePage>) => {
      askings.push(asking);
      return found;
    },
    HTMLInputElement: { prototype: {} },
  };
  for (const [name, value] of Object.entries(page))
    Object.defineProperty(globalThis, name, { value, configurable: true });
  return askings;
}

const fillTheMail = (
  kind: VaultKindOfALogin = "kept",
  askedBy: VaultAskerOfAFill = "popup",
) =>
  fillCredentials(
    mail,
    { username: "alice", password: "W0rk!secret", kind },
    askedBy,
  );

test("주입된 페이지의 출처가 대조한 출처와 다르면 페이지를 읽지도 채우지도 않는다", () => {
  for (const elsewhere of [
    "https://mail.example.com:8443",
    "http://mail.example.com",
    "https://www.mail.example.com",
    "https://login.attacker.example",
  ]) {
    const askings = onPage(elsewhere);
    assert.deepEqual(
      fillTheMail(),
      { ok: false, reason: "origin-changed" },
      elsewhere,
    );
    assert.deepEqual(askings, [], elsewhere);
  }

  const askingsHere = onPage(mail);
  assert.deepEqual(fillTheMail(), { ok: false, reason: "no-fields" });
  assert.deepEqual(askingsHere, [["kept", "popup"]]);
});

test("the page is asked for the fields of a made login as of one, and is told what asked for the fill", () => {
  const askings = onPage(mail);

  fillTheMail("made", "icon");
  fillTheMail("kept", "another-device");

  assert.deepEqual(askings, [
    ["made", "icon"],
    ["kept", "another-device"],
  ]);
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
