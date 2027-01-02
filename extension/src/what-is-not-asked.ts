import type { OpenVault } from "chrome-vault/src/connection";
import { siteOf } from "chrome-vault/src/public-suffixes";
import { z } from "chrome-vault/src/schemas";
import { keepASealedItem, sealedItemOf } from "chrome-vault/src/sealed-items";
import type { PlaceOfAnItem } from "chrome-vault/src/sealed-items";
import { nameOfTheSitesNotAskedOf } from "chrome-vault/src/store";
import { openVaultOfThisDevice } from "chrome-vault/src/this-device";
import { isOneUserName } from "chrome-vault/src/typed-login";

const nameOfTheLoginsLeft = "typed-logins-left";
const nameOfTheLock = "chrome-vault/what-is-not-asked";

const loginLeft = z.object({ site: z.string(), username: z.string() });

const loginsLeft = z.array(loginLeft);

const sites = z.array(z.string());

type LoginLeft = z.infer<typeof loginLeft>;

const inOneTurn = <Got>(change: () => Promise<Got>) =>
  navigator.locks.request(nameOfTheLock, change);

async function readTheLoginsLeft() {
  const { [nameOfTheLoginsLeft]: left } =
    await chrome.storage.session.get(nameOfTheLoginsLeft);
  return loginsLeft.safeParse(left).data ?? [];
}

const keepTheLoginsLeft = (left: LoginLeft[]) =>
  chrome.storage.session.set({ [nameOfTheLoginsLeft]: left });

const placeOfTheSitesOf = (vault: string) =>
  ({
    name: nameOfTheSitesNotAskedOf(vault),
    boundTo: `chrome-vault/sites-not-asked/v1/${vault}` as const,
  }) satisfies PlaceOfAnItem;

const sitesKeptBy = async (holder: OpenVault) =>
  (await sealedItemOf(holder, placeOfTheSitesOf(holder.vault), sites)) ?? [];

const changeTheSites = (change: (kept: string[]) => string[]) =>
  inOneTurn(async () => {
    const holder = await openVaultOfThisDevice();
    if (holder === null) return false;
    await keepASealedItem(
      holder,
      placeOfTheSitesOf(holder.vault),
      JSON.stringify(change(await sitesKeptBy(holder))),
    );
    return true;
  });

export const isALoginLeft = async ({ site, username }: LoginLeft) =>
  (await readTheLoginsLeft()).some(
    (left) => left.site === site && isOneUserName(left.username, username),
  );

export const leaveTheLogin = ({ site, username }: LoginLeft) =>
  inOneTurn(async () =>
    keepTheLoginsLeft([...(await readTheLoginsLeft()), { site, username }]),
  );

export async function sitesNotAsked() {
  const holder = await openVaultOfThisDevice();
  return holder === null ? [] : (await sitesKeptBy(holder)).toSorted();
}

export async function isAtASiteLeft(address: string) {
  const site = await siteOf(address);
  return site !== null && (await sitesNotAsked()).includes(site);
}

export const leaveTheSite = (site: string) =>
  changeTheSites((kept) => [...new Set([...kept, site])]);

export async function askAgainAt(site: string) {
  const isDone = await changeTheSites((kept) =>
    kept.filter((each) => each !== site),
  );
  if (isDone)
    await inOneTurn(async () =>
      keepTheLoginsLeft(
        (await readTheLoginsLeft()).filter((left) => left.site !== site),
      ),
    );
  return isDone;
}
