import { readFileSync } from "node:fs";
import path from "node:path";

import { z } from "chrome-vault/src/schemas";
import { extensionFolder } from "chrome-vault/test/copied-extension";

const textOf = (name: string) =>
  readFileSync(path.join(extensionFolder, "test/fixtures", name), "utf8");

const contentsOf = (name: string) =>
  z.record(z.string(), z.unknown()).parse(JSON.parse(textOf(name)));

export const plaintextOfAQuestion = textOf("question-of-a-login.json");
export const answerWithALogin = contentsOf("answer-with-a-login.json");
export const answerWithoutALogin = contentsOf("answer-without-a-login.json");
