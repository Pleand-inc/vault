import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";

import { passkeyIn } from "chrome-vault/src/passkey-of-a-service";
import type { PasskeyOfAService } from "chrome-vault/src/passkey-of-a-service";
import {
  creationOf,
  entryWith,
  passkeyOf,
  signInOf,
} from "chrome-vault/test/asks-of-a-service";
import type {
  AskedCreation,
  AskedSignIn,
} from "chrome-vault/test/asks-of-a-service";
import { sleep } from "chrome-vault/test/e2e/changing-browser";
import type {
  CallOfTheBrowser,
  KindOfACall,
} from "chrome-vault/test/e2e/service-page";
import {
  callsOfTheBrowserIn,
  elementsIn,
  noQuestionIn,
  outcomeOf,
  questionIn,
  settledOutcomeOf,
  startACall,
} from "chrome-vault/test/e2e/signing-browser";
import type {
  PartsOfAPage,
  SigningBrowser,
} from "chrome-vault/test/e2e/signing-browser";
import {
  acceptedAssertion,
  acceptedRegistration,
  publicKeyOf,
} from "chrome-vault/test/service-of-the-tests";
import type { Registered } from "chrome-vault/test/service-of-the-tests";
import type { Place } from "code-checks/values/places";
import { milliseconds } from "code-checks/values/time";
import type { Frame, Page } from "puppeteer-core";

export type Scenario = (browser: SigningBrowser) => Promise<void>;

interface MadeCall {
  number: Place;
  rpId: string;
  challenge: Buffer;
}

export class CallInAPage {
  readonly where: Page | Frame;
  readonly number: Place;
  private readonly rpId: string;
  private readonly challenge: Buffer;

  constructor(where: Page | Frame, { number, rpId, challenge }: MadeCall) {
    this.where = where;
    this.number = number;
    this.rpId = rpId;
    this.challenge = challenge;
  }

  settled() {
    return settledOutcomeOf(this.where, this.number);
  }

  async waits() {
    await sleep(milliseconds.of(400));
    assert.equal(await outcomeOf(this.where, this.number), null);
  }

  async goesToTheBrowser() {
    assert.deepEqual(await this.settled(), { isOfTheBrowser: true });
  }

  async failsWith(error: string) {
    const outcome = await this.settled();
    assert.equal(outcome.error, error, JSON.stringify(outcome));
    return outcome.message;
  }

  private asked() {
    return {
      origin: new URL(this.where.url()).origin,
      rpId: this.rpId,
      challenge: this.challenge,
    };
  }

  async registered() {
    return acceptedRegistration(this.asked(), (await this.settled()).value);
  }

  async signedInBy(registered: Registered) {
    return acceptedAssertion(
      this.asked(),
      (await this.settled()).value,
      registered,
    ).userHandle;
  }
}

export class Visit {
  readonly page: Page;
  readonly where: Page | Frame;

  constructor(page: Page, where: Page | Frame = page) {
    this.page = page;
    this.where = where;
  }

  private async call(
    kind: KindOfACall,
    asked: object,
    { rpId, challenge }: { rpId: string | undefined; challenge: Buffer },
  ) {
    return new CallInAPage(this.where, {
      number: await startACall(this.where, kind, asked),
      rpId: rpId ?? new URL(this.where.url()).hostname,
      challenge,
    });
  }

  create({ challenge = randomBytes(32), ...asked }: AskedCreation = {}) {
    return this.call("create", creationOf({ challenge, ...asked }), {
      rpId: asked.rp?.id,
      challenge,
    });
  }

  get({ challenge = randomBytes(32), ...asked }: AskedSignIn = {}) {
    return this.call("get", signInOf({ challenge, ...asked }), {
      rpId: asked.rpId,
      challenge,
    });
  }

  question() {
    return questionIn(this.page);
  }

  hasNoQuestion() {
    return noQuestionIn(this.page);
  }

  callsOfTheBrowser() {
    return callsOfTheBrowserIn(this.where);
  }

  elements() {
    return elementsIn(this.page);
  }

  async lastCallOfTheBrowser() {
    const last = (await this.callsOfTheBrowser()).at(-1);
    assert.ok(last);
    return last satisfies CallOfTheBrowser;
  }

  async askedAndGone(kind: KindOfACall, more: object) {
    const call = await (kind === "create" ? this.create(more) : this.get(more));
    await call.goesToTheBrowser();
    await this.hasNoQuestion();
    assert.equal((await this.lastCallOfTheBrowser()).isTheAskOfThePage, true);
  }

  async askedAndClosed(kind: KindOfACall, more: object) {
    const call = await (kind === "create" ? this.create(more) : this.get(more));
    await (await this.question()).press("닫기");
    await call.settled();
    await this.hasNoQuestion();
  }
}

export async function visitTo(
  browser: SigningBrowser,
  address = `${browser.site}/`,
  parts: PartsOfAPage = {},
) {
  return new Visit(await browser.pageAt(address, parts));
}

export const registeredWith = (passkey: PasskeyOfAService) => ({
  credential: Buffer.from(passkey.credential, "base64").toString("base64url"),
  publicKey: publicKeyOf(passkey.privateKey),
});

export async function holdAPasskey(browser: SigningBrowser) {
  const passkey = await passkeyOf();
  await browser.hold([entryWith(passkey, { url: browser.site })]);
  return passkey;
}

export async function passkeysIn(browser: SigningBrowser) {
  return (await browser.entries()).flatMap((entry) => passkeyIn(entry) ?? []);
}
