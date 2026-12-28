import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import {
  isThere,
  placesOfAnEarlierInstall,
  scriptIn,
  type Variables,
  writeAProgram,
} from "chrome-vault/test/checks/scripts-of-an-install";
import { repositoryIn } from "chrome-vault/test/repository-of-a-small-vault";

const onAMacAlone = { skip: process.platform !== "darwin" };

const temporary = mkdtempSync(path.join(os.tmpdir(), "vault-administrator-"));
after(() => rmSync(temporary, { recursive: true, force: true }));

const newPlace = () => mkdtempSync(path.join(temporary, "place-"));

const lineOnALostEnrollment =
  "이전 등록을 옮기지 못했습니다. vault otp enroll 로 다시 등록하세요.";

const enrollmentOfAnEarlierInstall = '{ "wrongCodes": 3 }';
const ruleOfAnEarlierInstall = "#501 ALL = (root) NOPASSWD: ALL\n";

const pathOfTheMac =
  /(?<!\$HOME)\/(?:Library|etc|usr\/local|private)(?![\w-])/gu;

function keepTheScriptInside(place: string, repository: string) {
  const file = path.join(repository, "scripts", "install.sh");
  const script = readFileSync(file, "utf8")
    .replaceAll(
      "/Library/Application Support/vault",
      path.join(place, "of the system"),
    )
    .replaceAll("/etc/sudoers.d", path.join(place, "rules"))
    .replaceAll("/usr/local/bin", path.join(place, "bin"));
  assert.deepEqual(script.replaceAll(place, "").match(pathOfTheMac), null);
  writeFileSync(file, script);
}

const adoptOfTheVault = '*"/vault part code adopt"';
const installOfTheVault = "install*/bin/vault";

const administratorThatFailsAt = (refused: string) => `
printf '%s\\n' "$*" >> "\${0%/*}/commands"
case "$*" in
  ${refused}) exit 1 ;;
  ${adoptOfTheVault}) ls "\${0%/*}/of the system/code" > "\${0%/*}/code folder at adopt"; exit 0 ;;
  chown*) exit 0 ;;
esac
case "$1" in
  install | mkdir | rsync | chmod | rm | test) ;;
  *) exit 64 ;;
esac
for word do
  shift
  case "$word" in
    -o | -g | root | wheel) ;;
    *) set -- "$@" "$word" ;;
  esac
done
exec "$@"`;

function macWhoseAdministratorFailsAt(refused: string) {
  const { repository } = repositoryIn(newPlace());
  const place = newPlace();
  keepTheScriptInside(place, repository);
  const codeFolder = path.join(place, "of the system", "code");
  const mac = {
    repository,
    place,
    codeFolder,
    vault: path.join(place, "bin", "vault"),
    codes: path.join(codeFolder, "vault-key-code"),
    enrollment: path.join(codeFolder, "enrollment", "enrollment.json"),
    rules: path.join(place, "rules", "vault-key-code"),
    administrator: path.join(place, "administrator"),
  };
  writeAProgram(mac.administrator, administratorThatFailsAt(refused));
  for (const [file, text] of [
    [mac.enrollment, enrollmentOfAnEarlierInstall],
    [mac.rules, ruleOfAnEarlierInstall],
  ] as const) {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
  return mac;
}

type Mac = ReturnType<typeof macWhoseAdministratorFailsAt>;

const installOn = (mac: Mac, variables: Variables = {}) =>
  scriptIn(mac.repository, ["scripts/install.sh"], {
    VAULT_SUDO: mac.administrator,
    VAULT_BIN_DIR: undefined,
    VAULT_EXT_DIR: undefined,
    VAULT_CODE_DIR: undefined,
    VAULT_HOST_DIR: path.join(mac.place, "hosts"),
    ...variables,
  });

function commandsOf({ place }: Mac) {
  const file = path.join(place, "commands");
  return existsSync(file) ? readFileSync(file, "utf8").split("\n") : [];
}

const adoptOf = ({ vault }: Mac) => `${vault} part code adopt` as const;

const linesOnALostEnrollmentIn = (stdout: string) =>
  stdout.split("\n").filter((line) => line === lineOnALostEnrollment).length;

const textOf = (file: string) => readFileSync(file, "utf8");

const namesInTheCodeFolderAtAdoptOf = ({ place }: Mac) =>
  textOf(path.join(place, "code folder at adopt")).trimEnd().split("\n");

function programsOfAnEarlierInstallOn(mac: Mac) {
  const programs = placesOfAnEarlierInstall({
    VAULT_BIN_DIR: path.dirname(mac.vault),
    VAULT_CODE_DIR: mac.codeFolder,
  });
  for (const file of programs) writeAProgram(file, "exit 9");
  return programs;
}

test(
  "install.sh starts adopt of the vault that it installed before it deletes vault-key-code, and leaves the enrollment and the rules to it",
  onAMacAlone,
  () => {
    const mac = macWhoseAdministratorFailsAt("nothing");
    writeAProgram(mac.codes, "exit 9");

    const { status, stdout, stderr } = installOn(mac);

    assert.equal(status, 0, stderr);
    const commands = commandsOf(mac);
    const [installed, adopted, deleted] = [
      (line: string) => line.startsWith("install") && line.endsWith(mac.vault),
      (line: string) => line === adoptOf(mac),
      (line: string) => line.startsWith("rm") && line.includes(mac.codes),
    ].map((isIt) => commands.flatMap((line, at) => (isIt(line) ? [at] : [])));
    assert.deepEqual(
      [installed, adopted, deleted].map((found) => found?.length),
      [1, 1, 1],
    );
    assert.ok(Number(installed) < Number(adopted));
    assert.ok(Number(adopted) < Number(deleted));
    assert.deepEqual(namesInTheCodeFolderAtAdoptOf(mac), [
      "enrollment",
      "vault-key-code",
    ]);
    assert.equal(linesOnALostEnrollmentIn(stdout), 0);
    assert.ok(!isThere(mac.codes));
    assert.equal(textOf(mac.rules), ruleOfAnEarlierInstall);
    assert.equal(textOf(mac.enrollment), enrollmentOfAnEarlierInstall);
  },
);

test(
  "install.sh starts no adopt and leaves the rules where the code folder holds no vault-key-code",
  onAMacAlone,
  () => {
    const mac = macWhoseAdministratorFailsAt(adoptOfTheVault);

    const { status, stdout, stderr } = installOn(mac);

    assert.equal(status, 0, stderr);
    assert.ok(!commandsOf(mac).includes(adoptOf(mac)));
    assert.equal(linesOnALostEnrollmentIn(stdout), 0);
    assert.equal(textOf(mac.rules), ruleOfAnEarlierInstall);
    assert.equal(textOf(mac.enrollment), enrollmentOfAnEarlierInstall);
  },
);

test(
  "install.sh deletes the rules and says to enroll again when adopt fails",
  onAMacAlone,
  () => {
    const mac = macWhoseAdministratorFailsAt(adoptOfTheVault);
    writeAProgram(mac.codes, "exit 9");

    const { status, stdout, stderr } = installOn(mac);

    assert.equal(status, 0, stderr);
    assert.ok(commandsOf(mac).includes(adoptOf(mac)));
    const [, afterTheInstall = ""] = stdout.split("\n설치했습니다.\n");
    assert.equal(linesOnALostEnrollmentIn(stdout), 1);
    assert.equal(linesOnALostEnrollmentIn(afterTheInstall), 1);
    assert.ok(!isThere(mac.rules));
    assert.ok(!isThere(mac.codes));
    assert.equal(textOf(mac.enrollment), enrollmentOfAnEarlierInstall);
  },
);

const commandsOnTheEnrollmentOf = (mac: Mac) =>
  commandsOf(mac).filter((line) => line.includes(path.dirname(mac.enrollment)));

const foldersGivenAwayOn = (mac: Mac) =>
  commandsOf(mac).flatMap(
    (line) => /^chown -R root:wheel (.*)$/u.exec(line)?.slice(1) ?? [],
  );

for (const [name, withAnEnrollment] of [
  ["says to enroll again beside an enrollment", true],
  ["says nothing without one", false],
] as const)
  test(
    `install.sh starts no adopt for a link in the place of vault-key-code, deletes the rules, and ${name}`,
    onAMacAlone,
    () => {
      const mac = macWhoseAdministratorFailsAt("nothing");
      const ofSomebodyElse = path.join(newPlace(), "a program");
      writeAProgram(ofSomebodyElse, "cat");
      symlinkSync(ofSomebodyElse, mac.codes);
      if (!withAnEnrollment)
        rmSync(path.dirname(mac.enrollment), { recursive: true });

      const { status, stdout, stderr } = installOn(mac);

      assert.equal(status, 0, stderr);
      assert.ok(!commandsOf(mac).includes(adoptOf(mac)));
      assert.equal(linesOnALostEnrollmentIn(stdout), withAnEnrollment ? 1 : 0);
      assert.ok(!isThere(mac.rules));
      assert.ok(!isThere(mac.codes));
      assert.ok(isThere(ofSomebodyElse));
      assert.equal(isThere(mac.enrollment), withAnEnrollment);
      assert.deepEqual(commandsOnTheEnrollmentOf(mac), [
        `test -e ${mac.enrollment}`,
      ]);
      assert.deepEqual(foldersGivenAwayOn(mac), [
        path.join(path.dirname(mac.codeFolder), "extension"),
      ]);
    },
  );

test(
  "install.sh without an administrator starts no adopt and leaves the rules",
  onAMacAlone,
  () => {
    const mac = macWhoseAdministratorFailsAt("nothing");
    writeAProgram(mac.codes, "exit 9");

    const { status, stdout, stderr } = installOn(mac, { VAULT_SUDO: "" });

    assert.equal(status, 0, stderr);
    assert.doesNotMatch(stderr, /panicked/u);
    assert.equal(linesOnALostEnrollmentIn(stdout), 0);
    assert.equal(textOf(mac.rules), ruleOfAnEarlierInstall);
  },
);

test(
  "install.sh with a code folder of its own starts no adopt and leaves the rules",
  onAMacAlone,
  () => {
    const mac = macWhoseAdministratorFailsAt(adoptOfTheVault);
    const another = path.join(mac.place, "code");
    writeAProgram(path.join(another, "vault-key-code"), "exit 9");

    const { status, stdout, stderr } = installOn(mac, {
      VAULT_CODE_DIR: another,
    });

    assert.equal(status, 0, stderr);
    assert.ok(!commandsOf(mac).includes(adoptOf(mac)));
    assert.equal(linesOnALostEnrollmentIn(stdout), 0);
    assert.equal(textOf(mac.rules), ruleOfAnEarlierInstall);
  },
);

test(
  "install.sh that prepares a folder asks the administrator for nothing",
  onAMacAlone,
  () => {
    const mac = macWhoseAdministratorFailsAt("nothing");
    writeAProgram(mac.codes, "exit 9");

    const { status, stderr } = installOn(mac, { VAULT_STAGE_ONLY: newPlace() });

    assert.equal(status, 0, stderr);
    assert.deepEqual(commandsOf(mac), []);
    assert.ok(isThere(mac.codes));
    assert.equal(textOf(mac.rules), ruleOfAnEarlierInstall);
  },
);

test(
  "install.sh leaves the programs of an earlier install when vault is not put in place",
  onAMacAlone,
  () => {
    const mac = macWhoseAdministratorFailsAt(installOfTheVault);
    const programs = programsOfAnEarlierInstallOn(mac);
    const before = programs.map(textOf);

    const { status } = installOn(mac);

    assert.notEqual(status, 0);
    assert.ok(!isThere(mac.vault));
    assert.deepEqual(programs.map(textOf), before);
    assert.equal(textOf(mac.rules), ruleOfAnEarlierInstall);
  },
);

test(
  "install.sh that ends at the connection of Chrome leaves the programs and the rules of an earlier install, and the next run that connects it deletes the programs",
  onAMacAlone,
  () => {
    const mac = macWhoseAdministratorFailsAt(adoptOfTheVault);
    const programs = programsOfAnEarlierInstallOn(mac);
    const before = programs.map(textOf);
    const fileInThePlaceOfTheFolder = path.join(mac.place, "hosts");
    writeFileSync(fileInThePlaceOfTheFolder, "");

    const unconnected = installOn(mac);

    assert.notEqual(unconnected.status, 0);
    assert.ok(isThere(mac.vault));
    assert.deepEqual(programs.map(textOf), before);
    assert.equal(textOf(mac.rules), ruleOfAnEarlierInstall);

    rmSync(fileInThePlaceOfTheFolder);
    const connected = installOn(mac);

    assert.equal(connected.status, 0, connected.stderr);
    assert.deepEqual(programs.filter(isThere), []);
  },
);
