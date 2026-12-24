import path from "node:path";

import {
  failWhenItNamesAServer,
  newFolder,
} from "steps-of-a-release/built-vault";
import { outputOf, runTheStep, variable } from "steps-of-a-release/commands";
import {
  failWhenAnotherFileIsIn,
  filesByPlatform,
  filesToSignOf,
} from "steps-of-a-release/files-of-a-release";

const folder = "files";

await runTheStep(() => {
  const version = variable("VERSION");
  failWhenAnotherFileIsIn(folder, filesToSignOf(version));
  const files = filesByPlatform(version);
  for (const bundle of [files["darwin-arm64"], files["darwin-amd64"]]) {
    const opened = newFolder("bundle");
    outputOf("tar", ["-xzf", path.join(folder, bundle), "-C", opened]);
    failWhenItNamesAServer(path.join(opened, "extension"), bundle);
  }
});
