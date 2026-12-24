import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { z } from "chrome-vault/src/schemas";
import { extensionFolder } from "chrome-vault/test/copied-extension";

const manifest = z
  .looseObject({
    permissions: z.array(z.string()),
    host_permissions: z.array(z.string()),
    content_scripts: z.array(
      z.looseObject({
        js: z.array(z.string()),
        matches: z.array(z.string()),
      }),
    ),
    web_accessible_resources: z.array(z.unknown()),
  })
  .parse(
    JSON.parse(
      readFileSync(path.join(extensionFolder, "manifest.json"), "utf8"),
    ),
  );

test("the manifest asks for the permissions and the hosts from before the passkeys of services, and for none on demand", () => {
  assert.deepEqual(manifest.permissions, [
    "storage",
    "activeTab",
    "scripting",
    "alarms",
    "idle",
    "nativeMessaging",
  ]);
  assert.deepEqual(manifest.host_permissions, [
    "https://*/*",
    "http://localhost/*",
    "http://127.0.0.1/*",
  ]);
  assert.deepEqual(
    Object.keys(manifest).filter((name) => name.startsWith("optional")),
    [],
  );
});

test("the scripts for the calls run at hosts of the manifest alone, and a page may load the document of the question alone, at an address of the session", () => {
  const ofTheCalls = manifest.content_scripts.filter(({ js }) =>
    js.some((script) => script.includes("passkey")),
  );

  assert.equal(ofTheCalls.length, 2);
  for (const { matches } of ofTheCalls)
    assert.deepEqual(
      matches.filter((host) => !manifest.host_permissions.includes(host)),
      [],
    );
  assert.deepEqual(manifest.web_accessible_resources, [
    {
      resources: ["popup/passkey-question.html"],
      matches: ["https://*/*", "http://localhost/*"],
      use_dynamic_url: true,
    },
  ]);
});
