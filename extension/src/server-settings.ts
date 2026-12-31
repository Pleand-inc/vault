import { z } from "chrome-vault/src/schemas";

export const fileOfTheServer = "server.json";

const mostCharactersOfAName = 64;

const domainName =
  /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)*[a-z](?:[a-z0-9-]*[a-z0-9])?$/u;

const characterWithoutAShape = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u;

const startWithAScheme = /^[a-z][a-z\d+.-]*:\/\//iu;

function isAnAddressOfAServer(text: string) {
  if (!URL.canParse(text)) return false;
  const url = new URL(text);
  if (url.origin !== text) return false;
  return (
    url.protocol === "https:" ||
    (url.protocol === "http:" && url.hostname === "127.0.0.1")
  );
}

function isANameOfAServer(text: string) {
  const { length } = Array.from(text);
  return (
    length >= 1 &&
    length <= mostCharactersOfAName &&
    text.trim() === text &&
    !characterWithoutAShape.test(text)
  );
}

export const settingsOfTheServer = z.object({
  address: z.string().refine(isAnAddressOfAServer),
  name: z.string().refine(isANameOfAServer),
  mailDomain: z.string().regex(domainName).optional(),
  passkeyDomain: z.string().regex(domainName),
});

export const serverOfAConnection = settingsOfTheServer.omit({
  mailDomain: true,
});

export const serverNamedByABuild = settingsOfTheServer.pick({ address: true });

export type SettingsOfTheServer = z.infer<typeof settingsOfTheServer>;

export type ServerOfAConnection = z.infer<typeof serverOfAConnection>;

export async function addressOfTheBuild() {
  const file = await fetch(chrome.runtime.getURL(fileOfTheServer));
  const named = serverNamedByABuild.nullable().parse(await file.json());
  return named?.address ?? null;
}

export function addressIn(typed: string) {
  const text = typed.trim();
  const address = startWithAScheme.test(text)
    ? text
    : (`https://${text}` as const);
  if (!URL.canParse(address)) return null;
  const { username, password, origin } = new URL(address);
  const namesAUser = username !== "" || password !== "";
  return !namesAUser && isAnAddressOfAServer(origin) ? origin : null;
}
