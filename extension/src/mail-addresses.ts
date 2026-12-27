import { z } from "chrome-vault/src/schemas";

const longestMailAddress = 254;

const mailAddress = z.email().max(longestMailAddress);

export function addressTakenIn(typed: string, domain?: string) {
  const address = typed.trim().toLowerCase();
  if (domain === undefined)
    return mailAddress.safeParse(address).success ? address : null;
  const ending = `@${domain}` as const;
  return address.endsWith(ending) && address.length > ending.length
    ? address
    : null;
}
