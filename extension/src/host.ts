import type { Box } from "chrome-vault/src/crypto";
import type { FurtherVault } from "chrome-vault/src/further-vault";
import { port, requestToTheHost } from "chrome-vault/src/kinds-of-numbers";
import type { Port, RequestToTheHost } from "chrome-vault/src/kinds-of-numbers";
import type { Vault } from "chrome-vault/src/vault";

export const HOST_NAME = "com.pleand.vault";

export type HostRequest =
  | { type: "ping" }
  | { type: "read" }
  | { type: "write"; vault: Vault; baseRevision: string | null }
  | { type: "further-list" }
  | { type: "further-read"; furtherVault: string }
  | { type: "further-write"; vault: FurtherVault; baseRevision: string | null }
  | { type: "update-status"; refresh?: boolean }
  | { type: "update-apply" }
  | { type: "asking-device-status"; furtherVault?: string }
  | { type: "asking-device-keys"; furtherVault?: string }
  | {
      type: "asking-device-connect";
      furtherVault?: string;
      account?: string;
      server: string;
      person: string;
      device: string;
      questionKey: string;
    }
  | {
      type: "asking-device-settings";
      furtherVault?: string;
      device: string;
      settings: Box;
    }
  | { type: "asking-device-forget"; furtherVault?: string; device: string }
  | { type: "login-ask"; page: string };

export interface AppUpdateStatus {
  current: string;
  latest: string;
  available: boolean;
  checkedAt: string;
  source: string;
  error: string;
  stage?: string;
}

const SHARE_EVENTS = ["share-peer", "share-data", "share-closed"] as const;

export interface HostResponse {
  ok: boolean;
  error?: string;
  message?: string;
  vault?: Vault | FurtherVault | null;
  revision?: string | null;
  location?: string;
  furtherVaults?: string[];
  unread?: string[];
  version?: string;
  build?: string;
  update?: AppUpdateStatus;
  id?: RequestToTheHost;
  event?: (typeof SHARE_EVENTS)[number];
  name?: string;
  port?: Port;
  addr?: string;
  addrs?: string[];
  peers?: SharePeer[];
  data?: string;
  installed?: boolean;
  server?: string | null;
  person?: string | null;
  device?: string | null;
  encryptionPublicKey?: string;
  signaturePublicKey?: string;
}

export interface SharePeer {
  name: string;
  id?: string;
  addr: string;
  port: Port;
}

type Check = (value: unknown) => boolean;

const isObject = (value: unknown) =>
  typeof value === "object" && value !== null;
const isText = (value: unknown) => typeof value === "string";
const isBoolean = (value: unknown) => typeof value === "boolean";
const isShareEvent = (value: unknown) =>
  SHARE_EVENTS.some((event) => event === value);
const optional = (check: Check) => (value: unknown) =>
  value === undefined || check(value);
const nullable = (check: Check) => (value: unknown) =>
  value === null || check(value);
const listOf = (check: Check) => (value: unknown) =>
  Array.isArray(value) && value.every(check);

function fitsEvery(value: unknown, checks: Record<string, Check>) {
  if (!isObject(value)) return false;
  return Object.entries(checks).every(([key, check]) =>
    check(Reflect.get(value, key)),
  );
}

const APP_UPDATE_STATUS_CHECKS = {
  current: isText,
  latest: isText,
  available: isBoolean,
  checkedAt: isText,
  source: isText,
  error: isText,
  stage: optional(isText),
} satisfies Record<keyof AppUpdateStatus, Check>;

export const isAppUpdateStatus = (value: unknown): value is AppUpdateStatus =>
  fitsEvery(value, APP_UPDATE_STATUS_CHECKS);

const SHARE_PEER_CHECKS = {
  name: isText,
  id: optional(isText),
  addr: isText,
  port: port.is,
} satisfies Record<keyof SharePeer, Check>;

const isSharePeer = (value: unknown) => fitsEvery(value, SHARE_PEER_CHECKS);

const HOST_RESPONSE_CHECKS = {
  ok: isBoolean,
  error: optional(isText),
  message: optional(isText),
  vault: optional(nullable(isObject)),
  revision: optional(nullable(isText)),
  location: optional(isText),
  furtherVaults: optional(listOf(isText)),
  unread: optional(listOf(isText)),
  version: optional(isText),
  build: optional(isText),
  update: optional(isAppUpdateStatus),
  id: optional(requestToTheHost.is),
  event: optional(isShareEvent),
  name: optional(isText),
  port: optional(port.is),
  addr: optional(isText),
  addrs: optional(listOf(isText)),
  peers: optional(listOf(isSharePeer)),
  data: optional(isText),
  installed: optional(isBoolean),
  server: optional(nullable(isText)),
  person: optional(nullable(isText)),
  device: optional(nullable(isText)),
  encryptionPublicKey: optional(isText),
  signaturePublicKey: optional(isText),
} satisfies Record<keyof HostResponse, Check>;

export const isHostResponse = (value: unknown): value is HostResponse =>
  fitsEvery(value, HOST_RESPONSE_CHECKS);

const saidOfAHostWithoutARegistration =
  "Specified native messaging host not found.";

export class HostUnavailableError extends Error {
  detail: string | undefined;

  constructor(detail?: string) {
    super("vault 앱과 연결되지 않았어요");
    this.name = "HostUnavailableError";
    this.detail =
      detail === saidOfAHostWithoutARegistration ? undefined : detail;
  }
}

export class ConflictError extends Error {
  constructor(message?: string) {
    super(message || "그 사이 금고 파일이 바뀌었어요. 다시 시도해 주세요");
    this.name = "ConflictError";
  }
}

export class HostError extends Error {
  code: string;

  constructor(code: string, message?: string) {
    super(message || code);
    this.name = "HostError";
    this.code = code;
  }
}

export async function callHost(message: HostRequest) {
  let response: unknown;
  try {
    response = await chrome.runtime.sendNativeMessage(HOST_NAME, message);
  } catch (err) {
    throw new HostUnavailableError(
      err instanceof Error ? err.message : String(err),
    );
  }
  if (!response) throw new HostUnavailableError("응답이 없어요");
  if (!isHostResponse(response)) throw new HostError("unknown");
  if (!response.ok) {
    if (response.error === "conflict")
      throw new ConflictError(response.message);
    throw new HostError(response.error ?? "unknown", response.message);
  }
  return response;
}
