import { answeredTo, readAs } from "chrome-vault/src/server";
import type { Server, SigningDevice } from "chrome-vault/src/server";
import { answerWithTheSettings } from "chrome-vault/src/settings-of-the-keys";

export async function askForTheSettingsOfTheKeys(
  server: Server,
  device: SigningDevice,
) {
  return readAs(
    await answeredTo(server, device, {
      method: "GET",
      path: "/api/key-confirmation",
    }),
    { form: answerWithTheSettings, taken: [200], refused: [401] },
  );
}
