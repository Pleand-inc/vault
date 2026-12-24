import { readdirSync } from "node:fs";

export const nameOfTheManifest = "latest.json";

export const filesByPlatform = (version: string) =>
  ({
    "darwin-arm64": `vault-${version}-darwin-arm64.tar.gz`,
    "darwin-amd64": `vault-${version}-darwin-amd64.tar.gz`,
    "windows-amd64": `vault-setup-${version}.exe`,
  }) as const;

export const installerForMacOS = (version: string) =>
  `vault-setup-${version}.pkg` as const;

export const filesToSignOf = (version: string) => [
  ...Object.values(filesByPlatform(version)),
  installerForMacOS(version),
];

export function failWhenAnotherFileIsIn(folder: string, names: string[]) {
  const held = readdirSync(folder).toSorted().join(", ");
  const wanted = names.toSorted().join(", ");
  if (held !== wanted)
    throw new Error(`${folder} holds ${held || "nothing"}, and not ${wanted}`);
}
