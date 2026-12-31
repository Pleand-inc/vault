import { bytesOfAPublicKey } from "chrome-vault/src/account-keys";
import {
  base64UrlOf,
  bytesOfBase64Url,
  bytesOfTheServer,
} from "chrome-vault/src/base64url";
import { generation, version } from "chrome-vault/src/kinds-of-numbers";
import type { Generation } from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import { answeredTo, momentOfTheServer, readAs } from "chrome-vault/src/server";
import type { Server, SigningDevice } from "chrome-vault/src/server";

const identifier = z.uuid().lowercase();

const companyOfThePerson = z.object({
  id: identifier,
  name: z.string().min(1),
  mayManage: z.boolean(),
});

const companiesOfThePerson = z.object({
  companies: z.array(companyOfThePerson),
});

const publicKey = bytesOfTheServer
  .refine((bytes) => bytes.length === bytesOfAPublicKey)
  .transform(base64UrlOf);

const textThatIsNoSignature = "";

const signatureOrTextThatIsNone = z
  .string()
  .transform((text) =>
    bytesOfBase64Url(text) === null ? textThatIsNoSignature : text,
  );

const party = z.object({ person: identifier, device: identifier });

const enrolledDevice = party.extend({
  address: z.string().nullable(),
  isMember: z.boolean(),
  mayManage: z.boolean(),
  encryptionPublicKey: publicKey,
  signaturePublicKey: publicKey,
  enrolledAt: momentOfTheServer,
  endedAt: momentOfTheServer.nullable(),
  signer: party.nullable(),
  signature: signatureOrTextThatIsNone.nullable(),
  hasTheNewestKey: z.boolean(),
});

const grant = party.extend({
  id: identifier,
  signer: party,
  signature: signatureOrTextThatIsNone,
  addedAt: momentOfTheServer,
  endedAt: momentOfTheServer.nullable(),
});

const numberOfAGeneration = z.unknown().refine(generation.is);

const newestGeneration = z.object({
  generation: numberOfAGeneration,
  addedAt: momentOfTheServer,
});

const wrapping = z.object({
  generation: numberOfAGeneration,
  wrappedKey: bytesOfTheServer.transform(base64UrlOf),
  writer: party,
  signature: signatureOrTextThatIsNone,
});

const stateOfTheCompany = z.object({
  devices: z
    .array(enrolledDevice)
    .refine(
      (devices) =>
        new Set(devices.map(({ device }) => device)).size === devices.length,
    ),
  grants: z.array(grant),
  newest: newestGeneration.nullable(),
  wrappings: z.array(wrapping),
});

const addedGeneration = newestGeneration.pick({ addedAt: true });

const entryOfTheCompany = z.object({
  id: identifier,
  version: z.unknown().refine(version.is),
  deleted: z.boolean(),
  generation: numberOfAGeneration,
});

const listedEntries = z.object({ entries: z.array(entryOfTheCompany) });

const readEntries = z.object({
  entries: z.array(entryOfTheCompany.extend({ ciphertext: bytesOfTheServer })),
});

export type CompanyOfThePerson = z.infer<typeof companyOfThePerson>;

export type EnrolledDevice = z.infer<typeof enrolledDevice>;

export type GrantOfACompany = z.infer<typeof grant>;

export type WrappingOfACompany = z.infer<typeof wrapping>;

export type StateOfACompany = z.infer<typeof stateOfTheCompany>;

export type EntryOfTheCompany = z.infer<typeof entryOfTheCompany>;

export interface EntriesToRead {
  company: string;
  identifiers: string[];
}

export interface NewVersionInACompany extends EntryOfTheCompany {
  company: string;
  ciphertext: string;
}

export interface EndOfAnEnrollment {
  company: string;
  device: string;
}

export interface NewWrappedKey {
  wrappedKey: string;
  signature: string;
}

export interface NewRoot {
  company: string;
  signature: string;
  grant: { id: string; signature: string };
  wrapping: NewWrappedKey | null;
}

export interface NewEnrollment {
  company: string;
  device: string;
  signature: string | null;
}

export interface NewGrant {
  company: string;
  grant: string;
  device: string;
  signature: string;
}

export interface WrappedKeyForADevice extends NewWrappedKey {
  device: string;
}

export interface NewWrappings {
  company: string;
  generation: Generation;
  wrappings: WrappedKeyForADevice[];
}

const refusalsOfACompany = [401, 403, 404, 409] as const;

const pathOf = (company: string) =>
  `/api/companies/${encodeURIComponent(company)}` as const;

export async function companiesOf(server: Server, device: SigningDevice) {
  return readAs(
    await answeredTo(server, device, { method: "GET", path: "/api/companies" }),
    { form: companiesOfThePerson, taken: [200], refused: [401, 404] },
  );
}

export async function entriesOfTheCompany(
  server: Server,
  device: SigningDevice,
  company: string,
) {
  return readAs(
    await answeredTo(server, device, {
      method: "GET",
      path: `${pathOf(company)}/entries` as const,
    }),
    { form: listedEntries, taken: [200], refused: refusalsOfACompany },
  );
}

export async function ciphertextsOfTheCompany(
  server: Server,
  device: SigningDevice,
  { company, identifiers }: EntriesToRead,
) {
  return readAs(
    await answeredTo(server, device, {
      method: "GET",
      path: `${pathOf(company)}/entries?${new URLSearchParams(
        identifiers.map((each) => ["id", each]),
      ).toString()}` as const,
    }),
    { form: readEntries, taken: [200], refused: refusalsOfACompany },
  );
}

export async function putAnEntryOfTheCompany(
  server: Server,
  device: SigningDevice,
  { company, id, ...body }: NewVersionInACompany,
) {
  return readAs(
    await answeredTo(server, device, {
      method: "PUT",
      path: `${pathOf(company)}/entries/${encodeURIComponent(id)}` as const,
      body,
    }),
    { form: z.unknown(), taken: [200], refused: refusalsOfACompany },
  );
}

export async function endAnEnrollment(
  server: Server,
  device: SigningDevice,
  ended: EndOfAnEnrollment,
) {
  return readAs(
    await answeredTo(server, device, {
      method: "POST",
      path: `${pathOf(ended.company)}/devices/${encodeURIComponent(ended.device)}:end` as const,
    }),
    { form: z.unknown(), taken: [200], refused: refusalsOfACompany },
  );
}

export async function stateOf(
  server: Server,
  device: SigningDevice,
  company: string,
) {
  return readAs(
    await answeredTo(server, device, { method: "GET", path: pathOf(company) }),
    { form: stateOfTheCompany, taken: [200], refused: [401, 404] },
  );
}

export async function addARoot(
  server: Server,
  device: SigningDevice,
  root: NewRoot,
) {
  return readAs(
    await answeredTo(server, device, {
      method: "PUT",
      path: `${pathOf(root.company)}/roots/${encodeURIComponent(root.grant.id)}` as const,
      body: {
        signature: root.signature,
        grant: { signature: root.grant.signature },
        wrapping: root.wrapping,
      },
    }),
    { form: z.unknown(), taken: [201, 200], refused: refusalsOfACompany },
  );
}

export async function enrollADevice(
  server: Server,
  device: SigningDevice,
  enrolled: NewEnrollment,
) {
  return readAs(
    await answeredTo(server, device, {
      method: "PUT",
      path: `${pathOf(enrolled.company)}/devices/${encodeURIComponent(enrolled.device)}` as const,
      body: { signature: enrolled.signature },
    }),
    { form: z.unknown(), taken: [200], refused: refusalsOfACompany },
  );
}

export async function giveAGrant(
  server: Server,
  device: SigningDevice,
  given: NewGrant,
) {
  return readAs(
    await answeredTo(server, device, {
      method: "PUT",
      path: `${pathOf(given.company)}/grants/${encodeURIComponent(given.grant)}` as const,
      body: { device: given.device, signature: given.signature },
    }),
    { form: z.unknown(), taken: [200], refused: refusalsOfACompany },
  );
}

export async function writeWrappings(
  server: Server,
  device: SigningDevice,
  { company, ...body }: NewWrappings,
) {
  return readAs(
    await answeredTo(server, device, {
      method: "POST",
      path: `${pathOf(company)}/wrappings` as const,
      body,
    }),
    { form: z.unknown(), taken: [200], refused: refusalsOfACompany },
  );
}

export async function addAGeneration(
  server: Server,
  device: SigningDevice,
  { company, ...body }: NewWrappings,
) {
  return readAs(
    await answeredTo(server, device, {
      method: "POST",
      path: `${pathOf(company)}/generations` as const,
      body,
    }),
    { form: addedGeneration, taken: [201], refused: refusalsOfACompany },
  );
}
