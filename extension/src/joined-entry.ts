import { digestOfThePart, fieldsOfThePart } from "chrome-vault/src/agreements";
import type {
  DigestsOfTheParts,
  PartOfAnEntry,
} from "chrome-vault/src/agreements";
import { joinedKeysOf } from "chrome-vault/src/keys-at-the-issuer";
import {
  digestOfAValue,
  joinedKeysSeenOf,
  joinedUsesOf,
} from "chrome-vault/src/uses-of-a-key";
import type { Entry } from "chrome-vault/src/vault";

export interface SideOfAMatch {
  entry: Entry;
  parts: DigestsOfTheParts;
}

export interface TwoSides {
  agreed: DigestsOfTheParts;
  device: SideOfAMatch;
  account: SideOfAMatch;
}

type NameOfASide = "device" | "account";

const isChanged = (
  { agreed, ...sides }: TwoSides,
  side: NameOfASide,
  part: PartOfAnEntry,
) => sides[side].parts[part] !== agreed[part];

async function changedWhatIsBeingSetAlone({ agreed, device }: TwoSides) {
  const { passwordBeingSet: _, keyBeingMade: __, ...rest } = device.entry;
  return (await digestOfThePart(rest, "password")) === agreed.password;
}

async function sideOfThePart(sides: TwoSides, part: PartOfAnEntry) {
  if (!isChanged(sides, "device", part)) return "account" satisfies NameOfASide;
  if (!isChanged(sides, "account", part)) return "device" satisfies NameOfASide;
  const { device, account } = sides;
  const comesFromTheAccount =
    device.parts[part] === account.parts[part] ||
    part === "change" ||
    (part === "password" &&
      (device.entry.password === account.entry.password ||
        (await changedWhatIsBeingSetAlone(sides))));
  return comesFromTheAccount ? ("account" satisfies NameOfASide) : null;
}

function markOfThePasswordIn(
  { device, account }: TwoSides,
  side: NameOfASide,
  changedAt: unknown,
) {
  const ofTheAccount = account.entry.passwordToChangeSince;
  const isLater =
    ofTheAccount !== undefined &&
    !(
      typeof changedAt === "string" &&
      Date.parse(ofTheAccount) <= Date.parse(changedAt)
    );
  return side === "account" || isLater
    ? ofTheAccount
    : device.entry.passwordToChangeSince;
}

export async function joinedEntry(sides: TwoSides) {
  const password = await sideOfThePart(sides, "password");
  const change = await sideOfThePart(sides, "change");
  const others = await sideOfThePart(sides, "others");
  if (password === null || change === null || others === null) return null;
  const { id, createdAt, updatedAt, passkeyToChangeSince } =
    sides[others].entry;
  const fieldsOfTheOthers = fieldsOfThePart(sides[others].entry, "others");
  const fieldsOfThePassword = fieldsOfThePart(
    sides[password].entry,
    "password",
  );
  const passwordToChangeSince = markOfThePasswordIn(
    sides,
    password,
    fieldsOfThePassword.passwordChangedAt,
  );
  const { password: present } = sides[password].entry;
  const entries = { account: sides.account.entry, device: sides.device.entry };
  const keysAtTheIssuer = joinedKeysOf(entries, present);
  const keysSeen = joinedKeysSeenOf(entries, await digestOfAValue(present));
  const uses = joinedUsesOf(entries);
  return {
    id,
    ...fieldsOfTheOthers,
    ...fieldsOfThePart(sides[change].entry, "change"),
    ...fieldsOfThePassword,
    password: present,
    ...(keysAtTheIssuer.length > 0 && { keysAtTheIssuer }),
    ...(keysSeen.length > 0 && { keysSeen }),
    ...(uses.length > 0 && { uses }),
    ...(createdAt !== undefined && { createdAt }),
    ...(updatedAt !== undefined && { updatedAt }),
    ...(passwordToChangeSince !== undefined && { passwordToChangeSince }),
    ...(passkeyToChangeSince !== undefined && { passkeyToChangeSince }),
  } satisfies Entry;
}
