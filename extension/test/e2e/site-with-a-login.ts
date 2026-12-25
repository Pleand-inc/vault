import assert from "node:assert/strict";
import http from "node:http";

const countsWhatItGets = `<script>
window.typed = [];
window.shownFromTheCache = 0;
for (const kind of ["input", "change"])
  addEventListener(kind, (event) => window.typed.push(kind + " " + event.target.id), true);
addEventListener("pageshow", ({ persisted }) => { if (persisted) window.shownFromTheCache += 1; });
</script>` as const;

const nameField =
  '<input id="user" name="user" type="text" autocomplete="username">';
const passwordField = '<input id="password" name="password" type="password">';

const formTo = (address: string, fields: string) =>
  `<form method="post" action="${address}" style="margin:40px 16px;display:grid;gap:12px;justify-items:start">${fields}<button id="next">다음</button></form>` as const;

const pages = new Map([
  ["/login", formTo("/orders", nameField + passwordField)],
  ["/member/login", formTo("/orders", nameField + passwordField)],
  ["/name", formTo("/password", nameField)],
  ["/password", formTo("/orders", passwordField)],
  ["/orders", "<p>주문</p>"],
]);

const documentWith = (body: string) =>
  `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>시험 쇼핑몰</title><link rel="icon" href="data:,">${countsWhatItGets}${body}</html>` as const;

export class SiteWithALogin {
  origin = "";
  private readonly server = http.createServer((request, response) => {
    const { pathname } = new URL(request.url ?? "", "http://localhost");
    const body = pages.get(pathname);
    response
      .writeHead(body === undefined ? 404 : 200, {
        "content-type": "text/html; charset=utf-8",
      })
      .end(documentWith(body ?? ""));
  });

  async listen() {
    await new Promise<void>((resolve) => {
      this.server.listen(0, "127.0.0.1", resolve);
    });
    const address = this.server.address();
    assert.ok(address !== null && typeof address === "object");
    this.origin = `http://localhost:${address.port}` as const;
  }

  close() {
    this.server.closeAllConnections();
    this.server.close();
  }
}
