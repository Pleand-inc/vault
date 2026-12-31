import assert from "node:assert/strict";
import {
  createCipheriv,
  createDecipheriv,
  createHash,
  hkdfSync,
  randomBytes,
  randomUUID,
} from "node:crypto";

import { agreementsOf } from "chrome-vault/src/agreements";
import { base64UrlOf } from "chrome-vault/src/base64url";
import type { Box, Bytes } from "chrome-vault/src/crypto";
import { ConflictError, HostUnavailableError } from "chrome-vault/src/host";
import type { Version } from "chrome-vault/src/kinds-of-numbers";
import { match } from "chrome-vault/src/match";
import { z } from "chrome-vault/src/schemas";
import {
  STATE_OF_THE_MATCH,
  namesOfEachAgreementOf,
} from "chrome-vault/src/store";
import {
  createVault,
  readEntries,
  validateVault,
  writeEntries,
} from "chrome-vault/src/vault";
import type { Entry, Vault } from "chrome-vault/src/vault";
import {
  DeviceOfTheTests,
  addressOfTheTests,
  addressStep,
  codeGivenOn,
  codeStep,
  keyToKeep,
  linesOf,
  listOfDevices,
  stepOfTheConnectionKey,
  withTheMailedCode,
} from "chrome-vault/test/account-pages";
import { bytesAskedAs } from "chrome-vault/test/fake-server";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";
import { storageArea } from "chrome-vault/test/fakes";
import { plain } from "code-checks/values/kind";

interface VersionByNode {
  id: string;
  version: Version;
  deleted: boolean;
}

const vaults = [
  await createVault("correct horse battery"),
  await createVault("another horse battery"),
];

export const timeOfAnEarlierConnection = "2026-12-01T00:00:00.000Z";

let devicesMade = 0;

const bytesOfAVector = 12;
const bytesOfATag = 16;

export class HostRefusedTheWrite extends Error {}

export class MatchingDevice {
  readonly fake: ServerOfTheTests;
  readonly pages: DeviceOfTheTests;
  readonly session: ReturnType<typeof storageArea>;
  readonly dek: Bytes;
  vault: Vault | null;
  revision = randomUUID();
  writes = 0;
  isLocked = false;
  hostIsAway = false;
  refusesWrites = false;
  afterAWrite: () => void = () => undefined;

  constructor(fake: ServerOfTheTests) {
    const made = vaults[devicesMade % vaults.length];
    devicesMade += 1;
    assert.ok(made);
    this.fake = fake;
    this.dek = made.dek;
    this.vault = {
      ...made.vault,
      id: randomUUID(),
      connectedAt: timeOfAnEarlierConnection,
    };
    this.pages = new DeviceOfTheTests(fake);
    this.pages.holder = {
      kind: "open",
      keyOfTheFile: this.dek,
      vault: this.vault.id,
      storage: this.pages.storage,
    };
    this.pages.disk = {
      file: async () => {
        if (this.hostIsAway) throw new HostUnavailableError();
        return { vault: this.vault, revision: this.revision, location: "" };
      },
      write: async (vault, revision) => {
        if (this.refusesWrites) throw new HostRefusedTheWrite();
        if (revision !== this.revision) throw new ConflictError();
        this.vault = validateVault(vault);
        this.revision = randomUUID();
        this.writes += 1;
        this.afterAWrite();
      },
    };
    this.session = this.pages.session;
  }

  file() {
    assert.ok(this.vault);
    return this.vault;
  }

  async hold(entries: Entry[]) {
    this.vault = await writeEntries(this.file(), this.dek, entries);
    this.revision = randomUUID();
  }

  async entries() {
    return readEntries(this.file(), this.dek);
  }

  async add(...entries: Entry[]) {
    await this.hold([...(await this.entries()), ...entries]);
  }

  async takeOut(id: string) {
    await this.hold((await this.entries()).filter((each) => each.id !== id));
  }

  async change(id: string, changed: Partial<Entry>) {
    await this.hold(
      (await this.entries()).map((each) =>
        each.id === id ? { ...each, ...changed } : each,
      ),
    );
  }

  async entryOf(id: string) {
    const entry = (await this.entries()).find((each) => each.id === id);
    assert.ok(entry, `the file holds no entry ${id}`);
    return entry;
  }

  holder() {
    assert.ok(this.pages.holder.kind === "open");
    return this.pages.holder;
  }

  agreements() {
    return agreementsOf(this.holder());
  }

  outcome() {
    return this.session.data.get(STATE_OF_THE_MATCH);
  }

  restore(backup: Vault) {
    for (const name of namesOfEachAgreementOf(backup.id))
      this.pages.storage.data.delete(name);
    this.vault = backup;
    this.revision = randomUUID();
    this.pages.holder = { ...this.holder(), vault: backup.id };
  }

  match() {
    return match({
      way: this.pages.way(),
      local: this.pages.storage,
      session: this.session,
      keyOfTheFile: async () => (this.isLocked ? null : this.dek),
      ...this.pages.disk,
      nameOfTheDevice: async () => this.pages.name,
    });
  }

  async asksIn(run: () => Promise<unknown>) {
    const before = this.fake.asked.length;
    await run();
    return this.fake.asked.slice(before);
  }

  async asksOfTheEntries() {
    return (await this.asksIn(() => this.match())).filter(
      ({ path }) => !path.startsWith("/api/companies"),
    );
  }

  async matched() {
    return linesOf(await this.asksOfTheEntries());
  }
}

export async function firstDevice(
  fake: ServerOfTheTests,
  entries: Entry[] = [],
) {
  const device = new MatchingDevice(fake);
  await device.hold(entries);
  const { page, screen } = await codeGivenOn(device.pages);
  const shown = keyToKeep(screen);
  listOfDevices(await page.confirmKept(shown, true));
  return { device, key: shown.key };
}

export async function connectedBy(device: MatchingDevice, key: string) {
  const { page, screen } = await codeGivenOn(device.pages);
  return listOfDevices(
    await page.giveTheConnectionKey(stepOfTheConnectionKey(screen), key),
  );
}

export async function connectedAgain(device: MatchingDevice) {
  const page = device.pages.page();
  const code = codeStep(
    await page.askForACode(addressStep(await page.reconnect()), ""),
  );
  return listOfDevices(await withTheMailedCode(device.pages, page, code));
}

export async function furtherDevice(
  fake: ServerOfTheTests,
  key: string,
  entries: Entry[] = [],
) {
  const device = new MatchingDevice(fake);
  await device.hold(entries);
  await connectedBy(device, key);
  return device;
}

export async function twoDevices(
  fake: ServerOfTheTests,
  ofTheFirst: Entry[] = [],
  ofTheSecond: Entry[] = [],
) {
  const { device: one, key } = await firstDevice(fake, ofTheFirst);
  return {
    one,
    two: await furtherDevice(fake, key, ofTheSecond),
    key,
  };
}

export async function twoDevicesThatMatched(
  fake: ServerOfTheTests,
  entries: Entry[],
) {
  const devices = await twoDevices(fake, entries);
  await devices.one.match();
  await devices.two.match();
  return devices;
}

export const entryOf = (title: string, password: string) =>
  ({
    id: randomUUID(),
    title,
    url: "https://example.com",
    username: "name",
    password,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-02T00:00:00.000Z",
  }) satisfies Entry;

export const accountOf = (fake: ServerOfTheTests) =>
  fake.personOf(addressOfTheTests).entries;

export function keptOnTheAccount(fake: ServerOfTheTests, id: string) {
  const kept = accountOf(fake).get(id);
  assert.ok(kept, `the account holds no entry ${id}`);
  return kept;
}

export const identifiersOf = (entries: Entry[]) =>
  entries.map((each) => each.id).toSorted();

export const lasting = (fake: ServerOfTheTests) =>
  [...accountOf(fake)]
    .filter(([, kept]) => !kept.deleted)
    .map(([id]) => id)
    .toSorted();

export const putsIn = (lines: string[]) =>
  lines.filter((line) => line.startsWith("PUT /api/entries/"));

export const readsIn = (lines: string[]) =>
  lines.filter((line) => line.startsWith("GET /api/entries?"));

export const lineOfThePutOf = (id: string) => `PUT /api/entries/${id}` as const;

export const keyOfTheEntriesByNode = (keyOfTheAccount: Bytes) =>
  new Uint8Array(
    hkdfSync(
      "sha256",
      keyOfTheAccount,
      new Uint8Array(0),
      "pleand-vault/account/entries/v1",
      32,
    ),
  );

const boundByNode = (version: VersionByNode) =>
  Buffer.from(
    [
      "pleand-vault/entry/v1",
      version.id,
      String(plain(version.version)),
      version.deleted ? "1" : "0",
    ].join("\n"),
  );

export function openedByNode(
  keyOfTheAccount: Bytes,
  version: VersionByNode,
  ciphertext: Bytes,
) {
  const decipher = createDecipheriv(
    "aes-256-gcm",
    keyOfTheEntriesByNode(keyOfTheAccount),
    ciphertext.slice(1, 1 + bytesOfAVector),
  );
  decipher.setAAD(boundByNode(version));
  decipher.setAuthTag(ciphertext.slice(-bytesOfATag));
  return Buffer.concat([
    decipher.update(ciphertext.slice(1 + bytesOfAVector, -bytesOfATag)),
    decipher.final(),
  ]).toString("utf8");
}

export function sealedByNode(
  keyOfTheEntries: Bytes,
  version: VersionByNode,
  plaintext: string,
) {
  const vector = randomBytes(bytesOfAVector);
  const cipher = createCipheriv("aes-256-gcm", keyOfTheEntries, vector);
  cipher.setAAD(boundByNode(version));
  return new Uint8Array(
    Buffer.concat([
      Uint8Array.of(1),
      vector,
      cipher.update(plaintext, "utf8"),
      cipher.final(),
      cipher.getAuthTag(),
    ]),
  );
}

export function putOnTheAccount(
  fake: ServerOfTheTests,
  version: VersionByNode,
  ciphertext: Bytes,
) {
  accountOf(fake).set(version.id, {
    version: version.version,
    deleted: version.deleted,
    ciphertext: base64UrlOf(ciphertext),
    changedAt: new Date(plain(fake.now())),
  });
}

export function openedOnTheAccount(
  fake: ServerOfTheTests,
  keyOfTheAccount: Bytes,
  id: string,
) {
  const kept = keptOnTheAccount(fake, id);
  return openedByNode(
    keyOfTheAccount,
    { id, version: kept.version, deleted: kept.deleted },
    bytesAskedAs(kept.ciphertext),
  );
}

const sealedUnderTheKeyOfTheFile = z.object({
  box: z.object({ iv: z.string(), ct: z.string() }),
});

export const openedByNodeUnderTheKeyOfTheFile = (
  device: MatchingDevice,
  stored: unknown,
  boundTo: string = `chrome-vault/account-agreements/v1/${device.file().id}`,
) =>
  boxOpenedByNode(
    device.dek,
    sealedUnderTheKeyOfTheFile.parse(stored).box,
    boundTo,
  );

export function boxOpenedByNode(key: Bytes, box: Box, boundTo: string) {
  const sealed = Buffer.from(box.ct, "base64");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(box.iv, "base64"),
  );
  decipher.setAAD(Buffer.from(boundTo));
  decipher.setAuthTag(sealed.subarray(-bytesOfATag));
  return Buffer.concat([
    decipher.update(sealed.subarray(0, -bytesOfATag)),
    decipher.final(),
  ]).toString("utf8");
}

const namesOutsideTheContent = [
  "id",
  "createdAt",
  "updatedAt",
  "passwordToChangeSince",
  "passkeyToChangeSince",
  "movedTo",
];

const namesOfThePassword = [
  "password",
  "passwordBeingSet",
  "passwordKept",
  "passwordChangedAt",
  "changeFailure",
  "keyBeingMade",
];

const namesOutsideTheParts = ["keysAtTheIssuer", "keysSeen", "uses"];

function digestOfTheFieldsByNode(
  entry: Entry,
  isTaken: (name: string) => boolean,
) {
  const content = Object.fromEntries(
    Object.entries(entry)
      .filter(([name]) => !namesOutsideTheContent.includes(name))
      .filter(([name]) => isTaken(name))
      .toSorted(([one], [other]) => (one < other ? -1 : 1)),
  );
  return createHash("sha256")
    .update(JSON.stringify(content))
    .digest("base64url");
}

export const digestByNode = (entry: Entry) =>
  digestOfTheFieldsByNode(entry, () => true);

export const digestsByNode = (entry: Entry) => ({
  digest: digestByNode(entry),
  parts: {
    password: digestOfTheFieldsByNode(entry, (name) =>
      namesOfThePassword.includes(name),
    ),
    change: digestOfTheFieldsByNode(entry, (name) => name === "change"),
    others: digestOfTheFieldsByNode(
      entry,
      (name) =>
        name !== "change" &&
        !namesOutsideTheParts.includes(name) &&
        !namesOfThePassword.includes(name),
    ),
  },
});
