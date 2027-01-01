import { createHash, randomInt, randomUUID } from "node:crypto";

import { bytesOfBase64Url } from "chrome-vault/src/base64url";
import {
  countOfBytes,
  moment,
  secondSince1970,
  version as versionKind,
} from "chrome-vault/src/kinds-of-numbers";
import type {
  CountOfBytes,
  Moment,
  SecondSince1970,
  Version,
} from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import type { SettingsOfTheServer } from "chrome-vault/src/server-settings";
import { permissionsOfTheTests } from "chrome-vault/test/fake-allowed-keys";
import type {
  DayOfUsesOfTheFake,
  PermissionOfTheFake,
} from "chrome-vault/test/fake-allowed-keys";
import { approvalsOfTheTests } from "chrome-vault/test/fake-approvals";
import type { ApprovalOfTheFake } from "chrome-vault/test/fake-approvals";
import { askingDevicesOfTheTests } from "chrome-vault/test/fake-asking-devices";
import type { AskingDeviceOfTheFake } from "chrome-vault/test/fake-asking-devices";
import {
  companiesOfTheTests,
  isTooLargeForACompany,
} from "chrome-vault/test/fake-companies";
import { toldOfTheOffers } from "chrome-vault/test/fake-offered-keys";
import type { OfferOfTheFake } from "chrome-vault/test/fake-offered-keys";
import { settingsOfTheKeysOfTheTests } from "chrome-vault/test/fake-settings-of-the-keys";
import { kindOf, plain } from "code-checks/values/kind";
import type { Kind } from "code-checks/values/kind";
import { count, finite } from "code-checks/values/sets";
import type { Milliseconds } from "code-checks/values/time";

export const millisecondsMoved = kindOf(["millisecondsMoved"], finite);

type MillisecondsMoved = Kind<typeof millisecondsMoved>;

export interface DeviceOfTheFake {
  id: string;
  encryptionPublicKey: string;
  signaturePublicKey: string;
  description: string;
  seal: string;
  createdAt: Date;
  endedAt: Date | null;
}

export interface WrappingOfTheFake {
  id: string;
  kind: string;
  salt: string;
  wrappedKey: string;
  credential?: string;
  rpId?: string;
}

export interface OneTimeWrappingOfTheFake extends Pick<
  WrappingOfTheFake,
  "salt" | "wrappedKey"
> {
  until: Moment;
}

export interface EntryOfTheFake {
  version: Version;
  deleted: boolean;
  ciphertext: string;
  changedAt: Date;
}

export interface PersonOfTheFake {
  id: string;
  hashOfTheProof: string | null;
  devices: DeviceOfTheFake[];
  askingDevices: AskingDeviceOfTheFake[];
  approvals: ApprovalOfTheFake[];
  permissions: PermissionOfTheFake[];
  offers: OfferOfTheFake[];
  usesAtTheComputers: DayOfUsesOfTheFake[];
  wrappings: WrappingOfTheFake[];
  oneTimeWrappings: Map<DeviceOfTheFake["id"], OneTimeWrappingOfTheFake>;
  entries: Map<string, EntryOfTheFake>;
}

export interface AskedOfTheFake {
  address: string;
  method: string;
  path: string;
  headers: Headers;
  text: string;
}

export type StatusOfTheTests =
  | 200
  | 201
  | 202
  | 204
  | 302
  | 400
  | 401
  | 403
  | 404
  | 409
  | 413
  | 418
  | 429
  | 500
  | 503;

export type Plan =
  | { kind: "lost"; acting: boolean }
  | {
      kind: "answer";
      acting: boolean;
      status: StatusOfTheTests;
      body: unknown;
    };

interface Told {
  status: StatusOfTheTests;
  body: unknown;
}

const millisecondsOfATicket = 10 * 60 * 1000;
const millisecondsOfAOneTimeWrapping = 10 * 60 * 1000;
const millisecondsBeforeACredentialReturns = 10 * 60 * 1000;
const secondsOfASignature = 5 * 60;

const codeAsked = z.object({ email: z.string() });
const ticketAsked = z.object({ email: z.string(), code: z.string() });
const deviceAsked = z.object({
  proof: z.string(),
  encryptionPublicKey: z.string(),
  signaturePublicKey: z.string(),
  description: z.string(),
  seal: z.string(),
});
const wrappingAsked = z.object({
  replaces: z.string().nullable(),
  salt: z.string(),
  wrappedKey: z.string(),
});
const oneTimeWrappingAsked = wrappingAsked.omit({ replaces: true });

const mostEntriesAtOnce = 40;
const mostBytesOfABody = 128 * 1024;
const greatestVersion = 2_147_483_647;

const versionOfTheServer = kindOf(
  ["versionAnswered", "version", "versionOfTheServer"],
  {
    names: count.names,
    holds: (value) => versionKind.is(value) && value <= greatestVersion,
  },
);

const identifiersAsked = z.strictObject({
  id: z.array(z.uuid()).max(mostEntriesAtOnce),
});
const versionAsked = z
  .strictObject({
    version: z.unknown().refine(versionOfTheServer.is),
    deleted: z.boolean(),
    ciphertext: z.string().refine((text) => {
      const length = bytesOfBase64Url(text)?.length ?? 0;
      return length >= 1 && length <= 65_536;
    }),
  })
  .refine(({ version, deleted }) => plain(version) > 1 || !deleted);

const hashOf = (text: string) =>
  createHash("sha256").update(text).digest("base64url");

const lengthOf = (text: string) => bytesOfBase64Url(text)?.length ?? -1;

const bytesUpTo = (most: CountOfBytes) =>
  z
    .string()
    .refine((text) => lengthOf(text) >= 1 && lengthOf(text) <= plain(most));

const passkeyAsked = z.strictObject({
  credential: bytesUpTo(countOfBytes.of(1023)),
  rpId: z.string().regex(/^[a-z\d-]{1,63}(?:\.[a-z\d-]{1,63})*$/u),
  salt: bytesUpTo(countOfBytes.of(1024)),
  wrappedKey: bytesUpTo(countOfBytes.of(1024)),
});

export const settingsOfTheTests = {
  address: "https://vault.company.example",
  name: "보기 회사",
  mailDomain: "company.example",
  passkeyDomain: "vault.example.test",
} satisfies SettingsOfTheServer;

export const secondAddressOfTheTests = "https://vault-2.company.example";

export const fitsTheLine = (named: string, line: string) =>
  named.endsWith("*") ? line.startsWith(named.slice(0, -1)) : line === named;

const refusedForAReason = z.looseObject({ reason: z.string() });

const errorOf = (code: string) => ({
  code,
  message: "The server refused the request.",
});

export const refusalsFor = (reason: string) => [
  { reason },
  { error: errorOf(reason) },
  { error: errorOf(reason), reason },
];

function withAnError(body: unknown) {
  const refused = refusedForAReason.safeParse(body);
  return refused.success
    ? { error: errorOf(refused.data.reason), ...refused.data }
    : body;
}

const isMailedAt = (email: string, domain?: string) =>
  domain === undefined || email.endsWith(`@${domain}`);

export function serverOfTheTests(given: Partial<SettingsOfTheServer> = {}) {
  const settings = {
    ...settingsOfTheTests,
    ...given,
  } satisfies SettingsOfTheServer;
  const addresses = [settings.address];
  const people = new Map<string, PersonOfTheFake>();
  const codes = new Map<string, string>();
  const tickets = new Map<string, { email: string; until: Moment }>();
  const asked = new Array<AskedOfTheFake>();
  const plans = new Array<{ request: string; plan: Plan }>();
  const lastAdmissions = new Map<DeviceOfTheFake["id"], SecondSince1970>();
  const credentialsTakenAway = new Map<string, Moment>();
  let time = Date.parse("2026-12-22T03:00:00Z");
  let wordsOfTheShops: string[] | null;
  wordsOfTheShops = [];

  const seconds = () => Math.floor(time / 1000);

  const companies = companiesOfTheTests({
    people,
    nextMoment: () => {
      time += 1;
      return new Date(time);
    },
  });

  const settingsOfTheKeys = settingsOfTheKeysOfTheTests(companies.companiesOf);

  const askingDevices = askingDevicesOfTheTests({
    people,
    now: () => new Date(time),
  });

  const approvals = approvalsOfTheTests({ now: () => new Date(time) });

  const permissions = permissionsOfTheTests(() => new Date(time));

  const notRecognized = () =>
    ({
      status: 401,
      body: { reason: "not-recognized", time: seconds() },
    }) satisfies Told;

  const doesNotFit = { status: 400, body: { reason: "does-not-fit" } };

  function personOf(email: string) {
    const known = people.get(email);
    if (known) return known;
    const person = {
      id: randomUUID(),
      hashOfTheProof: null,
      devices: [],
      askingDevices: [],
      approvals: [],
      permissions: [],
      offers: [],
      usesAtTheComputers: [],
      wrappings: [],
      oneTimeWrappings: new Map<
        DeviceOfTheFake["id"],
        OneTimeWrappingOfTheFake
      >(),
      entries: new Map<string, EntryOfTheFake>(),
    } satisfies PersonOfTheFake;
    people.set(email, person);
    return person;
  }

  function personOfTheTicket(request: AskedOfTheFake) {
    const ticket = tickets.get(
      (request.headers.get("authorization") ?? "").replace(/^Bearer /u, ""),
    );
    if (!ticket || plain(ticket.until) <= time) return null;
    return personOf(ticket.email);
  }

  async function signatureHolds(
    request: AskedOfTheFake,
    device: Pick<DeviceOfTheFake, "signaturePublicKey">,
  ) {
    const signature = bytesOfBase64Url(
      request.headers.get("vault-signature") ?? "",
    );
    const publicKey = bytesOfBase64Url(device.signaturePublicKey);
    if (signature === null || publicKey === null) return false;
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
      new TextEncoder().encode(
        [
          request.address,
          request.method,
          request.path,
          request.headers.get("vault-time") ?? "",
          hashOf(request.text),
        ].join("\n"),
      ),
    );
  }

  async function signerOf<
    Signer extends DeviceOfTheFake | AskingDeviceOfTheFake,
  >(request: AskedOfTheFake, devicesOf: (person: PersonOfTheFake) => Signer[]) {
    const person = [...people.values()].find(
      (each) => each.id === request.headers.get("vault-person"),
    );
    const device =
      person &&
      devicesOf(person).find(
        (each) =>
          each.id === request.headers.get("vault-device") &&
          each.endedAt === null,
      );
    const signedAt = Number(request.headers.get("vault-time"));
    if (!person || !device) return null;
    if (!(Math.abs(signedAt - seconds()) <= secondsOfASignature)) return null;
    return (await signatureHolds(request, device)) ? { person, device } : null;
  }

  function mailACode(request: AskedOfTheFake) {
    const read = codeAsked.safeParse(JSON.parse(request.text));
    if (!read.success) return doesNotFit;
    if (isMailedAt(read.data.email, settings.mailDomain))
      codes.set(read.data.email, String(randomInt(100_000, 1_000_000)));
    return { status: 202, body: {} };
  }

  function giveATicket(request: AskedOfTheFake) {
    const read = ticketAsked.safeParse(JSON.parse(request.text));
    if (!read.success) return doesNotFit;
    if (codes.get(read.data.email) !== read.data.code) return notRecognized();
    codes.delete(read.data.email);
    const ticket = randomUUID();
    tickets.set(ticket, {
      email: read.data.email,
      until: moment.of(time + millisecondsOfATicket),
    });
    personOf(read.data.email);
    return { status: 201, body: { ticket } };
  }

  const oneTimeWrappingsOf = (person: PersonOfTheFake) =>
    [...person.oneTimeWrappings]
      .filter(([, wrapping]) => plain(wrapping.until) > time)
      .map(
        ([device, { salt, wrappedKey }]) =>
          ({
            id: device,
            kind: "admission",
            salt,
            wrappedKey,
          }) satisfies WrappingOfTheFake,
      );

  const keysOf = (person: PersonOfTheFake) => ({
    status: 200,
    body: {
      keys: [...person.wrappings, ...oneTimeWrappingsOf(person)],
      hasProof: person.hashOfTheProof !== null,
    },
  });

  function deviceWithTheKeysOf(added: z.infer<typeof deviceAsked>) {
    return [...people.values()]
      .flatMap((person) => person.devices)
      .find(
        (device) =>
          device.encryptionPublicKey === added.encryptionPublicKey &&
          device.signaturePublicKey === added.signaturePublicKey,
      );
  }

  function addADevice(person: PersonOfTheFake, request: AskedOfTheFake) {
    const read = deviceAsked.safeParse(JSON.parse(request.text));
    if (
      !read.success ||
      lengthOf(read.data.proof) !== 32 ||
      lengthOf(read.data.signaturePublicKey) !== 65
    )
      return doesNotFit;
    person.hashOfTheProof ??= hashOf(read.data.proof);
    if (person.hashOfTheProof !== hashOf(read.data.proof))
      return { status: 403, body: { reason: "another-proof" } };
    const same = deviceWithTheKeysOf(read.data);
    if (same?.endedAt === null)
      return { status: 200, body: { person: person.id, device: same.id } };
    if (same) return { status: 409, body: { reason: "keys-are-taken" } };
    const device = {
      id: randomUUID(),
      encryptionPublicKey: read.data.encryptionPublicKey,
      signaturePublicKey: read.data.signaturePublicKey,
      description: read.data.description,
      seal: read.data.seal,
      createdAt: new Date(time),
      endedAt: null,
    } satisfies DeviceOfTheFake;
    person.devices.push(device);
    person.oneTimeWrappings.clear();
    return { status: 201, body: { person: person.id, device: device.id } };
  }

  function endADevice(person: PersonOfTheFake, identifier: string) {
    const device = person.devices.find((each) => each.id === identifier);
    if (!device) return { status: 404, body: { reason: "not-found" } };
    device.endedAt ??= new Date(time);
    askingDevices.endThoseAddedBy(person, device.id);
    person.oneTimeWrappings.delete(device.id);
    return { status: 200, body: { id: device.id, endedAt: device.endedAt } };
  }

  function isLaterThanTheLastAdmission(
    device: DeviceOfTheFake,
    request: AskedOfTheFake,
  ) {
    const signedAt = secondSince1970.of(
      Number(request.headers.get("vault-time")),
    );
    const last = lastAdmissions.get(device.id);
    if (last !== undefined && signedAt <= last) return false;
    lastAdmissions.set(device.id, signedAt);
    return true;
  }

  function putAOneTimeWrapping(
    person: PersonOfTheFake,
    device: DeviceOfTheFake,
    request: AskedOfTheFake,
  ) {
    const read = oneTimeWrappingAsked.safeParse(JSON.parse(request.text));
    if (!read.success) return doesNotFit;
    if (isLaterThanTheLastAdmission(device, request))
      person.oneTimeWrappings.set(device.id, {
        salt: read.data.salt,
        wrappedKey: read.data.wrappedKey,
        until: moment.of(time + millisecondsOfAOneTimeWrapping),
      });
    return { status: 200, body: null };
  }

  function takeTheOneTimeWrappingBack(
    person: PersonOfTheFake,
    device: DeviceOfTheFake,
    request: AskedOfTheFake,
  ) {
    if (isLaterThanTheLastAdmission(device, request))
      person.oneTimeWrappings.delete(device.id);
    return { status: 200, body: null };
  }

  function leaveAPasskey(person: PersonOfTheFake, request: AskedOfTheFake) {
    const read = passkeyAsked.safeParse(JSON.parse(request.text));
    if (!read.success) return doesNotFit;
    const { credential } = read.data;
    const standing = person.wrappings.find(
      (each) => each.credential === credential,
    );
    if (standing) return { status: 200, body: { id: standing.id } };
    const until = credentialsTakenAway.get(`${person.id}/${credential}`);
    if (until !== undefined && plain(until) > time)
      return { status: 409, body: { reason: "taken-away" } };
    const wrapping = {
      id: randomUUID(),
      kind: "passkey",
      ...read.data,
    } satisfies WrappingOfTheFake;
    person.wrappings.push(wrapping);
    return { status: 201, body: { id: wrapping.id } };
  }

  function takeAPasskeyAway(person: PersonOfTheFake, identifier: string) {
    if (!z.uuid().safeParse(identifier).success)
      return { status: 404, body: { reason: "not-found" } };
    const taken = person.wrappings.find(
      (each) => each.kind === "passkey" && each.id === identifier,
    );
    if (taken) {
      person.wrappings.splice(person.wrappings.indexOf(taken), 1);
      credentialsTakenAway.set(
        `${person.id}/${taken.credential}`,
        moment.of(time + millisecondsBeforeACredentialReturns),
      );
    }
    return { status: 200, body: null };
  }

  function putAWrapping(person: PersonOfTheFake, request: AskedOfTheFake) {
    const read = wrappingAsked.safeParse(JSON.parse(request.text));
    if (!read.success) return doesNotFit;
    const replaced = person.wrappings.findIndex(
      (each) => each.kind === "recovery" && each.id === read.data.replaces,
    );
    if (read.data.replaces !== null && replaced === -1)
      return { status: 409, body: { reason: "another-wrapping" } };
    if (replaced !== -1) person.wrappings.splice(replaced, 1);
    if (person.wrappings.some((each) => each.kind === "recovery"))
      return { status: 409, body: { reason: "another-wrapping" } };
    const wrapping = {
      id: randomUUID(),
      kind: "recovery",
      salt: read.data.salt,
      wrappedKey: read.data.wrappedKey,
    } satisfies WrappingOfTheFake;
    person.wrappings.push(wrapping);
    return { status: 200, body: { id: wrapping.id } };
  }

  const listed = (person: PersonOfTheFake, identifiers?: string[]) =>
    [...person.entries]
      .filter(([id]) => identifiers?.includes(id) ?? true)
      .toSorted(([one], [other]) => (one < other ? -1 : 1));

  function entriesOf(person: PersonOfTheFake, query: string | undefined) {
    if (query === undefined)
      return {
        status: 200,
        body: {
          entries: listed(person).map(([id, entry]) => ({
            id,
            version: entry.version,
            deleted: entry.deleted,
            changedAt: entry.changedAt,
          })),
        },
      };
    const names = new URLSearchParams(query);
    const read = identifiersAsked.safeParse(
      Object.fromEntries(
        [...new Set(names.keys())].map((name) => [name, names.getAll(name)]),
      ),
    );
    if (!read.success) return doesNotFit;
    return {
      status: 200,
      body: {
        entries: listed(person, read.data.id).map(([id, entry]) => ({
          id,
          ...entry,
        })),
      },
    };
  }

  function writeAnEntry(
    person: PersonOfTheFake,
    identifier: string,
    request: AskedOfTheFake,
  ) {
    if (new TextEncoder().encode(request.text).length > mostBytesOfABody)
      return { status: 413, body: { reason: "too-large" } };
    const read = versionAsked.safeParse(JSON.parse(request.text));
    if (!read.success || !z.uuid().safeParse(identifier).success)
      return doesNotFit;
    const id = identifier.toLowerCase();
    const kept = person.entries.get(id);
    const versionKept = kept === undefined ? 0 : plain(kept.version);
    const isDeleted = kept?.deleted ?? false;
    if (versionKept !== plain(read.data.version) - 1 || isDeleted)
      return {
        status: 409,
        body: {
          reason: "another-version",
          version: versionKept,
          deleted: isDeleted,
        },
      };
    person.entries.set(id, { ...read.data, changedAt: new Date(time) });
    return {
      status: 200,
      body: { version: read.data.version, deleted: read.data.deleted },
    };
  }

  async function toldByADevice(request: AskedOfTheFake, line: string) {
    if (isTooLargeForACompany(request))
      return { status: 413, body: { reason: "too-large" } };
    const asking = await signerOf(request, ({ askingDevices: all }) => all);
    if (asking)
      return (
        approvals.toldToAnAskingDevice({
          person: asking.person,
          askingDevice: asking.device,
          line,
          text: request.text,
        }) ?? notRecognized()
      );
    const signer = await signerOf(request, ({ devices }) => devices);
    if (!signer) return notRecognized();
    const { person, device } = signer;
    const toldOfTheCompanies = companies.told({
      person,
      device,
      method: request.method,
      path: request.path,
      text: request.text,
    });
    if (toldOfTheCompanies !== null) return toldOfTheCompanies;
    const askedForTheCommands = { person, device, line, text: request.text };
    const toldOfTheCommands =
      askingDevices.told(askedForTheCommands) ??
      permissions.told(askedForTheCommands) ??
      toldOfTheOffers(askedForTheCommands) ??
      approvals.told(askedForTheCommands);
    if (toldOfTheCommands !== null) return toldOfTheCommands;
    const [path = "", query] = request.path.split("?");
    if (request.method === "GET" && path === "/api/entries")
      return entriesOf(person, query);
    const written = /^PUT \/api\/entries\/([^/?]+)$/u.exec(line)?.[1];
    if (written !== undefined) return writeAnEntry(person, written, request);
    if (line === "GET /api/words-of-the-shops" && wordsOfTheShops !== null)
      return { status: 200, body: { words: wordsOfTheShops } };
    if (line === "GET /api/key-confirmation")
      return { status: 200, body: settingsOfTheKeys.toldTo(person.id) };
    if (line === "GET /api/keys") return keysOf(person);
    if (line === "GET /api/devices")
      return { status: 200, body: { devices: person.devices } };
    if (line === "PUT /api/keys/recovery") return putAWrapping(person, request);
    if (line === "PUT /api/keys/admission")
      return putAOneTimeWrapping(person, device, request);
    if (line === "DELETE /api/keys/admission")
      return takeTheOneTimeWrappingBack(person, device, request);
    if (line === "POST /api/keys/passkeys")
      return leaveAPasskey(person, request);
    const takenAway = /^DELETE \/api\/keys\/passkeys\/([^/?]+)$/u.exec(
      line,
    )?.[1];
    if (takenAway !== undefined) return takeAPasskeyAway(person, takenAway);
    const ended = /^POST \/api\/devices\/([^/:]+):end$/u.exec(line)?.[1];
    if (ended !== undefined) return endADevice(person, ended);
    return { status: 404, body: { reason: "not-found" } };
  }

  async function told(request: AskedOfTheFake) {
    const line = `${request.method} ${request.path}` as const;
    if (line === "GET /api/settings")
      return { status: 200, body: { ...settings, address: request.address } };
    if (line === "POST /api/codes") return mailACode(request);
    if (line === "POST /api/tickets") return giveATicket(request);
    if (!request.headers.has("authorization"))
      return toldByADevice(request, line);
    const person = personOfTheTicket(request);
    if (!person) return notRecognized();
    if (line === "GET /api/keys") return keysOf(person);
    if (line === "POST /api/devices") return addADevice(person, request);
    return notRecognized();
  }

  function planFor(request: AskedOfTheFake) {
    const line = `${request.method} ${request.path}` as const;
    const index = plans.findIndex((each) => fitsTheLine(each.request, line));
    return index === -1 ? undefined : plans.splice(index, 1)[0]?.plan;
  }

  async function answer(request: AskedOfTheFake) {
    const plan = planFor(request);
    const acted = plan?.acting === false ? undefined : await told(request);
    if (plan?.kind === "lost") throw new TypeError("fetch failed");
    if (plan) return plan;
    const { status, body } = acted ?? doesNotFit;
    return { status, body: withAnError(body) };
  }

  return {
    settings,
    addresses,
    asked,
    people,
    companies,
    settingsOfTheKeys,
    personOf,
    now: () => moment.of(time),
    advance(length: Milliseconds | MillisecondsMoved) {
      time += plain(length);
    },
    giveTheWords(words: string[] | null) {
      wordsOfTheShops = words;
    },
    codeMailedTo: (email: string) => codes.get(email),
    next(request: string, plan: Plan) {
      plans.push({ request, plan });
    },
    endTheTickets() {
      tickets.clear();
    },
    askedOf: (request: string) =>
      asked.filter((each) =>
        fitsTheLine(request, `${each.method} ${each.path}`),
      ),
    fetch: async (...sent: Parameters<typeof fetch>) => {
      const request = new Request(...sent);
      const url = new URL(request.url);
      const recorded = {
        address: url.origin,
        method: request.method,
        path: `${url.pathname}${url.search}` as const,
        headers: request.headers,
        text: await request.text(),
      } satisfies AskedOfTheFake;
      asked.push(recorded);
      if (!addresses.includes(url.origin)) throw new TypeError("fetch failed");
      const { status, body } = await answer(recorded);
      return new Response(body === null ? null : JSON.stringify(body), {
        status,
      });
    },
  };
}

export type ServerOfTheTests = ReturnType<typeof serverOfTheTests>;

export function serverAtThisTime(
  ...given: Parameters<typeof serverOfTheTests>
) {
  const server = serverOfTheTests(...given);
  server.advance(millisecondsMoved.of(Date.now() - plain(server.now())));
  return server;
}

export const bytesAskedAs = (text: string) => {
  const bytes = bytesOfBase64Url(text);
  if (bytes === null) throw new Error("not base64url");
  return bytes;
};
