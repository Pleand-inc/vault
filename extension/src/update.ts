import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";
import type { Milliseconds } from "code-checks/values/time";

export type UpdateDecision = "none" | "reload";

const textOf = (value: unknown) =>
  typeof value === "string" ? value : undefined;

function versionLabel(manifest: unknown) {
  if (typeof manifest !== "object" || manifest === null) return null;
  const versionName =
    "version_name" in manifest ? textOf(manifest.version_name) : undefined;
  const version = "version" in manifest ? textOf(manifest.version) : undefined;
  return versionName ?? version ?? null;
}

export function decideUpdate(installed: string | null, loaded: string | null) {
  return installed && loaded && installed !== loaded ? "reload" : "none";
}

export async function installedVersion() {
  try {
    const res = await fetch(chrome.runtime.getURL("manifest.json"), {
      cache: "no-store",
    });
    return res.ok ? versionLabel(await res.json()) : null;
  } catch {
    return null;
  }
}

let lastCheck = 0;
let runsWithoutAReload = 0;

export async function withoutAReload<Got>(run: () => Promise<Got>) {
  runsWithoutAReload += 1;
  try {
    return await run();
  } finally {
    runsWithoutAReload -= 1;
    lastCheck = 0;
  }
}

export async function checkForUpdate({
  throttleMs = milliseconds.of(0),
}: { throttleMs?: Milliseconds } = {}) {
  if (runsWithoutAReload > 0) return "none" satisfies UpdateDecision;
  const throttle = plain(throttleMs);
  if (throttle > 0 && Date.now() - lastCheck < throttle)
    return "none" satisfies UpdateDecision;
  lastCheck = Date.now();
  const decision = decideUpdate(
    await installedVersion(),
    versionLabel(chrome.runtime.getManifest()),
  );
  if (decision === "reload" && runsWithoutAReload === 0) {
    chrome.runtime.reload();
    return "reload" satisfies UpdateDecision;
  }
  return "none" satisfies UpdateDecision;
}

type ScriptOfTheManifest = NonNullable<
  chrome.runtime.Manifest["content_scripts"]
>[number];

const worldOf = (script: ScriptOfTheManifest) =>
  Reflect.get(script, "world") === "MAIN" ? "MAIN" : "ISOLATED";

async function injectIntoItsTabs(script: ScriptOfTheManifest) {
  const { js: files, matches, all_frames: allFrames } = script;
  if (!files || !matches) return;
  const tabs = await chrome.tabs.query({ url: matches });
  const tabIds = tabs.flatMap((tab) => (tab.id === undefined ? [] : [tab.id]));
  await Promise.all(
    tabIds.map((tabId) =>
      chrome.scripting
        .executeScript({
          target: { tabId, allFrames },
          files,
          world: worldOf(script),
        })
        .catch(() => undefined),
    ),
  );
}

export async function injectIntoOpenTabs() {
  for (const script of chrome.runtime.getManifest().content_scripts ?? [])
    await injectIntoItsTabs(script);
}
