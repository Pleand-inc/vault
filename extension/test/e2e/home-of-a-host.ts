import fs from "node:fs";
import path from "node:path";

import { z } from "chrome-vault/src/schemas";

const registration = z.looseObject({ path: z.string() });

export const writeAProgram = (file: string, script: string) =>
  fs.writeFileSync(file, `#!/bin/sh\n${script}\n`, { mode: 0o755 });

export const hostIn = (home: string) => path.join(home, "host");

export function giveTheHostsAHome(
  folderOfTheHosts: string,
  program: string,
  home: string,
) {
  fs.mkdirSync(home, { recursive: true });
  writeAProgram(
    hostIn(home),
    `cd '${home}' && HOME='${home}' exec '${program}' "$@"`,
  );
  for (const name of fs.readdirSync(folderOfTheHosts)) {
    const file = path.join(folderOfTheHosts, name);
    const registered = registration.parse(
      JSON.parse(fs.readFileSync(file, "utf8")),
    );
    fs.writeFileSync(
      file,
      JSON.stringify({ ...registered, path: hostIn(home) }),
    );
  }
}
