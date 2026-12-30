import assert from "node:assert/strict";
import { createCipheriv, randomBytes, randomUUID } from "node:crypto";

import { base64UrlOf } from "chrome-vault/src/base64url";
import type { Bytes } from "chrome-vault/src/crypto";
import { saveEntry } from "chrome-vault/src/entry-screens";
import type { FormWithAPlace } from "chrome-vault/src/entry-screens";
import type { Generation, Version } from "chrome-vault/src/kinds-of-numbers";
import { bothAsTheyStood } from "chrome-vault/src/type-and-confirmation";
import type { Entry } from "chrome-vault/src/vault";
import {
  addresses,
  firstDeviceAt,
  furtherDeviceBeside,
  getsApproved,
  leaves,
  setMember,
  sharedCompany,
} from "chrome-vault/test/company-devices";
import type { MemberDevice } from "chrome-vault/test/company-devices";
import type { CompanyOfTheFake } from "chrome-vault/test/fake-companies";
import { bytesAskedAs } from "chrome-vault/test/fake-server";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";
import { entryOf } from "chrome-vault/test/match-devices";
import { openedByNode } from "chrome-vault/test/opened-by-node";
import {
  issuersOfTheTests,
  recipesOfTheTests,
} from "chrome-vault/test/recipes-of-the-tests";
import { plain } from "code-checks/values/kind";

export interface PlaceOfACiphertext {
  company: string;
  generation: Generation;
  id: string;
  version: Version;
  deleted: boolean;
}

type PlaceInTheCompany = Omit<PlaceOfACiphertext, "company">;

interface ForgedEntry extends PlaceInTheCompany {
  entry: object;
}

export const entryIn = (
  company: CompanyOfTheFake,
  title: string,
  password: string,
) => ({ ...entryOf(title, password), company: company.id }) satisfies Entry;

export async function saveInThePopupOf(
  device: MemberDevice,
  id: string,
  fields: Partial<FormWithAPlace>,
) {
  const entry = await device.entryOf(id);
  const form = {
    title: entry.title ?? "",
    url: entry.url ?? "",
    username: entry.username ?? "",
    notes: entry.notes ?? "",
    password: "",
    company: entry.company ?? null,
    change: {
      chosen: "as-it-stood",
      recipes: recipesOfTheTests,
      issuers: issuersOfTheTests,
    },
    typeAndConfirmation: bothAsTheyStood,
    ...fields,
  } satisfies FormWithAPlace;
  await device.hold(saveEntry(await device.entries(), id, form));
}

const boundByNode = (place: PlaceOfACiphertext) =>
  new TextEncoder().encode(
    [
      "pleand-vault/company/entry/v1",
      place.company,
      String(plain(place.generation)),
      place.id,
      String(plain(place.version)),
      place.deleted ? "1" : "0",
    ].join("\n"),
  );

export const openedInAPlaceByNode = (
  key: string,
  place: PlaceOfACiphertext,
  ciphertext: Bytes,
) =>
  Buffer.from(
    openedByNode(
      new Uint8Array(Buffer.from(key, "base64url")),
      ciphertext,
      boundByNode(place),
    ),
  ).toString("utf8");

export function sealedInACompanyByNode(
  key: Uint8Array,
  place: PlaceOfACiphertext,
  plaintext: string,
) {
  const vector = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, vector);
  cipher.setAAD(boundByNode(place));
  return base64UrlOf(
    new Uint8Array(
      Buffer.concat([
        Uint8Array.of(1),
        vector,
        cipher.update(plaintext, "utf8"),
        cipher.final(),
        cipher.getAuthTag(),
      ]),
    ),
  );
}

export function keptIn(company: CompanyOfTheFake, id: string) {
  const kept = company.entries.get(id);
  assert.ok(kept, `the company holds no entry ${id}`);
  return kept;
}

export const lastingIn = (company: CompanyOfTheFake) =>
  [...company.entries]
    .filter(([, kept]) => !kept.deleted)
    .map(([id]) => id)
    .toSorted();

export async function openedIn(
  company: CompanyOfTheFake,
  holder: MemberDevice,
  id: string,
) {
  const { version, deleted, generation, ciphertext } = keptIn(company, id);
  const numberOfTheKey = String(plain(generation));
  const key = (await holder.keys(company))[numberOfTheKey];
  assert.ok(key, `the device holds no key of the generation ${numberOfTheKey}`);
  return openedInAPlaceByNode(
    key,
    { company: company.id, generation, id, version, deleted },
    bytesAskedAs(ciphertext),
  );
}

export function putIn(
  company: CompanyOfTheFake,
  place: PlaceInTheCompany,
  ciphertext: string,
) {
  const { id, ...kept } = place;
  company.entries.set(id, { ...kept, ciphertext, changedAt: new Date() });
}

export async function forgeIn(
  company: CompanyOfTheFake,
  holder: MemberDevice,
  forged: ForgedEntry,
) {
  const { entry, ...place } = forged;
  const key = (await holder.keys(company))[String(plain(place.generation))];
  assert.ok(key);
  putIn(
    company,
    place,
    sealedInACompanyByNode(
      Buffer.from(key, "base64url"),
      { company: company.id, ...place },
      JSON.stringify(entry),
    ),
  );
}

export const putThatDoesNotOpen = (
  company: CompanyOfTheFake,
  place: PlaceInTheCompany,
) =>
  putIn(
    company,
    place,
    sealedInACompanyByNode(
      randomBytes(32),
      { company: company.id, ...place },
      JSON.stringify({ title: "forged", password: "forged" }),
    ),
  );

export const linesOfThePutsIn = (lines: string[]) =>
  lines.filter((line) => line.startsWith("PUT entries/"));

export const linesOfTheReadsIn = (lines: string[]) =>
  lines.filter((line) => line.startsWith("GET entries?"));

export const contentsOf = (entries: Entry[]) =>
  entries
    .map(({ title, password, company }) => ({ title, password, company }))
    .toSorted((one, other) =>
      `${one.title}\n${one.password}` < `${other.title}\n${other.password}`
        ? -1
        : 1,
    );

export async function sharedWith(...titles: string[]) {
  const shared = await sharedCompany();
  const { company, d1, e1 } = shared;
  const entries = titles.map((title) =>
    entryIn(company, title, `password of ${title}`),
  );
  await d1.add(...entries);
  await d1.match();
  await e1.match();
  return { ...shared, entries };
}

export async function aThirdMemberIn(
  fake: ServerOfTheTests,
  company: CompanyOfTheFake,
  approver: MemberDevice,
) {
  return aMemberAt(addresses.r, { fake, company, approver });
}

export async function aMemberAt(
  address: string,
  {
    fake,
    company,
    approver,
  }: {
    fake: ServerOfTheTests;
    company: CompanyOfTheFake;
    approver: MemberDevice;
  },
) {
  setMember(fake, company, { address, mayManage: false });
  const device = await firstDeviceAt(fake, address);
  await getsApproved(company, approver, device);
  return device;
}

export async function sharedWithAThird(...titles: string[]) {
  const shared = await sharedWith(...titles);
  const { fake, company, d1 } = shared;
  return { ...shared, third: await aThirdMemberIn(fake, company, d1) };
}

export const thirdLeaves = (
  fake: ServerOfTheTests,
  company: CompanyOfTheFake,
) => leaves(fake, company, addresses.r);

export const momentOfTheNewestGenerationIn = (company: CompanyOfTheFake) => {
  const moment = company.generations.at(-1);
  assert.ok(moment);
  return moment.toISOString();
};

export async function inASecondCompany(
  fake: ServerOfTheTests,
  d1: MemberDevice,
  e1: MemberDevice,
) {
  const second = fake.companies.add("가나상사", randomUUID());
  setMember(fake, second, { address: addresses.p, mayManage: true });
  setMember(fake, second, { address: addresses.q, mayManage: false });
  await d1.match();
  await getsApproved(second, d1, e1);
  return second;
}

export async function signedDeviceBeside(first: MemberDevice) {
  const device = await furtherDeviceBeside(first);
  await first.match();
  await device.match();
  return device;
}
