import { sealHolds } from "chrome-vault/src/account-keys";
import { base64UrlOf } from "chrome-vault/src/base64url";
import {
  CannotGoOn,
  EntriesOfACompany,
} from "chrome-vault/src/company-entries";
import { keyIn, newKeyOfACompany } from "chrome-vault/src/company-keys";
import {
  enrollmentSignedBy,
  firstGeneration,
  grantBy,
  rootBy,
  withItsPublicKeys,
  wrappingBy,
} from "chrome-vault/src/company-statements";
import type { KeyOfAGeneration } from "chrome-vault/src/company-statements";
import { whileConnectedAs } from "chrome-vault/src/connection";
import type { OpenVault } from "chrome-vault/src/connection";
import type { Bytes } from "chrome-vault/src/crypto";
import {
  companyNotKeptYet,
  keepTheCompanies,
  keptCompaniesOf,
  keyOfTheNewestGenerationIn,
  noGeneration,
  sameKept,
  withoutItsNameAndKeys,
} from "chrome-vault/src/kept-companies";
import type {
  KeptCompany,
  RootOfACompany,
} from "chrome-vault/src/kept-companies";
import { generation as generations } from "chrome-vault/src/kinds-of-numbers";
import {
  companiesHeldIn,
  leaveTheCompanies,
} from "chrome-vault/src/leaving-companies";
import { MatchOfAPlace } from "chrome-vault/src/match-of-a-place";
import type { RunOfAMatch } from "chrome-vault/src/match-of-a-place";
import { devicesOf } from "chrome-vault/src/server";
import type { Answer, SigningDevice } from "chrome-vault/src/server";
import {
  addAGeneration,
  addARoot,
  companiesOf,
  enrollADevice,
  giveAGrant,
  stateOf,
  writeWrappings,
} from "chrome-vault/src/server-of-companies";
import type {
  CompanyOfThePerson,
  EnrolledDevice,
  NewWrappings,
  StateOfACompany,
} from "chrome-vault/src/server-of-companies";
import {
  StandingOfACompany,
  checkedStateOf,
  holdsTheRoot,
  newestRootOf,
  tookThePlaceOfAnotherRoot,
  withTheRoot,
} from "chrome-vault/src/standing-of-a-company";
import type { CheckedState } from "chrome-vault/src/standing-of-a-company";
import type {
  DeviceOfACompany,
  NewRootToAccept,
  SignedDevices,
  StandingOfThisDevice,
  StateOfTheCompanies,
  ToldCompany,
} from "chrome-vault/src/state-of-the-companies";
import type { CountsOfAMatch } from "chrome-vault/src/state-of-the-match";
import { Stopped } from "chrome-vault/src/stopped";
import type { ReasonToStop } from "chrome-vault/src/stopped";
import { STATE_OF_THE_COMPANIES } from "chrome-vault/src/store";
import { plain } from "code-checks/values/kind";

export interface CompaniesToMatch extends RunOfAMatch {
  holder: OpenVault;
  keyOfTheAccount: Bytes;
}

type KindOfARequest =
  | "root"
  | "enrollment"
  | "signature"
  | "grant"
  | "wrappings"
  | "generation";

interface ReadState {
  checked: CheckedState;
  standing: StandingOfACompany;
  own: EnrolledDevice | undefined;
  offered: NewRootToAccept | null;
  nobodyMaySignFromTheNewestRoot: boolean;
}

type Refusal = "another-root" | "older-generation";

const mostAttemptsWhileTheKeptChanges = 2;

class KeptWasChanged extends Error {}

const addressIn = ({ devices }: StateOfACompany, { device }: RootOfACompany) =>
  devices.find((each) => each.device === device)?.address ?? null;

const devicesByTheirAge = (devices: EnrolledDevice[]) =>
  devices
    .toSorted(
      (one, other) => one.enrolledAt.getTime() - other.enrolledAt.getTime(),
    )
    .map(
      ({
        person,
        device,
        address,
        encryptionPublicKey,
        signaturePublicKey,
        enrolledAt,
      }) =>
        ({
          person,
          device,
          address,
          encryptionPublicKey,
          signaturePublicKey,
          enrolledAt: enrolledAt.toISOString(),
        }) satisfies DeviceOfACompany,
    );

class CompanyMatch {
  isToRunAgain = false;
  private readonly by: CompaniesToMatch;
  private readonly company: CompanyOfThePerson;
  private stored: KeptCompany | undefined;
  private kept: KeptCompany;
  private read: ReadState | null = null;
  private refusal: Refusal | null = null;
  private becameTheRoot = false;
  private entries: CountsOfAMatch | null = null;
  notTaken = new Array<string>();
  private readonly sent = new Set<KindOfARequest>();

  constructor(
    by: CompaniesToMatch,
    company: CompanyOfThePerson,
    stored: KeptCompany | undefined,
  ) {
    this.by = by;
    this.company = company;
    this.stored = stored;
    this.kept = this.withWhatStays({
      ...(stored ?? companyNotKeptYet(company.name)),
      name: company.name,
    });
  }

  async run() {
    do await this.readTheState();
    while (await this.sendsWhatIsDue());
    if (this.hasEndedIn(this.kept))
      await leaveTheCompanies(
        this.by,
        new Map([[this.company.id, this.company.name]]),
        this.by.taken,
      );
    else await this.matchesTheEntries();
  }

  told(isStopped: boolean) {
    const canUseTheState =
      this.refusal === null &&
      !this.hasEndedIn(this.kept) &&
      this.read !== null;
    return {
      company: this.company.id,
      name: this.company.name,
      standing: this.standingOfThisDevice(
        isStopped || this.notTaken.length > 0,
      ),
      entries: this.entries,
      newRoot: canUseTheState ? (this.read?.offered ?? null) : null,
      mayBecomeTheRoot: canUseTheState && this.mayBecomeTheRoot(),
      becameTheRoot: this.becameTheRoot,
      waiting: this.refusal === null ? this.devicesToApprove() : [],
      signed: this.refusal === null ? this.signedDevices() : null,
    } satisfies ToldCompany;
  }

  sharesTheEntries() {
    return (
      this.entries !== null &&
      this.standingOfThisDevice(false).kind === "shares"
    );
  }

  private standingOfThisDevice(isStopped: boolean) {
    if (this.refusal === "another-root")
      return { kind: "refuses-the-state" } satisfies StandingOfThisDevice;
    if (this.hasEndedIn(this.kept))
      return { kind: "enrollment-ended" } satisfies StandingOfThisDevice;
    if (isStopped || this.refusal !== null || this.read === null)
      return { kind: "stopped" } satisfies StandingOfThisDevice;
    const { own, standing, offered } = this.read;
    if (this.kept.root === null)
      return { kind: "keeps-no-root" } satisfies StandingOfThisDevice;
    if (own === undefined)
      return { kind: "not-enrolled" } satisfies StandingOfThisDevice;
    if (offered !== null)
      return { kind: "asks-to-accept" } satisfies StandingOfThisDevice;
    if (standing.waits(own))
      return standing.someoneMaySign()
        ? ({
            kind: "waits",
            keys: withItsPublicKeys(this.by.asks.signing),
          } satisfies StandingOfThisDevice)
        : ({ kind: "nobody-approves" } satisfies StandingOfThisDevice);
    return {
      kind: this.holdsTheNewestKey() ? "shares" : "holds-no-key",
    } satisfies StandingOfThisDevice;
  }

  private hasEndedIn(kept: KeptCompany) {
    return kept.devicesThatEnded.includes(this.by.asks.signing.device);
  }

  private withWhatStays(kept: KeptCompany) {
    return this.hasEndedIn(kept) ? withoutItsNameAndKeys(kept) : kept;
  }

  private async matchesTheEntries() {
    if (this.refusal !== null || this.read === null) return;
    const { own, standing, checked } = this.read;
    const { newest } = checked.state;
    if (
      own === undefined ||
      newest === null ||
      !standing.stands(own) ||
      !this.holdsTheNewestKey()
    )
      return;
    const match = new MatchOfAPlace(
      this.by,
      new EntriesOfACompany(this.by.asks, this.by.holder, {
        company: this.company.id,
        kept: this.kept,
        newest,
      }),
    );
    try {
      this.entries = await match.matched();
    } finally {
      this.notTaken = match.notTaken;
      this.isToRunAgain = match.isToRunAgain;
    }
    if (!match.hasAStepLeft)
      await this.keep({
        ...this.kept,
        generationOfTheEntries: newest.generation,
      });
  }

  private mayBecomeTheRoot() {
    return (
      this.kept.root !== null &&
      this.company.mayManage &&
      this.read?.nobodyMaySignFromTheNewestRoot === true
    );
  }

  private devicesToApprove() {
    if (this.read === null) return [];
    const { checked, standing, own } = this.read;
    if (own === undefined || !standing.maySign(own)) return [];
    return devicesByTheirAge(
      checked.state.devices.filter((device) => standing.waits(device)),
    );
  }

  private signedDevices() {
    const { root } = this.kept;
    if (this.read === null || root === null || !this.company.mayManage)
      return null;
    const { checked, standing, own } = this.read;
    const devices = devicesByTheirAge(
      checked.state.devices.filter((device) => standing.standsSigned(device)),
    );
    const isToCompare =
      tookThePlaceOfAnotherRoot(checked, root) &&
      devices.every(({ device }) => device !== root.device);
    return {
      devices: [
        ...devices.filter(({ device }) => device === own?.device),
        ...devices.filter(({ device }) => device !== own?.device),
      ],
      rootToCompare: isToCompare
        ? {
            address: addressIn(checked.state, root),
            encryptionPublicKey: root.encryptionPublicKey,
            signaturePublicKey: root.signaturePublicKey,
          }
        : null,
    } satisfies SignedDevices;
  }

  private async asked<Got extends Answer>(
    request: (device: SigningDevice) => Promise<Got>,
  ) {
    const answer = await this.by.asks.asked(request);
    if (answer.kind === "away") throw new Stopped("away");
    return answer;
  }

  private async written<Got extends Answer>(
    kind: KindOfARequest,
    request: (device: SigningDevice) => Promise<Got>,
  ) {
    this.sent.add(kind);
    const answer = await this.asked(request);
    if (answer.kind === "taken") return true;
    if (answer.kind === "refused" && answer.status === 409) return false;
    throw new CannotGoOn();
  }

  private async keep(next: KeptCompany) {
    this.kept = next;
    if (sameKept(next, this.stored)) return;
    await this.by.asks.open();
    const isKept = await whileConnectedAs(
      this.by.holder,
      this.by.asks.signing.device,
      async () => {
        const all = await keptCompaniesOf(this.by.holder);
        if (!sameKept(all[this.company.id], this.stored)) return false;
        await keepTheCompanies(this.by.holder, {
          ...all,
          [this.company.id]: next,
        });
        return true;
      },
    );
    if (isKept !== true) throw new KeptWasChanged();
    this.stored = next;
  }

  private async readTheState() {
    const { asks } = this.by;
    const answer = await this.asked((device) =>
      stateOf(asks.server, device, this.company.id),
    );
    if (answer.kind !== "taken") throw new CannotGoOn();
    const state = answer.body;
    if (this.kept.root !== null && !holdsTheRoot(state, this.kept.root)) {
      this.refusal = "another-root";
      return;
    }
    if (
      (state.newest?.generation ?? noGeneration) < this.kept.newestGeneration
    ) {
      this.refusal = "older-generation";
      return;
    }
    const checked = await checkedStateOf(
      { company: this.company.id, receiver: asks.signing },
      state,
    );
    const before = this.withTheRootThatTheStateGives(checked);
    const known = new StandingOfACompany(checked, before);
    const kept = this.withWhatStays({
      ...known.learned(),
      keys: { ...(await this.keysIn(known)), ...before.keys },
    });
    this.read = this.readFrom(checked, kept);
    await this.keep(kept);
  }

  private withTheRootThatTheStateGives(checked: CheckedState) {
    const newest = newestRootOf(checked);
    if (newest === null) return this.kept;
    if (this.kept.root === null) return withTheRoot(this.kept, newest);
    if (
      newest.root.device !== this.by.asks.signing.device ||
      this.kept.signaturesRead.includes(newest.signatureOfItsGrant)
    )
      return this.kept;
    this.becameTheRoot = true;
    return withTheRoot(this.kept, newest);
  }

  private async keysIn(standing: StandingOfACompany) {
    const { person, device, keyPairs } = this.by.asks.signing;
    const opened = await Promise.all(
      standing
        .wrappingsToTake()
        .map(async ({ wrapping: { generation, wrappedKey } }) => ({
          generation,
          key: await keyIn(
            wrappedKey,
            { company: this.company.id, generation, person, device },
            keyPairs.encryption,
          ),
        })),
    );
    return Object.fromEntries(
      opened.flatMap(({ generation, key }) =>
        key === null ? [] : [[String(plain(generation)), key]],
      ),
    );
  }

  private readFrom(checked: CheckedState, kept: KeptCompany) {
    const { device } = this.by.asks.signing;
    const standing = new StandingOfACompany(checked, kept);
    const newest = newestRootOf(checked);
    const mayBeSignedFromTheNewestRoot = (
      newest === null
        ? standing
        : new StandingOfACompany(checked, withTheRoot(kept, newest))
    ).someoneMaySign();
    const isAnotherRoot =
      newest !== null &&
      kept.root !== null &&
      newest.root.device !== kept.root.device;
    return {
      checked,
      standing,
      own: checked.state.devices.find((each) => each.device === device),
      offered:
        isAnotherRoot &&
        mayBeSignedFromTheNewestRoot &&
        !standing.someoneMaySign()
          ? {
              ...newest,
              address: addressIn(checked.state, newest.root),
            }
          : null,
      nobodyMaySignFromTheNewestRoot: !mayBeSignedFromTheNewestRoot,
    } satisfies ReadState;
  }

  private holdsTheNewestKey() {
    return keyOfTheNewestGenerationIn(this.kept) !== undefined;
  }

  private async sendsWhatIsDue() {
    if (this.refusal !== null || this.read === null) return false;
    if (this.kept.root === null) return this.becomesTheFirstRoot(this.read);
    if (this.read.offered !== null) return false;
    const { own, standing } = this.read;
    if (own === undefined) return this.enrollsItself(this.read);
    if (!standing.standsSigned(own)) return false;
    return (
      (await this.signsTheFurtherDevices(this.read)) ||
      (await this.givesTheGrants(this.read, own)) ||
      (await this.writesTheWrappings(this.read)) ||
      (await this.turnsTheKey(this.read, own))
    );
  }

  private async becomesTheFirstRoot({ checked }: ReadState) {
    if (
      this.sent.has("root") ||
      !this.company.mayManage ||
      checked.state.newest !== null ||
      checked.state.grants.length > 0
    )
      return false;
    const { asks } = this.by;
    const key = newKeyOfACompany();
    const { request, found } = await rootBy(asks.signing, this.company.id, key);
    if (
      await this.written("root", (device) =>
        addARoot(asks.server, device, request),
      )
    )
      await this.keep(
        withTheRoot(
          {
            ...this.kept,
            keys: { "1": key },
            newestGeneration: firstGeneration,
          },
          found,
        ),
      );
    return true;
  }

  private async enrollsItself({ checked, standing }: ReadState) {
    const { server, signing } = this.by.asks;
    const isAnotherOneThere = checked.state.devices.some(
      (each) => each.person === signing.person && standing.stands(each),
    );
    if (this.sent.has("enrollment") || isAnotherOneThere) return false;
    await this.written("enrollment", (device) =>
      enrollADevice(server, device, {
        company: this.company.id,
        device: signing.device,
        signature: null,
      }),
    );
    return true;
  }

  private async furtherDevices({ checked }: ReadState) {
    const { server, signing } = this.by.asks;
    const answer = await this.asked((device) => devicesOf(server, device));
    if (answer.kind !== "taken") return [];
    const enrolled = new Set(checked.state.devices.map(({ device }) => device));
    const sealed = await Promise.all(
      answer.body.devices
        .filter(({ id, endedAt }) => endedAt === null && !enrolled.has(id))
        .map(async (each) => ({
          holds: await sealHolds(
            this.by.keyOfTheAccount,
            {
              encryption: each.encryptionPublicKey,
              signature: each.signaturePublicKey,
            },
            each.seal,
          ),
          device: {
            person: signing.person,
            device: each.id,
            encryptionPublicKey: base64UrlOf(each.encryptionPublicKey),
            signaturePublicKey: base64UrlOf(each.signaturePublicKey),
          },
        })),
    );
    return sealed.filter(({ holds }) => holds).map(({ device }) => device);
  }

  private async signsTheFurtherDevices(read: ReadState) {
    if (this.sent.has("signature")) return false;
    this.sent.add("signature");
    const { server, signing } = this.by.asks;
    const further = await this.furtherDevices(read);
    for (const each of further) {
      const signature = await enrollmentSignedBy(
        signing,
        this.company.id,
        each,
      );
      const isTaken = await this.written("signature", (device) =>
        enrollADevice(server, device, {
          company: this.company.id,
          device: each.device,
          signature,
        }),
      );
      if (!isTaken) break;
    }
    return further.length > 0;
  }

  private async givesTheGrants(
    { checked, standing }: ReadState,
    own: EnrolledDevice,
  ) {
    if (this.sent.has("grant") || !standing.maySign(own)) return false;
    const { server, signing } = this.by.asks;
    const without = checked.state.devices.filter(
      (each) =>
        standing.standsSigned(each) &&
        each.mayManage &&
        !standing.holdsAGrant(each),
    );
    for (const each of without) {
      const given = await grantBy(signing, this.company.id, each);
      if (
        !(await this.written("grant", (device) =>
          giveAGrant(server, device, given),
        ))
      )
        break;
    }
    return without.length > 0;
  }

  private async wrappingsOf(
    key: KeyOfAGeneration,
    receivers: EnrolledDevice[],
  ) {
    return {
      company: key.company,
      generation: key.generation,
      wrappings: await Promise.all(
        receivers.map((each) => wrappingBy(this.by.asks.signing, key, each)),
      ),
    } satisfies NewWrappings;
  }

  private async writesTheWrappings({ checked, standing }: ReadState) {
    const { newest, devices } = checked.state;
    if (this.sent.has("wrappings") || newest === null) return false;
    const key = this.kept.keys[String(plain(newest.generation))];
    const without = devices.filter(
      (each) => standing.standsSigned(each) && !each.hasTheNewestKey,
    );
    if (key === undefined || without.length === 0) return false;
    const { generation } = newest;
    const written = await this.wrappingsOf(
      { company: this.company.id, generation, key },
      without,
    );
    await this.written("wrappings", (device) =>
      writeWrappings(this.by.asks.server, device, written),
    );
    return true;
  }

  private isATurnDue({ checked, standing }: ReadState, own: EnrolledDevice) {
    const { newest, devices } = checked.state;
    if (newest === null) return false;
    const having = devices.filter((each) => each.hasTheNewestKey);
    if (!this.holdsTheNewestKey())
      return (
        standing.maySign(own) && having.every((each) => !standing.stands(each))
      );
    const rootSignedAt = standing.rootSignedItselfAt();
    return (
      having.some((each) => !standing.stands(each)) ||
      (rootSignedAt !== undefined && newest.addedAt < rootSignedAt)
    );
  }

  private async turnsTheKey(read: ReadState, own: EnrolledDevice) {
    const { devices, newest } = read.checked.state;
    if (
      this.sent.has("generation") ||
      newest === null ||
      !this.isATurnDue(read, own)
    )
      return false;
    const generation = generations.of(plain(newest.generation) + 1);
    const key = newKeyOfACompany();
    const added = await this.wrappingsOf(
      { company: this.company.id, generation, key },
      devices.filter((each) => read.standing.standsSigned(each)),
    );
    if (
      await this.written("generation", (device) =>
        addAGeneration(this.by.asks.server, device, added),
      )
    )
      await this.keep({
        ...this.kept,
        keys: { ...this.kept.keys, [String(plain(generation))]: key },
        newestGeneration: generation,
      });
    return true;
  }
}

async function begunFor(by: CompaniesToMatch, company: CompanyOfThePerson) {
  const { [company.id]: stored } = await keptCompaniesOf(by.holder);
  return new CompanyMatch(by, company, stored);
}

async function matchedCompany(
  by: CompaniesToMatch,
  company: CompanyOfThePerson,
) {
  for (let attempt = 1; ; attempt += 1) {
    const match = await begunFor(by, company);
    const endedWith = (reason: ReasonToStop | null, isStopped: boolean) => ({
      told: match.told(isStopped),
      again: match.isToRunAgain,
      isStopped,
      isShared: !isStopped && match.sharesTheEntries(),
      notTaken: match.notTaken,
      reason,
    });
    try {
      await match.run();
      return endedWith(null, false);
    } catch (error) {
      if (error instanceof Stopped)
        return endedWith(error.reason === "file" ? null : error.reason, true);
      if (error instanceof KeptWasChanged) {
        if (attempt < mostAttemptsWhileTheKeptChanges) continue;
      } else if (!(error instanceof CannotGoOn)) throw error;
      return endedWith(null, true);
    }
  }
}

async function leaveWhatIsNotListed(
  by: CompaniesToMatch,
  listed: CompanyOfThePerson[],
) {
  const names = await companiesHeldIn(by);
  for (const { id } of listed) names.delete(id);
  try {
    await leaveTheCompanies(by, names, by.taken);
  } catch (error) {
    if (!(error instanceof Stopped) || error.reason !== "file") throw error;
  }
}

export interface MatchedCompanies {
  isWhole: boolean;
  again: boolean;
  shared: string[];
  notTaken: string[];
}

export const noCompanyIsMatched = {
  isWhole: false,
  again: false,
  shared: [],
  notTaken: [],
} satisfies MatchedCompanies;

const byIdentifier = (one: CompanyOfThePerson, other: CompanyOfThePerson) =>
  one.id < other.id ? -1 : 1;

export async function matchTheCompanies(by: CompaniesToMatch) {
  const { asks } = by;
  const answer = await asks.asked((device) => companiesOf(asks.server, device));
  if (answer.kind !== "taken") return noCompanyIsMatched;
  const { companies } = answer.body;
  await leaveWhatIsNotListed(by, companies);
  const told = new Array<ToldCompany>();
  const shared = new Array<string>();
  const notTaken = new Array<string>();
  let isAway = false;
  let isWhole = true;
  let again = false;
  for (const company of companies.toSorted(byIdentifier)) {
    if (isAway) {
      told.push((await begunFor(by, company)).told(true));
      continue;
    }
    const matched = await matchedCompany(by, company);
    told.push(matched.told);
    if (matched.isShared) shared.push(company.id);
    notTaken.push(...matched.notTaken);
    again ||= matched.again;
    isWhole &&= !matched.isStopped;
    if (matched.reason === "away") isAway = true;
    else if (matched.reason !== null) throw new Stopped(matched.reason);
  }
  await asks.tell({
    [STATE_OF_THE_COMPANIES]: {
      device: asks.signing.device,
      companies: told,
    } satisfies StateOfTheCompanies,
  });
  return { isWhole, again, shared, notTaken } satisfies MatchedCompanies;
}
