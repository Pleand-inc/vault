# Proposal

## Why

The spec `connection-of-the-commands` says that the two keys of an asking device are used while the screen of the Mac is locked. A try on a Mac with Apple silicon showed the opposite: while the screen is locked, the Secure Enclave uses none of its keys and makes none, whatever the accessibility a key was made with.

A run on a connected Mac whose screen is locked therefore cannot sign a request. As built, it then says `승인을 청할 서버에 연결하지 못했습니다. 이 Mac의 인증으로 키를 엽니다.` and asks for Touch ID at a Mac at which nobody can give it. The person who reads that line is told a cause that is not the cause.

A Mac could ask while its screen is locked only with keys that live outside its Secure Enclave, in a file or in the memory of a process. A program that reads the file or that memory then takes the keys of the Mac away. That is not built: a Mac asks its devices while its screen is not locked, and a person who wants an agent to get approvals while they are away leaves the screen unlocked.

## What Changes

- The requirement on the keys of an asking device says what holds: they are used while a person is logged in and the screen is not locked.
- `vault-key-presence` tells the refusal of a locked Mac apart from its other failures, with a status of its own.
- A run on a connected Mac that needs a key of the connection while the screen is locked sends no request, asks for no presence, and ends with 1 and `키를 열지 못했습니다. 이 Mac의 화면이 잠겨 있어 다른 기기에 승인을 청하지 못합니다. 화면 잠금을 풀고 다시 실행하세요.` The Mac stays connected, and a run after the unlock asks as before.
- A run that waits for an approval when the screen locks ends in the same way. Its approval waits at the server until its end, or until the next run of the Mac withdraws it. An approval that a person gives after that opens nothing, and the next run asks again.
- A run that took its answer before the screen locked starts its command, and leaves its approval at the server.
- A run that needs no key of the connection after the lock, because the server does not answer it, asks at the Mac as before.
- The record file gets the word `screen-locked` for each run that ended for the lock.
- A run whose keys are open asks nobody, as before, also while the screen is locked.
- `docs/platform-facts.md` gets what the try showed.
- Not in this unit: a Mac that asks while its screen is locked.

## Capabilities

### Modified Capabilities

- `connection-of-the-commands`: when the two keys of an asking device are used, and what `vault-key-presence` answers while the screen is locked.
- `runs-that-ask-another-device`: what a run does on a Mac whose screen is locked, and the word of its line in the record file.

## Impact

- `vault-key-presence/main.swift`: one more failure and its status, for the acts `sign` and `open`.
- `vault-key`: the reading of that status, one more ending of a run, and one more word of the record file.
- `docs/platform-facts.md`, `docs/decisions.md` and the README of `vault-key` where it names the endings of a run.
- A person who connected the commands of a Mac meets the new line only where they met the line of an unreachable server before, on a Mac whose screen is locked. Nothing changes on a Mac whose screen is not locked, and nothing for a Mac whose commands are not connected.
