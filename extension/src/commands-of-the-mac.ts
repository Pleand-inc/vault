import { bytesOfAPublicKey } from "chrome-vault/src/account-keys";
import type { PublicKeysOfADevice } from "chrome-vault/src/account-keys";
import { bytesOfBase64Url } from "chrome-vault/src/base64url";
import type { Box } from "chrome-vault/src/crypto";
import { HostError, HostUnavailableError } from "chrome-vault/src/host";
import type { HostRequest, callHost } from "chrome-vault/src/host";

export interface ConnectionOfTheMac {
  server: string | null;
  person: string | null;
  device: string | null;
}

export interface OfferedConnection {
  server: string;
  person: string;
  device: string;
  questionKey: string;
}

export const isOfTheAccount = (
  held: ConnectionOfTheMac,
  { server, person }: Pick<OfferedConnection, "server" | "person">,
) => held.server === server && held.person === person;

function publicKeyIn(text: string | undefined) {
  const bytes = text === undefined ? null : bytesOfBase64Url(text);
  return bytes?.length === bytesOfAPublicKey ? bytes : null;
}

export function commandsReachedBy(call: typeof callHost) {
  const answerTo = async (message: HostRequest) => {
    try {
      return await call(message);
    } catch (error) {
      if (error instanceof HostUnavailableError) return null;
      if (error instanceof HostError) return null;
      throw error;
    }
  };

  return {
    async held() {
      const answer = await answerTo({ type: "asking-device-status" });
      if (answer?.installed !== true) return null;
      const { server = null, person = null, device = null } = answer;
      return { server, person, device } satisfies ConnectionOfTheMac;
    },
    async newKeys() {
      const answer = await answerTo({ type: "asking-device-keys" });
      const encryption = publicKeyIn(answer?.encryptionPublicKey);
      const signature = publicKeyIn(answer?.signaturePublicKey);
      return encryption === null || signature === null
        ? null
        : ({ encryption, signature } satisfies PublicKeysOfADevice);
    },
    async keeps(offered: OfferedConnection) {
      return (
        (await answerTo({ type: "asking-device-connect", ...offered })) !== null
      );
    },
    async follow(device: string, settings: Box) {
      await answerTo({ type: "asking-device-settings", device, settings });
    },
    async forget(device: string) {
      await answerTo({ type: "asking-device-forget", device });
    },
  };
}

export type CommandsOfTheMac = ReturnType<typeof commandsReachedBy>;
