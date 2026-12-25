import { readFileSync } from "node:fs";
import path from "node:path";

import { waiting } from "chrome-vault/src/account-words";
import { moment } from "chrome-vault/test/background-of-a-device";
import { extensionFolder } from "chrome-vault/test/copied-extension";
import {
  buttonOf,
  field,
  openAPage,
  textsIn,
} from "chrome-vault/test/document-of-the-tests";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";

type Listener = Parameters<typeof chrome.storage.onChanged.addListener>[0];

const html = readFileSync(
  path.join(extensionFolder, "account/account.html"),
  "utf8",
);
const listenersOfThePage = new Array<Listener>();
const momentsWithoutAWait = 3;

let pagesOpened = 0;

Object.assign(chrome.runtime, { sendMessage: async () => undefined });
Object.assign(chrome.storage, {
  onChanged: {
    addListener: listenersOfThePage.push.bind(listenersOfThePage),
  },
});

export const shown = () => textsIn("main");

export async function settled() {
  for (let quiet = 0; quiet < momentsWithoutAWait; quiet += 1) {
    await moment();
    if (shown().includes(waiting)) quiet = 0;
  }
}

export async function openThePage(link = "") {
  openAPage(html);
  listenersOfThePage.length = 0;
  pagesOpened += 1;
  Object.assign(globalThis, {
    location: { hash: link && (`#${link}` as const) },
  });
  await import(
    `${import.meta.resolve("chrome-vault/account/account")}?page=${pagesOpened}` as const
  );
  await settled();
}

export async function press(text: string) {
  buttonOf(text).click();
  await settled();
}

type AnswerToTheQuestion = "confirm" | "cancel";

export async function answerTheQuestion(answer: AnswerToTheQuestion) {
  document.getElementById(`question-${answer}`)?.click();
  await settled();
}

export async function send(name: string, typed: string, button: string) {
  field(name).value = typed;
  await press(button);
}

export const sendTheAddress = (typed: string) =>
  send("server", typed, "서버 찾기");

export const giveTheCodeOf = (server: ServerOfTheTests, address: string) =>
  send("code", server.codeMailedTo(address) ?? "", "연결");
