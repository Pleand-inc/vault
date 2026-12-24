import { wrappingUnder } from "chrome-vault/src/account-keys";
import { messages } from "chrome-vault/src/account-words";
import { ClockOfADevice } from "chrome-vault/src/clock-of-a-device";
import { connectedDeviceOf, markAsEnded } from "chrome-vault/src/connection";
import type {
  OpenVault,
  StorageOfAConnection,
} from "chrome-vault/src/connection";
import { b64ToBytes, bytesToB64 } from "chrome-vault/src/crypto";
import type { Bytes } from "chrome-vault/src/crypto";
import {
  keepAsLeft,
  keepAsNotLeft,
  leftPasskeysOf,
} from "chrome-vault/src/left-passkeys";
import {
  keysOf,
  leaveAPasskeyWrapping,
  takeAPasskeyWrappingAway,
} from "chrome-vault/src/server";
import type {
  Answer,
  AnswerNotTaken,
  Server,
  SigningDevice,
} from "chrome-vault/src/server";
import type { PasskeySlot } from "chrome-vault/src/vault";

export interface DeviceOfAnAccount {
  server: Server;
  storage: StorageOfAConnection;
  keyOfTheFile: () => Promise<Bytes | null>;
}

export interface PasskeyToLeave extends Pick<
  PasskeySlot,
  "credential" | "rpId" | "accountSalt"
> {
  output: Bytes | undefined;
}

export interface PasskeyToTakeAway extends Pick<PasskeySlot, "credential"> {
  beforeTheDelete: () => Promise<void>;
}

type ConnectedDevice = NonNullable<
  Awaited<ReturnType<typeof connectedDeviceOf>>
>;

interface Connected extends ConnectedDevice {
  holder: OpenVault;
}

class VaultIsLocked extends Error {}

const lockOf = (vault: string) =>
  `chrome-vault/passkeys-of-the-account/${vault}` as const;

const notTakenAway = (answer: AnswerNotTaken) =>
  new Error(answer.kind === "away" ? messages.away : messages.fault);

export const passkeysOfNoAccount = {
  leave: async () => undefined,
  takeAway: async () => null,
} satisfies Pick<PasskeysOfTheAccount, "leave" | "takeAway">;

export class PasskeysOfTheAccount {
  private readonly device: DeviceOfAnAccount;
  private readonly clock: ClockOfADevice;

  constructor(device: DeviceOfAnAccount) {
    this.device = device;
    this.clock = new ClockOfADevice(device.server);
  }

  async leave(vault: string, passkey: PasskeyToLeave) {
    try {
      await this.inTurn(vault, (by) => this.left(by, passkey));
    } catch (error) {
      if (!(error instanceof VaultIsLocked)) throw error;
    }
  }

  takeAway(vault: string, passkey: PasskeyToTakeAway) {
    return this.inTurn(vault, async (by) => {
      const { credential } = passkey;
      const keys = await this.asked(by, (device) =>
        keysOf(this.device.server, device),
      );
      if (keys.kind === "not-recognized") return "connection-ended";
      if (keys.kind !== "taken") throw notTakenAway(keys);
      const wrapping = keys.body.keys.find(
        (each) =>
          each.kind === "passkey" &&
          each.credential !== undefined &&
          bytesToB64(each.credential) === credential,
      );
      if (wrapping !== undefined) {
        await passkey.beforeTheDelete();
        const answer = await this.asked(by, (device) =>
          takeAPasskeyWrappingAway(this.device.server, device, wrapping.id),
        );
        if (answer.kind === "not-recognized") return "connection-ended";
        if (answer.kind !== "taken") throw notTakenAway(answer);
      }
      await keepAsNotLeft(by.holder, {
        device: by.signing.device,
        credential,
      });
      return "taken-away";
    });
  }

  private async left(
    by: Connected,
    { credential, rpId, accountSalt, output }: PasskeyToLeave,
  ) {
    if (output === undefined) return;
    if ((await leftPasskeysOf(by.holder)).includes(credential)) return;
    const wrapping = await wrappingUnder(
      {
        kind: "passkey",
        keyOfThePerson: output,
        salt: b64ToBytes(accountSalt),
      },
      by.keyOfTheAccount,
    );
    const answer = await this.asked(by, (device) =>
      leaveAPasskeyWrapping(this.device.server, device, {
        credential: b64ToBytes(credential),
        rpId,
        wrapping,
      }),
    );
    if (answer.kind === "taken")
      await keepAsLeft(by.holder, { device: by.signing.device, credential });
  }

  private inTurn<Result>(
    vault: string,
    act: (by: Connected) => Promise<Result>,
  ) {
    return navigator.locks.request(lockOf(vault), async () => {
      const holder = {
        kind: "open",
        keyOfTheFile: await this.openedKey(),
        vault,
        storage: this.device.storage,
        hasAServer: true,
      } satisfies OpenVault;
      const connected = await connectedDeviceOf(holder);
      return connected === null ? null : act({ holder, ...connected });
    });
  }

  private async openedKey() {
    const keyOfTheFile = await this.device.keyOfTheFile();
    if (keyOfTheFile === null) throw new VaultIsLocked();
    return keyOfTheFile;
  }

  private async asked<Got extends Answer>(
    by: Connected,
    request: (device: SigningDevice) => Promise<Got>,
  ) {
    const answer = await this.clock.asked(by.signing, async (device) => {
      await this.openedKey();
      return request(device);
    });
    if (answer.kind === "not-recognized")
      await markAsEnded(by.holder, by.signing.device);
    return answer;
  }
}
