import { bytesOfTheServer } from "chrome-vault/src/base64url";
import { z } from "chrome-vault/src/schemas";
import { answeredTo, momentOfTheServer, readAs } from "chrome-vault/src/server";
import type { Server, SigningDevice } from "chrome-vault/src/server";

const identifier = z.uuid().lowercase();

const offerOfTheServer = z.object({
  id: identifier,
  askingDevice: identifier,
  offeredAt: momentOfTheServer,
  sealedKey: bytesOfTheServer,
});

const offersOfTheServer = z.object({ value: z.array(offerOfTheServer) });

export type Offer = z.infer<typeof offerOfTheServer>;

export async function offersOf(server: Server, device: SigningDevice) {
  return readAs(
    await answeredTo(server, device, {
      method: "GET",
      path: "/api/offered-keys",
    }),
    { form: offersOfTheServer, taken: [200], refused: [401, 404] },
  );
}

export async function endAnOffer(
  server: Server,
  device: SigningDevice,
  id: string,
) {
  return readAs(
    await answeredTo(server, device, {
      method: "DELETE",
      path: `/api/offered-keys/${encodeURIComponent(id)}` as const,
    }),
    { form: z.unknown(), taken: [204], refused: [401] },
  );
}
