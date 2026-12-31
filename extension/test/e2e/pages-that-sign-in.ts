import {
  anotherSite,
  siteOfTheLogin,
} from "chrome-vault/test/e2e/sites-of-a-tab";
import type { Page } from "puppeteer-core";

interface SignIn {
  body: string;
  act: (page: Page) => Promise<unknown>;
  asks: string | null;
}

export const passwordTyped = "Zq~7p~Lw~2x~";
export const site = "login.example.co.kr";
export const nameField = '<input id="user" type="text">';
export const passwordField = '<input id="password" type="password">';
const button = '<button id="send">로그인</button>';
const goesHome = "location.assign('/home')";
const loginOf = (username: string) => `${username} · ${site}` as const;

export const formWith = (...parts: string[]) =>
  `<form id="form" method="post" action="/home">${parts.join("")}</form>` as const;

export const formOfALogin = formWith(nameField, passwordField, button);

const layerWith = (part: string) =>
  `<div id="layer">${formWith(nameField, passwordField, part)}</div>` as const;

export async function typeTheLogin(page: Page, username = "kim") {
  await page.type("#user", username);
  await page.type("#password", passwordTyped);
}

export async function typeAndPress(page: Page) {
  await typeTheLogin(page);
  await page.click("#send");
}

const typeAndPressEnterIn = (field: string) => async (page: Page) => {
  await typeTheLogin(page);
  await page.focus(field);
  await page.keyboard.press("Enter");
};

const withoutAForm = (part: string) =>
  ({
    body: nameField + passwordField + part,
    act: typeAndPress,
    asks: loginOf("kim"),
  }) satisfies SignIn;

const throughALink = (attributes: string) =>
  withoutAForm(`<a id="send" ${attributes}>로그인</a>`);

const typedAnd = (act: (page: Page) => Promise<unknown>) =>
  ({
    body: formOfALogin,
    act: async (page) => {
      await typeTheLogin(page);
      await act(page);
    },
    asks: null,
  }) satisfies SignIn;

const inTheFrameAt = (address: string) =>
  ({
    body: `<iframe src="${address}" width="600" height="200"></iframe>` as const,
    act: async (page) => {
      const frame = await page.waitForFrame((each) =>
        each.url().endsWith("/form"),
      );
      await frame.type("#user", "kim");
      await frame.type("#password", passwordTyped);
      await frame.click("#send");
    },
    asks: null,
  }) satisfies SignIn;

const withACodeIn = (attributes: string, code: string) =>
  ({
    body: formWith(
      nameField,
      `<input id="password" type="password" ${attributes}>`,
      button,
    ),
    act: async (page) => {
      await page.type("#user", "kim");
      await page.type("#password", code);
      await page.click("#send");
    },
    asks: null,
  }) satisfies SignIn;

export const waysToSignIn = {
  "a button of a form": {
    body: formOfALogin,
    act: typeAndPress,
    asks: loginOf("kim"),
  },
  "Enter in the user name": {
    body: formOfALogin,
    act: typeAndPressEnterIn("#user"),
    asks: loginOf("kim"),
  },
  "Enter in the password": {
    body: formOfALogin,
    act: typeAndPressEnterIn("#password"),
    asks: loginOf("kim"),
  },
  "a button without a form": withoutAForm(
    `<button id="send" onclick="${goesHome}">로그인</button>`,
  ),
  "a role without a form": withoutAForm(
    `<div id="send" role="button" onclick="${goesHome}">로그인</div>`,
  ),
  "a submit that a plain element makes": {
    body: formWith(
      nameField,
      passwordField,
      '<div id="send" onclick="form.requestSubmit()">로그인</div>',
    ),
    act: typeAndPress,
    asks: loginOf("kim"),
  },
  "a link to #": throughALink(`href="#" onclick="${goesHome}"`),
  "a link to #next": throughALink(`href="#next" onclick="${goesHome}"`),
  "a link that runs a script": throughALink(
    `href="javascript:void(0)" onclick="${goesHome}"`,
  ),
  "a link without an address": throughALink(`onclick="${goesHome}"`),
  "a link to another page": {
    ...throughALink('href="/home"'),
    asks: null,
  },
} satisfies Record<string, SignIn>;

const takesTheLayerAway = "document.querySelector('#layer').remove()";

export const pressesThatHandNothing = {
  "a way out by its text": {
    body: layerWith(
      `<button id="send" type="button" onclick="${takesTheLayerAway}">취소</button>`,
    ),
    act: typeAndPress,
    asks: null,
  },
  "a way out by its label": {
    body: layerWith(
      `<button id="send" type="button" aria-label="닫기" onclick="${takesTheLayerAway}">x</button>`,
    ),
    act: typeAndPress,
    asks: null,
  },
  "another form": {
    body:
      formWith(nameField, passwordField) +
      '<form action="/home"><input type="search"><button id="send">찾기</button></form>',
    act: typeAndPress,
    asks: null,
  },
  "a field out of sight": {
    body: formWith(
      nameField,
      `<input type="password" value="${passwordTyped}" style="display:none">`,
      button,
    ),
    act: async (page) => {
      await page.type("#user", "kim");
      await page.click("#send");
    },
    asks: null,
  },
  "a click of a script": typedAnd((page) =>
    page.$eval("#send", (pressed) => {
      if (pressed instanceof HTMLElement) pressed.click();
    }),
  ),
  "a submit of a script": typedAnd((page) =>
    page.$eval("#form", (form) => {
      form.dispatchEvent(new Event("submit", { bubbles: true }));
      location.assign("/home");
    }),
  ),
  "an Enter of a script": typedAnd((page) =>
    page.$eval("#password", (field) => {
      field.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
      );
      location.assign("/home");
    }),
  ),
  "a frame of the same origin": inTheFrameAt("/form"),
  "a frame of another origin": inTheFrameAt(`${anotherSite}/form`),
  "a code of one time": withACodeIn('autocomplete="one-time-code"', "123456"),
  "a code of a card": withACodeIn('autocomplete="cc-csc"', "1234"),
  "seven digits": withACodeIn('maxlength="7"', "1234567"),
} satisfies Record<string, SignIn>;

const signInWith = (typed: Record<string, string>) => async (page: Page) => {
  for (const [field, value] of Object.entries(typed))
    await page.type(field, value);
  await page.type("#password", passwordTyped);
  await page.click("#send");
};

const mailField = '<input id="mail" type="email">';

export const wherePasswordsAndNamesStand = {
  "a password that the page shows": {
    body: formWith(
      nameField,
      passwordField,
      `<button id="show" type="button" onclick="password.type = 'text'">보기</button>`,
      button,
    ),
    act: async (page) => {
      await typeTheLogin(page);
      await page.click("#show");
      await page.click("#send");
    },
    asks: loginOf("kim"),
  },
  "a name, a mail address and a password": {
    body: formWith(nameField, mailField, passwordField, button),
    act: signInWith({ "#user": "Kim Minji", "#mail": "kim@example.com" }),
    asks: loginOf("kim@example.com"),
  },
  "a marked field and a code of a company": {
    body: formWith(
      '<input id="user" type="text" autocomplete="username">',
      '<input id="company" type="text">',
      passwordField,
      button,
    ),
    act: signInWith({ "#user": "kim", "#company": "c-100" }),
    asks: loginOf("kim"),
  },
  "a mail address and an empty field": {
    body: formWith(mailField, nameField, passwordField, button),
    act: signInWith({ "#mail": "kim@example.com" }),
    asks: loginOf("kim@example.com"),
  },
  "a mail address without a form": {
    body: `${mailField}${passwordField}<button id="send" onclick="${goesHome}">로그인</button>` as const,
    act: signInWith({ "#mail": "kim@example.com" }),
    asks: loginOf("kim@example.com"),
  },
  "a marked field that is not in sight": {
    body: formWith(
      '<input type="text" autocomplete="username" value="kim" style="display:none">',
      passwordField,
      button,
    ),
    act: signInWith({}),
    asks: loginOf("kim"),
  },
  "a step before": {
    body: `<div id="step"><input id="user" type="text" autocomplete="username"><button id="next" onclick="step.innerHTML = second.innerHTML">다음</button></div><template id="second">${formWith(passwordField, button)}</template>` as const,
    act: async (page) => {
      await page.type("#user", "kim");
      await page.click("#next");
      await signInWith({})(page);
    },
    asks: loginOf("kim"),
  },
  "a password alone": {
    body: formWith(passwordField, button),
    act: signInWith({}),
    asks: site,
  },
} satisfies Record<string, SignIn>;

const goHomeByItself = (page: Page) => page.goto(`${siteOfTheLogin}/home`);

const staysAnd = (runs: string) =>
  formWith(
    nameField,
    passwordField,
    `<button id="send" type="button" onclick="${runs}">로그인</button>`,
  );

export const pagesThatAskAgain = {
  "a new page": {
    body: `<form method="post" action="/refused">${nameField}${passwordField}${button}</form>` as const,
    act: async (page) => {
      await typeTheLogin(page);
      await Promise.all([
        page.waitForNavigation({ waitUntil: "networkidle0" }),
        page.click("#send"),
      ]);
      await goHomeByItself(page);
    },
    asks: null,
  },
  "the same page, and a value in the password": {
    body: staysAnd(""),
    act: async (page) => {
      await typeAndPress(page);
      await page.type("#password", "x");
      await goHomeByItself(page);
    },
    asks: null,
  },
  "the same page, and a value in the user name": {
    body: staysAnd(""),
    act: async (page) => {
      await typeAndPress(page);
      await page.focus("#user");
      await page.keyboard.press("Backspace");
      await goHomeByItself(page);
    },
    asks: null,
  },
  "a link for a forgotten password": {
    body: `${staysAnd("")}<a id="forgotten" href="/home">비밀번호 찾기</a>` as const,
    act: async (page) => {
      await typeAndPress(page);
      await page.click("#forgotten");
    },
    asks: null,
  },
  "a layer that is closed": {
    body: `<div id="layer">${staysAnd("")}<button id="close" onclick="layer.remove()">닫기</button></div>` as const,
    act: async (page) => {
      await typeAndPress(page);
      await page.click("#close");
    },
    asks: null,
  },
} satisfies Record<string, SignIn>;

export const pagesThatStay = {
  "a form that is taken out": staysAnd("form.remove()"),
  "a form that is hidden": staysAnd("form.style.display = 'none'"),
} as const;

export const pageWhoseFormIsGoneForAMoment = staysAnd(
  "form.style.display = 'none'; setTimeout(() => { form.style.display = ''; }, 500); setTimeout(() => form.remove(), 2500)",
);

export const pageWhoseFormComesBack = staysAnd(
  "form.style.display = 'none'; setTimeout(() => { form.style.display = ''; }, 2000)",
);
