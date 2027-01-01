import { createHash, createPublicKey, randomUUID, verify } from "node:crypto";

import { bytesOfBase64Url } from "chrome-vault/src/base64url";
import { firstGeneration } from "chrome-vault/src/company-statements";
import {
  countOfBytes,
  generation as generationKind,
  version as versionKind,
} from "chrome-vault/src/kinds-of-numbers";
import type {
  CountOfBytes,
  Generation,
  Version,
} from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import type {
  DeviceOfTheFake,
  PersonOfTheFake,
  StatusOfTheTests,
} from "chrome-vault/test/fake-server";
import { plain } from "code-checks/values/kind";

interface PartyOfTheFake {
  person: string;
  device: string;
}

export interface EnrollmentOfTheFake extends PartyOfTheFake {
  enrolledAt: Date;
  endedAt: Date | null;
  signer: PartyOfTheFake | null;
  signature: string | null;
  signedAt: Date | null;
}

export interface GrantOfTheFake extends PartyOfTheFake {
  id: string;
  signer: PartyOfTheFake;
  signature: string;
  addedAt: Date;
  endedAt: Date | null;
}

export interface WrappingOfAKeyOfTheFake {
  generation: Generation;
  receiver: string;
  writer: PartyOfTheFake;
  wrappedKey: string;
  signature: string;
}

export interface EntryOfACompanyOfTheFake {
  version: Version;
  deleted: boolean;
  generation: Generation;
  ciphertext: string;
  changedAt: Date;
}

export interface DeviceInAState extends PartyOfTheFake {
  address: string | null;
  isMember: boolean;
  mayManage: boolean;
  encryptionPublicKey: string;
  signaturePublicKey: string;
  enrolledAt: Date;
  endedAt: Date | null;
  signer: PartyOfTheFake | null;
  signature: string | null;
  hasTheNewestKey: boolean;
}

export interface WrappingInAState extends Omit<
  WrappingOfAKeyOfTheFake,
  "receiver"
> {}

export interface StateOfTheFake {
  devices: DeviceInAState[];
  grants: GrantOfTheFake[];
  newest: { generation: Generation; addedAt: Date } | null;
  wrappings: WrappingInAState[];
}

interface MembershipOfTheFake {
  mayManage: boolean;
}

export class CompanyOfTheFake {
  readonly id: string;
  readonly name: string;
  readonly members = new Map<string, MembershipOfTheFake>();
  readonly enrollments = new Array<EnrollmentOfTheFake>();
  readonly grants = new Array<GrantOfTheFake>();
  readonly generations = new Array<Date>();
  readonly wrappings = new Array<WrappingOfAKeyOfTheFake>();
  readonly entries = new Map<string, EntryOfACompanyOfTheFake>();
  shown: (state: StateOfTheFake, asking: string) => unknown = (state) => state;

  constructor(name: string, id: string) {
    this.name = name;
    this.id = id;
  }
}

export interface AskedOfACompany {
  person: PersonOfTheFake;
  device: DeviceOfTheFake;
  method: string;
  path: string;
  text: string;
}

interface WorldOfTheFake {
  people: Map<string, PersonOfTheFake>;
  nextMoment: () => Date;
}

const bytesOf = (length: CountOfBytes) =>
  z.string().refine((text) => bytesOfBase64Url(text)?.length === plain(length));

const signature = bytesOf(countOfBytes.of(64));
const numberOfAGeneration = z.unknown().refine(generationKind.is);
const identifier = z.uuid().toLowerCase();
const mostEntriesAtOnce = 40;
const identifiersOfEntries = z.array(identifier).max(mostEntriesAtOnce);
const wrappedKeyAsked = z.strictObject({
  wrappedKey: bytesOf(countOfBytes.of(126)),
  signature,
});
const rootAsked = z.strictObject({
  signature,
  grant: z.strictObject({ signature }),
  wrapping: wrappedKeyAsked.nullable(),
});
const enrollmentAsked = z.strictObject({ signature: signature.nullable() });
const grantAsked = z.strictObject({ device: identifier, signature });
const wrappingsAsked = z.strictObject({
  generation: numberOfAGeneration,
  wrappings: z
    .array(wrappedKeyAsked.extend({ device: identifier }))
    .min(1)
    .refine(
      (wrappings) =>
        new Set(wrappings.map(({ device }) => device)).size ===
        wrappings.length,
    ),
});
const entryAsked = z
  .strictObject({
    version: z.unknown().refine(versionKind.is),
    deleted: z.boolean(),
    generation: numberOfAGeneration,
    ciphertext: z.string().refine((text) => {
      const length = bytesOfBase64Url(text)?.length ?? 0;
      return length >= 1 && length <= 65_536;
    }),
  })
  .refine(({ version, deleted }) => plain(version) > 1 || !deleted);

const mostBytesOfABody = 128 * 1024;
const mostBytesOfABodyWithWrappings = 1024 * 1024;

const pathInACompany = /^\/api\/companies\/([^/?]+)\/?(.*)$/u;

export function isTooLargeForACompany({
  path,
  text,
}: Pick<AskedOfACompany, "path" | "text">) {
  const rest = pathInACompany.exec(path)?.[2];
  if (rest === undefined) return false;
  return (
    new TextEncoder().encode(text).length >
    (["wrappings", "generations"].includes(rest)
      ? mostBytesOfABodyWithWrappings
      : mostBytesOfABody)
  );
}

function jsonIn(text: string) {
  if (text === "") return {};
  try {
    return z.unknown().parse(JSON.parse(text));
  } catch {
    return undefined;
  }
}

const refusal = (
  status: StatusOfTheTests,
  reason: string,
  details: object = {},
) => ({
  status,
  body: { reason, ...details },
});

const notSigned = refusal(403, "not-signed");

const doesNotFit = refusal(400, "does-not-fit");
const notFound = refusal(404, "not-found");
const anotherState = refusal(409, "another-state");
const mayNotManage = refusal(403, "may-not-manage");
const done = { status: 200, body: null };

export function isSignedByNode(
  signaturePublicKey: string,
  signed: string,
  lines: string[],
) {
  const point = Buffer.from(signaturePublicKey, "base64url");
  return verify(
    "sha256",
    Buffer.from(lines.join("\n")),
    {
      key: createPublicKey({
        format: "jwk",
        key: {
          kty: "EC",
          crv: "P-256",
          x: point.subarray(1, 33).toString("base64url"),
          y: point.subarray(33).toString("base64url"),
        },
      }),
      dsaEncoding: "ieee-p1363",
    },
    Buffer.from(signed, "base64url"),
  );
}

const hashOf = (wrappedKey: string) =>
  createHash("sha256")
    .update(Buffer.from(wrappedKey, "base64url"))
    .digest("base64url");

interface DeviceWithItsPerson {
  person: string;
  device: DeviceOfTheFake;
}

const linesOf = ({ person, device }: DeviceWithItsPerson) => [
  person,
  device.id,
  device.encryptionPublicKey,
  device.signaturePublicKey,
];

export const linesOfAnEnrollment = (
  company: string,
  enrolled: DeviceWithItsPerson,
  signer: PartyOfTheFake,
) => [
  "pleand-vault/company/enrollment/v1",
  company,
  ...linesOf(enrolled),
  signer.person,
  signer.device,
];

export const linesOfAGrant = (
  grant: { company: string; id: string },
  granted: DeviceWithItsPerson,
  signer: PartyOfTheFake,
) => [
  "pleand-vault/company/grant/v1",
  grant.company,
  grant.id,
  ...linesOf(granted),
  signer.person,
  signer.device,
];

export const linesOfAWrapping = (
  wrapping: { company: string; generation: Generation; wrappedKey: string },
  receiver: PartyOfTheFake,
  writer: PartyOfTheFake,
) => [
  "pleand-vault/company/wrapping/v1",
  wrapping.company,
  String(plain(wrapping.generation)),
  receiver.person,
  receiver.device,
  writer.person,
  writer.device,
  hashOf(wrapping.wrappedKey),
];

const earlierOf = (one: Date | null, other: Date | null) => {
  if (one === null || other === null) return one ?? other;
  return one < other ? one : other;
};

const isOfARoot = (grant: GrantOfTheFake) =>
  grant.device === grant.signer.device;

export function companiesOfTheTests({ people, nextMoment }: WorldOfTheFake) {
  const companies = new Array<CompanyOfTheFake>();

  function personOfTheId(id: string) {
    const found = [...people].find(([, person]) => person.id === id);
    if (found === undefined) throw new Error("the company names no person");
    return { address: found[0], person: found[1] };
  }

  function deviceOfTheId(id: string) {
    for (const person of people.values()) {
      const device = person.devices.find((each) => each.id === id);
      if (device) return { person: person.id, device };
    }
    return null;
  }

  function newestOf(company: CompanyOfTheFake) {
    const addedAt = company.generations.at(-1);
    return addedAt === undefined
      ? null
      : { generation: generationKind.of(company.generations.length), addedAt };
  }

  function standingOf(company: CompanyOfTheFake, enrolled: PartyOfTheFake) {
    const enrollment = company.enrollments.find(
      ({ device }) => device === enrolled.device,
    );
    const named = deviceOfTheId(enrolled.device);
    if (enrollment === undefined || named === null) return null;
    const membership = company.members.get(enrollment.person);
    const endedAt = earlierOf(enrollment.endedAt, named.device.endedAt);
    const stands = endedAt === null && membership !== undefined;
    const holdsAGrant = company.grants.some(
      (each) => each.device === enrolled.device && each.endedAt === null,
    );
    return {
      enrollment,
      named,
      endedAt,
      membership,
      stands,
      standsSigned: stands && enrollment.signature !== null,
      holdsAGrant,
      maySign: stands && holdsAGrant && membership.mayManage,
      hasTheNewestKey: company.wrappings.some(
        (each) =>
          each.receiver === enrolled.device &&
          plain(each.generation) === company.generations.length,
      ),
    };
  }

  const standingsOf = (company: CompanyOfTheFake) =>
    company.enrollments.flatMap((each) => standingOf(company, each) ?? []);

  function isSignedSinceTheNewestRoot(
    company: CompanyOfTheFake,
    { signedAt }: EnrollmentOfTheFake,
  ) {
    const newest = company.grants.filter(isOfARoot).at(-1);
    return (
      newest !== undefined && signedAt !== null && signedAt >= newest.addedAt
    );
  }

  function stateFor(company: CompanyOfTheFake, asking: string) {
    return {
      devices: standingsOf(company).map(
        ({ enrollment, named, endedAt, membership, hasTheNewestKey }) => ({
          person: enrollment.person,
          address: membership ? personOfTheId(enrollment.person).address : null,
          isMember: membership !== undefined,
          mayManage: membership?.mayManage ?? false,
          device: enrollment.device,
          encryptionPublicKey: named.device.encryptionPublicKey,
          signaturePublicKey: named.device.signaturePublicKey,
          enrolledAt: enrollment.enrolledAt,
          endedAt,
          signer: enrollment.signer,
          signature: enrollment.signature,
          hasTheNewestKey,
        }),
      ),
      grants: company.grants,
      newest: newestOf(company),
      wrappings: company.wrappings
        .filter(({ receiver }) => receiver === asking)
        .map(({ generation, wrappedKey, writer, signature: signed }) => ({
          generation,
          wrappedKey,
          writer,
          signature: signed,
        })),
    } satisfies StateOfTheFake;
  }

  function setTheRoot(
    company: CompanyOfTheFake,
    asked: AskedOfACompany,
    id: string,
  ) {
    const read = rootAsked.safeParse(jsonIn(asked.text));
    if (!read.success) return doesNotFit;
    const own = { person: asked.person.id, device: asked.device.id };
    const isTheRootAlready = company.grants.some(
      (each) =>
        each.id === id &&
        each.device === own.device &&
        each.endedAt === null &&
        isOfARoot(each),
    );
    if (isTheRootAlready) return done;
    if (company.members.get(own.person)?.mayManage !== true)
      return mayNotManage;
    const { wrapping } = read.data;
    const grant = { ...read.data.grant, id };
    const standing = standingOf(company, own);
    const isTaken =
      wrapping === null
        ? company.generations.length > 0 &&
          company.grants.every((each) => each.id !== id) &&
          (standing === null || standing.endedAt === null) &&
          standingsOf(company).every(({ maySign }) => !maySign)
        : company.generations.length === 0 && company.grants.length === 0;
    if (!isTaken) return anotherState;
    const root = { person: own.person, device: asked.device };
    const key = asked.device.signaturePublicKey;
    if (
      !isSignedByNode(
        key,
        read.data.signature,
        linesOfAnEnrollment(company.id, root, own),
      ) ||
      !isSignedByNode(
        key,
        grant.signature,
        linesOfAGrant({ company: company.id, id: grant.id }, root, own),
      ) ||
      (wrapping !== null &&
        !isSignedByNode(
          key,
          wrapping.signature,
          linesOfAWrapping(
            {
              company: company.id,
              generation: firstGeneration,
              wrappedKey: wrapping.wrappedKey,
            },
            own,
            own,
          ),
        ))
    )
      return doesNotFit;
    const now = nextMoment();
    for (const each of company.grants) each.endedAt ??= now;
    if (standing === null)
      company.enrollments.push({
        ...own,
        enrolledAt: now,
        endedAt: null,
        signer: own,
        signature: read.data.signature,
        signedAt: now,
      });
    else if (standing.enrollment.signature === null)
      Object.assign(standing.enrollment, {
        signer: own,
        signature: read.data.signature,
        signedAt: now,
      });
    company.grants.push({
      id: grant.id,
      ...own,
      signer: own,
      signature: grant.signature,
      addedAt: now,
      endedAt: null,
    });
    if (wrapping !== null) {
      company.generations.push(now);
      company.wrappings.push({
        generation: firstGeneration,
        receiver: own.device,
        writer: own,
        ...wrapping,
      });
    }
    return { status: 201, body: null };
  }

  function waitForASignature(
    company: CompanyOfTheFake,
    asked: AskedOfACompany,
  ) {
    const own = { person: asked.person.id, device: asked.device.id };
    const standing = standingOf(company, own);
    if (standing !== null)
      return standing.enrollment.signature !== null || !standing.stands
        ? anotherState
        : done;
    if (!company.grants.some(isOfARoot)) return anotherState;
    company.enrollments.push({
      ...own,
      enrolledAt: nextMoment(),
      endedAt: null,
      signer: null,
      signature: null,
      signedAt: null,
    });
    return done;
  }

  function addAFurtherDevice(
    company: CompanyOfTheFake,
    asked: AskedOfACompany,
    added: { device: string; signature: string },
  ) {
    const own = { person: asked.person.id, device: asked.device.id };
    const further = asked.person.devices.find(({ id }) => id === added.device);
    if (further === undefined) return notFound;
    const signer = standingOf(company, own);
    if (
      further.endedAt !== null ||
      signer?.standsSigned !== true ||
      !(
        signer.holdsAGrant ||
        isSignedSinceTheNewestRoot(company, signer.enrollment)
      )
    )
      return anotherState;
    const lines = linesOfAnEnrollment(
      company.id,
      { person: own.person, device: further },
      own,
    );
    if (
      !isSignedByNode(asked.device.signaturePublicKey, added.signature, lines)
    )
      return doesNotFit;
    const now = nextMoment();
    company.enrollments.push({
      person: own.person,
      device: further.id,
      enrolledAt: now,
      endedAt: null,
      signer: own,
      signature: added.signature,
      signedAt: now,
    });
    return done;
  }

  function enroll(
    company: CompanyOfTheFake,
    asked: AskedOfACompany,
    device: string,
  ) {
    const read = enrollmentAsked.safeParse(jsonIn(asked.text));
    if (!read.success) return doesNotFit;
    const own = { person: asked.person.id, device: asked.device.id };
    const given = read.data.signature;
    if (given === null)
      return device === own.device
        ? waitForASignature(company, asked)
        : doesNotFit;
    const enrolled = company.enrollments.find((each) => each.device === device);
    const standing = enrolled ? standingOf(company, enrolled) : null;
    if (standing === null)
      return addAFurtherDevice(company, asked, { device, signature: given });
    if (standingOf(company, own)?.maySign !== true) return mayNotManage;
    if (
      !standing.stands ||
      isSignedSinceTheNewestRoot(company, standing.enrollment)
    )
      return anotherState;
    const lines = linesOfAnEnrollment(company.id, standing.named, own);
    if (!isSignedByNode(asked.device.signaturePublicKey, given, lines))
      return doesNotFit;
    Object.assign(standing.enrollment, {
      signer: own,
      signature: given,
      signedAt: nextMoment(),
    });
    return done;
  }

  function endAnEnrollment(
    company: CompanyOfTheFake,
    asked: AskedOfACompany,
    device: string,
  ) {
    const enrolled = company.enrollments.find((each) => each.device === device);
    if (enrolled === undefined) return notFound;
    if (
      enrolled.person !== asked.person.id &&
      company.members.get(asked.person.id)?.mayManage !== true
    )
      return mayNotManage;
    const now = nextMoment();
    enrolled.endedAt ??= now;
    for (const grant of company.grants)
      if (grant.device === device) grant.endedAt ??= now;
    return done;
  }

  function giveAGrant(
    company: CompanyOfTheFake,
    asked: AskedOfACompany,
    id: string,
  ) {
    const read = grantAsked.safeParse(jsonIn(asked.text));
    if (!read.success) return doesNotFit;
    const own = { person: asked.person.id, device: asked.device.id };
    if (standingOf(company, own)?.maySign !== true) return mayNotManage;
    const enrolled = company.enrollments.find(
      (each) => each.device === read.data.device,
    );
    const granted = enrolled ? standingOf(company, enrolled) : null;
    if (granted === null) return notFound;
    if (
      !granted.standsSigned ||
      granted.membership?.mayManage !== true ||
      granted.holdsAGrant ||
      company.grants.some((each) => each.id === id)
    )
      return anotherState;
    const lines = linesOfAGrant(
      { company: company.id, id },
      granted.named,
      own,
    );
    if (
      !isSignedByNode(
        asked.device.signaturePublicKey,
        read.data.signature,
        lines,
      )
    )
      return doesNotFit;
    company.grants.push({
      id,
      person: granted.enrollment.person,
      device: granted.enrollment.device,
      signer: own,
      signature: read.data.signature,
      addedAt: nextMoment(),
      endedAt: null,
    });
    return done;
  }

  function wrappingsToWrite(
    company: CompanyOfTheFake,
    asked: AskedOfACompany,
    { generation, wrappings }: z.infer<typeof wrappingsAsked>,
  ) {
    const writer = { person: asked.person.id, device: asked.device.id };
    const receivers = new Map(
      standingsOf(company)
        .filter(({ standsSigned }) => standsSigned)
        .map(({ enrollment }) => [enrollment.device, enrollment] as const),
    );
    if (wrappings.some(({ device }) => !receivers.has(device)))
      return anotherState;
    const areSigned = wrappings.every((each) => {
      const receiver = receivers.get(each.device);
      return (
        receiver !== undefined &&
        isSignedByNode(
          asked.device.signaturePublicKey,
          each.signature,
          linesOfAWrapping(
            { company: company.id, generation, wrappedKey: each.wrappedKey },
            receiver,
            writer,
          ),
        )
      );
    });
    return areSigned
      ? wrappings.map(
          ({ device, ...wrapped }) =>
            ({
              generation,
              receiver: device,
              writer,
              ...wrapped,
            }) satisfies WrappingOfAKeyOfTheFake,
        )
      : doesNotFit;
  }

  function writeWrappings(company: CompanyOfTheFake, asked: AskedOfACompany) {
    const read = wrappingsAsked.safeParse(jsonIn(asked.text));
    if (!read.success) return doesNotFit;
    const own = { person: asked.person.id, device: asked.device.id };
    const writer = standingOf(company, own);
    if (
      plain(read.data.generation) !== company.generations.length ||
      writer?.standsSigned !== true
    )
      return anotherState;
    if (!writer.hasTheNewestKey) return refusal(403, "has-no-key");
    const written = wrappingsToWrite(company, asked, read.data);
    if (!Array.isArray(written)) return written;
    if (
      written.some((each) =>
        company.wrappings.some(
          ({ generation, receiver }) =>
            generation === each.generation && receiver === each.receiver,
        ),
      )
    )
      return anotherState;
    company.wrappings.push(...written);
    return done;
  }

  function turnTheKey(company: CompanyOfTheFake, asked: AskedOfACompany) {
    const read = wrappingsAsked.safeParse(jsonIn(asked.text));
    if (
      !read.success ||
      read.data.wrappings.every(({ device }) => device !== asked.device.id)
    )
      return doesNotFit;
    const own = { person: asked.person.id, device: asked.device.id };
    const writer = standingOf(company, own);
    const mayTurn =
      writer?.standsSigned === true &&
      (writer.hasTheNewestKey ||
        (writer.maySign &&
          standingsOf(company).every(
            ({ stands, hasTheNewestKey }) => !stands || !hasTheNewestKey,
          )));
    if (
      company.generations.length === 0 ||
      plain(read.data.generation) !== company.generations.length + 1 ||
      !mayTurn
    )
      return anotherState;
    const written = wrappingsToWrite(company, asked, read.data);
    if (!Array.isArray(written)) return written;
    const addedAt = nextMoment();
    company.generations.push(addedAt);
    company.wrappings.push(...written);
    return { status: 201, body: { addedAt } };
  }

  function isSignedForTheEntries(
    company: CompanyOfTheFake,
    asked: AskedOfACompany,
  ) {
    const own = { person: asked.person.id, device: asked.device.id };
    const enrollment = standingOf(company, own)?.enrollment;
    return enrollment?.endedAt === null && enrollment.signature !== null;
  }

  function entriesOf(
    company: CompanyOfTheFake,
    asked: AskedOfACompany,
    query: string | undefined,
  ) {
    const wanted =
      query === undefined ? null : new URLSearchParams(query).getAll("id");
    if (!identifiersOfEntries.safeParse(wanted ?? []).success)
      return doesNotFit;
    if (!isSignedForTheEntries(company, asked)) return notSigned;
    return {
      status: 200,
      body: {
        entries: [...company.entries]
          .filter(([id]) => wanted?.includes(id) ?? true)
          .toSorted(([one], [other]) => (one < other ? -1 : 1))
          .map(([id, { ciphertext, ...listed }]) =>
            wanted === null ? { id, ...listed } : { id, ...listed, ciphertext },
          ),
      },
    };
  }

  function writeAnEntry(
    company: CompanyOfTheFake,
    asked: AskedOfACompany,
    id: string,
  ) {
    const read = entryAsked.safeParse(jsonIn(asked.text));
    if (!read.success) return doesNotFit;
    if (!isSignedForTheEntries(company, asked)) return notSigned;
    const { version, deleted, generation } = read.data;
    const kept = company.entries.get(id);
    const versionKept = kept === undefined ? 0 : plain(kept.version);
    const isDeleted = kept?.deleted ?? false;
    if (isDeleted || versionKept !== plain(version) - 1)
      return refusal(409, "another-version", {
        version: versionKept,
        deleted: isDeleted,
      });
    if (plain(generation) !== company.generations.length)
      return refusal(409, "another-generation", {
        generation: company.generations.length,
      });
    company.entries.set(id, { ...read.data, changedAt: nextMoment() });
    return { status: 200, body: { version, deleted } };
  }

  function aboutTheEntries(
    company: CompanyOfTheFake,
    asked: AskedOfACompany,
    rest: string,
  ) {
    const [path, query] = rest.split("?");
    if (asked.method === "GET" && path === "entries")
      return entriesOf(company, asked, query);
    const written = /^entries\/([^/?]+)$/u.exec(rest)?.[1];
    return asked.method === "PUT" && written !== undefined
      ? writeAnEntry(company, asked, written)
      : notFound;
  }

  function toldInACompany(
    company: CompanyOfTheFake,
    asked: AskedOfACompany,
    rest: string,
  ) {
    const line = `${asked.method} ${rest}` as const;
    if (line === "GET ")
      return {
        status: 200,
        body: company.shown(
          stateFor(company, asked.device.id),
          asked.device.id,
        ),
      };
    const named = /^(?:devices|grants|entries|roots)\/([^/?:]+)/u.exec(
      rest,
    )?.[1];
    if (named !== undefined && !identifier.safeParse(named).success)
      return doesNotFit;
    const root = /^PUT roots\/([^/?]+)$/u.exec(line)?.[1];
    if (root !== undefined) return setTheRoot(company, asked, root);
    if (line === "POST wrappings") return writeWrappings(company, asked);
    if (line === "POST generations") return turnTheKey(company, asked);
    const enrolled = /^PUT devices\/([^/?]+)$/u.exec(line)?.[1];
    if (enrolled !== undefined) return enroll(company, asked, enrolled);
    const ended = /^POST devices\/([^/?:]+):end$/u.exec(line)?.[1];
    if (ended !== undefined) return endAnEnrollment(company, asked, ended);
    const granted = /^PUT grants\/([^/?]+)$/u.exec(line)?.[1];
    if (granted !== undefined) return giveAGrant(company, asked, granted);
    return aboutTheEntries(company, asked, rest);
  }

  function told(asked: AskedOfACompany) {
    if (asked.path === "/api/companies")
      return {
        status: 200,
        body: {
          companies: companies.flatMap(({ id, name, members }) => {
            const membership = members.get(asked.person.id);
            return membership
              ? [{ id, name, mayManage: membership.mayManage }]
              : [];
          }),
        },
      };
    const found = pathInACompany.exec(asked.path);
    if (!found) return null;
    const [, id = "", rest = ""] = found;
    const named = identifier.safeParse(id);
    if (!named.success) return doesNotFit;
    const company = companies.find((each) => each.id === named.data);
    return company?.members.has(asked.person.id) === true
      ? toldInACompany(company, asked, rest.toLowerCase())
      : notFound;
  }

  function add(name: string, id: string = randomUUID()) {
    const company = new CompanyOfTheFake(name, id);
    companies.push(company);
    return company;
  }

  const companiesOf = (person: string) =>
    companies.filter(({ members }) => members.has(person)).map(({ id }) => id);

  return { told, add, companiesOf };
}
