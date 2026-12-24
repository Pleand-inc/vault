import { z } from "chrome-vault/src/schemas";
import { countsOfAMatch } from "chrome-vault/src/state-of-the-match";

const keys = z.object({
  encryptionPublicKey: z.string(),
  signaturePublicKey: z.string(),
});

const device = keys.extend({ person: z.string(), device: z.string() });

const newRoot = z.object({
  root: device,
  address: z.string().nullable(),
  signatureOfItsGrant: z.string(),
});

const enrolledDevice = device.extend({
  address: z.string().nullable(),
  enrolledAt: z.iso.datetime(),
});

const signedDevices = z.object({
  devices: z.array(enrolledDevice),
  rootToCompare: keys.extend({ address: z.string().nullable() }).nullable(),
});

const standing = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("refuses-the-state") }),
  z.object({ kind: z.literal("enrollment-ended") }),
  z.object({ kind: z.literal("stopped") }),
  z.object({ kind: z.literal("keeps-no-root") }),
  z.object({ kind: z.literal("not-enrolled") }),
  z.object({ kind: z.literal("asks-to-accept") }),
  z.object({ kind: z.literal("nobody-approves") }),
  z.object({ kind: z.literal("waits"), keys }),
  z.object({ kind: z.literal("holds-no-key") }),
  z.object({ kind: z.literal("shares") }),
]);

const toldCompany = z.object({
  company: z.string(),
  name: z.string(),
  standing,
  entries: countsOfAMatch.nullable(),
  newRoot: newRoot.nullable(),
  mayBecomeTheRoot: z.boolean(),
  becameTheRoot: z.boolean(),
  waiting: z.array(enrolledDevice),
  signed: signedDevices.nullable(),
});

const state = z.object({ device: z.string(), companies: z.array(toldCompany) });

export type StandingOfThisDevice = z.infer<typeof standing>;

export type ToldCompany = z.infer<typeof toldCompany>;

export type NewRootToAccept = z.infer<typeof newRoot>;

export type DeviceOfACompany = z.infer<typeof enrolledDevice>;

export type SignedDevices = z.infer<typeof signedDevices>;

export type StateOfTheCompanies = z.infer<typeof state>;

export function isToldToBeInNoCompany(stored: unknown, identifier: string) {
  const read = state.safeParse(stored);
  return (
    read.success &&
    read.data.device === identifier &&
    read.data.companies.length === 0
  );
}

export function companiesToldTo(stored: unknown, identifier: string) {
  const read = state.safeParse(stored);
  if (!read.success || read.data.device !== identifier) return [];
  return read.data.companies.toSorted((one, other) =>
    one.name.localeCompare(other.name, "ko"),
  );
}
