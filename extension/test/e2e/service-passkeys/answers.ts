import assert from "node:assert/strict";

import { z } from "chrome-vault/src/schemas";
import type { KindOfACall } from "chrome-vault/test/e2e/service-page";
import {
  holdAPasskey,
  registeredWith,
  visitTo,
} from "chrome-vault/test/e2e/visit";
import type { CallInAPage, Scenario, Visit } from "chrome-vault/test/e2e/visit";
import {
  assertion,
  read,
  registration,
} from "chrome-vault/test/service-of-the-tests";
import type { Place } from "code-checks/values/places";

const membersThatAPageReads = z.record(z.string(), z.string());

const pressed = {
  create: "금고에 보관",
  get: "alice@example.com",
} satisfies Record<KindOfACall, string>;

async function answeredTo(visit: Visit, kind: KindOfACall, more: object) {
  const call = await (kind === "create" ? visit.create(more) : visit.get(more));
  const question = await visit.question();
  await question.pressWhenSeen(
    (await question.buttons()).find((name) => name.includes(pressed[kind])) ===
      undefined
      ? "패스키 바꾸기"
      : pressed[kind],
  );
  await call.settled();
  return call;
}

const readByThePage = async (visit: Visit, { number }: CallInAPage) =>
  membersThatAPageReads.parse(
    await visit.page.evaluate((at: Place) => {
      const answer = window.service.answers[Number(at)];
      if (!(answer instanceof PublicKeyCredential))
        return { kind: "no PublicKeyCredential of the page" };
      const { response, id, type } = answer;
      const members = {
        id,
        type,
        attachment: String(answer.authenticatorAttachment),
        rawId: answer.rawId,
        results: JSON.stringify(answer.getClientExtensionResults()),
        clientDataJSON: response.clientDataJSON,
        ...(response instanceof AuthenticatorAttestationResponse && {
          kind: "attestation",
          attestationObject: response.attestationObject,
          transports: JSON.stringify(response.getTransports()),
          authenticatorData: response.getAuthenticatorData(),
          publicKey: response.getPublicKey(),
          publicKeyAlgorithm: String(response.getPublicKeyAlgorithm()),
        }),
        ...(response instanceof AuthenticatorAssertionResponse && {
          kind: "assertion",
          authenticatorData: response.authenticatorData,
          signature: response.signature,
          userHandle: response.userHandle,
        }),
      };
      return Object.fromEntries(
        Object.entries(members).map(([name, member]) => [
          name,
          member instanceof ArrayBuffer
            ? btoa(String.fromCharCode(...new Uint8Array(member)))
                .replaceAll("+", "-")
                .replaceAll("/", "_")
                .replaceAll("=", "")
            : (member ?? "no ArrayBuffer of the page"),
        ]),
      );
    }, number),
  );

export const scenariosOfTheAnswers = {
  "What a page reads of a creation": async (browser) => {
    const visit = await visitTo(browser);
    const call = await answeredTo(visit, "create", {
      more: { extensions: { credProps: true } },
    });
    await call.registered();
    const { id, response } = registration.parse((await call.settled()).value);

    assert.deepEqual(await readByThePage(visit, call), {
      id,
      type: "public-key",
      attachment: "platform",
      rawId: id,
      results: '{"credProps":{"rk":true}}',
      kind: "attestation",
      clientDataJSON: response.clientDataJSON,
      attestationObject: response.attestationObject,
      transports: '["internal"]',
      authenticatorData: response.authenticatorData,
      publicKey: response.publicKey,
      publicKeyAlgorithm: "-7",
    });
  },

  "What a page reads of a sign-in": async (browser) => {
    const passkey = await holdAPasskey(browser);
    const visit = await visitTo(browser);
    const call = await answeredTo(visit, "get", {});
    await call.signedInBy(registeredWith(passkey));
    const { id, response } = assertion.parse((await call.settled()).value);

    assert.deepEqual(await readByThePage(visit, call), {
      id,
      type: "public-key",
      attachment: "platform",
      rawId: id,
      results: "{}",
      kind: "assertion",
      ...response,
    });
  },

  "The bytes in the JSON": async (browser) => {
    const visit = await visitTo(browser);
    await answeredTo(visit, "create", { handle: Buffer.from("fbff", "hex") });
    const call = await answeredTo(visit, "get", {});

    const { response } = assertion.parse((await call.settled()).value);
    assert.equal(response.userHandle, "-_8");
  },

  "Each row: an extension that is not in the table": async (browser) => {
    const visit = await visitTo(browser);
    for (const kind of ["create", "get"] as const) {
      const call = await answeredTo(visit, kind, {
        more: { extensions: { minPinLength: true } },
      });
      assert.equal((await readByThePage(visit, call)).results, "{}");
    }
  },

  "Each value of `attestation`": async (browser) => {
    const visit = await visitTo(browser);
    for (const attestation of ["none", "indirect", "direct", "enterprise"]) {
      const call = await answeredTo(visit, "create", { more: { attestation } });
      await call.registered();
    }
  },

  "Each user verification that a page can ask for": async (browser) => {
    const visit = await visitTo(browser);
    for (const userVerification of [
      "required",
      "preferred",
      "discouraged",
      undefined,
    ]) {
      const registered = await (
        await answeredTo(visit, "create", {
          more: { authenticatorSelection: { userVerification } },
        })
      ).registered();
      await (
        await answeredTo(visit, "get", { more: { userVerification } })
      ).signedInBy(registered);
    }
  },

  "A challenge that the page changes afterwards": async (browser) => {
    const visit = await visitTo(browser);
    const challenge = Buffer.from("the challenge of the call");
    const call = await visit.create({ challenge });
    const question = await visit.question();
    assert.equal(
      await visit.page.evaluate(
        "new Uint8Array(service.asks[0].publicKey.challenge).fill(0).length",
      ),
      challenge.length,
    );
    await question.pressWhenSeen("금고에 보관");

    await call.registered();
    const { response } = registration.parse((await call.settled()).value);
    assert.match(
      read(response.clientDataJSON).toString("utf8"),
      new RegExp(`"challenge":"${challenge.toString("base64url")}"`, "u"),
    );
  },
} satisfies Record<string, Scenario>;
