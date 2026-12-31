import type { ChangingBrowser } from "chrome-vault/test/e2e/changing-browser";
import type { HTTPRequest } from "puppeteer-core";

export const siteOfTheLogin = "https://login.example.co.kr";
export const besideTheSite = "https://www.example.co.kr";
export const anotherSite = "https://other.co.kr";

const documentWith = (body: string) =>
  `<!doctype html><html lang="ko"><meta charset="utf-8"><title>시험 사이트</title><link rel="icon" href="data:,"><style>body{display:grid;gap:12px;justify-items:start}</style>${body}</html>` as const;

export class SitesOfATab {
  private readonly bodies = new Map([
    ["/home", '<p>주문</p><input id="search" type="search">'],
  ]);
  private readonly chromium: ChangingBrowser;

  constructor(chromium: ChangingBrowser) {
    this.chromium = chromium;
  }

  give(path: string, body: string) {
    this.bodies.set(path, body);
  }

  private async answer(request: HTTPRequest) {
    const { pathname } = new URL(request.url());
    const body = this.bodies.get(pathname);
    await request.respond({
      status: body === undefined ? 404 : 200,
      contentType: "text/html; charset=utf-8",
      body: documentWith(body ?? ""),
    });
  }

  async tab() {
    const page = this.chromium.watch(await this.chromium.browser.newPage());
    await page.setRequestInterception(true);
    page.on("request", (request) => void this.answer(request));
    return page;
  }

  async tabAt(address: string) {
    const page = await this.tab();
    await page.goto(address);
    return page;
  }
}
