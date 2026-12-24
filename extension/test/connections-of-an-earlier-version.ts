import assert from "node:assert/strict";
import { createCipheriv, randomBytes } from "node:crypto";

import { connectionOf } from "chrome-vault/src/connection";
import type { Connection, OpenVault } from "chrome-vault/src/connection";

type ConnectionOfTheEarlierVersion = Omit<Connection, "server">;

export const statesOfAConnection = {
  waits: { kind: "waits", connectedBefore: false },
  connected: { kind: "connected", person: "person-1", device: "device-1" },
  ended: { kind: "ended" },
} satisfies {
  [Kind in Connection["state"]["kind"]]: Extract<
    Connection["state"],
    { kind: Kind }
  >;
};

export const nameOfTheConnectionByNode = ({ vault }: OpenVault) =>
  `account-connection/${vault}` as const;

export function sealAConnectionByNode(
  holder: OpenVault,
  held: ConnectionOfTheEarlierVersion,
) {
  const vector = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", holder.keyOfTheFile, vector);
  cipher.setAAD(
    Buffer.from(`chrome-vault/account-connection/v1/${holder.vault}`),
  );
  const sealed = Buffer.concat([
    cipher.update(JSON.stringify(held), "utf8"),
    cipher.final(),
    cipher.getAuthTag(),
  ]);
  return holder.storage.set({
    [nameOfTheConnectionByNode(holder)]: {
      box: { iv: vector.toString("base64"), ct: sealed.toString("base64") },
    },
  });
}

export async function takeTheServerOutOfTheConnection(
  holder: OpenVault,
  state?: Connection["state"],
) {
  const held = await connectionOf(holder);
  assert.ok(held);
  const { server: _, ...kept } = held;
  const earlier = { ...kept, state: state ?? held.state };
  await sealAConnectionByNode(holder, earlier);
  return earlier;
}
