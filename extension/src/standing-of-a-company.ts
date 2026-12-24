import {
  textOfAGrant,
  textOfAWrapping,
  textOfAnEnrollment,
} from "chrome-vault/src/company-signatures";
import type { PartyOfACompany } from "chrome-vault/src/company-signatures";
import { isSignedUnder } from "chrome-vault/src/device-keys";
import { noGeneration } from "chrome-vault/src/kept-companies";
import type {
  KeptCompany,
  RootOfACompany,
} from "chrome-vault/src/kept-companies";
import type {
  EnrolledDevice,
  GrantOfACompany,
  StateOfACompany,
  WrappingOfACompany,
} from "chrome-vault/src/server-of-companies";

interface SignedStatement {
  signer: EnrolledDevice;
  signature: string;
  needsAGrant: boolean;
  makesARoot: boolean;
}

interface SignedEnrollment extends SignedStatement {
  device: EnrolledDevice;
}

interface SignedGrant extends SignedStatement {
  grant: GrantOfACompany;
}

interface SignedWrapping extends SignedStatement {
  wrapping: WrappingOfACompany;
}

export interface CheckedState {
  company: string;
  state: StateOfACompany;
  enrollments: SignedEnrollment[];
  grants: SignedGrant[];
  wrappings: SignedWrapping[];
}

export interface FoundRoot {
  root: RootOfACompany;
  signatureOfItsGrant: string;
}

interface Asking {
  company: string;
  receiver: PartyOfACompany;
}

const deviceIn = (state: StateOfACompany, named: PartyOfACompany | null) =>
  state.devices.find(
    ({ person, device }) => person === named?.person && device === named.device,
  );

async function enrollmentsThatHoldIn(company: string, state: StateOfACompany) {
  const held = new Array<SignedEnrollment>();
  for (const device of state.devices) {
    const signer = deviceIn(state, device.signer);
    if (signer === undefined || device.signature === null) continue;
    const text = textOfAnEnrollment({ company, enrolled: device, signer });
    if (await isSignedUnder(signer.signaturePublicKey, device.signature, text))
      held.push({
        device,
        signer,
        signature: device.signature,
        needsAGrant: signer.person !== device.person,
        makesARoot: false,
      });
  }
  return held;
}

async function grantsThatHoldIn(company: string, state: StateOfACompany) {
  const held = new Array<SignedGrant>();
  for (const grant of state.grants) {
    const granted = deviceIn(state, grant);
    const signer = deviceIn(state, grant.signer);
    if (granted === undefined || signer === undefined) continue;
    const text = textOfAGrant({ company, grant: grant.id, granted, signer });
    if (await isSignedUnder(signer.signaturePublicKey, grant.signature, text))
      held.push({
        grant,
        signer,
        signature: grant.signature,
        needsAGrant: true,
        makesARoot: grant.device === signer.device,
      });
  }
  return held;
}

async function wrappingsThatHoldIn(
  { company, receiver }: Asking,
  state: StateOfACompany,
) {
  const held = new Array<SignedWrapping>();
  for (const wrapping of state.wrappings) {
    const writer = deviceIn(state, wrapping.writer);
    if (writer === undefined) continue;
    const text = await textOfAWrapping({
      company,
      receiver,
      writer,
      generation: wrapping.generation,
      wrappedKey: wrapping.wrappedKey,
    });
    if (
      await isSignedUnder(writer.signaturePublicKey, wrapping.signature, text)
    )
      held.push({
        wrapping,
        signer: writer,
        signature: wrapping.signature,
        needsAGrant: false,
        makesARoot: false,
      });
  }
  return held;
}

export async function checkedStateOf(asking: Asking, state: StateOfACompany) {
  return {
    company: asking.company,
    state,
    enrollments: await enrollmentsThatHoldIn(asking.company, state),
    grants: await grantsThatHoldIn(asking.company, state),
    wrappings: await wrappingsThatHoldIn(asking, state),
  } satisfies CheckedState;
}

export const holdsTheRoot = (state: StateOfACompany, root: RootOfACompany) => {
  const named = deviceIn(state, root);
  return (
    named?.encryptionPublicKey === root.encryptionPublicKey &&
    named.signaturePublicKey === root.signaturePublicKey
  );
};

const rootsByTheirAge = ({ grants }: CheckedState) =>
  grants
    .filter(({ makesARoot }) => makesARoot)
    .toSorted(
      (one, other) =>
        one.grant.addedAt.getTime() - other.grant.addedAt.getTime(),
    );

export function tookThePlaceOfAnotherRoot(
  checked: CheckedState,
  { device }: RootOfACompany,
) {
  const devices = rootsByTheirAge(checked).map(({ signer }) => signer.device);
  return devices
    .slice(0, Math.max(0, devices.lastIndexOf(device)))
    .some((each) => each !== device);
}

export function newestRootOf(checked: CheckedState) {
  const newest = rootsByTheirAge(checked).at(-1);
  if (newest === undefined) return null;
  const { person, device, encryptionPublicKey, signaturePublicKey } =
    newest.signer;
  return {
    root: { person, device, encryptionPublicKey, signaturePublicKey },
    signatureOfItsGrant: newest.signature,
  } satisfies FoundRoot;
}

const together = (...lists: string[][]) =>
  [...new Set(lists.flat())].toSorted();

export const withTheRoot = (
  kept: KeptCompany,
  { root, signatureOfItsGrant }: FoundRoot,
) =>
  ({
    ...kept,
    root,
    signaturesRead: together(kept.signaturesRead, [signatureOfItsGrant]),
  }) satisfies KeptCompany;

export class StandingOfACompany {
  private readonly checked: CheckedState;
  private readonly kept: KeptCompany;
  private readonly signed = new Set<string>();
  private readonly grantsThatCount = new Set<SignedGrant>();

  constructor(checked: CheckedState, kept: KeptCompany) {
    this.checked = checked;
    this.kept = kept;
    if (kept.root !== null) this.signed.add(kept.root.device);
    while (this.countsFurther());
  }

  counts(device: EnrolledDevice) {
    return this.signed.has(device.device);
  }

  stands(device: EnrolledDevice) {
    return (
      device.endedAt === null &&
      device.isMember &&
      !this.kept.devicesThatEnded.includes(device.device)
    );
  }

  standsSigned(device: EnrolledDevice) {
    return this.stands(device) && this.counts(device);
  }

  waits(device: EnrolledDevice) {
    return this.stands(device) && !this.counts(device);
  }

  holdsAGrant(device: EnrolledDevice) {
    return [...this.grantsThatCount].some(
      ({ grant }) =>
        grant.device === device.device &&
        grant.endedAt === null &&
        !this.kept.grantsThatEnded.some((each) => each.grant === grant.id),
    );
  }

  maySign(device: EnrolledDevice) {
    return (
      this.standsSigned(device) && device.mayManage && this.holdsAGrant(device)
    );
  }

  someoneMaySign() {
    return this.checked.state.devices.some((device) => this.maySign(device));
  }

  rootSignedItselfAt() {
    return [...this.grantsThatCount]
      .filter(
        ({ grant, signer }) =>
          grant.device === signer.device &&
          signer.device === this.kept.root?.device,
      )
      .map(({ grant }) => grant.addedAt)
      .toSorted((one, other) => other.getTime() - one.getTime())
      .at(0);
  }

  wrappingsToTake() {
    return this.checked.wrappings.filter(
      (each) =>
        this.counts(each.signer) &&
        this.isInTime(each) &&
        !this.kept.devicesThatEnded.includes(each.signer.device),
    );
  }

  learned() {
    const { state, enrollments, grants, wrappings } = this.checked;
    const { devices } = state;
    const named = new Set(devices.map(({ person }) => person));
    const personsAfter = (
      before: string[],
      holds: (device: EnrolledDevice) => boolean,
    ) =>
      together(
        before.filter((person) => !named.has(person)),
        devices.filter(holds).map(({ person }) => person),
      );
    const grantsBefore = this.kept.grantsThatEnded;
    const generationBefore = this.kept.newestGeneration;
    const generationRead = state.newest?.generation ?? noGeneration;
    return {
      ...this.kept,
      newestGeneration:
        generationRead > generationBefore ? generationRead : generationBefore,
      signaturesRead: together(
        this.kept.signaturesRead,
        [...enrollments, ...grants, ...wrappings]
          .filter((each) => this.isInTime(each))
          .map(({ signature }) => signature),
      ),
      devicesThatEnded: together(
        this.kept.devicesThatEnded,
        devices
          .filter(({ endedAt }) => endedAt !== null)
          .map(({ device }) => device),
      ),
      grantsThatEnded: [
        ...grantsBefore,
        ...state.grants
          .filter(
            ({ id, endedAt }) =>
              endedAt !== null &&
              grantsBefore.every(({ grant }) => grant !== id),
          )
          .map(({ id, device }) => ({ grant: id, device })),
      ],
      personsWhoAreNoMember: personsAfter(
        this.kept.personsWhoAreNoMember,
        ({ isMember }) => !isMember,
      ),
      personsWhoMayNotManage: personsAfter(
        this.kept.personsWhoMayNotManage,
        ({ mayManage }) => !mayManage,
      ),
    } satisfies KeptCompany;
  }

  private countsFurther() {
    const before = this.signed.size + this.grantsThatCount.size;
    for (const each of this.checked.grants)
      if (this.isInTime(each) && this.mayGiveAGrant(each.signer))
        this.grantsThatCount.add(each);
    for (const each of this.checked.enrollments)
      if (this.isInTime(each) && this.maySignFor(each))
        this.signed.add(each.device.device);
    return this.signed.size + this.grantsThatCount.size > before;
  }

  private everHeldAGrant(device: EnrolledDevice) {
    return [...this.grantsThatCount].some(
      ({ grant }) => grant.device === device.device,
    );
  }

  private mayGiveAGrant(signer: EnrolledDevice) {
    return (
      signer.device === this.kept.root?.device ||
      (this.counts(signer) && this.everHeldAGrant(signer))
    );
  }

  private maySignFor({ signer, needsAGrant }: SignedEnrollment) {
    return this.counts(signer) && (!needsAGrant || this.everHeldAGrant(signer));
  }

  private isInTime(statement: SignedStatement) {
    const { signature, signer, needsAGrant } = statement;
    if (this.kept.signaturesRead.includes(signature)) return true;
    if (this.kept.devicesThatEnded.includes(signer.device)) return false;
    if (
      !signer.isMember &&
      this.kept.personsWhoAreNoMember.includes(signer.person)
    )
      return false;
    if (!needsAGrant) return true;
    if (
      !signer.mayManage &&
      this.kept.personsWhoMayNotManage.includes(signer.person)
    )
      return false;
    return this.makesTheKeptRootAgain(statement) || this.hasItsGrant(signer);
  }

  private makesTheKeptRootAgain({ signer, makesARoot }: SignedStatement) {
    return makesARoot && signer.device === this.kept.root?.device;
  }

  private hasItsGrant(signer: EnrolledDevice) {
    return (
      this.kept.grantsThatEnded.every(
        ({ device }) => device !== signer.device,
      ) || this.holdsAGrant(signer)
    );
  }
}
