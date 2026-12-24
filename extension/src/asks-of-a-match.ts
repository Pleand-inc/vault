import { ClockOfADevice } from "chrome-vault/src/clock-of-a-device";
import type { DeviceWithAClock } from "chrome-vault/src/clock-of-a-device";
import type { StorageOfAConnection } from "chrome-vault/src/connection";
import type { Bytes } from "chrome-vault/src/crypto";
import type {
  Answer,
  Server,
  SigningDevice,
  WayToAServer,
} from "chrome-vault/src/server";
import type { ServerOfAConnection } from "chrome-vault/src/server-settings";
import { Stopped } from "chrome-vault/src/stopped";

export interface AsksOfADevice {
  way: WayToAServer;
  session: Pick<StorageOfAConnection, "set">;
  keyOfTheFile: () => Promise<Bytes | null>;
}

interface ConnectedDevice {
  server: ServerOfAConnection;
  signing: DeviceWithAClock;
}

export class AsksOfAMatch {
  readonly server: Server;
  readonly signing: DeviceWithAClock;
  private readonly device: AsksOfADevice;
  private readonly clock: ClockOfADevice;

  constructor(device: AsksOfADevice, { server, signing }: ConnectedDevice) {
    this.device = device;
    this.server = { ...device.way, settings: server };
    this.signing = signing;
    this.clock = new ClockOfADevice(device.way);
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
