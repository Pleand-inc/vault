import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { pathToFileURL } from "node:url";

import {
  buildOf,
  copyTheExtensionInto,
  extensionFolder,
} from "chrome-vault/test/copied-extension";
import { exitStatus } from "code-checks/values/processes";
import type { ExitStatus } from "code-checks/values/processes";

const nameOfTheFile = "public_suffix_list.dat";
const listOfTheRepository = readFileSync(
  path.join(extensionFolder, nameOfTheFile),
  "utf8",
);
const folder = mkdtempSync(path.join(os.tmpdir(), "vault-suffixes-"));
const copy = path.join(folder, "extension");
const file = path.join(copy, nameOfTheFile);

before(() => copyTheExtensionInto(copy));
after(() => rmSync(folder, { recursive: true }));

const withoutTheRulesOf = (part: string) =>
  listOfTheRepository.replace(
    new RegExp(`(===BEGIN ${part} DOMAINS===\n)[^]*(// ===END ${part} )`, "u"),
    "$1$2",
  );

test("a build copies the list of the repository, which begins with the notice of its licence, byte for byte", () => {
  writeFileSync(file, listOfTheRepository);
  const { status, dist } = buildOf(copy);
  const built = readFileSync(path.join(dist, nameOfTheFile), "utf8");

  assert.equal(status, 0);
  assert.equal(built, listOfTheRepository);
  assert.match(
    built,
    /^\/\/ This Source Code Form is subject to the terms of the Mozilla Public\n\/\/ License, v\. 2\.0\./u,
  );
});

for (const [name, text] of Object.entries({
  "without the file": null,
  "with an empty one": "",
  "with one without the notice": listOfTheRepository.replace(
    "Mozilla Public",
    "another",
  ),
  "with one whose part of ICANN holds no rule": withoutTheRulesOf("ICANN"),
  "with one whose part of private owners holds no rule":
    withoutTheRulesOf("PRIVATE"),
}))
  test(`a build ${name} fails and names the list`, () => {
    if (text === null) unlinkSync(file);
    else writeFileSync(file, text);
    const { status, stderr } = buildOf(copy);

    assert.notEqual(status, 0);
    assert.match(stderr, /public_suffix_list\.dat/u);
  });

const runOfTheScript = (...args: string[]) =>
  new Promise<ExitStatus | null>((resolve) => {
    spawn(process.execPath, args, { cwd: copy, stdio: "ignore" }).on(
      "close",
      (status) => resolve(status === null ? null : exitStatus.of(status)),
    );
  });

const newerList = listOfTheRepository.replace(
  "// ===BEGIN ICANN DOMAINS===",
  "// ===BEGIN ICANN DOMAINS===\nnew-suffix",
);
const listBefore = "the bytes before";

async function runAgainst(answer: http.RequestListener) {
  const asked = new Array<string>();
  const server = http.createServer((request, response) => {
    asked.push(`${request.method} ${request.url}` as const);
    answer(request, response);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  assert.ok(address && typeof address === "object");
  writeFileSync(file, listBefore);
  try {
    const status = await runOfTheScript(
      "scripts/public-suffixes.ts",
      `http://127.0.0.1:${address.port}/list`,
    );
    return { asked, status };
  } finally {
    server.close();
  }
}

test("the script writes the bytes of the answer of the address that it is given after one request", async () => {
  const { asked, status } = await runAgainst((_, response) =>
    response.end(newerList),
  );

  assert.equal(status, 0);
  assert.deepEqual(asked, ["GET /list"]);
  assert.equal(readFileSync(file, "utf8"), newerList);
});

test("the script asks the maker of the list once when it is given no address", async () => {
  const stand = path.join(folder, "network.ts");
  const requests = path.join(folder, "requests.txt");
  writeFileSync(
    stand,
    `import { appendFileSync } from "node:fs";
globalThis.fetch = async (address) => {
  appendFileSync(${JSON.stringify(requests)}, String(address) + "\\n");
  return new Response(${JSON.stringify(newerList)});
};
`,
  );
  writeFileSync(file, listBefore);

  assert.equal(
    await runOfTheScript(
      "--import",
      pathToFileURL(stand).href,
      "scripts/public-suffixes.ts",
    ),
    0,
  );
  assert.equal(
    readFileSync(requests, "utf8"),
    "https://publicsuffix.org/list/public_suffix_list.dat\n",
  );
  assert.equal(readFileSync(file, "utf8"), newerList);
});

const answersThatAreNoList = {
  "the status 503": (_, response) =>
    response.writeHead(503).end(listOfTheRepository),
  "a page of HTML": (_, response) =>
    response.end("<!doctype html><title>no list</title>"),
  "no answer": (request) => request.socket.destroy(),
} satisfies Record<string, http.RequestListener>;

for (const [name, answer] of Object.entries(answersThatAreNoList))
  test(`the script leaves the file as it is and ends with another status than 0 for ${name}`, async () => {
    const { status } = await runAgainst(answer);

    assert.notEqual(status, 0);
    assert.equal(readFileSync(file, "utf8"), listBefore);
  });
