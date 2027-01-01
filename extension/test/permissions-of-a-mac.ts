import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import type { Bytes } from "chrome-vault/src/crypto";
import { z } from "chrome-vault/src/schemas";
import type { AskingMac } from "chrome-vault/test/asking-mac";
import { openedByTheMac } from "chrome-vault/test/asking-mac";
import {
  boundToADescription,
  descriptionByNode,
  sealByNode,
} from "chrome-vault/test/descriptions-by-node";
import type { PlaceOfADescription } from "chrome-vault/test/descriptions-by-node";
import type { PermissionOfTheFake } from "chrome-vault/test/fake-allowed-keys";
import { bytesAskedAs } from "chrome-vault/test/fake-server";
import { openedByNode } from "chrome-vault/test/opened-by-node";
import { plain } from "code-checks/values/kind";

const nameOfACopy = "pleand-vault/allowed-key/v1";

const textsByName = z.record(z.string(), z.string().nullable());

export const lineOfThePermissions = "GET /api/allowed-keys";

export const lineOfThePutOfThePermission = (id: string) =>
  `PUT /api/allowed-keys/${id}` as const;

export const lineOfTheEndOfThePermission = (id: string) =>
  `DELETE /api/allowed-keys/${id}` as const;

export const isOfAChange = (line: string) =>
  /^(?:PUT|DELETE) \/api\/allowed-keys\//u.test(line);

export const placeOf = (
  mac: AskingMac,
  { id, askingDevice, entry, version }: PermissionOfTheFake,
) =>
  ({
    person: mac.person().id,
    id,
    askingDevice,
    entry,
    version,
  }) satisfies PlaceOfADescription;

export function allowedTo(
  mac: AskingMac,
  entry: string,
  keyOfTheAccount: Bytes,
) {
  const person = mac.person();
  const kept = person.entries.get(entry);
  assert.ok(kept, `the account holds no entry ${entry}`);
  const place = {
    id: randomUUID(),
    askingDevice: mac.id,
    entry,
    version: kept.version,
  };
  const described = { ...place, person: person.id };
  const permission = {
    ...place,
    description: descriptionByNode(
      described,
      mac.keyOfTheQuestions,
      sealByNode(described, keyOfTheAccount),
    ),
    sealedKey: "AQ",
    allowedAt: mac.now(),
    hasEnded: false,
  } satisfies PermissionOfTheFake;
  person.permissions.push(permission);
  return person.permissions.at(-1) ?? permission;
}

export const keyInTheCopyOf = (
  mac: AskingMac,
  { id, entry, version, sealedKey }: PermissionOfTheFake,
) =>
  textsByName.parse(
    JSON.parse(
      openedByTheMac(
        sealedKey,
        mac.secrets(),
        [nameOfACopy, id, entry, plain(version)].join("\n"),
      ),
    ),
  );

export const describedIn = (mac: AskingMac, permission: PermissionOfTheFake) =>
  textsByName.parse(
    JSON.parse(
      new TextDecoder().decode(
        openedByNode(
          mac.keyOfTheQuestions,
          bytesAskedAs(permission.description),
          boundToADescription(placeOf(mac, permission)),
        ),
      ),
    ),
  );
