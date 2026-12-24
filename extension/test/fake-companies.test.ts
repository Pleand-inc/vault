import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import { base64UrlOf } from "chrome-vault/src/base64url";
import { newKeyOfACompany } from "chrome-vault/src/company-keys";
import {
  enrollmentSignedBy,
  firstGeneration,
  grantBy,
  wrappingBy,
} from "chrome-vault/src/company-statements";
import { z } from "chrome-vault/src/schemas";
import { answeredTo, secondsOf } from "chrome-vault/src/server";
import {
  Forger,
  addresses,
  firstDeviceAt,
  furtherDeviceBeside,
  leaves,
  setMember,
  sharedByThree,
  sharedCompany,
} from "chrome-vault/test/company-devices";
import type { MemberDevice } from "chrome-vault/test/company-devices";

const refused = z.looseObject({ reason: z.string() });

async function sent(by: MemberDevice, asked: Parameters<typeof answeredTo>[2]) {
  const server = by.pages.server();
  const answer = await answeredTo(
    server,
    { ...(await by.connected()), signedAt: secondsOf(server) },
    asked,
  );
  assert.ok(answer);
  const text = await answer.text();
  return [
    answer.status,
    answer.status < 300 ? text : refused.parse(JSON.parse(text)).reason,
  ];
}

const ciphertext = base64UrlOf(new Uint8Array(40));

test("an identifier that is no UUID does not fit before the company is looked up, and one in capitals names the same company", async () => {
  const { company, e1 } = await sharedCompany();

  assert.deepEqual(
    await sent(e1, { method: "GET", path: "/api/companies/none" }),
    [400, "does-not-fit"],
  );
  assert.deepEqual(
    await sent(e1, {
      method: "GET",
      path: `/api/companies/${randomUUID()}`,
    }),
    [404, "not-found"],
  );
  const [status] = await sent(e1, {
    method: "GET",
    path: `/api/companies/${company.id.toUpperCase()}`,
  });
  assert.equal(status, 200);
});

test("a body over the bound is refused with 413, and wrappings have a greater bound than an entry", async () => {
  const { company, e1 } = await sharedCompany();
  const body = { filler: "0".repeat(200 * 1024) };
  const path = `/api/companies/${company.id}` as const;

  assert.deepEqual(
    await sent(e1, {
      method: "PUT",
      path: `${path}/entries/${randomUUID()}`,
      body,
    }),
    [413, "too-large"],
  );
  assert.deepEqual(
    await sent(e1, { method: "POST", path: `${path}/wrappings`, body }),
    [400, "does-not-fit"],
  );
});

test("a device that stands signed without a wrapping of the newest generation is refused with has-no-key when it writes wrappings", async () => {
  const { fake, company, d1, e1 } = await sharedCompany();
  const e2 = await furtherDeviceBeside(e1);
  await new Forger(fake, company).enroll(e2, d1);
  const wrapping = await wrappingBy(
    await e2.connected(),
    {
      company: company.id,
      generation: firstGeneration,
      key: newKeyOfACompany(),
    },
    await e2.withKeys(),
  );

  assert.deepEqual(
    await sent(e2, {
      method: "POST",
      path: `/api/companies/${company.id}/wrappings`,
      body: { generation: 1, wrappings: [wrapping] },
    }),
    [403, "has-no-key"],
  );
});

test("a signature for a device whose person is no member any more is refused with another-state", async () => {
  const { fake, company, d1 } = await sharedCompany();
  setMember(fake, company, { address: addresses.s, mayManage: false });
  const g1 = await firstDeviceAt(fake, addresses.s);
  await g1.match();
  leaves(fake, company, addresses.s);

  assert.deepEqual(
    await sent(d1, {
      method: "PUT",
      path: `/api/companies/${company.id}/devices/${await g1.id()}`,
      body: {
        signature: await enrollmentSignedBy(
          await d1.connected(),
          company.id,
          await g1.withKeys(),
        ),
      },
    }),
    [409, "another-state"],
  );
});

test("a grant whose signature was made for another company does not fit, and one that fits is taken without a body", async () => {
  const { company, d1, f1 } = await sharedByThree();
  const given = async (named: string) => {
    const { grant, device, signature } = await grantBy(
      await d1.connected(),
      named,
      await f1.withKeys(),
    );
    return sent(d1, {
      method: "PUT",
      path: `/api/companies/${company.id}/grants/${grant}`,
      body: { device, signature },
    });
  };

  assert.deepEqual(await given(randomUUID()), [400, "does-not-fit"]);
  assert.deepEqual(await given(company.id), [200, ""]);
});

test("a signed device writes, lists and reads an entry, and a device that waits is refused after its form was read", async () => {
  const { fake, company, e1 } = await sharedCompany();
  setMember(fake, company, { address: addresses.s, mayManage: false });
  const g1 = await firstDeviceAt(fake, addresses.s);
  await g1.match();
  const id = randomUUID();
  const path = `/api/companies/${company.id}/entries` as const;
  const write = (by: MemberDevice, body: object) =>
    sent(by, { method: "PUT", path: `${path}/${id}`, body });
  const first = { version: 1, deleted: false, generation: 1, ciphertext };

  assert.deepEqual(await write(g1, first), [403, "not-signed"]);
  assert.deepEqual(await write(g1, { ...first, version: 0 }), [
    400,
    "does-not-fit",
  ]);
  assert.deepEqual(await write(e1, { ...first, generation: 2 }), [
    409,
    "another-generation",
  ]);
  assert.equal((await write(e1, first))[0], 200);
  assert.deepEqual(await write(e1, first), [409, "another-version"]);
  const [, listed] = await sent(e1, { method: "GET", path });
  assert.equal(String(listed).includes(ciphertext), false);
  const [, read] = await sent(e1, {
    method: "GET",
    path: `${path}?id=${id}`,
  });
  assert.equal(String(read).includes(ciphertext), true);
  assert.deepEqual(await sent(g1, { method: "GET", path }), [
    403,
    "not-signed",
  ]);
});
