import type {
  AccountsOfThePage,
  Holder,
  World,
} from "chrome-vault/src/account";
import { commandsReachedBy } from "chrome-vault/src/commands-of-the-mac";
import { connectionOf } from "chrome-vault/src/connection";
import type { Bytes } from "chrome-vault/src/crypto";
import {
  furtherFilesOfThisDevice,
  keptFileOfAFurtherVault,
  sessionOf,
  writeFurtherVault,
} from "chrome-vault/src/further-files";
import {
  newFurtherVault,
  newKeyOfAVault,
  withTheAccount,
} from "chrome-vault/src/further-vault";
import type { AccountOfAFile } from "chrome-vault/src/further-vault";
import { HostUnavailableError, callHost } from "chrome-vault/src/host";
import {
  accountOfTheFirst,
  accountsOnThisDevice,
  isTheSameAddress,
} from "chrome-vault/src/names-of-the-accounts";
import {
  STATE_OF_THE_COMPANIES,
  STATE_OF_THE_MATCH,
  getSessionDek,
  nameInTheSessionOf,
  readVaultFile,
  updateAFile,
} from "chrome-vault/src/store";
import { fileOfThisDevice, storageOf } from "chrome-vault/src/this-device";
import { pageOfAnAccount } from "chrome-vault/src/way-to-the-account";
import type { AccountOfAPage } from "chrome-vault/src/way-to-the-account";

type StateOfAMatch = typeof STATE_OF_THE_COMPANIES | typeof STATE_OF_THE_MATCH;

type PartsOfTheWorld = Pick<
  World,
  "accounts" | "commands" | "file" | "holder" | "session" | "write"
>;

export interface AccountOfThePage extends PartsOfTheWorld {
  vault: () => string | null;
  nameInTheSession: (state: StateOfAMatch) => string;
  forget: () => void;
}

interface LinkToAnAccount {
  name: string;
  address: string;
}

export interface AccountsBesideThePage {
  name: string | null;
  others: LinkToAnAccount[];
  isAnotherOffered: boolean;
}

interface OpenedFile {
  keyOfTheFile: Bytes;
  account: AccountOfAFile | null;
}

interface FileOfAFurtherPage {
  vault: string;
  opened: OpenedFile | null;
}

const none = {
  name: null,
  others: [],
  isAnotherOffered: false,
} satisfies AccountsBesideThePage;

const storage = storageOf(chrome.storage.local);

async function vaultOfTheFirstFile() {
  try {
    return (await readVaultFile()).vault?.id ?? null;
  } catch (error) {
    if (error instanceof HostUnavailableError) return null;
    throw error;
  }
}

async function accountsWithout(vault: string | null, first: FirstAccount) {
  const holder = await first.holder();
  if (holder.kind !== "open") return [];
  const { files } = await furtherFilesOfThisDevice();
  const accounts = await accountsOnThisDevice(holder, files);
  return accounts.filter((each) => each.vault !== vault);
}

const isAtAnotherThan =
  (vault: () => string | null, first: FirstAccount) =>
  async ({ server, address }: AccountOfAFile) =>
    (await accountsWithout(vault(), first)).some(
      (each) =>
        each.server === server && isTheSameAddress(each.address, address),
    );

export class FirstAccount implements AccountOfThePage {
  private known: string | null = null;
  readonly session = storageOf(chrome.storage.session);
  readonly file = fileOfThisDevice.file;
  readonly write = fileOfThisDevice.write;
  readonly commands = commandsReachedBy(callHost);
  readonly vault = () => this.known;
  readonly nameInTheSession = (state: StateOfAMatch) => state;

  readonly holder = async () => {
    this.known ??= await vaultOfTheFirstFile();
    if (this.known === null) return { kind: "none" } satisfies Holder;
    const keyOfTheFile = await getSessionDek();
    if (keyOfTheFile === null) return { kind: "locked" } satisfies Holder;
    return {
      kind: "open",
      keyOfTheFile,
      vault: this.known,
      storage,
    } satisfies Holder;
  };

  readonly accounts = {
    addressOfTheFile: async () => null,
    serverToStartWith: async () => null,
    isAtAnother: isAtAnotherThan(this.vault, this),
    keepAFileFor: async () => undefined,
  } satisfies AccountsOfThePage;

  forget() {
    this.known = null;
  }
}

export class FurtherAccount implements AccountOfThePage {
  private readonly first: FirstAccount;
  private readonly page: FileOfAFurtherPage;
  readonly session;
  readonly file;
  readonly write = writeFurtherVault;
  readonly commands = commandsReachedBy(async () => {
    throw new HostUnavailableError();
  });

  constructor(first: FirstAccount, page: FileOfAFurtherPage) {
    this.first = first;
    this.page = page;
    this.session = sessionOf(page.vault);
    this.file = keptFileOfAFurtherVault(page.vault).read;
  }

  readonly vault = () => this.page.vault;

  readonly nameInTheSession = (state: StateOfAMatch) =>
    nameInTheSessionOf(this.page.vault, state);

  readonly holder = async () => {
    const first = await this.first.holder();
    if (first.kind !== "open") return first;
    const { keyOfTheFile } = await this.opened();
    return {
      ...first,
      vault: this.page.vault,
      keyOfTheFile,
    } satisfies Holder;
  };

  readonly accounts = {
    addressOfTheFile: async () =>
      (await this.opened()).account?.address ?? null,
    serverToStartWith: async () =>
      (await this.opened()).account?.server ??
      (await accountOfTheFirst(await this.firstThatIsOpen())).server,
    isAtAnother: async (account) =>
      isAtAnotherThan(this.vault, this.first)(account),
    keepAFileFor: async (account) => this.keepAFileFor(account),
  } satisfies AccountsOfThePage;

  forget() {
    if (this.page.opened?.account) this.page.opened = null;
  }

  private async firstThatIsOpen() {
    const first = await this.first.holder();
    if (first.kind !== "open") throw new Error("the first vault is not open");
    return first;
  }

  private async opened() {
    this.page.opened ??= await this.openedOnThisDevice();
    return this.page.opened;
  }

  private async openedOnThisDevice() {
    const { files } = await furtherFilesOfThisDevice();
    const file = files.find(({ holder }) => holder.vault === this.page.vault);
    if (file === undefined)
      throw new Error("this device opens no further file of the page");
    return {
      keyOfTheFile: file.holder.keyOfTheFile,
      account: file.account,
    } satisfies OpenedFile;
  }

  private async keepAFileFor(account: AccountOfAFile) {
    const first = await this.firstThatIsOpen();
    const { keyOfTheFile, account: named } = await this.opened();
    const own = { vault: this.page.vault, keyOfTheFile };
    const isNamed =
      named?.server === account.server && named.address === account.address;
    await updateAFile(keptFileOfAFurtherVault(own.vault), async (vault) => {
      if (vault === null) return newFurtherVault(own, first, account);
      return isNamed ? vault : withTheAccount(vault, own, account);
    });
    this.page.opened = { keyOfTheFile, account };
    history.replaceState(
      null,
      "",
      pageOfAnAccount({ kind: "further", vault: own.vault }, location.href),
    );
  }
}

export function accountOfThePage(first: FirstAccount, asked: AccountOfAPage) {
  if (asked.kind === "first") return first;
  if (asked.kind === "further")
    return new FurtherAccount(first, { vault: asked.vault, opened: null });
  const { vault, keyOfTheFile } = newKeyOfAVault();
  return new FurtherAccount(first, {
    vault,
    opened: { keyOfTheFile, account: null },
  });
}

export async function accountsBeside(
  first: FirstAccount,
  vault: string | null,
) {
  const holder = await first.holder();
  if (holder.kind !== "open") return none;
  const { files, areKnownToTheHost } = await furtherFilesOfThisDevice();
  const accounts = await accountsOnThisDevice(holder, files);
  const own = accounts.find((each) => each.vault === vault);
  const others = accounts.filter((each) => each !== own);
  const held = await connectionOf(holder);
  return {
    name: others.length > 0 && own !== undefined ? own.name : null,
    others: others.map((each) => ({
      name: each.name,
      address: pageOfAnAccount(
        each.vault === holder.vault
          ? { kind: "first" }
          : { kind: "further", vault: each.vault },
        location.href,
      ),
    })),
    isAnotherOffered: areKnownToTheHost && held?.state.kind === "connected",
  } satisfies AccountsBesideThePage;
}
