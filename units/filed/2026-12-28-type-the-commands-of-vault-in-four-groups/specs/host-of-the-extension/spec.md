## RENAMED Requirements

- FROM: `### Requirement: `vault connect-chrome` registers the host`
- TO: `### Requirement: `vault chrome connect` registers the host`
- FROM: `### Requirement: `vault connect-chrome` says which file Chrome will use`
- TO: `### Requirement: `vault chrome connect` says which file Chrome will use`
- FROM: `### Requirement: `vault disconnect-chrome` takes the registration away`
- TO: `### Requirement: `vault chrome disconnect` takes the registration away`

## MODIFIED Requirements

### Requirement: `vault chrome connect` registers the host

`vault chrome connect` SHALL write the registration with the absolute path of the program, links followed, with the type `stdio` and with the origin of the extension as the only one. It SHALL write it into the folder where Chrome looks for the hosts of the user on macOS, and on Windows into the folder of the program's registrations and name it in `HKCU\Software\Google\Chrome\NativeMessagingHosts\com.pleand.vault`. With `--dir` the file SHALL go into that folder, and on Windows the registry SHALL name the file of that folder. A registration that is there SHALL be replaced.

#### Scenario: A registration

- **WHEN** a person runs `vault chrome connect --dir <a folder that is not there>` through a link to the program, twice
- **THEN** the folder holds `com.pleand.vault.json` with the name of the host, the path of the program behind the link, the type `stdio` and the one origin, and each run names that file and the program and ends with 0

#### Scenario: A registration of another program

- **WHEN** `vault chrome connect --dir <a folder>` is run where the folder holds a `com.pleand.vault.json` that names another program and another origin
- **THEN** the file names this program and the origin of the extension alone

#### Scenario: A folder on Windows

- **WHEN** `vault chrome connect` and then `vault chrome connect --dir <a folder>` are run on Windows
- **THEN** the value of the registry names `com.pleand.vault.json` of that folder

#### Scenario: Chrome starts the host

- **WHEN** a person runs `vault chrome connect` on macOS and on Windows, and the extension is opened in Chrome
- **THEN** the extension reads the file of the vault through the program that the registration names

### Requirement: `vault chrome connect` says which file Chrome will use

`vault chrome connect` SHALL print the file of the vault that a program without `VAULT_FILE` uses, because Chrome does not hand on the variables of a terminal, and SHALL warn when the terminal uses another file.

#### Scenario: A variable of the terminal

- **WHEN** a person runs `vault chrome connect` with `VAULT_FILE` set to `/tmp/other.json`, and in another run without it
- **THEN** both print the file of the configuration, and the first alone adds a line that starts with `주의:` and names `vault file use "/tmp/other.json"`

### Requirement: `vault chrome disconnect` takes the registration away

`vault chrome disconnect` SHALL delete the registration that `vault chrome connect` wrote, with the value of the registry on Windows, and end with 0 also when there is none. The file of the vault SHALL stay.

#### Scenario: Twice

- **WHEN** a person runs `vault chrome disconnect --dir <the folder of a registration>` twice
- **THEN** the first deletes the file, both say `Chrome 연결을 해제했습니다: <the path>` and end with 0, and V stays

#### Scenario: The registry

- **WHEN** a person runs `vault chrome connect` and then `vault chrome disconnect` on Windows
- **THEN** the registry has no key `HKCU\Software\Google\Chrome\NativeMessagingHosts\com.pleand.vault`, and the file of the registration is gone
