## MODIFIED Requirements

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

