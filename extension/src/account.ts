import {
  bytesOfAConnectionKey,
  bytesOfAOneTimeKey,
  derivedFrom,
  descriptionOf,
  isAWrappingThatIsRead,
  keyOfANewAccount,
  keyOfAWrapping,
  nameUnderASeal,
  newConnectionKey,
  newOneTimeKey,
  sealOf,
  sealsOfDevices,
  wrappingOf,
} from "chrome-vault/src/account-keys";
import {
  addressThatIsNotTaken,
  deviceOfAMember,
  deviceThatIsNotSealed,
  mayNotManageTheCompany,
  messages,
  messagesOfTheKeysOfAMac,
  questionOfAnotherAccount,
  questionOfTheEndInACompany,
  questionOfTheEndOf,
  questionOfTheEndOfTheLastDevice,
  questionOfTheEndOfTheLastDeviceWithAPasskey,
  questionOfTheEndOfThisDevice,
  sentenceOfAnApproval,
  sentenceOfTheAllowedKeys,
  sentenceOfTheEndInACompany,
  sentenceOfTheEndOf,
  sentenceOfTheEndOfAMac,
  theCommandsAreConnected,
  theNeedOfTheCompaniesIsNotKnown,
  theNewRootIsAccepted,
  thisDevice,
  thisDeviceApprovesNow,
  whenAdded,
} from "chrome-vault/src/account-words";
import type { Authenticator } from "chrome-vault/src/authenticator";
import { base64UrlOf } from "chrome-vault/src/base64url";
import { ClockThatKeepsItsOrder } from "chrome-vault/src/clock-of-a-device";
import type {
  DeviceWithAClock,
  SessionOfTheBrowser,
} from "chrome-vault/src/clock-of-a-device";
import type { CommandsOfTheMac } from "chrome-vault/src/commands-of-the-mac";
import {
  enrollmentSignedBy,
  rootBy,
} from "chrome-vault/src/company-statements";
import {
  confirmedBy,
  takesAPassword,
  wayToConfirm,
} from "chrome-vault/src/confirmation-of-a-person";
import {
  endAMac,
  macConnectedTo,
  macHoldsAnotherAccount,
  macThatTheDeviceAdded,
  macsOf,
  macsThatWereNotRead,
  macsWhenThePageIsOpened,
  mayStillBeConfirmed,
  mayStillList,
  sentencesOfTheMacsOf,
} from "chrome-vault/src/connected-macs";
import type {
  DeviceAtItsMac,
  Macs,
  RowOfAMac,
} from "chrome-vault/src/connected-macs";
import {
  changeTheConnection,
  connectionOf,
  giveAServerToTheConnection,
  textOfAConnection,
  whileConnectedAs,
} from "chrome-vault/src/connection";
import type { Connection, OpenVault } from "chrome-vault/src/connection";
import {
  keyOfTheAccountByAPasskey,
  offeredPasskeysOf,
} from "chrome-vault/src/connection-by-a-passkey";
import { formatRecoveryKey, parseRecoveryKey } from "chrome-vault/src/crypto";
import type { Bytes } from "chrome-vault/src/crypto";
import {
  bytesStoredAs,
  newKeyPairs,
  publicKeysOf,
} from "chrome-vault/src/device-keys";
import { needsOfTheCompanies } from "chrome-vault/src/device-that-a-company-needs";
import type {
  DeviceToEnd,
  NamedCompany,
} from "chrome-vault/src/device-that-a-company-needs";
import { FileOfAMatch } from "chrome-vault/src/file-of-a-match";
import type { DeviceWithAFile } from "chrome-vault/src/file-of-a-match";
import type { AccountOfAFile } from "chrome-vault/src/further-vault";
import {
  keepTheCompanies,
  keptCompaniesOf,
} from "chrome-vault/src/kept-companies";
import {
  changeOfTheKeys,
  keysFor,
  saveTheKeys,
  screenOfTheKeys,
  withTheChosen,
} from "chrome-vault/src/keys-of-a-mac";
import type {
  ChosenKeys,
  KeysOfAMacScreen,
  VaultOfTheKeys,
} from "chrome-vault/src/keys-of-a-mac";
import { moment } from "chrome-vault/src/kinds-of-numbers";
import type { Moment } from "chrome-vault/src/kinds-of-numbers";
import { addressTakenIn } from "chrome-vault/src/mail-addresses";
import { leaveAfterTheEnd } from "chrome-vault/src/match";
import {
  addADevice,
  askForACode,
  devicesOf,
  endADevice,
  keysOf,
  putAOneTimeWrapping,
  putAWrapping,
  statusOfAskedTooOften,
  takeTheOneTimeWrappingBack,
  ticketFor,
} from "chrome-vault/src/server";
import type {
  Answer,
  AnswerNotTaken,
  DeviceOfTheServer,
  NewDevice,
  Server,
  SigningDevice,
  StatusOfAnAnswer,
  Ticket,
  WayToAServer,
  WrappingOfTheServer,
} from "chrome-vault/src/server";
import {
  addARoot,
  companiesOf,
  endAnEnrollment,
  enrollADevice,
  stateOf,
} from "chrome-vault/src/server-of-companies";
import { serverOfAConnection } from "chrome-vault/src/server-settings";
import type { SettingsOfTheServer } from "chrome-vault/src/server-settings";
import { handTheSettingsOver } from "chrome-vault/src/settings-for-the-mac";
import { withTheRoot } from "chrome-vault/src/standing-of-a-company";
import type { FoundRoot } from "chrome-vault/src/standing-of-a-company";
import { isToldToBeInNoCompany } from "chrome-vault/src/state-of-the-companies";
import type {
  DeviceOfACompany,
  NewRootToAccept,
} from "chrome-vault/src/state-of-the-companies";
import { STATE_OF_THE_COMPANIES } from "chrome-vault/src/store";
import type { Vault } from "chrome-vault/src/vault";
import { plain } from "code-checks/values/kind";

export interface Message {
  at: "field" | "step";
  text: string;
}

export interface Row {
  id: string;
  name: string;
  isThisDevice: boolean;
  added: string;
}

export interface ScreenWithoutAVault {
  kind: "no-vault" | "locked";
}

export interface ServerScreen {
  kind: "server";
  isForAConnection: boolean;
  typed: string;
}

export interface FoundServerScreen {
  kind: "found-server";
  server: SettingsOfTheServer;
}

export interface AddressScreen {
  kind: "address";
  server: SettingsOfTheServer;
  fixed: string | null;
  typed: string;
  message: Message | null;
}

export interface CodeScreen {
  kind: "code";
  address: string;
  isFixed: boolean;
  typed: string;
  isSentAgain: boolean;
  message: Message | null;
}

export interface ConnectionKeyScreen {
  kind: "connection-key";
  typed: string;
  needsAOneTimeKey: boolean;
  offersAPasskey: boolean;
  message: Message | null;
}

export interface OneTimeKeyScreen {
  kind: "one-time-key";
  key: string;
  endsAt: Moment;
}

export interface KeyToKeepScreen {
  kind: "key-to-keep";
  key: string;
  message: Message | null;
}

export interface DevicesScreen {
  kind: "devices";
  device: string;
  rows: Row[];
  macs: Macs;
  keyIsNotKept: boolean;
  sentence: string | null;
  message: Message | null;
}

export interface EndedScreen {
  kind: "ended";
}

export type Screen =
  | ScreenWithoutAVault
  | ServerScreen
  | FoundServerScreen
  | AddressScreen
  | CodeScreen
  | ConnectionKeyScreen
  | OneTimeKeyScreen
  | KeyToKeepScreen
  | DevicesScreen
  | KeysOfAMacScreen
  | EndedScreen;

export interface QuestionBeforeAnAct {
  kind: "question";
  text: string;
  further: string[];
}

export type Holder = { kind: "none" } | { kind: "locked" } | OpenVault;

export interface AccountsOfThePage {
  addressOfTheFile: () => Promise<string | null>;
  serverToStartWith: () => Promise<string | null>;
  isAtAnother: (account: AccountOfAFile) => Promise<boolean>;
  keepAFileFor: (account: AccountOfAFile) => Promise<void>;
}

export interface FirstFileOfThePage {
  holder: () => Promise<Holder>;
  vault: () => Promise<Vault>;
}

export interface World {
  firstFile: FirstFileOfThePage;
  way: WayToAServer;
  textOfTheLink: string;
  authenticator: Authenticator;
  session: SessionOfTheBrowser;
  holder: () => Promise<Holder>;
  nameOfTheDevice: () => Promise<string>;
  startAMatch: () => Promise<void>;
  file: DeviceWithAFile["file"];
  write: DeviceWithAFile["write"];
  commands: CommandsOfTheMac;
  accounts: AccountsOfThePage;
}

interface Pass {
  address: string;
  ticket: Ticket;
}

interface KeyOfANewConnection {
  keyOfTheAccount: Bytes;
  gotTheKeyBy: Connection["gotTheKeyBy"];
  messageOfAnotherAccount: Message | null;
}

interface Waiting {
  held: Connection;
  connectedBefore: boolean;
}

interface AddedDevice {
  screen: StepWithATicket;
  waiting: Waiting;
  messageOfAnotherAccount: Message | null;
}

interface Connected {
  held: Connection;
  server: Server;
  person: string;
  device: string;
}

interface Said {
  sentence: string | null;
  message: Message | null;
}

type StepWithATicket = CodeScreen | ConnectionKeyScreen;

type WayToAskByTheClock = "asked" | "askedInOrder";

const nothingSaid = { sentence: null, message: null } satisfies Said;

const millisecondsOfAOneTimeKey = 10 * 60 * 1000;

export const hasEnded = (screen: OneTimeKeyScreen, now: Moment) =>
  now >= screen.endsAt;

class VaultIsNotOpen extends Error {
  readonly holder: Exclude<Holder["kind"], "open">;

  constructor(holder: Exclude<Holder["kind"], "open">) {
    super(holder);
    this.holder = holder;
  }
}

class TicketRanOut extends Error {}

class DeviceIsNotRecognized extends Error {}

class ConnectionChanged extends Error {}

const atTheField = (text: string) => ({ at: "field", text }) satisfies Message;

const atTheStep = (text: string) => ({ at: "step", text }) satisfies Message;

function sentenceOf(answer: AnswerNotTaken) {
  if (answer.kind === "away") return messages.away;
  if (answer.kind === "refused" && answer.status === statusOfAskedTooOften)
    return messages.askedTooOften;
  return messages.fault;
}

const isRefusedWith = (answer: Answer, status: StatusOfAnAnswer) =>
  answer.kind === "refused" && answer.status === status;

function sentenceOfARefusedPress(answer: Answer) {
  if (answer.kind === "away") return messages.away;
  return isRefusedWith(answer, 403) ? mayNotManageTheCompany : messages.fault;
}

const signingAs = ({ held, person, device }: Connected) =>
  ({
    by: "device",
    person,
    device,
    keyPairs: held.keyPairs,
  }) satisfies DeviceWithAClock;

const stepOfTheServer = (held: Connection | null, typed: string) =>
  ({
    kind: "server",
    isForAConnection: held !== null && held.server === null,
    typed,
  }) satisfies ServerScreen;

const recoveryOf = (wrappings: WrappingOfTheServer[]) =>
  wrappings.find((wrapping) => wrapping.kind === "recovery");

const opensByATypedKey = (wrapping: WrappingOfTheServer) =>
  ["recovery", "admission"].includes(wrapping.kind) &&
  isAWrappingThatIsRead(wrapping);

function stepOfTheConnectionKey(
  wrappings: WrappingOfTheServer[],
  rpId: string,
  message: Message | null,
) {
  const offersAPasskey = offeredPasskeysOf(wrappings, rpId).length > 0;
  return {
    kind: "connection-key",
    typed: "",
    needsAOneTimeKey: !offersAPasskey && !wrappings.some(opensByATypedKey),
    offersAPasskey,
    message,
  } satisfies ConnectionKeyScreen;
}

const messageOfAnotherAccountFor = (held: Connection) =>
  held.gotTheKeyBy === "opening"
    ? atTheField(messages.keyOfAnotherAccount)
    : null;

function typedKeyIn(typed: string) {
  const connectionKey = parseRecoveryKey(typed, bytesOfAConnectionKey);
  if (connectionKey !== null)
    return {
      kind: "recovery",
      key: connectionKey,
      sentenceWhenItOpensNothing: messages.wrongConnectionKey,
    } as const;
  const oneTimeKey = parseRecoveryKey(typed, bytesOfAOneTimeKey);
  if (oneTimeKey === null) return null;
  return {
    kind: "admission",
    key: oneTimeKey,
    sentenceWhenItOpensNothing: messages.wrongOneTimeKey,
  } as const;
}

type TypedKey = NonNullable<ReturnType<typeof typedKeyIn>>;

async function keyOpenedBy(typed: TypedKey, wrappings: WrappingOfTheServer[]) {
  for (const wrapping of wrappings) {
    if (wrapping.kind !== typed.kind) continue;
    const keyOfTheAccount = await keyOfAWrapping(
      wrapping,
      typed.kind,
      typed.key,
    );
    if (keyOfTheAccount !== null) return keyOfTheAccount;
  }
  return null;
}

const keyOfTheAccountOf = (held: Connection) =>
  bytesStoredAs(held.keyOfTheAccount);

async function deviceOf(held: Connection, name: string) {
  const keyOfTheAccount = keyOfTheAccountOf(held);
  const publicKeys = publicKeysOf(held.keyPairs);
  return {
    proof: await derivedFrom(keyOfTheAccount, "proof"),
    publicKeys,
    description: await descriptionOf(
      keyOfTheAccount,
      publicKeys.signature,
      name,
    ),
    seal: await sealOf(keyOfTheAccount, publicKeys),
  } satisfies NewDevice;
}

const nameOf = async (keyOfTheAccount: Bytes, device: DeviceOfTheServer) =>
  (await nameUnderASeal(keyOfTheAccount, device, sealsOfDevices)) ??
  deviceThatIsNotSealed;

const withAKeyNotKept =
  (keyNotKept: Connection["keyNotKept"]) => (held: Connection | null) =>
    held === null ? null : { ...held, keyNotKept };

export class Account {
  private readonly world: World;
  private isInFlight = false;
  private isToLoadAgain = false;
  private pass: Pass | null = null;
  private readonly clock: ClockThatKeepsItsOrder;
  private known = textOfAConnection(null);
  private listed: DevicesScreen | null = null;
  private named: SettingsOfTheServer | null = null;
  private linked: string;

  constructor(world: World) {
    this.world = world;
    this.linked = world.textOfTheLink;
    this.clock = new ClockThatKeepsItsOrder(world.way, world.session);
  }

  load() {
    if (!this.isInFlight) return this.flight(() => this.restarted());
    this.isToLoadAgain = true;
    return Promise.resolve(null);
  }

  async storageChanged() {
    const holder = await this.world.holder();
    if (
      holder.kind === "open" &&
      textOfAConnection(await connectionOf(holder)) === this.known
    )
      return null;
    return this.load();
  }

  askForACode(screen: AddressScreen, typed: string) {
    return this.flight(() => this.codeAskedFor(screen, typed));
  }

  askForANewCode(screen: CodeScreen, typed: string) {
    return this.flight(async () => {
      this.pass = null;
      const answer = await this.asked(() =>
        askForACode(this.serverOfTheFlow(), screen.address),
      );
      if (answer.kind !== "taken")
        return {
          ...screen,
          typed,
          message: atTheStep(sentenceOf(answer)),
        } satisfies CodeScreen;
      return {
        ...screen,
        typed: "",
        isSentAgain: true,
        message: null,
      } satisfies CodeScreen;
    });
  }

  changeTheAddress() {
    return this.flight(() => this.backAtTheAddress(null));
  }

  takeTheServer(settings: SettingsOfTheServer) {
    return this.flight(async () => {
      const held = await this.read();
      this.named = settings;
      return held !== null && held.server === null
        ? ({
            kind: "found-server",
            server: settings,
          } satisfies FoundServerScreen)
        : this.stepOfTheAddress(settings, held, null);
    });
  }

  changeTheServer() {
    return this.flight(async () => {
      this.forget();
      this.linked = "";
      return stepOfTheServer(await this.read(), this.linked);
    });
  }

  connectToTheServer() {
    return this.flight(async () => {
      const held = await giveAServerToTheConnection(
        await this.open(),
        serverOfAConnection.parse(this.serverOfTheFlow().settings),
      );
      this.known = textOfAConnection(held);
      return this.restarted();
    });
  }

  giveTheCode(screen: CodeScreen, typed: string) {
    return this.flight(() => this.codeGiven({ ...screen, typed }));
  }

  giveTheConnectionKey(screen: ConnectionKeyScreen, typed: string) {
    return this.flight(() => this.connectionKeyGiven({ ...screen, typed }));
  }

  connectByAPasskey(screen: ConnectionKeyScreen, typed: string) {
    return this.flight(() => this.passkeyAsked({ ...screen, typed }));
  }

  confirmKept(screen: KeyToKeepScreen, isChecked: boolean) {
    return this.flight(async () => {
      if (!isChecked)
        return {
          ...screen,
          message: atTheField(messages.keepTheKeyFirst),
        } satisfies KeyToKeepScreen;
      await this.change(withAKeyNotKept(null));
      return this.list(nothingSaid);
    });
  }

  askForTheEndOf(screen: DevicesScreen, row: Row) {
    return this.flight(async () => {
      const ending = {
        device: row.id,
        name: row.isThisDevice ? thisDevice : row.name,
      } satisfies DeviceToEnd;
      return {
        kind: "question",
        text: await this.questionOfTheEnd(screen, row),
        further: [
          ...(await this.needsOfEachCompany(ending)),
          ...sentencesOfTheMacsOf(ending, screen.macs),
        ],
      } satisfies QuestionBeforeAnAct;
    });
  }

  askForTheEndInACompany(
    company: NamedCompany,
    { device, address }: DeviceOfACompany,
  ) {
    return this.flight(
      async () =>
        ({
          kind: "question",
          text: questionOfTheEndInACompany(address),
          further: await this.needsOf([company], {
            device,
            name: deviceOfAMember(address),
          }),
        }) satisfies QuestionBeforeAnAct,
    );
  }

  endInACompany(
    screen: DevicesScreen,
    company: string,
    { device, address }: DeviceOfACompany,
  ) {
    return this.flight(async () =>
      this.afterAPressOnACompany(
        screen,
        await this.signed((server, signing) =>
          endAnEnrollment(server, signing, { company, device }),
        ),
        sentenceOfTheEndInACompany(address),
      ),
    );
  }

  endADevice(screen: DevicesScreen, row: Row) {
    return this.flight(async () => {
      if (row.isThisDevice) return this.endThisDevice();
      const answer = await this.signed((server, device) =>
        endADevice(server, device, row.id),
      );
      if (answer.kind === "taken") {
        const { macs } = screen;
        const mac =
          macs.kind === "listed"
            ? macs.rows.find((each) => each.isThisMac)
            : undefined;
        if (mac?.addedBy === row.id) await this.world.commands.forget(mac.id);
        return this.list({
          sentence: sentenceOfTheEndOf(row.name),
          message: null,
        });
      }
      if (isRefusedWith(answer, 404)) return this.list(nothingSaid);
      return {
        ...screen,
        sentence: null,
        message: atTheStep(sentenceOf(answer)),
      } satisfies DevicesScreen;
    });
  }

  askToConnectTheCommands(screen: DevicesScreen) {
    return this.flight(async () =>
      (await macHoldsAnotherAccount(await this.atItsMac()))
        ? ({
            kind: "question",
            text: questionOfAnotherAccount,
            further: [],
          } satisfies QuestionBeforeAnAct)
        : this.commandsConnected(screen),
    );
  }

  connectTheCommands(screen: DevicesScreen) {
    return this.flight(() => this.commandsConnected(screen));
  }

  endTheCommandsOf(mac: RowOfAMac) {
    return this.flight(async () => {
      const answer = await endAMac(await this.atItsMac(), mac.id);
      if (answer.kind === "taken") {
        if (mac.isThisMac) await this.world.commands.forget(mac.id);
        return this.list({
          sentence: sentenceOfTheEndOfAMac(mac.name),
          message: null,
        });
      }
      const listed = await this.list(nothingSaid);
      return mayStillList(listed.macs, mac.id)
        ? ({
            ...listed,
            message: atTheStep(messages.away),
          } satisfies DevicesScreen)
        : listed;
    });
  }

  allowKeysTo(screen: DevicesScreen, mac: RowOfAMac) {
    return this.flight(async () => {
      const read = await keysFor(await this.vaultOfTheKeys(), mac.id);
      if (read.kind === "read") return screenOfTheKeys(mac, read);
      return {
        ...screen,
        sentence: null,
        message: atTheStep(
          isRefusedWith(read, 404)
            ? messagesOfTheKeysOfAMac.notOffered
            : sentenceOf(read),
        ),
      } satisfies DevicesScreen;
    });
  }

  saveTheKeysOf(shown: KeysOfAMacScreen, { entries, password }: ChosenKeys) {
    return this.flight(async () => {
      const screen = withTheChosen(shown, entries);
      const change = changeOfTheKeys(shown, entries);
      const refusal =
        change.added.length === 0
          ? null
          : await this.refusalOfThePerson(screen, password);
      if (refusal !== null) return refusal;
      const saved = await saveTheKeys(
        await this.vaultOfTheKeys(),
        screen.mac.id,
        change,
      );
      if (saved.kind !== "saved")
        return {
          ...screen,
          message: atTheStep(sentenceOf(saved)),
        } satisfies KeysOfAMacScreen;
      return saved.isWhole
        ? this.list({
            sentence: sentenceOfTheAllowedKeys(screen.mac.name, saved.count),
            message: null,
          })
        : this.keysReadAgain(screen.mac);
    });
  }

  leaveTheKeysOfAMac() {
    return this.flight(() => this.list(nothingSaid));
  }

  drawANewConnectionKey() {
    return this.flight(() => this.draw());
  }

  makeAOneTimeKey(screen: DevicesScreen) {
    return this.flight(() => this.oneTimeKeyMade(screen));
  }

  closeTheOneTimeKey() {
    return this.flight(async () => {
      await this.signed(
        (server, device) => takeTheOneTimeWrappingBack(server, device),
        "askedInOrder",
      );
      return this.list(nothingSaid);
    });
  }

  leaveTheOneTimeKeyThatEnded() {
    return this.flight(() => this.list(nothingSaid));
  }

  approve(screen: DevicesScreen, company: string, waiting: DeviceOfACompany) {
    return this.flight(async () => {
      const signature = await enrollmentSignedBy(
        signingAs(await this.connected()),
        company,
        waiting,
      );
      const answer = await this.signed((server, device) =>
        enrollADevice(server, device, {
          company,
          device: waiting.device,
          signature,
        }),
      );
      return this.afterAPressOnACompany(
        screen,
        answer,
        sentenceOfAnApproval(waiting.address),
      );
    });
  }

  approveOnThisDevice(screen: DevicesScreen, company: string) {
    return this.flight(async () => {
      const by = signingAs(await this.connected());
      const { request, found } = await rootBy(by, company, null);
      const answer = await this.signed((server, device) =>
        addARoot(server, device, request),
      );
      if (answer.kind === "taken")
        await this.keepTheRoot(by.device, company, found);
      return this.afterAPressOnACompany(screen, answer, thisDeviceApprovesNow);
    });
  }

  acceptTheRoot(
    screen: DevicesScreen,
    company: string,
    { root, signatureOfItsGrant }: NewRootToAccept,
  ) {
    return this.flight(async () => {
      const { device } = await this.connected();
      await this.keepTheRoot(device, company, { root, signatureOfItsGrant });
      await this.world.startAMatch();
      return {
        ...screen,
        sentence: theNewRootIsAccepted,
        message: null,
      } satisfies DevicesScreen;
    });
  }

  reconnect() {
    return this.flight(async () => this.firstStepOf(await this.read()));
  }

  private async flight<Got>(run: () => Promise<Got>) {
    if (this.isInFlight) return null;
    this.isInFlight = true;
    try {
      const got = await this.landed(run);
      return this.isToLoadAgain ? await this.loadedAgain() : got;
    } finally {
      this.isInFlight = false;
    }
  }

  private async loadedAgain() {
    let screen = await this.loadedOnceMore();
    while (this.isToLoadAgain) screen = await this.loadedOnceMore();
    return screen;
  }

  private loadedOnceMore() {
    this.isToLoadAgain = false;
    return this.landed(() => this.restarted());
  }

  private async landed<Got>(run: () => Promise<Got>) {
    try {
      return await this.recognized(run);
    } catch (error) {
      if (!(error instanceof VaultIsNotOpen)) throw error;
      this.forget();
      return {
        kind: error.holder === "none" ? "no-vault" : "locked",
      } satisfies ScreenWithoutAVault;
    }
  }

  private async recognized<Got>(run: () => Promise<Got>) {
    try {
      return await run();
    } catch (error) {
      if (error instanceof DeviceIsNotRecognized)
        return this.afterARefusalOfTheDevice();
      if (error instanceof ConnectionChanged) return this.restarted();
      if (!(error instanceof TicketRanOut)) throw error;
      return this.backAtTheAddress(atTheStep(messages.ticketRanOut));
    }
  }

  private async backAtTheAddress(message: Message | null) {
    this.pass = null;
    return this.named === null
      ? this.restarted()
      : this.stepOfTheAddress(this.named, await this.read(), message);
  }

  private async stepOfTheAddress(
    server: SettingsOfTheServer,
    held: Connection | null,
    message: Message | null,
  ) {
    return {
      kind: "address",
      server,
      fixed: held?.address ?? (await this.world.accounts.addressOfTheFile()),
      typed: "",
      message,
    } satisfies AddressScreen;
  }

  private serverOfTheFlow() {
    if (this.named === null) throw new ConnectionChanged();
    return { ...this.world.way, settings: this.named } satisfies Server;
  }

  private forget() {
    this.pass = null;
    this.named = null;
    this.listed = null;
  }

  private async open() {
    const holder = await this.world.holder();
    if (holder.kind !== "open") throw new VaultIsNotOpen(holder.kind);
    return holder;
  }

  private async read() {
    const held = await connectionOf(await this.open());
    this.known = textOfAConnection(held);
    if (held !== null) this.linked = "";
    return held;
  }

  private async change(change: (held: Connection | null) => Connection | null) {
    return changeTheConnection(await this.open(), (held) => {
      const next = change(held);
      this.known = textOfAConnection(next);
      return next;
    });
  }

  private async asked<Got>(request: () => Promise<Got>) {
    await this.open();
    return request();
  }

  private async byTheTicket<Got extends Answer>(
    request: (ticket: Ticket) => Promise<Got>,
  ) {
    const pass = this.pass;
    if (pass === null) throw new TicketRanOut();
    const answer = await this.asked(() => request(pass.ticket));
    if (isRefusedWith(answer, 401)) throw new TicketRanOut();
    return answer;
  }

  private async connected() {
    const held = await this.read();
    if (held?.state.kind !== "connected" || held.server === null)
      throw new ConnectionChanged();
    return {
      held,
      server: { ...this.world.way, settings: held.server },
      person: held.state.person,
      device: held.state.device,
    } satisfies Connected;
  }

  private async answered<Got extends Answer>(
    request: (server: Server, device: SigningDevice) => Promise<Got>,
    asked: WayToAskByTheClock = "asked",
  ) {
    const by = await this.connected();
    return this.clock[asked](signingAs(by), (device) =>
      this.asked(() => request(by.server, device)),
    );
  }

  private async signed<Got extends Answer>(
    request: (server: Server, device: SigningDevice) => Promise<Got>,
    asked: WayToAskByTheClock = "asked",
  ) {
    const answer = await this.answered(request, asked);
    if (answer.kind === "not-recognized") throw new DeviceIsNotRecognized();
    return answer;
  }

  private async keepTheRoot(device: string, company: string, found: FoundRoot) {
    const holder = await this.open();
    await whileConnectedAs(holder, device, async () => {
      const all = await keptCompaniesOf(holder);
      const kept = all[company];
      if (kept !== undefined)
        await keepTheCompanies(holder, {
          ...all,
          [company]: withTheRoot(kept, found),
        });
    });
  }

  private async afterAPressOnACompany(
    screen: DevicesScreen,
    answer: Answer,
    sentence: string,
  ) {
    const isTaken = answer.kind === "taken";
    const isOfAnotherState =
      isRefusedWith(answer, 404) || isRefusedWith(answer, 409);
    if (isTaken || isOfAnotherState) {
      await this.world.startAMatch();
      return {
        ...screen,
        sentence: isTaken ? sentence : null,
        message: null,
      } satisfies DevicesScreen;
    }
    return {
      ...screen,
      sentence: null,
      message: atTheStep(sentenceOfARefusedPress(answer)),
    } satisfies DevicesScreen;
  }

  private async afterARefusalOfTheDevice() {
    await this.markAsEnded();
    return this.restarted();
  }

  private markAsEnded() {
    return this.change((held) =>
      held?.state.kind === "connected"
        ? { ...held, state: { kind: "ended" } }
        : held,
    );
  }

  private async restarted() {
    this.forget();
    const held = await this.read();
    if (held === null || held.server === null || held.state.kind === "waits")
      return this.firstStepOf(held);
    if (held.state.kind === "ended") return this.afterTheEnd();
    if (held.endedByItsPerson) return this.endThisDevice();
    return this.list(nothingSaid, macsWhenThePageIsOpened);
  }

  private async firstStepOf(held: Connection | null) {
    const server = held?.server ?? null;
    if (server !== null) return this.stepOfTheAddress(server, held, null);
    const ofTheAccount = await this.world.accounts.serverToStartWith();
    return stepOfTheServer(held, ofTheAccount ?? this.linked);
  }

  private async afterTheEnd() {
    const holder = await this.open();
    await leaveAfterTheEnd({
      holder,
      file: new FileOfAMatch(this.fileOfTheWorld(), holder.vault),
    });
    const held = await this.read();
    return held?.state.kind === "ended"
      ? ({ kind: "ended" } satisfies EndedScreen)
      : this.firstStepOf(held);
  }

  private fileOfTheWorld() {
    const { holder, file, write } = this.world;
    return {
      keyOfTheFile: async () => {
        const now = await holder();
        return now.kind === "open" ? now.keyOfTheFile : null;
      },
      file,
      write,
    } satisfies DeviceWithAFile;
  }

  private async codeAskedFor(screen: AddressScreen, typed: string) {
    const { mailDomain } = screen.server;
    const address = screen.fixed ?? addressTakenIn(typed, mailDomain);
    if (address === null)
      return {
        ...screen,
        typed,
        message: atTheField(addressThatIsNotTaken(mailDomain)),
      } satisfies AddressScreen;
    const isThere = await this.world.accounts.isAtAnother({
      server: screen.server.address,
      address,
    });
    if (isThere)
      return {
        ...screen,
        typed,
        message: (screen.fixed === null ? atTheField : atTheStep)(
          messages.accountThatIsThere,
        ),
      } satisfies AddressScreen;
    this.pass = null;
    this.named = screen.server;
    const answer = await this.asked(() =>
      askForACode(this.serverOfTheFlow(), address),
    );
    if (answer.kind !== "taken")
      return {
        ...screen,
        typed,
        message: atTheStep(sentenceOf(answer)),
      } satisfies AddressScreen;
    return {
      kind: "code",
      address,
      isFixed: screen.fixed !== null,
      typed: "",
      isSentAgain: false,
      message: null,
    } satisfies CodeScreen;
  }

  private async codeGiven(screen: CodeScreen) {
    const code = screen.typed.trim();
    if (code === "")
      return {
        ...screen,
        message: atTheField(messages.noCode),
      } satisfies CodeScreen;
    if (this.pass?.address !== screen.address) {
      const answer = await this.asked(() =>
        ticketFor(this.serverOfTheFlow(), screen.address, code),
      );
      if (isRefusedWith(answer, 401))
        return {
          ...screen,
          message: atTheField(messages.wrongCode),
        } satisfies CodeScreen;
      if (answer.kind !== "taken")
        return {
          ...screen,
          message: atTheStep(sentenceOf(answer)),
        } satisfies CodeScreen;
      this.pass = {
        address: screen.address,
        ticket: { by: "ticket", ticket: answer.body.ticket },
      };
    }
    return this.withTheTicket(screen);
  }

  private async withTheTicket(screen: CodeScreen) {
    const keys = await this.byTheTicket((ticket) =>
      keysOf(this.serverOfTheFlow(), ticket),
    );
    if (keys.kind !== "taken")
      return {
        ...screen,
        message: atTheStep(sentenceOf(keys)),
      } satisfies CodeScreen;
    if ((await this.read()) !== null) return this.add(screen, null);
    if (keys.body.hasProof)
      return this.stepOfTheConnectionKey(keys.body.keys, null);
    return this.add(screen, {
      keyOfTheAccount: keyOfANewAccount(),
      gotTheKeyBy: "drawing",
      messageOfAnotherAccount: null,
    });
  }

  private stepOfTheConnectionKey(
    wrappings: WrappingOfTheServer[],
    message: Message | null,
  ) {
    return stepOfTheConnectionKey(
      wrappings,
      this.serverOfTheFlow().settings.passkeyDomain,
      message,
    );
  }

  private async passkeyAsked(screen: ConnectionKeyScreen) {
    const keys = await this.byTheTicket((ticket) =>
      keysOf(this.serverOfTheFlow(), ticket),
    );
    if (keys.kind !== "taken")
      return {
        ...screen,
        message: atTheStep(sentenceOf(keys)),
      } satisfies ConnectionKeyScreen;
    const rpId = this.serverOfTheFlow().settings.passkeyDomain;
    const offered = offeredPasskeysOf(keys.body.keys, rpId);
    const messageOfAnotherAccount = atTheStep(messages.passkeyOfAnotherAccount);
    if (offered.length === 0)
      return {
        ...this.stepOfTheConnectionKey(keys.body.keys, messageOfAnotherAccount),
        typed: screen.typed,
      } satisfies ConnectionKeyScreen;
    const given = await keyOfTheAccountByAPasskey({
      authenticator: this.world.authenticator,
      rpId,
      offered,
    });
    if (!given.isOpened)
      return {
        ...screen,
        message: atTheStep(given.reason),
      } satisfies ConnectionKeyScreen;
    return this.add(screen, {
      keyOfTheAccount: given.keyOfTheAccount,
      gotTheKeyBy: "opening",
      messageOfAnotherAccount,
    });
  }

  private async connectionKeyGiven(screen: ConnectionKeyScreen) {
    const typed = typedKeyIn(screen.typed);
    if (typed === null)
      return {
        ...screen,
        message: atTheField(messages.wrongConnectionKey),
      } satisfies ConnectionKeyScreen;
    const keys = await this.byTheTicket((ticket) =>
      keysOf(this.serverOfTheFlow(), ticket),
    );
    if (keys.kind !== "taken")
      return {
        ...screen,
        message: atTheStep(sentenceOf(keys)),
      } satisfies ConnectionKeyScreen;
    const keyOfTheAccount = await keyOpenedBy(typed, keys.body.keys);
    if (keyOfTheAccount === null)
      return {
        ...screen,
        message: atTheField(typed.sentenceWhenItOpensNothing),
      } satisfies ConnectionKeyScreen;
    return this.add(screen, {
      keyOfTheAccount,
      gotTheKeyBy: "opening",
      messageOfAnotherAccount: atTheField(messages.keyOfAnotherAccount),
    });
  }

  private async accountToAdd(fresh: KeyOfANewConnection | null) {
    const held = await this.read();
    if (held === null && fresh === null) return null;
    if (held?.state.kind === "connected") return null;
    const address = held?.address ?? this.pass?.address;
    return address === undefined
      ? null
      : ({
          server: this.serverOfTheFlow().settings.address,
          address,
        } satisfies AccountOfAFile);
  }

  private async waiting(fresh: KeyOfANewConnection | null) {
    const address = this.pass?.address;
    const server = serverOfAConnection.parse(this.serverOfTheFlow().settings);
    const keyPairs = await newKeyPairs();
    const held = await this.change((before) => {
      if (before === null)
        return fresh === null || address === undefined
          ? null
          : {
              server,
              address,
              keyOfTheAccount: base64UrlOf(fresh.keyOfTheAccount),
              keyPairs,
              gotTheKeyBy: fresh.gotTheKeyBy,
              state: { kind: "waits", connectedBefore: false },
              keyNotKept: null,
              endedByItsPerson: false,
            };
      if (before.state.kind === "connected") return before;
      if (before.state.kind === "waits") return { ...before, server };
      return {
        ...before,
        server,
        keyPairs,
        state: { kind: "waits", connectedBefore: true },
        endedByItsPerson: false,
      };
    });
    if (held?.state.kind !== "waits") return null;
    return {
      held,
      connectedBefore: held.state.connectedBefore,
    } satisfies Waiting;
  }

  private async addition(held: Connection) {
    const device = await deviceOf(held, await this.world.nameOfTheDevice());
    const answer = await this.byTheTicket((ticket) =>
      addADevice(this.serverOfTheFlow(), ticket, device),
    );
    if (answer.kind !== "away") return answer;
    return this.byTheTicket((ticket) =>
      addADevice(this.serverOfTheFlow(), ticket, device),
    );
  }

  private async add(
    screen: StepWithATicket,
    fresh: KeyOfANewConnection | null,
  ) {
    const account = await this.accountToAdd(fresh);
    if (account === null) return this.restarted();
    if (await this.world.accounts.isAtAnother(account))
      return this.backAtTheAddress(atTheStep(messages.accountThatIsThere));
    await this.world.accounts.keepAFileFor(account);
    const waiting = await this.waiting(fresh);
    if (waiting === null) return this.restarted();
    const added = {
      screen,
      waiting,
      messageOfAnotherAccount:
        fresh === null
          ? messageOfAnotherAccountFor(waiting.held)
          : fresh.messageOfAnotherAccount,
    } satisfies AddedDevice;
    const first = await this.addition(waiting.held);
    if (!isRefusedWith(first, 409)) return this.afterAnAddition(added, first);
    const keyPairs = await newKeyPairs();
    const held = await this.change((before) =>
      before?.state.kind === "waits" ? { ...before, keyPairs } : before,
    );
    if (held?.state.kind !== "waits") return this.restarted();
    return this.afterAnAddition(
      { ...added, waiting: { ...waiting, held } },
      await this.addition(held),
    );
  }

  private async afterAnAddition(
    { screen, waiting, messageOfAnotherAccount }: AddedDevice,
    answer: Awaited<ReturnType<typeof addADevice>>,
  ) {
    if (answer.kind === "taken") {
      const { person, device } = answer.body;
      const connectedByThisPage = new Array<Connection>();
      await this.change((before) => {
        if (before?.state.kind !== "waits") return before;
        connectedByThisPage.push(before);
        return { ...before, state: { kind: "connected", person, device } };
      });
      this.pass = null;
      const isTheFirstDevice =
        waiting.held.gotTheKeyBy === "drawing" && !waiting.connectedBefore;
      return isTheFirstDevice && connectedByThisPage.length > 0
        ? this.draw()
        : this.list(nothingSaid);
    }
    if (!isRefusedWith(answer, 403) || waiting.connectedBefore)
      return { ...screen, message: atTheStep(sentenceOf(answer)) };
    await this.change(() => null);
    const keys = await this.byTheTicket((ticket) =>
      keysOf(this.serverOfTheFlow(), ticket),
    );
    if (keys.kind !== "taken")
      return { ...screen, message: atTheStep(sentenceOf(keys)) };
    return this.stepOfTheConnectionKey(keys.body.keys, messageOfAnotherAccount);
  }

  private async drawnOnce() {
    const by = await this.connected();
    const keys = await this.signed((server, device) => keysOf(server, device));
    if (keys.kind !== "taken")
      return {
        kind: "failed",
        sentence: sentenceOf(keys),
        mayBePut: false,
      } as const;
    const connectionKey = newConnectionKey();
    const wrapping = await wrappingOf(
      keyOfTheAccountOf(by.held),
      "recovery",
      connectionKey,
    );
    const put = await this.signed((server, device) =>
      putAWrapping(server, device, {
        replaces: recoveryOf(keys.body.keys)?.id ?? null,
        wrapping,
      }),
    );
    if (put.kind === "taken")
      return { kind: "put", wrapping: put.body.id, connectionKey } as const;
    return {
      kind: "failed",
      sentence: isRefusedWith(put, 409)
        ? messages.anotherDeviceDrewAKey
        : sentenceOf(put),
      mayBePut: put.kind === "away",
    } as const;
  }

  private async draw() {
    await this.change(withAKeyNotKept({ wrapping: null }));
    const first = await this.drawnOnce();
    const drawn =
      first.kind === "failed" && first.mayBePut
        ? await this.drawnOnce()
        : first;
    if (drawn.kind === "failed")
      return this.list({ sentence: null, message: atTheStep(drawn.sentence) });
    await this.change(withAKeyNotKept({ wrapping: drawn.wrapping }));
    return {
      kind: "key-to-keep",
      key: formatRecoveryKey(drawn.connectionKey),
      message: null,
    } satisfies KeyToKeepScreen;
  }

  private async oneTimeKeyMade(screen: DevicesScreen) {
    const by = await this.connected();
    const oneTimeKey = newOneTimeKey();
    const wrapping = await wrappingOf(
      keyOfTheAccountOf(by.held),
      "admission",
      oneTimeKey,
    );
    const put = await this.signed(
      (server, device) => putAOneTimeWrapping(server, device, wrapping),
      "askedInOrder",
    );
    if (put.kind !== "taken")
      return {
        ...screen,
        sentence: null,
        message: atTheStep(
          put.kind === "away" ? messages.away : messages.fault,
        ),
      } satisfies DevicesScreen;
    return {
      kind: "one-time-key",
      key: formatRecoveryKey(oneTimeKey),
      endsAt: moment.of(
        plain(this.world.way.now()) + millisecondsOfAOneTimeKey,
      ),
    } satisfies OneTimeKeyScreen;
  }

  private async atItsMac() {
    const { held, server, person, device } = await this.connected();
    return {
      commands: this.world.commands,
      keyOfTheAccount: keyOfTheAccountOf(held),
      server,
      address: held.address,
      person,
      device,
      signed: (request) => this.signed(request),
    } satisfies DeviceAtItsMac;
  }

  private async vaultOfTheKeys() {
    const holder = await this.open();
    return {
      at: await this.atItsMac(),
      holder,
      file: new FileOfAMatch(this.fileOfTheWorld(), holder.vault),
    } satisfies VaultOfTheKeys;
  }

  private async openFirst() {
    const first = await this.world.firstFile.holder();
    if (first.kind !== "open") throw new VaultIsNotOpen(first.kind);
    return first;
  }

  private async refusalOfThePerson(screen: KeysOfAMacScreen, password: string) {
    const { firstFile, authenticator } = this.world;
    const holder = await this.openFirst();
    const vault = await firstFile.vault();
    const way = wayToConfirm(vault, password);
    if (way === "password" && !screen.takesAPassword)
      return {
        ...screen,
        takesAPassword: true,
        message: null,
      } satisfies KeysOfAMacScreen;
    const step = await confirmedBy(
      {
        authenticator,
        holder,
        vault: firstFile.vault,
        isStillOpen: async () => (await firstFile.holder()).kind === "open",
        reasonOfNoPasskey: messagesOfTheKeysOfAMac.noPasskey,
      },
      way,
      password,
    );
    if (step.isDone) return null;
    await this.openFirst();
    const at = way === "password" ? atTheField : atTheStep;
    return {
      ...screen,
      takesAPassword: takesAPassword(vault, true),
      message: step.reason === null ? null : at(step.reason),
    } satisfies KeysOfAMacScreen;
  }

  private async keysReadAgain(mac: RowOfAMac) {
    await this.world.startAMatch();
    const message = atTheStep(messagesOfTheKeysOfAMac.notWhole);
    const listed = await this.list({ sentence: null, message });
    if (!mayStillBeConfirmed(listed.macs, mac.id)) return listed;
    const read = await keysFor(await this.vaultOfTheKeys(), mac.id);
    return read.kind === "read"
      ? ({
          ...screenOfTheKeys(mac, read),
          message,
        } satisfies KeysOfAMacScreen)
      : listed;
  }

  private async commandsConnected(screen: DevicesScreen) {
    const connected = await macConnectedTo(
      await this.atItsMac(),
      await this.world.nameOfTheDevice(),
    );
    if (connected.kind === "connected") {
      handTheSettingsOver(await this.open(), this.world.commands);
      return this.list({ sentence: theCommandsAreConnected, message: null });
    }
    const said = {
      sentence: null,
      message: atTheStep(connected.sentence),
    } satisfies Said;
    return connected.kind === "not-kept"
      ? this.list(said)
      : ({ ...screen, ...said } satisfies DevicesScreen);
  }

  private async macThatEndsWithThisDevice() {
    try {
      return await macThatTheDeviceAdded(
        await this.atItsMac(),
        this.listed?.macs,
      );
    } catch (error) {
      if (error instanceof DeviceIsNotRecognized) return null;
      throw error;
    }
  }

  private async questionOfTheEnd(screen: DevicesScreen, row: Row) {
    if (!row.isThisDevice) return questionOfTheEndOf(row.name);
    return screen.rows.length === 1 && screen.keyIsNotKept
      ? this.questionOfTheEndOfTheLastDevice()
      : questionOfTheEndOfThisDevice;
  }

  private async questionOfTheEndOfTheLastDevice() {
    const { passkeyDomain } = (await this.connected()).server.settings;
    const keys = await this.signed((server, device) => keysOf(server, device));
    return keys.kind === "taken" &&
      offeredPasskeysOf(keys.body.keys, passkeyDomain).length > 0
      ? questionOfTheEndOfTheLastDeviceWithAPasskey
      : questionOfTheEndOfTheLastDevice;
  }

  private async endThisDevice() {
    const by = await this.connected();
    await this.change((held) =>
      held === null ? null : { ...held, endedByItsPerson: true },
    );
    const mac = await this.macThatEndsWithThisDevice();
    const answer = await this.answered((server, device) =>
      endADevice(server, device, by.device),
    );
    if (answer.kind !== "taken" && answer.kind !== "not-recognized")
      return this.unlisted(by, {
        sentence: null,
        message: atTheStep(sentenceOf(answer)),
      });
    if (mac !== null) await this.world.commands.forget(mac);
    await this.markAsEnded();
    this.forget();
    return this.afterTheEnd();
  }

  private async needsOfEachCompany(ending: DeviceToEnd) {
    const answer = await this.signed((server, device) =>
      companiesOf(server, device),
    );
    if (answer.kind === "taken")
      return this.needsOf(answer.body.companies, ending);
    const isOfNoCompany =
      isRefusedWith(answer, 404) || (await this.isToldToBeInNoCompany());
    return isOfNoCompany ? [] : [theNeedOfTheCompaniesIsNotKnown];
  }

  private async isToldToBeInNoCompany() {
    const { device } = await this.connected();
    const { [STATE_OF_THE_COMPANIES]: stored } = await this.world.session.get(
      STATE_OF_THE_COMPANIES,
    );
    return isToldToBeInNoCompany(stored, device);
  }

  private async needsOf(companies: NamedCompany[], ending: DeviceToEnd) {
    return needsOfTheCompanies(
      {
        signing: signingAs(await this.connected()),
        kept: await keptCompaniesOf(await this.open()),
        stateOf: (company) =>
          this.signed((server, device) => stateOf(server, device, company)),
      },
      companies,
      ending,
    );
  }

  private unlisted(by: Connected, said: Said) {
    return {
      ...(this.listed ?? {
        kind: "devices",
        device: by.device,
        rows: [],
        macs: macsThatWereNotRead,
        keyIsNotKept: by.held.keyNotKept !== null,
      }),
      ...said,
    } satisfies DevicesScreen;
  }

  private async keyIsNotKept(
    held: Connection,
    wrappings: WrappingOfTheServer[],
  ) {
    const recovery = recoveryOf(wrappings);
    if (recovery === undefined) return true;
    if (held.keyNotKept === null) return false;
    if ([null, recovery.id].includes(held.keyNotKept.wrapping)) return true;
    await this.change(withAKeyNotKept(null));
    return false;
  }

  private async rowsOf(by: Connected, devices: DeviceOfTheServer[]) {
    const keyOfTheAccount = keyOfTheAccountOf(by.held);
    const now = new Date(plain(this.world.way.now()));
    const lasting = devices.filter((device) => device.endedAt === null);
    const rows = await Promise.all(
      lasting.map(
        async (device) =>
          ({
            id: device.id,
            name: await nameOf(keyOfTheAccount, device),
            isThisDevice: device.id === by.device,
            added: whenAdded(device.createdAt, now),
          }) satisfies Row,
      ),
    );
    return [
      ...rows.filter((row) => row.isThisDevice),
      ...rows.filter((row) => !row.isThisDevice),
    ];
  }

  private async list(said: Said, macsRead: typeof macsOf = macsOf) {
    const by = await this.connected();
    const devices = await this.signed((server, device) =>
      devicesOf(server, device),
    );
    if (devices.kind !== "taken")
      return this.unlisted(by, {
        sentence: said.sentence,
        message: said.message ?? atTheStep(sentenceOf(devices)),
      });
    const keys = await this.signed((server, device) => keysOf(server, device));
    const keyIsNotKept =
      keys.kind === "taken"
        ? await this.keyIsNotKept(by.held, keys.body.keys)
        : by.held.keyNotKept !== null;
    const message =
      keys.kind === "taken"
        ? said.message
        : (said.message ?? atTheStep(sentenceOf(keys)));
    this.listed = {
      kind: "devices",
      device: by.device,
      rows: await this.rowsOf(by, devices.body.devices),
      macs: await macsRead(await this.atItsMac()),
      keyIsNotKept,
      sentence: null,
      message: null,
    };
    return {
      ...this.listed,
      sentence: said.sentence,
      message,
    } satisfies DevicesScreen;
  }
}
