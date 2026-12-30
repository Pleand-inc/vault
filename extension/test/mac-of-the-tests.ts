import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { setImmediate as nextTurn } from "node:timers/promises";

import { base64UrlOf } from "chrome-vault/src/base64url";
import { newKeyPairs } from "chrome-vault/src/device-keys";
import type { KeyPairsOfADevice } from "chrome-vault/src/device-keys";
import { HostError, HostUnavailableError } from "chrome-vault/src/host";
import type { HostRequest, HostResponse } from "chrome-vault/src/host";
import { unwrappedByNode } from "chrome-vault/test/wrapping-opened-by-node";

type Offered = Extract<HostRequest, { type: "asking-device-connect" }>;

type AnswerOfTheHost = HostResponse | "none" | "never";
type CopiesOfATest = 0 | 1 | 2 | 3;

interface HeldConnection extends Omit<Offered, "type" | "questionKey"> {
  keyPairs: KeyPairsOfADevice;
  keyOfTheQuestions: string;
}

const nameOfTheWrapping = "pleand-vault/approval/question-key/v1";
const longestWaitForACopy = 5000;
const turnsForAFurtherCopy = 50;

const refused = { ok: false, error: "bad-request" } satisfies HostResponse;

export const failureOfTheHost = {
  ok: false,
  error: "asking-device",
} satisfies HostResponse;

export class MacOfTheTests {
  readonly asked = new Array<HostRequest>();
  readonly answered = new Array<HostResponse>();
  private readonly planned = new Map<HostRequest["type"], AnswerOfTheHost>();
  held: HeldConnection | null = null;
  waiting: KeyPairsOfADevice | null = null;

  answersEach(type: HostRequest["type"], answer: AnswerOfTheHost) {
    this.planned.set(type, answer);
  }

  answersAsItIs() {
    this.planned.clear();
  }

  askedFor(type: HostRequest["type"]) {
    return this.asked.filter((each) => each.type === type);
  }

  copies() {
    return this.asked.flatMap((each) =>
      each.type === "asking-device-settings" ? [each] : [],
    );
  }

  async copiesOnceThereAre(count: CopiesOfATest) {
    const end = performance.now() + longestWaitForACopy;
    while (this.copies().length < count && performance.now() < end)
      await nextTurn();
    for (let turn = 0; turn < turnsForAFurtherCopy; turn += 1) await nextTurn();
    assert.equal(this.copies().length, count);
    return this.copies();
  }

  holdsTheConnectionOf(server: string, person: string) {
    const device = randomUUID();
    this.held = {
      server,
      person,
      device,
      keyPairs: {
        encryption: { publicKey: "", privateKey: "" },
        signature: { publicKey: "", privateKey: "" },
      },
      keyOfTheQuestions: "",
    };
    return device;
  }

  readonly send = async (message: HostRequest) => {
    this.asked.push(message);
    const answer = this.planned.get(message.type) ?? (await this.told(message));
    if (answer === "none") throw new Error("the host ended");
    if (answer === "never") return new Promise<HostResponse>(() => undefined);
    this.answered.push(answer);
    return answer;
  };

  readonly call = async (message: HostRequest) => {
    let answer: HostResponse;
    try {
      answer = await this.send(message);
    } catch {
      throw new HostUnavailableError();
    }
    if (!answer.ok) throw new HostError(answer.error ?? "unknown");
    return answer;
  };

  private async told(message: HostRequest) {
    if (message.type === "asking-device-status")
      return {
        ok: true,
        installed: true,
        server: this.held?.server ?? null,
        person: this.held?.person ?? null,
        device: this.held?.device ?? null,
      } satisfies HostResponse;
    if (message.type === "asking-device-keys") {
      this.waiting = await newKeyPairs();
      return {
        ok: true,
        encryptionPublicKey: this.waiting.encryption.publicKey,
        signaturePublicKey: this.waiting.signature.publicKey,
      } satisfies HostResponse;
    }
    if (message.type === "asking-device-connect") return this.keep(message);
    if (message.type === "asking-device-settings")
      return this.held?.device === message.device
        ? ({ ok: true } satisfies HostResponse)
        : refused;
    if (message.type === "asking-device-forget") {
      if (this.held?.device === message.device) this.held = null;
      return { ok: true } satisfies HostResponse;
    }
    return { ok: false, error: "unknown-type" } satisfies HostResponse;
  }

  private keep({ server, person, device, questionKey }: Offered) {
    const keyPairs = this.waiting;
    if (keyPairs === null) return refused;
    try {
      this.held = {
        server,
        person,
        device,
        keyPairs,
        keyOfTheQuestions: base64UrlOf(
          unwrappedByNode(
            questionKey,
            { name: nameOfTheWrapping, boundTo: [person, device] },
            keyPairs.encryption,
          ),
        ),
      };
    } catch {
      return refused;
    }
    this.waiting = null;
    return { ok: true } satisfies HostResponse;
  }
}
