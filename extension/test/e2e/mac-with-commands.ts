import { execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import { z } from "chrome-vault/src/schemas";
import { extensionFolder } from "chrome-vault/test/copied-extension";
import {
  giveTheHostsAHome,
  writeAProgram,
} from "chrome-vault/test/e2e/home-of-a-host";
import { programIn } from "chrome-vault/test/e2e/program-of-the-vault";

const nameOfAConnectionFile = "vault-key-connection.json";

const connectionOfTheCommands = z.looseObject({
  person: z.string(),
  device: z.string(),
  account: z.string().optional(),
});

type ConnectionOfTheCommands = z.infer<typeof connectionOfTheCommands>;

const connectionIn = (file: string) =>
  connectionOfTheCommands.parse(JSON.parse(fs.readFileSync(file, "utf8")));

const wordsGivenTo = (process: string) =>
  spawnSync("ps", ["-wwo", "command=", "-p", process], { encoding: "utf8" })
    .stdout.trim()
    .split(/\s+/u)
    .slice(1);

export class MacWithCommands {
  private readonly folder: string;
  private readonly home: string;

  constructor(folder: string, home = path.join(folder, "home")) {
    this.folder = folder;
    this.home = home;
  }

  private programNamed(name: string) {
    return path.join(path.dirname(programIn(this.folder)), name);
  }

  private get presence() {
    return this.programNamed("vault-key-presence");
  }

  private get usesBeforeTheLock() {
    return this.programNamed("uses-before-the-lock");
  }

  private get settings() {
    return path.join(this.home, "Library", "Application Support", "vault");
  }

  private get connectionFile() {
    return path.join(this.settings, nameOfAConnectionFile);
  }

  build() {
    fs.mkdirSync(this.home, { recursive: true });
    execFileSync(
      "cargo",
      [
        "build",
        "--locked",
        "-p",
        "vault",
        "-p",
        "vault-key",
        "--bins",
        "--example",
        "presence_of_the_tests",
        "--features",
        "stand-ins",
        "--target-dir",
        path.join(this.folder, "target"),
      ],
      { cwd: path.resolve(extensionFolder, ".."), stdio: "inherit" },
    );
    this.makesKeys();
  }

  makesKeys() {
    fs.copyFileSync(
      path.join(path.dirname(this.presence), "examples/presence_of_the_tests"),
      this.presence,
    );
  }

  makesNoKeys() {
    writeAProgram(this.presence, "exit 1");
  }

  answersTheBrowserOf(folderOfTheHosts: string) {
    giveTheHostsAHome(folderOfTheHosts, programIn(this.folder), this.home);
  }

  connection() {
    return connectionIn(this.connectionFile);
  }

  connectionOfTheAccountIn(furtherVault: string) {
    return connectionIn(
      path.join(
        this.settings,
        "vault-key-accounts",
        Buffer.from(furtherVault, "base64").toString("hex"),
        nameOfAConnectionFile,
      ),
    );
  }

  heldDevice() {
    return fs.existsSync(this.connectionFile) ? this.connection().device : null;
  }

  holds(connection: ConnectionOfTheCommands) {
    fs.writeFileSync(this.connectionFile, JSON.stringify(connection));
  }

  textOfItsFiles() {
    return fs
      .readdirSync(this.settings, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map(({ parentPath, name }) =>
        fs.readFileSync(path.join(parentPath, name), "latin1"),
      )
      .join("\n");
  }

  linesOfTheRecord() {
    return fs
      .readFileSync(path.join(this.settings, "vault-key-record.jsonl"), "utf8")
      .trim()
      .split("\n")
      .map((line) => z.record(z.string(), z.unknown()).parse(JSON.parse(line)));
  }

  locksItsScreen() {
    fs.writeFileSync(this.usesBeforeTheLock, "0");
  }

  unlocksItsScreen() {
    fs.rmSync(this.usesBeforeTheLock);
  }

  closesItsKeys() {
    execFileSync(programIn(this.folder), ["key", "lock"], {
      cwd: this.folder,
      env: { ...process.env, HOME: this.home },
      stdio: "ignore",
    });
  }

  processes() {
    return execFileSync("ps", ["-axo", "pid=,ppid=,comm="], {
      encoding: "utf8",
    })
      .split("\n")
      .map((line) => line.trim().split(/\s+/u))
      .filter(([, , program = ""]) => program.endsWith(programIn(this.folder)))
      .map(([id = "", parent = ""]) => ({
        id,
        parent,
        words: wordsGivenTo(id),
      }));
  }

  remove() {
    if (fs.existsSync(programIn(this.folder))) this.closesItsKeys();
    fs.rmSync(this.home, { recursive: true, force: true });
  }
}
