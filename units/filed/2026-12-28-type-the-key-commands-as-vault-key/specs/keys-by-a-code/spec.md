## MODIFIED Requirements

### Requirement: A right code starts the process that holds the keys with the key of the vault on its standard input

After it took a code, `vault-key-code open` first writes the step of that code into the enrollment file. When the step cannot be written it starts nothing. Then it runs `vault-key part lock` and starts `vault-key hold`, each from the file `vault-key` in the code folder and through `sudo -n -H -u` with `#` and the id of the enrolled user, with the path of the enrolled vault file in `VAULT_FILE`. It writes the key of the vault to the standard input of `hold`, and to no argument and no variable of a program that it starts. It gives `hold` none of its own standard input, standard output and standard error. It ends with 0 when `hold` wrote that the keys are open, and `hold` goes on after it. When `hold` ends without writing so, `open` ends with 1 and gives what `hold` wrote to its standard error, and the code stays used.

#### Scenario: The keys are closed

- **WHEN** no process holds the keys, and `open` is run with a right code
- **THEN** the command ends with 0, `vault key state` of the enrolled user says that the keys are open, and a run of a key of the enrolled vault starts its command with no presence asked

#### Scenario: The keys are open

- **WHEN** a process holds the keys open since 400 minutes, with no `keyMinutes` in the settings file, and `open` is run with a right code
- **THEN** `vault-key part lock` was run before `hold` was started, and a run 470 minutes after the code asks for no presence

#### Scenario: `hold` does not open the keys

- **WHEN** the enrolled vault file was taken away, and `open` is run with a right code and then again with the same code
- **THEN** the first command ends with 1 and gives the message of `hold`, and the second says that the code was used

#### Scenario: The step cannot be written

- **WHEN** the enrollment file cannot be written, and `open` is run with a right code
- **THEN** the command ends with 1, and neither `vault-key part lock` nor `vault-key hold` was started

#### Scenario: A program named `vault-key` in another folder

- **WHEN** `open` is run with a right code, with another program named `vault-key` in the folder that is first in `PATH` and in the folder of `vault`
- **THEN** `lock` and `hold` were started from the file `vault-key` in the code folder, and neither of the other two was started

#### Scenario: What the started programs are given

- **WHEN** the enrolled user has the id 501, and `open` is run with a right code
- **THEN** `lock` and `hold` were each started by `sudo` with `-n`, `-H`, `-u` and `#501` and with the path of the enrolled vault file in `VAULT_FILE`, and no argument and no variable of `sudo`, of `vault-key part lock` or of `vault-key hold` holds the key of the vault, the secret or the code

#### Scenario: A program that reads what `open` writes

- **WHEN** a program starts `open` with a right code, with pipes as its standard output and its standard error, and reads both to their end
- **THEN** the program reaches the end of both when `open` ended, while `hold` goes on

### Requirement: `vault-key-code forget` takes the enrollment away

`vault-key-code forget` deletes the rule of `sudo` and then the enrollment file. It ends with 0 also when neither exists. It does not close keys that are open, and its message says so and names `vault key lock`.

#### Scenario: An enrolled Mac

- **WHEN** `vault-key-code forget` is run on an enrolled Mac, and `open` is run after it with a right code of the old secret
- **THEN** the first command ends with 0, neither the rule nor the enrollment file exists, and the second ends with 1 and names `vault otp enroll`

#### Scenario: No enrollment

- **WHEN** `vault-key-code forget` is run and neither the rule nor the enrollment file exists
- **THEN** the command ends with 0

#### Scenario: Keys that are open

- **WHEN** `open` opened the keys, and `vault-key-code forget` is run
- **THEN** `vault key state` of the enrolled user says that the keys are open, and the message of `forget` says that open keys stay open and names `vault key lock`

#### Scenario: The enrollment file cannot be deleted

- **WHEN** `vault-key-code forget` is run and the enrollment file cannot be deleted
- **THEN** the command ends with 1, and the rule does not exist
