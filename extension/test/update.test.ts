import assert from "node:assert/strict";
import { test } from "node:test";

import type { Tab } from "chrome-vault/src/kinds-of-numbers";
import {
  checkForUpdate,
  decideUpdate,
  injectIntoOpenTabs,
  installedVersion,
} from "chrome-vault/src/update";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";

test("decideUpdate: 폴더에 설치된 버전과 로드된 버전이 다를 때만 다시 로드한다", () => {
  const cases = [
    {
      name: "같으면 그대로",
      installed: "1.1.3 (abc 2026-09-22T08:00Z)",
      loaded: "1.1.3 (abc 2026-09-22T08:00Z)",
      want: "none",
    },
    {
      name: "새 커밋으로 설치하면 다시 로드",
      installed: "1.1.4 (def …)",
      loaded: "1.1.3 (abc …)",
      want: "reload",
    },
    {
      name: "같은 커밋을 다시 설치해도(시각이 다름) 다시 로드",
      installed: "1.1.3 (abc 09:05)",
      loaded: "1.1.3 (abc 09:00)",
      want: "reload",
    },
    {
      name: "manifest.json 을 못 읽으면 아무것도 안 함",
      installed: null,
      loaded: "1.1.3",
      want: "none",
    },
  ];
  for (const c of cases)
    assert.equal(decideUpdate(c.installed, c.loaded), c.want, c.name);
});

function fakeExtension(folderManifest: () => Promise<Response>) {
  const calls = { reads: 0, reloads: 0 };
  Object.assign(globalThis, {
    fetch: async () => {
      calls.reads++;
      return folderManifest();
    },
    chrome: {
      runtime: {
        getURL: (path: string) => `chrome-extension://vault/${path}`,
        getManifest: () => ({
          version: "1.1.3",
          version_name: "1.1.3 (abc 09:00)",
        }),
        reload: () => {
          calls.reloads++;
        },
      },
    },
  });
  return calls;
}

const manifestFile = (manifest: object) => async () =>
  new Response(JSON.stringify(manifest));

test("installedVersion: version_name 이 없으면 version, 읽지 못하면 null", async () => {
  fakeExtension(
    manifestFile({ version: "1.1.4", version_name: "1.1.4 (def 09:05)" }),
  );
  assert.equal(await installedVersion(), "1.1.4 (def 09:05)");
  fakeExtension(manifestFile({ version: "1.1.4" }));
  assert.equal(await installedVersion(), "1.1.4");
  fakeExtension(manifestFile({}));
  assert.equal(await installedVersion(), null);
  fakeExtension(async () => new Response("", { status: 404 }));
  assert.equal(await installedVersion(), null);
  fakeExtension(async () => {
    throw new TypeError("Failed to fetch");
  });
  assert.equal(await installedVersion(), null);
});

test("checkForUpdate: 폴더의 버전이 로드된 버전과 다르면 스스로 다시 로드한다", async () => {
  const calls = fakeExtension(
    manifestFile({ version: "1.1.4", version_name: "1.1.4 (def 09:05)" }),
  );
  assert.equal(await checkForUpdate(), "reload");
  assert.equal(calls.reloads, 1);
});

test("checkForUpdate: throttleMs 간격 안에 다시 물으면 폴더를 읽지 않는다", async () => {
  const calls = fakeExtension(
    manifestFile({ version: "1.1.4", version_name: "1.1.4 (def 09:05)" }),
  );
  await checkForUpdate();
  assert.equal(
    await checkForUpdate({ throttleMs: milliseconds.of(10_000) }),
    "none",
  );
  assert.deepEqual(calls, { reads: 1, reloads: 1 });
});

interface Injection {
  target: { tabId: Tab; allFrames?: boolean };
  files: string[];
  world: string;
}

test("injectIntoOpenTabs: 이미 열린 탭마다 콘텐츠 스크립트를 매니페스트의 차례대로 그 세계와 프레임에 넣고, 넣지 못한 탭은 건너뛴다", async () => {
  const injected = new Array<Injection>();
  Object.assign(globalThis, {
    chrome: {
      runtime: {
        getManifest: () => ({
          content_scripts: [
            { js: ["content/inline.js"], matches: ["https://*/*"] },
            {
              js: ["content/page.js"],
              matches: ["https://*/*"],
              all_frames: true,
              world: "MAIN",
            },
          ],
        }),
      },
      tabs: { query: async () => [{ id: 1 }, {}, { id: 2 }, { id: 3 }] },
      scripting: {
        executeScript: async (injection: Injection) => {
          if (plain(injection.target.tabId) === 2)
            throw new Error("Cannot access contents of the page");
          injected.push(injection);
          return [];
        },
      },
    },
  });
  await injectIntoOpenTabs();
  assert.deepEqual(
    injected,
    [
      { files: ["content/inline.js"], allFrames: undefined, world: "ISOLATED" },
      { files: ["content/page.js"], allFrames: true, world: "MAIN" },
    ].flatMap(({ files, allFrames, world }) =>
      [1, 3].map((tabId) => ({ target: { tabId, allFrames }, files, world })),
    ),
  );
});
