import {
  formWith,
  nameField,
  passwordField,
} from "chrome-vault/test/e2e/pages-that-sign-in";

interface PageWithFields {
  body: string;
  offers: string[];
}

const button = '<button id="send">가입</button>';

const passwordNamed = (id: string, attributes = "") =>
  `<input id="${id}" type="password" ${attributes}>` as const;

const again = passwordNamed("again");
const next = passwordNamed("next");

export const signUp = formWith(nameField, passwordField, again, button);

export const signUpThatIsRefused = signUp.replace("/home", "/refused");

export const twoSignUps =
  `${formWith(passwordField, again)}<form>${passwordNamed("second")}${passwordNamed("second-again")}</form>` as const;

export const signUpOfTwelveCharacters = formWith(
  nameField,
  passwordNamed("password", 'maxlength="20"'),
  passwordNamed("again", 'maxlength="12"'),
);

export const changeOfAPassword = formWith(passwordField, next, again);

export const signUpThatIsTakenAway =
  `${signUp}<script>document.addEventListener("click", ({ target }) => { if (target.localName === "vault-inline-menu") document.querySelector("#form").remove(); });</script>` as const;

export const pagesWithoutALogin = {
  "a sign-up": { body: signUp, offers: ["password", "again"] },
  "a sign-up without a form": {
    body: nameField + passwordField + again + button,
    offers: ["password", "again"],
  },
  "a sign-in": { body: formWith(nameField, passwordField, button), offers: [] },
  "a field that takes eleven characters": {
    body: formWith(
      nameField,
      passwordField,
      passwordNamed("again", 'maxlength="11"'),
    ),
    offers: [],
  },
  "a change of a password": {
    body: changeOfAPassword,
    offers: ["next", "again"],
  },
  "a marked field": {
    body: formWith(
      nameField,
      passwordNamed("password", 'autocomplete="section-join new-password"'),
    ),
    offers: ["password"],
  },
  "a sign-in beside a sign-up": {
    body: `${formWith(passwordField)}<form>${next}${again}</form>` as const,
    offers: ["next", "again"],
  },
  "a field out of sight": {
    body: formWith(
      nameField,
      passwordField,
      passwordNamed("again", 'style="display:none"'),
    ),
    offers: [],
  },
} satisfies Record<string, PageWithFields>;

export const formsWithoutTheOffer = {
  "a field that takes eleven characters":
    pagesWithoutALogin["a field that takes eleven characters"].body,
  "three fields without a mark": changeOfAPassword,
  "a field for the present password": formWith(
    passwordNamed("password", 'autocomplete="current-password"'),
    again,
  ),
};
