import assert from "node:assert/strict";
import { test } from "node:test";

import { z } from "chrome-vault/src/schemas";
import {
  entryFillability,
  fillability,
  isALoginOfTheHost,
  normalizeSiteUrl,
  pageSupport,
  siteLabel,
} from "chrome-vault/src/site";
import { fixtureOfTheCommands } from "chrome-vault/test/fixtures-of-the-commands";

test("normalizeSiteUrl: 스킴이 없으면 https, 경로는 버리고 origin 만 남긴다", () => {
  assert.equal(normalizeSiteUrl("example.com"), "https://example.com");
  assert.equal(
    normalizeSiteUrl("https://mail.example.com/inbox?x=1"),
    "https://mail.example.com",
  );
  assert.equal(
    normalizeSiteUrl("http://localhost:3000/login"),
    "http://localhost:3000",
  );
  assert.equal(normalizeSiteUrl(""), null);
  assert.equal(normalizeSiteUrl("javascript:alert(1)"), null);
  assert.equal(normalizeSiteUrl("ftp://example.com"), null);
  assert.equal(normalizeSiteUrl("intranet"), null);
  assert.equal(normalizeSiteUrl("exa mple.com"), null);
});

test("siteLabel: https 는 호스트만, 그 밖은 스킴 포함", () => {
  assert.equal(siteLabel("https://example.com"), "example.com");
  assert.equal(siteLabel("http://localhost:3000"), "http://localhost:3000");
  assert.equal(siteLabel(""), "");
  assert.equal(siteLabel(undefined), "");
});

test("fillability: 같은 호스트와 하위 도메인만 ok", () => {
  assert.equal(
    fillability("https://example.com", "https://example.com/login"),
    "ok",
  );
  assert.equal(
    fillability("https://example.com", "https://accounts.example.com/"),
    "ok",
  );
  assert.equal(
    fillability("https://accounts.example.com", "https://example.com/"),
    "mismatch",
  );
});

test("fillability: 비슷하게 생긴 피싱 도메인은 mismatch", () => {
  assert.equal(
    fillability("https://example.com", "https://example.com.evil.io/"),
    "mismatch",
  );
  assert.equal(
    fillability("https://example.com", "https://evilexample.com/"),
    "mismatch",
  );
  assert.equal(
    fillability("https://example.com", "https://examp1e.com/"),
    "mismatch",
  );
});

test("fillability: 스킴·포트가 다르면 mismatch, http 는 insecure", () => {
  assert.equal(
    fillability("https://example.com", "http://example.com/"),
    "insecure",
  );
  assert.equal(
    fillability("https://localhost:3000", "http://localhost:3000/"),
    "mismatch",
  );
  assert.equal(
    fillability("http://localhost:3000", "http://localhost:4000/"),
    "mismatch",
  );
  assert.equal(
    fillability("http://localhost:3000", "http://localhost:3000/login"),
    "ok",
  );
  assert.equal(fillability("", "https://example.com/"), "mismatch");
  assert.equal(fillability(undefined, "https://example.com/"), "mismatch");
});

test("entryFillability: 키는 그 주소의 호스트에 있는 로그인 폼에도 채우지 않는다", () => {
  const page = "https://api.anthropic.com/login";
  const key = {
    id: "k",
    title: "measuring-1",
    url: "https://api.anthropic.com/v1/",
    password: "value",
    kind: "key",
    scheme: "x-api-key",
  } as const;
  assert.equal(entryFillability(key, page), "mismatch");
  assert.equal(
    entryFillability(
      { id: "l", url: "https://api.anthropic.com", password: "pw" },
      page,
    ),
    "ok",
  );
});

test("isALoginOfTheHost: 스킴과 포트가 달라도 같은 호스트와 그 위의 호스트의 로그인만 맞고, 키와 주소 없는 로그인은 아니다", () => {
  const page = "https://mail.example.com:8443/login";
  const login = { id: "l", url: "http://example.com", password: "pw" };
  const isOfTheHost = {
    "http://example.com": true,
    "https://mail.example.com": true,
    "https://login.example.com": false,
    "https://a.mail.example.com": false,
    "https://ample.com": false,
    "": false,
  };
  for (const [url, is] of Object.entries(isOfTheHost))
    assert.equal(isALoginOfTheHost({ ...login, url }, page), is, url);
  assert.equal(
    isALoginOfTheHost({ ...login, kind: "key", scheme: "bearer" }, page),
    false,
  );
});

test("fillability: 명령과 함께 쓰는 주소의 표에서 맞는 짝만 ok", () => {
  const pairs = z.array(z.tuple([z.string(), z.string()]));
  const { fit, doNotFit } = z
    .object({ fit: pairs, doNotFit: pairs })
    .parse(
      JSON.parse(fixtureOfTheCommands("addresses-of-logins-and-pages.json")),
    );
  const fits = ([address, page]: z.infer<typeof pairs>[number]) =>
    fillability(address, page) === "ok";

  assert.deepEqual(
    fit.filter((pair) => !fits(pair)),
    [],
  );
  assert.deepEqual(
    doNotFit.filter((pair) => fits(pair)),
    [],
  );
});

test("pageSupport: 확장·브라우저 내부 페이지는 unsupported", () => {
  assert.equal(pageSupport("chrome://settings"), "unsupported");
  assert.equal(pageSupport("chrome-extension://abc/popup.html"), "unsupported");
  assert.equal(pageSupport("file:///tmp/x.html"), "unsupported");
  assert.equal(pageSupport(undefined), "unsupported");
  assert.equal(pageSupport("https://example.com"), "ok");
});

test("pageSupport: localhost 가 아닌 http 페이지는 insecure", () => {
  assert.equal(pageSupport("http://example.com/login"), "insecure");
  assert.equal(pageSupport("http://localhost:3000/login"), "ok");
  assert.equal(pageSupport("http://127.0.0.1/"), "ok");
});
