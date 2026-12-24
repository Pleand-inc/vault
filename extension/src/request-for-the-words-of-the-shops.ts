import { z } from "chrome-vault/src/schemas";
import { answeredTo, readAs } from "chrome-vault/src/server";
import type { Server, SigningDevice } from "chrome-vault/src/server";
import { wordsOfTheShops } from "chrome-vault/src/words-of-the-shops";

const answerWithTheWords = z.object({ words: wordsOfTheShops });

export async function askForTheWordsOfTheShops(
  server: Server,
  device: SigningDevice,
) {
  return readAs(
    await answeredTo(server, device, {
      method: "GET",
      path: "/api/words-of-the-shops",
    }),
    { form: answerWithTheWords, taken: [200], refused: [401] },
  );
}
