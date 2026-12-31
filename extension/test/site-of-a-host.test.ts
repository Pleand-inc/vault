import assert from "node:assert/strict";
import { test } from "node:test";

import {
  publicSuffixesIn,
  siteOfAHost,
} from "chrome-vault/src/public-suffixes";

const suffixes = publicSuffixesIn(
  [
    "// ===BEGIN ICANN DOMAINS===",
    "kr",
    "co.kr",
    "*.ck",
    "!www.ck",
    "// ===END ICANN DOMAINS===",
    "// ===BEGIN PRIVATE DOMAINS===",
    "github.io",
    "// ===END PRIVATE DOMAINS===",
  ].join("\n"),
);

test("the site of a host is the name below its longest public suffix, and the host itself where it has none", () => {
  const sites = {
    "login.example.co.kr": "example.co.kr",
    "a.b.example.co.kr": "example.co.kr",
    "example.co.kr": "example.co.kr",
    "example.kr": "example.kr",
    "co.kr": "co.kr",
    "one.github.io": "one.github.io",
    "a.shop.co.ck": "shop.co.ck",
    "a.www.ck": "www.ck",
    localhost: "localhost",
    "192.168.0.1": "192.168.0.1",
    "login.example.test": "login.example.test",
  };
  for (const [host, site] of Object.entries(sites))
    assert.equal(siteOfAHost(host, suffixes), site, host);
});
