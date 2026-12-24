import assert from "node:assert/strict";
import { test } from "node:test";

import type { DevicesScreen } from "chrome-vault/src/account";
import { wrappingUnder } from "chrome-vault/src/account-keys";
import {
  messages,
  questionOfTheEndOfTheLastDevice,
  questionOfTheEndOfTheLastDeviceWithAPasskey,
} from "chrome-vault/src/account-words";
import { base64UrlOf } from "chrome-vault/src/base64url";
import { randomBytes } from "chrome-vault/src/crypto";
import { countOfBytes } from "chrome-vault/src/kinds-of-numbers";
import {
  DeviceOfTheTests,
  additionIn,
  addressOfTheTests,
  addressStep,
  answeredWith,
  codeGivenOn,
  codeStep,
  firstDeviceOf,
  keptFirstDeviceOf,
  linesOf,
  listOfDevices,
  lost,
  stepOfTheConnectionKey,
  withTheMailedCode,
} from "chrome-vault/test/account-pages";
import {
  CredentialOfTheTests,
  base64Of,
  bytesOf,
  domainOfTheTests,
  failureOf,
} from "chrome-vault/test/authenticators";
import { bytesAskedAs, serverOfTheTests } from "chrome-vault/test/fake-server";
import type {
  ServerOfTheTests,
  WrappingOfTheFake,
} from "chrome-vault/test/fake-server";

const reading = "GET /api/keys";
const typed = "ABCD";

const additions = (fake: ServerOfTheTests) => fake.askedOf("POST /api/devices");

const wrappingsOn = (fake: ServerOfTheTests) =>
  fake.personOf(addressOfTheTests).wrappings;

const passkeysOn = (fake: ServerOfTheTests) =>
  wrappingsOn(fake).filter(({ kind }) => kind === "passkey");

async function leaveOn(
  first: DeviceOfTheTests,
  credential = new CredentialOfTheTests(),
  rpId = domainOfTheTests,
) {
  const salt = randomBytes(countOfBytes.of(32));
  const { wrappedKey } = await wrappingUnder(
    { kind: "passkey", keyOfThePerson: credential.output(salt), salt },
    await first.keyOfTheAccount(),
  );
  const wrapping = {
    id: base64UrlOf(randomBytes(countOfBytes.of(16))),
    kind: "passkey",
    credential: base64UrlOf(credential.id),
    rpId,
    salt: base64UrlOf(salt),
    wrappedKey: base64UrlOf(wrappedKey),
  } satisfies WrappingOfTheFake;
  wrappingsOn(first.fake).push(wrapping);
  return { credential, wrapping };
}

async function accountWithAPasskey() {
  const fake = serverOfTheTests();
  const { device: first, key } = await keptFirstDeviceOf(fake);
  return { fake, first, key, ...(await leaveOn(first)) };
}

async function deviceAtTheStep(
  fake: ServerOfTheTests,
  credential = new CredentialOfTheTests(),
) {
  const device = new DeviceOfTheTests(fake);
  device.authenticator.credentials.push(credential);
  const { page, screen } = await codeGivenOn(device);
  return { device, page, step: stepOfTheConnectionKey(screen) };
}

const isThisDeviceIn = (list: DevicesScreen) => {
  const row = list.rows.find((each) => each.isThisDevice);
  assert.ok(row);
  return row;
};

test("the step offers the passkey of an account that has one of the build, does not say how to get a one-time key, and asks for no passkey", async () => {
  const { fake } = await accountWithAPasskey();
  wrappingsOn(fake).splice(0, 1);
  const { device, step } = await deviceAtTheStep(fake);

  assert.deepEqual(step, {
    kind: "connection-key",
    typed: "",
    needsAOneTimeKey: false,
    offersAPasskey: true,
    message: null,
  });
  assert.equal(device.authenticator.asks.length, 0);
});

const changesOfAWrappingThatIsNotOffered = {
  "is for another domain": { rpId: "another.example.test" },
  "has another first byte": {
    wrappedKey: base64UrlOf(
      Uint8Array.of(2, ...randomBytes(countOfBytes.of(12 + 32 + 16))),
    ),
  },
  "has a salt of 16 bytes": {
    salt: base64UrlOf(randomBytes(countOfBytes.of(16))),
  },
  "names no credential": { credential: undefined },
  "names no domain": { rpId: undefined },
};

for (const [name, change] of Object.entries(changesOfAWrappingThatIsNotOffered))
  test(`the step does not offer a passkey whose wrapping ${name}, and says how to get a one-time key when it is the only one`, async () => {
    const { fake, wrapping } = await accountWithAPasskey();
    const { step } = await deviceAtTheStep(fake);
    wrappingsOn(fake).splice(0, 2, { ...wrapping, ...change });
    const { step: without } = await deviceAtTheStep(fake);

    assert.equal(step.offersAPasskey, true);
    assert.equal(without.offersAPasskey, false);
    assert.equal(without.needsAOneTimeKey, true);
  });

test("a passkey connects a further device with the proof of the first one, after one more read of the keys and without a change of anything but the connection", async () => {
  const { fake, first, credential } = await accountWithAPasskey();
  const { device, page, step } = await deviceAtTheStep(fake, credential);
  const from = fake.asked.length;
  const list = listOfDevices(await page.connectByAPasskey(step, ""));
  const [ofTheFirst, ofTheFurther] = additions(fake).map(additionIn);

  assert.equal(list.rows.length, 2);
  assert.equal(list.keyIsNotKept, false);
  assert.deepEqual(linesOf(fake.asked.slice(from)).slice(0, 2), [
    reading,
    "POST /api/devices",
  ]);
  assert.equal(ofTheFurther?.proof, ofTheFirst?.proof);
  assert.deepEqual(
    await device.keyOfTheAccount(),
    await first.keyOfTheAccount(),
  );
  assert.equal(device.storage.data.size, 1);
});

test("one ask with user verification allows the passkeys of the build alone, each with the salt of its own wrapping, and any of them connects the device", async () => {
  const { fake, first, wrapping } = await accountWithAPasskey();
  const second = await leaveOn(first);
  await leaveOn(first, new CredentialOfTheTests(), "another.example.test");
  const { device, page, step } = await deviceAtTheStep(fake, second.credential);
  listOfDevices(await page.connectByAPasskey(step, ""));
  const [asked, ...further] = device.authenticator.asks;
  const offered = [wrapping, second.wrapping];

  assert.deepEqual(further, []);
  assert.equal(asked?.rpId, domainOfTheTests);
  assert.equal(asked?.userVerification, "required");
  assert.deepEqual(
    asked?.allowCredentials?.map(({ id }) => bytesOf(base64Of(id))),
    offered.map(({ credential }) => bytesAskedAs(credential)),
  );
  assert.deepEqual(
    Object.entries(asked?.extensions?.prf?.evalByCredential ?? {}).map(
      ([credential, salts]) => [
        credential,
        bytesOf(base64Of(salts.first)),
        salts.second,
      ],
    ),
    offered.map(({ credential, salt }) => [
      credential,
      bytesAskedAs(salt),
      undefined,
    ]),
  );
});

for (const [name, plan] of Object.entries({
  "is answered 503": answeredWith(503),
  "gets no answer": lost,
}))
  test(`the step stays with what was typed and asks for no passkey when the read of the keys ${name}`, async () => {
    const { fake, credential } = await accountWithAPasskey();
    const { device, page, step } = await deviceAtTheStep(fake, credential);
    fake.next(reading, plan);

    assert.deepEqual(await page.connectByAPasskey(step, typed), {
      ...step,
      typed,
      message: { at: "step", text: messages.away },
    });
    assert.equal(device.authenticator.asks.length, 0);
  });

test("a passkey that was taken away while the step was open is not asked for, and is no longer offered", async () => {
  const { fake, credential } = await accountWithAPasskey();
  const { device, page, step } = await deviceAtTheStep(fake, credential);
  wrappingsOn(fake).splice(1, 1);
  const added = additions(fake).length;

  assert.deepEqual(await page.connectByAPasskey(step, typed), {
    ...step,
    typed,
    offersAPasskey: false,
    message: { at: "step", text: messages.passkeyOfAnotherAccount },
  });
  assert.equal(device.authenticator.asks.length, 0);
  assert.equal(additions(fake).length, added);
});

const asksThatConnectNothing = {
  "is cancelled, runs out of time or does not verify the person": {
    spoil: ({ authenticator }) => {
      authenticator.failureOfTheAsk = failureOf("NotAllowedError");
    },
    sentence: messages.passkeyNotGiven,
  },
  "fails in another way": {
    spoil: ({ authenticator }) => {
      authenticator.failureOfTheAsk = failureOf("UnknownError");
    },
    sentence: messages.fault,
  },
  "gives no output": {
    spoil: ({ authenticator }) => {
      authenticator.outputsAtTheAsk = "none";
    },
    sentence: messages.passkeyOfAnotherAccount,
  },
  "gives an output that does not open the wrapping": {
    spoil: ({ fake }) => {
      for (const wrapping of passkeysOn(fake))
        wrapping.wrappedKey = base64UrlOf(
          Uint8Array.of(1, ...randomBytes(countOfBytes.of(12 + 32 + 16))),
        );
    },
    sentence: messages.passkeyOfAnotherAccount,
  },
} satisfies Record<
  string,
  { spoil: (device: DeviceOfTheTests) => void; sentence: string }
>;

for (const [name, { spoil, sentence }] of Object.entries(
  asksThatConnectNothing,
))
  test(`an ask that ${name} adds no device, and the connection key still connects it`, async () => {
    const { fake, credential, key } = await accountWithAPasskey();
    const { device, page, step } = await deviceAtTheStep(fake, credential);
    const added = additions(fake).length;
    spoil(device);

    const after = stepOfTheConnectionKey(
      await page.connectByAPasskey(step, typed),
    );
    assert.deepEqual(after, {
      ...step,
      typed,
      message: { at: "step", text: sentence },
    });
    assert.equal(device.authenticator.asks.length, 1);
    assert.equal(additions(fake).length, added);
    assert.equal(await device.connection(), null);
    listOfDevices(await page.giveTheConnectionKey(after, key));
  });

test("a key of a passkey whose proof the server refuses leaves no connection, and the step says that the passkey is of another account", async () => {
  const { fake, credential } = await accountWithAPasskey();
  const { device, page, step } = await deviceAtTheStep(fake, credential);
  fake.next("POST /api/devices", answeredWith(403));

  assert.deepEqual(await page.connectByAPasskey(step, ""), {
    ...step,
    message: { at: "step", text: messages.passkeyOfAnotherAccount },
  });
  assert.equal(await device.connection(), null);
});

test("the only device of an account whose key was not kept is told that a passkey connects it again, and is connected with it after its end", async () => {
  const fake = serverOfTheTests();
  const { device } = await firstDeviceOf(fake);
  const { credential } = await leaveOn(device);
  device.authenticator.credentials.push(credential);
  const page = device.page();
  const list = listOfDevices(await page.load());

  assert.deepEqual(await page.askForTheEndOf(list, isThisDeviceIn(list)), {
    kind: "question",
    text: questionOfTheEndOfTheLastDeviceWithAPasskey,
    further: [],
  });
  const ended = addressStep(await page.endADevice(list, isThisDeviceIn(list)));
  const code = codeStep(await page.askForACode(ended, addressOfTheTests));
  const step = stepOfTheConnectionKey(
    await withTheMailedCode(device, page, code),
  );
  listOfDevices(await page.connectByAPasskey(step, ""));
});

for (const [name, prepare] of Object.entries({
  "is answered 503": async ({ fake }: DeviceOfTheTests) => {
    fake.next(reading, answeredWith(503));
  },
  "gets no answer": async ({ fake }: DeviceOfTheTests) => {
    fake.next(reading, lost);
  },
  "holds a passkey of another domain alone": async ({
    fake,
  }: DeviceOfTheTests) => {
    for (const wrapping of passkeysOn(fake))
      wrapping.rpId = "another.example.test";
  },
}))
  test(`the only device of an account whose key was not kept is told that it cannot be connected again when the read of the keys ${name}`, async () => {
    const { device } = await firstDeviceOf(serverOfTheTests());
    await leaveOn(device);
    const page = device.page();
    const list = listOfDevices(await page.load());
    await prepare(device);

    assert.deepEqual(await page.askForTheEndOf(list, isThisDeviceIn(list)), {
      kind: "question",
      text: questionOfTheEndOfTheLastDevice,
      further: [],
    });
  });
