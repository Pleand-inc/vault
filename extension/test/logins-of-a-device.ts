import {
  companyNotKeptYet,
  keepTheCompanies,
} from "chrome-vault/src/kept-companies";
import type { Entry } from "chrome-vault/src/vault";
import { entryOf } from "chrome-vault/test/match-devices";
import {
  deviceWithAPopup,
  keysOfTheVault,
  nameOfACompany,
  popupBeforeTheNameOfACompany,
} from "chrome-vault/test/popup-of-a-device";

export const shop = "https://shop.example";
export const mail = "https://mail.example";
export const absent = "https://absent.example";

export const loginOf = (
  title: string,
  url: string,
  further: Partial<Entry> = {},
) =>
  ({
    ...entryOf(title, `password of ${title}`),
    url,
    ...further,
  }) satisfies Entry;

export const ofTheShop = loginOf("본점", shop, { username: "main" });
export const ofTheMail = loginOf("메일", mail, { username: "one" });
export const ofTheWork = loginOf("업무 메일", mail, { username: "two" });
export const ofTheCustomers = loginOf("고객 메일", mail, { username: "three" });

export const loginsOfTheVault = [ofTheShop, ofTheMail, ofTheWork];

export const listedAt = ({ title = "", username = "" }: Partial<Entry>) => [
  title,
  username,
];

export async function openedAtALogin(
  page: string,
  entries: Entry[] = [...keysOfTheVault(), ...loginsOfTheVault],
) {
  const opened = await deviceWithAPopup(entries);
  const approval = opened.mac.asksForALogin(page);
  await opened.popup.openForAPress();
  return { ...opened, approval };
}

export async function openedInACompanyWithoutItsName(
  page: string,
  entriesIn: (company: string) => Entry[],
) {
  const opened = await popupBeforeTheNameOfACompany(entriesIn);
  const { company, device, mac, popup } = opened;
  const approval = mac.asksForALogin(page);
  await popup.openForAPress();
  return {
    ...opened,
    approval,
    bringTheName: (name = nameOfACompany) =>
      keepTheCompanies(device.holder(), {
        [company.id]: companyNotKeptYet(name),
      }),
  };
}
