import type { Bytes } from "chrome-vault/src/crypto";
import { ConflictError, HostUnavailableError } from "chrome-vault/src/host";
import { Stopped } from "chrome-vault/src/stopped";
import {
  InvalidVaultError,
  readEntries,
  writeEntries,
} from "chrome-vault/src/vault";
import type { Entry, VaultWithEntries } from "chrome-vault/src/vault";

export interface FileWithEntries {
  vault: VaultWithEntries | null;
  revision: string | null;
}

export interface DeviceWithAFile {
  keyOfTheFile: () => Promise<Bytes | null>;
  file: () => Promise<FileWithEntries>;
  write: (vault: VaultWithEntries, revision: string | null) => Promise<unknown>;
}

export interface OpenedFile {
  vault: VaultWithEntries;
  revision: string | null;
  entries: Entry[];
}

interface NextEntries {
  entries: Entry[];
  isChanged: boolean;
}

const attemptsToWriteTheFile = 3;

export async function openedFileOf(
  device: DeviceWithAFile,
  keyOfTheFile: Bytes,
) {
  try {
    const { vault, revision } = await device.file();
    if (vault === null) return null;
    return {
      vault,
      revision,
      entries: await readEntries(vault, keyOfTheFile),
    } satisfies OpenedFile;
  } catch (error) {
    if (error instanceof HostUnavailableError) return null;
    if (error instanceof InvalidVaultError) return null;
    throw error;
  }
}

export class FileOfAMatch {
  private readonly device: DeviceWithAFile;
  private readonly vault: string;
  private held: OpenedFile | null;

  constructor(
    device: DeviceWithAFile,
    vault: string,
    held: OpenedFile | null = null,
  ) {
    this.device = device;
    this.vault = vault;
    this.held = held;
  }

  async entries() {
    return (await this.current()).entries;
  }

  async change<Next extends NextEntries>(
    nextOf: (entries: Entry[]) => Promise<Next>,
  ) {
    for (let attempt = 1; attempt <= attemptsToWriteTheFile; attempt += 1) {
      const file = await this.current();
      const next = await nextOf(file.entries);
      if (!next.isChanged || (await this.put(file, next.entries))) return next;
    }
    throw new Stopped("file");
  }

  async keepTheTimeOfTheConnection(now: Date) {
    for (let attempt = 1; attempt <= attemptsToWriteTheFile; attempt += 1) {
      const file = await this.current();
      if (file.vault.connectedAt !== undefined) return;
      const time = now.toISOString();
      if (
        await this.write(file, {
          ...file.vault,
          connectedAt: time,
          updatedAt: time,
        })
      )
        return;
    }
    throw new Stopped("file");
  }

  private async keyOfTheFile() {
    const keyOfTheFile = await this.device.keyOfTheFile();
    if (keyOfTheFile === null) throw new Stopped("locked");
    return keyOfTheFile;
  }

  private async current() {
    this.held ??= await this.readAgain();
    return this.held;
  }

  private async readAgain() {
    const file = await openedFileOf(
      this.device,
      await this.keyOfTheFile(),
    ).catch(() => null);
    if (file?.vault.id !== this.vault) throw new Stopped("file");
    return file;
  }

  private async put(file: OpenedFile, entries: Entry[]) {
    return this.write(
      file,
      await writeEntries(file.vault, await this.keyOfTheFile(), entries),
    );
  }

  private async write(file: OpenedFile, next: VaultWithEntries) {
    this.held = null;
    try {
      await this.device.write(next, file.revision);
      return true;
    } catch (error) {
      if (error instanceof ConflictError) return false;
      throw new Stopped("file");
    }
  }
}
