export const pageOfTheAccount = "../account/account.html";

export function pageOfTheAccountWith(
  addressOfTheServer: string,
  optionsPage: string,
) {
  const page = new URL(pageOfTheAccount, optionsPage);
  page.hash = addressOfTheServer;
  return page.href;
}
