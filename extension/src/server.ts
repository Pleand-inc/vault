import { bytesOfAPublicKey } from "chrome-vault/src/account-keys";
import type {
  PublicKeysOfADevice,
  Wrapping,
} from "chrome-vault/src/account-keys";
import { base64UrlOf, bytesOfTheServer } from "chrome-vault/src/base64url";
import type { Bytes } from "chrome-vault/src/crypto";
import { signatureBy } from "chrome-vault/src/device-keys";
import type { KeyPairsOfADevice } from "chrome-vault/src/device-keys";
import {
  secondSince1970,
  version,
  versionAnswered,
} from "chrome-vault/src/kinds-of-numbers";
import type {
  Moment,
  SecondSince1970,
  Version,
} from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import { settingsOfTheServer } from "chrome-vault/src/server-settings";
import type { ServerOfAConnection } from "chrome-vault/src/server-settings";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";

export interface WayToAServer {
  fetch: typeof fetch;
  now: () => Moment;
}

export interface Server extends WayToAServer {
  settings: ServerOfAConnection;
}

export interface Ticket {
  by: "ticket";
  ticket: string;
}

export interface SigningDevice {
  by: "device";
  person: string;
  device: string;
  keyPairs: KeyPairsOfADevice;
  signedAt: SecondSince1970;
}

type Caller = { by: "nobody" } | Ticket | SigningDevice;

interface Asked {
  method: "GET" | "POST" | "PUT" | "DELETE";
  path: string;
  body?: unknown;
}

export interface Letter {
  method: Asked["method"];
  path: string;
  text: string | undefined;
}

export type StatusOfAnAnswer =
  | 200
  | 201
  | 202
  | 204
  | 401
  | 403
  | 404
  | 409
  | 429;

interface Forms<
  Form extends z.ZodType,
  Taken extends StatusOfAnAnswer,
  Refused extends StatusOfAnAnswer,
> {
  form: Form;
  taken: readonly Taken[];
  refused: readonly Refused[];
}

export interface NewDevice {
  proof: Bytes;
  publicKeys: PublicKeysOfADevice;
  description: Bytes;
  seal: Bytes;
}

export interface NewWrapping {
  replaces: string | null;
  wrapping: Wrapping;
}

export interface NewPasskeyWrapping {
  credential: Bytes;
  rpId: string;
  wrapping: Wrapping;
}

export interface NewVersionOfAnEntry {
  id: string;
  version: Version;
  deleted: boolean;
  ciphertext: Bytes;
}

const identifier = z.string().min(1);

export const momentOfTheServer = z.iso
  .datetime()
  .transform((text) => new Date(text));

const ticketOfTheServer = z.object({ ticket: z.string().min(1) });

const wrappingOfTheServer = z.object({
  id: identifier,
  kind: z.string(),
  salt: bytesOfTheServer,
  wrappedKey: bytesOfTheServer,
  credential: bytesOfTheServer.optional().catch(undefined),
  rpId: z.string().optional().catch(undefined),
});

const keysOfTheServer = z.object({
  keys: z.array(wrappingOfTheServer),
  hasProof: z.boolean(),
});

const addedDevice = z.object({ person: identifier, device: identifier });

const deviceOfTheServer = z.object({
  id: identifier,
  encryptionPublicKey: bytesOfTheServer,
  signaturePublicKey: bytesOfTheServer.refine(
    (bytes) => bytes.length === bytesOfAPublicKey,
  ),
  description: bytesOfTheServer,
  seal: bytesOfTheServer,
  createdAt: momentOfTheServer,
  endedAt: momentOfTheServer.nullable(),
});

const devicesOfTheServer = z.object({ devices: z.array(deviceOfTheServer) });

const putWrapping = z.object({ id: identifier });

const entryOfTheServer = z.object({
  id: identifier,
  version: z.unknown().refine(version.is),
  deleted: z.boolean(),
});

const entriesOfTheServer = z.object({ entries: z.array(entryOfTheServer) });

const ciphertextsOfTheServer = z.object({
  entries: z.array(entryOfTheServer.extend({ ciphertext: bytesOfTheServer })),
});

const putEntry = z.object({
  version: z.unknown().refine(versionAnswered.is),
  deleted: z.boolean(),
});

const refusal = z.object({ time: z.unknown().refine(secondSince1970.is) });

export const refusalForAReason = z.union([
  z
    .object({ error: z.object({ code: z.string() }) })
    .transform(({ error }) => ({ reason: error.code })),
  z.object({ reason: z.string() }),
]);

export const statusOfAskedTooOften = 429;

export type WrappingOfTheServer = z.infer<typeof wrappingOfTheServer>;

export type DeviceOfTheServer = z.infer<typeof deviceOfTheServer>;

export const secondsOf = (way: WayToAServer) =>
  secondSince1970.of(Math.floor(plain(way.now()) / 1000));

async function hashOf(text: string) {
  return base64UrlOf(
    new Uint8Array(
      await globalThis.crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(text),
      ),
    ),
  );
}

export async function headersOfADevice(
  server: Server,
  device: SigningDevice,
  letter: Letter,
) {
  const time = String(plain(device.signedAt));
  const signed = [
    server.settings.address,
    letter.method,
    letter.path,
    time,
    await hashOf(letter.text ?? ""),
  ].join("\n");
  return {
    "vault-person": device.person,
    "vault-device": device.device,
    "vault-time": time,
    "vault-signature": base64UrlOf(await signatureBy(device.keyPairs, signed)),
  };
}

async function headersOf(server: Server, caller: Caller, letter: Letter) {
  if (caller.by === "ticket")
    return new Headers({ authorization: `Bearer ${caller.ticket}` as const });
  if (caller.by === "device")
    return new Headers(await headersOfADevice(server, caller, letter));
  return new Headers();
}

async function headersOfTheLetter(
  server: Server,
  caller: Caller,
  letter: Letter,
) {
  const headers = await headersOf(server, caller, letter);
  if (letter.text !== undefined)
    headers.set("content-type", "application/json");
  return headers;
}

export async function answeredTo(server: Server, caller: Caller, asked: Asked) {
  const letter = {
    method: asked.method,
    path: asked.path,
    text: asked.body === undefined ? undefined : JSON.stringify(asked.body),
  } satisfies Letter;
  try {
    return await server.fetch(
      `${server.settings.address}${letter.path}` as const,
      {
        method: letter.method,
        headers: await headersOfTheLetter(server, caller, letter),
        body: letter.text,
      },
    );
  } catch {
    return null;
  }
}

const longestWaitForAnAnswer = milliseconds.of(10_000);

async function readToItsEnd(response: Response) {
  const bytes = await response.arrayBuffer();
  return new Response(bytes.byteLength === 0 ? null : bytes, {
    status: response.status,
    headers: response.headers,
  });
}

export class WayWithALimit implements WayToAServer {
  gotAnAnswer = false;
  readonly now: WayToAServer["now"];
  private readonly way: WayToAServer;
  private readonly limit = new AbortController();
  private readonly timer: ReturnType<typeof setTimeout>;

  constructor(way: WayToAServer, longestWait = longestWaitForAnAnswer) {
    this.way = way;
    this.now = way.now;
    this.timer = setTimeout(() => this.limit.abort(), plain(longestWait));
  }

  readonly fetch = async (...[address, letter]: Parameters<typeof fetch>) => {
    this.gotAnAnswer = false;
    const answer = await readToItsEnd(
      await this.way.fetch(address, { ...letter, signal: this.limit.signal }),
    );
    this.gotAnAnswer = true;
    return answer;
  };

  close() {
    clearTimeout(this.timer);
  }
}

async function bodyOf(response: Response) {
  try {
    return z.unknown().parse(await response.json());
  } catch {
    return undefined;
  }
}

function timeIn(body: unknown) {
  const read = refusal.safeParse(body);
  return read.success ? read.data.time : null;
}

export async function readAs<
  Form extends z.ZodType,
  Taken extends StatusOfAnAnswer,
  Refused extends StatusOfAnAnswer,
>(response: Response | null, forms: Forms<Form, Taken, Refused>) {
  if (response === null || response.status === 503)
    return { kind: "away" } as const;
  const body = await bodyOf(response);
  const refused = [...forms.refused, statusOfAskedTooOften].find(
    (status) => status === response.status,
  );
  if (refused !== undefined)
    return { kind: "refused", status: refused, time: timeIn(body) } as const;
  const taken = forms.taken.find((status) => status === response.status);
  if (taken === undefined) return { kind: "unfit" } as const;
  const read = forms.form.safeParse(body);
  if (!read.success) return { kind: "unfit" } as const;
  return { kind: "taken", status: taken, body: read.data } as const;
}

export type Answer = Awaited<ReturnType<typeof readAs>>;

export type AnswerNotTaken = Exclude<Answer, { kind: "taken" }>;

async function answerWithTheSettings(way: WayToAServer, address: string) {
  try {
    return await way.fetch(`${address}/api/settings`, {
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
    });
  } catch {
    return null;
  }
}

export async function settingsAt(way: WayToAServer, address: string) {
  const response = await answerWithTheSettings(way, address);
  if (response?.status !== 200) return null;
  const read = settingsOfTheServer.safeParse(await bodyOf(response));
  return read.success && read.data.address === address ? read.data : null;
}

export async function askForACode(server: Server, email: string) {
  return readAs(
    await answeredTo(
      server,
      { by: "nobody" },
      { method: "POST", path: "/api/codes", body: { email } },
    ),
    { form: z.unknown(), taken: [202], refused: [] },
  );
}

export async function ticketFor(server: Server, email: string, code: string) {
  return readAs(
    await answeredTo(
      server,
      { by: "nobody" },
      { method: "POST", path: "/api/tickets", body: { email, code } },
    ),
    { form: ticketOfTheServer, taken: [201], refused: [401] },
  );
}

export async function keysOf(server: Server, caller: Ticket | SigningDevice) {
  return readAs(
    await answeredTo(server, caller, { method: "GET", path: "/api/keys" }),
    { form: keysOfTheServer, taken: [200], refused: [401] },
  );
}

export async function addADevice(
  server: Server,
  ticket: Ticket,
  device: NewDevice,
) {
  return readAs(
    await answeredTo(server, ticket, {
      method: "POST",
      path: "/api/devices",
      body: {
        proof: base64UrlOf(device.proof),
        encryptionPublicKey: base64UrlOf(device.publicKeys.encryption),
        signaturePublicKey: base64UrlOf(device.publicKeys.signature),
        description: base64UrlOf(device.description),
        seal: base64UrlOf(device.seal),
      },
    }),
    { form: addedDevice, taken: [201, 200], refused: [401, 403, 409] },
  );
}

export async function devicesOf(server: Server, device: SigningDevice) {
  return readAs(
    await answeredTo(server, device, { method: "GET", path: "/api/devices" }),
    { form: devicesOfTheServer, taken: [200], refused: [401] },
  );
}

export async function endADevice(
  server: Server,
  device: SigningDevice,
  ended: string,
) {
  return readAs(
    await answeredTo(server, device, {
      method: "POST",
      path: `/api/devices/${encodeURIComponent(ended)}:end` as const,
    }),
    { form: z.unknown(), taken: [200], refused: [401, 404] },
  );
}

export async function putAWrapping(
  server: Server,
  device: SigningDevice,
  put: NewWrapping,
) {
  return readAs(
    await answeredTo(server, device, {
      method: "PUT",
      path: "/api/keys/recovery",
      body: {
        replaces: put.replaces,
        salt: base64UrlOf(put.wrapping.salt),
        wrappedKey: base64UrlOf(put.wrapping.wrappedKey),
      },
    }),
    { form: putWrapping, taken: [200], refused: [401, 409] },
  );
}

export async function putAOneTimeWrapping(
  server: Server,
  device: SigningDevice,
  wrapping: Wrapping,
) {
  return readAs(
    await answeredTo(server, device, {
      method: "PUT",
      path: "/api/keys/admission",
      body: {
        salt: base64UrlOf(wrapping.salt),
        wrappedKey: base64UrlOf(wrapping.wrappedKey),
      },
    }),
    { form: z.unknown(), taken: [200], refused: [401] },
  );
}

export async function takeTheOneTimeWrappingBack(
  server: Server,
  device: SigningDevice,
) {
  return readAs(
    await answeredTo(server, device, {
      method: "DELETE",
      path: "/api/keys/admission",
    }),
    { form: z.unknown(), taken: [200], refused: [401] },
  );
}

export async function leaveAPasskeyWrapping(
  server: Server,
  device: SigningDevice,
  left: NewPasskeyWrapping,
) {
  return readAs(
    await answeredTo(server, device, {
      method: "POST",
      path: "/api/keys/passkeys",
      body: {
        credential: base64UrlOf(left.credential),
        rpId: left.rpId,
        salt: base64UrlOf(left.wrapping.salt),
        wrappedKey: base64UrlOf(left.wrapping.wrappedKey),
      },
    }),
    { form: z.unknown(), taken: [201, 200], refused: [401] },
  );
}

export async function takeAPasskeyWrappingAway(
  server: Server,
  device: SigningDevice,
  wrapping: string,
) {
  return readAs(
    await answeredTo(server, device, {
      method: "DELETE",
      path: `/api/keys/passkeys/${encodeURIComponent(wrapping)}` as const,
    }),
    { form: z.unknown(), taken: [200], refused: [401] },
  );
}

export async function entriesOf(server: Server, device: SigningDevice) {
  return readAs(
    await answeredTo(server, device, { method: "GET", path: "/api/entries" }),
    { form: entriesOfTheServer, taken: [200], refused: [401] },
  );
}

export async function ciphertextsOf(
  server: Server,
  device: SigningDevice,
  identifiers: string[],
) {
  return readAs(
    await answeredTo(server, device, {
      method: "GET",
      path: `/api/entries?${new URLSearchParams(
        identifiers.map((each) => ["id", each]),
      ).toString()}` as const,
    }),
    { form: ciphertextsOfTheServer, taken: [200], refused: [401] },
  );
}

export async function putAnEntry(
  server: Server,
  device: SigningDevice,
  put: NewVersionOfAnEntry,
) {
  return readAs(
    await answeredTo(server, device, {
      method: "PUT",
      path: `/api/entries/${encodeURIComponent(put.id)}` as const,
      body: {
        version: put.version,
        deleted: put.deleted,
        ciphertext: base64UrlOf(put.ciphertext),
      },
    }),
    { form: putEntry, taken: [200], refused: [401, 409] },
  );
}
