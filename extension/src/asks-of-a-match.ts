import { ClockOfADevice } from "chrome-vault/src/clock-of-a-device";
import type { DeviceWithAClock } from "chrome-vault/src/clock-of-a-device";
import type { StorageOfAConnection } from "chrome-vault/src/connection";
import type { Bytes } from "chrome-vault/src/crypto";
import type { Answer, Server, SigningDevice } from "chrome-vault/src/server";
import { Stopped } from "chrome-vault/src/stopped";

export interface AsksOfADevice {
  server: Server;
  session: Pick<StorageOfAConnection, "set">;
  keyOfTheFile: () => Promise<Bytes | null>;
}

export class AsksOfAMatch {
  readonly server: Server;
  readonly signing: DeviceWithAClock;
  private readonly device: AsksOfADevice;
  private readonly clock: ClockOfADevice;

  constructor(device: AsksOfADevice, signing: DeviceWithAClock) {
    this.device = device;
    this.server = device.server;
    this.signing = signing;
    this.clock = new ClockOfADevice(device.server);
  }

  async open() {
    if ((await this.device.keyOfTheFile()) === null)
      throw new Stopped("locked");
  }

  async tell(items: Record<string, unknown>) {
    await this.open();
    await this.device.session.set(items);
  }

  async asked<Got extends Answer>(
    request: (device: SigningDevice) => Promise<Got>,
  ) {
    const answer = await this.clock.asked(this.signing, async (device) => {
      await this.open();
      return request(device);
    });
    if (answer.kind === "not-recognized") throw new Stopped("not-recognized");
    return answer;
  }
}
