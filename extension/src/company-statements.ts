import type { DeviceWithAClock } from "chrome-vault/src/clock-of-a-device";
import { keyWrappedFor } from "chrome-vault/src/company-keys";
import {
  signedBy,
  textOfAGrant,
  textOfAWrapping,
  textOfAnEnrollment,
} from "chrome-vault/src/company-signatures";
import type { DeviceWithPublicKeys } from "chrome-vault/src/company-signatures";
import { generation as generationKind } from "chrome-vault/src/kinds-of-numbers";
import type { Generation } from "chrome-vault/src/kinds-of-numbers";
import type {
  NewGrant,
  NewRoot,
  WrappedKeyForADevice,
} from "chrome-vault/src/server-of-companies";
import type { FoundRoot } from "chrome-vault/src/standing-of-a-company";

export interface KeyOfAGeneration {
  company: string;
  generation: Generation;
  key: string;
}

export const firstGeneration = generationKind.of(1);

const newIdentifier = () => globalThis.crypto.randomUUID();

export const withItsPublicKeys = ({
  person,
  device,
  keyPairs,
}: DeviceWithAClock) =>
  ({
    person,
    device,
    encryptionPublicKey: keyPairs.encryption.publicKey,
    signaturePublicKey: keyPairs.signature.publicKey,
  }) satisfies DeviceWithPublicKeys;

export const enrollmentSignedBy = (
  signer: DeviceWithAClock,
  company: string,
  enrolled: DeviceWithPublicKeys,
) =>
  signedBy(signer.keyPairs, textOfAnEnrollment({ company, enrolled, signer }));

export async function grantBy(
  signer: DeviceWithAClock,
  company: string,
  granted: DeviceWithPublicKeys,
) {
  const grant = newIdentifier();
  return {
    company,
    grant,
    device: granted.device,
    signature: await signedBy(
      signer.keyPairs,
      textOfAGrant({ company, grant, granted, signer }),
    ),
  } satisfies NewGrant;
}

export async function wrappingBy(
  writer: DeviceWithAClock,
  { company, generation, key }: KeyOfAGeneration,
  receiver: DeviceWithPublicKeys,
) {
  const { person, device, encryptionPublicKey } = receiver;
  const wrappedKey = await keyWrappedFor(
    encryptionPublicKey,
    { company, generation, person, device },
    key,
  );
  return {
    device,
    wrappedKey,
    signature: await signedBy(
      writer.keyPairs,
      await textOfAWrapping({
        company,
        generation,
        receiver,
        writer,
        wrappedKey,
      }),
    ),
  } satisfies WrappedKeyForADevice;
}

export async function rootBy(
  signer: DeviceWithAClock,
  company: string,
  key: string | null,
) {
  const root = withItsPublicKeys(signer);
  const grant = await grantBy(signer, company, root);
  const wrapping =
    key === null
      ? null
      : await wrappingBy(
          signer,
          { company, generation: firstGeneration, key },
          root,
        );
  return {
    request: {
      company,
      signature: await enrollmentSignedBy(signer, company, root),
      grant: { id: grant.grant, signature: grant.signature },
      wrapping: wrapping && {
        wrappedKey: wrapping.wrappedKey,
        signature: wrapping.signature,
      },
    } satisfies NewRoot,
    found: {
      root,
      signatureOfItsGrant: grant.signature,
    } satisfies FoundRoot,
  };
}
