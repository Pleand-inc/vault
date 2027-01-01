import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

import { extensionFolder } from "chrome-vault/test/copied-extension";
import { cliTerminalOf } from "chrome-vault/test/e2e/cli-terminal";
import {
  giveTheHostsAHome,
  hostIn,
} from "chrome-vault/test/e2e/home-of-a-host";

const programThatSaysWhereItRuns = "/bin/pwd";

test("a program that a browser test starts runs outside the repository, as a host and in a terminal", async () => {
  const folder = fs.realpathSync(
    fs.mkdtempSync(path.join(os.tmpdir(), "vault-place-")),
  );
  try {
    const hosts = path.join(folder, "hosts");
    const home = path.join(folder, "home");
    const program = path.join(folder, "pwd");
    fs.mkdirSync(hosts);
    fs.symlinkSync(programThatSaysWhereItRuns, program);

    giveTheHostsAHome(hosts, program, home);
    const ofTheHost = execFileSync(hostIn(home), {
      cwd: extensionFolder,
      encoding: "utf8",
    });
    const terminal = cliTerminalOf(program, process.env)();
    const ending = await terminal.exit();

    assert.equal(ofTheHost, `${home}\n`);
    assert.equal(ending, 0);
    assert.ok(terminal.screen.endsWith(`${folder}\r\n`), terminal.screen);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
});
