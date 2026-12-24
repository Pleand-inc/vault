import type { StorageOfAConnection } from "chrome-vault/src/connection";
import {
  secondSince1970,
  wholeSecondSince1970,
} from "chrome-vault/src/kinds-of-numbers";
import type {
  SecondSince1970,
  WholeSecondSince1970,
} from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import { secondsOf } from "chrome-vault/src/server";
import type { Answer, Server, SigningDevice } from "chrome-vault/src/server";
import { plain } from "code-checks/values/kind";

const secondsThatAClockMayBeOff = 60;

const secondsThatTheServerTakesASignatureAhead = 5 * 60;

const notRecognized = { kind: "not-recognized" } as const;

const storedSecond = z
  .unknown()
  .refine(wholeSecondSince1970.is)
  .catch(wholeSecondSince1970.of(0));

const nameOfTheLastSecondOf = (device: string) =>
  `last-second-signed/${device}` as const;

const timeOfARefusedDevice = (answer: Answer) =>
  answer.kind === "refused" && answer.status === 401
    ? { time: answer.time }
    : null;

export type DeviceWithAClock = Omit<SigningDevice, "signedAt">;

export type SessionOfTheBrowser = Pick<StorageOfAConnection, "get" | "set">;

export class ClockOfADevice {
  private readonly server: Server;
  private secondsAhead = 0;

  constructor(server: Server) {
    this.server = server;
  }

  asked<Got extends Answer>(
    device: DeviceWithAClock,
    request: (device: SigningDevice) => Promise<Got>,
  ) {
    return this.askedAt(async () => this.now(), device, request);
  }

  protected now() {
    return secondSince1970.of(
      plain(secondsOf(this.server)) + this.secondsAhead,
    );
  }

  protected async askedAt<Got extends Answer>(
    timeToSignAt: () => Promise<SecondSince1970>,
    device: DeviceWithAClock,
    request: (device: SigningDevice) => Promise<Got>,
  ) {
    const signedAt = await timeToSignAt();
    const first = await request({ ...device, signedAt });
    const refused = timeOfARefusedDevice(first);
    if (refused === null) return first;
    if (
      refused.time === null ||
      Math.abs(plain(refused.time) - plain(signedAt)) <=
        secondsThatAClockMayBeOff
    )
      return notRecognized;
    this.secondsAhead = plain(refused.time) - plain(secondsOf(this.server));
    const second = await request({ ...device, signedAt: await timeToSignAt() });
    return timeOfARefusedDevice(second) === null ? second : notRecognized;
  }
}

export class ClockThatKeepsItsOrder extends ClockOfADevice {
  private readonly session: SessionOfTheBrowser;

  constructor(server: Server, session: SessionOfTheBrowser) {
    super(server);
    this.session = session;
  }

  async askedInOrder<Got extends Answer>(
    device: DeviceWithAClock,
    request: (device: SigningDevice) => Promise<Got>,
  ) {
    const name = nameOfTheLastSecondOf(device.device);
    const before = storedSecond.parse((await this.session.get(name))[name]);
    return this.askedAt(
      async () => {
        const second = this.secondAfter(before);
        await this.session.set({ [name]: second });
        return second;
      },
      device,
      request,
    );
  }

  private secondAfter(before: WholeSecondSince1970) {
    const now = plain(this.now());
    const last = plain(before);
    return secondSince1970.of(
      last >= now + secondsThatTheServerTakesASignatureAhead
        ? now
        : Math.max(now, last + 1),
    );
  }
}
