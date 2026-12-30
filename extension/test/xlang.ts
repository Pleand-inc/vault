import fs from "node:fs";

import { bytesToB64 } from "chrome-vault/src/crypto";
import type { Bytes } from "chrome-vault/src/crypto";
import { saveEntry } from "chrome-vault/src/entry-screens";
import type { FormWithAPlace } from "chrome-vault/src/entry-screens";
import { entriesInUse } from "chrome-vault/src/moves";
import { z } from "chrome-vault/src/schemas";
import { bothAsTheyStood } from "chrome-vault/src/type-and-confirmation";
import {
  InvalidVaultError,
  KEY_SCHEMES,
  createVault,
  readEntries,
  unlockWithPasskey,
  unlockWithPassword,
  unlockWithRecoveryKey,
  validateVault,
  withPasskey,
  writeEntries,
} from "chrome-vault/src/vault";
import type { Entry, Vault } from "chrome-vault/src/vault";
import {
  CredentialOfTheTests,
  bytesOf,
} from "chrome-vault/test/authenticators";

const OPTIONAL_TEXT_FIELDS = [
  "title",
  "url",
  "username",
  "notes",
  "createdAt",
  "updatedAt",
] as const;

const changesInTheForm = z.union([
  z.strictObject({ notes: z.string() }),
  z.strictObject({ company: z.string().nullable() }),
]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

const isOptionalText = (value: unknown) =>
  value === undefined || typeof value === "string";

const isOptionalScheme = (value: unknown) =>
  value === undefined || KEY_SCHEMES.some((scheme) => scheme === value);

function isEntry(value: unknown): value is Entry {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.password === "string" &&
    OPTIONAL_TEXT_FIELDS.every((field) => isOptionalText(value[field])) &&
    (value.kind === undefined || value.kind === "key") &&
    isOptionalScheme(value.scheme)
  );
}

function entriesFrom(parsed: unknown) {
  if (!Array.isArray(parsed) || !parsed.every(isEntry))
    throw new Error("항목 JSON 은 금고 항목의 배열이어야 합니다");
  return parsed;
}

const vaultIn = (file: string) =>
  validateVault(JSON.parse(fs.readFileSync(file, "utf8")));

const writeTo = (file: string, vault: Vault) =>
  fs.writeFileSync(file, JSON.stringify(vault));

const entriesOf = async (vault: Vault, dek: Bytes) =>
  JSON.stringify(await readEntries(vault, dek));

function isAccepted(file: string) {
  try {
    vaultIn(file);
    return true;
  } catch (error) {
    if (error instanceof InvalidVaultError) return false;
    throw error;
  }
}

async function createWithPasskeys(file: string, password: string) {
  const { vault, dek, recoveryKey } = await createVault(password);
  const credentials = [new CredentialOfTheTests(), new CredentialOfTheTests()];
  const slots = await Promise.all(
    credentials.map((credential) => credential.slotIn(vault, dek)),
  );
  const [first, second] = slots;
  if (first === undefined || second === undefined)
    throw new Error("패스키 슬롯 둘을 만들지 못했습니다");
  writeTo(
    file,
    withPasskey(withPasskey(vault, first), { ...second, label: "내 맥북" }),
  );
  return JSON.stringify({
    recoveryKey,
    passkeys: credentials.map((credential, at) => ({
      credential: slots[at]?.credential,
      output: bytesToB64(credential.output(bytesOf(slots[at]?.salt ?? ""))),
    })),
  });
}

async function saveInThePopup(
  file: string,
  ...[password = "", id = "", changed = "{}"]: string[]
) {
  const vault = vaultIn(file);
  const dek = await unlockWithPassword(vault, password);
  const entries = await readEntries(vault, dek);
  const entry = entries.find((each) => each.id === id);
  if (entry === undefined) throw new Error(`항목이 없습니다: ${id}`);
  const form = {
    title: entry.title ?? "",
    url: entry.url ?? "",
    username: entry.username ?? "",
    notes: entry.notes ?? "",
    password: "",
    company: entry.company ?? null,
    change: { chosen: "as-it-stood", recipes: null, issuers: null },
    typeAndConfirmation: bothAsTheyStood,
    ...changesInTheForm.parse(JSON.parse(changed)),
  } satisfies FormWithAPlace;
  writeTo(file, await writeEntries(vault, dek, saveEntry(entries, id, form)));
  return "";
}

const commands = new Map<
  string,
  (file: string, ...rest: string[]) => Promise<string>
>([
  [
    "create",
    async (file, password = "", entries = "[]") => {
      const { vault, recoveryKey } = await createVault(
        password,
        entriesFrom(JSON.parse(entries)),
      );
      writeTo(file, vault);
      return recoveryKey;
    },
  ],
  ["create-with-passkeys", createWithPasskeys],
  [
    "open",
    async (file, password = "") => {
      const vault = vaultIn(file);
      return entriesOf(vault, await unlockWithPassword(vault, password));
    },
  ],
  [
    "open-rk",
    async (file, recoveryKey = "") => {
      const vault = vaultIn(file);
      return entriesOf(vault, await unlockWithRecoveryKey(vault, recoveryKey));
    },
  ],
  [
    "open-passkey",
    async (file, credential = "", output = "") => {
      const vault = vaultIn(file);
      return entriesOf(
        vault,
        await unlockWithPasskey(vault, credential, bytesOf(output)),
      );
    },
  ],
  [
    "write-rk",
    async (file, recoveryKey = "", entries = "[]") => {
      const vault = vaultIn(file);
      const dek = await unlockWithRecoveryKey(vault, recoveryKey);
      writeTo(
        file,
        await writeEntries(vault, dek, entriesFrom(JSON.parse(entries))),
      );
      return "";
    },
  ],
  ["save-in-the-popup", saveInThePopup],
  [
    "open-in-use",
    async (file, password = "") => {
      const vault = vaultIn(file);
      const dek = await unlockWithPassword(vault, password);
      return JSON.stringify(entriesInUse(await readEntries(vault, dek)));
    },
  ],
  ["accepts", async (...files) => JSON.stringify(files.map(isAccepted))],
]);

const [name = "", file, ...rest] = process.argv.slice(2);
const command = commands.get(name);
if (command === undefined || file === undefined)
  throw new Error(
    `사용법: xlang.ts <${[...commands.keys()].join("|")}> <파일> [인자…]`,
  );
process.stdout.write(await command(file, ...rest));
