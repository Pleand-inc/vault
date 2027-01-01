import { bytesOfBase64Url } from "chrome-vault/src/base64url";
import { countOfBytes, version } from "chrome-vault/src/kinds-of-numbers";
import type { CountOfBytes } from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import type {
  PersonOfTheFake,
  StatusOfTheTests,
} from "chrome-vault/test/fake-server";
import { plain } from "code-checks/values/kind";

const mostBytesOfADescription = countOfBytes.of(4096);
const mostBytesOfASealedKey = countOfBytes.of(65_536);

const bytesUpTo = (most: CountOfBytes) =>
  z.string().refine((text) => {
    const length = bytesOfBase64Url(text)?.length ?? 0;
    return length >= 1 && length <= plain(most);
  });

const permissionAsked = z.strictObject({
  askingDevice: z.uuid(),
  entry: z.uuid(),
  version: z.unknown().refine(version.is),
  description: bytesUpTo(mostBytesOfADescription),
  sealedKey: bytesUpTo(mostBytesOfASealedKey),
});

type PermissionAsked = z.infer<typeof permissionAsked>;

export interface PermissionOfTheFake extends PermissionAsked {
  id: string;
  allowedAt: Date;
  hasEnded: boolean;
}

export interface DayOfUsesOfTheFake {
  entry: string;
  askingDevice: string;
  firstAt: Date;
  lastAt: Date;
  times: unknown;
}

export interface AskedOfThePermissions {
  person: PersonOfTheFake;
  line: string;
  text: string;
}

const refusedWith = (
  status: StatusOfTheTests,
  reason: string,
  details: Record<string, unknown> = {},
) => ({ status, body: { reason, ...details } });

const notFound = refusedWith(404, "not-found");

const anotherState = refusedWith(409, "another-state");

const answered = ({
  id,
  askingDevice,
  entry,
  version: sealedAt,
  allowedAt,
}: PermissionOfTheFake) => ({
  id,
  askingDevice,
  entry,
  version: sealedAt,
  allowedAt,
});

export const standingPermissionsOf = ({
  permissions,
  askingDevices,
  entries,
}: PersonOfTheFake) =>
  permissions.filter(
    ({ askingDevice, entry, hasEnded }) =>
      !hasEnded &&
      askingDevices.some(
        ({ id, endedAt }) => id === askingDevice && endedAt === null,
      ) &&
      entries.get(entry)?.deleted === false,
  );

function put(
  { person, text }: AskedOfThePermissions,
  id: string,
  now: () => Date,
) {
  const read = permissionAsked.safeParse(JSON.parse(text));
  if (!read.success) return refusedWith(400, "does-not-fit");
  const asked = read.data;
  const device = person.askingDevices.find(
    (each) => each.id === asked.askingDevice && each.endedAt === null,
  );
  const entry = person.entries.get(asked.entry);
  if (device === undefined || entry === undefined || entry.deleted)
    return notFound;
  const held = person.permissions.find((each) => each.id === id);
  const isOfAnotherPlace =
    held !== undefined &&
    (held.hasEnded ||
      held.askingDevice !== asked.askingDevice ||
      held.entry !== asked.entry);
  const isAllowedAlready = standingPermissionsOf(person).some(
    (each) =>
      each.id !== id &&
      each.askingDevice === asked.askingDevice &&
      each.entry === asked.entry,
  );
  if (isOfAnotherPlace || isAllowedAlready) return anotherState;
  if (plain(entry.version) !== plain(asked.version))
    return refusedWith(409, "another-version", { version: entry.version });
  if (held === undefined) {
    const added = { id, ...asked, allowedAt: now(), hasEnded: false };
    person.permissions.push(added);
    return { status: 201 as const, body: answered(added) };
  }
  if (plain(asked.version) > plain(held.version)) Object.assign(held, asked);
  return { status: 200 as const, body: answered(held) };
}

function ended({ person }: AskedOfThePermissions, id: string) {
  const found = person.permissions.find((each) => each.id === id);
  if (found !== undefined) found.hasEnded = true;
  return { status: 204 as const, body: null };
}

export function permissionsOfTheTests(now: () => Date) {
  return {
    told(asked: AskedOfThePermissions) {
      if (asked.line === "GET /api/allowed-keys")
        return {
          status: 200 as const,
          body: {
            value: standingPermissionsOf(asked.person).map((each) => ({
              ...answered(each),
              description: each.description,
            })),
          },
        };
      if (asked.line.startsWith("GET /api/allowed-key-uses?timeZone="))
        return {
          status: 200 as const,
          body: { value: asked.person.usesAtTheComputers },
        };
      const named = /^(PUT|DELETE) \/api\/allowed-keys\/([^/]+)$/u.exec(
        asked.line,
      );
      const id = named?.[2];
      if (id === undefined) return null;
      return named?.[1] === "PUT" ? put(asked, id, now) : ended(asked, id);
    },
  };
}
