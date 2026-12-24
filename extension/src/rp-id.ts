import { isAPublicSuffix } from "chrome-vault/src/public-suffixes";
import type { PublicSuffixes } from "chrome-vault/src/public-suffixes";

const localHost = "localhost";

const nameOfADomain = /^[a-z\d_-]+(?:\.[a-z\d_-]+)*$/u;
const fourNumbers = /^\d+(?:\.\d+){3}$/u;

export interface PageOfACall {
  origin: string;
  host: string;
}

export function pageOfACall(origin: string | undefined) {
  if (origin === undefined || !URL.canParse(origin)) return null;
  const { protocol, hostname } = new URL(origin);
  const isRead =
    protocol === "https:" || (protocol === "http:" && hostname === localHost);
  return isRead ? ({ origin, host: hostname } satisfies PageOfACall) : null;
}

const canBeAnRpId = (name: string, suffixes: PublicSuffixes) =>
  name === localHost ||
  (name.includes(".") &&
    nameOfADomain.test(name) &&
    !fourNumbers.test(name) &&
    !isAPublicSuffix(name, suffixes));

export function rpIdOfTheCall(
  { host }: PageOfACall,
  asked: string | undefined,
  suffixes: PublicSuffixes,
) {
  const rpId = asked ?? host;
  const fits = rpId === host || host.endsWith(`.${rpId}`);
  return fits && !fourNumbers.test(host) && canBeAnRpId(rpId, suffixes)
    ? rpId
    : null;
}
