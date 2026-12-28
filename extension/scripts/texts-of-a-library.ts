import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export type Library = {
  name: string;
  version: string;
  license: string;
  texts: { file: string; text: string }[];
};

export const licenseThatItsTextAloneNames = "아래의 글";

const foldersOfOthers = new Set([".git", "node_modules", "target"]);
const nameOfALicense = /^(?:(?:un)?licen[cs]e|copying)/iu;
const nameOfANotice = /^(?:notice|copyright)/iu;
const nameOfCode = /\.(?:c|cc|cpp|go|h|html|js|json|py|rs|ts)$/iu;

const isATextOfItsRights = (name: string) =>
  (nameOfALicense.test(name) || nameOfANotice.test(name)) &&
  !nameOfCode.test(name);

const isOfOthers = (file: string) =>
  file.split(path.sep).some((part) => foldersOfOthers.has(part));

const textsOf = (folder: string, { recursive }: { recursive: boolean }) =>
  readdirSync(folder, { recursive, withFileTypes: true })
    .filter((entry) => entry.isFile() && isATextOfItsRights(entry.name))
    .map((entry) =>
      path.relative(folder, path.join(entry.parentPath, entry.name)),
    )
    .filter((file) => !isOfOthers(file))
    .toSorted()
    .map((file) => ({
      file: file.replaceAll(path.sep, "/"),
      text: readFileSync(path.join(folder, file), "utf8"),
    }));

export const textsUnder = (folder: string) =>
  textsOf(folder, { recursive: true });

export const textsIn = (folder: string) =>
  textsOf(folder, { recursive: false });

export const holdsNoLicense = ({ texts }: Library) =>
  !texts.some(({ file }) => nameOfALicense.test(path.posix.basename(file)));

export function withTheKeptLicense(library: Library, keptLicenses: string) {
  const folder = path.join(keptLicenses, `${library.name}-${library.version}`);
  if (!holdsNoLicense(library) || !existsSync(folder)) return library;
  return {
    ...library,
    texts: [...library.texts, ...textsIn(folder)],
  } satisfies Library;
}
