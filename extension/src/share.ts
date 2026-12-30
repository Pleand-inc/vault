import { isConfirmation, isTypeOfAKey } from "chrome-vault/src/asked-keys";
import { b64ToBytes, bytesToB64, open, seal } from "chrome-vault/src/crypto";
import type { Box, Bytes } from "chrome-vault/src/crypto";
import {
  HOST_NAME,
  HostError,
  HostUnavailableError,
} from "chrome-vault/src/host";
import type { HostResponse } from "chrome-vault/src/host";
import { requestToTheHost } from "chrome-vault/src/kinds-of-numbers";
import type { Port, RequestToTheHost } from "chrome-vault/src/kinds-of-numbers";
import { isAPasskeyOfAService } from "chrome-vault/src/passkey-of-a-service";
import { KEY_LEVELS, KEY_SCHEMES } from "chrome-vault/src/vault";
import type { Entry, KeyLevel, KeyScheme } from "chrome-vault/src/vault";

const subtle = globalThis.crypto.subtle;
const utf8 = (s: string) => new TextEncoder().encode(s);
const decode = (b: Bytes) => new TextDecoder().decode(b);

export interface Channel {
  send(bytes: Bytes): Promise<void>;
  recv(): Promise<Bytes>;
}

export class HandshakeError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "HandshakeError";
  }
}

export class RejectedError extends Error {
  constructor() {
    super("받는 쪽이 저장하지 않았어요");
    this.name = "RejectedError";
  }
}

export interface Session {
  sas: string;
  key: CryptoKey;
  transcript: Bytes;
}

export interface SharedEntry extends Pick<
  Entry,
  | "title"
  | "url"
  | "username"
  | "password"
  | "notes"
  | "kind"
  | "scheme"
  | "environment"
  | "level"
  | "type"
  | "confirmation"
> {
  passkey?: unknown;
}

type Frame<Sealed> =
  | { t: "commit"; h: string }
  | { t: "pub"; k: string }
  | { t: "hello"; box: Sealed }
  | { t: "pair"; box: Sealed }
  | { t: "entry"; box: Sealed }
  | { t: "ack" }
  | { t: "reject" }
  | { t: "done" };

type Wire = Frame<Box>;
type Received = Frame<unknown>;
type Tag = Wire["t"];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isBox = (value: unknown): value is Box =>
  isRecord(value) &&
  typeof value.iv === "string" &&
  typeof value.ct === "string";

const textOf = (value: unknown) => (typeof value === "string" ? value : "");

function isReceived(value: unknown): value is Received {
  if (!isRecord(value)) return false;
  switch (value.t) {
    case "commit":
      return typeof value.h === "string";
    case "pub":
      return typeof value.k === "string";
    case "hello":
    case "pair":
    case "entry":
    case "ack":
    case "reject":
    case "done":
      return true;
    default:
      return false;
  }
}

const isOneOf = <T extends Tag>(
  frame: Received,
  expected: readonly T[],
): frame is Extract<Received, { t: T }> =>
  expected.some((tag) => tag === frame.t);

function boxOf(value: unknown) {
  if (!isBox(value)) throw new TypeError("The frame holds no sealed box.");
  return value;
}

async function sendWire(ch: Channel, m: Wire) {
  await ch.send(utf8(JSON.stringify(m)));
}

const UNREADABLE_FRAME = "상대가 보낸 메시지를 읽을 수 없어요";

function expectedFrame<T extends Tag>(value: unknown, expected: readonly T[]) {
  const tag = isRecord(value) ? value.t : undefined;
  if (!expected.some((t) => t === tag))
    throw new HandshakeError(
      `상대가 차례에 맞지 않는 메시지를 보냈어요 (${expected.join("/")} 대신 ${String(tag)})`,
    );
  if (!isReceived(value) || !isOneOf(value, expected))
    throw new HandshakeError(UNREADABLE_FRAME);
  return value;
}

async function recvWire<T extends Tag>(ch: Channel, ...expected: T[]) {
  try {
    return expectedFrame(JSON.parse(decode(await ch.recv())), expected);
  } catch (err) {
    if (err instanceof SyntaxError) throw new HandshakeError(UNREADABLE_FRAME);
    throw err;
  }
}

const ECDH = { name: "ECDH", namedCurve: "P-256" } as const;
const ECDSA = { name: "ECDSA", namedCurve: "P-256" } as const;
const SIGN = { name: "ECDSA", hash: "SHA-256" } as const;

const concat = (...parts: Bytes[]) => {
  const all = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    all.set(p, at);
    at += p.length;
  }
  return all;
};

const sha256 = async (...parts: Bytes[]) =>
  new Uint8Array(await subtle.digest("SHA-256", concat(...parts)));

const equal = (a: Bytes, b: Bytes) =>
  a.length === b.length && a.every((x, i) => x === b[i]);

async function derive(priv: CryptoKey, peerRaw: Bytes, transcript: Bytes) {
  let peer: CryptoKey;
  try {
    peer = await subtle.importKey("raw", peerRaw, ECDH, false, []);
  } catch {
    throw new HandshakeError("상대의 공개키가 올바르지 않아요");
  }
  const shared = new Uint8Array(
    await subtle.deriveBits({ name: "ECDH", public: peer }, priv, 256),
  );
  const base = await subtle.importKey("raw", shared, "HKDF", false, [
    "deriveBits",
    "deriveKey",
  ]);
  const sasBits = new Uint8Array(
    await subtle.deriveBits(
      {
        name: "HKDF",
        hash: "SHA-256",
        salt: transcript,
        info: utf8("chrome-vault/share/sas/v1"),
      },
      base,
      32,
    ),
  );
  const sas = String(
    new DataView(sasBits.buffer).getUint32(0) % 1_000_000,
  ).padStart(6, "0");
  const key = await subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: transcript,
      info: utf8("chrome-vault/share/key/v1"),
    },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
  return { sas, key, transcript } satisfies Session;
}

async function keyPair() {
  const pair = await subtle.generateKey(ECDH, false, ["deriveBits"]);
  return {
    priv: pair.privateKey,
    pub: new Uint8Array(await subtle.exportKey("raw", pair.publicKey)),
  };
}

export async function initiate(ch: Channel) {
  const { priv, pub: pubI } = await keyPair();
  const commit = await sha256(pubI);
  await sendWire(ch, { t: "commit", h: bytesToB64(commit) });
  const pubR = b64ToBytes((await recvWire(ch, "pub")).k);
  await sendWire(ch, { t: "pub", k: bytesToB64(pubI) });
  return derive(priv, pubR, await sha256(commit, pubR, pubI));
}

export async function respond(ch: Channel) {
  const commit = b64ToBytes((await recvWire(ch, "commit")).h);
  const { priv, pub: pubR } = await keyPair();
  await sendWire(ch, { t: "pub", k: bytesToB64(pubR) });
  const pubI = b64ToBytes((await recvWire(ch, "pub")).k);
  if (!equal(await sha256(pubI), commit))
    throw new HandshakeError("상대의 공개키가 먼저 보낸 확인값과 달라요");
  return derive(priv, pubI, await sha256(commit, pubR, pubI));
}

export const formatSas = (sas: string) =>
  `${sas.slice(0, 3)} ${sas.slice(3)}` as const;

export const normalizeSas = (input: string) => input.replace(/\D/g, "");

export interface StoredIdentity {
  spki: string;
  pkcs8: string;
}

export interface Identity {
  id: string;
  spki: Bytes;
  priv: CryptoKey;
}

export async function fingerprint(spki: Bytes) {
  const h = await sha256(spki);
  return [...h.subarray(0, 10)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function generateIdentity() {
  const pair = await subtle.generateKey(ECDSA, true, ["sign", "verify"]);
  return {
    spki: bytesToB64(
      new Uint8Array(await subtle.exportKey("spki", pair.publicKey)),
    ),
    pkcs8: bytesToB64(
      new Uint8Array(await subtle.exportKey("pkcs8", pair.privateKey)),
    ),
  } satisfies StoredIdentity;
}

export async function loadIdentity(stored: StoredIdentity) {
  const spki = b64ToBytes(stored.spki);
  const priv = await subtle.importKey(
    "pkcs8",
    b64ToBytes(stored.pkcs8),
    ECDSA,
    false,
    ["sign"],
  );
  return { id: await fingerprint(spki), spki, priv } satisfies Identity;
}

export type Role = "initiator" | "responder";

const signedBytes = (role: Role, transcript: Bytes) =>
  concat(utf8(`chrome-vault/share/auth/v2/${role}/`), transcript);

const HELLO_AAD = "chrome-vault/share/hello/v2";

const INTENTS = ["send", "pair"] as const;
export type Intent = (typeof INTENTS)[number];
const isIntent = (value: unknown): value is Intent =>
  INTENTS.some((intent) => intent === value);

const PEER_STATUSES = ["ok", "pair", "unknown", "busy"] as const;
export type PeerStatus = (typeof PEER_STATUSES)[number];
const isPeerStatus = (value: unknown): value is PeerStatus =>
  PEER_STATUSES.some((status) => status === value);

export interface HelloBody {
  spki: string;
  name: string;
  sig: string;
  intent?: Intent;
  status?: PeerStatus;
}

export type InitiatorHello = Required<Omit<HelloBody, "status">>;
export type ResponderHello = Required<Omit<HelloBody, "intent">>;

export interface PeerHello {
  id: string;
  spki: Bytes;
  name: string;
  intent?: Intent;
  status?: PeerStatus;
}

export async function signHello(session: Session, me: Identity, role: Role) {
  const sig = new Uint8Array(
    await subtle.sign(SIGN, me.priv, signedBytes(role, session.transcript)),
  );
  return { spki: bytesToB64(me.spki), sig: bytesToB64(sig) } satisfies Pick<
    HelloBody,
    "spki" | "sig"
  >;
}

async function sendHello(ch: Channel, session: Session, body: HelloBody) {
  await sendWire(ch, {
    t: "hello",
    box: await seal(session.key, utf8(JSON.stringify(body)), HELLO_AAD),
  });
}

async function recvHello(ch: Channel, session: Session, peerRole: Role) {
  const { box } = await recvWire(ch, "hello");
  let body: unknown;
  try {
    body = JSON.parse(decode(await open(session.key, boxOf(box), HELLO_AAD)));
  } catch {
    throw new HandshakeError(
      "상대의 인사를 열 수 없어요. 키가 다르거나 중간에 내용이 바뀌었어요",
    );
  }
  if (
    !isRecord(body) ||
    typeof body.spki !== "string" ||
    typeof body.sig !== "string"
  )
    throw new HandshakeError("상대의 인사 형식이 달라요");
  const spki = b64ToBytes(body.spki);
  let pub: CryptoKey;
  try {
    pub = await subtle.importKey("spki", spki, ECDSA, false, ["verify"]);
  } catch {
    throw new HandshakeError("상대의 신원 공개키가 올바르지 않아요");
  }
  if (
    !(await subtle.verify(
      SIGN,
      pub,
      b64ToBytes(body.sig),
      signedBytes(peerRole, session.transcript),
    ))
  ) {
    throw new HandshakeError(
      "상대의 신원 서명이 이 연결과 맞지 않아요. 중간에 다른 기기가 끼어들었을 수 있어요",
    );
  }
  return {
    id: await fingerprint(spki),
    spki,
    name: textOf(body.name).slice(0, 64),
    intent: isIntent(body.intent) ? body.intent : undefined,
    status: isPeerStatus(body.status) ? body.status : undefined,
  } satisfies PeerHello;
}

export async function initiateHello(
  ch: Channel,
  session: Session,
  hello: InitiatorHello,
) {
  await sendHello(ch, session, {
    spki: hello.spki,
    sig: hello.sig,
    name: hello.name,
    intent: hello.intent,
  });
  const peer = await recvHello(ch, session, "responder");
  if (!peer.status)
    throw new HandshakeError("상대가 받을 수 있는지 알려 주지 않았어요");
  return peer;
}

export async function respondHello(
  ch: Channel,
  session: Session,
  answer: (peer: PeerHello) => ResponderHello | Promise<ResponderHello>,
) {
  const peer = await recvHello(ch, session, "initiator");
  const hello = await answer(peer);
  await sendHello(ch, session, {
    spki: hello.spki,
    sig: hello.sig,
    name: hello.name,
    status: hello.status,
  });
  return { peer, status: hello.status };
}

const PAIR_AAD = "chrome-vault/share/pair/v2";

export async function confirmPairing(
  ch: Channel,
  session: Session,
  ok: boolean,
) {
  await sendWire(ch, {
    t: "pair",
    box: await seal(session.key, utf8(JSON.stringify({ ok })), PAIR_AAD),
  });
}

export async function awaitPairing(ch: Channel, session: Session) {
  const { box } = await recvWire(ch, "pair");
  let answer: unknown;
  try {
    answer = JSON.parse(decode(await open(session.key, boxOf(box), PAIR_AAD)));
  } catch {
    throw new HandshakeError("상대의 연결 응답을 열 수 없어요");
  }
  return isRecord(answer) && answer.ok === true;
}

const ENTRY_AAD = "chrome-vault/share/entry/v1";

export async function sendEntry(
  ch: Channel,
  key: CryptoKey,
  entry: SharedEntry,
) {
  const payload = {
    title: entry.title,
    url: entry.url,
    username: entry.username,
    password: entry.password,
    notes: entry.notes,
    kind: entry.kind,
    scheme: entry.scheme,
    environment: entry.environment,
    level: entry.level,
    type: entry.type,
    confirmation: entry.confirmation,
    passkey: entry.passkey,
  } satisfies SharedEntry;
  await sendWire(ch, {
    t: "entry",
    box: await seal(key, utf8(JSON.stringify(payload)), ENTRY_AAD),
  });
  const reply = await recvWire(ch, "ack", "reject");
  if (reply.t === "reject") throw new RejectedError();
}

export async function sendDone(ch: Channel) {
  await sendWire(ch, { t: "done" });
}

export async function receiveNext(ch: Channel, key: CryptoKey) {
  const m = await recvWire(ch, "entry", "done");
  if (m.t === "done") return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(decode(await open(key, boxOf(m.box), ENTRY_AAD)));
  } catch {
    throw new HandshakeError(
      "받은 항목을 열 수 없어요. 키가 다르거나 중간에 내용이 바뀌었어요",
    );
  }
  if (!isRecord(parsed) || typeof parsed.password !== "string")
    throw new HandshakeError("받은 항목의 형식이 달라요");
  return {
    title: textOf(parsed.title),
    url: textOf(parsed.url),
    username: textOf(parsed.username),
    password: parsed.password,
    notes: textOf(parsed.notes),
    ...(parsed.kind === "key" && { kind: parsed.kind }),
    ...(isKeyScheme(parsed.scheme) && { scheme: parsed.scheme }),
    ...(parsed.kind === "key" &&
      isKeyEnvironment(parsed.environment) && {
        environment: parsed.environment,
      }),
    ...(parsed.kind === "key" &&
      isKeyLevel(parsed.level) && { level: parsed.level }),
    ...(parsed.kind === "key" &&
      isTypeOfAKey(parsed.type) && { type: parsed.type }),
    ...(parsed.kind === "key" &&
      isConfirmation(parsed.confirmation) && {
        confirmation: parsed.confirmation,
      }),
    ...(isAPasskeyOfAService(parsed.passkey) && { passkey: parsed.passkey }),
  } satisfies SharedEntry;
}

const isKeyScheme = (value: unknown): value is KeyScheme =>
  KEY_SCHEMES.some((scheme) => scheme === value);

const isKeyLevel = (value: unknown): value is KeyLevel =>
  KEY_LEVELS.some((level) => level === value);

const isKeyEnvironment = (value: unknown): value is string =>
  typeof value === "string" && /^[a-z\d-]{1,32}$/u.test(value);

export function entryAsReceived(entry: SharedEntry, from: string, now: string) {
  return {
    id: crypto.randomUUID(),
    ...entry,
    receivedFrom: from,
    receivedAt: now,
    createdAt: now,
    updatedAt: now,
  };
}

export async function acknowledge(ch: Channel, accepted: boolean) {
  await sendWire(ch, accepted ? { t: "ack" } : { t: "reject" });
}

type Waiter<T> = { resolve: (v: T) => void; reject: (e: Error) => void };

export class ConnectionClosedError extends Error {
  constructor(message?: string) {
    super(message ? `연결이 끊어졌어요: ${message}` : "상대가 연결을 끊었어요");
    this.name = "ConnectionClosedError";
  }
}

export class SharePort implements Channel {
  private readonly port: chrome.runtime.Port;
  private next = 1;
  private readonly pending = new Map<RequestToTheHost, Waiter<HostResponse>>();
  private readonly inbox: Bytes[] = [];
  private readonly readers: Waiter<Bytes>[] = [];
  private readonly peers: string[] = [];
  private readonly peerWaiters: Waiter<string>[] = [];
  private connClosed: Error | null = null;
  private gone: Error | null = null;

  onClosed?: (message: string) => void;
  onGone?: (message: string) => void;

  constructor() {
    this.port = chrome.runtime.connectNative(HOST_NAME);
    this.port.onMessage.addListener((m: HostResponse) => this.handle(m));
    this.port.onDisconnect.addListener(() =>
      this.fail(new HostUnavailableError(chrome.runtime.lastError?.message)),
    );
  }

  private handle(m: HostResponse) {
    switch (m.event) {
      case "share-data": {
        const bytes = b64ToBytes(m.data ?? "");
        const reader = this.readers.shift();
        if (reader) reader.resolve(bytes);
        else this.inbox.push(bytes);
        return;
      }
      case "share-peer": {
        this.connClosed = null;
        this.inbox.length = 0;
        const addr = m.addr ?? "";
        const w = this.peerWaiters.shift();
        if (w) w.resolve(addr);
        else this.peers.push(addr);
        return;
      }
      case "share-closed": {
        const err = new ConnectionClosedError(m.message);
        this.connClosed = err;
        for (const r of this.readers.splice(0)) r.reject(err);
        this.onClosed?.(err.message);
        return;
      }
      case undefined:
        break;
    }
    const p = m.id === undefined ? undefined : this.pending.get(m.id);
    if (!p || m.id === undefined) return;
    this.pending.delete(m.id);
    if (m.ok) p.resolve(m);
    else p.reject(new HostError(m.error ?? "unknown", m.message));
  }

  private fail(err: Error) {
    if (this.gone) return;
    this.gone = err;
    for (const r of this.readers.splice(0)) r.reject(err);
    for (const w of this.peerWaiters.splice(0)) w.reject(err);
    for (const p of this.pending.values()) p.reject(err);
    this.pending.clear();
    this.onGone?.(err.message);
  }

  get isGone() {
    return this.gone !== null;
  }

  request(type: string, fields: Record<string, unknown> = {}) {
    return new Promise<HostResponse>((resolve, reject) => {
      if (this.gone) {
        reject(this.gone);
        return;
      }
      const id = requestToTheHost.of(this.next++);
      this.pending.set(id, { resolve, reject });
      try {
        this.port.postMessage({ id, type, ...fields });
      } catch (err) {
        this.pending.delete(id);
        reject(
          new HostUnavailableError(
            err instanceof Error ? err.message : String(err),
          ),
        );
      }
    });
  }

  async listen(opts: { name?: string; deviceId?: string } = {}) {
    const r = await this.request("share-listen", {
      name: opts.name ?? "",
      deviceId: opts.deviceId ?? "",
    });
    return { name: r.name ?? "", port: r.port ?? 0, addrs: r.addrs ?? [] };
  }

  waitPeer() {
    const queued = this.peers.shift();
    if (queued !== undefined) return Promise.resolve(queued);
    if (this.gone) return Promise.reject(this.gone);
    return new Promise<string>((resolve, reject) =>
      this.peerWaiters.push({ resolve, reject }),
    );
  }

  async discover(waitMs = 1500, deviceId = "") {
    return (
      (await this.request("share-discover", { waitMs, deviceId })).peers ?? []
    );
  }

  async connect(addr: string, port: Port) {
    await this.request("share-connect", { addr, port });
  }

  async send(bytes: Bytes) {
    await this.request("share-send", { data: bytesToB64(bytes) });
  }

  recv() {
    const queued = this.inbox.shift();
    if (queued) return Promise.resolve(queued);
    if (this.gone) return Promise.reject(this.gone);
    if (this.connClosed) return Promise.reject(this.connClosed);
    return new Promise<Bytes>((resolve, reject) =>
      this.readers.push({ resolve, reject }),
    );
  }

  async disconnect() {
    await this.request("share-disconnect").catch(() => undefined);
  }

  close() {
    try {
      this.port.postMessage({ type: "share-close" });
      this.port.disconnect();
    } catch {}
    this.fail(new HostUnavailableError("연결을 닫았어요"));
  }
}
