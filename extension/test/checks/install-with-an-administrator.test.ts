import assert from "node:assert/strict";
import {
  chmodSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import {
  isThere,
  scriptIn,
  type Variables,
  writeAProgram,
  writeTheProgramsOfAnEarlierInstall,
} from "chrome-vault/test/checks/scripts-of-an-install";
import { repositoryIn } from "chrome-vault/test/repository-of-a-small-vault";

const onAMacAlone = { skip: process.platform !== "darwin" };

const temporary = mkdtempSync(path.join(os.tmpdir(), "vault-administrator-"));
after(() => rmSync(temporary, { recursive: true, force: true }));

const newPlace = () => mkdtempSync(path.join(temporary, "place-"));

const pathOfTheMac =
  /(?<!\$HOME)\/(?:Library|etc|usr\/local|private)(?![\w-])/gu;

function keepTheScriptInside(place: string, repository: string) {
  const file = path.join(repository, "scripts", "install.sh");
  const script = readFileSync(file, "utf8")
    .replaceAll(
      "/Library/Application Support/vault",
      path.join(place, "of the system"),
    )
    .replaceAll("/usr/local/bin", path.join(place, "bin"));
  assert.deepEqual(script.replaceAll(place, "").match(pathOfTheMac), null);
  writeFileSync(file, script);
}

const installOfTheVault = "install*/bin/vault";
const linesOfTheLastStep = "a line of the last step\nanother line of it\n";

const administratorThat = (refuses: string, endsTheLastStep: string) => `
place="\${0%/*}"
printf '%s\\n' "$*" >> "$place/commands"
case "$*" in
  ${refuses}) exit 1 ;;
  *"/vault part install") ls "$place/hosts" > "$place/hosts at the last step"; ${endsTheLastStep} ;;
  chown*) exit 0 ;;
esac
case "$1" in
  install | mkdir | rsync | chmod | rm) ;;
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

function macWithAnAdministratorThat({
  refuses = "nothing",
  endsTheLastStep = `printf '${linesOfTheLastStep}'; exit 0`,
}) {
  const { repository } = repositoryIn(newPlace());
  const place = newPlace();
  keepTheScriptInside(place, repository);
  const folder = path.join(place, "of the system");
  const mac = {
    repository,
    place,
    folder,
    vault: path.join(folder, "bin", "vault"),
    codeFolder: path.join(folder, "code"),
    folderOfTheCommand: path.join(place, "bin"),
    hosts: path.join(place, "hosts"),
    administrator: path.join(place, "administrator"),
  };
  writeAProgram(mac.administrator, administratorThat(refuses, endsTheLastStep));
  return mac;
}

type Mac = ReturnType<typeof macWithAnAdministratorThat>;

const installOn = (mac: Mac, variables: Variables = {}) =>
  scriptIn(mac.repository, ["scripts/install.sh"], {
    VAULT_SUDO: mac.administrator,
    VAULT_BIN_DIR: undefined,
    VAULT_EXT_DIR: undefined,
    VAULT_HOST_DIR: mac.hosts,
    ...variables,
  });

const textOf = (file: string) => readFileSync(file, "utf8");

function commandsOf({ place }: Mac) {
  const file = path.join(place, "commands");
  return existsSync(file) ? textOf(file).split("\n") : [];
}

const lastStepsOf = (mac: Mac) =>
  commandsOf(mac).filter((line) => line.endsWith("/vault part install"));

const programsOfAnEarlierInstallOn = (mac: Mac) =>
  writeTheProgramsOfAnEarlierInstall(mac.folderOfTheCommand, mac.codeFolder);

const textAfterTheInstallIn = (stdout: string) =>
  stdout.split("\n설치했습니다.\n").slice(1).join("");

test(
  "install.sh starts the last step of the vault that it installed once, after the host was registered, and writes what the step said after the install",
  onAMacAlone,
  () => {
    const mac = macWithAnAdministratorThat({});

    const { status, stdout, stderr } = installOn(mac);

    assert.equal(status, 0, stderr);
    assert.deepEqual(lastStepsOf(mac), [`${mac.vault} part install`]);
    assert.equal(
      textOf(path.join(mac.place, "hosts at the last step")),
      "com.pleand.vault.json\n",
    );
    assert.equal(stdout.split(linesOfTheLastStep).length, 2, stdout);
    assert.ok(textAfterTheInstallIn(stdout).includes(linesOfTheLastStep));
  },
);

test(
  "install.sh names the link of the last step as the command, and says nothing of the PATH when a shell finds it there",
  onAMacAlone,
  () => {
    const mac = macWithAnAdministratorThat({});
    const command = path.join(mac.folderOfTheCommand, "vault");
    writeAProgram(command, "exit 9");

    const [found, hidden] = [
      `${mac.folderOfTheCommand}:${process.env.PATH}`,
      process.env.PATH,
    ].map((PATH) => installOn(mac, { PATH }).stdout);

    const names = `  CLI:  ${command}\n  키:   ${command} key\n  코드: ${command} otp\n`;
    assert.ok(found?.includes(names), found);
    assert.doesNotMatch(String(found), /주의/u);
    assert.ok(
      hidden?.includes(`PATH 에서 ${mac.folderOfTheCommand} 가 앞에`),
      hidden,
    );
  },
);

test(
  "install.sh fails with its last step, writes what the step wrote, and does not say that it installed",
  onAMacAlone,
  () => {
    const mac = macWithAnAdministratorThat({
      endsTheLastStep: "echo 'on the output'; echo 'on the error' >&2; exit 1",
    });

    const { status, stdout, stderr } = installOn(mac);

    assert.notEqual(status, 0);
    assert.match(stdout, /^on the output$/mu);
    assert.match(stderr, /^on the error$/mu);
    assert.doesNotMatch(stdout, /설치했습니다/u);
  },
);

for (const [name, variable, folderOfTheProgram] of [
  ["a folder of its own for vault", "VAULT_BIN_DIR", "of the user"],
  ["no administrator", "VAULT_SUDO", "of the system/bin"],
] as const)
  test(
    `install.sh with ${name} starts no last step, names the file as the command, and leaves the programs of an earlier install`,
    onAMacAlone,
    () => {
      const mac = macWithAnAdministratorThat({});
      const programs = programsOfAnEarlierInstallOn(mac);
      const before = programs.map(textOf);
      const folder = path.join(mac.place, folderOfTheProgram);
      const vault = path.join(folder, "vault");

      const { status, stdout, stderr } = installOn(mac, {
        [variable]: variable === "VAULT_SUDO" ? "" : folder,
      });

      assert.equal(status, 0, stderr);
      assert.ok(isThere(vault));
      assert.deepEqual(lastStepsOf(mac), []);
      assert.ok(stdout.includes(`  CLI:  ${vault}\n`), stdout);
      assert.deepEqual(programs.map(textOf), before);
    },
  );

for (const [name, putThere] of [
  [
    "a link to a folder of somebody else",
    (place: string, folderOfSomebodyElse: string) =>
      symlinkSync(folderOfSomebodyElse, place),
  ],
  ["a file", (place: string) => writeFileSync(place, "")],
] as const)
  test(
    `install.sh puts a folder into the place of ${name} at bin`,
    onAMacAlone,
    () => {
      const mac = macWithAnAdministratorThat({});
      const folderOfSomebodyElse = newPlace();
      const ofSomebodyElse = path.join(folderOfSomebodyElse, "vault");
      writeAProgram(ofSomebodyElse, "exit 9");
      const before = textOf(ofSomebodyElse);
      mkdirSync(mac.folder);
      putThere(path.dirname(mac.vault), folderOfSomebodyElse);

      const { status, stderr } = installOn(mac);

      assert.equal(status, 0, stderr);
      assert.ok(lstatSync(path.dirname(mac.vault)).isDirectory());
      assert.ok(lstatSync(mac.vault).isFile());
      assert.deepEqual(readdirSync(folderOfSomebodyElse), ["vault"]);
      assert.equal(textOf(ofSomebodyElse), before);
    },
  );

test(
  "install.sh makes no folder of the codes, and leaves the owner, the mode and the files of one that is there",
  onAMacAlone,
  () => {
    const mac = macWithAnAdministratorThat({});

    const without = installOn(mac);

    assert.equal(without.status, 0, without.stderr);
    assert.ok(!isThere(mac.codeFolder));

    const enrollment = path.join(mac.codeFolder, "enrollment.json");
    mkdirSync(mac.codeFolder);
    writeFileSync(enrollment, "{}");
    chmodSync(mac.codeFolder, 0o700);
    const earlier = commandsOf(mac).length;

    const beside = installOn(mac);

    assert.equal(beside.status, 0, beside.stderr);
    assert.equal(statSync(mac.codeFolder).mode & 0o777, 0o700);
    assert.equal(textOf(enrollment), "{}");
    assert.deepEqual(
      commandsOf(mac)
        .slice(earlier)
        .filter((line) => line.includes(mac.codeFolder)),
      [],
    );
  },
);

test(
  "install.sh that prepares a folder asks the administrator for nothing",
  onAMacAlone,
  () => {
    const mac = macWithAnAdministratorThat({});
    const programs = programsOfAnEarlierInstallOn(mac);
    const before = programs.map(textOf);

    const { status, stderr } = installOn(mac, { VAULT_STAGE_ONLY: newPlace() });

    assert.equal(status, 0, stderr);
    assert.deepEqual(commandsOf(mac), []);
    assert.deepEqual(programs.map(textOf), before);
  },
);

test(
  "install.sh leaves the programs of an earlier install and starts no last step when vault is not put in place",
  onAMacAlone,
  () => {
    const mac = macWithAnAdministratorThat({ refuses: installOfTheVault });
    const programs = programsOfAnEarlierInstallOn(mac);
    const before = programs.map(textOf);

    const { status } = installOn(mac);

    assert.notEqual(status, 0);
    assert.ok(!isThere(mac.vault));
    assert.deepEqual(lastStepsOf(mac), []);
    assert.deepEqual(programs.map(textOf), before);
  },
);

test(
  "install.sh that ends at the connection of Chrome leaves the programs of an earlier install and starts no last step, and the next run that connects it starts the step",
  onAMacAlone,
  () => {
    const mac = macWithAnAdministratorThat({});
    const programs = programsOfAnEarlierInstallOn(mac);
    const before = programs.map(textOf);
    writeFileSync(mac.hosts, "");

    const unconnected = installOn(mac);

    assert.notEqual(unconnected.status, 0);
    assert.ok(isThere(mac.vault));
    assert.deepEqual(lastStepsOf(mac), []);
    assert.deepEqual(programs.map(textOf), before);

    rmSync(mac.hosts);
    const connected = installOn(mac);

    assert.equal(connected.status, 0, connected.stderr);
    assert.deepEqual(lastStepsOf(mac), [`${mac.vault} part install`]);
  },
);
