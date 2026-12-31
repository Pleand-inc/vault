import assert from "node:assert/strict";
import { mock } from "node:test";

import type { Entry } from "chrome-vault/src/vault";
import {
  TabOfTheTests,
  closeEachTab,
  computer,
  local,
  session,
} from "chrome-vault/test/background-that-asks";
import { VaultOfTwoFiles } from "chrome-vault/test/vault-of-two-files";

export const site = "https://login.example.co.kr";
export const passwordTyped = "typed at the site";
export const passwordBefore = "held before";

export const vault = new VaultOfTwoFiles();

export const loginOf = (username: string, password: string, more = {}) =>
  ({
    id: `${username}-${password}` as const,
    title: "쇼핑몰",
    url: site,
    username,
    password,
    ...more,
  }) satisfies Entry;

export const keepOf = (username: string) => ({
  kind: "keep",
  whose: `${username} · login.example.co.kr` as const,
});

export const changeOf = (username: string) => ({
  kind: "change",
  whose: `쇼핑몰 · ${username}` as const,
});

export class TabWithALogin extends TabOfTheTests {
  constructor(address = `${site}/login`) {
    super(address);
  }

  types(username = "kim", password = passwordTyped) {
    return this.sends({
      type: "typed-login-taken",
      login: { username, passwords: [{ value: password, isNew: false }] },
    });
  }

  asks() {
    return this.sends({ type: "typed-login-asks" });
  }

  answers(answer: VaultAnswerToAQuestion) {
    return this.sends({ type: "typed-login-answered", answer });
  }

  async signsIn(username?: string, password?: string) {
    await this.types(username, password);
    await this.opens(new URL("/orders", this.page.url).href);
    return this.asks();
  }
}

export const isInTheMemory = (text = passwordTyped) =>
  JSON.stringify([...session.data]).includes(text);

export async function askedTab(username?: string, address?: string) {
  const tab = new TabWithALogin(address);
  assert.notEqual(await tab.signsIn(username), null);
  return tab;
}

export async function beginWithAnEmptyVault() {
  mock.timers.reset();
  await closeEachTab();
  session.data.clear();
  local.data.clear();
  computer.messagesToThePages.length = 0;
  vault.isAway = false;
  vault.further.unread.length = 0;
  vault.further.refusesWrites = false;
  vault.takesItsPlaceAgain();
  await vault.hold([]);
  await vault.open();
}
