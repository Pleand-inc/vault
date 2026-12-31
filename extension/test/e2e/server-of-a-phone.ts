import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import http from "node:http";
import { buffer } from "node:stream/consumers";

import {
  derivedFrom,
  keyOfANewAccount,
  newOneTimeKey,
  wrappingOf,
} from "chrome-vault/src/account-keys";
import { base64UrlOf } from "chrome-vault/src/base64url";
import { formatRecoveryKey } from "chrome-vault/src/crypto";
import {
  ciphertextOfAnEntry,
  keyOfTheEntries,
} from "chrome-vault/src/entry-ciphertext";
import { version } from "chrome-vault/src/kinds-of-numbers";
import { askingMacOf } from "chrome-vault/test/asking-mac";
import { serverOfTheTests } from "chrome-vault/test/fake-server";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";
import { loginsOfTheVault } from "chrome-vault/test/logins-of-a-device";
import { keysOfTheVault } from "chrome-vault/test/popup-of-a-device";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";

const address = "name@company.example";
const nameOfTheMac = "작업실 맥";
const beforeAnAct = "/of-the-test/";

const hashOf = (text: string) =>
  createHash("sha256").update(text).digest("base64url");

async function listeningOn(server: http.Server) {
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  const place = server.address();
  assert.ok(place !== null && typeof place === "object");
  return `http://127.0.0.1:${place.port}` as const;
}

async function accountAt(fake: ServerOfTheTests) {
  const keyOfTheAccount = keyOfANewAccount();
  const person = fake.personOf(address);
  person.hashOfTheProof = hashOf(
    base64UrlOf(await derivedFrom(keyOfTheAccount, "proof")),
  );
  const key = await keyOfTheEntries(keyOfTheAccount);
  const first = version.of(1);
  const entries = [...keysOfTheVault(), ...loginsOfTheVault];
  for (const entry of entries)
    person.entries.set(entry.id, {
      version: first,
      deleted: false,
      ciphertext: base64UrlOf(await ciphertextOfAnEntry(key, entry, first)),
      changedAt: new Date(),
    });
  const oneTimeKey = newOneTimeKey();
  const { salt, wrappedKey } = await wrappingOf(
    keyOfTheAccount,
    "admission",
    oneTimeKey,
  );
  person.wrappings.push({
    id: "one-time",
    kind: "admission",
    salt: base64UrlOf(salt),
    wrappedKey: base64UrlOf(wrappedKey),
  });
  return {
    person,
    entries,
    keyOfTheAccount: base64UrlOf(keyOfTheAccount),
    oneTimeKey: formatRecoveryKey(oneTimeKey),
    mac: await askingMacOf({ fake, address, keyOfTheAccount }, nameOfTheMac),
  };
}

interface PhoneOfTheTest {
  showAFace: () => Promise<void>;
  keepsNone: (secrets: string[], person: string) => Promise<void>;
}

export class ServerOfAPhone {
  origin = "";
  private originOfTheRedirect = "";
  private fake = serverOfTheTests();
  private readonly phone: PhoneOfTheTest;
  private readonly server = http.createServer((request, response) => {
    this.answer(request, response).catch((error: unknown) => {
      console.error(error);
      response.destroy();
    });
  });
  private readonly redirect = http.createServer((_request, response) => {
    response
      .writeHead(302, { location: `${this.origin}/api/settings` as const })
      .end();
  });
  private account: Promise<Awaited<ReturnType<typeof accountAt>>> | undefined;

  constructor(phone: PhoneOfTheTest) {
    this.phone = phone;
  }

  async listen() {
    this.origin = await listeningOn(this.server);
    this.originOfTheRedirect = await listeningOn(this.redirect);
    this.fake = serverOfTheTests({ address: this.origin });
    this.account = accountAt(this.fake);
  }

  close() {
    for (const server of [this.server, this.redirect]) {
      server.closeAllConnections();
      server.close();
    }
  }

  private keepTheTime() {
    this.fake.advance(
      milliseconds.of(Math.max(0, Date.now() - plain(this.fake.now()))),
    );
  }

  private async answer(
    request: http.IncomingMessage,
    response: http.ServerResponse,
  ) {
    this.keepTheTime();
    const url = new URL(request.url ?? "", this.origin);
    if (url.pathname.startsWith(beforeAnAct)) {
      const act = url.pathname.slice(beforeAnAct.length);
      response.end(await this.told(act, url.searchParams));
      return;
    }
    const body = await buffer(request);
    const answered = await this.fake.fetch(url, {
      method: request.method,
      headers: Object.entries(request.headers).flatMap(([name, value]) =>
        typeof value === "string" ? [[name, value] as const] : [],
      ),
      body: body.length === 0 ? undefined : new Uint8Array(body),
    });
    response
      .writeHead(answered.status, {
        "content-type": "application/json",
        "cache-control": "max-age=3600",
        "set-cookie": "of-the-server=kept",
      })
      .end(await answered.text());
  }

  private async told(act: string, given: URLSearchParams) {
    const account = await this.account;
    assert.ok(account);
    const { mac, person } = account;
    if (act === "address-that-redirects") return this.originOfTheRedirect;
    if (act === "code") return this.fake.codeMailedTo(address);
    if (act === "one-time-key") return account.oneTimeKey;
    if (act === "run") return mac.asksFor(...given.getAll("key")).id;
    if (act === "login") return mac.asksForALogin(given.get("page") ?? "").id;
    if (act === "answer") return this.answerTo(given.get("approval"));
    if (act === "count-of-requests")
      return String(
        this.countOf(given.get("request") ?? "", given.get("signed-after")),
      );
    if (act === "count-of-cookies")
      return String(
        this.fake.asked.filter(({ headers }) => headers.has("cookie")).length,
      );
    if (act === "show-a-face") await this.phone.showAFace();
    if (act === "keeps-no-secret")
      await this.phone.keepsNone(
        [
          account.oneTimeKey,
          account.keyOfTheAccount,
          ...account.entries.map(({ password }) => password),
        ],
        person.id,
      );
    if (act === "end-the-phone")
      for (const device of person.devices) device.endedAt ??= new Date();
    return "";
  }

  private countOf(request: string, second: string | null) {
    return this.fake.asked.filter(
      ({ method, path, headers }) =>
        `${method} ${path}`.startsWith(request) &&
        (second === null || Number(headers.get("vault-time")) > Number(second)),
    ).length;
  }

  private async answerTo(id: string | null) {
    const account = await this.account;
    const approval = account?.person.approvals.find((each) => each.id === id);
    assert.ok(account && approval, "no such approval");
    return approval.answer === null
      ? approval.state
      : account.mac.textGivenTo(approval);
  }
}
