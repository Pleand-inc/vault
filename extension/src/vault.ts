import * as c from "chrome-vault/src/crypto";
import type { Box, Bytes } from "chrome-vault/src/crypto";
import { countOfBytes, iterations } from "chrome-vault/src/kinds-of-numbers";
import type { Iterations } from "chrome-vault/src/kinds-of-numbers";
import { reasonsOfNoOpening } from "chrome-vault/src/passkey-words";
import { z } from "chrome-vault/src/schemas";
import { plain } from "code-checks/values/kind";

export const VAULT_FORMAT = "chrome-vault";
export const VAULT_VERSION = 1;
export const MIN_PASSWORD_LENGTH = 10;
const bytesOfASalt = countOfBytes.of(16);
const bytesOfAnIdentifier = countOfBytes.of(16);

export interface PasswordSlot {
  kdf: "PBKDF2-SHA256";
  iterations: Iterations;
  salt: string;
  wrapped: Box;
}

export interface RecoverySlot {
  kdf: "HKDF-SHA256";
  salt: string;
  wrapped: Box;
}

const bytes32InBase64 = z.string().regex(/^[A-Za-z0-9+/]{43}=$/u);

const passkeySlot = z.looseObject({
  kdf: z.literal("HKDF-SHA256"),
  credential: z.string().min(1),
  rpId: z.string().min(1),
  salt: bytes32InBase64,
  accountSalt: bytes32InBase64,
  wrapped: z.looseObject({ iv: z.string().min(1), ct: z.string().min(1) }),
  addedAt: z.string().min(1),
});

const passkeysOfAFile = z.array(passkeySlot).optional();

export type PasskeySlot = z.infer<typeof passkeySlot>;

export interface Vault {
  format: typeof VAULT_FORMAT;
  version: typeof VAULT_VERSION;
  id: string;
  createdAt: string;
  updatedAt: string;
  connectedAt?: string;
  password?: PasswordSlot;
  recovery: RecoverySlot;
  passkeys?: PasskeySlot[];
  data?: Box;
}

export const SCHEMES_OF_A_SERVICE = [
  "x-api-key",
  "apikey-and-bearer",
  "sigv4",
  "bearer",
] as const;
export const SCHEME_OF_A_VALUE = "variable";
export const KEY_SCHEMES = [
  ...SCHEMES_OF_A_SERVICE,
  SCHEME_OF_A_VALUE,
] as const;
export type KeyScheme = (typeof KEY_SCHEMES)[number];

export const KEY_LEVELS = ["asked", "maker"] as const;
export type KeyLevel = (typeof KEY_LEVELS)[number];

export interface Entry {
  id: string;
  title?: string;
  url?: string;
  username?: string;
  password: string;
  notes?: string;
  kind?: "key";
  scheme?: KeyScheme;
  environment?: string;
  level?: KeyLevel;
  type?: unknown;
  confirmation?: unknown;
  createdAt?: string;
  updatedAt?: string;
  company?: string;
  movedTo?: string;
  passwordToChangeSince?: string;
  passkeyToChangeSince?: string;
  [extra: string]: unknown;
}

export const isKey = (entry: Entry) => entry.kind === "key";

export const isValue = (entry: Entry) =>
  isKey(entry) &&
  entry.scheme === SCHEME_OF_A_VALUE &&
  !entry.url &&
  !entry.username;

export const isMaker = (entry: Entry) =>
  isKey(entry) && entry.level === "maker";

export const notTheMasterPassword =
  "비밀번호가 맞지 않아요. 다시 입력해 주세요";

export class WrongSecretError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WrongSecretError";
  }
}

export class InvalidVaultError extends Error {
  constructor(message = "금고 파일 형식이 올바르지 않아요") {
    super(message);
    this.name = "InvalidVaultError";
  }
}

type Base = Omit<Vault, "password" | "recovery" | "data">;

export type VaultWithEntries = Omit<
  Vault,
  "password" | "recovery" | "passkeys"
>;

export const aad = (vault: Pick<Vault, "id">, purpose: string) =>
  `${VAULT_FORMAT}/v${VAULT_VERSION}/${vault.id}/${purpose}` as const;

const now = () => new Date().toISOString();

const codePointCount = (text: string) => Array.from(text).length;

export function checkPasswordPolicy(password: unknown) {
  if (
    typeof password !== "string" ||
    codePointCount(password) < MIN_PASSWORD_LENGTH
  ) {
    return `마스터 비밀번호는 ${MIN_PASSWORD_LENGTH}자 이상이어야 해요` as const;
  }
  return null;
}

function assertPasswordPolicy(password: unknown): asserts password is string {
  const problem = checkPasswordPolicy(password);
  if (problem) throw new RangeError(problem);
}

async function wrapWithPassword<V extends Base>(
  vault: V,
  dek: Bytes,
  password: string,
) {
  assertPasswordPolicy(password);
  const salt = c.randomBytes(bytesOfASalt);
  const kek = await c.deriveKeyFromPassword(
    password,
    salt,
    c.PBKDF2_ITERATIONS,
  );
  return {
    ...vault,
    password: {
      kdf: "PBKDF2-SHA256",
      iterations: c.PBKDF2_ITERATIONS,
      salt: c.bytesToB64(salt),
      wrapped: await c.seal(kek, dek, aad(vault, "dek/password")),
    } satisfies PasswordSlot,
    updatedAt: now(),
  };
}

async function wrapWithNewRecoveryKey<V extends Base>(vault: V, dek: Bytes) {
  const recoveryKey = c.randomBytes(c.RECOVERY_KEY_BYTES);
  const salt = c.randomBytes(bytesOfASalt);
  const kek = await c.deriveKeyFromRecoveryKey(recoveryKey, salt);
  return {
    vault: {
      ...vault,
      recovery: {
        kdf: "HKDF-SHA256",
        salt: c.bytesToB64(salt),
        wrapped: await c.seal(kek, dek, aad(vault, "dek/recovery")),
      } satisfies RecoverySlot,
      updatedAt: now(),
    },
    recoveryKey: c.formatRecoveryKey(recoveryKey),
  };
}

export interface NewPasskey extends Pick<
  PasskeySlot,
  "credential" | "rpId" | "salt" | "accountSalt"
> {
  output: Bytes;
}

export async function slotOfAPasskey(
  vault: Pick<Vault, "id">,
  dek: Bytes,
  { output, credential, rpId, salt, accountSalt }: NewPasskey,
) {
  const kek = await c.deriveKeyFromPasskey(output, c.b64ToBytes(salt));
  return {
    kdf: "HKDF-SHA256",
    credential,
    rpId,
    salt,
    accountSalt,
    wrapped: await c.seal(kek, dek, aad(vault, "dek/passkey")),
    addedAt: now(),
  } satisfies PasskeySlot;
}

export const withPasskey = (vault: Vault, slot: PasskeySlot) =>
  ({
    ...vault,
    passkeys: [...(vault.passkeys ?? []), slot],
    updatedAt: now(),
  }) satisfies Vault;

export function withoutPasskey(vault: Vault, credential: string) {
  const { passkeys = [], ...rest } = vault;
  const others = passkeys.filter((slot) => slot.credential !== credential);
  const next = { ...rest, updatedAt: now() } satisfies Vault;
  if (others.length === 0) return next;
  return { ...next, passkeys: others } satisfies Vault;
}

export const rpIdOf = (vault: Vault) => vault.passkeys?.at(-1)?.rpId ?? null;

export const passkeysMadeFor = (vault: Vault, rpId: string) =>
  (vault.passkeys ?? []).filter((slot) => slot.rpId === rpId);

export function usablePasskeysOf(vault: Vault) {
  const rpId = rpIdOf(vault);
  return rpId === null ? [] : passkeysMadeFor(vault, rpId);
}

export const hasMasterPassword = (vault: Vault) => vault.password !== undefined;

export function withoutTheMasterPassword(vault: Vault) {
  const { password: _, ...rest } = vault;
  return { ...rest, updatedAt: now() } satisfies Vault;
}

export const hasToKeep = (vault: Vault, credential: string) =>
  !hasMasterPassword(vault) &&
  (vault.passkeys ?? []).every((slot) => slot.credential === credential);

export async function unwrapDek(kek: CryptoKey, wrapped: Box, boundTo: string) {
  let dek: Bytes;
  try {
    dek = await c.open(kek, wrapped, boundTo);
  } catch {
    return null;
  }
  if (dek.length !== plain(c.DEK_BYTES))
    throw new InvalidVaultError("금고 키 길이가 올바르지 않아요");
  return dek;
}

export const newIdentifier = () =>
  c.bytesToB64(c.randomBytes(bytesOfAnIdentifier));

export const newBase = (id = newIdentifier()) =>
  ({
    format: VAULT_FORMAT,
    version: VAULT_VERSION,
    id,
    createdAt: now(),
    updatedAt: now(),
  }) satisfies Base;

export async function createVault(password: string, entries: Entry[] = []) {
  assertPasswordPolicy(password);
  const dek = c.randomBytes(c.DEK_BYTES);
  const withPassword = await wrapWithPassword(newBase(), dek, password);
  const { vault: withRecovery, recoveryKey } = await wrapWithNewRecoveryKey(
    withPassword,
    dek,
  );
  const vault = await writeEntries(withRecovery, dek, entries);
  return { vault, dek, recoveryKey };
}

export async function createVaultWithAPasskey(passkey: NewPasskey) {
  const dek = c.randomBytes(c.DEK_BYTES);
  const base = newBase();
  const { vault: withRecovery, recoveryKey } = await wrapWithNewRecoveryKey(
    { ...base, passkeys: [await slotOfAPasskey(base, dek, passkey)] },
    dek,
  );
  const vault = await writeEntries(withRecovery, dek, []);
  return { vault, dek, recoveryKey };
}

export async function unlockWithPassword(vault: Vault, password: string) {
  validateVault(vault);
  const dek =
    vault.password === undefined
      ? null
      : await unwrapDek(
          await c.deriveKeyFromPassword(
            password,
            c.b64ToBytes(vault.password.salt),
            vault.password.iterations,
          ),
          vault.password.wrapped,
          aad(vault, "dek/password"),
        );
  if (dek === null) throw new WrongSecretError(notTheMasterPassword);
  return dek;
}

export async function unlockWithPasskey(
  vault: Vault,
  credential: string,
  output: Bytes | undefined,
) {
  validateVault(vault);
  const slot = vault.passkeys?.find((each) => each.credential === credential);
  const dek =
    slot === undefined || output === undefined
      ? null
      : await unwrapDek(
          await c.deriveKeyFromPasskey(output, c.b64ToBytes(slot.salt)),
          slot.wrapped,
          aad(vault, "dek/passkey"),
        );
  if (dek === null) throw new WrongSecretError(reasonsOfNoOpening.opensNothing);
  return dek;
}

export async function unlockWithRecoveryKey(
  vault: Vault,
  recoveryKeyInput: string,
) {
  validateVault(vault);
  const recoveryKey = c.parseRecoveryKey(recoveryKeyInput);
  if (!recoveryKey) {
    throw new WrongSecretError(
      "복구 키 형식이 올바르지 않아요. 네 글자씩 8묶음, 모두 32글자를 넣어 주세요",
    );
  }
  const kek = await c.deriveKeyFromRecoveryKey(
    recoveryKey,
    c.b64ToBytes(vault.recovery.salt),
  );
  const dek = await unwrapDek(
    kek,
    vault.recovery.wrapped,
    aad(vault, "dek/recovery"),
  );
  if (dek === null)
    throw new WrongSecretError("복구 키가 맞지 않아요. 다시 입력해 주세요");
  return dek;
}

export async function unlockWithEither(vault: Vault, secret: string) {
  if (c.parseRecoveryKey(secret)) {
    try {
      return await unlockWithRecoveryKey(vault, secret);
    } catch (e) {
      if (!(e instanceof WrongSecretError)) throw e;
    }
  }
  return unlockWithPassword(vault, secret);
}

const isListOfEntries = (parsed: unknown): parsed is Entry[] =>
  Array.isArray(parsed);

function entriesFrom(parsed: unknown) {
  if (!isListOfEntries(parsed))
    throw new InvalidVaultError("금고 데이터 구조가 올바르지 않아요");
  return parsed;
}

export async function readEntries(vault: VaultWithEntries, dek: Bytes) {
  if (!vault.data) return [];
  const key = await c.importDek(dek);
  let plaintext: Bytes;
  try {
    plaintext = await c.open(key, vault.data, aad(vault, "data"));
  } catch {
    throw new InvalidVaultError(
      "금고 데이터를 열 수 없어요. 파일이 손상됐을 수 있으니 백업에서 복원해 주세요",
    );
  }
  return entriesFrom(JSON.parse(new TextDecoder().decode(plaintext)));
}

export async function writeEntries<V extends Base>(
  vault: V,
  dek: Bytes,
  entries: Entry[],
) {
  const key = await c.importDek(dek);
  const plaintext = new TextEncoder().encode(JSON.stringify(entries));
  return {
    ...vault,
    data: await c.seal(key, plaintext, aad(vault, "data")),
    updatedAt: now(),
  };
}

export function changePassword(vault: Vault, dek: Bytes, newPassword: string) {
  return wrapWithPassword(vault, dek, newPassword);
}

export function rotateRecoveryKey(vault: Vault, dek: Bytes) {
  return wrapWithNewRecoveryKey(vault, dek);
}

export async function recoverWithRecoveryKey(
  vault: Vault,
  recoveryKeyInput: string,
  newPassword: string,
) {
  assertPasswordPolicy(newPassword);
  const dek = await unlockWithRecoveryKey(vault, recoveryKeyInput);
  const withPassword = await changePassword(vault, dek, newPassword);
  const { vault: next, recoveryKey } = await rotateRecoveryKey(
    withPassword,
    dek,
  );
  return { vault: next, dek, recoveryKey };
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null;
const isBox = (b: unknown): b is Box =>
  isRecord(b) && typeof b.iv === "string" && typeof b.ct === "string";

function passwordProblem(pw: unknown) {
  if (
    !isRecord(pw) ||
    pw.kdf !== "PBKDF2-SHA256" ||
    typeof pw.salt !== "string" ||
    !isBox(pw.wrapped)
  ) {
    return new InvalidVaultError();
  }
  if (!iterations.is(pw.iterations)) {
    return new InvalidVaultError(
      "금고 파일의 비밀번호 설정이 허용하는 범위를 벗어났어요",
    );
  }
  return null;
}

function vaultProblem(v: unknown) {
  if (!isRecord(v)) return new InvalidVaultError();
  if (v.format !== VAULT_FORMAT)
    return new InvalidVaultError("Chrome Vault 백업 파일이 아니에요");
  if (v.version !== VAULT_VERSION)
    return new InvalidVaultError(
      `지원하지 않는 금고 버전이에요: ${String(v.version)}`,
    );
  if (typeof v.id !== "string") return new InvalidVaultError();
  const passkeys = passkeysOfAFile.safeParse(v.passkeys);
  if (!passkeys.success) return new InvalidVaultError();
  if (v.password !== undefined) {
    const problem = passwordProblem(v.password);
    if (problem) return problem;
  } else if (!passkeys.data?.length) return new InvalidVaultError();
  const rk = v.recovery;
  if (
    !isRecord(rk) ||
    rk.kdf !== "HKDF-SHA256" ||
    typeof rk.salt !== "string" ||
    !isBox(rk.wrapped)
  ) {
    return new InvalidVaultError();
  }
  if (v.data !== undefined && !isBox(v.data)) return new InvalidVaultError();
  return null;
}

function assertVault(v: unknown): asserts v is Vault {
  const problem = vaultProblem(v);
  if (problem) throw problem;
}

export function validateVault(v: unknown) {
  assertVault(v);
  return v;
}
