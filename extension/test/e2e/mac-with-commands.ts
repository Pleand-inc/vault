import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

import { z } from "chrome-vault/src/schemas";
import { extensionFolder } from "chrome-vault/test/copied-extension";
import { programIn } from "chrome-vault/test/e2e/program-of-the-vault";

const registration = z.looseObject({ path: z.string() });

const connectionOfTheCommands = z.looseObject({
  person: z.string(),
  device: z.string(),
});

type ConnectionOfTheCommands = z.infer<typeof connectionOfTheCommands>;

const writeAProgram = (file: string, script: string) =>
  fs.writeFileSync(file, `#!/bin/sh\n${script}\n`, { mode: 0o755 });

export class MacWithCommands {
  private readonly folder: string;

  constructor(folder: string) {
    this.folder = folder;
  }

  private get home() {
    return path.join(this.folder, "home");
  }

  private get presence() {
    return path.join(
      path.dirname(programIn(this.folder)),
      "vault-key-presence",
    );
  }

  private get settings() {
    return path.join(this.home, "Library", "Application Support", "vault");
  }

  private get connectionFile() {
    return path.join(this.settings, "vault-key-connection.json");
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
    const host = path.join(this.folder, "host");
    writeAProgram(
      host,
      `HOME='${this.home}' exec '${programIn(this.folder)}' "$@"`,
    );
    for (const name of fs.readdirSync(folderOfTheHosts)) {
      const file = path.join(folderOfTheHosts, name);
      const registered = registration.parse(
        JSON.parse(fs.readFileSync(file, "utf8")),
      );
      fs.writeFileSync(file, JSON.stringify({ ...registered, path: host }));
    }
  }

  connection() {
    return connectionOfTheCommands.parse(
      JSON.parse(fs.readFileSync(this.connectionFile, "utf8")),
    );
  }

  holds(connection: ConnectionOfTheCommands) {
    fs.writeFileSync(this.connectionFile, JSON.stringify(connection));
  }

  textOfItsFiles() {
    return fs
      .readdirSync(this.settings)
      .map((name) => fs.readFileSync(path.join(this.settings, name), "latin1"))
      .join("\n");
  }
}
