import { base64UrlOf } from "chrome-vault/src/base64url";
import { digestOfBytes } from "chrome-vault/src/company-signatures";
import type { Bytes } from "chrome-vault/src/crypto";
import type { AnswerAboutKeys } from "chrome-vault/src/keys-for-an-approval";
import type { AnswerAboutALogin } from "chrome-vault/src/logins-for-an-approval";
import { sealedForAPublicKey } from "chrome-vault/src/wrapping-for-a-public-key";

const nameOfAnAnswer = "pleand-vault/approval/answer/v1";

export interface AnsweredQuestion {
  approval: string;
  question: Bytes;
}

export interface ReaderOfAnAnswer {
  encryptionPublicKey: Bytes;
  keyOfTheQuestions: Bytes;
}

export async function sealedAnswer(
  { approval, question }: AnsweredQuestion,
  { encryptionPublicKey, keyOfTheQuestions }: ReaderOfAnAnswer,
  contents: AnswerAboutKeys | AnswerAboutALogin,
) {
  const digest = base64UrlOf(await digestOfBytes(question));
  return sealedForAPublicKey(
    encryptionPublicKey,
    {
      saltUnder: () => keyOfTheQuestions,
      name: [nameOfAnAnswer, approval, digest].join("\n"),
      bound: new Uint8Array(0),
    },
    new TextEncoder().encode(JSON.stringify(contents)),
  );
}
