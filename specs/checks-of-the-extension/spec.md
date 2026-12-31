# checks-of-the-extension

## Purpose

States which checks of `code-checks` read the TypeScript of the extension and with which settings, how a file of the extension names another, what the build writes for Chrome, and which job of CI runs the checks.

## Requirements

### Requirement: The lint of the extension takes the settings of `code-checks` and sets no rule of its own

`extension/.oxlintrc.json` extends `../code-checks/oxlintrc.json`, ignores `dist`, and holds no `rules`, `overrides`, `plugins`, `jsPlugins` or `categories`. The script `lint` of `extension/package.json` is `oxlint --deny-warnings`, with no other option and no path. `npm run lint`, run in `extension/`, reads each TypeScript file of `extension/` outside `dist` and `node_modules`, and ends with a status other than 0 when it reports a finding or a warning.

#### Scenario: The settings of the lint

- **WHEN** `extension/.oxlintrc.json` is read
- **THEN** its `extends` is `["../code-checks/oxlintrc.json"]`, its `ignorePatterns` names `dist`, and it has no key `rules`, `overrides`, `plugins`, `jsPlugins` or `categories`

#### Scenario: The script of the lint

- **WHEN** `extension/package.json` is read
- **THEN** its script `lint` is `oxlint --deny-warnings`

#### Scenario: A fault that a rule of the plugin `code-checks` reports

- **WHEN** a TypeScript file under `extension/src`, `test`, `popup`, `options`, `content` or `scripts` holds a line comment and `npm run lint` is run in `extension/`
- **THEN** it reports the line under `code-checks(no-comments)` and ends with a status other than 0

#### Scenario: A fault that a rule which reads types reports

- **WHEN** a TypeScript file under `extension/src` calls a function that returns a promise and does nothing with the promise, and `npm run lint` is run in `extension/`
- **THEN** it reports the line under `no-floating-promises` and ends with a status other than 0

#### Scenario: A warning

- **WHEN** `npm run lint` is run in `extension/` with settings that extend those of the extension and set one rule to `warn`, on a file that breaks that rule alone
- **THEN** it ends with a status other than 0

#### Scenario: The files of the branch

- **WHEN** `npm run lint` is run in `extension/` on the files of the branch
- **THEN** it ends with 0, and a file under `extension/dist` that holds a line comment is not named

### Requirement: A file of the extension names another by the name of the package

A TypeScript file of `extension/` imports another file of `extension/` by a path that starts with `chrome-vault/` and carries no file extension. `exports` of `extension/package.json` give each such path its file under `src`, `test`, `popup`, `options`, `account`, `content` and `scripts`. `extension/package.json` has no `imports`, and `extension/tsconfig.json` has no `paths` and includes each of those folders in the type check. The lint refuses a path that starts with `.` and a path that ends with a file extension.

#### Scenario: A relative path

- **WHEN** a TypeScript file under `extension/test` imports `../src/vault.ts` and `npm run lint` is run in `extension/`
- **THEN** it reports the line under `no-restricted-imports` and ends with a status other than 0

#### Scenario: A relative path without a file extension

- **WHEN** a TypeScript file under `extension/test` imports `../src/vault` and `npm run lint` is run in `extension/`
- **THEN** it reports the line under `no-restricted-imports` and ends with a status other than 0

#### Scenario: The folders that the type check reads

- **WHEN** `extension/tsconfig.json` is read
- **THEN** its `include` names `src`, `test`, `popup`, `options`, `account`, `content` and `scripts`, and no other folder

#### Scenario: A path with a file extension

- **WHEN** a TypeScript file under `extension/test` imports `chrome-vault/src/vault.ts` and `npm run lint` is run in `extension/`
- **THEN** it reports the line under `no-restricted-imports` and ends with a status other than 0

#### Scenario: A path by the name of the package under Node.js and under the type check

- **WHEN** a test under `extension/test` imports `chrome-vault/src/vault`, and `npm test` is run in `extension/`
- **THEN** the type check resolves the import, the test runs, and `npm test` ends with 0

#### Scenario: The folders that `exports` give

- **WHEN** Node.js, started in `extension/`, resolves `chrome-vault/<folder>/<name>` for one TypeScript file of each of `src`, `test`, `popup`, `options`, `account`, `content` and `scripts`
- **THEN** each resolves to the file `<folder>/<name>.ts` of `extension/`

#### Scenario: The imports of the files of the branch

- **WHEN** the `import` statements of each TypeScript file of `extension/` outside `dist` and `node_modules` are read, and `extension/package.json` and `extension/tsconfig.json`
- **THEN** each import of a file of `extension/` names a path that starts with `chrome-vault/` and ends with no file extension, `package.json` has no `imports`, and `tsconfig.json` has no `paths`

### Requirement: The build writes each module at the path where Chrome looks for it

`npm run build`, run in `extension/`, empties `extension/dist` and writes it. Each TypeScript file under `src`, `popup`, `options`, `account` and `content` that is not a declaration file has a file in `dist` at its own path with the ending `.js`. Each module of a package of `dependencies` of `extension/package.json` that one of those files imports has a file in `dist`: a module of `code-checks` at its own path under `dist/code-checks`, and a module of another package under `dist/node_modules`. `dist` holds no other `.js` file and no source map. A file of `dist` imports another by a relative path that ends with `.js`, and none imports a path that starts with `chrome-vault/` or the name of a package. Chrome runs a content script as a script that is no module: a file of `dist/content` holds no `import` and no `export`, and holds the code of each module that its source imports in itself. It declares no name at the top level of the script, so that the page and the other content scripts see of it only the names that its source sets on the global object. `dist` holds `manifest.json`, the icons, the HTML and CSS files, `src/recovery-readme.md` and `public_suffix_list.dat`, each with the bytes of its source, and `server.json` and `recipes.json`, which the build writes, and no file besides those and the `.js` files, whichever variables the environment of the build holds.

#### Scenario: The files that the manifest and the pages name

- **WHEN** `npm run build` is run in `extension/`
- **THEN** `dist` holds the service worker, each content script and each file of `web_accessible_resources` that `manifest.json` names, and the script that `popup/popup.html`, `popup/passkey-question.html`, `options/options.html` and `account/account.html` each name

#### Scenario: One file a module, and no other

- **WHEN** `npm run build` is run in `extension/` whose `dist` holds a file `src/left-behind.js` of an earlier build
- **THEN** the `.js` files of `dist` outside `dist/node_modules` and `dist/code-checks` are, path for path, the TypeScript files under `src`, `popup`, `options`, `account` and `content` that are not declaration files, each `.js` file under `dist/node_modules` lies under the folder of a package that `dependencies` of `extension/package.json` names, each `.js` file under `dist/code-checks` has a TypeScript file at its path under `code-checks/values`, and `dist` holds no file with the ending `.map`

#### Scenario: The paths that the built files import

- **WHEN** the `import` statements of each `.js` file of `dist` are read after the build, those under `dist/node_modules` and `dist/code-checks` among them
- **THEN** each names a path that starts with `.` and ends with `.js`, and the file at that path exists in `dist`

#### Scenario: A content script

- **WHEN** the files of `dist/content` are read after the build
- **THEN** none holds an `import` or an `export` statement, and each parses as a script that is no module

#### Scenario: A content script that gives a number its kind

- **WHEN** `content/passkey-calls.ts`, `content/passkey-page.ts`, a module that `content/inline.ts` imports and one that `content/typed-login.ts` imports each import a kind of a number, and `npm run build` is run in `extension/`
- **THEN** `dist/content/inline.js`, `dist/content/passkey-calls.js`, `dist/content/passkey-page.js` and `dist/content/typed-login.js` hold the code of the frame of the kinds, and no other file of `dist/content` does

#### Scenario: The names that a content script gives its page

- **WHEN** each file of `dist/content` is run twice as a script in a page that holds no name
- **THEN** the second run ends with no error of a name that is declared twice, and the page holds `vaultChooseCandidate` after `content/choose.js`, `vaultInlineStarted` and `vaultFillTheNewPassword` after `content/inline.js`, `vaultTypedLoginStarted` after `content/typed-login.js`, and no name after `content/passkey-calls.js` and `content/passkey-page.js`

#### Scenario: The files that are copied

- **WHEN** `npm run build` is run in `extension/`, once without `VAULT_SERVER_ADDRESS` and once with it
- **THEN** each time the files of `dist` that are not `.js` files are `server.json`, `recipes.json`, `manifest.json`, the files of `icons`, `src/ui.css`, `src/recovery-readme.md`, `public_suffix_list.dat`, `popup/popup.html`, `popup/popup.css`, `popup/passkey-question.html`, `popup/passkey-question.css`, `options/options.html`, `options/options.css`, `account/account.html` and `account/account.css`, and each but `server.json` and `recipes.json` has the bytes of the file of that path in `extension/`

#### Scenario: The package that the extension depends on

- **WHEN** `npm run build` is run in `extension/`
- **THEN** a built file of `dist/src` imports a file under `dist/node_modules/zod`, and no built file outside `dist/node_modules` holds the code of the package in itself

#### Scenario: The kinds of numbers

- **WHEN** `npm run build` is run in `extension/`
- **THEN** `dist/src/kinds-of-numbers.js` imports `dist/code-checks/values/kind.js`, and no other file of `dist/src`, `dist/popup`, `dist/options` or `dist/account` holds the code of that module in itself

#### Scenario: A module that no built file imports

- **WHEN** the `import` statements of each `.js` file of `dist` are read after the build
- **THEN** each `.js` file under `dist/node_modules` and `dist/code-checks` is named by an import of another file of `dist`, and `dist/node_modules` holds no file of a package of `devDependencies`

### Requirement: The format check of the extension takes the settings of `code-checks`

`extension/.oxfmtrc.json` holds the `printWidth` and the `sortImports` of `code-checks/oxfmtrc.json`, ignores Markdown files and `dist`, and holds no other setting of the format. The script `format:check` of `extension/package.json` is `oxfmt --check`, with no other option and no path, so that it reads each file of `extension/` that Oxfmt formats outside `dist`, `node_modules` and the Markdown files. `npm run format:check`, run in `extension/`, ends with a status other than 0 when a file that it reads is not in the form that Oxfmt writes.

#### Scenario: The settings of the format check

- **WHEN** `extension/.oxfmtrc.json` and `code-checks/oxfmtrc.json` are read
- **THEN** the two have the same `printWidth` and the same `sortImports`, the first ignores `**/*.md` and `dist`, and the first has no key besides `$schema`, `printWidth`, `sortImports` and `ignorePatterns`

#### Scenario: The script of the format check

- **WHEN** `extension/package.json` is read
- **THEN** its script `format:check` is `oxfmt --check`

#### Scenario: A line out of format

- **WHEN** a TypeScript file under `extension/src` or `extension/test`, or a JSON file of `extension/`, holds a line that Oxfmt would write in another form, and `npm run format:check` is run in `extension/`
- **THEN** it names the file and ends with a status other than 0

#### Scenario: The files of the branch

- **WHEN** `npm run format:check` is run in `extension/` on the files of the branch
- **THEN** it ends with 0

### Requirement: The extension names the tools of the checks at the versions of `code-checks`

`extension/package.json` names `oxlint`, `oxfmt` and `tsrs` among its `devDependencies`, each at the version that `code-checks/package.json` names for it.

#### Scenario: The versions

- **WHEN** `extension/package.json` and `code-checks/package.json` are read
- **THEN** `devDependencies` of the first names `oxlint`, `oxfmt` and `tsrs`, each at the version that the second names for it, and `dependencies` of the first names none of the three

### Requirement: The comment check of `code-checks` reads the files of the extension

CI runs the comment check, `code-checks/scripts/find-comments.ts`, once with `extension` as its one root, so that a comment in a JSON or a Markdown file of the extension is reported. The check reads the last root that it is given and no other, so each root that CI names has a run of its own.

#### Scenario: A comment in a file of the extension

- **WHEN** a JSON file of `extension/` holds a line that starts with `//`, or a Markdown file of `extension/` holds `<!-- trial -->`, and the comment check is run with the root `extension`
- **THEN** it names the file with the line and ends with 1

#### Scenario: The files of the branch

- **WHEN** the comment check is run with the root `extension` on the files of the branch
- **THEN** it ends with 0

#### Scenario: One root a run

- **WHEN** `.github/workflows/ci.yml` is read
- **THEN** each command that starts `code-checks/scripts/find-comments.ts` names one `--root`, and one of them names `extension`

### Requirement: The job that tests the extension runs the lint and the format check

The job of `.github/workflows/ci.yml` that runs `npm test` in `extension/` checks out the submodule `code-checks` and, on its macOS runner, installs the packages of `code-checks` and runs `npm run lint` and `npm run format:check` in `extension/`. A step that ends with a status other than 0 fails the job: neither step continues on an error, and neither command is followed by one that hides its status. The job is given no secret.

#### Scenario: The steps of the job

- **WHEN** `.github/workflows/ci.yml` is read
- **THEN** the job that runs `npm test` in `extension/` checks out with `submodules: true`, has steps that run on macOS alone and that install the packages of `code-checks` and run `npm run lint` and `npm run format:check` with the working directory `extension`, and names no secret

#### Scenario: A step that fails

- **WHEN** the two steps of that job that run `npm run lint` and `npm run format:check` are read
- **THEN** neither has `continue-on-error`, and the `run` of each is that command alone

### Requirement: The lint of the extension reports a number without a kind

`npm run lint`, run in `extension/`, reports a type `number` and a schema of zod that gives a bare number in each TypeScript file that it reads, the tests among them. A number whose type is not written is not reported.

#### Scenario: A type in each folder of code

- **WHEN** a TypeScript file under `extension/src`, `test`, `test/checks`, `test/e2e`, `popup`, `options`, `account`, `content` or `scripts` holds a function that takes a `number`, and `npm run lint` is run in `extension/`
- **THEN** it reports the line under `code-checks(no-bare-number)` and ends with a status other than 0

#### Scenario: A schema

- **WHEN** a TypeScript file under each of those folders holds `z.object({ version: z.int().min(1) })`, and `npm run lint` is run in `extension/`
- **THEN** it reports the line under `code-checks(no-schema-of-a-bare-number)` and ends with a status other than 0

#### Scenario: A number whose type is not written

- **WHEN** a TypeScript file under `extension/src` holds `export const longestWait = 1_000;`, and `npm run lint` is run in `extension/`
- **THEN** it reports nothing for that line

### Requirement: The build ends with an error at an import that it cannot resolve

`npm run build`, run in `extension/`, ends with a status other than 0 and names the import when a file that it builds imports a module that is not there. It then writes no file into `extension/dist`, which it has emptied. When the module that is not there is one that the script of the build imports too, as each module of `code-checks/values` is, the build ends before it empties `dist`, and the files of an earlier build stay there.

#### Scenario: A checkout without the submodule

- **WHEN** the folder `code-checks` is empty, `extension/dist` holds a file `left-behind.js` of an earlier build, and `npm run build` is run in `extension/`
- **THEN** it ends with a status other than 0, its output names a module of `code-checks/values`, and `dist` holds `left-behind.js` and no other file

#### Scenario: A module of the extension that is not there

- **WHEN** a file under `extension/popup`, and in another run one under `extension/content`, imports `chrome-vault/src/no-such-module`, and `npm run build` is run in `extension/`
- **THEN** each run ends with a status other than 0, its output names `chrome-vault/src/no-such-module`, and `dist` holds no file

### Requirement: The packages of the extension install in a fresh checkout

`npm ci`, run in `extension/` of a checkout whose folder `code-checks` holds the files of the submodule and no packages, ends with 0, and a file of the extension then imports a module of `code-checks/values` under Node.js. It changes no setting of git, neither of the clone, nor of the submodule, nor of the person, and puts no file into the folder `code-checks`.

#### Scenario: A fresh checkout

- **WHEN** a clone with its submodule gets no other command than `npm ci` in `extension/`, and `node --test test/build.test.ts` is run there
- **THEN** both end with 0, the files of the settings of git of the clone, of the submodule and of the person hold what they held before, and `git status --short --ignored` in `code-checks` prints nothing

### Requirement: Each job that builds the extension holds the submodule

Each job of `.github/workflows/ci.yml` that builds the extension checks out the submodule `code-checks`.

#### Scenario: The jobs that build

- **WHEN** `.github/workflows/ci.yml` is read
- **THEN** the job that runs `npm test` in `extension/`, the job that runs `scripts/build-installer.ps1` and the job that runs `scripts/bundle-macos.sh` each check out with `submodules: true`

### Requirement: The tests that start the extension under Node.js run after its packages are installed

A Rust test runs `extension/test/xlang.ts`, which imports modules of the extension and through them modules of its packages, and fails where it cannot start Node.js. The job of `.github/workflows/ci.yml` that runs the tests of all crates installs the packages of the extension before it runs them.

#### Scenario: The order of the steps

- **WHEN** the steps of the job that runs `cargo test` for the whole workspace are read in their order
- **THEN** the step that runs `npm ci` in `extension/` stands before it

#### Scenario: A computer without Node.js

- **WHEN** `cargo test` runs for the crate `vault-file` with a `PATH` on which there is no `node`
- **THEN** it ends with a status other than 0, and names each test that runs `extension/test/xlang.ts` as failed, and none as passed or ignored

### Requirement: The install scripts bring the submodule to the commit of the checkout

`scripts/install.sh` and `scripts/install.ps1`, run in a clone, bring the submodule `code-checks` to the commit that the checkout names before they build the extension. The extension is built from the files of that commit, also when `npm ci` is not run again. When that fails, or when `code-checks` holds a change that the later commit would overwrite, they end with a status other than 0 before they change an installed file, and the change stays.

#### Scenario: A clone whose submodule was never fetched

- **WHEN** a clone without its submodule runs `scripts/install.sh`
- **THEN** the folder `code-checks` holds the commit that the checkout names, and the installed extension holds the modules of `code-checks/values` that its files import

#### Scenario: An update

- **WHEN** a clone whose submodule stands at an earlier commit gets a commit that names a later one, and runs `scripts/install.sh`
- **THEN** the submodule stands at the later commit, and the installed extension holds the modules of `code-checks/values` as that commit has them, also when the lock file of the extension did not change

#### Scenario: A change that was not committed

- **WHEN** a file of `code-checks` that the later commit changes holds a change that was not committed, and `scripts/install.sh` is run
- **THEN** it ends with a status other than 0, that file holds the change, and the installed program and the installed extension are as they were

#### Scenario: A submodule that cannot be fetched

- **WHEN** the address of the submodule cannot be reached and a clone without its submodule runs `scripts/install.sh`
- **THEN** it ends with a status other than 0, and the installed program and the installed extension are as they were

#### Scenario: Windows

- **WHEN** `scripts/install.ps1` is read
- **THEN** it brings the submodule `code-checks` to the commit of the checkout before the first command that builds or copies a file, and ends with a status other than 0 when that fails

### Requirement: The jobs of `ci.yml` need no secret

No job of `.github/workflows/ci.yml` SHALL name a secret, so that each of them runs for a pull request from a fork as it does for a push. The jobs SHALL run the tests, build the installer for Windows and install it, and build the files for macOS and install them.

#### Scenario: The file

- **WHEN** `.github/workflows/ci.yml` is read
- **THEN** it holds no `secrets.`, it starts for a push and for a pull request, and no job has a condition on the event, the branch or the repository

#### Scenario: A pull request from a fork

- **WHEN** a pull request comes from a fork of the repository whose tree passes each check
- **THEN** each job of the file runs and succeeds

#### Scenario: What the jobs run

- **WHEN** the steps of the jobs of `.github/workflows/ci.yml` are read
- **THEN** one job runs `npm test` in `extension/` and `cargo test`, one on `windows-latest` runs `scripts/build-installer.ps1` and then the installer that it made, and one on `macos-latest` runs `scripts/bundle-macos.sh`, installs the files of each bundle that it made into a folder, and runs `installer` with the `.pkg` that it made

### Requirement: `ci.yml` names nothing of the company's server and storage

`.github/workflows/ci.yml` SHALL name no address of the company, neither of its server nor of its releases or its mail, and no account and no bucket of a storage.

#### Scenario: The addresses in the file

- **WHEN** each address, each mail address, each domain name and each variable in `.github/workflows/ci.yml` is read
- **THEN** each address and each domain name is one of GitHub or of a tool that the file installs, there is no mail address, and no variable holds the account or the bucket of a storage

### Requirement: `ci.yml` releases nothing

No job of `.github/workflows/ci.yml` SHALL sign a version, make a tag or a release, or hand on a file that it built, and the token of its jobs SHALL have the right to read the repository alone.

#### Scenario: The jobs

- **WHEN** `.github/workflows/ci.yml` is read
- **THEN** its `permissions` are `contents: read` for the whole file and no job sets its own, and no step uploads an artifact or writes a file to a storage, as `aws s3 cp` does, none makes a tag or a release with `git tag`, `git push`, `gh release`, `gh api` or an action, and none runs the command `manifest` of the crate `vault-release`, which signs, as `release manifest` or through `cargo run`

### Requirement: The tests of the programs run on macOS and on Windows

The job of `.github/workflows/ci.yml` that runs `npm test` SHALL run the tests of each Rust crate that builds for the platform of its runner, on a runner of macOS and on one of Windows. A step of it that fails SHALL fail the job.

#### Scenario: The two runners

- **WHEN** `.github/workflows/ci.yml` is read
- **THEN** that job runs `cargo test --locked` on `macos-latest` for the whole workspace and on `windows-latest` for the crates of `vault`, and neither such a step nor the one that runs `npm test` continues on an error or hides the status of its command behind another one

### Requirement: The tests of the keys run on Linux

A job of `.github/workflows/ci.yml` on `ubuntu-latest` SHALL run `cargo test --locked -p vault-key`, which is the library of the commands of the keys. A step of it that fails SHALL fail the job, and the job SHALL have no condition. The package `vault-key` SHALL have a library and no program. The tests that start `vault` for a command of the keys without `--vault` SHALL stand in the folder `crates/vault/tests/keys`, but for those that are compiled for Windows alone and those of the acts of the codes, which stand in `crates/vault/tests/codes`. No test of that crate SHALL be compiled for one system alone or marked as ignored, none of `crates/vault/tests/keys` SHALL be marked as ignored or compiled for less than macOS and Linux, and none of `crates/vault/tests/codes` SHALL be marked as ignored.

#### Scenario: The job on Linux

- **WHEN** `.github/workflows/ci.yml` is read
- **THEN** one job runs on `ubuntu-latest`, runs `cargo test --locked -p vault-key`, and no step of it continues on an error or hides the status of its command behind another one, and the job has no `if`

#### Scenario: A test that one system leaves out

- **WHEN** the Rust files under `crates/vault-key/tests`, `crates/vault/tests/keys` and `crates/vault-key/src` are read
- **THEN** none holds the attribute `ignore`, none under the first holds an attribute `cfg` or `cfg_attr` other than `cfg(test)`, and in `crates/vault/tests/keys` other than `cfg(unix)`, and in `crates/vault-key/src` no attribute `cfg` or `cfg_attr` at a test, or at a module that holds one, names a system

#### Scenario: A test of the codes that no job runs

- **WHEN** the Rust files under `crates/vault/tests/codes` are read
- **THEN** none holds the attribute `ignore`, alone or in a `cfg_attr`

#### Scenario: The folder of the tests that start `vault`

- **WHEN** the Rust files under `crates/vault/tests` outside `crates/vault/tests/keys` are read
- **THEN** none starts `vault` with `key` and one of the nine acts as its first words and with neither `--vault` nor a word of the help after them, but one that is compiled for Windows alone and those of `crates/vault/tests/codes`

#### Scenario: The programs of the packages

- **WHEN** `cargo metadata --no-deps` is run in the repository
- **THEN** the package `vault-key` has a target of the kind `lib` and none of the kind `bin`, and no package has a target of the kind `bin` with the name `vault-key` or `vault-key-code`

### Requirement: The tests of `vault` run on Linux

The job of `.github/workflows/ci.yml` on `ubuntu-latest` that tests the crate `vault-key` SHALL also run `cargo test --locked -p vault`. That step SHALL fail the job when it fails. It SHALL run the tests of each file of `crates/vault/tests/keys`.

#### Scenario: The step on Linux

- **WHEN** `.github/workflows/ci.yml` is read
- **THEN** the job on `ubuntu-latest` that runs `cargo test --locked -p vault-key` also runs `cargo test --locked -p vault`, in a step that neither continues on an error nor hides the status of its command behind another one

#### Scenario: The files that the step runs

- **WHEN** `.github/workflows/ci.yml`, the targets that `cargo metadata --no-deps` gives for the package `vault`, and the Rust files under `crates/vault/tests/keys` are read
- **THEN** each of these files is the root of a target of the kind `test` or a module that such a root names, each of these targets is tested and requires no feature, and the command of the step names no target and leaves out no test

### Requirement: A test of `vault` puts a program of its own in the place of the helper

The crate `vault` SHALL have a feature `stand-ins`, which is no default one. The helper of a `vault` that is built with it SHALL be the file `vault-key-presence` beside it, on macOS as on Linux. The tests of the crate SHALL be built with it. No `vault` that a script of the folder `scripts` builds SHALL be built with it.

#### Scenario: The helper of a test

- **WHEN** a `vault` that is built with the feature is run on macOS and on Linux as `vault key add records --scheme variable` with a value piped into it, beside a file `vault-key-presence` that answers as the helper does with keys of the test, and with another file of that name first on the `PATH`
- **THEN** each time the add ends with 0, the file beside `vault` was started with `make-asking-keys` and then with `open`, and neither the other file nor `vault` itself was started for an act of the helper

#### Scenario: Where the feature is named

- **WHEN** `crates/vault/Cargo.toml`, the files under `scripts`, `.github/workflows/ci.yml` and `.github/workflows/release.yml` are read
- **THEN** the crate gives its own tests the feature and names it under no default feature, and none of the scripts and none of the workflows names `stand-ins` or `--all-features`

### Requirement: The job that makes the files for macOS fails when their `vault` starts a program of a test

The job of `.github/workflows/ci.yml` that runs `scripts/bundle-macos.sh` SHALL fail when the `vault` of a bundle starts a file `vault-key-presence` beside it, or when `vault part presence` of it does not end with 2 and the line that names the five acts of the helper. It SHALL NOT fail for a key that the runner does not make.

#### Scenario: The step

- **WHEN** `.github/workflows/ci.yml` is read
- **THEN** a step of that job, after the one that makes the bundles, puts a program `vault-key-presence` that leaves a mark beside the `vault` of each bundle, runs `vault key add records --scheme variable` with a value piped into it, `vault part asking-device keys` and `vault part presence`, looks for the mark after each, for the status of the third and for its line, and does not continue on an error

#### Scenario: A `vault` that holds the feature

- **WHEN** the commands of that step are run with a `vault` that is built with the feature `stand-ins`, and with one that `scripts/install.sh` prepared with `VAULT_STAGE_ONLY`
- **THEN** they end with a status other than 0 for the first and with 0 for the second

#### Scenario: A runner that makes no key

- **WHEN** the commands of that step are run with a program in the place of `vault` that starts no other program, ends with 1 at `vault key add`, and at `vault part presence` writes the line that names the five acts and ends with 2
- **THEN** they end with 0

### Requirement: The tests of the acts of the codes stand in a folder of their own for macOS alone

The tests of the acts of `vault part code` and of `vault part install`, which starts one of them, SHALL stand in the folder `crates/vault/tests/codes` and be compiled for macOS alone. That folder SHALL hold tests of these acts and no other.

#### Scenario: The folder of the tests of the codes

- **WHEN** the Rust files under `crates/vault/tests`, and the test modules under `crates/vault/src`, such as one in `crates/vault/src/otp`, are read
- **THEN** none outside `crates/vault/tests/codes` starts `vault` on macOS with `part install`, or with `part code` and words that one of its acts takes, and the tests of that folder are compiled for macOS alone

#### Scenario: A test of another command in that folder

- **WHEN** the Rust files under `crates/vault/tests/codes` are read
- **THEN** each test that starts `vault key` with one of the nine acts, or another command of `vault` such as `vault file use`, also starts an act of the codes, by `vault otp` or by `vault part code`, or `vault part install`

### Requirement: `vault` takes the programs and the places of a test of the codes only when it is built with `stand-ins`

In a `vault` that is built with the feature `stand-ins`, the acts of `vault part code`, `vault part install` and `vault otp` SHALL take from variables whose names start with `VAULT_OTP_` the programs that stand in the place of `sudo`, `visudo` and `dscl`, the user that they run as, the owner that is trusted beside root, the files and folders that are taken as those of another owner, the code folder, the folder of the rules, the place of the installed `vault`, the folder of the link to it, the terminal, the clock and the secret. A `vault` that is built without the feature SHALL take none of these from a variable, whatever its name.

#### Scenario: An enrollment and a code of a test

- **WHEN** a `vault` that is built with the feature enrolls and opens the keys with a code, with programs of the test in the place of `sudo`, `visudo` and `dscl` and folders of the test for the enrollment and the rules
- **THEN** each of the programs of the test was started, and the enrollment and the rules are in the folders of the test

#### Scenario: Each variable of a test

- **WHEN** a `vault` that is built with the feature enrolls and opens the keys with `VAULT_OTP_SUDO`, `VAULT_OTP_VISUDO`, `VAULT_OTP_DSCL`, `VAULT_OTP_CODE_FOLDER`, `VAULT_OTP_RULE_FOLDER`, `VAULT_OTP_USER`, `VAULT_OTP_TRUSTED_OWNER`, `VAULT_OTP_TERMINAL_INPUT`, `VAULT_OTP_TERMINAL_OUTPUT`, `VAULT_OTP_SECONDS` and `VAULT_OTP_SECRET` set, from a file and folders that belong to the user of the test
- **THEN** it started the three programs that the first three name and wrote into the two folders that the next two name, `enroll` took the user of `VAULT_OTP_USER` as the one that it runs as and refused no file or folder of the owner of `VAULT_OTP_TRUSTED_OWNER`, it read the password and the first code from the file of `VAULT_OTP_TERMINAL_INPUT` and wrote the QR code into that of `VAULT_OTP_TERMINAL_OUTPUT`, and it took the code that the secret of `VAULT_OTP_SECRET` gives for the time of `VAULT_OTP_SECONDS`

#### Scenario: A folder that a test takes as that of another owner

- **WHEN** a `vault` that is built with the feature enrolls with `VAULT_OTP_OWNER_OF_PLACES` set to the number of another user and the path of the file of `vault`, and in another run that of a folder above it, where both belong to the user of the test and have the mode 0755
- **THEN** each time it ends with 1, and the message names that file or folder as one of the user with that number

#### Scenario: An `adopt` and a `forget` of a test

- **WHEN** a `vault` that is built with the feature runs `vault part code adopt` on an enrollment of an earlier install, and `vault otp forget` on a Mac that the test enrolled, with programs of the test in the place of `sudo`, `visudo` and `dscl` and folders of the test for the enrollment and the rules
- **THEN** the programs of the test were started, the rules were written into and deleted from the folder of the test, and each ends with 0

#### Scenario: The last step of an install of a test

- **WHEN** a `vault` that is built with the feature runs `vault part install` with `VAULT_OTP_INSTALLED_VAULT` set to its own file and `VAULT_OTP_FOLDER_OF_THE_LINK` to a folder of the test
- **THEN** it ends with 0, and the link stands in the folder of the test and names that file

#### Scenario: The `vault` that the script installs

- **WHEN** the bytes of the `vault` that `scripts/install.sh` installed are read
- **THEN** they hold no text `VAULT_OTP_`, and no text `VAULT_SUDO`, the variable by which the script takes another program for `sudo`

#### Scenario: The files of a release

- **WHEN** the bytes of the `vault` of each bundle that `scripts/bundle-macos.sh` makes are read
- **THEN** they hold no text `VAULT_OTP_`

### Requirement: The tests of the codes start no program of the system that changes the Mac

No test SHALL start `/usr/bin/sudo`, `/usr/sbin/visudo` or `/usr/bin/dscl`. Each test that starts `vault otp`, `vault part install` or `vault part code` on macOS, with words that one of its acts takes, SHALL set `VAULT_OTP_SUDO`, `VAULT_OTP_VISUDO` and `VAULT_OTP_DSCL`, so that `vault` starts none of the three either.

#### Scenario: The programs that a test names

- **WHEN** the Rust files under `crates/vault/tests`, and the test modules under `crates/vault/src` and `crates/vault-update/src`, are read
- **THEN** none starts `/usr/bin/sudo`, `/usr/sbin/visudo` or `/usr/bin/dscl`

#### Scenario: The programs that `vault` starts in a test

- **WHEN** the Rust files under `crates/vault/tests` are read
- **THEN** each start of `vault` on macOS with `otp`, `part install` or `part code`, and words that one of its acts takes, is given `VAULT_OTP_SUDO`, `VAULT_OTP_VISUDO` and `VAULT_OTP_DSCL`

### Requirement: The root of the repository holds the folders of one list

The folders at the root of the repository that git tracks, a submodule among them, SHALL be `.cargo`, `.github`, `code-checks`, `crates`, `docs`, `extension`, `ios`, `scripts`, `specs`, `test-vectors` and `units`, and no other but `findings`, which holds the findings of `spec-units` and may be missing. git SHALL track no symbolic link at the root.

#### Scenario: The folders at the root

- **WHEN** the paths that git tracks in the repository are read
- **THEN** the folders at its root are those eleven, with or without `findings`, and none of the eleven is missing

#### Scenario: The folder of the findings

- **WHEN** the check of the list is given the eleven folders, and in another run the eleven and `findings`
- **THEN** it finds no fault in either

#### Scenario: A folder that is missing or that the list does not name

- **WHEN** the check of the list is given `findings` and the eleven without `docs`, and in another run the eleven and `tools`
- **THEN** it names `docs` as missing in the first, and `tools` as a folder that the list does not name in the second

#### Scenario: A link at the root

- **WHEN** the paths that git tracks at the root are read with their kinds
- **THEN** none is a symbolic link

### Requirement: A crate of the workspace is the folder of `crates/` with the name of its package

`Cargo.toml` at the root SHALL name `crates/*` as the members of the workspace and no other member, and its `exclude` SHALL name no path under `crates/`. Each folder of `crates/` in which git tracks a file SHALL hold a `Cargo.toml` whose package has the name of the folder, and git SHALL track no file that lies in `crates/` itself. A `Cargo.toml` of a crate SHALL name by a path no package but its own and one of another folder of `crates/`.

#### Scenario: The members of the workspace

- **WHEN** `Cargo.toml` at the root is read
- **THEN** its `members` are the one entry `crates/*`

#### Scenario: A folder that the workspace leaves out

- **WHEN** `exclude` of `Cargo.toml` at the root is read
- **THEN** no entry of it names `crates` or a path under it

#### Scenario: The folders of `crates/`

- **WHEN** the paths that git tracks under `crates/` are read
- **THEN** each lies in a folder of `crates/`, and each such folder holds a `Cargo.toml` whose `name` under `[package]` is the name of the folder

#### Scenario: A package that a crate names by a path

- **WHEN** each `path` of a dependency in the `Cargo.toml` files of the folders of `crates/` is read
- **THEN** each is `.`, or `../` followed by the name of a folder of `crates/`
