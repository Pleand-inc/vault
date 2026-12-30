import { randomUUID } from "node:crypto";

import { writeTheExamplesOfTheExtension } from "chrome-vault/scripts/file-of-the-examples";
import type { ExamplesOfTheExtension } from "chrome-vault/scripts/file-of-the-examples";
import {
  derivedFrom,
  descriptionOf,
  keyOfANewAccount,
  newConnectionKey,
  newOneTimeKey,
  sealsOfAskingDevices,
  sealsOfDevices,
  wrappingOf,
} from "chrome-vault/src/account-keys";
import type { DerivedKey } from "chrome-vault/src/account-keys";
import { sealedAnswer } from "chrome-vault/src/answer-to-an-approval";
import { keyOfTheQuestionsOf } from "chrome-vault/src/asking-device-keys";
import { base64UrlOf } from "chrome-vault/src/base64url";
import { formatRecoveryKey } from "chrome-vault/src/crypto";
import type { Bytes } from "chrome-vault/src/crypto";
import {
  bytesStoredAs,
  newKeyPairs,
  publicKeysOf,
} from "chrome-vault/src/device-keys";
import type { KeyPairsOfADevice } from "chrome-vault/src/device-keys";
import {
  ciphertextOfADeletion,
  ciphertextOfAnEntry,
  keyOfTheEntries,
} from "chrome-vault/src/entry-ciphertext";
import {
  answerAboutKeys,
  keysNamedIn,
} from "chrome-vault/src/keys-for-an-approval";
import type { AnswerAboutKeys } from "chrome-vault/src/keys-for-an-approval";
import { moment, version } from "chrome-vault/src/kinds-of-numbers";
import {
  answerAboutALogin,
  loginsFittingIn,
} from "chrome-vault/src/logins-for-an-approval";
import type { AnswerAboutALogin } from "chrome-vault/src/logins-for-an-approval";
import { headersOfADevice, secondsOf } from "chrome-vault/src/server";
import type { Letter, Server } from "chrome-vault/src/server";
import { startingSettings } from "chrome-vault/src/settings-of-the-keys";
import type { Entry } from "chrome-vault/src/vault";
import {
  keyAsked,
  questionOf,
  questionOfALogin,
  questionSealedByNode,
} from "chrome-vault/test/asking-mac";

type ExampleOfAWrapping = ExamplesOfTheExtension["wrappings"][number];

type ExampleOfARequest = ExamplesOfTheExtension["requests"][number];

const server = {
  settings: {
    address: "https://vault.company.example",
    name: "보기 회사",
    passkeyDomain: "company.example",
  },
  fetch,
  now: () => moment.of(Date.now()),
} satisfies Server;

const page = "https://shop.example";

const entries = [
  {
    id: randomUUID(),
    title: "records",
    url: "https://api.example/v1",
    password: "example value of records",
    kind: "key",
    scheme: "x-api-key",
    environment: "production",
    level: "asked",
  },
  {
    id: randomUUID(),
    title: "store",
    url: "https://store.example",
    username: "example-user",
    password: "example value of store",
    kind: "key",
    scheme: "sigv4",
  },
  {
    id: randomUUID(),
    title: "본점",
    url: page,
    username: "admin@shop.example",
    password: "example password of 본점",
  },
] satisfies Entry[];

const keyOfTheAccount = keyOfANewAccount();

const derived = async (name: DerivedKey) =>
  base64UrlOf(await derivedFrom(keyOfTheAccount, name));

async function wrappingUnder(kind: ExampleOfAWrapping["kind"], key: Bytes) {
  const { salt, wrappedKey } = await wrappingOf(keyOfTheAccount, kind, key);
  return {
    kind,
    typed: formatRecoveryKey(key),
    salt: base64UrlOf(salt),
    wrappedKey: base64UrlOf(wrappedKey),
  };
}

async function sealedDevice(
  name: string,
  pairs: KeyPairsOfADevice,
  { sealOf }: Pick<typeof sealsOfDevices, "sealOf">,
) {
  const keys = publicKeysOf(pairs);
  return {
    name,
    encryptionPublicKey: pairs.encryption.publicKey,
    signaturePublicKey: pairs.signature.publicKey,
    description: base64UrlOf(
      await descriptionOf(keyOfTheAccount, keys.signature, name),
    ),
    seal: base64UrlOf(await sealOf(keyOfTheAccount, keys)),
  };
}

const signedBy =
  (keyPairs: KeyPairsOfADevice, person: string) =>
  async (
    method: ExampleOfARequest["method"],
    path: string,
    body: string | null,
  ) => {
    const headers = await headersOfADevice(
      server,
      {
        by: "device",
        person,
        device: randomUUID(),
        keyPairs,
        signedAt: secondsOf(server),
      },
      { method, path, text: body ?? undefined } satisfies Letter,
    );
    return {
      address: server.settings.address,
      method,
      path,
      body,
      time: headers["vault-time"],
      signature: headers["vault-signature"],
    };
  };

async function examplesOfTheEntries() {
  const key = await keyOfTheEntries(keyOfTheAccount);
  const first = version.of(1);
  const second = version.of(2);
  const held = await Promise.all(
    entries.map(async (entry) => {
      const { id, ...holds } = entry;
      return {
        id,
        version: first,
        deleted: false,
        ciphertext: base64UrlOf(await ciphertextOfAnEntry(key, entry, first)),
        holds: JSON.stringify(holds),
      };
    }),
  );
  const id = randomUUID();
  return [
    ...held,
    {
      id,
      version: second,
      deleted: true,
      ciphertext: base64UrlOf(await ciphertextOfADeletion(key, id, second)),
      holds: "{}",
    },
  ];
}

async function examplesOfTheApprovals(
  askingDevice: { person: string; id: string; encryptionPublicKey: string },
  keyOfTheQuestions: Bytes,
) {
  const exampleOf = async (
    question: ReturnType<typeof questionOf | typeof questionOfALogin>,
    contents: AnswerAboutKeys | AnswerAboutALogin,
  ) => {
    const approval = randomUUID();
    const asks = JSON.stringify(question);
    const sealed = questionSealedByNode(
      keyOfTheQuestions,
      { person: askingDevice.person, device: askingDevice.id },
      asks,
    );
    const answer = await sealedAnswer(
      { approval, question: bytesStoredAs(sealed) },
      {
        encryptionPublicKey: bytesStoredAs(askingDevice.encryptionPublicKey),
        keyOfTheQuestions,
      },
      contents,
    );
    return {
      approval,
      question: sealed,
      asks,
      answer: base64UrlOf(answer),
      gives: JSON.stringify(contents),
    };
  };
  const keysNamed = keysNamedIn(entries, () => startingSettings);
  const ofKeys = async (keys: ReturnType<typeof keyAsked>[]) => {
    const question = questionOf(keys, new Date());
    return exampleOf(question, answerAboutKeys(question, keysNamed));
  };
  const ofALogin = async (asked: string) =>
    exampleOf(
      questionOfALogin(asked, new Date()),
      answerAboutALogin(loginsFittingIn(entries)(asked), null),
    );
  return {
    keys: await ofKeys([keyAsked("records", "production"), keyAsked("store")]),
    keysNotGiven: await ofKeys([keyAsked("missing"), keyAsked("store")]),
    login: await ofALogin(page),
    noLogin: await ofALogin("https://other.example"),
  };
}

const person = randomUUID();
const pairsOfTheDevice = await newKeyPairs();
const signed = signedBy(pairsOfTheDevice, person);
const pairsOfTheMac = await newKeyPairs();
const keyOfTheQuestions = await keyOfTheQuestionsOf(
  keyOfTheAccount,
  publicKeysOf(pairsOfTheMac),
);
const askingDevice = {
  ...(await sealedDevice("작업실 맥", pairsOfTheMac, sealsOfAskingDevices)),
  person,
  id: randomUUID(),
  encryptionPrivateKey: pairsOfTheMac.encryption.privateKey,
  questionKey: base64UrlOf(keyOfTheQuestions),
};

const place = writeTheExamplesOfTheExtension({
  key: base64UrlOf(keyOfTheAccount),
  derivedKeys: {
    proof: await derived("proof"),
    seal: await derived("seal"),
    description: await derived("description"),
    entries: await derived("entries"),
    askingSeal: await derived("askingSeal"),
  },
  wrappings: [
    await wrappingUnder("recovery", newConnectionKey()),
    await wrappingUnder("admission", newOneTimeKey()),
  ],
  device: await sealedDevice("거실 노트북", pairsOfTheDevice, sealsOfDevices),
  requests: [
    await signed("GET", `/api/entries?id=${randomUUID()}`, null),
    await signed("PUT", `/api/approvals/${randomUUID()}`, '{"answer":null}'),
  ],
  entries: await examplesOfTheEntries(),
  askingDevice,
  approvals: await examplesOfTheApprovals(askingDevice, keyOfTheQuestions),
} satisfies ExamplesOfTheExtension);

console.log(`확장의 예시: ${place}`);
