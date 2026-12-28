import assert from "node:assert/strict";
import { test } from "node:test";

import {
  filesOfRustUnder,
  filesOfRustWith,
  testsOfTheCodes,
  textOfTheFile,
} from "chrome-vault/test/checks/files-of-the-repository";

const testsOfVault = "crates/vault/tests";
const scenarios = "crates/vault/tests/scenarios";
const macOfTheCodes = `${testsOfTheCodes}/mac.rs` as const;
const macOfTheScenarios = `${scenarios}/mac_with_codes.rs` as const;

const isOfTheCodes = (file: string) => file.startsWith(`${testsOfTheCodes}/`);

function textOfTheTestsIn(file: string) {
  const text = textOfTheFile(file);
  if (file.startsWith(testsOfVault) || file.includes("/tests/")) return text;
  return text.split("#[cfg(test)]").slice(1).join("");
}

const wordsAfterPartCode =
  /(?:"part"|\bPART),\s*(?:"code"|\bWORD_OF_THE_CODES)[^\]]*/gu;

test("the tests of the codes are compiled for macOS alone", () => {
  assert.match(
    textOfTheFile(`${testsOfTheCodes}/main.rs`),
    /^#!\[cfg\(target_os = "macos"\)\]\n/u,
  );
  assert.deepEqual(
    filesOfRustWith(/#\[path = "[^"]*\bcodes\//u, [testsOfVault]),
    [],
  );
});

test("outside the folder of the codes the words of vault part code stand in a list for the other systems, before a word that is no act, and among what the sudo of a test was given", () => {
  const places = [testsOfVault, "crates/vault/src"]
    .flatMap(filesOfRustUnder)
    .filter((file) => !isOfTheCodes(file))
    .flatMap((file) =>
      [...textOfTheTestsIn(file).matchAll(wordsAfterPartCode)].map(
        ([words]) => `${file}: ${words}` as const,
      ),
    );

  assert.deepEqual(places.toSorted(), [
    'crates/vault/tests/keys/parts_of_an_ordinary_user.rs: "part", "code", "hold"',
    'crates/vault/tests/scenarios/command_lines.rs: "part", "code", "forget"',
    'crates/vault/tests/scenarios/otp.rs: "part", "code", "enroll", vault_file',
    'crates/vault/tests/scenarios/otp.rs: "part", "code", "forget"',
    'crates/vault/tests/scenarios/otp.rs: "part", "code", "open", "123456"',
  ]);
});

test("a test in the folder of the codes that starts vault key starts an act of the codes too", () => {
  const startsVaultKey = /\[\s*"key",|\.arg\("key"\)/u;
  const startsTheCodes = /\.(?:command|run|open_at|enroll_\w+|vault_otp_at)\(/u;

  const others = filesOfRustUnder(testsOfTheCodes).flatMap((file) =>
    textOfTheFile(file)
      .split("#[test]")
      .slice(1)
      .filter((body) => startsVaultKey.test(body) && !startsTheCodes.test(body))
      .map((body) => `${file}: ${body}` as const),
  );

  assert.deepEqual(others, []);
});

test("no test starts sudo, visudo or dscl of the system", () => {
  assert.deepEqual(
    filesOfRustWith(
      /\/usr\/s?bin\/(?:sudo|visudo|dscl)\b|Command::new\(\s*"(?:sudo|visudo|dscl)"/u,
      [testsOfVault],
    ),
    [],
  );
});

test("vault gets its sudo, visudo and dscl from the test at each start for an act of the codes", () => {
  const actsInAShell = `${scenarios}/otp.rs` as const;
  const starts =
    /\.arg\("otp"\)|\.args\(\[\s*"part",\s*"code"\s*\]\)|"\$0\\?" otp /u;

  assert.deepEqual(filesOfRustWith(starts, [testsOfVault]).toSorted(), [
    macOfTheCodes,
    macOfTheScenarios,
    actsInAShell,
  ]);
  for (const file of [macOfTheCodes, macOfTheScenarios])
    for (const name of ["VAULT_OTP_SUDO", "VAULT_OTP_VISUDO", "VAULT_OTP_DSCL"])
      assert.ok(textOfTheFile(file).includes(`"${name}"`), `${file} ${name}`);
  assert.doesNotMatch(
    textOfTheFile(actsInAShell),
    /\b(?:Command|World|Terminal)\b/u,
  );
  assert.deepEqual(
    filesOfRustWith(/env_remove\("VAULT_OTP_(?:SUDO|VISUDO|DSCL)"\)/u, [
      testsOfVault,
    ]),
    [],
  );
});

test("a list of words that vault otp takes stands in the tests of the other systems alone", () => {
  assert.deepEqual(
    filesOfRustWith(
      /\[\s*"otp",\s*(?:"enroll"|"open",\s*"\d{6}"|"forget"),?\s*\]/u,
      [testsOfVault],
    ),
    [`${scenarios}/codes_on_another_system.rs`],
  );
  assert.match(
    textOfTheFile(`${scenarios}/main.rs`),
    /#\[cfg\(not\(target_os = "macos"\)\)\]\nmod codes_on_another_system;/u,
  );
});
