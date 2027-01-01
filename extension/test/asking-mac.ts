import assert from "node:assert/strict";
import {
  createCipheriv,
  createHash,
  createPrivateKey,
  diffieHellman,
  hkdfSync,
  randomBytes,
  randomUUID,
} from "node:crypto";

import {
  descriptionOf,
  sealsOfAskingDevices,
} from "chrome-vault/src/account-keys";
import { keyOfTheQuestionsOf } from "chrome-vault/src/asking-device-keys";
import { base64UrlOf } from "chrome-vault/src/base64url";
import type { Bytes } from "chrome-vault/src/crypto";
import { newKeyPairs, publicKeysOf } from "chrome-vault/src/device-keys";
import type { StoredKeyPair } from "chrome-vault/src/device-keys";
import {
  minutesOfAKey,
  minutesOfAnAskedKey,
} from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import { onlyOneOf } from "chrome-vault/test/connected-macs";
import type { ApprovalOfTheFake } from "chrome-vault/test/fake-approvals";
import type { AskingDeviceOfTheFake } from "chrome-vault/test/fake-asking-devices";
import { bytesAskedAs } from "chrome-vault/test/fake-server";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";
import type { SettingsToSet } from "chrome-vault/test/fake-settings-of-the-keys";
import { openedByNode } from "chrome-vault/test/opened-by-node";
import {
  bytesOfAPoint,
  publicKeyAt,
} from "chrome-vault/test/wrapping-opened-by-node";
import { plain } from "code-checks/values/kind";

const nameOfAQuestion = "pleand-vault/approval/question/v1";
const nameOfAnAnswer = "pleand-vault/approval/answer/v1";
const versionOfALayout = Buffer.from([1]);

const textOf = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64url");

export interface PlaceOfAQuestion {
  person: string;
  device: string;
}

export interface SecretsOfAMac {
  keyOfTheQuestions: Bytes;
  reader: StoredKeyPair;
}

export interface PlaceOfAnAnswer extends SecretsOfAMac {
  approval: string;
  question: string;
}

export function sealedUnderTheQuestions(
  keyOfTheQuestions: Bytes,
  boundTo: string,
  plaintext: string,
) {
  const vector = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyOfTheQuestions, vector);
  cipher.setAAD(Buffer.from(boundTo));
  return textOf(
    Buffer.concat([
      versionOfALayout,
      vector,
      cipher.update(plaintext),
      cipher.final(),
      cipher.getAuthTag(),
    ]),
  );
}

export const questionSealedByNode = (
  keyOfTheQuestions: Bytes,
  { person, device }: PlaceOfAQuestion,
  plaintext: string,
) =>
  sealedUnderTheQuestions(
    keyOfTheQuestions,
    [nameOfAQuestion, person, device].join("\n"),
    plaintext,
  );

export function openedByTheMac(
  sealed: string,
  { keyOfTheQuestions, reader }: SecretsOfAMac,
  name: string,
) {
  const bytes = bytesAskedAs(sealed);
  const key = hkdfSync(
    "sha256",
    diffieHellman({
      privateKey: createPrivateKey({
        key: Buffer.from(reader.privateKey, "base64url"),
        format: "der",
        type: "pkcs8",
      }),
      publicKey: publicKeyAt(bytes.slice(1, 1 + bytesOfAPoint)),
    }),
    keyOfTheQuestions,
    name,
    32,
  );
  return new TextDecoder().decode(
    openedByNode(
      new Uint8Array(key),
      new Uint8Array(
        Buffer.concat([bytes.slice(0, 1), bytes.slice(1 + bytesOfAPoint)]),
      ),
      new Uint8Array(0),
    ),
  );
}

export function answerOpenedByNode(
  answer: string,
  { approval, question, ...secrets }: PlaceOfAnAnswer,
) {
  const digest = createHash("sha256")
    .update(bytesAskedAs(question))
    .digest("base64url");
  return openedByTheMac(
    answer,
    secrets,
    [nameOfAnAnswer, approval, digest].join("\n"),
  );
}

export const questionOf = (
  keys: { name: string; environment: string | null }[],
  now: Date,
) => ({
  nonce: textOf(randomBytes(16)),
  askedAt: now.toISOString(),
  program: "claude",
  takesOpensFor: true as const,
  keyMinutes: minutesOfAKey.of(480),
  askedMinutes: minutesOfAnAskedKey.of(15),
  keys,
});

export const questionOfALogin = (page: string, now: Date) => ({
  nonce: textOf(randomBytes(16)),
  askedAt: now.toISOString(),
  kind: "login",
  page,
  minutes: 15,
});

export const keyAsked = (name: string, environment: string | null = null) => ({
  name,
  environment,
});

interface ConnectedMac {
  fake: ServerOfTheTests;
  address: string;
  row: AskingDeviceOfTheFake;
  reader: StoredKeyPair;
  keyOfTheQuestions: Bytes;
}

export class AskingMac {
  private readonly mac: ConnectedMac;

  constructor(mac: ConnectedMac) {
    this.mac = mac;
  }

  get id() {
    return this.mac.row.id;
  }

  get row() {
    return this.mac.row;
  }

  get keyOfTheQuestions() {
    return this.mac.keyOfTheQuestions;
  }

  now() {
    return new Date(plain(this.mac.fake.now()));
  }

  person() {
    return this.mac.fake.personOf(this.mac.address);
  }

  personSets(settings: SettingsToSet) {
    this.mac.fake.settingsOfTheKeys.set(this.person().id, settings);
  }

  sealed(question: unknown) {
    return this.sealedText(JSON.stringify(question));
  }

  sealedText(plaintext: string) {
    return questionSealedByNode(
      this.keyOfTheQuestions,
      { person: this.person().id, device: this.id },
      plaintext,
    );
  }

  asks(question: string) {
    const approval = {
      id: randomUUID(),
      askingDevice: this.id,
      question,
      askedAt: this.now(),
      state: "waits",
      answer: null,
    } satisfies ApprovalOfTheFake;
    this.person().approvals.push(approval);
    return this.person().approvals.at(-1) ?? approval;
  }

  asksFor(...names: (string | ReturnType<typeof keyAsked>)[]) {
    return this.asksWith({}, ...names);
  }

  asksWith(
    given: Partial<Record<keyof ReturnType<typeof questionOf>, unknown>>,
    ...names: (string | ReturnType<typeof keyAsked>)[]
  ) {
    return this.asks(
      this.sealed({
        ...questionOf(
          names.map((name) =>
            typeof name === "string" ? keyAsked(name) : name,
          ),
          this.now(),
        ),
        ...given,
      }),
    );
  }

  asksForALogin(page: string, given: Record<string, unknown> = {}) {
    return this.asks(
      this.sealed({ ...questionOfALogin(page, this.now()), ...given }),
    );
  }

  placeOf({ id, question }: ApprovalOfTheFake) {
    return {
      approval: id,
      question,
      ...this.secrets(),
    } satisfies PlaceOfAnAnswer;
  }

  textGivenTo(approval: ApprovalOfTheFake) {
    assert.ok(approval.answer !== null, "the approval has no answer");
    return answerOpenedByNode(approval.answer, this.placeOf(approval));
  }

  opened(approval: ApprovalOfTheFake) {
    return z
      .record(z.string(), z.array(z.record(z.string(), z.unknown())))
      .parse(JSON.parse(this.textGivenTo(approval)));
  }

  loginGivenTo(approval: ApprovalOfTheFake) {
    return z
      .strictObject({ login: z.record(z.string(), z.unknown()) })
      .parse(JSON.parse(this.textGivenTo(approval))).login;
  }

  keysGivenTo(approval: ApprovalOfTheFake) {
    return onlyOneOf(Object.values(this.opened(approval)));
  }

  secrets() {
    return {
      keyOfTheQuestions: this.keyOfTheQuestions,
      reader: this.mac.reader,
    } satisfies SecretsOfAMac;
  }

  end() {
    this.mac.row.endedAt ??= this.now();
  }
}

export interface AccountOfAMac {
  fake: ServerOfTheTests;
  address: string;
  keyOfTheAccount: Bytes;
}

export async function askingMacOf(
  { fake, address, keyOfTheAccount }: AccountOfAMac,
  name: string,
  changed: Partial<AskingDeviceOfTheFake> = {},
) {
  const pairs = await newKeyPairs();
  const keys = publicKeysOf(pairs);
  const row = {
    id: randomUUID(),
    encryptionPublicKey: base64UrlOf(keys.encryption),
    signaturePublicKey: base64UrlOf(keys.signature),
    description: base64UrlOf(
      await descriptionOf(keyOfTheAccount, keys.signature, name),
    ),
    seal: base64UrlOf(await sealsOfAskingDevices.sealOf(keyOfTheAccount, keys)),
    addedBy: randomUUID(),
    addedAt: new Date(plain(fake.now())),
    endedAt: null,
    ...changed,
  } satisfies AskingDeviceOfTheFake;
  fake.personOf(address).askingDevices.push(row);
  return new AskingMac({
    fake,
    address,
    row,
    reader: pairs.encryption,
    keyOfTheQuestions: await keyOfTheQuestionsOf(keyOfTheAccount, keys),
  });
}
