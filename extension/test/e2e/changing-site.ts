import assert from "node:assert/strict";
import http from "node:http";

import { z } from "chrome-vault/src/schemas";

const port = 47_318;
export const siteOfTheTests = `http://localhost:${port}` as const;
export const otherHostOfTheTests = `http://127.0.0.1:${port}` as const;

const whatAPageTells = z.object({
  host: z.string(),
  path: z.string(),
  kind: z.enum(["value", "event", "click"]),
  of: z.string(),
  value: z.string(),
});

const tellsWhatItGets = `<script>
const told = new Map();
const tell = (kind, of, value) => navigator.sendBeacon("${otherHostOfTheTests}/told", JSON.stringify({ host: location.host, path: location.pathname, kind, of, value }));
setInterval(() => {
  const framed = [...document.querySelectorAll("iframe")].map((frame) => frame.contentDocument);
  const inputs = [document, ...framed].flatMap((each) => [...(each?.querySelectorAll("input") ?? [])]);
  for (const [at, input] of inputs.entries())
    if (input.value !== (told.get(at) ?? "")) {
      told.set(at, input.value);
      tell("value", input.id, input.value);
    }
}, 20);
for (const kind of ["input", "change"])
  addEventListener(kind, (event) => tell("event", kind + " " + event.target.id, ""), true);
addEventListener("click", (event) => tell("click", event.target.id, ""), true);
</script>` as const;

const pageOf = (body: string) =>
  `<!doctype html><html lang="ko"><meta charset="utf-8"><title>시험 사이트</title>${tellsWhatItGets}${body}</html>` as const;

export const passwordField =
  '<input id="new-password" name="new" type="password">';
const repeatedField =
  '<input id="repeated-password" name="repeated" type="password">';
export const changeButton = '<button id="change">바꾸기</button>';

export const signInForm = (button = '<button id="sign-in">로그인</button>') =>
  `<form method="post" action="/sign-in"><input id="user" name="user" type="email"><input id="password" name="password" type="password">${button}</form>` as const;

interface PartsOfThePasswordPage {
  field?: string;
  repeated?: string;
  button?: string;
  more?: string;
}

export const passwordForm = ({
  field = passwordField,
  repeated = repeatedField,
  button = changeButton,
  more = "",
}: PartsOfThePasswordPage = {}) =>
  `<p>새 비밀번호를 정해 주세요</p><form method="post" action="/password">${field}${repeated}${button}</form>${more}` as const;

const scriptOf = (text: string) => `<script>${text}</script>` as const;

const afterBothFields = (text: string) =>
  scriptOf(
    `const wait = setInterval(() => {
    if (document.querySelector("#repeated-password").value === "") return;
    clearInterval(wait);
    ${text}
  }, 20);` as const,
  );

const disabledButton = '<button id="change" disabled>바꾸기</button>';
const cutsTheFields =
  'for (const input of document.querySelectorAll("input")) input.value = input.value.slice(0, 16);';

export const inAFrame = (body: string) =>
  `<iframe srcdoc='${body}' width="300" height="100"></iframe>` as const;

export const signInThatOpens = {
  "a tab":
    signInForm(
      `<button id="sign-in" onclick="document.querySelector('#beside').click()">로그인</button>`,
    ) + '<a id="beside" target="_blank" href="/beside">옆</a>',
  "a window": signInForm(
    `<button id="sign-in" onclick="window.open('/beside', '', 'width=300,height=300')">로그인</button>`,
  ),
};

export const pageThatGoesHome =
  passwordForm() +
  scriptOf(
    `setTimeout(() => location.assign("${siteOfTheTests}/home"), 2000);` as const,
  );

export const passwordPageThatIsLate = {
  "a field that comes":
    passwordForm({ field: "" }) +
    scriptOf(
      `setTimeout(() => document.querySelector("form").insertAdjacentHTML("afterbegin", '${passwordField}'), 3000);` as const,
    ),
  "a field that is enabled":
    passwordForm({
      field: '<input id="new-password" name="new" type="password" disabled>',
    }) +
    scriptOf(
      'setTimeout(() => { document.querySelector("#new-password").disabled = false; }, 3000);',
    ),
  "a button that is enabled":
    passwordForm({ button: disabledButton }) +
    afterBothFields(
      'setTimeout(() => { document.querySelector("#change").disabled = false; }, 1000);',
    ),
};

export const passwordPageWhoseEndGoesAway = (end: string) =>
  passwordForm({ more: `<p id="early">${end}</p>` as const }) +
  afterBothFields(
    'setTimeout(() => document.querySelector("#early").remove(), 3000);',
  );

export const passwordPageThatCutsAtOnce =
  passwordForm() +
  scriptOf(`addEventListener("input", () => { ${cutsTheFields} });` as const);

export const passwordPageThatCutsLater =
  passwordForm({ button: disabledButton }) +
  afterBothFields(`setTimeout(() => { ${cutsTheFields} }, 1000);` as const);

interface AnswerOfTheSite {
  body?: string;
  to?: string;
}

interface AskedOfTheSite {
  method: string;
  host: string;
  path: string;
  body: string;
}

async function textOf(request: http.IncomingMessage) {
  request.setEncoding("utf8");
  const parts = new Array<string>();
  for await (const part of request) parts.push(String(part));
  return parts.join("");
}

export class ChangingSite {
  readonly passwords = new Map<string, string>();
  readonly answers = new Map<string, AnswerOfTheSite>();
  readonly asked = new Array<AskedOfTheSite>();
  readonly told = new Array<z.infer<typeof whatAPageTells>>();
  readonly newPasswords = new Array<string>();
  readonly lateAnswers = new Map<string, Promise<unknown>>();
  private readonly waitingAnswers = new Array<() => void>();
  private readonly server = http.createServer((request, response) => {
    this.answer(request).then(
      ({ body = "", to }) =>
        response
          .writeHead(to === undefined ? 200 : 303, {
            "content-type": "text/html; charset=utf-8",
            "access-control-allow-origin": "*",
            connection: "close",
            ...(to !== undefined && { location: to }),
          })
          .end(pageOf(body)),
      () => response.writeHead(500).end(),
    );
  });

  async listen() {
    await new Promise<void>((resolve, reject) => {
      this.server.once("error", reject);
      this.server.listen(port, "127.0.0.1", resolve);
    });
  }

  close() {
    this.server.closeAllConnections();
    this.server.close();
  }

  begin() {
    this.passwords.clear();
    this.passwords.set("alice@example.com", "old-secret-1");
    this.passwords.set("bob@example.com", "old-secret-1");
    this.answers.clear();
    this.asked.length = 0;
    this.told.length = 0;
    this.newPasswords.length = 0;
    this.lateAnswers.clear();
  }

  holdBack(line: string) {
    this.lateAnswers.set(
      line,
      new Promise<void>((resolve) => {
        this.waitingAnswers.push(resolve);
      }),
    );
  }

  letTheAnswersCome() {
    for (const comes of this.waitingAnswers.splice(0)) comes();
  }

  hasAsked(line: string) {
    return this.asked.some(({ method, path }) => `${method} ${path}` === line);
  }

  valuesAt(host: string) {
    return this.told
      .filter((each) => each.host === host && each.value !== "")
      .map(({ value }) => value);
  }

  hasClicked(id: string) {
    return this.told.some(({ kind, of }) => kind === "click" && of === id);
  }

  givenPassword() {
    const given = this.newPasswords.at(-1);
    assert.ok(given, "the site got no new password");
    return given;
  }

  private async answer(request: http.IncomingMessage) {
    const { method = "", url = "/", headers } = request;
    const body = await textOf(request);
    const { pathname: path } = new URL(url, siteOfTheTests);
    if (path === "/told") {
      this.told.push(whatAPageTells.parse(JSON.parse(body)));
      return {} satisfies AnswerOfTheSite;
    }
    if (path === "/favicon.ico") return {} satisfies AnswerOfTheSite;
    this.asked.push({ method, host: headers.host ?? "", path, body });
    const line = `${method} ${path}` as const;
    await this.lateAnswers.get(line);
    const form = new URLSearchParams(body);
    const usual = this.usualAnswerTo(line, form);
    return this.answers.get(line) ?? usual;
  }

  private usualAnswerTo(line: string, form: URLSearchParams) {
    if (line === "GET /sign-in")
      return { body: signInForm() } satisfies AnswerOfTheSite;
    if (line === "GET /password")
      return { body: passwordForm() } satisfies AnswerOfTheSite;
    if (line === "GET /home")
      return {
        body: '<p id="signed-in">로그인했어요</p>',
      } satisfies AnswerOfTheSite;
    if (line === "POST /sign-in")
      return this.passwords.get(form.get("user") ?? "") === form.get("password")
        ? ({ to: "/home" } satisfies AnswerOfTheSite)
        : ({ body: "<p>비밀번호가 달라요</p>" } satisfies AnswerOfTheSite);
    if (line === "POST /password") {
      this.newPasswords.push(form.get("new") ?? "");
      return {
        body: '<p id="changed">비밀번호를 바꿨어요</p>',
      } satisfies AnswerOfTheSite;
    }
    return { body: "<p>다른 페이지</p>" } satisfies AnswerOfTheSite;
  }
}
