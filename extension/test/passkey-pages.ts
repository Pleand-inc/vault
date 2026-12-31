import assert from "node:assert/strict";
import { createDecipheriv, hkdfSync } from "node:crypto";

import { base64UrlOf } from "chrome-vault/src/base64url";
import { bytesToB64, randomBytes } from "chrome-vault/src/crypto";
import type { Bytes } from "chrome-vault/src/crypto";
import type { HostRequest, HostResponse } from "chrome-vault/src/host";
import { countOfBytes } from "chrome-vault/src/kinds-of-numbers";
import { passkeyDomainOfThisDevice } from "chrome-vault/src/passkey-domain";
import {
  addAPasskey,
  drawANewRecoveryKey,
  drawAVaultWithAPasskey,
  openWithAPasskey,
  removeAPasskey,
  removeTheMasterPassword,
} from "chrome-vault/src/passkeys";
import type {
  PageOfAnOpenVault,
  PageThatAsksFirst,
} from "chrome-vault/src/passkeys";
import { PasskeysOfTheAccount } from "chrome-vault/src/passkeys-of-the-account";
import {
  getSessionDek,
  loadVault,
  lock,
  unlockSession,
  updateTheVaultOf,
} from "chrome-vault/src/store";
import {
  createVault,
  withPasskey,
  withoutTheMasterPassword,
} from "chrome-vault/src/vault";
import type { PasskeySlot, Vault } from "chrome-vault/src/vault";
import { DeviceOfTheTests } from "chrome-vault/test/account-pages";
import {
  CredentialOfTheTests,
  base64Of,
  bytesOf,
  domainOfTheTests,
} from "chrome-vault/test/authenticators";
import type { AuthenticatorOfTheTests } from "chrome-vault/test/authenticators";
import { serverOfTheTests } from "chrome-vault/test/fake-server";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";
import { storageArea } from "chrome-vault/test/fakes";
import {
  FurtherFilesOfTheHost,
  isAFurtherRequest,
} from "chrome-vault/test/further-files-of-the-host";
import { isARequestOfTheCommands } from "chrome-vault/test/mac-of-the-tests";
import type { Minutes } from "code-checks/values/time";

export const passwordOfTheTests = "correct horse battery";

export const keyDerivedByNode = (output: Bytes, salt: Bytes) =>
  new Uint8Array(
    hkdfSync("sha256", output, salt, "chrome-vault/passkey-kek/v1", 32),
  );

export function keyOfTheFileOpenedByNode(
  vault: string,
  slot: PasskeySlot,
  output: Bytes,
) {
  const sealed = Buffer.from(slot.wrapped.ct, "base64");
  const decipher = createDecipheriv(
    "aes-256-gcm",
    keyDerivedByNode(output, bytesOf(slot.salt)),
    Buffer.from(slot.wrapped.iv, "base64"),
  );
  decipher.setAAD(Buffer.from(`chrome-vault/v1/${vault}/dek/passkey`));
  decipher.setAuthTag(sealed.subarray(-16));
  return new Uint8Array(
    Buffer.concat([decipher.update(sealed.subarray(0, -16)), decipher.final()]),
  );
}

export function saltsAskedOf(
  asked: PublicKeyCredentialRequestOptions | undefined,
) {
  const saltsOfEach = asked?.extensions?.prf?.evalByCredential ?? {};
  return Object.fromEntries(
    Object.entries(saltsOfEach).map(([credential, { first, second }]) => [
      credential,
      [base64Of(first), base64Of(second)],
    ]),
  );
}

export const saltsIn = (slots: PasskeySlot[]) =>
  Object.fromEntries(
    slots.map((slot) => [
      base64UrlOf(bytesOf(slot.credential)),
      [slot.salt, slot.accountSalt],
    ]),
  );

export const slotsOf = (device: DeviceWithPasskeys) =>
  device.file.passkeys ?? [];

export function assertAnAskFor(
  asked: PublicKeyCredentialRequestOptions | undefined,
  slots: PasskeySlot[],
  rpId = domainOfTheTests,
) {
  assert.equal(asked?.rpId, rpId);
  assert.equal(asked?.userVerification, "required");
  assert.deepEqual(
    asked?.allowCredentials,
    slots.map((slot) => ({
      type: "public-key",
      id: bytesOf(slot.credential),
    })),
  );
  assert.deepEqual(saltsAskedOf(asked), saltsIn(slots));
}

const giveNoOutput = (device: DeviceWithPasskeys) => {
  device.authenticator.outputsAtTheAsk = "none";
};

const changeTheSlots = (device: DeviceWithPasskeys) =>
  device.put({
    ...device.file,
    passkeys: slotsOf(device).map((slot) => ({
      ...slot,
      wrapped: {
        ...slot.wrapped,
        ct: bytesToB64(randomBytes(countOfBytes.of(48))),
      },
    })),
  });

const takeTheSlotsOutMeanwhile = (device: DeviceWithPasskeys) => {
  device.authenticator.beforeTheAnswer = async () => {
    const { passkeys: _, ...rest } = device.file;
    device.put(rest);
  };
};

export const waysToOpenNoSlot = {
  "no output": giveNoOutput,
  "a changed slot": changeTheSlots,
  "a slot that was taken out meanwhile": takeTheSlotsOutMeanwhile,
};

const made = await createVault(passwordOfTheTests, [
  { id: "e1", title: "메일", password: "S3cret!pw" },
]);

export class DeviceWithPasskeys {
  readonly fake: ServerOfTheTests;
  readonly pages: DeviceOfTheTests;
  readonly authenticator: AuthenticatorOfTheTests;
  readonly local: DeviceOfTheTests["storage"];
  readonly session = storageArea();
  readonly further = new FurtherFilesOfTheHost();
  readonly messages = new Array<HostRequest>();
  readonly alarms = new Map<string, Minutes>();
  readonly dek = made.dek;
  readonly recoveryKey = made.recoveryKey;
  name = "사무실 PC";
  file: Vault = made.vault;
  revision = 1;
  refusesWrites = false;
  questions = 0;
  answerToTheQuestion: () => Promise<boolean> = async () => true;
  private locks = 0;
  private readonly account: PasskeysOfTheAccount;

  constructor(fake = serverOfTheTests()) {
    this.fake = fake;
    this.pages = new DeviceOfTheTests(fake);
    this.authenticator = this.pages.authenticator;
    this.local = this.pages.storage;
    this.account = new PasskeysOfTheAccount({
      way: this.pages.way(),
      storage: this.local,
      keyOfTheFile: getSessionDek,
    });
    this.pages.holder = {
      kind: "open",
      keyOfTheFile: this.dek,
      vault: this.file.id,
      storage: this.local,
    };
    Object.assign(globalThis, {
      chrome: {
        storage: { local: this.local, session: this.session },
        alarms: {
          create: async (name: string, at: { delayInMinutes: Minutes }) => {
            this.alarms.set(name, at.delayInMinutes);
          },
          clear: async (name: string) => this.alarms.delete(name),
        },
        runtime: {
          sendNativeMessage: async (_: string, message: HostRequest) =>
            isARequestOfTheCommands(message)
              ? this.answerOfTheMac(message)
              : this.answer(message),
        },
      },
    });
  }

  private nameOfTheRevision() {
    return `r${this.revision}` as const;
  }

  private answerOfTheMac(message: HostRequest) {
    return (
      this.pages.mac?.send(message) ??
      ({ ok: false, error: "unknown-type" } satisfies HostResponse)
    );
  }

  private answer(message: HostRequest) {
    this.messages.push(message);
    if (isAFurtherRequest(message)) return this.further.answer(message);
    const answered = { ok: true, revision: this.nameOfTheRevision() };
    if (message.type !== "write")
      return {
        ...answered,
        vault: structuredClone(this.file),
      } satisfies HostResponse;
    if (this.refusesWrites)
      return { ok: false, error: "io", message: "디스크가 가득 찼습니다" };
    if (message.baseRevision !== answered.revision)
      return { ...answered, ok: false, error: "conflict" };
    this.put(message.vault);
    return {
      ok: true,
      revision: this.nameOfTheRevision(),
    } satisfies HostResponse;
  }

  put(vault: Vault) {
    this.file = structuredClone(vault);
    this.revision += 1;
  }

  async hold(credential: CredentialOfTheTests, rpId = domainOfTheTests) {
    this.authenticator.credentials.push(credential);
    const slot = await credential.slotIn(this.file, this.dek, rpId);
    this.put(withPasskey(this.file, slot));
    return slot;
  }

  open() {
    return unlockSession(this.dek);
  }

  async lock() {
    this.locks += 1;
    await lock();
  }

  private page() {
    return {
      authenticator: this.authenticator.asksOfThePage,
      account: this.account,
      vault: async () => {
        const vault = await loadVault();
        assert.ok(vault);
        return vault;
      },
    };
  }

  openPage() {
    const locksBefore = this.locks;
    return {
      ...this.page(),
      isStillOpen: async () =>
        this.locks === locksBefore && (await getSessionDek()) !== null,
      change: updateTheVaultOf,
    } satisfies PageOfAnOpenVault;
  }

  private pageThatAsksFirst() {
    return {
      ...this.openPage(),
      confirm: () => {
        this.questions += 1;
        return this.answerToTheQuestion();
      },
    } satisfies PageThatAsksFirst;
  }

  async addForTheDomainOfTheConnection() {
    const rpId = await passkeyDomainOfThisDevice();
    assert.ok(rpId);
    return this.add(rpId);
  }

  async add(rpId = domainOfTheTests) {
    const addition = await addAPasskey({
      ...this.openPage(),
      rpId,
      keyOfTheFile: this.dek,
      nameOfTheDevice: async () => this.name,
    });
    if (!addition.isAdded) return addition;
    const { leaving, ...told } = addition;
    await leaving;
    return told;
  }

  remove(slot: PasskeySlot) {
    return removeAPasskey(this.pageThatAsksFirst(), slot.credential);
  }

  removeTheMasterPassword() {
    return removeTheMasterPassword(this.pageThatAsksFirst());
  }

  drawANewRecoveryKey() {
    return drawANewRecoveryKey(this.openPage());
  }

  drawAVault(rpId = domainOfTheTests) {
    return drawAVaultWithAPasskey({
      ...this.page(),
      rpId,
      nameOfTheDevice: async () => this.name,
    });
  }

  startToOpenByAPasskey() {
    return openWithAPasskey({ ...this.page(), unlock: unlockSession });
  }

  async openByAPasskey() {
    const opening = await this.startToOpenByAPasskey();
    if (!opening.isOpen) return opening;
    const { leaving, ...told } = opening;
    await leaving;
    return told;
  }

  isOpen() {
    return this.session.data.has("dek");
  }
}

export async function openDevice(fake?: ServerOfTheTests) {
  const device = new DeviceWithPasskeys(fake);
  await device.open();
  return device;
}

export async function openDeviceWithoutAPassword() {
  const device = await openDevice();
  const slot = await device.hold(new CredentialOfTheTests());
  device.put(withoutTheMasterPassword(device.file));
  return { device, slot };
}
