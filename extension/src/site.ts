import { isKey } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export type PageSupport = "ok" | "insecure" | "unsupported";
export type Fillability = PageSupport | "mismatch";

export function normalizeSiteUrl(input: unknown) {
  const raw = typeof input === "string" ? input.trim() : "";
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(
      /^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`,
    );
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (!url.hostname.includes(".") && !LOCAL_HOSTS.has(url.hostname))
    return null;
  return url.origin;
}

export function siteLabel(siteUrl: string | undefined) {
  if (!siteUrl) return "";
  try {
    const u = new URL(siteUrl);
    return u.protocol === "https:"
      ? u.host
      : (`${u.protocol}//${u.host}` as const);
  } catch {
    return "";
  }
}

export function pageSupport(pageUrl: string | undefined) {
  let page: URL;
  try {
    page = new URL(pageUrl ?? "");
  } catch {
    return "unsupported" satisfies PageSupport;
  }
  if (page.protocol !== "https:" && page.protocol !== "http:")
    return "unsupported" satisfies PageSupport;
  if (page.protocol === "http:" && !LOCAL_HOSTS.has(page.hostname))
    return "insecure" satisfies PageSupport;
  return "ok" satisfies PageSupport;
}

const isAtOrBelow = (page: URL, entry: URL) =>
  page.hostname === entry.hostname ||
  page.hostname.endsWith(`.${entry.hostname}`);

export function fillability(
  entryUrl: string | undefined,
  pageUrl: string | undefined,
) {
  const support = pageSupport(pageUrl);
  if (support !== "ok") return support;
  const page = new URL(pageUrl ?? "");

  let entry: URL;
  try {
    entry = new URL(entryUrl ?? "");
  } catch {
    return "mismatch" satisfies Fillability;
  }
  if (entry.protocol !== page.protocol) return "mismatch" satisfies Fillability;
  if (entry.port !== page.port) return "mismatch" satisfies Fillability;
  return isAtOrBelow(page, entry) ? "ok" : "mismatch";
}

export function entryFillability(entry: Entry, pageUrl: string | undefined) {
  if (isKey(entry)) return "mismatch" satisfies Fillability;
  return fillability(entry.url, pageUrl);
}

export function isALoginOfTheHost(entry: Entry, pageUrl: string) {
  const { url = "" } = entry;
  return (
    !isKey(entry) &&
    URL.canParse(url) &&
    URL.canParse(pageUrl) &&
    isAtOrBelow(new URL(pageUrl), new URL(url))
  );
}
