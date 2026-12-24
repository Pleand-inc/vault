import path from "node:path";

import {
  failWhenItIsNoneOfARelease,
  failWhenItNamesAServer,
} from "steps-of-a-release/built-vault";
import { runTheStep, variable } from "steps-of-a-release/commands";
import { filesByPlatform } from "steps-of-a-release/files-of-a-release";
import {
  folderOfTheInstalledVault,
  installWithoutQuestions,
} from "steps-of-a-release/installer-for-windows";

await runTheStep(() => {
  const installer = filesByPlatform(variable("VERSION"))["windows-amd64"];
  installWithoutQuestions(path.join("build", installer));
  const app = folderOfTheInstalledVault();
  failWhenItIsNoneOfARelease([path.join(app, "vault.exe")], installer);
  failWhenItNamesAServer(path.join(app, "extension"), installer);
});
