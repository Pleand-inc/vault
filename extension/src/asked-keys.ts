import type { Entry } from "chrome-vault/src/vault";

const isImportantFromTheStart = {
  "service-management": true,
  "sending-and-malls": true,
  "customer-data": true,
  "server-secrets": true,
  "usage-fees": false,
  "team-internal": false,
} as const;

export type TypeOfAKey = keyof typeof isImportantFromTheStart;

export type Confirmation = "important" | "usual";

export type ImportanceOfTheTypes = (key: Entry) => boolean;

export const isTypeOfAKey = (value: unknown): value is TypeOfAKey =>
  typeof value === "string" && Object.hasOwn(isImportantFromTheStart, value);

export const isConfirmation = (value: unknown): value is Confirmation =>
  value === "important" || value === "usual";

export const typesOfAKey = Object.keys(isImportantFromTheStart).filter(
  isTypeOfAKey,
);

export const typesImportantFromTheStart = typesOfAKey.filter(
  (type) => isImportantFromTheStart[type],
);

export const typeIn = ({ type }: Entry) => (isTypeOfAKey(type) ? type : null);

export const confirmationIn = ({ confirmation }: Entry) =>
  isConfirmation(confirmation) ? confirmation : null;

const isOfAnEnvironmentThatCounts = ({ environment }: Entry) =>
  environment === undefined || environment === "production";

export function isAskedKey(
  key: Entry,
  isOfAnImportantType: ImportanceOfTheTypes,
) {
  const confirmation = confirmationIn(key);
  if (confirmation !== null) return confirmation === "important";
  if (key.level === "asked") return true;
  return isOfAnEnvironmentThatCounts(key) && isOfAnImportantType(key);
}
