import { z } from "chrome-vault/src/schemas";

export const fileOfTheServer = "server.json";

const domainName =
  /^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)*[a-z](?:[a-z0-9-]*[a-z0-9])?$/u;

function isAnAddressOfAServer(text: string) {
  if (!URL.canParse(text)) return false;
  const url = new URL(text);
  if (url.origin !== text) return false;
  return (
    url.protocol === "https:" ||
    (url.protocol === "http:" && url.hostname === "127.0.0.1")
  );
}

export const settingsOfTheServer = z.object({
  address: z.string().refine(isAnAddressOfAServer),
  mailDomain: z.string().regex(domainName),
  passkeyDomain: z.string().regex(domainName),
});

export type SettingsOfTheServer = z.infer<typeof settingsOfTheServer>;

export async function settingsOfTheBuild() {
  const file = await fetch(chrome.runtime.getURL(fileOfTheServer));
  return settingsOfTheServer.nullable().parse(await file.json());
}

export const thisBuildHasAServer = async () =>
  (await settingsOfTheBuild()) !== null;
