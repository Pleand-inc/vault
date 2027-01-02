export const fileOfThePublicSuffixes = "public_suffix_list.dat";

export const partsOfTheList = ["ICANN", "PRIVATE"] as const;

type PartOfTheList = (typeof partsOfTheList)[number];

export interface PublicSuffixes {
  names: ReadonlySet<string>;
  parentsOfEachName: ReadonlySet<string>;
  exceptions: ReadonlySet<string>;
}

export function rulesIn(text: string, part: PartOfTheList) {
  const [, after = ""] = text.split(`// ===BEGIN ${part} DOMAINS===`);
  const [held = ""] = after.split(`// ===END ${part} DOMAINS===`);
  return held
    .split("\n")
    .map((line) => line.split(/\s/u)[0] ?? "")
    .filter((rule) => rule !== "" && !rule.startsWith("//"));
}

const inAscii = (name: string) =>
  /^[a-z\d.-]+$/u.test(name) ? name : new URL(`https://${name}`).hostname;

export function publicSuffixesIn(text: string) {
  const names = new Set<string>();
  const parentsOfEachName = new Set<string>();
  const exceptions = new Set<string>();
  for (const rule of partsOfTheList.flatMap((part) => rulesIn(text, part)))
    if (rule.startsWith("!")) exceptions.add(inAscii(rule.slice(1)));
    else if (rule.startsWith("*."))
      parentsOfEachName.add(inAscii(rule.slice(2)));
    else names.add(inAscii(rule));
  return { names, parentsOfEachName, exceptions } satisfies PublicSuffixes;
}

const parentOf = (name: string) => name.slice(name.indexOf(".") + 1);

export function isAPublicSuffix(
  name: string,
  { names, parentsOfEachName, exceptions }: PublicSuffixes,
) {
  if (exceptions.has(name)) return false;
  return (
    names.has(name) ||
    parentsOfEachName.has(name) ||
    parentsOfEachName.has(parentOf(name))
  );
}

export function siteOfAHost(host: string, suffixes: PublicSuffixes) {
  const labels = host.split(".");
  const suffix = labels.findIndex((_, at) =>
    isAPublicSuffix(labels.slice(at).join("."), suffixes),
  );
  return suffix > 0 ? labels.slice(suffix - 1).join(".") : host;
}

export const siteOfAnAddress = (
  address: string | undefined,
  suffixes: PublicSuffixes,
) =>
  address !== undefined && URL.canParse(address)
    ? siteOfAHost(new URL(address).hostname, suffixes)
    : null;

let ofTheBuild: Promise<PublicSuffixes> | undefined;

async function readThePublicSuffixes() {
  const file = await fetch(chrome.runtime.getURL(fileOfThePublicSuffixes));
  return publicSuffixesIn(await file.text());
}

export function publicSuffixesOfTheBuild() {
  ofTheBuild ??= readThePublicSuffixes();
  return ofTheBuild;
}

export const siteOf = async (address: string | undefined) =>
  siteOfAnAddress(address, await publicSuffixesOfTheBuild());
