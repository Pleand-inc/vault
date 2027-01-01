import assert from "node:assert/strict";

import { Account } from "chrome-vault/src/account";
import type {
  AccountsOfThePage,
  CodeScreen,
  Holder,
  Screen,
  ServerScreen,
  World,
} from "chrome-vault/src/account";
import type { Wrapping } from "chrome-vault/src/account-keys";
import { commandsReachedBy } from "chrome-vault/src/commands-of-the-mac";
import { connectionOf } from "chrome-vault/src/connection";
import type { OpenVault } from "chrome-vault/src/connection";
import { randomBytes } from "chrome-vault/src/crypto";
import { bytesStoredAs } from "chrome-vault/src/device-keys";
import { HostUnavailableError } from "chrome-vault/src/host";
import { countOfBytes, moment } from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import type { WayToAServer } from "chrome-vault/src/server";
import type { SettingsOfTheServer } from "chrome-vault/src/server-settings";
import {
  VAULT_FORMAT,
  VAULT_VERSION,
  validateVault,
} from "chrome-vault/src/vault";
import type { Vault } from "chrome-vault/src/vault";
import { AuthenticatorOfTheTests } from "chrome-vault/test/authenticators";
import { bytesAskedAs, fitsTheLine } from "chrome-vault/test/fake-server";
import type {
  AskedOfTheFake,
  Plan,
  ServerOfTheTests,
  StatusOfTheTests,
} from "chrome-vault/test/fake-server";
import { storageArea } from "chrome-vault/test/fakes";
import type { MacOfTheTests } from "chrome-vault/test/mac-of-the-tests";
import { plain } from "code-checks/values/kind";

export const addressOfTheTests = "name@company.example";

export const emptyStepOfTheServer = {
  kind: "server",
  isForAConnection: false,
  typed: "",
} satisfies ServerScreen;

const lineOf = (request: Request) => {
  const url = new URL(request.url);
  return `${request.method} ${url.pathname}` as const;
};

export type FileOfADevice = Pick<World, "file" | "write">;

const fileWithoutAnEntry = (id: string) =>
  ({
    format: VAULT_FORMAT,
    version: VAULT_VERSION,
    id,
    createdAt: "2026-12-01T00:00:00.000Z",
    updatedAt: "2026-12-01T00:00:00.000Z",
    recovery: { kdf: "HKDF-SHA256", salt: "", wrapped: { iv: "", ct: "" } },
  }) satisfies Vault;

const noOtherAccount = {
  addressOfTheFile: async () => null,
  serverToStartWith: async () => null,
  isAtAnother: async () => false,
  keepAFileFor: async () => undefined,
} satisfies AccountsOfThePage;

export interface ServerOfAPage extends WayToAServer {
  settings: SettingsOfTheServer;
}

export class PageOfTheTests extends Account {
  private readonly settings: SettingsOfTheServer;

  constructor(world: World, settings: SettingsOfTheServer) {
    super(world);
    this.settings = settings;
  }

  findTheServer() {
    return this.takeTheServer(this.settings);
  }

  async atTheAddress() {
    const screen = await this.load();
    return addressStep(
      screen?.kind === "server" ? await this.findTheServer() : screen,
    );
  }
}

export class DeviceOfTheTests {
  readonly fake: ServerOfTheTests;
  readonly storage = storageArea();
  readonly session = storageArea();
  readonly asked = new Array<string>();
  readonly authenticator = new AuthenticatorOfTheTests();
  name = "PC";
  address = addressOfTheTests;
  addressOfTheServer: string;
  millisecondsAhead = 0;
  matchesStarted = 0;
  textOfTheLink = "";
  mac: MacOfTheTests | null = null;
  readonly commands = commandsReachedBy(async (message) => {
    if (this.mac === null) throw new HostUnavailableError();
    return this.mac.call(message);
  });
  holder: Holder;
  holderOfTheFirstFile: Holder | null = null;
  vaultOfTheFirstFile: () => Promise<Vault> = async () => {
    const { vault } = await this.disk.file();
    assert.ok(vault);
    return validateVault(vault);
  };
  disk: FileOfADevice = {
    file: async () => {
      const { holder } = this;
      return {
        vault: holder.kind === "open" ? fileWithoutAnEntry(holder.vault) : null,
        revision: null,
        location: "",
      };
    },
    write: async () => undefined,
  };
  beforeARequest: (request: Request) => Promise<void> = async () => undefined;
  afterARequest: (request: Request) => Promise<void> = async () => undefined;

  constructor(fake: ServerOfTheTests) {
    this.fake = fake;
    this.addressOfTheServer = fake.settings.address;
    this.holder = this.vault("vault-1");
  }

  vault(vault: string) {
    return {
      kind: "open",
      keyOfTheFile: randomBytes(countOfBytes.of(32)),
      vault,
      storage: this.storage,
    } satisfies OpenVault;
  }

  way() {
    return {
      fetch: async (...sent: Parameters<typeof fetch>) => {
        const request = new Request(...sent);
        this.asked.push(lineOf(request));
        await this.beforeARequest(request.clone());
        const answer = await this.fake.fetch(request.clone());
        await this.afterARequest(request);
        return answer;
      },
      now: () => moment.of(plain(this.fake.now()) + this.millisecondsAhead),
    } satisfies WayToAServer;
  }

  server() {
    return {
      ...this.way(),
      settings: { ...this.fake.settings, address: this.addressOfTheServer },
    } satisfies ServerOfAPage;
  }

  page({ settings, ...way }: ServerOfAPage = this.server()) {
    return new PageOfTheTests(
      {
        way,
        textOfTheLink: this.textOfTheLink,
        authenticator: this.authenticator.asksOfThePage,
        session: this.session,
        holder: async () => this.holder,
        nameOfTheDevice: async () => this.name,
        startAMatch: async () => {
          this.matchesStarted += 1;
        },
        file: () => this.disk.file(),
        write: (...written) => this.disk.write(...written),
        commands: this.commands,
        accounts: noOtherAccount,
        firstFile: {
          holder: async () => this.holderOfTheFirstFile ?? this.holder,
          vault: () => this.vaultOfTheFirstFile(),
        },
      },
      settings,
    );
  }

  sendTwiceAt(line: string) {
    this.beforeARequest = async (request) => {
      if (!fitsTheLine(line, lineOf(request))) return;
      this.beforeARequest = async () => undefined;
      await this.fake.fetch(request);
    };
  }

  holdAt(line: string) {
    const releases = new Array<() => void>();
    const arrivals = new Array<() => void>();
    const released = new Promise<undefined>((resolve) => {
      releases.push(() => resolve(undefined));
    });
    const arrived = new Promise<undefined>((resolve) => {
      arrivals.push(() => resolve(undefined));
    });
    this.beforeARequest = async (request) => {
      if (!fitsTheLine(line, lineOf(request))) return;
      this.beforeARequest = async () => undefined;
      for (const arrive of arrivals) arrive();
      await released;
    };
    return {
      arrived,
      release: () => {
        for (const release of releases) release();
      },
    };
  }

  async connection() {
    assert.equal(this.holder.kind, "open");
    assert.ok(this.holder.kind === "open");
    return connectionOf(this.holder);
  }

  async held() {
    const held = await this.connection();
    assert.ok(held);
    return held;
  }

  async keyOfTheAccount() {
    return bytesStoredAs((await this.held()).keyOfTheAccount);
  }

  textOfTheStorage() {
    return JSON.stringify([...this.storage.data.entries()]);
  }
}

export function addressStep(screen: Screen | null) {
  assert.equal(screen?.kind, "address");
  assert.ok(screen?.kind === "address");
  return screen;
}

export function codeStep(screen: Screen | null) {
  assert.equal(screen?.kind, "code");
  assert.ok(screen?.kind === "code");
  return screen;
}

export function stepOfTheConnectionKey(screen: Screen | null) {
  assert.equal(screen?.kind, "connection-key");
  assert.ok(screen?.kind === "connection-key");
  return screen;
}

export function keyToKeep(screen: Screen | null) {
  assert.equal(screen?.kind, "key-to-keep");
  assert.ok(screen?.kind === "key-to-keep");
  return screen;
}

export function oneTimeKey(screen: Screen | null) {
  assert.equal(screen?.kind, "one-time-key");
  assert.ok(screen?.kind === "one-time-key");
  return screen;
}

export function listOfDevices(screen: Screen | null) {
  assert.equal(screen?.kind, "devices");
  assert.ok(screen?.kind === "devices");
  return screen;
}

export function serverStep(screen: Screen | null) {
  assert.equal(screen?.kind, "server");
  assert.ok(screen?.kind === "server");
  return screen;
}

export async function atTheCode(
  page: PageOfTheTests,
  typed = addressOfTheTests,
) {
  return codeStep(await page.askForACode(await page.atTheAddress(), typed));
}

export const withTheMailedCode = (
  device: DeviceOfTheTests,
  page: Account,
  step: CodeScreen,
) => page.giveTheCode(step, device.fake.codeMailedTo(step.address) ?? "");

export async function codeGivenOn(device: DeviceOfTheTests) {
  const page = device.page();
  return {
    page,
    screen: await withTheMailedCode(
      device,
      page,
      await atTheCode(page, device.address),
    ),
  };
}

export async function firstDeviceOf(fake: ServerOfTheTests) {
  const device = new DeviceOfTheTests(fake);
  const { page, screen } = await codeGivenOn(device);
  return { device, page, shown: keyToKeep(screen) };
}

export async function keptFirstDeviceOf(fake: ServerOfTheTests) {
  const { device, page, shown } = await firstDeviceOf(fake);
  return {
    device,
    page,
    key: shown.key,
    list: listOfDevices(await page.confirmKept(shown, true)),
  };
}

export async function furtherDeviceOf(fake: ServerOfTheTests, key: string) {
  const device = new DeviceOfTheTests(fake);
  const { page, screen } = await codeGivenOn(device);
  return {
    device,
    page,
    list: listOfDevices(
      await page.giveTheConnectionKey(stepOfTheConnectionKey(screen), key),
    ),
  };
}

export const linesOf = (asked: AskedOfTheFake[]) =>
  asked.map((each) => `${each.method} ${each.path}` as const);

const addition = z.object({
  proof: z.string(),
  encryptionPublicKey: z.string(),
  signaturePublicKey: z.string(),
  description: z.string(),
  seal: z.string(),
});

const putWrapping = z.object({
  replaces: z.string().nullable(),
  salt: z.string(),
  wrappedKey: z.string(),
});

const putOneTimeWrapping = putWrapping.omit({ replaces: true }).strict();

export function bodyOf(asked: AskedOfTheFake | undefined) {
  assert.ok(asked);
  return asked.text;
}

export const additionIn = (asked: AskedOfTheFake | undefined) =>
  addition.parse(JSON.parse(bodyOf(asked)));

export const wrappingIn = (asked: AskedOfTheFake | undefined) =>
  putWrapping.parse(JSON.parse(bodyOf(asked)));

export function oneTimeWrappingIn(asked: AskedOfTheFake | undefined) {
  const { salt, wrappedKey } = putOneTimeWrapping.parse(
    JSON.parse(bodyOf(asked)),
  );
  return {
    salt: bytesAskedAs(salt),
    wrappedKey: bytesAskedAs(wrappedKey),
  } satisfies Wrapping;
}

export function endEachDeviceOn(fake: ServerOfTheTests, address: string) {
  for (const device of fake.personOf(address).devices)
    device.endedAt ??= new Date(plain(fake.now()));
}

export const lost = { kind: "lost", acting: false } satisfies Plan;

export const lostAfterActing = { kind: "lost", acting: true } satisfies Plan;

export const answeredWith = (status: StatusOfTheTests, body: unknown = {}) =>
  ({ kind: "answer", acting: false, status, body }) satisfies Plan;

export const answeredAfterActingWith = (status: StatusOfTheTests) =>
  ({ kind: "answer", acting: true, status, body: {} }) satisfies Plan;
