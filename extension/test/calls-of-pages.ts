import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { setImmediate } from "node:timers/promises";

import { bytesToB64 } from "chrome-vault/src/crypto";
import type { KeyOfAVault } from "chrome-vault/src/further-vault";
import type { HostRequest } from "chrome-vault/src/host";
import {
  companyNotKeptYet,
  keepTheCompanies,
} from "chrome-vault/src/kept-companies";
import { tab, windowOfTheBrowser } from "chrome-vault/src/kinds-of-numbers";
import type {
  MinutesUntilTheLock,
  Tab,
  WindowOfTheBrowser,
} from "chrome-vault/src/kinds-of-numbers";
import type {
  MessageToTheQuestion,
  PressOfThePerson,
} from "chrome-vault/src/messages-of-a-question";
import type { PasskeyOfAService } from "chrome-vault/src/passkey-of-a-service";
import { fileOfThePublicSuffixes } from "chrome-vault/src/public-suffixes";
import { createVault, readEntries, writeEntries } from "chrome-vault/src/vault";
import type { Entry, Vault } from "chrome-vault/src/vault";
import type { KindOfAView, ViewOfACall } from "chrome-vault/src/view-of-a-call";
import { alice, handleOfAlice } from "chrome-vault/test/asks-of-a-service";
import { extensionFolder } from "chrome-vault/test/copied-extension";
import { storageArea } from "chrome-vault/test/fakes";
import {
  FurtherFilesOfTheHost,
  isAFurtherRequest,
} from "chrome-vault/test/further-files-of-the-host";
import { furtherVaultWith } from "chrome-vault/test/further-vaults";
import {
  acceptedAssertion,
  acceptedRegistration,
  read,
} from "chrome-vault/test/service-of-the-tests";

const idOfTheExtension = "vault-extension";
const addressOfTheQuestion =
  `chrome-extension://${idOfTheExtension}/popup/passkey-question.html` as const;
export const localPage = "http://localhost:3000";
export const nameOfTheCompany = "플리앤드";
export const company = randomUUID();

const listOfTheRepository = readFileSync(
  path.join(extensionFolder, fileOfThePublicSuffixes),
  "utf8",
);

type Listener<Message> = (message: Message) => void;

class ListenersOf<Message> {
  readonly each = new Array<Listener<Message>>();

  addListener(listener: Listener<Message>) {
    this.each.push(listener);
  }

  tell(message: Message) {
    for (const listener of this.each) listener(message);
  }
}

interface SenderOfTheTests {
  id: string;
  url: string;
  origin: string;
  tab: { id: Tab; windowId: WindowOfTheBrowser };
}

class EndOfAPort {
  readonly name: string;
  readonly sender: SenderOfTheTests | undefined;
  readonly onMessage = new ListenersOf<unknown>();
  readonly onDisconnect = new ListenersOf<undefined>();
  other: EndOfAPort | undefined;

  constructor(name: string, sender?: SenderOfTheTests) {
    this.name = name;
    this.sender = sender;
  }

  postMessage(message: unknown) {
    if (this.other === undefined)
      throw new Error("Attempting to use a disconnected port object");
    this.other.onMessage.tell(JSON.parse(JSON.stringify(message)));
  }

  disconnect() {
    const { other } = this;
    if (other === undefined) return;
    this.other = undefined;
    other.other = undefined;
    other.onDisconnect.tell(undefined);
  }
}

const connections = new ListenersOf<EndOfAPort>();
const connectedEnds = new Array<EndOfAPort>();
const changes = new Array<
  (changed: Record<string, { newValue?: unknown }>, area: string) => void
>();

const { vault: emptyVault, dek } = await createVault("correct horse battery");

class ExtensionOfTheTests {
  readonly dek = dek;
  readonly session = storageArea();
  readonly local = storageArea();
  readonly alarms = new Array<{ name: string; minutes: MinutesUntilTheLock }>();
  readonly windowsOfThePopup = new Array<WindowOfTheBrowser>();
  readonly filesFetched = new Array<string>();
  readonly further = new FurtherFilesOfTheHost();
  list = listOfTheRepository;
  vault: Vault | null = emptyVault;
  isAway = false;
  refusesWrites = false;
  writes = 0;
  beforeAWrite: () => Promise<void> | void = () => undefined;
  private revision = randomUUID();

  async answer(message: HostRequest) {
    if (this.isAway)
      throw new Error("Specified native messaging host not found.");
    if (isAFurtherRequest(message)) return this.further.answer(message);
    if (message.type !== "write")
      return {
        ok: true,
        vault: this.vault,
        revision: this.revision,
        location: "",
      };
    if (this.refusesWrites) return { ok: false, error: "io" };
    await this.beforeAWrite();
    if (message.baseRevision !== this.revision)
      return { ok: false, error: "conflict" };
    this.vault = message.vault;
    this.revision = randomUUID();
    this.writes += 1;
    return { ok: true, revision: this.revision };
  }

  async hold(entries: Entry[]) {
    this.vault = await writeEntries(this.vault ?? emptyVault, dek, entries);
    this.revision = randomUUID();
  }

  async holdInAFurtherFile(entries: Entry[]) {
    const { own, vault } = await furtherVaultWith(entries, {
      vault: emptyVault.id,
      keyOfTheFile: dek,
    });
    this.further.put(vault);
    return own;
  }

  async entries() {
    assert.ok(this.vault);
    return readEntries(this.vault, dek);
  }

  async entry(id: string) {
    const entry = (await this.entries()).find((each) => each.id === id);
    assert.ok(entry, `the file holds no entry ${id}`);
    return entry;
  }

  async change(id: string, changed: Partial<Entry>) {
    await this.hold(
      (await this.entries()).map((entry) =>
        entry.id === id ? { ...entry, ...changed } : entry,
      ),
    );
  }

  async knowTheCompany(
    of: KeyOfAVault = { vault: emptyVault.id, keyOfTheFile: dek },
  ) {
    await keepTheCompanies(
      { kind: "open", ...of, storage: this.local },
      { [company]: companyNotKeptYet(nameOfTheCompany) },
    );
  }

  open() {
    this.session.data.set("dek", bytesToB64(dek));
    this.tellOfTheKey({ newValue: bytesToB64(dek) });
  }

  lock() {
    this.session.data.delete("dek");
    this.tellOfTheKey({});
  }

  async beginAnew() {
    for (const end of connectedEnds.splice(0)) end.disconnect();
    for (const { id } of this.further.vaults()) this.further.takeAway(id);
    this.vault = emptyVault;
    this.isAway = false;
    this.refusesWrites = false;
    this.beforeAWrite = () => undefined;
    this.session.data.set("dek", bytesToB64(dek));
    await this.hold([]);
    this.writes = 0;
    this.alarms.length = 0;
    this.windowsOfThePopup.length = 0;
  }

  private tellOfTheKey(changed: { newValue?: string }) {
    for (const listener of changes) listener({ dek: changed }, "session");
  }
}

export const extension = new ExtensionOfTheTests();

Object.assign(globalThis, {
  fetch: async (address: string) => {
    extension.filesFetched.push(address);
    return new Response(extension.list);
  },
  chrome: {
    storage: {
      session: extension.session,
      local: extension.local,
      onChanged: { addListener: changes.push.bind(changes) },
    },
    alarms: {
      async create(
        name: string,
        { delayInMinutes }: { delayInMinutes: MinutesUntilTheLock },
      ) {
        extension.alarms.push({ name, minutes: delayInMinutes });
      },
      async clear() {
        return true;
      },
    },
    action: {
      async openPopup({ windowId }: { windowId: WindowOfTheBrowser }) {
        extension.windowsOfThePopup.push(windowId);
      },
    },
    runtime: {
      id: idOfTheExtension,
      getURL: (name: string) =>
        `chrome-extension://a-dynamic-address/${name}` as const,
      getManifest: () => ({ version: "1.1.0" }),
      onConnect: connections,
      sendNativeMessage: (_: string, message: HostRequest) =>
        extension.answer(message),
    },
  },
});

const { answerTheCallsOfThePages } =
  await import("chrome-vault/src/passkey-calls");
answerTheCallsOfThePages();
await extension.beginAnew();

export async function eventually<Got>(
  what: string,
  found: () => Got | null | undefined,
) {
  const end = Date.now() + 5000;
  while (Date.now() < end) {
    const got = found();
    if (got !== null && got !== undefined) return got;
    await setImmediate();
  }
  throw new Error(`not in time: ${what}`);
}

export async function aMomentLater() {
  for (let turn = 0; turn < 50; turn++) await setImmediate();
}

const noExtensions = {
  credProps: false,
  prf: false,
  appid: false,
  payment: false,
} satisfies VaultPasskeyExtensions;

type AskedCreation = Partial<Extract<VaultPasskeyCall, { kind: "creation" }>>;
type AskedSignIn = Partial<Extract<VaultPasskeyCall, { kind: "sign-in" }>>;

const newChallenge = () => randomBytes(32).toString("base64url");

export const creation = (asked: AskedCreation = {}) =>
  ({
    kind: "creation",
    challenge: newChallenge(),
    extensions: noExtensions,
    userHandle: handleOfAlice.toString("base64url"),
    userName: alice,
    parameters: [{ type: "public-key", alg: -7 }],
    hints: [],
    excluded: [],
    ...asked,
  }) satisfies VaultPasskeyCall;

export const signIn = (asked: AskedSignIn = {}) =>
  ({
    kind: "sign-in",
    challenge: newChallenge(),
    extensions: noExtensions,
    ...asked,
  }) satisfies VaultPasskeyCall;

export const extensionsWith = (asked: Partial<VaultPasskeyExtensions>) =>
  ({ ...noExtensions, ...asked }) satisfies VaultPasskeyExtensions;

export const named = ({ credential }: PasskeyOfAService) =>
  Buffer.from(credential, "base64").toString("base64url");

let lastTab = 0;

export class PageOfTheTests {
  readonly origin: string;
  readonly tab: Tab;
  readonly window: WindowOfTheBrowser;

  constructor(origin: string = localPage) {
    lastTab += 1;
    this.origin = origin;
    this.tab = tab.of(lastTab);
    this.window = windowOfTheBrowser.of(lastTab * 10);
  }

  sender(url = `${this.origin}/`) {
    return {
      id: idOfTheExtension,
      url,
      origin: this.origin,
      tab: { id: this.tab, windowId: this.window },
    } satisfies SenderOfTheTests;
  }

  call(asked: VaultPasskeyCall, more: object = {}) {
    return new CallOfTheTests(this, asked, more);
  }
}

export const callAt = (origin: string, asked: VaultPasskeyCall) =>
  new PageOfTheTests(origin).call(asked);

export const callOf = (asked: VaultPasskeyCall) => callAt(localPage, asked);

function connected(name: string, sender: SenderOfTheTests) {
  const own = new EndOfAPort(name);
  const given = new EndOfAPort(name, sender);
  own.other = given;
  given.other = own;
  connectedEnds.push(own);
  connections.tell(given);
  return own;
}

export class CallOfTheTests {
  readonly page: PageOfTheTests;
  readonly token = randomUUID();
  readonly asked: VaultPasskeyCall;
  private readonly port: EndOfAPort;
  readonly told = new Array<VaultMessageToTheCaller>();

  constructor(page: PageOfTheTests, asked: VaultPasskeyCall, more: object) {
    this.page = page;
    this.asked = asked;
    this.port = connected("passkey-call", page.sender());
    this.port.onMessage.addListener((message) => {
      assert.ok(isToTheCaller(message));
      this.told.push(message);
    });
    this.port.postMessage({
      type: "begin",
      token: this.token,
      call: asked,
      isShown: true,
      isStanding: false,
      ...more,
    });
  }

  say(message: VaultMessageOfTheCaller) {
    this.port.postMessage(message);
  }

  goAway() {
    this.port.disconnect();
  }

  isShown() {
    return this.told.some(({ type }) => type === "show");
  }

  outcome() {
    return (
      this.told.find((message) => message.type === "settled")?.outcome ?? null
    );
  }

  async isAnswered() {
    await eventually(
      "a question or an outcome",
      () => this.isShown() || this.outcome(),
    );
    if (this.isShown()) {
      this.goAway();
      return true;
    }
    assert.deepEqual(this.outcome(), { kind: "browser" });
    return false;
  }

  settled() {
    return eventually("the call is settled", () => this.outcome());
  }

  async question() {
    await eventually("the question is shown", () => {
      const outcome = this.outcome();
      assert.equal(outcome, null, `settled: ${JSON.stringify(outcome)}`);
      return this.isShown() || null;
    });
    const question = this.questionBy(this.page);
    await question.whole();
    return question;
  }

  questionBy(page: PageOfTheTests, shown: KindOfAView | null = null) {
    return new QuestionOfTheTests(page, this.token, shown);
  }

  async registered() {
    const outcome = await this.settled();
    assert.ok(outcome.kind === "answer" && outcome.answer.kind === "creation");
    const { kind: _, id, results, ...response } = outcome.answer;
    return acceptedRegistration(this.expected(), {
      ...partsOfTheAnswer(id, results),
      response: {
        ...response,
        transports: ["internal"],
        publicKeyAlgorithm: -7,
      },
    });
  }

  async signedInBy(registered: Parameters<typeof acceptedAssertion>[2]) {
    const outcome = await this.settled();
    assert.ok(outcome.kind === "answer" && outcome.answer.kind === "sign-in");
    const { kind: _, id, results, ...response } = outcome.answer;
    return acceptedAssertion(
      this.expected(),
      { ...partsOfTheAnswer(id, results), response },
      registered,
    ).userHandle;
  }

  private expected() {
    return {
      origin: this.page.origin,
      rpId: this.asked.rpId ?? new URL(this.page.origin).hostname,
      challenge: read(this.asked.challenge),
    };
  }
}

const partsOfTheAnswer = (id: string, results: VaultPasskeyResults) => ({
  id,
  rawId: id,
  type: "public-key",
  authenticatorAttachment: "platform",
  clientExtensionResults: results,
});

const isOfAType = (message: unknown, ...types: string[]) =>
  typeof message === "object" &&
  message !== null &&
  "type" in message &&
  types.includes(String(message.type));

const isToTheCaller = (message: unknown): message is VaultMessageToTheCaller =>
  isOfAType(message, "show", "drawn", "settled");

const isToTheQuestion = (message: unknown): message is MessageToTheQuestion =>
  isOfAType(message, "view", "reason", "came-meanwhile");

type PlaceOfAnAccount = 0 | 1;

export class QuestionOfTheTests {
  readonly said = new Array<MessageToTheQuestion>();
  readonly views = new Array<ViewOfACall>();
  private readonly port: EndOfAPort;

  constructor(
    page: PageOfTheTests,
    token: string,
    shown: KindOfAView | null = null,
  ) {
    this.port = connected(
      "passkey-question",
      page.sender(addressOfTheQuestion),
    );
    this.port.onMessage.addListener((message) => {
      assert.ok(isToTheQuestion(message));
      if (message.type === "view") this.views.push(message.view);
      else this.said.push(message);
    });
    this.port.postMessage({ type: "begin", token, shown });
  }

  whole() {
    return eventually("the question holds a view", () => this.views.at(-1));
  }

  async becomes(kind: KindOfAView) {
    return eventually(`the question becomes ${kind}`, () => {
      const view = this.views.at(-1);
      return view?.kind === kind ? view : null;
    });
  }

  async creation() {
    const view = await this.whole();
    assert.ok(view.kind === "creation");
    return view;
  }

  async signIn() {
    const view = await this.whole();
    assert.ok(view.kind === "sign-in");
    return view;
  }

  press(press: PressOfThePerson) {
    this.said.length = 0;
    this.port.postMessage({ type: "press", press });
  }

  async keepAt(entry: string | null) {
    const { places } = await this.creation();
    const place = places.find((each) => each.entry === entry);
    assert.ok(place, `the question offers ${entry}`);
    this.press({ kind: "keep", entry, held: place.held });
  }

  async keep() {
    await this.keepAt((await this.creation()).chosen);
  }

  async signInWith(at: PlaceOfAnAccount) {
    const account = (await this.signIn()).accounts[at];
    assert.ok(account);
    this.press({
      kind: "sign-in",
      entry: account.entry,
      credential: account.credential,
    });
  }

  answer() {
    return eventually("the question is told something", () => this.said[0]);
  }
}

export async function keptBy(asked: VaultPasskeyCall) {
  const call = callOf(asked);
  await (await call.question()).keep();
  return call.registered();
}
