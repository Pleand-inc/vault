import assert from "node:assert/strict";

import { z } from "chrome-vault/src/schemas";

export const addressOfTheInterface = "http://localhost:47319";

export const accountOfTheKeys = "acct-1";
export const anotherAccount = "acct-2";

type LineOfAQuestion =
  | "GET /about"
  | "GET /keys"
  | "POST /keys"
  | "DELETE /keys";

export interface AskedOfTheIssuer {
  line: LineOfAQuestion;
  value: string;
  of: string | null;
  request: Request;
}

interface KeyAtTheTestIssuer {
  value: string;
  id: string;
  name: string;
  account: string;
}

type ActAtAQuestion = (
  asked: AskedOfTheIssuer,
) => Promise<Response | undefined>;

const namedKey = z.object({ name: z.string() });

export const statusAlone = (status: ResponseInit["status"]) => async () =>
  new Response(null, { status });

function lineOf({ method, url }: Request) {
  const { pathname } = new URL(url);
  if (method === "GET" && pathname === "/about") return "GET /about";
  if (method === "GET" && pathname === "/keys") return "GET /keys";
  if (method === "POST" && pathname === "/keys") return "POST /keys";
  if (method === "DELETE" && pathname.startsWith("/keys/"))
    return "DELETE /keys";
  throw new assert.AssertionError({
    message: `the issuer has no ${method} ${pathname}` satisfies string,
  });
}

async function askedIn(request: Request) {
  const line = lineOf(request);
  const { pathname, searchParams } = new URL(request.url);
  const [, value] =
    /^Bearer (.+)$/u.exec(request.headers.get("authorization") ?? "") ?? [];
  assert.ok(value, "a question to the issuer holds no value");
  const ofLine = {
    "GET /about": () => null,
    "GET /keys": () => searchParams.get("name"),
    "POST /keys": async () => namedKey.parse(await request.clone().json()).name,
    "DELETE /keys": () => decodeURIComponent(pathname.slice("/keys/".length)),
  } satisfies Record<
    LineOfAQuestion,
    () => string | null | Promise<string | null>
  >;
  return {
    line,
    value,
    of: await ofLine[line](),
    request,
  } satisfies AskedOfTheIssuer;
}

export class TestIssuer {
  readonly asked = new Array<AskedOfTheIssuer>();
  readonly keys = new Array<KeyAtTheTestIssuer>();
  tellsTheIdentifier = false;
  private readonly acts = new Map<string, ActAtAQuestion>();
  private made = 0;

  constructor(...values: string[]) {
    for (const value of values) this.takes(value);
  }

  takes(value: string, account = accountOfTheKeys) {
    this.keys.push({
      value,
      id: `id-of-${value}` as const,
      name: "",
      account,
    });
  }

  refuses(value: string) {
    this.keys.splice(
      0,
      Infinity,
      ...this.keys.filter((key) => key.value !== value),
    );
  }

  doesItTake(value: string) {
    return this.keys.some((key) => key.value === value);
  }

  at(
    line: LineOfAQuestion,
    act: ActAtAQuestion | null,
    value: string | null = null,
  ) {
    const name = `${line} ${value ?? ""}` as const;
    if (act === null) this.acts.delete(name);
    else this.acts.set(name, act);
  }

  linesOf(line: LineOfAQuestion) {
    return this.asked.filter((each) => each.line === line);
  }

  names() {
    return this.linesOf("POST /keys").map(({ of }) => of);
  }

  readonly fetch = async (...sent: Parameters<typeof fetch>) => {
    const request = new Request(...sent);
    const asked = await askedIn(request);
    this.asked.push(asked);
    const act =
      this.acts.get(`${asked.line} ${asked.value}`) ??
      this.acts.get(`${asked.line} `);
    const response = (await act?.(asked)) ?? this.answerTo(asked);
    if (response.status >= 300 && response.status < 400)
      throw new TypeError("a redirect is an error of this request");
    return response;
  };

  answerTo({ line, value, of }: AskedOfTheIssuer) {
    const key = this.keys.find((each) => each.value === value);
    if (key === undefined) return new Response(null, { status: 401 });
    if (line === "GET /about")
      return Response.json({
        account: key.account,
        ...(this.tellsTheIdentifier && { id: key.id }),
      });
    const ofTheAccount = this.keys.filter(
      ({ account }) => account === key.account,
    );
    if (line === "GET /keys")
      return Response.json({
        keys: ofTheAccount.map(({ id, name }) => ({ id, name })),
      });
    if (line === "POST /keys") return this.makes(of ?? "", key.account);
    const ended = ofTheAccount.find(({ id }) => id === of);
    if (ended === undefined) return new Response(null, { status: 404 });
    this.refuses(ended.value);
    return new Response(null, { status: 204 });
  }

  private makes(name: string, account: string) {
    this.made += 1;
    const value = `new-key-${this.made}` as const;
    const id = `id-of-${value}` as const;
    this.keys.push({ value, id, name, account });
    return Response.json({ id, value }, { status: 201 });
  }
}
