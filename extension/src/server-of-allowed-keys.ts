import { base64UrlOf, bytesOfTheServer } from "chrome-vault/src/base64url";
import type { CopyForAnAskingDevice } from "chrome-vault/src/copy-for-an-asking-device";
import { countOfUses, version } from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import {
  answeredTo,
  momentOfTheServer,
  readAs,
  refusalForAReason,
} from "chrome-vault/src/server";
import type { Server, SigningDevice } from "chrome-vault/src/server";

const identifier = z.uuid().lowercase();

const permissionOfTheServer = z.object({
  id: identifier,
  askingDevice: identifier,
  entry: identifier,
  version: z.unknown().refine(version.is),
});

const listedPermission = permissionOfTheServer.extend({
  description: bytesOfTheServer,
});

const permissionsOfTheServer = z.object({
  value: z.array(listedPermission),
});

const dayOfUses = z.object({
  entry: identifier,
  askingDevice: identifier,
  firstAt: momentOfTheServer,
  lastAt: momentOfTheServer,
  times: z.unknown().refine(countOfUses.is),
});

const daysOfUses = z.object({ value: z.array(dayOfUses) });

const answeredCopy = z.union([permissionOfTheServer, refusalForAReason]);

export type Permission = z.infer<typeof permissionOfTheServer>;

export type ListedPermission = z.infer<typeof listedPermission>;

export type DayOfUses = z.infer<typeof dayOfUses>;

const placeOfThePermission = (id: string) =>
  `/api/allowed-keys/${encodeURIComponent(id)}` as const;

export async function permissionsOf(server: Server, device: SigningDevice) {
  return readAs(
    await answeredTo(server, device, {
      method: "GET",
      path: "/api/allowed-keys",
    }),
    { form: permissionsOfTheServer, taken: [200], refused: [401, 404] },
  );
}

export async function usesOfTheAllowedKeys(
  server: Server,
  device: SigningDevice,
  timeZone: string,
) {
  return readAs(
    await answeredTo(server, device, {
      method: "GET",
      path: `/api/allowed-key-uses?timeZone=${encodeURIComponent(timeZone)}` as const,
    }),
    { form: daysOfUses, taken: [200], refused: [401, 404] },
  );
}

function answerToACopy(
  server: Server,
  device: SigningDevice,
  { permission, description, sealedKey }: CopyForAnAskingDevice,
) {
  const { id, askingDevice, entry, version: sealedAt } = permission;
  return answeredTo(server, device, {
    method: "PUT",
    path: placeOfThePermission(id),
    body: {
      askingDevice,
      entry,
      version: sealedAt,
      description: base64UrlOf(description),
      sealedKey: base64UrlOf(sealedKey),
    },
  });
}

export async function putAPermission(
  ...asked: Parameters<typeof answerToACopy>
) {
  return readAs(await answerToACopy(...asked), {
    form: z.unknown(),
    taken: [200, 201],
    refused: [401, 404, 409],
  });
}

export async function putThePermissionOfAnOffer(
  ...asked: Parameters<typeof answerToACopy>
) {
  return readAs(await answerToACopy(...asked), {
    form: answeredCopy,
    taken: [200, 201, 409],
    refused: [401, 404],
  });
}

export async function endAPermission(
  server: Server,
  device: SigningDevice,
  id: string,
) {
  return readAs(
    await answeredTo(server, device, {
      method: "DELETE",
      path: placeOfThePermission(id),
    }),
    { form: z.unknown(), taken: [204], refused: [401] },
  );
}
