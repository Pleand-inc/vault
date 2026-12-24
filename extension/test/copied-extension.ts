import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, rmSync, symlinkSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const extensionFolder = path.resolve(
  fileURLToPath(import.meta.url),
  "../..",
);

const neverCopied = ["node_modules", "dist", "test"];

export function copyTheExtensionInto(copy: string, without: string[] = []) {
  const left = new Set([...neverCopied, ...without]);
  rmSync(copy, { recursive: true, force: true });
  cpSync(extensionFolder, copy, {
    recursive: true,
    filter: (source) =>
      !left.has(
        path.relative(extensionFolder, source).split(path.sep)[0] ?? "",
      ),
  });
  symlinkSync(
    path.join(extensionFolder, "node_modules"),
    path.join(copy, "node_modules"),
    "junction",
  );
}

export const variablesOfTheServer = [
  "VAULT_SERVER_ADDRESS",
  "VAULT_MAIL_DOMAIN",
  "VAULT_PASSKEY_DOMAIN",
] as const;

export const noVariableOfABuild = {
  VAULT_SERVER_ADDRESS: undefined,
  VAULT_MAIL_DOMAIN: undefined,
  VAULT_PASSKEY_DOMAIN: undefined,
  VAULT_WORDS_FILE: undefined,
};

export type VariablesOfABuild = Partial<
  Record<keyof typeof noVariableOfABuild, string>
>;

export const serverOfABuild = {
  VAULT_SERVER_ADDRESS: "http://127.0.0.1:4010",
  VAULT_MAIL_DOMAIN: "example.test",
  VAULT_PASSKEY_DOMAIN: "localhost",
} satisfies VariablesOfABuild;

export const buildOf = (folder: string, variables: VariablesOfABuild = {}) => ({
  dist: path.join(folder, "dist"),
  ...spawnSync(process.execPath, ["scripts/build.ts"], {
    cwd: folder,
    encoding: "utf8",
    env: { ...process.env, ...noVariableOfABuild, ...variables },
  }),
});

export function folderOfTheBuild(variables: VariablesOfABuild) {
  const { status, stderr, dist } = buildOf(extensionFolder, variables);
  assert.equal(status, 0, stderr);
  return dist;
}
