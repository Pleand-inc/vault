# Design

## Context

`vault-key` seals a key that a program adds to a key of the computer and opens it through a helper beside it, `vault-key-presence`. It asks the helper with an act as its one argument and a JSON object on its standard input, and reads a JSON object and a status (`vault-key/src/enclave.rs`, `vault-key/src/asking_keys.rs`). For an added key it uses two acts: `make-asking-keys`, which makes a key that agrees and a key that signs, and `open`, which opens what `vault-key` sealed to the public half of the first (`vault-key/src/added_keys.rs`). The helper of the repository is a Swift program that keeps the keys in the Secure Enclave of a Mac.

`vault-key` builds in a Linux. In a Linux under WSL it finds no helper, and an add ends there.

The TPM of a computer with Windows keeps a key that a program uses and cannot read. The key storage provider `Microsoft Platform Crypto Provider` reaches it through the functions `NCrypt*` of Windows. A Linux under WSL starts a program of Windows as it starts one of its own, with its standard input and output.

What was tried on one computer with Windows 11 and a firmware TPM 2.0 of AMD, on 2026-12-27, each from a session over ssh with nobody acting at the desktop:

- The classes of .NET made a P-256 key in the provider and failed to agree with it. They made an RSA 2048 key in about two seconds and opened with it.
- The functions `NCrypt*` themselves, declared for PowerShell with `Add-Type`, made a P-256 key that agrees (about 100 ms), agreed with a software key on the value that the software derives (about 35 ms), signed a hash that the software verified, and refused to export the private half.
- A program of Windows started from the Linux under WSL did the same, and its start took about 190 ms.

## Goals / Non-Goals

Goals:

- A program adds a key and uses it in a Linux under WSL with no person, as on a Mac.
- The private half of the key that opens the added keys is in the TPM and leaves it in no form.
- `vault-key` and the file of the added keys are the same on both systems.
- Nothing is installed on Windows beside one script, and no administrator is asked.

Non-Goals:

- The keys that ask for the presence of a person, with Windows Hello or a PIN.
- `vault-key` as a program of Windows.
- A release, an update, and the removal of an install.
- A defence against a program that runs as the person.

## Answers to the questions of the design levels

### Architecture

- **Who owns each piece of data and each rule.** `vault-key` owns the file of the added keys and the sealing, as on a Mac. The helper owns the two keys and the rule of the locked screen. The provider of Windows owns the files of the keys, in the profile of the person.
- **Dependencies.** `vault-key` starts the program named `vault-key-presence` beside itself. In a Linux under WSL that program is three lines of `sh` that start Windows PowerShell with the helper script. The helper depends on Windows PowerShell 5.1 and on `ncrypt.dll`, `bcrypt.dll` and `wtsapi32.dll`, which each Windows 11 has.
- **What is compatible.** The requests and the answers are those of the Mac helper, field for field, so no version of `vault-key` tells the two apart. A file of the added keys opens on the computer whose TPM made its key, and on no other.
- **Partial failure.** `make-asking-keys` makes the first key and then the second. When the second fails, the first stays in the store of the provider under a name that nothing holds, and the act ends with 1.
- **A silent repair.** None.

### Code

- **Responsibilities.** The script has a function for each step: the state of the screen, the making of a key, the agreement, the derivation of the key of a ciphertext, AES-GCM, and the choice of the act. The steps take the provider as an argument, so that the tests give them the software key store.
- **External values.** The request is parsed as JSON, and each field is decoded from base64 before it is used. The name of a key is matched against the form of the names that the helper gives before the provider is asked for it.
- **The combined path.** The tests of the script run each act against the software key store of Windows, where the same functions `NCrypt*` answer. `vault-key` with the helper and a TPM runs by hand, because no runner of the CI has a TPM.

### Content

The helper writes one line in English to its standard error, as the Mac helper does, in ASCII: Windows PowerShell writes other letters in the code page of the computer, which `vault-key` reads as broken text. The install script speaks Korean, as `scripts/install.sh` does.

## Decisions

### The helper is a PowerShell script

Windows PowerShell 5.1 is on each Windows 11, so the helper needs no build, no toolchain on Windows and no file of a release. The repository holds PowerShell already, in its install scripts. The functions of Windows are declared in the form that `Add-Type` takes, and the steps are PowerShell.

Set aside:

- A Rust helper. The functions `NCrypt*` are unsafe in the crate `windows`, and the Rust check of the repository refuses unsafe code. The one crate found that hides them behind safe functions for exactly these two keys was a release candidate of December 2026, and it would be trusted with what two keys agree on.
- The classes of .NET alone. They cannot agree with a key of the provider.
- An RSA key of the TPM that wraps a software P-256 key. It works with the classes of .NET alone, and the private half of the P-256 key would be in the memory of the helper at each opening.

### The keys are the two P-256 keys of the Mac helper

The helper makes a key of `ECDH_P256` and a key of `ECDSA_P256` in the provider. `vault-key` then seals and opens exactly as on a Mac, and one sealing stays the only one that is reviewed and tested.

### What two keys agree on is taken as it is, and the rest is done by the helper

`NCryptDeriveKey` with `TRUNCATE` gives what the keys agree on, in the byte order of Windows, which the helper reverses. The helper derives the key of the ciphertext with HMAC-SHA-256 as HKDF does for one block of output, and opens with AES-256-GCM of `bcrypt.dll`. The .NET of Windows PowerShell 5.1 has neither HKDF nor AES-GCM. What the keys agree on and the derived key are in the memory of the helper for the time of one opening and are cleared after it; the Mac helper holds them in the same way.

### A key has a random name, and the helper uses no other

The provider keeps a key under a name. The helper names a key `vault-key-encryption-` or `vault-key-signature-` with 32 random hexadecimal digits and answers the name as the handle. A fixed name would let a second making replace the key under which values are sealed. The helper refuses a handle that is not of this form, so that it is no way to use another key of the person, and it opens with a key of `encryption` alone and signs with a key of `signature` alone, so that each key has the one use that the Mac helper gives it.

### A request that is not of the form ends with 2

The Mac helper ends with 2 for a request that does not decode. This helper reads each field of a request before it asks the provider for a key, and ends with 2 for a request that is no JSON object, lacks a field or holds a field that is no base64.

### The helper checks the screen, because the TPM does not

A key of the Secure Enclave with the access of the asking keys does not open while the Mac is locked, and `vault-key` tells a person so. A key of the provider that asks nothing opens at any time, also before anyone signed in. The decision that no work with a key goes on behind a locked screen holds for both systems, so the helper reads the state of the session with `WTSQuerySessionInformationW` and ends with 5 unless Windows says that the session is not locked.

The session is the one of the helper, where the person works. A helper that was started from a service, as under ssh, runs in session 0, which has no screen; it reads the session at the screen of the computer, and only when that session is of the user that the helper runs as: the open screen of another account of the computer opens no key of this one. A session that no screen shows, as one that was left by a switch of the user, counts as not open.

The helper finds its act first, reads the screen second, and reads its input and asks the provider last. A misuse therefore ends with 2 behind a locked screen too, and every act of the list ends with 5 there, `make` and `agree` among them.

The check is a rule of the helper. A program of the person that calls the provider itself is not held back by it. The design of the added keys accepts the same program on a Mac.

### `make` and `agree` end with 1

The keys that ask for the presence of a person need Windows Hello or a PIN of the key, and a prompt that a person at another computer does not see. That is a unit of its own. Until then a `vault-key` under WSL that is asked to connect the computer gets a failure of the helper, with its reason.

### The install puts the programs into folders of the person

`vault-key` and the three-line program go into `~/.local/bin`, and the helper into the folder of local application data on Windows, where a Linux under WSL writes without an administrator. The three-line program names PowerShell and the helper by their full paths, in single quotes, so that neither the `PATH` nor a space in a name changes what starts.

The Mac install puts its programs into folders of the administrator, so that a program of the person cannot replace them. This install does not: a program of the person can replace the helper. Such a program can also call the provider itself.

The script stops at the first step that fails, with the status of that step, and asks for no administrator. A build that fails installs nothing, also when an earlier build left a program. A copy that fails after another one succeeded leaves what was copied; the script is run again after the cause is taken away.

### The tests use the software key store

The runner of the CI for Windows has no TPM: its platform provider fails each making of a key. `Microsoft Software Key Storage Provider` answers the same functions, so the tests run each act against it and delete the keys that they made. The same tests take the name of another provider, and were run with the platform provider on the computer with the TPM.

The parts that the software store cannot show wrong by itself each have an independent answer: the agreement is compared with the classes of .NET, the derivation with test case 1 of RFC 5869, and AES-GCM with a test case of its specification.

## What is accepted

- A program of the same user can call the provider with the name of the key, which the file of the added keys holds, and can replace the helper script.
- A file of the added keys that is deleted leaves its two keys in the store of the provider. Nothing lists them: `certutil -key` and `NCryptEnumKeys` named no key of the user on the computer that was tried. Their files are under `Microsoft\Crypto\PCPKSP` of the local application data, under 1 KB each.
- The signing key is made and nothing uses it, as on a Mac.
- Each add and each run of an added key starts Windows PowerShell once, which compiles the declarations each time: about half a second.
- A person who works on the computer from another one, with its screen locked, adds no key and starts no run of an added key. A person who works through Remote Desktop has a session of their own, and its state is the one that is read.
- The messages of `vault-key` name a Mac on this system too.
- The user of the session at the screen is compared by name, without the domain. Two accounts of one name in two domains on one computer count as one person.
- `make` and `agree` end with 5 behind a locked screen, and with 1 before an open one.
- `scripts/install-in-wsl.sh` has no test on a real Linux under WSL in the CI. Its tests run it with stand-ins for `cmd.exe`, `wslpath`, `cargo` and PowerShell.
- A TPM that was cleared, or another computer, does not open the file of the added keys. `vault-key` then says that the key does not open and to add it again.

## How an attack meets this

- Whoever copies the disk, a backup or the file of the added keys gets sealed values and the wrapped file of the key, which loads on the TPM that made it alone.
- Whoever runs a program as the person can use each added key, through `vault-key` or through the provider. Before this unit a session on such a computer kept its keys in files or in its environment, which that program reads with no call at all.
- Whoever sits at the computer with its screen locked gets no key from the helper, and can still start a program as the person only after signing in.

## Risks / Trade-offs

- One TPM was tried, a firmware TPM of AMD. A study of 78 versions of TPM 2.0 found P-256 agreement in all but one. A computer whose TPM does not agree fails at the first add, with the answer of Windows in the message.
- A change of Windows PowerShell or of the layout that `WTSQuerySessionInformationW` answers would break the helper. The tests run on the runner of the CI at each push.
- No scenario locks a real screen. The rule is tested with the three states that the function can answer.

## Migration Plan

Nothing moves by itself. A Linux under WSL has no `vault-key` until the script is run, and no file of the added keys until the first add. Taking this unit back leaves the installed files and the keys of the provider where they are.

## Scenario review

One run searched the 10 requirements of the delta spec with their 25 scenarios. It returned 52 clauses, 29 of them not shown or shown in part, and 7 behaviors that every scenario of their requirement passed. Outside its form it named two pairs of scenarios that asked for two statuses behind a locked screen.

Ended: 2026-12-27T07:53:21Z

Cut:

- none

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The provider of the TPM; one key that agrees and one that signs; one line of JSON with its fields in base64; the end with 0 | | "The answer", "The use of each key", "The keys of a computer with a TPM" |
| 32 random digits, which a counter passes | The requirement asks for a name that no earlier making gave; the design says that the digits are random | "A second making" |
| The fields of `open` and of `sign` in base64, the fields `opened` and `signature`, the hash, the end with 0 | | "A text that was sealed to the key", "A signature that the public key verifies" |
| No answer for a ciphertext that does not open | | "A ciphertext that does not open" |
| The name of a key for `sign`; a helper that checks no name passes when the provider lacks the key | | "A key of another program", where the provider holds the key, and "A key that the computer does not have" |
| The helper signs with its first key | "opens what was sealed to the first and signs with the second" of the proposal; the requirement now gives each key its one act | "The key of the other act" |
| What `make` and `agree` say | | "The two acts" |
| A start with no act; the usage for `close` and `OPEN`; a request of `sign` that is no JSON | | "An act that is not named", "A request that is not of the form" |
| A request that lacks a field or holds one that is no base64 ends with 1, or goes on | "with the requests and the answers of the Mac helper" of the proposal; the requirement now names both | "A request that is not of the form" |
| The state is read before the act; no key is used | | "Before the input and the provider" |
| In session 0 the open screen of another account opens the key | "The helper uses no key unless the screen of the person is open" of the proposal; the requirement now asks for the same user | "The session of the person" |
| A session that no screen shows and that is not locked opens the key | The same sentence; the requirement now asks that a screen shows the session | "A screen that is not open" |
| Two statuses behind a locked screen for `make`, `agree` and a misuse | The requirement now gives the order | "A screen that is not open", "A misuse behind a locked screen" |
| The name of the folder and of the file of the copied helper | | "The files of an install" |
| The script runs `sudo` for a folder that it may not write | "It asks for no password of an administrator." of the proposal; the requirement now forbids it | "A folder that the person may not write" |
| The tests end with 0 after none of them ran | "The job that tests on Windows runs the tests of the helper" of the proposal; the requirement now asks that each test of the file ran | "Tests that do not hold" |
| The tests delete each key that they made | | "The keys of the tests" |

Asked:

- A build that fails while an earlier build left a program: nothing written answered it. The design decides that the script ends with the status of the build and installs nothing, with the scenario "A build that fails". No team member was asked: the team asks to be asked the decisions that split a structure, and this is the detail of one script.

Dropped:

- "inside the provider" of the agreement: the words were taken out of the requirement. That the private half does not leave the provider is shown by "The private half".
- "The tests SHALL use the provider `Microsoft Software Key Storage Provider` unless another one is named": "The step" shows that the job names none, and the runner has no TPM, so the tests hold there with the software provider alone.
- "with no person" and the other schemes and the locked screen of "A program adds a key and uses it in a Linux under WSL": the scenario now names a session over ssh with nobody acting at the computer and a second scheme. The rest is what `keys-that-a-program-adds` states and shows for `vault-key`, which this unit does not change, and what the requirement on the screen shows for the helper.

Not searched: the scenarios and the sentences that this review added.
