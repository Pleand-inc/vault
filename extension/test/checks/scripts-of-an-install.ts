import { spawnSync } from "node:child_process";
import { lstatSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

import { noVariableOfABuild } from "chrome-vault/test/copied-extension";

const noVariableOfAScript = {
  ...noVariableOfABuild,
  CARGO_TARGET_DIR: undefined,
  VAULT_BUILD_VERSION: undefined,
  VAULT_GOARCH: undefined,
  VAULT_INSTALL_DIR: undefined,
  VAULT_STAGE_ONLY: undefined,
  VAULT_VERSION_NAME: undefined,
  GIT_CONFIG_COUNT: "1",
  GIT_CONFIG_KEY_0: "protocol.file.allow",
  GIT_CONFIG_VALUE_0: "always",
};

export type Variables = Partial<Record<string, string>>;

export const scriptIn = (
  repository: string,
  line: string[],
  variables: Variables,
) => {
  const [command = "", ...words] = line;
  return spawnSync(command, words, {
    cwd: repository,
    encoding: "utf8",
    env: { ...process.env, ...noVariableOfAScript, ...variables },
  });
};

export const foldersOfAnInstall = (place: string) => ({
  VAULT_SUDO: "",
  VAULT_BIN_DIR: path.join(place, "bin"),
  VAULT_EXT_DIR: path.join(place, "extension"),
  VAULT_CODE_DIR: path.join(place, "code"),
  VAULT_HOST_DIR: path.join(place, "hosts"),
});

export const placesOfAnEarlierInstall = ({
  VAULT_BIN_DIR,
  VAULT_CODE_DIR,
}: Pick<
  ReturnType<typeof foldersOfAnInstall>,
  "VAULT_BIN_DIR" | "VAULT_CODE_DIR"
>) => [
  path.join(VAULT_BIN_DIR, "vault-key"),
  path.join(VAULT_BIN_DIR, "vault-key-presence"),
  path.join(VAULT_CODE_DIR, "vault-key"),
  path.join(VAULT_CODE_DIR, "vault-key-code"),
];

export const writeAProgram = (file: string, script: string) => {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, `#!/bin/sh\n${script}\n`, { mode: 0o755 });
};

export const isThere = (file: string) =>
  lstatSync(file, { throwIfNoEntry: false }) !== undefined;
