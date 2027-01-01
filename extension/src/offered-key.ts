import { openedLayout } from "chrome-vault/src/account-keys";
import { cipherOfTheQuestions } from "chrome-vault/src/copy-for-an-asking-device";
import type { ReaderOfACopy } from "chrome-vault/src/copy-for-an-asking-device";
import type { Bytes } from "chrome-vault/src/crypto";
import {
  addressOfAKey,
  environmentOfAKey,
} from "chrome-vault/src/keys-for-an-approval";
import { z } from "chrome-vault/src/schemas";
import type { Offer } from "chrome-vault/src/server-of-offered-keys";
import {
  SCHEME_OF_A_VALUE,
  SCHEMES_OF_A_SERVICE,
} from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";

const nameOfAnOffer = "pleand-vault/offered-key/v1";
const nameOfAnOfferedKey = /^[a-z0-9-]{1,64}$/u;

const fieldsOfEachOffer = z.object({
  name: z.string().regex(nameOfAnOfferedKey),
  environment: z.string().regex(environmentOfAKey).nullable(),
  password: z.string().min(1),
});

const offeredKey = z.discriminatedUnion("scheme", [
  fieldsOfEachOffer.extend({
    scheme: z.enum(SCHEMES_OF_A_SERVICE),
    url: z.string().regex(addressOfAKey),
    username: z.string().nullable(),
  }),
  fieldsOfEachOffer.extend({
    scheme: z.literal(SCHEME_OF_A_VALUE),
    url: z.literal(""),
    username: z.null(),
  }),
]);

type OfferedKey = z.infer<typeof offeredKey>;

type ReaderOfAnOffer = Pick<ReaderOfACopy, "person" | "keyOfTheQuestions">;

function keyIn(plaintext: Bytes) {
  try {
    const read = offeredKey.safeParse(
      JSON.parse(new TextDecoder().decode(plaintext)),
    );
    return read.success ? read.data : null;
  } catch {
    return null;
  }
}

async function keyOffered(
  reader: ReaderOfAnOffer,
  { id, askingDevice, sealedKey }: Offer,
) {
  const plaintext = await openedLayout(
    await cipherOfTheQuestions(reader),
    sealedKey,
    new TextEncoder().encode(
      [nameOfAnOffer, reader.person, askingDevice, id].join("\n"),
    ),
  );
  return plaintext === null ? null : keyIn(plaintext);
}

function entryWith(
  { id, offeredAt }: Offer,
  { name, environment, username, ...key }: OfferedKey,
) {
  const time = offeredAt.toISOString();
  return {
    id,
    kind: "key",
    title: name,
    ...key,
    ...(environment === null ? {} : { environment }),
    ...(username === null ? {} : { username }),
    createdAt: time,
    updatedAt: time,
  } satisfies Entry;
}

export async function entryOfAnOffer(reader: ReaderOfAnOffer, offer: Offer) {
  const key = await keyOffered(reader, offer);
  return key === null ? null : entryWith(offer, key);
}

export const hasTheNameOf = (one: Entry, other: Entry) =>
  one.title === other.title && one.environment === other.environment;

export const isTheSameKeyAs = (one: Entry, other: Entry) =>
  hasTheNameOf(one, other) &&
  one.scheme === other.scheme &&
  (one.url ?? "") === (other.url ?? "") &&
  (one.username ?? "") === (other.username ?? "") &&
  one.password === other.password;
