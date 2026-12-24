import path from "node:path";

import {
  failWhenItIsNoneOfARelease,
  failWhenItNamesAServer,
  newFolder,
} from "steps-of-a-release/built-vault";
import { outputOf, runTheStep, variable } from "steps-of-a-release/commands";
import {
  filesByPlatform,
  installerForMacOS,
} from "steps-of-a-release/files-of-a-release";

const folderOfTheBuild = "build";
const programs = "vault.pkg/Scripts";

function check(folder: string, processors: string[], file: string) {
  for (const processor of processors)
    failWhenItIsNoneOfARelease(
      ["arch", `-${processor}`, path.join(folder, "vault")],
      file,
    );
  failWhenItNamesAServer(path.join(folder, "extension"), file);
}

await runTheStep(() => {
  const version = variable("VERSION");
  const files = filesByPlatform(version);
  const bundles = [
    [files["darwin-arm64"], "arm64"],
    [files["darwin-amd64"], "x86_64"],
  ] as const;
  for (const [file, processor] of bundles) {
    const folder = newFolder("bundle");
    outputOf("tar", ["-xzf", path.join(folderOfTheBuild, file), "-C", folder]);
    check(folder, [processor], file);
  }
  const installer = installerForMacOS(version);
  const expanded = path.join(newFolder("installer"), "expanded");
  outputOf("pkgutil", [
    "--expand-full",
    path.join(folderOfTheBuild, installer),
    expanded,
  ]);
  check(path.join(expanded, programs), ["arm64", "x86_64"], installer);
});
