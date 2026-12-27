import { randomUUID } from "node:crypto";

import { bytesOfBase64Url } from "chrome-vault/src/base64url";
import { z } from "chrome-vault/src/schemas";
import type {
  DeviceOfTheFake,
  PersonOfTheFake,
  StatusOfTheTests,
} from "chrome-vault/test/fake-server";

export interface AskingDeviceOfTheFake {
  id: string;
  encryptionPublicKey: string;
  signaturePublicKey: string;
  description: string;
  seal: string;
  addedBy: string;
  addedAt: Date;
  endedAt: Date | null;
}

export interface AskedOfAskingDevices {
  person: PersonOfTheFake;
  device: DeviceOfTheFake;
  line: string;
  text: string;
}

interface WorldOfTheFake {
  people: Map<string, PersonOfTheFake>;
  now: () => Date;
}

const mostAskingDevices = 10;
const bytesOfAPublicKey = 65;
const bytesOfASeal = 32;

const publicKey = z
  .string()
  .refine((text) => bytesOfBase64Url(text)?.length === bytesOfAPublicKey);

const askingDeviceAsked = z.strictObject({
  encryptionPublicKey: publicKey,
  signaturePublicKey: publicKey,
  description: z
    .string()
    .refine((text) => (bytesOfBase64Url(text)?.length ?? 0) > 0),
  seal: z
    .string()
    .refine((text) => bytesOfBase64Url(text)?.length === bytesOfASeal),
});

type AskingDeviceAsked = z.infer<typeof askingDeviceAsked>;

const refusedWith = (status: StatusOfTheTests, reason: string) => ({
  status,
  body: { reason },
});

const hasAKeyOf =
  (asked: AskingDeviceAsked) =>
  (
    each: Pick<AskingDeviceAsked, "encryptionPublicKey" | "signaturePublicKey">,
  ) =>
    each.encryptionPublicKey === asked.encryptionPublicKey ||
    each.signaturePublicKey === asked.signaturePublicKey;

const holdsAKeyOf = (person: PersonOfTheFake, asked: AskingDeviceAsked) =>
  [...person.devices, ...person.askingDevices].some(hasAKeyOf(asked));

export function askingDevicesOfTheTests({ people, now }: WorldOfTheFake) {
  function added({ person, device, text }: AskedOfAskingDevices) {
    const read = askingDeviceAsked.safeParse(JSON.parse(text));
    if (!read.success) return refusedWith(400, "does-not-fit");
    if (holdsAKeyOf(person, read.data))
      return refusedWith(409, "keys-are-taken");
    const standing = person.askingDevices.filter(
      (each) => each.endedAt === null,
    );
    if (standing.length >= mostAskingDevices)
      return refusedWith(409, "another-state");
    if ([...people.values()].some((each) => holdsAKeyOf(each, read.data)))
      return refusedWith(409, "keys-are-taken");
    const id = randomUUID();
    person.askingDevices.push({
      id,
      ...read.data,
      addedBy: device.id,
      addedAt: now(),
      endedAt: null,
    });
    return { status: 201 as const, body: { device: id } };
  }

  function ended({ person }: AskedOfAskingDevices, id: string) {
    const found = person.askingDevices.find((each) => each.id === id);
    if (found === undefined) return refusedWith(404, "not-found");
    found.endedAt ??= now();
    return { status: 200 as const, body: null };
  }

  return {
    endThoseAddedBy(person: PersonOfTheFake, device: string) {
      for (const each of person.askingDevices)
        if (each.addedBy === device) each.endedAt ??= now();
    },
    told(asked: AskedOfAskingDevices) {
      if (asked.line === "GET /api/asking-devices")
        return {
          status: 200 as const,
          body: { devices: asked.person.askingDevices },
        };
      if (asked.line === "POST /api/asking-devices") return added(asked);
      const id = /^POST \/api\/asking-devices\/([^/]+)\/end$/u.exec(
        asked.line,
      )?.[1];
      return id === undefined ? null : ended(asked, id);
    },
  };
}
