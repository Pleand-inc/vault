import { bytesOfAPublicKey } from "chrome-vault/src/account-keys";
import type { PublicKeysOfADevice } from "chrome-vault/src/account-keys";
import { base64UrlOf, bytesOfTheServer } from "chrome-vault/src/base64url";
import type { Bytes } from "chrome-vault/src/crypto";
import { z } from "chrome-vault/src/schemas";
import {
  answeredTo,
  momentOfTheServer,
  readAs,
  refusalForAReason,
} from "chrome-vault/src/server";
import type { Server, SigningDevice } from "chrome-vault/src/server";

const identifier = z.uuid().lowercase();

const publicKey = bytesOfTheServer.refine(
  (bytes) => bytes.length === bytesOfAPublicKey,
);

const askingDeviceOfTheServer = z.object({
  id: identifier,
  encryptionPublicKey: publicKey,
  signaturePublicKey: publicKey,
  description: bytesOfTheServer,
  seal: bytesOfTheServer,
  addedBy: identifier,
  addedAt: momentOfTheServer,
  endedAt: momentOfTheServer.nullable(),
});

const askingDevicesOfTheServer = z.object({
  devices: z.array(askingDeviceOfTheServer),
});

const answeredAddition = z.union([
  z.object({ device: identifier }),
  refusalForAReason,
]);

export type AskingDeviceOfTheServer = z.infer<typeof askingDeviceOfTheServer>;

export interface NewAskingDevice {
  publicKeys: PublicKeysOfADevice;
  description: Bytes;
  seal: Bytes;
}

export async function askingDevicesOf(server: Server, device: SigningDevice) {
  return readAs(
    await answeredTo(server, device, {
      method: "GET",
      path: "/api/asking-devices",
    }),
    { form: askingDevicesOfTheServer, taken: [200], refused: [401, 404] },
  );
}

export async function addAnAskingDevice(
  server: Server,
  device: SigningDevice,
  added: NewAskingDevice,
) {
  return readAs(
    await answeredTo(server, device, {
      method: "POST",
      path: "/api/asking-devices",
      body: {
        encryptionPublicKey: base64UrlOf(added.publicKeys.encryption),
        signaturePublicKey: base64UrlOf(added.publicKeys.signature),
        description: base64UrlOf(added.description),
        seal: base64UrlOf(added.seal),
      },
    }),
    { form: answeredAddition, taken: [201, 409], refused: [401] },
  );
}

export async function endAnAskingDevice(
  server: Server,
  device: SigningDevice,
  ended: string,
) {
  return readAs(
    await answeredTo(server, device, {
      method: "POST",
      path: `/api/asking-devices/${encodeURIComponent(ended)}:end` as const,
    }),
    { form: z.unknown(), taken: [200], refused: [401, 404] },
  );
}
