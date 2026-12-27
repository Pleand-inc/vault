import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, utimesSync, writeFileSync } from "node:fs";
import path from "node:path";

import {
  copyTheExtensionInto,
  extensionFolder,
} from "chrome-vault/test/copied-extension";

const commitsOfTheRepository = 12;

export const versionOfTheRepository = `1.1.${commitsOfTheRepository}` as const;

const programOfTheVault = `use std::{env, fs, path::Path};

fn main() {
    let words: Vec<String> = env::args().skip(1).collect();
    match words.iter().map(String::as_str).collect::<Vec<_>>()[..] {
        ["version"] => println!("{}", env!("VAULT_BUILD_VERSION")),
        ["chrome", "connect", "--dir", folder] => {
            fs::create_dir_all(folder).unwrap();
            fs::write(Path::new(folder).join("com.pleand.vault.json"), "{}").unwrap();
        }
        _ => panic!("{words:?}"),
    }
}
`;

const manifestOf = (name: string, dependencies = "") =>
  `[package]\nname = "${name}"\nversion = "0.1.0"\nedition = "2021"\nlicense = "MIT"\n\n[dependencies]\n${dependencies}` as const;

const git = (folder: string, line: string[]) =>
  execFileSync(
    "git",
    [
      "-c",
      "user.name=Dana",
      "-c",
      "user.email=dana@example.com",
      "-c",
      "protocol.file.allow=always",
      ...line,
    ],
    { cwd: folder, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
  ).trim();

function writeAProgram(folder: string, manifest: string, code: string) {
  mkdirSync(path.join(folder, "src"), { recursive: true });
  writeFileSync(path.join(folder, "Cargo.toml"), manifest);
  writeFileSync(path.join(folder, "src", "main.rs"), code);
}

function writeASubmodule(folder: string) {
  mkdirSync(folder);
  writeFileSync(path.join(folder, "values"), "");
  git(folder, ["init", "--quiet"]);
  git(folder, ["add", "--all"]);
  git(folder, ["commit", "--quiet", "--message=values"]);
}

export function repositoryIn(place: string, dependencies = "") {
  const repository = path.join(place, "vault");
  mkdirSync(repository, { recursive: true });
  writeFileSync(
    path.join(repository, "Cargo.toml"),
    '[workspace]\nmembers = ["vault", "vault-key", "vault-key-code"]\nresolver = "3"\n',
  );
  writeFileSync(path.join(repository, ".gitignore"), "target\ndist\nbuild\n");
  writeAProgram(
    path.join(repository, "vault"),
    manifestOf("vault", dependencies),
    programOfTheVault,
  );
  for (const name of ["vault-key", "vault-key-code"])
    writeAProgram(
      path.join(repository, name),
      manifestOf(name),
      "fn main() {}\n",
    );
  mkdirSync(path.join(repository, "vault-key-presence"));
  writeFileSync(path.join(repository, "vault-key-presence", "main.swift"), "");
  cpSync(
    path.join(extensionFolder, "..", "scripts"),
    path.join(repository, "scripts"),
    { recursive: true },
  );
  const extension = path.join(repository, "extension");
  copyTheExtensionInto(extension);
  utimesSync(path.join(extension, "package-lock.json"), 0, 0);
  execFileSync("cargo", ["generate-lockfile", "--offline"], {
    cwd: repository,
    stdio: "ignore",
  });

  const submodule = path.join(place, "code-checks");
  writeASubmodule(submodule);
  git(repository, ["init", "--quiet"]);
  git(repository, ["submodule", "--quiet", "add", submodule, "code-checks"]);
  git(repository, ["add", "--all"]);
  for (let count = 0; count < commitsOfTheRepository; count++)
    git(repository, [
      "commit",
      "--quiet",
      "--allow-empty",
      `--message=commit ${count}`,
    ]);
  return {
    repository,
    extension,
    commit: git(repository, ["rev-parse", "--short", "HEAD"]),
  };
}

export function writeANamelessCrateBeside(place: string) {
  const folder = path.join(place, "nameless");
  mkdirSync(path.join(folder, "src"), { recursive: true });
  writeFileSync(path.join(folder, "Cargo.toml"), manifestOf("nameless"));
  writeFileSync(path.join(folder, "src", "lib.rs"), "");
}
