export type AccountOfAPage =
  | { kind: "first" }
  | { kind: "new" }
  | { kind: "further"; vault: string };

export const pageOfTheAccount = "../account/account.html";

const nameInTheQuery = "account";

const newAccount = "new";

export function pageOfTheAccountWith(
  addressOfTheServer: string,
  optionsPage: string,
) {
  const page = new URL(pageOfTheAccount, optionsPage);
  page.hash = addressOfTheServer;
  return page.href;
}

export function accountAskedIn(query: string) {
  const asked = new URLSearchParams(query).get(nameInTheQuery);
  if (asked === null) return { kind: "first" } satisfies AccountOfAPage;
  if (asked === newAccount) return { kind: "new" } satisfies AccountOfAPage;
  return { kind: "further", vault: asked } satisfies AccountOfAPage;
}

export function pageOfAnAccount(account: AccountOfAPage, thisPage: string) {
  const page = new URL(pageOfTheAccount, thisPage);
  if (account.kind !== "first")
    page.searchParams.set(
      nameInTheQuery,
      account.kind === "new" ? newAccount : account.vault,
    );
  return page.href;
}
