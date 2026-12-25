import { openedLayout } from "chrome-vault/src/account-keys";
import type { AskingDeviceOfAPerson } from "chrome-vault/src/asking-device-keys";
import { bytesOfBase64Url } from "chrome-vault/src/base64url";
import type { Bytes } from "chrome-vault/src/crypto";
import {
  minutesOfAKey,
  minutesOfAnAskedKey,
} from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";

const nameOfAQuestion = "pleand-vault/approval/question/v1";
const bytesOfANonce = 16;

const keyAsked = z.object({
  name: z.string(),
  environment: z.string().nullable(),
});

const question = z.object({
  nonce: z
    .string()
    .refine((text) => bytesOfBase64Url(text)?.length === bytesOfANonce),
  askedAt: z.iso.datetime({ offset: true }),
  program: z.string(),
  keyMinutes: z.unknown().refine(minutesOfAKey.is),
  askedMinutes: z.unknown().refine(minutesOfAnAskedKey.is),
  keys: z.array(keyAsked).min(1),
});

export type KeyAsked = z.infer<typeof keyAsked>;

export type QuestionOfAnApproval = z.infer<typeof question>;

function questionIn(plaintext: Bytes) {
  try {
    return (
      question.safeParse(JSON.parse(new TextDecoder().decode(plaintext)))
        .data ?? null
    );
  } catch {
    return null;
  }
}

export async function openedQuestion(
  keyOfTheQuestions: Bytes,
  { person, device }: AskingDeviceOfAPerson,
  bytes: Bytes,
) {
  const plaintext = await openedLayout(
    await globalThis.crypto.subtle.importKey(
      "raw",
      keyOfTheQuestions,
      "AES-GCM",
      false,
      ["decrypt"],
    ),
    bytes,
    new TextEncoder().encode([nameOfAQuestion, person, device].join("\n")),
  );
  return plaintext === null ? null : questionIn(plaintext);
}
