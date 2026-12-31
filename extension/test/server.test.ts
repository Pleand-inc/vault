import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";

import {
  derivedFrom,
  descriptionOf,
  keyOfANewAccount,
  newConnectionKey,
  newOneTimeKey,
  sealOf,
  wrappingOf,
} from "chrome-vault/src/account-keys";
import { base64UrlOf } from "chrome-vault/src/base64url";
import type { Bytes } from "chrome-vault/src/crypto";
import { newKeyPairs, publicKeysOf } from "chrome-vault/src/device-keys";
import type { KeyPairsOfADevice } from "chrome-vault/src/device-keys";
import { secondSince1970 } from "chrome-vault/src/kinds-of-numbers";
import type { SecondSince1970 } from "chrome-vault/src/kinds-of-numbers";
import {
  addADevice,
  askForACode,
  devicesOf,
  endADevice,
  headersOfADevice,
  keysOf,
  putAOneTimeWrapping,
  putAWrapping,
  secondsOf,
  takeTheOneTimeWrappingBack,
  ticketFor,
} from "chrome-vault/src/server";
import type { Server, SigningDevice, Ticket } from "chrome-vault/src/server";
import { answeredWith } from "chrome-vault/test/account-pages";
import {
  bytesAskedAs,
  refusalsFor,
  serverOfTheTests,
} from "chrome-vault/test/fake-server";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";
import { plain } from "code-checks/values/kind";
import { seconds } from "code-checks/values/time";
import type { Seconds } from "code-checks/values/time";

const address = "name@company.example";

const serverOf = (fake: ServerOfTheTests) =>
  ({
    settings: fake.settings,
    fetch: fake.fetch,
    now: fake.now,
  }) satisfies Server;

const later = (signedAt: SecondSince1970, by: Seconds) =>
  secondSince1970.of(plain(signedAt) + plain(by));

async function ticketOf(fake: ServerOfTheTests, email: string) {
  await askForACode(serverOf(fake), email);
  const answer = await ticketFor(
    serverOf(fake),
    email,
    fake.codeMailedTo(email) ?? "",
  );
  assert.equal(answer.kind, "taken");
  assert.ok(answer.kind === "taken");
  return { by: "ticket", ticket: answer.body.ticket } satisfies Ticket;
}

async function newDeviceOf(keyOfTheAccount: Bytes, pairs: KeyPairsOfADevice) {
  const publicKeys = publicKeysOf(pairs);
  return {
    proof: await derivedFrom(keyOfTheAccount, "proof"),
    publicKeys,
    description: await descriptionOf(
      keyOfTheAccount,
      publicKeys.signature,
      "PC",
    ),
    seal: await sealOf(keyOfTheAccount, publicKeys),
  };
}

async function connectedDevice(fake: ServerOfTheTests) {
  const keyOfTheAccount = keyOfANewAccount();
  const keyPairs = await newKeyPairs();
  const added = await addADevice(
    serverOf(fake),
    await ticketOf(fake, address),
    await newDeviceOf(keyOfTheAccount, keyPairs),
  );
  assert.ok(added.kind === "taken");
  return {
    keyOfTheAccount,
    device: {
      by: "device",
      person: added.body.person,
      device: added.body.device,
      keyPairs,
      signedAt: secondsOf(serverOf(fake)),
    } satisfies SigningDevice,
  };
}

const lastAsked = (fake: ServerOfTheTests) => {
  const last = fake.asked.at(-1);
  assert.ok(last);
  return last;
};

async function holdsUnder(publicKey: Bytes, signature: Bytes, text: string) {
  return globalThis.crypto.subtle.verify(
    { name: "ECDSA", hash: "SHA-256" },
    await globalThis.crypto.subtle.importKey(
      "raw",
      publicKey,
      { name: "ECDSA", namedCurve: "P-256" },
      false,
      ["verify"],
    ),
    signature,
    new TextEncoder().encode(text),
  );
}

test("a code is asked with the address as JSON, and each answer of the server has its kind", async () => {
  const fake = serverOfTheTests();
  const taken = await askForACode(serverOf(fake), address);
  const asked = lastAsked(fake);

  assert.equal(taken.kind, "taken");
  assert.equal(`${asked.method} ${asked.path}`, "POST /api/codes");
  assert.equal(asked.text, JSON.stringify({ email: address }));
  assert.equal(asked.headers.get("content-type"), "application/json");
  assert.equal(asked.headers.has("authorization"), false);
  assert.equal(asked.headers.has("vault-signature"), false);

  const answers = [
    [{ kind: "answer", acting: false, status: 429, body: {} }, "refused"],
    [{ kind: "answer", acting: false, status: 503, body: {} }, "away"],
    [{ kind: "lost", acting: false }, "away"],
    [{ kind: "answer", acting: false, status: 400, body: {} }, "unfit"],
    [{ kind: "answer", acting: false, status: 418, body: {} }, "unfit"],
  ] as const;
  for (const [plan, kind] of answers) {
    fake.next("POST /api/codes", plan);
    assert.equal((await askForACode(serverOf(fake), address)).kind, kind);
  }
});

test("a ticket is asked with the address and the code, and a refusal carries the time of the server", async () => {
  const fake = serverOfTheTests();
  await askForACode(serverOf(fake), address);
  const refused = await ticketFor(serverOf(fake), address, "000000x");

  assert.deepEqual(refused, {
    kind: "refused",
    status: 401,
    time: Math.floor(plain(fake.now()) / 1000),
  });
  assert.equal(
    lastAsked(fake).text,
    JSON.stringify({ email: address, code: "000000x" }),
  );

  fake.next("POST /api/tickets", {
    kind: "answer",
    acting: false,
    status: 201,
    body: {},
  });
  assert.equal((await ticketFor(serverOf(fake), address, "1")).kind, "unfit");
  fake.next("POST /api/tickets", {
    kind: "answer",
    acting: false,
    status: 429,
    body: {},
  });
  assert.deepEqual(await ticketFor(serverOf(fake), address, "1"), {
    kind: "refused",
    status: 429,
    time: null,
  });
});

test("the keys are read with the ticket as a bearer, and their bytes come out of base64url", async () => {
  const fake = serverOfTheTests();
  const ticket = await ticketOf(fake, address);
  fake.personOf(address).wrappings.push({
    id: "w1",
    kind: "recovery",
    salt: base64UrlOf(Uint8Array.of(1, 2)),
    wrappedKey: base64UrlOf(Uint8Array.of(251, 255)),
  });
  const keys = await keysOf(serverOf(fake), ticket);

  assert.equal(
    lastAsked(fake).headers.get("authorization"),
    `Bearer ${ticket.ticket}`,
  );
  assert.equal(lastAsked(fake).headers.has("content-type"), false);
  assert.deepEqual(keys, {
    kind: "taken",
    status: 200,
    body: {
      hasProof: false,
      keys: [
        {
          id: "w1",
          kind: "recovery",
          salt: Uint8Array.of(1, 2),
          wrappedKey: Uint8Array.of(251, 255),
        },
      ],
    },
  });
});

test("keys that do not fit are no keys: a wrapped key that is a number, bytes that are no base64url, and no mark of a proof", async () => {
  const fake = serverOfTheTests();
  const ticket = await ticketOf(fake, address);
  const wrapping = { id: "w1", kind: "recovery", salt: "AQ", wrappedKey: "AQ" };
  const bodies = [
    { keys: [{ ...wrapping, wrappedKey: 7 }], hasProof: true },
    { keys: [{ ...wrapping, salt: "+/8=" }], hasProof: true },
    { keys: [{ ...wrapping, id: "" }], hasProof: true },
    { keys: [wrapping] },
  ];
  for (const body of bodies) {
    fake.next("GET /api/keys", {
      kind: "answer",
      acting: false,
      status: 200,
      body,
    });
    assert.equal((await keysOf(serverOf(fake), ticket)).kind, "unfit");
  }
});

test("a device is added with its five values in base64url, and the server gives the two identifiers", async () => {
  const fake = serverOfTheTests();
  const keyOfTheAccount = keyOfANewAccount();
  const device = await newDeviceOf(keyOfTheAccount, await newKeyPairs());
  const ticket = await ticketOf(fake, address);
  const added = await addADevice(serverOf(fake), ticket, device);
  const again = await addADevice(serverOf(fake), ticket, device);
  const person = fake.personOf(address);

  assert.deepEqual(JSON.parse(lastAsked(fake).text), {
    proof: base64UrlOf(device.proof),
    encryptionPublicKey: base64UrlOf(device.publicKeys.encryption),
    signaturePublicKey: base64UrlOf(device.publicKeys.signature),
    description: base64UrlOf(device.description),
    seal: base64UrlOf(device.seal),
  });
  assert.equal(
    lastAsked(fake).headers.get("authorization"),
    `Bearer ${ticket.ticket}`,
  );
  assert.deepEqual(added, {
    kind: "taken",
    status: 201,
    body: { person: person.id, device: person.devices[0]?.id },
  });
  assert.deepEqual(again, { ...added, status: 200 });
});

test("the refusals of an addition are told apart, and an answer without an identifier does not fit", async () => {
  const fake = serverOfTheTests();
  const ticket = await ticketOf(fake, address);
  const device = await newDeviceOf(keyOfANewAccount(), await newKeyPairs());
  for (const status of [401, 403, 409, 429] as const) {
    fake.next("POST /api/devices", {
      kind: "answer",
      acting: false,
      status,
      body: {},
    });
    assert.deepEqual(await addADevice(serverOf(fake), ticket, device), {
      kind: "refused",
      status,
      time: null,
    });
  }
  fake.next("POST /api/devices", {
    kind: "answer",
    acting: false,
    status: 201,
    body: { person: "p" },
  });
  assert.equal(
    (await addADevice(serverOf(fake), ticket, device)).kind,
    "unfit",
  );
});

test("a request of a device carries the two identifiers, the time and a signature over five lines that holds under its signature key", async () => {
  const fake = serverOfTheTests();
  const { device } = await connectedDevice(fake);
  const listed = await devicesOf(serverOf(fake), device);
  const asked = lastAsked(fake);
  const time = String(Math.floor(plain(fake.now()) / 1000));

  assert.equal(listed.kind, "taken");
  assert.equal(asked.headers.get("vault-person"), device.person);
  assert.equal(asked.headers.get("vault-device"), device.device);
  assert.equal(asked.headers.get("vault-time"), time);
  assert.equal(asked.headers.has("authorization"), false);
  const signature = bytesAskedAs(asked.headers.get("vault-signature") ?? "");
  assert.equal(signature.length, 64);
  assert.equal(
    await holdsUnder(
      publicKeysOf(device.keyPairs).signature,
      signature,
      [
        fake.settings.address,
        "GET",
        "/api/devices",
        time,
        createHash("sha256").update("").digest("base64url"),
      ].join("\n"),
    ),
    true,
  );
});

test("the fifth line of a request with a body is the hash of the bytes that are sent", async () => {
  const fake = serverOfTheTests();
  const { device, keyOfTheAccount } = await connectedDevice(fake);
  const wrapping = await wrappingOf(
    keyOfTheAccount,
    "recovery",
    newConnectionKey(),
  );
  const put = await putAWrapping(serverOf(fake), device, {
    replaces: null,
    wrapping,
  });
  const asked = lastAsked(fake);

  assert.deepEqual(put, {
    kind: "taken",
    status: 200,
    body: { id: fake.personOf(address).wrappings[0]?.id },
  });
  assert.deepEqual(JSON.parse(asked.text), {
    replaces: null,
    salt: base64UrlOf(wrapping.salt),
    wrappedKey: base64UrlOf(wrapping.wrappedKey),
  });
  assert.equal(
    await holdsUnder(
      publicKeysOf(device.keyPairs).signature,
      bytesAskedAs(asked.headers.get("vault-signature") ?? ""),
      [
        fake.settings.address,
        "PUT",
        "/api/keys/recovery",
        asked.headers.get("vault-time"),
        createHash("sha256").update(asked.text).digest("base64url"),
      ].join("\n"),
    ),
    true,
  );
});

test("the third line is the path with its query, and the time is the one at which the device signs", async () => {
  const fake = serverOfTheTests();
  const { device } = await connectedDevice(fake);
  const headers = await headersOfADevice(
    serverOf(fake),
    { ...device, signedAt: secondSince1970.of(1_766_372_400) },
    { method: "GET", path: "/api/entries?id=a&id=b", text: undefined },
  );
  const time = "1766372400";

  assert.equal(headers["vault-time"], time);
  assert.equal(
    await holdsUnder(
      publicKeysOf(device.keyPairs).signature,
      bytesAskedAs(headers["vault-signature"]),
      [
        fake.settings.address,
        "GET",
        "/api/entries?id=a&id=b",
        time,
        createHash("sha256").update("").digest("base64url"),
      ].join("\n"),
    ),
    true,
  );
});

test("the devices come with their bytes and their times, and a signature key of another length does not fit", async () => {
  const fake = serverOfTheTests();
  const { device } = await connectedDevice(fake);
  const stored = fake.personOf(address).devices[0];
  assert.ok(stored);
  const listed = await devicesOf(serverOf(fake), device);

  assert.deepEqual(listed, {
    kind: "taken",
    status: 200,
    body: {
      devices: [
        {
          id: stored.id,
          encryptionPublicKey: bytesAskedAs(stored.encryptionPublicKey),
          signaturePublicKey: bytesAskedAs(stored.signaturePublicKey),
          description: bytesAskedAs(stored.description),
          seal: bytesAskedAs(stored.seal),
          createdAt: stored.createdAt,
          endedAt: null,
        },
      ],
    },
  });

  const unfit = [
    { ...stored, signaturePublicKey: base64UrlOf(new Uint8Array(64)) },
    { ...stored, createdAt: "yesterday" },
    { ...stored, endedAt: 7 },
  ];
  for (const each of unfit) {
    fake.next("GET /api/devices", {
      kind: "answer",
      acting: false,
      status: 200,
      body: { devices: [each] },
    });
    assert.equal((await devicesOf(serverOf(fake), device)).kind, "unfit");
  }
});

test("a device that ended comes with the time of its end", async () => {
  const fake = serverOfTheTests();
  const { device } = await connectedDevice(fake);
  const ended = { ...fake.personOf(address).devices[0], endedAt: new Date(0) };
  fake.next("GET /api/devices", {
    kind: "answer",
    acting: false,
    status: 200,
    body: { devices: [ended] },
  });
  const listed = await devicesOf(serverOf(fake), device);

  assert.ok(listed.kind === "taken");
  assert.deepEqual(listed.body.devices[0]?.endedAt, new Date(0));
});

test("a device is ended by its identifier in the path, and one that is gone is refused with 404", async () => {
  const fake = serverOfTheTests();
  const { device } = await connectedDevice(fake);
  const gone = await endADevice(serverOf(fake), device, "no/such device");

  const asked = lastAsked(fake);
  assert.equal(asked.path, "/api/devices/no%2Fsuch%20device:end");
  assert.equal(asked.text, "");
  assert.equal(
    await holdsUnder(
      publicKeysOf(device.keyPairs).signature,
      bytesAskedAs(asked.headers.get("vault-signature") ?? ""),
      [
        fake.settings.address,
        "POST",
        "/api/devices/no%2Fsuch%20device:end",
        asked.headers.get("vault-time"),
        createHash("sha256").update("").digest("base64url"),
      ].join("\n"),
    ),
    true,
  );
  assert.deepEqual(gone, { kind: "refused", status: 404, time: null });
  assert.equal(
    (await endADevice(serverOf(fake), device, device.device)).kind,
    "taken",
  );
  assert.deepEqual(await devicesOf(serverOf(fake), device), {
    kind: "refused",
    status: 401,
    time: Math.floor(plain(fake.now()) / 1000),
  });
});

test("a wrapping that another one took the place of is refused with 409", async () => {
  const fake = serverOfTheTests();
  const { device, keyOfTheAccount } = await connectedDevice(fake);
  const wrapping = await wrappingOf(
    keyOfTheAccount,
    "recovery",
    newConnectionKey(),
  );
  await putAWrapping(serverOf(fake), device, { replaces: null, wrapping });

  assert.deepEqual(
    await putAWrapping(serverOf(fake), device, { replaces: null, wrapping }),
    { kind: "refused", status: 409, time: null },
  );
  fake.next("PUT /api/keys/recovery", {
    kind: "answer",
    acting: false,
    status: 200,
    body: {},
  });
  assert.equal(
    (await putAWrapping(serverOf(fake), device, { replaces: null, wrapping }))
      .kind,
    "unfit",
  );
});

test("a one-time wrapping is put with its salt and its key, comes with the keys under the identifier of its device, and is taken back by a request without a body", async () => {
  const fake = serverOfTheTests();
  const { device, keyOfTheAccount } = await connectedDevice(fake);
  const wrapping = await wrappingOf(
    keyOfTheAccount,
    "admission",
    newOneTimeKey(),
  );
  const put = await putAOneTimeWrapping(serverOf(fake), device, wrapping);
  const asked = lastAsked(fake);
  const kept = await keysOf(serverOf(fake), device);
  const taken = await takeTheOneTimeWrappingBack(serverOf(fake), {
    ...device,
    signedAt: later(device.signedAt, seconds.of(1)),
  });

  assert.equal(put.kind, "taken");
  assert.deepEqual([asked.method, asked.path], ["PUT", "/api/keys/admission"]);
  assert.deepEqual(JSON.parse(asked.text), {
    salt: base64UrlOf(wrapping.salt),
    wrappedKey: base64UrlOf(wrapping.wrappedKey),
  });
  assert.ok(kept.kind === "taken");
  assert.deepEqual(kept.body.keys, [
    { id: device.device, kind: "admission", ...wrapping },
  ]);
  assert.equal(taken.kind, "taken");
  assert.deepEqual(
    [lastAsked(fake).method, lastAsked(fake).path, lastAsked(fake).text],
    ["DELETE", "/api/keys/admission", ""],
  );
  const left = await keysOf(serverOf(fake), device);
  assert.ok(left.kind === "taken");
  assert.deepEqual(left.body.keys, []);
});

const refusedCalls = [
  [
    "PUT /api/keys/recovery",
    async (server, device, wrapping) =>
      putAWrapping(server, device, { replaces: null, wrapping }),
  ],
  [
    "PUT /api/keys/admission",
    async (server, device, wrapping) =>
      putAOneTimeWrapping(server, device, wrapping),
  ],
  [
    "DELETE /api/keys/admission",
    async (server, device) => takeTheOneTimeWrappingBack(server, device),
  ],
  [
    "POST /api/devices/gone:end",
    async (server, device) => endADevice(server, device, "gone"),
  ],
] satisfies [
  string,
  (
    server: Server,
    device: SigningDevice,
    wrapping: Awaited<ReturnType<typeof wrappingOf>>,
  ) => Promise<{ kind: string }>,
][];

for (const [line, call] of refusedCalls)
  test(`${line} that is refused with 401 gives the time of the server in each form of a refusal`, async () => {
    const fake = serverOfTheTests();
    const { device, keyOfTheAccount } = await connectedDevice(fake);
    const wrapping = await wrappingOf(
      keyOfTheAccount,
      "recovery",
      newConnectionKey(),
    );
    const time = 1_766_372_400;
    for (const refusal of refusalsFor("not-recognized")) {
      fake.next(line, answeredWith(401, { ...refusal, time }));

      assert.deepEqual(await call(serverOf(fake), device, wrapping), {
        kind: "refused",
        status: 401,
        time,
      });
    }
  });

test("a request that the server of the tests refuses for its signature: another address, a late time", async () => {
  const fake = serverOfTheTests();
  const { device } = await connectedDevice(fake);
  const elsewhere = {
    ...serverOf(fake),
    settings: { ...fake.settings, address: "https://elsewhere.test" },
    fetch: (...sent: Parameters<typeof fetch>) => {
      const request = new Request(...sent);
      return fake.fetch(
        request.url.replace("https://elsewhere.test", fake.settings.address),
        { method: request.method, headers: request.headers },
      );
    },
  } satisfies Server;

  assert.equal((await devicesOf(elsewhere, device)).kind, "refused");
  assert.equal(
    (
      await devicesOf(serverOf(fake), {
        ...device,
        signedAt: later(device.signedAt, seconds.of(301)),
      })
    ).kind,
    "refused",
  );
  assert.equal(
    (
      await devicesOf(serverOf(fake), {
        ...device,
        signedAt: later(device.signedAt, seconds.of(299)),
      })
    ).kind,
    "taken",
  );
});
