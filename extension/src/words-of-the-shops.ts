import type { OpenVault } from "chrome-vault/src/connection";
import { z } from "chrome-vault/src/schemas";
import { keepASealedItem, sealedItemOf } from "chrome-vault/src/sealed-items";
import type { PlaceOfAnItem } from "chrome-vault/src/sealed-items";
import { answeredTo, readAs } from "chrome-vault/src/server";
import type { Server, SigningDevice } from "chrome-vault/src/server";

const mostWords = 1_000;
const mostCharactersOfAWord = 200;

function isAWord(text: string) {
  const { length } = Array.from(text);
  return length >= 1 && length <= mostCharactersOfAWord && text.trim() === text;
}

const wordsOfTheShops = z.array(z.string().refine(isAWord)).max(mostWords);

const answerWithTheWords = z.object({ words: wordsOfTheShops });

export type WordsOfTheShops = z.infer<typeof wordsOfTheShops>;

export const nameOfTheWordsOfTheShopsOf = (vault: string) =>
  `words-of-the-shops/${vault}` as const;

const placeOfTheWordsOf = (vault: string) =>
  ({
    name: nameOfTheWordsOfTheShopsOf(vault),
    boundTo: `chrome-vault/words-of-the-shops/v1/${vault}` as const,
  }) satisfies PlaceOfAnItem;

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

export const wordsOfTheShopsOn = (holder: OpenVault) =>
  sealedItemOf(holder, placeOfTheWordsOf(holder.vault), wordsOfTheShops);

export async function keepTheWordsOfTheShops(
  holder: OpenVault,
  words: WordsOfTheShops,
) {
  const text = JSON.stringify(words);
  if (JSON.stringify(await wordsOfTheShopsOn(holder)) !== text)
    await keepASealedItem(holder, placeOfTheWordsOf(holder.vault), text);
}

export const forgetTheWordsOfTheShops = (vault: string) =>
  chrome.storage.local.remove(nameOfTheWordsOfTheShopsOf(vault));
